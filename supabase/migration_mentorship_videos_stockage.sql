-- Mentorat : vidéos de validation filmées directement sur le site.
-- Espace de stockage privé « mentorat-videos » (50 Mo max par fichier, limite
-- de l'offre gratuite). Chaque élève dépose dans son propre dossier
-- (<son id>/...) et ne lit que ses fichiers ; Sylvain les regarde depuis
-- l'admin (accès serveur). Les fichiers sont supprimés automatiquement
-- 30 jours après la validation ou le refus (tâche quotidienne), pour rester
-- sous 1 Go ; la colonne video_supprimee_le le note.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mentorat-videos', 'mentorat-videos', false, 52428800, array['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "mentorat_videos_insert_own" on storage.objects;
create policy "mentorat_videos_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'mentorat-videos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mentorat_videos_select_own" on storage.objects;
create policy "mentorat_videos_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'mentorat-videos' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.mentorship_progression add column if not exists video_supprimee_le timestamptz;
