/**
 * Match detail - /matches/:id
 *
 * The whole swap lifecycle on one screen:
 *   proposed  -> Accept / Decline (every participant must accept)
 *   accepted  -> On board: show MY code, type the code of the passenger
 *                whose berth I receive  -> completes when all confirm
 *   completed -> Rate each co-passenger (updates their trust score)
 * plus the masked chat, which polls for new messages every 4 s.
 */
import { useCallback, useState } from 'react';
import { useParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useApi from '../../hooks/useApi';
import { matchesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { PRIORITY_CATEGORIES } from '../../utils/constants';
import { formatDate, relativeDay } from '../../utils/format';
import { berthDisplay } from '../../utils/berth';
import { participantLabels } from '../../lib/coachLayouts/marks';
import { MATCH_STATUS, matchTitle } from '../../components/MatchCard/MatchCard';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import Modal from '../../components/Modal/Modal';
import Avatar from '../../components/Avatar/Avatar';
import TrustBadge from '../../components/TrustBadge/TrustBadge';
import SwapDiagrams from '../../components/CoachDiagram/SwapDiagrams';
import ChatWindow from '../../components/ChatWindow/ChatWindow';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import ReportModal from '../../components/ReportModal/ReportModal';
import { IconSearch, IconCheck } from '../../components/Icons';
import RateForm from './RateForm';
import './Matches.css';

const priorityLabel = (v) => PRIORITY_CATEGORIES.find((p) => p.value === v)?.label;

export default function MatchDetail() {
  const { id } = useParams();
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const { data: match, setData, loading, error, status, reload } = useApi(() => matchesApi.get(id), [id]);

  const [busy, setBusy] = useState('');
  const [declineOpen, setDeclineOpen] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  // Chat tells us when a system event happened (someone accepted, confirmed...).
  const handleSystemMessage = useCallback(() => {
    reload();
  }, [reload]);

  if (loading && !match) return <Loader fullPage label="Loading match…" />;
  if ([400, 403, 404, 422].includes(status)) {
    return (
      <EmptyState
        icon={<IconSearch size={44} />}
        title="Match not found"
        message="It may have been removed, or you are not one of its passengers."
        action={<Button to="/matches">Back to matches</Button>}
      />
    );
  }
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (!match) return null;

  const berth = (b) => {
    const d = berthDisplay(match.travelClass, b.berthNo, b.berthType);
    return `${b.coach}/${b.berthNo} ${d.code}`;
  };

  const { me, receiveFrom, giveTo } = match;
  const n = match.participants.length;
  const statusInfo = MATCH_STATUS[match.status];
  const pLabels = participantLabels(match);

  /** Run a mutation that returns the updated match. */
  const act = async (name, fn, successMsg) => {
    setBusy(name);
    try {
      const updated = await fn();
      setData(updated);
      if (successMsg) toast.success(successMsg);
      return updated;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return null;
    } finally {
      setBusy('');
    }
  };

  const handleAccept = () =>
    act('accept', () => matchesApi.accept(match.id), n === 2 ? 'You accepted the swap' : 'You accepted the chain swap');

  const handleDecline = async () => {
    const updated = await act('decline', () => matchesApi.decline(match.id), 'Swap declined. Your request is open again.');
    if (updated) setDeclineOpen(false);
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      setCodeError('The code has 6 letters or digits');
      return;
    }
    setCodeError('');
    setBusy('complete');
    try {
      const updated = await matchesApi.complete(match.id, clean);
      setData(updated);
      setCode('');
      if (updated.status === 'completed') {
        toast.success('Swap completed! Please inform the TTE.');
        refreshProfile(); // points, swaps and trust score changed
      } else {
        toast.success('Confirmed. Waiting for the others.');
      }
    } catch (err) {
      setCodeError(getErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const handleRated = (userId, toUser) => {
    setData((m) => ({
      ...m,
      ratedUserIds: [...m.ratedUserIds, String(userId)],
      participants: m.participants.map((p) =>
        p.user.id === String(userId) ? { ...p, user: { ...p.user, trustScore: toUser.trustScore, badge: toUser.badge } } : p
      ),
    }));
    toast.success('Thanks for rating. Their trust score has been updated.');
  };

  const others = match.participants.filter((p) => !p.isMe);

  return (
    <>
      <PageHeader
        back={{ to: '/matches', label: 'All matches' }}
        title={matchTitle(match)}
        documentTitle="Match"
        subtitle={`${match.trainNo} ${match.trainName} · ${formatDate(match.journeyDate)} (${relativeDay(match.journeyDate)}) · ${match.travelClass}`}
        actions={
          <>
            <span className={`chip ${statusInfo.chip}`}>{statusInfo.label}</span>
            {match.servesPriority && <span className="chip chip-success">Priority assist</span>}
            {match.womenOnly && <span className="chip chip-accent">Women only</span>}
          </>
        }
      />

      <div className="match-layout">
        <div className="stack">
          {/* ---------- 1. what happens ---------- */}
          <Card title="The swap" subtitle={n === 2 ? 'You exchange berths directly.' : 'Each passenger takes the next one’s berth, so everyone gets what they asked for.'}>
            <ol className="ring">
              {match.participants.map((p, i) => {
                const next = match.participants[(i + 1) % n];
                const pTag = pLabels[i] || `P${i + 1}`;
                return (
                  <li key={p.user.id} className={`ring-item ${p.isMe ? 'is-me' : ''}`}>
                    <Avatar src={p.user.avatarUrl} name={p.user.maskedName} size={40} />
                    <div className="ring-who">
                      <span className="ring-p-tag">{pTag}{p.isMe ? ' · you' : ''}</span>
                      <span>{p.user.maskedName}</span>
                      <TrustBadge compact score={p.user.trustScore} badge={p.user.badge} />
                      {p.user.priorityCategory && p.user.priorityCategory !== 'none' && (
                        <span className="chip chip-success">{priorityLabel(p.user.priorityCategory)}</span>
                      )}
                      {match.status === 'proposed' && (
                        <span className={`ring-state ${p.accepted ? 'is-yes' : ''}`}>{p.accepted ? 'Accepted' : 'Waiting'}</span>
                      )}
                      {match.status === 'accepted' && (
                        <span className={`ring-state ${p.confirmedOnBoard ? 'is-yes' : ''}`}>{p.confirmedOnBoard ? 'Confirmed on board' : 'Not yet on board'}</span>
                      )}
                    </div>
                    <div className="ring-berths">
                      gives <strong>{berth(p.givesBerth)}</strong> · takes <strong>{berth(p.getsBerth)}</strong>
                      {n > 2 && <> from {next.isMe ? 'you' : next.user.maskedName}</>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* ---------- Where everyone moves ---------- */}
          <Card title="Where everyone moves">
            <SwapDiagrams match={match} />
          </Card>

          {/* ---------- 2. next step for me ---------- */}
          {match.status === 'proposed' && me && (
            <Card title={me.accepted ? 'Waiting for the others' : 'Do you accept this swap?'}>
              {me.accepted ? (
                <p className="muted">
                  You accepted. {match.acceptedCount}/{n} passengers have accepted so far. You can chat while you wait.
                </p>
              ) : (
                <p>
                  You give <strong>{berth(me.givesBerth)}</strong> ({berthDisplay(match.travelClass, me.givesBerth.berthNo, me.givesBerth.berthType).label}) and get{' '}
                  <strong>{berth(me.getsBerth)}</strong> ({berthDisplay(match.travelClass, me.getsBerth.berthNo, me.getsBerth.berthType).label}).
                </p>
              )}
              <div className="action-row">
                {!me.accepted && (
                  <Button variant="accent" loading={busy === 'accept'} onClick={handleAccept}>Accept swap</Button>
                )}
                <Button variant="subtle" onClick={() => setDeclineOpen(true)} disabled={Boolean(busy)}>
                  {me.accepted ? 'Back out' : 'Decline'}
                </Button>
              </div>
            </Card>
          )}

          {match.status === 'accepted' && me && (
            <Card title="On board: confirm the swap" subtitle="Meet in the coach. Each passenger types the code of the person whose berth they are taking.">
              <div className="code-box">
                <span className="small">Show this code to <strong>{giveTo.user.maskedName}</strong></span>
                <span className="code-value" aria-label={`Your code: ${me.confirmCode.split('').join(' ')}`}>{me.confirmCode}</span>
                <span className="small muted">They are taking your berth {berth(me.givesBerth)}</span>
              </div>

              {me.confirmedOnBoard ? (
                <p className="rate-done"><IconCheck size={16} /> You confirmed. {match.confirmedCount}/{n} confirmed.</p>
              ) : (
                <form className="code-form" onSubmit={handleComplete} noValidate>
                  <Input
                    label={`Code from ${receiveFrom.user.maskedName} (${berth(receiveFrom.givesBerth)})`}
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase());
                      setCodeError('');
                    }}
                    error={codeError}
                    autoComplete="off"
                    inputMode="text"
                    maxLength={6}
                    placeholder="ABC123"
                  />
                  <Button type="submit" variant="accent" loading={busy === 'complete'}>Confirm swap</Button>
                </form>
              )}

              <div className="notice" role="note" style={{ marginTop: 16 }}>
                <p>After swapping, <strong>inform the TTE</strong>. Only the berth changes; each passenger keeps their own ticket.</p>
              </div>
              <div className="action-row" style={{ marginTop: 12 }}>
                <Button size="sm" variant="subtle" onClick={() => setDeclineOpen(true)} disabled={Boolean(busy)}>Cancel swap</Button>
              </div>
            </Card>
          )}

          {match.status === 'completed' && (
            <Card title="Rate your co-passenger" subtitle="Ratings build the trust score other passengers see.">
              <ul className="rate-list">
                {others.map((p) => (
                  <li key={p.user.id} className="rate-item">
                    <div className="rate-who">
                      <Avatar src={p.user.avatarUrl} name={p.user.maskedName} size={32} />
                      {p.user.maskedName}
                      <TrustBadge compact score={p.user.trustScore} badge={p.user.badge} />
                    </div>
                    {match.ratedUserIds.includes(p.user.id) ? (
                      <p className="rate-done"><IconCheck size={16} /> Rated. Thank you!</p>
                    ) : (
                      <RateForm matchId={match.id} target={p.user} onRated={handleRated} />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {match.status === 'declined' && (
            <div className="notice notice-info" role="note">
              <p>This swap was declined. Everyone’s requests are open again, and this exact group won’t be proposed again.</p>
            </div>
          )}
        </div>

        {/* ---------- 4. chat + safety ---------- */}
        <div className="stack">
          <ChatWindow matchId={match.id} myUserId={profile.id} viewerLanguage={profile.language} onSystemMessage={handleSystemMessage} />

          <Card title="Stay safe" headingLevel={2} className="safety-card">
            <ul className="safety-tips">
              <li>Meet in the coach, in a lit, public area.</li>
              <li>Never share your phone number or pay anyone.</li>
              <li>Inform the TTE after you swap.</li>
            </ul>
            <div className="action-row">
              <Button size="sm" variant="danger" onClick={() => setReportOpen(true)}>Report a problem</Button>
              <Button size="sm" variant="subtle" href="tel:182">Call RPF 182</Button>
              <Button size="sm" variant="subtle" href="tel:139">Rail helpline 139</Button>
            </div>
          </Card>
        </div>
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        matchId={match.id}
        people={others.map((p) => p.user)}
        matchLive={['proposed', 'accepted'].includes(match.status)}
        onReported={(result) => {
          setReportOpen(false);
          toast.success(result.message);
          if (result.matchCancelled) reload();
        }}
      />

      <Modal
        open={declineOpen}
        title={match.status === 'accepted' ? 'Cancel this swap?' : 'Decline this swap?'}
        onClose={() => setDeclineOpen(false)}
        footer={
          <>
            <Button variant="subtle" onClick={() => setDeclineOpen(false)}>Keep it</Button>
            <Button variant="danger" loading={busy === 'decline'} onClick={handleDecline}>
              {match.status === 'accepted' ? 'Cancel swap' : 'Decline'}
            </Button>
          </>
        }
      >
        <p>
          Everyone’s request goes back to “Looking for a match”, and YatSwap won’t propose this same group again.
          {match.status === 'accepted' && ' Please tell your co-passengers in the chat first.'}
        </p>
      </Modal>
    </>
  );
}
