'use server';

import { notifierVideoSoumise, notifierBlocage } from '@/lib/mentorship-notifs';
import { nettoyerSignalement, resumeBlocage, type Blocage } from '@/lib/mentorship-blocage';
import { BUCKET_VIDEOS, PREFIXE_STOCKAGE, estVideoStockee, cheminVideo, cheminAppartientA } from '@/lib/video-stockee';
import { prochaineRevision, INTERVALLES_REVISION_JOURS } from '@/lib/mentorship-engagement';
import { supabaseServer, supabaseAdmin } from '@/lib/supabase-server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { TOUS_LES_NOEUDS, estNoeudDeverrouille, estNoeudAcquisDepuisProgression, moduleIdExercice } from '@/lib/mentorship-modules';

function echouer(message: string): never {
  redirect(`/mentorship?erreur=${encodeURIComponent(message)}`);
}

const SEUIL_REUSSITE_QCM = 0.8; // 80% de bonnes réponses pour débloquer la vidéo

// Correction du QCM — se fait entièrement ici, côté serveur. Les bonnes
// réponses (`bonneReponse`) ne quittent jamais cette fonction : le
// composant client ne reçoit jamais que les questions sans réponse (voir
// noeudSansReponses() dans lib/mentorship-modules.ts).
//
// On n'écrit en base QUE si le QCM est réussi : un échec ne laisse aucune
// trace, l'élève peut retenter autant de fois qu'il veut sans qu'on ait à
// gérer un état "échoué" dans la table de progression.
// Mode accéléré de l'Armure (option propre à l'élève).
async function armureAcceleree(supabase: ReturnType<typeof supabaseServer>, eleveId: string): Promise<boolean> {
  const { data } = await supabase.from('mentorship_options').select('armure_acceleree').eq('eleve_id', eleveId).maybeSingle();
  return !!data?.armure_acceleree;
}

// L'élève qui a déjà une bonne base ouvre les trois niveaux de l'Armure d'un
// coup. Il doit toujours tous les valider (QCM + vidéos) avant les branches.
export async function activerArmureAcceleree() {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { error } = await supabase.from('mentorship_options').upsert({ eleve_id: user.id, armure_acceleree: true, modifie_le: new Date().toISOString() }, { onConflict: 'eleve_id' });
  if (error) echouer("Le mode accéléré n'a pas pu être activé. Réessaie dans un instant.");
  revalidatePath('/mentorship');
  redirect('/mentorship');
}

// Bilan d'entrée : rempli à la première ouverture du Mentorat, modifiable ensuite.
export async function enregistrerBilan(formData: FormData) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const QUALITES = ['force', 'figures', 'locomotion', 'connexion', 'flexibilite'];
  const experience = String(formData.get('experience') ?? '');
  const seances = String(formData.get('seances_semaine') ?? '');
  if (!['debut', 'moins_1_an', '1_3_ans', 'plus_3_ans'].includes(experience)) echouer("Indique ton expérience de pratique.");
  if (!['1_2', '3', '4_5'].includes(seances)) echouer('Indique combien de séances tu peux faire par semaine.');
  const forts = formData.getAll('points_forts').map(String).filter((q) => QUALITES.includes(q));
  const faibles = formData.getAll('points_faibles').map(String).filter((q) => QUALITES.includes(q));
  const objectifBrut = String(formData.get('objectif') ?? '');
  const objectif = QUALITES.includes(objectifBrut) ? objectifBrut : null;
  const blessures = String(formData.get('blessures') ?? '').trim().slice(0, 1000) || null;
  const { error } = await supabase.from('mentorship_bilan').upsert({
    eleve_id: user.id, experience, points_forts: forts, points_faibles: faibles, objectif,
    seances_semaine: seances, blessures, modifie_le: new Date().toISOString(),
  }, { onConflict: 'eleve_id' });
  if (error) echouer("Ton bilan n'a pas pu être enregistré. Réessaie dans un instant.");
  revalidatePath('/mentorship');
  redirect('/mentorship?succes=' + encodeURIComponent('Merci ! Ton bilan est enregistré : ton parcours en tiendra compte.'));
}

export async function repondreQCM(formData: FormData) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const noeudId = formData.get('noeud_id') as string;
  const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
  if (!noeud) echouer('Compétence introuvable.');
  if (noeud.qcm.length === 0) echouer('Pas de QCM pour ce niveau.');

  const { data: acquisData } = await supabase
    .from('mentorship_progression')
    .select('module_id')
    .eq('eleve_id', user.id)
    .eq('statut', 'acquis');
  // Les niveaux à exercices sont acquis via leurs exercices (module_id
  // « niveau::exercice ») : on en déduit les niveaux acquis avant de
  // vérifier le déverrouillage, sinon le QCM du niveau suivant serait refusé.
  const idsModulesAcquis = new Set((acquisData ?? []).map((d) => d.module_id));
  const idsAcquis = new Set(
    TOUS_LES_NOEUDS.filter((n) => estNoeudAcquisDepuisProgression(n, (id) => idsModulesAcquis.has(id))).map((n) => n.id)
  );
  if (!estNoeudDeverrouille(noeud, idsAcquis, await armureAcceleree(supabase, user.id))) echouer('Ce niveau est encore verrouillé.');

  // Déjà réussi précédemment : rien à refaire, on renvoie directement vers
  // l'écran de soumission vidéo.
  const { data: ligneExistante } = await supabase
    .from('mentorship_progression')
    .select('quiz_reussi')
    .eq('eleve_id', user.id).eq('module_id', noeudId)
    .maybeSingle();
  if (ligneExistante?.quiz_reussi) {
    revalidatePath('/mentorship');
    return;
  }

  let bonnesReponses = 0;
  for (const question of noeud.qcm) {
    const reponseElve = Number(formData.get(`reponse-${question.id}`));
    if (reponseElve === question.bonneReponse) bonnesReponses += 1;
  }
  const score = Math.round((bonnesReponses / noeud.qcm.length) * 100);
  const reussi = bonnesReponses / noeud.qcm.length >= SEUIL_REUSSITE_QCM;

  if (!reussi) {
    redirect(`/mentorship?erreur=${encodeURIComponent(`QCM non validé (${score}%, il faut au moins 80%). Retente quand tu veux.`)}`);
  }

  // Écriture par le serveur uniquement, après correction du QCM ci-dessus :
  // l'élève n'a plus le droit d'écrire lui-même dans sa progression.
  const { error } = await supabaseAdmin().from('mentorship_progression').insert({
    eleve_id: user.id,
    module_id: noeudId,
    quiz_reussi: true,
    quiz_score: score,
    quiz_valide_le: new Date().toISOString(),
  });
  if (error) echouer(error.message);

  revalidatePath('/mentorship');
  redirect(`/mentorship?succes=${encodeURIComponent(`QCM réussi (${score} %) : l'envoi de tes vidéos est débloqué.`)}`);
}

// Correction du QCM avec un résultat renvoyé à l'écran (au lieu d'une
// redirection silencieuse) : l'élève voit tout de suite son score, les
// questions à revoir, et ce que la réussite débloque.
export type ResultatQCM =
  | { ok: true; reussi: boolean; score: number; bonnes: number; total: number; aRevoir: number[] }
  | { ok: false; erreur: string };
export async function corrigerQCM(noeudId: string, reponses: Record<string, number>): Promise<ResultatQCM> {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, erreur: 'Ta session a expiré : reconnecte-toi.' };
  const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
  if (!noeud || noeud.qcm.length === 0) return { ok: false, erreur: 'QCM introuvable.' };

  const { data: acquisData } = await supabase
    .from('mentorship_progression').select('module_id').eq('eleve_id', user.id).eq('statut', 'acquis');
  const idsModulesAcquis = new Set((acquisData ?? []).map((d) => d.module_id));
  const idsAcquis = new Set(
    TOUS_LES_NOEUDS.filter((n) => estNoeudAcquisDepuisProgression(n, (id) => idsModulesAcquis.has(id))).map((n) => n.id)
  );
  if (!estNoeudDeverrouille(noeud, idsAcquis, await armureAcceleree(supabase, user.id))) return { ok: false, erreur: 'Ce niveau est encore verrouillé.' };

  const aRevoir: number[] = [];
  noeud.qcm.forEach((question, i) => { if (Number(reponses?.[question.id]) !== question.bonneReponse) aRevoir.push(i + 1); });
  const total = noeud.qcm.length;
  const bonnes = total - aRevoir.length;
  const score = Math.round((bonnes / total) * 100);
  const reussi = bonnes / total >= SEUIL_REUSSITE_QCM;
  // Chaque tentative est gardée pour le suivi de Sylvain (non bloquant).
  await supabaseAdmin().from('mentorship_qcm_tentative').insert({ eleve_id: user.id, noeud_id: noeudId, score, reussi });
  if (!reussi) return { ok: true, reussi, score, bonnes, total, aRevoir };

  const { data: ligneExistante } = await supabase
    .from('mentorship_progression').select('quiz_reussi').eq('eleve_id', user.id).eq('module_id', noeudId).maybeSingle();
  if (!ligneExistante?.quiz_reussi) {
    // Écriture par le serveur uniquement, après correction ci-dessus.
    const { error } = await supabaseAdmin().from('mentorship_progression').insert({
      eleve_id: user.id, module_id: noeudId, quiz_reussi: true, quiz_score: score, quiz_valide_le: new Date().toISOString(),
    });
    if (error) return { ok: false, erreur: "Ton résultat n'a pas pu être enregistré. Réessaie dans un instant." };
  }
  revalidatePath('/mentorship');
  return { ok: true, reussi, score, bonnes, total, aRevoir };
}

// L'élève soumet le lien de sa vidéo — seulement possible après avoir
// réussi le QCM du niveau (ou en cas de re-soumission après un refus). Ne
// rend jamais le nœud "acquis" directement : ça reste soumis à la
// validation de Sylvain dans /admin/mentorship.
export async function soumettreVideo(formData: FormData) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const noeudId = formData.get('noeud_id') as string;
  const videoUrl = (formData.get('video_url') as string)?.trim();
  if (!videoUrl) echouer('Merci de coller le lien de ta vidéo.');

  const { data: ligneActuelle } = await supabase
    .from('mentorship_progression')
    .select('statut, quiz_reussi, premiere_video_url')
    .eq('eleve_id', user.id)
    .eq('module_id', noeudId)
    .maybeSingle();

  if (ligneActuelle?.statut === 'acquis') echouer('Ce niveau est déjà validé.');
  if (ligneActuelle?.statut === 'en_attente') echouer('Ta vidéo est déjà en attente de validation.');
  const peutSoumettre = ligneActuelle?.quiz_reussi === true || ligneActuelle?.statut === 'refuse';
  if (!peutSoumettre) echouer('Réussis le QCM de ce niveau avant de soumettre ta vidéo.');

  const misAJour: Record<string, unknown> = { statut: 'en_attente', video_url: videoUrl, submitted_at: new Date().toISOString() };
  // On ne garde que la toute première vidéo jamais soumise sur ce module —
  // les resoumissions suivantes ne l'écrasent jamais, pour permettre une
  // comparaison avant/après dans la vue chemin.
  if (!ligneActuelle?.premiere_video_url) {
    misAJour.premiere_video_url = videoUrl;
    misAJour.premiere_video_date = new Date().toISOString();
  }

  const { error } = await supabaseAdmin().from('mentorship_progression')
    .update(misAJour)
    .eq('eleve_id', user.id).eq('module_id', noeudId);

  if (error) echouer(error.message);
  await notifierVideoSoumise(user.id, noeudId);

  revalidatePath('/mentorship');
}

// Soumission vidéo pour un nœud à EXERCICES INDÉPENDANTS (modèle v4,
// branches). Contrairement à `soumettreVideo` (ancien modèle tronc), il n'y
// a pas de QCM à passer avant : chaque exercice (obligatoire ou progression
// bonus) se soumet dès que le nœud est déverrouillé. Ne rend jamais
// l'exercice "acquis" directement — ça reste soumis à la validation de
// Sylvain dans /admin/mentorship, exactement comme l'ancien modèle.
// Cœur de la soumission d'une vidéo d'exercice (lien ou vidéo filmée sur le
// site). Renvoie un message d'erreur, ou null si tout s'est bien passé.
async function enregistrerVideoExercice(noeudId: string, exerciceId: string, videoUrl: string): Promise<string | null> {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'Ta session a expiré : reconnecte-toi.';
  if (!videoUrl) return 'Ajoute ta vidéo avant d\'envoyer.';
  if (estVideoStockee(videoUrl) && !cheminAppartientA(cheminVideo(videoUrl), user.id)) return 'Vidéo invalide.';

  const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
  if (!noeud) return 'Compétence introuvable.';
  const exercice = [...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].find((e) => e.id === exerciceId);
  if (!exercice) return 'Exercice introuvable.';

  const { data: acquisData } = await supabase
    .from('mentorship_progression')
    .select('module_id')
    .eq('eleve_id', user.id)
    .eq('statut', 'acquis');
  const idsModulesAcquis = new Set((acquisData ?? []).map((d) => d.module_id));
  const estModuleAcquis = (id: string) => idsModulesAcquis.has(id);
  const idsNoeudsAcquis = new Set(
    TOUS_LES_NOEUDS.filter((n) => estNoeudAcquisDepuisProgression(n, estModuleAcquis)).map((n) => n.id)
  );
  if (!estNoeudDeverrouille(noeud, idsNoeudsAcquis, await armureAcceleree(supabase, user.id))) return 'Ce niveau est encore verrouillé.';

  // Le QCM du niveau est la porte d'entrée : tant qu'il n'est pas réussi,
  // aucune vidéo d'exercice (obligatoire ou bonus) ne peut être soumise.
  if (noeud.qcm.length > 0 && exercice.theme !== 'recuperation') {
    const { data: ligneNoeud } = await supabase
      .from('mentorship_progression')
      .select('quiz_reussi')
      .eq('eleve_id', user.id).eq('module_id', noeud.id)
      .maybeSingle();
    if (!ligneNoeud?.quiz_reussi) return 'Réussis le QCM de ce niveau avant de soumettre tes vidéos.';
  }

  const moduleId = moduleIdExercice(noeud, exercice);

  const { data: ligneActuelle } = await supabase
    .from('mentorship_progression')
    .select('premiere_video_url, video_url, statut')
    .eq('eleve_id', user.id)
    .eq('module_id', moduleId)
    .maybeSingle();
  if (ligneActuelle?.statut === 'acquis') return 'Cet exercice est déjà validé.';
  if (ligneActuelle?.statut === 'en_attente') return 'Ta vidéo est déjà en attente de validation.';

  const valeurs: Record<string, unknown> = { eleve_id: user.id, module_id: moduleId, statut: 'en_attente', video_url: videoUrl, submitted_at: new Date().toISOString(), video_supprimee_le: null };
  if (!ligneActuelle?.premiere_video_url) {
    valeurs.premiere_video_url = videoUrl;
    valeurs.premiere_video_date = new Date().toISOString();
  }

  const { error } = await supabaseAdmin().from('mentorship_progression')
    .upsert(valeurs, { onConflict: 'eleve_id,module_id' });
  if (error) return "Ta vidéo n'a pas pu être enregistrée. Réessaie dans un instant.";

  // L'ancienne vidéo refusée, remplacée, est supprimée tout de suite (sauf si
  // c'est la toute première, gardée pour la comparaison avant/après).
  const ancienne = ligneActuelle?.video_url;
  if (estVideoStockee(ancienne) && ancienne !== ligneActuelle?.premiere_video_url && ancienne !== videoUrl) {
    await supabaseAdmin().storage.from(BUCKET_VIDEOS).remove([cheminVideo(ancienne)]);
  }

  await notifierVideoSoumise(user.id, moduleId);
  revalidatePath('/mentorship');
  return null;
}

export async function soumettreVideoExercice(formData: FormData) {
  const erreur = await enregistrerVideoExercice(
    formData.get('noeud_id') as string,
    formData.get('exercice_id') as string,
    ((formData.get('video_url') as string) ?? '').trim(),
  );
  if (erreur) echouer(erreur);
}

// Vidéo filmée (ou choisie) sur le site puis déposée dans l'espace de
// stockage par le navigateur de l'élève : on enregistre la soumission.
export async function soumettreVideoStockee(noeudId: string, exerciceId: string, chemin: string): Promise<{ ok: boolean; erreur?: string }> {
  const erreur = await enregistrerVideoExercice(noeudId, exerciceId, `${PREFIXE_STOCKAGE}${chemin}`);
  return erreur ? { ok: false, erreur } : { ok: true };
}

// Révision espacée : l'élève répond à une question d'un QCM qu'il a déjà
// réussi. La bonne réponse n'est révélée qu'ici, après sa réponse.
export async function repondreRevision(questionId: string, reponse: number): Promise<{ ok: boolean; juste: boolean; bonneReponse: number; prochaineDansJours: number }> {
  const echec = { ok: false, juste: false, bonneReponse: -1, prochaineDansJours: 0 };
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return echec;

  const noeud = TOUS_LES_NOEUDS.find((n) => n.qcm.some((q) => q.id === questionId));
  const question = noeud?.qcm.find((q) => q.id === questionId);
  if (!noeud || !question) return echec;

  const { data: ligneNoeud } = await supabase
    .from('mentorship_progression')
    .select('quiz_reussi')
    .eq('eleve_id', user.id).eq('module_id', noeud.id)
    .maybeSingle();
  if (!ligneNoeud?.quiz_reussi) return echec;

  const { data: existante } = await supabase
    .from('mentorship_revision')
    .select('boite, nb_justes, nb_reponses')
    .eq('eleve_id', user.id).eq('question_id', questionId)
    .maybeSingle();

  const juste = reponse === question.bonneReponse;
  const maintenant = new Date();
  const suite = prochaineRevision(existante ? existante.boite : null, juste, maintenant);
  const { error } = await supabase.from('mentorship_revision').upsert({
    eleve_id: user.id,
    question_id: questionId,
    boite: suite.boite,
    prochaine_le: suite.prochaine_le,
    derniere_le: maintenant.toISOString(),
    derniere_juste: juste,
    nb_justes: (existante?.nb_justes ?? 0) + (juste ? 1 : 0),
    nb_reponses: (existante?.nb_reponses ?? 0) + 1,
  }, { onConflict: 'eleve_id,question_id' });
  if (error) return echec;

  return { ok: true, juste, bonneReponse: question.bonneReponse, prochaineDansJours: INTERVALLES_REVISION_JOURS[suite.boite] };
}

// Signalement de blocage sur un exercice : enregistré, puis Sylvain est
// prévenu (push + email). Renvoie la ligne créée pour l'affichage immédiat.
export async function signalerBlocage(moduleId: string, cause: string, reponses: Record<string, string>): Promise<{ ok: true; blocage: Blocage } | { ok: false; erreur: string }> {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, erreur: 'Connecte-toi pour envoyer ton signalement.' };
  const [noeudId, exerciceId] = String(moduleId).split('::');
  const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
  const existe = noeud && [...(noeud.exercices ?? []), ...(noeud.progressionBonus ?? [])].some((e) => e.id === exerciceId);
  if (!existe) return { ok: false, erreur: 'Exercice introuvable.' };
  const propre = nettoyerSignalement(cause, reponses ?? {});
  if (!propre) return { ok: false, erreur: 'Réponds à toutes les questions avant d\'envoyer.' };
  const { data, error } = await supabase.from('mentorship_blocage')
    .insert({ eleve_id: user.id, module_id: moduleId, cause: propre.cause, details: propre.details, message: propre.message })
    .select('id, module_id, cause, details, message, cree_le, reponse, repondu_le, traite')
    .single();
  if (error || !data) return { ok: false, erreur: "Ton signalement n'a pas pu être envoyé. Réessaie dans un instant." };
  await notifierBlocage(user.id, moduleId, resumeBlocage(propre), propre.message);
  return { ok: true, blocage: data as Blocage };
}
