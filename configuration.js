// Fichiers autonomes : une configuration complète ou un thème, avec toutes leurs images.
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');

const VERSION = 1;
const PREFIXE = 'image:';
const VALIDES = {
  'etoiles-du-match': (c) => Array.isArray(c?.equipes) && c.equipes.length === 2 && Array.isArray(c.etoiles),
  'etoiles-theme': (c) => typeof c?.nom === 'string' && typeof c.fond === 'string',
};
const NOM_IMAGE = /^[0-9a-f]{20}\.(jpg|jpeg|jfif|png|webp|avif|bmp|gif|svg)$/;

function parcourir(valeur, changer) {
  if (typeof valeur === 'string') return changer(valeur);
  if (Array.isArray(valeur)) return valeur.map((v) => parcourir(v, changer));
  if (valeur && typeof valeur === 'object') return Object.fromEntries(Object.entries(valeur).map(([c, v]) => [c, parcourir(v, changer)]));
  return valeur;
}

async function exporter(fichier, format, valeur, dossierImages) {
  const noms = new Set();
  const contenu = parcourir(valeur, (texte) => {
    if (!texte.startsWith('file:')) return texte;
    const nom = path.basename(fileURLToPath(texte));
    noms.add(nom);
    return PREFIXE + nom;
  });
  const images = {};
  for (const nom of noms) {
    try {
      images[nom] = (await fs.promises.readFile(path.join(dossierImages, nom))).toString('base64');
    } catch (erreur) {
      if (erreur.code !== 'ENOENT') throw erreur;
    }
  }
  await fs.promises.writeFile(fichier, JSON.stringify({ format, version: VERSION, contenu, images }));
}

async function importer(fichier, format, dossierImages) {
  const donnees = JSON.parse(await fs.promises.readFile(fichier, 'utf8'));
  const { contenu, images } = donnees;
  if (donnees.format !== format || donnees.version > VERSION || !VALIDES[format](contenu)) {
    throw new Error('Configuration non reconnue');
  }
  await fs.promises.mkdir(dossierImages, { recursive: true });
  const presentes = new Set();
  for (const [nom, base64] of Object.entries(images || {})) {
    if (!NOM_IMAGE.test(nom)) continue;
    await fs.promises.writeFile(path.join(dossierImages, nom), Buffer.from(base64, 'base64'));
    presentes.add(nom);
  }
  return parcourir(contenu, (texte) => {
    if (texte.startsWith('file:')) return '';
    if (!texte.startsWith(PREFIXE)) return texte;
    const nom = texte.slice(PREFIXE.length);
    return presentes.has(nom) ? pathToFileURL(path.join(dossierImages, nom)).href : '';
  });
}

module.exports = { exporter, importer };
