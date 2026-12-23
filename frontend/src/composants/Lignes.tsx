import { useState } from 'react'
import { Banknote, BookUser, ClipboardList, HandCoins, House, Pencil, Trash2 } from 'lucide-react'
import { api, fcfa, heureCourte, type Jour } from '../api'
import { useApp } from '../contexte'
import { Icone } from '../icones'
import Modale from './Modale'
import Pave from './Pave'

type Couleur = 'vert' | 'rouge' | 'bleu' | 'orange' | 'sombre'
type Ligne = {
  cle: string; type: 'vente' | 'depense' | 'retrait' | 'paiement'; id: number; heure: string; icone: React.ReactNode;
  titre: string; detail: string; montant: number; couleur: Couleur; signe: string
}

/** Liste des saisies d'un jour, avec « Corriger » et « Supprimer ». */
export default function Lignes({ jour, date, modifiable }: { jour: Jour; date: string; modifiable: boolean }) {
  const app = useApp()
  const [edition, setEdition] = useState<Ligne | null>(null)
  const [montant, setMontant] = useState('')
  const [note, setNote] = useState('')
  const notes = new Map<string, string>()

  const detail = (heure: string, ...autres: (string | null | undefined)[]) =>
    [heure ? heureCourte(heure) : null, ...autres].filter(Boolean).join(' · ')

  const lignes: Ligne[] = [
    ...jour.ventes.map(v => {
      const credit = v.statut === 'CREDIT'
      const payeAujourdhui = v.dateEncaissement === date && v.date !== date
      notes.set('v' + v.id, v.note ?? '')
      return {
        cle: 'v' + v.id, type: 'vente' as const, id: v.id, heure: v.heure,
        icone: credit ? <BookUser size={24} /> : payeAujourdhui ? <HandCoins size={24} /> : v.platId ? <Icone nom={v.icone} size={24} /> : <Banknote size={24} />,
        titre: v.plat ?? (v.totalJour ? 'Ventes du jour' : 'Vente'),
        detail: detail(v.heure, credit ? `À crédit — ${v.client}` : payeAujourdhui ? `Crédit payé par ${v.client}` : null, v.totalJour ? null : v.note),
        montant: v.montant, couleur: credit ? 'orange' as const : 'vert' as const, signe: credit ? '' : '+',
      }
    }),
    ...jour.depenses.map(d => {
      notes.set('d' + d.id, d.note ?? '')
      return {
        cle: 'd' + d.id, type: 'depense' as const, id: d.id, heure: d.heure, icone: <Icone nom={d.icone} size={24} />,
        titre: d.categorie, detail: detail(d.heure, d.note), montant: d.montant, couleur: 'rouge' as const, signe: '−',
      }
    }),
    ...jour.paiements.map(p => ({
      cle: 'p' + p.id, type: 'paiement' as const, id: p.id, heure: '', icone: <Icone nom={p.icone} defaut="epingle" size={24} />,
      titre: `${p.charge} payé`, detail: 'Pris dans l\'enveloppe', montant: p.montant, couleur: 'bleu' as const, signe: '−',
    })),
    ...jour.retraits.map(r => ({
      cle: 'r' + r.id, type: 'retrait' as const, id: r.id, heure: r.heure, icone: <House size={24} />,
      titre: 'Retrait pour la maison', detail: detail(r.heure, r.note), montant: r.montant, couleur: 'sombre' as const, signe: '−',
    })),
  ].sort((a, b) => (b.heure || '').localeCompare(a.heure || ''))

  const url = (l: Ligne) => ({ vente: '/ventes/', depense: '/depenses/', retrait: '/retraits/', paiement: '/paiements/' }[l.type] + l.id)

  const supprimer = async (l: Ligne) => {
    if (!await app.confirmer(`Supprimer « ${l.titre} » de ${fcfa(l.montant)} ?`, 'Oui, supprimer')) return
    try { await api.del(url(l)); app.enregistre('La ligne a été supprimée') } catch (e) { app.erreur(e) }
  }

  const ouvrir = (l: Ligne) => { setEdition(l); setMontant(String(l.montant)); setNote(notes.get(l.cle) ?? '') }

  const corriger = async () => {
    if (!edition) return
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    try {
      await api.put(url(edition), { montant: m, note })
      setEdition(null)
      app.enregistre('La correction est enregistrée')
    } catch (e) { app.erreur(e) }
  }

  if (lignes.length === 0) {
    return <div className="vide"><ClipboardList size={48} />Rien n'est encore noté pour ce jour.</div>
  }

  return (
    <>
      <ul className="lignes">
        {lignes.map(l => (
          <li key={l.cle} className="ligne">
            <div className={`pastille-icone p-${l.couleur === 'sombre' ? '' : l.couleur}`}>{l.icone}</div>
            <div className="ligne-texte">
              <span className="ligne-titre">{l.titre}</span>
              {l.detail && <span className="ligne-detail">{l.detail}</span>}
            </div>
            <span className={`ligne-montant t-${l.couleur === 'sombre' ? 'doux' : l.couleur}`}>{l.signe} {fcfa(l.montant)}</span>
            {modifiable && <div className="ligne-actions">
              {(l.type === 'vente' || l.type === 'depense') && (
                <button className="btn btn-contour btn-s" onClick={() => ouvrir(l)}><Pencil size={18} />Corriger</button>
              )}
              <button className="btn btn-contour btn-s" onClick={() => supprimer(l)}><Trash2 size={18} />Supprimer</button>
            </div>}
          </li>
        ))}
      </ul>
      {edition && (
        <Modale titre={`Corriger : ${edition.titre}`} icone={Pencil} couleur={edition.type === 'vente' ? 'vert' : 'rouge'} onFermer={() => setEdition(null)}>
          <input className="champ" placeholder="Note (facultatif)" value={note} onChange={e => setNote(e.target.value)} />
          <Pave valeur={montant} onChange={setMontant} onValider={corriger} couleur={edition.type === 'vente' ? 'vert' : 'rouge'} texteValider="Enregistrer la correction" />
        </Modale>
      )}
    </>
  )
}
