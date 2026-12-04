import { supabaseServer, supabaseAdmin } from '@/lib/supabase-server';
import { redirect } from 'next/navigation';
import { BRANCHES, TRONC, TOUS_LES_NOEUDS, DOMAINE_LABELS, Domaine } from '@/lib/mentorship-modules';
import { BUCKET_VIDEOS, estVideoStockee, cheminVideo } from '@/lib/video-stockee';
import { COULEURS, GRADIENT_TEXTE, POLICE_DISPLAY } from '@/lib/theme';
import { validerSoumission, refuserSoumission, repondreBlocage } from './actions';
import { resumeBlocage, LIBELLES_CAUSE, type Blocage } from '@/lib/mentorship-blocage';
import FormulaireRefus from './FormulaireRefus';
import { LIBELLES_EXPERIENCE, LIBELLES_SEANCES, NOMS_COURTS_QUALITES, type BilanEntree } from '@/lib/mentorship-bilan-entree';
import { bilanDepuis, etapeEnCours, lundiDeLaSemaine } from '@/lib/mentorship-bilan';

// Modèles généraux de retour (rédaction provisoire, à ajuster) : ils s'insèrent
// dans le commentaire, qui reste modifiable avant envoi.
const REPONSES_TYPES = [
  "Amplitude incomplète : va chercher toute l'amplitude demandée avant d'ajouter des répétitions.",
  'Tempo trop rapide : ralentis, surtout sur la descente.',
  'Gainage à tenir du début à la fin du mouvement.',
  "Le cadrage ne permet pas de juger : filme de profil, corps entier dans l'image.",
  "C'est presque ça : encore quelques séances, puis renvoie-moi une vidéo.",
];

// Lien d'intégration pour une vidéo YouTube (null pour tout autre hébergeur).
function integrationYoutube(url?: string | null): string | null {
  const id = url?.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})/)?.[1];
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export const dynamic = 'force-dynamic';

export default async function AdminMentorshipPage({ searchParams }: { searchParams: { erreur?: string; succes?: string } }) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profil } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profil || profil.role !== 'admin') {
    return <main style={{ padding: 20 }}>Accès réservé à l'admin.</main>;
  }

  const admin = supabaseAdmin();

  // Pas de jointure automatique ici : mentorship_progression.eleve_id pointe
  // vers auth.users (pas vers profiles), donc on charge les profils à part.
  const { data: soumissionsBrutes } = await admin
    .from('mentorship_progression')
    .select('*')
    .eq('statut', 'en_attente')
    .order('submitted_at', { ascending: true });
  const idsEleves = [...new Set((soumissionsBrutes ?? []).map((s) => s.eleve_id))];
  const { data: profilsEleves } = idsEleves.length > 0
    ? await admin.from('profiles').select('id, email, nom').in('id', idsEleves)
    : { data: [] as { id: string; email: string; nom: string | null }[] };
  const profilParId = new Map((profilsEleves ?? []).map((p) => [p.id, p]));
  const soumissions = (soumissionsBrutes ?? []).map((s) => ({ ...s, profiles: profilParId.get(s.eleve_id) ?? null }));
  // Vidéos filmées sur le site (espace privé) : lien de lecture temporaire.
  const cheminsStockes = soumissions.map((s: any) => s.video_url).filter(estVideoStockee).map(cheminVideo);
  const { data: liensSignes } = cheminsStockes.length > 0
    ? await admin.storage.from(BUCKET_VIDEOS).createSignedUrls(cheminsStockes, 6 * 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  const lienLecture = (url: string | null) => (estVideoStockee(url) ? (liensSignes ?? []).find((l) => l.path === cheminVideo(url))?.signedUrl ?? null : url);

  // Bilans d'entrée (portrait de l'élève) : élèves du Mentorat et auteurs des vidéos à valider.
  const { data: abosPourBilan } = await admin.from('abonnements').select('eleve_id').eq('categorie', 'mentorat').eq('abonnement_actif', true);
  const idsBilans = [...new Set([...idsEleves, ...(abosPourBilan ?? []).map((a) => a.eleve_id as string)])];
  const { data: bilansData } = idsBilans.length > 0
    ? await admin.from('mentorship_bilan').select('eleve_id, experience, points_forts, points_faibles, objectif, seances_semaine, blessures').in('eleve_id', idsBilans)
    : { data: [] as any[] };
  const bilanParEleve = new Map((bilansData ?? []).map((b: any) => [b.eleve_id as string, b as BilanEntree]));
  const resumeBilan = (b: BilanEntree | undefined) => !b ? null : [
    LIBELLES_EXPERIENCE[b.experience],
    b.points_forts.length ? `forts : ${b.points_forts.map((q) => NOMS_COURTS_QUALITES[q]).join(', ')}` : null,
    b.points_faibles.length ? `à améliorer : ${b.points_faibles.map((q) => NOMS_COURTS_QUALITES[q]).join(', ')}` : null,
    b.objectif ? `envie : ${NOMS_COURTS_QUALITES[b.objectif]}` : 'envie : tout découvrir',
    LIBELLES_SEANCES[b.seances_semaine],
  ].filter(Boolean).join(' · ');

  // Suivi chiffré de l'élève sur l'exercice soumis (ses dernières perfs notées).
  const { data: perfsEleves } = idsEleves.length > 0
    ? await admin.from('mentorship_perf').select('eleve_id, module_id, series, valeur, unite, charge_kg, cree_le').in('eleve_id', idsEleves).order('cree_le', { ascending: false }).limit(2000)
    : { data: [] as any[] };
  const perfsDe = (eleveId: string, moduleId: string) => (perfsEleves ?? []).filter((p: any) => p.eleve_id === eleveId && p.module_id === moduleId).slice(0, 5);

  // Vue d'ensemble : tous les élèves dont le Mentorat est actif.
  const { data: abosMentorat } = await admin.from('abonnements').select('eleve_id, gele').eq('categorie', 'mentorat').eq('abonnement_actif', true);
  const idsMentorat = [...new Set((abosMentorat ?? []).map((a) => a.eleve_id as string))];
  const [{ data: profilsMentorat }, { data: progressionTous }, { data: perfsTous }] = idsMentorat.length > 0
    ? await Promise.all([
        admin.from('profiles').select('id, email, nom').in('id', idsMentorat),
        admin.from('mentorship_progression').select('eleve_id, module_id, statut, submitted_at, reviewed_at, quiz_reussi, quiz_score, quiz_valide_le').in('eleve_id', idsMentorat),
        admin.from('mentorship_perf').select('eleve_id, cree_le').in('eleve_id', idsMentorat).order('cree_le', { ascending: false }).limit(5000),
      ])
    : [{ data: [] as any[] }, { data: [] as any[] }, { data: [] as any[] }];
  // Tentatives de QCM (réussies ou non) : qui bloque, après combien d'essais.
  const { data: tentativesTous } = idsMentorat.length > 0
    ? await admin.from('mentorship_qcm_tentative').select('eleve_id, noeud_id, score, reussi, cree_le').in('eleve_id', idsMentorat).order('cree_le', { ascending: false }).limit(5000)
    : { data: [] as any[] };
  const nomNiveau = (noeudId: string) => {
    const n = TOUS_LES_NOEUDS.find((x) => x.id === noeudId);
    return n ? `${n.domaine === 'tronc' ? 'Armure' : DOMAINE_LABELS[n.domaine as Domaine]} ${n.niveau}` : noeudId;
  };
  const dateCourte = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }) : '');
  const lundi = lundiDeLaSemaine(new Date());
  const eleves = (profilsMentorat ?? []).map((p: any) => {
    const lignes = (progressionTous ?? []).filter((l: any) => l.eleve_id === p.id);
    const bilan = bilanDepuis(lignes, (perfsTous ?? []).filter((x: any) => x.eleve_id === p.id), lundi);
    return {
      id: p.id as string,
      nom: (p.nom || p.email) as string,
      gele: (abosMentorat ?? []).some((a) => a.eleve_id === p.id && a.gele),
      etape: etapeEnCours(lignes),
      bilan,
      acquis: lignes.filter((l: any) => l.statut === 'acquis').length,
      aRetravailler: lignes.filter((l: any) => l.statut === 'refuse').length,
      // QCM par niveau : réussi (score, date, nombre d'essais) ou pas encore
      // (dernier score, nombre d'essais), du plus récent au plus ancien.
      qcm: (() => {
        const tentatives = (tentativesTous ?? []).filter((t: any) => t.eleve_id === p.id);
        const niveaux = [...new Set([
          ...tentatives.map((t: any) => t.noeud_id as string),
          ...lignes.filter((l: any) => l.quiz_reussi && !String(l.module_id).includes('::')).map((l: any) => l.module_id as string),
        ])];
        return niveaux.map((id) => {
          const ts = tentatives.filter((t: any) => t.noeud_id === id);
          const ligne = lignes.find((l: any) => l.module_id === id && l.quiz_reussi);
          const reussite = ts.find((t: any) => t.reussi);
          return {
            nom: nomNiveau(id),
            reussi: !!ligne || !!reussite,
            score: (ligne?.quiz_score ?? reussite?.score ?? ts[0]?.score ?? null) as number | null,
            date: dateCourte(ligne?.quiz_valide_le ?? reussite?.cree_le ?? ts[0]?.cree_le ?? null),
            essais: ts.length,
            tri: String(ts[0]?.cree_le ?? ligne?.quiz_valide_le ?? ''),
          };
        }).sort((a, b) => b.tri.localeCompare(a.tri));
      })(),
    };
  }).sort((a, b) => (b.bilan.derniereActivite ?? '').localeCompare(a.bilan.derniereActivite ?? ''));
  const joursDepuis = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null);

  // Réponses types : les derniers commentaires de refus déjà écrits, puis les modèles généraux.
  const { data: anciensRetours } = await admin.from('mentorship_progression').select('commentaire_coach, reviewed_at').not('commentaire_coach', 'is', null).order('reviewed_at', { ascending: false }).limit(40);
  const dejaEcrits = [...new Set((anciensRetours ?? []).map((r: any) => (r.commentaire_coach as string).trim()).filter(Boolean))].slice(0, 5);
  const reponses = [...dejaEcrits, ...REPONSES_TYPES.filter((r) => !dejaEcrits.includes(r))];

  // Exercice de l'arbre correspondant à une soumission (référence, consigne, critère).
  function exerciceDe(moduleId: string) {
    const [noeudId, exerciceId] = moduleId.split('::');
    const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
    return [...(noeud?.exercices ?? []), ...(noeud?.progressionBonus ?? [])].find((e) => e.id === exerciceId) ?? null;
  }

  const noeudParId = Object.fromEntries(BRANCHES.map((n) => [n.id, { titre: n.titre, sousTitre: `${DOMAINE_LABELS[n.domaine as Domaine]} niveau ${n.niveau}` }]));
  const troncParId = Object.fromEntries(TRONC.map((t) => [t.id, { titre: t.titre, sousTitre: `Tronc niveau ${t.niveau}` }]));
  const infosNoeud: Record<string, { titre: string; sousTitre: string }> = { ...noeudParId, ...troncParId };

  // Nœuds à exercices indépendants : module_id composite `${noeudId}::${exerciceId}`.
  // On retrouve le nom lisible de l'exercice (obligatoire ou progression
  // bonus) et on précise le nœud d'où il vient, pour un affichage clair
  // dans la file de validation.
  function infosPourModuleId(moduleId: string): { titre: string; sousTitre: string } {
    const direct = infosNoeud[moduleId];
    if (direct) return direct;

    const [noeudId, exerciceId] = moduleId.split('::');
    const noeud = TOUS_LES_NOEUDS.find((n) => n.id === noeudId);
    if (!noeud) return { titre: moduleId, sousTitre: '' };

    const label = noeud.domaine === 'tronc' ? 'Armure Organique' : DOMAINE_LABELS[noeud.domaine as Domaine];
    const exerciceBonus = noeud.progressionBonus?.find((e) => e.id === exerciceId);
    const exercice = noeud.exercices?.find((e) => e.id === exerciceId) ?? exerciceBonus;

    if (!exercice) return { titre: noeud.titre, sousTitre: `${label} niveau ${noeud.niveau}` };
    return {
      titre: exercice.nom,
      sousTitre: `${label} niveau ${noeud.niveau} · ${noeud.titre}${exerciceBonus ? ' · Quête secondaire ✦' : ''}`,
    };
  }

  // Blocages signalés par les élèves : à traiter, puis les derniers traités.
  const [{ data: blocagesOuverts }, { data: blocagesTraites }, { data: blocagesTous }] = await Promise.all([
    admin.from('mentorship_blocage').select('*').eq('traite', false).order('cree_le', { ascending: true }).limit(100),
    admin.from('mentorship_blocage').select('*').eq('traite', true).order('cree_le', { ascending: false }).limit(5),
    admin.from('mentorship_blocage').select('module_id, cause').order('cree_le', { ascending: false }).limit(2000),
  ]);
  type LigneBlocage = Blocage & { eleve_id: string };
  const lignesBlocage = [...(blocagesOuverts ?? []), ...(blocagesTraites ?? [])] as LigneBlocage[];
  const idsAuteursBlocage = [...new Set(lignesBlocage.map((b) => b.eleve_id))];
  const { data: profilsBlocage } = idsAuteursBlocage.length > 0
    ? await admin.from('profiles').select('id, email, nom').in('id', idsAuteursBlocage)
    : { data: [] as { id: string; email: string; nom: string | null }[] };
  const { data: bilansBlocage } = idsAuteursBlocage.length > 0
    ? await admin.from('mentorship_bilan').select('eleve_id, blessures').in('eleve_id', idsAuteursBlocage)
    : { data: [] as { eleve_id: string; blessures: string | null }[] };
  const nomAuteur = (id: string) => { const p = (profilsBlocage ?? []).find((x) => x.id === id); return p?.nom || p?.email || 'Élève'; };
  const blessuresDe = (id: string) => (bilansBlocage ?? []).find((x) => x.eleve_id === id)?.blessures ?? null;
  // Exercices les plus souvent signalés (à partir de 2), pour repérer un contenu à revoir.
  const compteParExercice = new Map<string, { total: number; causes: Map<string, number> }>();
  for (const b of blocagesTous ?? []) {
    const c = compteParExercice.get(b.module_id) ?? { total: 0, causes: new Map() };
    c.total += 1; c.causes.set(b.cause, (c.causes.get(b.cause) ?? 0) + 1);
    compteParExercice.set(b.module_id, c);
  }
  const exercicesSignales = [...compteParExercice.entries()].filter(([, c]) => c.total >= 2).sort((a, b) => b[1].total - a[1].total).slice(0, 5);

  return (
    <main style={{ maxWidth: 1160, margin: '0 auto', padding: 20 }}>
      <h1 style={{ fontFamily: POLICE_DISPLAY, fontSize: 'clamp(28px, 7vw, 40px)', letterSpacing: 0.5, marginBottom: 4 }}>
        VALIDATIONS <span style={GRADIENT_TEXTE}>MENTORSHIP</span>
      </h1>
      <p style={{ color: COULEURS.texteFaible, fontSize: 13, marginBottom: 24 }}>
        {(soumissions ?? []).length} soumission{(soumissions ?? []).length > 1 ? 's' : ''} en attente de validation.
      </p>

      {searchParams.succes && <p style={{ border: '1px solid #4caf7d', background: 'rgba(80,200,120,0.12)', color: '#9ef29e', borderRadius: 10, padding: '10px 14px', fontSize: 13, margin: '0 0 16px' }}>{searchParams.succes}</p>}
      {searchParams.erreur && <p style={{ border: '1px solid #ff6b6b', background: 'rgba(255,107,107,0.1)', color: '#ff6b6b', borderRadius: 10, padding: '10px 14px', fontSize: 13, margin: '0 0 16px' }}>{searchParams.erreur}</p>}

      <h2 id="blocages" style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, letterSpacing: 0.3, margin: '0 0 10px' }}>Blocages signalés ({(blocagesOuverts ?? []).length} à traiter)</h2>
      {lignesBlocage.length === 0 ? (
        <p style={{ color: COULEURS.texteFaible, fontSize: 13, margin: '0 0 28px' }}>Aucun blocage signalé pour l'instant.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
          {lignesBlocage.map((b) => {
            const infos = infosPourModuleId(b.module_id);
            const blessures = b.cause === 'douleur' ? blessuresDe(b.eleve_id) : null;
            return (
              <div key={b.id} style={{ border: `1px solid ${b.traite ? COULEURS.bordure : b.cause === 'douleur' ? '#ff9f43' : '#029FD6'}`, borderRadius: 12, padding: '12px 14px', opacity: b.traite ? 0.6 : 1 }}>
                <p style={{ margin: 0, fontSize: 14 }}>
                  <strong>{nomAuteur(b.eleve_id)}</strong> · {infos.titre}
                  <span style={{ color: COULEURS.texteFaible, fontSize: 12 }}> — {infos.sousTitre} · {new Date(b.cree_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}{b.traite ? ' · traité' : ''}</span>
                </p>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: b.cause === 'douleur' ? '#ff9f43' : COULEURS.texte, fontWeight: 600 }}>{resumeBlocage(b)}</p>
                {b.message && <p style={{ margin: '6px 0 0', fontSize: 13, color: COULEURS.texteAtt, whiteSpace: 'pre-line', borderLeft: `3px solid ${COULEURS.bordure}`, paddingLeft: 10 }}>{b.message}</p>}
                {blessures && <p style={{ margin: '6px 0 0', fontSize: 12, color: COULEURS.texteFaible }}>Blessures notées au bilan : {blessures}</p>}
                {b.reponse && <p style={{ margin: '8px 0 0', fontSize: 13, color: '#029FD6', whiteSpace: 'pre-line' }}>Ta réponse : {b.reponse}</p>}
                {!b.traite && (
                  <form action={repondreBlocage} style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input type="hidden" name="blocage_id" value={b.id} />
                    <textarea name="reponse" rows={3} placeholder="Ta réponse à l'élève (adaptation, conseil, question…)"
                      style={{ width: '100%', boxSizing: 'border-box', fontSize: 13, padding: '8px 12px', borderRadius: 8, border: `1px solid ${COULEURS.bordure}`, background: COULEURS.surfaceForte, color: COULEURS.texte, fontFamily: 'inherit', resize: 'vertical' }} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button type="submit" style={{ fontSize: 13, padding: '8px 16px', borderRadius: 999, border: '1px solid #029FD6', background: 'rgba(2,159,214,0.12)', color: '#029FD6', cursor: 'pointer' }}>Envoyer la réponse</button>
                      <button type="submit" name="sans_reponse" value="1" style={{ fontSize: 13, padding: '8px 16px', borderRadius: 999, border: `1px solid ${COULEURS.bordure}`, background: 'transparent', color: COULEURS.texteAtt, cursor: 'pointer' }}>Marquer traité sans répondre</button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
      {exercicesSignales.length > 0 && (
        <div style={{ border: `1px dashed ${COULEURS.bordure}`, borderRadius: 12, padding: '12px 14px', margin: '-14px 0 28px' }}>
          <p style={{ margin: '0 0 6px', fontSize: 12, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>Exercices les plus signalés</p>
          {exercicesSignales.map(([moduleId, c]) => (
            <p key={moduleId} style={{ margin: '4px 0 0', fontSize: 13 }}>
              {infosPourModuleId(moduleId).titre} — {c.total} signalements ({[...c.causes.entries()].map(([k, n]) => `${LIBELLES_CAUSE[k as keyof typeof LIBELLES_CAUSE] ?? k} : ${n}`).join(', ')})
            </p>
          ))}
        </div>
      )}

      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, letterSpacing: 0.3, margin: '0 0 10px' }}>Mes élèves ({eleves.length})</h2>
      {eleves.length === 0 ? (
        <p style={{ color: COULEURS.texteAtt, fontSize: 13, marginBottom: 28 }}>Aucun élève avec un Mentorat actif.</p>
      ) : (
        <div style={{ overflowX: 'auto', marginBottom: 28, border: `1px solid ${COULEURS.bordure}`, borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 1120 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: COULEURS.texteFaible, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {['Élève', 'Étape', 'Dernière activité', 'Séances cette semaine', 'QCM', 'Validés', 'En attente', 'À retravailler', 'Bilan d’entrée'].map((t) => (
                  <th key={t} style={{ padding: '10px 12px', fontWeight: 600, borderBottom: `1px solid ${COULEURS.bordure}` }}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {eleves.map((e) => {
                const j = joursDepuis(e.bilan.derniereActivite);
                const inactif = j === null || j >= 10;
                return (
                  <tr key={e.id} style={{ borderBottom: `1px solid ${COULEURS.bordure}` }}>
                    <td style={{ padding: '10px 12px', fontWeight: 600 }}>{e.nom}{e.gele ? <span style={{ fontWeight: 400, color: COULEURS.texteFaible }}> · gelé</span> : null}</td>
                    <td style={{ padding: '10px 12px', color: COULEURS.texteAtt }}>{e.etape}</td>
                    <td style={{ padding: '10px 12px', color: inactif ? '#ff6b6b' : COULEURS.texteAtt }}>{j === null ? 'Jamais' : j === 0 ? "Aujourd'hui" : j === 1 ? 'Hier' : `Il y a ${j} jours`}</td>
                    <td style={{ padding: '10px 12px', color: e.bilan.seances >= 3 ? '#9ef29e' : COULEURS.texteAtt }}>{e.bilan.seances}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, minWidth: 150 }}>
                      {e.qcm.length === 0 ? <span style={{ color: COULEURS.texteFaible }}>Aucun tenté</span> : e.qcm.map((q) => (
                        <span key={q.nom} style={{ display: 'block', color: q.reussi ? '#9ef29e' : '#ff9f43' }}>
                          {q.reussi ? '✓' : '✗'} {q.nom}{typeof q.score === 'number' ? ` · ${q.score} %` : ''}
                          <span style={{ color: COULEURS.texteFaible }}>{q.reussi ? '' : ' · pas encore'}{q.essais > 1 ? ` · ${q.essais} essais` : ''}{q.date ? ` · ${q.date}` : ''}</span>
                        </span>
                      ))}
                    </td>
                    <td style={{ padding: '10px 12px' }}>{e.acquis}</td>
                    <td style={{ padding: '10px 12px', color: e.bilan.enAttente.length > 0 ? '#f0a' : COULEURS.texteAtt }}>{e.bilan.enAttente.length}</td>
                    <td style={{ padding: '10px 12px' }}>{e.aRetravailler}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: COULEURS.texteAtt, minWidth: 220 }}>
                      {(() => {
                        const b = bilanParEleve.get(e.id);
                        if (!b) return <span style={{ color: COULEURS.texteFaible }}>Pas encore rempli</span>;
                        return (
                          <>
                            {resumeBilan(b)}
                            {b.blessures && <span style={{ display: 'block', color: '#FFC24B', marginTop: 4 }}>⚠ {b.blessures}</span>}
                          </>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 20, letterSpacing: 0.3, margin: '0 0 10px' }}>Vidéos à valider</h2>


      {(soumissions ?? []).length === 0 ? (
        <p style={{ color: COULEURS.texteAtt }}>Aucune soumission en attente pour le moment.</p>
      ) : (
        (soumissions ?? []).map((s: any) => {
          const info = infosPourModuleId(s.module_id);
          const eleve = s.profiles;
          const exercice = exerciceDe(s.module_id);
          const videoEleve = integrationYoutube(s.video_url);
          const videoReference = integrationYoutube(exercice?.videoUrl);
          const cadreVideo: React.CSSProperties = { width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 10, background: '#000' };
          const titreColonne: React.CSSProperties = { fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600, margin: '0 0 6px' };
          return (
            <section
              key={`${s.eleve_id}-${s.module_id}`}
              style={{ border: `1px solid ${COULEURS.bordure}`, borderRadius: 12, padding: 20, marginBottom: 16 }}
            >
              <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: 0 }}>
                {eleve?.nom ?? eleve?.email ?? s.eleve_id}
                {info.sousTitre ? ` — ${info.sousTitre}` : ''}
              </p>
              {(() => {
                const b = bilanParEleve.get(s.eleve_id);
                if (!b) return null;
                return (
                  <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '4px 0 0', lineHeight: 1.5 }}>
                    {resumeBilan(b)}
                    {b.blessures && <span style={{ display: 'block', color: '#FFC24B' }}>⚠ Blessures ou douleurs signalées : {b.blessures}</span>}
                  </p>
                );
              })()}
              <h2 style={{ fontFamily: POLICE_DISPLAY, fontSize: 22, letterSpacing: 0.3, margin: '2px 0 10px' }}>
                {info.titre}
              </h2>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
                <div>
                  <p style={titreColonne}>Vidéo de l'élève{s.submitted_at ? ` · envoyée le ${new Date(s.submitted_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}` : ''}</p>
                  {estVideoStockee(s.video_url) ? (
                    lienLecture(s.video_url)
                      ? <video src={lienLecture(s.video_url)!} controls playsInline preload="metadata" style={{ ...cadreVideo, objectFit: 'contain' }} />
                      : <p style={{ fontSize: 13, color: COULEURS.texteFaible }}>Vidéo introuvable dans le stockage.</p>
                  ) : (
                    <>
                      {videoEleve && <iframe src={videoEleve} title="Vidéo de l'élève" allow="fullscreen; picture-in-picture" allowFullScreen style={cadreVideo} />}
                      <a href={s.video_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: 13, color: '#f0a', textDecoration: 'underline', wordBreak: 'break-all' }}>
                        ▶ Ouvrir la vidéo soumise
                      </a>
                    </>
                  )}
                </div>
                {exercice && (
                  <div>
                    <p style={titreColonne}>Référence</p>
                    {videoReference
                      ? <iframe src={videoReference} title="Vidéo de référence" allow="fullscreen; picture-in-picture" allowFullScreen style={cadreVideo} />
                      : <p style={{ fontSize: 13, color: COULEURS.texteFaible, margin: 0 }}>Pas de vidéo de référence pour cet exercice.</p>}
                  </div>
                )}
              </div>
              {exercice?.critereValidation && (
                <p style={{ fontSize: 13, color: COULEURS.texte, margin: '12px 0 0', lineHeight: 1.5 }}><strong>Critère :</strong> {exercice.critereValidation}</p>
              )}
              {exercice?.consigne && (
                <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '6px 0 0', lineHeight: 1.5 }}><strong>Consigne :</strong> {exercice.consigne}</p>
              )}

              {perfsDe(s.eleve_id, s.module_id).length > 0 && (
                <p style={{ fontSize: 12, color: COULEURS.texteAtt, margin: '10px 0 0' }}>
                  Son suivi : {perfsDe(s.eleve_id, s.module_id).map((p: any) => `${new Date(p.cree_le).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' })} ${p.series}×${p.unite === 'sec' ? (Number(p.valeur) >= 60 ? `${Math.round(Number(p.valeur) / 6) / 10} min` : `${Number(p.valeur)} s`) : `${Number(p.valeur)} reps`}${p.charge_kg ? ` (${Number(p.charge_kg)} kg)` : ''}`).join(' · ')}
                </p>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                <form action={validerSoumission} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexGrow: 1 }}>
                  <input type="hidden" name="eleve_id" value={s.eleve_id} />
                  <input type="hidden" name="module_id" value={s.module_id} />
                  <input
                    type="text"
                    name="theme"
                    placeholder="Thème observé (optionnel, pour le bilan de l'élève)"
                    style={{
                      flexGrow: 1, minWidth: 200, fontSize: 13, padding: '8px 12px',
                      borderRadius: 8, border: `1px solid ${COULEURS.bordure}`,
                      background: COULEURS.surface, color: COULEURS.texte,
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      fontSize: 13, padding: '8px 16px', borderRadius: 999,
                      border: '1px solid #4caf7d', background: 'rgba(80,200,120,0.15)',
                      color: '#9ef29e', cursor: 'pointer',
                    }}
                  >
                    ✓ Valider
                  </button>
                </form>

                <details style={{ flexGrow: 1, width: '100%' }}>
                  <summary style={{ fontSize: 13, color: COULEURS.texteAtt, cursor: 'pointer' }}>
                    À retravailler (avec commentaire)
                  </summary>
                  <FormulaireRefus action={refuserSoumission} eleveId={s.eleve_id} moduleId={s.module_id} reponses={reponses} />
                </details>
              </div>
            </section>
          );
        })
      )}
    </main>
  );
}
