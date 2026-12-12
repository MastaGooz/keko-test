// L'OUVERTURE D'UN COFFRE, notre recette Lumina (Keko, 12/12 : « un son nouveau sur l'animation d'ouverture du coffre » — calé
// sur `keko/coffre.js`, une caisse militaire vue de dessus) : QUATRE SECOUSSES de métal (aux instants des secousses de
// l'animation, de plus en plus fortes), sous UN BOURDON qui monte — la lumière qui fuit de la jointure ; à 0,8 s LES PINCES
// CLAQUENT, les battants se rétractent dans UN SOUFFLE PNEUMATIQUE, et UN ACCORD DE LUMIÈRE s'ouvre (mi mineur add9, des
// cloches FM douces, un éclat d'aigus) ; à 2,9 s LA CAISSE SE DISSOUT, un scintillement qui descend. 3,5 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, layer, modal, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 3.5
const T_OPEN = 0.8
const SECOUSSES: [number, number][] = [[0.1, 0.4], [0.32, 0.62], [0.5, 0.8], [0.64, 1]]
const cloche = (t: number, f: number, debut: number, chute: number): number => {
  const u = t - debut
  if (u < 0) return 0
  const env = Math.min(1, u / 0.01) * Math.exp(-u / chute)
  return Math.sin(TAU * f * u + 0.8 * Math.exp(-u / (chute * 0.3)) * Math.sin(TAU * f * 2 * u)) * env
}
export default {
  id: 'coffre-ouverture', name: 'Ouverture d’un coffre', category: 'Sci-Fi & UI',
  tags: ['chest', 'crate', 'open', 'loot', 'reveal'], loopable: false, durationSec: D,
  params: { eclat: { label: 'Éclat', min: 0, max: 1, default: 0.6 } },
  targetRmsDbfs: -20,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const rose = noise(ctx.random, 'pink')
    let souffle = biquad('bandpass', 900, 0.9, sr)
    const air = biquad('highpass', 5000, 0.7, sr)
    const doux = biquad('lowpass', 6500, 0.7, sr)
    const corps = renderSamples(ctx, (t, i) => {
      // LE BOURDON : il monte avec la lumière qui fuit, puis se fond dans l'accord
      const fb = 70 + 50 * Math.min(1, t / T_OPEN)
      const bourdon = (Math.sin(TAU * fb * t) + 0.4 * Math.sin(TAU * fb * 2.01 * t)) * (t < T_OPEN ? 0.2 + 0.4 * (t / T_OPEN) : 0.6 * Math.exp(-(t - T_OPEN) / 0.5))
      // LE SOUFFLE PNEUMATIQUE : un bruit rose filtré qui descend, à l'ouverture
      if (i % 256 === 0) souffle = biquad('bandpass', 2400 - 1600 * Math.min(1, Math.max(0, t - T_OPEN) / 0.35), 0.9, sr)
      const pneu = t < T_OPEN ? 0 : souffle(rose()) * Math.min(1, (t - T_OPEN) / 0.01) * Math.exp(-(t - T_OPEN) / 0.22)
      // L'ACCORD DE LUMIÈRE : mi4, si4, fa♯5, sol5 — des cloches douces, l'une après l'autre
      const accord = cloche(t, 329.63, T_OPEN + 0.02, 1.1) * 0.5 + cloche(t, 493.88, T_OPEN + 0.07, 1.0) * 0.42 + cloche(t, 739.99, T_OPEN + 0.12, 0.9) * 0.32 + cloche(t, 783.99, T_OPEN + 0.18, 0.8) * 0.24
      // L'ÉCLAT : des aigus de verre, à l'ouverture
      const eclat = t < T_OPEN ? 0 : air(blanc()) * Math.exp(-(t - T_OPEN) / 0.12) * params.eclat
      // LA DISSOLUTION : un scintillement qui descend, des grains de plus en plus graves
      const u = t - 2.9
      let dissout = 0
      if (u > 0 && u < 0.55) {
        const f = 3200 - 2400 * (u / 0.55)
        dissout = Math.sin(TAU * f * u + 3 * Math.sin(TAU * 37 * u)) * (blanc() > 0.55 ? 1 : 0.2) * 0.25 * Math.sin((Math.PI * u) / 0.55)
      }
      return doux(bourdon * 0.35 + pneu * 0.9 + accord + eclat * 0.35 + dissout)
    })
    // LES SECOUSSES : un choc de métal chacune, de plus en plus fort ; LES PINCES : deux clacs à l'ouverture
    for (const [t0, s] of SECOUSSES) layer(ctx, corps, t0, 0.25, (c) => modal(c, 'metal', 180 + 40 * s, 0.09), 0.35 * s)
    layer(ctx, corps, T_OPEN - 0.01, 0.2, (c) => modal(c, 'metal', 640, 0.05), 0.45)
    layer(ctx, corps, T_OPEN + 0.03, 0.2, (c) => modal(c, 'metal', 880, 0.05), 0.35)
    return reverb(corps, sr, 'room', 0.35)
  },
} satisfies SoundRecipe
