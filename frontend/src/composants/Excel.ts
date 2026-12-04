import * as XLSX from 'xlsx'
import { api, dateCourte, type Depense, type Paiement, type Retrait, type Vente } from '../api'

/** Export Excel (.xlsx) des lignes d'une période, pour un comptable ou une microfinance. */
export async function exporterExcel(debut: string, fin: string, nomResto: string, resume: [string, string | number][]) {
  const l = await api.get<{ ventes: Vente[]; credits: Vente[]; depenses: Depense[]; paiements: Paiement[]; retraits: Retrait[] }>(
    `/lignes?debut=${debut}&fin=${fin}`)
  const classeur = XLSX.utils.book_new()
  const feuille = (nom: string, lignes: Record<string, unknown>[], vide: Record<string, unknown>) => {
    const f = XLSX.utils.json_to_sheet(lignes.length ? lignes : [vide])
    f['!cols'] = Object.keys(lignes[0] ?? vide).map(() => ({ wch: 22 }))
    XLSX.utils.book_append_sheet(classeur, f, nom)
  }
  const r = XLSX.utils.aoa_to_sheet([[nomResto], [`Période du ${dateCourte(debut)} au ${dateCourte(fin)}`], [], ...resume])
  r['!cols'] = [{ wch: 40 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(classeur, r, 'Résumé')
  feuille('Ventes', l.ventes.map(v => ({
    'Date encaissement': dateCourte(v.dateEncaissement ?? v.date), Heure: v.heure?.slice(0, 5), 'Plat': v.plat ?? '',
    'Montant (FCFA)': v.montant, 'Client (crédit)': v.client ?? '', Note: v.note ?? '',
  })), { 'Date encaissement': '', 'Montant (FCFA)': 0 })
  feuille('Dépenses', l.depenses.map(d => ({
    Date: dateCourte(d.date), Heure: d.heure?.slice(0, 5), Catégorie: d.categorie, 'Montant (FCFA)': d.montant, Note: d.note ?? '',
  })), { Date: '', 'Montant (FCFA)': 0 })
  feuille('Charges payées', l.paiements.map(p => ({
    Date: dateCourte(p.date), Charge: p.charge, 'Échéance': dateCourte(p.echeance), 'Montant (FCFA)': p.montant,
  })), { Date: '', 'Montant (FCFA)': 0 })
  feuille('Retraits maison', l.retraits.map(x => ({
    Date: dateCourte(x.date), 'Montant (FCFA)': x.montant, Note: x.note ?? '',
  })), { Date: '', 'Montant (FCFA)': 0 })
  feuille('Crédits en cours', l.credits.map(v => ({
    Date: dateCourte(v.date), Client: v.client ?? '', 'Montant (FCFA)': v.montant, Note: v.note ?? '',
  })), { Date: '', 'Montant (FCFA)': 0 })
  XLSX.writeFile(classeur, `${nomResto.replace(/[^\p{L}\p{N} _-]/gu, '')} ${debut} au ${fin}.xlsx`)
}
