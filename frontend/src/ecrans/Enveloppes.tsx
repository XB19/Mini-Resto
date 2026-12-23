import { useEffect, useState } from 'react'
import { CalendarDays, CircleCheck, PiggyBank, TriangleAlert } from 'lucide-react'
import { api, dateCourte, fcfa, type Enveloppe, type Paiement } from '../api'
import { useApp } from '../contexte'
import { Icone } from '../icones'
import { Gros } from '../composants/Bilan'
import EntetePage from '../composants/EntetePage'
import Modale from '../composants/Modale'
import Pave from '../composants/Pave'

export default function Enveloppes() {
  const app = useApp()
  const [liste, setListe] = useState<Enveloppe[] | null>(null)
  const [paiement, setPaiement] = useState<Enveloppe | null>(null)
  const [montant, setMontant] = useState('')

  useEffect(() => { api.get<Enveloppe[]>('/enveloppes').then(setListe).catch(app.erreur) }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const payer = async () => {
    if (!paiement) return
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    if (paiement.frequence === 'mois' && paiement.joursAvantEcheance > 10 && !await app.confirmer(
      `C'est pour le paiement du ${dateCourte(paiement.echeance)}, dans ${paiement.joursAvantEcheance} jours. Vous avez vraiment déjà payé ?`, "Oui, c'est payé")) return
    try {
      const p = await api.post<Paiement>(`/enveloppes/${paiement.chargeId}/payer`, { montant: m, echeance: paiement.frequence === 'mois' ? paiement.echeance : undefined })
      setPaiement(null)
      app.enregistre(`C'est enregistré · ${p.charge} payé ${fcfa(p.montant)}`, () => api.del('/paiements/' + p.id))
    } catch (e) { app.erreur(e) }
  }

  const total = liste?.reduce((s, e) => s + e.solde, 0) ?? 0
  const partJour = liste?.reduce((s, e) => s + e.partAujourdhui, 0) ?? 0

  return (
    <div>
      <EntetePage onRetour={() => app.aller('accueil')} icone={<div className="pastille-icone p-bleu grande"><PiggyBank size={36} /></div>}
        titre="Mes enveloppes" sousTitre={`Argent mis de côté en ce moment : ${fcfa(total)}`} />

      {partJour > 0 && (
        <div className="bandeau b-bleu" style={{ marginBottom: 18 }}>
          <PiggyBank size={26} /><span>Aujourd'hui, mettez <b>{fcfa(partJour)}</b> de côté dans les enveloppes.</span>
        </div>
      )}

      {liste?.length === 0 && (
        <div className="carte vide"><PiggyBank size={56} />Aucune charge fixe n'est encore déclarée.<br />Le superviseur peut les ajouter dans l'espace Superviseur.</div>
      )}

      <div className="grille-cartes">
        {liste?.map(e => {
          if (e.frequence === 'jour') return (
            <div key={e.chargeId} className="carte enveloppe">
              <div className="carte-entete" style={{ marginBottom: 0 }}>
                <div className="pastille-icone p-bleu"><Icone nom={e.icone} defaut="tirelire" size={26} /></div>
                <div className="ligne-texte">
                  <h3>{e.nom}</h3>
                  <span className="ligne-detail">{fcfa(e.montant)} par jour d'ouverture</span>
                </div>
              </div>
              <div className="env-chiffres"><Gros v={e.solde} className="t-bleu" /><span>gardés, pas encore déposés</span></div>
              <div className="jauge"><div className={e.plein ? 'pleine' : ''} style={{ width: Math.min(100, Math.round(e.reuni * 100 / Math.max(1, e.objectif))) + '%' }} /></div>
              <p className="petit">Ce mois : {fcfa(e.reuni)} sur {fcfa(e.objectif)}.
                {e.partAujourdhui > 0 && <> Aujourd'hui : <b className="t-bleu">{fcfa(e.partAujourdhui)}</b>.</>}</p>
              <button className="btn btn-bleu btn-l pleine" disabled={e.solde <= 0} onClick={() => { setPaiement(e); setMontant(String(e.solde)) }}>
                <CircleCheck size={24} />J'ai déposé l'épargne
              </button>
            </div>
          )
          const pct = Math.min(100, Math.round(e.reuni * 100 / Math.max(1, e.objectif)))
          return (
            <div key={e.chargeId + e.echeance} className={`carte enveloppe ${e.alerte ? 'alerte' : ''}`}>
              <div className="carte-entete" style={{ marginBottom: 0 }}>
                <div className="pastille-icone p-bleu"><Icone nom={e.icone} defaut="epingle" size={26} /></div>
                <div className="ligne-texte">
                  <h3>{e.nom}</h3>
                  <span className="ligne-detail"><CalendarDays size={15} style={{ verticalAlign: -2 }} /> À payer le {dateCourte(e.echeance)}</span>
                </div>
              </div>
              <div className="env-chiffres">
                <Gros v={e.reuni} className="t-bleu" /><span>sur {fcfa(e.objectif)}</span>
                {e.enRetard
                  ? <span className="etiquette-statut e-alerte"><TriangleAlert size={16} />En retard</span>
                  : e.plein
                  ? <span className="etiquette-statut e-ok"><CircleCheck size={16} />Pleine</span>
                  : e.alerte
                    ? <span className="etiquette-statut e-alerte"><TriangleAlert size={16} />Dans {e.joursAvantEcheance} j</span>
                    : <span className="etiquette-statut e-info">{pct} %</span>}
              </div>
              <div className="jauge"><div className={e.plein ? 'pleine' : ''} style={{ width: pct + '%' }} /></div>
              <p className="petit">
                {e.plein ? "L'enveloppe est pleine." : `Il manque ${fcfa(e.manque)}.`}
                {e.partAujourdhui > 0 && <> Aujourd'hui : <b className="t-bleu">{fcfa(e.partAujourdhui)}</b>.</>}
              </p>
              <button className={`btn btn-l pleine ${e.enRetard || e.joursAvantEcheance <= 10 ? 'btn-bleu' : 'btn-contour'}`} onClick={() => { setPaiement(e); setMontant(String(e.objectif)) }}>
                <CircleCheck size={24} />J'ai payé
              </button>
            </div>
          )
        })}
      </div>

      {paiement && (
        <Modale titre={paiement.frequence === 'jour' ? `J'ai déposé : ${paiement.nom}` : `J'ai payé : ${paiement.nom}`} icone={PiggyBank} couleur="bleu" onFermer={() => setPaiement(null)}>
          <p className="petit">{paiement.frequence === 'jour'
            ? "Montant déposé (banque, tontine, mobile money…). Il sort de la boîte du resto."
            : 'Si la facture est différente du montant prévu, changez le montant.'}</p>
          <Pave valeur={montant} onChange={setMontant} onValider={payer} couleur="bleu" texteValider="Enregistrer le paiement" />
        </Modale>
      )}
    </div>
  )
}
