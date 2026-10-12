/**
 * Navbar - top navigation for the logged-in app.
 *
 * A white bar with icon-over-label tabs; the current page is marked in
 * copper with an underline. NavLink adds `aria-current="page"` and the
 * `.active` class automatically. On small screens the tabs collapse into a
 * compact drop-down panel behind the hamburger button.
 *
 * YatriBot is deliberately absent: it lives in the floating assistant
 * (components/BotWidget) that the app shell renders on every page.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Avatar from '../Avatar/Avatar';
import TrustBadge from '../TrustBadge/TrustBadge';
import './Navbar.css';

/** Simple stroke icons (24x24 viewBox) - decorative, the label carries the meaning. */
const ICONS = {
  dashboard: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5',
  journeys: 'M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 11h16M8 14h.01M16 14h.01M8 21l2-4M16 21l-2-4',
  requests: 'M7 7h13l-4-4M17 17H4l4 4',
  matches: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a7 7 0 0 1 14 0v1M16 11l2 2 4-4',
  regroup: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1M17 3.5a4 4 0 0 1 0 7.5M23 21v-1a6 6 0 0 0-4-5.6',
};

function Icon({ name }) {
  return (
    <svg className="navbar-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/journeys', label: 'Journeys', icon: 'journeys' },
  { to: '/requests', label: 'Requests', icon: 'requests' },
  { to: '/matches', label: 'Matches', icon: 'matches' },
  { to: '/regroup', label: 'Regroup', icon: 'regroup' },
];

export default function Navbar() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpen(false), [location.pathname]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="navbar-brand" aria-label="YatSwap dashboard">
          <img src="/favicon.svg" alt="" width="34" height="34" />
          <span>Yat<strong>Swap</strong></span>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          aria-expanded={open}
          aria-controls="app-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <span /><span /><span />
        </button>

        <nav id="app-nav" className={`navbar-nav ${open ? 'is-open' : ''}`} aria-label="Main">
          <ul className="navbar-links">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} className="navbar-link">
                  <Icon name={l.icon} />
                  <span>{l.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="navbar-user">
            <NavLink to="/profile" className="navbar-profile" aria-label="Your profile and trust score">
              <Avatar src={profile?.avatarUrl} name={profile?.displayName} size={34} />
              <span className="navbar-profile-text">
                <span className="navbar-name">{profile?.maskedName}</span>
                <TrustBadge compact score={profile?.trustScore} badge={profile?.badge} />
              </span>
            </NavLink>
            <button type="button" className="navbar-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
