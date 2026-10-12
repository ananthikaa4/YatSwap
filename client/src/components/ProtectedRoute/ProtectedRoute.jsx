/**
 * ProtectedRoute - gatekeeper for every logged-in page.
 *
 *  - while the session/profile is being restored -> full-page loader
 *  - no session                                  -> redirect to /login,
 *    remembering where the user wanted to go (location.state.from)
 *  - session but the API is unreachable          -> error with retry
 *  - otherwise                                   -> render the children
 */
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Loader from '../Loader/Loader';
import ErrorMessage from '../ErrorMessage/ErrorMessage';
import Button from '../Button/Button';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing, profile, profileError, refreshProfile, signOut } = useAuth();
  const location = useLocation();

  if (initializing) return <Loader fullPage label="Checking your session…" />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!profile) {
    return (
      <main className="app-main">
        <ErrorMessage title="Could not load your profile" message={profileError || 'Please try again.'} onRetry={refreshProfile}>
          <Button size="sm" variant="ghost" onClick={signOut} style={{ marginRight: 8 }}>
            Sign out
          </Button>
        </ErrorMessage>
      </main>
    );
  }

  return children || <Outlet />;
}
