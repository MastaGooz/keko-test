// LA PUCE PRISE, notre recette Lumina (Keko, 12/12 : « un son nouveau sur le ramassage de la puce ») : une puce électronique
// irisée — UN ARPÈGE NUMÉRIQUE qui monte (mi5, sol♯5, si5, mi6, en triples croches de 45 ms), des cloches FM vives, un léger
// pépiement de données dessous ; un coup sourd au départ ; UN SCINTILLEMENT DE VERRE qui s'ouvre et s'éteint. 0,8 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 0.8
const NOTES = [659.25, 830.61, 987.77, 1318.51]
export default {
  id: 'puce-prise', name: 'Puce prise', category: 'Sci-Fi & UI',
  tags: ['pickup', 'chip', 'power-up', 'shiny', 'arpeggio'], loopable: false, durationSec: D,
  params: { scintillement: { label: 'Scintillement', min: 0, max: 1, default: 0.5 } },
  targetRmsDbfs: -20,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const verre = biquad('bandpass', 7000, 2.5, sr)
    const doux = biquad('lowpass', 9000, 0.7, sr)
    let phCoup = 0
    const brut = renderSamples(ctx, (t) => {
      // LE COUP : un petit sinus qui tombe
      phCoup += (TAU * (90 + 140 * Math.exp(-t / 0.03))) / sr
      const coup = Math.sin(phCoup) * Math.exp(-t / 0.08)
      // L'ARPÈGE : quatre cloches FM vives, toutes les 45 ms
      let arp = 0
      NOTES.forEach((f, k) => {
        const u = t - k * 0.045
        if (u < 0) return
        const env = Math.min(1, u / 0.003) * Math.exp(-u / (0.18 + 0.1 * k))
        arp += Math.sin(TAU * f * u + 1.4 * Math.exp(-u / 0.05) * Math.sin(TAU * f * 3 * u)) * env * (0.5 - 0.06 * k)
      })
      // LES DONNÉES : un pépiement carré, très bas dans le mélange, qui monte
      const data = (Math.sin(TAU * (1800 + 2600 * Math.min(1, t / 0.2)) * t) > 0 ? 1 : -1) * 0.05 * Math.exp(-t / 0.12)
      // LE VERRE : un scintillement qui s'ouvre et s'éteint
      const sc = verre(blanc()) * Math.min(1, t / 0.06) * Math.exp(-t / 0.25) * params.scintillement
      return doux(coup * 0.6 + arp + data + sc * 0.5)
    })
    return reverb(brut, sr, 'room', 0.3)
  },
} satisfies SoundRecipe
