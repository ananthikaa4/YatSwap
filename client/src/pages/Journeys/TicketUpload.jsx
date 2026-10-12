/**
 * TicketUpload - optional ticket screenshot stored in Supabase Storage.
 * The public URL is then saved on the journey (PUT /api/journeys/:id).
 */
import { useRef, useState } from 'react';
import { journeysApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { uploadImage, validateImageFile } from '../../lib/storage';
import { isSupabaseConfigured, TICKET_BUCKET } from '../../lib/supabase';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/Button/Button';

export default function TicketUpload({ journey, onUploaded }) {
  const inputRef = useRef(null);
  const toast = useToast();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;

    const problem = validateImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const url = await uploadImage(TICKET_BUCKET, file, 'ticket');
      const updated = await journeysApi.update(journey.id, { ticketImageUrl: url });
      onUploaded(updated);
      toast.success('Ticket screenshot saved');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ marginTop: 16 }}>
      {journey.ticketImageUrl && (
        <figure className="ticket-image">
          <img src={journey.ticketImageUrl} alt={`Ticket screenshot for ${journey.trainName}`} />
          <figcaption>Only you can see this screenshot in the app.</figcaption>
        </figure>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="visually-hidden"
        onChange={handleFile}
        aria-label="Upload ticket screenshot"
        tabIndex={-1}
      />
      <Button
        size="sm"
        variant="subtle"
        loading={busy}
        onClick={() => inputRef.current?.click()}
        disabled={!isSupabaseConfigured}
        style={{ marginTop: 12 }}
      >
        {journey.ticketImageUrl ? 'Replace ticket screenshot' : 'Upload ticket screenshot'}
      </Button>
      {!isSupabaseConfigured && <p className="field-hint">Ticket uploads are currently unavailable.</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
