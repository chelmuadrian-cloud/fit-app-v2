# fit-app 2

Version 2, en développement, de [fit-app](https://github.com/chelmuadrian-cloud/fit-app) : créer son programme, suivre ses séances, remplir sa salle.
Gratuite. Les données restent sur le téléphone, à part de celles de fit-app. Un compte facultatif, sur invitation, les synchronise entre ses téléphones.

**Adresse :** https://chelmuadrian-cloud.github.io/fit-app-v2/

Pour reprendre ses données : dans fit-app, Moi, puis « Sauvegarder » ; ici, Mon profil, puis « Restaurer ».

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
