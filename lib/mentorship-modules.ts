// lib/mentorship-modules.ts
//
// Programme Mentorship — structure en arbre (08/2026, v3).
//
// LE TRONC (Armure Organique) grimpe seul, niveau 1 -> 2 -> 3, strictement
// séquentiel. Les 5 BRANCHES (Force, Flexibilité, Locomotion, Connexion,
// Figures) restent toutes verrouillées tant que le tronc n'est pas validé
// EN ENTIER (niveau 3 acquis). Une fois ça fait, les 5 branches s'ouvrent
// en même temps, chacune démarrant à son niveau 1, et chaque branche
// progresse ensuite de façon indépendante des autres (pas de correspondance
// de niveau entre branches).
//
// Chaque niveau (tronc ou branche) est un petit module complet : théorie/
// philosophie, des objectifs d'exercices à valider en vidéo, et un QCM
// propre à ce niveau.
//
// Parcours de validation d'un niveau déverrouillé :
//   1. L'élève lit la théorie et travaille les objectifs du niveau.
//   2. Il passe le QCM de ce niveau -> doit le réussir pour débloquer
//      l'envoi de sa vidéo (le QCM sert de filtre : Sylvain ne regarde une
//      vidéo que si l'élève a prouvé qu'il maîtrise la théorie).
//   3. Il envoie le lien de sa vidéo -> Sylvain valide ou refuse.
//   4. Si validé, le niveau est acquis DÉFINITIVEMENT, le suivant se
//      débloque (ou les 5 branches s'ouvrent, si c'était le tronc niveau 3).
//
// Important — sécurité : les bonnes réponses des QCM (`bonneReponse`) ne
// doivent JAMAIS être envoyées au navigateur de l'élève. Ce fichier peut
// être importé côté serveur (page.tsx, actions.ts) sans problème ; avant de
// passer des données au composant client de l'arbre, utilise
// `noeudSansReponses()` pour les retirer. La correction du QCM se fait
// uniquement dans l'action serveur `repondreQCM`.
//
// --- Nœuds à exercices indépendants (branches, v4 — 08/2026) --------------
// Un nœud de branche peut, en plus (ou au lieu) du modèle vidéo unique
// hérité du tronc, définir une liste `exercices` : chacun est validé
// indépendamment (sa propre vidéo, son propre statut acquis/en_attente/
// refusé côté `mentorship_progression`, sous la clé composite
// `${noeud.id}::${exercice.id}` comme `module_id`). Le nœud est considéré
// acquis quand TOUS ses `exercices` sont acquis.
//
// `progressionBonus` est la liste optionnelle des exercices "en plus" :
// ils ne bloquent/débloquent rien, mais rapportent un supplément d'XP et
// alimentent la "flamme" du nœud (voir plus bas). Même mécanique de
// validation indépendante que les exercices obligatoires.

export type Domaine = 'force' | 'flexibilite' | 'locomotion' | 'connexion' | 'figures';
export type DomaineOuTronc = 'tronc' | Domaine;

export const DOMAINE_LABELS: Record<Domaine, string> = {
  force: 'Force',
  flexibilite: 'Flexibilité',
  locomotion: 'Locomotion',
  connexion: 'Connexion',
  figures: 'Figures',
};

// Courte accroche par branche, affichée sous l'icône en haut de chaque
// colonne de l'arbre — donne un repère immédiat sur ce que couvre la branche.
export const DOMAINE_ACCROCHES: Record<Domaine, string> = {
  force: 'Puissance, gainage et contrôle',
  flexibilite: 'Amplitude, souplesse et relâchement',
  locomotion: 'Déplacement, flow et créativité',
  connexion: 'Mobilité, conscience corporelle et contrôle',
  figures: 'Maîtrise technique et équilibre',
};

// Palette dérivée du dégradé du site (lib/theme.ts : #FF3B30, #FF8A00,
// #FF2D78, #8B5CF6) — une couleur par branche, cohérente avec le reste du
// site plutôt qu'une palette arbitraire.
export const DOMAINE_COULEURS: Record<Domaine, string> = {
  force: '#FF3B30',
  flexibilite: '#39FF14',
  locomotion: '#6C5CE7',
  connexion: '#FF2D78',
  figures: '#FFD400',
};
export const COULEUR_TRONC = '#ff00aa'; // accent déjà utilisé pour les CTA du site

export type FragmentTheorie = {
  titre: string;
  sousTitre?: string; // accroche courte sous le titre (une ligne)
  texte: string; // paragraphes séparés par une ligne vide ("\n\n")
  aRetenir?: string; // idée clé, affichée dans un encadré
  source?: string; // référence scientifique ou bibliographique, affichée en pied de section
  image?: string; // illustration optionnelle (schéma, diagramme) dans /public/mentorship/theorie
  legende?: string; // légende affichée sous l'image
};

export type QuestionQCM = {
  id: string;
  question: string;
  choix: string[];
  bonneReponse: number; // index dans `choix` — NE JAMAIS envoyer au client
};

// Version d'une question sans la bonne réponse, sûre à envoyer au navigateur.
export type QuestionQCMPublique = Omit<QuestionQCM, 'bonneReponse'>;

// Un exercice validable indépendamment à l'intérieur d'un nœud de branche.
export type ExerciceMentorship = {
  id: string; // slug unique DANS le nœud (ex. 'pushup-ring') — combiné à l'id du nœud pour la clé de progression
  nom: string;
  videoUrl: string;
  note?: string; // précision libre (ex. "à filmer", variante retenue, etc.)
  consigne?: string; // comment exécuter l'exercice — affiché à l'élève
  critereValidation?: string; // ce qui doit être visible pour que le coach valide — affiché à l'élève ET au coach
  theme?: 'recuperation' | 'force' | 'mobilite'; // regroupement visuel dans le panneau. 'recuperation' = outil santé
  // (respiration, système nerveux...), jamais soumis à validation : pas de pastille de statut, pas de formulaire de
  // soumission, non compté dans le X/Y validés. Sans theme, l'exercice reste dans la liste générale validée.
  outils?: { nom: string; videoUrl: string }[]; // outils de soutien spécifiquement recommandés pour CET objectif
  // (ex. Deep squat -> Flexion de cheville + Stretch mollet) -- distincts des exercices eux-mêmes : jamais soumis
  // à validation, juste des liens vidéo affichés en complément pour aider à progresser vers l'objectif.
};

export type NoeudMentorship = {
  id: string; // slug stable, sert de clé de progression — ne pas changer une fois publié
  domaine: DomaineOuTronc;
  niveau: 1 | 2 | 3;
  titre: string;
  resume: string;
  objectifPedagogique: string;
  theorie: FragmentTheorie[];
  qcm: QuestionQCM[];
  contenuDefini: boolean; // false = squelette provisoire, contenu à rédiger ensemble
  // Modèle "exercices indépendants" (branches, v4). Absent/vide = le nœud
  // suit encore l'ancien modèle à validation vidéo unique (tronc).
  exercices?: ExerciceMentorship[];
  progressionBonus?: ExerciceMentorship[];
  // Pastille visuelle dédiée à ce nœud précis (chemin dans /public), en
  // remplacement du pictogramme générique de la branche une fois le nœud
  // déverrouillé. Optionnel — objectif à terme : une pastille par nœud.
  image?: string;
};

// module_id composite utilisé dans `mentorship_progression` pour un exercice
// donné d'un nœud à exercices indépendants.
export function moduleIdExercice(noeud: NoeudMentorship | NoeudMentorshipPublic, exercice: ExerciceMentorship): string {
  return `${noeud.id}::${exercice.id}`;
}

export type NoeudMentorshipPublic = Omit<NoeudMentorship, 'qcm'> & { qcm: QuestionQCMPublique[] };

export function noeudSansReponses(noeud: NoeudMentorship): NoeudMentorshipPublic {
  return { ...noeud, qcm: noeud.qcm.map(({ bonneReponse, ...q }) => q) };
}

// --- TRONC : Armure Organique --------------------------------------------
// Contenu réel, repris et étoffé du programme Wix déjà capturé.

export const TRONC: NoeudMentorship[] = [
  {
    id: 'armure-1',
    domaine: 'tronc',
    niveau: 1,
    titre: 'Fondations',
    resume: 'Mobilité articulaire de base, respiration, conscience corporelle — le point de départ commun à tout le reste.',
    objectifPedagogique: "Préparer le corps et poser la posture d'apprentissage avant toute spécialisation.",
    theorie: [
      {
        titre: "Fondations",
        sousTitre: "Le point de départ commun à tout le reste",
        texte: "Ce premier niveau porte bien son nom : avant toute spécialisation, il pose les fondations — la mobilité de base, la respiration, la conscience du corps — sur lesquelles tout le reste va se construire. Rien de ce qui suit dans ta pratique ne tiendra sans elles.\n\nChaque exercice de ce niveau a été choisi pour une raison précise, que la théorie ci-dessous t'explique. Comprendre pourquoi tu fais ce que tu fais est déjà une partie du travail.",
      },
      {
        titre: "Qu'est-ce que le Mouvement ?",
        sousTitre: "Une quête, avant d'être une discipline",
        texte: "Le Mouvement est une quête, une démarche de recherche et de développement personnel, un point de vue et une stratégie à la fois physique et mentale, axée sur l'apprentissage et l'acquisition d'expérience.\n\nPeut-on le qualifier de pratique ou de discipline ? Oui, car il se distingue par sa démarche, sa communauté et un domaine de pratique fortement identitaire. Mais il reste difficile à catégoriser, du fait de sa grande diversité de formes et de sa capacité de mutation — et plus on essaie de le résumer ou de le justifier, plus on s'éloigne de son sens profond.\n\nEn pratique, un mouvement ne se discute pas, il se fait. Pourtant, en y regardant de plus près, tout mouvement est porteur d'une intention, d'une motivation.",
        aRetenir: "Tout mouvement porte une intention : c'est sur elle que tu dois ancrer ta démarche.",
      },
      {
        titre: "Y a-t-il de bons et de mauvais mouvements ?",
        sousTitre: "Seulement des mouvements pour lesquels on est prêt, ou pas encore",
        texte: "Derrière chaque mouvement se cache une intention. Cette intention peut être inadaptée — trop ambitieuse pour les capacités du moment, ou mal orientée. Les outils choisis peuvent aussi être en décalage avec l'objectif du travail.\n\nMais en toute logique, il n'existe pas de bon ou de mauvais mouvement dans l'absolu : seulement des mouvements que nous sommes prêts à réaliser, et d'autres pas encore. Tout l'enjeu de ce parcours est de te rendre prêt, progressivement, à des mouvements de plus en plus exigeants.",
        aRetenir: "Un mouvement n'est pas bon ou mauvais en soi : la question est de savoir si tu es prêt à le réaliser.",
      },
      {
        titre: "Pourquoi bouger ?",
        sousTitre: "Un corps façonné par des millions d'années de mouvement",
        texte: "Le mot émotion vient du latin motere, « mouvoir », précédé du préfixe é-, qui indique un mouvement vers l'extérieur : nos émotions nous poussent à agir. Mais les stimulus qui poussaient nos ancêtres à bouger ne font plus partie du quotidien de la plupart d'entre nous, ce qui crée une perte de repères aux conséquences autant mentales que physiques (sédentarité, pathologies articulaires précoces).\n\nL'observation du vivant par les évolutionnistes — Lamarck et le rapport de dépendance entre la fonction et l'organe, Darwin et la sélection naturelle — nous donne un indice majeur : notre corps a été façonné par des millions d'années d'évolution en pleine nature, contre quelques milliers d'années d'agriculture et à peine quelques centaines d'années de vie moderne.\n\nQu'on les utilise ou non, il a conservé en mémoire ses capacités originelles : mobilité articulaire, force, habileté, créativité. Impossible de toutes les porter à leur maximum, mais tout à fait possible de les réapprendre et de les développer. D'où le constat popularisé par Ido Portal : « Move because you can ! »",
        source: "Daniel Goleman, L'intelligence émotionnelle.",
      },
      {
        titre: "Les bienfaits du Mouvement",
        sousTitre: "Circulations, cerveau, tissus : un corps entier qui s'adapte",
        texte: "Le mouvement stimule nos circulations : sanguine d'abord, car la contraction des grands muscles des jambes — comme dans un squat — agit comme une pompe qui aide le sang à remonter vers le cœur ; lymphatique ensuite, que les balanciers, les frappes et les sauts favorisent. Il stimule aussi nos organes d'élimination, notre production de chaleur et notre digestion.\n\nAu niveau cérébral, l'apprentissage du mouvement stimule notre production hormonale et entretient la myéline de notre réseau nerveux ainsi que la matière grise, ce qui nous rend plus adaptables, réactifs et créatifs : c'est la plasticité cérébrale.\n\nEn mettant l'organisme à l'épreuve de façon dosée, il déclenche des réponses d'adaptation. C'est le principe d'hormèse : une contrainte modérée rend plus fort, là où une contrainte excessive épuise.\n\nEnfin, il redonne élasticité et résilience aux tissus conjonctifs, élargit le diamètre des tendons et augmente la densité osseuse, surtout avec la charge et les impacts. Pratiqué avec intelligence, dans une logique de santé sur le long terme, le Mouvement n'est pas contradictoire avec la performance : il la met au service de la santé.",
        aRetenir: "Une contrainte bien dosée rend plus fort : c'est tout le principe de l'entraînement.",
        source: "Plusieurs méta-analyses récentes confirment que le travail contre résistance améliore la densité minérale osseuse, notamment à la hanche et à la colonne.",
      },
      {
        titre: "Descendre au sol et s'en relever",
        sousTitre: "Un geste simple, et un indicateur de santé puissant",
        texte: "Le deep squat de ce niveau n'est pas un simple étirement : c'est une porte d'entrée vers le sol, une transition entre la station debout et toutes les positions plus basses.\n\nCette capacité est un marqueur de santé étonnamment puissant. Une équipe brésilienne a fait passer un test très simple à 2 002 adultes de 51 à 80 ans : s'asseoir au sol puis se relever, en perdant un point à chaque appui utilisé (main, genou). Plus le score était faible, plus le risque de décès au cours des années suivantes était élevé.\n\nIl s'agit d'une association, pas d'une preuve que le test lui-même protège. Mais elle montre ce qu'il résume : force, souplesse, équilibre et coordination, réunies dans un geste du quotidien. Ta pratique du squat profond construit exactement ces qualités.",
        aRetenir: "Savoir descendre au sol et s'en relever sans aide résume à lui seul force, souplesse et équilibre.",
        source: "Brito et al., « Ability to sit and rise from the floor as a predictor of all-cause mortality », European Journal of Preventive Cardiology, 2014.",
      },
      {
        titre: "La force de préhension",
        sousTitre: "Bien plus qu'une question de mains",
        texte: "La suspension de ce niveau travaille ton grip, souvent négligé. Or la force de préhension est l'un des indicateurs de santé les plus étudiés.\n\nDans l'étude PURE, menée sur près de 140 000 adultes de 35 à 70 ans dans 17 pays, chaque baisse de 5 kg de force de préhension était associée à une augmentation d'environ 16 % du risque de mortalité toutes causes. Elle s'est même révélée plus prédictive que la pression artérielle systolique.\n\nLà encore, c'est une association : la force de la main reflète en réalité l'état de toute la masse musculaire et la capacité du corps à rester actif. D'où l'importance de verrouiller correctement ta prise et de nourrir ce travail même en dehors des séances.",
        aRetenir: "Ton grip reflète l'état de toute ta musculature : il mérite d'être entretenu comme une qualité à part entière.",
        source: "Leong et al., « Prognostic value of grip strength: findings from the PURE study », The Lancet, 2015.",
      },
      {
        titre: "Respirer lentement, par le nez",
        sousTitre: "La respiration, porte d'accès directe au système nerveux",
        texte: "La respiration est la seule fonction automatique que l'on peut aussi contrôler volontairement. Au repos, un adulte respire spontanément autour de 12 à 20 cycles par minute.\n\nRalentir volontairement ce rythme, vers environ 6 cycles par minute, augmente la variabilité de la fréquence cardiaque — un marqueur de l'activité du système parasympathique, celui du repos et de la récupération — et fait baisser la tension artérielle pendant et juste après la séance.\n\nRespirer par le nez, à l'inspiration comme à l'expiration, ralentit naturellement le souffle et favorise une respiration diaphragmatique. C'est tout le sens de The perfect breath : ce n'est pas une performance, c'est un apprentissage du calme, qui demande de la durée pour produire son effet.",
        aRetenir: "Ralentir son souffle, c'est agir directement sur son système nerveux : le calme s'entraîne.",
        source: "Laborde et al., méta-analyse sur la respiration lente et la variabilité cardiaque, Neuroscience & Biobehavioral Reviews, 2022 ; Shao et al., méta-analyse de 31 études, 2024.",
      },
      {
        titre: "L'armure organique : la métaphore du forgeron",
        sousTitre: "Une protection vivante, qui se forge et s'adapte",
        texte: "Les mains d'un forgeron s'adaptent au fil du temps à son travail : des callosités se forment en réponse aux frictions répétées, ses mains, ses poignets et ses avant-bras se renforcent. Elles deviennent un mélange de rigidité, pour tenir fermement les outils, et de souplesse, pour les gestes délicats.\n\nC'est exactement cette dynamique d'adaptation que symbolise l'« armure organique ». Le mot « armure » (du latin armatura) évoque une protection, un rempart contre les agressions extérieures ; « organique » (du grec organikos) évoque ce qui est vivant, capable de croître et de s'adapter.\n\nL'armure organique n'est donc pas une protection statique, mais un système dynamique, forgé non pas de métal mais de muscles, d'os, de tendons et d'une conscience aiguë du corps. Ce premier niveau en pose les toutes premières pièces.",
        aRetenir: "L'armure organique n'est pas une carapace figée : c'est un système vivant qui se forge par la répétition.",
      },
      {
        titre: "Organiser ta pratique",
        sousTitre: "Une durée fixe, l'essentiel d'abord",
        texte: "Une séance a une durée fixe, décidée à l'avance : 60 minutes recommandées, récupération comprise. À toi de la régler selon ton rythme et ta vie, mais une fois choisie, tiens-t'y : quand elle est écoulée, c'est fini. Ce qui n'est pas fait attendra, sans culpabilité.\n\nChaque séance a un essentiel : les exercices prioritaires du jour. S'il est fait, ta séance est réussie. Le reste est du bonus, si tu as le temps et l'envie.\n\nPourquoi fixer une limite ? Parce que le temps est compté et que tu ne feras jamais tout. Plutôt que de courir après une séance parfaite, choisis consciemment ce qui compte aujourd'hui, et fais-le bien.",
        aRetenir: "Durée fixe, essentiel d'abord : l'essentiel fait, ta séance est réussie.",
        source: "Oliver Burkeman, 4000 semaines : antimanuel de gestion du temps à l'usage des mortels, First, 2025.",
      },
      {
        // Texte validé par Sylvain le 09/12/2026, passé à deux voyants le 10/12/2026.
        titre: "Les formats d'entraînement",
        sousTitre: "Le bon format selon où tu en es",
        texte: "Avant chaque séance aménagée, tu allumes un voyant pour chaque exercice : rouge, tu ne le réalises pas encore proprement ; vert, tu le réalises proprement. Ce voyant décide de sa place dans ta séance. Rouge, il se travaille à part, en début de séance, avec sa régression ou ses outils. Vert, il va dans tous les formats.\n\nLe 40/90 : une série à 40 % de ton maximum toutes les 90 secondes, 10 fois de suite. Il est fait pour un exercice que tu réalises proprement mais en très faible volume : il crée petit à petit les connexions neuromusculaires et te fait accumuler du volume progressivement, jusqu'à l'objectif du niveau. Ton maximum se mesure au début, en une seule série.\n\nLe circuit : 3 à 5 exercices enchaînés, puis 3 minutes de récupération ; c'est un tour, et on en fait 3 à 5. Seulement avec des exercices verts : il permet de faire du volume sans trop se fatiguer sur un même exercice.\n\nLe bi-set : deux exercices opposés (pousser et tirer, chaîne avant et chaîne arrière) faits en alternance. L'un récupère pendant que l'autre travaille.\n\nLes séries : un exercice isolé, avec une récupération complète entre chaque série, pour soigner la qualité. C'est le format d'un exercice rouge (ou de sa régression) en début de séance, et celui qui permet de consolider un exercice avant de l'envoyer en validation.",
        aRetenir: "Rouge : à part, en séries, avec sa régression ou ses outils. Vert : tous les formats.",
      },
    ],
    exercices: [
      {
        id: 'standing-actif-1', nom: 'Standing actif 1', videoUrl: 'https://youtu.be/Vfc57qvPhQo',
        consigne: "Position debout, ancré, en réalisant les transitions et engagements proposés dans la vidéo avec lenteur et contrôle — sans précipitation.",
        critereValidation: "Voir la vidéo : l'objectif de réalisation y est donné directement.",
        theme: 'recuperation',
      },
      {
        id: 'perfect-breath', nom: 'The perfect breath', videoUrl: 'https://youtu.be/EuTvBdpUbWc',
        consigne: "Respiration diaphragmatique lente : inspiration ET expiration par le nez, sans passer par la bouche. Rechercher le calme, pas la performance.",
        critereValidation: "15 minutes de pratique continue, respiration fluide et régulière, sans tension au niveau des épaules ou du cou.",
        theme: 'recuperation',
      },
      {
        id: 'deep-squat', nom: 'Deep squat', videoUrl: 'https://youtu.be/9PJymG3sedc',
        consigne: "Squat complet, talons au sol, buste le plus vertical possible. La tenue peut être passive (relâchée) ou active (engagée), et une récupération est possible entre les séries si besoin — pas d'obligation de rester en continu sans bouger.",
        critereValidation: "3 séries de 5 minutes cumulées en position (passive ou active, récupération autorisée au besoin), talons au sol en permanence, sans douleur articulaire.",
        theme: 'mobilite',
        outils: [
          { nom: 'Flexion active de cheville', videoUrl: 'https://youtu.be/Q6CHGnGFJRM' },
          { nom: 'Mollets - stretch actif', videoUrl: 'https://youtu.be/xM9sP2J1d6E' },
          { nom: 'Floor mobility training - introduction', videoUrl: 'https://youtu.be/6ETL4STnuJM' },
          { nom: 'Routine bas du corps', videoUrl: 'https://youtu.be/MQcmU9BQAGY' },
          { nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' },
          { nom: 'Jefferson curl', videoUrl: 'https://youtu.be/DpqNwfWy0dA' },
          { nom: 'Stretch passif 1', videoUrl: 'https://youtu.be/NpBgqC_1j-4' },
        ],
      },
      {
        id: 'scap-pushup-support', nom: 'Scap push up (protraction) sur support', videoUrl: 'https://youtu.be/GlfSSKJpU-k',
        consigne: "Pieds surélevés sur le support (pas les bras), mains au sol à l'aplomb des épaules, bras tendus. Mouvement isolé au niveau des omoplates (protraction/rétraction), en cherchant l'amplitude la plus complète possible, sans plier les coudes.",
        critereValidation: "3 séries de 10 répétitions, amplitude complète du mouvement des omoplates, coudes qui restent tendus tout du long, 3 minutes de récupération entre les séries.",
        theme: 'force',
        outils: [
          { nom: 'Routine haut du corps', videoUrl: 'https://youtu.be/V6JDf7t7vPQ' },
          { nom: 'Renforcement et santé des épaules', videoUrl: 'https://youtu.be/gdIxt_m35VE' },
          { nom: 'Push up excentrique genoux', videoUrl: 'https://youtu.be/lmGSzEfYHkE' },
          { nom: 'Rowing bûcheron', videoUrl: 'https://youtu.be/SNBddEEl1UE' },
        ],
      },
      {
        id: 'hollow-hold', nom: 'Hollow hold', videoUrl: 'https://youtu.be/axUNfJyWgWc',
        consigne: "Jambes et bras tendus et légèrement décollés. Lombaires écrasés au sol (les omoplates, elles, ne touchent pas le sol), bassin en rétroversion, abdos serrés — sternum et pubis qui se rapprochent, jamais de dos cambré. Respirer sans relâcher la position. Régression : exécuter jambes fléchies, puis les tendre petit à petit à mesure que le contrôle s'installe — tant que les lombaires restent plaqués au sol, c'est valable.",
        critereValidation: "3 séries de 30 secondes, lombaires plaqués au sol en permanence, bassin en rétroversion, aucune cambrure du dos.",
        theme: 'force',
      },
      {
        id: 'suspension-active-passive-1', nom: 'Suspension active / passive', videoUrl: 'https://youtu.be/1lpOQnht9jI',
        consigne: "Alterner suspension active (omoplates serrées, la tête sort des épaules) et passive (épaules relâchées, la tête rentre entre les épaules, corps complètement relâché), en gardant le contrôle sur les transitions. Grip : le pouce passe par-dessus l'index pour verrouiller la prise. Pour progresser sur le grip en dehors de cet exercice (aucune vidéo dédiée pour l'instant) : serrer fort une balle de tennis et maintenir, ou tenir des objets de plus en plus lourds et maintenir.",
        critereValidation: "3 séries de 10 répétitions, transitions actif/passif contrôlées, sans à-coup, prise verrouillée (pouce sur l'index).",
        theme: 'force',
      },
    ],
    qcm: [
      {
        id: 'armure1-q1',
        question: "Dans le hollow hold, quel contact avec le sol est attendu ?",
        choix: ["Lombaires écrasées au sol, omoplates décollées", "Lombaires et omoplates plaquées au sol", "Omoplates au sol, bassin neutre pour protéger la nuque"],
        bonneReponse: 0,
      },
      {
        id: 'armure1-q2',
        question: "En suspension active, quel repère montre que les omoplates sont engagées ?",
        choix: ["La tête rentre entre les épaules", "La tête sort des épaules", "Les coudes se fléchissent légèrement pour soulager l'articulation"],
        bonneReponse: 1,
      },
      {
        id: 'armure1-q3',
        question: "Quelle consigne respiratoire est donnée pour The perfect breath ?",
        choix: ["Inspiration par le nez, expiration longue par la bouche", "Inspiration par la bouche, expiration lente par le nez", "Inspiration et expiration par le nez"],
        bonneReponse: 2,
      },
      {
        id: 'armure1-q4',
        question: "Selon la philosophie du Mouvement, qu'est-ce qui rend un mouvement adapté à un pratiquant ?",
        choix: ["Sa conformité à un standard technique de référence", "Son faible risque de blessure", "Le fait que le pratiquant soit prêt à le réaliser"],
        bonneReponse: 2,
      },
      {
        id: 'armure1-q5',
        question: "Ta durée de séance est écoulée et il te reste deux exercices bonus. Que fais-tu ?",
        choix: ["Je m'arrête : l'essentiel est fait, ma séance est réussie", "Je les enchaîne rapidement pour finir le programme", "Je les ajoute à ma prochaine séance, en plus de celle prévue"],
        bonneReponse: 0,
      },
    ],
    contenuDefini: true,
    image: '/mentorship/armure-organique.jpg',
  },
  {
    id: 'armure-2',
    domaine: 'tronc',
    niveau: 2,
    titre: 'Consolidation',
    resume: "Le travail de fond devient méthodique : le cycle d'apprentissage structure la progression.",
    objectifPedagogique: "Passer du subjectif (ce qui me convient) vers l'objectif (ce qui est mesurable et progressif).",
    theorie: [
      {
        titre: "Consolidation",
        sousTitre: "Solidifier ce qui a été posé, et apprendre à mesurer",
        texte: "Ce deuxième niveau porte bien son nom : ce que tu as posé en Fondations se consolide ici. Tes outils gagnent en exigence, ta pratique devient plus méthodique.\n\nOn ne construit pas encore de nouvelles fondations : on solidifie celles qui existent, et on apprend à mesurer sa progression.",
      },
      {
        titre: "Les cinq qualités de l'armure organique",
        sousTitre: "Structure, Équilibre, Flexibilité, Résilience, Connexion",
        texte: "La Structure : une densité osseuse importante et une masse musculaire structurelle (les muscles profonds) dense et tonique.\n\nL'Équilibre : une masse musculaire « utile », apportant une tenségrité optimale et harmonieuse.\n\nLa Flexibilité : un corps capable de se déformer, de se plier et de s'étirer de multiples façons.\n\nLa Résilience : un corps capable de résister à de fortes contraintes puis de retrouver son état d'équilibre.\n\nLa Connexion : un corps « disponible », dont chaque partie peut être ressentie et utilisée indépendamment, alternativement ou simultanément, avec la plus grande vivacité comme avec la plus grande lenteur.",
      },
      {
        titre: "La tenségrité, ou l'équilibre des tensions",
        sousTitre: "Un modèle venu de l'architecture pour comprendre le corps",
        texte: "Le mot tenségrité vient de l'architecture : il désigne une structure qui tient debout non pas grâce à l'empilement de pièces rigides, mais grâce à l'équilibre entre des éléments qui résistent à la compression et un réseau continu d'éléments en tension.\n\nAppliqué au corps, c'est un modèle — pas une vérité anatomique figée — mais un modèle très parlant : les os résistent à la compression, les muscles, tendons et fascias forment le réseau de tension. Une tension excessive ou insuffisante à un endroit se répercute sur l'ensemble.\n\nC'est pourquoi l'armure organique recherche une masse musculaire « utile » et répartie, plutôt que le développement isolé de quelques muscles.",
        aRetenir: "Dans un corps, tout est relié : un déséquilibre local se répercute sur l'ensemble.",
      },
      {
        titre: "Le travail de fond",
        sousTitre: "Du subjectif vers l'objectif",
        texte: "Le travail de fond est d'abord subjectif : il s'adapte aux besoins et aux capacités de chacun. Il est comparable à l'œuvre qui se transforme sous les mains du forgeron : chaque coup de marteau, répété des centaines voire des milliers de fois, contribue à la forme finale.\n\nDe la même façon, tes routines articulaires et musculaires doivent être exécutées avec une grande régularité pour développer les qualités recherchées. Elles sont la base sur laquelle repose toute la progression future.\n\nVient ensuite un travail plus objectif, orienté vers des objectifs précis et mesurables. C'est ce que tu commences à faire à ce niveau, avec des critères de validation chiffrés, des temps de récupération définis, des pourcentages de travail.",
        aRetenir: "La régularité construit la base ; la mesure permet ensuite de progresser avec méthode.",
      },
      {
        titre: "Le travail en profondeur",
        sousTitre: "Ce que la répétition change dans le cerveau",
        texte: "Quel est le point commun entre un musicien professionnel, un sportif de haut niveau et un artiste peintre ? Le travail approfondi. Bâtir des compétences solides repose sur un procédé inspiré de l'évolution biologique elle-même : la répétition (test, erreur, test, erreur…).\n\nRéalisée avec conscience et analyse, elle améliore progressivement la qualité d'exécution. Les neurosciences l'ont confirmé chez l'humain : l'apprentissage du jonglage modifie la structure de la substance blanche du cerveau chez des adultes. Des travaux sur l'animal ont depuis montré que la production de nouvelle myéline est nécessaire pour maîtriser une nouvelle tâche motrice complexe.\n\nAutrement dit : plus une action est répétée avec attention, en volume et en fréquence, plus elle s'inscrit durablement dans le système nerveux.",
        aRetenir: "Répéter avec attention, c'est littéralement construire les circuits nerveux du geste : la myélinisation.",
        source: "Daniel Coyle, Le talent code, 2009 ; Scholz et al., « Training induces changes in white-matter architecture », Nature Neuroscience, 2009.",
      },
      {
        titre: "Une compétence se nourrit, ou elle s'en va",
        sousTitre: "Pratiquer beaucoup ne suffit pas : il faut pratiquer avec sens",
        texte: "La logique s'inverse pour les compétences dont on ne se sert plus. Une compétence est comme un petit animal de compagnie : si on veut qu'elle reste, il faut la nourrir régulièrement. Un grand écart construit pendant des mois se perd s'il n'est jamais remis à profit dans un projet plus vaste et plus stimulant.\n\nIl est donc capital de savoir pourquoi tu développes telle ou telle compétence, au risque de perdre ton temps.\n\nOn cite souvent le chiffre de 10 000 heures de pratique pour maîtriser un domaine. La recherche récente nuance ce chiffre : la pratique délibérée expliquerait environ 18 % des différences de performance dans le sport. Elle est donc indispensable, mais elle n'explique pas tout — sa qualité, sa régularité et son sens comptent autant que la quantité.",
        aRetenir: "Une compétence non entretenue se perd : sache toujours pourquoi tu la travailles.",
        source: "Macnamara, Hambrick et Oswald, méta-analyse sur la pratique délibérée, Psychological Science, 2014.",
      },
      {
        titre: "Chaque compétence a son prix",
        sousTitre: "Progresser sans s'abîmer",
        texte: "La pratique du mouvement comporte-t-elle des risques ? Comme toute pratique, chaque compétence possède son étiquette de prix, et ce prix varie d'une personne à l'autre : nous n'avons pas tous le même capital de départ, ni la même façon de faire nos comptes avant de passer en caisse.\n\nS'engager pleinement est un moyen efficace de progresser, mais il vaut mieux ne pas y laisser sa santé. C'est donc à toi de fixer des limites réalistes et intelligentes à ta pratique, et surtout de ne pas te comparer aux autres : on ne peut jamais donner plus que ce que l'on a.\n\nC'est tout le sens des règles de ce niveau — travailler à 80 % de son maximum, respecter les temps de récupération : elles permettent de progresser sans s'abîmer.",
        aRetenir: "Ne te compare pas aux autres : ton point de départ et tes limites te sont propres.",
      },
      {
        titre: "L'état d'esprit du débutant",
        sousTitre: "Le soshin, ou l'art de rester ouvert",
        texte: "L'état d'esprit du débutant — le soshin, dans la tradition zen — ouvert et avide d'expériences, doit rester actif dans ta manière d'aborder la pratique, sous peine de te décevoir continuellement.\n\nDe même qu'on ne juge pas un débutant en apprentissage, un débutant ne devrait pas se juger lui-même et oublier d'où il vient. Une réussite se construit, et elle sera toujours le fruit d'un travail — donc de nombreuses erreurs.\n\nConsidère ton apprentissage comme une expérience intense qui t'apportera bien plus que la santé : tu y apprendras énormément sur toi-même, sur tes capacités et tes limites.",
        aRetenir: "Toute réussite est faite d'erreurs : ne te juge pas plus durement que tu ne jugerais un débutant.",
      },
      {
        titre: "Une bibliothèque qui grandit",
        sousTitre: "Des outils qui s'ajoutent, sans jamais se remplacer",
        texte: "À ce niveau, ta pratique de récupération et de bien-être s'enrichit : chaque nouvel outil rejoint ceux déjà acquis, pour te constituer une véritable bibliothèque de routines mobilisables selon ton besoin du moment.\n\nCe n'est pas un remplacement du travail précédent, mais un ajout.",
      },
      {
        titre: "La régularité et le carnet",
        sousTitre: "Revenir souvent, noter, garder du plaisir",
        texte: "La régularité compte plus que l'intensité : 3 à 5 séances par semaine, tenues dans la durée, valent mieux qu'une semaine énorme suivie d'un arrêt. Venir, même fatigué, même pour une séance courte, c'est déjà avancer.\n\nNote toujours ce que tu as fait : séries, répétitions, temps. C'est ce carnet qui te montrera tes progrès, bien mieux que ta mémoire ou ton ressenti du jour.\n\nEnfin, tu as le droit de pratiquer certains exercices juste pour le plaisir, sans chercher à les valider ni à être bon. Marque-les d'un cœur : ils t'attendront.",
        aRetenir: "Reviens souvent, note ce que tu fais, garde du plaisir.",
      },
    ],
    exercices: [
      {
        id: 'balancier', nom: 'Balancier', videoUrl: 'https://youtu.be/vHKC_KQsRWE',
        consigne: "Mouvement de balancier contrôlé : tronc neutre, légèrement en fermeture sur le bassin (légère rétroversion), ceinture scapulaire complètement relâchée. L'amplitude vient des épaules et des hanches, pas d'un déséquilibre du corps.",
        critereValidation: "5 à 15 minutes de pratique — c'est le temps passé dans le mouvement qui produit l'effet recherché, pas un nombre de répétitions précis.",
        theme: 'recuperation',
      },
      {
        id: 'angola-pu', nom: 'Angola PU', videoUrl: 'https://youtu.be/1jRXZLwnO7A',
        consigne: "Variante de push-up plus exigeante que la version genoux. Garde le gainage, omoplates serrées sur les transitions. Le corps n'est pas aligné mais légèrement latéral. Le coude du bras de poussée doit rester à l'aplomb de la main — c'est le point le plus important de l'exercice. Erreur la plus commune à éviter : perdre la rétraction des omoplates et laisser monter l'épaule de poussée vers l'oreille.",
        critereValidation: "6 répétitions consécutives, coude du bras de poussée constamment à l'aplomb de la main (non négociable — sans ça, l'exercice n'est pas validé), omoplates qui restent serrées sur les transitions.",
        theme: 'force',
        outils: [
          { nom: 'Push up genoux', videoUrl: 'https://youtu.be/lmGSzEfYHkE' },
          { nom: 'Pec stretch', videoUrl: 'https://youtu.be/KdJ5z7G9nY8' },
          { nom: 'Elevation latérale haltère au sol', videoUrl: 'https://youtu.be/U-R8rIaQs84' },
          { nom: 'Rotation cubaine', videoUrl: 'https://youtu.be/FjnxcbgCy_8' },
        ],
      },
      {
        id: 'entree-rotation-pont', nom: 'Entrée en rotation sur le pont', videoUrl: 'https://youtu.be/f6-YFDBT2MA',
        consigne: "Mouvement circulaire pour entrer et sortir de la rotation, poussée maximale du bassin vers le ciel. Talon au sol ou sur la pointe des pieds — les deux sont valables. Main au sol à l'aplomb de l'épaule, main en rotation externe, épaule de soutien en rotation externe, contrôle de l'équilibre jusque dans les doigts. Les deux épaules restent superposées verticalement, sans aller plus loin.",
        critereValidation: "Entrée et sortie réalisées avec contrôle, sans chute ni compensation, des deux côtés, épaules superposées verticalement en permanence.",
        theme: 'mobilite',
        outils: [
          { nom: 'Routine haut du corps', videoUrl: 'https://youtu.be/V6JDf7t7vPQ' },
          { nom: 'Rotation cubaine', videoUrl: 'https://youtu.be/FjnxcbgCy_8' },
          { nom: 'Pec stretch', videoUrl: 'https://youtu.be/KdJ5z7G9nY8' },
          { nom: 'Routine colonne vertébrale', videoUrl: 'https://youtu.be/MYl0f4i7Bm0' },
          { nom: 'Elevation latérale allongé', videoUrl: 'https://youtu.be/U-R8rIaQs84' },
          { nom: 'Élévation de bassin', videoUrl: 'https://youtu.be/yBSKxCsVd68' },
          { nom: 'Stretch passif 1', videoUrl: 'https://youtu.be/NpBgqC_1j-4' },
        ],
      },
      {
        id: 'fragment-stretch-actif', nom: 'Fragment stretch actif', videoUrl: 'https://youtu.be/rRXI-rQXMBc',
        consigne: "Dos droit. Chaque position tenue activement (le muscle travaille pour maintenir l'amplitude, pas juste relâché) — respiration continue pendant la tenue.",
        critereValidation: "6 à 10 répétitions de chaque fragment, chaque position tenue au moins 5 secondes en restant actif.",
        theme: 'mobilite',
        outils: [
          { nom: 'Flexion active de cheville', videoUrl: 'https://youtu.be/Q6CHGnGFJRM' },
          { nom: 'Mollets - stretch actif', videoUrl: 'https://youtu.be/xM9sP2J1d6E' },
          { nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' },
          { nom: 'Routine bas du corps', videoUrl: 'https://youtu.be/MQcmU9BQAGY' },
        ],
      },
      {
        id: 'routine-assise-complete', nom: 'Routine assise complète', videoUrl: 'https://youtu.be/x2hWwXRc8tA',
        consigne: "Routine complète au sol, transitions fluides, en gardant un contact conscient avec le sol à chaque instant.",
        critereValidation: "Routine réalisée en entier sans interruption, transitions maîtrisées.",
        theme: 'mobilite',
        outils: [
          { nom: 'Floor mobility training - introduction', videoUrl: 'https://youtu.be/6ETL4STnuJM' },
        ],
      },
      {
        id: 'suspension-active-passive-2', nom: 'Suspension passive', videoUrl: 'https://youtu.be/1lpOQnht9jI',
        consigne: "Suspension relâchée : pas d'épaule engagée ici, juste du grip et du relâchement. Régression : repérer ton temps de suspension maximal et travailler à 80% de ce temps, sur 3 à 5 séries avec au minimum 3 minutes de récupération entre chaque (ou en répartissant le travail dans la journée). Même recommandation que pour le travail du grip vu au niveau précédent.",
        critereValidation: "3 à 5 séries à 80% du temps de suspension maximal, au moins 3 minutes de récupération entre les séries, sans douleur.",
        theme: 'force',
      },
    ],
    qcm: [
      {
        id: 'armure2-q1',
        question: "Laquelle des cinq qualités de l'armure organique renvoie à la tenségrité ?",
        choix: ["La Structure", "L'Équilibre", "La Résilience"],
        bonneReponse: 1,
      },
      {
        id: 'armure2-q2',
        question: "Quel mécanisme la théorie associe-t-elle au travail en profondeur (répétition consciente, test/erreur) ?",
        choix: ["L'hypertrophie des fibres sollicitées", "La densification des tissus conjonctifs", "La myélinisation des réseaux nerveux"],
        bonneReponse: 2,
      },
      {
        id: 'armure2-q3',
        question: "Quelle méthode est préconisée pour progresser en suspension passive ?",
        choix: ["Travailler à 80% de son temps max, sur 3 à 5 séries, avec 3 minutes de récupération", "Tenir jusqu'à l'échec sur chaque série pour repousser la limite", "Ajouter 10 secondes de tenue à chaque séance"],
        bonneReponse: 0,
      },
      {
        id: 'armure2-q4',
        question: "Quelle est l'erreur la plus courante sur l'Angola PU ?",
        choix: ["Garder le corps légèrement latéral au lieu de l'aligner", "Laisser le bassin s'affaisser vers le sol", "Perdre la rétraction des omoplates et laisser l'épaule de poussée monter vers l'oreille"],
        bonneReponse: 2,
      },
      {
        id: 'armure2-q5',
        question: "Que faut-il noter à chaque séance ?",
        choix: ["Seulement les records, pour suivre les progrès", "Les séries, répétitions ou temps réalisés", "Rien : le ressenti du jour suffit"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    image: '/mentorship/armure-organique.jpg',
  },
  {
    id: 'armure-3',
    domaine: 'tronc',
    niveau: 3,
    titre: 'Préparation au mouvement',
    resume: "L'armure organique se consolide : les principes qui portent toute la pratique, quel que soit le domaine, et qui ouvrent la porte aux cinq branches.",
    objectifPedagogique: "Consolider les principes fondamentaux de l'entraînement, et se préparer physiquement à l'ouverture simultanée des branches spécialisées.",
    theorie: [
      {
        titre: "Préparation au mouvement",
        sousTitre: "Faire fonctionner le corps comme un tout",
        texte: "Ce troisième niveau prépare ton corps au mouvement : les outils travaillés en Fondations et en Consolidation se combinent maintenant les uns aux autres, et ton corps apprend à fonctionner comme un tout, prêt pour l'ouverture des cinq branches.\n\nCe niveau pose aussi les grands principes qui porteront toute la suite de ta pratique, quel que soit le domaine.",
      },
      {
        titre: "La répétition, matière première de l'entraînement",
        sousTitre: "Répéter sans jamais refaire exactement la même chose",
        texte: "Chaque mouvement trouve sa qualité dans la répétition. Mais répéter ne veut pas dire refaire mécaniquement le même geste : le physiologiste russe Nikolaï Bernstein parlait de « répétition sans répétition ». Chaque essai est légèrement différent du précédent, et c'est précisément cette variation, observée et corrigée, qui permet au système nerveux de trouver la meilleure solution.\n\nRépéter régulièrement et consciemment un mouvement permet de le comprendre en profondeur et de forger une connexion solide entre le corps et l'esprit — la base de tout apprentissage durable.\n\nC'est aussi pour cela que les consignes de ce niveau imposent un tempo précis ou un nombre de répétitions limité : la qualité de chaque répétition compte plus que leur nombre.",
        aRetenir: "La qualité de chaque répétition compte plus que leur nombre.",
      },
      {
        titre: "L'ambidextrie",
        sousTitre: "L'équilibre entre les deux côtés du corps",
        texte: "Développer la capacité à utiliser les deux côtés du corps de manière équilibrée renforce la coordination globale et la conscience corporelle.\n\nLa science apporte ici un argument étonnant : entraîner un seul membre fait aussi progresser le membre opposé, non entraîné. Ce phénomène, appelé éducation croisée, représente en moyenne un gain de force d'environ 12 % du côté non travaillé, et il s'explique par des adaptations du système nerveux plutôt que du muscle.\n\nTon côté fort peut donc réellement soutenir et « enseigner » ton côté faible — à condition de ne jamais oublier de travailler ce dernier directement, car rien ne remplace le travail direct.",
        aRetenir: "Ton côté fort aide ton côté faible, mais ne le dispense jamais d'un travail direct.",
        source: "Manca et al., « Cross-education of muscular strength following unilateral resistance training: a meta-analysis », European Journal of Applied Physiology, 2017.",
      },
      {
        titre: "L'analyse de l'erreur",
        sousTitre: "Une erreur est une information, pas un échec",
        texte: "Les erreurs sont des informations, pas des échecs. Les analyser en profondeur permet de comprendre les lacunes et de les transformer en occasions de progresser.\n\nPour que cette analyse porte ses fruits, la progression doit suivre une démarche évolutive : des objectifs accessibles, de difficulté toujours croissante, et interdépendants. Chaque compétence doit être suffisamment stable avant de passer à la suivante, car elle servira de base à un objectif de niveau supérieur.\n\nEt pense à célébrer chaque étape franchie, aussi petite soit-elle : c'est ce qui entretient la confiance et la motivation sur la durée.",
        aRetenir: "Des objectifs accessibles, croissants et reliés entre eux : c'est la condition pour que chaque erreur fasse progresser.",
      },
      {
        titre: "Les avantages de la pratique généraliste",
        sousTitre: "Une base large, pour un développement durable",
        texte: "Sortir de sa zone de confort et développer un large éventail de compétences, au-delà de ses goûts et de ses limites mentales du moment : voilà ce qu'encourage une pratique généraliste.\n\nLa recherche va dans ce sens. Une méta-analyse portant sur 6 096 athlètes, dont 772 parmi les meilleurs au monde, a montré que les athlètes de niveau mondial avaient pratiqué davantage de sports différents pendant l'enfance et l'adolescence, commencé leur discipline principale plus tard, et progressé plus lentement au début que les athlètes de niveau national.\n\nUne base large ralentit parfois les premiers progrès, mais elle rend le développement plus durable. Elle favorise la transversalité des compétences et la capacité d'adaptation — des atouts majeurs pour la santé, la performance et la longévité.",
        aRetenir: "Une progression lente mais large va souvent plus loin qu'une spécialisation précoce.",
        source: "Güllich, Macnamara et Hambrick, « What Makes a Champion? », Perspectives on Psychological Science, 2022.",
      },
      {
        titre: "La fabrique du multivers",
        sousTitre: "Des compétences qui se combinent et en créent de nouvelles",
        texte: "À ce stade, chaque compétence acquise devient une brique dans la construction d'un multivers de mouvements : un univers où les compétences ne s'additionnent pas simplement, mais se combinent, se transfèrent et en génèrent de nouvelles.\n\nUne mobilité de cheville construite pour le squat profond servira demain dans des dizaines de mouvements que tu ne connais pas encore. C'est ce transfert qui rend la pratique du Mouvement si riche, et qui favorise à la fois le dépassement de soi et la créativité.",
      },
      {
        titre: "Ouvrir des portes",
        sousTitre: "Les cinq branches s'ouvrent ensemble",
        texte: "L'armure organique a pour but d'ouvrir des portes. L'exploration commence par l'acquisition de compétences fondamentales, des tremplins vers des objectifs plus avancés — les « Grandes Portes » de ton parcours.\n\nCe niveau termine cette phase : il rend abordables, en même temps, les premiers objectifs des cinq branches. C'est pour cela qu'une fois l'armure organique complète, tu débloques le niveau 1 de Force, Figures, Flexibilité, Locomotion et Connexion en même temps — pas une branche après l'autre.\n\nL'armure, elle, ne sera jamais achevée : c'est une œuvre en progression, qui continuera de s'adapter à tes compétences et à tes aspirations.",
        aRetenir: "L'armure complète ouvre les cinq branches en même temps, et elle continuera d'évoluer avec toi.",
        image: "/mentorship/theorie/venn-5-branches.png",
        legende: "Les cinq branches se chevauchent volontairement : aucune ne se pratique jamais complètement isolée des autres. La « zone passerelle » au centre symbolise tout ce qui les relie.",
      },
    ],
    exercices: [
      {
        id: 'uddiyana-bandha', nom: 'Uddiyana bandha', videoUrl: 'https://youtu.be/8wxUZdLyYBY',
        consigne: "À jeun de préférence, expiration complète puis rétraction abdominale — jamais en force, jamais en apnée prolongée si inconfort.",
        critereValidation: "Technique maîtrisée et confortable, sans vertige ni gêne — la régularité prime sur la durée.",
        theme: 'recuperation',
      },
      {
        id: 'push-up-clean', nom: 'Push up clean (triceps push up)', videoUrl: 'https://youtu.be/ODwUMicVonw',
        consigne: "Coudes stables, à l'aplomb (à la verticale) au-dessus des mains, qui grattent les côtes à chaque répétition — pas les mains sous les épaules. Sangle abdominale engagée avec une rétroversion du bassin, amplitude complète, corps toujours parallèle au sol. Tempo : 3 temps de descente, 1 temps de remontée.",
        critereValidation: "1 série de 8 répétitions, tempo parfait (3 temps descente / 1 temps remontée). Pour progresser : travailler à 80% du maximum du jour sur 3 à 5 séries, avec 3 minutes de récupération entre chaque.",
        theme: 'force',
        outils: [
          { nom: 'Routine haut du corps', videoUrl: 'https://youtu.be/V6JDf7t7vPQ' },
          { nom: 'Push up genoux', videoUrl: 'https://youtu.be/lmGSzEfYHkE' },
          { nom: 'Protraction support', videoUrl: 'https://youtu.be/GlfSSKJpU-k' },
          { nom: 'Routine santé élastique', videoUrl: 'https://youtu.be/gdIxt_m35VE' },
          { nom: 'Quadrupédie - basic work', videoUrl: 'https://youtu.be/YjzgKF-855o' },
        ],
      },
      {
        id: 'rowing-circle-inside', nom: 'Rowing circle - inside', videoUrl: 'https://youtu.be/Ksd3whqPvZ0',
        consigne: "Respecter le sens et la rotation du tirage. Rester gainé en hollow pour favoriser le travail des omoplates : toujours omoplates engagées avant le tirage, puis désengagées en fin de mouvement.",
        critereValidation: "3 séries de 5 répétitions, technique d'exécution parfaite, sans élan, engagement/désengagement des omoplates respecté à chaque répétition.",
        theme: 'force',
        outils: [
          { nom: 'Rowing anneaux', videoUrl: 'https://youtu.be/XzIFzhI-lrU' },
          { nom: 'Rowing bûcheron', videoUrl: 'https://youtu.be/SNBddEEl1UE' },
          { nom: 'Rétraction élastique', videoUrl: 'https://youtu.be/xSZHSDN3aaM' },
          { nom: 'Suspension active', videoUrl: 'https://youtu.be/1lpOQnht9jI' },
        ],
      },
      {
        id: 'play-with-routine-assise', nom: 'Play with : routine assise', videoUrl: 'https://youtu.be/5eFKp3f8OXY',
        consigne: "Reprendre le vocabulaire de la routine assise en l'enchaînant avec fluidité et un peu de liberté d'exploration, sans figer le mouvement.",
        critereValidation: "Séquence enchaînée avec fluidité et transitions non figées.",
        theme: 'mobilite',
        outils: [{ nom: 'Routine assise complète', videoUrl: 'https://youtu.be/x2hWwXRc8tA' }],
      },
      {
        id: 'routine-stretch-actif-full', nom: 'Routine stretch actif 1 full', videoUrl: 'https://youtu.be/0XyyLXF1tAo',
        consigne: "Routine complète, chaque position tenue activement avec un engagement musculaire réel, pas juste relâché en bout d'amplitude. Maintien de 3 à 5 secondes sur chaque position, transitions douces et maîtrisées.",
        critereValidation: "Routine réalisée en entier, chaque position tenue activement 3 à 5 secondes, transitions maîtrisées.",
        theme: 'mobilite',
      },
      {
        id: 'front-squat', nom: 'Front squat', videoUrl: 'https://youtu.be/A-XHzbJnP7E',
        consigne: "Dos droit au maximum, sans enroulement du rachis, antéversion du bassin, coudes tirés vers le haut, épaules basses et omoplates rétractées. Prérequis : maîtriser le squat complet dos droit et talons au sol. Progression : partir d'une charge minimale et progresser vers l'objectif petit à petit, en respectant les plateaux naturels de la progression (5 à 10% de charge en plus à chaque palier).",
        critereValidation: "Entre 5 et 8 répétitions par série selon la charge du jour, technique parfaite (dos droit, antéversion, coudes hauts, omoplates rétractées), amplitude complète.",
        theme: 'mobilite',
      },
      {
        id: 'suspension-active-passive-3', nom: 'Suspension passive', videoUrl: 'https://youtu.be/1lpOQnht9jI',
        consigne: "Pas d'engagement des épaules ici, juste le grip, avec un verrouillage du pouce par-dessus l'index. Toujours travailler à 80% pour pouvoir, à terme, performer les 90 secondes. Pour progresser sur le grip en dehors de cet exercice : mêmes recommandations qu'aux niveaux précédents (balle de tennis, objets de plus en plus lourds à maintenir).",
        critereValidation: "90 secondes de maintien visées à terme ; en attendant, travailler à 80% de ce temps sur plusieurs séries, sans douleur.",
        theme: 'force',
      },
    ],
    qcm: [
      {
        id: 'armure3-q1',
        question: "Où doivent se placer les coudes pendant le push up clean ?",
        choix: ["Écartés à environ 45° du buste", "À l'aplomb des mains, en frôlant les côtes", "Au-dessus des épaules, mains placées sous la poitrine"],
        bonneReponse: 1,
      },
      {
        id: 'armure3-q2',
        question: "Quelle séquence scapulaire est attendue sur le rowing circle ?",
        choix: ["Omoplates engagées avant le tirage, désengagées en fin de mouvement", "Omoplates relâchées au départ, serrées en fin de tirage", "Omoplates serrées du début à la fin du mouvement"],
        bonneReponse: 0,
      },
      {
        id: 'armure3-q3',
        question: "Quelle position du bassin est demandée au front squat ?",
        choix: ["Rétroversion, comme dans le hollow", "Neutre strict, ni antéversion ni rétroversion", "Antéversion"],
        bonneReponse: 2,
      },
      {
        id: 'armure3-q4',
        question: "Lequel de ces éléments ne fait pas partie des trois principes de la Voie de la maîtrise présentés à ce niveau ?",
        choix: ["La répétition", "La spécialisation précoce dans un seul domaine", "L'ambidextrie"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    image: '/mentorship/armure-organique.jpg',
  },
];

// --- BRANCHES ---------------------------------------------------------------
// Squelette pour l'instant (contenuDefini: false) : titres et résumés
// provisoires. Théorie et QCM à rédiger ensemble, branche
// par branche, une fois le tronc et le visuel validés.

function squelette(domaine: Domaine, niveau: 1 | 2 | 3, titre: string, resume: string): NoeudMentorship {
  return {
    id: `${domaine}-${niveau}`,
    domaine,
    niveau,
    titre,
    resume,
    objectifPedagogique: 'À définir ensemble.',
    theorie: [],
    qcm: [],
    contenuDefini: false,
  };
}

const FORCE: NoeudMentorship[] = [
  {
    id: 'force-1',
    domaine: 'force',
    niveau: 1,
    titre: 'Force — niveau 1',
    resume: 'Bases de tirage, poussée et suspension unilatérale.',
    objectifPedagogique: "Comprendre l'équilibre entre suspension et répulsion, et pourquoi la chaîne postérieure mérite une attention particulière.",
    image: '/mentorship/force-1.png',
    theorie: [
      {
        titre: "Suspension et répulsion",
        sousTitre: "Deux familles de forces qui s'équilibrent",
        texte: "Le travail en suspension (anneaux, barre) s'équilibre avec les mouvements en répulsion (pompes, appuis au sol, handstand). La suspension développe la force et la stabilité dans des positions qui défient la gravité ; la répulsion renforce la capacité à générer de la force contre une surface.\n\nNos modes de vie sédentaires favorisent un déséquilibre : la chaîne postérieure (dos, arrière des épaules) se retrouve sous-développée par rapport à la chaîne antérieure (pectoraux, avant des épaules). Cette disproportion contribue à une posture affaiblie et à des douleurs d'épaule.\n\nC'est pourquoi cette branche commence par le tirage (rowing) et la suspension, et pas par la poussée : on rééquilibre avant d'ajouter.",
        aRetenir: "Rééquilibrer avant d'ajouter : le tirage et la suspension passent avant la poussée.",
      },
      {
        titre: "Ce que la Force construit pour les autres branches",
        sousTitre: "Un socle au service des Figures et de la Locomotion",
        texte: "La force construite ici n'est pas une fin en soi. Elle nourrit directement les Figures : un handstand tient sur la force de poussée et la stabilité d'épaule construites ici. Elle nourrit aussi la Locomotion : chaque appui, chaque répulsion au sol s'appuie sur ce travail.\n\nUne règle simple guide l'organisation de ton entraînement : si tu es en dessous de 5 répétitions propres sur un exercice de Figures ou de Locomotion, la Force redevient prioritaire, le temps de reconstruire ce socle.",
        aRetenir: "Moins de 5 répétitions propres ailleurs ? La Force redevient ta priorité.",
      },
      {
        titre: "Fragmenter avant d'assembler",
        sousTitre: "La première étape du Cycle d'apprentissage",
        texte: "Ce niveau applique très concrètement la première étape du Cycle d'apprentissage : Fragmenter. Plutôt que de te lancer directement sur un mouvement complexe comme le muscle up, on isole chaque qualité qui le compose — le tirage (rowing), la poussée (push-up), la suspension (tenue à un bras) — et on les travaille séparément.\n\nC'est exactement comme un musicien qui apprend ses notes avant de jouer un morceau : la qualité de cette phase de découpage conditionne directement la réussite de l'assemblage qui suivra aux niveaux 2 et 3.",
        aRetenir: "On ne travaille pas un mouvement complexe : on travaille les qualités qui le composent.",
      },
      {
        titre: "Les omoplates, fondations de l'épaule",
        sousTitre: "Rétraction, protraction et coiffe des rotateurs",
        texte: "Le rowing et la suspension sollicitent fortement les muscles stabilisateurs profonds de l'épaule — la coiffe des rotateurs — souvent négligés au profit des gros muscles visibles (pectoraux, dorsaux). Ce sont pourtant eux qui protègent l'articulation dans toutes les positions extrêmes que cette branche va explorer : anneaux, suspension à un bras, transitions.\n\nUn déficit à ce niveau ne se voit pas tout de suite, mais il finit toujours par limiter la progression, ou par provoquer une gêne à l'épaule. Ce qui protège l'épaule, ce n'est pas seulement la force de chaque mouvement de l'omoplate, c'est l'équilibre entre eux.",
        aRetenir: "Une épaule solide repose sur l'équilibre entre rétraction et protraction, pas sur la force d'un seul mouvement.",
        image: "/mentorship/theorie/protraction-retraction.png",
        legende: "Rétraction (à gauche) : les omoplates se rapprochent de la colonne. Protraction (à droite) : elles s'en écartent. Les deux doivent être maîtrisées, et équilibrées l'une par rapport à l'autre.",
      },
      {
        titre: "Ce que la force change vraiment dans le corps",
        sousTitre: "Muscles, tendons, os… et surtout système nerveux",
        texte: "Le travail de force ne se limite pas au volume musculaire. Il renforce la résilience des tendons et augmente la densité des os, ce qui réduit le risque de blessure et d'ostéoporose.\n\nIl agit surtout sur le système nerveux. Au début d'un programme, l'essentiel des gains de force vient d'ailleurs de là, avant même que le muscle ne grossisse : le cerveau apprend à recruter davantage de fibres musculaires en même temps, à les activer plus vite et de façon mieux synchronisée. Les nerfs qui relient la moelle épinière aux muscles gagnent eux aussi en qualité de transmission.\n\nLa force est donc d'abord une compétence : un apprentissage du système nerveux, autant qu'une adaptation du muscle.",
        aRetenir: "Les premiers gains de force sont surtout nerveux : la force s'apprend avant de se construire.",
        source: "Moritani et deVries, « Neural factors versus hypertrophy in the time course of muscle strength gain », American Journal of Physical Medicine, 1979.",
      },
      {
        titre: "Charge, répétitions et récupération",
        sousTitre: "Ce que dit la science récente",
        texte: "Pour développer la force maximale, rien ne remplace les efforts intenses : des exercices que tu ne peux réaliser que pour un petit nombre de répétitions, entre 1 et 5 environ, avec une technique irréprochable. Au-delà, on travaille de plus en plus l'endurance musculaire.\n\nLa recherche récente nuance toutefois la vieille règle « peu de répétitions pour la force, beaucoup pour l'endurance » : le muscle se développe sur une large gamme de charges, tant que l'effort est mené près de l'échec. Les charges lourdes gardent leur avantage pour la force maximale, surtout sur le mouvement précis qu'on entraîne.\n\nQuant à la récupération, elle doit être longue quand l'effort est intense : chez les pratiquants entraînés, plus de deux minutes entre les séries donnent de meilleurs gains de force que des pauses courtes, parce qu'elles permettent de repartir aussi fort sur la série suivante. C'est pourquoi les temps de repos de cette branche sont volontairement généreux.",
        aRetenir: "Pour la force maximale : peu de répétitions, une technique parfaite, et de longues récupérations.",
        source: "Schoenfeld, Grgic, Van Every et Plotkin, « Loading Recommendations for Muscle Strength, Hypertrophy, and Local Endurance: A Re-Examination of the Repetition Continuum », Sports, 2021 ; Grgic et al., revue systématique sur la durée de récupération et la force, Sports Medicine, 2018.",
      },
      {
        titre: "Déconstruire les idées reçues",
        sousTitre: "Gonflette, genre, âge : trois mythes tenaces",
        texte: "Trois idées fausses circulent encore autour du travail de force : il conduirait automatiquement à une prise de volume excessive (« la gonflette »), il serait réservé aux hommes, et il serait sans intérêt, voire dangereux, pour les personnes âgées.\n\nAucune ne résiste à l'examen. Un exemple frappant : l'essai LIFTMOR a fait suivre à des femmes ménopausées présentant une faible densité osseuse un programme de musculation lourde (5 séries de 5 répétitions à plus de 85 % de leur maximum) pendant 8 mois. Résultat : une densité osseuse améliorée à la colonne et à la hanche, une meilleure fonction physique, et une pratique bien tolérée — précisément chez le public à qui l'on déconseillait traditionnellement les charges lourdes.\n\nBien structuré et progressif, le travail de force est bénéfique à tous les âges et pour tous : il prévient l'ostéoporose, stabilise les articulations, et n'est en rien synonyme automatique de prise de masse.",
        aRetenir: "La force s'entraîne à tout âge et pour tous : bien dosée, elle protège plus qu'elle n'expose.",
        source: "Watson et al., « High-Intensity Resistance and Impact Training Improves Bone Mineral Density and Physical Function in Postmenopausal Women With Osteopenia and Osteoporosis: The LIFTMOR Randomized Controlled Trial », Journal of Bone and Mineral Research, 2018.",
      },
      {
        titre: "Choisir ta priorité",
        sousTitre: "Ta séance s'adapte à tes objectifs",
        texte: "La méthode suit deux axes : la Force, qui sert les Figures, et la Mobilité (Flexibilité), qui sert la Locomotion. La Connexion se travaille en fin de séance, une quinzaine de minutes, puis vient la récupération.\n\nPar défaut, on valide la qualité de base avant la branche qu'elle sert, en alternant les deux axes d'une séance à l'autre. Mais si tu as déjà le niveau en Force ou en Mobilité, ou si ton objectif est la Locomotion ou les Figures, choisis-la comme priorité : ce sera ton essentiel, pas un bonus.\n\nChaque jour, la page te demande ta priorité : on continue, ou plutôt autre chose ? Une même priorité travaillée environ trois fois par semaine progresse.",
        aRetenir: "Ta priorité du jour est ton essentiel : choisis-la selon ton niveau et tes objectifs.",
      },
    ],
    qcm: [
      {
        id: 'force1-q1',
        question: "Pourquoi la branche Force commence-t-elle par le tirage et la suspension plutôt que par la poussée ?",
        choix: ["Parce que la force de tirage se gagne plus vite que la force de poussée", "Parce que nos modes de vie laissent la chaîne postérieure en retard sur l'antérieure", "Parce que la poussée demande une stabilité d'épaule qui ne s'acquiert qu'en suspension"],
        bonneReponse: 1,
      },
      {
        id: 'force1-q2',
        question: "Au début d'un programme de force, d'où vient l'essentiel des gains ?",
        choix: ["D'un meilleur recrutement et d'une meilleure synchronisation des fibres par le système nerveux", "D'une augmentation du volume des fibres musculaires sollicitées", "D'un épaississement des tendons, qui transmettent mieux la force au squelette"],
        bonneReponse: 0,
      },
      {
        id: 'force1-q3',
        question: "Quelle combinaison développe le mieux la force maximale ?",
        choix: ["Des charges légères menées jusqu'à l'échec, puisque le muscle se développe sur toute la gamme de charges", "Des séries de 8 à 12 répétitions avec des récupérations courtes pour garder l'intensité", "Peu de répétitions (1 à 5), une technique irréprochable et de longues récupérations"],
        bonneReponse: 2,
      },
      {
        id: 'force1-q4',
        question: "Qu'est-ce qui protège réellement l'épaule dans les positions extrêmes de cette branche ?",
        choix: ["Une rétraction des omoplates maintenue dans tous les exercices", "L'équilibre entre rétraction et protraction des omoplates", "La force des gros muscles visibles, pectoraux et dorsaux"],
        bonneReponse: 1,
      },
      {
        id: 'force1-q5',
        question: "Tu as déjà un bon niveau de Force et ton objectif, ce sont les Figures. Quelle priorité choisis-tu ?",
        choix: ["La Force, qu'il faut toujours valider en premier", "Les Figures : ce sera ton essentiel, la Force passe en bonus", "Les deux à égalité, pour ne rien négliger"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'pushup-ring', nom: 'Push up ring', videoUrl: 'https://youtu.be/VM9s-3m7bAQ', theme: 'force',
        consigne: "Push-up complet sur les anneaux. L'essentiel : un gainage solide du début à la fin, et les coudes qui restent à l'aplomb des mains pendant toute la descente et la remontée.",
        critereValidation: '3 séries de 8 répétitions, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Push-up scapulaire', videoUrl: 'https://youtu.be/EyquRXgGixk' }, { nom: 'Push up clean', videoUrl: 'https://youtu.be/ODwUMicVonw' }] },
      { id: 'rowing-unilat', nom: 'Rowing unilatérale', videoUrl: 'https://youtu.be/bW-nMmiKrSk', theme: 'force',
        consigne: "Rowing d'un seul bras à la fois. Tire avec le dos (rétraction scapulaire) plutôt qu'en fléchissant seulement le coude, et garde le corps de face pendant le tirage au lieu de le tourner sur le côté. Corrige les déséquilibres gauche/droite avant la traction complète à un bras.",
        critereValidation: '3 séries de 8 répétitions par bras, tirage complet, buste stable sans rotation, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Rowing anneaux (bilatéral)', videoUrl: 'https://youtu.be/XzIFzhI-lrU' }, { nom: 'Rowing circle - inside', videoUrl: 'https://youtu.be/Ksd3whqPvZ0' }] },
      { id: 'suspension-unilat', nom: 'Suspension unilatérale', videoUrl: 'https://youtu.be/Av2UT-xcGtc', theme: 'force',
        consigne: "Suspension à un seul bras. L'épaule reste engagée pendant les transitions (passage d'un bras à l'autre) ; pendant la tenue, tu peux aussi relâcher et désengager l'épaule. Dernière brique avant la traction complète à un bras.",
        critereValidation: '3 tenues de 15 secondes par bras, épaule stable, pas de bascule du buste, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Suspension active avec cambrure', videoUrl: 'https://youtu.be/M_kGV_n-p5o' }] },
    ],
    progressionBonus: [
      { id: 'mu-horizontal', nom: 'MU Horizontal', videoUrl: 'https://youtu.be/FpASYrW6dwA',
        consigne: "Suis les consignes données dans la vidéo.",
        outils: [{ nom: 'Push up ring', videoUrl: 'https://youtu.be/VM9s-3m7bAQ' }, { nom: 'Rowing unilatérale', videoUrl: 'https://youtu.be/bW-nMmiKrSk' }] },
      { id: 'force-pushup', nom: 'Push-up variation (régression/référence)', videoUrl: 'https://youtu.be/dvKypiqTkJE',
        consigne: "D'autres façons de réaliser des push-up. Toujours en gainage, toujours les coudes à l'aplomb des mains.",
        outils: [{ nom: 'Push up clean', videoUrl: 'https://youtu.be/ODwUMicVonw' }] },
    ],
  },
  {
    id: 'force-2',
    domaine: 'force',
    niveau: 2,
    titre: 'Force — niveau 2',
    resume: 'Travail aux anneaux de gymnastique : dips, tractions, transition et skin the cat.',
    objectifPedagogique: "Comprendre pourquoi l'instabilité des anneaux ajoute une dimension de contrôle scapulaire à la force déjà acquise.",
    image: '/mentorship/force-2.png',
    theorie: [
      {
        titre: "L'instabilité comme amplificateur",
        sousTitre: "Pourquoi les anneaux ne pardonnent rien",
        texte: "Sur une surface fixe (barre, sol), le corps peut s'appuyer en partie sur la structure elle-même. Sur des anneaux, chaque muscle stabilisateur doit rester actif en continu pour corriger les micro-oscillations. C'est ce qui explique qu'un mouvement maîtrisé au sol ou à la barre redevienne difficile aux anneaux.\n\nLa moindre stabilité manquante à l'épaule se voit immédiatement : un tremblement, une rotation parasite, un anneau qui s'écarte. C'est justement pour cela qu'ils sont utilisés ici : la protraction et la rétraction travaillées dans l'Armure Organique trouvent enfin un terrain où leur utilité devient évidente.\n\nCette exigence supplémentaire n'est pas un obstacle inutile : c'est elle qui construit la résilience articulaire qui protégera l'épaule dans les figures et transitions plus avancées.",
        aRetenir: "Les anneaux révèlent chaque faiblesse de stabilité : c'est ce qui les rend si formateurs.",
      },
      {
        titre: "Assembler : du fragment au chunk",
        sousTitre: "La deuxième étape du Cycle d'apprentissage",
        texte: "Ce niveau correspond à la deuxième étape du Cycle d'apprentissage : Assembler. Les dips et les tractions aux anneaux ne sont plus des qualités isolées, mais des mouvements complets, où l'attention se porte sur la qualité d'exécution plutôt que sur le développement brut de la force.\n\nLe skin the cat va plus loin : il fusionne deux mouvements distincts, le tirage et la poussée, en une seule unité — ce qu'on appelle un « chunk ». C'est la même logique qu'un musicien qui passe de la note isolée à l'accord.",
        aRetenir: "Un chunk, c'est plusieurs mouvements fusionnés en une seule unité fluide.",
      },
      {
        titre: "Skin the cat : un révélateur",
        sousTitre: "Quand tirage et poussée doivent collaborer",
        texte: "Le skin the cat combine dans un même geste ce que le tirage et la poussée ont construit séparément, en emmenant l'épaule jusqu'en extension complète.\n\nC'est un excellent indicateur : si la transition est brutale ou incontrôlée, c'est souvent le signe qu'un des deux axes, tirage ou poussée, est resté en retard sur l'autre. L'exercice ne sert donc pas seulement à progresser : il te dit précisément quoi retravailler.",
        aRetenir: "Une transition brutale au skin the cat signale un déséquilibre entre tirage et poussée.",
      },
      {
        titre: "Force dans l'alignement, puis force organique",
        sousTitre: "De la posture de référence à l'adaptation",
        texte: "On distingue le travail de force « dans l'alignement », où l'effort respecte une posture de référence souvent symétrique, de la force « organique », qui cherche au contraire à sortir de cet alignement pour apprendre au corps à s'adapter et à s'organiser face à une situation nouvelle.\n\nLa force dans l'alignement est à privilégier en premier : c'est elle que tu as construite jusqu'ici. Les anneaux, par leur instabilité, commencent déjà à demander cette force plus organique, adaptable, moins dépendante d'une position parfaite.",
        aRetenir: "D'abord la force dans l'alignement, ensuite la force organique : l'une prépare l'autre.",
      },
      {
        titre: "Gérer son temps",
        sousTitre: "Trois façons d'organiser son entraînement",
        texte: "À ce stade, la question de l'organisation devient concrète. L'entraînement focalisé : une seule compétence à la fois, avec plus de récupération entre les séances, car les mêmes zones sont sollicitées.\n\nL'entraînement priorisé : un groupe d'objectifs prioritaires et d'autres secondaires, qui se réorganisent au fil des validations.\n\nL'entraînement diversifié : un objectif différent chaque jour, qui demande une régularité quasi quotidienne mais rend chaque compétence plus longue à approfondir.\n\nAucune n'est meilleure dans l'absolu : c'est à toi de choisir celle qui correspond à ton emploi du temps et à ta patience.",
        aRetenir: "Focalisé, priorisé ou diversifié : choisis l'organisation qui correspond à ta vie, pas l'inverse.",
      },
    ],
    qcm: [
      {
        id: 'force2-q1',
        question: "Pourquoi un dips maîtrisé aux barres parallèles peut-il redevenir difficile aux anneaux ?",
        choix: ["Parce que les anneaux interdisent le verrouillage complet des coudes en haut du mouvement", "Parce que le buste doit rester parfaitement vertical, sans inclinaison vers l'avant", "Parce que les stabilisateurs de l'épaule doivent corriger les oscillations en continu"],
        bonneReponse: 2,
      },
      {
        id: 'force2-q2',
        question: "Qu'est-ce qui fait du skin the cat un « chunk » ?",
        choix: ["Il fusionne le tirage et la poussée en une seule unité de mouvement", "Il découpe un mouvement complexe en étapes travaillées séparément", "Il se répète en série, sans pause entre les répétitions"],
        bonneReponse: 0,
      },
      {
        id: 'force2-q3',
        question: "Qu'est-ce qui distingue la force « organique » de la force « dans l'alignement » ?",
        choix: ["Elle se développe au poids du corps plutôt qu'avec des charges externes", "Elle sort de la posture de référence pour apprendre au corps à s'adapter", "Elle privilégie l'endurance musculaire plutôt que la force maximale"],
        bonneReponse: 1,
      },
      {
        id: 'force2-q4',
        question: "Quelle contrainte propre à l'entraînement focalisé (une seule compétence à la fois) la théorie souligne-t-elle ?",
        choix: ["Il demande une régularité quasi quotidienne pour porter ses fruits", "Il rend chaque compétence plus longue à approfondir", "Il demande plus de récupération entre les séances, les mêmes zones étant sollicitées"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'dips-anneaux', nom: 'Dips aux anneaux de gymnastique', videoUrl: 'https://youtu.be/QqSfP_g5sCM', theme: 'force',
        consigne: "Les coudes restent à l'aplomb des mains pendant tout le mouvement. Amplitude complète : elle est propre à chacun, mais reste valable dès 90° de flexion des coudes. Garde le gainage de la sangle abdominale, pointes de pieds vers l'avant ou dans l'axe du tronc, au choix. Pas de cambrure : la colonne reste neutre, ou avec une rétroversion du bassin. En fin de chaque répétition, rotation externe des épaules : les anneaux et les mains tournent vers l'extérieur.",
        critereValidation: '3 séries de 8 répétitions, amplitude complète (au moins 90° de flexion des coudes), colonne neutre, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Iso dips (position basse)', videoUrl: 'https://youtu.be/6Ols9v6UA0I' }, { nom: 'Dips scap à la barre', videoUrl: 'https://youtu.be/-LgdBltlUvY' }] },
      { id: 'traction-anneaux', nom: 'Traction aux anneaux de gymnastique', videoUrl: 'https://youtu.be/P87xMGptjr4', theme: 'force',
        consigne: "Traction complète aux anneaux, depuis les bras tendus en bas. Le buste doit venir toucher les anneaux à chaque répétition pour qu'elle soit validée.",
        critereValidation: '3 séries de 5 répétitions, buste au contact des anneaux à chaque répétition, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Traction progression (dont le travail excentrique)', videoUrl: 'https://youtu.be/c8rqtZk83J4' }] },
      { id: 'skin-the-cat', nom: 'Skin the cat', videoUrl: 'https://youtu.be/Cayfdp36_2Q', theme: 'force',
        consigne: "Avant toute chose, engage les omoplates en rétraction. Depuis la suspension, enroule les jambes et fais basculer tout le corps en rotation arrière jusqu'à la position inversée, puis reviens en contrôlant la remontée.",
        critereValidation: '3 séries de 3 répétitions, montée et descente contrôlées, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Montées de genoux en suspension (contact genoux-poitrine)', videoUrl: '' }, { nom: 'Toes to bar', videoUrl: 'https://youtu.be/_VPnwAtdWPw' }] },
    ],
    progressionBonus: [
      { id: 'transition-mu-anneaux', nom: 'Transition du muscle up aux anneaux de gymnastique', videoUrl: 'https://youtu.be/LGKT7v0HCp0',
        consigne: "Mains en faux grip sur les anneaux, pieds posés au sol légèrement devant toi pour t'assister au début. Pars des anneaux en contact avec le bas des pectoraux, puis fais passer le corps au-dessus des anneaux en gardant ce contact : ramène la tête vers l'avant et amène les coudes à l'aplomb des mains. Les anneaux ne se déplacent pas, ils restent à l'aplomb de leur fixation. C'est cette transition qui donne au corps la forme en S qu'il prend pendant la montée d'un muscle up. Progression : réduis peu à peu l'assistance des pieds, puis travaille l'excentrique sans assistance, avant de tenter le mouvement complet — qui exige une traction chin up complète, avec contact du buste sur les anneaux.",
        critereValidation: "Transition contrôlée sans assistance des pieds, anneaux immobiles à l'aplomb de leur fixation.",
        outils: [{ nom: 'Traction aux anneaux de gymnastique', videoUrl: 'https://youtu.be/P87xMGptjr4' }] },
      { id: 'skin-the-cat-german-hang', nom: 'Skin the cat — German hang (prise en supination)', videoUrl: 'https://youtu.be/SOWsMAIX2Tc',
        consigne: "Le skin the cat réalisé en prise en supination (paumes vers toi). Mêmes exigences : omoplates engagées en rétraction avant toute chose, rotation arrière et remontée contrôlées." },
      { id: 'traction-faux-grip', nom: 'Traction faux grip', videoUrl: '', note: 'Vidéo à venir.',
        consigne: "Chin up (prise en supination) en faux grip : le poignet passe au-dessus de l'anneau, qui repose dans le creux de la main, à la base de la paume, plutôt qu'au bout des doigts. C'est la prise du muscle up : la travailler en traction prépare directement la transition." },
      { id: 'l-sit-ring', nom: 'L-sit ring', videoUrl: 'https://youtu.be/2l1Nf2CgRwA',
        consigne: "En appui bras tendus sur les anneaux, épaules abaissées (loin des oreilles), anneaux tournés vers l'extérieur. Lève les jambes tendues à l'horizontale, hanches fléchies à 90°, et tiens la position. L'instabilité des anneaux ajoute une forte exigence de stabilité d'épaule au gainage et à la compression du L-sit au sol.",
        critereValidation: 'Tenue de 10 secondes.' },
    ],
  },
  {
    id: 'force-3',
    domaine: 'force',
    niveau: 3,
    titre: 'Force — niveau 3',
    resume: 'Muscle up, poussée/tirage unilatéraux avancés, toes to bar et session ring complète.',
    objectifPedagogique: "Comprendre le muscle up comme synthèse complète, et ce que la force unilatérale libère pour la suite du parcours.",
    image: '/mentorship/force-3.png',
    theorie: [
      {
        titre: "Le muscle up, sommet et synthèse",
        sousTitre: "Un test plutôt qu'un but",
        texte: "Le muscle up n'introduit aucune qualité nouvelle : il exige simplement que le tirage, la poussée et la stabilité scapulaire construits jusqu'ici fonctionnent ensemble, sans faille, dans une seule transition.\n\nC'est un excellent test de tout le travail accompli — pas un but en soi. S'il bloque, la réponse se trouve presque toujours dans l'une des qualités de base, pas dans le muscle up lui-même.",
        aRetenir: "Si le muscle up bloque, retourne aux qualités qui le composent.",
      },
      {
        titre: "Amplifier et injecter",
        sousTitre: "Les deux dernières étapes du Cycle d'apprentissage",
        texte: "Amplifier : la difficulté augmente non pas en ajoutant un mouvement nouveau, mais en complexifiant ce qui existe déjà — passer du bilatéral à l'unilatéral, ajouter une transition.\n\nInjecter : la force construite dans cette branche devient un simple « outil » au service d'objectifs plus larges — un handstand push-up en Figures, une brachiation en Locomotion. Le travail isolé d'une compétence n'a de sens que s'il finit par se recycler ailleurs.",
        aRetenir: "Une force isolée n'a de sens que si elle sert ensuite d'autres mouvements.",
      },
      {
        titre: "La force unilatérale",
        sousTitre: "Révéler et corriger les déséquilibres",
        texte: "Travailler un seul côté à la fois — push-up unilatéral, traction à un bras — révèle les déséquilibres gauche/droite que les mouvements bilatéraux masquent facilement : quand les deux bras travaillent ensemble, le côté fort compense discrètement le côté faible.\n\nCette force asymétrique se retrouve directement dans la Locomotion — en brachiation, où le poids passe d'un bras à l'autre au fil des transitions au sol, comme en suspension dans la pratique environnementale — et dans les Figures les plus exigeantes.",
        aRetenir: "En bilatéral, le côté fort compense le côté faible : l'unilatéral ne laisse rien passer.",
      },
      {
        titre: "Le Strength Project : de quatre appuis à un seul",
        sousTitre: "La progression ultime de la maîtrise du poids du corps",
        texte: "Le sommet de la maîtrise du poids du corps suit une progression précise : quatre appuis, puis trois, puis deux, puis un seul — au sol ou en suspension.\n\nChaque réduction d'appui oblige le corps à réajuster la répartition du poids et l'activation musculaire, renforçant au passage les muscles stabilisateurs et la coordination entre les muscles.\n\nLe travail unilatéral de ce niveau est exactement cette dernière marche : l'appui unique, où chaque muscle sollicité doit travailler en parfaite harmonie pour maintenir la position. Ce n'est pas qu'un exercice de force brute : c'est aussi un travail de stabilité articulaire et de conscience corporelle très fine.",
        aRetenir: "Chaque appui en moins exige plus de stabilité et de coordination, pas seulement plus de force.",
      },
      {
        titre: "Jouer sa peau : s'engager dans la durée",
        sousTitre: "Une compétence de force s'entretient",
        texte: "Une compétence de force se perd si elle n'est pas entretenue. C'est particulièrement vrai pour les mouvements avancés comme le muscle up ou la traction à un bras, qui demandent un volume d'entraînement régulier pour rester acquis.\n\nS'engager dans ce travail — ce que Nassim Nicholas Taleb appelle « jouer sa peau », c'est-à-dire s'impliquer pleinement dans ce que l'on entreprend en en acceptant les risques — suppose d'accepter cette exigence sur la durée, et pas seulement de viser la première réussite.",
        aRetenir: "La première réussite n'est qu'une étape : la maîtrise, c'est la capacité à la reproduire dans la durée.",
        source: "Nassim Nicholas Taleb, Jouer sa peau (Skin in the Game), 2017.",
      },
    ],
    qcm: [
      {
        id: 'force3-q1',
        question: "Si le muscle up bloque, où se trouve le plus souvent la solution ?",
        choix: ["Dans une qualité spécifique au muscle up, qui n'a pas encore été travaillée", "Dans l'une des qualités de base : tirage, poussée ou stabilité scapulaire", "Dans l'augmentation du nombre de tentatives de muscle up par séance"],
        bonneReponse: 1,
      },
      {
        id: 'force3-q2',
        question: "Pourquoi le travail unilatéral révèle-t-il ce que le bilatéral masque ?",
        choix: ["Parce qu'en bilatéral, le côté fort compense discrètement le côté faible", "Parce que le bilatéral ne sollicite pas la stabilité de l'épaule", "Parce que l'unilatéral transfère l'effort des bras vers les muscles du tronc"],
        bonneReponse: 0,
      },
      {
        id: 'force3-q3',
        question: "Dans le Strength Project, que demande surtout chaque appui retiré, en plus de la force ?",
        choix: ["Davantage de vitesse d'exécution pour compenser la perte d'appui", "Davantage d'amplitude dans les articulations qui portent le poids", "Davantage de stabilité et de coordination entre les muscles"],
        bonneReponse: 2,
      },
      {
        id: 'force3-q4',
        question: "À l'étape Injecter, que devient la force construite dans cette branche ?",
        choix: ["Une base à complexifier, en passant du bilatéral à l'unilatéral", "Un standard validé une fois pour toutes avant de passer à autre chose", "Un outil au service d'objectifs plus larges, en Figures ou en Locomotion"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'muscle-up', nom: 'Muscle up aux anneaux', videoUrl: 'https://youtu.be/nzRhNyAtVf0', theme: 'force',
        consigne: "Le muscle up aux anneaux enchaîne trois phases sans interruption. 1) Une chin up complète en faux grip, jusqu'au contact des anneaux sur le bas des pectoraux. 2) La transition : en gardant ce contact, fais passer le corps au-dessus des anneaux en ramenant la tête vers l'avant et en amenant les coudes à l'aplomb des mains ; les anneaux restent à l'aplomb de leur fixation, et le corps dessine la forme en S du mouvement. 3) Un dips aux anneaux, coudes toujours à l'aplomb des mains, jusqu'aux bras tendus.",
        critereValidation: '3 répétitions strictes (sans élan de jambes), transition fluide sans à-coup, 5 min de récupération entre chaque répétition.',
        outils: [{ nom: 'Muscle up excentrique', videoUrl: 'https://youtu.be/nzRhNyAtVf0' }, { nom: 'MU Horizontal', videoUrl: 'https://youtu.be/FpASYrW6dwA' }, { nom: 'Muscle up - ring transition', videoUrl: 'https://youtu.be/LGKT7v0HCp0' }] },
      { id: 'pu-unilat', nom: 'Unilatérale Push up', videoUrl: 'https://youtu.be/-zXIsHTl9AU', theme: 'force',
        consigne: "Push-up sur un bras, avec assistance aux anneaux : l'autre bras reste tendu, main en appui sur l'anneau d'assistance. Comme pour tous les push-up et dips, la position du coude est capitale : il reste toujours à l'aplomb de la main. Gainage maintenu du début à la fin.",
        critereValidation: '3 séries de 5 répétitions par bras, amplitude complète, coude à l\'aplomb de la main, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Deep archer push up', videoUrl: 'https://youtu.be/7wxcOHEmA4k' }, { nom: 'Rings push ups', videoUrl: 'https://youtu.be/VM9s-3m7bAQ' }] },
      { id: 'archer-chin-up', nom: 'Archer chin up unilatéral (assisté)', videoUrl: 'https://youtu.be/3fVu6hYk1Yc', theme: 'force',
        consigne: "Chin up sur un bras, dos arqué (archer). L'autre bras reste tendu, main sur l'anneau, en assistance. Prépare la charge asymétrique de la traction à un bras.",
        critereValidation: '3 séries de 3 répétitions par bras, bras d\'assistance qui reste tendu, 5 min de récupération entre chaque série.',
        outils: [{ nom: 'Typewriter chin up', videoUrl: 'https://youtu.be/jdmX7q0BReA' }, { nom: 'One arm chin up — progression 1', videoUrl: 'https://youtu.be/z5ciI56RhUY' }] },
      { id: 'toes-to-bar', nom: 'Toes to bar', videoUrl: 'https://youtu.be/_VPnwAtdWPw', theme: 'force',
        consigne: "En suspension bras tendus, amène les pieds jusqu'à la barre. Surtout pas de kick pour envoyer les jambes : la montée vient de la sangle abdominale, sans balancer le corps ni fléchir excessivement les coudes.",
        critereValidation: '3 séries de 5 répétitions, jambes tendues, sans kick ni élan, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Genou poitrine en suspension', videoUrl: '' }] },
    ],
    progressionBonus: [
      { id: 'pelican-curl', nom: 'Pelican curl', videoUrl: 'https://youtu.be/uVlNAUHdI-E',
        consigne: "Il s'agit de la version excentrique du pelican curl : on travaille la descente, lente et contrôlée. Suis les consignes de la vidéo." },
      { id: 'rings-session-1', nom: 'Rings session — Level 1', videoUrl: 'https://youtu.be/Sf_sn6jfvuc',
        consigne: "Suis l'enchaînement de la vidéo. Repères d'exécution : épaules engagées en permanence, coudes à l'aplomb des mains dans tous les appuis, anneaux stables, transitions contrôlées plutôt que rapides." },
      { id: 'rings-session-2', nom: 'Rings session — Level 2', videoUrl: 'https://youtu.be/-7E4fPzjNuw',
        consigne: "Suis l'enchaînement de la vidéo. Mêmes repères qu'au Level 1 : épaules engagées, coudes à l'aplomb des mains, anneaux stables, transitions contrôlées." },
      { id: 'rings-session-3', nom: 'Rings session — Level 3', videoUrl: 'https://youtu.be/Rpo3KH_IOOg',
        consigne: "Suis l'enchaînement de la vidéo. Mêmes repères : épaules engagées, coudes à l'aplomb des mains, anneaux stables, transitions contrôlées." },
      { id: 'ring-rotation', nom: 'Ring rotation', videoUrl: 'https://youtu.be/ZV6m93LlElE',
        consigne: "Suis l'enchaînement de la vidéo. Garde les épaules engagées et contrôle la rotation sans laisser les anneaux s'écarter." },
      { id: 'shoulder-stand', nom: 'Shoulder stand', videoUrl: 'https://youtu.be/4eXHJwbHSRs',
        consigne: "Suis l'enchaînement de la vidéo. Monte et redescends lentement, gainage maintenu, en contrôlant chaque phase plutôt qu'en prenant de l'élan." },
    ],
  },
];
const FLEXIBILITE: NoeudMentorship[] = [
  {
    id: 'flexibilite-1',
    domaine: 'flexibilite',
    niveau: 1,
    titre: 'Flexibilité — niveau 1',
    resume: 'Jefferson curl, squats de mobilité et straddle assis-debout.',
    objectifPedagogique: "Comprendre que l'amplitude construite ici doit rester fonctionnelle, pas seulement esthétique.",
    image: '/mentorship/flexibilite-1.png',
    theorie: [
      {
        titre: "La souplesse du bambou",
        sousTitre: "Plier sans rompre, puis revenir à sa forme",
        texte: "La flexibilité est souvent comparée à la nature d'un bambou : un corps capable d'absorber des contraintes importantes, puis de revenir à sa forme d'origine sans dommage. Elle ne sert pas seulement la performance athlétique : elle joue aussi un rôle essentiel dans la prévention des blessures et dans le bien-être général.\n\nDans cette branche, une règle prime sur toutes les autres : l'amplitude avant l'intensité. On cherche la régularité, pas la performance du jour. Forcer un étirement ne le fait pas progresser plus vite ; y revenir souvent, si.",
        aRetenir: "Amplitude avant intensité : en flexibilité, c'est la régularité qui fait progresser, pas la force.",
      },
      {
        titre: "Une souplesse qui sert le mouvement",
        sousTitre: "L'étirement n'est jamais un but en soi",
        texte: "Une souplesse développée sans intégration au mouvement reste un talent isolé, sans réelle utilité. Chaque position travaillée ici — Jefferson curl, straddle, squats de mobilité — doit à terme se retrouver disponible en mouvement, et pas seulement en position statique.\n\nC'est là que la Flexibilité nourrit les autres branches. La Locomotion a besoin de grandes amplitudes de hanche pour la quadrupédie et le travail au sol. Les Figures demandent une ouverture d'épaule que la force seule ne donne pas, pour le handstand comme pour le pont. Une pratique qui ne travaille que la force, sans la flexibilité complémentaire, finit toujours par se limiter elle-même.",
        aRetenir: "Une souplesse qui n'est jamais utilisée en mouvement reste inutile.",
      },
      {
        titre: "Flexibilité ou mobilité ?",
        sousTitre: "Deux mots souvent confondus, deux réalités différentes",
        texte: "La flexibilité désigne la capacité des muscles et des tissus conjonctifs à s'allonger. La mobilité concerne la capacité d'une articulation à bouger librement, sans douleur, dans toute son amplitude, et à être contrôlée dans cette amplitude.\n\nOn peut être flexible sans être mobile, ou l'inverse. Cette branche travaille donc les deux : les routines de mobilité articulaire construisent la mobilité, les étirements tenus construisent la flexibilité. Les squats de ce niveau, comme le bulgare ou le pigeon, ciblent spécifiquement l'articulation, et pas seulement le muscle.",
        aRetenir: "La flexibilité concerne le muscle, la mobilité concerne l'articulation : il faut travailler les deux.",
      },
      {
        titre: "Fragmenter une amplitude",
        sousTitre: "Articulation par articulation, chaîne par chaîne",
        texte: "Comme en Force, ce niveau applique la logique du Fragmenter : plutôt que de chercher une souplesse générale et vague, chaque exercice isole une articulation ou une chaîne précise. La colonne avec le Jefferson curl, la hanche en rotation externe avec le pigeon squat, la cheville avec le squat bulgare.\n\nCette précision permet d'identifier clairement où se trouve la vraie limite du corps, plutôt que de la deviner.",
        aRetenir: "Isoler chaque articulation permet de trouver ta vraie limite, au lieu de la deviner.",
      },
      {
        titre: "Ce qui se passe vraiment quand on s'étire",
        sousTitre: "Le muscle s'allonge peu : c'est surtout la tolérance qui progresse",
        texte: "On imagine souvent qu'un étirement « allonge » le muscle comme un élastique qu'on tire. La réalité est plus subtile : à court et moyen terme, l'essentiel des gains d'amplitude vient d'une meilleure tolérance à l'étirement. Le système nerveux accepte d'aller plus loin avant de déclencher la sensation de tension qui freine le mouvement.\n\nCela a deux conséquences pratiques. D'abord, la régularité compte plus que la violence de l'étirement : c'est l'exposition répétée qui rééduque la sensation. Ensuite, un gain d'amplitude obtenu passivement doit être « apprivoisé » activement pour devenir utilisable : c'est tout l'enjeu du stretch actif, travaillé au niveau suivant.\n\nOn distingue aussi l'étirement statique, tenu, de l'étirement dynamique, en mouvement contrôlé. Le premier construit l'amplitude, le second la rend disponible en action : c'est pourquoi cette branche combine les deux dès le départ.",
        aRetenir: "S'étirer, c'est d'abord rééduquer une sensation : l'exposition régulière compte plus que l'intensité.",
        source: "Weppler et Magnusson, « Increasing muscle extensibility: a matter of increasing length or modifying sensation? », Physical Therapy, 2010.",
      },
      {
        titre: "Choisir ta priorité",
        sousTitre: "Ta séance s'adapte à tes objectifs",
        texte: "La méthode suit deux axes : la Force, qui sert les Figures, et la Mobilité (Flexibilité), qui sert la Locomotion. La Connexion se travaille en fin de séance, une quinzaine de minutes, puis vient la récupération.\n\nPar défaut, on valide la qualité de base avant la branche qu'elle sert, en alternant les deux axes d'une séance à l'autre. Mais si tu as déjà le niveau en Force ou en Mobilité, ou si ton objectif est la Locomotion ou les Figures, choisis-la comme priorité : ce sera ton essentiel, pas un bonus.\n\nChaque jour, la page te demande ta priorité : on continue, ou plutôt autre chose ? Une même priorité travaillée environ trois fois par semaine progresse.",
        aRetenir: "Ta priorité du jour est ton essentiel : choisis-la selon ton niveau et tes objectifs.",
      },
    ],
    qcm: [
      {
        id: 'flexibilite1-q1',
        question: "Quelle distinction la théorie fait-elle entre flexibilité et mobilité ?",
        choix: ["Ce sont deux noms pour la même qualité, l'un plus technique que l'autre", "La flexibilité concerne l'allongement des tissus, la mobilité le contrôle d'une articulation", "La flexibilité se gagne par les étirements, la mobilité uniquement par le renforcement"],
        bonneReponse: 1,
      },
      {
        id: 'flexibilite1-q2',
        question: "À court et moyen terme, d'où viennent surtout les gains d'amplitude ?",
        choix: ["D'une meilleure tolérance du système nerveux à l'étirement", "D'un allongement physique des fibres musculaires", "D'un assouplissement progressif des ligaments de l'articulation"],
        bonneReponse: 0,
      },
      {
        id: 'flexibilite1-q3',
        question: "Pourquoi chaque exercice de ce niveau isole-t-il une articulation ou une chaîne précise ?",
        choix: ["Pour pouvoir étirer chaque zone plus intensément", "Pour éviter de fatiguer plusieurs zones dans la même séance", "Pour trouver où se situe la vraie limite du corps, au lieu de la deviner"],
        bonneReponse: 2,
      },
      {
        id: 'flexibilite1-q4',
        question: "Pourquoi combiner étirements statiques et dynamiques dès le départ ?",
        choix: ["Le statique prépare à l'effort, le dynamique sert au retour au calme", "Le statique construit l'amplitude, le dynamique la rend disponible en action", "Le statique travaille les muscles, le dynamique les tendons"],
        bonneReponse: 1,
      },
      {
        id: 'flexibilite1-q5',
        question: "Quelle branche la Mobilité (Flexibilité) sert-elle dans la méthode ?",
        choix: ["La Connexion", "Les Figures", "La Locomotion"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'jefferson-curl', nom: 'Jefferson curl', videoUrl: 'https://youtu.be/DpqNwfWy0dA', theme: 'mobilite',
        consigne: "Debout sur un support surélevé, avec une charge entre 5 et 20 kg selon ton poids de corps et ton ressenti, enroule la colonne vertèbre par vertèbre vers le bas, genoux tendus, puis déroule dans l'autre sens. Rythme d'exécution lent pour garder le contrôle, et marque un temps d'au moins 5 secondes en bas du mouvement.",
        critereValidation: '3 séries de 8 répétitions lentes et contrôlées, au moins 5 secondes en bas, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Good morning unilatéral', videoUrl: 'https://youtu.be/1gJbxRFwS80' }, { nom: 'Mobilité de la colonne vertébrale', videoUrl: 'https://youtu.be/MYl0f4i7Bm0' }, { nom: 'Mobilité de la colonne vertébrale 2 — dissociation et rotation', videoUrl: 'https://youtu.be/fS08l4SM85Q' }] },
      { id: 'squat-bulgare-progression', nom: 'Squat bulgare — progression', videoUrl: 'https://youtu.be/rNh_ohNQBCc', theme: 'mobilite',
        consigne: "Squat sur une jambe, sans support : au départ, tiens le pied libre, genou vers le bas, à l'aplomb des hanches. Le genou de la jambe de travail fléchit en même temps que la hanche ; le genou libre est tiré vers l'arrière pour conserver la ligne tronc/cuisse libre. Le talon du pied au sol ne décolle jamais pendant le squat. Ne pas enrouler la colonne vertébrale, et garde toujours la main libre vers l'avant, avec ou sans bâton, pour faire contrepoids. Pour progresser : assiste-toi avec un bâton, et touche avec le genou libre un support de plus en plus bas.",
        critereValidation: '3 séries de 8 répétitions par jambe, talon au sol du début à la fin, colonne non enroulée, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Split squat', videoUrl: 'https://youtu.be/mpl-BVTUCn4' }, { nom: 'Flexion active de cheville', videoUrl: 'https://youtu.be/Q6CHGnGFJRM' }, { nom: 'Front squat', videoUrl: 'https://youtu.be/A-XHzbJnP7E' }] },
      { id: 'straddle-assis-debout-progression', nom: 'Straddle assis-debout — progression', videoUrl: 'https://youtu.be/ncKMvHELMiA', theme: 'mobilite',
        consigne: "On commence debout, jambes écartées en straddle : descends jusqu'à t'asseoir, puis remonte debout, sans refermer les jambes ni plier les genoux. Pour progresser, descends sur un support de plus en plus bas.",
        critereValidation: '3 séries de 8 répétitions, jambes tendues et écartées tout du long, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Straddle fermeture', videoUrl: 'https://youtu.be/7zLuNIW3qm0' }, { nom: 'Jefferson curl', videoUrl: 'https://youtu.be/DpqNwfWy0dA' }, { nom: 'Jefferson curl straddle', videoUrl: 'https://youtu.be/exMdSnDCUyU' }, { nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' }] },
    ],
    progressionBonus: [
      { id: 'pigeon-squat', nom: 'Pigeon squat', videoUrl: 'https://youtu.be/U3HpCKZ5yDc',
        consigne: "C'est un travail actif. Pars pied avant à plat, genou à son aplomb, puis exécute la rotation externe de hanche en amplitude maximale, et remonte. Angle de 90° au genou avant, buste toujours vertical sans pencher à gauche, à droite ni vers l'avant. Le genou arrière reste tendu et ne touche pas le sol.",
        critereValidation: '3 séries de 8 répétitions par côté, buste vertical, genou arrière qui ne touche pas le sol, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' }, { nom: 'Straddle fermeture', videoUrl: 'https://youtu.be/7zLuNIW3qm0' }, { nom: 'Routine stretch actif 1 — full', videoUrl: 'https://youtu.be/0XyyLXF1tAo' }] },
      { id: 'papillon-avec-charge', nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' },
    ],
  },
  {
    id: 'flexibilite-2',
    domaine: 'flexibilite',
    niveau: 2,
    titre: 'Flexibilité — niveau 2',
    resume: 'Routine active complète, Jefferson curl straddle et squats chargés.',
    objectifPedagogique: "Comprendre la différence entre stretch passif et stretch actif, et pourquoi la charge accélère la progression.",
    image: '/mentorship/flexibilite-2.png',
    theorie: [
      {
        titre: "Stretch actif : engager plutôt que relâcher",
        sousTitre: "Une amplitude que tu sais aussi contrôler",
        texte: "Un stretch tenu passivement, en laissant le poids du corps s'enfoncer dans la position, construit de l'amplitude, mais une amplitude fragile, difficile à utiliser en mouvement.\n\nLe stretch actif consiste à engager les muscles autour de l'articulation pendant qu'elle est étirée. Il entraîne le système nerveux à tolérer et à contrôler cette amplitude, pas seulement le tissu à s'allonger.\n\nC'est ce qui explique qu'une personne capable de toucher le sol en grand écart passif soit parfois incapable de lever la jambe aussi haut activement : la souplesse existe, mais le contrôle moteur pour l'utiliser n'a jamais été construit.",
        aRetenir: "La souplesse passive te dit jusqu'où tu peux aller ; la souplesse active, jusqu'où tu peux t'en servir.",
      },
      {
        titre: "Trois flexibilités, trois usages",
        sousTitre: "Active, passive et balistique",
        texte: "La flexibilité active est celle que tu contrôles par ta propre force musculaire. La flexibilité passive est celle que tu atteins avec l'aide d'un appui, de la gravité ou d'une charge.\n\nLa flexibilité balistique utilise des mouvements rythmiques et rebondissants pour repousser l'amplitude à chaque élan. Elle renforce la résilience des muscles et des tendons face aux forces soudaines, mais demande davantage de précaution : des à-coups mal maîtrisés peuvent blesser.\n\nLa flexibilité passive a aussi une autre fonction : tenue calmement, avec une respiration lente, elle favorise le relâchement et la récupération. Elle est un outil de gestion du stress autant qu'un moyen de gagner en amplitude.",
        aRetenir: "Active pour contrôler, passive pour gagner et récupérer, balistique pour préparer aux forces soudaines.",
      },
      {
        titre: "La charge comme accélérateur",
        sousTitre: "Se renforcer dans l'amplitude, c'est aussi s'assouplir",
        texte: "Ajouter une charge — squat chargé, papillon avec charge — intensifie l'étirement en fin d'amplitude, là où le poids du corps seul ne suffit plus. Surtout, la charge oblige les muscles à travailler dans des positions étirées, ce qui les renforce précisément là où ils sont habituellement les plus faibles.\n\nLa recherche confirme cette approche : la musculation menée sur toute l'amplitude du mouvement améliore l'amplitude articulaire aussi efficacement que l'étirement classique. Force et souplesse ne s'opposent donc pas : bien pratiquées, elles se renforcent mutuellement.\n\nCette charge sert directement la progression du squat unilatéral, et prépare les positions chargées qu'on retrouve en Figures, comme le pont haut.",
        aRetenir: "Force et souplesse ne s'opposent pas : se renforcer en grande amplitude assouplit aussi.",
        source: "Afonso et al., « Strength Training versus Stretching for Improving Range of Motion: A Systematic Review and Meta-Analysis », Healthcare, 2021.",
      },
      {
        titre: "Assembler : faire collaborer les articulations",
        sousTitre: "Des fragments qui deviennent une phrase",
        texte: "Ce niveau applique l'étape Assembler du Cycle d'apprentissage : les qualités travaillées isolément au niveau 1 — la flexion de cheville, la rotation externe de hanche, le contrôle de la colonne — sont désormais sollicitées ensemble, dans un même mouvement.\n\nLe horse squat combine l'ouverture de hanche et le contrôle du dos ; le dragon squat y ajoute l'appui sur une seule jambe et la flexion de cheville ; le sissy squat demande de descendre en grande flexion de genou tout en gardant le contrôle du tronc.\n\nL'attention se déplace de l'amplitude brute de chaque articulation vers leur coordination — exactement comme des notes isolées qui deviennent une phrase musicale.",
        aRetenir: "Au niveau 2, on ne travaille plus une articulation à la fois : on les fait collaborer.",
      },
    ],
    qcm: [
      {
        id: 'flexibilite2-q1',
        question: "Une personne fait le grand écart au sol mais ne lève pas la jambe aussi haut activement. Que lui manque-t-il ?",
        choix: ["Le contrôle moteur pour utiliser l'amplitude qu'elle possède déjà", "De la souplesse supplémentaire à l'arrière de la cuisse", "Un échauffement plus long avant d'essayer"],
        bonneReponse: 0,
      },
      {
        id: 'flexibilite2-q2',
        question: "Tenue calmement avec une respiration lente, la flexibilité passive a une autre fonction que le gain d'amplitude. Laquelle ?",
        choix: ["Préparer les muscles et les tendons aux forces soudaines", "Renforcer le muscle dans sa position étirée", "Favoriser le relâchement et la récupération"],
        bonneReponse: 2,
      },
      {
        id: 'flexibilite2-q3',
        question: "Que montre la recherche sur la musculation menée sur toute l'amplitude du mouvement ?",
        choix: ["Elle réduit l'amplitude si elle n'est pas suivie d'étirements", "Elle améliore l'amplitude articulaire aussi bien que l'étirement classique", "Elle n'améliore l'amplitude que chez les débutants"],
        bonneReponse: 1,
      },
      {
        id: 'flexibilite2-q4',
        question: "Qu'est-ce qui change, au niveau 2, dans la façon de travailler l'amplitude ?",
        choix: ["On cherche la profondeur maximale de chaque articulation, travaillée isolément", "On remplace l'étirement actif par l'étirement passif, qui va plus loin", "On fait collaborer plusieurs articulations dans un même mouvement"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'horse-squat', nom: 'Horse squat', videoUrl: 'https://youtu.be/sxyP-W2ql2g', theme: 'mobilite',
        consigne: "Squat large, pieds tournés vers l'extérieur, descends en gardant le dos droit et les genoux dans l'axe des pieds. Ouvre la hanche en rotation externe, base de tous les squats unilatéraux qui suivent.",
        critereValidation: '3 séries de 10 répétitions, amplitude complète avec le bassin légèrement en dessous du niveau des genoux, genoux qui ne rentrent pas vers l\'intérieur, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Squat cosaque ouvert', videoUrl: 'https://youtu.be/rwQvten_dg0' }, { nom: 'Straddle swing', videoUrl: 'https://youtu.be/35ov0kOlB78' }] },
      { id: 'dragon-squat-unilateral', nom: 'Dragon squat unilatéral', videoUrl: 'https://youtu.be/-HPktyi536s', theme: 'mobilite',
        consigne: "Squat sur une jambe, l'autre tendue sur le côté (position dragon). La cheville de la jambe porteuse doit fléchir librement — c'est souvent elle, plus que la force du quadriceps, qui limite la descente.",
        critereValidation: '3 séries de 5 répétitions par jambe, talon qui reste au sol, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Pigeon squat', videoUrl: 'https://youtu.be/U3HpCKZ5yDc' }, { nom: 'Flexion active de cheville', videoUrl: 'https://youtu.be/Q6CHGnGFJRM' }] },
      { id: 'sissy-squat-progression', nom: 'Sissy squat — progression', videoUrl: 'https://youtu.be/nW1k0BdzyqA', theme: 'mobilite',
        consigne: "Talons décollés, descends en poussant les genoux vers l'avant pendant que le buste part en arrière : genoux, hanches et épaules restent alignés sur une même ligne, sans casser au niveau des hanches. Grande flexion de genou et étirement de toute la chaîne antérieure de la cuisse. Utilise un appui pour t'assister au début, puis réduis-le.",
        critereValidation: '3 séries de 5 répétitions, ligne genoux-hanches-épaules conservée, 3 min de récupération entre chaque série.' },
    ],
    progressionBonus: [
      { id: 'straddle-swing', nom: 'Straddle swing', videoUrl: 'https://youtu.be/35ov0kOlB78' },
    ],
  },
  {
    id: 'flexibilite-3',
    domaine: 'flexibilite',
    niveau: 3,
    titre: 'Flexibilité — niveau 3',
    resume: 'Diagonal stretch, pancake chargé et squats avancés.',
    objectifPedagogique: "Comprendre pourquoi la mobilité de cheville conditionne les squats unilatéraux plus que la force des quadriceps.",
    image: '/mentorship/flexibilite-3.png',
    theorie: [
      {
        titre: "La cheville, facteur limitant caché",
        sousTitre: "Quand ce n'est pas la force qui manque",
        texte: "Une cheville peu mobile limite tous les squats unilatéraux — bulgare, dragon, sissy — même avec de très bons quadriceps. Pour descendre, le genou doit pouvoir avancer au-dessus du pied ; si la cheville bloque, le corps compense en levant le talon, en rentrant le genou vers l'intérieur ou en penchant le buste. La technique casse bien avant que la force ne manque.\n\nC'est pourquoi les outils de ce niveau insistent autant sur la flexion de cheville et l'étirement des mollets : ils débloquent souvent plus de progrès qu'un renforcement supplémentaire.",
        aRetenir: "Si ton squat unilatéral bloque, regarde ta cheville avant d'accuser tes cuisses.",
      },
      {
        titre: "Travailler ses points faibles",
        sousTitre: "C'est le maillon le plus faible qui fixe la limite",
        texte: "Il est tentant de s'entraîner sur ce qu'on réussit déjà, parce que c'est gratifiant. Mais en flexibilité plus qu'ailleurs, c'est le maillon le plus faible qui détermine ce que le corps peut réellement faire : une cheville raide limite un squat malgré d'excellents quadriceps, une hanche fermée limite l'amplitude de jambe malgré un dos très souple.\n\nIdentifier honnêtement sa propre limite, sans la contourner, est ce qui distingue une progression solide d'une progression illusoire.",
        aRetenir: "Contourner une limite, c'est la garder : la progression passe par le maillon faible.",
      },
      {
        titre: "Chaîne antérieure et chaîne postérieure",
        sousTitre: "Une paire indissociable",
        texte: "Pour le bas du corps, la chaîne antérieure (quadriceps, fléchisseurs de hanche) et la chaîne postérieure (ischio-jambiers, fessiers) sont complémentaires, tout comme la rotation interne et la rotation externe de la hanche.\n\nNégliger l'une au profit de l'autre crée exactement le même déséquilibre que celui décrit en Force entre le tirage et la poussée. C'est pourquoi les squats de ce niveau, qui sollicitent l'avant, trouvent leur contrepoids dans le good morning unilatéral, proposé en quête secondaire, qui travaille l'arrière : la logique d'équilibre traverse toutes les branches.",
        aRetenir: "Avant et arrière, rotation interne et externe : chaque qualité a son contrepoids.",
      },
      {
        titre: "Amplifier et injecter",
        sousTitre: "Une souplesse qui devient un outil",
        texte: "Ce dernier niveau amplifie la complexité — étirement en diagonale, passage du grand écart facial au straddle, enchaînement des quatre squats — puis injecte cette souplesse comme un outil au service d'autres apprentissages.\n\nLe passage du grand écart au straddle sert le travail au sol en Locomotion ; l'ouverture de hanche sert les figures les plus exigeantes. La flexibilité cesse ici d'être un objectif en soi pour devenir une ressource disponible partout ailleurs.",
        aRetenir: "Au sommet de la branche, la souplesse n'est plus un objectif : c'est une ressource.",
      },
    ],
    qcm: [
      {
        id: 'flexibilite3-q1',
        question: "Au squat unilatéral, le talon se lève et le genou rentre vers l'intérieur. Quelle est la cause la plus probable ?",
        choix: ["Des quadriceps trop faibles pour contrôler la descente", "Un manque de mobilité de la cheville", "Un manque de souplesse des ischio-jambiers"],
        bonneReponse: 1,
      },
      {
        id: 'flexibilite3-q2',
        question: "Pourquoi, en flexibilité plus qu'ailleurs, faut-il travailler en priorité son maillon faible ?",
        choix: ["Parce que c'est lui qui détermine ce que le corps peut réellement faire", "Parce que les zones déjà souples ne progressent plus, ce qui rend leur travail inutile", "Parce que travailler ses points forts fatigue davantage le système nerveux"],
        bonneReponse: 0,
      },
      {
        id: 'flexibilite3-q3',
        question: "Que sollicite principalement le good morning unilatéral de ce niveau ?",
        choix: ["La chaîne antérieure (quadriceps, fléchisseurs de hanche), dans la continuité des squats", "La rotation externe de hanche, en contrepoids du pigeon squat", "La chaîne postérieure (ischio-jambiers, fessiers), en contrepoids des squats"],
        bonneReponse: 2,
      },
      {
        id: 'flexibilite3-q4',
        question: "Au sommet de la branche, que devient la flexibilité ?",
        choix: ["Un entretien minimal, l'amplitude acquise se conservant d'elle-même", "Une ressource au service d'autres apprentissages, comme le travail au sol", "Un objectif de performance à mesurer : grand écart, pancake au sol"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'diagonal-stretch', nom: 'Diagonal stretch (queen stretch)', videoUrl: 'https://youtu.be/2yqAw7LeRlk', theme: 'mobilite',
        consigne: "Étirement actif du psoas et du quadriceps de la jambe arrière, aussi appelé queen stretch. Bassin en rétroversion et fessier de la jambe arrière contracté pendant toute la tenue : c'est cette contraction qui étire activement l'avant de la hanche, plutôt que de laisser le poids du corps s'enfoncer dans la position. Pas de cambrure du bas du dos pour gagner de l'amplitude.",
        critereValidation: '3 tenues de 20 secondes par côté, bassin en rétroversion, pas de cambrure lombaire, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Jefferson curl', videoUrl: 'https://youtu.be/DpqNwfWy0dA' }] },
      { id: 'big-4-squats', nom: 'Big 4 squats', videoUrl: 'https://youtu.be/ediycvN5YdA', theme: 'mobilite',
        consigne: "Sur une même jambe, enchaîne tous les squats unilatéraux de la branche : pistol, bulgare, dragon et yogi squat. C'est l'aboutissement de la famille des squats : la mobilité de cheville, souvent le vrai facteur limitant, conditionne la réussite plus que la force des quadriceps. Le talon du pied d'appui reste au sol et la colonne ne s'enroule pas.",
        critereValidation: 'Les 4 squats enchaînés sur une jambe, 3 répétitions chacun, puis l\'autre jambe, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Flexion active de cheville', videoUrl: 'https://youtu.be/Q6CHGnGFJRM' }, { nom: 'Stretch mollets', videoUrl: 'https://youtu.be/xM9sP2J1d6E' }] },
      { id: 'front-splits-to-straddle', nom: 'Front splits to straddle', videoUrl: 'https://youtu.be/wjFaZOS4SkI', theme: 'mobilite',
        consigne: "Exercice réalisé en actif : seuls les pieds sont en contact avec le sol, ni les mains ni le bassin ne s'y posent. Depuis la position de grand écart facial, fais pivoter le bassin pour passer en straddle (grand écart latéral), puis reviens, jambes tendues et dos long. L'idéal : ne pas remonter le bassin pendant les transitions, qui restent à la même hauteur du début à la fin.",
        critereValidation: '3 séries de 3 passages de chaque côté, uniquement en appui sur les pieds, jambes tendues, bassin qui ne remonte pas pendant les transitions, 3 min de récupération entre chaque série.' },
    ],
    progressionBonus: [
      { id: 'pancake-loaded', nom: 'Pancake loaded', videoUrl: 'https://youtu.be/-0JIuM_S6zg',
        consigne: "Pancake (buste vers l'avant jambes tendues écartées) avec une charge additionnelle sur le dos pour intensifier l'étirement. Niveau avancé de la famille straddle, juste avant l'objectif final de la branche.",
        critereValidation: '3 tenues de 30 secondes, buste qui reste plat et actif (pas juste posé par la charge).',
        outils: [{ nom: 'Papillon avec charge', videoUrl: 'https://youtu.be/baLUesFruG0' }] },
      { id: 'good-morning-unilateral', nom: 'Good morning unilatéral', videoUrl: 'https://youtu.be/1gJbxRFwS80',
        consigne: "Sur une jambe, buste qui bascule vers l'avant en gardant le dos plat, l'autre jambe qui se lève en extension à l'arrière (chaîne postérieure en unilatéral). Complémentaire de la chaîne antérieure travaillée par les squats de la branche.",
        critereValidation: '3 séries de 6 répétitions par jambe, dos plat du début à la fin, pas de rotation du bassin.',
        outils: [{ nom: 'Good morning unilatéral — flexion de cheville', videoUrl: 'https://youtu.be/Vf_zMK1oov8' }] },
    ],
  },
];
const LOCOMOTION: NoeudMentorship[] = [
  {
    id: 'locomotion-1',
    domaine: 'locomotion',
    niveau: 1,
    titre: 'Locomotion — niveau 1',
    resume: 'Bases de la quadrupédie, de la bipédie et du travail au sol.',
    objectifPedagogique: "Comprendre les caractéristiques propres à la Locomotion : intention, maîtrise et contrôle plutôt que simple exécution.",
    image: '/mentorship/locomotion-1.png',
    theorie: [
      {
        titre: "La pratique identitaire du Mouvement",
        sousTitre: "Ni danse, ni gymnastique : un langage à part entière",
        texte: "La Locomotion est LA pratique identitaire du Mouvement. On pourrait la définir comme l'art de se mouvoir dans l'espace en utilisant ses compétences et ses qualités physiques de manière variée et complexe.\n\nOn te dira souvent que « c'est juste de la danse ». Propose de la locomotion à un danseur, et il comprendra la différence : lenteur et temps sous tension musculaire, complexité du vocabulaire, exigence de force et de flexibilité active. Même si les vocabulaires se ressemblent, on ne parle pas tout à fait le même langage.\n\nLa Locomotion est à la fois un outil de développement physique et l'expression de toutes tes qualités : une véritable plateforme, sur laquelle se retrouve tout ce que tu construis ailleurs.",
        aRetenir: "La Locomotion est à la fois un outil qui te construit et une plateforme qui exprime tout ce que tu as construit.",
      },
      {
        titre: "Intention, maîtrise, contrôle",
        sousTitre: "Maîtriser un déplacement, pas seulement l'exécuter",
        texte: "Chaque déplacement est dirigé par une intention claire, qui engage tout le corps et oriente chaque appui. L'objectif n'est pas d'exécuter un mouvement, mais de le maîtriser pleinement : cela demande un dosage fin de la tension musculaire, de l'équilibre et de la respiration.\n\nRalentir la cadence permet de ressentir et d'affiner les détails du geste. Le corps reste actif en permanence, même dans les transitions les plus lentes : aucune zone n'est laissée au repos.",
        aRetenir: "Plus tu ralentis, plus tu ressens : la lenteur est un outil de précision.",
      },
      {
        titre: "Six univers, une progression",
        sousTitre: "Du contact complet avec le sol jusqu'aux jeux en hauteur",
        texte: "La Locomotion s'explore à travers six univers : le floor work, la bipédie, la quadrupédie, la brachiation, la reptation et la pratique environnementale. Ils s'organisent selon une logique d'éloignement du sol, du contact complet du floor work jusqu'aux appuis sur les mains et aux jeux en hauteur.\n\nChaque univers sollicite le corps différemment et développe une expérience motrice distincte : c'est pourquoi cette branche les explore tous, plutôt que de se spécialiser dans un seul registre.\n\nIls se travaillent aussi dans un ordre logique : chacun prépare le suivant. La quadrupédie, par exemple, développe la coordination des bras et des jambes ensemble, indispensable avant d'aborder la brachiation. Sauter les étapes fonctionne rarement : la dette de coordination se paie tôt ou tard.",
        aRetenir: "Chaque univers prépare le suivant : sauter une étape, c'est accumuler une dette de coordination.",
      },
      {
        titre: "Le floor work : la danse avec la gravité",
        sousTitre: "Le sol comme partenaire, pas comme obstacle",
        texte: "Le floor work, ou travail au sol, est une forme fondamentale de locomotion. À la manière d'un enfant, il implique des mouvements où le corps reste en contact constant avec le sol, ce qui demande une mobilité générale, particulièrement de la colonne, des pieds, des chevilles, des hanches et des épaules.\n\nLa pression du sol sur les articulations peut être inconfortable au début. Mais elle offre en contrepartie un véritable massage musculaire, et favorise le décollement des adhérences entre les tissus.\n\nLe sol est un allié avec lequel on apprend : il guide par de nombreux retours sensoriels — équilibre instable, glissements, résistance à la pression. Plutôt que de s'imposer à lui, on cherche une qualité d'échange avec ce qu'il transmet. Les freins les plus courants sont d'ailleurs souvent mentaux — le regard des autres, le refus du contact avec le sol — avant d'être physiques : il est plus simple de préparer le corps que de déconstruire ces réticences, d'où l'intérêt d'y aller progressivement.",
        aRetenir: "L'inconfort du sol au début est normal : il masse, décolle les tissus et affine la conscience du corps.",
      },
      {
        titre: "La bipédie : le socle du Mouvement",
        sousTitre: "Des squats qui ouvrent le chemin vers le sol",
        texte: "Adultes, nous sommes naturellement des bipèdes. La bipédie, centrée sur des mouvements comme les squats, a l'énorme avantage d'être accessible à tous, et fondamentale pour développer de solides compétences physiques.\n\nPour en tirer tous les bienfaits, elle se pratique de préférence pieds nus. Elle renforce et mobilise les membres inférieurs et les muscles qui redressent la colonne, tout en travaillant l'équilibre, la perception du corps dans l'espace et la coordination.\n\nLes squats ne sont pas seulement un exercice : ils sont un chemin, une transition entre la station debout et toutes les formes de locomotion plus proches du sol.",
        aRetenir: "Le squat est une porte : il relie la station debout à tous les univers au sol.",
      },
      {
        titre: "La quadrupédie : le retour aux origines",
        sousTitre: "Coordonner quatre membres, et entraîner son cerveau",
        texte: "La quadrupédie consiste à se déplacer à quatre appuis, pieds et mains alternativement au sol. Elle rappelle le déplacement à quatre pattes de l'enfant, et exige une coordination entre les deux hémisphères du cerveau ainsi qu'une bonne latéralisation.\n\nBien exécutée, elle renforce le corps dans son ensemble, en sollicitant particulièrement la protraction des omoplates, les épaules, les quadriceps et les muscles qui fléchissent la colonne.\n\nSes bienfaits dépassent le corps. Une étude a montré qu'un programme de quatre semaines de déplacements quadrupèdes progressifs améliorait la flexibilité cognitive — la capacité à changer de stratégie quand les règles changent — ainsi que la perception de la position de l'épaule. Apprendre à coordonner quatre membres de façon nouvelle entraîne aussi le cerveau.\n\nComme toute pratique, elle a son revers : en développant l'avant du corps, elle favorise l'enroulement de la colonne. Elle doit donc être complétée par un travail d'inversion, de tirage et d'ouverture.",
        aRetenir: "Coordonner quatre membres de façon nouvelle entraîne aussi ta flexibilité mentale.",
        source: "Matthews et al., « Quadrupedal movement training improves markers of cognition and joint repositioning », Human Movement Science, 2016.",
      },
      {
        titre: "Le Cycle d'apprentissage, pensé pour la Locomotion",
        sousTitre: "Vocabulaire, liens, jeu, puis réinjection",
        texte: "Le Cycle d'apprentissage concerne toutes les branches, mais c'est en Locomotion qu'il prend tout son sens, car c'est l'exemple même sur lequel il a été pensé.\n\nOn se constitue d'abord un vocabulaire de mouvements isolés (Fragmenter). On étudie ensuite comment créer des liens entre eux, du plus simple au plus complexe (Assembler). On utilise ces compétences dans des jeux créatifs et d'expression (Amplifier), avant de réinjecter le tout dans un apprentissage plus vaste (Injecter).\n\nToute cette branche est construite sur cette logique : ce premier niveau pose le vocabulaire.",
        aRetenir: "Ce niveau pose ton vocabulaire : les niveaux suivants t'apprendront à l'assembler et à jouer avec.",
        image: "/mentorship/theorie/cycle-apprentissage.png",
        legende: "Les quatre étapes du Cycle d'apprentissage : des fragments brisés, qui s'assemblent comme des pièces de puzzle, puis s'amplifient, avant de se réinjecter dans un nouveau réseau de connexions.",
      },
      {
        titre: "Ce que la Locomotion doit aux autres branches",
        sousTitre: "Une pratique qui intègre plutôt qu'elle n'isole",
        texte: "Tout ce qui est développé ailleurs se retrouve ici. La force de la branche Force soutient chaque répulsion au sol ; la souplesse de la branche Flexibilité permet les amplitudes de hanche nécessaires à la quadrupédie ; la précision de la Connexion se lit dans la qualité de chaque transition.\n\nLa Locomotion ne construit pas des qualités isolées : elle les exprime dans un mouvement global et intentionnel.",
        aRetenir: "Un blocage en Locomotion se résout souvent ailleurs : en Force, en Flexibilité ou en Connexion.",
      },
      {
        titre: "Choisir ta priorité",
        sousTitre: "Ta séance s'adapte à tes objectifs",
        texte: "La méthode suit deux axes : la Force, qui sert les Figures, et la Mobilité (Flexibilité), qui sert la Locomotion. La Connexion se travaille en fin de séance, une quinzaine de minutes, puis vient la récupération.\n\nPar défaut, on valide la qualité de base avant la branche qu'elle sert, en alternant les deux axes d'une séance à l'autre. Mais si tu as déjà le niveau en Force ou en Mobilité, ou si ton objectif est la Locomotion ou les Figures, choisis-la comme priorité : ce sera ton essentiel, pas un bonus.\n\nChaque jour, la page te demande ta priorité : on continue, ou plutôt autre chose ? Une même priorité travaillée environ trois fois par semaine progresse.",
        aRetenir: "Ta priorité du jour est ton essentiel : choisis-la selon ton niveau et tes objectifs.",
      },
    ],
    qcm: [
      {
        id: 'locomotion1-q1',
        question: "Qu'est-ce qui distingue la Locomotion de la danse, selon la théorie ?",
        choix: ["L'absence de musique et de chorégraphie imposée", "La recherche d'efficacité du geste plutôt que d'esthétique", "La lenteur, le temps sous tension et l'exigence de force et de flexibilité active"],
        bonneReponse: 2,
      },
      {
        id: 'locomotion1-q2',
        question: "Selon quelle logique s'organisent les six univers de la Locomotion ?",
        choix: ["Un éloignement progressif du sol, du contact complet jusqu'aux jeux en hauteur", "Une difficulté croissante, identique pour tous les profils", "Une vitesse d'exécution croissante, du plus lent au plus dynamique"],
        bonneReponse: 0,
      },
      {
        id: 'locomotion1-q3',
        question: "Qu'a montré l'étude sur quatre semaines de déplacements quadrupèdes progressifs ?",
        choix: ["Une amélioration de la mobilité de hanche comparable à celle des étirements", "Une amélioration de la flexibilité cognitive et de la perception de la position de l'épaule", "Une réduction des douleurs lombaires chez les pratiquants sédentaires"],
        bonneReponse: 1,
      },
      {
        id: 'locomotion1-q4',
        question: "Quels sont, selon la théorie, les freins les plus courants au floor work ?",
        choix: ["Le manque de force dans les bras pour se relever du sol", "Le manque de mobilité des hanches et de la colonne", "Des freins mentaux : le regard des autres, le refus du contact avec le sol"],
        bonneReponse: 2,
      },
      {
        id: 'locomotion1-q5',
        question: "Tu as déjà une bonne mobilité et tu veux progresser en Locomotion. Quelle est ta priorité ?",
        choix: ["La Locomotion : ce sera ton essentiel", "La Mobilité, à valider d'abord quoi qu'il arrive", "Aucune : on alterne au hasard"],
        bonneReponse: 0,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'quadrupedie-deplacement-base', nom: 'Quadrupédie — déplacements de base', videoUrl: 'https://youtu.be/EDhBUqhBX4o', theme: 'mobilite',
        consigne: "Déplacements à quatre appuis, mains et pieds. Tous les détails d'exécution sont donnés dans la vidéo. Repères généraux : gainage maintenu en permanence et protraction des omoplates (elles s'écartent de la colonne, le dos ne se creuse pas entre elles) dès que les mains sont en appui.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.',
        outils: [{ nom: 'Quadrupédie — basic work', videoUrl: 'https://youtu.be/YjzgKF-855o' }] },
      { id: 'bipedie-squats-fragment', nom: 'Bipédie — les squats de base (fragment)', videoUrl: 'https://youtu.be/4h65QpV3OY0', theme: 'mobilite',
        consigne: "Les squats de base de la bipédie, travaillés un par un. Tous les détails d'exécution sont donnés dans la vidéo. Repères généraux : gainage maintenu en permanence, et protraction des omoplates dès que les mains sont en appui.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.' },
      { id: 'routine-assise-complete', nom: 'Routine assise complète', videoUrl: 'https://youtu.be/x2hWwXRc8tA', theme: 'mobilite',
        consigne: "La routine assise complète, chaque transition reliée à la suivante. Tous les détails d'exécution sont donnés dans la vidéo. Repères généraux : gainage maintenu en permanence, et protraction des omoplates dès que les mains sont en appui.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.' },
      { id: 'floor-work-basic', nom: 'Floor work basique', videoUrl: 'https://youtu.be/6ETL4STnuJM', theme: 'mobilite',
        consigne: "Uniquement des déplacements avec le corps en contact avec le sol. Tous les détails d'exécution sont donnés dans la vidéo. Repère général : gainage maintenu, chaque transition reliée à la suivante sans arrêt franc.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.' },
    ],
    progressionBonus: [
      { id: 'integration-1', nom: 'Intégration 1', videoUrl: 'https://youtu.be/PvZbUfjxIHo' },
      { id: 'bipedie-squats-assemblage', nom: 'Bipédie — les squats de base (assemblage)', videoUrl: 'https://youtu.be/NB00Mhc9qA8' },
      { id: 'play-with-routine-assise', nom: 'Play with : routine assise', videoUrl: 'https://youtu.be/5eFKp3f8OXY' },
    ],
  },
  {
    id: 'locomotion-2',
    domaine: 'locomotion',
    niveau: 2,
    titre: 'Locomotion — niveau 2',
    resume: 'Transitions au sol, bases de la brachiation et rotation sur le pont bas.',
    objectifPedagogique: "Comprendre les bienfaits physiques spécifiques de la Locomotion : force organique, endurance, équilibre dynamique.",
    image: '/mentorship/locomotion-2.png',
    theorie: [
      {
        titre: "La brachiation : l'univers le plus riche",
        sousTitre: "Se déplacer sur les bras, au sol",
        texte: "Le mot évoque souvent les singes qui se balancent de branche en branche. Ici, il ne désigne pas un déplacement suspendu : la brachiation se pratique au sol, et se comprend au sens littéral, Brachi-ation, le déplacement à l'aide des bras.\n\nConcrètement, le poids du corps passe des pieds aux mains pendant la transition, puis revient sur les pieds pour finir : une forme d'acrobatie lente, où l'on traverse brièvement l'appui sur les mains au lieu de le tenir.\n\nC'est l'univers le plus intéressant et le plus riche de la locomotion : les transitions sur les mains offrent un maximum de combinaisons et de connexions avec les autres univers du mouvement, notamment vers des mouvements de force ou d'acrobatie douce.\n\nElle sollicite la flexion de hanche, le gainage, et la poussée des omoplates bras levés. Elle prépare efficacement l'équilibre sur les mains, mais doit être complétée par un travail d'extension de hanche et d'ouverture, pour un développement harmonieux.",
        aRetenir: "La brachiation connecte tous les univers entre eux, mais elle doit être compensée par de l'ouverture.",
      },
      {
        titre: "Force organique et équilibre dynamique",
        sousTitre: "Produire et transférer la force sans déperdition",
        texte: "Le corps apprend ici à produire et transférer la force dans des mouvements globaux, en chaîne, sans déperdition : c'est la force organique, différente de la force isolée travaillée en musculation classique.\n\nLa brachiation ajoute une dimension supplémentaire : gérer l'équilibre en déplacement, en rotation, en transition d'un bras à l'autre, sans jamais perdre le contrôle. On ne cherche plus seulement à tenir une position, mais à rester stable pendant que tout bouge.",
        aRetenir: "L'équilibre dynamique, c'est rester stable pendant que tout bouge.",
      },
      {
        titre: "Le corps comme système",
        sousTitre: "Pas une collection de muscles",
        texte: "En Locomotion, le mouvement part de l'intérieur : tout est relié, aucune zone n'est passive. C'est là que la pratique cesse d'être une collection de compétences isolées — un bon dos, de bonnes épaules, de bonnes jambes — pour devenir un système cohérent.\n\nLa brachiation en particulier ne fonctionne que si l'épaule, le tronc et le regard collaborent en continu : isoler un seul de ces éléments fait s'effondrer tout le reste.",
        aRetenir: "En brachiation, l'épaule, le tronc et le regard travaillent ensemble ou pas du tout.",
      },
      {
        titre: "Endurance et respiration",
        sousTitre: "Un couple indissociable",
        texte: "La Locomotion mobilise le corps sur des temps sous tension prolongés, ce qui génère une fatigue progressive. Cette fatigue se gère par une respiration fluide, intimement liée au rythme du mouvement.\n\nC'est une différence importante avec le travail de force pure : ici, retenir sa respiration, ou la désynchroniser du mouvement, épuise beaucoup plus vite que l'effort musculaire lui-même.",
        aRetenir: "En Locomotion, c'est souvent le souffle qui lâche avant les muscles : synchronise-le avec le mouvement.",
      },
      {
        titre: "Chaque univers a son revers",
        sousTitre: "Équilibrer sa pratique par la compensation",
        texte: "Aucun univers de la Locomotion n'est neutre pour le corps. La quadrupédie développe l'avant du corps et favorise l'enroulement de la colonne. La brachiation insiste sur la flexion de hanche. Pratiqués seuls, ils finiraient par créer des déséquilibres.\n\nC'est pourquoi une pratique complète associe toujours des univers qui se compensent : la rotation sur le pont bas de ce niveau, par exemple, ouvre la poitrine et les hanches, à l'opposé exact de la fermeture sollicitée par la brachiation. Elle suppose d'ailleurs la posture du pont déjà maîtrisée en Figures : une compétence acquise dans une branche devient le point de départ d'un chunk dans une autre.",
        aRetenir: "À chaque fermeture son ouverture : c'est la compensation qui rend une pratique durable.",
      },
    ],
    qcm: [
      {
        id: 'locomotion2-q1',
        question: "En Locomotion, que désigne la brachiation ?",
        choix: ["Un déplacement suspendu, de prise en prise, à la manière des singes", "Un déplacement au sol où le poids passe des pieds aux mains, puis revient sur les pieds", "Un déplacement au ras du sol, bras fléchis, porté par l'ondulation de la colonne"],
        bonneReponse: 1,
      },
      {
        id: 'locomotion2-q2',
        question: "En quoi la force organique diffère-t-elle de la force isolée de la musculation classique ?",
        choix: ["Elle se travaille uniquement sans charge additionnelle", "Elle est produite et transférée dans des mouvements globaux, en chaîne", "Elle privilégie l'endurance plutôt que l'intensité"],
        bonneReponse: 1,
      },
      {
        id: 'locomotion2-q3',
        question: "En Locomotion, qu'est-ce qui épuise souvent plus vite que l'effort musculaire lui-même ?",
        choix: ["La concentration nécessaire pour mémoriser les enchaînements", "Les changements de direction trop fréquents", "Une respiration retenue ou désynchronisée du mouvement"],
        bonneReponse: 2,
      },
      {
        id: 'locomotion2-q4',
        question: "Pourquoi la rotation sur le pont bas a-t-elle sa place à ce niveau ?",
        choix: ["Elle prépare la reptation en renforçant les rotateurs internes de l'épaule", "Elle ouvre la poitrine et les hanches, à l'opposé de la fermeture sollicitée par la brachiation", "Elle développe la force de tirage nécessaire à la suspension"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'basic-hand-transitions', nom: 'Basic hand transitions', videoUrl: 'https://youtu.be/2KjUURny8fY', theme: 'mobilite',
        consigne: "Transitions des mains qui mélangent bipédie et brachiation. Tous les détails d'exécution sont donnés dans la vidéo. Repères généraux : gainage maintenu, protraction des omoplates dès que les mains sont en appui, et regard sur la trajectoire plutôt que sur les mains. Quand le poids passe sur les mains, cherche à allonger ce temps de transition, pour donner une impression de ralenti.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.',
        outils: [{ nom: 'Brachiation — basic works', videoUrl: 'https://youtu.be/2ooV-ZXMCDM' }, { nom: 'Protraction pike (N1 à N3)', videoUrl: 'https://youtu.be/LAmDGCHQ8_0' }] },
      { id: 'brachiation-bases', nom: 'Locomotion — les bases de brachiation', videoUrl: 'https://youtu.be/nWe3uMHXQjE', theme: 'mobilite',
        consigne: "Déplacement au sol par les mains : le poids passe des pieds aux mains pendant la transition, puis revient sur les pieds. Tous les détails d'exécution sont donnés dans la vidéo. Repères généraux : gainage maintenu, protraction des omoplates quand le poids arrive sur les mains, flexion de hanche conservée, et temps de transition sur les mains allongé, comme au ralenti.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.',
        outils: [{ nom: 'Brachiation — basic works', videoUrl: 'https://youtu.be/2ooV-ZXMCDM' }, { nom: 'Brachiation assemblage', videoUrl: 'https://youtu.be/ZL4NPELHrfI' }, { nom: 'Protraction pike (N1 à N3)', videoUrl: 'https://youtu.be/LAmDGCHQ8_0' }, { nom: 'Flexion de hanche — L-sit progression', videoUrl: 'https://youtu.be/kO0ntgyhG0E' }] },
      { id: 'rotation-pont-bas', nom: 'Rotation sur le pont bas', videoUrl: 'https://youtu.be/9G-WD45kN-E', theme: 'mobilite',
        consigne: "Mouvement très technique : tous les détails d'exécution sont donnés dans la vidéo, suis-les précisément.",
        critereValidation: '6 répétitions, récupération à la demande.',
        outils: [{ nom: 'Pont bas', videoUrl: 'https://youtu.be/MD7sDoWnpAc' }, { nom: 'Structure du pont', videoUrl: 'https://youtu.be/v_LhRiLbbBA' }, { nom: 'Flexion d\'épaule — Trap raise 3 (45°)', videoUrl: 'https://youtu.be/FjzjHU2BrvA' }, { nom: 'Flexion d\'épaule — Trap raise 3 (90°)', videoUrl: 'https://youtu.be/BeTsJhg6JXI' }, { nom: 'Extension thoracique', videoUrl: 'https://youtu.be/bGNijptQonY' }] },
      { id: 'au-cortado', nom: 'Au cortado', videoUrl: 'https://youtu.be/0J-LcVLkz1g', theme: 'mobilite',
        consigne: "Mouvement de brachiation au sol. Les appuis au sol dessinent un trapèze. Mouvement lent et en contrôle, en conservant de la flexion de hanche ; au milieu du mouvement, le bassin monte à l'aplomb des épaules.",
        critereValidation: '6 répétitions propres : appuis en trapèze, bassin à l\'aplomb des épaules au milieu du mouvement, rythme lent et contrôlé, récupération à la demande.',
        outils: [{ nom: 'Protraction pike (N1 à N3)', videoUrl: 'https://youtu.be/LAmDGCHQ8_0' }, { nom: 'Flexion de hanche — L-sit progression', videoUrl: 'https://youtu.be/kO0ntgyhG0E' }] },
    ],
    progressionBonus: [
      { id: 'brachiation-assemblage', nom: 'Locomotion — assemblage brachiation', videoUrl: 'https://youtu.be/2O2Yk4y571c' },
      { id: 'integration-2', nom: 'Intégration 2', videoUrl: 'https://youtu.be/QEV3x4GL-4g' },
      { id: 'integration-3', nom: 'Intégration 3', videoUrl: 'https://youtu.be/l_8JDqPnhSg' },
    ],
  },
  {
    id: 'locomotion-3',
    domaine: 'locomotion',
    niveau: 3,
    titre: 'Locomotion — niveau 3',
    resume: 'Reptation, changement de QDR et jeu de self-dominance.',
    objectifPedagogique: "Comprendre la Locomotion comme langage corporel et terrain d'exploration sans fin, pas comme une liste de tricks à cocher.",
    image: '/mentorship/locomotion-3.png',
    theorie: [
      {
        titre: "La reptation : l'agilité du reptile",
        sousTitre: "Se mouvoir au ras du sol, sans le toucher",
        texte: "La reptation consiste à se déplacer au ras du sol, sans que le corps ne touche vraiment sa surface. Elle développe une force considérable en poussée, et entraîne aux mouvements réalisés bras fléchis.\n\nElle demande un gainage solide, une bonne flexion d'épaule, et renforce les pectoraux et les rotateurs internes de l'épaule. À la manière d'un lézard, elle génère un mouvement ondulatoire de la colonne sur le côté pour avancer.\n\nTrès exigeante et assez spécifique au Mouvement, elle a été popularisée par la méthode d'Ido Portal.",
        aRetenir: "La reptation demande de la force en poussée bras fléchis et une colonne capable d'onduler.",
      },
      {
        titre: "La pratique environnementale",
        sousTitre: "Sortir de la salle, jouer en hauteur",
        texte: "La pratique environnementale englobe les déplacements en suspension, l'escalade d'arbres, de rochers ou de structures urbaines, l'équilibre et les déplacements en hauteur : en bref, utiliser sa créativité pour se déplacer grâce aux éléments de son environnement.\n\nElle est particulièrement précieuse pour contrer les effets des autres univers : elle sollicite fortement la chaîne postérieure, les fixateurs d'omoplates et les poignets, à l'opposé de l'enroulement de la colonne et de la flexion de hanche favorisés par la quadrupédie et la brachiation. Le terrain change sans cesse, ce qui développe en prime la pensée spatiale et la prise de décision rapide.\n\nSes bénéfices sont aussi mentaux. Une méta-analyse de 10 études portant sur 1 252 participants a montré que l'activité physique dans un cadre naturel améliore l'humeur et l'estime de soi, avec des effets marqués dès les premières minutes, et encore plus forts à proximité de l'eau.",
        aRetenir: "Bouger dehors compense les autres univers et améliore l'humeur dès les premières minutes.",
        source: "Barton et Pretty, « What is the Best Dose of Nature and Green Exercise for Improving Mental Health? A Multi-Study Analysis », Environmental Science & Technology, 2010.",
      },
      {
        titre: "Un langage qui révèle le travail interne",
        sousTitre: "La fluidité comme signature de la maîtrise",
        texte: "La Locomotion traduit la qualité du travail interne : elle révèle la précision, la concentration, la finesse du contrôle. Un pratiquant expérimenté donne une impression de facilité, de gestes lissés et continus, sans à-coup : même dans l'explosivité, tout reste fluide et délibéré.\n\nC'est ici que la Connexion prend tout son sens : la précision du contrôle moteur fin qu'elle développe se voit directement dans la qualité visuelle du mouvement.",
        aRetenir: "La facilité apparente d'un pratiquant est la trace visible de son travail interne.",
      },
      {
        titre: "La self-dominance : laisser le corps décider",
        sousTitre: "Improviser sans perdre en qualité",
        texte: "Le jeu de self-dominance inverse la logique habituelle d'apprentissage : au lieu de suivre un enchaînement fixe, on laisse le corps improviser et décider du mouvement suivant.\n\nC'est l'aboutissement naturel de tout ce qui précède : un vocabulaire de mouvement suffisamment intégré pour ne plus avoir besoin d'être pensé consciemment à chaque instant. Avec le temps, chaque pratiquant s'approprie ce vocabulaire et développe un style qui lui est propre — ses trajectoires, son rythme, son engagement.",
        aRetenir: "Improviser n'est possible que lorsque le vocabulaire est assez intégré pour ne plus être pensé.",
      },
      {
        titre: "Étudiant, chercheur, artisan",
        sousTitre: "Les trois phases de la Mouvolution",
        texte: "La démarche d'apprentissage du Mouvement, la « Mouvolution », se divise en trois phases.\n\nL'étudiant étudie et pratique chaque secteur séparément — Force, Flexibilité, Locomotion, Connexion — pour les comprendre en profondeur. C'est ce que tu as fait jusqu'ici, branche par branche.\n\nLe chercheur établit des liens entre ces secteurs : il explore leurs intersections, comprend comment ils s'influencent, et expérimente des mouvements qui les combinent. Tu as déjà commencé cette démarche, chaque fois qu'un lien entre deux branches t'a été signalé.\n\nL'artisan, enfin, entremêle complètement les compétences : il pratique pleinement la transversalité, et introduit une dimension plus libre et artistique, en exprimant sa propre identité à travers le mouvement. C'est vers cette phase que mène la self-dominance.",
        aRetenir: "Étudier chaque secteur, relier les secteurs, puis les fondre en une pratique personnelle.",
      },
      {
        titre: "Une école du corps, pas une collection de tricks",
        sousTitre: "Apprendre à lire le mouvement des autres",
        texte: "La Locomotion ne montre pas un « trick » isolé : elle enseigne à bouger intelligemment. La capacité à lire, décoder et déconstruire les mouvements des autres pratiquants devient à ce niveau aussi importante que la capacité à les exécuter.\n\nC'est l'étape Injecter du Cycle d'apprentissage : c'est elle qui te permettra de continuer à progresser seul, bien après la fin de ce parcours guidé. La Locomotion est un terrain d'exploration sans fin : elle ne s'épuise pas, elle évolue avec toi.",
        aRetenir: "Savoir décoder un mouvement te rend autonome : c'est la clé pour progresser après ce parcours.",
      },
    ],
    qcm: [
      {
        id: 'locomotion3-q1',
        question: "Quels muscles la reptation renforce-t-elle particulièrement ?",
        choix: ["Les dorsaux et les rotateurs externes de l'épaule", "Les fessiers et les ischio-jambiers", "Les pectoraux et les rotateurs internes de l'épaule"],
        bonneReponse: 2,
      },
      {
        id: 'locomotion3-q2',
        question: "Pourquoi la pratique environnementale compense-t-elle bien les autres univers ?",
        choix: ["Elle sollicite la chaîne postérieure, les fixateurs d'omoplates et les poignets", "Elle développe la flexion de hanche que la quadrupédie néglige", "Elle remplace le travail de force par des appuis plus naturels"],
        bonneReponse: 0,
      },
      {
        id: 'locomotion3-q3',
        question: "Qu'est-ce qui rend la self-dominance possible ?",
        choix: ["Une mémorisation précise d'enchaînements fixes", "Un vocabulaire assez intégré pour ne plus avoir besoin d'être pensé", "Une condition physique suffisante pour improviser longtemps sans fatigue"],
        bonneReponse: 1,
      },
      {
        id: 'locomotion3-q4',
        question: "Dans la Mouvolution, qu'est-ce qui caractérise le « chercheur » ?",
        choix: ["Il étudie chaque secteur séparément pour le comprendre en profondeur", "Il fond les compétences en une pratique personnelle et artistique", "Il établit des liens entre les secteurs et explore leurs intersections"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'lizard-crawl-progression', nom: 'Lizard crawl — progression', videoUrl: 'https://youtu.be/tH99d4cs6Hc', theme: 'mobilite',
        consigne: "Déplacement lézard au sol : torse qui frôle le sol à chaque passage, coude et genou opposés qui avancent ensemble. Ajoute fluidité et vitesse au déplacement de base.",
        critereValidation: 'Contrôle musculaire sur chaque mouvement, rythme lent et contrôlé, fluidité, coordination et qualité des appuis, récupération à la demande.',
        outils: [{ nom: 'Lizard — base reptation', videoUrl: 'https://youtu.be/K6pRL2rdYaM' }, { nom: 'Deep archer push up', videoUrl: 'https://youtu.be/7wxcOHEmA4k' }] },
      { id: 'qdr-switch', nom: 'QDR switch', videoUrl: 'https://youtu.be/jzRmpCTLMxs', theme: 'mobilite',
        consigne: "Depuis la position de QDR, change de côté sans reposer les appuis au sol entre les deux. Suppose la figure du QDR déjà maîtrisée côté Figures.",
        critereValidation: '3 séries de 2 changements de côté, contrôle maintenu sans à-coup, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'QDR — progression (isolation)', videoUrl: 'https://youtu.be/1N-KzT5NiUk' }, { nom: 'Rotateurs externes sleeper', videoUrl: 'https://youtu.be/Yc_Z1A0lyj0' }, { nom: 'Rotateur d\'épaule haltère allongé', videoUrl: 'https://youtu.be/rYOnwAMNYks' }] },
      { id: 'self-dominance-squat', nom: 'Self-dominance squat', videoUrl: 'https://youtu.be/8FAjwRHjrx4', theme: 'mobilite',
        consigne: "Jeu d'improvisation en squat : laisse le corps décider du mouvement suivant plutôt que de suivre un pattern fixe, en restant fluide et bas. Développe la self-dominance — la capacité à improviser sans perdre en qualité de mouvement.",
        critereValidation: '2 minutes de mouvement continu sans répétition du même pattern, récupération à la demande.' },
    ],
    progressionBonus: [
      { id: 'entree-pont-par-qdr', nom: 'Entrée sur le pont par le QDR', videoUrl: 'https://youtu.be/c9KDc7I7NQE' },
      { id: 'sortie-pont-par-qdr', nom: 'Sortie de pont par le QDR', videoUrl: 'https://youtu.be/XL0DjzpHBVY' },
      { id: 'chute-sur-qdr', nom: 'Chute sur QDR', videoUrl: 'https://youtu.be/EZeFqhHS_bY' },
      { id: 'qdr-switch-3d-progression-2', nom: 'QDR switch 3D — progression 2', videoUrl: 'https://youtu.be/3ch5TUTNdWg' },
      { id: 'self-dominance-2', nom: 'Locomotion game — self dominance 2', videoUrl: 'https://youtu.be/hTCr4hWAs_E' },
      { id: 'lateral-frog', nom: 'Latéral frog (air baby)', videoUrl: 'https://youtu.be/cGv25OOYBEE' },
    ],
  },
];
const CONNEXION: NoeudMentorship[] = [
  {
    id: 'connexion-1',
    domaine: 'connexion',
    niveau: 1,
    titre: 'Connexion — niveau 1',
    resume: 'Premiers jeux de coordination cerveau et manipulation de balle.',
    objectifPedagogique: "Comprendre la Connexion comme travail interne, distinct des autres branches par sa nature même.",
    image: '/mentorship/connexion-1.png',
    theorie: [
      {
        titre: "La matrice du mouvement",
        sousTitre: "Un travail d'un autre ordre, et la clé de l'apprentissage",
        texte: "Là où Force, Flexibilité, Figures et Locomotion développent des qualités physiques visibles, la Connexion travaille quelque chose de plus interne : la concentration, la mémorisation, la perception du corps dans l'espace, la coordination.\n\nCommune à tout l'univers du mouvement, elle est la compétence clé de l'apprentissage : en quelque sorte, la matrice du mouvement. C'est pourquoi, dans l'organisation générale de la pratique, elle vient en premier : cognitif et psychomoteur d'abord, puis mobilité et renforcement, puis étirements, puis force.\n\nCe n'est pas un hasard : un geste mal ressenti ne peut pas être bien corrigé, quelle que soit la force ou la souplesse disponible pour l'exécuter.",
        aRetenir: "La Connexion accélère tous les autres apprentissages : un geste mal ressenti ne peut pas être corrigé.",
      },
      {
        titre: "La connexion externe",
        sousTitre: "Un corps qui répond vite et juste",
        texte: "Sur le plan physiologique, la connexion externe consiste à optimiser le contrôle de l'influx nerveux, pour améliorer le timing, la précision et la maîtrise du geste.\n\nElle englobe la capacité à coordonner ses membres de manière indépendante, à manipuler des objets avec adresse, à synchroniser ses mouvements avec ceux d'un partenaire, et à réagir vite face à l'imprévu. Un combattant, par exemple, ajuste en permanence ses réactions à celles de son adversaire. La danse, les sports d'équipe et les arts du cirque reposent sur la même compétence.\n\nC'est exactement ce que travaillent les jeux de dribble et de manipulation de cette branche.",
        aRetenir: "La connexion externe, c'est le bon geste, au bon moment, avec la bonne précision.",
      },
      {
        titre: "La connexion interne",
        sousTitre: "Rester immobile, concentré et présent",
        texte: "À l'opposé, la connexion interne est la capacité à rester immobile et concentré, en se connectant profondément à ses propres processus internes : la conscience de soi, la capacité à canaliser son attention, la maîtrise de l'esprit.\n\nLa méditation, le yoga et les exercices de respiration la renforcent. Ils améliorent la conscience corporelle, la gestion du stress et la capacité de concentration. Elle est essentielle dans les disciplines qui exigent une présence soutenue, comme le tir à l'arc, la gymnastique, ou même les échecs.",
        aRetenir: "La connexion interne, c'est la capacité à diriger son attention et à rester présent à soi.",
      },
      {
        titre: "Deux connexions, un équilibre",
        sousTitre: "Le yin et le yang du mouvement",
        texte: "Une pratique complète a besoin des deux. L'externe sans l'interne devient de l'agitation sans direction ; l'interne sans l'externe reste une intention jamais mise en action. C'est en combinant les deux qu'on atteint une vraie harmonie entre le corps et l'esprit.\n\nL'immobilité — une posture tenue, un instant de concentration avant un geste précis — est ainsi un contrepoids essentiel à la mobilité. Elle favorise la prise de conscience du corps, le relâchement et la récupération, là où le mouvement active et renforce.\n\nC'est aussi ce que la Connexion apporte aux autres branches : un pratiquant très fort ou très souple, mais peu connecté à son corps, aura du mal à affiner son geste.",
        aRetenir: "Agir sans conscience disperse, prendre conscience sans agir immobilise : il faut les deux.",
      },
      {
        titre: "Où poser son attention ?",
        sousTitre: "Regarder l'effet du geste plutôt que le corps",
        texte: "Pendant l'apprentissage d'un geste, l'endroit où l'on place son attention change beaucoup de choses. Quinze ans de recherche montrent qu'une attention tournée vers l'effet du mouvement — la trajectoire de la balle, le point visé — améliore à la fois la performance et l'apprentissage, par rapport à une attention tournée vers les mouvements du corps eux-mêmes.\n\nL'explication la plus admise : se concentrer sur ses propres segments pousse à un contrôle trop conscient, qui perturbe les automatismes du système nerveux. Viser l'effet, au contraire, laisse le corps s'organiser.\n\nLes jeux de manipulation de ce niveau en tirent parti naturellement : l'attention se porte sur la balle, et la coordination du corps se construit presque d'elle-même.",
        aRetenir: "Pour apprendre un geste, concentre-toi sur son effet (la balle, la cible), pas sur tes membres.",
        source: "Wulf, « Attentional focus and motor learning: a review of 15 years », International Review of Sport and Exercise Psychology, 2013.",
      },
      {
        titre: "Comment un geste devient automatique",
        sousTitre: "La répétition consciente et la myéline",
        texte: "Chaque répétition attentive d'un geste de coordination renforce les circuits nerveux qu'il sollicite : la gaine de myéline qui entoure les fibres nerveuses s'épaissit, rendant le signal plus rapide et plus fiable.\n\nC'est pourquoi un jeu de manipulation qui semble anodin, comme faire passer une balle d'une main à l'autre, a un effet réel sur la qualité motrice globale : le système nerveux ne fait pas la différence entre un geste « utile » et un geste « ludique ». Il renforce ce qui est répété avec attention.",
        aRetenir: "Le système nerveux renforce ce qui est répété avec attention, que le geste soit sérieux ou ludique.",
      },
      {
        titre: "Choisir ta priorité",
        sousTitre: "Ta séance s'adapte à tes objectifs",
        texte: "La méthode suit deux axes : la Force, qui sert les Figures, et la Mobilité (Flexibilité), qui sert la Locomotion. La Connexion se travaille en fin de séance, une quinzaine de minutes, puis vient la récupération.\n\nPar défaut, on valide la qualité de base avant la branche qu'elle sert, en alternant les deux axes d'une séance à l'autre. Mais si tu as déjà le niveau en Force ou en Mobilité, ou si ton objectif est la Locomotion ou les Figures, choisis-la comme priorité : ce sera ton essentiel, pas un bonus.\n\nChaque jour, la page te demande ta priorité : on continue, ou plutôt autre chose ? Une même priorité travaillée environ trois fois par semaine progresse.",
        aRetenir: "Ta priorité du jour est ton essentiel : choisis-la selon ton niveau et tes objectifs.",
      },
    ],
    qcm: [
      {
        id: 'connexion1-q1',
        question: "Dans l'organisation générale d'une pratique, où se place le travail cognitif et psychomoteur ?",
        choix: ["En fin de séance, quand l'effort physique est terminé", "En premier, avant la mobilité, les étirements et la force", "Entre la force et les étirements, pour faire redescendre l'intensité"],
        bonneReponse: 1,
      },
      {
        id: 'connexion1-q2',
        question: "Pendant l'apprentissage d'un jonglage, où vaut-il mieux poser son attention ?",
        choix: ["Sur la trajectoire de la balle", "Sur la position précise de ses mains et de ses coudes", "Alternativement sur chaque main, pour équilibrer les deux côtés"],
        bonneReponse: 0,
      },
      {
        id: 'connexion1-q3',
        question: "Laquelle de ces situations relève principalement de la connexion interne ?",
        choix: ["Synchroniser ses mouvements avec ceux d'un partenaire", "Réagir vite face à une action imprévue", "Rester immobile et concentré avant de décocher une flèche"],
        bonneReponse: 2,
      },
      {
        id: 'connexion1-q4',
        question: "Que se passe-t-il dans le système nerveux quand on répète un geste avec attention ?",
        choix: ["Le muscle mémorise le geste, indépendamment du cerveau", "La gaine de myéline s'épaissit, le signal devient plus rapide et plus fiable", "De nouveaux neurones se forment dans le muscle sollicité"],
        bonneReponse: 1,
      },
      {
        id: 'connexion1-q5',
        question: "À quel moment de la séance travaille-t-on la Connexion ?",
        choix: ["En début de séance, pour s'échauffer", "En fin de séance, une quinzaine de minutes", "Seulement les jours de repos"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'brain-work-1', nom: 'Brain work 1', videoUrl: 'https://youtu.be/EdrHn-ipZS0', theme: 'mobilite',
        consigne: "Enchaîne la séquence de coordination démontrée en gardant un rythme régulier, quitte à ralentir plutôt que de perdre la précision. Posture : dos droit, et le rebond se fait dans les genoux, sans flexion de hanches.",
        critereValidation: 'Séquence complète réalisée 3 fois de suite sans erreur, dos droit, rebond dans les genoux, récupération à la demande.' },
      { id: 'dribble-2-balles-coordonnees', nom: 'Dribble 2 balles coordonnées', videoUrl: 'https://youtu.be/tjXgfNBTz-M', theme: 'mobilite',
        consigne: "Dribble à deux balles en rythme coordonné (les deux mains ensemble), regard devant soi, pas fixé sur les balles. Posture : dos droit, et le rebond se fait dans les genoux, sans flexion de hanches.",
        critereValidation: '30 rebonds enchaînés, dos droit, rebond dans les genoux, récupération à la demande.',
        outils: [{ nom: 'Dribble une main, une balle', videoUrl: '' }] },
      { id: 'jeux-de-contact', nom: 'Jeux de contact debout / assis / couché', videoUrl: 'https://youtu.be/c_qf0nU341Q', theme: 'mobilite',
        consigne: "Suis les jeux démontrés dans la vidéo, dans les trois positions : debout, assis et couché.",
        critereValidation: 'Les jeux réalisés dans les trois positions, debout, assis et couché, récupération à la demande.' },
    ],
    progressionBonus: [
      { id: 'brain-work-2', nom: 'Brain work 2', videoUrl: 'https://youtu.be/c4J3BNvYmjU' },
      { id: 'manipulation-1-balle', nom: 'Connexion — manipulation 1 balle', videoUrl: 'https://youtu.be/qhfai2Nq0dI',
        consigne: "Fais rouler la balle et passer d'une main à l'autre, autour du corps, sans la laisser tomber.",
        critereValidation: '1 minute de manipulation continue sans faire tomber la balle.' },
    ],
  },
  {
    id: 'connexion-2',
    domaine: 'connexion',
    niveau: 2,
    titre: 'Connexion — niveau 2',
    resume: 'Dribbles de pieds, deux balles et jeux de percussion.',
    objectifPedagogique: "Approfondir le contrôle du rythme et la coordination avec les pieds, un axe distinct de la coordination des mains.",
    image: '/mentorship/connexion-2.png',
    theorie: [
      {
        titre: "Contenu et contenant",
        sousTitre: "La dualité de tout mouvement, selon Rudolf Laban",
        texte: "Rudolf Laban, pionnier de l'analyse du mouvement, distingue deux éléments indissociables. Le « contenant » est la forme du mouvement, son enveloppe extérieure : c'est elle qui permet de le reconnaître et de le nommer, un saut ou une pirouette par exemple.\n\nLe « contenu » englobe l'intention et l'ensemble des efforts et qualités déployés pour le réaliser. Pour un saut : fléchir les jambes, balancer les bras, propulser le corps dans une direction précise. C'est le moteur intérieur du mouvement, souvent invisible, mais crucial.\n\nUn même contenant peut être rempli de contenus très différents selon le niveau du pratiquant : deux personnes qui font « le même » mouvement ne recrutent jamais exactement les mêmes qualités, avec la même intensité.",
        aRetenir: "La forme d'un mouvement ne dit rien de ce qu'il demande : c'est son contenu qui fait sa difficulté.",
        image: "/mentorship/theorie/fragmenter-biceps-curl.png",
        legende: "Le biceps curl : le grand cercle sombre est le contenant, le mouvement tel qu'on le voit. La part découpée révèle son contenu, un noyau (la qualité majeure, ici la force du bras) entouré de deux couches de qualités secondaires.",
      },
      {
        titre: "Qualités majeures et qualités mineures",
        sousTitre: "Juger la vraie difficulté d'un mouvement",
        texte: "Les qualités impliquées dans un mouvement sont nombreuses : visualisation, coordination, force, équilibre, flexibilité, mémorisation, vitesse… Certaines forment le noyau du mouvement, ce sont ses qualités majeures ; d'autres, moins critiques mais toujours importantes, sont ses qualités mineures.\n\nUn biceps curl sollicite principalement la force du bras, avec très peu de couches autour. Un handstand recrute un nombre bien supérieur de qualités — équilibre, force d'épaule, mobilité de poignet, contrôle postural, concentration — empilées en couches successives.\n\nApprendre à repérer cette différence, c'est apprendre à juger la difficulté réelle d'un mouvement avant de s'y lancer, et à savoir quelles qualités travailler séparément.",
        aRetenir: "Plus un mouvement empile de qualités, plus il faut le décomposer avant de l'aborder.",
        image: "/mentorship/theorie/fragmenter-handstand.png",
        legende: "Le handstand : même principe que le biceps curl, mais avec cinq couches empilées autour du noyau — la preuve visuelle qu'il s'agit d'un mouvement bien plus complexe à décomposer.",
      },
      {
        titre: "Les variables du mouvement",
        sousTitre: "Temps, vitesse, intensité, espace, contrôle",
        texte: "Entre la forme et le fond, plusieurs variables façonnent la diversité des mouvements. Le temps : la durée totale d'exécution. La vitesse : les variations de tempo — rapide et long, rapide et bref, lent et long. L'intensité : la force musculaire et mentale engagée. L'espace : l'amplitude, restreinte, moyenne ou large. Le contrôle : la gestion interne du mouvement, qui mobilise l'attention, la coordination, la perception du corps et la mémorisation.\n\nLes jeux de percussion de ce niveau mettent la vitesse et le temps au premier plan : le contrôle moteur fin devient beaucoup plus exigeant quand il doit aussi respecter un tempo. Cette exigence de rythme se retrouve directement en Locomotion, où un mouvement techniquement correct mais mal rythmé perd toute sa qualité.",
        aRetenir: "Changer une seule variable — le tempo, l'amplitude, l'intensité — suffit à transformer un mouvement.",
      },
      {
        titre: "La nature éphémère du mouvement",
        sousTitre: "Aucun geste ne se répète jamais à l'identique",
        texte: "Chaque geste est un phénomène unique et temporaire, qui ne se reproduira jamais exactement de la même manière. Même des mouvements répétés ne sont pas des copies parfaites, mais des variations subtiles, influencées par une infinité de facteurs : l'état physique et mental, la fatigue, l'environnement.\n\nLe mouvement s'inscrit aussi dans un flux continu, qui ne s'arrête jamais vraiment : même dans l'immobilité, le corps bouge — la respiration, les battements du cœur, les micro-ajustements de la posture.\n\nCette conscience change la façon de pratiquer : chaque répétition devient une occasion d'être pleinement engagé dans l'instant, et de ressentir ce qui a changé depuis la précédente.",
        aRetenir: "Chaque répétition est unique : ressens ce qui a changé plutôt que de répéter machinalement.",
      },
      {
        titre: "Une nouvelle coordination : les pieds",
        sousTitre: "Latéralisation et dialogue entre les deux hémisphères",
        texte: "Les dribbles de pieds demandent une coordination différente de celle des mains : moins fine dans le détail, mais plus exigeante en équilibre et en anticipation. C'est l'occasion de constater que la coordination n'est pas une compétence unique, transférable telle quelle d'un membre à l'autre : chaque nouvelle combinaison doit être reconstruite.\n\nDribbler sollicite aussi la latéralisation, la capacité à faire travailler les deux côtés du corps de façon différenciée et complémentaire. Elle se construit dès l'enfance, mais reste entraînable à tout âge : chaque geste difficile au début, comme dribbler du pied non dominant, développe cette coordination entre les deux hémisphères.",
        aRetenir: "La coordination ne se transfère pas d'un membre à l'autre : chaque combinaison se construit.",
      },
      {
        titre: "Compenser sans dominer",
        sousTitre: "La Connexion dans une semaine d'entraînement",
        texte: "Une pratique statique mérite des outils dynamiques et en grande amplitude pour la compenser ; une pratique en fermeture mérite des outils qui favorisent l'ouverture, et inversement.\n\nLa Connexion joue souvent ce rôle dans une semaine chargée en Force ou en Figures : elle repose le corps de l'intensité, tout en continuant à progresser sur un axe différent.",
        aRetenir: "Une séance de Connexion repose le corps de l'intensité sans arrêter de progresser.",
      },
    ],
    qcm: [
      {
        id: 'connexion2-q1',
        question: "Selon Laban, qu'est-ce que le « contenu » d'un mouvement ?",
        choix: ["L'intention, les efforts et les qualités déployés pour le réaliser", "Sa forme extérieure, qui permet de le reconnaître et de le nommer", "La succession des positions qui le composent"],
        bonneReponse: 0,
      },
      {
        id: 'connexion2-q2',
        question: "Pourquoi un handstand est-il plus difficile à aborder qu'un biceps curl ?",
        choix: ["Parce qu'il se tient en isométrie, plus exigeante qu'un mouvement dynamique", "Parce qu'il empile un bien plus grand nombre de qualités, en couches successives", "Parce qu'il sollicite de petits muscles, qui se fatiguent plus vite"],
        bonneReponse: 1,
      },
      {
        id: 'connexion2-q3',
        question: "Quelles variables du mouvement les jeux de percussion mettent-ils au premier plan ?",
        choix: ["L'intensité et l'espace", "Le contrôle et l'espace", "La vitesse et le temps"],
        bonneReponse: 2,
      },
      {
        id: 'connexion2-q4',
        question: "Que montrent les dribbles de pieds sur la coordination ?",
        choix: ["Qu'elle se transfère d'un membre à l'autre une fois acquise aux mains", "Qu'elle se fige à l'âge adulte et ne s'entraîne plus vraiment", "Qu'elle doit être reconstruite pour chaque nouvelle combinaison de membres"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'dribbles-pieds-phase-1', nom: 'Dribbles de pieds — phase 1', videoUrl: 'https://youtu.be/q9DWr5q_jd8', theme: 'mobilite',
        consigne: "Avec une balle de tennis, rabats la balle vers le sol avec le pied pour la faire rebondir. Important : claque la balle quand elle est montante, proche de son point haut, en fléchissant le genou de manière dynamique, bien en équilibre sur l'autre pied. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: '30 rebonds enchaînés, en équilibre sur le pied d\'appui, récupération à la demande.' },
      { id: 'dribble-2-balles-2-mains', nom: 'Dribble 2 balles — 2 mains', videoUrl: 'https://youtu.be/ZWTVQqZSTPQ', theme: 'mobilite',
        consigne: "Reprend le dribble coordonné du niveau 1, puis le réalise en squat, et enfin debout à deux balles de manière alternée. Dos droit, rebond dans les genoux. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: '30 rebonds enchaînés dans chaque variante : coordonné, en squat, alterné debout, récupération à la demande.',
        outils: [{ nom: 'Dribble 2 balles coordonnées', videoUrl: 'https://youtu.be/tjXgfNBTz-M' }] },
      { id: 'brain-work-3', nom: 'Brain work 3', videoUrl: 'https://youtu.be/8ADflr3ygJk', theme: 'mobilite',
        consigne: "Suite du Brain work : la précision et la concentration demandées augmentent par rapport aux niveaux précédents. Ralentis plutôt que de perdre la précision : la recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: 'Séquence complète réalisée 3 fois de suite sans erreur, récupération à la demande.' },
      { id: 'jeux-de-percussion', nom: 'Jeux de percussion', videoUrl: 'https://youtu.be/lHr3wfgUQb0', theme: 'mobilite',
        consigne: "Jeux de rythme et de coordination fine avec les mains, en percussion sur le corps ou sur un support. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: 'Séquence rythmique complète réalisée sans décalage, récupération à la demande.' },
    ],
    progressionBonus: [
      { id: 'brain-work-4', nom: 'Brain work 4', videoUrl: 'https://youtu.be/oS2ZUqftDfI' },
      { id: 'flexibilite-sauts-balanciers', nom: 'Flexibilité — sauts & balanciers', videoUrl: 'https://youtu.be/JETWpCgiNSs' },
    ],
  },
  {
    id: 'connexion-3',
    domaine: 'connexion',
    niveau: 3,
    titre: 'Connexion — niveau 3',
    resume: 'Monkey ball, manipulation avancée et dribbles progressifs.',
    objectifPedagogique: "Comprendre le contrôle moteur fin comme le raffinement final qui distingue la maîtrise de la simple exécution.",
    image: '/mentorship/connexion-3.png',
    theorie: [
      {
        titre: "Le contrôle moteur fin",
        sousTitre: "Le dernier raffinement de la maîtrise",
        texte: "Maintenir un ballon en équilibre sur le front, ou enchaîner des dribbles inversés, demande un contrôle moteur si subtil qu'il devient presque involontaire chez un pratiquant expérimenté.\n\nCe niveau de finesse ne s'improvise pas : il vient de centaines de répétitions conscientes, où chaque petit ajustement a été senti puis corrigé. C'est ce qui distingue la maîtrise de la simple exécution.",
        aRetenir: "La finesse d'un geste est faite de milliers de petits ajustements sentis et corrigés.",
      },
      {
        titre: "Décoder et communiquer le mouvement",
        sousTitre: "Aller au-delà de ce que voit l'œil",
        texte: "Être capable d'analyser les variables d'un mouvement a un intérêt fondamental, pour celui qui apprend comme pour celui qui enseigne. En comprenant à la fois le contenu et le contenant d'un mouvement, on peut transmettre des consignes plus précises, adaptées à chacun.\n\nCette compétence devient indispensable quand la démonstration visuelle n'est pas possible — dans un apprentissage en ligne comme celui-ci, ou avec une personne malvoyante. Un geste peut alors être décrit non seulement par la position du corps, mais aussi par l'intention et la sensation qu'il doit produire.\n\nÀ ce niveau, tu deviens capable de te donner ces consignes à toi-même : c'est une étape clé vers l'autonomie.",
        aRetenir: "Décrire un geste par son intention et sa sensation, pas seulement par sa forme, te rend autonome.",
      },
      {
        titre: "Une compétence qui se nourrit ou qui s'efface",
        sousTitre: "Ce que le cerveau gagne, et ce qu'il perd",
        texte: "Le contrôle moteur fin est une compétence périssable. Une étude devenue célèbre l'a montré : chez des adultes qui apprenaient à jongler pendant trois mois, certaines zones du cerveau liées à la perception du mouvement se sont développées de façon visible à l'imagerie. Trois mois après l'arrêt de l'entraînement, ce gain avait en partie disparu.\n\nLe cerveau s'adapte à ce qu'on lui demande, dans un sens comme dans l'autre. C'est pourquoi les jeux de manipulation gagnent à être intégrés durablement, en échauffement ou en fin de séance, plutôt que traités comme un objectif qu'on abandonne une fois validé.",
        aRetenir: "Le cerveau garde ce qu'on entretient : un geste validé doit rester dans ta pratique.",
        source: "Draganski et al., « Neuroplasticity: changes in grey matter induced by training », Nature, 2004.",
      },
      {
        titre: "Le soshin reste actif",
        sousTitre: "L'esprit du débutant, même à un niveau avancé",
        texte: "Même à ce niveau, l'état d'esprit du débutant — ouvert, avide d'expérimenter, peu attaché au résultat — reste la meilleure posture face à des tâches aussi exigeantes que le monkey ball ou le ballon en équilibre sur le front.\n\nCes exercices demandent d'accepter l'échec répété sans s'en vexer : c'est justement cette tolérance à l'erreur qui permet au système nerveux d'affiner le geste au fil des tentatives.",
        aRetenir: "Accepter de rater souvent, c'est laisser au système nerveux le temps d'affiner le geste.",
      },
      {
        titre: "Ce que la Connexion offre aux autres branches",
        sousTitre: "Une qualité invisible qui conditionne tout le reste",
        texte: "Le contrôle psychomoteur fin développé ici se retrouve partout, en filigrane : dans la précision d'un appui en Locomotion, dans le dosage exact de tension nécessaire pour tenir une figure sans rigidité excessive, dans la capacité à sentir un déséquilibre avant qu'il ne devienne une chute.\n\nLa Connexion ne se voit pas toujours à l'œil nu, mais elle conditionne la qualité de tout le reste.",
        aRetenir: "La Connexion ne se voit pas, mais elle se lit dans la qualité de chaque geste.",
      },
    ],
    qcm: [
      {
        id: 'connexion3-q1',
        question: "Qu'a montré l'étude sur des adultes apprenant à jongler pendant trois mois ?",
        choix: ["Le gain cérébral s'est maintenu intégralement plusieurs mois après l'arrêt", "Des zones du cerveau se sont développées, puis le gain a en partie disparu après l'arrêt", "Le cerveau n'a pas changé, seule la coordination des mains a progressé"],
        bonneReponse: 1,
      },
      {
        id: 'connexion3-q2',
        question: "Sans démonstration visuelle possible, comment transmettre un geste de façon précise ?",
        choix: ["En le décrivant aussi par l'intention et la sensation qu'il doit produire", "En le découpant en positions successives, comme une série de photos", "En indiquant le nombre de répétitions et le tempo à respecter"],
        bonneReponse: 0,
      },
      {
        id: 'connexion3-q3',
        question: "Pourquoi le soshin, l'état d'esprit du débutant, reste-t-il utile à ce niveau ?",
        choix: ["Il pousse à revenir aux exercices du niveau 1 pour consolider les bases", "Il aide à fixer un objectif de résultat précis pour chaque séance", "Il permet d'accepter l'échec répété, le temps que le système nerveux affine le geste"],
        bonneReponse: 2,
      },
      {
        id: 'connexion3-q4',
        question: "Où se lit la Connexion dans les autres branches ?",
        choix: ["Dans le volume maximal de répétitions réalisables", "Dans le dosage exact de tension pour tenir une figure sans rigidité", "Dans l'amplitude maximale atteinte en étirement passif"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'monkey-ball', nom: 'Monkey ball', videoUrl: 'https://youtu.be/baNnB3pNAgo', theme: 'mobilite',
        consigne: "Appui sur le pied avant au moment où la balle entre en contact avec le poing. Cherche à t'opposer à la balle plutôt qu'à la frapper. Travaille progressivement les deux mains. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: '1 minute de jeu continu sans perdre le contrôle de la balle, avec les deux mains, récupération à la demande.' },
      { id: 'manipulation-ballon-front', nom: "Manipulation d'objet — ballon sur le front", videoUrl: 'https://youtu.be/M84UQmSCRJE', theme: 'mobilite',
        consigne: "Ballon positionné à peu près au niveau de la racine des cheveux, en haut du front, à ajuster selon ta morphologie et ton ressenti. Corrige en continu par de petits ajustements, sans à-coup.",
        critereValidation: '20 secondes de maintien sans faire tomber le ballon, récupération à la demande.' },
      { id: 'brain-work-5', nom: 'Brain work 5', videoUrl: 'https://youtu.be/Rlan5rrsMUU', theme: 'mobilite',
        consigne: "Travail de rotation des bras, gauche et droite, pour développer l'indépendance des deux membres : chaque bras conserve son rythme et son action de rotation indépendamment de l'autre, et change de sens à la demande, voire de rythme. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: 'Séquence complète réalisée 3 fois de suite sans erreur, chaque bras gardant son propre rythme, récupération à la demande.' },
      { id: 'dribbles-pieds-phase-2', nom: 'Dribbles de pieds — phase 2', videoUrl: 'https://youtu.be/BlZQRcE09rE', theme: 'mobilite',
        consigne: "Travail en solo, toujours avec une balle de tennis : dribbles vers le sol avec le plat du pied, en respectant un rythme continu avec des sauts. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: '30 rebonds enchaînés, rythme continu, récupération à la demande.' },
      { id: 'dribbles-2-balles-progression', nom: 'Dribbles 2 balles — progression', videoUrl: 'https://youtu.be/ayI2yRrud5Y', theme: 'mobilite',
        consigne: "Progression vers le dribble à deux balles avec une seule main. Dos droit, rebond dans les genoux. La recherche de fluidité passe toujours avant la rapidité.",
        critereValidation: '30 rebonds enchaînés à deux balles d\'une seule main, de chaque côté, récupération à la demande.' },
    ],
    progressionBonus: [
      { id: 'brain-work-6', nom: 'Brain work 6', videoUrl: 'https://youtu.be/0j2mWD2VmgU' },
      { id: 'dribbles-pieds-progression', nom: 'Dribbles de pieds — progression', videoUrl: 'https://youtu.be/glNItA2wrZk' },
      { id: 'dribbles-inversees', nom: 'Dribbles inversées', videoUrl: 'https://youtu.be/pJKhMBwCarI' },
    ],
  },
];
const FIGURES: NoeudMentorship[] = [
  {
    id: 'figures-1',
    domaine: 'figures',
    niveau: 1,
    titre: 'Figures — niveau 1',
    resume: 'Bases du pont, du handstand contre le mur et de l\'elbow lever.',
    objectifPedagogique: "Comprendre les figures statiques comme fondement de tout le travail de Figures à venir.",
    image: '/mentorship/figures-1.png',
    theorie: [
      {
        titre: "Figures statiques, figures dynamiques",
        sousTitre: "Tenir une position avant d'apprendre à la quitter",
        texte: "On distingue deux grandes familles de figures. Les figures statiques sont tenues en isométrie, sans mouvement apparent du corps : elles développent une force considérable, de la stabilité et un contrôle remarquable, et forgent autant une discipline mentale que physique. Les figures dynamiques, elles, sont des transitions fluides et contrôlées entre plusieurs postures.\n\nCe premier niveau est consacré aux figures statiques. Le pont, le handstand contre le mur, l'elbow lever et le frog en sont les piliers : ils servent de fondement solide pour les figures dynamiques à venir.",
        aRetenir: "On apprend d'abord à tenir une figure, avant d'apprendre à y entrer et à en sortir.",
      },
      {
        titre: "L'isométrie et ses limites",
        sousTitre: "Une force surtout acquise dans l'angle travaillé",
        texte: "Le travail isométrique a une particularité bien documentée : la force qu'il développe est en grande partie spécifique à l'angle articulaire travaillé. Tenir une position à un angle donné te rend surtout plus fort dans cet angle et à proximité, beaucoup moins dans le reste de l'amplitude. Ce transfert est encore plus faible quand la position est tenue muscle raccourci ; tenue muscle allongé, elle se transfère mieux au reste de l'amplitude et au mouvement.\n\nC'est une raison de plus pour ne pas s'arrêter aux figures statiques. Varier les positions, puis travailler les transitions entre elles, permet de construire une force disponible sur toute l'amplitude, et pas seulement dans la position tenue.",
        aRetenir: "Une figure tenue te rend fort dans cette position : les transitions étendent cette force au reste de l'amplitude.",
        source: "Oranchuk et al., « Isometric training and long-term adaptations: effects of muscle length, intensity, and intent », Scandinavian Journal of Medicine & Science in Sports, 2019.",
      },
      {
        titre: "Fragmenter une figure",
        sousTitre: "Retirer une difficulté pour en travailler une autre",
        texte: "Avant de tenter une figure complète, on juge le niveau de maîtrise qu'elle requiert, puis on identifie les qualités à développer séparément : c'est l'étape Fragmenter du Cycle d'apprentissage.\n\nLe handstand contre le mur, par exemple, retire la composante d'équilibre, pour ne travailler que la force d'épaule et l'alignement. L'elbow diamant retire la difficulté du renversement, pour ne travailler que le placement du poids sur les coudes. Chaque figure de ce niveau isole ainsi une qualité précise du travail complet à venir.",
        aRetenir: "Chaque aide (mur, appui des coudes) retire une difficulté pour mieux en travailler une autre.",
      },
      {
        titre: "Pont et handstand",
        sousTitre: "Deux figures, deux directions opposées",
        texte: "Le pont ouvre le corps vers l'arrière, en extension ; le handstand l'inverse complètement, en le renversant. Les deux stimulent différemment le système de l'équilibre situé dans l'oreille interne, et sollicitent des chaînes musculaires opposées.\n\nC'est volontaire : cette branche construit dès le départ un corps capable des deux extrêmes, et pas seulement d'une seule direction de mouvement.",
        aRetenir: "La branche Figures construit un corps capable des deux extrêmes : l'ouverture et le renversement.",
      },
      {
        titre: "Les standards, des repères plutôt que des jugements",
        sousTitre: "Mesurer pour savoir où l'on en est",
        texte: "Les standards de progression — les critères de validation de chaque exercice — sont des indicateurs clés. Ils fixent des objectifs clairs et mesurables, qui permettent de se concentrer sur des améliorations précises et de suivre ses progrès de façon objective.\n\nEn les atteignant, tu identifies clairement tes forces et tes points à améliorer. Atteindre un standard n'est pas une fin : c'est un moyen de savoir exactement ce qui est acquis, et ce qui reste à travailler.",
        aRetenir: "Un standard ne te juge pas : il te dit précisément ce qui est acquis et ce qui reste à faire.",
      },
      {
        titre: "Ce que les Figures doivent aux autres branches",
        sousTitre: "Des qualités qui s'expriment ici, mais se construisent ailleurs",
        texte: "Les Figures expriment la maîtrise : elles ne la construisent pas seules. La force de poussée et la stabilité d'épaule viennent de la branche Force ; l'ouverture d'épaule et de hanche vient de la branche Flexibilité ; le contrôle fin qui permet de tenir sans se crisper vient de la Connexion.\n\nC'est pourquoi un blocage sur une figure se résout souvent ailleurs. Si une position reste impossible à tenir malgré un travail régulier, pose-toi la question : est-ce la force, la souplesse ou le contrôle qui manque ?",
        aRetenir: "Une figure bloque ? Cherche la qualité manquante : force, souplesse ou contrôle.",
      },
      {
        titre: "Choisir ta priorité",
        sousTitre: "Ta séance s'adapte à tes objectifs",
        texte: "La méthode suit deux axes : la Force, qui sert les Figures, et la Mobilité (Flexibilité), qui sert la Locomotion. La Connexion se travaille en fin de séance, une quinzaine de minutes, puis vient la récupération.\n\nPar défaut, on valide la qualité de base avant la branche qu'elle sert, en alternant les deux axes d'une séance à l'autre. Mais si tu as déjà le niveau en Force ou en Mobilité, ou si ton objectif est la Locomotion ou les Figures, choisis-la comme priorité : ce sera ton essentiel, pas un bonus.\n\nChaque jour, la page te demande ta priorité : on continue, ou plutôt autre chose ? Une même priorité travaillée environ trois fois par semaine progresse.",
        aRetenir: "Ta priorité du jour est ton essentiel : choisis-la selon ton niveau et tes objectifs.",
      },
    ],
    qcm: [
      {
        id: 'figures1-q1',
        question: "Quelle limite présente le travail isométrique ?",
        choix: ["La force gagnée est surtout spécifique à l'angle travaillé", "Il développe la force sans aucun gain de stabilité", "Il use davantage les articulations que le travail dynamique"],
        bonneReponse: 0,
      },
      {
        id: 'figures1-q2',
        question: "Que retire le mur dans le handstand dos au mur ?",
        choix: ["La difficulté du renversement, pour travailler le placement du poids", "La charge sur les poignets, pour les ménager en début de parcours", "La composante d'équilibre, pour travailler la force d'épaule et l'alignement"],
        bonneReponse: 2,
      },
      {
        id: 'figures1-q3',
        question: "Pourquoi la branche associe-t-elle dès le départ le pont et le handstand ?",
        choix: ["Parce qu'ils sollicitent les mêmes chaînes musculaires", "Pour construire un corps capable des deux extrêmes : l'ouverture et le renversement", "Parce que le pont est le prérequis de force du handstand"],
        bonneReponse: 1,
      },
      {
        id: 'figures1-q4',
        question: "Une figure reste impossible malgré un travail régulier. Quelle question se poser en premier ?",
        choix: ["Faut-il passer à une variante plus avancée pour débloquer la progression ?", "Faut-il augmenter la durée de tenue à chaque séance ?", "Est-ce la force, la souplesse ou le contrôle qui manque ?"],
        bonneReponse: 2,
      },
      {
        id: 'figures1-q5',
        question: "Ton objectif, ce sont les Figures, mais ta Force est encore faible. Que te propose la méthode par défaut ?",
        choix: ["La Force d'abord, puis les Figures qu'elle sert", "Les Figures seules, la Force viendra avec", "Une séance différente chaque jour, au hasard"],
        bonneReponse: 0,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'pont-bas', nom: 'Pont bas', videoUrl: 'https://youtu.be/MD7sDoWnpAc', theme: 'force',
        consigne: "Pointes de pieds au sol, pousse le bassin au maximum vers le ciel, genoux bien engagés vers l'avant. Mains quasi à l'aplomb des épaules, coudes à l'aplomb des mains, tête renversée.",
        critereValidation: '3x 30 secondes d\'isométrie en pont bas, ou 10 répétitions de Bridge Push Up en pont bas, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Flexion d\'épaule — Trap raise 3 (45°)', videoUrl: 'https://youtu.be/FjzjHU2BrvA' }, { nom: 'Flexion d\'épaule — Trap raise 3 (90°)', videoUrl: 'https://youtu.be/BeTsJhg6JXI' }, { nom: 'Extension thoracique', videoUrl: 'https://youtu.be/bGNijptQonY' }, { nom: 'Élévation de bassin', videoUrl: 'https://youtu.be/yBSKxCsVd68' }] },
      { id: 'handstand-dos-au-mur', nom: 'Handstand dos au mur', videoUrl: 'https://youtu.be/XOPq9QtH6Lw', theme: 'force',
        consigne: "Tous les détails d'exécution sont donnés dans la vidéo.",
        critereValidation: '3 tenues de 1 minute, 3 min de récupération entre chaque tenue.',
        outils: [{ nom: 'Handstand prep', videoUrl: 'https://youtu.be/MMN2H48qOdI' }, { nom: 'Handstand horizontal', videoUrl: 'https://youtu.be/KCVsNp4MY_s' }, { nom: 'Pike extension', videoUrl: 'https://youtu.be/rOqlM96cjKg' }, { nom: 'Pike walk', videoUrl: '' }, { nom: 'Flexion d\'épaule — Trap raise 3 (45°)', videoUrl: 'https://youtu.be/FjzjHU2BrvA' }, { nom: 'Flexion d\'épaule — Trap raise 3 (90°)', videoUrl: 'https://youtu.be/BeTsJhg6JXI' }] },
      { id: 'elbow-diamant', nom: 'Elbow diamant', videoUrl: 'https://youtu.be/sHHs-rS_Z1s', theme: 'force',
        consigne: "Appui des triceps sur le thorax, coudes proches du nombril et bien rentrés vers l'intérieur (épaules en rotation externe).",
        critereValidation: '3 tenues de 15 secondes, poids stable sur les coudes, 3 min de récupération entre chaque tenue.',
        outils: [{ nom: 'Push up clean', videoUrl: 'https://youtu.be/ODwUMicVonw' }, { nom: 'Rotateurs externes élastique', videoUrl: 'https://youtu.be/oABqjpDjEN4' }] },
      { id: 'frog', nom: 'Frog', videoUrl: 'https://youtu.be/YPVYiqCGZfg', theme: 'force',
        consigne: "Tête dans l'alignement du buste, sans tirer sur les cervicales (pas de regard vers l'avant). Coudes poussés vers l'avant pour éviter de piquer la tête vers le bas.",
        critereValidation: '3x 30 secondes de Frog, 3 min de récupération entre chaque tenue.' },
    ],
    progressionBonus: [
      { id: 'frog-transition-1', nom: 'Frog transition 1', videoUrl: 'https://youtu.be/FobsslhMKeA' },
      { id: 'pont-bas-touche-epaule', nom: 'Pont bas — touche épaules', videoUrl: 'https://youtu.be/EAv-Wes9Xdo' },
    ],
  },
  {
    id: 'figures-2',
    domaine: 'figures',
    niveau: 2,
    titre: 'Figures — niveau 2',
    resume: 'Handstand ventre au mur, L-sit et transitions frog/elbow.',
    objectifPedagogique: "Comprendre l'ouverture et la fermeture comme deux polarités complémentaires du corps en figure.",
    image: '/mentorship/figures-2.png',
    theorie: [
      {
        titre: "Ouverture et fermeture",
        sousTitre: "L'harmonie des mouvements",
        texte: "Les mouvements d'ouverture, qui impliquent étirements et extensions, sont équilibrés par des mouvements de fermeture, en flexion et en compression. Le pont est une ouverture ; le L-sit, une fermeture.\n\nCette dualité garantit que les muscles et les articulations ne sont pas seulement souples, mais aussi forts sur différentes amplitudes. Travailler un seul des deux crée à terme un déséquilibre. Un spécialiste de la quadrupédie, par exemple, passe beaucoup plus de temps face au sol, en fermeture, qu'en ouverture : sans travail d'inversion, de pont et de suspension, sa colonne finit par s'enrouler vers l'avant.",
        aRetenir: "À chaque fermeture son ouverture : le pont et le L-sit se complètent.",
      },
      {
        titre: "Assembler : la figure prend forme",
        sousTitre: "Plusieurs qualités à tenir en même temps",
        texte: "Ce niveau correspond à l'étape Assembler : les qualités isolées au niveau 1 — force d'épaule, placement des coudes, alignement — sont désormais mises au service de figures plus complètes. Le L-sit exige de tenir simultanément le gainage, la poussée des bras et le contrôle des jambes, plutôt qu'une seule de ces qualités à la fois.\n\nLe premier assemblage est souvent imparfait, une version « approximative » de la figure visée : c'est normal et attendu, pas un échec.",
        aRetenir: "Une première version approximative d'une figure n'est pas un échec : c'est l'étape Assembler.",
      },
      {
        titre: "Tenir en équilibre sur les mains",
        sousTitre: "Ce sont les poignets et les doigts qui corrigent",
        texte: "Debout, l'équilibre se gère principalement par les chevilles. En appui renversé, ce rôle passe aux poignets : une étude a montré que les gymnastes utilisent cette « stratégie du poignet » pendant plus des trois quarts du temps passé en équilibre sur les mains.\n\nConcrètement, quand le corps bascule vers l'avant, tu appuies davantage sur le bout des doigts pour le retenir ; quand il bascule vers l'arrière, la pression passe vers la base de la paume. C'est pourquoi les doigts restent actifs, écartés et « agrippés » au sol : ils sont ton principal outil de correction.\n\nCet appui sollicite aussi une mobilité et une résistance du poignet très éloignées de la vie quotidienne. Les muscles s'adaptent vite, les tissus du poignet beaucoup plus lentement : c'est pourquoi les figures sur les mains sont réparties sur plusieurs niveaux, plutôt que regroupées d'un coup.",
        aRetenir: "En handstand, tes doigts sont tes chevilles : c'est par eux que tu corriges l'équilibre.",
        source: "Blenkinsop, Pain et Hiley, « Balance control strategies during perturbed and unperturbed balance in standing and handstand », Royal Society Open Science, 2017.",
        image: "/mentorship/theorie/repartition-poids-main.png",
        legende: "À plat sur la main, environ 55 % du poids passe par les doigts et 45 % par la paume. Faire varier cette répartition, c'est ce qui permet de corriger l'équilibre.",
      },
      {
        titre: "L'endurance de position, avant l'autonomie",
        sousTitre: "Retirer les aides progressivement",
        texte: "Le handstand ventre au mur expose davantage à la sensation de bascule que dos au mur : il construit l'endurance de la position, avant de chercher à s'en éloigner au niveau 3.\n\nC'est la même logique que partout ailleurs dans l'arbre : sécuriser une compétence avant de retirer les aides qui la soutiennent. Le travail de fond ne disparaît jamais : il diminue progressivement, à mesure que des exercices plus spécifiques prennent le relais.",
        aRetenir: "Les phases de travail se chevauchent : le conditionnement ne disparaît jamais d'un coup.",
        image: "/mentorship/theorie/progression-handstand-volume.png",
        legende: "Le volume de conditionnement (en bleu) reste présent tout du long mais diminue progressivement, pendant que les drills spécifiques (en orange) prennent le relais, jusqu'à ce que le handstand en équilibre libre (en vert) devienne possible. Les trois phases se chevauchent.",
      },
    ],
    qcm: [
      {
        id: 'figures2-q1',
        question: "En handstand, quand le corps bascule vers l'avant, comment corrige-t-on ?",
        choix: ["En transférant la pression vers la base de la paume", "En appuyant davantage sur le bout des doigts", "En fléchissant légèrement les coudes pour abaisser le centre de gravité"],
        bonneReponse: 1,
      },
      {
        id: 'figures2-q2',
        question: "Que risque un pratiquant qui passe l'essentiel de son temps en fermeture, sans inversion, pont ni suspension ?",
        choix: ["Un enroulement progressif de la colonne vers l'avant", "Une cambrure excessive et durable du bas du dos", "Une perte de force dans les fléchisseurs de hanche"],
        bonneReponse: 0,
      },
      {
        id: 'figures2-q3',
        question: "Au premier assemblage, la figure obtenue est souvent approximative. Comment l'interpréter ?",
        choix: ["C'est le signe qu'il faut revenir à l'étape Fragmenter", "C'est le signe qu'il faut tenir la position plus longtemps pour la corriger", "C'est l'étape Assembler elle-même : c'est normal et attendu"],
        bonneReponse: 2,
      },
      {
        id: 'figures2-q4',
        question: "Pourquoi le handstand ventre au mur précède-t-il le handstand libre ?",
        choix: ["Il retire complètement la composante d'équilibre, comme le dos au mur", "Il construit l'endurance de la position en exposant davantage à la bascule", "Il soulage les poignets grâce à un alignement plus facile à trouver"],
        bonneReponse: 1,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'handstand-ventre-au-mur', nom: 'Handstand ventre au mur', videoUrl: 'https://youtu.be/lNQYdhRlejI', theme: 'force',
        consigne: "Thorax et cuisses collés au mur : ce sont tes deux points de référence. Le nombril, aspiré, ne touche pas le mur. Mains suffisamment proches du mur pour que le poids soit dans les doigts. Respiration costale, thoracique : le nombril ne bouge pas.",
        critereValidation: '3 tenues de 45 secondes, 3 min de récupération entre chaque tenue.',
        outils: [{ nom: 'Wall walk', videoUrl: 'https://youtu.be/ZGlbpcyYGUs' }, { nom: 'Box walk', videoUrl: 'https://youtu.be/Ti8dfYdrDe8' }, { nom: 'Pike extension', videoUrl: 'https://youtu.be/rOqlM96cjKg' }] },
      { id: 'l-sit', nom: 'L-sit', videoUrl: 'https://youtu.be/kO0ntgyhG0E', theme: 'force',
        consigne: "Suis les consignes de la vidéo. Le moins de bascule possible vers l'arrière.",
        critereValidation: '3x 10 secondes de L-Sit, 3 min de récupération entre chaque tenue.' },
      { id: 'elbow-split', nom: 'Elbow split', videoUrl: '', theme: 'force', note: 'Vidéo à confirmer — non trouvée dans la bibliothèque classée',
        consigne: "Appui principal à l'intérieur de la cuisse avant. L'autre appui se place sous l'os iliaque opposé ou, plus difficile mais plus confortable, plaqué sur le côté des côtes.",
        critereValidation: '3 tenues de 10 secondes par côté, jambes tendues, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Elbow diamant', videoUrl: 'https://youtu.be/sHHs-rS_Z1s' }, { nom: 'Push up force (variations)', videoUrl: 'https://youtu.be/dvKypiqTkJE' }] },
      { id: 'frog-one-leg', nom: 'Frog one leg', videoUrl: 'https://youtu.be/pJWjfbpQvuQ', theme: 'force', note: 'Vidéo retenue : Frog transition 2',
        consigne: "Transition pour entrer sur le frog par un seul côté, trouver son frog, puis sortir de l'autre côté. Tous les détails d'exécution sont dans la vidéo. Garde toujours le poids dans les doigts et les coudes à l'aplomb des mains.",
        critereValidation: '3 transitions fluides par côté, sans perdre le point de bascule, 3 min de récupération entre chaque série.' },
    ],
    progressionBonus: [
      { id: 'frog-transition-3', nom: 'Frog transition 3', videoUrl: 'https://youtu.be/a5d_or-nXvc' },
    ],
  },
  {
    id: 'figures-3',
    domaine: 'figures',
    niveau: 3,
    titre: 'Figures — niveau 3',
    resume: 'Handstand, QDR, pont haut et elbow straddle.',
    objectifPedagogique: "Comprendre l'inversion autonome comme perspective complémentaire à la station debout, et les figures dynamiques comme aboutissement du travail statique.",
    image: '/mentorship/figures-3.png',
    theorie: [
      {
        titre: "Inversion et station debout",
        sousTitre: "Deux perspectives complémentaires",
        texte: "Le handstand libre offre une perspective unique, qui défie l'équilibre et la perception habituelle. Il est complété par la station debout, notre état le plus naturel. L'inversion stimule le système de l'équilibre et les circulations ; la station debout renforce la capacité à s'ancrer et à interagir avec l'environnement.\n\nLe handstand pousse la flexion d'épaule jusqu'à son maximum : 180°, bras dans le prolongement du corps. Quand cette amplitude manque, le corps compense : la recherche montre que l'équilibre ne se gère alors plus seulement par les poignets, mais aussi par les hanches, ce qui rend la position beaucoup moins stable et cambre le bas du dos.\n\nC'est pourquoi le travail d'ouverture d'épaule mené depuis l'Armure Organique et en Flexibilité est indispensable pour atteindre un handstand aligné.",
        aRetenir: "Sans flexion d'épaule complète, les hanches compensent et le dos se cambre.",
        source: "Blenkinsop, Pain et Hiley, Royal Society Open Science, 2017 ; Yeadon et Trewartha, « Control strategy for a hand balance », Motor Control, 2003.",
        image: "/mentorship/theorie/flexion-extension-epaule.png",
        legende: "L'amplitude de l'épaule : jusqu'à 180° en flexion (bras levé, en haut) et environ 60° en extension (bras vers l'arrière, en bas). Le handstand exige le maximum de la flexion.",
      },
      {
        titre: "Les transitions, cœur de la démarche",
        sousTitre: "Des figures statiques aux figures dynamiques",
        texte: "Le QDR et ses transitions marquent le passage des figures statiques vers les figures dynamiques. Elles demandent, en plus de la force et de la stabilité déjà acquises, une coordination et une conscience de l'espace que seul l'enchaînement peut développer.\n\nC'est en travaillant les transitions, et pas seulement les positions elles-mêmes, que les figures cessent d'être des « tricks » isolés pour devenir un vocabulaire de mouvement réellement disponible.",
        aRetenir: "Une figure isolée reste un trick ; une figure qu'on sait relier devient du vocabulaire.",
      },
      {
        titre: "Amplifier : la même figure, plus exigeante",
        sousTitre: "Progresser sans disperser l'effort",
        texte: "Le pont haut n'est pas un mouvement nouveau par rapport au pont bas du niveau 1 : c'est la même figure, amplifiée en amplitude et en exigence de flexion d'épaule.\n\nC'est une bonne illustration de l'étape Amplifier du Cycle d'apprentissage : augmenter la difficulté d'une compétence déjà acquise, plutôt que d'en ajouter sans cesse de nouvelles, pour continuer à progresser sans disperser l'effort.",
        aRetenir: "Amplifier une figure acquise fait souvent plus progresser qu'en ajouter une nouvelle.",
      },
      {
        titre: "Réinjecter les figures dans la Locomotion",
        sousTitre: "Des compétences isolées qui deviennent un flux",
        texte: "Une fois maîtrisées, les figures sont réinjectées dans la pratique généraliste de la Locomotion. Cette intégration transforme des compétences isolées en un flux de mouvements plus complexe et plus expressif.\n\nElle renforce la fluidité, la créativité et l'adaptabilité, et permet d'utiliser tes figures dans un éventail bien plus large de situations. Les standards ne sont donc pas seulement des jalons : ce sont des outils pour intégrer et affiner tes compétences dans un cadre plus large.",
        aRetenir: "Une figure maîtrisée prend tout son sens quand elle rejoint le flux de la Locomotion.",
      },
      {
        titre: "L'équilibre systémique",
        sousTitre: "Chaque pratique est le contrepoids d'une autre",
        texte: "Suspension et répulsion, ouverture et fermeture, inversion et station debout, immobilité et mobilité : dans la pratique du Mouvement, chaque aspect agit comme le contrepoids d'un autre, et forme avec lui un système équilibré.\n\nCette vision globale est essentielle pour un développement physique et mental harmonieux, et pour éviter les blessures sur le moyen et le long terme. En évitant une spécialisation excessive et en embrassant une diversité de pratiques, on progresse plus durablement.",
        aRetenir: "Chaque qualité a son contrepoids : c'est l'équilibre entre eux qui protège et fait progresser.",
      },
    ],
    qcm: [
      {
        id: 'figures3-q1',
        question: "Que se passe-t-il en handstand quand la flexion d'épaule n'atteint pas 180° ?",
        choix: ["Les coudes se fléchissent pour rattraper l'alignement", "Le poids se reporte entièrement sur la base de la paume", "Les hanches participent à l'équilibre et le bas du dos se cambre"],
        bonneReponse: 2,
      },
      {
        id: 'figures3-q2',
        question: "Qu'est-ce qui transforme une figure isolée en vocabulaire de mouvement ?",
        choix: ["La capacité à la relier à d'autres par des transitions", "La capacité à la tenir deux fois plus longtemps que le standard", "La capacité à la réaliser sans échauffement préalable"],
        bonneReponse: 0,
      },
      {
        id: 'figures3-q3',
        question: "Pourquoi le pont haut illustre-t-il l'étape Amplifier ?",
        choix: ["Il assemble le pont et le handstand en une seule transition", "C'est la même figure que le pont bas, avec plus d'amplitude et de flexion d'épaule", "Il ajoute une figure nouvelle au répertoire pour diversifier l'entraînement"],
        bonneReponse: 1,
      },
      {
        id: 'figures3-q4',
        question: "Selon la théorie, qu'est-ce qui protège le mieux des blessures sur le moyen et long terme ?",
        choix: ["Une spécialisation précoce dans un seul domaine, pour en maîtriser les bases", "Un volume réduit sur les figures les plus exigeantes", "L'équilibre entre qualités opposées et la diversité des pratiques"],
        bonneReponse: 2,
      },
    ],
    contenuDefini: true,
    exercices: [
      { id: 'qdr', nom: 'QDR', videoUrl: 'https://youtu.be/1N-KzT5NiUk', theme: 'force',
        consigne: "Bassin bien latéralisé. Point de contact du coude juste sous l'os iliaque, dans le creux. Coude vers l'intérieur, épaule en rotation externe, coude à l'aplomb de la main principale de support. La jambe supérieure tire, tendue, vers l'arrière. Soulage petit à petit le poids dans la main d'assistance.",
        critereValidation: '3 tenues de 15 secondes par côté, corps bien latéralisé, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Introduction au QDR', videoUrl: 'https://youtu.be/MORa8Pg1ass' }] },
      { id: 'pont-haut', nom: 'Pont haut', videoUrl: 'https://youtu.be/NcDCSB9dSU0', theme: 'force',
        consigne: "Talons au sol, qui poussent fort dans le sol.",
        critereValidation: '3 tenues de 15 secondes, bras qui se rapprochent de la verticale, 3 min de récupération entre chaque tenue.',
        outils: [{ nom: 'Pont haut — iso support', videoUrl: 'https://youtu.be/_ROQncBrQbk' }, { nom: 'Pont haut — push up support', videoUrl: 'https://youtu.be/Z3djPzVE-rg' }] },
      { id: 'elbow-straddle', nom: 'Elbow straddle', videoUrl: 'https://youtu.be/6sKdFFP7qnM', theme: 'force',
        consigne: "Corps bien engagé vers l'avant pour trouver le point de bascule et sortir la tête du sol. Hanches ouvertes au maximum, jambes bien tendues, coudes qui avancent devant les mains. L'extension des genoux se fait progressivement avec la progression, pour s'adapter au levier.",
        critereValidation: '3 tenues de 15 secondes, jambes tendues et écartées, 3 min de récupération entre chaque tenue.',
        outils: [{ nom: 'Elbow diamant', videoUrl: 'https://youtu.be/sHHs-rS_Z1s' }] },
      { id: 'handstand', nom: 'Handstand', videoUrl: 'https://youtu.be/Nx86xgOx0UY', theme: 'force', note: 'Vidéo retenue : Handstand & kick up',
        consigne: "Suis les consignes de la vidéo. Dans l'ordre : dès le début, les épaules sont alignées au-dessus des mains ; le kick sert seulement à aligner le bassin au-dessus des épaules. Les doigts restent toujours chargés du poids du corps, grâce à la bonne position et à la stabilité des épaules.",
        critereValidation: '5 kicks avec stabilisation propre, 3 min de récupération entre chaque série.',
        outils: [{ nom: 'Handstand — référence de posture', videoUrl: 'https://youtu.be/mssnzAHCUY0' }] },
    ],
    progressionBonus: [
      { id: 'handstand-straddle', nom: 'Handstand straddle', videoUrl: 'https://youtu.be/iGSNpzZEQZ4' },
      { id: 'elbow-lever', nom: 'Elbow lever', videoUrl: 'https://youtu.be/me2-E5q456M' },
    ],
  },
];

export const BRANCHES: NoeudMentorship[] = [...FORCE, ...FLEXIBILITE, ...LOCOMOTION, ...CONNEXION, ...FIGURES];
export const TOUS_LES_NOEUDS: NoeudMentorship[] = [...TRONC, ...BRANCHES];

export const ORDRE_DOMAINES: Domaine[] = ['force', 'flexibilite', 'locomotion', 'connexion', 'figures'];

export function noeudsDeLaBranche(branche: DomaineOuTronc): NoeudMentorship[] {
  return TOUS_LES_NOEUDS.filter((n) => n.domaine === branche).sort((a, b) => a.niveau - b.niveau);
}

// --- Logique de déverrouillage (fonction pure, pas d'accès DB) ------------
// idsAcquis : ensemble des ids de nœuds au statut "acquis" pour l'élève.

export function troncComplet(idsAcquis: Set<string>): boolean {
  return TRONC.every((n) => idsAcquis.has(n.id));
}

// armureAcceleree : mode accéléré choisi par un élève qui a déjà une bonne
// base -- les trois niveaux de l'Armure sont ouverts d'un coup. Les branches
// restent fermées tant que l'Armure n'est pas validée en entier.
export function estNoeudDeverrouille(noeud: NoeudMentorship, idsAcquis: Set<string>, armureAcceleree = false): boolean {
  if (noeud.domaine === 'tronc') {
    if (noeud.niveau === 1 || armureAcceleree) return true;
    const precedent = TRONC.find((n) => n.niveau === noeud.niveau - 1);
    return precedent ? idsAcquis.has(precedent.id) : true;
  }
  // Nœud d'une branche : verrouillé tant que le tronc n'est pas complet.
  if (!troncComplet(idsAcquis)) return false;
  if (noeud.niveau === 1) return true;
  // Verrouillage global (toutes branches) : le niveau N d'une branche ne se
  // débloque que lorsque le niveau N-1 est acquis dans les 5 branches à la
  // fois, pas seulement dans celle-ci — chaque palier avance ensemble,
  // plutôt qu'une branche pouvant filer devant les autres.
  return ORDRE_DOMAINES.every((domaine) => {
    const precedent = BRANCHES.find((n) => n.domaine === domaine && n.niveau === noeud.niveau - 1);
    return precedent ? idsAcquis.has(precedent.id) : true;
  });
}

// --- Points Mouvement (XP) et niveau global ------------------------------
// Plus une compétence est haute dans l'arbre (niveau 3 > niveau 1), plus
// elle vaut de points — et le tronc, socle de tout le reste, vaut un peu
// plus que les branches à niveau égal. Une compétence "partiellement
// acquise" (QCM réussi ou vidéo envoyée, mais pas encore validée par
// Sylvain) rapporte une fraction des points ; "acquis" rapporte le total.

const XP_PAR_NIVEAU: Record<1 | 2 | 3, number> = { 1: 100, 2: 150, 3: 220 };
const MULTIPLICATEUR_TRONC = 1.5;
const FRACTION_PARTIELLEMENT_ACQUIS = 0.3;

export function xpMaxDuNoeud(noeud: NoeudMentorship | NoeudMentorshipPublic): number {
  const base = XP_PAR_NIVEAU[noeud.niveau];
  return Math.round(noeud.domaine === 'tronc' ? base * MULTIPLICATEUR_TRONC : base);
}

export type StatutProgressionXP = 'acquis' | 'partiellement_acquis' | 'non_acquis';

export function statutXP(statutBrut: 'en_attente' | 'acquis' | 'refuse' | null | undefined, quizReussi: boolean): StatutProgressionXP {
  if (statutBrut === 'acquis') return 'acquis';
  if (quizReussi || statutBrut === 'en_attente') return 'partiellement_acquis';
  return 'non_acquis';
}

export function xpGagneParNoeud(noeud: NoeudMentorship | NoeudMentorshipPublic, statut: StatutProgressionXP): number {
  const max = xpMaxDuNoeud(noeud);
  if (statut === 'acquis') return max;
  if (statut === 'partiellement_acquis') return Math.round(max * FRACTION_PARTIELLEMENT_ACQUIS);
  return 0;
}

export const XP_BONUS_DEFI_QUOTIDIEN = 10;
const XP_PAR_PROGRESSION_BONUS_VALIDEE = 25;

// Généralise "ce nœud est-il acquis ?" aux deux modèles : ancien modèle
// (une seule ligne de progression, clé = noeud.id) et nouveau modèle à
// exercices indépendants (clé = moduleIdExercice pour chaque exercice
// obligatoire, TOUS doivent être acquis). `estModuleAcquis` est fourni par
// l'appelant (lit `mentorship_progression`, statut === 'acquis').
export function estNoeudAcquisDepuisProgression(
  noeud: NoeudMentorship | NoeudMentorshipPublic,
  estModuleAcquis: (moduleId: string) => boolean
): boolean {
  if (noeud.exercices && noeud.exercices.length > 0) {
    // Les outils "récupération" (respiration, système nerveux...) ne sont
    // jamais soumis à validation -- ce sont des outils santé à disposition,
    // pas des quêtes. Ils ne comptent donc pas dans la complétion du nœud.
    const exercicesValides = noeud.exercices.filter((ex) => ex.theme !== 'recuperation');
    if (exercicesValides.length === 0) return true;
    return exercicesValides.every((ex) => estModuleAcquis(moduleIdExercice(noeud, ex)));
  }
  return estModuleAcquis(noeud.id);
}

// XP d'un nœud à exercices indépendants : le total du nœud (xpMaxDuNoeud)
// est réparti à parts égales entre ses exercices obligatoires, + un bonus
// fixe par progression bonus validée (indépendant du nombre de progressions
// disponibles sur le nœud, pour rester simple à expliquer).
export function xpNoeudExercices(
  noeud: NoeudMentorship | NoeudMentorshipPublic,
  estModuleAcquis: (moduleId: string) => boolean
): number {
  // Les outils "récupération" ne sont jamais validables (pas de formulaire de
  // soumission) -- ils ne doivent donc jamais entrer dans le calcul du XP,
  // sous peine de rendre le 100% du nœud impossible à atteindre.
  const exercices = (noeud.exercices ?? []).filter((ex) => ex.theme !== 'recuperation');
  if (exercices.length === 0) return 0;
  const xpParExercice = xpMaxDuNoeud(noeud) / exercices.length;
  const nbAcquis = exercices.filter((ex) => estModuleAcquis(moduleIdExercice(noeud, ex))).length;
  const bonus = noeud.progressionBonus ?? [];
  const nbBonusAcquis = bonus.filter((ex) => estModuleAcquis(moduleIdExercice(noeud, ex))).length;
  return Math.round(xpParExercice * nbAcquis) + nbBonusAcquis * XP_PAR_PROGRESSION_BONUS_VALIDEE;
}

// Grille de niveaux par défaut — les seuils et les titres sont volontairement
// simples pour démarrer, à ajuster une fois que les vrais élèves progressent.
export const GRILLE_NIVEAUX = [
  { xpMin: 0, titre: 'Débutant' },
  { xpMin: 300, titre: 'Pratiquant régulier' },
  { xpMin: 900, titre: 'Pratiquant engagé' },
  { xpMin: 1800, titre: 'Praticien confirmé' },
  { xpMin: 3000, titre: 'Praticien avancé' },
  { xpMin: 5000, titre: 'Maître du Mouvement' },
] as const;

const XP_PAR_PALIER_NIVEAU = 300; // 1 niveau tous les 300 XP, indépendamment des titres ci-dessus

export function niveauGlobal(xpTotal: number): { niveau: number; titre: string; xpDansPalier: number; xpProchainPalier: number } {
  const niveau = 1 + Math.floor(xpTotal / XP_PAR_PALIER_NIVEAU);
  const titre = [...GRILLE_NIVEAUX].reverse().find((g) => xpTotal >= g.xpMin)?.titre ?? GRILLE_NIVEAUX[0].titre;
  const xpDansPalier = xpTotal % XP_PAR_PALIER_NIVEAU;
  return { niveau, titre, xpDansPalier, xpProchainPalier: XP_PAR_PALIER_NIVEAU };
}

// --- Courbe XP dans le temps -----------------------------------------------
// Reconstitue un vrai historique jour par jour à partir des dates déjà
// enregistrées (quiz_valide_le pour la part "partiellement acquis",
// reviewed_at pour le complément une fois "acquis", jour des défis
// quotidiens validés) — pas de données inventées.

export type PointCourbeXP = { jour: string; xp: number };

export function courbeXPParJour(
  progressionRows: { module_id: string; statut: string | null; quiz_valide_le: string | null; reviewed_at: string | null }[],
  defisRows: { jour: string }[],
  autresGains: { jour: string; xp: number }[] = [] // ex. XP de présence
): PointCourbeXP[] {
  const gainsParJour = new Map<string, number>();
  const ajouter = (jourISO: string | null, montant: number) => {
    if (!jourISO || montant <= 0) return;
    const jour = jourISO.slice(0, 10);
    gainsParJour.set(jour, (gainsParJour.get(jour) ?? 0) + montant);
  };

  for (const p of progressionRows) {
    const noeud = TOUS_LES_NOEUDS.find((n) => n.id === p.module_id);
    if (!noeud) continue;
    const partiel = xpGagneParNoeud(noeud, 'partiellement_acquis');
    if (p.quiz_valide_le) ajouter(p.quiz_valide_le, partiel);
    if (p.statut === 'acquis' && p.reviewed_at) ajouter(p.reviewed_at, xpGagneParNoeud(noeud, 'acquis') - partiel);
  }
  for (const d of defisRows) ajouter(d.jour, XP_BONUS_DEFI_QUOTIDIEN);
  for (const g of autresGains) ajouter(g.jour, g.xp);

  const jours = [...gainsParJour.keys()].sort();
  let cumule = 0;
  return jours.map((jour) => {
    cumule += gainsParJour.get(jour)!;
    return { jour, xp: cumule };
  });
}

// --- Flamme de nœud & badge élève (dépassement / progressions bonus) ------
//
// Flamme d'un nœud : % de `progressionBonus` validés (acquis) sur ce nœud
// précis, rapporté au nombre de progressions bonus disponibles pour ce
// nœud. Purement locale — ne dépend que de ce nœud.
//
// Badge élève : recalculé en continu à partir de TOUS les nœuds acquis de
// l'élève = % de ces nœuds acquis dont la flamme est Légendaire ou plus.
// Un seul nœud parfait ne suffit pas à décrocher un badge élevé — il faut
// répéter la performance sur plusieurs nœuds. Garde-fou : badge "Normal"
// tant que l'élève a moins de 3 nœuds acquis.

export type PalierFlamme = 'aucune' | 'normal' | 'epique' | 'legendaire' | 'mythique';

export const COULEUR_FLAMME: Record<PalierFlamme, string> = {
  aucune: 'transparent',
  normal: '#FFA500', // orange/jaune classique
  epique: '#8B5CF6', // violet — cohérent avec DOMAINE_COULEURS.figures
  legendaire: '#FFD700', // or
  mythique: 'linear-gradient(90deg, #FF3B30, #FF2D78, #8B5CF6)', // dégradé animé multicolore
};

const SEUIL_MIN_NOEUDS_ACQUIS_POUR_BADGE = 3;

// Calcule le % de progressions bonus acquises sur un nœud donné.
// `estAcquis` : fonction fournie par l'appelant, qui sait lire le statut
// d'un exercice donné (vient de `mentorship_progression`, clé
// `moduleIdExercice(noeud, exercice)`).
export function pourcentageFlammeNoeud(
  noeud: NoeudMentorship | NoeudMentorshipPublic,
  estAcquis: (moduleId: string) => boolean
): number {
  const bonus = noeud.progressionBonus ?? [];
  if (bonus.length === 0) return 0;
  const acquis = bonus.filter((ex) => estAcquis(moduleIdExercice(noeud, ex))).length;
  return acquis / bonus.length;
}

export function palierFlamme(pourcentage: number): PalierFlamme {
  if (pourcentage <= 0) return 'aucune';
  if (pourcentage < 0.5) return 'normal';
  if (pourcentage < 0.8) return 'epique';
  if (pourcentage < 1) return 'legendaire';
  return 'mythique';
}

// Est-ce qu'un nœud à exercices indépendants est acquis dans son ensemble ?
// (tous les exercices obligatoires acquis — la progression bonus ne compte pas).
export function noeudExercicesAcquis(
  noeud: NoeudMentorship | NoeudMentorshipPublic,
  estAcquis: (moduleId: string) => boolean
): boolean {
  const exercices = noeud.exercices ?? [];
  if (exercices.length === 0) return false;
  return exercices.every((ex) => estAcquis(moduleIdExercice(noeud, ex)));
}

// Badge global de l'élève à partir de la liste de ses nœuds acquis (déjà
// filtrés par l'appelant) et de leur % de flamme respectif.
export function badgeEleve(pourcentagesFlammeNoeudsAcquis: number[]): PalierFlamme {
  const total = pourcentagesFlammeNoeudsAcquis.length;
  if (total < SEUIL_MIN_NOEUDS_ACQUIS_POUR_BADGE) return 'normal';
  const nbLegendairePlus = pourcentagesFlammeNoeudsAcquis.filter((p) => palierFlamme(p) === 'legendaire' || palierFlamme(p) === 'mythique').length;
  const ratio = nbLegendairePlus / total;
  if (ratio < 0.3) return 'normal';
  if (ratio < 0.6) return 'epique';
  if (ratio < 0.9) return 'legendaire';
  return 'mythique';
}

// Déroulé de séance type (repris de "Cours collectif").
export const STRUCTURE_SEANCE = [
  { etape: 'Accueil & intention du jour', detail: 'Fixer une intention claire, rappeler la logique de progression.' },
  { etape: 'Conditionnement général & spécifique', detail: 'Général : armure organique full body — Spécifique : mobilité/renfo ciblés, drill technique.' },
  { etape: 'Travail des objectifs de séance', detail: 'Selon la phase et les acquis : assise, bipédie, quadrupédie...' },
  { etape: 'Exploration & liens', detail: 'Hand transitions, assemblage (selon temps et niveau).' },
  { etape: 'Challenge / jeu', detail: 'Interaction, adaptation, imprévu, mise en situation.' },
  { etape: 'Retour au calme / intégration', detail: 'Respiration, verbalisation, recentrage.' },
] as const;
