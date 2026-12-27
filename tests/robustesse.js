// Manipulations accidentelles : Échap répété au lancement, frappe pendant un détourage, touches sur l'écran public,
// image illisible, étoiles et dates en trop. node tests/robustesse.js <exécutable>
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const travail = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-robustesse-'));
const captures = path.resolve('captures');
fs.mkdirSync(captures, { recursive: true });
const profil = path.join(travail, 'profil');
const erreurs = [];

async function lancer() {
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${profil}`] });
  const regie = await app.firstWindow();
  regie.on('pageerror', (e) => erreurs.push(String(e)));
  await regie.waitForSelector('#question[open]');
  return { app, regie };
}
const choisir = (app, fichier) => app.evaluate(({ dialog }, f) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
}, fichier);
const message = (regie, texte) => regie.waitForFunction((t) => !document.querySelector('#message').hidden && document.querySelector('#message span').textContent.includes(t), texte);
async function insister(regie) {
  for (let i = 0; i < 5; i += 1) { await regie.keyboard.press('Escape'); await regie.waitForTimeout(120); }
  assert.ok(await regie.locator('#question').evaluate((b) => b.open), 'Échap répété ne ferme pas une question du lancement');
}

(async () => {
  let { app, regie } = await lancer();
  await insister(regie);
  // Fermée autrement, la question revient.
  await regie.evaluate(() => document.querySelector('#question').close());
  await regie.waitForSelector('#question[open]');
  const fichier = path.join(travail, 'Match.etoiles');
  await choisir(app, fichier);
  await regie.click('[data-reponse=creer]');
  await regie.waitForFunction(() => demarre);
  await regie.locator('.equipe').first().locator('.nom-joueur').first().fill('Marie');
  await regie.waitForTimeout(700);
  let fin = new Promise((resoudre) => { app.process().once('exit', resoudre); });
  // Sous Windows, tuer le premier processus laisse les autres en vie.
  if (process.platform === 'win32') execFileSync('taskkill', ['/F', '/T', '/PID', String(app.process().pid)]);
  else app.process().kill('SIGKILL');
  await fin;
  ({ app, regie } = await lancer());
  await insister(regie);
  await regie.click('[data-reponse=recuperer]');
  await regie.waitForFunction(() => demarre && match.equipes[0].joueurs[0].nom === 'Marie');

  // Échap sur « Quitter ? », sans aucun geste avant : on peut toujours quitter ensuite.
  const equipe = regie.locator('.equipe').first();
  const croix = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  for (let i = 0; i < 4; i += 1) {
    await croix();
    await regie.waitForSelector('#question[open]');
    await regie.keyboard.press('Escape');
    await regie.waitForFunction(() => !document.querySelector('#question').open && !departDemande);
  }

  const [ecran] = await Promise.all([app.waitForEvent('window'), regie.click('#ouvrir')]);
  ecran.on('pageerror', (e) => erreurs.push(String(e)));
  await ecran.waitForSelector('.scene');
  const ici = () => regie.evaluate(() => scene.type);

  // Une image illisible est refusée, la photo d'avant reste.
  const texte = path.join(travail, 'photo.jpg');
  fs.writeFileSync(texte, 'Ceci n\'est pas une image.');
  await choisir(app, texte);
  await equipe.locator('.vignette').first().click();
  await message(regie, 'illisible');
  assert.equal(await regie.evaluate(() => match.equipes[0].joueurs[0].photo), '');

  // Écrire un nom pendant que le fond d'une autre photo se retire : le curseur et les lettres restent.
  await choisir(app, path.resolve(__dirname, 'photo.png'));
  await equipe.locator('.vignette').first().click();
  await regie.waitForFunction(() => detourages.size > 0);
  const nom = equipe.locator('.nom-joueur').nth(1);
  await nom.click();
  let tape = '';
  let apres = 0;
  while (apres < 12) {
    const lettre = 'sb'[tape.length % 2];
    await regie.keyboard.type(lettre);
    tape += lettre;
    if (tape.length === 40) { await nom.fill(''); tape = ''; }
    if (await regie.evaluate(() => detourages.size === 0)) apres += 1;
    await regie.waitForTimeout(40);
  }
  assert.equal(await nom.inputValue(), tape, 'aucune lettre perdue');
  assert.equal(await regie.evaluate(() => match.equipes[0].joueurs[1].nom), tape);
  assert.equal(await ici(), 'attente', "les lettres ne changent pas l'écran du public");
  assert.ok(await regie.evaluate(() => match.equipes[0].joueurs[0].detouree
    && document.querySelector('.equipe .vignette img').getAttribute('src') === match.equipes[0].joueurs[0].detouree), 'la vignette montre la photo détourée');
  assert.ok(await regie.locator('#liste .choix img').count() > 0, 'la photo est aussi dans la liste des noms');

  // Une image abîmée venue d'un fichier : numéro à la place de la photo, écran de secours jamais vide, signalée.
  await regie.evaluate((adresse) => {
    match.equipes[0].joueurs[2] = { ...joueurVide(), nom: 'Zoé', numero: '7', photo: adresse, garderFond: true, visagePhoto: null };
    match.logo = adresse;
    match.etoiles[1].joueur = match.equipes[0].joueurs[2].id;
    dessinerEquipes(); dessinerEtoiles(); modifie();
    aller({ type: 'annonce', etoile: 1 });
  }, `file:///${texte.replaceAll('\\', '/').replace(/^\//, '')}`);
  await ecran.waitForFunction(() => [...actuelle.querySelectorAll('.carte')].some((c) => c.textContent.includes('Zoé') && c.querySelector('.portrait').textContent === '7' && !c.querySelector('.numero')));
  await regie.evaluate(() => aller({ type: 'revelation', etoile: 1 }));
  await ecran.waitForFunction(() => actuelle.classList.contains('revelation') && !actuelle.querySelector('.marque.photo'));
  await regie.evaluate(() => aller({ type: 'secours' }));
  await ecran.waitForFunction(() => actuelle.classList.contains('secours') && actuelle.querySelector('.etoile') && actuelle.textContent.trim());
  await regie.waitForFunction(() => /Photo illisible : Zoé/.test(document.querySelector('#verification').textContent) && /Logo du match illisible/.test(document.querySelector('#verification').textContent));
  await regie.evaluate(() => { match.logo = ''; match.equipes[0].joueurs[2].photo = ''; dessinerEquipes(); dessinerEtoiles(); modifie(); aller({ type: 'attente' }); });

  // Touches reçues par l'écran public : maintenue, elle compte une fois ; Ctrl+S enregistre ; Ctrl+B ne fait rien.
  await regie.click('[data-mode=jouer]');
  const touche = (keyCode, modifiers = [], fois = 1) => app.evaluate(({ BrowserWindow }, t) => {
    const f = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('public.html'));
    for (let i = 0; i < t.fois; i += 1) f.webContents.sendInputEvent({ type: 'keyDown', keyCode: t.keyCode, modifiers: i ? [...t.modifiers, 'isautorepeat'] : t.modifiers });
    f.webContents.sendInputEvent({ type: 'keyUp', keyCode: t.keyCode, modifiers: t.modifiers });
  }, { keyCode, modifiers, fois });
  await regie.evaluate(() => changerFilage(true));
  await touche('PageDown', [], 12);
  await regie.waitForTimeout(400);
  assert.equal(await ici(), 'ouverture', "une touche maintenue n'avance que d'une étape");
  await regie.evaluate(() => changerFilage(false));
  await choisir(app, fichier);
  assert.ok(await regie.evaluate(() => fichierModifie()));
  await touche('S', ['control']);
  await message(regie, 'Enregistré dans');
  assert.ok(await regie.evaluate(() => !fichierModifie()));
  await touche('B', ['control']);
  await regie.waitForTimeout(300);
  assert.equal(await ici(), 'attente', 'Ctrl+S et Ctrl+B ne changent pas l\'écran du public');
  await touche('S');
  await regie.waitForFunction(() => scene.type === 'secours');
  await touche('S');
  await regie.waitForFunction(() => scene.type === 'attente');

  // Étoiles supplémentaires : ni nom coupé au récapitulatif, ni étoile hors de l'écran à l'annonce.
  for (const [largeur, hauteur] of [[1280, 720], [1024, 768]]) {
    await app.evaluate(({ BrowserWindow }, [l, h]) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('public.html')).setContentSize(l, h), [largeur, hauteur]);
    for (const photos of [false, true]) {
      for (const nombre of [3, 4, 5, 6, 8, 10]) {
        await regie.evaluate(({ nombre: n, photos: p }) => {
          const photo = p ? match.equipes[0].joueurs[0].photo : '';
          match.etoiles.length = 3;
          while (match.etoiles.length < n) match.etoiles.push(etoileVide('autre', "Étoile de l'arbitre"));
          window.essai ??= match.equipes[0].joueurs[0].photo;
          for (const e of match.equipes) e.joueurs = ['Marie Tremblay', 'Jean-Christophe Vandenberghe', 'Zoé Petit', 'Luc Roy'].map((nom) => ({ ...joueurVide(), nom, numero: '8', photo: p ? window.essai : photo, garderFond: true, visagePhoto: null }));
          match.etoiles.forEach((e, i) => { e.joueur = match.equipes[i % 2].joueurs[i % 4].id; });
          dessinerEtoiles(); modifie();
          aller({ type: 'toutes' });
        }, { nombre, photos });
        await ecran.waitForFunction((n) => actuelle.classList.contains('toutes') && actuelle.querySelectorAll('.bande').length === n, nombre);
        await regie.waitForTimeout(1200);
        const coupes = await ecran.evaluate(() => [...actuelle.querySelectorAll('.bande')].flatMap((b) => {
          const z = b.getBoundingClientRect();
          return [...b.querySelectorAll('.ajuste, .etoile')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < z.top - 1 || r.bottom > z.bottom + 1; }).map((e) => e.textContent || 'étoile');
        }));
        if (largeur === 1280) await ecran.screenshot({ path: path.join(captures, `recapitulatif-${nombre}${photos ? '-photos' : ''}.png`) });
        assert.deepEqual(coupes, [], `${nombre} étoiles en ${largeur} × ${hauteur}`);
        await regie.evaluate(() => aller({ type: 'ouverture' }));
        await ecran.waitForFunction(() => actuelle.classList.contains('ouverture'));
        await regie.waitForTimeout(700);
        assert.equal(await ecran.evaluate(() => [...actuelle.querySelectorAll('.etoile')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.width < 20; }).length), 0, `${nombre} étoiles à l'annonce`);
      }
    }
  }

  // Cinq dates au maximum ; un fichier qui en contient plus les garde.
  await regie.click('[data-mode=preparer]');
  await regie.click('[data-onglet=equipes]');
  await regie.evaluate(() => { dessinerEquipes(); majOnglets(); });
  const troupe = equipe.locator('details').filter({ hasText: 'Site web, réseaux' });
  await troupe.locator('summary').click();
  const ajouter = troupe.getByRole('button', { name: 'Ajouter une date' });
  for (let i = 0; i < 5; i += 1) await ajouter.click();
  assert.ok(await ajouter.isDisabled(), 'pas de sixième date');
  assert.match(await troupe.textContent(), /5 dates au maximum\. Retirez-en une/);
  await ajouter.scrollIntoViewIfNeeded();
  await regie.screenshot({ path: path.join(captures, 'cinq-dates.png') });
  await troupe.getByLabel('Retirer cette ligne').first().click();
  assert.ok(await ajouter.isEnabled());
  await regie.evaluate(() => { match.equipes[0].dates = Array.from({ length: 7 }, (_, i) => ({ quand: `Date ${i + 1}`, lieu: '' })); dessinerEquipes(); majOnglets(); modifie(); });
  assert.ok(await ajouter.isDisabled());
  assert.match(await troupe.textContent(), /Seules les 5 premières dates/);
  assert.equal(await regie.evaluate(() => match.equipes[0].dates.length), 7, "aucune date n'est effacée");

  // Page d'une troupe : logos d'Instagram et de Facebook, @ devant le seul compte Instagram.
  const comptes = await regie.evaluate(() => ['les_rouges', '@les_rouges', 'https://www.instagram.com/les_rouges/?hl=fr', 'Les Rouges officiel'].map((compte) => compteAffiche({ reseau: 'Instagram', compte })));
  assert.deepEqual(comptes, ['@les_rouges', '@les_rouges', '@les_rouges', 'Les Rouges officiel']);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('public.html')).setContentSize(1280, 720));
  for (const dates of [0, 2]) {
    await regie.evaluate((n) => {
      Object.assign(match.equipes[0], { site: 'www.exemple.fr', qr: 'reseau', dates: Array.from({ length: n }, () => ({ quand: 'Samedi 9 janvier, 20 h', lieu: 'Théâtre municipal' })),
        reseaux: [{ reseau: 'Instagram', compte: 'les_rouges', qr: true }, { reseau: 'Facebook', compte: 'Les Rouges officiel' }, { reseau: 'TikTok', compte: '@rouges' }] });
      modifie();
      montrer({ type: 'troupe', equipe: 0 });
    }, dates);
    await ecran.waitForFunction((n) => actuelle.classList.contains('troupe') && actuelle.querySelectorAll('.date').length === n, dates);
    await regie.waitForTimeout(1500);
    assert.deepEqual(await ecran.evaluate(() => [...actuelle.querySelectorAll('dd')].map((e) => e.textContent)), ['www.exemple.fr', '@les_rouges', 'Les Rouges officiel', '@rouges']);
    assert.deepEqual(await ecran.evaluate(() => [...actuelle.querySelectorAll('dt')].map((e) => Boolean(e.querySelector('.logo-reseau')))), [false, true, true, false]);
    assert.equal(await ecran.evaluate(() => actuelle.querySelector('dt').textContent), 'Site web');
    await ecran.screenshot({ path: path.join(captures, `troupe-${dates}-dates.png`) });
  }

  assert.deepEqual(erreurs, []);
  fin = new Promise((resoudre) => { app.process().once('exit', resoudre); });
  await app.evaluate(({ app: a }) => a.exit(0)).catch(() => {});
  await fin;
  console.log('Manipulations accidentelles contrôlées.');
})().catch((e) => { console.error(e, erreurs); process.exit(1); });
