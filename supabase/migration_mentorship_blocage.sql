-- Mentorat : signalement de blocage sur un exercice. L'élève dit pourquoi il
-- coince (force, douleur, compréhension, mobilité, appréhension), Sylvain
-- reçoit le signalement et peut répondre. module_id = `${noeudId}::${exerciceId}`.
create table if not exists public.mentorship_blocage (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  cause text not null check (cause in ('force', 'douleur', 'comprehension', 'mobilite', 'apprehension')),
  details jsonb not null default '{}'::jsonb,
  message text,
  cree_le timestamptz not null default now(),
  reponse text,
  repondu_le timestamptz,
  traite boolean not null default false
);

create index if not exists mentorship_blocage_eleve_idx on public.mentorship_blocage (eleve_id, cree_le desc);
create index if not exists mentorship_blocage_a_traiter_idx on public.mentorship_blocage (traite, cree_le);

alter table public.mentorship_blocage enable row level security;

-- L'élève lit ses propres signalements (et les réponses de Sylvain).
drop policy if exists "blocage_select_own" on public.mentorship_blocage;
create policy "blocage_select_own" on public.mentorship_blocage
  for select to authenticated using (auth.uid() = eleve_id);

-- L'élève crée un signalement pour lui-même, sans pouvoir écrire de réponse.
drop policy if exists "blocage_insert_own" on public.mentorship_blocage;
create policy "blocage_insert_own" on public.mentorship_blocage
  for insert to authenticated
  with check (auth.uid() = eleve_id and reponse is null and repondu_le is null and traite = false);

-- Réponse et « traité » : seulement côté serveur (service_role), depuis l'admin.
grant select, insert on public.mentorship_blocage to authenticated;
grant select, insert, update, delete on public.mentorship_blocage to service_role;

-- 01/12/2026 : « amplitude » renommé « mobilité » (à lancer si la table existait déjà).
alter table public.mentorship_blocage drop constraint if exists mentorship_blocage_cause_check;
update public.mentorship_blocage set cause = 'mobilite' where cause = 'amplitude';
alter table public.mentorship_blocage add constraint mentorship_blocage_cause_check
  check (cause in ('force', 'douleur', 'comprehension', 'mobilite', 'apprehension'));
