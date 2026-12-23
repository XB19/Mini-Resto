import { useCallback, useEffect, useRef, useState } from 'react'
import { BookUser, ChartColumn, CircleCheck, CookingPot, House, Lock, PiggyBank, TriangleAlert, Undo2, type LucideIcon } from 'lucide-react'
import { api, dateLongue, ErreurApi, fcfa, type Etat } from './api'
import { ContexteApp, type App as AppCtx, type Ecran, type Etape } from './contexte'
import Modale from './composants/Modale'
import Accueil from './ecrans/Accueil'
import Journee from './ecrans/Journee'
import Enveloppes from './ecrans/Enveloppes'
import Bilans from './ecrans/Bilans'
import Credits from './ecrans/Credits'
import Maison from './ecrans/Maison'
import Superviseur from './ecrans/Superviseur'

type Toast = { message: string; annuler?: () => Promise<void>; erreur?: boolean; id: number }
type Question = { message: string; oui: string; danger?: boolean; repondre: (r: boolean) => void }

const MENU: { ecran: Ecran; icone: LucideIcon; texte: string }[] = [
  { ecran: 'accueil', icone: House, texte: "Aujourd'hui" },
  { ecran: 'enveloppes', icone: PiggyBank, texte: 'Mes enveloppes' },
  { ecran: 'bilans', icone: ChartColumn, texte: 'Mes bilans' },
  { ecran: 'credits', icone: BookUser, texte: 'Crédits clients' },
]

export default function App() {
  // L'écran peut être choisi par l'adresse (#bilans…), sinon on ouvre toujours sur l'écran du jour.
  const [ecran, setEcran] = useState<Ecran>(() => {
    const h = window.location.hash.slice(1).split('/')[0] as Ecran
    return ['journee', 'enveloppes', 'bilans', 'credits', 'maison', 'superviseur'].includes(h) ? h : 'accueil'
  })
  const [etape, setEtape] = useState<Etape>(() => (Number(window.location.hash.split('/')[1]) || 1) as Etape)
  const [jourChoisi, setJourChoisi] = useState<string | undefined>()
  const [etat, setEtat] = useState<Etat | null>(null)
  const [horsLigne, setHorsLigne] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [question, setQuestion] = useState<Question | null>(null)
  const [version, setVersion] = useState(0)
  const minuteur = useRef<number | undefined>(undefined)
  const page = useRef<HTMLElement>(null)

  const rechargerEtat = useCallback(() => {
    api.get<Etat>('/etat').then(e => { setEtat(e); setHorsLigne(false) }).catch(() => setHorsLigne(true))
  }, [])
  // Relu à chaque enregistrement et chaque minute : la date reste juste si le logiciel est ouvert à minuit.
  useEffect(() => {
    rechargerEtat()
    const t = window.setInterval(rechargerEtat, 60_000)
    return () => window.clearInterval(t)
  }, [rechargerEtat, version])
  useEffect(() => { if (etat) document.title = etat.nomResto }, [etat])
  useEffect(() => { page.current?.scrollTo(0, 0) }, [ecran, etape])

  const montrer = (t: Omit<Toast, 'id'>, duree: number) => {
    window.clearTimeout(minuteur.current)
    setToast({ ...t, id: Date.now() })
    minuteur.current = window.setTimeout(() => setToast(null), duree)
  }

  const confirmer = (message: string, oui = 'Oui') =>
    new Promise<boolean>(repondre => setQuestion({ message, oui, danger: /supprimer|restaurer/i.test(oui), repondre }))

  const ctx: AppCtx = {
    etat,
    aller: (e, et, date) => { setEtape(et ?? 1); setJourChoisi(date); setEcran(e) },
    enregistre: (message = "C'est enregistré", annuler) => {
      setVersion(v => v + 1)
      montrer({ message, annuler }, annuler ? 6000 : 2000)
    },
    erreur: (e: unknown) => {
      const message = e instanceof ErreurApi || e instanceof Error ? e.message : String(e)
      montrer({ message, erreur: true }, 5000)
    },
    confirmer,
    montantOk: async (m: number) => {
      if (!m || m <= 0) { montrer({ message: 'Tapez un montant.', erreur: true }, 3000); return false }
      if (etat && m > etat.plafond) return confirmer(`Ce montant semble très élevé : ${fcfa(m)}. Vous confirmez ?`, 'Oui, je confirme')
      return true
    },
    version,
    rafraichir: () => setVersion(v => v + 1),
    rechargerEtat,
  }

  const annuler = async () => {
    if (!toast?.annuler) return
    try {
      await toast.annuler()
      setVersion(v => v + 1)
      montrer({ message: 'La saisie a été annulée' }, 2000)
    } catch (e) { ctx.erreur(e) }
  }

  const repondre = (r: boolean) => { question?.repondre(r); setQuestion(null) }
  const nav = (m: { ecran: Ecran; icone: LucideIcon; texte: string }, classe = '') => {
    const I = m.icone
    const actif = ecran === m.ecran || (m.ecran === 'accueil' && ['journee', 'maison'].includes(ecran))
    return (
      <button key={m.ecran} className={`nav ${classe} ${actif ? 'actif' : ''}`} onClick={() => ctx.aller(m.ecran)} title={m.texte}>
        <I size={26} strokeWidth={2} /><span>{m.texte}</span>
        {m.ecran === 'superviseur' && etat?.rappelSauvegarde && <i className="point" title="Sauvegarde sur clé USB à faire" />}
      </button>
    )
  }

  return (
    <ContexteApp.Provider value={ctx}>
      <div className="app">
        <aside className="laterale">
          <div className="marque">
            <div className="marque-logo"><CookingPot size={26} /></div>
            <div className="marque-texte">
              <div className="marque-nom">{etat?.nomResto ?? 'Mini resto'}</div>
              <div className="marque-sous">Gestion de la caisse</div>
            </div>
          </div>
          {MENU.map(m => nav(m))}
          {nav({ ecran: 'superviseur', icone: Lock, texte: 'Superviseur' }, 'nav-bas')}
          <div className="date-jour">
            <span>Aujourd'hui</span>
            <b>{etat ? dateLongue(etat.aujourdhui) : ''}</b>
          </div>
        </aside>

        <main className="page" ref={page}>
          {horsLigne && (
            <div className="bandeau b-rouge" style={{ marginBottom: 16 }}>
              <TriangleAlert size={24} />
              Le logiciel ne répond pas. Fermez la fenêtre puis rouvrez « Mini resto » depuis le bureau.
              <button className="btn btn-contour btn-s" onClick={rechargerEtat}>Réessayer</button>
            </div>
          )}
          {ecran === 'accueil' && <Accueil />}
          {ecran === 'journee' && <Journee key={`${jourChoisi}-${etape}`} date={jourChoisi} etapeInitiale={etape} onFin={() => ctx.aller('accueil')} />}
          {ecran === 'enveloppes' && <Enveloppes />}
          {ecran === 'bilans' && <Bilans />}
          {ecran === 'credits' && <Credits />}
          {ecran === 'maison' && <Maison />}
          {ecran === 'superviseur' && <Superviseur />}
        </main>

        {toast && (
          <div key={toast.id} className={`toast ${toast.erreur ? 'erreur' : ''}`} role="status">
            {toast.erreur ? <TriangleAlert size={28} /> : <CircleCheck size={28} />}
            <span>{toast.message}</span>
            {toast.annuler && <button className="btn btn-s" onClick={annuler}><Undo2 size={20} />Annuler</button>}
          </div>
        )}

        {question && (
          <Modale titre="Vous confirmez ?" icone={TriangleAlert} couleur={question.danger ? 'rouge' : 'orange'}>
            <p className="question">{question.message}</p>
            <div className="boutons-modale">
              <button className="btn btn-contour btn-l" onClick={() => repondre(false)}>Non, annuler</button>
              <button className={`btn btn-l ${question.danger ? 'btn-rouge' : 'btn-vert'}`} onClick={() => repondre(true)}>{question.oui}</button>
            </div>
          </Modale>
        )}
      </div>
    </ContexteApp.Provider>
  )
}
