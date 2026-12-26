// Choix de l'écran de projection, avec trois écrans simulés : node tests/ecrans.js <exécutable>
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-ecrans-'))}`];

async function lancer() {
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args });
  const regie = await app.firstWindow();
  await regie.waitForSelector('.une', { state: 'attached' });
  await app.evaluate(({ screen }) => {
    const ecran = (id, label, x, width, height) => ({ id, label, bounds: { x, y: 0, width, height }, size: { width, height } });
    globalThis.liste = [ecran(1, 'Portable', 0, 1280, 800), ecran(2, 'Projecteur', 1280, 800, 600), ecran(3, 'Retour', -800, 800, 600)];
    screen.getAllDisplays = () => globalThis.liste;
    screen.getDisplayMatching = () => globalThis.liste[0];
  });
  await regie.evaluate(() => pont.demanderEcrans());
  await regie.waitForFunction(() => document.querySelectorAll('#ecran option').length === 4);
  await regie.locator('[data-onglet="projection"]').click();
  return { app, regie };
}
const choisi = (regie) => regie.evaluate(() => document.querySelector('#ecran').selectedOptions[0].textContent);
const dit = (regie, texte) => regie.waitForFunction((t) => document.querySelector('#etat').textContent.includes(t), texte);

(async () => {
  let { app, regie } = await lancer();
  assert.equal(await choisi(regie), '2. Projecteur, 800 × 600 (à droite)');
  await app.evaluate(({ BrowserWindow }) => {
    globalThis.places = [];
    const d = BrowserWindow.prototype.setBounds;
    BrowserWindow.prototype.setBounds = function noter(b) { globalThis.places.push(b.x); return d.call(this, b); };
  });
  await regie.click('#ouvrir');
  await dit(regie, "sur l'écran 2");
  await regie.waitForTimeout(1500);
  await regie.selectOption('#ecran', '3');
  await dit(regie, "sur l'écran 3");
  await regie.waitForTimeout(1500);
  assert.deepEqual(await app.evaluate(() => globalThis.places), [1280, -800], "l'écran public suit le choix");
  await regie.selectOption('#ecran', '1');
  await dit(regie, 'Échap');
  await regie.selectOption('#ecran', 'fenetre');
  await dit(regie, 'dans une fenêtre');
  await regie.selectOption('#ecran', '3');
  await regie.click('#ouvrir');
  await dit(regie, 'non affiché');
  await regie.click('#reperer');
  await regie.waitForTimeout(1000);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((f) => f.getTitle() !== 'Étoiles du match').length), 3, 'un repère par écran');
  await regie.waitForTimeout(3000);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, 'les repères disparaissent');
  await app.close();

  ({ app, regie } = await lancer());
  assert.equal(await choisi(regie), '3. Retour, 800 × 600 (à gauche)', 'le choix est retenu');
  await app.evaluate(() => { globalThis.liste.pop(); });
  await regie.evaluate(() => pont.demanderEcrans());
  await dit(regie, "n'est plus branché");
  await app.close();
  console.log("Choix de l'écran contrôlé.");
})().catch((e) => { console.error(e); process.exit(1); });
