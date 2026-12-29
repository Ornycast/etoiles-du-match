// Habillage de la régie pour le téléphone : l'envoi vers l'ordinateur, l'ouverture d'un fichier et les mises à jour.
$('reglages-logiciel').textContent = 'Fichiers';
$('parametres').ariaLabel = $('parametres').querySelector('h2').textContent = 'Fichiers et mises à jour';
$('exporter').textContent = 'Enregistrer sur le téléphone…';
$('importer').textContent = 'Ouvrir un fichier…';

async function envoyerConfiguration() {
  archiver();
  try {
    await pont.envoyer(sansFilage(match), match.titre);
  } catch {
    avertir("Le fichier n'a pas pu être préparé. Vérifiez la place libre sur le téléphone.");
  }
}
const boutonEnvoyer = () => creer('button', { type: 'button', className: 'envoyer', textContent: 'Envoyer', onclick: envoyerConfiguration });
$('reglages-logiciel').before(boutonEnvoyer());

const configurationComplete = $('exporter').closest('.rangee');
configurationComplete.previousElementSibling.textContent = "« Envoyer » transmet au PC un seul fichier, avec les équipes, les logos, les photos, les textes et le thème. Sur le PC : « Sauvegarde et mises à jour », puis « Ouvrir… ». Un fichier enregistré sur le PC s'ouvre aussi ici.";
configurationComplete.prepend(boutonEnvoyer());

const auto = creer('input', { type: 'checkbox', id: 'maj-auto', checked: majAutomatique() });
auto.onchange = () => {
  localStorage.setItem('maj-auto', auto.checked ? 'oui' : 'non');
  if (auto.checked) chercherMaj(false);
};
$('maj-chercher').before(creer('label', { className: 'case' }, auto, 'Détecter automatiquement les nouvelles versions'));

// Pas de réseau à l'ouverture : on cherche de nouveau un peu plus tard, de plus en plus rarement, et au retour dans l'application.
const chercherEncore = () => { if (!majVerifiee && majAutomatique() && document.visibilityState === 'visible') chercherMaj(false); };
function reessayer(delai) {
  setTimeout(() => {
    if (majVerifiee) return;
    chercherEncore();
    reessayer(Math.min(delai * 2, 600000));
  }, delai);
}
reessayer(15000);
document.addEventListener('visibilitychange', chercherEncore);

// Toucher un choix de la barre du bas ramène le réglage en haut.
$('onglets-rubrique').addEventListener('click', () => { document.querySelector('.reglages > :not([hidden])').scrollTop = 0; });

// Quand un fichier ouvert depuis un message a lancé l'application, il attend que le match soit chargé.
pret.then(pont.fichierRecu);
