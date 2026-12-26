// Mise à jour proposée, refusée si le fichier est altéré, puis installée pour de vrai sous Windows.
// node tests/mise-a-jour.js <exécutable> [installateur]
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const executable = path.resolve(process.argv[2]);
const installateur = process.argv[3] && path.resolve(process.argv[3]);
const args = process.platform === 'linux' ? ['--no-sandbox'] : [];
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

(async () => {
  const contenu = installateur ? fs.readFileSync(installateur) : crypto.randomBytes(3e6);
  const serveur = http.createServer((_q, r) => r.end(contenu)).listen(0, '127.0.0.1');
  await new Promise((r) => { serveur.once('listening', r); });
  const adresse = `http://127.0.0.1:${serveur.address().port}/`;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-maj-'));
  const app = await _electron.launch({ executablePath: executable, args: [...args, `--user-data-dir=${profil}`] });
  const regie = await app.firstWindow();
  await regie.waitForSelector('.une', { state: 'attached' });
  await regie.click('[data-reponse=plus-tard]');

  // Une fausse réponse de GitHub, seule partie simulée.
  const publier = (version, empreinte) => app.evaluate(({ net }, p) => {
    globalThis.vraiFetch ??= net.fetch;
    if (p.simulerWindows) Object.defineProperty(process, 'platform', { value: 'win32' });
    net.fetch = async (url, o) => {
      if (!url.startsWith('https://api.github.com/')) return globalThis.vraiFetch.call(net, url, o);
      if (!p.version) throw new Error('hors connexion');
      return Response.json({ tag_name: `v${p.version}`, assets: [{ name: 'Etoiles-du-match-Installation.exe', digest: `sha256:${p.empreinte}`, size: p.taille, browser_download_url: p.adresse }] });
    };
  }, { version, empreinte, adresse, taille: contenu.length, simulerWindows: !installateur });
  const message = (texte) => regie.waitForFunction((t) => document.querySelector('#message span').textContent.includes(t), texte);
  const bandeau = (texte) => regie.waitForFunction((t) => !document.querySelector('#maj').hidden && document.querySelector('#maj span').textContent.includes(t), texte, { timeout: 60000 });

  await regie.click('#reglages-logiciel');
  await publier(null);
  await regie.click('#maj-chercher');
  await message('Impossible de vérifier');
  await publier('0.9.0', '0'.repeat(64));
  await regie.click('#maj-chercher');
  await message('dernière version');
  await publier('99.0.0', '0'.repeat(64));
  await regie.click('#maj-chercher');
  await bandeau('99.0.0 est disponible');
  fs.mkdirSync('captures', { recursive: true });
  await regie.screenshot({ path: path.join('captures', 'mise-a-jour.png') });
  await regie.click('#ouvrir');
  await regie.waitForFunction(() => document.querySelector('#maj').hidden);
  await regie.click('#ouvrir');
  await regie.click('#fermer-public');
  await regie.waitForFunction(() => !document.querySelector('#maj').hidden);
  await regie.click('#maj-agir');
  await bandeau("n'a pas pu être installée");

  await publier('99.0.0', crypto.createHash('sha256').update(contenu).digest('hex'));
  await regie.evaluate(() => { maj = null; return chercherMaj(true); });
  await regie.click('#maj-agir');
  await bandeau('est prête');

  if (installateur) {
    // Un fichier retiré doit revenir : c'est la preuve que l'installateur est passé.
    const temoin = path.join(path.dirname(executable), 'LICENSE.electron.txt');
    fs.rmSync(temoin);
    const ferme = app.waitForEvent('close');
    await regie.click('#maj-agir').catch(() => {});
    await ferme;
    const ouvert = () => execSync('tasklist /FI "IMAGENAME eq etoiles-du-match.exe"').toString().includes('etoiles-du-match.exe');
    let fini = false;
    for (let i = 0; i < 120 && !fini; i += 1) { await attendre(1000); fini = fs.existsSync(temoin) && ouvert(); }
    assert.ok(fini, 'le logiciel est réinstallé puis relancé');
    await attendre(3000);
    execSync('taskkill /F /T /IM etoiles-du-match.exe');
    await attendre(2000);
  } else await app.close();
  serveur.closeAllConnections();
  serveur.close();
  console.log('Mise à jour contrôlée.');
})().catch((e) => { console.error(e); process.exit(1); });
