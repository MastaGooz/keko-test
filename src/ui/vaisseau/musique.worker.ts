/**
 * LA MUSIQUE CALCULÉE HORS DU FIL PRINCIPAL : voir `musique.ts`. Un message donne la fréquence d'échantillonnage du
 * contexte ; chaque morceau revient d'un bloc dès qu'il est prêt — l'accueil d'abord, c'est là qu'on commence —, ses deux
 * canaux transférés (pas copiés).
 */
import { MORCEAUX, type Morceau } from './musique.ts'

self.onmessage = (e: MessageEvent<{ sr: number }>): void => {
  for (const nom of ['accueil', 'hangar', 'partie'] as Morceau[]) {
    const { g, d } = MORCEAUX[nom](e.data.sr)
    ;(self as unknown as Worker).postMessage({ nom, g, d }, [g.buffer, d.buffer])
  }
}
