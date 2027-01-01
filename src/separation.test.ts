/** La v2 partage son domaine avec fit-app et d'autres apps : elle ne lit, ne change et n'efface rien chez elles. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readdirSync, readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { charger, enregistrer, toutEffacer, VIDE } from './donnees/base'
import { creerSauvegarde, lireSauvegarde, type Sauvegarde } from './donnees/sauvegarde'
import { nombreSeries, volume } from './donnees/seance'
import { ecrireServiceWorker } from './hors-ligne/modele'
import { CHEMIN, MARQUE, NOM, NOM_BASE, PREFIXE } from './identite'

/** Une sauvegarde fictive par format, faite avec le code de fit-app de l'époque. Ne jamais les refaire ni les corriger. */
const ancienne = (n: number) => readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8')
const lue = (texte: string): Sauvegarde => {
  const r = lireSauvegarde(texte)
  if ('erreur' in r) throw new Error(r.erreur)
  return r.sauvegarde
}
const importer = ({ app: _, format: __, creeLe: ___, historique, ...reste }: Sauvegarde) => enregistrer({ ...reste, seances: historique })

const attendre = <T>(r: IDBRequest<T>) => new Promise<T>((ok, non) => { r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error) })
/** Une base comme celle de fit-app 0.15.0, sur le même téléphone. */
async function remplirFitApp() {
  const r = indexedDB.open('fit-app', 2)
  r.onupgradeneeded = () => { r.result.createObjectStore('reglages'); r.result.createObjectStore('seances', { keyPath: 'id' }) }
  const base = await attendre(r)
  const x = JSON.parse(ancienne(8))
  const t = base.transaction(['reglages', 'seances'], 'readwrite')
  for (const cle of ['profil', 'programme', 'autres', 'pesees', 'perso', 'boutique', 'buts']) t.objectStore('reglages').put(x[cle], cle)
  for (const f of x.historique) t.objectStore('seances').put(f)
  await new Promise<void>((ok) => { t.oncomplete = () => ok() })
  base.close()
}
async function contenuFitApp() {
  const base = await attendre(indexedDB.open('fit-app'))
  const t = base.transaction(['reglages', 'seances'])
  const [cles, valeurs, seances] = await Promise.all([attendre(t.objectStore('reglages').getAllKeys()), attendre(t.objectStore('reglages').getAll()), attendre(t.objectStore('seances').getAll())])
  const version = base.version
  base.close()
  return { version, cles, valeurs, seances }
}

beforeEach(() => { globalThis.indexedDB = new IDBFactory() })
afterEach(() => { vi.restoreAllMocks() })

describe('les données de fit-app', () => {
  it('restent identiques quoi que fasse la v2, « Tout effacer » compris', async () => {
    await remplirFitApp()
    const avant = await contenuFitApp()
    expect(avant.seances).toHaveLength(7)
    const ouvertes = vi.spyOn(indexedDB, 'open'), effacees = vi.spyOn(indexedDB, 'deleteDatabase')

    // la v2 démarre vide : elle ne voit pas les séances de fit-app
    expect(await charger()).toEqual(VIDE)
    await importer(lue(ancienne(8)))
    const d = await charger()
    await enregistrer({ profil: { ...d.profil!, jours: 5 }, seances: [{ ...d.historique[0], ressenti: 'dur' }], supprimer: [d.historique[1].id] })
    await toutEffacer()
    expect(await charger()).toEqual(VIDE)

    expect(new Set(ouvertes.mock.calls.map(([nom]) => nom))).toEqual(new Set([NOM_BASE]))
    expect(effacees).not.toHaveBeenCalled()
    expect(await contenuFitApp()).toEqual(avant)
  })
  it('n’ont ni le même nom, ni le même chemin, ni la même marque', () => {
    expect([NOM_BASE, MARQUE, NOM]).not.toContain('fit-app')
    expect(CHEMIN.startsWith('/fit-app/')).toBe(false)
    expect(PREFIXE.startsWith('fit-app-')).toBe(false)
  })
  it('aucune adresse, aucun nom de stockage de fit-app dans le code', () => {
    // la seule exception : reconnaître les sauvegardes de fit-app, pour les importer
    const permis = ["const CONNUES: Record<string, number> = { [MARQUE]: FORMAT, 'fit-app': 10 }"]
    const fichiers = ['index.html', 'vite.config.ts', 'public/manifest.webmanifest',
      ...['src', 'public/3d'].flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => `${d}/${f}`))]
      .filter((f) => /\.(tsx?|js|html|css|webmanifest)$/.test(f) && !/\.test\.ts$|three\.min\.js$/.test(f))
    expect(fichiers.length).toBeGreaterThan(40)
    const trouves = fichiers.flatMap((f) => readFileSync(f, 'utf8').split(/\r?\n/)
      .filter((l) => /['"`/]fit-app(?!-v2)['"`/-]/.test(l) && !permis.includes(l)).map((l) => `${f} : ${l.trim()}`))
    expect(trouves).toEqual([])
  })
})

/* ---- Les caches ---- */
/** Des caches fictifs, et de quoi y faire tourner un vrai service worker. */
function telephone(depart: Record<string, string[]> = {}) {
  const tout = new Map(Object.entries(depart).map(([n, l]) => [n, new Set(l)]))
  const reseau: string[] = []
  const url = (r: string | { url: string }) => (typeof r === 'string' ? r : r.url)
  const caches = {
    keys: async () => [...tout.keys()],
    delete: async (n: string) => tout.delete(n),
    open: async (n: string) => {
      const c = tout.get(n) ?? new Set<string>()
      tout.set(n, c)
      return { match: async (u: string) => (c.has(u) ? u : undefined), addAll: async (l: { url: string }[]) => l.forEach((r) => { reseau.push(url(r)); c.add(url(r)) }) }
    },
  }
  const lancer = (code: string) => {
    const ecoute: Record<string, (e: unknown) => void> = {}
    runInNewContext(code, { URL, Promise, location: { origin: 'https://x.io' }, caches, Request: class { constructor(readonly url: string) {} },
      self: { addEventListener: (n: string, f: (e: unknown) => void) => (ecoute[n] = f), clients: { claim: () => {} }, skipWaiting: () => {} } })
    return async (nom: string, x: object = {}) => {
      let attente: Promise<unknown> | undefined
      ecoute[nom]({ ...x, waitUntil: (p: Promise<unknown>) => (attente = p) })
      await attente
    }
  }
  return { tout, reseau, lancer }
}
const v2 = ecrireServiceWorker(CHEMIN, 'neuf', ['index.html', 'a.js'], { version: 'n', fichiers: ['3d/m.js'] })
/** Le nettoyage de fit-app 0.15.0, recopié de son service worker publié. */
const FIT_APP = `const cachesPerimes=(noms, actuels) => noms.filter((n) => n.startsWith("fit-app-") && !actuels.includes(n));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(n=>Promise.all(cachesPerimes(n,["fit-app-neuf","fit-app-3d-n"]).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));`

describe('les caches', () => {
  it('la v2 installe les siens, enlève ses anciens et laisse ceux des autres', async () => {
    const t = telephone({ 'fit-app-a': ['x'], 'fit-app-3d-b': ['y'], 'autre-app-v18': ['z'], [`${PREFIXE}vieux`]: ['v'] })
    const sw = t.lancer(v2)
    await sw('install')
    await sw('activate')
    await sw('message', { data: 'verifier' })
    expect([...t.tout.keys()].sort()).toEqual(['fit-app-3d-b', 'fit-app-a', `${PREFIXE}3d-n`, `${PREFIXE}neuf`, 'autre-app-v18'].sort())
    expect([...t.tout.get(`${PREFIXE}neuf`)!]).toEqual([CHEMIN, `${CHEMIN}a.js`])
  })
  it('une mise à jour de fit-app laisse ceux de la v2', async () => {
    const t = telephone({ 'fit-app-vieux': [], 'fit-app-neuf': [], 'fit-app-3d-n': [], [`${PREFIXE}neuf`]: [], [`${PREFIXE}3d-n`]: [] })
    await t.lancer(FIT_APP)('activate')
    expect([...t.tout.keys()]).toEqual(['fit-app-neuf', 'fit-app-3d-n', `${PREFIXE}neuf`, `${PREFIXE}3d-n`])
  })
  it('se refont à l’ouverture si une autre app les a vidés, sans rien retélécharger sinon', async () => {
    const t = telephone()
    const sw = t.lancer(v2)
    await sw('install')
    expect(t.reseau).toHaveLength(2)
    await sw('message', { data: 'verifier' })
    expect(t.reseau).toHaveLength(3)
    await sw('message', { data: 'verifier' })
    expect(t.reseau).toHaveLength(3)
    t.tout.clear()
    await sw('message', { data: 'verifier' })
    expect([...t.tout.keys()]).toEqual([`${PREFIXE}neuf`, `${PREFIXE}3d-n`])
    expect(t.reseau).toHaveLength(6)
  })
})

describe('importer une sauvegarde de fit-app', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('format %i : mêmes séances, séries et volume, du fichier jusqu’au téléphone', async (n) => {
    const brut = JSON.parse(ancienne(n))
    expect([brut.app, brut.format]).toEqual(['fit-app', n])
    await importer(lue(ancienne(n)))
    const d = await charger()
    // recompté à la main depuis le fichier, sans les fonctions de l'app
    type S = { poids: number | null; nombre: number }
    type F = { id: string; exercices: { unite: string; series: S[] }[] }
    const seances = (brut.historique ?? []) as F[]
    const series = seances.flatMap((f) => f.exercices.flatMap((e) => e.series))
    const kg = seances.flatMap((f) => f.exercices.filter((e) => e.unite === 'rep').flatMap((e) => e.series)).reduce((v, s) => v + (s.poids ?? 0) * s.nombre, 0)
    expect(seances).toHaveLength(n < 3 ? 0 : n < 6 ? 6 : n < 9 ? 7 : 8)
    expect(d.historique.map((f) => f.id).sort()).toEqual(seances.map((f) => f.id).sort())
    expect(d.historique.reduce((x, f) => x + nombreSeries(f), 0)).toBe(series.length)
    expect(d.historique.reduce((x, f) => x + volume(f), 0)).toBeCloseTo(kg, 6)
    if (n >= 3) expect(kg).toBeGreaterThan(0)
    // fiche par fiche, rien ne manque
    expect([...d.historique].sort((a, b) => a.debut - b.debut)).toEqual(seances)
    if (n >= 9) expect(d.historique.filter((f) => f.course)).toHaveLength(1)
    expect(d.programme?.seances ?? null).toEqual(brut.programme?.seances ?? null)
    expect(d.autres).toEqual(brut.autres ?? [])
    // les achats de l'ancienne salle sont oubliés depuis la version 2.12 : leurs points reviennent
    expect(d.boutique.achats).toEqual([])
    expect([d.profil!.age, d.profil!.taille]).toEqual([brut.profil.age, brut.profil.taille])
    if (n >= 10) expect(d.programme!.seances[0].exercices[1].poids).toEqual({ kg: 42.5, le: expect.any(Number) })
    expect([d.perso, d.buts, d.pesees]).toEqual([brut.perso ?? [], brut.buts ?? [], brut.pesees ?? []])
    expect(d.profil!.cibles).toEqual(brut.profil.cibles ?? [{ ...brut.profil.but, depart: 0 }])
  })
  it('importer deux fois ne double rien', async () => {
    await importer(lue(ancienne(8)))
    await importer(lue(ancienne(8)))
    expect((await charger()).historique).toHaveLength(7)
  })
  it('ressort avec la marque de la v2, que fit-app refuse au lieu de la prendre pour la sienne', () => {
    const s = creerSauvegarde({ ...VIDE, ...lue(ancienne(8)) })
    expect(s.app).toBe('fit-app-v2')
    expect(lue(JSON.stringify(s)).historique).toHaveLength(7)
  })
  it('un format de fit-app encore inconnu est refusé, jamais lu à moitié', () => {
    expect(lireSauvegarde(JSON.stringify({ ...JSON.parse(ancienne(10)), format: 11 }))).toMatchObject({ erreur: expect.stringMatching(/plus récente/) })
  })
})
