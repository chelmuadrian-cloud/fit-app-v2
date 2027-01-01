import { useCallback, useEffect, useMemo, useState } from 'react'
import { accepterAmis, actualiser, annulerInvitation, changerChoix, dejaBravo, direBravo, retirerAmi, useCercle, type Ami, type Cercle } from '../amis/cercle'
import { ESSAI } from '../identite'
import { placer, type Quelquun } from '../amis/carte'
import { preparer } from '../amis/images-carte'
import { cleDe, lookVu, maVitrine, ouVoir, quandVu, quoiVu, REPOS, reposDe, trophesDe } from '../amis/ma-vitrine'
import type { Choix, SeanceVue } from '../amis/vitrine'
import { DECOR, decorDe, lookDe, SPORT_NOM, type Look, type Lieu } from '../atelier'
import { TENUE } from '../donnees/boutique'
import { MESSAGES, raison, SERVEUR, useConnexion, useCoupe, type Connexion } from '../compte/client'
import { ACCORD_AMIS, ACCORD_SYNCHRO } from '../compte/codes'
import type { Donnees } from '../donnees/base'
import { catalogue } from '../donnees/exercices'
import { dateCourte, parDate } from '../donnees/progres'
import { SPORTS, type QuelSport } from '../donnees/sport'
import { aller, remplacerPar, retour } from '../navigation'
import { Etoiles, NiveauEtoiles } from './Boutique'
import { Bulle } from './Bulle'
import { Carte } from './Carte'
import { Case, Ecran, Feuille, Icone, Ligne, Segments, Vide } from './Cadre'
import { nomInvitation, TesDonnees } from './Compte'
import { Erreur, useDemande } from './FormulaireCompte'
import { Inviter, LienRecu } from './Inviter'
import { CADRAGES, cadrageVisage, Portrait } from './Portrait'
import { Medaille } from './Trophees'

const ICI = 'salle/amis'

/** À droite du titre de l'accueil : moi, ou ma ville. En essai, la carte reste locale. Dans le code et les adresses, la ville s'appelle toujours « amis ». */
export function Vue({ ici, d }: { ici: 'moi' | 'amis'; d: Donnees }) {
  // l'accueil est affiché, plus rien ne presse : la ville se prépare, elle s'ouvrira d'un coup
  useEffect(() => {
    if (ici !== 'moi' || (!SERVEUR && !ESSAI)) return
    const t = setTimeout(preparer, 2500)
    return () => clearTimeout(t)
  }, [ici])
  return SERVEUR || ESSAI
    ? <Segments nom="Qui regarder" choix={[['moi', 'Moi'], ['amis', 'Ma ville']]} valeur={ici} choisir={(x) => (x === ici ? undefined : x === 'amis' ? aller(ICI) : retour('salle'))} />
    : <Etoiles historique={d.historique} />
}

const enListe = (l: string[]) => (l.length < 2 ? l.join('') : l.length < 4 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : `${l.slice(0, 2).join(', ')} et ${l.length - 2} autres`)
/** « Léa et Sam te disent bravo », sur mon image, pour ma dernière séance. */
export function Bravos({ d }: { d: Donnees }) {
  const x = useCercle(), c = useConnexion(), derniere = parDate(d.historique)[0]
  if (!x || !derniere || x.compte !== c?.compte.id) return null
  const cle = cleDe(derniere.id), qui = [...new Set(x.recus.filter((b) => b.seance === cle).map((b) => b.surnom))]
  return qui.length ? <a className="bravos" href={`#/${ICI}`}><Icone n="bravo" /><span>{enListe(qui)} te {qui.length > 1 ? 'disent' : 'dit'} bravo</span></a> : null
}

/** La ville : moi, et mes amis qui ont dit oui, avec ce qu'ils ont choisi de montrer. Elle est ouverte à tous, même seul et sans compte. */
export function MesAmis({ d, page, titre }: { d: Donnees; page: string[]; titre: string }) {
  const c = useConnexion(), coupe = useCoupe(), x = useCercle(), oui = !!c && (c.compte.accord ?? 1) >= ACCORD_AMIS
  const [erreur, setErreur] = useState('')
  const relire = useCallback(() => actualiser(d).then(() => setErreur(''), (e) => setErreur(MESSAGES[raison(e)])), [d])
  useEffect(() => {
    // une fois à l'ouverture : mes séances ne changent pas sur cet écran
    if (oui) void relire()
  }, [oui])
  const cercle = oui && x?.compte === c.compte.id ? x : null
  const ami = page[0] === 'ami' && cercle?.amis.find((a) => a.id === page[1]), attente = page[0] === 'attente' && cercle?.invitations.find((i) => i.id === page[1])
  // les derniers entraînés d'abord
  const amis = useMemo(() => [...(cercle?.amis ?? [])].sort((a, b) => (b.vitrine?.dernier ?? '').localeCompare(a.vitrine?.dernier ?? '')), [cercle])
  const [centre, setCentre] = useState<{ id: string; n: number } | null>(null)
  const gens = useMemo(() => {
    const v = maVitrine(d), liste: Quelquun[] = v ? [{ id: 'moi', nom: 'Toi', vitrine: v, moi: true }] : []
    for (const a of amis) if (a.vitrine?.carte) liste.push({ id: a.id, nom: a.surnom, vitrine: a.vitrine })
    return liste
  }, [d, amis])
  const poses = useMemo(() => placer(gens, Date.now(), centre?.id), [gens, centre?.id])
  const tete = { titre, choix: 'salle/mode', action: <Vue ici="amis" d={d} /> }
  if (!c || !oui) {
    const pied = ESSAI
      ? !d.profil && <a className="principal" href="#/salle/mode">Commencer</a>
      : <a className="principal" href={`#/${ICI}/retrouver`}>Retrouver des personnes</a>
    return (
      <>
        <Ecran {...tete} fixe classe="avec-carte" pied={pied}>
          <Carte poses={poses} centre={null} ouvrir={() => aller('moi/personnage')} />
          {ESSAI && page[0] === 'portraits' && <ul className="rangee" aria-label="Exemples de cadrage">
            {(['salle', 'raquettes', 'velo'] as const).flatMap((lieu) => (['femme', 'homme'] as const).map((perso) =>
              <li key={lieu + perso}><div><Vignette lieu={lieu} look={lookDe(TENUE, perso)} /><b>{lieu === 'salle' ? 'Salle' : lieu === 'velo' ? 'Vélo' : 'Neige'}</b></div></li>
            ))}
          </ul>}
        </Ecran>
        {!ESSAI && page[0] === 'retrouver' && (c ? <Accepter d={d} c={c} /> : <SansCompte coupe={coupe} />)}
      </>
    )
  }
  return (
    <>
      <Ecran {...tete} fixe classe="avec-carte">
        <Carte poses={poses} centre={centre} ouvrir={(q) => aller(q.moi ? `${ICI}/montrer` : `${ICI}/ami/${q.id}`)} />
        <a className="rond ce-que-je-montre" href={`#/${ICI}/montrer`} aria-label="Ce que je montre"><Icone n="oeil" /></a>
        {erreur && <p role="status" className="sur-carte">{erreur}</p>}
        <ul className="rangee">
          <li><a href={`#/${ICI}/inviter`}><span className="visage plus"><Icone n="plus" /></span><b>Inviter</b></a></li>
          {amis.map((a) => <li key={a.id}>{a.vitrine?.carte ? <button type="button" onClick={() => setCentre({ id: a.id, n: Date.now() })}><Visage a={a} /><b>{a.surnom}</b><small>{court(a)}</small></button> : <a href={`#/${ICI}/ami/${a.id}`}><Visage a={a} /><b>{a.surnom}</b><small>{court(a)}</small></a>}</li>)}
          {cercle?.invitations.map((x) => <li key={x.id}><a href={`#/${ICI}/attente/${x.id}`}><span className="visage vide-visage" aria-hidden="true">{x.surnom === 'Invité' ? '?' : x.surnom.slice(0, 1).toUpperCase()}</span><b>{x.surnom === 'Invité' ? 'En attente' : x.surnom}</b><small>{x.surnom === 'Invité' ? dateCourte(x.expireLe - 14 * 86_400_000).slice(0, -3) : 'Invité'}</small></a></li>)}
          {cercle && !cercle.amis.length && !cercle.invitations.length && <li className="mot">Vous vous verrez ici dès que la personne aura dit oui.</li>}
        </ul>
      </Ecran>
      {page[0] === 'inviter' && <Inviter fermer={ICI} moi={c.compte.surnom === 'Moi'} />}
      {page[0] === 'code' && <LienRecu fermer={ICI} />}
      {cercle && page[0] === 'montrer' && <Montrer d={d} x={cercle} surnom={c.compte.surnom} />}
      {cercle && ami && <Profil key={ami.id} a={ami} x={cercle} d={d} />}
      {attente && <Attente i={attente} />}
    </>
  )
}

/** On entre par l'invitation de quelqu'un : la ville reste entre amis. */
const SansCompte = ({ coupe }: { coupe: boolean }) => (
  <Feuille titre="Retrouver des personnes" bouton="Fermer" fermer={ICI} pied={<a className="principal" href="#/moi/compte/invitation">J’ai une invitation</a>}>
    {coupe && <p className="attention">Ce téléphone a été déconnecté. Reconnecte-toi pour revenir.</p>}
    <p>Les personnes que tu connais apparaissent dans ta ville, là où elles se sont entraînées. Il faut un compte : gratuit, sans adresse ni mot de passe.</p>
    <ul className="liste"><Ligne nom="J’ai déjà un compte" vers="moi/compte" /></ul>
    <p className="petit-texte">Pas d’invitation ? Une personne qui a un compte peut t’en envoyer une. Sans compte, tout le reste marche.</p>
  </Feuille>
)

/** Ce qu'on accepte, dit en deux listes, avec le texte complet à portée. */
function Accepter({ d, c }: { d: Donnees; c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  // un compte d'avant la synchronisation accepte d'abord l'ensemble, au même endroit qu'avant
  const synchro = (c.compte.accord ?? 1) >= ACCORD_SYNCHRO
  return (
    <Feuille titre="Retrouver des personnes" bouton="Annuler" fermer={ICI} pied={synchro ? <button className="principal" disabled={occupe} onClick={() => void faire(() => accepterAmis(d), () => remplacerPar(ICI))}>{occupe ? 'Un instant…' : 'J’accepte'}</button> : <a className="principal" href="#/moi/compte/activer">Lire et activer</a>}>
      <p>Vois les personnes de ta ville s’entraîner, et elles te voient. Seulement si vous avez dit oui tous les deux.</p>
      <ul className="neuf">
        <li><Icone n="fait" />Elles voient ton personnage, tes trophées et tes cinq dernières séances.</li>
        <li className="non"><Icone n="croix" />Jamais l’endroit, les poids, tes notes, tes gênes, ton âge ni ton poids.</li>
      </ul>
      <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">Tes données</span><Icone n="bas" /></summary><div><TesDonnees /></div></details>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Sa tête, avec ses cheveux et sa couleur, dans un rond. */
export function Visage({ a }: { a: Ami }) {
  const v = a.vitrine
  if (!v) return <span className="visage vide-visage" aria-hidden="true">{a.surnom.slice(0, 1).toUpperCase()}</span>
  return <Vignette lieu={ouVoir(v).lieu} look={lookVu(v)} initiale={a.surnom.slice(0, 1).toUpperCase()} />
}

function Vignette({ lieu, look, initiale }: { lieu: Lieu; look: Look; initiale?: string }) {
  const [erreur, echec] = useState(false)
  const cadre = cadrageVisage(look.perso, lieu)
  if (!erreur) return <span className="visage"><Portrait ou={{ lieu, geste: 'droit' }} look={look} materiel={[]} cadrage={cadre} apres nom="" siErreur={() => echec(true)} /></span>
  // Sans WebGL, ne jamais attribuer à quelqu'un le visage d'un modèle d'essai.
  if (!ESSAI || initiale !== undefined) return <span className="visage vide-visage" aria-hidden="true">{initiale}</span>
  const style = ({ x, y, l }: typeof cadre) => ({ width: 100 * DECOR.l / l + '%', left: 50 - 100 * x / l + '%', top: 50 - 100 * y / l + '%' })
  const modele = look.perso === 'h' ? 'homme' : 'femme'
  return <span className="visage"><div className="portrait">
    <img className="decor" style={style(cadre)} src={decorDe(lieu)} alt="" />
    <img className="decor" style={style(cadrageVisage(look.perso, 'salle'))} src={`${import.meta.env.BASE_URL}personnages/corps-${modele}.webp`} alt="Exemple préenregistré" />
  </div></span>
}

/** Depuis quand, en un mot : « Hier », « Jeudi », « 9 jours ». */
function court(a: Ami): string {
  const v = a.vitrine, repos = v && reposDe(v)
  if (!v || repos === null) return ''
  return repos >= REPOS ? `${repos}\u00a0jours` : quandVu({ jour: v.dernier! })
}

function Profil({ a, x, d }: { a: Ami; x: Cercle; d: Donnees }) {
  const { occupe, erreur, faire } = useDemande(), [retirer, setRetirer] = useState(false)
  const v = a.vitrine, cat = catalogue(d.perso), fait = dejaBravo(x, a), derniere = v?.seances[0]
  if (retirer) {
    return (
      <Feuille titre={`Retirer ${a.surnom} ?`} bouton="Annuler" fermer={() => setRetirer(false)} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => retirerAmi(a.id), () => retour(ICI))}>Retirer</button>}>
        <p>Vous ne vous verrez plus, tous les deux. Pour revenir, il faudra une nouvelle invitation.</p>
        <Erreur>{erreur}</Erreur>
      </Feuille>
    )
  }
  const medailles = v ? trophesDe(v) : [], ou = v && ouVoir(v)
  const nomExo = (id: string) => (id === 'perso' ? 'un exercice perso' : cat.get(id)?.nom ?? 'un exercice')
  return (
    <Feuille titre={a.surnom} bouton="Fermer" fermer={ICI} pied={derniere && (
      <button className="principal" disabled={fait || occupe} onClick={() => void faire(() => direBravo(a.id, derniere.cle))}><Icone n={fait ? 'fait' : 'bravo'} />{fait ? 'Bravo envoyé' : 'Bravo'}</button>
    )}>
      {v && ou && (
        <>
          <div className="son-image">
            <Portrait ou={ou} look={lookVu(v)} materiel={v.materiel} cadrage={CADRAGES.corps} nom={`${a.surnom}, ${SPORT_NOM[ou.lieu]}`}>
              <span className="sa-bulle"><Bulle nom={a.surnom} b={v.bulle} /></span>
              <span className="ses-etoiles"><NiveauEtoiles k={v.etoiles} /></span>
            </Portrait>
          </div>
          {medailles.length > 0 && <ul className="bandeau-medailles" aria-label="Trophées">{medailles.map((t) => <li key={t.id}><Medaille t={t} /><b>{t.nom}</b></li>)}</ul>}
          {v.seances.length > 0 ? <ul className="liste ses-seances">{v.seances.map((s) => <UneSeance key={s.cle} s={s} nomExo={nomExo} />)}</ul> : <p className="petit-texte">Pas de séance à montrer.</p>}
        </>
      )}
      {!v && <Vide n="oeil">Rien à voir pour l’instant.</Vide>}
      <ul className="liste"><Ligne nom="Retirer de ma ville" ton="danger" onClick={() => setRetirer(true)} /></ul>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
function UneSeance({ s, nomExo }: { s: SeanceVue; nomExo: (id: string) => string }) {
  const salle = s.quoi === 'salle', noms = s.exos?.map(([id]) => nomExo(id)) ?? []
  return (
    <li><span className="ligne">
      <span className="badge"><Icone n={salle ? 'haltere' : Object.hasOwn(SPORTS, s.quoi) ? (s.quoi as QuelSport) : 'autre'} /></span>
      <span className="deux-lignes"><b>{quoiVu(s)}</b><small>{[quandVu(s), noms.length > 0 && enNoms(noms)].filter(Boolean).join(' · ')}</small></span>
    </span></li>
  )
}
const enNoms = (l: string[]) => (l.length > 2 ? `${l.slice(0, 2).join(', ')}, +${l.length - 2}` : l.join(', '))

function Attente({ i }: { i: Cercle['invitations'][number] }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre={nomInvitation(i)} bouton="Fermer" fermer={ICI} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => annulerInvitation(i.id), () => retour(ICI))}>Annuler l’invitation</button>}>
      <p>Le lien marche jusqu’au {dateCourte(i.expireLe)}, ou jusqu’à ce que quelqu’un s’en serve.</p>
      <p className="petit-texte">Il n’est plus affiché. Perdu ? Annule, puis invite à nouveau.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

const MONTRE: [keyof Choix, string, string][] = [['jours', 'Quand', 'Jours des séances, moments à la salle et trophées datés'], ['exercices', 'Mes exercices', 'Leur nom et le nombre de séries'], ['sports', 'Mes sports', 'Le sport, la durée et la distance'], ['carte', 'Ma place', 'La machine ou le terrain où l’on me voit']]
/** Chaque choix part tout de suite. Sans réseau, il est gardé et part à la prochaine occasion. */
function Montrer({ d, x, surnom }: { d: Donnees; x: Cercle; surnom: string }) {
  const { erreur, faire, occupe } = useDemande()
  const poser = (choix: Choix, cache: boolean) => void faire(() => changerChoix(d, choix, cache))
  return (
    <Feuille titre="Ce que je montre" fermer={ICI}>
      <div className="groupe">
        {MONTRE.map(([k, nom, aide]) => (
          <button type="button" role="checkbox" className="ligne" key={k} aria-checked={!x.cache && x.choix[k]} disabled={x.cache || occupe || x.revision < 0} onClick={() => poser({ ...x.choix, [k]: !x.choix[k] }, false)}>
            <Case oui={!x.cache && x.choix[k]} /><span className="deux-lignes"><b>{nom}</b><small>{aide}</small></span>
          </button>
        ))}
      </div>
      <div className="groupe">
        <button type="button" role="checkbox" className="ligne" aria-checked={x.cache} disabled={occupe || (x.cache && x.revision < 0)} onClick={() => poser(x.choix, !x.cache)}><Case oui={x.cache} /><span className="deux-lignes"><b>Me cacher</b><small>Les personnes de ma ville ne voient plus que mon surnom</small></span></button>
      </div>
      <ul className="liste"><Ligne nom="Mon surnom" valeur={surnom} vers="moi/compte/surnom" /></ul>
      {x.enAttente && <p role="status">Choix en attente de connexion. Le changement ne sera effectif qu’après confirmation du serveur.</p>}
      <p className="petit-texte">Ces choix s’appliquent à tous tes appareils. Décoche « Me cacher » pour réactiver le partage.</p>
      <p className="petit-texte">Jamais montrés : l’endroit, les poids d’une séance, tes notes, tes gênes, ton âge et ton poids.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
