'use client';
import { CADRE_VERRE_OPAQUE } from './charte';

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

// Écrit pour quelqu'un qui ne connaît rien à la plateforme (Sylvain,
// 10/12/2026) : à quoi sert chaque endroit et dans quel ordre s'en servir.
// Le guide explique la plateforme, pas la méthode : le détail des formats
// d'entraînement est dans la Théorie. Les étapes suivent l'accueil de haut en
// bas, puis la barre du bas, et finissent par les premières choses à faire.
function etapes(branchesOuvertes: boolean): Etape[] {
  return [
    {
      titre: 'Bienvenue dans ton Mentorat',
      texte: "Le Mentorat est ton programme d'entraînement guidé, à suivre à ton rythme, niveau par niveau. Ce guide te montre où se trouve chaque chose et comment t'en servir. Tu peux le relancer à tout moment avec le bouton « ? Guide ».",
    },
    {
      titre: 'Comment on avance',
      texte: "Chaque niveau contient quelques exercices, chacun avec un objectif à atteindre, plus une théorie et un QCM. Pour valider un niveau :\n1. Lis sa théorie et réussis son QCM (80 %, autant d'essais que tu veux).\n2. Entraîne-toi avec ta séance du jour jusqu'à atteindre l'objectif de chaque exercice.\n3. Envoie ta vidéo depuis l'exercice. Sylvain te répond : validé, ou à retravailler.",
    },
    {
      cible: 'feuille',
      titre: "L'accueil",
      texte: "L'accueil est rangé en sections. Touche le titre d'une section pour l'ouvrir ou la refermer. Une section qui clignote a quelque chose de nouveau à te montrer.\nLa première, la Feuille de route, liste ce qu'il te reste à faire. Les lignes se cochent toutes seules ; touche une ligne pour y aller.",
    },
    {
      cible: 'routines',
      titre: 'Routines fondamentales',
      texte: "Trois routines de préparation : bas du corps, haut du corps et colonne vertébrale. Il est fortement recommandé de les travailler et de les maîtriser avant d'attaquer l'Armure Organique. Indique où tu en es avec les voyants. Tu les retrouves ensuite dans l'échauffement de chaque séance.",
    },
    {
      cible: 'seance',
      titre: 'Entraînement',
      texte: (branchesOuvertes ? "Choisis d'abord ta priorité du jour. Puis touche « Séance du jour ». " : "Touche « Séance du jour ». ")
        + "Quelques questions courtes règlent ta séance :\n• Aménagée (construite autour de ton objectif) ou Libre (tu pratiques comme tu veux).\n• Où tu en es sur chaque exercice, avec deux voyants : rouge pas réalisable proprement, vert réalisable proprement.\n• Ton objectif du moment (★).\nTes réponses restent en place d'une séance à l'autre ; tu les modifies dans « Réglage de ma séance ».\nEnsuite, suis la séance de haut en bas : échauffement, exercices, récupération. Touche un exercice pour voir sa vidéo et noter ce que tu as fait. Les formats d'entraînement sont expliqués dans la Théorie.",
    },
    {
      cible: 'progression',
      titre: 'Progression',
      texte: "Où tu en es : tes XP et ton rang (tu en gagnes en validant, mais aussi simplement en venant t'entraîner), tes séances de la semaine et le niveau sur lequel tu travailles.",
    },
    {
      cible: 'messages',
      titre: 'Messages',
      texte: "Ce qui t'attend, le plus important en haut : un QCM à réussir, une réponse de Sylvain… Touche un message pour l'ouvrir. Un point de couleur veut dire qu'il n'est pas encore lu.",
    },
    {
      cible: 'arbre',
      titre: 'Ton arbre de compétences',
      texte: "Il dessine ton parcours. Chaque rond est un niveau. En bas, l'Armure Organique : 3 niveaux qui préparent ton corps. Au-dessus, des branches qui s'ouvrent une fois l'Armure validée. La suite reste floutée pour que tu restes concentré sur ton étape. Touche un niveau ouvert pour voir sa fiche : ses objectifs, leur validation, sa théorie et son QCM.",
    },
    {
      cible: 'onglets',
      titre: 'La barre du bas',
      texte: "• Accueil : cet écran.\n• Parcours : ton arbre, la validation de tes vidéos et les outils.\n• Théorie : les textes et les QCM de tes niveaux. Un point rose veut dire qu'un QCM t'attend.\n• Bilan : ta progression, ton journal et tes séances.\nCertains contenus apparaissent au fil de ta progression, avec la mention « Nouveau ».",
    },
    {
      titre: 'Par où commencer ?',
      texte: (branchesOuvertes
        ? "1. Choisis ta priorité du jour et ouvre ta séance.\n2. Réussis le QCM de chaque nouveau niveau.\n3. Quand tu atteins l'objectif d'un exercice, envoie ta vidéo."
        : "1. Travaille tes 3 routines fondamentales.\n2. Lis la théorie du premier niveau de l'Armure Organique et réussis son QCM.\n3. Lance ta séance du jour et note ce que tu fais.\n4. Quand tu atteins l'objectif d'un exercice, envoie ta vidéo.")
        + "\nPas besoin de tout faire d'un coup : reviens souvent.",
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
      el.style.outline = '2px solid #B9A8FF';
      el.style.outlineOffset = '4px';
      el.style.boxShadow = '0 0 0 9999px rgba(0,0,0,0.45), 0 0 24px rgba(139,92,246,0.55)';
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
      <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 520, ...CADRE_VERRE_OPAQUE, border: '1px solid rgba(220,215,255,0.22)', borderRadius: 16, padding: '14px 16px', maxHeight: etape.cible ? '46vh' : '72vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#B9A8FF', fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase' }}>Guide · {i + 1} / {ETAPES.length}</span>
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
