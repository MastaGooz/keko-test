// LE GRAND RAYON DU SPECTRE (Keko, 11/12 : « quand le spectre tire son gros rayon, il ne faut pas que ça fasse le même bruit
// que les trois petits » — ceux de la rafale gardent `spectre-rayon`) : plus lourd, plus long, plus bas. Un coup de tonnerre
// sourd à l'ouverture, puis LE RAYON TENU : trois voix spectrales (fondamentale, quarte, octave basse) qui battent lentement,
// un chœur voilé qui gonfle et se déchire, un grondement sub ; il ne s'arrête pas net, il se vide. 1,9 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU, waveshape } from '../repo/engine/dsp.ts'
import { impact } from './grands.ts'

const D = 1.9
export default {
  id: 'spectre-grand-rayon', name: 'Le grand rayon du spectre', category: 'Sci-Fi & UI',
  tags: ['boss', 'beam', 'ghost', 'energy', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const brun = noise(ctx.random, 'brown')
    const voile = biquad('bandpass', 900, 3, sr)
    const sous = biquad('lowpass', 80, 0.8, sr)
    const coup = impact(sr, 90, 28, 0.5)
    let p1 = 0
    let p2 = 0
    let p3 = 0
    let pb = 0
    return reverb(renderSamples(ctx, (t) => {
      const u = t / D
      const f = 62 - 14 * u
      p1 += (TAU * f) / sr
      p2 += (TAU * f * 1.335) / sr
      p3 += (TAU * f * 0.5) / sr
      pb += (TAU * 3.5) / sr
      // (le rayon tenu : il monte en 0,05 s, tient, se vide sur la dernière demi-seconde)
      const tenue = Math.min(1, t / 0.05) * (t < D - 0.6 ? 1 : Math.max(0, (D - t) / 0.6))
      const bourdon = waveshape(Math.sin(p1) + 0.6 * Math.sin(p2) + 0.8 * Math.sin(p3), 1.8) * (0.75 + 0.25 * Math.sin(pb)) * tenue
      const choeur = voile(blanc()) * 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.1))
      const gronde = sous(brun()) * 3 * tenue
      return bourdon * 0.55 + choeur + gronde * 0.4 + coup(t) * 0.9
    }), sr, 'room', 0.45)
  },
} satisfies SoundRecipe
