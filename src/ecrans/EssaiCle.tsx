import { useState } from 'react'
import { enTexte, essayerCle, type Essai } from '../compte/essai-cle'
import { Feuille, Icone } from './Cadre'
import { installee } from './Installer'

/** L'essai de la clé d'accès, le temps de savoir si elle marche sur Android et sur iPhone. À retirer ensuite. */
export function EssaiCle({ fermer }: { fermer: string }) {
  const [essais, setEssais] = useState<Essai[]>([])
  const [occupe, setOccupe] = useState(false)
  const [copie, setCopie] = useState(false)
  const ou = installee() ? 'App installée' : 'Navigateur'
  const faire = async (quoi: 'creer' | 'reconnaitre') => {
    setOccupe(true)
    setCopie(false)
    const x = await essayerCle(quoi)
    setEssais((l) => [x, ...l].slice(0, 4))
    setOccupe(false)
  }
  return (
    <Feuille titre="Essai de la clé" bouton="Fermer" fermer={fermer} pied={<div className="deux">
      <button type="button" className="secondaire" disabled={occupe} onClick={() => void faire('creer')}>Créer une clé</button>
      <button type="button" className="principal" disabled={occupe} onClick={() => void faire('reconnaitre')}>Me reconnaître</button>
    </div>}>
      <p>Crée une clé, ferme l’app, puis reviens et touche « Me reconnaître ».</p>
      <p className="petit-texte">{ou}. Rien n’est envoyé, ton compte ne change pas. La clé s’appelle « Fit App essai » dans les mots de passe du téléphone.</p>
      {essais.length > 0 && (
        <>
          <ul className="liste essais" aria-live="polite">
            {essais.map((x, i) => <li key={essais.length - i}><div className={`ligne ${x.ok ? '' : 'rate'}`}><Icone n={x.ok ? 'fait' : 'croix'} /><span className="deux-lignes"><b>{x.titre}</b><small>{x.detail}</small></span></div></li>)}
          </ul>
          <button type="button" className="secondaire" onClick={() => { navigator.clipboard?.writeText(enTexte(essais, ou, __VERSION__, navigator.userAgent)).then(() => setCopie(true), () => {}) }}>{copie ? <><Icone n="fait" />Copié</> : 'Copier le résultat'}</button>
        </>
      )}
    </Feuille>
  )
}
