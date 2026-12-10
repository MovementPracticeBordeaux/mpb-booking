// « Envoyer ma vidéo » (Sylvain, 10/12/2026) : la ligne apparaît dans la
// feuille de route quand les résultats notés semblent atteindre le critère de
// validation. C'est l'élève qui décide d'envoyer ; ce n'est qu'un repère.
// Seuls les critères chiffrés sont lus (répétitions ou durée, et nombre de
// séries) : sans chiffre lisible, on ne propose rien.
import { lireObjectif } from './mentorship-chrono';

export type PerfNotee = { series: number; valeur: number; unite: 'reps' | 'sec'; cree_le: string };

export function cibleValidation(critere?: string | null): { series: number; valeur: number; unite: 'reps' | 'sec' } | null {
  const c = (critere ?? '').toLowerCase();
  // Routines et séquences : la qualité de l'enchaînement ne se lit pas en chiffres.
  if (/routine|séquence|chaque position/.test(c)) return null;
  const o = lireObjectif(critere);
  const reps = c.match(/(\d+)\s*répétitions?/)?.[1];
  if (reps) return { series: o.series ?? 1, valeur: Number(reps), unite: 'reps' };
  if (o.effortSec) return { series: o.series ?? 1, valeur: o.effortSec, unite: 'sec' };
  return null;
}

// Un même jour, assez de séries notées au niveau de la cible.
export function resultatsSemblentOk(critere: string | null | undefined, perfs: PerfNotee[], jour: (iso: string) => string): boolean {
  const cible = cibleValidation(critere);
  if (!cible) return false;
  const parJour = new Map<string, number>();
  for (const p of perfs) {
    if (p.unite !== cible.unite || p.valeur < cible.valeur) continue;
    const j = jour(p.cree_le);
    parJour.set(j, (parJour.get(j) ?? 0) + Math.max(1, p.series));
  }
  return [...parJour.values()].some((n) => n >= cible.series);
}
