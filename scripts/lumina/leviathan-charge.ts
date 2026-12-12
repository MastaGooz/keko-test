// LA CHARGE DU LÉVIATHAN (Keko, 12/12 : « celle du boss est quand même plus massive… un truc un peu différent » ; d'abord
// `grand-charge`, commun avec le colosse) : UN TRAIN QUI DÉMARRE — un gros coup sub, la tête qui s'arrache, puis ses anneaux
// qui se tendent l'un après l'autre : une cascade de chocs métalliques sourds (du bruit filtré bref, rien qui sonne), de plus
// en plus serrés, sous un grondement qui monte et un mugissement de gorge. 1,4 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU, waveshape } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 1.4
// (les anneaux qui se tendent : seize chocs, de plus en plus serrés, de plus en plus faibles)
const CHOCS = Array.from({ length: 16 }, (_, k) => 0.06 + 0.7 * (1 - Math.pow(0.87, k)) / (1 - Math.pow(0.87, 16)) * 1.25)
export default {
  id: 'leviathan-charge', name: 'La charge du Léviathan', category: 'Creatures',
  tags: ['boss', 'charge', 'metal', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -15,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const brun = noise(ctx.random, 'brown')
    const rose = noise(ctx.random, 'pink')
    const choc = biquad('bandpass', 650, 1.6, sr)
    const sous = biquad('lowpass', 90, 0.8, sr)
    const g = gorge(sr, 0.8)
    const s = souffle(sr, 1)
    const coup = impact(sr, 100, 24, 0.6)
    let ps = 0
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      let c = 0
      for (let k = 0; k < CHOCS.length; k++) {
        const dt = t - CHOCS[k]
        if (dt >= 0 && dt < 0.08) c += Math.exp(-dt / 0.018) * Math.pow(0.93, k)
      }
      const chocs = choc(blanc()) * c * 8
      ps += (TAU * (30 + 14 * Math.min(1, u * 2))) / sr
      const gronde = (Math.sin(ps) * 0.7 + sous(brun()) * 3) * Math.min(1, t / 0.1) * Math.max(0, 1 - Math.max(0, t - 0.9) / 0.5)
      const mugit = g(58 - 14 * u, 0.6) * Math.min(1, t / 0.06) * Math.exp(-t / 0.55)
      const air = s(rose(), 300 + 500 * Math.sin(Math.PI * Math.min(1, u))) * Math.sin(Math.PI * Math.min(1, u * 1.1)) * 0.6
      return waveshape(coup(t) * 1.5 + chocs + gronde * 0.35 + mugit * 0.35 + air, 1.3)
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
