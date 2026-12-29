import { NOM } from '../identite'
import { ecrireCode } from './codes'

/** L'adresse de l'app, telle qu'on l'envoie. */
export const adresse = () => location.origin + import.meta.env.BASE_URL

/** Le message prêt à envoyer, par WhatsApp ou une autre app : quoi faire, dans l'ordre, et le code seul sur sa ligne. */
export const texteInvitation = (code: string, lien: string): string => `Je t’invite sur ${NOM} : on note nos séances, et on se retrouve dans la ville.

1. Ouvre ce lien sur ton téléphone :
${lien}

2. Installe l’app :
• iPhone : dans Safari, bouton Partager, puis « Sur l’écran d’accueil »
• Android : dans Chrome, menu ⋮, puis « Ajouter à l’écran d’accueil »

3. Ouvre-la depuis ton écran d’accueil. Touche « J’ai un compte ou un code », puis « J’ai une invitation ».

4. Tape ton code, ou colle ce message en entier, puis choisis ton surnom :
${ecrireCode(code)}

Il sert une seule fois, dans les 14 jours.

Tu as déjà un compte ? Ma salle, « Ma ville », puis « Inviter » et « J’ai reçu un code ».

Tu as déjà l’ancienne app, « fit-app » ? Touche « Sauvegarder » dans Moi là-bas, puis « Restaurer » ici : tu gardes tes séances.`

export const texteSecours = (code: string): string => `Ton nouveau code de secours pour ${NOM} :
${ecrireCode(code)}

Dans l’app : Mon profil, Compte, « J’ai un code de secours ». Tape-le, ou colle ce message en entier.

Garde-le pour toi : qui a ce code a ton compte.`
