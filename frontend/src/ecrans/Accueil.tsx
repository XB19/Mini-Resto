import { useEffect, useState } from 'react'
import { ArrowRight, BookUser, CalendarClock, ChevronRight, House, Moon, Pencil, Target, TriangleAlert } from 'lucide-react'
import { api, dateLongue, fcfa, nomJour, type Enveloppe, type Journee } from '../api'
import { useApp } from '../contexte'
import { Verdict } from './Journee'

/** Accueil : une seule grande action, les comptes du soir. */
export default function Accueil() {
  const app = useApp()
  const [j, setJ] = useState<Journee | null>(null)
  const [env, setEnv] = useState<Enveloppe[]>([])

  useEffect(() => {
    api.get<Journee>('/journee').then(setJ).catch(app.erreur)
    api.get<Enveloppe[]>('/enveloppes').then(setEnv).catch(() => {})
  }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!j) return <p className="vide">Chargement…</p>
  const b = j.bilan
  const fait = j.totalVentes != null
  const alertes = env.filter(e => e.alerte)
  const premiere = alertes[0]
  const noms = [...new Set(alertes.map(e => e.nom))].join(', ')
  const oublies = app.etat?.joursOublies ?? []

  return (
    <div className="pile accueil-simple">
      {oublies.map(d => (
        <button key={d} className="bandeau b-orange" onClick={() => app.aller('journee', 1, d)}>
          <CalendarClock size={28} /><span>Les comptes de <b>{dateLongue(d)}</b> ne sont pas faits.</span>
          <span className="lien-bandeau">Faire {nomJour(d)}<ChevronRight size={24} /></span>
        </button>
      ))}
      {fait ? (
        <>
          <Verdict b={b} quand="Aujourd'hui" />
          <div className="deux-boutons">
            <button className="btn btn-sombre btn-xl" onClick={() => app.aller('journee', 4)}>Voir le résultat<ArrowRight size={28} /></button>
            <button className="btn btn-contour btn-xl" onClick={() => app.aller('journee', 1)}><Pencil size={26} />Corriger</button>
          </div>
        </>
      ) : (
        <>
          <button className="grand-bouton" onClick={() => app.aller('journee', 1)}>
            <span className="grand-bouton-icone"><Moon size={64} /></span>
            <span><b>Faire mes comptes du soir</b><small>Mes ventes, mes achats, et le résultat se calcule tout seul.</small></span>
            <ArrowRight size={48} />
          </button>
          <p className="objectif-simple"><Target size={26} className="t-bleu" />
            <span>Pour ne pas perdre aujourd'hui : vendre au moins <b className="t-bleu">{fcfa(b.seuil)}</b>
              {j.depenses.length === 0 && b.partPrevue > 0 && ', plus le prix de vos achats'}.</span>
          </p>
        </>
      )}

      {premiere && (
        <button className="bandeau b-rouge" onClick={() => app.aller('enveloppes')}>
          <TriangleAlert size={28} />
          {alertes.length > 1
            ? <span><b>{alertes.length} paiements à faire</b> : {noms}.</span>
            : <span><b>{premiere.nom}</b>{' '}
              {premiere.enRetard
                ? `: c'était à payer le ${dateLongue(premiere.echeance)}. C'est payé ?`
                : `: à payer ${premiere.joursAvantEcheance === 0 ? "aujourd'hui" : premiere.joursAvantEcheance === 1 ? 'demain' : `dans ${premiere.joursAvantEcheance} jours`}. Il manque ${fcfa(premiere.manque)}.`}
            </span>}
          <ChevronRight size={26} style={{ marginLeft: 'auto' }} />
        </button>
      )}

      <div className="deux-boutons">
        <button className="btn btn-contour btn-xl" onClick={() => app.aller('maison')}><House size={28} />Je prends de l'argent pour la maison</button>
        <button className="btn btn-contour btn-xl" onClick={() => app.aller('credits')}><BookUser size={28} />Un client doit de l'argent</button>
      </div>
      {b.retraits > 0 && <p className="petit">Déjà pris aujourd'hui pour la maison : <b>{fcfa(b.retraits)}</b></p>}
    </div>
  )
}
