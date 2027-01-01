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

Trois vues de la démonstration, prises au même cadrage le 21 juin (`jour.webp` à 13 h, `couchant.webp` à 20 h 45, `nuit.webp` à
23 h), sont fondues l'une dans l'autre par `heures.js`. La page s'ouvre à l'heure
qu'il est : plein jour le matin, nuit de 23 h à 6 h. À la première visite, la journée défile d'abord en entier ; toucher le curseur
rend la main. La page est claire le jour, foncée la nuit.

- Le navigateur retient seulement que la journée a déjà défilé (`mister-house:journee-vue`). Rien n'est envoyé.
- Sans script, la page reste en plein jour, avec ses deux boutons.
- Avec « réduire les animations » dans le système, rien ne bouge tout seul ; le curseur reste utilisable.
- Pour refaire les vues, garder exactement le même cadrage pour les trois, en 1600 × 1000.
- `partage.jpg` (1200 × 630) est l'aperçu affiché quand on partage le lien : la vue de nuit et le titre.

Les images viennent de la démonstration : ne rien mettre ici de la vraie maison, ce dépôt est public.
