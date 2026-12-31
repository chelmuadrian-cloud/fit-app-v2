/**
 * Les gênes : des zones du corps où la personne a mal, ou préfère se ménager. L’app suspend les hausses et propose des alternatives.
 * Ce sont des données de santé : elles restent sur le téléphone, jamais dans la synchronisation (voir LISTES dans synchro/fiches.ts).
 */
import type { Catalogue, Exercice, Muscle, Precision } from './exercices'
import type { Ligne, Programme } from './programme'

/**
 * exercices : ceux qui sollicitent beaucoup la zone, validés le 28 décembre 2026 ; les 27 de la version 2.27 suivent la même analyse. C'est une analyse des mouvements, pas un avis médical.
 * Ne jamais renommer une zone : les réponses enregistrées s'en servent.
 */
const zone = <T extends { nom: string; cotes?: [string, string]; detail?: string }>(x: T, exercices: string) => ({ cotes: undefined, detail: undefined, ...x, exercices: new Set(exercices.split(' ')) }) as { nom: string; cotes?: [string, string]; detail?: string; exercices: Set<string> }
const M: [string, string] = ['gauche', 'droit'], F: [string, string] = ['gauche', 'droite']
const COURIR = 'course course-duree tapis-course escalier corde burpee-saut sled-push'
export const ZONES = {
  nuque: zone({ nom: 'Nuque' }, 'squat militaire militaire-elastique pompes-pike elevations superman farmers fentes-sac wall-balls shrugs-barre shrugs-halteres elevations-poulie elevations-machine crunch'),
  'haut-dos': zone({ nom: 'Haut du dos' }, 'rowing-barre rowing-halteres tractions superman souleve farmers fentes-sac sled-pull skierg skierg-duree rameur rameur-duree shrugs-barre shrugs-halteres oiseau-poulie oiseau-halteres face-pull pull-over-poulie'),
  'bas-dos': zone({ nom: 'Bas du dos' }, 'souleve souleve-roumain squat rowing-barre swing superman militaire releve-jambes burpee-saut rameur rameur-duree skierg skierg-duree sled-pull farmers fentes-sac wall-balls extension-lombaire oiseau-halteres shrugs-barre crunch'),
  epaule: zone({ nom: 'Épaule', cotes: F }, 'developpe developpe-incline pompes militaire militaire-elastique pompes-pike elevations dips-banc tractions releve-jambes skierg skierg-duree wall-balls burpee-saut squat dips ecartes-inclines ecartes-poulie elevations-poulie elevations-machine oiseau-poulie oiseau-halteres face-pull triceps-tete pull-over-poulie curl-incline'),
  coude: zone({ nom: 'Coude', cotes: M }, 'curl curl-elastique triceps-poulie dips-banc pompes-pike tractions rowing-barre farmers sled-pull skierg skierg-duree dips curl-incline curl-pupitre curl-marteau curl-inverse triceps-tete triceps-inverse poignets-flexion poignets-extension'),
  poignet: zone({ nom: 'Poignet', cotes: M, detail: 'Et la main' }, 'pompes pompes-pike dips-banc burpee-saut developpe militaire curl tractions releve-jambes souleve swing farmers sled-pull corde wall-balls dips curl-incline curl-pupitre curl-inverse triceps-inverse poignets-flexion poignets-extension'),
  hanche: zone({ nom: 'Hanche', cotes: F }, `squat presse goblet squat-halteres squat-corps fentes fentes-corps montees-banc souleve souleve-roumain swing fentes-sac wall-balls releve-jambes rameur rameur-duree squat-bulgare extension-lombaire ${COURIR}`),
  cuisse: zone({ nom: 'Cuisse', cotes: F, detail: 'Devant et derrière' }, `squat presse goblet squat-halteres squat-corps fentes fentes-corps montees-banc souleve souleve-roumain swing fentes-sac wall-balls rameur rameur-duree squat-bulgare leg-extension leg-curl extension-lombaire ${COURIR}`),
  genou: zone({ nom: 'Genou', cotes: M }, `squat squat-halteres goblet fentes fentes-corps montees-banc fentes-sac wall-balls rameur rameur-duree squat-bulgare leg-extension leg-curl ${COURIR}`),
  mollet: zone({ nom: 'Mollet', cotes: M }, `mollets montees-banc mollets-machine mollets-assis leg-curl ${COURIR}`),
  cheville: zone({ nom: 'Cheville', cotes: F, detail: 'Et le pied' }, `mollets montees-banc fentes fentes-corps fentes-sac wall-balls mollets-machine mollets-assis squat-bulgare ${COURIR}`),
}
export type Zone = keyof typeof ZONES
export type Cote = 'g' | 'd'
/** evite : un autre exercice est proposé. Sinon, la progression est suspendue. redemande : « Toujours gêné ? » a déjà eu sa réponse. */
export type Gene = { zone: Zone; cote?: Cote; evite: boolean; le: number; redemande?: true }

export const cleGene = (g: Pick<Gene, 'zone' | 'cote'>) => (g.cote ? `${g.zone}-${g.cote}` : g.zone)
/** Toutes les places à toucher sur le corps, dans l'ordre de la tête aux pieds. */
export const PLACES: Pick<Gene, 'zone' | 'cote'>[] = (Object.keys(ZONES) as Zone[]).flatMap((z): Pick<Gene, 'zone' | 'cote'>[] => (ZONES[z].cotes ? [{ zone: z, cote: 'g' }, { zone: z, cote: 'd' }] : [{ zone: z }]))
export const nomGene = ({ zone: z, cote }: Pick<Gene, 'zone' | 'cote'>) => (cote ? `${ZONES[z].nom} ${ZONES[z].cotes![cote === 'g' ? 0 : 1]}` : ZONES[z].nom)

/** Relit ce qui est enregistré. null : illisible. */
export function lireGenes(x: unknown): Gene[] | null {
  if (x == null) return []
  if (!Array.isArray(x)) return null
  const l: Gene[] = []
  for (const g of x) {
    if (!g || typeof g.zone !== 'string' || !Object.hasOwn(ZONES, g.zone) || typeof g.evite !== 'boolean' || !Number.isFinite(g.le)) return null
    const sur = !!ZONES[g.zone as Zone].cotes
    if (sur ? g.cote !== 'g' && g.cote !== 'd' : g.cote !== undefined) return null
    const y: Gene = { zone: g.zone, ...(sur && { cote: g.cote }), evite: g.evite, le: g.le, ...(g.redemande === true && { redemande: true as const }) }
    if (l.some((z) => cleGene(z) === cleGene(y))) return null
    l.push(y)
  }
  return l
}

/** quoi null : plus rien sur cette zone. Passer de « gêne » à « j'évite » garde la date du début. */
export function changerGene(l: Gene[], ou: Pick<Gene, 'zone' | 'cote'>, evite: boolean | null, t: number): Gene[] {
  const cle = cleGene(ou), avant = l.find((g) => cleGene(g) === cle)
  const reste = l.filter((g) => g !== avant)
  return evite === null ? reste : [...reste, { ...(avant ?? { zone: ou.zone, ...(ou.cote && { cote: ou.cote }), le: t }), evite }]
}

const JOUR = 86_400_000
export const REDEMANDER = 28 * JOUR
/** Après quatre semaines, une seule question : « Toujours gêné ? » */
export const aRedemander = (l: Gene[], t: number): Gene | undefined => l.find((g) => !g.redemande && t - g.le >= REDEMANDER)
export const encoreLa = (l: Gene[], ou: Pick<Gene, 'zone' | 'cote'>): Gene[] => l.map((g) => (cleGene(g) === cleGene(ou) ? { ...g, redemande: true as const } : g))

/** Pour un exercice créé par la personne, l'app ne connaît que le muscle. */
const DU_MUSCLE: Record<Muscle, Zone[]> = {
  pectoraux: ['epaule'], dos: ['haut-dos'], epaules: ['epaule', 'nuque'], biceps: ['coude'], triceps: ['coude'], abdos: ['bas-dos'],
  fessiers: ['hanche'], cuisses: ['cuisse', 'genou', 'hanche'], ischios: ['cuisse', 'hanche', 'bas-dos'], mollets: ['mollet', 'cheville'], avantbras: ['coude', 'poignet'],
}
/** Quand elle a précisé, la partie remplace la famille. Sinon, comme la famille. */
const DE_LA_PARTIE: Partial<Record<Precision, Zone[]>> = { trapezes: ['haut-dos', 'nuque'], lombaires: ['bas-dos'] }
const zonesDe = (e: Pick<Exercice, 'muscles' | 'precis'>) => { const p = e.precis.flatMap((x) => DE_LA_PARTIE[x] ?? []); return p.length ? p : e.muscles.flatMap((m) => DU_MUSCLE[m]) }
export type Touche = { evite: boolean; zones: string }
/** Ce qu'il faut savoir avant de faire cet exercice. null : aucune gêne ne le concerne. le : la gêne la plus récente. */
export function geneDe(e: Pick<Exercice, 'id' | 'perso' | 'muscles' | 'precis'>, l: Gene[] = []): Touche | null {
  const g = l.filter((x) => (e.perso ? zonesDe(e).includes(x.zone) : ZONES[x.zone].exercices.has(e.id)))
  if (!g.length) return null
  // on ne nomme que ce qui décide : une zone à éviter passe avant une simple gêne
  const evite = g.some((x) => x.evite), dits = g.filter((x) => x.evite === evite)
  const noms = [...new Set(dits.map((x) => x.zone))].map((z) => {
    const c = dits.filter((x) => x.zone === z)
    return c.length === 2 ? `${ZONES[z].nom} gauche et ${ZONES[z].cotes![1]}` : nomGene(c[0])
  })
  const suite = noms.map((n, i) => (i ? n[0].toLowerCase() + n.slice(1) : n))
  return { evite, zones: suite.length > 2 ? `${suite.slice(0, 2).join(', ')}…` : suite.join(', ') }
}
export const texteTouche = (t: Touche) => `${t.zones}\u00a0: ${t.evite ? 'à éviter' : 'à ménager'}`

export const conseilGene = (g: Touche) => g.evite ? `${g.zones} à éviter. Remplace ou passe cet exercice.`
  : `${g.zones} à ménager. En cas de douleur, arrête cet exercice.`

/** Les exercices sans gêne d'abord, puis ceux à ménager, puis ceux à éviter. L'ordre ne change pas autrement. */
export const menager = <T extends Pick<Exercice, 'id' | 'perso' | 'muscles' | 'precis'>>(l: T[], genes: Gene[]): T[] => {
  const rang = (e: T) => { const g = geneDe(e, genes); return !g ? 0 : g.evite ? 2 : 1 }
  return genes.length ? [0, 1, 2].flatMap((r) => l.filter((e) => rang(e) === r)) : l
}
/** Les exercices d'un programme concernés par une zone, une fois chacun. */
export const concernes = (progs: Programme[], cat: Catalogue, l: Gene[]): Exercice[] =>
  [...new Set(progs.flatMap((p) => p.seances.flatMap((s) => s.exercices.map((x: Ligne) => x.exercice))))].flatMap((id) => { const e = cat.get(id); return e && geneDe(e, l) ? [e] : [] })
