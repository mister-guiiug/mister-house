# Mister House

Page d'accueil d'une maison en 3D : <https://mister-guiiug.github.io/mister-house/>

- **Voir la démo** : [mister-house-demo](https://github.com/mister-guiiug/mister-house-demo), ouverte à tous, avec une famille
  et une adresse inventées.
- **Se connecter** : le site privé, réservé aux personnes invitées. Il n'est ni ici, ni sur GitHub.

Tout tient dans `site/`, sans bibliothèque. Vérifier : `node --test`. À la publication, `versionner.mjs` ajoute à chaque fichier cité
l'empreinte de son contenu (`style.css?v=…`) : une mise à jour ne se mélange pas avec l'ancienne version gardée par le navigateur.

## Pièces cliquables

Sept repères posés sur l'image ouvrent la démonstration dans la pièce choisie (`#piece=cuisine`, `#piece=ch1`…). Leurs places sont en
pourcentage de l'image, dans `style.css` : elles sont à revoir si le cadrage des vues change. Un test vérifie qu'aucune ne manque.

## Curseur jour / nuit

La page s'ouvre à l'heure qu'il est, entre 13 h et 23 h : plein jour le matin, nuit de 23 h à 6 h. À la première visite, la journée
défile d'abord en entier ; toucher le curseur rend la main. La page est claire le jour, foncée la nuit.

Six vues de la démonstration, prises par la même caméra le 21 juin, sont fondues l'une dans l'autre : 13 h, 17 h, 19 h 30, 20 h 45,
22 h (`bleue.webp`, lampes éteintes) et 23 h (`nuit.webp`, lampes éteintes). La lumière des lampes est à part (`lampes.webp`, et son
halo) : elle s'ajoute, ce qui permet d'allumer les pièces une à une avant la nuit.

- `heures.js` : le curseur, et l'ordre de chargement. L'image utile à l'heure qu'il est vient en premier ; les vues de 17 h et 19 h 30
  viennent après l'affichage, et pas du tout si le navigateur demande d'économiser les données.
- `rendu.js` : le rendu WebGL 2, sans bibliothèque. Mélange en lumière linéaire, étalonnage, ombres de nuages, reflets du couchant sur
  les vitres, lueur du téléviseur, grain, et relief : `relief.webp` donne la profondeur de chaque point, et la caméra dérive
  lentement. Les repères des pièces suivent. Rien ne suit la souris, et rien ne se dessine quand la page est cachée.
- Un appareil qui peine dessine plus petit, puis seulement aux gestes. Sans WebGL 2, les images se superposent simplement (`style.css`).

- Le navigateur retient seulement que la journée a déjà défilé (`mister-house:journee-vue`). Rien n'est envoyé.
- Sans script, la page reste en plein jour, avec ses deux boutons.
- Avec « réduire les animations » dans le système, rien ne bouge tout seul et le relief est coupé ; le curseur reste utilisable.
- `vues.mjs` refait toutes ces images depuis la démonstration publique, en moins d'une minute (Chrome et une carte graphique) :
  `mkdir -p _agent && cd _agent && npm i --no-save playwright-core && node ../vues.mjs`. À relancer si la démonstration change.
- `partage.jpg` (1200 × 630) est l'aperçu affiché quand on partage le lien : la vue de nuit et le titre.

Les images viennent de la démonstration : ne rien mettre ici de la vraie maison, ce dépôt est public.
