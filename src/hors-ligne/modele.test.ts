import { runInNewContext } from 'node:vm'
import { IDBFactory } from 'fake-indexeddb'
import { expect, it, vi } from 'vitest'
import { ecrireCle } from '../donnees/base'
import { PREFIXE } from '../identite'
import { ecrireServiceWorker } from './modele'

it('trouve les décors et tuiles dans leur cache du premier coup, y compris après une coupure', async () => {
  const ecoute: Record<string, (e: unknown) => void> = {}
  const lectures: string[] = [], garde = new Map<string, string>()
  const code = ecrireServiceWorker('/app/', 'v1', ['index.html', 'a.js'], { version: 'x', fichiers: ['3d/ville.webp'] })
  runInNewContext(code, {
    URL, location: { origin: 'https://x.io' },
    self: { addEventListener: (n: string, f: (e: unknown) => void) => (ecoute[n] = f) },
    caches: { open: async (nom: string) => ({
      match: (cle: string) => { lectures.push(nom); return garde.get(cle) },
      put: (cle: string, r: string) => { garde.set(cle, r); return Promise.resolve() },
    }) },
    fetch: () => ({ ok: true, clone: () => 'tuile' }),
  })
  const lire = (chemin: string, mode = 'cors') => new Promise<unknown>((resolve) =>
    ecoute.fetch({ request: { url: 'https://x.io/app/' + chemin, method: 'GET', mode }, respondWith: resolve }))
  garde.set('/app/', 'accueil')
  garde.set('/app/3d/ville.webp', 'panorama')
  expect(await lire('carte/test', 'navigate')).toBe('accueil')
  expect(await lire('3d/ville.webp')).toBe('panorama')
  await lire('carte/fr-1-2.webp')
  expect(await lire('carte/fr-1-2.webp')).toBe('tuile')
  expect(lectures).toEqual(['v1', '3d-x', '3d-x', '3d-x'].map((v) => PREFIXE + v))
})

function appareil(indexedDB?: IDBFactory) {
  const ecoute: Record<string, (e: unknown) => void> = {}
  const garde = new Set<string>(), indisponibles = new Set<string>()
  const source = { id: 'a', postMessage: vi.fn() }, skipWaiting = vi.fn()
  const autre = { id: 'b', url: 'https://x.io/app/', postMessage: vi.fn((_m: string, ports: MessagePort[]) => ports[0].postMessage('ok')) }
  const script = ecrireServiceWorker('/app/', '1', ['index.html', 'a.js', 'assets/ia.js', 'assets/fichiers.worker.js'],
    { version: '2', fichiers: ['3d/three.min.js', '3d/ville.webp', '3d/avion.webp'] })
  runInNewContext(script, {
    URL, MessageChannel, clearTimeout, setTimeout, Request: class { constructor(readonly url: string) {} },
    self: {
      addEventListener: (n: string, f: (e: unknown) => void) => (ecoute[n] = f),
      registration: { scope: 'https://x.io/app/' }, skipWaiting, indexedDB,
      clients: { claim: vi.fn(), matchAll: async () => [autre] },
    },
    caches: {
      keys: async () => [],
      open: async () => ({
        match: async (url: string) => garde.has(url) ? { ok: true } : undefined,
        addAll: async (l: Request[]) => {
          if (l.some((r) => indisponibles.has(r.url))) throw new Error('réseau coupé')
          for (const r of l) garde.add(r.url)
        },
      }),
    },
  })
  const lancer = async (nom: string, data?: string) => {
    let attente: Promise<unknown> | undefined
    ecoute[nom]({ data, source, waitUntil: (p: Promise<unknown>) => (attente = p) })
    await attente
  }
  return { garde, indisponibles, source, skipWaiting, autre, lancer }
}

it('PERF-02, PERF-06 — installation du cœur, écrans différés et exports même si la 3D est inaccessible', async () => {
  const t = appareil()
  t.indisponibles.add('/app/3d/three.min.js')
  await t.lancer('install')
  expect([...t.garde]).toEqual(['/app/', '/app/a.js', '/app/assets/ia.js', '/app/assets/fichiers.worker.js'])
  await t.lancer('activate')
  await t.lancer('message', 'verifier')
  expect(t.source.postMessage).toHaveBeenLastCalledWith({ type: 'etat-hors-ligne', coeur: true, carte: true, trois: false, chargement: false })
  t.indisponibles.clear()
  await t.lancer('message', 'verifier')
  expect(t.garde.has('/app/3d/three.min.js')).toBe(true)
})

it('SYNC-02 — distingue une perte du cœur, de la carte et de la salle sans supposer que le cache existe', async () => {
  const t = appareil()
  await t.lancer('message', 'verifier')
  t.garde.delete('/app/3d/three.min.js')
  await t.lancer('message', 'etat')
  expect(t.source.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ coeur: true, trois: false, carte: true }))
  t.garde.delete('/app/3d/ville.webp')
  t.garde.delete('/app/assets/ia.js')
  await t.lancer('message', 'etat')
  expect(t.source.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ coeur: false, trois: false, carte: false }))
})

it('SYNC-03 — attend l’accord des autres fenêtres avant de remplacer le contrôleur', async () => {
  const t = appareil()
  t.autre.postMessage.mockImplementationOnce((_m, ports) => ports[0].postMessage('seance'))
  await t.lancer('message', 'installer-verifie')
  expect(t.skipWaiting).not.toHaveBeenCalled()
  expect(t.source.postMessage).toHaveBeenCalledWith({ type: 'installation-differee', raison: 'seance' })
  await t.lancer('message', 'installer-verifie')
  expect(t.skipWaiting).toHaveBeenCalledOnce()
})

it('SYNC-03 — protège la séance ouverte par une ancienne version qui demande l’installation', async () => {
  const base = new IDBFactory()
  vi.stubGlobal('indexedDB', base)
  try {
    const t = appareil(base)
    await ecrireCle('encours', { id: 'ancienne' })
    await t.lancer('message', 'installer')
    expect(t.skipWaiting).not.toHaveBeenCalled()
    await ecrireCle('encours', null)
    await t.lancer('message', 'installer')
    expect(t.skipWaiting).toHaveBeenCalledOnce()
  } finally { vi.unstubAllGlobals() }
})
