[Accueil](../README.md)

# Développement

- **Lancer depuis le code** : `npm install`, puis `npm start`.
- **Fabriquer l'installateur Windows** : `npm run windows` (demande [NSIS](https://nsis.sourceforge.io)).
- **Version Linux** : `npm run linux`.
- **Version Android** : dossier `android`, qui reprend les pages de `src` ; `gradle assembleDebug` (Gradle 8.14, SDK Android 36). Le secret `ANDROID_CLE` du dépôt contient la clé de signature.
- **Tester** : `npm test -- <exécutable>`, puis `node tests/<nom>.js <exécutable>` pour `ecrans`, `fichier`, `photos`, `dossier-photos`, `robustesse`, `noms-longs` et `mise-a-jour`.

Chaque envoi sur `main` fabrique et teste l'installateur sous Windows, puis met à jour la version publiée. L'application Android est testée sur un téléphone simulé et ajoutée à la même version.
