-- Mentorat : formats de séance (Découverte / Structuré / Rythmé).
-- 1) Le ressenti de l'élève sur un exercice (expérience, sensation, technique)
--    choisit l'étape et donc le format proposé ; la question revient selon sa
--    réponse. module_id = `${noeudId}::${exerciceId}`.
-- 2) Séance test des maximums (toutes les 3 semaines) : une perf notée en test
--    sert de maximum pour calculer le 40/90 (40 % du max, toutes les 90 s, 10 fois).

create table if not exists public.mentorship_ressenti (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  experience text not null check (experience in ('decouvre', 'connais', 'maitrise')),
  sensation text not null check (sensation in ('facile', 'correct', 'difficile')),
  technique text not null check (technique in ('propre', 'pas_sur')),
  cree_le timestamptz not null default now()
);

create index if not exists mentorship_ressenti_eleve_idx on public.mentorship_ressenti (eleve_id, module_id, cree_le desc);

alter table public.mentorship_ressenti enable row level security;

drop policy if exists "ressenti_select_own" on public.mentorship_ressenti;
create policy "ressenti_select_own" on public.mentorship_ressenti
  for select to authenticated using (auth.uid() = eleve_id);

drop policy if exists "ressenti_insert_own" on public.mentorship_ressenti;
create policy "ressenti_insert_own" on public.mentorship_ressenti
  for insert to authenticated with check (auth.uid() = eleve_id);

drop policy if exists "ressenti_select_admin" on public.mentorship_ressenti;
create policy "ressenti_select_admin" on public.mentorship_ressenti
  for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

grant select, insert on public.mentorship_ressenti to authenticated;
grant select, insert, update, delete on public.mentorship_ressenti to service_role;

alter table public.mentorship_perf add column if not exists test_max boolean not null default false;
