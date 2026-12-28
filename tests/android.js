// Parcours sur un téléphone simulé : saisie, photo détourée, échange de fichiers avec la version Windows, mise à jour.
// Usage : node tests/android.js <application.apk> <application-suivante.apk>
const { _android } = require('playwright-core');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const configuration = require('../configuration'); // le code de la version Windows

const [application, suivante] = process.argv.slice(2).map((f) => path.resolve(f));
const PAQUET = 'fr.etoilesdumatch.app';
const captures = path.join(__dirname, '..', 'captures');
const travail = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-android-'));
fs.mkdirSync(captures, { recursive: true });
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const erreurs = [];

const photographier = (nom) => fs.writeFileSync(path.join(captures, `android-${nom}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));

function elements() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ecran.xml');
    return [...adb('shell', 'cat', '/sdcard/ecran.xml').matchAll(/<node [^>]*>/g)].map(([n]) => {
      const lire = (cle) => new RegExp(` ${cle}="([^"]*)"`).exec(n)?.[1].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'") ?? '';
      const [x1, y1, x2, y2] = lire('bounds').match(/\d+/g).map(Number);
      return { textes: [lire('text'), lire('content-desc')], paquet: lire('package'), x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
    });
  } catch { return []; } // l'écran bougeait encore
}

// Touche un élément d'un écran d'Android (choix de fichier, installation...).
async function toucher(motif, { delai = 30000, dernier = false } = {}) {
  const fin = Date.now() + delai;
  let vus = [];
  while (Date.now() < fin) {
    vus = elements().filter((e) => e.paquet !== PAQUET);
    // Le lanceur du téléphone simulé peut être lent, sans rapport avec l'application : on lui laisse le temps.
    const lent = vus.some((e) => e.textes.some((t) => /isn't responding|ne répond pas/.test(t)));
    const trouves = vus.filter((e) => e.textes.some((t) => (lent ? /^(wait|attendre)$/i : motif).test(t)));
    if (trouves.length) {
      const { x, y } = trouves.at(dernier ? -1 : 0);
      adb('shell', 'input', 'tap', String(Math.round(x)), String(Math.round(y)));
      await attendre(1200);
      if (lent) continue;
      return;
    }
    await attendre(500);
  }
  photographier('introuvable');
  throw new Error(`Introuvable : ${motif}. Visibles : ${vus.flatMap((e) => e.textes).filter(Boolean).join(' | ')}`);
}

async function ouvrirPage(appareil) {
  const vue = await appareil.webView({ pkg: PAQUET });
  const page = await vue.page();
  page.on('pageerror', (e) => erreurs.push(String(e)));
  await page.waitForFunction(() => typeof pret !== 'undefined' && document.querySelector('.une'));
  return page;
}

// Un fichier fait par la version Windows, avec une photo.
async function fichierWindows() {
  const dossier = path.join(travail, 'images');
  fs.mkdirSync(dossier);
  const contenu = fs.readFileSync(path.join(__dirname, 'photos', 'serree.jpg'));
  const nom = `${crypto.createHash('sha256').update(contenu).digest('hex').slice(0, 20)}.jpg`;
  fs.writeFileSync(path.join(dossier, nom), contenu);
  const joueur = (n, photo = '') => ({ id: crypto.randomUUID(), nom: n, numero: '7', photo, detouree: '', garderFond: true });
  const equipe = (n, joueurs) => ({ id: crypto.randomUUID(), article: 'les', nom: n, couleur: '#1f8a3b', logo: '', tailleLogo: 1, joueurs, site: '', reseaux: [], dates: [], qr: 'site' });
  const match = { titre: 'Match fait sur Windows', equipes: [equipe('Verts', [joueur('Camille Lefèvre', pathToFileURL(path.join(dossier, nom)).href)]), equipe('Noirs', [joueur('Noé Garnier')])],
    etoiles: [{ de: 0, titre: '' }, { de: 1, titre: '' }, { de: 'public', titre: '' }], vitesse: 1.5, etapesMasquees: ['troupe-0'], champInconnu: { gardé: [1, 2.5, true, null] } };
  const fichier = path.join(travail, 'Soiree Windows.etoiles');
  await configuration.exporter(fichier, 'etoiles-du-match', match, dossier);
  return fichier;
}

(async () => {
  const apk = fs.readFileSync(suivante);
  const serveur = http.createServer((demande, reponse) => {
    if (demande.url !== '/latest') return reponse.end(apk);
    return reponse.end(JSON.stringify({ tag_name: 'v99.0.0', assets: [{ name: 'Etoiles-du-match-Android.apk', size: apk.length,
      digest: `sha256:${crypto.createHash('sha256').update(apk).digest('hex')}`, browser_download_url: 'http://10.0.2.2:8123/apk' }] }));
  }).listen(8123);

  // Juste après le démarrage du téléphone simulé, ses fichiers et son réseau ne sont pas toujours prêts.
  for (const essai of ['mkdir -p /sdcard/Download/essai && rmdir /sdcard/Download/essai', 'ping -c 1 -W 2 10.0.2.2']) {
    for (let i = 0; ; i += 1) {
      try { adb('shell', essai); break; } catch (e) { if (i === 60) throw e; await attendre(1000); }
    }
  }
  // Un lanceur lent au démarrage ne doit pas couvrir l'application d'un message.
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  await attendre(15000);
  adb('push', await fichierWindows(), '/sdcard/Download/');
  adb('push', path.join(__dirname, 'photos', 'serree.jpg'), '/sdcard/Download/portrait.jpg');
  adb('shell', 'content', 'call', '--uri', 'content://media', '--method', 'scan_volume', '--arg', 'external_primary');
  adb('install', '-r', application);
  const versionInstallee = () => /versionName=(\S+)/.exec(adb('shell', 'dumpsys', 'package', PAQUET))[1];
  adb('shell', 'am', 'start', '-n', `${PAQUET}/.Regie`);
  const [appareil] = await _android.devices();
  let page = await ouvrirPage(appareil);

  // La nouvelle version est proposée toute seule, car la détection est cochée par défaut.
  // Le réseau du téléphone simulé peut arriver après l'ouverture : la recherche reprend alors toute seule.
  // La page est interrogée d'ici : au démarrage, elle ne se redessine pas toujours assez pour l'attente de Playwright.
  const ouverte = Date.now();
  const etatMaj = () => page.evaluate(() => ({ affichee: !document.getElementById('maj').hidden, trouvee: majVerifiee, page: document.visibilityState }));
  while (!(await etatMaj()).affichee) {
    if (Date.now() - ouverte > 120000) throw new Error(`Mise à jour non proposée : ${JSON.stringify(await etatMaj())}`);
    await attendre(1000);
  }
  console.log(`Mise à jour proposée après ${Math.round((Date.now() - ouverte) / 1000)} s`);
  assert.match(await page.evaluate(() => document.getElementById('maj').textContent), /99\.0\.0 est disponible/);
  assert.ok(await page.evaluate(() => document.getElementById('maj-auto').checked));
  photographier('accueil');
  await page.evaluate(() => document.getElementById('maj-tard').click());

  // Aucun réglage de projection, et rien ne dépasse de l'écran.
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#onglets-rubrique .intitule')].map((e) => e.textContent)),
    ['Équipes', 'Cérémonie', 'Vote du public', 'Apparence', 'À vérifier']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= screen.width));

  await page.evaluate(() => {
    const [nom] = document.querySelectorAll('.equipe .nom-joueur');
    nom.value = 'Marie Tremblay';
    nom.dispatchEvent(new Event('input'));
  });
  // Photo choisie dans le téléphone, détourée sur place.
  await page.evaluate(() => document.querySelector('.vignette').click());
  await attendre(2500);
  photographier('choix-photo');
  await toucher(/^(Media picker|Files|Fichiers|Photos)$/i);
  await attendre(1500);
  photographier('choix-photo-2');
  // Un premier toucher se perd si la grille des photos se charge encore.
  for (let i = 0; i < 4 && !await page.evaluate(() => match.equipes[0].joueurs[0].photo); i += 1) {
    await toucher(/portrait|^Photo (taken|prise)/i, { delai: 15000 }).catch((e) => { if (!i) throw e; });
    await page.waitForFunction(() => match.equipes[0].joueurs[0].photo, null, { timeout: 5000 }).catch(() => {});
  }
  const debut = Date.now();
  await page.waitForFunction(() => match.equipes[0].joueurs[0].visageDetouree, null, { timeout: 180000 });
  console.log(`Photo détourée et cadrée en ${Math.round((Date.now() - debut) / 1000)} s`);
  await attendre(1500);
  photographier('photo');

  // Fichier enregistré sur le téléphone, puis lu par le code de la version Windows.
  await page.evaluate(() => { match.titre = 'Match fait sur Android'; modifie(); document.getElementById('exporter').click(); });
  await toucher(/^(save|enregistrer)$/i);
  await page.waitForFunction(() => /sauvegardée/.test(document.getElementById('message').textContent));
  const rendu = path.join(travail, 'android.etoiles');
  adb('pull', '/sdcard/Download/Match fait sur Android.etoiles', rendu);
  const surWindows = await configuration.importer(rendu, 'etoiles-du-match', path.join(travail, 'images-lues'));
  const [marie] = surWindows.equipes[0].joueurs;
  assert.equal(marie.nom, 'Marie Tremblay');
  assert.ok(marie.photo.startsWith('file:') && marie.detouree.startsWith('file:') && marie.visageDetouree.t > 0);
  assert.equal(fs.readdirSync(path.join(travail, 'images-lues')).length, 2);

  // « Envoyer » ouvre le partage d'Android.
  await page.evaluate(() => document.querySelector('.tete .envoyer').click());
  await attendre(3000);
  photographier('envoyer');
  assert.ok(elements().some((e) => e.textes.some((t) => t.includes('Match fait sur Android.etoiles'))), 'le fichier est proposé au partage');
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  await attendre(1000);

  // Fichier de Windows ouvert depuis l'application.
  await page.evaluate(() => document.getElementById('importer').click());
  await toucher(/^Soiree Windows/);
  await page.waitForFunction(() => match.titre === 'Match fait sur Windows', null, { timeout: 30000 });
  const lu = await page.evaluate(() => ({ nom: match.equipes[0].joueurs[0].nom, vitesse: match.vitesse, masquees: match.etapesMasquees, inconnu: match.champInconnu,
    gardees: Object.values(match.bibliotheque).map((e) => e.nom) }));
  assert.deepEqual({ ...lu, gardees: undefined }, { nom: 'Camille Lefèvre', vitesse: 1.5, masquees: ['troupe-0'], inconnu: { gardé: [1, 2.5, true, null] }, gardees: undefined });
  assert.ok(lu.gardees.includes('Rouges'), "l'équipe déjà saisie reste dans la liste");
  await page.waitForFunction(() => { const i = document.querySelector('.vignette img'); return i && i.naturalWidth > 0; });
  await attendre(1500);
  photographier('fichier-windows');

  // Tout est gardé quand l'application est fermée ; un fichier touché dans « Fichiers » la rouvre.
  await page.evaluate(() => { match.titre = 'Titre gardé'; modifie(); });
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
  await attendre(1000);
  adb('shell', 'am', 'force-stop', PAQUET);
  adb('shell', 'am', 'start', '-n', `${PAQUET}/.Regie`);
  await attendre(3000);
  page = await ouvrirPage(appareil);
  assert.equal(await page.evaluate(async () => { await pret; return match.titre; }), 'Titre gardé');
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW_DOWNLOADS');
  await toucher(/^Soiree Windows/);
  await attendre(2000);
  photographier('ouvrir-avec');
  // Android demande avec quoi ouvrir le fichier si une autre application l'accepte aussi.
  if (await page.evaluate(() => match.titre) !== 'Match fait sur Windows') {
    await toucher(/^Étoiles du match$/);
    await toucher(/^(just once|une seule fois)$/i);
  }
  await page.waitForFunction(() => match.titre === 'Match fait sur Windows', null, { timeout: 20000 });

  // Clavier ouvert, puis téléphone couché.
  const { x, y, width, height } = await page.locator('#onglets-rubrique [data-onglet=ceremonie]').boundingBox();
  const echelle = await page.evaluate(() => devicePixelRatio);
  const haut = await page.evaluate(() => screen.height - innerHeight); // barres du système, à peu près
  adb('shell', 'input', 'tap', String(Math.round((x + width / 2) * echelle)), String(Math.round((y + height / 2 + haut / 2) * echelle)));
  await page.waitForFunction(() => ongletActif.rubrique === 'ceremonie');
  await attendre(800);
  photographier('ceremonie');
  await page.locator('#titre').click();
  await attendre(2500);
  photographier('clavier');
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0');
  adb('shell', 'settings', 'put', 'system', 'user_rotation', '1');
  await attendre(3000);
  photographier('couche');
  assert.equal(await page.evaluate(() => match.titre), 'Match fait sur Windows', 'tourner le téléphone ne perd rien');
  adb('shell', 'settings', 'put', 'system', 'user_rotation', '0');
  await attendre(2000);

  // Mise à jour complète : téléchargement, autorisation, installation, données conservées.
  await page.evaluate(() => { const c = document.getElementById('maj-auto'); c.click(); c.click(); chercherMaj(true); });
  await page.waitForSelector('#maj:not([hidden])');
  await page.evaluate(() => document.getElementById('maj-agir').click());
  await page.waitForFunction(() => maj.etat === 'prete', null, { timeout: 60000 });
  photographier('maj-prete');
  await page.evaluate(() => document.getElementById('maj-agir').click());
  await attendre(2500);
  photographier('maj-autorisation');
  await toucher(/^(allow from this source|autoriser cette source|autoriser depuis cette source)$/i);
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  await attendre(2500);
  photographier('maj-installation');
  await toucher(/^(update|mettre à jour|install|installer)$/i);
  for (let i = 0; i < 40 && versionInstallee() !== '99.0.0'; i += 1) await attendre(1000);
  assert.equal(versionInstallee(), '99.0.0');
  await attendre(2000);
  adb('shell', 'am', 'start', '-n', `${PAQUET}/.Regie`);
  await attendre(3000);
  page = await ouvrirPage(appareil);
  assert.equal(await page.evaluate(async () => { await pret; return match.titre; }), 'Match fait sur Windows', 'la mise à jour garde le match');

  assert.deepEqual(erreurs, []);
  await appareil.close();
  serveur.close();
  console.log('Application Android contrôlée.');
  process.exit(0);
})().catch((e) => {
  try { photographier('echec'); console.error(adb('logcat', '-d', '-t', '300', '*:W').split('\n').filter((l) => /etoiles|chromium|AndroidRuntime/i.test(l)).join('\n')); } catch { /* l'appareil ne répond plus */ }
  console.error(e, erreurs);
  process.exit(1);
});
