'use client';

// Espace « Messages » de l'accueil : les messages du moment (QCM, réponse de
// Sylvain, mot du coach, phrase du jour, révision…) en liste, classés par
// importance, trois visibles au maximum. Une ligne s'ouvre sur place.
//  - non lu : un point de couleur ; « terminé » (ex. révision faite) : grisé.
// Les identifiants changent avec le contenu ou le jour : un nouveau message
// redevient « non lu ». Lus mémorisés sur l'appareil.

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { COULEURS } from '@/lib/theme';

export type PostIt = {
  id: string;
  titre: string;
  icone: ReactNode;
  couleur: string;
  importance: number;
  termine?: boolean;
  resume?: string; // une ligne d'aperçu
  contenu: ReactNode;
};

const MAX_VISIBLES = 3;

const CLE = 'mentorat-postits-lus';

export default function PostIts({ items, entete }: { items: PostIt[]; entete?: (nonLus: number) => ReactNode }) {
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
  const nbNonLus = tries.filter(nonLu).length;
  const visibles = toutVoir ? tries : tries.slice(0, MAX_VISIBLES);
  const caches = tries.length - visibles.length;

  return (
    <div>
      {entete?.(nbNonLus)}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {visibles.map((p, i) => {
          const estOuvert = p.id === ouvert;
          return (
            <div key={p.id} style={{ borderTop: i === 0 ? 'none' : `1px solid ${COULEURS.bordure}`, opacity: p.termine ? 0.5 : 1 }}>
              <button type="button" onClick={() => ouvrir(p.id)} aria-expanded={estOuvert}
                style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 52, padding: '9px 2px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: COULEURS.texte }}>
                <span style={{ position: 'relative', flexShrink: 0, lineHeight: 0, color: p.termine ? COULEURS.texteFaible : p.couleur }}>
                  {p.icone}
                  {nonLu(p) && <span aria-label="Non lu" style={{ position: 'absolute', top: -3, right: -4, width: 8, height: 8, borderRadius: 999, background: p.couleur, boxShadow: `0 0 6px ${p.couleur}` }} />}
                </span>
                <span style={{ flexGrow: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: nonLu(p) ? 700 : 600, lineHeight: 1.3 }}>{p.titre}</span>
                  {p.resume && !estOuvert && <span style={{ display: 'block', fontSize: 12.5, color: COULEURS.texteAtt, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.resume}</span>}
                </span>
                {estOuvert ? <ChevronDown size={18} color={COULEURS.texteFaible} style={{ flexShrink: 0 }} /> : <ChevronRight size={18} color={COULEURS.texteFaible} style={{ flexShrink: 0 }} />}
              </button>
              {estOuvert && <div style={{ padding: '0 2px 12px 34px' }}>{p.contenu}</div>}
            </div>
          );
        })}
      </div>
      {caches > 0 && (
        <button type="button" onClick={() => setToutVoir(true)}
          style={{ marginTop: 4, background: 'none', border: 'none', padding: '8px 2px', color: COULEURS.texteAtt, fontSize: 13, textDecoration: 'underline', textUnderlineOffset: 2, cursor: 'pointer', fontFamily: 'inherit' }}>
          Voir {caches === 1 ? "l'autre message" : `les ${caches} autres messages`}
        </button>
      )}
    </div>
  );
}
