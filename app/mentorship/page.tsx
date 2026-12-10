import { jourParis, jourParisAujourdhui } from '@/lib/mentorship-engagement';
import { supabaseServer } from '@/lib/supabase-server';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { TRONC, BRANCHES, TOUS_LES_NOEUDS, STRUCTURE_SEANCE, noeudSansReponses, statutXP, xpGagneParNoeud, niveauGlobal, courbeXPParJour, estNoeudAcquisDepuisProgression, estNoeudDeverrouille, xpNoeudExercices, pourcentageFlammeNoeud, badgeEleve } from '@/lib/mentorship-modules';
import { calculerStatsProgression } from '@/lib/stats-progression';
import { palierMaxDeFormule } from '@/lib/formules';
import { COULEURS, GRADIENT_TEXTE, POLICE_DISPLAY } from '@/lib/theme';
import ArbreCompetences from './ArbreCompetences';
import { PerfsProvider, type Perf } from './SuiviPerf';
import type { QuestionRevision } from './RevisionDuJour';
import { choisirQuestionDuJour, serieSemaines, calculerBadges, xpPresence, xpPrioriteTenue, type LigneRevision } from '@/lib/mentorship-engagement';
import { CoeursProvider } from './Coeurs';
import { BlocagesProvider } from './Blocages';
import { etapesPrecedentes, type Blocage, type FicheChaine } from '@/lib/mentorship-blocage';
import type { Ressenti } from '@/lib/mentorship-formats';
import { FormatsProvider, type LigneEtat } from './Formats';
import type { BilanEntree } from '@/lib/mentorship-bilan-entree';
import { DOMAINE_COULEURS, DOMAINE_LABELS, COULEUR_TRONC, type Domaine } from '@/lib/mentorship-modules';

export const dynamic = 'force-dynamic';

type Progression = {
  module_id: string;
  statut: 'en_attente' | 'acquis' | 'refuse' | null;
  quiz_reussi: boolean;
  quiz_score: number | null;
  quiz_valide_le: string | null;
  reviewed_at: string | null;
  video_url: string | null;
  commentaire_coach: string | null;
  premiere_video_url: string | null;
  premiere_video_date: string | null;
};

export default async function MentorshipPage({ searchParams }: { searchParams: { erreur?: string; succes?: string } }) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profil } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  const vueEleve = profil?.role === 'admin' && cookies().get('mentorat_vue')?.value === 'eleve';
  // Accès conditionné à un abonnement de catégorie 'mentorat' actif — un
  // élève peut très bien avoir ça EN PLUS d'un pass collectif ou d'un
  // coaching, les trois catégories étant désormais indépendantes.
  const { data: aboMentorat } = await supabase
    .from('abonnements')
    .select('gele, branches, formule_nom')
    .eq('eleve_id', user.id)
    .eq('categorie', 'mentorat')
    .eq('abonnement_actif', true)
    .maybeSingle();
  const accesAutorise = !!aboMentorat && !aboMentorat.gele;
  // Palier maximum accessible sur les 5 branches à la fois, déduit de la
  // formule Mentorat active. null = illimité (ancienne formule globale, ou
  // ancienne formule par branche -- traitée comme illimité par défaut le
  // temps de la transition vers le nouveau modèle).
  const palierAutorise = aboMentorat?.formule_nom ? palierMaxDeFormule(aboMentorat.formule_nom) : null;

  if (!accesAutorise) {
    return (
      <main style={{ maxWidth: 480, margin: '0 auto', padding: 20 }}>
        <h1 style={{ fontFamily: POLICE_DISPLAY, fontSize: 32, letterSpacing: 0.5 }}>MENTORAT</h1>
        <p style={{ color: COULEURS.texteAtt }}>
          Cette page est réservée aux élèves ayant le Mentorat actif.
          {' '}Rends-toi sur <a href="/mentorat/candidature" style={{ color: '#f0a' }}>la page de candidature</a> pour
          demander à rejoindre le programme, ou contacte Sylvain si tu penses qu'il y a une erreur.
        </p>
      </main>
    );
  }

  const [{ data: progressionData }, { data: suiviData }, { data: defisHistoriqueData }] = await Promise.all([
    supabase
      .from('mentorship_progression')
      .select('module_id, statut, quiz_reussi, quiz_score, quiz_valide_le, reviewed_at, submitted_at, video_url, commentaire_coach, premiere_video_url, premiere_video_date')
      .eq('eleve_id', user.id),
    supabase
      .from('mentorship_suivi_competence')
      .select('domaine, exercice_ou_theme, statut, commentaire, updated_at')
      .eq('eleve_id', user.id),
    supabase
      .from('mentorship_defi_valide')
      .select('jour')
      .eq('eleve_id', user.id),
  ]);

  const progression = new Map<string, Progression>((progressionData ?? []).map((p: Progression) => [p.module_id, p]));

  // Calcul de l'XP total à partir de la progression réelle (pas de colonne
  // dédiée à maintenir : le total se recalcule à chaque affichage). Les
  // nœuds à exercices indépendants (modèle v4) utilisent leur propre calcul
  // (une part d'XP par exercice + bonus par progression validée).
  const idsModulesAcquis = new Set(
    (progressionData ?? []).filter((p: Progression) => p.statut === 'acquis').map((p: Progression) => p.module_id)
  );
  const estModuleAcquis = (id: string) => idsModulesAcquis.has(id);

  let xpTotal = 0;
  for (const noeud of TOUS_LES_NOEUDS) {
    if (noeud.exercices && noeud.exercices.length > 0) {
      xpTotal += xpNoeudExercices(noeud, estModuleAcquis);
    } else {
      const p = progression.get(noeud.id);
      xpTotal += xpGagneParNoeud(noeud, statutXP(p?.statut ?? null, p?.quiz_reussi ?? false));
    }
  }

  // Stats de l'onglet "Progression" — historiques bruts des outils Force
  // (reps_par_set) et Figures (tentatives, en secondes tenues), + le
  // journal d'entraînement pour la régularité. La Locomotion ne
  // journalise rien pour l'instant (métronome/combinaisons seulement).
  const { data: historiqueForce } = await supabase
    .from('historique_reps_sets')
    .select('exercice, reps_par_set, cree_le')
    .eq('eleve_id', user.id);
  const { data: historiqueFigures } = await supabase
    .from('historique_figures')
    .select('figure, tentatives, cree_le')
    .eq('eleve_id', user.id);
  const { data: historiqueJournal } = await supabase
    .from('journal_entrainement')
    .select('cree_le')
    .eq('eleve_id', user.id);
  const { data: historiqueLocomotion } = await supabase
    .from('historique_locomotion')
    .select('duree_secondes, nb_combinaisons, cree_le')
    .eq('eleve_id', user.id);
  const statsProgression = calculerStatsProgression(
    historiqueForce ?? [],
    historiqueFigures ?? [],
    historiqueJournal ?? [],
    historiqueLocomotion ?? []
  );

  // Liaison quêtes de l'arbre <-> bibliothèque d'objectifs : faite par
  // correspondance d'URL vidéo au moment de l'affichage (jamais stockée en
  // dur dans mentorship-modules.ts) — reste à jour automatiquement si la
  // bibliothèque évolue, et évite de modifier ce gros fichier généré à la
  // main. Seuls id + video_url sont nécessaires ici, pas besoin du reste.
  const { data: objectifsUrls } = await supabase
    .from('objectifs_mentorship')
    .select('id, video_url')
    .not('video_url', 'is', null);
  const objectifIdParUrl: Record<string, string> = {};
  for (const o of objectifsUrls ?? []) {
    if (o.video_url) objectifIdParUrl[o.video_url] = o.id;
  }

  // Badge élève (dépassement) : % de nœuds acquis dont la flamme est
  // Légendaire ou plus — recalculé en continu à chaque affichage.
  const noeudsAcquis = TOUS_LES_NOEUDS.filter((n) => estNoeudAcquisDepuisProgression(n, estModuleAcquis));
  const flammesNoeudsAcquis = noeudsAcquis.map((n) => pourcentageFlammeNoeud(n, estModuleAcquis));
  const badge = badgeEleve(flammesNoeudsAcquis);

  // Les nœuds envoyés au client n'ont jamais les bonnes réponses du QCM.
  // Suivi chiffré par objectif (table mentorship_perf) : chargé une fois, partagé à toute la page.
  const { data: perfsData } = await supabase
    .from('mentorship_perf')
    .select('id, module_id, series, valeur, unite, charge_kg, cree_le, test_max, note')
    .eq('eleve_id', user.id)
    .order('cree_le', { ascending: false })
    .limit(1000);
  const perfsInitiales = (perfsData ?? []) as Perf[];

  // Présence récompensée : XP pour chaque jour de pratique noté (plafonné par semaine).
  const presence = xpPresence(perfsInitiales.map((p) => p.cree_le));
  // Priorité du jour choisie par l'élève, et XP quand elle a été tenue.
  const { data: prioritesData } = await supabase.from('mentorship_priorite_jour').select('jour, priorite').eq('eleve_id', user.id).order('jour', { ascending: false }).limit(400);
  const prioritesRecentes = (prioritesData ?? []).map((p) => ({ jour: String(p.jour), priorite: String(p.priorite) }));
  const prioriteTenue = xpPrioriteTenue(prioritesRecentes, perfsInitiales);
  xpTotal += presence.total + prioriteTenue.total;
  const niveau = niveauGlobal(xpTotal);
  const courbeXP = courbeXPParJour(progressionData ?? [], defisHistoriqueData ?? [], [...presence.parJour, ...prioriteTenue.parJour]);

  // Coups de cœur (exercices pratiqués pour le plaisir).
  const { data: coeursData } = await supabase.from('mentorship_coeur').select('module_id').eq('eleve_id', user.id);
  const coeursInitiaux = (coeursData ?? []).map((c) => c.module_id as string);

  // Mode accéléré de l'Armure (option de parcours propre à l'élève).
  const { data: optionsData } = await supabase.from('mentorship_options').select('armure_acceleree').eq('eleve_id', user.id).maybeSingle();
  const armureAcceleree = !!optionsData?.armure_acceleree;

  // Bilan d'entrée (null tant que l'élève ne l'a pas rempli).
  const { data: bilanData } = await supabase.from('mentorship_bilan').select('experience, points_forts, points_faibles, objectif, seances_semaine, blessures').eq('eleve_id', user.id).maybeSingle();
  const bilanEntree = (bilanData ?? null) as BilanEntree | null;

  // --- Révision espacée : question du jour parmi les QCM déjà réussis ---
  const { data: revisionsData } = await supabase
    .from('mentorship_revision')
    .select('question_id, boite, prochaine_le, derniere_le, nb_justes')
    .eq('eleve_id', user.id);
  const revisions = (revisionsData ?? []) as (LigneRevision & { nb_justes: number })[];
  const noeudsQcmReussi = TOUS_LES_NOEUDS.filter((n) => n.qcm.length > 0 && progression.get(n.id)?.quiz_reussi);
  const maintenant = new Date();
  const choix = choisirQuestionDuJour(noeudsQcmReussi.flatMap((n) => n.qcm.map((q) => q.id)), revisions, maintenant);
  let questionRevision: QuestionRevision | null = null;
  if (choix.questionId) {
    const n = noeudsQcmReussi.find((x) => x.qcm.some((q) => q.id === choix.questionId))!;
    const q = n.qcm.find((x) => x.id === choix.questionId)!;
    questionRevision = {
      id: q.id, question: q.question, choix: q.choix,
      libelleNiveau: `${n.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[n.domaine as Domaine]} · niveau ${n.niveau}`,
      couleur: n.domaine === 'tronc' ? COULEUR_TRONC : DOMAINE_COULEURS[n.domaine as Domaine],
    };
  }

  // --- Série de semaines actives et badges ---
  const datesActivite: string[] = [
    ...(historiqueJournal ?? []).map((e) => e.cree_le),
    ...perfsInitiales.map((p) => p.cree_le),
    ...revisions.map((r) => r.derniere_le),
    ...(historiqueForce ?? []).map((e) => e.cree_le),
    ...(historiqueFigures ?? []).map((e) => e.cree_le),
    ...(historiqueLocomotion ?? []).map((e) => e.cree_le),
    ...(progressionData ?? []).flatMap((p: any) => [p.submitted_at, p.quiz_valide_le]).filter((d: string | null): d is string => !!d),
  ];
  const serie = serieSemaines(datesActivite, maintenant);
  const idsBonus = new Set(TOUS_LES_NOEUDS.flatMap((n) => (n.progressionBonus ?? []).map((ex) => `${n.id}::${ex.id}`)));
  const exercicesAcquis = [...idsModulesAcquis].filter((id) => id.includes('::'));
  const idsNoeudsAcquis = new Set(noeudsAcquis.map((n) => n.id));
  let paliersBranchesValides = 0;
  for (const nv of [1, 2, 3]) {
    if (BRANCHES.filter((b) => b.niveau === nv).every((b) => idsNoeudsAcquis.has(b.id))) paliersBranchesValides = nv; else break;
  }
  const badges = calculerBadges({
    nbPerfs: perfsInitiales.length,
    nbNotesJournal: (historiqueJournal ?? []).length,
    nbExercicesValides: exercicesAcquis.filter((id) => !idsBonus.has(id)).length,
    nbQuetesSecondairesValidees: exercicesAcquis.filter((id) => idsBonus.has(id)).length,
    armureComplete: TRONC.every((t) => idsNoeudsAcquis.has(t.id)),
    paliersBranchesValides,
    serieSemaines: serie.semaines,
    nbRevisionsJustes: revisions.reduce((s, r) => s + (r.nb_justes ?? 0), 0),
  });

  // Signalements de blocage (et réponses de Sylvain), et outils de récupération
  // des niveaux déjà ouverts, proposés en cas de douleur.
  const { data: blocagesData } = await supabase.from('mentorship_blocage')
    .select('id, module_id, cause, details, message, cree_le, reponse, repondu_le, traite')
    .eq('eleve_id', user.id).order('cree_le', { ascending: false }).limit(200);
  const blocages = (blocagesData ?? []) as Blocage[];
  const outilsRecup = [...new Map(TOUS_LES_NOEUDS
    .filter((n) => estNoeudDeverrouille(n, idsNoeudsAcquis, armureAcceleree))
    .flatMap((n) => (n.exercices ?? []).filter((e) => e.theme === 'recuperation' && e.videoUrl))
    .map((e) => [e.nom, { nom: e.nom, videoUrl: e.videoUrl }])).values()];

  // Version plus facile d'un exercice : l'étape précédente de sa chaîne dans
  // l'outil Progression (même branche, même famille, niveau juste en dessous).
  // Une fiche qui n'apparaît que dans des niveaux encore fermés n'est pas proposée.
  const { data: fichesData } = await supabase.from('objectifs_mentorship').select('id, titre, branche, famille, niveau, video_url, sous_groupe');
  const fiches = (fichesData ?? []) as (FicheChaine & { sous_groupe: string | null })[];
  const idVideo = (url: string) => url.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{6,})/)?.[1] ?? url.trim();
  const ficheParVideo = new Map(fiches.filter((f) => f.video_url).map((f) => [idVideo(f.video_url!), f]));
  const videosOuvertes = new Set<string>();
  const videosDansArbre = new Set<string>();
  for (const n of TOUS_LES_NOEUDS) {
    const ouvert = estNoeudDeverrouille(n, idsNoeudsAcquis, armureAcceleree);
    for (const e of [...(n.exercices ?? []), ...(n.progressionBonus ?? [])]) {
      if (!e.videoUrl) continue;
      videosDansArbre.add(idVideo(e.videoUrl));
      if (ouvert) videosOuvertes.add(idVideo(e.videoUrl));
    }
  }
  const regressions: Record<string, { nom: string; videoUrl: string }[]> = {};
  // Zone travaillée (sous-groupe ou famille de la bibliothèque), pour
  // l'alternance de deux zones opposées et les bi-sets agonistes / antagonistes.
  const zones: Record<string, string> = {};
  for (const n of TOUS_LES_NOEUDS) {
    for (const e of [...(n.exercices ?? []), ...(n.progressionBonus ?? [])]) {
      const fiche = e.videoUrl ? ficheParVideo.get(idVideo(e.videoUrl)) : undefined;
      if (!fiche) continue;
      // Force : la famille (Pousser / Tirer) sert aux bi-sets ; sinon la zone.
      const zone = fiche.famille === 'Pousser' || fiche.famille === 'Tirer' ? fiche.famille : fiche.sous_groupe;
      if (zone) zones[`${n.id}::${e.id}`] = zone;
      const avant = etapesPrecedentes(fiche, fiches).filter((f) => f.video_url && (!videosDansArbre.has(idVideo(f.video_url)) || videosOuvertes.has(idVideo(f.video_url))));
      if (avant.length > 0) regressions[`${n.id}::${e.id}`] = avant.map((f) => ({ nom: f.titre, videoUrl: f.video_url! }));
    }
  }

  // Ressenti de l'élève par exercice : choisit l'étape (Découverte / Structuré /
  // Rythmé) et donc le format proposé dans la séance du jour.
  const { data: ressentisData } = await supabase.from('mentorship_ressenti')
    .select('module_id, experience, sensation, technique, cree_le')
    .eq('eleve_id', user.id).order('cree_le', { ascending: false }).limit(500);
  const ressentis = (ressentisData ?? []) as Ressenti[];
  // Exercices à la technique déclarée propre (💪) : ils peuvent entrer dans le circuit.
  const { data: techniqueOkData } = await supabase.from('mentorship_technique_ok').select('module_id').eq('eleve_id', user.id);
  const techniqueOk = (techniqueOkData ?? []).map((r) => r.module_id as string);
  // État des objectifs (pas encore / réalisable / atteint) et priorités.
  const { data: etatsData } = await supabase.from('mentorship_objectif_etat').select('module_id, etat, prioritaire, secondaire').eq('eleve_id', user.id);
  const etatsObjectifs = (etatsData ?? []) as LigneEtat[];

  const troncPublic = TRONC.map(noeudSansReponses);
  const branchesPublic = BRANCHES.map(noeudSansReponses);

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: 20 }}>
      {/* Fond du Mentorat (Sylvain, 10/12/2026) : nuit sobre, léger halo violet
          en haut et bleuté en bas, à la place du béton. */}
      <div aria-hidden style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(124,92,246,0.16), transparent 70%), radial-gradient(ellipse 80% 40% at 80% 100%, rgba(59,91,219,0.10), transparent 70%), #07080e' }} />
      <h1 style={{ fontFamily: POLICE_DISPLAY, fontSize: 'clamp(28px, 7vw, 40px)', letterSpacing: 0.5, marginBottom: 16 }}>
        LE <span style={GRADIENT_TEXTE}>MENTORAT</span>
      </h1>

      {/* Sylvain peut voir et utiliser son Mentorat exactement comme un élève
          (envoi de vidéo, QCM…) pour tester le parcours, puis revenir à la vue admin. */}
      {profil?.role === 'admin' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: '1px dashed #029FD6', borderRadius: 12, padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
          <span style={{ color: COULEURS.texteAtt }}>{vueEleve ? 'Mode élève (test) : tu vois et utilises le Mentorat comme un élève.' : 'Vue admin : les actions élève (envoi de vidéo…) sont masquées.'}</span>
          <a href={vueEleve ? '/mentorship/vue?mode=admin' : '/mentorship/vue?mode=eleve'} style={{ marginLeft: 'auto', color: '#029FD6', fontWeight: 600, textDecoration: 'none' }}>
            {vueEleve ? 'Revenir à la vue admin' : 'Passer en mode élève'}
          </a>
        </div>
      )}
      {searchParams.erreur && (
        <p style={{ color: '#ff6b6b', fontSize: 13, marginBottom: 12 }}>{searchParams.erreur}</p>
      )}
      {searchParams.succes && (
        <p style={{ color: '#00FF91', fontSize: 13, marginBottom: 12 }}>{searchParams.succes}</p>
      )}

      <PerfsProvider initial={perfsInitiales}>
      <CoeursProvider initiaux={coeursInitiaux}>
      <FormatsProvider initiaux={ressentis} zones={zones} techniqueOkInitiale={techniqueOk} etatsInitiaux={etatsObjectifs}>
      <BlocagesProvider initiaux={blocages} outilsRecup={outilsRecup} regressions={regressions} blessures={bilanEntree?.blessures ?? null}>
      <ArbreCompetences
        tronc={troncPublic}
        branches={branchesPublic}
        progression={progression}
        bilan={suiviData ?? []}
        xpTotal={xpTotal}
        niveau={niveau}
        badge={badge}
        courbeXP={courbeXP}
        statsProgression={statsProgression}
        objectifIdParUrl={objectifIdParUrl}
        structureSeance={STRUCTURE_SEANCE}
        estAdmin={profil?.role === 'admin' && !vueEleve}
        prenom={(profil?.nom as string | null)?.trim().split(/\s+/)[0] ?? null}
        seanceTermineeAujourdhui={(historiqueJournal ?? []).some((j) => jourParis(j.cree_le as string) === jourParisAujourdhui())}
        palierAutorise={palierAutorise}
        serie={serie}
        badges={badges}
        revision={{ question: questionRevision, faiteAujourdhui: choix.faiteAujourdhui }}
        prioritesRecentes={prioritesRecentes}
        armureAcceleree={armureAcceleree}
        bilanEntree={bilanEntree}
      />
      </BlocagesProvider>
      </FormatsProvider>
      </CoeursProvider>
      </PerfsProvider>
    </main>
  );
}
