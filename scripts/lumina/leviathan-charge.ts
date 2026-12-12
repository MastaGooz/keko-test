// LA CHARGE DU LÉVIATHAN (Keko, 12/12 : « celle du boss est quand même plus massive » ; puis, du train qui démarre et de ses
// anneaux qui se tendent : « j'aime pas trop ; plus proche de la charge du mini-boss, mais un petit peu plus grave ») : la
// recette du colosse (`colosse-charge`) une octave plus bas et plus lente — un claquement sourd, un feulement de gorge grave,
// un souffle qui monte, passe et retombe (Doppler), sur un gros coup sub. 1,2 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 1.2
export default {
  id: 'leviathan-charge', name: 'La charge du Léviathan', category: 'Creatures',
  tags: ['boss', 'charge', 'whoosh', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const rose = noise(ctx.random, 'pink')
    const claque = biquad('bandpass', 450, 1.2, sr)
    const s = souffle(sr, 2)
    const g = gorge(sr, 0.6)
    const coup = impact(sr, 90, 30, 0.35)
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      // (le souffle : il monte jusqu'au passage, à 0,4 s, puis retombe — le Doppler, une octave sous celui du colosse)
      const f = t < 0.4 ? 350 + 1150 * (t / 0.4) : 1500 - 1150 * Math.min(1, (t - 0.4) / 0.65)
      const passe = s(rose(), f) * Math.exp(-((t - 0.4) ** 2) / 0.07) * 4
      const ailes = claque(blanc()) * Math.exp(-t / 0.04) * 1.2
      const feule = g(70 - 25 * u, 0.85) * Math.min(1, t / 0.015) * Math.exp(-t / 0.22)
      return ailes + passe + feule * 0.4 + coup(t) * 0.8
    }), sr, 'room', 0.25)
  },
} satisfies SoundRecipe
