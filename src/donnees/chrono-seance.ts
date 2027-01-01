import {
  automatique, choisirPoids, estCardio, finPrevue, interrompre, lancerChrono, lancerGuide, reposFini, seriefinie,
  type EnCours, type Preferences, type SeanceFaite,
} from './seance'

/** L'écran décide des sons et vibrations. Ici, les heures et la séance suffisent. */
type Transition = { suite: EnCours; signal?: 'finRepos' | 'finSerie' }

/** précédent vaut null à l'ouverture ou au retour d'arrière-plan. Le temps écoulé
 * ne prouve pas que la personne a réellement fait la série. */
export function avancerChrono(e: EnCours, historique: SeanceFaite[], t: number, precedent: number | null, attendre = false): Transition | null {
  if (e.pause || e.phase === 'bilan') return null
  if (e.phase === 'repos') return t >= e.finRepos ? { suite: reposFini(e, t), signal: 'finRepos' } : null
  if (!automatique(e)) return null
  if (e.chrono === null) return attendre || choisirPoids(e) ? null : { suite: lancerGuide(e, t) }

  // Toujours examiner la reprise AVANT l'échéance. Seule la machine de cardio
  // continue à compter le temps en veille.
  if (!estCardio(e) && (precedent === null || t - precedent > 4000)) {
    return { suite: (precedent ?? t) < e.chrono ? lancerGuide(e, t) : interrompre(e, t) }
  }
  const fin = finPrevue(e)
  return fin !== null && t >= fin ? { suite: seriefinie(e, historique, fin), signal: 'finSerie' } : null
}

/** Le bouton reste disponible dans tous les modes. Le raccourci est facultatif,
 * et ne doit jamais couper une séance de cardio. */
export const raccourciActif = (e: EnCours, p: Preferences) => p.toucherEcran === true && !estCardio(e)

/** Le geste peut arriver juste avant le prochain contrôle du chrono. Il doit
 * respecter la même règle de reprise et la même limite de durée. */
export function validerSerie(e: EnCours, historique: SeanceFaite[], t: number, precedent: number | null, changement: number): EnCours {
  if (e.phase !== 'serie' || e.pause || t - changement < 800) return e
  if (automatique(e)) {
    if (e.chrono === null) return e
    const transition = avancerChrono(e, historique, t, precedent)
    if (transition) return transition.suite
  } else if (e.lignes[e.i].unite === 's' && e.chrono === null) return lancerChrono(e, t)
  if (e.chrono !== null && t < e.chrono) return e
  return seriefinie(e, historique, t)
}
