// LE JET DU LANCE-FLAMMES, notre recette Lumina (Keko, 03/12 : « on essaie les quatre armes ») : le souffle CONTINU d'un
// jet de gaz qui brûle — un grondement rose sous 900 Hz, un creux de chalumeau vers 320 Hz, un peu de sifflement ; il
// FLAMBE, une ondulation rapide de ±15 % (9 fois par seconde) et une plus lente ; pas de rafale. Les crépitements viennent
// à part, de la boucle de feu de broussailles de Lumina (voir `FLAMME_LUMINA` dans sons.ts). Toutes les modulations font un
// nombre entier de tours sur les 4 s : la boucle se referme.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, TAU } from '../repo/engine/dsp.ts'

const D = 4
export default {
  id: 'lance-flammes-loop', name: 'Jet du lance-flammes', category: 'Water & Fire',
  tags: ['flame', 'jet', 'roar', 'loop'], loopable: true, durationSec: D,
  params: { chaleur: { label: 'Chaleur', min: 0, max: 1, default: 0.5 } },
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const rose = noise(ctx.random, 'pink')
    const brun = noise(ctx.random, 'brown')
    const corps = biquad('lowpass', 700 + 400 * params.chaleur, 0.7, sr)
    const creux = biquad('bandpass', 320, 1.2, sr)
    const grave = biquad('lowpass', 160, 0.7, sr)
    const blanc = noise(ctx.random, 'white')
    const sifflet = biquad('bandpass', 3200, 0.8, sr)
    return renderSamples(ctx, (t) => {
      const u = (TAU * t) / D
      const flambe = 1 + 0.15 * Math.sin(36 * u) + 0.08 * Math.sin(5 * u + 1.3)
      const r = rose()
      return (corps(r) * 1.4 + creux(r) * 0.9 + grave(brun()) * 0.5 + sifflet(blanc()) * 0.05) * flambe
    })
  },
} satisfies SoundRecipe
