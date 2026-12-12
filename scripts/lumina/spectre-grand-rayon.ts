// LE GRAND RAYON DU SPECTRE (Keko, 11/12 : « pas le même bruit que les trois petits » ; 12/12 : « un peu mou… plus
// percutant », sous un tremblement de l'écran) : UNE DÉFLAGRATION puis LE RAYON TENU — un claquement large, un zap qui plonge
// de très haut, un gros coup sub ; puis un bourdon d'énergie rugueux (dents de scie graves qui grésillent à 24 Hz, rien qui
// sonne en cloche) et du crépitement, qui tiennent le temps du rayon et se coupent vite. 1,5 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, waveshape } from '../repo/engine/dsp.ts'
import { impact, zap } from './grands.ts'

const D = 1.5
export default {
  id: 'spectre-grand-rayon', name: 'Le grand rayon du spectre', category: 'Sci-Fi & UI',
  tags: ['boss', 'beam', 'laser', 'heavy'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -15,
  render(ctx) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const claque = biquad('highpass', 1800, 0.7, sr)
    const grille = biquad('bandpass', 2600, 0.8, sr)
    const corps = biquad('lowpass', 1400, 0.9, sr)
    const doux = biquad('lowpass', 2600, 0.7, sr)
    const z = zap(sr, 2400, 110, 0.07)
    const bourdon = zap(sr, 58, 58, 1)
    const bourdon2 = zap(sr, 87, 87, 1)
    const coup = impact(sr, 160, 32, 0.4)
    return reverb(renderSamples(ctx, (t) => {
      const b = blanc()
      const tenue = Math.min(1, t / 0.04) * (t < 1 ? 1 : Math.max(0, 1 - (t - 1) / 0.4))
      const crepite = ctx.random() < 0.25 ? 1 : 0.15
      const vibre = 0.7 + 0.3 * Math.sign(Math.sin(t * 24 * 2 * Math.PI))
      const rayon = corps(bourdon(t) + bourdon2(t) * 0.6) * vibre * tenue
      const tir = doux(z(t)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.18)
      return waveshape(claque(b) * Math.exp(-t / 0.01) * 1.1 + tir * 0.7 + coup(t) * 1.5 + rayon * 0.22 + grille(b) * crepite * tenue * 0.2, 1.2)
    }), sr, 'room', 0.25)
  },
} satisfies SoundRecipe
