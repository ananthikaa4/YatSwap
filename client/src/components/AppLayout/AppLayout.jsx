/**
 * AppLayout - the shared shell for every logged-in page:
 *   Navbar  /  <Outlet/> (the matched child route)  /  Footer
 *   plus the floating YatriBot assistant.
 *
 * Because it is a *layout route*, React Router renders it once and only
 * swaps the Outlet when the user navigates - the navbar never re-mounts,
 * and the assistant keeps its conversation across pages.
 */
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../Navbar/Navbar';
import Footer from '../Footer/Footer';
import BotWidget from '../BotWidget/BotWidget';

export default function AppLayout() {
  const { pathname } = useLocation();
  // The full YatriBot page is its own conversation - no floating copy there.
  const showBot = !pathname.startsWith('/bot');

  return (
    <div className="app-shell">
      {/* Decorative railway backdrop: a sibling of the content, not a wrapper,
          so no child inherits its opacity. Styled in styles/global.css. */}
      <div className="app-backdrop" aria-hidden="true" />
      <a href="#app-main" className="visually-hidden skip-link">Skip to content</a>
      <Navbar />
      <main id="app-main" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      {showBot && <BotWidget />}
    </div>
  );
}
