export const ECRANS = [
  { id: 'salle', nom: 'Ma salle' },
  { id: 'programme', nom: 'Programme' },
  { id: 'progres', nom: 'Progrès' },
  { id: 'moi', nom: 'Mon profil' },
] as const

export type Ecran = (typeof ECRANS)[number]['id']

/** page : ce qui est ouvert dans l'écran, panneaux compris. questions : le parcours du début. */
export type Lieu = { ecran: Ecran; page: string[] } | { seance: 'encours' | 'remplacer' | 'note' | 'historique' | 'plus' } | { fin: string } | { questions: number } | { rejoindre: string }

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
  if (hash === '#/seance/historique') return { seance: 'historique' }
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

/** Un objectif ouvert garde son onglet en arrière-plan. Mon sport démarre sur les heures. */
export function ongletProgres(page: string | undefined, sportif: boolean) {
  if (page === 'seances' || page === 'exercices') return page
  if (sportif) return 'heures'
  if (page === 'objectif' || page === 'objectifs') return 'objectifs'
  return 'seances'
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


/** Un cadre et ses préférences appartiennent à une visite. Une nouvelle branche de l'historique repart de zéro. */
const visites: Map<string, string | number>[] = []
export const visite = () => (visites[place] ??= new Map<string, string | number>())
export const provenance = () => pile[place - 1]?.slice(2)
const marquer = () => {
  const avant = provenance()
  history.replaceState({ n: place, avant: avant?.startsWith('rejoindre/') ? undefined : avant }, '')
}

let apresRetour: { suite: string; remplacer: boolean } | undefined

/** Rouvrir une fiche après un ajout sans revenir sur les sélecteurs déjà validés. */
export function ouvrirDepuis(parent: string, suite: string) {
  if (!place) return remplacerPar(suite)
  const i = pile.lastIndexOf('#/' + parent, place - 1)
  if (i < 0) return remplacerPar(suite)
  apresRetour = { suite, remplacer: false }
  history.go(i - place)
}

/** Une fois le profil validé, la destination remplace la branche des questions. */
export function finirQuestions() {
  const suite = 'programme'
  let debut = place
  while (debut > 0 && pile[debut - 1]?.startsWith('#/questions/')) debut--
  if (debut > 0 && pile[debut - 1]) debut--
  if (debut === place) return remplacerPar(suite)
  apresRetour = { suite, remplacer: pile[debut]?.startsWith('#/questions/') ?? false }
  history.go(debut - place)
}

/** Revenir à l'onglet exact, y compris après un rechargement du bilan. */
export function origineBilanIA() {
  const avant = provenance()
  return avant === 'progres/exercices' || avant === 'progres/objectifs' || avant === 'progres/seances' ? avant : 'progres'
}

/** Accès directs et liens extérieurs ont un repli. Une suppression ne doit pas rouvrir un exercice devenu vide. */
export function origineSeance(sinon: string, suppression = false) {
  const avant = provenance() ?? ''
  if (/^(?:programme|progres(?:\/seances)?|(?:programme|salle)\/(?:mois\/)?(?:jour\/)?\d{4}-\d\d-\d\d)$/.test(avant)) return avant
  if (/^progres\/exercice\/[a-z0-9-]+\/seances$/.test(avant)) return suppression ? 'progres/exercices' : avant
  return sinon
}

export function demarrerNavigation() {
  const n = (history.state as { n?: number } | null)?.n
  place = typeof n === 'number' ? n : 0
  pile = []
  visites.length = 0
  if (place > 0 && history.state?.avant) pile[place - 1] = '#/' + history.state.avant
  pile[place] = location.hash || '#/salle'
  marquer()
}

/** À chaque changement d'adresse, avant d'afficher. */
export function noterNavigation() {
  const avant = pile[place] ?? '', ici = location.hash || '#/salle'
  const n = (history.state as { n?: number } | null)?.n
  if (typeof n === 'number') place = n
  else {
    if (!remplace) pile.length = visites.length = ++place
    else visites[place] = new Map()
    marquer()
  }
  remplace = false
  pile[place] = ici
  sens = comparer(avant, ici)
  if (apresRetour) {
    const { suite, remplacer } = apresRetour
    apresRetour = undefined
    if (remplacer) remplacerPar(suite)
    else aller(suite)
  }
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
