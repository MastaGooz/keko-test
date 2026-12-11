// L'ANNONCE D'UN ÉVÉNEMENT, notre recette Lumina (Keko, 11/12 : « un son bien fait pour les événements, et un autre pour
// boss et mini-boss, deux sons différents » — voir `annonce-grand.ts`) : un appel doré, qui dit « quelque chose commence »
// sans menacer. PLUS GRAVE ET PLUS DOUX (Keko : « trop criard et aigu » — d'abord do5 / sol5, FM vive, doublées à l'octave,
// un scintillement de 3 à 9 kHz) : un coup sourd (un sinus qui tombe de 120 à 48 Hz), puis DEUX CLOCHES CHAUDES à la quinte,
// do4 puis sol4, en FM à peine teintée, sans octave ; un souffle d'air bas qui monte doucement ; le tout sous un passe-bas
// à 2 800 Hz ; une réverbération ample. 1,8 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 1.8
// (une cloche FM douce : la porteuse, une modulante à 2 fois — un timbre de vibraphone plus que de métal —, dont l'indice
// s'éteint vite)
const cloche = (t: number, f: number, debut: number, chute: number): number => {
  const u = t - debut
  if (u < 0) return 0
  const env = Math.min(1, u / 0.008) * Math.exp(-u / chute)
  const indice = 0.9 * Math.exp(-u / (chute * 0.3))
  return Math.sin(TAU * f * u + indice * Math.sin(TAU * f * 2 * u)) * env
}
export default {
  id: 'annonce-evenement', name: 'Annonce d’un événement', category: 'Sci-Fi & UI',
  tags: ['alert', 'event', 'chime', 'notification'], loopable: false, durationSec: D,
  params: { air: { label: 'Air', min: 0, max: 1, default: 0.5 } },
  targetRmsDbfs: -20,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const rose = noise(ctx.random, 'pink')
    const doux = biquad('lowpass', 2800, 0.7, sr)
    let souffle = biquad('bandpass', 600, 1.4, sr)
    let phCoup = 0
    const brut = renderSamples(ctx, (t, i) => {
      // LE COUP : un sinus qui tombe, bref
      const fCoup = 48 + 72 * Math.exp(-t / 0.09)
      phCoup += (TAU * fCoup) / sr
      const coup = Math.sin(phCoup) * Math.exp(-t / 0.25) * Math.min(1, t / 0.004)
      // LES DEUX CLOCHES, à la quinte : do4 (261,6 Hz) puis sol4 (392 Hz) 0,18 s après
      const c1 = cloche(t, 261.63, 0.03, 0.6)
      const c2 = cloche(t, 392.0, 0.21, 0.8)
      // L'AIR : un souffle rose qui monte de 600 à 1 600 Hz pendant les cloches
      if (i % 256 === 0) souffle = biquad('bandpass', 600 + 1000 * Math.min(1, t / 1), 1.4, sr)
      const env = t < 0.1 ? 0 : Math.min(1, (t - 0.1) / 0.25) * Math.exp(-(t - 0.1) / 0.5)
      const air = souffle(rose()) * env * params.air
      return doux(coup * 0.9 + c1 * 0.55 + c2 * 0.6 + air * 0.6)
    })
    return reverb(brut, sr, 'room', 0.4)
  },
} satisfies SoundRecipe
