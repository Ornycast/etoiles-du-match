# Guide d’utilisation d’Étoiles du match

Ce guide décrit la version 1.14, pour Windows, et l’application Android qui sert à préparer un match sur téléphone. La première partie suffit pour jouer un match. La deuxième détaille chaque réglage. La dernière présente l’application Android. Les équipes et les noms des captures sont fictifs ; la photo d’exemple est un portrait de la NASA, du domaine public.

**Sommaire :** [Prise en main rapide et points clefs](#prise-en-main-rapide-et-points-clefs) · [Guide avancé](#guide-avancé) · [Application Android](#application-android)

## Prise en main rapide et points clefs

Le logiciel a deux modes, en haut de la fenêtre. **Réglages** sert avant le match. **Affichage** sert pendant la remise des étoiles. Passer de l’un à l’autre ne change rien pour le public.

### 1. Installer

1. Téléchargez **Etoiles-du-match-Installation.exe** sur la [page des versions](https://github.com/Ornycast/etoiles-du-match/releases/latest). Le fichier **Etoiles-du-match-Installation-legere.exe** est beaucoup plus petit : il va chercher la dernière version sur internet pendant l’installation.
2. Ouvrez le fichier. Si Windows affiche un avertissement, cliquez sur **Informations complémentaires**, puis sur **Exécuter quand même**.
3. Lancez **Étoiles du match** depuis le bureau.
4. Choisissez **Créer un nouveau fichier** ou **Ouvrir un fichier existant**. Ce fichier contient toute votre configuration. Il peut être dans un dossier synchronisé, comme Google Drive.

![Premier lancement : créer un fichier de configuration ou en ouvrir un](images/premier-lancement.png)

### 2. Préparer les équipes

1. Dans **Réglages**, ouvrez **Équipes**, puis l’onglet de la première équipe.
2. Tapez son nom, choisissez l’article (les, la, le, l’) et la couleur, et ajoutez le logo.
3. Pour chaque personne, entrez le numéro et le nom, puis cliquez sur **Photo**. Le fond est retiré tout seul.
4. Faites de même pour l’autre équipe.

![Rubrique Équipes : couleur, nom, logo, liste des personnes et prévisualisation](images/equipes.png)

Cliquez sur **Enregistrer**, en haut de la fenêtre, ou appuyez sur Ctrl+S. Votre fichier ne change que lorsque vous le demandez.

### 3. Préparer le vote du public

Ouvrez **Vote du public**, collez l’adresse de votre formulaire et choisissez la durée du vote. Le logiciel crée le QR code. Vous dépouillez les réponses dans votre formulaire.

![Rubrique Vote du public : adresse du formulaire et durée](images/vote.png)

### 4. Projeter et vérifier

1. Branchez le projecteur, appuyez sur **Windows + P** et choisissez **Étendre**.
2. Cliquez sur **Afficher l’écran**. Le bandeau rouge disparaît dès que l’écran public est affiché.
3. Ouvrez **Vérifier**. Cliquez sur un point orange pour aller au réglage concerné.

![Rubrique Vérifier : points à regarder avant le match](images/verifier.png)

### 5. Remettre les étoiles

1. Passez en mode **Affichage**.
2. Cliquez sur **Suivant** au rythme de la cérémonie. Le bouton annonce toujours l’écran qui vient.
3. Quand une équipe annonce son choix, cliquez sur la personne dans l’aperçu.
4. Cliquez une seconde fois sur elle pour l’afficher en grand.

![Mode Affichage : aperçu, bouton Suivant et déroulé](images/affichage.png)

![Écran public : la personne qui reçoit l'étoile](images/ecran-gagnant.png)

La cérémonie se termine par le récapitulatif des étoiles.

![Écran public : toutes les étoiles](images/ecran-toutes-les-etoiles.png)

### En cas de pépin

| Situation | Que faire |
| --- | --- |
| Mauvaise personne désignée | **Annuler la sélection**, ou Ctrl+Z |
| Écran affiché trop tôt | **Précédent**, ou flèche gauche |
| Imprévu sur scène | **Écran de secours**, ou touche S. La même touche ramène à l’écran d’avant |
| Besoin de ne rien montrer | **Écran noir**, ou touche B |
| Le public ne voit rien | Regardez le bandeau au-dessus de l’aperçu, puis **Afficher l’écran** |
| Le vote est trop court | **Ajouter 30 s**, sous l’aperçu |
| Tout le monde a déjà voté | **Terminer maintenant**, sous l’aperçu |
| Le logiciel s’est fermé tout seul | Relancez-le, puis choisissez **Récupérer les modifications** |

## Guide avancé

Chaque rubrique de **Réglages** montre l’essentiel. Les réglages rares sont repliés sous **Options avancées**, et le logiciel retient ce que vous avez déplié.

À droite, l’étiquette **Prévisualisation** signale une image que le public ne voit pas. Elle montre en direct l’effet du réglage en cours. Les boutons placés dessous changent l’écran montré.

### Équipes

**Ordre des équipes.** La première équipe est à gauche et passe la première partout. **Inverser l’ordre** échange les deux, sans perdre les étoiles déjà remises.

**Ordre des personnes.** Glissez une ligne par la poignée à gauche de la photo, ou utilisez les flèches haut et bas quand la poignée est sélectionnée. **Trier par numéro** range toute l’équipe. Les cartes à l’écran suivent cet ordre.

**Couleur.** Cliquez sur le carré de couleur. Le logiciel propose les couleurs du logo, une palette et une pipette.

**Équipes déjà enregistrées.** Les équipes sont gardées d’un match à l’autre. **Changer d’équipe** permet d’en reprendre une ou d’en créer une nouvelle.

#### Photos

Le logiciel lit les images JPG, PNG, WebP, AVIF, BMP, GIF et SVG. Il ne lit ni le HEIC des iPhone ni le TIFF : convertissez-les en JPG. Un PNG déjà détouré garde sa découpe.

Le détourage et la recherche du visage se font sur l’ordinateur, sans internet. Pour corriger une photo, cliquez dessus :

- **Retirer le fond** : décochez la case pour garder la photo d’origine.
- **Cercle** : déplacez-le sur le visage si le cadrage ne va pas, et réglez sa taille avec le curseur.

![Réglage d'une photo : fond et place du visage](images/photo.png)

#### Page de la troupe

Dépliez **Site, réseaux et prochaines dates**. La puce choisit l’adresse ouverte par le QR code. Une équipe sans aucune de ces informations n’a pas de page.

![Réglages de la page de la troupe](images/troupe.png)

![Écran public : page de la troupe](images/ecran-troupe.png)

### Cérémonie

Le titre et le logo du match apparaissent sur l’écran d’attente. L’écran de secours montre le logo, ou le titre s’il n’y a pas de logo. **Effacer les gagnants** prépare une nouvelle remise en gardant tous les réglages.

**Étapes de la cérémonie.** Décochez une étape pour la sauter, par exemple la page d’une troupe ou la mise en grand d’une étoile. L’écran d’attente reste toujours présent.

Dans les options avancées, **Ajouter une étoile** crée une étoile de plus avec le titre de votre choix, par exemple « Étoile de l’arbitre ». Elle s’ajoute au déroulé.

![Rubrique Cérémonie : étapes à cocher ou décocher](images/ceremonie.png)

### Vote du public

Le compte à rebours démarre quand le QR code s’affiche. À la fin, le QR code et l’adresse disparaissent. Une durée de 0 laisse le vote ouvert sans limite. Sans adresse valide, les écrans de vote sont sautés.

Les options avancées changent tous les textes des écrans de vote.

![Rubrique Vote du public, options avancées ouvertes](images/vote-options.png)

### Apparence

Choisissez un thème et la manière dont les cartes arrivent. **Essayer** joue l’animation dans l’aperçu seulement.

**Vitesse des transitions.** Le curseur ralentit ou accélère tous les changements d’écran. Il ne change pas la durée du vote.

Options avancées :

- **Modifier le thème** : couleurs, police, motif, coins, décor et image de fond. Un thème fourni n’est jamais modifié, le logiciel en crée une copie.
- **Sauvegarder le thème** et **Importer un thème** : pour le partager avec une autre troupe.
- **Taille des logos** sur l’écran d’attente.
- **Même taille de visage sur toutes les cartes** : décochez pour revenir au cadrage d’origine.
- **Animation d’annulation** : carton avec votre message, rembobinage, bug télé, grosse gomme, Ctrl+Z géant, ou discrète.

![Rubrique Apparence : thème, vitesse et options avancées](images/apparence.png)

### Projection

Choisissez l’écran dans la liste. **Repérer les écrans** affiche un grand numéro sur chacun. **Dans une fenêtre à déplacer** convient quand il n’y a qu’un seul écran.

![Rubrique Projection : choix de l'écran](images/projection.png)

Le bandeau au-dessus de l’aperçu change de couleur : rouge si le public ne voit rien, orange s’il faut regarder un détail, neutre quand tout va bien. Si l’écran public recouvre la régie, appuyez sur **Échap**.

Le logiciel demande toujours une confirmation avant de fermer l’écran public.

### Vérifier et filage

La vérification signale notamment une équipe de moins de 5 ou de plus de 6 personnes, des équipes déséquilibrées, une photo ou un logo manquant et un lien de vote vide. Elle ne bloque jamais rien.

**Commencer un filage** déroule toute la cérémonie avec de fausses étoiles. Si vous ne désignez personne, **Suivant** choisit au hasard. **Terminer le filage** remet tout en place, y compris les vraies étoiles.

![Filage en cours](images/filage.png)

### Mode Affichage

**Déroulé.** La liste à droite montre toutes les étapes. Cliquez sur l’une d’elles pour y aller directement. Une étape grisée attend une information, par exemple la personne désignée. **Replier** agrandit l’aperçu.

**Qui reçoit l’étoile ?** Sous l’aperçu, vous pouvez aussi choisir dans la liste des noms. **Autre personne** remet l’étoile à quelqu’un qui n’est dans aucune équipe. **Passer cette étoile** continue sans la remettre.

**Vote.** Le temps restant s’affiche sous l’aperçu. **Ajouter 30 s** prolonge le vote. **Terminer maintenant** l’arrête : le QR code et l’adresse disparaissent tout de suite, comme à la fin du temps. En cas d’erreur, **Ajouter 30 s** rouvre le vote.

![Vote en cours : temps restant, Ajouter 30 s et Terminer maintenant](images/vote-en-cours.png)

Rien ne s’enchaîne tout seul, sauf la fin du compte à rebours. Voici l’ordre proposé par **Suivant** :

1. Écran d’attente
2. Annonce de la remise
3. Étoile de la première équipe, puis de la seconde
4. Annonce du vote, puis QR code et compte à rebours
5. Pages des troupes, pendant le dépouillement
6. Étoile du public
7. Toutes les étoiles

### Touches et télécommande

| Touche | Action | Où |
| --- | --- | --- |
| Flèche droite ou Page suivante | Avancer | Mode Affichage |
| Flèche gauche ou Page précédente | Reculer | Mode Affichage |
| Ctrl+Z | Annuler la sélection | Partout |
| S ou F9 | Écran de secours, puis retour | Partout |
| B | Écran noir | Partout |
| Ctrl+S | Enregistrer le fichier | Partout |

Une télécommande de présentation envoie les touches Page suivante et Page précédente. Quand vous écrivez dans un champ, seule F9 agit.

### Sauvegarde et mises à jour

Un seul fichier garde les équipes, les logos, les photos, les étoiles, les textes et le thème. Son nom et son état sont affichés en haut de la fenêtre. Le logiciel rouvre ce fichier à chaque lancement.

| Bouton | Effet |
| --- | --- |
| **Enregistrer** | Met à jour votre fichier. Rien n’y est écrit sans ce geste |
| **Enregistrer sous…** | Crée un autre fichier, qui devient le fichier utilisé |
| **Ouvrir…** | Remplace le match en cours par celui d’un autre fichier |
| **Nouveau…** | Crée un fichier vide. Vos équipes et vos thèmes restent disponibles |
| **Fichiers récents** | Rouvre un fichier déjà utilisé |
| **Versions précédentes** | Reprend un état plus ancien. Enregistrez ensuite pour le garder |

![Fenêtre Sauvegarde et mises à jour](images/sauvegarde.png)

#### Quitter le logiciel

Le logiciel demande une confirmation si des modifications ne sont pas enregistrées ou si l’écran public est encore affiché.

![Quitter : enregistrer, quitter sans enregistrer ou annuler](images/quitter.png)

#### Sauvegarde automatique

Votre travail est aussi gardé à part sur l’ordinateur, sans toucher à votre fichier. Si le logiciel se ferme à cause d’un problème, il propose au lancement suivant de **Récupérer les modifications**.

#### Fichier sur un Drive

Placez le fichier dans le dossier synchronisé de votre Drive pour le retrouver sur un autre ordinateur.

- **Fichier modifié ailleurs** : au moment d’enregistrer, le logiciel vous prévient. Vous pouvez créer un autre fichier ou remplacer l’autre version, qui reste dans les versions précédentes.
- **Drive inaccessible** : le logiciel ouvre la dernière copie gardée sur l’ordinateur et le signale.

#### Mises à jour

Le logiciel cherche les nouvelles versions au lancement. Un bandeau propose de télécharger puis d’installer, et vos réglages sont conservés. Ce bandeau reste masqué tant que l’écran public est ouvert. Sans internet, le logiciel fonctionne normalement.

### Questions fréquentes

| Question | Réponse |
| --- | --- |
| Les gagnants ont disparu au redémarrage | C’est voulu, chaque remise repart de zéro. **Les reprendre** les ramène, dans le message affiché au lancement |
| Les flèches n’avancent pas | Passez en mode **Affichage** |
| Le QR code n’apparaît pas | Vérifiez l’adresse dans **Vote du public** |
| Une page de troupe est grisée | Remplissez son site, un réseau ou une date |
| Le fond d’une photo est mal retiré | Prenez une photo où la personne se détache du fond, ou décochez **Retirer le fond** |

## Application Android

L’application sert à préparer un match sur téléphone, avec la prévisualisation. La projection et la remise des étoiles se font sur le PC. Les deux échangent un fichier, sans liaison directe.

### Installer l’application

1. Sur le téléphone, ouvrez la [page des versions](https://github.com/Ornycast/etoiles-du-match/releases/latest) et touchez **Etoiles-du-match-Android.apk** (environ 48 Mo).
2. Ouvrez le fichier téléchargé. Android demande d’autoriser l’installation, car l’application ne vient pas du Play Store. Acceptez, puis touchez **Installer**.

Il faut Android 9 ou plus récent.

### Préparer le match

Les rubriques sont en bas de l’écran : **Équipes**, **Cérémonie**, **Vote du public**, **Apparence** et **Vérifier**. Elles contiennent les mêmes réglages que sur le PC. La prévisualisation reste en haut.

![Application Android : rubrique Équipes, rubrique Cérémonie et fenêtre Fichiers](images/android.png)

**Photo** ouvre l’appareil photo ou la galerie. Le fond est retiré sur le téléphone, sans connexion.

Sur le téléphone, tout est enregistré au fil de la saisie. Désinstaller l’application efface ce travail : envoyez d’abord le fichier.

### Du téléphone au PC

1. Sur le téléphone, touchez **Envoyer** et choisissez une application : courriel, Drive, Quick Share. Vous pouvez aussi passer par **Fichiers**, puis **Enregistrer sur le téléphone**.
2. Sur le PC, récupérez le fichier. Ouvrez **Sauvegarde et mises à jour**, puis cliquez sur **Ouvrir…**.

Les équipes et les thèmes déjà présents sur le PC sont gardés.

### Du PC au téléphone

1. Sur le PC, enregistrez, puis envoyez le fichier au téléphone par Drive ou par courriel.
2. Sur le téléphone, touchez **Fichiers**, puis **Ouvrir un fichier**.

Le match en cours sur le téléphone est remplacé. **Annuler** s’affiche quelques secondes.

### Mettre à jour l’application

L’application cherche les nouvelles versions à l’ouverture. Touchez **Télécharger**, puis **Installer**. Android demande une confirmation à chaque fois, et vos réglages sont conservés. Pour arrêter cette recherche, décochez **Détecter automatiquement les nouvelles versions** dans **Fichiers**.

### Ce qui reste sur le PC

- La projection et le choix de l’écran
- Le mode **Affichage**, avec le déroulé et le filage
- La pipette de couleur
- Le choix d’un fichier par défaut, les versions précédentes et les fichiers récents
