// LE VROMBISSEMENT DU RAYON DE LA BALISE, notre recette Lumina (Keko, 03/12 : « un léger vrombissement du laser en plus de
// ce qu'on a déjà ») : un bourdon grave sous le grésillement et l'arc — deux voix à la quinte (110 et 165 Hz) en dents de
// scie adoucies (cinq harmoniques), une troisième à l'octave à peine désaccordée qui bat ; un passe-bas à 900 Hz ; il
// VROMBIT, un battement de 6 par seconde (±25 %) et une ondulation lente. Toutes les fréquences et modulations font un nombre
// entier de tours sur les 4 s : la boucle se referme.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, renderSamples, TAU } from '../repo/engine/dsp.ts'

const D = 4
// (une dent de scie adoucie : ses cinq premiers harmoniques)
const scie = (ph: number): number => Math.sin(ph) + Math.sin(2 * ph) / 2 + Math.sin(3 * ph) / 3 + Math.sin(4 * ph) / 4 + Math.sin(5 * ph) / 5
export default {
  id: 'rayon-vrombissement-loop', name: 'Vrombissement du rayon', category: 'Sci-Fi & UI',
  tags: ['laser', 'hum', 'drone', 'loop'], loopable: true, durationSec: D,
  params: { grave: { label: 'Grave', min: 0, max: 1, default: 0.5 } },
  render(ctx) {
    const sr = ctx.sampleRate
    const doux = biquad('lowpass', 900, 0.7, sr)
    return renderSamples(ctx, (t) => {
      const u = (TAU * t) / D
      // (110 Hz = 440 tours sur 4 s ; 165 = 660 ; 220,25 ≈ 881 tours : l'octave qui bat d'un quart de hertz)
      const s = scie(440 * u) * 0.6 + scie(660 * u) * 0.35 + Math.sin(881 * u) * 0.25
      const vrombit = 1 + 0.25 * Math.sin(24 * u) + 0.1 * Math.sin(3 * u + 0.7)
      return doux(s) * vrombit
    })
  },
} satisfies SoundRecipe
