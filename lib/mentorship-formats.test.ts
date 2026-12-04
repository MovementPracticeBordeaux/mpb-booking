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
  const r = (experience: 'decouvre' | 'connais' | 'maitrise', cree_le = '2026-12-01T10:00:00Z') => ({ experience, cree_le });
  it("pas avant d'avoir essayé, puis tout de suite", () => {
    expect(questionDue([], [])).toBe(false);
    expect(questionDue([], ['2026-12-03'])).toBe(true);
  });
  it('toutes les 3 séances', () => {
    expect(questionDue([r('decouvre')], ['2026-12-01', '2026-12-02', '2026-12-03'])).toBe(false);
    expect(questionDue([r('decouvre')], ['2026-12-02', '2026-12-03', '2026-12-04'])).toBe(true);
  });
  it('deux relances seulement, puis plus rien', () => {
    const jours = ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    expect(questionDue([r('connais'), r('decouvre')], jours)).toBe(true);
    expect(questionDue([r('connais'), r('decouvre'), r('decouvre')], jours)).toBe(false);
  });
  it('jamais si on maîtrise', () => {
    expect(questionDue([r('maitrise', '2026-01-01T10:00:00Z')], ['2026-12-02', '2026-12-03', '2026-12-04'])).toBe(false);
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
    // les séries 40/90 ne comptent pas ; une série après le test qui le dépasse, si
    expect(maximumConnu([{ valeur: 4, unite: 'reps', cree_le: '2026-12-05', note: '40/90' }])).toBeNull();
    expect(maximumConnu([...perfs, { valeur: 13, unite: 'reps', cree_le: '2026-12-04' }])?.valeur).toBe(13);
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
