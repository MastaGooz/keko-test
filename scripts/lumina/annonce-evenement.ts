// L'ANNONCE D'UN ÉVÉNEMENT, notre recette Lumina (Keko, 11/12 : « un son bien fait pour les événements, et un autre pour
// boss et mini-boss, deux sons différents » — voir `annonce-grand.ts`) : un appel clair et doré, qui dit « quelque chose
// commence » sans menacer. Un coup sourd qui pose le moment (un sinus qui tombe de 140 à 55 Hz), puis DEUX CLOCHES qui
// montent à la quinte (do, puis sol au-dessus), en FM douce, un scintillement aigu qui file vers le haut, une réverbération
// ample. 1,8 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 1.8
// (une cloche FM : la porteuse, une modulante à 3,5 fois, dont l'indice s'éteint plus vite que le son — le métal qui se calme)
const cloche = (t: number, f: number, debut: number, chute: number): number => {
  const u = t - debut
  if (u < 0) return 0
  const env = Math.min(1, u / 0.004) * Math.exp(-u / chute)
  const indice = 2.2 * Math.exp(-u / (chute * 0.35))
  return Math.sin(TAU * f * u + indice * Math.sin(TAU * f * 3.5 * u)) * env
}
export default {
  id: 'annonce-evenement', name: 'Annonce d’un événement', category: 'Sci-Fi & UI',
  tags: ['alert', 'event', 'chime', 'notification'], loopable: false, durationSec: D,
  params: { eclat: { label: 'Éclat', min: 0, max: 1, default: 0.6 } },
  targetRmsDbfs: -19,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    let scintille = biquad('bandpass', 4000, 2, sr)
    let phCoup = 0
    const brut = renderSamples(ctx, (t, i) => {
      // LE COUP : un sinus qui tombe, bref
      const fCoup = 55 + 85 * Math.exp(-t / 0.08)
      phCoup += (TAU * fCoup) / sr
      const coup = Math.sin(phCoup) * Math.exp(-t / 0.22) * Math.min(1, t / 0.003)
      // LES DEUX CLOCHES, à la quinte : do5 (523 Hz) puis sol5 (784 Hz) 0,16 s après, chacune doublée à l'octave, plus douce
      const c1 = cloche(t, 523.25, 0.02, 0.55) + 0.35 * cloche(t, 1046.5, 0.02, 0.35)
      const c2 = cloche(t, 783.99, 0.18, 0.75) + 0.35 * cloche(t, 1567.98, 0.18, 0.45)
      // LE SCINTILLEMENT : un souffle étroit qui file de 3 à 9 kHz pendant les cloches
      if (i % 256 === 0) scintille = biquad('bandpass', 3000 + 6000 * Math.min(1, t / 0.9), 3, sr)
      const env = t < 0.1 ? 0 : Math.min(1, (t - 0.1) / 0.15) * Math.exp(-(t - 0.1) / 0.45)
      const etoiles = scintille(blanc()) * env * params.eclat
      return coup * 0.9 + (c1 * 0.5 + c2 * 0.55) + etoiles * 0.5
    })
    return reverb(brut, sr, 'room', 0.4)
  },
} satisfies SoundRecipe
