'use client';

// Exercices ajoutés (« + ») ou retirés de la séance du jour, et mode choisi
// (Aménagée / Libre). Gardés sur l'appareil, pour la journée en cours ; la
// fiche d'un niveau et la séance partagent ces listes.

import { useEffect, useState } from 'react';
import { MAX_AJOUTS } from '@/lib/mentorship-seance';

const CLE = 'mentorat-seance-perso';
const EVT = 'mentorat-seance-perso';
type Etat = { jour: string; ajouts: string[]; retraits: string[]; outils: string[] };

const jour = () => new Date().toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
function lire(): Etat {
  try {
    const e = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Etat | null;
    if (e && e.jour === jour()) return { jour: e.jour, ajouts: e.ajouts ?? [], retraits: e.retraits ?? [], outils: e.outils ?? [] };
  } catch { /* stockage indisponible */ }
  return { jour: jour(), ajouts: [], retraits: [], outils: [] };
}
function ecrire(e: Etat) {
  try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* idem */ }
  window.dispatchEvent(new Event(EVT));
}

export function useSeancePerso() {
  const [etat, setEtat] = useState<Etat>({ jour: '', ajouts: [], retraits: [], outils: [] });
  useEffect(() => {
    const maj = () => setEtat(lire());
    maj();
    window.addEventListener(EVT, maj);
    window.addEventListener('storage', maj);
    return () => { window.removeEventListener(EVT, maj); window.removeEventListener('storage', maj); };
  }, []);
  return {
    ajouts: etat.ajouts,
    retraits: etat.retraits,
    outilsChoisis: etat.outils,
    // Circuit : un outil mis à la main (il passe avant la proposition de base).
    choisirOutil(id: string) {
      const e = lire();
      ecrire({ ...e, outils: e.outils.includes(id) ? e.outils : [...e.outils, id], retraits: e.retraits.filter((x) => x !== id) });
    },
    // Retour à la proposition recommandée pour ces exercices.
    reinitialiser(ids: string[]) {
      const e = lire();
      ecrire({ ...e, outils: e.outils.filter((x) => !ids.includes(x)), retraits: e.retraits.filter((x) => !ids.includes(x)) });
    },
    // Retour à la proposition recommandée du circuit.
    reinitialiserOutils() {
      const e = lire();
      ecrire({ ...e, outils: [], retraits: e.retraits.filter((x) => !x.includes('::outil::') && !x.includes('::regression::')) });
    },
    peutAjouter: etat.ajouts.length < MAX_AJOUTS,
    ajouter(moduleId: string) {
      const e = lire();
      if (e.ajouts.includes(moduleId)) { e.retraits = e.retraits.filter((x) => x !== moduleId); ecrire(e); return true; }
      if (e.ajouts.length >= MAX_AJOUTS) return false;
      ecrire({ ...e, ajouts: [...e.ajouts, moduleId], retraits: e.retraits.filter((x) => x !== moduleId) });
      return true;
    },
    retirer(moduleId: string) {
      const e = lire();
      if (e.outils.includes(moduleId)) ecrire({ ...e, outils: e.outils.filter((x) => x !== moduleId), retraits: [...e.retraits.filter((x) => x !== moduleId), moduleId] });
      else if (e.ajouts.includes(moduleId)) ecrire({ ...e, ajouts: e.ajouts.filter((x) => x !== moduleId) });
      else if (!e.retraits.includes(moduleId)) ecrire({ ...e, retraits: [...e.retraits, moduleId] });
    },
    remettre(moduleId: string) {
      const e = lire();
      ecrire({ ...e, retraits: e.retraits.filter((x) => x !== moduleId) });
    },
  };
}

const CLE_MODE = 'mentorat-seance-mode';
export type ModeSeance = 'amenagee' | 'libre';
// Troisième valeur : l'élève a-t-il déjà choisi un mode (sinon, écran d'arrivée) ?
export function useModeSeance(): [ModeSeance, (m: ModeSeance) => void, boolean | null] {
  const [mode, setMode] = useState<ModeSeance>('amenagee');
  const [choisi, setChoisi] = useState<boolean | null>(null);
  useEffect(() => {
    try { const v = localStorage.getItem(CLE_MODE); if (v === 'libre') setMode('libre'); setChoisi(v === 'libre' || v === 'amenagee'); } catch { setChoisi(false); }
  }, []);
  return [mode, (m) => { setMode(m); setChoisi(true); try { localStorage.setItem(CLE_MODE, m); } catch { /* idem */ } }, choisi];
}
