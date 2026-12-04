import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fcfa, nombre } from '../api'

type Point = { date: string; ventes: number; depenses: number }

/** Barres simples : ventes (vert) et dépenses (rouge) jour par jour. */
export default function Graphique({ serie, largeur, hauteur = 260 }: { serie: Point[]; largeur?: number; hauteur?: number }) {
  const donnees = serie.map(p => ({ ...p, jour: String(Number(p.date.slice(8, 10))) }))
  const graphe = (
    <BarChart data={donnees} width={largeur} height={hauteur} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
      <CartesianGrid stroke="#e2e8f0" vertical={false} />
      <XAxis dataKey="jour" tick={{ fontSize: 13, fill: '#64748b' }} interval={0} axisLine={false} tickLine={false} />
      <YAxis tickFormatter={v => nombre(v)} tick={{ fontSize: 12, fill: '#64748b' }} width={70} axisLine={false} tickLine={false} />
      <Tooltip formatter={(v) => fcfa(Number(v))} labelFormatter={l => 'Jour ' + l} cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
      <Legend iconType="circle" />
      <Bar dataKey="ventes" name="Ventes" fill="#059669" radius={[6, 6, 0, 0]} isAnimationActive={false} />
      <Bar dataKey="depenses" name="Dépenses" fill="#dc2626" radius={[6, 6, 0, 0]} isAnimationActive={false} />
    </BarChart>
  )
  if (largeur) return graphe
  return <ResponsiveContainer width="100%" height={hauteur}>{graphe}</ResponsiveContainer>
}
