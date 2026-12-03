// LE SOUFFLE D'UNE TEMPÊTE D'ASTÉROÏDES, notre recette Lumina (Keko, 03/12 : « une petite saccade, c'est pas vraiment un
// whoosh ») : un souffle CONTINU, sans rafale — un grondement sourd (la masse des roches) ; un souffle rose dont la couleur
// TOURNE lentement entre quatre bandes larges (350 à 2 800 Hz), leurs poids en cosinus décalés qui se relaient sans creux ; un
// sifflement aigu, très bas. Toutes les modulations font un nombre entier de tours sur la durée : la boucle se referme.
// (… EN DEUX COUCHES — Keko, 03/12 : « trop dans les graves, surtout quand il y a peu d'astéroïdes ; plus grave quand il y
// en a beaucoup ou des gros, plus léger quand c'est des petits ou peu nombreux » : `couche` 0 rend LE GRONDEMENT seul, 1
// LE SOUFFLE seul — le jeu les dose chacun ; `brut` dit leur niveau avant normalisation, pour garder leur rapport)
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, TAU } from '../repo/engine/dsp.ts'

const D = 6
export default {
  id: 'tempete-souffle-loop', name: 'Souffle de tempête d’astéroïdes', category: 'Weather & Ambience',
  tags: ['whoosh', 'rush', 'loop'], loopable: true, durationSec: D,
  params: { couleur: { label: 'Couleur', min: 0, max: 1, default: 0.5 }, couche: { label: 'Couche (0 grondement, 1 souffle)', min: 0, max: 1, default: 1 } },
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const masse = noise(ctx.random, 'brown')
    const sourd = biquad('lowpass', 220, 0.7, sr)
    const air = noise(ctx.random, 'pink')
    const bandes = [350, 700, 1400, 2800].map((hz) => biquad('bandpass', hz * (0.8 + 0.4 * params.couleur), 0.6, sr))
    const aigu = noise(ctx.random, 'white')
    const sifflet = biquad('highpass', 5000, 0.7, sr)
    return renderSamples(ctx, (t) => {
      const u = (TAU * t) / D
      const a = air()
      let s = 0
      bandes.forEach((f, k) => {
        // (chaque bande enfle et retombe à son tour : 2 tours par boucle, un quart de tour d'écart)
        const poids = 0.55 + 0.45 * Math.cos(2 * u - (k * TAU) / 4)
        s += f(a) * poids * (k === 0 ? 1.3 : 1)
      })
      // (un mouvement d'ensemble à peine sensible, un tour par boucle : ±8 %)
      const houle = 1 + 0.08 * Math.sin(u)
      const grave = sourd(masse()) * 0.7
      const leger = s * 1.6 + sifflet(aigu()) * 0.03
      return (params.couche < 0.5 ? grave : leger) * houle
    })
  },
} satisfies SoundRecipe
