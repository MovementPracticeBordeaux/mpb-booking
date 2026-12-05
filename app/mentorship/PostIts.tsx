'use client';

// « À faire maintenant » : les messages du moment (QCM, réponse de Sylvain,
// mot du coach, phrase du jour, révision…) en cartes à ouvrir, classées par
// importance, trois au maximum à la fois, pour laisser la place centrale à la
// séance du jour.
//  - non lu : un point ; le plus important non lu pulse doucement (un seul) ;
//  - lu : reste à sa place ; « terminé » (ex. révision faite) : grisé.
// Les identifiants changent avec le contenu ou le jour : un nouveau message
// redevient « non lu ». Lus mémorisés sur l'appareil.

import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { COULEURS, POLICE_DISPLAY } from '@/lib/theme';

export type PostIt = {
  id: string;
  titre: string;
  icone: ReactNode;
  couleur: string;
  importance: number;
  termine?: boolean;
  resume?: string; // une ligne d'aperçu sur la carte
  contenu: ReactNode;
};

const MAX_VISIBLES = 3;

const CLE = 'mentorat-postits-lus';

export default function PostIts({ items }: { items: PostIt[] }) {
  const [lus, setLus] = useState<Set<string> | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [toutVoir, setToutVoir] = useState(false);

  useEffect(() => {
    try { setLus(new Set(JSON.parse(localStorage.getItem(CLE) ?? '[]') as string[])); } catch { setLus(new Set()); }
  }, []);

  function ouvrir(id: string) {
    setOuvert((o) => (o === id ? null : id));
    setLus((prev) => {
      const n = new Set(prev ?? []);
      n.add(id);
      try { localStorage.setItem(CLE, JSON.stringify([...n].slice(-200))); } catch { /* stockage indisponible */ }
      return n;
    });
  }

  if (items.length === 0) return null;
  const tries = [...items].sort((a, b) => Number(!!a.termine) - Number(!!b.termine) || b.importance - a.importance);
  const nonLu = (p: PostIt) => lus !== null && !lus.has(p.id) && !p.termine;
  const aPulser = tries.find(nonLu)?.id ?? null;
  const itemOuvert = tries.find((p) => p.id === ouvert) ?? null;
  // Trois cartes au maximum à la fois ; les autres derrière « Tout voir ».
  const visibles = toutVoir ? tries : tries.slice(0, MAX_VISIBLES);
  const caches = tries.length - visibles.length;

  return (
    <div>
      <style>{`@keyframes mpbPostIt { 0%, 100% { box-shadow: 0 0 0 transparent; } 50% { box-shadow: 0 0 14px var(--c); } }
        .mpb-postit-pulse { animation: mpbPostIt 1.8s ease-in-out infinite; }
        .mpb-afaire { scrollbar-width: none; } .mpb-afaire::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) { .mpb-postit-pulse { animation: none; } }`}</style>
      {/* Les cartes défilent sur le côté au doigt (téléphone), sans défilement automatique. */}
      <div className="mpb-afaire" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', padding: '4px 2px 8px', WebkitOverflowScrolling: 'touch' }}>
        {visibles.map((p) => {
          const estOuvert = p.id === ouvert;
          return (
            <button key={p.id} type="button" onClick={() => ouvrir(p.id)} aria-expanded={estOuvert}
              className={p.id === aPulser && !estOuvert ? 'mpb-postit-pulse' : undefined}
              style={{
                ['--c' as string]: `${p.couleur}88`,
                position: 'relative', flex: '1 0 150px', maxWidth: 260, minHeight: 92, padding: '12px 12px 10px', scrollSnapAlign: 'start',
                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, textAlign: 'left',
                background: p.termine ? 'rgba(255,255,255,0.02)' : `linear-gradient(160deg, ${p.couleur}1f, rgba(12,32,64,0.55))`,
                border: `1px solid ${p.termine ? COULEURS.bordure : estOuvert ? p.couleur : `${p.couleur}66`}`,
                borderRadius: 14, cursor: 'pointer', fontFamily: 'inherit',
                opacity: p.termine ? 0.45 : 1, color: COULEURS.texte,
              } as React.CSSProperties}>
              {nonLu(p) && <span aria-label="Non lu" style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 999, background: p.couleur }} />}
              <span style={{ lineHeight: 0, color: p.termine ? COULEURS.texteFaible : p.couleur }}>{p.icone}</span>
              <span>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, lineHeight: 1.25, color: p.termine ? COULEURS.texteFaible : COULEURS.texte }}>{p.titre}</span>
                {p.resume && <span style={{ display: '-webkit-box', fontSize: 12, lineHeight: 1.35, color: COULEURS.texteAtt, marginTop: 3, overflow: 'hidden', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } as React.CSSProperties}>{p.resume}</span>}
              </span>
            </button>
          );
        })}
        {caches > 0 && (
          <button type="button" onClick={() => setToutVoir(true)}
            style={{ flex: '0 0 92px', minHeight: 92, borderRadius: 14, border: `1px dashed ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit', scrollSnapAlign: 'start' }}>
            Tout voir<br /><strong style={{ color: COULEURS.texte, fontSize: 15 }}>+{caches}</strong>
          </button>
        )}
      </div>
      {itemOuvert && (
        <div style={{ position: 'relative', marginTop: 4, background: `${itemOuvert.couleur}12`, border: `1px solid ${itemOuvert.couleur}66`, borderRadius: 14, padding: '14px 40px 14px 16px' }}>
          <button type="button" onClick={() => setOuvert(null)} aria-label="Fermer" style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', padding: 4, lineHeight: 0 }}><X size={18} /></button>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 8px', color: itemOuvert.couleur }}>{itemOuvert.titre}</p>
          {itemOuvert.contenu}
        </div>
      )}
    </div>
  );
}
