import { Banknote, PiggyBank, ShoppingCart, TrendingDown, TrendingUp, Vault, Wallet } from 'lucide-react'
import { fcfa, nombre, type BilanJour } from '../api'

/** Gros montant : le nombre en grand, « FCFA » plus petit. */
export function Gros({ v, className = '' }: { v: number; className?: string }) {
  return <span className={`chiffre-valeur ${className}`}>{v < 0 ? '- ' : ''}{nombre(Math.abs(v))}<small> FCFA</small></span>
}

/** Une carte chiffre : icône, titre, montant. */
export function Stat({ titre, valeur, couleur, icone }: { titre: string; valeur: number; couleur: 'vert' | 'rouge' | 'bleu' | 'sombre'; icone: React.ReactNode }) {
  return (
    <div className={`stat stat-${couleur} ${couleur === 'sombre' && valeur < 0 ? 'perte' : ''}`}>
      <div className="stat-tete">
        <div className={`pastille-icone p-${couleur}`}>{icone}</div>
        <span className="stat-titre">{titre}</span>
      </div>
      <Gros v={valeur} />
    </div>
  )
}

/** Les quatre chiffres, toujours dans le même ordre et les mêmes couleurs. */
export function QuatreChiffres({ ventes, depenses, misDeCote, gagne, titreBleu = 'Pour les charges', titreGagne = "Argent gagné aujourd'hui", compact }: {
  ventes: number; depenses: number; misDeCote: number; gagne: number; titreBleu?: string; titreGagne?: string; compact?: boolean
}) {
  const t = compact ? 22 : 26
  return (
    <div className={`stats ${compact ? 'compactes' : ''}`}>
      <Stat titre="Ventes" valeur={ventes} couleur="vert" icone={<Banknote size={t} />} />
      <Stat titre="Dépenses" valeur={depenses} couleur="rouge" icone={<ShoppingCart size={t} />} />
      <Stat titre={titreBleu} valeur={misDeCote} couleur="bleu" icone={<PiggyBank size={t} />} />
      <Stat titre={titreGagne} valeur={gagne} couleur="sombre" icone={<Wallet size={t} />} />
    </div>
  )
}

export function Phrase({ gagne, quand = "Aujourd'hui" }: { gagne: number; quand?: string }) {
  if (gagne === 0) return <p className="phrase">{quand}, le resto n'a ni gagné ni perdu d'argent.</p>
  return gagne > 0
    ? <p className="phrase"><TrendingUp className="t-vert" size={28} /><span>{quand}, le resto a gagné <span className="t-vert">{fcfa(gagne)}</span>.</span></p>
    : <p className="phrase"><TrendingDown className="t-rouge" size={28} /><span>{quand}, le resto a perdu <span className="t-rouge">{fcfa(-gagne)}</span>.</span></p>
}

export function Caisse({ b }: { b: BilanJour }) {
  const c = b.caisse
  return (
    <div className="carte">
      <div className="carte-entete">
        <div className="pastille-icone"><Vault size={26} /></div>
        <h3>{c.compte != null ? 'Argent dans la boîte' : 'Argent qui doit être dans la boîte'}</h3>
      </div>
      <Gros v={c.reelle} className="caisse-total" />
      {c.ecart != null && c.ecart !== 0 && (
        <div className="caisse-ligne"><span>{c.ecart < 0 ? 'Il manquait au comptage' : 'En plus au comptage'}</span><b className={c.ecart < 0 ? 't-rouge' : 't-vert'}>{fcfa(Math.abs(c.ecart))}</b></div>
      )}
      <div className="caisse-ligne"><span className="t-bleu">Pour les charges (à ne pas toucher)</span><b className="t-bleu">{fcfa(c.dansEnveloppes)}</b></div>
      <div className="caisse-ligne"><span>Argent libre</span><b>{fcfa(c.utilisable)}</b></div>
    </div>
  )
}
