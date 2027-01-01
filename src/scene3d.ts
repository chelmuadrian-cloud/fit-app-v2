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
type Scene = {
  canvas: HTMLCanvasElement
  textures: () => Promise<unknown>
  montrer: (f: () => Etat3D, densite: (intervalleMs: number) => number, repli: () => void) => void
  arreter: () => void
}
type Fenetre = { Scene3D?: { ouvrir: (leger: boolean) => Promise<Scene> }; FIT3D_BASE?: string }

type Mode = 'normal' | 'leger' | 'image'
/** Une sonde locale, sans enregistrer ni envoyer les caractéristiques de l'appareil.
 * Certains navigateurs acceptent un contexte logiciel malgré failIfMajorPerformanceCaveat. */
export function sonderGraphisme(toile: HTMLCanvasElement, appareil: { hardwareConcurrency?: number; deviceMemory?: number }): Mode {
  const options: WebGLContextAttributes = { failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' }
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null
  try {
    const webgl2 = toile.getContext('webgl2', options)
    gl = webgl2 ?? toile.getContext('webgl', options)
    if (!gl) return 'image'
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const moteur = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(moteur)) return 'image'
    const limite = (n: number | undefined) => n !== undefined && n > 0 && n <= 4
    return limite(appareil.hardwareConcurrency) || limite(appareil.deviceMemory) || gl.getParameter(gl.MAX_TEXTURE_SIZE) <= 4096 ? 'leger' : 'normal'
  } catch {
    return 'image'
  } finally {
    try { gl?.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* contexte déjà perdu */ }
  }
}

let mode: Mode | undefined
export const modeGraphique = () => mode ??= sonderGraphisme(document.createElement('canvas'), navigator)

/** Conserver le détail si la salle suit la cadence. Diminuer d'abord la résolution,
 * puis revenir au dessin (0) si le téléphone reste lent, même en basse résolution. */
export function densiteAdaptative(leger: boolean, pixels: number) {
  let densite = Math.min(leger ? 1 : 2, pixels || 1), retards = 0, blocages = 0
  return (ms: number) => {
    if (ms === 0) { retards = 0; blocages = 0 } // démarrage ou retour au premier plan
    else {
      blocages = ms > 250 ? blocages + 1 : 0
      retards = ms > 60 ? retards + 1 : Math.max(0, retards - 1)
      if (blocages >= 2) return 0
      if (retards >= 6) {
        if (densite <= 0.75) return 0
        densite = Math.max(0.75, densite * 0.66)
        retards = 0
      }
    }
    return densite
  }
}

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
  if (modeGraphique() === 'image') return Promise.reject(new Error('Accélération graphique indisponible'))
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
  chargement ??= chargerScripts(['tenue', 'vestiaire', 'guide']).then(() => (window as Fenetre).Scene3D!.ouvrir(modeGraphique() === 'leger'))
  chargement.catch(() => {
    chargement = null
  })
  return chargement
}
