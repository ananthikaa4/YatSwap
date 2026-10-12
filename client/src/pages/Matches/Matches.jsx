/**
 * Matches list - every swap the user takes part in, filterable by tab.
 * "Needs you" is derived on the client from each match's state.
 */
import { useState } from 'react';
import useApi from '../../hooks/useApi';
import { matchesApi } from '../../api/endpoints';
import PageHeader from '../../components/PageHeader/PageHeader';
import MatchCard, { needsMyAction } from '../../components/MatchCard/MatchCard';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconHandshake } from '../../components/Icons';
import './Matches.css';

const TABS = [
  { id: 'action', label: 'Needs you', test: needsMyAction },
  { id: 'active', label: 'Active', test: (m) => ['proposed', 'accepted'].includes(m.status) },
  { id: 'completed', label: 'Completed', test: (m) => m.status === 'completed' },
  { id: 'declined', label: 'Declined', test: (m) => m.status === 'declined' },
  { id: 'all', label: 'All', test: () => true },
];

export default function Matches() {
  const { data, loading, error, reload } = useApi(() => matchesApi.list(), []);
  const [tab, setTab] = useState('action');

  const active = TABS.find((t) => t.id === tab);
  const visible = (data || []).filter(active.test);

  return (
    <>
      <PageHeader
        title="Matches"
        subtitle="Swaps the engine found for you. Every passenger must accept before a swap is confirmed."
        actions={<Button variant="ghost" onClick={reload} loading={loading && Boolean(data)}>Refresh</Button>}
      />

      <div className="tabs" role="tablist" aria-label="Filter matches">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {data && ` (${data.filter(t.test).length})`}
          </button>
        ))}
      </div>

      {loading && !data && <Loader label="Loading matches…" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}

      {data && visible.length === 0 && (
        <EmptyState
          icon={<IconHandshake size={44} />}
          title={tab === 'action' ? 'Nothing needs you right now' : 'No matches here'}
          message="Create a swap request and press “Find match”. Matches appear here as soon as the engine finds a direct or chain swap."
          action={<Button to="/requests" variant="accent">Go to my requests</Button>}
        />
      )}

      {visible.length > 0 && (
        <ul className="match-grid">
          {visible.map((m) => (
            <li key={m.id}>
              <MatchCard match={m} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
