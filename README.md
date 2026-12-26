# Étoiles du match

Affiche sur un deuxième écran la remise des étoiles d'un match d'improvisation.

- **Guide d'utilisation** : [docs/guide.md](docs/guide.md), avec captures d'écran (prise en main, réglages avancés, application Android).
- **Télécharger** : rubrique « Releases » de ce dépôt, fichier `Etoiles-du-match-Installation.exe`, ou `Etoiles-du-match-Installation-legere.exe`, qui télécharge lui-même la dernière version.
- **Préparer un match sur un téléphone** : `Etoiles-du-match-Android.apk`, au même endroit (Android 9 ou plus récent). L'application règle le match avec l'aperçu, sans projection, et échange ses fichiers `.etoiles` avec la version Windows.
- **Lancer depuis le code** : `npm install`, puis `npm start`.
- **Fabriquer l'installateur Windows** : `npm run windows` (demande [NSIS](https://nsis.sourceforge.io)).
- **Version Linux** : `npm run linux`.
- **Version Android** : dossier `android`, qui reprend les pages de `src` ; `gradle assembleDebug` (Gradle 8.14, SDK Android 36). Le secret `ANDROID_CLE` du dépôt contient la clé de signature.
- **Tester** : `npm test -- <exécutable>`, puis `node tests/<nom>.js <exécutable>` pour `ecrans`, `fichier`, `noms-longs` et `mise-a-jour`.

Chaque envoi sur `main` fabrique et teste l'installateur sous Windows, puis met à jour la version publiée. L'application Android est testée sur un téléphone simulé et ajoutée à la même version.

Les ambiances du dossier `src/improjector` sont adaptées d'[Improjector](http://www.improjector.fr), de Cyril Gauthier et Thomas Melchiorri, et partagées sous licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr) : pas d'usage commercial, même licence pour les adaptations. Les modifications sont décrites dans `src/improjector/LICENCE.md`.

Les licences des polices et des composants sont dans `src/licences`. La photo de test est une image de la NASA (domaine public).
