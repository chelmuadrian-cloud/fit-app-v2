import { MARQUE } from '../identite'
import { lireDonnees, type Donnees } from './base'

/** 1 : profil. 2 : programme et exercices ajoutés. 3 : séances faites. 4 : achats et habits. 5 : buts atteints. 6 : semaine type et cardio. 7 : plusieurs programmes, objectifs et pesées. 8 : programme Hyrox. 9 : courses complètes. 10 : poids choisi, âge et taille. 11 : gênes. 12 : difficulté d'une série, note d'un exercice, objectifs sans limite. 13 : poids par série, échauffement, saut de poids, par jambe ou par bras. 14 : « Mon sport ». 15 : la nouvelle boutique. 16 : 18 sports de plus. 17 : supersets, un ou deux haltères. 18 : avant-bras, et la partie d'un muscle pour un exercice créé. 19 : 27 exercices de plus. 20 à 22 : muscles, dates du programme, drop set. 23 : un sport prévu une fois, ou enlevé une seule semaine. 24 : un exercice de l'app avec un autre nom. 25 : un exercice qui revient dans la même séance. 26 : répétitions par série. 27 : favoris et exercices écartés. */
export const FORMAT = 27
/** Les sauvegardes qu'on sait lire, et jusqu'à quel format : celles d'ici, et celles de fit-app (version 1), qui a sa propre suite de numéros. Depuis sa version 0.18, ses supersets et « 2 × » sont dans son format 10. */
const CONNUES: Record<string, number> = { [MARQUE]: FORMAT, 'fit-app': 10 }
export type Sauvegarde = { app: typeof MARQUE; format: number; creeLe: string } & Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo'>

export const creerSauvegarde = (d: Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo'>, maintenant = new Date()): Sauvegarde => ({
  app: MARQUE, format: FORMAT, creeLe: maintenant.toISOString(), profil: d.profil, programme: d.programme, autres: d.autres, pesees: d.pesees, perso: d.perso, historique: d.historique, boutique: d.boutique, buts: d.buts, genes: d.genes, sport: d.sport,
})

export function nomFichier(d: Date): string {
  const n = (x: number) => String(x).padStart(2, '0')
  return `${MARQUE}-sauvegarde-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.json`
}

// La limite vaut aussi après décompression. Les anciennes sauvegardes JSON
// indentées restent lisibles, les nouvelles sont compactes.
export const MAX_OCTETS = 64_000_000
const COMPRESSER_DES = 20_000_000
const TROP_GROS = 'La sauvegarde dépasse 64 Mo avant ou après décompression. Aucun changement.'

export async function fichierJson(s: Sauvegarde): Promise<File> {
  if (!s.profil) throw new Error('Le profil manque pour créer une sauvegarde restaurable.')
  const nom = nomFichier(new Date(s.creeLe))
  const f = new File([JSON.stringify(s)], nom, { type: 'application/json' })
  if (f.size > MAX_OCTETS) throw new Error(TROP_GROS)
  if (f.size >= COMPRESSER_DES && typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined') {
    const gz = await new Response(f.stream().pipeThrough(new CompressionStream('gzip'))).blob()
    if (gz.size < f.size) return new File([gz], nom + '.gz', { type: 'application/gzip' })
  }
  return f
}

/** Lire par blocs bornés, même si une petite archive se déplie en un énorme fichier. */
export async function lireFichier(f: Blob): Promise<ReturnType<typeof lireSauvegarde>> {
  if (f.size > MAX_OCTETS) return { erreur: TROP_GROS }
  try {
    const debut = new Uint8Array(await f.slice(0, 2).arrayBuffer())
    const gz = debut[0] === 0x1f && debut[1] === 0x8b
    if (gz && typeof DecompressionStream === 'undefined') return { erreur: 'Décompresse le fichier .gz puis choisis le JSON.' }
    const flux = (gz ? f.stream().pipeThrough(new DecompressionStream('gzip')) : f.stream()).getReader()
    const decodeur = new TextDecoder('utf-8', { fatal: true })
    let n = 0, texte = ''
    for (;;) {
      const { done, value } = await flux.read()
      if (done) break
      n += value.byteLength
      if (n > MAX_OCTETS) { await flux.cancel(); return { erreur: TROP_GROS } }
      texte += decodeur.decode(value, { stream: true })
    }
    return lireSauvegarde(texte + decodeur.decode())
  } catch { return { erreur: 'Lecture impossible. Vérifie le fichier et réessaie. Tes données sont intactes.' } }
}

/** Relit un fichier de sauvegarde, même ancien. Rien n'est modifié ici : l'app montre d'abord le contenu. */
export function lireSauvegarde(texte: string): { sauvegarde: Sauvegarde } | { erreur: string } {
  let x: Record<string, unknown>
  try {
    x = JSON.parse(texte)
  } catch {
    return { erreur: 'Ce fichier n’est pas une sauvegarde de Fit App.' }
  }
  if (!x || typeof x !== 'object' || typeof x.app !== 'string' || !Object.hasOwn(CONNUES, x.app) || typeof x.format !== 'number' || !Number.isInteger(x.format) || x.format < 1) {
    return { erreur: 'Ce fichier n’est pas une sauvegarde de Fit App.' }
  }
  if (x.format > CONNUES[x.app]) return { erreur: 'Cette sauvegarde vient d’une version plus récente. Mets d’abord l’app à jour.' }
  if (Array.isArray(x.historique) && new Set(x.historique.map((f) => f?.id)).size !== x.historique.length) {
    return { erreur: 'Deux séances du fichier ont le même identifiant. Rien n’a été importé.' }
  }
  const d = lireDonnees(x)
  if (!d?.profil || typeof x.creeLe !== 'string' || Number.isNaN(Date.parse(x.creeLe))) {
    return { erreur: 'Cette sauvegarde est abîmée. Tes données actuelles n’ont pas changé.' }
  }
  return { sauvegarde: { app: MARQUE, format: FORMAT, creeLe: x.creeLe, ...d } }
}
