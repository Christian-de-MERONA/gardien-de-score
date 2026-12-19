# Guide JavaScript

Ce document décrit l’architecture et les conventions du suivi de scores Skyjo. L’application est une application statique sans framework ni dépendance d’exécution.

## Architecture

Les modules JavaScript sont chargés avec `type="module"` et des imports relatifs avec l’extension `.js`.

| Module | Responsabilité |
| --- | --- |
| `assets/scripts/constants.js` | Seuil de partie et palette des joueurs. |
| `assets/scripts/skyjoGame.js` | Modèle métier : joueurs, manches, scores, classements et redémarrage. |
| `assets/scripts/storage.js` | Lecture et écriture du stockage local, migration des anciennes sauvegardes. |
| `assets/scripts/keypad.js` | Clavier numérique personnalisé et saisie des nombres signés. |
| `assets/scripts/chart.js` | Génération du graphique SVG et des étiquettes des derniers points. |
| `assets/scripts/index.js` | Contrôleur DOM : écrans, onglets, événements et rendu. |

Le modèle métier ne dépend pas du DOM. Le contrôleur transmet les événements à ce modèle, puis demande le rendu des totaux, de l’historique et du graphique. Le stockage est appelé séparément pour conserver la partie et la saisie non validée.

## État de la partie

L’état sérialisé comprend les joueurs, les manches validées, l’indicateur de démarrage et la manche en cours :

```json
{
  "players": [
    { "id": "player-1", "name": "Alice" },
    { "id": "player-2", "name": "Bob" }
  ],
  "rounds": [
    {
      "number": 1,
      "scores": { "player-1": 5, "player-2": 2 },
      "firstToFinishId": "player-1"
    }
  ],
  "started": true,
  "draft": {
    "scores": { "player-1": "", "player-2": "" },
    "firstToFinishId": null
  }
}
```

Seules les manches validées alimentent les totaux. Le brouillon est sauvegardé séparément pour ne pas perdre une saisie lors d’un rechargement.

## Règles de calcul

- Les scores sont des nombres entiers relatifs, positifs ou négatifs.
- Si le joueur arrivé en premier n’a pas le score strictement le plus bas, son score de manche est doublé.
- Une égalité pour la plus petite valeur compte comme un score non strictement le plus bas.
- Si ce doublement produit une valeur négative, le score retenu est `0`.
- Les totaux et le graphique utilisent les scores de manche ajustés.
- La partie se termine lorsqu’un total atteint `100` points.
- Le classement est trié du total le plus bas au plus élevé.

`restart()` conserve les joueurs et réinitialise les manches et les saisies. `reset()` efface également la liste des joueurs pour un nouveau départ de zéro.

## Persistance

La clé principale est `skyjo-score-tracker:v1`. L’ancienne clé `skyjo` est lue pour migrer les sauvegardes précédentes. Le fichier `game.json` n’est plus utilisé.

## Conventions de code

- modules ES natifs et exports nommés ;
- indentation de quatre espaces, guillemets simples et points-virgules ;
- classes pour les objets avec état et fonctions pures pour les calculs réutilisables ;
- séparation claire entre modèle, stockage, clavier, graphique et contrôleur DOM ;
- textes visibles en français et document `lang="fr"` ;
- aucun framework ou dépendance runtime à installer.

## Vérifications

Servir le dépôt avec un serveur HTTP statique, par exemple :

```bash
python3 -m http.server 8000
```

Vérifier la syntaxe de chaque module avec Node.js :

```bash
for file in assets/scripts/*.js; do
  node --experimental-default-type=module --check "$file"
done
```

Les calculs du modèle, le clavier, le graphique et la migration peuvent également être testés avec les assertions Node.js `node:assert/strict`.
