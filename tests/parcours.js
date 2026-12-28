// Parcours complet sur le logiciel installé : node tests/parcours.js <exécutable>
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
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

const jouer = (regie) => regie.click('[data-mode=jouer]');
async function onglet(regie, cle) {
  const sorte = cle.replace(/\d$/, '');
  await regie.click(`[data-mode=${sorte === 'etoile' ? 'jouer' : 'preparer'}]`);
  if (sorte !== 'etoile') await regie.click(`[data-onglet="${sorte === 'equipe' ? 'equipes' : cle}"]`);
  if (cle !== sorte) await regie.click(`[data-onglet="${cle}"]`);
  const avancees = regie.locator('.options-avancees:not([open]) > summary:visible');
  if (await avancees.count()) await avancees.click();
}

async function lancer(profil) {
  const app = await _electron.launch({ executablePath: executable, args: [...options, `--user-data-dir=${path.join(travail, profil)}`] });
  const regie = await app.firstWindow();
  surveiller(regie);
  await regie.waitForSelector('.une', { state: 'attached' });
  await regie.click('[data-reponse=plus-tard]');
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
    await onglet(regie, `equipe${n}`);
    for (const [i, nom] of noms.entries()) await regie.locator('.equipe').nth(n).locator('.nom-joueur').nth(i).fill(nom);
  }
  // Ordre des personnes : à la souris, au clavier, puis par numéro.
  const ordre = () => regie.evaluate(() => match.equipes[1].joueurs.map((j) => j.nom).filter(Boolean).map((n) => n.split(' ')[0]).join(' '));
  const poignee = (i) => regie.locator('.equipe').nth(1).locator('.poignee').nth(i);
  const [de, vers] = [await poignee(0).boundingBox(), await poignee(2).boundingBox()];
  await regie.mouse.move(de.x + 9, de.y + 23);
  await regie.mouse.down();
  await regie.mouse.move(de.x + 9, vers.y + 10, { steps: 6 });
  await regie.mouse.move(de.x + 9, vers.y + 40, { steps: 4 });
  await regie.mouse.up();
  assert.equal(await ordre(), 'Noé Inès Camille', 'la personne suit la souris');
  await poignee(2).press('ArrowUp');
  await regie.keyboard.press('ArrowUp');
  assert.equal(await ordre(), 'Camille Noé Inès', 'la personne monte au clavier');
  const numeros = regie.locator('.equipe').nth(1).locator('.joueur input.numero');
  await numeros.nth(0).fill('12');
  await numeros.nth(1).fill('3');
  await regie.locator('.equipe').nth(1).getByText('Trier par numéro').click();
  assert.equal(await ordre(), 'Noé Camille Inès', 'tri par numéro, sans numéro à la fin');
  await regie.click('#annuler');
  assert.equal(await ordre(), 'Camille Noé Inès', 'le tri s\'annule');
  await numeros.nth(0).fill('');
  await numeros.nth(1).fill('');
  await repondre(app, path.resolve(__dirname, 'logo.png'));
  await regie.locator('.equipe').nth(1).getByText("Ajouter le logo de l'équipe").click();
  await regie.waitForSelector('.equipe:nth-child(2) .rangee img');
  await regie.waitForSelector('#palette .pastilles .pastille[title^="Couleur du logo"]');
  await regie.screenshot({ path: path.join(captures, 'couleurs.png') });
  const duLogo = regie.locator('#palette .pastille[title^="Couleur du logo"]').first();
  const attendue = (await duLogo.getAttribute('title')).slice(-7);
  await duLogo.click();
  assert.equal(await regie.evaluate(() => match.equipes[1].couleur), attendue, 'la couleur du logo est prise');
  await regie.locator('.equipe .nom .couleur').nth(1).click();
  await regie.locator('#palette .pastille[title="Bleu"]').click();
  assert.equal(await regie.evaluate(() => match.equipes[1].couleur), '#1450a3', 'une couleur prête est prise');
  // Fond des cartes : celui de l'équipe, une autre couleur pour une personne, puis pour toute l'équipe.
  const fonds = () => regie.evaluate(() => match.equipes[1].joueurs.slice(0, 3).map((j) => j.fondCarte).join(' '));
  const carres = regie.locator('.equipe').nth(1).locator('.fond-carte');
  const portrait = regie.frameLocator('#apercu').locator('.carte .portrait').first();
  const peint = (e, attendu) => regie.waitForFunction(([x, c]) => getComputedStyle(x).backgroundColor === c, [e, attendu], { timeout: 5000 });
  assert.equal(await fonds(), '  ', 'au départ, les cartes suivent la couleur de l\'équipe');
  await peint(await carres.first().elementHandle(), 'rgb(53, 105, 176)');
  await carres.first().click();
  assert.equal(await regie.getByText("Reprendre la couleur de l'équipe").count(), 0, 'rien à reprendre au départ');
  await regie.locator('#palette .pastille[title="Jaune"]').click();
  assert.equal(await fonds(), '#ffd84a  ', 'une seule carte change');
  await regie.waitForFunction(() => { const c = document.getElementById('apercu').contentDocument.querySelector('.carte .portrait'); return c && getComputedStyle(c).backgroundColor === 'rgb(255, 216, 74)'; });
  assert.equal(await portrait.evaluate((e) => getComputedStyle(e).color), 'rgb(21, 23, 26)', 'le texte reste lisible sur un fond clair');
  await regie.screenshot({ path: path.join(captures, 'fond-carte.png') });
  await carres.first().click();
  await regie.screenshot({ path: path.join(captures, 'fond-carte-palette.png') });
  await regie.getByText("Même fond pour toute l'équipe").click();
  assert.equal(await fonds(), '#ffd84a #ffd84a #ffd84a', 'toute l\'équipe change');
  await regie.click('#annuler');
  assert.equal(await fonds(), '#ffd84a  ', 'le changement s\'annule');
  await carres.first().click();
  await regie.getByText("Reprendre la couleur de l'équipe").click();
  assert.equal(await fonds(), '  ', 'la carte reprend la couleur de l\'équipe');
  await onglet(regie, 'apparence');
  await regie.locator('#tailles-logos input').fill('180');
  assert.equal(await regie.evaluate(() => match.equipes[1].tailleLogo), 1.8, 'la taille du logo est réglée');
  await onglet(regie, 'ceremonie');
  await repondre(app, path.resolve(__dirname, 'logo.png'));
  await regie.click('#logo');
  await onglet(regie, 'apparence');
  await regie.locator('#tailles-logos input').first().fill('150');
  await regie.waitForTimeout(700);
  await regie.screenshot({ path: path.join(captures, 'taille-logos.png') });
  await onglet(regie, 'ceremonie');
  await regie.screenshot({ path: path.join(captures, 'ceremonie.png') });
  await regie.click('#logo-retirer');
  await onglet(regie, 'equipe1');
  await repondre(app, path.resolve(__dirname, 'photo.png'));
  await regie.locator('.equipe').nth(1).locator('.vignette').first().click();
  await regie.waitForFunction(() => match.equipes[1].joueurs[0].detouree || match.equipes[1].joueurs[0].garderFond, null, { timeout: 90000 });
  assert.ok(await regie.evaluate(() => match.equipes[1].joueurs[0].detouree), 'le fond de la photo est retiré');
  await regie.waitForFunction(() => match.equipes[1].joueurs[0].visageDetouree);
  const placeVisage = await regie.evaluate(() => match.equipes[1].joueurs[0].visageDetouree);
  assert.ok(Math.abs(placeVisage.x - 0.59) < 0.06 && placeVisage.y < 0.3 && placeVisage.t > 0.15 && placeVisage.t < 0.3, `visage mal placé : ${JSON.stringify(placeVisage)}`);
  await regie.locator('.equipe:visible .vignette').first().click();
  await regie.locator('.photo-visage').click({ position: { x: 20, y: 120 } });
  assert.ok(await regie.evaluate((y) => match.equipes[1].joueurs[0].visageDetouree.y > y + 0.2, placeVisage.y), 'le cercle se déplace à la main');
  await regie.evaluate((v) => { match.equipes[1].joueurs[0].visageDetouree = v; dessinerEquipes(); modifie(); }, placeVisage);
  await regie.screenshot({ path: path.join(captures, 'visage.png') });
  await onglet(regie, 'vote');
  await regie.locator('.lien').fill('forms.gle/exemple');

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
  await regie.screenshot({ path: path.join(captures, 'onglets-debut.png') });
  await onglet(regie, 'projection');
  await regie.click('#reperer');
  await regie.screenshot({ path: path.join(captures, 'projection.png') });
  await regie.keyboard.press('PageDown');
  await regie.waitForFunction(() => scene.type === 'attente' && !document.querySelector('#message').hidden);
  // Dans les réglages, l'aperçu suit la rubrique et le champ modifié ; le public ne voit rien changer.
  const previsu = regie.frames().find((f) => f.url().includes('public.html'));
  const apercuMontre = async (classe, texte = '') => {
    await previsu.waitForFunction(([c, t]) => actuelle.classList.contains(c) && actuelle.textContent.includes(t), [classe, texte]);
    assert.ok(await regie.locator('#annotation').isVisible(), "l'aperçu est annoté");
    assert.ok(await ecran.evaluate(() => actuelle.classList.contains('attente')), "l'écran du public ne change pas");
  };
  assert.ok(await regie.locator('#annotation').isHidden(), 'en projection, l\'aperçu montre l\'écran du public');
  await onglet(regie, 'equipe0');
  await apercuMontre('formation', 'Marie');
  await regie.screenshot({ path: path.join(captures, 'previsualisation-equipe.png') });
  await regie.click('[data-vue=personne]');
  await regie.locator('.equipe').nth(0).locator('.nom-joueur').nth(1).fill('Karim Benali-Roy');
  await apercuMontre('revelation', 'Benali-Roy');
  await regie.locator('.equipe').nth(0).locator('.nom-joueur').nth(1).fill('Karim Benali');
  await regie.click('[data-vue=equipe]');
  await onglet(regie, 'equipe1');
  await apercuMontre('formation', 'Camille');
  const siteOuvert = regie.locator('.equipe').nth(1).locator('details').filter({ hasText: 'Site web, réseaux' });
  await siteOuvert.locator('summary').click();
  await apercuMontre('troupe', 'exemple.fr');
  await siteOuvert.locator('summary').click();
  await onglet(regie, 'ceremonie');
  await regie.locator('#titre').fill('Finale');
  await apercuMontre('attente', 'Finale');
  await regie.click('[data-vue=toutes]');
  await apercuMontre('toutes');
  assert.ok(await regie.evaluate(() => match.etoiles.every((e) => !e.joueur)), "les gagnants d'exemple restent dans l'aperçu");
  await regie.locator('#titre').fill('');
  await onglet(regie, 'vote');
  await apercuMontre('vote');
  await regie.locator('[data-texte=texteFinVote]').fill('Le vote est clos');
  await apercuMontre('clos', 'Le vote est clos');
  await regie.locator('[data-texte=texteAvantVote]').fill('À vos téléphones');
  await apercuMontre('avant-vote', 'À vos téléphones');
  await regie.screenshot({ path: path.join(captures, 'previsualisation-vote.png') });
  await onglet(regie, 'apparence');
  await regie.click('#essayer');
  await previsu.waitForFunction(() => actuelle.classList.contains('anime'));
  await apercuMontre('formation');
  await regie.waitForTimeout(3000);
  await regie.screenshot({ path: path.join(captures, 'previsualisation-apparence.png') });
  // La vitesse règle toutes les animations de passage, et seulement elles.
  await regie.locator('#vitesse').fill('50');
  assert.equal(await regie.evaluate(() => match.vitesse), 0.5);
  await previsu.waitForFunction(() => actuelle.classList.contains('attente'));
  await previsu.waitForFunction(() => {
    const passages = actuelle.getAnimations({ subtree: true });
    return actuelle.classList.contains('formation') && passages.length > 0 && passages.every((a) => a.playbackRate === 0.5);
  });
  await regie.screenshot({ path: path.join(captures, 'vitesse.png') });
  await regie.locator('#vitesse').fill('100');
  await regie.click('#essayer-annulation');
  await previsu.waitForFunction(() => effetEnCours);
  await jouer(regie);
  assert.ok(await regie.locator('#annotation').isHidden(), "en affichage, l'aperçu montre l'écran du public");
  await previsu.waitForFunction(() => actuelle.classList.contains('attente'));
  await suivant('ouverture', '1-ouverture');
  await suivant('formation', '2-equipe');
  const largeur = () => regie.evaluate(() => document.getElementById('cadre').clientWidth);
  const avant = await largeur();
  await regie.click('#replier');
  await regie.waitForFunction((l) => document.getElementById('cadre').clientWidth > l, avant);
  assert.ok(!await regie.locator('#etapes').isVisible(), 'le déroulé se replie');
  assert.ok(!await regie.locator('.reglages').isVisible(), 'aucun réglage pendant la remise');
  await regie.screenshot({ path: path.join(captures, 'deroule-replie.png') });
  await regie.click('#replier');
  await regie.locator('.une').nth(0).locator('.choix').nth(1).click();
  await ecran.waitForFunction(() => actuelle.classList.contains('designation'));
  await regie.click('#annuler-direct');
  await ecran.waitForFunction(() => actuelle.classList.contains('formation') && !actuelle.classList.contains('designation'));
  // Avant leur entrée, les cartes attendent entièrement hors de l'écran, sur une ou deux rangées.
  // La photo n'est pas mesurée : ce qui dépasse de son cadre est coupé.
  const visibles = await ecran.evaluate(() => {
    const { match, scene } = dernier;
    const vues = [];
    for (const apparition of ['montee', 'glissade', 'rebond']) {
      for (const etoile of [scene.etoile, match.etoiles.findIndex((e) => e.de === 'public')]) {
        afficher({ match: { ...match, apparition }, scene: { type: 'annonce', etoile }, rejouer: true });
        for (const a of actuelle.getAnimations({ subtree: true })) { a.pause(); a.currentTime = 0; }
        for (const e of actuelle.querySelectorAll('.carte, .carte *:not(.portrait *)')) {
          const r = e.getBoundingClientRect();
          if (r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) vues.push(`${apparition} ${etoile} ${e.className} ${Math.round(r.top)}`);
        }
      }
    }
    afficher({ match, scene, calme: true });
    return vues;
  });
  assert.deepEqual(visibles, [], 'aucune carte ne se voit avant son entrée');
  // Chaque animation d'annulation se joue une seule fois, du début à la fin.
  const departs = await ecran.evaluate(async () => {
    const { match, scene } = dernier;
    const comptes = {};
    for (const type of Object.keys(EFFETS)) {
      afficher({ match, scene, effet: { type, texte: 'Oups !' } });
      const { couche } = effetEnCours;
      couche.addEventListener('animationstart', (e) => {
        const cle = `${type} ${e.target.className} ${e.animationName}`;
        comptes[cle] = (comptes[cle] ?? 0) + 1;
      });
      while (couche.isConnected) await new Promise((r) => setTimeout(r, 50));
    }
    afficher({ match, scene, calme: true });
    return comptes;
  });
  assert.equal(departs['carton carton carton-entre'], 1, 'le carton entre une seule fois');
  assert.equal(departs['carton rideau disparait'], 1, 'le fond du carton se retire en fondu');
  assert.deepEqual(Object.entries(departs).filter(([, n]) => n > 1), [], "aucune animation d'annulation ne recommence");
  await regie.waitForTimeout(3600);
  assert.ok(await regie.locator('#suivant').isDisabled(), "rien ne passe tant que personne n'est désigné");
  const carte = (nom) => regie.frameLocator('#apercu').locator('.scene').last().locator('.carte', { hasText: nom });
  await carte('Inès').click();
  await ecran.waitForFunction(() => actuelle.querySelector('.carte.elue')?.textContent.includes('Inès'));
  await carte('Camille').click();
  await ecran.waitForFunction(() => actuelle.querySelector('.carte.elue')?.textContent.includes('Camille'));
  await regie.waitForTimeout(1000);
  await carte('Inès').dblclick();
  await regie.waitForTimeout(500);
  assert.ok(await ecran.evaluate(() => actuelle.querySelector('.carte.elue')?.textContent.includes('Inès')), 'un double-clic désigne sans mettre en grand');
  await carte('Camille').click();
  await regie.waitForTimeout(1500);
  await regie.screenshot({ path: path.join(captures, 'regie-designation.png') });
  await carte('Camille').click();
  await ecran.waitForFunction(() => actuelle.classList.contains('revelation') && actuelle.textContent.includes('Camille'));
  await regie.waitForTimeout(2200);
  await ecran.screenshot({ path: path.join(captures, '3-etoile.png') });
  await suivant('formation', '4-autre-equipe');
  await regie.locator('.une').nth(1).locator('.choix').nth(0).click();
  await suivant('revelation', '5-etoile');
  await onglet(regie, 'vote');
  await regie.locator('[data-texte=texteVote]').fill('À vous de choisir !');
  await regie.locator('[data-texte=texteAdresse]').fill('Scannez le code');
  await regie.locator('[data-texte=texteFinVote]').fill('Merci à toutes et à tous');
  await jouer(regie);
  await suivant('avant-vote', '6-annonce-du-vote');
  assert.ok(await regie.locator('#chrono').isHidden(), "le compte à rebours n'est pas lancé par l'annonce");
  await suivant('vote', '7-vote');
  const surEcran = () => ecran.evaluate(() => actuelle.textContent);
  assert.match(await surEcran(), /À vous de choisir !.*Scannez le code/, 'les textes du vote sont repris');
  await onglet(regie, 'vote');
  await regie.locator('[data-texte=texteVote]').fill('Votez maintenant');
  await ecran.waitForFunction(() => actuelle.textContent.includes('Votez maintenant'));
  await jouer(regie);
  await regie.screenshot({ path: path.join(captures, 'chrono.png') });
  await regie.click('#terminer-vote');
  await ecran.waitForFunction(() => actuelle.classList.contains('clos'));
  assert.ok(await regie.locator('#terminer-vote').isDisabled());
  await regie.click('#prolonger');
  await ecran.waitForFunction(() => actuelle.classList.contains('vote') && !actuelle.classList.contains('clos'));
  await regie.click('#terminer-vote');
  await onglet(regie, 'vote');
  await ecran.waitForFunction(() => actuelle.classList.contains('clos') && actuelle.textContent.includes('Merci à toutes'));
  await regie.screenshot({ path: path.join(captures, 'textes-vote.png') });
  await jouer(regie);
  await regie.click('[data-etape=annonce2]');
  await regie.waitForSelector('#passer:not([hidden])');
  await regie.click('#passer');
  await ecran.waitForFunction(() => !actuelle.classList.contains('formation'));
  const etape = (cle) => regie.locator(`[data-etape="${cle}"]`);
  await etape('avant-vote').click();
  await ecran.waitForFunction(() => actuelle.classList.contains('avant-vote'));
  await etape('vote').click();
  await ecran.waitForFunction(() => actuelle.classList.contains('vote'));
  const fin = await regie.evaluate(() => scene.fin);
  await etape('vote').click();
  await etape('annonce0').click();
  await ecran.waitForFunction(() => actuelle.classList.contains('formation'));
  await etape('vote').click();
  assert.equal(await regie.evaluate(() => scene.fin), fin, 'un vote en cours ne repart pas de zéro');
  assert.equal(await etape('vote').getAttribute('aria-current'), 'step');
  assert.ok(await etape('troupe0').isDisabled(), 'une page vide ne peut pas être montrée');
  await onglet(regie, 'equipe0');
  const troupe = regie.locator('.equipe').nth(0).locator('details').filter({ hasText: 'Site web, réseaux' });
  await troupe.locator('summary').click();
  await troupe.getByLabel('Site web', { exact: true }).fill('www.exemple.fr');
  for (const [i, compte] of ['@les_rouges', 'Les Rouges officiel'].entries()) {
    await troupe.getByText('Ajouter un réseau').click();
    await troupe.getByPlaceholder('@compte').nth(i).fill(compte);
  }
  await troupe.locator('select').nth(1).selectOption('Facebook');
  const cible = () => regie.evaluate(() => cibleQr(match.equipes[0])?.adresse);
  assert.equal(await cible(), 'https://www.exemple.fr/', 'le site porte le QR code au départ');
  await troupe.locator('[type=radio]').nth(2).check();
  assert.equal(await cible(), '', "un nom avec des espaces n'est pas une adresse");
  assert.match(await troupe.locator('.bilan-qr').textContent(), /Collez l'adresse complète/);
  await troupe.locator('[type=radio]').nth(1).check();
  assert.equal(await cible(), 'https://www.instagram.com/les_rouges', 'le compte Instagram porte le QR code');
  await jouer(regie);
  await etape('troupe0').click();
  await ecran.waitForFunction(() => actuelle.querySelector('figcaption')?.textContent === 'Instagram');
  await regie.waitForTimeout(1200);
  await onglet(regie, 'equipe0');
  await troupe.locator('.bilan-qr').scrollIntoViewIfNeeded();
  await regie.screenshot({ path: path.join(captures, 'qr-troupe.png') });
  await troupe.locator('[type=radio]').last().check();
  await ecran.waitForFunction(() => !actuelle.querySelector('figure'));
  await troupe.locator('[type=radio]').nth(1).check();
  await troupe.getByLabel('Retirer cette ligne').first().click();
  assert.equal(await cible(), 'https://www.exemple.fr/', 'le site reprend le QR code quand le réseau est retiré');
  await troupe.getByLabel('Retirer cette ligne').first().click();
  await troupe.getByLabel('Site web', { exact: true }).fill('');
  await jouer(regie);
  await etape('vote').click();
  await regie.click('#secours');
  await ecran.waitForFunction(() => actuelle.classList.contains('secours'));
  await regie.click('#secours');
  await ecran.waitForFunction(() => actuelle.classList.contains('vote'));
  await regie.locator('#etapes').scrollIntoViewIfNeeded();
  await regie.screenshot({ path: path.join(captures, 'regie.png') });
  // Tout en bas, l'aperçu reste entier dans la fenêtre et se laisse encore cliquer.
  await regie.evaluate(() => { const c = document.getElementById('corps-public'); c.scrollTop = c.scrollHeight; });
  await regie.waitForFunction(() => document.getElementById('ancre').classList.contains('reduit'));
  const [apercu, zone] = await regie.evaluate(() => ['cadre', 'corps-public'].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()));
  assert.ok(apercu.top >= zone.top && apercu.bottom < zone.bottom && apercu.height > 100, "l'aperçu reste entier en bas de page");
  assert.equal(await regie.evaluate(({ x, y }) => document.elementFromPoint(x, y).id, { x: apercu.x + apercu.width / 2, y: apercu.y + apercu.height / 2 }), 'apercu');
  await regie.screenshot({ path: path.join(captures, 'apercu-reduit.png') });

  const fichier = path.join(travail, 'Match.etoiles');
  await repondre(app, fichier);
  await regie.click('#reglages-logiciel');
  await regie.waitForTimeout(100);
  await regie.screenshot({ path: path.join(captures, 'parametres.png') });
  await regie.click('#exporter');
  await regie.waitForFunction(() => document.querySelector('#message span').textContent.includes('Enregistré dans'));

  // Inverser les équipes fait suivre les étoiles remises, les pages et le déroulé ; inverser deux fois ne change rien.
  const etat = () => regie.evaluate(() => JSON.stringify([match.equipes, match.etoiles, scene, [...remises], [...vues].sort(), historique.map((h) => h.scene)]));
  const noms = () => regie.evaluate(() => etapes().map((e) => e.nom));
  const [depart, nomsDepart] = [await etat(), await noms()];
  const gagnants = await regie.evaluate(() => match.etoiles.map((e) => gagnant(match, e)?.nom));
  // Étapes désactivées : « Suivant » les saute, le déroulé ne les propose plus, et la configuration les retient.
  await onglet(regie, 'ceremonie');
  const cocher = (cle, oui) => regie.locator(`[data-reglage-etape="${cle}"]`).setChecked(oui);
  await cocher('etoile-public', false);
  await previsu.waitForFunction(() => actuelle.classList.contains('formation') && actuelle.textContent.includes('public'));
  assert.ok(await regie.locator('[data-reglage-etape="grand-public"]').isDisabled(), 'pas de mise en grand sans étoile');
  for (const cle of ['ouverture', 'grand-0', 'vote']) await cocher(cle, false);
  await regie.screenshot({ path: path.join(captures, 'etapes.png') });
  const chemin = () => regie.evaluate(() => {
    const [avant, avantFilage] = [scene, filage];
    if (!avantFilage) changerFilage(true);
    const suite = [];
    while (suite.length < 40) {
      const s = suivante();
      if (s) aller(s); else if (designableAuHasard().length) designerAuHasard(); else break;
      suite.push(cleEtape(scene) + (scene.choisi ? '!' : ''));
    }
    const proposees = [...document.querySelectorAll('#etapes [data-etape]')].map((b) => b.dataset.etape);
    const etoilesVues = document.querySelectorAll('#onglets-etoiles button').length;
    changerFilage(false);
    return { suite, proposees, etoilesVues };
  });
  assert.deepEqual(await chemin(), {
    suite: ['annonce0', 'annonce0!', 'annonce1', 'annonce1!', 'revelation1', 'avant-vote', 'toutes'],
    proposees: ['attente', 'annonce0', 'annonce1', 'revelation1', 'avant-vote', 'troupe0', 'troupe1', 'toutes'],
    etoilesVues: 2,
  });
  await onglet(regie, 'ceremonie');
  await cocher('vote', true);
  await cocher('avant-vote', false);
  await cocher('toutes', false);
  await cocher('etoile-0', false);
  assert.deepEqual((await chemin()).suite, ['annonce1', 'annonce1!', 'revelation1', 'vote']);
  await regie.evaluate(() => inverserEquipes());
  assert.deepEqual(await regie.evaluate(() => [...match.etapesMasquees].sort()), ['avant-vote', 'etoile-1', 'etoile-public', 'grand-1', 'ouverture', 'toutes'], 'les étapes suivent leur équipe');
  await regie.evaluate((avant) => { inverserEquipes(); match.etapesMasquees = []; [match.equipes, match.etoiles] = JSON.parse(avant); dessinerEtoiles(); modifie(); }, depart);
  // Sans écran d'attente, la remise commence, et recommence, sur la première étape gardée.
  await onglet(regie, 'ceremonie');
  await regie.evaluate(() => { recommencer(); modifie(); });
  await cocher('attente', false);
  await ecran.waitForFunction(() => actuelle.classList.contains('ouverture'));
  await regie.screenshot({ path: path.join(captures, 'sans-attente.png') });
  const sansAttente = await chemin();
  assert.equal(sansAttente.proposees[0], 'ouverture');
  assert.equal(sansAttente.suite[0], 'annonce0');
  assert.equal(await regie.evaluate(() => scene.type), 'ouverture', 'le filage finit sur la première étape');
  await onglet(regie, 'ceremonie');
  await cocher('ouverture', false);
  await ecran.waitForFunction(() => actuelle.classList.contains('formation'));
  assert.equal((await chemin()).suite[0], 'annonce0!');
  // Tout est décoché : le vote ne démarre pas tout seul, l'écran d'attente reste le dernier recours.
  assert.deepEqual(await regie.evaluate(() => {
    const [avant, texte] = [match.etapesMasquees, JSON.stringify([match.etoiles, match.vote])];
    match.etapesMasquees = etapesReglables().map((e) => e.cle).filter((c) => c !== 'vote');
    match.vote = 'forms.gle/exemple';
    recommencer();
    const vote = scene.type;
    match.etapesMasquees = etapesReglables().map((e) => e.cle);
    recommencer();
    const rien = scene.type;
    match.etapesMasquees = avant;
    [match.etoiles, match.vote] = JSON.parse(texte);
    recommencer();
    modifie();
    return [vote, rien, scene.type];
  }), ['attente', 'attente', 'annonce']);
  await onglet(regie, 'ceremonie');
  await cocher('ouverture', true);
  await cocher('attente', true);
  await ecran.waitForFunction(() => actuelle.classList.contains('attente'));
  // Fin de la remise : trois écrans au choix après le récapitulatif, dans l'ordre demandé.
  await onglet(regie, 'ceremonie');
  assert.deepEqual(await regie.locator('#fin-remise option').allTextContents(), ['Liens et réseaux des deux équipes', 'Message personnalisé', 'Écran vide, avec le fond du thème', 'Écran noir', "Pas d'écran de fin"]);
  assert.equal((await chemin()).suite.at(-1), 'toutes', 'sans écran de fin, le récapitulatif est le dernier');
  await onglet(regie, 'ceremonie');
  await regie.locator('#fin-remise').selectOption('liens');
  await previsu.waitForFunction(() => actuelle.classList.contains('liens') && actuelle.textContent.includes('exemple.fr'));
  assert.equal((await chemin()).suite.at(-1), 'toutes', 'sans aucun lien, cet écran est sauté');
  await regie.evaluate(() => { match.equipes[0].site = 'www.rouges.fr'; match.equipes[1].reseaux = [{ reseau: 'Instagram', compte: 'lesbleus' }]; modifie(); });
  const avecFin = await chemin();
  assert.deepEqual(avecFin.suite.slice(-2), ['toutes', 'fin']);
  assert.equal(avecFin.proposees.at(-1), 'fin');
  await regie.evaluate(() => aller({ type: 'fin' }));
  await ecran.waitForFunction(() => actuelle.classList.contains('liens') && /rouges\.fr.*@lesbleus/.test(actuelle.textContent));
  await regie.waitForTimeout(1200);
  await ecran.screenshot({ path: path.join(captures, 'fin-liens.png') });
  await onglet(regie, 'ceremonie');
  await regie.locator('#fin-remise').selectOption('message');
  await regie.locator('[data-texte=texteFin]').fill('À bientôt !');
  await ecran.waitForFunction(() => actuelle.classList.contains('message') && actuelle.textContent.includes('À bientôt !'));
  await regie.waitForTimeout(600);
  await regie.screenshot({ path: path.join(captures, 'fin-reglage.png') });
  // L'écran vide garde le fond du thème, l'écran noir n'en montre rien : ni couleur, ni image, ni décor.
  const fond = (fin, texte) => ecran.waitForFunction(([f, t]) => {
    const [s, decor] = [getComputedStyle(actuelle), actuelle.querySelector(':scope > .decor')];
    return actuelle.classList.contains(f) && actuelle.children.length === (decor ? 1 : 0) && t === [s.backgroundColor, s.backgroundImage !== 'none', Boolean(decor)].join(' ');
  }, [fin, texte]);
  const essaiFond = '#123456';
  const image = await regie.evaluate(() => match.equipes[1].logo);
  for (const theme of [{ decor: 'aucun', image: '' }, { decor: 'aucun', image }, { decor: await regie.evaluate(() => THEMES_IMPROJECTOR[0].decor), image: '' }]) {
    await regie.evaluate((t) => { match.theme = { ...match.theme, ...t }; modifie(); }, { ...theme, fond: essaiFond });
    await regie.locator('#fin-remise').selectOption('vide');
    await fond('vide', `rgb(18, 52, 86) ${Boolean(theme.image)} ${theme.decor !== 'aucun'}`);
    await regie.locator('#fin-remise').selectOption('noir');
    await fond('noir', 'rgb(0, 0, 0) false false');
  }
  // Un fond animé bouge vraiment, continue d'un écran à l'autre et s'arrête avec sa case.
  await regie.evaluate(() => { match.fin = 'vide'; prendreTheme({ ...THEMES_IMPROJECTOR[0] }); });
  await onglet(regie, 'apparence');
  const couches = () => ecran.evaluate(() => [...actuelle.querySelectorAll('.decor i')].map((c) => getComputedStyle(c).transform).join());
  const heure = () => ecran.evaluate(() => actuelle.querySelector('.decor i').getAnimations()[0].currentTime);
  await ecran.waitForFunction(() => actuelle.querySelector('.decor.mobile'));
  const [placeAvant, heureAvant] = [await couches(), await heure()];
  await regie.waitForTimeout(500);
  assert.notEqual(await couches(), placeAvant, 'le fond bouge');
  await regie.evaluate(() => modifie());
  await regie.waitForTimeout(500);
  assert.ok(await heure() > heureAvant, 'le fond ne repart pas du début');
  // Les curseurs changent vitesse, ampleur et luminosité, puis reviennent aux valeurs de départ.
  const fondLu = () => ecran.evaluate(() => { const d = actuelle.querySelector('.decor'); const c = d.querySelector('i').style; return [parseFloat(c.getPropertyValue('--balancement')), Math.abs(parseFloat(c.getPropertyValue('--a').slice(11)) - parseFloat(c.getPropertyValue('--de').slice(11))), d.style.filter]; });
  const [duree, course] = await fondLu();
  for (const [cle, v] of [['vitesseFond', 200], ['ampleurFond', 50], ['lumiereFond', 150]]) await regie.locator(`#${cle}`).fill(String(v));
  await ecran.waitForFunction(() => actuelle.querySelector('.decor').style.filter === 'brightness(1.5)');
  const regle = await fondLu();
  assert.ok(Math.abs(regle[0] - duree / 2) < 0.01 && Math.abs(regle[1] - course / 2) < 0.01, 'vitesse et ampleur suivent les curseurs');
  await regie.getByText("Revenir aux réglages d'Improjector").click();
  await ecran.waitForFunction(() => !actuelle.querySelector('.decor').style.filter);
  assert.deepEqual((await fondLu()).slice(0, 2), [duree, course], 'retour aux réglages de départ');
  await regie.uncheck('#animer-fond');
  await ecran.waitForFunction(() => actuelle.querySelector('.decor:not(.mobile)'));
  const fixe = await couches();
  await regie.waitForTimeout(300);
  assert.equal(await couches(), fixe, 'le fond est arrêté');
  await regie.check('#animer-fond');
  await onglet(regie, 'ceremonie');
  await regie.evaluate(() => { match.theme = { ...THEMES[0] }; modifie(); });
  await regie.locator('#fin-remise').selectOption('aucune');
  await ecran.waitForFunction(() => actuelle.classList.contains('toutes'));
  await regie.evaluate((avant) => { [match.equipes, match.etoiles] = JSON.parse(avant); recommencer(); modifie(); }, depart);
  // Vérification avant match : effectifs, équilibre, photos, écran.
  await onglet(regie, 'verifier');
  const points = () => regie.locator('#verification .attention').allTextContents();
  // Au survol de « Réglages » : le nombre de points à vérifier, rien quand tout est prêt.
  const infobulle = (nombre) => regie.evaluate((n) => {
    const vraies = verifications;
    if (n !== undefined) verifications = () => Array.from({ length: n }, () => ({ bon: false }));
    majModes();
    const bouton = document.querySelector('[data-mode=preparer]');
    const vue = [bouton.title, bouton.querySelector('.points')?.textContent];
    verifications = vraies;
    majModes();
    return vue;
  }, nombre);
  const [bulle, compte] = await infobulle();
  assert.ok(compte > 1 && bulle.startsWith(`${compte} paramètres nécessitent une vérification`), `infobulle : ${bulle}`);
  assert.match((await infobulle(1))[0], /^1 paramètre nécessite/);
  assert.equal((await infobulle(0))[0], '');
  assert.ok((await points()).some((t) => /3 joueureuses.*Effectif inhabituel/.test(t)), 'moins de 5 personnes : effectif inhabituel');
  assert.ok((await points()).some((t) => t.includes('Photo manquante : Marie Tremblay, Karim Benali et Zoé Petit')));
  assert.ok(!(await points()).some((t) => /déséquilibrées|non affiché/.test(t)));
  await regie.evaluate(() => { match.equipes[0].joueurs[2].nom = ''; modifie(); });
  assert.ok((await points()).some((t) => t.includes('Équipes déséquilibrées : 2 contre 3')));
  await regie.evaluate(() => { match.equipes[0].joueurs = Array.from({ length: 7 }, (_, i) => ({ ...joueurVide(), nom: `Personne ${i}` })); modifie(); });
  assert.ok((await points()).some((t) => /7 joueureuses.*Effectif inhabituel/.test(t)), 'plus de 6 personnes : effectif inhabituel');
  await regie.evaluate((avant) => { [match.equipes, match.etoiles] = JSON.parse(avant); modifie(); }, depart);
  await regie.waitForTimeout(300);
  await regie.screenshot({ path: path.join(captures, 'avant-match.png') });

  // Filage : toute la cérémonie au seul bouton « Suivant », sans toucher aux vraies étoiles, même sur le disque.
  await regie.click('#filer');
  assert.ok(await regie.locator('#filage').isVisible() && await regie.locator('#suivant').isVisible(), 'le filage ouvre le mode de la remise');
  assert.deepEqual(await regie.evaluate(() => [scene.type, match.etoiles.some((_, i) => remise(i))]), ['attente', false]);
  const suite = [];
  while (await regie.locator('#suivant').isEnabled() && suite.length < 40) {
    await regie.click('#suivant');
    suite.push(await regie.evaluate(() => scene.type));
  }
  assert.equal(suite.at(-1), 'toutes', 'le filage va jusqu\'au bout');
  assert.equal(suite.filter((t) => t === 'revelation').length, 3);
  await regie.waitForTimeout(1500);
  await regie.screenshot({ path: path.join(captures, 'filage.png') });
  const garde = await regie.evaluate(() => pont.lire());
  assert.deepEqual(garde.etoiles, JSON.parse(depart)[1], 'les fausses étoiles ne sont jamais enregistrées');
  await onglet(regie, 'ceremonie');
  await regie.click('#effacer');
  await onglet(regie, 'equipe0');
  await regie.locator('#inverser').click();
  await regie.locator('#inverser').click();
  await regie.click('#finir-filage');
  assert.deepEqual(await regie.evaluate(() => [scene.type, remises.size, historique.length]), ['attente', 0, 0]);
  assert.deepEqual(JSON.parse(await etat()).slice(0, 2), JSON.parse(depart).slice(0, 2), 'les vraies étoiles reviennent intactes');
  assert.ok(await regie.locator('#message button').isHidden(), "aucun « Annuler » ne ramène de fausses étoiles");

  await onglet(regie, 'equipe0');
  await regie.locator('#inverser').click();
  assert.deepEqual(await regie.locator('#onglets-equipes button').allTextContents(), ['Bleus', 'Rouges']);
  assert.deepEqual(await regie.evaluate(() => match.etoiles.map((e) => gagnant(match, e)?.nom)), [gagnants[1], gagnants[0], gagnants[2]], 'chaque étoile remise suit son équipe');
  const inverses = await noms();
  assert.deepEqual([inverses[2], inverses[4]], ['Étoile remise par les Bleus', 'Étoile remise par les Rouges']);
  assert.deepEqual(inverses.filter((n) => n.startsWith('Page')), ['Page des Bleus', 'Page des Rouges']);
  await regie.evaluate(() => allerEtape({ type: 'attente' }));
  await ecran.waitForFunction(() => actuelle.classList.contains('attente') && actuelle.querySelector('.camp').textContent.includes('Bleus'));
  await regie.waitForTimeout(1200);
  await regie.screenshot({ path: path.join(captures, 'ordre-equipes.png') });
  await regie.locator('#inverser').click();
  assert.deepEqual(await noms(), nomsDepart);
  assert.deepEqual(JSON.parse(await etat()).slice(0, 2), JSON.parse(depart).slice(0, 2), 'inverser deux fois ne change rien');
  await app.close();

  ({ app, regie } = await lancer('deux'));
  await repondre(app, fichier);
  await regie.click('#reglages-logiciel');
  await regie.click('#importer');
  await regie.waitForFunction(() => match.equipes[1].joueurs[0].nom === 'Camille Lefèvre' && match.texteFinVote === 'Merci à toutes et à tous');
  await regie.waitForFunction(() => [...document.querySelectorAll('.vignette img, .equipe .rangee img')].length === 2
    && [...document.querySelectorAll('.vignette img, .equipe .rangee img')].every((i) => i.naturalWidth > 0));
  await app.close();
  assert.deepEqual(erreurs, []);
  console.log('Parcours complet réussi.');
})().catch((e) => { console.error(e, erreurs); process.exit(1); });
