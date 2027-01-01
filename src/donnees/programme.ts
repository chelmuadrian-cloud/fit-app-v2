import { nouvelId } from './id'
import { ajusterReps, objectifRep, objectifsRep, reglerReps } from './repetitions'
export { nouvelId } from './id'
import { favorisDabord, pourProgramme, possible, technique, SANS_AVIS, VARIANTES, type Catalogue, type Exercice, type Muscle, MUSCLES, type Role } from './exercices'
import { geneDe, type Gene } from './genes'
import { leVrai } from './pret'
import { enDouceur, type Profil } from './profil'
import { aCharge, lireHyrox, prefixePalier, texteKg, type Hyrox } from './ateliers'
import { ENTRE, texteCote, type Cote, type Preferences } from './seance'
import { chargesPossibles, POIDS_MAX, poidsProgramme, poidsSerie } from './charges'
import { lireDates, lireExceptions, lirePlan, proposerJours, recuperation, type Case, type Exception, type UneFois } from './semaine'

/**
 * kg : la charge officielle d'un atelier Hyrox.
 * poids : celui que la personne a choisi, et quand. Ce choix reste prioritaire jusqu’à sa modification.
 * Tout ce qui suit est facultatif, et absent tant que la personne n'y touche pas :
 * repetitions : objectifs distincts par série. Sans cette liste, le maximum historique sert de cible.
 * ecarts : « un poids par série », en kg par rapport à la première. Modifier la base dans la fiche décale toutes les séries.
 * echauffement : nombre de séries légères avant, de 1 à 3. saut : palier disponible pour une proposition de charge.
 * cote : les répétitions se comptent par jambe, par bras ou par côté.
 * deux : le poids est celui d'un haltère, et on en prend deux (2 × 15 kg).
 * groupe : les lignes voisines qui ont le même forment un superset, voir regrouper().
 * place : l'exercice revient dans la même séance (squat au début, puis dans un superset à la fin). Cette place-ci a sa propre mémoire : son poids et sa progression ne touchent pas l'autre. Absent : la mémoire commune, celle de l'exercice partout ailleurs. Gardé dans une copie du programme.
 * entre : en Guidé, les secondes pour passer d'un exercice à l'autre du superset (ENTRE.depart si absent). Commun au groupe, comme les séries et le repos.
 */
export type Ligne = {
  id: string; exercice: string; series: number; min: number; max: number; repos: number; kg?: number; poids?: { kg: number; le: number }
  repetitions?: number[]; ecarts?: number[]; echauffement?: number; saut?: number; cote?: Cote; deux?: true; groupe?: string; drop?: Drop; entre?: number; place?: string
}
/** Drop set : une ou deux baisses de poids, sans repos, après la dernière série ou après chacune. Il se règle exercice par exercice, jamais pour toute la séance. */
export type Drop = { baisses: 1 | 2; chaque?: true }
export const SAUTS = [1, 2, 2.5, 5] as const
export const ECHAUFFEMENTS = 3
/** Le mot juste selon le muscle : on ne le demande pas. */
export const coteDe = (e: Pick<Exercice, 'muscles'>): Cote =>
  (e.muscles[0] === 'abdos' || !e.muscles.length ? 'cote' : ['fessiers', 'cuisses', 'ischios', 'mollets'].includes(e.muscles[0]) ? 'jambe' : 'bras')
/** Ces réglages ont un sens pour un exercice qu'on compte en répétitions, hors atelier Hyrox. charge : ceux qui touchent au poids. */
export const reglable = (l: Pick<Ligne, 'kg'>, e: Pick<Exercice, 'unite' | 'charge'>): { charge: boolean } | null => (e.unite === 'rep' && !l.kg ? { charge: e.charge } : null)
export type Seance = { id: string; nom: string; exercices: Ligne[] }
/** base : les réponses qui ont servi à le créer, pour signaler un profil modifié depuis. plan : ce qui revient chaque semaine. dates : ce qui est prévu une fois. exceptions : une semaine où une case du plan change. hyrox : pour un programme qui prépare une course. */
export type Programme = { id: string; nom: string; base: string; seances: Seance[]; plan: Case[]; dates?: UneFois[]; exceptions?: Exception[]; hyrox?: Hyrox }

export const NOM_PROGRAMME = 'Mon programme'
export const LIMITES = { programmes: 10, series: 10, repos: 600, quantite: { rep: 100, s: 10_800, m: 10_000 }, seances: 14, exercices: 30, superset: 3 } as const

export const signature = (p: Profil) => [p.objectif, p.niveau, p.lieu, p.lieu === 'maison' ? p.materiel.join('+') : '', p.jours, p.duree].join('|')

/** Le lieu choisi à la création, lu dans la signature. null : illisible, on n'affiche rien. */
export function lieuDe(p: Pick<Programme, 'base'>): Profil['lieu'] | null {
  const lieu = p.base.split('|')[2]
  return lieu === 'salle' || lieu === 'maison' ? lieu : null
}

/* ---- Séries, répétitions, repos selon l'objectif ---- */
export type Reglage = { series: number; reps: number; repos: number }
export const REGLAGES: Record<Profil['objectif'], { gros: Reglage; petit: Reglage }> = {
  force: { gros: { series: 4, reps: 6, repos: 180 }, petit: { series: 3, reps: 10, repos: 120 } },
  muscle: { gros: { series: 3, reps: 12, repos: 120 }, petit: { series: 3, reps: 15, repos: 75 } },
  forme: { gros: { series: 3, reps: 15, repos: 75 }, petit: { series: 2, reps: 15, repos: 45 } },
  hyrox: { gros: { series: 3, reps: 12, repos: 90 }, petit: { series: 3, reps: 15, repos: 45 } },
}

export function nouvelleLigne(e: Exercice, p: Pick<Profil, 'objectif' | 'niveau' | 'age'>, t = Date.now()): Ligne {
  const r = REGLAGES[p.objectif][e.gros ? 'gros' : 'petit']
  const effort = e.role === 'cardio' || e.role === 'atelier'
  const max = e.fixe?.[1] ?? (enDouceur(p, t) || !e.charge ? 15 : r.reps)
  const min = e.unite === 'rep' ? max : e.fixe?.[0] ?? max
  return {
    id: nouvelId(), exercice: e.id, min, max,
    series: Math.max(1, (effort ? 3 : r.series) - (p.niveau === 'debutant' ? 1 : 0)),
    repos: effort ? 90 : r.repos,
  }
}

/* ---- Durée estimée ---- */
export const ECHAUFFEMENT = 8 * 60
const INSTALLATION = 120
export function duree(s: Seance, cat: Catalogue, mode: Preferences['mode'] = 'libre', tempo = 3.5): number {
  return s.exercices.reduce((t, l, i) => {
    const e = cat.get(l.exercice)
    // dans un superset, on ne se repose qu'après le dernier
    const repos = enchaine(s.exercices, i) ? 0 : l.repos
    // Comme preparation(), compter le délai à l'entrée de chaque exercice suivant du tour.
    const transitions = mode === 'guide' && i > 0 && enchaine(s.exercices, i - 1) && e?.unite !== 'm'
      ? l.series * (l.entre ?? ENTRE.depart) : 0
    let travail = 0
    for (let k = 0; k < l.series; k++) {
      const q = e?.unite === 'rep' ? objectifRep(l, k) : (l.min + l.max) / 2
      const effort = e?.unite === 's' ? q : e?.unite === 'm' ? q * (e.id === 'course' ? 0.33 : e.fixe && e.fixe[0] >= 100 ? 0.27 : 1.2) : q * (mode === 'guide' ? tempo : 3.5)
      const secondes = effort * (l.cote ? 2 : 1)
      travail += secondes
      if (l.drop && (l.drop.chaque || k === l.series - 1)) travail += l.drop.baisses * (secondes + 10)
    }
    return t + transitions + travail + (l.series - 1) * repos + (l.echauffement ?? 0) * 80 + INSTALLATION
  }, s.exercices.length ? ECHAUFFEMENT : 0)
}
export const minutes = (s: Seance, cat: Catalogue, mode: Preferences['mode'] = 'libre', tempo?: number) => Math.max(5, Math.round(duree(s, cat, mode, tempo) / 60 / 5) * 5)

/* ---- Programme proposé ---- */
const MODELES: Record<string, { nom: string; roles: Role[] }> = {
  corpsA: { nom: 'Corps entier A', roles: ['genoux', 'pousse', 'tire', 'hanches', 'abdos', 'epaules', 'biceps', 'triceps', 'mollets'] },
  corpsB: { nom: 'Corps entier B', roles: ['hanches', 'pousse-haut', 'tire-haut', 'fente', 'mollets', 'abdos', 'triceps', 'biceps', 'pousse'] },
  corpsC: { nom: 'Corps entier C', roles: ['fente', 'tire', 'pousse', 'hanches', 'triceps', 'biceps', 'abdos', 'mollets', 'epaules'] },
  pousser: { nom: 'Pousser', roles: ['pousse', 'pousse-haut', 'triceps', 'epaules', 'pousse', 'abdos', 'triceps', 'pousse', 'abdos'] },
  tirer: { nom: 'Tirer', roles: ['tire-haut', 'tire', 'biceps', 'tire', 'abdos', 'hanches', 'biceps', 'tire', 'abdos'] },
  jambes: { nom: 'Jambes', roles: ['genoux', 'hanches', 'mollets', 'fente', 'hanches', 'abdos', 'genoux', 'fente', 'hanches'] },
  haut: { nom: 'Haut du corps', roles: ['pousse', 'tire', 'pousse-haut', 'tire-haut', 'biceps', 'triceps', 'epaules', 'abdos', 'pousse'] },
  bas: { nom: 'Bas du corps', roles: ['genoux', 'hanches', 'mollets', 'fente', 'abdos', 'hanches', 'genoux', 'fente', 'abdos'] },
  hyrox: { nom: 'Course et ateliers', roles: ['cardio', 'atelier', 'atelier', 'atelier', 'atelier', 'fente', 'atelier', 'atelier', 'pousse'] },
}
const NOMBRE_HYROX: Record<Profil['duree'], number> = { 30: 3, 45: 5, 60: 6, 75: 8 }

export function modeles(p: Profil): string[] {
  const ppl = ['pousser', 'tirer', 'jambes']
  if (p.objectif === 'hyrox') {
    return {
      2: ['corpsA', 'hyrox'], 3: ['corpsA', 'hyrox', 'corpsB'], 4: ['corpsA', 'hyrox', 'corpsB', 'hyrox'],
      5: ['haut', 'hyrox', 'bas', 'hyrox', 'corpsA'], 6: ['haut', 'hyrox', 'bas', 'hyrox', 'corpsA', 'hyrox'],
    }[p.jours]
  }
  return {
    2: ['corpsA', 'corpsB'], 3: p.niveau === 'debutant' ? ['corpsA', 'corpsB', 'corpsC'] : ppl,
    4: ['haut', 'bas', 'haut', 'bas'], 5: [...ppl, 'haut', 'bas'], 6: [...ppl, ...ppl],
  }[p.jours]
}

type Rythme = Pick<Preferences, 'mode' | 'tempo'>

/** Répartir l’écart sur les exercices de la nouvelle séance, une série par mouvement et par passage. */
function ajusterSeries(s: Seance, cat: Catalogue, genes: Gene[], ecart: () => number, limite: number = LIMITES.series) {
  let reste = ecart()
  if (!reste) return
  const pas = Math.sign(reste)
  // Compléter en commençant par les mouvements principaux, raccourcir en partant de la fin.
  const lignes = pas > 0 ? s.exercices.filter((l) => !geneDe(cat.get(l.exercice)!, genes)) : [...s.exercices].reverse()
  for (let tour = 0; tour < LIMITES.series; tour++) {
    const avant = reste
    for (const l of lignes) {
      if (l.series + pas < 1 || l.series + pas > limite) continue
      l.series += pas
      const apres = ecart()
      if (Math.abs(apres) >= Math.abs(reste)) l.series -= pas
      else reste = apres
      if (Math.sign(reste) !== pas) return
    }
    if (reste === avant) break
  }
}

/** Une séance d'un modèle, avec le matériel qu'on a. vus : ce qui est déjà dans la semaine, pour varier. */
export function composer(modele: string, p: Profil, cat: Catalogue, vus: Map<string, number> = new Map(), genes: Gene[] = [], rythme?: Rythme): Seance {
  // les exercices de cardio d'avant la version 0.12 (vélo, corde) restent possibles en salle, dans une séance Hyrox
  const dispo = [...cat.values()].filter((e) => pourProgramme(e, p) && !(e.cardio && (e.fixe?.[0] ?? 0) >= 300) && !geneDe(e, genes)?.evite)
  const { nom, roles } = MODELES[modele]
  const s: Seance = { id: nouvelId(), nom, exercices: [] }
  const hyrox = p.objectif === 'hyrox'
  const ecart = () => p.duree * 60 - duree(s, cat, rythme?.mode, rythme?.tempo)
  let reste = ecart()
  for (const role of roles) {
    if (hyrox && s.exercices.length >= NOMBRE_HYROX[p.duree]) break
    const pris = new Set(s.exercices.map((l) => l.exercice))
    const tous = dispo.filter((e) => e.role === role && !pris.has(e.id))
    // Si le rôle revient, essayer aussi une variante de secours une fois les autres épuisées.
    const principaux = tous.filter((e) => !e.secours)
    const choix = principaux.length ? principaux : tous
    // D'abord les mouvements qui ménagent la zone, puis la variété et les préférences.
    const doux = choix.filter((x) => !geneDe(x, genes))
    const e = (doux.length ? doux : choix).sort((a, b) => (vus.get(a.id) ?? 0) - (vus.get(b.id) ?? 0) || favorisDabord(a, b))[0]
    if (!e) continue
    s.exercices.push(nouvelleLigne(e, p))
    if (hyrox) continue
    const apres = ecart()
    // Garder si possible les trois premiers mouvements du modèle, puis le nombre le plus proche de la cible.
    if (s.exercices.length > 3 && Math.abs(apres) > Math.abs(reste)) {
      s.exercices.pop()
      break
    }
    reste = apres
    if (s.exercices.length >= 3 && reste <= 0) break
  }
  if (hyrox) {
    while (s.exercices.length > 2 && duree(s, cat) > p.duree * 60 * 1.1) s.exercices.pop()
  } else {
    const depart = s.exercices.map((l) => ({ ...l }))
    ajusterSeries(s, cat, genes, ecart)
    // Sans matériel, le modèle peut manquer de variantes. Un second mouvement
    // abdominal en complément du gainage permet de répartir les longues séances.
    if (p.lieu === 'maison' && s.exercices.some((l) => l.series === LIMITES.series)) {
      const complement = cat.get('crunch')
      if (complement && possible(complement, p) && !geneDe(complement, genes) &&
          depart.some((l) => l.exercice === 'gainage') && !depart.some((l) => l.exercice === complement.id)) {
        const avant = s.exercices, distance = Math.abs(ecart())
        s.exercices = [...depart, nouvelleLigne(complement, p)]
        ajusterSeries(s, cat, genes, ecart, LIMITES.series - 1)
        if (minutes(s, cat, rythme?.mode, rythme?.tempo) !== p.duree && Math.abs(ecart()) >= distance) s.exercices = avant
      }
    }
  }
  for (const l of s.exercices) vus.set(l.exercice, (vus.get(l.exercice) ?? 0) + 1)
  return s
}

/** Sur une semaine courte, réserver une place aux groupes oubliés si la durée le permet. */
function completerSemaine(prog: Programme, p: Profil, cat: Catalogue, genes: Gene[], rythme?: Rythme) {
  for (const m of musclesOublies(prog, cat, p)) {
    if (m !== 'abdos' && m !== 'mollets') continue
    const e = [...cat.values()].filter((x) => x.role === m && pourProgramme(x, p) && !geneDe(x, genes)).sort(favorisDabord)[0]
    if (!e) continue
    for (const s of [...prog.seances].reverse()) {
      const essai = { ...s, exercices: [...s.exercices.map((l) => ({ ...l })), { ...nouvelleLigne(e, p), series: 1 }] }
      const ecart = () => p.duree * 60 - duree(essai, cat, rythme?.mode, rythme?.tempo)
      ajusterSeries(essai, cat, genes, ecart)
      if (minutes(essai, cat, rythme?.mode, rythme?.tempo) !== p.duree) continue
      s.exercices = essai.exercices
      break
    }
  }
}

/** À la création seulement, tester deux séances à la fois sans déplacer un jour ni le cardio. */
function ordonnerSemaine(prog: Programme, cat: Catalogue, t: number): Programme {
  let meilleur = prog, score = recuperation(prog, cat, t).muscles.length
  const { plan, seances } = prog
  for (let i = 0; score && i < seances.length - 1; i++) {
    for (let j = i + 1; score && j < seances.length; j++) {
      const a = seances[i], b = seances[j]
      const essai = { ...prog, plan: plan.map((c) => {
        if (!('seance' in c)) return c
        if (c.seance === a.id) return { ...c, seance: b.id }
        if (c.seance === b.id) return { ...c, seance: a.id }
        return c
      }) }
      const n = recuperation(essai, cat, t).muscles.length
      if (n >= score) continue
      score = n
      meilleur = { ...essai, seances: seances.map((s) => s === a ? b : s === b ? a : s) }
    }
  }
  // Le nombre de muscles signalés diminue strictement à chaque échange.
  return score && meilleur !== prog ? ordonnerSemaine(meilleur, cat, t) : meilleur
}

/** cardio : ce qui est déjà posé sur la semaine et doit rester. */
export function creerProgramme(p: Profil, cat: Catalogue, t = Date.now(), cardio: Case[] = [], genes: Gene[] = [], rythme?: Rythme): Programme {
  const vus = new Map<string, number>()
  const liste = modeles(p)
  const seances = liste.map((m, i): Seance => {
    const s = composer(m, p, cat, vus, genes, rythme)
    return liste.filter((x) => x === m).length > 1 ? { ...s, nom: `${s.nom} ${liste.slice(0, i + 1).filter((x) => x === m).length}` } : s
  })
  const prog = proposerJours({ id: nouvelId(), nom: NOM_PROGRAMME, base: signature(p), seances, plan: cardio.filter((c) => 'cardio' in c) }, t)
  if (p.objectif === 'hyrox' || seances.some((s) => !s.exercices.length)) return prog
  if (p.jours <= 3) completerSemaine(prog, p, cat, genes, rythme)
  return p.jours >= 4 ? ordonnerSemaine(prog, cat, t) : prog
}

/** Muscles jamais travaillés dans la semaine, parmi ceux qu'on peut travailler avec le matériel. */
export function musclesOublies(prog: Programme, cat: Catalogue, p: Profil): Muscle[] {
  const faits = new Set<Muscle>()
  for (const s of prog.seances) for (const l of s.exercices) for (const m of [...(cat.get(l.exercice)?.muscles ?? []), ...(cat.get(l.exercice)?.aide ?? [])]) faits.add(m)
  const travaillables = new Set([...cat.values()].filter((e) => possible(e, p)).flatMap((e) => e.muscles))
  return (Object.keys(MUSCLES) as Muscle[]).filter((m) => travaillables.has(m) && !faits.has(m) && !SANS_AVIS.includes(m))
}

/** Remplaçants : même rôle d'abord, puis même muscle principal. */
export function equivalents(e: Exercice, cat: Catalogue, p: Profil): Exercice[] {
  const variantes = VARIANTES[e.id] ?? []
  const rang = (x: Exercice) => variantes.includes(x.id) ? 0 : x.role === e.role ? 1 : 2
  return [...cat.values()].filter((x) => x.id !== e.id && possible(x, p) &&
    (x.role === e.role || x.muscles.includes(e.muscles[0]) || variantes.includes(x.id)))
    .sort((a, b) => Number(technique(a, p)) - Number(technique(b, p)) || rang(a) - rang(b) || favorisDabord(a, b))
}

/* ---- Modifications : chaque fonction rend un nouveau programme ---- */
export const deplacer = <T,>(l: T[], de: number, vers: number): T[] => {
  if (vers < 0 || vers >= l.length) return l
  const r = [...l]
  r.splice(vers, 0, ...r.splice(de, 1))
  return r
}
export const changerSeance = (p: Programme, id: string, f: (s: Seance) => Seance): Programme => ({ ...p, seances: p.seances.map((s) => (s.id === id ? ranger(f(s)) : s)) })
/* ---- Supersets : 2 ou 3 exercices voisins, faits à la suite, puis le repos ---- */
const sansGroupe = ({ groupe: _, entre: __, ...l }: Ligne): Ligne => l
/** Dans un superset : les séries, le repos et le temps pour changer d'exercice sont ceux du premier. */
const commeLui = ({ entre: _, ...x }: Ligne, lui: Ligne): Ligne => ({ ...x, series: lui.series, repos: lui.repos, ...(lui.entre !== undefined && { entre: lui.entre }) })
/** Le suivant se fait sans repos, dans le même superset. */
export const enchaine = (l: Ligne[], i: number) => !!l[i].groupe && l[i + 1]?.groupe === l[i].groupe
/**
 * Remet les supersets d'aplomb après n'importe quel changement : seulement des voisins, 2 ou 3 exercices,
 * autant de séries et le même repos pour tous (ceux du premier). Un exercice resté seul redevient normal.
 */
export function regrouper(l: Ligne[]): Ligne[] {
  const r: Ligne[] = [], vus = new Set<string>()
  for (let i = 0; i < l.length;) {
    const g = l[i].groupe
    let n = 1
    while (g && n < LIMITES.superset && l[i + n]?.groupe === g) n++
    if (!g || n < 2 || vus.has(g)) r.push(...l.slice(i, i + n).map(sansGroupe))
    else r.push(...l.slice(i, i + n).map((x) => commeLui(x, l[i])))
    if (g) vus.add(g)
    i += n
  }
  return r
}
const ranger = (s: Seance): Seance => {
  const lignes = s.exercices.some((l) => l.groupe) ? regrouper(s.exercices) : s.exercices
  return { ...s, exercices: lignes.map(ajusterReps) }
}
/** Enchaîne ces exercices avec celui d'où l'on part : ils viennent à côté du premier et prennent ses séries et son repos. Seul, il quitte son superset. */
export const enchainer = (p: Programme, seance: string, depart: string, ids: string[]): Programme =>
  changerSeance(p, seance, (s) => {
    const base = s.exercices.find((l) => l.id === depart)
    if (!base) return s
    const l = s.exercices.map((x) => (base.groupe && x.groupe === base.groupe ? sansGroupe(x) : x))
    const pris = l.filter((x) => x.id === depart || ids.includes(x.id)).slice(0, LIMITES.superset)
    if (pris.length < 2) return { ...s, exercices: l }
    const groupe = nouvelId(), premier = l.indexOf(pris[0])
    const unis = pris.map((x) => ({ ...commeLui(x, base), groupe }))
    const reste = (de: Ligne[]) => de.filter((x) => !pris.includes(x))
    return { ...s, exercices: [...reste(l.slice(0, premier)), ...unis, ...reste(l.slice(premier))] }
  })
/** Un superset ajouté d'un coup : deux tours pour finir vite. À changer comme on veut. */
export const SUPERSET = { series: 2, repos: 60 }
/** Ajoute des exercices à la fin, à la suite ou en superset (2 ou 3). */
export const ajouterLignes = (p: Programme, seance: string, l: Ligne[], ensemble = false): Programme => {
  const groupe = ensemble && l.length > 1 && l.length <= LIMITES.superset ? nouvelId() : undefined
  return changerSeance(p, seance, (s) => ({ ...s, exercices: [...s.exercices, ...l.map((x) => (groupe ? { ...x, ...SUPERSET, groupe } : x))] }))
}
/** Enchaîne d'autres exercices après celui d'où l'on part, à sa place : ceux de la séance y sont déplacés (leur identifiant), les nouveaux ajoutés. Ils prennent ses séries et son repos. */
export const joindre = (p: Programme, seance: string, depart: string, venus: (string | Ligne)[]): Programme =>
  changerSeance(p, seance, (s) => {
    const base = s.exercices.find((l) => l.id === depart)
    if (!base || !venus.length) return s
    const la = base.groupe ? s.exercices.filter((l) => l.groupe === base.groupe) : [base], groupe = base.groupe ?? nouvelId()
    const unis = [...la, ...venus.flatMap((v) => (typeof v !== 'string' ? [v] : s.exercices.filter((l) => l.id === v && !la.includes(l))))].slice(0, LIMITES.superset)
    return { ...s, exercices: s.exercices.flatMap((l) => (l === la[0] ? unis.map((x) => ({ ...commeLui(x, base), groupe })) : unis.includes(l) ? [] : [l])) }
  })
/** Monte (−1) ou descend (+1) un exercice. Un superset ne se casse pas : au bord, il bouge en entier, et on passe d'un coup par-dessus celui d'à côté. */
export function bouger(l: Ligne[], i: number, sens: 1 | -1): Ligne[] {
  const bloc = (k: number): [number, number] => {
    let a = k, b = k
    while (a > 0 && enchaine(l, a - 1)) a--
    while (enchaine(l, b)) b++
    return [a, b]
  }
  const k = i + sens
  if (k < 0 || k >= l.length) return l
  if (l[i].groupe && l[i].groupe === l[k].groupe) return deplacer(l, i, k)
  const [a, b] = bloc(i), [c, d] = bloc(k)
  return sens > 0 ? [...l.slice(0, a), ...l.slice(c, d + 1), ...l.slice(a, b + 1), ...l.slice(d + 1)] : [...l.slice(0, c), ...l.slice(a, b + 1), ...l.slice(c, d + 1), ...l.slice(b + 1)]
}
/** Les cibles restent valables pour un mouvement de même format, jamais la charge de l’ancien. */
export function reglagesRemplacement(l: Ligne, ancien: Exercice, suivant: Exercice, defaut: Ligne, dejaFaites?: number): Ligne {
  const compatible = ancien.unite === suivant.unite && ancien.gros === suivant.gros && !ancien.fixe && !suivant.fixe && ancien.charge === suivant.charge
  const base = dejaFaites === undefined ? { ...defaut, id: l.id } : defaut
  if (!compatible) return base
  // En séance, seules les cibles restant à faire passent au nouvel exercice.
  const faites = dejaFaites ?? 0, series = Math.max(1, l.series - faites)
  const cibles = l.repetitions ? reglerReps(Array.from({ length: series }, (_, i) => objectifRep(l, i + faites))) : { min: l.min, max: l.max }
  return { ...base, series, ...cibles, repos: l.repos, ...(dejaFaites === undefined && l.echauffement && { echauffement: l.echauffement }) }
}

/** Un autre exercice à la même place : la charge officielle, le poids choisi et les réglages propres à l'ancien ne restent pas. Dans un superset, il garde les séries et le repos du groupe. */
export const remplacerLigne = (p: Programme, seance: string, ligne: string, x: Partial<Ligne>): Programme =>
  changerSeance(p, seance, (s) => ({ ...s, exercices: s.exercices.map((l) => {
    if (l.id !== ligne) return l
    const { kg: _k, poids: _p, repetitions: _r, ecarts: _e, echauffement: _c, saut: _s, cote: _t, deux: _d, drop: _b, place: _m, ...reste } = l
    return { ...reste, ...x, ...(l.groupe && { series: l.series, repos: l.repos }) }
  }) }))
export const changerLigne = (p: Programme, seance: string, ligne: string, x: Partial<Ligne>): Programme =>
  changerSeance(p, seance, (s) => {
    const g = s.exercices.find((l) => l.id === ligne)?.groupe
    // les séries, le repos et le temps pour changer d'exercice sont communs au superset
    const commun = { ...(x.series !== undefined && { series: x.series }), ...(x.repos !== undefined && { repos: x.repos }), ...(x.entre !== undefined && { entre: x.entre }) }
    return { ...s, exercices: s.exercices.map((l) => (l.id === ligne ? { ...l, ...x } : g && l.groupe === g ? { ...l, ...commun } : l)) }
  })
export const programmeVide = (nom: string, p: Profil): Programme => ({ id: nouvelId(), nom, base: signature(p), seances: [], plan: [] })
/** Une copie indépendante : tout reçoit un nouvel identifiant, pour ne pas mélanger ce qui est fait dans l'un et dans l'autre. */
export function dupliquer(p: Programme, nom: string, t: number): Programme {
  const copierId = (id: string, exercice?: string) => {
    const prefixe = prefixePalier(exercice)
    return (p.hyrox && id.startsWith(prefixe) ? prefixe : '') + nouvelId()
  }
  const ids = new Map(p.seances.map((s) => [s.id, copierId(s.id)])), cases = new Map(p.plan.map((c) => [c.id, nouvelId()]))
  return {
    ...p, id: nouvelId(), nom: nom.slice(0, 40),
    seances: p.seances.map((s) => ({ ...s, id: ids.get(s.id)!, exercices: s.exercices.map((l) => ({ ...l, id: copierId(l.id, l.exercice) })) })),
    plan: p.plan.map((c) => ({ ...c, id: cases.get(c.id)!, le: Math.max(c.le, t), ...('seance' in c && { seance: ids.get(c.seance)! }) })),
    ...(p.dates && { dates: p.dates.map((d) => ({ ...d, id: nouvelId(), le: t, ...('seance' in d && { seance: ids.get(d.seance)! }) })) }),
    ...(p.exceptions && { exceptions: p.exceptions.map((x) => ({ ...x, c: cases.get(x.c)! })) }),
    ...(p.hyrox && { hyrox: { ...p.hyrox, ateliers: ids.get(p.hyrox.ateliers) ?? p.hyrox.ateliers, enchaine: ids.get(p.hyrox.enchaine) ?? p.hyrox.enchaine } }),
  }
}
/** Le programme qu'on se met à suivre : ses jours d'avant aujourd'hui ne sont pas « pas faits ». */
export const debuter = (p: Programme, t: number): Programme => ({ ...p, plan: p.plan.map((c) => ({ ...c, le: Math.max(c.le, t) })), ...(p.dates && { dates: p.dates.map((d) => ({ ...d, le: Math.max(d.le, t) })) }) })
/** Ses jours et ses dates s'en vont avec elle ; les séances déjà faites restent dans l'historique. */
export function enleverSeance(p: Programme, id: string): Programme {
  const { dates, exceptions, ...reste } = p, plan = p.plan.filter((c) => !('seance' in c && c.seance === id))
  const d = dates?.filter((x) => !('seance' in x && x.seance === id)), e = exceptions?.filter((x) => plan.some((c) => c.id === x.c))
  return { ...reste, seances: p.seances.filter((s) => s.id !== id), plan, ...(d?.length && { dates: d }), ...(e?.length && { exceptions: e }) }
}
export const enleverLigne = (p: Programme, seance: string, ligne: string): Programme =>
  changerSeance(p, seance, (s) => ({ ...s, exercices: s.exercices.filter((l) => l.id !== ligne) }))

/** Applique un réglage à tous les gros ou petits exercices. Durées et distances ne changent pas. */
export function toutRegler(p: Programme, cat: Catalogue, r: { gros: Reglage; petit: Reglage }): Programme {
  return {
    ...p,
    seances: p.seances.map((s) => ranger({
      ...s,
      exercices: s.exercices.map((l) => {
        const e = cat.get(l.exercice)
        if (!e || e.role === 'cardio' || e.role === 'atelier') return l
        const { series, reps, repos } = r[e.gros ? 'gros' : 'petit']
        return { ...l, series, repos, ...(e.unite === 'rep' && !e.fixe && reglerReps([reps])) }
      }),
    })),
  }
}

/* ---- Relecture ---- */
const entier = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const id = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9]+$/.test(x)

/** Une option illisible est laissée de côté : elle ne doit pas faire perdre le programme. */
const lireOptions = (l: Ligne): Pick<Ligne, 'ecarts' | 'echauffement' | 'saut' | 'cote' | 'deux' | 'groupe' | 'drop' | 'entre' | 'place'> => ({
  ...(Array.isArray(l.ecarts) && l.ecarts.length > 0 && l.ecarts.length <= LIMITES.series && l.ecarts.every((x) => Number.isFinite(x) && Math.abs(x) <= POIDS_MAX) && { ecarts: [...l.ecarts] }),
  ...(entier(l.echauffement, 1, ECHAUFFEMENTS) && { echauffement: l.echauffement }),
  ...(SAUTS.includes(l.saut as 1) && { saut: l.saut }),
  ...((l.cote === 'jambe' || l.cote === 'bras' || l.cote === 'cote') && { cote: l.cote }),
  ...(l.deux === true && { deux: true as const }),
  ...(id(l.groupe) && { groupe: l.groupe, ...(entier(l.entre, ENTRE.min, ENTRE.max) && { entre: l.entre }) }),
  ...(id(l.place) && { place: l.place }),
  ...((l.drop?.baisses === 1 || l.drop?.baisses === 2) && { drop: { baisses: l.drop.baisses, ...(l.drop.chaque === true && { chaque: true as const }) } }),
})

export function lireProgramme(x: unknown, cat: Catalogue): Programme | null {
  const p = x as Programme | null
  if (!p || typeof p !== 'object' || typeof p.base !== 'string' || !Array.isArray(p.seances)) return null
  const seances: Seance[] = []
  for (const s of p.seances) {
    if (!s || !id(s.id) || typeof s.nom !== 'string' || !s.nom.trim() || !Array.isArray(s.exercices)) return null
    const exercices: Ligne[] = []
    for (const brut of s.exercices) {
      const l = brut && { ...brut, exercice: leVrai(brut.exercice) }, e = l && cat.get(l.exercice)
      if (!e || !id(l.id) || !entier(l.series, 1, LIMITES.series) || !entier(l.repos, 0, LIMITES.repos)) return null
      if (!entier(l.min, 1, LIMITES.quantite[e.unite]) || !entier(l.max, l.min, LIMITES.quantite[e.unite])) return null
      if (l.kg !== undefined && !(typeof l.kg === 'number' && l.kg > 0 && l.kg <= POIDS_MAX)) return null
      if (l.poids !== undefined && !(l.poids && typeof l.poids.kg === 'number' && l.poids.kg > 0 && l.poids.kg <= POIDS_MAX && Number.isFinite(l.poids.le))) return null
      // Une option illisible ne doit pas invalider tout le programme.
      const reps = e.unite === 'rep' && !l.kg && Array.isArray(l.repetitions) && l.repetitions.length === l.series
        && l.repetitions.every((v) => entier(v, 1, LIMITES.quantite.rep)) ? reglerReps([...l.repetitions]) : {}
      // avant la version 0.17, un exercice mis à la place d'un atelier Hyrox gardait sa charge officielle
      exercices.push({ id: l.id, exercice: l.exercice, series: l.series, min: l.min, max: l.max, repos: l.repos, ...reps, ...(l.kg !== undefined && aCharge(l.exercice) && { kg: l.kg }), ...(l.poids && { poids: { kg: l.poids.kg, le: l.poids.le } }), ...lireOptions(l) })
    }
    // un superset abîmé redevient des exercices normaux
    seances.push(ranger({ id: s.id, nom: s.nom.slice(0, 40), exercices }))
  }
  const plan = lirePlan(p.plan, seances, cat)
  // avant la version 0.13 : un seul programme, sans nom
  const { id: cle = 'principal', nom = NOM_PROGRAMME } = p
  if (typeof cle !== 'string' || !/^[a-z0-9]+$/.test(cle) || typeof nom !== 'string' || !nom || nom.length > 40) return null
  const hyrox = p.hyrox === undefined ? undefined : lireHyrox(p.hyrox)
  if (hyrox === null) return null
  if (!plan) return null
  const dates = lireDates(p.dates, seances, cat), exceptions = lireExceptions(p.exceptions, plan)
  return { id: cle, nom, base: p.base, seances, plan, ...(dates.length && { dates }), ...(exceptions.length && { exceptions }), ...(hyrox && { hyrox }) }
}

/* ---- Textes ---- */
export const texteRepos = (s: number) => (s === 0 ? 'aucun' : s < 60 ? `${s}\u00a0s` : `${Math.floor(s / 60)}\u00a0min${s % 60 ? `\u00a0${s % 60}` : ''}`)
/** 45 s, 3 min, 500 m, 12 */
export const texteQuantite = (min: number, max: number, u: Exercice['unite']): string => {
  const enMin = u === 's' && min >= 60 && min % 60 === 0 && max % 60 === 0
  const [a, b] = enMin ? [min / 60, max / 60] : [min, max]
  return (a === b ? `${a}` : `${a} à ${b}`) + (enMin ? '\u00a0min' : u === 'rep' ? '' : `\u00a0${u}`)
}
/** 20 kg, ou 20 à 24 kg quand chaque série a son poids. kg : celui de la première. */
const texteCharge = (l: Ligne, kg: number) => {
  if (!chargesPossibles(l, kg)) return 'poids à vérifier'
  const tous = Array.from({ length: l.series }, (_, k) => poidsSerie(l, k, kg) ?? kg), [a, b] = [Math.min(...tous), Math.max(...tous)]
  return `${l.deux ? '2\u00a0×\u00a0' : ''}${a === b ? texteKg(l.exercice, a) : `${String(a).replace('.', ',')} à ${texteKg(l.exercice, b)}`}`
}
const texteSeriesPrevues = (l: Ligne, e: Exercice) => {
  if (e.unite === 'rep' && l.repetitions) return objectifsRep(l).join(' · ') + ' rép.'
  const quantite = e.unite === 'rep' ? String(l.max) : texteQuantite(l.min, l.max, e.unite)
  return l.series > 1 ? `${l.series}\u00a0×\u00a0${quantite}` : quantite + (e.unite === 'rep' ? '\u00a0répétitions' : '')
}
export function texteLigne(l: Ligne, e: Exercice) {
  const kg = poidsProgramme(l, e.charge)
  const charge = kg === null ? '' : kg === l.kg ? ` à ${texteKg(l.exercice, kg)}` : `, ${texteCharge(l, kg)}`
  return `${texteSeriesPrevues(l, e)}${l.cote ? ` ${texteCote(l.cote)}` : ''}${charge}${l.drop && reglable(l, e)?.charge ? ', drop set' : ''}${l.repos ? `, repos\u00a0${texteRepos(l.repos)}` : ''}`
}
