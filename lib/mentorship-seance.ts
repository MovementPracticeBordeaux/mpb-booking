// Séance du jour aménagée (décisions de Sylvain, 06/12/2026) :
//  - l'objectif prioritaire est travaillé isolé (séries classiques en
//    découverte et le temps d'acquérir une technique propre, ou 40/90) :
//    jamais en circuit ni en bi-set ;
//  - les autres exercices à la technique propre (💪) peuvent être regroupés :
//    bi-sets agonistes / antagonistes ou circuit (3 à 5 exercices) ;
//  - les exercices encore en découverte : sans format, ou un format de base ;
//  - l'élève peut retirer ou ajouter (3 au maximum) des exercices, tant que
//    le format reste respecté. À gérer selon le temps.

export const MAX_AJOUTS = 3;
export const CIRCUIT_MIN = 3;
export const CIRCUIT_MAX = 5;

// Paires agonistes / antagonistes : familles de mouvement de la bibliothèque
// (Force : Pousser / Tirer ; mobilité : chaînes antérieure / postérieure,
// les adducteurs avec l'une ou l'autre).
const ADDUCTEURS = 'Adducteurs & écart latéral';
export const OPPOSEES: Record<string, string[]> = {
  Pousser: ['Tirer'],
  Tirer: ['Pousser'],
  'Chaîne antérieure': ['Chaîne postérieure', ADDUCTEURS],
  'Chaîne postérieure': ['Chaîne antérieure', ADDUCTEURS],
  [ADDUCTEURS]: ['Chaîne antérieure', 'Chaîne postérieure'],
};

// Forme les bi-sets dans l'ordre de la liste ; ce qui reste seul est rendu à part.
export function formerBiSets<T>(items: T[], zone: (t: T) => string | undefined): { paires: [T, T][]; seuls: T[] } {
  const libres = [...items];
  const paires: [T, T][] = [];
  const seuls: T[] = [];
  while (libres.length > 0) {
    const a = libres.shift() as T;
    const za = zone(a);
    const i = za ? libres.findIndex((b) => { const zb = zone(b); return !!zb && (OPPOSEES[za] ?? []).includes(zb); }) : -1;
    if (i >= 0) paires.push([a, libres.splice(i, 1)[0]]);
    else seuls.push(a);
  }
  return { paires, seuls };
}

// Durées indicatives (minutes), récupération comprise, pour aider l'élève à
// tenir sa durée. Ce sont des repères, pas des consignes.
export const DUREES = {
  exercice: 8, // séries classiques ou découverte
  quaranteNonante: 18,
  biSet: 12, // une paire
  recuperation: 5, // outil santé
  finFormat: 3, // récupération après chaque format (règle de Sylvain)
} as const;
export function dureeCircuit(nbExercices: number, tours: number): number {
  return tours * (nbExercices + 3); // ~1 min par exercice + 3 min de récupération par tour
}
