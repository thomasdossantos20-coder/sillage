# Refaire le catalogue (photos et prix)

`catalogue/` contient, pour environ 26 900 parfums, l'adresse d'une photo et une fourchette de prix. Les deux viennent des catalogues que quinze parfumeries en ligne publient en accès libre (`/products.json`). Aucune photo n'est copiée dans ce dépôt : elles restent chez les boutiques et leur appartiennent.

À lancer dans ce dossier, dans l'ordre, avec Python 3, Node et le module `sharp` (`npm i sharp`, sans l'enregistrer dans le dépôt) :

1. `python3 1-lire.py` lit les catalogues, une page par seconde et par boutique (une minute environ).
2. `node 2-regrouper.js` regroupe les produits par parfum. Mettre à jour les taux de change `DEV`.
3. `node 3-noter-photos.js` note chaque photo : flacon seul, droit, sur fond blanc (cinq minutes environ).
4. `node 4-choisir.js` écarte les photos d'une déclinaison.
5. `node 5-ecrire.js` écrit les 64 paquets de `catalogue/`.

## La base de notes et d'avis (`catalogue/parfums.json`)

Il n'existe pas, pour les parfums, d'équivalent libre d'Open Food Facts avec les avis des gens. Les copies de Fragrantica et de Parfumo qui circulent ont été aspirées sans accord, et Parfumo en a déjà fait retirer une : elles ne sont pas utilisées ici. La base vient des descriptions et des étoiles que les parfumeries affichent elles-mêmes.

6. `python3 6-lire-notes.py <boutique>` relit chaque catalogue avec ses descriptions.
7. `python3 7-lire-avis.py <boutique> <nombre de pages>` relève la moyenne et le nombre d'avis affichés (FragFlex, PerfumeBox et Ministry of Scent).
8. `node 8-extraire-notes.js` retrouve tête, cœur et fond dans les textes.
9. `node 9-rassembler.js` choisit, pour chaque parfum, la liste la plus complète et la mieux confirmée par les autres boutiques.
10. `node 10-nettoyer.js` fusionne les doublons et relève les « inspiré de » (à relire à la main avant de les mettre dans `dupes.js`).
11. `node 11-ecrire-base.js` écrit `catalogue/parfums.json`.

Contrôle fait le 27 décembre 2026 sur 43 parfums connus, face aux pyramides vérifiées de Scento : 2 erreurs, corrigées à la main (Angel et Scandal, confondus avec leur version homme).

Puis changer `CT_DATE` dans `catalogue.js` et le numéro `C` dans `sw.js`, et supprimer les fichiers `*.json` et `idx.*` créés ici.
