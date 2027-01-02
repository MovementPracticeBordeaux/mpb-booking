import { supabaseServer, supabaseAdmin } from '@/lib/supabase-server';
import { redirect } from 'next/navigation';
import { libelleConfig, exerciceDeCle, uniteCourte, record, maxActuel, avancementObjectif, rpeSeance, formaterDecimal, PARCOURS, type EntreeHisto } from '@/lib/progression';

export const dynamic = 'force-dynamic';

function dateCourte(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
}

export default async function AdminProgressionPage({ searchParams }: { searchParams: { eleve?: string } }) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: moi } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!moi || moi.role !== 'admin') redirect('/');

  const admin = supabaseAdmin();
  const [{ data: seances }, { data: objectifs }, { data: entrees }, { data: etapes }] = await Promise.all([
    admin.from('progression_seances').select('id, eleve_id, date_seance, note').order('date_seance', { ascending: false }).limit(5000),
    admin.from('progression_objectifs').select('id, eleve_id, titre, horizon, cle_config, cible, atteint').order('created_at'),
    admin.from('progression_entrees').select('seance_id, eleve_id, cle_config, mode, series, reps_par_round, rounds, volume, meilleure_serie, rpe').limit(20000),
    admin.from('progression_parcours').select('eleve_id, parcours, etape'),
  ]);
  const ids = [...new Set([...(seances ?? []).map((s) => s.eleve_id), ...(objectifs ?? []).map((o) => o.eleve_id)])];
  const { data: profils } = ids.length ? await admin.from('profiles').select('id, nom, email').in('id', ids) : { data: [] as { id: string; nom: string | null; email: string }[] };
  const nom = (id: string) => { const p = (profils ?? []).find((x) => x.id === id); return p?.nom || p?.email || 'Élève'; };
  const dateSeance = new Map((seances ?? []).map((s) => [s.id, s.date_seance as string]));
  const histo = (entrees ?? []).map((e) => ({ ...e, date: dateSeance.get(e.seance_id) ?? '' })) as (EntreeHisto & { eleve_id: string; seance_id: string })[];

  const eleves = ids.map((id) => ({ id, nom: nom(id), derniere: (seances ?? []).find((s) => s.eleve_id === id)?.date_seance ?? null }))
    .sort((a, b) => (b.derniere ?? '').localeCompare(a.derniere ?? ''));
  const choisi = searchParams.eleve && ids.includes(searchParams.eleve) ? searchParams.eleve : null;

  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: 20 }}>
      <h1>Ma progression des élèves</h1>
      {eleves.length === 0 && <p style={{ opacity: 0.7 }}>Aucun élève n’a encore enregistré de séance.</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {eleves.map((e) => (
          <a key={e.id} href={`/admin/progression?eleve=${e.id}`}
            style={{ padding: '8px 12px', borderRadius: 999, border: `1px solid ${e.id === choisi ? '#FF2D78' : 'rgba(255,255,255,0.16)'}`, color: '#f5f5f0', textDecoration: 'none', fontSize: 14 }}>
            {e.nom}{e.derniere ? ` · ${dateCourte(e.derniere)}` : ''}
          </a>
        ))}
      </div>

      {choisi && (() => {
        const mesObj = (objectifs ?? []).filter((o) => o.eleve_id === choisi);
        const mesSeances = (seances ?? []).filter((s) => s.eleve_id === choisi).slice(0, 15);
        const mesHisto = histo.filter((h) => h.eleve_id === choisi);
        const cles = [...new Set(mesHisto.map((h) => h.cle_config))];
        const mesEtapes = (etapes ?? []).filter((e) => e.eleve_id === choisi);
        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
            <section>
              <h2>Objectifs</h2>
              {mesObj.length === 0 && <p style={{ opacity: 0.6 }}>Aucun.</p>}
              {mesObj.map((o) => {
                const meilleure = o.cle_config ? record(mesHisto.filter((h) => h.cle_config === o.cle_config)) : 0;
                const av = o.cle_config ? avancementObjectif(meilleure, o.cible) : null;
                return (
                  <div key={o.id} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <strong>{o.titre}</strong> <span style={{ opacity: 0.6 }}>({o.horizon === 'court' ? 'court terme' : 'moyen terme'})</span>
                    {(o.atteint || av === 100) && <span style={{ color: '#34D399' }}> · atteint</span>}
                    {av != null && av < 100 && <span> · {av} % ({meilleure}/{o.cible})</span>}
                  </div>
                );
              })}
              <h2 style={{ marginTop: 24 }}>Max et records</h2>
              {cles.map((c) => {
                const l = mesHisto.filter((h) => h.cle_config === c);
                const u = uniteCourte(exerciceDeCle(c)?.unite ?? 'reps');
                const m = maxActuel(l);
                return (
                  <div key={c} style={{ padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: 14 }}>
                    {libelleConfig(c)} — max {m ? `${m.valeur} ${u} (${dateCourte(m.date)})` : '–'} · meilleure perf {record(l)} {u}
                  </div>
                );
              })}
              {mesEtapes.length > 0 && (
                <>
                  <h2 style={{ marginTop: 24 }}>Parcours</h2>
                  {PARCOURS.filter((p) => mesEtapes.some((e) => e.parcours === p.id)).map((p) => (
                    <div key={p.id} style={{ fontSize: 14, padding: '4px 0' }}>
                      <strong>{p.titre}</strong> : {[...p.niveaux.flat(), p.figure].filter((e) => mesEtapes.some((x) => x.parcours === p.id && x.etape === e.id)).map((e) => e.libelle).join(', ')}
                    </div>
                  ))}
                </>
              )}
            </section>
            <section>
              <h2>Dernières séances</h2>
              {mesSeances.map((s) => {
                const ex = mesHisto.filter((h) => h.seance_id === s.id);
                const r = rpeSeance(ex.map((e) => e.rpe));
                return (
                  <div key={s.id} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: 14 }}>
                    <strong>{dateCourte(s.date_seance)}</strong>{r != null ? ` · RPE ${formaterDecimal(r)}` : ''}{s.note ? ` · « ${s.note} »` : ''}
                    {ex.map((e, i) => {
                      const u = uniteCourte(exerciceDeCle(e.cle_config)?.unite ?? 'reps');
                      const detail = e.mode === 'cluster' ? (e.series?.length ? `cluster ${e.series.join('·')}` : `cluster ${e.reps_par_round} × ${e.rounds}`) : e.mode === 'max' ? `test de max ${e.volume} ${u}` : `séries ${(e.series ?? []).join(' · ')}`;
                      return <div key={i} style={{ opacity: 0.85 }}>{libelleConfig(e.cle_config)} : {detail}{e.rpe ? ` · RPE ${e.rpe}` : ''}</div>;
                    })}
                  </div>
                );
              })}
            </section>
          </div>
        );
      })()}
    </main>
  );
}
