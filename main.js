const { app, BrowserWindow, Menu, dialog, ipcMain, powerSaveBlocker, screen } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const configuration = require('./configuration');
const detourage = require('./detourage');
const fichier = require('./fichier');
const miseAJour = require('./mise-a-jour');

const MAC = process.platform === 'darwin';
let regie = null;
let ecranPublic = null;
let enQuittant = false;
let sansReponse = null;
let ecranChoisi = null;
let dernierEnvoi = null;
let veille = null;
let demandeActive = false;
let place = null; // l'écran où se trouve l'écran public
let repli = null; // l'écran perdu en pleine projection, en attendant son retour
let regieSur = null; // l'écran de la régie avant un débranchement

const dossier = () => app.getPath('userData');
const fichierMatch = () => path.join(dossier(), 'match.json');
const dossierImages = () => path.join(dossier(), 'images');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  if (!regie) return;
  if (regie.isMinimized()) regie.restore();
  regie.focus();
});

const ecranDeLaRegie = () => screen.getDisplayMatching(regie.getBounds());

function positionPar(rapport, e) {
  const [a, b] = [rapport.bounds, e.bounds];
  if (b.x >= a.x + a.width) return 'à droite';
  if (b.x + b.width <= a.x) return 'à gauche';
  if (b.y >= a.y + a.height) return 'en dessous';
  if (b.y + b.height <= a.y) return 'au-dessus';
  return '';
}

function listeEcrans() {
  const deLaRegie = ecranDeLaRegie();
  return screen.getAllDisplays().map((e, i) => ({
    id: e.id,
    numero: i + 1,
    nom: e.label || 'Écran',
    largeur: e.size.width,
    hauteur: e.size.height,
    regie: e.id === deLaRegie.id,
    position: positionPar(deLaRegie, e),
  }));
}

// L'écran choisi s'il est branché, sinon le premier qui n'affiche pas la régie.
// null : dans une fenêtre, pour ne jamais recouvrir la régie sans qu'on l'ait demandé.
function ecranCible() {
  if (repli || ecranChoisi === 'fenetre') return null;
  const ecrans = screen.getAllDisplays();
  return ecrans.find((e) => e.id === ecranChoisi) || ecrans.find((e) => e.id !== ecranDeLaRegie().id) || null;
}

function informer() {
  if (!regie || regie.isDestroyed()) return;
  const cible = ecranCible();
  const ecrans = listeEcrans();
  regie.webContents.send('ecrans', {
    ecrans,
    cible: cible ? cible.id : null,
    absent: typeof ecranChoisi === 'number' && !ecrans.some((e) => e.id === ecranChoisi),
    ouvert: Boolean(ecranPublic),
    repli,
  });
}

const fichierReglages = () => path.join(dossier(), 'reglages.json');
let dossierPhotos = null;
function lireReglages() {
  let lus = null;
  try { lus = JSON.parse(fs.readFileSync(fichierReglages(), 'utf8')); } catch {}
  ecranChoisi = lus?.ecran ?? null;
  dossierPhotos = typeof lus?.dossierPhotos === 'string' ? lus.dossierPhotos : null;
}
function garderReglages() {
  try { fs.writeFileSync(fichierReglages(), JSON.stringify({ ecran: ecranChoisi, dossierPhotos })); } catch {}
}

// Un grand numéro sur chaque écran, le même que dans la liste.
let reperes = [];
function repererEcrans() {
  reperes.forEach((f) => { if (!f.isDestroyed()) f.destroy(); });
  reperes = screen.getAllDisplays().map((e, i) => {
    const cote = Math.round(Math.min(e.bounds.width, e.bounds.height) * 0.45);
    const f = new BrowserWindow({
      x: Math.round(e.bounds.x + (e.bounds.width - cote) / 2), y: Math.round(e.bounds.y + (e.bounds.height - cote) / 2), width: cote, height: cote,
      title: 'Repère', frame: false, resizable: false, focusable: false, skipTaskbar: true, show: false, backgroundColor: '#eef3f4',
    });
    f.setAlwaysOnTop(true, 'screen-saver');
    f.once('ready-to-show', () => f.showInactive());
    f.loadURL(`data:text/html,<body style="margin:0;height:100vh;display:grid;place-items:center;font:900 70vh sans-serif;color:%2315171a">${i + 1}</body>`);
    setTimeout(() => { if (!f.isDestroyed()) f.destroy(); }, 3000);
    return f;
  });
}

function fermerPublic() {
  demandeActive = false;
  repli = null;
  if (ecranPublic) ecranPublic.destroy();
}

// Échap ou la croix de la fenêtre : la question est posée dans la régie, le public ne voit rien.
// Si l'écran public recouvre la régie, elle ne peut s'afficher que par-dessus.
let questionPosee = false;
async function demanderFermeture() {
  if (!ecranPublic || !regie) return;
  if (ecranCible()?.id !== ecranDeLaRegie().id) {
    if (regie.isMinimized()) regie.restore();
    regie.focus();
    regie.webContents.send('demander-fermeture');
    return;
  }
  if (questionPosee) return;
  questionPosee = true;
  const { response } = await dialog.showMessageBox(ecranPublic, {
    type: 'question', message: "Fermer l'écran public ?", detail: 'Le public ne verra plus rien.',
    buttons: ["Fermer l'écran", "Garder l'écran affiché"], defaultId: 1, cancelId: 1, noLink: true,
  });
  questionPosee = false;
  if (response === 0) fermerPublic();
}

const STABLE = 1500;
let relecture = null;
let relectureRegie = null;
function noterPlace(e, plein) {
  place = { id: e.id, numero: screen.getAllDisplays().findIndex((x) => x.id === e.id) + 1, nom: e.label || '', plein, surRegie: e.id === ecranDeLaRegie().id };
}

// Petite, en bas à droite : les commandes de la régie et l'alerte restent visibles.
function placeDeRepli() {
  const zone = ecranDeLaRegie().workArea || ecranDeLaRegie().bounds;
  return { width: 400, height: 225, x: Math.max(zone.x, zone.x + zone.width - 424), y: Math.max(zone.y, zone.y + zone.height - 289) };
}

function ouvrirPublic() {
  demandeActive = true;
  if (ecranPublic) ecranPublic.destroy();
  const cible = ecranCible();
  const options = {
    title: 'Écran public',
    backgroundColor: '#000000',
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  };
  const fenetre = cible
    ? new BrowserWindow({ ...options, ...cible.bounds, frame: false, skipTaskbar: true, enableLargerThanScreen: true })
    : new BrowserWindow({ ...options, ...(repli ? placeDeRepli() : { width: 960, height: 540 }), useContentSize: true });
  ecranPublic = fenetre;
  regieSur = ecranDeLaRegie().id;
  if (cible) noterPlace(cible, true);
  else {
    noterPlace(screen.getDisplayMatching(fenetre.getBounds()), false);
    // Windows déplace lui-même la fenêtre d'un écran débranché : sa place n'est relue qu'une fois les écrans stables.
    fenetre.on('move', () => {
      clearTimeout(relecture);
      relecture = setTimeout(() => { if (ecranPublic === fenetre && !repli) noterPlace(screen.getDisplayMatching(fenetre.getBounds()), false); }, STABLE);
    });
  }
  if (!MAC) fenetre.removeMenu();
  bloquerNavigation(fenetre);

  fenetre.once('ready-to-show', () => {
    if (cible) {
      fenetre.setBounds(cible.bounds);
      // Par-dessus la régie, l'écran public doit recevoir la touche Échap.
      if (cible.id === ecranDeLaRegie().id) fenetre.show();
      else fenetre.showInactive();
      if (MAC) fenetre.setSimpleFullScreen(true);
      else fenetre.setFullScreen(true);
    } else {
      fenetre.showInactive();
    }
  });
  fenetre.webContents.on('did-finish-load', () => {
    if (dernierEnvoi) fenetre.webContents.send('affichage', dernierEnvoi);
  });
  // Une télécommande ou un clavier doit marcher même si l'écran public a reçu le clic.
  fenetre.webContents.on('before-input-event', (evt, touche) => {
    if (touche.type !== 'keyDown') return;
    evt.preventDefault();
    // Comme dans la régie : une touche maintenue ne compte qu'une fois, et Ctrl+B n'est pas B.
    if (touche.isAutoRepeat || touche.alt) return;
    const lettre = touche.key.toUpperCase();
    if (touche.key === 'Escape') demanderFermeture();
    else if (!regie) return;
    else if (!touche.control && !touche.meta) regie.webContents.send('touche', touche.key);
    else if (lettre === 'Z' || lettre === 'S') regie.webContents.send('touche', `Ctrl+${lettre}`);
  });
  fenetre.on('close', (evt) => {
    if (enQuittant) return;
    evt.preventDefault();
    demanderFermeture();
  });
  fenetre.on('closed', () => {
    if (ecranPublic !== fenetre) return;
    ecranPublic = null;
    if (veille !== null) powerSaveBlocker.stop(veille);
    veille = null;
    informer();
  });
  if (veille === null) veille = powerSaveBlocker.start('prevent-display-sleep');
  fenetre.loadFile(path.join(__dirname, 'src', 'public.html'));
  informer();
}

function bloquerNavigation(fenetre) {
  fenetre.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fenetre.webContents.on('will-navigate', (evt) => evt.preventDefault());
}

function ouvrirRegie() {
  regie = new BrowserWindow({
    title: 'Étoiles du match',
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#1b1d1f',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  if (!MAC) regie.removeMenu();
  bloquerNavigation(regie);
  regie.loadFile(path.join(__dirname, 'src', 'regie.html'));
  regie.on('moved', () => {
    clearTimeout(relectureRegie);
    relectureRegie = setTimeout(() => { if (regie && !repli) regieSur = ecranDeLaRegie().id; }, STABLE);
    if (repli) changementEcrans();
    else informer();
  });
  // La régie décide : écran public encore affiché, modifications non enregistrées. Si elle ne répond plus, on ferme.
  regie.on('close', (evt) => {
    if (enQuittant || regie.webContents.isCrashed()) return;
    evt.preventDefault();
    if (regie.isMinimized()) regie.restore();
    clearTimeout(sansReponse);
    sansReponse = setTimeout(() => { if (regie) regie.destroy(); }, 4000);
    regie.webContents.send('demander-quitter');
  });
  regie.on('closed', () => {
    regie = null;
    fermerPublic();
    detourage.fermer();
    reperes.forEach((f) => { if (!f.isDestroyed()) f.destroy(); });
    app.quit();
  });
}

// Un écran débranché en pleine projection : l'affichage continue dans une fenêtre, jamais sur un écran que personne n'a choisi.
function changementEcrans() {
  const ecrans = screen.getAllDisplays();
  if (!demandeActive || !ecranPublic || !regie || !ecrans.length) return informer();
  const branche = (id) => ecrans.some((e) => e.id === id);
  const libre = (id) => branche(id) && id !== ecranDeLaRegie().id;
  if (repli) {
    if (repli.cause === 'fenetre' || !libre(repli.id)) return informer();
    const revenu = repli;
    repli = null;
    // L'écran choisi garde sa place dans les réglages ; ici, c'est celui qui servait vraiment qui reprend.
    if (ecranCible()?.id !== revenu.id) ecranChoisi = revenu.id;
    ouvrirPublic();
    regie.webContents.send('ecran-revenu', place.numero);
    return undefined;
  }
  const cause = !branche(place.id) ? (place.plein ? 'public' : 'fenetre')
    : place.plein && !place.surRegie && !branche(regieSur) && !libre(place.id) ? 'regie' : null;
  if (cause) {
    repli = { cause, id: place.id, numero: place.numero, nom: place.nom };
    if (regie.isMinimized()) regie.restore();
    return ouvrirPublic();
  }
  // Une fenêtre reste où elle est, sauf si l'écran attendu vient d'être branché.
  if (place.plein || ecranCible()) return ouvrirPublic();
  return informer();
}

ipcMain.on('quitter-recu', () => clearTimeout(sansReponse));
ipcMain.on('quitter', () => app.quit());

const lireTravail = () => {
  try {
    return JSON.parse(fs.readFileSync(fichierMatch(), 'utf8'));
  } catch (erreur) {
    if (erreur.code !== 'ENOENT') {
      // Fichier abîmé : on le garde de côté au lieu de l'écraser.
      try { fs.renameSync(fichierMatch(), `${fichierMatch()}.abime`); } catch {}
    }
    return null;
  }
};
ipcMain.handle('lire', lireTravail);

ipcMain.on('enregistrer', (evt, match, nonEnregistre) => {
  try {
    const provisoire = `${fichierMatch()}.tmp`;
    fs.writeFileSync(provisoire, JSON.stringify(match, null, 2));
    fs.renameSync(provisoire, fichierMatch());
    fichier.noter(match, Boolean(nonEnregistre));
    evt.returnValue = true;
  } catch {
    evt.returnValue = false;
  }
});

// Le dossier de la dernière image choisie, sinon « Images ».
// Une clé retirée ou un lecteur réseau absent peut tarder à répondre : on n'attend pas plus de 2 secondes.
async function dossierDeDepart() {
  if (dossierPhotos) {
    const present = await Promise.race([
      fs.promises.stat(dossierPhotos).then((d) => d.isDirectory(), () => false),
      new Promise((ok) => { setTimeout(ok, 2000, false); }),
    ]);
    if (present) return dossierPhotos;
  }
  try { return app.getPath('pictures'); } catch { return undefined; }
}

ipcMain.handle('choisir-image', async () => {
  const depart = await dossierDeDepart();
  const choix = await dialog.showOpenDialog(regie, {
    title: 'Choisir une image',
    defaultPath: depart,
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'avif', 'bmp', 'gif', 'svg'] }],
  });
  if (choix.canceled) return null;
  const source = choix.filePaths[0];
  dossierPhotos = path.dirname(source);
  garderReglages();
  // Copie dans l'application : la photo reste disponible si l'original est déplacé.
  return rangerImage(await fs.promises.readFile(source), path.extname(source).toLowerCase());
});

async function rangerImage(contenu, extension) {
  const nom = crypto.createHash('sha256').update(contenu).digest('hex').slice(0, 20) + extension;
  await fs.promises.mkdir(dossierImages(), { recursive: true });
  const destination = path.join(dossierImages(), nom);
  await fs.promises.writeFile(destination, contenu);
  return pathToFileURL(destination).href;
}

// Une page locale n'a pas le droit de lire les pixels d'un fichier : l'image lui est donnée en clair.
const TYPES = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.jfif': 'jpeg', '.svg': 'svg+xml' };
ipcMain.handle('lire-image', async (_evt, adresse) => {
  const source = path.join(dossierImages(), path.basename(fileURLToPath(adresse)));
  const extension = path.extname(source).toLowerCase();
  return `data:image/${TYPES[extension] || extension.slice(1)};base64,${await fs.promises.readFile(source, 'base64')}`;
});

// La photo d'origine est conservée : le détourage donne un fichier à part.
ipcMain.handle('detourer', async (_evt, adresse) => {
  const source = path.join(dossierImages(), path.basename(fileURLToPath(adresse)));
  return rangerImage(await detourage.detourer(await fs.promises.readFile(source)), '.png');
});

// Place du visage sur la photo, ou null.
ipcMain.handle('chercher-visage', async (_evt, adresse) => {
  const source = path.join(dossierImages(), path.basename(fileURLToPath(adresse)));
  return detourage.chercherVisage(await fs.promises.readFile(source));
});

const FICHIERS = {
  configuration: { format: 'etoiles-du-match', extension: 'etoiles', filtre: 'Configuration Étoiles du match', sauver: 'Enregistrer la configuration', ouvrir: 'Importer une configuration' },
  theme: { format: 'etoiles-theme', extension: 'etoiles-theme', filtre: 'Thème Étoiles du match', sauver: 'Enregistrer le thème', ouvrir: 'Importer un thème' },
};

ipcMain.handle('exporter', async (_evt, sorte, valeur, nom) => {
  const f = FICHIERS[sorte];
  const choix = await dialog.showSaveDialog(regie, {
    title: f.sauver,
    defaultPath: path.join(app.getPath('documents'), `${nom.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Match'}.${f.extension}`),
    filters: [{ name: f.filtre, extensions: [f.extension] }],
  });
  if (choix.canceled) return null;
  await configuration.exporter(choix.filePath, f.format, valeur, dossierImages());
  return path.basename(choix.filePath);
});

ipcMain.handle('importer', async (_evt, sorte) => {
  const f = FICHIERS[sorte];
  const choix = await dialog.showOpenDialog(regie, { title: f.ouvrir, properties: ['openFile'], filters: [{ name: f.filtre, extensions: [f.extension] }] });
  return choix.canceled ? null : configuration.importer(choix.filePaths[0], f.format, dossierImages());
});

ipcMain.on('afficher', (_evt, envoi) => {
  dernierEnvoi = { match: envoi.match, scene: envoi.scene };
  if (ecranPublic) ecranPublic.webContents.send('affichage', envoi);
});
ipcMain.on('ouvrir-public', () => { repli = null; ouvrirPublic(); });
ipcMain.on('fermer-public', fermerPublic);
ipcMain.on('choisir-ecran', (_evt, id) => {
  ecranChoisi = id;
  repli = null;
  garderReglages();
  if (ecranPublic) ouvrirPublic();
  else informer();
});
ipcMain.on('demander-ecrans', informer);
ipcMain.on('reperer-ecrans', repererEcrans);
ipcMain.handle('version', () => app.getVersion());
ipcMain.handle('maj-chercher', () => miseAJour.chercher());
ipcMain.handle('maj-telecharger', (evt) => miseAJour.telecharger((p) => { if (!evt.sender.isDestroyed()) evt.sender.send('maj-progression', p); }));
ipcMain.handle('maj-installer', () => {
  if (ecranPublic) throw new Error("L'écran public est ouvert");
  return miseAJour.installer();
});

function menuMac() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [
      { role: 'about', label: 'À propos' }, { type: 'separator' },
      { role: 'hide', label: 'Masquer' }, { type: 'separator' },
      { role: 'quit', label: 'Quitter' },
    ] },
    { label: 'Édition', submenu: [
      { role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' },
      { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' },
      { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' },
    ] },
    { label: 'Fenêtre', submenu: [{ role: 'minimize', label: 'Réduire' }] },
  ]));
}

app.whenReady().then(() => {
  detourage.installer();
  fichier.installer(() => regie, ipcMain, lireTravail);
  miseAJour.nettoyer();
  lireReglages();
  if (MAC) menuMac();
  ouvrirRegie();
  screen.on('display-added', changementEcrans);
  screen.on('display-removed', changementEcrans);
  screen.on('display-metrics-changed', (_evt, _ecran, quoi) => {
    // workArea change aussi quand une barre des tâches bouge : sans effet pour le public.
    if (quoi.some((q) => q === 'bounds' || q === 'scaleFactor' || q === 'rotation')) changementEcrans();
  });
});
app.on('before-quit', () => { enQuittant = true; });
app.on('window-all-closed', () => app.quit());
