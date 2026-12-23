import { useEffect, useState } from 'react'
import { House, PiggyBank } from 'lucide-react'
import { api, fcfa, type BilanJour, type Retrait } from '../api'
import { useApp } from '../contexte'
import { Gros } from '../composants/Bilan'
import EntetePage from '../composants/EntetePage'
import Pave from '../composants/Pave'

/** Argent pris pour la maison : pas une dépense du resto, mais il sort de la boîte. */
export default function Maison() {
  const app = useApp()
  const [montant, setMontant] = useState('')
  const [b, setB] = useState<BilanJour | null>(null)
  useEffect(() => { api.get<BilanJour>('/bilan/jour').then(setB).catch(app.erreur) }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const libre = Math.max(0, b?.caisse.utilisable ?? 0)
  const trop = !!b && Number(montant) > libre

  const valider = async () => {
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    if (trop && !await app.confirmer(
      `Vous prenez ${fcfa(m - libre)} de trop. Cet argent est gardé pour le loyer, les salaires et l'épargne. Vous le prenez quand même ?`,
      'Oui, je le prends')) return
    try {
      const r = await api.post<Retrait>('/retraits', { montant: m })
      app.enregistre(`C'est enregistré · ${fcfa(r.montant)} pris pour la maison`, () => api.del('/retraits/' + r.id))
      app.aller('accueil')
    } catch (e) { app.erreur(e) }
  }

  return (
    <div>
      <EntetePage onRetour={() => app.aller('accueil')} icone={<div className="pastille-icone grande"><House size={36} /></div>}
        titre="Argent pour la maison" sousTitre="Combien prenez-vous dans la boîte ?" />
      <div className="saisie">
        <div className="saisie-gauche">
          <div className={`carte libre ${trop ? 'libre-trop' : ''}`}>
            <span className="question-saisie">Vous pouvez prendre jusqu'à</span>
            <Gros v={libre} className={trop ? 't-rouge' : 't-vert'} />
            <span className="petit">D'après ce qui est déjà noté dans le logiciel.</span>
          </div>
          {b && b.caisse.dansEnveloppes > 0 && (
            <div className="bandeau b-bleu"><PiggyBank size={26} /><span><b>{fcfa(b.caisse.dansEnveloppes)}</b> sont gardés pour le loyer, les salaires et l'épargne. N'y touchez pas.</span></div>
          )}
        </div>
        <Pave valeur={montant} onChange={setMontant} onValider={valider} couleur={trop ? 'rouge' : 'sombre'} texteValider="Je prends cet argent" />
      </div>
    </div>
  )
}
