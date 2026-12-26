// Filage : toute la cérémonie se déroule avec de fausses étoiles.
// Les vraies étoiles sont mises de côté dans chaque étoile (« vrai »), et reviennent intactes à la fin.
// Seules les étoiles sont fausses : une correction de nom ou de photo faite pendant le filage est gardée.
let filage = false;

function sansFilage(m) {
  return !filage ? m : { ...m, etoiles: m.etoiles.map(({ vrai, ...e }) => ({ ...e, ...(vrai ?? { joueur: null, autre: false, nom: '' }) })) };
}

function changerFilage(oui) {
  if (oui === filage) return;
  if (oui) match.etoiles = match.etoiles.map((e) => ({ ...etoileVide(e.de, e.titre), vrai: { joueur: e.joueur, autre: e.autre, nom: e.nom } }));
  else match = sansFilage(match);
  filage = oui;
  // Un « Annuler » encore affiché ferait revenir des étoiles de l'autre côté du filage.
  $('message').hidden = true;
  $('filage').hidden = !oui;
  $('filer').hidden = oui;
  recommencer();
  dessinerEtoiles();
  modifie();
  changerMode(oui ? 'jouer' : 'preparer');
  avertir(oui ? 'Le filage commence. « Suivant » désigne quelqu\'un au hasard si vous ne choisissez personne.' : "Filage terminé. L'écran est revenu à l'attente, sans aucune fausse étoile.");
}

// En filage, « Suivant » peut désigner à la place de la troupe.
function designableAuHasard() {
  if (!filage || scene.type !== 'annonce' || remise(scene.etoile)) return [];
  const etoile = match.etoiles[scene.etoile];
  return etoile.autre ? [] : equipesPossibles(etoile).flatMap((n) => joueursNommes(match.equipes[n]).map((j) => j.id));
}
function designerAuHasard() {
  const possibles = designableAuHasard();
  designer(scene.etoile, possibles[Math.floor(Math.random() * possibles.length)]);
}
