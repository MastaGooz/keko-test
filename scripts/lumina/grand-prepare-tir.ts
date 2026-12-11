// UN GRAND PRÉPARE UN TIR (la salve du colosse, le rayon et la rafale du spectre, le souffle et le boulet du Léviathan ;
// d'abord le bip « designe ») : de l'énergie qui se ramasse — un bourdon grave qui monte d'une quinte et bat de plus en plus
// vite, un souffle qui monte, un sifflement fin qui se tend au bout. 1,1 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { noise, renderSamples, reverb, TAU, waveshape } from '../repo/engine/dsp.ts'
import { souffle } from './grands.ts'

const D = 1.1
export default {
  id: 'grand-prepare-tir', name: 'Un grand prépare un tir', category: 'Sci-Fi & UI',
  tags: ['boss', 'charge', 'telegraph', 'energy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -19,
  render(ctx) {
    const sr = ctx.sampleRate
    const s = souffle(sr, 2)
    const rose = noise(ctx.random, 'pink')
    let ph = 0
    let pt = 0
    let ps = 0
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      ph += (TAU * 70 * Math.pow(1.5, u)) / sr
      pt += (TAU * (4 + 24 * u * u)) / sr
      ps += (TAU * (900 + 500 * u)) / sr
      const bourdon = waveshape((Math.sin(ph) + 0.5 * Math.sin(ph * 2) + 0.25 * Math.sin(ph * 3)) * 0.8, 1.6) * (0.6 + 0.4 * Math.sin(pt))
      const air = s(rose(), 400 + 1600 * u) * 0.6 * u
      const siffle = Math.sin(ps) * 0.12 * Math.pow(u, 3)
      return (bourdon * 0.7 + air + siffle) * Math.min(1, t / 0.1) * (0.35 + 0.65 * u)
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
