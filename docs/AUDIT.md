# Fit App — corrections de l’audit 2.73.0

Référence initiale du 1er janvier 2027, commit `a327a81`. Les numéros renvoient au rapport d’audit. Ce document suit les corrections, y compris lorsqu’une autre demande interrompt une étape.

## Reprise

**Étapes 01 à 12 regroupées dans la version 2.74.0.** L’essai sur la branche `essai` a abouti sur le commit `1073e62`. Le propriétaire a autorisé la mise en production le 1er janvier 2027. L’intégration se fait en une fois depuis le travail cumulé des demandes nº 77 à 88. Lire les résultats des deux workflows de `main` pour confirmer la publication. Les contrôles complémentaires sur appareils physiques restent dans [le contre-audit](VALIDATION.md).

## Plan de travail

Chaque identifiant apparaît une seule fois dans le tableau. Pour une étape partielle, préciser dans le journal les identifiants réellement testés et ceux qui restent ouverts. Distinguer « à faire », « en cours », « en revue », « fusionné » et « vérifié après publication ».

| Phase | Étape | Périmètre | Points du rapport | État |
| --- | --- | --- | --- | --- |
| 1 · Protéger | 01 | Rattachement avant partage | SEC-01 | Inclus dans 2.74.0 |
| 1 · Protéger | 02 | Écritures simultanées en séance | DATA-01 | Inclus dans 2.74.0 |
| 1 · Protéger | 03 | Confidentialité sur plusieurs appareils | SEC-02, SEC-08 | Inclus dans 2.74.0 |
| 1 · Protéger | 04 | Reprise et validation des séries | SPORT-01, ARCH-02, UX-01 | Inclus dans 2.74.0 |
| 2 · Récupérer | 05 | Import, export, sauvegardes et récupération locale | DATA-02, DATA-03, DATA-04, DATA-05, DATA-07, UX-04, PERF-05 | Inclus dans 2.74.0 |
| 2 · Récupérer | 06 | Synchronisation des réglages et des archives | SYNC-01, DATA-06, ARCH-01 | Inclus dans 2.74.0 |
| 2 · Récupérer | 07 | Comptes, isolation, suppression et information | SEC-03, SEC-04, CONF-01, ARCH-05, UX-05 | Inclus dans 2.74.0 |
| 3 · Sport | 08 | Hyrox, agenda, progression, séries et coach | SPORT-02, SPORT-03, SPORT-04, SPORT-05, SPORT-06, SPORT-07, IA-01, PERF-07 | Inclus dans 2.74.0 |
| 4 · Fluidité | 09 | Ouverture, mise à jour et mode hors ligne | SYNC-02, SYNC-03, PERF-01, PERF-02, PERF-06, ARCH-04 | Inclus dans 2.74.0 |
| 4 · Fluidité | 10 | Rendu, historique et ergonomie | PERF-03, PERF-04, UX-02, UX-03, ARCH-03 | Inclus dans 2.74.0 |
| 5 · Diffusion | 11 | Serveur, capacité, protections et retour arrière | SEC-05, SEC-06, SEC-07, INF-01, INF-02, INF-03, INF-04, DEP-01, DEP-02 | Inclus dans 2.74.0 |
| 5 · Diffusion | 12 | Contre-audit, essais mobiles et validation | QA-01 | Inclus dans 2.74.0 · partiel |

Les tests de non-régression accompagnent chaque étape. L’étape 12 les complète par des essais transversaux. Le découpage peut évoluer si une étape nécessite plusieurs petites demandes de fusion. Garder les mêmes identifiants, même en cas de changement d’ordre.

## Journal des validations

### 01 · SEC-01 — Rattachement avant partage

- Le propriétaire est associé en mémoire à la vue lue avec les séances dans la même transaction IndexedDB. Il ne fait pas partie des sauvegardes. Les modifications d’écran conservent cette association.
- Avant de partager, vérifier que la vue et la base appartiennent au compte attendu. Contrôler aussi l’identité après renouvellement de la connexion. Une ancienne vue ne peut pas être réattribuée au nouveau compte. Le masquage explicite reste possible.
- Les trois premiers scénarios échouaient avant correction. Cinq contrôles couvrent « Réunir », « Ranger à part », le passage entre comptes, la minuterie et le renouvellement. Voir `src/synchro/moteur.test.ts` et `src/compte/client.test.ts` (recherche `SEC-01`).
- Validation locale en copie isolée avec adaptateur SQLite temporaire à la place du démarrage Wrangler. 738 tests sur 738 et compilation de production réussis. [Vérification GitHub Actions réussie](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53058221193). Aucun serveur publié ni format de données modifié.
- Essai manuel sur profils fictifs après validation technique. Attendre le choix sur un appareil contenant un autre historique, revenir dans l’app puis ouvrir Ma ville. Avant décision, aucune séance locale ne doit alimenter la vitrine. Après décision, seul le profil retenu doit être affiché aux amis.

### 02 · DATA-01 — Séance ouverte dans plusieurs fenêtres

- Reproduction dans Chrome avec une séance fictive. A valide deux séries de 12 puis 10 répétitions. B, restée à la première série, valide à son tour. Avant correction, il ne reste qu’une série de 12 après rechargement.
- Dans `src/donnees/base.ts`, comparer la séance affichée et son propriétaire à ceux de la base dans la transaction d’écriture. En cas de différence, refuser tout le geste, y compris la clôture, les trophées et les marques de synchronisation. Aucun nouveau format ni migration.
- Dans `src/App.tsx`, arrêter l’écran dépassé, expliquer le geste refusé et proposer une relecture locale. Fermer aussi une confirmation de suppression si la synchronisation change la séance affichée. Mettre en pause uniquement quand on quitte la séance. Dans `src/synchro/moteur.ts`, actualiser le propriétaire après suppression du compte pour permettre de continuer sans compte.
- Dix tests ajoutés dans `src/donnees/donnees.test.ts` et `src/synchro/moteur.test.ts` (recherche `DATA-01`). En copie isolée avec SQLite temporaire, 748 tests sur 748 et compilation de production réussis. Vérifier également la demande de fusion sur GitHub Actions avec Wrangler.
- Chrome sur ordinateur, écran tactile simulé. Hors ligne, A garde les deux séries après rechargement et B peut actualiser sans interrompre A. Avec trois fenêtres, une clôture et une suppression dépassées sont refusées, puis A termine et les deux séries sont dans l’historique. La relecture pendant une confirmation a été déclenchée dans une copie instrumentée, sans serveur distant.
- Limites. La protection s’applique aux fenêtres corrigées qui partagent la même base locale. Elle ne fusionne pas les gestes concurrents. Le geste refusé doit être vérifié puis refait si nécessaire. Rejouer sur appareils physiques et après mise à jour avec une ancienne fenêtre encore ouverte.

### 03 · SEC-02, SEC-08 — Confidentialité sur plusieurs appareils

- Avant correction, après « Me cacher » sur A, B pouvait republier en revenant en ligne. Les trophées transmettaient encore des dates avec « Quand » désactivé.
- La migration 0007_partage.sql (renforcée à l’étape 11 pour les copies partagées) attribue une révision au choix. L’ancien consentement est incertain, donc les comptes existants passent en mode masqué, sans suppression de séances ni d’amitiés. Les nouvelles inscriptions suivent leur accord de partage. Prévoir le Worker avant le client lors d’une publication ultérieure.
- Dans serveur/src/cercle.ts, revérification de la révision dans l’écriture SQL. Dans src/amis, un masquage hors ligne reste en attente jusqu’à confirmation. Désactiver les jours retire aussi les trophées datés, côté téléphone et serveur.
- Essais fictifs avec deux appareils, un ami, une écriture périmée et un masquage hors ligne. Voir serveur/cercle.test.ts et src/synchro/moteur.test.ts. Les 752 tests passent avec SQLite en mémoire, ainsi que la compilation de production.
- Limites. Un appareil hors connexion peut encore avoir une copie de ce qu’il avait déjà lu. La migration réelle reste à valider.

### 04 · SPORT-01, ARCH-02, UX-01 — Reprise et validation des séries

- SPORT-01 et ARCH-02. La règle de reprise passe avant l’échéance dans src/donnees/chrono-seance.ts. Une préparation interrompue redémarre et une série entamée se met en pause. Le cardio continu conserve son comportement.
- UX-01. Dans Programme et Seance, choix local « Bouton seul » ou « Tout l’écran ». Le contrôle des gestes rapprochés fonctionne aussi sans repos. Aucun changement du format de sauvegarde.
- 14 tests ajoutés. Les 766 tests locaux avec SQLite en mémoire et la compilation de production passent. Dans Chrome tactile simulé, toucher le nom d’exercice n’a rien enregistré par défaut, le bouton a enregistré une série. Le dessin a validé une série avec le raccourci activé. Après 91 secondes simulées et rechargement, la séance guidée est restée en pause sans série en plus.
- Limites. Revérifier le verrouillage de l’écran et les alertes sonores sur appareils physiques.

### 05 · DATA-02, DATA-03, DATA-04, DATA-05, DATA-07, UX-04, PERF-05 — Import, export, sauvegardes et récupération locale

- DATA-02 et DATA-07. Comparer les versions, refuser les identifiants dupliqués et recontrôler l’état en transaction avant la restauration. Une copie locale précède le remplacement. En Chrome, export à 20 kg, correction à 45 kg, réimport de l’ancien fichier puis réouverture à 45 kg.
- DATA-03. Une séance illisible ouvre la récupération en lecture seule. Essai Chrome avec une séance lisible et une illisible. L’utilisateur peut isoler les fiches illisibles et exporter les originaux. Voir src/donnees/recuperation.ts et src/ecrans/Recuperation.tsx.
- DATA-04 et PERF-05. Préparation différée dans un Worker, JSON compact, gzip dès 20 Mo, limite de 64 Mo sur disque et après décompression. Relecture intégrale sur données fictives à 675, 6 818, 13 644 et 20 470 séances, avec Node et IndexedDB simulé.
- DATA-05 et UX-04. L’écran Sauvegarde distingue JSON restaurable, tableau consultable et données qui restent sur le téléphone. 774 tests réussis avec SQLite temporaire et compilation de production validée.
- Limites. La séance en cours reste locale. Tester la mémoire, le partage de fichiers et la compression sur de vrais téléphones. La copie de retour locale ne couvre pas la perte du téléphone.

### 06 · SYNC-01, DATA-06, ARCH-01 — Synchronisation des réglages et des archives

- SYNC-01. À l’origine, le planning sportif était recopié avant la comparaison. Une marque absente déclenche un rattrapage qui respecte une version distante, même supprimée. En cas de désaccord, le planning local est copié à part avant de céder la place.
- ARCH-01. La portée de chaque champ est déclarée dans src/synchro/fiches.ts. La comparaison utilisée par les tests inclut désormais le sport et les exceptions des programmes. Les 27 formats sont couverts.
- DATA-06. Dans serveur/src/fiches.ts et src/compte/client.ts, pagination stable par date et identifiant. L’écran de récupération poursuit la liste, l’export charge toutes les pages. Vérifié à 101 et 1 000 versions, sans doublon ni omission.
- Les 782 tests en copie avec SQLite temporaire et la compilation de production passent.
- Limites. Les tests multi-appareils utilisent des bases locales distinctes et un serveur simulé. Rejouer la synchronisation sur deux téléphones avant diffusion.

### 07 · SEC-03, SEC-04, CONF-01, ARCH-05, UX-05 — Comptes, isolation, suppression et information

- SEC-03. Après expiration, une déconnexion ne vaut plus suppression. Le Worker vérifie l’identifiant avant tout effacement et renvoie l’identifiant supprimé. Le client vérifie la réponse avant de détacher les données locales. Lors de la future diffusion, déployer le Worker compatible avant l’interface.
- SEC-04. Contrôle en transaction pour les tiroirs, les copies de retour et les séances écartées. Un effacement local conserve les archives des autres comptes. Après suppression confirmée, les copies de la personne sont récupérables sans compte. La déconnexion seule conserve le profil actif sur l’appareil.
- UX-05 et ARCH-05. Trois parcours d’entrée distincts, écrans d’administration et d’archives séparés pour vérifier les accès avant ouverture. Le démarrage (ARCH-04) est regroupé avec l’étape 09.
- CONF-01. Notice révisée, version de l’accord 4. Voir docs/CONFIDENTIALITE.md. Les tests avec des identités fictives couvrent l’expiration, les changements de compte, les erreurs et la récupération. 790 tests réussis en copie SQLite, compilation validée.
- Limites. Le téléphone déverrouillé donne accès au profil actif. Valider l’identité et le contact du responsable, les contrats, les transferts, la conservation effective et la qualification des données avant ouverture au public.

### 08 · SPORT-02, SPORT-03, SPORT-04, SPORT-05, SPORT-06, SPORT-07, IA-01, PERF-07 — Hyrox, agenda, progression, séries et coach

- SPORT-02 et SPORT-03. Contrôle des paliers Hyrox et avertissement sur les mouvements exclus avant une course. Une ancienne ligne ambiguë reste inchangée. Aucun identifiant d’exercice modifié.
- SPORT-04 à SPORT-06. Préserver les récurrences déplacées, appliquer la durée cardio au bon seuil et garder les gains antérieurs en cas de séance refusée.
- SPORT-07. Un arrêt impair demande confirmation des paires de répétitions. IA-01. Refus au-delà du double de la durée cible, confirmation sous la moitié ou au-delà des quatre tiers. Ces seuils sont des choix de prudence à valider à l’usage.
- PERF-07. Horloges Hyrox séparées du reste de l’écran et référence mémorisée. Vingt tests de régression ajoutés, 810 tests locaux réussis avec SQLite temporaire et compilation validée.
- Limites. Pas de mesure de rendu Hyrox sur appareil physique. Les réglages et l’historique existants ne sont pas recalculés à l’ouverture.

### 09 · SYNC-02, SYNC-03, PERF-01, PERF-02, PERF-06, ARCH-04 — Ouverture, mise à jour et mode hors ligne

- SYNC-02 et PERF-02. Installation du cœur sans attendre la 3D. Vérifier chaque lot et proposer un nouvel essai. Les détails du zoom et les coiffures restent à la demande.
- SYNC-03. Vérifier la file locale avant activation et avant rechargement. Le service worker interroge les autres fenêtres. Une fenêtre qui ne répond pas reporte la mise à jour.
- PERF-01 et PERF-06. Durées prévues du drapeau de 1 700 ms puis 450 ms, reprise prioritaire. Les écrans secondaires et les outils IA sont chargés progressivement, leur code est précaché. Fichier JS initial mesuré dans cette compilation à 539,57 ko, 180,38 ko gzip. L’avertissement de taille Vite subsiste.
- ARCH-04. Démarrage extrait dans src/demarrage.ts. Une lecture impossible ou annulée ne déclenche pas les services de compte. Le partage conserve ses contrôles d’identité.
- 819 tests en copie SQLite et compilation réussis. Dans Chrome mobile simulé, suppression locale de three.min.js puis retour hors ligne. État affiché correct pour les trois lots. Le programme, la sauvegarde JSON, les progrès et la page du compte restent accessibles.
- Limites. Une ancienne version déjà ouverte peut afficher seulement une attente. Mesurer les temps réels sur téléphones physiques et vérifier les mises à jour entre versions installées.

### 10 · PERF-03, PERF-04, UX-02, UX-03, ARCH-03 — Rendu, historique et ergonomie

- PERF-03. Résolution adaptative, mode léger, arrêt du rendu en arrière-plan et dessin de secours si le contexte graphique manque ou devient trop lent. Chrome tactile simulé à 320 × 568, processeur ralenti quatre fois. Le chronomètre reste utilisable avec un rendu logiciel, sans WebGL ou avec les scripts 3D suspendus. Le départ avec charge attend la confirmation.
- PERF-04. Index en mémoire par historique, date et exercice. Sur 1 500 séances et 36 000 séries fictives, médianes Node de sept passages après deux échauffements. Points de 24,1 à 17,7 ms, trophées après les points de 9,2 à 3,1 ms, calendrier sport de 19,6 à 0,2 ms avec index réutilisé. Six objectifs de 1,16 à 1,25 ms. À 6 500 séances, les points prennent encore 68 ms à froid. Ces mesures portent sur les calculs seuls.
- UX-02 et UX-03. À 320 px, les jours passent de 35 à 44 px dans la salle et de 39 à 44,8 px dans le programme. Le bouton « Moi » atteint 44 × 44 px. La consigne courte et le lien de détail tiennent dans la hauteur visible. Contrôles supplémentaires à 341, 351, 381 et 391 px.
- ARCH-03. Feuilles de styles par écran, ordre des règles et contrôles des couleurs conservés. La sauvegarde lourde est couverte à l’étape 05. 834 tests réussis dans 55 fichiers en environnement local avec SQLite de substitution. TypeScript et compilation réussis.
- Limites. Essais sur ordinateur et navigateur simulé. Vérifier la fluidité du rendu matériel, la carte dense, la chauffe et la batterie sur les deux plateformes pendant une vraie séance longue.

### 11 · SEC-05, SEC-06, SEC-07, INF-01, INF-02, INF-03, INF-04, DEP-01, DEP-02 — Serveur, capacité, protections et retour arrière

- SEC-05 et DEP-01. Vérification de la réponse Cloudflare, de l’identité de la base, de la juridiction UE et du point de récupération, puis des colonnes et de la disponibilité. 0007, encore inédite, efface uniquement les copies de vitrine destinées aux amis et refuse désormais toute écriture sans révision, y compris avec l’ancien Worker. Le passage 0006 à 0008 conserve la fiche fictive. Test de restauration d’un instantané SQLite et de rejeu de 0008.
- SEC-06 et DEP-02. Conservation temporaire de l’origine GitHub Pages pour les anciennes installations. Compteurs quotidiens des requêtes correspondantes et des erreurs 5xx des fiches et versions, sans données individuelles. Purge prévue après 30 jours. Les compteurs ne permettent ni de dénombrer les installations ni de détecter une panne complète de D1.
- SEC-07. Politique de contenu dans le HTML compilé et référent désactivé. Connexions limitées au site et au serveur configuré. Contrôle hors réseau des en-têtes fournis. Versions standard et essai compilées et vérifiées séparément.
- INF-01 à INF-04. Index des invitations, avis, versions et dates de purge. Tests SQLite en mémoire à 400, 1 000 et 10 000 comptes. Les lectures ciblées sont plus rapides. À 10 000 comptes, la base fictive passe de 28,17 à 34,93 Mo. Vérification de la dernière place et de la conservation de l’invitation suivante. Deux passages de purge retirent 6 000 puis 202 lignes expirées sans toucher à la ligne valide.
- 841 tests réussis dans 57 fichiers en local avec SQLite de substitution. TypeScript et compilation réussis. Détail des mesures, hypothèses, étapes de reprise et contrôles futurs dans [le guide](EXPLOITATION.md).
- Limites. Les en-têtes hébergés, le retrait de l’ancienne origine, la juridiction réelle, les temps sous charge D1 et un retour arrière distant demandent une validation indépendante. Aucun déploiement, aucun changement de plafond.

### 12 · QA-01 — Contre-audit, essais mobiles et validation

- QA-01. Les comparaisons de migration et de synchronisation couvrent les 27 formats, avec les activités sportives. Le parcours Chrome de vérification utilise le code compilé, deux onglets, deux profils isolés et des sauvegardes fictives. Il contrôle directement IndexedDB, les erreurs JavaScript et la politique de contenu.
- Écriture de 12 répétitions, quota refusé simulé sur la deuxième série, nouvel essai à 10 répétitions et écriture concurrente périmée écartée. Rechargement hors ligne depuis le service worker, fin de séance, export puis restauration conforme dans le second profil. Essai complémentaire local d’interruption d’un onglet après la première série confirmée et reprise hors ligne avec le même identifiant et le même contenu.
- Les 51 identifiants du rapport apparaissent chacun une fois dans le tableau. 841 tests dans 57 fichiers, compilation TypeScript et Vite réussies en copie locale. Les vérifications GitHub des étapes 01 à 11 ont réussi avec publication ignorée. Le [contre-audit](VALIDATION.md) précise les résultats et les points restant à valider.
- Limites. Aucun téléphone physique, aucune PWA installée sur appareil réel, aucun accès à la base distante ni essai de déploiement. Valider aussi le masquage initial, les informations de confidentialité et la reprise après incident. Toutes les demandes restent en revue.

## À chaque reprise

1. Relire ce fichier et le début de `docs/SUIVI.md`. Vérifier l’état réel du dépôt, les demandes de fusion et les tests.
2. Si une parenthèse reste ouverte, noter séparément son objectif et son état, sans changer l’étape de reprise.
3. Pour chaque point, consigner la preuve avant correction, les fichiers, le test ajouté, les résultats et les limites. Ne jamais y inscrire de données personnelles ni de secrets.
4. Actualiser la section Reprise et le tableau. Vérifier l’accord du propriétaire avant toute fusion.
