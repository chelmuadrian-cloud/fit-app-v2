/**
 * Les données découpées en fiches : une par séance, programme, exercice créé, pesée ou réglage.
 * C'est l'unité de la synchronisation. Rien ici ne touche au stockage ni au réseau : tout se teste avec de simples valeurs.
 */
import type { Donnees } from '../donnees/base'
import { lireBoutique, reunir, type Boutique } from '../donnees/boutique'
import { catalogue, lirePerso, type Perso } from '../donnees/exercices'
import { lirePesees, type Pesee } from '../donnees/objectifs'
import { lireProfil, type Cible, type Profil } from '../donnees/profil'
import { dupliquer, lireProgramme, type Programme } from '../donnees/programme'
import { lireSeanceFaite, type SeanceFaite } from '../donnees/seance'
import { lireMonSport, SPORT_VIDE, type MonSport } from '../donnees/sport'
import { lireButs, reunirButs, type ButAtteint } from '../donnees/trophees'

export type Listes = Pick<Donnees, 'profil' | 'programme' | 'autres' | 'pesees' | 'perso' | 'boutique' | 'buts' | 'sport'>
export const LISTES = ['profil', 'programme', 'autres', 'pesees', 'perso', 'boutique', 'buts', 'sport'] as const
export type Fiches = Map<string, unknown>
export type Genre = 'seance' | 'programme' | 'exercice' | 'pesee' | 'reglage' | 'corps'
export const genreDe = (cle: string) => cle.slice(0, cle.indexOf('/')) as Genre
/** L'âge, la taille et le poids : envoyés seulement si la personne l'a voulu. */
export const duCorps = (cle: string) => /^(?:corps|pesee)\//.test(cle)

type Corps = { age?: Profil['age']; taille?: number; cible?: Cible }
export const cleSeance = (id: string) => `seance/${id}`

/** Même contenu, quel que soit l'ordre des champs ; un champ vide compte comme absent. */
export function canon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`
  if (x && typeof x === 'object') return `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${canon(v)}`).join(',')}}`
  return JSON.stringify(x) ?? 'null'
}

/** Tout sauf les séances, qui ont déjà chacune leur fiche dans la base. */
export function enFiches(d: Listes): Fiches {
  const r: Fiches = new Map()
  if (d.profil) {
    const { age, taille, cibles, ...p } = d.profil, cible = cibles.find((c) => c.quoi === 'poids')
    r.set('reglage/profil', { ...p, cibles: cibles.filter((c) => c !== cible) })
    if (age || taille !== undefined || cible) r.set('corps/profil', { ...(age && { age }), ...(taille !== undefined && { taille }), ...(cible && { cible }) })
  }
  const programmes = [...(d.programme ? [d.programme] : []), ...d.autres]
  for (const p of programmes) r.set(`programme/${p.id}`, p)
  if (programmes.length) r.set('reglage/suivi', { id: d.programme?.id ?? null })
  for (const e of d.perso) r.set(`exercice/${e.id}`, e)
  for (const p of d.pesees) r.set(`pesee/${p.le}`, p)
  if (d.boutique.achats.length || d.boutique.haut !== 'haut-noir' || d.boutique.bas !== 'bas-noir') r.set('reglage/boutique', d.boutique)
  if (d.buts.length) r.set('reglage/buts', d.buts)
  if (canon(d.sport) !== canon(SPORT_VIDE)) r.set('reglage/sport', d.sport)
  return r
}

const VIDE_BOUTIQUE: Boutique = { achats: [], haut: 'haut-noir', bas: 'bas-noir' }
/** L'inverse. avant : pour garder l'ordre des programmes déjà là. */
export function assembler(f: Fiches, avant: Listes): Listes {
  const de = <T,>(g: Genre) => [...f].filter(([cle]) => genreDe(cle) === g).map(([, x]) => x as T)
  const p = f.get('reglage/profil') as Profil | undefined, c = f.get('corps/profil') as Corps | undefined
  const rang = new Map([...(avant.programme ? [avant.programme] : []), ...avant.autres].map((x, i) => [x.id, i]))
  const programmes = de<Programme>('programme').sort((a, b) => (rang.get(a.id) ?? 999) - (rang.get(b.id) ?? 999))
  const suivi = (f.get('reglage/suivi') as { id: string | null } | undefined)?.id
  const programme = programmes.find((x) => x.id === suivi) ?? null
  return {
    profil: p ? { ...p, cibles: [...p.cibles, ...(c?.cible ? [c.cible] : [])], ...(c?.age && { age: c.age }), ...(c?.taille !== undefined && { taille: c.taille }) } : null,
    programme, autres: programmes.filter((x) => x !== programme),
    perso: de<Perso>('exercice'),
    pesees: de<Pesee>('pesee').sort((a, b) => a.le - b.le),
    boutique: (f.get('reglage/boutique') as Boutique | undefined) ?? VIDE_BOUTIQUE,
    buts: (f.get('reglage/buts') as ButAtteint[] | undefined) ?? [],
    sport: (f.get('reglage/sport') as MonSport | undefined) ?? SPORT_VIDE,
  }
}

/** Ce qui a changé entre deux états. Un exercice créé ne s'enlève jamais : un programme ou une séance s'en sert peut-être ailleurs. */
export function differences(avant: Fiches, apres: Fiches): { mises: Fiches; enlevees: string[] } {
  const mises: Fiches = new Map()
  for (const [cle, x] of apres) if (!avant.has(cle) || canon(avant.get(cle)) !== canon(x)) mises.set(cle, x)
  return { mises, enlevees: [...avant.keys()].filter((cle) => !apres.has(cle) && genreDe(cle) !== 'exercice') }
}

/** Relit une fiche venue d'ailleurs, comme on relit une sauvegarde. null : illisible, on n'y touche pas. */
export function lireFiche(cle: string, x: unknown, perso: Perso[]): unknown {
  const g = genreDe(cle), id = cle.slice(g.length + 1), o = x as Record<string, unknown> | null
  if (!o || typeof o !== 'object') return null
  if (g === 'seance' || g === 'programme' || g === 'exercice') {
    const r = g === 'seance' ? lireSeanceFaite(x) : g === 'programme' ? lireProgramme(x, catalogue(perso)) : lirePerso(x)
    return r?.id === id ? r : null
  }
  if (g === 'pesee') {
    // l'instant et non le jour : en voyage, deux téléphones ne sont pas toujours le même jour
    const p = lirePesees([x])?.[0]
    return p && String(p.le) === id ? p : null
  }
  if (cle === 'reglage/profil') return lireProfil(x)
  if (cle === 'reglage/suivi') return o.id === null || typeof o.id === 'string' ? { id: o.id } : null
  if (cle === 'reglage/boutique') return lireBoutique(x)
  if (cle === 'reglage/buts') return lireButs(x)
  if (cle === 'reglage/sport') return lireMonSport(x)
  if (cle === 'corps/profil') {
    // relu à travers un profil complet, pour passer par les mêmes contrôles
    const p = lireProfil({ objectif: 'forme', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 45, personnage: 'homme', cibles: o.cible ? [o.cible] : [], age: o.age, taille: o.taille })
    return p && (!p.cibles[0] || p.cibles[0].quoi === 'poids') ? { ...(p.age && { age: p.age }), ...(p.taille !== undefined && { taille: p.taille }), ...(p.cibles[0] && { cible: p.cibles[0] }) } : null
  }
  return null
}

/* ---- Deux versions de la même fiche ---- */
/** contenu : null si la fiche est supprimée. */
export type Cote = { contenu: unknown; le: number }
/** garder : ce qui reste. perdu : ce que l'autre côté contenait, à garder 30 jours. copie : un programme en plus. */
export type Issue = { garder: unknown; perdu: null | 'ici' | 'la-bas'; copie?: Programme }

/** Aucune perte silencieuse : une suppression cède à une modification, et une séance remplacée reste récupérable. */
export function resoudre(cle: string, ici: Cote, laBas: Cote, t: number): Issue {
  const a = ici.contenu, b = laBas.contenu
  if (a === null || b === null || canon(a) === canon(b)) return { garder: b ?? a, perdu: null }
  const recent = ici.le > laBas.le ? a : b
  const g = genreDe(cle)
  if (cle === 'reglage/boutique') {
    const r = reunir(a as Boutique, b as Boutique), { haut, bas } = recent as Boutique
    return { garder: { achats: [...r.achats].sort((x, y) => x.le - y.le || (x.id < y.id ? -1 : 1)), haut, bas }, perdu: null }
  }
  if (cle === 'reglage/buts') return { garder: reunirButs(b as ButAtteint[], a as ButAtteint[]), perdu: null }
  // deux programmes différents : les deux restent, celui d'ici devient une copie
  if (g === 'programme') return { garder: b, perdu: null, copie: dupliquer(a as Programme, `${(a as Programme).nom.slice(0, 24)} (autre version)`, t) }
  return { garder: recent, perdu: g === 'seance' ? (recent === a ? 'la-bas' : 'ici') : null }
}

/** La date d'une fiche d'avant la synchronisation : une séance a la sienne, le reste cède à ce qui est déjà sur le compte. */
export const dateParDefaut = (cle: string, x: unknown): number => {
  const g = genreDe(cle)
  return g === 'seance' ? (x as SeanceFaite).fin : g === 'pesee' ? (x as Pesee).le : 0
}
