/**
 * AuthLayout - Single centred column layout for YatSwap authentication.
 */
import { Link } from 'react-router-dom';
import { LANDING_URL } from '../../utils/constants';
import './Auth.css';

export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      {/* Decorative railway coach backdrop */}
      <div className="app-backdrop auth-backdrop" aria-hidden="true" />
      <header className="auth-header">
        <a className="auth-logo" href={LANDING_URL} aria-label="YatSwap home">
          <svg
            className="auth-brand-mark"
            viewBox="0 0 28 28"
            width="28"
            height="28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M6 10h16l-4-4"
              stroke="#102D4A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M22 18H6l4 4"
              stroke="#C68B55"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="auth-wordmark">YatSwap</span>
        </a>
        <p className="auth-tagline">Indian Railways berth exchange</p>
      </header>

      <main id="main-content" className="auth-main">
        {children}
      </main>

      <footer className="auth-foot">
        <Link to="/about">Privacy &amp; safety</Link>
        <p>YatSwap is an independent berth-exchange service, not affiliated with IRCTC or Indian Railways.</p>
      </footer>
    </div>
  );
}

