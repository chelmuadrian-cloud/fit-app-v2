import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enTexte, essayerCle, lireDrapeaux, motErreur, numero, repondBien } from './essai-cle'

const client = (x: object) => new TextEncoder().encode(JSON.stringify(x)).buffer as ArrayBuffer
const drapeaux = (f: number) => { const d = new Uint8Array(37); d[32] = f; return d }
afterEach(() => vi.unstubAllGlobals())

describe('l’essai de la clé d’accès', () => {
  it('n’envoie rien et n’écrit rien', () => {
    for (const f of ['src/compte/essai-cle.ts', 'src/ecrans/EssaiCle.tsx']) {
      const code = readFileSync(f, 'utf8')
      expect(code, f).not.toMatch(/fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|enregistrer|ecrireCle/)
      expect(code, f).not.toMatch(/from '\.[^']*(client|base|moteur|stock)'/)
    }
  })
  it('lit ce que le téléphone dit de la clé', () => {
    expect(lireDrapeaux(drapeaux(0x1d))).toEqual({ verifiee: true, sauvegardee: true })
    expect(lireDrapeaux(drapeaux(0x05))).toEqual({ verifiee: true, sauvegardee: false })
    expect(lireDrapeaux(drapeaux(0x01)).verifiee).toBe(false)
    expect(lireDrapeaux(new Uint8Array(0)).verifiee).toBe(false)
    expect(numero(new Uint8Array([10, 255, 3]))).toBe('0AFF')
  })
  it('n’accepte que la réponse à sa propre demande, à son adresse', () => {
    const defi = new Uint8Array([251, 255, 0]), bon = { type: 'webauthn.get', challenge: '-_8A', origin: 'https://fit.example' }
    expect(repondBien(client(bon), defi, 'reconnaitre', 'https://fit.example')).toBe(true)
    expect(repondBien(client(bon), defi, 'creer', 'https://fit.example')).toBe(false)
    expect(repondBien(client({ ...bon, challenge: 'AAAA' }), defi, 'reconnaitre', 'https://fit.example')).toBe(false)
    expect(repondBien(client({ ...bon, origin: 'https://autre.example' }), defi, 'reconnaitre', 'https://fit.example')).toBe(false)
  })
  it('un refus ou un vieux téléphone donne un message, jamais une panne', async () => {
    expect((await essayerCle('creer')).ok).toBe(false)
    vi.stubGlobal('PublicKeyCredential', function () {})
    vi.stubGlobal('location', { hostname: 'fit.example', origin: 'https://fit.example' })
    const refus = Object.assign(new Error('non'), { name: 'NotAllowedError' })
    vi.stubGlobal('navigator', { credentials: { get: () => Promise.reject(refus), create: () => Promise.reject(refus) } })
    expect(await essayerCle('reconnaitre')).toEqual({ ok: false, titre: 'Annulé, ou aucune clé trouvée', detail: 'NotAllowedError' })
    expect((await essayerCle('creer')).titre).toBe('Annulé, ou refusé par le téléphone')
    expect(motErreur('Inconnue', 'creer')).toBe('Le téléphone n’a pas répondu comme prévu')
  })
  it('se copie en un texte court', () => {
    expect(enTexte([{ ok: true, titre: 'Reconnu, clé 0AFF', detail: 'Personne vérifiée' }], 'App installée', '1.0.0', 'Téléphone')).toBe('Essai de la clé · Fit App 1.0.0 · App installée\nOK · Reconnu, clé 0AFF · Personne vérifiée\nTéléphone')
  })
})
