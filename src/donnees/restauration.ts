import { canon } from '../synchro/fiches'
import { attendre, avec, CLE_PROPRIETAIRE, CLE_RETOUR, ConflitRestauration, lireDonnees, proprietaireDe, type Donnees, type Ecriture } from './base'
import { reunir } from './boutique'
import { reunirPesees } from './objectifs'
import { creerSauvegarde, type Sauvegarde } from './sauvegarde'
import { reunirButs } from './trophees'
import { accesTiroirs } from './acces-tiroirs'

/** La date du fichier ne permet pas de savoir quelle correction est la plus récente. */
export function comparer(vue: Donnees, fichier: Sauvegarde) {
  const ici = new Map(vue.historique.map((s) => [s.id, s]))
  const ajouts: typeof vue.historique = []
  const conflits: { ici: typeof vue.historique[number]; fichier: typeof vue.historique[number] }[] = []
  let identiques = 0
  for (const f of fichier.historique) {
    const s = ici.get(f.id)
    if (!s) ajouts.push(f)
    else if (JSON.stringify(s) === JSON.stringify(f) || canon(s) === canon(f)) identiques++
    else conflits.push({ ici: s, fichier: f })
  }
  return { vue, fichier, ajouts, identiques, conflits }
}

export type Apercu = ReturnType<typeof comparer>

/** Sans choix explicite, chaque séance en conflit reste dans sa version locale. */
export function restauration(a: Apercu, remplacer: ReadonlySet<string> = new Set()): Ecriture {
  const { vue: d, fichier: f } = a
  if (d.encours) throw new ConflitRestauration('Termine d’abord ta séance en cours.')
  if (remplacer.size && !d.profil) throw new ConflitRestauration('Le profil manque pour garder une copie de tes séances.')
  const ids = new Set(f.perso.map((p) => p.id))
  return {
    restauration: d, profil: f.profil, programme: f.programme, autres: f.autres,
    pesees: reunirPesees(d.pesees, f.pesees), perso: [...f.perso, ...d.perso.filter((p) => !ids.has(p.id))],
    seances: [...a.ajouts, ...a.conflits.filter((x) => remplacer.has(x.ici.id)).map((x) => x.fichier)],
    boutique: reunir(d.boutique, f.boutique), buts: reunirButs(d.buts, f.buts),
    ...(f.genes.length > 0 && { genes: f.genes }), ...(f.sport.principal && { sport: f.sport }),
  }
}

/** Une copie reste privée même si un autre compte reprend les réglages de ce téléphone. */
export async function copieAvantRestauration(d: Donnees): Promise<Sauvegarde | null> {
  const avant = await avec('readonly', async (r) => {
    const qui = await attendre(r.get(CLE_PROPRIETAIRE)), id = proprietaireDe(d)
    if (qui?.id !== id || accesTiroirs(await attendre(r.get('compte')), qui) !== (id ?? null)) return null
    return attendre(r.get(CLE_RETOUR))
  })
  if (!avant || avant.proprietaire !== proprietaireDe(d)) return null
  const copie = lireDonnees(avant.copie)
  if (!copie?.profil) throw new Error('Copie de retour illisible')
  return creerSauvegarde(copie, new Date(avant.le))
}
