// Détourage des photos sur l'ordinateur, sans connexion : modèle U²-Net « human segmentation ».
import * as ort from './ort.wasm.min.mjs';

const COTE = 320; // taille d'entrée du modèle
const MAX = 1600; // plus grand côté de l'image produite
const MOYENNE = [0.485, 0.456, 0.406];
const ECART = [0.229, 0.224, 0.225];

ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
ort.env.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 1);
const session = ort.InferenceSession.create(new URL('modele.onnx', import.meta.url).href, { executionProviders: ['wasm'] });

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

  const s = await session;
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

window.atelier.surTache(async ({ id, octets }) => {
  try {
    window.atelier.rendre({ id, resultat: await detourer(octets) });
  } catch (erreur) {
    window.atelier.rendre({ id, erreur: String(erreur?.message || erreur) });
  }
});
window.atelier.pret();
