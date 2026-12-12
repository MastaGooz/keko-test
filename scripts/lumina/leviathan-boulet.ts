// LE BOULET DU LÉVIATHAN PART (de sa queue ; d'abord le tir d'anneau et le tonnerre de l'obus — Keko, 12/12 : « un truc un peu
// plus sourd et puissant ») : UN COUP DE CANON ÉTOUFFÉ — une bouffée de pression (du bruit brun sous un passe-bas qui se
// referme), un coup sub qui tombe de 85 à 28 Hz, un « voum » grave qui s'en va, un grondement qui traîne. Rien d'aigu. 1,3 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, waveshape } from '../repo/engine/dsp.ts'
import { impact } from './grands.ts'

const D = 1.3
export default {
  id: 'leviathan-boulet', name: 'Le boulet du Léviathan', category: 'Impacts',
  tags: ['boss', 'cannon', 'heavy', 'muffled'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -15,
  render(ctx) {
    const sr = ctx.sampleRate
    const brun = noise(ctx.random, 'brown')
    const rose = noise(ctx.random, 'pink')
    let ferme = biquad('lowpass', 900, 0.8, sr)
    const traine = biquad('lowpass', 120, 0.7, sr)
    const coup = impact(sr, 85, 28, 0.45)
    const voum = impact(sr, 160, 55, 0.12)
    let n = 0
    return reverb(renderSamples(ctx, (t) => {
      if (n++ % 128 === 0) ferme = biquad('lowpass', 120 + 780 * Math.exp(-t / 0.06), 0.8, sr)
      const bouffee = ferme(rose()) * Math.min(1, t / 0.003) * Math.exp(-t / 0.09) * 2.2
      const gronde = traine(brun()) * 4 * Math.min(1, t / 0.05) * Math.exp(-t / 0.5)
      return waveshape(coup(t) * 1.6 + voum(t) * 0.6 + bouffee + gronde * 0.5, 1.5)
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
