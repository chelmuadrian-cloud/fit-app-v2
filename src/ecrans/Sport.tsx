import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { gains, REFUS, solde } from '../donnees/boutique'
import { PERSONNAGES, profilRapide, type Profil } from '../donnees/profil'
import { dateCourte, parDate, resumeSeance, texteDate } from '../donnees/progres'
import { texteDistance, texteNombre, type SeanceFaite } from '../donnees/seance'
import { court, debutJour, dernierJour, enDate, jourDe, JOURS_SEMAINE, lireDate, lundi, numeroJour, plusJours, texteJour, texteJourCourt, texteJours } from '../donnees/semaine'
import {
  aConfirmer, changerRendezVous, corrigerSport, dejaPrevu, deplacerSport, enleverRendezVous, enleverSport, GENRES, journeeSport, joursDuSport, joursSport, mesSports, MINUTES, minutesSport, moisSport, nomComplet, noterSport, parSemaine, parSport, passer, poserDate, poserRendezVous,
  premiereFois, prochainSport, rendezVous, sansDistance, seDemande, semaineSport, sportDe, SPORTS, sportsPersonnels, texteMinutes, TITRE_MAX, trouverSport, type Genre, type JourSport, type MonSport, type PrevuSport, type QuelSport, type UnSport,
} from '../donnees/sport'
import { trophees } from '../donnees/trophees'
import { signaler } from '../coche'
import { aller, origineSeance, provenance, remplacerPar, retour } from '../navigation'
import { Vue } from './Amis'
import { useChoix, Ecran, Feuille, Icone, Rond, Segments, Vide, type Trace } from './Cadre'
import { useHauteur } from './Graphique'
import { BandeSemaine, MoisCommun, sallePrevue, frequence, Jours, majuscule, Marques, PanneauDeplacer, type JourBande, type MoisDe } from './Semaine'
import { Moi } from './Salle'
import { Nombre } from './Nombre'
import { Ressentis } from './Seance'

type Ecrire = (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void
type Props = { d: Donnees; page: string[]; ecrire: Ecrire }
const BASE = import.meta.env.BASE_URL

/** « aujourd'hui », « hier », puis le jour de la semaine, puis la date. */
export function quand(le: number, t = Date.now()): string {
  const n = Math.round((debutJour(t) - debutJour(le)) / 86_400_000)
  return n <= 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : n < 7 ? majuscule(JOURS_SEMAINE[numeroJour(le)]) : dateCourte(le)
}

/** Une séance de sport sur une ligne. */
const LigneSport = ({ f, vers }: { f: SeanceFaite; vers: string }) => (
  <li><a className="ligne" href={`#/${vers}`}><span className="badge"><Icone n={f.sport!.quoi} /></span><span className="deux-lignes"><b>{nomComplet(f.sport!)}</b><small>{quand(f.debut)}{f.sport!.metres ? `, ${texteDistance(f.sport!.metres)}` : ''}</small></span><em>{texteMinutes(f.sport!.minutes)}</em></a></li>
)

const iconeDe = (f: SeanceFaite): Trace => f.sport?.quoi ?? 'haltere', nomDe = (f: SeanceFaite) => (f.sport ? nomComplet(f.sport) : f.nom)
/** Ce que montre chaque jour : le symbole du sport, dans un rond plein quand c'est fait. La salle compte aussi. */
const enBande = (l: JourSport[]): JourBande[] => l.map((j) => {
  const l = [...j.faites.map((f) => ({ n: iconeDe(f), fait: true })), ...j.prevues.map((c) => ({ n: c.sport.quoi as Trace }))]
  return {
    fini: j.faites.length > 0 && !j.prevues.length, manque: false, libre: !l.length,
    dit: [...j.faites.map((f) => `${nomDe(f)} fait`), ...j.prevues.map((c) => nomComplet(c.sport))].join(', '),
    dessin: <Marques l={l} />,
  }
})
/** Un jour vide s'ouvre directement sur « Ajouter » ; sinon, sur ce qu'il contient. */
const ouvrirJour = (d: Donnees, base: string, jour: number) => {
  const j = journeeSport(d.sport, d.historique, jour)
  return `${base}/${j.faites.length || j.prevues.length || (base.endsWith('/mois') && sallePrevue(d, jour).length) || jour > dernierJour(Date.now()) ? 'jour' : 'noter'}/${enDate(jour)}`
}

/** L'accueil de « Mon sport » : l'image, la semaine, et un seul bouton. Toucher un jour en montre le détail, toucher le détail l'ouvre. */
export function AccueilSport({ d, page, ecrire }: Props) {
  const t = Date.now(), ce = debutJour(t), m = d.sport, h = d.historique
  const [jour, setJour] = useChoix('jour', ce)
  const gagnes = trophees(h, d.buts), semaine = lundi(jour)
  const jours = semaineSport(m, h, jour), j = jours[numeroJour(jour)], n = j.faites.length + j.prevues.length
  // aujourd'hui, on demande aussi pour les jours d'avant ; un autre jour, seulement pour lui
  const a = jour === ce ? aConfirmer(m, h, t) : seDemande(jour, t) && j.prevues[0] ? { c: j.prevues[0], jour } : null
  const suivant = jour === ce && !n ? prochainSport(m, t) : null
  if (page[0] === 'mois') return <MoisDeSport d={d} ecrire={ecrire} retour="salle" suite={page.slice(1)} />
  return (
    <>
      <Ecran titre="Mon sport" choix="salle/mode" classe="accueil" action={<Vue ici="moi" d={d} />} pied={<a className="principal" href={`#/salle/noter${jour === ce ? '' : `/${enDate(jour)}`}`}>Ajouter une séance</a>}>
        <Moi d={d} accueil />
        <section className="plan plan-sport">
          <BandeSemaine semaine={semaine} choisi={jour} toucher={setJour} changerSemaine={(l) => setJour(l === lundi(t) ? ce : l)} jours={enBande(jours)} mois="salle/mois" />
          <div className="plan-bas">
            {a ? (
              <div className="a-confirmer">
                <a href={`#/salle/jour/${enDate(a.jour)}`}><span className="badge petit"><Icone n={a.c.sport.quoi} /></span><span className="deux-lignes"><b>{nomComplet(a.c.sport)}</b><small>{quand(a.jour)}, {texteMinutes(a.c.sport.minutes)}</small></span></a>
                <button onClick={() => ecrire({ sport: passer(m, a.c, t) }, { texte: 'Pas fait.', refaire: { sport: m } })}>Pas fait</button>
                <button className="oui" onClick={() => { const f = noterSport(sansDistance(a.c.sport), a.jour, t, joursSport(m, a.jour)); ecrire({ seances: [f] }, { texte: `${nomComplet(f.sport!)} : noté.`, refaire: { supprimer: [f.id] } }) }}>Fait</button>
              </div>
            ) : (
              <a href={`#/${ouvrirJour(d, 'salle', suivant?.jour ?? jour)}`} aria-live="polite">
                <span className="plan-jour">{suivant ? `Prochaine fois : ${texteJourCourt(suivant.jour)}` : jour === ce ? 'Aujourd’hui' : majuscule(texteJour(jour, t))}{n > 2 && `, et ${n - 2} de plus`}</span>
                <span className="plan-quoi">
                  {suivant ? <UneLigne n={suivant.c.sport.quoi} nom={nomComplet(suivant.c.sport)} detail={texteMinutes(suivant.c.sport.minutes)} />
                    : n ? [...j.prevues.map((c) => <UneLigne key={c.id} n={c.sport.quoi} nom={nomComplet(c.sport)} detail={texteMinutes(c.sport.minutes)} />), ...j.faites.map((f) => <UneLigne key={f.id} n={iconeDe(f)} nom={nomDe(f)} fait />)].slice(0, 2)
                      : <b>{jour < ce ? 'Rien ce jour-là' : 'Rien de prévu'}</b>}
                </span>
                <Icone n="droite" />
              </a>
            )}
          </div>
        </section>
        <div className="deux">
          <a className="tuile" href="#/salle/boutique"><Icone n="sac" /><span><b>Boutique</b><small>{texteNombre(solde(h, d.boutique))} points</small></span></a>
          <a className="tuile" href="#/salle/trophees"><Icone n="coupe" /><span><b>Trophées</b><small>{gagnes.filter((x) => x.le).length} sur {gagnes.length}</small></span></a>
        </div>
      </Ecran>
      <Panneaux d={d} ecrire={ecrire} base="salle" suite={page} />
    </>
  )
}
const UneLigne = ({ n, nom, detail, fait }: { n: Trace; nom: string; detail?: string; fait?: boolean }) => <span><i className="badge petit"><Icone n={n} /></i><b>{nom}</b>{fait ? <em className="fini">fait</em> : <small>{detail}</small>}</span>

/* ---- Un jour du calendrier ---- */
/** Les panneaux du calendrier, les mêmes depuis l'accueil, « Séances » et le mois. base : l'écran d'où ils s'ouvrent. suite : la fin de l'adresse. */
function Panneaux({ d, ecrire, base, suite }: { d: Donnees; ecrire: Ecrire; base: string; suite: string[] }) {
  const [quoi, a, ...reste] = suite, date = lireDate(a)
  if (quoi === 'noter') return <Noter key={a} d={d} ecrire={ecrire} fermer={base} depuis={date ? jourDe(date) : undefined} />
  if (quoi === 'jour' && date) return <UnJourDeSport d={d} ecrire={ecrire} base={base} date={date} suite={reste} />
  return null
}

/** Ce qui est fait ou prévu ce jour-là, et de quoi en ajouter. */
function UnJourDeSport({ d, ecrire, base, date, suite: [id, action] }: { d: Donnees; ecrire: Ecrire; base: string; date: string; suite: string[] }) {
  const m = d.sport, t = Date.now(), jour = jourDe(date), ici = `${base}/jour/${date}`, x = id ? trouverSport(m, jour, id) : undefined
  if (x && (action === 'deplacer' || action === 'toutes')) {
    const toutes = action === 'toutes'
    return <PanneauDeplacer nom={nomComplet(x.sport)} x={x} toutes={toutes} fermer={`${ici}/${x.id}`} mois={moisDe(d)} pris={joursDuSport(m, x.sport)} deja={(j) => dejaPrevu(m, x.sport, j)} poser={(j) => { ecrire({ sport: deplacerSport(m, x, j, toutes, t) }); retour(base) }} />
  }
  if (x) return <UnPrevu key={x.id} m={m} x={x} ecrire={ecrire} base={base} ici={ici} />
  const { faites, prevues } = journeeSport(m, d.historique, jour)
  const salle = base.endsWith('/mois') ? sallePrevue(d, jour) : []
  return (
    <Feuille titre={majuscule(texteJour(jour, t))} bouton="Fermer" fermer={base} pied={jour <= dernierJour(t) && <a className="principal" href={`#/${base}/noter/${date}`}>Ajouter une séance</a>}>
      {faites.length + prevues.length + salle.length > 0 ? (
        <ul className="liste">
          {salle.map(({ id, nom }) => <li key={id}><span className="ligne"><Icone n="haltere" /><span className="deux-lignes"><b>{nom}</b><small>Prévu dans Ma salle</small></span></span></li>)}
          {prevues.map((c) => <li key={c.id}><a className="ligne" href={`#/${ici}/${c.id}`}><span className="badge"><Icone n={c.sport.quoi} /></span><span className="deux-lignes"><b>{nomComplet(c.sport)}</b><small>{frequence(c)}, {texteMinutes(c.sport.minutes)}</small></span><Icone n="droite" /></a></li>)}
          {faites.map((f) => <li key={f.id}><a className="ligne" href={`#/progres/seance/${f.id}`}><span className="badge"><Icone n={iconeDe(f)} /></span><span className="deux-lignes"><b>{nomDe(f)}</b>{f.sport && <small>{texteMinutes(f.sport.minutes)}</small>}</span><em>fait</em><Icone n="droite" /></a></li>)}
        </ul>
      ) : <Vide n="calendrier">{jour > dernierJour(t) ? 'Trop loin pour prévoir' : jour < debutJour(t) ? 'Rien ce jour-là' : 'Rien de prévu'}</Vide>}
    </Feuille>
  )
}

/** Une séance prévue : la déplacer ou l'enlever, ce jour-là ou toutes les semaines. Ce qui est déjà fait n'est jamais touché. */
function UnPrevu({ m, x, ecrire, base, ici }: { m: MonSport; x: PrevuSport; ecrire: Ecrire; base: string; ici: string }) {
  const [toutes, setToutes] = useState(false)
  const t = Date.now(), nom = nomComplet(x.sport)
  return (
    <Feuille titre={nom} fermer={ici}>
      <p className="petit-texte">{majuscule(texteJour(x.t, t))}, {frequence(x).toLowerCase()}, {texteMinutes(x.sport.minutes)}</p>
      {!x.une && <Segments nom="Ce qui change" valeur={toutes ? 'toutes' : 'une'} choix={[['une', 'Seulement ce jour'], ['toutes', 'Toutes les semaines']]} choisir={(y) => setToutes(y === 'toutes')} />}
      <div className="deux">
        <button type="button" className="secondaire" onClick={() => aller(`${ici}/${x.id}/${toutes ? 'toutes' : 'deplacer'}`)}><Icone n="calendrier" />Déplacer</button>
        <button type="button" className="secondaire danger" onClick={() => { ecrire({ sport: enleverSport(m, x, toutes, t) }, { texte: `${nom} : enlevé.`, refaire: { sport: m } }); retour(base) }}><Icone n="poubelle" />Enlever</button>
      </div>
    </Feuille>
  )
}
/** Le mois, depuis l'accueil ou depuis « Séances ». retour : l'écran d'où l'on vient. */
const MoisDeSport = ({ d, ecrire, retour: ou, suite }: { d: Donnees; ecrire: Ecrire; retour: string; suite: string[] }) => (
  <>
    <Ecran titre="Mois" classe="mois-commun" retour={ou}><MoisCommun d={d} depart={lireDate(suite[1]) ? jourDe(suite[1]) : Date.now()} toucher={(j) => aller(ouvrirJour(d, `${ou}/mois`, j))} /></Ecran>
    <Panneaux d={d} ecrire={ecrire} base={`${ou}/mois`} suite={suite} />
  </>
)
const moisDe = (d: Donnees): MoisDe => (annee, mois) => moisSport(d.sport, d.historique, annee, mois)

/* ---- Choisir ---- */
/** Deux rangées qu'on balaie de côté : la case du bord est coupée, on voit qu'il y a une suite. Mes sports d'abord. */
export function GrilleSports({ historique, choisi, choisir }: { historique: SeanceFaite[]; choisi: QuelSport | null; choisir: (x: QuelSport) => void }) {
  // l'ordre ne bouge pas pendant qu'on choisit
  const [liste] = useState(() => mesSports(historique))
  const cadre = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const c = cadre.current!, x = c.querySelector<HTMLElement>('[aria-pressed=true]')
    // le sport choisi est visible dès l'ouverture
    if (x && x.offsetLeft + x.offsetWidth > c.clientWidth - 8) c.scrollLeft = x.offsetLeft - (c.clientWidth - x.offsetWidth) / 2
  }, [])
  return <div className="sports" role="group" aria-label="Sport" ref={cadre}>{liste.map((k) => <button type="button" key={k} aria-pressed={k === choisi} onClick={() => choisir(k)}><Icone n={k} />{SPORTS[k].nom}</button>)}</div>
}

/** « Ma salle » ou « Mon sport » : le même compte, on change quand on veut. */
export function ChoisirMode({ d, ecrire }: { d: Donnees; ecrire: Ecrire }) {
  const actif = d.profil ? d.sport.mode : null
  const vers = (mode: MonSport['mode']) => {
    if (mode === 'sport') {
      if (!d.profil || !d.sport.principal) return remplacerPar('salle/sport')
    } else if (!d.profil || d.profil.rapide) return remplacerPar('questions/1')
    if (mode !== d.sport.mode) ecrire({ sport: { ...d.sport, mode } })
    retour('salle')
  }
  const choix = (mode: MonSport['mode'], n: 'haltere' | 'basket', nom: string, aide: string) => (
    <button type="button" aria-pressed={actif === mode} onClick={() => vers(mode)}><i><Icone n={n} /></i><b>{nom}</b><small>{aide}</small><Icone n="droite" /></button>
  )
  return (
    <Feuille titre="Que veux-tu noter ?" bouton="Fermer" fermer="salle">
      <div className="gros-choix">
        {choix('salle', 'haltere', 'Ma salle', 'Programme, séries et charges')}
        {choix('sport', d.sport.principal === 'autre' || !d.sport.principal ? 'basket' : (d.sport.principal as 'basket'), 'Mon sport', 'Une séance en trois touches')}
      </div>
      <p className="petit-texte">Tu peux changer quand tu veux, rien ne se perd.</p>
    </Feuille>
  )
}

/** La première fois : le sport, et le personnage si l'app ne connaît pas encore la personne. */
export function ChoisirSport({ d, ecrire }: { d: Donnees; ecrire: Ecrire }) {
  const [quoi, setQuoi] = useState<QuelSport | null>(d.sport.principal)
  const [perso, setPerso] = useState<Profil['personnage'] | null>(d.profil?.personnage ?? null)
  const modifier = provenance() === 'moi/profil'
  const sortie = modifier ? 'moi/profil' : 'salle'
  const commencer = () => {
    ecrire({ sport: { ...d.sport, mode: 'sport', principal: quoi }, ...(!d.profil && { profil: profilRapide(perso!) }) })
    // la première fois, le personnage est proposé, avec un choix déjà fait
    if (d.profil) retour(sortie)
    else remplacerPar('moi/personnage/depart')
  }
  return (
    <Ecran titre="Mon sport" retour={sortie} classe="compact" pied={<button type="button" className="principal" disabled={!quoi || !perso} onClick={commencer}>{modifier ? 'Enregistrer' : 'Commencer'}</button>}>
      <h2>Ton sport principal</h2>
      <GrilleSports historique={d.historique} choisi={quoi} choisir={setQuoi} />
      {!d.profil && (
        <>
          <h2>Ton personnage</h2>
          <div className="personnages" role="radiogroup" aria-label="Ton personnage">
            {(Object.keys(PERSONNAGES) as Profil['personnage'][]).map((p) => <button type="button" key={p} role="radio" aria-checked={perso === p} className="choix" onClick={() => setPerso(p)}><img src={`${BASE}${p}.webp`} alt="" width="450" height="700" /><b>{PERSONNAGES[p]}</b></button>)}
          </div>
        </>
      )}
    </Ecran>
  )
}

/* ---- Noter une séance ---- */
/** La première distance proposée, en kilomètres. */
const KM: Partial<Record<QuelSport, number>> = { velo: 30, vtt: 20, randonnee: 10, 'ski-de-fond': 10, natation: 1 }
/** Ce qu'on peut dire d'une séance : le genre, la durée, la distance, et un nom pour « Autre ». prevue : pas encore faite, donc sans distance. */
function Details({ s, changer, prevue = false }: { s: UnSport; changer: (x: Partial<UnSport>) => void; prevue?: boolean }) {
  const p = SPORTS[s.quoi]
  return (
    <>
      {s.quoi === 'autre' && <input className="nom" aria-label="Quel sport ?" placeholder="Quel sport ?" maxLength={TITRE_MAX} value={s.titre ?? ''} onChange={(e) => changer({ titre: e.target.value })} />}
      {p.genres.length > 1 && <Segments nom="Genre" valeur={s.genre} choix={p.genres.map((g) => [g as Genre, GENRES[g]] as const)} choisir={(genre) => changer({ genre })} />}
      <div className="groupe">
        <Nombre rang nom="Durée" unite="min" valeur={s.minutes} min={MINUTES.min} max={MINUTES.max} pas={MINUTES.pas} changer={(n) => changer({ minutes: Math.round(n!) })} />
        {p.metres && !prevue && <Nombre rang nom="Distance" unite="km" valeur={s.metres ? s.metres / 1000 : null} pas={s.quoi === 'natation' ? 0.5 : 1} max={1000} vide depart={KM[s.quoi] ?? 5} changer={(n) => changer({ metres: n ? Math.round(n * 1000) : undefined })} />}
      </div>
    </>
  )
}

/** Un jour parmi sept, ou une autre date avec le calendrier du téléphone. min, max : les dates permises. */
function ChoixJour({ jours, choisi, choisir, min, max, nommer }: { jours: number[]; choisi: number | null; choisir: (jour: number) => void; min?: number; max: number; nommer: (jour: number) => string }) {
  // le contour ne sert qu'au clavier : sinon on croirait deux jours choisis
  const [clavier, setClavier] = useState(false)
  return (
    <div className="avec-date">
      <div className="jours" role="group" aria-label="Jour">{jours.map((j) => <button type="button" key={j} aria-label={nommer(j)} aria-pressed={j === choisi} onClick={() => choisir(j)}>{court(numeroJour(j))}</button>)}</div>
      <label className={`${choisi !== null && !jours.includes(choisi) ? 'oui' : ''} ${clavier ? 'clavier' : ''}`}>
        <Icone n="calendrier" />
        <input type="date" aria-label="Une autre date" min={min && enDate(min)} max={enDate(max)} value={choisi === null ? '' : enDate(choisi)} onPointerDown={() => setClavier(false)} onKeyUp={() => setClavier(true)} onBlur={() => setClavier(false)}
          onChange={(e) => { const x = lireDate(e.target.value), j = x ? jourDe(x) : NaN; if (j <= max && !(min !== undefined && j < min)) choisir(j) }} />
      </label>
    </div>
  )
}

type Intention = 'fait' | 'une' | 'semaine'
/** Trois intentions, à choisir d'abord : noter une séance faite, prévoir une date, ou prévoir ce qui revient. Prévoir n'enregistre aucune séance. depuis : le jour d'où le panneau s'ouvre. */
function Noter({ d, ecrire, fermer, depuis }: { d: Donnees; ecrire: Ecrire; fermer: string; depuis?: number }) {
  const [t] = useState(() => Date.now())
  const m = d.sport, ce = debutJour(t), futur = depuis !== undefined && depuis > ce ? depuis : null
  // la dernière fois qu'on a fait ce sport, on reprend le même genre et la même durée
  const depart = (quoi: QuelSport): UnSport => {
    const x = parDate(d.historique).find((f) => f.sport?.quoi === quoi)?.sport ?? m.plan.find((c) => c.sport.quoi === quoi)?.sport
    return x ? { quoi, genre: x.genre, minutes: x.minutes, ...(x.titre && { titre: x.titre }) } : sportDe(quoi)
  }
  const [quoi, setQuoi] = useState<Intention>(futur ? 'une' : 'fait')
  const [s, setS] = useState<UnSport>(() => depart(m.principal ?? 'basket'))
  const personnels = s.quoi === 'autre' ? sportsPersonnels(d.historique, m) : []
  const [jour, setJour] = useState(futur || depuis === undefined ? ce : depuis)
  const [date, setDate] = useState<number | null>(futur)
  const [jours, setJours] = useState<number[]>(futur ? [numeroJour(futur)] : [])
  const debut = futur ?? ce, premiere = premiereFois(jours, debut), deja = date !== null && dejaPrevu(m, s, date)
  const pret = quoi === 'fait' || (quoi === 'une' ? date !== null && !deja : jours.length > 0)
  const garder = () => {
    ecrire(quoi === 'fait' ? { seances: [noterSport(s, jour, t, joursSport(m, jour))] } : { sport: quoi === 'une' ? poserDate(m, s, date!, t) : poserRendezVous(m, s, jours, t, debut) })
    signaler()
    retour(fermer)
  }
  return (
    <Feuille titre={quoi === 'fait' ? 'Ajouter une séance' : 'Prévoir une séance'} bouton="Fermer" fermer={fermer}
      pied={<button type="button" className="principal" disabled={!pret} onClick={garder}>{quoi === 'fait' ? 'Ajouter' : 'Prévoir'}</button>}>
      <Segments nom="Que veux-tu faire ?" valeur={quoi} choix={[['fait', 'C’est fait'], ['une', 'Une fois'], ['semaine', 'Chaque semaine']]} choisir={setQuoi} />
      <GrilleSports historique={d.historique} choisi={s.quoi} choisir={(q) => setS(depart(q))} />
      {personnels.length > 0 && (
        <div className="puces" role="group" aria-label="Mes activités">
          <button type="button" onClick={() => setS(sportDe('autre'))}>+ Nouvelle</button>
          {personnels.map((x) => <button type="button" key={x.titre} aria-pressed={x.titre === s.titre} onClick={() => setS({ ...x })}>{x.titre}</button>)}
        </div>
      )}
      <Details s={s} prevue={quoi !== 'fait'} changer={(x) => setS((a) => ({ ...a, ...x }))} />
      <div className="quand">
        {quoi === 'fait' && <><h2>{quand(jour, t)}</h2><ChoixJour jours={[6, 5, 4, 3, 2, 1, 0].map((i) => plusJours(t, -i))} choisi={jour} choisir={setJour} max={ce} nommer={(j) => quand(j, t)} /></>}
        {quoi === 'une' && <><h2>{date === null ? 'Quel jour ?' : `${majuscule(texteJour(date, t))}${deja ? '\u00a0: déjà prévu' : ''}`}</h2><ChoixJour jours={[0, 1, 2, 3, 4, 5, 6].map((i) => plusJours(t, i))} choisi={date} choisir={setDate} min={ce} max={dernierJour(t)} nommer={(j) => majuscule(texteJour(j, t))} /></>}
        {quoi === 'semaine' && (
          <>
            <h2>{jours.length ? majuscule(texteJours(jours)) : 'Quels jours ?'}{premiere !== null && <small>Prochaine fois : {premiere === ce ? 'aujourd’hui' : texteJourCourt(premiere)}</small>}</h2>
            <Jours nom="Jours de la semaine" choisis={jours} basculer={(j) => setJours(jours.includes(j) ? jours.filter((x) => x !== j) : [...jours, j].sort())} />
          </>
        )}
      </div>
    </Feuille>
  )
}

/** Un rendez-vous prévu : ses jours, son genre, sa durée. L'enlever ne touche jamais une séance faite. */
function UnRendezVous({ m, id, ecrire }: { m: MonSport; id: string; ecrire: Ecrire }) {
  // ses fiches changent quand on change ses jours : on les suit d'ici
  const [ids, setIds] = useState(() => rendezVous(m).find((x) => x.ids.includes(id))?.ids ?? [])
  const x = m.plan.filter((c) => ids.includes(c.id)), sport = x[0]?.sport, jours = x.map((c) => c.jour)
  if (!sport) return null
  const changer = (y: Parameters<typeof changerRendezVous>[2]) => { const r = changerRendezVous(m, ids, y, Date.now()); setIds(r.ids); ecrire({ sport: r.m }) }
  return (
    <Feuille titre={nomComplet(sport)} fermer="programme">
      <Jours nom="Jours de la semaine" choisis={jours} basculer={(j) => { if (jours.length > 1 || !jours.includes(j)) changer({ jours: jours.includes(j) ? jours.filter((k) => k !== j) : [...jours, j] }) }} />
      <Details s={sport} prevue changer={(y) => changer({ sport: y })} />
      <button type="button" className="secondaire danger" onClick={() => { ecrire({ sport: enleverRendezVous(m, ids, Date.now()) }, { texte: 'Ne revient plus chaque semaine.', refaire: { sport: m } }); retour('programme') }}><Icone n="poubelle" />Enlever</button>
    </Feuille>
  )
}

/* ---- L'onglet « Séances » ---- */
export function SeancesSport({ d, page, ecrire }: Props) {
  const m = d.sport, faites = parDate(d.historique).slice(0, 5), prevus = rendezVous(m)
  const [semaine, setSemaine] = useChoix('semaine', lundi(Date.now()))
  if (page[0] === 'mois') return <MoisDeSport d={d} ecrire={ecrire} retour="programme" suite={page.slice(1)} />
  return (
    <>
      <Ecran fixe titre="Planning" classe="seances-sport" action={<Rond n="plus" nom="Ajouter une séance" vers="programme/noter" ton="fort" />}>
        <BandeSemaine mois="programme/mois" semaine={semaine} changerSemaine={setSemaine} toucher={(j) => aller(ouvrirJour(d, 'programme', j))} jours={enBande(semaineSport(m, d.historique, semaine))} />
        {prevus.length > 0 && (
          <>
            <h2>Chaque semaine</h2>
            <ul className="liste defile">{prevus.map((x) => <li key={x.ids[0]}><a className="ligne" href={`#/programme/prevu/${x.ids[0]}`}><span className="badge"><Icone n={x.sport.quoi} /></span><span className="deux-lignes"><b>{nomComplet(x.sport)}</b><small>{majuscule(texteJours(x.jours))}</small></span><em>{texteMinutes(x.sport.minutes)}</em></a></li>)}</ul>
          </>
        )}
        <h2 className="avec-lien">Dernières séances<a href="#/progres/seances">Tout voir</a></h2>
        {faites.length ? (
          <ul className="liste defile">
            {faites.map((f) => f.sport ? <LigneSport key={f.id} f={f} vers={`progres/seance/${f.id}`} /> : <li key={f.id}><a className="ligne" href={`#/progres/seance/${f.id}`}><span className="badge"><Icone n="haltere" /></span><span className="deux-lignes"><b>{f.nom}</b><small>{quand(f.debut)}</small></span><Icone n="droite" /></a></li>)}
          </ul>
        ) : <Vide n="calendrier">Rien pour l’instant.</Vide>}
      </Ecran>
      <Panneaux d={d} ecrire={ecrire} base="programme" suite={page} />
      {page[0] === 'prevu' && page[1] && <UnRendezVous key={page[1]} m={m} id={page[1]} ecrire={ecrire} />}
    </>
  )
}

/* ---- L'onglet « Progrès » ---- */
const SEMAINES = 8
export function HeuresDeSport({ d }: { d: Donnees }) {
  const t = Date.now(), l = parSemaine(d.historique, t, SEMAINES), total = parSport(d.historique)
  if (!total.length) return <Vide n="chrono">Tes heures s’afficheront ici.</Vide>
  return (
    <>
      <section className="carte a-courbe"><Barres l={l} /></section>
      <h2 className="depuis">Depuis le début · hors musculation</h2>
      <ul className="liste defile">
        {total.map((x) => <li key={x.nom}><span className="ligne"><span className="badge"><Icone n={x.quoi} /></span><span className="deux-lignes"><b>{x.nom}</b><small>{x.seances} séance{x.seances > 1 ? 's' : ''}{x.metres ? `, ${texteDistance(x.metres)}` : ''}</small></span><em>{texteMinutes(x.minutes)}</em></span></li>)}
        {total.length > 1 && <li><span className="ligne"><span className="nom-ligne">Total</span><em>{texteMinutes(minutesSport(d.historique))}</em></span></li>}
      </ul>
    </>
  )
}

/** Une barre par semaine. Toucher une barre montre sa durée. */
function Barres({ l }: { l: { le: number; minutes: number }[] }) {
  const L = 340, HAUT = 10, BAS = 26, G = 42
  const [choisie, setChoisie] = useState(l.length - 1)
  const [boite, H] = useHauteur(L)
  // une échelle en heures rondes, trois ou quatre lignes
  const max = Math.max(60, ...l.map((x) => x.minutes)), pas = [30, 60, 120, 180, 300, 600].find((p) => max / p <= 4) ?? 1200, haut = Math.ceil(max / pas) * pas
  const y = (m: number) => HAUT + (1 - m / haut) * (H - HAUT - BAS), w = (L - G - 6) / l.length
  return (
    <figure className="graphique barres">
      <figcaption aria-live="polite"><b>{texteMinutes(l[choisie].minutes)}</b><span className="note">{choisie === l.length - 1 ? 'Cette semaine' : `Semaine du ${dateCourte(l[choisie].le).replace(/ \d+$/, '')}`}</span></figcaption>
      <div className="trace" ref={boite}><svg viewBox={`0 0 ${L} ${H}`} role="group" aria-label="Heures par semaine">
        {Array.from({ length: haut / pas + 1 }, (_, i) => i * pas).map((m) => <g key={m}><line x1={G} x2={L - 4} y1={y(m)} y2={y(m)} className="grille-fine" /><text x={G - 7} y={y(m) + 4} textAnchor="end">{m % 60 ? `${Math.floor(m / 60)},5` : m / 60}{'\u00a0h'}</text></g>)}
        {l.map((x, i) => (
          <g key={x.le} role="button" tabIndex={0} aria-label={`Semaine du ${texteDate(x.le)} : ${texteMinutes(x.minutes)}`} aria-pressed={i === choisie} onClick={() => setChoisie(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setChoisie(i) } }}>
            <rect x={G + i * w} y={0} width={w} height={H} fill="transparent" />
            {x.minutes > 0 && <path className={`barre-semaine ${i === choisie ? 'choisie' : ''}`} d={barre(G + i * w + w * 0.18, y(x.minutes), w * 0.64, y(0))} />}
            <text x={G + (i + 0.5) * w} y={H - 7} textAnchor="middle" className={i === choisie ? 'choisi' : ''}>{new Date(x.le).getDate()}</text>
          </g>
        ))}
      </svg></div>
      <p className="petit-texte">Sport hors musculation · lundi à dimanche.</p>
    </figure>
  )
}
/** Une barre au sommet arrondi, posée sur sa base. */
const barre = (x: number, y: number, w: number, bas: number) => { const r = Math.min(5, w / 2, bas - y); return `M${x} ${bas}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${bas}Z` }

/** Une séance de sport déjà faite : tout se corrige. */
export function UneSeanceDeSport({ d, f, ecrire, pied }: { d: Donnees; f: SeanceFaite; ecrire: Ecrire; pied?: ReactNode }) {
  const g = gains(d.historique).get(f.id)!, liste = d.sport.mode === 'sport' ? 'programme' : 'progres/seances'
  return (
    <Ecran titre={f.nom} retour={origineSeance(liste)} pied={pied} action={<Rond n="poubelle" nom="Supprimer" ton="danger" onClick={() => { ecrire({ supprimer: [f.id] }, { texte: `« ${f.nom} » supprimée.`, refaire: { seances: [f] } }); retour(origineSeance(liste, true)) }} />}>
      <p className="petit-texte">{texteDate(f.debut)}{resumeSeance(f) && ` · ${resumeSeance(f)}`}</p>
      <Ressentis f={f} changer={(x) => ecrire({ seances: [x] })} />
      <Details s={f.sport!} changer={(x) => ecrire({ seances: [corrigerSport(f, x)] })} />
      <p className="petit-texte">{g.refus ? REFUS[g.refus] : `${g.total} points${g.semaine ? ', avec ta semaine tenue' : ''}. 10 par séance, plus 1 par 5 minutes, 30 au plus.`}</p>
    </Ecran>
  )
}
