-- =============================================================================
-- YatSwap - Supabase Storage setup
-- Paste into Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to run more than once.
--
-- Creates two PUBLIC buckets and policies so that a signed-in user can only
-- upload / replace / delete files inside a folder named after their own user
-- id:  avatars/<auth.uid()>/avatar-123.png
-- Anyone can READ (the buckets are public, so getPublicUrl() works).
-- =============================================================================

-- 1. Buckets (2 MB limit, images only) --------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('tickets', 'tickets', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Policies ---------------------------------------------------------------
drop policy if exists "yatswap: upload to own folder" on storage.objects;
drop policy if exists "yatswap: update own files"     on storage.objects;
drop policy if exists "yatswap: delete own files"     on storage.objects;
drop policy if exists "yatswap: read own files"       on storage.objects;

create policy "yatswap: upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('avatars', 'tickets')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "yatswap: update own files"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('avatars', 'tickets')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "yatswap: delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'tickets')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Needed so uploads can return the created row; public URLs work without it.
create policy "yatswap: read own files"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('avatars', 'tickets')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
