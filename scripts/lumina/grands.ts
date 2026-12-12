// LES BRIQUES DES SONS DES GRANDS — mini-boss et boss (Keko, 11/12 : « rework les sons des mini-boss et du boss avec Lumina,
// des sons pour leurs différentes attaques, et le son du boss quand il spawn, un cri sur la durée ») : une GORGE (deux dents
// de scie désaccordées, rugueuses — un battement de 25 à 40 Hz qui fait la râpe d'une voix de bête —, saturées, sous un
// filtre formant), un SOUFFLE (du bruit filtré qui balaie), un IMPACT (un sinus qui tombe). Chaque recette les dose.
import { biquad, TAU, waveshape } from '../repo/engine/dsp.ts'

/** Une gorge de bête : à chaque échantillon, sa hauteur `f` et l'ouverture de son filtre `ouvre` (0 → 1) ; `rape`, la rugosité. */
export function gorge(sr: number, rape = 0.7): (f: number, ouvre: number) => number {
  let pa = 0
  let pb = 0
  let pr = 0
  let filtre = biquad('lowpass', 400, 3, sr)
  let n = 0
  return (f, ouvre) => {
    pa = (pa + f / sr) % 1
    pb = (pb + (f * 1.013) / sr) % 1
    pr += (TAU * (25 + 15 * ouvre)) / sr
    if (n++ % 128 === 0) filtre = biquad('lowpass', 250 + 1900 * ouvre, 3.5, sr)
    const voix = pa * 2 - 1 + (pb * 2 - 1) * 0.8 + Math.sin(TAU * pa * 0.5) * 0.6
    const rugueux = 1 - rape + rape * (0.5 + 0.5 * Math.sin(pr))
    return waveshape(filtre(voix) * rugueux * 1.6, 2.4)
  }
}
/** Un souffle : du bruit sous un passe-bande qu'on déplace (`f` en Hz). */
export function souffle(sr: number, q = 1.2): (x: number, f: number) => number {
  let filtre = biquad('bandpass', 500, q, sr)
  let n = 0
  return (x, f) => {
    if (n++ % 128 === 0) filtre = biquad('bandpass', f, q, sr)
    return filtre(x)
  }
}
/** Un impact : un sinus qui tombe de `haut` à `bas` Hz et s'éteint en `chute` s ; `t` < 0, rien. */
export function impact(sr: number, haut: number, bas: number, chute: number): (t: number) => number {
  let ph = 0
  return (t) => {
    if (t < 0) return 0
    ph += (TAU * (bas + (haut - bas) * Math.exp(-t / (chute * 0.3)))) / sr
    return Math.sin(ph) * Math.exp(-t / chute) * Math.min(1, t / 0.003)
  }
}
/**
 * Un ZAP de laser (Keko, 12/12 : « les lasers des grands sont un peu mous… plus percutant ») : deux dents de scie désaccordées
 * qui plongent de `haut` à `bas` Hz en `plonge` s, saturées — pas de sinus qui sonne et s'éteint : c'était la petite cloche.
 */
export function zap(sr: number, haut: number, bas: number, plonge: number): (t: number) => number {
  let pa = 0
  let pb = 0
  return (t) => {
    const f = bas + (haut - bas) * Math.exp(-t / plonge)
    pa = (pa + f / sr) % 1
    pb = (pb + (f * 1.02) / sr) % 1
    return waveshape((pa * 2 - 1 + (pb * 2 - 1) * 0.8) * 1.2, 2.5)
  }
}
