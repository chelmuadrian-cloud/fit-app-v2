import { cssApp } from './styles-test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
import { EXERCICES } from './donnees/exercices'
import { commenceParLEffort, densiteAdaptative, mouvement, MUSCLES_3D, ouvrirScene, sonderGraphisme } from './scene3d'

const code = readFileSync('public/3d/scene.js', 'utf8') + readFileSync('public/3d/exercices.js', 'utf8')
/** Le texte qui définit un mouvement, jusqu'au suivant. */
const definition = (id: string) => {
  const debut = Math.max(code.indexOf(`MOUV.${id}={`), code.indexOf(`mv('${id}',`), code.indexOf(`mw('${id}',`), code.indexOf(`M.${id}={`))
  if (debut < 0) return ''
  const fin = code.slice(debut + 5).search(/MOUV\.\w+=\{|m[vw]\('|\nM\.\w+=\{/)
  return code.slice(debut, fin < 0 ? undefined : debut + 5 + fin)
}

it('chaque exercice du catalogue a son mouvement en 3D', () => {
  for (const e of EXERCICES) {
    expect(mouvement(e.id), e.id).toBeTruthy()
    expect(definition(mouvement(e.id)!), e.id).not.toBe('')
  }
})
it('les bips et la 3D commencent par le même geste', () => {
  for (const e of EXERCICES.filter((x) => x.unite === 'rep')) {
    expect(/tire:1|con:1/.test(definition(mouvement(e.id)!)), e.id).toBe(commenceParLEffort(e.id))
  }
})
it('les durées et les distances ont leur propre rythme', () => {
  for (const e of EXERCICES.filter((x) => x.unite !== 'rep' && x.id !== 'gainage')) expect(definition(mouvement(e.id)!), e.id).toContain('libre:1')
})
it('les couleurs des muscles sont les mêmes sur le corps et dans la légende', () => {
  const moteur = readFileSync('public/3d/moteur.js', 'utf8'), style = cssApp
  MUSCLES_3D.forEach((c, i) => {
    expect(moteur).toContain(`c${i + 1}:{value:new T.Color('${c}')}`)
    expect(style).toContain(`--c${i + 1}: ${c};`)
  })
})

it('PERF-03 — aucun moteur 3D sans WebGL, en cas de refus ou de rendu logiciel', () => {
  const sans = { getContext: () => null } as unknown as HTMLCanvasElement
  const refuse = { getContext: () => { throw Error('WebGL interdit') } } as unknown as HTMLCanvasElement
  expect(sonderGraphisme(sans, {})).toBe('image')
  expect(sonderGraphisme(refuse, {})).toBe('image')
  for (const moteur of ['ANGLE (Google SwiftShader)', 'llvmpipe (LLVM)', 'Microsoft Basic Render Driver']) {
    expect(sonderGraphisme(sonde(moteur), { hardwareConcurrency: 16 })).toBe('image')
  }
})

function sonde(moteur: string, perdre = vi.fn()) {
  return { getContext: (nom: string) => nom === 'webgl2' ? null : {
    getParameter: (cle: number) => cle === 1 ? moteur : 8192,
    getExtension: (n: string) => n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : { loseContext: perdre },
  } } as unknown as HTMLCanvasElement
}

it('PERF-03 — WebGL 1 utilisable, faible mémoire ou peu de cœurs en qualité réduite, sonde libérée', () => {
  const perdre = vi.fn(), gl = sonde('accéléré', perdre)
  expect(sonderGraphisme(gl, {})).toBe('normal')
  expect(sonderGraphisme(gl, { hardwareConcurrency: 4 })).toBe('leger')
  expect(sonderGraphisme(gl, { hardwareConcurrency: 8, deviceMemory: 2 })).toBe('leger')
  expect(perdre).toHaveBeenCalledTimes(3)
})

it('PERF-03 — détail conservé à cadence normale, baisse graduelle puis dessin si nécessaire', () => {
  const densite = densiteAdaptative(false, 3)
  for (let i = 0; i < 150; i++) expect(densite(34)).toBe(2)
  const suite = Array.from({ length: 24 }, () => densite(86))
  expect(suite[5]).toBeLessThan(2)
  expect(suite[11]).toBeLessThan(suite[5])
  expect(suite[17]).toBe(0.75)
  expect(suite[23]).toBe(0)
  const basse = densiteAdaptative(true, 3)
  expect(basse(0)).toBe(1)
  expect(basse(300)).toBe(1)
  expect(basse(0)).toBe(1)
  expect(basse(300)).toBe(1)
  expect(basse(300)).toBe(0)
})

it('PERF-03 — le guide réel suspend son rendu en arrière-plan et l’arrête sur repli', async () => {
  const document = Object.assign(new EventTarget(), { hidden: false })
  let image: FrameRequestCallback | undefined
  const dessiner = vi.fn(), ombre = vi.fn(), enlever = vi.fn()
  const window = {} as { Scene3D: { ouvrir: (leger: boolean) => ReturnType<typeof ouvrirScene> } }
  class Scene {
    r = { domElement: { style: {}, parentElement: { clientWidth: 320, clientHeight: 220 }, remove: enlever }, setClearColor() {} }
    s = { children: [], add() {} }
    fl = { material: {} }
    k = { shadow: { mapSize: { set: ombre }, camera: { updateProjectionMatrix() {} } } }
    rim = {}; fil = {}; B = {}
    corps() {}
    load() {}
    draw = dessiner
  }
  runInNewContext(readFileSync('public/3d/guide.js', 'utf8'), {
    document, window, matchMedia: () => ({ matches: false }), MOUV: { sqb: {} },
    THREE: { Fog: class {}, Color: class { convertSRGBToLinear() {} } },
    Fit3D: { Scene, tenue: {}, uni: { uCo: {}, uZ: {} } },
    Salle: { ambiance() {}, salle: () => ({ mettre() {} }), contacts() {} },
    requestAnimationFrame: (f: FrameRequestCallback) => { image = f; return 1 },
    cancelAnimationFrame: () => { image = undefined },
  })
  const s = await window.Scene3D.ouvrir(true)
  const repli = vi.fn(() => s.arreter())
  s.montrer(() => ({ id: 'sqb', perso: 'h', phase: 'serie', t: 0, reste: 10, tempo: 2, look: undefined! }), densiteAdaptative(true, 2), repli)
  image!(100)
  expect(ombre).toHaveBeenCalledWith(512, 512)
  expect(dessiner).toHaveBeenCalledWith(0, 320, 220, 0, 1, true, 1)
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  expect(image).toBeUndefined()
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  image!(60_000)
  image!(60_500)
  expect(repli).not.toHaveBeenCalled()
  image!(61_000)
  expect(repli).toHaveBeenCalledTimes(1)
  expect(enlever).toHaveBeenCalledOnce()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(image).toBeUndefined()
})
