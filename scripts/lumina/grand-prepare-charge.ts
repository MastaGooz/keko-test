// UN GRAND PRÉPARE SA CHARGE (le colosse, le Léviathan — leur télégraphe, 1,1 à 1,3 s ; d'abord le bip « designe » de tout
// le monde) : un grognement qui monte du fond de la gorge, s'ouvre et s'enfle, un souffle qui s'aspire et, au bout, un
// raclement sec — la bête qui gratte avant de partir. 1,2 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, souffle } from './grands.ts'

const D = 1.2
export default {
  id: 'grand-prepare-charge', name: 'Un grand prépare sa charge', category: 'Creatures',
  tags: ['boss', 'growl', 'telegraph'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -18,
  render(ctx) {
    const sr = ctx.sampleRate
    const g = gorge(sr, 0.8)
    const s = souffle(sr, 1.5)
    const r = souffle(sr, 2)
    const blanc = noise(ctx.random, 'white')
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      const voix = g(48 + 30 * u * u, 0.15 + 0.75 * u) * Math.min(1, t / 0.15) * (0.4 + 0.6 * u)
      const aspire = s(blanc(), 300 + 1200 * u) * 0.5 * u * u
      const racle = u > 0.88 ? r(blanc(), 2500) * Math.exp(-(t - 0.88 * D) / 0.05) * 0.8 : 0
      return voix * 0.8 + aspire + racle
    }), sr, 'room', 0.25)
  },
} satisfies SoundRecipe
