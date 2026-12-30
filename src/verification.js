// Vérification avant match : elle signale, sans jamais rien bloquer. Un clic mène au réglage concerné.
const EFFECTIF = { min: 5, max: 6 };

// Un fichier reçu ou une ancienne version peut contenir des images illisibles : chacune est essayée une fois.
const imagesEssayees = new Map();
function illisible(adresse) {
  if (!adresse) return false;
  if (!imagesEssayees.has(adresse)) {
    imagesEssayees.set(adresse, true);
    imageLisible(adresse).then((bonne) => {
      if (bonne) return;
      imagesEssayees.set(adresse, false);
      dessinerVerification();
      majOnglets();
    });
  }
  return !imagesEssayees.get(adresse);
}

function verifications() {
  const liste = [];
  const noter = (bon, texte, aide, vers) => liste.push({ bon, texte, aide, vers });
  const enumerer = (noms) => (noms.length > 4 ? `${noms.slice(0, 3).join(', ')} et ${noms.length - 3} autres` : new Intl.ListFormat('fr').format(noms));

  const autreEcran = etatEcrans.ecrans.some((e) => !e.regie);
  if (pont.telephone) { /* le téléphone ne projette pas */ }
  else if (etatEcrans.repli) noter(false, "L'écran du public n'est plus détecté", 'Vérifiez le câble, ou choisissez un autre écran.', ['projection']);
  else if (etatEcrans.ouvert) noter(true, 'Écran public affiché', '', ['projection']);
  else noter(false, autreEcran ? 'Écran public non affiché' : 'Aucun deuxième écran détecté', autreEcran ? "Affichez-le avant l'entrée du public." : 'Branchez le projecteur, puis choisissez « Étendre » (touches Windows + P).', ['projection']);

  const effectifs = match.equipes.map((e) => joueursNommes(e).length);
  match.equipes.forEach((equipe, n) => {
    const nombre = effectifs[n];
    const vers = ['equipes', `equipe${n}`];
    const habituel = nombre >= EFFECTIF.min && nombre <= EFFECTIF.max;
    noter(habituel, `${nomAffiche(match, n)} : ${nombre} joueureuse${nombre > 1 ? 's' : ''}`, habituel ? '' : `Effectif inhabituel : une équipe en compte ${EFFECTIF.min} ou ${EFFECTIF.max}.`, vers);
    const sansPhoto = joueursNommes(equipe).filter((j) => !j.photo).map((j) => j.nom.trim());
    const abimees = joueursNommes(equipe).filter((j) => illisible(photoDe(j).adresse)).map((j) => j.nom.trim());
    if (abimees.length) noter(false, `Photo illisible : ${enumerer(abimees)}`, 'Le fichier est abîmé. Choisissez une autre photo.', vers);
    if (sansPhoto.length) noter(false, `Photo manquante : ${enumerer(sansPhoto)}`, '', vers);
    else if (nombre && !abimees.length) noter(true, `${nomAffiche(match, n)} : toutes les photos`, '', vers);
    if (!equipe.logo) noter(false, `${nomAffiche(match, n)} : pas de logo`, '', vers);
    else if (illisible(equipe.logo)) noter(false, `${nomAffiche(match, n)} : logo illisible`, 'Le fichier est abîmé. Choisissez une autre image.', vers);
  });
  if (illisible(match.logo)) noter(false, 'Logo du match illisible', 'Le fichier est abîmé. Choisissez une autre image.', ['ceremonie']);
  const [a, b] = effectifs;
  if (a !== b) noter(false, `Équipes déséquilibrées : ${a} contre ${b}`, '', ['equipes', `equipe${a < b ? 0 : 1}`]);

  if (match.etoiles.some((e) => e.de === 'public') && (etapeActive(match, 'vote') || etapeActive(match, 'avant-vote'))) {
    const vers = ['vote'];
    noter(voteVisible(), voteVisible() ? 'Lien de vote renseigné' : adresseTropLongue(match.vote) ? 'Lien de vote trop long' : match.vote.trim() ? "Lien de vote invalide" : 'Lien de vote vide', voteVisible() ? '' : 'Les écrans de vote seront sautés.', vers);
  }
  // Une page de troupe vide est sautée, même si son étape est cochée.
  const pageVide = (n) => etapeActive(match, `troupe-${n}`) && pageTroupe(match.equipes[n]).vide;
  match.equipes.forEach((_, n) => {
    if (!pageVide(n)) return;
    noter(false, `${nomAffiche(match, n)} : page de la troupe vide`, `Elle sera sautée${match.fin === 'liens' ? ", et l'écran de fin n'aura rien à montrer pour cette équipe" : ''}. Ajoutez un site, un réseau ou une date, ou décochez-la dans «\u00a0Cérémonie\u00a0».`, ['equipes', `equipe${n}`, true]);
  });
  if (match.fin === 'liens') match.equipes.forEach((equipe, n) => {
    if (!aDesLiens(equipe) && !pageVide(n)) noter(false, `${nomAffiche(match, n)} : ni site ni réseau pour l'écran de fin`, finPossible(match) ? '' : "L'écran de fin ne sera pas affiché.", ['equipes', `equipe${n}`, true]);
  });
  const gagnants = sansFilage(match).etoiles.filter((e) => gagnant(match, e)).length;
  // Pendant la remise, une étoile désignée est normale : seules celles qui la précèdent sont signalées.
  const ici = masque(scene) ? avantNoir : scene;
  if (gagnants && (ici.type === 'attente' || ici.type === 'ouverture' || !historique.length)) noter(false, `${gagnants} étoile${gagnants > 1 ? 's' : ''} déjà désignée${gagnants > 1 ? 's' : ''}`, '« Effacer les gagnants » repart de zéro.', ['ceremonie']);
  return liste;
}

const aVerifier = () => verifications().filter((v) => !v.bon).length;

function dessinerVerification() {
  const liste = verifications();
  const points = liste.filter((v) => !v.bon).length;
  $('bilan-verification').textContent = points ? `${points} point${points > 1 ? 's' : ''} à regarder` : 'Tout est prêt';
  $('verification').replaceChildren(...liste.sort((x, y) => x.bon - y.bon).map(({ bon, texte, aide, vers }) => creer('li', { className: bon ? 'bon' : 'attention' },
    creer('button', { type: 'button', onclick: () => allerReglage(...vers) },
      creer('span', { className: 'signe', textContent: bon ? '✓' : '!', ariaLabel: bon ? 'En ordre' : 'À regarder' }),
      creer('span', {}, creer('span', { textContent: texte }), ...(aide ? [creer('small', { textContent: aide })] : []))))));
}

// « page » : le réglage est dans le bloc replié « Site web, réseaux et prochaines dates ».
function allerReglage(rubrique, equipe, page) {
  changerMode('preparer');
  ongletActif.rubrique = rubrique;
  if (equipe) ongletActif.equipes = equipe;
  majOnglets();
  montrerApercu({ calme: true });
  if (page) {
    const details = $('equipes').children[Number(equipe.slice(-1))].querySelector('details');
    details.open = true;
    details.scrollIntoView({ block: 'center' });
    choisirVue('troupe');
  }
  $(equipe ? 'onglets-equipes' : 'onglets-rubrique').querySelector('[aria-selected=true]').focus();
}
