-- Mentorat : chaque tentative de QCM (réussie ou non), pour que Sylvain voie
-- dans l'admin qui réussit, qui bloque et après combien d'essais.
-- Écriture uniquement côté serveur (service_role), après correction.
create table if not exists public.mentorship_qcm_tentative (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references auth.users(id) on delete cascade,
  noeud_id text not null,
  score integer not null,
  reussi boolean not null,
  cree_le timestamptz not null default now()
);
create index if not exists mentorship_qcm_tentative_eleve_idx on public.mentorship_qcm_tentative (eleve_id, noeud_id, cree_le desc);
alter table public.mentorship_qcm_tentative enable row level security;
drop policy if exists "qcm_tentative_select_own" on public.mentorship_qcm_tentative;
create policy "qcm_tentative_select_own" on public.mentorship_qcm_tentative
  for select to authenticated using (auth.uid() = eleve_id);
grant select on public.mentorship_qcm_tentative to authenticated;
grant select, insert, update, delete on public.mentorship_qcm_tentative to service_role;
