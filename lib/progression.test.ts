import { describe, it, expect } from 'vitest';
import {
  EXERCICES, normaliserOptions, cleConfig, libelleConfig, calculerSaisie, maxActuel, record, intensite,
  rpeSeance, evolutionVolume, valeurReference, joursAvantProchainTest, avancementObjectif, PARCOURS, statutsParcours, aAccesProgression,
  type EntreeHisto,
} from './progression';

describe('catalogue', () => {
  it('ids uniques et défauts valides', () => {
    expect(new Set(EXERCICES.map((e) => e.id)).size).toBe(EXERCICES.length);
    for (const e of EXERCICES) for (const gr of e.groupes) expect(gr.choix.some((c) => c.id === gr.defaut)).toBe(true);
  });
  it('unités demandées', () => {
    const u = Object.fromEntries(EXERCICES.map((e) => [e.id, e.unite]));
    expect(u.front_lever).toBe('reps');
    expect(u.back_lever).toBe('reps');
    expect(u.skin_the_cat).toBe('reps');
    expect(u.planche).toBe('secondes');
    expect(u.handstand).toBe('secondes');
    expect(u.pont).toBe('secondes');
  });
});

describe('configuration', () => {
  it('options inconnues remplacées par le défaut, lest arrondi', () => {
    expect(normaliserOptions('traction', { variante: 'xx', assistance: 'excentrique', lest_kg: '5.3' }))
      .toEqual({ variante: 'pull_up', support: 'barre', assistance: 'excentrique', lest_kg: 5.5 });
    expect(normaliserOptions('handstand', { lest_kg: 10 })).toEqual({ variante: 'dos_mur' });
  });
  it('un max par assistance', () => {
    const a = cleConfig('traction', { assistance: 'excentrique' });
    const b = cleConfig('traction', {});
    expect(a).not.toBe(b);
    expect(libelleConfig(a)).toBe('Traction · Pull-up · Barre · Excentrique');
    expect(libelleConfig(b)).toBe('Traction · Pull-up · Barre');
    expect(libelleConfig(cleConfig('dips', { lest_kg: 7.5 }))).toBe('Dips · L (pecs) · Barres · +7,5 kg');
  });
  it('exercice inconnu refusé', () => {
    expect(() => cleConfig('inconnu', {})).toThrow();
  });
});

describe('saisie', () => {
  it('cluster = somme des rounds saisis un par un', () => {
    expect(calculerSaisie({ mode: 'cluster', series: [6, 6, 5, 5, 5, 4, 4, 4, 3, 0] })).toMatchObject({ volume: 42, meilleureSerie: 6, rounds: 9 });
  });
  it('intensité d\'un cluster = moyenne par round', () => {
    const c = calculerSaisie({ mode: 'cluster', series: [6, 4, 5, 5] })!;
    expect(valeurReference(c)).toBe(5);
    expect(intensite(valeurReference(c), 10)).toBe(50);
  });
  it('séries = somme, meilleure série', () => {
    expect(calculerSaisie({ mode: 'series', series: [8, 8, 6, 0] })).toMatchObject({ volume: 22, meilleureSerie: 8, series: [8, 8, 6] });
  });
  it('test de max = une valeur', () => {
    expect(calculerSaisie({ mode: 'max', series: [10, 3] })).toMatchObject({ volume: 10, meilleureSerie: 10, series: [10] });
  });
  it('saisie vide ou négative ignorée', () => {
    expect(calculerSaisie({ mode: 'cluster', series: [0, 0] })).toBeNull();
    expect(calculerSaisie({ mode: 'series', series: [-3] })).toBeNull();
  });
});

const h = (date: string, mode: EntreeHisto['mode'], volume: number, meilleure: number, rpe: number | null = null): EntreeHisto =>
  ({ cle_config: 'x', mode, volume, meilleure_serie: meilleure, rpe, date });

describe('calculs', () => {
  const histo = [h('2026-11-01', 'cluster', 30, 3), h('2026-11-03', 'max', 8, 8), h('2026-12-10', 'max', 10, 10), h('2026-12-20', 'cluster', 50, 5)];
  it('max actuel = dernier test, record = meilleure perf', () => {
    expect(maxActuel(histo)).toEqual({ valeur: 10, date: '2026-12-10' });
    expect(maxActuel([h('2026-11-01', 'cluster', 30, 3)])).toBeNull();
    expect(record(histo)).toBe(10);
  });
  it('intensité en % du max', () => {
    expect(intensite(5, 10)).toBe(50);
    expect(intensite(5, null)).toBeNull();
  });
  it('RPE de séance = moyenne des exercices', () => {
    expect(rpeSeance([7, 8])).toBe(7.5);
    expect(rpeSeance([7, null, 6, 6])).toBe(6.3);
    expect(rpeSeance([null])).toBeNull();
  });
  it('évolution du volume hors tests', () => {
    expect(evolutionVolume(histo)).toBe(67);
  });
  it('prochain test dans 6 semaines', () => {
    expect(joursAvantProchainTest('2026-12-10', '2026-12-10')).toBe(42);
    expect(joursAvantProchainTest('2026-12-10', '2027-01-31')).toBe(-10);
  });
  it('avancement plafonné à 100', () => {
    expect(avancementObjectif(10, 12)).toBe(83);
    expect(avancementObjectif(15, 12)).toBe(100);
    expect(avancementObjectif(5, null)).toBeNull();
  });
});

describe('parcours', () => {
  const mu = PARCOURS.find((p) => p.id === 'muscle_up')!;
  const pl = PARCOURS.find((p) => p.id === 'planche')!;
  it('étapes parallèles', () => {
    expect(statutsParcours(mu, new Set(['dips']))).toEqual({ dips: 'valide', traction: 'en_cours', muscle_up: 'a_venir' });
  });
  it('étapes successives', () => {
    expect(statutsParcours(pl, new Set(['pseudo_planche']))).toMatchObject({ pseudo_planche: 'valide', tuck: 'en_cours', frog: 'a_venir', full: 'a_venir' });
  });
});

describe('accès', () => {
  const base = { categorie: 'planning', formule_nom: 'illimite', abonnement_actif: true, en_attente: false, date_expiration: '2027-01-15' };
  it('Illimité actif seulement', () => {
    expect(aAccesProgression([base], '2026-12-30')).toBe(true);
    expect(aAccesProgression([{ ...base, date_expiration: '2026-12-29' }], '2026-12-30')).toBe(false);
    expect(aAccesProgression([{ ...base, formule_nom: 'mensuel_8' }], '2026-12-30')).toBe(false);
    expect(aAccesProgression([{ ...base, en_attente: true }], '2026-12-30')).toBe(false);
    expect(aAccesProgression([{ ...base, categorie: 'coaching' }], '2026-12-30')).toBe(false);
  });
});
