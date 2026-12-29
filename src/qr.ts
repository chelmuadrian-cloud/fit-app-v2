/**
 * Un QR code, dessiné ici pour marcher sans réseau ni bibliothèque. Une seule taille suffit au lien d'invitation :
 * version 4 (33 × 33), correction M, 62 signes au plus. Norme ISO/IEC 18004.
 */
export const COTE = 33
const DONNEES = 64, BLOCS = 2, SECOURS = 18

/* ---- Le calcul de correction : des nombres sur 8 bits (corps fini 0x11d) ---- */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 0x80 ? 0x11d : 0) }
const fois = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)
const GENERATEUR = Array.from({ length: SECOURS }).reduce<number[]>((g, _, i) => {
  const r = [...g, 0]
  g.forEach((x, j) => { r[j + 1] ^= fois(x, EXP[i]) })
  return r
}, [1])
function correction(bloc: number[]): number[] {
  const r = [...bloc, ...Array<number>(SECOURS).fill(0)]
  for (let i = 0; i < bloc.length; i++) { const k = r[i]; if (k) GENERATEUR.forEach((g, j) => { r[i + j] ^= fois(g, k) }) }
  return r.slice(bloc.length)
}

/** Les octets dans l'ordre où ils se dessinent, ou null si le texte est trop long. */
function octets(texte: string): number[] | null {
  const t = [...new TextEncoder().encode(texte)]
  if (t.length > DONNEES - 2) return null
  // 4 bits « octets », 8 bits de longueur, le texte, 4 bits de fin : tout est décalé d'un demi-octet
  const demi = [4, t.length >> 4, t.length & 15, ...t.flatMap((x) => [x >> 4, x & 15]), 0]
  const l = Array.from({ length: demi.length / 2 }, (_, i) => demi[2 * i] * 16 + demi[2 * i + 1])
  for (let i = 0; l.length < DONNEES; i++) l.push(i % 2 ? 0x11 : 0xec)
  const n = DONNEES / BLOCS, blocs = Array.from({ length: BLOCS }, (_, i) => l.slice(i * n, (i + 1) * n)), plus = blocs.map(correction)
  const meler = (b: number[][]) => b[0].flatMap((_, i) => b.map((x) => x[i]))
  return [...meler(blocs), ...meler(plus)]
}

type Grille = (boolean | undefined)[][]
/** Ce qui ne change jamais : les trois coins, le petit carré, les pointillés. La place du format est réservée. */
function base(): Grille {
  const g: Grille = Array.from({ length: COTE }, () => Array<boolean | undefined>(COTE).fill(undefined))
  for (const [y0, x0] of [[0, 0], [0, COTE - 7], [COTE - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) {
    if (g[y0 + y] && x0 + x >= 0 && x0 + x < COTE) { const d = Math.max(Math.abs(y - 3), Math.abs(x - 3)); g[y0 + y][x0 + x] = d !== 2 && d !== 4 }
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) g[26 + y][26 + x] = Math.max(Math.abs(y), Math.abs(x)) !== 1
  for (let i = 8; i < COTE - 8; i++) g[6][i] = g[i][6] = i % 2 === 0
  for (let i = 0; i < 9; i++) { g[8][i] ??= false; g[i][8] ??= false; if (i < 8) { g[8][COTE - 1 - i] ??= false; g[COTE - 1 - i][8] ??= false } }
  return g
}
const MASQUES: ((y: number, x: number) => boolean)[] = [
  (y, x) => (y + x) % 2 === 0, (y) => y % 2 === 0, (_, x) => x % 3 === 0, (y, x) => (y + x) % 3 === 0,
  (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0, (y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
  (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0, (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0,
]
/** Le niveau M et le masque, protégés et écrits deux fois. */
function poserFormat(g: boolean[][], masque: number) {
  let r = masque << 10
  for (let i = 14; i >= 10; i--) if (r & (1 << i)) r ^= 0x537 << (i - 10)
  const f = ((masque << 10) | r) ^ 0x5412, bit = (i: number) => !!((f >> i) & 1)
  for (let i = 0; i < 15; i++) {
    const y = i < 6 ? i : i < 8 ? i + 1 : COTE - 15 + i, x = i < 8 ? COTE - 1 - i : i < 9 ? 7 : 14 - i
    g[y][8] = bit(i)
    g[8][x] = bit(i)
  }
  g[COTE - 8][8] = true
}
/** Plus c'est bas, plus un appareil photo le lit facilement. */
function defauts(g: boolean[][]): number {
  let n = 0, noirs = 0
  const lignes = [...g, ...g.map((_, x) => g.map((l) => l[x]))]
  for (const l of lignes) {
    const s = l.map((x) => (x ? '1' : '0')).join('')
    for (const m of s.match(/0{5,}|1{5,}/g) ?? []) n += m.length - 2
    for (let i = 0; i + 11 <= COTE; i++) if (['10111010000', '00001011101'].includes(s.slice(i, i + 11))) n += 40
  }
  g.forEach((l, y) => l.forEach((v, x) => { if (v) noirs++; if (y && x && v === g[y - 1][x] && v === l[x - 1] && v === g[y - 1][x - 1]) n += 3 }))
  return n + 10 * Math.floor(Math.abs((noirs * 100) / COTE ** 2 - 50) / 5)
}

/** Vrai : un carré noir. null si le texte est trop long. */
export function qr(texte: string): boolean[][] | null {
  const l = octets(texte)
  if (!l) return null
  const fixe = base(), vides: [number, number][] = []
  for (let droite = COTE - 1, monte = true; droite > 0; droite -= 2, monte = !monte) {
    if (droite === 6) droite--
    for (let i = 0; i < COTE; i++) for (const x of [droite, droite - 1]) { const y = monte ? COTE - 1 - i : i; if (fixe[y][x] === undefined) vides.push([y, x]) }
  }
  const essais = MASQUES.map((masque, m) => {
    const g = fixe.map((r) => r.map(Boolean))
    vides.forEach(([y, x], i) => { g[y][x] = !!(((l[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) !== masque(y, x) })
    poserFormat(g, m)
    return { g, n: defauts(g) }
  })
  return essais.reduce((a, b) => (b.n < a.n ? b : a)).g
}
