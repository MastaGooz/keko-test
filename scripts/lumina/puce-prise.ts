// LA PUCE PRISE, notre recette Lumina (Keko, 12/12 : « un son nouveau sur le ramassage de la puce ») : une puce électronique
// irisée — UN ARPÈGE NUMÉRIQUE qui monte (mi4, sol♯4, si4, mi5, en triples croches de 45 ms), des cloches FM rondes, un léger
// pépiement de données dessous ; un coup sourd au départ ; UN SCINTILLEMENT qui s'ouvre et s'éteint. 0,8 s. UNE OCTAVE PLUS BAS
// ET PLUS ROND (Keko, 12/12 : « trop aigu » — d'abord mi5 à mi6, la modulante à trois fois, le verre à 7 kHz sous 9 kHz).
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 0.8
const NOTES = [329.63, 415.3, 493.88, 659.25]
export default {
  id: 'puce-prise', name: 'Puce prise', category: 'Sci-Fi & UI',
  tags: ['pickup', 'chip', 'power-up', 'shiny', 'arpeggio'], loopable: false, durationSec: D,
  params: { scintillement: { label: 'Scintillement', min: 0, max: 1, default: 0.5 } },
  targetRmsDbfs: -20,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const verre = biquad('bandpass', 2800, 2.5, sr)
    const doux = biquad('lowpass', 3800, 0.7, sr)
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
        arp += Math.sin(TAU * f * u + 1.0 * Math.exp(-u / 0.05) * Math.sin(TAU * f * 2 * u)) * env * (0.5 - 0.06 * k)
      })
      // LES DONNÉES : un pépiement carré, très bas dans le mélange, qui monte
      const data = (Math.sin(TAU * (600 + 800 * Math.min(1, t / 0.2)) * t) > 0 ? 1 : -1) * 0.03 * Math.exp(-t / 0.12)
      // LE VERRE : un scintillement qui s'ouvre et s'éteint
      const sc = verre(blanc()) * Math.min(1, t / 0.06) * Math.exp(-t / 0.25) * params.scintillement
      return doux(coup * 0.7 + arp + data + sc * 0.3)
    })
    return reverb(brut, sr, 'room', 0.3)
  },
} satisfies SoundRecipe
