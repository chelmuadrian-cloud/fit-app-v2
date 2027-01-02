import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { Exercice } from '../donnees/exercices'
import { texteNombre } from '../donnees/seance'

/** De combien − et + changent un poids. */
export const PAS_KG = 0.5
export const UNITES = { rep: 'répétitions', s: 'secondes', m: 'mètres' }

export const pasNombre = (u: Exercice['unite'], n: number) => (u === 'rep' ? 1 : u === 's' ? 5 : n >= 200 ? 50 : 5)

/**
 * Un nombre qu'on change avec − et +, ou qu'on écrit en le touchant.
 * rang : sur une ligne, comme les autres réglages. depart : ce que donne le premier + quand il n'y a rien. plus : à côté du nom.
 * geant : le grand nombre au milieu de l'écran, avec son unité écrite à part.
 * court : ce qui se lit à la place du nom, quand la place manque.
 * Un poids avance par demi-kilo ; en gardant le doigt dessus, de kilo en kilo. deux : c'est celui d'un haltère, et il y en a deux.
 */
export function Nombre({ nom, unite, valeur, pas, min = 0, max, vide, rang, geant, court, depart, deux, plus, changer }: { geant?: boolean; deux?: boolean; plus?: ReactNode; nom: string; court?: string; unite: string; valeur: number | null; pas: number; min?: number; max: number; vide?: boolean; rang?: boolean; depart?: number; changer: (n: number | null) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  const bas = min || (vide ? 0 : 1)
  const poser = (x: number) => changer(Math.round(Math.max(bas, Math.min(max, x)) * 100) / 100)
  // de pas en pas, 22,25 passe à 22,5 puis 23 : on retombe sur des nombres ronds
  const pousse = (v: number, sens: 1 | -1, p: number) => Math.max(bas, Math.min(max, p <= 1 ? (sens > 0 ? Math.floor(v / p + 1e-9) + 1 : Math.ceil(v / p - 1e-9) - 1) * p : v + sens * p))
  const bouger = (sens: 1 | -1) => poser(valeur === null && depart ? depart : pousse(valeur ?? 0, sens, pas))
  const dernier = useRef(poser)
  dernier.current = poser
  const tenu = useRef<{ t?: ReturnType<typeof setTimeout>; parti: boolean }>({ parti: false })
  const lacher = () => clearTimeout(tenu.current.t)
  useEffect(() => lacher, [])
  const tenir = (sens: 1 | -1) => {
    lacher()
    tenu.current.parti = false
    if (pas !== PAS_KG || !unite.startsWith('kg')) return
    let v = valeur ?? depart ?? 0
    const avance = () => {
      tenu.current.parti = true
      const n = pousse(v, sens, 1)
      if (n === v) return
      v = n
      dernier.current(v)
      tenu.current.t = setTimeout(avance, 110)
    }
    tenu.current.t = setTimeout(avance, 450)
  }
  const bouton = (sens: 1 | -1) => ({
    // le doigt est resté dessus : le poids a déjà avancé
    onClick: () => { if (!tenu.current.parti) bouger(sens); tenu.current.parti = false },
    onPointerDown: () => tenir(sens), onPointerUp: lacher, onPointerCancel: lacher, onPointerLeave: lacher,
    onContextMenu: (x: MouseEvent) => x.preventDefault(),
  })
  const valider = () => {
    if (texte === null) return
    const n = Number(texte.trim().replace(',', '.'))
    // Consulter un champ puis le quitter ne doit pas enregistrer un nouveau choix.
    if (texte === (valeur === null ? '' : texteNombre(valeur))) { setTexte(null); return }
    if (texte.trim() === '' && vide) changer(null)
    // hors des bornes, c'est une faute de frappe : on garde la valeur d'avant
    else if (texte.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) poser(n)
    setTexte(null)
  }
  return (
    <div className={rang ? 'compteur' : geant ? 'nombre en-grand' : 'nombre'} role="group" aria-label={nom}>
      {rang && <span className={plus ? 'avec-plus' : ''}>{court ?? nom}{plus}</span>}
      <button aria-label={`${nom} : moins`} disabled={(valeur ?? 0) <= bas} {...bouton(-1)}>−</button>
      <label>
        <input inputMode={pas === 1 ? 'numeric' : 'decimal'} enterKeyHint="done" autoComplete="off" aria-label={nom} placeholder="—"
          value={texte ?? (valeur === null ? '' : `${deux && !rang ? '2\u00a0×\u00a0' : ''}${texteNombre(valeur)}${rang && unite ? `\u00a0${unite}` : ''}`)}
          onFocus={(x) => { setTexte(valeur === null ? '' : texteNombre(valeur)); const c = x.currentTarget; requestAnimationFrame(() => c.select()) }}
          onChange={(x) => setTexte(x.target.value)} onBlur={valider} onKeyDown={(x) => x.key === 'Enter' && x.currentTarget.blur()} />
        {!rang && !geant && <span>{unite}</span>}
      </label>
      <button aria-label={`${nom} : plus`} disabled={(valeur ?? 0) >= max} {...bouton(1)}>+</button>
    </div>
  )
}

/** La durée en minutes et la distance en kilomètres, pour un cardio. */
export function MinutesEtKm({ secondes, metres, changer }: { secondes: number; metres?: number; changer: (x: { nombre: number } | { distance: number | undefined }) => void }) {
  return (
    <>
      <Nombre nom="Durée" unite="minutes" valeur={Math.round(secondes / 6) / 10} pas={1} max={300} changer={(n) => n !== null && changer({ nombre: Math.max(1, Math.round(n * 60)) })} />
      <Nombre nom="Distance" unite="km" valeur={metres ? metres / 1000 : null} pas={0.5} max={500} vide changer={(n) => changer({ distance: n ? Math.max(1, Math.round(n * 1000)) : undefined })} />
    </>
  )
}
