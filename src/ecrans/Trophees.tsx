import { useState } from 'react'
import { cadreSport } from './Portrait'
import type { Donnees } from '../donnees/base'
import { decorDe, dessiner, lookDe, maTenue, ouEst } from '../atelier'
import { totalGagne } from '../donnees/boutique'
import { dateCourte } from '../donnees/progres'
import { comptees, FAMILLES, trophees, type Famille, type Trophee } from '../donnees/trophees'
import { peindreDrapeau } from '../drapeau'
import { NOM } from '../identite'
import { donner } from '../partager'
import { CHIFFRE, dessinMedaille, metal } from './Medaille'
import { Ecran, Rond } from './Cadre'

export function Medaille({ t }: { t: Trophee }) {
  const [y, taille] = CHIFFRE[t.famille]
  return (
    <span className="medaille" aria-hidden="true">
      <span dangerouslySetInnerHTML={{ __html: dessinMedaille(t) }} />
      <b style={{ top: `${y}%`, fontSize: `${taille - (t.chiffre.length > 3 ? 7 : t.chiffre.length > 2 ? 3 : 0)}cqw`, color: metal(t)[3] }}>{t.chiffre}</b>
    </span>
  )
}

export function Trophees({ d }: { d: Donnees }) {
  const [etat, setEtat] = useState('')
  const l = trophees(d.historique, d.buts)
  const gagnes = l.filter((t) => t.le)
  const partager = async () => {
    setEtat('')
    try {
      const image = await imageDuMur(gagnes, comptees(d.historique).length, totalGagne(d.historique), await monImage(d))
      if ((await donner(new File([image], 'mur-des-champions.png', { type: 'image/png' }))) === 'telecharge') setEtat('Image créée : mur-des-champions.png')
    } catch (e) {
      console.warn('fit-app : image du mur impossible', e)
      setEtat('L’image n’a pas pu être créée. Réessaie.')
    }
  }
  return (
    <Ecran fixe titre={`Trophées ${gagnes.length}/${l.length}`} retour="salle" action={gagnes.length > 0 ? <Rond n="partager" nom="Partager" onClick={() => void partager()} /> : undefined}>
      {etat && <p role="status" className="petit-texte">{etat}</p>}
      <div className="cadre defile">
      {(Object.keys(FAMILLES) as Famille[]).map((f) => {
        const x = l.filter((t) => t.famille === f)
        return x.length > 0 && (
          <section className="famille" key={f}>
            <h2>{FAMILLES[f]}</h2>
            <ul className="mur">
              {x.map((t) => (
                <li key={t.id} className={t.le ? 'gagne' : ''}>
                  <Medaille t={t} />
                  <b>{t.nom}</b>
                  <small>{t.le ? dateCourte(t.le) : t.manque}</small>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      </div>
    </Ecran>
  )
}

const charger = (src: string) =>
  new Promise<HTMLImageElement>((ok, non) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => non(new Error('image illisible'))
    i.src = src
  })

/** Mon personnage dans son décor, au format de l'image à envoyer. */
async function monImage(d: Donnees): Promise<string> {
  const t = maTenue(d), lieu = ouEst(d), ou = t.pose ? { ...lieu, geste: t.pose } : lieu
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = 1080
  c.height = 800
  const look = d.profil && lookDe(t, d.profil.personnage)
  const sport = look && cadreSport(ou, look.perso, c.width, c.height)
  const decor: [number, number, number, number] = sport?.decor ?? [0, 350, 1200, 889]
  g.drawImage(await charger(decorDe(ou.lieu)), ...decor, 0, 0, c.width, c.height)
  // sans la 3D, le décor seul : l'image part quand même
  // Réserver les 124 premiers pixels au titre « Mur des champions ».
  const y = sport ? 124 : 0, h = c.height - y
  const rect = sport?.rect ?? decor, l = Math.round(h * rect[2] / rect[3])
  const moi = look && (await dessiner({ ...ou, look, materiel: t.materiel, rect, l, h }).catch(() => null))
  if (moi) g.drawImage(await charger(moi), (c.width - l) / 2, y, l, h)
  return c.toDataURL('image/jpeg', 0.92)
}

/** L'image à envoyer : la salle, les chiffres et les trophées gagnés. Aucun nom ni donnée personnelle. */
async function imageDuMur(l: Trophee[], seances: number, points: number, photo: string): Promise<Blob> {
  const COL = 3, L = 1080, HAUT = 880, SALLE = 800, CASE = 330, c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = L
  c.height = HAUT + Math.ceil(l.length / COL) * CASE + 110
  const titre = (px: number) => `700 ${px}px "Inter", system-ui, sans-serif`, texte = (px: number) => `600 ${px}px "Inter", system-ui, sans-serif`
  await Promise.all([document.fonts.load(titre(40)), document.fonts.load(texte(30))]).catch(() => {})
  const fond = await charger(photo)
  g.fillStyle = '#11283e'
  g.fillRect(0, 0, L, c.height)
  g.drawImage(fond, 0, 0, fond.width, fond.width * (SALLE / L), 0, 0, L, SALLE)
  const v = g.createLinearGradient(0, 0, 0, SALLE + 2)
  for (const [k, x] of [[0, '#0b1f33e6'], [0.3, '#0b1f3300'], [0.86, '#11283e00'], [1, '#11283e']] as const) v.addColorStop(k, x)
  g.fillStyle = v
  g.fillRect(0, 0, L, SALLE + 2)
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#f4fbfa'
  g.font = titre(76)
  g.fillText('Mur des champions', 60, 118)
  g.fillStyle = '#ffd21f'
  g.font = titre(40)
  g.textAlign = 'center'
  const s = (n: number, m: string) => `${n.toLocaleString('fr-CH')} ${m}${n > 1 ? 's' : ''}`
  g.fillText([s(seances, 'séance'), s(l.length, 'trophée'), s(points, 'point')].join('   ·   '), L / 2, 836)
  const dessins = new Map<string, Promise<HTMLImageElement>>()
  for (const [i, t] of l.entries()) {
    const svg = dessinMedaille(t)
    if (!dessins.has(svg)) dessins.set(svg, charger(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
    const reste = l.length % COL, ligne = Math.floor(i / COL), n = reste && ligne === Math.floor(l.length / COL) ? reste : COL
    const x = L / 2 + ((i % COL) - (n - 1) / 2) * 330, y = HAUT + ligne * CASE
    g.drawImage(await dessins.get(svg)!, x - 100, y, 200, 200)
    const [cy, taille] = CHIFFRE[t.famille]
    g.fillStyle = metal(t)[3]
    g.font = titre((taille - (t.chiffre.length > 3 ? 7 : t.chiffre.length > 2 ? 3 : 0)) * 2)
    g.textBaseline = 'middle'
    g.fillText(t.chiffre, x, y + cy * 2 + 2)
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#f4fbfa'
    g.font = texte(28)
    g.fillText(t.nom, x, y + 246, 312)
    g.fillStyle = '#a9bfcf'
    g.font = texte(25)
    g.fillText(dateCourte(t.le!), x, y + 282)
  }
  g.fillStyle = '#3fd6cd'
  g.font = titre(32)
  // le drapeau, puis le nom, sur une ligne
  const large = g.measureText(NOM).width, drapeau = 42
  g.fillText(NOM, L / 2 + (drapeau + 12) / 2, c.height - 44)
  g.translate(L / 2 - (large + 12) / 2, c.height - 55)
  g.scale(drapeau / 91, drapeau / 91)
  peindreDrapeau(g)
  return new Promise((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error('image vide'))), 'image/png'))
}
