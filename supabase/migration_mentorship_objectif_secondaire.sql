-- Mentorat : cible de séance. En plus de l'objectif principal (prioritaire),
-- l'élève choisit jusqu'à 2 objectifs secondaires. Le choix reste en place
-- tant que l'élève ne le change pas (décision de Sylvain, 08/12/2026).

alter table public.mentorship_objectif_etat
  add column if not exists secondaire boolean not null default false;
