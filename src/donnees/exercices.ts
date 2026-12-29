import { MATERIEL, type Profil } from './profil'

export const MUSCLES = {
  pectoraux: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps',
  abdos: 'Abdos', fessiers: 'Fessiers', cuisses: 'Cuisses', ischios: 'Ischios', mollets: 'Mollets',
} as const
export type Muscle = keyof typeof MUSCLES
type Mat = keyof typeof MATERIEL
export type Unite = 'rep' | 's' | 'm'
/** Le rôle sert à composer les séances et à trouver un équivalent. */
export type Role =
  | 'genoux' | 'fente' | 'hanches' | 'mollets' | 'pousse' | 'pousse-haut' | 'tire' | 'tire-haut'
  | 'epaules' | 'biceps' | 'triceps' | 'abdos' | 'cardio' | 'atelier'

export type Exercice = {
  id: string
  nom: string
  role: Role
  /** Muscles qui font l'effort, puis ceux qui aident. */
  muscles: Muscle[]
  aide: Muscle[]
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
  /** Une poulie avec une poignée dans chaque main : on peut compter « 2 × ». */
  poignees?: true
}

const CORPS: Mat[][] = [[]]
type Suite = Partial<Pick<Exercice, 'unite' | 'charge' | 'avance' | 'fixe' | 'gros' | 'secours' | 'cardio'>>
const GROS: Role[] = ['genoux', 'fente', 'hanches', 'pousse', 'pousse-haut', 'tire', 'tire-haut']
const ex = (id: string, nom: string, role: Role, muscles: Muscle[], aide: Muscle[], maison: Mat[][] | null, consigne: string, x: Suite = {}): Exercice => ({
  id, nom, role, muscles, aide, maison, consigne, gros: GROS.includes(role), unite: 'rep', charge: maison !== CORPS, ...x,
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
  ex('souleve', 'Soulevé de terre', 'hanches', ['fessiers', 'ischios', 'dos'], ['cuisses'], [['barre']], 'Barre contre les tibias, dos plat. Pousse le sol, puis tends les hanches.', { avance: true }),
  ex('souleve-roumain', 'Soulevé de terre roumain', 'hanches', ['ischios', 'fessiers'], ['dos'], [['barre'], ['halteres']], 'Recule les hanches, genoux souples. Arrête-toi quand l’arrière des cuisses tire.'),
  ex('hip-thrust', 'Hip thrust', 'hanches', ['fessiers'], ['ischios'], [['barre', 'banc']], 'Monte jusqu’à aligner épaules, hanches et genoux. Serre les fessiers en haut.'),
  ex('swing', 'Swing kettlebell', 'hanches', ['fessiers', 'ischios'], ['dos', 'abdos'], [['kettlebell']], 'La force vient des hanches, pas des bras.'),
  ex('pont', 'Pont fessier', 'hanches', ['fessiers'], ['ischios'], CORPS, 'Pousse dans les talons et serre les fessiers en haut.', { secours: true }),
  ex('mollets', 'Extensions des mollets', 'mollets', ['mollets'], [], CORPS, 'Monte haut sur la pointe des pieds, puis redescends lentement.', { gros: false }),
  ex('developpe', 'Développé couché', 'pousse', ['pectoraux'], ['triceps', 'epaules'], [['barre', 'banc']], 'Omoplates serrées, pieds au sol. Descends la barre vers le bas des pectoraux.'),
  ex('developpe-halteres', 'Développé couché haltères', 'pousse', ['pectoraux'], ['triceps', 'epaules'], [['halteres', 'banc']], 'Coudes légèrement rentrés. Remonte sans cogner les haltères.'),
  ex('developpe-incline', 'Développé incliné haltères', 'pousse', ['pectoraux', 'epaules'], ['triceps'], [['halteres', 'banc']], 'Banc à environ 30 degrés. Contrôle toute la descente.'),
  ex('pompes', 'Pompes', 'pousse', ['pectoraux'], ['triceps', 'epaules', 'abdos'], CORPS, 'Corps droit de la tête aux talons. Trop dur ? Pose les mains sur un banc.'),
  ex('militaire', 'Développé militaire', 'pousse-haut', ['epaules'], ['triceps'], [['barre'], ['halteres']], 'Serre les fessiers et pousse droit au-dessus de la tête.'),
  ex('militaire-elastique', 'Développé élastique', 'pousse-haut', ['epaules'], ['triceps'], [['elastiques']], 'Pieds sur l’élastique. Pousse au-dessus de la tête, ventre serré.', { charge: false, secours: true }),
  ex('pompes-pike', 'Pompes pike', 'pousse-haut', ['epaules'], ['triceps'], CORPS, 'Hanches hautes, descends le haut de la tête vers le sol.', { avance: true, secours: true }),
  ex('rowing-barre', 'Rowing barre', 'tire', ['dos'], ['biceps'], [['barre']], 'Buste penché et fixe. Tire les coudes vers les hanches.', { avance: true }),
  ex('tirage-horizontal', 'Tirage horizontal', 'tire', ['dos'], ['biceps'], [['poulie']], 'Poitrine haute. Ramène la poignée au nombril sans te balancer.'),
  ex('rowing-halteres', 'Rowing haltères', 'tire', ['dos'], ['biceps'], [['halteres'], ['kettlebell']], 'Dos plat. Tire les coudes en arrière et marque une pause.'),
  ex('rowing-elastique', 'Rowing élastique', 'tire', ['dos'], ['biceps'], [['elastiques']], 'Passe l’élastique derrière les pieds. Tire les coudes en arrière.', { charge: false, secours: true }),
  ex('superman', 'Superman', 'tire', ['dos'], ['fessiers'], CORPS, 'Décolle les bras et la poitrine sans à-coup. Regarde le sol.', { gros: false, secours: true }),
  ex('tirage-vertical', 'Tirage vertical', 'tire-haut', ['dos'], ['biceps'], [['poulie']], 'Tire la barre vers le haut de la poitrine, coudes vers le bas.'),
  ex('tractions', 'Tractions', 'tire-haut', ['dos'], ['biceps', 'abdos'], [['traction']], 'Pars bras tendus et monte le menton au-dessus de la barre. Un élastique peut aider.', { avance: true, charge: false }),
  ex('elevations', 'Élévations latérales', 'epaules', ['epaules'], [], [['halteres']], 'Monte jusqu’à hauteur d’épaule, coudes souples, sans élan.'),
  ex('curl', 'Curl biceps', 'biceps', ['biceps'], [], [['halteres']], 'Coudes collés au corps. Descends lentement.'),
  ex('curl-elastique', 'Curl élastique', 'biceps', ['biceps'], [], [['elastiques']], 'Pieds sur l’élastique, coudes collés au corps.', { charge: false, secours: true }),
  ex('triceps-poulie', 'Extension triceps', 'triceps', ['triceps'], [], [['poulie']], 'Seuls les avant-bras bougent. Tends complètement en bas.'),
  ex('dips-banc', 'Dips sur banc', 'triceps', ['triceps'], ['pectoraux', 'epaules'], CORPS, 'Mains sur un banc ou une chaise stable. Descends les coudes vers l’arrière.'),
  ex('gainage', 'Gainage', 'abdos', ['abdos'], [], CORPS, 'Coudes sous les épaules, bassin rentré. Respire.', { unite: 's', fixe: [30, 45] }),
  ex('releve-jambes', 'Relevé de jambes', 'abdos', ['abdos'], [], [['traction']], 'Monte les jambes sans te balancer. Plus facile genoux pliés.', { avance: true, charge: false }),
  ex('course', 'Course', 'cardio', [], ['cuisses', 'mollets'], CORPS, 'Foulée courte et relâchée. Garde une allure où tu peux finir la série.', { unite: 'm', fixe: [500, 500] }),
  ex('velo', 'Vélo', 'cardio', [], ['cuisses'], [['velo']], 'Garde une cadence régulière et les épaules relâchées.', { unite: 's', fixe: [180, 300], charge: false, cardio: true }),
  ex('corde', 'Corde à sauter', 'cardio', [], ['mollets'], [['corde']], 'Petits sauts, poignets souples, coudes près du corps.', { unite: 's', fixe: [45, 60], charge: false, cardio: true }),
  ex('skierg', 'SkiErg', 'atelier', ['dos'], ['abdos', 'triceps'], [['skierg']], 'Tire avec le buste et les abdos, puis finis avec les bras.', { unite: 'm', fixe: [250, 250], charge: false }),
  ex('sled-push', 'Sled push', 'atelier', ['cuisses', 'fessiers'], ['mollets'], null, 'Bras fermes, buste bas, petits pas continus.', { unite: 'm', fixe: [25, 25] }),
  ex('sled-pull', 'Sled pull', 'atelier', ['dos'], ['biceps', 'ischios'], null, 'Assieds-toi en arrière et tire avec tout le corps.', { unite: 'm', fixe: [25, 25] }),
  ex('burpee-saut', 'Burpee broad jump', 'atelier', ['cuisses', 'pectoraux'], ['epaules', 'abdos'], CORPS, 'Poitrine au sol, relève-toi, saute en avant à deux pieds.', { unite: 'm', fixe: [20, 20] }),
  ex('rameur', 'Rameur', 'atelier', ['dos', 'cuisses'], ['biceps'], [['rameur']], 'Pousse avec les jambes, puis ouvre le buste, puis tire les bras.', { unite: 'm', fixe: [250, 250], charge: false }),
  ex('farmers', 'Farmers carry', 'atelier', ['dos'], ['abdos', 'epaules'], [['kettlebell'], ['halteres']], 'Épaules basses, pas rapides et courts.', { unite: 'm', fixe: [50, 50] }),
  ex('fentes-sac', 'Fentes avec sandbag', 'atelier', ['cuisses', 'fessiers'], ['abdos'], null, 'Sac haut sur les épaules. Le genou touche le sol à chaque pas.', { unite: 'm', fixe: [25, 25] }),
  ex('wall-balls', 'Wall balls', 'atelier', ['cuisses', 'epaules'], ['fessiers'], null, 'Squat complet, puis lance dans l’élan de la remontée.', { fixe: [15, 20] }),
  // cardio à la durée : des identifiants à part, pour ne pas mélanger des mètres et des minutes dans les courbes
  ex('tapis-marche', 'Tapis de marche', 'cardio', [], ['cuisses', 'mollets'], [['marche'], ['tapis']], 'Regarde devant toi et laisse les bras se balancer.', { unite: 's', fixe: [600, 600], charge: false, cardio: true }),
  ex('tapis-course', 'Tapis de course', 'cardio', [], ['cuisses', 'mollets'], [['tapis']], 'Foulée courte et relâchée. Tu dois pouvoir parler.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('elliptique', 'Vélo elliptique', 'cardio', [], ['cuisses', 'fessiers'], [['elliptique']], 'Pousse et tire avec les bras, talons posés sur les pédales.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('escalier', 'Escalier', 'cardio', [], ['cuisses', 'fessiers', 'mollets'], [['escalier']], 'Buste droit. Les mains gardent l’équilibre sans porter ton poids.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('rameur-duree', 'Rameur à la durée', 'atelier', ['dos', 'cuisses'], ['biceps'], [['rameur']], 'Pousse avec les jambes, puis ouvre le buste, puis tire les bras.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('skierg-duree', 'SkiErg à la durée', 'atelier', ['dos'], ['abdos', 'triceps'], [['skierg']], 'Tire avec le buste et les abdos, puis finis avec les bras.', { unite: 's', fixe: [300, 300], charge: false, cardio: true }),
  ex('course-duree', 'Course à la durée', 'cardio', [], ['cuisses', 'mollets'], CORPS, 'Foulée courte et relâchée. Tu dois pouvoir parler.', { unite: 's', fixe: [600, 600], charge: false, cardio: true }),
]

/** Un exercice ajouté par la personne. */
export type Perso = { id: string; nom: string; muscle: Muscle; materiel: Mat | 'salle' | 'corps'; unite: 'rep' | 's' }

const ROLE_PERSO: Record<Muscle, Role> = {
  pectoraux: 'pousse', dos: 'tire', epaules: 'epaules', biceps: 'biceps', triceps: 'triceps', abdos: 'abdos',
  fessiers: 'hanches', cuisses: 'genoux', ischios: 'hanches', mollets: 'mollets',
}
export const depuisPerso = (p: Perso): Exercice => ({
  id: p.id, nom: p.nom, role: ROLE_PERSO[p.muscle], muscles: [p.muscle], aide: [], consigne: '', perso: true,
  maison: p.materiel === 'corps' ? CORPS : p.materiel === 'salle' ? null : [[p.materiel]],
  gros: ['pectoraux', 'dos', 'cuisses', 'fessiers', 'ischios'].includes(p.muscle),
  unite: p.unite, charge: p.materiel !== 'corps' && p.materiel !== 'elastiques', ...(p.unite === 's' ? { fixe: [30, 45] as [number, number] } : {}),
})

export function lirePerso(x: unknown): Perso | null {
  if (!x || typeof x !== 'object') return null
  const p = x as Record<string, unknown>
  const nom = typeof p.nom === 'string' ? p.nom.trim().slice(0, 40) : ''
  if (typeof p.id !== 'string' || !/^perso-[a-z0-9-]+$/.test(p.id) || !nom) return null
  if (typeof p.muscle !== 'string' || !Object.hasOwn(MUSCLES, p.muscle)) return null
  if (typeof p.materiel !== 'string' || !(Object.hasOwn(MATERIEL, p.materiel) || p.materiel === 'salle' || p.materiel === 'corps')) return null
  if (p.unite !== 'rep' && p.unite !== 's') return null
  return { id: p.id, nom, muscle: p.muscle as Muscle, materiel: p.materiel as Perso['materiel'], unite: p.unite }
}

/** Peut se faire avec un poids dans chaque main : la personne dit si elle en a un ou deux. Pas pour une barre, ni pour un atelier Hyrox, qui a sa propre règle. */
export function unOuDeux(e: Pick<Exercice, 'charge' | 'maison' | 'perso' | 'role' | 'poignees'>): boolean {
  const avec = (m: Mat) => !!e.maison?.some((l) => l.includes(m))
  return e.charge && e.role !== 'atelier' && (avec('halteres') || avec('kettlebell') || !!e.poignees || (!!e.perso && !avec('barre')))
}

export type Catalogue = Map<string, Exercice>
export const catalogue = (perso: Perso[] = []): Catalogue => new Map([...EXERCICES, ...perso.map(depuisPerso)].map((e) => [e.id, e]))

export const possible = (e: Exercice, p: Pick<Profil, 'lieu' | 'materiel'>): boolean =>
  p.lieu === 'salle' || !!e.maison?.some((liste) => liste.every((m) => p.materiel.includes(m)))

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

export function texteMaterielExercice(e: Exercice): string {
  if (!e.maison) return 'En salle'
  return e.maison.map((l) => (l.length ? l.map((m, i) => (i ? MATERIEL[m].toLowerCase() : MATERIEL[m])).join(' et ') : 'Sans matériel')).join(' ou ')
}
