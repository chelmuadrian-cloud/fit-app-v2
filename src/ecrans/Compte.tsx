import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  annulerInvitation, codeNote, connecter, exporterCompte, inscrire, inviter, lireAmis, MESSAGES, nouveauSecours, oublier, raison, retirerAmi, secoursAmi, supprimerCompte, useConnexion, useCoupe, type Amis, type Connexion,
} from '../compte/client'
import { ecrireCode, lireCode, LONGUEUR, nettoyer, nouveauCode, SURNOM_MAX, type Genre } from '../compte/codes'
import { dateCourte } from '../donnees/progres'
import { MARQUE } from '../identite'
import { aller, remplacerPar, retour } from '../navigation'
import { donner } from '../partager'
import { Case, Ecran, Feuille, Icone, Ligne, Rond, Vide } from './Cadre'

const ICI = 'moi/compte'

/** Une demande au serveur : le bouton attend, l'erreur s'écrit. */
function useDemande() {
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
const Erreur = ({ children }: { children: string }) => <p role="alert" className="erreur">{children}</p>

/** Le compte est facultatif : on y entre par une invitation ou un code de secours. */
export function Compte({ page }: { page: string[] }) {
  const c = useConnexion()
  if (c?.compte.admin && page[0] === 'amis') return <EcranAmis page={page.slice(1)} />
  return (
    <>
      <Ecran titre="Compte" retour="moi" classe="compact">{c ? <Connecte c={c} /> : <Dehors />}</Ecran>
      {page[0] === 'donnees' && <Feuille titre="Tes données" fermer={ICI}><TesDonnees /></Feuille>}
      {!c && page[0] === 'invitation' && <Entrer key="i" genre="invitation" titre="Mon invitation" bouton="Créer mon compte" envoyer={inscrire} />}
      {!c && page[0] === 'secours' && <Entrer key="s" genre="secours" titre="Mon code de secours" bouton="Me connecter" envoyer={connecter} />}
      {c && page[0] === 'code' && <MonCode c={c} />}
      {c && page[0] === 'quitter' && <Quitter c={c} />}
      {c && page[0] === 'supprimer' && <Supprimer />}
    </>
  )
}

const Dehors = () => (
  <>
    {useCoupe() ? <p className="attention">Ce téléphone a été déconnecté. Entre ton code de secours pour revenir. Tes séances sont toujours là.</p>
      : <p className="petit-texte">Facultatif : l’app marche pareil sans compte. Tes séances restent sur ce téléphone.</p>}
    <ul className="liste">
      <Ligne nom="J’ai une invitation" vers={`${ICI}/invitation`} />
      <Ligne nom="J’ai un code de secours" vers={`${ICI}/secours`} />
    </ul>
    <ul className="liste"><Ligne nom="Tes données" vers={`${ICI}/donnees`} /></ul>
  </>
)

function Connecte({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  const exporter = async () => {
    const d = new Date(), n = (x: number) => String(x).padStart(2, '0')
    await donner(new File([JSON.stringify(await exporterCompte(), null, 2)], `${MARQUE}-compte-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.json`, { type: 'application/json' }))
  }
  return (
    <>
      <ul className="liste">
        <li><span className="ligne"><span>Surnom</span><em>{c.compte.surnom}</em></span></li>
        <Ligne nom="Code de secours" valeur={c.aNoter ? 'À noter' : c.aEnvoyer ? 'À confirmer' : undefined} vers={`${ICI}/code`} />
        {c.compte.admin && <Ligne nom="Amis" vers={`${ICI}/amis`} />}
      </ul>
      <ul className="liste">
        <Ligne nom="Tes données" vers={`${ICI}/donnees`} />
        <Ligne nom="Exporter mon compte" onClick={() => { if (!occupe) void faire(exporter) }} />
      </ul>
      <ul className="liste">
        <Ligne nom="Me déconnecter" vers={`${ICI}/quitter`} />
        <Ligne nom="Supprimer mon compte" ton="danger" vers={`${ICI}/supprimer`} />
      </ul>
      <Erreur>{erreur}</Erreur>
      <p className="petit-texte">Tes séances restent sur ce téléphone pour le moment. Continue à les sauvegarder dans Moi.</p>
    </>
  )
}

/* ---- Les codes ---- */
function ChampCode({ genre, valeur, changer }: { genre: Genre; valeur: string; changer: (x: string) => void }) {
  // le code de secours est long : deux lignes, coupées à un tiret, pour le voir en entier sur un petit écran
  return (
    <textarea className="nom code" rows={genre === 'secours' ? 2 : 1} aria-label="Code" placeholder={ecrireCode('·'.repeat(LONGUEUR[genre]))} value={valeur} maxLength={60} autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done"
      onChange={(e) => {
        const x = e.target
        // les tirets s'ajoutent tout seuls, sauf quand on corrige au milieu
        changer(x.selectionStart === x.value.length && x.value.length > valeur.length ? ecrireCode(nettoyer(x.value).slice(0, LONGUEUR[genre])) : x.value.toUpperCase())
      }}
      onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); e.currentTarget.blur() }} />
  )
}
/** Un code en grand, par groupes de quatre. */
function CodeAffiche({ code }: { code: string }) {
  const [copie, setCopie] = useState(false)
  const texte = ecrireCode(code)
  return (
    <>
      <p className={`code-affiche ${code.length > 16 ? 'long' : ''}`} aria-label={texte}>{texte.split('-').map((x, i) => <span key={i}>{x}</span>)}</p>
      <button type="button" className="secondaire" onClick={() => { navigator.clipboard?.writeText(texte).then(() => setCopie(true), () => {}) }}>{copie ? <><Icone n="fait" />Copié</> : 'Copier'}</button>
    </>
  )
}

function Entrer({ genre, titre, bouton, envoyer }: { genre: Genre; titre: string; bouton: string; envoyer: (code: string) => Promise<void> }) {
  const [texte, setTexte] = useState('')
  const [accord, setAccord] = useState(genre === 'secours')
  const { occupe, erreur, faire } = useDemande()
  const code = lireCode(texte, genre)
  return (
    <Feuille titre={titre} bouton="Annuler" fermer={ICI} pied={(
      <button className="principal" disabled={!code || !accord || occupe} onClick={() => void faire(() => envoyer(code!), () => (genre === 'invitation' ? remplacerPar(`${ICI}/code`) : retour(ICI)))}>{occupe ? 'Un instant…' : bouton}</button>
    )}>
      <ChampCode genre={genre} valeur={texte} changer={setTexte} />
      {genre === 'invitation' && (
        <>
          <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">Tes données</span><Icone n="bas" /></summary><div><TesDonnees /></div></details>
          <button type="button" role="checkbox" aria-checked={accord} className="ligne accord" onClick={() => setAccord(!accord)}><Case oui={accord} /><span className="nom-ligne">J’ai lu « Tes données » et je suis d’accord</span></button>
        </>
      )}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Le code à noter, ou de quoi en refaire un. */
function MonCode({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  if (c.aNoter) {
    return (
      <Feuille titre="Ton code de secours" bouton="Fermer" fermer={ICI} pied={<button className="principal" disabled={occupe} onClick={() => void faire(codeNote, () => retour(ICI))}>C’est noté</button>}>
        <CodeAffiche code={c.aNoter} />
        <p className="attention">Garde-le ailleurs que sur ce téléphone. Il ne s’affichera plus.</p>
        <p className="petit-texte">Il te connecte sur un autre téléphone. Qui a ce code a ton compte.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre="Code de secours" bouton="Fermer" fermer={ICI} pied={<button className="principal" disabled={occupe} onClick={() => void faire(nouveauSecours)}>{occupe ? 'Un instant…' : c.aEnvoyer ? 'Réessayer' : 'Faire un nouveau code'}</button>}>
      {c.aEnvoyer
        ? <p className="attention">Ton nouveau code n’est pas encore confirmé. Réessaie avec du réseau.</p>
        : <p>L’ancien ne marchera plus, et tes autres téléphones seront déconnectés.</p>}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Sans le code de secours, on ne revient pas : s'il n'est pas noté, on le montre d'abord. */
function Quitter({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Me déconnecter ?" bouton="Annuler" fermer={ICI} pied={c.aNoter
      ? <button className="principal" onClick={() => remplacerPar(`${ICI}/code`)}>Noter mon code d’abord</button>
      : <button className="principal rouge" disabled={occupe} onClick={() => void faire(oublier, () => retour(ICI))}>Me déconnecter</button>}>
      <p className="attention">Il te faudra ton code de secours pour revenir.</p>
      <p className="petit-texte">Tes séances restent sur ce téléphone.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Supprimer() {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Supprimer mon compte ?" bouton="Annuler" fermer={ICI} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(supprimerCompte, () => retour(ICI))}>Supprimer</button>}>
      <p className="attention">Ton compte et ses données partent du serveur. Impossible de revenir en arrière.</p>
      <p className="petit-texte">Tes séances restent sur ce téléphone.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Ce que la personne accepte. Si ce texte change vraiment, augmenter ACCORD dans codes.ts. */
function TesDonnees() {
  const p = (titre: string, texte: ReactNode) => <div><h3>{titre}</h3><p>{texte}</p></div>
  return (
    <div className="tes-donnees">
      {p('Ce qui est gardé', 'Ton surnom, choisi par la personne qui t’a invité, les dates de création et d’accord, et tes téléphones connectés avec leurs dates. De tes codes, seulement une empreinte illisible. Ni e-mail, ni nom, ni séance.')}
      {p('Après un code faux', 'Une empreinte de ton adresse internet, effacée sous deux jours.')}
      {p('Où', 'Chez Cloudflare. La base est dans l’Union européenne ; les demandes passent par leur réseau, qui est mondial.')}
      {p('Pourquoi', 'Te reconnaître sur tes téléphones. Ni publicité, ni statistiques, ni partage.')}
      {p('Qui peut voir', 'Toi, et la personne qui gère l’app : elle voit ton surnom, tes dates et ton nombre de téléphones, et peut techniquement lire toute la base.')}
      {p('Partir', 'Dans Compte, tu peux exporter ou supprimer à tout moment. Tout part aussitôt, sauf l’historique technique de la base, gardé 7 jours.')}
    </div>
  )
}

/* ---- Les amis ---- */
function EcranAmis({ page }: { page: string[] }) {
  const { erreur, faire } = useDemande()
  const [l, setL] = useState<Amis | null>(null)
  const relire = useCallback(() => faire(async () => setL(await lireAmis())), [faire])
  useEffect(() => { void relire() }, [relire])
  const racine = `${ICI}/amis`
  const compte = l?.comptes.find((x) => x.id === page[0]), invitation = l?.invitations.find((x) => x.id === page[0])
  return (
    <>
      <Ecran titre="Amis" retour={ICI} classe="compact" action={<Rond n="plus" nom="Inviter" vers={`${racine}/inviter`} ton="fort" />}>
        <Erreur>{erreur}</Erreur>
        {l && !l.comptes.length && !l.invitations.length && <Vide n="partager" action={<button className="secondaire" onClick={() => aller(`${racine}/inviter`)}>Inviter</button>}>Personne pour l’instant.</Vide>}
        {!!l?.comptes.length && <ul className="liste">{l.comptes.map((x) => <Ligne key={x.id} nom={x.surnom} valeur={x.appareils ? `${x.appareils} téléphone${x.appareils > 1 ? 's' : ''}` : 'Déconnecté'} vers={`${racine}/${x.id}`} />)}</ul>}
        {!!l?.invitations.length && <><h2>Invitations en attente</h2><ul className="liste">{l.invitations.map((x) => <Ligne key={x.id} nom={x.surnom} valeur={`Jusqu’au ${dateCourte(x.expireLe)}`} vers={`${racine}/${x.id}`} />)}</ul></>}
      </Ecran>
      {page[0] === 'inviter' && <Inviter fermer={racine} fini={() => void relire()} />}
      {compte && <UnAmi key={compte.id} x={compte} fermer={racine} fini={() => void relire()} />}
      {invitation && <UneInvitation key={invitation.id} x={invitation} fermer={racine} fini={() => void relire()} />}
    </>
  )
}

function Inviter({ fermer, fini }: { fermer: string; fini: () => void }) {
  const [surnom, setSurnom] = useState('')
  const [fait, setFait] = useState(false)
  // le même code repart si la réponse s'est perdue
  const code = useRef(nouveauCode('invitation'))
  const { occupe, erreur, faire } = useDemande()
  if (fait) {
    return (
      <Feuille titre={`Pour ${surnom.trim()}`} fermer={fermer}>
        <CodeAffiche code={code.current} />
        <p className="attention">Envoie-lui ce code : il ne s’affichera plus. Il sert une fois, pendant 14 jours.</p>
        <p className="petit-texte">Dans l’app : Moi, Compte, « J’ai une invitation ».</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre="Inviter" bouton="Annuler" fermer={fermer} pied={<button className="principal" disabled={!surnom.trim() || occupe} onClick={() => void faire(() => inviter(surnom.trim(), code.current), () => { setFait(true); fini() })}>{occupe ? 'Un instant…' : 'Créer le code'}</button>}>
      <input className="nom" placeholder="Surnom" aria-label="Surnom" value={surnom} maxLength={SURNOM_MAX} autoComplete="off" enterKeyHint="done" onChange={(e) => setSurnom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <p className="petit-texte">Pour le reconnaître. Un prénom ou un surnom suffit.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function UnAmi({ x, fermer, fini }: { x: Amis['comptes'][number]; fermer: string; fini: () => void }) {
  const [quoi, setQuoi] = useState<'' | 'code' | 'retirer' | 'fait'>('')
  const code = useRef(nouveauCode('secours'))
  const { occupe, erreur, faire } = useDemande()
  if (quoi === 'fait') {
    return (
      <Feuille titre={`Pour ${x.surnom}`} fermer={fermer}>
        <CodeAffiche code={code.current} />
        <p className="attention">Envoie-lui ce code : il ne s’affichera plus.</p>
        <p className="petit-texte">Dans l’app : Moi, Compte, « J’ai un code de secours ».</p>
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
    <Feuille titre={x.surnom} bouton="Fermer" fermer={fermer} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => annulerInvitation(x.id), () => { fini(); retour(fermer) })}>Annuler l’invitation</button>}>
      <p>Son code ne marchera plus. Tu pourras en refaire un.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
