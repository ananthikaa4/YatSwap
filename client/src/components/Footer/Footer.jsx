/**
 * Footer - ground rules reminder on every page.
 */
import { Link } from 'react-router-dom';
import { LANDING_URL } from '../../utils/constants';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="app-footer-inner">
        <p className="app-footer-rules">
          <strong>Berth exchange only.</strong> No ticket transfer, resale or money. Always inform the TTE after
          swapping.
        </p>
        <nav aria-label="Footer">
          <ul>
            <li><a href={LANDING_URL}>Home</a></li>
            <li><Link to="/project">About the project</Link></li>
            <li><Link to="/about">Privacy &amp; safety</Link></li>
            <li><a href="https://www.irctc.co.in" target="_blank" rel="noreferrer">IRCTC</a></li>
            <li><a href="tel:139">Rail helpline 139</a></li>
          </ul>
        </nav>
        <p className="app-footer-copy">© {new Date().getFullYear()} YatSwap</p>
      </div>
    </footer>
  );
}
