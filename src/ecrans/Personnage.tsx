import { lookDe, maTenue } from '../atelier'
import type { Donnees, Ecriture } from '../donnees/base'
import { COIFFURES, TEINTES, type Teinte, type Tenue } from '../donnees/boutique'
import { PERSONNAGES, type Profil } from '../donnees/profil'
import { provenance, remplacerPar, retour } from '../navigation'
import { Ecran, Segments } from './Cadre'
import { Portrait } from './Portrait'

/** Les teintes montrées dans le nuancier : telles qu'on les voit sur l'image. */
const PEAU = ['#efcab2', '#e4b496', '#d79e7a', '#c68760', '#af6e48', '#945637', '#78422a', '#5d3221', '#452518', '#311a12']
const CHEVEUX: Record<Teinte, string> = { noir: '#1d1a19', chatain: '#4a3022', brun: '#7d5230', roux: '#b5542a', blond: '#d6ab66', platine: '#efe3c6', gris: '#a9afb4', turquoise: '#22b8b0' }

/** Mon personnage : gratuit, et changé tout de suite. depart : proposé une fois, avec un choix déjà fait. */
export function Personnage({ d, ecrire, depart }: { d: Donnees; ecrire: (x: Ecriture) => void; depart?: boolean }) {
  const p = d.profil!, t = maTenue(d), look = lookDe(t, p.personnage)
  const changer = (x: Partial<Tenue>) => ecrire({ boutique: { ...d.boutique, tenue: { ...d.boutique.tenue, ...x } } })
  return (
    <Ecran fixe titre="Mon personnage" retour={depart || provenance() === 'salle' ? 'salle' : 'moi'} classe="accueil mon-perso" pied={depart ? <button className="principal" onClick={() => d.sport.mode === 'sport' ? retour('salle') : remplacerPar('programme')}>C’est moi</button> : undefined}>
      <Portrait studio="silhouette" ou={{ lieu: 'salle', geste: 'droit' }} materiel={[]} look={look} nom="Ton personnage" />
      <div className="reglages-perso">
        <Segments nom="Personnage" valeur={p.personnage} choix={Object.entries(PERSONNAGES) as [Profil['personnage'], string][]} choisir={(personnage) => ecrire({ profil: { ...p, personnage } })} />
        <h2>Peau</h2>
        <div className="nuancier cinq" role="group" aria-label="Peau">{PEAU.map((c, i) => <button type="button" key={c} aria-label={`Teinte ${i + 1} sur ${PEAU.length}`} aria-pressed={t.peau === i} onClick={() => changer({ peau: i })}><i style={{ background: c }} /></button>)}</div>
        <h2>Cheveux</h2>
        <div className="nuancier" role="group" aria-label="Couleur des cheveux">{(Object.keys(TEINTES) as Teinte[]).filter((k) => k !== 'turquoise').map((k) => <button type="button" key={k} aria-label={TEINTES[k]} aria-pressed={t.teinte === k} onClick={() => changer({ teinte: k })}><i style={{ background: CHEVEUX[k] }} /></button>)}</div>
        <label className="choix-coiffure">Coiffure
          <select value={look.cheveux} onChange={(e) => changer({ cheveux: e.target.value })}>
            {p.personnage === 'femme' && look.cheveux === 'afro' && <option value="afro" hidden>Coiffure actuelle</option>}
            {Object.entries(COIFFURES[p.personnage]).filter(([k]) => p.personnage !== 'femme' || k !== 'afro').map(([k, nom]) => <option value={k} key={k}>{nom}</option>)}
          </select>
        </label>
      </div>
    </Ecran>
  )
}
