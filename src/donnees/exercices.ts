import { MATERIEL, type Profil } from './profil'

export const MUSCLES = {
  pectoraux: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps',
  avantbras: 'Avant-bras', abdos: 'Abdos', fessiers: 'Fessiers', cuisses: 'Cuisses', ischios: 'Ischios', mollets: 'Mollets',
} as const
export type Muscle = keyof typeof MUSCLES
/** Une partie d'une famille, facultative. Ne jamais renommer ni enlever une clé, ici ou dans MUSCLES : les exercices créés s'en servent. */
export const PRECISIONS = {
  dorsaux: { nom: 'Dorsaux', de: 'dos' }, trapezes: { nom: 'Trapèzes', de: 'dos' }, lombaires: { nom: 'Lombaires', de: 'dos' },
  'epaule-avant': { nom: 'Avant', de: 'epaules' }, 'epaule-cote': { nom: 'Côté', de: 'epaules' }, 'epaule-arriere': { nom: 'Arrière', de: 'epaules' },
} as const satisfies Record<string, { nom: string; de: Muscle }>
export type Precision = keyof typeof PRECISIONS
export const precisionsDe = (m: Muscle): Precision[] => (Object.keys(PRECISIONS) as Precision[]).filter((p) => PRECISIONS[p].de === m)
/** Les avis de la semaine (récupération, jamais travaillés) n'en parlent pas : ils travaillent déjà dans tout ce qu'on tient. */
export const SANS_AVIS: Muscle[] = ['avantbras']
/** Les noms savants, et d'autres mots courants, pour la recherche seulement. */
const AUTRES_MOTS: Record<Muscle | Precision, string> = {
  pectoraux: 'grand pectoral pecs poitrine', dos: '', epaules: 'deltoides', biceps: 'bras', triceps: 'bras', avantbras: 'avant bras flechisseurs extenseurs poignet brachioradial',
  abdos: 'abdominaux grand droit obliques transverse ventre gainage', fessiers: 'grand fessier moyen fesses', cuisses: 'quadriceps quadris jambes', ischios: 'ischio-jambiers arriere cuisse jambes', mollets: 'gastrocnemiens jumeaux soleaire jambes',
  dorsaux: 'grand dorsal', trapezes: 'trapeze rhomboides haut du dos', lombaires: 'erecteurs du rachis spinaux bas du dos',
  'epaule-avant': 'deltoide anterieur devant', 'epaule-cote': 'deltoide lateral moyen cotes', 'epaule-arriere': 'deltoide posterieur derriere',
}
type Mat = keyof typeof MATERIEL
export type Unite = 'rep' | 's' | 'm'
/** Le rôle sert à composer les séances et à trouver un équivalent. */
export type Role =
  | 'genoux' | 'fente' | 'hanches' | 'mollets' | 'pousse' | 'pousse-haut' | 'tire' | 'tire-haut'
  | 'epaules' | 'biceps' | 'triceps' | 'avantbras' | 'abdos' | 'cardio' | 'atelier'

export type PreferenceExercice = 'favori' | 'ecarte'
type Choix = { preference?: PreferenceExercice }

export type Exercice = Choix & {
  id: string
  nom: string
  role: Role
  /** Muscles qui font l'effort, puis ceux qui aident. */
  muscles: Muscle[]
  aide: Muscle[]
  /** Les parties du dos et des épaules qui font l'effort, puis celles qui aident. */
  precis: Precision[]
  precisAide: Precision[]
  /** À la maison : une des listes de matériel suffit. null = en salle seulement. En salle, tout est possible. */
  maison: Mat[][] | null
  gros: boolean
  unite: Unite
  /** false : on ne peut pas ajouter de poids, donc plus de répétitions. */
  charge: boolean
  avance?: boolean
  /** Proposé seulement quand rien de mieux n'est possible avec le matériel. */
  secours?: boolean
  /** Se fait à la durée, seul, un jour de la semaine : du cardio. Jamais choisi par le programme proposé. */
  cardio?: boolean
  /** Quantité propre à l'exercice (durée ou distance), quand les répétitions de l'objectif n'ont pas de sens. */
  fixe?: [number, number]
  consigne: string
  perso?: boolean
  /** Le nom dans l'app, quand la personne lui en a donné un autre. La recherche trouve les deux. */
  origine?: string
  /** Réservé au catalogue et aux remplacements, sauf favori compatible. */
  horsProposition?: true
  /** Une poulie avec une poignée dans chaque main : on peut compter « 2 × ». */
  poignees?: true
}

const CORPS: Mat[][] = [[]]
const estPrecision = (x: string): x is Precision => Object.hasOwn(PRECISIONS, x)
const familles = (l: (Muscle | Precision)[]): Muscle[] => [...new Set(l.map((x) => (estPrecision(x) ? PRECISIONS[x].de : x)))]
type Suite = Partial<Pick<Exercice, 'unite' | 'charge' | 'avance' | 'fixe' | 'gros' | 'secours' | 'cardio' | 'poignees'>>
const GROS: Role[] = ['genoux', 'fente', 'hanches', 'pousse', 'pousse-haut', 'tire', 'tire-haut']
/** Dans muscles et aide, une partie s'écrit à la place de sa famille. */
const ex = (id: string, nom: string, role: Role, vises: (Muscle | Precision)[], aident: (Muscle | Precision)[], maison: Mat[][] | null, consigne: string, x: Suite = {}): Exercice => ({
  id, nom, role, muscles: familles(vises), aide: familles(aident).filter((m) => !familles(vises).includes(m)), precis: vises.filter(estPrecision), precisAide: aident.filter(estPrecision), maison, consigne, gros: GROS.includes(role), unite: 'rep', charge: maison !== CORPS, ...x,
})

/**
 * Dans chaque rôle, l'ordre est l'ordre de préférence du programme proposé.
 * Ne jamais renommer ni enlever un identifiant : les programmes et les séances enregistrés s'en servent.
 */
export const EXERCICES: Exercice[] = [
  ex('squat', 'Squat à la barre', 'genoux', ['cuisses', 'fessiers'], ['abdos'], [['barre']], 'Descends les hanches entre les talons, dos gainé. Pousse le sol pour remonter.', { avance: true }),
  ex('presse', 'Presse à cuisses', 'genoux', ['cuisses', 'fessiers'], ['ischios'], [['presse']], 'Garde le bas du dos plaqué. Ne verrouille pas les genoux.'),
  ex('goblet', 'Goblet squat', 'genoux', ['cuisses', 'fessiers'], ['abdos'], [['halteres'], ['kettlebell']], 'Garde le poids contre la poitrine et les coudes à l’intérieur des genoux.'),
  ex('squat-halteres', 'Squat haltères', 'genoux', ['cuisses', 'fessiers'], ['ischios'], [['halteres']], 'Bras tendus le long du corps, dos droit, talons au sol.'),
  ex('squat-corps', 'Squat au poids du corps', 'genoux', ['cuisses', 'fessiers'], ['abdos'], CORPS, 'Tends les bras devant toi pour l’équilibre. Talons au sol.', { secours: true }),
  ex('fentes', 'Fentes avec poids', 'fente', ['cuisses', 'fessiers'], ['ischios'], [['halteres'], ['kettlebell']], 'Fais un grand pas, puis descends droit. Le genou arrière frôle le sol.'),
  ex('montees-banc', 'Montées sur banc', 'fente', ['cuisses', 'fessiers'], ['mollets'], [['banc']], 'Monte avec la jambe posée sur le banc, sans élan de l’autre.'),
  ex('fentes-corps', 'Fentes au poids du corps', 'fente', ['cuisses', 'fessiers'], ['ischios'], CORPS, 'Fais un grand pas, puis descends droit. Le genou arrière frôle le sol.', { secours: true }),
  ex('souleve', 'Soulevé de terre', 'hanches', ['fessiers', 'ischios', 'lombaires'], ['cuisses', 'trapezes', 'avantbras'], [['barre']], 'Barre contre les tibias, dos plat. Pousse le sol, puis tends les hanches.', { avance: true }),
  ex('souleve-roumain', 'Soulevé de terre roumain', 'hanches', ['ischios', 'fessiers'], ['lombaires'], [['barre'], ['halteres']], 'Recule les hanches, genoux souples. Arrête-toi quand l’arrière des cuisses tire.'),
  ex('hip-thrust', 'Hip thrust', 'hanches', ['fessiers'], ['ischios'], [['barre', 'banc']], 'Monte jusqu’à aligner épaules, hanches et genoux. Serre les fessiers en haut.'),
  ex('swing', 'Swing kettlebell', 'hanches', ['fessiers', 'ischios'], ['lombaires', 'abdos'], [['kettlebell']], 'La force vient des hanches, pas des bras.'),
  ex('pont', 'Pont fessier', 'hanches', ['fessiers'], ['ischios'], CORPS, 'Pousse dans les talons et serre les fessiers en haut.', { secours: true }),
  ex('mollets', 'Extensions des mollets', 'mollets', ['mollets'], [], CORPS, 'Monte haut sur la pointe des pieds, puis redescends lentement.', { gros: false }),
  ex('developpe', 'Développé couché', 'pousse', ['pectoraux'], ['triceps', 'epaule-avant'], [['barre', 'banc']], 'Omoplates serrées, pieds au sol. Descends la barre vers le bas des pectoraux.'),
  ex('developpe-halteres', 'Développé couché haltères', 'pousse', ['pectoraux'], ['triceps', 'epaule-avant'], [['halteres', 'banc']], 'Coudes légèrement rentrés. Remonte sans cogner les haltères.'),
  ex('developpe-incline', 'Développé incliné haltères', 'pousse', ['pectoraux', 'epaule-avant'], ['triceps'], [['halteres', 'banc']], 'Banc à environ 30 degrés. Contrôle toute la descente.'),
  ex('pompes', 'Pompes', 'pousse', ['pectoraux'], ['triceps', 'epaule-avant', 'abdos'], CORPS, 'Corps droit de la tête aux talons. Trop dur ? Pose les mains sur un banc.'),
  ex('militaire', 'Développé militaire', 'pousse-haut', ['epaule-avant'], ['triceps'], [['barre'], ['halteres']], 'Serre les fessiers et pousse droit au-dessus de la tête.'),
  ex('militaire-elastique', 'Développé élastique', 'pousse-haut', ['epaule-avant'], ['triceps'], [['elastiques']], 'Pieds sur l’élastique. Pousse au-dessus de la tête, ventre serré.', { charge: false, secours: true }),
  ex('pompes-pike', 'Pompes pike', 'pousse-haut', ['epaule-avant'], ['triceps'], CORPS, 'Hanches hautes, descends le haut de la tête vers le sol.', { avance: true, secours: true }),
  ex('rowing-barre', 'Rowing barre', 'tire', ['dorsaux', 'trapezes'], ['biceps'], [['barre']], 'Buste penché et fixe. Tire les coudes vers les hanches.', { avance: true }),
  ex('tirage-horizontal', 'Tirage horizontal', 'tire', ['dorsaux', 'trapezes'], ['biceps'], [['poulie']], 'Poitrine haute. Ramène la poignée au nombril sans te balancer.'),
  ex('rowing-halteres', 'Rowing haltères', 'tire', ['dorsaux', 'trapezes'], ['biceps'], [['halteres'], ['kettlebell']], 'Dos plat. Tire les coudes en arrière et marque une pause.'),
  ex('rowing-elastique', 'Rowing élastique', 'tire', ['dorsaux', 'trapezes'], ['biceps'], [['elastiques']], 'Passe l’élastique derrière les pieds. Tire les coudes en arrière.', { charge: false, secours: true }),
  ex('superman', 'Superman', 'tire', ['lombaires'], ['fessiers'], CORPS, 'Décolle les bras et la poitrine sans à-coup. Regarde le sol.', { gros: false, secours: true }),
  ex('tirage-vertical', 'Tirage vertical', 'tire-haut', ['dorsaux'], ['biceps'], [['poulie']], 'Tire la barre vers le haut de la poitrine, coudes vers le bas.'),
  ex('tractions', 'Tractions', 'tire-haut', ['dorsaux'], ['biceps', 'abdos', 'avantbras'], [['traction']], 'Pars bras tendus et monte le menton au-dessus de la barre. Un élastique peut aider.', { avance: true, charge: false }),
  ex('elevations', 'Élévations latérales', 'epaules', ['epaule-cote'], [], [['halteres']], 'Monte jusqu’à hauteur d’épaule, coudes souples, sans élan.'),
  ex('curl', 'Curl biceps', 'biceps', ['biceps'], ['avantbras'], [['halteres']], 'Coudes collés au corps. Descends lentement.'),
  ex('curl-elastique', 'Curl élastique', 'biceps', ['biceps'], [], [['elastiques']], 'Pieds sur l’élastique, coudes collés au corps.', { charge: false, secours: true }),
  ex('triceps-poulie', 'Extension triceps', 'triceps', ['triceps'], [], [['poulie']], 'Seuls les avant-bras bougent. Tends complètement en bas.'),
  ex('dips-banc', 'Dips sur banc', 'triceps', ['triceps'], ['pectoraux', 'epaule-avant'], CORPS, 'Mains sur un banc ou une chaise stable. Descends les coudes vers l’arrière.'),
  ex('gainage', 'Gainage', 'abdos', ['abdos'], [], CORPS, 'Coudes sous les épaules, bassin rentré. Respire.', { unite: 's', fixe: [30, 45] }),
  ex('releve-jambes', 'Relevé de jambes', 'abdos', ['abdos'], [], [['traction']], 'Monte les jambes sans te balancer. Plus facile genoux pliés.', { avance: true, charge: false }),
  ex('course', 'Course', 'cardio', [], ['cuisses', 'mollets'], CORPS, 'Foulée courte et relâchée. Garde une allure où tu peux finir la série.', { unite: 'm', fixe: [500, 500] }),
  ex('velo', 'Vélo', 'cardio', [], ['cuisses'], [['velo']], 'Garde une cadence régulière et les épaules relâchées.', { unite: 's', fixe: [180, 300], charge: false, cardio: true }),
  ex('corde', 'Corde à sauter', 'cardio', [], ['mollets'], [['corde']], 'Petits sauts, poignets souples, coudes près du corps.', { unite: 's', fixe: [45, 60], charge: false, cardio: true }),
  ex('skierg', 'SkiErg', 'atelier', ['dorsaux'], ['abdos', 'triceps'], [['skierg']], 'Tire avec le buste et les abdos, puis finis avec les bras.', { unite: 'm', fixe: [250, 250], charge: false }),
  ex('sled-push', 'Sled push', 'atelier', ['cuisses', 'fessiers'], ['mollets'], null, 'Bras fermes, buste bas, petits pas continus.', { unite: 'm', fixe: [25, 25] }),
  ex('sled-pull', 'Sled pull', 'atelier', ['dorsaux', 'trapezes'], ['biceps', 'ischios', 'avantbras'], null, 'Assieds-toi en arrière et tire avec tout le corps.', { unite: 'm', fixe: [25, 25] }),
  ex('burpee-saut', 'Burpee broad jump', 'atelier', ['cuisses', 'pectoraux'], ['epaule-avant', 'abdos'], CORPS, 'Poitrine au sol, relève-toi, saute en avant à deux pieds.', { unite: 'm', fixe: [20, 20] }),
  ex('rameur', 'Rameur', 'atelier', ['dorsaux', 'trapezes', 'cuisses'], ['biceps'], [['rameur']], 'Pousse avec les jambes, puis ouvre le buste, puis tire les bras.', { unite: 'm', fixe: [250, 250], charge: false }),
  ex('farmers', 'Farmers carry', 'atelier', ['trapezes'], ['avantbras', 'abdos', 'epaule-cote'], [['kettlebell'], ['halteres']], 'Épaules basses, pas rapides et courts.', { unite: 'm', fixe: [50, 50] }),
  ex('fentes-sac', 'Fentes avec sandbag', 'atelier', ['cuisses', 'fessiers'], ['abdos'], null, 'Sac haut sur les épaules. Le genou touche le sol à chaque pas.', { unite: 'm', fixe: [25, 25] }),
  ex('wall-balls', 'Wall balls', 'atelier', ['cuisses', 'epaule-avant'], ['fessiers'], null, 'Squat complet, puis lance dans l’élan de la remontée.', { fixe: [15, 20] }),
  // cardio à la durée : des identifiants à part, pour ne pas mélanger des mètres et des minutes dans les courbes
  ex('tapis-marche', 'Tapis de marche', 'cardio', [], ['cuisses', 'mollets'], [['marche'], ['tapis']], 'Regarde devant toi et laisse les bras se balancer.', { unite: 's', fixe: [600, 600], charge: false, cardio: true }),
  ex('tapis-course', 'Tapis de course', 'cardio', [], ['cuisses', 'mollets'], [['tapis']], 'Foulée courte et relâchée. Tu dois pouvoir parler.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('elliptique', 'Vélo elliptique', 'cardio', [], ['cuisses', 'fessiers'], [['elliptique']], 'Pousse et tire avec les bras, talons posés sur les pédales.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('escalier', 'Escalier', 'cardio', [], ['cuisses', 'fessiers', 'mollets'], [['escalier']], 'Buste droit. Les mains gardent l’équilibre sans porter ton poids.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('rameur-duree', 'Rameur à la durée', 'atelier', ['dorsaux', 'trapezes', 'cuisses'], ['biceps'], [['rameur']], 'Pousse avec les jambes, puis ouvre le buste, puis tire les bras.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('skierg-duree', 'SkiErg à la durée', 'atelier', ['dorsaux'], ['abdos', 'triceps'], [['skierg']], 'Tire avec le buste et les abdos, puis finis avec les bras.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('course-duree', 'Course à la durée', 'cardio', [], ['cuisses', 'mollets'], CORPS, 'Foulée courte et relâchée. Tu dois pouvoir parler.', { unite: 's', fixe: [600, 600], charge: false, cardio: true }),
  // Exercices complémentaires de la version 2.27.
  ...([
    ex('dips', 'Dips aux barres', 'pousse', ['pectoraux', 'triceps'], ['epaule-avant'], null, 'Bras tendus, puis descends jusqu’aux coudes à angle droit. Avec un lest, note son poids.', { avance: true }),
    ex('ecartes-inclines', 'Écartés inclinés haltères', 'pousse', ['pectoraux'], ['epaule-avant'], [['halteres', 'banc']], 'Coudes à peine pliés, ouvre large sans descendre sous les épaules.', { gros: false }),
    ex('ecartes-poulie', 'Écartés à la poulie', 'pousse', ['pectoraux'], ['epaule-avant'], [['poulie']], 'Un pas en avant, coudes souples. Ramène les mains l’une vers l’autre.', { gros: false, poignees: true }),
    ex('curl-incline', 'Curl incliné haltères', 'biceps', ['biceps'], ['avantbras'], [['halteres', 'banc']], 'Bras à la verticale, derrière le buste. Seuls les avant-bras montent.'),
    ex('curl-pupitre', 'Curl pupitre à la poulie', 'biceps', ['biceps'], ['avantbras'], null, 'Bras posés sur le pupitre. Descends sans tendre d’un coup.'),
    ex('curl-marteau', 'Curl marteau', 'biceps', ['biceps', 'avantbras'], [], [['halteres']], 'Paumes face à face du début à la fin, coudes collés au corps.'),
    ex('elevations-poulie', 'Élévations latérales à la poulie', 'epaules', ['epaule-cote'], ['trapezes'], [['poulie']], 'Une main à la fois, câble devant toi. Monte jusqu’à hauteur d’épaule.'),
    ex('elevations-machine', 'Élévations latérales à la machine', 'epaules', ['epaule-cote'], ['trapezes'], null, 'Pousse avec les coudes, pas avec les mains. Épaules basses.'),
    ex('oiseau-poulie', 'Oiseau à la poulie', 'epaules', ['epaule-arriere'], ['trapezes'], [['poulie']], 'Câbles croisés devant toi. Ouvre les bras à hauteur d’épaule.', { poignees: true }),
    ex('oiseau-halteres', 'Oiseau haltères', 'epaules', ['epaule-arriere'], ['trapezes'], [['halteres']], 'Buste penché, dos plat. Ouvre les bras sur les côtés, sans élan.'),
    ex('face-pull', 'Face pull', 'epaules', ['epaule-arriere'], ['trapezes', 'biceps'], [['poulie']], 'Tire la corde vers le visage, coudes hauts et écartés.'),
    ex('triceps-tete', 'Extension triceps au-dessus de la tête', 'triceps', ['triceps'], ['avantbras'], [['halteres']], 'Coudes vers le haut et serrés. Descends derrière la tête, puis tends.'),
    ex('triceps-inverse', 'Extension triceps prise inversée', 'triceps', ['triceps'], ['avantbras'], [['poulie']], 'Paumes vers le haut, coudes collés au corps. Tends complètement en bas.'),
    ex('pull-over-poulie', 'Pull-over à la poulie', 'tire-haut', ['dorsaux'], ['triceps', 'epaule-arriere'], [['poulie']], 'Bras presque tendus. Amène la barre jusqu’aux cuisses, sans plier les coudes.', { gros: false }),
    ex('tirage-serre', 'Tirage vertical prise serrée', 'tire-haut', ['dorsaux'], ['biceps', 'trapezes'], [['poulie']], 'Paumes face à face. Tire vers le haut de la poitrine, coudes près du corps.'),
    ex('extension-lombaire', 'Extension lombaire au banc', 'hanches', ['lombaires'], ['fessiers', 'ischios'], null, 'Descends dos plat, puis remonte jusqu’à la ligne droite, sans te cambrer.', { gros: false }),
    ex('shrugs-barre', 'Haussements d’épaules à la barre', 'tire', ['trapezes'], ['avantbras'], [['barre']], 'Bras tendus. Monte les épaules vers les oreilles, marque une pause, redescends.', { gros: false }),
    ex('shrugs-halteres', 'Haussements d’épaules haltères', 'tire', ['trapezes'], ['avantbras'], [['halteres'], ['kettlebell']], 'Bras le long du corps. Monte les épaules vers les oreilles, sans les rouler.', { gros: false }),
    ex('squat-bulgare', 'Squat bulgare', 'fente', ['cuisses', 'fessiers'], ['ischios'], [['halteres', 'banc'], ['kettlebell', 'banc']], 'Pied arrière sur le banc. Descends droit, le poids sur le pied avant.'),
    ex('leg-extension', 'Leg extension', 'genoux', ['cuisses'], [], null, 'Dos contre le dossier. Tends les jambes, puis redescends lentement.', { gros: false }),
    ex('leg-curl', 'Leg curl', 'hanches', ['ischios'], ['mollets'], null, 'Bassin plaqué sur le banc. Ramène les talons vers les fessiers.', { gros: false }),
    ex('mollets-machine', 'Mollets à la machine', 'mollets', ['mollets'], [], null, 'Talons plus bas que la marche, puis monte haut. Genoux presque tendus.'),
    ex('mollets-assis', 'Mollets assis', 'mollets', ['mollets'], [], null, 'Le coussin sur les genoux. Descends les talons, puis monte haut.'),
    ex('curl-inverse', 'Curl inversé', 'avantbras', ['avantbras'], ['biceps'], [['barre'], ['halteres']], 'Paumes vers le bas, poignets droits, coudes collés au corps.'),
    ex('poignets-flexion', 'Flexion des poignets', 'avantbras', ['avantbras'], [], [['halteres'], ['barre']], 'Avant-bras sur les cuisses, paumes vers le haut. Seuls les poignets bougent.'),
    ex('poignets-extension', 'Extension des poignets', 'avantbras', ['avantbras'], [], [['halteres'], ['barre']], 'Avant-bras sur les cuisses, paumes vers le bas. Seuls les poignets bougent.'),
    ex('crunch', 'Crunch', 'abdos', ['abdos'], [], CORPS, 'Enroule le haut du dos, le bas reste au sol. Ne tire pas sur la nuque.'),
  ].map((e): Exercice => ({ ...e, horsProposition: true }))),
]

/** D'autres noms, surtout anglais, pour la recherche seulement. */
const AUTRES_NOMS: Record<string, string> = {
  squat: 'back squats barbell', presse: 'leg press', goblet: 'goblet squats', 'squat-halteres': 'dumbbell squats', 'squat-corps': 'bodyweight squats air squats', fentes: 'lunges dumbbell', 'montees-banc': 'step ups', 'fentes-corps': 'lunges bodyweight',
  souleve: 'deadlifts', 'souleve-roumain': 'romanian deadlifts rdl', 'hip-thrust': 'hip thrusts hip raises hip raisers glute bridge barre machine', swing: 'kettlebell swings', pont: 'glute bridge hip raises', mollets: 'calf raises standing',
  developpe: 'bench press barbell', 'developpe-halteres': 'dumbbell bench press', 'developpe-incline': 'incline dumbbell press', pompes: 'push ups pushups', militaire: 'overhead press shoulder press military press ohp', 'militaire-elastique': 'band shoulder press overhead press', 'pompes-pike': 'pike push ups pushups',
  'rowing-barre': 'barbell rows bent over', 'tirage-horizontal': 'seated cable rows', 'rowing-halteres': 'dumbbell rows', 'rowing-elastique': 'band rows', superman: 'back extensions', 'tirage-vertical': 'lat pulldowns pull downs wide grip', tractions: 'pull ups pullups chin ups',
  elevations: 'lateral raises side raises dumbbell', curl: 'biceps curls dumbbell', 'curl-elastique': 'band curls', 'triceps-poulie': 'triceps pushdowns push downs cable', 'dips-banc': 'bench dips', gainage: 'planks planche', 'releve-jambes': 'hanging leg raises', farmers: 'farmers walk marche du fermier',
  course: 'running run', corde: 'jump rope skipping', velo: 'bike cycling', rameur: 'rowing machine rower', 'fentes-sac': 'sandbag lunges', 'tapis-marche': 'treadmill walk', 'tapis-course': 'treadmill run', escalier: 'stairmaster stair climber', elliptique: 'elliptical',
  dips: 'parallel bar dips lestes weighted', 'ecartes-inclines': 'incline dumbbell flyes flys chest', 'ecartes-poulie': 'cable flyes flys chest crossover', 'curl-incline': 'incline dumbbell curls', 'curl-pupitre': 'preacher curls cable larry scott', 'curl-marteau': 'hammer curls',
  'elevations-poulie': 'cable lateral raises side raises', 'elevations-machine': 'machine lateral raises side raises', 'oiseau-poulie': 'cable reverse flyes flys rear delt', 'oiseau-halteres': 'dumbbell reverse flyes flys rear delt', 'face-pull': 'face pulls rear delt corde',
  'triceps-tete': 'overhead triceps extensions french press', 'triceps-inverse': 'reverse grip triceps pushdowns push downs underhand', 'pull-over-poulie': 'straight arm pulldowns pull downs pullover', 'tirage-serre': 'close grip lat pulldowns pull downs', 'extension-lombaire': 'back extensions hyperextensions roman chair banc a lombaires',
  'shrugs-barre': 'barbell shrugs', 'shrugs-halteres': 'dumbbell shrugs', 'squat-bulgare': 'bulgarian split squats fentes', 'leg-extension': 'leg extensions', 'leg-curl': 'lying leg curls hamstring', 'mollets-machine': 'standing calf raises machine', 'mollets-assis': 'seated calf raises',
  'curl-inverse': 'reverse curls barbell', 'poignets-flexion': 'wrist curls', 'poignets-extension': 'reverse wrist curls wrist extensions', crunch: 'crunches sit ups',
}

/** Un exercice que la personne a créé. */
export type Cree = Choix & { id: string; nom: string; muscle: Muscle; precis?: Precision; materiel: Mat | 'salle' | 'corps'; unite: 'rep' | 's' }
/** Un exercice du catalogue renommé, mis en favori ou écarté. */
export type Renomme = Choix & { id: string; nom: string }
/** Ce que la personne a changé dans la bibliothèque. Les identifiants des deux sortes ne se croisent jamais : un exercice créé commence par « perso- ». */
export type Perso = Cree | Renomme
export const estCree = (p: Perso): p is Cree => 'muscle' in p

const ROLE_PERSO: Record<Muscle, Role> = {
  pectoraux: 'pousse', dos: 'tire', epaules: 'epaules', biceps: 'biceps', triceps: 'triceps', abdos: 'abdos',
  fessiers: 'hanches', cuisses: 'genoux', ischios: 'hanches', mollets: 'mollets', avantbras: 'avantbras',
}
export const depuisPerso = (p: Cree): Exercice => ({
  id: p.id, nom: p.nom, ...(p.preference && { preference: p.preference }), role: ROLE_PERSO[p.muscle], muscles: [p.muscle], aide: [], precis: p.precis ? [p.precis] : [], precisAide: [], consigne: '', perso: true,
  maison: p.materiel === 'corps' ? CORPS : p.materiel === 'salle' ? null : [[p.materiel]],
  gros: ['pectoraux', 'dos', 'cuisses', 'fessiers', 'ischios'].includes(p.muscle),
  unite: p.unite, charge: p.materiel !== 'corps' && p.materiel !== 'elastiques', ...(p.unite === 's' ? { fixe: [30, 45] as [number, number] } : {}),
})

export function lirePerso(x: unknown): Perso | null {
  if (!x || typeof x !== 'object') return null
  const p = x as Record<string, unknown>
  const nom = typeof p.nom === 'string' ? p.nom.trim().slice(0, 40) : ''
  if (typeof p.id !== 'string' || !nom) return null
  const choix: Choix = p.preference === 'favori' || p.preference === 'ecarte' ? { preference: p.preference } : {}
  if (nomDOrigine(p.id)) return { id: p.id, nom, ...choix }
  if (!/^perso-[a-z0-9-]+$/.test(p.id)) return null
  if (typeof p.muscle !== 'string' || !Object.hasOwn(MUSCLES, p.muscle)) return null
  if (typeof p.materiel !== 'string' || !(Object.hasOwn(MATERIEL, p.materiel) || p.materiel === 'salle' || p.materiel === 'corps')) return null
  if (p.unite !== 'rep' && p.unite !== 's') return null
  // une précision illisible, ou d'un autre muscle : la famille reste
  const precis = typeof p.precis === 'string' && estPrecision(p.precis) && PRECISIONS[p.precis].de === p.muscle ? { precis: p.precis } : {}
  return { id: p.id, nom, ...choix, muscle: p.muscle as Muscle, ...precis, materiel: p.materiel as Cree['materiel'], unite: p.unite }
}

/** Peut se faire avec un poids dans chaque main : la personne dit si elle en a un ou deux. Pas pour une barre, ni pour un atelier Hyrox, qui a sa propre règle. */
export function unOuDeux(e: Pick<Exercice, 'charge' | 'maison' | 'perso' | 'role' | 'poignees'>): boolean {
  const avec = (m: Mat) => !!e.maison?.some((l) => l.includes(m))
  return e.charge && e.role !== 'atelier' && (avec('halteres') || avec('kettlebell') || !!e.poignees || (!!e.perso && !avec('barre')))
}

export type Catalogue = Map<string, Exercice>
/** Les exercices de l'app, avec le nom que la personne leur donne, puis ceux qu'elle a créés. */
export const catalogue = (perso: Perso[] = []): Catalogue => {
  const cat = new Map(EXERCICES.map((e) => [e.id, e]))
  for (const p of perso) {
    if (estCree(p)) cat.set(p.id, depuisPerso(p))
    else {
      const e = cat.get(p.id)
      if (e) cat.set(e.id, { ...e, ...(p.nom !== e.nom && { nom: p.nom, origine: e.nom }), ...(p.preference && { preference: p.preference }) })
    }
  }
  return cat
}

/** Une fiche par exercice. Garder la fiche neutre pour que le retrait se synchronise aussi. */
export function changerPreference(perso: Perso[], e: Exercice, choix: PreferenceExercice): Perso[] {
  const avant = perso.find((x) => x.id === e.id)
  if (!avant) return [...perso, { id: e.id, nom: e.nom, preference: choix }]
  const { preference, ...reste } = avant
  const apres = preference === choix ? reste : { ...reste, preference: choix }
  return perso.map((x) => x === avant ? apres : x)
}

/** Le nom que l'app donne à cet exercice, ou rien s'il a été créé. */
export const nomDOrigine = (id: string): string | undefined => EXERCICES.find((e) => e.id === id)?.nom

export const possible = (e: Exercice, p: Pick<Profil, 'lieu' | 'materiel'>): boolean =>
  p.lieu === 'salle' || !!e.maison?.some((liste) => liste.every((m) => p.materiel.includes(m)))

export const proposable = (e: Exercice, p: Pick<Profil, 'lieu' | 'materiel'>) =>
  e.preference !== 'ecarte' && possible(e, p)

export const technique = (e: Exercice, p: Pick<Profil, 'niveau'>) => p.niveau === 'debutant' && !!e.avance

/** Un exercice d’isolation ne remplace pas le mouvement principal dans un programme généré. */
export const pourProgramme = (e: Exercice, p: Profil) =>
  !e.perso && proposable(e, p) && !technique(e, p) &&
  (!e.horsProposition || (e.preference === 'favori' && (e.gros || !GROS.includes(e.role))))

export const favorisDabord = (a: Exercice, b: Exercice) => Number(b.preference === 'favori') - Number(a.preference === 'favori')

/** Plus dur, avec un peu plus de matériel si on en a. Dans l'ordre de préférence. */
export const VARIANTES: Record<string, string[]> = {
  'squat-corps': ['goblet', 'squat-halteres', 'fentes-corps'], 'fentes-corps': ['fentes', 'montees-banc'], pont: ['hip-thrust', 'swing'],
  pompes: ['developpe-halteres', 'pompes-pike'], superman: ['rowing-halteres', 'rowing-elastique'], 'rowing-elastique': ['rowing-halteres', 'tractions'],
  'militaire-elastique': ['militaire'], 'curl-elastique': ['curl'], gainage: ['releve-jambes'],
}

/** Le plus petit saut de poids : disques, haltères ou kettlebell. */
export function pasPoids(e?: Exercice): number {
  const m = e?.maison?.[0]?.[0]
  return m === 'halteres' ? 1 : m === 'kettlebell' ? 2 : 2.5
}

/** « Épaules (côté) », « Dos (dorsaux, trapèzes) » : la famille, et ce qui y travaille. */
export const nomMuscle = (m: Muscle, precis: Precision[] = []): string => {
  const l = precis.filter((p) => PRECISIONS[p].de === m).map((p) => PRECISIONS[p].nom.toLowerCase())
  return MUSCLES[m] + (l.length ? ` (${l.join(', ')})` : '')
}

/* ---- Trouver un exercice ---- */
export const sansAccent = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'-]/g, ' ').toLowerCase().trim()
/** Le muscle fait l'effort, aide, ou ni l'un ni l'autre. Avec une partie, seulement ceux qui la travaillent. */
export function travaille(e: Pick<Exercice, 'muscles' | 'aide' | 'precis' | 'precisAide'>, m: Muscle, p?: Precision): 'vise' | 'aide' | null {
  if (p) return e.precis.includes(p) ? 'vise' : e.precisAide.includes(p) ? 'aide' : null
  return e.muscles.includes(m) ? 'vise' : e.aide.includes(m) ? 'aide' : null
}
/** Index par objet, reconstruit si le nom ou le matériel change. Les alias restent recherchables. */
const index = new WeakMap<Exercice, { nom: string; termes: string[] }>()
function motsDe(e: Exercice) {
  const connu = index.get(e)
  if (connu) return connu
  const nom = sansAccent(`${e.nom} ${e.origine ?? ''} ${AUTRES_NOMS[e.id] ?? ''}`)
  const materiel = sansAccent(texteMaterielExercice(e)) + (e.maison?.some((l) => !l.length) ? ' poids du corps' : '')
  // Ne pas réunir deux muscles différents pour faire correspondre une recherche.
  const parties = [...e.muscles, ...e.precis].map((x) =>
    sansAccent(`${estPrecision(x) ? `${MUSCLES[PRECISIONS[x].de]} ${PRECISIONS[x].nom}` : MUSCLES[x]} ${AUTRES_MOTS[x]}`))
  const entree = { nom, termes: [`${nom} ${materiel}`, ...parties.map((m) => `${m} ${materiel}`)] }
  index.set(e, entree)
  return entree
}

/** Le nom passe avant les combinaisons nom ou muscle et matériel. */
function recherche(texte: string) {
  const mots = sansAccent(texte).split(/\s+/).filter(Boolean)
  const dans = (s: string) => mots.every((m) => s.includes(m))
  return (e: Exercice): 0 | 1 | 2 => {
    if (!mots.length) return 2
    const { nom, termes } = motsDe(e)
    return dans(nom) ? 2 : termes.some(dans) ? 1 : 0
  }
}
export const trouve = (e: Exercice, texte: string) => recherche(texte)(e)

export function chercherExercices(exercices: Exercice[], texte: string, p: Profil, filtre?: PreferenceExercice) {
  const note = recherche(texte)
  const resultats = []
  for (const e of exercices) {
    if (filtre ? e.preference !== filtre : e.preference === 'ecarte') continue
    const rang = note(e)
    if (rang) resultats.push({ e, rang })
  }
  return resultats.sort((a, b) => b.rang - a.rang || Number(technique(a.e, p)) - Number(technique(b.e, p)) ||
    favorisDabord(a.e, b.e)).map((x) => x.e)
}

export function texteMaterielExercice(e: Exercice): string {
  if (!e.maison) return 'En salle'
  return e.maison.map((l) => (l.length ? l.map((m, i) => (i ? MATERIEL[m].toLowerCase() : MATERIEL[m])).join(' et ') : 'Sans matériel')).join(' ou ')
}
