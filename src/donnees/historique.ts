import { debutJour, plusJours } from './agenda'
import type { SeanceFaite } from './seance'

// Toute modification d'une séance remplace le tableau de l'historique. Les
// index sont uniquement en mémoire et disparaissent avec l'ancienne liste.
const tris = new WeakMap<SeanceFaite[], readonly SeanceFaite[]>()

/** De la plus ancienne à la plus récente. À heure égale, conserver l'ordre reçu. */
export function chronologie(h: SeanceFaite[]): readonly SeanceFaite[] {
  const tri = tris.get(h)
  if (tri) return tri
  const liste = [...h].sort((a, b) => a.debut - b.debut)
  tris.set(h, liste)
  return liste
}

/** Première séance à cette heure ou après, même en cas de doublons d'heure. */
function borne(liste: readonly SeanceFaite[], t: number) {
  let gauche = 0, droite = liste.length
  while (gauche < droite) {
    const milieu = Math.floor((gauche + droite) / 2)
    if (liste[milieu].debut < t) gauche = milieu + 1
    else droite = milieu
  }
  return gauche
}

/** Début inclus, fin exclue. Le calendrier peut modifier sa tranche sans toucher à l'index. */
export function entreDates(h: SeanceFaite[], debut: number, fin: number): SeanceFaite[] {
  const liste = chronologie(h)
  return liste.slice(borne(liste, debut), borne(liste, fin))
}

/** Le jour local peut durer 23 ou 25 heures. Ne pas figer un fuseau dans l'index. */
export const faitesLe = (h: SeanceFaite[], t: number) => entreDates(h, debutJour(t), plusJours(t, 1))
