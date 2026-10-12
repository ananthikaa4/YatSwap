/**
 * Family regroup - /regroup
 *
 * 1. Pick 2-6 of your journeys on the same train + date and name the group.
 * 2. The server plans the fewest swaps to bring everyone into one coach
 *    (preferring a coach where other passengers are already willing to swap).
 * 3. "Regroup now" creates swap requests for the members who must move and
 *    runs the matching engine straight away.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import { groupsApi, journeysApi } from '../../api/endpoints';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import { berthDisplay } from '../../utils/berth';
import { groupMarks } from '../../lib/coachLayouts/marks';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Input from '../../components/Input/Input';
import Button from '../../components/Button/Button';
import CoachDiagram from '../../components/CoachDiagram/CoachDiagram';
import Modal from '../../components/Modal/Modal';
import Loader from '../../components/Loader/Loader';
import EmptyState from '../../components/EmptyState/EmptyState';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconUsers, IconSparkles } from '../../components/Icons';
import './Regroup.css';

/** Key that identifies "same trip": train + date + class. */
const tripKey = (j) => `${j.trainNo}|${j.journeyDate}|${j.travelClass}`;

export default function Regroup() {
  const groupsQ = useApi(() => groupsApi.list(), []);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);

  const groups = groupsQ.data || [];
  const activeId = selectedId || groups[0]?.id || null;

  return (
    <>
      <PageHeader
        title="Family regroup"
        subtitle="Travelling together but booked apart? We plan the fewest swaps to seat your group in one coach."
        actions={<Button variant="accent" onClick={() => setCreating(true)}>+ New group</Button>}
      />

      {groupsQ.loading && !groupsQ.data && <Loader label="Loading groups…" />}
      {groupsQ.error && <ErrorMessage message={groupsQ.error} onRetry={groupsQ.reload} />}

      {groupsQ.data && groups.length === 0 && (
        <EmptyState
          icon={<IconUsers size={44} />}
          title="No groups yet"
          message="Add each family member's ticket as a journey (one PNR can hold several passengers), then create a group."
          action={
            <>
              <Button variant="accent" onClick={() => setCreating(true)}>Create a group</Button>
              <Button variant="ghost" to="/journeys/new">Add a journey</Button>
            </>
          }
        />
      )}

      {groups.length > 0 && (
        <div className="regroup-layout">
          <nav aria-label="Your groups">
            <ul className="group-list">
              {groups.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    className={`group-pill ${g.id === activeId ? 'is-active' : ''}`}
                    aria-current={g.id === activeId ? 'true' : undefined}
                    onClick={() => setSelectedId(g.id)}
                  >
                    <strong>{g.name}</strong>
                    <span>{g.journeys.length} members · {g.trainNo} · {formatDate(g.journeyDate)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {activeId && (
            <GroupDetail
              key={activeId}
              groupId={activeId}
              onDeleted={() => {
                setSelectedId(null);
                groupsQ.reload();
              }}
            />
          )}
        </div>
      )}

      <Modal open={creating} title="Create a group" onClose={() => setCreating(false)} size="lg">
        <CreateGroupForm
          onCancel={() => setCreating(false)}
          onCreated={(g) => {
            setCreating(false);
            setSelectedId(g.id);
            groupsQ.reload();
          }}
        />
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Create form                                                         */
/* ------------------------------------------------------------------ */
function CreateGroupForm({ onCancel, onCreated }) {
  const toast = useToast();
  const journeysQ = useApi(() => journeysApi.list('upcoming'), []);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const journeys = journeysQ.data || [];
  // Once one journey is ticked, only journeys on the same trip may join it.
  const lockedTrip = selected.length ? tripKey(journeys.find((j) => j.id === selected[0])) : null;

  const toggle = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setErrors((e) => ({ ...e, journeys: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = {};
    if (name.trim().length < 2 || name.trim().length > 50) v.name = 'Group name must be 2-50 characters';
    if (selected.length < 2) v.journeys = 'Pick at least 2 journeys';
    if (selected.length > 6) v.journeys = 'A group can have at most 6 members';
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    try {
      const group = await groupsApi.create({ name: name.trim(), journeys: selected });
      toast.success(`Group “${group.name}” created`);
      onCreated(group);
    } catch (err) {
      setErrors({ ...getFieldErrors(err), form: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (journeysQ.loading) return <Loader label="Loading journeys…" />;
  if (journeysQ.error) return <ErrorMessage message={journeysQ.error} onRetry={journeysQ.reload} />;
  if (journeys.length < 2) {
    return (
      <EmptyState
        title="You need at least two journeys"
        message="Add the ticket of each family member first. A PNR with several passengers can be added once per passenger."
        action={<Button to="/journeys/new" variant="accent">Add a journey</Button>}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {errors.form && <ErrorMessage title="Could not create group" message={errors.form} />}
      <Input label="Group name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="e.g. Nair Family" required />

      <fieldset className={`field ${errors.journeys ? 'field-has-error' : ''}`}>
        <legend className="field-label">Members (same train, date and class)</legend>
        <ul className="member-picker">
          {journeys.map((j) => {
            const disabled = lockedTrip && tripKey(j) !== lockedTrip;
            return (
              <li key={j.id}>
                <label className={`member-option ${disabled ? 'is-disabled' : ''}`}>
                  <input type="checkbox" checked={selected.includes(j.id)} disabled={disabled} onChange={() => toggle(j.id)} />
                  <span>
                    <strong>{j.passengerName || `Passenger ••••${j.pnrLast4 || ''}`}</strong>
                    <span className="small muted">
                      {j.trainNo} · {formatDate(j.journeyDate)} · {j.coach}/{j.berthNo} {berthDisplay(j.travelClass, j.berthNo, j.berthType).code}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {errors.journeys && <p className="field-error" role="alert">{errors.journeys}</p>}
      </fieldset>

      <div className="form-actions">
        <Button variant="subtle" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="accent" loading={saving}>Create group</Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Group detail + plan                                                 */
/* ------------------------------------------------------------------ */
function GroupDetail({ groupId, onDeleted }) {
  const toast = useToast();
  const { data: group, setData, loading, error, reload } = useApi(() => groupsApi.get(groupId), [groupId]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const travelClass = group?.journeys?.[0]?.travelClass;
  const target = group?.plan?.targetCoach;
  const inTarget = useMemo(
    () => (group?.journeys || []).filter((j) => j.coach === target).map((j) => j.berthNo),
    [group, target]
  );

  if (loading && !group) return <Loader label="Loading group…" />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  if (!group) return null;

  const { plan } = group;

  const handleRegroup = async () => {
    setRunning(true);
    try {
      const data = await groupsApi.regroup(group.id);
      setResult(data);
      setData(data.group);
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await groupsApi.remove(group.id);
      toast.success('Group deleted');
      onDeleted();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <div className="stack">
      <Card
        title={group.name}
        subtitle={`${group.journeys[0]?.trainNo} ${group.journeys[0]?.trainName} · ${formatDate(group.journeyDate)} · ${travelClass}`}
        actions={<Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>Delete</Button>}
      >
        <div className={`plan-banner ${plan.together ? 'is-done' : ''}`} role="status">
          {plan.together ? (
            <p><IconSparkles size={16} /> Everyone is already in <strong>{plan.targetCoach}</strong>.</p>
          ) : (
            <p>
              Best plan: gather in <strong>{plan.targetCoach}</strong> with <strong>{plan.swapsNeeded}</strong> swap
              {plan.swapsNeeded > 1 ? 's' : ''}.
              {plan.movers.filter((m) => m.helperAvailable).length > 0 &&
                ` ${plan.movers.filter((m) => m.helperAvailable).length} already have a passenger in ${plan.targetCoach} willing to swap.`}
            </p>
          )}
        </div>

        <table className="member-table">
          <caption className="visually-hidden">Group members and their plan</caption>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Now</th>
              <th scope="col">Plan</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {group.journeys.map((j) => {
              const mover = plan.movers.find((m) => m.journeyId === j.id);
              const req = group.memberRequests?.[j.id];
              return (
                <tr key={j.id}>
                  <th scope="row">{j.passengerName || `••••${j.pnrLast4 || ''}`}</th>
                  <td>{j.coach}/{j.berthNo} {berthDisplay(j.travelClass, j.berthNo, j.berthType).code}</td>
                  <td>
                    {mover ? (
                      <>Move to {plan.targetCoach} {mover.helperAvailable && <span className="chip chip-success">helper found</span>}</>
                    ) : (
                      'Stays'
                    )}
                  </td>
                  <td>
                    {req ? (
                      req.activeMatch ? (
                        <Link to={`/matches/${req.activeMatch}`}>{req.status === 'completed' ? 'Swapped' : 'Match proposed →'}</Link>
                      ) : (
                        <span className="chip chip-primary">Looking</span>
                      )
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {!plan.together && (
          <div className="form-actions">
            <Button variant="accent" loading={running} onClick={handleRegroup}>Regroup now</Button>
          </div>
        )}
      </Card>

      {result && (result.matches.length > 0 || result.skipped.length > 0) && (
        <Card title="Result">
          {result.matches.length > 0 && (
            <ul className="result-list">
              {result.matches.map((m) => (
                <li key={m.id}>
                  <Link to={`/matches/${m.id}`}>{m.summary}</Link>
                </li>
              ))}
            </ul>
          )}
          {result.skipped.map((s) => (
            <p key={s.journeyId} className="small muted">Skipped one member: {s.reason}</p>
          ))}
        </Card>
      )}

      {target && travelClass && (
        <Card title={`Coach ${target}`} subtitle="GRP marks where your group already sits in the target coach.">
          <CoachDiagram travelClass={travelClass} coach={target} marks={groupMarks(inTarget)} />
        </Card>
      )}

      <Modal
        open={confirmDelete}
        title="Delete this group?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button variant="subtle" onClick={() => setConfirmDelete(false)}>Keep</Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>Delete group</Button>
          </>
        }
      >
        <p>The journeys stay. Regroup requests that have not been matched yet will be cancelled.</p>
      </Modal>
    </div>
  );
}
