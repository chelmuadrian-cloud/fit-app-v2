export const ECRANS = [
  { id: 'salle', nom: 'Ma salle' },
  { id: 'programme', nom: 'Programme' },
  { id: 'progres', nom: 'Progrès' },
  { id: 'moi', nom: 'Mon profil' },
] as const

export type Ecran = (typeof ECRANS)[number]['id']

/** page : ce qui est ouvert dans l'écran, panneaux compris. questions : le parcours du début. */
export type Lieu = { ecran: Ecran; page: string[] } | { seance: 'encours' | 'remplacer' | 'note' | 'plus' } | { fin: string } | { questions: number } | { rejoindre: string }

export const NOMBRE_QUESTIONS = 6

/**
 * L'adresse dit tout ce qui est ouvert, même un panneau (#/programme/ID/jour/2) :
 * le retour du téléphone ferme donc le panneau, puis revient à l'écran d'avant.
 */
export function lireAdresse(hash: string): Lieu {
  const q = /^#\/questions\/([1-9])$/.exec(hash)
  if (q && Number(q[1]) <= NOMBRE_QUESTIONS) return { questions: Number(q[1]) }
  if (hash === '#/seance') return { seance: 'encours' }
  if (hash === '#/seance/remplacer') return { seance: 'remplacer' }
  if (hash === '#/seance/note') return { seance: 'note' }
  if (hash === '#/seance/plus') return { seance: 'plus' }
  const f = /^#\/seance\/fin\/([a-z0-9]+)$/.exec(hash)
  if (f) return { fin: f[1] }
  // un lien d'invitation : le code reste après le #, il ne part jamais vers le site
  const r = /^#\/rejoindre\/([0-9A-Za-z-]{1,40})$/.exec(hash)
  if (r) return { rejoindre: r[1] }
  const m = /^#\/([a-z]+)((?:\/[a-z0-9-]+)*)$/.exec(hash)
  const ecran = ECRANS.find((e) => e.id === m?.[1])?.id
  return ecran ? { ecran, page: m![2].split('/').slice(1) } : { ecran: 'salle', page: [] }
}

/* ---- Avancer et revenir ---- */
/** Les adresses visitées, dans l'ordre. La place de chacune est aussi gardée par le navigateur. */
let pile: string[] = []
let place = 0
let remplace = false
export type Sens = '' | 'avance' | 'recule' | 'onglet'
let sens: Sens = ''
/** Dans quel sens on vient de se déplacer : l'écran glisse de ce côté. */
export const sensActuel = () => sens

export const comparer = (avant: string, ici: string): Sens => {
  const a = avant.split('/'), b = ici.split('/')
  return a[1] !== b[1] ? 'onglet' : b.length > a.length ? 'avance' : b.length < a.length ? 'recule' : ''
}

export function demarrerNavigation() {
  const n = (history.state as { n?: number } | null)?.n
  place = typeof n === 'number' ? n : 0
  pile = []
  pile[place] = location.hash || '#/salle'
  history.replaceState({ n: place }, '')
}

/** À chaque changement d'adresse, avant d'afficher. */
export function noterNavigation() {
  const avant = pile[place] ?? '', ici = location.hash || '#/salle'
  const n = (history.state as { n?: number } | null)?.n
  if (typeof n === 'number') place = n
  else {
    if (!remplace) pile.length = ++place
    history.replaceState({ n: place }, '')
  }
  remplace = false
  pile[place] = ici
  sens = comparer(avant, ici)
}

export const aller = (ou: string) => {
  location.hash = `#/${ou}`
}
/** Comme aller, mais le retour ne revient pas sur l'écran quitté. */
export const remplacerPar = (ou: string) => {
  if (location.hash === `#/${ou}`) return
  remplace = true
  location.replace(`#/${ou}`)
}
/** Remonte à un écran. S'il a déjà été visité, on y revient vraiment : le retour du téléphone reste logique. */
export const retour = (ou: string) => {
  for (let i = place - 1; i >= 0; i--) if (pile[i] === `#/${ou}`) return history.go(i - place)
  remplacerPar(ou)
}
/** L'écran d'avant, quel qu'il soit. */
export const enArriere = (sinon: string) => (place > 0 && pile[place - 1] ? history.back() : remplacerPar(sinon))
