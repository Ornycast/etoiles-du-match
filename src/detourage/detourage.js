// Détourage des photos sur l'ordinateur, sans connexion : modèle U²-Net « human segmentation ».
import * as ort from './ort.wasm.min.mjs';

const COTE = 320; // taille d'entrée du modèle
const MAX = 1600; // plus grand côté de l'image produite
const MOYENNE = [0.485, 0.456, 0.406];
const ECART = [0.229, 0.224, 0.225];

ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
ort.env.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 1);

// Chaque modèle n'est chargé qu'au premier besoin.
const sessions = {};
const modele = (nom) => (sessions[nom] ??= ort.InferenceSession.create(new URL(nom, import.meta.url).href, { executionProviders: ['wasm'] }));

function toile(largeur, hauteur) {
  const c = new OffscreenCanvas(largeur, hauteur);
  return c.getContext('2d', { willReadFrequently: true });
}

async function masque(image, largeur, hauteur) {
  const petite = toile(COTE, COTE);
  petite.imageSmoothingQuality = 'high';
  petite.drawImage(image, 0, 0, COTE, COTE);
  const { data } = petite.getImageData(0, 0, COTE, COTE);
  const n = COTE * COTE;
  const entree = new Float32Array(3 * n);
  let max = 1;
  for (let i = 0; i < data.length; i += 4) max = Math.max(max, data[i], data[i + 1], data[i + 2]);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) entree[c * n + i] = (data[i * 4 + c] / max - MOYENNE[c]) / ECART[c];

  const s = await modele('modele.onnx');
  const sortie = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', entree, [1, 3, COTE, COTE]) }))[s.outputNames[0]].data;
  const pixels = new ImageData(COTE, COTE);
  for (let i = 0; i < n; i++) pixels.data[i * 4 + 3] = Math.min(1, Math.max(0, sortie[i])) * 255;
  petite.putImageData(pixels, 0, 0);
  const grande = toile(largeur, hauteur);
  grande.imageSmoothingQuality = 'high';
  grande.drawImage(petite.canvas, 0, 0, largeur, hauteur);
  return grande.getImageData(0, 0, largeur, hauteur).data;
}

async function detourer(octets) {
  const image = await createImageBitmap(new Blob([octets]), { imageOrientation: 'from-image' });
  const echelle = Math.min(1, MAX / Math.max(image.width, image.height));
  const l = Math.max(1, Math.round(image.width * echelle));
  const h = Math.max(1, Math.round(image.height * echelle));
  const ctx = toile(l, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, l, h);
  const pixels = ctx.getImageData(0, 0, l, h);
  const d = pixels.data;

  let transparents = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) transparents++;
  // Une photo déjà détourée garde sa propre transparence.
  if (transparents < l * h * 0.05) {
    const m = await masque(image, l, h);
    // Bord légèrement resserré pour ne pas garder un liseré de l'ancien fond.
    for (let i = 3; i < d.length; i += 4) d[i] = Math.min(255, Math.max(0, (m[i] - 70) * 1.7));
  }

  let [x0, y0, x1, y1, pleins] = [l, h, -1, -1, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      if (d[(y * l + x) * 4 + 3] < 128) continue;
      pleins++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (pleins < l * h * 0.02) throw new Error('Personne introuvable sur la photo');
  ctx.putImageData(pixels, 0, 0);
  const marge = 4;
  x0 = Math.max(0, x0 - marge); y0 = Math.max(0, y0 - marge);
  x1 = Math.min(l - 1, x1 + marge); y1 = Math.min(h - 1, y1);
  const finale = toile(x1 - x0 + 1, y1 - y0 + 1);
  finale.drawImage(ctx.canvas, -x0, -y0);
  return new Uint8Array(await (await finale.canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

// Où est le visage, sans chercher à savoir de qui : modèle YuNet, sur la photo ajustée dans un carré.
// Il voit mal les visages très grands : la photo est aussi essayée en plus petit.
const CARRE = 640;
async function chercherVisage(octets) {
  const image = await createImageBitmap(new Blob([octets]), { imageOrientation: 'from-image' });
  const s = await modele('visages.onnx');
  let mieux = null;
  for (const cote of [CARRE, CARRE / 2, CARRE / 4]) {
    const echelle = cote / Math.max(image.width, image.height);
    const [l, h] = [image.width * echelle, image.height * echelle];
    const ctx = toile(CARRE, CARRE);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, CARRE, CARRE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, l, h);
    const { data } = ctx.getImageData(0, 0, CARRE, CARRE);
    const n = CARRE * CARRE;
    const entree = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) entree[c * n + i] = data[i * 4 + 2 - c]; // bleu, vert, rouge
    const sortie = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', entree, [1, 3, CARRE, CARRE]) });
    for (const pas of [8, 16, 32]) {
      const colonnes = CARRE / pas;
      const [classe, objet, boite] = ['cls', 'obj', 'bbox'].map((nom) => sortie[`${nom}_${pas}`].data);
      for (let i = 0; i < classe.length; i++) {
        const sur = Math.sqrt(Math.max(0, classe[i]) * Math.max(0, objet[i]));
        if (sur < 0.7) continue;
        const t = Math.exp(boite[i * 4 + 3]) * pas / h;
        // S'il y a plusieurs visages, le plus grand est celui de la personne photographiée.
        const note = sur * sur * t;
        if (mieux && note <= mieux.note) continue;
        mieux = { note, t, x: ((i % colonnes) + boite[i * 4]) * pas / l, y: (Math.floor(i / colonnes) + boite[i * 4 + 1]) * pas / h, r: image.width / image.height };
      }
    }
  }
  if (!mieux) return null;
  const { x, y, t, r } = mieux;
  return { x, y, t, r };
}

const TRAVAUX = { detourer, visage: chercherVisage };

window.atelier.surTache(async ({ id, travail, octets }) => {
  try {
    window.atelier.rendre({ id, resultat: await TRAVAUX[travail](octets) });
  } catch (erreur) {
    window.atelier.rendre({ id, erreur: String(erreur?.message || erreur) });
  }
});
window.atelier.pret();
