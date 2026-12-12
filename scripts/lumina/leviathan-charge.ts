// LA CHARGE DU LÉVIATHAN (Keko, 12/12 : « celle du boss est quand même plus massive » ; puis, du train qui démarre et de ses
// anneaux qui se tendent : « j'aime pas trop ; plus proche de la charge du mini-boss, mais un petit peu plus grave ») : la
// recette du colosse (`colosse-charge`) une octave plus bas et plus lente — un claquement sourd, un feulement de gorge grave,
// un souffle qui monte, passe et retombe (Doppler), sur un gros coup sub. 1,2 s.
// (… ET IL RUGIT — Keko, 12/12 : « il manque un petit rugissement du boss pendant la charge » : deux voix de gorge à la quinte,
// la bouche qui s'ouvre, qui montent de 62 à 92 Hz puis retombent, de 0,05 à 0,85 s)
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
    const r1 = gorge(sr, 0.8)
    const r2 = gorge(sr, 0.9)
    const coup = impact(sr, 90, 30, 0.35)
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      // (le souffle : il monte jusqu'au passage, à 0,4 s, puis retombe — le Doppler, une octave sous celui du colosse)
      const f = t < 0.4 ? 350 + 1150 * (t / 0.4) : 1500 - 1150 * Math.min(1, (t - 0.4) / 0.65)
      const passe = s(rose(), f) * Math.exp(-((t - 0.4) ** 2) / 0.07) * 4
      const ailes = claque(blanc()) * Math.exp(-t / 0.04) * 1.2
      const feule = g(70 - 25 * u, 0.85) * Math.min(1, t / 0.015) * Math.exp(-t / 0.22)
      const k = t < 0.05 ? 0 : t < 0.3 ? (t - 0.05) / 0.25 : Math.max(0, 1 - (t - 0.3) / 0.55)
      const fr = t < 0.3 ? 62 + 30 * Math.min(1, t / 0.3) : 92 - 30 * Math.min(1, (t - 0.3) / 0.55)
      const rugit = (r1(fr, 0.4 + 0.6 * k) * 0.6 + r2(fr * 1.5, 0.3 + 0.6 * k) * 0.4) * k
      return ailes + passe + feule * 0.4 + rugit * 0.45 + coup(t) * 0.8
    }), sr, 'room', 0.25)
  },
} satisfies SoundRecipe
