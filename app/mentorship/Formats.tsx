'use client';

// Formats de séance : sous chaque exercice de la séance du jour, le site
// propose une façon de le réaliser, selon l'étape de l'élève sur cet exercice
// (Découverte / Structuré / Rythmé). L'étape vient de son ressenti, demandé
// à la première rencontre avec l'exercice puis régulièrement. Règles et
// textes : lib/mentorship-formats.ts.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Play, Square, Shuffle, Gauge } from 'lucide-react';
import { COULEURS } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { lireObjectif, formaterChrono } from '@/lib/mentorship-chrono';
import {
  etapeDepuisRessenti, questionDue, repsQuaranteNonante, maximumConnu, meilleureTenue, familleFormat, testMaxDu,
  LIBELLES_EXPERIENCE, LIBELLES_SENSATION, LIBELLES_TECHNIQUE, LIBELLES_ETAPE, ZONES_OPPOSEES, FAIA, QUARANTE_NONANTE,
  BLOC_LOCOMOTION_SEC, METRONOME_BPM, JOURS_ENTRE_TESTS,
  type Ressenti, type Experience, type Sensation, type Technique, type Etape,
} from '@/lib/mentorship-formats';
import { usePerfs, modeSuivi, NOTE_4090, type Perf } from './SuiviPerf';
import { useBlocages } from './Blocages';
import type { ElementSeance } from './SeanceDuJour';

// --- Contexte : ressentis de l'élève et zones de mobilité ---
type Ctx = { ressentis: Ressenti[]; ajouter: (r: Omit<Ressenti, 'cree_le'>) => Promise<boolean>; zones: Record<string, string> };
const FormatsContext = createContext<Ctx>({ ressentis: [], ajouter: async () => false, zones: {} });

export function FormatsProvider({ initiaux, zones, children }: { initiaux: Ressenti[]; zones: Record<string, string>; children: ReactNode }) {
  const [ressentis, setRessentis] = useState(initiaux);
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
  return <FormatsContext.Provider value={{ ressentis, ajouter, zones }}>{children}</FormatsContext.Provider>;
}
export function useFormats() { return useContext(FormatsContext); }

// Durée lisible : « 45 s », « 3 min », « 1 min 30 ».
function duree(sec: number): string {
  const t = Math.round(sec);
  if (t < 60) return `${t} s`;
  return t % 60 === 0 ? `${t / 60} min` : `${Math.floor(t / 60)} min ${t % 60}`;
}

const jourParis = (iso: string) => new Date(iso).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
const texte: React.CSSProperties = { fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.55, margin: '0 0 6px' };
const puce = (actif: boolean, couleur: string): React.CSSProperties => ({
  fontSize: 12, padding: '6px 11px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit',
  border: `1px solid ${actif ? couleur : COULEURS.bordure}`, background: actif ? `${couleur}22` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt,
});
const bouton = (couleur: string): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '7px 14px', borderRadius: 999,
  border: `1px solid ${couleur}`, background: `${couleur}1f`, color: COULEURS.texte, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none',
});

const boutonNeutre: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '7px 14px', borderRadius: 999,
  border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', fontFamily: 'inherit',
};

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
        const duree = type === 'clic' ? 0.06 : 0.5;
        gain.gain.setValueAtTime(type === 'clic' ? 0.12 : 0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duree);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duree);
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

// --- Question de ressenti ---
function QuestionRessenti({ moduleId, couleur, deja, onFini }: { moduleId: string; couleur: string; deja: boolean; onFini: () => void }) {
  const { ajouter } = useFormats();
  const [experience, setExperience] = useState<Experience | null>(null);
  const [sensation, setSensation] = useState<Sensation | null>(null);
  const [technique, setTechnique] = useState<Technique | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const complet = !!experience && !!sensation && !!technique;

  async function valider() {
    if (!complet || envoi) return;
    setEnvoi(true);
    setErreur(false);
    const ok = await ajouter({ module_id: moduleId, experience: experience!, sensation: sensation!, technique: technique! });
    setEnvoi(false);
    if (ok) onFini(); else setErreur(true);
  }

  const ligne = <T extends string>(titre: string, table: Record<T, string>, valeur: T | null, fixer: (v: T) => void) => (
    <div style={{ marginBottom: 10 }}>
      <p style={{ fontSize: 12, color: COULEURS.texteFaible, fontWeight: 600, margin: '0 0 5px' }}>{titre}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(Object.keys(table) as T[]).map((k) => (
          <button key={k} type="button" aria-pressed={valeur === k} onClick={() => fixer(k)} style={puce(valeur === k, couleur)}>{table[k]}</button>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <p style={{ ...texte, color: COULEURS.texte, fontWeight: 600 }}>
        {deja ? 'Où en es-tu sur ce mouvement ?' : 'Avant de commencer : ce mouvement, tu le connais ?'}
      </p>
      <p style={{ ...texte, fontSize: 12 }}>Tes réponses servent à te proposer la bonne façon de le travailler. La qualité d'abord : il n'y a pas de mauvaise réponse.</p>
      {ligne('Ce mouvement', LIBELLES_EXPERIENCE, experience, setExperience)}
      {ligne('Mon ressenti', LIBELLES_SENSATION, sensation, setSensation)}
      {ligne('Ma technique', LIBELLES_TECHNIQUE, technique, setTechnique)}
      {erreur && <p style={{ fontSize: 12, color: '#ff6b6b', margin: '0 0 8px' }}>Ta réponse n'a pas pu être enregistrée. Réessaie dans un instant.</p>}
      <button type="button" onClick={valider} disabled={!complet || envoi} style={{ ...bouton(couleur), opacity: complet ? 1 : 0.45, cursor: complet && !envoi ? 'pointer' : 'default' }}>
        {envoi ? 'Enregistrement…' : 'Voir mon format'}
      </button>
    </div>
  );
}

// --- Minuteur 40/90 : une série toutes les 90 s, 10 fois, sans jamais s'arrêter ---
function Chrono4090({ reps, unSurDeux, couleur, onTerminer }: { reps: number; unSurDeux: boolean; couleur: string; onTerminer: (series: number) => void }) {
  const { intervalleSec, series } = QUARANTE_NONANTE;
  const bip = useBip();
  const [debut, setDebut] = useState<number | null>(null);
  const [maintenant, setMaintenant] = useState(Date.now());
  const [fini, setFini] = useState<number | null>(null);
  const dernierTour = useRef(0);
  useEcranAllume(debut !== null && fini === null);

  const ecoule = debut ? Math.floor((maintenant - debut) / 1000) : 0;
  const tour = Math.min(series, Math.floor(ecoule / intervalleSec) + 1);
  const restant = intervalleSec - (ecoule % intervalleSec);
  // Une répétition de plus une série sur deux (les séries paires).
  const repsTour = (t: number) => reps + (unSurDeux && t % 2 === 0 ? 1 : 0);

  useEffect(() => {
    if (debut === null || fini !== null) return;
    const t = setInterval(() => setMaintenant(Date.now()), 250);
    return () => clearInterval(t);
  }, [debut, fini]);

  useEffect(() => {
    if (debut === null || fini !== null) return;
    if (ecoule >= intervalleSec * series) { bip('fin'); setFini(series); return; }
    if (tour !== dernierTour.current) { dernierTour.current = tour; bip(); }
  }, [ecoule, tour, debut, fini]); // eslint-disable-line react-hooks/exhaustive-deps

  if (fini !== null) {
    return (
      <div style={{ marginTop: 8 }}>
        <p style={{ ...texte, color: '#00FF91', fontWeight: 600 }}>{fini} série{fini > 1 ? 's' : ''} faite{fini > 1 ? 's' : ''}{unSurDeux ? ` (${reps} et ${reps + 1} rép. en alternance)` : ` de ${reps} rép.`}.</p>
        <button type="button" onClick={() => onTerminer(fini)} style={bouton(couleur)}>Noter dans mon suivi</button>
      </div>
    );
  }
  if (debut === null) {
    return (
      <button type="button" onClick={() => { dernierTour.current = 0; setDebut(Date.now()); setMaintenant(Date.now()); }} style={{ ...bouton(couleur), marginTop: 4 }}>
        <Play size={14} /> Lancer le 40/90
      </button>
    );
  }
  return (
    <div style={{ marginTop: 8, border: `1px solid ${couleur}`, borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
      <p style={{ margin: 0, fontSize: 12, color: COULEURS.texteFaible, letterSpacing: 0.6, textTransform: 'uppercase', fontWeight: 700 }}>Série {tour} / {series} · {repsTour(tour)} rép.</p>
      <p style={{ margin: '4px 0', fontSize: 40, fontWeight: 700, color: COULEURS.texte, fontVariantNumeric: 'tabular-nums' }}>{formaterChrono(restant)}</p>
      <p style={{ ...texte, fontSize: 12 }}>Fais tes {repsTour(tour)} répétitions dès le bip, puis récupère jusqu'au suivant.</p>
      <button type="button" onClick={() => setFini(Math.max(1, tour - (restant > intervalleSec - 5 ? 1 : 0)))} style={{ ...boutonNeutre, marginTop: 4 }}>
        <Square size={13} /> Arrêter
      </button>
    </div>
  );
}

// --- Bloc de Locomotion : 3 min non-stop au métronome, puis récupération ---
function BlocLocomotion({ couleur }: { couleur: string }) {
  const bip = useBip();
  const [phase, setPhase] = useState<'pret' | 'bloc' | 'recup'>('pret');
  const [debut, setDebut] = useState(0);
  const [maintenant, setMaintenant] = useState(Date.now());
  const [blocs, setBlocs] = useState(0);
  useEcranAllume(phase !== 'pret');
  const ecoule = Math.floor((maintenant - debut) / 1000);

  useEffect(() => {
    if (phase === 'pret') return;
    const t = setInterval(() => {
      setMaintenant(Date.now());
      if (phase === 'bloc') bip('clic'); // métronome : un clic par seconde = 60 BPM
    }, (60 / METRONOME_BPM) * 1000);
    return () => clearInterval(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === 'bloc' && ecoule >= BLOC_LOCOMOTION_SEC) {
      bip('fin');
      setBlocs((b) => b + 1);
      setPhase('recup');
      setDebut(Date.now());
      setMaintenant(Date.now());
    }
  }, [ecoule, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const lancer = () => { setPhase('bloc'); setDebut(Date.now()); setMaintenant(Date.now()); bip(); };
  return (
    <div style={{ marginTop: 8, border: `1px solid ${phase === 'pret' ? COULEURS.bordure : couleur}`, borderRadius: 12, padding: '12px 14px' }}>
      {phase === 'pret' && (
        <>
          <p style={{ ...texte, fontSize: 12 }}>Bloc de {BLOC_LOCOMOTION_SEC / 60} minutes non-stop, métronome à {METRONOME_BPM} BPM. Un clic par seconde : cale ton mouvement dessus, sans accélérer.</p>
          <button type="button" onClick={lancer} style={bouton(couleur)}><Play size={14} /> Lancer un bloc</button>
        </>
      )}
      {phase === 'bloc' && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: COULEURS.texteFaible, letterSpacing: 0.6, textTransform: 'uppercase', fontWeight: 700 }}>Bloc {blocs + 1} · métronome {METRONOME_BPM} BPM</p>
          <p style={{ margin: '4px 0', fontSize: 40, fontWeight: 700, color: COULEURS.texte, fontVariantNumeric: 'tabular-nums' }}>{formaterChrono(Math.max(0, BLOC_LOCOMOTION_SEC - ecoule))}</p>
          <button type="button" onClick={() => { setPhase('recup'); setDebut(Date.now()); setMaintenant(Date.now()); setBlocs((b) => b + 1); }} style={boutonNeutre}><Square size={13} /> Arrêter le bloc</button>
        </div>
      )}
      {phase === 'recup' && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#029FD6', letterSpacing: 0.6, textTransform: 'uppercase', fontWeight: 700 }}>Récupération · {blocs} bloc{blocs > 1 ? 's' : ''} fait{blocs > 1 ? 's' : ''}</p>
          <p style={{ margin: '4px 0', fontSize: 32, fontWeight: 700, color: COULEURS.texteAtt, fontVariantNumeric: 'tabular-nums' }}>{formaterChrono(ecoule)}</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={lancer} style={bouton(couleur)}><Play size={14} /> Bloc suivant</button>
            <button type="button" onClick={() => setPhase('pret')} style={boutonNeutre}>Terminer</button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Explication du 40/90 (principe et progression) ---
function Explication4090() {
  const points = [
    ['Ton point de départ', "Ton maximum : le plus de répétitions propres que tu fais en une seule série. 40 % de ce maximum, c'est ton nombre de répétitions par série. C'est volontairement peu : chaque répétition reste propre, même quand la fatigue s'installe."],
    ['Le déroulé', "Un bip toutes les 90 secondes : tu fais tes répétitions, puis tu récupères jusqu'au bip suivant. Le chrono ne s'arrête jamais : plus tu mets de temps à faire tes répétitions, moins tu récupères. 10 fois de suite."],
    ["L'esprit", "Jamais d'échec. Tu accumules beaucoup de répétitions de qualité sans t'épuiser : c'est ce volume propre qui construit ta force."],
    ['Pour progresser', "Quand tes 10 séries passent facilement et proprement, ajoute une répétition par série à la séance suivante (avec le bouton +). Si une répétition de plus à chaque série, c'est trop dur à tenir, ajoute-la une série sur deux. Et si une série devient difficile, garde le même nombre la fois d'après."],
    ['La règle', "Ajuste toujours le volume à la difficulté : le volume sert la qualité, jamais l'inverse."],
    ['Pour aller plus loin', "Tu peux enchaîner un exercice composé juste après tes répétitions, dans les mêmes 90 secondes : une version plus facile du même mouvement, prise dans ta chaîne de progression."],
    ['Ton maximum évolue', 'Toutes les 3 semaines, la séance test mesure ton nouveau maximum : tes 40 % montent avec lui.'],
  ];
  return (
    <div style={{ borderLeft: `3px solid ${COULEURS.bordure}`, paddingLeft: 10, margin: '0 0 8px' }}>
      {points.map(([titre, t]) => (
        <p key={titre} style={{ ...texte, fontSize: 12 }}><strong style={{ color: COULEURS.texte }}>{titre} :</strong> {t}</p>
      ))}
    </div>
  );
}

// --- Format proposé sous un exercice de la séance ---
type Variante = 'libre' | 'series' | 'quarante';

export function FormatExercice({ element, autres }: { element: ElementSeance; autres: ElementSeance[] }) {
  const { ressentis, zones } = useFormats();
  const { parModule, ajouter } = usePerfs();
  const { regressions } = useBlocages();
  const { moduleId, exercice, couleur } = element;
  const famille = familleFormat(moduleId, exercice.theme, element.recuperation);
  const perfs = parModule.get(moduleId) ?? [];
  const reponses = ressentis.filter((r) => r.module_id === moduleId);
  const dernier = reponses[0] ?? null;
  const jours = useMemo(() => perfs.map((p) => jourParis(p.cree_le)), [perfs]);
  const [modifier, setModifier] = useState(false);
  const [variante, setVariante] = useState<Variante | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [repsChoisies, setRepsChoisies] = useState<number | null>(null);
  const [unSurDeux, setUnSurDeux] = useState(false);
  const [questionOuverte, setQuestionOuverte] = useState(false);
  const [explication, setExplication] = useState(false);
  if (famille === 'recuperation') return null;

  const due = modifier || questionDue(reponses, jours);
  const etape: Etape = etapeDepuisRessenti(dernier);
  const mode = modeSuivi(moduleId, exercice.critereValidation);
  const objectif = lireObjectif(exercice.critereValidation);
  const etapeAvant = regressions[moduleId]?.[0] ?? null; // exercice composé / version plus facile
  const maximum = maximumConnu(perfs);

  const cadre = (contenu: ReactNode) => (
    <div style={{ marginTop: 12, borderTop: `1px dashed ${COULEURS.bordure}`, paddingTop: 10 }}>{contenu}</div>
  );
  if (due) {
    // Repliée par défaut (sauf demande de l'élève) : une ligne courte plutôt
    // qu'un formulaire sous chaque exercice, pour ne pas noyer la séance.
    if (!modifier && !questionOuverte) {
      return cadre(
        <button type="button" onClick={() => setQuestionOuverte(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
          <Gauge size={14} color={couleur} />
          <span style={{ fontSize: 12.5, color: COULEURS.texte }}>{dernier ? 'Où en es-tu sur ce mouvement ?' : 'Ce mouvement, tu le connais ?'}</span>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: couleur, fontWeight: 600, whiteSpace: 'nowrap' }}>Répondre ▾</span>
        </button>,
      );
    }
    return cadre(<QuestionRessenti moduleId={moduleId} couleur={couleur} deja={!!dernier} onFini={() => { setModifier(false); setQuestionOuverte(false); setVariante(null); }} />);
  }

  const entete = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
      <Gauge size={14} color={couleur} />
      <span style={{ fontSize: 11, color: couleur, letterSpacing: 0.8, fontWeight: 700, textTransform: 'uppercase' }}>Format · {LIBELLES_ETAPE[etape]}</span>
      <button type="button" onClick={() => setModifier(true)} style={{ marginLeft: 'auto', fontSize: 11.5, color: COULEURS.texteFaible, background: 'none', border: 'none', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>
        Mettre à jour mon ressenti
      </button>
    </div>
  );
  const regressionOk = etapeAvant && (
    <p style={{ ...texte, fontSize: 12 }}>Trop dur aujourd'hui ? Prends « {etapeAvant.nom} » à la place : c'est OK, c'est la version plus facile de ta chaîne de progression.</p>
  );
  const seriesFixes = objectif.series
    ? `${objectif.series} séries${objectif.recupSec ? `, ${duree(objectif.recupSec)} de récupération entre chaque` : objectif.recupLibre ? ', récupération à la demande' : ', récupération complète entre chaque'}`
    : 'Des séries fixes, avec une récupération complète entre chaque';

  // Alternance de deux zones opposées en mobilité, une fois la technique en place.
  const partenaire = famille === 'mobilite' && etape !== 'decouverte' && zones[moduleId] && ZONES_OPPOSEES[zones[moduleId]]
    ? autres.find((a) => a.moduleId !== moduleId && familleFormat(a.moduleId, a.exercice.theme, a.recuperation) === 'mobilite'
        && ZONES_OPPOSEES[zones[moduleId]].includes(zones[a.moduleId])
        && etapeDepuisRessenti(ressentis.find((r) => r.module_id === a.moduleId)) !== 'decouverte')
    : undefined;
  const blocAlternance = partenaire && (
    <p style={{ ...texte, color: COULEURS.texte }}>
      <strong>Alternance :</strong> enchaîne une série de ce mouvement ({zones[moduleId].toLowerCase()}) et une série de « {partenaire.exercice.nom} » ({zones[partenaire.moduleId].toLowerCase()}). L'une récupère pendant que l'autre travaille.
    </p>
  );

  let contenu: ReactNode = null;

  if (famille === 'force' || famille === 'mobilite') {
    const repsPossible = mode === 'reps';
    // Un 40/90 dure 15 minutes : un seul est proposé d'office par séance (le
    // premier exercice qui s'y prête) ; les autres partent en séries, au choix.
    const premier4090 = autres.find((a) => {
      const f = familleFormat(a.moduleId, a.exercice.theme, a.recuperation);
      return (f === 'force' || f === 'mobilite') && modeSuivi(a.moduleId, a.exercice.critereValidation) === 'reps'
        && etapeDepuisRessenti(ressentis.find((r) => r.module_id === a.moduleId)) === 'rythme'
        && maximumConnu(parModule.get(a.moduleId) ?? []) !== null;
    });
    const quaranteDOffice = premier4090?.moduleId === moduleId;
    const choix: Variante = variante ?? (etape === 'rythme' && repsPossible && maximum && quaranteDOffice ? 'quarante' : etape === 'decouverte' ? 'libre' : 'series');
    if (etape === 'decouverte') {
      contenu = <p style={texte}>{famille === 'mobilite'
        ? "Pas de format pour l'instant : découvre le mouvement, une série à la fois, avec tout le temps qu'il faut entre chaque."
        : 'Pas de rythme imposé aujourd\'hui. Fais tes séries à ton rythme, avec des répétitions propres, et arrête la série avant que la forme se dégrade.'}</p>;
    } else {
      const variantes: { cle: Variante; label: string }[] = etape === 'rythme'
        ? [...(repsPossible ? [{ cle: 'quarante' as const, label: '40/90' }] : []), { cle: 'series', label: 'Séries' }, { cle: 'libre', label: 'À ma façon' }]
        : [];
      contenu = (
        <>
          {variantes.length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {variantes.map((v) => <button key={v.cle} type="button" aria-pressed={choix === v.cle} onClick={() => setVariante(v.cle)} style={puce(choix === v.cle, couleur)}>{v.label}</button>)}
            </div>
          )}
          {choix === 'libre' && <p style={texte}>Comme tu le sens aujourd'hui, en gardant la qualité de chaque répétition.</p>}
          {choix === 'series' && <p style={texte}>{seriesFixes}. Pas d'enchaînement imposé : la qualité d'abord.</p>}
          {choix === 'series' && etape === 'rythme' && repsPossible && maximum && !quaranteDOffice && premier4090 && (
            <p style={{ ...texte, fontSize: 12 }}>Un 40/90 dure 15 minutes : un par séance suffit, il t'attend sur « {premier4090.exercice.nom} ». Tu peux aussi le faire ici à la place.</p>
          )}
          {choix === 'quarante' && (!maximum ? (
            <p style={texte}>Pour le 40/90, il faut connaître ton maximum : fais la séance test (en haut de ta séance) ou note une série au maximum dans ton suivi. En attendant : {seriesFixes.toLowerCase()}.</p>
          ) : (() => {
            const calcul = repsQuaranteNonante(maximum.valeur);
            const reps = repsChoisies ?? calcul;
            const plusMoins = (d: number) => setRepsChoisies(Math.min(Math.max(1, reps + d), Math.max(1, maximum.valeur)));
            return (
              <>
                <p style={{ ...texte, color: COULEURS.texte }}>
                  <strong>40/90 :</strong> {reps} répétition{reps > 1 ? 's' : ''} toutes les 90 secondes, 10 fois. Le chrono ne s'arrête jamais : le temps de tes répétitions compte dans les 90 secondes.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: COULEURS.texteFaible }}>Répétitions par série :</span>
                  <button type="button" aria-label="Une répétition de moins" onClick={() => plusMoins(-1)} style={{ ...puce(false, couleur), padding: '2px 10px' }}>−</button>
                  <strong style={{ fontSize: 14, color: COULEURS.texte, minWidth: 18, textAlign: 'center' }}>{reps}</strong>
                  <button type="button" aria-label="Une répétition de plus" onClick={() => plusMoins(1)} style={{ ...puce(false, couleur), padding: '2px 10px' }}>+</button>
                  <button type="button" aria-pressed={unSurDeux} onClick={() => setUnSurDeux((u) => !u)} style={puce(unSurDeux, couleur)}>+1 une série sur deux</button>
                  {reps !== calcul && <button type="button" onClick={() => setRepsChoisies(null)} style={{ fontSize: 11.5, color: COULEURS.texteFaible, background: 'none', border: 'none', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>revenir à {calcul}</button>}
                </div>
                <button type="button" onClick={() => setExplication((x) => !x)} aria-expanded={explication}
                  style={{ fontSize: 12, color: couleur, background: 'none', border: 'none', padding: 0, margin: '0 0 6px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                  {explication ? '▴' : '▾'} Comment marche le 40/90, et comment progresser ?
                </button>
                {explication && <Explication4090 />}
                <p style={{ ...texte, fontSize: 12 }}>
                  40 % de ton maximum ({maximum.valeur} rép., {maximum.source === 'test' ? `test du ${new Date(maximum.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}` : 'estimé d\'après ta meilleure série notée : la séance test donnera un vrai maximum'}).
                </p>
                {reps <= 1 && etapeAvant && <p style={texte}>Une seule répétition par série : enchaîne-la directement avec quelques répétitions propres de « {etapeAvant.nom} », dans les mêmes 90 secondes.</p>}
                {reps > 1 && etapeAvant && <p style={texte}>Évolution : quand tes 10 séries passent bien, ajoute quelques répétitions de « {etapeAvant.nom} » juste après les tiennes, dans les mêmes 90 secondes.</p>}
                {note ? <p style={{ ...texte, color: '#00FF91' }}>{note}</p> : (
                  <Chrono4090 reps={reps} unSurDeux={unSurDeux} couleur={couleur} onTerminer={async (series) => {
                    // En alternance, on note la moyenne par série (ex. 4,5 rép.).
                    const pairs = Math.floor(series / 2);
                    const valeur = unSurDeux ? Math.round(((reps * series + pairs) / series) * 10) / 10 : reps;
                    const ok = await ajouter({ module_id: moduleId, series, valeur, unite: 'reps', charge_kg: null, note: NOTE_4090 });
                    setNote(ok ? `Noté : ${series} séries au 40/90 (${unSurDeux ? `${reps} et ${reps + 1}` : reps} rép.).` : "Ta perf n'a pas pu être notée : ajoute-la dans ton suivi.");
                  }} />
                )}
              </>
            );
          })())}
          {blocAlternance}
        </>
      );
    }
    contenu = <>{contenu}{etape !== 'decouverte' && regressionOk}</>;
  }

  if (famille === 'figures') {
    const tenue = meilleureTenue(perfs);
    contenu = (
      <>
        <p style={texte}>{etape === 'decouverte'
          ? 'Tentatives courtes, en début de bloc, quand tu es frais. Cherche la bonne position avant la durée.'
          : etape === 'structure'
            ? "Séries de maintien en isométrie, récupération complète entre chaque. Note chaque tenue : c'est ton temps de maintien qui te fait avancer."
            : 'Objectif du jour : approcher puis dépasser ta meilleure tenue, sans sacrifier la forme. Arrête la série dès que la position se dégrade.'}</p>
        {tenue !== null && etape !== 'decouverte' && <p style={{ ...texte, color: COULEURS.texte }}>Ta meilleure tenue : <strong>{duree(tenue)}</strong></p>}
        {etape !== 'decouverte' && regressionOk}
      </>
    );
  }

  if (famille === 'locomotion') {
    const techniqueOk = dernier?.technique === 'propre' && etape !== 'decouverte';
    contenu = (
      <>
        {FAIA[etape].map((f) => (
          <p key={f.titre} style={texte}><strong style={{ color: COULEURS.texte }}>{f.titre} :</strong> {f.texte}</p>
        ))}
        {techniqueOk && (
          <div style={{ margin: '6px 0' }}>
            <a href={`/mentorship/outils/locomotion?bpm=${METRONOME_BPM}&ajouter=${encodeURIComponent(exercice.nom)}`} style={bouton(couleur)}>
              <Shuffle size={14} /> Ajouter ce mouvement à mon Shaker
            </a>
            <p style={{ ...texte, fontSize: 11.5, marginTop: 6 }}>Dans le Shaker, ne mets que des mouvements que tu as isolés et que tu maîtrises techniquement.</p>
          </div>
        )}
        {etape === 'rythme' && <BlocLocomotion couleur={couleur} />}
      </>
    );
  }

  if (famille === 'connexion') {
    contenu = <p style={texte}>{etape === 'decouverte'
      ? 'Découvre le jeu sans pression : pas de chrono, prends le temps de comprendre ce qui est demandé.'
      : "Un temps de travail concentré, puis récupère avant l'exercice suivant. Rien ne te presse : c'est ton focus et ton adresse qui comptent."}</p>;
  }

  return cadre(<>{entete}{contenu}</>);
}

// --- Séance test des maximums (toutes les 3 semaines) ---
const CLE_REPORT_TEST = 'mentorat-test-max-reporte';

export function SeanceTestMax({ elements }: { elements: ElementSeance[] }) {
  const { ressentis } = useFormats();
  const { parModule, ajouter } = usePerfs();
  const [ouvert, setOuvert] = useState(false);
  const [reporte, setReporte] = useState(false);
  const [valeurs, setValeurs] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, number>>({});
  useEffect(() => {
    try { setReporte(localStorage.getItem(CLE_REPORT_TEST) === jourParis(new Date().toISOString())); } catch { /* idem */ }
  }, []);

  // Exercices en répétitions (force, mobilité active) que l'élève connaît déjà.
  const candidats = elements.filter((e) => {
    const f = familleFormat(e.moduleId, e.exercice.theme, e.recuperation);
    if (f !== 'force' && f !== 'mobilite') return false;
    if (modeSuivi(e.moduleId, e.exercice.critereValidation) !== 'reps') return false;
    return etapeDepuisRessenti(ressentis.find((r) => r.module_id === e.moduleId)) !== 'decouverte';
  });
  // Chaque exercice a son propre rythme de test : seuls ceux dont le dernier
  // test date de 3 semaines ou plus (ou jamais testés) sont proposés.
  const dernierTestDe = (moduleId: string) => (parModule.get(moduleId) ?? []).filter((p: Perf) => p.test_max).map((p) => p.cree_le).sort().pop() ?? null;
  const aTester = candidats.filter((e) => testMaxDu(dernierTestDe(e.moduleId)) || notes[e.moduleId] !== undefined);
  const dejaTeste = aTester.some((e) => dernierTestDe(e.moduleId));
  if (aTester.length === 0 || reporte) return null;

  return (
    <div style={{ marginBottom: 16, border: '1px solid #029FD6', borderRadius: 12, padding: '12px 14px', background: 'rgba(2,159,214,0.06)' }}>
      <button type="button" onClick={() => setOuvert((o) => !o)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
        <span style={{ display: 'block', fontSize: 11, color: '#029FD6', letterSpacing: 0.8, fontWeight: 700, textTransform: 'uppercase' }}>Séance test des maximums</span>
        <span style={{ display: 'block', fontSize: 13.5, color: COULEURS.texte, marginTop: 2 }}>
          {dejaTeste ? `Ton dernier test date de plus de ${JOURS_ENTRE_TESTS / 7} semaines` : 'Mesure tes maximums'} : c'est le moment de voir ta progression. {ouvert ? '▴' : '▾'}
        </span>
      </button>
      {ouvert && (
        <div style={{ marginTop: 10 }}>
          <p style={texte}>Bien échauffé et reposé : une seule série par exercice, le plus de répétitions <strong>propres</strong> possible. Ces maximums servent à calculer ton 40/90.</p>
          {aTester.map((e) => (
            <div key={e.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '6px 0' }}>
              <span style={{ fontSize: 13, color: COULEURS.texte, flex: '1 1 140px', minWidth: 0 }}>{e.exercice.nom}</span>
              {notes[e.moduleId] !== undefined ? (
                <span style={{ fontSize: 13, color: '#00FF91' }}>Max : {notes[e.moduleId]} rép.</span>
              ) : (
                <>
                  <input type="number" inputMode="numeric" min={1} max={500} value={valeurs[e.moduleId] ?? ''} onChange={(ev) => setValeurs((v) => ({ ...v, [e.moduleId]: ev.target.value }))}
                    placeholder="Rép." aria-label={`Maximum en ${e.exercice.nom}`}
                    style={{ width: 70, fontSize: 14, padding: '6px 8px', borderRadius: 8, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surfaceForte, color: COULEURS.texte }} />
                  <button type="button" onClick={async () => {
                    const v = parseInt(valeurs[e.moduleId] ?? '', 10);
                    if (!(v >= 1 && v <= 500)) return;
                    if (await ajouter({ module_id: e.moduleId, series: 1, valeur: v, unite: 'reps', charge_kg: null, test_max: true })) setNotes((n) => ({ ...n, [e.moduleId]: v }));
                  }} style={bouton('#029FD6')}>Noter</button>
                </>
              )}
            </div>
          ))}
          <button type="button" onClick={() => { setReporte(true); try { localStorage.setItem(CLE_REPORT_TEST, jourParis(new Date().toISOString())); } catch { /* idem */ } }}
            style={{ marginTop: 8, fontSize: 12, color: COULEURS.texteFaible, background: 'none', border: 'none', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>
            Pas aujourd'hui
          </button>
        </div>
      )}
    </div>
  );
}
