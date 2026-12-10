import { describe, expect, it } from 'vitest';
import { cibleValidation, resultatsSemblentOk } from './mentorship-validation';

const jour = (iso: string) => iso.slice(0, 10);
describe('cibleValidation', () => {
  it('lit séries et répétitions', () => {
    expect(cibleValidation('3 séries de 10 répétitions, transitions contrôlées')).toEqual({ series: 3, valeur: 10, unite: 'reps' });
  });
  it('lit séries et tenue', () => {
    expect(cibleValidation('3 séries de 30 secondes, lombaires plaqués au sol')).toEqual({ series: 3, valeur: 30, unite: 'sec' });
  });
  it('rien pour une routine', () => {
    expect(cibleValidation('Routine réalisée en entier, chaque position tenue activement 3 à 5 secondes, transitions maîtrisées.')).toBeNull();
  });
  it('rien sans chiffre', () => {
    expect(cibleValidation("Voir la vidéo : l'objectif y est donné directement.")).toBeNull();
  });
});
describe('resultatsSemblentOk', () => {
  const critere = '3 séries de 30 secondes';
  it('ok quand 3 séries au niveau le même jour', () => {
    expect(resultatsSemblentOk(critere, [
      { series: 2, valeur: 30, unite: 'sec', cree_le: '2026-12-10T10:00:00Z' },
      { series: 1, valeur: 32, unite: 'sec', cree_le: '2026-12-10T10:05:00Z' },
    ], jour)).toBe(true);
  });
  it('pas ok si réparti sur deux jours ou en dessous', () => {
    expect(resultatsSemblentOk(critere, [
      { series: 2, valeur: 30, unite: 'sec', cree_le: '2026-12-09T10:00:00Z' },
      { series: 1, valeur: 30, unite: 'sec', cree_le: '2026-12-10T10:00:00Z' },
      { series: 3, valeur: 25, unite: 'sec', cree_le: '2026-12-10T10:10:00Z' },
    ], jour)).toBe(false);
  });
});
