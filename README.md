# Fit App

Créer son programme de musculation, suivre ses séances et ses sports, se retrouver dans la ville.
Gratuite. Les données restent sur le téléphone. Un compte facultatif, sur invitation, les synchronise entre ses téléphones.

**Adresse :** https://chelmuadrian-cloud.github.io/fit-app-v2/

Elle remplace [l’ancienne app](https://github.com/chelmuadrian-cloud/fit-app), « fit-app ». Pour reprendre ses données : dans l’ancienne, Moi, puis « Sauvegarder » ; ici, Mon profil, puis « Restaurer ».

- iPhone : dans Safari, Partager, puis « Sur l'écran d'accueil ».
- Android : dans Chrome, menu ⋮, puis « Ajouter à l'écran d'accueil ».

## Développement

```bash
npm ci
npm run dev      # app en local
npm test         # tests
npm run build    # version à publier, dans dist/
```

Le suivi du projet est dans [docs/SUIVI.md](docs/SUIVI.md).
Police : Inter ; Instrument Sans pour l'enseigne de la salle (licences SIL OFL).
La salle en 3D est dans `public/3d` : three.js r128 (licence MIT), corps et coiffures MakeHuman (CC0), habits, accessoires, décors et mouvements faits pour fit-app.
