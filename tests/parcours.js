// Parcours complet sur le logiciel installé : node tests/parcours.js <exécutable>
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const executable = path.resolve(process.argv[2]);
const travail = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-'));
const captures = path.resolve('captures');
fs.mkdirSync(captures, { recursive: true });
const options = process.platform === 'linux' ? ['--no-sandbox'] : [];
const erreurs = [];

async function lancer(profil) {
  const app = await _electron.launch({ executablePath: executable, args: [...options, `--user-data-dir=${path.join(travail, profil)}`] });
  const regie = await app.firstWindow();
  surveiller(regie);
  await regie.waitForSelector('.une');
  return { app, regie };
}
function surveiller(page) {
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
}
const repondre = (app, reponse) => app.evaluate(({ dialog }, r) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [r] });
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: r });
}, reponse);

(async () => {
  let { app, regie } = await lancer('un');
  const equipes = [['Marie Tremblay', 'Karim Benali', 'Zoé Petit'], ['Camille Lefèvre', 'Noé Garnier', 'Inès Moreau']];
  for (const [n, noms] of equipes.entries()) {
    for (const [i, nom] of noms.entries()) await regie.locator('.equipe').nth(n).locator('.nom-joueur').nth(i).fill(nom);
  }
  await repondre(app, path.resolve(__dirname, 'logo.png'));
  await regie.locator('.equipe').nth(1).getByText("Ajouter le logo de l'équipe").click();
  await regie.waitForSelector('.equipe:nth-child(2) .rangee img');
  await repondre(app, path.resolve(__dirname, 'photo.png'));
  await regie.locator('.equipe').nth(1).locator('.vignette').first().click();
  await regie.waitForFunction(() => match.equipes[1].joueurs[0].detouree || match.equipes[1].joueurs[0].garderFond, null, { timeout: 90000 });
  assert.ok(await regie.evaluate(() => match.equipes[1].joueurs[0].detouree), 'le fond de la photo est retiré');
  await regie.locator('.une .lien').fill('forms.gle/exemple');

  const ouverture = app.waitForEvent('window');
  await regie.click('#ouvrir');
  const ecran = await ouverture;
  surveiller(ecran);
  await ecran.waitForSelector('.scene');
  const suivant = async (attendu, capture) => {
    await regie.click('#suivant');
    await ecran.waitForFunction((c) => actuelle.classList.contains(c), attendu);
    await regie.waitForTimeout(2200);
    await ecran.screenshot({ path: path.join(captures, `${capture}.png`) });
  };
  const ecrans = await regie.evaluate(() => [...document.querySelectorAll('#ecran option')].map((o) => o.textContent));
  assert.ok(ecrans.length >= 2 && ecrans.at(-1).includes('fenêtre'), 'chaque écran et la fenêtre sont proposés');
  await regie.click('#reperer');
  await suivant('ouverture', '1-ouverture');
  await suivant('formation', '2-equipe');
  await regie.locator('.une').nth(0).locator('.choix').nth(1).click();
  await ecran.waitForFunction(() => actuelle.classList.contains('designation'));
  await regie.click('#annuler-direct');
  await ecran.waitForFunction(() => actuelle.classList.contains('formation') && !actuelle.classList.contains('designation'));
  await regie.waitForTimeout(3600);
  assert.ok(await regie.locator('#suivant').isDisabled(), "rien ne passe tant que personne n'est désigné");
  const carte = (nom) => regie.frameLocator('#apercu').locator('.scene').last().locator('.carte', { hasText: nom });
  await carte('Inès').click();
  await ecran.waitForFunction(() => actuelle.querySelector('.carte.elue')?.textContent.includes('Inès'));
  await carte('Camille').click();
  await ecran.waitForFunction(() => actuelle.querySelector('.carte.elue')?.textContent.includes('Camille'));
  await carte('Camille').click();
  assert.ok(await regie.evaluate(() => match.etoiles[0].joueur), "un second clic ne retire pas l'étoile");
  await regie.waitForTimeout(1500);
  await regie.screenshot({ path: path.join(captures, 'regie-designation.png') });
  await suivant('revelation', '3-etoile');
  await suivant('formation', '4-autre-equipe');
  await regie.locator('.une').nth(1).locator('.choix').nth(0).click();
  await suivant('revelation', '5-etoile');
  await suivant('vote', '6-vote');
  await regie.locator('.presenter').nth(2).click();
  await regie.waitForSelector('#passer:not([hidden])');
  await regie.click('#passer');
  await ecran.waitForFunction(() => !actuelle.classList.contains('formation'));
  await regie.click('#vote');
  await ecran.waitForFunction(() => actuelle.classList.contains('vote'));
  await regie.click('#secours');
  await ecran.waitForFunction(() => actuelle.classList.contains('secours'));
  await regie.click('#secours');
  await ecran.waitForFunction(() => actuelle.classList.contains('vote'));
  await regie.screenshot({ path: path.join(captures, 'regie.png') });

  const fichier = path.join(travail, 'Match.etoiles');
  await repondre(app, fichier);
  await regie.click('#exporter');
  await regie.waitForFunction(() => document.querySelector('#message span').textContent.includes('sauvegardée'));
  await app.close();

  ({ app, regie } = await lancer('deux'));
  await repondre(app, fichier);
  await regie.click('#importer');
  await regie.waitForFunction(() => match.equipes[1].joueurs[0].nom === 'Camille Lefèvre');
  await regie.waitForFunction(() => [...document.querySelectorAll('.vignette img, .equipe .rangee img')].length === 2
    && [...document.querySelectorAll('.vignette img, .equipe .rangee img')].every((i) => i.naturalWidth > 0));
  await app.close();
  assert.deepEqual(erreurs, []);
  console.log('Parcours complet réussi.');
})().catch((e) => { console.error(e, erreurs); process.exit(1); });
