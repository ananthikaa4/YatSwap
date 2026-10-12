/**
 * Login page - Production quality YatSwap authentication.
 *
 * Supports:
 *   1. Email + Password with show/hide password toggle and password recovery.
 *   2. Email OTP with 6-digit verification and resend cooldown.
 *   3. Local development fallback when Supabase is not configured.
 */
import { useEffect, useState, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage } from '../../api/client';
import { isEmpty, validateLogin } from '../../utils/validators';
import Input from '../../components/Input/Input';
import Button from '../../components/Button/Button';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import AuthLayout from './AuthLayout';

export default function Login() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  // State: sign-in method ('password' | 'otp')
  const [method, setMethod] = useState('password');
  // State: form fields
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Password visibility toggle
  const [showPassword, setShowPassword] = useState(false);

  // Email OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Forgot password recovery flow state
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoverySuccess, setRecoverySuccess] = useState(false);

  // Timer ref for OTP resend cooldown
  const timerRef = useRef(null);

  useEffect(() => {
    document.title = 'Sign in · YatSwap';
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Cooldown interval handler
  useEffect(() => {
    if (resendCooldown > 0) {
      timerRef.current = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [resendCooldown]);

  // Navigate to dashboard once authenticated and profile is ready
  useEffect(() => {
    if (auth.isAuthenticated && auth.profile) {
      navigate(from, { replace: true });
    }
  }, [auth.isAuthenticated, auth.profile, from, navigate]);

  /** Change handler for form inputs */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
    if (serverError) setServerError('');
  };

  /** Helper to run an async operation with loading and error handling */
  const run = async (fn) => {
    setServerError('');
    setSubmitting(true);
    try {
      await fn();
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  /** Password sign-in submission */
  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    const v = validateLogin(form);
    setErrors(v);
    if (!isEmpty(v)) return;
    run(() => auth.signInWithPassword(form.email.trim(), form.password));
  };

  /** Email OTP request submission */
  const handleSendOtp = (e) => {
    e.preventDefault();
    const v = validateLogin(form, { passwordRequired: false });
    setErrors(v);
    if (!isEmpty(v)) return;
    run(async () => {
      await auth.sendEmailOtp(form.email.trim());
      setOtpSent(true);
      setResendCooldown(30);
    });
  };

  /** Resend OTP submission */
  const handleResendOtp = () => {
    if (resendCooldown > 0 || submitting) return;
    run(async () => {
      await auth.sendEmailOtp(form.email.trim());
      setResendCooldown(30);
    });
  };

  /** Email OTP code verification submission */
  const handleVerifyOtp = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(form.code.trim())) {
      setErrors({ code: 'Enter the 6-digit code sent to your email' });
      return;
    }
    run(() => auth.verifyEmailOtp(form.email.trim(), form.code.trim()));
  };

  /** Password reset submission */
  const handlePasswordReset = (e) => {
    e.preventDefault();
    const v = validateLogin(form, { passwordRequired: false });
    setErrors(v);
    if (!isEmpty(v)) return;
    run(async () => {
      await auth.resetPasswordForEmail(form.email.trim());
      setRecoverySuccess(true);
    });
  };

  /** Local dev sign-in fallback */
  const handleLocalSignIn = (e) => {
    e.preventDefault();
    const v = validateLogin(form, { passwordRequired: false });
    setErrors(v);
    if (!isEmpty(v)) return;
    run(() => auth.devLogin(form.email.trim()));
  };

  // Keyboard navigation between tabs
  const handleTabKeyDown = (e, tab) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextTab = tab === 'password' ? 'otp' : 'password';
      setMethod(nextTab);
      document.getElementById(`tab-${nextTab}`)?.focus();
    }
  };

  const profileProblem =
    auth.isAuthenticated && !auth.initializing && !auth.profile ? auth.profileError : '';

  return (
    <AuthLayout>
      <div className="auth-card" role="region" aria-label="Sign in form">
        {/* Card Header */}
        <div className="auth-card-header">
          <h1 className="auth-card-title">
            {recoveryMode ? 'Reset your password' : 'Welcome back'}
          </h1>
          <p className="auth-card-subtitle">
            {recoveryMode
              ? 'Enter your registered email address to receive a password reset link.'
              : 'Sign in to manage your berth swaps.'}
          </p>
        </div>

        {/* Global Error Banner */}
        <ErrorMessage title="Sign-in failed" message={serverError || profileProblem} />

        {/* ========================================================
            PASSWORD RECOVERY FLOW
           ======================================================== */}
        {recoveryMode ? (
          <div className="auth-flow-section">
            {recoverySuccess ? (
              <div className="auth-status-banner auth-status-success" role="status">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
                <div>
                  <p className="auth-status-title">Reset link sent</p>
                  <p className="auth-status-desc">
                    Check <strong>{form.email}</strong> for instructions to reset your password.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePasswordReset} noValidate>
                <Input
                  label="Email address"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  error={errors.email}
                  required
                />
                <Button type="submit" size="lg" block loading={submitting}>
                  {submitting ? 'Sending link...' : 'Send reset link'}
                </Button>
              </form>
            )}

            <div className="auth-card-actions">
              <button
                type="button"
                className="auth-link-button"
                onClick={() => {
                  setRecoveryMode(false);
                  setRecoverySuccess(false);
                  setServerError('');
                }}
              >
                ← Back to sign in
              </button>
            </div>
          </div>
        ) : (
          /* ========================================================
             MAIN AUTHENTICATION FLOW
             ======================================================== */
          <>
            {auth.isSupabaseConfigured ? (
              <>
                {/* Method selector tabs */}
                <div
                  className="auth-tabs"
                  role="tablist"
                  aria-label="Sign-in method"
                >
                  <button
                    id="tab-password"
                    type="button"
                    role="tab"
                    className={`auth-tab ${method === 'password' ? 'is-active' : ''}`}
                    aria-selected={method === 'password'}
                    aria-controls="panel-password"
                    tabIndex={method === 'password' ? 0 : -1}
                    onClick={() => {
                      setMethod('password');
                      setServerError('');
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, 'password')}
                  >
                    Password
                  </button>
                  <button
                    id="tab-otp"
                    type="button"
                    role="tab"
                    className={`auth-tab ${method === 'otp' ? 'is-active' : ''}`}
                    aria-selected={method === 'otp'}
                    aria-controls="panel-otp"
                    tabIndex={method === 'otp' ? 0 : -1}
                    onClick={() => {
                      setMethod('otp');
                      setServerError('');
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, 'otp')}
                  >
                    Email code
                  </button>
                </div>

                {/* --- Tab 1: Password Form --- */}
                {method === 'password' && (
                  <div id="panel-password" role="tabpanel" aria-labelledby="tab-password">
                    <form onSubmit={handlePasswordSubmit} noValidate>
                      <Input
                        label="Email address"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={254}
                        autoComplete="username"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={handleChange}
                        error={errors.email}
                        required
                      />

                      <Input
                        label="Password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={form.password}
                        onChange={handleChange}
                        error={errors.password}
                        required
                        labelAction={
                          <button
                            type="button"
                            className="auth-link-button"
                            onClick={() => {
                              setRecoveryMode(true);
                              setServerError('');
                            }}
                          >
                            Forgot password?
                          </button>
                        }
                        rightElement={
                          <button
                            type="button"
                            className="field-suffix-btn"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword((prev) => !prev)}
                          >
                            {showPassword ? (
                              <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                                <line x1="1" y1="1" x2="23" y2="23" />
                              </svg>
                            ) : (
                              <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            )}
                          </button>
                        }
                      />

                      <Button type="submit" size="lg" block loading={submitting}>
                        {submitting ? 'Signing in...' : 'Sign in'}
                      </Button>
                    </form>
                  </div>
                )}

                {/* --- Tab 2: Email OTP Form --- */}
                {method === 'otp' && (
                  <div id="panel-otp" role="tabpanel" aria-labelledby="tab-otp">
                    {!otpSent ? (
                      <form onSubmit={handleSendOtp} noValidate>
                        <Input
                          label="Email address"
                          name="email"
                          type="email"
                          inputMode="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          maxLength={254}
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={form.email}
                          onChange={handleChange}
                          error={errors.email}
                          hint="We'll email you a 6-digit verification code."
                          required
                        />
                        <Button type="submit" size="lg" block loading={submitting}>
                          {submitting ? 'Sending code...' : 'Send verification code'}
                        </Button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} noValidate>
                        <div className="auth-status-banner auth-status-info" role="status">
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              fillRule="evenodd"
                              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <div>
                            <p className="auth-status-title">Code sent</p>
                            <p className="auth-status-desc">
                              Check <strong>{form.email}</strong> and enter the 6-digit code below.
                            </p>
                          </div>
                        </div>

                        <Input
                          label="6-digit verification code"
                          name="code"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="123456"
                          value={form.code}
                          onChange={handleChange}
                          error={errors.code}
                          required
                        />

                        <Button type="submit" size="lg" block loading={submitting}>
                          {submitting ? 'Verifying...' : 'Verify and sign in'}
                        </Button>

                        <div className="auth-otp-actions">
                          <button
                            type="button"
                            className="auth-link-button"
                            disabled={resendCooldown > 0 || submitting}
                            onClick={handleResendOtp}
                          >
                            {resendCooldown > 0
                              ? `Resend code in ${resendCooldown}s`
                              : 'Resend code'}
                          </button>
                          <span className="auth-action-divider" aria-hidden="true">·</span>
                          <button
                            type="button"
                            className="auth-link-button"
                            onClick={() => {
                              setOtpSent(false);
                              setForm((f) => ({ ...f, code: '' }));
                              setErrors({});
                              setServerError('');
                            }}
                          >
                            Use different email
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* --- Offline / Local Dev Fallback --- */
              <div className="auth-dev-section">
                <div className="auth-status-banner auth-status-warning" role="note">
                  <div>
                    <p className="auth-status-title">Local Development Mode</p>
                    <p className="auth-status-desc">
                      Supabase keys not detected in client environment. Using offline dev sign-in.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleLocalSignIn} noValidate>
                  <Input
                    label="Email address"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={handleChange}
                    error={errors.email}
                    hint="Enter any demo email from DEMO_GUIDE.txt"
                    required
                  />
                  <Button type="submit" size="lg" block loading={submitting}>
                    {submitting ? 'Signing in...' : 'Sign in (Local demo)'}
                  </Button>
                </form>
              </div>
            )}

            {/* Registration Link */}
            <footer className="auth-card-footer">
              <p className="auth-switch-text">
                New to YatSwap?{' '}
                <Link to="/register" className="auth-switch-link">
                  Create an account
                </Link>
              </p>
            </footer>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
