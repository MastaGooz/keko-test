/**
 * LA MUSIQUE CALCULÉE HORS DU FIL PRINCIPAL : voir `musique.ts`. Un message donne la fréquence d'échantillonnage du
 * contexte ; la boucle revient d'un bloc, ses deux canaux transférés (pas copiés).
 */
import { composerLeHangar } from './musique.ts'

self.onmessage = (e: MessageEvent<{ sr: number }>): void => {
  const { g, d } = composerLeHangar(e.data.sr)
  ;(self as unknown as Worker).postMessage({ g, d }, [g.buffer, d.buffer])
}
