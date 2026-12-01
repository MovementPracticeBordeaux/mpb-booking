import { describe, it, expect } from 'vitest';
import { nettoyerSignalement, regressionDepuisConsigne, resumeBlocage } from './mentorship-blocage';

describe('nettoyerSignalement', () => {
  it('refuse une cause inconnue', () => {
    expect(nettoyerSignalement('fatigue', {})).toBeNull();
  });
  it('accepte la force sans détail et garde le message', () => {
    expect(nettoyerSignalement('force', { message: '  je cale à 6  ', zone: 'genou' })).toEqual({ cause: 'force', details: {}, message: 'je cale à 6' });
  });
  it('exige toutes les réponses pour une douleur', () => {
    expect(nettoyerSignalement('douleur', { zone: 'épaule', moment: 'pendant', intensite: 'gene' })).toBeNull();
    expect(nettoyerSignalement('douleur', { zone: '  ', moment: 'pendant', intensite: 'gene', ancienne_blessure: 'non' })).toBeNull();
    expect(nettoyerSignalement('douleur', { zone: 'épaule', moment: 'pendant', intensite: 'piquant', ancienne_blessure: 'non' })).toBeNull();
    expect(nettoyerSignalement('douleur', { zone: 'épaule gauche', moment: 'apres', intensite: 'vive', ancienne_blessure: 'oui' })).toEqual({
      cause: 'douleur', details: { zone: 'épaule gauche', moment: 'apres', intensite: 'vive', ancienne_blessure: 'oui' }, message: null,
    });
  });
  it('exige le point flou pour la compréhension', () => {
    expect(nettoyerSignalement('comprehension', {})).toBeNull();
    expect(nettoyerSignalement('comprehension', { point: 'mouvement' })?.details).toEqual({ point: 'mouvement' });
  });
  it("n'accepte pas une clé héritée comme réponse", () => {
    expect(nettoyerSignalement('comprehension', { point: 'toString' })).toBeNull();
  });
});

describe('regressionDepuisConsigne', () => {
  it('extrait la régression écrite dans la consigne', () => {
    expect(regressionDepuisConsigne('Jambes tendues. Régression : exécuter jambes fléchies.')).toBe('Exécuter jambes fléchies.');
  });
  it('ne renvoie rien sans régression', () => {
    expect(regressionDepuisConsigne('Squat complet.')).toBeNull();
    expect(regressionDepuisConsigne(undefined)).toBeNull();
  });
});

describe('resumeBlocage', () => {
  it('résume une douleur', () => {
    expect(resumeBlocage({ cause: 'douleur', details: { zone: 'Épaule', intensite: 'vive', moment: 'pendant', ancienne_blessure: 'oui' } }))
      .toBe("J'ai une douleur · Épaule · une douleur vive · pendant l'exercice · liée à une ancienne blessure");
  });
});

import { etapesPrecedentes } from './mentorship-blocage';
describe('etapesPrecedentes', () => {
  const f = (id: string, niveau: number | null, famille: string | null = 'Pousser', branche = 'Force') => ({ id, titre: id, branche, famille, niveau, video_url: null });
  const fiches = [f('a', 1), f('b', 2), f('c', 2), f('d', 3), f('x', 1, 'Pousser', 'Figures'), f('y', 1, 'Tirer'), f('z', null)];
  it("renvoie les fiches du niveau juste en dessous, même branche et même famille", () => {
    expect(etapesPrecedentes(fiches[3], fiches).map((x) => x.id)).toEqual(['b', 'c']);
    expect(etapesPrecedentes(fiches[1], fiches).map((x) => x.id)).toEqual(['a']);
  });
  it('rien au début de la chaîne ni sans famille ou niveau', () => {
    expect(etapesPrecedentes(fiches[0], fiches)).toEqual([]);
    expect(etapesPrecedentes(fiches[6], fiches)).toEqual([]);
    expect(etapesPrecedentes(f('n', 2, null), fiches)).toEqual([]);
  });
});
