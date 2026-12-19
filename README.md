# Skyjo Score

Application mobile de suivi des scores pour vos soirées Skyjo. Commencez par la bannière d’accueil, ajoutez les joueurs et passez de la manche compacte au graphique avec des onglets. Chaque ligne du formulaire associe le total cumulé, par ordre croissant, la saisie de la manche et le bouton « 1er ». Le bouton **Menu** ou **Accueil** ramène à la bannière sans perdre la partie enregistrée. **Nouvelle partie** propose de conserver les joueurs ou de repartir de zéro ; les manches et les scores sont toujours réinitialisés. La partie se termine lorsqu’un joueur atteint 100 points cumulés, avec un classement final occupant toute la page. Le dernier point de chaque courbe affiche toujours une étiquette avec le nom du joueur et son score.

Sélectionnez un champ de score pour ouvrir le clavier numérique du bas de l’écran : chiffres, bascule positif/négatif, effacement et bouton **Terminé**. Les nombres entiers négatifs sont pris en charge, y compris sur le graphique.

Le score de la manche du joueur arrivé en premier est doublé s’il est égal ou supérieur au score d’un autre joueur. Un score de premier arrivé strictement inférieur à tous les autres n’est pas doublé. Si le score doublé est négatif, il devient 0.

## Documentation technique

Consultez le [guide JavaScript](docs/JAVASCRIPT.md) pour l’architecture des modules, la structure des données, les règles de calcul et les conventions de code.

## Exécuter localement

L’application utilise des modules JavaScript ; servez donc le dépôt avec un serveur HTTP statique plutôt que d’ouvrir directement `index.html` :

```bash
python3 -m http.server 8000
```

Puis ouvrez [http://localhost:8000](http://localhost:8000).

La partie en cours et les saisies non validées sont enregistrées dans le stockage local du navigateur. Le rechargement pendant une partie demande une confirmation avant de quitter la page.
