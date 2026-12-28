import { BOUTIQUE_VIDE, lireBoutique, type Boutique } from './boutique'
import { catalogue, lirePerso, type Perso } from './exercices'
import { lireProfil, type Profil } from './profil'
import { lirePesees, type Pesee } from './objectifs'
import { lireProgramme, type Programme } from './programme'
import { lireButs, type ButAtteint } from './trophees'
import { NOM_BASE } from '../identite'
import { lirePreferences, lireSeanceFaite, PREFERENCES, type EnCours, type Preferences, type SeanceFaite } from './seance'

/** programme : celui qu'on suit. autres : ceux qui sont de côté. */
/** Tout ce que l'app garde. Une valeur absente du téléphone vaut null ou une liste vide. */
export type Donnees = { profil: Profil | null; programme: Programme | null; autres: Programme[]; pesees: Pesee[]; perso: Perso[]; encours: EnCours | null; historique: SeanceFaite[]; preferences: Preferences; bilan: number | null; boutique: Boutique; buts: ButAtteint[]; photo: { cle: string; image: string } | null; sauts: string[] }
export const VIDE: Donnees = { profil: null, programme: null, autres: [], pesees: [], perso: [], encours: null, historique: [], preferences: PREFERENCES, bilan: null, boutique: BOUTIQUE_VIDE, buts: [], photo: null, sauts: [] }
/** Ce qu'on peut écrire. Les séances s'ajoutent ou se corrigent une par une ; seule une suppression demandée, avec « Annuler », en enlève. */
export type Ecriture = Partial<Omit<Donnees, 'historique'>> & { seances?: SeanceFaite[]; supprimer?: string[] }

/**
 * Une entrée par version de la base, dans l'ordre. On n'en modifie jamais une déjà publiée :
 * on en ajoute une nouvelle, avec son test, pour que les données existantes soient conservées.
 */
export const MIGRATIONS: ((base: IDBDatabase, t: IDBTransaction) => void)[] = [
  (base) => {
    base.createObjectStore('reglages')
  },
  // étape 4 : les séances faites, une fiche chacune
  (base) => {
    base.createObjectStore('seances', { keyPath: 'id' })
  },
]

const attendre = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, non) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => non(r.error)
  })

export function ouvrir(migrations = MIGRATIONS): Promise<IDBDatabase> {
  const r = indexedDB.open(NOM_BASE, migrations.length)
  r.onupgradeneeded = (e) => {
    for (const m of migrations.slice(e.oldVersion)) m(r.result, r.transaction!)
  }
  return attendre(r).then((base) => {
    // laisse une version plus récente, ouverte ailleurs, faire évoluer la base
    base.onversionchange = () => base.close()
    return base
  })
}

async function avec<T>(mode: IDBTransactionMode, faire: (reglages: IDBObjectStore, seances: IDBObjectStore) => Promise<T>): Promise<T> {
  const base = await ouvrir()
  try {
    const t = base.transaction(['reglages', 'seances'], mode)
    const fini = new Promise<void>((ok, non) => {
      t.oncomplete = () => ok()
      t.onabort = t.onerror = () => non(t.error)
    })
    const [valeur] = await Promise.all([faire(t.objectStore('reglages'), t.objectStore('seances')), fini])
    return valeur
  } finally {
    base.close()
  }
}

/** Vérifie un ensemble de données. Rend null si quelque chose est illisible : on ne jette jamais rien en silence. */
export function lireDonnees(x: { profil?: unknown; programme?: unknown; autres?: unknown; pesees?: unknown; perso?: unknown; historique?: unknown; boutique?: unknown; buts?: unknown }): Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo' | 'sauts'> | null {
  const profil = x.profil == null ? null : lireProfil(x.profil)
  if (x.profil != null && !profil) return null
  if (x.perso != null && !Array.isArray(x.perso)) return null
  const perso = ((x.perso ?? []) as unknown[]).map(lirePerso)
  if (perso.includes(null)) return null
  const programme = x.programme == null ? null : lireProgramme(x.programme, catalogue(perso as Perso[]))
  if (x.programme != null && !programme) return null
  if (x.autres != null && !Array.isArray(x.autres)) return null
  const autres = ((x.autres ?? []) as unknown[]).map((y) => lireProgramme(y, catalogue(perso as Perso[])))
  const ids = [programme, ...autres].flatMap((p) => (p ? [p.id] : []))
  if (autres.includes(null) || new Set(ids).size !== ids.length) return null
  const pesees = lirePesees(x.pesees)
  if (!pesees) return null
  if (x.historique != null && !Array.isArray(x.historique)) return null
  const historique = ((x.historique ?? []) as unknown[]).map(lireSeanceFaite)
  if (historique.includes(null)) return null
  const boutique = lireBoutique(x.boutique)
  const buts = lireButs(x.buts)
  if (!boutique || !buts) return null
  return { profil, programme, autres: autres as Programme[], pesees, boutique, buts, perso: perso as Perso[], historique: historique as SeanceFaite[] }
}

/** La séance ouverte est écrite par l'app elle-même : on vérifie seulement qu'elle est utilisable. */
const lireEnCours = (x: unknown): EnCours | null => {
  const e = x as EnCours | null | undefined
  const ok = e && Array.isArray(e.lignes) && e.lignes[e.i] && ['serie', 'repos', 'bilan'].includes(e.phase) && e.lignes.every((l) => Array.isArray(l.faites))
  return ok ? e : null
}

export async function charger(): Promise<Donnees> {
  const [profil, programme, autres, pesees, perso, encours, preferences, bilan, boutique, buts, photo, sauts, historique] = await avec('readonly', (r, s) =>
    Promise.all([attendre(r.get('profil')), attendre(r.get('programme')), attendre(r.get('autres')), attendre(r.get('pesees')), attendre(r.get('perso')), attendre(r.get('encours')), attendre(r.get('preferences')), attendre(r.get('bilan')), attendre(r.get('boutique')), attendre(r.get('buts')), attendre(r.get('photo')), attendre(r.get('sauts')), attendre(s.getAll())]))
  const d = lireDonnees({ profil, programme, autres, pesees, perso, historique, boutique, buts })
  if (!d) throw new Error('Données enregistrées illisibles')
  return { ...d, encours: lireEnCours(encours), preferences: lirePreferences(preferences), bilan: typeof bilan === 'number' ? bilan : null, photo: typeof photo?.image === 'string' ? photo : null, sauts: Array.isArray(sauts) ? sauts.filter((x) => typeof x === 'string') : [] }
}

// les enregistrements se suivent dans l'ordre des gestes, même très rapides
let file: Promise<unknown> = Promise.resolve()

/** Enregistre tout ou rien : si une partie échoue, le téléphone garde l'état précédent. */
export function enregistrer({ seances, supprimer, ...x }: Ecriture): Promise<void> {
  const suite = file.then(() =>
    avec('readwrite', async (r, s) => {
      await Promise.all([
        ...Object.entries(x).map(([cle, valeur]) => attendre(r.put(valeur, cle))),
        ...(seances ?? []).map((f) => attendre(s.put(f))),
        ...(supprimer ?? []).map((id) => attendre(s.delete(id))),
      ])
    }))
  file = suite.catch(() => {})
  return suite
}

/** Une clé à part des données d'entraînement (la connexion au compte) : jamais dans une sauvegarde, mais effacée par « Tout effacer ». */
export const lireCle = (cle: string): Promise<unknown> => avec('readonly', (r) => attendre(r.get(cle)))
export function ecrireCle(cle: string, valeur: unknown): Promise<void> {
  const suite = file.then(() => avec('readwrite', async (r) => { await (valeur === null ? attendre(r.delete(cle)) : attendre(r.put(valeur, cle))) }))
  file = suite.catch(() => {})
  return suite
}

/** Remet l'app à zéro : profil, programme, séances, achats, trophées. Rien ne reste sur le téléphone. */
export function toutEffacer(): Promise<void> {
  const suite = file.then(() => avec('readwrite', async (r, s) => {
    await Promise.all([attendre(r.clear()), attendre(s.clear())])
  }))
  file = suite.catch(() => {})
  return suite
}

/** L'état de l'app après une écriture. */
export function appliquer(d: Donnees, { seances = [], supprimer = [], ...x }: Ecriture): Donnees {
  if (!seances.length && !supprimer.length) return { ...d, ...x }
  const partent = new Set([...seances.map((f) => f.id), ...supprimer])
  return { ...d, ...x, historique: [...d.historique.filter((f) => !partent.has(f.id)), ...seances] }
}
