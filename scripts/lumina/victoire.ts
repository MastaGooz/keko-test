// LA VICTOIRE, notre recette Lumina (Keko, 14/12 : « une petite animation du texte de victoire avec un son différent ; là, on
// a encore le son du game over ») — calée sur le titre de la fin, qui frappe à 0,35 s : UNE MONTÉE de cuivres doux (do5, mi5,
// sol5, en croches de 90 ms, une par lettre qui tombe), puis À LA FRAPPE un coup de timbale et UN ACCORD DE DO MAJEUR plein
// (do3, do4, mi4, sol4, do5 — des cuivres : des partiels harmoniques qui s'ouvrent, un léger vibrato), sous une pluie de
// scintillements ; à 0,95 s, deux cloches qui répondent (sol5, do6). 2,8 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb, TAU } from '../repo/engine/dsp.ts'

const D = 2.8
const FRAPPE = 0.35
const MONTEE = [523.25, 659.25, 783.99]
const ACCORD = [130.81, 261.63, 329.63, 392.0, 523.25]
// (un cuivre : des partiels harmoniques, les aigus s'ouvrent avec l'attaque ; `ouvre` en secondes)
const cuivre = (t: number, f: number, debut: number, attaque: number, chute: number, ouvre: number): number => {
  const u = t - debut
  if (u < 0) return 0
  const env = Math.min(1, u / attaque) * Math.exp(-u / chute)
  const brillance = Math.min(1, u / ouvre)
  const vib = 1 + 0.004 * Math.sin(TAU * 5.5 * u) * Math.min(1, u / 0.3)
  let s = 0
  for (let h = 1; h <= 6; h++) s += (Math.sin(TAU * f * h * vib * u) / h) * (h === 1 ? 1 : brillance * Math.pow(0.75, h - 2))
  return s * env
}
const cloche = (t: number, f: number, debut: number, chute: number): number => {
  const u = t - debut
  if (u < 0) return 0
  const env = Math.min(1, u / 0.004) * Math.exp(-u / chute)
  return Math.sin(TAU * f * u + 0.9 * Math.exp(-u / (chute * 0.3)) * Math.sin(TAU * f * 2 * u)) * env
}
export default {
  id: 'victoire', name: 'Victoire', category: 'Sci-Fi & UI',
  tags: ['victory', 'win', 'fanfare', 'success', 'triumph'], loopable: false, durationSec: D,
  params: { scintillement: { label: 'Scintillement', min: 0, max: 1, default: 0.5 } },
  targetRmsDbfs: -18,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const blanc = noise(ctx.random, 'white')
    const brillant = biquad('bandpass', 6500, 1.2, sr)
    const doux = biquad('lowpass', 7000, 0.7, sr)
    let phTimbale = 0
    const brut = renderSamples(ctx, (t) => {
      // LA MONTÉE : trois notes de cuivre courtes, une par lettre
      let montee = 0
      MONTEE.forEach((f, k) => (montee += cuivre(t, f, 0.05 + k * 0.09, 0.012, 0.16, 0.04) * 0.32))
      // LA TIMBALE, à la frappe : un sinus grave qui tombe un peu, avec sa peau
      let timbale = 0
      if (t >= FRAPPE) {
        const u = t - FRAPPE
        phTimbale += (TAU * (98 + 40 * Math.exp(-u / 0.05))) / sr
        timbale = Math.sin(phTimbale) * Math.exp(-u / 0.45)
      }
      // L'ACCORD, à la frappe : les cuivres pleins, qui tiennent puis s'éteignent
      let accord = 0
      ACCORD.forEach((f, k) => (accord += cuivre(t, f, FRAPPE + k * 0.008, 0.035, 0.9 + 0.15 * k, 0.12) * (k === 0 ? 0.3 : 0.22)))
      // LES DEUX CLOCHES qui répondent
      const cloches = cloche(t, 783.99, 0.95, 0.7) * 0.22 + cloche(t, 1046.5, 1.08, 0.9) * 0.2
      // LES SCINTILLEMENTS : des grains d'aigus, denses à la frappe, qui s'espacent
      const u = t - FRAPPE
      const pluie = u < 0 ? 0 : brillant(blanc()) * (blanc() > 0.2 + 0.7 * Math.min(1, u / 1.4) ? 1 : 0) * Math.exp(-u / 0.8) * params.scintillement
      return doux(montee + timbale * 0.55 + accord + cloches + pluie * 0.5)
    })
    return reverb(brut, sr, 'outdoor', 0.3)
  },
} satisfies SoundRecipe
