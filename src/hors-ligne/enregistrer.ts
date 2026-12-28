import { useEffect, useState } from 'react'

export type EtatHorsLigne = { pret: boolean; nouvelle: ServiceWorker | null }

/** Enregistre l'app sur le téléphone et signale quand une nouvelle version attend. */
export function useHorsLigne(): EtatHorsLigne {
  const [etat, setEtat] = useState<EtatHorsLigne>({ pret: false, nouvelle: null })
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const base = import.meta.env.BASE_URL
    const sw = navigator.serviceWorker
    const dejaInstallee = !!sw.controller
    let recharge = false
    const surChangement = () => {
      if (dejaInstallee && !recharge) {
        recharge = true
        location.reload()
      }
    }
    sw.addEventListener('controllerchange', surChangement)
    sw.register(base + 'sw.js', { scope: base })
      .then((reg) => {
        const attend = () => reg.waiting && sw.controller && setEtat((e) => ({ ...e, nouvelle: reg.waiting }))
        attend()
        reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', attend))
      })
      .catch((e) => console.warn('fit-app : mode hors ligne indisponible', e))
    sw.ready.then((reg) => {
      setEtat((e) => ({ ...e, pret: true }))
      reg.active?.postMessage('verifier')
    })
    return () => sw.removeEventListener('controllerchange', surChangement)
  }, [])
  return etat
}
