/**
 * Add a journey - two ways:
 *   1. "Fetch by PNR": look the PNR up, pick the passenger, confirm.
 *   2. "Enter manually": a full controlled form with inline validation.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { journeysApi, healthApi } from '../../api/endpoints';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { BOOKING_STATUSES, TRAVEL_CLASSES } from '../../utils/constants';
import { berthTypeFor, coachSize, berthDisplay } from '../../utils/berth';
import { formatDate, todayInput } from '../../utils/format';
import { isEmpty, validateManualJourney, validatePnr } from '../../utils/validators';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Input from '../../components/Input/Input';
import Select from '../../components/Select/Select';
import Button from '../../components/Button/Button';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import Loader from '../../components/Loader/Loader';
import CoachDiagram from '../../components/CoachDiagram/CoachDiagram';
import './Journeys.css';

const EMPTY_MANUAL = {
  trainNo: '',
  trainName: '',
  journeyDate: '',
  travelClass: 'SL',
  coach: '',
  berthNo: '',
  fromStn: '',
  toStn: '',
  bookingStatus: 'CNF',
};

export default function JourneyNew() {
  const [mode, setMode] = useState('pnr');

  return (
    <>
      <PageHeader title="Add a journey" subtitle="We only keep a one-way hash of your PNR, never the number itself." />

      <div className="tabs" role="tablist" aria-label="How do you want to add the journey?">
        <button type="button" role="tab" className="tab" aria-selected={mode === 'pnr'} onClick={() => setMode('pnr')}>
          Fetch by PNR
        </button>
        <button type="button" role="tab" className="tab" aria-selected={mode === 'manual'} onClick={() => setMode('manual')}>
          Enter manually
        </button>
      </div>

      <div className="journey-new-layout">
        {mode === 'pnr' ? <PnrFlow /> : <ManualForm />}
        <aside className="notice notice-info" aria-label="Tips">
          <p><strong>Where is my PNR?</strong></p>
          <p className="small">
            The 10-digit PNR is printed at the top of your e-ticket and in the IRCTC booking SMS. Only confirmed (CNF)
            berths can be swapped; RAC and waitlisted tickets can be saved and swapped once confirmed.
          </p>
        </aside>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 1. PNR lookup flow                                                  */
/* ------------------------------------------------------------------ */
function PnrFlow() {
  const navigate = useNavigate();
  const toast = useToast();

  const [pnr, setPnr] = useState('');
  const [pnrError, setPnrError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [passengerIndex, setPassengerIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isMockPnr, setIsMockPnr] = useState(false);

  useEffect(() => {
    healthApi
      .get()
      .then((res) => {
        if (res?.data?.services?.pnrProvider === 'mock' || res?.services?.pnrProvider === 'mock') {
          setIsMockPnr(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleLookup = async (e) => {
    e.preventDefault();
    const problem = validatePnr(pnr);
    setPnrError(problem);
    if (problem) return;

    setLoading(true);
    setServerError('');
    setTicket(null);
    try {
      const data = await journeysApi.lookup(pnr.trim());
      setTicket(data);
      const first = data.passengers.find((p) => !p.alreadyAdded);
      setPassengerIndex(first ? first.index : 0);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setServerError('');
    try {
      const journey = await journeysApi.create({ pnr: pnr.trim(), passengerIndex });
      toast.success(`Journey on ${journey.trainName} added`);
      navigate(`/journeys/${journey.id}`);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const selected = ticket?.passengers.find((p) => p.index === passengerIndex);

  return (
    <div className="stack">
      <Card title="Enter your PNR" headingLevel={2}>
        {isMockPnr && (
          <div className="notice notice-info" role="note" style={{ marginBottom: 16 }}>
            <p>
              <strong>Demo PNR data:</strong> this build uses a simulated PNR service. Train, coach and berth details are not live railway data.
            </p>
          </div>
        )}
        <form className="pnr-row" onSubmit={handleLookup} noValidate>
          <Input
            label="10-digit PNR"
            name="pnr"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            value={pnr}
            onChange={(e) => {
              setPnr(e.target.value.replace(/\D/g, '').slice(0, 10));
              setPnrError('');
            }}
            error={pnrError}
            placeholder="10-digit PNR"
            required
          />
          <Button type="submit" loading={loading}>Fetch details</Button>
        </form>
      </Card>

      {loading && <Loader label="Fetching ticket from the PNR service…" />}
      <ErrorMessage title="Could not add journey" message={serverError} />

      {ticket && (
        <Card
          as="article"
          headingLevel={2}
          title={`${ticket.trainNo} · ${ticket.trainName}`}
          subtitle={`${ticket.fromName} (${ticket.fromStn}) → ${ticket.toName} (${ticket.toStn}) · ${formatDate(ticket.journeyDate)} · ${ticket.travelClass}`}
        >
          <fieldset>
            <legend>Which passenger are you?</legend>
            <div className="passenger-list">
              {ticket.passengers.map((p) => {
                const bDisp = berthDisplay(ticket.travelClass, p.berthNo, p.berthType);
                return (
                  <label key={p.index} className={`passenger ${p.alreadyAdded ? 'is-disabled' : ''}`}>
                    <input
                      type="radio"
                      name="passenger"
                      value={p.index}
                      checked={passengerIndex === p.index}
                      disabled={Boolean(p.alreadyAdded)}
                      onChange={() => setPassengerIndex(p.index)}
                    />
                    <span className="passenger-name">{p.name}</span>
                    <span className="passenger-seat">
                      {p.coach}/{p.berthNo} · {bDisp.code} ({bDisp.label})
                    </span>
                    <span className={`chip chip-${p.status === 'CNF' ? 'success' : 'warning'}`}>{p.status}</span>
                    {p.alreadyAdded && (
                      <span className="chip">{p.alreadyAdded === 'you' ? 'Already added' : 'Registered by another account'}</span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {selected && (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 8 }}>Where this berth is</h3>
              <CoachDiagram
                travelClass={ticket.travelClass}
                coach={selected.coach || undefined}
                marks={[{ berthNo: selected.berthNo, kind: 'yours', tag: 'YOU', text: 'Your berth' }]}
                range="marked"
                showLegend={false}
              />
            </div>
          )}

          {selected && !selected.eligible && (
            <div className="notice" role="note" style={{ marginTop: 16 }}>
              <p>This ticket is {selected.status}. You can save it, but only confirmed (CNF) berths can be swapped.</p>
            </div>
          )}

          <div className="form-actions" style={{ marginTop: 20 }}>
            <Button variant="subtle" onClick={() => setTicket(null)}>Cancel</Button>
            <Button variant="accent" loading={saving} onClick={handleSave} disabled={!selected || Boolean(selected.alreadyAdded)}>
              Save journey
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Manual entry form                                                */
/* ------------------------------------------------------------------ */
function ManualForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_MANUAL);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const today = todayInput();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
  };

  const derivedType = berthTypeFor(form.travelClass, form.berthNo);
  const bDisp = derivedType ? berthDisplay(form.travelClass, Number(form.berthNo), derivedType) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validateManualJourney(form, today);
    setErrors(v);
    if (!isEmpty(v)) {
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      const journey = await journeysApi.create({
        ...form,
        trainNo: form.trainNo.trim(),
        trainName: form.trainName.trim(),
        coach: form.coach.trim().toUpperCase(),
        berthNo: Number(form.berthNo),
        fromStn: form.fromStn.trim().toUpperCase(),
        toStn: form.toStn.trim().toUpperCase(),
      });
      toast.success('Journey added');
      navigate(`/journeys/${journey.id}`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Journey details" headingLevel={2}>
      <ErrorMessage title="Could not add journey" message={serverError} />
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Input label="Train number" name="trainNo" inputMode="numeric" maxLength={5} value={form.trainNo} onChange={handleChange} error={errors.trainNo} placeholder="12627" required />
          <Input label="Train name" name="trainName" value={form.trainName} onChange={handleChange} error={errors.trainName} placeholder="Karnataka Express" required />
          <Input label="Journey date" name="journeyDate" type="date" min={today} value={form.journeyDate} onChange={handleChange} error={errors.journeyDate} required />
          <Select label="Class" name="travelClass" value={form.travelClass} onChange={handleChange} options={TRAVEL_CLASSES} error={errors.travelClass} required />
          <Input label="Coach" name="coach" value={form.coach} onChange={handleChange} error={errors.coach} placeholder="S4" maxLength={4} required />
          <Input
            label="Berth / seat number"
            name="berthNo"
            type="number"
            min={1}
            max={coachSize(form.travelClass)}
            value={form.berthNo}
            onChange={handleChange}
            error={errors.berthNo}
            hint={bDisp ? `This is a ${bDisp.label} (${bDisp.code})` : `1-${coachSize(form.travelClass)}`}
            required
          />
          <Input label="From station code" name="fromStn" value={form.fromStn} onChange={handleChange} error={errors.fromStn} placeholder="SBC" maxLength={5} required />
          <Input label="To station code" name="toStn" value={form.toStn} onChange={handleChange} error={errors.toStn} placeholder="NDLS" maxLength={5} required />
          <Select label="Booking status" name="bookingStatus" value={form.bookingStatus} onChange={handleChange} options={BOOKING_STATUSES} hint="Only CNF tickets can be swapped" />
        </div>

        {derivedType && Number(form.berthNo) > 0 && (
          <div style={{ marginTop: 20 }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 8 }}>Where this berth is</h3>
            <CoachDiagram
              travelClass={form.travelClass}
              coach={form.coach || undefined}
              marks={[{ berthNo: Number(form.berthNo), kind: 'yours', tag: 'YOU', text: 'Your berth' }]}
              range="marked"
              showLegend={false}
            />
          </div>
        )}

        <div className="form-actions" style={{ marginTop: 24 }}>
          <Button variant="subtle" to="/journeys">Cancel</Button>
          <Button type="submit" variant="accent" loading={saving}>Save journey</Button>
        </div>
      </form>
    </Card>
  );
}
