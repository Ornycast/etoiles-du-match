// Fait tourner detourage.js dans un travailleur, pour que la page reste utilisable pendant le calcul.
self.window = self;
self.atelier = {
  pret: () => postMessage({ pret: true }),
  surTache: (rappel) => addEventListener('message', (evt) => rappel(evt.data)),
  rendre: (reponse) => postMessage(reponse),
};
import('../detourage/detourage.js').catch((erreur) => postMessage({ panne: String(erreur) }));
