import { useEffect } from 'react'
import { Volume2 } from 'lucide-react'

/** Lit une phrase à voix haute avec la voix française du PC (rien ne s'affiche si le PC ne sait pas lire). */
export default function Ecouter({ texte }: { texte: string }) {
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  if (!('speechSynthesis' in window)) return null
  const lire = () => {
    const phrase = new SpeechSynthesisUtterance(texte.replace(/(\d)\s(?=\d)/g, '$1').replace(/FCFA/g, 'francs'))
    phrase.lang = 'fr-FR'
    phrase.rate = 0.9
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(phrase)
  }
  return <button className="btn btn-contour btn-l" onClick={lire}><Volume2 size={26} />Écouter</button>
}
