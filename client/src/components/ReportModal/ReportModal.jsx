/**
 * ReportModal - report a co-passenger for a safety problem.
 * Optionally cancels the live swap at the same time (on by default).
 */
import { useEffect, useState } from 'react';
import { reportsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import Modal from '../Modal/Modal';
import Select from '../Select/Select';
import Input from '../Input/Input';
import Checkbox from '../Checkbox/Checkbox';
import Button from '../Button/Button';
import ErrorMessage from '../ErrorMessage/ErrorMessage';

const REASONS = [
  { value: 'no-show', label: 'Did not turn up' },
  { value: 'asked-for-money', label: 'Asked for money' },
  { value: 'abusive-language', label: 'Abusive language' },
  { value: 'harassment', label: 'Harassment / made me feel unsafe' },
  { value: 'fake-ticket', label: 'Ticket seems fake' },
  { value: 'other', label: 'Something else' },
];

export default function ReportModal({ open, onClose, matchId, people = [], matchLive = false, onReported }) {
  const [form, setForm] = useState({ reported: '', reason: '', details: '', cancelMatch: true });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');

  // Reset every time the dialog opens; pre-select when there's only one person.
  // Only re-run when the dialog opens (`people` is a new array on every render).
  useEffect(() => {
    if (open) {
      setForm({ reported: people.length === 1 ? people[0].id : '', reason: '', details: '', cancelMatch: matchLive });
      setErrors({});
      setServerError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    setErrors((er) => ({ ...er, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!form.reported) v.reported = 'Choose who you are reporting';
    if (!form.reason) v.reason = 'Choose a reason';
    if (form.reason === 'other' && form.details.trim().length < 10) v.details = 'Please describe what happened (10+ characters)';
    if (form.details.length > 500) v.details = 'Keep it under 500 characters';
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setServerError('');
    try {
      const result = await reportsApi.create({
        reported: form.reported,
        match: matchId,
        reason: form.reason,
        details: form.details.trim(),
        cancelMatch: matchLive && form.cancelMatch,
      });
      onReported?.(result);
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Report a safety problem" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="notice" role="note" style={{ marginBottom: 16 }}>
          <p>If you are in danger right now, call <a href="tel:182">RPF 182</a> or <a href="tel:139">139</a>.</p>
        </div>
        <ErrorMessage title="Could not send report" message={serverError} />
        <Select
          label="Passenger"
          name="reported"
          value={form.reported}
          onChange={handleChange}
          options={people.map((p) => ({ value: p.id, label: p.maskedName }))}
          placeholder="Choose a passenger"
          error={errors.reported}
          required
        />
        <Select label="What happened?" name="reason" value={form.reason} onChange={handleChange} options={REASONS} placeholder="Choose a reason" error={errors.reason} required />
        <Input label="Details" name="details" multiline rows={3} maxLength={500} value={form.details} onChange={handleChange} error={errors.details} hint={`${form.details.length}/500`} />
        {matchLive && (
          <Checkbox name="cancelMatch" checked={form.cancelMatch} onChange={handleChange} label="Also cancel this swap" hint="Recommended if you feel unsafe." />
        )}
        <div className="form-actions">
          <Button variant="subtle" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" loading={saving}>Send report</Button>
        </div>
      </form>
    </Modal>
  );
}
