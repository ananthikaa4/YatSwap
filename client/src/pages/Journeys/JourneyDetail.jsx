/**
 * Journey detail - /journeys/:id
 * Shows realistic CoachDiagram, peers open to swapping, swap request, and actions.
 */
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import { journeysApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { REQUEST_STATUS_LABELS } from '../../utils/constants';
import { berthDisplay } from '../../utils/berth';
import { getCoachLayout, berthTypeLabel } from '../../lib/coachLayouts/index.js';
import { journeyMarks } from '../../lib/coachLayouts/marks.js';
import { formatDate, relativeDay } from '../../utils/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Button from '../../components/Button/Button';
import CoachDiagram from '../../components/CoachDiagram/CoachDiagram';
import Modal from '../../components/Modal/Modal';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconSearch } from '../../components/Icons';
import JourneyEditForm from './JourneyEditForm';
import TicketUpload from './TicketUpload';
import './Journeys.css';

export default function JourneyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: journey, setData, loading, error, status, reload } = useApi(() => journeysApi.get(id), [id]);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (loading && !journey) return <Loader fullPage label="Loading journey…" />;

  if ([400, 403, 404, 422].includes(status)) {
    return (
      <EmptyState
        icon={<IconSearch size={40} />}
        title="Journey not found"
        message="It may have been deleted, or it belongs to another account."
        action={<Button to="/journeys">Back to my journeys</Button>}
      />
    );
  }
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (!journey) return null;

  const liveRequest = journey.requests?.find((r) => ['open', 'matched'].includes(r.status));

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await journeysApi.remove(journey.id);
      toast.success('Journey deleted');
      navigate('/journeys', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const handleSaved = () => {
    setEditOpen(false);
    toast.success('Berth updated');
    reload();
  };

  const peerCount = journey.coachPeers?.length || 0;
  const layout = getCoachLayout(journey.travelClass);
  const bDisplay = berthDisplay(journey.travelClass, journey.berthNo, journey.berthType);
  const sectionLabel = layout ? berthTypeLabel(layout, journey.berthNo, journey.berthType) : journey.berthType;

  return (
    <>
      <PageHeader
        back={{ to: '/journeys', label: 'All journeys' }}
        title={`${journey.trainNo} · ${journey.trainName}`}
        subtitle={`${journey.fromName} → ${journey.toName} · ${formatDate(journey.journeyDate)} (${relativeDay(journey.journeyDate)})`}
        actions={
          <>
            <Button variant="subtle" onClick={() => setEditOpen(true)} disabled={journey.isPast}>Edit berth</Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>Delete</Button>
          </>
        }
      />

      <div className="journey-detail-layout">
        {/* Full-width Coach Diagram */}
        <Card
          title={`Coach ${journey.coach}`}
          subtitle={`${sectionLabel} of coach ${journey.coach}`}
          headingLevel={2}
        >
          <CoachDiagram
            travelClass={journey.travelClass}
            coach={journey.coach}
            marks={journeyMarks(journey, journey.coachPeers || [])}
            highlightTypes={liveRequest?.wantedBerthTypes || []}
            selectable
          />
          <p className="small muted" style={{ marginTop: 12 }}>
            {peerCount > 0
              ? `${peerCount} other passenger${peerCount > 1 ? 's' : ''} in ${journey.coach} ${peerCount > 1 ? 'are' : 'is'} open to swapping.`
              : `No one else in ${journey.coach} has asked to swap yet.`}
          </p>
        </Card>

        {/* 2-Column Grid: Berth info and Request info */}
        <div className="grid grid-2" style={{ marginTop: 24 }}>
          <Card title="Your berth" headingLevel={2}>
            <dl className="detail-facts">
              <div><dt>Coach</dt><dd>{journey.coach}</dd></div>
              <div><dt>Berth</dt><dd>{journey.berthNo} · {bDisplay.code}</dd></div>
              <div><dt>Type</dt><dd>{bDisplay.label}</dd></div>
              <div><dt>Class</dt><dd>{journey.travelClass}</dd></div>
              <div><dt>Status</dt><dd>{journey.bookingStatus}</dd></div>
              <div><dt>Source</dt><dd>{journey.source === 'pnr' ? `PNR ••••${journey.pnrLast4}` : 'Manual'}</dd></div>
            </dl>
            <TicketUpload journey={journey} onUploaded={(j) => setData((prev) => ({ ...prev, ...j }))} />
          </Card>

          <Card title="Swap request" headingLevel={2}>
            {liveRequest ? (
              <div className="request-mini">
                <p style={{ margin: 0 }}>
                  Wants <strong>{liveRequest.wantedBerthTypes.join(' / ')}</strong>
                  {liveRequest.wantedCoaches.length > 0 && <> in {liveRequest.wantedCoaches.join(', ')}</>}
                </p>
                <div className="row">
                  <span className={`chip ${liveRequest.status === 'matched' ? 'chip-accent' : 'chip-primary'}`}>
                    {REQUEST_STATUS_LABELS[liveRequest.status]}
                  </span>
                  {liveRequest.sameCoachOnly && <span className="chip">Same coach only</span>}
                  {liveRequest.womenOnly && <span className="chip chip-accent">Women only</span>}
                </div>
                <Button size="sm" variant="ghost" to={`/requests/${liveRequest.id}/edit`}>Edit request</Button>
              </div>
            ) : journey.eligibleForSwap ? (
              <>
                <p className="muted">Tell us which berth you would prefer and we will look for passengers to swap with.</p>
                <Button variant="accent" block to={`/requests/new?journey=${journey.id}`}>Request a swap</Button>
              </>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                {journey.isPast
                  ? 'This journey has already departed.'
                  : `Only confirmed (CNF) tickets can be swapped. This ticket is ${journey.bookingStatus}.`}
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Edit modal */}
      <Modal open={editOpen} title="Edit berth" onClose={() => setEditOpen(false)}>
        <JourneyEditForm journey={journey} onCancel={() => setEditOpen(false)} onSaved={handleSaved} />
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={deleteOpen}
        title="Delete this journey?"
        onClose={() => setDeleteOpen(false)}
        footer={
          <>
            <Button variant="subtle" onClick={() => setDeleteOpen(false)}>Keep it</Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>Delete journey</Button>
          </>
        }
      >
        <p>
          This removes {journey.coach}/{journey.berthNo} on {formatDate(journey.journeyDate)} and any swap request
          attached to it. Pending match proposals will be declined.
        </p>
      </Modal>
    </>
  );
}
