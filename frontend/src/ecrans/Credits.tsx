import { useEffect, useState } from 'react'
import { BookUser, HandCoins, User, UserPlus, Smile } from 'lucide-react'
import { api, dateCourte, fcfa, type Vente } from '../api'
import { useApp } from '../contexte'
import EntetePage from '../composants/EntetePage'
import ChoixClient from '../composants/ChoixClient'
import Modale from '../composants/Modale'
import Pave from '../composants/Pave'

export default function Credits() {
  const app = useApp()
  const [donnees, setDonnees] = useState<{ credits: Vente[]; total: number } | null>(null)
  const [ajout, setAjout] = useState(false)
  const [montant, setMontant] = useState('')
  const [client, setClient] = useState(false)

  useEffect(() => { api.get<{ credits: Vente[]; total: number }>('/credits').then(setDonnees).catch(app.erreur) }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const aPaye = async (v: Vente) => {
    if (!await app.confirmer(`${v.client} a payé ${fcfa(v.montant)} ? L'argent comptera dans les ventes d'aujourd'hui.`, 'Oui, il a payé')) return
    try { await api.post('/credits/' + v.id + '/paye'); app.enregistre(`C'est enregistré · ${fcfa(v.montant)} encaissés`) } catch (e) { app.erreur(e) }
  }

  const ajouter = async (c: { clientId?: number; clientNom?: string }) => {
    try {
      const [v] = await api.post<Vente[]>('/ventes', { montant: Number(montant), credit: true, ...c })
      setClient(false); setAjout(false); setMontant('')
      app.enregistre(`C'est noté · ${v.client} doit ${fcfa(v.montant)}`, () => api.del('/ventes/' + v.id))
    } catch (e) { app.erreur(e) }
  }

  const parClient = new Map<string, Vente[]>()
  donnees?.credits.forEach(v => parClient.set(v.client ?? '?', [...(parClient.get(v.client ?? '?') ?? []), v]))

  return (
    <div>
      <EntetePage onRetour={() => app.aller('accueil')} icone={<div className="pastille-icone p-orange grande"><BookUser size={36} /></div>}
        titre="Crédits clients" sousTitre={<>Total à recevoir : <b className="t-orange">{fcfa(donnees?.total ?? 0)}</b></>}
        actions={<button className="btn btn-orange" onClick={() => setAjout(true)}><UserPlus size={24} />Ajouter un client qui doit</button>} />

      {donnees?.credits.length === 0 && <div className="carte vide"><Smile size={56} />Personne ne doit d'argent au resto.</div>}

      <div className="grille-cartes">
        {[...parClient.entries()].map(([nom, ventes]) => (
          <div key={nom} className="carte">
            <div className="carte-entete">
              <div className="pastille-icone p-orange"><User size={26} /></div>
              <div className="ligne-texte"><h3>{nom}</h3><span className="ligne-detail">{ventes.length} achat{ventes.length > 1 ? 's' : ''} pas encore payé{ventes.length > 1 ? 's' : ''}</span></div>
              <span className="ligne-montant t-orange">{fcfa(ventes.reduce((s, v) => s + v.montant, 0))}</span>
            </div>
            <ul className="lignes">
              {ventes.map(v => (
                <li key={v.id} className="ligne">
                  <div className="ligne-texte">
                    <span className="ligne-titre">{fcfa(v.montant)}</span>
                    <span className="ligne-detail">{[dateCourte(v.date), v.plat, v.note].filter(Boolean).join(' · ')}</span>
                  </div>
                  <button className="btn btn-vert" onClick={() => aPaye(v)}><HandCoins size={22} />Il a payé</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {ajout && !client && (
        <Modale titre="Combien le client doit-il ?" icone={BookUser} couleur="orange" onFermer={() => setAjout(false)}>
          <Pave valeur={montant} onChange={setMontant} couleur="orange" texteValider="Continuer"
            onValider={async () => { if (await app.montantOk(Number(montant))) setClient(true) }} />
        </Modale>
      )}
      {client && <ChoixClient onFermer={() => setClient(false)} onChoisir={ajouter} />}
    </div>
  )
}
