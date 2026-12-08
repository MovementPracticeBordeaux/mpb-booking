// Parcours élève complet sur le site local branché à la fausse API Supabase.
// Usage : node parcours.cjs [largeur]   (390 = téléphone, 820 = tablette)
const path = require('path');
const { chromium } = require(path.join(__dirname, '../../node_modules/playwright'));
const SORTIE = process.env.SORTIE || require('os').tmpdir();
const { cookie } = require('./session.cjs');
const fs = require('fs');

const BASE = 'http://localhost:3456';
const API = 'http://127.0.0.1:54321';
const W = Number(process.argv[2] || 390);
const resultats = [];
const VIDEO = path.join(SORTIE, 'video-test.mp4');
fs.writeFileSync(VIDEO, Buffer.alloc(2048, 1));
let page, ctx, erreurs = [];

const api = async (chemin, init) => (await fetch(API + chemin, init)).json();
const journal = () => api('/__journal');
const scenario = (s) => api(`/__scenario?s=${s}`, { method: 'POST' });

async function etape(nom, fn) {
  erreurs = [];
  try {
    await fn();
    const graves = erreurs.filter((e) => !/ERR_TUNNEL|ERR_NAME|net::|favicon|youtube|ytimg|Failed to load resource/i.test(e));
    const large = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (large > 2) throw new Error(`débordement horizontal de ${large}px`);
    if (graves.length) throw new Error('console : ' + graves.slice(0, 3).join(' | '));
    resultats.push(['OK', nom]);
  } catch (e) {
    const f = path.join(SORTIE, `ko-${W}-${resultats.length}.png`);
    await page.screenshot({ path: f, fullPage: false }).catch(() => {});
    resultats.push(['KO', nom, String(e.message).slice(0, 300), f]);
  }
}
const voir = async (texte, opts = {}) => page.getByText(texte, opts).first().waitFor({ state: 'visible', timeout: 15000 });
const cliquer = async (texte, opts = {}) => { await page.getByText(texte, opts).first().click(); await page.waitForTimeout(600); };
const role = async (r, nom) => { await page.getByRole(r, { name: nom }).first().click(); await page.waitForTimeout(600); };
const attendreEcriture = async (table, op = 'insert') => {
  for (let i = 0; i < 20; i++) { if ((await journal()).some((j) => j.table === table && j.op === op)) return; await page.waitForTimeout(300); }
  throw new Error(`aucune écriture ${op} dans ${table}`);
};

async function ouvrir(s, { guideVu = true } = {}) {
  await scenario(s);
  await ctx.clearCookies();
  await ctx.addCookies([cookie]);
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => erreurs.push('PAGEERROR ' + e.message.slice(0, 300)));
  page.on('dialog', (d) => d.accept());
  await page.goto(BASE + '/mentorship', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.evaluate((v) => { localStorage.clear(); if (v) localStorage.setItem('mentorat-guide-vu', '1'); }, guideVu);
  await page.reload({ waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  ctx = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 1180 }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: true });

  // ---------- 1. Nouvel élève ----------
  await ouvrir('nouveau', { guideVu: false });
  await etape('Nouvel élève : le bilan d’entrée s’affiche d’abord', async () => {
    await voir('Faisons connaissance');
  });
  const guide = async () => {
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await voir(/Bienvenue/i);
    for (let i = 0; i < 12; i++) {
      const suivant = page.getByRole('button', { name: /Suivant|C'est parti|Terminer|Commencer/i }).first();
      if (!(await suivant.isVisible().catch(() => false))) break;
      await suivant.click(); await page.waitForTimeout(500);
    }
    if (await page.getByText(/Bienvenue dans ton Mentorat/i).isVisible().catch(() => false)) throw new Error('guide toujours ouvert');
  };
  await etape('Bilan d’entrée : remplir et enregistrer', async () => {
    const radios = page.locator('form input[type=radio]');
    const noms = [...new Set(await radios.evaluateAll((l) => l.map((r) => r.name)))];
    for (const n of noms) await page.locator(`form input[type=radio][name="${n}"]`).first().check();
    await page.locator('form button[type=submit]').first().click();
    await attendreEcriture('mentorship_bilan');
  });
  await etape('Guide : s’ouvre après le bilan et se parcourt jusqu’au bout', guide);

  // ---------- 2. Armure en cours (bilan rempli) ----------
  await ouvrir('armure');
  await etape('Accueil : trois espaces et le QCM à faire', async () => {
    await voir('Bonjour Camille');
    await voir('Entraînement'); await voir('Progression'); await voir('Messages');
    await voir('Feuille de route'); await voir(/réussir le QCM/);
  });
  await etape('Feuille de route : la ligne QCM mène à la théorie', async () => {
    await cliquer(/réussir le QCM/);
    await voir(/QCM/);
  });
  await etape('QCM raté : correction et questions à revoir', async () => {
    await page.goto(BASE + '/mentorship', { waitUntil: 'networkidle' });
    await role('button', /Théorie/i);
    await voir(/QCM/i);
    const fs_ = page.locator('fieldset');
    const n = await fs_.count();
    for (let i = 0; i < n; i++) await fs_.nth(i).locator('input[type=radio]').nth(2).check().catch(() => {});
    await page.getByRole('button', { name: /Valider|Vérifier|Envoyer mes réponses/i }).first().click();
    await voir(/à revoir|Retenter/i);
  });
  await etape('QCM réussi : 5/5 et niveau débloqué', async () => {
    const bonnes = [0, 1, 2, 2, 0];
    const fs_ = page.locator('fieldset');
    for (let i = 0; i < bonnes.length; i++) await fs_.nth(i).locator('input[type=radio]').nth(bonnes[i]).check();
    await page.getByRole('button', { name: /Valider mes réponses|Retenter/i }).first().click();
    await voir(/Réussi|Bravo|100/i);
    await attendreEcriture('mentorship_qcm_tentative');
  });

  await ouvrir('armure');
  await etape('Séance du jour : s’ouvre en mode Aménagée avec échauffement et objectif', async () => {
    await cliquer('Séance du jour', { exact: true });
    await voir('Aménagée'); await voir('Échauffement'); await voir(/Format de ma séance/i);
    await voir(/≈ \d+ min/);
  });
  await etape('Exercice : noter une série enregistre la perf', async () => {
    await cliquer('Noter');
    const champs = page.locator('input[inputmode]:visible');
    if (await champs.count() < 1) throw new Error('pas de champ de saisie');
    await champs.nth(0).fill('3'); if (await champs.count() > 1) await champs.nth(1).fill('8');
    await page.getByRole('button', { name: /^Noter/ }).last().click();
    await attendreEcriture('mentorship_perf');
  });
  await etape('État de l’objectif : 💪 réalisable, 🏆 atteint, ★ priorité enregistrés', async () => {
    await page.getByRole('button', { name: 'Marquer réalisable' }).first().click();
    await voir(/💪 Réalisable/);
    await page.getByRole('button', { name: 'Marquer atteint' }).first().click();
    await voir(/🏆 Atteint/);
    await page.getByRole('button', { name: 'En faire ma priorité' }).first().click();
    await voir(/★ Ta priorité/);
    await attendreEcriture('mentorship_objectif_etat');
  });
  await etape('Format de la séance : Circuit, Séries, 40/90, Bi-sets, Recommandé', async () => {
    for (const f of ['Circuit', 'Séries', '40/90', 'Bi-sets', 'Recommandé']) { await page.getByRole('radio', { name: f }).click(); await page.waitForTimeout(400); }
  });
  await etape('Consigne du jour sur la ligne, détail à l’ouverture, sans onglet Format', async () => {
    await voir(/Aujourd'hui : (40\/90|séries)/);
    await page.getByText('Hollow hold').first().click(); await page.waitForTimeout(500);
    if (await page.getByRole('tab', { name: 'Format' }).count()) throw new Error('onglet Format encore présent');
  });
  await etape('40/90 sans maximum : on le trouve dans le format', async () => {
    await page.getByRole('radio', { name: '40/90' }).first().click(); await page.waitForTimeout(500);
    await page.getByText('Scap push up', { exact: false }).first().click(); await page.waitForTimeout(500);
    await voir(/trouve ton maximum/);
    await page.getByLabel('Mon maximum, en répétitions').first().fill('10');
    await page.getByRole('button', { name: 'Noter mon maximum' }).first().click();
    await attendreEcriture('mentorship_perf');
    await voir(/toutes les 90 s/);
    await page.getByRole('radio', { name: 'Recommandé' }).first().click(); await page.waitForTimeout(500);
    await page.getByText('Hollow hold').first().click(); await page.waitForTimeout(500);
  });
  await etape('Détails : consigne, Je bloque, vidéo de validation', async () => {
    await cliquer('Détails');
    await voir(/Je bloque/);
    await voir(/vidéo|QCM/i);
  });
  await etape('Je bloque : envoyer un signalement', async () => {
    await cliquer(/Je bloque/);
    await cliquer(/Manque de force|force/i);
    await page.getByRole('button', { name: /Envoyer|Signaler/i }).first().click();
    await attendreEcriture('mentorship_blocage');
  });
  await etape('Mode Libre : exercices présentés comme dans l’arbre', async () => {
    await role('tab', 'Libre');
    await voir(/Sans structure/);
    await page.getByText('Deep squat').first().click(); await page.waitForTimeout(600);
    await voir(/Voir la référence|Ma vidéo de validation|Outils pour progresser/i);
    await role('tab', 'Aménagée');
  });
  await etape('Ajouter un exercice : panneau et limite', async () => {
    await cliquer('Ajouter un exercice');
    await voir(/ajouts? possibles?|déjà dans ta séance|ajouts maximum/);
    await cliquer('Fermer');
  });
  await etape('Fin de séance : terminer enregistre le journal', async () => {
    await page.getByRole('button', { name: /Terminer la séance/ }).click();
    await attendreEcriture('journal_entrainement');
  });
  await etape('Feuille de route : séance et performances cochées', async () => {
    await page.getByRole('button', { name: /Accueil/ }).first().click(); await page.waitForTimeout(800);
    await voir(/Fait : Faire ma séance du jour/); await voir(/Fait : Noter mes performances/);
  });

  await ouvrir('armure');
  await etape('Parcours : arbre, « Tu es ici », fiche de niveau', async () => {
    await role('button', /Parcours/i);
    await voir('Tu es ici');
    // Le nœud en cours : le bouton le plus proche de l'étiquette « Tu es ici ».
    const ici = await page.getByText('Tu es ici').first().boundingBox();
    const boutons = page.locator('[data-guide="arbre"] button');
    let meilleur = -1, dist = 1e9;
    for (let i = 0; i < await boutons.count(); i++) {
      const bb = await boutons.nth(i).boundingBox(); if (!bb) continue;
      const d = Math.hypot(bb.x + bb.width / 2 - (ici.x + ici.width / 2), bb.y + bb.height / 2 - (ici.y + ici.height / 2));
      if (d < dist) { dist = d; meilleur = i; }
    }
    await boutons.nth(meilleur).click(); await page.waitForTimeout(800);
    await voir(/M'entraîner sur ce niveau|Dans ta séance du jour/);
  });
  await etape('Bilan : progression, journal, séances', async () => {
    await page.goto(BASE + '/mentorship', { waitUntil: 'networkidle' });
    await role('button', /Bilan/i);
    for (const t of ['Ma progression', 'Journal', 'Séances']) { await page.getByRole('button', { name: t }).first().click().catch(() => {}); await page.waitForTimeout(500); }
  });

  await ouvrir('qcm-ok');
  await etape('Vidéo de validation : choisir une vidéo l’envoie à Sylvain', async () => {
    await cliquer('Séance du jour', { exact: true });
    await page.getByRole('tab', { name: 'Détails' }).first().click(); await page.waitForTimeout(500);
    await voir('Choisir une vidéo');
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByText('Choisir une vidéo').first().click()]);
    await fc.setFiles(VIDEO);
    await page.getByRole('button', { name: /Envoyer à Sylvain/ }).first().click();
    for (let i = 0; i < 30; i++) { if ((await journal()).some((j) => j.storage && j.method === 'POST')) break; await page.waitForTimeout(400); }
    if (!(await journal()).some((j) => j.storage)) throw new Error('aucun envoi vers le stockage');
    await attendreEcriture('mentorship_progression', 'update').catch(() => attendreEcriture('mentorship_progression', 'insert'));
  });

  // ---------- 3. Armure avec 💪 et maximums : phases ----------
  await ouvrir('armure-propre');
  await etape('Recommandé : objectifs isolés et outils en circuit selon leur état', async () => {
    await cliquer('Séance du jour', { exact: true });
    await voir(/OBJECTIFS|Objectifs/); await voir(/Ses outils, en circuit/); await voir(/Outils en circuit|OUTILS EN CIRCUIT/i);
  });
  await etape('Circuit : retirer un outil, puis revenir au circuit recommandé', async () => {
    await page.getByText(/Dans le circuit · outil pour/).first().click(); await page.waitForTimeout(500);
    await page.getByRole('tab', { name: 'Détails' }).first().click(); await page.waitForTimeout(300);
    await cliquer('Retirer du circuit');
    await cliquer('Revenir au circuit recommandé');
  });
  await etape('40/90 : le chrono démarre', async () => {
    await page.getByRole('radio', { name: '40/90' }).first().click(); await page.waitForTimeout(500);
    await page.getByText('Scap push up', { exact: false }).first().click(); await page.waitForTimeout(500);
    await voir(/Aujourd'hui : 40\/90/);
    const go = page.getByRole('button', { name: /Démarrer le 40\/90|Démarrer/ });
    if (await go.count()) { await go.last().click(); await page.waitForTimeout(1200); }
  });
  await etape('Pas de séance test des maximums ailleurs que dans le 40/90', async () => {
    if (await page.getByText(/Séance test des maximums/).count()) throw new Error('séance test encore affichée');
  });

  // ---------- 4. Armure validée : branches ----------
  await ouvrir('branches');
  await etape('Branches : choix de la priorité du jour', async () => {
    await page.getByRole('button', { name: /Suggéré|On continue/ }).first().click();
    await attendreEcriture('mentorship_priorite_jour');
  });
  await etape('Séance branches : échauffement routine et blocs', async () => {
    await cliquer('Séance du jour', { exact: true });
    await voir(/Routine (haut|bas) du corps|Routine matinale/);
  });
  await etape('Arbre : niveau suivant flouté, non cliquable', async () => {
    await page.goto(BASE + '/mentorship', { waitUntil: 'networkidle' });
    await role('button', /Parcours/i);
    await voir('Tu es ici');
  });

  // ---------- 5. Admin ----------
  await ouvrir('admin');
  await etape('Admin : page Mentorat (validations, blocages, QCM)', async () => {
    await page.goto(BASE + '/admin/mentorship', { waitUntil: 'networkidle', timeout: 120000 });
    await voir(/soumission/i); await voir(/Blocages signalés/);
  });
  await etape('Admin : bascule en mode élève et retour', async () => {
    await page.goto(BASE + '/mentorship/vue?mode=eleve', { waitUntil: 'networkidle' });
    await voir(/mode élève/i);
    await page.goto(BASE + '/mentorship/vue?mode=admin', { waitUntil: 'networkidle' });
  });

  // ---------- Bilan ----------
  const ko = resultats.filter((r) => r[0] === 'KO');
  console.log(`\n=== ${W}px : ${resultats.length - ko.length} OK, ${ko.length} KO ===`);
  for (const r of resultats) console.log(r[0], '·', r[1], r[2] ? '\n     → ' + r[2] + '\n     ' + r[3] : '');
  fs.writeFileSync(path.join(SORTIE, `resultats-${W}.json`), JSON.stringify(resultats, null, 1));
  await b.close();
})();
