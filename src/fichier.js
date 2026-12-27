// Le fichier de configuration : choisi au premier lancement, enregistré seulement sur demande.
// Sur téléphone, pont.fichier n'existe pas : tout y est gardé automatiquement, sans rien demander.
let fichierNom = null;
let reference = null; // contenu du fichier tel qu'il a été lu ou enregistré ; null : jamais enregistré
let demarre = false;
let fichierAbsent = false; // on travaille sur la copie locale

// Les personnes désignées pendant la remise ne comptent pas : elles sont effacées au lancement suivant.
function signature() {
  const m = sansFilage(match);
  return JSON.stringify({ ...m, etoiles: m.etoiles.map(({ de, titre }) => ({ de, titre })) });
}
const fichierModifie = () => Boolean(pont.fichier) && demarre && reference !== signature();

function dessinerFichier() {
  if (!pont.fichier || !demarre) return;
  const modifie = fichierModifie();
  $('fichier-nom').textContent = fichierNom || 'Aucun fichier choisi';
  $('fichier-etat').textContent = modifie ? 'Modifications non enregistrées' : !fichierNom ? '' : fichierAbsent ? 'Fichier inaccessible, copie locale' : 'Enregistré';
  $('fichier').classList.toggle('modifie', modifie);
}

// Une question à la fois. Échap répond « annuler », sauf s'il faut choisir.
let repondre = null;
function demander(titre, lignes, reponses) {
  repondre?.(null);
  const boite = $('question');
  const annulable = reponses.some(([cle]) => cle === 'annuler');
  // Les guillemets ne se séparent pas du nom qu'ils entourent.
  const insecable = (t) => t.replaceAll('« ', '«\u00a0').replaceAll(' »', '\u00a0»');
  $('question-titre').textContent = insecable(titre);
  $('question-texte').replaceChildren(...lignes.map((l) => creer('p', { textContent: insecable(l) })));
  $('question-reponses').replaceChildren(...reponses.map(([cle, texte, sorte = '']) => {
    const bouton = creer('button', { type: 'button', className: sorte, textContent: texte, onclick: () => repondre(cle) });
    bouton.dataset.reponse = cle;
    return bouton;
  }));
  boite.oncancel = (evt) => { evt.preventDefault(); if (annulable) repondre?.('annuler'); };
  // Chromium ferme la boîte malgré preventDefault quand Échap est répété. Sans réponse, le logiciel resterait
  // à moitié démarré : Échap est sans effet s'il faut choisir, et une boîte fermée autrement est rouverte.
  boite.closedBy = annulable ? 'closerequest' : 'none';
  boite.onclose = () => {
    if (!repondre || boite.open) return;
    if (annulable) repondre('annuler');
    else boite.showModal();
  };
  if (!boite.open) boite.showModal();
  boite.querySelector('.principal')?.focus();
  return new Promise((resoudre) => {
    repondre = (cle) => { repondre = null; boite.close(); resoudre(cle); };
  });
}

function sauverTravail() { if (minuterie) enregistrer(); }

// Remplace le match à l'écran par celui d'un fichier. Les équipes et thèmes déjà gardés ici restent disponibles.
function installerMatch(contenu, { fusionner, enregistre = true } = {}) {
  changerFilage(false);
  const avant = match;
  chargerMatch(contenu);
  archiver();
  if (enregistre) reference = signature();
  if (fusionner) {
    match.bibliotheque = { ...avant.bibliotheque, ...match.bibliotheque };
    match.themes = { ...avant.themes, ...match.themes };
  }
  toutRedessiner();
  dessinerFichier();
}

function avertirCopie(nom) {
  avertir(`« ${nom} » est inaccessible. Voici la dernière copie gardée sur cet ordinateur.`, null, '', 15000);
}

// Ctrl+S, dans la régie ou sur l'écran public.
function enregistrerAuClavier() { if (pont.fichier && demarre && !$('question').open) enregistrerFichier(); }

async function enregistrerFichier(options = {}) {
  archiver();
  const enregistree = signature();
  let r;
  try {
    r = await pont.fichier.enregistrer(sansFilage(match), match.titre, options);
  } catch {
    avertir(`${fichierNom ? `« ${fichierNom} »` : 'Ce fichier'} est inaccessible. Votre travail reste gardé sur cet ordinateur.`, () => enregistrerFichier({ sous: true }), 'Enregistrer ailleurs', 15000);
    return false;
  }
  if (!r) return false;
  if (r.conflit) {
    const reponse = await demander(`« ${fichierNom} » a été modifié ailleurs`,
      ["Une autre version a été enregistrée depuis que vous l'avez ouvert, par exemple sur un autre ordinateur.", 'Si vous la remplacez, elle restera dans les versions précédentes de cet ordinateur.'],
      [['sous', 'Enregistrer dans un autre fichier…', 'principal'], ['remplacer', "Remplacer l'autre version"], ['annuler', 'Annuler']]);
    return reponse === 'sous' || reponse === 'remplacer' ? enregistrerFichier({ [reponse]: true }) : false;
  }
  fichierNom = r.nom;
  fichierAbsent = false;
  reference = enregistree;
  enregistrer();
  avertir(`Enregistré dans « ${r.nom} ».`);
  return true;
}

// Avant de quitter ou de changer de fichier. Faux : on reste.
async function confirmerDepart(titre, { quitter, suite }) {
  sauverTravail();
  const modifie = fichierModifie();
  const lignes = [
    quitter && etatEcrans.ouvert && "L'écran public est encore affiché : le public ne verra plus rien.",
    modifie && (fichierNom ? `Des modifications ne sont pas enregistrées dans « ${fichierNom} ».` : "Votre travail n'est enregistré dans aucun fichier."),
  ].filter(Boolean);
  if (!lignes.length) return true;
  const reponse = await demander(titre, lignes, modifie
    ? [['enregistrer', `Enregistrer et ${suite}`, 'principal'], ['sans', `${suite[0].toUpperCase()}${suite.slice(1)} sans enregistrer`], ['annuler', 'Annuler']]
    : [['annuler', 'Annuler', 'principal'], ['sans', suite[0].toUpperCase() + suite.slice(1), 'danger']]);
  if (reponse === 'enregistrer') return enregistrerFichier();
  if (reponse !== 'sans') return false;
  if (modifie && quitter) await pont.fichier.abandonner();
  return true;
}

const confirmerInstallation = () => (pont.fichier ? confirmerDepart('Installer la mise à jour ?', { quitter: true, suite: 'installer' }) : true);

async function ouvrirFichier(chemin) {
  if (demarre && !await confirmerDepart('Ouvrir un autre fichier ?', { suite: 'ouvrir' })) return false;
  try {
    await pont.fichier.garder(sansFilage(match));
    const r = await pont.fichier.ouvrir(chemin);
    if (!r) return false;
    fichierNom = r.nom;
    fichierAbsent = Boolean(r.copie);
    installerMatch(r.match, { fusionner: true });
    if (r.copie) avertirCopie(r.nom);
    else avertir(`« ${r.nom} » est ouvert.`);
    return true;
  } catch {
    avertir(chemin ? "Ce fichier est inaccessible, et aucune copie n'est gardée ici." : "Ce fichier n'est pas une configuration du logiciel. Rien n'a été modifié.");
    return false;
  }
}

async function nouveauFichier() {
  if (!await confirmerDepart('Créer un nouveau fichier ?', { suite: 'continuer' })) return;
  const neuf = { ...matchNeuf(), bibliotheque: match.bibliotheque, themes: match.themes };
  try {
    const r = await pont.fichier.enregistrer(neuf, neuf.titre, { sous: true });
    if (!r) return;
    fichierNom = r.nom;
    fichierAbsent = false;
    installerMatch(neuf);
    avertir(`« ${r.nom} » est créé.`);
  } catch { avertir("Le fichier n'a pas pu être créé à cet endroit."); }
}

async function revenirAVersion({ id, date }) {
  $('parametres').hidePopover();
  try {
    const contenu = await pont.fichier.version(id);
    const avant = structuredClone(sansFilage(match));
    await pont.fichier.garder(avant);
    installerMatch(contenu, { enregistre: false });
    avertir(`Version du ${dateVersion(date)} reprise. Enregistrez pour la garder dans votre fichier.`, () => installerMatch(avant, { enregistre: false }), 'Annuler', 15000);
  } catch { avertir("Cette version n'a pas pu être relue."); }
}

const dateVersion = (date) => new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const SORTES_VERSION = { auto: 'sauvegarde automatique', enregistree: 'enregistrée', remplacee: "venue d'un autre ordinateur" };

async function dessinerListesFichier() {
  const [{ chemin, recents }, versions] = await Promise.all([pont.fichier.etat(), pont.fichier.versions()]);
  $('fichier-chemin').textContent = chemin || 'Aucun fichier choisi.';
  const ligne = (texte, detail, onclick, title = '') => creer('li', {}, creer('button', { type: 'button', title, onclick }, creer('span', { textContent: texte }), creer('small', { textContent: detail })));
  const autres = recents.filter((r) => r.chemin !== chemin);
  $('fichiers-recents').replaceChildren(...autres.map((r) => ligne(r.nom, r.chemin, () => { $('parametres').hidePopover(); ouvrirFichier(r.chemin); }, r.chemin)));
  $('titre-recents').hidden = !autres.length;
  $('versions').replaceChildren(...versions.map((v) => ligne(dateVersion(v.date), [v.titre, v.nom, SORTES_VERSION[v.sorte]].filter(Boolean).join(', '), () => revenirAVersion(v))));
  $('bloc-versions').hidden = !versions.length;
}

// Le match à montrer au lancement : le fichier choisi, ou le travail resté sur cet ordinateur.
let depart = null;
async function lireAuDepart() {
  const travail = await pont.lire();
  if (!pont.fichier) return travail;
  depart = { ...await pont.fichier.etat(), travail: Boolean(travail) };
  if (!depart.nom) return travail;
  fichierNom = depart.nom;
  if (depart.nonEnregistre && travail) {
    const reponse = await demander('Récupérer votre travail ?', [`Le logiciel s'est fermé avant l'enregistrement de vos dernières modifications dans « ${depart.nom} ». Elles ont été gardées sur cet ordinateur.`],
      [['recuperer', 'Récupérer les modifications', 'principal'], ['fichier', 'Ouvrir le fichier tel quel']]);
    if (reponse === 'recuperer') { depart.recupere = true; return travail; }
  }
  try {
    const r = await pont.fichier.reprendre();
    depart.copie = r.copie;
    fichierAbsent = Boolean(r.copie);
    return r.match;
  } catch {
    depart.recupere = true;
    depart.perdu = true;
    return travail;
  }
}

// Une fois la page dessinée : la référence, puis le choix du fichier s'il n'a jamais été fait.
async function finirDepart() {
  if (!pont.fichier) return;
  archiver();
  const jamaisEnregistre = depart.recupere || (!depart.nom && depart.travail && (!depart.connu || depart.nonEnregistre));
  if (!jamaisEnregistre) reference = signature();
  while (!depart.connu) {
    const reponse = depart.travail
      ? await demander('Où enregistrer votre travail ?', ['Votre travail actuel est conservé. Il sera maintenant enregistré dans un fichier de votre choix, quand vous le demandez.', 'Ce fichier peut être dans un dossier synchronisé, comme Google Drive.'],
        [['creer', 'Créer un fichier avec mon travail…', 'principal'], ['ouvrir', 'Ouvrir un fichier existant…'], ['plus-tard', 'Plus tard', 'discret']])
      : await demander('Bienvenue', ['Vos équipes et vos réglages sont enregistrés dans un fichier de configuration.', 'Il peut être dans un dossier synchronisé, comme Google Drive.'],
        [['creer', 'Créer un nouveau fichier…', 'principal'], ['ouvrir', 'Ouvrir un fichier existant…'], ['plus-tard', 'Plus tard', 'discret']]);
    if (reponse === 'plus-tard') await pont.fichier.plusTard();
    depart.connu = reponse === 'plus-tard' || (reponse === 'creer' ? await enregistrerFichier({ sous: true }) : await ouvrirFichier());
  }
  demarre = true;
  enregistrer();
  if (depart.copie) avertirCopie(depart.nom);
  if (depart.perdu) avertir(`« ${depart.nom} » est introuvable ou illisible. Voici le travail gardé sur cet ordinateur.`, null, '', 15000);
}

let departDemande = false;
async function demanderQuitter() {
  pont.fichier.quitterRecu();
  if (departDemande) return;
  // Rien à perdre avant la fin du lancement.
  if (!demarre) return pont.fichier.quitter();
  departDemande = true;
  if ($('confirmer-fermeture').open) $('confirmer-fermeture').close();
  const accord = await confirmerDepart('Quitter le logiciel ?', { quitter: true, suite: 'quitter' });
  departDemande = false;
  if (accord) pont.fichier.quitter();
}

function preparerFichier() {
  if (!pont.fichier) return;
  for (const id of ['fichier', 'nouveau-fichier', 'fichier-chemin']) $(id).hidden = false;
  $('titre-configuration').textContent = 'Fichier de configuration';
  $('importer').textContent = 'Ouvrir…';
  $('exporter').textContent = 'Enregistrer sous…';
  const depuisListe = (action) => () => { $('parametres').hidePopover(); action(); };
  $('importer').onclick = depuisListe(() => ouvrirFichier());
  $('exporter').onclick = depuisListe(() => enregistrerFichier({ sous: true }));
  $('nouveau-fichier').onclick = depuisListe(nouveauFichier);
  $('enregistrer-fichier').onclick = () => enregistrerFichier();
  $('parametres').addEventListener('beforetoggle', (evt) => { if (evt.newState === 'open') dessinerListesFichier(); });
  addEventListener('keydown', (evt) => {
    if (!(evt.ctrlKey || evt.metaKey) || evt.key.toLowerCase() !== 's') return;
    evt.preventDefault();
    if (!evt.repeat) enregistrerAuClavier();
  });
  pont.fichier.surQuitter(demanderQuitter);
}
