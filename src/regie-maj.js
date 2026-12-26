// Proposition de mise à jour. Le bandeau disparaît tant que l'écran public est ouvert.
let maj = null; // { version, etat: 'proposee' | 'telechargement' | 'prete' | 'echec', pourcent }
let majReportee = false;
let majVerifiee = false; // une recherche a abouti

function dessinerMaj() {
  $('maj').hidden = !maj || majReportee || Boolean(etatEcrans?.ouvert);
  if (!maj) return;
  const { version, etat, pourcent } = maj;
  $('maj').firstElementChild.textContent = {
    proposee: `La version ${version} est disponible.`,
    telechargement: `Téléchargement de la version ${version} : ${pourcent} %`,
    prete: pont.telephone ? `La version ${version} est prête. Android va vous demander de confirmer, vos équipes et réglages sont conservés.` : `La version ${version} est prête. Le logiciel va se fermer puis se rouvrir, vos équipes et réglages sont conservés.`,
    echec: `La version ${version} n'a pas pu être installée. Vérifiez votre connexion.`,
  }[etat];
  $('maj-agir').hidden = etat === 'telechargement';
  $('maj-agir').textContent = { proposee: 'Télécharger', prete: pont.telephone ? 'Installer' : 'Installer et redémarrer', echec: 'Réessayer' }[etat] || '';
}

function etatMaj(etat, pourcent = 0) {
  maj = { ...maj, etat, pourcent };
  dessinerMaj();
}

// Sur téléphone, la recherche automatique se décoche ; elle est active par défaut.
const majAutomatique = () => localStorage.getItem('maj-auto') !== 'non';

async function chercherMaj(demandee) {
  if (maj && maj.etat !== 'proposee') { majReportee = false; return dessinerMaj(); }
  try {
    const version = await pont.chercherMaj();
    majVerifiee = true;
    if (!version) {
      if (demandee) avertir('Vous avez la dernière version.');
      return;
    }
    if (demandee || maj?.version !== version) majReportee = false;
    maj = { version, etat: 'proposee' };
    if (demandee) $('parametres').hidePopover();
    dessinerMaj();
    if (demandee && etatEcrans?.ouvert) avertir(`La version ${version} est disponible. Fermez l'écran public pour l'installer.`);
  } catch {
    // Hors connexion, le logiciel fonctionne normalement : on ne le signale que si on a demandé.
    if (demandee) avertir('Impossible de vérifier les mises à jour. Vérifiez votre connexion.');
  }
}

$('maj-chercher').onclick = () => chercherMaj(true);
$('maj-tard').onclick = () => { majReportee = true; dessinerMaj(); };
$('maj-agir').onclick = async () => {
  try {
    if (maj.etat === 'prete') return await confirmerInstallation() && await pont.installerMaj();
    etatMaj('telechargement');
    etatMaj(await pont.telechargerMaj() ? 'prete' : 'proposee');
  } catch { etatMaj('echec'); }
};
pont.surProgressionMaj((pourcent) => { if (maj?.etat === 'telechargement') etatMaj('telechargement', pourcent); });
pont.surEcrans(dessinerMaj);
pont.version().then((v) => { $('version').textContent = `Version ${v}`; });
if (majAutomatique()) chercherMaj(false);
setInterval(() => { if (majAutomatique()) chercherMaj(false); }, 6 * 3600 * 1000);
