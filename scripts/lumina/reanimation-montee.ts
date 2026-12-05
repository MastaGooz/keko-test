// LA MONTÉE EN PUISSANCE DE LA RÉANIMATION, notre recette Lumina (Keko, 05/12 : « mets-moi un son de montée en puissance »
// — voir `retour.charge`, 4 s, l'explosion après) : un ton qui monte de 80 à 640 Hz, sa quinte au-dessus, désaccordée,
// qui bat ; LE BATTEMENT ACCÉLÈRE comme les anneaux qui se referment (de 2 à 22 par seconde) ; un souffle rose dont le
// filtre s'ouvre de 300 à 5 000 Hz ; dans la dernière seconde, une aspiration aiguë qui gonfle. Tout monte jusqu'au bout,
// sans retombée : l'explosion prend la suite.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 4
export default {
  id: 'reanimation-montee', name: 'Montée de la réanimation', category: 'Sci-Fi & UI',
  tags: ['charge', 'power', 'riser', 'revive'], loopable: false, durationSec: D,
  params: { eclat: { label: 'Éclat', min: 0, max: 1, default: 0.6 } },
  targetRmsDbfs: -20,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const rose = noise(ctx.random, 'pink')
    const blanc = noise(ctx.random, 'white')
    // (le filtre du souffle se recalcule tous les 256 échantillons, sa fréquence suit la montée)
    let souffle = biquad('bandpass', 300, 1.2, sr)
    let aspire = biquad('highpass', 3000, 0.9, sr)
    let ph1 = 0
    let ph2 = 0
    let ph3 = 0
    let tic = 0
    const brut = renderSamples(ctx, (t, i) => {
      const u = Math.min(1, t / D)
      const monte = u * u
      if (i % 256 === 0) {
        souffle = biquad('bandpass', 300 + 4700 * monte, 1.2, sr)
        aspire = biquad('highpass', 3000 + 5000 * u, 0.9, sr)
      }
      const f = 80 * Math.pow(8, Math.pow(u, 1.3))
      ph1 += (TAU * f) / sr
      ph2 += (TAU * f * 1.503) / sr
      ph3 += (TAU * f * 2.01) / sr
      // (le battement : sa phase est l'intégrale d'une fréquence qui passe de 2 à 22 Hz)
      tic += (TAU * (2 + 20 * monte)) / sr
      const bat = 0.65 + 0.35 * Math.sin(tic)
      const ton = (Math.sin(ph1 + 0.6 * Math.sin(ph1 * 2)) * 0.55 + Math.sin(ph2) * 0.3 + Math.sin(ph3) * 0.15 * params.eclat) * bat
      const entree = Math.min(1, t / 0.35)
      const niveau = entree * (0.25 + 0.75 * Math.pow(u, 1.4))
      const air = souffle(rose()) * (0.15 + 0.85 * monte) * 1.4
      const fin = u > 0.75 ? Math.pow((u - 0.75) / 0.25, 2) : 0
      return (ton * 0.8 + air) * niveau + aspire(blanc()) * fin * 0.35 * params.eclat
    })
    return reverb(brut, sr, 'room', 0.35)
  },
} satisfies SoundRecipe
