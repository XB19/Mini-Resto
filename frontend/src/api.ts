// Accès au serveur local (Spring Boot) et petites fonctions d'affichage.

export type Vente = {
  id: number; date: string; heure: string; montant: number; platId: number | null; plat: string | null;
  icone: string | null; note: string | null; statut: 'PAYEE' | 'CREDIT'; dateEncaissement: string | null;
  clientId: number | null; client: string | null; totalJour: boolean;
}
export type Depense = {
  id: number; date: string; heure: string; montant: number; categorieId: number | null; categorie: string;
  icone: string; note: string | null;
}
export type Retrait = { id: number; date: string; heure: string; montant: number; note: string | null }
export type Paiement = { id: number; date: string; montant: number; mois: string; echeance: string; charge: string; icone: string }
export type Categorie = { id: number; nom: string; icone: string; couleur: string; actif: boolean; ordre: number; groupe: 'ingredient' | 'frais' }
export type ChargeFixe = {
  id: number; nom: string; montantMensuel: number; jourEcheance: number; icone: string; actif: boolean;
  dateDebut: string | null; premiereEcheance: string | null; frequence: 'mois' | 'jour'
}
export type Client = { id: number; nom: string; telephone: string | null }
export type Caisse = {
  /** Argent attendu d'après ce qui est noté ; réel = attendu + écart du comptage. */
  attendue: number; reelle: number; dansEnveloppes: number; utilisable: number; compte: number | null; ecart: number | null
}
export type ParCategorie = { categorie: string; icone: string; montant: number }
export type BilanJour = {
  date: string; ouvert: boolean; ventes: number; depenses: number; misDeCote: number; gagne: number; seuil: number;
  complement: number; partPrevue: number; manqueCharges: number; detailPrevu: { charge: string; montant: number }[];
  detailMises: { charge: string; montant: number }[]; ventesACredit: number; retraits: number; chargesPayees: number;
  depensesParCategorie: ParCategorie[]; caisse: Caisse
}
export type Jour = { bilan: BilanJour; ventes: Vente[]; depenses: Depense[]; retraits: Retrait[]; paiements: Paiement[] }
export type Enveloppe = {
  chargeId: number; nom: string; icone: string; objectif: number; reuni: number; manque: number; echeance: string;
  joursAvantEcheance: number; joursOuvertsRestants: number; partAujourdhui: number; enRetard: boolean; plein: boolean; alerte: boolean;
  frequence: 'mois' | 'jour'; montant: number; solde: number
}
export type Journee = {
  date: string; totalVentes: number | null; depenses: { categorieId: number; montant: number; note: string | null }[];
  bilan: BilanJour; dernierJourDepenses: string | null; creditsRembourses: number; habituels: number[]
}
export type BilanPeriode = {
  type: 'jour' | 'semaine' | 'mois'; debut: string; fin: string; ventes: number; depenses: number; misDeCote: number;
  depensesParCategorie: ParCategorie[]; retraits: number; complement: number; chargesFixes: number; benefice: number;
  charges?: {
    messages: string[];
    lignes: { charge: string; icone: string; echeance: string; prevu: number; paye: number | null; reuni: number }[]
  };
  comparaison: { ventesPrecedentes: number; beneficePrecedent: number; evolutionVentes: number | null; evolutionBenefice: number | null };
  serie: { date: string; ventes: number; depenses: number }[];
  meilleurJour?: { date: string; ventes: number }; jourFaible?: { date: string; ventes: number };
  joursAvecVentes: number; moyenneParJour: number;
  platsLesPlusVendus: { plat: string; icone: string; nombre: number; montant: number }[];
  creditsEnCours: number; enveloppes: Enveloppe[]; caisse: Caisse
}
export type Etat = {
  nomResto: string; plafond: number; aujourdhui: string;
  joursDepuisSauvegardeCle: number | null; rappelSauvegarde: boolean
  /** Nombre de jours passés que la gérante peut encore noter sans code PIN. */
  joursLibres: number; joursOublies: string[]
}

let pinSuperviseur: string | null = null
export const setPin = (p: string | null) => { pinSuperviseur = p }
export const getPin = () => pinSuperviseur

export class ErreurApi extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function appel<T>(methode: string, url: string, corps?: unknown, brut = false): Promise<T> {
  const entetes: Record<string, string> = {}
  if (corps !== undefined) entetes['Content-Type'] = brut ? 'text/plain;charset=UTF-8' : 'application/json'
  if (pinSuperviseur) entetes['X-PIN'] = pinSuperviseur
  let rep: Response
  try {
    rep = await fetch('/api' + url, {
      method: methode, headers: entetes,
      body: corps === undefined ? undefined : brut ? (corps as string) : JSON.stringify(corps),
    })
  } catch {
    throw new ErreurApi("Le logiciel ne répond pas. Fermez-le puis rouvrez-le.", 0)
  }
  const texte = await rep.text()
  const donnees = texte ? JSON.parse(texte) : null
  if (!rep.ok) throw new ErreurApi(donnees?.message ?? 'Un problème est survenu.', rep.status)
  return donnees as T
}

export const api = {
  get: <T,>(url: string) => appel<T>('GET', url),
  post: <T,>(url: string, corps?: unknown) => appel<T>('POST', url, corps ?? {}),
  postTexte: <T,>(url: string, texte: string) => appel<T>('POST', url, texte, true),
  put: <T,>(url: string, corps: unknown) => appel<T>('PUT', url, corps),
  del: (url: string) => appel<void>('DELETE', url),
}

// ---------- Affichage ----------

/** 14500 -> « 14 500 » (espaces insécables : un montant n'est jamais coupé en fin de ligne) */
export const nombre = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
export const fcfa = (n: number) => (n < 0 ? '- ' : '') + nombre(Math.abs(n)) + '\u00a0FCFA'

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

export const versDate = (iso: string) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j) }
export const versIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** AAAA-MM-JJ -> JJ/MM/AAAA */
export const dateCourte = (iso: string) => iso.split('-').reverse().join('/')
export const dateLongue = (iso: string) => {
  const d = versDate(iso)
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`
}
export const nomJour = (iso: string) => JOURS[versDate(iso).getDay()]
export const nomMois = (iso: string) => { const d = versDate(iso); return `${MOIS[d.getMonth()]} ${d.getFullYear()}` }
export const heureCourte = (h: string) => h?.slice(0, 5).replace(':', 'h')
export const ajouterJours = (iso: string, n: number) => { const d = versDate(iso); d.setDate(d.getDate() + n); return versIso(d) }
export const ajouterMois = (iso: string, n: number) => { const d = versDate(iso); d.setDate(1); d.setMonth(d.getMonth() + n); return versIso(d) }
