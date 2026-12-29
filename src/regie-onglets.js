// La régie a deux modes : l'un réunit tous les réglages, l'autre ne garde que la remise des étoiles.
// Changer de mode ne change rien pour le public. Pour renommer un mode, ces deux noms suffisent.
const MODES = { preparer: 'Réglages', jouer: 'Affichage' };
let mode = 'preparer';

// Les panneaux restent dans la page, un seul est visible par barre d'onglets.
const ongletActif = { rubrique: 'equipes', equipes: 'equipe0', etoiles: 'etoile0' };

// Qui donne et qui reçoit : « Des Rouges aux Bleus ».
function nomOngletEtoile(e) {
  if (typeof e.de !== 'number') return e.de === 'public' ? 'Du public' : titreEtoile(match, e);
  const donneur = deLEquipe(match, e.de);
  return `${donneur[0].toUpperCase()}${donneur.slice(1)} ${aLEquipe(match, 1 - e.de)}`;
}

function listeOnglets() {
  const nomEquipe = (n) => match.equipes[n].nom.trim() || `Équipe ${n + 1}`;
  const rubrique = (cle, nom, points) => ({ cle, nom, points, panneau: $(`panneau-${cle}`) });
  return {
    rubrique: [rubrique('equipes', 'Équipes'), rubrique('ceremonie', 'Cérémonie'), rubrique('vote', 'Vote du public'),
      rubrique('apparence', 'Apparence'), ...(pont.telephone ? [] : [rubrique('projection', 'Projection')]), rubrique('verifier', 'À vérifier', aVerifier())],
    equipes: match.equipes.map((e, n) => ({ cle: `equipe${n}`, nom: nomEquipe(n), couleur: e.couleur, panneau: $('equipes').children[n] })),
    // Une étoile désactivée n'a pas d'onglet, sauf si elle est à l'écran.
    etoiles: match.etoiles.map((e, i) => ({
      cle: `etoile${i}`, aide: annonceEtoile(match, e), nom: nomOngletEtoile(e),
      couleur: couleurDonneur(match, e) || match.theme.accent, etoile: true, direct: !masque(scene) && scene.etoile === i, panneau: $('liste').children[i], masque: !etapeActive(match, cleEtoile(e)),
    })),
  };
}

function majOnglets() {
  majModes();
  for (const [partie, tous] of Object.entries(listeOnglets())) {
    if (tous.some((o) => !o.panneau)) continue; // la page se dessine encore
    const liste = tous.filter((o) => !o.masque || o.direct);
    for (const o of tous) if (!liste.includes(o)) o.panneau.hidden = true;
    if (!liste.some((o) => o.cle === ongletActif[partie])) ongletActif[partie] = liste[0]?.cle;
    const barre = $(`onglets-${partie}`);
    const focus = barre.contains(document.activeElement) && document.activeElement.dataset.onglet;
    barre.replaceChildren(...liste.map(({ cle, nom, aide = nom, couleur, etoile, direct, points, panneau }) => {
      const actif = cle === ongletActif[partie];
      panneau.hidden = !actif;
      const bouton = creer('button', { type: 'button', role: 'tab', ariaSelected: String(actif), title: direct ? `${aide} (à l'écran)` : aide, onclick: () => choisirOnglet(partie, cle) });
      bouton.dataset.onglet = cle;
      if (direct) bouton.classList.add('direct');
      if (couleur) {
        const marque = creer('span', { className: etoile ? 'marque etoile' : 'marque' });
        // Un contour clair garde l'étoile visible quand la couleur du thème est sombre.
        if (etoile) marque.innerHTML = `<svg viewBox="0 0 100 97" aria-hidden="true"><path d="${ETOILE}"/></svg>`;
        marque.style.setProperty('--teinte', couleur);
        bouton.append(marque);
      }
      bouton.append(creer('span', { className: 'intitule', textContent: nom }));
      if (points) bouton.append(pastille(points));
      return bouton;
    }));
    if (focus) barre.querySelector(`[data-onglet="${focus}"]`)?.focus();
  }
}

const pastille = (points) => creer('span', { className: 'points', textContent: String(points), ariaLabel: `${points} à regarder` });

function choisirOnglet(partie, cle) {
  ongletActif[partie] = cle;
  majOnglets();
  montrerApercu({ calme: true });
}

function majModes() {
  for (const bouton of $('modes').children) {
    bouton.setAttribute('aria-pressed', bouton.dataset.mode === mode);
    bouton.querySelector('.points')?.remove();
    const points = bouton.dataset.mode === 'preparer' ? aVerifier() : 0;
    if (points) bouton.append(pastille(points));
    bouton.title = !points ? '' : points === 1 ? '1 paramètre nécessite une vérification. Il est indiqué dans « À vérifier ».'
      : `${points} paramètres nécessitent une vérification. La liste est dans « À vérifier ».`;
  }
}

function changerMode(nouveau) {
  mode = nouveau;
  document.querySelector('main').dataset.mode = mode;
  majModes();
  if ($('annuler').textContent === MODES.jouer) $('message').hidden = true; // l'invitation à changer de mode a servi
  $('corps-public').scrollTop = 0;
  dimensionnerApercu();
  montrerApercu({ calme: true });
}

// Le déroulé replié laisse toute la largeur à l'aperçu.
function replier(oui) {
  document.querySelector('main').classList.toggle('replie', oui);
  $('replier').textContent = oui ? 'Déroulé' : 'Replier';
  $('replier').setAttribute('aria-expanded', !oui);
  localStorage.setItem('deroule-replie', oui ? 'oui' : '');
  dimensionnerApercu();
}

function preparerOnglets() {
  $('modes').append(...Object.entries(MODES).map(([cle, nom]) => {
    const bouton = creer('button', { type: 'button', onclick: () => changerMode(cle) }, nom);
    bouton.dataset.mode = cle;
    return bouton;
  }));
  $('replier').onclick = () => replier(!document.querySelector('main').classList.contains('replie'));
  replier(localStorage.getItem('deroule-replie') === 'oui');
  document.querySelector('main').dataset.mode = mode;
}
