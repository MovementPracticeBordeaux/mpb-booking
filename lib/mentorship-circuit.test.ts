import { describe, it, expect } from 'vitest';
import { baseCircuit, formaterBase, estPerfVolume } from './mentorship-circuit';

describe('baseCircuit', () => {
  it('lit les répétitions de l’objectif', () => {
    expect(baseCircuit('force-1::pompes', '3 séries de 8 répétitions, 3 min de récupération entre chaque série.', 'reps')).toEqual({ valeur: 8, unite: 'reps', precision: undefined });
  });
  it('garde la précision par bras', () => {
    expect(baseCircuit('force-2::rowing', '3 séries de 5 répétitions par bras', 'reps')).toMatchObject({ valeur: 5, precision: 'par bras' });
  });
  it('lit une tenue en secondes sans prendre les minutes de récupération', () => {
    expect(baseCircuit('figures-1::x', '3 tenues de 15 secondes par bras, 3 min de récupération', 'tenue')).toMatchObject({ valeur: 15, unite: 'sec' });
  });
  it('ne prend pas « 3 séries » pour 3 secondes', () => {
    expect(baseCircuit('tronc-1::deep-squat', '3 séries de 5 minutes cumulées en position', 'temps')).toMatchObject({ valeur: 300, unite: 'sec' });
    expect(baseCircuit('tronc-1::hollow', '3 séries de 20 s', 'tenue')).toMatchObject({ valeur: 20 });
  });
  it('locomotion : 10 m par défaut', () => {
    expect(baseCircuit('locomotion-1::x', 'Routine', 'temps')).toMatchObject({ valeur: 10, unite: 'm' });
  });
  it('sans chiffre : base prudente', () => {
    expect(baseCircuit('force-1::x', undefined, 'reps').valeur).toBe(5);
  });
});

describe('formaterBase / estPerfVolume', () => {
  it('formate', () => {
    expect(formaterBase({ valeur: 8, unite: 'reps', precision: 'par bras' })).toBe('8 rép. par bras');
    expect(formaterBase({ valeur: 90, unite: 'sec' })).toBe('1 min 30 s');
  });
  it('reconnaît les perfs de volume', () => {
    expect(estPerfVolume('40/90')).toBe(true);
    expect(estPerfVolume('circuit')).toBe(true);
    expect(estPerfVolume(null)).toBe(false);
  });
});
