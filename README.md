# Sillage

Ma collection de parfums, présentée comme l'orgue d'un parfumeur.

Site : https://thomasdossantos20-coder.github.io/sillage/

- **Aujourd'hui** : quoi mettre selon l'occasion, la météo et l'heure, avec la dose ; carnet des ports ; parfums à mélanger.
- **Collection** : mes flacons, mes envies, mes essais.
- **Découvrir** : recherche par nom, marque, note, ambiance ou photo ; idées calculées sans IA ; discussion avec Gemini.
- **Mes goûts** : ce que j'aime d'après mes avis, ce qui manque, l'orgue des notes, quiz et réponses aux doutes.
- **Fiche** : photo, fourchette de prix, « Je l'achète ? », dupes et parfums proches avec leurs prix, notes expliquées.

## Fonctionnement

Site statique (GitHub Pages), sans étape de fabrication. Données sur l'appareil, synchronisées dans le dépôt **privé** `sillage-data` avec un jeton GitHub. Aucune clé dans ce code : elles se collent dans Réglages et restent sur l'appareil.

| Fichier | Rôle |
| --- | --- |
| `notes.js` | Notes en français, familles, équivalents anglais |
| `dupes.js` | Rapprochements original / alternative, avec leur source |
| `savoir.js` | Accords entre familles, occasions, réponses aux doutes : principes sourcés, scores estimés |
| `nez.js` | Ressemblances, profil de goût, conseils, Scento, prix, Gemini |
| `catalogue.js`, `catalogue/` | Photo et fourchette de prix d'environ 26 900 parfums, en 64 petits paquets chargés à la demande |
| `images.js` | Vraies photos : catalogue, recherche en ligne, détourage |
| `flacons.js` | Dessin de secours, tant qu'aucune photo n'est trouvée |
| `app.js` | Écrans, journal des ports et synchronisation |
| `porter.js` | Choix du parfum, superpositions, carnet |
| `achat.js` | Aide à l'achat, comparaison, essais, prix des envies |
| `apprendre.js` | Avis rapides, goûts, manques, doutes, quiz |
| `telephone.js` | Brancher un second appareil avec un code à prendre en photo |
| `outils/` | Fabrication du code (QRCode de Kazuhiko Arase, MIT) et lecture ([zxing-wasm](https://github.com/Sec-ant/zxing-wasm), MIT), chargées à la demande |

## Sources

- Compositions : [Scento Perfume API](https://www.scento.com/developers/perfume-api) (gratuite, sans clé). Fragrantica n'a pas d'API publique et interdit l'extraction, il n'est donc proposé qu'en lien.
- Photos et fourchettes de prix : catalogues ouverts de quinze parfumeries en ligne ([comment le refaire](outils/catalogue/lisez-moi.md)). Les photos restent chez elles et leur appartiennent : usage personnel.
- Photos manquantes : Scento, puis cinq parfumeries en ligne, Open Beauty Facts, Tendance Parfums, et enfin Gemini si une clé est posée.
- Prix du jour : page de recherche de Tendance Parfums, lue via r.jina.ai, à la demande.
- Météo : Open-Meteo.

Après une modification, augmenter le numéro de `C` dans `sw.js`.
