import { useEffect, useState } from 'react'
import {
  ArrowRight, Banknote, BookUser, Check, ChevronDown, ChevronUp, CircleCheck, CopyPlus, Flame, House, PiggyBank,
  Printer, ShoppingBasket, Target, Trash2, TrendingDown, TrendingUp, Vault,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { api, dateCourte, fcfa, type Categorie, type Enveloppe, type Journee as JourneeT } from '../api'
import { useApp, type Etape } from '../contexte'
import { Icone } from '../icones'
import { Gros } from '../composants/Bilan'
import EntetePage from '../composants/EntetePage'
import Pave from '../composants/Pave'
import { RapportJour } from '../composants/Rapport'

const ETAPES: { n: Etape; titre: string; icone: typeof Banknote }[] = [
  { n: 1, titre: 'Mes ventes', icone: Banknote },
  { n: 2, titre: 'Mes achats', icone: ShoppingBasket },
  { n: 3, titre: 'Le résultat', icone: Target },
]

/** Bilan du soir : 1. total des ventes, 2. prix de chaque achat, 3. résultat calculé tout seul. */
export default function Journee() {
  const app = useApp()
  const [j, setJ] = useState<JourneeT | null>(null)
  const [categories, setCategories] = useState<Categorie[]>([])
  const etape = app.etape

  useEffect(() => {
    api.get<JourneeT>('/journee').then(setJ).catch(app.erreur)
    api.get<Categorie[]>('/categories').then(setCategories).catch(app.erreur)
  }, [app.version]) // eslint-disable-line react-hooks/exhaustive-deps

  const fait = (n: Etape) => n === 1 ? j?.totalVentes != null : n === 2 ? (j?.depenses.length ?? 0) > 0 : false

  return (
    <div>
      <EntetePage onRetour={() => app.aller('accueil')} titre="Bilan de la journée" sousTitre={j ? `Journée du ${dateCourte(j.date)}` : ''} />

      <div className="stepper">
        {ETAPES.map(({ n, titre, icone: I }, i) => (
          <div key={n} className="stepper-bloc">
            {i > 0 && <div className={`stepper-trait ${etape >= n ? 'actif' : ''}`} />}
            <button className={`stepper-etape ${etape === n ? 'actif' : ''} ${fait(n) && etape !== n ? 'fait' : ''}`} onClick={() => app.aller('journee', n)}>
              <span className="stepper-rond">{fait(n) && etape !== n ? <Check size={22} strokeWidth={3} /> : <I size={22} />}</span>
              <span><small>Étape {n}</small>{titre}</span>
            </button>
          </div>
        ))}
      </div>

      {!j ? <p className="vide">Chargement…</p>
        : etape === 1 ? <EtapeVentes j={j} />
        : etape === 2 ? <EtapeAchats j={j} categories={categories} onMaj={setJ} />
        : <EtapeResultat j={j} categories={categories} />}
    </div>
  )
}

// ---------------------------------------------------------------- Étape 1

function EtapeVentes({ j }: { j: JourneeT }) {
  const app = useApp()
  const [montant, setMontant] = useState(j.totalVentes ? String(j.totalVentes) : '')

  const valider = async () => {
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    try {
      await api.put('/journee/ventes', { montant: m })
      app.enregistre(`C'est enregistré · ventes du jour ${fcfa(m)}`)
      app.aller('journee', 2)
    } catch (e) { app.erreur(e) }
  }

  return (
    <div className="saisie">
      <div className="saisie-gauche">
        <div className="carte carte-consigne">
          <div className="pastille-icone p-vert grande"><Banknote size={36} /></div>
          <div>
            <p className="question-saisie">Combien d'argent avez-vous encaissé aujourd'hui ?</p>
            <p className="petit">Comptez l'argent des ventes de la journée (ayimolou, accompagnements, boissons…) et tapez le total.</p>
          </div>
        </div>
        {j.totalVentes != null && (
          <div className="bandeau b-vert"><CircleCheck size={24} /><span>Déjà noté : <b>{fcfa(j.totalVentes)}</b>. Tapez un autre montant pour le corriger.</span></div>
        )}
        <button className="bandeau b-orange" onClick={() => app.aller('credits')}>
          <BookUser size={24} /><span>Un client a mangé sans payer ? Notez-le dans <b>Crédits clients</b>.</span>
          <ArrowRight size={22} style={{ marginLeft: 'auto' }} />
        </button>
      </div>
      <Pave valeur={montant} onChange={setMontant} onValider={valider} couleur="vert" texteValider="Valider et passer aux achats"
        rapides={[1000, 5000, 10000]} />
    </div>
  )
}

// ---------------------------------------------------------------- Étape 2

function EtapeAchats({ j, categories, onMaj }: { j: JourneeT; categories: Categorie[]; onMaj: (j: JourneeT) => void }) {
  const app = useApp()
  const [choix, setChoix] = useState<Categorie | null>(null)
  const [montant, setMontant] = useState('')
  const [note, setNote] = useState('')
  const parCat = new Map(j.depenses.map(d => [d.categorieId, d]))
  const total = j.depenses.reduce((s, d) => s + d.montant, 0)

  const ouvrir = (c: Categorie) => {
    const d = parCat.get(c.id)
    setChoix(c); setMontant(d ? String(d.montant) : ''); setNote(d?.note ?? '')
  }

  const enregistrer = async (m: number) => {
    if (!choix) return
    if (m > 0 && !await app.montantOk(m)) return
    try {
      onMaj(await api.put<JourneeT>(`/journee/depenses/${choix.id}`, { montant: m, note }))
      app.enregistre(m > 0 ? `C'est enregistré · ${choix.nom} ${fcfa(m)}` : `${choix.nom} enlevé`)
      setChoix(null)
    } catch (e) { app.erreur(e) }
  }

  const reprendre = async () => {
    try { onMaj(await api.post<JourneeT>('/journee/depenses/reprendre')); app.enregistre('Les achats ont été repris. Corrigez ce qui a changé.') }
    catch (e) { app.erreur(e) }
  }

  const groupe = (g: 'ingredient' | 'frais', titre: string, icone: React.ReactNode) => (
    <>
      <h3 className="titre-groupe">{icone}{titre}</h3>
      <div className="grille-achats">
        {categories.filter(c => (c.groupe ?? 'ingredient') === g).map(c => {
          const d = parCat.get(c.id)
          return (
            <button key={c.id} className={`achat ${d ? 'note' : ''} ${choix?.id === c.id ? 'choisi' : ''}`} onClick={() => ouvrir(c)}>
              <div className={`pastille-icone ${d ? 'p-rouge' : ''}`}><Icone nom={c.icone} size={26} /></div>
              <span className="achat-nom">{c.nom}</span>
              <span className="achat-prix">{d ? fcfa(d.montant) : 'Ajouter'}</span>
            </button>
          )
        })}
      </div>
    </>
  )

  return (
    <div className="achats">
      <div className="achats-liste">
        {groupe('ingredient', 'Ingrédients', <ShoppingBasket size={24} />)}
        {groupe('frais', 'Frais de préparation', <Flame size={24} />)}
      </div>

      <aside className="achats-panneau">
        {choix ? (
          <div className="pave-panneau">
            <div className="panneau-titre">
              <div className="pastille-icone p-rouge"><Icone nom={choix.icone} size={26} /></div>
              <div className="ligne-texte"><span className="ligne-titre">{choix.nom}</span><span className="ligne-detail">Combien avez-vous payé ?</span></div>
            </div>
            <input className="champ" placeholder="Note (facultatif), ex. 2 kg" value={note} onChange={e => setNote(e.target.value)} />
            <Pave valeur={montant} onChange={setMontant} couleur="rouge" texteValider="Valider" onValider={() => enregistrer(Number(montant))} />
            <div className="boutons-modale">
              <button className="btn btn-contour" onClick={() => setChoix(null)}>Annuler</button>
              {parCat.has(choix.id) && <button className="btn btn-contour t-rouge" onClick={() => enregistrer(0)}><Trash2 size={20} />Enlever</button>}
            </div>
          </div>
        ) : (
          <div className="carte panier">
            <div className="carte-entete"><div className="pastille-icone p-rouge"><ShoppingBasket size={26} /></div><h3>Achats du jour</h3></div>
            {j.depenses.length === 0 ? (
              <div className="pile">
                <p className="petit">Touchez un achat à gauche, puis tapez son prix.</p>
                {j.dernierJourDepenses && (
                  <button className="btn btn-contour pleine" onClick={reprendre}><CopyPlus size={22} />Reprendre les achats du {dateCourte(j.dernierJourDepenses)}</button>
                )}
              </div>
            ) : (
              <div className="liste-cle panier-liste">
                {j.depenses.map(d => {
                  const c = categories.find(x => x.id === d.categorieId)
                  return (
                    <div key={d.categorieId} className="cliquable" onClick={() => c && ouvrir(c)}>
                      <Icone nom={c?.icone} size={22} className="t-rouge" />{c?.nom ?? 'Autre'}
                      <span className="valeur t-rouge">{fcfa(d.montant)}</span>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="panier-total"><span>Total des achats</span><Gros v={total} className="t-rouge" /></div>
            <button className="btn btn-sombre btn-l pleine" onClick={() => app.aller('journee', 3)}>Voir le résultat<ArrowRight size={24} /></button>
          </div>
        )}
      </aside>
    </div>
  )
}

// ---------------------------------------------------------------- Étape 3

function EtapeResultat({ j, categories }: { j: JourneeT; categories: Categorie[] }) {
  const app = useApp()
  const b = j.bilan
  const [detailAchats, setDetailAchats] = useState(false)
  const [enveloppes, setEnveloppes] = useState<Enveloppe[]>([])
  useEffect(() => { api.get<Enveloppe[]>('/enveloppes').then(setEnveloppes).catch(() => {}) }, [])

  if (j.totalVentes == null) {
    return (
      <div className="carte vide">
        <Banknote size={56} />
        <p className="question">Notez d'abord le total des ventes de la journée.</p>
        <button className="btn btn-vert btn-l" onClick={() => app.aller('journee', 1)}><Banknote size={24} />Noter mes ventes</button>
      </div>
    )
  }

  const gagne = b.gagne >= 0
  const ecart = b.ventes - b.seuil
  const nomCat = (id: number) => categories.find(c => c.id === id)

  return (
    <div className="pile">
      <div className={`verdict ${gagne ? 'verdict-vert' : 'verdict-rouge'}`}>
        <div className="action-icone">{gagne ? <TrendingUp size={48} /> : <TrendingDown size={48} />}</div>
        <div>
          <span className="verdict-sous">{gagne ? "Aujourd'hui, le resto a gagné" : "Aujourd'hui, le resto a perdu"}</span>
          <Gros v={Math.abs(b.gagne)} className="verdict-montant" />
          <span className="verdict-sous">après les achats et la part des charges (loyer, salaires, épargne).</span>
        </div>
      </div>

      <div className="deux-colonnes">
        <div className="carte">
          <div className="carte-entete"><h3>Le calcul</h3></div>
          <div className="calcul">
            <div className="calcul-ligne"><Banknote size={24} className="t-vert" /><span>Ventes encaissées</span><b className="t-vert">+ {fcfa(b.ventes)}</b></div>
            <button className="calcul-ligne cliquable" onClick={() => setDetailAchats(!detailAchats)}>
              <ShoppingBasket size={24} className="t-rouge" /><span>Achats du jour {detailAchats ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
              <b className="t-rouge">− {fcfa(b.depenses)}</b>
            </button>
            {detailAchats && j.depenses.map(d => (
              <div key={d.categorieId} className="calcul-detail"><span>{nomCat(d.categorieId)?.nom ?? 'Autre'}</span><span>{fcfa(d.montant)}</span></div>
            ))}
            <div className="calcul-ligne"><PiggyBank size={24} className="t-bleu" /><span>Mis de côté pour les charges</span><b className="t-bleu">− {fcfa(b.misDeCote)}</b></div>
            {b.detailMises.map(m => <div key={m.charge} className="calcul-detail"><span>{m.charge}</span><span>{fcfa(m.montant)}</span></div>)}
            <div className={`calcul-total ${gagne ? '' : 'perte'}`}><span>Argent gagné aujourd'hui</span><b>{fcfa(b.gagne)}</b></div>
          </div>
        </div>

        <div className="pile">
          <div className="carte">
            <div className="carte-entete"><div className="pastille-icone p-bleu"><Target size={26} /></div><h3>Le minimum à vendre</h3></div>
            <p>Pour couvrir les achats et les charges d'aujourd'hui, il fallait vendre au moins :</p>
            <Gros v={b.seuil} className="t-bleu" />
            <p className={`objectif ${ecart >= 0 ? 'b-vert' : 'b-rouge'}`}>
              {ecart >= 0 ? <><CircleCheck size={22} />Objectif atteint : {fcfa(ecart)} de plus.</> : <><TrendingDown size={22} />Il a manqué {fcfa(-ecart)} de ventes.</>}
            </p>
          </div>
          <div className="carte">
            <div className="carte-entete"><div className="pastille-icone"><Vault size={26} /></div><h3>Ce soir, à faire</h3></div>
            <div className="liste-cle">
              <div><PiggyBank size={22} className="t-bleu" />Mettre de côté (enveloppes)<span className="valeur t-bleu">{fcfa(b.misDeCote)}</span></div>
              <div><Vault size={22} />Argent qui doit être dans la boîte<span className="valeur">{fcfa(b.caisse.attendue)}</span></div>
              {b.retraits > 0 && <div><House size={22} className="t-doux" />Retiré pour la maison<span className="valeur">{fcfa(b.retraits)}</span></div>}
            </div>
          </div>
        </div>
      </div>

      <div className="rangee">
        <button className="btn btn-contour btn-l" onClick={() => app.aller('journee', 2)}>Corriger les achats</button>
        <button className="btn btn-contour btn-l" onClick={() => window.print()}><Printer size={24} />Imprimer le rapport du jour</button>
        <button className="btn btn-vert btn-l pousse" onClick={() => { app.rafraichir(); app.aller('accueil') }}><Check size={24} />Terminer</button>
      </div>

      {createPortal(<div className="zone-impression"><RapportJour b={b} nomResto={app.etat?.nomResto ?? ''} enveloppes={enveloppes} /></div>, document.body)}
    </div>
  )
}
