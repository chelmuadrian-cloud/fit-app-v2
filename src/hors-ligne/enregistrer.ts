import { useEffect, useState } from 'react'

type Phase = 'disponible' | 'installation' | 'attente' | 'erreur'
export type EtatHorsLigne = { pret: boolean; nouvelle: ServiceWorker | null; phase: Phase; installer: () => void }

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
        else version.postMessage('installer')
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
    arreter() { clearTimeout(delai) },
  }
}

/** Enregistre l'app sur le téléphone et signale quand une nouvelle version attend. */
export function useHorsLigne(): EtatHorsLigne {
  const [pret, setPret] = useState(false)
  const [nouvelle, setNouvelle] = useState<ServiceWorker | null>(null)
  const [phase, setPhase] = useState<Phase>('disponible')
  const [miseAJour] = useState(() => activation(setPhase, () => location.reload()))
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const base = import.meta.env.BASE_URL
    const sw = navigator.serviceWorker
    const suivi = new AbortController()
    const options = { signal: suivi.signal }
    let controleur = sw.controller
    const surChangement = () => {
      if (controleur && sw.controller && controleur !== sw.controller) miseAJour.activee()
      controleur = sw.controller
    }
    sw.addEventListener('controllerchange', surChangement, options)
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
    sw.ready.then((reg) => {
      if (suivi.signal.aborted) return
      setPret(true)
      reg.active?.postMessage('verifier')
    })
    return () => { suivi.abort(); miseAJour.arreter() }
  }, [miseAJour])
  return { pret, nouvelle, phase, installer: () => { if (nouvelle) miseAJour.installer(nouvelle) } }
}
