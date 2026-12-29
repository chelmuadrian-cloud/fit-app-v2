/** Le fichier Excel : les bons chiffres, un vrai zip, et rien de privé. */
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { classeur, colonne, crc32, csv, enHeure, type Cellule } from '../excel'
import { lireSauvegarde } from './sauvegarde'
import { dureeSeance, paliers, volume, type SeanceFaite } from './seance'
import { enUnTableau, nomTableau, tableaux } from './tableaux'

const lire = (n: number) => { const r = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8')); if ('erreur' in r) throw new Error(r.erreur); return r.sauvegarde }
/** Ouvre le zip comme le fait Excel : par la liste à la fin. */
async function ouvrir(b: Blob): Promise<Record<string, string>> {
  const x = Buffer.from(await b.arrayBuffer()), r: Record<string, string> = {}, fin = x.length - 22
  expect(x.readUInt32LE(fin)).toBe(0x06054b50)
  for (let i = x.readUInt32LE(fin + 16), n = x.readUInt16LE(fin + 10); n--;) {
    expect(x.readUInt32LE(i)).toBe(0x02014b50)
    const long = x.readUInt16LE(i + 28), nom = x.toString('utf8', i + 46, i + 46 + long), ou = x.readUInt32LE(i + 42), corps = x.subarray(ou + 30 + long, ou + 30 + long + x.readUInt32LE(i + 20))
    const brut = x.readUInt16LE(i + 10) === 8 ? inflateRawSync(corps) : corps
    expect([crc32(brut), brut.length]).toEqual([x.readUInt32LE(i + 16), x.readUInt32LE(i + 24)])
    r[nom] = brut.toString('utf8')
    i += 46 + long
  }
  return r
}
const t0 = new Date(2027, 0, 4, 18, 30).getTime()
const seance = (x: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: 'a', seance: 's', nom: 'Haut <du> corps & bras', debut: t0, fin: t0 + 1_800_000, ressenti: 'juste',
  exercices: [{ exercice: 'developpe-halteres', nom: 'Développé haltères', unite: 'rep', deux: true, note: '=1+1', echauffement: [{ poids: 5, nombre: 8, le: t0 }], series: [{ poids: 20, nombre: 10, le: t0 + 60_000, difficulte: 3 }, { poids: 22.5, nombre: 8, le: t0 + 240_000, baisses: [{ poids: 18, nombre: 6, le: t0 + 260_000 }] }] }], ...x,
})

describe('les tableaux', () => {
  it('une ligne par série et par baisse, avec les calculs de l’app', () => {
    const [seances, series] = tableaux({ historique: [seance()], programme: null, autres: [], perso: [] })
    expect(seances.lignes).toEqual([[{ jour: t0 }, { heure: t0 }, 'Haut <du> corps & bras', 'Musculation', Math.round(dureeSeance(seance()) / 60_000), 1, 2, 976, 'Juste']])
    expect(series.lignes.map((l) => l.slice(3))).toEqual([
      [1, null, 20, 2, 10, null, null, null, 400, 26.67, 'Juste', '=1+1'],
      [2, null, 22.5, 2, 8, null, null, null, 360, 28.5, null, null],
      [2, 'Baisse 1', 18, 2, 6, null, null, null, 216, null, null, null],
    ])
  })
  it('chaque ancienne sauvegarde donne un fichier complet, et les volumes tombent juste', async () => {
    for (let n = 3; n <= 22; n++) {
      const d = lire(n), l = tableaux(d), salle = d.historique.filter((f) => !f.sport)
      expect(l.map((x) => x.nom), String(n)).toEqual(['Séances', 'Séries', 'Sport', 'Programmes', 'Progrès', 'À lire'])
      for (const x of l) for (const y of x.lignes) expect(y.length, `${n} ${x.nom}`).toBe(x.colonnes.length)
      expect([l[0].lignes.length, l[2].lignes.length]).toEqual([salle.length, d.historique.length - salle.length])
      expect(l[1].lignes).toHaveLength(salle.flatMap((f) => f.exercices.flatMap((e) => e.series.flatMap(paliers))).length)
      const somme = (k: number, v: number) => l[k].lignes.reduce((s, y) => s + ((y[v] as number | null) ?? 0), 0)
      expect(somme(1, 11)).toBeCloseTo(salle.reduce((s, f) => s + volume(f), 0), 0)
      expect(somme(0, 7)).toBeCloseTo(somme(1, 11), 0)
      expect(Object.keys(await ouvrir(await classeur(l)))).toHaveLength(5 + l.length)
      expect(enUnTableau(d).lignes).toHaveLength(l[1].lignes.length + l[2].lignes.length)
    }
  })
  it('ni gênes, ni pesées, ni âge, ni taille', async () => {
    const d = lire(22), tout = JSON.stringify(tableaux({ ...d, pesees: [{ le: t0, kg: 71.3 }], genes: [{ secret: 'genou' }] } as never))
    expect(tout).not.toMatch(/71\.3|secret|genou/)
    expect(tout).not.toContain(`"${d.profil!.taille}"`)
    expect(Object.keys(d)).toEqual(expect.arrayContaining(['pesees', 'genes']))
  })
})

describe('le fichier', () => {
  it('s’ouvre : du texte jamais calculé, des dates et des nombres justes', async () => {
    const f = await ouvrir(await classeur(tableaux({ historique: [seance()], programme: null, autres: [], perso: [] })))
    const s = f['xl/worksheets/sheet2.xml']
    expect(s).toContain('<is><t xml:space="preserve">=1+1</t></is>')
    expect(s).not.toContain('<f>')
    expect(s).toContain('<v>22.5</v>')
    expect(f['xl/worksheets/sheet1.xml']).toContain('Haut &lt;du&gt; corps &amp; bras')
    // le 4 janvier 2027 est le jour 46391 pour Excel
    expect(f['xl/worksheets/sheet1.xml']).toContain('<c r="A2" s="2"><v>46391</v></c>')
    expect(enHeure(t0)).toBe(18.5 / 24)
    expect([0, 25, 26, 51, 52].map(colonne)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA'])
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('sans rien dedans, il s’ouvre quand même', async () => {
    const f = await ouvrir(await classeur(tableaux({ historique: [], programme: null, autres: [], perso: [] })))
    expect(f['xl/worksheets/sheet1.xml']).not.toContain('autoFilter')
  })
  it('en CSV : points-virgules, accents, et aucun calcul caché', () => {
    const c = csv({ nom: 'x', colonnes: [['A', 1], ['B', 1], ['C', 1]], lignes: [[{ jour: t0 }, { heure: t0 }, 22.5], ['a;b "c"\nd', '=1+1', null], ['-5', 'é', '@x']] as Cellule[][] })
    expect(c).toBe('\ufeffA;B;C\r\n04.01.2027;18:30;22.5\r\n"a;b ""c""\nd";\'=1+1;\r\n\'-5;é;\'@x\r\n')
    expect(nomTableau(new Date(t0), 'xlsx')).toBe('fit-app-v2-seances-2027-01-04.xlsx')
  })
})
