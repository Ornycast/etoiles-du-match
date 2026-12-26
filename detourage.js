// Fenêtre cachée qui détoure les photos et y cherche les visages, une par une, sans bloquer la régie.
const { BrowserWindow, ipcMain, protocol } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, 'src', 'detourage');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream' };
const DELAI = 120000;
const REPOS = 30000;

let fenetre = null;
let prete = null;
let numero = 0;
let file = Promise.resolve();
let sommeil = null;

// Protocole interne : les modules et le calcul multifil ne sont pas permis depuis file://.
protocol.registerSchemesAsPrivileged([{ scheme: 'atelier', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function installer() {
  protocol.handle('atelier', async (requete) => {
    const nom = path.basename(new URL(requete.url).pathname);
    const type = TYPES[path.extname(nom)];
    if (!type) return new Response('', { status: 404 });
    try {
      return new Response(await fs.promises.readFile(path.join(RACINE, nom)), {
        headers: { 'content-type': type, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' },
      });
    } catch {
      return new Response('', { status: 404 });
    }
  });
}

function ouvrir() {
  if (fenetre) return prete;
  const nouvelle = new BrowserWindow({
    show: false,
    webPreferences: { preload: path.join(__dirname, 'detourage-preload.js'), backgroundThrottling: false },
  });
  fenetre = nouvelle;
  nouvelle.on('closed', () => { if (fenetre === nouvelle) fenetre = null; });
  prete = new Promise((resoudre) => {
    const signal = (evt) => {
      if (evt.sender !== nouvelle.webContents) return;
      ipcMain.off('detourage-pret', signal);
      resoudre();
    };
    ipcMain.on('detourage-pret', signal);
  });
  nouvelle.loadURL('atelier://local/detourage.html');
  return prete;
}

function fermer() {
  clearTimeout(sommeil);
  if (fenetre) fenetre.destroy();
  fenetre = null;
}

async function traiter(travail, octets) {
  clearTimeout(sommeil);
  const id = ++numero;
  let recevoir;
  let limite;
  try {
    return await new Promise((resoudre, rejeter) => {
      limite = setTimeout(() => { fermer(); rejeter(new Error('Détourage trop long')); }, DELAI);
      recevoir = (_evt, reponse) => {
        if (reponse.id !== id) return;
        if (reponse.erreur) rejeter(new Error(reponse.erreur));
        else resoudre(reponse.resultat);
      };
      ipcMain.on('detourage-rendu', recevoir);
      ouvrir().then(() => fenetre && fenetre.webContents.send('detourage-tache', { id, travail, octets }));
    });
  } finally {
    clearTimeout(limite);
    ipcMain.off('detourage-rendu', recevoir);
    // Le modèle occupe beaucoup de mémoire : on la libère quand il ne sert plus.
    sommeil = setTimeout(fermer, REPOS);
  }
}

function confier(travail, octets) {
  const tache = file.then(() => traiter(travail, octets));
  file = tache.catch(() => {});
  return tache;
}

const detourer = async (octets) => Buffer.from(await confier('detourer', octets));
const chercherVisage = (octets) => confier('visage', octets);

module.exports = { installer, detourer, chercherVisage, fermer };
