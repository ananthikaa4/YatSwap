/**
 * Supabase Storage helpers for profile photos and ticket screenshots.
 *
 * Files are stored at `<bucket>/<userId>/<kind>-<timestamp>.<ext>` so each
 * user writes only inside their own folder (matches a simple RLS policy:
 * `(storage.foldername(name))[1] = auth.uid()::text`).
 */
import { supabase, isSupabaseConfigured } from './supabase';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Returns an error message, or '' when the file is acceptable. */
export function validateImageFile(file) {
  if (!file) return 'Please choose an image';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Only JPG, PNG or WebP images are allowed';
  if (file.size > MAX_UPLOAD_BYTES) return 'Image must be 2 MB or smaller';
  return '';
}

/**
 * Upload an image and return its public URL.
 * @param {string} bucket  e.g. "avatars"
 * @param {File}   file
 * @param {string} kind    filename prefix, e.g. "avatar" or "ticket"
 */
export async function uploadImage(bucket, file, kind = 'file') {
  if (!isSupabaseConfigured) {
    throw new Error('Uploads are currently unavailable. Please try again later.');
  }
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) throw new Error('Please sign in again before uploading');

  const ext = file.name.split('.').pop().toLowerCase() || 'jpg';
  const path = `${userId}/${kind}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });
  if (error) throw new Error(error.message || 'Upload failed');

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
