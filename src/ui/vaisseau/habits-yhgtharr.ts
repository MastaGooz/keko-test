/**
 * LES HABITS DES APPARENCES À DÉBLOQUER — yhgtharr (Keko, 12/12 : « fais-moi la même chose pour tous les vaisseaux » — voir
 * `ADebloquer.habit` dans `peaux.ts` et les trois du Chasseur, le style validé).
 *
 * Ces trois-là bougent (les éclats du Prisme orbitent, les anneaux du Néant tournent, l'hypercube se retourne) et leur habit,
 * lui, est FIXE (`formesDuVaisseau` le pose tel quel, sans l'instant) : on n'y met que des choses qui tiennent debout seules —
 * des pointes qui poussent du cristal ou du cœur, une cage, un cadre, un halo entier —, jamais un détail qui devrait suivre
 * une pièce qui tourne. `ailes` passe SOUS tout (anneaux, arêtes, cage), `coque` PAR-DESSUS tout.
 */
import { barre, ovale, type Forme, type Habit, type Matiere } from './rendu-vaisseau.ts'

const COTES = [-1, 1]
const plaque = (pts: [number, number][], mat: Matiere, penche?: number): Forme => ({ pts, mat, relief: 'plat', ...(penche === undefined ? {} : { penche }) })
const bille = (x: number, y: number, r: number, mat: Matiere): Forme => ({ pts: ovale(x, y, r, r, 8), mat, relief: 'dome', dome: { x, y, rx: r, ry: r } })
const lueur = (pts: [number, number][], mat: Matiere, ton: number): Forme => ({ pts, mat, relief: 'lueur', ton })
const rond = (x: number, y: number, r: number, mat: Matiere, ton: number): Forme => lueur(ovale(x, y, r, r, 8), mat, ton)
const P = (r: number, a: number, cx = 0): [number, number] => [cx + Math.cos(a) * r, Math.sin(a) * r]

/** UN ÉCLAT DE CRISTAL à deux pans (un sombre, un clair, comme le cristal de l'arme) : de (x, y) vers l'angle `a`, long `L`, large `l`. */
function eclat(x: number, y: number, a: number, L: number, l: number, sombre: Matiere, clair: Matiere): Forme[] {
  const [ux, uy] = [Math.cos(a), Math.sin(a)]
  const pied: [number, number] = [x - ux * 0.4, y - uy * 0.4]
  const pointe: [number, number] = [x + ux * L, y + uy * L]
  const g: [number, number] = [x + ux * L * 0.3 - uy * l, y + uy * L * 0.3 + ux * l]
  const d: [number, number] = [x + ux * L * 0.3 + uy * l, y + uy * L * 0.3 - ux * l]
  return [plaque([pied, g, pointe], sombre), plaque([pied, pointe, d], clair)]
}
/** Une bande en arc de cercle (de `a0` à `a1`), centrée en (cx, 0). */
function arc(cx: number, r: number, a0: number, a1: number, ep: number, mat: Matiere, ton: number): Forme {
  const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 0.12))
  const dehors = Array.from({ length: n + 1 }, (_, k) => P(r + ep / 2, a0 + ((a1 - a0) * k) / n, cx))
  const dedans = Array.from({ length: n + 1 }, (_, k) => P(r - ep / 2, a0 + ((a1 - a0) * k) / n, cx)).reverse()
  return lueur([...dehors, ...dedans], mat, ton)
}

// ————————————————————————————————————————— LE PRISME —————————————————————————————————————————
// (le cristal est en x = 1,2 ; ses deux arches vont de x = −4,6 à 7,6 et montent à ±5,5 — voir `formesDeLaCoque(12)`)
const CX = 1.2

/** SAPHIR (1re) : la cage se cristallise — trois pointes de saphir poussent sur chaque arche, vers le dehors (leur pan clair d'énergie : on ne les prend pas pour les éclats qui orbitent). */
const SAPHIR = (): Habit => ({
  ailes: [],
  coque: COTES.flatMap((s) => [
    ...eclat(CX - 3.2, s * 4.4, s * (Math.PI / 2 + 0.75), 3.4, 1, 'facette', 'decor'),
    ...eclat(CX - 0.2, s * 5.3, s * (Math.PI / 2 + 0.15), 4.2, 1.15, 'facette', 'decor'),
    ...eclat(CX + 3, s * 4.4, s * (Math.PI / 2 - 0.45), 3, 0.9, 'facette', 'decor'),
  ]),
})

/** AMÉTHYSTE (2e) : une GÉODE — une druse de cinq pointes pousse à la poupe, où les arches se rejoignent, et des pointes sur les arches, des grains de lumière à leur pied. */
const AMETHYSTE = (): Habit => ({
  ailes: [
    // (la druse : sous la cage, ses racines cachées par la jonction des arches)
    ...[[1, 4], [-1, 4], [0.5, 5.8], [-0.5, 5.8], [0, 7.2]].flatMap(([da, L]) => eclat(CX - 5.4, da * 1.6, Math.PI + da, L, 1.25, 'facette', 'quartz')),
  ],
  coque: COTES.flatMap((s) => [
    ...eclat(CX - 1.4, s * 5.1, s * (Math.PI / 2 + 0.35), 3.4, 1, 'facette', 'quartz'),
    ...eclat(CX + 3, s * 4.4, s * (Math.PI / 2 - 0.45), 2.6, 0.85, 'facette', 'quartz'),
    rond(CX - 1.4, s * 5.1, 0.55, 'decor', 5),
    rond(CX + 3, s * 4.4, 0.45, 'decor', 5),
  ]),
})

/** ONYX (3e, le boss) : la plus ornée — une AURÉOLE de huit éclats noirs derrière la cage, un cercle de lumière blanche qui les relie, des pointes sur les arches et une gemme blanche qui luit au nez de la cage. */
const ONYX = (): Habit => {
  const ailes: Forme[] = [arc(CX, 7.2, 0, Math.PI * 2, 0.55, 'decor', 4)]
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4
    const long = k % 2 === 0 ? 4.2 : 3
    const [x, y] = P(7, a, CX)
    ailes.push(...eclat(x, y, a, long, 0.95, 'facette', 'quartz'), rond(x, y, 0.5, 'decor', 5))
  }
  return {
    ailes,
    coque: [
      ...COTES.flatMap((s) => [
        ...eclat(CX - 1.4, s * 5, s * (Math.PI / 2 + 0.3), 2.2, 0.6, 'facette', 'quartz'),
        ...eclat(CX + 2.8, s * 4.5, s * (Math.PI / 2 - 0.3), 1.8, 0.55, 'facette', 'quartz'),
      ]),
      // (la gemme au nez, sertie de noir, qui luit)
      bille(CX + 7.9, 0, 1.6, 'facette'),
      { pts: ovale(CX + 7.9, 0, 1.1, 1.1, 10), mat: 'decor', relief: 'dome', dome: { x: CX + 7.9, y: 0, rx: 1.1, ry: 1.1 } },
      { pts: ovale(CX + 8.1, -0.25, 0.45, 0.45, 6), mat: 'decor', relief: 'emis' },
    ],
  }
}

// ————————————————————————————————————————— LE NÉANT —————————————————————————————————————————
// (le cœur a 6,4 de rayon, il bat jusqu'à 7 ; ses anneaux tournent à 11,9 et 13,9 — voir `formesDeLaCoque(13)`)

/**
 * Une ÉPINE qui sort du cœur (sous lui, sous les anneaux), vers l'angle `a`, jusqu'au rayon `r1`, large de `l` au pied ;
 * deux pans (un sombre, un éclairé) ; `courbe` la recourbe en croc (sa pointe glisse de côté, en tournant).
 */
const epine = (a: number, r1: number, l: number, sombre: Matiere, clair: Matiere, courbe = 0): Forme[] => {
  const r0 = 5.4
  const pied = P(r0 - 0.4, a)
  const g = P(r0, a + l / r0)
  const d = P(r0, a - l / r0)
  const rm = (r0 + r1) / 2
  const milieu = P(rm, a + courbe * 0.5)
  const gm = P(rm, a + courbe * 0.5 + (l * 0.5) / rm)
  const dm = P(rm, a + courbe * 0.5 - (l * 0.5) / rm)
  const pointe = P(r1, a + courbe)
  return [plaque([pied, g, gm, pointe, milieu], sombre), plaque([pied, milieu, pointe, dm, d], clair)]
}

/** VENIN (1re) : six CROCS d'ombre sortent du cœur, recourbés dans le même sens comme un tourbillon, une goutte de venin vert à leur pointe. */
const VENIN = (): Habit => {
  const ailes: Forme[] = []
  const coque: Forme[] = []
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3
    ailes.push(...epine(a, 12.2, 2.2, 'obsidienne', 'rayonnement', 0.35))
    const [x, y] = P(12.4, a + 0.36)
    coque.push(rond(x, y, 1, 'decor', 3), rond(x, y, 0.55, 'decor', 5))
  }
  return { ailes, coque }
}

/** SANG (2e) : une COURONNE DE HUIT ÉPINES, longues et courtes, droites, une perle de sang au bout des longues. */
const SANG = (): Habit => {
  const ailes: Forme[] = []
  const coque: Forme[] = []
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4
    const long = k % 2 === 0
    ailes.push(...epine(a, long ? 15 : 11.5, long ? 3 : 2.3, 'obsidienne', 'rayonnement'))
    if (long) coque.push(bille(...P(15, a), 1.15, 'rayonnement'))
  }
  return { ailes, coque }
}

/** PÂLE (3e, le boss) : la plus ornée — une ÉTOILE MORTE : huit épines pâles, un HALO entier au-delà des anneaux (deux cercles), quatre pointes qui en partent, quatre feux blancs qui luisent dessus. */
const PALE = (): Habit => {
  const ailes: Forme[] = [arc(0, 16.4, 0, Math.PI * 2, 0.8, 'decor', 4), arc(0, 17.8, 0, Math.PI * 2, 0.35, 'decor', 2)]
  const coque: Forme[] = []
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4
    ailes.push(...epine(a, k % 2 === 0 ? 12.5 : 10.5, 1.9, 'obsidienne', 'decor'))
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    ailes.push(...eclat(...P(16.6, a), a, 3.6, 1, 'obsidienne', 'decor'))
    const [x, y] = P(16.4, a + Math.PI / 4)
    coque.push(bille(x, y, 1.2, 'obsidienne'), { pts: ovale(x, y, 0.7, 0.7, 8), mat: 'decor', relief: 'emis' })
  }
  return { ailes, coque }
}

// ————————————————————————————————————————— LE TESSERACT —————————————————————————————————————————
// (l'hypercube tient dans un rayon de 6 à 7 environ, son cœur de lumière dans 3 — voir `formesDeLaCoque(15)`)

/**
 * OR (1re) : UN DIADÈME — un anneau d'or autour de l'hypercube, quatre fleurons d'or sur ses axes, un clou de lumière à chacun.
 * (d'abord quatre équerres aux coins, « on dirait le symbole de verrouillage, ça va porter à confusion » — Keko, 12/12)
 */
const OR = (): Habit => {
  const ailes: Forme[] = []
  const r = 8.4
  // (l'anneau : seize facettes, un filet de 0,7)
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * Math.PI * 2
    const a1 = ((k + 1) / 16) * Math.PI * 2
    ailes.push(plaque(barre(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r, 0.7), 'decor'))
  }
  // (les quatre fleurons, sur les axes : une pointe vers le dehors, deux feuilles, un clou de lumière)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2
    const [ux, uy] = [Math.cos(a), Math.sin(a)]
    const [nx, ny] = [-uy, ux]
    const P = (d: number, c: number): [number, number] => [ux * d + nx * c, uy * d + ny * c]
    ailes.push(plaque([P(r + 2.2, 0), P(r + 0.4, 0.9), P(r - 0.4, 0), P(r + 0.4, -0.9)], 'decor'))
    ailes.push(plaque([P(r + 0.2, 0.6), P(r + 0.9, 2.1), P(r - 0.4, 1.4)], 'decor'))
    ailes.push(plaque([P(r + 0.2, -0.6), P(r + 0.9, -2.1), P(r - 0.4, -1.4)], 'decor'))
    const [bx, by] = P(r + 0.3, 0)
    ailes.push(bille(bx, by, 0.55, 'lumiere'))
  }
  return { ailes, coque: [] }
}

/** ABSINTHE (2e) : une ÉTOILE À HUIT BRANCHES — deux carrés de lumière verte croisés autour de l'hypercube, un point vif à chaque sommet, quatre pointes qui en sortent devant, derrière et sur les flancs. */
const ABSINTHE = (): Habit => {
  const ailes: Forme[] = []
  const r = 9.2
  for (const tour of [0, Math.PI / 4]) {
    const coins = [0, 1, 2, 3].map((k) => P(r, tour + (k * Math.PI) / 2))
    coins.forEach((p, k) => ailes.push(lueur(barre(...p, ...coins[(k + 1) % 4], 0.8), 'decor', tour === 0 ? 4 : 3)))
  }
  for (let k = 0; k < 4; k++) ailes.push(...eclat(...P(r, (k * Math.PI) / 2), (k * Math.PI) / 2, 3, 0.95, 'decor', 'lumiere'))
  for (let k = 0; k < 8; k++) ailes.push(rond(...P(r, (k * Math.PI) / 4), k % 2 === 0 ? 0.95 : 0.75, 'lumiere', 5))
  return { ailes, coque: [] }
}

/** AZUR (3e, le boss) : la plus ornée — une ROSE DES VENTS : un double cercle de runes autour de l'hypercube, quatre grandes pointes et quatre petites, et quatre gemmes qui luisent au pied des grandes. */
const AZUR = (): Habit => {
  const r = 9
  const ailes: Forme[] = [arc(0, r, 0, Math.PI * 2, 0.8, 'decor', 3), arc(0, r - 1.5, 0, Math.PI * 2, 0.35, 'lumiere', 3)]
  const coque: Forme[] = []
  // (les runes : de petits traits vifs entre les deux cercles)
  for (let k = 0; k < 16; k++) if (k % 2 === 1) ailes.push(lueur(barre(...P(r - 1.6, (k * Math.PI) / 8), ...P(r + 0.3, (k * Math.PI) / 8), 0.45), 'lumiere', 5))
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    ailes.push(...eclat(...P(r, a), a, 4.8, 1.25, 'decor', 'lumiere'))
    ailes.push(...eclat(...P(r, a + Math.PI / 4), a + Math.PI / 4, 2.6, 0.85, 'decor', 'lumiere'))
    const [x, y] = P(r, a)
    coque.push(bille(x, y, 1.1, 'decor'), { pts: ovale(x, y, 0.6, 0.6, 8), mat: 'lumiere', relief: 'emis' })
  }
  return { ailes, coque }
}

/** Par modèle, par identifiant d'apparence : son habit. */
export const HABITS: Record<string, Record<string, (cran: number) => Habit>> = {
  prisme: { saphir: SAPHIR, amethyste: AMETHYSTE, onyx: ONYX },
  neant: { venin: VENIN, sang: SANG, pale: PALE },
  tesseract: { or: OR, absinthe: ABSINTHE, azur: AZUR },
}
