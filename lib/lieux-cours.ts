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
    detail: 'Darwin écosystème, 87 quai des Queyries — point de rendez-vous principal',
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
    detail: 'Parc des Queyries, rive droite, près de Darwin',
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

export const TEXTE_EXTERIEUR =
  "La plupart des cours (environ 90 %) se déroulent en extérieur. Quand il pleut, on s'entraîne à l'abri, mais pas dans un lieu chauffé. Seul le cours de Handstand du mardi soir a lieu en salle chauffée, au Bivouac.";
