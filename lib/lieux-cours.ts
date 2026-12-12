// Les 4 spots de cours, tous à la Bastide, à quelques minutes à pied de Darwin.
// Coordonnées relevées sur Google Maps.
export type LieuCours = {
  id: string;
  nom: string;
  detail: string;
  lat: number;
  lng: number;
  couvert: boolean;
  lienMaps: string;
};

export const LIEUX_COURS: LieuCours[] = [
  {
    id: 'mpb',
    nom: 'Movement Practice Bordeaux',
    detail: 'Notre spot officiel, en extérieur, à côté du terrain de basket',
    lat: 44.8499632, lng: -0.5631951, couvert: false,
    lienMaps: 'https://maps.google.com/maps?cid=215946304255205238',
  },
  {
    id: 'puits',
    nom: 'Le Puits',
    detail: 'Sur les quais rive droite, à deux pas de Darwin',
    lat: 44.8480282, lng: -0.5647985, couvert: false,
    lienMaps: 'https://maps.google.com/maps?cid=16844804367163256165',
  },
  {
    id: 'street-workout',
    nom: 'Terrain de street workout',
    detail: 'Parc des Queyries, rive droite, près de Darwin — pour les cours de Calisthenics',
    lat: 44.8519451, lng: -0.5591586, couvert: false,
    lienMaps: 'https://maps.google.com/maps?cid=10514014790888327242',
  },
  {
    id: 'bivouac',
    nom: 'Le Bivouac — salle de yoga de Darwin',
    detail: 'Salle chauffée : cours de Handstand du mardi soir',
    lat: 44.849033, lng: -0.5608838, couvert: true,
    lienMaps: 'https://maps.google.com/maps?cid=8978930534969547986',
  },
];

// Lieu montré sur la carte SANS numéro : le repli à l'abri quand il pleut. Position du hangar estimée (en face du
// skatepark, à côté d'Emmaüs) : il n'a pas de fiche Google Maps.
export type RepereCarte = { id: string; nom: string; detail: string; lat: number; lng: number; type: 'abri' | 'repere'; lienMaps: string };

export const REPERES_CARTE: RepereCarte[] = [
  {
    id: 'hangar-58',
    nom: 'Hangar de la 58e',
    detail: "Repli à l'abri quand il pleut (non chauffé) — dans Darwin, en face du skatepark, à côté d'Emmaüs",
    lat: 44.84862, lng: -0.55942, type: 'abri',
    lienMaps: 'https://www.google.com/maps/search/?api=1&query=44.84862,-0.55942',
  },
];

// Pourquoi s'entraîner dehors : l'approche de Sylvain, en quelques mots.
export const TEXTE_BIENFAITS_EXTERIEUR =
  "Pourquoi dehors ? S'entraîner au grand air, c'est mieux oxygéner le corps pendant l'effort, profiter de la lumière naturelle et du soleil quand il est là (vitamine D, meilleur rythme de sommeil), et s'habituer au froid et aux conditions du moment, ce qui renforce le corps et soutient les défenses immunitaires. Une façon de compenser en partie les heures passées enfermés, à la lumière artificielle.";

export const TEXTE_EXTERIEUR =
  "La plupart des cours (environ 90 %) se déroulent en extérieur. Quand il pleut, on s'entraîne à l'abri sous le hangar de la 58e, dans Darwin, mais pas dans un lieu chauffé. Seul le cours de Handstand du mardi soir a lieu en salle chauffée, au Bivouac.";
