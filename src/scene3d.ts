import type { Look } from './atelier'

/** Relie l'app à la salle en 3D (public/3d). Tout se charge à la première séance guidée, puis reste sur le téléphone. */
export type Etat3D = {
  id: string
  suivant?: string | null
  perso: 'f' | 'h'
  phase: 'prep' | 'serie' | 'repos'
  /** Secondes depuis le début de la phase, et avant la suite. */
  t: number
  reste: number
  tempo: number
  /** Le teint, les cheveux et les couleurs de la personne. Pendant l'exercice, elle garde une tenue près du corps : on voit les muscles qui travaillent. */
  look: Look
  /** false : le corps sans les couleurs des muscles. */
  couleurs?: boolean
}
/** Muscle visé, aide, stabilise : les mêmes couleurs sur le corps (public/3d/moteur.js) et dans la légende (style.css). Un test vérifie qu'elles sont pareilles partout. */
export const MUSCLES_3D = ['#ee8a24', '#3e7090', '#efe6bd'] as const
type Scene = { canvas: HTMLCanvasElement; textures: () => Promise<unknown>; montrer: (f: () => Etat3D) => void; arreter: () => void }
type Fenetre = { Scene3D?: { ouvrir: () => Promise<Scene> }; FIT3D_BASE?: string }

/** Chaque exercice du catalogue, et le nom de son mouvement dans public/3d. */
const MOUVEMENTS: Record<string, string> = {
  squat: 'sqb', presse: 'press', goblet: 'goblet', 'squat-halteres': 'sqh', 'squat-corps': 'sqc', fentes: 'fente', 'montees-banc': 'step', 'fentes-corps': 'fentec',
  souleve: 'sdt', 'souleve-roumain': 'sdtr', 'hip-thrust': 'hip', swing: 'swing', pont: 'pont', mollets: 'mollets',
  developpe: 'dc', 'developpe-halteres': 'dch', 'developpe-incline': 'incl', pompes: 'pompe4', militaire: 'mil', 'militaire-elastique': 'mile', 'pompes-pike': 'pike',
  'rowing-barre': 'row', 'tirage-horizontal': 'tirh', 'rowing-halteres': 'rowh', 'rowing-elastique': 'rowe', superman: 'sup', 'tirage-vertical': 'tirv', tractions: 'trac',
  elevations: 'lat', curl: 'curl', 'curl-elastique': 'curle', 'triceps-poulie': 'tri', 'dips-banc': 'dips', gainage: 'gain4', 'releve-jambes': 'jambes',
  course: 'run', velo: 'velo', corde: 'corde', skierg: 'ski', 'sled-push': 'spush', 'sled-pull': 'spull', 'burpee-saut': 'burpee', rameur: 'rameur', farmers: 'farm', 'fentes-sac': 'fentesac', 'wall-balls': 'wall',
  'tapis-marche': 'marche', 'tapis-course': 'tapis', elliptique: 'elliptique', escalier: 'escalier', 'rameur-duree': 'rameur', 'skierg-duree': 'ski', 'course-duree': 'run',
  dips: 'dipb', 'ecartes-inclines': 'ecinc', 'ecartes-poulie': 'ecp', 'curl-incline': 'cinc', 'curl-pupitre': 'cpup', 'curl-marteau': 'marteau', 'elevations-poulie': 'latp', 'elevations-machine': 'latm', 'oiseau-poulie': 'oisp', 'oiseau-halteres': 'oish', 'face-pull': 'facep', 'triceps-tete': 'tritete', 'triceps-inverse': 'triinv', 'pull-over-poulie': 'pullov',
  'tirage-serre': 'tirvs', 'extension-lombaire': 'lombe', 'shrugs-barre': 'shrb', 'shrugs-halteres': 'shrh', 'squat-bulgare': 'bulg', 'leg-extension': 'legext', 'leg-curl': 'legcurl', 'mollets-machine': 'molm', 'mollets-assis': 'molass', 'curl-inverse': 'curlinv', 'poignets-flexion': 'pflex', 'poignets-extension': 'pext', crunch: 'crunch',
}
/** Ces mouvements commencent par l'effort : la note haute sonne au départ, la note grave au retour. */
const TIRER = ['sdt', 'trac', 'rowh', 'step', 'hip', 'swing', 'pont', 'mollets', 'mil', 'mile', 'lat', 'row', 'tirh', 'rowe', 'tirv', 'jambes', 'sup', 'curl', 'curle', 'tri',
  'cinc', 'cpup', 'marteau', 'latp', 'latm', 'oisp', 'oish', 'facep', 'ecp', 'triinv', 'pullov', 'tirvs', 'lombe', 'shrb', 'shrh', 'legext', 'legcurl', 'molm', 'molass', 'curlinv', 'pflex', 'pext', 'crunch']
export const commenceParLEffort = (exercice: string) => TIRER.includes(MOUVEMENTS[exercice])
export const mouvement = (exercice: string): string | null => MOUVEMENTS[exercice] ?? null

/** Les morceaux de la 3D, dans l'ordre. Chacun ne se charge qu'une fois. */
const charges = new Map<string, Promise<void>>()
let suite: Promise<unknown> = Promise.resolve()
const COMMUNS = ['three.min', 'corps', 'moteur', 'scene', 'exercices']
export function chargerScripts(noms: string[]): Promise<void> {
  const f = window as Fenetre
  f.FIT3D_BASE = `${import.meta.env.BASE_URL}3d/`
  const un = (nom: string) => new Promise<void>((ok, non) => {
    const s = document.createElement('script')
    s.src = `${f.FIT3D_BASE}${nom}.js`
    s.onload = () => ok()
    s.onerror = () => { s.remove(); charges.delete(nom); non(new Error(`3D : ${nom} manque`)) }
    document.head.append(s)
  })
  const tout = suite.then(async () => {
    // Transferts en parallèle, exécution dans l’ordre des dépendances.
    const manquants = [...COMMUNS, ...noms].filter((nom) => !charges.has(nom))
    for (const nom of manquants.slice(1)) {
      const lien = document.createElement('link')
      lien.rel = 'preload'
      lien.as = 'script'
      lien.href = `${f.FIT3D_BASE}${nom}.js`
      lien.onload = lien.onerror = () => lien.remove()
      document.head.append(lien)
    }
    for (const nom of manquants) {
      charges.set(nom, un(nom))
      await charges.get(nom)
    }
  })
  suite = tout.catch(() => {})
  return tout
}
let chargement: Promise<Scene> | null = null
export function ouvrirScene(): Promise<Scene> {
  chargement ??= chargerScripts(['tenue', 'vestiaire', 'guide']).then(() => (window as Fenetre).Scene3D!.ouvrir())
  chargement.catch(() => {
    chargement = null
  })
  return chargement
}
