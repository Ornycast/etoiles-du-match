const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('atelier', {
  pret: () => ipcRenderer.send('detourage-pret'),
  surTache: (rappel) => ipcRenderer.on('detourage-tache', (_evt, tache) => rappel(tache)),
  rendre: (reponse) => ipcRenderer.send('detourage-rendu', reponse),
});
