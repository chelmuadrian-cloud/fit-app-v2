import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ecrireCode, nouveauCode, trouverCode } from './compte/codes'
import { texteInvitation, texteSecours } from './compte/invitation'
import { ESSAI, identite } from './identite'
import { aMontrer, comparerVersions, NOUVEAUTES } from './nouveautes'

const LIEN = 'https://exemple.github.io/fit-app-v2/'

describe('le message d’invitation', () => {
  it('dit quoi faire, avec le lien et le code, et rien de personnel', () => {
    const code = nouveauCode('invitation'), t = texteInvitation(code, LIEN)
    expect(t.split('\n')).toEqual(expect.arrayContaining([LIEN, ecrireCode(code)]))
    for (const x of ['Safari', 'Chrome', '« J’ai un code »', '« J’ai une invitation »', 'une seule fois', '« Restaurer »']) expect(t).toContain(x)
    expect(t.length).toBeLessThan(900)
  })
  it('collé en entier, l’app y retrouve le code, et seulement ce genre de code', () => {
    for (let i = 0; i < 200; i++) {
      const a = nouveauCode('invitation'), b = nouveauCode('secours')
      expect(trouverCode(texteInvitation(a, LIEN), 'invitation')).toBe(a)
      expect(trouverCode(texteSecours(b), 'secours')).toBe(b)
      expect(trouverCode(texteSecours(b), 'invitation')).toBeNull()
      expect(trouverCode(texteInvitation(a, LIEN), 'secours')).toBeNull()
      expect(trouverCode(`  ${ecrireCode(a).toLowerCase()} `, 'invitation')).toBe(a)
    }
    // deux codes : on ne choisit pas à la place de la personne
    expect(trouverCode(`${texteInvitation(nouveauCode('invitation'), LIEN)} ${ecrireCode(nouveauCode('invitation'))}`, 'invitation')).toBeNull()
    for (const x of ['', 'ABCD-EFGH', 'chelmuadrian-cloud.github.io', LIEN]) expect(trouverCode(x, 'invitation')).toBeNull()
  })
})

describe('« Quoi de neuf »', () => {
  const l = [{ version: '2.10.0', lignes: ['b'] as [string] }, { version: '2.9.0', lignes: ['a'] as [string] }]
  it('se montre une fois après une mise à jour, jamais à quelqu’un qui découvre l’app', () => {
    expect(aMontrer(null, true, l)).toBe(l[0])
    expect(aMontrer('2.9.0', true, l)).toBe(l[0])
    expect(aMontrer('2.10.0', true, l)).toBeNull()
    expect(aMontrer('2.10.1', true, l)).toBeNull()
    expect(aMontrer(null, false, l)).toBeNull()
    expect(comparerVersions('2.10.0', '2.9.9')).toBeGreaterThan(0)
  })
  it('tient en trois lignes courtes, pour une version qui existe', () => {
    const version = JSON.parse(readFileSync('package.json', 'utf8')).version
    expect(comparerVersions(version, NOUVEAUTES[0].version)).toBeGreaterThanOrEqual(0)
    NOUVEAUTES.forEach((x, i) => {
      if (i) expect(comparerVersions(NOUVEAUTES[i - 1].version, x.version)).toBeGreaterThan(0)
      expect(x.lignes.length).toBeLessThanOrEqual(3)
      for (const y of x.lignes) expect(y!.length, y).toBeLessThanOrEqual(65)
    })
  })
})

describe('la version d’essai', () => {
  const conf = JSON.parse(readFileSync('essai/wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  it('a son nom, son chemin et ses icônes ; la vraie app garde les siens', () => {
    expect(ESSAI).toBe(false)
    expect(identite(false)).toEqual({ NOM: 'fit-app 2', CHEMIN: '/fit-app-v2/' })
    expect(identite(true)).toEqual({ NOM: 'fit-app essai', CHEMIN: '/' })
    for (const x of JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')).icons) {
      expect(existsSync(`essai/${x.src}`)).toBe(true)
      expect(readFileSync(`essai/${x.src}`).equals(readFileSync(`public/${x.src}`))).toBe(false)
    }
  })
  it('ne remplace pas le serveur des comptes et n’a ni base, ni programme', () => {
    const serveur = /"name": "([^"]+)"/.exec(readFileSync('serveur/wrangler.jsonc', 'utf8'))![1]
    expect(conf.name).toBe('fit-app-essai')
    expect(conf.name).not.toBe(serveur)
    expect(Object.keys(conf)).not.toEqual(expect.arrayContaining(['d1_databases']))
    expect(conf).not.toHaveProperty('main')
  })
})

describe('les mots', () => {
  it('« Ma ville » et « personnes » partout où la personne lit : plus d’« amis »', () => {
    const fichiers = ['src', 'serveur/src'].flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => `${d}/${f}`))
      // les nouveautés d'avant ne s'affichent plus
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$|nouveautes\.ts$/.test(f))
    expect(fichiers.length).toBeGreaterThan(50)
    const restes = fichiers.flatMap((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, ' ').split('\n')
      .flatMap((l) => l.match(/.{0,30}(?:\b(?:mes|tes|ses|les|des|nos|vos|un|une|ton|mon|son|entre)\s+|[«>]\s?)amis?\b.{0,20}/gi) ?? []).map((l) => `${f} : ${l.trim()}`))
    expect(restes).toEqual([])
  })
})
