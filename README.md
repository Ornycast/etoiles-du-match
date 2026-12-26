# Étoiles du match

Affiche sur un deuxième écran la remise des étoiles d'un match d'improvisation.

- **Télécharger** : rubrique « Releases » de ce dépôt, fichier `Etoiles-du-match-Installation.exe`, ou `Etoiles-du-match-Installation-legere.exe`, qui télécharge lui-même la dernière version.
- **Lancer depuis le code** : `npm install`, puis `npm start`.
- **Fabriquer l'installateur Windows** : `npm run windows` (demande [NSIS](https://nsis.sourceforge.io)).
- **Version Linux** : `npm run linux`.
- **Tester** : `npm test -- <exécutable>`, puis `node tests/<nom>.js <exécutable>` pour `ecrans`, `noms-longs` et `mise-a-jour`.

Chaque envoi sur `main` fabrique et teste l'installateur sous Windows, puis met à jour la version publiée.

Les ambiances du dossier `src/improjector` sont adaptées d'[Improjector](http://www.improjector.fr), de Cyril Gauthier et Thomas Melchiorri, et partagées sous licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr) : pas d'usage commercial, même licence pour les adaptations. Les modifications sont décrites dans `src/improjector/LICENCE.md`.

Les licences des polices et des composants sont dans `src/licences`. La photo de test est une image de la NASA (domaine public).
