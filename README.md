# Sillage

Ma collection de parfums, présentée comme l'orgue d'un parfumeur.

Site : https://thomasdossantos20-coder.github.io/sillage/

- **Étagère** : mes flacons, dupes et originaux, niveau restant, avis, et le parfum à mettre selon la sortie, l'heure et la météo.
- **Porter** : quoi mettre selon l'occasion, la météo et l'heure ; superpositions entre mes flacons ; carnet des ports et retours.
- **Chercher** : par nom, marque, note ou ambiance (« frais », « sucré »), avec la pyramide expliquée, les dupes et les prix.
- **Fiche** : « Je l'achète ? », comparaison de deux parfums, essai sur peau, usure du flacon.
- **Mon orgue** : les notes de ma collection, ce que j'aime d'après mes avis, ce qui manque, quiz et réponses aux doutes courants.
- **Le Nez** : conseils calculés sans IA, plus une discussion avec Gemini.

## Fonctionnement

Site statique (GitHub Pages), sans étape de fabrication. Données sur l'appareil, synchronisées dans le dépôt **privé** `sillage-data` avec un jeton GitHub. Aucune clé dans ce code : elles se collent dans Réglages et restent sur l'appareil.

| Fichier | Rôle |
| --- | --- |
| `notes.js` | Notes en français, familles, équivalents anglais |
| `dupes.js` | Rapprochements original / alternative, avec leur source |
| `savoir.js` | Accords entre familles, occasions, réponses aux doutes : principes sourcés, scores estimés |
| `nez.js` | Ressemblances, profil de goût, conseils, Scento, prix, Gemini |
| `images.js` | Vraies photos : recherche en ligne, détourage |
| `flacons.js` | Dessin de secours, tant qu'aucune photo n'est trouvée |
| `app.js` | Écrans, journal des ports et synchronisation |
| `porter.js` | Choix du parfum, superpositions, carnet |
| `achat.js` | Aide à l'achat, comparaison, essais, prix des envies |
| `apprendre.js` | Avis rapides, goûts, manques, doutes, quiz |
| `telephone.js` | Brancher un second appareil avec un code à prendre en photo |
| `outils/` | Fabrication du code (QRCode de Kazuhiko Arase, MIT) et lecture ([zxing-wasm](https://github.com/Sec-ant/zxing-wasm), MIT), chargées à la demande |

## Sources

- Compositions : [Scento Perfume API](https://www.scento.com/developers/perfume-api) (gratuite, sans clé). Fragrantica n'a pas d'API publique et interdit l'extraction, il n'est donc proposé qu'en lien.
- Photos : Scento, puis cinq parfumeries en ligne, Open Beauty Facts, Tendance Parfums, et enfin Gemini si une clé est posée.
- Prix : page de recherche de Tendance Parfums, lue via r.jina.ai, à la demande.
- Météo : Open-Meteo.

Après une modification, augmenter le numéro de `C` dans `sw.js`.
