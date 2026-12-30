import type { SupabaseClient } from '@supabase/supabase-js';
import { FORMULES } from '@/lib/formules';
import { PRICE_IDS } from '@/lib/prix-stripe';
import { aujourdhuiParis, ajouterJoursISO } from '@/lib/dates-paris';

// Tarifs 2027 (nouveaux élèves). Les élèves fidèles gardent l'ancien tarif.
//
// Fidèle = avait une vraie formule (pas un cours découverte ni un cours à
// l'unité) active au moment de la bascule, ou terminée moins d'un mois
// avant, et l'a renouvelée depuis sans interruption de plus d'un mois.
// Une interruption plus longue fait passer au nouveau tarif.
export const DATE_BASCULE_2027 = '2027-01-01';
const INTERRUPTION_MAX_JOURS = 31;

export const PRIX_2027: Record<string, number> = {
  cours_decouverte: 15,
  cours_unite: 22,
  carnet_5: 95,
  carnet_10: 169,
  mensuel_4: 52,
  mensuel_8: 85,
  illimite: 95,
  coaching_unite: 70,
  coaching_carnet_3h: 195,
  coaching_carnet_4h: 240,
};

// Prix espèces (aide à l'encaissement, jamais affichés aux élèves).
export const PRIX_ESPECES_2027: Record<string, number> = {
  illimite: 85,
  mensuel_8: 75,
};

export const PRICE_IDS_2027: Record<string, string> = {
  cours_unite: 'price_1UsNXUA7uUFwYAcPfFMZef8v',
  cours_decouverte: 'price_1UsNdWA7uUFwYAcPn8DxOKOy',
  carnet_5: 'price_1UsNeOA7uUFwYAcPXNdJtBjS',
  carnet_10: 'price_1UsNfBA7uUFwYAcPfxRICYe3',
  mensuel_4: 'price_1UsNgNA7uUFwYAcPQqR6ZRCL',
  mensuel_8: 'price_1UsNhFA7uUFwYAcPcFkWbaGj',
  illimite: 'price_1UsNiHA7uUFwYAcPh29a8Jnq',
  coaching_unite: 'price_1UsNlvA7uUFwYAcPDcE33vab',
  coaching_carnet_3h: 'price_1UsNmiA7uUFwYAcPERKQ2Ni8',
  coaching_carnet_4h: 'price_1UsNnXA7uUFwYAcPriIvenfV',
};

// Formules qui comptent pour l'ancienneté.
const FORMULES_FIDELITE = new Set([
  'mensuel_4', 'mensuel_8', 'illimite', 'carnet_5', 'carnet_10',
  'coaching_unite', 'coaching_carnet_3h', 'coaching_carnet_4h', 'coaching_online',
]);

export type AboFidelite = {
  formule_nom: string;
  categorie: string;
  date_debut_formule: string | null;
  date_expiration: string | null;
  paye?: boolean | null;
};

export function tarifs2027Actifs(aujourdhui: string = aujourdhuiParis()): boolean {
  return aujourdhui >= DATE_BASCULE_2027;
}

export function estFidele(abos: AboFidelite[], categorie: string, aujourdhui: string = aujourdhuiParis()): boolean {
  const chaine = abos
    .filter((a) => a.categorie === categorie && FORMULES_FIDELITE.has(a.formule_nom) && a.paye !== false && a.date_debut_formule)
    .sort((a, b) => (a.date_debut_formule! < b.date_debut_formule! ? -1 : 1));
  const limiteAncrage = ajouterJoursISO(DATE_BASCULE_2027, -INTERRUPTION_MAX_JOURS);
  const ancre = chaine.findIndex((a) => a.date_debut_formule! < DATE_BASCULE_2027
    && (!a.date_expiration || a.date_expiration >= limiteAncrage));
  if (ancre < 0) return false;
  let finCourante = chaine[ancre].date_expiration;
  for (const a of chaine.slice(ancre + 1)) {
    if (finCourante && ajouterJoursISO(finCourante, INTERRUPTION_MAX_JOURS) < a.date_debut_formule!) return false;
    if (!a.date_expiration) finCourante = null;
    else if (finCourante && a.date_expiration > finCourante) finCourante = a.date_expiration;
  }
  // Toujours dans les temps aujourd'hui ?
  return !finCourante || ajouterJoursISO(finCourante, INTERRUPTION_MAX_JOURS) >= aujourdhui;
}

// Prix et identifiant Stripe applicables à un élève.
export function tarifPour(cle: string, fidele: boolean, aujourdhui: string = aujourdhuiParis()) {
  const f = FORMULES[cle];
  const nouveau = tarifs2027Actifs(aujourdhui) && !fidele && PRIX_2027[cle] != null;
  return {
    prix: nouveau ? PRIX_2027[cle] : f?.prixIndicatif ?? 0,
    priceId: nouveau ? PRICE_IDS_2027[cle] ?? PRICE_IDS[cle] : PRICE_IDS[cle],
    prixEspeces: nouveau
      ? PRIX_ESPECES_2027[cle] ?? PRIX_2027[cle]
      : f?.prixEspeces ?? f?.prixIndicatif ?? null,
    nouveauTarif: nouveau,
  };
}

// Prix affiché publiquement (visiteur, nouvel élève).
export function prixPublic(cle: string, aujourdhui: string = aujourdhuiParis()): number {
  return tarifPour(cle, false, aujourdhui).prix;
}

export async function fideliteEleve(admin: SupabaseClient, eleveId: string, categorie: string): Promise<boolean> {
  const { data } = await admin.from('abonnements')
    .select('formule_nom, categorie, date_debut_formule, date_expiration, paye')
    .eq('eleve_id', eleveId).eq('categorie', categorie);
  return estFidele((data ?? []) as AboFidelite[], categorie);
}
