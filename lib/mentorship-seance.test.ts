import { describe, it, expect } from 'vitest';
import { formerBiSets, dureeCircuit } from './mentorship-seance';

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
