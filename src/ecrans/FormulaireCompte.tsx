import { useCallback, useState } from 'react'
import { MESSAGES, raison } from '../compte/client'
import { ecrireCode, LONGUEUR, nettoyer, trouverCode, type Genre } from '../compte/codes'
import { envoyerTexte } from '../partager'
import { Icone } from './Cadre'

/** Une demande au serveur : le bouton attend, l'erreur s'écrit. */
export function useDemande() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const faire = useCallback(async (f: () => Promise<unknown>, apres?: () => void) => {
    setErreur('')
    setOccupe(true)
    try {
      await f()
      apres?.()
    } catch (e) {
      setErreur(MESSAGES[raison(e)])
    } finally {
      setOccupe(false)
    }
  }, [])
  return { occupe, erreur, faire }
}
export const Erreur = ({ children }: { children: string }) => <p role="alert" className="erreur">{children}</p>

/* ---- Les codes ---- */
export function ChampCode({ genre, valeur, changer }: { genre: Genre; valeur: string; changer: (x: string) => void }) {
  // le code de secours est long : deux lignes, coupées à un tiret, pour le voir en entier sur un petit écran
  return (
    <textarea className="nom code" rows={genre === 'secours' ? 2 : 1} aria-label="Code" placeholder={ecrireCode('·'.repeat(LONGUEUR[genre]))} value={valeur} autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done"
      onChange={(e) => {
        const x = e.target
        // le message d'invitation collé en entier : on n'en garde que le code
        const trouve = trouverCode(x.value, genre)
        if (trouve) return changer(ecrireCode(trouve))
        if (x.value.length > 60) return
        // les tirets s'ajoutent tout seuls, sauf quand on corrige au milieu
        changer(x.selectionStart === x.value.length && x.value.length > valeur.length ? ecrireCode(nettoyer(x.value).slice(0, LONGUEUR[genre])) : x.value.toUpperCase())
      }}
      onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); e.currentTarget.blur() }} />
  )
}
/** Tout le message d'un coup : ce qu'il faut faire, le lien et le code. */
export function Envoyer({ texte, nom = 'Partager' }: { texte: string; nom?: string }) {
  const [copie, setCopie] = useState(false)
  return <button className="principal" onClick={() => void envoyerTexte(texte).then((x) => setCopie(x === 'copie'))}><Icone n={copie ? 'fait' : 'partager'} />{copie ? 'Message copié' : nom}</button>
}

/** Un code en grand, par groupes de quatre. */
export function CodeAffiche({ code }: { code: string }) {
  const [copie, setCopie] = useState(false)
  const texte = ecrireCode(code)
  return (
    <>
      <p className={`code-affiche ${code.length > 16 ? 'long' : ''}`} aria-label={texte}>{texte.split('-').map((x, i) => <span key={i}>{x}</span>)}</p>
      <button type="button" className="secondaire" onClick={() => { navigator.clipboard?.writeText(texte).then(() => setCopie(true), () => {}) }}>{copie ? <><Icone n="fait" />Copié</> : 'Copier'}</button>
    </>
  )
}
