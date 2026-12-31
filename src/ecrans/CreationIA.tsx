import { useRef, useState } from 'react'
import { tousLesProgrammes, type Donnees } from '../donnees/base'
import { catalogueIA, correctionIA, lieuIA, lireReponseIA, nomIA, promptIA } from '../donnees/creation-ia'
import type { Catalogue } from '../donnees/exercices'
import { NIVEAUX, OBJECTIFS, type Profil } from '../donnees/profil'
import { changerLigne, LIMITES, minutes, texteLigne, texteRepos, type Programme } from '../donnees/programme'
import { aller } from '../navigation'
import { Compteur, Ecran, Icone, Nom } from './Cadre'
import { Dessin } from './Dessin'
import { Nombre } from './Nombre'

const RACINE = 'programme/nouveau/ia'
type Props = {
  d: Donnees
  profil: Profil
  cat: Catalogue
  nomVoulu: string
  apercu: boolean
  importer: (p: Programme) => Promise<void>
}

/** Le presse-papiers n'est jamais lu. Si le navigateur refuse la copie, le texte reste sélectionnable. */
function Copier({ texte, correction = false }: { texte: string; correction?: boolean }) {
  const [visible, montrer] = useState(false)
  const [etat, afficher] = useState<'pret' | 'copie' | 'manuel'>('pret')
  const champ = useRef<HTMLTextAreaElement>(null)
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte)
      afficher('copie')
    } catch {
      montrer(true)
      afficher('manuel')
      requestAnimationFrame(() => {
        champ.current?.focus()
        champ.current?.select()
      })
    }
  }
  const nom = correction ? 'la demande de correction' : 'le prompt'
  return <>
    <div className="ia-copie">
      <button type="button" className="secondaire" aria-live="polite" onClick={copier}>
        {etat === 'copie' ? <><Icone n="fait" />{correction ? 'Demande copiée' : 'Prompt copié'}</> : `Copier ${nom}`}
      </button>
      <button type="button" className="texte-lien" aria-label={`${visible ? 'Masquer' : 'Voir'} ${nom}`} aria-expanded={visible}
        onClick={() => montrer(!visible)}>{visible ? 'Masquer' : 'Voir'}</button>
    </div>
    {visible && <textarea ref={champ} aria-label={correction ? 'Demande de correction' : 'Prompt à copier'} readOnly value={texte} rows={6} />}
    {etat === 'manuel' && visible && <p role="status">Utilise la commande « Copier » de ton appareil sur le texte sélectionné.</p>}
  </>
}

export function CreationIA({ d, profil, cat, nomVoulu, apercu, importer }: Props) {
  const [info, montrerInfo] = useState(false)
  const [texte, ecrire] = useState('')
  const [erreur, signaler] = useState('')
  const [projet, modifier] = useState<Programme | null>(null)
  const [enregistrement, attendre] = useState(false)
  const [echec, afficherEchec] = useState(false)
  const zone = useRef<HTMLTextAreaElement>(null)
  const probleme = useRef<HTMLDivElement>(null)
  const tous = tousLesProgrammes(d)
  const choix = catalogueIA(profil, cat, d.genes)
  const plein = tous.length >= LIMITES.programmes
  const existe = (nom: string) => tous.some((p) => p.nom.trim().toLowerCase() === nom.trim().toLowerCase())

  function verifier() {
    if (!projet) {
      const lu = lireReponseIA(texte, profil, choix)
      if ('erreur' in lu) {
        signaler(lu.erreur)
        requestAnimationFrame(() => probleme.current?.scrollIntoView({ block: 'nearest' }))
        return
      }
      const base = nomVoulu || lu.programme.nom
      let nom = base
      for (let i = 2; existe(nom); i++) nom = `${base.slice(0, 37).trimEnd()} ${i}`
      modifier({ ...lu.programme, nom })
    }
    aller(`${RACINE}/apercu`)
  }

  if (plein && !enregistrement) return <Ecran titre="Créer avec une IA" retour="programme">
    <p>Tu as atteint la limite de {LIMITES.programmes} programmes.</p>
  </Ecran>

  if (apercu && projet) {
    const nom = projet.nom.trim()
    const souci = !nomIA(nom) ? 'Donne un nom au programme.' : existe(nom) ? 'Ce nom existe déjà. Choisis un autre nom.' : ''
    const creer = async () => {
      if (enregistrement || souci || plein) return
      attendre(true)
      try { await importer({ ...projet, nom }) }
      catch { attendre(false); afficherEchec(true) }
    }
    return <Ecran key="apercu" fixe titre="Aperçu" retour={RACINE} classe="creation-ia" action={<small className="ia-beta">Bêta</small>}
      pied={<>
        {!enregistrement && (souci || echec) && <p className="erreur" role="alert">{souci || 'Création impossible. Réessaie.'}</p>}
        <button className="principal" disabled={enregistrement || !!souci} onClick={creer}>{enregistrement ? 'Création…' : 'Créer ce programme'}</button>
      </>}>
      <div className="ia-flux defile">
        <label className="ia-nom">Nom du programme<Nom valeur={projet.nom} changer={(nom) => modifier({ ...projet, nom })} /></label>
        <p className="petit-texte">{tous.length > 0 ? 'Ajout dans « Mes programmes ». Ta sélection reste inchangée.' : 'Ce sera ton premier programme.'} Tu choisiras ensuite les jours et les charges.</p>
        <p className="ia-indice"><Icone n="crayon" />Touche un exercice pour l’ajuster.</p>
        {projet.seances.map((s) => {
          const duree = minutes(s, cat, d.preferences.mode, d.preferences.tempo)
          return <section key={s.id} className="ia-seance">
            <h2>{s.nom} <span>≈ {duree} min</span></h2>
            {duree > profil.duree + 5 && <p className="petit-texte">Au-delà de ton objectif de {profil.duree} min.</p>}
            <div className="groupe">
              {s.exercices.map((l) => {
                const e = cat.get(l.exercice)!
                const changer = (x: Parameters<typeof changerLigne>[3]) => modifier(changerLigne(projet, s.id, l.id, x))
                return <details key={l.id}>
                  <summary className="ligne">
                    <Dessin id={e.id} taille="petit" />
                    <span className="deux-lignes"><b>{e.nom}</b><small>{texteLigne(l, e)}{!l.repos && ', sans repos'}</small></span>
                    <Icone n="bas" />
                  </summary>
                  <Compteur nom="Séries" texte={String(l.series)} valeur={l.series} min={1} max={LIMITES.series} pas={1} changer={(series) => changer({ series })} />
                  <Nombre rang nom={e.unite === 's' ? 'Secondes' : 'Répétitions'} unite="" valeur={l.max} min={1} max={LIMITES.quantite[e.unite]} pas={1}
                    changer={(v) => { if (v !== null && Number.isInteger(v)) changer({ min: v, max: v }) }} />
                  <Compteur nom="Repos" texte={texteRepos(l.repos)} valeur={l.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => changer({ repos })} />
                </details>
              })}
            </div>
          </section>
        })}
      </div>
    </Ecran>
  }

  const changerTexte = (valeur: string) => {
    ecrire(valeur)
    signaler('')
    modifier(null)
    afficherEchec(false)
  }
  return <Ecran key="preparer" fixe titre="Créer avec une IA" retour="programme" classe="creation-ia"
    action={<button className="ia-info" aria-label="À propos de la bêta" aria-expanded={info} onClick={() => montrerInfo(!info)}><span className="ia-beta">Bêta</span><Icone n="info" /></button>}
    pied={choix.size > 0 && <button className="principal" disabled={!texte.trim() || !!erreur} onClick={verifier}>Voir le programme<Icone n="droite" /></button>}>
    <div className="ia-flux defile">
      {info && <p className="precision-exo">Fonction en test. Les réponses varient selon l’IA. Vérifie les exercices et les quantités avant de créer ton programme. Fit App ne transmet rien automatiquement.</p>}
      {!choix.size ? <p>Il ne reste aucun exercice compatible. Vérifie ton matériel et les exercices écartés dans ton profil.</p> : <>
        <section className="carte">
          <h2><span>1</span>Demande ton programme</h2>
          <div className="ia-profil">
            <b>{OBJECTIFS[profil.objectif].nom} · {profil.jours} séances de {profil.duree} min</b>
            <small>{NIVEAUX[profil.niveau].nom} · {lieuIA(profil)}</small>
          </div>
          <p>Colle le prompt dans l’IA de ton choix. Il contient ces réglages et {choix.size === 1 ? 'un exercice compatible' : `${choix.size} exercices compatibles`}{[...choix.values()].some((e) => e.preference === 'favori') && ', avec tes favoris indiqués'}.</p>
          <Copier texte={promptIA(profil, choix, d.preferences)} />
        </section>
        <section className="carte">
          <div className="ia-etape">
            <h2><span>2</span>Colle sa réponse</h2>
            {texte && <button type="button" className="texte-lien" onClick={() => { changerTexte(''); zone.current?.focus() }}>Effacer</button>}
          </div>
          <textarea ref={zone} aria-label="Réponse de l’IA" rows={4} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
            placeholder="Colle ici le bloc JSON complet fourni par l’IA." value={texte} onChange={(x) => changerTexte(x.target.value)} />
          {erreur && <div className="ia-erreur" ref={probleme}>
            <p role="alert" className="erreur">{erreur}</p>
            <p>Envoie cette demande à la même IA, puis remplace la réponse ci-dessus.</p>
            <Copier correction texte={correctionIA(erreur)} />
          </div>}
        </section>
        {!erreur && <p className="petit-texte">Tu pourras vérifier et ajuster les séances avant de créer un nouveau programme.</p>}
      </>}
    </div>
  </Ecran>
}
