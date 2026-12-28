/** La coche verte « c'est gardé » : qui la demande (App, la séance) et qui la montre (Fait, dans Cadre.tsx) ne se connaissent pas. */
/** Trois secondes, puis le temps de s'estomper (voir « coche » dans style.css). */
export const DUREE_COCHE = 3500

let nombre = 0
const abonnes = new Set<() => void>()
export const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const combien = () => nombre
/** Une info vient d'être modifiée ou ajoutée, et le téléphone l'a vraiment gardée. */
export function signaler() {
  nombre++
  abonnes.forEach((f) => f())
}
