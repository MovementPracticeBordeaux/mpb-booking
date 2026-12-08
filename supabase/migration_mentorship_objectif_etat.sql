-- Mentorat : état de chaque objectif déclaré par l'élève, et objectif prioritaire.
--  etat : 'pas_encore' (pas encore réalisable), 'realisable' (en partie, pas
--  encore atteint ; remplace le 💪), 'atteint'. prioritaire : l'objectif que
--  l'élève travaille en premier (un pour l'Armure, puis un par branche au plus).
-- Reprend les 💪 existants (mentorship_technique_ok) comme « réalisable ».

create table if not exists public.mentorship_objectif_etat (
  eleve_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  etat text not null default 'pas_encore' check (etat in ('pas_encore', 'realisable', 'atteint')),
  prioritaire boolean not null default false,
  modifie_le timestamptz not null default now(),
  primary key (eleve_id, module_id)
);

alter table public.mentorship_objectif_etat enable row level security;

drop policy if exists "objectif_etat_select_own" on public.mentorship_objectif_etat;
create policy "objectif_etat_select_own" on public.mentorship_objectif_etat
  for select to authenticated using (auth.uid() = eleve_id);
drop policy if exists "objectif_etat_insert_own" on public.mentorship_objectif_etat;
create policy "objectif_etat_insert_own" on public.mentorship_objectif_etat
  for insert to authenticated with check (auth.uid() = eleve_id);
drop policy if exists "objectif_etat_update_own" on public.mentorship_objectif_etat;
create policy "objectif_etat_update_own" on public.mentorship_objectif_etat
  for update to authenticated using (auth.uid() = eleve_id) with check (auth.uid() = eleve_id);
drop policy if exists "objectif_etat_delete_own" on public.mentorship_objectif_etat;
create policy "objectif_etat_delete_own" on public.mentorship_objectif_etat
  for delete to authenticated using (auth.uid() = eleve_id);
drop policy if exists "objectif_etat_select_admin" on public.mentorship_objectif_etat;
create policy "objectif_etat_select_admin" on public.mentorship_objectif_etat
  for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

grant select, insert, update, delete on public.mentorship_objectif_etat to authenticated;
grant select, insert, update, delete on public.mentorship_objectif_etat to service_role;

insert into public.mentorship_objectif_etat (eleve_id, module_id, etat)
select eleve_id, module_id, 'realisable' from public.mentorship_technique_ok
on conflict (eleve_id, module_id) do nothing;
