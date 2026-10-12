/**
 * NotFound - the "*" catch-all route.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import Button from '../../components/Button/Button';
import './NotFound.css';

export default function NotFound() {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    document.title = 'Page not found · YatSwap';
  }, []);

  return (
    <main className="not-found">
      <p className="not-found-code" aria-hidden="true">404</p>
      <h1>This berth doesn&apos;t exist</h1>
      <p className="muted">
        We couldn&apos;t find <code>{pathname}</code>. The link may be broken or the page may have moved.
      </p>
      <Button to={isAuthenticated ? '/dashboard' : '/login'} variant="accent">
        {isAuthenticated ? 'Back to dashboard' : 'Go to sign in'}
      </Button>
    </main>
  );
}
