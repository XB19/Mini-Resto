import { dateCourte, dateLongue, fcfa, nomJour, nomMois, type BilanJour, type BilanPeriode, type Enveloppe } from '../api'
import Graphique from './Graphique'

/** Version imprimable (A4) : visible uniquement à l'impression. */
export function RapportJour({ b, nomResto, enveloppes }: { b: BilanJour; nomResto: string; enveloppes: Enveloppe[] }) {
  return (
    <div className="rapport">
      <EnTete nomResto={nomResto} titre="Rapport du jour" periode={dateLongue(b.date)} />
      <table className="r-table">
        <tbody>
          <tr><td>Ventes encaissées</td><td className="r-vert">{fcfa(b.ventes)}</td></tr>
          <tr><td>Dépenses du jour</td><td className="r-rouge">− {fcfa(b.depenses)}</td></tr>
          <tr><td>Mis de côté ({b.detailMises.map(m => `${m.charge} ${fcfa(m.montant)}`).join(' + ') || 'rien'})</td><td className="r-bleu">− {fcfa(b.misDeCote)}</td></tr>
          {b.complement !== 0 && <tr><td>Différence sur les charges payées</td><td className="r-bleu">{fcfa(-b.complement)}</td></tr>}
          <tr className="r-total"><td>Argent gagné ce jour</td><td>{fcfa(b.gagne)}</td></tr>
        </tbody>
      </table>
      <p className="r-phrase">{b.gagne >= 0 ? `Ce jour-là, le resto a gagné ${fcfa(b.gagne)}.` : `Ce jour-là, le resto a perdu ${fcfa(-b.gagne)}.`}</p>
      <ParCategorie lignes={b.depensesParCategorie} />
      <h3>Autres mouvements</h3>
      <table className="r-table">
        <tbody>
          <tr><td>Ventes à crédit (pas encore payées)</td><td>{fcfa(b.ventesACredit)}</td></tr>
          <tr><td>Charges fixes payées (prises dans les enveloppes)</td><td>{fcfa(b.chargesPayees)}</td></tr>
          <tr><td>Retraits pour la maison</td><td>{fcfa(b.retraits)}</td></tr>
        </tbody>
      </table>
      <CaisseR c={b.caisse} />
      <EtatEnveloppes enveloppes={enveloppes} />
      <PiedDePage />
    </div>
  )
}

export function RapportPeriode({ p, nomResto }: { p: BilanPeriode; nomResto: string }) {
  const mois = p.type === 'mois'
  const titre = mois ? 'Rapport du mois' : p.type === 'semaine' ? 'Rapport de la semaine' : 'Rapport du jour'
  const periode = mois ? nomMois(p.debut) : `du ${dateCourte(p.debut)} au ${dateCourte(p.fin)}`
  return (
    <div className="rapport">
      <EnTete nomResto={nomResto} titre={titre} periode={periode} />
      <table className="r-table">
        <tbody>
          <tr><td>Ventes encaissées</td><td className="r-vert">{fcfa(p.ventes)}</td></tr>
          <tr><td>Dépenses</td><td className="r-rouge">− {fcfa(p.depenses)}</td></tr>
          <tr><td>Mis de côté et payé pour les charges</td><td className="r-bleu">− {fcfa(p.chargesFixes)}</td></tr>
          <tr className="r-total"><td>Bénéfice {mois ? 'du mois' : 'de la période'}</td><td>{fcfa(p.benefice)}</td></tr>
        </tbody>
      </table>
      <p className="r-phrase">
        {p.comparaison.evolutionVentes != null && `Ventes : ${p.comparaison.evolutionVentes >= 0 ? '+' : ''}${p.comparaison.evolutionVentes} % par rapport à la période précédente. `}
        Moyenne des ventes par jour d'ouverture : {fcfa(p.moyenneParJour)} ({p.joursAvecVentes} jours).
        {p.meilleurJour && ` Meilleur jour : ${nomJour(p.meilleurJour.date)} ${dateCourte(p.meilleurJour.date)} (${fcfa(p.meilleurJour.ventes)}).`}
        {p.jourFaible && ` Jour le plus faible : ${nomJour(p.jourFaible.date)} ${dateCourte(p.jourFaible.date)} (${fcfa(p.jourFaible.ventes)}).`}
      </p>
      {p.type !== 'jour' && <div className="r-graphe"><Graphique serie={p.serie} largeur={680} hauteur={220} /></div>}
      <ParCategorie lignes={p.depensesParCategorie} />
      {p.charges && p.charges.lignes.length > 0 && (
        <>
          <h3>Charges fixes du mois</h3>
          <table className="r-table r-petit">
            <thead><tr><th>Charge</th><th>À payer le</th><th>Prévu</th><th>Payé</th><th>Réuni</th></tr></thead>
            <tbody>
              {p.charges.lignes.map(l => (
                <tr key={l.charge + l.echeance}><td>{l.charge}</td><td>{dateCourte(l.echeance)}</td><td>{fcfa(l.prevu)}</td>
                  <td>{l.paye == null ? 'pas encore' : fcfa(l.paye)}</td><td>{fcfa(l.reuni)}</td></tr>
              ))}
            </tbody>
          </table>
          {p.charges.messages.map(m => <p key={m} className="r-alerte">Attention : {m}</p>)}
        </>
      )}
      {p.platsLesPlusVendus.length > 0 && (
        <>
          <h3>Plats les plus vendus</h3>
          <table className="r-table r-petit"><tbody>
            {p.platsLesPlusVendus.map(x => <tr key={x.plat}><td>{x.plat}</td><td>{x.nombre} ventes</td><td>{fcfa(x.montant)}</td></tr>)}
          </tbody></table>
        </>
      )}
      <table className="r-table r-petit">
        <tbody>
          <tr><td>Crédits clients en cours</td><td>{fcfa(p.creditsEnCours)}</td></tr>
          <tr><td>Retraits pour la maison</td><td>{fcfa(p.retraits)}</td></tr>
        </tbody>
      </table>
      <CaisseR c={p.caisse} />
      <EtatEnveloppes enveloppes={p.enveloppes} />
      <PiedDePage />
    </div>
  )
}

function EnTete({ nomResto, titre, periode }: { nomResto: string; titre: string; periode: string }) {
  return (
    <div className="r-entete">
      <div><h1>{nomResto}</h1><div>Agoè, Lomé</div></div>
      <div className="r-droite"><h2>{titre}</h2><div>{periode}</div></div>
    </div>
  )
}

function ParCategorie({ lignes }: { lignes: { categorie: string; montant: number }[] }) {
  if (!lignes.length) return null
  return (
    <>
      <h3>Dépenses par catégorie</h3>
      <table className="r-table r-petit"><tbody>
        {lignes.map(l => <tr key={l.categorie}><td>{l.categorie}</td><td>{fcfa(l.montant)}</td></tr>)}
      </tbody></table>
    </>
  )
}

function CaisseR({ c }: { c: BilanJour['caisse'] }) {
  return (
    <>
      <h3>Caisse attendue</h3>
      <table className="r-table r-petit"><tbody>
        <tr><td>Argent qui doit être dans la boîte du resto</td><td><b>{fcfa(c.attendue)}</b></td></tr>
        {c.compte != null && <tr><td>Argent compté le soir</td><td><b>{fcfa(c.compte)}</b></td></tr>}
        <tr><td>dont argent des enveloppes (à ne pas utiliser)</td><td>{fcfa(c.dansEnveloppes)}</td></tr>
        <tr><td>Argent utilisable</td><td>{fcfa(c.utilisable)}</td></tr>
      </tbody></table>
    </>
  )
}

function EtatEnveloppes({ enveloppes }: { enveloppes: Enveloppe[] }) {
  if (!enveloppes.length) return null
  return (
    <>
      <h3>État des enveloppes</h3>
      <table className="r-table r-petit">
        <thead><tr><th>Charge</th><th>À payer le</th><th>Réuni</th><th>Objectif</th><th>Manque</th></tr></thead>
        <tbody>
          {enveloppes.map(e => (
            <tr key={e.chargeId + e.echeance}><td>{e.nom}</td><td>{dateCourte(e.echeance)}</td><td>{fcfa(e.reuni)}</td><td>{fcfa(e.objectif)}</td><td>{fcfa(e.manque)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function PiedDePage() {
  const d = new Date()
  return <p className="r-pied">Imprimé le {d.toLocaleDateString('fr-FR')} à {d.toLocaleTimeString('fr-FR').slice(0, 5)} — Logiciel de gestion du mini resto</p>
}
