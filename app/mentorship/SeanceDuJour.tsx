'use client';

// « Ma séance du jour » : une séance composée automatiquement à partir des
// objectifs en cours de l'élève (choisis par ArbreCompetences). Pour chaque
// exercice : consigne, objectif de réalisation, vidéo de référence, outils,
// et le suivi chiffré pour noter ce qui a été fait. À la fin, un clic
// consigne la séance dans le journal d'entraînement.
// Durée : 60 min proposées par défaut, simple suggestion. L'essentiel (priorité n° 1) :
// s'il est fait, la séance est réussie.

import { useEffect, useState, type ReactNode } from 'react';
import { Timer, ChevronDown, ChevronRight, Play, PencilLine, Repeat, Info, Check, Plus, X } from 'lucide-react';
import { useSeancePerso, useModeSeance } from './ajouts-seance';
import { jourParisAujourdhui } from '@/lib/mentorship-engagement';
import { MAX_AJOUTS, CIRCUIT_MIN, CIRCUIT_MAX, DUREES, dureeCircuit, formerBiSets, OPPOSEES, phaseObjectif, LIBELLES_PHASE, ECHAUFFEMENT_ARMURE_MIN, ECHAUFFEMENT_BRANCHES_MIN, slug, routineEchauffement, estPassif, ECHAUFFEMENT_GENERAL, type PhaseObjectif } from '@/lib/mentorship-seance';
import { maximumConnu, meilleureTenue } from '@/lib/mentorship-formats';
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
import { FormatExercice, SeanceTestMax, CircuitSeance, useFormats } from './Formats';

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
  onOuvrirVideo: (url: string, titre: string) => void;
  onFermer: () => void;
  onTheorie?: (moduleId: string) => void;
  catalogue?: ElementSeance[]; // exercices des niveaux ouverts, pour « + »
  coeurs?: ElementSeance[]; // coups de cœur (mode Libre)
  progressionEtape?: ProgressionEtape | null;
  renderLibre?: (e: ElementSeance) => ReactNode; // exercice présenté comme dans l'arbre
  renderEnvoi?: (e: ElementSeance) => ReactNode; // envoi de la vidéo de validation
}) {
  const { parModule } = usePerfs();
  const { techniqueOk, zones } = useFormats();
  const perso = useSeancePerso();
  const [mode, setMode] = useModeSeance();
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
  const premierANoter = elements.find((e) => !e.recuperation && perfDuJour(e.moduleId).length === 0)?.moduleId ?? null;
  const [ouvert, setOuvert] = useState<string | null | undefined>(undefined);
  const exerciceOuvert = ouvert === undefined ? premierANoter : ouvert;
  const [prioriteOuverte, setPrioriteOuverte] = useState(false);

  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [formatBloc, setFormatBloc] = useState<'circuit' | 'bisets' | 'unparun' | null>(null);
  let numero = 0;
  const ligne = (e: ElementSeance, opts: { dansFormat?: string; retirable?: boolean; isole?: boolean; defaut?: 'quarante' | 'series' } = {}) => {
    numero += 1;
    return (
      <ExerciceSeance key={e.moduleId}
        element={e} numero={numero} autres={elements} dansFormat={opts.dansFormat} isole={opts.isole} defaut={opts.defaut}
        fait={!e.recuperation && perfDuJour(e.moduleId).length > 0}
        ouvert={exerciceOuvert === e.moduleId}
        onBasculer={() => setOuvert(exerciceOuvert === e.moduleId ? null : e.moduleId)}
        onRetirer={opts.retirable || e.ajoute ? () => perso.retirer(e.moduleId) : undefined}
        onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie} renderEnvoi={renderEnvoi}
      />
    );
  };
  const titreBloc = (titre: string, couleur: string, detail?: string) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '14px 0 6px' }}>
      <span style={{ fontSize: 11.5, color: couleur, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700 }}>{titre}</span>
      {detail && <span style={{ marginLeft: 'auto', fontSize: 11.5, color: COULEURS.texteFaible, whiteSpace: 'nowrap' }}>{detail}</span>}
    </div>
  );
  const liste = (items: ReactNode[]) => <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{items}</div>;

  // Mode Aménagé (méthode de Sylvain, 06/12/2026) :
  //  - échauffement compté dans la séance ;
  //  - chaque objectif selon sa phase : pas encore maîtrisé -> ses outils et
  //    régressions d'abord ; peu de répétitions -> 40/90 ; volume correct ->
  //    bi-set avec un objectif opposé ou une régression. Jamais en circuit ;
  //  - outils et autres exercices : isolés en découverte, en circuit une fois 💪 ;
  //  - s'il reste du temps : compléter avec des outils.
  const { regressions } = useBlocages();
  const outilsDe = (e: ElementSeance): ElementSeance[] => {
    const liste = [
      ...(e.exercice.outils ?? []).filter((o) => o.videoUrl && !estPassif(o.nom)).map((o) => ({ ...o, type: 'outil' as const })),
      ...(regressions[e.moduleId] ?? []).slice(0, 1).map((r) => ({ ...r, type: 'regression' as const })),
    ];
    return liste.map((o) => ({
      moduleId: `${e.moduleId}::${o.type}::${slug(o.nom)}`,
      exercice: { id: slug(o.nom), nom: o.nom, videoUrl: o.videoUrl, consigne: 'Les repères sont donnés dans la vidéo.', critereValidation: '' } as unknown as ElementSeance['exercice'],
      libelleNiveau: `${o.type === 'outil' ? 'Outil' : 'Régression'} · ${e.exercice.nom}`,
      couleur: e.couleur, brancheJournal: e.brancheJournal, aRetravailler: false, bloc: 'Outils', outilDe: e.moduleId,
    }));
  };
  function renderAmenagee() {
    const enArmure = elements.some((e) => e.essentiel && e.brancheJournal === 'tronc');
    const echauffement = enArmure ? ECHAUFFEMENT_ARMURE_MIN : ECHAUFFEMENT_BRANCHES_MIN;
    const objectifs = elements.filter((e) => e.essentiel && !e.recuperation).map((e) => {
      const perfs = parModule.get(e.moduleId) ?? [];
      const mode = modeSuivi(e.moduleId, e.exercice.critereValidation);
      const max = maximumConnu(perfs);
      const phase = phaseObjectif({
        propre: techniqueOk.has(e.moduleId), mode,
        maxReps: max ? max.valeur : null, maxSec: meilleureTenue(perfs),
        cibleSec: mode === 'temps' ? baseCircuit(e.moduleId, e.exercice.critereValidation, 'temps').valeur : null,
      });
      return { ...e, phase };
    });
    const recups = elements.filter((e) => e.recuperation);
    const autres = elements.filter((e) => !e.essentiel && !e.recuperation);
    // Bi-sets : objectifs en phase bi-set, appariés entre eux (pousser / tirer…) ;
    // un objectif sans partenaire prend sa régression.
    const enBiSet = objectifs.filter((o) => o.phase === 'bisets');
    const { paires, seuls: sansPartenaire } = formerBiSets(enBiSet, (e) => zones[e.moduleId]);
    const pairesRegression = sansPartenaire
      .map((o) => [o, outilsDe(o).find((t) => t.moduleId.includes('::regression::'))] as const)
      .filter((x): x is readonly [typeof x[0], ElementSeance] => !!x[1]);
    // Sans partenaire ni régression : l'objectif reste en séries.
    const seulsEnSeries = sansPartenaire.filter((o) => !pairesRegression.some(([a]) => a.moduleId === o.moduleId)).map((o) => ({ ...o, phase: 'series' as PhaseObjectif }));
    // Outils au service des objectifs pas encore à l'aise (phases outils et
    // 40/90), pris tour à tour d'un objectif à l'autre, tant qu'il reste du temps.
    const parObjectif = objectifs.filter((o) => o.phase === 'outils' || o.phase === 'quarante').map(outilsDe);
    const candidatsOutils: ElementSeance[] = [];
    for (let i = 0; parObjectif.some((l) => l[i]); i += 1) for (const l of parObjectif) if (l[i] && !candidatsOutils.some((x) => x.exercice.nom === l[i].exercice.nom)) candidatsOutils.push(l[i]);
    // Récupération (respiration) et stretch passif : hors du temps de séance.
    const dureeFixe = echauffement + autres.length * DUREES.exercice
      + objectifs.reduce((t, o) => t + (o.phase === 'quarante' ? DUREES.quaranteNonante : o.phase === 'bisets' ? DUREES.biSet / 2 : DUREES.exercice), 0);
    const budgetOutils = Math.max(0, dureeChoisie - dureeFixe);
    // 💪 d'abord (circuit, plus court), puis en découverte.
    const tries = [...candidatsOutils.filter((t) => techniqueOk.has(t.moduleId)), ...candidatsOutils.filter((t) => !techniqueOk.has(t.moduleId))];
    const outils = tries.slice(0, Math.max(objectifs.some((o) => o.phase === 'outils') ? 2 : 0, Math.floor(budgetOutils / DUREES.outil)));
    const outilsRestants = candidatsOutils.length - outils.length;
    const complements = [...outils, ...autres];
    const aDecouvrir = complements.filter((e) => !techniqueOk.has(e.moduleId));
    const propres = complements.filter((e) => techniqueOk.has(e.moduleId));
    const circuitOk = propres.length >= CIRCUIT_MIN;
    const choix = formatBloc === 'unparun' || !circuitOk ? 'unparun' : 'circuit';
    const dansCircuit = choix === 'circuit' ? propres.slice(0, CIRCUIT_MAX) : [];
    const horsCircuit = choix === 'circuit' ? propres.slice(CIRCUIT_MAX) : propres;

    const dureeObjectifs = objectifs.reduce((t, o) => t + (o.phase === 'quarante' ? DUREES.quaranteNonante : o.phase === 'bisets' ? DUREES.biSet / 2 : DUREES.exercice), 0) + (paires.length + pairesRegression.length > 0 ? DUREES.finFormat : 0);
    const dureeItem = (e: ElementSeance) => (e.outilDe ? DUREES.outil : DUREES.exercice);
    const dureeComplements = aDecouvrir.reduce((t, e) => t + dureeItem(e), 0) + (dansCircuit.length > 0 ? dureeCircuit(dansCircuit.length, 3) + DUREES.finFormat : 0) + horsCircuit.reduce((t, e) => t + dureeItem(e), 0);
    const total = echauffement + dureeObjectifs + dureeComplements;
    // Temps restant : on propose de compléter avec les outils des objectifs déjà à l'aise.
    const reste = dureeChoisie - total;
    const outilsEnPlus = reste >= 10 ? objectifs.filter((o) => o.phase === 'bisets' || o.phase === 'series' || o.phase === 'inconnu').flatMap(outilsDe)
      .filter((t) => !complements.some((c) => c.exercice.nom === t.exercice.nom)) : [];

    const ligneObjectif = (o: ElementSeance & { phase: PhaseObjectif }) => ligne(o, { isole: true, defaut: o.phase === 'quarante' ? 'quarante' : 'series' });
    return (
      <>
        <p style={{ fontSize: 12.5, color: total > dureeChoisie + 5 ? '#FFC24B' : COULEURS.texteAtt, margin: '0 0 4px' }}>
          ≈ {total} min prévues pour {formaterDuree(dureeChoisie)}, échauffement compris{total > dureeChoisie + 5 ? ' : retire un exercice, ou garde le reste pour une autre séance.' : '.'}
        </p>
        <SeanceTestMax elements={[...objectifs, ...complements]} />

        {titreBloc('Échauffement', '#FFC24B', `≈ ${echauffement} min`)}
        {(() => {
          const r = routineEchauffement({ armure: enArmure, priorite: cycle?.axe ?? null, jour: Math.floor(Date.now() / 86400000) });
          const carte = (nom: string, detail: string, url: string | null) => (
            <button type="button" disabled={!url} onClick={() => url && onOuvrirVideo(url, nom)}
              style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', minHeight: 52, margin: '0 0 6px', padding: '9px 12px', borderRadius: 12, border: '1px solid rgba(255,194,75,0.5)', background: 'transparent', cursor: url ? 'pointer' : 'default', fontFamily: 'inherit' }}>
              <span style={{ flexShrink: 0, width: 30, height: 30, borderRadius: '50%', border: '1.5px solid #FFC24B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{url ? <Play size={14} color="#FFC24B" fill="#FFC24B" /> : <span style={{ color: '#FFC24B', fontSize: 13, fontWeight: 700 }}>1</span>}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600, color: COULEURS.texte }}>{nom}</span>
                <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible }}>{detail}</span>
              </span>
            </button>
          );
          return (
            <>
              {carte(ECHAUFFEMENT_GENERAL.nom, ECHAUFFEMENT_GENERAL.videoUrl ? "D'abord : articulations et corps entier" : "D'abord : articulations et corps entier (vidéo bientôt disponible)", ECHAUFFEMENT_GENERAL.videoUrl)}
              {carte(r.nom, enArmure ? 'Puis la routine du jour' : `Puis la routine du jour · au moins ${ECHAUFFEMENT_BRANCHES_MIN} minutes en tout`, r.videoUrl)}
            </>
          );
        })()}

        {objectifs.length > 0 && (
          <>
            {titreBloc(objectifs[0].bloc, '#ff00aa', `≈ ${dureeObjectifs} min`)}
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 6px', lineHeight: 1.45 }}>Jamais en circuit. Selon où tu en es : d'abord ses outils, puis 40/90, puis bi-sets.</p>
            {liste([...objectifs.filter((o) => o.phase !== 'bisets'), ...seulsEnSeries].map(ligneObjectif))}
            {[...paires.map(([a1, a2]) => [a1, a2] as const), ...pairesRegression].map(([a1, a2], i) => (
              <div key={a1.moduleId} style={{ border: '1px solid rgba(255,0,170,0.4)', borderRadius: 14, padding: 8, marginTop: 8 }}>
                <p style={{ fontSize: 12, color: '#ff00aa', fontWeight: 700, margin: '2px 4px 4px' }}>Bi-set {i + 1}</p>
                {a2 ? (
                  <>
                    <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '0 4px 8px', lineHeight: 1.45 }}>
                      Une série de « {a1.exercice.nom} », puis une série de « {a2.exercice.nom} » : l'un récupère pendant que l'autre travaille.
                    </p>
                    {liste([ligneObjectif(a1), ligne(a2, { dansFormat: 'bi-set' })])}
                  </>
                ) : (
                  <>
                    <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '0 4px 8px' }}>Pas de partenaire aujourd'hui : en séries.</p>
                    {liste([ligneObjectif(a1)])}
                  </>
                )}
              </div>
            ))}
          </>
        )}

        {complements.length > 0 && (
          <>
            {titreBloc(outils.length > 0 ? 'Outils et compléments' : 'Compléments', '#00FF91', `≈ ${dureeComplements} min`)}
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 6px', lineHeight: 1.45 }}>
              Isolés tant qu'ils sont en découverte ; touche 💪 quand ta technique est propre : {circuitOk ? 'ils passent en circuit.' : `dès ${CIRCUIT_MIN}, ils passent en circuit.`}
            </p>
            {aDecouvrir.length > 0 && liste(aDecouvrir.map((e) => ligne(e, { retirable: !e.outilDe })))}
            {propres.length > 0 && (
              <>
                {circuitOk && (
                  <div role="radiogroup" aria-label="Format" style={{ display: 'flex', gap: 6, margin: '10px 0 6px' }}>
                    {([['circuit', 'Circuit'], ['unparun', 'Un par un']] as const).map(([cle, label]) => (
                      <button key={cle} type="button" role="radio" aria-checked={choix === cle} onClick={() => setFormatBloc(cle)}
                        style={{ minHeight: 36, padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
                          border: `1px solid ${choix === cle ? '#00FF91' : COULEURS.bordure}`, background: choix === cle ? 'rgba(0,255,145,0.15)' : 'transparent', color: choix === cle ? COULEURS.texte : COULEURS.texteAtt }}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {dansCircuit.length > 0 && (
                  <>
                    <CircuitSeance elements={dansCircuit} />
                    {liste(dansCircuit.map((e) => ligne(e, { dansFormat: 'circuit', retirable: !e.outilDe })))}
                  </>
                )}
                {horsCircuit.length > 0 && <div style={{ marginTop: 8 }}>{liste(horsCircuit.map((e) => ligne(e, { retirable: !e.outilDe })))}</div>}
              </>
            )}
          </>
        )}

        {outilsEnPlus.length > 0 && (
          <>
            {titreBloc('Pour compléter', COULEURS.texteAtt, `il te reste ≈ ${reste} min`)}
            <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 6px' }}>Si tu as le temps : les outils de tes objectifs.</p>
            {liste(outilsEnPlus.slice(0, 4).map((e) => ligne(e)))}
          </>
        )}
        {outilsRestants > 0 && (
          <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>
            {outilsRestants} autre{outilsRestants > 1 ? 's' : ''} outil{outilsRestants > 1 ? 's' : ''} pour tes objectifs, pour une autre séance ou si tu allonges celle-ci.
          </p>
        )}

        {(() => {
          const passifs = objectifs.flatMap((o) => (o.exercice.outils ?? []).filter((t) => t.videoUrl && estPassif(t.nom)))
            .filter((t, i, l) => l.findIndex((x) => x.nom === t.nom) === i);
          if (passifs.length === 0 && recups.length === 0) return null;
          return (
            <>
              {titreBloc('En dehors de ta séance', '#C9A7FF', 'non compté')}
              <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 6px', lineHeight: 1.45 }}>Récupération et stretch passif : à un autre moment de la journée, pas au milieu de l'entraînement. Ils ne comptent pas dans la durée de ta séance.</p>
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
          );
        })()}
      </>
    );
  }

  // Mode Libre : pas de structure, les exercices présentés comme dans l'arbre.
  const [coeursOuverts, setCoeursOuverts] = useState(false);
  function renderModeLibre() {
    const travailLibre = elements.filter((e) => !e.recuperation);
    return (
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
    );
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
      <p style={{ fontSize: 13, color: COULEURS.texteAtt, margin: '0 0 8px' }}>
        <strong style={{ color: faits > 0 ? '#00FF91' : COULEURS.texte }}>{faits}/{travail.length}</strong> exercice{travail.length > 1 ? 's' : ''} noté{travail.length > 1 ? 's' : ''} aujourd'hui
      </p>
      {progressionEtape && progressionEtape.total > 0 && (
        <div style={{ margin: '0 0 12px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 12.5 }}>
            <span style={{ color: COULEURS.texte, fontWeight: 600 }}>{progressionEtape.titre}</span>
            <span style={{ marginLeft: 'auto', color: progressionEtape.couleur, fontWeight: 700 }}>{progressionEtape.faits}/{progressionEtape.total} validés</span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: COULEURS.bordure, overflow: 'hidden', marginTop: 5 }}>
            <div style={{ height: '100%', width: `${Math.max(3, (progressionEtape.faits / progressionEtape.total) * 100)}%`, background: progressionEtape.couleur }} />
          </div>
        </div>
      )}

      <MinuteurSeance />

      {essentielFait && (
        <p style={{ border: '1px solid #00FF9166', background: 'rgba(0,255,145,0.07)', color: '#00FF91', borderRadius: 12, padding: '10px 14px', fontSize: 14, fontWeight: 600, margin: '0 0 12px' }}>
          ✓ L'essentiel est fait : séance réussie.
        </p>
      )}

      {cycle && (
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

      <div role="tablist" aria-label="Mode de séance" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, marginBottom: 6 }}>
        {(['amenagee', 'libre'] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            style={{ flex: 1, minHeight: 40, borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 700,
              background: mode === m ? GRADIENT : 'transparent', color: mode === m ? 'white' : COULEURS.texteAtt }}>
            {m === 'amenagee' ? 'Aménagée' : 'Libre'}
          </button>
        ))}
      </div>
      <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 12px', textAlign: 'center' }}>
        {mode === 'amenagee' ? "Organisée pour ton objectif, avec des formats." : 'Sans structure : tu pratiques comme tu veux.'}
      </p>

      {mode === 'amenagee' ? renderAmenagee() : renderModeLibre()}

      {ajoutOuvert ? renderAjout() : (
        <button type="button" onClick={() => setAjoutOuvert(true)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', marginTop: 12, minHeight: 46, borderRadius: 12, border: `1px dashed ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texte, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
          <Plus size={17} /> Ajouter un exercice <span style={{ color: COULEURS.texteFaible, fontWeight: 400 }}>({perso.ajouts.length}/{MAX_AJOUTS})</span>
        </button>
      )}
      {retires.length > 0 && (
        <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '8px 0 0' }}>
          Retiré{retires.length > 1 ? 's' : ''} aujourd'hui :{' '}
          {retires.map((r, i) => (
            <span key={r.moduleId}>{i > 0 ? ', ' : ''}{r.exercice.nom} <button type="button" onClick={() => perso.remettre(r.moduleId)} style={{ background: 'none', border: 'none', padding: 0, color: COULEURS.texteAtt, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit' }}>remettre</button></span>
          ))}
        </p>
      )}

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
              value={ressenti} onChange={(ev) => setRessenti(ev.target.value)} rows={2}
              placeholder="Ton ressenti en quelques mots (facultatif)"
              style={{ width: '100%', boxSizing: 'border-box', background: COULEURS.surfaceForte, border: `1px solid ${COULEURS.bordure}`, borderRadius: 8, padding: '10px 12px', color: COULEURS.texte, fontSize: 14, fontFamily: 'inherit', resize: 'vertical', lineHeight: 1.5 }}
            />
            <button type="button" onClick={terminer} disabled={!peutTerminer || etat === 'envoi'} style={{ marginTop: 10, background: peutTerminer ? GRADIENT : COULEURS.surfaceForte, color: peutTerminer ? 'white' : COULEURS.texteFaible, border: 'none', borderRadius: 999, padding: '10px 20px', fontWeight: 600, fontSize: 14, cursor: peutTerminer ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
              Terminer la séance
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Un exercice de la séance : une ligne compacte (numéro, nom, objectif) ;
// ouvert, une rangée d'actions et un seul panneau à la fois.
type Panneau = 'noter' | 'format' | 'details';

function ExerciceSeance({ element: e, numero, autres, fait, ouvert, onBasculer, onOuvrirVideo, onTheorie, dansFormat, isole, onRetirer, renderEnvoi, defaut }: {
  defaut?: 'quarante' | 'series';
  element: ElementSeance; numero: number; autres: ElementSeance[]; fait: boolean; ouvert: boolean;
  onBasculer: () => void; onOuvrirVideo: (url: string, titre: string) => void; onTheorie?: (moduleId: string) => void;
  dansFormat?: string; // l'exercice suit le format du bloc (circuit, bi-set)
  isole?: boolean; // objectif prioritaire : pas d'alternance
  onRetirer?: () => void;
  renderEnvoi?: (e: ElementSeance) => ReactNode;
}) {
  const aFormat = familleFormat(e.moduleId, e.exercice.theme, e.recuperation) !== 'recuperation';
  const [panneau, setPanneau] = useState<Panneau>(e.recuperation ? 'details' : 'noter');
  const outils = (e.exercice.outils ?? []).filter((o) => o.videoUrl);
  const { techniqueOk, basculerTechnique } = useFormats();
  const techOk = techniqueOk.has(e.moduleId);
  const [message, setMessage] = useState<{ ok: boolean; n: number } | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);
  function basculerOk() {
    basculerTechnique(e.moduleId);
    setMessage((m) => ({ ok: !techOk, n: (m?.n ?? 0) + 1 }));
  }
  const onglets: { id: Panneau | 'video'; label: string; icone: React.ReactNode }[] = [
    ...(e.exercice.videoUrl ? [{ id: 'video' as const, label: 'Vidéo', icone: <Play size={17} /> }] : []),
    ...(!e.recuperation ? [{ id: 'noter' as const, label: 'Noter', icone: <PencilLine size={17} /> }] : []),
    ...(aFormat ? [{ id: 'format' as const, label: 'Format', icone: <Repeat size={17} /> }] : []),
    { id: 'details', label: 'Détails', icone: <Info size={17} /> },
  ];

  return (
    <div style={{ border: `1px solid ${ouvert ? e.couleur : fait ? `${e.couleur}66` : COULEURS.bordure}`, borderRadius: 12, background: ouvert ? `${e.couleur}0d` : 'transparent' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
      <button type="button" onClick={onBasculer} aria-expanded={ouvert}
        style={{ display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, minWidth: 0, minHeight: 56, padding: '10px 4px 10px 12px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: COULEURS.texte }}>
        <span style={{ flexShrink: 0, width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${e.couleur}`, background: fait ? e.couleur : 'transparent', color: fait ? '#04121A' : e.couleur, fontSize: 13, fontWeight: 700 }}>
          {fait ? <Check size={15} strokeWidth={3} /> : numero}
        </span>
        <span style={{ flexGrow: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 600, lineHeight: 1.25 }}>{e.exercice.nom}</span>
          <span style={{ display: 'block', fontSize: 12, color: e.aRetravailler ? '#ff6b6b' : COULEURS.texteFaible, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {e.outilDe ? 'Repères dans la vidéo · ' : ''}{e.statut === 'acquis' ? '✓ Validé · ' : e.statut === 'en_attente' ? 'Vidéo envoyée · ' : e.aRetravailler ? 'À retravailler · ' : ''}{e.ajoute ? 'Ajouté · ' : ''}{e.essentiel && !e.recuperation ? `Objectif${e.phase ? ` · ${LIBELLES_PHASE[e.phase]}` : ''} · ` : ''}{e.recuperation ? 'Outil santé' : (e.exercice.critereValidation || e.libelleNiveau)}
          </span>
        </span>
        {fait && !ouvert && <span style={{ flexShrink: 0, fontSize: 12, color: '#00FF91', fontWeight: 600 }}>noté</span>}
      </button>
      {!e.recuperation && (
        <button type="button" onClick={basculerOk} aria-pressed={techOk}
          aria-label={techOk ? 'Technique propre (toucher pour retirer)' : 'Marquer ma technique comme propre'}
          style={{ flexShrink: 0, width: 38, height: 38, marginRight: 4, borderRadius: '50%', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: 0,
            border: `1.5px solid ${techOk ? '#00FF91' : COULEURS.bordure}`, background: techOk ? 'rgba(0,255,145,0.28)' : 'transparent',
            boxShadow: techOk ? '0 0 10px rgba(0,255,145,0.45)' : 'none', filter: techOk ? 'none' : 'grayscale(1)', opacity: techOk ? 1 : 0.55 }}>
          💪
        </button>
      )}
      <button type="button" onClick={onBasculer} aria-label={ouvert ? 'Fermer' : 'Ouvrir'} style={{ flexShrink: 0, background: 'none', border: 'none', padding: '10px 12px 10px 4px', cursor: 'pointer', lineHeight: 0 }}>
        {ouvert ? <ChevronDown size={18} color={COULEURS.texteFaible} /> : <ChevronRight size={18} color={COULEURS.texteFaible} />}
      </button>
      </div>
      {message && (
        <p role="status" style={{ margin: '0 12px 10px', fontSize: 12.5, fontWeight: 600, color: message.ok ? '#00FF91' : COULEURS.texteAtt }}>
          {message.ok ? '💪 Technique propre : cet exercice peut entrer dans un circuit.' : 'Technique à reprendre : il sort du circuit.'}
        </p>
      )}

      {ouvert && (
        <div style={{ padding: '0 12px 12px' }}>
          <div role="tablist" style={{ display: 'flex', gap: 6 }}>
            {onglets.map((o) => {
              const actif = o.id === panneau;
              return (
                <button key={o.id} type="button" role={o.id === 'video' ? undefined : 'tab'} aria-selected={o.id === 'video' ? undefined : actif}
                  onClick={() => (o.id === 'video' ? onOuvrirVideo(e.exercice.videoUrl, e.exercice.nom) : setPanneau(o.id))}
                  style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minHeight: 52, padding: '7px 4px', borderRadius: 10, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    border: `1px solid ${actif ? e.couleur : COULEURS.bordure}`, background: actif ? `${e.couleur}26` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt }}>
                  <span style={{ lineHeight: 0, color: e.couleur }}>{o.icone}</span><span>{o.label}</span>
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 10 }}>
            {panneau === 'noter' && !e.recuperation && <SuiviPerf moduleId={e.moduleId} couleur={e.couleur} critere={e.exercice.critereValidation} />}
            {panneau === 'format' && aFormat && (dansFormat
              ? <p style={{ margin: 0, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.5 }}>Cet exercice fait partie de ton {dansFormat} : suis le format du bloc. Note tes séries ici si tu veux.</p>
              : <FormatExercice element={e} autres={autres} isole={isole} defaut={defaut} />)}
            {panneau === 'details' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 11, color: e.couleur, letterSpacing: 0.8, fontWeight: 600 }}>{e.recuperation ? 'OUTIL SANTÉ' : e.libelleNiveau.toUpperCase()}</span>
                {e.exercice.critereValidation && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texte, lineHeight: 1.5 }}><strong style={{ color: e.couleur }}>Objectif :</strong> {e.exercice.critereValidation}</p>}
                {e.exercice.consigne && <p style={{ margin: 0, fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.55 }}>{e.exercice.consigne}</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <OutilsExercice outils={outils} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} />
                  {!e.recuperation && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: COULEURS.texteAtt }}><BoutonCoeur moduleId={e.moduleId} /> J'aime</span>}
                </div>
                {!e.recuperation && <BoutonBlocage moduleId={e.moduleId} exercice={e.exercice} couleur={e.couleur} onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie ? () => onTheorie(e.moduleId) : undefined} />}
                {!e.recuperation && !e.outilDe && renderEnvoi?.(e)}
                {onRetirer && (
                  <button type="button" onClick={onRetirer} style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: '4px 0', color: COULEURS.texteFaible, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <X size={13} /> Retirer de ma séance
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
