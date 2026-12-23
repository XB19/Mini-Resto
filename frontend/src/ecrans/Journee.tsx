import { useEffect, useState } from 'react'
import {
  ArrowRight, Banknote, BookUser, Check, ChevronDown, ChevronUp, CircleCheck, CopyPlus, LayoutGrid, PiggyBank, Scale,
  ShoppingBasket, Target, Trash2, TrendingDown, TrendingUp, TriangleAlert, Vault, type LucideIcon,
} from 'lucide-react'
import { api, dateCourte, dateLongue, fcfa, nomJour, type BilanJour, type Categorie, type Journee as JourneeT } from '../api'
import { useApp, type Etape } from '../contexte'
import { ImageAchat } from '../icones'
import { Gros } from '../composants/Bilan'
import EntetePage from '../composants/EntetePage'
import Modale from '../composants/Modale'
import Pave from '../composants/Pave'
import Ecouter from '../composants/Voix'

const ETAPES: { n: Etape; titre: string; icone: LucideIcon }[] = [
  { n: 1, titre: 'Mes ventes', icone: Banknote },
  { n: 2, titre: 'Mes achats', icone: ShoppingBasket },
  { n: 3, titre: 'Ma boîte', icone: Vault },
  { n: 4, titre: 'Le résultat', icone: Target },
]

type PropsEtape = { j: JourneeT; url: (chemin: string) => string; passe: boolean; onMaj: (j: JourneeT) => void; aller: (n: Etape) => void }

/**
 * Comptes du soir : 1. ventes, 2. achats, 3. argent compté dans la boîte, 4. résultat calculé tout seul.
 * Pour un jour passé, on saute la boîte : l'argent d'hier ne peut plus être compté.
 */
export default function Journee({ date, etapeInitiale, onFin }: { date?: string; etapeInitiale: Etape; onFin: () => void }) {
  const app = useApp()
  const [j, setJ] = useState<JourneeT | null>(null)
  const [categories, setCategories] = useState<Categorie[]>([])
  const [etape, setEtape] = useState<Etape>(etapeInitiale)
  const passe = !!date && date !== app.etat?.aujourdhui
  const url = (chemin: string) => `/journee${chemin}${date ? `?date=${date}` : ''}`

  useEffect(() => {
    api.get<JourneeT>(url('')).then(setJ).catch(app.erreur)
    api.get<Categorie[]>('/categories').then(setCategories).catch(app.erreur)
  }, [app.version, date]) // eslint-disable-line react-hooks/exhaustive-deps

  const fait = (n: Etape) => n === 1 ? j?.totalVentes != null : n === 2 ? (j?.depenses.length ?? 0) > 0 : n === 3 ? j?.bilan.caisse.compte != null : false
  const etapes = ETAPES.filter(e => !(passe && e.n === 3))
  const props = j && { j, url, passe, onMaj: setJ, aller: setEtape }

  return (
    <div>
      <EntetePage onRetour={onFin} titre={passe ? `Comptes de ${dateLongue(date!)}` : 'Mes comptes du soir'} />

      <div className="stepper">
        {etapes.map(({ n, titre, icone: I }, i) => (
          <div key={n} className="stepper-bloc">
            {i > 0 && <div className={`stepper-trait ${etape >= n ? 'actif' : ''}`} />}
            <button className={`stepper-etape ${etape === n ? 'actif' : ''} ${fait(n) && etape !== n ? 'fait' : ''}`} onClick={() => setEtape(n)}>
              <span className="stepper-rond">{fait(n) && etape !== n ? <Check size={22} strokeWidth={3} /> : <I size={22} />}</span>
              <span><small>Étape {i + 1}</small>{titre}</span>
            </button>
          </div>
        ))}
      </div>

      {!props ? <p className="vide">Chargement…</p>
        : etape === 1 ? <EtapeVentes {...props} />
        : etape === 2 ? <EtapeAchats {...props} categories={categories} />
        : etape === 3 ? <EtapeBoite {...props} />
        : <EtapeResultat {...props} categories={categories} onFin={onFin} />}
    </div>
  )
}

// ---------------------------------------------------------------- Ventes

function EtapeVentes({ j, url, passe, onMaj, aller }: PropsEtape) {
  const app = useApp()
  const [montant, setMontant] = useState(j.totalVentes ? String(j.totalVentes) : '')
  const quand = passe ? nomJour(j.date) : "aujourd'hui"

  const enregistrer = async (m: number) => {
    try {
      onMaj(await api.put<JourneeT>(url('/ventes'), { montant: m }))
      app.enregistre(m > 0 ? `C'est enregistré · ventes ${fcfa(m)}` : "C'est noté · rien vendu")
      aller(2)
    } catch (e) { app.erreur(e) }
  }
  const valider = async () => { if (await app.montantOk(Number(montant))) enregistrer(Number(montant)) }

  return (
    <div className="saisie">
      <div className="saisie-gauche">
        <div className="carte carte-consigne">
          <div className="pastille-icone p-vert grande"><Banknote size={36} /></div>
          <div>
            <p className="question-saisie">Combien d'argent avez-vous reçu {quand} ?</p>
            <p className="petit">Comptez tout l'argent reçu des clients, puis tapez le total.</p>
          </div>
        </div>
        {j.creditsRembourses > 0 && (
          <div className="bandeau b-bleu"><BookUser size={24} /><span>Des clients ont remboursé <b>{fcfa(j.creditsRembourses)}</b>. Comptez-les aussi dans le total.</span></div>
        )}
        {j.totalVentes != null && (
          <div className="bandeau b-vert"><CircleCheck size={24} /><span>Déjà noté : <b>{fcfa(j.totalVentes)}</b>. Vous pouvez corriger.</span></div>
        )}
        {!passe && (
          <button className="bandeau b-orange" onClick={() => app.aller('credits')}>
            <BookUser size={24} /><span>Un client a mangé sans payer ?</span>
            <ArrowRight size={22} style={{ marginLeft: 'auto' }} />
          </button>
        )}
        {j.creditsRembourses === 0 && !montant && (
          <button className="btn btn-contour btn-l" onClick={() => enregistrer(0)}>Je n'ai rien vendu {passe ? 'ce jour-là' : "aujourd'hui"}</button>
        )}
      </div>
      <Pave valeur={montant} onChange={setMontant} onValider={valider} couleur="vert" texteValider="C'est bon, continuer"
        rapides={[1000, 5000, 10000]} />
    </div>
  )
}

// ---------------------------------------------------------------- Achats

const NB_HABITUELS = 8

function EtapeAchats({ j, url, passe, onMaj, aller, categories }: PropsEtape & { categories: Categorie[] }) {
  const app = useApp()
  const [choix, setChoix] = useState<Categorie | null>(null)
  const [montant, setMontant] = useState('')
  const [tous, setTous] = useState(false)
  const parCat = new Map(j.depenses.map(d => [d.categorieId, d]))
  const total = j.depenses.reduce((s, d) => s + d.montant, 0)

  // D'abord les achats les plus fréquents, complétés par la liste normale ; un achat déjà noté reste toujours visible.
  const rang = (c: Categorie) => { const i = j.habituels.indexOf(c.id); return i < 0 ? j.habituels.length + c.ordre : i }
  const tries = [...categories].sort((a, b) => rang(a) - rang(b))
  const affiches = tous ? tries : tries.filter((c, i) => i < NB_HABITUELS || parCat.has(c.id))

  const ouvrir = (c: Categorie) => { setChoix(c); setMontant(parCat.has(c.id) ? String(parCat.get(c.id)!.montant) : '') }

  const enregistrer = async (m: number) => {
    if (!choix) return
    if (m > 0 && !await app.montantOk(m)) return
    try {
      onMaj(await api.put<JourneeT>(url(`/depenses/${choix.id}`), { montant: m, note: parCat.get(choix.id)?.note }))
      app.enregistre(m > 0 ? `C'est enregistré · ${choix.nom} ${fcfa(m)}` : `${choix.nom} enlevé`)
      setChoix(null)
    } catch (e) { app.erreur(e) }
  }

  const reprendre = async () => {
    try { onMaj(await api.post<JourneeT>(url('/depenses/reprendre'))); app.enregistre('Touchez un achat pour changer son prix.') }
    catch (e) { app.erreur(e) }
  }

  return (
    <div className="achats">
      <div className="achats-liste">
        <p className="question-saisie">Qu'avez-vous acheté ? Touchez l'image.</p>
        <div className="grille-achats">
          {affiches.map(c => {
            const d = parCat.get(c.id)
            return (
              <button key={c.id} className={`achat ${d ? 'note' : ''}`} onClick={() => ouvrir(c)}>
                <ImageAchat nom={c.icone} />
                <span className="achat-nom">{c.nom}</span>
                {d && <span className="achat-prix">{fcfa(d.montant)}</span>}
              </button>
            )
          })}
          {!tous && affiches.length < categories.length && (
            <button className="achat achat-plus" onClick={() => setTous(true)}><LayoutGrid size={44} /><span className="achat-nom">Autres achats</span></button>
          )}
        </div>
      </div>

      <aside className="achats-panneau">
        <div className="carte panier">
          <div className="panier-total"><span>Total des achats</span><Gros v={total} className="t-rouge" /></div>
          {j.depenses.length === 0 && j.dernierJourDepenses && (
            <button className="btn btn-contour pleine" onClick={reprendre}><CopyPlus size={22} />Comme {nomJour(j.dernierJourDepenses)} {dateCourte(j.dernierJourDepenses).slice(0, 5)}</button>
          )}
          {j.depenses.length > 0 && (
            <div className="liste-cle panier-liste">
              {j.depenses.map(d => {
                const c = categories.find(x => x.id === d.categorieId)
                return (
                  <div key={d.categorieId} className="cliquable" onClick={() => c && ouvrir(c)}>
                    <ImageAchat nom={c?.icone} taille={28} />{c?.nom ?? 'Autre'}
                    <span className="valeur t-rouge">{fcfa(d.montant)}</span>
                  </div>
                )
              })}
            </div>
          )}
          <button className="btn btn-vert btn-xl" onClick={() => aller(passe ? 4 : 3)}>
            {j.depenses.length ? "C'est tout, continuer" : "Je n'ai rien acheté"}<ArrowRight size={26} />
          </button>
        </div>
      </aside>

      {choix && (
        <Modale titre={`${choix.nom} : combien ?`} entete={<ImageAchat nom={choix.icone} taille={48} />} onFermer={() => setChoix(null)}
          actions={parCat.has(choix.id) && <button className="btn btn-contour btn-s t-rouge" onClick={() => enregistrer(0)}><Trash2 size={20} />Enlever</button>}>
          <Pave valeur={montant} onChange={setMontant} couleur="rouge" texteValider="C'est bon" onValider={() => enregistrer(Number(montant))} />
        </Modale>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Boîte

function EtapeBoite({ j, url, onMaj, aller }: PropsEtape) {
  const app = useApp()
  const c = j.bilan.caisse
  const [montant, setMontant] = useState(c.compte ? String(c.compte) : '')

  const valider = async () => {
    const m = Number(montant)
    if (!await app.montantOk(m)) return
    try {
      onMaj(await api.put<JourneeT>(url('/comptage'), { montant: m }))
      app.enregistre(`C'est enregistré · ${fcfa(m)} dans la boîte`)
      aller(4)
    } catch (e) { app.erreur(e) }
  }

  return (
    <div className="saisie">
      <div className="saisie-gauche">
        <div className="carte carte-consigne">
          <div className="pastille-icone grande"><Vault size={36} /></div>
          <div>
            <p className="question-saisie">Combien d'argent y a-t-il dans la boîte ?</p>
            <p className="petit">Comptez tout : l'argent du jour, le reste d'hier et les enveloppes.</p>
          </div>
        </div>
        <div className="bandeau b-bleu"><Scale size={24} /><span>Le logiciel vous dira si le compte est juste.</span></div>
        <button className="btn btn-contour btn-l" onClick={() => aller(4)}>Je ne compte pas ce soir<ArrowRight size={22} /></button>
      </div>
      <Pave valeur={montant} onChange={setMontant} onValider={valider} couleur="sombre" texteValider="C'est bon, voir le résultat" rapides={[1000, 5000, 10000]} />
    </div>
  )
}

// ---------------------------------------------------------------- Résultat

/** La journée en une phrase et une couleur. */
function lireVerdict(b: BilanJour) {
  if (b.gagne < 0) return { couleur: 'rouge', icone: TrendingDown, phrase: 'le resto a perdu', montant: -b.gagne }
  if (b.manqueCharges > 0) return { couleur: 'orange', icone: TriangleAlert, phrase: 'il a manqué pour les charges', montant: b.manqueCharges }
  if (b.gagne === 0) return { couleur: 'orange', icone: TriangleAlert, phrase: "le resto n'a rien gagné", montant: 0 }
  return { couleur: 'vert', icone: TrendingUp, phrase: 'le resto a gagné', montant: b.gagne }
}

export function Verdict({ b, quand }: { b: BilanJour; quand: string }) {
  const v = lireVerdict(b)
  return (
    <div className={`verdict verdict-${v.couleur}`}>
      <div className="action-icone"><v.icone size={48} /></div>
      <div><span className="verdict-sous">{quand}, {v.phrase}</span><Gros v={v.montant} className="verdict-montant" /></div>
    </div>
  )
}

function EtapeResultat({ j, passe, aller, categories, onFin }: PropsEtape & { categories: Categorie[]; onFin: () => void }) {
  const app = useApp()
  const [detail, setDetail] = useState(false)
  const b = j.bilan, c = b.caisse
  const quand = passe ? `Le ${dateCourte(j.date).slice(0, 5)}` : "Aujourd'hui"

  if (j.totalVentes == null) {
    return (
      <div className="carte vide">
        <Banknote size={56} />
        <p className="question">Notez d'abord l'argent reçu.</p>
        <button className="btn btn-vert btn-l" onClick={() => aller(1)}><Banknote size={24} />Noter mes ventes</button>
      </div>
    )
  }

  const v = lireVerdict(b)
  const aDire = [
    `${quand}, ${v.phrase}${v.montant ? ` ${fcfa(v.montant)}` : ''}.`,
    !passe && b.misDeCote > 0 && `Mettez ${fcfa(b.misDeCote)} de côté.`,
    !passe && (c.ecart ? (c.ecart < 0 ? `Il manque ${fcfa(-c.ecart)} dans la boîte.` : `Il y a ${fcfa(c.ecart)} de plus dans la boîte.`) : `Il doit y avoir ${fcfa(c.reelle)} dans la boîte.`),
  ].filter(Boolean).join(' ')

  return (
    <div className="pile">
      <Verdict b={b} quand={quand} />

      {!passe && (
        <div className="carte a-faire">
          <div><PiggyBank size={32} className="t-bleu" /><span>Ce soir, mettez de côté</span><Gros v={b.misDeCote} className="t-bleu" /></div>
          <div><Vault size={32} /><span>{c.compte != null ? 'Dans la boîte, vous avez compté' : 'Dans la boîte, il doit y avoir en tout'}</span><Gros v={c.reelle} /></div>
          {c.ecart != null && (
            <p className={`objectif ${c.ecart === 0 ? 'b-vert' : c.ecart < 0 ? 'b-rouge' : 'b-orange'}`}>
              {c.ecart === 0 ? <><CircleCheck size={24} />Le compte est juste.</>
                : c.ecart < 0 ? <><TriangleAlert size={24} />Il manque {fcfa(-c.ecart)}. Avez-vous oublié de noter un achat ou l'argent de la maison ?</>
                : <><TriangleAlert size={24} />Il y a {fcfa(c.ecart)} de plus. Avez-vous oublié de noter une vente ?</>}
            </p>
          )}
        </div>
      )}

      <div className="rangee">
        <button className="btn btn-contour btn-l" onClick={() => setDetail(!detail)}>{detail ? <ChevronUp size={24} /> : <ChevronDown size={24} />}{detail ? 'Cacher le détail' : 'Voir le détail'}</button>
        <Ecouter texte={aDire} />
        <button className="btn btn-vert btn-l pousse" onClick={() => { app.rafraichir(); onFin() }}><Check size={26} />Terminer</button>
      </div>

      {detail && (
        <div className="carte">
          <div className="calcul">
            <div className="calcul-ligne"><Banknote size={24} className="t-vert" /><span>Argent reçu</span><b className="t-vert">+ {fcfa(b.ventes)}</b></div>
            <div className="calcul-ligne"><ShoppingBasket size={24} className="t-rouge" /><span>Achats</span><b className="t-rouge">− {fcfa(b.depenses)}</b></div>
            {j.depenses.map(d => (
              <div key={d.categorieId} className="calcul-detail"><span>{categories.find(x => x.id === d.categorieId)?.nom ?? 'Autre'}</span><span>{fcfa(d.montant)}</span></div>
            ))}
            <div className="calcul-ligne"><PiggyBank size={24} className="t-bleu" /><span>Mis de côté</span><b className="t-bleu">− {fcfa(b.misDeCote)}</b></div>
            {b.detailMises.map(m => <div key={m.charge} className="calcul-detail"><span>{m.charge}</span><span>{fcfa(m.montant)}</span></div>)}
            {b.complement !== 0 && (
              <div className="calcul-ligne"><PiggyBank size={24} className="t-bleu" /><span>{b.complement > 0 ? "Ajouté pour finir de payer une charge" : 'Reste après avoir payé une charge'}</span>
                <b className="t-bleu">{b.complement > 0 ? '−' : '+'} {fcfa(Math.abs(b.complement))}</b></div>
            )}
            <div className={`calcul-total ${b.gagne >= 0 ? '' : 'perte'}`}><span>Argent gagné</span><b>{fcfa(b.gagne)}</b></div>
          </div>
          <p className="petit" style={{ marginTop: 12 }}>Pour couvrir les achats et les charges, il fallait vendre au moins <b>{fcfa(b.seuil)}</b>.</p>
        </div>
      )}
    </div>
  )
}
