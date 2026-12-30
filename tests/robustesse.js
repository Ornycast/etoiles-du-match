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
  regie.on('pageerror', (e) => erreurs.push(e.stack));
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
  const croix = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('regie.html')).close());
  for (let i = 0; i < 4; i += 1) {
    await croix();
    await regie.waitForSelector('#question[open]');
    await regie.keyboard.press('Escape');
    await regie.waitForFunction(() => !document.querySelector('#question').open && !departDemande);
  }

  const [ecran] = await Promise.all([app.waitForEvent('window'), regie.click('#ouvrir')]);
  ecran.on('pageerror', (e) => erreurs.push(e.stack));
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
    assert.deepEqual(await ecran.evaluate(() => [...actuelle.querySelectorAll('dt')].map((e) => Boolean(e.querySelector('.logo-reseau')))), [true, true, true, true]);
    assert.equal(await ecran.evaluate(() => actuelle.querySelector('dt').textContent), 'Site web');
    await ecran.screenshot({ path: path.join(captures, `troupe-${dates}-dates.png`) });
  }

  assert.deepEqual(await ecran.evaluate(() => RESEAUX.filter((r) => !Object.hasOwn(LOGOS_RESEAUX, r))), ['Autre'], 'chaque réseau proposé a son logo');
  await regie.evaluate(() => {
    Object.assign(match.equipes[0], { dates: [], reseaux: RESEAUX.map((reseau) => ({ reseau, compte: 'les_rouges' })) });
    modifie();
  });
  await ecran.waitForFunction(() => actuelle.querySelectorAll('dt').length === 9);
  await regie.waitForTimeout(1200);
  await ecran.screenshot({ path: path.join(captures, 'troupe-tous-reseaux.png') });
  await regie.evaluate(() => { match.equipes[0].qr = 'site'; modifie(); });
  await ecran.waitForFunction(() => actuelle.querySelector('figcaption')?.textContent === 'Site web' && !actuelle.querySelector('figcaption svg'));

  // « Annuler » rend ce qui a été retiré sans effacer ce qui a été fait depuis.
  await regie.evaluate(() => {
    aller({ type: 'attente' });
    match.equipes[0].joueurs = ['Ana', 'Bob', 'Cyd'].map((nom, i) => ({ ...joueurVide(), nom, numero: String(3 - i) }));
    match.etoiles.length = 3;
    match.etoiles.push(etoileVide('autre', 'Une'), etoileVide('autre', 'Deux'));
    dessinerEquipes(); dessinerEtoiles(); modifie();
  });
  const noms = () => regie.evaluate(() => match.equipes[0].joueurs.map((j) => j.nom).join(' '));
  const ajouterPersonne = async (qui) => { await equipe.getByText('Ajouter un·e joueureuse').click(); await regie.keyboard.type(qui); };
  await equipe.getByLabel('Joueureuse 2 : retirer').click();
  await ajouterPersonne('Dan');
  await regie.click('#annuler');
  assert.equal(await noms(), 'Ana Bob Cyd Dan');
  await equipe.getByText('Trier par numéro').click();
  await ajouterPersonne('Eve');
  await regie.click('#annuler');
  assert.equal(await noms(), 'Ana Bob Cyd Dan Eve');
  await regie.click('[data-onglet=ceremonie]');
  await regie.locator('.options-avancees[data-rubrique=ceremonie] > summary').click();
  const titres = () => regie.evaluate(() => match.etoiles.slice(3).map((e) => e.titre).join(' '));
  await regie.locator('#etoiles-prevues').getByText('Retirer').first().click();
  await regie.click('#ajouter');
  await regie.keyboard.type('Trois');
  await regie.click('#annuler');
  assert.equal(await titres(), 'Une Deux Trois');
  await regie.evaluate(() => { match.etoiles[1].joueur = match.equipes[0].joueurs[0].id; dessinerEtoiles(); modifie(); });
  await regie.click('#effacer');
  await regie.click('#ajouter');
  await regie.keyboard.type('Quatre');
  await regie.click('#annuler');
  assert.equal(await titres(), 'Une Deux Trois Quatre');
  assert.equal(await regie.evaluate(() => gagnant(match, match.etoiles[1])?.nom), 'Ana', 'les gagnants reviennent');
  await regie.click('[data-onglet=equipes]');
  await equipe.getByLabel('Joueureuse 1 : retirer').click();
  await regie.click('#inverser');
  assert.ok(await regie.locator('#message').isHidden(), "aucun « Annuler » périmé ne reste affiché");
  await regie.click('#inverser');

  // Tout ce qui se retire ou se remplace peut revenir.
  const etat = () => regie.evaluate(() => JSON.stringify([match.equipes, match.etoiles, match.logo, match.theme.image, match.animerFond, match.vitesseFond]));
  const annulable = async (quoi, faire) => {
    const avant = await etat();
    await regie.evaluate(() => { document.querySelector('#message').hidden = true; });
    await faire();
    assert.notEqual(await etat(), avant, `${quoi} : retiré`);
    await regie.click('#annuler');
    assert.equal(await etat(), avant, `${quoi} : « Annuler » remet tout`);
    assert.ok(await regie.locator('#message').isHidden());
  };
  await choisir(app, path.join(__dirname, 'logo.png'));
  await regie.evaluate(async (logo) => {
    const e = match.equipes[0];
    e.logo = match.logo = logo;
    e.joueurs[0].photo = logo;
    Object.assign(e.joueurs[0], { garderFond: true, visagePhoto: { x: 0.5, y: 0.4, t: 0.3, r: 1 } });
    e.reseaux = [{ reseau: 'Instagram', compte: 'a' }, { reseau: 'TikTok', compte: 'b', qr: true }];
    e.qr = 'reseau';
    e.dates = [{ quand: 'Lundi', lieu: 'Ici' }, { quand: 'Mardi', lieu: 'Là' }];
    match.etoiles[1].joueur = e.joueurs[1].id;
    reglerTheme({ image: logo });
    dessinerMatch(); dessinerEquipes(); dessinerEtoiles(); modifie();
  }, `data:image/png;base64,${fs.readFileSync(path.join(__dirname, 'logo.png'), 'base64')}`);
  const bloc = equipe.locator('details');
  if (!(await bloc.evaluate((d) => d.open))) await bloc.locator('summary').click();
  await annulable('réseau', () => bloc.getByLabel('Retirer cette ligne').nth(1).click());
  await annulable('date', () => bloc.getByLabel('Retirer cette ligne').nth(2).click());
  await annulable('logo d\'équipe', () => equipe.locator('.rangee').first().getByText('Retirer').click());
  await annulable('logo d\'équipe remplacé', async () => { await equipe.getByText('Changer le logo').click(); await message(regie, 'remplacé'); });
  await equipe.locator('.vignette').first().click();
  await annulable('photo', () => equipe.getByText('Retirer la photo').click());
  await annulable('équipe changée', () => equipe.locator('.equipe-choisie').selectOption('nouvelle'));
  await annulable('équipe supprimée', () => equipe.getByText('Supprimer cette équipe').click());
  await regie.click('[data-onglet=ceremonie]');
  await annulable('logo du match', () => regie.click('#logo-retirer'));
  await regie.click('[data-onglet=apparence]');
  await regie.evaluate(() => { for (const d of document.querySelectorAll('#panneau-apparence details')) d.open = true; });
  await annulable('image de fond', () => regie.locator('#theme-avance').getByText('Retirer', { exact: true }).click());

  // L'alerte de lisibilité ne paraît que si le texte se lit mal.
  const alerte = regie.locator('#theme-avance .erreur');
  await regie.evaluate(() => prendreTheme({ ...THEMES[0] }));
  assert.ok(await alerte.isHidden(), 'thème lisible : pas d\'alerte');
  await regie.evaluate(() => reglerTheme({ texte: '#dddddd' }));
  assert.ok(await alerte.isVisible(), 'texte clair sur fond clair : alerte');
  // L'étoile du public a la couleur du thème, comme à l'écran.
  await regie.evaluate(() => prendreTheme({ ...THEMES[1] }));
  assert.deepEqual(await regie.evaluate(() => [listeOnglets().etoiles[2].couleur, getComputedStyle(document.querySelectorAll('#liste h3')[2]).getPropertyValue('--teinte')]), ['#e0a83a', '#e0a83a']);
  await regie.evaluate(() => prendreTheme({ ...THEMES[0] }));

  // « À vérifier » : une étoile désignée en direct est normale, une étoile désignée d'avance est signalée.
  const signale = (motif) => regie.evaluate((m) => verifications().some((v) => !v.bon && v.texte.includes(m)), motif);
  await regie.evaluate(() => { effacerGagnants(); recommencer(); dessinerEtoiles(); modifie(); });
  await regie.evaluate(() => { aller({ type: 'annonce', etoile: 1 }); designer(1, match.equipes[0].joueurs[0].id); });
  assert.equal(await regie.evaluate(() => scene.choisi), true);
  assert.ok(!(await signale('déjà désignée')), 'pas d\'alerte pendant la remise');
  await regie.evaluate(() => { recommencer(); modifie(); });
  assert.ok(await signale('déjà désignée'), 'alerte avant la remise');
  await regie.evaluate(() => { effacerGagnants(); dessinerEtoiles(); modifie(); });
  // Sur un petit portable, les commandes restent entières et à la même place, compte à rebours et message compris.
  const taille = (l, h) => app.evaluate(({ BrowserWindow }, t) => BrowserWindow.getAllWindows().find((f) => f.webContents.getURL().endsWith('regie.html')).setContentSize(...t), [l, h]);
  for (const [l, h] of [[1000, 640], [1366, 705]]) {
    await taille(l, h);
    await regie.waitForFunction((t) => innerWidth === t[0] && innerHeight === t[1], [l, h]);
    const places = await regie.evaluate(async () => {
      const avant = { mode, scene, vote: match.vote };
      const attendre = () => new Promise((r) => setTimeout(r, 200));
      changerMode('jouer');
      const vues = [];
      for (const s of [{ type: 'ouverture' }, { type: 'vote', fin: Date.now() + 60000 }]) {
        aller(s);
        avertir('Les gagnants de la dernière remise ont été effacés.', () => {}, 'Les reprendre');
        await attendre();
        const m = $('message').getBoundingClientRect();
        vues.push(['precedent', 'suivant', 'noir', 'secours'].map((id) => {
          const c = $(id).getBoundingClientRect();
          const couvert = m.left < c.right && m.right > c.left && m.top < c.bottom && m.bottom > c.top;
          return c.bottom <= innerHeight && !couvert ? Math.round(c.top) : `${id} hors de vue`;
        }).join());
      }
      $('message').hidden = true;
      aller(avant.scene);
      changerMode(avant.mode);
      return vues;
    });
    assert.doesNotMatch(places.join(), /hors de vue/);
    assert.equal(places[0], places[1], 'les commandes ne bougent pas pendant le vote');
  }
  await taille(1280, 800);
  // Tous les curseurs se lisent pareil et reviennent à « Normale » d'un double-clic.
  const lectures = await regie.evaluate(() => {
    prendreTheme({ ...THEMES_IMPROJECTOR[0] });
    const curseurs = [$('vitesse'), ...$('reglages-fond').querySelectorAll('input'), ...document.querySelectorAll('.taille-logo input')];
    const lire = (c) => (c.id === 'vitesse' ? $('vitesse-valeur') : c.closest('.taille-logo, #reglages-fond > div').querySelector('output')).textContent;
    const vues = curseurs.map((c) => {
      c.value = 80; c.dispatchEvent(new Event('input'));
      const avant = lire(c);
      c.dispatchEvent(new Event('dblclick'));
      return `${avant} ${lire(c)}`;
    });
    prendreTheme({ ...THEMES[0] });
    return [vues.length, [...new Set(vues)]];
  });
  assert.ok(lectures[0] >= 5);
  assert.deepEqual(lectures[1], ['80 % Normale']);
  // En Réglages, Ctrl+Z ne retire rien devant le public.
  await regie.evaluate(() => { aller({ type: 'annonce', etoile: 1 }); designer(1, match.equipes[0].joueurs[0].id); changerMode('preparer'); document.activeElement.blur(); $('message').hidden = true; });
  await regie.keyboard.press('Control+z');
  await message(regie, 'Ctrl+Z retire une étoile');
  assert.equal(await regie.evaluate(() => scene.choisi), true, 'étoile gardée en Réglages');
  await regie.click('#annuler');
  assert.equal(await regie.evaluate(() => mode), 'jouer');
  // « Suivant » reprend les noms du déroulé, et l'onglet dit qui donne et qui reçoit.
  assert.deepEqual(await regie.evaluate(() => {
    const [a, b] = match.equipes;
    const garde = [a.nom, a.article, b.nom, b.article];
    Object.assign(a, { nom: 'Rouges', article: 'les' }); Object.assign(b, { nom: 'Équipe bleue', article: "l'" });
    const noms = listeOnglets().etoiles.slice(0, 3).map((o) => o.nom);
    [a.nom, a.article, b.nom, b.article] = garde;
    return noms;
  }), ["Des Rouges à l'Équipe bleue", "De l'Équipe bleue aux Rouges", 'Du public']);
  assert.deepEqual(await regie.evaluate(() => etapes().filter((e) => !e.bloque && nomScene(e.scene) !== e.nom).map((e) => e.nom)), []);
  await regie.keyboard.press('Control+z');
  assert.equal(await regie.evaluate(() => Boolean(scene.choisi)), false, 'étoile retirée en Affichage');
  await regie.evaluate(() => { effacerGagnants(); changerMode('preparer'); recommencer(); dessinerEtoiles(); modifie(); });
  // Une page de troupe cochée et vide est signalée, pas une page décochée.
  assert.ok(await signale('page de la troupe vide'));
  await regie.evaluate(() => activerEtape('troupe-1', false));
  assert.ok(!(await signale('page de la troupe vide')));
  await regie.evaluate(() => activerEtape('troupe-1', true));
  await regie.click('[data-onglet=verifier]');
  await regie.locator('#verification button', { hasText: 'page de la troupe vide' }).click();
  assert.ok(await regie.locator('.equipe').nth(1).getByLabel('Site web').isVisible(), 'un clic ouvre le bon bloc');
  await regie.evaluate(() => {
    Object.assign(match.equipes[0], { logo: '', reseaux: [], dates: [], qr: 'site' });
    Object.assign(match.equipes[0].joueurs[0], joueurVide(), { nom: 'Ana', numero: '3' });
    match.logo = '';
    detailsOuverts.clear(); ongletActif.equipes = 'equipe0'; photoOuverte = null;
    for (const d of document.querySelectorAll('#panneau-apparence details')) d.open = false;
    document.querySelector('#message').hidden = true;
    dessinerMatch(); dessinerEquipes(); dessinerEtoiles(); modifie();
  });

  // Mise en valeur : taille du logo réglable par équipe, et jamais de retour à la ligne entre « n° » et le numéro.
  await regie.evaluate((logo) => {
    match.equipes.forEach((e, n) => { e.logo = logo; e.nom = ['Scénateurs', 'Vitraux Glycérines'][n]; });
    match.equipes[1].joueurs[0] = { ...joueurVide(), nom: 'Franck', numero: '89' };
    match.etoiles[0].joueur = match.equipes[1].joueurs[0].id;
    dessinerEquipes(); dessinerEtoiles(); modifie();
    montrer({ type: 'revelation', etoile: 0 });
  }, `data:image/png;base64,${fs.readFileSync(path.resolve(__dirname, 'logo.png')).toString('base64')}`);
  await ecran.waitForFunction(() => actuelle.classList.contains('revelation') && actuelle.querySelector('.equipe img')?.complete);
  const largeurLogo = () => ecran.evaluate(() => actuelle.querySelector('.equipe img').offsetWidth);
  const avantReglage = await largeurLogo();
  await regie.click('[data-onglet=apparence]');
  await regie.locator('.options-avancees[data-rubrique=apparence] > summary').click();
  for (const n of [0, 1]) {
    await regie.locator('#tailles-logos-personne input').nth(n).focus();
    await regie.waitForFunction((attendu) => document.querySelector('#vues [aria-pressed=true]').dataset.vue === 'personne' && equipeApercu() === attendu, n);
  }
  await regie.locator('#tailles-logos-personne input').nth(1).fill('250');
  await ecran.waitForFunction((l) => Math.abs(actuelle.querySelector('.equipe img').offsetWidth / l - 2.5) < 0.05, avantReglage);
  assert.deepEqual(await regie.evaluate(() => match.equipes.map((e) => [e.tailleLogo, e.tailleLogoPersonne ?? 1])), [[1, 1], [1, 2.5]], "l'écran d'attente garde son réglage");
  await regie.waitForTimeout(1200);
  await regie.screenshot({ path: path.join(captures, 'logo-personne-reglage.png') });
  await ecran.screenshot({ path: path.join(captures, 'logo-personne.png') });
  const coupures = await ecran.evaluate(() => {
    const p = actuelle.querySelector('.equipe p');
    const numero = p.querySelector('.insecable');
    const separes = [];
    let retours = 0;
    for (let l = 60; l < 900; l += 7) {
      p.style.cssText = `width:${l}px;flex:none`;
      if (numero.getClientRects()[0].top > p.getBoundingClientRect().top + 10) retours += 1;
      if (numero.getClientRects().length > 1) separes.push(l);
    }
    p.style.cssText = '';
    return { separes, retours };
  });
  assert.deepEqual(coupures.separes, []);
  assert.ok(coupures.retours > 0, 'le nom de l’équipe passe bien à la ligne avant « n° »');
  assert.equal(await ecran.evaluate(() => actuelle.querySelector('.equipe p').textContent), 'Les Vitraux Glycérines, n° 89');
  await regie.evaluate(() => aller({ type: 'attente' }));

  // Étoile du public : chaque rangée de cartes est centrée et les deux équipes ont des cartes de même taille.
  const garde = await regie.evaluate(() => match.equipes.map((e) => e.joueurs));
  for (const [nombres, attendu] of [[[5, 2], ['3+2', '2']], [[4, 6], ['2+2', '3+3']], [[1, 3], ['1', '3']], [[7, 5], ['4+3', '3+2']], [[12, 1], ['6+6', '1']]]) {
    await regie.evaluate((n) => {
      match.equipes.forEach((e, i) => { e.joueurs = Array.from({ length: n[i] }, (_, k) => ({ ...joueurVide(), nom: `Nom ${k}`, numero: String(k) })); });
      modifie();
      montrer({ type: 'annonce', etoile: 2 });
    }, nombres);
    await ecran.waitForFunction((n) => [...actuelle.querySelectorAll('.joueurs')].map((c) => c.children.length).join() === n.join(), nombres);
    const mesures = await ecran.evaluate(() => [...actuelle.querySelectorAll('.joueurs')].map((camp) => {
      const rangees = new Map();
      for (const c of camp.children) rangees.set(c.offsetTop, [...(rangees.get(c.offsetTop) || []), c]);
      const milieu = camp.clientWidth / 2 + (camp.offsetParent === camp.children[0].offsetParent ? camp.offsetLeft + camp.clientLeft : 0);
      return {
        rangees: [...rangees.values()].map((r) => r.length).join('+'),
        ecart: Math.max(...[...rangees.values()].map((r) => Math.abs((r[0].offsetLeft + r.at(-1).offsetLeft + r.at(-1).offsetWidth) / 2 - milieu))),
        taille: [camp.children[0].offsetWidth, camp.children[0].offsetHeight],
      };
    }));
    assert.deepEqual(mesures.map((m) => m.rangees), attendu);
    for (const m of mesures) assert.ok(m.ecart <= 2, `rangées centrées, ${nombres} : ${m.ecart}`);
    assert.ok([0, 1].every((i) => Math.abs(mesures[0].taille[i] - mesures[1].taille[i]) <= 3), `cartes de même taille, ${nombres}`);
  }
  await regie.evaluate((joueurs) => { match.equipes.forEach((e, i) => { e.joueurs = joueurs[i]; }); dessinerEquipes(); modifie(); aller({ type: 'attente' }); }, garde);

  // Une question ou une fenêtre ouverte garde le clavier.
  await regie.click('[data-mode=jouer]');
  const rienNeBouge = async (quoi) => {
    for (const t of ['b', 's', 'F9', 'PageDown', 'Control+z']) await regie.keyboard.press(t);
    await regie.waitForTimeout(150);
    assert.equal(await ici(), 'attente', quoi);
  };
  await regie.click('#ouvrir');
  await regie.waitForSelector('#confirmer-fermeture[open]');
  await rienNeBouge("« Fermer l'écran public ? »");
  await touche('B');
  await touche('PageDown');
  await regie.waitForTimeout(200);
  assert.equal(await ici(), 'attente', "touches de l'écran public pendant une question");
  await regie.click('#garder-public');
  await regie.click('#reglages-logiciel');
  await rienNeBouge('fenêtre de sauvegarde');
  await regie.keyboard.press('Escape');
  await croix();
  await regie.waitForSelector('#question[open]');
  await rienNeBouge('« Quitter ? »');
  await regie.click('[data-reponse=annuler]');
  await regie.keyboard.press('b');
  await regie.waitForFunction(() => scene.type === 'noir');
  await regie.keyboard.press('b');
  await regie.waitForFunction(() => scene.type === 'attente');

  // Adresse trop longue pour un QR code : signalée, et l'écran de vote n'est pas proposé.
  await regie.click('[data-mode=preparer]');
  await regie.click('[data-onglet=vote]');
  const adresse = (n) => 'https://a.fr/'.padEnd(n, 'a');
  await regie.locator('.lien').fill(adresse(2331));
  assert.ok(await regie.locator('#vote-essentiel .erreur').isHidden());
  await regie.evaluate(() => aller({ type: 'vote' }));
  await ecran.waitForFunction(() => actuelle.classList.contains('vote') && actuelle.querySelector('.code svg'));
  await regie.locator('.lien').fill(adresse(2332));
  assert.match(await regie.locator('#vote-essentiel .erreur').textContent(), /trop longue/);
  assert.ok(await regie.locator('#vote-essentiel .erreur').isVisible());
  await ecran.waitForFunction(() => actuelle.classList.contains('attente'));
  assert.ok(await regie.locator('[data-etape=vote]').isDisabled());
  assert.match(await regie.locator('#verification').textContent(), /Lien de vote trop long/);
  await regie.evaluate((a) => { Object.assign(match.equipes[0], { site: a, qr: 'site' }); dessinerEquipes(); majOnglets(); modifie(); aller({ type: 'troupe', equipe: 0 }); }, adresse(3000));
  await ecran.waitForFunction(() => actuelle.classList.contains('troupe') && !actuelle.querySelector('figure'));
  assert.match(await equipe.locator('.bilan-qr').textContent(), /trop longue/);

  assert.deepEqual(erreurs, []);
  fin = new Promise((resoudre) => { app.process().once('exit', resoudre); });
  await app.evaluate(({ app: a }) => a.exit(0)).catch(() => {});
  await fin;
  console.log('Manipulations accidentelles contrôlées.');
})().catch((e) => { console.error(e, erreurs); process.exit(1); });
