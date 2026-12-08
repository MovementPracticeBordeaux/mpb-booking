-- Mentorat : un quatrième état, « difficile » (entre « pas encore » et
-- « réalisable »), pour les objectifs comme pour leurs outils
-- (décision de Sylvain, 08/12/2026).

alter table public.mentorship_objectif_etat
  drop constraint if exists mentorship_objectif_etat_etat_check;
alter table public.mentorship_objectif_etat
  add constraint mentorship_objectif_etat_etat_check
  check (etat in ('pas_encore', 'difficile', 'realisable', 'atteint'));
