export const OBJECTIFS = {
  muscle: { nom: 'Muscle', aide: 'Prendre du volume' },
  force: { nom: 'Force', aide: 'Soulever plus lourd' },
  forme: { nom: 'Forme', aide: 'Bouger et se sentir bien' },
  hyrox: { nom: 'Hyrox', aide: 'Préparer la course et les ateliers' },
} as const
export const NIVEAUX = {
  debutant: { nom: 'Je débute', aide: 'Ou je reprends après une longue pause' },
  moyen: { nom: 'Moins de 2 ans', aide: 'Je connais les mouvements de base' },
  avance: { nom: 'Plus de 2 ans', aide: 'Je m’entraîne régulièrement' },
} as const
export const LIEUX = {
  salle: { nom: 'En salle', aide: 'Barres, haltères et machines' },
  maison: { nom: 'À la maison', aide: 'Avec le matériel que tu as' },
} as const
export const MATERIEL = {
  halteres: 'Haltères',
  barre: 'Barre et disques',
  banc: 'Banc',
  traction: 'Barre de traction',
  elastiques: 'Élastiques',
  kettlebell: 'Kettlebell',
  corde: 'Corde à sauter',
  rameur: 'Rameur',
  velo: 'Vélo',
  elliptique: 'Vélo elliptique',
  marche: 'Tapis de marche',
  tapis: 'Tapis de course',
  skierg: 'SkiErg',
  escalier: 'Escalier',
  presse: 'Presse à cuisses',
  poulie: 'Station à poulie',
} as const
/** Les machines, affichées à part du petit matériel. */
export const MACHINES: readonly (keyof typeof MATERIEL)[] = ['rameur', 'velo', 'elliptique', 'marche', 'tapis', 'skierg', 'escalier', 'presse', 'poulie']
export const PERSONNAGES = { femme: 'Femme', homme: 'Homme' } as const
export const JOURS = [2, 3, 4, 5, 6] as const
export const DUREES = [30, 45, 60, 75] as const
/** Un cardio se vise en minutes ou en kilomètres. */
const cardio = <T extends string>(id: T, nom: string) =>
  ({ [`${id}-min`]: { nom, unite: 'minutes', max: 300 }, [`${id}-km`]: { nom, unite: 'km', max: 500 } }) as Record<`${T}-min`, { nom: string; unite: 'minutes'; max: 300 }> & Record<`${T}-km`, { nom: string; unite: 'km'; max: 500 }>
/** Les objectifs possibles. Les clés ne changent jamais : elles sont dans les trophées gagnés. */
export const BUTS = {
  tractions: { nom: 'Tractions', unite: 'répétitions', max: 100 },
  pompes: { nom: 'Pompes', unite: 'répétitions', max: 300 },
  gainage: { nom: 'Gainage', unite: 'secondes', max: 3600 },
  squat: { nom: 'Squat', unite: 'kg', max: 500 },
  developpe: { nom: 'Développé couché', unite: 'kg', max: 400 },
  souleve: { nom: 'Soulevé de terre', unite: 'kg', max: 500 },
  halteres: { nom: 'Développé avec haltères', unite: 'kg', max: 120 },
  poids: { nom: 'Poids du corps', unite: 'kg', max: 300 },
  ...cardio('rameur-duree', 'Rameur'), ...cardio('velo', 'Vélo'), ...cardio('elliptique', 'Vélo elliptique'), ...cardio('tapis-marche', 'Tapis de marche'),
  ...cardio('tapis-course', 'Tapis de course'), ...cardio('escalier', 'Escalier'), ...cardio('skierg-duree', 'SkiErg'), ...cardio('course-duree', 'Course'),
} as const

export type But = { quoi: keyof typeof BUTS; valeur: number }
/** depart : où en était la personne en le choisissant, 0 si on ne sait pas. */
export type Cible = But & { depart: number }
export type Profil = {
  objectif: keyof typeof OBJECTIFS
  niveau: keyof typeof NIVEAUX
  lieu: keyof typeof LIEUX
  /** Utile seulement à la maison ; gardé si on passe en salle, pour ne pas le ressaisir. */
  materiel: (keyof typeof MATERIEL)[]
  jours: (typeof JOURS)[number]
  duree: (typeof DUREES)[number]
  personnage: keyof typeof PERSONNAGES
  /** Autant qu'on veut, un par exercice. */
  cibles: Cible[]
  /** Facultatif. L'âge donné, et quand : il avance tout seul, sans demander la date de naissance. */
  age?: { ans: number; le: number }
  /** Facultatif, en cm. Le poids, lui, est dans les pesées. */
  taille?: number
  /** Créé par « Mon sport », sans les questions de musculation : elles viendront si la personne ouvre « Ma salle ». */
  rapide?: true
}
/** Pour quelqu'un qui ne fait que du sport : des réponses neutres, jamais montrées comme les siennes. */
export const profilRapide = (personnage: Profil['personnage']): Profil => ({ objectif: 'forme', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 45, personnage, cibles: [], rapide: true })
/** poids : la première pesée, donnée pendant les questions. */
export type Brouillon = Partial<Profil> & { poids?: number }
export const AGE = { min: 12, max: 100 }
export const TAILLE = { min: 100, max: 250 }

export function ageActuel(p: Pick<Profil, 'age'>, t: number): number | null {
  if (!p.age) return null
  const a = new Date(p.age.le), b = new Date(t)
  const pasEncore = b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())
  return p.age.ans + Math.max(0, b.getFullYear() - a.getFullYear() - (pasEncore ? 1 : 0))
}
/** Avant 18 ans et dès 65 ans : plus de répétitions, départ plus léger (repères de l'ACSM pour les jeunes et de la NSCA pour les plus de 65 ans). */
export const enDouceur = (p: Pick<Profil, 'age'>, t: number): boolean => {
  const a = ageActuel(p, t)
  return a !== null && (a < 18 || a >= 65)
}

const cle = <T extends object>(o: T, x: unknown): x is keyof T => typeof x === 'string' && Object.hasOwn(o, x)
const parmi = <T>(l: readonly T[], x: unknown): x is T => l.includes(x as T)
const entre = (x: unknown, b: { min: number; max: number }): x is number => Number.isInteger(x) && (x as number) >= b.min && (x as number) <= b.max

export function lireBut(quoi: unknown, valeur: unknown): But | null {
  if (!cle(BUTS, quoi) || typeof valeur !== 'number') return null
  return Number.isFinite(valeur) && valeur > 0 && valeur <= BUTS[quoi].max ? { quoi, valeur } : null
}

/** Relit un profil venu du stockage ou d'un fichier. Rend null si une réponse manque ou n'existe pas. */
export function lireProfil(x: unknown): Profil | null {
  if (!x || typeof x !== 'object') return null
  const p = x as Record<string, unknown>
  if (!cle(OBJECTIFS, p.objectif) || !cle(NIVEAUX, p.niveau) || !cle(LIEUX, p.lieu) || !cle(PERSONNAGES, p.personnage)) return null
  if (!parmi(JOURS, p.jours) || !parmi(DUREES, p.duree) || !Array.isArray(p.materiel)) return null
  const materiel = p.materiel
  if (!materiel.every((m) => cle(MATERIEL, m))) return null
  // avant la version 0.13 : un seul but, sans point de départ
  const l = p.cibles ?? (p.but == null ? [] : [{ ...(p.but as object), depart: 0 }])
  if (!Array.isArray(l)) return null
  const cibles: Cible[] = []
  for (const c of l) {
    const b = c && lireBut(c.quoi, c.valeur)
    if (!b || !Number.isFinite(c.depart) || c.depart < 0 || cibles.some((x) => x.quoi === b.quoi)) return null
    cibles.push({ ...b, depart: c.depart })
  }
  const age = p.age as Profil['age']
  if (age !== undefined && !(age && entre(age.ans, AGE) && Number.isFinite(age.le))) return null
  if (p.taille !== undefined && !entre(p.taille, TAILLE)) return null
  return {
    ...(age && { age: { ans: age.ans, le: age.le } }), ...(p.taille !== undefined && { taille: p.taille }), ...(p.rapide === true && { rapide: true as const }),
    objectif: p.objectif, niveau: p.niveau, lieu: p.lieu, jours: p.jours, duree: p.duree, personnage: p.personnage, cibles,
    materiel: (Object.keys(MATERIEL) as Profil['materiel']).filter((m) => materiel.includes(m)),
  }
}

export const texteMateriel = (p: Pick<Profil, 'materiel'>) =>
  p.materiel.length ? p.materiel.map((m) => MATERIEL[m]).join(', ') : 'Sans matériel'
export const texteBut = (b: But) => `${BUTS[b.quoi].nom} : ${String(b.valeur).replace('.', ',')} ${BUTS[b.quoi].unite}`
