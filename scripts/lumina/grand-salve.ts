// LA SALVE DU COLOSSE (une couronne de douze crachats ; d'abord « crachat », le son rond d'un seul crachat) : une décharge
// grasse et lourde — un claquement mouillé, une rafale de petits éclats de bile qui partent en éventail, un fond grave. 0,7 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'
import { impact } from './grands.ts'

const D = 0.7
export default {
  id: 'grand-salve', name: 'La salve d’un grand', category: 'Creatures',
  tags: ['boss', 'spit', 'volley', 'wet'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -17,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const mouille = biquad('bandpass', 700, 1.1, sr)
    const coup = impact(sr, 160, 50, 0.18)
    // (les éclats : douze petites bulles qui crèvent, chacune son instant et sa hauteur, tirés au hasard seedé)
    const eclats = Array.from({ length: 12 }, () => ({ t0: 0.02 + ctx.random() * 0.22, f: 260 + ctx.random() * 380 }))
    return reverb(renderSamples(ctx, (t) => {
      let bulles = 0
      for (const e of eclats) {
        const u = t - e.t0
        if (u > 0 && u < 0.09) bulles += Math.sin(TAU * e.f * u * (1 + 3 * u)) * Math.exp(-u / 0.025)
      }
      const claque = mouille(blanc()) * Math.exp(-t / 0.08) * 1.2
      return coup(t) * 0.8 + claque + bulles * 0.18
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
