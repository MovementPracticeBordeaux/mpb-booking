'use client';

import { useState, useMemo, useRef, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Quote, Brain, Flame, Zap, Moon, Wind, HeartPulse, Heart, Eye, LifeBuoy, Mountain, Play, BookOpen, NotebookText, Wrench, ChevronRight, Video, Send, Lock, Clock, Check, X, Lightbulb, FlaskConical, Target, Home, Route, BarChart3, CalendarCheck, Sparkles, Dumbbell, TrendingUp, MessagesSquare, Plus, ListChecks, Repeat, ChevronDown } from 'lucide-react';
import { RoutinesFondamentales, useRoutinesPretes, COULEUR_ROUTINES } from './RoutinesFondamentales';
import { useEspace, ouvrirEspace, cadreNeon, CLASSE_FLUX, STYLE_CLIGNOTE, Espace, EnTeteEspace, Pastille, COULEUR_ESPACE } from './Espace';
import { CADRE_VERRE_OPAQUE } from './charte';
import Celebration from './Celebration';
import { objectifCourt, type DetailsVideo } from './SeanceDuJour';
import { useSeancePerso } from './ajouts-seance';
import { ControleEtat, useFormats } from './Formats';
import { estPassif } from '@/lib/mentorship-seance';
import {
  ORDRE_DOMAINES,
  DOMAINE_LABELS,
  DOMAINE_COULEURS,
  DOMAINE_ACCROCHES,
  COULEUR_TRONC,
  COULEUR_FLAMME,
  Domaine,
  DomaineOuTronc,
  NoeudMentorshipPublic,
  ExerciceMentorship,
  FragmentTheorie,
  PalierFlamme,
  estNoeudAcquisDepuisProgression,
  moduleIdExercice,
  pourcentageFlammeNoeud,
  palierFlamme,
  badgeEleve,
} from '@/lib/mentorship-modules';
import { COULEURS, GRADIENT, GRADIENT_TEXTE, POLICE_DISPLAY, POLICE_CORPS } from '@/lib/theme';
import { soumettreVideo, repondreQCM, corrigerQCM, soumettreVideoExercice, activerArmureAcceleree, type ResultatQCM } from './actions';
import ChecklistNoeud from './ChecklistNoeud';
import JournalDuNoeud from './JournalDuNoeud';
import JournalComplet from './JournalComplet';
import SuiviPerf, { usePerfs, NOTE_4090 } from './SuiviPerf';
import { estPerfVolume } from '@/lib/mentorship-circuit';
import { BoutonBlocage, useBlocages } from './Blocages';
import EnvoiVideo from './EnvoiVideo';
import { VideoDirecte } from './VideoDirecte';
import SeanceDuJour, { type ProgressionEtape, useDureeSeance, type ElementSeance, type InfosCycle } from './SeanceDuJour';
import { BoutonCoeur, useCoeurs } from './Coeurs';
import GuideMentorat, { CLE_GUIDE_VU } from './GuideMentorat';
import { ongletsVisibles, aDecouvrirPlusLoin, DEVOILEMENT, type Avancement } from '@/lib/mentorship-devoilement';
import BilanEntreeForm from './BilanEntreeForm';
import PostIts, { type PostIt as PostItType } from './PostIts';
import { motsDuCoach, brancheDelaissee, MOTS_DU_COACH_VALIDES, type DonneesCoach } from '@/lib/mentorship-coach';
import { profilSolide, type BilanEntree, type Qualite } from '@/lib/mentorship-bilan-entree';
import { jourParisAujourdhui, jourParis, XP_PRIORITE_TENUE } from '@/lib/mentorship-engagement';
import { resultatsSemblentOk } from '@/lib/mentorship-validation';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { phraseDuJour } from '@/lib/mentorship-phrases';
import { BIBLIOGRAPHIE, INTRO_BIBLIOGRAPHIE } from '@/lib/mentorship-bibliographie';
import RevisionDuJour, { type QuestionRevision } from './RevisionDuJour';
import type { Badge } from '@/lib/mentorship-engagement';
import type { StatsProgression } from '@/lib/stats-progression';

type Progression = {
  module_id: string;
  statut: 'en_attente' | 'acquis' | 'refuse' | null;
  quiz_reussi: boolean;
  quiz_score: number | null;
  video_url: string | null;
  commentaire_coach: string | null;
  premiere_video_url: string | null;
  premiere_video_date: string | null;
};
type StatutAffiche = 'locked' | 'unlocked' | 'qcm_reussi' | 'en_attente' | 'acquis' | 'refuse';
type EntreeBilan = {
  domaine: string;
  exercice_ou_theme: string;
  statut: 'acquis' | 'en_cours' | 'difficulte_recurrente';
  commentaire: string | null;
  updated_at: string;
};
type Niveau = { niveau: number; titre: string; xpDansPalier: number; xpProchainPalier: number };

// Espace Messages : fermé d'office, il clignote s'il y a un message nouveau
// (ou jamais ouvert), cadre néon comme les autres espaces.
function EspaceMessages({ postIts }: { postIts: PostItType[] }) {
  const { ouvert, basculer, aVoir } = useEspace('mentorat-espace-messages', postIts.map((p) => p.id).join('|'));
  const entete = (badge?: React.ReactNode) => (
    <button type="button" aria-expanded={ouvert} aria-label={`Messages : ${ouvert ? 'replier' : 'déplier'}${aVoir ? ' (à voir)' : ''}`} onClick={basculer}
      style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: 'inherit' }}>
      <EnTeteEspace icone={<MessagesSquare size={21} />} couleur={COULEUR_ESPACE.messages} titre="Messages" sansMarge={!ouvert}
        badge={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{badge}<ChevronDown size={20} color={COULEURS.texteAtt} style={{ transform: ouvert ? 'rotate(180deg)' : 'none' }} /></span>} />
    </button>
  );
  return (
    <section data-guide="messages" className={aVoir ? `${CLASSE_FLUX} mpb-espace-a-voir` : CLASSE_FLUX}
      style={{ ['--neon' as string]: '#8B5CF6', borderRadius: 16, padding: '14px 14px 10px', ...cadreNeon(COULEUR_ESPACE.messages, true) }}>
      <style dangerouslySetInnerHTML={{ __html: STYLE_CLIGNOTE }} />
      {ouvert
        ? <PostIts items={postIts} entete={(nonLus) => entete(nonLus > 0 ? <Pastille couleur={COULEUR_ESPACE.messages}>{nonLus} nouveau{nonLus > 1 ? 'x' : ''}</Pastille> : undefined)} />
        : <div style={{ paddingBottom: 4 }}>{entete(<Pastille couleur={COULEUR_ESPACE.messages}>{postIts.length}</Pastille>)}</div>}
    </section>
  );
}

// Coordonnées en pourcentage (0-100), façon "racine en bas, branches en
// haut" : le tronc descend jusqu'à la base, les 5 branches partent de son
// sommet et s'élèvent plus haut encore.
const BRANCH_LEVEL_Y: Record<1 | 2 | 3, number> = { 3: 5, 2: 21, 1: 38 };
const TRUNK_X = 50;
// Armure organique en triangle (niveau 3 en haut, alimente les branches ;
// niveaux 1 et 2 en bas à gauche/droite) plutôt qu'empilée sur 3 étages --
// nettement moins de hauteur utilisée. Le point du niveau 3 ne bouge pas
// (50,62) : c'est là que convergent déjà les 5 courbes de branches.
const TRUNK_POS: Record<1 | 2 | 3, { x: number; y: number }> = {
  3: { x: TRUNK_X, y: 62 },
  1: { x: TRUNK_X - 12, y: 76 },
  2: { x: TRUNK_X + 12, y: 76 },
};
const BRANCH_X: Record<Domaine, number> = { connexion: 10, flexibilite: 30, force: 50, figures: 70, locomotion: 90 };

// Mélange une couleur hex vers le blanc (t=0 -> couleur pure, t=1 -> blanc) :
// utilisé pour le cœur pâle "néon" des traits et des nœuds, toujours teinté
// de la couleur de thème plutôt qu'un blanc plat.
function eclaircir(hex: string, t: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const nr = Math.round(r + (255 - r) * t), ng = Math.round(g + (255 - g) * t), nb = Math.round(b + (255 - b) * t);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

// Tracé d'un segment de ligne : droit si la branche est alignée avec le
// tronc (force, x=50), sinon courbe arrondie en S vers le point de jonction
// -- même principe que le prototype (contrôles proportionnels au décalage
// horizontal).
function tracePath(x: number, y1: number, y2: number, cx: number): string {
  if (x === cx) return `M ${x} ${y1} L ${x} ${y2}`;
  const midY = y1 + (y2 - y1) * 0.55;
  const endY = y2 - (y2 - y1) * 0.15;
  const endX = cx + (x - cx) * 0.15;
  return `M ${x} ${y1} C ${x} ${midY}, ${endX} ${endY}, ${cx} ${y2}`;
}

const STATUT_META: Record<Exclude<StatutAffiche, 'unlocked' | 'locked'>, { label: string; fill: string; border: string; dash?: string }> = {
  qcm_reussi: { label: 'QCM validé — vidéo à envoyer', fill: `linear-gradient(${COULEURS.surfaceForte}, ${COULEURS.surfaceForte}), ${COULEURS.fond}`, border: '#FF8A00' },
  en_attente: { label: 'Vidéo envoyée — en attente', fill: `linear-gradient(${COULEURS.surfaceForte}, ${COULEURS.surfaceForte}), ${COULEURS.fond}`, border: '#FFC24B', dash: '3 3' },
  refuse: { label: 'À retravailler', fill: `linear-gradient(rgba(255,107,107,0.12), rgba(255,107,107,0.12)), ${COULEURS.fond}`, border: '#ff6b6b' },
  acquis: { label: 'Acquis', fill: '', border: '' },
};

// Fond systématiquement OPAQUE (fond de page + teinte de branche en
// surcouche) : les nœuds sont posés sur les traits de l'arbre (dessinés
// dans le SVG juste en-dessous), un fond translucide les laisserait
// traverser visuellement par le trait.
function metaPour(statut: StatutAffiche, couleurBranche: string) {
  if (statut === 'locked') return { label: 'Verrouillé', fill: `linear-gradient(${couleurBranche}14, ${couleurBranche}14), ${COULEURS.fond}`, border: `${couleurBranche}55` };
  if (statut === 'unlocked') return { label: 'Débloqué', fill: COULEURS.fond, border: couleurBranche };
  if (statut === 'acquis') return { label: 'Acquis', fill: couleurBranche, border: couleurBranche };
  return STATUT_META[statut];
}

// --- Pictogrammes simplifiés par domaine ---------------------------------
// Volontairement minimalistes (Sylvain remplacera par ses propres visuels
// plus tard) : un symbole simple par domaine, dessiné en trait.
// Lien vers l'outil dédié de chaque branche, affiché dans l'accordéon
// "Outil" de la vue chemin. Toutes les branches n'ont pas encore le leur.
const OUTIL_PAR_BRANCHE: Partial<Record<Domaine, { href: string; label: string }>> = {
  force: { href: '/mentorship/outils/force', label: 'Outil Force — minuteur EMOM / intervalles' },
  locomotion: { href: '/mentorship/outils/locomotion', label: 'Outil Locomotion — combinaisons + métronome' },
};

// Comparaison de la première vidéo jamais soumise sur un module (nœud ou
// exercice) avec la plus récente — deux boutons qui ouvrent chacun le
// lecteur vidéo existant. Rien à comparer si une seule vidéo a été soumise
// à ce jour (première = dernière).
function ComparaisonVideo({
  titre, premiereUrl, premiereDate, derniereUrl, onOuvrir,
}: {
  titre: string;
  premiereUrl: string;
  premiereDate: string | null;
  derniereUrl: string | null;
  onOuvrir: (url: string, titre: string) => void;
}) {
  const memeVideo = !derniereUrl || derniereUrl === premiereUrl;
  return (
    <div>
      <p style={{ fontSize: 13, fontWeight: 600, margin: '0 0 8px', color: COULEURS.texte }}>{titre}</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => onOuvrir(premiereUrl, `${titre} — première vidéo`)}
          style={{ flex: '1 1 140px', textAlign: 'left', padding: '10px 12px', borderRadius: 10, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surfaceForte, cursor: 'pointer' }}
        >
          <span style={{ display: 'block', fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.4 }}>Première vidéo</span>
          <span style={{ display: 'block', fontSize: 13, color: '#f0a', marginTop: 2 }}>
            ▶ {premiereDate ? new Date(premiereDate).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: 'numeric' }) : 'Voir'}
          </span>
        </button>
        {!memeVideo && (
          <button
            type="button"
            onClick={() => onOuvrir(derniereUrl!, `${titre} — dernière vidéo`)}
            style={{ flex: '1 1 140px', textAlign: 'left', padding: '10px 12px', borderRadius: 10, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surfaceForte, cursor: 'pointer' }}
          >
            <span style={{ display: 'block', fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.4 }}>Dernière vidéo</span>
            <span style={{ display: 'block', fontSize: 13, color: '#9ef29e', marginTop: 2 }}>▶ Voir</span>
          </button>
        )}
      </div>
      {memeVideo && (
        <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>
          Une seule vidéo soumise pour l'instant — soumets-en une nouvelle plus tard pour voir ta progression.
        </p>
      )}
    </div>
  );
}

function Pictogramme({ domaine, taille = 12, couleur }: { domaine: DomaineOuTronc; taille?: number; couleur: string }) {
  const props = { width: taille, height: taille, viewBox: '0 0 24 24', fill: 'none', stroke: couleur, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (domaine) {
    case 'force':
      // Éclair -- le même symbole que celui utilisé pour les exercices de
      // type "force" (IconeExercice), pour une cohérence totale entre
      // l'en-tête de branche et les exercices qui la composent.
      return <svg {...props} fill={couleur} stroke="none"><polygon points="13,2 4,14 11,14 10,22 20,10 12,10 13,2" /></svg>;
    case 'flexibilite':
      // Jeune pousse : tige + deux feuilles symétriques -- plus simple et
      // plus lisible qu'un bambou détaillé à cette taille.
      return (
        <svg {...props}>
          <path d="M12 20V12" />
          <path d="M12 12c0-3.8-2.8-6-6.5-6c0.4 3.8 2.9 6.2 6.5 6z" fill={couleur} stroke="none" />
          <path d="M12 12c0-3.8 2.8-6 6.5-6c-0.4 3.8-2.9 6.2-6.5 6z" fill={couleur} stroke="none" />
        </svg>
      );
    case 'locomotion':
      // Vague (flow, déplacement) -- plus juste qu'une tête de singe pour
      // "déplacement, flow et créativité".
      return (
        <svg {...props}>
          <path d="M3 7.5c1.5-2 3-2 4.5 0s3 2 4.5 0s3-2 4.5 0s3 2 4.5 0" />
          <path d="M3 12.5c1.5-2 3-2 4.5 0s3 2 4.5 0s3-2 4.5 0s3 2 4.5 0" />
          <path d="M3 17.5c1.5-2 3-2 4.5 0s3 2 4.5 0s3-2 4.5 0s3 2 4.5 0" />
        </svg>
      );
    case 'connexion':
      return <svg {...props}><circle cx="6" cy="6" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="12" cy="18" r="2" /><path d="M8 6h8M7 8l4 8M17 8l-4 8" /></svg>;
    case 'figures':
      return <svg {...props}><path d="M12 2l2.5 6.5L21 9l-5 4.5L17.5 21 12 17l-5.5 4L8 13.5 3 9l6.5-.5z" /></svg>;
    case 'tronc':
    default:
      return <svg {...props}><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z" /></svg>;
  }
}

// Icônes vectorielles pour le panneau de nœud (exercices, thèmes,
// récupération) -- une vraie bibliothèque (lucide-react) plutôt que des
// dessins à la main ou des emoji Unicode : rendu net, cohérent, et
// recolorable partout, ce qu'un emoji ne permet pas. 'objectifs' est la
// seule composée à la main (cible + flèche plantée), lucide n'ayant pas
// cette combinaison précise -- basée sur les mêmes cercles que son icône
// Target, avec une flèche ajoutée par-dessus.
type TypeIcone = 'force' | 'mobilite' | 'recuperation-nuit' | 'recuperation-souffle' | 'objectifs' | 'recuperation-coeur' | 'reference' | 'sommet' | 'jouer' | 'theorie' | 'journal' | 'outil' | 'video';

function IconeExercice({ type, taille = 16, couleur }: { type: TypeIcone; taille?: number; couleur: string }) {
  const commun = { size: taille, color: couleur, strokeWidth: 1.8 };
  switch (type) {
    case 'force': return <Zap {...commun} />;
    case 'mobilite':
      // Mêmes feuilles que le symbole de la branche Flexibilité (pas des
      // traces de pas) -- un exercice de mobilité dans l'armure organique
      // doit se reconnaître au même symbole que la branche correspondante.
      return (
        <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20V12" />
          <path d="M12 12c0-3.8-2.8-6-6.5-6c0.4 3.8 2.9 6.2 6.5 6z" fill={couleur} stroke="none" />
          <path d="M12 12c0-3.8 2.8-6 6.5-6c-0.4 3.8-2.9 6.2-6.5 6z" fill={couleur} stroke="none" />
        </svg>
      );
    case 'recuperation-nuit': return <Moon {...commun} />;
    case 'recuperation-souffle': return <Wind {...commun} />;
    case 'recuperation-coeur': return <HeartPulse {...commun} />;
    case 'reference': return <Eye {...commun} />;
    case 'sommet': return <Mountain {...commun} />;
    case 'jouer': return <Play {...commun} fill={couleur} />;
    case 'theorie': return <BookOpen {...commun} fill={couleur} fillOpacity={0.35} />;
    case 'journal': return <NotebookText {...commun} fill={couleur} fillOpacity={0.35} />;
    case 'outil': return <Wrench {...commun} />;
    case 'video': return <Video {...commun} />;
    case 'objectifs':
      return (
        <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.5" /><circle cx="12" cy="12" r="2" fill={couleur} />
          <path d="M12 12 19 5" /><path d="M19 5h-3.5M19 5v3.5" />
        </svg>
      );
  }
}

// Fond des cartes du dashboard (Compétences, XP, Progression, Entraînement
// du jour) : légèrement plus clair que COULEURS.surface par défaut, pour
// qu'elles se distinguent mieux du fond de page presque noir.
const FOND_CARTE = 'rgba(255,255,255,0.055)';
const BORDURE_CARTE = 'rgba(255,255,255,0.16)';

// Bordure "structure" bleutée pour les cartes du panneau de nœud
// (Objectifs, chaque ligne d'exercice, barre d'onglets) -- le rose/la
// couleur du thème reste réservée aux accents actifs (icônes, liens,
// progression), pas au cadre des cartes elles-mêmes.
// Palette exacte du panneau de nœud (fournie par Sylvain, extraite du
// modèle graphique) -- pas la palette générale du site, spécifique à cette
// zone. Magenta = progression/objectifs, cyan = récupération/santé, vert =
// validé. Les cadres des cartes restent en bleu nuit/interface (structure),
// jamais dans la couleur d'accent elle-même.
const MAGENTA = '#E51CBA';
const MAGENTA_NEON = '#FF00BE';
const CYAN = '#029FD6';
const VERT_VALIDATION = '#00FF91';
// Charte sobre (Sylvain, 10/12/2026) : surfaces nuit, traits argentés translucides.
const BLEU_NUIT = '#12131b';
const BLEU_INTERFACE = 'rgba(220,215,255,0.16)';
const BORDURE_PANNEAU = 'rgba(220,215,255,0.14)';

const PALIER_LABEL: Record<PalierFlamme, string> = {
  aucune: '', normal: 'Normal', epique: 'Épique', legendaire: 'Légendaire', mythique: 'Mythique',
};

// Petit badge flamme animé, superposé en coin d'un nœud (palier local) ou
// affiché dans l'en-tête XP (palier global de l'élève).
function IconeFlamme({ palier }: { palier: PalierFlamme }) {
  if (palier === 'aucune') return null;
  const mythique = palier === 'mythique';
  const couleur = COULEUR_FLAMME[palier];
  return (
    <span
      aria-hidden
      title={`Flamme ${PALIER_LABEL[palier]}`}
      style={{
        position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2,
        background: mythique ? 'linear-gradient(270deg, #FF3B30, #FF2D78, #8B5CF6, #FF3B30)' : '#161618',
        backgroundSize: mythique ? '400% 100%' : undefined,
        animation: mythique ? 'flame-shift 3s linear infinite' : 'pulse-noeud 2.4s ease-in-out infinite',
        border: `1.5px solid ${mythique ? 'transparent' : couleur}`,
        boxShadow: `0 0 5px ${mythique ? '#FF2D78' : couleur}`,
      }}
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill={mythique ? '#fff' : couleur}>
        <path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 002.5 2.5z" />
      </svg>
    </span>
  );
}

// Cadre luminescent de la boîte XP, selon le badge de dépassement de
// l'élève. 'normal'/'aucune' = pas d'effet (peu de nœuds acquis, rien à
// mettre en avant) — l'effet monte en intensité avec le palier.
const CADRE_BADGE: Record<PalierFlamme, { border: string; boxShadow: string; anime?: string }> = {
  aucune: { border: '', boxShadow: '' },
  normal: { border: '', boxShadow: '' },
  epique: { border: '#8B5CF6', boxShadow: '0 0 14px #8B5CF680' },
  legendaire: { border: '#FFD700', boxShadow: '0 0 16px #FFD70080' },
  mythique: { border: '#FF2D78', boxShadow: '0 0 10px #FF3B30bb, 0 0 20px #FF2D78bb, 0 0 32px #8B5CF6aa', anime: 'glow-acquis 2.4s ease-in-out infinite' },
};

// --- En-tête XP / niveau — compact, avec titre du pratiquant et barre vers le niveau suivant --
function EnTeteXP({ xpTotal, niveau, badge }: { xpTotal: number; niveau: Niveau; badge?: PalierFlamme }) {
  const cadre = CADRE_BADGE[badge ?? 'aucune'];
  const aCadre = cadre.border !== '';
  return (
    <div style={{
      background: FOND_CARTE, borderRadius: 12, padding: '14px 16px', minWidth: 150,
      border: `1px solid ${aCadre ? cadre.border : BORDURE_CARTE}`,
      boxShadow: aCadre ? cadre.boxShadow : 'none',
      animation: cadre.anime,
      transition: 'box-shadow 0.6s ease, border-color 0.6s ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="url(#flamme)" style={{ flexShrink: 0 }}>
          <defs>
            <linearGradient id="flamme" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF3B30" /><stop offset="100%" stopColor="#FF8A00" />
            </linearGradient>
          </defs>
          <path d="M8.5 15.5A3 3 0 0012 12.5c0-1.5-.6-2.4-1.2-3.6-1.3-2.6-.3-4.9 2.4-7.2.6 3 2.4 5.9 4.8 7.8 2.4 1.9 3.6 4.2 3.6 6.6a8.4 8.4 0 11-16.8 0c0-1.4.5-2.75 1.2-3.6a3 3 0 003 3z" />
        </svg>
        <p style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, color: COULEURS.texte, whiteSpace: 'nowrap' }}>{xpTotal.toLocaleString('fr-FR')} XP</p>
      </div>
      <p style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 17, letterSpacing: 0.3, color: '#ff00aa' }}>Niveau {niveau.niveau}</p>
      <p style={{ margin: '1px 0 8px', fontSize: 11, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{niveau.titre}</p>
      <div style={{ height: 5, borderRadius: 3, background: COULEURS.surfaceForte, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(niveau.xpDansPalier / niveau.xpProchainPalier) * 100}%`, background: 'linear-gradient(90deg,#FF3B30,#8B5CF6)', borderRadius: 3 }} />
      </div>
      <p style={{ margin: '4px 0 0', fontSize: 10, color: COULEURS.texteFaible }}>{niveau.xpDansPalier}/{niveau.xpProchainPalier} XP avant le niveau {niveau.niveau + 1}</p>
      {aCadre && (
        <p style={{ margin: '8px 0 0', fontSize: 10, color: cadre.border, textAlign: 'right', fontWeight: 600, letterSpacing: 0.3 }}>
          Dépassement {PALIER_LABEL[badge!]}
        </p>
      )}
    </div>
  );
}

// --- Courbe XP dans le temps ------------------------------------------------
// Aperçu illustratif utilisé tant qu'il n'y a pas encore de vrais points sur
// plusieurs jours différents — clairement marqué "Exemple" pour ne jamais
// être confondu avec une vraie progression.
const COURBE_EXEMPLE: { jour: string; xp: number }[] = [
  { jour: '01', xp: 30 }, { jour: '03', xp: 100 }, { jour: '04', xp: 145 },
  { jour: '07', xp: 210 }, { jour: '09', xp: 290 }, { jour: '10', xp: 310 },
  { jour: '13', xp: 420 }, { jour: '14', xp: 510 },
];

// Petit graphique en barres pour le volume Force / temps de tenue Figures,
// par semaine ou par mois — plus lisible qu'une courbe pour des totaux
// discrets période par période.
function BarresVolume({
  points, formatValeur, formatPeriode, couleur,
}: {
  points: { periode: string; total: number }[];
  formatValeur: (v: number) => string;
  formatPeriode: (p: string) => string;
  couleur: string;
}) {
  if (points.length === 0) {
    return <p style={{ fontSize: 12, color: COULEURS.texteFaible }}>Pas encore de données pour cette période.</p>;
  }
  const max = Math.max(...points.map((p) => p.total), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 90 }}>
      {points.map((p) => (
        <div key={p.periode} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 9, color: COULEURS.texteFaible }}>{p.total > 0 ? formatValeur(p.total) : ''}</span>
          <div style={{
            width: '100%', maxWidth: 28, borderRadius: '4px 4px 0 0',
            height: Math.max(3, (p.total / max) * 56),
            background: couleur, opacity: p.total > 0 ? 0.85 : 0.15,
          }} />
          <span style={{ fontSize: 9, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{formatPeriode(p.periode)}</span>
        </div>
      ))}
    </div>
  );
}

function mmss(totalSecondes: number): string {
  const m = Math.floor(totalSecondes / 60);
  const s = Math.floor(totalSecondes % 60);
  return m > 0 ? `${m}min${s > 0 ? s : ''}` : `${s}s`;
}

// Petite liste classée (points forts/faibles) — nom + valeur affichée à droite.
function ListeClassement({ items, couleur }: { items: { nom: string; valeur: string }[]; couleur: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map((it) => (
        <div key={it.nom} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
          <span style={{ color: COULEURS.texte }}>{it.nom}</span>
          <span style={{ color: couleur, fontWeight: 600, flexShrink: 0, marginLeft: 8 }}>{it.valeur}</span>
        </div>
      ))}
    </div>
  );
}

function CourbeXP({ points }: { points: { jour: string; xp: number }[] }) {
  const exemple = points.length < 2;
  const recents = (exemple ? COURBE_EXEMPLE : points).slice(-14);
  const svgW = 600, svgH = 220, padG = 36, padD = 12, padH = 16, padB = 28;
  const maxXP = Math.max(...recents.map((p) => p.xp));
  const coords = recents.map((p, i) => ({
    x: recents.length > 1 ? padG + (i / (recents.length - 1)) * (svgW - padG - padD) : svgW / 2,
    y: padH + (1 - p.xp / maxXP) * (svgH - padH - padB),
    ...p,
  }));
  const aire = `M ${coords[0].x} ${svgH - padB} ` + coords.map((c) => `L ${c.x} ${c.y}`).join(' ') + ` L ${coords[coords.length - 1].x} ${svgH - padB} Z`;
  const ligne = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  return (
    <div style={{ position: 'relative' }}>
      {exemple && (
        <span style={{ position: 'absolute', top: 0, right: 0, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', color: COULEURS.texteFaible, border: `1px solid ${COULEURS.bordure}`, borderRadius: 999, padding: '2px 8px' }}>
          Exemple
        </span>
      )}
      <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block', opacity: exemple ? 0.55 : 1 }}>
        <defs>
          <linearGradient id="aire-xp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff00aa" stopOpacity="0.35" /><stop offset="100%" stopColor="#ff00aa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padG} y1={svgH - padB} x2={svgW - padD} y2={svgH - padB} stroke={COULEURS.bordure} strokeWidth={1} />
        <path d={aire} fill="url(#aire-xp)" />
        <path d={ligne} fill="none" stroke="#ff00aa" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={exemple ? '6 5' : undefined} />
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r={3.5} fill="#ff00aa" />
            {!exemple && (i === coords.length - 1 || i === 0) && <text x={c.x} y={c.y - 10} fontSize={12} fill={COULEURS.texte} textAnchor="middle">{c.xp} XP</text>}
            {!exemple && (
              <text x={c.x} y={svgH - 8} fontSize={10} fill={COULEURS.texteFaible} textAnchor="middle">
                {new Date(c.jour + 'T12:00:00Z').toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' })}
              </text>
            )}
          </g>
        ))}
      </svg>
      {exemple && (
        <p style={{ fontSize: 12, color: COULEURS.texteFaible, lineHeight: 1.6, marginTop: 8 }}>
          Aperçu à quoi ressemblera ta courbe — la vraie apparaît dès que tu gagnes des points sur plusieurs jours différents (QCM réussi, vidéo validée, entraînement du jour coché).
        </p>
      )}
    </div>
  );
}

// --- Petit menu d'onglets — pour du contenu qui n'est PAS déjà sur le
// dashboard (le dashboard lui-même reste tout sur un seul écran) ----------
type Onglet = 'arbre' | 'parcours' | 'theorie' | 'seances' | 'journal' | 'outils' | 'validation' | 'progression';
const ONGLETS: { id: Onglet; label: string; icone: (c: string) => React.ReactNode }[] = [
  { id: 'arbre', label: 'Tableau de bord', icone: (c) => <path d="M12 2l3 6h-2l3 6h-2l3 6H7l3-6H8l3-6H9l3-6z" stroke={c} strokeWidth={1.6} fill="none" strokeLinejoin="round" /> },
  { id: 'theorie', label: 'Théorie', icone: (c) => <><path d="M4 5a2 2 0 012-2h9v18H6a2 2 0 01-2-2V5z" stroke={c} strokeWidth={2} fill="none" /><path d="M9 8h6M9 12h6" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></> },
  { id: 'seances', label: 'Séances', icone: (c) => <><rect x="4" y="5" width="16" height="15" rx="2" stroke={c} strokeWidth={2} fill="none" /><path d="M4 9h16M8 3v4M16 3v4" stroke={c} strokeWidth={2} strokeLinecap="round" /></> },
  { id: 'journal', label: 'Journal', icone: (c) => <><rect x="4" y="3" width="16" height="18" rx="2" stroke={c} strokeWidth={2} fill="none" /><path d="M8 8h8M8 12h8M8 16h5" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></> },
  { id: 'outils', label: 'Outils', icone: (c) => <path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.3 2.3-2-2z" stroke={c} strokeWidth={1.6} fill="none" strokeLinejoin="round" /> },
  { id: 'validation', label: 'Validation', icone: (c) => <><rect x="3" y="6" width="18" height="13" rx="2" stroke={c} strokeWidth={2} fill="none" /><path d="M3 8l9 6 9-6" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></> },
];

// --- Bandeau XP permanent, au-dessus des onglets ---------------------------
// Toujours visible quel que soit l'onglet : XP, niveau et titre du
// pratiquant, barre vers le niveau suivant. Le détail reste dans Progression.
function BandeauXP({ xpTotal, niveau, actif, serie, onOuvrir, large }: { xpTotal: number; niveau: Niveau; actif: boolean; serie: { semaines: number; activeCetteSemaine: boolean }; onOuvrir: () => void; large?: boolean }) {
  const pct = Math.max(0, Math.min(100, (niveau.xpDansPalier / niveau.xpProchainPalier) * 100));
  return (
    // Compact et calé à droite, comme un badge de statut : il reste visible
    // sur tous les onglets sans occuper toute la largeur.
    <div style={large ? { display: 'flex' } : { flex: '0 0 auto', display: 'flex', justifyContent: 'flex-end', marginLeft: 'auto', padding: '4px 0' }}>
      <button
        type="button" onClick={onOuvrir} aria-label="Voir ma progression"
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: large ? '100%' : 236, maxWidth: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', background: actif ? 'rgba(255,0,170,0.10)' : FOND_CARTE, border: `1px solid ${actif ? '#ff00aa' : BORDURE_CARTE}`, borderRadius: 12, padding: '6px 10px' }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
          <defs>
            <linearGradient id="flamme-bandeau" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF3B30" /><stop offset="100%" stopColor="#FF8A00" />
            </linearGradient>
          </defs>
          <path fill="url(#flamme-bandeau)" d="M8.5 15.5A3 3 0 0012 12.5c0-1.5-.6-2.4-1.2-3.6-1.3-2.6-.3-4.9 2.4-7.2.6 3 2.4 5.9 4.8 7.8 2.4 1.9 3.6 4.2 3.6 6.6a8.4 8.4 0 11-16.8 0c0-1.4.5-2.75 1.2-3.6a3 3 0 003 3z" />
        </svg>
        <span style={{ flexGrow: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, color: COULEURS.texte, whiteSpace: 'nowrap' }}>{xpTotal.toLocaleString('fr-FR')} XP</span>
            {/* Pas de « Niveau N » ici : le mot est réservé aux niveaux de l'arbre. */}
            <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 13, color: '#ff00aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{niveau.titre}</span>
          </span>
          <span style={{ display: 'block', height: 4, borderRadius: 2, background: COULEURS.surfaceForte, overflow: 'hidden', marginTop: 5 }}>
            <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg,#FF3B30,#8B5CF6)', borderRadius: 2 }} />
          </span>
          <span style={{ display: 'block', fontSize: 10.5, color: COULEURS.texteFaible, marginTop: 3 }}>
            {(niveau.xpProchainPalier - niveau.xpDansPalier).toLocaleString('fr-FR')} XP avant le prochain rang
          </span>
        </span>
      </button>
    </div>
  );
}

// Un onglet « à signaler » clignote doucement avec une pastille (ex. Théorie
// tant que le QCM du niveau en cours n'est pas réussi). Pas d'animation pour
// qui a demandé à réduire les animations dans son système.
// Dévoilement progressif : l'élève ne voit que les onglets débloqués (avec
// « Nouveau » tant qu'il ne les a pas ouverts) ; l'admin voit tout, les
// onglets encore masqués pour l'élève en grisé.
function MenuOnglets({ actif, onChange, aSignaler, visibles, nouveaux, admin }: {
  actif: Onglet; onChange: (o: Onglet) => void; aSignaler?: Onglet | null;
  visibles: Set<Onglet>; nouveaux: Set<Onglet>; admin: boolean;
}) {
  return (
    <div style={{ display: 'flex', gap: 2, overflowX: 'auto', flex: '1 1 auto', minWidth: 0, alignSelf: 'stretch' }}>
      <style dangerouslySetInnerHTML={{ __html: `@keyframes mpbSignal { 0%, 100% { color: #ff00aa; text-shadow: 0 0 0 transparent; } 50% { color: #ffffff; text-shadow: 0 0 10px #ff00aa; } }
        .mpb-signal { animation: mpbSignal 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .mpb-signal { animation: none; color: #ff00aa !important; } }` }} />
      {ONGLETS.filter((o) => admin || visibles.has(o.id)).map((o) => {
        const est = o.id === actif;
        const masque = !visibles.has(o.id);
        const nouveau = !masque && nouveaux.has(o.id) && !est;
        const quand = DEVOILEMENT.find((d) => d.onglet === o.id)?.quand;
        const signale = o.id === aSignaler && !est;
        const c = est || signale ? '#ff00aa' : COULEURS.texteFaible;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={signale ? 'mpb-signal' : undefined}
            aria-label={signale ? `${o.label} : QCM à faire` : undefined}
            title={masque ? `Masqué pour l'élève, apparaît ${quand}` : undefined}
            style={{
              position: 'relative', opacity: masque ? 0.4 : 1,
              display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer',
              padding: '10px 10px', fontSize: 13, fontFamily: POLICE_DISPLAY, letterSpacing: 0.3, color: c,
              borderBottom: `2px solid ${est ? '#ff00aa' : 'transparent'}`, whiteSpace: 'nowrap',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24">{o.icone(c)}</svg>
            {o.label}
            {nouveau && <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.5, padding: '1px 6px', borderRadius: 999, background: '#029FD6', color: 'white', fontFamily: 'inherit' }}>NOUVEAU</span>}
            {signale && <span aria-hidden style={{ position: 'absolute', top: 6, right: 2, width: 8, height: 8, borderRadius: 999, background: '#ff00aa', boxShadow: '0 0 8px #ff00aa' }} />}
          </button>
        );
      })}
    </div>
  );
}

// --- Navigation en sections (barre du bas) --------------------------------
// Quatre sections, comme dans l'ébauche de Sylvain (05/12/2026). Les onglets
// d'origine y sont rangés et restent dévoilés petit à petit :
//  - Accueil : tableau de bord ;
//  - Parcours : l'arbre, la validation des vidéos, les outils ;
//  - Théorie : chapitres, QCM, bibliographie (clignote tant qu'un QCM attend) ;
//  - Bilan : progression (XP, badges), journal, historique des séances.
type Section = 'accueil' | 'parcours' | 'theorie' | 'bilan';
const SECTIONS: { id: Section; label: string; onglets: Onglet[]; icone: React.ReactNode }[] = [
  { id: 'accueil', label: 'Accueil', onglets: ['arbre'], icone: <Home size={20} /> },
  { id: 'parcours', label: 'Parcours', onglets: ['parcours', 'validation', 'outils'], icone: <Route size={20} /> },
  { id: 'theorie', label: 'Théorie', onglets: ['theorie'], icone: <BookOpen size={20} /> },
  { id: 'bilan', label: 'Bilan', onglets: ['progression', 'journal', 'seances'], icone: <BarChart3 size={20} /> },
];
const LIBELLES_SOUS_ONGLETS: Partial<Record<Onglet, string>> = {
  parcours: 'Arbre', validation: 'Validation', outils: 'Outils', progression: 'Ma progression', journal: 'Journal', seances: 'Séances',
};
const sectionDe = (o: Onglet): Section => SECTIONS.find((x) => x.onglets.includes(o))?.id ?? 'accueil';

function BarreNavigation({ onglet, onSection, signalerTheorie, nouveaux }: {
  onglet: Onglet; onSection: (s: Section) => void; signalerTheorie: boolean; nouveaux: Set<Onglet>;
}) {
  const active = sectionDe(onglet);
  return (
    <nav data-guide="onglets" aria-label="Navigation du Mentorat"
      style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 30, background: 'rgba(8,10,18,0.94)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', borderTop: `1px solid ${BLEU_INTERFACE}`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <style dangerouslySetInnerHTML={{ __html: `@keyframes mpbSignalNav { 0%, 100% { color: #ff00aa; } 50% { color: #ffffff; } }
        .mpb-signal-nav { animation: mpbSignalNav 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .mpb-signal-nav { animation: none; color: #ff00aa !important; } }` }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, maxWidth: 640, margin: '0 auto', padding: '6px 8px' }}>
        {SECTIONS.map((sec) => {
          const est = sec.id === active;
          const signale = sec.id === 'theorie' && signalerTheorie && !est;
          const nouveau = !est && sec.onglets.some((o) => nouveaux.has(o));
          return (
            <button key={sec.id} type="button" onClick={() => onSection(sec.id)} aria-current={est ? 'page' : undefined}
              className={signale ? 'mpb-signal-nav' : undefined}
              aria-label={signale ? `${sec.label} : QCM à faire` : sec.label}
              style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '8px 4px', minHeight: 56, borderRadius: 14, border: 'none', cursor: 'pointer', fontFamily: POLICE_DISPLAY, fontSize: 13, letterSpacing: 0.3,
                background: est ? 'linear-gradient(160deg, rgba(255,0,190,0.28), rgba(255,0,190,0.08))' : 'transparent',
                color: est || signale ? '#ff00aa' : COULEURS.texteAtt }}>
              {sec.icone}
              {sec.label}
              {(signale || nouveau) && <span aria-hidden style={{ position: 'absolute', top: 6, right: '28%', width: 8, height: 8, borderRadius: 999, background: signale ? '#ff00aa' : '#029FD6', boxShadow: `0 0 8px ${signale ? '#ff00aa' : '#029FD6'}` }} />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// Sous-menu d'une section qui regroupe plusieurs onglets (Parcours, Bilan).
function SousNavigation({ onglet, visibles, nouveaux, admin, onChange }: {
  onglet: Onglet; visibles: Set<Onglet>; nouveaux: Set<Onglet>; admin: boolean; onChange: (o: Onglet) => void;
}) {
  const section = SECTIONS.find((x) => x.id === sectionDe(onglet))!;
  const liste = section.onglets.filter((o) => o === 'parcours' || o === 'progression' || admin || visibles.has(o));
  if (section.onglets.length < 2 || liste.length < 2) return null;
  return (
    <div role="tablist" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '0 0 18px', paddingBottom: 2 }}>
      {liste.map((o) => {
        const est = o === onglet;
        const masque = o !== 'parcours' && o !== 'progression' && !visibles.has(o);
        const nouveau = !est && nouveaux.has(o);
        return (
          <button key={o} type="button" role="tab" aria-selected={est} onClick={() => onChange(o)}
            title={masque ? `Masqué pour l'élève, apparaît ${DEVOILEMENT.find((d) => d.onglet === o)?.quand ?? ''}` : undefined}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', fontSize: 13, fontWeight: est ? 700 : 500, padding: '8px 14px', minHeight: 36, borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', opacity: masque ? 0.45 : 1,
              border: `1px solid ${est ? '#ff00aa' : BLEU_INTERFACE}`, background: est ? 'rgba(255,0,170,0.14)' : BLEU_NUIT, color: est ? COULEURS.texte : COULEURS.texteAtt }}>
            {LIBELLES_SOUS_ONGLETS[o]}
            {nouveau && <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.5, padding: '1px 6px', borderRadius: 999, background: '#029FD6', color: 'white' }}>NOUVEAU</span>}
          </button>
        );
      })}
    </div>
  );
}

export default function ArbreCompetences({
  tronc,
  branches,
  progression: progressionReelle,
  bilan,
  xpTotal,
  niveau,
  badge,
  courbeXP,
  statsProgression,
  objectifIdParUrl,
  structureSeance,
  estAdmin,
  prenom,
  seanceTermineeAujourdhui = false,
  palierAutorise,
  serie,
  badges,
  revision,
  prioritesRecentes,
  armureAcceleree,
  bilanEntree,
}: {
  tronc: NoeudMentorshipPublic[];
  branches: NoeudMentorshipPublic[];
  progression: Map<string, Progression>;
  bilan: EntreeBilan[];
  xpTotal: number;
  niveau: Niveau;
  badge?: PalierFlamme;
  courbeXP: { jour: string; xp: number }[];
  statsProgression: StatsProgression;
  objectifIdParUrl: Record<string, string>;
  structureSeance: readonly { etape: string; detail: string }[];
  estAdmin?: boolean;
  // Niveau maximum accessible sur les 5 branches à la fois, déduit de la
  // formule Mentorat de l'élève (0 = Armure Organique seule, 1/2/3 = jusqu'à
  // ce niveau sur les 5 branches). null/undefined = pas de restriction
  // (admin, aperçu, ou ancienne formule globale) : accès complet.
  palierAutorise?: number | null;
  serie: { semaines: number; activeCetteSemaine: boolean };
  badges: Badge[];
  revision: { question: QuestionRevision | null; faiteAujourdhui: boolean };
  prioritesRecentes: { jour: string; priorite: string }[];
  armureAcceleree: boolean;
  bilanEntree: BilanEntree | null;
  prenom?: string | null;
  seanceTermineeAujourdhui?: boolean;
}) {
  const [selection, setSelection] = useState<string | null>(null);
  // Vue isolée d'une branche (chemin vertical) — null = vue globale (dashboard).
  const [vueBranche, setVueBranche] = useState<Domaine | 'tronc' | null>(null);
  const [noeudPanneauId, setNoeudPanneauId] = useState<string | null>(null);
  const [ongletNoeud, setOngletNoeud] = useState<'theorie' | 'pratique' | 'outil' | 'journal'>('pratique');
  const [avantApresOuvert, setAvantApresOuvert] = useState(false);
  const [videoOuverteChemin, setVideoOuverteChemin] = useState<{ url: string; titre: string; details?: DetailsVideo } | null>(null);
  const [seanceOuverte, setSeanceOuverte] = useState(false);
  // « Envoyer ma vidéo » de la feuille de route : ouvre directement l'envoi (retour de Rachel, 20/12/2026).
  const [envoiOuvert, setEnvoiOuvert] = useState<{ n: NoeudMentorshipPublic; ex: ExerciceMentorship } | null>(null);
  // Le présent avant l'étape : la séance du jour passe devant l'arbre. L'arbre
  // est déplié à la première visite (pour comprendre le parcours), repliable,
  // choix mémorisé sur l'appareil. Visite guidée à la première ouverture.
  const [arbreDeplie, setArbreDeplie] = useState(true);
  const [guideOuvert, setGuideOuvert] = useState(false);
  const [bilanOuvert, setBilanOuvert] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(CLE_GUIDE_VU) && bilanEntree) setGuideOuvert(true);
    } catch { /* stockage indisponible */ }
  }, []);
  const { coeurs } = useCoeurs();
  const { blocages } = useBlocages();
  const [dureeSeance] = useDureeSeance();
  const formaterDureeCourte = (m: number) => (m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);
  // Priorité du jour : l'élève choisit chaque jour ce qui sera « l'essentiel »
  // de sa séance (« on continue ça, ou plutôt ça ? »). Choix enregistré en
  // base (mentorship_priorite_jour), un par jour à l'heure de Paris. Sans
  // choix, une suggestion suit la méthode : Force ou Mobilité d'abord, en
  // alternance, puis la branche qu'elles servent une fois validées.
  const { parModule: perfsParModule } = usePerfs();
  const { etats: etatsObjectifs, prioritaires: prioritairesObjectifs } = useFormats();
  const routinesPretes = useRoutinesPretes();
  const jourLocal = new Date().toDateString();
  const jourParisAuj = jourParisAujourdhui();
  // Séance terminée sur cet appareil depuis le chargement de la page.
  const [seanceTermineeLocale, setSeanceTermineeLocale] = useState<string | null>(null);
  useEffect(() => {
    const lire = () => { try { setSeanceTermineeLocale(localStorage.getItem('mentorat-seance-terminee')); } catch { /* idem */ } };
    lire();
    window.addEventListener('focus', lire);
    return () => window.removeEventListener('focus', lire);
  }, [seanceOuverte]);
  const [priorites, setPriorites] = useState(prioritesRecentes);
  const prioriteDuJour = priorites.find((p) => p.jour === jourParisAuj)?.priorite as Domaine | undefined;
  const dernierePriorite = [...priorites].filter((p) => p.jour < jourParisAuj).sort((x, y) => y.jour.localeCompare(x.jour))[0];
  async function choisirPriorite(d: Domaine) {
    const avant = priorites;
    setPriorites([...priorites.filter((p) => p.jour !== jourParisAuj), { jour: jourParisAuj, priorite: d }]);
    const supabase = supabaseBrowser();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = user
      ? await supabase.from('mentorship_priorite_jour').upsert({ eleve_id: user.id, jour: jourParisAuj, priorite: d }, { onConflict: 'eleve_id,jour' })
      : { error: new Error('non connecté') };
    if (error) setPriorites(avant);
  }
  const refNoeudCourant = useRef<HTMLDivElement | null>(null);
  const [reponsesQCM, setReponsesQCM] = useState<Record<string, number>>({});
  const [onglet, setOnglet] = useState<Onglet>('arbre');
  // Accueil : « Pour le plaisir » (coups de cœur), séance déjà commencée.
  const [plaisirOuvert, setPlaisirOuvert] = useState(false);
  const [seanceCommencee, setSeanceCommencee] = useState(false);
  useEffect(() => {
    try {
      const debut = Number(localStorage.getItem('mentorat-seance-debut'));
      setSeanceCommencee(Number.isFinite(debut) && debut > 0 && Date.now() - debut < 6 * 3600 * 1000);
    } catch { /* stockage indisponible */ }
  }, []);
  // XP gagnés depuis lundi (la courbe est cumulée jour par jour).
  const xpSemaine = (() => {
    const lundi = new Date(); lundi.setHours(0, 0, 0, 0); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
    const lundiISO = lundi.toLocaleDateString('fr-CA');
    const avant = [...courbeXP].filter((p) => p.jour < lundiISO).pop()?.xp ?? 0;
    const fin = courbeXP[courbeXP.length - 1]?.xp ?? 0;
    return Math.max(0, fin - avant);
  })();
  const phraseAccueil = "Prêt à t'entraîner aujourd'hui ?";
  // Parcours de progression (admin) : une seule échelle linéaire, dans
  // l'ordre réel où un élève avance (le tronc puis les 5 branches ensemble,
  // palier par palier) -- remplace les anciens boutons épars, difficiles à
  // relier entre eux.
  const ETAPES_PARCOURS = [
    { id: 'reel', label: 'Réel' },
    { id: 'tronc-1', label: 'Armure niv. 1' },
    { id: 'tronc-2', label: 'Armure niv. 2' },
    { id: 'tronc-complet', label: 'Armure complète' },
    { id: 'palier-1', label: 'Palier 1 (5 branches)' },
    { id: 'palier-2', label: 'Palier 2 (5 branches)' },
    { id: 'tout-acquis', label: 'Tout validé' },
  ] as const;
  type EtapeParcours = (typeof ETAPES_PARCOURS)[number]['id'];
  const [apercu, setApercu] = useState<EtapeParcours>('reel');
  // Aperçu (admin) de l'accès par formule — indépendant du parcours de
  // progression ci-dessus : une chose est "où en est l'élève dans sa
  // pratique", une autre est "jusqu'où sa formule payée lui donne accès".
  // Permet de tester visuellement le verrouillage des niveaux non couverts
  // par un palier, sans avoir à s'attribuer réellement une formule
  // différente depuis /admin/eleves à chaque fois.
  const [apercuAcces, setApercuAcces] = useState<'reel' | 'illimite' | 'armure' | 'niveau1' | 'niveau2'>('reel');
  const palierEffectif: number | null =
    estAdmin && apercuAcces !== 'reel'
      ? apercuAcces === 'illimite' ? null : apercuAcces === 'armure' ? 0 : apercuAcces === 'niveau1' ? 1 : 2
      : (palierAutorise ?? null);

  const NOEUD_ACQUIS: Progression = { module_id: '', statut: 'acquis', quiz_reussi: true, quiz_score: 100, video_url: null, commentaire_coach: null, premiere_video_url: null, premiere_video_date: null };

  // Aperçu (admin uniquement) : simule différents états d'avancement sans
  // toucher aux vraies données, pour visualiser le rendu à chaque étape.
  // Chaque étape est CUMULATIVE (elle inclut tout ce qui la précède dans
  // ETAPES_PARCOURS) et ne représente que des états réellement atteignables
  // -- jamais un domaine seul en avance sur les autres, conformément à la
  // règle de déverrouillage par palier complet (voir estDeverrouille).
  const progression = useMemo(() => {
    if (apercu === 'reel') return progressionReelle;
    const m = new Map<string, Progression>();
    const marquer = (id: string) => m.set(id, { ...NOEUD_ACQUIS, module_id: id });
    const rang = ETAPES_PARCOURS.findIndex((e) => e.id === apercu);
    const atteint = (etape: EtapeParcours) => rang >= ETAPES_PARCOURS.findIndex((e) => e.id === etape);
    if (atteint('tronc-1')) marquer(tronc.find((n) => n.niveau === 1)!.id);
    if (atteint('tronc-2')) marquer(tronc.find((n) => n.niveau === 2)!.id);
    if (atteint('tronc-complet')) tronc.forEach((n) => marquer(n.id));
    if (atteint('palier-1')) branches.filter((n) => n.niveau === 1).forEach((n) => marquer(n.id));
    if (atteint('palier-2')) branches.filter((n) => n.niveau === 2).forEach((n) => marquer(n.id));
    if (atteint('tout-acquis')) branches.filter((n) => n.niveau === 3).forEach((n) => marquer(n.id));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apercu, progressionReelle, tronc, branches]);

  const idsAcquis = new Set(
    [...tronc, ...branches].filter((n) => estNoeudAcquisDepuisProgression(n, estModuleAcquisDansMap)).map((n) => n.id)
  );
  const troncComplet = tronc.every((n) => idsAcquis.has(n.id));

  // Badge affiché dans l'en-tête XP : en mode aperçu (admin), on simule le
  // badge à partir des nœuds fictivement acquis, pour prévisualiser le
  // cadre luminescent. En mode réel, on garde le badge calculé côté
  // serveur à partir des vraies données de l'élève.
  const badgeAffiche: PalierFlamme = useMemo(() => {
    if (apercu === 'reel') return badge ?? 'aucune';
    const noeudsAcquisApercu = [...tronc, ...branches].filter((n) => idsAcquis.has(n.id));
    const flammes = noeudsAcquisApercu.map((n) => pourcentageFlammeNoeud(n, estModuleAcquisDansMap));
    return badgeEleve(flammes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apercu, idsAcquis.size, badge]);

  // Généralise "ce module (nœud entier OU exercice précis) est-il acquis ?"
  // pour les deux modèles. En mode aperçu (admin), la carte fictive ne
  // marque que l'id du nœud lui-même — on considère alors ses exercices
  // comme tous acquis, pour simuler correctement le rendu.
  function estModuleAcquisDansMap(moduleId: string): boolean {
    if (progression.get(moduleId)?.statut === 'acquis') return true;
    if (apercu !== 'reel') {
      const idNoeud = moduleId.split('::')[0];
      return progression.get(idNoeud)?.statut === 'acquis';
    }
    return false;
  }

  // Un niveau de branche est inclus si l'élève a une formule Mentorat
  // globale/sans restriction (palierAutorise absent, ex. admin ou ancienne
  // formule), ou si ce niveau est couvert par le palier de sa formule
  // (ex. palier 'Niveau 1' -> niveau 1 des 5 branches accessible, niveau 2
  // et 3 restent verrouillés même une fois débloqués par la progression).
  function niveauInclus(niveauNoeud: number): boolean {
    if (palierEffectif === null) return true;
    return niveauNoeud <= palierEffectif;
  }

  function estDeverrouille(noeud: NoeudMentorshipPublic): boolean {
    if (noeud.domaine !== 'tronc' && !niveauInclus(noeud.niveau)) return false;
    if (noeud.domaine === 'tronc') {
      if (noeud.niveau === 1 || armureAcceleree) return true;
      const precedent = tronc.find((n) => n.niveau === noeud.niveau - 1);
      return precedent ? idsAcquis.has(precedent.id) : true;
    }
    if (!troncComplet) return false;
    if (noeud.niveau === 1) return true;
    // Verrouillage global (toutes branches) : le niveau N d'une branche ne
    // se débloque que lorsque le niveau N-1 est acquis dans les 5 branches
    // à la fois — chaque palier avance ensemble, comme dans
    // estNoeudDeverrouille (lib/mentorship-modules.ts), dont ceci est la
    // version côté client (NoeudMentorshipPublic, sans les réponses).
    return ORDRE_DOMAINES.every((domaine) => {
      const precedent = branches.find((n) => n.domaine === domaine && n.niveau === noeud.niveau - 1);
      return precedent ? idsAcquis.has(precedent.id) : true;
    });
  }

  // Simulation de la progression (Sylvain, 11/12/2026) : pour l'expliquer, les
  // niveaux s'allument un par un — l'Armure (3 niveaux), puis les branches,
  // toutes ensemble palier par palier — jusqu'à la dernière étape.
  const [simu, setSimu] = useState<number | null>(null);
  const etapeSimu = (n: NoeudMentorshipPublic) => (n.domaine === 'tronc' ? n.niveau - 1 : 3 + n.niveau - 1);
  const derniereEtapeSimu = Math.max(0, ...[...tronc, ...branches].map((n) => etapeSimu(n)));
  useEffect(() => {
    if (simu === null) return;
    const t = window.setTimeout(() => setSimu(simu > derniereEtapeSimu ? null : simu + 1), simu > derniereEtapeSimu ? 2500 : 1100);
    return () => window.clearTimeout(t);
  }, [simu, derniereEtapeSimu]);

  function statutAffiche(noeud: NoeudMentorshipPublic): StatutAffiche {
    if (simu !== null) { const e = etapeSimu(noeud); return e < simu ? 'acquis' : e === simu ? 'unlocked' : 'locked'; }
    if (!estDeverrouille(noeud)) return 'locked';
    if (noeud.exercices && noeud.exercices.length > 0) {
      return idsAcquis.has(noeud.id) ? 'acquis' : 'unlocked';
    }
    const prog = progression.get(noeud.id);
    if (!prog) return 'unlocked';
    if (prog.statut === 'acquis') return 'acquis';
    if (prog.statut === 'refuse') return 'refuse';
    if (prog.statut === 'en_attente') return 'en_attente';
    if (prog.quiz_reussi) return 'qcm_reussi';
    return 'unlocked';
  }

  // Flamme locale d'un nœud à exercices : % de progressions bonus validées
  // sur CE nœud précis (0 si le nœud n'a pas ce modèle ou pas de bonus).
  function flammeDuNoeud(noeud: NoeudMentorshipPublic): PalierFlamme {
    if (!noeud.exercices || noeud.exercices.length === 0) return 'aucune';
    return palierFlamme(pourcentageFlammeNoeud(noeud, estModuleAcquisDansMap));
  }

  function pourcentageBranche(branche: DomaineOuTronc) {
    const noeuds = branche === 'tronc' ? tronc : branches.filter((n) => n.domaine === branche);
    const acquis = noeuds.filter((n) => idsAcquis.has(n.id)).length;
    return Math.round((acquis / noeuds.length) * 100);
  }

  const pourcentageTronc = pourcentageBranche('tronc');

  // --- Vue chemin (branche isolée) -----------------------------------
  // Ordre d'affichage du haut (le plus avancé) vers le bas (le socle) :
  // branche niveau 3 → 1, puis tronc niveau 3 → 1. Reprend le sens déjà
  // utilisé dans l'arbre global (bas = fondation, haut = progression).
  const noeudsChemin = useMemo(() => {
    if (!vueBranche) return [];
    if (vueBranche === 'tronc') return [...tronc].sort((a, b) => b.niveau - a.niveau);
    // Rail d'une branche spécifique : seulement ses 3 propres nœuds, plus
    // l'aperçu de l'Armure Organique en dessous (retiré sur demande -- ça
    // n'apporte rien une fois la branche débloquée, et encombre le rail).
    return branches.filter((n) => n.domaine === vueBranche).sort((a, b) => b.niveau - a.niveau);
  }, [vueBranche, branches, tronc]);

  // Le nœud "courant" : le premier, dans l'ordre chronologique réel
  // (tronc 1→3 puis branche 1→3), qui n'est pas encore acquis. Si tout est
  // acquis, on centre sur le dernier (branche niveau 3, ou tronc niveau 3
  // en vue tronc seule).
  const noeudCourantId = useMemo(() => {
    if (!vueBranche) return null;
    const troncTri = [...tronc].sort((a, b) => a.niveau - b.niveau);
    const chrono = vueBranche === 'tronc' ? troncTri : [...troncTri, ...branches.filter((n) => n.domaine === vueBranche).sort((a, b) => a.niveau - b.niveau)];
    const premierNonAcquis = chrono.find((n) => !idsAcquis.has(n.id));
    return (premierNonAcquis ?? chrono[chrono.length - 1])?.id ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vueBranche, tronc, branches, idsAcquis.size]);

  const noeudCibleRef = useRef<string | null>(null);
  // Onglet du nœud à ouvrir en entrant dans une branche (par défaut :
  // Objectifs). Utilisé par l'accueil pour ouvrir directement la théorie.
  const ongletCibleRef = useRef<'theorie' | 'pratique' | null>(null);

  useEffect(() => {
    if (vueBranche) {
      // Si on est entré via un clic sur un nœud précis (pas juste l'en-tête
      // de branche), on ouvre CE nœud -- sinon, comportement par défaut :
      // le premier nœud non acquis dans l'ordre chronologique.
      const cible = noeudCibleRef.current ?? noeudCourantId;
      setNoeudPanneauId(cible);
      noeudCibleRef.current = null; // consommé, ne doit pas influencer les prochains changements de vue
      setOngletNoeud(ongletCibleRef.current ?? 'pratique');
      ongletCibleRef.current = null;
      // Laisse le DOM se peindre avant de scroller (le rail vient d'apparaître).
      requestAnimationFrame(() => refNoeudCourant.current?.scrollIntoView({ block: 'center', behavior: 'auto' }));
    }
  }, [vueBranche, noeudCourantId]);

  // --- Accueil du tableau de bord (sous l'arbre) ------------------------
  // Complémentaire de l'arbre (qui montre OÙ on en est) et des onglets (qui
  // détaillent) : ce qu'il y a à FAIRE maintenant, une idée clé de la
  // théorie déjà débloquée, et une quête secondaire à tenter.
  function exercicesAValider(n: NoeudMentorshipPublic) {
    return (n.exercices ?? []).filter((ex) => ex.theme !== 'recuperation');
  }
  function statutExercice(n: NoeudMentorshipPublic, ex: ExerciceMentorship) {
    if (estModuleAcquisDansMap(moduleIdExercice(n, ex))) return 'acquis' as const;
    return progression.get(moduleIdExercice(n, ex))?.statut ?? null;
  }
  const jourIndex = Math.floor(Date.now() / 86400000);

  // Étape en cours : le niveau de l'Armure à valider, ou le palier commun
  // aux 5 branches. Sert à l'accueil et à la composition de la séance.
  // QCM du niveau en cours pas encore réussi : l'onglet Théorie est signalé et
  // le QCM y est proposé, juste sous la théorie du niveau.
  function qcmAFaire(n: NoeudMentorshipPublic): boolean {
    return estDeverrouille(n) && !idsAcquis.has(n.id) && n.qcm.length > 0 && (n.exercices?.length ?? 0) > 0 && !progression.get(n.id)?.quiz_reussi;
  }

  // Ce que l'élève voit des branches : les niveaux jusqu'à son étape en
  // cours, net ; le niveau suivant flouté ; celui d'après presque effacé ;
  // le reste invisible. Il sait qu'il y a une suite, sans en connaître le
  // nombre d'étapes ni le détail. Rien de flouté n'est cliquable. L'admin
  // voit tout (le mode élève montre la vue de l'élève).
  function palierVisibleBranches(): number {
    if (estAdmin || simu !== null) return 3;
    if (!troncComplet) return 0;
    const etape = noeudsEtapeEnCours();
    return etape.length > 0 ? Math.min(...etape.map((n) => n.niveau)) : 3;
  }
  function visibiliteBranche(niveau: number): 'net' | 'flou' | 'fondu' | 'cache' {
    const p = palierVisibleBranches();
    return niveau <= p ? 'net' : niveau === p + 1 ? 'flou' : niveau === p + 2 ? 'fondu' : 'cache';
  }

  function noeudsEtapeEnCours(): NoeudMentorshipPublic[] {
    if (!troncComplet) {
      const n = [...tronc].sort((a, b) => a.niveau - b.niveau).find((t) => !idsAcquis.has(t.id));
      return n ? [n] : [];
    }
    const palier = [1, 2, 3].find((nv) => branches.some((b) => b.niveau === nv && !idsAcquis.has(b.id)));
    if (!palier) return [];
    return ORDRE_DOMAINES.map((d) => branches.find((b) => b.domaine === d && b.niveau === palier)).filter((b): b is NoeudMentorshipPublic => !!b);
  }
  const qcmsEnAttente = noeudsEtapeEnCours().filter(qcmAFaire);

  // --- Dévoilement progressif (onglets et cartes secondaires).
  const avancement: Avancement = (() => {
    const jours = new Set<string>();
    for (const perfs of perfsParModule.values()) for (const pf of perfs) jours.add(new Date(pf.cree_le).toDateString());
    return {
      qcmReussi: [...progression.values()].some((l) => !!l?.quiz_reussi),
      joursDePratique: jours.size,
      niveauxValides: [...tronc, ...branches].filter((n) => idsAcquis.has(n.id)).length,
    };
  })();
  const ongletsDevoiles = ongletsVisibles(avancement) as Set<Onglet>;
  const plusLoinDevoile = aDecouvrirPlusLoin(avancement);
  // Onglets déjà ouverts par l'élève (sur cet appareil) : les autres onglets
  // débloqués portent « Nouveau ». À la toute première visite, rien n'est
  // « nouveau » : on enregistre ce qui est déjà visible.
  const [ongletsVus, setOngletsVus] = useState<Set<string> | null>(null);
  useEffect(() => {
    try {
      const brut = localStorage.getItem('mentorat-onglets-vus');
      if (brut) setOngletsVus(new Set(JSON.parse(brut) as string[]));
      else {
        const init = [...ongletsDevoiles];
        localStorage.setItem('mentorat-onglets-vus', JSON.stringify(init));
        setOngletsVus(new Set(init));
      }
    } catch { setOngletsVus(new Set(ongletsDevoiles)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function marquerVu(o: Onglet) {
    setOngletsVus((v) => {
      const n = new Set(v ?? []); n.add(o);
      try { localStorage.setItem('mentorat-onglets-vus', JSON.stringify([...n])); } catch { /* stockage indisponible */ }
      return n;
    });
  }
  const ongletsNouveaux = new Set<Onglet>(ongletsVus ? [...ongletsDevoiles].filter((o) => !ongletsVus.has(o) && o !== 'progression') : []);
  useEffect(() => {
    if (!estAdmin && onglet !== 'parcours' && !ongletsDevoiles.has(onglet)) setOnglet('arbre');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onglet, estAdmin, ongletsDevoiles.size]);

  // --- Le mot du coach : données de l'élève -> quelques phrases d'orientation.
  // Célébration à chaque niveau validé (Sylvain, 11/12/2026). Les niveaux déjà
  // validés à la première visite servent de point de départ, sans fête.
  // Aperçu : ajouter ?celebration=1 à l'adresse.
  const [aCelebrer, setACelebrer] = useState<NoeudMentorshipPublic[]>([]);
  const cleNiveauxAcquis = [...tronc, ...branches].filter((n) => idsAcquis.has(n.id)).map((n) => n.id).sort().join('|');
  useEffect(() => {
    try {
      const tous = [...tronc, ...branches];
      const acquis = tous.filter((n) => idsAcquis.has(n.id));
      if (new URLSearchParams(window.location.search).get('celebration') === '1') {
        const n = acquis[acquis.length - 1] ?? [...tronc].sort((a, b) => a.niveau - b.niveau)[0];
        if (n) setACelebrer([n]);
        return;
      }
      const vus = localStorage.getItem('mentorat-niveaux-celebres');
      localStorage.setItem('mentorat-niveaux-celebres', acquis.map((n) => n.id).join('|'));
      if (vus === null) return;
      const deja = new Set(vus.split('|'));
      const nouveaux = acquis.filter((n) => !deja.has(n.id));
      if (nouveaux.length > 0) setACelebrer(nouveaux);
    } catch { /* stockage indisponible */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleNiveauxAcquis]);
  // Badges obtenus : une célébration plus petite (Sylvain, 11/12/2026), après
  // celles des niveaux. Même point de départ silencieux à la première visite.
  const [badgesACelebrer, setBadgesACelebrer] = useState<Badge[]>([]);
  const cleBadges = badges.filter((b) => b.obtenu).map((b) => b.id).sort().join('|');
  useEffect(() => {
    try {
      const obtenus = badges.filter((b) => b.obtenu);
      if (new URLSearchParams(window.location.search).get('celebration') === 'badge') {
        const b = obtenus[0] ?? badges[0];
        if (b) setBadgesACelebrer([b]);
        return;
      }
      const vus = localStorage.getItem('mentorat-badges-celebres');
      localStorage.setItem('mentorat-badges-celebres', obtenus.map((b) => b.id).join('|'));
      if (vus === null) return;
      const deja = new Set(vus.split('|'));
      const nouveaux = obtenus.filter((b) => !deja.has(b.id));
      if (nouveaux.length > 0) setBadgesACelebrer(nouveaux);
    } catch { /* idem */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleBadges]);
  const apercuCelebration = (k: 'niveau' | 'badge') => {
    if (k === 'niveau') {
      const n = [...tronc, ...branches].filter((x) => idsAcquis.has(x.id)).pop() ?? [...tronc].sort((a, b) => a.niveau - b.niveau)[0];
      if (n) setACelebrer([n]);
    } else {
      const b = badges.find((x) => x.obtenu) ?? badges[0];
      if (b) setBadgesACelebrer([b]);
    }
  };
  const libelleNoeud = (n: NoeudMentorshipPublic) => `${n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine]} niveau ${n.niveau}`;
  const donneesCoach: DonneesCoach = (() => {
    const tous = [...tronc, ...branches];
    const nomParModule = new Map<string, string>();
    const aRetravailler: DonneesCoach['aRetravailler'] = [];
    for (const n of tous) {
      for (const ex of [...(n.exercices ?? []), ...(n.progressionBonus ?? [])]) nomParModule.set(moduleIdExercice(n, ex), ex.nom);
      if (!estDeverrouille(n)) continue;
      for (const ex of exercicesAValider(n)) {
        if (statutExercice(n, ex) === 'refuse') aRetravailler.push({ nom: ex.nom, commentaire: progression.get(moduleIdExercice(n, ex))?.commentaire_coach ?? null });
      }
    }
    let derniere: string | null = null;
    const lundi = new Date(); lundi.setHours(0, 0, 0, 0); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
    const joursSemaine = new Set<string>();
    const perfsParExercice: DonneesCoach['perfsParExercice'] = [];
    for (const [moduleId, perfs] of perfsParModule) {
      for (const pf of perfs) {
        if (!derniere || pf.cree_le > derniere) derniere = pf.cree_le;
        if (new Date(pf.cree_le) >= lundi) joursSemaine.add(new Date(pf.cree_le).toDateString());
      }
      const nom = nomParModule.get(moduleId);
      // Les séries au format 40/90 sont volontairement sous le maximum : on ne
      // les compare pas aux autres (records, plateaux).
      if (nom) perfsParExercice.push({ nom, perfs: perfs.filter((pf) => !estPerfVolume(pf.note)) });
    }
    const derniereDe = (noeudId: string) => {
      let max: string | null = null;
      for (const [moduleId, perfs] of perfsParModule) if (moduleId.startsWith(`${noeudId}::`) && perfs[0] && (!max || perfs[0].cree_le > max)) max = perfs[0].cree_le;
      return max;
    };
    return {
      maintenant: new Date(),
      aRetravailler,
      qcmEnAttente: qcmsEnAttente.map(libelleNoeud),
      perfsParExercice,
      branchesOuvertes: troncComplet ? noeudsEtapeEnCours().map((n) => ({ domaine: n.domaine as Qualite, label: DOMAINE_LABELS[n.domaine as Domaine], dernierePerf: derniereDe(n.id) })) : [],
      seancesSemaine: joursSemaine.size,
      derniereActivite: derniere,
      bilan: bilanEntree,
    };
  })();
  const motsCoach = motsDuCoach(donneesCoach);
  const afficherMotsCoach = MOTS_DU_COACH_VALIDES || estAdmin;

  // Séance du jour, composée selon la méthode de Sylvain :
  // - Armure : 4 exercices du niveau + 1 outil de récupération.
  // - Branches, dans cet ordre :
  //     1. la qualité de base de l'axe : Force OU Mobilité (Flexibilité) ;
  //     2. la branche qu'elle sert : Figures (après la Force) OU Locomotion
  //        (après la Mobilité) ;
  //     3. fin de séance en Connexion, 15 minutes ;
  //     4. récupération (un outil santé de l'Armure).
  //   Tant que la qualité de base du palier n'est pas validée : 3 exercices
  //   pour elle, 2 pour la branche servie. Une fois validée, on s'attache à
  //   valider la branche servie (3 exercices).
  // Les exercices « à retravailler » passent d'abord, puis rotation quotidienne.
  // Priorité n° 1 = « l'essentiel » : s'il est fait, la séance est réussie,
  // tout le reste est du bonus (méthode de Sylvain, séance à durée fixe, 60 min recommandées).
  const ESSENTIEL = "L'essentiel";
  const BLOC_CONNEXION = 'Bonus · Connexion en fin de séance, 15 min';
  const BLOC_RECUP = 'Bonus · Récupération';
  const JUMELLE: Record<string, Domaine> = { force: 'figures', figures: 'force', flexibilite: 'locomotion', locomotion: 'flexibilite' };
  const AXES = [
    { cle: 'force' as const, base: 'force' as Domaine, cible: 'figures' as Domaine, label: 'Force → Figures' },
    { cle: 'flexibilite' as const, base: 'flexibilite' as Domaine, cible: 'locomotion' as Domaine, label: 'Mobilité → Locomotion' },
  ];
  function elementSeance(n: NoeudMentorshipPublic, ex: ExerciceMentorship, bloc: string, recuperation = false): ElementSeance {
    const st = statutExercice(n, ex);
    return {
      moduleId: moduleIdExercice(n, ex),
      exercice: ex,
      libelleNiveau: `${n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine]} · niveau ${n.niveau}`,
      couleur: recuperation ? '#4FC3F7' : n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine],
      brancheJournal: n.domaine,
      aRetravailler: st === 'refuse',
      recuperation,
      bloc,
      essentiel: bloc.startsWith(ESSENTIEL),
      statut: st === 'acquis' || st === 'en_attente' || st === 'refuse' ? st : null,
    };
  }
  // Exercices des niveaux ouverts (validés ou en cours, jamais floutés) :
  // ce que l'élève peut ajouter à sa séance avec « + ».
  function catalogueSeance(): ElementSeance[] {
    const etape = new Set(noeudsEtapeEnCours().map((n) => n.id));
    return [...tronc, ...branches]
      .filter((n) => estDeverrouille(n) && (idsAcquis.has(n.id) || etape.has(n.id)) && (n.domaine === 'tronc' || visibiliteBranche(n.niveau) === 'net'))
      .flatMap((n) => (n.exercices ?? []).filter((ex) => ex.theme !== 'recuperation').map((ex) => elementSeance(n, ex, 'Ajoutés')));
  }

  function trouverExercice(moduleId: string): { noeud: NoeudMentorshipPublic; ex: ExerciceMentorship } | null {
    const [nid, eid] = moduleId.split('::');
    const noeud = [...tronc, ...branches].find((n) => n.id === nid);
    const ex = noeud && [...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].find((x) => x.id === eid);
    return noeud && ex ? { noeud, ex } : null;
  }
  const qcmBloque = (n: NoeudMentorshipPublic) => n.qcm.length > 0 && !progression.get(n.id)?.quiz_reussi;
  function coeursSeance(): ElementSeance[] {
    return [...tronc, ...branches].filter((n) => estDeverrouille(n))
      .flatMap((n) => [...(n.exercices ?? []), ...(n.progressionBonus ?? [])].filter((ex) => coeurs.has(moduleIdExercice(n, ex))).map((ex) => elementSeance(n, ex, 'Coups de cœur')));
  }
  // Où en est l'étape en cours dans l'arbre (affiché en haut de la séance).
  function progressionEtape(): ProgressionEtape | null {
    const etape = noeudsEtapeEnCours().filter((n) => !idsAcquis.has(n.id));
    if (etape.length === 0) return null;
    const exos = etape.flatMap((n) => exercicesAValider(n).map((ex) => ({ n, ex })));
    const tr = etape[0].domaine === 'tronc';
    return {
      titre: tr ? `Armure Organique · niveau ${etape[0].niveau}` : `Palier ${etape[0].niveau} · ${etape.length} branche${etape.length > 1 ? 's' : ''}`,
      faits: exos.filter(({ n, ex }) => statutExercice(n, ex) === 'acquis').length,
      total: exos.length,
      couleur: tr ? COULEUR_TRONC : '#029FD6',
    };
  }

  function planSeance(): { elements: ElementSeance[]; cycle: InfosCycle | null } {
    const element = elementSeance;
    const choisir = (n: NoeudMentorshipPublic, combien: number, bloc: string): ElementSeance[] => {
      const candidats = exercicesAValider(n).filter((ex) => { const st = statutExercice(n, ex); return st !== 'acquis' && st !== 'en_attente'; });
      const refuses = candidats.filter((ex) => statutExercice(n, ex) === 'refuse');
      const autres = candidats.filter((ex) => statutExercice(n, ex) !== 'refuse');
      const decal = autres.length > 0 ? jourIndex % autres.length : 0;
      return [...refuses, ...autres.slice(decal), ...autres.slice(0, decal)].slice(0, combien).map((ex) => element(n, ex, bloc));
    };
    const etape = noeudsEtapeEnCours().filter((n) => !idsAcquis.has(n.id) && estDeverrouille(n) && choisir(n, 1, '').length > 0);
    if (etape.length === 0) return { elements: [], cycle: null };
    if (etape[0].domaine === 'tronc') {
      const n = etape[0];
      const elements = choisir(n, 4, `${ESSENTIEL} · Armure Organique`);
      const recup = (n.exercices ?? []).filter((ex) => ex.theme === 'recuperation');
      if (elements.length > 0 && recup.length > 0) elements.push(element(n, recup[jourIndex % recup.length], BLOC_RECUP, true));
      return { elements, cycle: null };
    }

    const parDomaine = new Map(etape.map((n) => [n.domaine as Domaine, n]));
    const { suggestion, ouvertes, raison } = suggestionPriorite(parDomaine);
    const priorite = prioriteDuJour && ouvertes.includes(prioriteDuJour) ? prioriteDuJour : suggestion;
    const elements: ElementSeance[] = [];
    if (priorite) {
      // L'essentiel = la priorité choisie (3 exercices). En bonus, sa branche
      // jumelle (Force <-> Figures, Flexibilité <-> Locomotion), 2 exercices.
      const jumelle = JUMELLE[priorite];
      const principale = parDomaine.get(priorite)!;
      elements.push(...choisir(principale, 3, `${ESSENTIEL} · ${DOMAINE_LABELS[priorite]}`));
      const nJumelle = parDomaine.get(jumelle);
      if (nJumelle) elements.push(...choisir(nJumelle, 2, `Bonus · ${DOMAINE_LABELS[jumelle]}`));
    }
    const connexion = parDomaine.get('connexion');
    if (connexion) elements.push(...choisir(connexion, 1, BLOC_CONNEXION));
    if (elements.length > 0) {
      const recup = tronc.flatMap((t) => (t.exercices ?? []).filter((ex) => ex.theme === 'recuperation').map((ex) => ({ t, ex })));
      if (recup.length > 0) { const r = recup[jourIndex % recup.length]; elements.push(element(r.t, r.ex, BLOC_RECUP, true)); }
    }
    return {
      elements,
      cycle: priorite ? {
        axe: priorite,
        options: ouvertes.map((d) => ({ cle: d, label: DOMAINE_LABELS[d] })),
        branches: [priorite, JUMELLE[priorite]].filter((d) => parDomaine.has(d)).map((d) => ({ domaine: d, label: DOMAINE_LABELS[d], couleur: DOMAINE_COULEURS[d], noeudId: parDomaine.get(d)!.id })),
        baseValidee: false,
        suggestion,
        raison,
        choisie: !!prioriteDuJour,
      } : null,
    };
  }

  // Suggestion de priorité selon la méthode : l'axe Force -> Figures et l'axe
  // Flexibilité -> Locomotion alternent (le moins récemment travaillé d'abord) ;
  // dans un axe, la qualité de base passe avant la branche qu'elle sert.
  function suggestionPriorite(parDomaine: Map<Domaine, NoeudMentorshipPublic>): { suggestion: Domaine | undefined; ouvertes: Domaine[]; raison: string | null } {
    const ouvertes = (['force', 'flexibilite', 'figures', 'locomotion'] as Domaine[]).filter((d) => parDomaine.has(d));
    const axesOuverts = AXES.filter((x) => parDomaine.has(x.base) || parDomaine.has(x.cible));
    const dernierJour = (x: typeof AXES[number]) => {
      let max = '';
      for (const [moduleId, perfs] of perfsParModule) {
        const d = moduleId.split('-')[0];
        if ((d === x.base || d === x.cible) && perfs[0] && perfs[0].cree_le > max) max = perfs[0].cree_le;
      }
      return max;
    };
    let axe = axesOuverts[0];
    if (axesOuverts.length > 1) {
      const [a, b] = axesOuverts;
      const da = dernierJour(a), db = dernierJour(b);
      const aujourdhui = (iso: string) => !!iso && new Date(iso).toDateString() === jourLocal;
      axe = aujourdhui(da) && da >= db ? a : aujourdhui(db) ? b : da <= db ? a : b;
    }
    let suggestion = axe ? (parDomaine.has(axe.base) ? axe.base : axe.cible) : ouvertes[0];
    let raison: string | null = null;
    // Orientation selon l'élève : une branche délaissée passe devant ; sinon,
    // l'objectif du bilan quand sa qualité de base est déjà un point fort.
    const delaissee = brancheDelaissee(donneesCoach);
    const objectif = bilanEntree?.objectif as Domaine | undefined;
    const BASE_DE: Partial<Record<Domaine, Domaine>> = { figures: 'force', locomotion: 'flexibilite' };
    if (delaissee && ouvertes.includes(delaissee.domaine as Domaine)) {
      suggestion = delaissee.domaine as Domaine;
      raison = delaissee.jours === null ? `pas encore travaillée sur ce palier` : `pas travaillée depuis ${delaissee.jours} jours`;
    } else if (objectif && ouvertes.includes(objectif) && BASE_DE[objectif] && bilanEntree?.points_forts.includes(BASE_DE[objectif] as Qualite)) {
      suggestion = objectif;
      raison = `ton objectif, et ta ${DOMAINE_LABELS[BASE_DE[objectif] as Domaine]} est déjà un point fort`;
    }
    return { suggestion, ouvertes, raison };
  }

  function renderAccueil(partie: 'present' | 'suite') {
    const tousNoeuds = [...tronc, ...branches];
    const plan = planSeance();
    const seanceDuJour = plan.elements;
    const cyclePlan = plan.cycle;
    // Étape en cours : le niveau de l'Armure à valider, ou le palier commun
    // aux 5 branches (règle de progression horizontale).
    let titreEtape = '';
    let sousTitreEtape = '';
    let noeudsEtape: NoeudMentorshipPublic[] = [];
    if (!troncComplet) {
      const n = [...tronc].sort((a, b) => a.niveau - b.niveau).find((t) => !idsAcquis.has(t.id));
      if (n) {
        noeudsEtape = [n];
        titreEtape = `Armure Organique · niveau ${n.niveau}`;
        sousTitreEtape = "Valide l'Armure Organique en entier pour ouvrir les cinq branches.";
      }
    } else {
      const palier = [1, 2, 3].find((nv) => branches.some((b) => b.niveau === nv && !idsAcquis.has(b.id)));
      if (palier) {
        noeudsEtape = ORDRE_DOMAINES.map((d) => branches.find((b) => b.domaine === d && b.niveau === palier)).filter((b): b is NoeudMentorshipPublic => !!b);
        const restants = noeudsEtape.filter((b) => !idsAcquis.has(b.id)).length;
        titreEtape = `Palier ${palier} · les cinq branches`;
        sousTitreEtape = palier < 3
          ? `Encore ${restants} branche${restants > 1 ? 's' : ''} à valider au niveau ${palier} pour débloquer le niveau ${palier + 1} partout.`
          : `Dernier palier : encore ${restants} branche${restants > 1 ? 's' : ''} à valider.`;
      }
    }

    // Retours en cours (vidéos envoyées / à retravailler), tous niveaux confondus.
    let enAttente = 0;
    let aRetravailler = 0;
    for (const n of tousNoeuds) {
      for (const ex of [...(n.exercices ?? []), ...(n.progressionBonus ?? [])]) {
        const st = statutExercice(n, ex);
        if (st === 'en_attente') enAttente += 1;
        if (st === 'refuse') aRetravailler += 1;
      }
    }

    // Idée clé du jour : un « À retenir » de la théorie déjà débloquée.
    const idees = tousNoeuds
      .filter((n) => estDeverrouille(n))
      .flatMap((n) => n.theorie.filter((f) => f.aRetenir).map((f) => ({ noeud: n, fragment: f })));
    const idee = idees.length > 0 ? idees[jourIndex % idees.length] : null;

    // Quête secondaire du moment : une progression bonus pas encore tentée.
    const quetes = tousNoeuds
      .filter((n) => estDeverrouille(n))
      .flatMap((n) => (n.progressionBonus ?? []).filter((ex) => statutExercice(n, ex) === null).map((ex) => ({ noeud: n, ex })));
    const quete = quetes.length > 0 ? quetes[(jourIndex * 7) % quetes.length] : null;

    // Coups de cœur : exercices aimés, à pratiquer pour le plaisir.
    const coupsDeCoeur = tousNoeuds
      .filter((n) => estDeverrouille(n))
      .flatMap((n) => [...(n.exercices ?? []), ...(n.progressionBonus ?? [])].filter((ex) => coeurs.has(moduleIdExercice(n, ex))).map((ex) => ({ noeud: n, ex })));

    const carte: React.CSSProperties = { background: FOND_CARTE, border: `1px solid ${BORDURE_CARTE}`, borderRadius: 12, padding: '16px 18px' };
    const titreCarte: React.CSSProperties = { fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte };
    const labelNoeud = (n: NoeudMentorshipPublic) => (n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine]);
    const couleurNoeud = (n: NoeudMentorshipPublic) => (n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine]);

    // --- Post-it : tout ce qui se lit (et n'est pas la séance) tient dans de
    // petits post-it à ouvrir. « (aperçu) » : visible en admin seulement.
    const jourCle = jourParisAujourdhui();
    const texte: React.CSSProperties = { fontSize: 14, color: COULEURS.texte, lineHeight: 1.55, margin: '0 0 6px' };
    const lien: React.CSSProperties = { background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, textDecoration: 'underline', textUnderlineOffset: 2 };
    const apercu = !plusLoinDevoile ? ' (aperçu)' : '';
    const postIts: PostItType[] = [];
    // Le QCM à réussir est dans la feuille de route (espace Entraînement).
    if (afficherMotsCoach && motsCoach.length > 0) {
      postIts.push({ id: `coach-${jourCle}-${motsCoach.map((m) => m.id).join('+')}`, titre: 'Le mot du coach', icone: <MessageCircle size={20} />, couleur: '#00FF91', resume: motsCoach[0]?.texte, importance: 100,
        contenu: <>{motsCoach.map((m) => <p key={m.id} style={texte}>{m.texte}</p>)}</> });
    }
    if (!troncComplet && !armureAcceleree) {
      postIts.push({ id: 'mode-accelere', titre: 'Déjà une bonne base ?', icone: <Zap size={20} />, couleur: '#029FD6', resume: profilSolide(bilanEntree) ? "D'après ton bilan, ce mode est fait pour toi." : "Ouvre les trois niveaux de l'Armure d'un coup.", importance: profilSolide(bilanEntree) ? 90 : 15,
        contenu: <>
          {profilSolide(bilanEntree) && <p style={{ ...texte, color: '#029FD6', fontWeight: 600 }}>D'après ton bilan, ce mode est fait pour toi.</p>}
          <p style={{ ...texte, color: COULEURS.texteAtt, fontSize: 13 }}>
            Si tu as déjà une bonne base en force et en mobilité, passe en mode accéléré : les trois niveaux de l'Armure s'ouvrent d'un coup. Tu réussis leurs QCM et tu envoies tes vidéos dans l'ordre que tu veux.
            L'Armure doit quand même être validée en entier : c'est ce qui garantit ta base avant d'ouvrir les cinq branches.
          </p>
          <form action={activerArmureAcceleree}>
            <button type="submit" style={{ fontSize: 13, fontWeight: 600, padding: '9px 18px', borderRadius: 999, border: '1px solid #029FD6', background: 'rgba(2,159,214,0.12)', color: COULEURS.texte, cursor: 'pointer', fontFamily: 'inherit' }}>Activer le mode accéléré</button>
          </form>
        </> });
    }
    postIts.push({ id: `phrase-${jourCle}`, titre: 'La phrase du jour', icone: <Quote size={20} />, couleur: '#C9A7FF', resume: `« ${phraseDuJour(0)} »`, importance: 50,
      contenu: <p style={{ ...texte, fontStyle: 'italic', fontSize: 16 }}>« {phraseDuJour(0)} »</p> });
    if (plusLoinDevoile || estAdmin) {
      if (revision.question || revision.faiteAujourdhui) {
        postIts.push({ id: `revision-${jourCle}`, titre: `Révision${apercu}`, icone: <Brain size={20} />, couleur: '#FFC24B', resume: revision.faiteAujourdhui ? 'Faite aujourd\'hui, bravo.' : 'Une question pour réviser la théorie.', importance: 60, termine: revision.faiteAujourdhui,
          contenu: <RevisionDuJour question={revision.question} faiteAujourdhui={revision.faiteAujourdhui} carte={{}}
            onRelire={() => { const n = tousNoeuds.find((x) => x.qcm.some((q) => q.id === revision.question?.id)); if (n) entrerBranche(n.domaine as Domaine | 'tronc', n.id, 'theorie'); }} /> });
      }
      if (idee) {
        postIts.push({ id: `idee-${jourCle}`, titre: `À retenir${apercu}`, icone: <Lightbulb size={20} />, couleur: couleurNoeud(idee.noeud), resume: idee.fragment.aRetenir, importance: 40,
          contenu: <>
            <p style={{ fontSize: 11, color: couleurNoeud(idee.noeud), letterSpacing: 0.8, fontWeight: 600, margin: '0 0 4px' }}>{labelNoeud(idee.noeud).toUpperCase()} · NIVEAU {idee.noeud.niveau} · {idee.fragment.titre}</p>
            <p style={{ ...texte, fontStyle: 'italic', fontSize: 15 }}>« {idee.fragment.aRetenir} »</p>
            <button type="button" onClick={() => entrerBranche(idee.noeud.domaine as Domaine | 'tronc', idee.noeud.id, 'theorie')} style={{ ...lien, color: couleurNoeud(idee.noeud) }}>Relire la théorie de ce niveau →</button>
          </> });
      }
      if (quete) {
        postIts.push({ id: `quete-${quete.noeud.id}-${quete.ex.id}`, titre: `Quête secondaire${apercu}`, icone: <Flame size={20} />, couleur: COULEUR_FLAMME.normal, resume: quete.ex.nom, importance: 30,
          contenu: <>
            <p style={{ ...texte, color: COULEURS.texteAtt, fontSize: 13 }}>Facultative : chaque quête secondaire validée fait grandir la flamme de son niveau.</p>
            <button type="button" onClick={() => entrerBranche(quete.noeud.domaine as Domaine | 'tronc', quete.noeud.id, 'pratique')} style={{ ...lien, fontSize: 14, color: COULEURS.texte }}>
              {quete.ex.nom} · <span style={{ color: couleurNoeud(quete.noeud) }}>{labelNoeud(quete.noeud)} niveau {quete.noeud.niveau}</span> →
            </button>
          </> });
      }
    }
    // Réponses de Sylvain aux blocages signalés (30 derniers jours).
    const reponsesBlocage = blocages.filter((b) => b.reponse && b.repondu_le && Date.now() - new Date(b.repondu_le).getTime() < 30 * 86400000);
    if (reponsesBlocage.length > 0) {
      postIts.push({ id: `blocage-${reponsesBlocage.map((b) => b.id.slice(0, 8)).join('+')}`, titre: 'Réponse de Sylvain', icone: <LifeBuoy size={20} />, couleur: '#029FD6', resume: reponsesBlocage[0]?.reponse ?? '', importance: 95,
        contenu: <>
          {reponsesBlocage.slice(0, 3).map((b) => {
            const [nId, eId] = b.module_id.split('::');
            const n = [...tronc, ...branches].find((x) => x.id === nId);
            const ex = n ? [...(n.exercices ?? []), ...(n.progressionBonus ?? [])].find((e) => e.id === eId) : undefined;
            return (
              <div key={b.id} style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 11, color: '#029FD6', letterSpacing: 0.8, fontWeight: 600, margin: '0 0 4px' }}>{(ex?.nom ?? 'Exercice').toUpperCase()}</p>
                <p style={{ ...texte, whiteSpace: 'pre-line' }}>{b.reponse}</p>
                {n && <button type="button" onClick={() => entrerBranche(n.domaine as Domaine | 'tronc', n.id, 'pratique')} style={{ ...lien, color: '#029FD6' }}>Voir l'exercice →</button>}
              </div>
            );
          })}
        </> });
    }

    const ligneEtape = (n: NoeudMentorshipPublic) => {
      const c = couleurNoeud(n);
      const exos = exercicesAValider(n);
      const faits = exos.filter((ex) => statutExercice(n, ex) === 'acquis').length;
      const acquis = idsAcquis.has(n.id);
      const accessible = estDeverrouille(n);
      const qcmOk = n.qcm.length === 0 || !!progression.get(n.id)?.quiz_reussi;
      const aRefaire = exos.find((ex) => statutExercice(n, ex) === 'refuse');
      const prochain = exos.find((ex) => statutExercice(n, ex) === null);
      // Simple état : les actions sont dans la feuille de route.
      const action = acquis ? 'Niveau validé'
        : !accessible ? 'Pas inclus dans ta formule actuelle'
        : aRefaire ? `À retravailler : ${aRefaire.nom}`
        : qcmOk && !prochain ? 'En attente du retour de Sylvain'
        : null;
      const pct = exos.length > 0 ? (faits / exos.length) * 100 : 0;
      return (
        <button
          key={n.id} type="button"
          onClick={() => entrerBranche(n.domaine as Domaine | 'tronc', n.id, !acquis && accessible && !qcmOk ? 'theorie' : 'pratique')}
          style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: `1px solid ${COULEURS.bordure}`, padding: '10px 0', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          <span style={{ flexShrink: 0, width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${acquis ? VERT_VALIDATION : c}`, background: acquis ? VERT_VALIDATION : 'transparent', color: '#04121A', fontSize: 13 }}>
            {acquis ? '✓' : ''}
          </span>
          <span style={{ flexGrow: 1, minWidth: 0 }}>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: acquis ? COULEURS.texteFaible : COULEURS.texte }}>{labelNoeud(n)} · niveau {n.niveau}</span>
              {!acquis && exos.length > 0 && <span style={{ marginLeft: 'auto', flexShrink: 0, fontSize: 12, fontWeight: 700, color: c }}>{faits}/{exos.length} validés</span>}
            </span>
            {!acquis && exos.length > 0 && (
              <span style={{ display: 'block', height: 4, borderRadius: 2, background: COULEURS.surfaceForte, overflow: 'hidden', margin: '6px 0 4px' }}>
                <span style={{ display: 'block', height: '100%', width: `${Math.max(pct, 3)}%`, background: c, borderRadius: 2 }} />
              </span>
            )}
            {action && <span style={{ display: 'block', fontSize: 12.5, color: COULEURS.texteAtt }}>{action}</span>}
          </span>
          <ChevronRight size={16} color={COULEURS.texteFaible} style={{ flexShrink: 0 }} />
        </button>
      );
    };
    const stat = (titre: string, valeur: string, unite: string, detail: string, couleurDetail?: string) => (
      <div style={{ flex: '1 1 0', minWidth: 0, background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: '9px 11px' }}>
        <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteAtt }}>{titre}</span>
        <span style={{ display: 'block', marginTop: 3, fontFamily: POLICE_DISPLAY, fontSize: 22, lineHeight: 1, color: COULEURS.texte }}>{valeur} <span style={{ fontFamily: 'inherit', fontSize: 12.5, color: COULEURS.texteAtt }}>{unite}</span></span>
        <span style={{ display: 'block', marginTop: 3, fontSize: 11.5, color: couleurDetail ?? COULEURS.texteFaible }}>{detail}</span>
      </div>
    );
    const lienEspace: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4, marginTop: 10, background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600 };

    return (
      partie === 'present' ? (
      <div data-guide="present" style={{ marginTop: 8, marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 860, marginInline: 'auto' }}>
        {/* En-tête : bonjour, accès au bilan d'entrée et au guide. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontFamily: POLICE_DISPLAY, fontSize: 'clamp(26px, 7vw, 36px)', letterSpacing: 0.4, margin: 0, color: COULEURS.texte, lineHeight: 1.05 }}>
              Bonjour{prenom ? ` ${prenom}` : ''}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: COULEURS.texteAtt }}>{phraseAccueil}</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {bilanEntree && <button type="button" onClick={() => setBilanOuvert((v) => !v)} style={{ fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', fontFamily: 'inherit' }}>Mon bilan</button>}
            <button type="button" onClick={() => setGuideOuvert(true)} style={{ fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 999, border: '1px solid #029FD6', background: 'transparent', color: '#029FD6', cursor: 'pointer', fontFamily: 'inherit' }}>? Guide</button>
          </div>
        </div>
        {(!bilanEntree || bilanOuvert) && <BilanEntreeForm initial={bilanEntree} onAnnuler={bilanEntree ? () => setBilanOuvert(false) : undefined} />}

        {/* FEUILLE DE ROUTE : ce qu'il y a à faire aujourd'hui, coché automatiquement. */}
          {seanceDuJour.length > 0 && (() => {
            // Feuille de route du jour : se coche seule d'après ce que l'élève a fait.
            const etape = noeudsEtapeEnCours().filter((n) => !idsAcquis.has(n.id));
            const avecQcm = etape.filter((n) => n.qcm.length > 0);
            const qcmFait = avecQcm.length > 0 && qcmsEnAttente.length === 0;
            const auj = jourParisAujourdhui();
            const perfsFaites = [...perfsParModule.values()].some((l) => l.some((pf) => jourParis(pf.cree_le) === auj));
            const seanceFaite = seanceTermineeAujourdhui || seanceTermineeLocale === auj;
            const videoEnvoyee = etape.some((n) => exercicesAValider(n).some((ex) => statutExercice(n, ex) === 'en_attente'));
            const aEnvoyer = etape.flatMap((n) => exercicesAValider(n).map((ex) => ({ n, ex })))
              .find(({ n, ex }) => statutExercice(n, ex) !== 'acquis' && statutExercice(n, ex) !== 'en_attente'
                && resultatsSemblentOk(ex.critereValidation, perfsParModule.get(moduleIdExercice(n, ex)) ?? [], jourParis));
            const lignes: { texte: string; fait: boolean; action: () => void }[] = [
              // Routines fondamentales : fortement recommandées avant l'Armure (jamais bloquantes).
              ...(!routinesPretes ? [{ texte: 'Travailler les 3 routines fondamentales', fait: false,
                action: () => ouvrirEspace('routines') }] : []),
              ...(avecQcm.length > 0 ? [{ texte: qcmFait ? 'Théorie lue et QCM réussi' : `Lire la théorie et réussir le QCM (${labelNoeud(qcmsEnAttente[0] ?? avecQcm[0])} niveau ${(qcmsEnAttente[0] ?? avecQcm[0]).niveau})`, fait: qcmFait,
                action: () => { const n = qcmsEnAttente[0] ?? avecQcm[0]; entrerBranche(n.domaine as Domaine | 'tronc', n.id, 'theorie'); } }] : []),
              // Pas de séance du jour tant que les routines ne sont pas travaillées (Sylvain, 10/12/2026).
              ...(routinesPretes ? [{ texte: 'Faire ma séance du jour', fait: seanceFaite, action: () => setSeanceOuverte(true) }] : []),
              { texte: 'Noter mes performances', fait: perfsFaites, action: () => setSeanceOuverte(true) },
              // Envoyer sa vidéo (Sylvain, 10/12/2026) : proposé quand les résultats notés semblent
              // atteindre le critère de validation ; c'est l'élève qui décide d'envoyer.
              ...(aEnvoyer ? [{ texte: `Envoyer ma vidéo : ${aEnvoyer.ex.nom}`, fait: false, action: () => setEnvoiOuvert(aEnvoyer) }]
                : videoEnvoyee ? [{ texte: 'Vidéo envoyée à Sylvain', fait: true, action: () => setSeanceOuverte(true) }] : []),
            ];
            return (
              <Espace guide="feuille" icone={<ListChecks size={21} />} couleur={COULEUR_ESPACE.feuille} titre="Feuille de route" signature={lignes.some((l) => !l.fait) ? `${new Date().toDateString()}|${lignes.filter((l) => !l.fait).map((l) => l.texte).join('|')}` : ''}
                badge={<Pastille couleur={COULEUR_ESPACE.feuille}>{lignes.filter((l) => l.fait).length}/{lignes.length}</Pastille>}>
                {lignes.map((l) => (
                  <button key={l.texte} type="button" onClick={l.action}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 42, padding: '6px 0', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                    <span aria-hidden style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: `1.5px solid ${l.fait ? '#00FF91' : COULEURS.bordure}`, background: l.fait ? 'rgba(0,255,145,0.2)' : 'transparent', color: '#00FF91', fontSize: 14, fontWeight: 700 }}>{l.fait ? '✓' : ''}</span>
                    <span style={{ flexGrow: 1, fontSize: 14, color: l.fait ? COULEURS.texteFaible : COULEURS.texte, textDecoration: l.fait ? 'line-through' : 'none' }}>
                      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{l.fait ? 'Fait : ' : 'À faire : '}</span>{l.texte}
                    </span>
                    {!l.fait && <ChevronRight size={16} color={COULEURS.texteFaible} style={{ flexShrink: 0 }} />}
                  </button>
                ))}
              </Espace>
            );
          })()}
        {/* ROUTINES FONDAMENTALES : à maîtriser avant l'Armure, puis à piocher pour l'échauffement. */}
        <Espace guide="routines" icone={<Repeat size={21} />} couleur={COULEUR_ROUTINES} titre="Routines fondamentales" signature={routinesPretes ? 'pretes' : 'a-travailler'}
          badge={routinesPretes ? <Pastille couleur="#00FF91">Prêtes</Pastille> : <Pastille couleur={COULEUR_ROUTINES}>Recommandé</Pastille>}>
          <RoutinesFondamentales onOuvrirVideo={(url, titre) => setVideoOuverteChemin({ url, titre })} />
        </Espace>
        {/* ENTRAÎNEMENT : la priorité, la séance du jour, les coups de cœur. */}
        <Espace guide="seance" icone={<Dumbbell size={21} />} couleur={COULEUR_ESPACE.entrainement} titre="Entraînement" signature={new Date().toDateString()}>
          {cyclePlan && !cyclePlan.choisie && (
            <div style={{ marginBottom: 12 }}>
              <p style={{ fontSize: 14, fontWeight: 600, color: COULEURS.texte, margin: '0 0 4px' }}>Ta priorité aujourd'hui ?</p>
              <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 10px', lineHeight: 1.5 }}>Elle devient l'essentiel de ta séance. Tenue : +{XP_PRIORITE_TENUE} XP.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {cyclePlan.suggestion && (
                  <button type="button" onClick={() => void choisirPriorite(cyclePlan.suggestion as Domaine)}
                    style={{ fontSize: 14, fontWeight: 700, padding: '10px 16px', borderRadius: 999, border: `1px solid ${DOMAINE_COULEURS[cyclePlan.suggestion as Domaine]}`, background: `${DOMAINE_COULEURS[cyclePlan.suggestion as Domaine]}22`, color: COULEURS.texte, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {dernierePriorite?.priorite === cyclePlan.suggestion ? 'On continue' : 'Suggéré'} : {DOMAINE_LABELS[cyclePlan.suggestion as Domaine]}
                  </button>
                )}
                {cyclePlan.options.filter((o) => o.cle !== cyclePlan.suggestion).map((o) => (
                  <button key={o.cle} type="button" onClick={() => void choisirPriorite(o.cle as Domaine)}
                    style={{ fontSize: 13, padding: '9px 14px', borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {o.label}
                  </button>
                ))}
                {cyclePlan.raison && afficherMotsCoach && (
                  <p style={{ flexBasis: '100%', margin: 0, fontSize: 12, color: COULEURS.texteFaible }}>Pourquoi {DOMAINE_LABELS[cyclePlan.suggestion as Domaine]} : {cyclePlan.raison}.</p>
                )}
              </div>
            </div>
          )}
          {seanceDuJour.length > 0 && (
            <button
              type="button" onClick={() => setSeanceOuverte(true)}
              style={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 14, width: '100%', minHeight: 104, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                padding: '16px 16px', borderRadius: 14, border: '1px solid #ff00aa', background: 'linear-gradient(120deg, rgba(255,0,190,0.38) 0%, rgba(229,28,186,0.16) 45%, rgba(12,32,64,0.9) 100%)' }}
            >
              <img src="/logo.png" alt="" aria-hidden style={{ position: 'absolute', right: -18, bottom: -10, height: '115%', opacity: 0.2, pointerEvents: 'none' }} />
              <span style={{ position: 'relative', flexShrink: 0, width: 48, height: 48, borderRadius: '50%', border: '2px solid #ff00aa', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.25)' }}>
                <Play size={22} color="#ff00aa" fill="#ff00aa" />
              </span>
              <span style={{ position: 'relative', flexGrow: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: POLICE_DISPLAY, fontSize: 'clamp(20px, 5.6vw, 26px)', lineHeight: 1.05, color: 'white', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  {seanceCommencee ? 'Reprendre ma séance' : 'Séance du jour'}
                </span>
                <span style={{ display: 'block', fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 6 }}>
                  {[...new Set(seanceDuJour.filter((e) => e.essentiel).map((e) => e.libelleNiveau.split(' · ')[0]))].join(' + ')} · {formaterDureeCourte(dureeSeance)} · {seanceDuJour.filter((e) => !e.recuperation).length} exercices
                </span>
              </span>
            </button>
          )}
          {(() => {
            const etapeIds = new Set(noeudsEtapeEnCours().map((n) => n.id));
            const prios = [...tronc, ...branches].filter((n) => etapeIds.has(n.id)).flatMap((n) => exercicesAValider(n).filter((ex) => prioritairesObjectifs.has(moduleIdExercice(n, ex))).map((ex) => ex.nom));
            return (
              <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '10px 0 0', lineHeight: 1.45 }}>
                <span style={{ color: '#FFC24B' }}>★</span> {prios.length > 0 ? <>Ta priorité : <strong style={{ color: COULEURS.texte }}>{prios.join(', ')}</strong></> : 'Choisis ta priorité : touche ★ sur un objectif de ta séance.'}
              </p>
            );
          })()}
        </Espace>
        {plaisirOuvert && (
          <FeuilleModale onFermer={() => setPlaisirOuvert(false)}>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, margin: '0 0 6px', color: '#FF2D78' }}>Pour le plaisir</p>
            <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 14px', lineHeight: 1.5 }}>Tes coups de cœur. À pratiquer quand tu veux, sans objectif : tu as le droit d'être moyen dans ce que tu aimes.</p>
            {coupsDeCoeur.length === 0 ? (
              <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Pas encore de coup de cœur : touche le ♥ d'un exercice que tu aimes pour le retrouver ici.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {coupsDeCoeur.map(({ noeud, ex }) => (
                  <button key={moduleIdExercice(noeud, ex)} type="button" onClick={() => { setPlaisirOuvert(false); entrerBranche(noeud.domaine as Domaine | 'tronc', noeud.id, 'pratique'); }}
                    style={{ fontSize: 13, padding: '8px 13px', borderRadius: 999, border: `1px solid ${couleurNoeud(noeud)}66`, background: 'transparent', color: COULEURS.texte, cursor: 'pointer', fontFamily: 'inherit' }}>
                    ♥ {ex.nom}
                  </button>
                ))}
              </div>
            )}
          </FeuilleModale>
        )}

        {/* PROGRESSION : tout ce qui situe l'élève (rang et XP, étape, semaine, retours). */}
        <Espace guide="progression" icone={<TrendingUp size={21} />} couleur={COULEUR_ESPACE.progression} titre="Progression" signature={`${niveau.niveau}`}>
          <BandeauXP large xpTotal={xpTotal} niveau={niveau} serie={serie} actif={false} onOuvrir={() => { setVueBranche(null); marquerVu('progression'); setOnglet('progression'); }} />
          <div style={{ display: 'flex', gap: 8, margin: '10px 0 4px' }}>
            {stat('Cette semaine', `${donneesCoach.seancesSemaine}`, 'séance' + (donneesCoach.seancesSemaine > 1 ? 's' : ''), '3 à 5 conseillées', donneesCoach.seancesSemaine >= 3 ? '#00FF91' : undefined)}
            {stat('XP de la semaine', `+${xpSemaine}`, 'XP', 'en venant t\'entraîner')}
          </div>
          {noeudsEtape.length > 0 ? (
            <>
              <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '10px 0 4px', lineHeight: 1.45 }}><strong style={{ color: COULEURS.texteAtt }}>{titreEtape}</strong> — {sousTitreEtape}</p>
              <div style={{ display: 'flex', flexDirection: 'column' }}>{noeudsEtape.map(ligneEtape)}</div>
            </>
          ) : (
            <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '10px 0 0' }}>Parcours terminé : tous les niveaux sont validés. Les quêtes secondaires restent ouvertes.</p>
          )}
          {(enAttente > 0 || aRetravailler > 0) && (
            <button type="button" onClick={() => setOnglet('validation')}
              style={{ marginTop: 6, width: '100%', textAlign: 'left', background: 'none', border: `1px solid ${COULEURS.bordure}`, borderRadius: 10, padding: '9px 12px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, color: COULEURS.texteAtt }}>
              {enAttente > 0 && <span style={{ color: '#FFC24B' }}>{enAttente} vidéo{enAttente > 1 ? 's' : ''} en attente de retour</span>}
              {enAttente > 0 && aRetravailler > 0 && ' · '}
              {aRetravailler > 0 && <span style={{ color: '#ff6b6b' }}>{aRetravailler} à retravailler</span>}
              {' →'}
            </button>
          )}
          <button type="button" onClick={() => { marquerVu('parcours'); setVueBranche(null); setArbreDeplie(true); setOnglet('parcours'); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* idem */ } }} style={{ ...lienEspace, color: COULEUR_ESPACE.progression }}>
            Voir mon arbre <ChevronRight size={16} />
          </button>
        </Espace>

        {/* MESSAGES : QCM à réussir, réponses de Sylvain, mot du coach, phrase du jour… */}
        {bilanEntree && postIts.length > 0 && <EspaceMessages postIts={postIts} />}
      </div>
      ) : null
    );
  }

  function entrerBranche(d: Domaine | 'tronc', noeudCibleId?: string, ongletCible?: 'theorie' | 'pratique') {
    ongletCibleRef.current = ongletCible ?? null;
    // Avec le nouveau modèle par palier, une branche n'est plus jamais
    // entièrement exclue -- seuls certains de ses niveaux peuvent être
    // verrouillés (géré par estDeverrouille/niveauInclus, nœud par nœud).
    // On peut donc toujours entrer dans le chemin d'une branche.
    noeudCibleRef.current = noeudCibleId ?? null;
    setVueBranche(d);
  }


  // Billes de connexion ET arrêt des traits calculés dans le MÊME repère
  // (0-100, celui des traits) avec les MÊMES marges fixes -- alignement
  // garanti par construction : le trait s'arrête exactement là où la bille
  // est dessinée, quelle que soit la taille réelle du conteneur à l'écran.
  const POINT_MARGE_X = 6;
  const POINT_MARGE_Y = 4.5;

  // Simulation : les traits s'allument une fois l'Armure complète (étape 3).
  const traitsActifs = simu !== null ? simu >= 3 : troncComplet;
  const lignes = useMemo(() => {
    const segs: { d: string; active: boolean; key: string }[] = [];
    ORDRE_DOMAINES.forEach((d) => {
      const x = BRANCH_X[d];
      // découpé en DEUX segments distincts (niveau1<->niveau2, niveau2<->niveau3)
      // au lieu d'une ligne unique -- une ligne unique traverserait le nœud du
      // milieu en son centre exact, puisqu'il ne serait alors qu'un point de
      // passage et non une extrémité reculée.
      segs.push({ d: tracePath(x, BRANCH_LEVEL_Y[1] - POINT_MARGE_Y, BRANCH_LEVEL_Y[2] + POINT_MARGE_Y, x), active: traitsActifs, key: `branche-${d}-12` });
      segs.push({ d: tracePath(x, BRANCH_LEVEL_Y[2] - POINT_MARGE_Y, BRANCH_LEVEL_Y[3] + POINT_MARGE_Y, x), active: traitsActifs, key: `branche-${d}-23` });
      // jonction vers le tronc : chaque branche descend individuellement
      // jusqu'au premier nœud de l'armure (pas de point de convergence
      // partagé avant le tronc -- 5 traits distincts, pas 4 qui fusionnent).
      // Toutes finissent au MÊME point fixe (TRUNK_POS[3]-marge) :
      // ce point est exactement le sommet de l'ellipse (rx=POINT_MARGE_X,
      // ry=POINT_MARGE_Y), donc la marge à utiliser ici est POINT_MARGE_Y,
      // point final -- peu importe l'angle d'approche de la courbe, puisque
      // ce n'est pas l'angle de la courbe qui compte mais la position de ce
      // point fixe par rapport à l'ellipse.
      // Départ : la bille du BAS du niveau 1 (y + marge, l'axe y descend). Avec
      // « - marge », le trait partait de la bille du haut et traversait la pastille.
      segs.push({ d: tracePath(x, BRANCH_LEVEL_Y[1] + POINT_MARGE_Y, TRUNK_POS[3].y - POINT_MARGE_Y, TRUNK_POS[3].x), active: traitsActifs, key: `jonction-${d}` });
    });
    return segs;
  }, [traitsActifs]);

  // Position + couleur + intensité de CHAQUE nœud, dans le même repère que
  // les traits -- sert à la fois à placer les billes et à dessiner
  // l'anneau (en ellipse : rx/ry choisis pour redevenir un cercle visuel
  // parfait une fois le repère étiré par le conteneur, quelle que soit sa
  // taille réelle -- voir POINT_MARGE_X/Y).
  const noeudsRepere = useMemo(() => {
    const items: { x: number; y: number; couleur: string; intensite: 'shadow' | 'lit' | 'neon'; key: string }[] = [];
    const ajouter = (x: number, y: number, couleur: string, statut: StatutAffiche, key: string) => {
      const intensite: 'shadow' | 'lit' | 'neon' = statut === 'locked' ? 'shadow' : statut === 'acquis' ? 'neon' : 'lit';
      items.push({ x, y, couleur, intensite, key });
    };
    branches.forEach((n) => ajouter(BRANCH_X[n.domaine as Domaine], BRANCH_LEVEL_Y[n.niveau], DOMAINE_COULEURS[n.domaine as Domaine], statutAffiche(n), n.id));
    tronc.forEach((n) => ajouter(TRUNK_POS[n.niveau].x, TRUNK_POS[n.niveau].y, COULEUR_TRONC, statutAffiche(n), n.id));
    return items;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branches, tronc, simu]);

  // Les 4 billes de chaque nœud (haut/bas/gauche/droite) -- décoratives sur
  // les côtés gauche/droite, mais haut/bas tombent pile sur le point où les
  // traits ci-dessus s'arrêtent.
  const billes = useMemo(() => {
    const pts: { x: number; y: number; couleur: string; intensite: 'shadow' | 'lit' | 'neon'; key: string }[] = [];
    noeudsRepere.forEach(({ x, y, couleur, intensite, key }) => {
      pts.push({ x: x - POINT_MARGE_X, y, couleur, intensite, key: `${key}-l` });
      pts.push({ x: x + POINT_MARGE_X, y, couleur, intensite, key: `${key}-r` });
      pts.push({ x, y: y - POINT_MARGE_Y, couleur, intensite, key: `${key}-t` });
      pts.push({ x, y: y + POINT_MARGE_Y, couleur, intensite, key: `${key}-b` });
    });
    return pts;
  }, [noeudsRepere]);

  // L'anneau de chaque nœud, en ellipse dans ce même repère (rx=POINT_MARGE_X,
  // ry=POINT_MARGE_Y) -- puisque le SVG est étiré pour coller à un
  // conteneur d'aspect 3/4 quelle que soit sa taille réelle, cette ellipse
  // redevient TOUJOURS un cercle visuellement parfait après étirement, et
  // coïncide par construction avec l'endroit où les traits s'arrêtent.
  const anneaux = useMemo(() => noeudsRepere, [noeudsRepere]);


  // Vue courte de l'arbre : on rogne le haut quand les niveaux qui s'y
  // trouvent sont invisibles, et l'arbre s'efface progressivement vers le
  // haut (masque en % de la hauteur de l'arbre complet ; niveaux à 38 %,
  // 21 % et 5 %).
  const palierArbre = palierVisibleBranches();
  const idsSeance = new Set(planSeance().elements.map((e) => e.moduleId));
  const idsEtapeEnCours = new Set(noeudsEtapeEnCours().map((n) => n.id));
  // Niveau(x) en cours : ils clignotent, avec « Tu es ici ».
  const idsIci = simu !== null
    ? new Set([...tronc, ...branches].filter((n) => etapeSimu(n) === simu).map((n) => n.id))
    : new Set(noeudsEtapeEnCours().filter((n) => !idsAcquis.has(n.id)).map((n) => n.id));
  const rognageArbre = palierArbre === 0 ? 0.14 : 0;
  const fonduArbre: string | null =
    palierArbre === 0 ? 'linear-gradient(to bottom, transparent 14%, rgba(0,0,0,0.14) 21%, rgba(0,0,0,0.75) 38%, black 50%)'
    : palierArbre === 1 ? 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.14) 5%, rgba(0,0,0,0.75) 21%, black 32%)'
    : palierArbre === 2 ? 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.75) 5%, black 14%)'
    : null;

  const noeudSelectionne = selection ? [...tronc, ...branches].find((n) => n.id === selection) ?? null : null;
  const ORDRE_VISUEL: Domaine[] = ['connexion', 'flexibilite', 'force', 'figures', 'locomotion'];

  return (
    <div style={{ fontFamily: POLICE_CORPS, paddingBottom: 96 }}>
      <style dangerouslySetInnerHTML={{ __html: `
        /* Petits écrans : les accroches des branches sous les icônes prennent trop de place. */
        @media (max-width: 480px) { .mpb-accroche { display: none; } }
        @keyframes pulse-noeud { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        @keyframes ici-halo { 0% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.55); opacity: 0; } }
        @keyframes ici-lueur { 0%, 100% { filter: drop-shadow(0 0 2px currentColor); } 50% { filter: drop-shadow(0 0 14px currentColor) brightness(1.35); } }
        @keyframes ici-texte { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
        @keyframes glow-acquis { 0%, 100% { filter: drop-shadow(0 0 3px currentColor); } 50% { filter: drop-shadow(0 0 8px currentColor); } }
        @keyframes flame-shift { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        /* Sur mobile : le rail flotte à gauche (compact, colonne verticale
           inchangée), le titre/résumé du niveau vient s'écouler à côté --
           puis la barre de sous-onglets et tout ce qui suit s'en libèrent
           (clear) pour repasser en pleine largeur d'écran, comme demandé.
           Technique par flottement plutôt que réorganisation du JSX :
           beaucoup plus sûr sur un bloc de contenu aussi imbriqué. */
        @media (max-width: 640px) {
          .chemin-branche { display: block !important; }
          .chemin-branche > .chemin-rail { float: left !important; max-height: none !important; margin-right: 12px !important; padding: 4px !important; }
          .chemin-rail .chemin-connecteur { height: 8px !important; }
          .chemin-rail .chemin-pastille { width: 34px !important; height: 34px !important; font-size: 10px !important; }
          .chemin-rail .chemin-ici { font-size: 9px !important; margin-top: 3px !important; }
          .chemin-onglets { clear: both !important; }
          /* Sur mobile, les badges (validation + icône) de chaque ligne
             d'exercice prennent trop de place à côté d'un nom parfois long
             ('RING PUSH UPS UNILATÉRALES ASSISTEES') -- réduits pour
             laisser le nom respirer, plutôt que de le tronquer. */
          .bloc-exercice-check { width: 26px !important; height: 26px !important; font-size: 14px !important; }
          .bloc-exercice-icone { width: 28px !important; height: 28px !important; }
          .bloc-exercice-nom-groupe { gap: 7px !important; }
        }
      ` }} />

      {/* Sous-menu de la section (Parcours, Bilan), dévoilé petit à petit. */}
      <SousNavigation onglet={onglet} visibles={ongletsDevoiles as Set<Onglet>} nouveaux={ongletsNouveaux} admin={!!estAdmin}
        onChange={(o) => { marquerVu(o); setVueBranche(null); setSeanceOuverte(false); if (o === 'parcours') { setArbreDeplie(true); } setOnglet(o); }} />
      <GuideMentorat ouvert={guideOuvert} onFermer={() => setGuideOuvert(false)} branchesOuvertes={troncComplet}
        avantEtape={(cible) => { setVueBranche(null); setSeanceOuverte(false); setOnglet('arbre'); if (cible === 'arbre') setArbreDeplie(true); }} />

      {estAdmin && (
        <div style={{ marginBottom: 12, padding: '10px 12px', border: `1px dashed ${COULEURS.bordure}`, borderRadius: 8 }}>
          <span style={{ fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Parcours de l&apos;élève (admin) — chaque étape inclut celles d&apos;avant
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
            {ETAPES_PARCOURS.map(({ id, label }, i) => (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {i > 0 && <span style={{ color: COULEURS.bordure, fontSize: 12 }}>→</span>}
                <button
                  onClick={() => setApercu(id)}
                  style={{
                    fontSize: 11, padding: '4px 10px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
                    border: `1px solid ${apercu === id ? '#ff00aa' : COULEURS.bordure}`,
                    background: apercu === id ? 'rgba(255,0,170,0.12)' : 'transparent',
                    color: apercu === id ? '#ff00aa' : COULEURS.texteFaible,
                  }}
                >
                  {label}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {estAdmin && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 20, padding: '10px 12px', border: `1px dashed ${COULEURS.bordure}`, borderRadius: 8 }}>
          <span style={{ fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Formule payée (admin) — indépendant du parcours ci-dessus
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {([
              ['reel', 'Réelle'],
              ['illimite', 'Illimitée'],
              ['armure', 'Armure seule'],
              ['niveau1', 'Jusqu\'au niveau 1'],
              ['niveau2', 'Jusqu\'au niveau 2'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setApercuAcces(id)}
                style={{
                  fontSize: 11, padding: '4px 10px', borderRadius: 999, cursor: 'pointer',
                  border: `1px solid ${apercuAcces === id ? '#ff8a00' : COULEURS.bordure}`,
                  background: apercuAcces === id ? 'rgba(255,138,0,0.12)' : 'transparent',
                  color: apercuAcces === id ? '#ff8a00' : COULEURS.texteFaible,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(onglet === 'arbre' || onglet === 'parcours') && vueBranche && (
        <div>
          {/* Fil d'Ariane — toujours visible, jamais l'arbre entier derrière */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 18, fontSize: 12 }}>
            <button
              onClick={() => { setVueBranche(null); setNoeudPanneauId(null); }}
              style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', padding: 0, fontSize: 12 }}
            >
              ← Vue globale
            </button>
            <span style={{ color: COULEURS.texteFaible }}>/</span>
            <span style={{ color: vueBranche === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[vueBranche], fontWeight: 600 }}>
              {vueBranche === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[vueBranche]}
            </span>
          </div>

          <div className="chemin-branche" style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
            {/* Rail — chemin vertical de pastilles, socle en bas / progression en haut */}
            <div className="chemin-rail" style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', maxHeight: 560, overflowY: 'auto', overflowX: 'visible', padding: '8px 28px' }}>
              {noeudsChemin.filter((n) => n.domaine === 'tronc' || visibiliteBranche(n.niveau) !== 'cache').map((noeud, i) => {
                const statut = statutAffiche(noeud);
                const vis = noeud.domaine === 'tronc' ? 'net' : visibiliteBranche(noeud.niveau);
                const estCourant = noeud.id === noeudCourantId;
                const estSelectionne = noeud.id === noeudPanneauId;
                const couleurNoeud = noeud.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[noeud.domaine as Domaine];
                const inerte = statut === 'locked' || vis !== 'net';
                // Seul le nœud sélectionné reste en couleur pleine -- les autres
                // sont grisés (même débloqués/acquis), sinon impossible de
                // repérer où on se trouve dans le chemin d'un coup d'œil.
                const couleur = estSelectionne ? couleurNoeud : COULEURS.texteFaible;
                return (
                  <div key={noeud.id} ref={estCourant ? refNoeudCourant : undefined} aria-hidden={vis !== 'net' || undefined}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', filter: vis === 'flou' ? 'blur(2.5px)' : vis === 'fondu' ? 'blur(4px)' : undefined, opacity: vis === 'flou' ? 0.55 : vis === 'fondu' ? 0.18 : 1, pointerEvents: vis !== 'net' ? 'none' : undefined }}>
                    {i > 0 && <div className="chemin-connecteur" style={{ width: 2, height: 20, background: inerte ? COULEURS.bordure : `${couleur}66` }} />}
                    <button
                      className="chemin-pastille"
                      onClick={() => { if (!inerte) { setNoeudPanneauId(noeud.id); setOngletNoeud('pratique'); } }}
                      aria-label={noeud.titre}
                      style={{
                        width: estSelectionne ? 60 : 50, height: estSelectionne ? 60 : 50, borderRadius: '50%', flexShrink: 0,
                        position: 'relative',
                        border: `${estSelectionne ? 2 : 1.5}px solid ${inerte ? COULEURS.texteFaible : couleur}`,
                        background: noeud.image ? COULEURS.fond : statut === 'acquis' && estSelectionne ? `${couleur}22` : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: inerte ? 'default' : 'pointer',
                        boxShadow: estSelectionne ? `0 0 6px ${couleur}, 0 0 16px ${couleur}aa, 0 0 32px ${couleur}55` : 'none',
                        opacity: estSelectionne ? 1 : 0.55,
                        transition: 'all 0.15s',
                      }}
                    >
                      {idsIci.has(noeud.id) && <span aria-hidden style={{ position: 'absolute', inset: -7, borderRadius: '50%', border: `2px solid ${couleurNoeud}`, animation: 'ici-halo 1.6s ease-out infinite', pointerEvents: 'none' }} />}
                      {noeud.image ? (
                        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={noeud.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: inerte ? 0.4 : statut === 'acquis' ? 1 : 0.9, filter: inerte || !estSelectionne ? 'brightness(0.5) grayscale(0.6)' : 'none' }} />
                        </div>
                      ) : inerte ? (
                        <span style={{ fontSize: 14, opacity: 0.6 }}>🔒</span>
                      ) : statut === 'acquis' ? (
                        <span style={{ color: couleur, fontSize: 18 }}>✓</span>
                      ) : (
                        <span style={{ color: couleur, fontSize: 12, fontFamily: POLICE_DISPLAY }}>{noeud.niveau}</span>
                      )}
                    </button>
                    {idsIci.has(noeud.id) && (
                      <span className="chemin-ici" style={{ marginTop: 6, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, color: couleurNoeud, animation: 'ici-texte 1.6s ease-in-out infinite' }}>Tu es ici</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Panneau accordéon — contenu du nœud sélectionné dans le rail */}
            <div style={{ flexGrow: 1, minWidth: 0 }}>
              {(() => {
                const noeud = noeudsChemin.find((n) => n.id === noeudPanneauId);
                if (!noeud) return <p style={{ fontSize: 13, color: COULEURS.texteFaible }}>Choisis un niveau sur le chemin à gauche.</p>;
                const statut = statutAffiche(noeud);
                const label = noeud.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[noeud.domaine as Domaine];
                const couleur = noeud.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[noeud.domaine as Domaine];
                const aDesExercices = (noeud.exercices?.length ?? 0) > 0;
                const outil = noeud.domaine !== 'tronc' ? OUTIL_PAR_BRANCHE[noeud.domaine as Domaine] : undefined;
                const progUnique = progression.get(noeud.id);
                // Modèle à exercices : le QCM du niveau est la porte d'entrée --
                // tant qu'il n'est pas réussi, l'envoi des vidéos reste verrouillé
                // (vérifié aussi côté serveur dans soumettreVideoExercice).
                const qcmABloquer = aDesExercices && !estAdmin && noeud.qcm.length > 0 && statut !== 'acquis' && !progUnique?.quiz_reussi;

                if (statut === 'locked') {
                  return (
                    <div>
                      <span style={{ fontSize: 11, color: couleur, letterSpacing: 1, fontWeight: 600 }}>{label.toUpperCase()} · NIVEAU {noeud.niveau}</span>
                      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, margin: '2px 0 8px', color: COULEURS.texte }}>{noeud.titre}</h2>
                      <p style={{ color: COULEURS.texteFaible, fontSize: 13 }}>🔒 Ce niveau est encore verrouillé.</p>
                    </div>
                  );
                }

                return (
                  <div>
                    <span style={{ fontSize: 11, color: couleur, letterSpacing: 1, fontWeight: 600 }}>{label.toUpperCase()} · NIVEAU {noeud.niveau}</span>
                    <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, margin: '2px 0 4px', color: COULEURS.texte }}>{noeud.titre}</h2>
                    <p style={{ color: COULEURS.texteAtt, fontSize: 13, lineHeight: 1.6, margin: '4px 0 14px' }}>{noeud.resume}</p>

                    {/* Sous-onglets propres à ce nœud — restent cliquables en haut,
                        une seule vue à la fois, plutôt que tout empilé en accordéons.
                        L'onglet Outil n'a de sens que pour les branches (lien dédié) --
                        le tronc n'en a jamais eu, ses outils sont désormais rattachés
                        directement à chaque objectif dans l'onglet Objectifs. */}
                    <div className="chemin-onglets" style={{ display: 'flex', gap: 4, marginBottom: 16, padding: 4, borderRadius: 12, border: `1px solid ${BORDURE_PANNEAU}`, background: COULEURS.fond, position: 'sticky', top: 0, zIndex: 1 }}>
                      {([
                        ['pratique', 'objectifs', 'Objectifs'],
                        ['theorie', 'theorie', 'Théorie'],
                        ...(noeud.domaine !== 'tronc' ? [['outil', 'outil', 'Outil'] as const] : []),
                        ['journal', 'journal', 'Journal'],
                      ] as const).map(([id, icone, titreOnglet]) => (
                        <button
                          key={id} type="button" onClick={() => setOngletNoeud(id)}
                          style={{
                            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                            fontSize: 12, padding: '8px 6px', borderRadius: 9, cursor: 'pointer', textAlign: 'center',
                            background: ongletNoeud === id ? `${couleur}22` : 'none',
                            border: ongletNoeud === id ? `1px solid ${couleur}66` : '1px solid transparent',
                            color: ongletNoeud === id ? couleur : COULEURS.texteFaible,
                            fontWeight: ongletNoeud === id ? 700 : 400,
                          }}
                        >
                          <IconeExercice type={icone} taille={15} couleur={ongletNoeud === id ? couleur : COULEURS.texteFaible} />
                          {titreOnglet}
                        </button>
                      ))}
                    </div>

                    {ongletNoeud === 'pratique' && (
                      <div>
                        {aDesExercices ? (
                          <>
                            {(() => {
                              const exercicesValides = noeud.exercices!.filter((ex) => ex.theme !== 'recuperation');
                              const parTheme = (theme: 'force' | 'mobilite') => exercicesValides.filter((ex) => ex.theme === theme);
                              const sansTheme = exercicesValides.filter((ex) => !ex.theme);
                              // Récupération cumulative : la bibliothèque d'outils santé grandit avec
                              // l'avancée dans le domaine (tronc ou branche) -- on affiche donc aussi
                              // ceux déjà débloqués aux niveaux précédents, pas seulement ceux propres
                              // à ce nœud. moduleIdExercice a besoin du nœud D'ORIGINE de chaque
                              // exercice pour calculer la bonne clé de progression.
                              const noeudsDomaine = noeud.domaine === 'tronc' ? tronc : branches.filter((n) => n.domaine === noeud.domaine);
                              const exercicesRecupCumules = noeudsDomaine
                                .filter((n) => n.niveau <= noeud.niveau)
                                .flatMap((n) => (n.exercices ?? []).filter((ex) => ex.theme === 'recuperation').map((ex) => ({ ex, noeudSource: n })));
                              const nbValides = exercicesValides.filter((ex) => progression.get(moduleIdExercice(noeud, ex))?.statut === 'acquis').length;
                              const pct = exercicesValides.length > 0 ? Math.round((nbValides / exercicesValides.length) * 100) : 0;
                              return (
                                <>
                                  {qcmABloquer && (
                                    <BandeauQCMRequis couleur={couleur} onPasserQCM={() => setOngletNoeud('theorie')} />
                                  )}
                                  <div className={CLASSE_FLUX} style={{ ...cadreNeon(), borderRadius: 14, padding: 14, marginBottom: 14 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span style={{
                                          flexShrink: 0, width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                          background: 'transparent',
                                        }}><IconeExercice type="objectifs" taille={32} couleur={couleur} /></span>
                                        <div>
                                          <p style={{ fontSize: 18, fontWeight: 700, color: COULEURS.texte, margin: 0 }}>Objectifs</p>
                                          <p style={{ fontSize: 11, color: COULEURS.texteFaible, margin: '2px 0 0' }}>Touche un exercice pour son détail</p>
                                        </div>
                                      </div>
                                      <div style={{
                                        display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, padding: '6px 14px', borderRadius: 999,
                                        border: `1px solid ${noeud.domaine === 'tronc' ? MAGENTA_NEON : couleur}`,
                                      }}>
                                        <span style={{ fontSize: 12, fontWeight: 700, color: noeud.domaine === 'tronc' ? MAGENTA_NEON : couleur }}>{nbValides}/{exercicesValides.length}</span>
                                        <div style={{ width: 52, height: 6, borderRadius: 999, background: COULEURS.bordure, overflow: 'hidden' }}>
                                          <div style={{ width: `${pct}%`, height: '100%', background: noeud.domaine === 'tronc' ? MAGENTA_NEON : couleur, borderRadius: 999, boxShadow: pct > 0 ? `0 0 6px ${noeud.domaine === 'tronc' ? MAGENTA_NEON : couleur}` : 'none' }} />
                                        </div>
                                      </div>
                                    </div>

                                    {!estAdmin && idsEtapeEnCours.has(noeud.id) && statutAffiche(noeud) !== 'acquis' && (
                                      <button type="button" onClick={() => { setVueBranche(null); setSeanceOuverte(true); try { window.scrollTo({ top: 0 }); } catch { /* idem */ } }}
                                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', minHeight: 48, marginBottom: 14, borderRadius: 999, border: 'none', background: GRADIENT, color: 'white', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                                        <Play size={17} fill="white" /> M'entraîner sur ce niveau
                                      </button>
                                    )}
                                    <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '-4px 0 12px', lineHeight: 1.45 }}>
                                      Ici : tes objectifs et leur validation. Pour t'entraîner, c'est dans ta séance du jour.
                                    </p>

                                    {parTheme('force').length > 0 && (
                                      <div style={{ marginBottom: 12 }}>
                                        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: couleur, fontWeight: 700, letterSpacing: 0.6, margin: '0 0 8px' }}>
                                          <IconeExercice type="force" taille={16} couleur={couleur} /> FORCE
                                        </p>
                                        {parTheme('force').map((ex) => (
                                          <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progression.get(moduleIdExercice(noeud, ex))} estBonus={false} estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} icone="force" couleurIcone={couleur} envoiBloque={qcmABloquer} dansSeance={idsSeance.has(moduleIdExercice(noeud, ex))} />
                                        ))}
                                      </div>
                                    )}
                                    {parTheme('mobilite').length > 0 && (
                                      <div style={{ marginBottom: 12 }}>
                                        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: couleur, fontWeight: 700, letterSpacing: 0.6, margin: '0 0 8px' }}>
                                          <IconeExercice type="mobilite" taille={16} couleur={couleur} /> MOBILITÉ
                                        </p>
                                        {parTheme('mobilite').map((ex) => (
                                          <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progression.get(moduleIdExercice(noeud, ex))} estBonus={false} estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} icone="mobilite" couleurIcone={couleur} envoiBloque={qcmABloquer} dansSeance={idsSeance.has(moduleIdExercice(noeud, ex))} />
                                        ))}
                                      </div>
                                    )}
                                    {sansTheme.map((ex) => (
                                      <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progression.get(moduleIdExercice(noeud, ex))} estBonus={false} estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} couleurIcone={couleur} envoiBloque={qcmABloquer} dansSeance={idsSeance.has(moduleIdExercice(noeud, ex))} />
                                    ))}
                                  </div>

                                  {exercicesRecupCumules.length > 0 && (
                                    <div className={CLASSE_FLUX} style={{ ...cadreNeon(), borderRadius: 14, padding: 14, marginBottom: 14 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                                        <span style={{
                                          flexShrink: 0, width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                          background: 'transparent',
                                        }}><IconeExercice type="recuperation-coeur" taille={32} couleur="#029FD6" /></span>
                                        <div>
                                          <p style={{ fontSize: 18, fontWeight: 700, color: '#029FD6', margin: 0 }}>Récupération</p>
                                          <p style={{ fontSize: 11, color: COULEURS.texteFaible, margin: '2px 0 0' }}>Bibliothèque d'outils santé, non soumise à validation</p>
                                        </div>
                                      </div>
                                      {exercicesRecupCumules.map(({ ex, noeudSource }) => {
                                        const estSouffle = /breath|bandha|respiration/i.test(ex.nom);
                                        return (
                                          <BlocExercice key={ex.id} noeud={noeudSource} exercice={ex} prog={progression.get(moduleIdExercice(noeudSource, ex))} estBonus={false} estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} icone={estSouffle ? 'recuperation-souffle' : 'recuperation-nuit'} couleurIcone="#029FD6" />
                                        );
                                      })}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                            {(noeud.progressionBonus?.length ?? 0) > 0 && (
                              <div style={{ marginTop: 14 }}>
                                <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>✦ Quête secondaire (facultative)</p>
                                {noeud.progressionBonus!.map((ex) => (
                                  <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progression.get(moduleIdExercice(noeud, ex))} estBonus estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} envoiBloque={qcmABloquer} dansSeance={idsSeance.has(moduleIdExercice(noeud, ex))} />
                                ))}
                              </div>
                            )}

                            <div className={CLASSE_FLUX} style={{ ...cadreNeon(), borderRadius: 14, padding: 14, marginTop: 14 }}>
                              <button
                                type="button" onClick={() => setAvantApresOuvert((o) => !o)}
                                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                              >
                                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <IconeExercice type="video" taille={24} couleur={couleur} />
                                  </span>
                                  <p style={{ fontSize: 14, fontWeight: 700, color: COULEURS.texte, margin: 0 }}>Avant / Après</p>
                                </span>
                                <ChevronRight size={16} color={COULEURS.texteFaible} style={{ transform: avantApresOuvert ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
                              </button>
                              {avantApresOuvert && (
                                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 18 }}>
                                  {[...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].map((ex) => {
                                    const p = progression.get(moduleIdExercice(noeud, ex));
                                    if (!p?.premiere_video_url) return null;
                                    return (
                                      <ComparaisonVideo
                                        key={ex.id}
                                        titre={ex.nom}
                                        premiereUrl={p.premiere_video_url}
                                        premiereDate={p.premiere_video_date}
                                        derniereUrl={p.video_url}
                                        onOuvrir={(url, titre) => setVideoOuverteChemin({ url, titre })}
                                      />
                                    );
                                  })}
                                  {[...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].every((ex) => !progression.get(moduleIdExercice(noeud, ex))?.premiere_video_url) && (
                                    <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Pas encore de vidéo soumise sur ce niveau.</p>
                                  )}
                                </div>
                              )}
                            </div>
                          </>
                        ) : !estAdmin ? (
                          <>
                            {statut === 'acquis' && <p style={{ fontSize: 13, color: '#9ef29e', margin: 0 }}>Niveau validé par Sylvain — bravo !</p>}
                            {statut === 'en_attente' && (
                              <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: 0 }}>
                                Ta vidéo a été envoyée, Sylvain la regarde bientôt.{' '}
                                <a href={progUnique?.video_url ?? '#'} target="_blank" rel="noopener noreferrer" style={{ color: '#f0a' }}>Revoir</a>
                              </p>
                            )}
                            {(statut === 'qcm_reussi' || statut === 'refuse') && (
                              <>
                                {statut === 'refuse' && progUnique?.commentaire_coach && (
                                  <p style={{ fontSize: 13, color: '#ff6b6b', marginBottom: 10 }}>Retour de Sylvain : {progUnique.commentaire_coach}</p>
                                )}
                                {statut === 'qcm_reussi' && (
                                  <p style={{ fontSize: 13, color: '#9ef29e', marginBottom: 10 }}>QCM réussi ({progUnique?.quiz_score}%) — envoie ta vidéo.</p>
                                )}
                                <form action={soumettreVideo} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                  <input type="hidden" name="noeud_id" value={noeud.id} />
                                  <input type="url" name="video_url" required placeholder="Lien de ta vidéo"
                                    style={{ flexGrow: 1, minWidth: 160, fontSize: 13, padding: '9px 12px', borderRadius: 8, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surfaceForte, color: COULEURS.texte }} />
                                  <button type="submit" style={{ fontSize: 13, padding: '9px 16px', borderRadius: 999, border: '1px solid #f0a', background: 'rgba(255,0,170,0.1)', color: '#f0a', cursor: 'pointer' }}>
                                    {statut === 'refuse' ? 'Renvoyer' : 'Soumettre'}
                                  </button>
                                </form>
                              </>
                            )}
                            {statut === 'unlocked' && noeud.qcm.length > 0 && (
                              <form action={repondreQCM}>
                                <input type="hidden" name="noeud_id" value={noeud.id} />
                                <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginBottom: 10 }}>QCM — réussis-le pour débloquer l'envoi vidéo</p>
                                {noeud.qcm.map((q, i) => (
                                  <div key={q.id} style={{ marginBottom: 14 }}>
                                    <p style={{ fontSize: 13, marginBottom: 6, color: COULEURS.texte }}>{i + 1}. {q.question}</p>
                                    {q.choix.map((choix, idx) => (
                                      <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: COULEURS.texteAtt, marginBottom: 4, cursor: 'pointer' }}>
                                        <input type="radio" name={`reponse-${q.id}`} value={idx} required onChange={() => setReponsesQCM((r) => ({ ...r, [q.id]: idx }))} />
                                        {choix}
                                      </label>
                                    ))}
                                  </div>
                                ))}
                                <button type="submit" style={{ fontSize: 13, padding: '9px 16px', borderRadius: 999, border: '1px solid #f0a', background: 'rgba(255,0,170,0.1)', color: '#f0a', cursor: 'pointer' }}>
                                  Valider mes réponses
                                </button>
                              </form>
                            )}
                            {statut === 'unlocked' && noeud.qcm.length === 0 && (
                              <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Pas encore de QCM — contenu à venir.</p>
                            )}
                          </>
                        ) : (
                          <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>(Vue admin — actions élève masquées)</p>
                        )}
                      </div>
                    )}

                    {ongletNoeud === 'theorie' && (
                      <div>
                        {!noeud.contenuDefini && noeud.theorie.length === 0 ? (
                          <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Théorie à venir pour ce niveau.</p>
                        ) : (
                          <BlocTheorie theorie={noeud.theorie} couleur={couleur} objectif={noeud.objectifPedagogique} />
                        )}
                        {aDesExercices && !estAdmin && noeud.qcm.length > 0 && statut !== 'acquis' && (
                          <BlocQCM noeud={noeud} couleur={couleur} reussi={!!progUnique?.quiz_reussi} score={progUnique?.quiz_score} reponsesQCM={reponsesQCM} setReponsesQCM={setReponsesQCM} onVoirExercices={() => setOngletNoeud('pratique')} />
                        )}
                      </div>
                    )}

                    {ongletNoeud === 'outil' && (
                      <div>
                        {outil ? (
                          <a href={outil.href} style={{ display: 'inline-block', fontSize: 13, color: '#f0a', textDecoration: 'none', fontWeight: 600 }}>
                            {outil.label} →
                          </a>
                        ) : (
                          <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Outil dédié à cette branche à venir.</p>
                        )}
                      </div>
                    )}

                    {ongletNoeud === 'journal' && (
                      <div>
                        <JournalDuNoeud noeudId={noeud.id} branche={noeud.domaine} />
                      </div>
                    )}

                    {!estAdmin && statut !== 'acquis' && (
                      <div style={{ marginTop: 16 }}>
                        <ChecklistNoeud noeudId={noeud.id} />
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {onglet === 'arbre' && !vueBranche && seanceOuverte && (
        <>
          <SeanceDuJour {...planSeance()} catalogue={catalogueSeance()} coeurs={coeursSeance()} progressionEtape={progressionEtape()}
            renderLibre={(e) => { const r = trouverExercice(e.moduleId); return r ? (
              <BlocExercice noeud={r.noeud} exercice={r.ex} prog={progression.get(e.moduleId)} estBonus={false} estAdmin={estAdmin} avecSuivi
                onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} couleurIcone={e.couleur} envoiBloque={qcmBloque(r.noeud)} />
            ) : null; }}
            renderEnvoi={(e) => { const r = trouverExercice(e.moduleId); return r ? (
              <ZoneValidation noeud={r.noeud} exercice={r.ex} prog={progression.get(e.moduleId)} estAdmin={estAdmin} envoiBloque={qcmBloque(r.noeud)} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} teinte={e.couleur} />
            ) : null; }}
            onChangerCycle={(c) => { if (c.axe) void choisirPriorite(c.axe as Domaine); }} onOuvrirVideo={(url, titre, details) => setVideoOuverteChemin({ url, titre, details })} onFermer={() => setSeanceOuverte(false)} onTheorie={(moduleId) => { const n = [...tronc, ...branches].find((x) => x.id === moduleId.split('::')[0]); if (n) entrerBranche(n.domaine as Domaine | 'tronc', n.id, 'theorie'); }} />
        </>
      )}
      {/* Lecteur vidéo : rendu à la racine, pour qu'il s'ouvre depuis n'importe
          quel écran (accueil compris : routines fondamentales). Avant, il ne
          s'affichait qu'en séance ou dans la fiche d'un niveau (retour de Louis, 10/12/2026). */}
      {aCelebrer.length > 0 && (() => {
        const n = aCelebrer[0];
        const nom = n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine];
        return <Celebration key={n.id} titre="Félicitations 🥳" detail={`Tu as validé ${nom}, niveau ${n.niveau} !`} onFin={() => setACelebrer((l) => l.slice(1))} />;
      })()}
      {envoiOuvert && (
        <div role="dialog" aria-modal="true" aria-label={`Envoyer ma vidéo : ${envoiOuvert.ex.nom}`} onClick={() => setEnvoiOuvert(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(7,8,14,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...CADRE_VERRE_OPAQUE, width: 'min(460px, 100%)', maxHeight: '90vh', overflowY: 'auto', borderRadius: 18, padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <h2 style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 22, textTransform: 'uppercase', color: COULEURS.texte, flex: 1 }}>Envoyer ma vidéo : {envoiOuvert.ex.nom}</h2>
              <button type="button" aria-label="Fermer" onClick={() => setEnvoiOuvert(null)} style={{ width: 40, height: 40, borderRadius: '50%', border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
            </div>
            <EnvoiVideo noeudId={envoiOuvert.n.id} exerciceId={envoiOuvert.ex.id} moduleId={moduleIdExercice(envoiOuvert.n, envoiOuvert.ex)} couleur={COULEUR_ESPACE.feuille} />
          </div>
        </div>
      )}
      {aCelebrer.length === 0 && badgesACelebrer.length > 0 && (
        <Celebration key={badgesACelebrer[0].id} petite surtitre="Nouveau badge 🏅" titre={badgesACelebrer[0].nom} detail={badgesACelebrer[0].description} onFin={() => setBadgesACelebrer((l) => l.slice(1))} />
      )}
      {videoOuverteChemin && (
        <LecteurVideoModal url={videoOuverteChemin.url} titre={videoOuverteChemin.titre} details={videoOuverteChemin.details} onFermer={() => setVideoOuverteChemin(null)} />
      )}

      {(onglet === 'arbre' || onglet === 'parcours') && !vueBranche && !seanceOuverte && (
        <>
          {onglet === 'arbre' && renderAccueil('present')}

          <div style={{ textAlign: 'center', maxWidth: 560, marginInline: 'auto', marginBottom: 18 }}>
            <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 'clamp(22px, 5vw, 30px)', letterSpacing: 0.5, margin: 0, color: COULEURS.texte }}>
              ARBRE DE <span style={GRADIENT_TEXTE}>COMPÉTENCES</span>
            </h2>
            <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: '4px 0 0' }}>La base de ta pratique et de ton évolution.</p>
            {arbreDeplie && (
              <button type="button" onClick={() => setSimu(simu === null ? 0 : null)}
                style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 34, padding: '6px 14px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                  border: `1px solid ${simu !== null ? '#B9A8FF' : COULEURS.bordure}`, background: simu !== null ? 'rgba(185,168,255,0.14)' : 'transparent', color: COULEURS.texte }}>
                {simu !== null ? '■ Arrêter' : '▶ Voir la progression'}
              </button>
            )}
            {/* Aperçus des célébrations (admin) : l'appli installée n'a pas de
                barre d'adresse pour ?celebration=… (Sylvain, 11/12/2026). */}
            {estAdmin && (
              <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                {([['niveau', '🎉 Aperçu fête niveau'], ['badge', '🏅 Aperçu fête badge']] as const).map(([k, lib]) => (
                  <button key={k} type="button" onClick={() => apercuCelebration(k)}
                    style={{ minHeight: 32, padding: '5px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, border: `1px dashed ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt }}>
                    {lib}
                  </button>
                ))}
              </div>
            )}
          </div>

          {arbreDeplie && (<>

          {/* En-têtes de branches — icône, nom, accroche, avant l'arbre lui-même. Cliquable : entre dans le chemin isolé de la branche. */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, maxWidth: 560, marginInline: 'auto', marginBottom: 4 }}>
            {ORDRE_VISUEL.map((d) => {
              const couleur = DOMAINE_COULEURS[d];
              const mid = eclaircir(couleur, 0.45);
              const core = eclaircir(couleur, 0.82);
              return (
                <button
                  key={d}
                  onClick={() => { if (visibiliteBranche(1) === 'net') entrerBranche(d); }}
                  style={{ textAlign: 'center', padding: '0 2px', background: 'none', border: 'none', cursor: visibiliteBranche(1) === 'net' ? 'pointer' : 'default', fontFamily: 'inherit', minWidth: 0, alignSelf: 'start', display: 'block' }}
                >
                  <div style={{ position: 'relative', width: 40, height: 40, marginInline: 'auto', marginBottom: 6 }}>
                    <svg width={40} height={40} viewBox="0 0 40 40" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
                      <circle cx={20} cy={20} r={16} fill={`${couleur}14`} />
                      <circle cx={20} cy={20} r={16} fill="none" stroke={couleur} strokeWidth={3.2} opacity={0.9} style={{ filter: 'blur(2.2px)' }} />
                      <circle cx={20} cy={20} r={16} fill="none" stroke={mid} strokeWidth={1.6} opacity={0.95} style={{ filter: 'blur(0.8px)' }} />
                      <circle cx={20} cy={20} r={16} fill="none" stroke={core} strokeWidth={0.8} />
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Pictogramme domaine={d} taille={16} couleur={couleur} />
                    </div>
                  </div>
                  <p style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 'clamp(8px, 2.35vw, 12px)', letterSpacing: '0.01em', textTransform: 'uppercase', color: couleur, minHeight: 15, whiteSpace: 'nowrap', lineHeight: 1.15 }}>{DOMAINE_LABELS[d]}</p>
                  <p className="mpb-accroche" style={{ margin: '2px 0 0', fontSize: 10, color: COULEURS.texteFaible, lineHeight: 1.3, minHeight: 26 }}>{DOMAINE_ACCROCHES[d]}</p>
                </button>
              );
            })}
          </div>

          {/* Arbre — en vedette, section large */}
          <div style={{ position: 'relative', width: '100%', maxWidth: 560, marginInline: 'auto', overflow: 'hidden', aspectRatio: `3 / ${4 * (1 - rognageArbre)}` }}>
          <div data-guide="arbre" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${100 / (1 - rognageArbre)}%`, ...(fonduArbre ? { maskImage: fonduArbre, WebkitMaskImage: fonduArbre } : {}) }}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0, display: 'block' }}>
              <defs>
                <linearGradient id="gradient-lignes" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="0">
                  <stop offset="0%" stopColor="#FF3B30" /><stop offset="35%" stopColor="#FF8A00" /><stop offset="70%" stopColor="#FF2D78" /><stop offset="100%" stopColor="#8B5CF6" />
                </linearGradient>
              </defs>
              {/* Rendu "tube néon" : la même ligne empilée trois fois (halo flouté,
                  teinte intermédiaire, cœur fin) plutôt qu'un simple trait plat.
                  Ne change ni les coordonnées ni la condition `active` déjà en place. */}
              {lignes.map((l) => (
                <g key={l.key}>
                  {l.active ? (
                    <>
                      <path d={l.d} fill="none" stroke="url(#gradient-lignes)" strokeWidth={0.9} opacity={0.5} strokeLinecap="round" style={{ filter: 'blur(1.6px)' }} />
                      <path d={l.d} fill="none" stroke="url(#gradient-lignes)" strokeWidth={0.45} opacity={0.75} strokeLinecap="round" style={{ filter: 'blur(0.5px)' }} />
                      <path d={l.d} fill="none" stroke="url(#gradient-lignes)" strokeWidth={0.18} opacity={1} strokeLinecap="round" />
                    </>
                  ) : (
                    <path d={l.d} fill="none" stroke={COULEURS.texteFaible} strokeWidth={0.22} opacity={0.45} strokeLinecap="round" />
                  )}
                </g>
              ))}
              {/* Lignes du tronc — couleur pleine dédiée (pas le gradient partagé),
                  toujours visibles quel que soit l'état des branches.
                  Triangle : 3 arêtes (1-2, 1-3, 2-3), chacune reculée d'une
                  distance fixe le long de sa propre direction pour dégager
                  les anneaux, même en diagonale. */}
              {(() => {
                const recul = (x1: number, y1: number, x2: number, y2: number, dist: number) => {
                  const dx = x2 - x1, dy = y2 - y1;
                  const len = Math.hypot(dx, dy) || 1;
                  const ux = dx / len, uy = dy / len;
                  return { x1: x1 + ux * dist, y1: y1 + uy * dist, x2: x2 - ux * dist, y2: y2 - uy * dist };
                };
                const aretes = [
                  recul(TRUNK_POS[1].x, TRUNK_POS[1].y, TRUNK_POS[2].x, TRUNK_POS[2].y, 7),
                  recul(TRUNK_POS[1].x, TRUNK_POS[1].y, TRUNK_POS[3].x, TRUNK_POS[3].y, 7),
                  recul(TRUNK_POS[2].x, TRUNK_POS[2].y, TRUNK_POS[3].x, TRUNK_POS[3].y, 7),
                ];
                return aretes.map((a, i) => (
                  <g key={`tronc-arete-${i}`}>
                    <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#ff00aa" strokeWidth={1.1} opacity={0.45} strokeLinecap="round" style={{ filter: 'blur(1.6px)' }} />
                    <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#ff00aa" strokeWidth={0.55} opacity={0.75} strokeLinecap="round" style={{ filter: 'blur(0.5px)' }} />
                    <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#ffd6f0" strokeWidth={0.2} opacity={0.9} strokeLinecap="round" />
                  </g>
                ));
              })()}

              {/* Anneaux des nœuds : ellipses (rx=POINT_MARGE_X, ry=POINT_MARGE_Y)
                  dans ce même repère étiré -- redeviennent des cercles
                  visuellement parfaits après étirement, et coïncident par
                  construction avec l'endroit où les traits s'arrêtent. */}
              {anneaux.map((n) => {
                const mid = eclaircir(n.couleur, 0.45);
                const core = eclaircir(n.couleur, 0.82);
                const cfg = { shadow: { glow: 0.12, mid: 0.1, core: 0.1 }, lit: { glow: 0.5, mid: 0.5, core: 0.16 }, neon: { glow: 0.95, mid: 1, core: 1 } }[n.intensite];
                return (
                  <g key={`anneau-${n.key}`}>
                    <ellipse cx={n.x} cy={n.y} rx={POINT_MARGE_X} ry={POINT_MARGE_Y} fill="none" stroke={n.couleur} strokeWidth={0.9} opacity={cfg.glow} style={{ filter: 'blur(0.9px)' }} />
                    <ellipse cx={n.x} cy={n.y} rx={POINT_MARGE_X} ry={POINT_MARGE_Y} fill="none" stroke={mid} strokeWidth={0.45} opacity={cfg.mid} style={{ filter: 'blur(0.3px)' }} />
                    <ellipse cx={n.x} cy={n.y} rx={POINT_MARGE_X} ry={POINT_MARGE_Y} fill="none" stroke={core} strokeWidth={0.22} opacity={cfg.core} />
                  </g>
                );
              })}

              {/* Billes de connexion : même repère que les traits ci-dessus,
                  mêmes marges -- elles tombent exactement là où les traits
                  s'arrêtent, sans dépendre d'un calcul de taille d'écran. */}
              {billes.map((p) => {
                const halo = { shadow: 0.18, lit: 0.4, neon: 1 }[p.intensite];
                const coeur = { shadow: 0.15, lit: 0.3, neon: 1 }[p.intensite];
                return (
                  <g key={p.key}>
                    <circle cx={p.x} cy={p.y} r={1.1} fill={p.couleur} opacity={halo} style={{ filter: 'blur(0.8px)' }} />
                    <circle cx={p.x} cy={p.y} r={0.4} fill={eclaircir(p.couleur, 0.82)} opacity={coeur} />
                  </g>
                );
              })}
            </svg>

            {/* Nœuds des branches — cliquer entre dans le chemin isolé de la branche */}
            {ORDRE_DOMAINES.map((d) =>
              ([1, 2, 3] as const).map((lvl) => {
                const noeud = branches.find((n) => n.domaine === d && n.niveau === lvl);
                if (!noeud || visibiliteBranche(lvl) === 'cache') return null;
                return (
                  <Noeud
                    key={noeud.id}
                    x={BRANCH_X[d]} y={BRANCH_LEVEL_Y[lvl]}
                    statut={statutAffiche(noeud)}
                    couleur={DOMAINE_COULEURS[d]}
                    domaine={d}
                    flamme={flammeDuNoeud(noeud)}
                    image={noeud.image}
                    onClick={() => { if (visibiliteBranche(lvl) === 'net') entrerBranche(d, noeud.id); }}
                    voile={(() => { const v = visibiliteBranche(lvl); return v === 'flou' || v === 'fondu' ? v : undefined; })()}
                    ici={idsIci.has(noeud.id)}
                  />
                );
              })
            )}

            {/* Nœuds du tronc — même rendu standard que les branches, sur les 3 niveaux */}
            {tronc.map((noeud) => (
              <Noeud
                key={noeud.id}
                x={TRUNK_POS[noeud.niveau].x} y={TRUNK_POS[noeud.niveau].y}
                statut={statutAffiche(noeud)}
                couleur={COULEUR_TRONC}
                domaine="tronc"
                image={noeud.image}
                onClick={() => entrerBranche('tronc', noeud.id)}
                ici={idsIci.has(noeud.id)}
              />
            ))}

            {/* « Tu es ici » : à côté du niveau en cours de l'Armure, sous la
                rangée quand c'est un palier des cinq branches. */}
            {(() => {
              const ici = [...tronc, ...branches].filter((n) => idsIci.has(n.id));
              if (ici.length === 0) return null;
              const n0 = ici[0];
              const tr = n0.domaine === 'tronc';
              const pos = tr ? TRUNK_POS[n0.niveau as 1 | 2 | 3] : { x: ici.length === 1 ? BRANCH_X[n0.domaine as Domaine] : 50, y: BRANCH_LEVEL_Y[n0.niveau as 1 | 2 | 3] };
              const couleur = tr ? COULEUR_TRONC : ici.length === 1 ? DOMAINE_COULEURS[n0.domaine as Domaine] : '#ffffff';
              const style: React.CSSProperties = tr
                ? n0.niveau === 1 ? { left: `${pos.x - 8}%`, top: `${pos.y}%`, transform: 'translate(-100%, -50%)' } : { left: `${pos.x + 8}%`, top: `${pos.y}%`, transform: 'translateY(-50%)' }
                : { left: `${pos.x}%`, top: `${pos.y + 7}%`, transform: 'translate(-50%, -50%)' };
              return (
                <span style={{ position: 'absolute', ...style, zIndex: 4, pointerEvents: 'none', whiteSpace: 'nowrap', fontSize: 11.5, fontWeight: 700, letterSpacing: 0.3,
                  padding: '3px 9px', borderRadius: 999, background: 'rgba(11,11,13,0.85)', border: `1px solid ${couleur}`, color: couleur, animation: 'ici-texte 1.6s ease-in-out infinite' }}>
                  {ici.length > 1 ? `Tu es ici : niveau ${n0.niveau}` : 'Tu es ici'}
                </span>
              );
            })()}
          </div>
          </div>
          <p style={{ textAlign: 'center', fontFamily: POLICE_DISPLAY, fontSize: 12, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#ff00aa', marginTop: 'calc(-0.2 * min(560px, 100vw - 40px))', position: 'relative' }}>
            Armure Organique
          </p>

          {!troncComplet && simu === null && (
            <p style={{ textAlign: 'center', fontSize: 13, color: COULEURS.texteFaible, marginTop: 4, marginBottom: 8 }}>
              Les branches restent verrouillées tant que l'Armure Organique n'est pas validée en entier (niveau 3).
            </p>
          )}
          </>)}

          {renderAccueil('suite')}
        </>
      )}

      {onglet === 'theorie' && (
        <div style={{ background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '24px 20px' }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Théorie déjà débloquée</p>
          <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: '0 0 20px' }}>
            Tout le contenu théorique des niveaux que tu as atteints, à relire à volonté.
          </p>
          {qcmsEnAttente.length > 0 && (
            <div style={{ border: '1px solid #ff00aa', background: 'rgba(255,0,170,0.08)', borderRadius: 12, padding: '12px 14px', margin: '0 0 22px' }}>
              <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700, color: '#ff00aa' }}>À faire en premier : {qcmsEnAttente.length > 1 ? 'les QCM de tes niveaux en cours' : 'le QCM de ton niveau en cours'}</p>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.5 }}>
                Lis la théorie du niveau, puis réponds au QCM juste en dessous (quelques questions à choix multiples). Le réussir ouvre l'envoi de tes vidéos d'exercices.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {qcmsEnAttente.map((n) => (
                  <a key={n.id} href={`#theorie-${n.id}`} style={{ fontSize: 13, padding: '6px 12px', borderRadius: 999, border: `1px solid ${n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine]}`, color: COULEURS.texte, textDecoration: 'none' }}>
                    {n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine]} · niveau {n.niveau} ↓
                  </a>
                ))}
              </div>
            </div>
          )}
          {(() => {
            const noeudsAvecTheorie = [...tronc, ...branches].filter((n) => estDeverrouille(n) && n.theorie.length > 0);
            if (noeudsAvecTheorie.length === 0) {
              return <p style={{ fontSize: 13, color: COULEURS.texteFaible }}>Rien à lire pour l'instant — la théorie apparaît ici au fil de ta progression.</p>;
            }
            // Un fragment commun à plusieurs niveaux (ex. « Choisir ta priorité »,
            // présent dans le niveau 1 des cinq branches) n'est affiché qu'une fois ici.
            const dejaVus = new Set<string>();
            return noeudsAvecTheorie.map((n) => {
              const couleur = n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine];
              const label = n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine];
              const theorie = n.theorie.filter((f) => { const cle = `${f.titre}|${f.texte.slice(0, 60)}`; if (dejaVus.has(cle)) return false; dejaVus.add(cle); return true; });
              const aQcm = qcmAFaire(n);
              if (theorie.length === 0 && !aQcm) return null;
              return (
                <div key={n.id} id={`theorie-${n.id}`} style={{ marginBottom: 28, scrollMarginTop: 90 }}>
                  <span style={{ fontSize: 11, color: couleur, letterSpacing: 1, fontWeight: 600 }}>{label.toUpperCase()} · NIVEAU {n.niveau}</span>
                  <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 17, margin: '2px 0 10px', color: COULEURS.texte }}>{n.titre}</p>
                  <BlocTheorie theorie={theorie} couleur={couleur} objectif={n.objectifPedagogique} />
                  {aQcm && (
                    <BlocQCM noeud={n} couleur={couleur} reussi={false} score={progression.get(n.id)?.quiz_score} reponsesQCM={reponsesQCM} setReponsesQCM={setReponsesQCM} />
                  )}
                </div>
              );
            });
          })()}

          <div style={{ borderTop: `1px solid ${COULEURS.bordure}`, marginTop: 12, paddingTop: 22 }}>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 6px', color: COULEURS.texte, display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookOpen size={18} color="#ff00aa" /> Bibliographie
            </p>
            <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 16px', lineHeight: 1.6 }}>{INTRO_BIBLIOGRAPHIE}</p>
            {BIBLIOGRAPHIE.map((g) => (
              <div key={g.groupe} style={{ marginBottom: 18 }}>
                <p style={{ fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, margin: '0 0 8px' }}>{g.groupe}</p>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {g.ouvrages.map((o) => (
                    <li key={o.titre} style={{ fontSize: 13.5, color: COULEURS.texte, lineHeight: 1.5 }}>
                      <span style={{ fontStyle: 'italic' }}>{o.titre}</span>
                      <span style={{ color: COULEURS.texteFaible }}> — {o.auteur}{o.editeur ? `, ${o.editeur}` : ''}, {o.annee}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {onglet === 'validation' && (
        <div style={{ background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '24px 20px' }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Validation & échange avec Sylvain</p>
          <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: '0 0 20px' }}>
            L'état de tes QCM et de tes vidéos envoyées, niveau par niveau.
          </p>
          {(() => {
            const noeudsActifs = [...tronc, ...branches].filter((n) => estDeverrouille(n) && statutAffiche(n) !== 'acquis');
            if (noeudsActifs.length === 0) {
              return <p style={{ fontSize: 13, color: COULEURS.texteFaible }}>Rien en attente — tout ce qui est débloqué est déjà validé.</p>;
            }
            return noeudsActifs.map((n) => {
              const couleur = n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine];
              const label = n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine];
              const statut = statutAffiche(n);
              const prog = progression.get(n.id);
              return (
                <button
                  key={n.id}
                  onClick={() => setSelection(n.id)}
                  style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: `1px solid ${COULEURS.bordure}`, padding: '14px 0', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <span style={{ fontSize: 11, color: couleur, letterSpacing: 1, fontWeight: 600 }}>{label.toUpperCase()} · NIVEAU {n.niveau}</span>
                      <p style={{ margin: '2px 0 0', fontSize: 14, color: COULEURS.texte }}>{n.titre}</p>
                    </div>
                    <span style={{
                      fontSize: 11, flexShrink: 0, padding: '4px 10px', borderRadius: 999,
                      color: statut === 'en_attente' ? '#FFC24B' : statut === 'refuse' ? '#ff6b6b' : statut === 'qcm_reussi' ? '#FF8A00' : COULEURS.texteFaible,
                      border: `1px solid ${statut === 'en_attente' ? '#FFC24B' : statut === 'refuse' ? '#ff6b6b' : statut === 'qcm_reussi' ? '#FF8A00' : COULEURS.bordure}`,
                    }}>
                      {statut === 'en_attente' ? 'Vidéo en attente' : statut === 'refuse' ? 'À retravailler' : statut === 'qcm_reussi' ? 'QCM réussi — vidéo à envoyer' : 'QCM à passer'}
                    </span>
                  </div>
                  {statut === 'refuse' && prog?.commentaire_coach && (
                    <p style={{ fontSize: 12, color: '#ff6b6b', margin: '6px 0 0' }}>Retour de Sylvain : {prog.commentaire_coach}</p>
                  )}
                </button>
              );
            });
          })()}
        </div>
      )}

      {onglet === 'seances' && (
        <div style={{ background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '24px 20px' }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 16px', color: COULEURS.texte }}>Comment structurer une séance</p>
          {structureSeance.map((etape, i) => (
            <div key={etape.etape} style={{ marginBottom: 14 }}>
              <p style={{ fontSize: 14, margin: 0, color: COULEURS.texte }}>{i + 1}. {etape.etape}</p>
              <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '2px 0 0' }}>{etape.detail}</p>
            </div>
          ))}
        </div>
      )}

      {onglet === 'journal' && (
        <div style={{ background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '24px 20px' }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Journal d'entraînement</p>
          <JournalComplet />
        </div>
      )}

      {onglet === 'outils' && (
        <div style={{ background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '24px 20px' }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '0 0 16px', color: COULEURS.texte }}>Outils</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <a
              href="/mentorship/objectifs"
              style={{ display: 'block', border: '1px solid #8B5CF6', borderRadius: 10, padding: '14px 16px', textDecoration: 'none', color: COULEURS.texte, background: 'rgba(139,92,246,0.08)' }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, color: '#8B5CF6' }}>Objectifs — de quoi as-tu besoin pour progresser ?</span>
              <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible, marginTop: 2 }}>Cherche un objectif, découvre ce sur quoi il repose et ce qu'il débloque — Ouvrir →</span>
            </a>
            {Object.entries(OUTIL_PAR_BRANCHE).map(([domaine, outil]) => (
              <a
                key={domaine}
                href={outil!.href}
                style={{ display: 'block', border: `1px solid ${COULEURS.bordure}`, borderRadius: 10, padding: '14px 16px', textDecoration: 'none', color: COULEURS.texte }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: DOMAINE_COULEURS[domaine as Domaine] }}>{outil!.label}</span>
                <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible, marginTop: 2 }}>Ouvrir →</span>
              </a>
            ))}
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginTop: 4 }}>Le chrono (tenue, récupération, temps de travail) et le suivi se trouvent directement sous chaque exercice.</p>
          </div>
        </div>
      )}

      {onglet === 'progression' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Tes compétences + XP, déplacés ici depuis le tableau de bord */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ flex: '0 1 260px', background: FOND_CARTE, border: `1px solid ${BORDURE_CARTE}`, borderRadius: 12, padding: '12px 14px' }}>
              <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 13, letterSpacing: 0.3, margin: '0 0 8px', color: COULEURS.texte }}>Tes compétences</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <LigneProgression compact label="Armure Organique" pourcentage={pourcentageTronc} couleur={COULEUR_TRONC} domaine="tronc" entrees={bilan.filter((b) => b.domaine === 'tronc')} />
                {ORDRE_DOMAINES.map((d) => (
                  <LigneProgression compact key={d} label={DOMAINE_LABELS[d]} pourcentage={pourcentageBranche(d)} couleur={DOMAINE_COULEURS[d]} domaine={d} entrees={bilan.filter((b) => b.domaine === d)} />
                ))}
              </div>
            </div>
            <div style={{ flex: '0 1 190px' }}>
              <EnTeteXP xpTotal={xpTotal} niveau={niveau} badge={badgeAffiche} />
            </div>
          </div>

          {/* Courbe XP au fil des jours, déplacée ici depuis le tableau de bord */}
          <div style={{ background: FOND_CARTE, border: `1px solid ${BORDURE_CARTE}`, borderRadius: 12, padding: '16px 18px' }}>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Ta progression</p>
            <p style={{ fontSize: 11, color: COULEURS.texteFaible, margin: '0 0 12px' }}>Points Mouvement gagnés au fil des jours.</p>
            <CourbeXP points={courbeXP} />
          </div>

          {/* Régularité : série de semaines actives + jours actifs */}
          <div style={{ background: FOND_CARTE, border: `1px solid ${BORDURE_CARTE}`, borderRadius: 12, padding: '16px 18px' }}>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Régularité</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 28px', alignItems: 'baseline' }}>
              <p style={{ fontSize: 24, fontWeight: 700, margin: '4px 0 0', color: serie.semaines > 0 ? '#FF8A00' : COULEURS.texte }}>
                {serie.semaines} <span style={{ fontSize: 13, fontWeight: 400, color: COULEURS.texteFaible }}>semaine{serie.semaines !== 1 ? 's' : ''} active{serie.semaines !== 1 ? 's' : ''} d'affilée</span>
              </p>
              <p style={{ fontSize: 24, fontWeight: 700, margin: '4px 0 0', color: COULEURS.texte }}>
                {statsProgression.joursActifs30j} <span style={{ fontSize: 13, fontWeight: 400, color: COULEURS.texteFaible }}>jour{statsProgression.joursActifs30j !== 1 ? 's' : ''} actif{statsProgression.joursActifs30j !== 1 ? 's' : ''} sur 30</span>
              </p>
            </div>
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0', lineHeight: 1.5 }}>
              {serie.semaines === 0
                ? 'Une semaine compte dès que tu notes une perf, écris dans le journal, fais une révision ou envoies une vidéo.'
                : serie.activeCetteSemaine
                  ? 'Cette semaine est déjà comptée.'
                  : 'Rien de noté cette semaine pour l\'instant : une seule action suffit pour prolonger la série.'}
            </p>
          </div>

          {/* Badges */}
          <div style={{ background: FOND_CARTE, border: `1px solid ${BORDURE_CARTE}`, borderRadius: 12, padding: '16px 18px' }}>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 4px', color: COULEURS.texte }}>Badges</p>
            <p style={{ fontSize: 11, color: COULEURS.texteFaible, margin: '0 0 12px' }}>{badges.filter((b) => b.obtenu).length} sur {badges.length} obtenus.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))', gap: 8 }}>
              {badges.map((b) => (
                <div key={b.id} style={{ border: `1px solid ${b.obtenu ? '#ff00aa88' : COULEURS.bordure}`, background: b.obtenu ? 'rgba(255,0,170,0.07)' : 'transparent', borderRadius: 10, padding: '10px 12px', opacity: b.obtenu ? 1 : 0.6 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: b.obtenu ? COULEURS.texte : COULEURS.texteAtt }}>{b.obtenu ? '★ ' : '☆ '}{b.nom}</p>
                  <p style={{ margin: '3px 0 0', fontSize: 11, color: COULEURS.texteFaible, lineHeight: 1.4 }}>{b.description}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* Panneau détail nœud */}
      {noeudSelectionne && (
        <PanneauNoeud
          noeud={noeudSelectionne}
          statut={statutAffiche(noeudSelectionne)}
          progression={progression.get(noeudSelectionne.id)}
          progressionMap={progression}
          couleur={noeudSelectionne.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[noeudSelectionne.domaine as Domaine]}
          reponsesQCM={reponsesQCM}
          setReponsesQCM={setReponsesQCM}
          estAdmin={estAdmin}
          niveauNonInclus={noeudSelectionne.domaine !== 'tronc' && !niveauInclus(noeudSelectionne.niveau)}
          onFermer={() => setSelection(null)}
          objectifIdParUrl={objectifIdParUrl}
        />
      )}
      <BarreNavigation onglet={onglet} signalerTheorie={qcmsEnAttente.length > 0} nouveaux={ongletsNouveaux}
        onSection={(sec) => {
          const cible: Onglet = sec === 'accueil' ? 'arbre' : sec === 'parcours' ? 'parcours' : sec === 'theorie' ? 'theorie' : 'progression';
          marquerVu(cible); setVueBranche(null); setSeanceOuverte(false); setNoeudPanneauId(null);
          if (cible === 'parcours') setArbreDeplie(true);
          setOnglet(cible);
          try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* idem */ }
        }} />
    </div>
  );
}

function LigneProgression({ label, pourcentage, couleur, domaine, entrees, compact }: { label: string; pourcentage: number; couleur: string; domaine: DomaineOuTronc; entrees: EntreeBilan[]; compact?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div style={{ borderBottom: compact ? 'none' : `1px solid ${COULEURS.bordure}`, paddingBottom: compact ? 0 : 10 }}>
      <button onClick={() => setOuvert((o) => !o)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', width: '100%', textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: compact ? 2 : 4 }}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke={COULEURS.texteFaible} strokeWidth={3} style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
            <path d="M6 9l6 6 6-6" />
          </svg>
          <span style={{ fontFamily: POLICE_DISPLAY, fontSize: compact ? 11 : 13, letterSpacing: '0.05em', textTransform: 'uppercase', color: COULEURS.texte, flexGrow: 1 }}>{label}</span>
          <span style={{ fontSize: compact ? 10 : 12, color: COULEURS.texteFaible }}>{pourcentage}%</span>
        </div>
        <div style={{ height: compact ? 4 : 6, borderRadius: 3, background: COULEURS.surfaceForte, overflow: 'hidden', marginLeft: 14 }}>
          <div style={{ height: '100%', width: `${pourcentage}%`, background: couleur, borderRadius: 3, transition: 'width 0.4s ease' }} />
        </div>
      </button>
      {ouvert && (
        <div style={{ marginTop: 10, marginLeft: 18, marginBottom: 4 }}>
          {entrees.length === 0 ? (
            <p style={{ fontSize: 12, color: COULEURS.texteFaible }}>
              Pas encore de détail sur cette branche — ça se remplit au fil de tes vidéos validées.
            </p>
          ) : (
            entrees.map((e, i) => {
              const couleurStatut = e.statut === 'acquis' ? '#9ef29e' : e.statut === 'en_cours' ? '#FFC24B' : '#ff6b6b';
              return (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, marginBottom: 6 }}>
                  <span style={{ color: COULEURS.texteAtt }}>{e.exercice_ou_theme}</span>
                  <span style={{ color: couleurStatut, flexShrink: 0 }}>{e.statut === 'acquis' ? 'Point fort' : e.statut === 'en_cours' ? 'En cours' : 'À retravailler'}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// Anneau néon à trois couches + 4 points de connexion (cœur pâle inclus) --
// reprend exactement la structure du prototype validé, appliquée ici en SVG
// local au bouton (pas dans le SVG général de l'arbre, qui est étiré et
// déformerait un cercle).
function Noeud({ x, y, statut, couleur, domaine, flamme, image, onClick, voile, ici }: { x: number; y: number; statut: StatutAffiche; couleur: string; domaine: DomaineOuTronc; flamme?: PalierFlamme; image?: string; onClick: () => void; voile?: 'flou' | 'fondu'; ici?: boolean }) {
  const meta = metaPour(statut, couleur);
  const pulse = statut === 'en_attente';
  const acquis = statut === 'acquis';
  const locked = statut === 'locked';
  const aImage = !!image;
  // Accès (peut jouer, en attente, refusé...) vs validation : seul l'anneau
  // (et les points) s'éclaire à l'accès ; le logo/pictogramme ne passe en
  // plein néon qu'une fois le nœud réellement validé.
  // -- L'anneau lui-même n'est plus ici : il est dessiné dans le SVG général
  // de l'arbre (voir "anneaux"), dans le même repère que les traits, pour
  // que les deux coïncident par construction quelle que soit la taille
  // d'écran réelle (un anneau à taille fixe en pixels ne pouvait jamais
  // coïncider de façon fiable avec des traits positionnés en pourcentage).
  return (
    <div aria-hidden={voile ? true : undefined} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)', width: 'clamp(32px, 10%, 56px)', aspectRatio: '1 / 1',
      ...(voile ? { filter: voile === 'flou' ? 'blur(2px)' : 'blur(3.5px)', pointerEvents: 'none' as const } : {}) }}>
      {ici && <span aria-hidden style={{ position: 'absolute', inset: '-14%', borderRadius: '50%', border: `2px solid ${couleur}`, animation: 'ici-halo 1.6s ease-out infinite', pointerEvents: 'none' }} />}
      <button
        onClick={onClick}
        aria-label={meta.label}
        style={{
          position: 'absolute', inset: 0, borderRadius: '50%',
          background: aImage ? COULEURS.fond : acquis ? `radial-gradient(circle at 35% 30%, ${couleur}, ${couleur}bb)` : meta.fill,
          border: meta.dash ? `1.5px dashed ${meta.border}` : 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer',
          animation: ici ? 'ici-lueur 1.6s ease-in-out infinite' : pulse ? 'pulse-noeud 1.8s ease-in-out infinite' : 'none',
          color: couleur,
        }}
      >
        {flamme && flamme !== 'aucune' && <IconeFlamme palier={flamme} />}
        {aImage ? (
          <>
            {/* Pastille encore éteinte tant que verrouillée : logo visible
                mais assombri (pas de néon), pour donner envie sans dévoiler
                pleinement — s'éclaire progressivement au fil du déblocage
                puis de la validation. */}
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt=""
                style={{
                  width: '100%', height: '100%', objectFit: 'cover',
                  opacity: acquis ? 1 : locked ? 0.55 : 0.5,
                  filter: locked ? 'brightness(0.5)' : acquis ? 'none' : 'grayscale(1) brightness(0.5)',
                }}
              />
            </div>
          </>
        ) : locked ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={2} opacity={0.75}>
            <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" />
          </svg>
        ) : acquis ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0b0b0d" strokeWidth={3}><path d="M5 13l4 4L19 7" /></svg>
        ) : (
          <Pictogramme domaine={domaine} taille={21} couleur={statut === 'unlocked' ? couleur : meta.border} />
        )}
      </button>
    </div>
  );
}

function FeuilleModale({ onFermer, children }: { onFermer: () => void; children: React.ReactNode }) {
  return (
    <div onClick={onFermer} style={{ position: 'fixed', inset: 0, background: '#00000088', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 30 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#161618', border: `1px solid ${COULEURS.bordure}`, borderRadius: '16px 16px 0 0', padding: '20px 22px 32px', width: '100%', maxWidth: 640, maxHeight: '85vh', overflowY: 'auto' }}>
        <div style={{ width: 36, height: 4, borderRadius: 2, background: COULEURS.bordure, marginInline: 'auto', marginBottom: 16 }} />
        {children}
      </div>
    </div>
  );
}

// Badge de statut compact — une icône dans un petit cercle, pas une pilule
// texte comme avant ("À soumettre →" prenait trop de place à côté d'un
// nom d'exercice parfois long). Volontairement très différent visuellement
// des pilules "outils pour progresser" (rectangles larges avec nom + icône
// jouer) pour qu'on ne les confonde plus : ici un simple indicateur d'état,
// pas un bouton avec un nom dessus.
// Rendu commun de la théorie d'un nœud (vue chemin, onglet Théorie global,
// fenêtre de nœud) : objectif du niveau, sommaire numéroté, puis chaque
// section avec numéro, titre, accroche, paragraphes, image encadrée et
// légendée (largeur limitée, jamais pleine largeur), encadré « À retenir »
// et source en pied de section.
function BlocTheorie({ theorie, couleur, objectif }: { theorie: FragmentTheorie[]; couleur: string; objectif?: string }) {
  const num = (i: number) => String(i + 1).padStart(2, '0');
  return (
    <div>
      {objectif && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 10, border: `1px solid ${BORDURE_PANNEAU}`, marginBottom: 18 }}>
          <Target size={18} color={couleur} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <p style={{ margin: 0, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: couleur, fontWeight: 600 }}>Objectif du niveau</p>
            <p style={{ margin: '3px 0 0', fontSize: 13.5, lineHeight: 1.6, color: COULEURS.texte }}>{objectif}</p>
          </div>
        </div>
      )}

      {theorie.length > 2 && (
        <div style={{ marginBottom: 22 }}>
          <p style={{ margin: '0 0 8px', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: COULEURS.texteFaible, fontWeight: 600 }}>Au programme</p>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 5 }}>
            {theorie.map((t, i) => (
              <li key={t.titre} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: 13, color: COULEURS.texteAtt }}>
                <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 12, color: couleur, minWidth: 20 }}>{num(i)}</span>
                <a href={`#theorie-${num(i)}`} style={{ color: 'inherit', textDecoration: 'none' }}>{t.titre}</a>
              </li>
            ))}
          </ol>
        </div>
      )}

      {theorie.map((t, i) => (
        <section key={t.titre} id={`theorie-${num(i)}`} style={{ paddingTop: i === 0 ? 0 : 20, marginTop: i === 0 ? 0 : 20, borderTop: i === 0 ? 'none' : `1px solid ${COULEURS.bordure}`, scrollMarginTop: 90 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 22, lineHeight: 1, color: couleur, opacity: 0.9, minWidth: 30 }}>{num(i)}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h3 style={{ fontFamily: POLICE_DISPLAY, fontSize: 17, fontWeight: 400, letterSpacing: '0.02em', margin: 0, color: COULEURS.texte, lineHeight: 1.25 }}>{t.titre}</h3>
              {t.sousTitre && (
                <p style={{ margin: '4px 0 0', fontSize: 12.5, fontStyle: 'italic', color: couleur, lineHeight: 1.45 }}>{t.sousTitre}</p>
              )}
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            {t.texte.split(/\n\s*\n/).map((para, k) => (
              <p key={k} style={{ fontSize: 13.5, color: COULEURS.texteAtt, lineHeight: 1.75, margin: k === 0 ? 0 : '10px 0 0' }}>{para}</p>
            ))}
          </div>

          {t.image && (
            <figure style={{ margin: '16px auto 0', width: 'min(100%, 440px)' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.image} alt={t.legende ?? t.titre} style={{ display: 'block', margin: '0 auto', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: 460, borderRadius: 10 }} />
              {t.legende && (
                <figcaption style={{ marginTop: 6, fontSize: 11.5, fontStyle: 'italic', color: COULEURS.texteFaible, textAlign: 'center', lineHeight: 1.5 }}>{t.legende}</figcaption>
              )}
            </figure>
          )}

          {t.aRetenir && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 14, padding: '10px 12px', borderRadius: 8, borderLeft: `3px solid ${couleur}`, background: `${couleur}12` }}>
              <Lightbulb size={16} color={couleur} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <p style={{ margin: 0, fontSize: 10.5, letterSpacing: 1, textTransform: 'uppercase', color: couleur, fontWeight: 600 }}>À retenir</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, lineHeight: 1.55, color: COULEURS.texte }}>{t.aRetenir}</p>
              </div>
            </div>
          )}

          {t.source && (
            <p style={{ display: 'flex', gap: 6, alignItems: 'flex-start', margin: '10px 0 0', fontSize: 11, lineHeight: 1.5, color: COULEURS.texteFaible }}>
              <FlaskConical size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Source : {t.source}</span>
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

function StatutExercicePastille({ statut, estOutilSante, couleur }: { statut: 'locked' | 'a_faire' | 'en_attente' | 'acquis' | 'refuse'; estOutilSante?: boolean; couleur?: string }) {
  const map = {
    locked: { Icone: Lock, couleur: COULEURS.texteFaible, titre: 'Verrouillé' },
    a_faire: { Icone: Send, couleur: estOutilSante ? '#00BFFF' : (couleur ?? MAGENTA_NEON), titre: estOutilSante ? 'À faire' : 'À soumettre' },
    en_attente: { Icone: Clock, couleur: '#FFC24B', titre: 'En attente de validation' },
    acquis: { Icone: Check, couleur: VERT_VALIDATION, titre: estOutilSante ? 'Fait' : 'Validé' },
    refuse: { Icone: X, couleur: '#ff6b6b', titre: 'À retravailler' },
  } as const;
  const m = map[statut];
  return (
    <span
      title={m.titre}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        width: 30, height: 30, borderRadius: '50%', background: BLEU_NUIT, border: `1.5px solid ${m.couleur}`,
      }}
    >
      <m.Icone size={15} color={m.couleur} strokeWidth={2.2} />
    </span>
  );
}

// Extrait l'ID YouTube d'une URL youtu.be/xxx ou youtube.com/watch?v=xxx —
// pour intégrer le lecteur directement sur la page, sans jamais renvoyer
// l'élève vers YouTube (pas de nouvel onglet, pas d'URL cliquable brute).
function idYoutube(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1);
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v');
    return null;
  } catch {
    return null;
  }
}

// Lecteur vidéo en superposition (au-dessus du panneau du nœud) : la vidéo
// de référence du coach se lit intégralement sur la page du Mentorship.
declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let chargementApiYoutube: Promise<void> | null = null;
function chargerApiYoutube(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (chargementApiYoutube) return chargementApiYoutube;
  chargementApiYoutube = new Promise((resolve) => {
    const precedent = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { precedent?.(); resolve(); };
    if (!document.getElementById('yt-iframe-api')) {
      const script = document.createElement('script');
      script.id = 'yt-iframe-api';
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    }
  });
  return chargementApiYoutube;
}

function LecteurVideoModal({ url, titre, details, onFermer }: { url: string; titre: string; details?: DetailsVideo; onFermer: () => void }) {
  // Lecteur YouTube complet (Sylvain, 10/12/2026) : on ne cache plus
  // l'habillage YouTube. Toucher la vidéo met en pause / reprend, plein écran
  // natif (paysage sur téléphone). Cadre aux couleurs du Mentorat.
  const id = idYoutube(url);
  const cibleRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const [enLecture, setEnLecture] = useState(false);
  const [repere, setRepere] = useState<string | null>(null);
  const [vitesse, setVitesse] = useState(1);
  const [reprise, setReprise] = useState<number | null>(null);
  const cleReprise = `mentorat-video-pos-${id}`;
  const montrer = (r: string) => { setRepere(r); window.setTimeout(() => setRepere((x) => (x === r ? null : x)), 650); };
  // Toucher le milieu de la vidéo : pause / reprise. Deux touchers rapides à
  // gauche ou à droite : recule ou avance de 5 s (Sylvain, 10/12/2026). Le
  // haut et le bas restent au lecteur YouTube (progression, plein écran).
  const dernierToucher = useRef<{ t: number; cote: number; minuteur: number | null }>({ t: 0, cote: 0, minuteur: null });
  function basculerLecture() {
    const p = playerRef.current;
    if (!p?.getPlayerState) return;
    const lit = p.getPlayerState() === 1;
    if (lit) p.pauseVideo(); else p.playVideo();
    montrer(lit ? 'pause' : 'lecture');
  }
  function toucher(e: React.MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const cote = x < 0.33 ? -1 : x > 0.67 ? 1 : 0;
    const d = dernierToucher.current;
    const maintenant = Date.now();
    if (cote !== 0 && d.cote === cote && maintenant - d.t < 300) {
      if (d.minuteur) window.clearTimeout(d.minuteur);
      d.minuteur = null; d.t = 0;
      const p = playerRef.current;
      if (p?.getCurrentTime) p.seekTo(Math.max(0, p.getCurrentTime() + 5 * cote), true);
      montrer(cote < 0 ? '−5 s' : '+5 s');
      return;
    }
    if (d.minuteur) window.clearTimeout(d.minuteur);
    d.t = maintenant; d.cote = cote;
    if (cote === 0) { d.minuteur = null; basculerLecture(); return; }
    d.minuteur = window.setTimeout(() => { d.minuteur = null; basculerLecture(); }, 280);
  }
  function changerVitesse(v: number) {
    setVitesse(v);
    try { playerRef.current?.setPlaybackRate?.(v); } catch {}
  }
  // Reprise là où l'élève s'était arrêté (position gardée sur l'appareil).
  useEffect(() => {
    if (!id) return;
    const t = window.setInterval(() => {
      const p = playerRef.current;
      try { if (p?.getPlayerState?.() === 1) localStorage.setItem(cleReprise, String(Math.floor(p.getCurrentTime()))); } catch {}
    }, 4000);
    return () => window.clearInterval(t);
  }, [id, cleReprise]);

  // Plein écran (retour de Rachel, 20/12/2026) : on agrandit notre propre cadre,
  // pour garder le toucher au centre, puis on tente de passer en paysage.
  const cadreVideoRef = useRef<HTMLDivElement | null>(null);
  async function pleinEcran() {
    const el = cadreVideoRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    try {
      if (el.requestFullscreen) await el.requestFullscreen();
      else el.webkitRequestFullscreen?.();
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch { /* paysage refusé : le plein écran reste */ }
  }
  useEffect(() => {
    const sortie = () => { if (!document.fullscreenElement) { try { screen.orientation.unlock?.(); } catch { /* idem */ } } };
    document.addEventListener('fullscreenchange', sortie);
    return () => document.removeEventListener('fullscreenchange', sortie);
  }, []);

  useEffect(() => {
    if (!id) return;
    let annule = false;
    chargerApiYoutube().then(() => {
      if (annule || !cibleRef.current) return;
      playerRef.current = new window.YT.Player(cibleRef.current, {
        videoId: id,
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        playerVars: { controls: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, fs: 1, playsinline: 1 },
        events: {
          onReady: (e: any) => {
            try {
              const pos = Number(localStorage.getItem(cleReprise) ?? 0);
              const duree = e.target.getDuration?.() ?? 0;
              if (pos > 10 && (!duree || pos < duree - 10)) { e.target.seekTo(pos, true); setReprise(pos); window.setTimeout(() => setReprise(null), 6000); }
            } catch {}
            e.target.playVideo();
          },
          onStateChange: (e: any) => {
            setEnLecture(e.data === 1);
            if (e.data === 0) { try { localStorage.removeItem(cleReprise); } catch {} }
          },
        },
      });
    });
    return () => {
      annule = true;
      try { playerRef.current?.destroy?.(); } catch {}
    };
  }, [id]);

  return (
    <div onClick={onFermer} style={{ position: 'fixed', inset: 0, background: 'rgba(4,5,10,0.86)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40, padding: 14 }}>
      <div onClick={(e) => e.stopPropagation()} className={CLASSE_FLUX} style={{ ...CADRE_VERRE_OPAQUE, width: '100%', maxWidth: 560, borderRadius: 16, padding: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '2px 4px 8px' }}>
          <p style={{ margin: 0, fontSize: 14, color: COULEURS.texte, fontWeight: 600, minWidth: 0 }}>{titre}</p>
          <button onClick={onFermer} aria-label="Fermer" style={{ flexShrink: 0, width: 34, height: 34, borderRadius: '50%', border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, fontSize: 20, lineHeight: 1, cursor: 'pointer' }}>×</button>
        </div>
        <div ref={cadreVideoRef} style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', background: '#000' }}>
          {id ? (
            <>
              <div ref={cibleRef} style={{ position: 'absolute', inset: 0 }} />
              <button type="button" onClick={toucher} aria-label={enLecture ? 'Mettre la vidéo en pause' : 'Lire la vidéo'}
                style={{ position: 'absolute', left: 0, right: 0, top: '18%', bottom: '24%', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', WebkitTapHighlightColor: 'transparent' }}>
                {repere && (
                  <span aria-hidden style={{ width: 60, height: 60, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'mpbRepere 0.65s ease-out forwards' }}>
                    {repere === 'pause'
                      ? <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
                      : repere === 'lecture'
                        ? <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
                        : <span style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>{repere}</span>}
                  </span>
                )}
              </button>
              <style dangerouslySetInnerHTML={{ __html: '@keyframes mpbRepere { 0% { opacity: 0; transform: scale(0.8); } 25% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.15); } }' }} />
            </>
          ) : (
            <a href={url} target="_blank" rel="noreferrer" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: COULEURS.texte }}>Ouvrir la vidéo</a>
          )}
        </div>
        {id && (
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, padding: '10px 4px 2px' }}>
            <div role="radiogroup" aria-label="Vitesse de lecture" style={{ display: 'flex', gap: 6 }}>
              {[0.5, 0.75, 1].map((v) => (
                <button key={v} type="button" role="radio" aria-checked={vitesse === v} onClick={() => changerVitesse(v)}
                  style={{ minWidth: 48, minHeight: 34, padding: '4px 10px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
                    border: `1px solid ${vitesse === v ? '#B9A8FF' : COULEURS.bordure}`, background: vitesse === v ? 'rgba(185,168,255,0.16)' : 'transparent', color: COULEURS.texte }}>
                  {String(v).replace('.', ',')}×
                </button>
              ))}
            </div>
            <button type="button" onClick={pleinEcran} aria-label="Vidéo en plein écran"
              style={{ minHeight: 34, padding: '4px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              Plein écran
            </button>
            {reprise !== null && (
              <button type="button" onClick={() => { try { playerRef.current?.seekTo(0, true); localStorage.removeItem(cleReprise); } catch {} setReprise(null); }}
                style={{ marginLeft: 'auto', minHeight: 34, padding: '4px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte }}>
                Reprise à {Math.floor(reprise / 60)}:{String(reprise % 60).padStart(2, '0')} · Recommencer
              </button>
            )}
          </div>
        )}
        {/* Une petite ligne sous la vidéo : format du jour et objectif chiffré. */}
        {details?.resume && (
          <p style={{ margin: 0, padding: '10px 4px 2px', fontSize: 13.5, color: COULEURS.texte, fontWeight: 600 }}>{details.resume}</p>
        )}
      </div>
    </div>
  );
}

// Un exercice indépendant (obligatoire ou progression bonus), avec son
// propre statut et son propre formulaire de soumission vidéo.
// Bandeau affiché en tête des objectifs tant que le QCM du niveau n'est pas
// réussi : l'envoi des vidéos est verrouillé, le QCM se passe à la fin de
// l'onglet Théorie.
function BandeauQCMRequis({ couleur, onPasserQCM }: { couleur: string; onPasserQCM: () => void }) {
  return (
    <div className={CLASSE_FLUX} style={{ ...cadreNeon(), borderRadius: 14, padding: '12px 14px', marginBottom: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <p style={{ margin: 0, fontSize: 13, color: COULEURS.texte, lineHeight: 1.5, flex: '1 1 220px' }}>
        🔒 <strong>Envoi des vidéos verrouillé.</strong> Lis la théorie puis réussis le QCM de ce niveau pour pouvoir soumettre tes exercices.
      </p>
      <button type="button" onClick={onPasserQCM} style={{ fontSize: 13, fontWeight: 600, padding: '8px 16px', borderRadius: 999, border: `1px solid ${couleur}`, background: 'transparent', color: couleur, cursor: 'pointer' }}>
        Passer le QCM →
      </button>
    </div>
  );
}

// QCM d'un nœud à exercices : porte d'entrée du niveau. Correction côté
// serveur (corrigerQCM), seuil 80 % : le résultat s'affiche aussitôt (score,
// questions à revoir, ce que la réussite débloque).
function BlocQCM({
  noeud, couleur, reussi, score, reponsesQCM, setReponsesQCM, onVoirExercices,
}: {
  noeud: NoeudMentorshipPublic;
  couleur: string;
  reussi: boolean;
  score?: number | null;
  reponsesQCM: Record<string, number>;
  setReponsesQCM: (fn: (r: Record<string, number>) => Record<string, number>) => void;
  onVoirExercices?: () => void;
}) {
  const router = useRouter();
  const [resultat, setResultat] = useState<ResultatQCM | null>(null);
  const [envoi, demarrer] = useTransition();
  const zoneResultat = useRef<HTMLDivElement>(null);
  const complet = noeud.qcm.every((q) => reponsesQCM[q.id] !== undefined);

  // Le résultat s'affiche à la place du formulaire : on l'amène à l'écran.
  useEffect(() => {
    if (resultat) zoneResultat.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [resultat]);

  function valider(e: React.FormEvent) {
    e.preventDefault();
    if (!complet || envoi) return;
    demarrer(async () => {
      const r = await corrigerQCM(noeud.id, reponsesQCM);
      setResultat(r);
      if (r.ok && r.reussi) router.refresh();
    });
  }

  const reussite = resultat?.ok && resultat.reussi ? resultat : null;
  if (reussi || reussite) {
    const s = reussite ? reussite.score : score;
    return (
      <div ref={zoneResultat} style={{ marginTop: 18, border: `1px solid ${VERT_VALIDATION}88`, background: `${VERT_VALIDATION}10`, borderRadius: 14, padding: '14px 16px' }}>
        <p style={{ margin: '0 0 6px', fontSize: 15, color: VERT_VALIDATION, fontWeight: 700 }}>
          ✓ QCM réussi{reussite ? ` : ${reussite.bonnes}/${reussite.total}` : ''}{typeof s === 'number' ? ` (${s} %)` : ''}
        </p>
        <p style={{ margin: '0 0 6px', fontSize: 13, color: COULEURS.texte, lineHeight: 1.55 }}>
          {reussite ? 'Bravo ! ' : ''}Tu as débloqué <strong>l'envoi de tes vidéos de validation</strong> pour les exercices de ce niveau : quand tu atteins l'objectif d'un exercice, filme-toi et envoie le lien, Sylvain valide.
        </p>
        {reussite && <p style={{ margin: '0 0 10px', fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>Un nouvel onglet « Validation » apparaît aussi dans ton menu : tu y suis tes vidéos envoyées.</p>}
        {onVoirExercices && (
          <button type="button" onClick={onVoirExercices} style={{ fontSize: 13, fontWeight: 600, padding: '9px 18px', borderRadius: 999, border: 'none', background: GRADIENT, color: 'white', cursor: 'pointer' }}>
            Voir les exercices du niveau
          </button>
        )}
      </div>
    );
  }
  return (
    <form onSubmit={valider} className={CLASSE_FLUX} style={{ marginTop: 22, ...cadreNeon(), borderRadius: 14, padding: '16px 16px 14px' }}>
      <p style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700, color: couleur }}>QCM du niveau</p>
      <p style={{ margin: '0 0 14px', fontSize: 12, color: COULEURS.texteFaible, lineHeight: 1.5 }}>
        Toutes les réponses se trouvent dans la théorie. Il faut au moins 80 % de bonnes réponses pour débloquer l'envoi de tes vidéos. Tu peux retenter autant de fois que tu veux.
      </p>
      {noeud.qcm.map((q, i) => {
        const aRevoir = resultat?.ok && !resultat.reussi && resultat.aRevoir.includes(i + 1);
        return (
          <fieldset key={q.id} style={{ border: 'none', padding: 0, margin: '0 0 16px' }}>
            <legend style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8, color: aRevoir ? '#ff9f43' : COULEURS.texte, lineHeight: 1.45, padding: 0 }}>
              {i + 1}. {q.question}{aRevoir ? ' — à revoir' : ''}
            </legend>
            {q.choix.map((choix, idx) => {
              const coche = reponsesQCM[q.id] === idx;
              return (
                <label key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: coche ? COULEURS.texte : COULEURS.texteAtt, marginBottom: 6, cursor: 'pointer', padding: '8px 10px', border: `1px solid ${coche ? couleur : COULEURS.bordure}`, borderRadius: 10, background: coche ? `${couleur}14` : 'transparent' }}>
                  <input type="radio" name={`reponse-${q.id}`} value={idx} checked={coche} onChange={() => { setReponsesQCM((r) => ({ ...r, [q.id]: idx })); }} style={{ marginTop: 3, accentColor: couleur }} />
                  {choix}
                </label>
              );
            })}
          </fieldset>
        );
      })}
      <div ref={zoneResultat}>
        {resultat && !resultat.ok && <p style={{ fontSize: 13, color: '#ff6b6b', margin: '0 0 10px' }}>{resultat.erreur}</p>}
        {resultat?.ok && !resultat.reussi && (
          <div style={{ border: '1px solid #ff9f4388', borderRadius: 12, padding: '12px 14px', margin: '0 0 12px', background: '#ff9f4310' }}>
            <p style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#ff9f43' }}>Pas encore : {resultat.bonnes}/{resultat.total} ({resultat.score} %)</p>
            <p style={{ margin: 0, fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>
              Il faut au moins 80 %. Relis la théorie sur {resultat.aRevoir.length > 1 ? `les questions ${resultat.aRevoir.join(', ')}` : `la question ${resultat.aRevoir[0]}`} (marquées « à revoir »), change tes réponses et retente : c'est sans limite.
            </p>
          </div>
        )}
      </div>
      <button type="submit" disabled={!complet || envoi}
        style={{ fontSize: 13, fontWeight: 600, padding: '10px 20px', borderRadius: 999, border: 'none', background: complet ? GRADIENT : COULEURS.surfaceForte, color: complet ? 'white' : COULEURS.texteFaible, cursor: complet && !envoi ? 'pointer' : 'default' }}>
        {envoi ? 'Correction…' : resultat?.ok ? 'Retenter' : 'Valider mes réponses'}
      </button>
      {!complet && <p style={{ margin: '8px 0 0', fontSize: 12, color: COULEURS.texteFaible }}>Réponds à toutes les questions pour valider.</p>}
    </form>
  );
}

// Où j'en suis sur cet objectif (💪 réalisable, 🏆 atteint, ★ priorité).
function EtatObjectifFiche({ moduleId }: { moduleId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12.5, color: COULEURS.texteAtt }}>Où j'en suis :</span>
        <ControleEtat moduleId={moduleId} avecPriorite taille={32} onMessage={setMessage} />
      </div>
      {message && <p role="status" style={{ margin: '6px 0 0', fontSize: 12.5, color: COULEURS.texte, lineHeight: 1.45 }}>{message}</p>}
    </div>
  );
}

// Fiche de niveau : on ne s'entraîne pas ici, on ajoute l'exercice à la
// séance du jour (3 ajouts au maximum par séance).
function BoutonAjoutSeance({ moduleId, dansSeance, couleur }: { moduleId: string; dansSeance: boolean; couleur: string }) {
  const perso = useSeancePerso();
  const ajoute = perso.ajouts.includes(moduleId);
  const style: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, minHeight: 36, padding: '7px 13px', borderRadius: 999, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', background: 'transparent' };
  if (dansSeance && !ajoute) return <p style={{ margin: '10px 0 0', fontSize: 12.5, color: COULEURS.texteAtt }}>✓ Dans ta séance du jour</p>;
  if (ajoute) return (
    <p style={{ margin: '10px 0 0', fontSize: 12.5, color: COULEURS.texteAtt }}>
      ✓ Ajouté à ta séance du jour · <button type="button" onClick={() => perso.retirer(moduleId)} style={{ background: 'none', border: 'none', padding: 0, color: COULEURS.texteAtt, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit' }}>retirer</button>
    </p>
  );
  return (
    <div>
      <button type="button" disabled={!perso.peutAjouter} onClick={() => perso.ajouter(moduleId)}
        style={{ ...style, border: `1px solid ${perso.peutAjouter ? couleur : COULEURS.bordure}`, color: perso.peutAjouter ? COULEURS.texte : COULEURS.texteFaible, cursor: perso.peutAjouter ? 'pointer' : 'default' }}>
        <Plus size={15} /> Ajouter à ma séance du jour
      </button>
      {!perso.peutAjouter && <p style={{ margin: '4px 0 0', fontSize: 11.5, color: COULEURS.texteFaible }}>3 ajouts maximum par séance.</p>}
    </div>
  );
}

// Validation d'un exercice : retour de Sylvain, vidéo envoyée, envoi.
// Partagée entre la fiche de niveau et la séance du jour.
function ZoneValidation({ noeud, exercice, prog, estAdmin, envoiBloque, onOuvrirVideo, teinte }: {
  noeud: NoeudMentorshipPublic; exercice: ExerciceMentorship; prog?: Progression; estAdmin?: boolean; envoiBloque?: boolean;
  onOuvrirVideo: (url: string, titre: string, details?: DetailsVideo) => void; teinte: string;
}) {
  const statutEx: 'a_faire' | 'en_attente' | 'acquis' | 'refuse' =
    prog?.statut === 'acquis' ? 'acquis' : prog?.statut === 'refuse' ? 'refuse' : prog?.statut === 'en_attente' ? 'en_attente' : 'a_faire';
  const estOutilSante = false;
  return (
    <>
          {!estOutilSante && !estAdmin && statutEx === 'refuse' && prog?.commentaire_coach && (
            <p style={{ fontSize: 12, color: '#ff6b6b', margin: '8px 0 0' }}>Retour de Sylvain : {prog.commentaire_coach}</p>
          )}
          {!estOutilSante && !estAdmin && statutEx === 'en_attente' && (
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>
              Envoyée —{' '}<button type="button" onClick={(e) => { e.stopPropagation(); if (prog?.video_url) onOuvrirVideo(prog.video_url, `${exercice.nom} — ta vidéo`); }} style={{ color: '#FF00BE', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit', fontSize: 'inherit' }}>revoir ce que tu as envoyé</button>
            </p>
          )}
          {!estOutilSante && !estAdmin && statutEx === 'a_faire' && envoiBloque && (
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>🔒 Réussis le QCM de ce niveau pour débloquer l'envoi de ta vidéo.</p>
          )}
          {!estOutilSante && !estAdmin && ((statutEx === 'a_faire' && !envoiBloque) || statutEx === 'refuse') && (
            <EnvoiVideo noeudId={noeud.id} exerciceId={exercice.id} moduleId={moduleIdExercice(noeud, exercice)} couleur={teinte} renvoi={statutEx === 'refuse'} />
          )}
          {!estOutilSante && estAdmin && statutEx !== 'acquis' && (
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '10px 0 0', border: `1px dashed ${COULEURS.bordure}`, borderRadius: 8, padding: '8px 10px' }}>
              Aperçu admin : ici, l'élève filme sa vidéo (ou en choisit une) et l'envoie pour validation. Passe en mode élève pour tester l'envoi.
            </p>
          )}
    </>
  );
}

function BlocExercice({
  noeud, exercice, prog, estBonus, estAdmin, onOuvrirVideo, objectifIdParUrl, icone, couleurIcone, envoiBloque, avecSuivi, dansSeance,
}: {
  avecSuivi?: boolean; // séance du jour, mode Libre : on s'entraîne ici
  dansSeance?: boolean; // fiche de niveau : déjà dans la séance du jour
  noeud: NoeudMentorshipPublic;
  exercice: ExerciceMentorship;
  prog?: Progression;
  estBonus: boolean;
  estAdmin?: boolean;
  onOuvrirVideo: (url: string, titre: string, details?: DetailsVideo) => void;
  objectifIdParUrl: Record<string, string>;
  icone?: TypeIcone;
  couleurIcone?: string;
  envoiBloque?: boolean; // QCM du niveau pas encore réussi
}) {
  const statutEx: 'a_faire' | 'en_attente' | 'acquis' | 'refuse' =
    prog?.statut === 'acquis' ? 'acquis' : prog?.statut === 'refuse' ? 'refuse' : prog?.statut === 'en_attente' ? 'en_attente' : 'a_faire';
  const objectifId = exercice.videoUrl ? objectifIdParUrl[exercice.videoUrl] : undefined;
  const [ouvert, setOuvert] = useState(false);
  const zoneEnvoiRef = useRef<HTMLDivElement>(null);
  function allerALEnvoi(e: React.MouseEvent) {
    e.stopPropagation();
    setOuvert(true);
    setTimeout(() => {
      zoneEnvoiRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      zoneEnvoiRef.current?.querySelector('input[type=url]')?.dispatchEvent(new Event('focus'));
      (zoneEnvoiRef.current?.querySelector('input[type=url]') as HTMLInputElement | null)?.focus();
    }, 60);
  }
  const estOutilSante = exercice.theme === 'recuperation';
  const estAcquis = statutEx === 'acquis';
  const teinte = couleurIcone ?? '#FF00BE';

  return (
    <div style={{ background: 'transparent', border: `1px solid ${BORDURE_PANNEAU}`, borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
      <button
        type="button" onClick={() => setOuvert((o) => !o)}
        className="bloc-exercice-entete"
        style={{ width: '100%', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
      >
        <span className="bloc-exercice-nom-groupe" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 190px' }}>
          <span className="bloc-exercice-check" style={{
            flexShrink: 0, width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 17, background: estAcquis ? VERT_VALIDATION : 'transparent', border: estAcquis ? 'none' : `1.5px solid ${COULEURS.bordure}`, color: estAcquis ? '#04121A' : '#fff',
            boxShadow: estAcquis ? `0 0 8px ${VERT_VALIDATION}99` : 'none',
          }}>
            {estAcquis ? '✓' : ''}
          </span>
          {icone && (
            <span className="bloc-exercice-icone" style={{
              flexShrink: 0, width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'transparent',
            }}><IconeExercice type={icone} taille={26} couleur={teinte} /></span>
          )}
          <span style={{ fontSize: 14, fontWeight: 500, color: COULEURS.texte, overflowWrap: 'break-word', wordBreak: 'break-word', minWidth: 0 }}>
            {exercice.nom}{estBonus ? ' 🔥' : ''}
          </span>
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {!estOutilSante && !estAdmin && <span style={{ marginRight: 8 }}><BoutonCoeur moduleId={moduleIdExercice(noeud, exercice)} taille={17} /></span>}
          {estOutilSante && <ChevronRight size={14} color={COULEURS.texteFaible} />}
          <span role="button" tabIndex={0} aria-label="Aller à l'envoi de la vidéo" onClick={allerALEnvoi} onKeyDown={(e) => { if (e.key === 'Enter') allerALEnvoi(e as unknown as React.MouseEvent); }} style={{ display: 'inline-flex', padding: 6, margin: -6, cursor: 'pointer' }}>
            <StatutExercicePastille statut={statutEx} estOutilSante={estOutilSante} couleur={teinte} />
          </span>
        </span>
      </button>

      {ouvert && (
        <div style={{ marginTop: 10, paddingLeft: 32 }}>
          {exercice.note && <p style={{ margin: '2px 0 0', fontSize: 11, color: COULEURS.texteFaible, fontStyle: 'italic' }}>{exercice.note}</p>}
          {exercice.consigne && <p style={{ margin: '4px 0 0', fontSize: 11.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{exercice.consigne}</p>}
          {exercice.critereValidation && (
            <p style={{ margin: '6px 0 0', fontSize: 11, color: estOutilSante ? COULEURS.texteFaible : teinte, fontWeight: estOutilSante ? 400 : 600, display: 'flex', alignItems: 'flex-start', gap: 5 }}>
              <span style={{ flexShrink: 0, marginTop: 1 }}><IconeExercice type="sommet" taille={14} couleur={estOutilSante ? COULEURS.texteFaible : teinte} /></span><span>{exercice.critereValidation}</span>
            </p>
          )}
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
            {exercice.videoUrl && (
              <button
                onClick={() => onOuvrirVideo(exercice.videoUrl, exercice.nom, { resume: objectifCourt(exercice.critereValidation) ? `Objectif : ${objectifCourt(exercice.critereValidation)}` : undefined })}
                style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: teinte, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
              >
                <IconeExercice type="reference" taille={14} couleur={teinte} /> Voir la référence
              </button>
            )}
            {objectifId && noeud.domaine !== 'tronc' && (
              <a
                href={`/mentorship/objectifs?id=${objectifId}`}
                style={{ fontSize: 11, color: '#8B5CF6', textDecoration: 'underline', textUnderlineOffset: 2, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/mentorship/theorie/forgeron.png" alt="" style={{ height: 16, width: 16, objectFit: 'cover', borderRadius: 3 }} />
                Éclairer le chemin
              </a>
            )}
          </div>

          {!estOutilSante && avecSuivi && (
            <SuiviPerf moduleId={moduleIdExercice(noeud, exercice)} couleur={teinte} critere={exercice.critereValidation} />
          )}
          {!estOutilSante && !estAdmin && !estBonus && <EtatObjectifFiche moduleId={moduleIdExercice(noeud, exercice)} />}
          {!estOutilSante && !avecSuivi && !estAdmin && <BoutonAjoutSeance moduleId={moduleIdExercice(noeud, exercice)} dansSeance={!!dansSeance} couleur={teinte} />}

          {exercice.outils && exercice.outils.length > 0 && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px dashed ${COULEURS.bordure}` }}>
              <p style={{ fontSize: 10, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.6, margin: '0 0 8px', fontWeight: 700 }}>Outils pour progresser</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {exercice.outils.map((o) => !o.videoUrl ? (
                  <span key={o.nom} style={{ display: 'flex', alignItems: 'center', fontSize: 12, fontWeight: 600, color: COULEURS.texteAtt, border: `1px dashed ${teinte}`, borderRadius: 999, padding: '6px 14px' }}>
                    {o.nom}
                  </span>
                ) : (
                  <button
                    key={o.nom} onClick={() => onOuvrirVideo(o.videoUrl, o.nom)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600, color: COULEURS.texte, background: BLEU_NUIT, border: `1px solid ${teinte}`, borderRadius: 999, padding: '6px 14px 6px 6px', cursor: 'pointer' }}
                  >
                    <span style={{ width: 20, height: 20, borderRadius: '50%', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconeExercice type="jouer" taille={11} couleur={COULEURS.texte} /></span>
                    {o.nom}{estPassif(o.nom) ? ' · à distance des séances' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!estOutilSante && !estAdmin && statutEx !== 'acquis' && (
            <BoutonBlocage moduleId={moduleIdExercice(noeud, exercice)} exercice={exercice} couleur={teinte} onOuvrirVideo={onOuvrirVideo} />
          )}

          {!estOutilSante && (
            <div ref={zoneEnvoiRef}>
              <ZoneValidation noeud={noeud} exercice={exercice} prog={prog} estAdmin={estAdmin} envoiBloque={envoiBloque} onOuvrirVideo={onOuvrirVideo} teinte={teinte} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PanneauNoeud({
  noeud, statut, progression, progressionMap, couleur, reponsesQCM, setReponsesQCM, estAdmin, niveauNonInclus, onFermer, objectifIdParUrl,
}: {
  noeud: NoeudMentorshipPublic;
  statut: string;
  progression?: Progression;
  progressionMap: Map<string, Progression>;
  couleur: string;
  reponsesQCM: Record<string, number>;
  setReponsesQCM: (fn: (r: Record<string, number>) => Record<string, number>) => void;
  estAdmin?: boolean;
  niveauNonInclus?: boolean;
  onFermer: () => void;
  objectifIdParUrl: Record<string, string>;
}) {
  const label = noeud.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[noeud.domaine as Domaine];
  const aDesExercices = (noeud.exercices?.length ?? 0) > 0;
  const qcmABloquer = aDesExercices && !estAdmin && noeud.qcm.length > 0 && statut !== 'acquis' && !progression?.quiz_reussi;
  const [videoOuverte, setVideoOuverte] = useState<{ url: string; titre: string; details?: DetailsVideo } | null>(null);

  return (
    <FeuilleModale onFermer={onFermer}>
      {videoOuverte && (
        <LecteurVideoModal url={videoOuverte.url} titre={videoOuverte.titre} details={videoOuverte.details} onFermer={() => setVideoOuverte(null)} />
      )}
      <span style={{ fontSize: 11, color: couleur, letterSpacing: 1, fontWeight: 600 }}>{label.toUpperCase()} · NIVEAU {noeud.niveau}</span>
      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 22, letterSpacing: 0.3, margin: '2px 0 4px', color: COULEURS.texte }}>{noeud.titre}</h2>

      {statut === 'locked' ? (
        niveauNonInclus ? (
          <p style={{ color: COULEURS.texteFaible, fontSize: 13, marginTop: 8 }}>
            🔒 Ce niveau n'est pas inclus dans ton palier Mentorat actuel.
            {!estAdmin && ' Contacte Sylvain si tu veux passer au palier supérieur.'}
          </p>
        ) : (
          <p style={{ color: COULEURS.texteFaible, fontSize: 13, marginTop: 8 }}>🔒 Ce niveau est encore verrouillé.</p>
        )
      ) : (
        <>
        {!estAdmin && statut !== 'acquis' && <ChecklistNoeud noeudId={noeud.id} />}
        {aDesExercices ? (
        <>
          <p style={{ color: COULEURS.texteAtt, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>{noeud.resume}</p>
          {!noeud.contenuDefini && (
            <p style={{ color: COULEURS.texteFaible, fontSize: 12, fontStyle: 'italic', marginTop: 4 }}>
              Théorie et QCM à venir — les exercices ci-dessous sont déjà soumissibles.
            </p>
          )}

          {!estAdmin && noeud.qcm.length > 0 && statut !== 'acquis' && (
            <BlocQCM noeud={noeud} couleur={couleur} reussi={!!progression?.quiz_reussi} score={progression?.quiz_score} reponsesQCM={reponsesQCM} setReponsesQCM={setReponsesQCM} />
          )}

          <div style={{ marginTop: 16 }}>
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Exercices à valider ({noeud.exercices!.filter((ex) => progressionMap.get(moduleIdExercice(noeud, ex))?.statut === 'acquis').length}/{noeud.exercices!.length})
            </p>
            {noeud.exercices!.map((ex) => (
              <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progressionMap.get(moduleIdExercice(noeud, ex))} estBonus={false} estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverte({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} couleurIcone={couleur} envoiBloque={qcmABloquer} />
            ))}
          </div>

          {(noeud.progressionBonus?.length ?? 0) > 0 && (
            <div style={{ marginTop: 16 }}>
              <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                ✦ Quête secondaire (facultative, dépassement)
              </p>
              {noeud.progressionBonus!.map((ex) => (
                <BlocExercice key={ex.id} noeud={noeud} exercice={ex} prog={progressionMap.get(moduleIdExercice(noeud, ex))} estBonus estAdmin={estAdmin} onOuvrirVideo={(url, titre, details) => setVideoOuverte({ url, titre, details })} objectifIdParUrl={objectifIdParUrl} couleurIcone={couleur} envoiBloque={qcmABloquer} />
              ))}
            </div>
          )}
        </>
      ) : !noeud.contenuDefini ? (
        <p style={{ color: COULEURS.texteAtt, fontSize: 13, marginTop: 8, lineHeight: 1.6 }}>
          Ce niveau n'a pas encore de contenu détaillé — théorie et QCM restent à définir avec Sylvain.
        </p>
      ) : (
        <>
          <p style={{ color: COULEURS.texteAtt, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>{noeud.resume}</p>
          <div style={{ marginTop: 14 }}>
            <BlocTheorie theorie={noeud.theorie} couleur={couleur} objectif={noeud.objectifPedagogique} />
          </div>

          {!estAdmin && (
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${COULEURS.bordure}` }}>
              {statut === 'acquis' && <p style={{ fontSize: 13, color: '#9ef29e' }}>Niveau validé par Sylvain — bravo, la suite est débloquée.</p>}

              {statut === 'en_attente' && (
                <p style={{ fontSize: 13, color: COULEURS.texteAtt }}>
                  Ta vidéo a été envoyée, Sylvain la regarde bientôt.{' '}
                  <a href={progression?.video_url ?? '#'} target="_blank" rel="noopener noreferrer" style={{ color: '#f0a' }}>Revoir ce que tu as envoyé</a>
                </p>
              )}

              {(statut === 'qcm_reussi' || statut === 'refuse') && (
                <>
                  {statut === 'refuse' && progression?.commentaire_coach && (
                    <p style={{ fontSize: 13, color: '#ff6b6b', marginBottom: 10 }}>Retour de Sylvain : {progression.commentaire_coach}</p>
                  )}
                  {statut === 'qcm_reussi' && (
                    <p style={{ fontSize: 13, color: '#9ef29e', marginBottom: 10 }}>QCM réussi ({progression?.quiz_score}%) — envoie ta vidéo pour validation.</p>
                  )}
                  <form action={soumettreVideo} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input type="hidden" name="noeud_id" value={noeud.id} />
                    <input type="url" name="video_url" required placeholder="Lien de ta vidéo (YouTube non répertorié, Drive...)"
                      style={{ flexGrow: 1, minWidth: 200, fontSize: 13, padding: '9px 12px', borderRadius: 8, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surface, color: COULEURS.texte }} />
                    <button type="submit" style={{ fontSize: 13, padding: '9px 16px', borderRadius: 999, border: '1px solid #f0a', background: 'rgba(255,0,170,0.1)', color: '#f0a', cursor: 'pointer' }}>
                      {statut === 'refuse' ? 'Renvoyer une vidéo' : 'Soumettre pour validation'}
                    </button>
                  </form>
                </>
              )}

              {statut === 'unlocked' && noeud.qcm.length > 0 && (
                <form action={repondreQCM}>
                  <input type="hidden" name="noeud_id" value={noeud.id} />
                  <p style={{ fontSize: 12, color: COULEURS.texteFaible, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    QCM — réussis-le pour débloquer l'envoi de ta vidéo
                  </p>
                  {noeud.qcm.map((q, i) => (
                    <div key={q.id} style={{ marginBottom: 14 }}>
                      <p style={{ fontSize: 13, marginBottom: 6, color: COULEURS.texte }}>{i + 1}. {q.question}</p>
                      {q.choix.map((choix, idx) => (
                        <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: COULEURS.texteAtt, marginBottom: 4, cursor: 'pointer' }}>
                          <input
                            type="radio" name={`reponse-${q.id}`} value={idx} required
                            onChange={() => setReponsesQCM((r) => ({ ...r, [q.id]: idx }))}
                          />
                          {choix}
                        </label>
                      ))}
                    </div>
                  ))}
                  <button type="submit" style={{ fontSize: 13, padding: '9px 16px', borderRadius: 999, border: '1px solid #f0a', background: 'rgba(255,0,170,0.1)', color: '#f0a', cursor: 'pointer' }}>
                    Valider mes réponses
                  </button>
                </form>
              )}

              {statut === 'unlocked' && noeud.qcm.length === 0 && (
                <p style={{ fontSize: 13, color: COULEURS.texteFaible }}>Pas encore de QCM pour ce niveau — contenu à venir.</p>
              )}
            </div>
          )}
        </>
      )}
        </>
      )}
    </FeuilleModale>
  );
}
