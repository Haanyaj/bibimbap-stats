# My Bibimbap Restaurant, les stats

Le tableau de bord du jeu Roblox **My Bibimbap Restaurant** (univers `10794111897`). Huit rubriques : aperçu, joueurs, parcours, en jeu, argent, découverte, avis, technique. Ajouter `?exemple` à l’adresse montre la page avec des faux chiffres.

## Comment ça marche

- `scripts/relever.mjs` pose les questions de `scripts/requetes.mjs` à Roblox. La tâche GitHub « Relevé des stats » le lance chaque heure et range les réponses sur la branche `donnees`.
- La page (`index.html`, `style.css`, `app.js`) lit cette branche. Le nombre de joueurs en ligne est relu chaque minute par roproxy.com, un relais public.
- Roblox publie ses chiffres avec un à deux jours de retard. Les événements du jeu sont décrits dans `src/server/Suivi.luau`, dans le dépôt du jeu.

## La clé

Une clé Open Cloud qui sait **seulement lire** les stats et les avis de ce jeu. Pour les stats : droit `universe.analytics:read`. [Créer cette clé](https://create.roblox.com/dashboard/credentials?prefill=1&scope=universe.analytics%3A10794111897%3Aread), puis la coller dans Settings, Secrets and variables, Actions, sous le nom `ROBLOX_API_KEY`.

Pour les avis des joueurs, la même clé lit aussi le magasin `Avis_v1`, et lui seul : droit `universe-datastores.objects`, `read` et `list`. Les textes sont publiés sans le numéro du joueur. Une lettre effacée chez Roblox disparaît du site au relevé suivant, mais reste dans l’historique de la branche `donnees`.

Ne jamais l’écrire dans un fichier ni dans un message. Roblox éteint une clé inutilisée pendant 60 jours.

## Essayer sur son ordinateur

```
node scripts/relever.mjs donnees
python -m http.server 8137 --bind 127.0.0.1
```

Puis ouvrir http://localhost:8137. Le dossier `donnees/` reste hors du dépôt.
