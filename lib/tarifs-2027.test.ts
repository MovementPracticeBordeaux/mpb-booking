import { describe, it, expect } from 'vitest';
import { estFidele, tarifPour, prixPublic } from './tarifs-2027';

const abo = (formule_nom: string, debut: string, fin: string, categorie = 'planning') =>
  ({ formule_nom, categorie, date_debut_formule: debut, date_expiration: fin, paye: true });

describe('fidélité (ancien tarif)', () => {
  it('formule active à la bascule, renouvelée sans trou : fidèle', () => {
    const abos = [abo('illimite', '2026-12-10', '2027-01-10'), abo('illimite', '2027-01-12', '2027-02-12')];
    expect(estFidele(abos, 'planning', '2027-02-10')).toBe(true);
  });
  it('formule terminée moins d\'un mois avant la bascule : fidèle', () => {
    expect(estFidele([abo('mensuel_4', '2026-11-20', '2026-12-20')], 'planning', '2027-01-05')).toBe(true);
  });
  it('interruption de plus d\'un mois : nouveau tarif', () => {
    const abos = [abo('illimite', '2026-12-10', '2027-01-10'), abo('illimite', '2027-03-01', '2027-04-01')];
    expect(estFidele(abos, 'planning', '2027-03-20')).toBe(false);
  });
  it('revient trop tard pour racheter : nouveau tarif', () => {
    expect(estFidele([abo('illimite', '2026-12-10', '2027-01-10')], 'planning', '2027-03-01')).toBe(false);
  });
  it('un cours découverte ne donne pas l\'ancienneté', () => {
    expect(estFidele([abo('cours_decouverte', '2026-12-20', '2027-01-20')], 'planning', '2027-01-10')).toBe(false);
  });
  it('nouvel élève de 2027 : nouveau tarif', () => {
    expect(estFidele([abo('mensuel_8', '2027-01-05', '2027-02-05')], 'planning', '2027-02-01')).toBe(false);
  });
  it('le coaching est compté à part', () => {
    expect(estFidele([abo('illimite', '2026-12-10', '2027-01-10')], 'coaching', '2027-01-05')).toBe(false);
  });
});

describe('prix appliqué', () => {
  it('avant la bascule, ancien prix pour tout le monde', () => {
    expect(tarifPour('illimite', false, '2026-12-31').prix).toBe(89);
  });
  it('après la bascule : nouveau prix, sauf fidèle', () => {
    expect(tarifPour('illimite', false, '2027-01-01')).toMatchObject({ prix: 95, priceId: 'price_1UsNiHA7uUFwYAcPh29a8Jnq', prixEspeces: 85 });
    expect(tarifPour('illimite', true, '2027-01-01')).toMatchObject({ prix: 89, prixEspeces: 80 });
    expect(prixPublic('coaching_unite', '2027-01-02')).toBe(70);
  });
});
