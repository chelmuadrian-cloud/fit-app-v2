# Contre-audit de Fit App

**Décision au 1er janvier 2027** — Revue des corrections possible. Diffusion en attente de validation. Les 51 points sont répartis sur 12 étapes dans le [registre de suivi](AUDIT.md). Les trois points critiques ont des corrections et des tests. Les contrôles sur appareils et services réels restent ouverts. L’application en ligne n’a pas été mise à jour par ces travaux.

## Références de revue

Les demandes sont empilées. Chacune vise la branche précédente, sauf la première. Les liens renvoient aux exécutions GitHub du code proposé au moment du contrôle. La tâche de publication a été ignorée dans ces exécutions. Vérifier les bases et relancer les tests après tout changement avant intégration.

| Étape | Objet | Demande | Vérification |
| --- | --- | --- | --- |
| 01 | Rattachement avant partage | [nº 77](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/77) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53058221193) |
| 02 | Écritures simultanées en séance | [nº 78](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/78) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53059713978) |
| 03 | Confidentialité sur plusieurs appareils | [nº 79](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/79) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53061562830) |
| 04 | Reprise et validation des séries | [nº 80](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/80) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53061745435) |
| 05 | Import, export, sauvegardes et récupération locale | [nº 81](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/81) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53061947734) |
| 06 | Synchronisation des réglages et des archives | [nº 82](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/82) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53062046703) |
| 07 | Comptes, isolation, suppression et information | [nº 83](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/83) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53063206492) |
| 08 | Hyrox, agenda, progression, séries et coach | [nº 84](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/84) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53063321253) |
| 09 | Ouverture, mise à jour et mode hors ligne | [nº 85](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/85) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53063455258) |
| 10 | Rendu, historique, export et ergonomie | [nº 86](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/86) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53064132058) |
| 11 | Serveur, capacité, protections et retour arrière | [nº 87](https://github.com/chelmuadrian-cloud/fit-app-v2/pull/87) | [Réussi](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53064600179) |
| 12 | Contre-audit et navigateur | [Branche de validation](https://github.com/chelmuadrian-cloud/fit-app-v2/tree/audit/12-validation) | Consulter les contrôles de la dernière demande |

## Ce qui a été rejoué

| Situation | Résultat et portée |
| --- | --- |
| Identité avant partage, SEC-01 | Sur deux comptes fictifs, refus du partage de la vue précédente, y compris après renouvellement. Contrôles dans `src/compte/client.test.ts` et `src/synchro/moteur.test.ts`. |
| Écritures concurrentes, DATA-01 | Dans Chrome, deux fenêtres hors ligne. La première conserve 12 puis 10 répétitions. La seconde reçoit une demande d’actualisation et ne remplace pas les séries. Relecture après rechargement puis à la fin de la séance. |
| Masquage à distance, SEC-02 | Deux bases clientes simulées, un ami, choix concurrents, ancienne écriture et reconnexion. Le serveur refuse les révisions périmées. Le test de migration vérifie que la fiche d’entraînement reste identique. |
| Échec d’écriture et reprise | Une erreur de quota injectée sur l’écriture de la deuxième série rend l’échec visible. L’état persistant est inchangé. Le nouvel essai enregistre exactement la série attendue. La réduction du quota Chrome seule n’avait pas suffi à provoquer cette erreur. |
| Interruption | Essai complémentaire local dans Chrome avec interruption du processus de rendu après écriture confirmée. À la réouverture hors ligne, l’identifiant et la série de 12 répétitions sont identiques. Une écriture en vol et une extinction physique demandent un essai séparé. |
| Fichiers et historique | Le passage par IndexedDB et la comparaison de synchronisation couvrent les 27 formats, sport compris. Chrome exporte hors ligne et restaure une ancienne séance et la nouvelle dans un second profil vierge. Une version locale à 45 kg est conservée face à l’ancien export à 20 kg. Une fiche illisible ouvre la récupération en lecture seule. |
| Hors ligne et 3D | Version compilée, service worker actif et réseau coupé. Un fichier 3D retiré rend le lot incomplet. L’entraînement, la sauvegarde et les progrès restent accessibles. Rendu logiciel et absence de WebGL simulés. |
| Serveur | SQLite en mémoire sur 400, 1 000 et 10 000 comptes synthétiques. Comparaison des plans et résultats, dernier compte autorisé, purges fractionnées, retour à un instantané et rejeu. [Hypothèses et limites](EXPLOITATION.md). |

## Rejouer sans compte réel

- Dans une copie isolée, utiliser `npm ci`, `npm test` puis `npm run build`. Les tests GitHub utilisent le simulateur local de Wrangler. Pour la copie locale de contrôle, SQLite en mémoire a remplacé ce simulateur indisponible. Les deux méthodes ne reproduisent pas l’hébergement D1 distant.
- Après compilation, exécuter `node outils/qa/parcours.cjs` avec Chrome et `playwright-core` 1.62.1 disponibles comme dans le workflow. Deux profils temporaires, interface tactile simulée, données des fichiers de test, aucune API distante. Le parcours traite les erreurs JavaScript et les violations de la politique de contenu comme des échecs.
- Pour le serveur, exécuter `node outils/qa/capacite.mjs` avec Node 24.22 ou plus récent. L’outil de contrôle des en-têtes accepte un relevé local filtré. Aucun de ces scripts ne lance la publication.
- Le fichier JavaScript principal de la dernière compilation locale mesure 541,51 ko, dont 181,27 ko après gzip. CSS principal de 97,01 ko, dont 20,56 ko après gzip. Le seuil d’avertissement de Vite est toujours dépassé. Ces tailles ne mesurent ni un temps de démarrage ni les performances matérielles.

## Validation encore ouverte

Pour chaque essai, consigner la version, l’appareil, la date, le résultat et le point d’audit concerné. N’utiliser que des profils fictifs. Maintenir le blocage en cas de perte de séance, d’affichage indu ou d’échec de récupération.

- [ ] Sur iPhone, Safari puis app installée, et sur Android, Chrome puis app installée, refaire une séance complète avec gestes rapprochés, clavier, son, verrouillage, passage en arrière-plan et retour après fermeture. Comparer les séries à chaque reprise.
- [ ] Sur deux appareils, préparer deux comptes et un ami, perdre le réseau plusieurs jours, modifier les données et le partage, reconnecter dans les deux ordres. Vérifier les conflits, les archives, les suppressions et les données affichées sur chaque appareil.
- [ ] Valider le passage d’une ancienne installation à la version cumulée pendant une séance puis après la fin. Simuler la saturation réelle d’un appareil d’essai et une coupure pendant une écriture. Contrôler l’isolation de fit-app.
- [ ] Mesurer sur appareil modeste les démarrages à froid et à chaud, le défilement, la carte dense, les animations et les temps de réaction avec historique volumineux. Suivre mémoire, chauffe et batterie pendant une heure. Vérifier VoiceOver, TalkBack, zoom, contrastes et cibles tactiles.
- [ ] Sur environnement serveur indépendant, valider le [plan de récupération](EXPLOITATION.md), la région, les en-têtes HTTP, la disponibilité et la charge concurrente. Valider les conditions de retrait de l’origine historique. Garder le plafond actuel entre-temps.
- [ ] Faire confirmer les [informations de confidentialité](CONFIDENTIALITE.md), l’annonce du masquage des anciennes vitrines, les seuils de durée des programmes IA et le mode de validation des séries.
- [ ] Obtenir l’accord explicite du propriétaire avant toute fusion ou publication. Les workflows actuels peuvent publier dès que `main` ou `essai` change.
