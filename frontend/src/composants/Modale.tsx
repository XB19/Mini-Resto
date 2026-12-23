import type { ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'

export default function Modale({ titre, children, onFermer, large, icone: I, entete, actions, couleur = 'sombre' }: {
  titre: string; children: ReactNode; onFermer?: () => void; large?: boolean; entete?: ReactNode; actions?: ReactNode; icone?: LucideIcon;
  couleur?: 'vert' | 'rouge' | 'bleu' | 'orange' | 'sombre'
}) {
  return (
    <div className="voile" onMouseDown={e => { if (e.target === e.currentTarget && onFermer) onFermer() }}>
      <div className={`modale ${large ? 'large' : ''}`} role="dialog">
        <div className="modale-tete">
          {I && <div className={`pastille-icone p-${couleur === 'sombre' ? '' : couleur}`}><I size={26} /></div>}
          {entete}
          <h2>{titre}</h2>
          {actions}
          {onFermer && <button className="btn btn-contour btn-s" onClick={onFermer}><X size={20} />Fermer</button>}
        </div>
        <div className="modale-corps">{children}</div>
      </div>
    </div>
  )
}
