/**
 * Create or edit a swap request - /requests/new or /requests/:id/edit
 *
 * Controlled form that selects a journey, sets wanted berth types and
 * constraints, and previews where those berths sit using CoachDiagram.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import { journeysApi, requestsApi } from '../../api/endpoints';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { berthTypesForClass, isLowerBerth, berthDisplay } from '../../utils/berth';
import { journeyMarks } from '../../lib/coachLayouts/marks.js';
import { formatDate } from '../../utils/format';
import { isEmpty, validateSwapRequest } from '../../utils/validators';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Select from '../../components/Select/Select';
import ChoiceChips from '../../components/ChoiceChips/ChoiceChips';
import Input from '../../components/Input/Input';
import Checkbox from '../../components/Checkbox/Checkbox';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import CoachDiagram from '../../components/CoachDiagram/CoachDiagram';
import './Requests.css';

export default function RequestForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile } = useAuth();

  // Data the form depends on: the user's upcoming journeys, and (edit) the request.
  const journeysQ = useApi(() => journeysApi.list('upcoming'), []);
  const requestQ = useApi(() => (isEdit ? requestsApi.get(id) : Promise.resolve(null)), [id]);

  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  // After the useState declarations (form must be initialised), before any useEffect/useMemo or early return.
  const peersQ = useApi(
    () => (form?.journey ? journeysApi.get(form.journey) : Promise.resolve(null)),
    [form?.journey]
  );

  /* ---------- initialise the form once its data has arrived ---------- */
  useEffect(() => {
    if (form || journeysQ.loading || requestQ.loading) return;

    if (isEdit) {
      const r = requestQ.data;
      if (!r) return;
      setForm({
        journey: r.journey?.id || '',
        wantedBerthTypes: r.wantedBerthTypes,
        wantedCoaches: r.wantedCoaches.join(', '),
        sameCoachOnly: r.sameCoachOnly,
        womenOnly: r.womenOnly,
        allowChain: r.allowChain,
        reason: r.reason || '',
      });
      return;
    }

    // New request: pick the journey from query param (?journey=...), or the first available.
    const preselected = params.get('journey');
    const journeys = (journeysQ.data || []).filter((j) => j.eligibleForSwap && !j.activeRequest);
    const chosen = journeys.find((j) => j.id === preselected) || journeys[0];

    setForm({
      journey: chosen?.id || '',
      wantedBerthTypes: [],
      wantedCoaches: '',
      sameCoachOnly: true,
      womenOnly: Boolean(profile?.womenSafetyMode),
      allowChain: true,
      reason: params.get('reason') || '',
    });
  }, [form, isEdit, journeysQ.loading, requestQ.loading, requestQ.data, params, profile?.womenSafetyMode]);

  /* ---------- derived values ---------- */
  const journeyOptions = useMemo(() => {
    const list = (journeysQ.data || []).filter((j) => j.eligibleForSwap && (!j.activeRequest || isEdit));
    return list.map((j) => {
      const bDisp = berthDisplay(j.travelClass, j.berthNo, j.berthType);
      return {
        value: j.id,
        label: `${j.trainNo} ${j.trainName} · ${formatDate(j.journeyDate)} · ${j.coach}/${j.berthNo} ${bDisp.code}`,
      };
    });
  }, [journeysQ.data, isEdit]);

  const selectedJourney = useMemo(() => {
    if (!form?.journey) return null;
    if (isEdit && requestQ.data?.journey) return requestQ.data.journey;
    return (journeysQ.data || []).find((j) => j.id === form.journey) || null;
  }, [form?.journey, isEdit, requestQ.data, journeysQ.data]);

  const typeOptions = useMemo(
    () =>
      selectedJourney
        ? berthTypesForClass(selectedJourney.travelClass).map((t) => {
            const isYours = t === selectedJourney.berthType;
            return {
              value: t,
              label: t,
              disabled: isYours,
              hint: isYours ? 'current' : undefined,
            };
          })
        : [],
    [selectedJourney]
  );

  const wantsLower = (form?.wantedBerthTypes || []).some(isLowerBerth);

  if (journeysQ.loading || (isEdit && requestQ.loading) || !form) {
    return <Loader fullPage label="Preparing request form…" />;
  }

  const locked = isEdit && requestQ.data && requestQ.data.status !== 'open';

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleJourneyChange = (e) => {
    const idVal = e.target.value;
    update('journey', idVal);
    update('wantedBerthTypes', []);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (locked) return;

    const validation = validateSwapRequest(form, selectedJourney);
    setErrors(validation);
    if (!isEmpty(validation)) {
      document.querySelector(`[name="${Object.keys(validation)[0]}"]`)?.focus();
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      const payload = {
        // `journey`, not `journeyId`: both createRequestRules and
        // request.controller read req.body.journey, so the old key made every
        // create fail with 422 "Select one of your journeys".
        journey: form.journey,
        wantedBerthTypes: form.wantedBerthTypes,
        wantedCoaches: form.wantedCoaches
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
        sameCoachOnly: form.sameCoachOnly,
        womenOnly: form.womenOnly,
        allowChain: form.allowChain,
        reason: form.reason.trim(),
      };

      if (isEdit) {
        await requestsApi.update(id, payload);
        toast.success('Request updated');
      } else {
        await requestsApi.create(payload);
        toast.success('Swap request created');
      }
      navigate('/requests');
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const journeyHint = selectedJourney ? (() => {
    const bDisp = berthDisplay(selectedJourney.travelClass, selectedJourney.berthNo, selectedJourney.berthType);
    return `You currently have ${bDisp.code} (${bDisp.label}).`;
  })() : undefined;

  return (
    <>
      <PageHeader
        back={{ to: '/requests', label: 'All requests' }}
        title={isEdit ? 'Edit swap request' : 'Request a berth swap'}
        subtitle="Tell us which berths on your train you would accept in return."
      />

      {locked && (
        <div className="notice" role="alert" style={{ marginBottom: 20 }}>
          <p>This request is already {requestQ.data.status}. It can no longer be edited.</p>
        </div>
      )}

      <div className="split">
        <Card title="Your preferences" headingLevel={2}>
          <ErrorMessage title="Could not save request" message={serverError} />
          <form onSubmit={handleSubmit} noValidate>
            <fieldset disabled={locked || saving}>
              {isEdit ? (
                <p>
                  <strong>Journey:</strong>{' '}
                  {selectedJourney
                    ? (() => {
                        const bDisp = berthDisplay(selectedJourney.travelClass, selectedJourney.berthNo, selectedJourney.berthType);
                        return `${selectedJourney.trainNo} ${selectedJourney.trainName} · ${selectedJourney.coach}/${selectedJourney.berthNo} ${bDisp.code}`;
                      })()
                    : 'Journey removed'}
                </p>
              ) : (
                <Select
                  label="Journey"
                  name="journey"
                  value={form.journey}
                  onChange={handleJourneyChange}
                  options={journeyOptions}
                  placeholder="Choose a journey"
                  error={errors.journey}
                  required
                />
              )}

              <ChoiceChips
                legend="Berth types you would accept"
                options={typeOptions}
                value={form.wantedBerthTypes}
                onChange={(v) => update('wantedBerthTypes', v)}
                error={errors.wantedBerthTypes}
                hint={journeyHint}
              />

              {profile?.priorityCategory && profile.priorityCategory !== 'none' && wantsLower && (
                <div className="notice" role="note" style={{ marginBottom: 16 }}>
                  <p>Priority assist: as a priority passenger asking for a lower berth, you will be matched first.</p>
                </div>
              )}

              <Input
                label="Preferred coaches (optional)"
                name="wantedCoaches"
                value={form.wantedCoaches}
                onChange={(e) => update('wantedCoaches', e.target.value)}
                placeholder="e.g. S4, S5"
                hint="Comma-separated. Leave empty to accept any coach allowed by your choices below."
              />

              <Checkbox
                name="sameCoachOnly"
                checked={form.sameCoachOnly}
                onChange={(e) => update('sameCoachOnly', e.target.checked)}
                label="Stay in the same coach (recommended if you are travelling with others)"
              />

              <Checkbox
                name="womenOnly"
                checked={form.womenOnly}
                onChange={(e) => update('womenOnly', e.target.checked)}
                disabled={profile?.gender !== 'female'}
                label="Women travellers only (matches only with women travellers)"
              />

              <Checkbox
                name="allowChain"
                checked={form.allowChain}
                onChange={(e) => update('allowChain', e.target.checked)}
                label="Allow 3-person chain swaps (significantly improves your match chances)"
              />

              <Input
                label="Reason or note (optional)"
                name="reason"
                maxLength={200}
                value={form.reason}
                onChange={(e) => update('reason', e.target.value)}
                placeholder="e.g. Elderly parent travelling with me needs lower berth"
                hint={`${form.reason.length}/200 · Shown to matched passengers. Don't include phone numbers.`}
              />
            </fieldset>

            <div className="form-actions">
              <Button variant="subtle" to="/requests">Cancel</Button>
              <Button type="submit" variant="accent" loading={saving} disabled={locked}>
                {isEdit ? 'Save changes' : 'Create request'}
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Preview" headingLevel={2} subtitle="Dotted outlines show berths of the types you chose. They are not reserved or confirmed available.">
          {selectedJourney ? (
            <CoachDiagram
              travelClass={selectedJourney.travelClass}
              coach={selectedJourney.coach}
              marks={journeyMarks(selectedJourney, peersQ.data?.coachPeers ?? [])}
              highlightTypes={form.wantedBerthTypes}
              selectable
            />
          ) : (
            <p className="muted">Choose a journey to see your coach.</p>
          )}
          {peersQ.error && <p className="small muted">Couldn't load other passengers' requests.</p>}
        </Card>
      </div>
    </>
  );
}
