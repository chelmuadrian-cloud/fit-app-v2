import { MERCI, TAILLE_MERCI } from '../dessin-merci'
import { SOUTIEN } from '../identite'
import { Feuille, Icone, Ligne } from './Cadre'

/** Tout en bas de « Mon profil », pour tout le monde, avec ou sans compte. L'app ne sait pas qui donne. */
export const LigneSoutien = () => <ul className="liste"><Ligne nom="Soutenir l’app" tete={<Icone n="merci" />} vers="moi/soutenir" /></ul>

/** Le lien ouvre TWINT sur le téléphone, ou un code à scanner sur un ordinateur. La personne y voit à qui elle donne, et choisit. */
export const Soutenir = () => (
  <Feuille titre="Soutenir l’app" bouton="Fermer" fermer="moi" pied={<a className="principal" href={SOUTIEN} target="_blank" rel="noopener noreferrer">Ouvrir TWINT</a>}>
    <svg className="case-merci" viewBox={TAILLE_MERCI} role="img" aria-label="Merci d’utiliser Fit App ! Signé A.C." dangerouslySetInnerHTML={{ __html: MERCI }} />
    <div className="don">
      <p>Tu souhaites faire un don ?</p>
      <p>C’est libre, et tu n’auras pas plus de points.</p>
    </div>
  </Feuille>
)
