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
  outil: 5, // un outil travaillé isolé
  quaranteNonante: 18,
  biSet: 12, // une paire
  recuperation: 5, // outil santé
  finFormat: 3, // récupération après chaque format (règle de Sylvain)
} as const;
export function dureeCircuit(nbExercices: number, tours: number): number {
  return tours * (nbExercices + 3); // ~1 min par exercice + 3 min de récupération par tour
}

// Phases d'un objectif (décision de Sylvain, 06/12/2026) : tant qu'il n'est
// pas un minimum maîtrisé, on s'axe sur ses outils et ses régressions ;
// faisable en peu de répétitions : 40/90 + circuit d'outils ; volume correct :
// bi-set avec un objectif opposé ou une régression. Jamais en circuit.
export type PhaseObjectif = 'outils' | 'quarante' | 'series' | 'bisets' | 'inconnu';
export const SEUILS = { repsQuarante: 1, repsBiSets: 5, tenueSeries: 10, tenueBiSets: 20 } as const;

export function phaseObjectif(p: {
  propre: boolean; // 💪
  mode: 'reps' | 'tenue' | 'temps';
  maxReps: number | null; // maximum connu en répétitions
  maxSec: number | null; // meilleure tenue (secondes)
  cibleSec?: number | null; // objectif en secondes (mode temps : positions cumulées)
}): PhaseObjectif {
  if (!p.propre) return 'outils';
  if (p.mode === 'reps') {
    if (p.maxReps === null) return 'inconnu';
    return p.maxReps < SEUILS.repsQuarante ? 'outils' : p.maxReps < SEUILS.repsBiSets ? 'quarante' : 'bisets';
  }
  if (p.maxSec === null) return 'inconnu';
  if (p.mode === 'temps' && p.cibleSec) {
    const r = p.maxSec / p.cibleSec; // relatif à l'objectif (ex. 5 min cumulées)
    return r < 1 / 3 ? 'outils' : r < 2 / 3 ? 'series' : 'bisets';
  }
  return p.maxSec < SEUILS.tenueSeries ? 'outils' : p.maxSec <= SEUILS.tenueBiSets ? 'series' : 'bisets';
}

export const LIBELLES_PHASE: Record<PhaseObjectif, string> = {
  outils: 'Outils d\'abord',
  quarante: '40/90',
  series: 'Séries',
  bisets: 'Bi-set',
  inconnu: 'Séries',
};

// Échauffement compté dans la séance : au moins 15 min de routines dans les
// branches ; un échauffement articulaire de base pour l'Armure.
export const ECHAUFFEMENT_BRANCHES_MIN = 15;
export const ECHAUFFEMENT_ARMURE_MIN = 10;

export function slug(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Échauffement (décisions de Sylvain, 06/12/2026) : d'abord un échauffement
// général du corps, adaptable à toute séance (vidéo à venir de Sylvain), puis
// une routine spécifique : haut du corps si la priorité est Force ou Figures,
// bas du corps pour Flexibilité ou Locomotion ; Armure ou sans priorité : en
// alternance d'un jour à l'autre. Dans chaque zone, les routines alternent.
export const ECHAUFFEMENT_GENERAL: { nom: string; videoUrl: string | null } = { nom: 'Échauffement général du corps', videoUrl: null };
export const ROUTINES_ECHAUFFEMENT = {
  haut: [
    { nom: 'Routine haut du corps', videoUrl: 'https://youtu.be/V6JDf7t7vPQ' },
    { nom: 'Routine haut du corps 2', videoUrl: 'https://youtu.be/zO24IbMjuP8' },
  ],
  bas: [
    { nom: 'Routine bas du corps', videoUrl: 'https://youtu.be/MQcmU9BQAGY' },
  ],
} as const;

// Les trois routines fondamentales (Sylvain, 09/12/2026) : conditionnement
// spécifique et échauffement. À travailler isolées et à maîtriser avant
// d'attaquer l'Armure (3 à 5 fois par semaine), plusieurs heures de pratique :
// voyant orange recommandé, au mieux vert. Ensuite, on y pioche pour adapter
// l'échauffement au travail du jour. L'état est gardé comme celui d'un
// objectif, sous l'identifiant « routines::<id> ».
export type RoutineFondamentale = { id: 'bas' | 'haut' | 'colonne'; nom: string; role: string; videos: { nom: string; videoUrl: string }[] };
export const ROUTINES_FONDAMENTALES: RoutineFondamentale[] = [
  { id: 'bas', nom: 'Routine bas du corps', role: 'Prépare et améliore le squat.', videos: [{ nom: 'Routine bas du corps', videoUrl: 'https://youtu.be/MQcmU9BQAGY' }] },
  { id: 'haut', nom: 'Routine haut du corps', role: 'Prépare la ceinture scapulaire et les poignets pour la locomotion, les figures et la calisthénie.',
    videos: [{ nom: 'Routine haut du corps 1', videoUrl: 'https://youtu.be/V6JDf7t7vPQ' }, { nom: 'Routine haut du corps 2', videoUrl: 'https://youtu.be/zO24IbMjuP8' }] },
  { id: 'colonne', nom: 'Routine colonne vertébrale', role: 'Pour la santé de la colonne vertébrale, très importante.', videos: [{ nom: 'Routine colonne vertébrale 1', videoUrl: 'https://youtu.be/MYl0f4i7Bm0' }, { nom: 'Routine colonne vertébrale 2', videoUrl: 'https://youtu.be/fS08l4SM85Q' }] },
];
export const idRoutine = (id: RoutineFondamentale['id']) => `routines::${id}`;

// Routines conseillées pour l'échauffement, d'après les exercices du jour
// (leur zone et leur nom) ; la colonne l'est toujours.
// Haut du corps / épaules sollicitées (zone ou nom de l'exercice).
export function sollicitEpaules(texte: string): boolean {
  return /pousser|tirer|[ée]paule|bras|poignet|scap|suspension|traction|push|dips|handstand|planche|support|rowing|muscle up|figure/i.test(texte);
}

// Outil commun à tous les objectifs qui sollicitent les épaules : un seul état
// pour toute la séance (Sylvain, 09/12/2026).
export const OUTIL_EPAULES = { id: 'commun::outil::renforcement-sante-epaules', nom: 'Renforcement et santé des épaules', videoUrl: 'https://youtu.be/gdIxt_m35VE' };

export function routinesConseillees(exercices: { nom: string; zone?: string }[]): Set<RoutineFondamentale['id']> {
  const res = new Set<RoutineFondamentale['id']>(['colonne']);
  for (const e of exercices) {
    const t = `${e.zone ?? ''} ${e.nom}`;
    if (/jambe|squat|cha[iî]ne|adduct|hanche|cheville|mollet|pont|split|cosaque/i.test(t)) res.add('bas');
    if (sollicitEpaules(t)) res.add('haut');
  }
  return res;
}

export function routineEchauffement(p: { armure: boolean; priorite?: string | null; jour: number }): { nom: string; videoUrl: string } {
  const zone = !p.armure && (p.priorite === 'force' || p.priorite === 'figures') ? 'haut'
    : !p.armure && (p.priorite === 'flexibilite' || p.priorite === 'locomotion') ? 'bas'
    : p.jour % 2 === 0 ? 'haut' : 'bas';
  const l = ROUTINES_ECHAUFFEMENT[zone];
  return l[Math.floor(p.jour / 2) % l.length];
}

// Étirement passif : jamais au milieu d'une séance, à faire à distance
// (décision de Sylvain, 06/12/2026).
export const estPassif = (nom: string) => /stretch passif|étirement passif/i.test(nom);

// Vidéos qui enchaînent plusieurs exercices (routines, floor mobility…) : trop
// longues pour un circuit, elles ne sont pas proposées comme outils en séance
// (Sylvain, 09/12/2026). Liste à compléter avec lui.
export const estEnchainement = (nom: string) => /^routine|floor mobility training/i.test(nom);

// Place de certains outils dans la séance (Sylvain, 09/12/2026) :
// - echauffement : mobilité générale (épaules, colonne) — en répétitions sur
//   chaque exercice de la vidéo, dans l'échauffement ;
// - isole : ensembles pédagogiques (quadrupédie, brachiation) — isolés, en séries ;
// - maitrise : intégrables à un circuit seulement une fois maîtrisés (vert) ;
// - normal : en circuit dès qu'ils sont réalisables.
export type RegleOutil = 'echauffement' | 'isole' | 'maitrise' | 'normal';
export function regleOutil(nom: string): RegleOutil {
  if (/mobilité de la colonne vertébrale/i.test(nom)) return 'echauffement';
  // « Renforcement et santé des épaules » : renforcement global, composé de
  // plusieurs exercices -> jamais en circuit, travaillé à part (Sylvain, 09/12/2026).
  if (/renforcement et santé des épaules/i.test(nom)) return 'isole';
  if (/quadrupédie\s*[—-]\s*basic work|brachiation\s*[—-]\s*basic works?/i.test(nom)) return 'isole';
  if (/introduction au qdr|lizard\s*[—-]\s*base reptation/i.test(nom)) return 'maitrise';
  return 'normal';
}
