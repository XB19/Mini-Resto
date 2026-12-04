import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

/** En-tête commun : bouton Retour, titre, sous-titre et actions à droite. */
export default function EntetePage({ titre, sousTitre, onRetour, actions, icone }: {
  titre: ReactNode; sousTitre?: ReactNode; onRetour?: () => void; actions?: ReactNode; icone?: ReactNode
}) {
  return (
    <div className="page-entete">
      {onRetour && <button className="btn btn-contour btn-retour" onClick={onRetour}><ArrowLeft size={24} />Retour</button>}
      {icone}
      <div className="titres">
        <h1>{titre}</h1>
        {sousTitre && <span className="sous-titre">{sousTitre}</span>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  )
}
