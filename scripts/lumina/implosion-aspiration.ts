// L'ASPIRATION DE L'IMPLOSION, notre recette Lumina (Keko, 08/12 : « fais le son d'implosion » — voir `Arme.implosion` :
// pendant les 0,3 dernières secondes de sa cloche, l'obus aspire les ennemis vers son point de chute, puis il explose) :
// UN SOUFFLE À L'ENVERS, qui enfle au lieu de retomber — un bruit rose dans un passe-bande qui monte de 400 à 3 200 Hz ;
// dessous, UN GRAVE QUI SE CREUSE, un ton qui descend de 160 à 55 Hz (l'air tiré vers le centre) ; tout gonfle jusqu'au
// bout et S'ARRÊTE NET, sans retombée ni réverbération : l'explosion de l'obus prend la suite.
import type { SoundRecipe } from '../repo/engine/types.ts'
import { biquad, noise, renderSamples, TAU } from '../repo/engine/dsp.ts'

// (0,3 s : la durée de l'implosion, `Arme.implosion.duree` — il s'arrête quand l'obus explose)
const D = 0.3
export default {
  id: 'implosion-aspiration', name: 'Aspiration de l’implosion', category: 'Sci-Fi & UI',
  tags: ['implosion', 'suck', 'reverse', 'whoosh'], loopable: false, durationSec: D,
  params: { grave: { label: 'Grave', min: 0, max: 1, default: 0.6 } },
  targetRmsDbfs: -18,
  // (le son commence presque muet : le moteur ne doit pas le recaler sur sa première attaque, il garderait la fin pour du
  // silence)
  immediateOnset: false,
  render(ctx, { params }) {
    const sr = ctx.sampleRate
    const rose = noise(ctx.random, 'pink')
    // (le filtre du souffle se recalcule tous les 64 échantillons : sa fréquence suit l'aspiration)
    let souffle = biquad('bandpass', 400, 1.4, sr)
    let ph = 0
    return renderSamples(ctx, (t, i) => {
      const u = Math.min(1, t / D)
      if (i % 64 === 0) souffle = biquad('bandpass', 400 * Math.pow(8, u * u), 1.4, sr)
      // (l'enveloppe à l'envers : presque rien au départ, tout à la fin ; une attaque de 10 ms, une fin coupée en 4 ms)
      const enfle = Math.pow(u, 2.2)
      const entree = Math.min(1, t / 0.01)
      const coupe = Math.min(1, (D - t) / 0.004)
      const f = 160 * Math.pow(55 / 160, u)
      ph += (TAU * f) / sr
      const creux = (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * params.grave * (0.3 + 0.7 * u)
      return (souffle(rose()) * 2.2 * enfle + creux * 0.45 * enfle) * entree * coupe
    })
  },
} satisfies SoundRecipe
