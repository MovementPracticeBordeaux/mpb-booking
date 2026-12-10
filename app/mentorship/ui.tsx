'use client';

// Petits éléments d'interface partagés par les interactions de l'élève dans la
// séance (format, ressenti, chrono 40/90, blocage, test des maximums), pour
// une présentation homogène avec la charte du Mentorat : cadres nuit sobres
// (surface #12131b, trait argenté translucide — Sylvain, 10/12/2026), magenta #FF00BE, cyan #029FD6, vert #00FF91,
// dégradé du site pour l'action principale, icônes lucide.

import type { CSSProperties, ReactNode } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { COULEURS, GRADIENT } from '@/lib/theme';

export const CHARTE = {
  bleuNuit: '#12131b',
  bleuInterface: 'rgba(220,215,255,0.16)',
  magenta: '#FF00BE',
  cyan: '#029FD6',
  vert: '#00FF91',
  orange: '#ff9f43',
  rouge: '#ff6b6b',
};

// Cadre d'une interaction, à l'intérieur de la carte d'un exercice.
export function Panneau({ children, accent, style }: { children: ReactNode; accent?: string; style?: CSSProperties }) {
  return (
    <div style={{ marginTop: 12, background: CHARTE.bleuNuit, border: `1px solid ${accent ?? CHARTE.bleuInterface}`, borderRadius: 12, padding: '12px 14px', ...style }}>
      {children}
    </div>
  );
}

// Petit titre en capitales, avec une icône.
export function Etiquette({ icone, couleur, children, droite }: { icone?: ReactNode; couleur: string; children: ReactNode; droite?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginBottom: 8, minHeight: 20 }}>
      {icone && <span style={{ display: 'inline-flex', color: couleur }}>{icone}</span>}
      <span style={{ fontSize: 11, color: couleur, letterSpacing: 0.9, fontWeight: 700, textTransform: 'uppercase' }}>{children}</span>
      {droite && <span style={{ marginLeft: 'auto' }}>{droite}</span>}
    </div>
  );
}

export const texteCorps: CSSProperties = { fontSize: 13, color: COULEURS.texte, lineHeight: 1.5, margin: '0 0 8px' };
export const texteDiscret: CSSProperties = { fontSize: 12, color: COULEURS.texteAtt, lineHeight: 1.5, margin: '0 0 8px' };

const base: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 600,
  padding: '9px 16px', minHeight: 38, borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none', whiteSpace: 'nowrap',
};

export function BoutonPrincipal({ children, onClick, disabled, href, type = 'button' }: { children: ReactNode; onClick?: () => void; disabled?: boolean; href?: string; type?: 'button' | 'submit' }) {
  const style: CSSProperties = { ...base, border: 'none', background: disabled ? COULEURS.surfaceForte : GRADIENT, color: disabled ? COULEURS.texteFaible : 'white', cursor: disabled ? 'default' : 'pointer' };
  if (href) return <a href={href} style={style}>{children}</a>;
  return <button type={type} onClick={onClick} disabled={disabled} style={style}>{children}</button>;
}

export function BoutonSecondaire({ children, onClick, couleur, href }: { children: ReactNode; onClick?: () => void; couleur?: string; href?: string }) {
  const style: CSSProperties = { ...base, border: `1px solid ${couleur ?? COULEURS.bordure}`, background: 'transparent', color: couleur ? COULEURS.texte : COULEURS.texteAtt };
  if (href) return <a href={href} style={style}>{children}</a>;
  return <button type="button" onClick={onClick} style={style}>{children}</button>;
}

export function LienDiscret({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ fontSize: 12, color: COULEURS.texteFaible, background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit' }}>
      {children}
    </button>
  );
}

// Choix parmi quelques options (une seule active).
export function Puces<T extends string>({ options, valeur, onChange, couleur }: { options: { cle: T; label: string }[]; valeur: T | null; onChange: (v: T) => void; couleur: string }) {
  return (
    <div role="group" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
      {options.map((o) => {
        const actif = valeur === o.cle;
        return (
          <button key={o.cle} type="button" aria-pressed={actif} onClick={() => onChange(o.cle)}
            style={{ fontSize: 12.5, padding: '7px 13px', minHeight: 34, borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit',
              border: `1px solid ${actif ? couleur : COULEURS.bordure}`, background: actif ? `${couleur}26` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt, fontWeight: actif ? 600 : 400 }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Réglage d'un nombre : retirer, ajouter, réinitialiser.
export function Compteur({ valeur, onChange, min = 1, max = 999, initial, unite, couleur, pas = 1, affichage }: {
  valeur: number; onChange: (v: number) => void; min?: number; max?: number; initial: number; unite: string; couleur: string;
  pas?: number; affichage?: (v: number) => string; // affichage : remplace « valeur + unité »
}) {
  const rond: CSSProperties = { width: 34, height: 34, borderRadius: '50%', border: `1px solid ${couleur}`, background: 'transparent', color: COULEURS.texte, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <button type="button" aria-label={`Retirer une ${unite}`} onClick={() => onChange(Math.max(min, valeur - pas))} disabled={valeur <= min} style={{ ...rond, opacity: valeur <= min ? 0.35 : 1 }}><Minus size={15} /></button>
      <span style={{ minWidth: 54, textAlign: 'center', fontSize: 15, color: COULEURS.texte, fontWeight: 700 }}>{affichage ? affichage(valeur) : <>{valeur} <span style={{ fontSize: 12, fontWeight: 400, color: COULEURS.texteAtt }}>{unite}{valeur > 1 && !unite.endsWith('.') ? 's' : ''}</span></>}</span>
      <button type="button" aria-label={`Ajouter une ${unite}`} onClick={() => onChange(Math.min(max, valeur + pas))} disabled={valeur >= max} style={{ ...rond, opacity: valeur >= max ? 0.35 : 1 }}><Plus size={15} /></button>
      {valeur !== initial && (
        <button type="button" onClick={() => onChange(initial)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: COULEURS.texteAtt, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
          <RotateCcw size={13} /> Réinitialiser
        </button>
      )}
    </div>
  );
}

// Grand affichage de minuteur.
export function Cadran({ titre, temps, couleur, sousTitre }: { titre: string; temps: string; couleur: string; sousTitre?: ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '4px 0 8px' }}>
      <p style={{ margin: 0, fontSize: 11, color: couleur, letterSpacing: 0.9, textTransform: 'uppercase', fontWeight: 700 }}>{titre}</p>
      <p style={{ margin: '2px 0', fontSize: 'clamp(38px, 12vw, 52px)', fontWeight: 700, color: COULEURS.texte, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>{temps}</p>
      {sousTitre && <div style={{ fontSize: 12.5, color: COULEURS.texteAtt }}>{sousTitre}</div>}
    </div>
  );
}

export function RangeeBoutons({ children, centre }: { children: ReactNode; centre?: boolean }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, justifyContent: centre ? 'center' : 'flex-start' }}>{children}</div>;
}
