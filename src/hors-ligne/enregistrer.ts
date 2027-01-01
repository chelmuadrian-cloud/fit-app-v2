import { useEffect, useState } from 'react'
import { apresEcritures, lireCle } from '../donnees/base'

type Phase = 'disponible' | 'installation' | 'attente' | 'erreur' | 'seance' | 'fenetres'
export type Disponibilite = { coeur: boolean; trois: boolean; carte: boolean; chargement: boolean }
export type EtatHorsLigne = { pret: Disponibilite | null; nouvelle: ServiceWorker | null; phase: Phase; installer: () => void }

/** File de cette fenêtre puis lecture IndexedDB, qui attend les transactions des autres fenêtres. */
export async function avantInstallation(): Promise<'ok' | 'seance' | 'erreur'> {
  try { return (await apresEcritures(() => lireCle('encours'))) == null ? 'ok' : 'seance' }
  catch { return 'erreur' }
}

export async function apresControle(continuer: () => void, differer: (phase: Phase) => void) {
  const etat = await avantInstallation()
  if (etat === 'ok') continuer()
  else differer(etat)
}

/** L'activation part dès l'appui. Seul le rechargement attend un peu si elle est instantanée. */
export function activation(afficher: (phase: Phase) => void, recharger: () => void) {
  let debut: number | null = null, termine = false
  let delai: ReturnType<typeof setTimeout> | undefined
  const reprendre = (phase: Phase) => {
    clearTimeout(delai)
    debut = null
    afficher(phase)
  }
  return {
    installer(version: ServiceWorker) {
      if (debut !== null || termine) return
      debut = performance.now()
      afficher('installation')
      delai = setTimeout(() => reprendre('attente'), 15000)
      try {
        if (version.state === 'redundant' || version.state === 'activated') recharger()
        else version.postMessage('installer-verifie')
      } catch {
        reprendre('erreur')
      }
    },
    activee() {
      if (termine) return
      termine = true
      clearTimeout(delai)
      const reste = debut === null ? 0 : 550 - (performance.now() - debut)
      if (reste > 0) delai = setTimeout(recharger, reste)
      else recharger()
    },
    differer: reprendre,
    arreter() { clearTimeout(delai) },
  }
}

/** Enregistre l'app sur le téléphone et signale quand une nouvelle version attend. */
export function useHorsLigne(): EtatHorsLigne {
  const [pret, setPret] = useState<Disponibilite | null>(null)
  const [nouvelle, setNouvelle] = useState<ServiceWorker | null>(null)
  const [phase, setPhase] = useState<Phase>('disponible')
  // Recontrôler après le changement de contrôleur, même si un autre onglet a lancé la mise à jour.
  const [miseAJour] = useState(() => activation(setPhase, () => { void apresControle(() => location.reload(), setPhase) }))
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const base = import.meta.env.BASE_URL
    const sw = navigator.serviceWorker
    const suivi = new AbortController()
    const options = { signal: suivi.signal }
    let controleur = sw.controller
    const verifier = () => sw.controller?.postMessage('verifier')
    const etat = () => sw.controller?.postMessage('etat')
    const surChangement = () => {
      if (controleur && sw.controller && controleur !== sw.controller) {
        setNouvelle(sw.controller)
        miseAJour.activee()
      }
      controleur = sw.controller
      verifier()
    }
    sw.addEventListener('controllerchange', surChangement, options)
    sw.addEventListener('message', (e) => {
      if (e.data === 'avant-installation' && e.ports[0]) {
        void avantInstallation().then((r) => e.ports[0].postMessage(r))
      } else if (e.data?.type === 'installation-differee') {
        miseAJour.differer(e.data.raison === 'seance' ? 'seance' : e.data.raison === 'fenetres' ? 'fenetres' : 'erreur')
      } else if (e.source === sw.controller && e.data?.type === 'etat-hors-ligne') {
        const { coeur, trois, carte, chargement } = e.data
        setPret((avant) => avant && avant.coeur === coeur && avant.trois === trois
          && avant.carte === carte && avant.chargement === chargement
          ? avant : { coeur, trois, carte, chargement })
      }
    }, options)
    addEventListener('online', verifier, options)
    addEventListener('offline', etat, options)
    // Seuls ces deux écrans affichent l’état des caches.
    addEventListener('hashchange', () => {
      if (location.hash === '#/moi' || location.hash === '#/moi/hors-ligne') etat()
    }, options)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier() }, options)
    sw.register(base + 'sw.js', { scope: base })
      .then((reg) => {
        if (suivi.signal.aborted) return
        const attend = () => {
          if (reg.waiting && sw.controller) setNouvelle(reg.waiting)
        }
        const observer = () => reg.installing?.addEventListener('statechange', attend, options)
        attend()
        observer()
        reg.addEventListener('updatefound', observer, options)
      })
      .catch((e) => console.warn('fit-app : mode hors ligne indisponible', e))
    sw.ready.then(() => {
      if (suivi.signal.aborted) return
      verifier()
    })
    return () => { suivi.abort(); miseAJour.arreter() }
  }, [miseAJour])
  const installer = () => {
    if (!nouvelle || phase === 'installation') return
    setPhase('installation')
    void apresControle(() => {
      if (nouvelle === navigator.serviceWorker.controller || nouvelle.state === 'activated') location.reload()
      else miseAJour.installer(nouvelle)
    }, setPhase)
  }
  return { pret, nouvelle, phase, installer }
}
