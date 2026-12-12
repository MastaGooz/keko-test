// LE SOUFFLE DU LÉVIATHAN, son rayon (d'abord « souffleDuLeviathan », synthe.ts ; Keko, 12/12 : « les lasers des grands un peu
// mous… plus percutant », sous un tremblement de l'écran) : le grand rayon du spectre en plus bas et en bête — une
// déflagration (claquement, zap qui plonge, gros coup sub), puis le rayon tenu, un bourdon rugueux sous un rugissement de
// gorge et un souffle qui rugit, le temps du dessin (0,9 s), qui se coupe. 1,7 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, waveshape } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle, zap } from './grands.ts'

const D = 1.7
export default {
  id: 'leviathan-souffle', name: 'Le souffle du Léviathan', category: 'Creatures',
  tags: ['boss', 'beam', 'breath', 'roar', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -15,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const rose = noise(ctx.random, 'pink')
    const claque = biquad('highpass', 1500, 0.7, sr)
    const corps = biquad('lowpass', 1100, 0.9, sr)
    const doux = biquad('lowpass', 2200, 0.7, sr)
    const z = zap(sr, 1900, 80, 0.09)
    const bourdon = zap(sr, 44, 44, 1)
    const bourdon2 = zap(sr, 66, 66, 1)
    const g = gorge(sr, 0.85)
    const s = souffle(sr, 0.9)
    const coup = impact(sr, 140, 26, 0.55)
    return reverb(renderSamples(ctx, (t) => {
      const tenue = Math.min(1, t / 0.05) * (t < 1.05 ? 1 : Math.max(0, 1 - (t - 1.05) / 0.45))
      const vibre = 0.7 + 0.3 * Math.sign(Math.sin(t * 19 * 2 * Math.PI))
      const rayon = corps(bourdon(t) + bourdon2(t) * 0.6) * vibre * tenue
      const tir = doux(z(t)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.22)
      const rugit = g(70 - 12 * Math.min(1, t / D), 0.8) * tenue
      const vent = s(rose(), 700 - 300 * Math.min(1, t)) * tenue
      return waveshape(claque(blanc()) * Math.exp(-t / 0.012) * 1.1 + tir * 0.6 + coup(t) * 1.6 + rayon * 0.2 + rugit * 0.14 + vent * 0.25, 1.2)
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
