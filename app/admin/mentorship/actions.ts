'use server';

import { supabaseServer, supabaseAdmin } from '@/lib/supabase-server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { BRANCHES, TRONC } from '@/lib/mentorship-modules';
import { notifierRetourVideo, notifierReponseBlocage } from '@/lib/mentorship-notifs';

function echouer(message: string): never {
  redirect(`/admin/mentorship?erreur=${encodeURIComponent(message)}`);
}

function reussir(message: string): never {
  redirect(`/admin/mentorship?succes=${encodeURIComponent(message)}`);
}

async function verifierAdmin() {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profil } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profil || profil.role !== 'admin') echouer('Accès refusé.');
  return user;
}

function domaineDuNoeud(moduleId: string): string {
  const tronc = TRONC.find((t) => t.id === moduleId);
  if (tronc) return 'tronc';
  return BRANCHES.find((n) => n.id === moduleId)?.domaine ?? 'tronc';
}

// Valide une soumission — et, si Sylvain a rempli le champ "thème observé",
// enregistre au passage une ligne dans le bilan de compétences de l'élève.
// C'est la façon la plus naturelle d'alimenter ce suivi : au moment où il
// regarde la vidéo, sans lui créer de tâche admin séparée.
export async function validerSoumission(formData: FormData) {
  await verifierAdmin();
  const admin = supabaseAdmin();
  const eleveId = formData.get('eleve_id') as string;
  const moduleId = formData.get('module_id') as string;
  const theme = (formData.get('theme') as string)?.trim();
  const noteSuivi = (formData.get('note_suivi') as string)?.trim();

  const { error } = await admin.from('mentorship_progression')
    .update({ statut: 'acquis', commentaire_coach: null, reviewed_at: new Date().toISOString() })
    .eq('eleve_id', eleveId).eq('module_id', moduleId);
  if (error) echouer(error.message);

  if (theme) {
    await admin.from('mentorship_suivi_competence').insert({
      eleve_id: eleveId,
      domaine: domaineDuNoeud(moduleId),
      exercice_ou_theme: theme,
      statut: 'acquis',
      commentaire: noteSuivi || null,
    });
  }

  await notifierRetourVideo(eleveId, moduleId, 'acquis');
  revalidatePath('/admin/mentorship');
  reussir('Vidéo validée.');
}

export async function refuserSoumission(formData: FormData) {
  await verifierAdmin();
  const admin = supabaseAdmin();
  const eleveId = formData.get('eleve_id') as string;
  const moduleId = formData.get('module_id') as string;
  const commentaire = (formData.get('commentaire') as string)?.trim() || null;
  const theme = (formData.get('theme') as string)?.trim();

  const { error } = await admin.from('mentorship_progression')
    .update({ statut: 'refuse', commentaire_coach: commentaire, reviewed_at: new Date().toISOString() })
    .eq('eleve_id', eleveId).eq('module_id', moduleId);
  if (error) echouer(error.message);

  if (theme) {
    await admin.from('mentorship_suivi_competence').insert({
      eleve_id: eleveId,
      domaine: domaineDuNoeud(moduleId),
      exercice_ou_theme: theme,
      statut: 'difficulte_recurrente',
      commentaire: commentaire,
    });
  }

  await notifierRetourVideo(eleveId, moduleId, 'refuse', commentaire);
  revalidatePath('/admin/mentorship');
  reussir('Retour envoyé à l\'élève.');
}

// Réponse à un signalement de blocage (facultative) : l'élève la voit sous
// l'exercice et la reçoit par push + email. Dans tous les cas, le signalement
// passe en « traité ».
export async function repondreBlocage(formData: FormData) {
  await verifierAdmin();
  const admin = supabaseAdmin();
  const id = String(formData.get('blocage_id') ?? '');
  const reponse = formData.get('sans_reponse') ? '' : String(formData.get('reponse') ?? '').trim().slice(0, 2000);
  const { data: b } = await admin.from('mentorship_blocage').select('eleve_id, module_id').eq('id', id).maybeSingle();
  if (!b) echouer('Signalement introuvable.');
  const maj = reponse ? { reponse, repondu_le: new Date().toISOString(), traite: true } : { traite: true };
  const { error } = await admin.from('mentorship_blocage').update(maj).eq('id', id);
  if (error) echouer(error.message);
  if (reponse) await notifierReponseBlocage(b.eleve_id, b.module_id, reponse);
  revalidatePath('/admin/mentorship');
  reussir(reponse ? 'Réponse envoyée.' : 'Signalement marqué comme traité.');
}
