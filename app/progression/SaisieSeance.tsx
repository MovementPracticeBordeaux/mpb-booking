'use client';

import { useMemo, useState, useTransition } from 'react';
import { CATEGORIES, EXERCICES, EXERCICES_PAR_ID, COULEURS_GROUPES, CLUSTER_ROUNDS_DEFAUT, CLUSTER_INTERVALLE, calculerSaisie, cleConfig, intensite, rpeSeance, libelleConfig, uniteCourte, formaterDecimal, normaliserOptions, type Categorie, type Mode } from '@/lib/progression';
import { enregistrerSeance, type ExerciceSaisi } from './actions';
import { COULEURS, POLICE_DISPLAY, POLICE_CORPS } from '@/lib/theme';

type Brouillon = {
  exercice: string;
  options: Record<string, string | number>;
  mode: Mode;
  repsParRound: number;
  rounds: number;
  series: string[];
  valeurMax: string;
  rpe: number | null;
};

const chip = (actif: boolean, couleur: string): React.CSSProperties => ({
  minHeight: 36, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
  border: `1px solid ${actif ? couleur : 'rgba(255,255,255,0.16)'}`,
  background: actif ? `${couleur}29` : 'transparent',
  color: actif ? COULEURS.texte : 'rgba(245,245,240,0.8)',
  fontFamily: POLICE_CORPS, fontSize: 15, fontWeight: actif ? 600 : 500,
});

const boutonCarre: React.CSSProperties = { width: 42, height: 42, borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: COULEURS.texte, fontSize: 22, cursor: 'pointer' };
const champ: React.CSSProperties = { minHeight: 44, borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)', background: '#17171b', color: COULEURS.texte, padding: '0 12px', fontFamily: POLICE_CORPS, fontSize: 16 };

export default function SaisieSeance({ dernieresOptions, dernierMode, maxParCle, aujourdhui, dateMin }: {
  dernieresOptions: Record<string, Record<string, string | number>>;
  dernierMode: Record<string, Mode>;
  maxParCle: Record<string, number>;
  aujourdhui: string;
  dateMin: string;
}) {
  const nouveauBrouillon = (exerciceId: string): Brouillon => ({
    exercice: exerciceId,
    options: normaliserOptions(exerciceId, dernieresOptions[exerciceId] ?? {}),
    mode: dernierMode[exerciceId] ?? 'cluster',
    repsParRound: 3,
    rounds: CLUSTER_ROUNDS_DEFAUT,
    series: ['', '', ''],
    valeurMax: '',
    rpe: null,
  });

  const [categorie, setCategorie] = useState<Categorie>('calisthenics');
  const [b, setB] = useState<Brouillon>(() => nouveauBrouillon('traction'));
  const [faits, setFaits] = useState<Brouillon[]>([]);
  const [date, setDate] = useState(aujourdhui);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, startTransition] = useTransition();

  const ex = EXERCICES_PAR_ID[b.exercice];
  const unite = uniteCourte(ex.unite);
  const exercicesCategorie = EXERCICES.filter((e) => e.categorie === categorie);

  const versSaisie = (x: Brouillon): ExerciceSaisi => ({
    exercice: x.exercice, options: x.options, mode: x.mode, rpe: x.rpe,
    repsParRound: x.repsParRound, rounds: x.rounds,
    series: x.mode === 'max' ? [Number(x.valeurMax)] : x.series.map(Number),
  });
  const calc = calculerSaisie(versSaisie(b));
  const cle = cleConfig(b.exercice, b.options);
  const max = maxParCle[cle] ?? null;
  const pct = calc && b.mode !== 'max' ? intensite(calc.meilleureSerie, max) : null;
  const tousRpe = useMemo(() => [...faits.map((f) => f.rpe), calc ? b.rpe : null], [faits, b.rpe, calc]);
  const rpeMoyen = rpeSeance(tousRpe);

  function choisirExercice(id: string) {
    const nb = nouveauBrouillon(id);
    if (EXERCICES_PAR_ID[id].unite === 'secondes') nb.repsParRound = 10;
    setB(nb); setMessage(null);
  }
  function choisirCategorie(c: Categorie) {
    setCategorie(c);
    choisirExercice(EXERCICES.find((e) => e.categorie === c)!.id);
  }
  function ajouterAutre() {
    if (!calc) { setMessage({ ok: false, texte: 'Remplis cet exercice avant d’en ajouter un autre.' }); return; }
    setFaits([...faits, b]);
    setB(nouveauBrouillon(b.exercice));
    setMessage(null);
  }
  function enregistrer() {
    const liste = [...faits, ...(calc ? [b] : [])];
    if (liste.length === 0) { setMessage({ ok: false, texte: 'Remplis au moins un exercice.' }); return; }
    startTransition(async () => {
      const r = await enregistrerSeance({ date, note, exercices: liste.map(versSaisie) });
      if (r.ok) {
        setFaits([]); setNote(''); setB(nouveauBrouillon(b.exercice));
        setMessage({ ok: true, texte: `Séance enregistrée (${liste.length} exercice${liste.length > 1 ? 's' : ''}).` });
      } else setMessage({ ok: false, texte: r.erreur ?? 'Erreur.' });
    });
  }

  const resumeBrouillon = (x: Brouillon) => {
    const c = calculerSaisie(versSaisie(x));
    const u = uniteCourte(EXERCICES_PAR_ID[x.exercice].unite);
    if (!c) return '';
    const corps = c.mode === 'cluster' ? `Cluster ${c.repsParRound} × ${c.rounds}` : c.mode === 'max' ? `Test de max ${c.volume} ${u}` : `Séries ${c.series.join(' · ')}`;
    return `${corps}${x.rpe ? ` · RPE ${x.rpe}` : ''}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div role="tablist" style={{ display: 'flex', gap: 6 }}>
        {CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={categorie === c.id} onClick={() => choisirCategorie(c.id)}
            style={{ flex: 1, minHeight: 44, borderRadius: 10, cursor: 'pointer', fontFamily: POLICE_CORPS, fontSize: 15, fontWeight: categorie === c.id ? 600 : 500,
              border: categorie === c.id ? 'none' : '1px solid rgba(255,255,255,0.16)', background: categorie === c.id ? '#FF2D78' : 'transparent', color: categorie === c.id ? '#fff' : COULEURS.texte }}>
            {c.libelle}
          </button>
        ))}
      </div>

      <select aria-label="Exercice" value={b.exercice} onChange={(e) => choisirExercice(e.target.value)} style={{ ...champ, fontWeight: 600, fontSize: 17 }}>
        {exercicesCategorie.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
      </select>

      {(ex.groupes.length > 0 || ex.lest) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 12, background: 'rgba(255,255,255,0.03)', padding: '12px 12px' }}>
          {ex.groupes.map((gr) => (
            <div key={gr.cle} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, letterSpacing: 1, color: gr.couleur, textTransform: 'uppercase' }}>{gr.libelle}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {gr.choix.map((c) => (
                  <button key={c.id} type="button" onClick={() => setB({ ...b, options: { ...b.options, [gr.cle]: c.id } })} style={chip(b.options[gr.cle] === c.id, gr.couleur)}>{c.libelle}</button>
                ))}
              </div>
            </div>
          ))}
          {ex.lest && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, letterSpacing: 1, color: COULEURS_GROUPES.lest }}>LEST</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <button type="button" onClick={() => setB({ ...b, options: { ...b.options, lest_kg: 0 } })} style={chip(!Number(b.options.lest_kg), COULEURS_GROUPES.lest)}>Sans lest</button>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}>
                  Lesté
                  <input type="number" inputMode="decimal" min={0} step={0.5} aria-label="Lest en kg" value={Number(b.options.lest_kg) || ''} placeholder="0"
                    onChange={(e) => setB({ ...b, options: { ...b.options, lest_kg: Number(e.target.value) || 0 } })}
                    style={{ ...champ, width: 64, minHeight: 36, textAlign: 'center', padding: 0, borderColor: Number(b.options.lest_kg) ? COULEURS_GROUPES.lest : 'rgba(255,255,255,0.16)' }} />
                  kg
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      <div role="tablist" aria-label="Type de travail" style={{ display: 'flex', borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)', overflow: 'hidden' }}>
        {([['cluster', 'Cluster'], ['series', 'Séries'], ['max', 'Test de max']] as [Mode, string][]).map(([m, l], i) => (
          <button key={m} role="tab" aria-selected={b.mode === m} onClick={() => setB({ ...b, mode: m })}
            style={{ flex: 1, minHeight: 42, border: 'none', borderLeft: i ? '1px solid rgba(255,255,255,0.16)' : 'none', cursor: 'pointer', fontFamily: POLICE_CORPS, fontSize: 15,
              background: b.mode === m ? 'rgba(255,255,255,0.14)' : 'transparent', color: b.mode === m ? COULEURS.texte : 'rgba(245,245,240,0.7)', fontWeight: b.mode === m ? 600 : 500 }}>
            {l}
          </button>
        ))}
      </div>

      {b.mode === 'cluster' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {([['repsParRound', ex.unite === 'reps' ? 'Rép. par round' : 'Secondes par round', 1, 600], ['rounds', 'Rounds réussis', 1, 30]] as const).map(([k, l, mini, maxi]) => (
              <div key={k} style={{ borderRadius: 12, border: '1px solid rgba(255,255,255,0.12)', padding: 10, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 14, color: COULEURS.texteAtt }}>{l}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button type="button" aria-label="Moins" style={boutonCarre} onClick={() => setB({ ...b, [k]: Math.max(mini, b[k] - (k === 'repsParRound' && ex.unite === 'secondes' ? 5 : 1)) })}>−</button>
                  <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 40, lineHeight: 1, minWidth: 40, textAlign: 'center' }}>{b[k]}</span>
                  <button type="button" aria-label="Plus" style={boutonCarre} onClick={() => setB({ ...b, [k]: Math.min(maxi, b[k] + (k === 'repsParRound' && ex.unite === 'secondes' ? 5 : 1)) })}>+</button>
                </div>
              </div>
            ))}
          </div>
          <span style={{ fontSize: 13, color: COULEURS.texteFaible, marginTop: -6 }}>Cluster : un round toutes les {CLUSTER_INTERVALLE} · {CLUSTER_ROUNDS_DEFAUT} rounds</span>
        </>
      )}

      {b.mode === 'series' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 14, color: COULEURS.texteAtt }}>{ex.unite === 'reps' ? 'Répétitions' : 'Secondes'} par série</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {b.series.map((v, i) => (
              <input key={i} type="number" inputMode="numeric" min={0} aria-label={`Série ${i + 1}`} value={v}
                onChange={(e) => { const s = [...b.series]; s[i] = e.target.value; setB({ ...b, series: s }); }}
                style={{ ...champ, width: 60, height: 52, padding: 0, textAlign: 'center', fontFamily: POLICE_DISPLAY, fontSize: 28 }} />
            ))}
            {b.series.length < 20 && (
              <button type="button" aria-label="Ajouter une série" onClick={() => setB({ ...b, series: [...b.series, ''] })}
                style={{ width: 52, height: 52, borderRadius: 10, border: '1px dashed rgba(255,255,255,0.3)', background: 'transparent', color: COULEURS.texte, fontSize: 26, cursor: 'pointer' }}>+</button>
            )}
          </div>
        </div>
      )}

      {b.mode === 'max' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, color: COULEURS.texteAtt }}>
          Ton max ({ex.unite === 'reps' ? 'répétitions d’affilée' : 'secondes tenues'})
          <input type="number" inputMode="numeric" min={0} value={b.valeurMax} onChange={(e) => setB({ ...b, valeurMax: e.target.value })}
            style={{ ...champ, width: 110, height: 56, textAlign: 'center', fontFamily: POLICE_DISPLAY, fontSize: 34 }} />
          <span style={{ fontSize: 13, color: COULEURS.texteFaible }}>À refaire toutes les 6 semaines{max ? ` · max actuel : ${max} ${unite}` : ''}</span>
        </label>
      )}

      {calc && (
        <div style={{ borderRadius: 12, background: 'rgba(255,45,120,0.1)', border: '1px solid rgba(255,45,120,0.4)', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 14, color: 'rgba(245,245,240,0.7)' }}>{b.mode === 'max' ? 'Nouveau max' : 'Volume'}</span>
            <span style={{ fontFamily: POLICE_DISPLAY, fontSize: 30, lineHeight: 1 }}>{calc.volume} {unite}</span>
          </div>
          {b.mode !== 'max' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right' }}>
              <span style={{ fontSize: 14, color: 'rgba(245,245,240,0.7)' }}>Intensité</span>
              <span style={{ fontSize: 18, fontWeight: 600 }}>{pct != null ? `${pct} % de ton max` : 'Pas encore de max'}</span>
              <span style={{ fontSize: 13, color: COULEURS.texteFaible }}>{max ? `max actuel : ${max} ${unite}` : 'fais un test de max pour le calculer'}</span>
            </div>
          )}
          {b.mode === 'max' && max != null && (
            <span style={{ fontSize: 16, color: calc.volume > max ? '#FF8A00' : COULEURS.texteAtt }}>avant : {max} {unite}</span>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>RPE de cet exercice</span>
        <span style={{ fontSize: 13, color: COULEURS.texteFaible, marginTop: -4 }}>Effort ressenti, de 1 (très facile) à 10 (impossible de faire plus)</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-pressed={b.rpe === n} onClick={() => setB({ ...b, rpe: b.rpe === n ? null : n })}
              style={{ flex: 1, height: 40, borderRadius: 8, padding: 0, cursor: 'pointer', fontFamily: POLICE_CORPS, fontSize: 16, fontWeight: 600,
                border: b.rpe === n ? 'none' : '1px solid rgba(255,255,255,0.16)', background: b.rpe === n ? '#FF8A00' : 'transparent', color: b.rpe === n ? '#0b0b0d' : COULEURS.texte }}>{n}</button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: `1px solid ${COULEURS.bordure}`, paddingTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Séance : {faits.length + (calc ? 1 : 0)} exercice{faits.length + (calc ? 1 : 0) > 1 ? 's' : ''}</span>
          <span style={{ fontSize: 15 }}>RPE de la séance <strong style={{ color: '#FF8A00' }}>{rpeMoyen != null ? formaterDecimal(rpeMoyen) : '–'}</strong></span>
        </div>
        {faits.map((f, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 15, padding: '6px 0', borderBottom: `1px solid ${COULEURS.bordure}` }}>
            <span>{libelleConfig(cleConfig(f.exercice, f.options))}<br /><span style={{ color: COULEURS.texteAtt }}>{resumeBrouillon(f)}</span></span>
            <button type="button" onClick={() => setFaits(faits.filter((_, j) => j !== i))} aria-label="Retirer"
              style={{ background: 'none', border: 'none', color: COULEURS.texteAtt, fontSize: 18, cursor: 'pointer', minWidth: 36 }}>✕</button>
          </div>
        ))}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: COULEURS.texteAtt }}>
          Date
          <input type="date" value={date} min={dateMin} max={aujourdhui} onChange={(e) => setDate(e.target.value)} style={{ ...champ, minHeight: 40 }} />
        </label>
        <input placeholder="Note libre (optionnel) : douleur, fatigue…" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} style={champ} />
      </div>

      {message && <p role="status" style={{ margin: 0, fontSize: 15, color: message.ok ? '#34D399' : '#FF6B6B' }}>{message.texte}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button type="button" onClick={ajouterAutre} style={{ minHeight: 46, borderRadius: 12, border: '1px solid rgba(255,255,255,0.16)', background: 'transparent', color: COULEURS.texte, fontFamily: POLICE_CORPS, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
          + Ajouter un autre exercice
        </button>
        <button type="button" onClick={enregistrer} disabled={enCours}
          style={{ minHeight: 52, borderRadius: 12, border: 'none', background: 'linear-gradient(90deg, #FF3B30, #FF2D78, #8B5CF6)', color: '#fff', fontFamily: POLICE_DISPLAY, fontSize: 22, letterSpacing: 1, cursor: 'pointer', opacity: enCours ? 0.6 : 1 }}>
          {enCours ? 'Enregistrement…' : 'Enregistrer la séance'}
        </button>
      </div>
    </div>
  );
}
