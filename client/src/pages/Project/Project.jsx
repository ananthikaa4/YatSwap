/**
 * Project - the problem definition behind YatSwap: problem relevance,
 * objectives, scope, feasibility and innovation. Public page, mirrors
 * README §1 so the write-up and the running app never disagree.
 *
 * Kept separate from /about (Privacy & safety) on purpose: that page is
 * for passengers, this one explains the project itself.
 */
import { useEffect } from 'react';
import useAuth from '../../hooks/useAuth';
import Button from '../../components/Button/Button';
import {
  IconAccessibility,
  IconChat,
  IconLock,
  IconShield,
  IconSwap,
  IconUsers,
} from '../../components/Icons';
import './Project.css';

const OBJECTIVES = [
  [IconSwap, 'Match swap partners automatically', 'A graph engine finds direct swaps and 3-4 person chain swaps on the same train and date, instead of walking the coach asking strangers.'],
  [IconUsers, 'Reunite split groups', 'The regroup planner picks the coach that needs the fewest moves and creates those requests for the family.'],
  [IconAccessibility, 'Prioritise passengers who need lower berths', 'Seniors, pregnant women and persons with disabilities asking for a lower berth are ranked first.'],
  [IconShield, 'Build trust between strangers', 'One-time on-board confirmation codes, ratings, a visible trust score and badges.'],
  [IconChat, 'Remove language barriers', '11 Indian languages, chat translation, and YatriBot answering in the passenger’s own language.'],
  [IconLock, 'Keep users safe and data private', 'Hashed PNRs, masked names, women-only matching, blocked phone and payment talk, safety reports.'],
];

const SCOPE = [
  ['in', 'In scope', [
    'Responsive React web app + REST API (Express) + MongoDB',
    'Landing page in plain HTML, CSS and JavaScript',
    'PNR fetch through a pluggable provider (mock + HTTP)',
    'Journeys, swap requests, direct / chain / regroup matching',
    'Masked chat with translation and on-board confirmation codes',
    'Ratings, trust score, reports, women safety mode',
    'YatriBot assistant (Groq) with a daily limit',
    'Supabase authentication and photo storage',
  ]],
  ['out', 'Out of scope by design', [
    'Ticket transfer, resale or name change',
    'Any payment between passengers',
    'Changing official railway reservation records',
    'RAC / waitlisted tickets - no fixed berth to exchange',
  ]],
  ['future', 'Future scope', [
    'Android app with Expo reusing the same REST API',
    'QR scanning for on-board confirmation',
    'Voice messages and real-time chat over WebSockets',
    'Official PNR API partnership and a TTE dashboard',
  ]],
];

const FEASIBILITY = [
  ['Technical', 'Built on mature, free tools: React, Express, MongoDB, Supabase and Groq. The cycle search is bounded (length ≤ 4) over one train’s requests, so a match runs in milliseconds.'],
  ['Operational', 'It fits what already happens: passengers swap berths on board with consent. YatSwap only finds the partner and reminds everyone to inform the TTE.'],
  ['Economic', 'Runs on free tiers (MongoDB Atlas, Supabase, Groq). No payments, so no financial or regulatory exposure.'],
  ['Legal & ethical', 'No tickets or money change hands. Minimal personal data: hashed PNRs, masked names, journeys deleted after travel, account erasure on request.'],
];

const INNOVATION = [
  ['Chain swaps', 'Most swaps fail because no two passengers want exactly each other’s berth. Requests are modelled as a directed graph (A→B means A wants B’s berth) and every cycle of length 2-4 is a possible swap.'],
  ['Priority assist', 'Any swap that hands a lower berth to a priority passenger is ranked first. Whoever gives it up earns a Good Samaritan badge and +20 Yatri points.'],
  ['YatriBot', 'An LLM assistant called only from the server, with personal data stripped first. It explains RAC, WL and berth codes in the user’s language, refuses resale, and can draft a swap request from a plain sentence.'],
  ['Verified swaps', 'Each passenger types the code shown on the phone of the person whose berth they take, so a “completed” swap really happened.'],
];

export default function Project() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    document.title = 'About the project · YatSwap';
  }, []);

  return (
    <article className="project">
      <header className="project-hero">
        <p className="project-eyebrow">About the project</p>
        <h1>Verified, consent-based berth swapping for Indian Railways</h1>
        <p className="project-lead">
          YatSwap matches confirmed passengers on the same train and date who want to exchange
          berths - safely, with everyone’s consent, and never for money.
        </p>
      </header>

      {/* ---------- 1. Problem ---------- */}
      <section className="project-section" aria-labelledby="p-problem">
        <h2 id="p-problem"><span className="project-num">01</span> Problem</h2>
        <div className="project-two">
          <div>
            <p>
              Every day millions of passengers receive berths that do not suit them. Seniors,
              pregnant women and persons with disabilities get upper berths; families are split
              across coaches; women travelling alone are seated among strangers.
            </p>
            <p>
              The only fix today is to walk through the train asking strangers to swap. It is slow
              and awkward, it often fails, language differences make it harder, and there is no way
              to know whether the other person is genuine.
            </p>
          </div>
          <aside className="project-callout" aria-label="Root causes">
            <h3>Root causes</h3>
            <ul>
              <li>Berths are allocated by the booking system, not by need</li>
              <li>No way to discover who on your train wants to swap</li>
              <li>No trust or verification between strangers</li>
              <li>Language barriers between passengers from different states</li>
            </ul>
          </aside>
        </div>
      </section>

      {/* ---------- 2. Objectives ---------- */}
      <section className="project-section" aria-labelledby="p-objectives">
        <h2 id="p-objectives"><span className="project-num">02</span> Objectives</h2>
        <ol className="objective-grid">
          {OBJECTIVES.map(([Icon, title, text]) => (
            <li key={title} className="objective">
              <span className="objective-icon" aria-hidden="true"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- 3. Scope ---------- */}
      <section className="project-section" aria-labelledby="p-scope">
        <h2 id="p-scope"><span className="project-num">03</span> Scope</h2>
        <div className="scope-grid">
          {SCOPE.map(([kind, title, items]) => (
            <div className={`scope-card scope-${kind}`} key={title}>
              <h3>{title}</h3>
              <ul>
                {items.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- 4. Feasibility ---------- */}
      <section className="project-section" aria-labelledby="p-feasibility">
        <h2 id="p-feasibility"><span className="project-num">04</span> Feasibility</h2>
        <dl className="feasibility">
          {FEASIBILITY.map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- 5. Innovation ---------- */}
      <section className="project-section" aria-labelledby="p-innovation">
        <h2 id="p-innovation"><span className="project-num">05</span> Innovation</h2>
        <div className="innovation-list">
          {INNOVATION.map(([title, text]) => (
            <section key={title} className="innovation">
              <h3>{title}</h3>
              <p>{text}</p>
            </section>
          ))}
        </div>

        <figure className="project-chain">
          <figcaption>Chain swap: no direct pair exists, yet all three passengers get what they asked for.</figcaption>
          <ol>
            <li><strong>A</strong> has UB, wants LB</li>
            <li><strong>B</strong> has LB, wants MB</li>
            <li><strong>C</strong> has MB, wants UB</li>
          </ol>
          <p>A takes B’s LB · B takes C’s MB · C takes A’s UB</p>
        </figure>
      </section>

      {/* ---------- 6. Stack ---------- */}
      <section className="project-section" aria-labelledby="p-stack">
        <h2 id="p-stack"><span className="project-num">06</span> Technology</h2>
        <ul className="stack-chips">
          {['React 18', 'Vite', 'React Router v6', 'axios', 'Plain CSS', 'Node.js', 'Express', 'MongoDB', 'Mongoose', 'Supabase Auth', 'Supabase Storage', 'Groq LLM', 'Jest'].map((t) => (
            <li key={t} className="chip chip-primary">{t}</li>
          ))}
        </ul>
      </section>

      <footer className="project-cta">
        <p>
          <strong>Ground rules:</strong> berth exchange only, between confirmed passengers on the
          same train, with everyone’s consent. Always inform the TTE.
        </p>
        {isAuthenticated ? (
          <Button to="/dashboard" variant="accent">Go to dashboard</Button>
        ) : (
          <Button to="/register" variant="accent">Create a free account</Button>
        )}
      </footer>
    </article>
  );
}
