import { describe, it, expect } from 'vitest';
import { etapeDepuisRessenti, questionDue, repsQuaranteNonante, maximumConnu, testMaxDu, meilleureTenue, familleFormat } from './mentorship-formats';

describe('etapeDepuisRessenti', () => {
  it('Découverte sans réponse ou quand on découvre', () => {
    expect(etapeDepuisRessenti(null)).toBe('decouverte');
    expect(etapeDepuisRessenti({ experience: 'decouvre', sensation: 'facile', technique: 'propre' })).toBe('decouverte');
  });
  it('la technique incertaine retient', () => {
    expect(etapeDepuisRessenti({ experience: 'connais', sensation: 'facile', technique: 'pas_sur' })).toBe('decouverte');
    expect(etapeDepuisRessenti({ experience: 'maitrise', sensation: 'facile', technique: 'pas_sur' })).toBe('structure');
  });
  it('Structuré quand on connaît, Rythmé quand on maîtrise sans difficulté', () => {
    expect(etapeDepuisRessenti({ experience: 'connais', sensation: 'correct', technique: 'propre' })).toBe('structure');
    expect(etapeDepuisRessenti({ experience: 'maitrise', sensation: 'difficile', technique: 'propre' })).toBe('structure');
    expect(etapeDepuisRessenti({ experience: 'maitrise', sensation: 'correct', technique: 'propre' })).toBe('rythme');
  });
});

describe('questionDue', () => {
  it('toujours sans réponse', () => expect(questionDue(null, [])).toBe(true));
  it('une séance sur deux en découverte', () => {
    const r = { experience: 'decouvre' as const, cree_le: '2026-12-01T10:00:00Z' };
    expect(questionDue(r, ['2026-12-01', '2026-12-02'])).toBe(false);
    expect(questionDue(r, ['2026-12-01', '2026-12-02', '2026-12-04'])).toBe(true);
  });
  it('toutes les 4 séances si on connaît, jamais si on maîtrise', () => {
    expect(questionDue({ experience: 'connais', cree_le: '2026-12-01T10:00:00Z' }, ['2026-12-02', '2026-12-03', '2026-12-04'])).toBe(false);
    expect(questionDue({ experience: 'connais', cree_le: '2026-12-01T10:00:00Z' }, ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])).toBe(true);
    expect(questionDue({ experience: 'maitrise', cree_le: '2026-01-01T10:00:00Z' }, ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])).toBe(false);
  });
});

describe('40/90', () => {
  it('40 % du maximum, arrondi, au moins 1', () => {
    expect(repsQuaranteNonante(10)).toBe(4);
    expect(repsQuaranteNonante(12)).toBe(5);
    expect(repsQuaranteNonante(2)).toBe(1);
  });
  it('le test prime sur la meilleure série', () => {
    const perfs = [
      { valeur: 8, unite: 'reps' as const, cree_le: '2026-12-03' },
      { valeur: 11, unite: 'reps' as const, cree_le: '2026-11-20', test_max: true },
      { valeur: 30, unite: 'sec' as const, cree_le: '2026-12-04' },
    ];
    expect(maximumConnu(perfs)).toEqual({ valeur: 11, source: 'test', date: '2026-11-20' });
    expect(maximumConnu(perfs.filter((p) => !p.test_max))).toEqual({ valeur: 8, source: 'estimation', date: '2026-12-03' });
    expect(maximumConnu([])).toBeNull();
  });
  it('test des maximums toutes les 3 semaines', () => {
    const maintenant = new Date('2026-12-22T12:00:00Z');
    expect(testMaxDu(null, maintenant)).toBe(true);
    expect(testMaxDu('2026-12-10T12:00:00Z', maintenant)).toBe(false);
    expect(testMaxDu('2026-12-01T12:00:00Z', maintenant)).toBe(true);
  });
});

describe('divers', () => {
  it('meilleure tenue', () => {
    expect(meilleureTenue([{ valeur: 12, unite: 'sec', cree_le: '' }, { valeur: 20, unite: 'sec', cree_le: '' }, { valeur: 30, unite: 'reps', cree_le: '' }])).toBe(20);
    expect(meilleureTenue([])).toBeNull();
  });
  it('famille de format', () => {
    expect(familleFormat('force-2::dips', 'force')).toBe('force');
    expect(familleFormat('armure-1::deep-squat', 'mobilite')).toBe('mobilite');
    expect(familleFormat('flexibilite-1::x')).toBe('mobilite');
    expect(familleFormat('armure-1::x', 'recuperation')).toBe('recuperation');
    expect(familleFormat('locomotion-2::x')).toBe('locomotion');
  });
});
