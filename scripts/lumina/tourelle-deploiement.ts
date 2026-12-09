// LE DÉPLOIEMENT D'UNE TOURELLE, notre recette Lumina (Keko, 09/12 : « un truc un petit peu plus mécanique ; là, ça fait
// juste un petit clic » — voir l'événement `tourellePosee`) : la capsule TOUCHE le sol (un choc de fer sourd et quelques
// cliquetis), UN SERVO la déplie (un moteur qui monte de 150 à 420 Hz, en cinq pas) sous UN CLIQUET (des petits clics de fer qui
// ralentissent), puis LE VERROUILLAGE (deux clacs, le second plus aigu) et UN PETIT BIP de mise en marche. Les « scènes »
// de matières de Lumina (`material-scenes.ts`) font les couches ; ce fichier se recopie dans `recipes/` du clone pour
// en profiter, comme les recettes du catalogue (`rendre.ts`).
import { scene } from './_shared/material-scenes.ts'
import type { SoundRecipe } from '../engine/types.ts'

export default {
  id: 'tourelle-deploiement', name: 'Déploiement de tourelle', category: 'Sci-Fi & UI',
  tags: ['turret', 'deploy', 'servo', 'mechanical', 'latch'], loopable: false, durationSec: 0.8,
  targetRmsDbfs: -20,
  params: { intensity: { label: 'Intensité', min: 0, max: 1, default: 0.6 } },
  render(ctx, { params, seed }) {
    return scene(ctx, seed, params.intensity, [
      // (le choc au sol, et ce qui cliquette dans la capsule)
      ['contact', 'iron', 0, 0.16, 0.75, 240, 0.0015],
      ['contact', 'stone', 0.004, 0.09, 0.35, 900, 0.001],
      ['grains', 'iron', 0.02, 0.08, 0.28, 2600, 4],
      // (le servo qui déplie, et son cliquet)
      // (… EN CINQ PAS qui montent : le « motor » de Lumina retombe en 13 % de sa durée, un seul ne tenait pas)
      ['motor', 0.07, 0.1, 0.42, 150, 200, 0.012, 0.7],
      ['motor', 0.15, 0.1, 0.42, 200, 255, 0.012, 0.7],
      ['motor', 0.23, 0.1, 0.42, 255, 315, 0.012, 0.7],
      ['motor', 0.31, 0.1, 0.42, 315, 370, 0.012, 0.7],
      ['motor', 0.39, 0.09, 0.42, 370, 420, 0.012, 0.7],
      ['grains', 'iron', 0.09, 0.34, 0.32, 3200, 8],
      // (le verrouillage : deux clacs)
      ['contact', 'iron', 0.47, 0.12, 0.7, 520, 0.001],
      ['contact', 'iron', 0.53, 0.1, 0.45, 980, 0.001],
      // (le petit bip de mise en marche)
      ['tone', 0.6, 0.12, 0.14, 1320, 1760, 0.004, 0.15],
    ])
  },
} satisfies SoundRecipe
