/**
 * Register page.
 *
 * Creates the Supabase account; the profile fields (language, priority...)
 * are saved to MongoDB by AuthContext on the first authenticated request.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage } from '../../api/client';
import { isEmpty, validateRegister } from '../../utils/validators';
import { GENDERS, LANGUAGES, PRIORITY_CATEGORIES } from '../../utils/constants';
import Input from '../../components/Input/Input';
import Select from '../../components/Select/Select';
import Checkbox from '../../components/Checkbox/Checkbox';
import Button from '../../components/Button/Button';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import AuthLayout from './AuthLayout';

const INITIAL = {
  displayName: '',
  email: '',
  password: '',
  confirmPassword: '',
  gender: '',
  language: 'en',
  priorityCategory: 'none',
  acceptRules: false,
};

export default function Register() {
  const auth = useAuth();
  const navigate = useNavigate();
  const passwordRequired = auth.isSupabaseConfigured;

  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  useEffect(() => {
    document.title = 'Create account · YatSwap';
  }, []);

  useEffect(() => {
    if (auth.isAuthenticated && auth.profile) navigate('/dashboard', { replace: true });
  }, [auth.isAuthenticated, auth.profile, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validateRegister(form, { passwordRequired });
    setErrors(v);
    if (!isEmpty(v)) {
      // Move focus to the first invalid field for keyboard/screen-reader users.
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }

    setServerError('');
    setSubmitting(true);
    try {
      const { needsConfirmation: confirm } = await auth.signUp({
        email: form.email.trim(),
        password: form.password,
        displayName: form.displayName.trim(),
        gender: form.gender || undefined,
        language: form.language,
        priorityCategory: form.priorityCategory,
      });
      setNeedsConfirmation(confirm);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (needsConfirmation) {
    return (
      <AuthLayout>
        <div className="auth-card auth-card--wide">
          <div className="auth-card-header">
            <h1 className="auth-card-title">Confirm your email</h1>
          </div>
          <div className="auth-status-banner auth-status-success" role="status">
            <div>
              <p className="auth-status-desc">
                We sent a confirmation link to <strong>{form.email}</strong>. Open it on this device to finish signing up.
              </p>
            </div>
          </div>
          <Button to="/login" variant="subtle" block>Back to sign in</Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="auth-card auth-card--wide">
        <div className="auth-card-header">
          <h1 className="auth-card-title">Create your account</h1>
          <p className="auth-card-subtitle">
            Takes a minute. Other passengers only ever see your masked name.
          </p>
        </div>

        <ErrorMessage title="Could not create account" message={serverError} />

        <form onSubmit={handleSubmit} noValidate>
          <Input
            label="Full name"
            name="displayName"
            autoComplete="name"
            value={form.displayName}
            onChange={handleChange}
            error={errors.displayName}
            hint="Shown to others as e.g. Ananya S."
            required
          />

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

          {passwordRequired && (
            <>
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                error={errors.password}
                hint="8+ characters with a number"
                required
              />
              <Input
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                required
              />
            </>
          )}

          <Select
            label="Preferred language"
            name="language"
            value={form.language}
            onChange={handleChange}
            options={LANGUAGES}
          />

          <Select
            label="Gender"
            name="gender"
            value={form.gender}
            onChange={handleChange}
            options={GENDERS}
            hint="Needed for women safety mode"
          />

          <Select
            label="Do you need a lower berth?"
            name="priorityCategory"
            value={form.priorityCategory}
            onChange={handleChange}
            options={PRIORITY_CATEGORIES}
            hint="Priority passengers are matched to lower berths first."
          />

          <Checkbox
            name="acceptRules"
            checked={form.acceptRules}
            onChange={handleChange}
            error={errors.acceptRules}
            label="I will only exchange berths with mutual consent, never transfer or sell tickets, and will inform the TTE."
          />

          <Button type="submit" size="lg" block loading={submitting}>Create account</Button>
        </form>

        <footer className="auth-card-footer">
          <p className="auth-switch-text">
            Already registered?{' '}
            <Link to="/login" className="auth-switch-link">
              Sign in
            </Link>
          </p>
        </footer>
      </div>
    </AuthLayout>
  );
}
