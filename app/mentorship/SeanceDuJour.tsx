'use client';

// « Ma séance du jour » : une séance composée automatiquement à partir des
// objectifs en cours de l'élève (choisis par ArbreCompetences). Pour chaque
// exercice : consigne, objectif de réalisation, vidéo de référence, outils,
// et le suivi chiffré pour noter ce qui a été fait. À la fin, un clic
// consigne la séance dans le journal d'entraînement.
// Durée : 60 min proposées par défaut, simple suggestion. L'essentiel (priorité n° 1) :
// s'il est fait, la séance est réussie.

import { isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Timer, ChevronDown, ChevronRight, Play, PencilLine, Repeat, Info, Check, Plus, X, RotateCcw, Undo2 } from 'lucide-react';
import { useSeancePerso, useModeSeance } from './ajouts-seance';
import { useDebutSeance, remettreChronoSeance } from './chrono-seance';
import { jourParisAujourdhui } from '@/lib/mentorship-engagement';
import { MAX_AJOUTS, CIRCUIT_MIN, CIRCUIT_MAX, DUREES, dureeCircuit, formerBiSets, OPPOSEES, phaseObjectif, LIBELLES_PHASE, ECHAUFFEMENT_ARMURE_MIN, ECHAUFFEMENT_BRANCHES_MIN, slug, sollicitEpaules, OUTIL_EPAULES, estPassif, estEnchainement, regleOutil, ECHAUFFEMENT_GENERAL, type PhaseObjectif } from '@/lib/mentorship-seance';
import { maximumConnu, meilleureTenue, repsQuaranteNonante } from '@/lib/mentorship-formats';
import { lireObjectif } from '@/lib/mentorship-chrono';
import { cibleValidation } from '@/lib/mentorship-validation';
import { baseCircuit } from '@/lib/mentorship-circuit';
import { useBlocages } from './Blocages';
import { familleFormat } from '@/lib/mentorship-formats';
import { phraseDuJour } from '@/lib/mentorship-phrases';
import { XP_PAR_SEANCE, SEANCES_RECOMPENSEES_PAR_SEMAINE } from '@/lib/mentorship-engagement';
import { BoutonCoeur } from './Coeurs';
import { COULEURS, GRADIENT, POLICE_DISPLAY } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import type { ExerciceMentorship } from '@/lib/mentorship-modules';
import { BoutonBlocage } from './Blocages';
import { FormatExercice, CircuitSeance, useFormats, Voyants, styleVoyant, LIBELLES_ETAT, estReussi, type EtatObjectif } from './Formats';
import { BoutonPrincipal } from './ui';
import { cadreNeon, CLASSE_FLUX } from './Espace';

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
import SuiviPerf, { usePerfs, formaterPerf, estAujourdhui, modeSuivi } from './SuiviPerf';
import { encoderNote } from './noteJournalFormat';

// Une seule petite ligne sous le lecteur vidéo (Sylvain, 10/12/2026) : le
// format du jour et l'objectif chiffré, pour ne pas faire d'allers-retours
// entre la vidéo et la séance. Les consignes détaillées restent dans la séance.
export type DetailsVideo = { resume?: string };
export function objectifCourt(critere?: string | null): string | null {
  const c = cibleValidation(critere);
  if (!c) return null;
  const v = c.unite === 'reps' ? `${c.valeur} rép.` : c.valeur >= 60 && c.valeur % 60 === 0 ? `${c.valeur / 60} min` : `${c.valeur} s`;
  return c.series > 1 ? `${c.series} × ${v}` : v;
}
const detailsObjectif = (ex: ExerciceMentorship): DetailsVideo => {
  const o = objectifCourt(ex.critereValidation);
  return { resume: o ? `Objectif : ${o}` : undefined };
};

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
  statut?: 'acquis' | 'en_attente' | 'refuse' | null; // validation dans l'arbre
  ajoute?: boolean; // ajouté par l'élève (« + »)
  outilDe?: string; // outil ou régression au service de cet objectif (moduleId)
  phase?: PhaseObjectif; // objectif : phase de progression
};

export type ProgressionEtape = { titre: string; faits: number; total: number; couleur: string };

// Durée de séance : 60 minutes proposées par défaut, simple suggestion,
// réglable par l'élève (son choix est mémorisé sur l'appareil). Quand elle
// est écoulée, on le signale sans arrêter la séance.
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
    <div style={{ border: `1px solid ${couleur}55`, borderRadius: 12, padding: '10px 12px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <Timer size={20} color={couleur} style={{ flexShrink: 0 }} />
      {debut === null ? (
        <>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" aria-label="Raccourcir la séance" onClick={() => setDuree(DUREE_MAX_MIN - PAS_DUREE_MIN)} style={boutonRond}>−</button>
            <span style={{ minWidth: 58, textAlign: 'center', lineHeight: 1.1 }}>
              <strong style={{ display: 'block', fontSize: 16, color: COULEURS.texte }}>{formaterDuree(DUREE_MAX_MIN)}</strong>
              <span style={{ display: 'block', fontSize: 10.5, color: COULEURS.texteFaible }}>récup incluse</span>
            </span>
            <button type="button" aria-label="Allonger la séance" onClick={() => setDuree(DUREE_MAX_MIN + PAS_DUREE_MIN)} style={boutonRond}>+</button>
          </span>
          <button type="button" onClick={demarrer} style={{ marginLeft: 'auto', background: GRADIENT, color: 'white', border: 'none', borderRadius: 999, padding: '9px 16px', fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>Démarrer</button>
        </>
      ) : fini ? (
        <span style={{ flexGrow: 1, fontSize: 13, color: couleur, fontWeight: 600 }}>Durée prévue atteinte ({formaterDuree(DUREE_MAX_MIN)}). Continue si tu en as envie, et pense à noter ce que tu fais.</span>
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

export default function SeanceDuJour({ elements: elementsPlan, cycle, onChangerCycle, onOuvrirVideo, onFermer, onTheorie, catalogue = [], coeurs = [], progressionEtape, renderLibre, renderEnvoi }: {
  elements: ElementSeance[];
  cycle: InfosCycle | null;
  onChangerCycle: (c: { axe?: any }) => void;
  onOuvrirVideo: (url: string, titre: string, details?: DetailsVideo) => void;
  onFermer: () => void;
  onTheorie?: (moduleId: string) => void;
  catalogue?: ElementSeance[]; // exercices des niveaux ouverts, pour « + »
  coeurs?: ElementSeance[]; // coups de cœur (mode Libre)
  progressionEtape?: ProgressionEtape | null;
  renderLibre?: (e: ElementSeance) => ReactNode; // exercice présenté comme dans l'arbre
  renderEnvoi?: (e: ElementSeance) => ReactNode; // envoi de la vidéo de validation
}) {
  const { parModule } = usePerfs();
  const { techniqueOk, zones, etats, prioritaires, secondaires, renseignes, changerEtat, basculerPrioritaire, basculerSecondaire } = useFormats();
  const perso = useSeancePerso();
  const [mode, setMode, modeChoisi] = useModeSeance();
  // La séance (ajouts, fin de séance) ne s'affiche qu'une fois prête.
  const objectifsDuPlan = elementsPlan.filter((e) => e.essentiel && !e.recuperation);
  const cibleReglee = objectifsDuPlan.every((o) => renseignes.has(o.moduleId))
    && objectifsDuPlan.some((o) => prioritaires.has(o.moduleId) && etats.get(o.moduleId) !== 'pas_encore');
  const [dureeChoisie] = useDureeSeance();
  // Séance = le plan du jour, moins les retraits, plus les ajouts.
  const ajoutes = perso.ajouts
    .map((id) => catalogue.find((c) => c.moduleId === id))
    .filter((c): c is ElementSeance => !!c && !elementsPlan.some((p) => p.moduleId === c.moduleId))
    .map((c) => ({ ...c, bloc: 'Ajoutés', essentiel: false, ajoute: true }));
  const elements = [...elementsPlan.filter((e) => !perso.retraits.includes(e.moduleId)), ...ajoutes];
  const retires = elementsPlan.filter((e) => perso.retraits.includes(e.moduleId));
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
    try { localStorage.setItem('mentorat-seance-terminee', jourParisAujourdhui()); } catch { /* indisponible */ }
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

  // Un seul exercice ouvert à la fois : par défaut le premier pas encore noté.
  const [ouvert, setOuvert] = useState<string | null | undefined>(undefined);
  const exerciceOuvert = ouvert === undefined ? null : ouvert; // rien d'ouvert d'office : lecture claire
  const [prioriteOuverte, setPrioriteOuverte] = useState(false);

  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [formatBloc, setFormatBloc] = useState<'circuit' | 'bisets' | 'unparun' | null>(null);
  let numero = 0;
  const ligne = (e: ElementSeance, opts: { dansFormat?: string; retirable?: boolean; isole?: boolean; defaut?: 'quarante' | 'series' } = {}, cle?: string) => {
    numero += 1;
    const id = cle ? `${e.moduleId}#${cle}` : e.moduleId; // la même carte peut revenir (40/90 puis test)
    return (
      <ExerciceSeance key={id}
        element={e} numero={numero} autres={elements} dansFormat={opts.dansFormat} isole={opts.isole} defaut={opts.defaut}
        fait={!e.recuperation && perfDuJour(e.moduleId).length > 0}
        ouvert={exerciceOuvert === id}
        onBasculer={() => setOuvert(exerciceOuvert === id ? null : id)}
        onRetirer={opts.retirable || e.ajoute ? () => perso.retirer(e.moduleId) : undefined}
        onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie} renderEnvoi={renderEnvoi}
      />
    );
  };
  const titreBloc = (titre: string, couleur: string, detail?: string, num?: number, action?: ReactNode) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '18px 0 8px' }}>
      {num !== undefined && <span style={{ flexShrink: 0, width: 22, height: 22, borderRadius: '50%', background: couleur, color: '#0b0b0b', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>{num}</span>}
      <span style={{ fontSize: num !== undefined ? 13.5 : 11.5, color: couleur, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700 }}>{titre}</span>
      {detail && <span style={{ marginLeft: 'auto', fontSize: 11.5, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{detail}</span>}
      {action && <span style={{ marginLeft: detail ? 0 : 'auto', display: 'inline-flex' }}>{action}</span>}
    </div>
  );
  // Une section de la séance : un cadre, son titre en majuscules (même police
  // partout), ses infos à droite, tout son contenu à l'intérieur.
  // Chaque section se replie en touchant son titre (Sylvain, 10/12/2026).
  const [replies, setReplies] = useState<Record<string, boolean>>({});
  const section = (titre: string, couleur: string, contenu: ReactNode, detail?: string) => {
    const replie = !!replies[titre];
    return (
      <section aria-label={titre} className={CLASSE_FLUX} style={{ ...cadreNeon(couleur), borderRadius: 16, padding: replie ? '12px' : '12px 12px 14px', margin: '16px 0 0' }}>
        <button type="button" aria-expanded={!replie} aria-label={`${titre} : ${replie ? 'déplier' : 'replier'}`} onClick={() => setReplies((r) => ({ ...r, [titre]: !replie }))}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', marginBottom: replie ? 0 : 6, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
          <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 18, color: couleur, textTransform: 'uppercase', letterSpacing: 0.5 }}>{titre}</span>
          {detail && <span style={{ marginLeft: 'auto', fontSize: 12, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{detail}</span>}
          <ChevronDown size={18} color={COULEURS.texteAtt} style={{ flexShrink: 0, marginLeft: detail ? 0 : 'auto', transform: replie ? 'none' : 'rotate(180deg)' }} />
        </button>
        {!replie && contenu}
      </section>
    );
  };
  const liste = (items: ReactNode[]) => <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{items}</div>;

  // Mode Aménagé (méthode de Sylvain, 06/12/2026) :
  //  - échauffement compté dans la séance ;
  //  - chaque objectif selon sa phase : pas encore maîtrisé -> ses outils et
  //    régressions d'abord ; peu de répétitions -> 40/90 ; volume correct ->
  //    bi-set avec un objectif opposé ou une régression. Jamais en circuit ;
  //  - outils et autres exercices : isolés en découverte, en circuit une fois 💪 ;
  //  - s'il reste du temps : compléter avec des outils.
  const { regressions, plusFaciles } = useBlocages();
  // « Encore trop difficile » (Sylvain, 11/12/2026) : par objectif, combien de
  // crans on descend dans la chaîne des versions plus faciles. Gardé sur l'appareil.
  const [crans, setCrans] = useState<Record<string, number>>({});
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('mentorat-regression-crans') ?? '{}'); if (v && typeof v === 'object') setCrans(v); } catch { /* idem */ } }, []);
  const changerCran = (id: string, k: number) => setCrans((c) => {
    const n = { ...c, [id]: Math.max(0, k) };
    if (n[id] === 0) delete n[id];
    try { localStorage.setItem('mentorat-regression-crans', JSON.stringify(n)); } catch { /* idem */ }
    return n;
  });
  const outilsDe = (e: ElementSeance): ElementSeance[] => {
    const liste = [
      ...(e.exercice.outils ?? []).filter((o) => o.videoUrl && !estPassif(o.nom) && !estEnchainement(o.nom) && regleOutil(o.nom) !== 'echauffement' && o.nom !== OUTIL_EPAULES.nom).map((o) => ({ ...o, type: 'outil' as const })),
      ...(regressions[e.moduleId] ?? []).slice(0, 1).map((r) => ({ ...r, type: 'regression' as const })),
      // Outil commun à tous les objectifs qui sollicitent les épaules.
      ...(sollicitEpaules(`${zones[e.moduleId] ?? ''} ${e.exercice.nom}`) ? [{ nom: OUTIL_EPAULES.nom, videoUrl: OUTIL_EPAULES.videoUrl, type: 'outil' as const }] : []),
    ];
    return liste.map((o) => ({
      moduleId: o.nom === OUTIL_EPAULES.nom ? OUTIL_EPAULES.id : `${e.moduleId}::${o.type}::${slug(o.nom)}`,
      exercice: { id: slug(o.nom), nom: o.nom, videoUrl: o.videoUrl, consigne: 'Les repères sont donnés dans la vidéo.', critereValidation: '' } as unknown as ElementSeance['exercice'],
      libelleNiveau: o.nom === OUTIL_EPAULES.nom ? 'Outil · toutes les épaules' : `${o.type === 'outil' ? 'Outil' : 'Régression'} · ${e.exercice.nom}`,
      couleur: e.couleur, brancheJournal: e.brancheJournal, aRetravailler: false, bloc: 'Outils', outilDe: e.moduleId,
    }));
  };
  // Formats choisis par bloc, gardés sur l'appareil.
  type FormatPrincipal = 'quarante' | 'series';
  // Format de l'objectif du moment (Sylvain, 09/12/2026) : rouge → ses outils
  // en circuit d'abord, puis un test en fin de séance ; orange → circuit commun
  // avec ses outils, 40/90 ou séries ; vert → tout est possible (circuit,
  // bi-set avec un autre objectif, 40/90, séries).
  type FormatObjectif = 'test' | 'circuit' | 'quarante' | 'series' | 'bisets';
  const [fmtObjectif, setFmtObjectifEtat] = useState<FormatObjectif | null>(null);
  useEffect(() => { try { const v = localStorage.getItem('mentorat-format-objectif'); if (v === 'test' || v === 'circuit' || v === 'quarante' || v === 'series' || v === 'bisets') setFmtObjectifEtat(v); } catch { /* idem */ } }, []);
  const setFmtObjectif = (f: FormatObjectif) => { setFmtObjectifEtat(f); try { localStorage.setItem('mentorat-format-objectif', f); } catch { /* idem */ } };
  // Format de la suite (les verts restants) : circuit, 40/90 ou séries.
  type FormatSecondairesVolume = 'circuit' | 'quarante' | 'series';
  const [fmtVolume, setFmtVolumeEtat] = useState<FormatSecondairesVolume>('circuit');
  useEffect(() => { try { const v = localStorage.getItem('mentorat-format-secondaires-volume'); if (v === 'circuit' || v === 'quarante' || v === 'series') setFmtVolumeEtat(v); } catch { /* idem */ } }, []);
  // Focus de la séance aménagée (Sylvain, 10/12/2026) : points faibles, objectif du moment, ou les deux.
  type Focus = 'deux' | 'faibles' | 'objectif';
  const [focus, setFocusEtat] = useState<Focus>('deux');
  useEffect(() => { try { const v = localStorage.getItem('mentorat-focus'); if (v === 'deux' || v === 'faibles' || v === 'objectif') setFocusEtat(v); } catch { /* idem */ } }, []);
  const setFocus = (f: Focus) => { setFocusEtat(f); try { localStorage.setItem('mentorat-focus', f); } catch { /* idem */ } };
  // Séance de branches : multi-branches ou spécifique ; formats des points faibles.
  const [typeSeance, setTypeSeanceEtat] = useState<'multi' | 'mono'>('multi');
  const [fmtFaibles, setFmtFaiblesEtat] = useState<'quarante' | 'series' | null>(null);
  const [fmtOutilsFaibles, setFmtOutilsFaiblesEtat] = useState<'series' | 'circuit'>('series');
  useEffect(() => {
    try {
      const a = localStorage.getItem('mentorat-seance-branches'); if (a === 'multi' || a === 'mono') setTypeSeanceEtat(a);
      const b = localStorage.getItem('mentorat-format-faibles'); if (b === 'quarante' || b === 'series') setFmtFaiblesEtat(b);
      const c = localStorage.getItem('mentorat-format-outils-faibles'); if (c === 'series' || c === 'circuit') setFmtOutilsFaiblesEtat(c);
    } catch { /* idem */ }
  }, []);
  const [brancheDeux, setBrancheDeuxEtat] = useState<string | null>(null);
  useEffect(() => { try { setBrancheDeuxEtat(localStorage.getItem('mentorat-seance-branche-2')); } catch { /* idem */ } }, []);
  const setBrancheDeux = (v: string) => { setBrancheDeuxEtat(v); try { localStorage.setItem('mentorat-seance-branche-2', v); } catch { /* idem */ } };
  const setTypeSeance = (v: 'multi' | 'mono') => { setTypeSeanceEtat(v); try { localStorage.setItem('mentorat-seance-branches', v); } catch { /* idem */ } };
  const setFmtFaibles = (v: 'quarante' | 'series') => { setFmtFaiblesEtat(v); try { localStorage.setItem('mentorat-format-faibles', v); } catch { /* idem */ } };
  const setFmtOutilsFaibles = (v: 'series' | 'circuit') => { setFmtOutilsFaiblesEtat(v); try { localStorage.setItem('mentorat-format-outils-faibles', v); } catch { /* idem */ } };
  // Parties retirées de la séance du jour (✕), remises avec ↶ ; oubliées le lendemain.
  const [retraits, setRetraits] = useState<string[]>([]);
  const [aideReglage, setAideReglage] = useState<string | null>(null);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem('mentorat-seance-retraits') ?? 'null'); if (v && v.jour === new Date().toDateString() && Array.isArray(v.parts)) setRetraits(v.parts); } catch { /* idem */ }
  }, []);
  const basculerRetrait = (cle: string) => setRetraits((r) => {
    const n = r.includes(cle) ? r.filter((x) => x !== cle) : [...r, cle];
    try { localStorage.setItem('mentorat-seance-retraits', JSON.stringify({ jour: new Date().toDateString(), parts: n })); } catch { /* idem */ }
    return n;
  });
  const setFmtVolume = (f: FormatSecondairesVolume) => { setFmtVolumeEtat(f); try { localStorage.setItem('mentorat-format-secondaires-volume', f); } catch { /* idem */ } };

  const [detailOuvert, setDetailOuvert] = useState<string | null>(null);
  const [infoVoyant, setInfoVoyant] = useState<{ id: string; texte: string } | null>(null);

  // Choix d'un format : une pastille « Format : 40/90 ▾ » qui déplie les options.
  const [menuFormat, setMenuFormat] = useState<string | null>(null);
  // Choix de format : boutons à allumer, directement visibles (pas de menu déroulant).
  const choix = <T extends string>(label: string, options: [T, string][], valeur: T, onChange: (v: T) => void) => (
    <div style={{ margin: '0 0 8px' }}>
      <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {options.map(([cle, lib]) => (
          <button key={cle} type="button" role="radio" aria-checked={valeur === cle} onClick={() => onChange(cle)}
            style={{ minHeight: 34, padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
              border: `1px solid ${valeur === cle ? '#ff00aa' : COULEURS.bordure}`, background: valeur === cle ? 'rgba(255,0,170,0.18)' : 'transparent', color: valeur === cle ? COULEURS.texte : COULEURS.texteAtt }}>
            {lib}
          </button>
        ))}
      </div>
      {RAPPELS_FORMAT[valeur] && <p style={{ margin: '4px 0 0', fontSize: 12, color: COULEURS.texteFaible, lineHeight: 1.45 }}>{RAPPELS_FORMAT[valeur]}</p>}
    </div>
  );


  // Circuit proposé (3 à 5 exercices) et modifiable dans sa carte : remplacer,
  // retirer, ajouter, revenir à la proposition recommandée.
  const [editionCircuit, setEditionCircuit] = useState<string | null>(null);
  function circuit(base: ElementSeance[], pool: ElementSeance[], place: number) {
    const sansDoublon = (l: ElementSeance[]) => l.filter((e, i) => l.findIndex((x) => x.moduleId === e.moduleId) === i);
    const candidats = sansDoublon([...base, ...pool]);
    const dispoBase = base.filter((e) => !perso.retraits.includes(e.moduleId));
    const dispoPool = sansDoublon(pool).filter((e) => !perso.retraits.includes(e.moduleId) && !dispoBase.some((b) => b.moduleId === e.moduleId));
    const forces = dispoPool.filter((e) => perso.outilsChoisis.includes(e.moduleId));
    const reste = dispoPool.filter((e) => !perso.outilsChoisis.includes(e.moduleId));
    const cible = Math.min(CIRCUIT_MAX, Math.max(CIRCUIT_MIN, place));
    const dans = [...dispoBase, ...forces, ...reste].slice(0, Math.min(CIRCUIT_MAX, Math.max(cible, dispoBase.length + forces.length)));
    const hors = candidats.filter((e) => !dans.some((d) => d.moduleId === e.moduleId));
    const personnalise = candidats.some((e) => perso.retraits.includes(e.moduleId) || perso.outilsChoisis.includes(e.moduleId));
    const plein = dans.length >= CIRCUIT_MAX;
    const bouton: React.CSSProperties = { flexShrink: 0, minWidth: 36, minHeight: 36, borderRadius: '50%', border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' };
    const cleEdition = candidats.map((c) => c.moduleId).join('|');
    const editionOuverte = editionCircuit === cleEdition;
    const edition = (
      <div style={{ borderTop: `1px dashed ${COULEURS.bordure}`, padding: '8px 0 0', margin: '0 0 12px' }}>
        <button type="button" aria-expanded={editionOuverte} onClick={() => setEditionCircuit(editionOuverte ? null : cleEdition)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: '4px 0', color: COULEURS.texteAtt, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
          Modifier le circuit <ChevronDown size={14} style={{ transform: editionOuverte ? 'rotate(180deg)' : 'none' }} />
        </button>
        {editionOuverte && <div style={{ marginTop: 6 }}>
        {dans.map((e) => {
          const suivant = hors.find((h) => !perso.retraits.includes(h.moduleId)) ?? hors[0];
          return (
            <div key={e.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 0' }}>
              <span style={{ flexGrow: 1, minWidth: 0, fontSize: 13, color: COULEURS.texte }}>{e.exercice.nom}</span>
              {suivant && (
                <button type="button" aria-label={`Remplacer ${e.exercice.nom} par ${suivant.exercice.nom}`} title={`Remplacer par ${suivant.exercice.nom}`} style={bouton}
                  onClick={() => { perso.retirer(e.moduleId); perso.choisirOutil(suivant.moduleId); }}><Repeat size={15} /></button>
              )}
              <button type="button" aria-label={`Retirer ${e.exercice.nom} du circuit`} style={bouton} onClick={() => perso.retirer(e.moduleId)}><X size={15} /></button>
            </div>
          );
        })}
        {hors.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {hors.map((o) => (
              <button key={o.moduleId} type="button" disabled={plein} onClick={() => perso.choisirOutil(o.moduleId)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 34, padding: '6px 12px', borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: plein ? COULEURS.texteFaible : COULEURS.texte, fontSize: 12.5, fontWeight: 600, cursor: plein ? 'default' : 'pointer', fontFamily: 'inherit' }}>
                <Plus size={13} /> {o.exercice.nom}
              </button>
            ))}
          </div>
        )}
        {plein && hors.length > 0 && <p style={{ fontSize: 11.5, color: COULEURS.texteFaible, margin: '6px 0 0' }}>{CIRCUIT_MAX} exercices au plus : retires-en un pour en ajouter un autre.</p>}
        {personnalise && (
          <button type="button" onClick={() => perso.reinitialiser(candidats.map((c) => c.moduleId))}
            style={{ display: 'block', marginTop: 8, background: 'none', border: 'none', padding: 0, color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
            Revenir au circuit recommandé
          </button>
        )}
        </div>}
      </div>
    );
    const duree = dans.length >= CIRCUIT_MIN ? dureeCircuit(dans.length, 3) + DUREES.finFormat : dans.length * DUREES.exercice;
    const rendu = dans.length >= CIRCUIT_MIN ? (
      <>
        <CircuitSeance elements={dans} edition={edition} ouvertParDefaut
          onChoisir={(e) => setOuvert(exerciceOuvert === e.moduleId ? null : e.moduleId)}
          detail={(e) => (exerciceOuvert === e.moduleId ? ligne(e, { dansFormat: 'circuit' }) : null)} />
      </>
    ) : (
      <>
        {dans.length > 0 && liste(dans.map((e) => ligne(e, { isole: true, defaut: 'series' })))}
        <div style={{ marginTop: 8 }}>{edition}</div>
      </>
    );
    return { rendu, duree };
  }

  // Mode Aménagé (méthode de Sylvain, 08/12/2026) : l'élève donne l'état de
  // chaque objectif du niveau, puis sa cible (1 principal, 2 secondaires au
  // plus ; elle reste en place tant qu'il ne la change pas). La séance se
  // construit autour du principal :
  //  - pas encore réalisable : ses outils en circuit ; les secondaires dans un
  //    format au choix (séries, 40/90, bi-set) ou en libre ;
  //  - réalisable ou atteint : isolé (40/90 ou séries) ; les secondaires en
  //    circuit, complétés par ses outils.
  // --- Cible : données communes aux questions et à la séance ---
  const objectifsPlan = objectifsDuPlan;
  const etatDe = (e: ElementSeance) => etats.get(e.moduleId) ?? 'pas_encore';
  // « pas_encore » en base = mis de côté : hors séance aménagée.
  const deCote = (o: ElementSeance) => renseignes.has(o.moduleId) && etatDe(o) === 'pas_encore';
  const actifs = objectifsPlan.filter((o) => !deCote(o));
  const principal = actifs.find((o) => prioritaires.has(o.moduleId)) ?? null;
  const secs = actifs.filter((o) => secondaires.has(o.moduleId) && o.moduleId !== principal?.moduleId).slice(0, 2);
  const sansEtat = objectifsPlan.filter((o) => !renseignes.has(o.moduleId));
  const outilsSeance = principal ? [...outilsDe(principal), ...secs.flatMap(outilsDe)].filter((o, k, l) => l.findIndex((x) => x.moduleId === o.moduleId) === k) : [];
  const outilsAEvaluer = outilsSeance.filter((o) => !renseignes.has(o.moduleId));

  const pastille = (actif: boolean, couleur: string): React.CSSProperties => ({ minHeight: 36, padding: '6px 12px', borderRadius: 999, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
    border: `1px solid ${actif ? couleur : COULEURS.bordure}`, background: actif ? `${couleur}2e` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt });
  const lienDiscret: React.CSSProperties = { background: 'none', border: 'none', padding: '4px 0', color: COULEURS.texteAtt, fontSize: 12.5, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' };
  const detailExercice = (o: ElementSeance) => (
    <div style={{ margin: '8px 0 4px', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {o.exercice.videoUrl && (
        <button type="button" onClick={() => onOuvrirVideo(o.exercice.videoUrl, o.exercice.nom, detailsObjectif(o.exercice))}
          style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '6px 14px 6px 10px', borderRadius: 999, border: `1px solid ${o.couleur}`, background: 'transparent', color: COULEURS.texte, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
          <Play size={14} color={o.couleur} fill={o.couleur} /> Regarder la vidéo
        </button>
      )}
      {o.exercice.critereValidation && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texte, lineHeight: 1.5 }}><strong style={{ color: o.couleur }}>Objectif à valider :</strong> {o.exercice.critereValidation}</p>}
      {o.exercice.consigne && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.55 }}>{o.exercice.consigne}</p>}
    </div>
  );
  const voirExercice = (o: ElementSeance) => (
    <button type="button" aria-expanded={detailOuvert === o.moduleId} onClick={() => setDetailOuvert((d) => (d === o.moduleId ? null : o.moduleId))}
      style={{ ...lienDiscret, color: o.couleur, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
      <Play size={13} /> {detailOuvert === o.moduleId ? 'Fermer' : 'Voir l\'exercice'}
    </button>
  );
  const legende = (
    <p style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12, color: COULEURS.texteAtt, margin: '0 0 8px' }}>
      {(['difficile', 'realisable'] as EtatObjectif[]).map((k) => (
        <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={styleVoyant(LIBELLES_ETAT[k].couleur, true, 11)} />{LIBELLES_ETAT[k].court}
        </span>
      ))}
    </p>
  );
  // Répondre ne fait pas sauter la question : elle reste ouverte jusqu'à « Valider ».
  const listeVoyants = (liste: ElementSeance[], avecDeCote: boolean, q: 'etats' | 'outils') => liste.map((o) => (
    <div key={o.moduleId} style={{ padding: '10px 0', borderTop: `1px solid ${COULEURS.bordure}`, opacity: deCote(o) ? 0.6 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flexGrow: 1, minWidth: 0, fontSize: 14.5, fontWeight: 600, color: COULEURS.texte }}>{o.exercice.nom}</span>
        {voirExercice(o)}
      </div>
      {detailOuvert === o.moduleId && detailExercice(o)}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        <Voyants moduleId={o.moduleId} taille={26} avecLibelles onMessage={(t) => { setQuestionOuverte(q); setInfoVoyant({ id: o.moduleId, texte: t }); }} />
        {avecDeCote && (
          <button type="button" onClick={() => { setQuestionOuverte(q); changerEtat(o.moduleId, 'pas_encore'); setInfoVoyant({ id: o.moduleId, texte: 'Mis de côté : il sort de ta séance aménagée. Touche un voyant pour le remettre.' }); }}
            style={{ ...lienDiscret, marginLeft: 'auto', textDecoration: deCote(o) ? 'none' : 'underline', color: deCote(o) ? COULEURS.texte : COULEURS.texteFaible }}>
            {deCote(o) ? 'Mis de côté' : 'Mettre de côté'}
          </button>
        )}
      </div>
      {infoVoyant?.id === o.moduleId && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{infoVoyant.texte}</p>}
    </div>
  ));

  // --- Questions posées à l'élève, une à la fois, en boîte de dialogue
  // (Sylvain, 09/12/2026). Une fois répondue, la question est « aspirée »
  // vers sa pastille, en haut ; toucher la pastille la rouvre.
  type Question = 'mode' | 'etats' | 'objectif' | 'complements' | 'outils' | 'retour' | 'duree';
  const jourJ = new Date().toDateString();
  const [complementsVus, setComplementsVusEtat] = useState<boolean | null>(null);
  const [retourVu, setRetourVuEtat] = useState<string | null>(null);
  useEffect(() => {
    try { setComplementsVusEtat(localStorage.getItem('mentorat-complements-vus') === '1'); setRetourVuEtat(localStorage.getItem('mentorat-retour-vu') ?? ''); }
    catch { setComplementsVusEtat(true); setRetourVuEtat(jourJ); }
  }, [jourJ]);
  const marquerComplementsVus = () => { setComplementsVusEtat(true); try { localStorage.setItem('mentorat-complements-vus', '1'); } catch { /* idem */ } };
  const marquerRetourVu = () => { setRetourVuEtat(jourJ); try { localStorage.setItem('mentorat-retour-vu', jourJ); } catch { /* idem */ } };
  const [questionOuverte, setQuestionOuverte] = useState<Question | null>(null);
  const [aspiree, setAspiree] = useState<Question | null>(null);
  const [pastilleVive, setPastilleVive] = useState<{ q: Question; n: number } | null>(null);
  // Réglage fait aujourd'hui : pas de « Comme la dernière fois ? » en plus.
  const [regleAujourdhui, setRegleAujourdhui] = useState(false);
  const questionAuto: Question | null = modeChoisi === null || complementsVus === null || retourVu === null ? null
    : modeChoisi === false ? 'mode'
    : mode === 'libre' ? null
    : sansEtat.length > 0 ? 'etats'
    : !principal ? 'objectif'
    : !complementsVus ? 'complements'
    : outilsAEvaluer.length > 0 ? 'outils'
    : retourVu !== jourJ && !regleAujourdhui ? 'retour'
    : null;
  const questionActive: Question | null = aspiree ?? questionOuverte ?? questionAuto;
  function repondre(q: Question, ensuite?: Question) {
    if (q !== 'retour' && q !== 'duree' && q !== 'mode') setRegleAujourdhui(true);
    setAspiree(q);
    setTimeout(() => {
      setAspiree(null); setQuestionOuverte(ensuite ?? null);
      setPastilleVive((v) => ({ q, n: (v?.n ?? 0) + 1 }));
    }, 380);
  }

  // Chrono global : démarre au premier geste d'entraînement.
  const debutSeance = useDebutSeance();
  const [dureeMax, setDureeMax] = useDureeSeance();
  const [, setTicChrono] = useState(0);
  useEffect(() => {
    if (debutSeance === null) return;
    const id = setInterval(() => setTicChrono((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, [debutSeance]);
  const ecouleSeance = debutSeance === null ? 0 : Math.floor((Date.now() - debutSeance) / 60000);

  // Une réponse qu'on revient modifier (réglage déjà fait) : un toucher en
  // dehors de la boîte la referme, sans rien changer.
  const refQuestion = useRef<HTMLDivElement>(null);
  const modification = questionOuverte !== null && questionAuto === null && aspiree === null;
  useEffect(() => {
    if (!modification) return;
    const fermer = (ev: PointerEvent) => { if (refQuestion.current && !refQuestion.current.contains(ev.target as Node)) setQuestionOuverte(null); };
    const t = setTimeout(() => document.addEventListener('pointerdown', fermer), 0);
    return () => { clearTimeout(t); document.removeEventListener('pointerdown', fermer); };
  }, [modification]);
  const boiteQuestion = (q: Question, titre: string, contenu: ReactNode, detail?: string) => (
    <div key={q} ref={refQuestion} role="dialog" aria-label={titre} className={`${CLASSE_FLUX} ${aspiree === q ? 'question-aspiree' : 'question-arrivee'}`}
      style={{ ...cadreNeon(), borderRadius: 16, padding: '14px 14px 16px', margin: '4px 0 12px', transformOrigin: 'top left' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: COULEURS.texte, lineHeight: 1.35 }}>{titre}</p>
        {detail && <span style={{ marginLeft: 'auto', fontSize: 11.5, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{detail}</span>}
      </div>
      {contenu}
    </div>
  );

  function renderQuestion(q: Question) {
    if (q === 'mode') return boiteQuestion(q, "Comment veux-tu t'entraîner aujourd'hui ?", (
      <>
        {([['amenagee', 'Aménagée', 'Construite autour de ton objectif du moment, avec des formats.'], ['libre', 'Libre', 'Tous les exercices de ton niveau, sans structure.']] as const).map(([m, titre, texte]) => (
          <button key={m} type="button" onClick={() => { setMode(m); repondre('mode'); }}
            style={{ display: 'block', width: '100%', textAlign: 'left', margin: '0 0 8px', padding: '12px 14px', borderRadius: 12, border: `1px solid ${mode === m && modeChoisi ? '#ff00aa' : COULEURS.bordure}`, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}>
            <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, color: COULEURS.texte }}>{titre}</span>
            <span style={{ display: 'block', fontSize: 13, color: COULEURS.texteAtt, marginTop: 2 }}>{texte}</span>
          </button>
        ))}
      </>
    ));
    if (q === 'etats') return boiteQuestion(q, 'Où en es-tu sur chaque exercice ?', (
      <>
        <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 6px', lineHeight: 1.5 }}>Allume le voyant qui te correspond. Touche-le pour voir ce qu'il veut dire.</p>
        {legende}
        {listeVoyants(objectifsPlan, true, 'etats')}
        <div style={{ marginTop: 10 }}>
          {sansEtat.length > 0
            ? <p style={{ fontSize: 12.5, color: COULEURS.texteFaible, margin: 0 }}>Encore {sansEtat.length} exercice{sansEtat.length > 1 ? 's' : ''} à régler.</p>
            : <BoutonPrincipal onClick={() => repondre('etats', !principal ? 'objectif' : undefined)}>Valider</BoutonPrincipal>}
        </div>
      </>
    ));
    if (q === 'objectif') return boiteQuestion(q, 'Sur quel exercice veux-tu progresser en priorité ?', (
      <>
        <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 8px', lineHeight: 1.5 }}>Ton objectif du moment : il reste choisi jusqu'à ce que tu le changes.</p>
        <div role="radiogroup" aria-label="Mon objectif du moment" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {actifs.map((o) => (
            <button key={o.moduleId} type="button" role="radio" aria-checked={principal?.moduleId === o.moduleId}
              onClick={() => { if (principal?.moduleId !== o.moduleId) basculerPrioritaire(o.moduleId); repondre('objectif', !complementsVus ? 'complements' : undefined); }}
              style={pastille(principal?.moduleId === o.moduleId, '#ff00aa')}>
              <span style={{ ...styleVoyant(LIBELLES_ETAT[etatDe(o)].couleur, true, 10), marginRight: 7 }} />{o.exercice.nom}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setQuestionOuverte('etats')} style={{ ...lienDiscret, marginTop: 10 }}>Revoir où j'en suis</button>
      </>
    ));
    if (q === 'complements') return boiteQuestion(q, 'Tu veux en travailler 1 ou 2 autres en complément ?', (
      <>
        <div role="group" aria-label="En complément" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {actifs.filter((o) => o.moduleId !== principal?.moduleId).map((o) => (
            <button key={o.moduleId} type="button" aria-pressed={secs.some((x) => x.moduleId === o.moduleId)} onClick={() => basculerSecondaire(o.moduleId)}
              style={pastille(secs.some((x) => x.moduleId === o.moduleId), '#029FD6')}>
              <span style={{ ...styleVoyant(LIBELLES_ETAT[etatDe(o)].couleur, true, 10), marginRight: 7 }} />{o.exercice.nom}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 12 }}>
          <BoutonPrincipal onClick={() => { marquerComplementsVus(); repondre('complements'); }}>{secs.length > 0 ? 'Valider' : 'Non merci'}</BoutonPrincipal>
        </div>
      </>
    ));
    if (q === 'outils') return boiteQuestion(q, 'Et sur les outils de ta séance ?', (
      <>
        <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 6px', lineHeight: 1.5 }}>Seuls les outils réalisables ou maîtrisés vont dans le circuit ; les autres se travaillent à part, à ton rythme.</p>
        {listeVoyants([...outilsAEvaluer, ...outilsSeance.filter((o) => !outilsAEvaluer.includes(o))], false, 'outils')}
        <div style={{ marginTop: 10 }}>
          {outilsAEvaluer.length > 0
            ? <p style={{ fontSize: 12.5, color: COULEURS.texteFaible, margin: 0 }}>Encore {outilsAEvaluer.length} outil{outilsAEvaluer.length > 1 ? 's' : ''} à régler.</p>
            : <BoutonPrincipal onClick={() => repondre('outils')}>Valider</BoutonPrincipal>}
        </div>
      </>
    ), outilsSeance.length > 0 ? `${outilsSeance.length - outilsAEvaluer.length}/${outilsSeance.length}` : undefined);
    if (q === 'retour') return boiteQuestion(q, 'On repart comme la dernière fois ?', (
      <>
        <p style={{ fontSize: 13.5, color: COULEURS.texteAtt, margin: '0 0 12px', lineHeight: 1.6 }}>
          Objectif du moment : <strong style={{ color: COULEURS.texte }}>{principal?.exercice.nom}</strong>
          {secs.length > 0 && <><br />En complément : <span style={{ color: COULEURS.texte }}>{secs.map((x) => x.exercice.nom).join(', ')}</span></>}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <BoutonPrincipal onClick={() => { marquerRetourVu(); repondre('retour'); }}>Oui, c'est parti</BoutonPrincipal>
          <button type="button" onClick={() => { marquerRetourVu(); repondre('retour', 'objectif'); }} style={pastille(false, '#ff00aa')}>Changer d'objectif</button>
          <button type="button" onClick={() => { marquerRetourVu(); repondre('retour', 'complements'); }} style={pastille(false, '#029FD6')}>Changer les compléments</button>
        </div>
      </>
    ));
    // Durée et chrono
    return boiteQuestion(q, 'Durée de ta séance', (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" aria-label="Raccourcir la séance" onClick={() => setDureeMax(dureeMax - PAS_DUREE_MIN)} style={boutonRond}>−</button>
          <strong style={{ minWidth: 64, textAlign: 'center', fontSize: 17, color: COULEURS.texte }}>{formaterDuree(dureeMax)}</strong>
          <button type="button" aria-label="Allonger la séance" onClick={() => setDureeMax(dureeMax + PAS_DUREE_MIN)} style={boutonRond}>+</button>
          <span style={{ fontSize: 12, color: COULEURS.texteFaible }}>récup incluse</span>
        </div>
        <p style={{ fontSize: 12.5, color: COULEURS.texteAtt, margin: '10px 0 0', lineHeight: 1.5 }}>
          {debutSeance === null ? 'Le chrono démarre tout seul quand tu lances ton premier format ou que tu notes tes premières répétitions.' : `Commencée il y a ${ecouleSeance} min.`}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12 }}>
          <BoutonPrincipal onClick={() => repondre('duree')}>OK</BoutonPrincipal>
          {debutSeance !== null && <button type="button" onClick={() => remettreChronoSeance()} style={lienDiscret}>Remettre le chrono à zéro</button>}
        </div>
      </>
    ));
  }

  // Pastilles des réponses : toucher une pastille rouvre sa question.
  // « Réglage de ma séance » : section repliable (fermée d'office) ; tout le
  // réglage y est, formats compris (Sylvain, 09/12/2026).
  const [reglageOuvert, setReglageOuvert] = useState(false);
  // Aide « ? » de chaque réglage (Sylvain, 11/12/2026). Textes rédigés par Claude.
  const AIDE_REGLAGE: Record<string, string> = {
    'Type de séance': "Aménagée : la séance est construite pour toi à partir de ton objectif du moment et de tes voyants. Libre : pas de structure, tu choisis toi-même les exercices à travailler.",
    'Séance': "Spécifique : toute la séance porte sur la branche de ton objectif. Multi-branches : ta branche prioritaire d'abord, puis une deuxième branche de ton choix.",
    'Focus': "Ce qui passe en premier dans ta séance : tes exercices en rouge, ton objectif du moment, ou les deux.",
    'Format du travail prioritaire': "Comment travailler ce qui n'est pas encore réalisable proprement. 40/90 : une série à 40 % de ton maximum toutes les 90 secondes, 10 fois de suite. Séries : l'exercice isolé, avec une récupération complète entre chaque série.",
    'Outils du travail prioritaire': "Les outils de tes exercices en rouge. Séries : chaque outil à part. Circuit : les outils enchaînés, puis on recommence.",
    'Format de mon objectif': "La façon de travailler ton objectif du moment : circuit, bi-set avec un exercice complémentaire, 40/90 ou séries. En callisthénie, sur un exercice vert que tu ne réussis que 4 ou 5 fois d'affilée, le 40/90 devient un Cluster 20×1 : 1 répétition, 15 à 20 s de repos, jusqu'à 20 répétitions.",
    'Format du travail secondaire': "Comment enchaîner tes autres exercices réalisables. Circuit : 3 à 5 exercices enchaînés. Bi-set : deux exercices en alternance. 40/90 ou séries : chacun à part. Le 40/90 devient un Cluster 20×1 sur un exercice de callisthénie que tu ne réussis que 4 ou 5 fois d'affilée.",
    'Objectif et niveaux de compétences': "Pour chaque exercice, allume le voyant rouge s'il n'est pas encore réalisable proprement, vert s'il l'est. L'étoile choisit ton objectif du moment.",
    'Durée': "Le temps que tu veux consacrer à ta séance. Elle s'adapte à cette durée. Le chrono démarre avec ta séance.",
  };
  function renderReglage(formats: { label: string; choix: ReactNode }[] = [], resumeFormat?: string) {
    const fini = debutSeance !== null && ecouleSeance >= dureeMax;
    const couleurChrono = debutSeance === null ? COULEURS.texteAtt : fini ? '#00FF91' : dureeMax - ecouleSeance <= 10 ? '#FFC24B' : '#ff00aa';
    const lien = (texte: string, q: Question) => (
      <button type="button" onClick={() => setQuestionOuverte(q)}
        style={{ background: 'none', border: 'none', padding: '4px 0', color: '#ff00aa', fontSize: 13, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>{texte}</button>
    );
    const rangee = (label: string, contenu: ReactNode, action?: ReactNode) => (
      <div style={{ padding: '10px 0', borderTop: `1px solid ${COULEURS.bordure}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>{label}</span>
          {AIDE_REGLAGE[label] && (
            <button type="button" aria-expanded={aideReglage === label} aria-label={`${label} : de quoi s'agit-il ?`} onClick={() => setAideReglage((a) => a === label ? null : label)}
              style={{ flexShrink: 0, width: 22, height: 22, borderRadius: '50%', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, lineHeight: 1,
                border: `1px solid ${aideReglage === label ? '#ff00aa' : COULEURS.bordure}`, background: aideReglage === label ? 'rgba(255,0,170,0.12)' : 'transparent', color: aideReglage === label ? '#ff00aa' : COULEURS.texteAtt }}>?</button>
          )}
          {action && <span style={{ marginLeft: 'auto' }}>{action}</span>}
        </div>
        {aideReglage === label && <p style={{ margin: '2px 0 8px', fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{AIDE_REGLAGE[label]}</p>}
        {contenu}
      </div>
    );
    const resume = [mode === 'amenagee' ? 'Aménagée' : 'Libre', mode === 'amenagee' && principal ? `★ ${principal.exercice.nom}` : null, resumeFormat ?? null,
      debutSeance === null ? formaterDuree(dureeMax) : `${Math.min(ecouleSeance, 999)} / ${dureeMax} min`].filter(Boolean).join(' · ');
    return (
      <section aria-label="Réglage de ma séance" className={CLASSE_FLUX} style={{ ...cadreNeon('#ff00aa'), borderRadius: 16, padding: '12px 12px', margin: '16px 0 0' }}>
        <button type="button" aria-expanded={reglageOuvert} onClick={() => setReglageOuvert((o) => !o)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
          <span style={{ minWidth: 0, flexGrow: 1 }}>
            <span style={{ display: 'block', fontFamily: POLICE_DISPLAY, fontSize: 18, color: '#ff00aa', textTransform: 'uppercase', letterSpacing: 0.5 }}>Réglage de ma séance</span>
            {!reglageOuvert && <span style={{ display: 'block', fontSize: 13, color: COULEURS.texteAtt, marginTop: 3, lineHeight: 1.45 }}>{resume}</span>}
          </span>
          <ChevronDown size={20} color={COULEURS.texteAtt} style={{ flexShrink: 0, transform: reglageOuvert ? 'rotate(180deg)' : 'none' }} />
        </button>
        {reglageOuvert && (
          <div style={{ marginTop: 10 }}>
            {rangee('Type de séance', (
              <div role="radiogroup" aria-label="Type de séance" style={{ display: 'flex', gap: 6 }}>
                {([['amenagee', 'Aménagée'], ['libre', 'Libre']] as const).map(([m, t]) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} style={pastille(mode === m, '#ff00aa')}>{t}</button>
                ))}
              </div>
            ))}
            {formats.map((f) => <div key={f.label}>{rangee(f.label, f.choix)}</div>)}
            {mode === 'amenagee' && rangee('Objectif et niveaux de compétences', (
              <>
                {objectifsPlan.map((o) => {
                  const estP = principal?.moduleId === o.moduleId;
                  const estC = secs.some((x) => x.moduleId === o.moduleId);
                  return (
                    <div key={o.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', opacity: deCote(o) ? 0.55 : 1 }}>
                      <Voyants moduleId={o.moduleId} taille={16} onMessage={(t) => setInfoVoyant({ id: o.moduleId, texte: t })} />
                      <button type="button" aria-pressed={estP} aria-label={estP ? `${o.exercice.nom} : objectif du moment` : `Faire de ${o.exercice.nom} mon objectif du moment`}
                        onClick={() => { if (!estP && !deCote(o)) basculerPrioritaire(o.moduleId); }}
                        style={{ flexShrink: 0, width: 32, height: 32, borderRadius: '50%', border: 'none', background: 'transparent', cursor: deCote(o) ? 'default' : 'pointer', fontSize: 19, lineHeight: 1, color: estP ? '#FFC24B' : 'rgba(255,255,255,0.28)', padding: 0 }}>★</button>
                      <span style={{ minWidth: 0, flexGrow: 1, fontSize: 14, color: COULEURS.texte, fontWeight: estP ? 700 : 500 }}>
                        {o.exercice.nom}
                        {(estC || deCote(o)) && <span style={{ display: 'block', fontSize: 11.5, color: COULEURS.texteFaible, fontWeight: 500 }}>{estC ? 'En complément' : 'Mis de côté'}</span>}
                      </span>
                    </div>
                  );
                })}
                {infoVoyant && objectifsPlan.some((o) => o.moduleId === infoVoyant.id) && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: COULEURS.texteAtt, lineHeight: 1.5 }}>{infoVoyant.texte}</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px', marginTop: 4 }}>
                  {lien('Compléments', 'complements')}
                  {outilsSeance.length > 0 && lien('Mes outils', 'outils')}
                </div>
              </>
            ))}
            {rangee('Durée', (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" aria-label="Raccourcir la séance" onClick={() => setDureeMax(dureeMax - PAS_DUREE_MIN)} style={boutonRond}>−</button>
                <strong style={{ minWidth: 56, textAlign: 'center', fontSize: 16, color: COULEURS.texte }}>{formaterDuree(dureeMax)}</strong>
                <button type="button" aria-label="Allonger la séance" onClick={() => setDureeMax(dureeMax + PAS_DUREE_MIN)} style={boutonRond}>+</button>
                {debutSeance !== null && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto', fontSize: 13.5, color: COULEURS.texte }}>
                    <Timer size={15} color={couleurChrono} />{Math.min(ecouleSeance, 999)} min écoulées
                    <button type="button" aria-label="Remettre le chrono à zéro" onClick={() => remettreChronoSeance()} style={{ ...boutonRond, width: 30, height: 30, minWidth: 30, minHeight: 30 }}><RotateCcw size={13} /></button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  function renderAmenagee() {
    const enArmure = elements.some((e) => e.essentiel && e.brancheJournal === 'tronc');
    const echauffement = enArmure ? ECHAUFFEMENT_ARMURE_MIN : ECHAUFFEMENT_BRANCHES_MIN;
    const recups = elements.filter((e) => e.recuperation);
    const autres = elements.filter((e) => !e.essentiel && !e.recuperation && !e.ajoute);
    const repsPossible = (e: ElementSeance) => modeSuivi(e.moduleId, e.exercice.critereValidation) === 'reps';
    if (!principal) return null;

    // --- Outils : évalués avant tout (décision de Sylvain, 08/12/2026). En
    // circuit seulement s'ils sont réalisables ; difficiles ou pas encore
    // réalisables, ils se travaillent d'abord à part, à son rythme.
    const reussi = (e: ElementSeance) => estReussi(etatDe(e));
    const trierOutils = (l: ElementSeance[]) => {
      const uniques = l.filter((e, k) => l.findIndex((x) => x.moduleId === e.moduleId) === k);
      // En circuit : réalisable (ou maîtrisé seulement, pour QDR et Lizard) ;
      // quadrupédie et brachiation : toujours isolées, en séries.
      const enCircuit = (o: ElementSeance) => renseignes.has(o.moduleId) && regleOutil(o.exercice.nom) !== 'isole'
        && reussi(o);
      return {
        aEvaluer: uniques.filter((o) => !renseignes.has(o.moduleId)),
        prets: uniques.filter(enCircuit),
        aPart: uniques.filter((o) => renseignes.has(o.moduleId) && !enCircuit(o)),
      };
    };
    const lignesAPart = (l: ElementSeance[]) => l.length > 0 && <div style={{ marginTop: 8 }}>{liste(l.map((e) => reussi(e) ? ligne(e, { isole: true, defaut: 'series' }) : ligne(e, { dansFormat: 'essai' })))}</div>;

    // --- Séance (Sylvain, 10-11/12/2026) : deux voyants. Rouge = pas réalisable
    // proprement : à part, en début de séance (points faibles). Vert = formats.
    // Focus : points faibles / objectif du moment / les deux. Formats selon la
    // branche du jour :
    //  - Calisthénie (Force), Flexibilité, Armure : en reps (sauf tenues) ; rouges
    //    en 40/90 puis séries ; verts en bi-set s'il existe, puis circuit ;
    //  - Figures : même logique, sans bi-set (tenue ou reps au choix dans le suivi) ;
    //  - Connexion : en temps de travail (10 à 15 min par exercice, ou au feeling).
    // Circuit : 5 exercices au plus — l'objectif, les compléments, les autres
    // verts, puis les outils ; sans doublon (même écrit autrement), sans le
    // partenaire du bi-set, sans routine ni tenue longue.
    const p = principal!;
    let duree = echauffement;
    const domaine = p.brancheJournal;
    const avecBiSet = domaine !== 'figures';
    const placeCircuit = (reste: number) => Math.floor((reste - DUREES.finFormat) / 3) - 3;
    const LIB_FMT: Record<FormatObjectif, string> = { test: 'Test', circuit: 'Circuit', quarante: '40/90', series: 'Séries', bisets: 'Bi-set' };
    const LIB_FOCUS: Record<Focus, string> = { deux: 'Les deux', faibles: 'Points faibles', objectif: 'Objectif du moment' };
    const norme = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const sansDoublons = (l: ElementSeance[]) => l.filter((e, k) => l.findIndex((x) => x.moduleId === e.moduleId || norme(x.exercice.nom) === norme(e.exercice.nom)) === k);
    // Locomotion : jamais de circuit, trop d'exceptions (Sylvain, 11/12/2026).
    const sansCircuit = domaine === 'locomotion';
    const vaEnCircuit = (e: ElementSeance) => !sansCircuit && !estEnchainement(e.exercice.nom) && (lireObjectif(e.exercice.critereValidation).effortSec ?? 0) < 120;
    const rouges = actifs.filter((o) => renseignes.has(o.moduleId) && etatDe(o) === 'difficile')
      .filter((o) => focus !== 'objectif' || o.moduleId === p.moduleId || secs.some((s2) => s2.moduleId === o.moduleId));
    const avecObjectif = focus !== 'faibles' && reussi(p);
    const verts = actifs.filter((o) => reussi(o) && !(avecObjectif && o.moduleId === p.moduleId));
    const complementsVerts = verts.filter((o) => secs.some((s2) => s2.moduleId === o.moduleId) || o.moduleId === p.moduleId);
    const autresVerts = verts.filter((o) => !complementsVerts.includes(o));
    const t = trierOutils([...(reussi(p) ? outilsDe(p) : []), ...secs.filter(reussi).flatMap(outilsDe)]);
    const outilsRouges = t.aPart.filter((o) => !reussi(o) && regleOutil(o.exercice.nom) !== 'isole');
    const outilsAPart = t.aPart.filter((o) => !outilsRouges.includes(o));
    const nomsAilleurs = new Set([...outilsAPart, ...outilsRouges, ...rouges, ...rouges.flatMap(outilsDe)].map((e) => norme(e.exercice.nom)));
    const nbCandidatsCircuit = sansDoublons([...(avecObjectif ? [p] : []), ...verts, ...t.prets].filter((e) => vaEnCircuit(e) && !nomsAilleurs.has(norme(e.exercice.nom)))).length;
    const circuitPossible = nbCandidatsCircuit >= CIRCUIT_MIN;
    const biSetObjectifPossible = avecBiSet && formerBiSets([p, ...verts], (e) => zones[e.moduleId]).paires.some(([a, b]) => a.moduleId === p.moduleId || b.moduleId === p.moduleId);
    const permis: FormatObjectif[] = (['bisets', 'circuit', 'quarante', 'series'] as FormatObjectif[])
      .filter((f) => (f !== 'bisets' || biSetObjectifPossible) && (f !== 'circuit' || (circuitPossible && vaEnCircuit(p))) && (f !== 'quarante' || repsPossible(p)));
    const fmtP: FormatObjectif = fmtObjectif && permis.includes(fmtObjectif) ? fmtObjectif : permis[0];

    const formatsReglage: { label: string; choix: ReactNode }[] = [];
    // Séances de branches (Sylvain, 11/12/2026) : spécifique (la branche du jour
    // seule) ou multi-branches = deux branches : la prioritaire en début de
    // séance, puis une deuxième, au choix, dans un format selon les voyants.
    const nomBrancheDe = (e: ElementSeance) => e.libelleNiveau.split(' · ')[0];
    const niveauDe = (e: ElementSeance) => Number(e.libelleNiveau.match(/niveau (\d+)/)?.[1] ?? 0);
    const optionsDeux = [...new Map(catalogue.filter((e) => e.brancheJournal !== domaine && e.brancheJournal !== 'tronc' && !e.recuperation && !e.outilDe)
      .map((e) => [e.brancheJournal, nomBrancheDe(e)])).entries()];
    const suggestionDeux = autres.find((e) => e.brancheJournal !== 'connexion')?.brancheJournal ?? optionsDeux[0]?.[0];
    const deux = domaine !== 'tronc' && optionsDeux.length > 0 && typeSeance === 'multi'
      ? (optionsDeux.some(([k]) => k === brancheDeux) ? brancheDeux : suggestionDeux) ?? null : null;
    const exosDeux = deux ? (() => {
      const l = catalogue.filter((e) => e.brancheJournal === deux && !e.recuperation && !e.outilDe);
      const niv = Math.max(0, ...l.map(niveauDe));
      return l.filter((e) => niveauDe(e) === niv).filter((e, k, a) => a.findIndex((x) => x.moduleId === e.moduleId) === k);
    })() : [];
    if (domaine !== 'tronc' && optionsDeux.length > 0) formatsReglage.push({ label: 'Séance', choix: (
      <>
        <div role="radiogroup" aria-label="Séance multi-branches ou spécifique" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {([['mono', 'Spécifique'], ['multi', 'Multi-branches']] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={typeSeance === v} onClick={() => setTypeSeance(v)} style={pastille(typeSeance === v, '#ff00aa')}>{l}</button>
          ))}
        </div>
        {typeSeance === 'multi' && (
          <div role="radiogroup" aria-label="Deuxième branche" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {optionsDeux.map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={deux === k} onClick={() => setBrancheDeux(k)} style={pastille(deux === k, '#ff00aa')}>{l}</button>
            ))}
          </div>
        )}
        {deux && deux !== 'connexion' && exosDeux.map((o) => (
          <div key={o.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', marginTop: 4 }}>
            <Voyants moduleId={o.moduleId} taille={16} onMessage={(tx) => setInfoVoyant({ id: o.moduleId, texte: tx })} />
            <span style={{ minWidth: 0, flexGrow: 1, fontSize: 14, color: COULEURS.texte }}>{o.exercice.nom}</span>
          </div>
        ))}
      </>
    ) });
    formatsReglage.push({ label: 'Focus', choix: (
      <div role="radiogroup" aria-label="Focus de ma séance" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(['deux', 'faibles', 'objectif'] as Focus[]).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={focus === f} onClick={() => setFocus(f)} style={pastille(focus === f, '#ff00aa')}>{LIB_FOCUS[f]}</button>
        ))}
      </div>
    ) });

    // Une partie de séance peut être retirée pour aujourd'hui (✕), puis remise (↶).
    const croix = (cle: string, nom: string) => (
      <button type="button" aria-label={`Retirer ${nom} de ma séance`} onClick={() => basculerRetrait(cle)}
        style={{ flexShrink: 0, width: 30, height: 30, marginLeft: 6, borderRadius: '50%', border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}><X size={14} /></button>
    );
    const partie = (cle: string, nom: string, couleur: string, contenu: () => ReactNode, detail?: string, dureePartie = 0) => {
      if (retraits.includes(cle)) return (
        <div key={cle} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0 4px', padding: '6px 0', borderTop: `1px dashed ${COULEURS.bordure}` }}>
          <span style={{ fontSize: 11.5, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, textDecoration: 'line-through' }}>{nom}</span>
          <button type="button" aria-label={`Remettre ${nom} dans ma séance`} onClick={() => basculerRetrait(cle)}
            style={{ marginLeft: 'auto', width: 30, height: 30, borderRadius: '50%', border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Undo2 size={14} /></button>
        </div>
      );
      duree += dureePartie;
      return <div key={cle}>{titreBloc(nom, couleur, detail, undefined, croix(cle, nom))}{contenu()}</div>;
    };

    // 1. Points faibles. Chaque rouge : sa régression (ou lui-même) en 40/90 ou
    // en séries ; sans régression, ses outils (circuit de ses seuls outils, ou
    // 2 outils en séries). Les outils évalués rouges y passent aussi.
    const repsFaibles = rouges.some((r) => repsPossible(r));
    const avecLigneFaible = () => travailles.some((x) => x.ligneR);
    const fmtF: 'quarante' | 'series' = fmtFaibles ?? (domaine === 'tronc' || !repsFaibles ? 'series' : 'quarante');
    const travailles: { r: ElementSeance; ligneR: ElementSeance | null; outils: ElementSeance[] }[] = rouges.map((r) => {
      const brut = outilsDe(r);
      const chaine = plusFaciles[r.moduleId] ?? [];
      const k = Math.min(crans[r.moduleId] ?? 0, Math.max(0, chaine.length - 1));
      const versionK = k > 0 ? chaine[k] : null;
      const reg = versionK ? {
        moduleId: `${r.moduleId}::regression::${slug(versionK.nom)}`,
        exercice: { id: slug(versionK.nom), nom: versionK.nom, videoUrl: versionK.videoUrl, consigne: 'Les repères sont donnés dans la vidéo.', critereValidation: '' } as unknown as ElementSeance['exercice'],
        libelleNiveau: `Régression · ${r.exercice.nom}`,
        couleur: r.couleur, brancheJournal: r.brancheJournal, aRetravailler: false, bloc: 'Outils', outilDe: r.moduleId,
      } as ElementSeance : brut.find((o) => o.moduleId.includes('::regression::')) ?? null;
      const outils = reg ? [] : sansDoublons(brut.filter((o) => !o.moduleId.includes('::regression::') && regleOutil(o.exercice.nom) !== 'isole'));
      return { r, ligneR: reg ?? (outils.length === 0 ? r : null), outils };
    });
    const parObjectif = new Map<string, ElementSeance[]>();
    for (const o of outilsRouges) { const k = o.outilDe ?? ''; parObjectif.set(k, [...(parObjectif.get(k) ?? []), o]); }
    const nomDe = (id: string) => objectifsPlan.find((o) => o.moduleId === id)?.exercice.nom ?? '';
    const groupesOutils = [...travailles.filter((x) => x.outils.length > 0).map((x) => ({ nom: x.r.exercice.nom, outils: x.outils })),
      ...[...parObjectif.entries()].map(([k, l]) => ({ nom: nomDe(k), outils: sansDoublons(l) }))];
    const aOutilsFaibles = groupesOutils.length > 0;
    const circuitOutilsPossible = groupesOutils.some((g) => g.outils.filter(vaEnCircuit).length >= CIRCUIT_MIN);
    const fmtOF: 'series' | 'circuit' = fmtOutilsFaibles === 'circuit' && circuitOutilsPossible ? 'circuit' : 'series';
    if (avecLigneFaible() && repsFaibles) formatsReglage.push({ label: 'Format du travail prioritaire', choix: choix('Format du travail prioritaire', [['quarante', '40/90'], ['series', 'Séries']] as ['quarante' | 'series', string][], fmtF, setFmtFaibles) });
    if (aOutilsFaibles && circuitOutilsPossible) formatsReglage.push({ label: 'Outils du travail prioritaire', choix: choix('Outils du travail prioritaire', [['series', 'Séries'], ['circuit', 'Circuit']] as ['series' | 'circuit', string][], fmtOF, setFmtOutilsFaibles) });
    let dureeFaibles = 0;
    const lignesFaibles: ReactNode[] = [];
    for (const x of travailles) if (x.ligneR) {
      const q = fmtF === 'quarante' && repsPossible(x.ligneR.outilDe ? x.r : x.ligneR);
      lignesFaibles.push(ligne(x.ligneR, { isole: true, defaut: q ? 'quarante' : 'series' }, `faible-${x.ligneR.moduleId}`));
      const chaine = plusFaciles[x.r.moduleId] ?? [];
      const k = Math.min(crans[x.r.moduleId] ?? 0, Math.max(0, chaine.length - 1));
      if (x.ligneR.outilDe && (k + 1 < chaine.length || k > 0)) lignesFaibles.push(
        <div key={`cran-${x.r.moduleId}`} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '-2px 0 4px' }}>
          {k + 1 < chaine.length && (
            <button type="button" onClick={() => changerCran(x.r.moduleId, k + 1)} aria-label={`${x.ligneR.exercice.nom} : encore trop difficile, passer à ${chaine[k + 1].nom}`}
              style={{ minHeight: 34, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, border: '1px solid rgba(255,59,59,0.45)', background: 'rgba(255,59,59,0.08)', color: COULEURS.texte }}>
              Encore trop difficile
            </button>
          )}
          {k > 0 && (
            <button type="button" onClick={() => changerCran(x.r.moduleId, k - 1)} aria-label={`Revenir à ${chaine[k - 1].nom}`}
              style={{ minHeight: 34, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt }}>
              ↶ {chaine[k - 1].nom}
            </button>
          )}
        </div>,
      );
      dureeFaibles += q ? DUREES.quaranteNonante : DUREES.exercice;
    }
    for (const g of groupesOutils) {
      const enC = g.outils.filter(vaEnCircuit);
      if (g.nom) lignesFaibles.push(<p key={`pour-${g.nom}`} style={{ margin: '4px 0 -2px', fontSize: 12, color: COULEURS.texteAtt, fontWeight: 600 }}>{g.nom} · ses outils</p>);
      if (fmtOF === 'circuit' && enC.length >= CIRCUIT_MIN) {
        const c = circuit(enC.slice(0, CIRCUIT_MAX), [], CIRCUIT_MAX);
        lignesFaibles.push(<div key={`circuit-faible-${g.nom}`}>{c.rendu}</div>);
        dureeFaibles += c.duree;
      } else {
        const choisis = g.outils.slice(0, 2);
        choisis.forEach((o) => lignesFaibles.push(ligne(o, { isole: true, defaut: 'series' }, `faible-${o.moduleId}`)));
        dureeFaibles += choisis.length * DUREES.exercice;
      }
    }
    const blocFaibles = lignesFaibles.length > 0 && partie('faibles', 'Travail prioritaire', '#FF3B3B', () => <>{liste(lignesFaibles.filter((n) => !(isValidElement(n) && n.type === 'p')))}</>, undefined, dureeFaibles);

    // 2. L'objectif du moment (vert), dans son format, sauf en circuit (il rejoint alors la suite).
    if (avecObjectif) formatsReglage.push({ label: 'Format de mon objectif', choix: permis.length > 1
      ? choix('Format de mon objectif du moment', permis.map((f) => [f, LIB_FMT[f]] as [FormatObjectif, string]), fmtP, setFmtObjectif)
      : <span style={{ fontSize: 14.5, color: COULEURS.texte, fontWeight: 600 }}>{LIB_FMT[fmtP]}</span> });
    let blocObjectif: ReactNode = null;
    const objectifEnCircuit = avecObjectif && fmtP === 'circuit';
    let dansBiSet: string[] = [];
    if (avecObjectif && !objectifEnCircuit) {
      if (fmtP === 'bisets') {
        const paire = formerBiSets([p, ...verts], (e) => zones[e.moduleId]).paires.find(([a, b]) => a.moduleId === p.moduleId || b.moduleId === p.moduleId)!;
        dansBiSet = [paire[0].moduleId, paire[1].moduleId];
        blocObjectif = partie('objectif', 'Bi-set', '#ff00aa', () => liste([ligne(paire[0], { dansFormat: 'bi-set' }), ligne(paire[1], { dansFormat: 'bi-set' })]), undefined, DUREES.biSet);
      } else {
        blocObjectif = partie('objectif', 'Ton objectif', '#ff00aa', () => liste([ligne(p, { isole: true, defaut: fmtP === 'quarante' ? 'quarante' : 'series' })]), undefined, fmtP === 'quarante' ? DUREES.quaranteNonante : DUREES.exercice);
      }
    }

    // 3. Travail secondaire : objectif (s'il est en circuit), compléments, autres verts, puis outils.
    const nomsBiSet = formerBiSets([p, ...verts], (e) => zones[e.moduleId]).paires.flat().filter((e) => dansBiSet.includes(e.moduleId)).map((e) => norme(e.exercice.nom));
    const dejaAilleurs = new Set([...nomsBiSet, ...outilsAPart.map((e) => norme(e.exercice.nom)),
      ...travailles.flatMap((x) => [...(x.ligneR ? [x.ligneR] : []), ...x.outils]).map((e) => norme(e.exercice.nom)), ...outilsRouges.map((e) => norme(e.exercice.nom))]);
    const horsBiSet = (l: ElementSeance[]) => l.filter((e) => !dansBiSet.includes(e.moduleId) && !dejaAilleurs.has(norme(e.exercice.nom)));
    const suite = sansDoublons(horsBiSet([...(objectifEnCircuit ? [p] : []), ...complementsVerts, ...autresVerts]));
    const candidatsSuite = sansDoublons([...suite, ...horsBiSet(t.prets)].filter(vaEnCircuit)).length;
    const circuitSuitePossible = circuitPossible && candidatsSuite >= CIRCUIT_MIN;
    // Deux exercices compatibles seulement : bi-set à la place du circuit
    // (Sylvain, 11/12/2026). Pas de bi-set en figures ni en locomotion.
    const compatiblesSuite = sansDoublons([...suite, ...horsBiSet(t.prets)].filter(vaEnCircuit));
    const biSetSuitePossible = !circuitSuitePossible && avecBiSet && !sansCircuit && compatiblesSuite.length === 2
      // Pas besoin de zones opposées : on refuse seulement deux exercices du
      // même schéma précis (deux « Tirer », deux « Pousser »…). Une zone
      // générale comme « Haut du corps (général) » ne bloque pas.
      && !(zones[compatiblesSuite[0].moduleId] === zones[compatiblesSuite[1].moduleId] && OPPOSEES[zones[compatiblesSuite[0].moduleId] ?? '']);
    const groupePossible = circuitSuitePossible || biSetSuitePossible;
    // Objectif rouge travaillé par sa régression : il n'est pas dans la suite,
    // donc son format « circuit » ne doit pas décider de celui du secondaire.
    const objDansSuite = objectifEnCircuit && suite.some((e) => e.moduleId === p.moduleId);
    const fmtSuite: FormatSecondairesVolume = (objDansSuite || fmtVolume === 'circuit') && groupePossible ? 'circuit' : objDansSuite ? 'series' : fmtVolume === 'circuit' ? 'series' : fmtVolume;
    if (!objDansSuite && suite.length + t.prets.length > 0) {
      formatsReglage.push({ label: 'Format du travail secondaire', choix: choix('Format du travail secondaire', ([['circuit', biSetSuitePossible ? 'Bi-set' : 'Circuit'], ['quarante', '40/90'], ['series', 'Séries']] as [FormatSecondairesVolume, string][]).filter(([f]) => f !== 'circuit' || groupePossible), fmtSuite, setFmtVolume) });
    }
    let blocCircuit: ReactNode = null;
    let blocSuite: ReactNode = null;
    let blocTenues: ReactNode = null;
    let aCircuit = false;
    // Tenues longues (2 min et plus, ex. Deep squat) : à part, en fin de séance.
    const tenuesLongues = (l: ElementSeance[]) => l.filter((e) => !sansCircuit && !vaEnCircuit(e) && !estEnchainement(e.exercice.nom));
    if (fmtSuite === 'circuit' && biSetSuitePossible) {
      const [a, b] = compatiblesSuite;
      blocCircuit = partie('circuit', 'Bi-set', '#00FF91', () => liste([ligne(a, { dansFormat: 'bi-set' }), ligne(b, { dansFormat: 'bi-set' })]), undefined, DUREES.biSet);
      const reste = suite.filter((e) => e !== a && e !== b);
      const longues = tenuesLongues(reste);
      const autres = reste.filter((e) => !longues.includes(e));
      if (autres.length > 0) blocSuite = partie('suite', 'Travail secondaire', '#029FD6', () => liste(autres.map((s2) => ligne(s2, { isole: true, defaut: 'series' }))), undefined, autres.length * DUREES.exercice);
      if (longues.length > 0) blocTenues = partie('tenues', 'Tenues longues', '#029FD6', () => liste(longues.map((s2) => ligne(s2, { isole: true, defaut: 'series' }))), undefined, longues.length * DUREES.exercice);
    } else if (fmtSuite === 'circuit' && suite.length + t.prets.length > 0) {
      const enCircuit = suite.filter(vaEnCircuit);
      const base = enCircuit.filter((e) => e.moduleId === p.moduleId || secs.some((s2) => s2.moduleId === e.moduleId));
      const pool = sansDoublons(horsBiSet([...enCircuit.filter((e) => !base.includes(e)), ...t.prets.filter(vaEnCircuit)]))
        .filter((e) => !base.some((b) => norme(b.exercice.nom) === norme(e.exercice.nom)));
      const c = circuit(base, pool, placeCircuit(dureeChoisie - duree - dureeFaibles - outilsAPart.length * DUREES.exercice));
      aCircuit = !retraits.includes('circuit');
      blocCircuit = partie('circuit', 'Circuit', '#00FF91', () => c.rendu, undefined, c.duree);
      const horsCircuit = suite.filter((e) => !vaEnCircuit(e));
      const longues = tenuesLongues(horsCircuit);
      const autres = horsCircuit.filter((e) => !longues.includes(e));
      if (autres.length > 0) blocSuite = partie('suite', 'Travail secondaire', '#029FD6', () => liste(autres.map((s2) => ligne(s2, { isole: true, defaut: 'series' }))), undefined, autres.length * DUREES.exercice);
      if (longues.length > 0) blocTenues = partie('tenues', 'Tenues longues', '#029FD6', () => liste(longues.map((s2) => ligne(s2, { isole: true, defaut: 'series' }))), undefined, longues.length * DUREES.exercice);
    } else if (suite.length + t.prets.length > 0) {
      // Sans circuit : la suite en séries (ou 40/90), outils prêts compris.
      const toutes = sansDoublons([...suite, ...horsBiSet(t.prets)]);
      const longues = tenuesLongues(toutes);
      const lignesSuite = toutes.filter((e) => !longues.includes(e));
      if (longues.length > 0) blocTenues = partie('tenues', 'Tenues longues', '#029FD6', () => liste(longues.map((s2) => ligne(s2, { isole: true, defaut: 'series' }))), undefined, longues.length * DUREES.exercice);
      if (lignesSuite.length > 0) blocSuite = partie('suite', 'Travail secondaire', '#029FD6', () => liste(lignesSuite.map((s2) => ligne(s2, { isole: true, defaut: fmtSuite === 'quarante' && repsPossible(s2) ? 'quarante' : 'series' }))), undefined,
        lignesSuite.reduce((t2, s2) => t2 + (fmtSuite === 'quarante' && repsPossible(s2) ? DUREES.quaranteNonante : DUREES.exercice), 0));
    }
    const blocAPart = outilsAPart.length > 0 && partie('outils', 'Outils à part', '#029FD6', () => lignesAPart(outilsAPart), undefined, outilsAPart.length * DUREES.exercice);

    // 4. Objectif rouge : testé à la fin s'il a été travaillé par sa régression
    // ou ses outils ; travaillé lui-même, pas de test en plus.
    const pTravailleLuiMeme = travailles.some((x) => x.r.moduleId === p.moduleId && x.ligneR?.moduleId === p.moduleId);
    const blocTest = !reussi(p) && rouges.some((r) => r.moduleId === p.moduleId) && !pTravailleLuiMeme
      && partie('test', 'Pour finir : teste ton objectif', '#ff00aa', () => liste([ligne(p, { dansFormat: 'test' }, 'test')]), undefined, DUREES.outil);

    // 5. Multi-branches : la deuxième branche, dans un format selon les voyants —
    // verts en circuit (3 exercices ou plus, sauf Locomotion), sinon en séries ;
    // rouges par leur régression ; Connexion en temps de travail.
    let blocDeux: ReactNode = null;
    if (exosDeux.length > 0) {
      const titreDeux = `Deuxième partie : ${nomBrancheDe(exosDeux[0])}`;
      if (deux === 'connexion') {
        blocDeux = partie('deux', titreDeux, exosDeux[0].couleur, () => liste(exosDeux.map((e) => ligne(e, { dansFormat: 'travail' }))), undefined, Math.min(15, exosDeux.length * 12));
      } else {
        const vertsDeux = exosDeux.filter((e) => renseignes.has(e.moduleId) && reussi(e));
        const rougesDeux = exosDeux.filter((e) => renseignes.has(e.moduleId) && etatDe(e) === 'difficile');
        const autresDeux = exosDeux.filter((e) => !vertsDeux.includes(e) && !rougesDeux.includes(e) && !deCote(e));
        const enCircuitDeux = deux !== 'locomotion' ? vertsDeux.filter((e) => !estEnchainement(e.exercice.nom) && (lireObjectif(e.exercice.critereValidation).effortSec ?? 0) < 120) : [];
        const circuitDeux = enCircuitDeux.length >= CIRCUIT_MIN ? circuit(enCircuitDeux.slice(0, CIRCUIT_MAX), [], CIRCUIT_MAX) : null;
        const isoles = [...rougesDeux.map((r) => outilsDe(r).find((o) => o.moduleId.includes('::regression::')) ?? r),
          ...vertsDeux.filter((e) => !circuitDeux || !enCircuitDeux.slice(0, CIRCUIT_MAX).includes(e)), ...autresDeux];
        blocDeux = partie('deux', titreDeux, exosDeux[0].couleur, () => <>
          {circuitDeux?.rendu}
          {isoles.length > 0 && liste(isoles.map((e) => ligne(e, { isole: true, defaut: 'series' }, `deux-${e.moduleId}`)))}
        </>, undefined, (circuitDeux?.duree ?? 0) + isoles.length * DUREES.exercice);
      }
    }

    const carteEchauffement = (nom: string, detail: string, url: string | null) => (
      <button type="button" disabled={!url} onClick={() => url && onOuvrirVideo(url, nom)}
        style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', minHeight: 48, margin: 0, padding: '6px 0', borderRadius: 0, border: 'none', background: 'transparent', cursor: url ? 'pointer' : 'default', fontFamily: 'inherit' }}>
        <span style={{ flexShrink: 0, width: 30, height: 30, borderRadius: '50%', border: '1.5px solid #FFC24B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{url ? <Play size={14} color="#FFC24B" fill="#FFC24B" /> : <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#FFC24B' }} />}</span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600, color: COULEURS.texte }}>{nom}</span>
          <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible }}>{detail}</span>
        </span>
      </button>
    );
    const passifs = [p, ...secs].flatMap((o) => (o.exercice.outils ?? []).filter((t) => t.videoUrl && estPassif(t.nom)))
      .filter((t, k, l) => l.findIndex((x) => x.nom === t.nom) === k);

    return (
      <>
        {renderReglage(formatsReglage, [LIB_FOCUS[focus], avecObjectif ? LIB_FMT[fmtP] : null].filter(Boolean).join(' · '))}

        {/* La séance proposée : échauffement, circuit training, compléments. */}
        {section(aCircuit ? 'Circuit training' : 'Ma séance', '#00FF91', <>
          {/* Échauffement simplifié (Sylvain, 10/12/2026) : rotations articulaires,
              puis l'élève pioche lui-même dans ses routines si besoin. */}
          <div role="group" aria-label="Échauffement" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.025)', borderRadius: 12, padding: '0 12px 12px', margin: '12px 0 8px' }}>
            {titreBloc('Échauffement', '#FFC24B', `≈ ${echauffement} min`)}
            {ECHAUFFEMENT_GENERAL.videoUrl && carteEchauffement(ECHAUFFEMENT_GENERAL.nom, 'Articulations et corps entier', ECHAUFFEMENT_GENERAL.videoUrl)}
            <p style={{ margin: 0, fontSize: 14, color: COULEURS.texte, lineHeight: 1.55 }}>Rotations articulaires de tout le corps, puis, si besoin, pioche dans tes routines fondamentales pour préparer la séance qui suit.</p>
          </div>
          {blocFaibles}
          {blocObjectif}
          {blocCircuit}
          {blocSuite}
          {blocAPart}
          {blocTenues}
          {blocTest}
          {blocDeux}
        </>, `≈ ${duree} min`)}

        {(passifs.length > 0 || recups.length > 0) && section('Récupération', '#C9A7FF', (
          <>
            <p style={{ margin: '0 0 8px', fontSize: 12.5, color: COULEURS.texteAtt }}>Après ta séance, à un autre moment : non compté dans sa durée.</p>
            {recups.length > 0 && <div style={{ marginBottom: 8 }}>{liste(recups.map((e) => ligne(e)))}</div>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {passifs.map((t) => (
                <button key={t.nom} type="button" onClick={() => onOuvrirVideo(t.videoUrl, t.nom)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 38, padding: '6px 14px 6px 8px', borderRadius: 999, border: '1px solid #C9A7FF', background: 'transparent', color: COULEURS.texte, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <Play size={14} color="#C9A7FF" fill="#C9A7FF" /> {t.nom}
                </button>
              ))}
            </div>
          </>
        ))}
      </>
    );
  }

  // Mode Libre : pas de structure, les exercices présentés comme dans l'arbre.
  const [coeursOuverts, setCoeursOuverts] = useState(false);
  function renderModeLibre() {
    const travailLibre = elements.filter((e) => !e.recuperation);
    return section('Séance libre', '#00FF91', (
      <>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {travailLibre.map((e) => (
            <div key={e.moduleId} style={{ position: 'relative' }}>
              {renderLibre ? renderLibre(e) : ligne(e)}
              {e.ajoute && (
                <button type="button" onClick={() => perso.retirer(e.moduleId)} style={{ display: 'block', margin: '-4px 0 10px auto', background: 'none', border: 'none', padding: 0, color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
                  Retirer de ma séance
                </button>
              )}
            </div>
          ))}
        </div>
        {coeurs.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <button type="button" onClick={() => setCoeursOuverts((o) => !o)} aria-expanded={coeursOuverts}
              style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: '8px 0', color: '#FF2D78', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              ♥ Mes coups de cœur ({coeurs.length}) {coeursOuverts ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {coeursOuverts && <div>{coeurs.filter((c) => !travailLibre.some((t) => t.moduleId === c.moduleId)).map((c) => <div key={c.moduleId}>{renderLibre ? renderLibre(c) : null}</div>)}</div>}
          </div>
        )}
      </>
    ), 'tous les exercices de ton niveau');
  }

  // « + » : exercices des niveaux ouverts, les plus pertinents d'abord.
  function renderAjout() {
    const dansSeance = new Set(elements.map((e) => e.moduleId));
    const zonesSeance = new Set(elements.map((e) => zones[e.moduleId]).filter(Boolean));
    const domainesSeance = new Set(elements.map((e) => e.brancheJournal));
    const candidats = catalogue.filter((c) => !dansSeance.has(c.moduleId) && !c.recuperation);
    const maitrise = (c: ElementSeance) => techniqueOk.has(c.moduleId) || c.statut === 'acquis';
    const score = (c: ElementSeance) =>
      (cycle && c.brancheJournal === cycle.axe ? 2 : 0)
      + (zones[c.moduleId] && [...zonesSeance].some((z) => (OPPOSEES[z as string] ?? []).includes(zones[c.moduleId])) ? 1 : 0)
      + (!domainesSeance.has(c.brancheJournal) ? 1 : 0);
    const recommandes = candidats.filter(maitrise).sort((a, b) => score(b) - score(a));
    const decouverte = candidats.filter((c) => !maitrise(c));
    const rangee = (c: ElementSeance) => (
      <div key={c.moduleId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: `1px solid ${COULEURS.bordure}` }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.couleur, flexShrink: 0 }} />
        <span style={{ flexGrow: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: COULEURS.texte }}>{c.exercice.nom}</span>
          <span style={{ display: 'block', fontSize: 11.5, color: COULEURS.texteFaible }}>{c.libelleNiveau}{c.statut === 'acquis' ? ' · validé' : techniqueOk.has(c.moduleId) ? ' · 💪' : ''}</span>
        </span>
        <button type="button" disabled={!perso.peutAjouter} onClick={() => perso.ajouter(c.moduleId)}
          style={{ flexShrink: 0, minHeight: 34, padding: '6px 12px', borderRadius: 999, border: `1px solid ${perso.peutAjouter ? c.couleur : COULEURS.bordure}`, background: 'transparent', color: perso.peutAjouter ? COULEURS.texte : COULEURS.texteFaible, fontSize: 13, fontWeight: 600, cursor: perso.peutAjouter ? 'pointer' : 'default', fontFamily: 'inherit' }}>
          Ajouter
        </button>
      </div>
    );
    return (
      <div style={{ marginTop: 12, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: COULEURS.texte }}>Ajouter un exercice</span>
          <button type="button" onClick={() => setAjoutOuvert(false)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: COULEURS.texteAtt, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>Fermer</button>
        </div>
        <p style={{ fontSize: 12, color: perso.peutAjouter ? COULEURS.texteFaible : '#FFC24B', margin: '0 0 6px' }}>
          {perso.peutAjouter ? `${MAX_AJOUTS - perso.ajouts.length} ajout${MAX_AJOUTS - perso.ajouts.length > 1 ? 's' : ''} possible${MAX_AJOUTS - perso.ajouts.length > 1 ? 's' : ''} aujourd'hui, parmi les niveaux déjà ouverts.` : `${MAX_AJOUTS} ajouts maximum par séance : retires-en un pour en ajouter un autre.`}
        </p>
        {recommandes.length > 0 && <p style={{ fontSize: 11.5, color: '#00FF91', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, margin: '10px 0 2px' }}>Recommandés</p>}
        {recommandes.slice(0, 8).map(rangee)}
        {decouverte.length > 0 && <p style={{ fontSize: 11.5, color: COULEURS.texteAtt, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, margin: '12px 0 2px' }}>En découverte</p>}
        {decouverte.slice(0, 8).map(rangee)}
        {candidats.length === 0 && <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '6px 0 0' }}>Tous les exercices de tes niveaux ouverts sont déjà dans ta séance.</p>}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, marginInline: 'auto' }}>
      <button type="button" onClick={onFermer} style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, cursor: 'pointer', fontSize: 13, padding: '6px 0', fontFamily: 'inherit' }}>← Accueil</button>
      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 26, letterSpacing: 0.5, margin: '6px 0 2px', color: COULEURS.texte, textTransform: 'uppercase' }}>Séance du jour</h2>
      {questionActive === null && essentielFait && (
        <p style={{ border: '1px solid #00FF9166', background: 'rgba(0,255,145,0.07)', color: '#00FF91', borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, margin: '0 0 12px' }}>
          ✓ L'essentiel est fait : séance réussie.
        </p>
      )}

      {questionActive === null && cycle && (
        <div style={{ border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: '10px 12px', marginBottom: 12 }}>
          <button type="button" aria-expanded={prioriteOuverte} onClick={() => setPrioriteOuverte((o) => !o)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: COULEURS.texte, textAlign: 'left', minHeight: 32 }}>
            <span style={{ fontSize: 14 }}>Priorité : <strong>{cycle.options.find((o) => o.cle === cycle.axe)?.label}</strong></span>
            <span style={{ marginLeft: 'auto', fontSize: 12, color: COULEURS.texteAtt }}>{prioriteOuverte ? 'Fermer' : 'Changer'}</span>
          </button>
          {prioriteOuverte && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 14px', marginTop: 8 }}>
                {cycle.branches.map((b) => (
                  <span key={b.domaine} style={{ fontSize: 12, color: b.couleur, fontWeight: 600, whiteSpace: 'nowrap' }}>{b.label} : {seancesSemaine(b.noeudId)} cette semaine</span>
                ))}
                <span style={{ fontSize: 12, color: seancesTotalSemaine >= 3 ? '#00FF91' : COULEURS.texteAtt, fontWeight: 600, whiteSpace: 'nowrap' }}>
                  Semaine : {seancesTotalSemaine} séance{seancesTotalSemaine > 1 ? 's' : ''} sur 3 à 5{seancesTotalSemaine > 5 ? ' — pense à récupérer' : ''}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {cycle.options.filter((o) => o.cle !== cycle.axe).map((o) => (
                  <button key={o.cle} type="button" onClick={() => { onChangerCycle({ axe: o.cle }); setPrioriteOuverte(false); }} style={{ fontSize: 13, padding: '7px 12px', minHeight: 34, borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer', fontFamily: 'inherit' }}>
                    Plutôt {o.label}{o.cle === cycle.suggestion ? ' (suggéré)' : ''}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .question-arrivee { animation: question-arrivee 260ms ease-out; }
        .question-aspiree { animation: question-aspiree 380ms ease-in forwards; pointer-events: none; }
        .pastille-vive { animation: pastille-vive 700ms ease-out; }
        @keyframes question-arrivee { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes question-aspiree { to { opacity: 0; transform: translateY(-40px) scale(0.12); } }
        @keyframes pastille-vive { 0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,0,170,0.7); } 40% { transform: scale(1.12); } 100% { transform: scale(1); box-shadow: 0 0 0 12px rgba(255,0,170,0); } }
        @media (prefers-reduced-motion: reduce) { .question-arrivee, .question-aspiree, .pastille-vive { animation-duration: 1ms; } }
      ` }} />
      {questionActive && renderQuestion(questionActive)}
      {modeChoisi && (questionActive === null || modification) && (
        <div aria-hidden={modification || undefined} style={modification ? { opacity: 0.35, pointerEvents: 'none', filter: 'blur(1px)' } : undefined}>
          {mode === 'amenagee' ? renderAmenagee() : <>{renderReglage()}{renderModeLibre()}</>}
        </div>
      )}
      {modeChoisi && questionActive === null && (mode === 'libre' || cibleReglee) && (<>
      {/* Ajouter un exercice : en séance libre seulement (Sylvain, 09/12/2026). */}
      {mode === 'libre' && (ajoutOuvert ? renderAjout() : (
        <button type="button" onClick={() => setAjoutOuvert(true)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14, minHeight: 36, padding: 0, border: 'none', background: 'transparent', color: COULEURS.texteAtt, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
          <Plus size={17} /> Ajouter un exercice <span style={{ color: COULEURS.texteFaible, fontWeight: 400 }}>({perso.ajouts.length}/{MAX_AJOUTS})</span>
        </button>
      ))}
      {retires.length > 0 && (
        <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>
          Retiré{retires.length > 1 ? 's' : ''} aujourd'hui :{' '}
          {retires.map((r, i) => (
            <span key={r.moduleId}>{i > 0 ? ', ' : ''}{r.exercice.nom} <button type="button" onClick={() => perso.remettre(r.moduleId)} style={{ background: 'none', border: 'none', padding: 0, color: COULEURS.texteAtt, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit' }}>remettre</button></span>
          ))}
        </p>
      )}

      {section('Fin de séance', '#FFFFFF', etat === 'fait' ? (
          <>
            <p style={{ margin: 0, fontSize: 14, color: '#00FF91' }}>✓ Séance consignée dans ton journal (sujet « Séances du jour »). {faits > 0 ? `Ta présence compte : chaque jour de pratique noté rapporte ${XP_PAR_SEANCE} XP (jusqu'à ${SEANCES_RECOMPENSEES_PAR_SEMAINE} jours par semaine).` : ''}</p>
            <p style={{ margin: '8px 0 0', fontSize: 13, color: COULEURS.texteAtt, fontStyle: 'italic' }}>« {phraseDuJour(2)} »</p>
          </>
        ) : (
          <>
            <p style={{ fontSize: 12.5, color: COULEURS.texteAtt, margin: '0 0 8px' }}>
              <strong style={{ color: faits > 0 ? '#00FF91' : COULEURS.texte }}>{faits}/{travail.length}</strong> exercice{travail.length > 1 ? 's' : ''} noté{faits > 1 ? 's' : ''} aujourd'hui
              {progressionEtape && progressionEtape.total > 0 && <> · {progressionEtape.titre} : {progressionEtape.faits}/{progressionEtape.total} validés</>}
            </p>
            <textarea
              value={ressenti} onChange={(ev) => setRessenti(ev.target.value)} rows={2}
              placeholder="Ton ressenti en quelques mots (facultatif)"
              style={{ width: '100%', boxSizing: 'border-box', background: COULEURS.surfaceForte, border: `1px solid ${COULEURS.bordure}`, borderRadius: 8, padding: '10px 12px', color: COULEURS.texte, fontSize: 14, fontFamily: 'inherit', resize: 'vertical', lineHeight: 1.5 }}
            />
            <button type="button" onClick={terminer} disabled={!peutTerminer || etat === 'envoi'} style={{ marginTop: 10, background: peutTerminer ? GRADIENT : COULEURS.surfaceForte, color: peutTerminer ? 'white' : COULEURS.texteFaible, border: 'none', borderRadius: 999, padding: '10px 20px', fontWeight: 600, fontSize: 14, cursor: peutTerminer ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
              Terminer la séance
            </button>
          </>
        ))}
      </>)}
    </div>
  );
}

// Un exercice de la séance : une ligne compacte (numéro, nom, objectif) ;
// ouvert, une rangée d'actions et un seul panneau à la fois.
// Rappels de la théorie « Les formats d'entraînement » (texte validé le 09/12/2026).
const RAPPELS_FORMAT: Record<string, string> = {
  quarante: 'Très peu de répétitions, souvent : tu crées les connexions et du volume, petit à petit.',
  circuit: 'Seulement des exercices réalisables : du volume sans trop te fatiguer sur un même exercice.',
  bisets: "Deux exercices opposés en alternance : l'un récupère pendant que l'autre travaille.",
  series: 'Récupération complète entre chaque série : la qualité d\'abord, ou la consolidation avant la validation.',
  libre: 'À ton rythme, sans format imposé.',
};
type Panneau = 'noter' | 'details';
const DERNIERS_MESSAGES = new Map<string, { texte: string; t: number }>();

function ExerciceSeance({ element: e, numero, autres, fait, ouvert, onBasculer, onOuvrirVideo, onTheorie, dansFormat, isole, onRetirer, renderEnvoi, defaut }: {
  defaut?: 'quarante' | 'series';
  element: ElementSeance; numero: number; autres: ElementSeance[]; fait: boolean; ouvert: boolean;
  onBasculer: () => void; onOuvrirVideo: (url: string, titre: string, details?: DetailsVideo) => void; onTheorie?: (moduleId: string) => void;
  dansFormat?: string; // l'exercice suit le format du bloc (circuit, bi-set)
  isole?: boolean; // objectif prioritaire : pas d'alternance
  onRetirer?: () => void;
  renderEnvoi?: (e: ElementSeance) => ReactNode;
}) {
  const aFormat = familleFormat(e.moduleId, e.exercice.theme, e.recuperation) !== 'recuperation';
  const { prioritaires, secondaires, etats: etatsLigne } = useFormats();
  const etatLigne = etatsLigne.get(e.moduleId);
  const consigneVisible = aFormat && !dansFormat;
  // Une consigne visible à l'ouverture : pas de panneau en plus par défaut.
  const [panneau, setPanneau] = useState<Panneau | null>(e.recuperation ? 'details' : consigneVisible ? null : 'noter');
  const { parModule } = usePerfs();
  const max = maximumConnu(parModule.get(e.moduleId) ?? []);
  // Une seule consigne du jour, sur la ligne : elle suit le format de la séance.
  const pour = e.libelleNiveau.replace(/^Outil · /, 'outil pour ').replace(/^Régression · /, 'régression de ');
  const consigneDuJour = e.recuperation ? 'Outil santé'
    : dansFormat === 'outils' ? 'Pas encore : ses outils en circuit'
    : dansFormat === 'circuit' ? (e.outilDe ? `Dans le circuit · ${pour}` : 'Dans le circuit')
    : dansFormat === 'bi-set' ? 'Dans le bi-set'
    : dansFormat === 'libre' ? 'À ton rythme'
    : dansFormat === 'travail' ? 'Temps de travail : 10 à 15 min, ou au feeling'
    : dansFormat === 'test' ? 'Test : fais-le au mieux et note où tu en es'
    : dansFormat === 'essai' ? (etatLigne === 'difficile' ? 'Pas réalisable proprement : à part, à ton rythme' : 'À part, à ton rythme')
    // Le format ne s'affiche que dans le réglage : ici, le rôle de l'exercice.
    : defaut ? (e.outilDe ? pour : prioritaires.has(e.moduleId) ? 'Objectif du moment' : secondaires.has(e.moduleId) ? 'En complément' : e.ajoute ? 'Ajouté' : '')
    : e.libelleNiveau;
  const outils = (e.exercice.outils ?? []).filter((o) => o.videoUrl);
  const prio = prioritaires.has(e.moduleId);
  // Le format du jour, très court, pour la ligne sous la vidéo.
  const objectifChiffre = lireObjectif(e.exercice.critereValidation);
  const formatCourt = e.recuperation ? null
    : dansFormat === 'circuit' ? 'Circuit'
    : dansFormat === 'bi-set' ? 'Bi-set'
    : dansFormat === 'libre' || dansFormat === 'essai' ? 'À ton rythme'
    : dansFormat === 'travail' ? '10 à 15 min'
    : dansFormat === 'test' ? 'Test'
    : defaut === 'quarante' && modeSuivi(e.moduleId, e.exercice.critereValidation) === 'reps'
      ? `40/90${max ? `, ${repsQuaranteNonante(max.valeur)} rép. toutes les 90 s` : ''}`
    : defaut === 'series' ? (objectifChiffre.series ? `${objectifChiffre.series} séries` : 'Séries')
    : null;
  const objCourt = e.outilDe || e.recuperation ? null : objectifCourt(e.exercice.critereValidation);
  const detailsVideo: DetailsVideo = { resume: [formatCourt && `Aujourd'hui : ${formatCourt}`, objCourt && `Objectif : ${objCourt}`].filter(Boolean).join(' · ') || undefined };
  // Le message survit au déplacement de la ligne (la séance se réorganise quand l'état change).
  const [message, setMessageEtat] = useState<{ texte: string; n: number } | null>(() => {
    const d = DERNIERS_MESSAGES.get(e.moduleId);
    return d && Date.now() - d.t < 4500 ? { texte: d.texte, n: 0 } : null;
  });
  const setMessage = (f: (m: { texte: string; n: number } | null) => { texte: string; n: number }) => {
    // Écrit tout de suite : si la ligne se déplace, la nouvelle le retrouve.
    DERNIERS_MESSAGES.set(e.moduleId, { texte: f(null).texte, t: Date.now() });
    setMessageEtat((m) => f(m));
  };
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessageEtat(null), 4500);
    return () => clearTimeout(t);
  }, [message]);
  const onglets: { id: Panneau | 'video'; label: string; icone: React.ReactNode }[] = [
    ...(e.exercice.videoUrl ? [{ id: 'video' as const, label: 'Vidéo', icone: <Play size={17} /> }] : []),
    ...(!e.recuperation ? [{ id: 'noter' as const, label: 'Noter', icone: <PencilLine size={17} /> }] : []),
    { id: 'details', label: 'Détails', icone: <Info size={17} /> },
  ];

  return (
    <div style={{ border: `1px solid ${ouvert ? e.couleur : fait ? `${e.couleur}66` : COULEURS.bordure}`, borderRadius: 12, background: ouvert ? `${e.couleur}0d` : 'transparent' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
      <button type="button" onClick={onBasculer} aria-expanded={ouvert}
        style={{ display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, minWidth: 0, minHeight: 56, padding: '10px 4px 10px 12px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: COULEURS.texte }}>
        <span style={{ flexShrink: 0, width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${e.couleur}`, background: fait ? e.couleur : 'transparent', color: fait ? '#04121A' : e.couleur, fontSize: 13, fontWeight: 700 }}>
          {fait ? <Check size={15} strokeWidth={3} /> : null}
        </span>
        <span style={{ flexGrow: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 600, lineHeight: 1.25 }}>{prio && <span style={{ color: '#FFC24B' }} aria-label="Ma priorité">★ </span>}{e.exercice.nom}</span>
          <span style={{ display: 'block', fontSize: 12, color: e.aRetravailler ? '#ff6b6b' : COULEURS.texteFaible, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {e.statut === 'acquis' ? '✓ Validé · ' : e.statut === 'en_attente' ? 'Vidéo envoyée · ' : e.aRetravailler ? 'À retravailler · ' : ''}{e.ajoute ? 'Ajouté · ' : ''}{consigneDuJour}
          </span>
        </span>
        {fait && !ouvert && <span style={{ flexShrink: 0, fontSize: 12, color: '#00FF91', fontWeight: 600 }}>noté</span>}
      </button>
      <button type="button" onClick={onBasculer} aria-label={ouvert ? 'Fermer' : 'Ouvrir'} style={{ flexShrink: 0, background: 'none', border: 'none', padding: '10px 12px 10px 4px', cursor: 'pointer', lineHeight: 0 }}>
        {ouvert ? <ChevronDown size={18} color={COULEURS.texteFaible} /> : <ChevronRight size={18} color={COULEURS.texteFaible} />}
      </button>
      </div>
      {message && (
        <p role="status" style={{ margin: '0 12px 10px', fontSize: 12.5, fontWeight: 600, color: COULEURS.texte, lineHeight: 1.45 }}>{message.texte}</p>
      )}

      {ouvert && (
        <div style={{ padding: '0 12px 12px' }}>
          {consigneVisible && <div style={{ marginBottom: 10 }}><FormatExercice element={e} autres={autres} isole={isole} defaut={defaut} /></div>}
          {!e.recuperation && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 8px' }}>
              <span style={{ fontSize: 12, color: COULEURS.texteFaible }}>Où j'en suis</span>
              <Voyants moduleId={e.moduleId} taille={18} onMessage={(t) => setMessage((m) => ({ texte: t, n: (m?.n ?? 0) + 1 }))} />
            </div>
          )}
          <div role="tablist" style={{ display: 'flex', gap: 6 }}>
            {onglets.map((o) => {
              const actif = o.id === panneau;
              return (
                <button key={o.id} type="button" role={o.id === 'video' ? undefined : 'tab'} aria-selected={o.id === 'video' ? undefined : actif}
                  onClick={() => (o.id === 'video' ? onOuvrirVideo(e.exercice.videoUrl, e.exercice.nom, detailsVideo) : setPanneau(panneau === o.id ? null : o.id))}
                  style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minHeight: 52, padding: '7px 4px', borderRadius: 10, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    border: `1px solid ${actif ? e.couleur : COULEURS.bordure}`, background: actif ? `${e.couleur}26` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt }}>
                  <span style={{ lineHeight: 0, color: e.couleur }}>{o.icone}</span><span>{o.label}</span>
                </button>
              );
            })}
          </div>

          {panneau && <div style={{ marginTop: 10 }}>
            {panneau === 'noter' && !e.recuperation && <SuiviPerf moduleId={e.moduleId} couleur={e.couleur} critere={e.exercice.critereValidation} />}
            {panneau === 'details' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 11, color: e.couleur, letterSpacing: 0.8, fontWeight: 600 }}>{e.recuperation ? 'OUTIL SANTÉ' : e.libelleNiveau.toUpperCase()}</span>
                {e.exercice.critereValidation && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texte, lineHeight: 1.5 }}><strong style={{ color: e.couleur }}>Objectif à valider :</strong> {e.exercice.critereValidation}</p>}
                {e.exercice.consigne && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.55 }}>{e.exercice.consigne}</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <OutilsExercice outils={outils} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} />
                  {!e.recuperation && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: COULEURS.texteAtt }}><BoutonCoeur moduleId={e.moduleId} /> J'aime</span>}
                </div>
                {!e.recuperation && <BoutonBlocage moduleId={e.moduleId} exercice={e.exercice} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie ? () => onTheorie(e.moduleId) : undefined} />}
                {!e.recuperation && !e.outilDe && renderEnvoi?.(e)}
                {onRetirer && (
                  <button type="button" onClick={onRetirer} style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: '4px 0', color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <X size={13} /> {e.outilDe ? 'Retirer du circuit' : 'Retirer de ma séance'}
                  </button>
                )}
              </div>
            )}
          </div>}
        </div>
      )}
    </div>
  );
}
