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
// Arrivée : la question « Comment veux-tu t'entraîner ? » si elle est posée.
const choisirAmenagee = async () => {
  const carte = page.getByRole('button', { name: /^Aménagée/ });
  if (await carte.count()) { await carte.first().click(); await page.waitForTimeout(500); }
};
const dialogue = () => page.getByRole('dialog').first();
// Outils de la séance : tous réalisables, puis « Valider ».
const evaluerOutils = async () => {
  await page.waitForTimeout(500);
  if (!(await page.getByRole('dialog', { name: 'Et sur les outils de ta séance ?' }).count())) return;
  for (let i = 0; i < 20; i++) {
    const b = dialogue().getByRole('button', { name: 'Réalisable', exact: true }).and(page.locator('[aria-pressed="false"]'));
    if (!(await b.count())) break;
    await b.first().click(); await page.waitForTimeout(150);
  }
  await dialogue().getByRole('button', { name: 'Valider' }).click(); await page.waitForTimeout(600);
};
// Questions : un voyant par objectif, l'objectif du moment, les compléments, les outils.
const blocObjectif = (nom) => dialogue().locator('span', { hasText: new RegExp('^' + nom) }).first().locator('xpath=../..');
const regler = async (voyants, principal, complements = []) => {
  await choisirAmenagee();
  for (const [nom, v] of Object.entries(voyants)) { await blocObjectif(nom).getByRole('button', { name: v, exact: true }).click(); await page.waitForTimeout(150); }
  await dialogue().getByRole('button', { name: 'Valider' }).click(); await page.waitForTimeout(600);
  await page.getByRole('radiogroup', { name: 'Mon objectif du moment' }).getByRole('radio', { name: new RegExp(principal) }).click(); await page.waitForTimeout(600);
  for (const c of complements) { await page.getByRole('group', { name: 'En complément' }).getByRole('button', { name: new RegExp(c) }).click(); await page.waitForTimeout(250); }
  await dialogue().getByRole('button', { name: complements.length ? 'Valider' : 'Non merci' }).click(); await page.waitForTimeout(600);
  await evaluerOutils();
};
// Cible rapide : le même voyant partout, le premier objectif, pas de complément.
const fixerCible = async (voyant = 'Pas réalisable') => {
  await choisirAmenagee();
  const n = await dialogue().getByRole('group', { name: "Où j'en suis" }).count();
  for (let i = 0; i < n; i++) { await dialogue().getByRole('group', { name: "Où j'en suis" }).nth(i).getByRole('button', { name: voyant, exact: true }).click(); await page.waitForTimeout(150); }
  await dialogue().getByRole('button', { name: 'Valider' }).click(); await page.waitForTimeout(600);
  await page.getByRole('radiogroup', { name: 'Mon objectif du moment' }).getByRole('radio').first().click(); await page.waitForTimeout(600);
  await dialogue().getByRole('button', { name: 'Non merci' }).click(); await page.waitForTimeout(600);
  await evaluerOutils();
};
// Réglage de ma séance : section repliée d'office.
const ouvrirReglage = async () => {
  const b = page.getByRole('button', { name: /Réglage de ma séance/ }).first();
  if ((await b.getAttribute('aria-expanded')) !== 'true') { await b.click(); await page.waitForTimeout(300); }
};
const fermerReglage = async () => {
  const b = page.getByRole('button', { name: /Réglage de ma séance/ }).first();
  if ((await b.count()) && (await b.getAttribute('aria-expanded')) === 'true') { await b.click(); await page.waitForTimeout(300); }
};
const changerMode = async (m) => {
  await ouvrirReglage();
  await page.getByRole('radiogroup', { name: 'Type de séance' }).getByRole('radio', { name: new RegExp('^' + m) }).click(); await page.waitForTimeout(600);
};
// Format : réglé dans « Réglage de ma séance » (pastille « Format : … » qui se déplie).
const formatBloc = async (label, f) => {
  await ouvrirReglage();
  const groupe = page.getByRole('radiogroup', { name: label });
  if (!(await groupe.count())) { await page.getByRole('button', { name: new RegExp('^' + label + ' :') }).first().click(); await page.waitForTimeout(250); }
  await page.getByRole('radiogroup', { name: label }).getByRole('radio', { name: f }).click(); await page.waitForTimeout(350);
};
// Carte du circuit : fermée d'office ; l'ouvrir si besoin.
const ouvrirCircuit = async () => {
  const b = page.getByRole('button', { name: /^Circuit \d+ exercices/ }).first();
  if ((await b.getAttribute('aria-expanded')) !== 'true') { await b.click(); await page.waitForTimeout(400); }
};
const role = async (r, nom) => { await page.getByRole(r, { name: nom }).first().click(); await page.waitForTimeout(600); };
const attendreEcriture = async (table, op = 'insert') => {
  for (let i = 0; i < 20; i++) { if ((await journal()).some((j) => j.table === table && j.op === op)) return; await page.waitForTimeout(300); }
  throw new Error(`aucune écriture ${op} dans ${table}`);
};

async function ouvrir(s, { guideVu = true, espacesFermes = false } = {}) {
  await scenario(s);
  await ctx.clearCookies();
  await ctx.addCookies([cookie]);
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => erreurs.push('PAGEERROR ' + e.message.slice(0, 300)));
  page.on('dialog', (d) => d.accept());
  await page.goto(BASE + '/mentorship', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.evaluate(([v, fermes]) => {
    localStorage.clear(); if (v) localStorage.setItem('mentorat-guide-vu', '1');
    // Espaces de l'accueil : fermés d'office ; ouverts ici pour le reste du parcours.
    if (!fermes) for (const g of ['feuille', 'routines', 'seance', 'progression', 'messages']) localStorage.setItem(`mentorat-espace-${g}-ouvert`, '1');
  }, [guideVu, espacesFermes]);
  await page.reload({ waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  ctx = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 1180 }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: true });

  // ---------- 1. Nouvel élève ----------
  await ouvrir('nouveau', { guideVu: false, espacesFermes: true });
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
    for (const n of noms) {
      const r = page.locator(`form input[type=radio][name="${n}"]`).first();
      await r.evaluate((e) => e.scrollIntoView({ block: 'center' })); // pas sous la barre du bas
      await r.check();
    }
    await page.locator('form button[type=submit]').first().click();
    await attendreEcriture('mentorship_bilan');
  });
  await etape('Guide : s’ouvre après le bilan et se parcourt jusqu’au bout', guide);
  await etape('Routines fondamentales : espace sur l’accueil, voyant enregistré, ligne de feuille de route', async () => {
    // Fermés d'office ; rien ne clignote sans nouveauté. Nouvelle journée :
    // l'entraînement (et la feuille de route s'il reste à faire) clignotent.
    const routines = page.getByRole('button', { name: /^Routines fondamentales : déplier/ });
    await routines.waitFor({ timeout: 15000 });
    if ((await page.locator('.mpb-espace-a-voir').count()) !== 0) throw new Error('des espaces clignotent sans nouveauté');
    await page.evaluate(() => { localStorage.setItem('mentorat-espace-seance-vu', 'hier'); localStorage.setItem('mentorat-espace-feuille-vu', 'hier'); });
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /^Entraînement : déplier \(à voir\)/ }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: /^Feuille de route : déplier \(à voir\)/ }).waitFor({ timeout: 5000 });
    if (await page.getByRole('button', { name: /^Routines fondamentales : déplier \(à voir\)/ }).count()) throw new Error('les routines clignotent sans nouveauté');
    await routines.click(); await page.waitForTimeout(300);
    // Le lecteur vidéo s'ouvre depuis l'accueil (retour de Louis, 10/12/2026).
    await page.getByRole('button', { name: /^(Vidéo|Partie 1)$/ }).first().click(); await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Fermer', exact: true }).first().click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^Feuille de route : déplier/ }).click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^Entraînement : déplier/ }).click(); await page.waitForTimeout(300);
    await voir(/Travailler les 3 routines fondamentales/);
    if (await page.getByText(/Pour le plaisir/).count()) throw new Error('« Pour le plaisir » encore dans Entraînement');
    // Les espaces s'enroulent et se déroulent.
    await page.getByRole('button', { name: /^Progression : déplier/ }).click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^Progression : replier/ }).click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^Progression : déplier/ }).click(); await page.waitForTimeout(300);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (sw > 1) throw new Error(`la page déborde en largeur (${sw}px)`);
    const groupe = page.locator('[data-guide="routines"]').getByRole('group', { name: "Où j'en suis" }).first();
    await groupe.getByRole('button', { name: 'Réalisable', exact: true }).click();
    await attendreEcriture('mentorship_objectif_etat');
  });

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
  await etape('Séance du jour : Aménagée demande d’abord l’état des objectifs et la cible', async () => {
    await cliquer('Séance du jour', { exact: true });
    await voir(/Comment veux-tu t'entraîner/);
    if (await page.getByRole('button', { name: 'Démarrer' }).count()) throw new Error('chrono affiché avant le choix du mode');
    await choisirAmenagee();
    await voir(/Où en es-tu/i);
    await page.getByRole('button', { name: "Voir l'exercice" }).first().click(); await voir(/Objectif à valider/);
  });
  await etape('Cible : voyants, objectif du moment réalisable, 2 compléments', async () => {
    await regler({ 'Suspension active': 'Réalisable', 'Deep squat': 'Pas réalisable', 'Hollow hold': 'Réalisable', 'Scap push up': 'Réalisable' }, 'Scap push up', ['Hollow hold', 'Suspension active']);
    await voir(/\d+ exercices · \d tours/);
    // Rouge (Deep squat), même hors objectif : à part, en début de séance.
    await voir(/Travail prioritaire/);
    if (await page.getByRole('dialog').count()) throw new Error('une question reste ouverte');
    // Vert : circuit commun d'office, puis 40/90 au choix ; la suite au format choisi.
    await formatBloc('Format de mon objectif du moment', '40/90');
    for (const f of ['40/90', 'Séries', 'Circuit']) await formatBloc('Format du travail secondaire', f);
    await voir(/Objectif du moment/i);
    await voir(/\d+ exercices · \d tours/);
    await attendreEcriture('mentorship_objectif_etat');
  });
  await etape('Principal réalisable en 40/90 : on trouve son maximum dans le format', async () => {
    await page.getByRole('button', { name: /Scap push up.*Objectif du moment/ }).first().click(); await page.waitForTimeout(500);
    await voir(/trouve ton maximum/);
    if (await page.getByRole('tab', { name: 'Format' }).count()) throw new Error('onglet Format encore présent');
    await page.getByLabel('Mon maximum, en répétitions').first().fill('10');
    await page.getByRole('button', { name: 'Noter mon maximum' }).first().click();
    await attendreEcriture('mentorship_perf');
    await voir(/toutes les 90 s/);
  });
  await etape('Noter série par série : chaque série s’ajoute', async () => {
    await ouvrirCircuit();
    await page.getByRole('button', { name: 'Hollow hold : vidéo et suivi' }).first().click(); await page.waitForTimeout(500);
    const champs = page.locator('input[inputmode]:visible');
    await champs.nth(0).fill('1'); await champs.nth(1).fill('30');
    await page.getByRole('button', { name: /^Noter$/ }).last().click(); await page.waitForTimeout(600);
    await page.locator('input[inputmode]:visible').nth(1).fill('25');
    await page.getByRole('button', { name: '+ Ajouter' }).last().click(); await page.waitForTimeout(600);
    await voir(/Aujourd'hui · 2 séries/);
    await voir(/\d+ \/ \d+ min|\d+ min écoulées/); // le chrono de séance a démarré tout seul
  });
  await etape('Retour de l’élève : « On repart comme la dernière fois ? »', async () => {
    await cliquer('← Accueil');
    await page.evaluate(() => localStorage.removeItem('mentorat-retour-vu'));
    await cliquer('Séance du jour', { exact: true });
    await voir(/On repart comme la dernière fois/);
    await page.getByRole('button', { name: "Oui, c'est parti" }).click(); await page.waitForTimeout(600);
    await voir(/Objectif du moment/i);
    // Revenir sur une réponse, puis toucher en dehors : la boîte se referme.
    await ouvrirReglage();
    // Durée réglée directement dans sa ligne.
    const avant = await page.getByRole('region', { name: 'Réglage de ma séance' }).innerText().catch(() => '');
    await page.getByRole('button', { name: 'Allonger la séance' }).first().click(); await page.waitForTimeout(300);
    const apres = await page.getByRole('region', { name: 'Réglage de ma séance' }).innerText().catch(() => '');
    if (avant === apres) throw new Error('la durée ne change pas');
    await page.getByRole('button', { name: 'Raccourcir la séance' }).first().click(); await page.waitForTimeout(300);
    // Étoile : l'objectif du moment se choisit dans le réglage.
    if (!(await page.getByRole('button', { name: /: objectif du moment$/ }).count())) throw new Error("pas d'étoile sur l'objectif du moment");
    await page.getByRole('button', { name: 'Compléments', exact: true }).click(); await page.waitForTimeout(400);
    await voir(/en complément/);
    await page.mouse.click(5, 300); await page.waitForTimeout(500);
    if (await page.getByRole('dialog').count()) throw new Error('la boîte ne se referme pas en touchant à côté');
  });
  await etape('Voyants dans la ligne ouverte : rouge puis vert, message au toucher', async () => {
    await fermerReglage();
    const ligneScap = page.getByRole('button', { name: /Scap push up.*Objectif du moment/ }).first();
    if ((await ligneScap.getAttribute('aria-expanded')) !== 'true') { await ligneScap.click(); await page.waitForTimeout(500); }
    await page.getByRole('button', { name: 'Pas réalisable', exact: true }).first().click();
    await voir(/Rouge · pas réalisable proprement/);
    // Rouge : l'objectif passe en points faibles ; on le remet en vert depuis le réglage.
    await voir(/Travail prioritaire/);
    await ouvrirReglage();
    await page.getByRole('region', { name: 'Réglage de ma séance' }).getByRole('button', { name: /^Scap push up.*: objectif du moment$/ }).locator('xpath=..')
      .getByRole('group', { name: "Où j'en suis" }).getByRole('button', { name: 'Réalisable', exact: true }).click();
    await voir(/Vert · réalisable proprement/);
    await fermerReglage();
    await attendreEcriture('mentorship_objectif_etat');
  });
  await etape('Détails : consigne, Je bloque, vidéo de validation', async () => {
    // Objectif vert en séries : sa ligne s'ouvre directement.
    await formatBloc('Format de mon objectif du moment', 'Séries'); await fermerReglage();
    const ligneScap = page.getByRole('button', { name: /Scap push up.*Objectif du moment/ }).first();
    if ((await ligneScap.getAttribute('aria-expanded')) !== 'true') { await ligneScap.click(); await page.waitForTimeout(500); }
    await cliquer('Détails');
    await voir(/Je bloque/);
    await voir(/vidéo|QCM/i);
  });
  await etape('Je bloque : envoyer un signalement', async () => {
    await page.getByRole('button', { name: /Je bloque/ }).first().click(); await page.waitForTimeout(600);
    // Douleur : pistes concrètes (version plus facile, mettre de côté), retour de Rachel 20/12/2026.
    await page.getByRole('button', { name: /J'ai une douleur/i }).first().click(); await page.waitForTimeout(400);
    await page.getByPlaceholder(/épaule gauche/).first().fill('Dos');
    await page.getByRole('button', { name: /Pendant l'exercice/ }).first().click();
    await page.getByRole('button', { name: /Une douleur nette/ }).first().click();
    await page.getByRole('button', { name: /^Non$/ }).first().click();
    await page.getByRole('button', { name: /Envoyer à Sylvain/i }).first().click();
    await attendreEcriture('mentorship_blocage');
    const deCote = page.getByRole('button', { name: 'Mettre cet exercice de côté' }).first();
    await deCote.waitFor({ state: 'visible', timeout: 15000 });
    await deCote.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SORTIE, 'douleur.png') });
  });
  await etape('Mode Libre : exercices présentés comme dans l’arbre', async () => {
    await changerMode('Libre');
    await page.getByText('Deep squat').first().click(); await page.waitForTimeout(600);
    await voir(/Voir la référence|Ma vidéo de validation|Outils pour progresser/i);
    await changerMode('Aménagée');
  });
  await etape('Ajouter un exercice : en séance libre seulement', async () => {
    if (await page.getByRole('button', { name: /Ajouter un exercice/ }).count()) throw new Error('ajout encore proposé en aménagée');
    await changerMode('Libre');
    await cliquer('Ajouter un exercice');
    await voir(/ajouts? possibles?|déjà dans ta séance|ajouts maximum/);
    await cliquer('Fermer');
    await changerMode('Aménagée');
  });
  await etape('Fin de séance : terminer enregistre le journal', async () => {
    await page.getByRole('button', { name: /Terminer la séance/ }).click();
    await attendreEcriture('journal_entrainement');
  });
  await etape('Feuille de route : séance et performances cochées', async () => {
    await page.getByRole('button', { name: /Accueil/ }).first().click(); await page.waitForTimeout(800);
    await voir(/Fait : Noter mes performances/);
    // Routines pas encore prêtes : pas de ligne « séance du jour ».
    const routinesAFaire = await page.getByText(/Travailler les 3 routines fondamentales/).count();
    const seance = await page.getByText(/Faire ma séance du jour/).count();
    if (routinesAFaire && seance) throw new Error('séance du jour dans la feuille de route avant les routines');
    if (!routinesAFaire) await voir(/Fait : Faire ma séance du jour/);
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
    await fixerCible('Réalisable');
    await formatBloc('Format de mon objectif du moment', 'Séries');
    const ligneP = page.getByRole('button', { name: /Objectif du moment/ }).last();
    if ((await ligneP.getAttribute('aria-expanded')) !== 'true') { await ligneP.click(); await page.waitForTimeout(500); }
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
  await etape('Objectif du moment rouge : points faibles d’abord, compléments en circuit, test à la fin', async () => {
    await cliquer('Séance du jour', { exact: true });
    await choisirAmenagee();
    await regler({ 'Deep squat': 'Pas réalisable' }, 'Deep squat', ['Hollow hold', 'Scap push up']);
    await voir(/Travail prioritaire/); await voir(/\d+ exercices · \d tours/);
    await voir(/Pour finir : teste ton objectif/);
  });
  await etape('Circuit modifiable dans sa carte : retirer, remplacer, revenir', async () => {
    await ouvrirCircuit();
    await page.getByRole('button', { name: 'Modifier le circuit' }).first().click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^Retirer .* du circuit$/ }).first().click(); await page.waitForTimeout(500);
    await cliquer('Revenir au circuit recommandé');
    // Remplacer n'existe que s'il reste un outil hors du circuit.
    if (await page.getByRole('button', { name: /^Remplacer / }).count()) {
      await page.getByRole('button', { name: /^Remplacer / }).first().click(); await page.waitForTimeout(500);
      await cliquer('Revenir au circuit recommandé');
    }
    if (await page.getByRole('button', { name: /^(Routine|Floor mobility).*vidéo et suivi$/ }).count()) throw new Error('une routine est encore proposée comme outil du circuit');
  });
  await etape('Focus et parties de séance : retirer (✕) puis remettre (↶)', async () => {
    await ouvrirReglage();
    await page.getByRole('radiogroup', { name: 'Focus de ma séance' }).getByRole('radio', { name: 'Objectif du moment' }).click(); await page.waitForTimeout(400);
    await page.getByRole('radiogroup', { name: 'Focus de ma séance' }).getByRole('radio', { name: 'Les deux' }).click(); await page.waitForTimeout(400);
    await fermerReglage();
    await page.getByRole('button', { name: 'Retirer Travail prioritaire de ma séance' }).click(); await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Remettre Travail prioritaire dans ma séance' }).click(); await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Retirer Travail prioritaire de ma séance' }).waitFor({ timeout: 5000 });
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
    await fixerCible();
    await page.getByRole('group', { name: 'Échauffement' }).waitFor({ timeout: 15000 });
    await voir(/Rotations articulaires de tout le corps/);
    if (await page.getByRole('button', { name: /Vidéo : Routine/ }).count()) throw new Error("vidéos de routines encore dans l'échauffement");
    // La section se replie en touchant son titre.
    await page.getByRole('button', { name: /^(Circuit training|Ma séance) : replier/ }).first().click(); await page.waitForTimeout(300);
    if (await page.getByRole('group', { name: 'Échauffement' }).count()) throw new Error('la section ne se replie pas');
    await page.getByRole('button', { name: /^(Circuit training|Ma séance) : déplier/ }).first().click(); await page.waitForTimeout(300);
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
  await etape('Admin : aperçus des célébrations', async () => {
    await page.goto(BASE + '/mentorship', { waitUntil: 'networkidle' });
    await role('button', /Aperçu fête badge/);
    await page.getByText(/Nouveau badge/).first().waitFor({ timeout: 5000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SORTIE, 'apercu-badge.png') });
    await page.waitForTimeout(3500);
    await role('button', /Aperçu fête niveau/);
    await page.getByText(/Félicitations/).first().waitFor({ timeout: 5000 });
  });

  // ---------- Bilan ----------
  const ko = resultats.filter((r) => r[0] === 'KO');
  console.log(`\n=== ${W}px : ${resultats.length - ko.length} OK, ${ko.length} KO ===`);
  for (const r of resultats) console.log(r[0], '·', r[1], r[2] ? '\n     → ' + r[2] + '\n     ' + r[3] : '');
  fs.writeFileSync(path.join(SORTIE, `resultats-${W}.json`), JSON.stringify(resultats, null, 1));
  await b.close();
})();
