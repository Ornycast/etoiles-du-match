// Le fichier de configuration choisi par l'utilisateur, souvent dans un dossier synchronisé (Drive).
// Il n'est écrit que sur demande. Ce qui permet de rattraper une panne reste sur cet ordinateur :
// - match.json : le travail en cours (voir main.js) ;
// - copies/ : le dernier contenu connu de chaque fichier récent, si le fichier est inaccessible ;
// - versions/ : les états précédents, enregistrés ou automatiques.
const { app, dialog } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const configuration = require('./configuration');

const FORMAT = 'etoiles-du-match';
const FILTRES = [{ name: 'Configuration Étoiles du match', extensions: ['etoiles'] }];
const RECENTS = 8;
const VERSIONS = 20; // de chaque sorte
const ENTRE_VERSIONS = 5 * 60 * 1000;
const PATIENCE = 20000; // un Drive hors connexion peut ne jamais répondre

const dossier = (...suite) => path.join(app.getPath('userData'), ...suite);
const images = () => dossier('images');
const empreinteDe = (contenu) => crypto.createHash('sha256').update(contenu).digest('hex');
const copieDe = (chemin) => dossier('copies', `${empreinteDe(chemin).slice(0, 20)}.json`);
const nomDe = (chemin) => (chemin ? path.basename(chemin) : null);

let fenetre = () => null;
let etat = { connu: false, chemin: null, empreinte: null, nonEnregistre: false, recents: [] };

function ecrire(destination, valeur) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(`${destination}.tmp`, JSON.stringify(valeur));
  fs.renameSync(`${destination}.tmp`, destination);
}
const garderEtat = () => ecrire(dossier('fichier.json'), etat);

function avecPatience(promesse) {
  let limite;
  return Promise.race([promesse, new Promise((_, rejeter) => { limite = setTimeout(() => rejeter(new Error('Fichier inaccessible')), PATIENCE); })])
    .finally(() => clearTimeout(limite));
}

// --- Versions précédentes ---
let derniereVersion = { quand: 0, empreinte: '' };

function garderVersion(match, sorte, nom = nomDe(etat.chemin)) {
  const empreinte = empreinteDe(JSON.stringify(match));
  if (sorte === 'auto' && empreinte === derniereVersion.empreinte) return;
  derniereVersion = { quand: Date.now(), empreinte };
  try {
    ecrire(dossier('versions', `${Date.now()}-${sorte}.json`), { nom, titre: match.titre, match });
    const pareilles = fs.readdirSync(dossier('versions')).filter((f) => f.endsWith(`-${sorte}.json`)).sort();
    for (const f of pareilles.slice(0, -VERSIONS)) fs.rmSync(dossier('versions', f), { force: true });
  } catch { /* Disque plein ou protégé : le travail en cours reste gardé à part. */ }
}

function versions() {
  let noms = [];
  try { noms = fs.readdirSync(dossier('versions')).filter((f) => /^\d+-(auto|enregistree|remplacee)\.json$/.test(f)); } catch { return []; }
  return noms.sort().reverse().flatMap((id) => {
    try {
      const { nom, titre } = JSON.parse(fs.readFileSync(dossier('versions', id), 'utf8'));
      return [{ id, nom, titre, date: Number.parseInt(id, 10), sorte: id.replace(/^\d+-|\.json$/g, '') }];
    } catch { return []; }
  });
}
const version = (id) => JSON.parse(fs.readFileSync(dossier('versions', path.basename(id)), 'utf8')).match;

// Appelé à chaque sauvegarde automatique du travail en cours.
function noter(match, nonEnregistre) {
  if (Date.now() - derniereVersion.quand > ENTRE_VERSIONS) garderVersion(match, 'auto');
  if (etat.connu && etat.nonEnregistre !== nonEnregistre) { etat.nonEnregistre = nonEnregistre; garderEtat(); }
}

// --- Fichier choisi ---
function retenir(chemin, empreinte, match) {
  etat = { connu: true, chemin, empreinte, nonEnregistre: false, recents: [chemin, ...etat.recents.filter((c) => c !== chemin)].slice(0, RECENTS) };
  ecrire(copieDe(chemin), { empreinte, match });
  garderEtat();
  const gardees = new Set(etat.recents.map((c) => path.basename(copieDe(c))));
  for (const f of fs.readdirSync(dossier('copies'))) if (!gardees.has(f)) fs.rmSync(dossier('copies', f), { force: true });
  return { nom: nomDe(chemin), chemin };
}

const empreinteFichier = async (chemin) => empreinteDe(await avecPatience(fs.promises.readFile(chemin)));

async function ouvrirChemin(chemin) {
  let match;
  let empreinte;
  try {
    empreinte = await empreinteFichier(chemin);
  } catch (erreur) {
    // Drive ou clé USB absents : la dernière copie connue prend le relais.
    let copie;
    try { copie = JSON.parse(fs.readFileSync(copieDe(chemin), 'utf8')); } catch { throw erreur; }
    return { ...retenir(chemin, copie.empreinte, copie.match), match: copie.match, copie: true };
  }
  match = await configuration.importer(chemin, FORMAT, images());
  return { ...retenir(chemin, empreinte, match), match };
}

async function ouvrir(chemin) {
  if (!chemin) {
    const choix = await dialog.showOpenDialog(fenetre(), { title: 'Ouvrir un fichier de configuration', properties: ['openFile'], filters: FILTRES });
    if (choix.canceled) return null;
    [chemin] = choix.filePaths;
  } else if (!etat.recents.includes(chemin)) throw new Error('Fichier inconnu');
  return ouvrirChemin(chemin);
}

// { sous } : choisir l'emplacement. { remplacer } : écraser même si le fichier a changé ailleurs.
async function enregistrer(match, titre, { sous, remplacer } = {}) {
  let { chemin } = etat;
  if (sous || !chemin) {
    const choix = await dialog.showSaveDialog(fenetre(), {
      title: 'Enregistrer le fichier de configuration',
      defaultPath: path.join(chemin ? path.dirname(chemin) : app.getPath('documents'), `${titre.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Match'}.etoiles`),
      filters: FILTRES,
    });
    if (choix.canceled) return null;
    chemin = choix.filePath;
  } else {
    const surDisque = await empreinteFichier(chemin).catch((erreur) => { if (erreur.code === 'ENOENT') return null; throw erreur; });
    if (surDisque && surDisque !== etat.empreinte) {
      if (!remplacer) return { conflit: true };
      // La version venue d'ailleurs reste disponible dans les versions précédentes.
      try { garderVersion(await configuration.importer(chemin, FORMAT, images()), 'remplacee', nomDe(chemin)); } catch { /* illisible */ }
    }
  }
  await avecPatience(configuration.exporter(chemin, FORMAT, match, images()));
  const resultat = retenir(chemin, await empreinteFichier(chemin), match);
  garderVersion(match, 'enregistree');
  return resultat;
}

// Deux enregistrements à la suite s'attendent, sinon le second croirait à un conflit.
let enCours = Promise.resolve();
function aLaSuite(match, titre, options) {
  const tache = enCours.then(() => enregistrer(match, titre, options));
  enCours = tache.catch(() => {});
  return tache;
}

module.exports = {
  noter,
  installer(fenetreRegie, ipcMain, lireTravail) {
    fenetre = fenetreRegie;
    try { etat = { ...etat, ...JSON.parse(fs.readFileSync(dossier('fichier.json'), 'utf8')) }; } catch { /* première fois */ }
    // L'état laissé par la dernière utilisation est gardé avant tout changement.
    const travail = lireTravail();
    if (travail) garderVersion(travail, 'auto');
    const actions = {
      etat: () => ({ connu: etat.connu, nom: nomDe(etat.chemin), chemin: etat.chemin, nonEnregistre: etat.nonEnregistre, recents: etat.recents.map((chemin) => ({ chemin, nom: nomDe(chemin) })) }),
      reprendre: () => ouvrirChemin(etat.chemin),
      ouvrir,
      enregistrer: aLaSuite,
      plusTard: () => { etat.connu = true; garderEtat(); },
      abandonner: () => { if (etat.chemin) { etat.nonEnregistre = false; garderEtat(); } },
      garder: (match) => garderVersion(match, 'auto'),
      versions,
      version,
    };
    for (const [nom, action] of Object.entries(actions)) ipcMain.handle(`fichier-${nom}`, (_evt, ...valeurs) => action(...valeurs));
  },
};
