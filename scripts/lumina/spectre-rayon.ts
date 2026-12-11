// LE RAYON DU SPECTRE (le large et ceux de la rafale ; d'abord « grosLaser », partagé avec le rayonneur, qui le garde) : un
// rayon spectral — un claquement d'ouverture, un bourdon creux et froid, deux voix à la quarte qui battent, un chœur aigu
// voilé qui s'évapore. Plus fantomatique que mécanique. 1,1 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU, waveshape } from '../repo/engine/dsp.ts'
import { impact } from './grands.ts'

const D = 1.1
export default {
  id: 'spectre-rayon', name: 'Le rayon du spectre', category: 'Sci-Fi & UI',
  tags: ['boss', 'beam', 'ghost', 'energy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -17,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const claque = biquad('highpass', 1500, 0.7, sr)
    const voile = biquad('bandpass', 1300, 4, sr)
    const coup = impact(sr, 140, 60, 0.12)
    let p1 = 0
    let p2 = 0
    return reverb(renderSamples(ctx, (t) => {
      const f = 82 - 22 * (t / D)
      p1 += (TAU * f) / sr
      p2 += (TAU * f * 1.335) / sr
      const env = Math.min(1, t / 0.02) * Math.exp(-t / 0.5)
      const bourdon = waveshape(Math.sin(p1) + 0.7 * Math.sin(p2) + 0.3 * Math.sin(p1 * 3), 1.4) * env
      const choeur = voile(blanc()) * 0.5 * Math.min(1, t / 0.08) * Math.exp(-t / 0.35)
      return bourdon * 0.6 + choeur + claque(blanc()) * Math.exp(-t / 0.02) * 0.5 + coup(t) * 0.6
    }), sr, 'room', 0.45)
  },
} satisfies SoundRecipe
