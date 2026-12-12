// Circuit de séance (décisions de Sylvain, 05/12/2026) :
//  - y entrent les exercices du jour dont l'élève a déclaré la technique
//    propre (💪) ; aucun autre filtre. Proposé dès qu'il y en a au moins trois ;
//  - il ne remplace pas le format individuel de chaque exercice ;
//  - base : le nombre de répétitions (ou la tenue) de l'objectif, ajustable ;
//    locomotion : une distance, 10 à 20 m selon l'élève ;
//  - on compte en tours : 3 à 5 par défaut, 3 min de récupération à la fin
//    de chaque tour.

export const NOTE_CIRCUIT = 'circuit';
// Perfs de volume (40/90, circuit) : jamais comparées aux séries à fond.
export const NOTE_CLUSTER = 'Cluster 20×1';
export const NOTES_VOLUME = ['40/90', NOTE_CIRCUIT, NOTE_CLUSTER];
export const estPerfVolume = (note?: string | null) => !!note && NOTES_VOLUME.includes(note);

export const MIN_EXERCICES_CIRCUIT = 3;
export const TOURS_MIN = 3;
export const TOURS_MAX = 5;
export const RECUP_TOUR_SEC = 180;

export type UniteCircuit = 'reps' | 'sec' | 'm';
export type BaseCircuit = { valeur: number; unite: UniteCircuit; precision?: string };

// Base d'un exercice dans le circuit, lue dans son objectif.
//  mode : 'reps' (répétitions), 'tenue' (secondes), 'temps' (Connexion :
//  durée de travail). Sans chiffre lisible : une base prudente, ajustable.
export function baseCircuit(moduleId: string, critere: string | undefined, mode: 'reps' | 'tenue' | 'temps'): BaseCircuit {
  const c = (critere ?? '').toLowerCase();
  const precision = c.match(/par (bras|jambe|côté)/)?.[0];
  if (moduleId.startsWith('locomotion')) return { valeur: 10, unite: 'm', precision: '10 à 20 m selon toi' };
  if (mode === 'reps') {
    const n = c.match(/(\d+)\s*répétitions?/)?.[1];
    return { valeur: n ? Number(n) : 5, unite: 'reps', precision };
  }
  // Pas de \b : « é » n'est pas une lettre pour \b (« 3 séries » passerait pour 3 s).
  const min = c.match(/(\d+)\s*min(ute)?s?(?![a-zà-ÿ])/)?.[1];
  const sec = c.match(/(\d+)\s*(secondes?|s)(?![a-zà-ÿ])/)?.[1];
  const valeur = sec ? Number(sec) : min ? Number(min) * 60 : mode === 'temps' ? 60 : 10;
  return { valeur, unite: 'sec', precision };
}

export function pasCircuit(unite: UniteCircuit): number {
  return unite === 'm' ? 5 : unite === 'sec' ? 5 : 1;
}

export function formaterValeur(valeur: number, unite: UniteCircuit): string {
  return formaterBase({ valeur, unite });
}

export function formaterBase(b: BaseCircuit): string {
  const v = b.unite === 'reps' ? `${b.valeur} rép.` : b.unite === 'm' ? `${b.valeur} m`
    : b.valeur >= 60 ? (b.valeur % 60 === 0 ? `${b.valeur / 60} min` : `${Math.floor(b.valeur / 60)} min ${b.valeur % 60} s`) : `${b.valeur} s`;
  return b.precision && b.unite !== 'm' ? `${v} ${b.precision}` : v;
}
