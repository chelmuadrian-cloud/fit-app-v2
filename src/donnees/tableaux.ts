/**
 * Mes séances en tableaux, pour les lire dans Excel. Le fichier JSON, lui, sert à restaurer.
 * Le fichier peut partir par mail : ni l'âge, ni la taille, ni les pesées, ni les gênes n'y sont.
 */
import type { Cellule, Tableau } from '../excel'
import { MARQUE } from '../identite'
import type { Donnees } from './base'
import { catalogue } from './exercices'
import { objectifsRep } from './repetitions'
import { forceEstimee, parDate, points, suivis } from './progres'
import { DIFFICULTES, dureeSeance, estCardio, nombreSeries, paliers, texteCote, volume, volumeDe, type SeanceFaite } from './seance'
import { JOURS_SEMAINE } from './semaine'
import { GENRES, nomSport, SPORTS } from './sport'

type Source = Pick<Donnees, 'historique' | 'programme' | 'autres' | 'perso'>
/** Un calcul garde deux chiffres au plus : 0,1 + 0,2 ne doit pas se voir. */
const rond = (x: number) => Math.round(x * 100) / 100
const RESSENTI = { facile: 'Facile', juste: 'Juste', dur: 'Dur' }
const sorte = (f: SeanceFaite) => (f.course ? 'Course Hyrox' : estCardio(f) ? 'Cardio' : 'Musculation')

const SERIES: Tableau['colonnes'] = [['Date', 12], ['Séance', 26], ['Exercice', 32], ['Série', 8], ['Palier', 11], ['Poids (kg)', 12], ['Haltères', 10], ['Répétitions', 13], ['Secondes', 11], ['Mètres', 10], ['Compté', 12], ['Volume (kg)', 13], ['Force estimée (kg)', 20], ['Difficulté', 13], ['Note', 40]]
/** Une ligne par série, et une par baisse d'un drop set. L'échauffement n'y est pas : il ne compte nulle part. */
function lignesSeries(h: SeanceFaite[]): Cellule[][] {
  return h.flatMap((f) => f.exercices.flatMap((e) => e.series.flatMap((s, k) => paliers(s).map((p, b): Cellule[] => [
    { jour: f.debut }, f.nom, e.nom, k + 1, b ? `Baisse ${b}` : null, p.poids, e.deux ? 2 : null,
    e.unite === 'rep' ? p.nombre : null, e.unite === 's' ? p.nombre : null, e.unite === 'm' ? p.nombre : s.distance ?? null, e.cote ? texteCote(e.cote) : null,
    rond(volumeDe({ unite: e.unite, cote: e.cote, deux: e.deux, series: [{ poids: p.poids, nombre: p.nombre, le: p.le }] })) || null,
    // les records et la force ne regardent que la série, jamais ses baisses
    !b && e.unite === 'rep' && p.poids ? rond(forceEstimee(p.poids, p.nombre)) : null,
    !b && s.difficulte ? DIFFICULTES[s.difficulte] : null, !b && !k ? e.note ?? null : null,
  ]))))
}

export function tableaux(d: Source, quand = Date.now()): Tableau[] {
  const h = parDate(d.historique), salle = h.filter((f) => !f.sport), cat = catalogue(d.perso)
  const programmes = [...(d.programme ? [d.programme] : []), ...d.autres]
  return [
    {
      nom: 'Séances', colonnes: [['Date', 12], ['Début', 9], ['Séance', 28], ['Sorte', 15], ['Durée (min)', 13], ['Exercices', 11], ['Séries', 9], ['Volume (kg)', 13], ['Ressenti', 11]],
      lignes: salle.map((f) => [{ jour: f.debut }, { heure: f.debut }, f.nom, sorte(f), Math.round(dureeSeance(f) / 60_000), f.exercices.length, nombreSeries(f), rond(volume(f)) || null, f.ressenti && RESSENTI[f.ressenti]]),
    },
    { nom: 'Séries', colonnes: SERIES, lignes: lignesSeries(salle) },
    {
      nom: 'Sport', colonnes: [['Date', 12], ['Sport', 20], ['Genre', 16], ['Durée (min)', 13], ['Distance (km)', 15]],
      lignes: h.flatMap((f) => (f.sport ? [[{ jour: f.debut }, nomSport(f.sport), SPORTS[f.sport.quoi].genres.length > 1 ? GENRES[f.sport.genre] : null, f.sport.minutes, f.sport.metres ? rond(f.sport.metres / 1000) : null]] : [])),
    },
    {
      nom: 'Programmes', colonnes: [['Programme', 24], ['Suivi', 8], ['Séance', 26], ['Jours', 22], ['Exercice', 32], ['Superset', 10], ['Séries', 9], ['Objectif', 24], ['Jusqu’à', 11], ['Unité', 13], ['Repos (s)', 11], ['Poids (kg)', 12], ['Drop set', 14]],
      lignes: programmes.flatMap((p) => p.seances.flatMap((s) => {
        const jours = JOURS_SEMAINE.filter((_, j) => p.plan.some((c) => 'seance' in c && c.seance === s.id && c.jour === j)).join(', '), groupes = [...new Set(s.exercices.flatMap((l) => l.groupe ?? []))]
        return s.exercices.map((l): Cellule[] => {
          const e = cat.get(l.exercice)
          return [p.nom, p === d.programme ? 'Oui' : null, s.nom, jours, e?.nom ?? 'Exercice inconnu', l.groupe ? String.fromCharCode(65 + groupes.indexOf(l.groupe)) : null, l.series, l.repetitions ? objectifsRep(l).join(' / ') : e?.unite === 'rep' ? l.max : l.min, e?.unite === 'rep' || l.min === l.max ? null : l.max, e?.unite === 's' ? 'secondes' : e?.unite === 'm' ? 'mètres' : 'répétitions', l.repos, l.poids?.kg ?? l.kg ?? null, l.drop ? `${l.drop.baisses} baisse${l.drop.baisses > 1 ? 's' : ''}` : null]
        })
      })),
    },
    {
      nom: 'Progrès', colonnes: [['Exercice', 32], ['Séances', 10], ['Première fois', 14], ['Dernière fois', 14], ['Poids le plus lourd (kg)', 24], ['Meilleur volume (kg)', 21], ['Force estimée (kg)', 20], ['Plus de répétitions', 20], ['Plus long (s)', 14], ['Plus loin (m)', 14]],
      lignes: suivis(salle).map((s) => {
        const max = (m: Parameters<typeof points>[1]) => rond(Math.max(0, ...points(s, m).map((x) => x.valeur))) || null
        return [s.nom, s.seances.length, { jour: s.seances[0].le }, { jour: s.seances.at(-1)!.le }, s.unite === 'rep' ? max('poids') : null, s.unite === 'rep' ? max('volume') : null, s.unite === 'rep' ? max('force') : null, s.unite === 'rep' ? max('nombre') : null, s.unite === 's' ? max('nombre') : null, s.unite === 'm' ? max('nombre') : null]
      }),
    },
    {
      nom: 'À lire', colonnes: [['Comment lire ce fichier', 100]],
      lignes: [
        [`Créé par Fit App le ${new Date(quand).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })}. Il sert à lire et à garder.`],
        ['Pour restaurer tes données dans l’app, garde le fichier JSON : Mon profil, « Sauvegarde ».'],
        ['Volume = poids noté × répétitions. Deux haltères ou deux côtés comptent double, les baisses d’un drop set aussi comptent.'],
        ['Force estimée sur une répétition = poids × (1 + répétitions ÷ 30). Moins précis au-delà de 12 répétitions.'],
        ['Avec deux haltères, le poids noté est celui d’un seul.'],
        ['L’échauffement, ton âge, ta taille, tes pesées et tes gênes ne sont pas dans ce fichier.'],
      ],
    },
  ]
}

/** Tout dans un seul tableau, pour un téléphone qui n'envoie pas de fichier Excel : les séries, puis les sports. */
export function enUnTableau(d: Source): Tableau {
  const [, series, sport] = tableaux(d), vide = Array<Cellule>(SERIES.length - 3).fill(null)
  return {
    nom: 'Séances', colonnes: [...SERIES, ['Durée (min)', 13], ['Distance (km)', 15]],
    lignes: [...series.lignes.map((l) => [...l, null, null]), ...sport.lignes.map(([jour, nom, genre, minutes, km]) => [jour, nom, genre, ...vide, minutes, km])],
  }
}

export function nomTableau(d: Date, fin: 'xlsx' | 'csv'): string {
  const n = (x: number) => String(x).padStart(2, '0')
  return `${MARQUE}-seances-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.${fin}`
}
