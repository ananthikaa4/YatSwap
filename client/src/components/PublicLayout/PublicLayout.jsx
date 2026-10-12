/**
 * PublicLayout - layout route for pages anyone may open (e.g. /about).
 *
 * Logged-in users get the normal app shell (Navbar + Footer); visitors get
 * a light header with "Sign in" / "Create account" instead. Either way the
 * page itself is rendered through <Outlet/>.
 */
import { Link, Outlet } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AppLayout from '../AppLayout/AppLayout';
import Footer from '../Footer/Footer';
import Button from '../Button/Button';
import Loader from '../Loader/Loader';
import { LANDING_URL } from '../../utils/constants';
import './PublicLayout.css';

export default function PublicLayout() {
  const { isAuthenticated, profile, initializing } = useAuth();

  if (initializing) return <Loader fullPage />;
  if (isAuthenticated && profile) return <AppLayout />;

  return (
    <div className="app-shell">
      <header className="public-header">
        <div className="public-header-inner">
          <a href={LANDING_URL} className="public-brand" aria-label="YatSwap home">
            <img src="/favicon.svg" alt="" width="30" height="30" />
            <span>Yat<strong>Swap</strong></span>
          </a>
          <nav className="public-actions" aria-label="Account">
            <Link to="/login" className="public-link">Sign in</Link>
            <Button to="/register" variant="accent" size="sm">Create account</Button>
          </nav>
        </div>
      </header>
      <main id="app-main" className="app-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
