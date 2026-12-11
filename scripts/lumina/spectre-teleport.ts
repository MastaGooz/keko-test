// LE SPECTRE SE TÉLÉPORTE (d'abord « dephase », le son du déphasage du vaisseau joueur) : un souffle aspiré qui s'enfle et
// s'arrête net, puis la réapparition — un pop grave et une traîne ondulante qui s'éteint. 0,9 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'
import { impact, souffle } from './grands.ts'

const D = 0.9
export default {
  id: 'spectre-teleport', name: 'Le spectre se téléporte', category: 'Sci-Fi & UI',
  tags: ['boss', 'teleport', 'ghost', 'warp'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -18,
  render(ctx) {
    const sr = ctx.sampleRate
    const s = souffle(sr, 1.8)
    const rose = noise(ctx.random, 'pink')
    const pop = impact(sr, 220, 70, 0.1)
    let ph = 0
    return reverb(renderSamples(ctx, (t) => {
      // (l'aspiration, de 0 à 0,35 s : le souffle monte, s'enfle, puis coupe)
      const a = t < 0.35 ? s(rose(), 300 + 2500 * (t / 0.35)) * Math.pow(t / 0.35, 2) : 0
      const u = t - 0.35
      ph += (TAU * (160 - 90 * Math.max(0, u))) / sr
      const traine = u > 0 ? Math.sin(ph + 2 * Math.sin(ph * 0.5)) * Math.exp(-u / 0.25) * 0.4 : 0
      return a * 0.9 + pop(u) * 0.8 + traine
    }), sr, 'room', 0.45)
  },
} satisfies SoundRecipe
