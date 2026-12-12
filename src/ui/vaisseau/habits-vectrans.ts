/**
 * LES HABITS DES APPARENCES À DÉBLOQUER — vectrans (Keko, 12/12 : « fais-moi la même chose pour tous les vaisseaux » — voir
 * `ADebloquer.habit` dans `peaux.ts` et les trois du Chasseur, le style validé).
 *
 * Trois vaisseaux, trois manières de poser un habit :
 * - LA SENTINELLE tourne : `coque` tourne avec son disque (voir `formesDuVaisseau`), `ailes` reste posé sur son anneau,
 *   fixe — ce qui dépasse de la silhouette va donc sur l'anneau, ce qui se peint sur le disque tourne avec lui ;
 * - LE FRIMAS ne tourne pas : ses deux croissants sont ses ailes (le centre de leur cercle en x = −0,5, rayon 8,6, de 25° à
 *   160°), la couronne de givre de la Nova couvre son cœur (jusqu'à 5 autour de (0,2 ; 0)) ;
 * - LE PULSAR ne tourne pas, mais son cercle de runes (rayon 7,6) tourne SOUS l'habit ; l'orbe se forme entre ses cornes,
 *   vers (8,4 ; 0).
 */
import { barre, ovale, type Forme, type Habit, type Matiere } from './rendu-vaisseau.ts'

const COTES = [-1, 1]
const plaque = (pts: [number, number][], mat: Matiere, penche?: number): Forme => ({ pts, mat, relief: 'plat', ...(penche === undefined ? {} : { penche }) })
const bille = (x: number, y: number, r: number, mat: Matiere): Forme => ({ pts: ovale(x, y, r, r, 8), mat, relief: 'dome', dome: { x, y, rx: r, ry: r } })
const lueur = (pts: [number, number][], mat: Matiere, ton: number): Forme => ({ pts, mat, relief: 'lueur', ton })
/** Un point en coordonnées polaires autour de (cx, cy). */
const pol = (r: number, a: number, cx = 0, cy = 0): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
/** Un arc de cercle en segments. */
const arc = (r: number, a0: number, a1: number, e: number, mat: Matiere, n = 8): Forme[] => {
  const l: Forme[] = []
  for (let k = 0; k < n; k++) {
    const [x0, y0] = pol(r, a0 + ((a1 - a0) * k) / n)
    const [x1, y1] = pol(r, a0 + ((a1 - a0) * (k + 1.1)) / n)
    l.push(plaque(barre(x0, y0, x1, y1, e), mat))
  }
  return l
}
/** Une étoile à quatre branches, la grande pointée selon `a`. */
const etoile = (x: number, y: number, r: number, mat: Matiere, a = 0): Forme =>
  plaque([0, 1, 2, 3, 4, 5, 6, 7].map((k) => pol(k % 2 === 0 ? r : r * 0.32, a + (k * Math.PI) / 4, x, y)), mat)
/** Une fleur à cinq pétales, son cœur à part. */
const fleur = (x: number, y: number, r: number, mat: Matiere, coeur: Matiere, a = 0): Forme[] => [
  ...[0, 1, 2, 3, 4].map((k): Forme => {
    const [px, py] = pol(r * 0.55, a + (k * 2 * Math.PI) / 5, x, y)
    return { pts: ovale(px, py, r * 0.5, r * 0.5, 8), mat, relief: 'dome', dome: { x: px, y: py, rx: r * 0.5, ry: r * 0.5 } }
  }),
  bille(x, y, r * 0.32, coeur),
]

// ———————————————————————————————————————— LA SENTINELLE ————————————————————————————————————————
// (le disque : rayon 6,8 ; ses berceaux à 3,9 aux angles −90°, 30°, 150° ; ses voyants entre eux ; l'anneau de 8,3 à 9,6)
const BERCEAUX = [0, 1, 2].map((k) => -Math.PI / 2 + (k * 2 * Math.PI) / 3)
const VOYANTS = BERCEAUX.map((a) => a + Math.PI / 3)

/** Une pierre taillée en navette, couchée selon `a` : de `r0` à `r1` du centre, large de `l`. */
const navette = (r0: number, r1: number, a: number, l: number, mat: Matiere): Forme => {
  const m = (r0 + r1) / 2
  const [cx, cy] = pol(m, a)
  const [nx, ny] = [-Math.sin(a), Math.cos(a)]
  return plaque([pol(r0, a), [cx + nx * l * 0.5 + Math.cos(a) * (r1 - r0) * 0.18, cy + ny * l * 0.5 + Math.sin(a) * (r1 - r0) * 0.18], pol(r1, a), [cx - nx * l * 0.5 + Math.cos(a) * (r1 - r0) * 0.18, cy - ny * l * 0.5 + Math.sin(a) * (r1 - r0) * 0.18]], mat)
}

/** JADE (1re) : trois pierres de jade taillées en navette, serties dans l'anneau et qui en dépassent ; trois cabochons de jade à la place des voyants. */
const JADE = (): Habit => ({
  ailes: BERCEAUX.flatMap((a) => [navette(7, 13.4, a, 4.4, 'acier'), navette(7.7, 12.6, a, 3.3, 'decor'), lueur(barre(...pol(9, a - 0.06), ...pol(11.2, a - 0.05), 0.45), 'decor', 5)]),
  coque: VOYANTS.map((a) => bille(...pol(3.9, a), 0.9, 'decor')),
})

/** OBSIDIENNE (2e) : six éclats de verre volcanique hérissent l'anneau, noirs, cernés de violet, une veine qui luit dans chacun ; le disque fendu de trois failles violettes. */
const OBSIDIENNE = (): Habit => ({
  ailes: [0, 1, 2, 3, 4, 5].flatMap((k) => {
    const a = Math.PI / 6 + (k * Math.PI) / 3
    const lg = k % 2 === 0 ? 13.6 : 12.2
    const d = k % 2 === 0 ? 0.07 : -0.07
    return [
      plaque([pol(8.6, a - 0.26), pol(lg, a + d), pol(8.6, a + 0.26)], 'decor'),
      plaque([pol(8.9, a - 0.2), pol(lg - 0.9, a + d), pol(8.9, a + 0.2)], 'perle'),
      lueur(barre(...pol(9.4, a), ...pol(lg - 1.8, a + d * 0.8), 0.3), 'decor', 4),
    ]
  }),
  coque: VOYANTS.flatMap((a) => {
    const p = [pol(2.4, a), pol(3.4, a + 0.24), pol(4.5, a - 0.12), pol(5.4, a + 0.18), pol(6.6, a)]
    return p.slice(1).map((q, k) => lueur(barre(p[k][0], p[k][1], q[0], q[1], 0.42), 'decor', 3))
  }),
})

/** CORAIL (3e, la plus ornée) : trois branches de corail poussent de l'anneau, des perles turquoise au bout de leurs rameaux, d'autres perles semées sur l'anneau ; sur le disque, un liseré turquoise et trois gemmes turquoise serties de corail, qui luisent. */
const CORAIL = (): Habit => {
  const ailes: Forme[] = []
  for (const a of BERCEAUX.map((b) => b + Math.PI)) {
    // (la branche : un tronc, deux rameaux, et un petit rameau de plus sur chacun)
    const t0 = pol(8.4, a)
    const t1 = pol(10.6, a)
    const g = pol(12.8, a - 0.24)
    const d = pol(12.8, a + 0.24)
    const g2 = pol(12.6, a - 0.5)
    const d2 = pol(12.6, a + 0.5)
    const gm = pol(11.6, a - 0.2)
    const dm = pol(11.6, a + 0.2)
    ailes.push(plaque(barre(...t0, ...t1, 1.5), 'rouge'))
    ailes.push(plaque(barre(...t1, ...g, 1.05), 'rouge'), plaque(barre(...t1, ...d, 1.05), 'rouge'))
    ailes.push(plaque(barre(...gm, ...g2, 0.85), 'rouge'), plaque(barre(...dm, ...d2, 0.85), 'rouge'))
    for (const q of [g, d, g2, d2]) ailes.push(bille(...q, 0.62, 'decor'))
  }
  // (des perles turquoise semées sur l'anneau, entre les branches)
  for (const a of BERCEAUX) for (const e of [-0.32, 0, 0.32]) ailes.push(bille(...pol(8.95, a + e), 0.5, 'decor'))
  const coque: Forme[] = [...arc(6.25, 0, Math.PI * 2, 0.4, 'decor', 32)]
  for (const a of VOYANTS) {
    const [x, y] = pol(3.9, a)
    coque.push(bille(x, y, 1.3, 'sarcelle'), bille(x, y, 0.9, 'decor'), { pts: ovale(x + 0.25, y - 0.25, 0.32, 0.32, 6), mat: 'decor', relief: 'emis' })
  }
  return { ailes, coque }
}

// ———————————————————————————————————————— LE FRIMAS ————————————————————————————————————————
/** Un point sur le cercle des croissants (centre x = −0,5), à `d` degrés, du côté `s`. */
const cr = (d: number, r: number, s: number): [number, number] => [-0.5 + Math.cos((d * Math.PI) / 180) * r, s * Math.sin((d * Math.PI) / 180) * r]

/** CERISIER (1re) : des fleurs de cerisier, blanches à cœur d'or, au bout des cornes et sur le bord des croissants, qui en dépassent ; deux pétales tombés sur le dos. */
const CERISIER = (): Habit => ({
  ailes: COTES.flatMap((s) => [...fleur(...cr(25, 8.1, s), 1.7, 'nacre', 'or'), ...fleur(...cr(80, 8.9, s), 1.45, 'nacre', 'or', 0.5), ...fleur(...cr(116, 8.9, s), 1.35, 'nacre', 'or', 1)]),
  coque: COTES.map((s) => ({ pts: ovale(-4.6, s * 1.7, 0.6, 0.4, 8), mat: 'decor', relief: 'plat' }) as Forme),
})

/** TEMPÊTE (2e) : un arc électrique crépite d'une corne à l'autre, devant le nez ; un éclair jaune zèbre chaque croissant et l'échine. */
const TEMPETE = (): Habit => {
  const ailes: Forme[] = []
  for (const s of COTES) {
    // (l'éclair qui court le long du croissant)
    const p: [number, number][] = []
    for (let d = 38, k = 0; d <= 154; d += 13, k++) p.push(cr(d, k % 2 === 0 ? 7.9 : 6.8, s))
    for (let k = 0; k + 1 < p.length; k++) ailes.push(plaque(barre(...p[k], ...p[k + 1], 0.42), 'decor'))
    // (le bout de chaque corne, une boule jaune : l'arc en part)
    ailes.push(bille(...cr(25, 8.2, s), 0.8, 'decor'))
  }
  // (l'arc d'une corne à l'autre, qui passe devant le nez, et son halo)
  const a: [number, number][] = [cr(25, 8.2, -1), [8.6, -2.6], [8.4, -1.4], [9.5, -0.5], [9.1, 0.6], [9.8, 1.6], [8.7, 2.4], cr(25, 8.2, 1)]
  for (let k = 0; k + 1 < a.length; k++) {
    ailes.push(lueur(barre(...a[k], ...a[k + 1], 0.9), 'decor', 2))
    ailes.push(lueur(barre(...a[k], ...a[k + 1], 0.35), 'decor', 5))
  }
  // (l'éclair de l'échine)
  const e: [number, number][] = [[5.2, 0], [3.4, 0.7], [1.2, -0.6], [-1, 0.6], [-3.2, -0.6], [-5.4, 0.4]]
  const coque = e.slice(1).map((q, k) => plaque(barre(...e[k], ...q, 0.42), 'decor'))
  return { ailes, coque }
}

/** LUNE (3e, la plus ornée) : un filet d'or le long des croissants, une étoile d'or au bout de chaque corne et de chaque queue ; à la poupe, un croissant de lune d'or qui dépasse et tient une pierre de lune qui luit ; deux étoiles sur les flancs. */
const LUNE = (): Habit => {
  const ailes: Forme[] = []
  for (const s of COTES) {
    for (let d = 34; d < 150; d += 9) ailes.push(plaque(barre(...cr(d, 7.45, s), ...cr(d + 9.5, 7.45, s), 0.28), 'decor'))
    ailes.push(etoile(...cr(25, 8.3, s), 1.9, 'decor', 0.4))
    ailes.push(etoile(...cr(163, 8.6, s), 1.6, 'decor', s * 0.3))
    for (const d of [78, 112]) ailes.push(bille(...cr(d, 7.45, s), 0.45, 'decor'))
  }
  // (le croissant de lune, ouvert vers l'avant, à la poupe, et sa pierre)
  const [lx, ly] = [-6.6, 0]
  const lune: [number, number][] = []
  for (let k = 0; k <= 12; k++) lune.push(pol(2.5, Math.PI / 2 + (k * Math.PI) / 12, lx, ly))
  for (let k = 12; k >= 0; k--) lune.push(pol(1.75, Math.PI / 2 + (k * Math.PI) / 12, lx + 0.55, ly))
  const coque: Forme[] = [
    plaque(lune, 'decor'),
    { pts: ovale(lx + 0.5, 0, 1.15, 1.15, 12), mat: 'decor', relief: 'dome', dome: { x: lx + 0.5, y: 0, rx: 1.15, ry: 1.15 } },
    { pts: ovale(lx + 0.5, 0, 0.85, 0.85, 10), mat: 'nacre', relief: 'dome', dome: { x: lx + 0.5, y: 0, rx: 0.85, ry: 0.85 } },
    { pts: ovale(lx + 0.75, -0.25, 0.32, 0.32, 6), mat: 'glace', relief: 'emis' },
    ...COTES.map((s) => etoile(2.6, s * 2.3, 0.8, 'decor')),
  ]
  return { ailes, coque }
}

// ———————————————————————————————————————— LE PULSAR ————————————————————————————————————————
// (l'étoile : quatre grandes pointes à 6,6 — devant, derrière, les flancs —, quatre petites à 4,4 entre elles)
const PETITES = [0, 1, 2, 3].map((k) => Math.PI / 4 + (k * Math.PI) / 2)

/** ÉCLIPSE (1re) : un disque noir passe devant le cœur, il n'en reste qu'un anneau rouge ; quatre rayons de couronne rouge prolongent les petites pointes. */
const ECLIPSE = (): Habit => ({
  ailes: [],
  coque: [
    ...PETITES.map((a) => plaque([pol(3.4, a - 0.16), pol(6.4, a), pol(3.4, a + 0.16)], 'decor')),
    { pts: ovale(0, 0, 1.25, 1.25, 12), mat: 'obsidienne', relief: 'dome', dome: { x: 0, y: 0, rx: 1.25, ry: 1.25 } },
  ],
})

/** AURORE (2e) : deux rubans d'aurore l'enlacent — ils partent des flancs, ondulent autour de son cercle de runes et s'effilent derrière lui ; des filets verts courent sur les petites pointes. */
const AURORE = (): Habit => {
  const ailes: Forme[] = []
  for (const s of COTES) {
    // (le ruban : il part du bout de la pointe du flanc, s'écarte, ondule et s'effile derrière ; un second, plus fin, le double)
    for (const [r0, dr, e0, dec] of [[6.4, 3.2, 1.7, 0], [6.6, 4.6, 0.8, 0.5]] as [number, number, number, number][]) {
      const n = 14
      const l: [number, number][] = []
      for (let k = 0; k <= n; k++) {
        const u = k / n
        const a = s * (Math.PI * (0.5 + u * 0.47))
        l.push(pol(r0 + dr * Math.min(1, u * 2.5) + 0.7 * Math.sin(u * Math.PI * 3 + dec) * Math.min(1, u * 3), a))
      }
      for (let k = 0; k < n; k++) {
        const u = k / n
        const e = e0 * (0.45 + Math.sin(Math.PI * Math.min(1, u * 1.4)) * 0.75) * (1 - u * 0.5)
        ailes.push(lueur(barre(...l[k], ...l[k + 1], e), 'decor', 2))
        ailes.push(lueur(barre(...l[k], ...l[k + 1], e * 0.45), 'decor', 5))
      }
    }
  }
  return {
    ailes,
    coque: PETITES.map((a) => lueur(barre(...pol(3, a), ...pol(4.2, a), 0.3), 'decor', 4)),
  }
}

/** SOLAIRE (3e, la plus ornée) : une couronne de huit rayons d'or ondulés autour de l'étoile, un fleuron d'or au bout des grandes pointes et des cornes, un soleil d'or serti au cœur qui luit. */
const SOLAIRE = (): Habit => {
  const coque: Forme[] = []
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4
    const lg = k % 2 === 0 ? 8.6 : 7.6
    // (un rayon de flamme, qui ondule : une base large, un coude, la pointe)
    coque.push(plaque([pol(3.6, a - 0.17), pol((3.6 + lg) / 2, a - 0.02), pol(lg, a + 0.05), pol((3.6 + lg) / 2, a + 0.12), pol(3.6, a + 0.17)], 'decor'))
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    if (k === 0) continue
    coque.push(plaque([pol(6.3, a - 0.1), pol(8, a), pol(6.3, a + 0.1)], 'decor'), bille(...pol(6.4, a), 0.5, 'decor'))
  }
  for (const s of COTES) coque.push(bille(9.6, s * 1.05, 0.7, 'decor'), plaque(barre(5.4, s * 2.6, 7.6, s * 2.6, 0.25), 'decor'))
  coque.push(...arc(2.55, 0, Math.PI * 2, 0.3, 'decor', 20))
  coque.push({ pts: ovale(-0.3, -0.4, 0.5, 0.5, 8), mat: 'plasma', relief: 'emis' })
  return { ailes: [], coque }
}

/** Par modèle, par identifiant d'apparence : son habit. */
export const HABITS: Record<string, Record<string, (cran: number) => Habit>> = {
  sentinelle: { jade: JADE, obsidienne: OBSIDIENNE, corail: CORAIL },
  frimas: { cerisier: CERISIER, tempete: TEMPETE, lune: LUNE },
  pulsar: { eclipse: ECLIPSE, aurore: AURORE, solaire: SOLAIRE },
}
