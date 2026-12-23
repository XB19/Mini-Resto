import { createContext, useContext } from 'react'
import type { Etat } from './api'

export type Ecran = 'accueil' | 'journee' | 'enveloppes' | 'bilans' | 'credits' | 'maison' | 'superviseur'
/** Étapes du bilan du soir : ventes, achats, boîte, résultat. */
export type Etape = 1 | 2 | 3 | 4

export type App = {
  etat: Etat | null
  /** Change d'écran ; pour « journee », on peut choisir l'étape et un jour passé. */
  aller: (e: Ecran, etape?: Etape, date?: string) => void
  /** Message vert « C'est enregistré ✔ » (avec bouton Annuler si fourni). */
  enregistre: (message?: string, annuler?: () => Promise<void>) => void
  erreur: (e: unknown) => void
  confirmer: (message: string, oui?: string) => Promise<boolean>
  /** Vérifie un montant : refuse 0, demande confirmation au-dessus du plafond. */
  montantOk: (montant: number) => Promise<boolean>
  version: number
  rafraichir: () => void
  rechargerEtat: () => void
}

export const ContexteApp = createContext<App>(null as unknown as App)
export const useApp = () => useContext(ContexteApp)
