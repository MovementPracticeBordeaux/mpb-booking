// Fausse API Supabase (PostgREST + Auth + Storage minimal) pour tester le
// site en local. Aucune donnée réelle d'élève : bibliothèque d'exercices
// uniquement, plus un élève fictif. Scénarios via POST /__scenario?s=...
import http from 'node:http';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT || 54321);
const UID = '00000000-0000-4000-8000-000000000001';
// Bibliothèque d'exercices (facultatif) : export JSON de objectifs_mentorship,
// non versionné. Sans lui, les bi-sets et régressions de la bibliothèque manquent.
const fichierObjectifs = new URL('./objectifs.json', import.meta.url);
const objectifs = fs.existsSync(fichierObjectifs) ? JSON.parse(fs.readFileSync(fichierObjectifs)) : [];
// Identifiants des niveaux et exercices, lus dans lib/mentorship-modules.ts.
const m = await import(new URL('../../lib/mentorship-modules.ts', import.meta.url).href);
const ids = { tronc: Object.fromEntries(m.TRONC.map((n) => [n.id, { niveau: n.niveau, exercices: (n.exercices ?? []).map((e) => m.moduleIdExercice(n, e)) }])) };
export const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'eleve.test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };

let db = {};
let journal = []; // écritures reçues, pour les assertions
function scenario(s) {
  journal = [];
  const role = s === 'admin' ? 'admin' : 'eleve';
  db = {
    profiles: [{ id: UID, role, nom: 'Camille Test', telephone: '0600000000', email: user.email }],
    abonnements: [{ id: 'abo1', eleve_id: UID, categorie: 'mentorat', abonnement_actif: true, gele: false, branches: null, formule_nom: null }],
    objectifs_mentorship: objectifs,
    mentorship_bilan: s === 'nouveau' ? [] : [{ eleve_id: UID, experience: 'debut', points_forts: [], points_faibles: [], objectif: null, seances_semaine: '3', blessures: null }],
    mentorship_progression: [],
    mentorship_perf: [], mentorship_technique_ok: [], mentorship_objectif_etat: [], mentorship_ressenti: [], mentorship_coeur: [],
    mentorship_blocage: [], mentorship_priorite_jour: [], mentorship_revision: [], mentorship_options: [],
    mentorship_suivi_competence: [], mentorship_defi_valide: [], mentorship_qcm_tentative: [],
    historique_reps_sets: [], historique_figures: [], journal_entrainement: [], historique_locomotion: [],
    paiements: [], reservations: [],
  };
  const now = new Date().toISOString();
  const acquis = (niveaux) => {
    for (const [nid, n] of Object.entries(ids.tronc)) if (niveaux.includes(n.niveau)) {
      db.mentorship_progression.push({ eleve_id: UID, module_id: nid, statut: 'acquis', quiz_reussi: true, quiz_score: 100, quiz_valide_le: now });
      for (const m of n.exercices) db.mentorship_progression.push({ eleve_id: UID, module_id: m, statut: 'acquis', reviewed_at: now, submitted_at: now, video_url: 'https://youtu.be/x' });
    }
  };
  // Ma progression : élève de cours collectifs en formule Illimité.
  if (s === 'progression') {
    db.abonnements = [{ id: 'abo2', eleve_id: UID, categorie: 'planning', abonnement_actif: true, en_attente: false, gele: false, formule_nom: 'illimite', date_expiration: '2099-01-01' }];
    db.progression_seances = []; db.progression_entrees = []; db.progression_objectifs = []; db.progression_parcours = [];
  }
  if (s === 'branches') acquis([1, 2, 3]);
  if (s === 'qcm-ok') db.mentorship_progression.push({ eleve_id: UID, module_id: 'armure-1', statut: 'en_cours', quiz_reussi: true, quiz_score: 100, quiz_valide_le: now });
  if (s === 'armure-propre') {
    // Armure 1 en cours, 3 exercices 💪 et des maximums notés : phases 40/90, séries, outils.
    const ex = ids.tronc['armure-1'].exercices;
    const id = (fin) => ex.find((m) => m.endsWith(fin));
    // scap : 3 rép. -> 40/90 ; hollow : 25 s -> bi-set (sans partenaire : séries) ; suspension : 💪 sans maximum ; deep squat sans 💪 -> outils.
    db.mentorship_objectif_etat = [id('scap-pushup-support'), id('hollow-hold'), id('suspension-active-passive-1')].map((m) => ({ eleve_id: UID, module_id: m, etat: 'realisable', prioritaire: false }));
    const hier = new Date(Date.now() - 86400000).toISOString();
    db.mentorship_perf = [
      { id: randomUUID(), eleve_id: UID, module_id: id('scap-pushup-support'), series: 1, valeur: 3, unite: 'reps', charge_kg: null, cree_le: hier, test_max: true, note: null },
      { id: randomUUID(), eleve_id: UID, module_id: id('hollow-hold'), series: 1, valeur: 25, unite: 'sec', charge_kg: null, cree_le: hier, test_max: true, note: null },
    ];
  }
}
scenario('nouveau');

function filtrer(rows, params) {
  let r = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = v.match(/^(not\.)?(eq|neq|in|is|gte|lte|gt|lt)\.(.*)$/);
    if (!m) continue;
    const [, neg, op, val] = m;
    const test = (row) => {
      const x = row[k];
      if (op === 'eq') return String(x) === val;
      if (op === 'neq') return String(x) !== val;
      if (op === 'in') return val.replace(/^\(|\)$/g, '').split(',').map((t) => t.replace(/^"|"$/g, '')).includes(String(x));
      if (op === 'is') return val === 'null' ? x == null : String(x) === val;
      if (op === 'gte') return String(x) >= val;
      if (op === 'lte') return String(x) <= val;
      if (op === 'gt') return String(x) > val;
      if (op === 'lt') return String(x) < val;
      return true;
    };
    r = r.filter((row) => (neg ? !test(row) : test(row)));
  }
  const lim = params.get('limit');
  return lim ? r.slice(0, Number(lim)) : r;
}

function envoyer(res, code, corps, entetes = {}) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range', ...entetes });
  res.end(corps === undefined ? '' : JSON.stringify(corps));
}

http.createServer((req, res) => {
  let corps = '';
  req.on('data', (c) => (corps += c));
  req.on('end', () => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') return envoyer(res, 204);
    if (url.pathname === '/__scenario') { scenario(url.searchParams.get('s')); return envoyer(res, 200, { ok: true }); }
    if (url.pathname === '/__journal') return envoyer(res, 200, journal);
    // Tests de combinaisons : voyants, objectif du moment et compléments par nom d'exercice.
    // Corps : { defaut?: 'realisable'|'difficile', etats?: { [nom]: etat }, prio?: nom, secs?: [nom] }
    if (url.pathname === '/__etats' && req.method === 'POST') {
      const demande = corps ? JSON.parse(corps) : {};
      const tous = [...m.TRONC, ...m.BRANCHES].flatMap((n) => (n.exercices ?? []).map((e) => ({ id: m.moduleIdExercice(n, e), nom: e.nom })));
      const trouve = (nom) => tous.filter((x) => x.nom.toLowerCase().startsWith(String(nom).toLowerCase()));
      const lignes = new Map();
      if (demande.defaut) for (const x of tous) lignes.set(x.id, { eleve_id: UID, module_id: x.id, etat: demande.defaut, prioritaire: false, secondaire: false, modifie_le: new Date().toISOString() });
      for (const [nom, etat] of Object.entries(demande.etats ?? {})) for (const x of trouve(nom)) lignes.set(x.id, { ...(lignes.get(x.id) ?? { eleve_id: UID, module_id: x.id, prioritaire: false, secondaire: false }), etat });
      for (const x of demande.prio ? trouve(demande.prio) : []) lignes.set(x.id, { ...(lignes.get(x.id) ?? { eleve_id: UID, module_id: x.id, etat: 'realisable', secondaire: false }), prioritaire: true });
      for (const nom of demande.secs ?? []) for (const x of trouve(nom)) lignes.set(x.id, { ...(lignes.get(x.id) ?? { eleve_id: UID, module_id: x.id, etat: 'realisable', prioritaire: false }), secondaire: true });
      db.mentorship_objectif_etat = [...lignes.values()];
      if (demande.priorite) db.mentorship_priorite_jour = [{ eleve_id: UID, jour: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()), priorite: demande.priorite }];
      return envoyer(res, 200, { ok: true, n: lignes.size });
    }
    if (url.pathname === '/__db') return envoyer(res, 200, db[url.searchParams.get('t')] ?? null);
    if (url.pathname.startsWith('/auth/v1/user')) return envoyer(res, 200, user);
    if (url.pathname.startsWith('/auth/v1/token')) return envoyer(res, 200, { access_token: 'x', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user });
    if (url.pathname.startsWith('/auth/v1/')) return envoyer(res, 200, {});
    if (url.pathname.startsWith('/storage/v1/object/sign')) return envoyer(res, 200, { signedURL: '/storage/v1/object/x', signedUrl: '/storage/v1/object/x' });
    if (url.pathname.startsWith('/storage/v1/')) { journal.push({ storage: url.pathname, method: req.method }); return envoyer(res, 200, { Key: url.pathname, path: url.pathname }); }
    if (url.pathname.startsWith('/rest/v1/rpc/')) return envoyer(res, 200, null);
    const t = url.pathname.match(/^\/rest\/v1\/([a-z_]+)/)?.[1];
    if (!t) return envoyer(res, 404, { message: 'inconnu' });
    db[t] ??= [];
    const objet = (req.headers.accept ?? '').includes('vnd.pgrst.object');
    const params = url.searchParams;
    if (req.method === 'GET' || req.method === 'HEAD') {
      const rows = filtrer(db[t], params);
      if (objet) return rows.length ? envoyer(res, 200, rows[0]) : envoyer(res, 406, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows', hint: null });
      return envoyer(res, 200, req.method === 'HEAD' ? undefined : rows, { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
    }
    let data = [];
    try { data = corps ? JSON.parse(corps) : []; } catch { data = []; }
    const liste = Array.isArray(data) ? data : [data];
    if (req.method === 'POST') {
      const ajout = liste.map((r) => ({ id: randomUUID(), cree_le: new Date().toISOString(), created_at: new Date().toISOString(), ...r }));
      const upsert = (req.headers.prefer ?? '').includes('resolution=');
      for (const r of ajout) {
        if (upsert) {
          const cles = (params.get('on_conflict') ?? 'eleve_id,module_id').split(',');
          const i = db[t].findIndex((x) => cles.every((c) => x[c] === r[c]));
          if (i >= 0) { if (!(req.headers.prefer ?? '').includes('ignore-duplicates')) db[t][i] = { ...db[t][i], ...r }; continue; }
        }
        db[t].push(r);
      }
      journal.push({ table: t, op: 'insert', rows: ajout });
      return objet ? envoyer(res, 201, ajout[0]) : envoyer(res, 201, ajout);
    }
    if (req.method === 'PATCH') {
      const cibles = filtrer(db[t], params);
      for (const r of cibles) Object.assign(r, liste[0]);
      journal.push({ table: t, op: 'update', rows: cibles, set: liste[0] });
      return objet ? envoyer(res, 200, cibles[0] ?? null) : envoyer(res, 200, cibles);
    }
    if (req.method === 'DELETE') {
      const cibles = new Set(filtrer(db[t], params));
      db[t] = db[t].filter((r) => !cibles.has(r));
      journal.push({ table: t, op: 'delete', n: cibles.size });
      return envoyer(res, 200, [...cibles]);
    }
    envoyer(res, 405, {});
  });
}).listen(PORT, () => console.log('mock supabase sur', PORT));
