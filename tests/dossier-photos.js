// Le choix d'une image s'ouvre dans le dossier de la précédente, ou dans « Images » si ce dossier a disparu.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const provisoire = (nom) => fs.mkdtempSync(path.join(os.tmpdir(), nom));
const donnees = provisoire('etoiles-dossier-');
const lancer = async () => {
  const app = await _electron.launch({
    executablePath: path.resolve(process.argv[2]),
    args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(process.argv[3] ? [path.resolve(process.argv[3])] : []), `--user-data-dir=${donnees}`],
  });
  const regie = await app.firstWindow();
  await regie.waitForSelector('.une', { state: 'attached' });
  // Dossier proposé par la fenêtre ; « fichier » est l'image choisie, ou null pour une annulation.
  const choisir = async (fichier) => {
    await app.evaluate(({ dialog }, f) => {
      dialog.showOpenDialog = async (_fenetre, options) => { global.propose = options.defaultPath; return { canceled: !f, filePaths: f ? [f] : [] }; };
    }, fichier);
    await regie.evaluate(() => pont.choisirImage());
    return app.evaluate(() => global.propose);
  };
  return { app, regie, choisir };
};

(async () => {
  const [un, deux] = [provisoire('photos-un-'), provisoire('photos-deux-')].map((d) => {
    fs.copyFileSync(path.join(__dirname, 'photo.png'), path.join(d, 'photo.png'));
    return path.join(d, 'photo.png');
  });
  let { app, regie, choisir } = await lancer();
  const images = await app.evaluate(({ app: a }) => a.getPath('pictures'));
  assert.equal(await choisir(un), images, 'première fois : Images');
  assert.equal(await choisir(deux), path.dirname(un));
  assert.equal(await choisir(null), path.dirname(deux));
  assert.equal(await choisir(null), path.dirname(deux), "une annulation ne change rien");
  // Le choix de l'écran et le dossier partagent le même fichier de réglages.
  await regie.evaluate(() => pont.choisirEcran('fenetre'));
  await regie.waitForTimeout(300);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(donnees, 'reglages.json'), 'utf8')), { ecran: 'fenetre', dossierPhotos: path.dirname(deux) });
  await app.evaluate(({ app: a }) => a.exit());

  ({ app, regie, choisir } = await lancer());
  assert.equal(await choisir(null), path.dirname(deux), 'gardé après un redémarrage');
  fs.rmSync(path.dirname(deux), { recursive: true });
  assert.equal(await choisir(un), images, 'dossier disparu : Images');
  assert.equal(await choisir(null), path.dirname(un));
  await app.evaluate(({ app: a }) => a.exit());
  console.log('Dossier des photos contrôlé.');
})().catch((e) => { console.error(e); process.exit(1); });
