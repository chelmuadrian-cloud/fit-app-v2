/**
 * La synchronisation dans la base du téléphone. Chaque fonction est une seule transaction, et vérifie d'abord à qui sont les données :
 * si la personne a changé entre-temps, rien n'est lu ni écrit.
 */
import { attendre, avec, CLE_PROPRIETAIRE as QUI, CLE_RETOUR, ecrireListes, enFile, lireDonnees, lireListes, type Marque } from '../donnees/base'
import { accesTiroirs, prefixeEcartees, tiroirAccessible } from '../donnees/acces-tiroirs'
import { lireSeanceFaite, type SeanceFaite } from '../donnees/seance'
import { lireMonSport, SPORT_VIDE } from '../donnees/sport'
import { assembler, canon, CLE_SPORT, cleSeance, dateParDefaut, duCorps, enFiches, estListe, genreDe, lireFiche, resoudre, type Fiches, type Issue, type Listes } from './fiches'

export type Personne = { id: string; surnom: string }
/** Ce qui voyage. contenu : du JSON, null si supprimée. */
export type Envoi = { cle: string; base: number; le: number; format: number; contenu: string | null; archiver?: boolean; n: number }
export type VersionPerdue = { id: string; cle: string; le: number; format: number; contenu: string }
export type Recue = { cle: string; rev: number; le: number; format: number; contenu: string | null }
/** de, a : le numéro du compte avant et après cet envoi. */
export type Reponse = { de: number; a: number; acceptees: { cle: string; rev: number }[]; conflits: (Recue | { cle: string; absente: true })[]; versions: string[] }
/** Une version qui a perdu un conflit ici, en attente d'envoi : sa clé commence par « version/ ». */
type EnAttente = { cle: string; de: string; le: number; contenu: unknown }
type Tiroir = { cle: string; qui: Personne | null; le: number; reglages: Record<string, unknown>; seances: SeanceFaite[]; marques: (Marque | EnAttente)[] }

const DEPUIS = 'synchro-depuis', FORMAT_VU = 'synchro-format'
/** Les copies d'avant une réunion : elles seules s'effacent toutes seules. */
const COPIE = 'copie-'
/** Ne vaut pas la peine d'être rangé s'il n'y a rien d'autre. */
const SANS_VALEUR = [DEPUIS, FORMAT_VU, 'preferences', 'photo', 'bilan', 'sauts', 'cercle']
/** Ce qui appartient au téléphone ou à la connexion, pas aux données d'une personne. */
const AU_TELEPHONE = ['compte', 'compte-attente', 'compte-coupe', 'avis-attente', QUI]
const estVersion = (x: Marque | EnAttente): x is EnAttente => x.cle.startsWith('version/')
export class AutrePersonne extends Error {}

const verifier = async (r: IDBObjectStore, id: string) => {
  if (!await appartientA(r, id)) throw new AutrePersonne('ces données sont à quelqu’un d’autre')
}
const appartientA = async (r: IDBObjectStore, id: string) => ((await attendre(r.get(QUI))) as Personne | undefined)?.id === id
export const estProprietaire = (id: string) => enFile(() => avec('readonly', (r) => appartientA(r, id)))
const listesOuErreur = async (r: IDBObjectStore): Promise<Listes> => {
  const l = await lireListes(r)
  if (!l) throw new Error('Données enregistrées illisibles')
  return l
}
/** Rien ne s'écrit si l'ensemble ne se relit pas : l'app doit toujours pouvoir s'ouvrir. */
const verifiees = (l: Listes): Listes => {
  if (!lireDonnees({ ...l, historique: [] })) throw new Error('Réunion illisible : rien n’a été changé')
  return l
}
const marque = (x: Marque): Marque => ({ cle: x.cle, le: x.le, n: x.n, rev: x.rev, sale: x.sale, ...(x.supprime && { supprime: true }), ...(x.archiver && { archiver: true }), ...(x.bloquee && { bloquee: true }) })

/* ---- Envoyer ---- */
const RANG: Record<string, number> = { exercice: 0, programme: 1, reglage: 2, corps: 3, seance: 4, pesee: 5 }
const ordre = (a: string, b: string) => RANG[genreDe(a)] - RANG[genreDe(b)]

export type Lot = { fiches: Envoi[]; versions: VersionPerdue[]; reste: number; bloquees: number }
/** Le prochain lot. corps : la personne envoie aussi son âge, sa taille et son poids. reste : tout ce qui attend, ce lot compris, sauf les bloquees. */
export const aEnvoyer = (id: string, corps: boolean, format: number, nombre = 60, taille = 120_000): Promise<Lot> => enFile(() => avec('readonly', async (r, s, m) => {
  await verifier(r, id)
  const tout = (await attendre(m.getAll())) as (Marque | EnAttente)[]
  const sales = tout.filter((x): x is Marque => !estVersion(x) && x.sale && !x.bloquee && (corps || !duCorps(x.cle))).sort((a, b) => ordre(a.cle, b.cle) || a.le - b.le)
  const perdues = tout.filter(estVersion)
  const f = sales.length ? enFiches(await listesOuErreur(r)) : new Map()
  const fiches: Envoi[] = [], versions: VersionPerdue[] = []
  let poids = 0
  let restent = sales.length + perdues.length
  const place = (c: string | null) => fiches.length + versions.length < nombre && (poids === 0 || poids + (c?.length ?? 0) <= taille)
  for (const x of perdues) {
    const contenu = JSON.stringify(x.contenu)
    if (!place(contenu)) break
    poids += contenu.length + 100
    versions.push({ id: x.cle.slice(8), cle: x.de, le: x.le, format, contenu })
  }
  for (const x of sales) {
    const y = x.supprime ? null : genreDe(x.cle) === 'seance' ? await attendre(s.get(x.cle.slice(7))) : f.get(x.cle)
    // une marque sans sa fiche ne doit pas arriver ; surtout, elle ne veut pas dire « supprimée »
    if (y === undefined || (y !== null && genreDe(x.cle) === 'seance' && !lireSeanceFaite(y))) { restent--; continue }
    const contenu = y === null ? null : JSON.stringify(y)
    if (!place(contenu)) break
    poids += (contenu?.length ?? 0) + 100
    fiches.push({ cle: x.cle, base: x.rev, le: x.le, format, contenu, n: x.n, ...(x.archiver && { archiver: true }) })
  }
  return { fiches, versions, reste: restent, bloquees: tout.filter((x) => !estVersion(x) && x.bloquee).length }
}))

/* ---- Écrire plusieurs fiches ensemble ---- */
/** Rassemble les changements, puis les écrit d'un coup après avoir vérifié que tout se relit. */
async function atelier(r: IDBObjectStore, s: IDBObjectStore, m: IDBObjectStore) {
  const avant = await listesOuErreur(r), f = enFiches(avant)
  const seances = new Map<string, SeanceFaite | null>()
  const marques = new Map<string, Marque>(), versions: EnAttente[] = []
  return {
    lire: async (cle: string): Promise<unknown> => (genreDe(cle) === 'seance' ? (seances.has(cle) ? seances.get(cle) : (await attendre(s.get(cle.slice(7)))) ?? null) : f.get(cle) ?? null),
    poser: (cle: string, x: unknown) => {
      if (genreDe(cle) === 'seance') seances.set(cle, x as SeanceFaite | null)
      else if (x === null) f.delete(cle)
      else f.set(cle, x)
    },
    marque: async (cle: string) => marques.get(cle) ?? ((await attendre(m.get(cle))) as Marque | undefined),
    marquer: (x: Marque) => { marques.set(x.cle, marque(x)) },
    perdre: (de: string, le: number, contenu: unknown) => { versions.push({ cle: `version/${crypto.randomUUID()}`, de, le, contenu }) },
    exercices: () => [...f].filter(([cle]) => genreDe(cle) === 'exercice').map(([, x]) => x as Listes['perso'][number]),
    ecrire: async () => {
      await ecrireListes(r, verifiees(assembler(f, avant)))
      for (const [cle, x] of seances) await (x ? attendre(s.put(x)) : attendre(s.delete(cle.slice(7))))
      for (const x of [...marques.values(), ...versions]) await attendre(m.put(x))
    },
  }
}
type Atelier = Awaited<ReturnType<typeof atelier>>
/** Applique la décision d'un conflit. rev : la version du serveur qu'on vient de voir. */
function trancher(a: Atelier, cle: string, x: Marque, ici: unknown, laBas: { contenu: unknown; le: number; rev: number }, issue: Issue, t: number) {
  const sale = canon(issue.garder) !== canon(laBas.contenu)
  a.poser(cle, issue.garder)
  a.marquer({ cle, le: sale ? Math.max(x.le, 1) : laBas.le, n: x.n + 1, rev: laBas.rev, sale, ...(issue.garder === null && { supprime: true }), ...(sale && issue.perdu === 'la-bas' && { archiver: true }) })
  if (issue.perdu === 'ici') a.perdre(cle, x.le, ici)
  if (issue.copie) {
    const c = `programme/${issue.copie.id}`
    a.poser(c, issue.copie)
    a.marquer({ cle: c, le: t, n: 1, rev: 0, sale: true })
  }
}
/** Le contenu d'une fiche reçue. undefined : illisible, ou écrit par une app plus récente. */
const ouvrirFiche = (x: Recue, format: number, a: Atelier): unknown => {
  if (x.contenu === null) return null
  if (x.format > format) return undefined
  try {
    return lireFiche(x.cle, JSON.parse(x.contenu), a.exercices()) ?? undefined
  } catch {
    return undefined
  }
}

/** Ce que le serveur a répondu à un lot. Rend le nombre de conflits réglés ici. */
export const accuser = (id: string, lot: Pick<Lot, 'fiches'>, rep: Reponse, format: number, t = Date.now()): Promise<number> => enFile(() => avec('readwrite', async (r, s, m, tiroirs) => {
  await verifier(r, id)
  const envoyees = new Map(lot.fiches.map((x) => [x.cle, x]))
  const a = await atelier(r, s, m)
  for (const { cle, rev } of rep.acceptees) {
    const x = await a.marque(cle)
    if (!x) continue
    const { archiver: _, ...sans } = x
    // changée pendant l'envoi : elle repartira, par-dessus la version qui vient d'être acceptée
    a.marquer({ ...sans, rev, sale: x.n !== envoyees.get(cle)?.n })
  }
  let regles = 0
  for (const y of [...rep.conflits].sort((p, q) => ordre(p.cle, q.cle))) {
    const x = await a.marque(y.cle)
    if (!x) continue
    regles++
    if ('absente' in y) { a.marquer({ ...x, rev: 0 }); continue }
    const laBas = ouvrirFiche(y, format, a)
    if (laBas === undefined) { a.marquer({ ...x, bloquee: true }); continue }
    const ici = x.supprime ? null : await a.lire(y.cle)
    // Un planning sans date de modification récupéré sur un ancien téléphone ne
    // remplace jamais un choix du compte, même une suppression. Le garder 30 jours ici.
    if (y.cle === CLE_SPORT && x.rev === 0 && x.le === 0 && ici && canon(ici) !== canon(laBas)) {
      const copie = await ranger(`${COPIE}${t}-${crypto.randomUUID()}`, await attendre(r.get(QUI)), t, r, s, m)
      await attendre(tiroirs.put(copie))
      trancher(a, y.cle, x, ici, { contenu: laBas, le: y.le, rev: y.rev }, { garder: laBas, perdu: null }, t)
      continue
    }
    trancher(a, y.cle, x, ici, { contenu: laBas, le: y.le, rev: y.rev }, resoudre(y.cle, { contenu: ici, le: x.le }, { contenu: laBas, le: y.le }, t), t)
  }
  await a.ecrire()
  for (const v of rep.versions) await attendre(m.delete(`version/${v}`))
  // rien d'autre n'est arrivé entre-temps : inutile de relire ce qu'on vient d'envoyer
  if ((((await attendre(r.get(DEPUIS))) as number | undefined) ?? 0) === rep.de) await attendre(r.put(rep.a, DEPUIS))
  return regles
}))

/* ---- Recevoir ---- */
export const depuis = (id: string): Promise<number> => enFile(() => avec('readonly', async (r) => {
  await verifier(r, id)
  return ((await attendre(r.get(DEPUIS))) as number | undefined) ?? 0
}))
/**
 * Écrit ce qui arrive des autres téléphones. Une fiche changée ici et pas encore envoyée n'est pas touchée : l'envoi réglera le conflit.
 * Rend ce qui a changé, et ce qui est illisible avec cette version de l'app (on le redemandera à chaque fois).
 */
export const recevoir = (id: string, fiches: Recue[], jusqua: number, format: number): Promise<{ changees: number; illisibles: number }> => enFile(() => avec('readwrite', async (r, s, m) => {
  await verifier(r, id)
  const a = await atelier(r, s, m)
  let changees = 0, illisibles = 0, atteint = jusqua
  for (const y of [...fiches].sort((p, q) => ordre(p.cle, q.cle) || p.rev - q.rev)) {
    const x = await a.marque(y.cle)
    if (x && (x.rev >= y.rev || (x.sale && !x.bloquee))) continue
    const contenu = ouvrirFiche(y, format, a)
    if (contenu === undefined) { illisibles++; atteint = Math.min(atteint, y.rev - 1); continue }
    if (x?.sale) { a.marquer({ ...x, bloquee: undefined }); continue }
    if (contenu === null && genreDe(y.cle) === 'exercice') continue
    if (canon(await a.lire(y.cle)) !== canon(contenu)) changees++
    a.poser(y.cle, contenu)
    a.marquer({ cle: y.cle, le: y.le, n: (x?.n ?? 0) + 1, rev: y.rev, sale: false, ...(contenu === null && { supprime: true }) })
  }
  await a.ecrire()
  await attendre(r.put(atteint, DEPUIS))
  return { changees, illisibles }
}))

/** L'âge, la taille et le poids ne partent plus : le serveur les a effacés. Ici tout reste, et repartira si la personne change d'avis. */
export const oublierCorps = (id: string): Promise<void> => enFile(() => avec('readwrite', async (r, _, m) => {
  await verifier(r, id)
  for (const x of (await attendre(m.getAll())) as (Marque | EnAttente)[]) if (!estVersion(x) && duCorps(x.cle)) await attendre(m.put(marque({ ...x, rev: 0, sale: true })))
}))

/* ---- À qui sont ces données ---- */
export type Situation = { qui: Personne | null; vide: boolean; seances: number; programmes: number; tiroir: boolean }
const compterListes = (l: Listes) => (l.programme ? 1 : 0) + l.autres.length
export const situation = (id: string): Promise<Situation> => enFile(() => avec('readonly', async (r, s, _, tiroirs) => {
  const l = await listesOuErreur(r), seances = await attendre(s.count()), programmes = compterListes(l)
  return {
    qui: ((await attendre(r.get(QUI))) as Personne | undefined) ?? null, seances, programmes, tiroir: !!(await attendre(tiroirs.getKey(id))),
    vide: !seances && enFiches(l).size === 0,
  }
}))

const vider = async (r: IDBObjectStore, s: IDBObjectStore, m: IDBObjectStore) => {
  for (const k of await attendre(r.getAllKeys())) if (!AU_TELEPHONE.includes(String(k))) await attendre(r.delete(k))
  await attendre(s.clear())
  await attendre(m.clear())
}
const ranger = async (cle: string, qui: Personne | null, t: number, r: IDBObjectStore, s: IDBObjectStore, m: IDBObjectStore): Promise<Tiroir> => {
  const cles = (await attendre(r.getAllKeys())).map(String).filter((k) => !AU_TELEPHONE.includes(k))
  return {
    cle, qui, le: t, seances: await attendre(s.getAll()), marques: await attendre(m.getAll()),
    reglages: Object.fromEntries(await Promise.all(cles.map(async (k) => [k, await attendre(r.get(k))]))),
  }
}

/** La copie avant restauration et les séances illisibles sont locales. Elles
 * suivent le premier rattachement et le retrait confirmé du même compte. */
function transfererSecours(cle: string, x: unknown, de?: string, vers?: string): [string, unknown] {
  if (cle === CLE_RETOUR && x && typeof x === 'object' && (x as { proprietaire?: unknown }).proprietaire === de) return [cle, { ...x, proprietaire: vers }]
  if (cle.startsWith(prefixeEcartees(de))) return [prefixeEcartees(vers) + cle.slice(prefixeEcartees(de).length), x]
  return [cle, x]
}

/**
 * Le téléphone passe à une personne. Ce qu'elle avait laissé ici revient.
 * reunir : ce que l'écran montrait devient aussi à elle, sans doublon. Sinon, c'est rangé à part, au nom de son propriétaire.
 * copie : garder quand même l'état d'avant dans un tiroir, 30 jours.
 */
export const donnerA = (qui: Personne, reunir: boolean, copie: boolean, t = Date.now()): Promise<void> => enFile(() => avec('readwrite', async (r, s, m, tiroirs) => {
  if ((await attendre(r.get('compte')))?.compte?.id !== qui.id) throw new AutrePersonne()
  const avant = ((await attendre(r.get(QUI))) as Personne | undefined) ?? null
  if (avant?.id === qui.id) { await attendre(r.put({ id: qui.id, surnom: qui.surnom }, QUI)); return }
  const ancien = await ranger(avant?.id ?? `avant-${t}`, avant, t, r, s, m)
  const sien = (await attendre(tiroirs.get(qui.id))) as Tiroir | undefined
  if (sien && !tiroirAccessible(sien, qui.id)) throw new AutrePersonne()
  const quelqueChose = ancien.seances.length > 0 || ancien.marques.length > 0 || Object.keys(ancien.reglages).some((k) => !SANS_VALEUR.includes(k))
  if (quelqueChose && (!reunir || copie)) {
    // Quand les données n'avaient pas de compte, seul le compte qui a choisi
    // de les ranger sur cet appareil peut ensuite les lire ou les effacer.
    await attendre(tiroirs.put({ ...ancien, qui: avant ?? { id: qui.id, surnom: qui.surnom }, cle: reunir ? `${COPIE}${t}` : ancien.cle }))
  }
  await vider(r, s, m)
  for (const [k, x] of Object.entries(sien?.reglages ?? {})) await attendre(r.put(x, k))
  for (const x of sien?.seances ?? []) await attendre(s.put(x))
  for (const x of sien?.marques ?? []) await attendre(m.put(x))
  if (reunir) {
    // ce qui n'est pas une fiche (séance en cours, préférences, image…) : le sien d'abord
    for (const [k, x] of Object.entries(ancien.reglages)) {
      if (k === DEPUIS || k === FORMAT_VU || estListe(k)) continue
      if (avant && (k === CLE_RETOUR || k.startsWith('seances-ecartees/'))) continue
      const [cle, valeur] = transfererSecours(k, x, undefined, qui.id)
      if ((await attendre(r.getKey(cle))) === undefined) await attendre(r.put(valeur, cle))
    }
    const listes = lireDonnees({ ...ancien.reglages, historique: [] })
    if (!listes) throw new Error('Données enregistrées illisibles')
    const dates = new Map(ancien.marques.filter((x): x is Marque => !estVersion(x) && !x.supprime).map((x) => [x.cle, x.le]))
    const fiches: Fiches = new Map([...enFiches(listes), ...ancien.seances.map((x): [string, unknown] => [cleSeance(x.id), x])])
    const a = await atelier(r, s, m)
    for (const [cle, x] of [...fiches].sort(([p], [q]) => ordre(p, q))) {
      const y = await a.lire(cle), z = await a.marque(cle), le = dates.get(cle) ?? dateParDefaut(cle, x)
      if (y === null) { a.poser(cle, x); a.marquer({ cle, le, n: (z?.n ?? 0) + 1, rev: z?.rev ?? 0, sale: true }); continue }
      const issue = resoudre(cle, { contenu: x, le }, { contenu: y, le: z?.le ?? 0 }, t)
      if (canon(issue.garder) !== canon(y)) { a.poser(cle, issue.garder); a.marquer({ cle, le, n: (z?.n ?? 0) + 1, rev: z?.rev ?? 0, sale: true, ...(z?.archiver && { archiver: true }) }) }
      if (issue.perdu) a.perdre(cle, issue.perdu === 'ici' ? le : z?.le ?? 0, issue.perdu === 'ici' ? x : y)
      if (issue.copie) { a.poser(`programme/${issue.copie.id}`, issue.copie); a.marquer({ cle: `programme/${issue.copie.id}`, le: t, n: 1, rev: 0, sale: true }) }
    }
    await a.ecrire()
  }
  await attendre(tiroirs.delete(qui.id))
  await attendre(r.put({ id: qui.id, surnom: qui.surnom }, QUI))
}))

/** Le compte n'existe plus : ce qui est sur le téléphone n'est plus à personne, et repartirait en entier vers un nouveau compte. */
export const detacher = (id: string): Promise<void> => enFile(() => avec('readwrite', async (r, _, m, tiroirs) => {
  if (await attendre(r.getKey('compte')) !== undefined) throw new AutrePersonne()
  // Après la confirmation serveur, les anciennes copies de ce compte doivent
  // pouvoir se récupérer sans réutiliser un compte qui n'existe plus.
  for (const x of (await attendre(tiroirs.getAll())) as Tiroir[]) if (tiroirAccessible(x, id)) {
    const cle = x.cle === id ? `avant-${crypto.randomUUID()}` : x.cle
    if (cle !== x.cle) await attendre(tiroirs.delete(x.cle))
    await attendre(tiroirs.put({ ...x, qui: null, cle }))
  }
  if (((await attendre(r.get(QUI))) as Personne | undefined)?.id !== id) return
  for (const k of (await attendre(r.getAllKeys())).map(String)) {
    if (k !== CLE_RETOUR && !k.startsWith('seances-ecartees/')) continue
    const [cle, valeur] = transfererSecours(k, await attendre(r.get(k)), id, undefined)
    if (cle !== k) await attendre(r.delete(k))
    await attendre(r.put(valeur, cle))
  }
  await attendre(r.delete(QUI))
  await attendre(r.delete(DEPUIS))
  for (const x of (await attendre(m.getAll())) as (Marque | EnAttente)[]) {
    if (estVersion(x) || x.supprime) await attendre(m.delete(x.cle))
    else await attendre(m.put(marque({ ...x, rev: 0, sale: true, archiver: undefined, bloquee: undefined })))
  }
}))

/** Une nouvelle version de l'app sait peut-être lire ce qui était bloqué. */
export const debloquer = (id: string, format: number): Promise<void> => enFile(() => avec('readwrite', async (r, _, m) => {
  await verifier(r, id)
  // SYNC-01 : le premier rattachement pouvait recopier le sport sans sa marque.
  // Même format de données. Ne pas toucher à une marque existante, suppression comprise.
  if (await attendre(m.getKey(CLE_SPORT)) === undefined) {
    const sport = lireMonSport(await attendre(r.get('sport')))
    if (sport && canon(sport) !== canon(SPORT_VIDE)) {
      await attendre(m.put(marque({ cle: CLE_SPORT, le: 0, n: 1, rev: 0, sale: true })))
    }
  }
  if ((await attendre(r.get(FORMAT_VU))) === format) return
  for (const x of (await attendre(m.getAll())) as (Marque | EnAttente)[]) if (!estVersion(x) && x.bloquee) await attendre(m.put(marque({ ...x, bloquee: undefined })))
  await attendre(r.put(format, FORMAT_VU))
}))

/* ---- Récupérer, et les tiroirs ---- */
/** Remet une ancienne version : c'est une modification comme une autre, qui remplace celle d'aujourd'hui (gardée 30 jours à son tour). */
export const remettre = (id: string, x: Pick<Recue, 'cle' | 'format' | 'contenu'>, format: number, t = Date.now()): Promise<boolean> => enFile(() => avec('readwrite', async (r, s, m) => {
  await verifier(r, id)
  const a = await atelier(r, s, m)
  const y = ouvrirFiche({ ...x, rev: 0, le: t }, format, a)
  if (!y) return false
  const z = await a.marque(x.cle), la = (await a.lire(x.cle)) !== null
  a.poser(x.cle, y)
  a.marquer({ cle: x.cle, le: t, n: (z?.n ?? 0) + 1, rev: z?.rev ?? 0, sale: true, ...(la && { archiver: true }) })
  await a.ecrire()
  return true
}))

/** copie : faite avant une réunion, elle s'efface seule. */
export type Range = { cle: string; nom: string | null; le: number; seances: number; copie: boolean }
const accesActuel = async (r: IDBObjectStore, id: string | null) =>
  accesTiroirs(await attendre(r.get('compte')), await attendre(r.get(QUI))) === id
export const lireTiroirs = (id: string | null): Promise<Range[]> => enFile(() => avec('readonly', async (r, _, __, tiroirs) => {
  if (!await accesActuel(r, id)) return []
  return ((await attendre(tiroirs.getAll())) as Tiroir[])
    .filter((x) => tiroirAccessible(x, id))
    .map((x) => ({ cle: x.cle, nom: x.cle.startsWith('avant-') ? null : x.qui?.surnom ?? null, le: x.le, seances: x.seances.length, copie: x.cle.startsWith(COPIE) }))
    .sort((a, b) => b.le - a.le)
}))
const verifierTiroir = async (r: IDBObjectStore, tiroirs: IDBObjectStore, cle: string, id: string | null) => {
  if (!await accesActuel(r, id)) return null
  const x = (await attendre(tiroirs.get(cle))) as Tiroir | undefined
  return x && tiroirAccessible(x, id) ? x : null
}
/** De quoi en faire une sauvegarde. */
export const lireTiroir = (cle: string, id: string | null) => enFile(() => avec('readonly', async (r, _, __, tiroirs) => {
  const x = await verifierTiroir(r, tiroirs, cle, id)
  return x ? lireDonnees({ ...x.reglages, historique: x.seances }) : null
}))
export const effacerTiroir = (cle: string, id: string | null): Promise<void> => enFile(() => avec('readwrite', async (r, _, __, tiroirs) => {
  if (!await verifierTiroir(r, tiroirs, cle, id)) throw new AutrePersonne()
  await attendre(tiroirs.delete(cle))
}))
/** Les copies faites avant une réunion s'en vont après 30 jours. Les données d'une personne, jamais. */
export const nettoyerTiroirs = (t = Date.now()): Promise<void> => enFile(() => avec('readwrite', async (_, __, ___, tiroirs) => {
  for (const x of (await attendre(tiroirs.getAll())) as Tiroir[]) if (x.cle.startsWith(COPIE) && x.le < t - 30 * 86_400_000) await attendre(tiroirs.delete(x.cle))
}))
