'use client';

// « Ma séance du jour » : une séance composée automatiquement à partir des
// objectifs en cours de l'élève (choisis par ArbreCompetences). Pour chaque
// exercice : consigne, objectif de réalisation, vidéo de référence, outils,
// et le suivi chiffré pour noter ce qui a été fait. À la fin, un clic
// consigne la séance dans le journal d'entraînement.
// Méthode de Sylvain : durée fixe (60 min recommandées, réglable) ; l'essentiel (priorité n° 1)
// d'abord : s'il est fait, la séance est réussie, le reste est du bonus.

import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { phraseDuJour } from '@/lib/mentorship-phrases';
import { XP_PAR_SEANCE, SEANCES_RECOMPENSEES_PAR_SEMAINE } from '@/lib/mentorship-engagement';
import { BoutonCoeur } from './Coeurs';
import { COULEURS, GRADIENT, POLICE_DISPLAY } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import type { ExerciceMentorship } from '@/lib/mentorship-modules';
import { BoutonBlocage } from './Blocages';
import { FormatExercice, SeanceTestMax } from './Formats';

// Outils de l'exercice repliés derrière un seul bouton : la carte reste
// lisible, l'élève les ouvre quand il en a besoin.
function OutilsExercice({ outils, couleur, onOuvrirVideo }: { outils: { nom: string; videoUrl: string }[]; couleur: string; onOuvrirVideo: (url: string, titre: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  if (outils.length === 0) return null;
  return (
    <>
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}
        style={{ fontSize: 12, color: COULEURS.texteAtt, background: 'transparent', border: `1px dashed ${COULEURS.bordure}`, borderRadius: 999, padding: '6px 12px', minHeight: 32, cursor: 'pointer', fontFamily: 'inherit' }}>
        Outils ({outils.length}) {ouvert ? '▴' : '▾'}
      </button>
      {ouvert && (
        <div style={{ flexBasis: '100%', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {outils.map((o) => (
            <button key={o.nom} type="button" onClick={() => onOuvrirVideo(o.videoUrl, o.nom)}
              style={{ fontSize: 12, color: COULEURS.texte, background: 'transparent', border: `1px solid ${couleur}55`, borderRadius: 999, padding: '6px 12px', minHeight: 32, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
              ▶ {o.nom}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
import SuiviPerf, { usePerfs, formaterPerf, estAujourdhui } from './SuiviPerf';
import { encoderNote } from './noteJournalFormat';

export type ElementSeance = {
  moduleId: string;
  exercice: ExerciceMentorship;
  libelleNiveau: string; // "Force · niveau 2"
  couleur: string;
  brancheJournal: string; // clé de branche pour le journal ('tronc', 'force'...)
  aRetravailler: boolean;
  recuperation?: boolean; // outil de récupération : pas de suivi chiffré
  bloc: string; // « L'essentiel · Force », « Bonus · Figures »…
  essentiel?: boolean; // priorité n° 1 de la séance
};

// Durée de séance : 60 minutes recommandées, réglable par l'élève (son choix
// est mémorisé sur l'appareil). Une fois choisie, c'est une limite : quand
// elle est écoulée, la séance est finie.
export const DUREE_RECOMMANDEE_MIN = 60;
const DUREE_MIN_MIN = 20;
const DUREE_MAX_REGLABLE_MIN = 180;
const PAS_DUREE_MIN = 15;
const CLE_DEBUT = 'mentorat-seance-debut';
const CLE_DUREE = 'mentorat-duree-seance';

export function useDureeSeance(): [number, (m: number) => void] {
  const [duree, setDuree] = useState(DUREE_RECOMMANDEE_MIN);
  useEffect(() => {
    try {
      const m = Number(localStorage.getItem(CLE_DUREE));
      if (Number.isFinite(m) && m >= DUREE_MIN_MIN && m <= DUREE_MAX_REGLABLE_MIN) setDuree(m);
    } catch { /* stockage indisponible : durée recommandée */ }
  }, []);
  function changer(m: number) {
    const v = Math.min(DUREE_MAX_REGLABLE_MIN, Math.max(DUREE_MIN_MIN, m));
    setDuree(v);
    try { localStorage.setItem(CLE_DUREE, String(v)); } catch { /* idem */ }
  }
  return [duree, changer];
}

function formaterDuree(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')}`;
}
const boutonRond: React.CSSProperties = { width: 32, height: 32, borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, fontSize: 18, lineHeight: 1, cursor: 'pointer', fontFamily: 'inherit' };

// Minuteur de séance : démarré par l'élève, mémorisé sur l'appareil pour la
// journée (un rechargement de page ne le remet pas à zéro), plafonné à la durée choisie.
function MinuteurSeance() {
  const [DUREE_MAX_MIN, setDuree] = useDureeSeance();
  const [debut, setDebut] = useState<number | null>(null);
  const [, setTic] = useState(0);
  useEffect(() => {
    try {
      const brut = localStorage.getItem(CLE_DEBUT);
      const t = brut ? Number(brut) : NaN;
      if (Number.isFinite(t) && new Date(t).toDateString() === new Date().toDateString()) setDebut(t);
    } catch { /* stockage indisponible : minuteur non mémorisé */ }
  }, []);
  useEffect(() => {
    if (debut === null) return;
    const id = setInterval(() => setTic((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, [debut]);

  function demarrer() {
    const t = Date.now();
    setDebut(t);
    try { localStorage.setItem(CLE_DEBUT, String(t)); } catch { /* idem */ }
  }
  function reinitialiser() {
    setDebut(null);
    try { localStorage.removeItem(CLE_DEBUT); } catch { /* idem */ }
  }

  const ecoule = debut === null ? 0 : Math.floor((Date.now() - debut) / 60000);
  const fini = ecoule >= DUREE_MAX_MIN;
  const restant = Math.max(0, DUREE_MAX_MIN - ecoule);
  const couleur = fini ? '#00FF91' : restant <= 10 ? '#FFC24B' : '#ff00aa';

  return (
    <div style={{ border: `1px solid ${couleur}55`, borderRadius: 12, padding: '12px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <Timer size={20} color={couleur} style={{ flexShrink: 0 }} />
      {debut === null ? (
        <>
          <span style={{ flexGrow: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 13, color: COULEURS.texteAtt }}>Durée de ta séance, récupération comprise ({DUREE_RECOMMANDEE_MIN} min recommandées) :</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" aria-label="Raccourcir la séance" onClick={() => setDuree(DUREE_MAX_MIN - PAS_DUREE_MIN)} style={boutonRond}>−</button>
              <strong style={{ fontSize: 16, color: COULEURS.texte, minWidth: 64, textAlign: 'center' }}>{formaterDuree(DUREE_MAX_MIN)}</strong>
              <button type="button" aria-label="Allonger la séance" onClick={() => setDuree(DUREE_MAX_MIN + PAS_DUREE_MIN)} style={boutonRond}>+</button>
            </span>
          </span>
          <button type="button" onClick={demarrer} style={{ background: GRADIENT, color: 'white', border: 'none', borderRadius: 999, padding: '8px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>Démarrer</button>
        </>
      ) : fini ? (
        <span style={{ flexGrow: 1, fontSize: 13, color: couleur, fontWeight: 600 }}>{formaterDuree(DUREE_MAX_MIN)} : c'est fini pour aujourd'hui. Ce qui n'est pas fait attendra, sans culpabilité. Pense juste à noter ce que tu as fait.</span>
      ) : (
        <>
          <span style={{ flexGrow: 1, fontSize: 13, color: COULEURS.texte }}>
            <strong style={{ color: couleur, fontSize: 16 }}>{restant} min</strong> restantes sur {formaterDuree(DUREE_MAX_MIN)}
          </span>
          <span style={{ flexBasis: '100%', height: 4, borderRadius: 2, background: COULEURS.bordure, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${Math.min(100, (ecoule / DUREE_MAX_MIN) * 100)}%`, background: couleur }} />
          </span>
        </>
      )}
      {debut !== null && (
        <button type="button" onClick={reinitialiser} style={{ background: 'none', border: 'none', padding: 0, color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>Remettre à zéro</button>
      )}
    </div>
  );
}

type BrancheCycle = { domaine: string; label: string; couleur: string; noeudId: string };
export type InfosCycle = { axe: string; options: { cle: string; label: string }[]; branches: BrancheCycle[]; baseValidee: boolean; suggestion?: string; raison?: string | null; choisie?: boolean };

function debutSemaine(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export default function SeanceDuJour({ elements, cycle, onChangerCycle, onOuvrirVideo, onFermer, onTheorie }: {
  elements: ElementSeance[];
  cycle: InfosCycle | null;
  onChangerCycle: (c: { axe?: any }) => void;
  onOuvrirVideo: (url: string, titre: string) => void;
  onFermer: () => void;
  onTheorie?: (moduleId: string) => void;
}) {
  const { parModule } = usePerfs();
  const [ressenti, setRessenti] = useState('');
  const [etat, setEtat] = useState<'saisie' | 'envoi' | 'fait'>('saisie');
  const supabase = supabaseBrowser();

  const perfDuJour = (moduleId: string) => (parModule.get(moduleId) ?? []).filter((p) => estAujourdhui(p.cree_le));
  const travail = elements.filter((e) => !e.recuperation);
  const faits = travail.filter((e) => perfDuJour(e.moduleId).length > 0).length;
  const essentiels = travail.filter((e) => e.essentiel);
  const essentielFait = essentiels.length > 0 && essentiels.every((e) => perfDuJour(e.moduleId).length > 0);

  async function terminer() {
    if (etat !== 'saisie') return;
    const lignes = travail
      .filter((e) => perfDuJour(e.moduleId).length > 0)
      .map((e) => `${e.exercice.nom} : ${perfDuJour(e.moduleId).map(formaterPerf).reverse().join(' / ')}`);
    if (ressenti.trim()) lignes.push(`Ressenti : ${ressenti.trim()}`);
    if (lignes.length === 0) return;
    setEtat('envoi');
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('journal_entrainement').insert({
        eleve_id: user.id,
        branche: travail[0]?.brancheJournal ?? 'tronc',
        contenu: encoderNote(lignes.join('\n'), 'liste', 'Séances du jour'),
      });
    }
    setEtat('fait');
  }

  const peutTerminer = faits > 0 || !!ressenti.trim();

  // Nombre de jours de la semaine où une perf a été notée sur la branche.
  const lundi = debutSemaine();
  const seancesSemaine = (noeudId: string) => {
    const jours = new Set<string>();
    for (const [moduleId, perfs] of parModule) {
      if (!moduleId.startsWith(`${noeudId}::`)) continue;
      for (const p of perfs) { const d = new Date(p.cree_le); if (d >= lundi) jours.add(d.toDateString()); }
    }
    return jours.size;
  };
  // Séances de la semaine, tous axes confondus : jours où au moins une perf a été notée.
  const seancesTotalSemaine = (() => {
    const jours = new Set<string>();
    for (const perfs of parModule.values()) for (const p of perfs) { const d = new Date(p.cree_le); if (d >= lundi) jours.add(d.toDateString()); }
    return jours.size;
  })();

  return (
    <div style={{ maxWidth: 720, marginInline: 'auto' }}>
      <button type="button" onClick={onFermer} style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', fontSize: 13, padding: 0, fontFamily: 'inherit' }}>← Retour au tableau de bord</button>
      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 24, letterSpacing: 0.5, margin: '10px 0 4px', color: COULEURS.texte }}>MA SÉANCE DU JOUR</h2>
      <p style={{ fontSize: 14, color: COULEURS.texte, margin: '0 0 6px', lineHeight: 1.5, fontStyle: 'italic' }}>« {phraseDuJour(1)} »</p>
      <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: '0 0 14px', lineHeight: 1.5 }}>
        Commence par <strong style={{ color: COULEURS.texte }}>l'essentiel</strong> : s'il est fait, ta séance est réussie. Le reste est du bonus, si tu as le temps et l'envie.
        {' '}Une seule chose à ne pas oublier : <strong style={{ color: COULEURS.texte }}>note ce que tu fais</strong> (séries, répétitions, temps) au fur et à mesure : {faits}/{travail.length} exercice{travail.length > 1 ? 's' : ''} noté{faits > 1 ? 's' : ''}.
      </p>

      <MinuteurSeance />

      {essentielFait && (
        <p style={{ border: '1px solid #00FF9166', background: 'rgba(0,255,145,0.07)', color: '#00FF91', borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, margin: '0 0 14px' }}>
          ✓ L'essentiel est fait : ta séance est réussie. Tout le reste est du bonus.
        </p>
      )}

      {cycle && (
        <div style={{ border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '14px 16px', marginBottom: 14 }}>
          <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, margin: '0 0 4px', color: COULEURS.texte }}>Ma priorité du jour : {cycle.options.find((o) => o.cle === cycle.axe)?.label}</p>
          <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 12px', lineHeight: 1.5 }}>
            C'est ton essentiel d'aujourd'hui{cycle.branches[1] ? `, avec ${cycle.branches[1].label} en bonus` : ''}. Tu peux en changer : ta séance s'adapte à tes objectifs.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px' }}>
            {cycle.branches.map((b) => (
              <span key={b.domaine} style={{ fontSize: 12, color: b.couleur, fontWeight: 600, whiteSpace: 'nowrap' }}>{b.label} : {seancesSemaine(b.noeudId)} cette semaine</span>
            ))}
            <span style={{ fontSize: 12, color: seancesTotalSemaine >= 3 ? '#00FF91' : COULEURS.texteAtt, fontWeight: 600, whiteSpace: 'nowrap' }}>
              Semaine : {seancesTotalSemaine} séance{seancesTotalSemaine > 1 ? 's' : ''} sur 3 à 5{seancesTotalSemaine > 5 ? ' — pense à récupérer' : ''}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {cycle.options.filter((o) => o.cle !== cycle.axe).map((o) => (
              <button key={o.cle} type="button" onClick={() => onChangerCycle({ axe: o.cle })} style={{ fontSize: 12, padding: '6px 12px', borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', fontFamily: 'inherit' }}>
                Plutôt {o.label}{o.cle === cycle.suggestion ? ' (suggéré)' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      <SeanceTestMax elements={elements} />
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {elements.map((e, i) => {
          const fait = !e.recuperation && perfDuJour(e.moduleId).length > 0;
          const nouveauBloc = i === 0 || elements[i - 1].bloc !== e.bloc;
          return (
            <li key={e.moduleId} style={{ listStyle: 'none' }}>
            {nouveauBloc && (
              <p style={{ fontSize: 11, color: e.essentiel ? '#ff00aa' : COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, margin: `${i === 0 ? 0 : 14}px 0 8px` }}>{e.bloc}</p>
            )}
            <div style={{ border: `1px solid ${fait ? e.couleur : COULEURS.bordure}`, borderRadius: 12, padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flexShrink: 0, width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${e.couleur}`, background: fait ? e.couleur : 'transparent', color: fait ? '#04121A' : e.couleur, fontSize: 13, fontWeight: 700 }}>
                  {fait ? '✓' : i + 1}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 11, color: e.couleur, letterSpacing: 0.8, fontWeight: 600 }}>
                    {e.recuperation ? 'OUTIL SANTÉ' : e.libelleNiveau.toUpperCase()}{e.aRetravailler ? ' · À RETRAVAILLER' : ''}
                  </span>
                  <span style={{ display: 'block', fontSize: 15, color: COULEURS.texte, fontWeight: 500 }}>{e.exercice.nom}</span>
                </span>
                {!e.recuperation && <span style={{ marginLeft: 'auto' }}><BoutonCoeur moduleId={e.moduleId} /></span>}
              </div>

              {e.exercice.critereValidation && (
                <p style={{ margin: '10px 0 0', fontSize: 12.5, color: e.couleur, fontWeight: 600, lineHeight: 1.45 }}>Objectif : {e.exercice.critereValidation}</p>
              )}
              {e.exercice.consigne && (
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{e.exercice.consigne}</p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {e.exercice.videoUrl && (
                  <button type="button" onClick={() => onOuvrirVideo(e.exercice.videoUrl, e.exercice.nom)} style={{ fontSize: 12, fontWeight: 600, color: COULEURS.texte, background: 'transparent', border: `1px solid ${e.couleur}`, borderRadius: 999, padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit' }}>
                    ▶ Voir la référence
                  </button>
                )}
                <OutilsExercice outils={(e.exercice.outils ?? []).filter((o) => o.videoUrl)} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} />
              </div>

              <FormatExercice element={e} autres={elements} />
              {!e.recuperation && <SuiviPerf moduleId={e.moduleId} couleur={e.couleur} critere={e.exercice.critereValidation} />}
              {!e.recuperation && <BoutonBlocage moduleId={e.moduleId} exercice={e.exercice} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie ? () => onTheorie(e.moduleId) : undefined} />}
            </div>
            </li>
          );
        })}
      </ol>

      <div style={{ marginTop: 18, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '14px 16px' }}>
        {etat === 'fait' ? (
          <>
            <p style={{ margin: 0, fontSize: 14, color: '#00FF91' }}>✓ Séance consignée dans ton journal (sujet « Séances du jour »). {faits > 0 ? `Ta présence compte : chaque jour de pratique noté rapporte ${XP_PAR_SEANCE} XP (jusqu'à ${SEANCES_RECOMPENSEES_PAR_SEMAINE} jours par semaine).` : ''}</p>
            <p style={{ margin: '8px 0 0', fontSize: 13, color: COULEURS.texteAtt, fontStyle: 'italic' }}>« {phraseDuJour(2)} »</p>
          </>
        ) : (
          <>
            <p style={{ fontFamily: POLICE_DISPLAY, fontSize: 15, margin: '0 0 8px', color: COULEURS.texte }}>Fin de séance</p>
            <textarea
              value={ressenti} onChange={(ev) => setRessenti(ev.target.value)} rows={3}
              placeholder="Ton ressenti en quelques mots (facultatif) : ce qui a bien marché, ce qui a coincé."
              style={{ width: '100%', boxSizing: 'border-box', background: COULEURS.surfaceForte, border: `1px solid ${COULEURS.bordure}`, borderRadius: 8, padding: '10px 12px', color: COULEURS.texte, fontSize: 14, fontFamily: 'inherit', resize: 'vertical', lineHeight: 1.5 }}
            />
            <button type="button" onClick={terminer} disabled={!peutTerminer || etat === 'envoi'} style={{ marginTop: 10, background: peutTerminer ? GRADIENT : COULEURS.surfaceForte, color: peutTerminer ? 'white' : COULEURS.texteFaible, border: 'none', borderRadius: 999, padding: '10px 20px', fontWeight: 600, fontSize: 14, cursor: peutTerminer ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
              Terminer et consigner dans le journal
            </button>
          </>
        )}
      </div>
    </div>
  );
}
