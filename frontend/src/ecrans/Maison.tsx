import { useState } from 'react'
import { House, Info } from 'lucide-react'
import { api, fcfa, type Retrait } from '../api'
import { useApp } from '../contexte'
import EntetePage from '../composants/EntetePage'
import Pave from '../composants/Pave'

/** Argent pris pour la maison : pas une dépense du resto, mais il sort de la caisse. */
export default function Maison() {
  const app = useApp()
  const [montant, setMontant] = useState('')
  const [note, setNote] = useState('')

  const valider = async () => {
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    try {
      const r = await api.post<Retrait>('/retraits', { montant: m, note: note || null })
      app.enregistre(`C'est enregistré · ${fcfa(r.montant)} pris pour la maison`, () => api.del('/retraits/' + r.id))
      app.aller('accueil')
    } catch (e) { app.erreur(e) }
  }

  return (
    <div>
      <EntetePage onRetour={() => app.aller('accueil')} icone={<div className="pastille-icone grande"><House size={36} /></div>}
        titre="Je retire de l'argent pour la maison" sousTitre="Combien prenez-vous dans la caisse ?" />
      <div className="saisie">
        <div className="saisie-gauche">
          <div className="bandeau b-bleu"><Info size={24} /><span style={{ flex: 1 }}>Ce n'est pas une dépense du resto : le bénéfice ne change pas, mais l'argent sort de la boîte.</span></div>
          <input className="champ" placeholder="Note (facultatif)" value={note} onChange={e => setNote(e.target.value)} />
        </div>
        <Pave valeur={montant} onChange={setMontant} onValider={valider} couleur="sombre" texteValider="Valider le retrait" />
      </div>
    </div>
  )
}
