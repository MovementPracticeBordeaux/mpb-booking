'use client';

// « Post-it » du tableau de bord (petites cartes droites, dans le style du site) : les messages secondaires (mot du coach, phrase
// du jour, idée à retenir, révision, quête…) prennent la forme de petits
// post-it à ouvrir, pour laisser la place centrale à la séance du jour.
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
  contenu: ReactNode;
};

const CLE = 'mentorat-postits-lus';

export default function PostIts({ items }: { items: PostIt[] }) {
  const [lus, setLus] = useState<Set<string> | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);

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

  return (
    <div>
      <style>{`@keyframes mpbPostIt { 0%, 100% { box-shadow: 0 0 0 transparent; } 50% { box-shadow: 0 0 14px var(--c); } }
        .mpb-postit-pulse { animation: mpbPostIt 1.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .mpb-postit-pulse { animation: none; } }`}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '8px 4px 10px', justifyContent: 'center' }}>
        {tries.map((p) => {
          const estOuvert = p.id === ouvert;
          return (
            <button key={p.id} type="button" onClick={() => ouvrir(p.id)} aria-expanded={estOuvert}
              className={p.id === aPulser && !estOuvert ? 'mpb-postit-pulse' : undefined}
              style={{
                ['--c' as string]: `${p.couleur}88`,
                position: 'relative', flex: '1 1 68px', maxWidth: 92, minWidth: 0, minHeight: 78, padding: '10px 8px 8px',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
                // Même langage que les cartes du site : fond sombre, liseré néon de la couleur du message.
                background: p.termine ? 'rgba(255,255,255,0.02)' : `linear-gradient(180deg, ${p.couleur}14, rgba(12,32,64,0.35))`,
                border: `1px solid ${p.termine ? COULEURS.bordure : estOuvert ? p.couleur : `${p.couleur}55`}`,
                borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
                opacity: p.termine ? 0.45 : 1, color: COULEURS.texte,
              } as React.CSSProperties}>
              {nonLu(p) && <span aria-label="Non lu" style={{ position: 'absolute', top: 5, right: 6, width: 8, height: 8, borderRadius: 999, background: p.couleur }} />}
              <span style={{ lineHeight: 0, color: p.termine ? COULEURS.texteFaible : p.couleur }}>{p.icone}</span>
              <span style={{ fontSize: 11.5, lineHeight: 1.2, textAlign: 'center', color: p.termine ? COULEURS.texteFaible : COULEURS.texteAtt }}>{p.titre}</span>
            </button>
          );
        })}
      </div>
      {itemOuvert && (
        <div style={{ position: 'relative', marginTop: 4, background: `${itemOuvert.couleur}12`, border: `1px solid ${itemOuvert.couleur}66`, borderRadius: 12, padding: '14px 40px 14px 16px' }}>
          <button type="button" onClick={() => setOuvert(null)} aria-label="Fermer" style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', padding: 4, lineHeight: 0 }}><X size={16} /></button>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, letterSpacing: 0.3, margin: '0 0 8px', color: itemOuvert.couleur }}>{itemOuvert.titre}</p>
          {itemOuvert.contenu}
        </div>
      )}
    </div>
  );
}
