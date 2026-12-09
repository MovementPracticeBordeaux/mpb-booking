'use client';
// Chrono global de la séance du jour (Sylvain, 09/12/2026) : il démarre tout
// seul au premier geste d'entraînement (lancer un format, noter ses premières
// répétitions, finir un tour de circuit), pas avant. Mémorisé sur l'appareil
// pour la journée.
import { useEffect, useState } from 'react';

export const CLE_DEBUT_SEANCE = 'mentorat-seance-debut';
const EVENEMENT = 'mentorat-chrono-seance';

function lireDebut(): number | null {
  try {
    const t = Number(localStorage.getItem(CLE_DEBUT_SEANCE));
    return Number.isFinite(t) && t > 0 && new Date(t).toDateString() === new Date().toDateString() ? t : null;
  } catch { return null; }
}

// Démarre le chrono s'il ne tourne pas déjà aujourd'hui.
export function demarrerChronoSeance() {
  if (typeof window === 'undefined' || lireDebut() !== null) return;
  try { localStorage.setItem(CLE_DEBUT_SEANCE, String(Date.now())); } catch { /* stockage indisponible */ }
  window.dispatchEvent(new Event(EVENEMENT));
}

export function remettreChronoSeance() {
  try { localStorage.removeItem(CLE_DEBUT_SEANCE); } catch { /* idem */ }
  window.dispatchEvent(new Event(EVENEMENT));
}

// Début de la séance (null tant qu'elle n'a pas commencé) ; se met à jour.
export function useDebutSeance(): number | null {
  const [debut, setDebut] = useState<number | null>(null);
  useEffect(() => {
    const maj = () => setDebut(lireDebut());
    maj();
    window.addEventListener(EVENEMENT, maj);
    window.addEventListener('storage', maj);
    return () => { window.removeEventListener(EVENEMENT, maj); window.removeEventListener('storage', maj); };
  }, []);
  return debut;
}
