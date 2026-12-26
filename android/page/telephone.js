// Habillage de la régie pour le téléphone : l'envoi vers l'ordinateur, l'ouverture d'un fichier et les mises à jour.
$('reglages-logiciel').textContent = 'Fichiers';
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
configurationComplete.previousElementSibling.textContent = "« Envoyer » transmet au PC un seul fichier, avec les équipes, les logos, les photos, les textes et le thème. Sur le PC : « Sauvegarde et mises à jour », puis « Importer… ». Un fichier sauvegardé sur le PC s'ouvre aussi ici.";
configurationComplete.prepend(boutonEnvoyer());

const auto = creer('input', { type: 'checkbox', id: 'maj-auto', checked: majAutomatique() });
auto.onchange = () => {
  localStorage.setItem('maj-auto', auto.checked ? 'oui' : 'non');
  if (auto.checked) chercherMaj(false);
};
$('maj-chercher').before(creer('label', { className: 'case' }, auto, 'Détecter automatiquement les nouvelles versions'));

// Le téléphone n'avait pas encore de réseau à l'ouverture : on cherche de nouveau quand on revient sur l'application.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !majVerifiee && majAutomatique()) chercherMaj(false);
});

// Toucher un choix de la barre du bas ramène le réglage en haut.
$('onglets-rubrique').addEventListener('click', () => { document.querySelector('.reglages > :not([hidden])').scrollTop = 0; });

// Quand un fichier ouvert depuis un message a lancé l'application, il attend que le match soit chargé.
pret.then(pont.fichierRecu);
