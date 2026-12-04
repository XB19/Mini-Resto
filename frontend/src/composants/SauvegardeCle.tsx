import { useEffect, useState } from 'react'
import { CircleCheck, Download, RefreshCw, Usb } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../contexte'
import Modale from './Modale'

type Lecteur = { chemin: string; nom: string; libreMo: number }

/** « Sauvegarder sur ma clé » en un clic. */
export default function SauvegardeCle({ onFermer }: { onFermer: () => void }) {
  const app = useApp()
  const [lecteurs, setLecteurs] = useState<Lecteur[] | null>(null)
  const [fait, setFait] = useState<string | null>(null)
  const [encours, setEncours] = useState(false)

  const chercher = () => { setLecteurs(null); api.get<Lecteur[]>('/sauvegarde/lecteurs').then(setLecteurs).catch(app.erreur) }
  useEffect(chercher, []) // eslint-disable-line react-hooks/exhaustive-deps

  const sauver = async (l: Lecteur) => {
    setEncours(true)
    try {
      const r = await api.post<{ fichier: string }>('/sauvegarde/cle', { lecteur: l.chemin })
      setFait(r.fichier)
      app.rechargerEtat()
    } catch (e) { app.erreur(e) } finally { setEncours(false) }
  }

  return (
    <Modale titre="Sauvegarder sur ma clé USB" icone={Usb} couleur="bleu" onFermer={onFermer}>
      {fait ? (
        <div className="vide">
          <CircleCheck size={64} className="t-vert" />
          <p className="question">La sauvegarde est sur la clé.</p>
          <p className="petit">{fait}</p>
          <p>Vous pouvez retirer la clé.</p>
          <button className="btn btn-vert btn-l pleine" onClick={onFermer}>Terminé</button>
        </div>
      ) : (
        <>
          <p>Branchez la clé USB, puis cliquez sur son nom :</p>
          {lecteurs === null && <p className="vide">Recherche des clés…</p>}
          {lecteurs?.length === 0 && <p className="vide">Aucune clé trouvée. Branchez-la puis cliquez sur « Chercher à nouveau ».</p>}
          <div className="pile">
            {lecteurs?.map(l => (
              <button key={l.chemin} className="tuile petite t-bleu" disabled={encours} onClick={() => sauver(l)}>
                <div className="pastille-icone p-bleu"><Usb size={28} /></div>
                <div className="ligne-texte">
                  <span className="ligne-titre">{l.nom} ({l.chemin.replace('\\', '')})</span>
                  <span className="ligne-detail">{Math.round(l.libreMo / 1024 * 10) / 10} Go libres</span>
                </div>
              </button>
            ))}
          </div>
          <div className="boutons-modale">
            <button className="btn btn-contour" onClick={chercher}><RefreshCw size={22} />Chercher à nouveau</button>
            <a className="btn btn-contour" href="/api/sauvegarde/telecharger" download><Download size={22} />Enregistrer ailleurs</a>
          </div>
        </>
      )}
    </Modale>
  )
}
