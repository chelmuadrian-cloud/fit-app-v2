import { ageActuel, BUTS, lireBut, type But, type Cible, type Profil } from './profil'
import type { Programme } from './programme'
import { avancement, exerciceDuBut } from './progres'
import { texteNombre, type SeanceFaite } from './seance'
import { debutJour } from './semaine'

/** Le poids du corps, noté par la personne. Une seule pesée par jour, de la plus ancienne à la plus récente. */
export type Pesee = { le: number; kg: number }
export const POIDS = { min: 30, max: 300 }

export const noterPesee = (l: Pesee[], kg: number, t: number): Pesee[] =>
  [...l.filter((p) => debutJour(p.le) !== debutJour(t)), { le: t, kg }].sort((a, b) => a.le - b.le)

export function lirePesees(x: unknown): Pesee[] | null {
  if (x == null) return []
  if (!Array.isArray(x)) return null
  const ok = x.every((p) => p && Number.isFinite(p.le) && Number.isFinite(p.kg) && p.kg >= POIDS.min && p.kg <= POIDS.max)
  return ok ? x.map((p) => ({ le: p.le, kg: p.kg })).sort((a, b) => a.le - b.le) : null
}
export const reunirPesees = (a: Pesee[], b: Pesee[]): Pesee[] => b.reduce((l, p) => (l.some((y) => debutJour(y.le) === debutJour(p.le)) ? l : noterPesee(l, p.kg, p.le)), a)

/** La valeur d'aujourd'hui : la dernière pesée, ou le meilleur résultat des séances. 0 si on ne sait pas. */
export const actuel = (quoi: But['quoi'], h: SeanceFaite[], pesees: Pesee[]): number =>
  quoi === 'poids' ? pesees.at(-1)?.kg ?? 0 : avancement({ quoi, valeur: 1 }, h).atteint

/** Part faite entre le départ et la cible. Le poids du corps peut monter ou descendre. */
export function suiviCible(c: Cible, h: SeanceFaite[], pesees: Pesee[]): { actuel: number; part: number; atteint: boolean } {
  const a = actuel(c.quoi, h, pesees)
  const baisse = c.quoi === 'poids' && c.valeur < c.depart
  const atteint = a > 0 && (baisse ? a <= c.valeur : a >= c.valeur)
  const ecart = c.valeur - c.depart
  return { actuel: a, atteint, part: atteint ? 1 : ecart === 0 || a === 0 ? 0 : Math.max(0, Math.min(1, (a - c.depart) / ecart)) }
}

/** Un objectif par exercice : quand tout est pris, il n'y a plus rien à ajouter. */
export const resteAViser = (l: Cible[]) => l.length < Object.keys(BUTS).length

const dit = (n: number, q: But['quoi']) => `${texteNombre(n)}\u00a0${BUTS[q].unite}`

/** Ce qui empêche de garder un objectif. Rend le texte à montrer, ou null si tout va bien. */
export function refusCible(quoi: But['quoi'], valeur: number, a: number, p: Pick<Profil, 'age' | 'taille'> = {}, t = Date.now()): string | null {
  if (!lireBut(quoi, valeur)) return `Écris un nombre entre 1 et ${BUTS[quoi].max}.`
  if (quoi === 'poids') {
    if (a < POIDS.min) return 'Écris d’abord ton poids d’aujourd’hui.'
    // une étape raisonnable à la fois, sans juger ni conseiller
    const bas = Math.ceil(a * 0.9), haut = Math.floor(a * 1.1)
    if (valeur === a) return 'C’est ton poids d’aujourd’hui. Choisis un autre nombre.'
    if (valeur < a) {
      const age = ageActuel(p, t)
      if (age !== null && age < 18) return 'Avant 18 ans, parle d’abord d’une perte de poids à un médecin.'
      // le seuil de l'OMS chez l'adulte : 18,5 kg par mètre carré
      const seuil = p.taille ? Math.ceil(18.5 * (p.taille / 100) ** 2) : 0
      if (valeur < seuil) return `Pour ${p.taille}\u00a0cm, ne vise pas moins de ${seuil}\u00a0kg (repère de l’OMS).`
    }
    if (valeur < bas || valeur > haut) return `Choisis une étape entre ${bas} et ${haut}\u00a0kg. Tu en fixeras une autre ensuite.`
    return null
  }
  return a >= valeur ? `Tu es déjà à ${dit(a, quoi)}. Vise plus haut.` : null
}

/** Des avis pour rester cohérent avec son programme. Rien n'est bloqué. */
export function avisCible(c: But, a: number, p: Programme | null): string[] {
  const id = exerciceDuBut(c.quoi), r: string[] = []
  if (id && p) {
    const fait = p.seances.some((s) => s.exercices.some((l) => l.exercice === id)) || [...p.plan, ...(p.dates ?? [])].some((x) => 'cardio' in x && x.cardio === id)
    if (!fait) r.push(`« ${BUTS[c.quoi].nom} » n’est pas dans ton programme « ${p.nom} ».`)
  }
  if (BUTS[c.quoi].unite === 'kg' && c.quoi !== 'poids' && a > 0 && c.valeur > a * 1.3) {
    const etape = Math.max(a + 2.5, Math.round((a * 1.1) / 2.5) * 2.5)
    r.push(`C’est loin de tes ${dit(a, c.quoi)}. Une étape à ${dit(etape, c.quoi)} se fêterait plus tôt.`)
  }
  return r
}
