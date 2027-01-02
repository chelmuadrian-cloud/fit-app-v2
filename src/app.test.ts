import { cssApp } from './styles-test'
import { existsSync, readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { DESSINS, placeDessin } from './dessins'
import { EXERCICES } from './donnees/exercices'
import { PERSONNAGES } from './donnees/profil'
import { A_LA_DEMANDE, ecrireServiceWorker } from './hors-ligne/modele'
import { lireEnlever } from './ecrans/Enlever'
import { estPermis, PERMIS } from './appui-long'
import { MERCI } from './dessin-merci'
import { ADRESSE, CHEMIN, NOM, SOUTIEN } from './identite'
import { comparer, lireAdresse } from './navigation'
import { ETAPES_INSTALLATION, quelTelephone } from './telephone'

describe('navigation', () => {
  it('ouvre l’écran demandé, sinon Ma salle', () => {
    expect(lireAdresse('#/progres')).toEqual({ ecran: 'progres', page: [] })
    expect(lireAdresse('')).toEqual({ ecran: 'salle', page: [] })
    expect(lireAdresse('#/inconnu')).toEqual({ ecran: 'salle', page: [] })
    expect(lireAdresse('#/questions/6')).toEqual({ questions: 6 })
    expect(lireAdresse('#/questions/7')).toEqual({ ecran: 'salle', page: [] })
    expect(lireAdresse('#/seance/remplacer')).toEqual({ seance: 'remplacer' })
    expect(lireAdresse('#/seance/note')).toEqual({ seance: 'note' })
    expect(lireAdresse('#/seance/historique')).toEqual({ seance: 'historique' })
    expect(lireAdresse('#/programme/a1/ligne/b2/c3')).toEqual({ ecran: 'programme', page: ['a1', 'ligne', 'b2', 'c3'] })
    expect(lireAdresse('#/programme/a1/cardio/tapis-marche')).toEqual({ ecran: 'programme', page: ['a1', 'cardio', 'tapis-marche'] })
  })
  it('sait si on avance, si on revient ou si on change d’écran', () => {
    expect(comparer('#/programme', '#/programme/a1')).toBe('avance')
    expect(comparer('#/programme/a1/seance/b2', '#/programme/a1')).toBe('recule')
    expect(comparer('#/programme/a1', '#/moi')).toBe('onglet')
  })
  it('la touche longue est dans l’adresse : le retour du téléphone la referme', () => {
    const page = (x: string) => (lireAdresse(x) as { page: string[] }).page
    expect(lireEnlever(page('#/programme/enlever/p1'))).toEqual({ id: 'p1', sur: false })
    expect(lireEnlever(page('#/programme/p1/enlever/s1/oui').slice(1))).toEqual({ id: 's1', sur: true })
    expect(lireEnlever(page('#/programme/p1/seance/s1/enlever/l1').slice(3))).toEqual({ id: 'l1', sur: false })
    for (const x of ['#/programme', '#/programme/p1', '#/programme/enlever']) expect(lireEnlever(page(x))).toBeNull()
  })
})

describe('dessins', () => {
  it('chaque exercice du catalogue a le sien, pour les deux personnages', () => {
    for (const e of EXERCICES) expect(placeDessin(e.id), e.id).not.toBeNull()
    expect(placeDessin('perso-x')).toBeNull()
    expect(new Set(DESSINS).size).toBe(DESSINS.length)
    expect(placeDessin('squat')!.backgroundPosition).toBe('0% 0%')
    for (const p of Object.keys(PERSONNAGES)) expect(existsSync(`public/dessins-${p}.webp`)).toBe(true)
  })
})

describe('installation', () => {
  it('reconnaît le téléphone', () => {
    expect(quelTelephone('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')).toBe('iphone')
    expect(quelTelephone('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 5)).toBe('iphone')
    expect(quelTelephone('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 0)).toBe('autre')
    expect(quelTelephone('Mozilla/5.0 (Linux; Android 16; Pixel)')).toBe('android')
    for (const e of Object.values(ETAPES_INSTALLATION)) expect(e).toHaveLength(3)
  })
  it('« Soutenir l’app » ouvre TWINT, et rien d’autre ; aucun numéro de téléphone dans le code', () => {
    const u = new URL(SOUTIEN)
    expect([u.origin, u.pathname]).toEqual(['https://go.twint.ch', '/1/e/tw'])
    expect(u.searchParams.get('tw')).toMatch(/^acq\.[\w-]{40,}\.$/)
    const ecran = readFileSync('src/ecrans/Soutien.tsx', 'utf8')
    expect(ecran).toContain('rel="noopener noreferrer"')
    expect(ecran + SOUTIEN).not.toMatch(/07[5-9][ \d]{7,}/)
    // le don ne donne rien, et la fenêtre le dit
    expect(ecran).toContain('C’est libre, et tu n’auras pas plus de points.')
  })
  it('la case de manga ne va rien chercher ailleurs, et la signature se voit même sans animation', () => {
    expect(MERCI).not.toMatch(/https?:|<script|<image|href|\son\w+=/)
    expect(MERCI.match(/<mask /g)).toHaveLength(7)
    // chaque morceau appelé existe, et rien d'autre dans l'app ne porte son nom
    for (const [, id] of MERCI.matchAll(/url\(#([\w-]+)\)/g)) expect(MERCI).toContain(`id="${id}"`)
    for (const [, id] of MERCI.matchAll(/ id="([\w-]+)"/g)) expect(id).toMatch(/^merci-/)
    // cachée seulement par l'animation : « moins d'animations » la laisse entière
    expect(cssApp.match(/stroke-dashoffset: 1\.02/g)).toHaveLength(1)
  })
  it('un appui long ne propose de copier que dans « Tes données » et là où l’on écrit', () => {
    const css = cssApp, regles = css.split('\n').filter((l) => /user-select/.test(l) && !l.startsWith('/*'))
    expect(regles.filter((l) => !/user-select: none/.test(l))).toEqual([expect.stringContaining(`${PERMIS}, .tes-donnees *`)])
    expect(css).toMatch(/^body \{ user-select: none;/m)
    const dans = (x: string) => ({ closest: (s: string) => (s.split(', ').includes(x) ? {} : null) }) as unknown as EventTarget
    expect(['input', 'textarea', '.tes-donnees', 'a', 'button'].map((x) => estPermis(dans(x)))).toEqual([true, true, true, false, false])
    expect(estPermis(null)).toBe(false)
  })
  it('le manifeste reste sous le chemin de l’app et ses icônes existent', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
    expect([m.id, m.start_url, m.scope]).toEqual([CHEMIN, CHEMIN, CHEMIN])
    expect([m.name, m.short_name]).toEqual([NOM, NOM])
    // la même adresse partout : l'app, le README et le serveur, qui accepte encore l'ancienne
    expect(readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n')).toContain(`**Adresse :** ${ADRESSE}\n`)
    expect(/"ORIGINES": "([^"]+)"/.exec(readFileSync('serveur/wrangler.jsonc', 'utf8'))![1].split(',')).toEqual([ADRESSE, 'https://chelmuadrian-cloud.github.io'])
    const page = readFileSync('index.html', 'utf8')
    expect(page).toContain(`<title>${NOM}</title>`)
    expect([...page.matchAll(/href="([^"]+)"/g)].every((x) => x[1].startsWith('%BASE_URL%'))).toBe(true)
    for (const i of m.icons) expect(existsSync(`public/${i.src}`)).toBe(true)
  })
})

describe('hors ligne', () => {
  it.each([CHEMIN, '/sous-dossier/'])('ne répond qu’aux adresses de l’app, sous %s', (CHEMIN) => {
    const ecoute: Record<string, (e: unknown) => void> = {}
    const code = ecrireServiceWorker(CHEMIN, 'v1', ['index.html', 'a.js'], { version: 'x', fichiers: ['3d/m.js'] })
    runInNewContext(code, {
      URL, Promise, location: { origin: 'https://x.io' },
      self: { addEventListener: (n: string, f: (e: unknown) => void) => (ecoute[n] = f) },
      caches: { open: () => Promise.resolve({ match: () => Promise.resolve('ok') }) },
      fetch: () => Promise.resolve('reseau'),
    })
    const repond = (url: string, method = 'GET') => {
      let oui = false
      ecoute.fetch({ request: { url, method, mode: 'cors' }, respondWith: () => (oui = true) })
      return oui
    }
    expect(repond(`https://x.io${CHEMIN}a.js`)).toBe(true)
    // à la racine de sa propre adresse, tout est à elle ; sous un dossier, seulement ce dossier
    for (const x of ['autre-app/a.js', 'autre-app/carte/a.webp', 'fit-app/a.js']) expect(repond(`https://x.io/${x}`)).toBe(CHEMIN === '/')
    expect(repond(`https://ailleurs.io${CHEMIN}a.js`)).toBe(false)
    expect(repond(`https://x.io${CHEMIN}a.js`, 'POST')).toBe(false)
    expect(code).toContain(`["${CHEMIN}","${CHEMIN}a.js"]`)
    expect(code).toContain(`["${CHEMIN}3d/m.js"]`)
    // les portraits dessinés sur le téléphone ne s'effacent pas à chaque mise à jour
    expect(code).toContain("k!==PREFIXE+'portraits'")
    expect(A_LA_DEMANDE.test(`${CHEMIN}3d/cheveux/f-long.json`) && !A_LA_DEMANDE.test(`${CHEMIN}3d/corps.js`)).toBe(true)
  })
})
