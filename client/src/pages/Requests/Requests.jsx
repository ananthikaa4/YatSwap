/**
 * Requests list - all swap requests with a status filter and
 * edit / cancel / delete actions. Mutations update local state directly
 * (no refetch) so the UI responds instantly.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import { matchesApi, requestsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { BERTH_LABELS, REQUEST_STATUS_LABELS } from '../../utils/constants';
import { formatDate, relativeDay } from '../../utils/format';
import { berthDisplay } from '../../utils/berth';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Modal from '../../components/Modal/Modal';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconSwap } from '../../components/Icons';
import './Requests.css';

const FILTERS = [
  { id: 'live', label: 'Active', match: (r) => ['open', 'matched'].includes(r.status) },
  { id: 'completed', label: 'Completed', match: (r) => r.status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', match: (r) => r.status === 'cancelled' },
  { id: 'all', label: 'All', match: () => true },
];

const STATUS_CHIP = { open: 'chip-primary', matched: 'chip-accent', completed: 'chip-success', cancelled: '' };

export default function Requests() {
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => requestsApi.list(), []);
  const [filter, setFilter] = useState('live');
  const [pending, setPending] = useState(null); // { request, action: 'cancel' | 'delete' }
  const [busy, setBusy] = useState(false);
  const [findingId, setFindingId] = useState(null);
  const navigate = useNavigate();

  /** Run the matching engine for one request (POST /matches/find/:requestId). */
  const handleFind = async (request) => {
    setFindingId(request.id);
    try {
      const { match, message } = await matchesApi.find(request.id);
      if (match) {
        toast.success(match.type === 'direct' ? 'Direct swap found!' : `${match.participants.length}-person chain swap found!`);
        navigate(`/matches/${match.id}`);
      } else {
        toast.info(message || 'No match yet. We will keep looking.');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setFindingId(null);
    }
  };

  const active = FILTERS.find((f) => f.id === filter);
  const visible = (data || []).filter(active.match);

  const confirmAction = async () => {
    const { request, action } = pending;
    setBusy(true);
    try {
      if (action === 'cancel') {
        const updated = await requestsApi.cancel(request.id);
        setData((list) => list.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
        toast.success('Request cancelled');
      } else {
        await requestsApi.remove(request.id);
        setData((list) => list.filter((r) => r.id !== request.id));
        toast.success('Request deleted');
      }
      setPending(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Swap requests"
        subtitle="What you are looking for on each journey."
        actions={<Button to="/requests/new" variant="accent">+ New request</Button>}
      />

      <div className="tabs" role="tablist" aria-label="Filter requests">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="tab" className="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
            {data && ` (${data.filter(f.match).length})`}
          </button>
        ))}
      </div>

      {loading && <Loader label="Loading requests…" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}

      {!loading && !error && visible.length === 0 && (
        <EmptyState
          icon={<IconSwap size={44} />}
          title={filter === 'live' ? 'No active requests' : `No ${active.label.toLowerCase()} requests`}
          message="Create a request for one of your journeys and we will look for passengers to swap with."
          action={<Button to="/requests/new" variant="accent">Create a request</Button>}
        />
      )}

      {visible.length > 0 && (
        <ul className="request-list">
          {visible.map((r) => {
            const j = r.journey;
            const editable = ['open', 'matched'].includes(r.status);
            const d = j ? berthDisplay(j.travelClass, j.berthNo, j.berthType) : null;
            return (
              <li key={r.id}>
                <article className={`request-card status-${r.status}`}>
                  <header className="request-head">
                    <div>
                      <h2>{j ? `${j.trainNo} · ${j.trainName}` : 'Journey removed'}</h2>
                      {j && <p>{formatDate(j.journeyDate)} · {relativeDay(j.journeyDate)} · {j.fromStn} → {j.toStn}</p>}
                    </div>
                    <span className={`chip ${STATUS_CHIP[r.status]}`}>{REQUEST_STATUS_LABELS[r.status]}</span>
                  </header>

                  {j && (
                    <p className="request-swap" aria-label={`From ${j.coach} berth ${j.berthNo} ${d.label} to ${r.wantedBerthTypes.map((t) => BERTH_LABELS[t] || t).join(' or ')}`}>
                      <span className="from">{j.coach}/{j.berthNo} {d.code}</span>
                      <span className="arrow" aria-hidden="true">→</span>
                      <span>{r.wantedBerthTypes.join(' / ')}</span>
                      {r.wantedCoaches.length > 0 && <span className="muted small">in {r.wantedCoaches.join(', ')}</span>}
                    </p>
                  )}

                  <div className="row">
                    {r.sameCoachOnly && <span className="chip">Same coach</span>}
                    {r.womenOnly && <span className="chip chip-accent">Women only</span>}
                    {r.allowChain && <span className="chip">Chain OK</span>}
                  </div>

                  {r.reason && <p className="request-reason">“{r.reason}”</p>}

                  <footer className="request-actions">
                    {r.status === 'open' && (
                      <Button size="sm" variant="accent" loading={findingId === r.id} disabled={Boolean(findingId)} onClick={() => handleFind(r)}>
                        Find match
                      </Button>
                    )}
                    {r.activeMatch && ['matched', 'completed'].includes(r.status) && (
                      <Button size="sm" variant="accent" to={`/matches/${r.activeMatch.id || r.activeMatch}`}>
                        {r.status === 'completed' ? 'View swap' : 'View match'}
                      </Button>
                    )}
                    {editable && <Button size="sm" variant="ghost" to={`/requests/${r.id}/edit`}>Edit</Button>}
                    {editable && <Button size="sm" variant="subtle" onClick={() => setPending({ request: r, action: 'cancel' })}>Cancel</Button>}
                    {r.status !== 'completed' && (
                      <Button size="sm" variant="danger" onClick={() => setPending({ request: r, action: 'delete' })}>Delete</Button>
                    )}
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(pending)}
        title={pending?.action === 'delete' ? 'Delete request?' : 'Cancel request?'}
        onClose={() => setPending(null)}
        footer={
          <>
            <Button variant="subtle" onClick={() => setPending(null)}>Go back</Button>
            <Button variant="danger" loading={busy} onClick={confirmAction}>
              {pending?.action === 'delete' ? 'Delete' : 'Cancel request'}
            </Button>
          </>
        }
      >
        <p>
          {pending?.action === 'delete'
            ? 'The request will be removed permanently.'
            : 'We will stop looking for matches for this journey.'}{' '}
          Any pending match proposal will be declined and the other passengers notified.
        </p>
      </Modal>
    </>
  );
}
