// De la désignation à la mise en valeur : la carte choisie grandit depuis sa place
// jusqu'à remplir l'écran, pendant que le reste de l'équipe s'efface.
const DUREE_TRANSITION = 1300;
const COURBE = 'cubic-bezier(.6, 0, .15, 1)';

// Rectangle occupé par le contenu d'une image, sans les marges d'object-fit.
function cadreImage(img) {
  const r = img.getBoundingClientRect();
  if (!img.naturalWidth || getComputedStyle(img).objectFit !== 'contain') return r;
  const echelle = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
  const [width, height] = [img.naturalWidth * echelle, img.naturalHeight * echelle];
  return { left: r.left + (r.width - width) / 2, top: r.bottom - height, width, height };
}

// Part de la place de « avant » et rejoint la position normale de l'élément.
function rejoindre(e, avant, apres) {
  const boite = e.getBoundingClientRect();
  const s = avant.height / apres.height;
  const x = avant.left + avant.width / 2 - (apres.left + apres.width / 2 - boite.left) * s - boite.left;
  const y = avant.top + avant.height / 2 - (apres.top + apres.height / 2 - boite.top) * s - boite.top;
  e.style.transformOrigin = '0 0';
  e.animate([{ transform: `translate(${x}px, ${y}px) scale(${s})` }, { transform: 'none' }], { duration: DUREE_TRANSITION, easing: COURBE, fill: 'backwards' });
}

function agrandirCarte(ancienne, nouvelle) {
  const carte = ancienne.querySelector('.carte.elue');
  // L'étoile dépasse de la photo : la découpe de départ englobe les deux.
  const cadre = carte.querySelector('.portrait').getBoundingClientRect();
  const etoile = carte.querySelector('.etoile').getBoundingClientRect();
  const place = { top: cadre.top, left: cadre.left, right: Math.max(cadre.right, etoile.right), bottom: Math.max(cadre.bottom, etoile.bottom) };
  const photoAvant = carte.querySelector('.portrait img');
  const photoApres = nouvelle.querySelector('.marque > img');
  const coins = getComputedStyle(carte.querySelector('.portrait')).borderRadius;
  const temps = { duration: DUREE_TRANSITION, easing: COURBE, fill: 'backwards' };

  nouvelle.animate([
    { clipPath: `inset(${Math.max(0, place.top)}px ${Math.max(0, innerWidth - place.right)}px ${Math.max(0, innerHeight - place.bottom)}px ${Math.max(0, place.left)}px round ${coins})` },
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
  ], temps);
  if (photoAvant && photoApres) rejoindre(photoApres, cadreImage(photoAvant), cadreImage(photoApres));
  rejoindre(nouvelle.querySelector('.marque > .etoile'), etoile, nouvelle.querySelector('.marque > .etoile').getBoundingClientRect());

  // Le nom et les détails arrivent quand la carte a presque fini de grandir.
  [...nouvelle.querySelectorAll('.texte > *')].forEach((e, i) => e.animate(
    [{ opacity: 0, transform: 'translateY(35%)' }, { opacity: 1, transform: 'none' }],
    { duration: 600, delay: DUREE_TRANSITION * 0.6 + i * 110, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' },
  ));
  for (const e of ancienne.querySelectorAll('.carte:not(.elue), .tete > *, .carte.elue .nom')) {
    e.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'forwards' });
  }
}
