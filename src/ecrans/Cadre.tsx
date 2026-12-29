import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react'
import { abonner, combien, DUREE_COCHE, ESTOMPE } from '../coche'
import { retour as revenir, sensActuel } from '../navigation'

/** Les dessins des boutons, tous au même trait. */
export const TRACES = { crayon: 'M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8.500 18.500zM14.500 6l3.500 3.500',
 
  retour: 'M15 5l-7 7 7 7', droite: 'M9 5l7 7-7 7', haut: 'M5 15l7-7 7 7', bas: 'M5 9l7 7 7-7',
  plus: 'M12 5v14M5 12h14', fait: 'M5 13l4.5 4.5L19 7', croix: 'M6 6l12 12M18 6L6 18',
  points: 'M5 12h.01M12 12h.01M19 12h.01', pause: 'M9 6v12M15 6v12', jouer: 'M8 5.5v13l11-6.5z',
  coeur: 'M3 12h4l2.5-6 4 12 2.5-6h5', partager: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7',
  poubelle: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.8h.01',
  cible: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  echange: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', suivant: 'M6 5l9 7-9 7zM18 5v14', refaire: 'M4 9h10a5 5 0 0 1 0 10H8M4 9l4-4M4 9l4 4',
  sac: 'M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0', coupe: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 15v5M8.5 20h7',
  chrono: 'M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM12 10v4l2.5 1.5M9.5 3h5M12 3v3',
  balance: 'M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM7.8 12.2a4.2 4.2 0 0 1 8.4 0zM12 12l1.6-2.2',
  note: 'M5 19h14M7 15.5l.7-3.2L16 4l2.8 2.8-8.4 8.1z',
  calendrier: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', maison: 'M3.500 11.500L12 4l8.500 7.500M6 9.800V20h12V9.800M10 20v-5.500h4V20', haltere: 'M2 12h2M20 12h2M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10',
  basket: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3v18M5.7 5.7c3.4 3.4 3.4 9.2 0 12.6M18.3 5.7c-3.4 3.4-3.4 9.2 0 12.6',
  foot: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 3v5.2M20.6 9.6l-5 1.2M17.4 19.1L14.2 15M6.6 19.1L9.8 15M3.4 9.6l5 1.2',
  unihockey: 'M18.5 3L10 17c-1.200 2-2.600 3-4.800 3H3.500M18.500 20.500a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400z',
  course: 'M15 5.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM7.500 9.500l4-2.200 3 1.200 1.600 2.400 3 .8M12.200 8l-2 5.200 3.600 2.800-1 5.500M9.600 14.600L8.400 18H4.600',
  velo: 'M5.8 18.500a3.600 3.600 0 1 0 0-7.200 3.600 3.600 0 0 0 0 7.200zM18.200 18.500a3.600 3.600 0 1 0 0-7.200 3.600 3.600 0 0 0 0 7.200zM5.800 14.900l3.600-6.400h6l2.800 6.400M9.400 8.500l3 6.400H5.800M12.400 14.900l3-6.400L14.600 6h2.600M8 8.500h2.600',
  raquettes: 'M2.500 19.500L9 7l4.400 7.200 2.100-3 6 8.300zM7 11l2 1.700 2.200-1.900',
  amis: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.7-4 3-6 6.500-6s5.800 2 6.500 6M16 4.800a3.300 3.300 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.600 3.600 5.500',
  merci: 'M12 20S4 15.200 4 9.600A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8 2.600C20 15.200 12 20 12 20z',
  plein: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
  loupe: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300L20 20M8 10.500h5M10.500 8v5',
  oeil: 'M2 12c2.500-4.500 6-6.800 10-6.800s7.500 2.300 10 6.800c-2.500 4.500-6 6.800-10 6.800S4.500 16.500 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  bravo: 'M7.500 10.500V20H4v-9.500zM7.500 11l4-7.500c1.600 0 2.600 1 2.600 2.600V9.500h4.600a2 2 0 0 1 2 2.300l-1 6.400A2 2 0 0 1 17.700 20H7.500',
  autre: 'M12 3l2.600 5.600 6 .7-4.500 4.100 1.300 6L12 16.400l-5.400 3 1.300-6-4.500-4.100 6-.7z',
} as const
export type Trace = keyof typeof TRACES
export const Icone = ({ n }: { n: Trace }) => <svg className={`icone i-${n}`} viewBox="0 0 24 24" aria-hidden="true"><path d={TRACES[n]} /></svg>

/** Un bouton rond de la barre du haut. Avec vers : une adresse, sinon une action. */
export function Rond({ n, nom, vers, onClick, ton = '' }: { n: Trace; nom: string; vers?: string; onClick?: () => void; ton?: string }) {
  return vers !== undefined
    ? <a className={`rond ${ton}`} href={`#/${vers}`} aria-label={nom}><Icone n={n} /></a>
    : <button type="button" className={`rond ${ton}`} aria-label={nom} onClick={onClick}><Icone n={n} /></button>
}

/**
 * La coche verte : un petit rond qui apparaît doucement à droite du titre, reste 4 secondes, puis s'estompe.
 * Chaque nouveau geste la fait réapparaître depuis le début.
 * Elle dit « c'est gardé » là où il n'y a pas de bouton pour valider.
 */
export function Fait() {
  const n = useSyncExternalStore(abonner, combien)
  // ce qui s'est passé avant d'ouvrir cet écran ne le concerne pas
  const [arrivee] = useState(n)
  const [etat, setEtat] = useState<'' | 'la' | 'part'>('')
  useEffect(() => {
    if (n === arrivee) return
    setEtat('la')
    const part = setTimeout(() => setEtat('part'), DUREE_COCHE), fin = setTimeout(() => setEtat(''), DUREE_COCHE + ESTOMPE)
    return () => { clearTimeout(part); clearTimeout(fin) }
  }, [n, arrivee])
  return <span className="fait" role="status">{etat && <i key={n} className={etat} role="img" aria-label="Enregistré"><Icone n="fait" /></i>}</span>
}

const defilement = new Map<string, number>()

/**
 * Le cadre de tous les écrans : une barre qui ne bouge jamais (retour, titre, une action), le contenu, et l'action principale en bas.
 * retour : l'écran du dessus. entete : ce qui reste fixe sous la barre.
 * fixe : la page ne défile pas, c'est le cadre marqué « defile » qui défile à l'intérieur.
 */
/** choix : le titre s'ouvre, pour passer de « Ma salle » à « Mon sport ». */
export function Ecran({ titre, choix, retour, action, entete, pied, classe = '', fixe = false, children }: {
  titre: string; choix?: string; retour?: string | (() => void); action?: ReactNode; entete?: ReactNode; pied?: ReactNode; classe?: string; fixe?: boolean; children: ReactNode
}) {
  const corps = useRef<HTMLDivElement>(null)
  const [sens] = useState(sensActuel)
  const ici = useRef(location.hash)
  const defileur = useCallback(() => (fixe && corps.current!.querySelector('.defile')) || corps.current!, [fixe])
  useLayoutEffect(() => {
    // en revenant, on retrouve la liste là où on l'avait laissée
    if (sens === 'recule') defileur().scrollTop = defilement.get(ici.current) ?? 0
  }, [sens, defileur])
  return (
    <main className={`ecran va-${sens} ${classe} ${fixe ? 'fixe' : ''}`}>
      <header className={retour ? 'barre' : 'barre racine'}>
        {retour && <Rond n="retour" nom="Retour" onClick={() => (typeof retour === 'string' ? revenir(retour) : retour())} />}
        <h1>{choix ? <a className="titre" href={`#/${choix}`} aria-label={`${titre}, changer`}><span>{titre}</span><Icone n="bas" /></a> : <span>{titre}</span>}<Fait /></h1>
        {action ?? (retour ? <span /> : null)}
      </header>
      {entete && <div className="entete">{entete}</div>}
      <div className="corps" ref={corps} onScrollCapture={(e) => { if (e.target === defileur()) defilement.set(ici.current, defileur().scrollTop) }}>{children}</div>
      {pied && <footer className="pied">{pied}</footer>}
    </main>
  )
}

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Un panneau qui monte du bas. « OK » quand chaque réglage est déjà pris, une croix quand rien n'est encore fait. Il se ferme avec le bouton, en touchant à côté, en le tirant vers le bas, ou avec le retour du téléphone. */
export function Feuille({ titre, fermer, bouton = 'OK', pied, children }: { titre: string; fermer: string | (() => void); bouton?: string; pied?: ReactNode; children: ReactNode }) {
  const f = useRef<HTMLDialogElement>(null)
  const vivant = useRef(false)
  const tire = useRef<number | null>(null)
  const partir = () => {
    if (!vivant.current) return
    vivant.current = false
    f.current!.style.transform = ''
    f.current!.classList.add('part')
    setTimeout(() => (typeof fermer === 'string' ? revenir(fermer) : fermer()), calme() ? 0 : 160)
  }
  useEffect(() => {
    const x = f.current!
    vivant.current = true
    if (!x.open) x.showModal()
    return () => {
      vivant.current = false
      x.close()
    }
  }, [])
  const bouger = (e: PointerEvent) => {
    if (tire.current !== null) f.current!.style.transform = `translateY(${Math.max(0, e.clientY - tire.current)}px)`
  }
  const lacher = (e: PointerEvent) => {
    if (tire.current === null) return
    const loin = e.type === 'pointerup' && e.clientY - tire.current > 80
    tire.current = null
    f.current!.classList.remove('tiree')
    if (loin) partir()
    else f.current!.style.transform = ''
  }
  return (
    <dialog ref={f} className="feuille" aria-label={titre} onCancel={(e) => { e.preventDefault(); partir() }} onClose={partir} onClick={(e) => e.target === f.current && partir()}>
      <div className="feuille-fond">
        <header onPointerDown={(e) => {
          if ((e.target as Element).closest('button')) return
          tire.current = e.clientY
          e.currentTarget.setPointerCapture(e.pointerId)
          f.current!.classList.add('tiree')
        }} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}>
          {bouton === 'OK' ? <button type="button" className="ok" onClick={partir}>OK</button> : <Rond n="croix" nom={bouton} onClick={partir} />}
          <h2><span>{titre}</span><Fait /></h2>
        </header>
        <div className="feuille-corps">{children}</div>
        {pied && <footer className="pied">{pied}</footer>}
      </div>
    </dialog>
  )
}

/** Deux ou trois vues d'un même écran. */
export function Segments<T extends string>({ nom, choix, valeur, choisir }: { nom: string; choix: readonly (readonly [T, string])[]; valeur: T; choisir: (x: T) => void }) {
  return (
    <div className="segments" role="group" aria-label={nom}>
      {choix.map(([k, t]) => <button type="button" key={k} aria-pressed={k === valeur} onClick={() => choisir(k)}>{t}</button>)}
    </div>
  )
}

export function Compteur({ nom, texte, valeur, min, max, pas, changer }: { nom: string; texte: string; valeur: number; min: number; max: number; pas: number; changer: (n: number) => void }) {
  const borne = (x: number) => Math.max(min, Math.min(max, x))
  return (
    <div className="compteur" role="group" aria-label={nom}>
      <span>{nom}</span>
      <button type="button" aria-label={`${nom} : moins`} disabled={valeur <= min} onClick={() => changer(borne(valeur - pas))}>−</button>
      <output aria-live="polite">{texte}</output>
      <button type="button" aria-label={`${nom} : plus`} disabled={valeur >= max} onClick={() => changer(borne(valeur + pas))}>+</button>
    </div>
  )
}

export const Case = ({ oui }: { oui: boolean }) => <span className={`case ${oui ? 'oui' : ''}`} aria-hidden="true">{oui && <Icone n="fait" />}</span>

/** Une ligne qui ouvre quelque chose. */
export const Ligne = ({ vers, onClick, nom, valeur, ton = '', tete }: { tete?: ReactNode; vers?: string; onClick?: () => void; nom: string; valeur?: ReactNode; ton?: string }) => {
  const dedans = <>{tete}<span className="nom-ligne">{nom}</span>{valeur !== undefined && <em>{valeur}</em>}{ton !== 'danger' && <Icone n="droite" />}</>
  return <li>{vers !== undefined ? <a className={`ligne ${ton}`} href={`#/${vers}`}>{dedans}</a> : <button type="button" className={`ligne ${ton}`} onClick={onClick}>{dedans}</button>}</li>
}

/** Un objectif sur une ligne : où on en est, où on va, et la barre. */
export const LigneCible = ({ vers, tete, nom, fait, but, part, atteint = false }: { vers: string; tete: ReactNode; nom: string; fait: string; but: string; part: number; atteint?: boolean }) => (
  <li>
    <a className={`ligne cible ${atteint ? 'atteinte' : ''}`} href={`#/${vers}`}>
      {tete}
      <span className="avancement">
        <b>{nom}</b><span className="valeur">{atteint && <Icone n="fait" />}<b>{fait}</b> {but}</span>
        <span className="avance" role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></span>
      </span>
      <Icone n="droite" />
    </a>
  </li>
)

/** Une longue liste défile dans son cadre ; une courte prend juste sa place. */
export const defile = (n: number) => (n > 3 ? 'defile' : '')

/** Rien à montrer : un dessin, trois mots, et ce qu'on peut faire. */
export const Vide = ({ n, children, action }: { n: Trace; children: ReactNode; action?: ReactNode }) => <div className="vide"><Icone n={n} /><p>{children}</p>{action}</div>
