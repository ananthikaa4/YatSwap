/**
 * Journeys list - all of the user's tickets with an Upcoming / Past filter.
 * Filtering is done on the client from one fetched list (lifting the
 * selected tab into state and deriving the visible list from it).
 */
import { useState } from 'react';
import useApi from '../../hooks/useApi';
import { journeysApi } from '../../api/endpoints';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import BerthCard from '../../components/BerthCard/BerthCard';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All' },
];

export default function Journeys() {
  const { data, loading, error, reload } = useApi(() => journeysApi.list(), []);
  const [tab, setTab] = useState('upcoming');

  const visible = (data || []).filter((j) => (tab === 'all' ? true : tab === 'past' ? j.isPast : !j.isPast));

  return (
    <>
      <PageHeader
        title="My journeys"
        subtitle="Tickets you have added. Only confirmed, upcoming tickets can be swapped."
        actions={<Button to="/journeys/new" variant="accent">+ Add journey</Button>}
      />

      <div className="tabs" role="tablist" aria-label="Filter journeys">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {data && ` (${data.filter((j) => (t.id === 'all' ? true : t.id === 'past' ? j.isPast : !j.isPast)).length})`}
          </button>
        ))}
      </div>

      {loading && <Loader label="Loading journeys…" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}

      {!loading && !error && visible.length === 0 && (
        <EmptyState
          title={tab === 'past' ? 'No past journeys' : 'No journeys yet'}
          message={tab === 'past' ? 'Journeys move here after the travel date.' : 'Add a PNR to get started. We fetch the train, coach and berth automatically.'}
          action={tab !== 'past' && <Button to="/journeys/new" variant="accent">Add journey</Button>}
        />
      )}

      {visible.length > 0 && (
        <div className="grid grid-3">
          {visible.map((j) => (
            <BerthCard
              key={j.id}
              journey={j}
              to={`/journeys/${j.id}`}
              headingLevel={2}
              actions={
                j.eligibleForSwap && !j.activeRequest ? (
                  <Button size="sm" variant="accent" to={`/requests/new?journey=${j.id}`}>Request swap</Button>
                ) : (
                  <Button size="sm" variant="subtle" to={`/journeys/${j.id}`}>View details</Button>
                )
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
