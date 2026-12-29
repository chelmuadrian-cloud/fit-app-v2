import { NOM } from '../identite'
import { ecrireCode } from './codes'

/** L'adresse de l'app, telle qu'on l'envoie. */
export const adresse = () => location.origin + import.meta.env.BASE_URL

/** Un lien, une personne. Le code est après le # : le site ne le reçoit pas quand on ouvre la page, et un aperçu dans une messagerie ne l'use pas. */
export const lienInvitation = (code: string, base: string): string => `${base}#/rejoindre/${ecrireCode(code).toLowerCase()}`
export const texteInvitation = (code: string, base: string): string => `Rejoins-moi sur ${NOM} : ${lienInvitation(code, base)}

Ce lien est pour toi : il marche une seule fois, pendant 14 jours.`

export const texteSecours = (code: string): string => `Ton nouveau code de secours pour ${NOM} :
${ecrireCode(code)}

Dans l’app : Mon profil, Compte, « J’ai un code de secours ». Tape-le, ou colle ce message en entier.

Garde-le pour toi : qui a ce code a ton compte.`
