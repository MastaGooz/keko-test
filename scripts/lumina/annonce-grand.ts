// L'ANNONCE D'UN GRAND — MINI-BOSS OU BOSS —, notre recette Lumina (Keko, 11/12 : « un autre son bien fait pour boss et
// mini-boss », différent de celui des événements, `annonce-evenement.ts`) : une menace qui arrive. UN IMPACT PROFOND (un
// sinus qui tombe de 90 à 28 Hz, sous un claquement de bruit), puis UN CUIVRE GRAVE DISSONANT qui enfle — deux dents de scie
// à un demi-ton (la1 et si♭1), saturées, sous un passe-bas qui s'ouvre puis se referme —, un grondement de bruit brun dessous,
// et une queue de réverbération. 2,6 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU, waveshape } from '../repo/engine/dsp.ts'

const D = 2.6
export default {
  id: 'annonce-grand', name: 'Annonce d’un grand', category: 'Sci-Fi & UI',
  tags: ['boss', 'alert', 'threat', 'impact', 'brass'], loopable: false, durationSec: D,
  params: { menace: { label: 'Menace', min: 0, max: 1, default: 0.7 } },
  targetRmsDbfs: -17,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const brun = noise(ctx.random, 'brown')
    const claque = biquad('lowpass', 1800, 0.7, sr)
    const sous = biquad('lowpass', 160, 0.8, sr)
    let cuivre = biquad('lowpass', 300, 2.5, sr)
    let ph = 0
    let pa = 0
    let pb = 0
    const brut = renderSamples(ctx, (t, i) => {
      // L'IMPACT
      ph += (TAU * (28 + 62 * Math.exp(-t / 0.18))) / sr
      const impact = Math.sin(ph) * Math.exp(-t / 0.6) * Math.min(1, t / 0.002) + claque(blanc()) * Math.exp(-t / 0.05) * 0.8
      // LE CUIVRE : la1 (55 Hz) et si♭1 (58,3 Hz), le demi-ton qui grince ; il enfle de 0,1 à 0,9 s, tient, s'éteint
      pa = (pa + 55 / sr) % 1
      pb = (pb + 58.27 / sr) % 1
      const scie = (pa * 2 - 1) + (pb * 2 - 1) * 0.85 + Math.sin(TAU * pa * 2) * 0.4
      const ouvre = t < 0.9 ? Math.max(0, (t - 0.1) / 0.8) : Math.exp(-(t - 0.9) / 0.9)
      if (i % 256 === 0) cuivre = biquad('lowpass', 200 + 1600 * ouvre * (0.6 + 0.4 * params.menace), 2.5, sr)
      const env = t < 0.1 ? 0 : Math.min(1, (t - 0.1) / 0.5) * (t < 1.2 ? 1 : Math.exp(-(t - 1.2) / 0.55))
      const corne = waveshape(cuivre(scie) * 1.4, 1.8 + 2 * params.menace) * env
      // LE GRONDEMENT : du bruit brun sous 160 Hz, qui suit le cuivre
      const gronde = sous(brun()) * 3 * (0.3 + 0.7 * env)
      return impact * 1.1 + corne * 0.55 + gronde * 0.5
    })
    return reverb(brut, sr, 'room', 0.3)
  },
} satisfies SoundRecipe
