import { useEffect, useState } from 'react'
import { BookUser, User, UserPlus } from 'lucide-react'
import { api, type Client } from '../api'
import Modale from './Modale'

/** Demande le nom du client qui paiera plus tard. */
export default function ChoixClient({ onChoisir, onFermer }: { onChoisir: (c: { clientId?: number; clientNom?: string }) => void; onFermer: () => void }) {
  const [clients, setClients] = useState<Client[]>([])
  const [nom, setNom] = useState('')
  useEffect(() => { api.get<Client[]>('/clients').then(setClients).catch(() => {}) }, [])
  const filtres = clients.filter(c => c.nom.toLowerCase().includes(nom.trim().toLowerCase())).slice(0, 12)
  const nouveau = nom.trim() && !clients.some(c => c.nom.toLowerCase() === nom.trim().toLowerCase())

  return (
    <Modale titre="Qui va payer plus tard ?" icone={BookUser} couleur="orange" onFermer={onFermer} large>
      <input className="champ champ-l" autoFocus placeholder="Tapez le nom du client" value={nom} onChange={e => setNom(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && nom.trim()) onChoisir({ clientNom: nom.trim() }) }} />
      {nouveau && (
        <button className="btn btn-orange btn-l pleine" onClick={() => onChoisir({ clientNom: nom.trim() })}>
          <UserPlus size={26} />Nouveau client : {nom.trim()}
        </button>
      )}
      {filtres.length > 0 && <p className="petit">Ou choisissez un client déjà connu :</p>}
      <div className="grille-tuiles">
        {filtres.map(c => (
          <button key={c.id} className="tuile petite t-orange" onClick={() => onChoisir({ clientId: c.id })}>
            <div className="pastille-icone p-orange"><User size={26} /></div>{c.nom}
          </button>
        ))}
      </div>
    </Modale>
  )
}
