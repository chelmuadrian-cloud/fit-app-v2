import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { CORPS_MUSCLES } from '../corps-muscles'
import { MUSCLES, type Muscle, type Precision } from '../donnees/exercices'
import type { Profil } from '../donnees/profil'
import { familleDe, muscleTouche } from '../toucher-muscle'
import { Feuille } from './Cadre'

/** Le temps de voir le muscle se colorer, avant de montrer la liste. */
const VOIR = 380

/** Le corps, de face et de dos. On touche un muscle, ou son nom : il devient turquoise et la liste s'affiche. */
export function ParMuscle({ personnage, muscle, partie, fermer, choisir }: { personnage: Profil['personnage']; muscle: Muscle | null; partie: Precision | null; fermer: string; choisir: (m: Muscle) => void }) {
  const [touche, setTouche] = useState<Muscle | null>(null)
  const fin = useRef(0)
  useEffect(() => () => clearTimeout(fin.current), [])
  const prendre = (m: Muscle | null) => {
    if (!m || touche) return
    setTouche(m)
    fin.current = window.setTimeout(() => choisir(m), VOIR)
  }
  const oui = touche ?? muscle
  const corps = CORPS_MUSCLES[personnage]
  const vue = (k: 'face' | 'dos', nom: string) => {
    const v = corps[k], [l, h] = v.taille
    const toucher = (e: MouseEvent<SVGSVGElement>) => {
      const m = e.currentTarget.getScreenCTM()
      if (m) prendre(muscleTouche(v, (e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d, 24 / m.a))
    }
    return (
      <figure style={{ flexGrow: l }}>
        <figcaption>{nom}</figcaption>
        <svg viewBox={`0 0 ${l} ${h}`} onClick={toucher}>
          <image href={`${import.meta.env.BASE_URL}muscles-${personnage}-${k}.webp`} width={l} height={h} />
          {Object.entries(v.formes).map(([f, d]) => <path key={f} d={d} className={oui && familleDe(f as Muscle | Precision) === oui && (touche || !partie || partie === f) ? 'oui' : ''} />)}
        </svg>
      </figure>
    )
  }
  return (
    <Feuille titre="Quel muscle ?" bouton="Annuler" fermer={fermer}>
      <div className="corps-muscles" aria-hidden="true">{vue('face', 'De face')}{vue('dos', 'De dos')}</div>
      <div className="noms-muscles" role="group" aria-label="Muscles">
        {(Object.keys(MUSCLES) as Muscle[]).map((m) => <button key={m} aria-pressed={oui === m} onClick={() => prendre(m)}>{MUSCLES[m]}</button>)}
      </div>
    </Feuille>
  )
}
