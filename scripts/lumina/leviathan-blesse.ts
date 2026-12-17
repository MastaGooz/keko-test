// LE CRI DU LÉVIATHAN BLESSÉ (Keko, 17/12 : « quand on détruit un segment du boss, qu'il fasse un petit cri et qu'il vibre, un
// petit feedback un peu juicy ») : un glapissement court, de douleur — la gorge du cri de sa sortie (`leviathan-cri.ts`),
// plus haute, qui jaillit d'un coup, monte d'une quinte, se brise en tremblant et retombe —, sur le craquement de l'anneau
// qui casse : un impact grave et un éclat de bruit sec. 1,1 s.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, reverb } from '../repo/engine/dsp.ts'
import { gorge, impact, souffle } from './grands.ts'

const D = 1.1
export default {
  id: 'leviathan-blesse', name: 'Le Léviathan blessé', category: 'Creatures',
  tags: ['boss', 'hurt', 'yelp', 'monster', 'pain'], loopable: false, durationSec: D, params: {}, targetRmsDbfs: -16,
  render(ctx) {
    const sr = ctx.sampleRate
    const g1 = gorge(sr, 0.8)
    const g2 = gorge(sr, 0.9)
    const s = souffle(sr, 1.4)
    const choc = impact(sr, 160, 45, 0.25)
    const rose = noise(ctx.random, 'pink')
    const blanc = noise(ctx.random, 'white')
    const sec = biquad('highpass', 1800, 0.7, sr)
    return reverb(renderSamples(ctx, (t) => {
      // (la voix : elle jaillit en 40 ms, tient, se brise après 0,25 s et s'éteint vers 0,8 s)
      const k = Math.min(1, t / 0.04) * (t < 0.25 ? 1 : Math.exp(-(t - 0.25) / 0.22))
      // (la hauteur : 120 Hz qui monte d'une quinte en 0,12 s, tremble, puis retombe sous le départ)
      const f = (t < 0.12 ? 120 + 60 * (t / 0.12) : 180 - 90 * Math.min(1, (t - 0.12) / 0.7)) * (1 + 0.04 * Math.sin(t * 70))
      const v1 = g1(f, Math.min(1, 0.45 + 0.6 * k))
      const v2 = g2(f * 1.5, Math.min(1, 0.3 + 0.6 * k))
      const haleine = s(rose(), 900 + 1600 * k) * k * 0.5
      // (l'anneau qui casse : un coup grave, un éclat sec de 60 ms)
      const casse = choc(t) * 0.9 + sec(blanc()) * Math.exp(-t / 0.03) * 0.6
      return (v1 * 0.55 + v2 * 0.35) * k + haleine + casse
    }), sr, 'room', 0.3)
  },
} satisfies SoundRecipe
