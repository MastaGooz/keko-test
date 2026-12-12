// LE COLOSSE RETOMBE DE SON BOND (Keko, 12/12 — voir `colosse.attaques.bond`) : UN ÉCRASEMENT — l'air qui siffle en
// descendant juste avant, un énorme coup sub, un craquement de bruit brun qui s'étouffe, un grondement qui roule. 1,3 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, waveshape } from '../repo/engine/dsp.ts'
import { impact, souffle } from './grands.ts'

const D = 1.3
const T0 = 0.03
export default {
  id: 'colosse-atterrit', name: 'Le colosse retombe', category: 'Impacts',
  tags: ['boss', 'slam', 'impact', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -15,
  render(ctx) {
    const sr = ctx.sampleRate
    const rose = noise(ctx.random, 'pink')
    const brun = noise(ctx.random, 'brown')
    const s = souffle(sr, 1.6)
    const casse = biquad('lowpass', 1400, 0.7, sr)
    const traine = biquad('lowpass', 110, 0.7, sr)
    const coup = impact(sr, 95, 26, 0.5)
    const coup2 = impact(sr, 220, 60, 0.08)
    return reverb(renderSamples(ctx, (t) => {
      // (l'air qui siffle en descendant, avant l'impact)
      const descend = t < T0 ? s(rose(), 900 + 2600 * (t / T0)) * (t / T0) ** 2 * 1.4 : 0
      const u = t - T0
      const ecrase = u < 0 ? 0 : coup(u) * 1.6 + coup2(u) * 0.6 + casse(brun()) * 6 * Math.exp(-u / 0.07)
      const roule = u < 0 ? 0 : traine(brun()) * 5 * Math.min(1, u / 0.05) * Math.exp(-u / 0.45)
      return waveshape(descend + ecrase + roule * 0.6, 1.4)
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
