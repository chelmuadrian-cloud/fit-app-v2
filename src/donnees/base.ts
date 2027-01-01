import { POIDS_MAX } from './charges'
import { accesTiroirs, prefixeEcartees, tiroirAccessible } from './acces-tiroirs'
import { BOUTIQUE_VIDE, lireBoutique, type Boutique } from './boutique'
import { catalogue, EXERCICES, lirePerso, nomDOrigine, type Perso } from './exercices'
import { lireGenes, type Gene } from './genes'
import { estPret, leVrai } from './pret'
import { lireProfil, type Profil } from './profil'
import { lirePesees, type Pesee } from './objectifs'
import { lireProgramme, type Programme } from './programme'
import { reprendreSauts } from './semaine'
import { lireMonSport, SPORT_VIDE, type MonSport } from './sport'
import { lireButs, type ButAtteint } from './trophees'
import { NOM_BASE } from '../identite'
import { assembler, canon, cleSeance, differences, enFiches, LISTES, type Listes } from '../synchro/fiches'
import { lirePreferences, lireSeanceFaite, PREFERENCES, type EnCours, type Preferences, type SeanceFaite } from './seance'

/** programme : celui qu'on suit. autres : ceux qui sont de côté. */
/** Tout ce que l'app garde. Une valeur absente du téléphone vaut null ou une liste vide. */
export type Donnees = { profil: Profil | null; programme: Programme | null; autres: Programme[]; pesees: Pesee[]; perso: Perso[]; encours: EnCours | null; historique: SeanceFaite[]; preferences: Preferences; bilan: number | null; boutique: Boutique; buts: ButAtteint[]; photo: { cle: string; image: string } | null; genes: Gene[]; sport: MonSport }
export const VIDE: Donnees = { profil: null, programme: null, autres: [], pesees: [], perso: [], encours: null, historique: [], preferences: PREFERENCES, bilan: null, boutique: BOUTIQUE_VIDE, buts: [], photo: null, genes: [], sport: SPORT_VIDE }
/** Ce qu'on peut écrire. Les séances s'ajoutent ou se corrigent une par une ; seule une suppression demandée, avec « Annuler », en enlève. */
export type Ecriture = Partial<Omit<Donnees, 'historique'>> & {
  seances?: SeanceFaite[]
  supprimer?: string[]
  /** Vue au moment de l'aperçu. Sert au contrôle, jamais écrite telle quelle. */
  restauration?: Donnees
}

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
  // étape C : ce qui reste à envoyer, et les données d'une autre personne rangées à part
  (base) => {
    base.createObjectStore('synchro', { keyPath: 'cle' })
    base.createObjectStore('tiroirs', { keyPath: 'cle' })
  },
]

export const attendre = <T>(r: IDBRequest<T>) =>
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

/** Tout se passe dans une seule transaction : tout, ou rien. Une erreur annule ce qui était déjà écrit. */
export async function avec<T>(mode: IDBTransactionMode, faire: (reglages: IDBObjectStore, seances: IDBObjectStore, synchro: IDBObjectStore, tiroirs: IDBObjectStore) => Promise<T>): Promise<T> {
  const base = await ouvrir()
  try {
    const t = base.transaction(['reglages', 'seances', 'synchro', 'tiroirs'], mode)
    const fini = new Promise<void>((ok, non) => {
      t.oncomplete = () => ok()
      t.onabort = t.onerror = () => non(t.error)
    })
    const fait = faire(t.objectStore('reglages'), t.objectStore('seances'), t.objectStore('synchro'), t.objectStore('tiroirs')).catch((e) => {
      try { t.abort() } catch { /* déjà finie */ }
      throw e
    })
    // l'annulation fait aussi échouer « fini » : c'est la vraie raison qu'on rend
    fini.catch(() => {})
    const valeur = await fait
    await fini
    return valeur
  } finally {
    base.close()
  }
}

/** Vérifie un ensemble de données. Rend null si quelque chose est illisible : on ne jette jamais rien en silence. */
export function lireDonnees(x: { profil?: unknown; programme?: unknown; autres?: unknown; pesees?: unknown; perso?: unknown; historique?: unknown; boutique?: unknown; buts?: unknown; genes?: unknown; sport?: unknown }): Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo'> | null {
  const profil = x.profil == null ? null : lireProfil(x.profil)
  if (x.profil != null && !profil) return null
  if (x.perso != null && !Array.isArray(x.perso)) return null
  const lus = ((x.perso ?? []) as unknown[]).map(lirePerso)
  if (lus.includes(null) || new Set(lus.map((e) => e!.id)).size !== lus.length) return null
  const perso = lus.filter((e) => !estPret(e!.id))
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
  if (historique.includes(null) || new Set(historique.map((s) => s!.id)).size !== historique.length) return null
  const boutique = lireBoutique(x.boutique)
  const buts = lireButs(x.buts)
  const genes = lireGenes(x.genes)
  const sport = lireMonSport(x.sport)
  if (!boutique || !buts || !genes || !sport) return null
  return { genes, sport, profil, programme, autres: autres as Programme[], pesees, boutique, buts, perso: perso as Perso[], historique: historique as SeanceFaite[] }
}

/** La séance ouverte est écrite par l'app elle-même : on vérifie seulement qu'elle est utilisable. */
const lireEnCours = (x: unknown): EnCours | null => {
  const e = x as EnCours | null | undefined
  const ok = e && Array.isArray(e.lignes) && e.lignes[e.i] && ['serie', 'repos', 'bilan'].includes(e.phase) && e.lignes.every((l) => Array.isArray(l.faites))
  if (ok && e && typeof e.poids === 'number' && e.poids > POIDS_MAX) {
    e.poids = null
    e.chrono = null
  }
  return ok ? { ...e, lignes: e.lignes.map((l) => (estPret(l.exercice) ? { ...l, exercice: leVrai(l.exercice), nom: EXERCICES.find((y) => y.id === leVrai(l.exercice))!.nom } : l)) } : null
}

// Anciennes charges décalées au-delà de la limite. Ne travailler que sur la copie
// renvoyée par IndexedDB, sans modifier le lecteur strict des imports ou du serveur.
type AVerifier = { exercice: number; serie: number; kg: number }
const anomalies = new WeakMap<SeanceFaite, AVerifier[]>()
export const chargesARevoir = (f: SeanceFaite) => anomalies.get(f)

function retrouverCharges(h: SeanceFaite[]) {
  const problemes = new Map<string, AVerifier[]>()
  for (const f of h) {
    if (!Array.isArray(f?.exercices)) continue
    const liste: AVerifier[] = []
    f.exercices.forEach((e, exercice) => {
      if (!Array.isArray(e?.series)) return
      e.series.forEach((s, serie) => {
        if (typeof s?.poids === 'number' && Number.isFinite(s.poids) && s.poids > POIDS_MAX) {
          liste.push({ exercice, serie, kg: s.poids })
          s.poids = null
        }
      })
    })
    if (liste.length) problemes.set(f.id, liste)
  }
  return problemes
}

/** Même correction locale que charger(), sans toucher à la copie brute destinée au secours. */
export function lireSeanceLocale(x: SeanceFaite): SeanceFaite | null {
  const f = lireSeanceFaite(x)
  if (f) return f
  const copie = structuredClone(x)
  return retrouverCharges([copie]).size ? lireSeanceFaite(copie) : null
}

// Une correction ne doit pas cacher les autres séries de la même séance.
function garderAlertes(f: SeanceFaite, avant: SeanceFaite, liste: AVerifier[]) {
  const reste = liste.filter(({ exercice: i, serie: j }) => {
    const a = avant.exercices[i], e = f.exercices[i]
    return e?.exercice === a?.exercice && e?.series[j]?.poids === null && e.series[j].le === a?.series[j]?.le
  })
  if (reste.length) anomalies.set(f, reste)
}

// Le propriétaire est lu dans la même transaction que les séances. Il reste hors
// des données exportables et ne change pas si un autre onglet change de compte.
export const CLE_PROPRIETAIRE = 'proprietaire'
const proprietaires = new WeakMap<Donnees, string>()
export const proprietaireDe = (d: Donnees) => proprietaires.get(d)
function attribuer(d: Donnees, id: string | undefined): Donnees {
  if (id) proprietaires.set(d, id)
  return d
}

export async function charger(): Promise<Donnees> {
  const [profil, programme, autres, pesees, perso, encours, preferences, bilan, boutique, buts, photo, sauts, genes, sport, historique, originaux, qui] = await avec('readonly', (r, s) =>
    Promise.all([attendre(r.get('profil')), attendre(r.get('programme')), attendre(r.get('autres')), attendre(r.get('pesees')), attendre(r.get('perso')), attendre(r.get('encours')), attendre(r.get('preferences')), attendre(r.get('bilan')), attendre(r.get('boutique')), attendre(r.get('buts')), attendre(r.get('photo')), attendre(r.get('sauts')), attendre(r.get('genes')), attendre(r.get('sport')), attendre(s.getAll()),
      attendre(r.getAll(IDBKeyRange.bound('avant-charge/', 'avant-charge/\uffff'))), attendre(r.get(CLE_PROPRIETAIRE))]))
  const lus = { profil, programme, autres, pesees, perso, historique, boutique, buts, genes, sport }
  let d = lireDonnees(lus)
  if (!d) {
    const problemes = retrouverCharges(historique)
    if (problemes.size) {
      d = lireDonnees(lus)
      for (const f of d?.historique ?? []) {
        const liste = problemes.get(f.id)
        if (liste) anomalies.set(f, liste)
      }
    }
  }
  if (!d) throw new Error('Données enregistrées illisibles')
  if (originaux.length) {
    const listes = retrouverCharges(originaux)
    const actuelles = new Map(d.historique.map((f) => [f.id, f]))
    for (const avant of originaux) {
      const f = actuelles.get(avant.id), liste = listes.get(avant.id)
      if (f && liste && !anomalies.has(f)) garderAlertes(f, avant, liste)
    }
  }
  // jusqu'à la version 2.28, les séances sautées restaient à part, sur ce téléphone
  if (Array.isArray(sauts) && sauts.length) {
    const p = d.programme && reprendreSauts(d.programme, sauts)
    if (p !== d.programme) await enregistrer({ programme: p })
    d.programme = p
    await avec('readwrite', (r) => attendre(r.delete('sauts')))
  }
  return attribuer({ ...d, encours: lireEnCours(encours), preferences: lirePreferences(preferences), bilan: typeof bilan === 'number' ? bilan : null, photo: typeof photo?.image === 'string' ? photo : null }, qui?.id)
}

// les enregistrements se suivent dans l'ordre des gestes, même très rapides
let file: Promise<unknown> = Promise.resolve()

/** Écrit après tout ce qui attend déjà. */
export function enFile<T>(faire: () => Promise<T>): Promise<T> {
  const suite = file.then(faire)
  file = suite.catch(() => {})
  return suite
}

/** Vérifier à nouveau si un autre geste s'est ajouté pendant la lecture. */
export async function apresEcritures<T>(lire: () => Promise<T>): Promise<T> {
  for (;;) {
    const derniere = file
    await derniere
    if (file !== derniere) continue
    // Deux contrôles simultanés ne se remettent pas l'un l'autre dans la file.
    const valeur = await lire()
    if (file === derniere) return valeur
  }
}

/**
 * L'état d'une fiche. le : quand elle a changé ici. n : augmente à chaque changement, pour savoir si elle a bougé pendant un envoi.
 * rev : la dernière version vue du serveur, 0 si aucune. sale : à envoyer. archiver : la version du serveur a perdu, il doit la garder.
 * bloquee : écrite par une app plus récente, on n'y touche pas avant la mise à jour.
 */
export type Marque = { cle: string; le: number; n: number; rev: number; sale: boolean; supprime?: true; archiver?: true; bloquee?: true }
export async function marquer(m: IDBObjectStore, cle: string, t: number, supprime: boolean): Promise<void> {
  const a = (await attendre(m.get(cle))) as Marque | undefined
  await attendre(m.put({ cle, le: t, n: (a?.n ?? 0) + 1, rev: a?.rev ?? 0, sale: true, ...(supprime && { supprime: true as const }), ...(a?.archiver && { archiver: true as const }), ...(a?.bloquee && { bloquee: true as const }) } satisfies Marque))
}

export async function lireListes(r: IDBObjectStore): Promise<Listes | null> {
  const x = Object.fromEntries(await Promise.all(LISTES.map(async (k) => [k, await attendre(r.get(k))])))
  return lireDonnees(x)
}
export const ecrireListes = (r: IDBObjectStore, l: Partial<Listes>) => Promise.all(Object.entries(l).map(([cle, valeur]) => attendre(r.put(valeur, cle))))

export class ConflitSeance extends Error {}
export const memeSeance = (avant: Donnees | undefined, encours: EnCours | null, proprietaire: string | undefined) =>
  proprietaire === (avant && proprietaireDe(avant)) && canon(encours) === canon(avant?.encours ?? null)

export class ConflitRestauration extends Error {}
export const CLE_RETOUR = 'avant-restauration'

/** Comparer la vue à la base dans la transaction qui va remplacer ou effacer.
 * Une séance terminée dans un autre onglet entre l'aperçu et le clic doit rester intacte. */
async function verifierVue(r: IDBObjectStore, s: IDBObjectStore, vue: Donnees) {
  const [qui, encours, listes, genes, seances] = await Promise.all([
    attendre(r.get(CLE_PROPRIETAIRE)), attendre(r.get('encours')), lireListes(r),
    attendre(r.get('genes')), attendre(s.getAll()),
  ])
  const conflit = () => new ConflitRestauration('Les données ont changé. Actualise l’app avant de réessayer.')
  if (encours != null || vue.encours) throw new ConflitRestauration('Termine d’abord ta séance en cours.')
  if (qui?.id !== proprietaireDe(vue) || !listes || LISTES.some((k) => canon(listes[k]) !== canon(vue[k])) ||
      canon(lireGenes(genes)) !== canon(vue.genes) || seances.length !== vue.historique.length) throw conflit()
  const avant = new Map(vue.historique.map((f) => [f.id, f]))
  for (const x of seances) {
    const f = lireSeanceLocale(x), lue = f && avant.get(f.id)
    if (!f || !lue || (JSON.stringify(f) !== JSON.stringify(lue) && canon(f) !== canon(lue))) throw conflit()
  }
}

function verifierIds(seances: SeanceFaite[], supprimer: string[]) {
  const ids = new Set(seances.map((f) => f.id))
  if (ids.size !== seances.length || supprimer.some((id) => ids.has(id))) throw new Error('Séance en double')
}

/**
 * Enregistre tout ou rien : si une partie échoue, le téléphone garde l'état précédent.
 * avant : ce que l'écran montrait. Seul ce qui a changé à l'écran s'écrit : un programme arrivé d'un autre téléphone pendant ce temps n'est ni effacé ni remplacé.
 */
export function enregistrer({ seances, supprimer, restauration, ...x }: Ecriture, avant?: Donnees, t = Date.now()): Promise<void> {
  return enFile(() => avec('readwrite', async (r, s, m) => {
    // Refuser le lot entier, y compris la fermeture de la séance, si sa relecture échouerait.
    if (seances?.length) verifierIds(seances, supprimer ?? [])
    for (const f of seances ?? []) if (!lireSeanceFaite(f)) throw new Error('Séance illisible')
    if (restauration) {
      await verifierVue(r, s, restauration)
      // Un seul retour local, remplacé uniquement si toute la transaction réussit.
      // Liste explicite pour exclure les identifiants de connexion et les images.
      if (restauration.profil) {
        const { profil, programme, autres, pesees, perso, historique, boutique, buts, genes, sport } = restauration
        const copie = { profil, programme, autres, pesees, perso, historique, boutique, buts, genes, sport }
        await attendre(r.put({ le: t, proprietaire: proprietaireDe(restauration), copie }, CLE_RETOUR))
      }
    }
    // La file ne couvre qu'une fenêtre. Comparer dans la transaction qui va écrire,
    // y compris au départ (null avant) et à la clôture (null après).
    if ('encours' in x) {
      const [ici, qui] = await Promise.all([attendre(r.get('encours')), attendre(r.get(CLE_PROPRIETAIRE))])
      if (!memeSeance(avant, lireEnCours(ici), qui?.id)) {
        throw new ConflitSeance('La séance ou le compte a changé.')
      }
    }
    const listes = Object.fromEntries(Object.entries(x).filter(([k]) => (LISTES as readonly string[]).includes(k))) as Partial<Listes>
    if (Object.keys(listes).length) {
      const ici = await lireListes(r)
      if (!ici) await ecrireListes(r, listes)
      else {
        // un exercice créé ne s'enlève pas : un programme venu d'un autre téléphone peut s'en servir
        if (listes.perso) listes.perso = [...listes.perso, ...ici.perso.filter((e) => !listes.perso!.some((y) => y.id === e.id))]
        const vu: Listes = avant ?? ici
        const { mises, enlevees } = differences(enFiches(vu), enFiches({ ...vu, ...listes }))
        const memes = LISTES.every((k) => canon(vu[k]) === canon(ici[k]))
        if (memes) await ecrireListes(r, listes)
        else {
          const f = enFiches(ici)
          for (const [cle, y] of mises) f.set(cle, y)
          for (const cle of enlevees) f.delete(cle)
          await ecrireListes(r, assembler(f, ici))
        }
        for (const cle of mises.keys()) await marquer(m, cle, t, false)
        for (const cle of enlevees) await marquer(m, cle, t, true)
      }
    }
    for (const [cle, valeur] of Object.entries(x)) if (!(cle in listes)) await attendre(r.put(valeur, cle))
    for (const f of seances ?? []) {
      const deja = await attendre(s.get(f.id))
      // Avant la première correction, conserver l'original hors des listes synchronisées.
      if (deja && !lireSeanceFaite(deja)) await attendre(r.put(deja, `avant-charge/${f.id}`))
      await attendre(s.put(f))
      if (canon(deja) !== canon(f)) await marquer(m, cleSeance(f.id), t, false)
    }
    for (const id of supprimer ?? []) {
      const deja = await attendre(s.get(id))
      await attendre(s.delete(id))
      await attendre(r.delete(`avant-charge/${id}`))
      if (deja) await marquer(m, cleSeance(id), t, true)
    }
  }))
}

/** Une clé à part des données d'entraînement (la connexion au compte) : jamais dans une sauvegarde, mais effacée par « Tout effacer ». */
export const lireCle = (cle: string): Promise<unknown> => avec('readonly', (r) => attendre(r.get(cle)))
export function ecrireCle(cle: string, valeur: unknown): Promise<void> {
  return enFile(() => avec('readwrite', async (r) => { await (valeur === null ? attendre(r.delete(cle)) : attendre(r.put(valeur, cle))) }))
}

/** Efface les données actives et les archives accessibles, jamais les tiroirs d'autres comptes. */
export function toutEffacer(vue?: Donnees): Promise<void> {
  return enFile(() => avec('readwrite', async (r, s, m, tiroirs) => {
    if (vue) await verifierVue(r, s, vue)
    else if (await attendre(r.get('encours')) != null) throw new ConflitRestauration('Termine d’abord ta séance en cours.')
    const titulaire = await attendre(r.get(CLE_PROPRIETAIRE))
    const acces = accesTiroirs(await attendre(r.get('compte')), titulaire)
    if (titulaire && acces === undefined) throw new ConflitRestauration('Choisis d’abord les données du compte dans « Compte ».')
    for (const x of await attendre(tiroirs.getAll())) {
      if (tiroirAccessible(x, acces)) await attendre(tiroirs.delete(x.cle))
    }
    // Une déconnexion ne donne pas le droit d'effacer les copies privées.
    // Elles reviendront au prochain rattachement, sans restaurer le profil effacé.
    if (titulaire && acces === null) {
      const reglages: Record<string, unknown> = {}
      const avant = await attendre(r.get(CLE_RETOUR))
      if (avant?.proprietaire === titulaire.id) reglages[CLE_RETOUR] = avant
      const p = prefixeEcartees(titulaire.id)
      for (const cle of await attendre(r.getAllKeys(IDBKeyRange.bound(p, p + '\uffff')))) reglages[String(cle)] = await attendre(r.get(cle))
      if (Object.keys(reglages).length) await attendre(tiroirs.add({ cle: titulaire.id, qui: titulaire, le: Date.now(), reglages, seances: [], marques: [] }))
    }
    await Promise.all([r, s, m].map((x) => attendre(x.clear())))
  }))
}

/** Change le nom d'un exercice créé par la personne, partout où il est écrit : catalogue, séances faites, séance ouverte. Rien d'autre ne bouge. */
export function renommerExercice(d: Donnees, id: string, nom: string): Ecriture {
  // un nom vidé : l'exercice reprend celui de l'app
  const avant = d.perso.find((p) => p.id === id), n = nom.trim().slice(0, 40) || nomDOrigine(id)
  if (!n || (!avant && !nomDOrigine(id)) || n === (avant?.nom ?? nomDOrigine(id))) return {}
  const seances = d.historique.filter((f) => f.exercices.some((e) => e.exercice === id && e.nom !== n))
    .map((f) => ({ ...f, exercices: f.exercices.map((e) => (e.exercice === id ? { ...e, nom: n } : e)) }))
  return {
    perso: avant ? d.perso.map((p) => (p.id === id ? { ...p, nom: n } : p)) : [...d.perso, { id, nom: n }],
    ...(seances.length && { seances }),
    ...(d.encours && { encours: { ...d.encours, lignes: d.encours.lignes.map((l) => (l.exercice === id ? { ...l, nom: n } : l)) } }),
  }
}

/** L'état de l'app après une écriture. */
export function appliquer(d: Donnees, { seances = [], supprimer = [], restauration: _, ...x }: Ecriture): Donnees {
  if (!seances.length && !supprimer.length) return attribuer({ ...d, ...x }, proprietaireDe(d))
  verifierIds(seances, supprimer)
  const partent = new Set([...seances.map((f) => f.id), ...supprimer])
  const gardees = d.historique.filter((f) => {
    if (!partent.has(f.id)) return true
    const liste = anomalies.get(f)
    if (liste) {
      const nouvelle = seances.find((s) => s.id === f.id)
      if (nouvelle) garderAlertes(nouvelle, f, liste)
    }
    return false
  })
  return attribuer({ ...d, ...x, historique: [...gardees, ...seances] }, proprietaireDe(d))
}

/** Toujours dans l'ordre de création : cocher un programme ne le fait pas sauter de place. */
export const tousLesProgrammes = (d: Donnees): Programme[] => {
  const rang = (p: Programme) => (p.id === 'principal' ? '' : p.id)
  return [...(d.programme ? [d.programme] : []), ...d.autres].sort((a, b) => (rang(a) < rang(b) ? -1 : 1))
}
