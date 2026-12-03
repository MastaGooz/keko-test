// REND UNE DE NOS RECETTES LUMINA EN WAV (voir `tempete-souffle.ts`) — hors du build : ce dossier se recopie à côté d'un
// clone de Lumina SFX nommé `repo` (github.com/LuminaBench/lumina-sfx), puis
// node --experimental-strip-types rendre.ts ./tempete-souffle.ts sortie.wav [graine]
import { renderSound } from '../repo/engine/render.ts'
import { encodeWav } from '../repo/engine/wav.ts'
import { writeFileSync } from 'node:fs'
const [fichier, sortie, graine] = process.argv.slice(2)
const recette = (await import(new URL(fichier, import.meta.url).href)).default
const s = renderSound(recette, { seed: Number(graine ?? 104729) })
writeFileSync(sortie, Buffer.from(encodeWav(s)))
console.log(sortie, s.length)
