// LA CHARGE DU COLOSSE (Keko, 12/12 : « les charges du mini-boss et du boss un peu différentes — celle du boss est plus
// massive — et un truc un peu différent » ; d'abord `grand-charge`, commun aux deux) : la raie du vide FEND L'AIR — un
// claquement d'ailes qui se replient, un feulement bref, puis un sifflement d'air qui monte, passe et redescend (l'effet
// Doppler d'une masse qui file), sur une poussée sourde. Plus vif que lourd. 0,9 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 0.9
export default {
  id: 'colosse-charge', name: 'La charge du colosse', category: 'Creatures',
  tags: ['miniboss', 'charge', 'whoosh', 'dash'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const rose = noise(ctx.random, 'pink')
    const claque = biquad('bandpass', 900, 1.2, sr)
    const s = souffle(sr, 2.2)
    const g = gorge(sr, 0.5)
    const coup = impact(sr, 130, 50, 0.18)
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      // (le sifflement : il monte jusqu'au passage, à 0,3 s, puis retombe — le Doppler)
      const f = t < 0.3 ? 700 + 2300 * (t / 0.3) : 3000 - 2300 * Math.min(1, (t - 0.3) / 0.5)
      const passe = s(rose(), f) * Math.exp(-((t - 0.3) ** 2) / 0.04) * 4
      const ailes = claque(blanc()) * Math.exp(-t / 0.025) * 1.2
      const feule = g(130 - 50 * u, 0.9) * Math.min(1, t / 0.01) * Math.exp(-t / 0.14)
      return ailes + passe + feule * 0.35 + coup(t) * 0.5
    }), sr, 'room', 0.2)
  },
} satisfies SoundRecipe
