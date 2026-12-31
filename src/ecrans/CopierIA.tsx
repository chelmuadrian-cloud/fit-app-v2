import { useRef, useState } from 'react'
import { Icone } from './Cadre'

/** Le presse-papiers n'est jamais lu. Si le navigateur refuse la copie, le texte reste sélectionnable. */
export function CopierIA({ texte, correction = false }: { texte: string; correction?: boolean }) {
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
