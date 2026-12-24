# Sillage

Ma collection de parfums, présentée comme l'orgue d'un parfumeur.

Site : https://thomasdossantos20-coder.github.io/sillage/

- **Étagère** : mes flacons, dupes et originaux, niveau restant, avis, parfum du jour selon la météo.
- **Chercher** : par nom, marque ou note, avec la pyramide expliquée, les dupes et les prix.
- **Mon orgue** : les notes de ma collection, ce qu'elles sentent, celles que j'aime ou non.
- **Le Nez** : conseils calculés sans IA, plus une discussion avec Gemini.

## Fonctionnement

Site statique (GitHub Pages), sans étape de fabrication. Données sur l'appareil, synchronisées dans le dépôt **privé** `sillage-data` avec un jeton GitHub. Aucune clé dans ce code : elles se collent dans Réglages et restent sur l'appareil.

| Fichier | Rôle |
| --- | --- |
| `notes.js` | Notes en français, familles, équivalents anglais |
| `dupes.js` | Rapprochements original / alternative, avec leur source |
| `nez.js` | Ressemblances, profil de goût, conseils, Scento, prix, Gemini |
| `flacons.js` | Dessin des flacons |
| `app.js` | Écrans et synchronisation |

## Sources

- Compositions : [Scento Perfume API](https://www.scento.com/developers/perfume-api) (gratuite, sans clé). Fragrantica n'a pas d'API publique et interdit l'extraction, il n'est donc proposé qu'en lien.
- Prix : page de recherche de Tendance Parfums, lue via r.jina.ai, à la demande.
- Météo : Open-Meteo.

Après une modification, augmenter le numéro de `C` dans `sw.js`.
