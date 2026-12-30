-- « Ma progression » : suivi d'entraînement des élèves de cours collectifs
-- ayant une formule Illimité. Sans lien avec le Mentorat.
-- Lecture : chaque élève voit ses propres lignes (RLS). Écritures : uniquement
-- par le serveur (service_role), après vérification de la formule Illimité.

create table if not exists public.progression_seances (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.profiles(id) on delete cascade,
  date_seance date not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists progression_seances_eleve_idx on public.progression_seances(eleve_id, date_seance desc);

create table if not exists public.progression_entrees (
  id uuid primary key default gen_random_uuid(),
  seance_id uuid not null references public.progression_seances(id) on delete cascade,
  eleve_id uuid not null references public.profiles(id) on delete cascade,
  exercice text not null,
  cle_config text not null,
  options jsonb not null default '{}'::jsonb,
  mode text not null check (mode in ('cluster', 'series', 'max')),
  series integer[] not null default '{}',
  reps_par_round integer,
  rounds integer,
  volume integer not null default 0,
  meilleure_serie integer not null default 0,
  rpe smallint check (rpe between 1 and 10),
  created_at timestamptz not null default now()
);
create index if not exists progression_entrees_eleve_idx on public.progression_entrees(eleve_id, cle_config, created_at desc);

create table if not exists public.progression_objectifs (
  id uuid primary key default gen_random_uuid(),
  eleve_id uuid not null references public.profiles(id) on delete cascade,
  titre text not null,
  horizon text not null check (horizon in ('court', 'moyen')),
  cle_config text,
  cible integer,
  atteint boolean not null default false,
  atteint_le date,
  created_at timestamptz not null default now()
);
create index if not exists progression_objectifs_eleve_idx on public.progression_objectifs(eleve_id);

create table if not exists public.progression_parcours (
  eleve_id uuid not null references public.profiles(id) on delete cascade,
  parcours text not null,
  etape text not null,
  validee_le date not null,
  primary key (eleve_id, parcours, etape)
);

alter table public.progression_seances enable row level security;
alter table public.progression_entrees enable row level security;
alter table public.progression_objectifs enable row level security;
alter table public.progression_parcours enable row level security;

create policy progression_seances_lecture_propre on public.progression_seances for select to authenticated using (eleve_id = auth.uid());
create policy progression_entrees_lecture_propre on public.progression_entrees for select to authenticated using (eleve_id = auth.uid());
create policy progression_objectifs_lecture_propre on public.progression_objectifs for select to authenticated using (eleve_id = auth.uid());
create policy progression_parcours_lecture_propre on public.progression_parcours for select to authenticated using (eleve_id = auth.uid());

revoke all on public.progression_seances, public.progression_entrees, public.progression_objectifs, public.progression_parcours from anon, authenticated;
grant select on public.progression_seances, public.progression_entrees, public.progression_objectifs, public.progression_parcours to authenticated;
grant all on public.progression_seances, public.progression_entrees, public.progression_objectifs, public.progression_parcours to service_role;
