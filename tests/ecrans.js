// Choix de l'écran de projection, avec trois écrans simulés : node tests/ecrans.js <exécutable>
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-ecrans-'))}`];

async function lancer(premiere) {
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args });
  const regie = await app.firstWindow();
  await regie.waitForSelector('.une', { state: 'attached' });
  if (premiere) await regie.click('[data-reponse=plus-tard]');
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
  let { app, regie } = await lancer(true);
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
  // Fermer l'écran public demande confirmation : bouton, touche Échap ou croix de la fenêtre.
  const question = regie.locator('#confirmer-fermeture');
  const ouvert = () => regie.evaluate(() => etatEcrans.ouvert);
  await regie.waitForTimeout(1500);
  await regie.click('#ouvrir');
  await question.waitFor();
  await regie.screenshot({ path: path.join('captures', 'confirmer-fermeture.png') });
  await regie.keyboard.press('Escape');
  await question.waitFor({ state: 'hidden' });
  assert.ok(await ouvert(), "l'écran public reste affiché");
  const parPublic = (action) => app.evaluate(({ BrowserWindow }, a) => {
    const f = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('public.html'));
    if (a === 'croix') f.close();
    else f.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  }, action);
  for (const action of ['croix', 'echap']) {
    await parPublic(action);
    await question.waitFor();
    await regie.click('#garder-public');
    assert.ok(await ouvert(), `${action} : l'écran public reste affiché`);
  }
  // Par-dessus la régie, la question passe devant l'écran public.
  await regie.selectOption('#ecran', '1');
  await dit(regie, 'Échap');
  await regie.waitForTimeout(1500);
  await app.evaluate(({ dialog }) => { globalThis.questions = []; dialog.showMessageBox = async (_f, q) => { globalThis.questions.push(q.message); return { response: 1 }; }; });
  await parPublic('echap');
  await regie.waitForTimeout(300);
  assert.deepEqual(await app.evaluate(() => globalThis.questions), ["Fermer l'écran public ?"]);
  assert.ok(await ouvert());
  await regie.selectOption('#ecran', '3');
  await dit(regie, "sur l'écran 3");
  await regie.click('#ouvrir');
  await regie.click('#fermer-public');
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

  // Un écran débranché pendant la projection.
  ({ app, regie } = await lancer());
  const brancher = (ids) => app.evaluate(({ screen }, voulus) => {
    globalThis.tous ??= globalThis.liste;
    globalThis.liste = globalThis.tous.filter((e) => voulus.includes(e.id));
    screen.emit('display-removed', {}, {});
  }, ids);
  const bandeau = regie.locator('#ecran-perdu');
  const publicEn = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((f) => f.webContents.getURL().endsWith('public.html')).map((f) => f.getContentBounds().width));
  await regie.selectOption('#ecran', '2');
  await regie.click('#ouvrir');
  await dit(regie, "sur l'écran 2");
  await regie.waitForTimeout(1200);
  await brancher([1, 2]);
  await dit(regie, "sur l'écran 2");
  assert.ok(await bandeau.isHidden(), "un écran qui ne sert pas peut partir sans alerte");
  await regie.waitForTimeout(1200);
  await brancher([1]);
  await dit(regie, 'dans une fenêtre');
  assert.match(await bandeau.innerText(), /L'écran 2 \(Projecteur\) n'est plus détecté : le public ne voit plus l.affichage.*Étendre/s);
  assert.ok(await regie.locator('#autre-ecran').isHidden());
  assert.ok(await regie.evaluate(() => verifications().some((v) => !v.bon && v.texte.includes("n'est plus détecté"))));
  await regie.waitForTimeout(1200);
  assert.deepEqual(await publicEn(), [400]);
  await regie.screenshot({ path: path.join('captures', 'ecran-debranche.png') });
  // Un autre écran n'est jamais pris d'office, seulement proposé.
  await brancher([1, 3]);
  await regie.locator('#autre-ecran').waitFor();
  await dit(regie, 'dans une fenêtre');
  assert.equal(await regie.locator('#autre-ecran').innerText(), "Projeter sur l'écran 2");
  await brancher([1, 2, 3]);
  await dit(regie, "sur l'écran 2");
  await bandeau.waitFor({ state: 'hidden' });
  assert.match(await regie.locator('#message').innerText(), /L'écran 2 est revenu/);
  // L'écran de la régie part : elle ne doit pas être recouverte par l'écran public.
  await regie.waitForTimeout(1200);
  await brancher([2]);
  await dit(regie, 'dans une fenêtre');
  assert.match(await bandeau.innerText(), /L'écran de la régie n'est plus détecté/);
  await brancher([1, 2]);
  await dit(regie, "sur l'écran 2");
  // Débranché, puis fermé : plus d'alerte, et rien ne se rouvre au retour.
  await regie.waitForTimeout(1200);
  await brancher([1]);
  await bandeau.waitFor();
  await regie.click('#ouvrir');
  await regie.click('#fermer-public');
  await bandeau.waitFor({ state: 'hidden' });
  await brancher([1, 2]);
  await regie.waitForTimeout(800);
  assert.deepEqual(await publicEn(), []);
  await app.close();
  console.log("Choix de l'écran contrôlé.");
})().catch((e) => { console.error(e); process.exit(1); });
