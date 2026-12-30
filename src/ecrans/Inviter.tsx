import { useRef, useState } from 'react'
import { inviterAmi } from '../amis/cercle'
import { ecrireCode, lireCode, nouveauCode } from '../compte/codes'
import { adresse, lienInvitation, texteInvitation } from '../compte/invitation'
import { dateCourte } from '../donnees/progres'
import { remplacerPar } from '../navigation'
import { COTE, qr } from '../qr'
import { Feuille, Ligne } from './Cadre'
import { ChampCode, Envoyer, Erreur, useDemande } from './FormulaireCompte'

/** Le même lien, à scanner. Noir sur blanc avec une marge : c'est ce que les appareils photo lisent le mieux. */
function CodeQr({ texte }: { texte: string }) {
  const g = qr(texte)
  if (!g) return null
  const d = g.flatMap((l, y) => l.flatMap((v, x) => (v ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  return <svg className="code-qr" viewBox={`-4 -4 ${COTE + 8} ${COTE + 8}`} role="img" aria-label="Code à scanner avec un appareil photo" shapeRendering="crispEdges"><path d={d} /></svg>
}

/** Un lien, une personne. Rien à remplir : elle choisira son surnom. */
export function Inviter({ fermer, moi }: { fermer: string; moi: boolean }) {
  const [fin, setFin] = useState(0)
  // le même code repart si la réponse s'est perdue
  const code = useRef(nouveauCode('invitation'))
  const { occupe, erreur, faire } = useDemande()
  if (fin) {
    return (
      <Feuille titre="Ton lien" fermer={fermer} pied={<Envoyer texte={texteInvitation(code.current, adresse())} nom="Envoyer le lien" />}>
        <CodeQr texte={lienInvitation(code.current, adresse())} />
        <p className="centre">Envoie le lien, ou fais scanner ce code.</p>
        <p className="centre petit-texte">Pour une seule personne, jusqu’au {dateCourte(fin)}.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre="Inviter une personne" bouton="Annuler" fermer={fermer} pied={<button className="principal" disabled={occupe} onClick={() => void faire(async () => setFin(await inviterAmi(code.current)))}>{occupe ? 'Un instant…' : 'Créer un lien'}</button>}>
      <p>Un lien pour une personne. Elle choisit son surnom, et vous vous voyez dans la ville.</p>
      <ul className="liste">
        {moi && <Ligne nom="On te verra sous le nom « Moi »" valeur="Changer" vers="moi/compte/surnom" />}
        <Ligne nom="J’ai reçu un lien" vers={`${fermer}/code`} />
      </ul>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Un lien ou un code reçu, collé ou tapé : la suite est la même que si on l'avait ouvert. */
export function LienRecu({ fermer }: { fermer: string }) {
  const [texte, setTexte] = useState(''), code = lireCode(texte, 'invitation')
  return (
    <Feuille titre="J’ai reçu un lien" bouton="Annuler" fermer={fermer} pied={<button className="principal" disabled={!code} onClick={() => remplacerPar(`rejoindre/${ecrireCode(code!).toLowerCase()}`)}>Continuer</button>}>
      <ChampCode genre="invitation" valeur={texte} changer={setTexte} />
      <p className="petit-texte">Colle le message ou le lien reçu. Un code marche aussi.</p>
    </Feuille>
  )
}
