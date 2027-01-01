import { cssApp } from './styles-test'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DRAPEAU } from './drapeau'
import { PREFIXE } from './identite'
import { commentOuvrir, DAMIER, DUREE, LOGO_FIXE, moment, RAPIDE, TAILLE } from './ouverture'

const page = readFileSync('index.html', 'utf8')

describe('l’ouverture de l’app', () => {
  it('se joue à une vraie ouverture, pas quand on y revient ni après une mise à jour', () => {
    expect(commentOuvrir({ deja: false, recharge: false, calme: false })).toBe('anime')
    expect(commentOuvrir({ deja: true, recharge: false, calme: false })).toBe('non')
    expect(commentOuvrir({ deja: false, recharge: true, calme: false })).toBe('non')
    expect(commentOuvrir({ deja: false, recharge: false, calme: true })).toBe('fixe')
  })
  it('PERF-01 — garde le temps de lire le logo la première fois, puis abrège l’ouverture', () => {
    expect(DUREE).toBe(1700)
    expect(RAPIDE).toBe(450)
    expect(DAMIER).toBe(1320)
    expect(LOGO_FIXE).toBeLessThan(DAMIER)
    expect(moment(LOGO_FIXE)).toMatchObject({ nom: 1, lettres: 1, vent: { ampleur: 0, brille: 0 }, damier: 0 })
    expect(moment(0)).toEqual({ vent: { ampleur: 0, phase: 0, onde: 0, brille: 0 }, nom: 0, lettres: 0, damier: 0 })
    // le nom est en place et plus rien ne bouge quand le damier commence
    expect(moment(DAMIER)).toMatchObject({ vent: { ampleur: 0, onde: 1, brille: 0 }, nom: 1, lettres: 1, damier: 0 })
    expect(moment(DUREE).damier).toBe(1)
  })
  it('la page montre le même drapeau, à la même taille, avant que l’app soit chargée', () => {
    for (const d of Object.values(DRAPEAU)) expect(page).toContain(`d="${d}"`)
    const cote = 120 * TAILLE
    expect(page).toContain('viewBox="-60 -60 120 120"')
    expect(page).toContain(`width: ${cote}px; height: ${cote}px;`)
    expect(page).toContain(`sessionStorage.getItem('${PREFIXE}ouverte')`)
  })
  it('la classe posée sur la page à un rechargement ne change rien d’autre que l’ouverture', () => {
    // « deja » servait aussi à une règle de l'app : après un rechargement, toutes les icônes devenaient jaunes
    const classe = /documentElement\.className = '([\w-]+)'/.exec(page)![1]
    expect(page).toContain(`.${classe} #ouverture { display: none; }`)
    expect(cssApp).not.toContain(`.${classe}`)
  })
  it('l’écran d’Android a le fond de l’app et une icône à part, sans carré', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
    expect(m.background_color).toBe('#0b1f33')
    // Chrome prend la plus petite icône « masque » assez grande : la petite pour l'accueil, la grande pour l'ouverture
    expect(m.icons.filter((i: { purpose?: string }) => i.purpose === 'maskable').map((i: { src: string; sizes: string }) => [i.src, i.sizes])).toEqual([['icones/icone-masque-332.png', '332x332'], ['icones/icone-ouverture-512.png', '512x512']])
  })
})
