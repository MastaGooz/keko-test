/**
 * L'ASTÉROÏDE EN PIXEL ART (Keko : « on peut donner un aspect plus travaillé à la texture des astéroïdes ? », puis,
 * pour les filons : « peut-être rework la structure des astéroïdes pour un ensemble plus cohérent avec les veines »,
 * puis, le 11/11 : « rework un peu les astéroïdes pour un meilleur rendu »).
 *
 * Une roche EN FACETTES : le polygone (une silhouette de caillou, des pans inégaux, un peu aplatie) est pavé par un
 * Voronoï de quelques graines tirées de la sienne (elles tournent avec lui), et chaque cellule est un PAN D'UN DÔME qui
 * prend la lumière selon sa place (la lumière vient d'en haut à gauche, un peu de face) — la roche entière se lit en
 * volume, claire en haut à gauche, sombre en bas à droite, et en tournant les pans changent de ton l'un après l'autre.
 * Entre les blocs, des JOINTS sombres d'un pixel ; et LES VEINES DE MINERAI SONT DES ARÊTES COLORÉES : un joint sur
 * quatre sur une roche pauvre, tous sur une riche, d'un pixel, de la teinte du minerai, vives sur un pan éclairé,
 * éteintes dans l'ombre, un pixel sombre dessous — c'est la même structure qui fait la roche et ses filons (les joints
 * larges à nodules ronds, essayés : « des plaques et des ronds, pas beau »). Par-dessus : un GRAIN (un bruit fractal
 * seedé, quantifié à un ton, seuillé), des CRATÈRES sur les grosses, une LUMIÈRE DE BORD sur l'arête éclairée et une
 * ombre sur l'arête opposée, un liseré sombre. LA COULEUR DE LA ROCHE DIT SON MINERAI : grise pour le fer, ocre pour
 * l'or, bleutée pour le cristal ; des PÉPITES incrustées disent la richesse. Le cristal scintille sur ses veines.
 *
 * Tout est fonction de la graine et du temps : rien n'est stocké, et le même astéroïde se redessine pareil.
 */
import * as noyau from 'pixelfx'
import { drawGem, Layer } from 'pixelfx/fx/pickups/_lib'
import { tire, type Asteroide, type Minerai, type Pepite } from '../../logic/vaisseau/jeu.ts'

export type PeintreRoche = {
  poly(pts: number[][], c: number | ((x: number, y: number) => number), a?: number): void
  circle(x: number, y: number, r: number, c: number, a?: number): void
  arc(x: number, y: number, r: number, w: number, a0: number, a1: number, c: number, a?: number): void
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, a?: number): void
}
type Noyau = { fit(palette: string[], n: number): number[]; scale(c: number, k: number): number; fbm(x: number, y: number, seed?: number, octaves?: number): number; PAL: Record<string, string[]> }
const N = noyau as unknown as Noyau

/** Les trois roches, du sombre au clair, huit tons : la grise, l'ocre, la bleutée. */
const ROCHES = [
  N.fit(N.PAL.stone, 8),
  N.fit(['#120d08', '#2a1e14', '#47321e', '#69492a', '#8e6638', '#b08a58', '#d2b088', '#f0dcc0'], 8),
  N.fit(['#0a0e18', '#1a2232', '#2c3a50', '#425470', '#5c7090', '#7f94b4', '#a8bcd6', '#d8e6f8'], 8),
]
/** Les teintes des trois minerais (sombre → clair → blanc) : l'acier du fer, l'or, la turquoise du cristal. Les pépites, les veines et les compteurs les partagent. */
export const TEINTES_MINERAI: Record<Minerai, number[]> = {
  fer: N.fit(['#243040', '#5a7088', '#a4b8cc', '#e8f0f8', '#ffffff'], 5),
  or: N.fit(['#3a2a06', '#b8860b', '#ffd23a', '#fff6c0', '#ffffff'], 5),
  cristal: N.fit(['#063a30', '#10a080', '#3ff0c8', '#b8fff0', '#ffffff'], 5),
}
/** LES SUPER CRISTAUX, VIOLETS (Keko, 02/12 — voir `invasion.superCristal`) : libres, et sertis dans une roche violette. */
export const TEINTES_SUPER = N.fit(['#2a0a50', '#7a28c8', '#b866ff', '#ecd0ff', '#ffffff'], 5)
/** LA PIERRE D'UNE ROCHE VIOLETTE (voir `derive.violette`) : une obsidienne violacée, sombre, pour que ses cristaux ressortent. */
export const PIERRE_VIOLETTE = N.fit(['#0e0816', '#1e1430', '#2e2044', '#40305c', '#544074', '#6c5490', '#8a70ac', '#b09ccc'], 8)
/** La lumière du monde : d'en haut à gauche, un peu de face (le z). Les astéroïdes ET le vaisseau la prennent. */
export const LUMIERE = { x: -0.55, y: -0.72, z: 0.42 }

/**
 * Les sommets du polygone de la roche, tirés de sa graine, tournés, RELATIFS au centre. Une silhouette de CAILLOU, pas
 * de patate : six à neuf sommets à des angles inégaux (des pans longs, des pans courts), et la roche est un peu aplatie
 * sur un de ses axes — toujours dans le cercle de son rayon, celui que la règle heurte.
 */
function sommets(a: Asteroide, cosA: number, sinA: number): { pts: number[][]; aplat: number } {
  const n = 6 + Math.floor(tire(a.graine, 1) * 4)
  const aplat = 0.76 + 0.24 * tire(a.graine, 3)
  const pts: number[][] = []
  for (let k = 0; k < n; k++) {
    const th = ((k + (tire(a.graine, 4, k) - 0.5) * 0.7) / n) * Math.PI * 2
    const r = a.rayon * (0.74 + 0.26 * tire(a.graine, 2, k))
    const lx = Math.cos(th) * r
    const ly = Math.sin(th) * r * aplat
    pts.push([lx * cosA - ly * sinA, lx * sinA + ly * cosA])
  }
  return { pts, aplat }
}

/**
 * LA COULEUR DE LA ROCHE DIT SON MINERAI (Keko, 09/11 : « la couleur de la roche doit indiquer le minerai, ce qui
 * permet aux veines et aux pépites d'indiquer la richesse ») : le fer dans la grise, l'or dans l'ocre, le cristal dans
 * la bleutée. Les morceaux d'un astéroïde éclaté en sont. (Tirée de la graine avant, purement esthétique.)
 */
const ROCHE_DU: Record<Minerai, number[]> = { fer: ROCHES[0], or: ROCHES[1], cristal: ROCHES[2] }
export const rocheDe = (minerai: Minerai): number[] => ROCHE_DU[minerai]

/** Une cellule de la roche : son point (tourné, relatif au centre), le ton de sa facette. */
type Cellule = { x: number; y: number; ton: number }
/** Un cratère : son centre (tourné, relatif au centre), son rayon. */
type Cratere = { x: number; y: number; r: number }

/**
 * Dessine l'astéroïde `a` dans le peintre, son centre en (cx, cy) (coordonnées du tampon), tourné de son angle à
 * l'instant t. Le peintre est supposé placé à l'origine.
 */
export function dessinerAsteroide(p: PeintreRoche, a: Asteroide, t: number, cx: number, cy: number): void {
  const C = rocheDe(a.minerai)
  const T = TEINTES_MINERAI[a.minerai]
  const angle = a.angle0 + t * a.vitesseAngulaire
  const R = a.rayon
  const cosA = Math.cos(angle)
  const sinA = Math.sin(angle)
  const { pts, aplat } = sommets(a, cosA, sinA)
  const n = pts.length

  // LES FACETTES : des graines dans la roche, tournées avec elle, ÉCARTÉES l'une de l'autre (de quatre candidates, la
  // plus loin des précédentes : deux graines collées faisaient une facette en éclat et une veine en flaque) — peu sur
  // une petite roche, qui n'était plus que des joints
  const nc = R < 6.5 ? 2 : R < 8 ? 3 : 3 + Math.floor((R - 5.5) / 2.2)
  const locales: number[][] = []
  for (let i = 0; i < nc; i++) {
    let mieux = [0, 0]
    let ecart = -1
    for (let k = 0; k < 4; k++) {
      const th = tire(a.graine, 30, i, k) * Math.PI * 2
      const d = R * (0.12 + 0.6 * Math.sqrt(tire(a.graine, 31, i, k)))
      const c = [Math.cos(th) * d, Math.sin(th) * d * aplat]
      let e = Infinity
      for (const o of locales) e = Math.min(e, Math.hypot(c[0] - o[0], c[1] - o[1]))
      if (e > ecart) (ecart = e), (mieux = c)
    }
    locales.push(mieux)
  }
  // LE VOLUME : chaque facette est un pan d'un DÔME — sa normale est celle du dôme en son point (droit vers nous au
  // centre, couchée vers le bord), un peu bousculée ; son ton est la lumière qu'elle reçoit. La roche entière se lit
  // donc éclairée d'en haut à gauche et sombre en bas à droite, et les pans changent de ton un à un quand elle tourne
  const cellules: Cellule[] = locales.map(([lx, ly], i) => {
    const x = lx * cosA - ly * sinA
    const y = lx * sinA + ly * cosA
    const q = Math.min(0.92, Math.hypot(lx, ly / aplat) / (R * 0.8))
    const l = Math.hypot(x, y) || 1
    const bx = (tire(a.graine, 32, i) - 0.5) * 0.5
    const by = (tire(a.graine, 33, i) - 0.5) * 0.5
    const nx = (x / l) * q + bx * cosA - by * sinA
    const ny = (y / l) * q + bx * sinA + by * cosA
    const nz = Math.sqrt(Math.max(0.05, 1 - q * q))
    const eclat = (nx * LUMIERE.x + ny * LUMIERE.y + nz * LUMIERE.z) / Math.hypot(nx, ny, nz)
    const ton = eclat > 0.78 ? 6 : eclat > 0.56 ? 5 : eclat > 0.34 ? 4 : eclat > 0.12 ? 3 : eclat > -0.12 ? 2 : 1
    return { x, y, ton }
  })
  // LES VEINES : DES ARÊTES COLORÉES (Keko : « colorer les arêtes de la couleur du minerai, là ça fait juste des
  // plaques et des ronds ») — chaque joint entre deux blocs est, ou non, une veine, tiré de la paire et de la richesse :
  // une roche pauvre a un joint sur quatre de minerai, une riche les a tous ; au moins un, celui du premier bloc avec
  // son plus proche voisin, pour qu'on lise toujours le minerai
  const veines = new Set<number>()
  for (let i = 0; i < nc; i++) for (let j = i + 1; j < nc; j++) if (tire(a.graine, 34, i, j) < a.richesse) veines.add(i * 64 + j)
  {
    let j = -1
    let dj = Infinity
    for (let k = 1; k < nc; k++) {
      const d = Math.hypot(cellules[k].x - cellules[0].x, cellules[k].y - cellules[0].y)
      if (d < dj) (dj = d), (j = k)
    }
    if (j > 0) veines.add(j)
  }
  // LES CRATÈRES (les grosses roches seules : un, puis deux) : un creux rond, sa paroi côté lumière dans l'ombre, la
  // paroi d'en face éclairée — ce qui dit « astéroïde » plutôt que « caillou »
  const crateres: Cratere[] = []
  for (let i = 0; i < (R >= 12 ? 2 : R >= 8.5 ? 1 : 0); i++) {
    const th = tire(a.graine, 15, i) * Math.PI * 2
    const d = R * (0.15 + 0.3 * tire(a.graine, 16, i))
    const lx = Math.cos(th) * d
    const ly = Math.sin(th) * d * aplat
    crateres.push({ x: lx * cosA - ly * sinA, y: lx * sinA + ly * cosA, r: Math.max(1.7, R * (0.15 + 0.08 * tire(a.graine, 17, i))) })
  }

  // le liseré : le même polygone, un pixel plus large
  p.poly(pts.map(([x, y]) => [cx + x * (1 + 1.3 / R), cy + y * (1 + 1.3 / R)]), C[0])
  // la roche : la facette du pixel, son ton, le grain, les joints, les veines, les cratères, la lumière de bord
  const scintille = Math.sin(t * 3) > 0.7
  p.poly(pts.map(([x, y]) => [cx + x, cy + y]), (x, y) => {
    const dx = x - cx
    const dy = y - cy
    const d = Math.hypot(dx, dy)
    // les deux cellules les plus proches
    let c1 = 0
    let c2 = 0
    let d1 = Infinity
    let d2 = Infinity
    for (let i = 0; i < nc; i++) {
      const dd = Math.hypot(dx - cellules[i].x, dy - cellules[i].y)
      if (dd < d1) (d2 = d1), (c2 = c1), (d1 = dd), (c1 = i)
      else if (dd < d2) (d2 = dd), (c2 = i)
    }
    // la distance À L'ARÊTE entre les deux facettes (la médiatrice de leurs graines), en pixels : un trait d'épaisseur
    // constante (la différence des deux distances s'élargissait en flaque loin de deux graines proches)
    const vx = cellules[c2].x - cellules[c1].x
    const vy = cellules[c2].y - cellules[c1].y
    const lv = Math.hypot(vx, vy) || 1
    const joint = (d2 * d2 - d1 * d1) / (2 * lv)
    // la facette voisine est-elle du côté de la lampe ? (alors ce pixel est le bord éclairé de son bloc)
    const voisinLumiere = (vx / lv) * LUMIERE.x + (vy / lv) * LUMIERE.y
    // la distance au bord : au pan le plus proche du polygone
    let auBord = Infinity
    for (let k = 0; k < n; k++) {
      const [x0, y0] = pts[k]
      const [x1, y1] = pts[(k + 1) % n]
      const ex = x1 - x0
      const ey = y1 - y0
      const u = Math.max(0, Math.min(1, ((dx - x0) * ex + (dy - y0) * ey) / (ex * ex + ey * ey)))
      auBord = Math.min(auBord, Math.hypot(dx - x0 - ex * u, dy - y0 - ey * u))
    }
    let ton = cellules[c1].ton
    // une veine : l'arête entre les deux blocs, d'un pixel, de la teinte du minerai — vive sur un pan éclairé, éteinte
    // dans l'ombre (elle suit le volume au lieu de le recouvrir), un pixel sombre du côté opposé à la lumière
    if (veines.has(Math.min(c1, c2) * 64 + Math.max(c1, c2)) && auBord > 1.4) {
      if (joint < 0.6) {
        if (a.minerai === 'cristal' && scintille && ((x * 7 + y * 13) & 7) === 0) return T[4]
        const clair = Math.max(ton, cellules[c2].ton)
        return clair >= 4 ? T[3] : clair >= 2 ? T[2] : T[1]
      }
      if (joint < 1.5 && voisinLumiere > 0.25) return ton >= 3 ? C[1] : C[0]
    } else if (nc > 1 && joint < 0.55 && auBord > 1) return C[Math.max(1, ton - 2)] // le joint sombre entre deux blocs
    // le grain : un bruit à l'échelle du quart de la roche, qui ne bouge que d'un ton et seulement où il est franc
    const grain = N.fbm((dx * cosA + dy * sinA) / (R * 0.45), (-dx * sinA + dy * cosA) / (R * 0.45), a.graine & 0xffff, 2)
    if (grain > 0.34) ton += 1
    else if (grain < -0.34) ton -= 1
    // le relief des blocs : le bord tourné vers la lampe prend un ton, le bord opposé en perd un
    if (R > 7.5 && joint < 1.6 && auBord > 1) {
      if (voisinLumiere > 0.4) ton += 1
      else if (voisinLumiere < -0.5) ton -= 1
    }
    // un cratère : le fond un ton dessous, la paroi côté lampe dans l'ombre, celle d'en face éclairée, et sa lèvre
    for (const k of crateres) {
      const ox = dx - k.x
      const oy = dy - k.y
      const dc = Math.hypot(ox, oy)
      if (dc > k.r + 1) continue
      const cote = (ox * LUMIERE.x + oy * LUMIERE.y) / (dc || 1)
      if (dc <= k.r) ton = dc > k.r - 1.2 && cote > 0.2 ? Math.min(ton, 2) - 1 : dc > k.r - 1.2 && cote < -0.3 ? ton + 1 : ton - 1
      else if (cote < -0.1) ton += 1
    }
    // la lumière de bord : l'arête éclairée prend un éclat, l'arête à l'ombre s'assombrit
    const versLumiere = (dx * LUMIERE.x + dy * LUMIERE.y) / (d || 1)
    if (auBord < 1.2 && R > 6) {
      if (versLumiere > 0.35) ton = Math.max(ton + 1, 6)
      else if (versLumiere < -0.3) ton = Math.min(ton, 1)
    } else if (auBord < 2.4 && R > 9 && versLumiere < -0.45) ton = Math.max(2, ton - 1) // (l'ombre propre s'épaissit sur une grosse roche)
    return C[Math.max(1, Math.min(7, ton))]
  })
  // LES PÉPITES INCRUSTÉES (Keko : « rajouter des pépites pour indiquer la richesse / concentration ») : des points
  // clairs du minerai dans les blocs, d'autant plus nombreux que la roche est riche, un pixel sombre dessous
  const npe = Math.round(R * a.richesse * 0.5)
  for (let i = 0; i < npe; i++) {
    const th = tire(a.graine, 50, i) * Math.PI * 2
    const d = R * (0.1 + 0.5 * tire(a.graine, 51, i))
    const lx = Math.cos(th) * d
    const ly = Math.sin(th) * d * aplat
    const x = cx + lx * cosA - ly * sinA
    const y = cy + lx * sinA + ly * cosA
    p.dot(x + 1, y + 1, T[0], 0.8)
    p.dot(x, y, a.minerai === 'cristal' && Math.sin(t * 4 + i * 1.9) > 0.5 ? T[4] : T[3])
  }
}

/**
 * UNE PÉPITE LIBRE (Keko, 11/11 : « les minerais drop par les astéroïdes sont trop proches des étoiles du décor,
 * surtout le fer ») : elle était un losange de cinq pixels sous une lueur — exactement une grosse étoile. C'est
 * maintenant un ÉCLAT DE ROCHE : un petit polygone plein qui CULBUTE (une étoile ne tourne pas), cerné de sombre,
 * son pan éclairé et son pan à l'ombre, dans un HALO de la teinte du minerai qui bat, et un reflet blanc en croix qui
 * passe de temps en temps. Le peintre est supposé placé sur la caméra (les coordonnées sont celles du monde).
 */
/** Les trois gris d'une pépite refusée (l'ombre, le corps, le pan éclairé). */
const GRIS_REFUS = N.fit(['#2c2c38', '#4a4a58', '#6c6c7a'], 3)
/** (`teintes` : une autre rampe que celle du minerai — le jeu du vortex les veut violettes) */
export function dessinerPepite(p: PeintreRoche, pe: Pepite, t: number, refusee = false, teintes?: number[]): void {
  const T = teintes ?? TEINTES_MINERAI[pe.minerai]
  const x = Math.round(pe.x)
  const y = Math.round(pe.y)
  const angle = tire(pe.graine, 60) * 6.28 + t * (1.2 + 1.6 * tire(pe.graine, 61)) * (tire(pe.graine, 62) < 0.5 ? -1 : 1)
  const bat = 0.5 + 0.5 * Math.sin(t * 5 + tire(pe.graine, 63) * 6.28)
  const forme = (plus: number): number[][] => {
    const pts: number[][] = []
    for (let k = 0; k < 5; k++) {
      const th = angle + ((k + (tire(pe.graine, 64, k) - 0.5) * 0.5) / 5) * Math.PI * 2
      const r = 2.3 + 1.1 * tire(pe.graine, 65, k) + plus
      pts.push([x + 0.5 + Math.cos(th) * r, y + 0.5 + Math.sin(th) * r])
    }
    return pts
  }
  // UNE PÉPITE REFUSÉE (Keko : « grise les pépites bloquées dans l'espace, mais il faudrait quand même qu'on puisse
  // identifier quel matériau c'est ») : un éclat ÉTEINT — gris, sans halo ni reflet, il ne bat plus —, qui garde SON
  // MINERAI en deux endroits : son cerne à la teinte sombre du minerai, et un cœur d'un pixel à sa teinte vive
  if (refusee) {
    p.poly(forme(1.1), T[1])
    p.poly(forme(0), (px, py) => {
      const k = (px - x) * LUMIERE.x + (py - y) * LUMIERE.y
      return k > 0.9 ? GRIS_REFUS[2] : k < -1.2 ? GRIS_REFUS[0] : GRIS_REFUS[1]
    })
    p.dot(x, y, T[2])
    return
  }
  p.glow(x, y, 8, T[2], 0.3 + 0.25 * bat)
  p.poly(forme(1.1), T[0])
  // le pan vers la lampe clair, le pan opposé sombre, le reste à la teinte
  p.poly(forme(0), (px, py) => {
    const k = (px - x) * LUMIERE.x + (py - y) * LUMIERE.y
    return k > 0.9 ? T[3] : k < -1.2 ? T[1] : T[2]
  })
  // le reflet : une croix blanche brève, à contretemps d'une pépite à l'autre
  const u = (t * 0.7 + tire(pe.graine, 66)) % 1
  if (u < 0.16) {
    const gx = x - 1
    const gy = y - 1
    p.dot(gx, gy, T[4])
    if (u > 0.03 && u < 0.13) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(gx + ax, gy + ay, T[4], 0.8)
    if (u > 0.06 && u < 0.1) for (const [ax, ay] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.dot(gx + ax, gy + ay, T[3], 0.6)
  }
}

// ============================================================ LES PÉPITES ET LES ROCHES DU VORTEX (21/11)
/**
 * (Keko, 21/11 : « rework les pépites et les astéroïdes : des pépites vraiment plus remarquables, moins proches des
 * étoiles — la couleur est bien —, un petit effet d'animation, différentes pépites : une petite, une moyenne, une
 * grosse ; et sur les astéroïdes, qu'on voie les pépites incrustées, bien dessinées, pas juste des filons ; des formes
 * plus variées, moins rondes, quelque chose de plus naturel, avec des pépites plus ou moins grosses selon la taille de
 * l'astéroïde ; et un petit symbole d'aimant, de la couleur des pépites, qui attire toutes les pépites de la carte » —
 * « un éclat qui scintille et un léger flottement », choisi parmi trois.)
 *
 * (PAS EN DIAMANT — Keko, 21/11, à la première version : « la forme des pépites en diamant, je ne suis pas fan ; je
 * préfère la forme plus naturelle des pépites » : des gemmes taillées, dessinées pixel par pixel, essayées et retirées.)
 */
/** Le rayon d'une pépite libre selon sa valeur : la petite (1), la moyenne (3), la grosse (10). */
const rayonDePepite = (valeur: number): number => (valeur >= 10 ? 4.6 : valeur >= 3 ? 3.4 : 2.4)
/**
 * UNE PÉPITE DU VORTEX, LIBRE : UN MORCEAU DE MINERAI — un caillou irrégulier tiré de sa graine (plus de pans sur une
 * grosse), cerné du sombre de sa teinte, son pan vers la lampe clair et l'opposé dans l'ombre, un reflet blanc sur la
 * grosse et la moyenne —, à la taille de sa valeur, qui culbute doucement et FLOTTE d'un pixel, dans un halo qui
 * respire, et UN ÉCLAT EN ÉTOILE qui s'ouvre sur elle de temps en temps, à contretemps des autres.
 */
// (FACETTÉES À LA « CRYSTAL SHARD » DE PIXELFX — Keko, 02/12 : « modifier un peu la texture des cristaux en utilisant
// l'effet Crystal Shard ; j'aime beaucoup le côté texturé, facetté, avec les petits jeux de lumière — pas les effets
// qui tournent autour ni les particules qui montent, juste l'aspect du cristal » : chaque cristal est un SOLIDE
// CONVEXE — un éclat trapu, ses pans inégaux, sa pointe d'un côté, cassée net sur les moyens et les gros (la cassure
// montre l'intérieur clair), un ou deux coins ébréchés — rendu par `drawGem` du dépôt : chaque pixel prend le pan qu'il
// voit, les pans tournés vers la lampe s'allument, les arêtes se marquent, un reflet blanc passe quand un pan croise la
// lampe ; il TOURNE sur lui-même, penché, et la lumière court de pan en pan. Sur les moyens et les gros, UNE FÊLURE où
// une lueur monte, comme dans la Crystal shard. Toujours un caillou, pas un diamant taillé (Keko, 21/11).)
// (rendu une fois par pose — 32 par tour, six formes par taille — puis posé pixel par pixel)
/** Les poses d'un cristal par tour, et ses formes par taille. */
const POSES_DU_CRISTAL = 32
const FORMES_DU_CRISTAL = 6
type Plan = { n: number[]; d: number; kind: number }
type Solide = { planes: Plan[]; r: number; top: number; bottom: number; fele: number[][] | null }
type PoseDuCristal = { px: Int16Array; c: Uint32Array; felure: Int16Array; fx: number; fy: number }
const unitaire = (x: number, y: number, z: number): number[] => {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l]
}
/** L'ÉCLAT : une graine et une taille → son solide (les plans de ses pans, à la manière du `SOLID` de la Crystal shard). */
function solideDuCristal(R: number, forme: number, casse: boolean): Solide {
  const g = 7700 + forme * 31 + Math.round(R * 10)
  const cotes = 5 + Math.floor(tire(g, 1) * 2)
  const r = R * 0.92
  const moitie = R * 0.3
  const planes: Plan[] = []
  for (let k = 0; k < cotes; k++) {
    const a = ((k + (tire(g, 2, k) - 0.5) * 0.45) / cotes) * Math.PI * 2
    const rk = r * (0.84 + 0.26 * tire(g, 3, k))
    const ct = Math.atan2(R * (0.8 + 0.5 * tire(g, 4, k)), rk)
    const cb = Math.atan2(R * (0.55 + 0.35 * tire(g, 5, k)), rk)
    planes.push({ n: [Math.cos(a), 0, Math.sin(a)], d: rk, kind: 6 })
    planes.push({ n: [Math.sin(ct) * Math.cos(a), Math.cos(ct), Math.sin(ct) * Math.sin(a)], d: Math.sin(ct) * rk + Math.cos(ct) * moitie, kind: 7 })
    planes.push({ n: [Math.sin(cb) * Math.cos(a), -Math.cos(cb), Math.sin(cb) * Math.sin(a)], d: Math.sin(cb) * rk + Math.cos(cb) * moitie, kind: 8 })
  }
  // (la pointe cassée net d'un côté : une cassure qui montre l'intérieur, clair)
  if (casse) {
    const a = tire(g, 6) * Math.PI * 2
    const n = unitaire(Math.cos(a) * 0.7, 0.66, Math.sin(a) * 0.7)
    planes.push({ n, d: R * 0.62, kind: 9 })
  }
  // (un ou deux coins ébréchés)
  for (let k = 0; k < (casse ? 2 : 1); k++) {
    const a = tire(g, 7, k) * Math.PI * 2
    const n = unitaire(Math.cos(a) * 0.75, (tire(g, 8, k) - 0.5) * 0.9, Math.sin(a) * 0.75)
    planes.push({ n, d: r * 0.86, kind: 10 })
  }
  // (penché, de son côté)
  const pente = (tire(g, 9) - 0.5) * 0.8
  const [cl, sl] = [Math.cos(pente), Math.sin(pente)]
  for (const q of planes) q.n = [q.n[0] * cl - q.n[1] * sl, q.n[0] * sl + q.n[1] * cl, q.n[2]]
  // (la fêlure, dans son repère : de bas en haut, un peu de travers)
  const fele = casse ? [[-R * 0.2, -R * 0.75, R * 0.3], [R * 0.15, -R * 0.15, R * 0.45], [-R * 0.1, R * 0.35, R * 0.4], [R * 0.25, R * 0.8, R * 0.25]].map(([x, y, z]) => [x * cl - y * sl, x * sl + y * cl, z]) : null
  return { planes, r: r * 1.2, top: moitie + R * 1.4, bottom: moitie + R * 0.95, fele }
}
const RAMPES_DU_CRISTAL = new WeakMap<number[], number[]>()
/** La rampe en huit tons d'un minerai à cinq (l'encre, puis les teintes, puis le blanc), pour `drawGem`. */
function rampeDuCristal(T: number[]): number[] {
  let C = RAMPES_DU_CRISTAL.get(T)
  if (C === undefined) {
    // (des tons entre les teintes : sans eux, le cristal n'avait que du clair et ses pans ne se lisaient pas)
    const mi = (a: number, b: number, k: number): number => {
      let o = 0xff000000
      for (const s of [0, 8, 16]) o |= Math.round(((a >>> s) & 255) * (1 - k) + ((b >>> s) & 255) * k) << s
      return o >>> 0
    }
    C = [N.scale(T[0], 0.45), mi(N.scale(T[0], 0.45), T[0], 0.6), T[0], mi(T[0], T[1], 0.5), T[1], mi(T[1], T[2], 0.55), T[2], T[3]]
    RAMPES_DU_CRISTAL.set(T, C)
  }
  return C
}
const CALQUE_DU_CRISTAL = new Layer(28, 36)
const POSES_DES_CRISTAUX = new Map<string, PoseDuCristal>()
function poseDuCristal(T: number[], R: number, forme: number, casse: boolean, pose: number): PoseDuCristal {
  const C = rampeDuCristal(T)
  const cle = `${C[4]}|${R}|${forme}|${pose}`
  let o = POSES_DES_CRISTAUX.get(cle)
  if (o !== undefined) return o
  const g = solideDuCristal(R, forme, casse)
  const spin = (pose / POSES_DU_CRISTAL) * Math.PI * 2
  const px: number[] = []
  const c: number[] = []
  const brillant = drawGem(CALQUE_DU_CRISTAL, { dot: (x: number, y: number, k: number) => (px.push(x, y), c.push(k >>> 0)) }, g, 0, 0, spin, C, { tilt: 0.3, gain: 0.75 }) as { x: number; y: number }
  // (la fêlure, projetée à cette pose, gardée là où elle tombe dans le cristal, hors du liseré ; sa hauteur pour la lueur)
  const felure: number[] = []
  if (g.fele !== null) {
    const [cs, sn, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(0.3), Math.sin(0.3)]
    const dedans = new Set<number>()
    for (let i = 0; i < c.length; i++) if (c[i] !== C[0] >>> 0) dedans.add((px[i * 2] + 100) * 1000 + px[i * 2 + 1] + 100)
    const vus = new Set<number>()
    for (let i = 1; i < g.fele.length; i++) {
      const [a, b] = [g.fele[i - 1], g.fele[i]]
      for (let j = 0; j <= 8; j++) {
        const u = j / 8
        const [x, y, z] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
        const sx = Math.floor(x * cs - z * sn)
        const sy = Math.floor(-(y * ct - (x * sn + z * cs) * st))
        const k = (sx + 100) * 1000 + sy + 100
        if (!dedans.has(k) || vus.has(k)) continue
        vus.add(k)
        felure.push(sx, sy, Math.round(((i - 1 + u) / (g.fele.length - 1)) * 100))
      }
    }
  }
  o = { px: Int16Array.from(px), c: Uint32Array.from(c), felure: Int16Array.from(felure), fx: brillant.x, fy: brillant.y }
  POSES_DES_CRISTAUX.set(cle, o)
  return o
}
export function dessinerPepiteDuVortex(p: PeintreRoche, pe: Pepite, t: number, T0: number[]): void {
  const v = pe.valeur ?? 1
  // (UN SUPER CRISTAL : violet, plus gros, toujours cassé et fêlé — voir `TEINTES_SUPER`)
  const T = pe.super === true ? TEINTES_SUPER : T0
  const R = pe.super === true ? 6 : rayonDePepite(v)
  const flotte = Math.round(Math.sin(t * 2.6 + tire(pe.graine, 70) * 6.28))
  const x = Math.round(pe.x)
  const y = Math.round(pe.y) + flotte
  const bat = 0.5 + 0.5 * Math.sin(t * 3.5 + tire(pe.graine, 63) * 6.28)
  // (il tourne sur lui-même, chacun à son allure et dans son sens — deux fois plus vite, Keko 02/12 : un tour en 3 à 6 s)
  const tour = tire(pe.graine, 60) + (t * (0.16 + 0.16 * tire(pe.graine, 61)) * (tire(pe.graine, 62) < 0.5 ? -1 : 1))
  const pose = ((Math.floor(tour * POSES_DU_CRISTAL) % POSES_DU_CRISTAL) + POSES_DU_CRISTAL) % POSES_DU_CRISTAL
  const casse = v >= 3 || pe.super === true
  const o = poseDuCristal(T, R, Math.floor(tire(pe.graine, 67) * FORMES_DU_CRISTAL), casse, pose)
  p.glow(x, y, 4 + R * 2, T[2], (pe.super === true ? 0.35 : 0.2) + 0.15 * bat)
  for (let i = 0; i < o.c.length; i++) p.dot(x + o.px[i * 2], y + o.px[i * 2 + 1], o.c[i])
  // (LA FÊLURE : une lueur qui y monte, deux fois par cycle, à contretemps d'un cristal à l'autre)
  if (o.felure.length > 0) {
    const monte = ((t * 0.6 + tire(pe.graine, 68)) % 1) * 1.6 - 0.3
    for (let i = 0; i < o.felure.length; i += 3) {
      const b = 0.25 + Math.exp(-(((o.felure[i + 2] / 100 - monte) / 0.16) ** 2))
      p.dot(x + o.felure[i], y + o.felure[i + 1], b > 0.9 ? 0xffffffff : b > 0.55 ? T[3] : T[2])
    }
  }
  // (l'éclat : une étoile à quatre branches qui s'ouvre et se referme sur le point le plus brillant, plus grande sur une grosse)
  const u = (t * 0.5 + tire(pe.graine, 66)) % 1
  if (u < 0.16) {
    const k = Math.sin((u / 0.16) * Math.PI)
    const gx = x + Math.floor(o.fx)
    const gy = y + Math.floor(o.fy)
    const L = Math.round((v >= 10 ? 4 : v >= 3 ? 3 : 2) * k)
    p.dot(gx, gy, 0xffffffff)
    for (let e = 1; e <= L; e++) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(gx + ax * e, gy + ay * e, e === L ? T[3] : 0xffffffff, 1 - e / (L + 1))
    p.glow(gx, gy, 3 + R, 0xffffffff, 0.4 * k)
  }
}
// (PLUS GRANDS, REDESSINÉS — Keko, 24/11 : « augmenter la taille des pick-up de soins, de boucliers et d'aimants » ; à ~17
// pixels au lieu de 11 à 13, à la même finesse — « redessinés », pas les pixels doublés : Keko)
// (… PLUS HAUT QUE LARGE — Keko, 30/11 : « l'aimant et les surblindages un peu écrasés verticalement » : 15 × 14 → 13 × 16,
// ses branches plus longues)
// (… PUIS « élargis un poil l'aimant » : 15 × 16, l'écart des branches rouvert)
const AIMANT = [
  'ooooo.....ooooo',
  'o444o.....o444o',
  'o444o.....o444o',
  'o444o.....o444o',
  'ooooo.....ooooo',
  'o333o.....o322o',
  'o333o.....o322o',
  'o332o.....o322o',
  'o332o.....o221o',
  'o332o.....o221o',
  'o332o.....o221o',
  'o3322o...o2221o',
  '.o33222222221o.',
  '..o322222211o..',
  '...oo22221oo...',
  '.....ooooo.....',
]
/** Pose un dessin en chiffres, son centre en (x, y), aux tons de `T` (« o » le plus sombre, « 4 » le blanc). */
function poserLeDessin(p: PeintreRoche, d: string[], x: number, y: number, T: number[]): void {
  const x0 = x - Math.floor(d[0].length / 2)
  const y0 = y - Math.floor(d.length / 2)
  for (let j = 0; j < d.length; j++)
    for (let i = 0; i < d[j].length; i++) {
      const ch = d[j][i]
      if (ch === '.') continue
      p.dot(x0 + i, y0 + j, ch === 'o' ? T[0] : ch === '4' ? 0xffffffff : T[Number(ch)])
    }
}
/**
 * LA PLAQUE TOMBÉE D'UNE ROCHE (Keko, 22/11 : « un petit objet qui aurait la forme d'un bouclier gris, brillant, qui
 * restaure une plaque ») : un écu d'acier cerné, qui flotte ; UN REFLET passe en biais toutes les deux secondes, et il
 * scintille d'une étoile à son coin. (UN VRAI ÉCU — Keko, 22/11 : « pas hyper clair que c'est un bouclier ; une petite
 * texture à l'intérieur, quelque chose de léger » : plus grand, un REBORD clair tout autour, une ARÊTE au milieu qui
 * partage le champ en une moitié claire et une moitié dans l'ombre, et deux RIVETS en haut.)
 */
// (… PLUS HAUTE QUE LARGE — Keko, 30/11 : « écrasés verticalement » : 17 × 16 → 15 × 18, un écu plus élancé)
// (… PUIS « écrase un poil le surblindage » : 15 × 16, deux rangées de moins au milieu)
const PLAQUE_TOMBEE = [
  '.ooooooooooooo.',
  'o4333333333332o',
  'o3422223111142o',
  'o3222223111112o',
  'o3222223111112o',
  'o3222223111112o',
  'o3222223111112o',
  '.o32222311112o.',
  '.o32222311112o.',
  '..o322231112o..',
  '..o322231112o..',
  '...o3223112o...',
  '....o32312o....',
  '.....o332o.....',
  '......o3o......',
  '.......o.......',
]
// (… DU SUPER BLINDAGE — Ferraillage, Keko, 13/12 : « comme les plaques de blindage avec une image améliorée » : `superieure`,
// l'écu dans l'or, un halo plus large qui bat, deux étoiles qui tournent autour)
export function dessinerPlaqueTombee(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0, superieure = false): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.2 + tire(graine, 71) * 6.28))
  p.glow(x, y, superieure ? 21 : 15, T[3], superieure ? 0.3 + 0.15 * Math.sin(t * 5) : 0.14 + 0.08 * Math.sin(t * 4))
  poserLeDessin(p, PLAQUE_TOMBEE, x, y, T)
  if (superieure)
    for (const k of [0, Math.PI]) {
      const a = t * 2.4 + k + tire(graine, 78) * 6.28
      const ex = x + Math.round(Math.cos(a) * 12)
      const ey = y + Math.round(Math.sin(a) * 5)
      p.dot(ex, ey, 0xffffffff)
      p.dot(ex - 1, ey, T[3])
      p.dot(ex + 1, ey, T[3])
      p.dot(ex, ey - 1, T[3])
      p.dot(ex, ey + 1, T[3])
    }
  // (le reflet : une diagonale blanche qui traverse l'écu, dedans seulement)
  const u = ((t + tire(graine, 72) * 2) % 2) / 0.45
  if (u < 1) {
    const x1 = x - Math.floor(PLAQUE_TOMBEE[0].length / 2)
    const y1 = y - Math.floor(PLAQUE_TOMBEE.length / 2)
    const d = Math.round(-4 + u * 36)
    for (let j = 0; j < PLAQUE_TOMBEE.length; j++)
      for (let i = 0; i < PLAQUE_TOMBEE[j].length; i++) {
        const ch = PLAQUE_TOMBEE[j][i]
        if (ch === '.' || ch === 'o') continue
        if (i + j === d || i + j === d + 1) p.dot(x1 + i, y1 + j, 0xffffffff)
      }
  }
  // (une étoile au coin, qui bat)
  const b = (Math.sin(t * 3 + tire(graine, 73) * 6.28) + 1) / 2
  if (b > 0.75) {
    p.dot(x + 7, y - 10, 0xffffffff)
    p.dot(x + 6, y - 10, T[3])
    p.dot(x + 8, y - 10, T[3])
    p.dot(x + 7, y - 11, T[3])
    p.dot(x + 7, y - 9, T[3])
  }
}
/**
 * LE SOIN (Keko, 22/11 : « comme une potion de soin ; une icône qui fait comprendre ça ; peut-être un petit plus en
 * jaune, ou en vert si on joue Xénoïde ») : une croix épaisse, cernée, à la couleur de la barre de vie de celui qui la
 * voit (`T`), claire en haut à gauche ; elle flotte et bat doucement, sous son halo.
 */
const SOIN = [
  '....ooooooo....',
  '....o44333o....',
  '....o43332o....',
  '....o33332o....',
  'ooooo33332ooooo',
  'o4433333333332o',
  'o4333333333322o',
  'o3333333333222o',
  'o3322222222211o',
  'o2222222222111o',
  'ooooo32221ooooo',
  '....o32211o....',
  '....o32211o....',
  '....o22111o....',
  '....ooooooo....',
]
export function dessinerSoin(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.4 + tire(graine, 74) * 6.28))
  const bat = 0.5 + 0.5 * Math.sin(t * 4.5 + tire(graine, 75) * 6.28)
  p.glow(x, y, 16, T[2], 0.22 + 0.22 * bat)
  poserLeDessin(p, SOIN, x, y, T)
}
/**
 * LE BRIN D'ADN (Mutagène, l'objet des Xénoïdes — Keko, 13/12 : « un petit brin d'ADN ») : une double hélice qui tourne,
 * ses deux brins cernés, le brin de devant clair, celui de derrière sombre, des barreaux entre eux ; elle flotte sous son halo.
 */
export function dessinerADN(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.3 + tire(graine, 76) * 6.28))
  p.glow(x, y, 15, T[2], 0.22 + 0.1 * Math.sin(t * 4))
  const ph = t * 3 + tire(graine, 77) * 6.28
  const brins = Array.from({ length: 15 }, (_, i) => {
    const a = (i - 7) * 0.5 + ph
    return { j: i - 7, dx: Math.round(Math.sin(a) * 4), devant: Math.cos(a) > 0 }
  })
  for (const b of brins) for (const sx of [x - b.dx, x + b.dx]) for (const d of [-1, 0, 1]) p.dot(sx + d, y + b.j, T[0])
  for (const b of brins) if (b.j % 2 === 0 && Math.abs(b.dx) >= 2) p.line(x - b.dx + Math.sign(b.dx), y + b.j, x + b.dx - Math.sign(b.dx), y + b.j, T[1])
  for (const b of brins) {
    p.dot(x - b.dx, y + b.j, b.devant ? T[1] : T[3])
    p.dot(x + b.dx, y + b.j, b.devant ? T[3] : T[1])
  }
}
/**
 * LA CELLULE (l'objet des Vectrans — Keko, 13/12 : « une recharge ») : une pile d'énergie cernée, son plot en haut, sa
 * charge qui monte en barres claires et repart ; elle flotte sous son halo.
 */
const CELLULE = [
  '...ooooo...',
  '...o434o...',
  '.ooooooooo.',
  '.o4333332o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o3222221o.',
  '.o2111110o.',
  '.ooooooooo.',
]
export function dessinerCellule(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.5 + tire(graine, 79) * 6.28))
  p.glow(x, y, 15, T[2], 0.24 + 0.12 * Math.sin(t * 5))
  poserLeDessin(p, CELLULE, x, y, T)
  const x1 = x - Math.floor(CELLULE[0].length / 2)
  const y1 = y - Math.floor(CELLULE.length / 2)
  const niveau = Math.floor(((t * 0.9 + tire(graine, 80)) % 1) * 5)
  for (let k = 0; k < niveau; k++) p.line(x1 + 3, y1 + 11 - 2 * k, x1 + 7, y1 + 11 - 2 * k, k === niveau - 1 ? 0xffffffff : T[3])
}
/**
 * LE VESTIGE (l'objet des Yhg'tharr — Keko, 13/12) : un éclat du vide, un losange violet cerné au cœur d'ombre, qui s'ouvre
 * d'un point blanc quand il bat ; trois poussières tournent autour de lui.
 */
const VESTIGE = [
  '......o......',
  '.....o4o.....',
  '....o432o....',
  '...o43322o...',
  '..o4332221o..',
  '.o433200221o.',
  'o43320002211o',
  '.o332200211o.',
  '..o3222111o..',
  '...o32211o...',
  '....o321o....',
  '.....o1o.....',
  '......o......',
]
export function dessinerVestige(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.1 + tire(graine, 81) * 6.28))
  const bat = 0.5 + 0.5 * Math.sin(t * 4 + tire(graine, 82) * 6.28)
  p.glow(x, y, 16, T[2], 0.2 + 0.2 * bat)
  poserLeDessin(p, VESTIGE, x, y, T)
  if (bat > 0.8) p.dot(x, y, 0xffffffff)
  for (let k = 0; k < 3; k++) {
    const a = -t * 2 + (k / 3) * Math.PI * 2
    p.dot(x + Math.round(Math.cos(a) * 10), y + Math.round(Math.sin(a) * 10), T[3])
  }
}
/**
 * L'AIMANT (Keko, 21/11 : « un petit symbole de la couleur des pépites, un symbole d'aimant ; quand on le prend, ça
 * attire toutes les pépites de la carte ») : un fer à cheval à la teinte des pépites, ses deux pôles blancs, cerné,
 * qui flotte et bat sous son halo, plus vif que les pépites.
 */
export function dessinerAimant(p: PeintreRoche, x0: number, y0: number, t: number, T: number[], graine = 0): void {
  const x = Math.round(x0)
  const y = Math.round(y0) + Math.round(Math.sin(t * 2.6 + tire(graine, 70) * 6.28))
  const bat = 0.5 + 0.5 * Math.sin(t * 5)
  p.glow(x, y, 17, T[2], 0.3 + 0.3 * bat)
  poserLeDessin(p, AIMANT, x, y, T)
}

/**
 * LA ROCHE DU VORTEX — UNE SILHOUETTE NATURELLE (Keko : « moins ronde, une autre manière de les dessiner, quelque chose
 * de plus naturel ») : un polygone de dix à dix-sept sommets à des angles inégaux, ses rayons tirés de la graine sur
 * une forme allongée (deux ondes larges : un côté long, un côté creux) — des arêtes de caillou, pas une patate. OMBRÉE
 * comme un volume : la normale d'un dôme qui suit la silhouette (le rayon du bord à cet angle), la lumière d'en haut à
 * gauche, CINQ APLATS SOMBRES (Keko, 21/11 : « trop clairs » — un ton plus bas qu'à la première version) dont les
 * frontières ondulent (un bruit large, pas de grain ni de trame), un bord vif côté lampe et sombre en face, un cerne
 * d'un pixel ; des cratères sur les grosses (les fissures, retirées).
 *
 * SES PÉPITES SONT PRISES DANS LA PIERRE, COMME LES PÉPITES D'UN COOKIE (Keko, 21/11 : « intégrées comme ça, c'est très
 * moche, on dirait qu'elles sont plaquées dessus ; que ce soit l'astéroïde qui dise : j'ai des petites pépites qui
 * dépassent de ma surface ; des parties de pépites incrustées, un peu comme les pépites d'un cookie ») : un ÉCLAT
 * irrégulier par gemme qu'elle rend (`gemmes`, plus gros pour une plus grosse), sans cerne, ÉCLAIRÉ COMME LA ROCHE À SA
 * PLACE (dans l'ombre de la roche, l'éclat est sombre), logé dans un creux — un pixel d'ombre du côté opposé à la
 * lampe, une lèvre de pierre claire du côté de la lampe ; un sur trois est au bord, et DÉPASSE de la silhouette.
 * Sans gemmes : une roche nue (la tempête).
 */
/** Un éclat de pépite dans la roche, en coordonnées propres : son centre, son rayon, sa graine, s'il est au bord. */
type Eclat = { x: number; y: number; r: number; g: number; bord: boolean; /** un super cristal, violet */ sup: boolean }
/**
 * CE QUI NE DÉPEND PAS DE L'ANGLE, CALCULÉ UNE FOIS PAR ROCHE (les FPS, 21/11 : redessinée pixel par pixel à chaque image
 * pour tourner en continu, une géante coûtait la moitié de l'image — 59 images par seconde, mesuré) : sur une grille de
 * pixels PROPRES (la roche à l'angle zéro), ce qu'est chaque pixel — vide, cerne, pierre, éclat —, la normale du dôme,
 * le bruit, le cratère, l'éclat et sa place dans l'éclat. À chaque image, il ne reste qu'à tourner la grille et à
 * appliquer la lumière.
 */
type Champs = {
  S: number
  c0: number
  /** 0 vide, 1 cerne, 2 pierre, 3 éclat */
  sorte: Uint8Array
  nx: Float32Array
  ny: Float32Array
  nz: Float32Array
  bruit: Float32Array
  /** au bord de la silhouette (le liseré clair ou sombre) */
  bord: Uint8Array
  /** le cratère : 0 aucun, 1 dedans, 2 sa lèvre ; et la direction depuis son centre */
  cratere: Uint8Array
  cu: Float32Array
  cv: Float32Array
  /** l'éclat : son rang + 1 (0 aucun), et la place dans l'éclat, rapportée à son rayon */
  eclat: Int16Array
  ex: Float32Array
  ey: Float32Array
  eclats: Eclat[]
}
const CHAMPS = new Map<string, Champs>()
const CHAMPS_MAX = 48
function champsDe(a: Asteroide, gemmes: number[]): Champs {
  const cle = `${a.graine}|${a.rayon}|${gemmes.join(',')}`
  const deja = CHAMPS.get(cle)
  if (deja !== undefined) return deja
  const R = a.rayon
  // les sommets, en coordonnées propres
  const n = 10 + Math.min(7, Math.floor(R / 4))
  const allonge = 0.12 + 0.14 * tire(a.graine, 80)
  const ph2 = tire(a.graine, 81) * 6.28
  const ph3 = tire(a.graine, 82) * 6.28
  const angles: number[] = []
  const rayons: number[] = []
  for (let k = 0; k < n; k++) {
    const th = ((k + (tire(a.graine, 83, k) - 0.5) * 0.6) / n) * Math.PI * 2
    const onde = 1 - allonge + allonge * Math.cos(2 * th + ph2) + 0.08 * Math.cos(3 * th + ph3)
    angles.push(th)
    rayons.push(R * Math.max(0.55, Math.min(1, (onde + allonge * 0.6) * (0.86 + 0.14 * tire(a.graine, 84, k)))))
  }
  // (le rayon du bord à un angle propre : sur le segment de ses deux sommets)
  const bordA = (th: number): number => {
    const u = ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    for (let k = 0; k < n; k++) {
      const a0 = angles[k]
      const a1 = k + 1 < n ? angles[k + 1] : angles[0] + Math.PI * 2
      const uu = u < a0 ? u + Math.PI * 2 : u
      if (uu >= a0 && uu <= a1) {
        const x0 = Math.cos(a0) * rayons[k]
        const y0 = Math.sin(a0) * rayons[k]
        const k1 = (k + 1) % n
        const x1 = Math.cos(a1) * rayons[k1]
        const y1 = Math.sin(a1) * rayons[k1]
        const dx = Math.cos(u)
        const dy = Math.sin(u)
        const den = dx * (y1 - y0) - dy * (x1 - x0)
        return Math.abs(den) < 1e-9 ? rayons[k] : (x0 * (y1 - y0) - y0 * (x1 - x0)) / den
      }
    }
    return rayons[0]
  }
  // les cratères (les grosses seules)
  const crateres: { x: number; y: number; r: number }[] = []
  for (let i = 0; i < (R >= 20 ? 3 : R >= 13 ? 2 : R >= 9 ? 1 : 0); i++) {
    const th = tire(a.graine, 15, i) * Math.PI * 2
    const d = bordA(th) * (0.3 + 0.4 * tire(a.graine, 16, i))
    crateres.push({ x: Math.cos(th) * d, y: Math.sin(th) * d, r: Math.max(1.6, R * (0.09 + 0.06 * tire(a.graine, 17, i))) })
  }
  // LES ÉCLATS DE PÉPITE : un par gemme, la plus grosse d'abord, écartés ; un sur trois au bord (il dépasse) — ET UNE
  // GROSSE ROCHE EST PLEINE DE TRÉSORS (Keko, 21/11 : « que ce soit plus clair que les gros astéroïdes contiennent plus de
  // pépites ; incruster des plus grosses pépites en partie, en plus des plus petites ; qu'on voie que les gros
  // astéroïdes sont remplis de trésors ») : les éclats grandissent avec la roche (celui d'une grosse gemme, de 3 sur une
  // roche de 12 à 5,6 sur une de 34 et au-delà), et une POUSSIÈRE de petits éclats s'y ajoute, d'autant plus nombreuse
  // que la roche est grande (aucune sous 12, R² ÷ 75 au-delà)
  const eclats: Eclat[] = []
  let place = 0.3 * Math.PI * R * R
  const echelle = Math.max(1, Math.min(1.75, 0.65 + R / 30))
  // (UN SUPER CRISTAL, le plus gros, violet — voir `TEINTES_SUPER`)
  // (… À LA TAILLE DE LA ROCHE : plusieurs tiennent sur une petite roche violette ; sa poussière est violette aussi)
  // (… ET TOUS TIENNENT : nombreux sur une grosse violette, ils rapetissent pour se partager sa face)
  const nSup = gemmes.filter((v) => v >= 25).length
  const rSup = Math.min(Math.min(4, 1.6 + R * 0.12) * echelle, Math.sqrt((0.15 * R * R) / Math.max(1, nSup)))
  const tailles = [...gemmes].sort((u, v) => v - u).map((val) => ({ r: val >= 25 ? rSup : (val >= 10 ? 3.2 : val >= 3 ? 2.3 : 1.5) * echelle, sup: val >= 25 }))
  const toutViolet = gemmes.length > 0 && gemmes.every((v) => v >= 25)
  const poussiere = R < 12 ? 0 : Math.round((R * R) / 75)
  for (let k = 0; k < poussiere; k++) tailles.push({ r: 1.1 + 0.6 * tire(a.graine, 94, k), sup: toutViolet })
  for (const [i, { r, sup }] of tailles.entries()) {
    if (Math.PI * r * r > place) continue
    const auBord = tire(a.graine, 92, i) < 0.34
    for (let essai = 0; essai < 24; essai++) {
      const th = tire(a.graine, 90, i, essai) * Math.PI * 2
      const b = bordA(th)
      const d = auBord ? b - r * 0.25 : (b - r - 1.5) * (0.1 + 0.8 * tire(a.graine, 91, i, essai))
      if (d < 0) continue
      const x = Math.cos(th) * d
      const y = Math.sin(th) * d
      if (eclats.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + (r < 2 ? 1 : 1.5))) continue
      eclats.push({ x, y, r, g: hacheDe(a.graine, i), bord: auBord, sup })
      place -= Math.PI * r * r
      break
    }
  }
  // (la forme d'un éclat : un rayon irrégulier selon l'angle)
  const rayonDeLEclat = (e: Eclat, th: number): number => e.r * Math.max(0.6, 1 + 0.24 * Math.cos(2 * th + tire(e.g, 1) * 6.28) + 0.14 * Math.cos(3 * th + tire(e.g, 2) * 6.28))
  const dansLEclat = (lx: number, ly: number): number => {
    for (let k = 0; k < eclats.length; k++) {
      const e = eclats[k]
      const ox = lx - e.x
      const oy = ly - e.y
      const d2 = ox * ox + oy * oy
      if (d2 > e.r * e.r * 1.91) continue
      if (Math.sqrt(d2) <= rayonDeLEclat(e, Math.atan2(oy, ox))) return k
    }
    return -1
  }
  // LA GRILLE : assez large pour les éclats qui dépassent et le cerne
  const S = Math.ceil(R * 2 + 12)
  const c0 = S / 2
  const N2 = S * S
  const ch: Champs = { S, c0, sorte: new Uint8Array(N2), nx: new Float32Array(N2), ny: new Float32Array(N2), nz: new Float32Array(N2), bruit: new Float32Array(N2), bord: new Uint8Array(N2), cratere: new Uint8Array(N2), cu: new Float32Array(N2), cv: new Float32Array(N2), eclat: new Int16Array(N2), ex: new Float32Array(N2), ey: new Float32Array(N2), eclats }
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const lx = i + 0.5 - c0
      const ly = j + 0.5 - c0
      const k = j * S + i
      const dist = Math.hypot(lx, ly)
      const bord = bordA(Math.atan2(ly, lx))
      const dedans = dist <= bord
      const ec = dansLEclat(lx, ly)
      if (!dedans && ec < 0) continue
      ch.sorte[k] = ec >= 0 ? 3 : 2
      const q = Math.min(0.999, dist / bord)
      const l = dist || 1
      ch.nx[k] = (lx / l) * q
      ch.ny[k] = (ly / l) * q
      ch.nz[k] = Math.sqrt(1 - q * q)
      ch.bruit[k] = 0.16 * N.fbm(lx / (R * 0.5) + (a.graine % 97), ly / (R * 0.5), a.graine & 0xffff, 2)
      if (dedans && q > 1 - 1.4 / R) ch.bord[k] = 1
      for (const cr of crateres) {
        const ox = lx - cr.x
        const oy = ly - cr.y
        const dc = Math.hypot(ox, oy)
        if (dc > cr.r + 1) continue
        ch.cratere[k] = dc <= cr.r ? 1 : 2
        ch.cu[k] = ox / (dc || 1)
        ch.cv[k] = oy / (dc || 1)
        break
      }
      if (ec >= 0) {
        ch.eclat[k] = ec + 1
        ch.ex[k] = (lx - eclats[ec].x) / eclats[ec].r
        ch.ey[k] = (ly - eclats[ec].y) / eclats[ec].r
      }
    }
  // le cerne : un pixel vide qui touche la roche ou un éclat
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const k = j * S + i
      if (ch.sorte[k] !== 0) continue
      if ((i > 0 && ch.sorte[k - 1] >= 2) || (i < S - 1 && ch.sorte[k + 1] >= 2) || (j > 0 && ch.sorte[k - S] >= 2) || (j < S - 1 && ch.sorte[k + S] >= 2)) ch.sorte[k] = 1
    }
  if (CHAMPS.size >= CHAMPS_MAX) CHAMPS.delete(CHAMPS.keys().next().value as string)
  CHAMPS.set(cle, ch)
  return ch
}

/** (la grille de l'écran autour d'une roche : quel pixel propre chaque pixel montre, -1 aucun — réutilisée) */
let QUI = new Int32Array(64)
export function dessinerRocheDuVortex(p: PeintreRoche, a: Asteroide, t: number, cx: number, cy: number, gemmes: number[] = [], T: number[] = TEINTES_MINERAI.cristal, pierre?: number[]): void {
  const C = pierre ?? rocheDe(a.minerai)
  const ch = champsDe(a, gemmes)
  const { S, c0, eclats } = ch
  const angle = a.angle0 + t * a.vitesseAngulaire
  const cosA = Math.cos(angle)
  const sinA = Math.sin(angle)
  // la lumière, en coordonnées propres ; et le pas d'un pixel vers elle (le creux des éclats)
  const lxp = LUMIERE.x * cosA + LUMIERE.y * sinA
  const lyp = -LUMIERE.x * sinA + LUMIERE.y * cosA
  const ll = Math.hypot(lxp, lyp)
  const vx = (lxp / ll) * 1.2
  const vy = (lyp / ll) * 1.2
  const eclatEn = (lx: number, ly: number): boolean => {
    const i = Math.floor(lx + c0)
    const j = Math.floor(ly + c0)
    return i >= 0 && j >= 0 && i < S && j < S && ch.sorte[j * S + i] === 3
  }
  // chaque pixel de l'écran qui peut la toucher, ramené dans la grille propre ; d'abord ce qu'il est (LE CERNE SE TRACE À
  // L'ÉCRAN : celui de la grille, tourné, s'effilochait — un pixel vide de l'écran qui touche la pierre)
  const demi = Math.ceil(c0 * Math.SQRT2) + 1
  const L = 2 * demi + 1
  if (QUI.length < L * L) QUI = new Int32Array(L * L * 2)
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const dx = x - demi
      const dy = y - demi
      const i = Math.floor(dx * cosA + dy * sinA + c0)
      const j = Math.floor(-dx * sinA + dy * cosA + c0)
      QUI[y * L + x] = i < 0 || j < 0 || i >= S || j >= S || ch.sorte[j * S + i] < 2 ? -1 : j * S + i
    }
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const px = cx + x - demi
      const py = cy + y - demi
      const k = QUI[y * L + x]
      if (k < 0) {
        if ((x > 0 && QUI[y * L + x - 1] >= 0) || (x < L - 1 && QUI[y * L + x + 1] >= 0) || (y > 0 && QUI[(y - 1) * L + x] >= 0) || (y < L - 1 && QUI[(y + 1) * L + x] >= 0)) p.dot(px, py, C[0])
        continue
      }
      const dx = x - demi
      const dy = y - demi
      const lx = dx * cosA + dy * sinA
      const ly = -dx * sinA + dy * cosA
      const sorte = ch.sorte[k]
      // L'ÉCLAIRAGE DE LA PIERRE : le dôme qui suit la silhouette, son bruit, ses cratères
      let e = ch.nx[k] * lxp + ch.ny[k] * lyp + ch.nz[k] * LUMIERE.z + ch.bruit[k]
      const cr = ch.cratere[k]
      if (cr !== 0) {
        const cote = (ch.cu[k] * lxp + ch.cv[k] * lyp) / ll
        e = cr === 1 ? (cote > 0.1 ? e - 0.5 : e - 0.18) : cote < -0.2 ? e + 0.3 : e
      }
      if (sorte === 3) {
        // l'éclat de pépite : ses quatre tons selon la lumière de la roche à sa place, plus son propre volume
        // (… FACETTÉ COMME LES CRISTAUX LIBRES — Keko, 02/12 : « donner aux astéroïdes le style de texture des nouveaux
        // cristaux sur leurs pépites incrustées, sans changer la manière dont elles sont incrustées » : l'éclat est une
        // pointe vue de dessus, en pans — cinq ou six autour, une table au cœur des gros —, chaque pan sa pente vers la
        // lampe, aux huit tons de la rampe des cristaux libres (`rampeDuCristal`) ; une arête entre deux pans prend un ton
        // de plus, blanche sur le pan face à la lampe ; la lumière de la roche à sa place l'assombrit)
        const ec = eclats[ch.eclat[k] - 1]
        const C8 = rampeDuCristal(ec.sup ? TEINTES_SUPER : T)
        p.dot(px, py, tonDeLEclat(ec, ch.ex[k], ch.ey[k], lxp / ll, lyp / ll, e, C8))
        continue
      }
      // son creux : le pixel juste après un éclat en s'éloignant de la lampe est dans l'ombre, le pixel juste avant est
      // la lèvre de pierre qui prend la lumière
      if (eclatEn(lx + vx, ly + vy)) e -= 0.45
      else if (eclatEn(lx - vx, ly - vy)) e += 0.3
      // (le bord, sur un pixel : vif côté lampe, sombre en face)
      if (ch.bord[k] === 1) e += ch.nx[k] * lxp + ch.ny[k] * lyp > 0.15 ? 0.3 : -0.25
      p.dot(px, py, C[e > 0.95 ? 5 : e > 0.7 ? 4 : e > 0.4 ? 3 : e > 0.1 ? 2 : 1])
    }
  // LES SUPER CRISTAUX LUISENT (Keko, 02/12 — voir `tonDeLEclat`) : un halo violet sur chacun, qui respire à son rythme
  // (rien dans une image gardée, comme le scintillement)
  if (t > 0)
    for (const ec of eclats) {
      if (!ec.sup) continue
      const gx = Math.floor(cx + 0.5 + ec.x * cosA - ec.y * sinA)
      const gy = Math.floor(cy + 0.5 + ec.x * sinA + ec.y * cosA)
      const bat = 0.5 + 0.5 * Math.sin(t * 3 + tire(ec.g, 7) * 6.28)
      p.glow(gx, gy, 3 + ec.r * 2.4, TEINTES_SUPER[2], 0.3 + 0.2 * bat)
      p.glow(gx, gy, 1 + ec.r, TEINTES_SUPER[3], 0.15 + 0.15 * bat)
    }
  // LES GRANDS ÉCLATS SCINTILLENT : de temps en temps, une petite étoile s'ouvre sur l'un d'eux, à contretemps des
  // autres (rien dans une image gardée : `t` y est nul et la roche ne scintille pas — celles de la tempête sont nues)
  if (t > 0)
    for (const ec of eclats) {
      if (ec.r < 2.2) continue
      const u = (t * 0.35 + tire(ec.g, 5)) % 1
      if (u >= 0.12) continue
      const k = Math.sin((u / 0.12) * Math.PI)
      const ox = ec.x + (lxp / ll) * ec.r * 0.4
      const oy = ec.y + (lyp / ll) * ec.r * 0.4
      const gx = Math.floor(cx + 0.5 + ox * cosA - oy * sinA)
      const gy = Math.floor(cy + 0.5 + ox * sinA + oy * cosA)
      const L = Math.round((ec.r >= 3.5 ? 3 : 2) * k)
      p.dot(gx, gy, 0xffffffff)
      for (let d = 1; d <= L; d++) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(gx + ax * d, gy + ay * d, d === L ? (ec.sup ? TEINTES_SUPER : T)[3] : 0xffffffff, 1 - d / (L + 1))
      p.glow(gx, gy, 3 + ec.r, 0xffffffff, 0.35 * k)
    }
}
/**
 * LE TON D'UN PIXEL D'UN ÉCLAT SERTI (voir `dessinerRocheDuVortex`) : (`ex`, `ey`) sa place dans l'éclat rapportée à son
 * rayon, (`lx`, `ly`) la lampe dans le repère de la roche, `e` la lumière de la roche à sa place, `C` la rampe en huit.
 */
function tonDeLEclat(ec: Eclat, ex: number, ey: number, lx: number, ly: number, e: number, C: number[]): number {
  const n = ec.r >= 2 ? 5 + Math.floor(tire(ec.g, 3) * 2) : 4
  const a0 = tire(ec.g, 4) * Math.PI * 2
  const d = Math.hypot(ex, ey)
  let nx: number
  let ny: number
  let nz: number
  let arete = false
  if (ec.r >= 2.6 && d < 0.34) {
    // (la table : presque à plat, un rien penchée)
    ;(nx = 0.15 * Math.cos(a0)), (ny = 0.15 * Math.sin(a0)), (nz = 0.99)
    arete = d > 0.34 - 1 / ec.r
  } else {
    const u = (((Math.atan2(ey, ex) - a0) / (Math.PI * 2)) % 1 + 1) % 1
    const f = Math.floor(u * n)
    const am = a0 + ((f + 0.5) / n) * Math.PI * 2 + (tire(ec.g, 5, f) - 0.5) * 0.5
    const pente = 0.55 + 0.3 * tire(ec.g, 6, f)
    ;(nx = Math.cos(am) * pente), (ny = Math.sin(am) * pente), (nz = Math.sqrt(1 - pente * pente))
    // (près de la frontière de deux pans, à moins d'un pixel)
    const bord = Math.min(u * n - f, f + 1 - u * n) * ((Math.PI * 2) / n) * d * ec.r
    arete = bord < 0.55 && d > 0.2
  }
  const lam = nx * lx * 0.9 + ny * ly * 0.9 + nz * 0.45
  // (UN SUPER CRISTAL LUIT DE LUI-MÊME — Keko, 02/12 : « un peu glowy et lumineuses ; je les trouve un peu sombres, on perd
  // le côté trésor qu'il faut poursuivre » : plus clair d'au moins trois tons, l'ombre de la roche ne l'éteint presque plus,
  // son reflet blanc vient plus tôt)
  const vif = ec.sup
  const s = vif ? 0.45 + 0.6 * Math.max(0, lam) + 0.1 * (e - 0.5) : 0.15 + 0.7 * Math.max(0, lam) + 0.35 * (e - 0.5)
  // (le reflet blanc : sur l'arête du pan face à la lampe seulement — tout le pan en blanc, c'était une tache)
  if (arete && lam > (vif ? 0.5 : 0.7) && (vif || e > 0.25) && ec.r >= 2) return 0xffffffff
  const i = Math.max(vif ? 3 : 1, Math.min(6, Math.round(1 + s * 5.6))) + (arete ? 1 : 0)
  return C[Math.min(7, i)]
}
/** Une graine dérivée (pour la forme de chaque éclat). */
const hacheDe = (g: number, i: number): number => Math.floor(tire(g, 93, i) * 0x7fffffff)

/** Une teinte de l'arc-en-ciel (`h` de 0 à 1), claire `l` (0 à 1), en entier de couleur. */
export function irise(h: number, l = 0.55, sat = 0.95): number {
  const k = (n: number): number => (n + h * 12) % 12
  const a = sat * Math.min(l, 1 - l)
  const f = (n: number): number => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
  return (255 << 24) | (f(4) << 16) | (f(8) << 8) | f(0)
}
/**
 * LA PUCE D'UN COFFRE (Keko, 12/12 : « une puce électronique brillante, multicolore, bien shiny ; quand on la ramasse, on a
 * la carte spéciale ») : un boîtier d'encre à huit pattes d'or, son cœur de silicium IRISÉ — l'arc-en-ciel qui coule en
 * diagonale —, un reflet blanc qui le traverse, un halo qui change de teinte, une étincelle à son coin ; elle flotte.
 * `age` : depuis sa naissance (elle monte du coffre).
 */
export function dessinerPuce(p: PeintreRoche & { px(x: number, y: number, c: number): void; rect(x: number, y: number, w: number, h: number, c: number): void }, x0: number, y0: number, t: number, age: number, graine = 0): void {
  // (DEUX FOIS PLUS GROSSE — Keko, 12/12 : « tu peux grossir la puce ? » : chaque pixel de son dessin en fait quatre)
  const E = 2
  // (… AU CENTRE DU COFFRE, là où elle se prend — Keko, 12/12 : elle ne monte plus)
  void age
  const x = Math.round(x0)
  const y = Math.round(y0 + Math.sin(t * 2.4 + tire(graine, 74) * 6.28) * 1.5)
  const q = (i: number, j: number, c: number, w = 1, h = 1): void => p.rect(x + i * E - 1, y + j * E - 1, w * E, h * E, c)
  const H = (h: string): number => (noyau as { hex(h: string): number }).hex(h)
  const h = (t * 0.35) % 1
  p.glow(x, y, 34, irise(h), 0.32 + 0.12 * Math.sin(t * 5))
  p.glow(x, y, 16, irise((h + 0.5) % 1, 0.7), 0.25)
  // (les pattes, trois de chaque côté, en or)
  const OR = ['#6b3a0c', '#c48412', '#ffe066'].map(H)
  for (let i = 0; i < 3; i++) {
    const d = -3 + i * 3
    q(-6, d, OR[1]), q(-5, d, OR[2])
    q(6, d, OR[1]), q(5, d, OR[2])
    q(d, -6, OR[1]), q(d, -5, OR[2])
    q(d, 6, OR[1]), q(d, 5, OR[2])
  }
  // (le boîtier, cerné d'encre)
  q(-4, -4, H('#0b0a12'), 9, 9)
  q(-3, -3, H('#22263a'), 7, 7)
  // (le cœur irisé : l'arc-en-ciel coule en diagonale ; un reflet blanc le traverse)
  const reflet = ((t * 0.9 + tire(graine, 75)) % 1.6) * 8 - 3
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const u = (i + j) / 10
      const blanc = Math.abs(i - j - reflet) < 0.8
      q(i, j, blanc ? H('#ffffff') : irise((h + u + 1) % 1, 0.58 + 0.12 * Math.sin(t * 6 + i - j)))
    }
  // (une étincelle à son coin, qui bat)
  const s = Math.max(0, Math.sin(t * 3.1 + graine))
  if (s > 0.6) {
    const l = Math.round(3 + (5 * (s - 0.6)) / 0.4)
    const cx = x + 4 * E
    const cy = y - 4 * E
    for (let k = 1; k <= l; k++) {
      const c = k <= 2 ? H('#ffffff') : irise(h, 0.8)
      p.px(cx + k, cy, c), p.px(cx - k, cy, c), p.px(cx, cy + k, c), p.px(cx, cy - k, c)
    }
  }
}
