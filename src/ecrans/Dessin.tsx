import { createContext, useContext } from 'react'
import { placeDessin } from '../dessins'
import type { Profil } from '../donnees/profil'

/** Le personnage choisi : les dessins montrent le même. */
export const Personnage = createContext<Profil['personnage']>('homme')

const HALTERE = 'M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10'
/** Le même dessin sur fond transparent dans la liste et dans la fiche. Un exercice créé par la personne reçoit une haltère. taille : grand pour un panneau ou une série. */
export function Dessin({ id, taille = '' }: { id: string; taille?: 'grand' | 'petit' | '' }) {
  const perso = useContext(Personnage)
  const place = placeDessin(id)
  return (
    <span className={`dessin ${taille}`} aria-hidden="true">
      {place ? <i style={{ ...place, backgroundImage: `url(${import.meta.env.BASE_URL}dessins-${perso}.webp)` }} /> : <svg viewBox="0 0 24 24"><path d={HALTERE} /></svg>}
    </span>
  )
}
