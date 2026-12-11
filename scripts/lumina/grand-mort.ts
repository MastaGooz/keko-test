// LA MORT D'UN GRAND (le colosse, le spectre — d'abord « courtCircuit », celui de n'importe quelle machine ; la tête du
// Léviathan, sous sa chaîne d'explosions) : un dernier rugissement qui s'étrangle — la gorge qui retombe d'une octave et se
// ferme —, un gros impact, une déchirure de bruit, un souffle qui s'éteint. 2,2 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 2.2
export default {
  id: 'grand-mort', name: 'La mort d’un grand', category: 'Creatures',
  tags: ['boss', 'death', 'roar', 'impact'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const g = gorge(sr, 0.9)
    const s = souffle(sr, 0.8)
    const coup = impact(sr, 120, 30, 0.7)
    const rose = noise(ctx.random, 'pink')
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      const voix = g(90 * Math.pow(0.5, Math.min(1, u * 1.6)), Math.max(0, 1 - u * 1.5)) * Math.min(1, t / 0.04) * Math.exp(-t / 0.6)
      const dechire = s(rose(), 2200 - 1900 * Math.min(1, u * 2)) * Math.exp(-t / 0.5) * 0.8
      return voix * 0.7 + dechire + coup(t)
    }), sr, 'room', 0.4)
  },
} satisfies SoundRecipe
