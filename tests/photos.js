// Formats d'image, photo déjà détourée, visage repéré et même cadrage sur les cartes et le récapitulatif.
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const captures = path.join(__dirname, '..', 'captures');
fs.mkdirSync(captures, { recursive: true });

(async () => {
  const app = await _electron.launch({
    executablePath: path.resolve(process.argv[2]),
    args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-photos-'))}`],
  });
  const regie = await app.firstWindow();
  const erreurs = [];
  regie.on('pageerror', (e) => erreurs.push(String(e)));
  await regie.waitForSelector('.une', { state: 'attached' });
  await regie.click('[data-reponse=plus-tard]');
  const joueur = (i) => regie.evaluate((n) => match.equipes[0].joueurs[n], i);
  const ajouter = async (i, fichier) => {
    await app.evaluate(({ dialog }, r) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [r] }); }, fichier);
    const ligne = regie.locator('.equipe').first().locator('.joueur').nth(i);
    await ligne.locator('.nom-joueur').fill(`Personne ${i + 1}`);
    await ligne.locator('.vignette').click();
    await regie.waitForFunction((n) => match.equipes[0].joueurs[n].photo, i);
  };
  const analysee = (i) => regie.waitForFunction((n) => {
    const j = match.equipes[0].joueurs[n];
    return !detourages.has(j.id) && j[champVisage(j)] !== undefined;
  }, i, { timeout: 90000 });

  const fichiers = ['buste.bmp', 'loin.webp', 'serree.jpg', 'buste.avif'];
  for (const [i, nom] of fichiers.entries()) await ajouter(i, path.join(__dirname, 'photos', nom));
  for (const i of fichiers.keys()) await analysee(i);
  for (const [i, nom] of fichiers.entries()) {
    const j = await joueur(i);
    assert.ok(j.detouree && j.visageDetouree, `${nom} : fond retiré et visage trouvé`);
  }

  // Une photo déjà détourée garde sa découpe, et son visage est trouvé.
  const premiere = await joueur(0);
  await ajouter(4, fileURLToPath(premiere.detouree));
  await analysee(4);
  const dejaFaite = await joueur(4);
  const taille = (adresse) => regie.evaluate((a) => new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.src = a; }), adresse);
  const [avant, apres] = [await taille(premiere.detouree), await taille(dejaFaite.detouree)];
  assert.ok(avant.every((v, k) => Math.abs(v - apres[k]) <= 10), `découpe modifiée : ${avant} puis ${apres}`);
  assert.ok(Math.abs(dejaFaite.visageDetouree.t - premiere.visageDetouree.t) < 0.03);

  // Sans visage : la photo reste utilisable et on peut placer le cercle.
  await ajouter(5, path.join(__dirname, 'photos', 'sans-visage.png'));
  await analysee(5);
  const vide = await joueur(5);
  assert.equal(vide[vide.detouree && !vide.garderFond ? 'visageDetouree' : 'visagePhoto'], null);
  await regie.locator('.equipe').first().locator('.vignette').nth(5).click();
  assert.ok((await regie.locator('.reglage-visage').textContent()).includes('Aucun visage trouvé'));
  await regie.screenshot({ path: path.join(captures, 'sans-visage.png') });

  // Les visages ont la même taille d'une carte à l'autre, avec ou sans le fond.
  await regie.click('[data-mode=jouer]');
  const [ecran] = await Promise.all([app.waitForEvent('window'), regie.click('#ouvrir')]);
  await ecran.waitForFunction(() => typeof actuelle !== 'undefined' && actuelle);
  const mesurer = () => ecran.evaluate(() => [...actuelle.querySelectorAll('.portrait.cadre')].map((p) => {
    const [cadre, img] = [p.getBoundingClientRect(), p.querySelector('img').getBoundingClientRect()];
    const v = (n) => Number(p.style.getPropertyValue(n));
    return { taille: img.height * v('--vt') / cadre.height, x: (img.left + img.width * v('--vx') - cadre.left) / cadre.width, vide: img.bottom < cadre.bottom - 1, couvert: img.left < cadre.left + 1 && img.right > cadre.right - 1 && img.top < cadre.top + 1 };
  }));
  await regie.evaluate(() => aller({ type: 'annonce', etoile: 1 }));
  await ecran.waitForFunction(() => actuelle.querySelectorAll('.portrait.cadre').length === 5);
  await ecran.waitForTimeout(3000);
  await ecran.screenshot({ path: path.join(captures, 'cadrage.png') });
  for (const m of await mesurer()) assert.ok(m.taille > 0.29 && m.taille < 0.39 && Math.abs(m.x - 0.5) < 0.01 && !m.vide, JSON.stringify(m));

  await regie.evaluate(() => { for (const j of match.equipes[0].joueurs) j.garderFond = true; modifie(); chercherVisages(); });
  await ecran.waitForFunction(() => actuelle.querySelectorAll('.portrait.cadre img:not(.detouree)').length >= 4);
  await ecran.waitForTimeout(3000);
  await ecran.screenshot({ path: path.join(captures, 'cadrage-fond.png') });
  for (const m of await mesurer()) assert.ok(m.couvert && !m.vide && m.taille > 0.29, JSON.stringify(m));

  // Récapitulatif : visages, photo avec son fond et personne sans photo.
  await regie.evaluate(() => {
    const [un, deux] = match.equipes;
    un.joueurs.forEach((j, i) => { j.garderFond = i === 1; });
    deux.joueurs[0].nom = 'Inès Moreau';
    match.etoiles[0].joueur = deux.joueurs[0].id;
    match.etoiles[1].joueur = un.joueurs[1].id;
    match.etoiles[2].joueur = un.joueurs[2].id;
    dessinerEtoiles();
    modifie();
    aller({ type: 'toutes' });
  });
  await ecran.waitForFunction(() => actuelle.classList.contains('toutes') && actuelle.querySelectorAll('.bande .cadre').length === 2);
  await ecran.waitForTimeout(2500);
  await ecran.screenshot({ path: path.join(captures, 'recapitulatif.png') });
  assert.deepEqual(erreurs, []);
  await app.close();
  console.log('Photos contrôlées.');
})().catch((e) => { console.error(e); process.exit(1); });
