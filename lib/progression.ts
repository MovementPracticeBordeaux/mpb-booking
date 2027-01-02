// « Ma progression » : catalogue des exercices et calculs (volume, max,
// intensité, RPE). Réservé aux élèves de cours collectifs en formule
// Illimité. Sans lien avec le Mentorat.

export type Categorie = 'calisthenics' | 'handstand' | 'arm_balance';
export type Unite = 'reps' | 'secondes';
export type Mode = 'cluster' | 'series' | 'max';

export type Choix = { id: string; libelle: string };
export type GroupeOptions = { cle: string; libelle: string; couleur: string; choix: Choix[]; defaut: string };
export type Exercice = {
  id: string;
  nom: string;
  categorie: Categorie;
  unite: Unite;
  groupes: GroupeOptions[];
  lest: boolean;
};

export const CATEGORIES: { id: Categorie; libelle: string }[] = [
  { id: 'calisthenics', libelle: 'Calisthenics' },
  { id: 'handstand', libelle: 'Handstand' },
  { id: 'arm_balance', libelle: 'Arm Balance' },
];

export const COULEURS_GROUPES: Record<string, string> = {
  variante: '#FF8A00',
  support: '#3FC1FF',
  assistance: '#34D399',
  execution: '#F472B6',
  lest: '#A78BFA',
};

function g(cle: string, libelle: string, choix: [string, string][], defaut?: string): GroupeOptions {
  return { cle, libelle, couleur: COULEURS_GROUPES[cle] ?? '#FF8A00', choix: choix.map(([id, l]) => ({ id, libelle: l })), defaut: defaut ?? choix[0][0] };
}

const BARRE_ANNEAUX = g('support', 'Support', [['barre', 'Barre'], ['anneaux', 'Anneaux']]);

export const EXERCICES: Exercice[] = [
  { id: 'pushup', nom: 'Push-up', categorie: 'calisthenics', unite: 'reps', lest: true, groupes: [
    g('variante', 'Variante', [['classique', 'Classique'], ['triceps', 'Triceps'], ['pseudo_planche', 'Pseudo planche'], ['pike', 'Pike'], ['archer', 'Archer']]),
    g('support', 'Support', [['sol', 'Sol'], ['parallettes', 'Parallettes'], ['anneaux', 'Anneaux']]),
    g('assistance', 'Assistance', [['genoux', 'Genoux au sol'], ['descente_seule', 'Descente seule, remontée genoux'], ['aucune', 'Sans assistance']], 'aucune'),
  ] },
  { id: 'rowing', nom: 'Rowing', categorie: 'calisthenics', unite: 'reps', lest: false, groupes: [
    g('variante', 'Variante', [['1_4', '1/4'], ['2_4', '2/4'], ['3_4', '3/4'], ['full', 'Full']], 'full'),
    BARRE_ANNEAUX,
  ] },
  { id: 'dips', nom: 'Dips', categorie: 'calisthenics', unite: 'reps', lest: true, groupes: [
    g('variante', 'Variante', [['L', 'L (pecs)'], ['I', 'I (deltoïdes)']]),
    g('support', 'Support', [['barres', 'Barres'], ['anneaux', 'Anneaux']]),
    g('assistance', 'Assistance', [['assiste', 'Assisté'], ['aucune', 'Sans assistance']], 'aucune'),
  ] },
  { id: 'traction', nom: 'Traction', categorie: 'calisthenics', unite: 'reps', lest: true, groupes: [
    g('variante', 'Variante', [['pull_up', 'Pull-up'], ['chin_up', 'Chin-up']]),
    BARRE_ANNEAUX,
    g('assistance', 'Assistance', [['pieds_sol', 'Pieds au sol'], ['montee_assistee', 'Montée assistée'], ['excentrique', 'Excentrique'], ['aucune', 'Sans assistance']], 'aucune'),
  ] },
  { id: 'muscle_up', nom: 'Muscle-up', categorie: 'calisthenics', unite: 'reps', lest: true, groupes: [BARRE_ANNEAUX] },
  { id: 'skin_the_cat', nom: 'Skin the cat', categorie: 'calisthenics', unite: 'reps', lest: false, groupes: [BARRE_ANNEAUX] },
  { id: 'pelican_curl', nom: 'Pelican curl', categorie: 'calisthenics', unite: 'reps', lest: false, groupes: [] },
  { id: 'front_lever', nom: 'Front lever', categorie: 'calisthenics', unite: 'reps', lest: false, groupes: [BARRE_ANNEAUX] },
  { id: 'back_lever', nom: 'Back lever', categorie: 'calisthenics', unite: 'reps', lest: false, groupes: [BARRE_ANNEAUX] },
  { id: 'planche', nom: 'Planche', categorie: 'calisthenics', unite: 'secondes', lest: false, groupes: [
    g('variante', 'Variante', [['tuck', 'Tuck'], ['frog', 'Frog'], ['straddle', 'Straddle'], ['full', 'Full']]),
    g('support', 'Support', [['sol', 'Sol'], ['parallettes', 'Parallettes']]),
  ] },
  { id: 'l_sit', nom: 'L-sit', categorie: 'calisthenics', unite: 'secondes', lest: false, groupes: [
    g('support', 'Support', [['sol', 'Sol'], ['parallettes', 'Parallettes'], ['anneaux', 'Anneaux']]),
  ] },
  { id: 'support_hold', nom: 'Support hold', categorie: 'calisthenics', unite: 'secondes', lest: false, groupes: [
    g('support', 'Support', [['barres', 'Barres'], ['anneaux', 'Anneaux']]),
  ] },
  { id: 'dead_hang', nom: 'Dead hang', categorie: 'calisthenics', unite: 'secondes', lest: true, groupes: [
    g('variante', 'Variante', [['deux_bras', 'Deux bras'], ['un_bras', 'Un bras']]),
    BARRE_ANNEAUX,
  ] },
  { id: 'handstand', nom: 'Handstand', categorie: 'handstand', unite: 'secondes', lest: false, groupes: [
    g('variante', 'Variante', [['dos_mur', 'Dos au mur'], ['ventre_mur', 'Ventre au mur'], ['full', 'Full']]),
  ] },
  { id: 'frog', nom: 'Frog', categorie: 'arm_balance', unite: 'secondes', lest: false, groupes: [
    g('variante', 'Variante', [['deux_jambes', 'Deux jambes'], ['one_leg', 'One leg']]),
  ] },
  { id: 'elbow_lever', nom: 'Elbow lever', categorie: 'arm_balance', unite: 'secondes', lest: false, groupes: [
    g('variante', 'Variante', [['diamant', 'Diamant'], ['split', 'Split'], ['straddle', 'Straddle'], ['full', 'Full']]),
  ] },
  { id: 'qdr', nom: 'Queda De Rin (QDR)', categorie: 'arm_balance', unite: 'secondes', lest: false, groupes: [] },
  { id: 'pont', nom: 'Pont', categorie: 'arm_balance', unite: 'secondes', lest: false, groupes: [
    g('variante', 'Variante', [['bas', 'Bas'], ['haut', 'Haut']]),
    g('execution', 'Bras et jambes', [['flechis', 'Fléchis'], ['tendus', 'Tendus']]),
  ] },
];

export const EXERCICES_PAR_ID: Record<string, Exercice> = Object.fromEntries(EXERCICES.map((e) => [e.id, e]));

// Cluster pratiqué en cours : un round toutes les 1 min 30, 10 rounds.
export const CLUSTER_ROUNDS_DEFAUT = 10;
export const CLUSTER_INTERVALLE = '1 min 30';
export const JOURS_ENTRE_TESTS_MAX = 42; // 6 semaines

export type OptionsSaisie = Record<string, string> & { lest_kg?: string };

// Options complètes et valides pour un exercice (choix inconnu → défaut).
export function normaliserOptions(exerciceId: string, options: Record<string, unknown> | null | undefined): Record<string, string | number> {
  const ex = EXERCICES_PAR_ID[exerciceId];
  if (!ex) throw new Error('exercice inconnu');
  const res: Record<string, string | number> = {};
  for (const gr of ex.groupes) {
    const v = options?.[gr.cle];
    res[gr.cle] = typeof v === 'string' && gr.choix.some((c) => c.id === v) ? v : gr.defaut;
  }
  if (ex.lest) {
    const kg = Number(options?.lest_kg ?? 0);
    res.lest_kg = Number.isFinite(kg) && kg > 0 ? Math.min(Math.round(kg * 2) / 2, 200) : 0;
  }
  return res;
}

// Une « configuration » = exercice + options + lest. Chaque configuration a
// son propre max (un max en excentrique n'est pas un max en traction
// complète).
export function cleConfig(exerciceId: string, options: Record<string, unknown>): string {
  const ex = EXERCICES_PAR_ID[exerciceId];
  const o = normaliserOptions(exerciceId, options);
  const parts = [exerciceId, ...ex.groupes.map((gr) => `${gr.cle}=${o[gr.cle]}`)];
  if (ex.lest) parts.push(`lest=${o.lest_kg}`);
  return parts.join('|');
}

export function libelleConfig(cle: string): string {
  const [exId, ...parts] = cle.split('|');
  const ex = EXERCICES_PAR_ID[exId];
  if (!ex) return cle;
  const morceaux = [ex.nom];
  for (const p of parts) {
    const [k, v] = p.split('=');
    if (k === 'lest') { if (Number(v) > 0) morceaux.push(`+${String(v).replace('.', ',')} kg`); continue; }
    const gr = ex.groupes.find((x) => x.cle === k);
    if (!gr) continue;
    if (k === 'assistance' && v === 'aucune') continue;
    morceaux.push(gr.choix.find((c) => c.id === v)?.libelle ?? v);
  }
  return morceaux.join(' · ');
}

export function exerciceDeCle(cle: string): Exercice | undefined {
  return EXERCICES_PAR_ID[cle.split('|')[0]];
}

export function uniteCourte(unite: Unite): string {
  return unite === 'reps' ? 'rép.' : 's';
}

export type SaisieBrute = { mode: Mode; series?: number[]; repsParRound?: number; rounds?: number };

function entierPositif(n: unknown, max: number): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0;
}

// Calcule ce qui est enregistré pour une saisie. Renvoie null si la saisie
// est vide (rien à enregistrer).
export function calculerSaisie(s: SaisieBrute): { mode: Mode; series: number[]; repsParRound: number | null; rounds: number | null; volume: number; meilleureSerie: number } | null {
  const series = (s.series ?? []).map((x) => entierPositif(x, 600)).filter((x) => x > 0).slice(0, 30);
  if (series.length === 0) return null;
  if (s.mode === 'cluster') {
    // Une valeur par round (elles varient souvent d'un round à l'autre).
    return { mode: 'cluster', series, repsParRound: null, rounds: series.length, volume: series.reduce((a, b) => a + b, 0), meilleureSerie: Math.max(...series) };
  }
  if (s.mode === 'max') {
    return { mode: 'max', series: [series[0]], repsParRound: null, rounds: null, volume: series[0], meilleureSerie: series[0] };
  }
  return { mode: 'series', series, repsParRound: null, rounds: null, volume: series.reduce((a, b) => a + b, 0), meilleureSerie: Math.max(...series) };
}

export type EntreeHisto = { cle_config: string; mode: Mode; volume: number; meilleure_serie: number; rpe: number | null; date: string; series?: number[]; reps_par_round?: number | null; rounds?: number | null };

// Max actuel d'une configuration = dernier test de max (le plus récent).
export function maxActuel(entrees: EntreeHisto[]): { valeur: number; date: string } | null {
  const tests = entrees.filter((e) => e.mode === 'max').sort((a, b) => b.date.localeCompare(a.date));
  return tests[0] ? { valeur: tests[0].meilleure_serie, date: tests[0].date } : null;
}

// Meilleure performance d'une configuration, toutes séances confondues.
export function record(entrees: EntreeHisto[]): number {
  return entrees.reduce((m, e) => Math.max(m, e.meilleure_serie), 0);
}

// Intensité d'un travail : valeur de référence (moyenne par round pour un
// cluster, meilleure série sinon) rapportée au max actuel, en % arrondi.
export function valeurReference(e: { mode: Mode; series?: number[] | null; volume: number; meilleure_serie?: number; meilleureSerie?: number; rounds?: number | null; reps_par_round?: number | null }): number {
  if (e.mode === 'cluster') {
    const n = e.series?.length || e.rounds || 0;
    return n > 0 ? e.volume / n : 0;
  }
  return e.meilleure_serie ?? e.meilleureSerie ?? 0;
}

export function intensite(valeur: number, max: number | null | undefined): number | null {
  if (!max || max <= 0 || valeur <= 0) return null;
  return Math.round((valeur / max) * 100);
}

// RPE de séance = moyenne des RPE notés sur ses exercices (1 décimale).
export function rpeSeance(rpes: (number | null | undefined)[]): number | null {
  const v = rpes.filter((r): r is number => typeof r === 'number' && r >= 1 && r <= 10);
  if (v.length === 0) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

export function formaterDecimal(n: number): string {
  return String(n).replace('.', ',');
}

// Évolution du volume : premier enregistrement → dernier (hors tests de max).
export function evolutionVolume(entrees: EntreeHisto[]): number | null {
  const travail = entrees.filter((e) => e.mode !== 'max').sort((a, b) => a.date.localeCompare(b.date));
  if (travail.length < 2 || travail[0].volume <= 0) return null;
  return Math.round(((travail[travail.length - 1].volume - travail[0].volume) / travail[0].volume) * 100);
}

// Jours restants avant le prochain test de max conseillé (négatif = en retard).
export function joursAvantProchainTest(dateDernierTest: string, aujourdhui: string): number {
  const d = Date.UTC(+dateDernierTest.slice(0, 4), +dateDernierTest.slice(5, 7) - 1, +dateDernierTest.slice(8, 10));
  const t = Date.UTC(+aujourdhui.slice(0, 4), +aujourdhui.slice(5, 7) - 1, +aujourdhui.slice(8, 10));
  return JOURS_ENTRE_TESTS_MAX - Math.round((t - d) / 86400000);
}

// Avancement d'un objectif chiffré (0–100), d'après la meilleure perf.
export function avancementObjectif(meilleure: number, cible: number | null | undefined): number | null {
  if (!cible || cible <= 0) return null;
  return Math.min(100, Math.round((meilleure / cible) * 100));
}

// Parcours vers une figure : niveaux successifs, chaque niveau peut
// contenir plusieurs étapes à valider en parallèle (« Dips + Traction »).
export type Parcours = { id: string; titre: string; section: 'debuter' | 'figures'; niveaux: { id: string; libelle: string }[][]; figure: { id: string; libelle: string } };

export const PARCOURS: Parcours[] = [
  { id: 'premiere_traction', titre: 'Ma première traction', section: 'debuter',
    niveaux: [[{ id: 'pieds_sol', libelle: 'Pieds au sol' }], [{ id: 'montee_assistee', libelle: 'Montée assistée' }], [{ id: 'excentrique', libelle: 'Excentrique complète' }]],
    figure: { id: 'traction', libelle: '1re traction' } },
  { id: 'premiere_pompe', titre: 'Ma première pompe', section: 'debuter',
    niveaux: [[{ id: 'genoux', libelle: 'Genoux au sol' }], [{ id: 'descente_seule', libelle: 'Descente seule, remontée genoux' }]],
    figure: { id: 'pompe', libelle: '1re pompe' } },
  { id: 'muscle_up', titre: 'Muscle-up', section: 'figures',
    niveaux: [[{ id: 'dips', libelle: 'Dips' }, { id: 'traction', libelle: 'Traction' }]],
    figure: { id: 'muscle_up', libelle: 'Muscle-up' } },
  { id: 'front_lever', titre: 'Front lever', section: 'figures',
    niveaux: [[{ id: 'rowing_full', libelle: 'Rowing full' }, { id: 'skin_the_cat', libelle: 'Skin the cat' }]],
    figure: { id: 'front_lever', libelle: 'Front lever' } },
  { id: 'back_lever', titre: 'Back lever', section: 'figures',
    niveaux: [[{ id: 'pelican_curl', libelle: 'Pelican curl' }, { id: 'skin_the_cat', libelle: 'Skin the cat' }]],
    figure: { id: 'back_lever', libelle: 'Back lever' } },
  { id: 'planche', titre: 'Planche', section: 'figures',
    niveaux: [[{ id: 'pseudo_planche', libelle: 'Pseudo planche push-up' }], [{ id: 'tuck', libelle: 'Tuck planche' }], [{ id: 'frog', libelle: 'Frog planche' }], [{ id: 'straddle', libelle: 'Straddle planche' }]],
    figure: { id: 'full', libelle: 'Planche full' } },
];

export function etapesParcours(p: Parcours): string[] {
  return [...p.niveaux.flat().map((e) => e.id), p.figure.id];
}

// Statut de chaque étape : validée, en cours (premier niveau pas encore
// entièrement validé), à venir.
export function statutsParcours(p: Parcours, validees: Set<string>): Record<string, 'valide' | 'en_cours' | 'a_venir'> {
  const res: Record<string, 'valide' | 'en_cours' | 'a_venir'> = {};
  let courantTrouve = false;
  for (const niveau of [...p.niveaux, [p.figure]]) {
    const toutValide = niveau.every((e) => validees.has(e.id));
    for (const e of niveau) {
      if (validees.has(e.id)) res[e.id] = 'valide';
      else res[e.id] = courantTrouve ? 'a_venir' : 'en_cours';
    }
    if (!toutValide) courantTrouve = true;
  }
  return res;
}

// Accès : formule Illimité de cours collectifs, active et non expirée.
export function aAccesProgression(abonnements: { categorie: string; formule_nom: string; abonnement_actif: boolean; en_attente?: boolean | null; date_expiration: string | null }[], aujourdhui: string): boolean {
  return abonnements.some((a) => a.categorie === 'planning' && a.formule_nom === 'illimite' && a.abonnement_actif && !a.en_attente && (!a.date_expiration || a.date_expiration >= aujourdhui));
}
