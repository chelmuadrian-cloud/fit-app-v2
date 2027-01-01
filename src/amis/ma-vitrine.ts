/** Prépare ce que mes amis voient, depuis mes données. Le serveur relit tout, champ par champ (vitrine.ts). */
import { gagnesDe, lookDe, ouEst, type Lieu, type Look, type Ou } from '../atelier'
import type { Donnees } from '../donnees/base'
import { etoiles, permise, totalGagne } from '../donnees/boutique'
import { parDate } from '../donnees/progres'
import { texteDistance, type SeanceFaite } from '../donnees/seance'
import { lireBut } from '../donnees/profil'
import { nomComplet, SPORTS, texteMinutes, type Genre, type QuelSport } from '../donnees/sport'
import { comptees, trophees, type Trophee } from '../donnees/trophees'
import { CHOIX, lireVitrine, SEANCES_VUES, type Choix, type SeanceVue, type Vitrine } from './vitrine'

const n = (x: number) => String(x).padStart(2, '0')
/** Le jour, à l'heure du téléphone. */
export const jourDe = (t: number): string => { const d = new Date(t); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}` }
const moment = (t: number): SeanceVue['moment'] => { const h = new Date(t).getHours(); return h < 12 ? 'matin' : h < 17 ? 'midi' : 'soir' }
/** Un numéro de séance qui ne dit rien de la séance, et qui ne change pas quand on la corrige. */
export const cleDe = (id: string): string => { let a = 2166136261, b = 5381; for (let i = 0; i < id.length; i++) { a = Math.imul(a ^ id.charCodeAt(i), 16777619); b = (Math.imul(b, 33) ^ id.charCodeAt(i)) >>> 0 } return `${(a >>> 0).toString(36)}${b.toString(36)}` }

function voir(f: SeanceFaite, c: Choix): SeanceVue[] {
  const quand = c.jours ? { jour: jourDe(f.debut) } : {}
  // un autre sport garde son nom pour soi
  if (f.sport) return c.sports ? [{ cle: cleDe(f.id), ...quand, quoi: f.sport.quoi, genre: f.sport.genre, minutes: f.sport.minutes, ...(f.sport.metres && { metres: f.sport.metres }) }] : []
  // un exercice qui revient dans la séance ne compte qu'une fois, avec toutes ses séries. Ceux de la personne restent « perso », chacun le sien
  if (!c.exercices) return [{ cle: cleDe(f.id), ...quand, quoi: 'salle', ...(c.jours && { moment: moment(f.fin) }) }]
  const vus = new Map<string, number>()
  for (const e of f.exercices) if (e.series.length) vus.set(e.exercice, (vus.get(e.exercice) ?? 0) + e.series.length)
  const exos = [...vus].map(([id, k]): [string, number] => [id.startsWith('perso') ? 'perso' : id, k])
  return [{ cle: cleDe(f.id), ...quand, ...(c.jours && { moment: moment(f.fin) }), quoi: 'salle', exos }]
}
/** choix : ce que la personne accepte de montrer. */
export function maVitrine(d: Donnees, choix: Choix = CHOIX): Vitrine | null {
  if (!d.profil) return null
  const t = permise(d.boutique, gagnesDe(d)), h = parDate(d.historique), ou = ouEst(d), total = totalGagne(d.historique)
  // sans montrer ses exercices ou ses sports, on se tient debout dans la salle
  const cache = ou.lieu === 'salle' ? !choix.exercices : !choix.sports
  const seances: SeanceVue[] = []
  for (const f of h) {
    seances.push(...voir(f, choix))
    if (seances.length === SEANCES_VUES) break
  }
  return lireVitrine({
    v: 1, look: lookDe(t, d.profil.personnage), pose: t.pose, materiel: t.materiel, bulle: t.bulle,
    carte: choix.carte ? (cache ? { lieu: 'salle', geste: 'droit' } : { lieu: ou.lieu, geste: ou.geste }) : null,
    dernier: choix.jours && h[0] ? jourDe(h[0].debut) : null,
    seances,
    etoiles: etoiles(total), total: comptees(d.historique).length,
    trophees: choix.jours ? trophees(d.historique, d.buts).filter((x) => x.le).map((x) => [x.id, jourDe(x.le!)]) : [],
  })
}

/* ---- Lire celle d'un ami ---- */
const jours = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / 86_400_000)
/** Depuis combien de jours sans séance. null : on ne sait pas. */
export const reposDe = (v: Vitrine, t = Date.now()): number | null => (v.dernier ? Math.max(0, jours(v.dernier, jourDe(t))) : null)
/** Après une semaine sans séance : le canapé. */
export const REPOS = 7
export function quandVu(s: Pick<SeanceVue, 'jour' | 'moment'>, t = Date.now()): string {
  if (!s.jour) return ''
  const k = jours(s.jour, jourDe(t)), fin = s.moment === 'matin' ? ' matin' : s.moment === 'midi' ? ' après-midi' : s.moment === 'soir' ? ' soir' : ''
  if (k <= 0) return fin ? (s.moment === 'midi' ? 'Cet après-midi' : `Ce${fin}`) : 'Aujourd’hui'
  if (k === 1) return `Hier${fin}`
  const d = new Date(`${s.jour}T12:00`)
  if (k < 7) { const j = d.toLocaleDateString('fr-CH', { weekday: 'long' }); return j[0].toUpperCase() + j.slice(1) }
  return d.toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })
}
/** « Basket, match, 1 h 30 » ou « Salle, 5 exercices, 18 séries ». nom : le nom d'un exercice. */
export function quoiVu(s: SeanceVue): string {
  if (s.quoi !== 'salle') {
    if (!Object.hasOwn(SPORTS, s.quoi)) return 'Sport'
    const quoi = s.quoi as QuelSport, genre = (s.genre && (SPORTS[quoi].genres as readonly Genre[]).includes(s.genre as Genre) ? s.genre : SPORTS[quoi].genres[0]) as Genre
    return [nomComplet({ quoi, genre }), s.minutes && texteMinutes(s.minutes), s.metres && texteDistance(s.metres)].filter(Boolean).join(', ')
  }
  if (!s.exos?.length) return 'Salle'
  const n = s.exos.length, k = s.exos.reduce((a, [, x]) => a + x, 0)
  return `Salle, ${n}\u00a0exercice${n > 1 ? 's' : ''}, ${k}\u00a0série${k > 1 ? 's' : ''}`
}
/** Ses trophées, les derniers gagnés d'abord. Un trophée que cette version ne connaît pas est laissé de côté. */
export function trophesDe(v: Vitrine): Trophee[] {
  const buts = v.trophees.flatMap(([id, j]) => { const m = /^but-(.+?)-(\d+(?:\.\d+)?)$/.exec(id), b = m && lireBut(m[1], Number(m[2])); return b ? [{ ...b, le: Date.parse(`${j}T12:00`) }] : [] })
  const tous = trophees([], buts)
  return v.trophees.flatMap(([id, j]) => { const t = tous.find((x) => x.id === id); return t ? [{ ...t, le: Date.parse(`${j}T12:00`) }] : [] }).reverse().sort((a, b) => b.le - a.le)
}
const LIEUX: Record<string, true> = { salle: true, basket: true, foot: true, unihockey: true, course: true, velo: true, raquettes: true, autre: true }
/** Où dessiner un ami : là où il a fait sa dernière séance, avec la pose qu'il a choisie. Un geste vide : celui du sport. */
export const ouVoir = (v: Vitrine): Ou => ({ lieu: (v.carte && LIEUX[v.carte.lieu] ? v.carte.lieu : 'salle') as Lieu, geste: v.pose || (v.carte ? v.carte.geste : 'droit') })
/** Son apparence. Une valeur que cette version ne connaît pas est rendue par la 3D avec ce qu'elle a de plus proche. */
export const lookVu = (v: Vitrine): Look => v.look as Look
