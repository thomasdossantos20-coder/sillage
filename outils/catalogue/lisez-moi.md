# Refaire le catalogue (photos et prix)

`catalogue/` contient, pour environ 26 900 parfums, l'adresse d'une photo et une fourchette de prix. Les deux viennent des catalogues que quinze parfumeries en ligne publient en accès libre (`/products.json`). Aucune photo n'est copiée dans ce dépôt : elles restent chez les boutiques et leur appartiennent.

À lancer dans ce dossier, dans l'ordre, avec Python 3, Node et le module `sharp` (`npm i sharp`, sans l'enregistrer dans le dépôt) :

1. `python3 1-lire.py` lit les catalogues, une page par seconde et par boutique (une minute environ).
2. `node 2-regrouper.js` regroupe les produits par parfum. Mettre à jour les taux de change `DEV`.
3. `node 3-noter-photos.js` note chaque photo : flacon seul, droit, sur fond blanc (cinq minutes environ).
4. `node 4-choisir.js` écarte les photos d'une déclinaison.
5. `node 5-ecrire.js` écrit les 64 paquets de `catalogue/`.

Puis changer `CT_DATE` dans `catalogue.js` et le numéro `C` dans `sw.js`, et supprimer les fichiers `*.json` et `idx.*` créés ici.
