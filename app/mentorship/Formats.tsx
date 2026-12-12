'use client';

// Formats de séance : sous chaque exercice de la séance du jour, le site
// propose une façon de le réaliser, selon l'étape de l'élève sur cet exercice
// (Découverte / Structuré / Rythmé). L'étape vient de son ressenti, demandé
// une fois l'exercice essayé, puis 3 séances plus tard (deux fois). Règles et
// textes : lib/mentorship-formats.ts. Présentation : ./ui.tsx (charte).

import { demarrerChronoSeance } from './chrono-seance';
import type { CSSProperties } from 'react';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Play, Square, Shuffle, Gauge, RotateCcw, ChevronDown, ChevronRight, Check, Trophy, Repeat } from 'lucide-react';
import { COULEURS } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { lireObjectif, formaterChrono } from '@/lib/mentorship-chrono';
import {
  etapeDepuisRessenti, questionDue, repsQuaranteNonante, maximumConnu, meilleureTenue, familleFormat, testMaxDu,
  LIBELLES_EXPERIENCE, LIBELLES_SENSATION, LIBELLES_TECHNIQUE, LIBELLES_ETAPE, ZONES_OPPOSEES, FAIA, QUARANTE_NONANTE,
  BLOC_LOCOMOTION_SEC, METRONOME_BPM, JOURS_ENTRE_TESTS, RECUP_FIN_FORMAT_SEC, DUREE_4090_MIN, CLUSTER, clusterIndique,
  type Ressenti, type Experience, type Sensation, type Technique, type Etape,
} from '@/lib/mentorship-formats';
import { usePerfs, modeSuivi, NOTE_4090, type Perf } from './SuiviPerf';
import { useBlocages } from './Blocages';
import type { ElementSeance } from './SeanceDuJour';
import { baseCircuit, pasCircuit, formaterValeur, NOTE_CIRCUIT, NOTE_CLUSTER, MIN_EXERCICES_CIRCUIT, TOURS_MIN, TOURS_MAX, RECUP_TOUR_SEC } from '@/lib/mentorship-circuit';
import { CHARTE, Panneau, Etiquette, texteCorps, texteDiscret, BoutonPrincipal, BoutonSecondaire, LienDiscret, Puces, Compteur, Cadran, RangeeBoutons } from './ui';

// --- Contexte : ressentis de l'élève et zones de mobilité ---
type Ctx = {
  ressentis: Ressenti[]; ajouter: (r: Omit<Ressenti, 'cree_le'>) => Promise<boolean>; zones: Record<string, string>;
  // État de chaque objectif déclaré par l'élève (décision de Sylvain,
  // 08/12/2026) : pas encore réalisable, réalisable (l'ancien 💪), atteint ;
  // et objectif prioritaire (un pour l'Armure, puis un par branche au plus).
  etats: Map<string, EtatObjectif>; prioritaires: Set<string>;
  changerEtat: (moduleId: string, etat: EtatObjectif) => void;
  basculerPrioritaire: (moduleId: string) => void;
  secondaires: Set<string>;
  basculerSecondaire: (moduleId: string) => void;
  renseignes: Set<string>;
  // « Réalisable ou atteint » : ce qui ouvrait les formats avec le 💪.
  techniqueOk: Set<string>; basculerTechnique: (moduleId: string) => void;
  etapeDe: (moduleId: string) => Etape;
};
export type EtatObjectif = 'pas_encore' | 'difficile' | 'realisable' | 'atteint';
// Réalisable ou maîtrisé : seul cas où un exercice entre dans un circuit.
export const estReussi = (e: EtatObjectif | undefined) => e === 'realisable' || e === 'atteint';
export type LigneEtat = { module_id: string; etat: EtatObjectif; prioritaire: boolean; secondaire?: boolean };
const FormatsContext = createContext<Ctx>({ ressentis: [], ajouter: async () => false, zones: {}, etats: new Map(), prioritaires: new Set(), changerEtat: () => {}, basculerPrioritaire: () => {}, secondaires: new Set(), basculerSecondaire: () => {}, renseignes: new Set(), techniqueOk: new Set(), basculerTechnique: () => {}, etapeDe: () => 'decouverte' });

// Branche d'un objectif (« armure », « force »…) : une priorité au plus par branche.
export const brancheDe = (moduleId: string) => moduleId.split('-')[0];

export function FormatsProvider({ initiaux, zones, etatsInitiaux = [], techniqueOkInitiale = [], children }: { initiaux: Ressenti[]; zones: Record<string, string>; etatsInitiaux?: LigneEtat[]; techniqueOkInitiale?: string[]; children: ReactNode }) {
  const [ressentis, setRessentis] = useState(initiaux);
  const [lignes, setLignes] = useState<Map<string, LigneEtat>>(() => {
    const m = new Map<string, LigneEtat>();
    for (const id of techniqueOkInitiale) m.set(id, { module_id: id, etat: 'realisable', prioritaire: false });
    for (const l of etatsInitiaux) m.set(l.module_id, l);
    return m;
  });
  // Deux voyants (Sylvain, 10/12/2026) : l'ancien « maîtrisé » compte comme vert.
  const etats = new Map([...lignes].map(([k, v]) => [k, (v.etat === 'atteint' ? 'realisable' : v.etat) as EtatObjectif]));
  const prioritaires = new Set([...lignes.values()].filter((l) => l.prioritaire).map((l) => l.module_id));
  const techniqueOk = new Set([...lignes.values()].filter((l) => estReussi(l.etat)).map((l) => l.module_id));
  const secondaires = new Set([...lignes.values()].filter((l) => l.secondaire).map((l) => l.module_id));
  // Objectifs dont l'élève a donné l'état (une ligne existe).
  const renseignes = new Set(lignes.keys());

  // Affichage immédiat, enregistrement en arrière-plan ; en cas d'échec on revient en arrière.
  function enregistrer(maj: LigneEtat[]) {
    const avant = lignes;
    setLignes((m) => { const n = new Map(m); for (const l of maj) n.set(l.module_id, l); return n; });
    void (async () => {
      const supabase = supabaseBrowser();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase.from('mentorship_objectif_etat')
        .upsert(maj.map((l) => ({ eleve_id: user.id, ...l, modifie_le: new Date().toISOString() })), { onConflict: 'eleve_id,module_id' });
      if (error) setLignes(avant);
    })();
  }
  const ligne = (moduleId: string): LigneEtat => ({ secondaire: false, ...(lignes.get(moduleId) ?? { module_id: moduleId, etat: 'pas_encore', prioritaire: false }) });
  function changerEtat(moduleId: string, etat: EtatObjectif) { enregistrer([{ ...ligne(moduleId), etat }]); }
  function basculerPrioritaire(moduleId: string) {
    const actuel = ligne(moduleId);
    if (actuel.prioritaire) return enregistrer([{ ...actuel, prioritaire: false }]);
    // Une seule priorité par branche : l'ancienne est retirée.
    const anciennes = [...lignes.values()].filter((l) => l.prioritaire && brancheDe(l.module_id) === brancheDe(moduleId)).map((l) => ({ ...l, prioritaire: false }));
    enregistrer([...anciennes, { ...actuel, prioritaire: true, secondaire: false }]);
  }
  // Objectifs secondaires : 2 au plus par branche ; le plus ancien laisse sa place.
  function basculerSecondaire(moduleId: string) {
    const actuel = ligne(moduleId);
    if (actuel.secondaire) return enregistrer([{ ...actuel, secondaire: false }]);
    const autres = [...lignes.values()].filter((l) => l.secondaire && brancheDe(l.module_id) === brancheDe(moduleId));
    const retires = autres.length >= 2 ? [{ ...autres[0], secondaire: false }] : [];
    enregistrer([...retires, { ...actuel, secondaire: true, prioritaire: false }]);
  }
  function basculerTechnique(moduleId: string) { changerEtat(moduleId, techniqueOk.has(moduleId) ? 'pas_encore' : 'realisable'); }
  async function ajouter(r: Omit<Ressenti, 'cree_le'>) {
    const supabase = supabaseBrowser();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data } = await supabase.from('mentorship_ressenti').insert({ eleve_id: user.id, ...r })
      .select('module_id, experience, sensation, technique, cree_le').single();
    if (!data) return false;
    setRessentis((l) => [data as Ressenti, ...l]);
    return true;
  }
  // L'accès aux formats repose sur le 💪 (= « ma technique est propre »,
  // décision de Sylvain du 05/12/2026) : sans lui, Découverte. Avec lui, le
  // ressenti (expérience, sensation) choisit entre Structuré et Rythmé.
  function etapeDe(moduleId: string): Etape {
    if (!techniqueOk.has(moduleId)) return 'decouverte';
    const r = ressentis.find((x) => x.module_id === moduleId);
    return etapeDepuisRessenti({ experience: !r || r.experience === 'decouvre' ? 'connais' : r.experience, sensation: r?.sensation ?? 'correct', technique: 'propre' });
  }
  return <FormatsContext.Provider value={{ ressentis, ajouter, zones, etats, prioritaires, changerEtat, basculerPrioritaire, secondaires, basculerSecondaire, renseignes, techniqueOk, basculerTechnique, etapeDe }}>{children}</FormatsContext.Provider>;
}
export function useFormats() { return useContext(FormatsContext); }

// Durée lisible : « 45 s », « 3 min », « 1 min 30 ».
function duree(sec: number): string {
  const t = Math.round(sec);
  if (t < 60) return `${t} s`;
  return t % 60 === 0 ? `${t / 60} min` : `${Math.floor(t / 60)} min ${t % 60}`;
}
const jourParis = (iso: string) => new Date(iso).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });

// Son et vibration (même principe que le chrono de l'exercice).
function useBip() {
  const audio = useRef<AudioContext | null>(null);
  return (type: 'clic' | 'bip' | 'fin' = 'bip') => {
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (C) {
        audio.current ??= new C();
        const ctx = audio.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = type === 'clic' ? 1000 : type === 'fin' ? 1320 : 880;
        const d = type === 'clic' ? 0.06 : 0.5;
        gain.gain.setValueAtTime(type === 'clic' ? 0.12 : 0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + d);
      }
    } catch { /* pas de son : l'affichage reste utilisable */ }
    if (type !== 'clic') try { navigator.vibrate?.(type === 'fin' ? [200, 100, 200] : 200); } catch { /* idem */ }
  };
}

// Garde l'écran allumé pendant un minuteur, quand le navigateur le permet.
function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif) return;
    let verrou: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock
      ?.request('screen').then((v) => { verrou = v; }).catch(() => {});
    return () => { verrou?.release().catch(() => {}); };
  }, [actif]);
}

// Horloge qui avance tant qu'un minuteur tourne.
function useHorloge(actif: boolean, pasMs = 250) {
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    if (!actif) return;
    setMaintenant(Date.now());
    const t = setInterval(() => setMaintenant(Date.now()), pasMs);
    return () => clearInterval(t);
  }, [actif, pasMs]);
  return maintenant;
}

// --- Question de ressenti (une fois l'exercice essayé) ---
function QuestionRessenti({ moduleId, couleur, deja, onFini, onAnnuler }: { moduleId: string; couleur: string; deja: boolean; onFini: () => void; onAnnuler: () => void }) {
  const { ajouter, techniqueOk } = useFormats();
  const [experience, setExperience] = useState<Experience | null>(null);
  const [sensation, setSensation] = useState<Sensation | null>(null);
  // La technique n'est plus demandée : c'est le 💪 de l'exercice.
  const technique: Technique = techniqueOk.has(moduleId) ? 'propre' : 'pas_sur';
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const complet = !!experience && !!sensation;
  const options = <T extends string>(table: Record<T, string>) => (Object.keys(table) as T[]).map((cle) => ({ cle, label: table[cle] }));

  async function valider() {
    if (!complet || envoi) return;
    setEnvoi(true);
    setErreur(false);
    const ok = await ajouter({ module_id: moduleId, experience: experience!, sensation: sensation!, technique });
    setEnvoi(false);
    if (ok) onFini(); else setErreur(true);
  }
  const titre = (t: string) => <p style={{ fontSize: 12, color: COULEURS.texteAtt, fontWeight: 600, margin: '0 0 6px' }}>{t}</p>;

  return (
    <>
      <p style={texteCorps}>{deja ? 'Où en es-tu sur ce mouvement ?' : 'Tu as essayé ce mouvement : comment ça s\'est passé ?'}</p>
      {titre('Ce mouvement')}
      <Puces options={options(LIBELLES_EXPERIENCE)} valeur={experience} onChange={setExperience} couleur={couleur} />
      {titre('Mon ressenti')}
      <Puces options={options(LIBELLES_SENSATION)} valeur={sensation} onChange={setSensation} couleur={couleur} />
      {erreur && <p style={{ ...texteDiscret, color: CHARTE.rouge }}>Ta réponse n'a pas pu être enregistrée. Réessaie dans un instant.</p>}
      <RangeeBoutons>
        <BoutonPrincipal onClick={valider} disabled={!complet || envoi}>{envoi ? 'Enregistrement…' : 'Voir mon format'}</BoutonPrincipal>
        <LienDiscret onClick={onAnnuler}>Plus tard</LienDiscret>
      </RangeeBoutons>
    </>
  );
}

// --- Minuteur 40/90 : une série toutes les 90 s, 10 fois, sans jamais
// s'arrêter, puis au moins 3 minutes de récupération ---
// Cluster 20×1 : l'élève touche après chaque répétition, le repos de 15 à
// 20 s se décompte, puis il note ce qu'il a fait (Sylvain, 12/12/2026).
function ChronoCluster({ couleur, onNoter }: { couleur: string; onNoter: (reps: number) => Promise<boolean> }) {
  const [faites, setFaites] = useState(0);
  const [finRepos, setFinRepos] = useState<number | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [note, setNote] = useState<'non' | 'ok' | 'echec'>('non');
  useEffect(() => {
    if (finRepos === null) return;
    const t = window.setInterval(() => setMaintenant(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [finRepos]);
  const ecoule = finRepos === null ? null : Math.round((maintenant - (finRepos - CLUSTER.reposMaxSec * 1000)) / 1000);
  const termine = faites >= CLUSTER.repsMax;
  const pret = ecoule === null || ecoule >= CLUSTER.reposMinSec;
  if (note === 'ok') return <p style={{ ...texteCorps, margin: '8px 0 0' }}><Check size={14} color={couleur} style={{ verticalAlign: -2 }} /> {faites} rép. notées.</p>;
  return (
    <div style={{ marginTop: 8 }}>
      <p style={{ ...texteCorps, fontSize: 15, margin: '0 0 6px' }}><strong>{faites} / {CLUSTER.repsMax}</strong> rép.
        {ecoule !== null && !termine && <span style={{ color: pret ? couleur : COULEURS.texteAtt, marginLeft: 10 }}>Repos : {ecoule} s{pret ? ' · vas-y' : ''}</span>}
      </p>
      <RangeeBoutons>
        {!termine && (
          <BoutonPrincipal onClick={() => { setFaites((f) => f + 1); setMaintenant(Date.now()); setFinRepos(Date.now() + CLUSTER.reposMaxSec * 1000); }}>
            Répétition faite
          </BoutonPrincipal>
        )}
        {faites > 0 && (
          <BoutonSecondaire onClick={async () => { setNote((await onNoter(faites)) ? 'ok' : 'echec'); setFinRepos(null); }}>Terminer et noter</BoutonSecondaire>
        )}
      </RangeeBoutons>
      {note === 'echec' && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: '#FF6B6B' }}>Pas pu être enregistré. Réessaie dans un instant.</p>}
    </div>
  );
}

function Chrono4090({ reps, setReps, repsInitial, max, unSurDeux, couleur, onNoter }: {
  reps: number; setReps: (r: number) => void; repsInitial: number; max: number; unSurDeux: boolean; couleur: string;
  onNoter: (series: number, moyenne: number) => Promise<boolean>;
}) {
  const { intervalleSec, series } = QUARANTE_NONANTE;
  const bip = useBip();
  const [phase, setPhase] = useState<'pret' | 'effort' | 'recup'>('pret');
  const [debut, setDebut] = useState(0);
  const [faites, setFaites] = useState<number[]>([]); // répétitions de chaque série commencée
  const [noteOk, setNoteOk] = useState<boolean | null>(null);
  const maintenant = useHorloge(phase !== 'pret');
  useEcranAllume(phase !== 'pret');

  const ecoule = Math.max(0, Math.floor((maintenant - debut) / 1000));
  const tour = Math.min(series, Math.floor(ecoule / intervalleSec) + 1);
  const repsTour = (t: number) => reps + (unSurDeux && t % 2 === 0 ? 1 : 0);

  useEffect(() => {
    if (phase !== 'effort') return;
    if (ecoule >= intervalleSec * series) { bip('fin'); setPhase('recup'); setDebut(Date.now()); return; }
    if (tour > faites.length) { setFaites((f) => [...f, repsTour(tour)]); bip(); }
  }, [ecoule, tour, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === 'recup' && ecoule === RECUP_FIN_FORMAT_SEC) bip('fin');
  }, [ecoule, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const reinitialiser = () => { setPhase('pret'); setFaites([]); setNoteOk(null); };
  const lancer = () => { demarrerChronoSeance(); setFaites([]); setNoteOk(null); setDebut(Date.now()); setPhase('effort'); };

  if (phase === 'pret') {
    return <RangeeBoutons><BoutonPrincipal onClick={lancer}><Play size={15} /> Lancer le 40/90</BoutonPrincipal></RangeeBoutons>;
  }
  if (phase === 'effort') {
    return (
      <div style={{ borderTop: `1px solid ${CHARTE.bleuInterface}`, paddingTop: 10 }}>
        <Cadran titre={`Série ${tour} / ${series}`} temps={formaterChrono(intervalleSec - (ecoule % intervalleSec))} couleur={couleur}
          sousTitre={<>Fais tes <strong style={{ color: COULEURS.texte }}>{repsTour(tour)} rép.</strong> dès le bip, puis récupère jusqu'au suivant.</>} />
        <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 12px' }}>
          <Compteur valeur={reps} onChange={setReps} initial={repsInitial} max={Math.max(1, max)} unite="rép." couleur={couleur} />
        </div>
        <RangeeBoutons centre>
          <BoutonSecondaire onClick={() => {
            // Une série tout juste commencée (moins de 5 s) ne compte pas.
            setFaites((f) => (ecoule % intervalleSec < 5 && f.length > 1 ? f.slice(0, -1) : f));
            setPhase('recup'); setDebut(Date.now());
          }}>
            <Square size={13} /> Arrêter
          </BoutonSecondaire>
          <BoutonSecondaire onClick={reinitialiser}><RotateCcw size={13} /> Réinitialiser</BoutonSecondaire>
        </RangeeBoutons>
      </div>
    );
  }
  // Récupération de fin de format.
  const restant = RECUP_FIN_FORMAT_SEC - ecoule;
  const moyenne = faites.length ? Math.round((faites.reduce((a, b) => a + b, 0) / faites.length) * 10) / 10 : reps;
  return (
    <div style={{ borderTop: `1px solid ${CHARTE.bleuInterface}`, paddingTop: 10 }}>
      <Cadran titre={restant > 0 ? 'Récupération' : 'Récupération faite'} temps={formaterChrono(Math.max(0, restant))} couleur={CHARTE.cyan}
        sousTitre={restant > 0 ? 'Au moins 3 minutes avant la suite de ta séance : elle fait partie de ton entraînement.' : 'Tu peux passer à la suite.'} />
      <p style={{ ...texteCorps, textAlign: 'center' }}>
        <Check size={14} color={CHARTE.vert} style={{ verticalAlign: -2 }} /> {faites.length} série{faites.length > 1 ? 's' : ''} au 40/90 · {moyenne.toString().replace('.', ',')} rép. en moyenne
      </p>
      <RangeeBoutons centre>
        {noteOk ? <span style={{ fontSize: 13, color: CHARTE.vert }}>Noté dans ton suivi</span> : (
          <BoutonPrincipal onClick={async () => setNoteOk(await onNoter(faites.length, moyenne))}>Noter dans mon suivi</BoutonPrincipal>
        )}
        <BoutonSecondaire onClick={reinitialiser}><RotateCcw size={13} /> Recommencer</BoutonSecondaire>
      </RangeeBoutons>
      {noteOk === false && <p style={{ ...texteDiscret, color: CHARTE.rouge, textAlign: 'center', marginTop: 8 }}>Ta perf n'a pas pu être notée : ajoute-la dans ton suivi.</p>}
    </div>
  );
}

// --- Bloc de Locomotion : 3 min non-stop au métronome, puis au moins
// 3 minutes de récupération ---
function BlocLocomotion({ couleur }: { couleur: string }) {
  const bip = useBip();
  const [phase, setPhase] = useState<'pret' | 'bloc' | 'recup'>('pret');
  const [debut, setDebut] = useState(0);
  const [blocs, setBlocs] = useState(0);
  const maintenant = useHorloge(phase !== 'pret', 500);
  useEcranAllume(phase !== 'pret');
  const ecoule = Math.max(0, Math.floor((maintenant - debut) / 1000));

  // Métronome : un clic par seconde = 60 BPM, pendant le bloc seulement.
  useEffect(() => {
    if (phase !== 'bloc') return;
    const t = setInterval(() => bip('clic'), (60 / METRONOME_BPM) * 1000);
    return () => clearInterval(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === 'bloc' && ecoule >= BLOC_LOCOMOTION_SEC) { bip('fin'); setBlocs((b) => b + 1); setPhase('recup'); setDebut(Date.now()); }
    if (phase === 'recup' && ecoule === RECUP_FIN_FORMAT_SEC) bip('fin');
  }, [ecoule, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const lancer = () => { demarrerChronoSeance(); setDebut(Date.now()); setPhase('bloc'); bip(); };
  if (phase === 'pret') {
    return (
      <div style={{ borderTop: `1px solid ${CHARTE.bleuInterface}`, paddingTop: 10, marginTop: 6 }}>
        <p style={texteDiscret}>Bloc de {BLOC_LOCOMOTION_SEC / 60} min non-stop au métronome ({METRONOME_BPM} BPM, un clic par seconde : cale ton mouvement dessus, sans accélérer), puis au moins 3 min de récupération.</p>
        <RangeeBoutons><BoutonPrincipal onClick={lancer}><Play size={15} /> Lancer un bloc</BoutonPrincipal></RangeeBoutons>
      </div>
    );
  }
  if (phase === 'bloc') {
    return (
      <div style={{ borderTop: `1px solid ${CHARTE.bleuInterface}`, paddingTop: 10, marginTop: 6 }}>
        <Cadran titre={`Bloc ${blocs + 1} · ${METRONOME_BPM} BPM`} temps={formaterChrono(Math.max(0, BLOC_LOCOMOTION_SEC - ecoule))} couleur={couleur} />
        <RangeeBoutons centre>
          <BoutonSecondaire onClick={() => { setBlocs((b) => b + 1); setPhase('recup'); setDebut(Date.now()); }}><Square size={13} /> Arrêter le bloc</BoutonSecondaire>
          <BoutonSecondaire onClick={() => setPhase('pret')}><RotateCcw size={13} /> Réinitialiser</BoutonSecondaire>
        </RangeeBoutons>
      </div>
    );
  }
  const restant = RECUP_FIN_FORMAT_SEC - ecoule;
  return (
    <div style={{ borderTop: `1px solid ${CHARTE.bleuInterface}`, paddingTop: 10, marginTop: 6 }}>
      <Cadran titre={`Récupération · ${blocs} bloc${blocs > 1 ? 's' : ''}`} temps={formaterChrono(Math.max(0, restant))} couleur={CHARTE.cyan}
        sousTitre={restant > 0 ? 'Au moins 3 minutes : la récupération fait partie de ta séance.' : 'Récupération faite.'} />
      <RangeeBoutons centre>
        {restant <= 0 && <BoutonPrincipal onClick={lancer}><Play size={15} /> Bloc suivant</BoutonPrincipal>}
        <BoutonSecondaire onClick={() => setPhase('pret')}>Terminer</BoutonSecondaire>
      </RangeeBoutons>
    </div>
  );
}

// --- Explication du 40/90 (principe et progression) ---
function Explication4090() {
  const points: [string, string][] = [
    ['Ton point de départ', "Ton maximum : le plus de répétitions propres que tu fais en une seule série. 40 % de ce maximum, c'est ton nombre de répétitions par série. C'est volontairement peu : chaque répétition reste propre, même quand la fatigue s'installe."],
    ['Le déroulé', "Un bip toutes les 90 secondes : tu fais tes répétitions, puis tu récupères jusqu'au bip suivant. Le chrono ne s'arrête jamais : plus tu mets de temps à faire tes répétitions, moins tu récupères. 10 fois de suite, puis au moins 3 minutes de récupération."],
    ["L'esprit", "Jamais d'échec. Tu accumules beaucoup de répétitions de qualité sans t'épuiser : c'est ce volume propre qui construit ta force."],
    ['Pour progresser', "Quand tes 10 séries passent facilement et proprement, ajoute une répétition par série à la séance suivante (avec le bouton +). Si une répétition de plus à chaque série, c'est trop dur à tenir, ajoute-la une série sur deux. Et si une série devient difficile, garde le même nombre la fois d'après, ou retire une répétition."],
    ['La règle', "Ajuste toujours le volume à la difficulté : le volume sert la qualité, jamais l'inverse."],
    ['Pour aller plus loin', "Tu peux enchaîner un exercice composé juste après tes répétitions, dans les mêmes 90 secondes : une version plus facile du même mouvement, prise dans ta chaîne de progression."],
    ['Ton maximum évolue', 'Toutes les 3 semaines, la séance test mesure ton nouveau maximum : tes 40 % montent avec lui.'],
  ];
  return (
    <div style={{ borderLeft: `2px solid ${CHARTE.bleuInterface}`, paddingLeft: 12, margin: '4px 0 6px' }}>
      {points.map(([t, c]) => <p key={t} style={texteDiscret}><strong style={{ color: COULEURS.texte }}>{t} :</strong> {c}</p>)}
    </div>
  );
}

function Depliable({ titre, couleur, children }: { titre: string; couleur: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: couleur, background: 'none', border: 'none', padding: '8px 0 0', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, textAlign: 'left' }}>
        <ChevronDown size={14} style={{ flexShrink: 0, transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} /> {titre}
      </button>
      {ouvert && children}
    </>
  );
}

// --- Format proposé sous un exercice de la séance ---
type Variante = 'libre' | 'series' | 'quarante' | 'cluster';

export function FormatExercice({ element, autres, isole, defaut }: { element: ElementSeance; autres: ElementSeance[]; isole?: boolean; defaut?: 'quarante' | 'series' }) {
  const { ressentis, zones, techniqueOk, basculerTechnique, etapeDe, etats, renseignes } = useFormats();
  const { parModule, ajouter } = usePerfs();
  const { regressions } = useBlocages();
  const { moduleId, exercice, couleur } = element;
  const famille = familleFormat(moduleId, exercice.theme, element.recuperation);
  const perfs = parModule.get(moduleId) ?? [];
  const reponses = ressentis.filter((r) => r.module_id === moduleId);
  const dernier = reponses[0] ?? null;
  const jours = useMemo(() => perfs.map((p) => jourParis(p.cree_le)), [perfs]);
  const [question, setQuestion] = useState<'fermee' | 'ouverte' | 'reportee'>('fermee');
  const [variante, setVariante] = useState<Variante | null>(null);
  const [genre, setGenre] = useState<string | null>(null); // figures, locomotion
  const [repsChoisies, setRepsChoisies] = useState<number | null>(null);
  const [unSurDeux, setUnSurDeux] = useState(false);
  if (famille === 'recuperation') return null;

  const due = question !== 'reportee' && questionDue(reponses, jours);
  const etape: Etape = etapeDe(moduleId);
  const ok = techniqueOk.has(moduleId);
  const mode = modeSuivi(moduleId, exercice.critereValidation);
  const objectif = lireObjectif(exercice.critereValidation);
  const etapeAvant = regressions[moduleId]?.[0] ?? null; // version plus facile / exercice composé
  const maximum = maximumConnu(perfs);
  // Cluster 20×1 à la place du 40/90 : exercice vert, maximum de 4 ou 5.
  const cluster = mode === 'reps' && clusterIndique(exercice.nom, renseignes.has(moduleId) && etats.get(moduleId) === 'realisable', maximum?.valeur);

  // Question ouverte : elle prend toute la place du format.
  if (question === 'ouverte') {
    return (
      <div>
        <QuestionRessenti moduleId={moduleId} couleur={couleur} deja={!!dernier}
          onFini={() => { setQuestion('fermee'); setVariante(null); setRepsChoisies(null); }} onAnnuler={() => setQuestion('reportee')} />
      </div>
    );
  }

  const entete = (
    <Etiquette icone={<Gauge size={14} />} couleur={couleur}
      droite={dernier && !due ? <LienDiscret onClick={() => setQuestion('ouverte')}>Mon ressenti</LienDiscret> : undefined}>
      {defaut ? (defaut === 'quarante' && mode === 'reps' ? (cluster ? 'Format : Cluster 20×1' : 'Format : 40/90') : 'Format : séries') : 'Format'}
    </Etiquette>
  );
  // Plus de verrou : l'état de l'objectif (💪 / 🏆) oriente, sans bloquer.
  const verrou = null;
  // Question due : une seule ligne, discrète, en haut du format.
  const rappelQuestion = due && (
    <button type="button" onClick={() => setQuestion('ouverte')}
      style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', margin: '0 0 10px', padding: '9px 11px', borderRadius: 10,
        border: `1px dashed ${couleur}`, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: couleur, flexShrink: 0 }} />
      <span style={{ fontSize: 12.5, color: COULEURS.texte }}>{dernier ? 'Où en es-tu sur ce mouvement ?' : 'Tu l\'as essayé : comment c\'était ?'}</span>
      <span style={{ marginLeft: 'auto', fontSize: 12, color: couleur, fontWeight: 600, whiteSpace: 'nowrap' }}>Répondre</span>
    </button>
  );
  const regressionOk = etapeAvant && etape !== 'decouverte' && (
    <p style={{ ...texteDiscret, margin: '10px 0 0' }}>Trop dur aujourd'hui ? Prends « {etapeAvant.nom} », la version plus facile de ta chaîne de progression : c'est OK.</p>
  );
  const seriesFixes = objectif.series
    ? `${objectif.series} séries${objectif.recupSec ? `, ${duree(objectif.recupSec)} de récupération entre chaque` : objectif.recupLibre ? ', récupération à la demande' : ', récupération complète entre chaque'}`
    : 'Des séries fixes, avec une récupération complète entre chaque';

  // Alternance de deux zones en mobilité, une fois la technique en place.
  const paires = zones[moduleId] ? ZONES_OPPOSEES[zones[moduleId]] : undefined;
  const partenaire = !isole && famille === 'mobilite' && etape !== 'decouverte' && paires
    ? autres.find((a) => a.moduleId !== moduleId && familleFormat(a.moduleId, a.exercice.theme, a.recuperation) === 'mobilite'
        && paires.includes(zones[a.moduleId])
        && etapeDe(a.moduleId) !== 'decouverte')
    : undefined;
  const blocAlternance = partenaire && (
    <p style={{ ...texteCorps, margin: '10px 0 0' }}>
      <strong>Alternance :</strong> une série de ce mouvement ({zones[moduleId].toLowerCase()}), puis une série de « {partenaire.exercice.nom} » ({zones[partenaire.moduleId].toLowerCase()}). L'une récupère pendant que l'autre travaille.
    </p>
  );

  let contenu: ReactNode = null;

  if (famille === 'force' || famille === 'mobilite') {
    const repsPossible = mode === 'reps';
    // Un 40/90 prend 18 minutes récupération comprise : un seul est proposé
    // d'office par séance (le premier exercice qui s'y prête).
    const premier4090 = autres.find((a) => {
      const f = familleFormat(a.moduleId, a.exercice.theme, a.recuperation);
      return (f === 'force' || f === 'mobilite') && modeSuivi(a.moduleId, a.exercice.critereValidation) === 'reps'
        && etapeDe(a.moduleId) === 'rythme'
        && maximumConnu(parModule.get(a.moduleId) ?? []) !== null;
    });
    const quaranteDOffice = premier4090?.moduleId === moduleId;
    const choixBrut: Variante = variante ?? (defaut === 'quarante' && repsPossible ? 'quarante' : defaut === 'series' ? 'series' : null) ?? (etape === 'rythme' && repsPossible && maximum && quaranteDOffice ? 'quarante' : etape === 'decouverte' ? 'libre' : 'series');
    const choix: Variante = choixBrut === 'quarante' && cluster && variante === null ? 'cluster' : choixBrut;

    if (etape === 'decouverte' && !defaut) {
      contenu = <p style={{ ...texteCorps, margin: 0 }}>{famille === 'mobilite'
        ? "Pas de format pour l'instant : découvre le mouvement, une série à la fois, avec tout le temps qu'il faut entre chaque."
        : 'À ton rythme : des répétitions propres, et tu arrêtes la série avant que la forme se dégrade.'}</p>;
    } else {
      const variantes: { cle: Variante; label: string }[] =
        [...(cluster ? [{ cle: 'cluster' as const, label: 'Cluster 20×1' }] : []), ...(repsPossible ? [{ cle: 'quarante' as const, label: '40/90' }] : []), { cle: 'series', label: 'Séries' }, { cle: 'libre', label: 'À ma façon' }];
      let corps: ReactNode = null;
      if (choix === 'libre') corps = <p style={{ ...texteCorps, margin: 0 }}>Comme tu le sens aujourd'hui, en gardant la qualité de chaque répétition.</p>;
      if (choix === 'series') {
        corps = (
          <>
            <p style={{ ...texteCorps, margin: 0 }}>{seriesFixes}. Pas d'enchaînement imposé : la qualité d'abord.</p>
            {etape === 'rythme' && repsPossible && maximum && !quaranteDOffice && premier4090 && (
              <p style={{ ...texteDiscret, margin: '8px 0 0' }}>Un 40/90 prend environ {DUREE_4090_MIN} min récupération comprise : un par séance suffit, il t'attend sur « {premier4090.exercice.nom} ».</p>
            )}
          </>
        );
      }
      if (choix === 'cluster') {
        corps = (
          <>
            <p style={{ ...texteCorps, fontSize: 15, margin: '0 0 2px' }}><strong>1 rép.</strong> puis {CLUSTER.reposMinSec} à {CLUSTER.reposMaxSec} s de repos, jusqu'à {CLUSTER.repsMax} rép.</p>
            <p style={texteDiscret}>Sans lest · une seule série · arrête dès que la qualité baisse, et rien d'autre sur cet exercice ensuite.</p>
            <ChronoCluster couleur={couleur} onNoter={(r) => ajouter({ module_id: moduleId, series: 1, valeur: r, unite: 'reps', charge_kg: null, note: NOTE_CLUSTER })} />
          </>
        );
      }
      if (choix === 'quarante') {
        if (!maximum) {
          corps = <TrouverMax moduleId={moduleId} couleur={couleur} onNoter={ajouter} />;
        } else {
          const calcul = repsQuaranteNonante(maximum.valeur);
          const reps = repsChoisies ?? calcul;
          corps = (
            <>
              <p style={{ ...texteCorps, fontSize: 15, margin: '0 0 2px' }}><strong>{reps} rép.</strong> toutes les 90 s, 10 fois</p>
              <p style={texteDiscret}>
                Environ {DUREE_4090_MIN} min avec la récupération · 40 % de ton maximum ({maximum.valeur} rép., {maximum.source === 'test' ? 'test' : 'estimé'})
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 14px', marginBottom: 4 }}>
                <Compteur valeur={reps} onChange={setRepsChoisies} initial={calcul} max={Math.max(1, maximum.valeur)} unite="rép." couleur={couleur} />
              </div>
              <Puces options={[{ cle: 'oui', label: '+1 rép. une série sur deux' }]} valeur={unSurDeux ? 'oui' : null} onChange={() => setUnSurDeux((u) => !u)} couleur={couleur} />
              <Chrono4090 reps={reps} setReps={setRepsChoisies} repsInitial={calcul} max={maximum.valeur} unSurDeux={unSurDeux} couleur={couleur}
                onNoter={(series, moyenne) => ajouter({ module_id: moduleId, series, valeur: moyenne, unite: 'reps', charge_kg: null, note: NOTE_4090 })} />
              <Depliable titre="Comment marche le 40/90, et comment progresser ?" couleur={couleur}><Explication4090 /></Depliable>
            </>
          );
        }
      }
      contenu = (
        <>
          {variantes.length > 1 && !defaut && <Puces options={variantes} valeur={choix} onChange={setVariante} couleur={couleur} />}
          {corps}
          {blocAlternance}
        </>
      );
    }
    const tenueMax = mode !== 'reps' && etape !== 'decouverte' ? meilleureTenue(perfs) : null;
    contenu = (
      <>
        {contenu}
        {tenueMax !== null && (
          <p style={{ ...texteDiscret, margin: '8px 0 0' }}><Trophy size={13} color={couleur} style={{ verticalAlign: -2 }} /> Ta meilleure tenue : <strong style={{ color: COULEURS.texte }}>{duree(tenueMax)}</strong></p>
        )}
        {regressionOk}
      </>
    );
  }

  if (famille === 'figures') {
    const tenue = meilleureTenue(perfs);
    const choixFig = genre ?? (etape === 'rythme' ? 'record' : 'maintien');
    contenu = (
      <>
        {ok && <Puces options={[{ cle: 'maintien', label: 'Séries de maintien' }, { cle: 'record', label: 'Ma meilleure tenue' }, { cle: 'libre', label: 'À ma façon' }]} valeur={choixFig} onChange={setGenre} couleur={couleur} />}
        <p style={{ ...texteCorps, margin: 0 }}>{etape === 'decouverte'
          ? 'Tentatives courtes, en début de bloc, quand tu es frais. Cherche la bonne position avant la durée.'
          : choixFig === 'maintien'
            ? 'Séries de maintien en isométrie, récupération complète entre chaque. Note chaque tenue : ton temps de maintien te fait avancer.'
            : choixFig === 'record'
              ? 'Approche puis dépasse ta meilleure tenue, sans sacrifier la forme. Arrête la série dès que la position se dégrade.'
              : "Comme tu le sens aujourd'hui, en gardant une position propre."}</p>
        {tenue !== null && etape !== 'decouverte' && (
          <p style={{ ...texteDiscret, margin: '8px 0 0' }}><Trophy size={13} color={couleur} style={{ verticalAlign: -2 }} /> Ta meilleure tenue : <strong style={{ color: COULEURS.texte }}>{duree(tenue)}</strong></p>
        )}
        {regressionOk}
      </>
    );
  }

  if (famille === 'locomotion') {
    const choixLoco = genre ?? (etape === 'rythme' ? 'blocs' : 'etapes');
    contenu = (
      <>
        {ok && <Puces options={[{ cle: 'etapes', label: 'Étape par étape' }, { cle: 'blocs', label: 'Blocs au métronome' }, { cle: 'shaker', label: 'Shaker' }]} valeur={choixLoco} onChange={setGenre} couleur={couleur} />}
        {(!ok || choixLoco === 'etapes') && FAIA[etape].map((f) => (
          <p key={f.titre} style={{ ...texteCorps, margin: '0 0 6px' }}><strong style={{ color: couleur }}>{f.titre}</strong> · {f.texte}</p>
        ))}
        {ok && choixLoco === 'shaker' && (
          <div style={{ margin: '8px 0 4px' }}>
            <BoutonSecondaire couleur={couleur} href={`/mentorship/outils/locomotion?bpm=${METRONOME_BPM}&ajouter=${encodeURIComponent(exercice.nom)}`}>
              <Shuffle size={14} /> Ajouter à mon Shaker
            </BoutonSecondaire>
            <p style={{ ...texteDiscret, margin: '6px 0 0' }}>Dans le Shaker, seulement des mouvements isolés et maîtrisés.</p>
          </div>
        )}
        {ok && choixLoco === 'blocs' && <BlocLocomotion couleur={couleur} />}
      </>
    );
  }

  if (famille === 'connexion') {
    contenu = <p style={{ ...texteCorps, margin: 0 }}>{etape === 'decouverte'
      ? 'Découvre le jeu sans pression : prends le temps de comprendre ce qui est demandé.'
      : "Un temps de travail concentré, puis récupère avant l'exercice suivant. Rien ne te presse : ton focus et ton adresse comptent."}</p>;
  }

  // Sans cadre ni titre : la consigne du jour est déjà sur la ligne de l'exercice.
  void entete;
  return (
    <div>
      {rappelQuestion}{contenu}{verrou}
      {dernier && !due && <div style={{ marginTop: 8 }}><LienDiscret onClick={() => setQuestion('ouverte')}>Mon ressenti</LienDiscret></div>}
    </div>
  );
}

// --- Séance test des maximums (toutes les 3 semaines, par exercice) ---
const CLE_REPORT_TEST = 'mentorat-test-max-reporte';

// 40/90 sans maximum connu : on le trouve ici, avant de lancer le format.
function TrouverMax({ moduleId, couleur, onNoter }: { moduleId: string; couleur: string; onNoter: ReturnType<typeof usePerfs>['ajouter'] }) {
  const [valeur, setValeur] = useState('');
  const [echec, setEchec] = useState(false);
  return (
    <div>
      <p style={{ ...texteCorps, margin: '0 0 8px' }}><strong>D'abord, trouve ton maximum.</strong> Bien échauffé, une seule série : le plus de répétitions propres possible. Ton 40/90 se calcule ensuite tout seul (40 % de ce maximum).</p>
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <input type="number" inputMode="numeric" min={1} max={500} value={valeur} onChange={(ev) => setValeur(ev.target.value)} placeholder="Rép." aria-label="Mon maximum, en répétitions"
          style={{ width: 76, fontSize: 15, padding: '8px 10px', borderRadius: 10, border: `1px solid ${COULEURS.bordure}`, background: 'rgba(255,255,255,0.06)', color: COULEURS.texte }} />
        <span style={{ fontSize: 12.5, color: COULEURS.texteAtt }}>rép.</span>
        <BoutonSecondaire couleur={couleur} onClick={async () => {
          const v = Math.round(parseFloat(valeur.replace(',', '.')));
          if (!(v >= 1 && v <= 500)) return;
          demarrerChronoSeance();
          setEchec(!(await onNoter({ module_id: moduleId, series: 1, valeur: v, unite: 'reps', charge_kg: null, test_max: true })));
        }}>Noter mon maximum</BoutonSecondaire>
      </span>
      {echec && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: '#FF6B6B' }}>Ton maximum n&apos;a pas pu être enregistré. Réessaie dans un instant.</p>}
    </div>
  );
}

export function SeanceTestMax({ elements }: { elements: ElementSeance[] }) {
  const { etapeDe } = useFormats();
  const { parModule, ajouter } = usePerfs();
  const [ouvert, setOuvert] = useState(false);
  const [reporte, setReporte] = useState(false);
  const [valeurs, setValeurs] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, number>>({});
  useEffect(() => {
    try { setReporte(localStorage.getItem(CLE_REPORT_TEST) === jourParis(new Date().toISOString())); } catch { /* idem */ }
  }, []);

  // Exercices connus (💪) de force, mobilité ou figures : maximum de
  // répétitions, ou de temps de maintien pour les tenues. Proposé si le
  // dernier test date de 3 semaines ou plus (ou jamais testé).
  const dernierTestDe = (moduleId: string) => (parModule.get(moduleId) ?? []).filter((p: Perf) => p.test_max).map((p) => p.cree_le).sort().pop() ?? null;
  const aTester = elements.filter((e) => {
    const f = familleFormat(e.moduleId, e.exercice.theme, e.recuperation);
    if (f !== 'force' && f !== 'mobilite' && f !== 'figures') return false;
    if (etapeDe(e.moduleId) === 'decouverte') return false;
    return testMaxDu(dernierTestDe(e.moduleId)) || notes[e.moduleId] !== undefined;
  });
  if (aTester.length === 0 || reporte) return null;
  const dejaTeste = aTester.some((e) => dernierTestDe(e.moduleId) && notes[e.moduleId] === undefined);

  return (
    <div style={{ margin: '4px 0 10px' }}>
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
        <Trophy size={18} color={CHARTE.cyan} style={{ flexShrink: 0 }} />
        <span style={{ fontSize: 13.5, color: CHARTE.cyan, fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}>
          {dejaTeste ? `Refaire ma séance test des maximums (plus de ${JOURS_ENTRE_TESTS / 7} semaines)` : 'Séance test des maximums'}
        </span>
        <ChevronDown size={16} color={CHARTE.cyan} style={{ marginLeft: 6, flexShrink: 0, transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>
      {ouvert && (
        <div style={{ marginTop: 12 }}>
          <p style={texteDiscret}>Bien échauffé et reposé : une seule tentative par exercice, le plus de répétitions <strong style={{ color: COULEURS.texte }}>propres</strong> possible, ou la tenue la plus longue en gardant une position <strong style={{ color: COULEURS.texte }}>propre</strong>. Au moins 3 minutes de récupération entre deux exercices. Tes maximums de répétitions servent à calculer ton 40/90.</p>
          {aTester.map((e) => { const m = modeSuivi(e.moduleId, e.exercice.critereValidation); const unite = m === 'reps' ? 'rép.' : m === 'tenue' ? 's' : 'min'; return (
            <div key={e.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 0', borderTop: `1px solid ${CHARTE.bleuInterface}` }}>
              <span style={{ fontSize: 13.5, color: COULEURS.texte, flex: '1 1 150px', minWidth: 0 }}>{e.exercice.nom}</span>
              {notes[e.moduleId] !== undefined ? (
                <span style={{ fontSize: 13, color: CHARTE.vert, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Check size={14} /> {m === 'reps' ? `${notes[e.moduleId]} rép.` : duree(notes[e.moduleId])}</span>
              ) : (
                <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                  <input type="number" inputMode="decimal" min={1} max={m === 'temps' ? 60 : 500} step={m === 'temps' ? 0.5 : 1} value={valeurs[e.moduleId] ?? ''} onChange={(ev) => setValeurs((v) => ({ ...v, [e.moduleId]: ev.target.value }))}
                    placeholder={unite === 'rép.' ? 'Rép.' : unite === 's' ? 'Sec.' : 'Min.'} aria-label={`Maximum en ${e.exercice.nom}, en ${unite === 'rép.' ? 'répétitions' : unite === 's' ? 'secondes' : 'minutes'}`}
                    style={{ width: 76, fontSize: 15, padding: '8px 10px', borderRadius: 10, border: `1px solid ${CHARTE.bleuInterface}`, background: 'rgba(255,255,255,0.06)', color: COULEURS.texte }} />
                  <span style={{ fontSize: 12.5, color: COULEURS.texteAtt, minWidth: 26 }}>{unite}</span>
                  <BoutonSecondaire couleur={CHARTE.cyan} onClick={async () => {
                    const brut = parseFloat((valeurs[e.moduleId] ?? '').replace(',', '.'));
                    const v = m === 'temps' ? Math.round(brut * 60) : Math.round(brut);
                    if (!(v >= 1 && v <= (m === 'reps' ? 500 : 3600))) return;
                    if (await ajouter({ module_id: e.moduleId, series: 1, valeur: v, unite: m === 'reps' ? 'reps' : 'sec', charge_kg: null, test_max: true })) setNotes((n) => ({ ...n, [e.moduleId]: v }));
                  }}>Noter</BoutonSecondaire>
                </span>
              )}
            </div>
          ); })}
          <div style={{ marginTop: 6 }}>
            <LienDiscret onClick={() => { setReporte(true); try { localStorage.setItem(CLE_REPORT_TEST, jourParis(new Date().toISOString())); } catch { /* idem */ } }}>Pas aujourd'hui</LienDiscret>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Circuit de la séance ---
// Enchaîne les exercices donnés (3 à 5) dans l'ordre de la séance ; un tour =
// tous les exercices, puis 3 min de récupération. 3 à 5 tours par défaut.
const COULEUR_CIRCUIT = '#029FD6';

// detail : contenu d'un exercice du circuit (vidéo, suivi), affiché sous son nom quand on le touche.
export function CircuitSeance({ elements, edition, ouvertParDefaut, onChoisir, detail, titre = 'Circuit' }: {
  elements: ElementSeance[]; edition?: ReactNode; ouvertParDefaut?: boolean;
  onChoisir?: (e: ElementSeance) => void; detail?: (e: ElementSeance) => ReactNode; titre?: string;
}) {
  const { techniqueOk } = useFormats();
  const { ajouter } = usePerfs();
  const bip = useBip();
  const [ouvert, setOuvert] = useState(!!ouvertParDefaut);
  const [objectif, setObjectif] = useState<'3' | '4' | '5'>(String(TOURS_MIN) as '3');
  const [ajustes, setAjustes] = useState<Record<string, number>>({});
  const [tours, setTours] = useState(0);
  const [finRecup, setFinRecup] = useState<number | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [enregistre, setEnregistre] = useState<number | null>(null);

  useEffect(() => {
    if (finRecup === null) return;
    const t = setInterval(() => setMaintenant(Date.now()), 250);
    return () => clearInterval(t);
  }, [finRecup]);
  const restant = finRecup === null ? 0 : Math.max(0, Math.ceil((finRecup - maintenant) / 1000));
  useEffect(() => {
    if (finRecup !== null && restant === 0) {
      bip('fin');
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* indisponible */ }
      setFinRecup(null);
    }
  }, [restant, finRecup]); // eslint-disable-line react-hooks/exhaustive-deps

  const exercices = elements.filter((e) => !e.recuperation).map((e) => {
    const base = baseCircuit(e.moduleId, e.exercice.critereValidation, modeSuivi(e.moduleId, e.exercice.critereValidation));
    return { e, base, valeur: ajustes[e.moduleId] ?? base.valeur };
  });
  if (exercices.length < MIN_EXERCICES_CIRCUIT) return null;
  const nbObjectif = Number(objectif);

  function tourTermine() {
    demarrerChronoSeance();
    setTours((t) => t + 1);
    setEnregistre(null);
    setMaintenant(Date.now());
    setFinRecup(Date.now() + RECUP_TOUR_SEC * 1000);
  }
  async function noter() {
    const n = tours;
    for (const { e, base, valeur } of exercices) {
      if (base.unite === 'm') continue; // distance : pas de suivi chiffré pour l'instant
      await ajouter({ module_id: e.moduleId, series: n, valeur, unite: base.unite, charge_kg: null, note: NOTE_CIRCUIT });
    }
    setEnregistre(n);
    setTours(0);
    setFinRecup(null);
  }
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div style={{ border: `1px solid ${COULEUR_CIRCUIT}66`, borderRadius: 12, marginBottom: 12, background: ouvert ? `${COULEUR_CIRCUIT}0d` : 'transparent' }}>
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 54, padding: '10px 12px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: COULEURS.texte }}>
        <span aria-hidden style={{ flexShrink: 0, width: 30, height: 30, borderRadius: '50%', border: `1.5px solid ${COULEUR_CIRCUIT}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: COULEUR_CIRCUIT }}><Repeat size={16} /></span>
        <span style={{ flexGrow: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{titre}</span>
          <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible }}>{exercices.length} exercices · {objectif} tours{tours > 0 ? ` · tour ${Math.min(tours + 1, 99)} en cours` : ''}</span>
          {!ouvert && <span style={{ display: 'block', fontSize: 12.5, color: COULEURS.texteAtt, marginTop: 4, lineHeight: 1.45 }}>{exercices.map(({ e }) => e.exercice.nom).join(' · ')}</span>}
        </span>
        {ouvert ? <ChevronDown size={18} color={COULEURS.texteFaible} /> : <ChevronRight size={18} color={COULEURS.texteFaible} />}
      </button>

      {ouvert && (
        <div style={{ padding: '0 12px 12px' }}>
          <p style={{ ...texteDiscret, margin: '0 0 10px' }}>Enchaîne ces exercices dans l'ordre, puis {RECUP_TOUR_SEC / 60} min de récupération : c'est un tour.</p>
          <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '0 0 6px' }}>Nombre de tours</p>
          <Puces options={Array.from({ length: TOURS_MAX - TOURS_MIN + 1 }, (_, i) => String(TOURS_MIN + i) as '3' | '4' | '5').map((t) => ({ cle: t, label: `${t} tours` }))}
            valeur={objectif} onChange={setObjectif} couleur={COULEUR_CIRCUIT} />

          <ol style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {exercices.map(({ e, base, valeur }, i) => (
              <li key={e.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', borderTop: i === 0 ? 'none' : `1px solid ${COULEURS.bordure}`, paddingTop: i === 0 ? 0 : 8 }}>
                <button type="button" disabled={!onChoisir} onClick={() => onChoisir?.(e)} aria-label={onChoisir ? `${e.exercice.nom} : vidéo et suivi` : undefined}
                  style={{ flex: '1 1 140px', minWidth: 0, textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: onChoisir ? 'pointer' : 'default', fontFamily: 'inherit' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: COULEURS.texte }}>{i + 1}. {e.exercice.nom}{onChoisir && <Play size={12} color={e.couleur} />}</span>
                  {base.precision && <span style={{ display: 'block', fontSize: 11.5, color: COULEURS.texteFaible }}>{base.precision}</span>}
                </button>
                <Compteur valeur={valeur} initial={base.valeur} min={pasCircuit(base.unite)} pas={pasCircuit(base.unite)} unite={base.unite === 'reps' ? 'rép.' : base.unite === 'm' ? 'm' : 's'} couleur={e.couleur}
                  affichage={(v) => formaterValeur(v, base.unite)}
                  onChange={(v) => setAjustes((a) => ({ ...a, [e.moduleId]: v }))} />
                {detail?.(e) && <div style={{ flexBasis: '100%' }}>{detail(e)}</div>}
              </li>
            ))}
          </ol>
          {edition}

          {finRecup !== null ? (
            <div>
              <Cadran titre={`Récupération après le tour ${tours}`} temps={mmss(restant)} couleur={COULEUR_CIRCUIT} />
              <div style={{ textAlign: 'center' }}><LienDiscret onClick={() => setFinRecup(null)}>Passer la récupération</LienDiscret></div>
            </div>
          ) : (
            <>
              <p style={{ textAlign: 'center', margin: '0 0 8px', fontSize: 14, color: COULEURS.texte }}>
                <strong style={{ color: COULEUR_CIRCUIT, fontSize: 18 }}>{tours}</strong> / {nbObjectif} tours
                {tours >= nbObjectif && <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteAtt, marginTop: 2 }}>Objectif atteint. Un tour de plus si tu en as envie, sinon note-le.</span>}
              </p>
              <BoutonPrincipal onClick={tourTermine}>Tour {tours + 1} terminé</BoutonPrincipal>
            </>
          )}
          {tours > 0 && (
            <div style={{ marginTop: 8 }}>
              <BoutonSecondaire couleur={COULEUR_CIRCUIT} onClick={() => void noter()}>Terminer et noter ({tours} tour{tours > 1 ? 's' : ''})</BoutonSecondaire>
            </div>
          )}
          {enregistre !== null && (
            <p style={{ margin: '10px 0 0', fontSize: 13, color: '#00FF91', fontWeight: 600 }}>✓ Circuit noté : {enregistre} tour{enregistre > 1 ? 's' : ''}.</p>
          )}
        </div>
      )}
    </div>
  );
}

// --- État d'un objectif : deux voyants (Sylvain, 10/12/2026) — rouge pas
// réalisable proprement (on l'isole : régression ou outils), vert réalisable
// proprement (tous les formats). L'élève décide lui-même quand envoyer sa
// vidéo de validation. « pas_encore » en base = mis de côté. ★ = objectif du
// moment. « atteint » (ancien vert maîtrisé) est lu comme vert.
export const MESSAGES_ETAT: Record<EtatObjectif | 'priorite' | 'sans_priorite', string> = {
  pas_encore: 'Mis de côté : il sort de ta séance aménagée. Touche un voyant pour le remettre.',
  difficile: 'Rouge · pas réalisable proprement : il se travaille à part, en début de séance, avec sa régression ou ses outils.',
  realisable: 'Vert · réalisable proprement : il va dans tous les formats.',
  atteint: 'Vert · réalisable proprement : il va dans tous les formats.',
  priorite: '★ Ton objectif du moment : ta séance se construit autour de lui.',
  sans_priorite: 'Ce n\'est plus ton objectif du moment.',
};

export const LIBELLES_ETAT: Record<EtatObjectif, { court: string; couleur: string }> = {
  pas_encore: { court: 'De côté', couleur: '#9AA4B2' },
  difficile: { court: 'Pas réalisable', couleur: '#FF3B3B' },
  realisable: { court: 'Réalisable', couleur: '#00E676' },
  atteint: { court: 'Réalisable', couleur: '#00E676' },
};
export const VOYANTS: EtatObjectif[] = ['difficile', 'realisable'];

// Un voyant lumineux : allumé, il brille ; éteint, verre teinté sombre.
export function styleVoyant(couleur: string, allume: boolean, taille: number): CSSProperties {
  return {
    display: 'inline-block', flexShrink: 0, width: taille, height: taille, borderRadius: '50%', boxSizing: 'border-box',
    background: allume
      ? `radial-gradient(circle at 35% 30%, #ffffffd9 0%, ${couleur} 32%, ${couleur}d0 62%, ${couleur}70 100%)`
      : `radial-gradient(circle at 35% 30%, ${couleur}66 0%, ${couleur}26 45%, #0b0b0b 100%)`,
    border: allume ? `1px solid ${couleur}` : '1px solid #ffffff1f',
    boxShadow: allume
      ? `0 0 ${Math.round(taille * 0.45)}px ${couleur}, 0 0 ${taille}px ${couleur}80, inset 0 -2px 3px rgba(0,0,0,0.3)`
      : 'inset 0 1px 3px rgba(0,0,0,0.85)',
  };
}

// Les deux voyants d'un exercice : le sien est allumé ; au toucher, il
// s'allume et son message s'affiche.
export function Voyants({ moduleId, taille = 26, onMessage, avecLibelles = false }: {
  moduleId: string; taille?: number; onMessage?: (m: string) => void; avecLibelles?: boolean;
}) {
  const { etats, changerEtat, renseignes } = useFormats();
  const etat = renseignes.has(moduleId) ? etats.get(moduleId) : undefined;
  return (
    <span role="group" aria-label="Où j'en suis" style={{ display: 'inline-flex', alignItems: 'center', gap: avecLibelles ? 10 : 6 }}>
      {VOYANTS.map((cle) => {
        const { court, couleur } = LIBELLES_ETAT[cle];
        const allume = etat === cle;
        return (
          <button key={cle} type="button" aria-pressed={allume} aria-label={court} title={court}
            onClick={() => { if (!allume) changerEtat(moduleId, cle); onMessage?.(MESSAGES_ETAT[cle]); }}
            style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 3, background: 'none', border: 'none', padding: avecLibelles ? '2px 0' : 4, minWidth: avecLibelles ? 54 : taille + 8, minHeight: taille + 8, cursor: 'pointer', fontFamily: 'inherit' }}>
            <span style={styleVoyant(couleur, allume, taille)} />
            {avecLibelles && <span style={{ fontSize: 11, color: allume ? COULEURS.texte : COULEURS.texteFaible, fontWeight: allume ? 700 : 500 }}>{court}</span>}
          </button>
        );
      })}
    </span>
  );
}

// ★ objectif du moment (objectifs) et les deux voyants.
export function ControleEtat({ moduleId, avecPriorite = false, taille = 34, onMessage }: {
  moduleId: string; avecPriorite?: boolean; taille?: number; onMessage?: (m: string) => void;
}) {
  const { prioritaires, basculerPrioritaire } = useFormats();
  const prio = prioritaires.has(moduleId);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {avecPriorite && (
        <button type="button" aria-pressed={prio} aria-label={prio ? 'Mon objectif du moment (toucher pour retirer)' : 'En faire mon objectif du moment'}
          title={prio ? 'Mon objectif du moment' : 'En faire mon objectif du moment'}
          onClick={() => { basculerPrioritaire(moduleId); onMessage?.(MESSAGES_ETAT[prio ? 'sans_priorite' : 'priorite']); }}
          style={{ flexShrink: 0, width: taille, height: taille, borderRadius: '50%', cursor: 'pointer', fontSize: taille * 0.47, lineHeight: 1, padding: 0, color: prio ? '#FFC24B' : COULEURS.texteFaible,
            border: `1.5px solid ${prio ? '#FFC24B' : COULEURS.bordure}`, background: prio ? '#FFC24B33' : 'transparent' }}>★</button>
      )}
      <Voyants moduleId={moduleId} taille={Math.round(taille * 0.55)} onMessage={onMessage} />
    </span>
  );
}
