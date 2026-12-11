// LE CRI DU LÉVIATHAN QUI SORT DU TROU NOIR (Keko, 11/12 : « rework le son du boss quand il spawn, un cri sur la durée » ;
// d'abord « criDeSortie », synthe.ts, 8,6 s de cinq vagues) : UN SEUL CRI TENU — il naît dans un grondement, monte, éclate en
// un hurlement rauque (deux voix de gorge à la quinte, qui se désaccordent en grinçant), tient en ondulant comme une
// respiration, se brise en deux reprises plus faibles et finit dans un râle grave, pendant que le corps sort. Sous tout le
// cri, un grondement sub. 8 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'
import { gorge, souffle } from './grands.ts'

const D = 8
// (l'intensité du cri au fil du temps : montée de 0 à 1,2 s, l'éclat, la tenue ondulée, deux reprises à 4,4 et 5,8 s, le râle)
const reprise = (t: number, t0: number, h: number): number => (t > t0 ? h * Math.exp(-(t - t0) / 0.9) * Math.min(1, (t - t0) / 0.15) : 0)
const force = (t: number): number => {
  if (t < 1.2) return Math.pow(t / 1.2, 1.5)
  if (t < 4) return 0.85 + 0.15 * Math.sin(t * 2.3)
  return Math.max(0.85 * Math.exp(-(t - 4) / 0.7), reprise(t, 4.4, 0.7), reprise(t, 5.8, 0.5), t > 6.2 ? 0.25 * Math.exp(-(t - 6.2) / 1.2) : 0)
}
export default {
  id: 'leviathan-cri', name: 'Le cri du Léviathan', category: 'Creatures',
  tags: ['boss', 'roar', 'scream', 'monster', 'spawn'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const g1 = gorge(sr, 0.75)
    const g2 = gorge(sr, 0.85)
    const s = souffle(sr, 1)
    const rose = noise(ctx.random, 'pink')
    const brun = noise(ctx.random, 'brown')
    const sous = biquad('lowpass', 90, 0.8, sr)
    let pSub = 0
    return reverb(renderSamples(ctx, (t) => {
      const k = force(t)
      // (la hauteur : 55 Hz qui monte à 95 à l'éclat, ondule, retombe à 40 dans le râle)
      const f = t < 1.2 ? 55 + 40 * (t / 1.2) : t < 4 ? 95 + 6 * Math.sin(t * 5.1) : 95 - 55 * Math.min(1, (t - 4) / 3.5)
      const v1 = g1(f, Math.min(1, 0.3 + 0.8 * k))
      const v2 = g2(f * (1.5 + 0.03 * Math.sin(t * 1.7)), Math.min(1, 0.2 + 0.7 * k))
      const haleine = s(rose(), 500 + 1500 * k) * k * 0.45
      pSub += (TAU * (32 + 8 * k)) / sr
      const gronde = (Math.sin(pSub) * 0.6 + sous(brun()) * 3) * Math.min(1, t / 0.8) * Math.max(0.3, Math.min(1, 1.2 - t / D))
      return (v1 * 0.55 + v2 * 0.35) * k + haleine + gronde * 0.45
    }), sr, 'room', 0.4)
  },
} satisfies SoundRecipe
