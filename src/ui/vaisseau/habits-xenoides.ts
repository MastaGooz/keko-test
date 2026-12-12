/**
 * LES HABITS DES APPARENCES À DÉBLOQUER — xenoides (Keko, 12/12 : « fais-moi la même chose pour tous les vaisseaux » — voir
 * `ADebloquer.habit` dans `peaux.ts` et les trois du Chasseur, le style validé).
 *
 * Des BÊTES : ce qui dépasse de leur silhouette est organique (épines, cornes, dard, branchies, bubons), ce qui est posé
 * dessus se lit comme une peau (fissures, ocelles, veines, lueurs). D'autant plus travaillé que la mission est difficile :
 * la 1re de la liste simple, la 3e (un boss) la plus ornée. Rien sous ce que l'arme pose sur la bête (les tentacules du
 * Kraken sur ses flancs, la tête du Crachat devant la Vouivre).
 */
import { barre, ovale } from './rendu-vaisseau.ts'
import type { Forme, Habit, Matiere } from './rendu-vaisseau.ts'

const COTES = [-1, 1]
const plaque = (pts: [number, number][], mat: Matiere, penche?: number): Forme => ({ pts, mat, relief: 'plat', ...(penche === undefined ? {} : { penche }) })
const bille = (x: number, y: number, r: number, mat: Matiere): Forme => ({ pts: ovale(x, y, r, r, 8), mat, relief: 'dome', dome: { x, y, rx: r, ry: r } })
const lueur = (x: number, y: number, r: number, mat: Matiere, ton: number): Forme => ({ pts: ovale(x, y, r, r, 8), mat, relief: 'lueur', ton })
/** Une ligne brisée, segment par segment (une fissure, une veine). */
const trait = (pts: [number, number][], e: number, mat: Matiere): Forme[] => pts.slice(1).map(([x, y], k) => plaque(barre(pts[k][0], pts[k][1], x, y, e), mat))
/** Une épine : sa base (deux points sur le corps) et sa pointe. */
const epine = (b0: [number, number], b1: [number, number], pointe: [number, number], mat: Matiere): Forme => plaque([b0, pointe, b1], mat)

// LE KRAKEN (coque 10) : le thorax de x 1 à 7,6 (± 3,5), l'abdomen de 2,2 à −6 (± 5,3), ses deux sacs de chair centrés
// en (−1,8 ; ± 3,1), la queue jusqu'à −10 ; les tentacules partent des flancs (± 4,3 à 5,2) et s'étalent sur les côtés —
// l'habit se tient sur l'échine, les sacs, la queue et l'arrière, que rien ne couvre.

/**
 * VOLCAN (Kraken, 1re) : une bête de roche refroidie — des FISSURES DE LAVE sur ses sacs et sa queue, et la queue
 * hérissée de pointes de roche rougies, comme une coulée figée.
 */
const KRAKEN_VOLCAN = (): Habit => ({
  ailes: [],
  coque: [
    // (les pointes de roche de la queue, couchées vers l'arrière — elles dépassent de la silhouette —, la pointe rougie)
    ...COTES.flatMap((s) => [
      epine([-5.2, s * 2.2], [-6.8, s * 2.5], [-8.6, s * 4.8], 'os'),
      bille(-8.3, s * 4.4, 0.35, 'decor'),
      epine([-7.4, s * 2], [-8.8, s * 1.7], [-10.8, s * 3.8], 'os'),
      bille(-10.5, s * 3.5, 0.32, 'decor'),
    ]),
    epine([-9.4, -1], [-9.4, 1], [-13, 0], 'os'),
    bille(-12.5, 0, 0.35, 'decor'),
    // (les fissures de lave, en zigzag, sur chaque sac et le long de la queue)
    ...COTES.flatMap((s) => trait([[1.2, s * 3.3], [0.2, s * 2.6], [-0.9, s * 3.5], [-2.2, s * 2.7], [-3.4, s * 3.4], [-4.4, s * 2.9]], 0.32, 'decor')),
    ...trait([[-5.6, 0.3], [-6.8, -0.4], [-8, 0.3], [-9.2, -0.2]], 0.3, 'decor'),
  ],
})

/**
 * TOXIQUE (Kraken, 2e) : une bête qui prévient — des OCELLES vertes sur ses sacs, une crête d'épines à pointe de venin sur
 * l'échine, et au bout de la queue un DARD recourbé d'où perle une goutte de venin.
 */
const KRAKEN_TOXIQUE = (): Habit => ({
  ailes: [],
  coque: [
    // (le dard de la queue, qui prolonge la silhouette, et sa goutte)
    plaque([[-9.6, -1.2], [-11.6, -1.1], [-13.6, 0.2], [-14.6, 1.6], [-13.2, 0.9], [-11.4, 1], [-9.6, 1.2]], 'os'),
    bille(-14.4, 1.9, 0.55, 'decor'),
    // (les ocelles : un anneau de venin, l'œil sombre au milieu)
    ...COTES.flatMap((s) => [[-0.4, 3.1, 0.85], [-3, 3.1, 0.7]].flatMap(([x, y, r]) => [bille(x, s * y, r, 'decor'), bille(x, s * y, r * 0.5, 'chitine')])),
    // (la crête d'épines sur l'échine, couchées vers l'arrière, la pointe trempée de venin)
    ...[1.6, -0.6, -2.8, -5].flatMap((x) => [
      epine([x + 0.6, -0.55], [x + 0.6, 0.55], [x - 1.4, 0], 'os'),
      epine([x - 0.6, -0.25], [x - 0.6, 0.25], [x - 1.4, 0], 'decor'),
    ]),
  ],
})

/**
 * IVOIRE (Kraken, la récompense du boss) : la plus ornée — un os blanchi ciselé de rouge : une COURONNE de cinq cornes
 * au bout de la queue, des vertèbres d'os sur l'échine, des marques de sang sur les sacs, et sur le thorax un CŒUR DE SANG serti d'os, qui luit.
 */
const KRAKEN_IVOIRE = (): Habit => ({
  ailes: [],
  coque: [
    // (la couronne de la queue : cinq cornes d'os en éventail, celle du milieu la plus longue, chacune perlée de sang)
    epine([-9.4, -0.8], [-9.4, 0.8], [-14.2, 0], 'os'),
    bille(-13.4, 0, 0.32, 'decor'),
    ...COTES.flatMap((s) => [
      plaque([[-8.8, s * 0.9], [-11.6, s * 2.6], [-12.6, s * 2.9], [-9.6, s * 1.6]], 'os'),
      bille(-12, s * 2.7, 0.3, 'decor'),
      plaque([[-7.6, s * 1.6], [-9.2, s * 4], [-10.2, s * 4.6], [-8.6, s * 2.2]], 'os'),
      bille(-9.7, s * 4.3, 0.3, 'decor'),
    ]),
    // (les marques de sang sur les sacs : deux chevrons par sac, pointés vers l'avant)
    ...COTES.flatMap((s) => [0.4, -2.2].flatMap((x) => [plaque(barre(x, s * 2.2, x + 1, s * 3.2, 0.3), 'decor'), plaque(barre(x + 1, s * 3.2, x, s * 4.2, 0.3), 'decor')])),
    // (les vertèbres d'os sur l'échine, chacune une perle rouge)
    ...[0.4, -1.4, -3.2, -5, -6.8].flatMap((x, k) => [plaque([[x + 0.8, 0], [x - 0.2, -0.9], [x - 0.9, 0], [x - 0.2, 0.9]], 'os'), ...(k % 2 === 0 ? [bille(x - 0.1, 0, 0.25, 'decor')] : [])]),
    // (le cœur de sang, serti d'os, qui luit)
    bille(4, 0, 1.25, 'os'),
    { pts: ovale(4, 0, 0.9, 0.8, 10), mat: 'decor', relief: 'dome', dome: { x: 4, y: 0, rx: 0.9, ry: 0.8 } },
    { pts: ovale(4.2, -0.2, 0.32, 0.26, 6), mat: 'decor', relief: 'emis' },
  ],
})

// LA VOUIVRE (coque 11) : une masse bosselée centrée en 0 (8,2 × 4,9), une bosse derrière en (−5,4 ; −1,3), une tête
// renflée en (6,4 ; 0,5) ; ses deux pustules propulsives en (−2,6 ; ± 6). Le Crachat pose une tête devant (x > 7), les
// Mines un amas sur le dos (−1,4 ; 0), la Traînée une poche derrière (x < −8) : l'habit tient les flancs.

/**
 * DORÉE (Vouivre, 1re) : des écailles d'or qui se soulèvent — une frange de grandes écailles d'ambre en pointe sur chaque
 * flanc avant, couchées vers l'arrière, et une paire derrière les pustules.
 */
const VOUIVRE_DOREE = (): Habit => {
  // (une écaille : une feuille d'ambre au bord de lie, la pointe vers l'arrière et le dehors)
  const ecaille = (x: number, y: number, s: number, l: number): Forme[] => [
    plaque([[x + 1.4, s * (y - 0.9)], [x + 0.6, s * (y + 0.9)], [x - l * 0.55, s * (y + l)], [x - 1.4, s * (y - 0.3)]], 'lie'),
    plaque([[x + 1, s * (y - 0.6)], [x + 0.35, s * (y + 0.7)], [x - l * 0.55 + 0.35, s * (y + l - 0.55)], [x - 1, s * (y - 0.15)]], 'decor'),
  ]
  // (posées PAR-DESSUS le bord du corps, la pointe bien dehors — sous lui, la masse les mangeait)
  return {
    ailes: [],
    coque: COTES.flatMap((s) => [...ecaille(6.6, 2.6, s, 2.6), ...ecaille(4.2, 3.8, s, 2.8), ...ecaille(1.4, 4.4, s, 2.6), ...ecaille(-6.4, 3, s, 2.6), bille(2.2, s * 2.6, 0.45, 'decor'), bille(-1.6, s * 2.2, 0.4, 'decor')]),
  }
}

/**
 * PESTE (Vouivre, 2e) : une bête qui pourrit vivante — deux PLAIES ouvertes sur le dos où l'on voit ses côtes, des BUBONS
 * cernés de noir qui crèvent sa silhouette, et des coulures de venin qui en suintent.
 */
const VOUIVRE_PESTE = (): Habit => {
  const bubon = (x: number, y: number, r: number): Forme[] => [bille(x, y, r * 1.3 + 0.25, 'suie'), bille(x, y, r, 'decor'), bille(x + r * 0.3, y - r * 0.3, r * 0.3, 'os')]
  // (une plaie : un trou sombre, ourlé de lie, trois côtes d'os en travers)
  const plaie = (x: number, y: number, rx: number, ry: number): Forme[] => [
    { pts: ovale(x, y, rx + 0.35, ry + 0.35, 14), mat: 'lie', relief: 'plat' },
    { pts: ovale(x, y, rx, ry, 14), mat: 'suie', relief: 'plat' },
    ...[-0.55, 0, 0.55].map((q) => plaque(barre(x + q * rx * 1.1 + 0.25, y - ry * 0.85, x + q * rx * 1.1 - 0.25, y + ry * 0.85, 0.26), 'os')),
  ]
  return {
    ailes: [],
    coque: [
      ...plaie(1.6, 1.6, 2.2, 1.3),
      ...plaie(-4.6, -1.8, 1.8, 1.2),
      // (les coulures de venin, qui partent des bubons vers l'arrière)
      ...trait([[5, 4.4], [3.8, 4.8], [2.6, 4.5]], 0.34, 'decor'),
      ...trait([[-7.4, 2.4], [-8.4, 2.9], [-9.4, 2.6]], 0.34, 'decor'),
      ...trait([[1.6, -4.9], [0.4, -5.3], [-0.6, -5]], 0.34, 'decor'),
      // (les bubons, qui dépassent du contour)
      ...bubon(5.8, 4.2, 1.1),
      ...bubon(2.4, -4.9, 0.95),
      ...bubon(-7, 2.2, 0.9),
      ...bubon(6.9, -2.8, 0.7),
    ],
  }
}

/**
 * MARAIS (Vouivre, la récompense du boss) : la plus ornée — une bête des eaux dormantes : de part et d'autre de la tête,
 * trois BRANCHIES plumeuses (comme un axolotl), une crête de nageoire le long de l'échine, des taches de mousse, et des
 * LUEURS qui battent sur ses flancs, une perle qui luit sur le front.
 */
const VOUIVRE_MARAIS = (): Habit => {
  // (une branchie : une tige de lie, des barbes de venin de part et d'autre)
  const branchie = (x0: number, y0: number, x1: number, y1: number): Forme[] => {
    const f: Forme[] = [plaque(barre(x0, y0, x1, y1, 0.42), 'lie')]
    for (const q of [0.3, 0.55, 0.8]) {
      const x = x0 + (x1 - x0) * q
      const y = y0 + (y1 - y0) * q
      const lx = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0)
      const ly = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0)
      for (const c of [-1, 1]) f.push(plaque(barre(x, y, x - lx * 0.9 - ly * c * 0.9, y - ly * 0.9 + lx * c * 0.9, 0.22), 'decor'))
    }
    f.push(bille(x1, y1, 0.38, 'decor'))
    return f
  }
  return {
    ailes: COTES.flatMap((s) => [
      ...branchie(5.4, s * 2.8, 4.4, s * 7.4),
      ...branchie(4.2, s * 3.2, 2, s * 7.2),
      ...branchie(6.4, s * 2.4, 6.6, s * 6.6),
    ]),
    coque: [
      // (la crête de nageoire, une membrane festonnée sur l'échine, ses rayons d'os)
      plaque([[4.4, 0], [3.4, -0.9], [1.6, -0.5], [0, -1], [-1.8, -0.6], [-3.6, -1.1], [-5.4, -0.7], [-7, -0.9], [-7.8, 0], [-5.4, 0.35], [-1.8, 0.35], [1.6, 0.35]], 'decor'),
      ...[3, 0.8, -1.4, -3.6, -5.8].map((x) => plaque(barre(x + 0.4, 0.2, x - 0.4, -0.8, 0.14), 'os')),
      // (la mousse : des taches sombres)
      ...([[2.4, 2.6, 0.9], [-3.2, 2.8, 0.8], [0.4, -3.2, 0.75], [-5.4, -3.4, 0.7], [5.4, -1.8, 0.6]] as [number, number, number][]).map(([x, y, r]) => bille(x, y, r, 'lie')),
      // (les lueurs qui battent sur les flancs)
      ...COTES.flatMap((s) => [[3.4, 3.8], [0.8, 4.2], [-1.8, 4.3], [-4.6, 3.8], [-7, 2.8]].map(([x, y], k) => lueur(x, s * y, 0.42, 'decor', 3 + (k % 2) * 2))),
      // (la perle du front, sertie, qui luit)
      bille(6, 0.5, 0.9, 'os'),
      { pts: ovale(6, 0.5, 0.62, 0.62, 10), mat: 'decor', relief: 'dome', dome: { x: 6, y: 0.5, rx: 0.62, ry: 0.62 } },
      { pts: ovale(6.15, 0.35, 0.24, 0.2, 6), mat: 'decor', relief: 'emis' },
    ],
  }
}

/** Par modèle, par identifiant d'apparence : son habit. */
export const HABITS: Record<string, Record<string, (cran: number) => Habit>> = {
  kraken: { volcan: KRAKEN_VOLCAN, toxique: KRAKEN_TOXIQUE, ivoire: KRAKEN_IVOIRE },
  vouivre: { doree: VOUIVRE_DOREE, peste: VOUIVRE_PESTE, marais: VOUIVRE_MARAIS },
  // (LE DÉVOREUR : un ver qui ondule — une forme fixe de `coque` ne suivrait pas ses anneaux (sa tête est en 6,6 au hangar, en
  // 0 en vol) ; seul son MOTIF, posé anneau par anneau, le suit : trois motifs à lui dans `formesDuVer` — voir `MotifDuVer`)
  mante: { dune: () => ({ ailes: [], coque: [], motif: 'dune' }), givre: () => ({ ailes: [], coque: [], motif: 'givre' }), toxine: () => ({ ailes: [], coque: [], motif: 'toxine' }) },
}
