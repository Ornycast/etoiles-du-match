// Fichier de configuration : premier lancement, enregistrement, conflit, Drive absent, panne, versions, fermeture.
// node tests/fichier.js <exécutable>
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const travail = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-fichier-'));
const drive = path.join(travail, 'Drive');
fs.mkdirSync(drive);
fs.mkdirSync('captures', { recursive: true });
const profil = path.join(travail, 'profil');
const erreurs = [];

async function lancer(dossier = profil) {
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${dossier}`] });
  const regie = await app.firstWindow();
  regie.on('pageerror', (e) => erreurs.push(String(e)));
  await regie.waitForLoadState();
  return { app, regie };
}
const choisir = (app, fichier) => app.evaluate(({ dialog }, f) => {
  dialog.showOpenDialog = async () => ({ canceled: !f, filePaths: [f] });
  dialog.showSaveDialog = async () => ({ canceled: !f, filePath: f });
}, fichier);
const repondre = (regie, cle) => regie.click(`#question [data-reponse=${cle}]`);
const etat = (regie, texte) => regie.waitForFunction((t) => document.querySelector('#fichier-etat').textContent === t, texte);
const lirePartout = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).contenu;
const titrer = async (regie, titre) => { await regie.evaluate((t) => { match.titre = t; dessinerMatch(); modifie(); }, titre); await etat(regie, 'Modifications non enregistrées'); };
const titre = (regie) => regie.evaluate(() => match.titre);
const croix = (app) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((f) => f.webContents.getURL().endsWith('regie.html')).close());
async function quitterPar(app, regie, cle) {
  const fin = app.waitForEvent('close');
  await croix(app);
  if (cle) await repondre(regie, cle);
  await fin;
}

// Arrêt brutal, avec tous les processus : sous Windows, tuer le premier laisse les autres en vie.
async function planter(app) {
  const processus = app.process();
  const fin = new Promise((resoudre) => { processus.once('exit', resoudre); });
  if (process.platform === 'win32') execFileSync('taskkill', ['/F', '/T', '/PID', String(processus.pid)]);
  else processus.kill('SIGKILL');
  await fin;
}

(async () => {
  // Premier lancement : créer un fichier. Annuler la fenêtre de Windows ramène au choix.
  let { app, regie } = await lancer();
  await regie.waitForSelector('#question[open]');
  await regie.screenshot({ path: path.join('captures', 'premier-lancement.png') });
  await regie.keyboard.press('Escape');
  await choisir(app, null);
  await repondre(regie, 'creer');
  await regie.waitForSelector('#question[open]');
  const un = path.join(drive, 'Finale.etoiles');
  await choisir(app, un);
  await repondre(regie, 'creer');
  await etat(regie, 'Enregistré');
  assert.ok(fs.existsSync(un));

  // Rien n'est écrit dans le fichier sans le demander.
  await titrer(regie, 'Premier titre');
  await regie.waitForTimeout(700);
  assert.notEqual(lirePartout(un).titre, 'Premier titre', "le fichier n'est pas modifié tout seul");
  await regie.screenshot({ path: path.join('captures', 'non-enregistre.png') });
  await regie.keyboard.press('Control+s');
  await etat(regie, 'Enregistré');
  assert.equal(lirePartout(un).titre, 'Premier titre');
  // Désigner quelqu'un pendant la remise n'est pas une modification du fichier.
  await regie.evaluate(() => { match.equipes[0].joueurs[0].nom = 'Marie'; modifie(); });
  await regie.click('#enregistrer-fichier');
  await etat(regie, 'Enregistré');
  await regie.evaluate(() => attribuer(1, { joueur: match.equipes[0].joueurs[0].id }));
  await regie.waitForTimeout(600);
  await etat(regie, 'Enregistré');

  // Fermeture : une seule fenêtre pour les deux avertissements.
  const ouverture = app.waitForEvent('window');
  await regie.click('#ouvrir');
  await ouverture;
  await regie.waitForFunction(() => etatEcrans.ouvert);
  await croix(app);
  await regie.waitForSelector('#question[open]');
  assert.match(await regie.locator('#question').textContent(), /écran public est encore affiché/);
  await repondre(regie, 'annuler');
  await titrer(regie, 'Deuxième titre');
  await croix(app);
  await regie.waitForSelector('#question[open]');
  assert.match(await regie.locator('#question').textContent(), /écran public.*Finale\.etoiles/);
  await regie.screenshot({ path: path.join('captures', 'quitter.png') });
  await regie.keyboard.press('Escape');
  await regie.waitForSelector('#question', { state: 'hidden' });
  await quitterPar(app, regie, 'enregistrer');
  assert.equal(lirePartout(un).titre, 'Deuxième titre');

  // Quitter sans enregistrer : le fichier fait foi au lancement suivant, le travail laissé reste dans les versions.
  ({ app, regie } = await lancer());
  await etat(regie, 'Enregistré');
  assert.equal(await titre(regie), 'Deuxième titre');
  await titrer(regie, 'Titre abandonné');
  await quitterPar(app, regie, 'sans');
  ({ app, regie } = await lancer());
  await etat(regie, 'Enregistré');
  assert.equal(await titre(regie), 'Deuxième titre');
  await regie.click('#reglages-logiciel');
  await regie.click('#bloc-versions summary');
  await regie.screenshot({ path: path.join('captures', 'versions.png') });
  await regie.locator('#versions button', { hasText: 'Titre abandonné' }).first().click();
  await etat(regie, 'Modifications non enregistrées');
  assert.equal(await titre(regie), 'Titre abandonné', 'une version précédente se reprend');
  await regie.click('#annuler');
  await etat(regie, 'Enregistré');

  // Panne : le travail non enregistré est proposé.
  await titrer(regie, 'Avant la panne');
  await regie.waitForTimeout(700);
  await planter(app);
  ({ app, regie } = await lancer());
  await regie.waitForSelector('#question[open]');
  assert.match(await regie.locator('#question').textContent(), /Récupérer/);
  await repondre(regie, 'recuperer');
  await etat(regie, 'Modifications non enregistrées');
  assert.equal(await titre(regie), 'Avant la panne');

  // Conflit : le fichier a changé ailleurs entre-temps.
  const autre = JSON.parse(fs.readFileSync(un, 'utf8'));
  autre.contenu.titre = 'Écrit ailleurs';
  fs.writeFileSync(un, JSON.stringify(autre));
  await regie.click('#enregistrer-fichier');
  await regie.waitForSelector('#question[open]');
  await regie.screenshot({ path: path.join('captures', 'conflit.png') });
  await repondre(regie, 'annuler');
  assert.equal(lirePartout(un).titre, 'Écrit ailleurs', "rien n'est écrasé sans accord");
  await regie.click('#enregistrer-fichier');
  await repondre(regie, 'remplacer');
  await etat(regie, 'Enregistré');
  assert.equal(lirePartout(un).titre, 'Avant la panne');
  assert.ok((await regie.evaluate(() => pont.fichier.versions())).some((v) => v.sorte === 'remplacee' && v.titre === 'Écrit ailleurs'), "l'autre version est gardée");

  // Un deuxième fichier, puis retour au premier par les fichiers récents.
  const deux = path.join(drive, 'Demi-finale.etoiles');
  await choisir(app, deux);
  await regie.click('#reglages-logiciel');
  await regie.click('#nouveau-fichier');
  await regie.waitForFunction(() => document.querySelector('#fichier-nom').textContent === 'Demi-finale.etoiles');
  assert.ok(await regie.evaluate(() => Object.values(match.bibliotheque).some((e) => e.joueurs.some((j) => j.nom === 'Marie'))), 'les équipes gardées suivent');
  await quitterPar(app, regie);

  // Drive absent : la copie locale s'ouvre ; un enregistrement impossible ne perd rien.
  const cache = path.join(travail, 'Drive-debranche');
  fs.renameSync(drive, cache);
  ({ app, regie } = await lancer());
  await etat(regie, 'Fichier inaccessible, copie locale');
  await regie.click('#reglages-logiciel');
  await regie.locator('#fichiers-recents button', { hasText: 'Finale.etoiles' }).first().click();
  await regie.waitForFunction(() => match.titre === 'Avant la panne');
  await titrer(regie, 'Dans la salle');
  await regie.click('#enregistrer-fichier');
  await regie.waitForFunction(() => document.querySelector('#message span').textContent.includes('inaccessible'));
  await etat(regie, 'Modifications non enregistrées');
  fs.renameSync(cache, drive);
  await regie.click('#enregistrer-fichier');
  await etat(regie, 'Enregistré');
  assert.equal(lirePartout(un).titre, 'Dans la salle');
  await quitterPar(app, regie);

  // Logiciel déjà utilisé avant cette version : le travail est conservé.
  const ancien = path.join(travail, 'ancien');
  fs.mkdirSync(ancien);
  fs.writeFileSync(path.join(ancien, 'match.json'), JSON.stringify({ ...lirePartout(un), titre: 'Travail ancien' }));
  ({ app, regie } = await lancer(ancien));
  await regie.waitForSelector('#question[open]');
  assert.match(await regie.locator('#question').textContent(), /travail actuel est conservé/);
  assert.equal(await titre(regie), 'Travail ancien');
  const trois = path.join(drive, 'Ancien.etoiles');
  await choisir(app, trois);
  await repondre(regie, 'creer');
  await etat(regie, 'Enregistré');
  assert.equal(lirePartout(trois).titre, 'Travail ancien');
  await regie.setViewportSize?.({ width: 1000, height: 640 });
  await regie.screenshot({ path: path.join('captures', 'etroit-fichier.png') });
  await quitterPar(app, regie);
  assert.deepEqual(erreurs, []);
  console.log('Fichier de configuration contrôlé.');
})().catch((e) => { console.error(e, erreurs); process.exit(1); });
