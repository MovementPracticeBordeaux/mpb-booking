import { describe, it, expect } from 'vitest';
import { formerBiSets, dureeCircuit, estEnchainement, regleOutil } from './mentorship-seance';

describe('formerBiSets', () => {
  const z: Record<string, string> = { a: 'Pousser', b: 'Pousser', c: 'Tirer', d: 'Chaîne antérieure', e: 'Adducteurs & écart latéral', f: 'Bras tendus' };
  it('apparie pousser / tirer et antérieure / adducteurs', () => {
    const r = formerBiSets(['a', 'b', 'c', 'd', 'e', 'f'], (x) => z[x]);
    expect(r.paires).toEqual([['a', 'c'], ['d', 'e']]);
    expect(r.seuls).toEqual(['b', 'f']);
  });
  it('sans famille : rien à apparier', () => {
    expect(formerBiSets(['x', 'y'], () => undefined)).toEqual({ paires: [], seuls: ['x', 'y'] });
  });
});

describe('dureeCircuit', () => {
  it('3 exercices, 3 tours : 18 min', () => expect(dureeCircuit(3, 3)).toBe(18));
});

import { phaseObjectif } from './mentorship-seance';
describe('phaseObjectif', () => {
  it('sans 💪 : outils', () => expect(phaseObjectif({ propre: false, mode: 'reps', maxReps: 10, maxSec: null })).toBe('outils'));
  it('répétitions : 0 / 2 / 5', () => {
    expect(phaseObjectif({ propre: true, mode: 'reps', maxReps: 0, maxSec: null })).toBe('outils');
    expect(phaseObjectif({ propre: true, mode: 'reps', maxReps: 2, maxSec: null })).toBe('quarante');
    expect(phaseObjectif({ propre: true, mode: 'reps', maxReps: 5, maxSec: null })).toBe('bisets');
  });
  it('maximum inconnu', () => expect(phaseObjectif({ propre: true, mode: 'reps', maxReps: null, maxSec: null })).toBe('inconnu'));
  it('tenues : 8 / 15 / 25 s', () => {
    expect(phaseObjectif({ propre: true, mode: 'tenue', maxReps: null, maxSec: 8 })).toBe('outils');
    expect(phaseObjectif({ propre: true, mode: 'tenue', maxReps: null, maxSec: 15 })).toBe('series');
    expect(phaseObjectif({ propre: true, mode: 'tenue', maxReps: null, maxSec: 25 })).toBe('bisets');
  });
  it('temps cumulé relatif à l’objectif (5 min)', () => {
    expect(phaseObjectif({ propre: true, mode: 'temps', maxReps: null, maxSec: 60, cibleSec: 300 })).toBe('outils');
    expect(phaseObjectif({ propre: true, mode: 'temps', maxReps: null, maxSec: 150, cibleSec: 300 })).toBe('series');
    expect(phaseObjectif({ propre: true, mode: 'temps', maxReps: null, maxSec: 240, cibleSec: 300 })).toBe('bisets');
  });
});

import { routineEchauffement } from './mentorship-seance';
describe('routineEchauffement', () => {
  it('Armure : haut et bas du corps en alternance', () => {
    expect(routineEchauffement({ armure: true, jour: 0 }).nom).toMatch(/haut/);
    expect(routineEchauffement({ armure: true, jour: 1 }).nom).toMatch(/bas/);
  });
  it('Force : haut du corps ; Flexibilité : bas du corps', () => {
    expect(routineEchauffement({ armure: false, priorite: 'force', jour: 0 }).nom).toMatch(/haut/);
    expect(routineEchauffement({ armure: false, priorite: 'flexibilite', jour: 0 }).nom).toMatch(/bas/);
  });
});

describe('estEnchainement', () => {
  it('reconnaît les routines et le floor mobility training', () => {
    expect(estEnchainement('Routine bas du corps')).toBe(true);
    expect(estEnchainement('Routine assise complète')).toBe(true);
    expect(estEnchainement('Floor mobility training - introduction')).toBe(true);
    expect(estEnchainement('Jefferson curl')).toBe(false);
  });
});

describe('regleOutil', () => {
  it('range les outils selon leur usage', () => {
    expect(regleOutil('Renforcement et santé des épaules')).toBe('echauffement');
    expect(regleOutil('Mobilité de la colonne vertébrale 2 — dissociation et rotation')).toBe('echauffement');
    expect(regleOutil('Quadrupédie — basic work')).toBe('isole');
    expect(regleOutil('Quadrupédie - basic work')).toBe('isole');
    expect(regleOutil('Brachiation — basic works')).toBe('isole');
    expect(regleOutil('Introduction au QDR')).toBe('maitrise');
    expect(regleOutil('Lizard — base reptation')).toBe('maitrise');
    expect(regleOutil('Jefferson curl')).toBe('normal');
  });
});

import { routinesConseillees } from './mentorship-seance';
describe('routinesConseillees', () => {
  it('conseille la colonne toujours, bas ou haut selon les exercices', () => {
    expect([...routinesConseillees([{ nom: 'Deep squat' }])].sort()).toEqual(['bas', 'colonne']);
    expect([...routinesConseillees([{ nom: 'Scap push up (protraction) sur support' }])].sort()).toEqual(['colonne', 'haut']);
    expect([...routinesConseillees([{ nom: 'Hollow hold' }])]).toEqual(['colonne']);
  });
});
