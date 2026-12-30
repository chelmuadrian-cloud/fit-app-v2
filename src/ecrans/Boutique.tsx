import { useState } from 'react'
import { gagnesDe, lookDe, maTenue } from '../atelier'
import type { Donnees, Ecriture } from '../donnees/base'
import { acheter, article, ARTICLES, COULEURS, couleurDe, ETOILES, etoiles, POINTS, porte, porter, possede, solde, SYMBOLES, totalGagne, TROPHEE_OR, type Couleur, type Rayon, type Tenue } from '../donnees/boutique'
import { trophees } from '../donnees/trophees'
import { useConnexion } from '../compte/client'
import { Bulle, Symbole, TISSUS } from './Bulle'
import { Ecran, Feuille, Icone, Segments } from './Cadre'
import { CADRAGES, Portrait } from './Portrait'

const BASE = import.meta.env.BASE_URL
const n = (x: number) => x.toLocaleString('fr-CH')
export const texteEtoiles = (k: number) => `${k} étoile${k > 1 ? 's' : ''} sur 5`

/** Le niveau de la salle. Il ne redescend jamais. */
export function Etoiles({ historique }: { historique: Donnees['historique'] }) {
  return <NiveauEtoiles k={etoiles(totalGagne(historique))} />
}
export function NiveauEtoiles({ k }: { k: number }) {
  return (
    <span className="etoiles" role="img" aria-label={texteEtoiles(k)}>
      {[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= k ? 'pleine' : ''}><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>)}
    </span>
  )
}

const RAYONS = [['habits', 'Habits'], ['acc', 'Accessoires'], ['materiel', 'Matériel'], ['style', 'Style']] as const
type Onglet = (typeof RAYONS)[number][0]
const CONTENU: Record<Onglet, [Rayon, string][]> = { habits: [['haut', 'Haut'], ['bas', 'Bas'], ['pieds', 'Chaussures']], acc: [['acc', 'Sur toi']], materiel: [['materiel', 'Autour de toi']], style: [['pose', 'Ma pose'], ['bulle', 'Ma bulle, sur la carte']] }

/** Le portrait reste le même jusqu’à un achat ou un changement de tenue. */
export function Boutique({ d, page, ecrire }: { d: Donnees; page?: string; ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void }) {
  const [onglet, setOnglet] = useState<Onglet>('habits')
  const [choisi, setChoisi] = useState<string | null>(null)
  const b = d.boutique, points = solde(d.historique, b), gagnes = gagnesDe(d), t = maTenue(d)
  const x = choisi ? article(choisi) : undefined
  const acquis = !!x && possede(b, x, gagnes), actif = acquis && porte(t, x)
  const garder = (tenue: Tenue) => ecrire({ boutique: { ...b, tenue } })
  const couleurs: Couleur[] = [...(Object.keys(COULEURS) as Couleur[]), ...(gagnes.has(TROPHEE_OR) ? ['or' as const] : [])]
  const pied = !x ? <p className="petit-texte centre">Choisis un article.</p>
    : acquis ? <div className="a-moi"><b>{x.nom}</b>{actif && ['haut', 'bas', 'pieds'].includes(x.rayon)
      ? <span className="acquis"><Icone n="fait" />Porté</span>
      : <button type="button" className="secondaire" onClick={() => garder(porter(t, x, undefined, actif))}>{actif ? 'Enlever' : 'Mettre'}</button>}</div>
    : x.trophee ? <p className="petit-texte centre">{x.nom} se gagne avec le trophée « {trophees([], []).find((y) => y.id === x.trophee)!.nom} ».</p>
    : <button type="button" className="principal" disabled={points < x.prix} onClick={() => ecrire({ boutique: acheter(b, x, d.historique, Date.now()) }, { texte: `${x.nom}\u00a0: à toi.`, refaire: { boutique: b } })}>{points < x.prix ? `Encore ${n(x.prix - points)} points` : `Acheter pour ${n(x.prix)} points`}</button>
  const surnom = useConnexion()?.compte.surnom
  const options = actif && (
    <>
      {x.rayon === 'bulle' && <span className="sa-bulle"><Bulle nom={surnom ?? 'Toi'} b={t.bulle} moi /></span>}
      {x.id === 'bullesymbole' ? <div className="couleurs" role="group" aria-label="Symbole">{SYMBOLES.map((s) => <button type="button" key={s} aria-label={s} aria-pressed={t.bulle.symbole === s} onClick={() => garder({ ...t, bulle: { ...t.bulle, symbole: s } })}><i className="fond"><Symbole n={s} /></i></button>)}</div>
        : !x.fixe && <div className="couleurs" role="group" aria-label="Couleur">{couleurs.map((c) => <button type="button" key={c} aria-label={c === 'or' ? 'Or' : COULEURS[c]} aria-pressed={couleurDe(t, x) === c} onClick={() => garder(porter(t, x, c))}><i style={{ background: TISSUS[c] }} /></button>)}</div>}
    </>
  )
  return (
    <>
      <Ecran fixe titre="Boutique" retour="salle" classe="magasin" pied={pied} action={<a className="points" href="#/salle/boutique/points" aria-label={`${points} points. Comment en gagner`}>{n(points)}<Icone n="info" /></a>}>
        <Portrait ou={{ lieu: 'salle', geste: t.pose || 'droit' }} look={lookDe(t, d.profil!.personnage)} materiel={t.materiel} cadrage={CADRAGES.plein} nom="Ton personnage dans la salle">
          {options}
        </Portrait>
        <Segments nom="Rayon" valeur={onglet} choix={RAYONS} choisir={(o) => { setOnglet(o); setChoisi(null) }} />
        <div className="etal" key={onglet}>
          {CONTENU[onglet].map(([rayon, nom]) => (
            <section key={rayon}>
              <h2>{nom}</h2>
              <ul className="articles">
                {ARTICLES.filter((y) => y.rayon === rayon).map((y) => {
                  const mien = possede(b, y, gagnes)
                  return (
                    <li key={y.id}><button type="button" aria-pressed={y.id === choisi} onClick={() => setChoisi(y.id)}>
                      {rayon === 'bulle' ? <i className="vignette"><Bulle nom="Toi" b={porter({ ...t, bulle: { c: null, contour: '', symbole: '' } }, y).bulle} moi /></i> : <img className="vignette" src={`${BASE}boutique/${y.id}.webp`} alt="" width="160" height="160" loading="lazy" />}
                      <b>{y.nom}</b>
                      {mien ? <small className={porte(t, y) ? "acquis porte" : "acquis"}>{porte(t, y) ? <><Icone n="fait" />Porté</> : 'À toi'}</small> : y.trophee ? <small className="gagne"><Icone n="coupe" />À gagner</small> : <small className="prix">{n(y.prix)}</small>}
                    </button></li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </Ecran>
      {page === 'points' && <Points d={d} />}
    </>
  )
}

function Points({ d }: { d: Donnees }) {
  const total = totalGagne(d.historique), suivante = ETOILES[etoiles(total)]
  const l: [string, number, string?][] = [['Séance', POINTS.seance, '15 min et la moitié des séries'], ['Série', POINTS.serie], ['Record', POINTS.record], ['Cardio', POINTS.cardio, '10 min'], ['Sport', POINTS.sport, 'et 1 par 5 min, 30 au plus'], ['Semaine tenue', POINTS.semaine]]
  return (
    <Feuille titre="Gagner des points" fermer="salle/boutique">
      <ul className="liste">
        {l.map(([nom, p, note]) => <li key={nom}><span className="ligne"><span className="deux-lignes"><b>{nom}</b>{note && <small>{note}</small>}</span><em className="gain">+{p}</em></span></li>)}
      </ul>
      <p className="petit-texte">Une séance et un cardio comptent par jour.{suivante ? ` Prochaine étoile dans ${n(suivante - total)} points.` : ''}</p>
    </Feuille>
  )
}
