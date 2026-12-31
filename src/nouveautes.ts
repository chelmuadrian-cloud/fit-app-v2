import { ESSAI, PREFIXE } from './identite'

/** Trois lignes au plus, courtes, dites du côté de la personne. La plus récente en premier. À compléter quand une publication change quelque chose de visible. */
export type Nouveaute = { version: string; lignes: [string, string?, string?] }
export const NOUVEAUTES: Nouveaute[] = [
  ...(ESSAI ? [{ version: '2.73.0', lignes: ['Chaque tour ajouté au bilan reprend tout le superset.', 'Après la première séance, démarre en un geste ou touche le mode pour le changer.', 'Pour une séance partielle, retrouve le nombre de séries faites dans le calendrier.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.72.0', lignes: ['« Proposé pour moi » vise la durée que tu as choisie.', 'En mode guidé, le calcul tient compte de ton tempo.', 'Tes programmes actuels restent inchangés.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.71.0', lignes: ['Touche le cœur sur la fiche pour ajouter un favori.', 'Le filtre apparaît dès ton premier favori.', 'Les exercices écartés sont de nouveau disponibles.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.70.0', lignes: ['Le crayon à côté du titre renomme ta séance.', 'Change l’ordre directement sous les exercices.', 'Tu peux aussi supprimer la séance depuis sa fiche.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.69.0', lignes: ['Ouvre Bilan IA depuis chaque onglet de Progrès.', 'Retrouve les actions sur la fiche de ton exercice.', 'Tu peux le remplacer ou l’enlever directement.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.68.1', lignes: ['Le crayon rond permet de modifier les noms.', 'Tu peux renommer un exercice depuis sa fiche.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.68.0', lignes: ['Progrès s’ouvre sur tes séances.', 'Retrouve « Bilan IA » en haut de Séances.', 'Un seul bouton pour ajouter un objectif.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.67.0', lignes: ['Vérifie tes réglages avant de créer avec une IA.', 'La validation met aussi ton profil à jour.', 'Le prompt est plus court et la réponse tient en texte simple.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.66.0', lignes: ['Analyse tes progrès avec une IA en bêta.', 'Tes mesures sont directement dans « Mon entraînement ».', 'Après une pesée, tu retrouves tes réglages.'] } satisfies Nouveaute] : []),
  ...(ESSAI ? [{ version: '2.65.0', lignes: ['Créer avec une IA est disponible en bêta.', 'Copie le prompt, puis colle la réponse dans Programme.', 'Vérifie les séances avant de les ajouter.'] } satisfies Nouveaute] : []),
  { version: '2.64.0', lignes: ['Tes objectifs restent ceux du programme.', 'Note ce que tu fais sans changer la suite.', 'Sur la fiche, tu choisis si tu appliques un conseil.'] },
  { version: '2.63.0', lignes: ['Retrouve tes exercices favoris.', 'Cherche par muscle et matériel, comme « dos haltères ».', 'Des repères pour tes premières séances.'] },
  { version: '2.62.0', lignes: ['Crée un programme depuis le haut de la page.', 'Les options sont à côté du programme choisi.', 'Tu décides quand augmenter la charge.'] },
  { version: '2.61.0', lignes: ['En guidé, le chrono suit la durée proposée.', 'Tes charges tiennent compte des étoiles et des gênes.', 'Le bilan compare ta première et ta dernière séance.'] },
  { version: '2.60.0', lignes: ['Choisis un seul nombre de répétitions.', 'Dans Options, règle les répétitions de chaque série.', 'Pendant le repos, ajuste le nombre réellement fait.'] },
  { version: '2.59.3', lignes: ['Sur l’accueil, tu vois le geste et le matériel en entier.', 'À vélo, le casque est mieux ajusté.'] },
  { version: '2.59.2', lignes: ['Sous la carte, les visages de tes amis sont alignés.', 'La carte se recharge plus vite quand tu reviens.'] },
  { version: '2.59.1', lignes: ['Ton personnage a un nouveau regard et un léger sourire.', 'La lumière fait ressortir les mèches et les nuances de la peau.', 'Tes vêtements et tes accessoires sont conservés.'] },
  { version: '2.58.0', lignes: ['Le paysage derrière ton personnage est net.', 'La boutique présente neuf articles redessinés.', 'Tes achats et tes couleurs sont conservés.'] },
  { version: '2.57.0', lignes: ['Ma ville passe à la lumière du soir.', 'Du chalet à la Sarine, découvre Fribourg et ses terrains rénovés.', 'La salle et la boutique donnent sur la vieille ville.'] },
  { version: '2.56.0', lignes: ['L’historique s’ouvre par groupes de 30 séances.', 'La durée en mode guidé inclut les transitions des supersets.', 'Ma ville retrouve une personne même quand la salle est pleine.'] },
  { version: '2.55.1', lignes: ['« Mettre à jour » affiche « Installation… » dès l’appui.', 'Le mur des animations d’exercices est sans logo.'] },
  { version: '2.55.0', lignes: ['La boutique garde le même décor dans tous les rayons.', 'Les dessins des exercices ont un fond transparent.', 'Ton portrait se prépare pendant l’ouverture.'] },
  { version: '2.54.1', lignes: ['Le paysage est aussi dégagé derrière les personnages.'] },
  { version: '2.54.0', lignes: ['Ma ville : la terrasse s’ouvre sur le paysage.','Un petit avion passe dans le ciel.'] },
  { version: '2.53.0', lignes: ['Le jour choisi ressort sur le calendrier de la salle et du sport.', 'Les exercices et les réglages sont plus faciles à parcourir.', 'En boutique, repère les prix et les articles portés.'] },
  { version: '2.52.0', lignes: ['Ton personnage en pied et ses réglages sur une seule page.', 'Choisis ta coiffure dans une liste.', 'Les mentions figurent au bas de Mon profil.'] },
  { version: '2.51.0', lignes: ['Vois ton personnage en pied et essaie tes habits de près.', 'Choisis parmi sept couleurs de cheveux.', 'Retrouve « Données et confidentialité » dans Mon profil.'] },
  { version: '2.50.0', lignes: ['Les réglages essentiels sont sur la fiche de l’exercice.', 'Personnalise les poids par série, les options et le superset.', 'Chaque changement est gardé. Terminé ferme la fiche.'] },
  { version: '2.49.0', lignes: ['Planning pour prévoir, Historique pour retrouver tes séances.', 'Touche la durée pour saisir les minutes exactes.', 'Sur le mois, affiche la salle, le sport ou les deux.'] },
  { version: '2.48.0', lignes: ['Le planning et le profil gardent leurs boutons à portée de main.', 'Tu peux ouvrir les mesures facultatives quand tu en as besoin.'] },
  { version: '2.47.0', lignes: ['Retour retrouve le jour, la liste ou la fiche que tu consultais.', 'Une fois ton profil créé, les questions ne reviennent plus.'] },
  { version: '2.46.0', lignes: ['Ma salle affiche tes séances au jour où tu les as faites.', 'Une séance décalée reste indiquée à la date prévue.'] },
  { version: '2.45.0', lignes: ['Un exercice : tous ses réglages sur un seul écran.', 'Il peut revenir dans la séance, avec son propre poids.', 'Coche deux exercices, puis « En superset ».'] },
  { version: '2.44.0', lignes: ['Ma salle : un seul calendrier, et ta prochaine séance dessous.', 'Programme : une liste déroulante pour choisir, puis tes séances.', 'Renomme n’importe quel exercice avec le crayon.'] },
  { version: '2.43.0', lignes: ['Ma salle : un seul calendrier, et ta prochaine séance dessous.', 'Programme : une liste déroulante pour choisir, puis tes séances.'] },
  { version: '2.42.0', lignes: ['Mon sport : prévois un match à sa date, enlève un seul vendredi.', 'Programme : tout est sur une seule page.', 'Ta séance du jour se lance depuis l’accueil.'] },
  { version: '2.41.0', lignes: ['Programme : tout est sur une seule page.', 'Celui que tu suis est déjà ouvert, touche un autre pour l’ouvrir.', 'Ta séance du jour se lance aussi depuis l’accueil.'] },
  { version: '2.40.0', lignes: ['Ta séance du jour se lance depuis l’accueil.', 'Le bouton « Commencer » est là seulement quand il faut.'] },
  { version: '2.39.0', lignes: ['Un costaud te dit merci dans « Soutenir l’app ».', 'C’est dans Mon profil, tout en bas, et ça reste libre.'] },
  { version: '2.38.0', lignes: ['« Soutenir l’app » ouvre TWINT d’un toucher.', 'C’est dans Mon profil, tout en bas, et ça reste libre.'] },
  { version: '2.37.0', lignes: ['Une clé pour ton compte : ton empreinte ou ton visage suffit.', 'Inviter : un lien à envoyer, ou un code à faire scanner.', 'Tes séances dans Excel : Mon profil, « Sauvegarde ».'] },
  { version: '2.31.0', lignes: ['Supersets, drop set et 27 exercices de plus.', 'Choisis un muscle sur le corps, de face ou de dos.', 'Prévois à la date : une fois, ou chaque semaine.'] },
  { version: '2.24.0', lignes: ['Touche le dessin d’un exercice : le mouvement s’anime.', '24 sports, et une touche longue pour enlever une ligne.', 'Une idée ? La bulle en haut de « Mon profil » est là pour ça.'] },
  { version: '2.16.0', lignes: ['Boutique : balaie de côté pour voir tous les articles.', 'Séance guidée : une légende dit les couleurs des muscles.', 'Mes amis : la ville s’ouvre, même quand tu es seul.'] },
  { version: '2.15.3', lignes: ['La ville s’ouvre dès le premier jour, même seul.', 'Touche « Mes amis » : tu y es déjà.', 'Tes amis t’y rejoignent avec une invitation.'] },
  { version: '2.15.2', lignes: ['La carte de tes amis s’ouvre plus vite.', 'Zoome et dézoome : elle reste entière.', '« Moi », en bas à droite, s’appelle « Mon profil ».'] },
  { version: '2.15.1', lignes: ['En bas à droite : « Moi » devient « Mon profil ».', 'Ton but, ton niveau et tes jours : « Mon entraînement ».'] },
  { version: '2.15.0', lignes: ['Aider l’app à vivre ? « Soutenir l’app », dans Mon profil.', 'C’est libre, et rien ne change dans l’app.'] },
  { version: '2.14.0', lignes: ['« Mes amis » devient une carte de Fribourg.', 'Chacun est là où il a fait sa dernière séance.', 'Sept jours sans séance ? Direction le canapé.'] },
  { version: '2.13.0', lignes: ['En haut de l’accueil : « Mes amis ».', 'Invite par WhatsApp : vous vous voyez si vous dites oui.', 'Un ami s’est entraîné ? Dis-lui bravo.'] },
  { version: '2.12.0', lignes: ['Ton personnage : peau, cheveux et coiffure, dans Mon profil.', 'Une boutique toute neuve : 40 articles, à essayer d’abord.', 'Tes anciens achats sont oubliés, tes points sont revenus.'] },
  { version: '2.11.0', lignes: ['Touche le titre « Ma salle » : tu peux passer à « Mon sport ».', 'Basket, foot, course, vélo… : une séance en trois touches.', 'Tes heures de sport rapportent des points et des trophées.'] },
  { version: '2.10.0', lignes: ['Un échauffement avant l’exercice, qui ne compte pas.', 'Un poids par série, ou un compte par jambe ou par bras.', 'C’est dans Programme : un exercice, puis « Options ».'] },
  { version: '2.9.0', lignes: ['Mode Guidé : une répétition peut durer jusqu’à 7 secondes.', 'Les longues listes défilent dans leur cadre.', 'Avec un compte, ton surnom remplace « Moi » dans le menu.'] },
  { version: '2.8.0', lignes: ['Après une série : la difficulté en étoiles, et une note.', 'Autant d’objectifs que tu veux, dans Progrès.', 'Un vu vert confirme chaque changement.'] },
]

const CLE = `${PREFIXE}nouveautes`
export const comparerVersions = (a: string, b: string): number => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0)
  return 0
}
/** Une fois par nouveauté, et jamais à quelqu'un qui découvre l'app : pour lui, tout est neuf. */
export const aMontrer = (vue: string | null, connu: boolean, l = NOUVEAUTES): Nouveaute | null =>
  !connu || !l.length || (vue !== null && comparerVersions(vue, l[0].version) >= 0) ? null : l[0]

// si le téléphone refuse de le retenir, la carte revient à la prochaine ouverture : sans gravité
export const derniereVue = (): string | null => { try { return localStorage.getItem(CLE) } catch { return null } }
export const noterVue = () => { try { localStorage.setItem(CLE, NOUVEAUTES[0].version) } catch { /* sans gravité */ } }
