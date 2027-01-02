import { supabaseAdmin } from '@/lib/supabase-server';
import { lireAccesProgression } from './acces';
import SaisieSeance from './SaisieSeance';
import { supprimerSeance, ajouterObjectif, basculerObjectifAtteint, supprimerObjectif, basculerEtapeParcours, choisirParcoursObjectif } from './actions';
import {
  libelleConfig, exerciceDeCle, uniteCourte, maxActuel, record, evolutionVolume, intensite, valeurReference, rpeSeance, formaterDecimal,
  joursAvantProchainTest, avancementObjectif, PARCOURS, statutsParcours, type EntreeHisto, type Mode,
} from '@/lib/progression';
import { aujourdhuiParis, ajouterJoursISO } from '@/lib/dates-paris';
import { COULEURS, POLICE_DISPLAY, POLICE_CORPS, GRADIENT } from '@/lib/theme';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ma progression — Movement Practice Bordeaux' };

type Onglet = 'saisie' | 'progression' | 'objectifs' | 'parcours';
const ONGLETS: [Onglet, string][] = [['saisie', 'Séance'], ['progression', 'Progression'], ['objectifs', 'Objectifs'], ['parcours', 'Parcours']];

const carte: React.CSSProperties = { borderRadius: 14, background: COULEURS.surface, border: `1px solid ${COULEURS.bordure}`, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 };
const champ: React.CSSProperties = { minHeight: 44, borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)', background: '#17171b', color: COULEURS.texte, padding: '0 12px', fontFamily: POLICE_CORPS, fontSize: 16 };
const boutonSecondaire: React.CSSProperties = { minHeight: 40, padding: '0 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)', background: 'transparent', color: COULEURS.texte, fontFamily: POLICE_CORPS, fontSize: 15, cursor: 'pointer' };

function dateCourte(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function resumeEntree(e: { mode: Mode; series: number[]; reps_par_round: number | null; rounds: number | null; volume: number }, unite: string) {
  if (e.mode === 'cluster') return e.series?.length ? `Cluster ${e.series.join('·')}` : `Cluster ${e.reps_par_round} × ${e.rounds}`;
  if (e.mode === 'max') return `Test de max : ${e.volume} ${unite}`;
  return `Séries ${e.series.join(' · ')}`;
}

function Verrou() {
  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: '24px 18px 60px', fontFamily: POLICE_CORPS }}>
      <span style={{ fontSize: 13, letterSpacing: 2, color: COULEURS.texteAtt }}>MA PROGRESSION</span>
      <h1 style={{ margin: '6px 0 12px', fontFamily: POLICE_DISPLAY, fontSize: 40, lineHeight: 1 }}>Suis tes progrès</h1>
      <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: `1px solid ${COULEURS.bordure}` }}>
        <div aria-hidden style={{ filter: 'blur(5px)', opacity: 0.55, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>{['Max actuel 10 rép.', 'Volume 50 rép.', '+67 %'].map((t) => <div key={t} style={{ ...carte, flex: 1, fontSize: 18 }}>{t}</div>)}</div>
          <svg viewBox="0 0 300 120" width="100%" height="120">{[40, 36, 50, 60, 60, 74, 84, 96].map((h, i) => <rect key={i} x={i * 37 + 4} y={120 - h} width={28} height={h} rx={4} fill={['#8B5CF6', '#FF2D78', '#FF8A00'][Math.floor(i / 3)]} />)}</svg>
          <div style={{ ...carte }}>12 tractions d'affilée — 83 %</div>
        </div>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20, textAlign: 'center', background: 'rgba(11,11,13,0.45)' }}>
          <strong style={{ fontFamily: POLICE_DISPLAY, fontSize: 28, letterSpacing: 0.5 }}>Réservé aux abonnés Illimité</strong>
          <span style={{ fontSize: 16, color: COULEURS.texteAtt, maxWidth: 360 }}>Note tes séances (clusters, séries, tests de max), suis tes courbes, fixe-toi des objectifs et avance étape par étape vers tes figures.</span>
          <a href="/tarifs" style={{ marginTop: 4, padding: '12px 20px', borderRadius: 12, background: GRADIENT, color: '#fff', textDecoration: 'none', fontFamily: POLICE_DISPLAY, fontSize: 20, letterSpacing: 1 }}>Voir la formule Illimité</a>
        </div>
      </div>
    </main>
  );
}

export default async function ProgressionPage({ searchParams }: { searchParams: { onglet?: string; config?: string } }) {
  const { userId, acces } = await lireAccesProgression();
  if (!userId || !acces) return <Verrou />;

  const onglet: Onglet = (ONGLETS.map((o) => o[0]) as string[]).includes(searchParams.onglet ?? '') ? (searchParams.onglet as Onglet) : 'saisie';
  const admin = supabaseAdmin();
  const aujourdhui = aujourdhuiParis();

  const [{ data: seances }, { data: entreesBrutes }, { data: objectifs }, { data: etapes }] = await Promise.all([
    admin.from('progression_seances').select('id, date_seance, note').eq('eleve_id', userId).order('date_seance', { ascending: false }).order('created_at', { ascending: false }).limit(300),
    admin.from('progression_entrees').select('id, seance_id, exercice, cle_config, options, mode, series, reps_par_round, rounds, volume, meilleure_serie, rpe, created_at').eq('eleve_id', userId).order('created_at', { ascending: true }).limit(3000),
    admin.from('progression_objectifs').select('id, titre, horizon, cle_config, cible, atteint, atteint_le').eq('eleve_id', userId).order('created_at', { ascending: true }),
    admin.from('progression_parcours').select('parcours, etape').eq('eleve_id', userId),
  ]);

  const dateSeance = new Map((seances ?? []).map((s) => [s.id, s.date_seance as string]));
  const entrees = (entreesBrutes ?? []).map((e) => ({ ...e, date: dateSeance.get(e.seance_id) ?? e.created_at.slice(0, 10) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
  const parCle = new Map<string, typeof entrees>();
  for (const e of entrees) parCle.set(e.cle_config, [...(parCle.get(e.cle_config) ?? []), e]);

  // Valeurs par défaut pour la saisie : dernières options et dernier mode par exercice.
  const dernieresOptions: Record<string, Record<string, string | number>> = {};
  const dernierMode: Record<string, Mode> = {};
  for (const e of entrees) { dernieresOptions[e.exercice] = e.options; if (e.mode !== 'max') dernierMode[e.exercice] = e.mode; }
  const maxParCle: Record<string, number> = {};
  parCle.forEach((liste, cle) => { const m = maxActuel(liste as EntreeHisto[]); if (m) maxParCle[cle] = m.valeur; });

  const configsRecentes = [...parCle.keys()].sort((a, b) => {
    const da = parCle.get(a)!.at(-1)!.date, db = parCle.get(b)!.at(-1)!.date;
    return db.localeCompare(da);
  });

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '20px 18px 60px', fontFamily: POLICE_CORPS, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <a href="/profil" style={{ fontSize: 14, color: COULEURS.texteAtt, textDecoration: 'none' }}>← Mon profil</a>
        <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid #FF2D78', color: '#FF2D78' }}>Illimité</span>
      </div>
      <nav aria-label="Ma progression" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${COULEURS.bordure}` }}>
        {ONGLETS.map(([id, l]) => (
          <a key={id} href={`/progression?onglet=${id}`} aria-current={onglet === id ? 'page' : undefined}
            style={{ flex: 1, textAlign: 'center', padding: '10px 4px', textDecoration: 'none', fontSize: 16, fontWeight: onglet === id ? 600 : 500,
              color: onglet === id ? COULEURS.texte : COULEURS.texteAtt, borderBottom: onglet === id ? '2px solid #FF2D78' : '2px solid transparent' }}>{l}</a>
        ))}
      </nav>

      {onglet === 'saisie' && (
        <>
          <h1 style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 38, lineHeight: 1 }}>Nouvelle séance</h1>
          <SaisieSeance dernieresOptions={dernieresOptions} dernierMode={dernierMode} maxParCle={maxParCle} aujourdhui={aujourdhui} dateMin={ajouterJoursISO(aujourdhui, -60)} />
        </>
      )}

      {onglet === 'progression' && (() => {
        if (configsRecentes.length === 0) return <p style={{ fontSize: 16, color: COULEURS.texteAtt }}>Enregistre ta première séance pour voir ta progression ici.</p>;
        const cle = searchParams.config && parCle.has(searchParams.config) ? searchParams.config : configsRecentes[0];
        const liste = parCle.get(cle)! as (EntreeHisto & typeof entrees[number])[];
        const ex = exerciceDeCle(cle)!;
        const u = uniteCourte(ex.unite);
        const m = maxActuel(liste);
        const rec = record(liste);
        const evo = evolutionVolume(liste);
        const travail = liste.filter((e) => e.mode !== 'max');
        const barres = travail.slice(-12);
        const hautMax = Math.max(1, ...barres.map((e) => e.volume));
        const dernier = travail.at(-1);
        const jours = m ? joursAvantProchainTest(m.date, aujourdhui) : null;
        const tests = liste.filter((e) => e.mode === 'max');
        const testPrecedent = tests.length >= 2 ? tests[tests.length - 2].meilleure_serie : null;
        return (
          <>
            <form action="/progression" style={{ display: 'flex', gap: 8 }}>
              <input type="hidden" name="onglet" value="progression" />
              <select name="config" defaultValue={cle} aria-label="Exercice" style={{ ...champ, flex: 1, minWidth: 0 }}>
                {configsRecentes.map((c) => <option key={c} value={c}>{libelleConfig(c)}</option>)}
              </select>
              <button type="submit" style={boutonSecondaire}>Voir</button>
            </form>
            <h1 style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 34, lineHeight: 1.05 }}>{libelleConfig(cle)}</h1>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {[
                ['Max actuel', m ? `${m.valeur} ${u}` : '–', COULEURS.texte],
                ['Dernier volume', dernier ? `${dernier.volume} ${u}` : '–', COULEURS.texte],
                ['Évolution', evo != null ? `${evo > 0 ? '+' : ''}${evo} %` : '–', '#FF8A00'],
              ].map(([l, v, c]) => (
                <div key={l} style={{ borderRadius: 12, background: 'rgba(255,255,255,0.05)', padding: '10px 12px' }}>
                  <div style={{ fontSize: 13, color: COULEURS.texteAtt }}>{l}</div>
                  <div style={{ fontFamily: POLICE_DISPLAY, fontSize: 28, lineHeight: 1.1, color: c }}>{v}</div>
                </div>
              ))}
            </div>
            {barres.length > 0 && (
              <div style={carte}>
                <span style={{ fontSize: 14, color: COULEURS.texteAtt }}>Volume par séance ({u})</span>
                <svg viewBox={`0 0 ${barres.length * 40} 170`} width="100%" height={170} role="img" aria-label={`Volume des ${barres.length} dernières séances`}>
                  <line x1={0} y1={146} x2={barres.length * 40} y2={146} stroke="rgba(255,255,255,0.15)" />
                  {barres.map((e, i) => {
                    const h = Math.max(4, Math.round((e.volume / hautMax) * 120));
                    const couleur = i >= barres.length - 3 ? '#FF8A00' : i >= barres.length - 6 ? '#FF2D78' : '#8B5CF6';
                    return (
                      <g key={e.id}>
                        <rect x={i * 40 + 6} y={146 - h} width={28} height={h} rx={4} fill={couleur} />
                        <text x={i * 40 + 20} y={140 - h} fill={COULEURS.texte} fontSize={12} textAnchor="middle" fontFamily="Barlow Condensed">{e.volume}</text>
                        <text x={i * 40 + 20} y={162} fill={COULEURS.texteAtt} fontSize={11} textAnchor="middle" fontFamily="Barlow Condensed">{dateCourte(e.date)}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
            <div style={{ borderRadius: 12, background: 'rgba(255,138,0,0.1)', border: '1px solid rgba(255,138,0,0.4)', padding: '12px 14px', fontSize: 16, lineHeight: 1.4 }}>
              {m
                ? <>Max actuel : {m.valeur} {u}{testPrecedent != null ? ` (avant : ${testPrecedent})` : ''} · meilleure perf : {rec} {u}<br />{jours != null && jours > 0 ? `Prochain test de max conseillé dans ${jours} jour${jours > 1 ? 's' : ''}.` : 'C’est le moment de refaire un test de max.'}</>
                : <>Pas encore de test de max sur cet exercice. Fais-en un pour connaître ton intensité de travail (40 à 80 % de ton max en cluster).</>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 14, color: COULEURS.texteAtt, marginBottom: 4 }}>Historique</span>
              {[...liste].reverse().slice(0, 15).map((e) => {
                const pct = e.mode !== 'max' ? intensite(valeurReference(e), maxActuel(liste.filter((x) => x.date <= e.date))?.valeur) : null;
                return (
                  <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: `1px solid ${COULEURS.bordure}`, fontSize: 16 }}>
                    <span>{dateCourte(e.date)}</span>
                    <span style={{ textAlign: 'right', color: e.mode === 'max' ? '#FF8A00' : COULEURS.texte }}>
                      {resumeEntree(e, u)}{pct != null ? ` · ${pct} %` : ''}{e.rpe ? ` · RPE ${e.rpe}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: 8 }}>
              <span style={{ fontSize: 14, color: COULEURS.texteAtt, marginBottom: 4 }}>Mes séances</span>
              {(seances ?? []).slice(0, 20).map((s) => {
                const ex2 = entrees.filter((e) => e.seance_id === s.id);
                const r = rpeSeance(ex2.map((e) => e.rpe));
                return (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: `1px solid ${COULEURS.bordure}`, fontSize: 15 }}>
                    <span>{dateCourte(s.date_seance)} · {ex2.length} exercice{ex2.length > 1 ? 's' : ''}{r != null ? ` · RPE ${formaterDecimal(r)}` : ''}{s.note ? <><br /><span style={{ color: COULEURS.texteAtt }}>{s.note}</span></> : null}</span>
                    <form action={supprimerSeance}>
                      <input type="hidden" name="seance_id" value={s.id} />
                      <button type="submit" aria-label="Supprimer cette séance" style={{ background: 'none', border: 'none', color: COULEURS.texteFaible, fontSize: 14, cursor: 'pointer', minHeight: 36 }}>Supprimer</button>
                    </form>
                  </div>
                );
              })}
            </div>
          </>
        );
      })()}

      {onglet === 'objectifs' && (
        <>
          <h1 style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 38, lineHeight: 1 }}>Mes objectifs</h1>
          <p style={{ margin: 0, fontSize: 16, color: COULEURS.texteAtt }}>Sylvain les voit sur ta fiche, pour adapter les cours à ce que tu vises.</p>
          {(['court', 'moyen'] as const).map((hz) => {
            const liste = (objectifs ?? []).filter((o) => o.horizon === hz);
            return (
              <section key={hz} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 14, letterSpacing: 1.5, color: COULEURS.texteAtt }}>{hz === 'court' ? 'COURT TERME · 1 À 3 MOIS' : 'MOYEN TERME · 6 À 12 MOIS'}</span>
                {liste.length === 0 && <span style={{ fontSize: 15, color: COULEURS.texteFaible }}>Aucun objectif pour l’instant.</span>}
                {liste.map((o) => {
                  const ex = o.cle_config ? exerciceDeCle(o.cle_config) : null;
                  const meilleure = o.cle_config ? record((parCle.get(o.cle_config) ?? []) as EntreeHisto[]) : 0;
                  const av = o.cle_config ? avancementObjectif(meilleure, o.cible) : null;
                  const atteint = o.atteint || av === 100;
                  return (
                    <div key={o.id} style={{ ...carte, borderColor: atteint ? '#34D399' : COULEURS.bordure }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                        <strong style={{ fontSize: 19 }}>{o.titre}</strong>
                        {atteint && <span style={{ fontSize: 14, color: '#34D399' }}>Atteint</span>}
                      </div>
                      {av != null && ex && (
                        <>
                          <div style={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                            <div style={{ width: `${av}%`, height: '100%', background: 'linear-gradient(90deg, #FF3B30, #FF8A00, #FF2D78)' }} />
                          </div>
                          <span style={{ fontSize: 15, color: 'rgba(245,245,240,0.8)' }}>{libelleConfig(o.cle_config!)} · meilleure perf {meilleure} / {o.cible} {uniteCourte(ex.unite)} ({av} %)</span>
                        </>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {av == null && (
                          <form action={basculerObjectifAtteint}>
                            <input type="hidden" name="objectif_id" value={o.id} />
                            <button type="submit" style={boutonSecondaire}>{o.atteint ? 'Pas encore atteint' : 'Je l’ai atteint'}</button>
                          </form>
                        )}
                        <form action={supprimerObjectif}>
                          <input type="hidden" name="objectif_id" value={o.id} />
                          <button type="submit" style={{ ...boutonSecondaire, color: COULEURS.texteAtt }}>Supprimer</button>
                        </form>
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
          <form key={(objectifs ?? []).length} action={ajouterObjectif} style={{ ...carte, gap: 10 }}>
            <strong style={{ fontSize: 18 }}>Nouvel objectif</strong>
            <input name="titre" required maxLength={120} placeholder="Ex. 12 tractions d’affilée" style={champ} />
            <div style={{ display: 'flex', gap: 8 }}>
              <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}><input type="radio" name="horizon" value="court" defaultChecked /> Court terme</label>
              <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, fontSize: 15 }}><input type="radio" name="horizon" value="moyen" /> Moyen terme</label>
            </div>
            {configsRecentes.length > 0 && (
              <>
                <span style={{ fontSize: 14, color: COULEURS.texteAtt }}>Optionnel : relie-le à un exercice pour que la barre avance toute seule</span>
                <select name="cle_config" defaultValue="" style={champ}>
                  <option value="">Objectif libre (je le coche moi-même)</option>
                  {configsRecentes.map((c) => <option key={c} value={c}>{libelleConfig(c)}</option>)}
                </select>
                <input name="cible" type="number" inputMode="numeric" min={1} placeholder="Valeur visée (rép. ou secondes)" style={champ} />
              </>
            )}
            <button type="submit" style={{ minHeight: 50, borderRadius: 12, border: 'none', background: 'linear-gradient(90deg, #FF3B30, #FF2D78, #8B5CF6)', color: '#fff', fontFamily: POLICE_DISPLAY, fontSize: 21, letterSpacing: 1, cursor: 'pointer' }}>Ajouter l’objectif</button>
          </form>
        </>
      )}

      {onglet === 'parcours' && (() => {
        const validees = new Map<string, Set<string>>();
        for (const e of etapes ?? []) validees.set(e.parcours, new Set([...(validees.get(e.parcours) ?? []), e.etape]));
        const couleurs = { valide: ['rgba(52,211,153,0.18)', '#34D399'], en_cours: ['rgba(255,138,0,0.18)', '#FF8A00'], a_venir: ['transparent', 'rgba(255,255,255,0.18)'] } as const;
        return (
          <>
            <h1 style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 38, lineHeight: 1 }}>Mes parcours</h1>
            <p style={{ margin: 0, fontSize: 16, color: COULEURS.texteAtt }}>Touche une étape quand tu l’as réussie. Les étapes en orange sont celles à travailler maintenant.</p>
            {(['debuter', 'figures'] as const).map((sec) => (
              <section key={sec} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 14, letterSpacing: 1.5, color: COULEURS.texteAtt }}>{sec === 'debuter' ? 'DÉBUTER' : 'FIGURES'}</span>
                {PARCOURS.filter((p) => p.section === sec).map((p) => {
                  const st = statutsParcours(p, validees.get(p.id) ?? new Set());
                  const niveaux = [...p.niveaux, [p.figure]];
                  return (
                    <div key={p.id} style={carte}>
                      <strong style={{ fontSize: 19 }}>{p.titre}</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                        {niveaux.map((niv, i) => (
                          <span key={i} style={{ display: 'contents' }}>
                            {i > 0 && <span style={{ color: COULEURS.texteFaible, padding: '0 2px' }}>›</span>}
                            {niv.map((e, j) => {
                              const s = st[e.id];
                              const estFigure = e.id === p.figure.id;
                              return (
                                <span key={e.id} style={{ display: 'contents' }}>
                                  {j > 0 && <span style={{ color: COULEURS.texteFaible, padding: '0 2px' }}>+</span>}
                                  <form action={basculerEtapeParcours} style={{ display: 'inline' }}>
                                    <input type="hidden" name="parcours" value={p.id} />
                                    <input type="hidden" name="etape" value={e.id} />
                                    <button type="submit" aria-pressed={s === 'valide'} title={s === 'valide' ? 'Annuler' : 'Marquer comme réussie'}
                                      style={{ minHeight: 34, padding: '0 11px', borderRadius: 999, cursor: 'pointer', fontFamily: POLICE_CORPS, fontSize: 15, fontWeight: s === 'en_cours' || estFigure ? 600 : 500,
                                        background: couleurs[s][0], border: `1px ${estFigure && s !== 'valide' ? 'dashed' : 'solid'} ${estFigure && s !== 'valide' ? '#FF2D78' : couleurs[s][1]}`,
                                        color: estFigure && s !== 'valide' ? '#FF2D78' : s === 'a_venir' ? COULEURS.texteAtt : COULEURS.texte }}>
                                      {s === 'valide' ? '✓ ' : ''}{e.libelle}
                                    </button>
                                  </form>
                                </span>
                              );
                            })}
                          </span>
                        ))}
                      </div>
                      <form action={choisirParcoursObjectif}>
                        <input type="hidden" name="parcours" value={p.id} />
                        <button type="submit" style={{ ...boutonSecondaire, minHeight: 36, fontSize: 14, color: COULEURS.texteAtt }}>En faire un objectif</button>
                      </form>
                    </div>
                  );
                })}
              </section>
            ))}
          </>
        );
      })()}
    </main>
  );
}
