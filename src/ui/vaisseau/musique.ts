/**
 * LA MUSIQUE DU HANGAR (Keko, 12/12 : « commence par une petite musique pour le hangar, tu as champ libre sur le style ») :
 * composée ici, note par note, et calculée d'un bloc dans un Worker (`musique.worker.ts`) — sans DOM, sans fichier.
 *
 * PLUS SF QUE FANTASY (Keko, 12/12 : « un peu trop fantasy et pas assez SF ») : une ambiance de film de science-fiction
 * des années 80, lente, en ré mineur, à 84 battements par minute, seize mesures (45,7 s) qui bouclent : quatre accords de
 * deux mesures, joués deux fois — Ré m9, Si♭ maj7, Sol m9, LA MAJEUR (froid, la tension avant chaque retour).
 * - mesures 1 à 8 : la nappe sombre, une sous-basse au premier temps, LE SÉQUENCEUR — une basse en doubles croches sous un
 *   filtre résonant qui balaie d'un seul souffle sur la boucle —, et de petits bips d'ordinateur en écho ; les charlestons
 *   à partir de la cinquième ;
 * - mesures 9 à 16 : la grosse caisse et une mélodie de longues notes, une scie dont le filtre s'ouvre lentement, puis tout
 *   retombe à la boucle — un souffle.
 * (D'abord une synthwave plus chaude : un arpège pincé, une voix douce, et La m7 au bout.)
 * La réverbération déborde de la fin : sa queue est reportée sur le début, la boucle ne se voit pas.
 */
export type Stereo = { g: Float32Array; d: Float32Array }

const TAU = Math.PI * 2
const BPM = 84
const TEMPS = 60 / BPM
const MESURE = 4 * TEMPS
const MESURES = 16
/** La durée de la boucle, en secondes. */
export const DUREE_DE_LA_BOUCLE = MESURES * MESURE

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

/** Les quatre accords (en notes MIDI), deux mesures chacun : la basse, puis la nappe. */
const ACCORDS: { basse: number; nappe: number[] }[] = [
  { basse: 38, nappe: [50, 53, 57, 60, 64] }, // Ré m9 : ré fa la do mi
  { basse: 34, nappe: [50, 53, 57, 58, 62] }, // Si♭ maj7 : (si♭) ré fa la — la nappe garde le ré
  // (PLUS SOMBRE — Keko, 12/12 : « une ambiance plus sombre, mais pas trop » : la seconde moitié de la grille passe en mineur ;
  // d'abord Fa maj7 et Do sus2)
  { basse: 31, nappe: [50, 53, 55, 57, 58] }, // Sol m9 : ré fa sol la si♭
  // (… ET LE DERNIER EN LA MAJEUR — Keko, 12/12 : « pas assez SF » : d'abord La m7)
  { basse: 33, nappe: [49, 52, 57, 61, 64] }, // La : do♯ mi la do♯ mi
]
const accordDe = (mesure: number): (typeof ACCORDS)[number] => ACCORDS[Math.floor(mesure / 2) % 4]

/** La mélodie des mesures 9 à 16, de longues notes : [mesure (0 = la première), temps, note MIDI, durée en temps]. */
const MELODIE: [number, number, number, number][] = [
  [8, 0, 69, 3], [8, 3, 72, 1], [9, 0, 74, 4],
  [10, 0, 77, 3], [10, 3, 76, 1], [11, 0, 74, 4],
  [12, 0, 70, 3], [12, 3, 74, 1], [13, 0, 79, 4],
  [14, 0, 76, 3], [14, 3, 73, 1], [15, 0, 76, 4],
]

/** Un hasard seedé (mulberry32) : la même musique à chaque calcul. */
function hasard(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * SANS GRÉSILLEMENT (Keko, 12/12 : « des petits crépitements bizarres, comme une enceinte qui grésille ») : une scie ou une
 * impulsion calculée telle quelle saute d'un coup à chaque période, et ce saut replie des aigus parasites dans l'audible.
 * La correction PolyBLEP arrondit chaque saut sur un échantillon de part et d'autre : `t` la phase (0 à 1), `dt` son pas.
 */
function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const u = t / dt
    return u + u - u * u - 1
  }
  if (t > 1 - dt) {
    const u = (t - 1) / dt
    return u * u + u + u + 1
  }
  return 0
}
const scie = (phase: number, dt: number): number => 2 * phase - 1 - polyBlep(phase, dt)
/** Une impulsion de rapport cyclique `rc`, entre −1 et 1, aux deux sauts arrondis. */
const impulsion = (phase: number, dt: number, rc: number): number => (phase < rc ? 1 : -1) + polyBlep(phase, dt) - polyBlep((phase + 1 - rc) % 1, dt)

/** Ajoute `x` à la piste à l'instant `t0`, placé entre gauche (−1) et droite (1) ; ce qui dépasse la fin repart du début. */
function poser(g: Float32Array, d: Float32Array, x: Float32Array, i0: number, niveau: number, pan: number): void {
  const angle = ((pan + 1) * Math.PI) / 4
  const kg = Math.cos(angle) * niveau
  const kd = Math.sin(angle) * niveau
  const n = g.length
  // (… ET LA FIN DE CHAQUE NOTE FONDUE SUR 480 ÉCHANTILLONS, 10 MS : aucune n'est plus coupée net — la grosse caisse
  // s'arrêtait à 6 % de sa force, un clic)
  const fondu = Math.min(480, x.length)
  for (let i = 0; i < x.length; i++) {
    const j = (i0 + i) % n
    const reste = x.length - i
    const k = reste < fondu ? 0.5 - 0.5 * Math.cos((Math.PI * reste) / fondu) : 1
    g[j] += x[i] * kg * k
    d[j] += x[i] * kd * k
  }
}

/** La nappe : trois scies désaccordées, deux passe-bas en cascade dont la coupure respire avec la boucle. */
function nappe(sr: number, f: number, duree: number, t0: number, alea: () => number, boucle = DUREE_DE_LA_BOUCLE, base = 520, ampleur = 320): Float32Array {
  const lache = 1.6
  const n = Math.round((duree + lache) * sr)
  const x = new Float32Array(n)
  const desaccords = [-0.006, 0, 0.0065]
  const phases = desaccords.map(() => alea())
  let y1 = 0
  let y2 = 0
  let a = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    let s = 0
    for (let k = 0; k < 3; k++) {
      const dt = (f * (1 + desaccords[k])) / sr
      phases[k] += dt
      phases[k] -= Math.floor(phases[k])
      s += scie(phases[k], dt)
    }
    // (la coupure suit le temps de la boucle, pas celui de la note : elle respire d'un seul souffle sur les seize mesures)
    if ((i & 31) === 0) {
      const tb = (t0 + t) / boucle
      a = 1 - Math.exp((-TAU * (base + ampleur * (0.5 - 0.5 * Math.cos(TAU * tb * 2)))) / sr)
    }
    y1 += a * (s / 3 - y1)
    y2 += a * (y1 - y2)
    const montee = Math.min(1, t / 0.9)
    const fin = t < duree ? 1 : Math.exp((-4.6 * (t - duree)) / lache)
    x[i] = y2 * montee * montee * fin
  }
  return x
}

/** L'arpège : une impulsion à 25 %, pincée, sous un passe-bas (`eclat` : ce que l'attaque ouvre au-dessus de `base`). */
function pincee(sr: number, f: number, base = 700, eclat = 1800, declin = 0.16): Float32Array {
  const n = Math.round(0.6 * sr)
  const x = new Float32Array(n)
  let phase = 0
  let y = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    phase += f / sr
    phase -= Math.floor(phase)
    const s = 0.66 * impulsion(phase, f / sr, 0.25) + 0.33
    const coupure = base + eclat * Math.exp(-t / 0.08)
    y += (1 - Math.exp((-TAU * coupure) / sr)) * (s - y)
    x[i] = y * Math.min(1, t / 0.003) * Math.exp(-t / declin)
  }
  return x
}

/**
 * Un filtre d'état variable (Chamberlin), passe-bas résonant : `coupure` en Hz, `resonance` de 0 (aucune) à 1 (au bord de
 * l'auto-oscillation). Rend une fonction qui filtre un échantillon.
 */
function filtreResonant(sr: number): (x: number, coupure: number, resonance: number) => number {
  let bas = 0
  let bande = 0
  return (x, coupure, resonance) => {
    const f = 2 * Math.sin((Math.PI * Math.min(coupure, sr / 7)) / sr)
    const q = 2 - 1.85 * resonance
    // (deux demi-pas : stable plus haut)
    for (let k = 0; k < 2; k++) {
      bas += (f / 2) * bande
      const haut = x - bas - q * bande
      bande += (f / 2) * haut
    }
    return bas
  }
}

/** LE SÉQUENCEUR : une scie pincée sous un filtre résonant dont la coupure est donnée (elle balaie sur la boucle). */
function sequence(sr: number, f: number, coupure: number): Float32Array {
  const n = Math.round(0.2 * sr)
  const x = new Float32Array(n)
  const filtre = filtreResonant(sr)
  let phase = 0
  const dt = f / sr
  for (let i = 0; i < n; i++) {
    const t = i / sr
    phase = (phase + dt) % 1
    const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.07)
    x[i] = filtre(scie(phase, dt), coupure * (0.6 + 0.8 * Math.exp(-t / 0.03)), 0.72) * env
  }
  return x
}

/** La sous-basse : un sinus pur, long, sous tout le reste. */
function sousBasse(sr: number, f: number, duree: number): Float32Array {
  const n = Math.round((duree + 0.3) * sr)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    x[i] = Math.sin(TAU * f * t) * Math.min(1, t / 0.02) * (t < duree ? 1 : Math.exp(-(t - duree) / 0.08))
  }
  return x
}

/** Un bip d'ordinateur : un sinus modulé en fréquence à un rapport inharmonique, très court. */
function bip(sr: number, f: number): Float32Array {
  const n = Math.round(0.14 * sr)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    x[i] = Math.sin(TAU * f * t + 1.2 * Math.exp(-t / 0.03) * Math.sin(TAU * 2.76 * f * t)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.04)
  }
  return x
}

/** La mélodie SF : deux scies désaccordées sous un filtre résonant qui s'ouvre lentement sur la note, un vibrato tardif. */
function leadSF(sr: number, f: number, duree: number): Float32Array {
  const lache = 1.2
  const n = Math.round((duree + lache) * sr)
  const x = new Float32Array(n)
  const filtre = filtreResonant(sr)
  const phases = [0, 0.3]
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const vibrato = 1 + 0.005 * Math.min(1, Math.max(0, (t - 0.6) / 0.8)) * Math.sin(TAU * 4.5 * t)
    const dt0 = (f * 0.995 * vibrato) / sr
    const dt1 = (f * 1.005 * vibrato) / sr
    phases[0] = (phases[0] + dt0) % 1
    phases[1] = (phases[1] + dt1) % 1
    const s = 0.5 * (scie(phases[0], dt0) + scie(phases[1], dt1))
    const ouverture = 1 - Math.exp(-t / 0.9)
    const y = filtre(s, f * (1.2 + 3.5 * ouverture), 0.45)
    const env = Math.min(1, t / 0.25) * (t < duree ? 1 : Math.exp((-4.6 * (t - duree)) / lache))
    x[i] = y * env
  }
  return x
}

/** La grosse caisse : un sinus qui tombe de 120 à 45 Hz. */
function grosseCaisse(sr: number): Float32Array {
  const n = Math.round(0.45 * sr)
  const x = new Float32Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    phase += (45 + 75 * Math.exp(-t / 0.035)) / sr
    x[i] = Math.sin(TAU * phase) * Math.exp(-t / 0.16) * Math.min(1, t / 0.002)
  }
  return x
}

/**
 * Le charleston : du bruit dans une bande de 5 à 10 kHz, une attaque d'une milliseconde et demie, un souffle court (Keko,
 * 12/12 : « des crépitements, comme une enceinte qui grésille » — c'était lui : du bruit blanc nu, coupé net à l'attaque, en
 * 22 ms, sur chaque contretemps).
 */
function charleston(sr: number, alea: () => number): Float32Array {
  const n = Math.round(0.12 * sr)
  const x = new Float32Array(n)
  const aHaut = Math.exp((-TAU * 5000) / sr)
  const aBas = 1 - Math.exp((-TAU * 10000) / sr)
  let avant = 0
  let haut = 0
  let bas = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const b = alea() * 2 - 1
    haut = aHaut * (haut + b - avant)
    avant = b
    bas += aBas * (haut - bas)
    x[i] = bas * Math.min(1, t / 0.0015) * Math.exp(-t / 0.035)
  }
  return x
}

/** Un écho ping-pong (l'arpège) : gauche et droite se renvoient la note, `retour` à chaque passage ; en boucle. */
function echo(g: Float32Array, d: Float32Array, delai: number, retour: number): void {
  const n = g.length
  const eg = Float32Array.from(g)
  const ed = Float32Array.from(d)
  g.fill(0)
  d.fill(0)
  // (deux tours : au second, l'écho de la fin revient sur le début, comme la boucle)
  for (let tour = 0; tour < 2; tour++)
    for (let i = 0; i < n; i++) {
      const j = (i - delai + n) % n
      g[i] = eg[i] + d[j] * retour
      d[i] = ed[i] + g[j] * retour
    }
}

/** La réverbération : quatre filtres en peigne et deux passe-tout par canal (à la Freeverb), en boucle. */
function reverberer(g: Float32Array, d: Float32Array, sr: number, dose: number): void {
  const n = g.length
  const k = sr / 44100
  const peignes = [1116, 1188, 1277, 1356].map((x) => Math.round(x * k))
  const passeTout = [556, 441].map((x) => Math.round(x * k))
  for (const [canal, ecart] of [[g, 0], [d, Math.round(23 * k)]] as [Float32Array, number][]) {
    const sec = Float32Array.from(canal)
    const mouille = new Float32Array(n)
    for (const longueur of peignes.map((p) => p + ecart)) {
      const tampon = new Float32Array(longueur)
      let p = 0
      let filtre = 0
      // (deux tours : la queue de la fin se pose sur le début)
      for (let tour = 0; tour < 2; tour++)
        for (let i = 0; i < n; i++) {
          const sortie = tampon[p]
          filtre = sortie * 0.75 + filtre * 0.25
          tampon[p] = sec[i] * 0.05 + filtre * 0.86
          p = (p + 1) % longueur
          if (tour === 1) mouille[i] += sortie
        }
    }
    for (const longueur of passeTout.map((p) => p + ecart)) {
      const tampon = new Float32Array(longueur)
      const avant = Float32Array.from(mouille)
      let p = 0
      for (let tour = 0; tour < 2; tour++)
        for (let i = 0; i < n; i++) {
          const entree = avant[i]
          const b = tampon[p]
          const sortie = -entree + b
          tampon[p] = entree + b * 0.5
          p = (p + 1) % longueur
          if (tour === 1) mouille[i] = sortie
        }
    }
    for (let i = 0; i < n; i++) canal[i] = sec[i] + mouille[i] * dose
  }
}

/** Compose et calcule la musique du hangar, à la fréquence `sr` : seize mesures qui bouclent sans couture. */
export function composerLeHangar(sr: number): Stereo {
  const n = Math.round(DUREE_DE_LA_BOUCLE * sr)
  const alea = hasard(1984)
  const at = (mesure: number, temps: number): number => Math.round((mesure * MESURE + temps * TEMPS) * sr)
  // (les bus : la nappe et la basse au sec, l'arpège sous son écho, le reste réverbéré)
  const nappeG = new Float32Array(n)
  const nappeD = new Float32Array(n)
  const arpG = new Float32Array(n)
  const arpD = new Float32Array(n)
  const secG = new Float32Array(n)
  const secD = new Float32Array(n)
  for (let m = 0; m < MESURES; m += 2) {
    const a = accordDe(m)
    a.nappe.forEach((note, k) => poser(nappeG, nappeD, nappe(sr, hz(note), 2 * MESURE, m * MESURE, alea), at(m, 0), 0.08, -0.7 + (1.4 * k) / (a.nappe.length - 1)))
  }
  for (let m = 0; m < MESURES; m++) {
    const a = accordDe(m)
    // (la sous-basse, au premier temps, toute la mesure)
    poser(secG, secD, sousBasse(sr, hz(a.basse), 3.6 * TEMPS), at(m, 0), 0.22, 0)
    // (LE SÉQUENCEUR en doubles croches : la fondamentale, l'octave, la quinte ; son filtre balaie d'un seul souffle sur la
    // boucle, de 350 à 1 900 Hz — il s'ouvre jusqu'au milieu, se referme à la fin)
    const motif = [0, 12, 0, 7, 0, 12, 0, 7, 0, 12, 0, 7, 12, 7, 0, 12]
    motif.forEach((o, c) => {
      const tb = (m * MESURE + (c / 4) * TEMPS) / DUREE_DE_LA_BOUCLE
      const coupure = 350 + 1550 * (0.5 - 0.5 * Math.cos(TAU * tb))
      poser(arpG, arpD, sequence(sr, hz(a.basse + 12 + o), coupure), at(m, c / 4), c % 4 === 0 ? 0.13 : 0.1, c % 2 === 0 ? -0.15 : 0.15)
    })
    // (LES BIPS D'ORDINATEUR, de la troisième mesure : deux par mesure, à une double croche tirée au hasard — seedé —, sur
    // une note de l'accord, trois octaves plus haut)
    if (m >= 2)
      for (let k = 0; k < 2; k++) {
        const c = Math.floor(alea() * 16)
        const note = a.nappe[Math.floor(alea() * a.nappe.length)] + 24
        poser(arpG, arpD, bip(sr, hz(note)), at(m, c / 4), 0.035, alea() * 1.6 - 0.8)
      }
    // (les charlestons sur les contretemps, de la cinquième mesure)
    if (m >= 4) for (let c = 0; c < 4; c++) poser(secG, secD, charleston(sr, alea), at(m, c + 0.5), c % 2 === 0 ? 0.035 : 0.05, 0.35)
    // (la grosse caisse, de la neuvième)
    if (m >= 8) {
      poser(secG, secD, grosseCaisse(sr), at(m, 0), 0.42, 0)
      poser(secG, secD, grosseCaisse(sr), at(m, 2), 0.34, 0)
    }
  }
  echo(arpG, arpD, Math.round(0.75 * TEMPS * sr), 0.38)
  const cloG = new Float32Array(n)
  const cloD = new Float32Array(n)
  for (const [m, temps, note, duree] of MELODIE) poser(cloG, cloD, leadSF(sr, hz(note), duree * TEMPS), at(m, temps), 0.07, 0.1)
  // (la réverbération sur la nappe, l'arpège et la mélodie ; la basse, la batterie restent sèches)
  const revG = new Float32Array(n)
  const revD = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    revG[i] = nappeG[i] + arpG[i] + cloG[i]
    revD[i] = nappeD[i] + arpD[i] + cloD[i]
  }
  reverberer(revG, revD, sr, 0.9)
  const g = new Float32Array(n)
  const d = new Float32Array(n)
  let crete = 0
  for (let i = 0; i < n; i++) {
    g[i] = revG[i] + secG[i]
    d[i] = revD[i] + secD[i]
    crete = Math.max(crete, Math.abs(g[i]), Math.abs(d[i]))
  }
  // (ramenée à une crête de 0,9 : le volume se règle à la lecture)
  const k = crete > 0 ? 0.9 / crete : 1
  for (let i = 0; i < n; i++) {
    g[i] *= k
    d[i] *= k
  }
  return { g, d }
}

// ---------------------------------------------------------------- l'écran d'accueil

/**
 * LA MUSIQUE DE L'ACCUEIL (Keko, 12/12 : « une musique pour l'écran d'accueil où il y a marqué Nova Drifter en gros, un truc
 * un peu plus punchy et arcade », puis « moins chill, plus sombre ») : de la synthwave d'arcade en la mineur harmonique, à
 * 138 battements par minute, seize mesures (27,8 s) — la mineur, Fa, Ré mineur, Mi majeur (la tension avant chaque retour),
 * une mesure chacun, quatre fois. Dès le premier temps, la grosse caisse à chaque temps, la caisse claire au deux et au
 * quatre, la basse saturée qui martèle en doubles croches, une cymbale ; l'arpège de la cinquième mesure ; la mélodie en
 * scies de la neuvième. Son premier temps tombe sur la frappe de « DRIFTER » (voir la page). (D'abord à 128, la mineur, Fa,
 * Do, Sol, la basse en croches à l'octave, la mélodie en carré.)
 */
const BPM_ACCUEIL = 138
const TEMPS_ACCUEIL = 60 / BPM_ACCUEIL
const MESURE_ACCUEIL = 4 * TEMPS_ACCUEIL
export const DUREE_DE_L_ACCUEIL = MESURES * MESURE_ACCUEIL

/** La mineur, Fa, Ré mineur, Mi majeur : la basse, puis les notes de l'arpège. */
const ACCORDS_ACCUEIL: { basse: number; notes: number[] }[] = [
  { basse: 45, notes: [57, 60, 64, 69] },
  { basse: 41, notes: [57, 60, 65, 69] },
  { basse: 38, notes: [57, 62, 65, 69] },
  { basse: 40, notes: [56, 59, 64, 68] },
]

/** La mélodie des mesures 9 à 16 : [mesure, temps, note MIDI, durée en temps]. */
const MELODIE_ACCUEIL: [number, number, number, number][] = [
  [8, 0, 69, 0.5], [8, 0.5, 72, 0.5], [8, 1, 76, 1], [8, 2, 74, 0.5], [8, 2.5, 72, 0.5], [8, 3, 71, 1],
  [9, 0, 72, 1.5], [9, 1.5, 69, 0.5], [9, 2, 77, 2],
  [10, 0, 77, 0.5], [10, 0.5, 76, 0.5], [10, 1, 74, 1], [10, 2, 69, 1], [10, 3, 74, 1],
  [11, 0, 76, 1.5], [11, 1.5, 68, 0.5], [11, 2, 71, 1], [11, 3, 76, 1],
  [12, 0, 69, 0.5], [12, 0.5, 72, 0.5], [12, 1, 76, 1], [12, 2, 81, 1], [12, 3, 76, 1],
  [13, 0, 77, 1.5], [13, 1.5, 76, 0.5], [13, 2, 72, 2],
  [14, 0, 74, 0.5], [14, 0.5, 77, 0.5], [14, 1, 81, 1.5], [14, 2.5, 77, 0.5], [14, 3, 74, 1],
  [15, 0, 80, 1.5], [15, 1.5, 76, 0.5], [15, 2, 71, 1], [15, 3, 68, 1],
]

/** La grosse caisse d'arcade : un sinus qui tombe de 160 à 48 Hz, un clic au départ, un peu saturé. */
function grosseCaisseArcade(sr: number, alea: () => number): Float32Array {
  const n = Math.round(0.4 * sr)
  const x = new Float32Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    phase += (48 + 112 * Math.exp(-t / 0.03)) / sr
    const clic = t < 0.004 ? (alea() * 2 - 1) * 0.4 * (1 - t / 0.004) : 0
    x[i] = Math.tanh(1.8 * (Math.sin(TAU * phase) * Math.exp(-t / 0.17) + clic)) * Math.min(1, t / 0.0015)
  }
  return x
}

/** Du bruit filtré entre `basse` et `haute` (Hz), un passe-haut puis un passe-bas d'un pôle chacun. */
function bruitFiltre(sr: number, n: number, alea: () => number, basse: number, haute: number): Float32Array {
  const x = new Float32Array(n)
  const aHaut = Math.exp((-TAU * basse) / sr)
  const aBas = 1 - Math.exp((-TAU * haute) / sr)
  let avant = 0
  let haut = 0
  let bas = 0
  for (let i = 0; i < n; i++) {
    const b = alea() * 2 - 1
    haut = aHaut * (haut + b - avant)
    avant = b
    bas += aBas * (haut - bas)
    x[i] = bas
  }
  return x
}

/**
 * La caisse claire : du bruit entre 0,9 et 3,5 kHz et un corps à 185 Hz (Keko, 12/12 : « un peu forte et criarde » — d'abord
 * 1,2 à 5 kHz, plus de bruit que de corps, plus fort).
 */
function caisseClaire(sr: number, alea: () => number): Float32Array {
  const n = Math.round(0.35 * sr)
  const x = bruitFiltre(sr, n, alea, 900, 3500)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const corps = Math.sin(TAU * 185 * t) * Math.exp(-t / 0.06)
    x[i] = (1.1 * x[i] * Math.exp(-t / 0.09) + 0.8 * corps) * Math.min(1, t / 0.002)
  }
  return x
}

/** La cymbale : du bruit au-dessus de 4 kHz, longue. */
function cymbale(sr: number, alea: () => number): Float32Array {
  const n = Math.round(2.2 * sr)
  const x = bruitFiltre(sr, n, alea, 4000, 11000)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    x[i] *= Math.exp(-t / 0.55) * Math.min(1, t / 0.002)
  }
  return x
}

/** La basse d'arcade : deux scies désaccordées sous un passe-bas qui s'ouvre à l'attaque. */
function basseArcade(sr: number, f: number, duree: number): Float32Array {
  const n = Math.round((duree + 0.05) * sr)
  const x = new Float32Array(n)
  const phases = [0, 0.37]
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const dt0 = (f * 0.996) / sr
    const dt1 = (f * 1.004) / sr
    phases[0] = (phases[0] + dt0) % 1
    phases[1] = (phases[1] + dt1) % 1
    const s = 0.5 * (scie(phases[0], dt0) + scie(phases[1], dt1))
    const a = 1 - Math.exp((-TAU * (380 + 2000 * Math.exp(-t / 0.04))) / sr)
    y1 += a * (s - y1)
    y2 += a * (y1 - y2)
    const env = Math.min(1, t / 0.003) * (0.7 + 0.3 * Math.exp(-t / 0.08)) * (t < duree ? 1 : Math.exp(-(t - duree) / 0.012))
    // (saturée : elle gronde)
    x[i] = (Math.tanh(2.6 * y2) / Math.tanh(2.6)) * env
  }
  return x
}

/** La mélodie d'arcade : deux scies désaccordées (d'abord deux carrés), un passe-bas, un vibrato qui vient après l'attaque. */
function carre(sr: number, f: number, duree: number): Float32Array {
  const n = Math.round((duree + 0.15) * sr)
  const x = new Float32Array(n)
  const phases = [0, 0.5]
  let y = 0
  const a = 1 - Math.exp((-TAU * 2600) / sr)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const vibrato = 1 + 0.005 * Math.min(1, Math.max(0, (t - 0.18) / 0.2)) * Math.sin(TAU * 5.5 * t)
    const dt0 = (f * 0.994 * vibrato) / sr
    const dt1 = (f * 1.006 * vibrato) / sr
    phases[0] = (phases[0] + dt0) % 1
    phases[1] = (phases[1] + dt1) % 1
    const s = 0.5 * scie(phases[0], dt0) + 0.5 * scie(phases[1], dt1)
    y += a * (s - y)
    const env = Math.min(1, t / 0.005) * (0.8 + 0.2 * Math.exp(-t / 0.1)) * (t < duree ? 1 : Math.exp(-(t - duree) / 0.04))
    x[i] = y * env
  }
  return x
}

/** Compose et calcule la musique de l'accueil, à la fréquence `sr` : seize mesures qui bouclent sans couture. */
export function composerLAccueil(sr: number): Stereo {
  const n = Math.round(DUREE_DE_L_ACCUEIL * sr)
  const alea = hasard(2077)
  const at = (mesure: number, temps: number): number => Math.round((mesure * MESURE_ACCUEIL + temps * TEMPS_ACCUEIL) * sr)
  const secG = new Float32Array(n)
  const secD = new Float32Array(n)
  const revG = new Float32Array(n)
  const revD = new Float32Array(n)
  const arpG = new Float32Array(n)
  const arpD = new Float32Array(n)
  const leadG = new Float32Array(n)
  const leadD = new Float32Array(n)
  const kick = grosseCaisseArcade(sr, alea)
  for (let m = 0; m < MESURES; m++) {
    const a = ACCORDS_ACCUEIL[m % 4]
    for (let c = 0; c < 4; c++) poser(secG, secD, kick, at(m, c), 0.5, 0)
    for (const c of [1, 3]) {
      const cc = caisseClaire(sr, alea)
      poser(secG, secD, cc, at(m, c), 0.17, 0.05)
      poser(revG, revD, cc, at(m, c), 0.08, 0.05)
    }
    for (let c = 0; c < 4; c++) poser(secG, secD, charleston(sr, alea), at(m, c + 0.5), 0.045, 0.3)
    // (la basse martèle en doubles croches, l'octave en relance)
    const relances = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 12, 0, 12]
    relances.forEach((o, c) => poser(secG, secD, basseArcade(sr, hz(a.basse + o), 0.2 * TEMPS_ACCUEIL), at(m, c / 4), c % 4 === 0 ? 0.24 : 0.19, 0))
    // (la nappe, discrète, pour le corps)
    a.notes.forEach((note, k) => poser(revG, revD, nappe(sr, hz(note), MESURE_ACCUEIL, m * MESURE_ACCUEIL, alea, DUREE_DE_L_ACCUEIL, 600, 300), at(m, 0), 0.035, -0.6 + (1.2 * k) / 3))
    // (l'arpège en doubles croches, de la cinquième mesure)
    if (m >= 4) {
      const ordre = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 3]
      ordre.forEach((k, c) => poser(arpG, arpD, pincee(sr, hz(a.notes[k] + 12), 650, 1700, 0.09), at(m, c / 4), c % 4 === 0 ? 0.055 : 0.04, c % 2 === 0 ? -0.35 : 0.35))
    }
  }
  for (const m of [0, 8]) poser(secG, secD, cymbale(sr, alea), at(m, 0), 0.1, -0.2)
  for (const [m, temps, note, duree] of MELODIE_ACCUEIL) poser(leadG, leadD, carre(sr, hz(note), duree * TEMPS_ACCUEIL * 0.92), at(m, temps), 0.12, 0)
  echo(arpG, arpD, Math.round(0.75 * TEMPS_ACCUEIL * sr), 0.3)
  echo(leadG, leadD, Math.round(0.75 * TEMPS_ACCUEIL * sr), 0.22)
  for (let i = 0; i < n; i++) {
    revG[i] += arpG[i] + leadG[i]
    revD[i] += arpD[i] + leadD[i]
  }
  reverberer(revG, revD, sr, 0.4)
  const g = new Float32Array(n)
  const d = new Float32Array(n)
  let crete = 0
  for (let i = 0; i < n; i++) {
    g[i] = revG[i] + secG[i]
    d[i] = revD[i] + secD[i]
    crete = Math.max(crete, Math.abs(g[i]), Math.abs(d[i]))
  }
  const k = crete > 0 ? 0.9 / crete : 1
  for (let i = 0; i < n; i++) {
    g[i] *= k
    d[i] *= k
  }
  return { g, d }
}

/** Les morceaux, par leur nom. */
export const MORCEAUX = { hangar: composerLeHangar, accueil: composerLAccueil }
export type Morceau = keyof typeof MORCEAUX
