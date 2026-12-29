import { useEffect, useState } from 'react'
import { lireSoutien, poserSoutien, useConnexion } from '../compte/client'
import { ecrireNumero, lireNumero } from '../compte/soutien'
import { retour } from '../navigation'
import { Feuille, Icone, Ligne } from './Cadre'
import { Erreur, useDemande } from './Compte'

/** Le numéro, demandé une fois par ouverture de l'app et par compte. Il ne se garde pas sur le téléphone : ce n'est pas le nôtre. */
let connu: { compte: string; numero: string | null } | null = null
export function useSoutien(): { numero: string | null; admin: boolean; changer: (n: string | null) => void } | null {
  const c = useConnexion(), id = c?.compte.id
  const [x, setX] = useState(connu)
  useEffect(() => {
    if (!id || connu?.compte === id) return
    let la = true
    lireSoutien().then((r) => { connu = { compte: id, numero: r.numero }; if (la) setX(connu) }, () => {})
    return () => { la = false }
  }, [id])
  if (!c || !x || x.compte !== id) return null
  return { numero: x.numero, admin: c.compte.admin, changer: (numero) => { connu = { compte: c.compte.id, numero }; setX(connu) } }
}

type S = NonNullable<ReturnType<typeof useSoutien>>
/** Tout en bas de « Mon profil ». Rien ne s'affiche tant qu'il n'y a pas de numéro, sauf pour la personne qui doit l'écrire. */
export const LigneSoutien = ({ s }: { s: S | null }) => (s && (s.numero || s.admin) ? <ul className="liste"><Ligne nom="Soutenir l’app" tete={<Icone n="merci" />} valeur={s.numero ? undefined : 'À remplir'} vers={s.numero ? 'moi/soutenir' : 'moi/soutenir/numero'} /></ul> : null)

export function Soutenir({ s, page }: { s: S; page?: string }) {
  const [copie, setCopie] = useState(false)
  if (s.admin && page === 'numero') return <MonNumero s={s} />
  if (!s.numero) return null
  const numero = ecrireNumero(s.numero)
  return (
    <Feuille titre="Soutenir l’app" bouton="Fermer" fermer="moi" pied={<button className="principal" onClick={() => { navigator.clipboard?.writeText(numero).then(() => setCopie(true), () => {}) }}>{copie && <Icone n="fait" />}{copie ? 'Numéro copié' : 'Copier le numéro'}</button>}>
      <p className="centre">Merci d’utiliser l’app. Si tu veux aider à la faire vivre, un petit geste par TWINT suffit.</p>
      <p className="numero">{numero}</p>
      <ol className="pas-a-pas"><li>Copie le numéro.</li><li>Ouvre TWINT, touche « Envoyer ».</li><li>Colle le numéro et choisis le montant.</li></ol>
      <p className="centre petit-texte" role="status">{copie ? 'Merci pour ton geste !' : 'C’est libre, et rien ne change dans l’app.'}</p>
      {s.admin && <ul className="liste"><Ligne nom="Changer mon numéro" vers="moi/soutenir/numero" /></ul>}
    </Feuille>
  )
}
function MonNumero({ s }: { s: S }) {
  const [texte, setTexte] = useState(s.numero ? ecrireNumero(s.numero) : ''), n = lireNumero(texte)
  const { occupe, erreur, faire } = useDemande()
  const poser = (x: string | null) => void faire(async () => s.changer((await poserSoutien(x)).numero), () => retour('moi'))
  return (
    <Feuille titre="Mon numéro TWINT" bouton="Annuler" fermer="moi" pied={<button className="principal" disabled={!n || n === s.numero || occupe} onClick={() => poser(n)}>{occupe ? 'Un instant…' : 'Montrer ce numéro'}</button>}>
      <input className="nom" type="tel" inputMode="tel" autoComplete="off" placeholder="079 000 00 00" aria-label="Mon numéro" value={texte} maxLength={24} onChange={(e) => setTexte(e.target.value)} />
      <p className="petit-texte">Seules les personnes qui ont un compte le voient, dans Mon profil. Il est gardé sur le serveur, jamais dans le code de l’app.</p>
      {s.numero && <ul className="liste"><Ligne nom="Ne plus le montrer" ton="danger" onClick={() => { if (!occupe) poser(null) }} /></ul>}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
