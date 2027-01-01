import { useCallback, useEffect, useRef, useState } from 'react'
import { annulerInvitation, lireAmis, retirerAmi, secoursAmi, type Amis } from '../compte/client'
import { nouveauCode } from '../compte/codes'
import { texteSecours } from '../compte/invitation'
import { dateCourte } from '../donnees/progres'
import { retour } from '../navigation'
import { Ecran, Feuille, Ligne, Vide } from './Cadre'
import { CodeAffiche, Envoyer, Erreur, useDemande } from './FormulaireCompte'

const ICI = 'moi/compte'

/** Un lien n'a pas de nom : on le reconnaît au jour où il est parti. Une invitation d'avant garde le sien. */
export const nomInvitation = (x: { surnom: string; expireLe: number }) => (x.surnom === 'Invité' ? `Lien du ${dateCourte(x.expireLe - 14 * 86_400_000)}` : x.surnom)

/* ---- Les comptes, pour la personne qui gère l'app ---- */
export function EcranAmis({ page }: { page: string[] }) {
  const { erreur, faire } = useDemande()
  const [l, setL] = useState<Amis | null>(null)
  const relire = useCallback(() => faire(async () => setL(await lireAmis())), [faire])
  useEffect(() => { void relire() }, [relire])
  const racine = `${ICI}/amis`
  const compte = l?.comptes.find((x) => x.id === page[0]), invitation = l?.invitations.find((x) => x.id === page[0])
  return (
    <>
      <Ecran titre="Comptes" retour={ICI} classe="compact">
        <Erreur>{erreur}</Erreur>
        {l && !l.comptes.length && !l.invitations.length && <Vide n="partager" action={<a className="secondaire" href="#/salle/amis">Ma ville</a>}>Personne pour l’instant. On invite depuis « Ma ville ».</Vide>}
        {!!l?.comptes.length && <ul className="liste">{l.comptes.map((x) => <Ligne key={x.id} nom={x.surnom} valeur={x.appareils ? `${x.appareils} téléphone${x.appareils > 1 ? 's' : ''}` : 'Déconnecté'} vers={`${racine}/${x.id}`} />)}</ul>}
        {!!l?.invitations.length && <><h2>Invitations en attente</h2><ul className="liste">{l.invitations.map((x) => <Ligne key={x.id} nom={nomInvitation(x)} valeur={`Jusqu’au ${dateCourte(x.expireLe)}`} vers={`${racine}/${x.id}`} />)}</ul></>}
      </Ecran>
      {compte && <UnAmi key={compte.id} x={compte} fermer={racine} fini={() => void relire()} />}
      {invitation && <UneInvitation key={invitation.id} x={invitation} fermer={racine} fini={() => void relire()} />}
    </>
  )
}

function UnAmi({ x, fermer, fini }: { x: Amis['comptes'][number]; fermer: string; fini: () => void }) {
  const [quoi, setQuoi] = useState<'' | 'code' | 'retirer' | 'fait'>('')
  const code = useRef(nouveauCode('secours'))
  const { occupe, erreur, faire } = useDemande()
  if (quoi === 'fait') {
    return (
      <Feuille titre={`Pour ${x.surnom}`} fermer={fermer} pied={<Envoyer texte={texteSecours(code.current)} />}>
        <CodeAffiche code={code.current} />
        <p className="attention">Ce code ne s’affichera plus. Envoie-le seulement à cette personne.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre={x.surnom} bouton="Fermer" fermer={fermer} pied={quoi && (quoi === 'code'
      ? <button className="principal" disabled={occupe} onClick={() => void faire(() => secoursAmi(x.id, code.current), () => { setQuoi('fait'); fini() })}>Faire un nouveau code</button>
      : <button className="principal rouge" disabled={occupe} onClick={() => void faire(() => retirerAmi(x.id), () => { fini(); retour(fermer) })}>Retirer</button>)}>
      {quoi === '' && (
        <ul className="liste">
          <Ligne nom="Nouveau code de secours" onClick={() => setQuoi('code')} />
          <Ligne nom="Retirer le compte" ton="danger" onClick={() => setQuoi('retirer')} />
        </ul>
      )}
      {quoi === 'code' && <p className="attention">L’ancien code ne marchera plus, et tous ses téléphones seront déconnectés.</p>}
      {quoi === 'retirer' && <p className="attention">Son compte et ses données partent du serveur. Impossible de revenir en arrière. Ses séances restent sur son téléphone.</p>}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function UneInvitation({ x, fermer, fini }: { x: Amis['invitations'][number]; fermer: string; fini: () => void }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre={nomInvitation(x)} bouton="Fermer" fermer={fermer} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => annulerInvitation(x.id), () => { fini(); retour(fermer) })}>Annuler l’invitation</button>}>
      <p>Le lien ne marchera plus. Tu pourras en refaire un.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
