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

// Cadre « néon » des sections : bordure plus épaisse et lumineuse.
function adoucir(hex: string, part = 0.35): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const gris = [0x9a, 0xa3, 0xb5];
  const v = [0, 2, 4].map((i, k) => Math.round(parseInt(m[1].slice(i, i + 2), 16) * (1 - part) + gris[k] * part));
  return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function cadreNeon(couleur: string, fin = false): React.CSSProperties {
  // fin : cadres des espaces de l'accueil (plus discrets que ceux de la séance).
  if (fin) {
    // Accueil (Sylvain, 10/12/2026, d'après son ébauche) : cadre sobre façon
    // verre — trait fin clair, léger dégradé de surface, ombre douce. Les
    // symboles gardent leur couleur.
    void adoucir;
    return {
      // Trait métallique : dessiné par .mpb-cadre-flux::before (reflets).
      border: '1px solid rgba(255,255,255,0.03)',
      background: 'linear-gradient(135deg, rgba(255,255,255,0.07), rgba(255,255,255,0) 38%), linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015))',
      boxShadow: '0 10px 28px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.06)',
    };
  }
  return { border: `2px solid ${couleur}cc`, boxShadow: `0 0 10px ${couleur}70, 0 0 22px ${couleur}30, inset 0 0 10px ${couleur}26` };
}

export const CLASSE_FLUX = 'mpb-cadre-flux';

// Clignotement d'un espace à voir (jamais ouvert, ou du nouveau dedans) et
// dégradé mouvant des cadres de l'accueil.
export const STYLE_CLIGNOTE = `
  .mpb-cadre-flux { position: relative; }
  .mpb-cadre-flux::before { content: ''; position: absolute; inset: -1px; border-radius: inherit; padding: 1px; pointer-events: none;
    background: linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.10) 18%, rgba(196,186,255,0.30) 42%, rgba(255,255,255,0.06) 62%, rgba(255,255,255,0.08) 80%, rgba(220,215,255,0.38) 100%);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }
  @keyframes mpbCadreFlux { 0%, 100% { background-position: 0 0, 0% 50%; } 50% { background-position: 0 0, 100% 50%; } }
  .mpb-cadre-flux.mpb-espace-a-voir { animation: mpbEspaceClignote 1.8s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .mpb-cadre-flux, .mpb-cadre-flux.mpb-espace-a-voir { animation: none; } }
  @keyframes mpbEspaceClignote { 0%, 100% { filter: brightness(1); } 50% { filter: brightness(1.35) drop-shadow(0 0 10px var(--neon)); } }
  .mpb-espace-a-voir { animation: mpbEspaceClignote 1.6s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .mpb-espace-a-voir { animation: none; } }
`;

// État d'un espace sur l'appareil : ouvert ou non, et ce qu'on a déjà vu.
// « signature » résume son contenu : si elle change, il y a du nouveau.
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
