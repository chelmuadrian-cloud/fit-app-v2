/**
 * Un classeur Excel (.xlsx) écrit ici, sans bibliothèque : un zip de petits fichiers XML.
 * Seulement ce qu'il faut : du texte, des nombres, des dates, un titre qui reste en haut et des filtres.
 */
export type Cellule = string | number | null | { jour: number } | { heure: number }
export type Tableau = { nom: string; colonnes: [titre: string, largeur: number][]; lignes: Cellule[][] }

const xml = (x: string) => x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** A, B… Z, AA : le nom d'une colonne. */
export const colonne = (i: number): string => (i < 26 ? '' : colonne(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))
/** Excel compte les jours depuis le 30 décembre 1899, et une heure est une part de jour. On garde l'heure du téléphone, sans fuseau. */
export const enJour = (t: number): number => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000 + 25_569 }
export const enHeure = (t: number): number => { const d = new Date(t); return (d.getHours() * 60 + d.getMinutes()) / 1440 }

const TITRE = 1, JOUR = 2, HEURE = 3
function cellule(x: Cellule, ou: string, style = 0): string {
  if (x === null || x === '' || (typeof x === 'number' && !Number.isFinite(x))) return ''
  if (typeof x === 'number') return `<c r="${ou}"><v>${x}</v></c>`
  // en texte « inlineStr », ce qui commence par = n'est jamais calculé
  if (typeof x === 'string') return `<c r="${ou}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xml(x)}</t></is></c>`
  return 'jour' in x ? `<c r="${ou}" s="${JOUR}"><v>${enJour(x.jour)}</v></c>` : `<c r="${ou}" s="${HEURE}"><v>${enHeure(x.heure)}</v></c>`
}
function feuille(t: Tableau): string {
  const bout = `${colonne(t.colonnes.length - 1)}${t.lignes.length + 1}`
  const lignes = [t.colonnes.map(([x], i) => cellule(x, `${colonne(i)}1`, TITRE)), ...t.lignes.map((l, k) => l.map((x, i) => cellule(x, `${colonne(i)}${k + 2}`)))]
  return `${ENTETE}<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${t.colonnes.map(([, l], i) => `<col min="${i + 1}" max="${i + 1}" width="${l}" customWidth="1"/>`).join('')}</cols><sheetData>${lignes.map((l, k) => `<row r="${k + 1}">${l.join('')}</row>`).join('')}</sheetData>${t.lignes.length ? `<autoFilter ref="A1:${bout}"/>` : ''}</worksheet>`
}
const ENTETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006'
const STYLES = `${ENTETE}<styleSheet xmlns="${S}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF11283E"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="20" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

/* ---- Le zip ---- */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
export const crc32 = (x: Uint8Array): number => { let c = 0xffffffff; for (const o of x) c = TABLE[(c ^ o) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
/** Un vieux téléphone ne sait pas comprimer : le fichier est plus gros, et s'ouvre pareil. */
async function serrer(x: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    return new Uint8Array(await new Response(new Blob([x]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  } catch { return null }
}
async function zip(fichiers: [string, string][], quand: Date): Promise<Blob> {
  const morceaux: Uint8Array<ArrayBuffer>[] = [], liste: Uint8Array<ArrayBuffer>[] = []
  const heure = (quand.getHours() << 11) | (quand.getMinutes() << 5) | (quand.getSeconds() >> 1), jour = ((quand.getFullYear() - 1980) << 9) | ((quand.getMonth() + 1) << 5) | quand.getDate()
  let place = 0
  for (const [nom, texte] of fichiers) {
    const n = new TextEncoder().encode(nom), brut = new TextEncoder().encode(texte), petit = await serrer(brut), corps = petit ?? brut
    const commun = [20, 0, 0, 8, petit ? 8 : 0, 0, heure & 255, heure >> 8, jour & 255, jour >> 8], tailles = new DataView(new ArrayBuffer(12))
    tailles.setUint32(0, crc32(brut), true); tailles.setUint32(4, corps.length, true); tailles.setUint32(8, brut.length, true)
    const t = [...new Uint8Array(tailles.buffer)], long = [n.length & 255, n.length >> 8], ou = [0, 8, 16, 24].map((k) => (place >>> k) & 255)
    const tete = Uint8Array.from([0x50, 0x4b, 3, 4, ...commun, ...t, ...long, 0, 0, ...n])
    liste.push(Uint8Array.from([0x50, 0x4b, 1, 2, 20, 0, ...commun, ...t, ...long, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...ou, ...n]))
    morceaux.push(tete, corps)
    place += tete.length + corps.length
  }
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, liste.length, true); fin.setUint16(10, liste.length, true)
  fin.setUint32(12, liste.reduce((s, x) => s + x.length, 0), true); fin.setUint32(16, place, true)
  return new Blob([...morceaux, ...liste, fin], { type: EXCEL })
}
export const EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function classeur(l: Tableau[], quand = new Date()): Promise<Blob> {
  const n = l.map((_, i) => i + 1)
  const filtres = l.flatMap((t, i) => (t.lignes.length ? [`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(t.nom)}'!$A$1:$${colonne(t.colonnes.length - 1)}$${t.lignes.length + 1}</definedName>`] : []))
  return zip([
    ['[Content_Types].xml', `${ENTETE}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${ENTETE}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${ENTETE}<workbook xmlns="${S}" xmlns:r="${R}"><sheets>${l.map((t, i) => `<sheet name="${xml(t.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filtres.length ? `<definedNames>${filtres.join('')}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `${ENTETE}<Relationships xmlns="${P}/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="${R}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${l.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...l.map((t, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, feuille(t)]),
  ], quand)
}

/** Le même tableau en CSV, pour un téléphone qui ne sait pas envoyer un fichier Excel. Points-virgules et accents comme Excel les attend en Suisse. */
export function csv(t: Tableau): string {
  const deux = (n: number) => String(n).padStart(2, '0')
  const texte = (x: Cellule): string => {
    if (x === null) return ''
    if (typeof x === 'number') return String(x)
    if (typeof x === 'object') { const d = new Date('jour' in x ? x.jour : x.heure); return 'jour' in x ? `${deux(d.getDate())}.${deux(d.getMonth() + 1)}.${d.getFullYear()}` : `${deux(d.getHours())}:${deux(d.getMinutes())}` }
    // un texte qui ressemble à un calcul reste un texte
    const y = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x
    return /[;"\n\r]/.test(y) ? `"${y.replace(/"/g, '""')}"` : y
  }
  return `\ufeff${[t.colonnes.map(([x]) => x), ...t.lignes].map((l) => l.map(texte).join(';')).join('\r\n')}\r\n`
}
