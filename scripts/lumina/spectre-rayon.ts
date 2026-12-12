// LES TROIS PETITS RAYONS DU SPECTRE (la rafale ; d'abord « grosLaser », partagé avec le rayonneur, qui le garde). Refait le
// 12/12 (Keko : « un peu mous… un petit son de cloche bizarre qu'il faudrait enlever… plus percutant ») : la cloche, c'étaient
// trois voix tenues à la quarte qui s'éteignaient doucement sous un chœur étroit. Maintenant UN TIR SEC : un claquement, un
// zap qui plonge en 0,05 s, un coup grave dessous, un grésillement bref. 0,55 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { impact, zap } from './grands.ts'

const D = 0.55
export default {
  id: 'spectre-rayon', name: 'Le rayon du spectre', category: 'Sci-Fi & UI',
  tags: ['boss', 'beam', 'laser', 'zap'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const claque = biquad('highpass', 2500, 0.7, sr)
    const grille = biquad('bandpass', 3200, 0.9, sr)
    const doux = biquad('lowpass', 3000, 0.7, sr)
    const z = zap(sr, 1800, 160, 0.05)
    const coup = impact(sr, 190, 45, 0.14)
    return reverb(renderSamples(ctx, (t) => {
      const b = blanc()
      const crepite = ctx.random() < 0.3 ? 1 : 0.2
      const tir = doux(z(t)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.11)
      return claque(b) * Math.exp(-t / 0.006) * 0.9 + tir * 0.6 + coup(t) * 0.9 + grille(b) * crepite * Math.exp(-t / 0.16) * 0.7
    }), sr, 'room', 0.18)
  },
} satisfies SoundRecipe
