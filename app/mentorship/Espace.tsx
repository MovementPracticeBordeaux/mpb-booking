'use client';

// Les espaces de l'accueil (Feuille de route, Entraînement, Progression, Messages) :
// chacun a son symbole dans une pastille ronde lumineuse, comme les niveaux
// de l'arbre, pour qu'on le repère d'un coup d'œil.

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { COULEURS, POLICE_DISPLAY } from '@/lib/theme';
import { CADRE_VERRE, CLASSE_VERRE, STYLE_CHARTE } from './charte';

export const COULEUR_ESPACE = {
  feuille: '#00FF91',
  entrainement: '#FF00BE',
  progression: '#029FD6',
  messages: '#C9A7FF',
} as const;

export function EnTeteEspace({ icone, couleur, titre, badge, sansMarge }: { icone: ReactNode; couleur: string; titre: string; badge?: ReactNode; sansMarge?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: sansMarge ? 0 : 12 }}>
      <span aria-hidden style={{ flexShrink: 0, width: 42, height: 42, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: `2px solid ${couleur}`, background: `${couleur}22`, color: couleur, boxShadow: `0 0 14px ${couleur}66` }}>
        {icone}
      </span>
      <h2 style={{ margin: 0, minWidth: 0, overflowWrap: 'anywhere', fontFamily: POLICE_DISPLAY, fontSize: 'clamp(20px, 5.4vw, 24px)', letterSpacing: 0.6, textTransform: 'uppercase', color: COULEURS.texte, lineHeight: 1.1 }}>{titre}</h2>
      {badge && <span style={{ marginLeft: 'auto', flexShrink: 0 }}>{badge}</span>}
    </div>
  );
}

// Cadres : charte du Mentorat (verre au trait métallique), partout pareil.
export function cadreNeon(_couleur?: string, _fin?: boolean): React.CSSProperties {
  return CADRE_VERRE;
}
export const CLASSE_FLUX = CLASSE_VERRE;
export const STYLE_CLIGNOTE = STYLE_CHARTE;

// État d'un espace sur l'appareil : ouvert ou non, et ce qu'on a déjà vu.
// « signature » résume son contenu : si elle change, il y a du nouveau.
// Ouvre un espace de l'accueil et amène la page en face de lui (sous la barre du haut).
export function ouvrirEspace(guide: string) {
  window.dispatchEvent(new CustomEvent('mpb-ouvrir-espace', { detail: `mentorat-espace-${guide}` }));
  window.setTimeout(() => {
    const el = document.querySelector(`section[data-guide="${guide}"]`);
    if (!el) return;
    const haut = el.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: Math.max(0, haut), behavior: 'smooth' });
  }, 80);
}

export function useEspace(cle: string, signature = '') {
  const [ouvert, setOuvert] = useState(false);
  const [vu, setVu] = useState<string | null>(null);
  useEffect(() => {
    try {
      setOuvert(localStorage.getItem(`${cle}-ouvert`) === '1');
      // Première visite : ce qui est là sert de point de départ, sans clignoter.
      const v = localStorage.getItem(`${cle}-vu`);
      if (v === null) { localStorage.setItem(`${cle}-vu`, signature); setVu(signature); } else setVu(v);
    } catch { /* stockage indisponible */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  // Ouvert : ce qu'il contient est vu.
  useEffect(() => {
    if (!ouvert) return;
    try { localStorage.setItem(`${cle}-vu`, signature); } catch { /* idem */ }
    setVu(signature);
  }, [ouvert, signature, cle]);
  const basculer = () => setOuvert((o) => { try { localStorage.setItem(`${cle}-ouvert`, o ? '0' : '1'); } catch { /* idem */ } return !o; });
  // Ouverture demandée d'ailleurs (feuille de route) : ouvrirEspace(cle).
  useEffect(() => {
    const surDemande = (ev: Event) => {
      if ((ev as CustomEvent<string>).detail !== cle) return;
      setOuvert(true);
      try { localStorage.setItem(`${cle}-ouvert`, '1'); } catch { /* idem */ }
    };
    window.addEventListener('mpb-ouvrir-espace', surDemande);
    return () => window.removeEventListener('mpb-ouvrir-espace', surDemande);
  }, [cle]);
  // Clignote seulement s'il y a du nouveau depuis la dernière ouverture
  // (Sylvain, 10/12/2026) ; une signature vide = rien à signaler.
  const aVoir = !ouvert && vu !== null && signature !== '' && vu !== signature;
  return { ouvert, basculer, aVoir };
}

// Un espace de l'accueil : fermé d'office, il clignote tant qu'il n'a jamais
// été ouvert ou qu'il y a du nouveau dedans (Sylvain, 09/12/2026).
export function Espace({ icone, couleur, titre, badge, children, guide, signature }: { icone: ReactNode; couleur: string; titre: string; badge?: ReactNode; children: ReactNode; guide?: string; signature?: string }) {
  const { ouvert, basculer, aVoir } = useEspace(`mentorat-espace-${guide ?? titre}`, signature);
  return (
    <section data-guide={guide} className={aVoir ? `${CLASSE_FLUX} mpb-espace-a-voir` : CLASSE_FLUX}
      style={{ ['--neon' as string]: '#8B5CF6', borderRadius: 16, padding: '14px 14px 16px', ...cadreNeon(couleur, true) }}>
      <style dangerouslySetInnerHTML={{ __html: STYLE_CLIGNOTE }} />
      <button type="button" aria-expanded={ouvert} onClick={basculer} aria-label={`${titre} : ${ouvert ? 'replier' : 'déplier'}${aVoir ? ' (à voir)' : ''}`}
        style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: 'inherit' }}>
        <EnTeteEspace icone={icone} couleur={couleur} titre={titre} badge={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{badge}<ChevronDown size={20} color={COULEURS.texteAtt} style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} /></span>} sansMarge={!ouvert} />
      </button>
      {ouvert && children}
    </section>
  );
}

export function Pastille({ couleur, children }: { couleur: string; children: ReactNode }) {
  return <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: `${couleur}26`, color: couleur, whiteSpace: 'nowrap' }}>{children}</span>;
}
