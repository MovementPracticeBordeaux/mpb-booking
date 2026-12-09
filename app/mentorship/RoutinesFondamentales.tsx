'use client';
// Les trois routines fondamentales (Sylvain, 09/12/2026) : à travailler
// isolées et à maîtriser avant d'attaquer l'Armure, puis à piocher pour
// adapter l'échauffement. Fortement recommandées, jamais bloquantes.
import { useState } from 'react';
import { Play, ChevronDown } from 'lucide-react';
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
  const [ouvert, setOuvert] = useState<boolean | null>(null);
  const deplie = ouvert ?? !pretes; // dépliée tant qu'elles ne sont pas prêtes
  const [info, setInfo] = useState<{ id: string; texte: string } | null>(null);
  return (
    <div>
      <button type="button" aria-expanded={deplie} onClick={() => setOuvert(!deplie)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
        <span style={{ flexGrow: 1, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.5 }}>
          {pretes
            ? 'Tes routines sont prêtes : pioches-y pour adapter ton échauffement au travail du jour.'
            : "À travailler isolées et à maîtriser avant d'attaquer l'Armure : 3 à 5 fois par semaine, c'est le top. Compte plusieurs heures de pratique ; vise le voyant orange, au mieux le vert."}
        </span>
        <ChevronDown size={18} color={COULEURS.texteAtt} style={{ flexShrink: 0, transform: deplie ? 'rotate(180deg)' : 'none' }} />
      </button>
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

// Échauffement : les routines à piocher, celles qui collent au travail du jour en avant.
export function RoutinesAPiocher({ conseillees, onOuvrirVideo }: { conseillees: Set<string>; onOuvrirVideo: (url: string, titre: string) => void }) {
  const tri = [...ROUTINES_FONDAMENTALES].sort((a, b) => Number(conseillees.has(b.id)) - Number(conseillees.has(a.id)));
  return (
    <div style={{ margin: '6px 0 2px' }}>
      <p style={{ margin: '0 0 6px', fontSize: 12.5, color: COULEURS.texteAtt }}>Puis pioche dans tes routines selon le travail du jour :</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {tri.flatMap((r) => r.videos.map((v) => (
          <button key={v.videoUrl} type="button" onClick={() => onOuvrirVideo(v.videoUrl, v.nom)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '6px 12px 6px 9px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
              border: `1px solid ${conseillees.has(r.id) ? COULEUR_ROUTINES : COULEURS.bordure}`, background: conseillees.has(r.id) ? `${COULEUR_ROUTINES}1f` : 'transparent', color: conseillees.has(r.id) ? COULEURS.texte : COULEURS.texteAtt }}>
            <Play size={13} color={COULEUR_ROUTINES} fill={conseillees.has(r.id) ? COULEUR_ROUTINES : 'none'} /> {v.nom}{conseillees.has(r.id) ? ' · conseillée' : ''}
          </button>
        )))}
      </div>
    </div>
  );
}


