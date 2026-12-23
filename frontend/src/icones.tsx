import {
  Banana, Bean, Cherry, Citrus, LeafyGreen, PiggyBank, Shrimp, User, Beef, Beer, Bike, Building2, Bus, Carrot, Coffee, CookingPot, CupSoda, Drumstick, Droplet, Droplets, Egg,
  Fish, Flame, Fuel, GlassWater, Hamburger, House, Leaf, Lightbulb, Milk, Package, Pin, Plug, Receipt, Salad, Sandwich,
  ShoppingBag, ShoppingBasket, Smartphone, Soup, SprayCan, Store, TreePine, Truck, UtensilsCrossed, Wheat, Wrench, Zap,
  type LucideIcon, type LucideProps,
} from 'lucide-react'

/** Icônes enregistrées dans la base (plats, catégories, charges) : un nom simple -> une vraie icône. */
export const ICONES: Record<string, { icone: LucideIcon; nom: string }> = {
  // Plats
  marmite: { icone: CookingPot, nom: 'Marmite' }, soupe: { icone: Soup, nom: 'Sauce / soupe' }, riz: { icone: Wheat, nom: 'Riz / céréale' },
  bol: { icone: Salad, nom: 'Bol' }, poulet: { icone: Drumstick, nom: 'Poulet' }, poisson: { icone: Fish, nom: 'Poisson' },
  viande: { icone: Beef, nom: 'Viande' }, saucisse: { icone: Beef, nom: 'Saucisse' }, oeuf: { icone: Egg, nom: 'Œuf' }, haricot: { icone: Bean, nom: 'Haricot' },
  banane: { icone: Banana, nom: 'Banane / alloco' }, sandwich: { icone: Sandwich, nom: 'Sandwich' }, burger: { icone: Hamburger, nom: 'Burger' },
  boisson: { icone: CupSoda, nom: 'Boisson' }, verre: { icone: GlassWater, nom: 'Eau' }, cafe: { icone: Coffee, nom: 'Café / thé' },
  biere: { icone: Beer, nom: 'Bière' }, lait: { icone: Milk, nom: 'Lait / yaourt' }, couverts: { icone: UtensilsCrossed, nom: 'Plat' },
  // Dépenses
  panier: { icone: ShoppingBasket, nom: 'Marché' }, goutte: { icone: Droplet, nom: 'Huile' }, flamme: { icone: Flame, nom: 'Gaz' },
  bois: { icone: TreePine, nom: 'Charbon / bois' }, sac: { icone: ShoppingBag, nom: 'Sachets' }, moto: { icone: Bike, nom: 'Moto / zem' },
  camion: { icone: Truck, nom: 'Livraison' }, bus: { icone: Bus, nom: 'Transport' }, eau: { icone: Droplets, nom: 'Eau' },
  legume: { icone: Carrot, nom: 'Légumes / tomates' }, oignon: { icone: Citrus, nom: 'Oignons' },
  piment: { icone: Cherry, nom: 'Piment' }, salade: { icone: LeafyGreen, nom: 'Salade / herbes' }, crevette: { icone: Shrimp, nom: 'Crevettes' }, condiment: { icone: Leaf, nom: 'Condiments' }, nettoyage: { icone: SprayCan, nom: 'Nettoyage' },
  outil: { icone: Wrench, nom: 'Réparation' }, carburant: { icone: Fuel, nom: 'Carburant' }, carton: { icone: Package, nom: 'Autre' },
  // Charges fixes
  maison: { icone: House, nom: 'Loyer' }, ampoule: { icone: Lightbulb, nom: 'Lumière' }, electricite: { icone: Zap, nom: 'Électricité' },
  telephone: { icone: Smartphone, nom: 'Téléphone' }, facture: { icone: Receipt, nom: 'Facture' }, boutique: { icone: Store, nom: 'Boutique' },
  prise: { icone: Plug, nom: 'Courant' }, personne: { icone: User, nom: 'Salaire' }, tirelire: { icone: PiggyBank, nom: 'Épargne' }, batiment: { icone: Building2, nom: 'Local' }, epingle: { icone: Pin, nom: 'Autre' },
}

export const ICONES_DEPENSES = ['riz', 'haricot', 'soupe', 'oeuf', 'viande', 'saucisse', 'poulet', 'poisson', 'crevette', 'banane', 'boisson', 'legume', 'oignon', 'piment', 'salade', 'bol', 'panier', 'condiment', 'goutte', 'flamme', 'bois', 'sac', 'moto', 'bus', 'camion', 'eau', 'nettoyage', 'outil', 'carburant', 'carton']
export const ICONES_CHARGES = ['maison', 'personne', 'tirelire', 'electricite', 'ampoule', 'flamme', 'eau', 'telephone', 'facture', 'boutique', 'batiment', 'prise', 'epingle']

/** Les anciennes données (émojis) sont reprises automatiquement. */
const ANCIENS: Record<string, string> = {
  '🍲': 'marmite', '🍚': 'riz', '🥣': 'bol', '🍗': 'poulet', '🐟': 'poisson', '🥩': 'viande', '🍝': 'soupe', '🫘': 'haricot',
  '🍌': 'banane', '🥗': 'bol', '🥤': 'boisson', '🧃': 'boisson', '💧': 'eau', '🍺': 'biere', '🍽️': 'couverts', '🧺': 'panier',
  '🫗': 'goutte', '🔥': 'flamme', '🪵': 'bois', '🛍️': 'sac', '🛵': 'moto', '🧂': 'condiment', '🧼': 'nettoyage', '🔧': 'outil',
  '🍅': 'legume', '📦': 'carton', '🏠': 'maison', '💡': 'ampoule', '📱': 'telephone', '🧹': 'nettoyage', '🧾': 'facture',
  '🏪': 'boutique', '📌': 'epingle',
}

export function Icone({ nom, defaut = 'carton', ...props }: { nom?: string | null; defaut?: string } & LucideProps) {
  const cle = nom && ICONES[nom] ? nom : (nom && ANCIENS[nom]) || defaut
  const C = (ICONES[cle] ?? ICONES.carton).icone
  return <C strokeWidth={1.9} {...props} />
}

/** Achats qui ont un dessin en couleur dans public/images (plus facile à reconnaître qu'une icône). */
const IMAGES: Record<string, string> = Object.fromEntries(ICONES_DEPENSES.map(n => [n, `/images/${n}.svg`]))

export function ImageAchat({ nom, taille = 64 }: { nom?: string | null; taille?: number }) {
  const cle = nom && IMAGES[nom] ? nom : (nom && ANCIENS[nom]) || 'carton'
  return <img className="image-achat" src={IMAGES[cle] ?? IMAGES.carton} width={taille} height={taille} alt="" />
}
