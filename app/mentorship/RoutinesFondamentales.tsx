'use client';
// Les trois routines fondamentales (Sylvain, 09/12/2026) : à travailler
// isolées et à maîtriser avant d'attaquer l'Armure, puis à piocher pour
// adapter l'échauffement. Fortement recommandées, jamais bloquantes.
import { useState } from 'react';
import { Play, Repeat } from 'lucide-react';
import { COULEURS } from '@/lib/theme';
import { Voyants, useFormats, estReussi } from './Formats';
import { ROUTINES_FONDAMENTALES, idRoutine } from '@/lib/mentorship-seance';

export const COULEUR_ROUTINES = '#FFC24B';

// Les trois routines sont-elles au moins orange ?
export function useRoutinesPretes(): boolean {
  const { etats, renseignes } = useFormats();
  return ROUTINES_FONDAMENTALES.every((r) => renseignes.has(idRoutine(r.id)) && estReussi(etats.get(idRoutine(r.id))));
}

export function RoutinesFondamentales({ onOuvrirVideo }: { onOuvrirVideo: (url: string, titre: string) => void }) {
  const pretes = useRoutinesPretes();
  const deplie = true; // c'est l'espace de l'accueil qui se replie
  const [info, setInfo] = useState<{ id: string; texte: string } | null>(null);
  return (
    <div>
      <p style={{ margin: 0, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.5 }}>
          {pretes
            ? 'Tes routines sont prêtes : pioches-y pour adapter ton échauffement au travail du jour.'
            : "À travailler isolées et à maîtriser avant d'attaquer l'Armure : 3 à 5 fois par semaine, c'est le top. Compte plusieurs heures de pratique ; vise le voyant orange, au mieux le vert."}
      </p>
      {deplie && ROUTINES_FONDAMENTALES.map((r) => (
        <div key={r.id} style={{ padding: '10px 0', borderTop: `1px solid ${COULEURS.bordure}`, marginTop: 8 }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: COULEURS.texte }}>{r.nom}</p>
          <p style={{ margin: '2px 0 8px', fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.45 }}>{r.role}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {r.videos.map((v) => (
              <button key={v.videoUrl} type="button" onClick={() => onOuvrirVideo(v.videoUrl, v.nom)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '6px 14px 6px 10px', borderRadius: 999, border: `1px solid ${COULEUR_ROUTINES}`, background: 'transparent', color: COULEURS.texte, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                <Play size={14} color={COULEUR_ROUTINES} fill={COULEUR_ROUTINES} /> {r.videos.length > 1 ? v.nom.replace(r.nom, 'Partie').trim() : 'Vidéo'}
              </button>
            ))}
            <span style={{ marginLeft: 'auto' }}>
              <Voyants moduleId={idRoutine(r.id)} taille={18} onMessage={(t) => setInfo({ id: r.id, texte: t })} />
            </span>
          </div>
          {info?.id === r.id && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{info.texte}</p>}
        </div>
      ))}
    </div>
  );
}

// Échauffement : les routines à piocher, rangées routine par routine (une
// ligne chacune, ses parties en boutons). Aucune n'est conseillée : c'est
// l'élève qui choisit (Sylvain, 09-10/12/2026).
export function RoutinesAPiocher({ onOuvrirVideo }: { onOuvrirVideo: (url: string, titre: string) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {ROUTINES_FONDAMENTALES.map((r, k) => (
        <div key={r.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 0', borderTop: k === 0 ? 'none' : `1px solid ${COULEURS.bordure}` }}>
          <span aria-hidden style={{ flexShrink: 0, width: 30, height: 30, borderRadius: '50%', border: `1.5px solid ${COULEUR_ROUTINES}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
            <Repeat size={14} color={COULEUR_ROUTINES} />
          </span>
          <div style={{ minWidth: 0, flexGrow: 1 }}>
            <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600, color: COULEURS.texte }}>{r.nom.replace(/^Routine /, '').replace(/^./, (c) => c.toUpperCase())}</span>
            <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible, lineHeight: 1.4 }}>{r.role}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {r.videos.map((v, n) => (
                <button key={v.videoUrl} type="button" onClick={() => onOuvrirVideo(v.videoUrl, v.nom)} aria-label={`Vidéo : ${v.nom}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 34, padding: '4px 12px 4px 9px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                    border: `1px solid ${COULEUR_ROUTINES}66`, background: 'transparent', color: COULEURS.texte }}>
                  <Play size={12} color={COULEUR_ROUTINES} fill={COULEUR_ROUTINES} /> {r.videos.length > 1 ? `Partie ${n + 1}` : 'Vidéo'}
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}


