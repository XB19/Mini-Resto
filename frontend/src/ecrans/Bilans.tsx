import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  BookUser, CalendarCheck, CalendarDays, CalendarRange, ChartColumn, ChevronLeft, ChevronRight, CircleCheck, Clock,
  FileDown, FileSpreadsheet, House, PiggyBank, Printer, ShoppingCart, TrendingDown, TrendingUp, TriangleAlert, Trophy,
} from 'lucide-react'
import {
  ajouterJours, ajouterMois, api, dateCourte, dateLongue, fcfa, nomJour, nomMois,
  type BilanPeriode, type Enveloppe, type Jour,
} from '../api'
import { useApp } from '../contexte'
import { Icone } from '../icones'
import { Caisse, Phrase, QuatreChiffres } from '../composants/Bilan'
import EntetePage from '../composants/EntetePage'
import Graphique from '../composants/Graphique'
import Lignes from '../composants/Lignes'
import Modale from '../composants/Modale'
import { RapportJour, RapportPeriode } from '../composants/Rapport'
import { exporterExcel } from '../composants/Excel'

type Onglet = 'jour' | 'semaine' | 'mois'
const ONGLETS: { o: Onglet; texte: string; icone: typeof CalendarDays }[] = [
  { o: 'jour', texte: 'Jour', icone: CalendarCheck }, { o: 'semaine', texte: 'Semaine', icone: CalendarRange }, { o: 'mois', texte: 'Mois', icone: CalendarDays },
]

/** « exports » : boutons imprimer, PDF et Excel, réservés à l'espace superviseur. */
export default function Bilans({ exports = false }: { exports?: boolean }) {
  const app = useApp()
  const auj = app.etat?.aujourdhui ?? new Date().toISOString().slice(0, 10)
  const [onglet, setOnglet] = useState<Onglet>('jour')
  const [ref, setRef] = useState(auj)
  const [jour, setJour] = useState<Jour | null>(null)
  const [enveloppes, setEnveloppes] = useState<Enveloppe[]>([])
  const [periode, setPeriode] = useState<BilanPeriode | null>(null)
  const [aidePdf, setAidePdf] = useState(false)

  useEffect(() => {
    if (onglet === 'jour') {
      setJour(null)
      api.get<Jour>('/jour?date=' + ref).then(setJour).catch(app.erreur)
      api.get<Enveloppe[]>('/enveloppes').then(setEnveloppes).catch(() => {})
    } else {
      setPeriode(null)
      api.get<BilanPeriode>(`/bilan/periode?type=${onglet}&date=${ref}`).then(setPeriode).catch(app.erreur)
    }
  }, [onglet, ref, app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const deplacer = (sens: number) => setRef(r =>
    onglet === 'jour' ? ajouterJours(r, sens) : onglet === 'semaine' ? ajouterJours(r, 7 * sens) : ajouterMois(r, sens))

  const titre = onglet === 'jour' ? dateLongue(ref)
    : onglet === 'mois' ? nomMois(ref)
    : periode ? `Du ${dateCourte(periode.debut)} au ${dateCourte(periode.fin)}` : 'Semaine'
  const precedent = { jour: "Jour d'avant", semaine: "Semaine d'avant", mois: 'Mois précédent' }[onglet]
  const suivant = { jour: 'Jour suivant', semaine: 'Semaine suivante', mois: 'Mois suivant' }[onglet]
  const futur = onglet === 'jour' ? ref >= auj : periode ? periode.fin >= auj : false
  const pret = onglet === 'jour' ? !!jour : !!periode

  const excel = async () => {
    const nom = app.etat?.nomResto ?? 'Mini resto'
    try {
      if (onglet === 'jour' && jour) {
        const b = jour.bilan
        await exporterExcel(ref, ref, nom, [['Ventes encaissées', b.ventes], ['Dépenses', b.depenses], ['Mis de côté et payé pour les charges', b.misDeCote + b.complement],
          ['Argent gagné', b.gagne], ['Caisse attendue', b.caisse.attendue]])
      } else if (periode) {
        await exporterExcel(periode.debut, periode.fin, nom, [
          ['Ventes encaissées', periode.ventes], ['Dépenses', periode.depenses],
          ['Mis de côté et payé pour les charges', periode.chargesFixes], ['Bénéfice', periode.benefice],
          ...periode.depensesParCategorie.map(c => ['Dépenses — ' + c.categorie, c.montant] as [string, number]),
          ['Crédits clients en cours', periode.creditsEnCours], ['Retraits pour la maison', periode.retraits],
          ['Caisse attendue', periode.caisse.attendue]])
      }
      app.enregistre('Le fichier Excel est dans « Téléchargements »')
    } catch (e) { app.erreur(e) }
  }

  return (
    <div>
      <EntetePage onRetour={exports ? undefined : () => app.aller('accueil')} icone={<div className="pastille-icone grande"><ChartColumn size={36} /></div>}
        titre={exports ? 'Rapports' : 'Mes bilans'}
        actions={exports && <>
          <button className="btn btn-contour" disabled={!pret} onClick={() => window.print()}><Printer size={22} />Imprimer</button>
          <button className="btn btn-contour" disabled={!pret} onClick={() => setAidePdf(true)}><FileDown size={22} />PDF</button>
          <button className="btn btn-contour" disabled={!pret} onClick={excel}><FileSpreadsheet size={22} />Excel</button>
        </>} />

      <div className="segments" style={{ marginBottom: 16 }}>
        {ONGLETS.map(({ o, texte, icone: I }) => (
          <button key={o} className={`segment ${onglet === o ? 'actif' : ''}`} onClick={() => { setOnglet(o); setRef(auj) }}><I size={22} />{texte}</button>
        ))}
      </div>
      <div className="periode">
        <button className="btn btn-contour" onClick={() => deplacer(-1)}><ChevronLeft size={24} />{precedent}</button>
        <h2>{titre}</h2>
        <button className="btn btn-contour" onClick={() => deplacer(1)} disabled={futur}>{suivant}<ChevronRight size={24} /></button>
      </div>

      {onglet === 'jour' && jour && (
        <div className="pile">
          <QuatreChiffres ventes={jour.bilan.ventes} depenses={jour.bilan.depenses} misDeCote={jour.bilan.misDeCote + jour.bilan.complement} gagne={jour.bilan.gagne}
            titreGagne={ref === auj ? "Argent gagné aujourd'hui" : 'Argent gagné ce jour'} />
          <Phrase gagne={jour.bilan.gagne} quand={ref === auj ? "Aujourd'hui" : `Le ${dateCourte(ref)}`} />
          <div className="deux-colonnes">
            <div className="pile">
              <Caisse b={jour.bilan} />
              {jour.bilan.detailMises.length > 0 && (
                <div className="carte">
                  <div className="carte-entete"><div className="pastille-icone p-bleu"><PiggyBank size={26} /></div><h3>Mis de côté {ref === auj ? "aujourd'hui" : 'ce jour-là'}</h3></div>
                  <div className="liste-cle">
                    {jour.bilan.detailMises.map(m => <div key={m.charge}>{m.charge}<span className="valeur t-bleu">{fcfa(m.montant)}</span></div>)}
                  </div>
                </div>
              )}
            </div>
            <div className="carte">
              <div className="carte-entete"><h3>Ce qui a été noté</h3></div>
              <Lignes jour={jour} date={ref} modifiable={ref >= ajouterJours(auj, -(app.etat?.joursLibres ?? 0))} />
            </div>
          </div>
        </div>
      )}

      {onglet !== 'jour' && periode && <VuePeriode p={periode} />}
      {!pret && <p className="vide">Chargement…</p>}

      {aidePdf && (
        <Modale titre="Enregistrer en PDF" icone={FileDown} couleur="bleu" onFermer={() => setAidePdf(false)}>
          <ol className="etapes-pdf">
            <li>À « Imprimante », choisissez <b>Microsoft Print to PDF</b>.</li>
            <li>Cliquez sur <b>Imprimer</b>.</li>
            <li>Choisissez le <b>Bureau</b> ou votre <b>clé USB</b>, puis <b>Enregistrer</b>.</li>
          </ol>
          <button className="btn btn-bleu btn-l pleine" onClick={() => { setAidePdf(false); setTimeout(() => window.print(), 200) }}>Continuer</button>
        </Modale>
      )}

      {createPortal(
        <div className="zone-impression">
          {onglet === 'jour' && jour && <RapportJour b={jour.bilan} nomResto={app.etat?.nomResto ?? ''} enveloppes={enveloppes} />}
          {onglet !== 'jour' && periode && <RapportPeriode p={periode} nomResto={app.etat?.nomResto ?? ''} />}
        </div>,
        document.body,
      )}
    </div>
  )
}

function Evolution({ v, texte }: { v: number | null; texte: string }) {
  if (v == null) return null
  return (
    <span className={`evolution ${v >= 0 ? 'hausse' : 'baisse'}`}>
      {v >= 0 ? <TrendingUp size={22} /> : <TrendingDown size={22} />}{v >= 0 ? '+' : ''}{v} % {texte}
    </span>
  )
}

function VuePeriode({ p }: { p: BilanPeriode }) {
  const mois = p.type === 'mois'
  const quoi = mois ? 'par rapport au mois dernier' : 'par rapport à la semaine dernière'
  return (
    <div className="pile">
      <QuatreChiffres ventes={p.ventes} depenses={p.depenses} misDeCote={p.chargesFixes} gagne={p.benefice}
        titreGagne={mois ? 'Argent gagné ce mois' : 'Argent gagné cette semaine'} />
      <div className="rangee">
        <Phrase gagne={p.benefice} quand={mois ? 'Ce mois-ci' : 'Cette semaine'} />
        <div className="rangee pousse">
          <Evolution v={p.comparaison.evolutionVentes} texte={`de ventes ${quoi}`} />
          <Evolution v={p.comparaison.evolutionBenefice} texte="de bénéfice" />
        </div>
      </div>

      {p.charges?.messages.map(m => <div key={m} className="bandeau b-rouge"><TriangleAlert size={24} />{m}</div>)}

      <div className="carte">
        <div className="carte-entete"><h3>Ventes et dépenses jour par jour</h3></div>
        <Graphique serie={p.serie} />
      </div>

      <div className="deux-colonnes">
        <div className="carte">
          <div className="carte-entete"><div className="pastille-icone p-vert"><Trophy size={26} /></div><h3>Les jours</h3></div>
          <div className="liste-cle">
            <div><Clock size={22} className="t-doux" />Moyenne par jour de vente ({p.joursAvecVentes} j)<span className="valeur">{fcfa(p.moyenneParJour)}</span></div>
            {p.meilleurJour && <div><TrendingUp size={22} className="t-vert" />Meilleur jour : {nomJour(p.meilleurJour.date)} {dateCourte(p.meilleurJour.date)}<span className="valeur t-vert">{fcfa(p.meilleurJour.ventes)}</span></div>}
            {p.jourFaible && <div><TrendingDown size={22} className="t-rouge" />Jour le plus faible : {nomJour(p.jourFaible.date)} {dateCourte(p.jourFaible.date)}<span className="valeur t-rouge">{fcfa(p.jourFaible.ventes)}</span></div>}
            <div><BookUser size={22} className="t-orange" />Crédits clients en cours<span className="valeur t-orange">{fcfa(p.creditsEnCours)}</span></div>
            <div><House size={22} className="t-doux" />Retraits pour la maison<span className="valeur">{fcfa(p.retraits)}</span></div>
          </div>
          {p.platsLesPlusVendus.length > 0 && (
            <>
              <h3 style={{ margin: '18px 0 6px' }}>Plats les plus vendus</h3>
              <div className="liste-cle">
                {p.platsLesPlusVendus.slice(0, 6).map(x => (
                  <div key={x.plat}><Icone nom={x.icone} defaut="couverts" size={22} className="t-vert" />{x.plat} · {x.nombre} ventes<span className="valeur">{fcfa(x.montant)}</span></div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="carte">
          <div className="carte-entete"><div className="pastille-icone p-rouge"><ShoppingCart size={26} /></div><h3>Dépenses par catégorie</h3></div>
          {p.depensesParCategorie.length === 0 && <p className="petit">Aucune dépense.</p>}
          <div className="liste-cle">
            {p.depensesParCategorie.map(c => <div key={c.categorie}><Icone nom={c.icone} size={22} className="t-rouge" />{c.categorie}<span className="valeur t-rouge">{fcfa(c.montant)}</span></div>)}
          </div>
          {p.charges && p.charges.lignes.length > 0 && (
            <>
              <h3 style={{ margin: '18px 0 6px' }} className="t-bleu">À payer ce mois</h3>
              <div className="liste-cle">
                {p.charges.lignes.map(l => (
                  <div key={l.charge + l.echeance}>
                    <Icone nom={l.icone} defaut="epingle" size={22} className="t-bleu" />
                    <span>{l.charge} <span className="petit">· le {dateCourte(l.echeance)}</span></span>
                    {l.paye == null
                      ? <span className="etiquette-statut e-info">{fcfa(l.reuni)} mis de côté</span>
                      : <span className="etiquette-statut e-ok"><CircleCheck size={15} />Payé</span>}
                    <span className="valeur t-bleu">{fcfa(l.paye ?? l.prevu)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
