// Cherche une nouvelle version publiée sur GitHub, la télécharge et lance son installateur.
// Rien n'est téléchargé ni installé sans un clic dans la régie.
const { app, net, shell } = require('electron');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');

const DERNIERE = 'https://api.github.com/repos/Ornycast/etoiles-du-match/releases/latest';
const PAGE = 'https://github.com/Ornycast/etoiles-du-match/releases/latest';
const INSTALLATEUR = 'Etoiles-du-match-Installation.exe';

const dossier = () => path.join(app.getPath('temp'), 'etoiles-du-match-maj');
let trouvee = null;
let pret = null;

function plusRecente(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

// Renvoie la version disponible, ou null si le logiciel est à jour. Lève une erreur hors connexion.
async function chercher() {
  const reponse = await net.fetch(DERNIERE, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!reponse.ok) throw new Error(`Réponse ${reponse.status}`);
  const { tag_name: etiquette, assets = [] } = await reponse.json();
  const version = /^v(\d+\.\d+\.\d+)$/.exec(etiquette)?.[1];
  const fichier = assets.find((f) => f.name === INSTALLATEUR && /^sha256:[0-9a-f]{64}$/.test(f.digest || ''));
  trouvee = version && fichier && plusRecente(version, app.getVersion())
    ? { version, adresse: fichier.browser_download_url, taille: fichier.size, empreinte: fichier.digest.slice(7) } : null;
  return trouvee && trouvee.version;
}

async function telecharger(progression) {
  if (process.platform !== 'win32') { shell.openExternal(PAGE); return false; }
  const { adresse, taille, empreinte, version } = trouvee;
  const chemin = path.join(dossier(), `Installation-${version}.exe`);
  pret = null;
  fs.mkdirSync(dossier(), { recursive: true });
  const reponse = await net.fetch(adresse);
  if (!reponse.ok) throw new Error(`Réponse ${reponse.status}`);
  const sortie = fs.createWriteStream(chemin);
  const calcul = crypto.createHash('sha256');
  let recu = 0;
  let annonce = -1;
  try {
    for await (const morceau of reponse.body) {
      calcul.update(morceau);
      recu += morceau.length;
      if (!sortie.write(morceau)) await once(sortie, 'drain');
      const pourcent = Math.min(100, Math.floor((recu / taille) * 100));
      if (pourcent !== annonce) progression(annonce = pourcent);
    }
  } finally {
    sortie.end();
    await once(sortie, 'close');
  }
  if (calcul.digest('hex') !== empreinte) {
    fs.rmSync(chemin, { force: true });
    throw new Error('Fichier téléchargé incomplet ou modifié');
  }
  pret = chemin;
  return true;
}

// L'installateur attend la fermeture du logiciel, le remplace, puis le relance.
async function installer() {
  if (!pret) throw new Error('Rien à installer');
  const processus = spawn(pret, ['/MAJ'], { detached: true, stdio: 'ignore' });
  await once(processus, 'spawn');
  processus.unref();
  app.quit();
}

const nettoyer = () => fs.rm(dossier(), { recursive: true, force: true }, () => {});

module.exports = { chercher, telecharger, installer, nettoyer };
