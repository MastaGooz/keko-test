/**
 * LES HABITS DES APPARENCES À DÉBLOQUER — empire (Keko, 12/12 : « fais-moi la même chose pour tous les vaisseaux » — voir
 * `ADebloquer.habit` dans `peaux.ts` et les trois du Chasseur, le style validé).
 *
 * LA SALAMANDRE (coque 5) : un corps rond et trapu, la verrière à (2,4 ; 0), l'échine d'acier de 0,5 à −7, deux réservoirs
 * en nacelles centrés en (−2 ; ±7,6), 5,4 × 2,1 ; le lance-flammes dans l'axe, du nez à 10,6, le mortier du napalm sur le
 * dos de −4,4 à 1,4.
 * L'INGÉNIEUR (coque 7) : un caisson de ±7,4 × ±4,4, la cabine de 4 à 6,6, deux caissons latéraux de y 4 à 7,4 (x −6 à
 * 4,4) ; le lance-tourelles couvre le dos (x −5,6 à 2,6, y ±2,6), le lance-scie la proue (x 6,2 à 9,6, y ±4,2).
 */
import { barre, ovale, type Forme, type Habit, type Matiere } from './rendu-vaisseau.ts'

const COTES = [-1, 1]
const plaque = (pts: [number, number][], mat: Matiere, penche?: number): Forme => ({ pts, mat, relief: 'plat', ...(penche === undefined ? {} : { penche }) })
const bille = (x: number, y: number, r: number, mat: Matiere): Forme => ({ pts: ovale(x, y, r, r, 8), mat, relief: 'dome', dome: { x, y, rx: r, ry: r } })
const lueur = (x: number, y: number, rx: number, ry: number, mat: Matiere): Forme => ({ pts: ovale(x, y, rx, ry, 8), mat, relief: 'emis' })

// ——— LA SALAMANDRE ———

/** GIVRE (1re) : un brasier gelé — une gerbe de cristaux de glace à la poupe de chaque réservoir, qui déborde de la silhouette, et le nez du réservoir pris dans le givre. */
const SALAMANDRE_GIVRE = (): Habit => ({
  ailes: COTES.flatMap((s) => [
    // (la gerbe de cristaux, à la poupe et au flanc du réservoir : vers l'arrière, en biais, vers l'extérieur)
    plaque([[-5.6, s * 7.4], [-9.6, s * 8.4], [-6.6, s * 8.9]], 'glace'),
    plaque([[-4.4, s * 8.6], [-7.8, s * 11.4], [-6.4, s * 8.6]], 'glace'),
    plaque([[-2.4, s * 9.2], [-4, s * 11.6], [-4.4, s * 9.2]], 'glace'),
    plaque([[-6.2, s * 6.2], [-8.8, s * 6.2], [-6.8, s * 7.3]], 'glace'),
    // (le nez du réservoir pris dans le givre)
    plaque([[3.6, s * 7.6], [2.8, s * 6.1], [1.6, s * 5.8], [2, s * 6.8], [1.4, s * 7.6], [2, s * 8.4], [1.6, s * 9.4], [2.8, s * 9.1]], 'perle'),
  ]),
  coque: [],
})

/** Un cristal de soufre : deux faces, la claire et l'ombrée, de la base (x0 ; y0) à la pointe (x1 ; y1). */
const cristal = (x0: number, y0: number, x1: number, y1: number, l: number): Forme[] => {
  const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy)
  const px = (-dy / n) * l, py = (dx / n) * l
  return [plaque([[x0 + px, y0 + py], [x1, y1], [x0, y0]], 'decor'), plaque([[x0, y0], [x1, y1], [x0 - px, y0 - py]], 'decor2')]
}

/** SOUFRE (2e) : des grappes de cristaux de soufre qui poussent sur les réservoirs, des évents de bile sur les grilles de chaleur, qui coulent vers la poupe. */
const SALAMANDRE_SOUFRE = (): Habit => ({
  ailes: COTES.flatMap((s) => [
    // (les grappes de cristaux, sur le flanc extérieur du réservoir : elles dépassent)
    ...cristal(-1.2, s * 9, -1.6, s * 12.2, 0.75),
    ...cristal(0.4, s * 8.8, 1.8, s * 11.2, 0.6),
    ...cristal(-3, s * 9, -4.8, s * 11.4, 0.65),
    ...cristal(-5.6, s * 8.6, -8.4, s * 9.6, 0.55),
  ]),
  coque: [
    // (les évents de bile : une bouche cerclée par grille de chaleur, sa coulée vers la poupe)
    ...COTES.flatMap((s) => [
      plaque([[-4.8, s * 2.4], [-7.6, s * 2.6], [-8.2, s * 2.95], [-7.6, s * 3.3], [-4.8, s * 3.4]], 'bile'),
      bille(-4.9, s * 2.9, 0.95, 'decor2'),
      bille(-4.9, s * 2.9, 0.62, 'bile'),
    ]),
  ],
})

/** MAGMA (3e, le boss) : la plus ornée — les réservoirs couverts de croûtes de roche noire fendues de lave, des cornes d'obsidienne qui débordent, une crête de roche à la poupe, des fissures de lave sur le corps, un cœur de lave qui luit. */
const SALAMANDRE_MAGMA = (): Habit => ({
  ailes: COTES.flatMap((s) => [
    // (les croûtes de roche sur le réservoir : la lave se lit entre elles)
    plaque([[3, s * 6.6], [1.2, s * 5.8], [0.6, s * 7.2], [1, s * 8.6], [0.5, s * 9.4], [2.4, s * 8.9], [3.3, s * 7.8]], 'decor2'),
    plaque([[0, s * 5.7], [-2.6, s * 5.6], [-2.2, s * 7], [-2.9, s * 8.4], [-2.2, s * 9.7], [0.1, s * 9.6], [0.4, s * 8.3], [-0.2, s * 7.2]], 'decor2'),
    plaque([[-3.4, s * 5.7], [-6.4, s * 6.3], [-7.2, s * 7.6], [-6.6, s * 9], [-3.6, s * 9.6], [-3.1, s * 8.2], [-3.8, s * 7]], 'decor2'),
    // (des cornes d'obsidienne sur le flanc : elles débordent vers l'arrière)
    plaque([[0.6, s * 9.4], [-1.6, s * 12.4], [-1.4, s * 9.6]], 'decor2'),
    plaque([[-2.8, s * 9.5], [-5.4, s * 11.8], [-4.6, s * 9.3]], 'decor2'),
    plaque([[-5.6, s * 8.6], [-9.2, s * 9.6], [-7, s * 7.8]], 'decor2'),
  ]),
  coque: [
    // (la crête de roche à la poupe : trois cornes)
    plaque([[-8.2, 0.7], [-11, 0], [-8.2, -0.7]], 'decor2'),
    ...COTES.map((s) => plaque([[-7.8, s * 3.4], [-10.4, s * 5], [-8.6, s * 2.4]], 'decor2')),
    // (les fissures de lave sur le corps)
    ...COTES.map((s) => plaque([[4.6, s * 2.6], [3.2, s * 3.6], [1.6, s * 3.2], [0, s * 4], [0, s * 4.4], [1.6, s * 3.6], [3.2, s * 4], [4.8, s * 3]], 'decor')),
    // (le cœur de lave, serti de roche, qui luit)
    bille(-5.8, 0, 1.2, 'decor2'),
    { pts: ovale(-5.8, 0, 0.85, 0.85, 10), mat: 'decor', relief: 'dome', dome: { x: -5.8, y: 0, rx: 0.85, ry: 0.85 } },
    lueur(-5.7, -0.15, 0.35, 0.35, 'decor'),
  ],
})

// ——— L'INGÉNIEUR ———

/** DÉSERT (1re) : deux jerricans sanglés au flanc de chaque caisson, qui débordent, leur bouchon vers l'avant. */
const INGENIEUR_DESERT = (): Habit => ({
  ailes: COTES.flatMap((s) =>
    [1.8, -2.6].flatMap((x) => [
      plaque([[x + 1.2, s * 6.9], [x - 1.2, s * 6.9], [x - 1.2, s * 9.3], [x + 1.2, s * 9.3]], 'decor'),
      plaque(barre(x + 0.85, s * 7.25, x - 0.85, s * 8.95, 0.24), 'decor2'),
      plaque(barre(x + 0.85, s * 8.95, x - 0.85, s * 7.25, 0.24), 'decor2'),
      // (le bouchon)
      plaque([[x + 1.7, s * 8.4], [x + 1.2, s * 8.4], [x + 1.2, s * 9.1], [x + 1.7, s * 9.1]], 'acier'),
    ]),
  ).concat(
    // (LES CAISSONS GRIS, ENSABLÉS — Keko, 12/12 : « aucune texture sur la plaque grise » : une congère de sable au pied de
    // chacun, des traînées de poussière en biais, poussées par le vent de la course)
    COTES.flatMap((s) => [
      plaque([[-6, s * 4], [-2.6, s * 4], [-3.4, s * 4.8], [-4.6, s * 5.1], [-6, s * 5.6]], 'cuivre', s),
      plaque([[1.2, s * 4], [3.4, s * 4], [3.4, s * 4.6], [2.2, s * 4.9]], 'cuivre', s),
      ...[-1.6, 0.4, -4.2].map((x) => plaque(barre(x + 1, s * 4.5, x - 0.6, s * 6.2, 0.3), 'cuivre', s)),
    ]),
  ),
  coque: [],
  // (… ET LA PLAQUE GRISE DU DOS, ENSABLÉE — Keko, 12/12 : « aucune texture sur la plaque grise ») : des congères de sable
  // aux coins du berceau et du bloc de lancement, des rayures
  dessus: [
    ...COTES.flatMap((s) => [
      plaque([[-4.8, s * 2.6], [-3.3, s * 2.6], [-3.9, s * 1.9], [-4.8, s * 1.7]], 'cuivre'),
      plaque([[-2.1, s * 2.6], [-0.8, s * 2.6], [-0.8, s * 1.6], [-1.5, s * 2.1]], 'cuivre'),
      plaque(barre(-3.3, s * 2.45, -2.3, s * 1.9, 0.18), 'graphite'),
    ]),
    plaque([[2.6, -2.4], [1.2, -2.4], [2.6, -0.9]], 'cuivre'),
    plaque([[0.8, 2.4], [2.1, 2.4], [0.8, 1.1]], 'cuivre'),
  ],
})

/** MARINE (2e) : une étrave d'or à la proue, des pare-battages blancs pendus aux caissons, qui débordent, des hublots cerclés d'or, un filet d'or. */
const INGENIEUR_MARINE = (): Habit => ({
  ailes: COTES.flatMap((s) => [
    // (un filet d'or le long des caissons)
    plaque([[4.2, s * 6.5], [-5.8, s * 6.5], [-5.8, s * 6.85], [4.2, s * 6.85]], 'decor', s),
    // (les pare-battages, pendus au bord : ils débordent)
    ...[2.6, -0.6, -3.8].flatMap((x) => [
      { pts: ovale(x, s * 7.9, 1.05, 0.75, 12), mat: 'perle', relief: 'dome', dome: { x, y: s * 7.9, rx: 1.05, ry: 0.75 } } as Forme,
      plaque(barre(x, s * 7.2, x, s * 6.6, 0.22), 'decor'),
    ]),
    // (les hublots cerclés d'or)
    ...[3, -4.6].flatMap((x) => [bille(x, s * 5.3, 0.62, 'decor'), bille(x, s * 5.3, 0.38, 'verre')]),
    // (LES CAISSONS GRIS, PEINTS COMME UNE COQUE DE NAVIRE — Keko, 12/12 : « aucune texture sur la plaque grise » : deux
    // bandes de flottaison blanches, et entre les hublots une ancre blanche)
    plaque([[2.2, s * 4.3], [-3.8, s * 4.3], [-3.8, s * 4.65], [2.2, s * 4.65]], 'perle', s),
    plaque([[2.2, s * 6.05], [-3.8, s * 6.05], [-3.8, s * 6.35], [2.2, s * 6.35]], 'perle', s),
    plaque(barre(0.6, s * 4.9, -1.9, s * 4.9, 0.32), 'perle', s),
    plaque(barre(-0.65, s * 4.9, -0.65, s * 5.85, 0.32), 'perle', s),
    plaque([[-1.9, s * 4.9], [-1.5, s * 5.7], [-1.2, s * 4.9]], 'perle', s),
    plaque([[0.6, s * 4.9], [0.2, s * 5.7], [-0.1, s * 4.9]], 'perle', s),
  ]),
  coque: [
    // (l'étrave d'or, en pointe devant le pare-chocs)
    plaque([[9.6, 0], [8, -1.8], [7.6, -1.3], [7.6, 1.3], [8, 1.8]], 'decor'),
  ],
  // (… ET LA PLAQUE GRISE DU DOS, ASTIQUÉE COMME UN PONT — Keko, 12/12) : un liseré d'or autour du berceau et du bloc de
  // lancement, une bande blanche de chaque côté, des rivets d'or aux coins
  dessus: [
    ...COTES.flatMap((s) => [
      plaque(barre(-4.8, s * 2.5, -0.8, s * 2.5, 0.22), 'decor'),
      plaque(barre(-4.3, s * 2.05, -1.3, s * 2.05, 0.4), 'perle'),
      plaque(barre(0.8, s * 2.3, 2.6, s * 2.3, 0.2), 'decor'),
      ...([[-4.55, 2.3], [-1.05, 2.3], [1.05, 2.05], [2.35, 2.05]] as [number, number][]).map(([x, y]) => bille(x, s * y, 0.22, 'decor')),
    ]),
    plaque(barre(-4.7, -2.6, -4.7, 2.6, 0.22), 'decor'),
    plaque(barre(-0.9, -2.6, -0.9, 2.6, 0.22), 'decor'),
    plaque(barre(2.5, -2.4, 2.5, 2.4, 0.2), 'decor'),
  ],
})

/** ROUILLE (3e, le boss) : la plus ornée — des éperons soudés aux coins des caissons, des tôles rapiécées et rivetées, des dents de scie au bord, des fanaux vert d'eau qui luisent. */
const INGENIEUR_ROUILLE = (): Habit => ({
  ailes: COTES.flatMap((s) => [
    // (les éperons soudés à l'avant des caissons)
    plaque([[4.4, s * 4.2], [7.8, s * 5.3], [4.4, s * 6]], 'acier'),
    plaque([[4.4, s * 6.2], [7.2, s * 8], [4.2, s * 7.6]], 'acier'),
    // (des dents de scie au bord extérieur)
    ...[2.4, 0, -2.4, -4.8].map((x) => plaque([[x + 0.6, s * 7.3], [x, s * 8.5], [x - 0.6, s * 7.3]], 'graphite')),
    // (une tôle rapiécée, ses rivets)
    plaque([[-2.2, s * 4.3], [-5.6, s * 4.6], [-5.4, s * 6.3], [-2.4, s * 6]], 'decor'),
    ...([[-2.6, 4.7], [-5.1, 4.9], [-5, 5.9], [-2.7, 5.6]] as [number, number][]).map(([x, y]) => bille(x, s * y, 0.18, 'acier')),
    // (LES CAISSONS GRIS, RONGÉS — Keko, 12/12 : « aucune texture sur la plaque grise » : de grandes plaques de rouille et
    // leurs coulures, une soudure)
    plaque([[1.2, s * 4], [-1.8, s * 4], [-1.4, s * 4.8], [-0.6, s * 5.6], [0.6, s * 5.2], [1.4, s * 4.6]], 'cuivre', s),
    plaque(barre(-0.2, s * 5.2, -0.5, s * 6.6, 0.3), 'cuivre', s),
    plaque([[-5.9, s * 6.3], [-3.6, s * 6.3], [-4.4, s * 5.4], [-5.6, s * 5.6]], 'cuivre', s),
    ...[0, 1, 2, 3].map((k) => plaque(barre(1.4 - k * 0.7, s * (k % 2 === 0 ? 6.1 : 6.5), 0.7 - k * 0.7, s * (k % 2 === 0 ? 6.5 : 6.1), 0.18), 'graphite', s)),
    // (le fanal vert d'eau, qui luit)
    bille(2.4, s * 5.4, 1, 'graphite'),
    { pts: ovale(2.4, s * 5.4, 0.7, 0.7, 10), mat: 'decor2', relief: 'dome', dome: { x: 2.4, y: s * 5.4, rx: 0.7, ry: 0.7 } },
    lueur(2.3, s * 5.25, 0.3, 0.3, 'decor2'),
  ]),
  coque: [],
  // (… ET LA PLAQUE GRISE DU DOS, RONGÉE — Keko, 12/12) : des plaques de rouille, une soudure en zigzag, des boulons
  dessus: [
    ...COTES.flatMap((s) => [
      plaque([[-4.8, s * 2.6], [-3.1, s * 2.6], [-3.5, s * 1.9], [-4.4, s * 1.75], [-4.8, s * 2]], 'cuivre'),
      plaque([[-2.2, s * 2.6], [-1, s * 2.5], [-1.2, s * 1.8], [-1.9, s * 2]], 'cuivre'),
      ...[-3, -2.6, -2.2].map((x, k) => plaque(barre(x, s * (k % 2 === 0 ? 2.45 : 1.95), x + 0.4, s * (k % 2 === 0 ? 1.95 : 2.45), 0.16), 'graphite')),
      ...([[-4.55, 2.35], [-1.05, 2.35], [1.05, 2.1], [2.35, 2.1]] as [number, number][]).map(([x, y]) => bille(x, s * y, 0.24, 'graphite')),
    ]),
    plaque([[2.6, -2.4], [1.3, -2.4], [1.6, -1.6], [2.6, -1.3]], 'cuivre'),
    plaque([[1.1, 2.4], [2.2, 2.4], [1.6, 1.6]], 'cuivre'),
  ],
})

/** Par modèle, par identifiant d'apparence : son habit. */
export const HABITS: Record<string, Record<string, (cran: number) => Habit>> = {
  salamandre: { givre: SALAMANDRE_GIVRE, soufre: SALAMANDRE_SOUFRE, magma: SALAMANDRE_MAGMA },
  ingenieur: { desert: INGENIEUR_DESERT, marine: INGENIEUR_MARINE, rouille: INGENIEUR_ROUILLE },
}
