'use client';

// Les espaces de l'accueil (Feuille de route, Entraînement, Progression, Messages) :
// chacun a son symbole dans une pastille ronde lumineuse, comme les niveaux
// de l'arbre, pour qu'on le repère d'un coup d'œil.

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { COULEURS, POLICE_DISPLAY } from '@/lib/theme';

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

// Un espace de l'accueil : enroulable et déroulable en touchant son en-tête ;
// le choix est gardé sur l'appareil.
export function Espace({ icone, couleur, titre, badge, children, guide, ouvertParDefaut = true }: { icone: ReactNode; couleur: string; titre: string; badge?: ReactNode; children: ReactNode; guide?: string; ouvertParDefaut?: boolean }) {
  const cle = `mentorat-espace-${guide ?? titre}`;
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  useEffect(() => {
    try { const v = localStorage.getItem(cle); if (v === '1' || v === '0') setOuvert(v === '1'); else setOuvert(ouvertParDefaut); } catch { /* stockage indisponible */ }
  }, [cle, ouvertParDefaut]);
  const basculer = () => setOuvert((o) => { try { localStorage.setItem(cle, o ? '0' : '1'); } catch { /* idem */ } return !o; });
  return (
    <section data-guide={guide} style={{ background: 'rgba(12,32,64,0.55)', border: `1px solid ${couleur}40`, borderRadius: 16, padding: '14px 14px 16px' }}>
      <button type="button" aria-expanded={ouvert} onClick={basculer} aria-label={`${titre} : ${ouvert ? 'replier' : 'déplier'}`}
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
