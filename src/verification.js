// Vérification avant match : elle signale, sans jamais rien bloquer. Un clic mène au réglage concerné.
const EFFECTIF = { min: 5, max: 6 };

function verifications() {
  const liste = [];
  const noter = (bon, texte, aide, vers) => liste.push({ bon, texte, aide, vers });
  const enumerer = (noms) => (noms.length > 4 ? `${noms.slice(0, 3).join(', ')} et ${noms.length - 3} autres` : new Intl.ListFormat('fr').format(noms));

  const autreEcran = etatEcrans.ecrans.some((e) => !e.regie);
  if (etatEcrans.ouvert) noter(true, 'Écran public affiché', '', ['public', 'projection']);
  else noter(false, autreEcran ? 'Écran public non affiché' : 'Aucun deuxième écran détecté', autreEcran ? "Ouvrez-le avant l'entrée du public." : 'Branchez le projecteur, puis choisissez « Étendre » (touches Windows + P).', ['public', 'projection']);

  const effectifs = match.equipes.map((e) => joueursNommes(e).length);
  match.equipes.forEach((equipe, n) => {
    const nombre = effectifs[n];
    const vers = ['preparation', `equipe${n}`];
    const habituel = nombre >= EFFECTIF.min && nombre <= EFFECTIF.max;
    noter(habituel, `${nomAffiche(match, n)} : ${nombre} joueureuse${nombre > 1 ? 's' : ''}`, habituel ? '' : `Effectif inhabituel : une équipe en compte ${EFFECTIF.min} ou ${EFFECTIF.max}.`, vers);
    const sansPhoto = joueursNommes(equipe).filter((j) => !j.photo).map((j) => j.nom.trim());
    if (nombre) noter(!sansPhoto.length, sansPhoto.length ? `Photo manquante : ${enumerer(sansPhoto)}` : `${nomAffiche(match, n)} : toutes les photos`, '', vers);
    if (!equipe.logo) noter(false, `${nomAffiche(match, n)} : pas de logo`, '', vers);
  });
  const [a, b] = effectifs;
  if (a !== b) noter(false, `Équipes déséquilibrées : ${a} contre ${b}`, '', ['preparation', `equipe${a < b ? 0 : 1}`]);

  const i = match.etoiles.findIndex((e) => e.de === 'public');
  if (i >= 0) {
    const vers = ['etoiles', `etoile${i}`];
    noter(voteVisible(), voteVisible() ? 'Lien de vote renseigné' : match.vote.trim() ? "Lien de vote invalide" : 'Lien de vote vide', voteVisible() ? '' : 'Le QR code ne sera pas affiché.', vers);
  }
  const gagnants = sansFilage(match).etoiles.filter((e) => gagnant(match, e)).length;
  if (gagnants && !remises.size) noter(false, `${gagnants} étoile${gagnants > 1 ? 's' : ''} déjà désignée${gagnants > 1 ? 's' : ''}`, '« Effacer les gagnants » repart de zéro.', ['etoiles', 'reglages']);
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

function allerReglage(partie, cle) {
  if (partie === 'preparation') replier(false);
  if (partie === 'public') deplier(true);
  ongletActif[partie] = cle;
  majOnglets();
  $(`onglets-${partie}`).querySelector(`[data-onglet="${cle}"]`).focus();
}
