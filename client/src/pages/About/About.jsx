/**
 * Privacy & safety - ten short points on how YatSwap protects passengers
 * and their data. Public page (PublicLayout) at /about, linked from the
 * app footer, the auth screens and the landing page.
 */
import { useEffect } from 'react';
import './About.css';

const POINTS = [
  ['Your PNR is never stored', 'We keep only a one-way SHA-256 hash of it, enough to spot duplicates and nothing more.'],
  ['Masked names only', 'Other passengers see a masked name, never your full name, phone number or email.'],
  ['Safe chat', 'Phone numbers and payment talk are blocked in chat, so contact stays inside YatSwap.'],
  ['Women safety mode', 'Women can choose to match only with other women.'],
  ['Confirmed passengers only', 'Only CNF tickets on the same train and date can match. RAC and waitlisted tickets are not eligible.'],
  ['Verified on board', 'Each swap is confirmed with one-time codes from both phones, so a completed swap really happened.'],
  ['Visible trust score', 'Ratings and reliability build a trust score and badge you can check before agreeing to a swap.'],
  ['Report unsafe behaviour', 'Report harassment, abuse, money requests or a fake ticket straight from the match, and cancel the swap if you feel unsafe.'],
  ['Data deleted after the trip', 'Journeys, swap requests and chat messages are removed automatically shortly after the travel date.'],
  ['No money, no ticket transfer', 'Berth exchange only: no resale, no payments, no name changes. Always inform the TTE after swapping.'],
];

export default function About() {
  useEffect(() => {
    document.title = 'Privacy & safety · YatSwap';
  }, []);

  return (
    <article className="about">
      <header className="about-hero">
        <h1>Privacy &amp; safety</h1>
      </header>

      <ol className="privacy-list">
        {POINTS.map(([title, text]) => (
          <li key={title} className="privacy-item">
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}
