import { actualiser } from './amis/cercle'
import { entretenir } from './compte/client'
import { envoyerEnAttente } from './compte/mes-avis'
import { charger, type Donnees } from './donnees/base'
import { aMontrer, derniereVue, noterVue, type Nouveaute } from './nouveautes'
import { direPret, ouvertureFinie } from './ouverture'
import { demarrer as synchroniser } from './synchro/moteur'

type Ecran = {
  afficher: (d: Donnees) => void
  lire: () => Donnees | undefined
  relire: () => Promise<void>
  erreur: (message: string) => void
  nouveaute: (n: Nouveaute | null) => void
}

/** Les services facultatifs ne démarrent qu'après lecture de la base locale.
 * Le cercle et le moteur vérifient à nouveau le compte dans chaque opération. */
function services(ecran: Ecran) {
  let actif = true
  const amis = () => {
    const d = ecran.lire()
    if (actif && !document.hidden && d) void actualiser(d).catch(() => {})
  }
  const arreter = synchroniser(async () => { if (actif) await ecran.relire() })
  void entretenir().then(() => { if (actif) return envoyerEnAttente() }).catch(() => {})
  document.addEventListener('visibilitychange', amis)
  addEventListener('online', amis)
  addEventListener('online', envoyerEnAttente)
  amis()
  return () => {
    actif = false
    arreter()
    document.removeEventListener('visibilitychange', amis)
    removeEventListener('online', amis)
    removeEventListener('online', envoyerEnAttente)
  }
}

export function demarrerApp(ecran: Ecran) {
  let actif = true
  let arreter = () => {}
  void charger().then((x) => {
    if (!actif) return
    ecran.afficher(x)
    direPret(!!x.encours)
    if (!x.profil) noterVue()
    void ouvertureFinie.then(() => {
      if (actif) ecran.nouveaute(aMontrer(derniereVue(), !!ecran.lire()?.profil))
    })
    arreter = services(ecran)
  }, () => {
    if (!actif) return
    direPret(false)
    ecran.erreur('Impossible de lire tes données sur ce téléphone. Rien n’a été effacé.')
  })
  return () => { actif = false; arreter() }
}
