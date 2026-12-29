import { SOUTIEN } from '../identite'
import { Feuille, Icone, Ligne } from './Cadre'

/** Tout en bas de « Mon profil », pour tout le monde, avec ou sans compte. L'app ne sait pas qui donne. */
export const LigneSoutien = () => <ul className="liste"><Ligne nom="Soutenir l’app" tete={<Icone n="merci" />} vers="moi/soutenir" /></ul>

/** Le lien ouvre TWINT sur le téléphone, ou un code à scanner sur un ordinateur. La personne y voit à qui elle donne, et choisit. */
export const Soutenir = () => (
  <Feuille titre="Soutenir l’app" bouton="Fermer" fermer="moi" pied={<a className="principal" href={SOUTIEN} target="_blank" rel="noopener noreferrer">Ouvrir TWINT</a>}>
    <p className="centre">Merci d’utiliser l’app. Si tu veux aider à la faire vivre, un petit geste suffit.</p>
    <p className="centre petit-texte">C’est libre, et rien ne change dans l’app.</p>
  </Feuille>
)
