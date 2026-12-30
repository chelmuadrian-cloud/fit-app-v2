import { useCallback, useEffect, useState } from 'react'
import { creerCle, saitFaire } from '../compte/cle'
import { codeNote, enleverCle, lireCles, nouveauSecours, type Cles, type Connexion } from '../compte/client'
import { signaler } from '../coche'
import { dateCourte } from '../donnees/progres'
import { NOM } from '../identite'
import { remplacerPar, retour } from '../navigation'
import { Ecran, Feuille, Ligne } from './Cadre'
import { CodeAffiche, Erreur, useDemande } from './FormulaireCompte'
import { Drapeau } from './Drapeau'

const COMPTE = 'moi/compte'
/** Comment on revient dans son compte : ses clés d'accès et son code de secours. */
export const ICI_CLES = `${COMPTE}/connexion`

const jour = (t: number) => new Date(t).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
const duJour = (t: number) => new Date(t).toDateString() === new Date().toDateString()
const jourCourt = (t: number) => (duJour(t) ? 'Aujourd’hui' : dateCourte(t))

export function MesCles({ c, page }: { c: Connexion; page: string[] }) {
  const { erreur, faire } = useDemande()
  const [l, setL] = useState<Cles | null>(null)
  const id = c.compte.id
  const relire = useCallback(() => faire(async () => setL(await lireCles(id))), [faire, id])
  // un code neuf ou gardé change aussi la date
  useEffect(() => { void relire() }, [relire, c.aNoter])
  const une = l?.cles.find((x) => x.id === page[0]), s = l?.secours
  return (
    <>
      <Ecran titre="Connexion" retour={COMPTE} classe="compact" pied={saitFaire() && <a className="principal" href={`#/${ICI_CLES}/cle`}>Ajouter une clé</a>}>
        <p className="petit-texte">{l?.cles.length ? 'Pour revenir, ton empreinte, ton visage ou le code du téléphone suffit.' : 'Avec une clé, ton empreinte, ton visage ou le code du téléphone suffit pour revenir. Rien à retenir.'}</p>
        {!!l?.cles.length && <ul className="liste">{l.cles.map((x) => <Ligne key={x.id} nom={duJour(x.creeLe) ? 'Clé créée aujourd’hui' : `Clé du ${dateCourte(x.creeLe)}`} valeur={x.vueLe > x.creeLe && !duJour(x.creeLe) ? `Servie ${duJour(x.vueLe) ? 'aujourd’hui' : `le ${dateCourte(x.vueLe)}`}` : undefined} vers={`${ICI_CLES}/${x.id}`} />)}</ul>}
        <ul className="liste"><Ligne nom="Code de secours" valeur={c.aNoter ? 'À garder' : c.aEnvoyer ? 'À confirmer' : s ? jourCourt(s.noteLe ?? s.creeLe) : undefined} vers={`${ICI_CLES}/code`} /></ul>
        <Erreur>{erreur}</Erreur>
      </Ecran>
      {page[0] === 'cle' && <NouvelleCle c={c} deja={l?.cles.map((x) => x.cle) ?? []} fermer={ICI_CLES} fini={() => { signaler(); retour(ICI_CLES) }} autrement={c.aNoter && !c.compte.cle ? () => remplacerPar(`${ICI_CLES}/code`) : undefined} />}
      {page[0] === 'code' && <MonCode c={c} secours={s ?? null} fermer={ICI_CLES} fini={() => retour(ICI_CLES)} />}
      {une && <UneCle key={une.id} c={c} x={une} fini={() => void relire()} />}
    </>
  )
}

type Suite = { fermer: string | (() => void); fini: () => void }
/** Juste après l'inscription, ou plus tard. Une clé refusée ou remise à plus tard ne bloque rien : le code de secours existe déjà. autrement : le garder plutôt. */
export function NouvelleCle({ c, deja, fermer, fini, autrement }: Suite & { c: Connexion; deja: string[]; autrement?: () => void }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Ta clé" bouton="Fermer" fermer={fermer} pied={<button className="principal" disabled={occupe} onClick={() => void faire(() => creerCle(c.compte, deja), fini)}>{occupe ? 'Un instant…' : 'Créer ma clé'}</button>}>
      <p>La prochaine fois, ton empreinte, ton visage ou le code du téléphone suffit pour revenir dans ton compte.</p>
      <p className="petit-texte">Ton téléphone la garde avec tes mots de passe. Ton empreinte et ton visage ne sortent jamais du téléphone.</p>
      {autrement && <button type="button" className="secondaire" disabled={occupe} onClick={autrement}>Plutôt un code à garder</button>}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function UneCle({ c, x, fini }: { c: Connexion; x: Cles['cles'][number]; fini: () => void }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Enlever cette clé ?" bouton="Annuler" fermer={ICI_CLES} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => enleverCle(c.compte.id, x.id), () => { fini(); retour(ICI_CLES) })}>Enlever</button>}>
      <p>Créée le {jour(x.creeLe)}. Elle n’ouvrira plus ton compte.</p>
      <p className="petit-texte">Tes téléphones connectés le restent. Tu peux aussi l’effacer dans les mots de passe du téléphone, à « {location.hostname} ».</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Le code à garder, d'une capture d'écran ; ensuite, le jour où la chercher. */
export function MonCode({ c, secours, fermer, fini }: Suite & { c: Connexion; secours: Cles['secours'] }) {
  const { occupe, erreur, faire } = useDemande()
  if (c.aNoter) {
    return (
      <Feuille titre="Ton code de secours" bouton="Fermer" fermer={fermer} pied={<button className="principal" disabled={occupe} onClick={() => void faire(codeNote, fini)}>C’est fait</button>}>
        <p className="attention">Fais une capture d’écran : ce code ne s’affichera plus.</p>
        <div className="a-garder"><Drapeau /><span><b>{NOM}, code de secours</b><small>{jour(Date.now())}</small></span></div>
        <CodeAffiche code={c.aNoter} />
        <p className="petit-texte">Il ouvre ton compte sur un autre téléphone.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre="Code de secours" bouton="Fermer" fermer={fermer} pied={<button className="principal" disabled={occupe} onClick={() => void faire(nouveauSecours)}>{occupe ? 'Un instant…' : c.aEnvoyer ? 'Réessayer' : 'Faire un nouveau code'}</button>}>
      {c.aEnvoyer ? <p className="attention">Ton nouveau code n’est pas encore confirmé. Réessaie avec du réseau.</p> : (
        <>
          {secours && <p>{secours.noteLe ? 'Gardé' : 'Créé'} le {jour(secours.noteLe ?? secours.creeLe)}. Regarde tes captures d’écran de ce jour-là.</p>}
          <p className="petit-texte">Introuvable ? Fais un nouveau code. L’ancien ne marchera plus, et tes autres téléphones seront déconnectés.</p>
        </>
      )}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
