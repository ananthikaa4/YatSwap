/**
 * Dashboard - the landing screen after sign-in.
 *
 * Layout, top to bottom, all on one content grid (see Dashboard.css):
 *   1. welcome banner      greeting left, primary actions right
 *   2. summary             trust score + four statistics in one aligned row
 *   3. context banners     priority assist / women safety, when they apply
 *   4. matches waiting     expanded card(s) for swaps that need an answer
 *   5. before you swap     the safety rules
 *
 * Journeys and swap requests have their own pages and are not duplicated
 * here: the statistics row links straight to both, as does the navbar. The
 * dashboard answers "what needs me right now", which is the matches.
 *
 * Every number comes from the API or the signed-in profile - nothing here
 * is hard-coded. YatriBot is reached through the floating assistant that
 * the app shell renders, so it has no card or button of its own.
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useApi from '../../hooks/useApi';
import { matchesApi } from '../../api/endpoints';
import MatchCard, { needsMyAction } from '../../components/MatchCard/MatchCard';
import { BADGE_LABELS, PRIORITY_CATEGORIES } from '../../utils/constants';
import Card from '../../components/Card/Card';
import Button from '../../components/Button/Button';
import TrustBadge from '../../components/TrustBadge/TrustBadge';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import {
  IconAccessibility,
  IconArrowRight,
  IconFileText,
  IconHandshake,
  IconLock,
  IconShield,
  IconStar,
  IconSwap,
  IconTrain,
  IconUsers,
} from '../../components/Icons';
import './Dashboard.css';

/** Trust tiers mirror services/trust.js on the server. */
const TRUST_TIERS = [
  { from: 85, badge: 'super' },
  { from: 60, badge: 'trusted' },
];

/** "12 points to Trusted" - real distance to the next tier, or null at the top. */
function nextTierHint(score) {
  const safe = Math.max(0, Math.min(100, Math.round(score ?? 0)));
  const next = [...TRUST_TIERS].reverse().find((t) => safe < t.from);
  if (!next) return null;
  return `${next.from - safe} ${next.from - safe === 1 ? 'point' : 'points'} to ${BADGE_LABELS[next.badge]}`;
}

const SAFETY_TIPS = [
  [IconHandshake, 'Swap only with mutual consent from everyone involved.'],
  [IconLock, 'Exchange berths - never tickets, and never money.'],
  [IconFileText, 'Tell the TTE on board once you have swapped.'],
  [IconStar, 'Rate your co-passenger afterwards to build trust.'],
];

export default function Dashboard() {
  const { profile } = useAuth();
  const matches = useApi(() => matchesApi.list(), []);
  const waiting = (matches.data || []).filter(needsMyAction);

  const priorityLabel = PRIORITY_CATEGORIES.find((p) => p.value === profile.priorityCategory)?.label;
  const hint = nextTierHint(profile.trustScore);

  useEffect(() => {
    document.title = 'Dashboard · YatSwap';
  }, []);

  const stats = [
    { label: 'Journeys', value: profile.stats?.journeys ?? 0, icon: IconTrain, to: '/journeys', coach: 'S1' },
    { label: 'Open requests', value: profile.stats?.openRequests ?? 0, icon: IconSwap, to: '/requests', coach: 'S2' },
    { label: 'Swaps completed', value: profile.completedSwaps ?? 0, icon: IconUsers, to: '/matches', coach: 'S3' },
    { label: 'Yatri points', value: profile.yatriPoints ?? 0, icon: IconStar, to: '/profile', coach: 'S4' },
  ];

  return (
    <div className="dash">
      {/* ---------- A. welcome banner ---------- */}
      <section className="dash-hero" aria-labelledby="dash-greeting">
        <div className="dash-hero-text">
          <p className="dash-hero-eyebrow">Berth exchange</p>
          <h1 id="dash-greeting">Namaste, {profile.displayName.split(' ')[0]}</h1>
          <p className="dash-hero-sub">
            Add the journey you are travelling on, say which berth you need, and YatSwap finds a
            confirmed passenger on your train who wants to swap.
          </p>
        </div>
        <div className="dash-hero-actions">
          <Button to="/journeys/new" variant="accent">Add journey</Button>
          <Button to="/requests/new" variant="ghost">New swap request</Button>
        </div>
      </section>

      {/* ---------- B. trust score + statistics (Cartoon-Realistic Train Convoy) ---------- */}
      <div className="train-station-track" aria-label="Live Journey Train Convoy">
        {/* Overhead Route Header & Signal Status */}
        <div className="train-signal-header" aria-hidden="true">
          <div className="train-route-pill">
            <span className="route-loco-icon">🚂</span>
            <span className="route-num">EXP #12951</span>
            <span className="route-sep">·</span>
            <span className="route-name">YATRI RAJDHANI</span>
          </div>
          <div className="train-live-indicator">
            <span className="signal-led-glow" />
            <span className="signal-status">TRACK CLEAR · IN TRANSIT</span>
          </div>
        </div>

        <div className="train-convoy-scroll">
          <section className="dash-summary train-convoy" aria-label="Your summary train">
            {/* CAR 0: LOCOMOTIVE ENGINE (Trust Score) */}
            <div className="train-car train-engine-car">
              {/* Smokestack / Chimney with animated steam puffs & whistle */}
              <div className="train-chimney-assembly" aria-hidden="true">
                <div className="train-chimney-pipe">
                  <span className="steam-puff steam-puff-1" />
                  <span className="steam-puff steam-puff-2" />
                  <span className="steam-puff steam-puff-3" />
                </div>
                <div className="train-brass-whistle" title="Peep peep!">
                  <span className="whistle-jet" />
                </div>
              </div>

              {/* Headlight beam */}
              <div className="train-engine-headlight" aria-hidden="true">
                <span className="headlight-casing" />
                <span className="headlight-lens" />
                <span className="headlight-beam" />
              </div>

              {/* Cowcatcher grill at bottom front */}
              <div className="train-cowcatcher-grill" aria-hidden="true">
                <span className="cowcatcher-bar" />
                <span className="cowcatcher-bar" />
                <span className="cowcatcher-bar" />
              </div>

              {/* Engine Nameplate */}
              <div className="train-car-plate engine-plate" aria-hidden="true">
                <span className="plate-rivet" />
                <span className="plate-text">LOCO · WAP-7</span>
                <span className="plate-rivet" />
              </div>

              {/* Engine Roof Rim */}
              <div className="coach-roof-rim engine-roof-rim" aria-hidden="true">
                <span className="coach-stripe-crimson" />
                <span className="coach-stripe-gold" />
              </div>

              <Card className="dash-trust train-engine-body" title="Trust score" headingLevel={2}>
                <TrustBadge score={profile.trustScore} badge={profile.badge} />
                <p className="dash-trust-note">
                  <IconShield size={15} />
                  <span>{hint ? `${hint}.` : 'You are at the top tier.'} Grows with every completed swap and good rating.</span>
                </p>
              </Card>

              {/* Bogie Wheels Under Engine */}
              <div className="train-bogie-assembly engine-bogie" aria-hidden="true">
                <div className="bogie-wheelset wheelset-front">
                  <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                  <span className="bogie-axle-beam" />
                  <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                </div>
                <span className="bogie-suspension-coil" />
                <div className="bogie-wheelset wheelset-rear">
                  <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                  <span className="bogie-axle-beam" />
                  <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                </div>
              </div>

              {/* Coupler to Coach S1 */}
              <div className="train-coupler-bridge" aria-hidden="true">
                <div className="coupler-gangway-bellows" />
                <div className="coupler-buffer-piston" />
                <div className="coupler-knuckle-joint" />
              </div>
            </div>

            {/* CARS 1-4: COACHES (Statistics) */}
            <dl className="dash-stats train-coaches">
              {stats.map(({ label, value, icon: Icon, to, coach }, idx) => (
                <div className={`stat train-car train-coach-car coach-${idx + 1}`} key={label}>
                  {/* Coach Roof Plate */}
                  <div className="train-car-plate coach-plate" aria-hidden="true">
                    <span className="plate-rivet" />
                    <span className="plate-text">{coach} · COACH</span>
                    <span className="plate-rivet" />
                  </div>

                  {/* Coach Roof Rim */}
                  <div className="coach-roof-rim" aria-hidden="true">
                    <span className="coach-stripe-navy" />
                    <span className="coach-stripe-gold" />
                  </div>

                  <dt>
                    <span className="stat-icon train-stat-icon" aria-hidden="true"><Icon size={18} /></span>
                    <span className="stat-label">{label}</span>
                  </dt>
                  <dd>
                    <Link to={to} className="train-num-link" aria-label={`${label}: ${value}`}>
                      <span className="train-animated-num">{value}</span>
                    </Link>
                  </dd>

                  {/* Bogie Wheels Under Coach */}
                  <div className="train-bogie-assembly coach-bogie" aria-hidden="true">
                    <div className="bogie-wheelset">
                      <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                      <span className="bogie-axle-beam" />
                      <div className="train-wheel"><span className="wheel-hub" /><span className="wheel-counterweight" /></div>
                    </div>
                  </div>

                  {/* Inter-coach Coupler */}
                  {idx < stats.length - 1 && (
                    <div className="train-coupler-bridge" aria-hidden="true">
                      <div className="coupler-gangway-bellows" />
                      <div className="coupler-buffer-piston" />
                      <div className="coupler-knuckle-joint" />
                    </div>
                  )}

                  {/* Last Coach Rear Guard Lantern & Indian Railways "LV" Disc */}
                  {idx === stats.length - 1 && (
                    <div className="train-guard-marker" aria-hidden="true" title="Rear Guard Marker">
                      <span className="guard-blinking-red" />
                      <span className="guard-lv-sign">LV</span>
                    </div>
                  )}
                </div>
              ))}
            </dl>
          </section>

          {/* Continuous Railroad Track Underneath */}
          <div className="train-railroad-track" aria-hidden="true">
            <div className="track-rail-top" />
            <div className="track-sleepers-bed" />
            <div className="track-rail-bottom" />
            <div className="track-ballast-bed" />
          </div>
        </div>
      </div>

      {/* ---------- C. personal context banners ---------- */}
      {(profile.womenSafetyMode || profile.priorityCategory !== 'none') && (
        <div className="dash-banners">
          {profile.priorityCategory !== 'none' && (
            <div className="dash-banner dash-banner-accent" role="note">
              <span className="dash-banner-icon" aria-hidden="true"><IconAccessibility size={20} /></span>
              <p>
                <strong>Priority assist is on</strong> · {priorityLabel}. Your requests for a lower
                berth are matched before others.
              </p>
              <Link to="/profile">Change</Link>
            </div>
          )}
          {profile.womenSafetyMode && (
            <div className="dash-banner" role="note">
              <span className="dash-banner-icon" aria-hidden="true"><IconShield size={20} /></span>
              <p>
                <strong>Women safety mode is on.</strong> New swap requests match you only with
                women travellers.
              </p>
              <Link to="/profile">Change</Link>
            </div>
          )}
        </div>
      )}

      {matches.error && <ErrorMessage title="Could not load matches" message={matches.error} onRetry={matches.reload} />}

      {/* ---------- D. matches that need me (Combined Single Card) ---------- */}
      {waiting.length > 0 && (
        <Card
          className="dash-matches-card"
          title={
            <span className="dash-matches-title-wrap">
              <span id="dash-matches">Matches waiting for you</span>
              <span className="dash-count-badge" aria-label={`${waiting.length} matches waiting`}>
                {waiting.length}
              </span>
            </span>
          }
          actions={
            <Link to="/matches" className="dash-link" aria-label="View all matches">
              <span>All matches</span>
              <IconArrowRight size={14} />
            </Link>
          }
          headingLevel={2}
          aria-labelledby="dash-matches"
        >
          <div className="dash-matches-content">
            {waiting.slice(0, 3).map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                headingLevel={3}
                collapsible
                showMore={false}
                embedded
              />
            ))}
          </div>
        </Card>
      )}

      {/* ---------- E. before you swap ---------- */}
      <Card className="dash-tips-card" title="Before you swap" headingLevel={2}>
        <ul className="dash-tips">
          {SAFETY_TIPS.map(([Icon, text]) => (
            <li key={text}>
              <span className="dash-tip-icon" aria-hidden="true"><Icon size={16} /></span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
