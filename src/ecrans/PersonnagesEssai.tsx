import { useState } from 'react'
import { decorDe, type Look } from '../atelier'
import { Ecran, Segments } from './Cadre'
import { CADRAGES, Portrait } from './Portrait'

const vues = [['visage', 'Visage'], ['pied', 'En pied'], ['salle', 'Ma salle']] as const
const versions = [['duo', 'Comparer'], ['modele', '3D'], ['dessin', 'Maquette']] as const
const personnages = [['h', 'Homme'], ['f', 'Femme']] as const

/** Comparaison en lecture seule. Le rendu utilise exactement le chemin des portraits de l'app. */
export function PersonnagesEssai() {
  const [perso, choisir] = useState<Look['perso']>('h')
  const [vue, cadrer] = useState<typeof vues[number][0]>('visage')
  const [version, montrer] = useState<typeof versions[number][0]>('duo')
  const [fixe, utiliserRenduFixe] = useState(false)
  const lui = perso === 'h'
  const nom = lui ? 'Homme' : 'Femme'
  const image = (lui ? 'homme' : 'femme') + '.webp'
  const look: Look = {
    perso, peau: lui ? 3 : 4, cheveux: lui ? 'court' : 'queue', teinte: 'chatain',
    haut: 'tshirt', chaut: 'turquoise', bas: 'short', cbas: 'noir', pieds: 'couleur', cpieds: 'turquoise', acc: [['montre', 'noir']],
  }
  const deux = version === 'duo'
  const largeur = deux ? 475 : 800
  const cadrage = vue === 'salle' ? CADRAGES.corps : vue === 'pied' ? { x: 600, y: 720, l: largeur }
    : lui ? { x: 596, y: 414, l: 148 } : { x: 600, y: 475, l: 134 }
  const format = vue === 'visage' ? '1122/1320' : vue === 'salle' ? '1200/700' : largeur + '/940'
  const base = import.meta.env.BASE_URL
  // Une vue calculée par le même moteur et dans la même tenue si le navigateur
  // ne peut pas créer de contexte WebGL. Aucun remplacement du portrait personnel.
  const terrasse = (rendu: boolean) => (
    <div className="terrasse" style={{ width: vue === 'salle' ? '100%' : (120000 / largeur) + '%' }}>
      <img className="decor" src={decorDe('salle')} alt="" />
      {rendu ? <img className="calcule" alt={nom} src={base + 'personnages/corps-' + image} />
        : <img className={perso} alt={nom} src={base + image} />}
    </div>
  )
  return (
    <Ecran titre="Personnages" retour="moi" classe="comparatif">
      <Segments nom="Personnage" choix={personnages} valeur={perso} choisir={choisir} />
      <Segments nom="Cadrage" choix={vues} valeur={vue} choisir={cadrer} />
      <Segments nom="Affichage" choix={versions} valeur={version} choisir={montrer} />
      <div className={deux && vue !== 'salle' ? 'deux' : 'plans'} data-vue={vue}>
        {version !== 'dessin' && <figure>
          <div className="cadre" style={{ aspectRatio: format }}>
            {fixe ? (vue === 'visage' ? <img className="calcule" alt={nom} src={base + 'personnages/visage-' + image} /> : terrasse(true))
              : <Portrait siErreur={() => utiliserRenduFixe(true)} key={perso + vue} ou={{ lieu: 'salle', geste: 'droit' }} look={look} materiel={[]} cadrage={cadrage} nom={nom + ' en 3D'} />}
          </div>
          <figcaption>{fixe ? 'Rendu 3D fixe' : 'Rendu 3D'}</figcaption>
        </figure>}
        {version !== 'modele' && <figure>
          <div className="cadre" style={{ aspectRatio: format }}>
            {vue === 'visage' ? <img className="gros-plan" style={{ top: lui ? '3.25%' : '5.4%' }} src={base + 'personnages/' + image} alt={nom} />
              : terrasse(false)}
          </div>
          <figcaption>Maquette</figcaption>
        </figure>}
      </div>
      <p className="petit-texte">{fixe ? 'La 3D en direct est indisponible. Tu vois le rendu enregistré avec le moteur de l’app.' : 'Compare la 3D de l’app à l’illustration. Ta tenue reste inchangée.'}</p>
    </Ecran>
  )
}
