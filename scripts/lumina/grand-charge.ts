// UN GRAND CHARGE (le colosse — d'abord « impulsion », le coup de propulseur du vaisseau ; le Léviathan — d'abord son cri de
// 3,2 s, relancé toutes les 1,9 s aux charges enchaînées, qui se chevauchait) : un rugissement bref, la gorge grande ouverte
// qui retombe, sur un coup sourd et un grand souffle qui passe, comme une masse qui fend l'air. 1 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 1
export default {
  id: 'grand-charge', name: 'Un grand charge', category: 'Creatures',
  tags: ['boss', 'roar', 'charge', 'whoosh'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const g = gorge(sr, 0.6)
    const s = souffle(sr, 0.9)
    const coup = impact(sr, 110, 38, 0.35)
    const rose = noise(ctx.random, 'pink')
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      const env = Math.min(1, t / 0.03) * Math.exp(-t / 0.45)
      const voix = g(95 - 45 * u, 1 - 0.7 * u) * env
      const passe = s(rose(), 1400 - 1100 * u) * Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.9
      return voix * 0.75 + passe + coup(t) * 0.9
    }), sr, 'room', 0.25)
  },
} satisfies SoundRecipe
