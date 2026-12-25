const { app, BrowserWindow, Menu, dialog, ipcMain, powerSaveBlocker, screen } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const configuration = require('./configuration');
const detourage = require('./detourage');

const MAC = process.platform === 'darwin';
let regie = null;
let ecranPublic = null;
let ecranChoisi = null;
let dernierEnvoi = null;
let veille = null;
let demandeActive = false;

const dossier = () => app.getPath('userData');
const fichierMatch = () => path.join(dossier(), 'match.json');
const dossierImages = () => path.join(dossier(), 'images');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  if (!regie) return;
  if (regie.isMinimized()) regie.restore();
  regie.focus();
});

function listeEcrans() {
  const deLaRegie = regie ? screen.getDisplayMatching(regie.getBounds()).id : null;
  return screen.getAllDisplays().map((e, i) => ({
    id: e.id,
    nom: e.label || `Écran ${i + 1}`,
    largeur: e.size.width,
    hauteur: e.size.height,
    regie: e.id === deLaRegie,
  }));
}

// L'écran choisi s'il est branché, sinon le premier écran qui n'affiche pas la régie.
function ecranCible() {
  const deLaRegie = screen.getDisplayMatching(regie.getBounds()).id;
  const autres = screen.getAllDisplays().filter((e) => e.id !== deLaRegie);
  return autres.find((e) => e.id === ecranChoisi) || autres[0] || null;
}

function informer() {
  if (!regie || regie.isDestroyed()) return;
  const cible = ecranCible();
  regie.webContents.send('ecrans', {
    ecrans: listeEcrans(),
    cible: cible ? cible.id : null,
    ouvert: Boolean(ecranPublic),
  });
}

function fermerPublic() {
  demandeActive = false;
  if (ecranPublic) ecranPublic.destroy();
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
  // Sans deuxième écran, une simple fenêtre : la régie ne doit jamais être recouverte.
  const fenetre = cible
    ? new BrowserWindow({ ...options, ...cible.bounds, frame: false, skipTaskbar: true, enableLargerThanScreen: true })
    : new BrowserWindow({ ...options, width: 960, height: 540, useContentSize: true });
  ecranPublic = fenetre;
  if (!MAC) fenetre.removeMenu();
  bloquerNavigation(fenetre);

  fenetre.once('ready-to-show', () => {
    if (cible) {
      fenetre.setBounds(cible.bounds);
      fenetre.showInactive();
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
    if (touche.key === 'Escape') fermerPublic();
    else if (regie) regie.webContents.send('touche', (touche.control || touche.meta) && touche.key.toLowerCase() === 'z' ? 'Ctrl+Z' : touche.key);
    evt.preventDefault();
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
  regie.on('moved', informer);
  regie.on('closed', () => {
    regie = null;
    fermerPublic();
    detourage.fermer();
    app.quit();
  });
}

function changementEcrans() {
  if (demandeActive && ecranPublic) ouvrirPublic();
  else informer();
}

ipcMain.handle('lire', () => {
  try {
    return JSON.parse(fs.readFileSync(fichierMatch(), 'utf8'));
  } catch (erreur) {
    if (erreur.code !== 'ENOENT') {
      // Fichier abîmé : on le garde de côté au lieu de l'écraser.
      try { fs.renameSync(fichierMatch(), `${fichierMatch()}.abime`); } catch {}
    }
    return null;
  }
});

ipcMain.on('enregistrer', (evt, match) => {
  try {
    const provisoire = `${fichierMatch()}.tmp`;
    fs.writeFileSync(provisoire, JSON.stringify(match, null, 2));
    fs.renameSync(provisoire, fichierMatch());
    evt.returnValue = true;
  } catch {
    evt.returnValue = false;
  }
});

ipcMain.handle('choisir-image', async () => {
  const choix = await dialog.showOpenDialog(regie, {
    title: 'Choisir une image',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'] }],
  });
  if (choix.canceled) return null;
  const source = choix.filePaths[0];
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

// La photo d'origine est conservée : le détourage donne un fichier à part.
ipcMain.handle('detourer', async (_evt, adresse) => {
  const source = path.join(dossierImages(), path.basename(fileURLToPath(adresse)));
  return rangerImage(await detourage.detourer(await fs.promises.readFile(source)), '.png');
});

const FICHIERS = {
  configuration: { format: 'etoiles-du-match', extension: 'etoiles', filtre: 'Configuration Étoiles du match', sauver: 'Sauvegarder la configuration', ouvrir: 'Importer une configuration' },
  theme: { format: 'etoiles-theme', extension: 'etoiles-theme', filtre: 'Thème Étoiles du match', sauver: 'Sauvegarder le thème', ouvrir: 'Importer un thème' },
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
ipcMain.on('ouvrir-public', ouvrirPublic);
ipcMain.on('fermer-public', fermerPublic);
ipcMain.on('choisir-ecran', (_evt, id) => {
  ecranChoisi = id;
  if (ecranPublic) ouvrirPublic();
  else informer();
});
ipcMain.on('demander-ecrans', informer);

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
  if (MAC) menuMac();
  ouvrirRegie();
  screen.on('display-added', changementEcrans);
  screen.on('display-removed', changementEcrans);
  screen.on('display-metrics-changed', (_evt, _ecran, quoi) => {
    // workArea change aussi quand une barre des tâches bouge : sans effet pour le public.
    if (quoi.some((q) => q === 'bounds' || q === 'scaleFactor' || q === 'rotation')) changementEcrans();
  });
});
app.on('window-all-closed', () => app.quit());
