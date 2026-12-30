const $ = (id) => document.getElementById(id);

function matchNeuf() {
  return {
    titre: "Match d'improvisation",
    logo: '',
    tailleLogo: 1,
    equipes: [
      equipeNeuve('Rouges', '#c4161c'),
      equipeNeuve('Bleus', '#1450a3'),
    ],
    vote: '',
    dureeVote: 60,
    texteAvantVote: 'Vote du public',
    texteSousAvantVote: '',
    texteVote: 'Votez pour votre étoile',
    texteAdresse: '',
    texteFinVote: 'Le vote est terminé',
    fin: 'aucune',
    texteFin: 'Merci à toutes et à tous !',
    texteSousFin: '',
    apparition: 'montee',
    vitesse: 1,
    animerFond: true,
    vitesseFond: 1,
    ampleurFond: 1,
    lumiereFond: 1,
    etapesMasquees: [],
    cadrer: true,
    annulation: 'carton',
    texteCarton: 'Erreur de manipulation !',
    bibliotheque: {},
    theme: { ...THEMES[0] },
    themes: {},
    etoiles: [etoileVide(0), etoileVide(1), etoileVide('public')],
  };
}
function etoileVide(de, titre = '') { return { de, titre, joueur: null, autre: false, nom: '' }; }
// Retire la personne désignée ; pendant un filage, la vraie étoile mise de côté reste en place.
function vider({ de, titre, vrai }) { return { ...etoileVide(de, titre), ...(vrai && { vrai }) }; }
function equipeNeuve(nom, couleur) {
  return { id: crypto.randomUUID(), article: 'les', nom, couleur, logo: '', tailleLogo: 1, tailleLogoPersonne: 1, joueurs: Array.from({ length: 6 }, joueurVide), site: '', reseaux: [], dates: [], qr: 'site' };
}
function joueurVide() { return { id: crypto.randomUUID(), nom: '', numero: '', photo: '', detouree: '', garderFond: false, fondCarte: '' }; }

let match = matchNeuf();
let scene = { type: 'attente' };
let avantNoir = null;
let historique = [];
let remises = new Set(); // étoiles déjà révélées depuis le début de la remise
let etatEcrans = { ecrans: [], cible: null, ouvert: false };
let minuterie = null;

const remise = (i) => Boolean(match.etoiles[i] && gagnant(match, match.etoiles[i]));
const voteVisible = () => match.etoiles.some((e) => e.de === 'public') && adresseVote(match) !== '';
// Écran noir et écran de secours se posent par-dessus la remise, qui reprend ensuite où elle en était.
const masque = (s) => s.type === 'noir' || s.type === 'secours';
const memeScene = (a, b) => a.type === b.type && a.etoile === b.etoile && a.equipe === b.equipe && Boolean(a.choisi) === Boolean(b.choisi);

// Ordre du spectacle : attente, ouverture, étoile de chaque équipe, annonce du vote, vote du public,
// pages des troupes pendant le dépouillement, étoile du public, récapitulatif, écran de fin.
// Rien ne s'enchaîne tout seul : la régie suit le rythme du maître ou de la maîtresse de cérémonie.
function suivante(passer = false) {
  const ici = masque(scene) ? avantNoir : scene;
  const active = (cle) => etapeActive(match, cle);
  if (ici.type === 'attente' && active('ouverture')) return { type: 'ouverture' };
  // Sans mise en grand, l'étoile est finie dès que la personne est désignée.
  const finie = ici.type === 'annonce' && ici.choisi && !miseEnGrand(ici.etoile) ? ici.etoile : -1;
  if (ici.type === 'annonce' && !passer && finie < 0) return apresAnnonce(ici);
  if (ici.type === 'avant-vote' && active('vote')) return sceneVote();
  const fin = finPossible(match) ? { type: 'fin' } : null;
  if (ici.type === 'fin') return null;
  if (ici.type === 'toutes') return fin;
  if (ici.type === 'troupe' && troupeApres(ici.equipe)) return troupeApres(ici.equipe);
  // La régie peut commencer par l'équipe de son choix : on enchaîne sur celles qui restent.
  const reste = match.etoiles.findIndex((e, i) => i !== finie && !remises.has(i) && active(cleEtoile(e)));
  // Le vote et les pages des troupes viennent à la place de l'étoile du public, même si elle est désactivée.
  const publique = match.etoiles.findIndex((e) => e.de === 'public');
  if (publique >= 0 && (active('etoile-public') ? reste === publique : reste < 0 || reste > publique)) {
    if (voteVisible() && !remises.has('vote')) {
      if (active('avant-vote')) return { type: 'avant-vote' };
      if (active('vote')) return sceneVote();
    }
    if (!remises.has('troupes') && troupeApres(-1)) return troupeApres(-1);
  }
  if (reste >= 0) return { type: 'annonce', etoile: reste };
  return active('toutes') && match.etoiles.some((_, i) => remise(i)) ? { type: 'toutes' } : fin;
}

function troupeApres(n) {
  const suite = match.equipes.findIndex((e, i) => i > n && !pageTroupe(e).vide && etapeActive(match, `troupe-${i}`));
  return suite < 0 ? null : { type: 'troupe', equipe: suite };
}

// L'heure de fin est fixée au lancement du vote (voir montrer). Si on y revient pendant
// que le temps court, le compte à rebours continue ; repasser par l'annonce le remet à zéro.
let voteEnCours = null;
function sceneVote() { return voteEnCours && !voteClos(voteEnCours) ? voteEnCours : { type: 'vote' }; }

// Toutes les étapes dans l'ordre du spectacle, pour passer de l'une à l'autre.
function etapes() {
  const liste = [{ nom: "Écran d'attente", scene: { type: 'attente' } }, { nom: 'Annonce de la remise', scene: { type: 'ouverture' } }];
  const etoile = (e, i) => liste.push(
    { nom: titreEtoile(match, e), scene: { type: 'annonce', etoile: i } },
    { nom: remise(i) ? `Mise en valeur ${dePersonne(gagnant(match, e).nom)}` : "Mise en valeur de l'étoile", scene: { type: 'revelation', etoile: i }, bloque: !remise(i) && "Désignez d'abord la personne" });
  const premiere = match.etoiles.findIndex((e) => e.de === 'public');
  const avant = premiere < 0 ? match.etoiles.length : premiere;
  match.etoiles.forEach((e, i) => { if (i < avant) etoile(e, i); });
  if (premiere >= 0) {
    const bloque = !voteVisible() && "Entrez d'abord l'adresse du formulaire de vote";
    liste.push({ nom: 'Annonce du vote', scene: { type: 'avant-vote' }, bloque }, { nom: 'QR code et compte à rebours', scene: { type: 'vote' }, bloque });
  }
  match.equipes.forEach((equipe, n) => liste.push({ nom: `Page ${deLEquipe(match, n)}`, scene: { type: 'troupe', equipe: n },
    bloque: pageTroupe(equipe).vide && 'Remplissez le site, les réseaux ou les dates de cette équipe' }));
  match.etoiles.forEach((e, i) => { if (i >= avant) etoile(e, i); });
  liste.push({ nom: 'Récapitulatif', scene: { type: 'toutes' }, bloque: !match.etoiles.some((_, i) => remise(i)) && "Aucune étoile n'est encore remise" });
  if (match.fin !== 'aucune') liste.push({ nom: nomFin(), scene: { type: 'fin' }, bloque: !finPossible(match) && "Remplissez le site ou les réseaux d'au moins une équipe" });
  return liste;
}

const enMinuscule = (texte) => texte[0].toLowerCase() + texte.slice(1);
const nomFin = () => `Écran de fin (${enMinuscule(FINS[match.fin])})`;
const cleEtape = (s) => `${s.type}${s.etoile ?? s.equipe ?? ''}`;
let vues = new Set(); // étapes déjà montrées au public

function dessinerEtapes() {
  const ici = masque(scene) ? avantNoir : scene;
  const active = document.activeElement?.dataset.etape;
  const proposees = etapes().filter(({ scene: s }) => sceneActive(s) || cleEtape(s) === cleEtape(ici));
  $('etapes').replaceChildren(...proposees.map(({ nom, scene: s, bloque }) => {
    const cle = cleEtape(s);
    const bouton = creer('button', { type: 'button', disabled: Boolean(bloque), title: bloque || '', onclick: () => allerEtape(s) }, creer('span', { textContent: nom }));
    bouton.dataset.etape = cle;
    if (cle === cleEtape(ici)) bouton.setAttribute('aria-current', 'step');
    else if (vues.has(cle)) bouton.append(creer('span', { className: 'vue', textContent: '✓', ariaLabel: 'déjà montrée' }));
    return creer('li', {}, bouton);
  }));
  if (active) $('etapes').querySelector(`[data-etape="${active}"]`)?.focus();
}

function allerEtape(s) {
  const ici = masque(scene) ? avantNoir : scene;
  if (cleEtape(s) !== cleEtape(ici) || (s.type === 'vote' && voteClos(ici))) return aller(s.type === 'vote' ? sceneVote() : s);
  if (masque(scene)) revenirDuNoir();
}

function lancerVote() {
  if (match.dureeVote > 0) Object.assign(scene, { duree: match.dureeVote, fin: Date.now() + match.dureeVote * 1000 });
}

function prolongerVote() {
  const s = masque(scene) ? avantNoir : scene;
  const reste = Math.max(0, (s.fin - Date.now()) / 1000);
  s.duree = Math.max(s.duree, reste + 30);
  s.fin = Date.now() + (reste + 30) * 1000;
  diffuser();
  majChrono();
}

// Comme si le temps était écoulé. « Ajouter 30 s » rouvre le vote en cas d'erreur.
function terminerVote() {
  const s = masque(scene) ? avantNoir : scene;
  s.fin = Date.now();
  diffuser();
  majChrono();
}

function majChrono() {
  const s = masque(scene) ? avantNoir : scene;
  $('chrono').hidden = s.type !== 'vote' || !s.fin;
  if ($('chrono').hidden) return;
  $('terminer-vote').disabled = voteClos(s);
  $('chrono').firstElementChild.textContent = voteClos(s) ? 'Vote terminé' : `Fin du vote dans ${tempsRestant(s).texte}`;
}

function apresAnnonce({ etoile, choisi }) {
  if (!remise(etoile)) return null;
  // La personne est d'abord mise en valeur au milieu de son équipe, puis montrée en grand.
  const presentee = formation(match, match.etoiles[etoile]).length > 0 && !match.etoiles[etoile].autre;
  return presentee && !choisi ? { type: 'annonce', etoile, choisi: true } : { type: 'revelation', etoile };
}

// La première étape gardée. Le vote n'en est jamais une : son compte à rebours partirait tout seul.
function premiereScene() {
  const premiere = etapes().find(({ scene: s, bloque }) => sceneActive(s) && !bloque);
  return premiere && premiere.scene.type !== 'vote' ? premiere.scene : { type: 'attente' };
}

function recommencer() {
  avantNoir = null;
  historique = [];
  remises = new Set();
  vues = new Set();
  voteEnCours = null;
  entrer(premiereScene());
}

// « de Marie », « d'Inès ». Devant un h, aspiré dans beaucoup de prénoms, on garde « de ».
const dePersonne = (nom) => (/^[aeiouyàâéèêëîïôöùûüœ]/i.test(nom) ? `d'${nom}` : `de ${nom}`);

// Les mêmes noms que dans le déroulé.
function nomScene(s) {
  if (s.type === 'attente') return "Écran d'attente";
  if (s.type === 'toutes') return 'Récapitulatif';
  if (s.type === 'fin') return nomFin();
  if (s.type === 'ouverture') return 'Annonce de la remise';
  if (s.type === 'avant-vote') return 'Annonce du vote';
  if (s.type === 'vote') return 'QR code et compte à rebours';
  if (s.type === 'troupe') return `Page ${deLEquipe(match, s.equipe)}`;
  if (s.type === 'annonce' && !s.choisi) return titreEtoile(match, match.etoiles[s.etoile]);
  const { nom } = gagnant(match, match.etoiles[s.etoile]);
  return `${s.choisi ? 'Désignation' : 'Mise en valeur'} ${dePersonne(nom)}`;
}

function diffuser(options = {}) {
  pont.afficher({ match, scene, ...options });
  montrerApercu(vueApercu() ? {} : options);
}

// Change de scène et retient ce qui a été montré, sans rien envoyer à l'écran.
function entrer(nouvelle) {
  scene = nouvelle;
  if (scene.type === 'attente') vues = new Set();
  if (['attente', 'ouverture', 'avant-vote'].includes(scene.type)) voteEnCours = null;
  if (!masque(scene)) vues.add(cleEtape(scene));
  if (scene.type === 'attente' || scene.type === 'ouverture') remises = new Set();
  if (scene.type === 'vote') {
    remises.add('vote');
    if (!scene.fin) lancerVote();
    voteEnCours = scene.fin ? scene : null;
  }
  if (scene.type === 'avant-vote' && !etapeActive(match, 'vote')) remises.add('vote');
  if (scene.type === 'annonce' && scene.choisi && !miseEnGrand(scene.etoile)) remises.add(scene.etoile);
  if (scene.type === 'troupe') remises.add('troupes');
  if (scene.type === 'revelation') remises.add(scene.etoile);
}

function montrer(nouvelle, options) {
  entrer(nouvelle);
  // L'onglet de l'étoile présentée s'ouvre tout seul.
  const suivie = scene.etoile ?? (scene.type.endsWith('vote') ? match.etoiles.findIndex((e) => e.de === 'public') : -1);
  if (suivie >= 0) ongletActif.etoiles = `etoile${suivie}`;
  diffuser(options);
  majCommandes();
}

function aller(nouvelle) {
  if (masque(nouvelle)) {
    if (scene.type === nouvelle.type) return revenirDuNoir();
    if (!masque(scene)) avantNoir = scene;
  } else {
    const ici = masque(scene) ? avantNoir : scene;
    if (!memeScene(ici, nouvelle)) historique.push({ scene: ici, remises: new Set(remises) });
    avantNoir = null;
  }
  montrer(nouvelle);
}

function revenirDuNoir() {
  const retour = avantNoir;
  avantNoir = null;
  montrer(retour);
}

function avancer() {
  const cible = suivante();
  if (cible) aller(cible);
  else if (designableAuHasard().length) designerAuHasard();
}

function reculer() {
  if (masque(scene)) return revenirDuNoir();
  const avant = historique.pop();
  if (!avant) return;
  montrer(encoreValable(avant.scene) ? avant.scene : repli(avant.scene));
  remises = avant.remises;
  majCommandes();
}

const effetChoisi = () => (match.annulation === 'discrete' ? { calme: true }
  : { effet: { type: match.annulation, texte: match.texteCarton.trim() || 'Erreur de manipulation !' } });

// Retire l'étoile donnée par erreur et revient à la présentation des équipes.
const annulable = () => !masque(scene) && scene.etoile !== undefined && (scene.type === 'revelation' || Boolean(scene.choisi));
function annulerSelection() {
  if (!annulable()) return;
  const i = scene.etoile;
  match.etoiles[i] = vider(match.etoiles[i]);
  remises.delete(i);
  while (historique.length && historique.at(-1).scene.etoile === i) historique.pop();
  dessinerEtoiles();
  montrer({ type: 'annonce', etoile: i }, effetChoisi());
  clearTimeout(minuterie);
  minuterie = setTimeout(enregistrer, 400);
}

function majCommandes() {
  $('annuler-direct').disabled = !annulable();
  const ici = masque(scene) ? avantNoir : scene;
  const apres = suivante();
  const hasard = !apres && designableAuHasard().length > 0;
  $('suivant').disabled = !apres && !hasard;
  $('suivant').textContent = apres ? `Suivant : ${nomScene(apres)}` : hasard ? "Suivant : Désignation au hasard"
    : ici.type === 'annonce' ? "Choisissez qui reçoit l'étoile" : 'Fin de la remise';
  const attend = scene.type === 'annonce' && !remise(scene.etoile);
  $('passer').hidden = !attend;
  $('consigne').textContent = scene.type !== 'annonce' || !formation(match, match.etoiles[scene.etoile]).length ? ''
    : scene.choisi && !miseEnGrand(scene.etoile) ? "Cliquez sur quelqu'un d'autre pour changer."
    : scene.choisi ? "Recliquez sur la personne pour l'afficher en grand, ou sur quelqu'un d'autre pour changer." : "Cliquez sur la personne dans l'aperçu pour la désigner.";
  $('precedent').disabled = !masque(scene) && historique.length === 0;
  majChrono();
  dessinerEtapes();
  dessinerVerification();
  majOnglets();
  for (const type of ['noir', 'secours']) $(type).setAttribute('aria-pressed', scene.type === type);
}

function enregistrer() {
  clearTimeout(minuterie);
  minuterie = null;
  archiver();
  if (!pont.enregistrer(sansFilage(match), fichierModifie())) avertir("Le match n'a pas pu être enregistré sur cet ordinateur.");
  dessinerFichier();
}

function encoreValable(s) {
  if (s.type === 'vote' || s.type === 'avant-vote') return voteVisible();
  if (s.type === 'troupe') return !pageTroupe(match.equipes[s.equipe]).vide;
  if (s.type === 'toutes') return match.etoiles.some((_, i) => remise(i));
  if (s.type === 'fin') return finPossible(match);
  if (s.type === 'annonce') return s.etoile < match.etoiles.length && (!s.choisi || remise(s.etoile));
  return s.etoile === undefined || remise(s.etoile);
}

// Choix annulé pendant la présentation : l'équipe reste à l'écran.
// Écran de fin retiré pendant qu'il est affiché : le récapitulatif revient.
function repli(s) {
  if (s.type === 'fin' && encoreValable({ type: 'toutes' })) return { type: 'toutes' };
  return s.type === 'annonce' && s.etoile < match.etoiles.length ? { type: 'annonce', etoile: s.etoile } : premiereScene();
}

function modifie() {
  // L'étoile affichée vient d'être vidée ou supprimée : retour au début.
  if (!encoreValable(scene)) scene = repli(scene);
  if (avantNoir && !encoreValable(avantNoir)) avantNoir = repli(avantNoir);
  diffuser();
  majCommandes();
  clearTimeout(minuterie);
  minuterie = setTimeout(enregistrer, 400);
}

// Renvoie de quoi reprendre les gagnants, sans toucher aux étoiles ajoutées, renommées ou remises entre-temps.
function effacerGagnants() {
  const avant = match.etoiles;
  const vides = avant.map(vider);
  match.etoiles = [...vides];
  return () => {
    match.etoiles = match.etoiles.map((e) => (vides.includes(e) ? { ...avant[vides.indexOf(e)], titre: e.titre } : e));
    dessinerEtoiles();
    modifie();
  };
}

// Les équipes remplies sont gardées pour les prochains matchs.
function archiver() {
  for (const e of match.equipes) {
    if (e.logo || joueursNommes(e).length) match.bibliotheque[e.id] = structuredClone(e);
  }
}

function changerEquipe(n, equipe) {
  $('message').hidden = true; // un « Annuler » encore affiché concernerait l'équipe remplacée
  archiver();
  match.equipes[n] = equipe;
  match.etoiles = match.etoiles.map((e) => etoileVide(e.de, e.titre));
  detailsOuverts.delete(n);
  recommencer();
  dessinerEquipes();
  dessinerEtoiles();
  modifie();
  detourerPhotosEnAttente();
}

// La première équipe est à gauche et passe la première partout. Les étoiles déjà remises suivent leur équipe,
// même au milieu de la présentation.
function inverserEquipes() {
  $('message').hidden = true; // un « Annuler » encore affiché rendrait des étoiles à la mauvaise équipe
  const places = match.etoiles.flatMap((e, i) => (typeof e.de === 'number' ? [i] : []));
  const etoileApres = (i) => (places.includes(i) ? places[places.length - 1 - places.indexOf(i)] : i);
  const etoiles = [];
  match.etoiles.forEach((e, i) => { etoiles[etoileApres(i)] = typeof e.de === 'number' ? { ...e, de: 1 - e.de } : e; });
  match.etoiles = etoiles;
  match.equipes.reverse();
  match.etapesMasquees = match.etapesMasquees.map((cle) => cle.replace(/-([01])$/, (_, n) => `-${1 - n}`));

  const suivre = (s) => {
    if (!s) return s;
    if (s.etoile !== undefined) return { ...s, etoile: etoileApres(s.etoile) };
    return s.equipe === undefined ? s : { ...s, equipe: 1 - s.equipe };
  };
  const suivreRemises = (r) => new Set([...r].map((i) => (typeof i === 'number' ? etoileApres(i) : i)));
  const cles = new Map([...match.etoiles.keys()].flatMap((etoile) => ['annonce', 'revelation'].map((type) => ({ type, etoile })))
    .concat([0, 1].map((equipe) => ({ type: 'troupe', equipe }))).map((s) => [cleEtape(s), cleEtape(suivre(s))]));
  scene = suivre(scene);
  avantNoir = suivre(avantNoir);
  historique = historique.map((h) => ({ scene: suivre(h.scene), remises: suivreRemises(h.remises) }));
  remises = suivreRemises(remises);
  vues = new Set([...vues].map((cle) => cles.get(cle) ?? cle));
  const ouverts = [...detailsOuverts];
  detailsOuverts.clear();
  for (const n of ouverts) detailsOuverts.add(1 - n);
  ongletActif.equipes = ongletActif.equipes === 'equipe0' ? 'equipe1' : 'equipe0';
  ongletActif.etoiles = ongletActif.etoiles.replace(/\d+$/, (i) => etoileApres(Number(i)));

  dessinerEquipes();
  dessinerEtoiles();
  // L'écran en cours change de côté sans rejouer son entrée.
  diffuser({ calme: true });
  modifie();
}

// Remplace une équipe ; « Annuler » la ramène, avec les étoiles déjà désignées si aucune autre ne l'a été entre-temps.
function remplacerEquipe(n, equipe, texte) {
  const avant = match.equipes[n];
  const etoiles = match.etoiles;
  changerEquipe(n, equipe);
  const vides = match.etoiles;
  avertir(texte, () => {
    const intactes = match.etoiles.length === vides.length && match.etoiles.every((e, i) => e === vides[i]);
    changerEquipe(n, avant);
    if (!intactes) return;
    match.etoiles = etoiles;
    dessinerEtoiles();
    modifie();
  });
}

function choixEquipe(n) {
  const enregistrees = Object.values(match.bibliotheque).filter((e) => e.nom.trim() && !match.equipes.some((x) => x.id === e.id));
  const choix = creer('select', { className: 'equipe-choisie', ariaLabel: `Changer l'équipe ${n + 1}` },
    new Option("Changer d'équipe…", ''),
    ...enregistrees.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((e) => new Option(e.nom, e.id)),
    new Option('Nouvelle équipe', 'nouvelle'));
  choix.onchange = () => {
    const parti = `${nomAffiche(match, n)} : équipe remplacée.`;
    if (choix.value === 'nouvelle') remplacerEquipe(n, equipeNeuve('', match.equipes[n].couleur), parti);
    else if (choix.value) remplacerEquipe(n, structuredClone(match.bibliotheque[choix.value]), parti);
  };
  return choix;
}

function oublierEquipe(n) {
  const avant = match.equipes[n];
  remplacerEquipe(n, equipeNeuve('', avant.couleur), `Équipe ${avant.nom.trim() || n + 1} supprimée.`);
  delete match.bibliotheque[avant.id];
  dessinerEquipes();
}

const themeDOrigine = () => THEMES_FOURNIS.some((t) => t.id === match.theme.id);

// Un thème fourni n'est jamais modifié : le premier réglage en crée une copie.
function reglerTheme(reglage) {
  if (themeDOrigine()) {
    match.theme = { ...match.theme, id: crypto.randomUUID(), nom: `${match.theme.nom} (copie)`, ...reglage };
    match.themes[match.theme.id] = match.theme;
    dessinerTheme();
  } else {
    Object.assign(match.theme, reglage);
    match.themes[match.theme.id] = match.theme;
  }
  majLisibilite();
  if (reglage.accent) dessinerEtoiles();
  modifie();
}

function contraste(a, b) {
  const lum = (c) => [1, 3, 5].map((p) => parseInt(c.slice(p, p + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
  const [clair, sombre] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

function majLisibilite() {
  const e = $('theme-avance').querySelector('.erreur');
  if (e) e.hidden = contraste(match.theme.fond, match.theme.texte) >= 4.5;
  $('fond-anime').hidden = Boolean(match.theme.image) || !DECORS[match.theme.decor].couches;
}

function prendreTheme(theme) {
  $('message').hidden = true; // un « Annuler » encore affiché concernerait l'autre thème
  match.theme = theme;
  dessinerTheme();
  dessinerEtoiles();
  modifie();
}

async function importerTheme() {
  try {
    const importe = await pont.importer('theme');
    if (!importe) return;
    const theme = { ...themeValide(importe), id: crypto.randomUUID() };
    match.themes[theme.id] = theme;
    prendreTheme(theme);
    avertir(`Thème « ${theme.nom} » importé.`);
  } catch {
    avertir("Ce fichier n'est pas un thème du logiciel. Rien n'a été modifié.");
  }
}

async function sauverTheme() {
  try {
    const nom = await pont.exporter('theme', match.theme, match.theme.nom);
    if (nom) avertir(`Thème enregistré dans « ${nom} ».`);
  } catch {
    avertir("Le thème n'a pas pu être enregistré à cet endroit.");
  }
}

function supprimerTheme() {
  const avant = match.theme;
  delete match.themes[avant.id];
  prendreTheme({ ...THEMES[0] });
  avertir(`Thème « ${avant.nom} » supprimé.`, () => { match.themes[avant.id] = avant; prendreTheme(avant); });
}

let themeOuvert = false;
function dessinerTheme() {
  const t = match.theme;
  const choix = creer('select', {});
  const groupe = (nom, liste) => liste.length && choix.append(creer('optgroup', { label: nom }, ...liste.map((x) => new Option(x.nom, x.id, false, x.id === t.id))));
  groupe('Thèmes fournis', THEMES);
  groupe('Ambiances Improjector', THEMES_IMPROJECTOR);
  groupe('Mes thèmes', Object.values(match.themes));
  choix.onchange = () => prendreTheme(match.themes[choix.value] || { ...THEMES_FOURNIS.find((x) => x.id === choix.value) });

  const nom = creer('input', { value: t.nom, maxLength: 40 });
  nom.onchange = () => { if (nom.value.trim()) reglerTheme({ nom: nom.value.trim() }); dessinerTheme(); };
  const couleur = (cle, texte) => {
    const logos = () => [{ nom: 'Logo du match', adresse: match.logo }, ...match.equipes.map((q) => ({ nom: `Logo : ${q.nom}`, adresse: q.logo }))];
    const e = boutonCouleur(texte, () => match.theme[cle], logos, (c, enCours) => { if (!enCours || !themeDOrigine()) reglerTheme({ [cle]: c }); });
    return creer('div', { className: 'reglage-couleur' }, e, texte);
  };
  const liste = (cle, texte, valeurs) => {
    const e = creer('select', {}, ...Object.entries(valeurs).map(([v, n]) => new Option(n.nom || n, v, false, v === t[cle])));
    e.onchange = () => reglerTheme({ [cle]: e.value });
    return creer('label', { className: 'champ' }, texte, e);
  };
  const image = creer('div', { className: 'rangee' }, creer('button', { type: 'button', textContent: t.image ? "Changer l'image de fond" : 'Ajouter une image de fond',
    onclick: () => prendreImage((a) => changerImage("L'image de fond", 'e', t.image, a, (x) => { reglerTheme({ image: x }); dessinerTheme(); })) }));
  if (t.image) image.append(creer('button', { type: 'button', className: 'discret', textContent: 'Retirer', onclick: () => changerImage("L'image de fond", 'e', t.image, '', (x) => { reglerTheme({ image: x }); dessinerTheme(); }) }));

  const details = creer('details', { open: themeOuvert }, creer('summary', { textContent: 'Modifier le thème' }),
    creer('label', { className: 'champ' }, 'Nom du thème', nom),
    creer('div', { className: 'couleurs' }, couleur('fond', 'Fond'), couleur('texte', 'Texte'), couleur('accent', 'Étoile du public')),
    creer('p', { className: 'erreur', textContent: 'Le texte se distingue mal du fond : il sera difficile à lire dans la salle.' }),
    liste('police', 'Police', POLICES), liste('motif', "Motif sur les couleurs d'équipe", MOTIFS), liste('coins', 'Coins des photos', COINS),
    liste('decor', "Décor (une image de fond le remplace)", Object.fromEntries(Object.entries(DECORS).map(([v, d]) => [v, d.nom]))), image);
  details.ontoggle = () => { themeOuvert = details.open; };
  const actions = creer('div', { className: 'rangee' },
    creer('button', { type: 'button', textContent: 'Enregistrer le thème…', onclick: sauverTheme }),
    creer('button', { type: 'button', textContent: 'Importer un thème…', onclick: importerTheme }));
  if (!themeDOrigine()) actions.append(creer('button', { type: 'button', className: 'discret', textContent: 'Supprimer ce thème', onclick: supprimerTheme }));
  const credit = t.decor === 'aucun' ? '' : creer('p', { className: 'aide', textContent: "D'après Improjector, de Cyril Gauthier et Thomas Melchiorri, licence CC BY-NC-SA. Fonds redessinés, polices remplacées." });
  $('theme').replaceChildren(creer('label', { className: 'champ' }, "Thème de l'écran public", choix), credit);
  $('theme-avance').replaceChildren(details, actions);
  majLisibilite();
}

// Redessine seulement la photo d'une personne. Recréer toute la liste ferait perdre le curseur
// à qui écrit un nom, et ses lettres deviendraient des raccourcis (S, B).
function majPhoto(joueur) {
  const ligne = $('equipes').querySelector(`[data-joueur="${joueur.id}"]`);
  if (ligne) {
    const ancienne = ligne.querySelector('.vignette');
    const active = ancienne === document.activeElement;
    const nouvelle = vignette(joueur, ancienne.dataset.qui);
    ancienne.replaceWith(nouvelle);
    if (active) nouvelle.focus();
    ligne.querySelector('.options-photo')?.remove();
    if (joueur.photo && photoOuverte === joueur.id) ligne.append(optionsPhoto(joueur));
  }
  for (const bouton of $('liste').querySelectorAll(`[data-joueur="${joueur.id}"]`)) {
    bouton.querySelector('img')?.remove();
    if (joueur.photo) bouton.prepend(creer('img', { src: photoDe(joueur).adresse, alt: '' }));
  }
}

const detourages = new Set(); // photos en cours de détourage
async function detourerPhoto(joueur) {
  const originale = joueur.photo;
  detourages.add(joueur.id);
  majPhoto(joueur);
  try {
    const adresse = await pont.detourer(originale);
    if (joueur.photo === originale) joueur.detouree = adresse;
  } catch {
    if (joueur.photo === originale) joueur.garderFond = true;
    avertir(`Le fond de la photo ${joueur.nom.trim() ? `de ${joueur.nom.trim()} ` : ''}n'a pas pu être retiré. La photo d'origine est gardée.`);
  }
  detourages.delete(joueur.id);
  majPhoto(joueur);
  modifie();
  chercherVisages();
}

function detourerPhotosEnAttente() {
  for (const joueur of match.equipes.flatMap((e) => e.joueurs)) {
    if (joueur.photo && !joueur.detouree && !joueur.garderFond && !detourages.has(joueur.id)) detourerPhoto(joueur);
  }
  chercherVisages();
}

// Cherche les visages des photos montrées qui n'ont pas encore été regardées.
const recherches = new Set();
async function chercherVisages() {
  for (const joueur of match.equipes.flatMap((e) => e.joueurs)) {
    const champ = champVisage(joueur);
    const { adresse } = photoDe(joueur);
    if (!adresse || joueur[champ] !== undefined || detourages.has(joueur.id) || recherches.has(adresse)) continue;
    recherches.add(adresse);
    const visage = await pont.chercherVisage(adresse).catch(() => null);
    recherches.delete(adresse);
    // Entre-temps, la photo a pu changer ou le cercle être posé à la main.
    if (photoDe(joueur).adresse !== adresse || joueur[champ] !== undefined) continue;
    joueur[champ] = visage;
    if (photoOuverte === joueur.id) majPhoto(joueur);
    modifie();
  }
}

let finMessage = null;
function avertir(texte, annuler, action = 'Annuler', duree = 8000) {
  $('annuler').textContent = action;
  $('message').firstElementChild.textContent = texte;
  $('annuler').hidden = !annuler;
  $('annuler').onclick = () => { annuler(); $('message').hidden = true; };
  $('message').hidden = false;
  clearTimeout(finMessage);
  finMessage = setTimeout(() => { $('message').hidden = true; }, duree);
}

async function prendreImage(suite) {
  try {
    const adresse = await pont.choisirImage();
    if (!adresse) return;
    if (await imageLisible(adresse)) suite(adresse);
    else avertir("Cette image est illisible : le fichier est abîmé ou n'est pas une image. Rien n'a été modifié.");
  } catch {
    avertir("Cette image n'a pas pu être ouverte.");
  }
}

// Remplace ou retire une image ; celle d'avant peut revenir.
function changerImage(nom, accord, avant, apres, poser) {
  $('message').hidden = true;
  poser(apres);
  if (avant && avant !== apres) avertir(`${nom} est ${apres ? 'remplacé' : 'retiré'}${accord}.`, () => poser(avant));
}

function creer(balise, proprietes, ...enfants) {
  const e = Object.assign(document.createElement(balise), proprietes);
  e.append(...enfants);
  return e;
}

// La même lecture pour tous les curseurs, et le même geste pour revenir au départ.
const enPourcent = (valeur) => (Number(valeur) === 100 ? 'Normale' : `${valeur} %`);
function retourNormal(curseur) {
  curseur.title = 'Double-clic pour revenir à la valeur normale';
  curseur.ondblclick = () => {
    curseur.value = 100;
    curseur.dispatchEvent(new Event('input'));
    curseur.dispatchEvent(new Event('change'));
  };
}

// Taille du logo d'une équipe ou du match, en pourcentage de la taille d'origine.
function reglageLogo(nom, objet, max, cle = 'tailleLogo') {
  const valeur = creer('output', {});
  const curseur = creer('input', { type: 'range', min: 50, max, step: 5, value: Math.round((objet[cle] ?? 1) * 100) });
  const lire = () => { valeur.textContent = enPourcent(curseur.value); };
  curseur.oninput = () => { objet[cle] = curseur.value / 100; lire(); modifie(); };
  retourNormal(curseur);
  lire();
  return creer('label', { className: 'taille-logo' }, nom, valeur, curseur);
}

function dessinerTaillesLogos() {
  const reglages = [[match.titre.trim() || 'Match', match, 150], ...match.equipes.map((e, n) => [nomAffiche(match, n), e, 180])].filter(([, objet]) => objet.logo);
  $('tailles-logos').replaceChildren(...(reglages.length ? reglages.map((r) => reglageLogo(...r))
    : [creer('p', { className: 'aide', textContent: "Ajoutez le logo du match ou d'une équipe pour régler sa taille ici." })]));
  const logosEquipes = match.equipes.flatMap((e, n) => {
    if (!e.logo) return [];
    const reglage = reglageLogo(nomAffiche(match, n), e, 300, 'tailleLogoPersonne');
    reglage.dataset.equipe = n;
    return [reglage];
  });
  $('tailles-logos-personne').replaceChildren(...(logosEquipes.length ? logosEquipes
    : [creer('p', { className: 'aide', textContent: "Ajoutez le logo d'une équipe pour régler sa taille ici." })]));
}

function dessinerEquipes() {
  $('equipes').replaceChildren(...match.equipes.map((equipe, n) => {
    const couleur = boutonCouleur(`Couleur de l'équipe ${n + 1}`, () => equipe.couleur, () => [{ nom: 'Couleurs du logo', adresse: equipe.logo }],
      (c) => { equipe.couleur = c; peindreFonds(); dessinerEtoiles(); modifie(); });
    const nom = creer('input', { value: equipe.nom, maxLength: 40, placeholder: `Équipe ${n + 1}`, ariaLabel: `Nom de l'équipe ${n + 1}` });
    const article = creer('select', { className: 'article', ariaLabel: `Article devant le nom de l'équipe ${n + 1}`, title: "Article devant le nom de l'équipe" });
    article.append(...ARTICLES.map((x) => new Option(x || 'sans', x, false, x === equipe.article)));
    article.onchange = () => { equipe.article = article.value; dessinerEtoiles(); modifie(); };
    nom.onchange = () => {
      const separe = separerArticle(nom.value);
      if (!separe) return;
      Object.assign(equipe, separe);
      nom.value = separe.nom;
      article.value = separe.article;
      dessinerEtoiles();
      modifie();
    };
    nom.oninput = () => { equipe.nom = nom.value; dessinerEtoiles(); modifie(); };
    const poserLogo = (adresse) => { equipe.logo = adresse; dessinerEquipes(); modifie(); };
    const logo = creer('div', { className: 'rangee' });
    if (equipe.logo) logo.append(creer('img', { src: equipe.logo, alt: '' }));
    logo.append(creer('button', { type: 'button', textContent: equipe.logo ? "Changer le logo" : "Ajouter le logo de l'équipe",
      onclick: () => prendreImage((a) => {
        changerImage(`Le logo ${deLEquipe(match, n)}`, '', equipe.logo, a, poserLogo);
        // Les couleurs du nouveau logo sont proposées tout de suite.
        $('equipes').children[n].querySelector('.couleur').click();
      }) }));
    if (equipe.logo) logo.append(creer('button', { type: 'button', className: 'discret', textContent: 'Retirer',
      onclick: () => changerImage(`Le logo ${deLEquipe(match, n)}`, '', equipe.logo, '', poserLogo) }));

    const ajouter = creer('button', { type: 'button', textContent: 'Ajouter un·e joueureuse', onclick: () => {
      equipe.joueurs.push(joueurVide());
      dessinerEquipes();
      modifie();
      $('equipes').children[n].querySelector('.joueur:last-of-type .nom-joueur').focus();
    } });
    return creer('div', { className: 'equipe' }, choixEquipe(n),
      creer('div', { className: 'nom' }, couleur, article, nom), logo,
      creer('div', { className: 'joueurs' }, ...equipe.joueurs.map((j, rang) => ligneJoueur(equipe, j, rang))),
      creer('div', { className: 'rangee' }, ajouter, creer('button', { type: 'button', textContent: 'Trier par numéro', onclick: () => trierParNumero(equipe) })), detailsTroupe(equipe),
      creer('button', { type: 'button', className: 'discret oublier', textContent: 'Supprimer cette équipe', onclick: () => oublierEquipe(n) }));
  }));
  dessinerTaillesLogos();
}

const detailsOuverts = new Set();
// Une puce par adresse : une seule porte le QR code de la page de la troupe.
function choixQr(equipe, groupe) {
  const bilan = creer('p', { className: 'bilan-qr' });
  const puces = [];
  const choisie = (cible) => {
    const reseau = equipe.qr === 'reseau' && equipe.reseaux.find((r) => r.qr);
    return cible === (reseau || (equipe.qr === 'aucun' ? 'aucun' : 'site'));
  };
  const majQr = () => {
    for (const { e, cible } of puces) e.checked = choisie(cible);
    const cible = cibleQr(equipe);
    bilan.textContent = !cible ? '' : cible.adresse ? `Le QR code ouvre ${decodeURI(cible.adresse)}`
      : adresseTropLongue(cible.saisie) ? TROP_LONGUE
      : cible.saisie ? `Pas de QR code : « ${cible.saisie} » n'est pas une adresse. Collez l'adresse complète de la page.`
        : `Pas de QR code tant que ce champ est vide (${cible.nom}).`;
  };
  const puce = (cible) => {
    const e = creer('input', { type: 'radio', name: groupe, checked: choisie(cible), title: 'Mettre le QR code ici', ariaLabel: 'Mettre le QR code ici' });
    e.onchange = () => {
      for (const r of equipe.reseaux) r.qr = r === cible;
      equipe.qr = typeof cible === 'string' ? cible : 'reseau';
      majQr();
      modifie();
    };
    puces.push({ e, cible });
    return e;
  };
  return { puce, majQr, bilan };
}

function detailsTroupe(equipe) {
  const n = match.equipes.indexOf(equipe);
  const details = creer('details', { open: detailsOuverts.has(n) }, creer('summary', { textContent: 'Site web, réseaux et prochaines dates' }));
  details.ontoggle = () => (details.open ? detailsOuverts.add(n) : detailsOuverts.delete(n));
  const site = creer('input', { value: equipe.site, placeholder: 'www.exemple.fr', ariaLabel: 'Site web', spellcheck: false });
  site.oninput = () => { equipe.site = site.value; modifie(); majQr(); };
  const { puce, majQr, bilan } = choixQr(equipe, `qr-${n}`);

  const lignes = (liste, champs, [nomLigne, accord, rempli], change = () => {}) => {
    const boite = creer('div', {});
    const dessiner = () => { change(); boite.replaceChildren(...liste.map((x) => creer('div', { className: 'paire' }, ...champs(x),
      creer('button', { type: 'button', className: 'discret', textContent: '×', title: 'Retirer', ariaLabel: 'Retirer cette ligne',
        onclick: () => {
          const place = liste.indexOf(x);
          liste.splice(place, 1);
          dessiner();
          modifie();
          majQr();
          $('message').hidden = true;
          if (!rempli(x)) return;
          avertir(`${nomLigne} retiré${accord}.`, () => {
            if (x.qr && liste.some((r) => r.qr)) x.qr = false; // le QR code a été donné à un autre réseau entre-temps
            liste.splice(place, 0, x);
            dessinerEquipes();
            modifie();
          });
        } })))); };
    dessiner();
    return { boite, ajouter: (x) => { liste.push(x); dessiner(); modifie(); boite.lastElementChild.querySelector('select, input').focus(); } };
  };
  const texte = (x, cle, placeholder) => {
    const e = creer('input', { value: x[cle], placeholder, ariaLabel: placeholder, maxLength: 80, spellcheck: false });
    e.oninput = () => { x[cle] = e.value; modifie(); majQr(); };
    return e;
  };
  const reseaux = lignes(equipe.reseaux, (r) => {
    const choix = creer('select', { ariaLabel: 'Réseau' }, ...RESEAUX.map((x) => new Option(x, x, false, x === r.reseau)));
    choix.onchange = () => { r.reseau = choix.value; modifie(); majQr(); };
    return [puce(r), choix, texte(r, 'compte', '@compte')];
  }, ['Réseau', '', (r) => r.compte.trim()]);
  // Un fichier plus ancien peut contenir trop de dates : elles restent dans la liste, seul l'ajout est bloqué.
  const ajouterDate = creer('button', { type: 'button', textContent: 'Ajouter une date', onclick: () => dates.ajouter({ quand: '', lieu: '' }) });
  const limiteDates = creer('p', { className: 'aide' });
  const dates = lignes(equipe.dates, (d) => [texte(d, 'quand', 'Date et heure'), texte(d, 'lieu', 'Lieu')], ['Date', 'e', (d) => d.quand.trim() || d.lieu.trim()], () => {
    const nombre = equipe.dates.length;
    ajouterDate.disabled = nombre >= DATES_MAX;
    limiteDates.hidden = nombre < DATES_MAX;
    limiteDates.textContent = nombre > DATES_MAX ? `Seules les ${DATES_MAX} premières dates sont affichées. Retirez-en pour montrer les suivantes.`
      : `${DATES_MAX} dates au maximum. Retirez-en une pour en ajouter une autre.`;
  });
  details.append(
    creer('p', { className: 'sous-titre', textContent: 'Cochez la puce de ce que le QR code doit ouvrir.' }),
    creer('div', { className: 'paire site' }, puce('site'), creer('span', { textContent: 'Site web' }), site),
    creer('p', { className: 'sous-titre', textContent: 'Réseaux sociaux' }), reseaux.boite,
    creer('button', { type: 'button', textContent: 'Ajouter un réseau', onclick: () => reseaux.ajouter({ reseau: 'Instagram', compte: '' }) }),
    creer('label', { className: 'sans-qr' }, puce('aucun'), 'Pas de QR code'), bilan,
    creer('p', { className: 'sous-titre', textContent: `Prochaines dates (${DATES_MAX} au maximum)` }), dates.boite, ajouterDate, limiteDates,
  );
  majQr();
  return details;
}

let photoOuverte = null; // personne dont les réglages de photo sont dépliés

// La photo d'avant revient avec son détourage et son cadrage.
function proposerPhotoAvant(joueur, { photo, detouree, garderFond, visagePhoto, visageDetouree }, action) {
  $('message').hidden = true;
  if (!photo) return;
  avertir(`Photo ${joueur.nom.trim() ? `${dePersonne(joueur.nom.trim())} ` : ''}${action}.`, () => {
    Object.assign(joueur, { photo, detouree, garderFond, visagePhoto, visageDetouree });
    dessinerEquipes();
    dessinerEtoiles();
    modifie();
    detourerPhotosEnAttente();
  });
}

function choisirPhoto(joueur) {
  prendreImage((adresse) => {
    proposerPhotoAvant(joueur, joueur, 'remplacée');
    Object.assign(joueur, { photo: adresse, detouree: '', garderFond: false, visagePhoto: undefined, visageDetouree: undefined });
    modifie();
    detourerPhoto(joueur);
  });
}

// Un cercle montre le visage repéré : on le déplace sur la photo et on règle sa taille.
function reglageVisage(joueur) {
  const champ = champVisage(joueur);
  const aide = creer('p', { className: 'aide' });
  const cercle = creer('span', { className: 'cercle' });
  const taille = creer('input', { type: 'range', min: 4, max: 90, step: 1, ariaLabel: 'Taille du visage' });
  const img = creer('img', { src: photoDe(joueur).adresse, alt: '', draggable: false });
  const photo = creer('div', { className: 'photo-visage' }, img, cercle);
  const montrer = () => {
    const v = joueur[champ];
    aide.textContent = v ? 'Si le cadrage ne va pas, déplacez le cercle sur le visage.'
      : v === null ? 'Aucun visage trouvé. Cliquez sur le visage pour cadrer la photo.' : 'Recherche du visage…';
    cercle.hidden = taille.hidden = !v;
    if (!v) return;
    taille.value = Math.round(v.t * 100);
    Object.assign(cercle.style, { left: `${v.x * 100}%`, top: `${v.y * 100}%`, height: `${v.t * 100}%` });
  };
  const changer = (valeurs) => {
    joueur[champ] = { t: 0.25, r: img.naturalWidth / img.naturalHeight, ...joueur[champ], ...valeurs };
    montrer();
    modifie();
  };
  const viser = (evt) => {
    const cadre = photo.getBoundingClientRect();
    const part = (v) => Math.min(1, Math.max(0, v));
    changer({ x: part((evt.clientX - cadre.left) / cadre.width), y: part((evt.clientY - cadre.top) / cadre.height) });
  };
  photo.onpointerdown = (evt) => { if (!img.naturalWidth) return; photo.setPointerCapture(evt.pointerId); viser(evt); };
  photo.onpointermove = (evt) => { if (photo.hasPointerCapture(evt.pointerId)) viser(evt); };
  taille.oninput = () => changer({ t: Number(taille.value) / 100 });
  montrer();
  return creer('div', { className: 'reglage-visage' }, photo, creer('div', {}, aide, taille));
}

function optionsPhoto(joueur) {
  const fond = creer('input', { type: 'checkbox', checked: !joueur.garderFond });
  fond.onchange = () => {
    joueur.garderFond = !fond.checked;
    if (fond.checked && !joueur.detouree) detourerPhoto(joueur);
    dessinerEquipes();
    dessinerEtoiles();
    modifie();
    chercherVisages();
  };
  return creer('div', { className: 'options-photo' },
    creer('label', {}, fond, ' Retirer le fond'),
    creer('button', { type: 'button', textContent: 'Changer', onclick: () => choisirPhoto(joueur) }),
    creer('button', { type: 'button', className: 'discret', textContent: 'Retirer la photo', onclick: () => {
      proposerPhotoAvant(joueur, joueur, 'retirée');
      Object.assign(joueur, { photo: '', detouree: '', garderFond: false, visagePhoto: undefined, visageDetouree: undefined });
      photoOuverte = null;
      dessinerEquipes();
      dessinerEtoiles();
      modifie();
    } }),
    detourages.has(joueur.id) ? '' : reglageVisage(joueur));
}

// L'ordre de la liste est celui des cartes à l'écran.
function ordonner(equipe, joueurs) {
  equipe.joueurs = joueurs;
  dessinerEquipes();
  dessinerEtoiles();
  modifie();
}

// Les personnes sans numéro passent après les autres, et les lignes vides à la fin.
function trierParNumero(equipe) {
  const avant = equipe.joueurs;
  const place = (j) => {
    const numero = Number.parseInt(j.numero, 10);
    if (!Number.isNaN(numero)) return numero;
    return j.nom.trim() || j.photo ? 10000 : 20000;
  };
  const apres = [...avant].sort((a, b) => place(a) - place(b));
  if (apres.every((j, i) => j === avant[i])) return avertir(avant.some((j) => j.numero) ? 'Les numéros sont déjà dans l\'ordre.' : 'Aucun numéro à trier.');
  ordonner(equipe, apres);
  // Les personnes ajoutées ou retirées depuis le tri le restent.
  avertir('Équipe triée par numéro.', () => ordonner(equipe, [...avant.filter((j) => equipe.joueurs.includes(j)), ...equipe.joueurs.filter((j) => !avant.includes(j))]));
}

function vignette(joueur, qui) {
  const photo = creer('button', { type: 'button', className: 'vignette', title: joueur.photo ? 'Régler la photo' : 'Ajouter une photo',
    ariaLabel: `${qui} : ${joueur.photo ? 'régler' : 'ajouter'} la photo`,
    onclick: () => {
      if (!joueur.photo) return choisirPhoto(joueur);
      photoOuverte = photoOuverte === joueur.id ? null : joueur.id;
      dessinerEquipes();
    } },
  joueur.photo ? creer('img', { src: photoDe(joueur).adresse, alt: '' }) : 'Photo');
  if (detourages.has(joueur.id)) {
    photo.dataset.etat = 'encours';
    photo.title = 'Le fond est en train d\'être retiré…';
  }
  photo.dataset.qui = qui;
  return photo;
}

function peindreFonds() {
  for (const b of $('equipes').querySelectorAll('.fond-carte')) b.peindre();
}

// Le fond de la carte suit la couleur de l'équipe tant qu'aucune autre n'est choisie (fondCarte vide).
function boutonFond(equipe, joueur, qui) {
  const changer = (couleur) => { joueur.fondCarte = couleur; peindreFonds(); modifie(); };
  const appliquer = () => {
    const avant = equipe.joueurs.map((j) => [j, j.fondCarte]);
    for (const j of equipe.joueurs) j.fondCarte = joueur.fondCarte;
    peindreFonds();
    modifie();
    avertir("Même fond de carte pour toute l'équipe.", () => { for (const [j, fond] of avant) j.fondCarte = fond; peindreFonds(); modifie(); });
  };
  const b = boutonCouleur(`${qui} : couleur du fond de la carte`, () => fondCarte(joueur, equipe), () => [{ nom: 'Couleurs du logo', adresse: equipe.logo }], changer, () => [
    ...(joueur.fondCarte ? [{ texte: "Reprendre la couleur de l'équipe", faire: () => {
      const avant = joueur.fondCarte;
      changer('');
      avertir("La carte reprend la couleur de l'équipe.", () => changer(avant));
    } }] : []),
    { texte: "Même fond pour toute l'équipe", faire: appliquer },
  ]);
  b.classList.add('fond-carte');
  b.title = 'Couleur du fond de la carte';
  return b;
}

function ligneJoueur(equipe, joueur, rang) {
  const qui = `Joueureuse ${rang + 1}`;
  const photo = vignette(joueur, qui);
  const numero = creer('input', { className: 'numero', value: joueur.numero, maxLength: 3, inputMode: 'numeric', placeholder: 'N°', ariaLabel: `${qui} : numéro` });
  const nom = creer('input', { className: 'nom-joueur', value: joueur.nom, maxLength: 50, placeholder: 'Nom', ariaLabel: `${qui} : nom`, spellcheck: false });
  numero.oninput = () => { joueur.numero = numero.value.trim(); dessinerEtoiles(); modifie(); };
  nom.oninput = () => { joueur.nom = nom.value; dessinerEtoiles(); modifie(); };
  const retirer = creer('button', { type: 'button', className: 'discret', textContent: '×', title: 'Retirer', ariaLabel: `${qui} : retirer`, onclick: () => {
    const place = equipe.joueurs.indexOf(joueur);
    equipe.joueurs = equipe.joueurs.filter((j) => j !== joueur);
    const redessiner = () => { dessinerEquipes(); dessinerEtoiles(); modifie(); };
    redessiner();
    $('message').hidden = true;
    if (joueur.nom.trim() || joueur.numero || joueur.photo) avertir(`${joueur.nom.trim() || qui} ne fait plus partie de l'équipe.`, () => { equipe.joueurs = equipe.joueurs.toSpliced(place, 0, joueur); redessiner(); });
  } });
  const poignee = creer('button', { type: 'button', className: 'poignee', title: 'Glisser pour changer l\'ordre, ou flèches haut et bas', ariaLabel: `${qui} : changer l'ordre` });
  poignee.innerHTML = '<svg viewBox="0 0 10 16" aria-hidden="true"><path d="M3 3h0M7 3h0M3 8h0M7 8h0M3 13h0M7 13h0"/></svg>';
  const ligne = creer('div', { className: 'joueur' }, poignee, photo, boutonFond(equipe, joueur, qui), numero, nom, retirer);
  ligne.dataset.joueur = joueur.id;
  poignee.onkeydown = (evt) => {
    const vers = rang + { ArrowUp: -1, ArrowDown: 1 }[evt.key];
    if (Number.isNaN(vers)) return;
    evt.preventDefault();
    if (vers < 0 || vers >= equipe.joueurs.length) return;
    const joueurs = equipe.joueurs.filter((j) => j !== joueur);
    joueurs.splice(vers, 0, joueur);
    ordonner(equipe, joueurs);
    $('equipes').children[match.equipes.indexOf(equipe)].querySelectorAll('.poignee')[vers].focus();
  };
  // La ligne suit le pointeur dans la liste ; l'ordre est retenu quand on la lâche.
  poignee.onpointerdown = (evt) => {
    const depart = [...ligne.parentElement.children];
    ligne.classList.add('deplacee');
    poignee.setPointerCapture(evt.pointerId);
    poignee.onpointermove = ({ clientY }) => {
      const autres = [...ligne.parentElement.children].filter((e) => e !== ligne);
      const suivant = autres.find((e) => { const r = e.getBoundingClientRect(); return clientY < r.top + r.height / 2; });
      if (ligne.nextElementSibling === (suivant || null)) return;
      ligne.parentElement.insertBefore(ligne, suivant || null);
      poignee.setPointerCapture(evt.pointerId);
    };
    poignee.onpointerup = poignee.onpointercancel = () => {
      poignee.onpointermove = poignee.onpointerup = poignee.onpointercancel = null;
      ligne.classList.remove('deplacee');
      const joueurs = [...ligne.parentElement.children].map((e) => equipe.joueurs[depart.indexOf(e)]);
      if (joueurs.some((j, i) => j !== equipe.joueurs[i])) ordonner(equipe, joueurs);
    };
  };
  if (joueur.photo && photoOuverte === joueur.id) ligne.append(optionsPhoto(joueur));
  return ligne;
}

// Un texte de l'écran public, gardé dans match[cle].
function champTexte(cle, nom, indication) {
  const e = creer('input', { value: match[cle], maxLength: 100, placeholder: indication });
  e.dataset.texte = cle;
  e.oninput = () => { match[cle] = e.value; modifie(); };
  return creer('label', { className: 'champ' }, nom, e);
}

function dessinerFin() {
  $('fin-remise').value = match.fin;
  $('fin-textes').hidden = match.fin !== 'message';
  $('fin-textes').replaceChildren(champTexte('texteFin', 'Message', "L'étoile seule"), champTexte('texteSousFin', 'Sous le message', 'Aucun texte'));
}

function dessinerVote() {
  const lien = creer('input', { className: 'lien', type: 'url', value: match.vote, placeholder: 'forms.gle/…', spellcheck: false });
  const erreur = creer('p', { className: 'erreur' });
  const verifier = () => {
    erreur.textContent = adresseTropLongue(match.vote) ? `${TROP_LONGUE} Le QR code ne sera pas affiché.` : "Cette adresse n'est pas valide, le QR code ne sera pas affiché.";
    erreur.hidden = !match.vote.trim() || adresseVote(match) !== '';
  };
  lien.oninput = () => { match.vote = lien.value; verifier(); modifie(); };
  verifier();
  const duree = creer('input', { type: 'number', min: 0, max: 3600, step: 5, value: match.dureeVote });
  duree.oninput = () => { match.dureeVote = Math.min(3600, Math.max(0, Math.round(Number(duree.value) || 0))); modifie(); };
  $('vote-essentiel').replaceChildren(
    creer('label', { className: 'champ' }, 'Adresse du formulaire de vote', lien), erreur,
    creer('label', { className: 'duree', title: "À la fin, le QR code et l'adresse disparaissent" }, 'Durée du vote', duree, 'secondes (0 : sans limite)'));
  $('vote-textes').replaceChildren(
    creer('h3', { textContent: "Textes de l'écran de vote" }),
    champTexte('texteAvantVote', 'Annonce, avant le QR code', 'Aucun texte'),
    champTexte('texteSousAvantVote', "Sous l'annonce", 'Aucun texte, par exemple : préparez vos téléphones'),
    champTexte('texteVote', 'Pendant le vote', 'Aucun texte'),
    champTexte('texteAdresse', 'Sous ce texte', "L'adresse du formulaire"),
    champTexte('texteFinVote', 'Une fois le temps écoulé', "L'étoile seule"));
}

function retirerEtoile(i) {
  const retiree = match.etoiles[i];
  match.etoiles = match.etoiles.filter((e) => e !== retiree);
  recommencer();
  dessinerEtoiles();
  modifie();
  avertir('Étoile retirée.', () => {
    // Si la remise a commencé entre-temps, l'étoile revient à la fin : les étapes déjà passées gardent leur place.
    match.etoiles.splice(historique.length ? match.etoiles.length : i, 0, retiree);
    dessinerEtoiles();
    modifie();
  });
}

function attribuer(i, choix) {
  match.etoiles[i] = { ...vider(match.etoiles[i]), ...choix };
  dessinerEtoiles();
  modifie();
}

// Pendant la présentation de l'étoile, choisir une personne la met aussitôt en valeur à l'écran.
// En scène : un premier clic désigne, un second sur la même personne la met en grand.
const DELAI_DOUBLE_CLIC = 700;
let designeeA = -Infinity;
function designer(i, id) {
  const enScene = scene.type === 'annonce' && scene.etoile === i;
  const dejaChoisi = !match.etoiles[i].autre && match.etoiles[i].joueur === id;
  if (!enScene) return attribuer(i, dejaChoisi ? {} : { joueur: id });
  if (dejaChoisi && scene.choisi) {
    // Un double-clic involontaire ne doit pas dévoiler la personne avant l'annonce.
    if (miseEnGrand(i) && performance.now() - designeeA > DELAI_DOUBLE_CLIC) aller(suivante());
    return;
  }
  designeeA = performance.now();
  if (!dejaChoisi) attribuer(i, { joueur: id });
  if (!scene.choisi) aller(suivante());
}

// La troupe ne donne finalement pas cette étoile, ou elle sera remise plus tard.
function passerEtoile() {
  remises.add(scene.etoile);
  aller(suivante(true) || premiereScene());
}

function boutonJoueur(etoile, i, joueur) {
  const choisi = !etoile.autre && etoile.joueur === joueur.id;
  const bouton = creer('button', { type: 'button', className: 'choix', ariaPressed: String(choisi),
    onclick: () => {
      designer(i, joueur.id);
      $('liste').children[i].querySelector(`[data-joueur="${joueur.id}"]`)?.focus();
    } });
  bouton.dataset.joueur = joueur.id;
  if (joueur.photo) bouton.append(creer('img', { src: photoDe(joueur).adresse, alt: '' }));
  bouton.append(creer('span', { textContent: [joueur.numero, joueur.nom.trim()].filter(Boolean).join(' ') }));
  // Déjà étoilée par ailleurs : simple repère, la personne reste sélectionnable.
  const deja = match.etoiles.find((e, n) => n !== i && !e.autre && e.joueur === joueur.id);
  if (deja) {
    bouton.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 97" aria-hidden="true"><path d="${ETOILE}"/></svg>`);
    bouton.lastElementChild.style.fill = couleurDonneur(match, deja) || match.theme.accent;
    bouton.title = 'A déjà reçu une étoile';
  }
  return bouton;
}

// Les étoiles de la soirée : celles des équipes et du public sont fixes, les autres ont un titre libre.
function dessinerEtoilesPrevues() {
  $('etoiles-prevues').replaceChildren(...match.etoiles.map((etoile, i) => {
    if (etoile.de !== 'autre') return creer('li', {}, creer('span', { textContent: titreEtoile(match, etoile) }));
    const libelle = creer('input', { className: 'titre-libre', value: etoile.titre, maxLength: 50, placeholder: "Titre, par exemple Étoile de l'arbitre", ariaLabel: "Titre de l'étoile" });
    libelle.oninput = () => {
      match.etoiles[i].titre = libelle.value;
      $('liste').children[i].querySelector('h3 span').textContent = titreEtoile(match, match.etoiles[i]);
      modifie();
    };
    return creer('li', {}, libelle, creer('button', { type: 'button', className: 'discret', textContent: 'Retirer', onclick: () => retirerEtoile(i) }));
  }));
}

function dessinerEtoiles() {
  dessinerEtoilesPrevues();
  dessinerEtapesReglables();
  $('liste').replaceChildren(...match.etoiles.map((etoile, i) => {
    const titre = creer('h3', {});
    titre.innerHTML = `<svg viewBox="0 0 100 97" aria-hidden="true"><path d="${ETOILE}"/></svg>`;
    titre.style.setProperty('--teinte', couleurDonneur(match, etoile) || match.theme.accent);
    const intitule = creer('span', { textContent: annonceEtoile(match, etoile) });
    titre.append(intitule);
    const bloc = creer('div', { className: 'une' }, titre);

    for (const n of equipesPossibles(etoile)) {
      const equipe = match.equipes[n];
      const nommes = joueursNommes(equipe);
      bloc.append(creer('p', { className: 'recoit', textContent: nommes.length ? nomAffiche(match, n) : `${nomAffiche(match, n)} : composition à remplir` }));
      if (nommes.length) bloc.append(creer('div', { className: 'grille' }, ...nommes.map((j) => boutonJoueur(etoile, i, j))));
    }

    const pied = creer('div', { className: 'rangee' }, creer('button', { type: 'button', className: 'discret', ariaPressed: String(etoile.autre), textContent: 'Autre personne',
      onclick: () => { attribuer(i, { autre: !etoile.autre }); $('liste').children[i].querySelector('.autre')?.focus(); } }));
    bloc.append(pied);
    if (etoile.autre) {
      const libre = creer('input', { className: 'autre', value: etoile.nom, maxLength: 60, placeholder: 'Nom à afficher', ariaLabel: 'Nom à afficher' });
      libre.oninput = () => { match.etoiles[i].nom = libre.value; modifie(); };
      bloc.append(libre);
    }
    return bloc;
  }));
}

function dessinerVitesse() {
  const vitesse = vitesseDe(match);
  $('vitesse').value = Math.round(vitesse * 100);
  $('vitesse-valeur').textContent = enPourcent(Math.round(vitesse * 100));
}

// Vitesse et ampleur n'ont de sens que si le fond bouge ; la luminosité reste réglable.
function dessinerFond() {
  $('animer-fond').checked = match.animerFond !== false;
  const lignes = Object.entries(REGLAGES_FOND).filter(([cle]) => cle === 'lumiereFond' || match.animerFond !== false).map(([cle, { nom, moins, plus, min, max }]) => {
    const valeur = creer('output', {});
    const curseur = creer('input', { type: 'range', id: cle, min: min * 100, max: max * 100, step: 5, value: reglageFond(match, cle) * 100 });
    const dire = () => { valeur.textContent = enPourcent(curseur.value); };
    retourNormal(curseur);
    curseur.oninput = () => { match[cle] = curseur.value / 100; dire(); retablir.hidden = fondDOrigine(); modifie(); };
    dire();
    return creer('div', {}, creer('div', { className: 'intitule' }, creer('label', { htmlFor: cle, textContent: nom }), valeur),
      creer('div', { className: 'vitesse' }, creer('span', { textContent: moins }), curseur, creer('span', { textContent: plus })));
  });
  const retablir = creer('button', { type: 'button', className: 'discret', textContent: 'Revenir aux réglages d\'Improjector', hidden: fondDOrigine(),
    onclick: () => {
      const avant = Object.fromEntries(Object.keys(REGLAGES_FOND).map((cle) => [cle, match[cle]]));
      const poser = (valeurs) => { Object.assign(match, valeurs); dessinerFond(); modifie(); };
      poser(Object.fromEntries(Object.keys(avant).map((cle) => [cle, 1])));
      avertir("Le fond a repris les réglages d'Improjector.", () => poser(avant));
    } });
  $('reglages-fond').replaceChildren(...lignes, retablir);
}
const fondDOrigine = () => Object.keys(REGLAGES_FOND).every((cle) => reglageFond(match, cle) === 1);

function majCarton() { $('texte-carton').hidden = match.annulation !== 'carton'; }

function dessinerMatch() {
  $('annulation').value = match.annulation;
  $('texte-carton').value = match.texteCarton;
  majCarton();
  dessinerTheme();
  $('titre').value = match.titre;
  $('apparition').value = match.apparition;
  dessinerVitesse();
  $('cadrer').checked = match.cadrer !== false;
  dessinerFond();
  $('logo').textContent = match.logo ? 'Changer le logo' : 'Ajouter un logo';
  $('logo-retirer').hidden = !match.logo;
  dessinerTaillesLogos();
  dessinerVote();
  dessinerFin();
}

// Un écran débranché en pleine projection : dire ce que voit le public, et comment y remédier.
let perteMasquee = false;
function direEcranPerdu({ repli, ecrans }) {
  if (!repli) perteMasquee = false;
  $('ecran-perdu').hidden = !repli || perteMasquee;
  if (!repli) return;
  const nom = `${repli.numero}${repli.nom ? ` (${repli.nom})` : ''}`;
  const autres = ecrans.filter((e) => !e.regie && e.id !== repli.id);
  $('ecran-perdu').firstElementChild.textContent = {
    public: `L'écran ${nom} n'est plus détecté : le public ne voit plus l'affichage. Il continue ici, dans une fenêtre, et reprendra en plein écran dès son retour. Vérifiez le câble et l'alimentation${ecrans.length === 1 ? ', ou choisissez « Étendre » (touches Windows + P)' : ''}.`,
    regie: `L'écran de la régie n'est plus détecté : la régie est passée sur l'écran du public, qui la voit. L'affichage continue dans une fenêtre. Rebranchez l'écran ; si la régie n'y revient pas, déplacez-la.`,
    fenetre: `L'écran ${nom}, où se trouvait la fenêtre du public, n'est plus détecté. Elle a été ramenée ici. Une fois l'écran rebranché, déplacez-la à nouveau.`,
  }[repli.cause];
  $('autre-ecran').hidden = !autres.length;
  $('autre-ecran').textContent = autres.length === 1 ? `Projeter sur l'écran ${autres[0].numero}` : 'Choisir un autre écran';
  $('autre-ecran').onclick = () => {
    if (autres.length === 1) return pont.choisirEcran(autres[0].id);
    changerMode('preparer');
    choisirOnglet('rubrique', 'projection');
    $('ecran').focus();
  };
}

function majEcrans(etat) {
  etatEcrans = etat;
  direEcranPerdu(etat);
  if (!etat.ouvert) $('confirmer-fermeture').close();
  const choix = etat.ecrans.map((e) => new Option(
    `${e.numero}. ${e.nom}, ${e.largeur} × ${e.hauteur}${e.regie ? ' (écran de la régie)' : e.position ? ` (${e.position})` : ''}`, e.id, false, e.id === etat.cible));
  choix.push(new Option('Dans une fenêtre à déplacer', 'fenetre', false, etat.cible === null));
  $('ecran').replaceChildren(...choix);
  const cible = etat.ecrans.find((e) => e.id === etat.cible);
  const seul = etat.ecrans.length === 1;
  // Rouge tant que le public ne voit rien, orange si l'affichage mérite un coup d'œil.
  $('etat').className = !etat.ouvert ? 'ferme' : etat.absent || !cible || cible.regie ? 'attention' : 'affiche';
  $('etat-titre').textContent = !etat.ouvert ? 'Écran public non affiché' : cible ? `Écran public affiché sur l'écran ${cible.numero}` : 'Écran public affiché dans une fenêtre';
  $('etat-ecran').textContent = [
    etat.absent && !etat.repli && "L'écran choisi n'est plus branché.",
    cible?.regie && 'Cet écran affiche aussi la régie : elle sera recouverte. Échap pour la retrouver.',
    seul && !etat.repli && 'Un seul écran détecté. Pour en ajouter un, choisissez « Étendre » dans Windows (touches Windows + P).',
    !etat.ouvert && !etat.absent && !cible?.regie && !seul && "Le public ne voit encore rien.",
  ].filter(Boolean).join(' ');
  $('ouvrir').textContent = etat.ouvert ? "Fermer l'écran" : "Afficher l'écran";
  dessinerVerification();
  majOnglets();
  dimensionnerApercu();
  montrerApercu({ calme: true });
}

function dimensionnerApercu() {
  const cible = etatEcrans.ecrans.find((e) => e.id === etatEcrans.cible) || { largeur: 1280, hauteur: 720 };
  const cadre = $('cadre');
  // Assez grand pour y cliquer, sans repousser les commandes hors de l'écran. Déroulé replié, il grandit encore.
  // En « Affichage », il laisse aussi la place aux commandes, bandeaux compris : elles ne doivent jamais sortir de l'écran.
  const urgences = document.querySelector('.urgences');
  const place = mode === 'jouer' ? Math.max(150, $('corps-public').clientHeight - 30 - (urgences.offsetTop + urgences.offsetHeight - $('commandes').offsetTop)) : Infinity;
  const echelle = Math.min(cadre.parentElement.clientWidth, place * (cible.largeur / cible.hauteur), innerHeight * (mode === 'jouer' && document.querySelector('main').classList.contains('replie') ? 0.595 : 0.56) * (cible.largeur / cible.hauteur)) / cible.largeur;
  cadre.style.width = `${cible.largeur * echelle}px`;
  cadre.style.height = `${cible.hauteur * echelle}px`;
  Object.assign($('apercu').style, { width: `${cible.largeur}px`, height: `${cible.hauteur}px`, transform: `scale(${echelle})` });
  reduireApercu();
}

// Le cadre garde sa place dans la page et n'est réduit qu'à l'œil : rien ne saute pendant le défilement.
function reduireApercu() {
  const cadre = $('cadre');
  const corps = $('corps-public');
  const hauteur = cadre.offsetHeight;
  const passe = corps.scrollTop;
  const taille = Math.min(1, Math.max(0.5, 1 - passe / hauteur));
  cadre.style.transform = taille < 1 ? `scale(${taille})` : '';
  $('ancre').classList.toggle('reduit', taille < 1);
  $('ancre').style.setProperty('--haut', `${hauteur * taille}px`);
  corps.style.scrollPaddingTop = `${hauteur * 0.5 + 24}px`;
}

const questionOuverte = () => Boolean(document.querySelector('dialog[open]'));

function touche(cle) {
  const avance = ['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(cle);
  // Pendant les réglages, une touche ou une télécommande ne doit pas faire avancer la remise.
  if (avance && mode !== 'jouer') avertir(`Les étapes avancent en mode « ${MODES.jouer} ».`, () => changerMode('jouer'), MODES.jouer);
  else if (cle === 'ArrowRight' || cle === 'PageDown') avancer();
  else if (cle === 'ArrowLeft' || cle === 'PageUp') reculer();
  else if (cle === 'b' || cle === 'B') aller({ type: 'noir' });
  else if (cle === 'Ctrl+Z') {
    if (mode === 'jouer') annulerSelection();
    // En réglant, Ctrl+Z est un réflexe : il ne doit pas retirer une étoile devant le public, ni cacher un « Annuler » déjà proposé.
    else if (annulable() && ($('message').hidden || $('annuler').hidden)) avertir(`Ctrl+Z retire une étoile en mode « ${MODES.jouer} » seulement.`, () => changerMode('jouer'), MODES.jouer);
  }
  else if (cle === 'Ctrl+S') enregistrerAuClavier();
  else if (cle === 's' || cle === 'S' || cle === 'F9') aller({ type: 'secours' });
  else return false;
  return true;
}

addEventListener('keydown', (evt) => {
  // Une question ou une fenêtre ouverte garde le clavier : rien ne doit changer derrière elle.
  if (questionOuverte() || document.querySelector(':popover-open')) return;
  const saisie = evt.target.matches('input:not([type=checkbox]), select');
  if (evt.ctrlKey && !evt.shiftKey && !evt.altKey && evt.key.toLowerCase() === 'z' && !saisie) {
    evt.preventDefault();
    if (!evt.repeat) touche('Ctrl+Z');
    return;
  }
  if (evt.ctrlKey || evt.metaKey || evt.altKey || evt.repeat) return;
  if (evt.key !== 'F9' && saisie) return;
  if (touche(evt.key)) evt.preventDefault();
});
pont.surTouche((cle) => { if (!questionOuverte()) touche(cle); });
pont.surEcrans(majEcrans);
const tailles = new ResizeObserver(dimensionnerApercu);
[$('cadre').parentElement, $('corps-public')].forEach((e) => tailles.observe(e));
$('corps-public').onscroll = reduireApercu;


addEventListener('beforeunload', () => { if (minuterie) enregistrer(); });

$('titre').oninput = () => { match.titre = $('titre').value; modifie(); };
function chargerMatch(enregistre) {
  const neuf = matchNeuf();
  match = { ...neuf, ...enregistre, equipes: neuf.equipes.map((e, n) => ({ ...e, ...enregistre.equipes[n] })) };
  match.theme = themeValide(match.theme);
  if (!Array.isArray(match.etapesMasquees)) match.etapesMasquees = [];
  if (!Object.hasOwn(FINS, match.fin)) match.fin = 'aucune';
}

function toutRedessiner() {
  detailsOuverts.clear();
  recommencer();
  dessinerMatch();
  dessinerEquipes();
  dessinerEtoiles();
  modifie();
  detourerPhotosEnAttente();
}

$('exporter').onclick = async () => {
  archiver();
  try {
    const nom = await pont.exporter('configuration', sansFilage(match), match.titre);
    if (nom) avertir(`Configuration enregistrée dans « ${nom} ».`);
  } catch {
    avertir("La configuration n'a pas pu être enregistrée à cet endroit.");
  }
};
$('importer').onclick = async () => {
  try {
    const importe = await pont.importer('configuration');
    if (!importe) return;
    changerFilage(false);
    const avant = match;
    chargerMatch(importe);
    // Les équipes et les thèmes déjà gardés ici restent disponibles, à côté de ceux du fichier.
    match.bibliotheque = { ...avant.bibliotheque, ...match.bibliotheque };
    match.themes = { ...avant.themes, ...match.themes };
    toutRedessiner();
    avertir('Configuration importée.', () => { match = avant; toutRedessiner(); });
  } catch {
    avertir("Ce fichier n'est pas une configuration du logiciel. Rien n'a été modifié.");
  }
};
// Chaque rubrique retient si ses options avancées sont dépliées.
for (const options of document.querySelectorAll('.options-avancees')) {
  const cle = `options-${options.dataset.rubrique}`;
  options.open = localStorage.getItem(cle) === 'oui';
  options.ontoggle = () => localStorage.setItem(cle, options.open ? 'oui' : '');
}

$('ajouter').onclick = () => {
  match.etoiles.push(etoileVide('autre'));
  ongletActif.etoiles = `etoile${match.etoiles.length - 1}`;
  dessinerEtoiles();
  modifie();
  $('etoiles-prevues').lastElementChild.querySelector('.titre-libre').focus();
};
$('apparition').append(...Object.entries(APPARITIONS).map(([cle, nom]) => new Option(nom, cle)));
$('fin-remise').append(...Object.entries(FINS).map(([cle, nom]) => new Option(nom, cle)));
$('fin-remise').onchange = () => { match.fin = $('fin-remise').value; dessinerFin(); modifie(); choisirVue('fin'); };
$('animer-fond').onchange = () => { match.animerFond = $('animer-fond').checked; dessinerFond(); modifie(); };
$('cadrer').onchange = () => { match.cadrer = $('cadrer').checked; modifie(); };
$('apparition').onchange = () => { match.apparition = $('apparition').value; modifie(); essayerApparition(); };
$('vitesse').oninput = () => { match.vitesse = $('vitesse').value / 100; dessinerVitesse(); modifie(); };
retourNormal($('vitesse'));
$('vitesse').onchange = $('essayer-vitesse').onclick = essayerVitesse;
$('annulation').append(...Object.entries(ANNULATIONS).map(([cle, nom]) => new Option(nom, cle)));
$('annulation').onchange = () => { match.annulation = $('annulation').value; majCarton(); clearTimeout(minuterie); minuterie = setTimeout(enregistrer, 400); essayerAnnulation(); };
$('texte-carton').oninput = () => { match.texteCarton = $('texte-carton').value; clearTimeout(minuterie); minuterie = setTimeout(enregistrer, 400); };
$('texte-carton').onchange = essayerAnnulation;
$('annuler-direct').onclick = annulerSelection;
$('essayer-annulation').onclick = essayerAnnulation;
$('essayer').onclick = essayerApparition;
$('prolonger').onclick = prolongerVote;
$('terminer-vote').onclick = terminerVote;
setInterval(majChrono, 200);
const poserLogoMatch = (adresse) => { match.logo = adresse; dessinerMatch(); modifie(); };
$('logo').onclick = () => prendreImage((a) => changerImage('Le logo du match', '', match.logo, a, poserLogoMatch));
$('filer').onclick = () => changerFilage(true);
$('finir-filage').onclick = () => changerFilage(false);
$('inverser').onclick = inverserEquipes;
$('logo-retirer').onclick = () => changerImage('Le logo du match', '', match.logo, '', poserLogoMatch);
$('effacer').onclick = () => {
  const reprendre = effacerGagnants();
  recommencer();
  dessinerEtoiles();
  modifie();
  avertir('Gagnants effacés.', reprendre);
};
// Fermer l'écran public demande toujours une confirmation, d'où que vienne la demande.
function confirmerFermeture() {
  if (etatEcrans.ouvert && !$('confirmer-fermeture').open) $('confirmer-fermeture').showModal();
}
$('ouvrir').onclick = () => (etatEcrans.ouvert ? confirmerFermeture() : pont.ouvrirPublic());
$('garder-public').onclick = () => $('confirmer-fermeture').close();
$('fermer-public').onclick = () => { $('confirmer-fermeture').close(); pont.fermerPublic(); };
pont.surDemandeFermeture?.(confirmerFermeture);
$('ecran').onchange = () => pont.choisirEcran($('ecran').value === 'fenetre' ? 'fenetre' : Number($('ecran').value));
$('ecran-perdu-masquer').onclick = () => { perteMasquee = true; $('ecran-perdu').hidden = true; };
pont.surEcranRevenu?.((numero) => avertir(`L'écran ${numero} est revenu : l'affichage a repris en plein écran.`));
$('reperer').onclick = () => pont.repererEcrans();
$('passer').onclick = passerEtoile;
$('suivant').onclick = () => avancer();
$('precedent').onclick = () => reculer();
$('secours').onclick = () => aller({ type: 'secours' });
$('noir').onclick = () => aller({ type: 'noir' });

preparerOnglets();
preparerFichier();
async function demarrer() {
  const enregistre = await lireAuDepart();
  if (enregistre && Array.isArray(enregistre.equipes) && Array.isArray(enregistre.etoiles)) chargerMatch(enregistre);
  // Chaque remise se fait en direct : on repart sans les gagnants de la fois précédente.
  if (match.etoiles.some((_, i) => remise(i))) {
    avertir('Les gagnants de la dernière remise ont été effacés.', effacerGagnants(), 'Les reprendre', 20000);
  }
  recommencer();
  dessinerMatch();
  dessinerEquipes();
  dessinerEtoiles();
  majCommandes();
  detourerPhotosEnAttente();
  pont.demanderEcrans();
  diffuser();
  await finirDepart();
}
// L'aperçu peut finir de se charger avant ou après la régie : il se signale quand il est prêt.
addEventListener('message', (evt) => {
  if (evt.source !== $('apercu').contentWindow) return;
  if (evt.data === 'apercu-pret') diffuser();
  else if (evt.data?.designer && !vueApercu() && scene.type === 'annonce') designer(scene.etoile, evt.data.designer);
});
const pret = demarrer();
