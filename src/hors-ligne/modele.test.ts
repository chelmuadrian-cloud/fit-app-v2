import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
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
