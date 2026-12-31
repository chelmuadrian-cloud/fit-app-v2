import { debutJour } from './agenda'
import type { Donnees } from './base'
import { poidsProgramme, poidsSerie } from './charges'
import { profilIA } from './creation-ia'
import { catalogue, MUSCLES, type Exercice } from './exercices'
import { geneDe } from './genes'
import { parDate } from './progres'
import { texteLigne, type Ligne } from './programme'
import { estCardio, laMeme, texteCote, texteNombre, texteSeries, type ExerciceFait } from './seance'

export const REPERE_IA = 4
export const MAX_SEANCES_IA = 12

function objectif(l: Ligne, e: Exercice) {
  const kg = poidsProgramme(l, e.charge)
  const charges = l.ecarts && kg !== null
    ? ', kg par série ' + Array.from({ length: l.series }, (_, k) => poidsSerie(l, k, kg) ?? '?').join(' / ')
    : e.charge && kg === null ? ', charge non fixée' : ''
  return texteLigne(l, e) + charges + (l.saut ? `, palier ${texteNombre(l.saut)} kg` : '')
}

function realise(e: ExerciceFait) {
  const effort = e.series.some((s) => s.difficulte) ? ', difficulté ' + e.series.map((s) => s.difficulte ?? '?').join('/') : ''
  return texteSeries(e.series, e.unite, e.deux) + (e.cote ? ' ' + texteCote(e.cote) : '') + effort
}

/** Lecture seule. Les numéros suivent l'ordre du programme. Les identifiants restent sur le téléphone. */
export function analyseIA(d: Pick<Donnees, 'programme' | 'profil' | 'historique' | 'perso' | 'genes'>, t: number) {
  const cat = catalogue(d.perso), profil = d.profil
  const seances = new Map((d.programme?.seances ?? []).map((s, i) => {
    const lignes = s.exercices.flatMap((l, j) => {
      const e = cat.get(l.exercice)
      if (!e || geneDe(e, d.genes) || e.preference === 'ecarte') return []
      const nom = e.perso ? `Exercice personnalisé (${MUSCLES[e.muscles[0]]})` : e.origine ?? e.nom
      const repere = `S${i + 1}.${j + 1}`
      return [{ repere, l, e, texte: `${repere} ${nom} · ${objectif(l, e)}` }]
    })
    return [s.id, lignes] as const
  }))
  const prevu = [...seances.values()].flat().map((l) => l.texte)
  const faites: string[] = []
  const passages = new Map<string, number>()
  for (const f of parDate(d.historique)) {
    const lignes = seances.get(f.seance)
    if (!lignes?.length || f.course || f.sport || estCardio(f)) continue
    const resultats: string[] = []
    for (const { repere, l, e } of lignes) {
      const x = f.exercices.find((x) => laMeme(x, l.exercice, l.place) && x.series.length && x.unite === e.unite && x.cote === l.cote && x.deux === l.deux)
      if (!x) continue
      resultats.push(`${repere} · ${realise(x)}`)
      passages.set(repere, (passages.get(repere) ?? 0) + 1)
    }
    if (!resultats.length) continue
    const jours = Math.max(0, Math.round((debutJour(t) - debutJour(f.debut)) / 86_400_000))
    const ressenti = f.ressenti ? `, ressenti ${f.ressenti}` : ''
    faites.push([`J-${jours}${ressenti}`, ...resultats].join('\n'))
    if (faites.length === MAX_SEANCES_IA) break
  }
  const nombre = faites.length
  const revus = [...passages.values()].filter((n) => n >= 2).length
  const texte = [
    'Analyse mes entraînements Fit App en français simple. Je déciderai moi-même des éventuels changements dans l’app.',
    profil && profilIA(profil),
    profil && `Rythme souhaité · ${profil.jours} jours par semaine, ${profil.duree} minutes par séance.`,
    'Réponds en 150 mots maximum avec trois rubriques.',
    '1. Bilan — résume mes résultats avec un ou deux exemples chiffrés si possible.',
    '2. Décision — continuer à l’identique, consolider ou ajuster. Explique pourquoi. Conserver mon programme est une réponse valable.',
    '3. Suite — indique quand refaire le point en séances ou semaines et quel signe observer.',
    nombre < REPERE_IA || !revus
      ? 'Recul insuffisant. Ne conclus pas à une progression ou à une stagnation. Ne propose aucun changement chiffré. Indique ce qu’il reste à observer.'
      : 'Si les résultats le justifient, donne au maximum deux ajustements facultatifs. Pour chacun, cite le nom et la position (S1.2 signifie séance 1, exercice 2), une seule valeur actuelle et la valeur proposée. Respecte les paliers. Tu peux aussi proposer de consolider encore deux semaines.',
    'Compare uniquement les séries de travail du même repère observé au moins deux fois dans des conditions comparables. Distingue charge, quantité et difficulté. Tiens compte des interruptions et des baisses de charge. Ne suppose pas que les objectifs actuels étaient ceux des anciennes séances.',
    'Une valeur absente est inconnue. Une ligne absente ne signifie pas un échec. Ne crée pas de nouveau programme. Aucun conseil médical, aucun JSON.',
    'Objectifs actuels, par numéro de séance et position dans la liste. Les quantités sans unité sont des répétitions.',
    ...(prevu.length ? prevu : ['Aucun exercice à analyser dans le programme sélectionné.']),
    `Réalisé · ${nombre} séance${nombre > 1 ? 's' : ''}, par ordre chronologique. J-0 signifie aujourd’hui. Difficulté de 1 (très facile) à 5 (très dur).`,
    ...faites.reverse(),
  ].filter(Boolean).join('\n').replaceAll('\u00a0', ' ')
  return { texte, nombre, revus, exercices: prevu.length }
}
