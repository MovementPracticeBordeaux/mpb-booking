'use client';

import { COULEURS, GRADIENT } from '@/lib/theme';
import { envoyerCandidature } from './actions';

const champStyle: React.CSSProperties = {
  width: '100%',
  background: COULEURS.surfaceForte,
  border: `1px solid ${COULEURS.bordure}`,
  borderRadius: 8,
  padding: '10px 12px',
  color: COULEURS.texte,
  fontSize: 14,
  fontFamily: 'inherit',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: COULEURS.texteAtt,
  marginBottom: 6,
};

export default function CandidatureForm() {
  return (
    <form action={envoyerCandidature} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <label htmlFor="nom" style={labelStyle}>Nom</label>
        <input id="nom" name="nom" type="text" required style={champStyle} />
      </div>

      <div>
        <label htmlFor="email" style={labelStyle}>Email</label>
        <input id="email" name="email" type="email" required style={champStyle} />
      </div>

      <div>
        <label htmlFor="telephone" style={labelStyle}>Téléphone</label>
        <input id="telephone" name="telephone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="06 12 34 56 78" style={champStyle} />
      </div>

      <div>
        <label htmlFor="niveau" style={labelStyle}>Ton niveau actuel</label>
        <select id="niveau" name="niveau" required style={champStyle} defaultValue="">
          <option value="" disabled>Choisis une option</option>
          <option value="debutant">Débutant</option>
          <option value="intermediaire">Intermédiaire</option>
          <option value="avance">Avancé</option>
        </select>
      </div>

      <div>
        <label htmlFor="duree" style={labelStyle}>Durée souhaitée</label>
        <select id="duree" name="duree" required style={champStyle} defaultValue="">
          <option value="" disabled>Choisis une option</option>
          <option value="3">3 mois</option>
          <option value="6">6 mois</option>
          <option value="12">12 mois</option>
        </select>
      </div>

      <div>
        <label htmlFor="objectifs" style={labelStyle}>Tes objectifs</label>
        <textarea
          id="objectifs"
          name="objectifs"
          required
          rows={5}
          style={{ ...champStyle, resize: 'vertical' }}
          placeholder="Où en es-tu dans ta pratique, et qu'est-ce que tu cherches à travailler ?"
        />
      </div>

      <button
        type="submit"
        style={{
          marginTop: 8,
          background: GRADIENT,
          color: 'white',
          border: 'none',
          borderRadius: 999,
          padding: '12px 20px',
          fontWeight: 600,
          fontSize: 14,
          cursor: 'pointer',
        }}
      >
        Envoyer ma candidature
      </button>
    </form>
  );
}
