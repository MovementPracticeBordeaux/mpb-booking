'use client';

// Visite guidée du Mentorat : affichée automatiquement à la première
// ouverture (mémorisée sur l'appareil), relançable avec le bouton « Guide ».
// Chaque étape peut viser un élément de la page (attribut data-guide) : il
// est amené à l'écran, mis en lumière, et la bulle se place à l'opposé
// (en bas, ou en haut pour la barre du bas) pour ne pas le cacher.

import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { COULEURS, GRADIENT, POLICE_DISPLAY } from '@/lib/theme';

export const CLE_GUIDE_VU = 'mentorat-guide-vu';

type Etape = { cible?: string; titre: string; texte: string };

// Écrit pour quelqu'un qui découvre tout : chaque mot propre au Mentorat
// (niveau, Armure, branche, QCM, essentiel, XP) est expliqué la première fois.
// Les étapes suivent l'écran d'accueil de haut en bas, puis la barre du bas,
// et se terminent par les trois premières choses à faire.
function etapes(branchesOuvertes: boolean): Etape[] {
  return [
    {
      titre: 'Bienvenue dans ton Mentorat',
      texte: "Le Mentorat est ton programme d'entraînement guidé, à suivre à ton rythme. Tu avances étape par étape, et Sylvain valide chaque étape en regardant une vidéo de toi. L'accueil est rangé en cinq espaces : Feuille de route, Routines fondamentales, Entraînement, Progression et Messages. Ce guide t'en fait faire le tour.",
    },
    {
      cible: 'feuille',
      titre: 'Feuille de route',
      texte: "Ce qu'il y a à faire aujourd'hui : la théorie et le QCM, ta séance, tes performances, ta vidéo. Les cases se cochent toutes seules quand c'est fait. Touche une ligne pour y aller.",
    },
    {
      cible: 'routines',
      titre: 'Routines fondamentales',
      texte: "Trois routines : bas du corps (prépare et améliore le squat), haut du corps (prépare la ceinture scapulaire et les poignets pour la locomotion, les figures et la calisthénie) et colonne vertébrale (pour sa santé). À travailler isolées et à maîtriser avant d'attaquer l'Armure : 3 à 5 fois par semaine, plusieurs heures de pratique ; vise le voyant orange, au mieux le vert. Ensuite, pioches-y pour adapter ton échauffement.",
    },
    {
      cible: 'seance',
      titre: 'Entraînement',
      texte: (branchesOuvertes ? "Chaque jour, choisis d'abord ta priorité : la branche sur laquelle tu mets l'accent. Puis " : '')
        + "touche « Séance du jour » : le site te prépare une séance avec les exercices de ton étape.\n• Deux modes : Aménagée (organisée pour ton objectif, avec des formats) ou Libre (sans structure, comme dans l'arbre).\n• En séance libre, « + » ajoute jusqu'à 3 exercices de tes niveaux ouverts.\n• En Aménagée, allume d'abord un voyant pour chaque exercice : rouge difficile, orange réalisable, vert maîtrisé (touche un voyant pour voir ce qu'il veut dire). Fais pareil pour leurs outils avant le circuit. Puis choisis ton objectif du moment (★) et jusqu'à 2 exercices en complément : ils restent en place jusqu'à ce que tu les changes.\n• La séance se construit autour de ton objectif du moment : difficile, en 40/90 dès que quelques répétitions passent, avec ses outils en circuit ; réalisable, en 40/90 ou en séries, avec tes compléments en circuit (seulement s'ils sont réalisables), en 40/90 ou en séries.\n• Chaque question répondue devient une pastille en haut de ta séance : touche-la pour changer ta réponse.\n• Le chrono de séance démarre tout seul quand tu lances ton premier format ou notes tes premières répétitions.\n• Le circuit se modifie dans sa carte (menu « Modifier le circuit ») : remplacer, retirer, ajouter.\n• Touche un exercice pour l'ouvrir : sa consigne, puis Vidéo, Noter, Détails. Note série par série, ou plusieurs d'un coup.\n« Pour le plaisir » regroupe les exercices que tu as aimés (♥).",
    },
    {
      cible: 'progression',
      titre: 'Progression',
      texte: "Tout ce qui te situe :\n• Tes XP et ton rang. Tu gagnes des XP en validant des exercices, mais aussi simplement en venant t'entraîner.\n• Ta semaine : 3 à 5 séances conseillées.\n• Ton étape : le niveau sur lequel tu travailles. Pour le valider : lis sa théorie, réussis son QCM (80 %, autant d'essais que tu veux), entraîne-toi jusqu'à l'objectif de chaque exercice, puis envoie ta vidéo depuis l'exercice. Sylvain te répond : validé, ou à retravailler.",
    },
    {
      cible: 'messages',
      titre: 'Messages',
      texte: "Les messages du moment, les plus importants en haut : le QCM qui t'attend, une réponse de Sylvain, le mot du coach, la phrase du jour… Touche une ligne pour l'ouvrir. Un point de couleur veut dire qu'elle n'est pas encore lue.",
    },
    {
      cible: 'arbre',
      titre: 'Ton arbre de compétences',
      texte: "Il dessine tout ton parcours. Chaque rond est un niveau. En bas, l'Armure Organique : 3 niveaux qui préparent ton corps. Au-dessus, 5 branches qui s'ouvrent toutes ensemble une fois l'Armure validée. La suite est floutée pour que tu restes concentré sur ton étape. Touche un niveau ouvert pour voir sa fiche : ses objectifs, leur validation, sa théorie et son QCM.",
    },
    {
      cible: 'onglets',
      titre: 'La barre du bas',
      texte: "Quatre espaces :\n• Accueil : cet écran.\n• Parcours : ton arbre, puis la validation de tes vidéos et les outils.\n• Théorie : les textes et les QCM de tes niveaux. Un point rose veut dire qu'un QCM t'attend.\n• Bilan : ta progression, puis ton journal et tes séances.\nPour ne pas tout découvrir d'un coup, certains contenus apparaissent au fil de ta progression, avec la mention « Nouveau ».",
    },
    {
      titre: 'Par où commencer ?',
      texte: (branchesOuvertes
        ? "1. Choisis ta priorité du jour et ouvre ta séance.\n2. Pense à réussir le QCM de chaque nouveau niveau.\n3. Quand tu atteins l'objectif d'un exercice, envoie ta vidéo."
        : "1. Travaille tes 3 routines fondamentales (bas du corps, haut du corps, colonne) : fortement recommandé avant d'attaquer l'Armure, 3 à 5 fois par semaine.\n2. Dans Messages, ouvre « QCM à réussir » : lis le premier niveau de l'Armure Organique et réponds à son QCM.\n3. Lance ta séance du jour et note ce que tu fais.\n4. Quand tu atteins l'objectif d'un exercice, envoie ta vidéo.")
        + "\nPas besoin de tout faire d'un coup : reviens souvent. Le bouton « ? Guide » relance ce guide à tout moment.",
    },
  ];
}

export default function GuideMentorat({ ouvert, onFermer, avantEtape, branchesOuvertes = false }: {
  ouvert: boolean;
  branchesOuvertes?: boolean;
  onFermer: () => void;
  avantEtape?: (cible: string | undefined) => void; // ex. déplier l'arbre avant de le montrer
}) {
  const [i, setI] = useState(0);
  const ETAPES = etapes(branchesOuvertes);
  const etape = ETAPES[i];

  const [place, setPlace] = useState<'haut' | 'bas'>('bas');
  useEffect(() => { if (ouvert) setI(0); }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    avantEtape?.(etape.cible);
    if (!etape.cible) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    let el: HTMLElement | null = null;
    // Laisse le temps à l'élément d'apparaître (ex. arbre déplié juste avant).
    const t = setTimeout(() => {
      el = document.querySelector<HTMLElement>(`[data-guide="${etape.cible}"]`);
      if (!el) { setPlace('bas'); return; }
      const fixe = getComputedStyle(el).position === 'fixed';
      if (fixe) {
        // Élément collé en bas de l'écran (la barre) : la bulle passe en haut.
        setPlace('haut');
      } else {
        // L'élément est amené juste sous l'en-tête du site, la bulle en bas.
        const haut = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: Math.max(0, haut), behavior: 'smooth' });
        setPlace('bas');
      }
      el.style.outline = '3px solid #029FD6';
      el.style.outlineOffset = '4px';
      el.style.boxShadow = '0 0 0 9999px rgba(0,0,0,0.45), 0 0 24px rgba(2,159,214,0.6)';
      el.style.position = fixe ? el.style.position : (el.style.position || 'relative');
      el.style.zIndex = fixe ? el.style.zIndex : '5';
    }, 80);
    return () => {
      clearTimeout(t);
      if (el) { el.style.outline = ''; el.style.outlineOffset = ''; el.style.boxShadow = ''; if (getComputedStyle(el).position !== 'fixed') el.style.zIndex = ''; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert, i]);

  function fermer() {
    try { localStorage.setItem(CLE_GUIDE_VU, '1'); } catch { /* stockage indisponible */ }
    onFermer();
  }

  if (!ouvert) return null;
  const derniere = i === ETAPES.length - 1;
  const bouton: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, padding: '9px 16px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit' };

  return (
    <div role="dialog" aria-modal="false" aria-label="Visite guidée du Mentorat"
      style={{ position: 'fixed', left: 0, right: 0, ...(place === 'haut' ? { top: 0, padding: '12px 12px 0' } : { bottom: 0, padding: '0 12px 12px' }), zIndex: 1000, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 520, background: '#0C2040', border: '1px solid #029FD6', borderRadius: 16, padding: '14px 16px', boxShadow: '0 10px 40px rgba(0,0,0,0.6)', maxHeight: etape.cible ? '46vh' : '72vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#029FD6', fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase' }}>Guide · {i + 1} / {ETAPES.length}</span>
          <button type="button" onClick={fermer} aria-label="Fermer le guide" style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', padding: 4, lineHeight: 0 }}><X size={18} /></button>
        </div>
        <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, letterSpacing: 0.3, margin: '6px 0 6px', color: COULEURS.texte }}>{etape.titre}</p>
        <p style={{ fontSize: 14, color: COULEURS.texteAtt, lineHeight: 1.5, margin: '0 0 12px', whiteSpace: 'pre-line' }}>{etape.texte}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} style={{ ...bouton, background: 'transparent', border: `1px solid ${COULEURS.bordure}`, color: COULEURS.texteAtt }}>
              <ChevronLeft size={15} /> Précédent
            </button>
          )}
          {!derniere && (
            <button type="button" onClick={fermer} style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', marginLeft: i > 0 ? 0 : 'auto' }}>
              Passer
            </button>
          )}
          <button type="button" onClick={() => (derniere ? fermer() : setI(i + 1))} style={{ ...bouton, marginLeft: 'auto', background: GRADIENT, border: 'none', color: 'white' }}>
            {derniere ? "C'est parti" : <>Suivant <ChevronRight size={15} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
