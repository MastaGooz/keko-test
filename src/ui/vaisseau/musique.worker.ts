/**
 * LA MUSIQUE CALCULÉE HORS DU FIL PRINCIPAL : voir `musique.ts`. Chaque message demande un morceau, à une fréquence ; il revient
 * d'un bloc, ses deux canaux transférés (pas copiés). Le Worker reste : les chansons de la partie se demandent au fil du jeu.
 */
import { MORCEAUX, type Morceau } from './musique.ts'

self.onmessage = (e: MessageEvent<{ sr: number; nom: Morceau }>): void => {
  const { g, d } = MORCEAUX[e.data.nom](e.data.sr)
  ;(self as unknown as Worker).postMessage({ nom: e.data.nom, g, d }, [g.buffer, d.buffer])
}
