import { useCallback, useEffect, useState } from 'react'
import { accepterAmis, actualiser, rejoindre, useCercle } from '../amis/cercle'
import { saitFaire } from '../compte/cle'
import { inscrire, lireConnexion, lireInvitation, MESSAGES, raison, SERVEUR, useConnexion, type Raison } from '../compte/client'
import { ACCORD_AMIS, lireCode } from '../compte/codes'
import { adresse, lienInvitation } from '../compte/invitation'
import type { Donnees } from '../donnees/base'
import { NOM } from '../identite'
import { remplacerPar } from '../navigation'
import { maintenant } from '../synchro/moteur'
import { quelTelephone } from '../telephone'
import { Ecran, Feuille, Icone } from './Cadre'
import { MonCode, NouvelleCle } from './Cles'
import { Accord, ChampSurnom } from './Compte'
import { Erreur, useDemande } from './FormulaireCompte'
import { Drapeau } from './Drapeau'
import { Installer, installee } from './Installer'

/** Un compte pas encore renommé s'appelle « Moi » : « Moi t'invite » ne voudrait rien dire. */
const nomDe = (surnom: string) => (surnom === 'Moi' ? 'Une personne' : surnom)
type De = { id: string; surnom: string }
type Etape = 'lire' | 'perdu' | 'inviter' | 'cle' | 'code' | 'fini'

/**
 * On arrive par le lien de quelqu'un : qui invite, un surnom, un compte, une clé, et on se voit.
 * L'invitation ne s'use qu'au moment où le compte est créé, ou quand on dit oui avec son compte.
 */
export function Arrivee({ code: recu, d }: { code: string; d: Donnees }) {
  const code = lireCode(recu, 'invitation'), c = useConnexion(), cercle = useCercle()
  const [etape, setEtape] = useState<Etape>('lire'), [de, setDe] = useState<De | null>(null), [pourquoi, setPourquoi] = useState<Raison>('code-inconnu')
  const [surnom, setSurnom] = useState(''), [accord, setAccord] = useState(false), [ailleurs, setAilleurs] = useState(false)
  const { occupe, erreur, faire } = useDemande()
  const lire = useCallback(async () => {
    setEtape('lire')
    try {
      // déjà connecté ? on le sait avant de proposer un compte
      if (!code || !SERVEUR) throw new Error()
      const [x] = await Promise.all([lireInvitation(code), lireConnexion()])
      setDe(x)
      setEtape('inviter')
    } catch (e) {
      setPourquoi(code && SERVEUR ? raison(e) : 'code-inconnu')
      setEtape('perdu')
    }
  }, [code])
  useEffect(() => { void lire() }, [lire])
  const ville = () => remplacerPar(c ? 'salle/amis' : 'salle')
  const tete = { titre: NOM, logo: <Drapeau />, classe: 'accueil arrivee' }
  const image = <div className="portrait"><img className="plein" src={`${import.meta.env.BASE_URL}3d/lieux/depart.webp`} alt="" /></div>

  if (etape === 'lire') return <Ecran {...tete}>{image}<p className="centre petit-texte" role="status">Un instant…</p></Ecran>
  if (etape === 'perdu') {
    const attendre = pourquoi !== 'code-inconnu'
    return (
      <Ecran {...tete} pied={attendre ? <button type="button" className="principal" onClick={() => void lire()}>Réessayer</button> : <button type="button" className="principal" onClick={ville}>{c ? 'Voir ma ville' : 'Découvrir l’app'}</button>}>
        {image}
        <h2 className="grand">{attendre ? 'Pas encore' : 'Ce lien ne marche plus'}</h2>
        <p className="centre">{attendre ? MESSAGES[pourquoi] : 'Il sert une seule fois, pendant 14 jours. Demande un nouveau lien à la personne qui t’invite.'}</p>
        {!attendre && !c && <p className="centre petit-texte">Sans compte, l’app marche en entier. Il en faut un seulement pour retrouver des personnes.</p>}
      </Ecran>
    )
  }
  const qui = de && nomDe(de.surnom), titre = <h2 className="grand">{qui ? `${qui} t’invite dans sa ville` : 'Bienvenue'}</h2>
  if (etape === 'fini') {
    const iphone = quelTelephone(navigator.userAgent, navigator.maxTouchPoints) === 'iphone'
    return (
      <Ecran {...tete} pied={<button type="button" className="principal" onClick={ville}>Voir la ville</button>}>
        {image}
        <h2 className="grand"><Icone n="fait" />C’est fait</h2>
        <p className="centre">{qui ? `${qui} et toi, vous vous voyez maintenant dans la ville.` : 'Ton compte est créé.'}</p>
        {!installee() && <Installer apres={iphone} />}
        {!d.profil && <p className="petit-texte">Tu viens de l’ancienne app ? Là-bas, « Sauvegarder ». Ici : Mon profil, « Sauvegarde », « Restaurer ».</p>}
      </Ecran>
    )
  }
  if (c && de && etape === 'inviter') {
    const moi = c.compte.id === de.id, deja = cercle?.compte === c.compte.id && cercle.amis.some((a) => a.id === de.id), accepte = (c.compte.accord ?? 1) >= ACCORD_AMIS
    if (moi || deja) {
      return (
        <Ecran {...tete} pied={<button type="button" className="principal" onClick={ville}>Voir ma ville</button>}>
          {image}
          <h2 className="grand">{moi ? 'C’est ton lien' : `Tu connais déjà ${qui}`}</h2>
          <p className="centre">{moi ? 'Envoie-le à la personne que tu invites.' : 'Vous êtes déjà dans la même ville. Ce lien peut encore servir à quelqu’un d’autre.'}</p>
        </Ecran>
      )
    }
    const dire = async () => {
      if (accepte) await actualiser(d).catch(() => {})
      else await accepterAmis(d)
      await rejoindre(code!)
    }
    return (
      <Ecran {...tete} pied={<><Erreur>{erreur}</Erreur><button type="button" className="principal" disabled={occupe || !(accepte || accord)} onClick={() => void faire(dire, () => setEtape('fini'))}>{occupe ? 'Un instant…' : 'Dire oui'}</button></>}>
        {image}
        {titre}
        <p className="centre petit-texte">Vous vous verrez tous les deux : le personnage, les trophées et les dernières séances. Tu choisis ce que tu montres.</p>
        {!accepte && <Accord oui={accord} changer={setAccord} />}
      </Ecran>
    )
  }
  return (
    <>
      <Ecran {...tete} pied={<><Erreur>{erreur}</Erreur><button type="button" className="principal" disabled={!surnom.trim() || !accord || occupe} onClick={() => void faire(async () => {
        await inscrire(code!, surnom.trim())
        void maintenant()
        void actualiser(d).catch(() => {})
      }, () => setEtape(saitFaire() ? 'cle' : 'code'))}>{occupe ? 'Un instant…' : 'Créer mon compte'}</button></>}>
        {image}
        {titre}
        <ChampSurnom valeur={surnom} changer={setSurnom} nom="Ton surnom" />
        <Accord oui={accord} changer={setAccord} />
        <button type="button" className="lien" onClick={() => setAilleurs(true)}>J’ai déjà un compte</button>
      </Ecran>
      {ailleurs && (
        <Feuille titre="Déjà un compte ?" bouton="Fermer" fermer={() => setAilleurs(false)} pied={<button type="button" className="principal" onClick={() => remplacerPar('moi/compte')}>Me connecter ici</button>}>
          <p>Si l’app est déjà sur ce téléphone, ouvre-la : Ma ville, « Inviter », « J’ai reçu un lien », puis colle-le.</p>
          <Copier texte={lienInvitation(code!, adresse())} />
          <p className="petit-texte">Sinon, connecte-toi ici, puis rouvre le lien.</p>
        </Feuille>
      )}
      {c && etape === 'cle' && <NouvelleCle c={c} deja={[]} fermer={() => setEtape('fini')} fini={() => setEtape('fini')} autrement={() => setEtape('code')} />}
      {c && etape === 'code' && <MonCode c={c} secours={null} fermer={() => setEtape('fini')} fini={() => setEtape('fini')} />}
    </>
  )
}

function Copier({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false)
  return <button type="button" className="secondaire" onClick={() => { navigator.clipboard?.writeText(texte).then(() => setCopie(true), () => {}) }}>{copie ? <><Icone n="fait" />Copié</> : 'Copier le lien'}</button>
}
