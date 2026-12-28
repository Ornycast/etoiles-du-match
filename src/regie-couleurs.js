// Choix d'une couleur : celles des logos, une palette prête, la pipette, ou n'importe quelle autre.
const PALETTE = {
  Rouge: '#c4161c', Vermillon: '#e8432e', Orange: '#f07b1f', Ambre: '#f5a800', Jaune: '#ffd84a', Citron: '#d6df22',
  'Vert clair': '#6cbf4b', Vert: '#1f8a3b', Sapin: '#0f4d33', Turquoise: '#12a594', Cyan: '#23b5d9', 'Bleu ciel': '#6fb1ea',
  Bleu: '#1450a3', Marine: '#12264f', Violet: '#7a2fa0', Aubergine: '#43204d', Magenta: '#c2188c', Rose: '#f28bb5',
  Bordeaux: '#7a1226', Brun: '#7b4a26', Sable: '#d8bf94', Blanc: '#ffffff', Gris: '#7d858b', Noir: '#15171a',
};

// Couleurs les plus présentes d'une image, les vives d'abord, sans doublons proches.
function couleursPrincipales(pixels) {
  const cases = new Map();
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    total += 1;
    const cle = (pixels[i] >> 4) << 8 | (pixels[i + 1] >> 4) << 4 | pixels[i + 2] >> 4;
    const c = cases.get(cle) || { n: 0, somme: [0, 0, 0] };
    c.n += 1;
    for (let k = 0; k < 3; k += 1) c.somme[k] += pixels[i + k];
    cases.set(cle, c);
  }
  const gardees = [];
  const candidates = [...cases.values()].filter((c) => c.n > total * 0.01).map(({ n, somme }) => {
    const rvb = somme.map((x) => Math.round(x / n));
    return { rvb, poids: n * (0.15 + (Math.max(...rvb) - Math.min(...rvb)) / 255) };
  }).sort((a, b) => b.poids - a.poids);
  for (const { rvb } of candidates) {
    if (gardees.length < 6 && gardees.every((g) => Math.hypot(...g.map((x, k) => x - rvb[k])) > 60)) gardees.push(rvb);
  }
  return gardees.map((c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`);
}

const couleursConnues = new Map();
function couleursDuLogo(adresse) {
  if (!couleursConnues.has(adresse)) {
    couleursConnues.set(adresse, (async () => {
      const image = new Image();
      image.src = await pont.lireImage(adresse);
      await image.decode();
      const toile = new OffscreenCanvas(96, 96);
      const dessin = toile.getContext('2d');
      dessin.drawImage(image, 0, 0, 96, 96);
      return couleursPrincipales(dessin.getImageData(0, 0, 96, 96).data);
    })().catch(() => []));
  }
  return couleursConnues.get(adresse);
}

const palette = Object.assign(document.createElement('div'), { id: 'palette', popover: 'auto' });
document.body.append(palette);

// logos : liste de { nom, adresse } ; choisir(couleur, enCours) est appelé à chaque choix.
// actions : liste de { texte, faire }, des boutons ajoutés sous la palette.
function ouvrirPalette(bouton, valeur, logos, choisir, actions = []) {
  const prendre = (couleur) => { palette.hidePopover(); choisir(couleur.toLowerCase(), false); };
  const pastille = (couleur, nom) => {
    const b = creer('button', { type: 'button', className: 'pastille', title: nom, ariaLabel: nom, onclick: () => prendre(couleur) });
    b.style.background = couleur;
    b.setAttribute('aria-pressed', couleur === valeur);
    return b;
  };
  const suggestions = creer('div', {});
  for (const { nom, adresse } of logos.filter((l) => l.adresse)) {
    const rangee = creer('div', { className: 'pastilles' });
    const groupe = creer('div', { hidden: true }, creer('p', { textContent: nom }), rangee);
    suggestions.append(groupe);
    couleursDuLogo(adresse).then((couleurs) => {
      rangee.append(...couleurs.map((c) => pastille(c, `Couleur du logo ${c}`)));
      groupe.hidden = couleurs.length === 0;
      placer();
    });
  }
  const libre = creer('input', { type: 'color', value: valeur });
  libre.oninput = () => choisir(libre.value, true);
  libre.onchange = () => prendre(libre.value);
  const pipette = creer('button', { type: 'button', textContent: 'Pipette', title: "Prendre une couleur n'importe où à l'écran" });
  pipette.onclick = async () => {
    try { prendre((await new EyeDropper().open()).sRGBHex); } catch { /* Échap : on garde la couleur actuelle. */ }
  };
  const placer = () => {
    const b = bouton.getBoundingClientRect();
    palette.style.left = `${Math.max(8, Math.min(b.left, innerWidth - palette.offsetWidth - 8))}px`;
    palette.style.top = `${Math.max(8, Math.min(b.bottom + 6, innerHeight - palette.offsetHeight - 8))}px`;
  };
  palette.replaceChildren(suggestions, creer('p', { textContent: 'Couleurs prêtes' }),
    creer('div', { className: 'pastilles' }, ...Object.entries(PALETTE).map(([nom, c]) => pastille(c, nom))),
    creer('div', { className: 'rangee' }, 'EyeDropper' in window ? pipette : '', creer('label', {}, libre, 'Autre couleur')),
    ...actions.map(({ texte, faire }) => creer('button', { type: 'button', className: 'action', textContent: texte, onclick: () => { palette.hidePopover(); faire(); } })));
  palette.showPopover();
  placer();
}

function boutonCouleur(nom, lire, logos, choisir, actions = () => []) {
  const b = creer('button', { type: 'button', className: 'couleur', ariaLabel: nom, title: 'Choisir la couleur' });
  const peindre = () => { b.style.background = lire(); };
  b.onclick = () => ouvrirPalette(b, lire(), logos(), (c, enCours) => { choisir(c, enCours); peindre(); }, actions());
  peindre();
  b.peindre = peindre;
  return b;
}
