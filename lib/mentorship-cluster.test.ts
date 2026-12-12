import { describe, expect, it } from 'vitest';
import { exerciceCluster, clusterIndique } from './mentorship-formats';

describe('Cluster 20×1', () => {
  it('reconnaît les exercices visés', () => {
    for (const n of ['Traction pronation', 'Chin up', 'Rowing australien', 'Dips aux barres', 'Push up diamant', 'Muscle up barre', 'Pistol squat', 'Shrimp squat']) expect(exerciceCluster(n)).toBe(true);
  });
  it('écarte le travail scapulaire et le reste', () => {
    for (const n of ['Scap push up (protraction) sur support', 'Dips scap à la barre', 'Hollow hold', 'Deep squat', 'Suspension active / passive']) expect(exerciceCluster(n)).toBe(false);
  });
  it('seulement vert, avec un maximum de 4 ou 5', () => {
    expect(clusterIndique('Traction', true, 4)).toBe(true);
    expect(clusterIndique('Traction', true, 5)).toBe(true);
    expect(clusterIndique('Traction', true, 6)).toBe(false);
    expect(clusterIndique('Traction', true, 3)).toBe(false);
    expect(clusterIndique('Traction', false, 4)).toBe(false);
    expect(clusterIndique('Traction', true, null)).toBe(false);
  });
});
