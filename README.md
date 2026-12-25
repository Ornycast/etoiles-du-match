# Étoiles du match

Affiche sur un deuxième écran la remise des étoiles d'un match d'improvisation.

- **Télécharger** : rubrique « Releases » de ce dépôt, fichier `Etoiles-du-match-Installation.exe`.
- **Lancer depuis le code** : `npm install`, puis `npm start`.
- **Fabriquer l'installateur Windows** : `npm run windows` (demande [NSIS](https://nsis.sourceforge.io)).
- **Version Linux** : `npm run linux`.
- **Tester** : `npm test -- <chemin de l'exécutable>`, et `node tests/noms-longs.js <chemin de l'exécutable>` pour les débordements de texte.

Chaque envoi sur `main` fabrique et teste l'installateur sous Windows, puis met à jour la version publiée.

Les licences des polices et des composants sont dans `src/licences`. La photo de test est une image de la NASA (domaine public).
