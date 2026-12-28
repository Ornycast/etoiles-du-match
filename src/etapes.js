// Étapes de la cérémonie que l'on peut désactiver : « Suivant » les saute et le déroulé ne les propose plus.
// Le départ et le repli se font sur la première étape gardée (voir premiereScene).
let etapeSuivie = null; // l'étape regardée dans l'aperçu : { vue, etoile, equipe }

function etapesReglables() {
  const liste = [{ cle: 'attente', nom: "Écran d'attente", vue: 'attente' }, { cle: 'ouverture', nom: 'Annonce de la remise', vue: 'ouverture' }];
  const ajouterEtoile = (e, i) => {
    const cle = cleEtoile(e);
    if (liste.some((x) => x.cle === cle)) return;
    const nom = e.de === 'autre' ? 'Étoiles supplémentaires' : titreEtoile(match, e);
    const equipe = equipesPossibles(e)[0];
    liste.push({ cle, nom, vue: 'equipe', etoile: i, equipe },
      { cle: cle.replace('etoile', 'grand'), nom: "Mise en valeur de l'étoile", vue: 'personne', etoile: i, equipe, parent: cle });
  };
  const publique = match.etoiles.findIndex((e) => e.de === 'public');
  const avant = publique < 0 ? match.etoiles.length : publique;
  match.etoiles.forEach((e, i) => { if (i < avant) ajouterEtoile(e, i); });
  if (publique >= 0) liste.push({ cle: 'avant-vote', nom: 'Annonce du vote', vue: 'annonceVote' }, { cle: 'vote', nom: 'QR code et compte à rebours', vue: 'vote' });
  match.equipes.forEach((_, n) => liste.push({ cle: `troupe-${n}`, nom: `Page ${deLEquipe(match, n)}`, vue: 'troupe', equipe: n }));
  match.etoiles.forEach((e, i) => { if (i >= avant) ajouterEtoile(e, i); });
  liste.push({ cle: 'toutes', nom: 'Toutes les étoiles', vue: 'toutes' });
  return liste;
}

function activerEtape(cle, active) {
  // Tant que la remise n'a pas commencé, l'écran affiché suit la nouvelle première étape.
  const auDepart = !historique.length && memeScene(scene, premiereScene());
  match.etapesMasquees = match.etapesMasquees.filter((c) => c !== cle).concat(active ? [] : [cle]);
  if (auDepart && !memeScene(scene, premiereScene())) recommencer();
  dessinerEtapesReglables();
  modifie();
}

function dessinerEtapesReglables() {
  const focus = document.activeElement?.dataset.reglageEtape;
  $('etapes-reglables').replaceChildren(...etapesReglables().map(({ cle, nom, vue, etoile, equipe, parent }) => {
    const e = creer('input', { type: 'checkbox', checked: etapeActive(match, cle), disabled: Boolean(parent) && !etapeActive(match, parent) });
    e.dataset.reglageEtape = cle;
    e.onchange = () => activerEtape(cle, e.checked);
    e.onfocus = () => { etapeSuivie = { vue, etoile, equipe }; choisirVue(vue); };
    return creer('li', { className: parent ? 'suite' : '' }, creer('label', { className: 'case' }, e, nom));
  }));
  if (focus) $('etapes-reglables').querySelector(`[data-reglage-etape="${focus}"]`)?.focus();
}

// L'étape d'une scène ; le noir et le secours n'en ont pas.
function cleReglage(s) {
  if (s.type === 'annonce') return cleEtoile(match.etoiles[s.etoile]);
  if (s.type === 'revelation') return cleEtoile(match.etoiles[s.etoile]).replace('etoile', 'grand');
  return s.type === 'troupe' ? `troupe-${s.equipe}` : s.type;
}
function sceneActive(s) {
  return etapeActive(match, cleReglage(s)) && (s.type !== 'revelation' || etapeActive(match, cleEtoile(match.etoiles[s.etoile])));
}

// Une personne sans carte à l'écran (« Autre personne », équipe vide) n'est nommée que par la mise en grand : elle a toujours lieu.
const miseEnGrand = (i) => {
  const e = match.etoiles[i];
  return e.autre || !formation(match, e).length || etapeActive(match, cleReglage({ type: 'revelation', etoile: i }));
};
