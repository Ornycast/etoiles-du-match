const { contextBridge, ipcRenderer } = require('electron');

const ecouter = (canal) => (rappel) => ipcRenderer.on(canal, (_evt, valeur) => rappel(valeur));

contextBridge.exposeInMainWorld('pont', {
  lire: () => ipcRenderer.invoke('lire'),
  enregistrer: (match, nonEnregistre) => ipcRenderer.sendSync('enregistrer', match, nonEnregistre),
  fichier: {
    ...Object.fromEntries(['etat', 'reprendre', 'ouvrir', 'enregistrer', 'plusTard', 'abandonner', 'garder', 'versions', 'version']
      .map((action) => [action, (...valeurs) => ipcRenderer.invoke(`fichier-${action}`, ...valeurs)])),
    quitterRecu: () => ipcRenderer.send('quitter-recu'),
    quitter: () => ipcRenderer.send('quitter'),
    surQuitter: ecouter('demander-quitter'),
  },
  choisirImage: () => ipcRenderer.invoke('choisir-image'),
  lireImage: (adresse) => ipcRenderer.invoke('lire-image', adresse),
  detourer: (adresse) => ipcRenderer.invoke('detourer', adresse),
  chercherVisage: (adresse) => ipcRenderer.invoke('chercher-visage', adresse),
  exporter: (sorte, valeur, nom) => ipcRenderer.invoke('exporter', sorte, valeur, nom),
  importer: (sorte) => ipcRenderer.invoke('importer', sorte),
  afficher: (envoi) => ipcRenderer.send('afficher', envoi),
  ouvrirPublic: () => ipcRenderer.send('ouvrir-public'),
  fermerPublic: () => ipcRenderer.send('fermer-public'),
  choisirEcran: (id) => ipcRenderer.send('choisir-ecran', id),
  repererEcrans: () => ipcRenderer.send('reperer-ecrans'),
  demanderEcrans: () => ipcRenderer.send('demander-ecrans'),
  version: () => ipcRenderer.invoke('version'),
  chercherMaj: () => ipcRenderer.invoke('maj-chercher'),
  telechargerMaj: () => ipcRenderer.invoke('maj-telecharger'),
  installerMaj: () => ipcRenderer.invoke('maj-installer'),
  surProgressionMaj: ecouter('maj-progression'),
  surDemandeFermeture: ecouter('demander-fermeture'),
  surEcrans: ecouter('ecrans'),
  surEcranRevenu: ecouter('ecran-revenu'),
  surTouche: ecouter('touche'),
  surAffichage: ecouter('affichage'),
});
