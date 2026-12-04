import { useEffect } from 'react'
import { Check, Delete } from 'lucide-react'
import { nombre } from '../api'

type Couleur = 'vert' | 'rouge' | 'bleu' | 'orange' | 'sombre'

/** Pavé numérique géant : à la souris ou au clavier (chiffres, Retour arrière, Entrée). */
export default function Pave({ valeur, onChange, onValider, couleur = 'vert', texteValider = 'Valider', rapides = [500, 1000, 5000] }: {
  valeur: string; onChange: (v: string) => void; onValider?: () => void;
  couleur?: Couleur; texteValider?: string; rapides?: number[]
}) {
  const taper = (t: string) => {
    if (t === 'C') return onChange('')
    if (t === '⌫') return onChange(valeur.slice(0, -1))
    const v = (valeur + t).replace(/^0+/, '')
    if (v.length <= 9) onChange(v)
  }
  const ajouter = (n: number) => onChange(String((Number(valeur) || 0) + n))

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement
      if (cible && ['INPUT', 'TEXTAREA', 'SELECT'].includes(cible.tagName)) return
      if (/^[0-9]$/.test(e.key)) { taper(e.key); e.preventDefault() }
      else if (e.key === 'Backspace') { taper('⌫'); e.preventDefault() }
      else if (e.key === 'Delete' || e.key === 'Escape') taper('C')
      else if (e.key === 'Enter' && onValider) { onValider(); e.preventDefault() }
    }
    window.addEventListener('keydown', clavier)
    return () => window.removeEventListener('keydown', clavier)
  })

  const bouton = { vert: 'btn-vert', rouge: 'btn-rouge', bleu: 'btn-bleu', orange: 'btn-orange', sombre: 'btn-sombre' }[couleur]

  return (
    <div className="pave">
      <div className={`pave-ecran e-${couleur}`}>{valeur ? nombre(Number(valeur)) : '0'}<small>FCFA</small></div>
      <div className="pave-rapides">
        {rapides.map(n => <button key={n} type="button" className="btn btn-contour" onClick={() => ajouter(n)}>+ {nombre(n)}</button>)}
      </div>
      <div className="pave-touches">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'].map(t => (
          <button key={t} type="button" className="touche" onClick={() => taper(t)} aria-label={t === '⌫' ? 'Effacer' : t}>
            {t === '⌫' ? <Delete size={30} /> : t}
          </button>
        ))}
      </div>
      {onValider && (
        <button type="button" className={`btn btn-xl ${bouton}`} onClick={onValider} disabled={!Number(valeur)}>
          <Check size={30} strokeWidth={2.6} />{texteValider}
        </button>
      )}
    </div>
  )
}
