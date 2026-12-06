'use client';

// Exercices ajoutés (« + ») ou retirés de la séance du jour, et mode choisi
// (Aménagée / Libre). Gardés sur l'appareil, pour la journée en cours ; la
// fiche d'un niveau et la séance partagent ces listes.

import { useEffect, useState } from 'react';
import { MAX_AJOUTS } from '@/lib/mentorship-seance';

const CLE = 'mentorat-seance-perso';
const EVT = 'mentorat-seance-perso';
type Etat = { jour: string; ajouts: string[]; retraits: string[] };

const jour = () => new Date().toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
function lire(): Etat {
  try {
    const e = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Etat | null;
    if (e && e.jour === jour()) return { jour: e.jour, ajouts: e.ajouts ?? [], retraits: e.retraits ?? [] };
  } catch { /* stockage indisponible */ }
  return { jour: jour(), ajouts: [], retraits: [] };
}
function ecrire(e: Etat) {
  try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* idem */ }
  window.dispatchEvent(new Event(EVT));
}

export function useSeancePerso() {
  const [etat, setEtat] = useState<Etat>({ jour: '', ajouts: [], retraits: [] });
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
      if (e.ajouts.includes(moduleId)) ecrire({ ...e, ajouts: e.ajouts.filter((x) => x !== moduleId) });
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
export function useModeSeance(): [ModeSeance, (m: ModeSeance) => void] {
  const [mode, setMode] = useState<ModeSeance>('amenagee');
  useEffect(() => { try { if (localStorage.getItem(CLE_MODE) === 'libre') setMode('libre'); } catch { /* idem */ } }, []);
  return [mode, (m) => { setMode(m); try { localStorage.setItem(CLE_MODE, m); } catch { /* idem */ } }];
}
