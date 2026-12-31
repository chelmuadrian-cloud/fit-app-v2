# Fit App — corrections de l’audit 2.73.0

Référence initiale du 1er janvier 2027, commit `a327a81`. Les numéros renvoient au rapport d’audit. Ce document suit les corrections, y compris lorsqu’une autre demande interrompt une étape.

## Reprise

**Étape 01 en revue** sur `audit/01-proprietaire-vitrine`. Vérifier le dernier résultat de la demande de fusion et la branche de départ avant de reprendre. Aucune fusion automatique. **Prochaine étape prévue, 02 — DATA-01.** Commencer par reproduire le conflit entre deux fenêtres sur une même séance fictive, puis vérifier la conservation des deux séries après rechargement.

## Plan de travail

Chaque identifiant apparaît une seule fois dans le tableau. Pour une étape partielle, préciser dans le journal les identifiants réellement testés et ceux qui restent ouverts. Distinguer « à faire », « en cours », « en revue », « fusionné » et « vérifié après publication ».

| Phase | Étape | Périmètre | Points du rapport | État |
| --- | --- | --- | --- | --- |
| 1 · Protéger | 01 | Rattachement avant partage | SEC-01 | En revue |
| 1 · Protéger | 02 | Écritures simultanées en séance | DATA-01 | À faire |
| 1 · Protéger | 03 | Confidentialité sur plusieurs appareils | SEC-02, SEC-08 | À faire |
| 1 · Protéger | 04 | Reprise et validation des séries | SPORT-01, ARCH-02, UX-01 | À faire |
| 2 · Récupérer | 05 | Import, export, sauvegardes et récupération locale | DATA-02, DATA-03, DATA-04, DATA-05, DATA-07, UX-04 | À faire |
| 2 · Récupérer | 06 | Synchronisation des réglages et des archives | SYNC-01, DATA-06, ARCH-01 | À faire |
| 2 · Récupérer | 07 | Comptes, isolation, suppression et information | SEC-03, SEC-04, CONF-01, ARCH-04, ARCH-05, UX-05 | À faire |
| 3 · Sport | 08 | Hyrox, agenda, progression, séries et coach | SPORT-02, SPORT-03, SPORT-04, SPORT-05, SPORT-06, SPORT-07, IA-01 | À faire |
| 4 · Fluidité | 09 | Ouverture, mise à jour et mode hors ligne | SYNC-02, SYNC-03, PERF-01, PERF-02, PERF-06 | À faire |
| 4 · Fluidité | 10 | Rendu, historique, export et ergonomie | PERF-03, PERF-04, PERF-05, PERF-07, UX-02, UX-03, ARCH-03 | À faire |
| 5 · Diffusion | 11 | Serveur, capacité, protections et retour arrière | SEC-05, SEC-06, SEC-07, INF-01, INF-02, INF-03, INF-04, DEP-01, DEP-02 | À faire |
| 5 · Diffusion | 12 | Contre-audit, essais mobiles et validation | QA-01 | À faire |

Les tests de non-régression accompagnent chaque étape. L’étape 12 les complète par des essais transversaux. Le découpage peut évoluer si une étape nécessite plusieurs petites demandes de fusion. Garder les mêmes identifiants, même en cas de changement d’ordre.

## Journal des validations

### 01 · SEC-01 — Rattachement avant partage

- Le propriétaire est associé en mémoire à la vue lue avec les séances dans la même transaction IndexedDB. Il ne fait pas partie des sauvegardes. Les modifications d’écran conservent cette association.
- Avant de partager, vérifier que la vue et la base appartiennent au compte attendu. Contrôler aussi l’identité après renouvellement de la connexion. Une ancienne vue ne peut pas être réattribuée au nouveau compte. Le masquage explicite reste possible.
- Les trois premiers scénarios échouaient avant correction. Cinq contrôles couvrent « Réunir », « Ranger à part », le passage entre comptes, la minuterie et le renouvellement. Voir `src/synchro/moteur.test.ts` et `src/compte/client.test.ts` (recherche `SEC-01`).
- Validation locale en copie isolée avec adaptateur SQLite temporaire à la place du démarrage Wrangler. 738 tests sur 738 et compilation de production réussis. Vérifier séparément le résultat GitHub Actions avec Wrangler. Aucun serveur publié ni format de données modifié.
- Essai manuel sur profils fictifs après validation technique. Attendre le choix sur un appareil contenant un autre historique, revenir dans l’app puis ouvrir Ma ville. Avant décision, aucune séance locale ne doit alimenter la vitrine. Après décision, seul le profil retenu doit être affiché aux amis.

## À chaque reprise

1. Relire ce fichier et le début de `docs/SUIVI.md`. Vérifier l’état réel du dépôt, les demandes de fusion et les tests.
2. Si une parenthèse reste ouverte, noter séparément son objectif et son état, sans changer l’étape de reprise.
3. Pour chaque point, consigner la preuve avant correction, les fichiers, le test ajouté, les résultats et les limites. Ne jamais y inscrire de données personnelles ni de secrets.
4. Actualiser la section Reprise et le tableau. Vérifier l’accord du propriétaire avant toute fusion.
