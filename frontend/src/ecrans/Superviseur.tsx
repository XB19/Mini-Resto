import { useEffect, useState } from 'react'
import {
  ArchiveRestore, ArrowLeft, CalendarDays, ChartColumn, ClipboardPen, Check, Delete, FolderOpen, History, KeyRound, Lock, LockOpen, MonitorDown,
  Pencil, PiggyBank, Plus, Save, Settings, ShoppingCart, Usb, type LucideIcon,
} from 'lucide-react'
import { api, dateCourte, fcfa, setPin, type BilanJour, type Categorie, type ChargeFixe, type Jour } from '../api'
import { useApp } from '../contexte'
import { Icone, ICONES, ICONES_CHARGES, ICONES_DEPENSES } from '../icones'
import EntetePage from '../composants/EntetePage'
import Bilans from './Bilans'
import Journee from './Journee'
import Lignes from '../composants/Lignes'
import Modale from '../composants/Modale'
import SauvegardeCle from '../composants/SauvegardeCle'

type Onglet = 'reglages' | 'rapports' | 'categories' | 'charges' | 'sauvegarde' | 'jours' | 'pin' | 'journal'
const ONGLETS: [Onglet, string, LucideIcon][] = [
  ['reglages', 'Réglages', Settings], ['categories', 'Achats (catégories)', ShoppingCart],
  ['charges', 'Charges fixes', PiggyBank], ['sauvegarde', 'Sauvegarde', Save], ['jours', 'Jours passés', CalendarDays], ['rapports', 'Rapports', ChartColumn],
  ['pin', 'Code PIN', KeyRound], ['journal', 'Historique', History],
]

export default function Superviseur() {
  const app = useApp()
  const [ouvert, setOuvert] = useState(false)
  const [onglet, setOnglet] = useState<Onglet>('reglages')
  useEffect(() => () => setPin(null), [])

  if (!ouvert) return <EcranPin onOk={() => setOuvert(true)} />

  return (
    <div>
      <EntetePage icone={<div className="pastille-icone grande"><LockOpen size={36} /></div>} titre="Espace superviseur"
        sousTitre="Réglages réservés au financeur du projet"
        actions={<button className="btn btn-sombre" onClick={() => { setPin(null); setOuvert(false) }}><Lock size={22} />Fermer l'espace</button>} />
      <div className="segments" style={{ marginBottom: 18 }}>
        {ONGLETS.map(([o, t, I]) => <button key={o} className={`segment ${onglet === o ? 'actif' : ''}`} onClick={() => setOnglet(o)}><I size={20} />{t}</button>)}
      </div>
      {app.etat?.rappelSauvegarde && onglet !== 'sauvegarde' && (
        <div className="bandeau b-orange" style={{ marginBottom: 18 }}>
          <Usb size={26} />
          <span>{app.etat.joursDepuisSauvegardeCle == null
            ? "Aucune sauvegarde sur clé USB n'a encore été faite."
            : `Dernière sauvegarde sur clé USB il y a ${app.etat.joursDepuisSauvegardeCle} jours.`}</span>
          <button className="btn btn-orange btn-s" onClick={() => setOnglet('sauvegarde')}><Usb size={20} />Faire la sauvegarde</button>
        </div>
      )}
      {onglet === 'rapports' && <Bilans exports />}
      {onglet !== 'rapports' && <div className="carte">
        {onglet === 'reglages' && <Reglages />}
        {onglet === 'categories' && <Categories />}
        {onglet === 'charges' && <Charges />}
        {onglet === 'sauvegarde' && <Sauvegarde />}
        {onglet === 'jours' && <JoursPasses />}
        {onglet === 'pin' && <ChangerPin />}
        {onglet === 'journal' && <Historique />}
      </div>}
    </div>
  )
}

function EcranPin({ onOk }: { onOk: () => void }) {
  const app = useApp()
  const [pin, setP] = useState('')
  const [faux, setFaux] = useState(false)
  const taper = async (t: string) => {
    if (t === '⌫') return setP(pin.slice(0, -1))
    if (t === 'C') return setP('')
    const p = (pin + t).slice(0, 4)
    setP(p); setFaux(false)
    if (p.length === 4) {
      try { await api.post('/sup/verifier', { pin: p }); setPin(p); onOk() }
      catch { setFaux(true); setP('') }
    }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) taper(e.key); else if (e.key === 'Backspace') taper('⌫') }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <div className="carte pin-boite">
      <div className="pastille-icone grande"><Lock size={36} /></div>
      <h1>Espace superviseur</h1>
      <p className="petit">Tapez le code PIN à 4 chiffres</p>
      <div className="pin-points">{[0, 1, 2, 3].map(i => <span key={i} className={i < pin.length ? 'plein' : ''} />)}</div>
      {faux && <div className="bandeau b-rouge">Code incorrect. Réessayez.</div>}
      <div className="pave-touches">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(t => (
          <button key={t} className="touche" onClick={() => taper(t)} aria-label={t === '⌫' ? 'Effacer' : t}>{t === '⌫' ? <Delete size={30} /> : t}</button>
        ))}
      </div>
      <button className="btn btn-contour" onClick={() => app.aller('accueil')}><ArrowLeft size={22} />Retour à l'accueil</button>
    </div>
  )
}

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

function Reglages() {
  const app = useApp()
  const [p, setP] = useState<Record<string, string> | null>(null)
  useEffect(() => { api.get<Record<string, string>>('/sup/parametres').then(setP).catch(app.erreur) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <p className="vide">Chargement…</p>
  const jours = p.jours_ouverture.split(',').filter(Boolean)
  const basculer = (j: string) => setP({ ...p, jours_ouverture: (jours.includes(j) ? jours.filter(x => x !== j) : [...jours, j]).sort().join(',') })
  const enregistrer = async () => {
    try { await api.put('/sup/parametres', p); app.rechargerEtat(); app.enregistre('Les réglages sont enregistrés') } catch (e) { app.erreur(e) }
  }
  return (
    <div className="formulaire">
      <label>Nom du resto<input className="champ court" value={p.nom_resto} onChange={e => setP({ ...p, nom_resto: e.target.value })} /></label>
      <div className="groupe">
        Jours d'ouverture (pour calculer les enveloppes)
        <div className="rangee">
          {JOURS.map((n, i) => (
            <button key={n} className={`btn btn-contour ${jours.includes(String(i + 1)) ? 'choisi' : ''}`} onClick={() => basculer(String(i + 1))}>{n}</button>
          ))}
        </div>
      </div>
      <div className="deux-colonnes">
        <label>Fond de caisse de départ (FCFA)<input className="champ" inputMode="numeric" value={p.fond_depart} onChange={e => setP({ ...p, fond_depart: e.target.value.replace(/\D/g, '') })} /></label>
        <label>Demander confirmation au-dessus de (FCFA)<input className="champ" inputMode="numeric" value={p.plafond} onChange={e => setP({ ...p, plafond: e.target.value.replace(/\D/g, '') })} /></label>
      </div>
      <div><button className="btn btn-vert btn-l" onClick={enregistrer}><Check size={24} />Enregistrer les réglages</button></div>
    </div>
  )
}

function ChoixIcone({ valeur, choix, onChange }: { valeur: string; choix: string[]; onChange: (i: string) => void }) {
  return (
    <div className="groupe">
      Icône
      <div className="icones">
        {choix.map(i => (
          <button key={i} type="button" title={ICONES[i]?.nom} className={`icone-choix ${valeur === i ? 'actif' : ''}`} onClick={() => onChange(i)}>
            <Icone nom={i} size={28} />
          </button>
        ))}
      </div>
    </div>
  )
}

function NomIcone({ icone, nom, couleur, defaut }: { icone: string; nom: string; couleur: string; defaut?: string }) {
  return <div className="nom-icone"><div className={`pastille-icone p-${couleur}`}><Icone nom={icone} defaut={defaut} size={22} /></div>{nom}</div>
}
const Visible = ({ oui }: { oui: boolean }) => <span className={`badge ${oui ? 'badge-oui' : 'badge-non'}`}>{oui ? 'Oui' : 'Non'}</span>

function Categories() {
  const app = useApp()
  const [liste, setListe] = useState<Categorie[]>([])
  const [edit, setEdit] = useState<Partial<Categorie> | null>(null)
  const charger = () => api.get<Categorie[]>('/sup/categories').then(setListe).catch(app.erreur)
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const enregistrer = async () => {
    try { await api.post('/sup/categories', edit); setEdit(null); charger(); app.enregistre() } catch (e) { app.erreur(e) }
  }
  return (
    <>
      <div className="carte-entete">
        <h2>Liste des achats</h2>
        <div className="actions"><button className="btn btn-vert" onClick={() => setEdit({ nom: '', icone: 'carton', couleur: '#dc2626', actif: true, ordre: liste.length, groupe: 'ingredient' })}><Plus size={22} />Ajouter un achat</button></div>
      </div>
      <table className="tableau">
        <thead><tr><th>Achat</th><th>Groupe</th><th>Visible</th><th></th></tr></thead>
        <tbody>
          {liste.map(c => (
            <tr key={c.id} className={c.actif ? '' : 'inactif'}>
              <td><NomIcone icone={c.icone} nom={c.nom} couleur="rouge" /></td><td>{c.groupe === 'frais' ? 'Frais de préparation' : 'Ingrédient'}</td><td><Visible oui={c.actif} /></td>
              <td style={{ textAlign: 'right' }}><button className="btn btn-contour btn-s" onClick={() => setEdit(c)}><Pencil size={18} />Modifier</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && (
        <Modale titre={edit.id ? "Modifier l'achat" : 'Nouvel achat'} icone={ShoppingCart} couleur="rouge" onFermer={() => setEdit(null)} large>
          <div className="formulaire">
            <label>Nom<input className="champ" value={edit.nom} onChange={e => setEdit({ ...edit, nom: e.target.value })} /></label>
            <div className="groupe">
              Groupe
              <div className="rangee">
                <button className={`btn btn-contour ${edit.groupe !== 'frais' ? 'choisi' : ''}`} onClick={() => setEdit({ ...edit, groupe: 'ingredient' })}><ShoppingCart size={22} />Ingrédient</button>
                <button className={`btn btn-contour ${edit.groupe === 'frais' ? 'choisi' : ''}`} onClick={() => setEdit({ ...edit, groupe: 'frais' })}><Settings size={22} />Frais de préparation</button>
              </div>
            </div>
            <ChoixIcone valeur={edit.icone ?? ''} choix={ICONES_DEPENSES} onChange={i => setEdit({ ...edit, icone: i })} />
            <label className="case"><input type="checkbox" checked={edit.actif} onChange={e => setEdit({ ...edit, actif: e.target.checked })} />Visible dans « Mes achats »</label>
            <button className="btn btn-vert btn-l" onClick={enregistrer}><Check size={24} />Enregistrer</button>
          </div>
        </Modale>
      )}
    </>
  )
}

/** Ce que le resto doit mettre de côté chaque jour pour couvrir toutes les charges. */
function Repartition({ version }: { version: number }) {
  const [b, setB] = useState<BilanJour | null>(null)
  useEffect(() => { api.get<BilanJour>('/bilan/jour').then(setB).catch(() => {}) }, [version])
  if (!b || b.detailPrevu.length === 0) return null
  return (
    <div className="repartition">
      <div className="carte-entete"><div className="pastille-icone p-bleu"><PiggyBank size={26} /></div><h3>Répartition d'aujourd'hui</h3></div>
      <div className="liste-cle">
        {b.detailPrevu.map(m => <div key={m.charge}>{m.charge}<span className="valeur t-bleu">{fcfa(m.montant)}</span></div>)}
        <div><b>Total à couvrir par les ventes chaque jour</b><span className="valeur t-bleu" style={{ fontSize: 22 }}>{fcfa(b.partPrevue)}</span></div>
      </div>
      <p className="petit">Le montant de chaque jour s'ajuste tout seul si le resto rate des jours. Il s'ajoute au prix des achats du jour.</p>
    </div>
  )
}

function Charges() {
  const app = useApp()
  const [liste, setListe] = useState<ChargeFixe[]>([])
  const [edit, setEdit] = useState<Partial<ChargeFixe> | null>(null)
  const charger = () => api.get<ChargeFixe[]>('/sup/charges').then(setListe).catch(app.erreur)
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const enregistrer = async () => {
    try { await api.post('/sup/charges', edit); setEdit(null); charger(); app.enregistre() } catch (e) { app.erreur(e) }
  }
  return (
    <>
      <div className="carte-entete">
        <h2>Charges fixes</h2>
        <div className="actions"><button className="btn btn-vert" onClick={() => setEdit({ nom: '', montantMensuel: 0, jourEcheance: 5, icone: 'maison', actif: true, frequence: 'mois' })}><Plus size={22} />Ajouter une charge fixe</button></div>
      </div>
      <p className="petit">Charges par mois : chaque jour d'ouverture, le logiciel demande de mettre de côté (montant − déjà mis de côté) ÷ jours d'ouverture restants avant la date à payer, arrondi à la centaine supérieure, sans dépasser l'argent de la boîte. Charges par jour (épargne) : le montant est mis de côté chaque jour d'ouverture.</p>
      <Repartition version={liste.length + liste.reduce((s, c) => s + c.montantMensuel, 0)} />
      <table className="tableau">
        <thead><tr><th>Charge</th><th>Montant</th><th>À payer</th><th>1re fois</th><th>Active</th><th></th></tr></thead>
        <tbody>
          {liste.map(c => (
            <tr key={c.id} className={c.actif ? '' : 'inactif'}>
              <td><NomIcone icone={c.icone} nom={c.nom} couleur="bleu" defaut="epingle" /></td>
              <td className="montant">{fcfa(c.montantMensuel)} / {c.frequence === 'jour' ? 'jour' : 'mois'}</td>
              <td>{c.frequence === 'jour' ? 'chaque jour' : c.jourEcheance >= 28 ? 'fin du mois' : `le ${c.jourEcheance}`}</td>
              <td>{c.frequence !== 'jour' && c.premiereEcheance ? dateCourte(c.premiereEcheance) : '—'}</td><td><Visible oui={c.actif} /></td>
              <td style={{ textAlign: 'right' }}><button className="btn btn-contour btn-s" onClick={() => setEdit(c)}><Pencil size={18} />Modifier</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && (
        <Modale titre={edit.id ? 'Modifier la charge fixe' : 'Nouvelle charge fixe'} icone={PiggyBank} couleur="bleu" onFermer={() => setEdit(null)} large>
          <div className="formulaire">
            <div className="groupe">
              Fréquence
              <div className="rangee">
                <button className={`btn btn-contour ${edit.frequence !== 'jour' ? 'choisi' : ''}`} onClick={() => setEdit({ ...edit, frequence: 'mois' })}><CalendarDays size={22} />Chaque mois (loyer, salaire…)</button>
                <button className={`btn btn-contour ${edit.frequence === 'jour' ? 'choisi' : ''}`} onClick={() => setEdit({ ...edit, frequence: 'jour' })}><PiggyBank size={22} />Chaque jour (épargne)</button>
              </div>
            </div>
            <div className="deux-colonnes">
              <label>Nom (ex. Loyer)<input className="champ" value={edit.nom} onChange={e => setEdit({ ...edit, nom: e.target.value })} /></label>
              <label>Montant par {edit.frequence === 'jour' ? "jour d'ouverture" : 'mois'} (FCFA)<input className="champ" inputMode="numeric" value={edit.montantMensuel || ''} onChange={e => setEdit({ ...edit, montantMensuel: Number(e.target.value.replace(/\D/g, '')) })} /></label>
              {edit.frequence !== 'jour' && <>
                <label>Jour de paiement (1 à 31, 31 = fin du mois)<input className="champ" inputMode="numeric" value={edit.jourEcheance || ''} onChange={e => setEdit({ ...edit, jourEcheance: Number(e.target.value.replace(/\D/g, '').slice(0, 2)) })} /></label>
                <label>Première date à payer (vide = automatique)
                  <input className="champ" type="date" value={edit.premiereEcheance ?? ''} onChange={e => setEdit({ ...edit, premiereEcheance: e.target.value || null })} />
                </label>
              </>}
            </div>
            <ChoixIcone valeur={edit.icone ?? ''} choix={ICONES_CHARGES} onChange={i => setEdit({ ...edit, icone: i })} />
            <label className="case"><input type="checkbox" checked={edit.actif} onChange={e => setEdit({ ...edit, actif: e.target.checked })} />Active</label>
            <button className="btn btn-vert btn-l" onClick={enregistrer}><Check size={24} />Enregistrer</button>
          </div>
        </Modale>
      )}
    </>
  )
}

type Resume = { date: string; resto: string; total: number; lignes: Record<string, number>; sauvegardeAvant?: string }

function Sauvegarde() {
  const app = useApp()
  const [cle, setCle] = useState(false)
  const [locales, setLocales] = useState<{ dossier: string; fichiers: { nom: string; taille: number }[] } | null>(null)
  const [apercu, setApercu] = useState<{ resume: Resume; source: { fichier?: string; contenu?: string } } | null>(null)
  const charger = () => api.get<typeof locales>('/sup/sauvegardes').then(setLocales).catch(app.erreur)
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const maintenant = async () => {
    try { await api.post('/sup/sauvegarde-maintenant'); charger(); app.enregistre('Sauvegarde faite sur le PC') } catch (e) { app.erreur(e) }
  }
  const depuisFichier = async (f: File | undefined) => {
    if (!f) return
    const contenu = await f.text()
    try { setApercu({ resume: await api.postTexte<Resume>('/sup/restaurer/apercu', contenu), source: { contenu } }) } catch (e) { app.erreur(e) }
  }
  const depuisLocale = async (nom: string) => {
    try { setApercu({ resume: await api.get<Resume>(`/sup/sauvegardes/${encodeURIComponent(nom)}/apercu`), source: { fichier: nom } }) } catch (e) { app.erreur(e) }
  }
  const restaurer = async () => {
    if (!apercu) return
    if (!await app.confirmer("Toutes les données actuelles seront remplacées par cette sauvegarde (elles sont d'abord sauvegardées). Continuer ?", 'Oui, restaurer')) return
    try {
      const r = apercu.source.fichier
        ? await api.post<Resume>(`/sup/sauvegardes/${encodeURIComponent(apercu.source.fichier)}/restaurer`)
        : await api.postTexte<Resume>('/sup/restaurer', apercu.source.contenu!)
      setApercu(null); charger(); app.rechargerEtat()
      app.enregistre(`Restauration terminée (${r.total} lignes)`)
    } catch (e) { app.erreur(e) }
  }

  return (
    <div className="formulaire">
      <h2>Sauvegarde</h2>
      <div className="rangee">
        <button className="btn btn-bleu btn-l" onClick={() => setCle(true)}><Usb size={24} />Sauvegarder sur ma clé</button>
        <button className="btn btn-contour btn-l" onClick={maintenant}><MonitorDown size={24} />Sauvegarder sur le PC maintenant</button>
      </div>
      <p className="petit">Une sauvegarde automatique est faite à chaque démarrage et chaque soir à 22 h. Les 30 dernières sont gardées dans : <b>{locales?.dossier}</b></p>

      <h2 style={{ marginTop: 10 }}>Restaurer une sauvegarde</h2>
      <label className="btn btn-contour fichier">
        <FolderOpen size={22} />Choisir un fichier (clé USB…)
        <input type="file" accept=".json,application/json" onChange={e => depuisFichier(e.target.files?.[0])} />
      </label>
      <table className="tableau">
        <thead><tr><th>Sauvegardes sur ce PC</th><th>Taille</th><th></th></tr></thead>
        <tbody>
          {locales?.fichiers.map(f => (
            <tr key={f.nom}><td>{f.nom}</td><td>{Math.ceil(f.taille / 1024)} Ko</td>
              <td style={{ textAlign: 'right' }}><button className="btn btn-contour btn-s" onClick={() => depuisLocale(f.nom)}><ArchiveRestore size={18} />Voir / restaurer</button></td></tr>
          ))}
        </tbody>
      </table>
      {cle && <SauvegardeCle onFermer={() => setCle(false)} />}
      {apercu && (
        <Modale titre="Restaurer cette sauvegarde ?" icone={ArchiveRestore} couleur="rouge" onFermer={() => setApercu(null)}>
          <div className="liste-cle">
            <div>Resto<span className="valeur">{apercu.resume.resto}</span></div>
            <div>Date de la sauvegarde<span className="valeur">{dateCourte(apercu.resume.date.slice(0, 10))} à {apercu.resume.date.slice(11, 16)}</span></div>
            <div>Nombre de lignes<span className="valeur">{apercu.resume.total}</span></div>
            <div>Ventes · dépenses<span className="valeur">{apercu.resume.lignes.vente} · {apercu.resume.lignes.depense}</span></div>
          </div>
          <p className="petit">La base actuelle sera d'abord sauvegardée sur le PC avant d'être remplacée.</p>
          <button className="btn btn-rouge btn-l pleine" onClick={restaurer}><ArchiveRestore size={24} />Restaurer</button>
        </Modale>
      )}
    </div>
  )
}

function JoursPasses() {
  const app = useApp()
  const [date, setDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [jour, setJour] = useState<Jour | null>(null)
  const [noter, setNoter] = useState(false)
  useEffect(() => { api.get<Jour>('/jour?date=' + date).then(setJour).catch(app.erreur) }, [date, app.version]) // eslint-disable-line react-hooks/exhaustive-deps
  if (noter) return <Journee date={date} etapeInitiale={1} onFin={() => { setNoter(false); app.rafraichir() }} />
  return (
    <div className="formulaire">
      <h2>Noter ou corriger un jour passé</h2>
      <p className="petit">La gérante peut noter et corriger aujourd'hui et les {app.etat?.joursLibres ?? 2} jours d'avant. Ici, le superviseur peut le faire pour n'importe quel jour (tout est noté dans l'historique).</p>
      <label className="court">Jour à corriger<input className="champ" type="date" value={date} max={app.etat?.aujourdhui} onChange={e => setDate(e.target.value)} /></label>
      <div><button className="btn btn-vert btn-l" onClick={() => setNoter(true)}><ClipboardPen size={24} />Noter cette journée (ventes et achats)</button></div>
      {jour && <Lignes jour={jour} date={date} modifiable />}
    </div>
  )
}

function ChangerPin() {
  const app = useApp()
  const [nouveau, setNouveau] = useState('')
  const [encore, setEncore] = useState('')
  const valider = async () => {
    if (!/^\d{4}$/.test(nouveau)) return app.erreur(new Error('Le code doit avoir 4 chiffres.'))
    if (nouveau !== encore) return app.erreur(new Error('Les deux codes ne sont pas identiques.'))
    try { await api.put('/sup/pin', { nouveau }); setPin(nouveau); setNouveau(''); setEncore(''); app.enregistre('Le code PIN a été changé') } catch (e) { app.erreur(e) }
  }
  return (
    <div className="formulaire court">
      <h2>Changer le code PIN</h2>
      <label>Nouveau code (4 chiffres)<input className="champ" type="password" inputMode="numeric" maxLength={4} value={nouveau} onChange={e => setNouveau(e.target.value.replace(/\D/g, ''))} /></label>
      <label>Retapez le nouveau code<input className="champ" type="password" inputMode="numeric" maxLength={4} value={encore} onChange={e => setEncore(e.target.value.replace(/\D/g, ''))} /></label>
      <div><button className="btn btn-vert btn-l" onClick={valider}><KeyRound size={24} />Changer le code</button></div>
    </div>
  )
}

type LigneJournal = { id: number; dateHeure: string; action: string; table: string; ligneId: number | null; ancienneValeur: string | null; auteur: string }
const TABLES: Record<string, string> = {
  vente: 'Vente', depense: 'Dépense', retrait_maison: 'Retrait maison', paiement_charge: 'Paiement de charge',
  comptage: 'Argent compté', plat: 'Plat', categorie: 'Catégorie', charge_fixe: 'Charge fixe', parametre: 'Réglages',
}

function Historique() {
  const app = useApp()
  const [liste, setListe] = useState<LigneJournal[]>([])
  useEffect(() => { api.get<LigneJournal[]>('/sup/journal').then(setListe).catch(app.erreur) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const resume = (v: string | null) => {
    if (!v) return ''
    try {
      const o = JSON.parse(v)
      return [o.plat ?? o.categorie ?? o.charge ?? o.nom, o.montant != null ? fcfa(o.montant) : o.montantMensuel != null ? fcfa(o.montantMensuel) : null, o.note, o.date ? dateCourte(o.date) : null]
        .filter(Boolean).join(' · ')
    } catch { return v }
  }
  return (
    <>
      <h2>Historique des corrections et suppressions</h2>
      <table className="tableau">
        <thead><tr><th>Quand</th><th>Qui</th><th>Action</th><th>Quoi</th><th>Ancienne valeur</th></tr></thead>
        <tbody>
          {liste.length === 0 && <tr><td colSpan={5} className="vide">Aucune correction ni suppression.</td></tr>}
          {liste.map(j => (
            <tr key={j.id}>
              <td>{dateCourte(j.dateHeure.slice(0, 10))} {j.dateHeure.slice(11, 16)}</td><td>{j.auteur}</td>
              <td><span className={`badge ${j.action === 'suppression' ? 'badge-non' : 'badge-oui'}`}>{j.action}</span></td>
              <td>{TABLES[j.table] ?? j.table}{j.ligneId ? ` n°${j.ligneId}` : ''}</td><td>{resume(j.ancienneValeur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
