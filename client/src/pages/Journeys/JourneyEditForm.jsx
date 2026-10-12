/**
 * JourneyEditForm - edit coach / berth / booking status (e.g. after the
 * chart is prepared and the railway moved you). Shown inside a Modal.
 */
import { useState } from 'react';
import { journeysApi } from '../../api/endpoints';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { BERTH_LABELS, BOOKING_STATUSES } from '../../utils/constants';
import { berthTypeFor, coachSize } from '../../utils/berth';
import { isEmpty, validateJourneyEdit } from '../../utils/validators';
import Input from '../../components/Input/Input';
import Select from '../../components/Select/Select';
import Button from '../../components/Button/Button';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';

export default function JourneyEditForm({ journey, onCancel, onSaved }) {
  const [form, setForm] = useState({
    coach: journey.coach,
    berthNo: String(journey.berthNo),
    bookingStatus: journey.bookingStatus,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
  };

  const derived = berthTypeFor(journey.travelClass, form.berthNo);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validateJourneyEdit(form, journey.travelClass);
    setErrors(v);
    if (!isEmpty(v)) return;

    setSaving(true);
    setServerError('');
    try {
      const updated = await journeysApi.update(journey.id, {
        coach: form.coach.trim().toUpperCase(),
        berthNo: Number(form.berthNo),
        bookingStatus: form.bookingStatus,
      });
      onSaved(updated);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <ErrorMessage title="Could not save" message={serverError} />
      <div className="form-grid">
        <Input label="Coach" name="coach" value={form.coach} onChange={handleChange} error={errors.coach} maxLength={4} required />
        <Input
          label="Berth number"
          name="berthNo"
          type="number"
          min={1}
          max={coachSize(journey.travelClass)}
          value={form.berthNo}
          onChange={handleChange}
          error={errors.berthNo}
          hint={derived ? `${BERTH_LABELS[derived]} (${derived})` : undefined}
          required
        />
      </div>
      <Select
        label="Booking status"
        name="bookingStatus"
        value={form.bookingStatus}
        onChange={handleChange}
        options={BOOKING_STATUSES}
        hint="Changing to RAC/WL cancels any swap request on this journey."
      />
      <div className="form-actions">
        <Button variant="subtle" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>Save changes</Button>
      </div>
    </form>
  );
}
