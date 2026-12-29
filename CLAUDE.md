# Fit App : consignes de travail

L'app officielle (dépôt `fit-app-v2`). L'ancienne, dépôt `fit-app`, en ligne sous `/fit-app/`, ne change plus : elle reste le temps que chacun passe à celle-ci avec sa sauvegarde. Ne pas la supprimer sans l'accord du propriétaire.

Lire `docs/SUIVI.md` au début de chaque séance, dire en 3 lignes où on en est et proposer la suite.

## Règles
- Répondre en français, court et concret : ce qui a changé, comment tester.
- Petites étapes : une branche et une pull request par étape. Ne fusionner qu'avec l'accord du propriétaire.
- Tests et build verts avant de demander un essai.
- Dépôt public : aucune donnée personnelle, aucun mot de passe ni clé, exemples fictifs seulement.
- Ne jamais perdre une séance : tout changement du format des données a une migration testée. Ne jamais modifier une migration publiée ni un identifiant d'exercice.
- Ne jamais lire, changer ni effacer les données de `fit-app` ou d'une autre app du domaine. Ne pas modifier le dépôt `fit-app` sans demande du propriétaire.
- Ne pas ajouter de fonction non demandée : la noter dans « Idées » du suivi.
- Demander avant d'ajouter une dépendance importante ou un service payant.

## Technique
- React, TypeScript, Vite, Vitest. PWA pensée pour le téléphone, utilisable hors ligne.
- Données d'abord sur le téléphone, dans IndexedDB, base « fit-app-v2 ». L'app marche toujours hors ligne et sans compte ; compte, synchronisation et coach sont facultatifs. Export et import en JSON.
- Un nouveau champ : l'ajouter aussi dans `lirePerso`, `lireProgramme` ou `lireSeanceFaite` (sinon il disparaît à la relecture), augmenter `FORMAT` et ajouter une sauvegarde fictive dans `src/donnees/anciennes`, sans toucher aux précédentes.
- Publication par GitHub Actions sur https://fit.chelmu.ch quand `main` change. L'adresse est réglée dans GitHub (Settings, Pages) et chez Infomaniak (un CNAME `fit`) ; aucun fichier `CNAME` dans le dépôt. L'ancienne adresse, `chelmuadrian-cloud.github.io/fit-app-v2/`, y renvoie.
- 3D dans `public/3d`, écrite à la main et chargée à la première séance guidée : `moteur.js` (corps, peau, vêtements), `scene.js` (salle, grands mouvements), `exercices.js` (les autres mouvements), `guide.js` (le personnage suit la séance), `corps.js` (fabriqué par `outils/3d/corps.py`). Un nouvel exercice animé : un `mv('x', …)` dans `exercices.js`, puis une ligne dans `src/scene3d.ts`, son nom à la fin de `DESSINS` dans `src/dessins.ts`, et `python3 outils/dessins/dessiner.py` pour refaire les dessins. Vérifier le geste avec `python3 outils/3d/film.py x hf`. Il lui faut aussi ses zones de gêne (`ZONES`), ses noms anglais (`AUTRES_NOMS`), un poids de départ prudent (`DEPART`) et `FORMAT` augmenté ; `src/donnees/catalogue.test.ts` le vérifie.
- Images de la personne : `tenue.js` (habits), `vestiaire.js` (peau, cheveux, accessoires, matériel), `atelier.js` (lumière, lieux, cadrages), reliés par `src/atelier.ts`. Une image se dessine une fois puis se garde ; augmenter `VERSION` dans `src/atelier.ts` si le dessin change. Décors et carte commune : `outils/carte/rendre.py` ; places sur la carte : `src/amis/carte.ts` ; vignettes : `outils/3d/vignettes.py`.
- La 3D a son propre cache : une mise à jour ne la retélécharge que si elle change.
- Tout ce qui distingue l'app est dans `src/identite.ts` (nom, adresse, chemin, base, préfixe des caches et des réglages, marque des sauvegardes), à répéter dans `index.html` et `public/manifest.webmanifest`. Elle a sa propre adresse, mais garde ses noms d'avant : base `fit-app-v2`, caches `fitv2-`, jamais `fit-app-`. `src/separation.test.ts` le vérifie.
- Icônes : `python3 outils/icones/icones.py` (la vraie app et la version d'essai). Deux icônes « masque » : la petite, turquoise, pour l'écran d'accueil ; la grande, bleu nuit, pour l'écran qu'Android affiche pendant l'ouverture.
- Ouverture (`src/ouverture.ts`, `src/drapeau.ts`) : le drapeau immobile est dans `index.html`, affiché avant l'app ; l'animation repart du même endroit. Une mesure changée là se change aussi dans la page et l'icône, un test le vérifie. Rien ne s'ouvre ni ne se dessine pendant ce temps (`ouvertureFinie`).
- Version d'essai (`npm run essai`, `essai/`, `.github/workflows/essai.yml`) : `git push origin ma-branche:essai --force` la met en ligne chez Cloudflare, à une adresse à part. Ses données sont séparées par le téléphone lui-même ; elle n'a pas de compte. Seuls le nom, l'icône et le chemin diffèrent (`identite(essai)`). En pause tant que le propriétaire est seul sur l'app (il le dira) ; ensuite : d'abord son essai, puis la fusion.
- « Quoi de neuf » (`src/nouveautes.ts`) : ajouter une entrée de trois lignes au plus quand une publication change quelque chose de visible, avec le numéro de cette version.
- Serveur des comptes dans `serveur/` : un Worker Cloudflare et une base D1. `src/index.ts` n'exporte que le Worker, tout est dans `src/comptes.ts`. Une nouvelle route se déclare dans `ROUTES` avec qui y a droit (`tous`, `compte`, `admin`) ; elle agit sur le compte du jeton, jamais sur un identifiant reçu. Aucun code ni jeton en clair dans la base, les journaux ou les réponses d'erreur.
- Clés d'accès : `serveur/src/cles.ts` (ajouter, vérifier une signature), `src/compte/cle.ts` (le téléphone), `src/ecrans/Cles.tsx` (« Connexion »). Une question du serveur ne sert qu'une fois. La fenêtre du téléphone s'ouvre tout de suite après un toucher : rien d'autre à attendre avant. Les clés sont liées à `fit.chelmu.ch`.
- Invitation : un lien `#/rejoindre/code`, une personne, 14 jours. `src/ecrans/Inviter.tsx` (créer, coller), `src/ecrans/Arrivee.tsx` (arriver), `src/qr.ts` (le QR code, sans bibliothèque ; taille fixe, 62 signes). Regarder un lien ne l'use pas ; seuls créer un compte et « Dire oui » l'usent.
- Fichier Excel : `src/excel.ts` (écrit le fichier, sans bibliothèque), `src/donnees/tableaux.ts` (ce qu'il contient). Il peut partir par mail : jamais l'âge, la taille, les pesées ni les gênes. Un nouveau champ de séance s'y ajoute s'il aide à lire. Les fichiers se préparent à l'ouverture du panneau, pour que le menu Partager s'ouvre dès le toucher.
- Côté app, `src/compte/client.ts` garde la connexion à part des données d'entraînement : jamais dans une sauvegarde. Le compte n'apparaît que si `SERVEUR` est rempli.
- Un nouveau sport : une ligne dans `SPORTS` (`src/donnees/sport.ts`) avant « Autre », clé de 12 signes au plus qui ne changera jamais, son `lieu` sur la carte, un tracé du même nom dans `TRACES` (`Cadre.tsx`), et `FORMAT` augmenté.
- Synchronisation dans `src/synchro/` : `fiches.ts` découpe les données (une fiche par séance, programme, exercice, pesée, réglage) et règle les conflits, sans rien toucher ; `stock.ts` lit et écrit la base, une transaction par fonction, en vérifiant à qui sont les données ; `moteur.ts` décide quand et dans quel ordre. Le serveur (`serveur/src/fiches.ts`) refuse une fiche si l'app n'a pas vu sa dernière version ; c'est l'app qui tranche.
- Amis dans `src/amis/` : `vitrine.ts` (la liste exacte de ce qui se montre, partagée avec le serveur), `ma-vitrine.ts` (la préparer, lire celle d'un ami), `cercle.ts` (parler au serveur, garder la dernière réponse). Tout nouveau champ montré demande un nouveau texte « Tes données », `ACCORD` augmenté et un test. Côté serveur : `serveur/src/cercle.ts`, toujours sur le compte du jeton.
- Écrire des données : toujours par `enregistrer` de `base.ts`, qui marque ce qui a changé. Une nouvelle liste à synchroniser s'ajoute dans `LISTES`, `enFiches`, `assembler` et `lireFiche`, avec sa clé dans `CLE` du serveur. Ne jamais changer une clé existante.
- Un nouveau format : une app plus ancienne laisse de côté ce qu'elle ne sait pas lire, sans l'écraser. Il faut donc bien augmenter `FORMAT`.
- Ce qu'il y a à faire pendant une séance vient de `aFaire` (échauffement ou vraie série), jamais directement de `min` et `max` de la ligne. L'échauffement reste dans sa propre liste : ne jamais le mêler à `series`. Pendant une baisse d'un drop set, c'est `aFaireIci` ; les baisses sont dans leur série (`baisses`), à lire avec `paliers` là où tout doit compter (volume, durée).
- Muscles (`src/donnees/exercices.ts`) : `MUSCLES` (familles) et `PRECISIONS` (parties du dos et des épaules). Ne jamais renommer ni enlever une clé. Dans `ex(…)`, écrire la partie à la place de la famille ; un test vérifie qu'aucune ne manque. Un nouveau muscle se complète aussi dans `DU_MUSCLE` (gênes), `ROLE_PERSO` et `AUTRES_MOTS` (recherche).
- Planning : les règles sont dans `src/donnees/agenda.ts`, les mêmes pour « Ma salle » (`semaine.ts`) et « Mon sport » (`sport.ts`) ; la bande, le mois et « Déplacer » sont dans `src/ecrans/Semaine.tsx`. Ce qui est prévu se lit toujours par `prevusSemaine` ou `prevusJour` (`semaineSport` ou `journeeSport` pour le sport), qui réunissent `plan`, `dates` et `exceptions`. Une date est un texte AAAA-MM-JJ, jamais une heure.
- Accueil : le cadre du calendrier (`.plan`) a une hauteur fixe, pour que rien ne bouge d'un jour à l'autre. « Programme » (`Programmes` dans `Programme.tsx`) est une seule page : un programme ouvert, les autres sur une ligne.
- « Par muscle » (`src/ecrans/ParMuscle.tsx`, `src/toucher-muscle.ts`) : le corps et le contour des muscles se refont avec `python3 outils/dessins/muscles.py`. Une nouvelle famille ou partie s'ajoute dans `REGIONS`.
- Avis sur l'app : `src/compte/avis.ts` (ce qui part, partagé avec le serveur), `src/compte/mes-avis.ts` (file d'attente du téléphone), `src/ecrans/Retours.tsx` ; côté serveur `serveur/src/avis.ts`. Seul l'administrateur les lit. À ne pas confondre avec l'avis sur une série (`src/ecrans/Avis.tsx`).
- Gênes et douleurs (`src/donnees/genes.ts`) : données de santé, jamais dans `LISTES` ni sur le serveur. Un nouvel exercice du catalogue s'ajoute aussi aux zones qu'il sollicite. L'image du corps et la place des zones (`src/corps.ts`) se refont avec `python3 outils/dessins/corps.py`.
- « Soutenir l'app » : la seule fenêtre à part, une case de manga voulue par le propriétaire. Le dessin (`src/dessin-merci.ts`) se refait avec `python3 outils/dessins/merci.py`, le mouvement est dans `style.css`. Les mains restent des poings fermés : aucun doigt levé.
- Essai local : dans `serveur/`, `npx wrangler d1 migrations apply fit-app-v2 --local`, puis `npx wrangler dev --var ORIGINES:http://localhost:5173 --var CODE_ADMIN:` suivi de 16 signes ; et `VITE_SERVEUR=http://localhost:8787 npm run dev`.

## Interface
- Français, kg, une main, gros boutons, peu de saisie, dernières valeurs préremplies, mode sombre.
- Couleurs : bleu nuit `#11283E` et `#0B1F33`, turquoise `#3FD6CD`, jaune plein `#FFD21F`. Police Inter partout (Instrument Sans seulement sur l'enseigne).
- Comme une app, pas comme une page : la barre du haut ne bouge jamais (retour à gauche, titre au milieu, une action à droite), l'action principale est un bouton jaune fixe en bas, seule la liste défile. Composants dans `src/ecrans/Cadre.tsx` (`Ecran`, `Feuille`, `Segments`, `Compteur`, `Ligne`).
- Un réglage s'ouvre dans un panneau qui monte du bas : fermé par « OK », en le tirant, en touchant à côté ou avec le retour du téléphone. « OK » si c'est déjà enregistré, une croix si rien n'est fait tant qu'on n'a pas touché le bouton jaune.
- Contraste : 4,5 au moins pour un texte, 3 pour un contour (`src/contraste.test.ts`). Sur turquoise ou jaune, le texte est bleu nuit, jamais jaune ni gris.
- Le bouton jaune ne doit pas laisser croire qu'il valide autre chose que ce qu'il fait. Pas de bouton jaune pendant le repos.
- Une fonction = un seul bouton. Un seul bouton jaune plein par écran. Tout ce qui se touche a un contour. Turquoise = choisi.
- Peu de texte. On n'écrit pas « enregistré » : la coche verte le dit (`Fait` dans `Cadre.tsx`, `signaler` dans `src/coche.ts`). Un petit rond vert apparaît doucement à droite du titre, sans clignoter, reste 4 secondes et s'estompe, à chaque info modifiée ou ajoutée. Chaque nouveau geste la fait réapparaître depuis le début. `App` la demande après l'écriture ; pas de coche si un message « Annuler » s'affiche déjà. Un message ne sert qu'à annuler (enlever, supprimer, remplacer, sauter).
- Pendant la séance, « Pause » est écrit : clair sur fond sombre, sombre sur fond clair.
- La page ne défile jamais (vérifié en 385 × 752) : `<Ecran fixe>` et, sur le cadre d'une longue liste, `defile(n)`. La barre de défilement est dans le cadre. Une longue liste secondaire s'ouvre dans un panneau. Un graphique (`a-courbe`, `useHauteur`) prend la place qui reste. Sur un très petit téléphone, la page peut défiler si le cadre devient trop bas.
- Le bandeau « Séance en cours » : seulement dans Ma salle et Programme. Ailleurs, un point jaune sur l'onglet Programme.
- Mise en page : bords à 16 px, 12 à 14 px entre les blocs, cartes arrondies à 16 px, zones à toucher de 44 px au moins. Vérifier en 385 × 752 et 320 × 568, avec de vrais touchers.
- Enseigne de la salle : drapeau à damier, « Outils numériques » en grand, « www.chelmu.ch ». Aucun nom de personne, aucun logo de marque.
- Un texte affiché pendant un mouvement reste fixe : pas de consigne qui change à chaque phase.

## Contenu sportif
- Les calculs affichent leur formule. Les charges proposées restent modifiables. Pas de conseil médical.
