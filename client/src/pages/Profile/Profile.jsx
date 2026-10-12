/**
 * Profile - edit preferences, upload a photo to Supabase Storage, and
 * delete the account (right to erasure).
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { uploadImage, validateImageFile } from '../../lib/storage';
import { AVATAR_BUCKET, isSupabaseConfigured } from '../../lib/supabase';
import { GENDERS, LANGUAGES, PRIORITY_CATEGORIES } from '../../utils/constants';
import { isEmpty, validateProfile } from '../../utils/validators';
import PageHeader from '../../components/PageHeader/PageHeader';
import Card from '../../components/Card/Card';
import Input from '../../components/Input/Input';
import Select from '../../components/Select/Select';
import Checkbox from '../../components/Checkbox/Checkbox';
import Button from '../../components/Button/Button';
import Avatar from '../../components/Avatar/Avatar';
import TrustBadge from '../../components/TrustBadge/TrustBadge';
import Modal from '../../components/Modal/Modal';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconStar } from '../../components/Icons';
import './Profile.css';

/** Copy only the editable fields out of the profile into form state. */
const toForm = (p) => ({
  displayName: p.displayName || '',
  gender: p.gender || '',
  language: p.language || 'en',
  priorityCategory: p.priorityCategory || 'none',
  womenSafetyMode: Boolean(p.womenSafetyMode),
  phoneLast4: p.phoneLast4 || '',
});

export default function Profile() {
  const { profile, updateProfile, deleteAccount } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(() => toForm(profile));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  // Re-sync if the profile changes elsewhere (e.g. after avatar upload).
  useEffect(() => {
    setForm(toForm(profile));
  }, [profile]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => {
      const next = { ...f, [name]: type === 'checkbox' ? checked : value };
      // Turning gender away from female switches safety mode off automatically.
      if (name === 'gender' && value !== 'female') next.womenSafetyMode = false;
      return next;
    });
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(profile));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validateProfile(form);
    setErrors(v);
    if (!isEmpty(v)) return;

    setSaving(true);
    setServerError('');
    try {
      await updateProfile({
        ...form,
        displayName: form.displayName.trim(),
      });
      toast.success('Profile saved');
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Your profile" subtitle="Other passengers only see your masked name, language and trust score." />

      <div className="split">
        <Card title="Preferences" headingLevel={2}>
          <ErrorMessage title="Could not save" message={serverError} />
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <Input
                label="Full name"
                name="displayName"
                value={form.displayName}
                onChange={handleChange}
                error={errors.displayName}
                hint={`Shown to others as “${profile.maskedName}”`}
                required
              />
              <Input label="Email" value={profile.email} disabled hint="Managed by your sign-in provider" readOnly />
              <Select label="Preferred language" name="language" value={form.language} onChange={handleChange} options={LANGUAGES} hint="Used by chat translation and YatriBot" />
              <Select label="Gender" name="gender" value={form.gender} onChange={handleChange} options={GENDERS} />
              <Select
                label="Priority category"
                name="priorityCategory"
                value={form.priorityCategory}
                onChange={handleChange}
                options={PRIORITY_CATEGORIES}
                hint="Priority passengers get lower berths first"
              />
              <Input
                label="Phone (last 4 digits)"
                name="phoneLast4"
                inputMode="numeric"
                maxLength={4}
                value={form.phoneLast4}
                onChange={(e) => handleChange({ target: { name: 'phoneLast4', value: e.target.value.replace(/\D/g, '') } })}
                error={errors.phoneLast4}
                hint="Optional. Helps the TTE verify you; the full number is never stored."
              />
            </div>

            <Checkbox
              name="womenSafetyMode"
              checked={form.womenSafetyMode}
              onChange={handleChange}
              disabled={form.gender !== 'female'}
              error={errors.womenSafetyMode}
              label="Women safety mode"
              hint="New swap requests default to matching only with women travellers."
            />

            <div className="form-actions">
              <Button variant="subtle" onClick={() => { setForm(toForm(profile)); setErrors({}); }} disabled={!dirty || saving}>
                Reset
              </Button>
              <Button type="submit" loading={saving} disabled={!dirty}>Save changes</Button>
            </div>
          </form>
        </Card>

        <div className="stack">
          <AvatarCard />
          <Card title="Reputation" headingLevel={2}>
            <TrustBadge score={profile.trustScore} badge={profile.badge} />
            <dl className="profile-stats">
              <div><dt>Completed swaps</dt><dd>{profile.completedSwaps}</dd></div>
              <div><dt>Average rating</dt><dd>{profile.ratingCount ? <>{profile.ratingAverage.toFixed(1)} <IconStar size={14} filled style={{ display: 'inline-block', verticalAlign: 'baseline' }} /></> : '—'}</dd></div>
              <div><dt>Yatri points</dt><dd>{profile.yatriPoints}</dd></div>
              <div><dt>Good Samaritan</dt><dd>{profile.goodSamaritanCount}</dd></div>
            </dl>
          </Card>
          <DangerZone onDelete={async () => { await deleteAccount(); navigate('/login', { replace: true }); }} />
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Avatar upload (Supabase Storage)                                    */
/* ------------------------------------------------------------------ */
function AvatarCard() {
  const { profile, updateProfile } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Free the object URL when the preview changes or the card unmounts.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const problem = validateImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }

    setError('');
    setPreview(URL.createObjectURL(file)); // instant local preview
    setBusy(true);
    try {
      const url = await uploadImage(AVATAR_BUCKET, file, 'avatar');
      await updateProfile({ avatarUrl: url });
      toast.success('Profile photo updated');
      setPreview('');
    } catch (err) {
      setError(getErrorMessage(err));
      setPreview('');
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async () => {
    setBusy(true);
    try {
      await updateProfile({ avatarUrl: '' });
      toast.info('Profile photo removed');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Profile photo" headingLevel={2}>
      <div className="avatar-row">
        <Avatar src={preview || profile.avatarUrl} name={profile.displayName} size={88} />
        <div className="stack" style={{ gap: 8 }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="visually-hidden"
            onChange={handleFile}
            aria-label="Choose a profile photo"
            tabIndex={-1}
          />
          <Button size="sm" loading={busy} onClick={() => inputRef.current?.click()} disabled={!isSupabaseConfigured}>
            {profile.avatarUrl ? 'Change photo' : 'Upload photo'}
          </Button>
          {profile.avatarUrl && (
            <Button size="sm" variant="subtle" onClick={removePhoto} disabled={busy}>Remove</Button>
          )}
        </div>
      </div>
      <p className="field-hint">
        {isSupabaseConfigured ? 'JPG, PNG or WebP, up to 2 MB.' : 'Photo uploads are currently unavailable.'}
      </p>
      {error && <p className="field-error" role="alert">{error}</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Account deletion                                                    */
/* ------------------------------------------------------------------ */
function DangerZone({ onDelete }) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    setOpen(false);
    setConfirmText('');
    setError('');
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Card title="Delete account" headingLevel={2} className="danger-zone">
      <p className="small muted">Removes your profile, journeys, requests and messages from YatSwap. This cannot be undone.</p>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>Delete my account</Button>

      <Modal
        open={open}
        title="Delete your account?"
        onClose={close}
        footer={
          <>
            <Button variant="subtle" onClick={close}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={confirmText !== 'DELETE'} onClick={handleDelete}>
              Delete permanently
            </Button>
          </>
        }
      >
        <ErrorMessage message={error} />
        <p>Any swap that is still pending will be declined for the other passengers.</p>
        <Input label='Type "DELETE" to confirm' value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
      </Modal>
    </Card>
  );
}
