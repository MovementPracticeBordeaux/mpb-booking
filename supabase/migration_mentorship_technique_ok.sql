-- Mentorat : « technique propre » (💪) déclarée par l'élève sur un exercice.
-- Un exercice marqué peut entrer dans le circuit proposé en séance (dès que
-- plusieurs exercices du jour le sont). L'élève peut le retirer à tout moment.
-- module_id = `${noeudId}::${exerciceId}`.

create table if not exists public.mentorship_technique_ok (
  eleve_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  cree_le timestamptz not null default now(),
  primary key (eleve_id, module_id)
);

alter table public.mentorship_technique_ok enable row level security;

drop policy if exists "technique_ok_select_own" on public.mentorship_technique_ok;
create policy "technique_ok_select_own" on public.mentorship_technique_ok
  for select to authenticated using (auth.uid() = eleve_id);

drop policy if exists "technique_ok_insert_own" on public.mentorship_technique_ok;
create policy "technique_ok_insert_own" on public.mentorship_technique_ok
  for insert to authenticated with check (auth.uid() = eleve_id);

drop policy if exists "technique_ok_delete_own" on public.mentorship_technique_ok;
create policy "technique_ok_delete_own" on public.mentorship_technique_ok
  for delete to authenticated using (auth.uid() = eleve_id);

drop policy if exists "technique_ok_select_admin" on public.mentorship_technique_ok;
create policy "technique_ok_select_admin" on public.mentorship_technique_ok
  for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

grant select, insert, delete on public.mentorship_technique_ok to authenticated;
grant select, insert, update, delete on public.mentorship_technique_ok to service_role;
