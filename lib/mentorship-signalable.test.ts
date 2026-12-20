import { describe, expect, it } from 'vitest';
import { moduleSignalable } from './mentorship-blocage';

const noeuds = [{ id: 'armure-1', exercices: [{ id: 'deep-squat' }, { id: 'hollow-hold' }] }];
describe('moduleSignalable', () => {
  it('accepte exercices, outils, régressions, outils communs et routines', () => {
    for (const m of ['armure-1::deep-squat', 'armure-1::deep-squat::outil::jefferson-curl', 'armure-1::hollow-hold::regression::tuck-hollow', 'commun::outil::renforcement-sante-epaules', 'routines::bas']) expect(moduleSignalable(m, noeuds)).toBe(true);
  });
  it('refuse le reste', () => {
    for (const m of ['armure-9::x', 'armure-1::inconnu', 'armure-1::deep-squat::autre::x', 'commun::x', 'armure-1::Deep squat']) expect(moduleSignalable(m, noeuds)).toBe(false);
  });
});
