// Signalement de blocage : l'élève qui coince sur un exercice dit pourquoi
// (force, douleur, compréhension, mobilité, appréhension). Le site lui
// propose des pistes tirées du contenu existant (régression écrite dans la
// consigne, outils liés à l'exercice, vidéo de référence, théorie, outils
// de récupération) et Sylvain reçoit chaque signalement pour y répondre.
//
// Rien ici ne pose de diagnostic : Sylvain n'est pas professionnel de santé,
// les pistes servent à adapter la pratique, pas à soigner.

export type CauseBlocage = 'force' | 'douleur' | 'comprehension' | 'mobilite' | 'apprehension';

export const CAUSES_BLOCAGE: { cle: CauseBlocage; label: string; detail: string }[] = [
  { cle: 'force', label: 'Je manque de force', detail: "Je n'arrive pas encore au nombre de répétitions, à la tenue ou à la charge." },
  { cle: 'douleur', label: "J'ai une douleur", detail: "Quelque chose fait mal pendant ou après l'exercice." },
  { cle: 'comprehension', label: "Je ne comprends pas l'exercice", detail: "La position, le mouvement ou l'objectif n'est pas clair." },
  { cle: 'mobilite', label: 'Je manque de mobilité', detail: "Je n'arrive pas à aller assez loin dans la position." },
  { cle: 'apprehension', label: "J'ai de l'appréhension", detail: "J'ai peur de tomber, de me faire mal, ou je n'ose pas me lancer." },
];

export const LIBELLES_CAUSE: Record<CauseBlocage, string> = Object.fromEntries(CAUSES_BLOCAGE.map((c) => [c.cle, c.label])) as Record<CauseBlocage, string>;

export const MOMENTS_DOULEUR = { pendant: "Pendant l'exercice", apres: 'Après la séance', les_deux: 'Les deux' } as const;
export const INTENSITES_DOULEUR = { gene: 'Une gêne', douleur: 'Une douleur nette', vive: 'Une douleur vive' } as const;
export const LIEN_BLESSURE = { oui: 'Oui', non: 'Non', ne_sait_pas: 'Je ne sais pas' } as const;
export const POINTS_FLOUS = { position: 'La position de départ', mouvement: 'Le mouvement lui-même', objectif: "L'objectif chiffré", autre: 'Autre chose' } as const;

export type DetailsBlocage = {
  zone?: string;
  moment?: keyof typeof MOMENTS_DOULEUR;
  intensite?: keyof typeof INTENSITES_DOULEUR;
  ancienne_blessure?: keyof typeof LIEN_BLESSURE;
  point?: keyof typeof POINTS_FLOUS;
};

export type Blocage = {
  id: string;
  module_id: string;
  cause: CauseBlocage;
  details: DetailsBlocage;
  message: string | null;
  cree_le: string;
  reponse: string | null;
  repondu_le: string | null;
  traite: boolean;
};

function dans<T extends Record<string, string>>(table: T, v: unknown): keyof T | undefined {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(table, v) ? (v as keyof T) : undefined;
}

// Nettoie ce qui arrive du formulaire : seules les réponses prévues pour la
// cause choisie sont gardées. Renvoie null si la cause est inconnue ou si une
// question obligatoire manque.
export function nettoyerSignalement(cause: unknown, brut: Record<string, unknown>): { cause: CauseBlocage; details: DetailsBlocage; message: string | null } | null {
  if (!CAUSES_BLOCAGE.some((c) => c.cle === cause)) return null;
  const c = cause as CauseBlocage;
  const details: DetailsBlocage = {};
  if (c === 'douleur') {
    const zone = typeof brut.zone === 'string' ? brut.zone.trim().slice(0, 120) : '';
    details.moment = dans(MOMENTS_DOULEUR, brut.moment);
    details.intensite = dans(INTENSITES_DOULEUR, brut.intensite);
    details.ancienne_blessure = dans(LIEN_BLESSURE, brut.ancienne_blessure);
    if (!zone || !details.moment || !details.intensite || !details.ancienne_blessure) return null;
    details.zone = zone;
  }
  if (c === 'comprehension') {
    details.point = dans(POINTS_FLOUS, brut.point);
    if (!details.point) return null;
  }
  const message = typeof brut.message === 'string' ? brut.message.trim().slice(0, 1000) : '';
  return { cause: c, details, message: message || null };
}

// La régression éventuellement écrite par Sylvain dans la consigne
// (« … Régression : exécuter jambes fléchies, … »). On ne l'invente jamais :
// sans elle, rien n'est proposé.
export function regressionDepuisConsigne(consigne?: string | null): string | null {
  const m = consigne?.match(/Régressions?\s*:\s*([\s\S]+)/);
  if (!m) return null;
  const texte = m[1].trim();
  return texte ? texte.charAt(0).toUpperCase() + texte.slice(1) : null;
}

// Version plus facile = l'étape précédente dans la chaîne de progression de
// l'outil Progression (fiches de même branche et même famille, classées par
// niveau). Renvoie les fiches du niveau immédiatement inférieur (il peut y en
// avoir plusieurs au même niveau), ou rien si l'exercice ouvre sa chaîne ou
// n'en a pas.
export type FicheChaine = { id: string; titre: string; branche: string | null; famille: string | null; niveau: number | null; video_url: string | null };
export function etapesPrecedentes(fiche: FicheChaine, fiches: FicheChaine[]): FicheChaine[] {
  if (!fiche.famille || fiche.niveau === null) return [];
  const avant = fiches.filter((f) => f.id !== fiche.id && f.branche === fiche.branche && f.famille === fiche.famille && f.niveau !== null && f.niveau < fiche.niveau!);
  if (avant.length === 0) return [];
  const niveau = Math.max(...avant.map((f) => f.niveau!));
  return avant.filter((f) => f.niveau === niveau);
}

// Versions plus faciles, de la plus proche à la plus éloignée : une par
// niveau inférieur de la même famille (« encore trop difficile »).
export function chaineRegressions(fiche: FicheChaine, fiches: FicheChaine[], garder: (f: FicheChaine) => boolean = () => true): FicheChaine[] {
  if (!fiche.famille || fiche.niveau === null) return [];
  const avant = fiches.filter((f) => f.id !== fiche.id && f.branche === fiche.branche && f.famille === fiche.famille && f.niveau !== null && f.niveau < fiche.niveau! && garder(f));
  const niveaux = [...new Set(avant.map((f) => f.niveau!))].sort((a, b) => b - a);
  return niveaux.map((n) => avant.find((f) => f.niveau === n)!);
}

// Résumé d'une ligne, pour la file de Sylvain et les notifications.
export function resumeBlocage(b: Pick<Blocage, 'cause' | 'details'>): string {
  const d = b.details ?? {};
  const morceaux: string[] = [LIBELLES_CAUSE[b.cause] ?? b.cause];
  if (b.cause === 'douleur') {
    if (d.zone) morceaux.push(d.zone);
    if (d.intensite) morceaux.push(INTENSITES_DOULEUR[d.intensite].toLowerCase());
    if (d.moment) morceaux.push(MOMENTS_DOULEUR[d.moment].toLowerCase());
    if (d.ancienne_blessure === 'oui') morceaux.push('liée à une ancienne blessure');
  }
  if (b.cause === 'comprehension' && d.point) morceaux.push(`flou sur : ${POINTS_FLOUS[d.point].toLowerCase()}`);
  return morceaux.join(' · ');
}

// Textes affichés à l'élève après l'envoi. Rédaction provisoire (idée validée
// par Sylvain le 01/12/2026, formulations à relire par lui).
export const TEXTE_DOULEUR =
  "Sylvain n'est pas professionnel de santé (ni médecin, ni kiné) : ces pistes servent à adapter ta pratique à ta situation, pas à soigner. " +
  "Ne force pas sur un mouvement qui fait mal : réduis l'amplitude ou la difficulté, ou mets l'exercice de côté en attendant sa réponse. " +
  'Si la douleur est vive, dure plusieurs jours ou revient à chaque séance, consulte un professionnel de santé.';
export const TEXTE_DOULEUR_VIVE = "Tu signales une douleur vive : arrête cet exercice pour aujourd'hui.";
export const TEXTE_ANCIENNE_BLESSURE = "Tu fais le lien avec une ancienne blessure : précise-la dans ton message si ce n'est pas déjà fait, pour que Sylvain adapte le travail.";
export const TEXTE_FORCE = "Rien d'anormal : la force se construit sur des semaines. Garde l'objectif en tête, et travaille avec les pistes ci-dessous en attendant.";
export const TEXTE_COMPREHENSION = "Revois la vidéo de référence et la consigne, puis relis la théorie du niveau. Sylvain te répond sur le point qui reste flou.";
export const TEXTE_MOBILITE = "La mobilité se gagne avec de la régularité : les outils liés à cet exercice sont là pour ça.";
export const TEXTE_SANS_REGRESSION = "Pas de version plus facile dans la chaîne de progression de cet exercice : Sylvain t'en proposera une dans sa réponse.";
export const TEXTE_APPREHENSION = "L'appréhension est normale sur ce genre d'exercice. Dis à Sylvain ce qui t'arrête : il te proposera une étape intermédiaire.";

// Un module peut-il être signalé (« Je bloque ») ? Exercice d'un nœud, ses
// outils et régressions, outils communs et routines.
export function moduleSignalable(moduleId: string, noeuds: { id: string; exercices?: { id: string }[]; progressionBonus?: { id: string }[] }[]): boolean {
  const parts = moduleId.split('::');
  if (moduleId.length > 200 || !parts.every((x) => /^[a-z0-9-]+$/.test(x))) return false;
  const [noeudId, exerciceId] = parts;
  if (noeudId === 'commun') return parts[1] === 'outil' && parts.length === 3;
  if (noeudId === 'routines') return parts.length === 2;
  const noeud = noeuds.find((n) => n.id === noeudId);
  if (!noeud || ![...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].some((e) => e.id === exerciceId)) return false;
  return parts.length === 2 || (parts.length === 4 && (parts[2] === 'outil' || parts[2] === 'regression'));
}
