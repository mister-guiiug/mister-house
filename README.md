# Mister House

Page d'accueil d'une maison en 3D : <https://mister-guiiug.github.io/mister-house/>

- **Voir la démo** : [mister-house-demo](https://github.com/mister-guiiug/mister-house-demo), ouverte à tous, avec une famille
  et une adresse inventées.
- **Se connecter** : le site privé, réservé aux personnes invitées. Il n'est ni ici, ni sur GitHub.

Tout tient dans `site/`, sans construction ni bibliothèque. Vérifier : `node --test`.

## Curseur jour / nuit

Trois vues de la démonstration, prises au même cadrage le 21 juin (`jour.webp` à 13 h, `couchant.webp` à 20 h 45, `nuit.webp` à
23 h), sont fondues l'une dans l'autre par `heures.js`. À l'ouverture, la journée passe toute seule jusqu'à la nuit ; toucher
le curseur rend la main. La page est claire le jour, foncée la nuit.

- Sans script, la page reste en plein jour, avec ses deux boutons.
- Avec « réduire les animations » dans le système, rien ne bouge tout seul ; le curseur reste utilisable.
- Pour refaire les vues, garder exactement le même cadrage pour les trois, en 1600 × 1000.

Les images viennent de la démonstration : ne rien mettre ici de la vraie maison, ce dépôt est public.
