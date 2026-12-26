// Onglets des trois parties de la régie. Les panneaux restent dans la page, un seul est visible par partie.
const ongletActif = { preparation: 'equipe0', etoiles: 'etoile0', public: 'deroule' };

function listeOnglets() {
  const nomEquipe = (n) => match.equipes[n].nom.trim() || `Équipe ${n + 1}`;
  return {
    preparation: [
      ...match.equipes.map((e, n) => ({ cle: `equipe${n}`, nom: nomEquipe(n), couleur: e.couleur, panneau: $('equipes').children[n] })),
      { cle: 'match', nom: 'Match', panneau: $('panneau-match') },
      { cle: 'theme', nom: 'Thème', panneau: $('theme') },
    ],
    etoiles: [
      ...match.etoiles.map((e, i) => ({
        cle: `etoile${i}`, aide: annonceEtoile(match, e), nom: typeof e.de === 'number' ? nomEquipe(e.de) : e.de === 'public' ? 'Public' : titreEtoile(match, e),
        couleur: couleurDonneur(match, e) || GLACE, etoile: true, direct: !masque(scene) && scene.etoile === i, panneau: $('liste').children[i],
      })),
      { cle: 'reglages', nom: 'Réglages', panneau: $('panneau-reglages') },
    ],
    public: [
      { cle: 'deroule', nom: 'Déroulé', panneau: $('panneau-deroule') },
      { cle: 'avant', nom: 'Avant match', points: aVerifier(), panneau: $('panneau-avant') },
      { cle: 'annulation', nom: 'Annulation', panneau: $('panneau-annulation') },
      { cle: 'projection', nom: 'Projection', panneau: $('panneau-projection') },
    ],
  };
}

function majOnglets() {
  $('ordre').replaceChildren(...match.equipes.map((_, n) => creer('li', { textContent: nomAffiche(match, n) })));
  for (const [partie, liste] of Object.entries(listeOnglets())) {
    if (liste.some((o) => !o.panneau)) continue; // la page se dessine encore
    if (!liste.some((o) => o.cle === ongletActif[partie])) ongletActif[partie] = liste[0].cle;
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
        marque.style.background = couleur;
        bouton.append(marque);
      }
      bouton.append(creer('span', { className: 'intitule', textContent: nom }));
      if (points) bouton.append(creer('span', { className: 'points', textContent: String(points), ariaLabel: `${points} à regarder` }));
      return bouton;
    }));
    if (focus) barre.querySelector(`[data-onglet="${focus}"]`)?.focus();
  }
}

function choisirOnglet(partie, cle) {
  if (partie === 'public') deplier(ongletActif.public !== cle || $('details-public').hidden);
  ongletActif[partie] = cle;
  majOnglets();
}

// Sous les commandes, l'onglet ouvert se replie d'un clic pour ne garder que l'aperçu et « Suivant ».
function deplier(oui) {
  $('details-public').hidden = !oui;
  $('deplier').textContent = oui ? 'Replier' : 'Déplier';
  $('deplier').setAttribute('aria-expanded', oui);
  $('onglets-public').classList.toggle('ferme', !oui);
  localStorage.setItem('details', oui ? 'oui' : 'non');
}

function replier(oui) {
  document.querySelector('main').classList.toggle('replie', oui);
  $('replier').textContent = oui ? 'Match et équipes' : 'Replier';
  $('replier').setAttribute('aria-expanded', !oui);
  localStorage.setItem('replie', oui ? 'oui' : '');
}
function preparerOnglets() {
  $('replier').onclick = () => replier(!document.querySelector('main').classList.contains('replie'));
  $('deplier').onclick = () => deplier($('details-public').hidden);
  replier(localStorage.getItem('replie') === 'oui');
  deplier(localStorage.getItem('details') !== 'non');
}
