import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync('src/style.css', 'utf8')
const couleur = (n: string) => new RegExp(`--${n}: (#[0-9a-f]{6})`).exec(css)![1]
const clarte = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Le rapport des règles WCAG : 4,5 au moins pour un texte, 3 pour le contour d'un bouton. */
const rapport = (a: string, b: string) => {
  const [x, y] = [clarte(couleur(a)), clarte(couleur(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

it('chaque couleur de texte se lit sur chaque fond sombre', () => {
  for (const texte of ['encre', 'doux', 'turquoise', 'jaune', 'alerte']) for (const fond of ['fond', 'profond', 'carte', 'touche']) expect(rapport(texte, fond), `${texte} sur ${fond}`).toBeGreaterThan(4.5)
})
it('sur un fond clair, le texte est sombre', () => {
  for (const fond of ['turquoise', 'jaune']) expect(rapport('profond', fond), fond).toBeGreaterThan(7)
  // le conseil jaune sur turquoise était illisible (1,24)
  expect(css).toMatch(/\.effort \.conseil, \.depart \.conseil \{ color: inherit;/)
})
it('la coche verte se voit partout, et son trait aussi', () => {
  for (const fond of ['fond', 'profond', 'carte']) expect(rapport('vert', fond), fond).toBeGreaterThan(4.5)
  expect(rapport('profond', 'vert')).toBeGreaterThan(7)
})
it('le contour d’un bouton se voit', () => {
  for (const fond of ['fond', 'profond', 'carte']) expect(rapport('trait', fond), fond).toBeGreaterThan(3)
})
it('le rouge « Enlever » : son texte se lit, et son contour se voit', () => {
  const [a, b] = [clarte('#ffffff'), clarte(couleur('rouge'))]
  expect((a + 0.05) / (b + 0.05)).toBeGreaterThan(4.5)
  for (const fond of ['fond', 'carte']) expect(rapport('bord-rouge', fond), fond).toBeGreaterThan(3)
})
