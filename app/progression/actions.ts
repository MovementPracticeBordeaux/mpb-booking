'use server';

import { supabaseAdmin } from '@/lib/supabase-server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { lireAccesProgression } from './acces';
import { EXERCICES_PAR_ID, calculerSaisie, cleConfig, normaliserOptions, PARCOURS, etapesParcours, type Mode } from '@/lib/progression';
import { aujourdhuiParis, ajouterJoursISO } from '@/lib/dates-paris';

async function exigerAcces(): Promise<string> {
  const { userId, acces } = await lireAccesProgression();
  if (!userId) redirect('/login');
  if (!acces) redirect('/progression');
  return userId;
}

export type ExerciceSaisi = {
  exercice: string;
  options: Record<string, unknown>;
  mode: Mode;
  series?: number[];
  repsParRound?: number;
  rounds?: number;
  rpe?: number | null;
};

export async function enregistrerSeance(donnees: { date: string; note: string; exercices: ExerciceSaisi[] }): Promise<{ ok: boolean; erreur?: string }> {
  const eleveId = await exigerAcces();
  const aujourdhui = aujourdhuiParis();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(donnees.date) ? donnees.date : aujourdhui;
  if (date > aujourdhui || date < ajouterJoursISO(aujourdhui, -60)) return { ok: false, erreur: 'Date invalide (60 derniers jours au plus).' };

  const lignes = [];
  for (const ex of (donnees.exercices ?? []).slice(0, 30)) {
    if (!EXERCICES_PAR_ID[ex.exercice] || !['cluster', 'series', 'max'].includes(ex.mode)) continue;
    const calc = calculerSaisie({ mode: ex.mode, series: ex.series, repsParRound: ex.repsParRound, rounds: ex.rounds });
    if (!calc) continue;
    const rpe = Number(ex.rpe);
    lignes.push({
      eleve_id: eleveId,
      exercice: ex.exercice,
      options: normaliserOptions(ex.exercice, ex.options),
      cle_config: cleConfig(ex.exercice, ex.options ?? {}),
      mode: calc.mode,
      series: calc.series,
      reps_par_round: calc.repsParRound,
      rounds: calc.rounds,
      volume: calc.volume,
      meilleure_serie: calc.meilleureSerie,
      rpe: Number.isInteger(rpe) && rpe >= 1 && rpe <= 10 ? rpe : null,
    });
  }
  if (lignes.length === 0) return { ok: false, erreur: 'Ajoute au moins un exercice avec des valeurs.' };

  const admin = supabaseAdmin();
  const { data: seance, error } = await admin.from('progression_seances')
    .insert({ eleve_id: eleveId, date_seance: date, note: (donnees.note ?? '').trim().slice(0, 500) || null })
    .select('id').single();
  if (error || !seance) return { ok: false, erreur: "La séance n'a pas pu être enregistrée." };
  const { error: errEntrees } = await admin.from('progression_entrees').insert(lignes.map((l) => ({ ...l, seance_id: seance.id })));
  if (errEntrees) {
    await admin.from('progression_seances').delete().eq('id', seance.id);
    return { ok: false, erreur: "La séance n'a pas pu être enregistrée." };
  }
  revalidatePath('/progression');
  return { ok: true };
}

export async function supprimerSeance(formData: FormData) {
  const eleveId = await exigerAcces();
  const id = String(formData.get('seance_id') ?? '');
  await supabaseAdmin().from('progression_seances').delete().eq('id', id).eq('eleve_id', eleveId);
  revalidatePath('/progression');
}

export async function ajouterObjectif(formData: FormData) {
  const eleveId = await exigerAcces();
  const titre = String(formData.get('titre') ?? '').trim().slice(0, 120);
  const horizon = formData.get('horizon') === 'moyen' ? 'moyen' : 'court';
  const cleBrute = String(formData.get('cle_config') ?? '');
  const cible = Math.round(Number(formData.get('cible')));
  let cle: string | null = null;
  if (cleBrute) {
    // Seulement une configuration que l'élève a déjà enregistrée.
    const { data } = await supabaseAdmin().from('progression_entrees').select('id').eq('eleve_id', eleveId).eq('cle_config', cleBrute).limit(1);
    if (data && data.length) cle = cleBrute;
  }
  if (!titre) redirect('/progression?onglet=objectifs');
  await supabaseAdmin().from('progression_objectifs').insert({
    eleve_id: eleveId, titre, horizon, cle_config: cle, cible: cle && cible > 0 && cible < 10000 ? cible : null,
  });
  revalidatePath('/progression');
  redirect('/progression?onglet=objectifs');
}

export async function basculerObjectifAtteint(formData: FormData) {
  const eleveId = await exigerAcces();
  const id = String(formData.get('objectif_id') ?? '');
  const admin = supabaseAdmin();
  const { data: obj } = await admin.from('progression_objectifs').select('atteint').eq('id', id).eq('eleve_id', eleveId).maybeSingle();
  if (!obj) return;
  await admin.from('progression_objectifs')
    .update({ atteint: !obj.atteint, atteint_le: obj.atteint ? null : aujourdhuiParis() })
    .eq('id', id).eq('eleve_id', eleveId);
  revalidatePath('/progression');
}

export async function supprimerObjectif(formData: FormData) {
  const eleveId = await exigerAcces();
  const id = String(formData.get('objectif_id') ?? '');
  await supabaseAdmin().from('progression_objectifs').delete().eq('id', id).eq('eleve_id', eleveId);
  revalidatePath('/progression');
}

export async function basculerEtapeParcours(formData: FormData) {
  const eleveId = await exigerAcces();
  const parcoursId = String(formData.get('parcours') ?? '');
  const etape = String(formData.get('etape') ?? '');
  const p = PARCOURS.find((x) => x.id === parcoursId);
  if (!p || !etapesParcours(p).includes(etape)) return;
  const admin = supabaseAdmin();
  const { data: existe } = await admin.from('progression_parcours').select('etape')
    .eq('eleve_id', eleveId).eq('parcours', parcoursId).eq('etape', etape).maybeSingle();
  if (existe) {
    await admin.from('progression_parcours').delete().eq('eleve_id', eleveId).eq('parcours', parcoursId).eq('etape', etape);
  } else {
    await admin.from('progression_parcours').insert({ eleve_id: eleveId, parcours: parcoursId, etape, validee_le: aujourdhuiParis() });
  }
  revalidatePath('/progression');
}

export async function choisirParcoursObjectif(formData: FormData) {
  const eleveId = await exigerAcces();
  const p = PARCOURS.find((x) => x.id === String(formData.get('parcours') ?? ''));
  if (!p) return;
  const titre = p.section === 'debuter' ? p.titre : `${p.titre} (parcours)`;
  const admin = supabaseAdmin();
  const { data: deja } = await admin.from('progression_objectifs').select('id').eq('eleve_id', eleveId).eq('titre', titre).eq('atteint', false).limit(1);
  if (!deja || deja.length === 0) {
    await admin.from('progression_objectifs').insert({ eleve_id: eleveId, titre, horizon: p.section === 'debuter' ? 'court' : 'moyen' });
  }
  revalidatePath('/progression');
  redirect('/progression?onglet=objectifs');
}
