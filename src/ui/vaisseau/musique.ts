/**
 * LA MUSIQUE DU HANGAR (Keko, 12/12 : « commence par une petite musique pour le hangar, tu as champ libre sur le style ») :
 * composée ici, note par note, et calculée d'un bloc dans un Worker (`musique.worker.ts`) — sans DOM, sans fichier.
 *
 * Une ambiance de synthwave lente et spatiale, en ré mineur, à 84 battements par minute, seize mesures (45,7 s) qui
 * bouclent : quatre accords de deux mesures, joués deux fois — Ré m9, Si♭ maj7, Sol m9, La m7.
 * - mesures 1 à 8 : la nappe (trois scies désaccordées sous un passe-bas qui respire), la basse, l'arpège en écho ; les
 *   charlestons à partir de la cinquième ;
 * - mesures 9 à 16 : la grosse caisse et la voix de la mélodie s'y ajoutent, puis tout retombe à la boucle — un souffle.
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
  { basse: 33, nappe: [48, 52, 55, 57, 60] }, // La m7 : do mi sol la do
]
const accordDe = (mesure: number): (typeof ACCORDS)[number] => ACCORDS[Math.floor(mesure / 2) % 4]

/** La mélodie des mesures 9 à 16 : [mesure (0 = la première), temps, note MIDI, durée en temps]. */
const MELODIE: [number, number, number, number][] = [
  [8, 0, 69, 1.5], [8, 2, 72, 1], [8, 3, 74, 1], [9, 0, 77, 2], [9, 2.5, 76, 1.5],
  [10, 0, 74, 1.5], [10, 2, 72, 1], [10, 3, 69, 1], [11, 0, 70, 3],
  [12, 0, 67, 1.5], [12, 2, 70, 1], [12, 3, 74, 1], [13, 0, 72, 2], [13, 2.5, 70, 1.5],
  [14, 0, 69, 1.5], [14, 2, 72, 1], [14, 3, 76, 1], [15, 0, 76, 4],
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

/** La basse : un sinus et son octave, un peu de saturation douce, une attaque nette. */
function basse(sr: number, f: number, duree: number): Float32Array {
  const n = Math.round((duree + 0.25) * sr)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const s = Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) + 0.12 * Math.sin(TAU * 3 * f * t)
    const env = Math.min(1, t / 0.008) * (t < duree ? 0.75 + 0.25 * Math.exp(-t / 0.15) : 0.75 * Math.exp(-(t - duree) / 0.06))
    x[i] = Math.tanh(1.4 * s * env) / Math.tanh(1.4)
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
 * LA VOIX DE LA MÉLODIE (Keko, 12/12 : « le carillon ne va pas du tout avec la musique, et il est trop fort » : d'abord une
 * cloche en modulation de fréquence) : un synthé doux, de la famille de la nappe — deux scies à peine désaccordées sous un
 * passe-bas bas, une attaque lente, un vibrato qui vient après la note.
 */
function voix(sr: number, f: number, duree: number, alea: () => number): Float32Array {
  const lache = 0.9
  const n = Math.round((duree + lache) * sr)
  const x = new Float32Array(n)
  const phases = [alea(), alea()]
  let y1 = 0
  let y2 = 0
  const a = 1 - Math.exp((-TAU * Math.min(1400, 2.2 * f)) / sr)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const vibrato = 1 + 0.004 * Math.min(1, Math.max(0, (t - 0.35) / 0.5)) * Math.sin(TAU * 5 * t)
    const dt0 = (f * 0.997 * vibrato) / sr
    const dt1 = (f * 1.003 * vibrato) / sr
    phases[0] += dt0
    phases[1] += dt1
    phases[0] -= Math.floor(phases[0])
    phases[1] -= Math.floor(phases[1])
    const s = 0.5 * (scie(phases[0], dt0) + scie(phases[1], dt1))
    y1 += a * (s - y1)
    y2 += a * (y1 - y2)
    const montee = Math.min(1, t / 0.12)
    const fin = t < duree ? 1 : Math.exp((-4.6 * (t - duree)) / lache)
    x[i] = y2 * montee * fin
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
    // (la basse : la fondamentale au premier temps, puis un rebond sur le « et » du deux, l'octave au quatre)
    poser(secG, secD, basse(sr, hz(a.basse), 1.4 * TEMPS), at(m, 0), 0.3, 0)
    poser(secG, secD, basse(sr, hz(a.basse), 0.9 * TEMPS), at(m, 2.5), 0.24, 0)
    poser(secG, secD, basse(sr, hz(a.basse + 12), 0.8 * TEMPS), at(m, 3), 0.16, 0)
    // (l'arpège en croches : les notes de la nappe montées d'une octave, montant puis descendant)
    const notes = a.nappe.map((x) => x + 12)
    const ordre = [0, 1, 2, 3, 4, 3, 2, 1]
    ordre.forEach((k, c) => poser(arpG, arpD, pincee(sr, hz(notes[k])), at(m, c / 2), c % 2 === 0 ? 0.1 : 0.075, c % 2 === 0 ? -0.25 : 0.25))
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
  for (const [m, temps, note, duree] of MELODIE) poser(cloG, cloD, voix(sr, hz(note), duree * TEMPS, alea), at(m, temps), 0.06, 0.1)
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
