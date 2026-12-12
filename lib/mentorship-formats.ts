import { estPerfVolume } from './mentorship-circuit';
// Formats de séance du Mentorat (cadre validé avec Sylvain le 04/12/2026).
//
// Principe : la qualité d'abord. Le format se mérite, exercice par exercice :
//  - Découverte : pas de format, pas de chrono, l'élève prend son temps ;
//  - Structuré  : séries et récupération fixées, sans enchaînement imposé ;
//  - Rythmé     : le format propre à la branche, une fois l'exercice maîtrisé.
// L'étape vient du ressenti de l'élève (expérience, sensation, technique),
// demandé à la première rencontre avec l'exercice puis régulièrement selon sa
// réponse. Le suivi chiffré sert de garde-fou (le 40/90 exige un maximum).
//
// Formats par branche, à l'étape Rythmé :
//  - Force et mobilité active, en répétitions : 40/90 = une série à 40 % du
//    maximum toutes les 90 s, 10 fois ; le chrono ne s'arrête jamais. Évolution :
//    un exercice composé pris dans la chaîne de progression (même thème).
//  - Figures : le temps de maintien en isométrie.
//  - Locomotion : F.A.I.A (Fragmenter, Assembler, Injecter, Amplifier) ; le
//    Shaker seulement avec des mouvements isolés et maîtrisés ; métronome à
//    60 BPM, blocs de pratique continue (3 min non-stop) ; jamais la vitesse.
//  - Connexion : temps de travail puis récupération, sans compte à rebours.
//  - Mobilité : alternance de deux zones opposées une fois la technique en place.

export type Experience = 'decouvre' | 'connais' | 'maitrise';
export type Sensation = 'facile' | 'correct' | 'difficile';
export type Technique = 'propre' | 'pas_sur';
export type Ressenti = { module_id: string; experience: Experience; sensation: Sensation; technique: Technique; cree_le: string };
export type Etape = 'decouverte' | 'structure' | 'rythme';

export const LIBELLES_EXPERIENCE: Record<Experience, string> = { decouvre: 'Je découvre', connais: 'Je le connais un peu', maitrise: 'Je le maîtrise' };
export const LIBELLES_SENSATION: Record<Sensation, string> = { facile: 'Facile', correct: 'Correct', difficile: 'Difficile' };
export const LIBELLES_TECHNIQUE: Record<Technique, string> = { propre: 'Ma technique est propre', pas_sur: 'Je ne suis pas sûr de ma technique' };
export const LIBELLES_ETAPE: Record<Etape, string> = { decouverte: 'Découverte', structure: 'Structuré', rythme: 'Rythmé' };

// Étape d'après le dernier ressenti. Sans réponse : Découverte (prudence).
export function etapeDepuisRessenti(r: Pick<Ressenti, 'experience' | 'sensation' | 'technique'> | null | undefined): Etape {
  if (!r || r.experience === 'decouvre') return 'decouverte';
  if (r.technique === 'pas_sur') return r.experience === 'maitrise' ? 'structure' : 'decouverte';
  if (r.experience === 'connais') return 'structure';
  return r.sensation === 'difficile' ? 'structure' : 'rythme';
}

// La question est posée à la première rencontre avec l'exercice, puis revient
// toutes les 3 séances, deux fois seulement (décision de Sylvain, 04/12/2026).
// Ensuite, l'élève met à jour son ressenti lui-même quand il le souhaite.
// Un élève qui maîtrise n'est plus interrogé : il choisit librement sa variante.
export const SEANCES_ENTRE_QUESTIONS = 3;
export const RELANCES_QUESTION = 2;

// reponses : ressentis de l'élève sur cet exercice, du plus récent au plus ancien.
// joursPratiques : jours (AAAA-MM-JJ) où il a noté une perf sur l'exercice.
export function questionDue(reponses: Pick<Ressenti, 'experience' | 'cree_le'>[], joursPratiques: string[]): boolean {
  const dernier = reponses[0];
  // Première question seulement une fois l'exercice essayé (au moins une perf
  // notée) : l'élève doit l'avoir fait pour savoir ce qu'il en pense.
  if (!dernier) return joursPratiques.length > 0;
  if (dernier.experience === 'maitrise' || reponses.length > RELANCES_QUESTION) return false;
  const depuis = new Date(dernier.cree_le).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
  const seancesDepuis = new Set(joursPratiques.filter((j) => j > depuis)).size;
  return seancesDepuis >= SEANCES_ENTRE_QUESTIONS;
}

// Récupération à la fin de chaque format (40/90, bloc de Locomotion…) :
// au moins 3 minutes. Elle fait partie du temps de séance.
export const RECUP_FIN_FORMAT_SEC = 180;

// --- Cluster 20×1 (Sylvain, 12/12/2026) ---
// Une répétition, 15 à 20 s de repos, jusqu'à 20 répétitions, une seule
// série, sans lest. Proposé à la place du 40/90 sur un exercice vert de
// callisthénie quand le maximum n'est que de 4 ou 5 répétitions.
export const CLUSTER = { repsMax: 20, reposMinSec: 15, reposMaxSec: 20, maxMin: 4, maxMax: 5 } as const;
const MOTS_CLUSTER = /traction|pull[\s-]?up|chin[\s-]?up|rowing|\brow\b|dips?\b|push[\s-]?up|pompe|muscle[\s-]?up|pistol|shrimp|squat (?:unilat|sur une jambe)/i;
export function exerciceCluster(nom: string): boolean {
  if (/scap|protraction|r[ée]traction/i.test(nom)) return false; // travail scapulaire, pas de force
  return MOTS_CLUSTER.test(nom);
}
export function clusterIndique(nom: string, vert: boolean, maximum: number | null | undefined): boolean {
  return vert && maximum != null && maximum >= CLUSTER.maxMin && maximum <= CLUSTER.maxMax && exerciceCluster(nom);
}

// --- 40/90 ---
export const QUARANTE_NONANTE = { pourcentage: 0.4, intervalleSec: 90, series: 10 } as const;
// Durée totale, récupération de fin comprise (15 + 3 = 18 min).
export const DUREE_4090_MIN = (QUARANTE_NONANTE.intervalleSec * QUARANTE_NONANTE.series + RECUP_FIN_FORMAT_SEC) / 60;

// Répétitions par série : 40 % du maximum, arrondi, au moins 1.
export function repsQuaranteNonante(maximum: number): number {
  return Math.max(1, Math.round(maximum * QUARANTE_NONANTE.pourcentage));
}

// Maximum utilisé pour le 40/90 : le dernier test s'il existe, sinon la
// meilleure série notée (estimation prudente, puisqu'une série dans un bloc
// de plusieurs séries reste sous le vrai maximum).
// Les séries au format 40/90 (note « 40/90 ») sont ignorées : volontairement
// sous le maximum. Une série notée après le dernier test et qui le dépasse
// devient le nouveau maximum.
export type PerfPourMax = { valeur: number; unite: 'reps' | 'sec'; cree_le: string; test_max?: boolean | null; note?: string | null };
export function maximumConnu(perfs: PerfPourMax[]): { valeur: number; source: 'test' | 'estimation'; date: string } | null {
  const reps = perfs.filter((p) => p.unite === 'reps' && Number(p.valeur) > 0 && !estPerfVolume(p.note));
  if (reps.length === 0) return null;
  const test = reps.filter((p) => p.test_max).sort((a, b) => b.cree_le.localeCompare(a.cree_le))[0];
  const candidates = test ? reps.filter((p) => p.cree_le > test.cree_le && Number(p.valeur) > Number(test.valeur)) : reps;
  if (test && candidates.length === 0) return { valeur: Number(test.valeur), source: 'test', date: test.cree_le };
  const meilleure = candidates.reduce((a, b) => (Number(b.valeur) > Number(a.valeur) ? b : a));
  return { valeur: Number(meilleure.valeur), source: 'estimation', date: meilleure.cree_le };
}

// Séance test des maximums : proposée toutes les 3 semaines.
export const JOURS_ENTRE_TESTS = 21;
export function testMaxDu(dernierTest: string | null | undefined, maintenant: Date = new Date()): boolean {
  if (!dernierTest) return true;
  return maintenant.getTime() - new Date(dernierTest).getTime() >= JOURS_ENTRE_TESTS * 86400000;
}

// Meilleure tenue notée (en secondes), pour le travail de maintien des figures.
export function meilleureTenue(perfs: PerfPourMax[]): number | null {
  const s = perfs.filter((p) => p.unite === 'sec' && Number(p.valeur) > 0 && !estPerfVolume(p.note)).map((p) => Number(p.valeur));
  return s.length > 0 ? Math.max(...s) : null;
}

// Zones qui s'alternent en mobilité (sous-groupes de la bibliothèque
// Flexibilité), validées par Sylvain : chaîne antérieure <-> postérieure, et
// les adducteurs avec l'une ou l'autre. Les routines générales n'ont pas de paire.
const ADDUCTEURS = 'Adducteurs & écart latéral';
export const ZONES_OPPOSEES: Record<string, string[]> = {
  'Chaîne antérieure': ['Chaîne postérieure', ADDUCTEURS],
  'Chaîne postérieure': ['Chaîne antérieure', ADDUCTEURS],
  [ADDUCTEURS]: ['Chaîne antérieure', 'Chaîne postérieure'],
};

// Famille de format d'un exercice de la séance.
export type FamilleFormat = 'force' | 'mobilite' | 'figures' | 'locomotion' | 'connexion' | 'recuperation';
export function familleFormat(moduleId: string, theme?: string, recuperation?: boolean): FamilleFormat {
  if (recuperation || theme === 'recuperation') return 'recuperation';
  const domaine = moduleId.split('-')[0];
  if (domaine === 'figures') return 'figures';
  if (domaine === 'locomotion') return 'locomotion';
  if (domaine === 'connexion') return 'connexion';
  if (domaine === 'flexibilite' || theme === 'mobilite') return 'mobilite';
  return 'force';
}

// F.A.I.A en Locomotion, selon l'étape.
export const FAIA: Record<Etape, { titre: string; texte: string }[]> = {
  decouverte: [
    { titre: 'Fragmenter', texte: "Isole le mouvement et travaille-le seul, lentement, jusqu'à ce que chaque partie soit propre." },
  ],
  structure: [
    { titre: 'Fragmenter', texte: 'Reprends les parties encore fragiles, seules.' },
    { titre: 'Assembler', texte: "Enchaîne ce mouvement avec un ou deux mouvements que tu maîtrises déjà, toujours sans chercher la vitesse." },
  ],
  rythme: [
    { titre: 'Injecter', texte: 'Place ce mouvement dans un flow continu : 3 minutes non-stop au métronome (60 BPM), puis récupère.' },
    { titre: 'Amplifier', texte: "Allonge la durée du bloc ou cherche plus de mobilité dans le mouvement. Jamais plus de vitesse : ce n'est pas l'objectif." },
  ],
};
export const BLOC_LOCOMOTION_SEC = 180;
export const METRONOME_BPM = 60;
