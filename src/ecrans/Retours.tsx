import { useCallback, useEffect, useState } from 'react'
import { AVIS_MAX, GENRES_AVIS, toutEnTexte, type AvisRecu, type GenreAvis } from '../compte/avis'
import { compterAvis, lireLesAvis, marquerLus, MESSAGES, SERVEUR, supprimerAvis, traiterAvis, useConnexion, type Raison } from '../compte/client'
import { donnerAvis } from '../compte/mes-avis'
import { dateCourte } from '../donnees/progres'
import { retour } from '../navigation'
import { envoyerTexte } from '../partager'
import { Case, defile, Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide } from './Cadre'
import { Erreur, useDemande } from './FormulaireCompte'

const GENRES = Object.entries(GENRES_AVIS) as [GenreAvis, string][]

/** Dans la barre de « Mon profil ». Sans serveur, personne ne lirait : pas de bulle. */
export const BulleAvis = () => (SERVEUR ? <Rond n="bulle" nom="Donner ton avis" vers="moi/avis" /> : undefined)

/** Fermer le panneau par mégarde ne fait pas perdre ce qu'on écrivait. */
let brouillon: { genre: GenreAvis; texte: string } = { genre: 'idee', texte: '' }

export function TonAvis() {
  const c = useConnexion()
  const [genre, setGenre] = useState(brouillon.genre), [texte, setTexte] = useState(brouillon.texte)
  const [fait, setFait] = useState<{ attend: Raison | null } | null>(null)
  const { occupe, erreur, faire } = useDemande()
  brouillon = { genre, texte }
  if (!c) return (
    <Feuille titre="Ton avis" bouton="Fermer" fermer="moi" pied={<a className="principal" href="#/moi/compte">Voir le compte</a>}>
      <p>Il faut un compte pour envoyer un avis : cela évite les messages indésirables.</p>
      <p className="petit-texte">Le compte est gratuit, sans e-mail ni mot de passe. On y entre avec l’invitation d’une personne qui en a un.</p>
    </Feuille>
  )
  if (fait) return (
    <Feuille titre="Ton avis" bouton="Fermer" fermer="moi">
      <Vide n="merci">{fait.attend === null ? 'Merci ! Ton avis est parti.' : fait.attend === 'trop-d-avis' ? `Merci ! ${MESSAGES['trop-d-avis']}` : 'Merci ! Ton avis est gardé. Il partira dès que possible.'}</Vide>
    </Feuille>
  )
  const reste = AVIS_MAX - texte.length
  const envoyer = () => void faire(async () => {
    const attend = await donnerAvis(genre, texte.trim())
    setGenre('idee')
    setTexte('')
    setFait({ attend })
  })
  return (
    <Feuille titre="Ton avis" bouton="Fermer" fermer="moi" pied={<button type="button" className="principal" disabled={!texte.trim() || occupe} onClick={envoyer}>{occupe ? 'Un instant…' : 'Envoyer'}</button>}>
      <Segments nom="Sorte d’avis" choix={GENRES} valeur={genre} choisir={setGenre} />
      <textarea className="champ-note" rows={5} maxLength={AVIS_MAX} aria-label="Ton avis" placeholder={genre === 'probleme' ? 'Que faisais-tu, et que s’est-il passé ?' : 'Écris ce que tu veux.'} value={texte} onChange={(e) => setTexte(e.target.value)} />
      {reste < 150 && <p className="petit-texte" role="status">Encore {reste} signe{reste > 1 ? 's' : ''}.</p>}
      <p className="petit-texte">Ton avis est lu par la personne qui gère l’app. N’y mets rien de médical ni de confidentiel.</p>
      <p className="petit-texte">Partent aussi ton surnom, la date et la version de l’app. Rien de ton entraînement.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/* ---- Pour la personne qui gère l'app ---- */
const ICI = 'moi/compte/avis'
/** Dans Compte, à côté de « Comptes » : combien sont nouveaux. Sans réseau, la ligne reste, sans nombre. */
export function LigneAvis() {
  const [n, setN] = useState(0)
  useEffect(() => { let la = true; compterAvis().then((x) => { if (la) setN(x) }, () => {}); return () => { la = false } }, [])
  return <Ligne nom="Avis" valeur={n ? `${n} nouveau${n > 1 ? 'x' : ''}` : undefined} vers={ICI} />
}

export function LesAvis({ page, dire }: { page: string[]; dire: (texte: string) => void }) {
  const { occupe, erreur, faire } = useDemande()
  const [l, setL] = useState<AvisRecu[] | null>(null), [filtre, setFiltre] = useState<GenreAvis | null>(null), [enleve, setEnleve] = useState(false)
  const relire = useCallback(() => faire(async () => {
    const x = await lireLesAvis()
    setL(x)
    const nouveaux = x.filter((a) => !a.lu).map((a) => a.id)
    // lus une fois affichés ; à l'écran, « nouveau » reste jusqu'à la prochaine visite
    if (nouveaux.length) await marquerLus(nouveaux)
  }), [faire])
  useEffect(() => { void relire() }, [relire])
  const vus = (l ?? []).filter((a) => !filtre || a.genre === filtre), a = l?.find((x) => x.id === page[0]), aTraiter = (l ?? []).filter((x) => !x.traite).length
  const copier = () => void envoyer(toutEnTexte(l ?? []), dire)
  return (
    <>
      <Ecran fixe titre="Avis" retour="moi/compte" classe="compact" pied={aTraiter > 0 && <button type="button" className="secondaire" onClick={copier}><Icone n="note" />Tout copier, {aTraiter} à traiter</button>}
        entete={l && l.length > 0 && <div className="puces" role="group" aria-label="Filtrer">{GENRES.map(([k, nom]) => <button type="button" key={k} aria-pressed={filtre === k} onClick={() => setFiltre(filtre === k ? null : k)}>{nom}</button>)}</div>}>
        <Erreur>{erreur}</Erreur>
        {l && !vus.length && <Vide n="bulle">{l.length ? 'Aucun avis de cette sorte.' : 'Aucun avis pour l’instant.'}</Vide>}
        {vus.length > 0 && (
          <ul className={`liste ${defile(vus.length)}`}>
            {vus.map((x) => (
              <li key={x.id}><a className={`ligne avis-recu ${x.traite ? 'traite' : ''}`} href={`#/${ICI}/${x.id}`}>
                <span className="deux-lignes"><b>{x.texte}</b><small>{!x.lu && <em>Nouveau</em>}{[GENRES_AVIS[x.genre], x.surnom, dateCourte(x.le)].join(' · ')}</small></span>
                {x.traite ? <Case oui /> : <Icone n="droite" />}
              </a></li>
            ))}
          </ul>
        )}
      </Ecran>
      {a && (
        <Feuille key={a.id} titre={enleve ? 'Supprimer cet avis ?' : GENRES_AVIS[a.genre]} bouton="Fermer" fermer={enleve ? () => setEnleve(false) : ICI}
          pied={enleve ? <button type="button" className="principal rouge" disabled={occupe} onClick={() => void faire(() => supprimerAvis(a.id), () => { setEnleve(false); setL((y) => y!.filter((x) => x.id !== a.id)); retour(ICI) })}>Supprimer</button> : undefined}>
          <p className="texte-avis">{a.texte}</p>
          <p className="petit-texte">{a.surnom}, le {dateCourte(a.le)}, version {a.version}</p>
          {!enleve && (
            <>
              <div className="groupe"><button type="button" role="checkbox" className="ligne" aria-checked={a.traite} disabled={occupe} onClick={() => void faire(() => traiterAvis(a.id, !a.traite), () => setL((y) => y!.map((x) => (x.id === a.id ? { ...x, traite: !a.traite, lu: true } : x))))}><span className="nom-ligne">Traité</span><Case oui={a.traite} /></button></div>
              <ul className="liste"><Ligne nom="Supprimer" ton="danger" onClick={() => setEnleve(true)} /></ul>
            </>
          )}
          <Erreur>{erreur}</Erreur>
        </Feuille>
      )}
    </>
  )
}
async function envoyer(texte: string, dire: (t: string) => void) {
  try {
    await navigator.clipboard.writeText(texte)
    dire('Copié. Colle-le où tu veux.')
  } catch {
    // sans presse-papiers, le menu Partager
    if (!(await envoyerTexte(texte))) dire('La copie n’a pas marché.')
  }
}
