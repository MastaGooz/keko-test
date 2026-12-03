// REND UNE DE NOS RECETTES LUMINA EN WAV (voir `tempete-souffle.ts`) — hors du build : ce dossier se recopie à côté d'un
// clone de Lumina SFX nommé `repo` (github.com/LuminaBench/lumina-sfx), puis
// node --experimental-strip-types rendre.ts ./tempete-souffle.ts sortie.wav [graine]
import { renderSound } from '../repo/engine/render.ts'
import { encodeWav } from '../repo/engine/wav.ts'
import { writeFileSync } from 'node:fs'
const [fichier, sortie, graine, ...reglages] = process.argv.slice(2)
const recette = (await import(new URL(fichier, import.meta.url).href)).default
// (`nom=valeur` : un paramètre de la recette)
const params = Object.fromEntries(reglages.map((r) => r.split('=')).map(([k, v]) => [k, Number(v)]))
const s = renderSound(recette, { seed: Number(graine ?? 104729), params })
// (son niveau AVANT la normalisation de Lumina : les couches d'un même son gardent ainsi leur rapport)
const brut = recette.render({ sampleRate: 44100, frames: 44100 * recette.durationSec, random: (() => { let a = 1; return () => ((a = (a * 16807) % 2147483647) / 2147483647) })() }, { seed: 1, params: { ...Object.fromEntries(Object.entries(recette.params).map(([k, p]) => [k, p.default])), ...params } })
console.log('brut, rms', Math.sqrt(brut.reduce((n, x) => n + x * x, 0) / brut.length).toFixed(4))
writeFileSync(sortie, Buffer.from(encodeWav(s)))
console.log(sortie, s.length)
