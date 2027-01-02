# Suivi de Fit App

## Où on en est

**2.76.0 · mise en production autorisée le 2 janvier 2027** — Demande du propriétaire, après le retour d'une personne qui change de poids à chaque série. Règles validées, puis essai le même jour.

- **Réglage « Programme » (d'office) ou « Dernière séance »**, au départ d'une séance, sous Libre / Guidé. Gardé sur le téléphone avec les autres réglages de séance (`depart`), ni dans la sauvegarde ni sur le serveur. Le format 27 ne change pas.
- **« Dernière séance »** : chaque série reprend le poids et les répétitions de la même série, pour le même exercice à la même place. Une série de plus reprend la dernière faite. « prévu 12 » et « prévu 40 » rappellent le programme dès qu'on s'en écarte. Le programme ne change jamais.
- **Le programme gagne** si le poids de la fiche a été changé depuis la dernière séance, si l'exercice n'a jamais été fait, si la façon de compter a changé (un ou deux haltères, par côté) et pour une charge officielle Hyrox. Une course Hyrox ne sert pas de modèle.
- En Guidé, seuls les poids sont repris. L'échauffement et les baisses partent du poids proposé. Les durées et les distances suivent le programme.
- **« Programme », sans poids dans la fiche** : chaque série part de la sienne, au lieu du dernier poids partout. Commencer plus lourd décale les suivantes du même écart.
- Limite connue : la fiche garde la date d'un changement de poids, pas celle d'un changement de répétitions. Après un tel changement seul, les répétitions de la dernière fois restent proposées, avec « prévu » dessous.
- **Essai seulement** : un programme « 6 séances test » et six séances fictives sur cinq semaines arrivent une fois, dès qu'il y a un profil. « 6 séances test » dans Mon profil les enlève ou les remet. `outils/qa/parcours.cjs` vérifie que la vraie app ne les contient pas.
- Mise à jour simulée de la 2.75.3 à cette version, avec une séance ouverte et des données fictives : programme, historique et réglages identiques. « Programme » reste choisi d'office. Le choix « Dernière séance » est gardé, sans changer le programme.

**2.75.3 · mise en production autorisée le 2 janvier 2027** — Retour d'une personne qui utilise l'app. Le propriétaire a demandé la publication après l'essai de la 2.75.2 ; la 2.75.3 enlève seulement « série 1 » du repère d'un cardio. En mode Libre, les répétitions se règlent avant « Série finie », et deux repères s'affichent sous le poids.

- **Répétitions.** Le grand nombre a ses boutons − et +, alignés sur ceux du poids. Le toucher permet de l'écrire. « prévu 12 » apparaît seulement si le nombre change. La série suivante repart du programme. Aussi pour chaque baisse d'un drop set. Pas pour l'échauffement, qui ne se note pas. La correction pendant le repos et le bandeau du superset restent.
- **« Dernière fois, série 2 »** : la même série de la dernière séance, à la même place, dans l'ordre (demande du propriétaire après la 2.75.0, qui montrait la meilleure). Si la dernière séance en avait moins, sa dernière série, avec son numéro. Dans un superset, « tour 2 ». Elle remplace la liste de toutes les séries, qui disparaissait après la première série et manquait dans un superset. Le détail reste dans Progrès.
- **« Record »** : la meilleure série de toutes les séances, celle du jour comprise. Un et deux haltères, ou un et deux côtés, ne se comparent pas.
- **Historique** (demande du propriétaire) : les deux repères forment un bouton avec un petit « i ». Il ouvre un panneau, `#/seance/historique` : le record et sa date, puis les dix dernières séances de l'exercice. « OK », un toucher à côté, le retour du téléphone ou le glissement le ferme. On lit seulement ; on corrige dans Progrès. Un chrono continue derrière.
- **Meilleure série** (`meilleureSerie`) : la plus lourde, puis le plus de répétitions. Sans poids, la plus longue. D'un drop set, le premier palier. Pas de formule : c'est une vraie série, pas une estimation.
- Mode Guidé inchangé. Aucun changement du format 27, des programmes ou du serveur.
- Vérifié en 385 × 752, 360 × 740, 360 × 690 et 320 × 568 avec des touchers simulés et des données fictives : superset de deux et de trois, nom long, drop set, échauffement, par jambe, sans poids, en secondes.
- Mise à jour simulée de la 2.74.1 à cette version, avec une séance ouverte : l'app attend la fin de la séance, puis programme, historique et séries sont identiques. Repères et historique vérifiés hors ligne. Avec 1000 séances fictives, le calcul prend moins de 10 ms. Cardio, Hyrox et Guidé ouverts sans changement.
- À trancher par le propriétaire : garder ou non, en Libre, le bandeau qui corrige l'exercice d'avant dans un superset, puisque les répétitions se notent maintenant avant.

**2.74.1 · navigation entre les onglets** — La 2.74.0 recréait une attente à chaque retour sur Programme, Progrès et Mon profil. Le premier appui prépare désormais le code de l’onglet. Les visites suivantes réutilisent ce code avec les données courantes. Le menu reste en bas pendant un chargement lent. Seuls Mon profil et son panneau Hors ligne redemandent l’état des caches lors de la navigation.

- Dans Chrome tactile simulé, hors ligne, 385 × 752, animations réduites, profil fictif avec une séance. Du clic à la première trame demandée après affichage du titre, médianes de sept retours après une première visite, Programme passe de 331 à 31 ms et Progrès de 330 à 30 ms. Mon profil passe de 32 à 31 ms. Ces mesures locales restent à confirmer sur téléphone.
- Le parcours Chrome vérifie deux tours des quatre onglets après une séance hors ligne. Il détecte une disparition du contenu au deuxième tour, sans seuil de temps dépendant de la machine. Essai complémentaire en 320 × 568 avec 100 séances fictives et processeur ralenti quatre fois. Aucun changement du serveur ni du format des données. Le rappel des choix de partage de la 2.74.0 reste disponible.

**2.74.0 · mise en production autorisée le 1er janvier 2027** — Les 12 étapes de l’[audit](AUDIT.md) sont réunies dans une seule livraison. [Essai du 1er janvier](https://github.com/chelmuadrian-cloud/fit-app-v2/actions/runs/53065796567) réussi sur `1073e62`. Dans le navigateur intégré, la mise à jour était retenue par une autre fenêtre d’essai. Le propriétaire a retrouvé cette fenêtre dans un autre chat. La protection des séances reste en place.

Le serveur applique les migrations 0007 et 0008 après contrôle de la juridiction et du point de reprise. Les anciennes vitrines sont masquées. Pour partager de nouveau, ouvrir Ma ville → Ce que je montre et décocher « Me cacher ». Les séances, les amitiés et le format JSON 27 restent inchangés par ces migrations. La publication du site attend que le serveur confirme la prise en charge des choix de partage. Vérifier les deux exécutions de `main` et les [contrôles restants](VALIDATION.md).

**Audit 2.73.0 · étape 12 sur 12** — Les 51 points ont été repris. Les trois corrections critiques ont des tests de régression. Le [contre-audit et les validations restantes](VALIDATION.md) précisent les limites avant diffusion. Aucune publication. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 11 sur 12** — Le serveur contrôle la juridiction et la récupération avant migration. Les vitrines sont protégées pendant la transition. Le plafond reste fixé à 400 comptes. Voir le [guide d’exploitation](EXPLOITATION.md). [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 10 sur 12** — Le chronomètre peut démarrer même si le rendu 3D est lent. L’historique, les cibles tactiles et les consignes d’installation ont été revus. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 9 sur 12** — Disponibilité vérifiée séparément pour les séances, la 3D et le fond de carte. Les mises à jour attendent les écritures et la fin des séances. Le démarrage et les écrans différés sont regroupés ici. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 8 sur 12** — Les réglages manuels Hyrox sont préservés et les alertes d’exclusion apparaissent avant la course. L’agenda, les récompenses et la validation des séries par côté sont corrigés. Le chronomètre Hyrox a été isolé dans cette étape. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 7 sur 12** — Une suppression de compte demande la confirmation du bon compte par le Worker. L’accès aux archives est lié à leur propriétaire et les écrans de connexion distinguent invitation, connexion et récupération. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 6 sur 12** — Le planning sportif est inclus dans la synchronisation initiale et les comptes existants peuvent récupérer les plannings oubliés. Les archives du compte sont parcourues au-delà de la première page. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 5 sur 12** — Une restauration compare les séances et garde par défaut la correction locale. La récupération des données lisibles et l’export des originaux sont accessibles au démarrage. La préparation des exports à la demande est avancée de l’étape 10 à la 05. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 4 sur 12** — Une interruption de série guidée passe par une reprise explicite. Le bouton valide la série par défaut, le raccourci sur tout l’écran reste disponible dans les options de départ. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 3 sur 12** — SEC-02 et SEC-08. Le serveur conserve le choix de visibilité. Les dates de trophées suivent le réglage des jours. La migration place les comptes antérieurs en mode masqué jusqu’à réactivation explicite. [Suivi des corrections](AUDIT.md).

**Audit 2.73.0 · étape 2 sur 12, DATA-01** — Une fenêtre en retard ne peut plus remplacer, terminer ou supprimer une séance modifiée ailleurs dans la même base locale. Un avertissement permet de relire les données conservées. Dix tests ajoutés. Essais dans Chrome avec données fictives, y compris hors ligne. Étapes 1 et 2 en revue, aucune publication. Voir [le suivi des corrections](AUDIT.md) pour reprendre avec SEC-02 et SEC-08.

**Audit 2.73.0 · étape 1 sur 12, SEC-01** — Voir [le suivi des corrections](AUDIT.md) pour reprendre après une interruption. Le partage attend le rattachement des données locales au bon compte. Cinq tests de régression ajoutés. Aucun changement de format, de migration ou de serveur. Étape suivante prévue, DATA-01 (séance ouverte dans deux fenêtres).

**2.73.0 · publication sur `main`** — Le propriétaire a validé le passage de 2.59.3 à 2.73.0. Les trois onglets de Progrès, « Bilan IA » et « Créer avec une IA » sont ouverts en production. Les deux outils IA sont en bêta et fonctionnent par copier-coller volontaire. Les démonstrations restent sur `essai`. Le serveur de comptes est inchangé.

- Les sauvegardes passent du format 25 au format 27. Les répétitions par série et les favoris restent disponibles. Les anciennes exclusions ne sont plus utilisées. Aucun recalcul des programmes à l’ouverture. Les changements proposés par le coach demandent une action explicite.
- Les 733 tests et la compilation de production passent en local. Sur un profil fictif, mise à jour de la version 2.59.3 par « Mettre à jour », puis reprise hors ligne en 2.73.0. Le profil, les deux programmes, l’historique et la série déjà faite sont identiques avant et après.

**2.73.0 · validation sur `essai`** — Suite de l’audit 2.63.0 actualisé en 2.72.0. Aucun changement de format depuis la 2.72.0, aucune migration et aucun recalcul des programmes enregistrés.

- **Séries et tours (A01, A02, A04).** En guidé, arrêter à zéro ramène à la préparation avec le poids saisi. Au bilan, « + 1 tour » reprend tous les membres actifs du superset et permet de corriger ce tour. Pause nomme la série précédente et l’exercice à venir quand ils diffèrent.
- **Exercices (A03, A08, A10, D02).** Les cibles compatibles, y compris 12 puis 10, passent au mouvement de remplacement. La charge de l’ancien est retirée. En séance, seules les cibles restantes suivent. « Matériel manquant » donne accès au remplacement manuel. La dernière note de difficulté aide le coach. « Proposition » apparaît sur les lignes concernées, avec validation explicite dans la fiche. Le nombre choisi pour un superset reste visible après recherche.
- **Calendrier (A05 à A07, A11, D03).** Dès la première séance, Ma salle propose une date même sans jour fixe. Une séance vide conserve son créneau et mène à « Ajouter des exercices ». Le calendrier et le démarrage partagent la vérification. La durée du cardio vaut pour tous ses jours. Au lancement, elle vaut pour cette séance. Une séance partielle reste cochée avec le nombre de séries faites sur le total enregistré quand il est connu.
- **Navigation (D04 à D06).** Le questionnaire mène à Programme. La personnalisation reste dans Mon profil. Après une première séance de musculation enregistrée, « Commencer » lance le mode affiché. Toucher le mode ouvre les réglages sans démarrer. Les premiers repères et le choix de la charge restent disponibles. « + Créer » laisse le titre lisible.
- **Hyrox (A09).** Les nouvelles séances, les ateliers de remplacement et les courses d’entraînement tiennent compte de « J’évite ». Les ateliers sans équivalent portent la mention « À adapter ». Le descriptif de la course officielle reste distinct. Le retrait des anciennes exclusions et la logique des favoris de la 2.71 sont conservés.
- **Nouvelles propositions (D01, D07).** Échanger deux séances uniquement si cela réduit le nombre de muscles signalés, jusqu’à ce qu’aucun échange ne l’améliore. Garder les jours et le cardio. Sur deux ou trois jours, compléter les mollets et les abdos oubliés si la durée le permet. À la maison, quand un mouvement atteint dix séries, le crunch peut compléter le gainage si le profil et les gênes le permettent. Aucun changement des répétitions ou des temps de repos pour remplir la durée.
- **Contrôles (A12).** Les 733 tests passent en local. Sur les mêmes 540 profils fictifs de la semaine du 28 décembre 2026, les 2 160 estimations arrondies du mode libre correspondent à la durée demandée. Les avis de muscles oubliés passent de 32 à 0 et ceux de jours consécutifs de 212 à 106 (24 à quatre jours, 82 à six jours). Aucune séance du lot n’atteint dix séries par exercice. Ces mesures ne prédisent pas la durée réelle.
- **Ouverture (A13).** Chrome tactile simulé en 320 × 568 et 385 × 752. Trois essais locaux avec processeur ralenti quatre fois en 385 × 752, ouverture avec animation en 3,65 à 3,84 s et reprise hors ligne en 0,37 à 0,41 s. La série, le programme et l’historique sont conservés. Le script principal pèse environ 694 ko (232 ko gzip). La mesure sur téléphone physique reste à confirmer avant de décider de différer certains écrans.

**2.72.0 sur `essai` uniquement** — « Proposé pour moi » vise la durée demandée pour chaque nouvelle séance. Le bouton rappelle le nombre de séances et la durée du profil. Le calcul inclut l’échauffement, l’installation, le travail, les repos et le tempo en mode guidé.

- Le générateur choisit les exercices du modèle selon le temps disponible, puis répartit les ajustements de séries. Les répétitions et les repos gardent leurs valeurs de départ. Une gêne signalée empêche l’ajout de séries sur les mouvements concernés.
- La durée affichée reste estimée et arrondie à cinq minutes. Avec très peu d’exercices compatibles, la séance peut être plus courte. Aucun recalcul des programmes enregistrés. Les réglages manuels, les imports IA et la préparation Hyrox conservent leur fonctionnement.

**2.71.1 sur `essai` uniquement** — Dans « Ma salle », le bord gauche du tapis part légèrement en diagonale. Seul le sol de la terrasse change de perspective à l’affichage. Le cadrage du personnage, le paysage, les autres sports et le profil sont inchangés. Ce détail visuel ne déclenche pas de nouvelle fenêtre « Quoi de neuf ».

**2.71.0 sur `essai` uniquement** — Un cœur dans l’en-tête de « Mon exercice », des aperçus et des fiches cardio ajoute ou retire le favori. Le cœur plein est jaune. Dans le catalogue, le filtre apparaît avec le premier favori et se désactive quand le dernier est retiré.

- « Écarter » et « Réintégrer » disparaissent. Les anciennes exclusions restent lisibles dans les sauvegardes sans influencer le catalogue, les remplacements, les programmes proposés, le coach ou les deux fonctions IA. Les favoris existants restent actifs.
- Remplacer un exercice ne change aucune préférence. Tester le retrait du dernier cœur après avoir coché un exercice, le renommage et un nom long sur petit écran. Aucune migration des programmes ou de l’historique.

**2.70.0 sur `essai` uniquement** — La fiche d’une séance donne directement accès aux actions de l’ancien menu à trois points. Le crayon permet de modifier le titre sur place. « Changer l’ordre » apparaît sous la liste dès deux exercices. « Supprimer la séance » reste distinct de « Commencer » et donne accès à « Annuler ».

- Tester un titre vide, une séance avec un seul exercice, une longue liste et un superset. Vérifier qu’après une suppression, « Annuler » restaure la séance et sa planification.
- Aucun changement du format des données, des programmes à l’ouverture ni du traitement des favoris et exercices écartés.

**2.69.0 sur `essai` uniquement** — « Bilan IA » reste en haut de Séances, Exercices et Objectifs. Le retour retrouve l’onglet de départ. Dans « Mon sport », le bilan reste lié à la présence d’un programme.

- « Mon exercice » regroupe les actions sur la fiche. Le crayon renomme, le bouton d’information montre le mouvement ou la fiche d’un exercice personnel. « Favori » et « Écarter des suggestions » concernent les préférences. « Remplacer » et « Enlever de la séance » concernent la séance et restent annulables. Les réglages avancés gardent leur écran.
- Vérifier le retour du bilan avec et sans historique, la réintégration d’un exercice écarté, le retour du sélecteur de remplacement et l’annulation d’un retrait. Sur petit écran, seule la fiche défile et « Terminé » reste accessible. Aucune migration ni modification automatique des programmes.

**2.68.1 sur `essai` uniquement** — Un crayon rond permet de sélectionner le nom du programme ou de la séance à la création et dans les options. Le même bouton apparaît dans l’aperçu IA, à la création d’un exercice et pour un sport personnalisé. Dans « Mon exercice », le crayon ouvre directement « Renommer ». Le bouton d’information reste disponible pour voir le mouvement.

- Vérifier sur petit écran le crayon, la saisie directe et les noms longs. Ouvrir puis quitter sans modification doit conserver les données. L’enregistrement d’un nouveau nom d’exercice conserve sa portée habituelle dans le catalogue et l’historique.

**2.68.0 sur `essai` uniquement** — « Progrès » s’ouvre sur « Séances », puis propose « Exercices » et « Objectifs ». Le bouton « Bilan IA » de Séances ouvre l’analyse en bêta. L’historique présente la date, la durée et le nombre d’exercices de musculation. Le détail conserve les séries et les charges. « Mon sport » garde « Heures » en premier.

- « Objectifs » regroupe les cibles personnelles et un seul bouton « Ajouter un objectif ». Après une modification, on retrouve l’onglet ou la courbe de poids d’origine.
- Vérifier le retour depuis le bilan, une séance, un graphique et un objectif, avec et sans historique. Aucun changement des programmes, du prompt, du format de données ou des migrations.

**2.67.1 sur `essai` uniquement** — Dans « Créer un programme », un crayon à droite du nom indique que le champ est modifiable. Le toucher permet d’écrire directement dans le champ.

**2.67.0 sur `essai` uniquement** — « Créer avec une IA » s’ouvre sur les réglages préremplis du profil. « Valider et voir le prompt » enregistre les changements de but, niveau, lieu, matériel, fréquence et durée dans le profil. Quitter cet écran avant validation conserve les valeurs précédentes. Le crayon permet de revoir les réglages depuis le prompt.

- Le prompt regroupe les identifiants par unité. L’IA renvoie un bloc de texte avec une ligne `PROGRAMME nom`, puis une ligne `SEANCE nom` par séance et une ligne `identifiant séries quantité repos` par exercice. La quantité suit l’unité du catalogue et le repos est en secondes. Les anciennes réponses JSON `fit-programme-1` restent acceptées, avec les mêmes contrôles.
- La validation du profil ne crée et ne modifie aucun programme. Seul « Créer ce programme » dans l’aperçu ajoute un nouveau programme. Aucun changement au format 27 ni aux migrations.
- Pour vérifier, changer le matériel à la maison et le nombre de jours, valider puis contrôler le profil. Modifier le but dans « Mon entraînement » et rouvrir la création. Essayer une réponse en texte puis une ancienne réponse JSON. Une erreur dans le service d’IA avant toute réponse reste indépendante de l’import dans Fit App.

**2.66.0 sur `essai` uniquement** — « Progrès → Analyser mes progrès » en bêta (`#/progres/ia`). Dans « Mon profil → Mon entraînement », âge, taille, poids et gênes sont directement accessibles.

- Le prompt d’analyse se consulte et se copie à tout moment. Il reprend le profil sportif, les objectifs actuels et au maximum les 12 dernières séances du programme actif avec des résultats comparables. Les exercices écartés ou concernés par une gêne sont filtrés localement. Les noms personnalisés, les notes, les mesures corporelles et les dates exactes restent dans l’app.
- Le repère de 4 séances, idéalement deux passages par exercice, aide à choisir le moment. En dessous de 4 ou sans exercice répété, le prompt demande quoi observer, sans changement chiffré. Sinon, l’IA peut conseiller de continuer, de consolider ou de proposer au plus deux ajustements. La personne choisit ensuite quoi modifier. Aucun import de réponse d’analyse ni envoi automatique.
- Dans « Mon entraînement », « Poids » ouvre directement la saisie. « Noter » revient aux réglages avec la nouvelle valeur. « Voir mes pesées » conserve l’accès à la courbe. Depuis « Progrès », la validation revient à la courbe. Les programmes existants, le format 27 et les migrations restent inchangés.

**2.65.0 sur `essai` uniquement** — « Programme → Créer un programme → Créer avec une IA » en bêta. L’entrée et l’adresse `#/programme/nouveau/ia` sont réservées à Fit App essai.

- La personne copie le prompt dans l’IA de son choix. Il contient l’objectif, l’expérience, le lieu, le matériel, le nombre et la durée des séances, les indications de rythme et le catalogue compatible avec les favoris. Les gênes servent au filtrage sur le téléphone. Aucun envoi automatique, aucun nom personnalisé, aucune mesure corporelle, aucun historique.
- La réponse `fit-programme-1` se colle dans l’app. Fit App contrôle les séances, les identifiants, les unités et les limites avant de montrer l’aperçu. En cas d’erreur, la personne peut copier une demande de correction pour la même IA. L’aperçu permet de renommer le programme et d’ajuster séries, répétitions, secondes et repos.
- Seul « Créer ce programme » enregistre le résultat. Les identifiants sont neufs, le planning est vide et les charges restent à choisir. Si un programme existe, le nouveau rejoint « Mes programmes » sans modifier la sélection. Seul le premier est activé d’emblée. Le format des sauvegardes reste à 27.
- Pour vérifier, coller une réponse avec une charge, constater le refus puis coller une réponse conforme. Ajuster un exercice et revenir en arrière ne crée rien. Après confirmation et rechargement, vérifier la sélection et retrouver le nouveau programme dans la liste.

**2.64.0 sur `essai`** — Le coach reste intégré. **Aucune valeur programmée ne change sans une action explicite de l’utilisateur.** Les résultats et les conseils sont distincts des objectifs. Dans la fiche, seul le bouton « Programmer » applique une suggestion. Les réglages manuels restent disponibles. Aucun changement du format 27, des migrations ou des programmes enregistrés.

- En Libre et en Guidé, la charge choisie reste prioritaire, y compris pour calculer l’échauffement. Sans choix personnel, la charge officielle d’un atelier Hyrox reste prévue. Sans aucune charge définie, la fiche reste vide et la dernière charge comparable peut préremplir la séance uniquement.
- Les répétitions par série et les plages de durée ou de distance restent celles du programme. En Guidé, le chrono signale les deux bornes de la durée et se termine à la borne haute.
- Pour vérifier, programmer 3 × 12 à 40 kg et noter 3 × 10 à 35 kg. L’historique indique 35 kg et 10 répétitions. La séance suivante commence à 40 kg et 12 répétitions. Consulter un conseil sans utiliser « Programmer » ne change rien.

**2.63.0** — Favoris, exercices écartés, recherche par muscle et matériel, repères pour débuter. La 2.62.0 avait introduit les propositions de progression à confirmer.

**2.57.0 en essai** — « Ma ville » reprend la lumière du soir à Fribourg. Les décors du plateau, du parc et de la vieille ville sont assemblés avant publication. Les appareils, les amis et l’avion restent indépendants. Sur la version d’essai, le lien #/salle/amis ouvre la carte sans compte, même avant la création du profil.

**2.56.0** — Historique par 30 séances, calculs partagés pour le coach, les trophées et les points. Limite commune pour les charges, correction locale des anciennes valeurs hors limite, transitions des supersets incluses en mode guidé. Chargement 3D progressif et réutilisation des ressources inchangées. Sur le serveur, le plafond des comptes s’applique à l’inscription et laisse deux membres se lier.

**2.55.0** — Un seul portrait en boutique, dans la salle. Dessins des exercices transparents. Ouverture de 3,5 secondes avec chargement parallèle des scripts et préparation du portrait. Les images déjà calculées restent réutilisables.

**2.54.1** — Décors des portraits en plein air et photo de bienvenue régénérés sans le mur, avec les mêmes cadrages. Cache des portraits renouvelé.

**2.54.0** — Ma ville : retrait du mur et de son enseigne ; petit avion animé vers la gauche, avec une bannière Outils numériques dans le ciel. La carte conserve ses cadrages et ses places.

**2.53.0** — Hiérarchie visuelle du calendrier, du programme, des essayages et du profil. Navigation active et panneaux harmonisés.

**2.52.0** — Profil réorganisé, mentions en pied de page et réglages du personnage sur une page.

**2.51.0** — Portraits, essayages en boutique et informations de confidentialité accessibles depuis Mon profil.

**2.50.0** — Fiche exercice simplifiée, panneaux pour les quantités, poids, options et supersets. Les exercices personnalisés se créent sans ressaisir la charge. Les réglages existants, les identifiants et le format de sauvegarde sont conservés.

**2.49.0** — Historique commun et cinq dernières séances du planning. Le mois réunit les deux modes. Les heures excluent la musculation. Durées précises et activités nommées réutilisables depuis les données existantes.

**2.48.0** — Cadres de défilement séparés pour les listes, le profil, les réglages du personnage et le matériel. Ajustements du calendrier, des commandes et des formats compacts.

**2.47.0** — La flèche suit le point d’entrée. Les deux listes et les choix locaux sont mémorisés par visite. Le parcours initial se referme après validation. Les panneaux restent ouverts en développement.

**2.46.0** — Le calendrier distingue la date prévue du jour réel, sport compris. Progrès explique quand les premiers exercices apparaîtront. Chemins du cache hors ligne et tests compatibles Windows.
Fit App est l'app officielle (décision du 29 décembre 2026) : tous les changements se font ici. L'ancienne, `fit-app`, ne change plus et reste en ligne le temps que chacun passe à celle-ci avec sa sauvegarde ; ne pas la supprimer sans l'accord du propriétaire. L’app est partagée. Faire essayer chaque version au propriétaire avant la fusion.

Lot 1, parties 1 à 6 : en ligne le 29 décembre 2026, versions 2.17.0 à 2.24.0. Lot « Sur mesure » : en ligne le même jour, versions 2.25.0 à 2.31.0, puis 2.32.0 après son premier essai. Adresse https://fit.chelmu.ch : version 2.33.0, puis 2.33.1 (icônes jaunes après un rechargement). Essai de la clé d'accès : version 2.34.0, réussi sur l'Android du propriétaire, à retirer après l'essai sur iPhone. Compte avec la clé : version 2.35.0. Lien d'invitation : version 2.36.0. Sauvegarde : version 2.37.0. Lien TWINT Pro : version 2.38.0. Case de manga dans « Soutenir l'app » : version 2.39.0. Liste « modifications à faire 3 » : accueil, version 2.40.0 ; « Programme » sur une page, version 2.41.0 ; le calendrier de « Mon sport », version 2.42.0. Une question par écran (demande du propriétaire après son essai), version 2.43.0. Renommer chaque exercice, et plus de « Copier » d'un appui long, version 2.44.0. La grande page d'un exercice, qui peut revenir dans la séance, version 2.45.0. Aucune pull request de fonction en attente. Serveur : https://fit-app-v2.fit-app-on.workers.dev. Version d'essai : https://fit-app-essai.fit-app-on.workers.dev.

Prochaine étape, avec le propriétaire : essayer la clé, un lien et l'envoi du fichier sur son Android ; la clé sur un iPhone (Safari, puis l'app installée), et retirer ensuite « Essai de la clé » ; un vrai soutien de 1 ou 2 CHF par le lien TWINT (pas encore essayé). Le propriétaire dit n'avoir jamais entré son numéro dans l'app : rien à effacer, mais les routes `/v1/soutien` du serveur ne servent plus et peuvent partir un jour, avec son accord. Ensuite un essai avec 2 ou 3 personnes, et le lot 3 (la carte).

À confirmer par le propriétaire sur son téléphone :
- l'ouverture (version 2.22.0) : pas de carré autour du drapeau, et le passage de l'écran d'Android à l'animation ne se voit pas ; réinstaller l'app si l'ancienne icône reste ;
- la touche longue, le balayage des sports et l'aperçu d'un exercice, avec le pouce, sur Android et sur iPhone ;
- la carte ne montre plus de zones vides quand il zoome puis dézoome (corrigé dans la version 2.15.2) ;
- le lot « Sur mesure » : un superset et un drop set pendant une vraie séance (réglés dans la grande page depuis la version 2.45.0), le corps à toucher, la semaine à balayer. Puis avec la personne qui a donné ces retours.

## Étapes de la version 2
| Étape | Contenu | État |
| --- | --- | --- |
| A | Copie séparée : base, caches, chemin, nom, icône ; import d'une sauvegarde de fit-app | en ligne |
| B | Comptes facultatifs, sans e-mail ni mot de passe : code d'invitation, code de secours ; exporter ou supprimer son compte | en ligne |
| C | Synchronisation : le téléphone d'abord, puis le réseau ; ni perte, ni doublon, ni mélange entre deux personnes | à essayer |
| C2 | Gênes : un corps vu de dos, « Gêne » ou « J'évite » par zone ; l'app propose un autre exercice sans rien bloquer | à essayer |
| D | Inviter un ami par WhatsApp, quoi de neuf, version d'essai ; essai avec 2 ou 3 amis avant de continuer | en ligne, amis plus tard |
| E | Poids par série ; échauffement à part ; saut de poids ; par jambe ou par bras ; les étoiles à la place du RIR | en ligne |
| S1 | « Mon sport » : basket, foot, unihockey, course, vélo, raquettes, autre ; à côté de « Ma salle » (2.11) | en ligne |
| S2 | Mon personnage (peau, cheveux) et la nouvelle boutique de 40 articles (2.12) | en ligne |
| S3 | Les amis : invitation par chacun, accord des deux côtés, profil, « Bravo » (2.13) | en ligne |
| S4 | La carte commune à Fribourg (2.14) | en ligne |
| S5 | « Soutenir l'app » par TWINT, et le contrôle final (2.15) | en ligne |
| F | Notes : réglages de machine, consigne du programme, note de séance (la note d'exercice du jour est faite, version 2.7.0) | à faire |
| G | Essai du coach par fichier : profil du coach, export, proposition, puis Accepter, Modifier ou Refuser | à faire |
| H | Coach connecté : lecture seule, puis propositions à valider dans l'app | à faire |
| Lot 1 | Touche longue, programmes, aperçu, 24 sports, « Ma ville », nom et ouverture, avis, licence (2.17 à 2.24) | en ligne |
| Sur mesure | Supersets et « 2 × », muscles précis, 27 exercices, choix par muscle, planning à la date, drop set (2.25 à 2.31) | en ligne |
| Lot 2, adresse | https://fit.chelmu.ch à la place de `github.io/fit-app-v2/` (2.33) | en ligne |
| Lot 2 | Compte avec la clé (2.35), invitations par un lien (2.36), sauvegarde et Excel (2.37), soutien par un lien TWINT Pro (2.38), sa case de manga (2.39) | en ligne, à essayer sur téléphone |
| Liste 3 | « Commencer » à l'accueil (2.40), le calendrier de « Mon sport » (2.42), une question par écran (2.43), renommer (2.44), la grande page d'un exercice (2.45) | en ligne, à essayer sur téléphone |
| Lot 3 | La nouvelle carte et ses lieux | à faire |

fit-app est partagée avec les amis du propriétaire, qui donnent leurs avis par WhatsApp. Elle ne reçoit plus que ce qu'il demande (dernière version : 0.17.0). Pour reprendre une correction ici : fusionner `main` de fit-app dans une branche, puis fusionner la pull request avec un commit de fusion, pas en « squash », pour garder les deux historiques reliés.

## Décisions de la version 2
- L'app marche toujours hors ligne et sans compte ; compte, synchronisation et coach sont facultatifs. Cela remplace « Ni IA, ni compte, ni serveur » (28 décembre 2026).
- Séparation (`src/identite.ts`) : base `fit-app-v2`, caches et réglages `fitv2-`, chemin `/fit-app-v2/` jusqu'à la version 2.32 puis `/` à sa propre adresse, nom « Fit App » (« fit-app 2 » jusqu'à la version 2.21), drapeau sur fond turquoise. Le préfixe des caches ne commence pas par `fit-app-`, car fit-app efface à chaque mise à jour les caches qui commencent ainsi.
- Les caches se refont à l'ouverture s'il en manque : une autre app du domaine peut les avoir vidés. Les données, elles, n'y sont pas.
- Sauvegardes : la v2 écrit la marque `fit-app-v2` et lit les deux, chacune avec sa suite de formats. fit-app refuse les fichiers de la v2 avec un message. Il n'y a pas de retour dans fit-app : l'étape I est supprimée (29 décembre 2026).
- La sauvegarde ne contient pas la séance en cours, les réglages du mode Guidé, ni la date du bilan. Depuis la version 2.29.0, les jours sautés sont dans le programme, donc dans la sauvegarde.
- `src/donnees/anciennes` : une sauvegarde fictive par format, faite avec le code de l'époque. On en ajoute, on ne les modifie jamais.
- GitHub Pages ne s'active qu'après la fusion de l'étape A : la copie d'avant porte encore les noms de fit-app.

Comptes (étape B, règles validées le 28 décembre 2026) :
- Invitation : 16 signes, une seule fois, 14 jours. Code de secours : 24 signes, montré une fois. Sans I, L, O ni U ; un O tapé vaut zéro, un I ou un L vaut un.
- Les codes sont fabriqués par l'app, le serveur n'en garde que l'empreinte (SHA-256 : ils sont au hasard et assez longs). Ainsi, si une réponse se perd, la même demande repart sans rien créer deux fois.
- Accès d'une heure, renouvelé tout seul. Sans ouvrir l'app pendant 60 jours, il faut le code de secours. Un vieux jeton qui revient a été copié : l'appareil est déconnecté.
- Dix codes faux en une heure bloquent les essais du même réseau. Un téléphone déjà connecté n'est pas gêné.
- Un seul administrateur, créé une fois par le secret `CODE_ADMIN` posé dans Cloudflare. Il invite, refait un code de secours (ce qui coupe tous les téléphones de cet ami) et retire un compte. Il ne voit jamais un code.
- Chacun change son surnom dans Compte ; l'administrateur voit le nouveau.
- Chacun peut aussi refaire son propre code : ses autres téléphones sont coupés, pas celui qu'il tient.
- « Tout effacer » vide le téléphone et le déconnecte ; supprimer son compte est à part. Se déconnecter est refusé tant que le code de secours n'est pas noté.
- Façons d'entrer dans la table `acces`, à part des comptes : un e-mail pourra s'ajouter sans les changer.
- Texte « Tes données » dans `Compte.tsx`. S'il change vraiment, augmenter `ACCORD`.

Synchronisation (étape C, règles validées le 28 décembre 2026) :
- Le téléphone enregistre d'abord, puis envoie : quelques secondes après un changement, à l'ouverture, au retour du réseau, en quittant l'app. Sans réseau ou sans compte, tout marche pareil.
- Partent : séances, programmes, exercices créés, réponses du profil, achats, trophées. Restent sur le téléphone : la séance en cours, les réglages du mode Guidé, la date du bilan, l'image de la salle.
- L'âge, la taille, les pesées et l'objectif de poids ne partent que si la personne le demande (Compte, « Âge, taille et poids »), pour tous ses téléphones. Si elle arrête, le serveur les efface aussitôt.
- Un compte d'avant doit accepter le nouveau texte « Tes données » (`ACCORD` 2) avant le premier envoi.
- Première connexion : compte vide, tout part sans question. Compte déjà rempli, ou données d'une autre personne : rien ne part avant la réponse. « Réunir » garde une copie d'avant 30 jours. « Ranger à part » met les données de côté sur le téléphone, sans date limite ; leur propriétaire les retrouve en se connectant ici.
- La même séance changée sur deux téléphones : la plus récente reste, l'autre se récupère 30 jours. Programme : les deux restent, avec « (autre version) ». Une suppression cède à un changement fait ailleurs. Achats et trophées se réunissent. Réglages : le plus récent.
- Une date dans le futur est ramenée à l'heure du serveur : une horloge en avance ne gagne pas toujours.
- « Récupérer » remet une séance ou un programme supprimé ou remplacé depuis 30 jours. La marque de suppression reste, pour qu'un vieux téléphone ne fasse rien revenir.
- « Annuler » n'annule que le geste : ce qui est arrivé d'un autre téléphone entre-temps reste.
- « Tout effacer » vide le téléphone, rangements compris ; ce qui est déjà envoyé reste sur le compte. Supprimer son compte efface tout du serveur et laisse les téléphones comme ils sont.
- Essais : plusieurs téléphones simulés avec le vrai serveur local, coupures à chaque demande, scénarios au hasard (`GRAINES=70 npx vitest run src/synchro -t hasard` pour en faire plus).

Gênes (demande du 28 décembre 2026, règles et liste des exercices validées le même jour) :
- Page ouverte depuis Personnage, ou depuis « Nouveau programme » : un corps vu de dos, pour que la gauche de la personne soit à gauche de l'écran. 19 zones : nuque, haut du dos, bas du dos, puis épaule, coude, poignet et main, hanche, cuisse, genou, mollet, cheville et pied, à gauche et à droite.
- Par zone : « Rien », « Gêne » (plus léger) ou « J'évite » (un autre exercice proposé).
- L'app propose, la personne décide : exercices marqués dans le programme, avec « Remplacer ». Rien de bloqué, rien de changé tout seul. Un nouveau programme en tient compte.
- « Gêne » : 20 % de moins une seule fois (comme après quatre semaines d'arrêt), puis le même poids sans monter tant que ça dure, et les répétitions du bas de la fourchette. Le poids choisi par la personne n'est jamais changé.
- « J'évite » : « Remplacer » montre d'abord les exercices qui ménagent la zone. Sans remplaçant, l'app propose plus léger.
- Nouveau programme : ce qu'on évite n'y est pas ; pour une simple gêne, un exercice qui ménage la zone passe avant. Dans un programme Hyrox, seule la séance « Force » s'adapte : les ateliers sont ceux de la course.
- Exercice créé par la personne : l'app ne connaît que son muscle, le repère est moins précis.
- Gauche ou droite ne change pas encore les exercices ; ce sera utile avec « par jambe ou par bras » (étape E).
- La liste par zone est une analyse des mouvements, pas un avis médical. À faire relire par un physio si possible.
- Repères de douleur d'un hôpital du NHS (St George's) : 0 à 3 sur 10, continuer ; 4 à 6, adapter ; 7 et plus, arrêter et consulter. Une phrase dit que l'app ne connaît pas la cause, et quand consulter.
- Données de santé : elles restent sur le téléphone (dans la sauvegarde JSON aussi, format 11), hors synchronisation, et ne font pas partie de « Âge, taille et poids ».
- Après 4 semaines, une seule question : « Toujours gêné ? »

Mise en ligne du serveur (`.github/workflows/serveur.yml`, `serveur/publier.mjs`) : à chaque changement de `serveur/` sur `main`, ou à la main. Sans les secrets, elle ne fait rien. Elle crée la base avec la juridiction « eu » (qui ne peut plus changer ensuite), applique les migrations, publie, puis vérifie que le serveur répond.
1. Le propriétaire pose trois secrets dans GitHub : `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (deux droits seulement : Workers Scripts et D1), `CODE_ADMIN` (16 signes au hasard).
2. Une fois en ligne, l'adresse du Worker va dans `SERVEUR` (`src/compte/client.ts`).
3. Le propriétaire crée son compte avec `CODE_ADMIN`, puis enlève ce secret de GitHub : la mise en ligne suivante l'enlève aussi de Cloudflare.
4. Essai avec deux téléphones. (La formule gratuite accepte la juridiction « eu » : confirmé par Cloudflare le 28 décembre 2026.)

Avis après une série (demande du 28 décembre 2026, version 2.7.0, format 12) :
- Difficulté : 1 à 5 étoiles par série (Très facile, Facile, Juste, Dur, Très dur), facultative ; toucher la même étoile l'enlève. Depuis la version 2.10.0, cinq étoiles partout empêchent le poids de monter.
- Note : une par exercice et par jour (500 signes), la même d'une série à l'autre. Elle se garde pendant qu'on écrit. Tant qu'elle est ouverte, la série suivante ne démarre pas.
- Les deux se relisent et se changent dans Progrès : un crayon à côté de l'exercice annonce une note. Un avis illisible est laissé de côté, jamais la séance.
- La note est un texte libre qui part avec la séance vers le compte ; « Tes données » le dit. `ACCORD` n'a pas changé : les amis ne sont pas encore invités (étape D).
- Objectifs : autant qu'on veut, un par exercice (24 possibles), une ligne chacun. Les conseils (« pas dans ton programme », étape plus proche) sont dans le panneau de l'objectif. « Me peser » est dans la page Poids. Une app d'avant le format 12 attend sa mise à jour, sans rien écraser.

Étape D, règles validées le 28 décembre 2026 :
- (Jusqu'à la version 2.35.) Inviter : un bouton « Partager » qui envoie les étapes, le lien et le code par WhatsApp ou une autre app (`src/compte/invitation.ts`). Le message collé en entier dans l'app suffit : elle y retrouve le code. Le code n'est pas dans le lien : sur iPhone, l'app installée n'a pas les données de Safari, il faut donc l'installer avant d'entrer le code. Le même bouton envoie un nouveau code de secours.
- L'accueil propose « J'ai un code », qui mène aux deux sortes de codes.
- « Quoi de neuf » : une carte de 3 lignes au plus, montrée une fois après une mise à jour, dans Ma salle, jamais pendant une séance ni à quelqu'un qui découvre l'app.
- Les avis arrivaient par WhatsApp ; depuis la version 2.23.0, ils s'écrivent dans l'app (voir « Lot 1 »).
- Une version d'essai pour le propriétaire, à une adresse à part, avec ses propres données : `fit-app-essai` chez Cloudflare (fichiers seulement, gratuits et sans limite), icône jaune. Pas sous `/fit-app-v2/` : Android prendrait les deux pour la même app installée. Sans compte pour l'instant ; un serveur d'essai se fera si l'étape E ou H en a besoin. On y apporte ses données par « Sauvegarder » puis « Restaurer ».
- Deux ou trois amis d'abord.

Retours du 28 décembre 2026, 18 h 12 (version 2.9.0) :
- « Je ne veux pas défiler l'écran principal » : partout, la page reste fixe et c'est le cadre de la liste qui défile (objectifs, séances, exercices, catalogue, boutique, trophées, course finie). Le graphique d'un exercice et celui du poids s'adaptent à la place restante.
- Mode Guidé : le compteur montre les répétitions terminées, donc 0 pendant la première. « Vitesse de répétition » va de 2 à 7 secondes.
- Depuis la version 2.15.1, l'onglet en bas à droite et la page s'appellent « Mon profil », avec ou sans compte ; le surnom se voit sur l'image de cette page et à la ligne « Compte ». Les anciennes réponses (but, niveau, lieu, jours, durée, corps) s'appellent « Mon entraînement ». Le choix « Moi » ou « Mes amis » de l'accueil garde son nom : il dit qui on regarde. Dans le code et les adresses, la page reste `moi`.

- Version d’essai réactivée après le partage de l’app. Attendre l’accord du propriétaire avant chaque fusion.

Étape E (règles validées le 28 décembre 2026, 18 h 48 ; format 13) : tout est facultatif, dans la page d'un exercice (« Options » jusqu'à la version 2.44). Sans y toucher, rien ne change.
- Échauffement : 0 à 3 séries avant un exercice qui se charge. 50 % × 8, 75 % × 4, 90 % × 2 du poids de la première vraie série, arrondi vers le bas, jamais sous la barre vide (20 kg). Repos d'une minute au plus. « Passer l'échauffement » mène aux vraies séries. Gardé à part des séries (`echauffement` dans l'exercice fait) : aucun calcul ne peut le compter. Un exercice où seul l'échauffement est fait n'est pas gardé.
- Les poids des séries sont gardés en écarts avec la première (`ecarts`). Depuis la 2.64.0, modifier la charge de départ dans la fiche décale les charges ensemble. Corriger un résultat en séance laisse intactes les charges programmées des séries suivantes.
- Le palier de 1, 2, 2,5 ou 5 kg sert aux suggestions du coach.
- Par jambe, par bras ou par côté : le mot vient du muscle. On note par côté, le volume et le total prennent les deux. En Guidé, une série fait les deux côtés (24 répétitions pour « 12 par bras »), et l'écran compte le tout.
- RIR abandonné : cinq étoiles à chaque série veut dire « très dur », et le poids ne monte pas la fois suivante.
- L'écran de repos dit le poids de la série qui vient.
- La coche verte réapparaît depuis le début à chaque geste, même rapproché.

« Mon sport » (règles validées le 28 décembre 2026, version 2.11.0, format 14) :
- Le titre de l'accueil ouvre le choix « Ma salle » ou « Mon sport ». Un seul compte : on change quand on veut, rien ne se perd. Un nouveau choisit au départ ; « Mon sport » ne pose aucune question de musculation (`profil.rapide`), et « Ma salle » les pose le jour où on l'ouvre.
- Une séance de sport : le sport, la durée, le jour, la distance si on veut. Elle est gardée comme une séance (`seance: 'sport'`, champ `sport`), sans exercice. Pour un autre jour qu'aujourd'hui, aucune heure n'est inventée : midi. Tout se corrige et se supprime.
- « Revient chaque semaine » : l'app demande « Fait » ou « Pas fait », seulement pour les sept derniers jours et jamais d'avant le jour où c'est noté.
- Points : 10, plus 1 par 5 minutes, 30 au plus, dès 15 minutes. Une seule séance payée par jour, salle ou sport, la mieux payée. Pas de preuve ni de GPS : on se fait confiance.
- Semaine tenue : chacun choisit son nombre de fois par semaine (1 à 7) ; il est écrit dans chaque séance (`prevu.jours`), comme pour la salle. Salle et sport s'additionnent. Changé dans la version 2.42.0, voir dessous.
- Le calendrier (version 2.42.0, format 23) : le même que dans « Ma salle », avec les mêmes règles (`agenda.ts`). « C'est fait », « Une fois » (jusque dans un an) ou « Chaque semaine » (sans fin). Une date se déplace ou s'enlève seule, sans toucher aux autres semaines ni à ce qui est fait. Le même sport et le même genre : une fois par jour. Les rendez-vous d'avant continuent à l'identique.
- Semaine tenue, depuis la version 2.42.0 : autant de jours à faire que de jours prévus cette semaine-là ; rien de prévu, une séance suffit. « Fois par semaine » a disparu partout. `rythme` reste écrit dans les données, parce qu'une app plus ancienne refuserait le reste sans lui.
- Toucher un jour vide ouvre « Ajouter » avec sa date ; un jour plein ouvre ce qu'il contient. Le mois est dans « Séances », à côté de « Faites ».
- Trophées : les séances de sport comptent dans les séances et les semaines ; quatre trophées d'heures de sport (10, 50, 100, 250 h).
- Le sport n'entre ni dans les exercices, ni dans le bilan des 8 semaines, ni dans la proposition du jour.

Mon personnage et la boutique (version 2.12.0, format 15) :
- Une image fixe, plus de rotation. Le décor est livré avec l'app (`public/3d/lieux`, un par lieu) ; la personne est dessinée une fois sur le téléphone par-dessus, au même endroit et sous la même lumière, puis gardée (`src/atelier.ts`, cache `fitv2-portraits`). Rien ne tourne en boucle.
- `public/3d/tenue.js` : les habits sont tirés du corps au repos, écartés, tendus et plissés ; rien n'est enregistré. `vestiaire.js` : teint, coiffures, chaussures, accessoires, matériel. `atelier.js` : lumière (moyenne de plusieurs passages, donc des ombres douces), lieux et cadrages. Les nombres de `LIEUX` servent aussi à l'outil des décors (`outils/carte`) : changer un lieu oblige à refaire son décor.
- Coiffures : modèles MakeHuman (CC0), six pour l'homme, huit pour la femme, chargées à la demande puis gardées. Huit couleurs, dix teints.
- Pendant une séance guidée, la personne garde une tenue près du corps, à ses couleurs : on voit les muscles qui travaillent. Depuis la version 2.16.0, une légende discrète en bas de l'image dit les couleurs : orange, muscle visé ; bleu, aide ; violet, stabilise. En bas, parce qu'en haut passent les bras et la barre.
- Depuis la version 2.16.0, un rayon tient sur une seule rangée qu'on balaie de côté ; chaque article se voit en entier et l'image prend la place gagnée.
- Boutique : depuis la version 2.55.0, sélectionner un article montre les actions disponibles. Un achat équipe l’article. « Mettre » et « Enlever » changent la tenue. Les couleurs se règlent sur un article porté. Une seule chose sur la tête ; ceinture ou sac à dos, pas les deux. En raquettes, l'app prête un jogging et une veste à qui est en short ou en débardeur ; à vélo, un casque.
- Récompenses : chaussures argentées (50 séances), couleur « or » pour tous les habits (100 séances), ballon et vélo dorés (100 h de sport), flamme sur la bulle (12 semaines), couronne de laurier (1 an).
- Les anciens achats (objets de la salle, couleurs) sont oubliés à la première lecture ; les points se recalculent, donc ils reviennent. La salle des séances guidées garde ses haltères et ses lumières.
- « Mon profil » : l'image, puis « Mon personnage » et « Mon entraînement » (but, niveau, lieu, jours, durée, corps).

Soutenir l'app (version 2.15.0, migration 0004 du serveur) :
- Depuis la version 2.38.0 : un lien de paiement TWINT Pro à la place du numéro, dans `SOUTIEN` (`src/identite.ts`). Le propriétaire a accepté qu'il soit public : il sert seulement à lui donner. Tout le monde le voit, même sans compte. Pas de Stripe. Le changer demande une mise à jour. Le serveur garde encore l'ancien numéro pour une app pas mise à jour ; à effacer après son essai.
- Depuis la version 2.39.0 : une case de manga, choisie par le propriétaire parmi trois (le costaud). Son texte : « Merci d'utiliser Fit App ! », « Tu souhaites faire un don ? », « C'est libre, et tu n'auras pas plus de points. » On dit donc « don ». Il signe « A.C. », à sa demande : ces deux lettres sont publiques. C'est la seule fenêtre qui ne ressemble pas aux autres, exprès. À l'ouverture, la mascotte saute une fois et la signature s'écrit ; rien ne bouge ensuite, et rien ne bouge du tout si le téléphone demande moins d'animations.
- Ce qui suit décrit l'ancien système.
- Tout en bas de « Mon profil ». L'administrateur écrit son numéro TWINT dans l'app (Mon profil, « Soutenir l'app ») et peut le retirer ; il est gardé sur le serveur, jamais dans le dépôt. Seules les personnes qui ont un compte le voient ; sans numéro, la ligne n'apparaît pas pour elles.
- Le panneau : un merci, le numéro à copier, trois étapes. Un don est libre, ne donne rien dans la boutique, et l'app ne sait pas qui donne.
- À revoir si l'app sort du cercle d'amis : TWINT privé interdit l'usage commercial.

La carte commune (version 2.14.0) :
- « Mes amis » ouvre une carte de Fribourg vue de haut : la salle en plein air, basket, foot, unihockey, piste de course, route à vélo, montagne, avec la cathédrale, la Sarine et ses ponts. On glisse, on zoome à deux doigts, un bouton montre tout. La rangée du bas va à la personne ; la toucher ouvre son profil. Me toucher ouvre « Ce que je montre ».
- Chacun est là où il a fait sa dernière séance (`src/amis/carte.ts`). Moi d'abord, puis du plus récent au plus ancien : le premier garde la machine. Prise : l'exercice d'avant, sinon une place libre du plateau, puis les allées. Sept jours sans séance : le canapé, le téléphone à la main. Qui ne montre pas sa place reste dans la rangée.
- La carte se dessine sur une toile de la taille de l’écran (Carte.tsx). Le panorama de 281 ko et la planche des machines de 168 ko font partie du cache hors ligne. Une grille de 4 × 5 morceaux affine le décor à la demande, avec quatre morceaux plus précis autour de la terrasse. Le fond reste visible pendant le chargement. Les images décodées des morceaux sont libérées à la sortie.
- La carte se prépare depuis l'accueil, 2 secondes et demie après l'ouverture, sauf économie de données. Les personnes se dessinent une fois la descente finie, d'abord en taille normale, plus finement quand on s'approche ; les ronds de la rangée passent après.
- Régénérer le panorama et les 20 morceaux avec « python3 outils/carte/rendre.py carte ». Les trois illustrations WebP de référence et leur calage sur le monde de 3 500 × 4 090 points se trouvent dans outils/carte/fribourg. Les commandes « machines » puis « assembler » mettent à jour uniquement la planche des appareils, les guirlandes et src/amis/planche.json. Les décors des portraits restent à part.
- Les personnes sont dessinées sur le téléphone, une fois, avec leur tenue, vues du même endroit et sous la même lumière, puis gardées. Les nombres de la vue sont à trois endroits (`carte.ts`, `atelier.js`, `rendre.py`) ; un test vérifie qu'ils sont les mêmes.
- Un nouvel exercice sur machine : ajouter sa place dans `MACHINES`, puis `python3 outils/carte/rendre.py machines` et `assembler`.

Les amis (version 2.13.0, migration 0003 du serveur, accord n° 3) :
- À l'accueil, à droite du titre : « Moi » ou « Mes amis ». Les étoiles sont passées sur l'image.
- Chacun invite, par WhatsApp ou autrement : 10 invitations en attente, 60 amis, 400 comptes au plus. Le code crée un compte, ou lie deux comptes qui existent déjà (« J'ai un code »). Envoyer un code et l'entrer, c'est dire oui tous les deux. Chacun peut retirer l'autre, des deux côtés à la fois.
- Une vitrine par personne (`src/amis/vitrine.ts`) : le téléphone la prépare, le serveur la relit champ par champ avec le même code et ne garde rien d'autre. Elle ne part que si elle change. Dedans : apparence, pose, place sur la carte, étoiles, trophées, cinq dernières séances (jour, matin ou soir, exercices et séries, sport, durée, distance). Jamais : l'endroit, l'heure, les poids, les notes, le nom d'une séance, un exercice créé ou un « autre » sport par son nom, les gênes, l'âge, la taille, le poids.
- « Ce que je montre » : quand, mes exercices, mes sports, ma place, ou me cacher tout à fait. Le serveur efface la vitrine aussitôt.
- « Bravo » : une fois par séance, la dernière seulement, sans message ni points ; il s'affiche sur l'image de l'accueil. Effacé après deux mois. Aucun classement.
- Le nouveau texte « Tes données » dit tout cela. Sans l'accepter, on ne voit personne et personne ne nous voit ; la synchronisation continue comme avant.
- Depuis la version 2.15.3, la ville s'ouvre pour tous, même seul et sans compte, avec soi-même dedans ; rien ne part du téléphone. Le bouton « Retrouver mes amis » explique le compte et l'accord. Une invitation reste nécessaire pour avoir un compte.
- Si l'administrateur supprime son compte : remettre le secret `CODE_ADMIN` dans GitHub, relancer « Serveur des comptes » à la main, recréer le compte avec ce code, puis enlever le secret. Sans administrateur ni autre compte, plus personne ne peut inviter.
- « Comptes » (ancien « Amis » de la page Compte) reste réservé à l'administrateur : téléphones, nouveau code de secours, retirer un compte. On invite depuis « Mes amis ».

Lot 1 (règles validées le 29 décembre 2026, accord donné pour les parties 1 à 6, fusions et mises en ligne comprises) :
- Touche longue (`src/ecrans/Enlever.tsx`, version 2.17.0) : sur un programme, une séance, un cardio ou un exercice. Une demi-seconde sans bouger, un X rouge, puis une petite fenêtre « Enlever ? ». C'est un raccourci : les autres chemins restent, avec les mêmes effets et le même « Annuler ». Tout est dans l'adresse, donc le retour du téléphone referme. Pas de geste sur « Course complète » ni pendant « Changer l'ordre ».
- Logo du lieu (version 2.18.0) : une maison ou une haltère à côté du nom, lu dans `base`, donc le lieu choisi à la création. Illisible : rien.
- Hyrox (version 2.18.0) : la page reste fixe, les 8 ateliers défilent dans leur cadre. S'il reste trop peu de place, un bouton « Voir les 8 ateliers » les ouvre dans un panneau.
- Aperçu d'un exercice (`src/ecrans/Apercu.tsx`, version 2.19.0) : toucher le dessin dans « Ajouter », « Remplacer » ou les réglages d'un exercice montre le mouvement en boucle, avec le personnage du mode Guidé. Le dessin d'abord, puis la 3D ; il reste seul sans 3D ou avec « moins d'animations ». Pas pendant une séance : la 3D y sert déjà. Exercice créé par la personne : pas d'aperçu.
- Couleurs des muscles (choix B du propriétaire, 29 décembre 2026) : orange `#ee8a24` pour le muscle visé, bleu `#3e7090` pour l'aide, sable clair `#efe6bd` pour ce qui stabilise. Mesuré sur le personnage, au bord du muscle, sur les dix teints : la terre cuite demandée au départ se fondait dans les teints moyens (écart 8), l'orange non (16). Elles remplacent « orange, bleu, violet » de la version 2.16.0. Un test vérifie que le corps et la légende ont les mêmes.
- La légende se touche (demande du 29 décembre 2026) : les trois pastilles se réunissent en une, il reste « Muscles », et le corps perd ses couleurs. Toucher à nouveau remet tout. Gardé dans les réglages du mode Guidé, sur le téléphone. Pendant une série, toucher la légende ne termine pas la série.
- 24 sports et « Autre » (version 2.20.0, format 16), sur deux rangées qu'on balaie de côté, les siens d'abord. Le sport et le lieu sont séparés (`lieu` dans `SPORTS`) : un sport sans endroit à lui place la personne « dehors ». Le lot 3 n'aura qu'à changer ce mot. Trois places « dehors », puis les allées. Le serveur ne vérifie pas la liste des sports, seulement que le nom interne fait 12 signes au plus. Une app d'avant le format 16 attend sa mise à jour, sans rien écraser.
- « Ajouter une séance » demande d'abord l'intention : « C'est fait » (les sept derniers jours, ou une date avec le calendrier) ou « Chaque semaine » (un ou plusieurs jours). « Prévoir » ne note aucune séance. Dans les données, un rendez-vous garde une fiche par jour ; à l'écran, le même sport, genre et durée tient sur une ligne et se change d'un coup. Le même sport et genre le même jour : la durée est mise à jour, jamais deux. Un entraînement et un match le même jour se confirment chacun. Un rendez-vous n'a pas de distance.
- « Ma ville » et « personnes » (version 2.21.0) remplacent « Mes amis » et « amis » dans tout ce qui se lit ; un test le vérifie. Dans le code, les adresses (`#/salle/amis`) et le serveur, les noms ne changent pas. « Tes données » dit la même chose avec les nouveaux mots : pas de nouvel accord, `ACCORD` reste à 3.
- Nom « Fit App » (version 2.22.0), avec le drapeau devant là où l'app affiche son nom. La base, le préfixe et la marque des sauvegardes ne changent pas.
- Ouverture « Le damier » (choix du propriétaire, 29 décembre 2026) : le drapeau ondule, la lumière passe de case en case, la case jaune brille, « Fit App » arrive, puis un damier s'efface en diagonale sur l'accueil. Depuis la version 2.55.0, elle dure 3,5 secondes. Les scripts du portrait se chargent en parallèle si l’image manque et le rendu commence une fois le logo fixe. Un toucher la passe. Pas d'animation si on revient dans l'app, après une mise à jour ou si une séance est en cours. « Moins d'animations » : le logo fixe, puis l'accueil. La classe posée sur `<html>` à un rechargement s'appelle `app-ouverte` (version 2.33.1) : « deja » servait aussi à une règle de l'app, et toutes les icônes devenaient jaunes, donc invisibles sur jaune. Un test vérifie que cette classe n'est pas dans `src/style.css`.
- Écran d'Android avant l'app : Chrome y met d'abord une icône « masque », pas l'icône transparente. D'où une grande icône sur le bleu nuit de l'app : plus de carré visible. Sur un écran peu dense, il peut garder la turquoise. À vérifier sur le téléphone du propriétaire ; il faut parfois réinstaller l'app.
- Donner son avis (version 2.23.0, migration 0005 du serveur) : la bulle en haut à droite de « Mon profil ». « Une idée », « Un problème » ou « Autre », 1000 signes au plus, cinq avis par personne et par jour. Il faut un compte ; sans serveur, pas de bulle. Le téléphone garde l'avis avant de l'envoyer (`src/compte/mes-avis.ts`) : sans réseau il part plus tard, une seule fois, et jamais sous un autre compte. Partent : le texte, le choix, le surnom, la date et la version. Aucune donnée d'entraînement.
- Seul l'administrateur lit les avis, dans Compte, « Avis » : combien sont nouveaux, filtre, « Traité », « Supprimer », et « Tout copier », qui rassemble ceux à traiter en un texte sans surnom. Le texte s'affiche tel quel, jamais comme du code. Un avis reste jusqu'à ce qu'il soit supprimé, ou que la personne supprime son compte ; il est aussi dans « Exporter mon compte ». « Tes données » le dit ; `ACCORD` reste à 3 : rien ne part sans toucher « Envoyer ».
- Licences (version 2.24.0) : MIT pour le code (`LICENSE`), CC BY 4.0 pour la carte, les dessins et les images (`LICENCE-IMAGES.md`), au nom de « Outils numériques, chelmu.ch ». Le logo, l'enseigne et le nom restent réservés. three.js (MIT), MakeHuman (CC0), Inter et Instrument Sans (OFL) gardent la leur ; le README dit laquelle couvre quoi. Une image ajoutée se range dans un de ces groupes.

Lot « Sur mesure » (plan validé le 29 décembre 2026) :
- Supersets (`groupe` d'une ligne, version 2.25.0, format 17) : deux ou trois exercices voisins, une série de chacun puis le repos. Se créent en ajoutant des exercices ou depuis la page d'un exercice, et s'y défont (« Séparer »). Mêmes tours et même repos pour tout le groupe. `regrouper` remet en ordre après chaque changement ; un groupe abîmé redevient des exercices normaux. Déplacer un superset le déplace en bloc.
- Pendant la séance : les échauffements de tout le superset d'abord, puis tour après tour. Au repos, on choisit l'exercice du tour à corriger, avec son poids et ses étoiles. « 1 série » ajoute un tour entier. Un exercice remplacé reste dans le tour.
- Un ou deux poids (`deux`) : pastille « 1 × » / « 2 × » à côté de « Poids », pour les haltères, les kettlebells, les poulies à deux poignées (`poignees`) et les exercices créés sans barre. Le poids noté est celui d'un seul haltère ; seul le volume compte les deux. Compté par jambe : deux jambes et deux haltères, donc × 4. Compté par bras : chaque bras porte le sien, donc × 2 seulement.
- − et + changent un poids de 0,5 kg ; doigt maintenu, kilo par kilo. Le saut de poids de la progression ne change pas.
- Nom d'un exercice créé : le crayon à côté de son titre. Il change aussi dans les séances faites et la séance en cours ; les courbes suivent l'identifiant.
- `src/donnees/anciennes/fit-app-0.18.json` : une sauvegarde fictive de l'ancienne app avec supersets et « 2 × », faite avec son code. Son format reste 10.
- Muscles (version 2.26.0, format 18) : une famille (`MUSCLES`), puis une partie facultative pour le dos et les épaules (`PRECISIONS`). « Avant-bras » est une nouvelle famille. Dans le catalogue, une partie s'écrit à la place de sa famille. Un exercice créé avec « Épaules » reste tel quel ; sa partie se dit plus tard dans ses options.
- La recherche comprend le nom, le muscle et son nom savant, sans accents ni majuscules ; le nom passe d'abord. Les avis de la semaine restent par famille, sans les avant-bras.
- 27 exercices de plus (version 2.27.0, format 19), avec leur mouvement 3D et leur dessin. Ils se choisissent à la main ou comme remplacement (`horsProposition`) : le programme proposé garde ses choix. Un test vérifie que rien ne manque à aucun et que chaque famille et chaque partie a au moins trois choix en salle. Mouvements vérifiés image par image, homme et femme, avec `outils/3d/film.py` ; le propriétaire a renoncé à les voir avant (29 décembre 2026).
- Poids : les dessins passent de 330 à 500 Ko par personnage, la 3D prend 18 Ko de plus. Rien ne change à l'ouverture : la 3D se charge toujours à la première séance guidée.
- « Hip thrust » reste un seul exercice, à la barre ou à la machine. La recherche le trouve aussi avec « hip raise » et « hip raisers ». Les autres noms anglais sont dans `AUTRES_NOMS`.
- Dips : le poids noté est celui du lest, vide sans lest.
- Programme d'essai de l'ancienne app (0.19, 19 exercices `perso-pret-…`) : `src/donnees/pret.ts` les relie aux vrais exercices à chaque lecture (sauvegarde, téléphone, synchronisation), dans les programmes, les séances faites et la séance ouverte. Séries, poids, dates et notes restent ; les noms deviennent ceux du catalogue. Les deux exercices des poignets sont dans « Avant-bras ». Un exercice créé à la main ne se transforme jamais.
- « Par muscle » (version 2.28.0) : dans « Nouvelle séance », « Ajouter » et « Remplacer », un corps de face et de dos remplace la rangée de muscles. On touche un muscle ou son nom ; la liste montre « Vise ce muscle », puis « L'aide ». Le muscle le plus proche du doigt est pris, à 24 px près. Pour le dos et les épaules, le toucher donne la famille, puis trois boutons précisent. Le choix reste écrit au-dessus de la liste, avec une croix ; il se combine avec la recherche et le matériel, et les exercices cochés restent cochés.
- Le corps est neutre, sans les couleurs de la personne, pour ne pas le confondre avec la page Gênes. Images et contours : `python3 outils/dessins/muscles.py`, qui écrit `src/corps-muscles.ts`. À refaire si une famille ou une partie change ; un test vérifie que toutes s'y trouvent.
- Planning à la date (version 2.29.0, format 20), dans `src/donnees/semaine.ts`. Un programme a `plan` (ce qui revient chaque semaine, comme avant), `dates` (prévu une fois) et `exceptions` (une seule semaine d'une case : déplacée, sautée ou enlevée). `prevusSemaine` en fait la liste des jours ; tout l'affichage passe par elle, jamais par `plan` directement.
- Une date s'écrit AAAA-MM-JJ : un jour du calendrier, le même en voyage et au changement d'heure. Une exception porte la date du lundi de sa semaine : elle reste juste si la case change de jour.
- Les semaines déjà posées continuent à l'identique, sans question. Un jour sauté avant cette version passe tout seul dans le programme. Tout se synchronise avec le programme ; le planning ne se montre jamais aux amis (test).
- La même chose, une seule fois par jour. Jusqu'à un an d'avance, 300 dates et exceptions au plus par programme : sa fiche reste sous la limite du serveur. Les vieilles dates s'en vont au bout de huit semaines ; les séances faites restent dans l'historique.
- Semaine tenue : les jours de séance prévus cette semaine-là. Un jour enlevé ou déplacé dans une autre semaine ne compte plus, un jour sauté compte toujours. Chaque séance faite garde le nombre de jours prévus à ce moment : les points gagnés ne bougent plus.
- « La faire », pour une séance d'une semaine passée, la ramène d'abord à aujourd'hui ; dans la même semaine, elle compte pour son jour prévu.
- Écran : la bande montre la date, on change de semaine par les flèches ou en balayant. Toucher un jour ouvre le même panneau dans la semaine et dans le mois. « Déplacer » et « Enlever » demandent « Seulement ce jour » ou « Toutes les semaines » pour ce qui revient. La carte « Pas fait lundi » ouvre ce panneau.
- Drop set (version 2.30.0, format 21) : `drop` dans la ligne du programme (une ou deux baisses, après la dernière série ou après chacune), `baisses` dans une série faite. Réglé exercice par exercice, dans sa page, jamais pour toute la séance : il sert surtout à finir. Seulement pour un exercice compté en répétitions, avec un poids, hors atelier Hyrox.
- Poids d'une baisse = poids du palier d'avant × 0,8, arrondi au demi-kilo, toujours plus léger ; il reste modifiable et la suivante repart du poids vraiment pris. Répétitions proposées : celles de la dernière fois, sinon le minimum.
- Pendant la séance (`baisse` dans la séance ouverte) : la série est notée d'abord, puis « Baisse à 16 kg » s'affiche sans repos ; en Guidé, 8 secondes pour changer de poids. « Passer la baisse » mène au repos. Dans un superset, les baisses se font avant l'exercice suivant. Au repos, les répétitions de chaque palier se corrigent l'une sous l'autre ; « Refaire » ne remet que la dernière baisse. Dans l'historique, chaque palier se corrige ou s'enlève.
- Calculs : les baisses comptent dans le volume et la durée. Les records, la force estimée, la progression, les points et les trophées ne regardent que la série ; un drop set y vaut une série.
- Supersets, après le premier essai du propriétaire (version 2.32.0, format 22) : les répétitions se notent après chaque exercice, plus seulement au repos. La série qu'on vient de finir reste en haut de l'écran de l'exercice suivant (`justeAvant`), avec ses baisses s'il y en a ; toucher à côté ne valide pas la série en cours. Au repos, tout le tour se corrige encore, avec les étoiles et la note.
- Temps pour changer d'exercice dans un superset, en Guidé (`entre`, en secondes) : de 5 s à 2 min, 15 s au départ au lieu de 8. Il est à côté de « Repos du tour », commun au superset, chaque superset a le sien. Noter les répétitions pendant ce temps laisse toujours au moins 8 secondes. Les autres préparations restent à 8 secondes, baisse d'un drop set comprise.
- Vérification du 29 décembre 2026 : le programme en exemple (26 exercices, 12 supersets, un drop set) se recrée sans créer un seul exercice, avec des poids fictifs et six dates choisies, en 209 touchers et 436 signes. Sans les poids, 101 touchers. Compter une dizaine de minutes à la main (estimation, pas encore mesurée avec une personne).
- Les sauvegardes de l'ancienne app (0.18 et 0.19) se restaurent dans l'app avec leurs supersets, « 2 × », séries et séances. Le serveur rend les nouveaux champs sans les changer. Sa limite par fiche passe de 100 000 à 200 000 signes : le plus gros programme possible, toutes options et 300 dates comprises, en fait 170 000 (test).

À savoir pour la suite :
- E : `Ligne.kg` est réservé à Hyrox, et `conseiller()` rend null quand il est rempli. Le poids choisi a son propre champ, `poids`, et l'ordre des valeurs proposées est noté dans « Valeurs préremplies ».
- G et H : ne jamais donner les gênes au coach sans un accord à part.
- Changer d'adresse, c'est une nouvelle app pour le téléphone : les données et la connexion ne suivent pas. Le passage se fait par fichier ou par la synchronisation.
- Adresse `fit.chelmu.ch` (29 décembre 2026) : « Custom domain » dans GitHub (Settings, Pages) et un CNAME `fit` vers `chelmuadrian-cloud.github.io` chez Infomaniak. GitHub renvoie l'ancienne adresse vers la nouvelle, liens d'invitation compris. Si le site GitHub Pages est un jour arrêté, enlever aussi le CNAME : sinon, quelqu'un d'autre pourrait se servir de l'adresse.
- Décidé avec le propriétaire (29 décembre 2026) : l'app est libre et entière sans compte ; « Ma ville » et la synchronisation demandent un compte ; un compte se crée seulement avec une invitation, une par personne. Un compte sans invitation est dans les idées, pas pour maintenant.
- Clé d'accès (version 2.35.0) : « Me connecter » dans Compte, avec l'empreinte, le visage ou le code du téléphone. Le téléphone garde la clé et signe une question du serveur ; le serveur n'a que la partie publique, vérifie l'adresse, la personne reconnue et la signature, et efface la question avant de vérifier. Dix clés au plus par compte, dix échecs par heure et par réseau. À la création, aucune signature n'est vérifiée : le jeton du compte suffit.
- À l'inscription, la personne choisit son surnom, puis l'app propose la clé. Le code de secours est toujours créé en même temps : si la clé est refusée, il est là ; sinon il reste « À garder » dans Compte, « Connexion », sans insister. Un nouveau code déconnecte les autres téléphones mais n'enlève pas les clés : elles s'enlèvent une par une au même endroit.
- Code de secours (demande du propriétaire) : l'écran dit de faire une capture, avec « Fit App, code de secours » et la date dessus. Le serveur retient le jour où la personne a dit l'avoir gardé (`note_le`) ; plus tard, l'app dit de chercher dans les captures de ce jour-là. Pas d'autre avertissement.
- Sauvegarde (version 2.37.0) : une seule ligne dans « Mon profil ». « Envoyer » ouvre le menu Partager avec un fichier à lire ; « Télécharger pour lire » (Excel) et « pour restaurer » (JSON) ; « Restaurer ». Avec un compte à jour, le panneau le dit : le fichier est un plus.
- Fichier Excel : « Séances », « Séries », « Sport », « Programmes », « Progrès » et « À lire », qui donne les formules. Dates et kilos dans le bon format, titres fixes, filtres. Écrit par l'app, sans bibliothèque ; vérifié avec LibreOffice et openpyxl. Ni âge, ni taille, ni pesées, ni gênes : il peut partir par mail. L'échauffement n'y est pas, il ne compte nulle part.
- Une app web ne joint pas un fichier à un mail toute seule : elle passe par le menu Partager. Android n'y accepte pas un fichier Excel depuis une app web, mais accepte un CSV : l'app l'envoie à la place et le dit. Sans menu, le fichier se télécharge.
- Lien d'invitation (version 2.36.0, décision du propriétaire : un lien, une personne) : « Inviter » crée le lien, l'envoie par le menu Partager ou le montre en QR code. La personne voit qui l'invite, choisit son surnom, accepte « Tes données », crée son compte puis sa clé, et les deux se voient. Rien à remplir pour inviter : dans la ville, le lien en attente montre son jour. Quatorze jours, dix en attente, annulable. Un message d'avant, avec un code, marche encore : « J'ai reçu un lien » accepte un lien, un message ou un code.
- Le code est après le # : le site ne le reçoit pas, et l'aperçu d'une messagerie n'use pas le lien. Regarder un lien ne l'use pas ; un lien mort compte comme un code faux. Le secret `CODE_ADMIN` s'ouvre au même endroit : « J'ai une invitation ».
- La ville s'ouvre aussi à quelqu'un qui a un compte mais pas encore de profil : il voit les autres, et eux voient seulement son surnom.
- L'app demande aux moteurs de recherche de ne pas l'afficher (`noindex`) : on la trouve par son adresse ou par un lien.
- iPhone : le lien s'ouvre dans Safari, qui ne partage rien avec l'app installée. Après l'inscription, la page dit d'installer l'app puis de toucher « Me connecter ». Si l'app est déjà installée : « J'ai déjà un compte » dit où coller le lien.
- « Tes données » parle de la clé ; `ACCORD` reste à 3 : elle ne part que si la personne la crée.
- Essai de la clé d'accès (version 2.34.0) : un panneau dans Compte, avec ou sans compte, pour savoir si le visage ou l'empreinte marche aussi dans l'app installée sur iPhone. Rien ne part et rien ne s'écrit dans les données (un test le vérifie) ; le compte ne change pas. Il montre le début du numéro de la clé : le même à la création et ensuite, c'est la même clé. Une seule personne fictive : refaire la clé remplace la précédente. À retirer après l'essai : `src/compte/essai-cle.ts` et son test, `src/ecrans/EssaiCle.tsx`, deux lignes et un panneau dans `Compte.tsx` (`moi/compte/essai`), trois lignes à la fin de `style.css`. Les clés sont liées à `fit.chelmu.ch` : une autre adresse demanderait d'en refaire.
- L'app installée depuis l'ancienne adresse s'ouvre encore hors ligne, avec ses données, mais ne reçoit plus de mises à jour. Le serveur l'accepte encore (`ORIGINES`) : elle peut finir d'envoyer ses séances. Passage essayé en entier avec le vrai serveur local : par fichier puis « Réunir », ou par le code de secours seul, sans perte ni doublon. Seules les gênes demandent le fichier, car elles ne vont jamais sur le serveur.

## Étapes de fit-app (version 1)
| N° | Contenu | État |
| --- | --- | --- |
| 1 | Socle : 4 écrans, installation, hors ligne, publication | en ligne |
| 2 | Les 5 questions (objectif, niveau, lieu et matériel, jours, durée) et la sauvegarde JSON | en ligne |
| 3 | Exercices et programme : proposition prête, puis tout est modifiable | en ligne |
| 4 | Séance en mode Libre : poids, répétitions, repos, bips | en ligne |
| 5 | Séance en mode Guidé avec le personnage 3D | en ligne |
| 6 | Historique modifiable et progrès (charge, volume, records) | en ligne |
| 7 | Progression : charge proposée, reprise après une absence, bilan tous les deux mois | en ligne |
| 8 | Salle : points, étoiles, boutique | en ligne |
| 9 | Mur des champions | en ligne |
| 10 | Animations : squat barre, développé couché, soulevé de terre, tractions, rowing haltères, fentes | en ligne |
| 11 | Les 46 exercices du catalogue animés, durées et distances comprises | en ligne |
| 12 | Retouches selon les retours | en ligne |
| 13 | Machines à la maison, cardio en minutes, semaine type, jour raté, mois, séances sur mesure | en ligne |
| 14 | Plusieurs programmes, semaine dans Ma salle, salle tournante, trois objectifs | en ligne |
| 15 | Interface refaite : barre fixe, retour partout, panneaux, contours, moins de texte, police Inter | en ligne |
| 16 | Programme Hyrox (libre ou avec une date, paliers) et dessins des 53 exercices | en ligne |
| 17 | Course Hyrox complète, chronométrée étape par étape | en ligne |
| 18 | Poids dans le programme ; âge, taille et poids dans le personnage ; courbe du poids par semaine, mois et année | à essayer |

Exercices animés : squat haltères, squat au poids du corps, pompes, gainage. Les autres s'ajoutent par petits groupes.

## Décisions reprises de fit-app
- 4 écrans : Ma salle, Programme, Progrès, Moi.
- Interface refaite (demande du 28 décembre 2026, étape 15) : règles dans CLAUDE.md, « Interface ». Le chemin : la liste des programmes, puis un programme, puis une séance. Le bouton jaune du programme lance la séance du jour ; une autre séance se lance en l'ouvrant. Changé deux fois le 29 décembre 2026.
- Une question par écran (version 2.43.0). La page unique de la version 2.41.0, avec des programmes à ouvrir et à suivre, créait la confusion : deux calendriers, « ouvert » et « suivi », et des lettres (A, B, C) qui changeaient de sens d'un programme à l'autre. Décidé avec le propriétaire, sur dessins :
  - « Ma salle » dit quand : c'est le seul calendrier de la salle. Une haltère : prévu ; un cœur : cardio seul ; une coche : fait. Dessous, ce qu'il y a aujourd'hui, puis « Commencer », ou « Pas fait lundi », ou la prochaine séance. Toucher un jour pour prévoir ou déplacer. « Voir le mois » est sous le titre.
  - « Programme » dit quoi : seulement le programme en cours, ses séances et leurs jours. Pas de bouton jaune.
  - Une liste déroulante en haut pour changer. Toucher un programme le choisit tout de suite, avec « Annuler ». Un programme qu'on crée ou qu'on copie devient celui en cours. On ne regarde donc jamais un programme qu'on ne fait pas. Touche longue pour enlever.
- Renommer (version 2.44.0, format 24) : chaque exercice, de l'app ou créé, avec le crayon de son panneau. Le nom change partout, séances faites comprises ; poids, séries et dates ne bougent pas. Effacer tout le nom remet celui de l'app. La recherche trouve les deux noms. Les amis voient toujours le nom de l'app.
- Appui long (version 2.44.0, demande du propriétaire) : rien ne se sélectionne ni ne se copie, sauf dans « Tes données » et là où l'on écrit, pour pouvoir coller un code. Les boutons « Copier » (code de secours, avis) restent.
- La grande page d'un exercice (version 2.45.0, maquette validée par le propriétaire) : tous les réglages sur un seul écran, `src/ecrans/UnExercice.tsx`, à la place de trois panneaux et de l'écran « Superset ». Le poids de chaque série est sur deux colonnes ; changer la première change toutes les autres, qui gardent leur écart. Chaque réglage est gardé tout de suite ; « Valider », jaune, en bas, ferme la page. Rien ne défile en 385 × 752 jusqu'à 10 séries, ou 6 tours en superset, tout réglé. Jusqu'à 370 px de large : une colonne, et la page défile.
- Un exercice peut revenir dans la même séance (`place` dans la ligne et dans la séance faite, format 25). Demande du propriétaire : squat et développé couché au début, puis les deux en superset à la fin. Le premier garde la mémoire commune, comme partout ailleurs ; celui qui revient a la sienne, pour que son poids léger ne fasse pas baisser le lourd. Il part du même poids. Progrès réunit les deux, les amis le voient une fois. Une copie du programme garde les places.
- Ajouter en superset (version 2.45.0) : deux ou trois exercices cochés, « À la suite » ou « En superset » (2 tours, 1 minute de repos, à changer). Depuis un exercice, « Superset » montre d'abord ceux de la séance : « Le déplacer ici » ou « En mettre un autre ».
- Hyrox (`src/donnees/hyrox.ts`, validé le 28 décembre 2026) : dans le +, une troisième entrée. Libre ou avec une date, Femmes ou Hommes, Open ou Pro, 2 à 6 jours. Ordre, distances et charges viennent de hyrox.com (« The Fitness Race », relu le 28 décembre 2026) : à revérifier à chaque saison. Le nom seulement, aucun logo.
- Semaine Hyrox : « Force », « Ateliers » (les 8, avec repos), « Course et ateliers » (quatre ateliers enchaînés sans repos, chacun après une course), et de la course facile. Jamais les mêmes muscles deux jours de suite. La course complète n'en fait pas partie : une fois par mois environ, à l'étape 17.
- Paliers Hyrox : la moitié des distances, les trois quarts, le tout en deux fois, les distances officielles. L'app propose, la personne touche « Passer ». Libre : après deux séances « Ateliers » complètes et pas « dures ». Avec une date : la montée est répartie jusqu'à la course, un palier par semaine au plus, puis la dernière semaine revient à la moitié.
- Charge officielle (`kg` d'une ligne) : proposée la première fois, puis c'est le dernier poids noté. Une distance fixe est toujours celle du programme, pas celle de la dernière séance.
- Hyrox à la maison : chaque atelier sans son matériel a un remplaçant (`sinon`), écrit « Chez toi ». Qui a « Hyrox » comme but dans Moi ne voit que cette proposition.
- Course complète (`src/donnees/course.ts`, `src/ecrans/CourseHyrox.tsx`) : dans le programme Hyrox, à part de la semaine. 16 étapes, décompte de 10 secondes, puis un chrono qui ne s'arrête jamais : quitter l'écran ou fermer l'app ne l'arrête pas. Un seul bouton, « Étape finie » ; un double toucher ne compte qu'une fois et « Revenir à l'étape d'avant » corrige sans perdre de temps. Arrêter demande une confirmation et peut garder les étapes faites.
- Temps d'une étape = heure de sa fin − heure de la fin d'avant, donc changement de place compris. Par km = total à pied ÷ kilomètres faits.
- On compare seulement des courses finies de la même catégorie, et les courses « maison » entre elles. Elle est gardée comme une séance (`course` dans la fiche), rapporte les points d'une séance, avec un seul record possible : le temps. Elle compte pour « Course et ateliers » dans la semaine, et le coach ne s'en sert pas.
- Dessins (`src/dessins.ts`, `outils/dessins/`) : tirés des mouvements 3D, donc un nouveau mouvement donne son dessin. Rond clair, même tenue pour tous, le personnage du profil. Un exercice créé par la personne reçoit une haltère.
- Retour (`src/navigation.ts`) : le bouton de l'app et celui du téléphone font la même chose. On retrouve la liste là où on l'avait laissée. Toucher l'onglet où l'on est ramène à son début.
- Quitter l'écran d'une séance la met en pause. La barre « Séance en cours » au-dessus du menu la reprend en un geste ; une série guidée coupée au milieu repart de sa préparation.
- Les objectifs chiffrés sont dans Progrès (là où on les suit) ; Moi garde les réponses aux questions et la sauvegarde. Le rythme du mode Guidé se règle au moment de commencer.
- Enseigne : une image (`public/3d/enseigne.webp`, faite par `outils/3d/enseigne.py`), pour garder sa police sur tous les téléphones.
- Le programme se crée en 5 questions, puis tout est réglable (jours, exercices, séries, repos, bips).
- Partage des rôles (28 décembre 2026) : on regarde dans Ma salle (3D et semaine), on agit dans Programme. Changé le 29 décembre 2026 (version 2.40.0) : la séance du jour se lance aussi depuis l'accueil, avec « Commencer » dans le cadre du calendrier. Il n'est là qu'aujourd'hui, tant qu'il reste quelque chose à faire et sans séance en cours. Le cadre garde la même taille avec ou sans lui. Sur un écran très bas, il se met à côté du texte. Le bouton du bas de « Programme » reste.
- Programmes : dix au plus, un seul utilisé. Le premier créé l'est tout de suite, les suivants quand on le demande. Mettre un programme de côté n'efface rien. Changer de programme ne rend pas « pas faits » les jours d'avant. Une copie a ses propres identifiants. Chaque geste est enregistré tout de suite, sans message.
- Le programme d'avant la version 0.13 devient « Mon programme ». L'app ne propose plus d'en refaire un quand le profil change : on en crée un nouveau à côté.
- Semaine en sept cases : une lettre par séance (dans l'ordre du programme), un symbole pour le cardio, le détail du jour dessous.
- Objectifs (`src/donnees/objectifs.ts`) : trois à la fois au début, sans limite depuis la version 2.7.0, choisis dans une liste (force, sans poids, cardio en minutes ou en km, poids du corps). Part faite = (aujourd'hui − départ) ÷ (cible − départ). Avis sans blocage si l'exercice n'est pas dans le programme utilisé, ou si la cible dépasse de plus de 30 % le meilleur résultat.
- Poids du corps : une pesée par jour, étape de 10 % au plus à la fois. Ni points, ni trophée, jamais dans l'image à partager.
- Salle tournante (`tourner` dans `guide.js`) : de −18° à +65°, au-delà on verrait derrière les murs. Arrêt souple aux deux bouts, élan au lâcher (sauf mouvement réduit). Rien n'est calculé au repos. L'image fixe s'affiche d'abord et reste si la 3D ne marche pas. Tout geste se teste avec un vrai toucher, pas seulement à la souris : la version 0.13.0 tournait à la souris mais pas au doigt.
- Semaine type (`src/donnees/semaine.ts`), validée le 28 décembre 2026 : on crée d'abord ses séances, puis on les pose sur les jours. La semaine se répète ; le mois sert seulement à regarder. Deux entrées : « Proposé pour moi » (séances déjà placées) ou « Vide ».
- Jour raté : « La faire » ou « La sauter ». La semaine ne se décale jamais. Une séance faite un autre jour de la même semaine compte. Le cardio d'hier n'est pas réclamé.
- Cardio : séparé des séances, une machine et une durée (5 à 180 min), distance facultative. Gardé comme une séance d'un exercice (`seance: 'cardio'`). Il continue si le téléphone se met en veille. Seul le bouton « Arrêter » l'arrête.
- Points du cardio : 5 par jour, à partir de 10 minutes. Il ne compte ni comme séance de la semaine ni pour les trophées de séances ; si la semaine n'est faite que de cardio, elle se gagne avec le cardio.
- Semaine tenue : le nombre de jours de séance posés (sinon la réponse du profil).
- Récupération : un avis si un muscle est travaillé deux jours de suite par des séances (abdos à part) ou s'il n'y a aucun jour libre. Rien n'est bloqué.
- Un programme d'avant la version 0.12 garde ses séances ; la semaine est vide et « Placer les séances pour moi » la remplit.
- Rameur, SkiErg et course existent en mètres (Hyrox) et à la durée (cardio), avec deux identifiants : les courbes ne mélangent pas mètres et minutes.
- Questions : une par écran, retour possible, tout se modifie dans Moi. Le prénom n'est pas demandé. Le personnage (femme ou homme) se choisit à la fin.
- Progression (`src/donnees/coach.ts`) : haut de la fourchette à toutes les séries prévues = +2,5 kg (haltères +1, kettlebell +2). Après « dur » : même poids. Deux séances de suite avec au moins la moitié des séries sous le minimum = −10 %. Sans aucune séance pendant 2 semaines = −10 %, 4 semaines = −20 %, arrondi au saut de poids. Sans poids : +1 répétition (+5 s), puis variante plus dure. La raison s'affiche, tout reste modifiable.
- Bilan : proposé 8 semaines après la première séance, puis après chaque réponse. Sa date reste sur le téléphone, hors sauvegarde.
- Points (`src/donnees/boutique.ts`) : recalculés depuis les séances, jamais enregistrés. 10 par séance, 1 par série, 10 par record (la première fois n'en est pas un), 20 par semaine tenue. Séance d'au moins 15 minutes et moitié des séries prévues, une seule par jour (la meilleure). Étoiles à 0, 300, 900, 2000 et 4000 points gagnés.
- Tout exercice du catalogue doit avoir son mouvement (un test le vérifie). Les mouvements plus simples sont dans `exercices.js` : deux poses clés ou plus, reliées au rythme des bips ; `con:1` si l'effort vient d'abord, `libre:1` pour une durée ou une distance. En mètres, le personnage bouge sans bips et la personne touche l'écran quand elle a fini.
- Mouvements avec matériel (`scene.js`) : `at` la répétition, `repos` la posture entre les séries, `prise` les étapes pour s'installer, `vue` le cadrage, `tire:1` si l'exercice commence par l'effort. Dans ce cas la note haute sonne au départ (`commenceParLEffort` dans `scene3d.ts`). Fentes : une répétition par jambe, en alternant.
- Trophées (`src/donnees/trophees.ts`) : recalculés depuis les séances qui rapportent des points, avec la date de la séance qui les donne. Le temps ne les retire jamais ; corriger ou supprimer une séance peut les changer. Seuls les buts précis atteints sont enregistrés, car le but peut changer ensuite.
- Partage : une image créée sur le téléphone (salle, chiffres, trophées), sans nom.
- Retours du 27 décembre 2026 (téléphone Android, 385 px de large) : Ma salle tient sur un écran (l'image prend la place qui reste) ; en Guidé, rien ne part avant « C'est parti » quand on choisit le premier poids ; bandeau de mise à jour plus petit ; « Tout effacer » dans Moi, avec écran de confirmation et sauvegarde proposée.
- Boutique : prix fixes, prix payé gardé avec l'achat. Un achat n'est jamais retiré, même à la restauration ; « Annuler » reste possible 15 secondes. Identifiants des articles : ne jamais les changer.
- Ma salle est une image refaite par la 3D après un achat, puis gardée sur le téléphone, hors sauvegarde (changer `VERSION_IMAGE` si la 3D de la salle change). Nouvel objet : une entrée dans `OBJETS` de `scene.js`, une dans `boutique.ts`, une image dans `public/boutique`.
- Sauvegarde : un fichier JSON (format 15 depuis la nouvelle boutique, 14 depuis « Mon sport », 13 depuis l'étape E, 12 depuis les avis sur les séries, 11 depuis les gênes, 10 depuis l'étape 18, les anciens se relisent). À la restauration, l'app montre le contenu et demande confirmation avant de remplacer.
- iPhone : l'app installée n'a pas les mêmes données que Safari. L'app conseille donc de l'installer avant de répondre.
- Repos par défaut, gros / petits exercices : force 3 min / 2 min, muscle 2 min / 1 min 15, forme 1 min 15 / 45 s, Hyrox selon l'épreuve / 45 s. Réglable pour le programme, pour un exercice, et pendant la séance (−15 s / +15 s).
- Séances proposées : 2 jours, corps entier A et B ; 3 jours, corps entier A, B, C pour un débutant, sinon Pousser, Tirer, Jambes ; 4 jours, Haut et Bas deux fois ; 5 jours, Pousser, Tirer, Jambes, Haut, Bas ; 6 jours, Pousser, Tirer, Jambes deux fois. Hyrox : une partie des séances devient « Course et ateliers ».
- Séries × répétitions, gros / petits exercices : force 4 × 4 à 6 / 3 × 8 à 10, muscle 3 × 8 à 12 / 3 × 10 à 15, forme 3 × 10 à 15 / 2 × 12 à 15, Hyrox 3 × 8 à 12 / 3 × 12 à 15. Débutant : une série de moins. Exercice sans poids à ajouter : 8 à 15 répétitions.
- Nombre d'exercices : 3 en 30 min, 5 en 45, 6 en 60, 8 en 75, moins si les repos sont longs.
- Durée estimée = 8 min d'échauffement + pour chaque exercice : séries × effort (3,5 s par répétition) + repos entre les séries + 2 min d'installation.
- Le message « Annuler » disparaissait parfois aussitôt, quand l'écran changeait juste après le geste : l'heure du message est maintenant notée tout de suite (2.6.0 ; fit-app a encore ce défaut).
- Une suppression ou un remplacement s'annule pendant 8 secondes, sans demande de confirmation.
- Les identifiants des exercices (`src/donnees/exercices.ts`) ne changent jamais.
- Séance : « Commencer » propose la séance qui suit la dernière faite, dans l'ordre du programme. Toucher l'écran termine la série et lance le repos.
- Poids dans le programme (`poids` d'une ligne, demande du 28 décembre 2026) : seulement si l'exercice se charge. L'écran montre toujours ce que la séance proposera (`poidsPropose`, un test compare les deux pour tous les exercices). `kg` reste réservé à la charge officielle Hyrox.
- Premier poids d'un exercice jamais fait (`DEPART` dans `coach.ts`) : une part du poids du corps, 80 kg comptés au plus, arrondie vers le bas. Ce sont des estimations prudentes, les mêmes pour tous ; la formule s'affiche, et en Guidé l'app attend « C'est parti ».
- Âge : facultatif, il avance tout seul sans date de naissance. Avant 18 ans et dès 65 ans : 10 à 15 répétitions dans un nouveau programme (repères de l'ACSM pour les jeunes, de la NSCA pour les plus de 65 ans) et un premier poids 30 % plus léger. Un programme déjà créé ne change pas.
- Taille : facultative. Elle ne change pas les séances ; elle évite un objectif de poids trop bas (18,5 kg par mètre carré, repère de l'OMS pour l'adulte). Avant 18 ans, pas d'objectif de perte de poids. Ce chiffre n'est jamais montré comme une note.
- Page « Poids » (`src/ecrans/Poids.tsx`) : une seule, ouverte depuis le personnage ou depuis l'objectif « Poids du corps ». Semaine, mois : un point par pesée ; année : la moyenne de chaque mois. L'échelle fait au moins 2 kg. Une pesée se corrige ou s'enlève.
- Écrans sur une page (retour du 28 décembre 2026) : une séance faite montre une ligne par exercice, ses séries s'ouvrent dans un panneau ; de même pour les pesées et les séances d'un exercice. Les 8 étapes Hyrox sont sur deux colonnes, sans dessin. Au-delà de 5 exercices, les lignes sont plus basses et une gêne se montre par une pastille.
- Un nombre impossible tapé à la main est ignoré, il ne devient plus le maximum. Un exercice mis à la place d'un atelier Hyrox ne garde plus sa charge officielle.
- Boutons − et + du poids : 1 kg par toucher, pour tous les exercices (demande du 28 décembre 2026). La charge proposée par la progression garde ses propres sauts (+2,5 kg à la barre).
- Valeurs préremplies : le poids de la série précédente du jour, sinon le poids choisi dans le programme s'il a été changé depuis la dernière fois, sinon la progression, sinon la dernière fois, sinon la charge officielle Hyrox, sinon un départ prudent ; les répétitions de la même série la dernière fois.
- Exercice en secondes : un toucher lance 5 s de mise en place, puis le chronomètre ; un autre l'arrête et note la durée.
- Bips du repos : à 10 s de la fin, puis 3, 2, 1 et la fin. Ils laissent jouer la musique ; sur iPhone, le mode silencieux les coupe.
- Écran de repos refait (retour du 28 décembre 2026) : « Continuer » passait pour un bouton d'enregistrement alors qu'il sautait la pause. Maintenant la carte dit « Série 1 » avec la coche verte, on corrige si besoin, et la suite part toute seule. En bas, trois gestes ensemble : −15 s, « Passer le repos », +15 s, pareils en Libre et en Guidé.
- La séance ouverte est enregistrée à chaque geste, avec des dates : le repos continue même si l'app se ferme.
- Remplacer pendant la séance ne vaut que pour ce jour-là. « Refaire la dernière série » corrige un toucher trop tôt.
- Mode Guidé : 8 s de préparation, un bip par répétition (3 s, réglable de 2 à 7 s), jusqu'au maximum prévu, puis le repos et la suite. Toucher l'écran arrête la série et note les répétitions terminées. Une distance (course) se termine toujours en touchant l'écran.
- Guidé : à la première série avec poids, l'app attend qu'on choisisse le poids. Si on quitte l'app pendant une série, elle se met en pause et la série recommence.
- three.js accepté le 27 décembre 2026.
- Progrès : la liste des séances et un suivi par exercice. Chaque série se corrige ou s'enlève, une séance se supprime ; « Annuler » reste 8 secondes.
- Courbes : poids le plus lourd, volume et force estimée ; sans poids, meilleure série et total. Force estimée = poids × (1 + répétitions ÷ 30), et le poids lui-même pour une seule répétition.
- But précis : la meilleure série faite (tractions, pompes, gainage) ou le poids le plus lourd soulevé (squat, développé couché, soulevé de terre).
- Volume = poids noté × répétitions. Durée : une absence de plus de 15 minutes ne compte que 15 minutes.
- Restaurer une sauvegarde remplace le profil et le programme, mais ajoute les séances sans en effacer.
- Base de données version 2 : fiches « seances ». Sauvegarde format 3.
- Progression : fourchette de répétitions (par exemple 8 à 12). Haut de la fourchette atteint partout : +2,5 kg proposés. Deux échecs de suite : allègement proposé. Sans matériel : plus de répétitions, puis une variante plus dure.
- Fin de séance : une question, « facile, juste ou dur ? ».
- Bips : validés le 27 décembre 2026. Mode Libre par défaut, mode Guidé au choix, voix en option.
- Le personnage est là dès le départ. Depuis la version 2.12, il est dans un décor en plein air et se modifie (voir « Mon personnage et la boutique »).
- Enseigne : deux fois plus grande sur la page Ma salle seulement (demande du 28 décembre 2026), au-dessus de la tête du personnage. Taille normale pendant les séances.
- Style du personnage 3D : il reste réaliste. Un essai en dessin animé a été montré le 28 décembre 2026 (même corps, mêmes mouvements) ; le propriétaire a choisi de ne rien changer.
- Personnage : il suit le déroulement de la séance. Peau mate, sans brillance.
- Salle : vide au départ. Les points viennent des séries réellement faites. Une séance trop rapide est gardée, sans points. Pas de hasard, pas d'argent réel, rien ne se perd.
- Pas de montre connectée.

## Journal
- 27 décembre 2026 : parcours utilisateur et rendu 3D validés, lancement du développement, étape 1.

- 27 décembre 2026 : étapes 1 à 12 en ligne.
- 28 décembre 2026 : étape 13, version 0.12.0, puis étape 14, version 0.13.0, puis étape 15, version 0.14.0, puis étape 16, version 0.15.0, puis étape 17, version 0.16.0, puis étape 18, version 0.17.0.
- 28 décembre 2026 : version 2, étape A, version 2.0.0, puis reprise de l'étape 17 de fit-app, version 2.1.0, puis étape B, version 2.2.0 (à brancher), puis reprise de l'étape 18 de fit-app, version 2.3.0, puis Cloudflare branché, version 2.4.0, puis étape C, version 2.5.0, puis changement de surnom, version 2.5.1, puis contrastes et écran de repos, version 2.5.2, puis page « Gênes », version 2.6.0, puis écrans sur une page, version 2.6.1, puis coche verte, avis sur les séries et objectifs sans limite, version 2.7.0, puis étape D, version 2.8.0, puis pages fixes et retours, version 2.9.0, puis étape E, version 2.10.0, puis « Mon sport », version 2.11.0, puis mon personnage et la boutique, version 2.12.0, puis les amis, version 2.13.0, puis la carte commune, version 2.14.0, puis « Soutenir l'app », version 2.15.0, puis « Mon profil » à la place de « Moi », version 2.15.1, puis une carte plus rapide, version 2.15.2, puis la ville ouverte à tous, version 2.15.3, puis la boutique à balayer et la légende des muscles, version 2.16.0.
- 29 décembre 2026 : lot 1. Touche longue, version 2.17.0, puis programmes et Hyrox, version 2.18.0, puis aperçu et couleurs des muscles, version 2.19.0, puis 24 sports et rendez-vous, version 2.20.0, puis « Ma ville », version 2.21.0, puis nom, logo et ouverture, version 2.22.0, puis les avis, version 2.23.0, puis les licences, version 2.24.0.
- 29 décembre 2026 : lot « Sur mesure ». Supersets, « 2 × », demi-kilo et nom, version 2.25.0, puis muscles précis, version 2.26.0, puis 27 exercices, version 2.27.0, puis choisir par muscle, version 2.28.0, puis planning à la date, version 2.29.0, puis drop set, version 2.30.0, puis la vérification finale, version 2.31.0, puis les répétitions après chaque exercice d'un superset et le temps pour en changer, version 2.32.0.
- 29 décembre 2026 : lot 2, l'adresse https://fit.chelmu.ch, version 2.33.0.
- 29 décembre 2026 : icônes jaunes après un rechargement, vues par le propriétaire, version 2.33.1.
- 29 décembre 2026 : essai de la clé d'accès, version 2.34.0.
- 29 décembre 2026 : lot 2, la clé d'accès et le code de secours daté, version 2.35.0, migration 0006 du serveur.
- 29 décembre 2026 : lot 2, le lien d'invitation, version 2.36.0.
- 29 décembre 2026 : lot 2, la sauvegarde et le fichier Excel, version 2.37.0.
- 29 décembre 2026 : lot 2, « Soutenir l'app » par le lien TWINT Pro, version 2.38.0.
- 29 décembre 2026 : « Soutenir l'app » en case de manga, version 2.39.0.
- 29 décembre 2026 : liste 3, l'accueil avec « Commencer », version 2.40.0.
- 29 décembre 2026 : liste 3, « Programme » sur une seule page, version 2.41.0.
- 29 décembre 2026 : liste 3, le calendrier de « Mon sport », version 2.42.0, format 23.
- 29 décembre 2026 : une question par écran, liste déroulante des programmes, version 2.43.0.
- 29 décembre 2026 : renommer chaque exercice, appui long sans « Copier », version 2.44.0, format 24.
- 29 décembre 2026 : la grande page d'un exercice, un exercice qui revient, ajouter en superset, version 2.45.0, format 25.

## Idées
- Un cardio en mode Libre affiche « 1200 secondes » avant de démarrer : « 20 min » serait plus lisible. Déjà le cas avant la version 2.75.
- « Pause » dans « Mon sport », du … au …, pour les vacances : ce qui revient chaque semaine s'arrête puis reprend. Le propriétaire a dit « pas maintenant » le 29 décembre 2026 ; ses règles sont écrites dans sa liste 3 du projet. À reprendre avec lui.
- Un compte sans invitation, avec un bouton pour l'ouvrir ou le fermer dans « Comptes ». Le propriétaire craint les inscriptions en masse : pas pour maintenant. Il faudrait d'abord une page qui dit qui gère les données.
- Courbe du temps total et de l'allure au kilomètre d'une course Hyrox à l'autre ; trophée pour une course finie.
- Compte à rebours pour un autre événement que Hyrox (semi-marathon, compétition).
- Expression du visage pendant l'effort.
- Réglage « forcer les bips » en mode silencieux (coupe la musique sur iPhone).
- Viser n'importe quel exercice du catalogue (goblet squat, presse…), pas seulement ceux de la liste des objectifs.
- À trancher par le propriétaire : une carte sous le brouillard qui se dévoile par l'effort, des coachs fictifs par lieu, d'autres gestes que « Bravo ».
- L'aperçu animé aussi dans « Remplacer », pendant une séance.
- D'autres lieux sur la carte : ski, ping-pong.
- En Guidé, un bouton pour partir plus tôt quand on est déjà prêt entre deux exercices d'un superset.
