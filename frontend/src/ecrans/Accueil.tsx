import { useEffect, useState } from 'react'
import {
  ArrowRight, Banknote, Check, ChevronRight, House, PiggyBank, ShoppingBasket, Target, TrendingDown, TrendingUp,
  TriangleAlert, Usb,
} from 'lucide-react'
import { api, dateCourte, fcfa, type Enveloppe, type Journee } from '../api'
import { useApp, type Etape } from '../contexte'
import { Gros } from '../composants/Bilan'
import SauvegardeCle from '../composants/SauvegardeCle'

/** Accueil : la journée en 3 étapes, faite le soir. */
export default function Accueil() {
  const app = useApp()
  const [j, setJ] = useState<Journee | null>(null)
  const [env, setEnv] = useState<Enveloppe[]>([])
  const [cle, setCle] = useState(false)

  useEffect(() => {
    api.get<Journee>('/journee').then(setJ).catch(app.erreur)
    api.get<Enveloppe[]>('/enveloppes').then(setEnv).catch(() => {})
  }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const b = j?.bilan
  const ventesNotees = j?.totalVentes != null
  const achats = j?.depenses.reduce((s, d) => s + d.montant, 0) ?? 0
  const nbAchats = j?.depenses.length ?? 0
  const partCharges = b?.misDeCote ?? 0
  const alertes = env.filter(e => e.alerte)
  const termine = ventesNotees && nbAchats > 0

  const etape = (n: Etape, fait: boolean, icone: React.ReactNode, titre: string, couleur: string, contenu: React.ReactNode, bouton: string) => (
    <button className={`etape-carte ${fait ? 'fait' : ''}`} onClick={() => app.aller('journee', n)}>
      <div className="etape-haut">
        <div className={`pastille-icone grande p-${couleur}`}>{icone}</div>
        <span className={`etiquette-statut ${fait ? 'e-ok' : 'e-info'}`}>{fait ? <><Check size={16} />Fait</> : `Étape ${n}`}</span>
      </div>
      <h2>{titre}</h2>
      <div className="etape-contenu">{contenu}</div>
      <span className="etape-bouton">{bouton}<ArrowRight size={22} /></span>
    </button>
  )

  return (
    <div className="pile">
      {app.etat?.rappelSauvegarde && (
        <div className="bandeau b-orange">
          <Usb size={26} />
          <span>{app.etat.joursDepuisSauvegardeCle == null
            ? "Aucune sauvegarde sur clé USB n'a encore été faite."
            : `Dernière sauvegarde sur clé USB il y a ${app.etat.joursDepuisSauvegardeCle} jours.`}</span>
          <button className="btn btn-orange btn-s" onClick={() => setCle(true)}><Usb size={20} />Sauvegarder sur ma clé</button>
        </div>
      )}
      {alertes.map(e => (
        <button key={e.chargeId} className="bandeau b-rouge" onClick={() => app.aller('enveloppes')}>
          <TriangleAlert size={26} />
          <span><b>{e.nom}</b> :{' '}
            {e.enRetard
              ? `l'échéance du ${dateCourte(e.echeance)} est passée et n'est pas payée.`
              : `à payer ${e.joursAvantEcheance === 0 ? "aujourd'hui" : `dans ${e.joursAvantEcheance} jour${e.joursAvantEcheance > 1 ? 's' : ''}`}, il manque ${fcfa(e.manque)}.`}
          </span>
          <ChevronRight size={26} style={{ marginLeft: 'auto' }} />
        </button>
      ))}

      <div className="carte objectif-jour">
        <div className="pastille-icone grande p-bleu"><Target size={34} /></div>
        <div className="ligne-texte">
          <span className="stat-titre">Objectif du jour</span>
          <span className="objectif-texte">
            Vendre au moins <b className="t-bleu">{fcfa(partCharges)}</b> + le prix des achats
            {nbAchats > 0 && <> (<b className="t-rouge">{fcfa(achats)}</b>) = <b className="t-bleu">{fcfa(partCharges + achats)}</b></>}
          </span>
          <span className="petit">La part du jour pour le loyer, les salaires et l'épargne forcée est déjà comptée.</span>
        </div>
        <button className="btn btn-contour" onClick={() => app.aller('enveloppes')}><PiggyBank size={22} />Détail</button>
      </div>

      <div className="titre-section">
        <h2>Le bilan du soir</h2>
        <span className="petit">À faire en fin de journée, en 3 étapes.</span>
      </div>

      <div className="trois-etapes">
        {etape(1, ventesNotees, <Banknote size={36} />, 'Mes ventes', 'vert',
          ventesNotees ? <Gros v={j!.totalVentes!} className="t-vert" /> : <span className="petit">Tapez l'argent encaissé dans la journée.</span>,
          ventesNotees ? 'Corriger' : 'Noter mes ventes')}
        {etape(2, nbAchats > 0, <ShoppingBasket size={36} />, 'Mes achats', 'rouge',
          nbAchats > 0
            ? <><Gros v={achats} className="t-rouge" /><span className="petit">{nbAchats} achat{nbAchats > 1 ? 's' : ''} noté{nbAchats > 1 ? 's' : ''}</span></>
            : <span className="petit">Riz, haricots, spaghetti, œufs, gaz, eau… le prix de chaque achat.</span>,
          nbAchats > 0 ? 'Ajouter ou corriger' : 'Noter mes achats')}
        {etape(3, false, b && ventesNotees ? (b.gagne >= 0 ? <TrendingUp size={36} /> : <TrendingDown size={36} />) : <Target size={36} />,
          'Le résultat', ventesNotees && b ? (b.gagne >= 0 ? 'vert' : 'rouge') : 'bleu',
          ventesNotees && b
            ? <><span className="petit">{b.gagne >= 0 ? 'Le resto a gagné' : 'Le resto a perdu'}</span><Gros v={Math.abs(b.gagne)} className={b.gagne >= 0 ? 't-vert' : 't-rouge'} /></>
            : <span className="petit">Calculé tout seul quand les ventes sont notées.</span>,
          termine ? 'Voir le détail' : 'Voir')}
      </div>

      <div className="rangee">
        <button className="btn btn-contour" onClick={() => app.aller('maison')}><House size={22} />Je retire de l'argent pour la maison</button>
        {b && b.retraits > 0 && <span className="petit">Déjà retiré aujourd'hui : <b>{fcfa(b.retraits)}</b></span>}
      </div>

      {cle && <SauvegardeCle onFermer={() => setCle(false)} />}
    </div>
  )
}
