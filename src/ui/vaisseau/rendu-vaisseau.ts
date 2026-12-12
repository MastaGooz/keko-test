/**
 * LE VAISSEAU DU HANGAR, RENDU PIXEL PAR PIXEL (Keko, 10/11 : « retravaille les éléments de pixel art — vaisseau,
 * parties — pour un rendu optimal et sublimé ») : au lieu de polygones à aplats agrandis, chaque pièce est une FORME
 * (un contour en unités du vaisseau, une matière, un relief) et chaque pixel de l'écran est éclairé à part :
 *
 * - LE RELIEF donne une normale : le fuselage est un CYLINDRE (la lumière glisse en travers), la verrière et le dôme du
 *   foreur des DÔMES, les ailes des PLAQUES un peu penchées ; la lumière vient d'en haut à gauche (les lampes du hangar).
 * - LES RAMPES GLISSENT EN TEINTE (les ombres vers le violet, les lumières vers le clair et chaud), six tons par matière,
 *   et la frontière entre deux tons est TRAMÉE (Bayer 2 × 2) — pas de dégradé lisse, pas d'« ombrage en coussin ».
 * - LES BORDS : un biseau (le bord tourné vers la lumière s'éclaire, l'autre s'assombrit), une ombre de contact sous ce
 *   qui est posé dessus, un REFLET (rim light) froid sur les bords à l'ombre, et un CONTOUR SÉLECTIF : sombre à l'ombre,
 *   de la couleur de la matière côté lumière — jamais un noir uniforme.
 * - LES REFLETS SPÉCULAIRES sur le métal et le verre ; les FLAMMES sont émissives (pas éclairées, pas cernées).
 *
 * Le même rendu sert aux pictogrammes des pièces dans l'interface : une pièce seule, mise à l'échelle de sa case.
 */
import * as noyau from 'pixelfx'

type Peintre = { rect(x: number, y: number, w: number, h: number, c: number, a?: number): void; glow(x: number, y: number, r: number, c: number, k?: number): void }
const hex = (noyau as unknown as { hex(h: string): number }).hex
const mix = (noyau as unknown as { mix(a: number, b: number, t: number): number }).mix

export type Matiere = 'coque' | 'blinde' | 'aile' | 'verre' | 'metal' | 'acier' | 'rouge' | 'or' | 'feu' | 'ion' | 'laser' | 'emeraude' | 'carmin' | 'grenat' | 'ambre' | 'violet' | 'glace' | 'marque' | 'suie' | 'cuivre' | 'perle' | 'sarcelle' | 'kaki' | 'graphite' | 'nacre' | 'indigo' | 'obsidienne' | 'mauve' | 'plasma' | 'chitine' | 'chair' | 'bile' | 'os' | 'ecaille' | 'venin' | 'lie' | 'quartz' | 'facette' | 'energie' | 'neant' | 'rayonnement' | 'decor' | 'decor2' | 'mante' | 'elytre' | 'membrane' | 'spectre' | 'lumiere' | 'ver' | 'anneau' | 'cerveau' | 'voile' | 'oeuf' | 'feuDeGlace' | 'feuArcane'
/** `coeur` : LE CŒUR DU NÉANT, peint pixel par pixel (voir `Forme.coeur`) ; `lueur` : une lumière d'un seul ton (`Forme.ton`), sans ombre ni contour. */
export type Relief = 'cyl' | 'plat' | 'dome' | 'emis' | 'coeur' | 'lueur'
export type Forme = {
  pts: [number, number][]
  mat: Matiere
  relief: Relief
  /** Pour un dôme : son centre et ses rayons (en unités du vaisseau). */
  dome?: { x: number; y: number; rx: number; ry: number }
  /** Pour une plaque : de quel côté elle penche (−1, +1 ; 0 à plat). */
  penche?: number
  /** Pour une flamme : la base (x de la tuyère) et la pointe, pour son dégradé. */
  feu?: { base: number; pointe: number }
  /** Pour le cœur du Néant : son centre, son rayon (battement compris), l'instant et son battement (0 à 1). */
  coeur?: { x: number; y: number; r: number; t: number; pouls: number; /** Sa forme, selon l'arme (voir `Allure.noyau`). */ forme?: string }
  /** Pour une lueur : le ton de la rampe (0 sombre à 5 clair). */
  ton?: number
}

/** Les rampes, du plus sombre au plus clair, en teinte glissante. */
const RAMPES: Record<Matiere, number[]> = {
  coque: ['#151330', '#252b52', '#3a4b7a', '#5878a6', '#8eb0d4', '#d2eaff'].map(hex),
  blinde: ['#13161c', '#242d33', '#38484b', '#566b69', '#889f96', '#cbe0d2'].map(hex),
  aile: ['#16122c', '#29264c', '#413c6e', '#625e98', '#938ec2', '#d2cdf0'].map(hex),
  verre: ['#051a2c', '#0a3756', '#0f6a92', '#24aacc', '#7ee8fb', '#ffffff'].map(hex),
  metal: ['#0c0a12', '#1c1925', '#302c3b', '#4b4657', '#716b7f', '#aaa3b5'].map(hex),
  acier: ['#151520', '#2a2a3a', '#45455a', '#68687f', '#9797ad', '#d6d6e6'].map(hex),
  rouge: ['#26080f', '#561220', '#93202e', '#d0443a', '#ff8456', '#ffcf9a'].map(hex),
  or: ['#2a1606', '#6b3a0c', '#a8650f', '#d99a1c', '#f2c23a', '#fff2a8'].map(hex),
  feu: ['#5a1206', '#b8320a', '#f06a14', '#ffb02e', '#ffe680', '#ffffff'].map(hex),
  ion: ['#0a2a6a', '#1250b8', '#1a8ae8', '#40c0ff', '#a0ecff', '#ffffff'].map(hex),
  laser: ['#3a0a10', '#a01020', '#ff2a3a', '#ff7a5a', '#ffd0a0', '#ffffff'].map(hex),
  emeraude: ['#062a18', '#0c5a32', '#16935a', '#2ed08a', '#8affc6', '#ffffff'].map(hex),
  // le RIVAL du vol : sa coque rouge sombre, ses ailes grenat, sa verrière d'ambre, son laser violet
  carmin: ['#1c0810', '#481622', '#7a2a36', '#aa4450', '#d67278', '#f6b4ac'].map(hex),
  grenat: ['#16070f', '#35101e', '#571c2e', '#7e3042', '#ad5360', '#de908e'].map(hex),
  ambre: ['#2a1404', '#6a3608', '#c87214', '#ffb840', '#ffe49a', '#ffffff'].map(hex),
  violet: ['#1a0a2a', '#5a1a90', '#9a3ae0', '#c070ff', '#e8c0ff', '#ffffff'].map(hex),
  // les CRISTAUX du Frimas : une glace bleue, presque blanche dans la lumière
  glace: ['#151a3d', '#212f6b', '#2c58aa', '#3a8bd8', '#7ed4f8', '#e6fbff'].map(hex),
  // LA MARQUE DU JOUEUR (Keko, 16/11 : « la couleur choisie sert juste à marquer certains emplacements, des petits ») :
  // le bout des ailes, des voyants ; sa rampe vient de la couleur du joueur, celle-ci n'est que celle par défaut (le rouge
  // des bouts d'ailes de toujours)
  marque: ['#26080f', '#561220', '#93202e', '#d0443a', '#ff8456', '#ffcf9a'].map(hex),
  // CHAQUE VAISSEAU A SA COULEUR À LUI (Keko, 16/11 : « le reste du vaisseau a sa propre couleur et sa propre identité ») :
  // la Salamandre, de la suie et du cuivre ; la Sentinelle, de la perle et de la sarcelle ; l'Ingénieur, du kaki et du
  // graphite ; le Frimas, de la nacre et de l'indigo — le chasseur garde l'acier bleuté de la série
  suie: ['#100a10', '#211619', '#352527', '#4f3a36', '#79594c', '#b8917a'].map(hex),
  cuivre: ['#1e0a08', '#43180f', '#73311b', '#a8542c', '#d9864c', '#ffc890'].map(hex),
  perle: ['#14152a', '#282b45', '#464b68', '#737a96', '#aab2c8', '#eef2fa'].map(hex),
  sarcelle: ['#061a20', '#0b3438', '#135a5a', '#1f8882', '#46beb2', '#a6f0e0'].map(hex),
  kaki: ['#121306', '#262810', '#3f421e', '#5e6232', '#888d52', '#c6c98e'].map(hex),
  graphite: ['#0d0d12', '#1b1b22', '#2d2d36', '#45454f', '#686874', '#a2a2ae'].map(hex),
  // (… LA GLACE, PLUS LE VIOLET — Keko, 19/11 : « la couleur de base du Frimas trop proche de celle du Pulsar ; une
  // identité vraiment liée à la glace » ; puis le Blizzard en base, puis « mettre le skin 3 en skin 1 » : ce sont les
  // couleurs du Glacier — une carapace bleu d'iceberg, des croissants de neige ; les noms des matières restent)
  nacre: ['#0d2036', '#163e5f', '#226691', '#309dcf', '#7fc9e1', '#cef5fd'].map(hex),
  indigo: ['#26292f', '#444a53', '#67727e', '#9aa4ac', '#dee2e4', '#f0f3f4'].map(hex),
  // LE PULSAR (Keko, 16/11 : « des tons un peu violets ») : une carapace d'obsidienne, des ailes mauves, et LE PLASMA —
  // du violet au bleu, puis au blanc (les teintes du « Plasma explosion » de pixelfx)
  obsidienne: ['#0b0816', '#171128', '#261c40', '#3a2c5c', '#58457f', '#8a74b0'].map(hex),
  mauve: ['#170a26', '#2e1448', '#4c2272', '#6e369c', '#9a5cc8', '#d6a8f0'].map(hex),
  plasma: ['#2a0c5a', '#4a1a8c', '#8a3ce0', '#4a7cf0', '#7cc0ff', '#f0f8ff'].map(hex),
  // LE KRAKEN (Keko, 16/11 : « organique, les vaisseaux zergs ») : une chitine brun violacé, une chair rose sang, une bile
  // jaune-vert qui luit (ses yeux, son jet), de l'os pour ses aiguilles et ses épines
  chitine: ['#120a14', '#24131f', '#3a1f2c', '#56303a', '#7c4a4c', '#b07a6c'].map(hex),
  chair: ['#2a0a18', '#5a1430', '#8e2a48', '#c04a62', '#e8808a', '#ffc4c0'].map(hex),
  bile: ['#1a2a06', '#3a5a0c', '#6a9a14', '#a8d42a', '#e0f870', '#ffffe0'].map(hex),
  // (LE CERVEAU ET LA MEMBRANE DES PARASITES DU VER, LA COQUE DE SES ŒUFS — Keko, 19/11 : « que le skin des œufs et des
  // parasites soit le même que le skin du corps, qu'on puisse faire le lien » : des matières à eux, que ses apparences
  // teintent — celles-ci sont celles d'origine, le mauve, le turquoise (`voile`, sa membrane), le vert pâle)
  // (LES FLAMMES DU FRIMAS ET DU PULSAR, que leurs apparences ne touchent pas — Keko, 19/11 : « que la lumière des
  // propulseurs du Frimas soit toujours très claire, presque blanche, comme un propulseur au feu de glace ; celui du Pulsar
  // toujours bleu-violet ; ne change pas la couleur du réacteur avec le skin »)
  feuDeGlace: ['#3a5a6a', '#7aa8bc', '#b8e0ee', '#e0f6ff', '#f4fcff', '#ffffff'].map(hex),
  feuArcane: ['#140a3a', '#2a1a7a', '#4a3ac0', '#6a6aff', '#a8b0ff', '#e8ecff'].map(hex),
  cerveau: ['#1c0a2e', '#3a2460', '#5a3a8e', '#a084dc', '#d4c4fa', '#ffffff'].map(hex),
  voile: ['#04181c', '#0a3a40', '#167070', '#2aa8a8', '#7af0e0', '#d0fff8'].map(hex),
  oeuf: ['#10160a', '#2c3814', '#56682a', '#8ea050', '#c4d488', '#eef6c8'].map(hex),
  os: ['#2a2218', '#4a3e2c', '#76664a', '#a8987a', '#d6ccb0', '#fffaf0'].map(hex),
  // LA VOUIVRE (Keko, 16/11 : « organique, la corrosion et le toxique ») : des écailles vert sombre, un venin vert acide qui
  // luit (ses sacs, sa gueule, son jet), une lie violette pour ses membranes — le vert et le violet du poison
  ecaille: ['#0a120e', '#14241a', '#22382a', '#34523c', '#4f7454', '#86a87c'].map(hex),
  venin: ['#1a3006', '#2e5a08', '#4e8e10', '#7cc81c', '#b8f040', '#f0ffb0'].map(hex),
  lie: ['#140a18', '#26122e', '#3c1c48', '#563068', '#7a4c8e', '#a678b8'].map(hex),
  // LE PRISME (Keko, 16/11 : « un vaisseau cristallin ») : un quartz clair qui accroche la lumière ; des facettes plus
  // sombres pour sa cage ; une énergie pure pour son cristal.
  // (LE VAISSEAU DE LUMIÈRE — Keko, 18/11 : « on associe la lumière au prisme : il envoie des rayons, il est basé sur le
  // rayonnement, les traits, les lasers ; ne touche pas à la forme ni à la structure, retravaille la texture et les
  // couleurs » : le bleu lavande de glace est devenu la LUMIÈRE DU SOLEIL — un quartz ivoire qui monte au blanc, une cage
  // d'or pâle, une énergie d'or blanc)
  quartz: ['#3a2a10', '#7a5a20', '#c09a40', '#f0d880', '#fff6d0', '#ffffff'].map(hex),
  facette: ['#2a200e', '#4e3c1a', '#7e6430', '#b49a58', '#e0cc88', '#fff2c0'].map(hex),
  energie: ['#5a3a08', '#b08020', '#ffd050', '#ffeaa0', '#fffae0', '#ffffff'].map(hex),
  // LE NÉANT (Keko, 16/11 : « un vaisseau du void, qui utilisera l'espace-temps et les dimensions ») : les teintes de
  // l'« Energy core » de pixelfx — un magenta qui sort du noir —, sombres pour sa matière, claires pour ses anneaux
  neant: ['#1a0516', '#3d0a33', '#701560', '#b0228f', '#f53cd1', '#ff86e6'].map(hex),
  // (… ASSOMBRIS — Keko, 16/11 : « assombrir le vaisseau du vide »)
  rayonnement: ['#14040f', '#2e0a28', '#521046', '#80186e', '#b0228f', '#e070c8'].map(hex),
  // LES DÉTAILS D'UNE APPARENCE (Keko, 17/11 : « trois skins par vaisseau, qui changent les petits détails et les
  // couleurs ») : des bandes, des liserés, des taches — chaque apparence leur donne ses rampes (voir `peaux.ts`)
  decor: ['#26080f', '#561220', '#93202e', '#d0443a', '#ff8456', '#ffcf9a'].map(hex),
  decor2: ['#0d0d12', '#1b1b22', '#2d2d36', '#45454f', '#686874', '#a2a2ae'].map(hex),
  // LA MANTE (Keko, 17/11 : la troisième bête de l'Essaim) : une chitine vert feuille, des élytres plus sombres, des ailes
  // de membrane pâle et irisée
  mante: ['#0c1a08', '#1a3410', '#2e5a18', '#4a8a24', '#7cbc3c', '#c8f080'].map(hex),
  elytre: ['#0e100a', '#1e2414', '#323c1e', '#4c5a2a', '#6e8038', '#a0b060'].map(hex),
  membrane: ['#1a2030', '#2e3a50', '#4a6078', '#7a98ac', '#b8d4d8', '#f0fff4'].map(hex),
  // LE VER (Keko, 17/11 : à la place de la Mante, « un vaisseau sous la forme d'un ver ») : une chair de sable, des anneaux
  // de chitine brune
  // (plus sombre — Keko, 18/11 : « plus menaçant » ; et ses pics d'os, clairs, s'y détachent : sur la chair beige d'avant,
  // ils se perdaient)
  ver: ['#140c06', '#2a1a0c', '#46301a', '#644626', '#866034', '#a87e48'].map(hex),
  anneau: ['#120a06', '#24160c', '#3c2614', '#5a3a1e', '#7c5430', '#a87c50'].map(hex),
  // LE TESSERACT (Keko, 17/11 : le troisième des Innommés) : une lumière vert d'eau pour ses arêtes ; (18/11 : « le
  // vaisseau de lumière ») SON CŒUR DE LUMIÈRE, d'eau pâle jusqu'au blanc — il a remplacé l'œil jaune
  spectre: ['#03140f', '#063028', '#0c5a48', '#18a080', '#50e8c0', '#c8fff0'].map(hex),
  lumiere: ['#0c2a24', '#1e5a4c', '#4aa890', '#a0f0dc', '#e8fff8', '#ffffff'].map(hex),
}
/** LE CŒUR DU NÉANT, ses huit tons : ceux du cœur de l'« Energy core » de pixelfx. */
const COEUR = ['#1a0516', '#3d0a33', '#701560', '#b0228f', '#f53cd1', '#ff86e6', '#ffd2f6', '#ffffff'].map(hex)
/**
 * LA COULEUR D'UN PIXEL DU CŒUR — UNE SINGULARITÉ (Keko, 16/11 : « assombrir le vaisseau du vide, et remplacer son cœur
 * électrique par un truc qui rappelle plus une singularité » ; le plasma de l'« Energy core » d'abord) : un TROU NOIR vu
 * de dessus — l'horizon, noir ; l'ANNEAU DE PHOTONS, mince, plus clair du côté où le disque vient vers nous (il tourne) et
 * qui s'allume au battement ; un liseré sombre ; LE DISQUE D'ACCRÉTION, deux bras en spirale qui s'enroulent vers
 * l'horizon en tournant, chauds au bord intérieur, sombres au dehors.
 */
const HORIZON = hex('#030006')
/**
 * LES HUIT TONS DU CŒUR, tirés de la rampe de sa matière (Keko, 17/11 : les apparences le recolorent) : ses six tons, puis
 * deux lumières vers le blanc ; la rampe d'origine redonne ceux de l'« Energy core ».
 */
const coeursGardes = new WeakMap<number[], number[]>()
function paletteDuCoeur(r: number[]): number[] {
  if (r === RAMPES.neant) return COEUR
  if (!coeursGardes.has(r)) {
    coeursGardes.set(r, [...r, mix(r[5], BLANC, 0.6), BLANC])
  }
  return coeursGardes.get(r)!
}
function pixelDuCoeur(c: { x: number; y: number; r: number; t: number; pouls: number; forme?: string }, lx: number, ly: number, COEUR: number[]): number {
  const dx = lx - c.x
  const dy = ly - c.y
  const d = Math.hypot(dx, dy) / c.r
  const a = Math.atan2(dy, dx)
  // L'INTRICATION — UN LIEN INFINI (Keko, 19/11) : un huit couché qui tourne lentement — sa boucle de lumière, deux
  // horizons noirs dans ses lobes, une lueur sombre autour
  if (c.forme === 'drain') {
    if (d > 0.93) return COEUR[1]
    const ro = c.t * 0.5
    const u = (dx * Math.cos(ro) + dy * Math.sin(ro)) / c.r
    const v = (-dx * Math.sin(ro) + dy * Math.cos(ro)) / c.r
    const A = 0.82
    const q = u * u + v * v
    const f = q * q - A * A * (u * u - v * v)
    // (la distance à la courbe : la valeur divisée par sa pente — mesuré à la capture : un seuil sur la valeur seule
    // remplissait tout le milieu)
    const gu = 4 * u * q - 2 * A * A * u
    const gv = 4 * v * q + 2 * A * A * v
    const e = Math.abs(f) / Math.max(0.35, Math.hypot(gu, gv))
    if (e < 0.075) {
      const face = 0.5 + 0.5 * Math.cos(Math.atan2(v, u) * 2 - c.t * 3)
      return face > 0.6 || c.pouls > 0.6 ? COEUR[7] : COEUR[5]
    }
    if (e < 0.13) return COEUR[3]
    if (f < 0) return HORIZON
    return d < 0.7 ? COEUR[2] : COEUR[1]
  }
  // LES VRILLES — UN CŒUR D'OMBRE QUI LES LANCE (Keko, 19/11) : un noyau noir d'où sortent cinq vrilles torsadées, qui
  // tournent ; leur bord luit
  if (c.forme === 'vrille') {
    if (d < 0.32) return HORIZON
    if (d < 0.38) return c.pouls > 0.6 ? COEUR[6] : COEUR[4]
    if (d > 0.95) return COEUR[1]
    const vr = Math.cos(5 * a + 5 * d - c.t * 2.2)
    const largeur = 0.55 + 0.4 * (1 - d)
    if (vr > 1 - largeur) return vr > 1 - largeur * 0.35 ? COEUR[0] : HORIZON
    if (vr > 1 - largeur - 0.18) return d < 0.6 ? COEUR[6] : COEUR[4]
    return d < 0.6 ? COEUR[2] : COEUR[1]
  }
  if (d < 0.4) return HORIZON
  if (d < 0.52) {
    const face = 0.5 + 0.5 * Math.cos(a - c.t * 1.6)
    return face > 0.62 || c.pouls > 0.6 ? COEUR[7] : face > 0.3 ? COEUR[6] : COEUR[4]
  }
  if (d < 0.58) return COEUR[0]
  if (d > 0.93) return COEUR[1]
  // (les bras : une spirale qui tourne et s'enroule vers l'horizon)
  const bras = Math.sin(2 * a + 9 * (1 - d) - c.t * 4.5)
  const chaud = 1 - (d - 0.58) / 0.35
  if (bras > 0.55) return chaud > 0.62 ? COEUR[5] : chaud > 0.3 ? COEUR[4] : COEUR[3]
  return chaud > 0.62 ? COEUR[3] : chaud > 0.3 ? COEUR[2] : COEUR[1]
}
/** Trois tons d'une matière (sombre, moyen, clair), pour ce que la page peint à la main (les drones). */
/**
 * LES SEIZE SOMMETS D'UN HYPERCUBE à l'instant `t` (le Tesseract, et l'hypercube qu'il lance — Keko, 18/11 : « un cube
 * en quatre dimensions, un peu comme sa propre structure ») : tournés dans deux plans qui touchent la quatrième dimension
 * (x-w et y-w) et dans un plan ordinaire, ramenés en trois dimensions par perspective, à l'échelle 1 (le grand cube fait
 * à peu près ±1,5). `z` dit s'il est devant ou derrière, `w` s'il est du cube du dehors.
 */
export function sommetsDUnHypercube(t: number): { x: number; y: number; z: number; w: number }[] {
  const aw = t * 0.55
  const bw = t * 0.37 + 0.7
  const cz = t * 0.21 + 0.4
  return Array.from({ length: 16 }, (_, k) => {
    let x = k & 1 ? 1 : -1
    let y = k & 2 ? 1 : -1
    let z = k & 4 ? 1 : -1
    let w = k & 8 ? 1 : -1
    ;[x, w] = [x * Math.cos(aw) - w * Math.sin(aw), x * Math.sin(aw) + w * Math.cos(aw)]
    ;[y, w] = [y * Math.cos(bw) - w * Math.sin(bw), y * Math.sin(bw) + w * Math.cos(bw)]
    ;[x, z] = [x * Math.cos(cz) - z * Math.sin(cz), x * Math.sin(cz) + z * Math.cos(cz)]
    const k4 = 3 / (3 - w)
    return { x: x * k4, y: y * k4, z: z * k4, w }
  })
}
/** SES TRENTE-DEUX ARÊTES : les paires de sommets qui ne diffèrent que d'une coordonnée, et laquelle (8 : celles qui joignent les deux cubes). */
export const ARETES_DE_L_HYPERCUBE: [number, number, number][] = []
for (let i = 0; i < 16; i++)
  for (let j = i + 1; j < 16; j++) {
    const d = i ^ j
    if ((d & (d - 1)) === 0) ARETES_DE_L_HYPERCUBE.push([i, j, d])
  }
/** La rampe entière d'une matière (six tons, du plus sombre au plus clair). */
export const rampeDeLaMatiere = (m: Matiere): number[] => RAMPES[m]

export function tonsDeLaMatiere(m: Matiere): [number, number, number] {
  return [RAMPES[m][2], RAMPES[m][3], RAMPES[m][4]]
}
const CONTOUR = hex('#07050e')
const BLANC = hex('#ffffff')
const BAYER = [0, 2, 3, 1]
/** Les quatre voisins d'un pixel (dx, dy), à plat : pas de tableau fabriqué à chaque pixel. */
const VOISINS = [1, 0, -1, 0, 0, 1, 0, -1]

/**
 * LES LIVRÉES (Keko, 12/11 : « un système de changement de couleur du châssis ») : la couleur de la coque et des ailes
 * du joueur. Chacune est UNE TEINTE (en degrés), une saturation et une clarté ; ses rampes en sont tirées comme celles
 * de la série — six tons du sombre au clair, la teinte qui glisse (plus froide dans l'ombre), les ailes un cran plus
 * sombres et décalées. La première, « Série », garde les rampes d'origine.
 */
export type Livree = { id: string; nom: string; teinte: number; saturation: number; clarte: number }
export const LIVREES: Livree[] = [
  { id: 'serie', nom: 'Série', teinte: 215, saturation: 0.4, clarte: 1 },
  // (le rouge : celui du rival, et ce n'est pas grave — Keko : « l'ennemi est un placeholder »)
  { id: 'rouge', nom: 'Rouge', teinte: 356, saturation: 0.7, clarte: 1 },
  { id: 'braise', nom: 'Braise', teinte: 22, saturation: 0.7, clarte: 1 },
  { id: 'or', nom: 'Or', teinte: 44, saturation: 0.75, clarte: 1 },
  { id: 'jade', nom: 'Jade', teinte: 135, saturation: 0.45, clarte: 1 },
  { id: 'lagon', nom: 'Lagon', teinte: 178, saturation: 0.55, clarte: 1 },
  { id: 'iris', nom: 'Iris', teinte: 272, saturation: 0.5, clarte: 1 },
  { id: 'rose', nom: 'Rose', teinte: 328, saturation: 0.55, clarte: 1 },
  { id: 'ivoire', nom: 'Ivoire', teinte: 40, saturation: 0.1, clarte: 1.18 },
  { id: 'nuit', nom: 'Nuit', teinte: 235, saturation: 0.18, clarte: 0.55 },
  // LES COULEURS DES JOUEURS du jeu du vortex (Keko, 15/11 : « une couleur au choix entre rouge, bleu, vert et jaune —
  // chaque joueur aura une couleur pour bien s'identifier ») : franches, bien distinctes ; le rouge est celui d'au-dessus
  { id: 'bleu', nom: 'Bleu', teinte: 214, saturation: 0.78, clarte: 1 },
  { id: 'vert', nom: 'Vert', teinte: 122, saturation: 0.6, clarte: 1 },
  { id: 'jaune', nom: 'Jaune', teinte: 50, saturation: 0.85, clarte: 1.08 },
  // (… PUIS UN PANEL PLUS LARGE — Keko, 16/11 : « ce serait sympa pour les joueurs de choisir parmi un panel de couleurs
  // un peu plus large » : douze, le tour du cercle des teintes, et le blanc ; des identifiants à elles, les livrées du Nova
  // Drifter gardent les leurs)
  { id: 'orange', nom: 'Orange', teinte: 26, saturation: 0.9, clarte: 1.04 },
  { id: 'lime', nom: 'Lime', teinte: 84, saturation: 0.75, clarte: 1.08 },
  { id: 'turquoise', nom: 'Turquoise', teinte: 166, saturation: 0.7, clarte: 1.02 },
  { id: 'cyan', nom: 'Cyan', teinte: 190, saturation: 0.85, clarte: 1.06 },
  { id: 'violet', nom: 'Violet', teinte: 274, saturation: 0.72, clarte: 1.04 },
  { id: 'magenta', nom: 'Magenta', teinte: 310, saturation: 0.78, clarte: 1.02 },
  { id: 'dragee', nom: 'Dragée', teinte: 334, saturation: 0.7, clarte: 1.3 },
  { id: 'blanc', nom: 'Blanc', teinte: 220, saturation: 0.06, clarte: 1.22 },
]
/** Les couleurs qu'un joueur du jeu du vortex peut prendre, dans l'ordre ; les autres livrées sont celles du Nova Drifter. */
export const COULEURS_DE_JOUEUR = ['rouge', 'orange', 'jaune', 'lime', 'vert', 'turquoise', 'cyan', 'bleu', 'violet', 'magenta', 'dragee', 'blanc']
function tsl(h: number, s: number, l: number): number {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return hex('#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join(''))
}
const CLARTES = [0.13, 0.23, 0.35, 0.5, 0.69, 0.9]
/** Une rampe de six tons tirée d'une teinte (degrés), d'une saturation, d'une clarté (1 : celle de la série) et d'un assombrissement. */
export function rampeDeTeinte(h: number, s: number, clarte = 1, sombre = 0): number[] {
  return rampeDeLaTeinte(h, s, clarte, sombre)
}
function rampeDeLaTeinte(h: number, s: number, clarte: number, sombre: number): number[] {
  return CLARTES.map((l, i) => tsl(h + 14 - (i / 5) * 22, Math.min(1, s * (i === 5 ? 1.5 : 1)), Math.max(0.04, Math.min(0.95, (l - sombre) * clarte))))
}
const rampesGardees = new Map<string, Partial<Record<Matiere, number[]>> | undefined>()
/** Les rampes d'une livrée, pour `Options.rampes` : la coque, la coque blindée (plus terne), les ailes. Rien pour la série. */
export function rampesDeLaLivree(id: string): Partial<Record<Matiere, number[]>> | undefined {
  if (!rampesGardees.has(id)) {
    const l = LIVREES.find((x) => x.id === id)
    rampesGardees.set(id, l === undefined || l.id === 'serie' ? undefined : { coque: rampeDeLaTeinte(l.teinte, l.saturation, l.clarte, 0), blinde: rampeDeLaTeinte(l.teinte, l.saturation * 0.6, l.clarte * 0.92, 0.02), aile: rampeDeLaTeinte(l.teinte + 16, l.saturation * 0.9, l.clarte, 0.03) })
  }
  return rampesGardees.get(id)
}
const marquesGardees = new Map<string, number[]>()
/**
 * LA MARQUE d'une couleur de joueur, pour `Options.rampes.marque` (le jeu du vortex) : la même teinte, plus vive et un
 * peu plus claire — elle ne couvre que de petites zones, il faut qu'elle s'y lise.
 */
export function rampeDeLaMarque(id: string): number[] | undefined {
  const l = LIVREES.find((x) => x.id === id)
  if (l === undefined || l.id === 'serie') return undefined
  if (!marquesGardees.has(id)) marquesGardees.set(id, rampeDeLaTeinte(l.teinte, Math.min(1, l.saturation * 1.2), l.clarte * 1.08, 0))
  return marquesGardees.get(id)
}
/** Trois tons d'une livrée (sombre, moyen, clair), pour sa pastille. */
export function tonsDeLaLivree(id: string): [number, number, number] {
  const r = rampesDeLaLivree(id)?.coque ?? RAMPES.coque
  return [r[2], r[3], r[4]]
}

/** La lumière, en unités du vaisseau (le nez vers +x) : de l'avant et de la gauche, et d'en haut. */
const LUM = (() => {
  const v = [0.55, -0.55, 0.63]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((c) => c / n)
})()
/** Le demi-vecteur (lumière + regard vers nous), pour le spéculaire. */
const DEMI = (() => {
  const v = [LUM[0], LUM[1], LUM[2] + 1]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((c) => c / n)
})()

function dedans(pts: [number, number][], x: number, y: number): boolean {
  let d = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}
/** La demi-largeur d'un fuseau à l'abscisse x (le plus grand |y| du contour à cette abscisse). */
function demiLargeur(pts: [number, number][], x: number): number {
  let m = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [x0, y0] = pts[j]
    const [x1, y1] = pts[i]
    if ((x0 - x) * (x1 - x) > 0 || x0 === x1) continue
    const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    m = Math.max(m, Math.abs(y))
  }
  return m
}
/** Un ovale en polygone. */
export function ovale(cx: number, cy: number, rx: number, ry: number, n = 16): [number, number][] {
  return Array.from({ length: n }, (_, i): [number, number] => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry])
}
/** L'enveloppe convexe d'un nuage de points (la chaîne monotone) : la silhouette d'un cristal. */
function enveloppeDe(pts: [number, number][]): [number, number][] {
  const P = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const croix = (o: [number, number], a: [number, number], b: [number, number]): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const bas: [number, number][] = []
  const haut: [number, number][] = []
  for (const q of P) {
    while (bas.length >= 2 && croix(bas[bas.length - 2], bas[bas.length - 1], q) <= 0) bas.pop()
    bas.push(q)
  }
  for (const q of P.reverse()) {
    while (haut.length >= 2 && croix(haut[haut.length - 2], haut[haut.length - 1], q) <= 0) haut.pop()
    haut.push(q)
  }
  return bas.slice(0, -1).concat(haut.slice(0, -1))
}
/**
 * L'INSECTE DE L'INVASION, LE MOB LE PLUS FAIBLE (Keko, 21/11 : « je trouve les ennemis un peu moches, simplistes, et pas
 * vraiment dans le style des vaisseaux ; rework les ennemis avec l'objectif de créer les ennemis les plus basiques du
 * jeu » — « insecte chitineux », choisi parmi trois, de la taille d'avant) : UNE PETITE BÊTE DE L'ESSAIM, DANS LA
 * LANGUE DES VAISSEAUX — des formes éclairées par la lumière du monde, des matières, un contour d'encre. Vue de dessus,
 * la tête vers +x, en pixels du monde (16 de long) : six pattes articulées qui marchent (`marche`), un abdomen de
 * chitine violette annelé et son dard d'os, deux ailes de membrane qui vibrent, un thorax, une tête en dôme, deux yeux de
 * bile, deux mandibules d'os qui s'ouvrent (`morsure`, de 0 fermées à 1 grandes ouvertes). En chasse, la page la
 * recolore par ses matières (la chitine en carmin, les yeux en rouge).
 */
export function formesDeLInsecte(marche: number, morsure: number): Forme[] {
  const f: Forme[] = []
  // LES PATTES : trois par flanc — l'avant vers l'avant, l'arrière vers l'arrière —, deux segments, qui vont et viennent
  // en opposition (le flanc droit en retard d'un demi-pas)
  for (const sg of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const pas = Math.sin(marche + k * 2.1 + (sg > 0 ? Math.PI : 0))
      const hx = [1.3, 0.1, -1.1][k]
      const gx = hx + [1, 0, -1.3][k] + pas * 0.4
      const px = hx + [2.6, 0.3, -3.2][k] + pas * 1.1
      f.push({ pts: barre(hx, sg * 1.6, gx, sg * 4.1, 0.85), mat: 'mauve', relief: 'plat' })
      f.push({ pts: barre(gx, sg * 4.1, px, sg * 6, 0.65), mat: 'mauve', relief: 'plat' })
    }
  // LES AILES : deux lames de membrane qui dépassent des élytres, de part et d'autre, et vibrent
  const ouvre = 0.62 + 0.2 * Math.sin(marche * 3.3)
  for (const sg of [-1, 1]) {
    const a = Math.PI - sg * ouvre
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const cx = -1.5 + ux * 2.6
    const cy = sg * 1.6 + uy * 2.6
    const pts: [number, number][] = ovale(0, 0, 2.8, 0.95, 12).map(([x, y]) => [cx + x * ux - y * uy, cy + x * uy + y * ux])
    f.push({ pts, mat: 'membrane', relief: 'plat', penche: sg })
  }
  // L'ABDOMEN SOUS SES ÉLYTRES : deux coques de chitine bombées, chacune penchée vers son flanc, une fente sombre entre
  // elles ; le bout de l'abdomen dépasse, annelé, et son dard d'os
  f.push({ pts: ovale(-6.6, 0, 2.6, 1.9, 12), mat: 'lie', relief: 'cyl' })
  f.push({ pts: [[-8.8, -0.6], [-10.4, 0], [-8.8, 0.6]], mat: 'os', relief: 'plat' })
  for (const sg of [-1, 1]) {
    const elytre: [number, number][] = []
    for (let i = 0; i <= 10; i++) {
      const u = i / 10
      const x = 1 - u * 8.4
      elytre.push([x, sg * (0.15 + 3.1 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)) ** 0.7)])
    }
    // (… refermée LE LONG DE LA FENTE, pas en diagonale : sinon une demi-lune creuse — mesuré à la planche)
    elytre.push([-7.4, sg * 0.15], [1, sg * 0.15])
    f.push({ pts: elytre, mat: 'mauve', relief: 'plat', penche: sg })
  }
  f.push({ pts: barre(0.8, 0, -7.2, 0, 0.45), mat: 'lie', relief: 'plat' })
  // LE THORAX, LA TÊTE, LES YEUX
  f.push({ pts: ovale(1.6, 0, 1.9, 2.3, 14), mat: 'mauve', relief: 'cyl' })
  f.push({ pts: ovale(4, 0, 1.6, 1.5, 14), mat: 'lie', relief: 'dome', dome: { x: 4, y: 0, rx: 1.6, ry: 1.5 } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(4.5, sg * 0.95, 0.6, 0.6, 10), mat: 'bile', relief: 'dome', dome: { x: 4.5, y: sg * 0.95, rx: 0.6, ry: 0.6 } })
  // LES MANDIBULES : deux crochets d'os, qui s'ouvrent quand il chasse
  for (const sg of [-1, 1]) {
    const ecart = 0.3 + 1.1 * morsure
    f.push({ pts: barre(5.2, sg * 0.6, 6.5, sg * (0.4 + ecart), 0.6), mat: 'os', relief: 'plat' })
    f.push({ pts: barre(6.5, sg * (0.4 + ecart), 7.5, sg * (0.1 + ecart * 0.55), 0.45), mat: 'os', relief: 'plat' })
  }
  return f
}
/**
 * LE CORNU, L'INSECTE DE MILIEU DE GAMME (Keko, 21/11 : « un peu plus résistant et plus gros que les petits » — « un
 * scarabée cornu blindé », choisi parmi trois) : le cousin trapu du petit, dans les mêmes unités (la page le peint une
 * fois et demie plus grand) — des pattes épaisses, PAS D'AILES (il ne vole pas, il charge), des élytres d'obsidienne
 * RENFORCÉES d'une arête et de deux clous d'os, un large BOUCLIER de chitine sur le thorax et ses deux petites cornes,
 * une tête en dôme, deux yeux de bile, et UNE GRANDE CORNE d'os fourchue devant, sous laquelle les mandibules s'ouvrent
 * en chasse (`morsure`, de 0 à 1).
 */
export function formesDuCornu(marche: number, morsure: number): Forme[] {
  const f: Forme[] = []
  // LES PATTES : comme celles du petit, plus épaisses
  for (const sg of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const pas = Math.sin(marche + k * 2.1 + (sg > 0 ? Math.PI : 0))
      const hx = [1.3, 0.1, -1.1][k]
      const gx = hx + [1, 0, -1.3][k] + pas * 0.35
      const px = hx + [2.6, 0.3, -3.2][k] + pas * 0.9
      f.push({ pts: barre(hx, sg * 1.8, gx, sg * 4.3, 1.15), mat: 'obsidienne', relief: 'plat' })
      f.push({ pts: barre(gx, sg * 4.3, px, sg * 6.2, 0.85), mat: 'mauve', relief: 'plat' })
    }
  // L'ABDOMEN SOUS SES ÉLYTRES BLINDÉES : le bout annelé, le dard ; deux élytres d'obsidienne, chacune son arête et ses
  // deux clous d'os ; la fente
  f.push({ pts: ovale(-6.6, 0, 2.6, 2, 12), mat: 'lie', relief: 'cyl' })
  f.push({ pts: [[-8.8, -0.7], [-10.4, 0], [-8.8, 0.7]], mat: 'os', relief: 'plat' })
  for (const sg of [-1, 1]) {
    const elytre: [number, number][] = []
    for (let i = 0; i <= 10; i++) {
      const u = i / 10
      elytre.push([1 - u * 8.4, sg * (0.15 + 3.3 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)) ** 0.7)])
    }
    elytre.push([-7.4, sg * 0.15], [1, sg * 0.15])
    f.push({ pts: elytre, mat: 'obsidienne', relief: 'plat', penche: sg })
    f.push({ pts: barre(-0.4, sg * 1.9, -5.6, sg * 1.7, 0.55), mat: 'os', relief: 'plat' })
    for (const x of [-1.8, -4.4]) f.push({ pts: ovale(x, sg * 2.6, 0.42, 0.42, 8), mat: 'os', relief: 'dome', dome: { x, y: sg * 2.6, rx: 0.42, ry: 0.42 } })
  }
  f.push({ pts: barre(0.8, 0, -7.2, 0, 0.5), mat: 'lie', relief: 'plat' })
  // LE BOUCLIER DU THORAX, plus large que les élytres, et ses deux petites cornes
  for (const sg of [-1, 1]) f.push({ pts: [[2.4, sg * 3.2], [4.1, sg * 4.4], [3.2, sg * 2.6]], mat: 'os', relief: 'plat' })
  f.push({ pts: [[3.4, -2.1], [2.8, -3.6], [0.8, -3.9], [-0.5, -3.1], [-0.7, 0], [-0.5, 3.1], [0.8, 3.9], [2.8, 3.6], [3.4, 2.1]], mat: 'obsidienne', relief: 'cyl' })
  f.push({ pts: barre(-0.2, 0, 3, 0, 0.4), mat: 'mauve', relief: 'plat' })
  // LA TÊTE, LES YEUX, LES MANDIBULES, LA CORNE
  f.push({ pts: ovale(4.3, 0, 1.5, 1.45, 14), mat: 'lie', relief: 'dome', dome: { x: 4.3, y: 0, rx: 1.5, ry: 1.45 } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(4.6, sg * 1, 0.55, 0.55, 10), mat: 'bile', relief: 'dome', dome: { x: 4.6, y: sg * 1, rx: 0.55, ry: 0.55 } })
  for (const sg of [-1, 1]) {
    const ecart = 0.3 + 0.9 * morsure
    f.push({ pts: barre(5.3, sg * 0.7, 6.4, sg * (0.5 + ecart), 0.55), mat: 'os', relief: 'plat' })
  }
  f.push({ pts: [[4.6, -0.75], [7.4, -0.45], [8.6, -1.1], [8.2, -0.2], [8.6, 0.6], [7.4, 0.35], [4.6, 0.75]], mat: 'os', relief: 'cyl' })
  return f
}
/**
 * LE CUIRASSIER, L'INSECTE BLINDÉ (Keko, 21/11 : « un troisième type d'ennemi blindé, plus gros et plus résistant encore
 * que le scarabée » — « un cuirassier à plaques », choisi parmi trois) : UNE BÊTE TRAPUE TOUTE EN PLAQUES qui se
 * chevauchent, comme un cloporte — sept plaques d'obsidienne en travers, chacune bordée d'une lèvre d'os, celles de
 * devant par-dessus celles de derrière ; un éventail au bout ; de courtes pattes massives qui dépassent à peine ; une
 * tête en dôme, deux petits yeux de bile ; DEUX GROSSES PINCES devant, qui s'ouvrent en chasse (`morsure`, de 0 à 1).
 * Dans les mêmes unités que le petit : la page le peint 2,2 fois plus grand.
 */
export function formesDuCuirassier(marche: number, morsure: number): Forme[] {
  const f: Forme[] = []
  const demi = (x: number): number => 4.3 * Math.sqrt(Math.max(0, 1 - ((x + 1) / 8.2) ** 2))
  // LES PATTES : cinq paires courtes, qui dépassent à peine des plaques
  for (const sg of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const x = 3 - k * 2
      const pas = Math.sin(marche + k * 1.3 + (sg > 0 ? Math.PI : 0)) * 0.7
      f.push({ pts: barre(x, sg * (demi(x) - 0.6), x + pas - 0.3, sg * (demi(x) + 1.3), 1.1), mat: 'mauve', relief: 'plat' })
    }
  // L'ÉVENTAIL du bout
  f.push({ pts: [[-7.6, -2.2], [-9.4, -1.4], [-9.8, 0], [-9.4, 1.4], [-7.6, 2.2]], mat: 'obsidienne', relief: 'plat' })
  // LES PLAQUES, de l'arrière vers l'avant : chacune une bande courbe d'obsidienne, sa lèvre d'os devant
  for (let k = 0; k < 7; k++) {
    const xc = -7 + k * 1.75
    const w = demi(xc)
    const n = 8
    const avant: [number, number][] = []
    const arriere: [number, number][] = []
    for (let i = 0; i <= n; i++) {
      const y = -w + (2 * w * i) / n
      const bombe = 0.6 * (1 - (y / Math.max(0.1, w)) ** 2)
      avant.push([xc + 1.05 + bombe, y])
      arriere.push([xc - 1.05 + bombe, y])
    }
    f.push({ pts: [...avant, ...arriere.reverse()], mat: 'obsidienne', relief: 'cyl' })
    const levre: [number, number][] = avant.map(([x, y]) => [x - 0.45, y])
    f.push({ pts: [...avant, ...levre.reverse()], mat: 'os', relief: 'plat' })
  }
  // LES PINCES : un bras d'obsidienne, deux mors d'os
  for (const sg of [-1, 1]) {
    const ouvre = 0.35 + 1.1 * morsure
    f.push({ pts: barre(4.6, sg * 1.8, 7, sg * 2.9, 1.5), mat: 'obsidienne', relief: 'plat' })
    f.push({ pts: [[7, sg * 2.2], [9.6, sg * (2.4 - ouvre * 0.4)], [10.2, sg * (1.6 - ouvre * 0.6)], [7.4, sg * 3]], mat: 'os', relief: 'plat' })
    f.push({ pts: [[7.1, sg * 3.6], [9.4, sg * (3.6 + ouvre * 0.3)], [9.9, sg * (3.1 + ouvre * 0.3)], [7.2, sg * 2.6]], mat: 'os', relief: 'plat' })
  }
  // LA TÊTE, LES YEUX
  f.push({ pts: ovale(5.6, 0, 1.6, 2.4, 14), mat: 'obsidienne', relief: 'dome', dome: { x: 5.6, y: 0, rx: 1.6, ry: 2.4 } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(6.4, sg * 1.2, 0.5, 0.5, 8), mat: 'bile', relief: 'dome', dome: { x: 6.4, y: sg * 1.2, rx: 0.5, ry: 0.5 } })
  return f
}
/**
 * LE MOUCHERON, LE MENU FRETIN (Keko, 21/11 : « encore plus petits que les plus petits, vraiment des trash, un peu plus
 * rapides » — « un moucheron », choisi parmi trois) : il vole, d'où sa vitesse — un petit corps rond rayé, une tête
 * presque toute en YEUX de bile, une trompe d'os, et DEUX GRANDES AILES de membrane qui battent vite (`marche`) ; pas de
 * pattes. Dans les unités du petit : la page le peint à 0,6.
 */
export function formesDuMoucheron(marche: number): Forme[] {
  const f: Forme[] = []
  // (DESSINÉ PLUS GRAND QUE LE PETIT DANS SES UNITÉS — mesuré à la planche : à 0,6, aux proportions du petit, il ne
  // faisait que six pixels, une tache ; sa taille dans la règle ne change pas)
  // LES AILES : elles battent d'avant en arrière, très vite
  const bat = 0.5 + 0.55 * Math.abs(Math.sin(marche * 2))
  for (const sg of [-1, 1]) {
    const a = Math.PI - sg * bat
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const cx = 0.4 + ux * 4.4
    const cy = sg * 1.8 + uy * 4.4
    f.push({ pts: ovale(0, 0, 4.8, 2.4, 12).map(([x, y]): [number, number] => [cx + x * ux - y * uy, cy + x * uy + y * ux]), mat: 'membrane', relief: 'plat', penche: sg })
  }
  // LE CORPS : rond, rayé, la pointe en arrière
  f.push({ pts: ovale(-2, 0, 4.8, 3.4, 14), mat: 'mauve', relief: 'cyl' })
  for (const x of [-0.6, -2.6, -4.5]) {
    const l = 3.4 * Math.sqrt(Math.max(0, 1 - ((x + 2) / 4.8) ** 2))
    f.push({ pts: barre(x, -l, x, l, 0.9), mat: 'lie', relief: 'plat' })
  }
  // LA TÊTE, SES GRANDS YEUX, SA TROMPE
  f.push({ pts: ovale(3.6, 0, 2.4, 2.5, 12), mat: 'lie', relief: 'dome', dome: { x: 3.6, y: 0, rx: 2.4, ry: 2.5 } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(4.2, sg * 1.45, 1.35, 1.25, 10), mat: 'bile', relief: 'dome', dome: { x: 4.2, y: sg * 1.45, rx: 1.35, ry: 1.25 } })
  f.push({ pts: barre(5.6, 0, 8.4, 0, 0.8), mat: 'os', relief: 'plat' })
  return f
}
/**
 * LA LARVE EXPLOSIVE (Keko, 28/11 : « un genre de larve volante qui s'approche du joueur et explose dans un genre
 * d'explosion biologique » — voir `invasion.larve`) : elle vole — deux petites ailes de membrane qui battent (`marche`) —,
 * une tête et deux anneaux de chitine violette, et derrière, plus grosse que tout le reste, SA POCHE DE BILE, tendue et
 * veinée : c'est elle qui crève. Dans les unités du petit ; la page la peint à sa taille.
 */
export function formesDeLaLarve(marche: number): Forme[] {
  const f: Forme[] = []
  const bat = 0.55 + 0.5 * Math.abs(Math.sin(marche * 2))
  for (const sg of [-1, 1]) {
    const a = Math.PI - sg * bat
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const cx = 2 + ux * 3.4
    const cy = sg * 1.6 + uy * 3.4
    f.push({ pts: ovale(0, 0, 3.8, 1.8, 12).map(([x, y]): [number, number] => [cx + x * ux - y * uy, cy + x * uy + y * ux]), mat: 'membrane', relief: 'plat', penche: sg })
  }
  // SA POCHE DE BILE, et ses veines
  f.push({ pts: ovale(-3.4, 0, 4.8, 4.4, 16), mat: 'bile', relief: 'dome', dome: { x: -3.4, y: 0, rx: 4.8, ry: 4.4 } })
  for (const x of [-1.6, -4.2, -6.4]) {
    const l = 4.4 * Math.sqrt(Math.max(0, 1 - ((x + 3.4) / 4.8) ** 2))
    f.push({ pts: barre(x, -l, x, l, 0.55), mat: 'lie', relief: 'plat' })
  }
  // SES ANNEAUX, SA TÊTE, ses yeux, ses crochets
  f.push({ pts: ovale(1.7, 0, 2.5, 3, 12), mat: 'mauve', relief: 'cyl' })
  f.push({ pts: ovale(3.7, 0, 2, 2.4, 12), mat: 'lie', relief: 'cyl' })
  f.push({ pts: ovale(5.5, 0, 1.7, 1.9, 10), mat: 'mauve', relief: 'dome', dome: { x: 5.5, y: 0, rx: 1.7, ry: 1.9 } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(6, sg * 1, 0.75, 0.75, 8), mat: 'laser', relief: 'dome', dome: { x: 6, y: sg * 1, rx: 0.75, ry: 0.75 } })
  for (const sg of [-1, 1]) f.push({ pts: barre(6.8, sg * 0.9, 8.4, sg * 0.3, 0.7), mat: 'os', relief: 'plat' })
  return f
}
/**
 * LE CRACHEUR (Keko, 28/11 : « un ennemi qui tire un projectile » — voir `invasion.cracheur`) : un insecte trapu, une
 * carapace bombée de chitine violette en deux élytres, et devant, SA GLANDE — une poche de chair qui gonfle quand il vise
 * (`gonfle`, 0 à 1) — percée d'une gueule rouge ; deux palpes d'os, quatre courtes pattes. Dans les unités du petit.
 */
// (… ET LE CRACHEUR LOURD — Keko, 28/11, voir `invasion.cracheurLourd` : `lourd`, une carapace de chitine sombre à cornes
// d'os, et TROIS GUEULES en éventail sur sa glande : on lit ses trois crachats avant qu'ils partent)
export function formesDuCracheur(marche: number, gonfle: number, lourd = false): Forme[] {
  const f: Forme[] = []
  for (const s of [-1, 1])
    for (let k = 0; k < 2; k++) {
      const pas = Math.sin(marche + k * 2.4 + (s > 0 ? Math.PI : 0)) * 0.9
      f.push({ pts: barre(-1.5 + k * 2.6, s * 3, -2.4 + k * 2.8 + pas, s * 5.6, 0.9), mat: 'lie', relief: 'plat' })
    }
  f.push({ pts: ovale(-1.4, 0, 4.6, 4, 16), mat: lourd ? 'chitine' : 'mauve', relief: 'dome', dome: { x: -1.4, y: 0, rx: 4.6, ry: 4 } })
  f.push({ pts: barre(-5.8, 0, 2.8, 0, 0.6), mat: 'lie', relief: 'plat' })
  if (lourd) {
    // (ses plaques en travers et ses cornes d'os, en arrière)
    for (const x of [-3.6, -1.2]) f.push({ pts: barre(x, -3.4, x + 0.6, 3.4, 0.7), mat: 'lie', relief: 'plat' })
    for (const s of [-1, 1]) f.push({ pts: barre(-4.4, s * 2.6, -7.4, s * 4.4, 0.9), mat: 'os', relief: 'plat' })
  }
  const g = 2.2 + 0.9 * gonfle
  f.push({ pts: ovale(3.6, 0, g, g * 0.95, 14), mat: 'chair', relief: 'dome', dome: { x: 3.6, y: 0, rx: g, ry: g * 0.95 } })
  for (const an of lourd ? [-0.75, 0, 0.75] : [0]) {
    const rg = 0.9 + 0.5 * gonfle - (lourd ? 0.25 : 0)
    f.push({ pts: ovale(3.6 + Math.cos(an) * g * 0.6, Math.sin(an) * g * 0.6, rg, rg, 10), mat: 'laser', relief: 'emis' })
  }
  for (const s of [-1, 1]) f.push({ pts: barre(2.6, s * (g * 0.8), 4.4 + g, s * (g * 0.9 + 0.6), 0.6), mat: 'os', relief: 'plat' })
  return f
}
/** Un trait épais en polygone, de (x0, y0) à (x1, y1). */
export function barre(x0: number, y0: number, x1: number, y1: number, e: number): [number, number][] {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1
  const nx = (-(y1 - y0) / l) * (e / 2)
  const ny = ((x1 - x0) / l) * (e / 2)
  return [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]
}

export type Options = {
  /** 0 à 1 : le tout blanc (le flash d'une pièce équipée). */
  blanc?: number
  /** La couleur du reflet sur les bords à l'ombre. */
  reflet?: number
  /** Le cap : −π/2, le nez en haut (le hangar). */
  cap?: number
  /**
   * Les formes qui donnent LA BOÎTE d'une mise en case, à la place des formes peintes : une pièce qui s'anime (la flamme
   * qui gonfle, l'antenne qui tourne) change de boîte à chaque image, et recentrée sur elle, c'est la pièce FIXE qui
   * tremblait (Keko : « on dirait que le propulseur bouge de haut en bas alors qu'il devrait être fixe »).
   */
  cadre?: Forme[]
  /**
   * LA LUMIÈRE DU MONDE, donnée dans le repère de L'ÉCRAN (x à droite, y en bas, z vers nous) : en vol, le vaisseau
   * tourne et la lumière reste où elle est — celle des roches et de la station. Sans elle, la lumière du hangar, fixée
   * au vaisseau (de l'avant et de la gauche).
   */
  lumiere?: { x: number; y: number; z: number }
  /** Des matières à la place d'autres (le rival : la coque en carmin, la verrière en ambre). Un seul pas, pas de chaîne. */
  matieres?: Partial<Record<Matiere, Matiere>>
  /** Des RAMPES à la place de celles d'une matière (la livrée du joueur : sa coque, ses ailes). Elles passent avant `matieres`. */
  rampes?: Partial<Record<Matiere, number[]>>
  /**
   * L'ÉCRAN APLATI EN HAUTEUR (le portrait d'un vaisseau, Keko, 17/11 : « une vue du vaisseau de près dans un autre
   * angle ») : 1, vu d'en haut ; moins, vu de trois quarts — la hauteur de l'image est écrasée d'autant, après la rotation.
   */
  aplatir?: number
  /**
   * DÉPHASÉ (les Yhg'tharr, Keko, 20/11 : « son vaisseau bénéficie d'un effet visuel ») : il sort à demi du plan — ses tons
   * ramenés à une rampe violette par leur clarté, peints à `alpha` (le fond passe au travers), des lignes qui glissent d'un
   * pixel par à-coups, des bandes tramées qui défilent. `t` : les secondes depuis l'entrée en déphasage.
   */
  // (`rampe` : une autre rampe que le violet — le fantôme du pilote abattu, pâle, voir `FANTOME` dans `page.ts`)
  dephase?: { t: number; alpha: number; rampe?: number[] }
}
/** La rampe violette du vaisseau déphasé, de l'ombre à la lumière. */
const VIOLET_DEPHASE = ['#1c0840', '#3a1272', '#6326ad', '#9a52e8', '#cf98ff', '#f4e2ff'].map(hex)

/**
 * Peint des formes centrées sur (cx, cy) de l'écran, à `s` pixels l'unité. Le peintre est à l'origine de l'écran.
 * Rend la boîte de l'écran couverte, pour qui veut y poser une lueur.
 */
export function peindreFormes(p: Peintre, formes: Forme[], cx: number, cy: number, s: number, o: Options = {}): void {
  const cap = o.cap ?? -Math.PI / 2
  const ca = Math.cos(cap)
  const sa = Math.sin(cap)
  // la lumière dans le repère du vaisseau : celle du hangar, ou celle du monde ramenée de −cap
  let L = LUM
  let D = DEMI
  if (o.lumiere) {
    const v = [o.lumiere.x * ca + o.lumiere.y * sa, -o.lumiere.x * sa + o.lumiere.y * ca, o.lumiere.z]
    const n = Math.hypot(v[0], v[1], v[2]) || 1
    L = v.map((c) => c / n)
    const d = [L[0], L[1], L[2] + 1]
    const nd = Math.hypot(d[0], d[1], d[2])
    D = d.map((c) => c / nd)
  }
  const rampeDe = (f: Forme): number[] => o.rampes?.[f.mat] ?? RAMPES[o.matieres?.[f.mat] ?? f.mat]
  // local → écran : on tourne de cap, puis on agrandit
  const aplati = o.aplatir ?? 1
  const versEcran = (x: number, y: number): [number, number] => [cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s * aplati]
  // écran → local
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const f of formes) for (const [x, y] of f.pts) {
    const [ex, ey] = versEcran(x, y)
    x0 = Math.min(x0, ex)
    y0 = Math.min(y0, ey)
    x1 = Math.max(x1, ex)
    y1 = Math.max(y1, ey)
  }
  x0 = Math.floor(x0) - 2
  y0 = Math.floor(y0) - 2
  x1 = Math.ceil(x1) + 2
  y1 = Math.ceil(y1) + 2
  const W = x1 - x0
  const H = y1 - y0
  if (W <= 0 || H <= 0 || W * H > 40000) return
  const ids = new Int16Array(W * H).fill(-1)
  const lum = new Float32Array(W * H)
  const spec = new Float32Array(W * H)
  const loc = new Float32Array(W * H * 2)
  // 1. quelle forme couvre chaque pixel (la dernière posée est dessus)
  // (LA BOÎTE DE CHAQUE FORME D'ABORD — le cuirassé, 13/11 : quatre-vingts formes sur dix mille pixels, chacune essayée
  // point par point, coûtaient 105 ms par image, « ça rame à mort » ; un pixel n'est dans la boîte que de deux ou trois)
  const nf = formes.length
  const boites = new Float32Array(nf * 4)
  for (let k = 0; k < nf; k++) {
    let a = Infinity
    let b = Infinity
    let c = -Infinity
    let d = -Infinity
    for (const pt of formes[k].pts) {
      if (pt[0] < a) a = pt[0]
      if (pt[0] > c) c = pt[0]
      if (pt[1] < b) b = pt[1]
      if (pt[1] > d) d = pt[1]
    }
    boites[k * 4] = a
    boites[k * 4 + 1] = b
    boites[k * 4 + 2] = c
    boites[k * 4 + 3] = d
  }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const dx = (x0 + px + 0.5 - cx) / s
    const dy = (y0 + py + 0.5 - cy) / (s * aplati)
    const lx = dx * ca + dy * sa
    const ly = -dx * sa + dy * ca
    const i = py * W + px
    loc[i * 2] = lx
    loc[i * 2 + 1] = ly
    for (let k = nf - 1; k >= 0; k--) {
      if (lx < boites[k * 4] || lx > boites[k * 4 + 2] || ly < boites[k * 4 + 1] || ly > boites[k * 4 + 3]) continue
      if (dedans(formes[k].pts, lx, ly)) {
        ids[i] = k
        break
      }
    }
  }
  // la direction de la lumière à l'écran (pour les biseaux et le reflet)
  const lex = L[0] * ca - L[1] * sa
  const ley = L[0] * sa + L[1] * ca
  const ln = Math.hypot(lex, ley) || 1
  // (le pas d'un pixel VERS la lumière : en haut à gauche pour le nez en haut)
  const versLum: [number, number] = [Math.abs(lex) / ln > 0.38 ? Math.sign(lex) : 0, Math.abs(ley) / ln > 0.38 ? Math.sign(ley) : 0]
  // 2. l'éclairage de chaque pixel
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px
    const k = ids[i]
    if (k < 0) continue
    const f = formes[k]
    const lx = loc[i * 2]
    const ly = loc[i * 2 + 1]
    let n: [number, number, number] = [0, 0, 1]
    if (f.relief === 'cyl') {
      const hw = demiLargeur(f.pts, lx) || 1
      const v = Math.max(-1, Math.min(1, ly / hw)) * 0.96
      n = [0.12, v, Math.sqrt(1 - v * v)]
    } else if (f.relief === 'dome' && f.dome) {
      const dx = (lx - f.dome.x) / f.dome.rx
      const dy = (ly - f.dome.y) / f.dome.ry
      const d2 = Math.min(0.96, dx * dx + dy * dy)
      n = [dx, dy, Math.sqrt(1 - d2)]
    } else if (f.relief === 'plat') {
      // une plaque penchée, un peu plus claire vers l'avant (la lumière vient de devant)
      const c = f.penche ?? 0
      n = [0.08 + lx * 0.012, c * 0.3, 0.95]
    }
    const nl = Math.hypot(n[0], n[1], n[2])
    const d = (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / nl
    // (la lumière ne pousse pas jusqu'au blanc : le blanc est réservé au spéculaire)
    let b = 0.14 + 0.66 * Math.max(0, d)
    if (f.relief === 'coeur' || f.relief === 'lueur') b = 0.8
    else if (f.relief === 'emis' && f.feu) {
      // la flamme : plus chaude près de la tuyère, et au cœur
      const u = Math.max(0, Math.min(1, (lx - f.feu.pointe) / (f.feu.base - f.feu.pointe)))
      const hw = demiLargeur(f.pts, lx) || 1
      const coeur = 1 - Math.min(1, Math.abs(ly) / hw)
      b = 0.15 + 0.6 * u + 0.35 * coeur
    } else {
      // le biseau : regarder vers la lumière et à l'opposé
      const ax = px + versLum[0]
      const ay = py + versLum[1]
      const bx = px - versLum[0]
      const by = py - versLum[1]
      const kA = ax >= 0 && ay >= 0 && ax < W && ay < H ? ids[ay * W + ax] : -1
      const kB = bx >= 0 && by >= 0 && bx < W && by < H ? ids[by * W + bx] : -1
      // vers la lumière : le bord s'éclaire ; si c'est une pièce posée dessus, c'est son ombre de contact
      if (kA !== k) b += kA > k ? -0.24 : 0.2
      // à l'opposé : le bord s'assombrit
      if (kB !== k && kB < k) b -= 0.12
      if (f.relief === 'cyl' || f.relief === 'dome') {
        const h = (n[0] * D[0] + n[1] * D[1] + n[2] * D[2]) / nl
        spec[i] = Math.pow(Math.max(0, h), f.mat === 'verre' ? 18 : 30)
      }
    }
    lum[i] = b
  }
  const blanc = o.blanc ?? 0
  const reflet = o.reflet ?? hex('#4a86b4')
  // (DÉPHASÉ — voir `Options.dephase` : chaque pixel posé passe par là)
  const ph = o.dephase
  const poser = (x: number, y: number, c: number): void => {
    if (ph === undefined) {
      p.rect(x, y, 1, 1, c)
      return
    }
    const bande = Math.floor((y - y0) / 2)
    const cran = Math.floor(ph.t * 18)
    if ((bande + cran) % 5 === 0 && BAYER[(y & 1) * 2 + (x & 1)] >= 2) return
    const glisse = Math.sin(bande * 2.7 + cran * 1.9) > 0.8 ? (bande % 2 === 0 ? 1 : -1) : 0
    const u = c >>> 0
    const clarte = (0.3 * (u & 0xff) + 0.59 * ((u >> 8) & 0xff) + 0.11 * ((u >> 16) & 0xff)) / 255
    // (le plus clair s'arrête un ton sous le blanc : le Prisme, presque blanc, devenait un halo sans forme)
    const rp = ph.rampe ?? VIOLET_DEPHASE
    const k = Math.max(0, Math.min(rp.length - 2, Math.round(clarte * (rp.length - 2))))
    p.rect(x + glisse, y, 1, 1, rp[k], ph.alpha)
  }
  // 3. la peinture : les tons tramés, le spéculaire, le reflet sur les bords à l'ombre
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px
    const k = ids[i]
    if (k < 0) continue
    const f = formes[k]
    const R = rampeDe(f)
    if (blanc > 0.5) {
      poser(x0 + px, y0 + py, BLANC)
      continue
    }
    // (le cœur du Néant et les lueurs ne prennent pas la lumière : ils la font)
    if (f.relief === 'coeur' && f.coeur) {
      poser(x0 + px, y0 + py, pixelDuCoeur(f.coeur, loc[i * 2], loc[i * 2 + 1], paletteDuCoeur(R)))
      continue
    }
    if (f.relief === 'lueur') {
      poser(x0 + px, y0 + py, R[Math.max(0, Math.min(R.length - 1, f.ton ?? 5))])
      continue
    }
    // la trame ne sert qu'à la frontière entre deux tons (une bande étroite), et jamais sur une plaque à plat
    const v = lum[i] * (R.length - 1)
    const fr = v - Math.floor(v)
    const tramee = f.relief !== 'plat' && fr > 0.42 && fr < 0.58
    let idx = Math.floor(v) + (tramee ? (BAYER[(py & 1) * 2 + (px & 1)] >= 2 ? 1 : 0) : fr >= 0.5 ? 1 : 0)
    idx = Math.max(0, Math.min(R.length - 1, idx))
    let c = R[idx]
    if (spec[i] > 0.55) c = R[R.length - 1]
    else if (spec[i] > 0.3 && idx < R.length - 1) c = R[Math.min(R.length - 1, idx + 1)]
    // le reflet froid : un bord tourné à l'opposé de la lumière, s'il donne sur le vide
    if (f.relief !== 'emis') {
      const bx = px - versLum[0]
      const by = py - versLum[1]
      const vide = bx < 0 || by < 0 || bx >= W || by >= H || ids[by * W + bx] < 0
      if (vide && lum[i] < 0.62) c = reflet
    }
    poser(x0 + px, y0 + py, c)
  }
  // 4. le contour sélectif, autour de ce qui n'est pas émissif
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px
    if (ids[i] >= 0) continue
    let meilleur = -1
    let bMax = -1
    for (let v4 = 0; v4 < 4; v4++) {
      const qx = px + VOISINS[v4 * 2]
      const qy = py + VOISINS[v4 * 2 + 1]
      if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue
      const kq = ids[qy * W + qx]
      if (kq < 0 || formes[kq].relief === 'emis' || formes[kq].relief === 'lueur') continue
      if (lum[qy * W + qx] > bMax) {
        bMax = lum[qy * W + qx]
        meilleur = kq
      }
    }
    if (meilleur < 0) continue
    const c = blanc > 0.5 ? BLANC : bMax > 0.7 ? rampeDe(formes[meilleur])[1] : CONTOUR
    // (déphasé, le contour luit : c'est lui qui dessine encore la silhouette)
    if (ph !== undefined) p.rect(x0 + px, y0 + py, 1, 1, VIOLET_DEPHASE[4], ph.alpha * 0.9)
    else p.rect(x0 + px, y0 + py, 1, 1, c)
  }
}

/** Ce que porte le vaisseau : les crans et les pièces montées. */
export type Allure = {
  /**
   * LE NOYAU SELON L'ARME (Keko, 19/11 : « un rendu différent en fonction des armes pour le prisme, le void et le
   * tesseract : la forme du cristal au milieu du prisme, du noyau central du void, du noyau de lumière du tesseract ») :
   * l'identifiant de l'arme montée — le cristal du Prisme, le cœur du Néant, le cœur du Tesseract en prennent la forme.
   */
  noyau?: string
  /** LE VER : où sont ses anneaux, en unités du vaisseau — le chemin que sa tête a pris (voir `formesDuVer`). */
  chemin?: [number, number][]
  propulseur: number
  coque: number
  foreuse: number
  radar: boolean
  aimant: boolean
  armes: string[]
  bouclier: number
  /** Les outils PLACE PAR PLACE (null : une place libre) — pour une coque qui a des places d'outils à des endroits à elle. */
  outils?: ({ famille: string; cran: number } | null)[]
  /** La place de la foreuse qui creuse (celle qui suit sa cible). */
  foreusePlace?: number
  /** L'angle de visée de la foreuse de chaque place d'outil (absent : vers l'avant) — chacune suit SA roche. */
  vises?: number[]
  /** L'HABIT d'une apparence (voir `peaux.ts`) : ses détails sur les ailes et sur la coque ; présent, la marque du joueur part. */
  habit?: Habit
  /**
   * LE KRAKEN ET SES ARMES (Keko, 19/11 : « chaque arme se voit sur son vaisseau ») : `crochets`, la Tentacule montée — un
   * crochet d'os au bout de chacune de ses tentacules ; `rejeton`, les Rejetons montés — la taille (0 à 1) du rejeton
   * accroché à son dos, qui part quand un rejeton naît et repousse ; `sorties`, les tentacules projetées en ce moment
   * (leurs rangs dans `RACINES_DU_KRAKEN`) : le corps ne les dessine pas, la page les dessine tendues vers leur cible.
   */
  kraken?: { crochets?: boolean; rejeton?: number; sorties?: number[]; /** L'Envergure : de 0 à 1, les tentacules au repos s'allongent en ondulant (voir `Arme.deploiement`). */ allonge?: number }
  /**
   * LA VOUIVRE ET SES ARMES (Keko, 19/11 : « il faut que chaque arme se voie sur le vaisseau ») : `tete`, le Crachat acide
   * monté — une tête au bout d'un cou, d'où l'acide est craché ; `mine`, les Mines toxiques montées — la taille (0 à 1) de
   * la mine posée sur son dos, qui part quand une mine est lancée et repousse ; `reserve`, la Traînée corrosive montée —
   * une poche d'acide à l'arrière, entre ses deux pustules propulsives.
   */
  vouivre?: { tete?: boolean; mine?: number; reserve?: boolean }
  /**
   * LA SCIE MONTÉE DE L'INGÉNIEUR (Keko, 08/12 : « le décalage entre la scie qu'on voit à l'avant du vaisseau et le
   * projectile ») : la taille de la lame engagée dans le lance-scie — 1 sa taille de base, plus avec les cartes de zone,
   * 0 partie (elle vient d'être lancée) ; absent, 1.
   */
  scie?: number
  /**
   * LE VER ET SES ARMES (Keko, 19/11) : `oeufs`, les Œufs montés — des œufs de toutes tailles tout le long de son corps ;
   * `parasite`, les Parasites montés — la taille (0 à 1) du parasite accroché à sa nuque, d'où ils sautent ; `epine`,
   * l'Épine d'os montée — la longueur (0 à 1) de la lance d'os dans sa gueule. Les deux derniers partent au tir et
   * repoussent.
   */
  ver?: { oeufs?: boolean; parasite?: number; epine?: number }
  /**
   * LA SENTINELLE ET SES ARMES (Keko, 19/11 : « changer l'armement de manière visible sur la sentinelle ») : `tempete`, la
   * Tempête montée — une cage sphérique par-dessus son dôme, l'électricité qui crépite dedans ; `chaine`, la Chaîne
   * d'éclairs montée — une bobine : trois antennes à boule autour du dôme, ses spires de cuivre, des arcs qui sautent de
   * l'une à l'autre. (Les drones, eux, tournent autour d'elle : la page les dessine.)
   */
  sentinelle?: { tempete?: boolean; chaine?: boolean }
  /**
   * LE FRIMAS ET SES ARMES (Keko, 19/11 : « qu'on voie le type d'arme sélectionné, comme pour les autres vaisseaux ; je te
   * laisse être créatif ») : `nova`, une couronne de givre hérissée autour de son cœur, qui bat ; `eclats`, des éclats de
   * glace plantés en épis sur son dos ; `blizzard`, un tourbillon de neige qui tourne sur sa poupe.
   */
  frimas?: { nova?: boolean; eclats?: boolean; blizzard?: boolean }
  /**
   * LE PULSAR ET SES ARMES (Keko, 19/11) : `orbe`, un orbe de plasma qui palpite entre ses deux cornes ; `missiles`, deux
   * nacelles de trois missiles sur ses flancs ; `decharge`, un cadre d'arcane qui tourne autour de son cœur, des étincelles
   * à ses coins.
   */
  pulsar?: { orbe?: boolean; missiles?: boolean; decharge?: boolean }
}
/**
 * LES DÉTAILS D'UNE APPARENCE (Keko, 17/11 : « on va enlever le petit marquage coloré des vaisseaux… on va le remplacer
 * par un vrai changement de carrosserie ») : des formes posées sur les ailes (sous les armes) et sur la coque (par-dessus).
 */
/** LES MOTIFS DU VER, que ses apparences posent sur chacun de ses anneaux : ils ondulent avec lui (voir `formesDuVer`). */
/**
 * (… ET TROIS DE PLUS POUR SES APPARENCES À DÉBLOQUER — Keko, 12/12 : « un peu plus que changer la couleur » ; ses anneaux
 * ondulent, une forme fixe ne les suit pas : c'est le motif, posé anneau par anneau, qui les porte) : `dune` (des taches, et
 * un second croc de sable devant chaque pic : il se hérisse), `givre` (des lueurs, et un cristal de glace au bout de chaque
 * pic : la silhouette s'allonge), `toxine` (des pustules de venin sur chaque flanc, un cœur qui luit et bat sur le dos).
 */
export type MotifDuVer = 'taches' | 'lueurs' | 'bandes' | 'dune' | 'givre' | 'toxine'
export type Habit = { ailes: Forme[]; coque: Forme[]; /** (le ver : son motif, posé anneau par anneau) */ motif?: MotifDuVer; /** PAR-DESSUS LES ARMES posées sur la coque (Keko, 12/12 : « les skins de l'Ingénieur n'ont aucune texture sur la plaque grise » — le lance-tourelles couvrait leur habit) */ dessus?: Forme[] }

/**
 * LE GABARIT D'UNE COQUE (Keko, 13/11 : « fabrique-moi un vaisseau de 200 T de type cuirassé, avec le nombre de
 * propulseurs adapté, très armé et outillé ») : tout ce que le reste du rendu supposait d'UN SEUL vaisseau — où sont
 * ses tuyères (des décalages, en unités du vaisseau, de la tuyère de série), ses places d'armes (un décalage et un
 * flanc), ses feux de position, sa verrière, son nez et ses flancs (les jets de manœuvre), le rayon de l'anneau de
 * son bouclier, et l'échelle à laquelle le montrer en grand (le hangar, l'accueil). Les coques 1 à 3 ont le gabarit
 * de toujours ; la 4, LE CUIRASSÉ, est deux fois et demie plus long : quatre tuyères, huit places d'armes sur ses
 * deux bords.
 */
export type Gabarit = {
  /** Ses tuyères ; `large` : la tuyère élargie d'autant (l'Ingénieur, une seule sur toute sa poupe). */
  tuyeres: { x: number; y: number; large?: number; /** une PUSTULE qui crache du gaz (la Vouivre) : (x, y) est son orifice, sur la coque */ pustule?: boolean }[]
  armes: { x: number; y: number; s: number }[]
  /** Les feux de position (rouge à bâbord, vert à tribord) ; null : il n'en a pas. */
  feux: { x: number; y: number } | null
  verriere: number
  nez: number
  flanc: number
  anneau: number
  echelle: number
  /** Les places d'OUTILS, là où chacun est dessiné (absent : tous au milieu du toit, comme toujours). */
  outils?: { x: number; y: number }[]
  /** Les armes sont SUR le pont (dessinées par-dessus la coque) au lieu de dessous les ailes. */
  surLePont?: boolean
  /** UNE SOUCOUPE : pas de tuyère à la poupe, mais `n` petites tuyères tout autour, à `rayon`, la première à `depart`. */
  omni?: { n: number; rayon: number; depart: number }
}
const GABARIT_DE_SERIE: Gabarit = { tuyeres: [{ x: 0, y: 0 }], armes: [{ x: 0, y: 0, s: -1 }, { x: 0, y: 0, s: 1 }], feux: { x: -7.6, y: 8.2 }, verriere: 3.4, nez: 6.4, flanc: 5.2, anneau: 11, echelle: 1 }
// LE CUIRASSÉ, REFAIT PLUS GRAND (Keko, 13/11 : « plus gros encore, deux fois plus imposant ; une structure plus sympa,
// avec de vrais emplacements d'armes et d'outils matérialisés à des endroits différents ») : 72 unités de long sur 34
// de large (le vaisseau de série : 18 sur 17). Ses HUIT TOURELLES sont sur deux ponts latéraux, quatre par bord, chacune
// sur son socle ; ses QUATRE OUTILS sur l'échine, de la proue à la poupe ; quatre tuyères à la poupe.
/** Les centres des socles d'armes (x le long du vaisseau, de la proue à la poupe) et leur écart à l'axe. */
const TOURELLES_DU_CUIRASSE = { xs: [16, 5, -6, -17], y: 13.6 }
const OUTILS_DU_CUIRASSE = [{ x: 11, y: 0 }, { x: 2, y: 0 }, { x: -7, y: 0 }, { x: -16, y: 0 }]
const GABARIT_DU_CUIRASSE: Gabarit = {
  tuyeres: [0].map((y) => ({ x: -26.1, y })),
  // (les formes d'une arme sont dessinées autour de (−2, ±6,2) : le décalage l'amène sur son socle)
  armes: TOURELLES_DU_CUIRASSE.xs.flatMap((x) => [-1, 1].map((sg) => ({ x: x + 2, y: sg * (TOURELLES_DU_CUIRASSE.y - 6.2), s: sg }))),
  outils: OUTILS_DU_CUIRASSE,
  surLePont: true,
  feux: { x: -29, y: 16.6 },
  verriere: 24,
  nez: 35,
  flanc: 17,
  anneau: 40,
  echelle: 0.5,
}
// LA SALAMANDRE (Keko, 15/11) : un peu plus trapue que le chasseur, deux tuyères côte à côte, UNE place d'arme — le
// lance-flammes, dans l'axe, sa buse dépassant du nez
const GABARIT_DE_LA_SALAMANDRE: Gabarit = { tuyeres: [{ x: -0.5, y: -2.4 }, { x: -0.5, y: 2.4 }], armes: [{ x: 0, y: 0, s: 1 }], feux: { x: -4.1, y: 7.8 }, verriere: 2.4, nez: 6.5, flanc: 7, anneau: 13, echelle: 1 }
// LA SENTINELLE (Keko, 15/11) : ronde, cerclée d'un anneau ; deux tuyères ; ses armes sont des drones, hors de la coque
// (… PUIS UNE SOUCOUPE — Keko, 15/11 : « sans devant ni derrière, des propulseurs plus petits mais de tous les côtés,
// huit autour » : plus de tuyère à la poupe)
const GABARIT_DE_LA_SENTINELLE: Gabarit = { tuyeres: [], omni: { n: 8, rayon: 9.4, depart: Math.PI / 8 }, armes: [{ x: 0, y: 0, s: 1 }], feux: { x: -6, y: 8.4 }, verriere: 0, nez: 7.4, flanc: 7, anneau: 13, echelle: 1 }
// L'INGÉNIEUR (Keko, 15/11 : « des formes assez carrées, qui dénotent avec les autres ») : un caisson, deux tuyères
// carrées côte à côte à la poupe ; son arme est posée dans le monde
// (… UNE SEULE TUYÈRE, TRÈS LARGE — Keko, 18/11 : « qu'à la place de deux propulseurs, il n'en ait qu'un seul, très
// large, comme si on fusionnait les deux pour former un seul faisceau de propulsion sur toute la largeur de la partie
// basse ; l'idée, c'est d'avoir des propulseurs différents entre le chasseur, la salamandre et l'ingénieur » : une
// tuyère au milieu, 2,4 fois plus large — de bord à bord de la poupe —, et sa flamme en nappe)
const GABARIT_DE_L_INGENIEUR: Gabarit = { tuyeres: [{ x: 0.2, y: 0, large: 2.4 }], armes: [{ x: 0, y: 0, s: 1 }], feux: { x: -4.2, y: 6.2 }, verriere: 4.6, nez: 7.4, flanc: 7.6, anneau: 13, echelle: 1 }
// LE FRIMAS (Keko, 15/11 : « alien, une autre race, un peu exotique ») : un corps en goutte entre deux croissants de
// cristal qui se referment devant lui comme des pinces ; une seule tuyère, à la pointe de la queue, qui souffle froid
const GABARIT_DU_FRIMAS: Gabarit = { tuyeres: [{ x: 2.4, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: { x: 7.1, y: 3.9 }, verriere: 4.2, nez: 7.6, flanc: 6.5, anneau: 12.5, echelle: 1 }
// LE PULSAR (Keko, 16/11 : « alien, exotique, le plasma et l'énergie ») : une raie — deux grandes ailes en nageoires — autour
// d'un CŒUR DE PLASMA, deux cornes de décharge au nez entre lesquelles l'orbe se forme ; une tuyère, à la queue
const GABARIT_DU_PULSAR: Gabarit = { tuyeres: [{ x: 1.6, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: -1.4, nez: 9.4, flanc: 6, anneau: 12.5, echelle: 1 }
// LE KRAKEN (Keko, 16/11) : un manteau de chitine sur de la chair, deux nageoires de chair, des tentacules qui traînent
// derrière ; ses trois tentacules à aiguille partent de trois racines, à l'avant (`ANCRES_DU_KRAKEN`) ; un jet de bile
// à la queue
/** Les racines des tentacules du Kraken, en unités du vaisseau : la règle les reçoit d'ici (`Arme.tentacule.ancres`). */
// (UNE SEULE, À LA PROUE — Keko, 16/11 : « plutôt que trois tentacules qui attaquent à cette vitesse, un seul, beaucoup
// plus rapide »)
export const ANCRES_DU_KRAKEN: [number, number][] = [[7.2, 0]]
// (… EN DEUX CORPS, ÉPINEUX — Keko, 19/11 : la queue au bout de l'abdomen, le nez au bout des mandibules ; plus de feux de
// position — ils étaient sur ses nageoires —, une bête n'en a pas)
/** De combien l'abdomen du Kraken s'est rapproché de sa tête (Keko, 19/11). */
const AVANCE_DE_L_ABDOMEN_DU_KRAKEN = 3.4
/**
 * LES RACINES DES SIX TENTACULES DU KRAKEN, sur son abdomen, en unités du vaisseau — la règle les reçoit d'ici quand la
 * Tentacule est montée (`Arme.tentacule.ancres`, Keko, 19/11 : « qu'il utilise ses tentacules arrière »).
 */
// (… TROIS DE CHAQUE CÔTÉ, VRAIMENT LATÉRALES — Keko, 27/11 : « ses tentacules devraient être vraiment latérales et pas
// vers l'arrière ; un petit bout d'abdomen arrière qui viendrait remplacer les 2 tentacules arrière, et 3 tentacules de
// chaque côté ; là, on dirait qu'il a des jambes » : les trois paires le long des flancs de l'abdomen, au plus large, et la
// paire de la pointe a laissé sa place à la queue — voir `formesDeLaCoque`)
export const RACINES_DU_KRAKEN: [number, number][] = ([[-2.5, -4.3], [-2.5, 4.3], [-4.5, -5.2], [-4.5, 5.2], [-6.7, -4.9], [-6.7, 4.9]] as [number, number][]).map(([x, y]): [number, number] => [x + AVANCE_DE_L_ABDOMEN_DU_KRAKEN, y])
/** L'angle au repos de chaque paire de tentacules, depuis l'avant (en degrés) : en éventail autour du travers. */
const ANGLES_DES_RACINES_DU_KRAKEN = [70, 90, 110]
/**
 * LES SIX TENTACULES DU KRAKEN AU REPOS, en unités du vaisseau, chacune de sa racine à son bout (huit points) : À L'ARRÊT
 * elles s'écartent en étoile, chacune dans le prolongement de sa racine ; QUAND IL POUSSE (`flamme`), elles se rabattent
 * derrière et traînent ; une houle les parcourt. Le corps les dessine ; la page en lit le bout, d'où part une tentacule
 * projetée (voir `Allure.kraken`).
 */
// (… ET L'ENVERGURE — Keko, 27/11 : « on les fait se déployer en ondulant beaucoup plus loin » : `allonge`, de 0 à 1, étire
// chaque maillon jusqu'à 2,4 fois et creuse leur houle, plus ample)
export function cordesDuKraken(flamme: number, t: number, devie = 0, allonge = 0): [number, number][][] {
  const nage = Math.min(1, Math.max(0, flamme))
  return RACINES_DU_KRAKEN.map(([x0, y0], k) => {
    const repos = (Math.sign(y0) * (ANGLES_DES_RACINES_DU_KRAKEN[Math.floor(k / 2)] ?? 90) * Math.PI) / 180
    let ecart = Math.PI + y0 * 0.04 - repos
    while (ecart > Math.PI) ecart -= 2 * Math.PI
    while (ecart < -Math.PI) ecart += 2 * Math.PI
    let an = repos + ecart * nage
    let x = x0
    let y = y0
    const c: [number, number][] = [[x, y]]
    for (let i = 0; i < 7; i++) {
      // (LA HOULE GARDE SON RYTHME — Keko, 27/11 : « les tentacules latérales qui n'attaquent pas ont des allers-retours
      // bizarres » : sa fréquence baissait avec `allonge`, or elle multiplie le temps écoulé — au moindre pas du déploiement,
      // sa phase bondissait de plusieurs tours, et les bras fouettaient dans tous les sens tant qu'il montait ou retombait ;
      // seule son ampleur grandit désormais)
      an += Math.sin(t * 2.4 + k * 1.3 - i * 0.8) * 0.17 * (1.4 - 0.6 * nage) * (1 + 0.7 * allonge) + devie * 0.03
      x += Math.cos(an) * 1.8 * (1 + 1.4 * allonge)
      y += Math.sin(an) * 1.8 * (1 + 1.4 * allonge)
      c.push([x, y])
    }
    return c
  })
}
/**
 * LE CONTOUR D'UN CROCHET D'OS, en (avant, côté) : une griffe en faucille — elle part droit dans le prolongement de la
 * tentacule, large à sa base, puis se recourbe d'un côté en s'effilant jusqu'à sa pointe, qui revient un peu en arrière.
 * (… PLUS UNE GRIFFE EN FAUCILLE — Keko, 19/11 : « on dirait des chaussures à talons » : la griffe épaisse et son épine
 * de l'autre côté faisaient un escarpin ; plus d'épine.) `epais` : 1, le crochet ; moins, son reflet, plus mince.
 * (… PUIS UN DARD DROIT, PLUS GROS — Keko, 20/11 : « les crochets sont courbés bizarrement ; des crochets un peu plus
 * gros, mais droits, pour que quand on pique on ait vraiment l'impression de transpercer ; là, on dirait qu'ils portent
 * des chaussures » : la faucille se lisait encore en pied. Un dard d'os dans le prolongement de la tentacule : un col
 * renflé qui l'emboîte, puis une lame droite qui s'effile jusqu'à sa pointe, `POINTE_DU_CROCHET` devant.)
 */
export const POINTE_DU_CROCHET = 3.8
export function contourDuCrochet(epais = 1): [number, number][] {
  const w = epais
  return [[-0.6, -0.75 * w], [-0.1, -0.95 * w], [0.5, -0.8 * w], [POINTE_DU_CROCHET * 0.55, -0.4 * w], [POINTE_DU_CROCHET * (epais < 1 ? 0.85 : 1), 0], [POINTE_DU_CROCHET * 0.55, 0.4 * w], [0.5, 0.8 * w], [-0.1, 0.95 * w], [-0.6, 0.75 * w]]
}
/** UN CROCHET D'OS au bout d'une tentacule (en `x`, `y`, tournée vers `an`), recourbé du côté `sg` (voir `contourDuCrochet`). */
export function formesDuCrochet(x: number, y: number, an: number, sg: number): Forme[] {
  const ux = Math.cos(an)
  const uy = Math.sin(an)
  return [{ pts: contourDuCrochet().map(([av, co]): [number, number] => [x + ux * av - uy * co * sg, y + uy * av + ux * co * sg]), mat: 'os', relief: 'plat' }]
}
/**
 * LE REJETON ACCROCHÉ AU DOS DU KRAKEN (Keko, 19/11 : « un rejeton fixé sur son dos, qui partirait lorsqu'un rejeton est
 * créé ») : sa cloche de chair, son chapeau de chitine, ses yeux de bile, cinq petites tentacules couchées sur l'abdomen —
 * le même que ceux qui chassent, en petit ; `k` sa taille (il repousse).
 */
function formesDuRejetonDuDos(k: number, t: number): Forme[] {
  if (k <= 0.02) return []
  const X = -2.4
  const f: Forme[] = []
  // (… CERNÉ DE SOMBRE — mesuré à la capture : rose sur l'abdomen rose, il s'y fondait ; une ombre de suie sous sa cloche et
  // sous ses tentacules l'en détache, comme le cerne des rejetons qui chassent)
  const bras = [0, 1, 2, 3, 4].map((j): [number, number, number, number] => {
    const o = (j - 2) * 0.62
    const houle = Math.sin(t * 3 + j * 1.4) * 0.35
    return [X - 1.3 * k, o * k, X - 4.8 * k, (o * 2.1 + houle) * k]
  })
  for (const [x0, y0, x1, y1] of bras) f.push({ pts: barre(x0, y0, x1, y1, 1 * k), mat: 'suie', relief: 'plat' })
  f.push({ pts: ovale(X, 0, 2.75 * k, 2.35 * k, 16), mat: 'suie', relief: 'plat' })
  bras.forEach(([x0, y0, x1, y1], j) => f.push({ pts: barre(x0, y0, x1, y1, 0.55 * k), mat: j % 2 === 0 ? 'chair' : 'chitine', relief: 'plat' }))
  f.push({ pts: ovale(X, 0, 2.3 * k, 1.9 * k, 14), mat: 'chair', relief: 'dome', dome: { x: X, y: 0, rx: 2.3 * k, ry: 1.9 * k } })
  f.push({ pts: ovale(X + 1.3 * k, 0, 1.1 * k, 1.4 * k, 12), mat: 'chitine', relief: 'dome', dome: { x: X + 1.3 * k, y: 0, rx: 1.1 * k, ry: 1.4 * k } })
  for (const sg of [-1, 1]) f.push({ pts: ovale(X + 1.9 * k, sg * 0.75 * k, 0.36 * k, 0.36 * k, 6), mat: 'bile', relief: 'dome', dome: { x: X + 1.9 * k, y: sg * 0.75 * k, rx: 0.36 * k, ry: 0.36 * k } })
  return f
}
const GABARIT_DU_KRAKEN: Gabarit = { tuyeres: [{ x: -0.9 + AVANCE_DE_L_ABDOMEN_DU_KRAKEN, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: 5.8, nez: 11.6, flanc: 6.4, anneau: 13, echelle: 1 }
// LA VOUIVRE (Keko, 16/11) : un corps de serpent en écailles, deux sacs à venin sur des membranes, une gueule à mandibules
// qui crache ; un jet de venin à la queue
// (… SA PROPULSION, DEUX PUSTULES SUR SES FLANCS QUI CRACHENT DU GAZ — Keko, 19/11 : « que sa propulsion ne se fasse pas à
// l'arrière, mais sur deux pustules latérales qui cracheraient du gaz » : leurs orifices, voir `PUSTULES_DE_LA_VOUIVRE`)
const GABARIT_DE_LA_VOUIVRE: Gabarit = { tuyeres: [{ x: -4.1, y: -6.6, pustule: true }, { x: -4.1, y: 6.6, pustule: true }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: 8.7, nez: 9.8, flanc: 6.6, anneau: 13, echelle: 1 }
// LE PRISME (Keko, 16/11) : un corps de cristal à facettes, des éclats en ailes, un cœur d'énergie ; À SA PROUE, UN CRISTAL
// QUI FLOTTE ET TOURNE (le rayon en part — voir `boucheDeLArme`)
// (… PUIS PLUS DU TOUT UN VAISSEAU — Keko, 17/11 : il rejoint le Néant chez les Innommés, « quelque chose qui ne ressemble
// presque même pas à un vaisseau » : le cristal au milieu, ses deux arches qui l'emprisonnent, des éclats qui l'orbitent ;
// plus de corps, plus d'ailes, plus de tuyère ni de feux)
const GABARIT_DU_PRISME: Gabarit = { tuyeres: [{ x: 2.4, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: 0, nez: 6.6, flanc: 6, anneau: 14, echelle: 1 }
// (LE VER, à la place de la Mante — Keko, 17/11 : sa tête devant, ses anneaux jusqu'à la queue, loin derrière)
// LA MANTE (Keko, 17/11) : un insecte — l'abdomen derrière, les ailes sous les élytres, deux faux repliées devant, la tête
// triangulaire et ses deux yeux ; pas de tuyère : elle pousse en bourdonnant et lâche des bulles, comme les bêtes
const GABARIT_DE_LA_MANTE: Gabarit = { tuyeres: [{ x: -0.8, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: 0, nez: 10.6, flanc: 3.9, anneau: 13, echelle: 1 }
// LE TESSERACT (Keko, 17/11) : un hypercube qui se retourne sur lui-même, un œil au milieu ; pas de tuyère : il plie l'espace
const GABARIT_DU_TESSERACT: Gabarit = { tuyeres: [{ x: 1.4, y: 0 }], armes: [{ x: 0, y: 0, s: 1 }], feux: null, verriere: 0, nez: 7, flanc: 7, anneau: 14, echelle: 1 }
// LE NÉANT (Keko, 16/11 : « l'effet energy core de pixelfx, précisément la sphère avec les deux anneaux qui tournent autour,
// pour un nouveau vaisseau qui suit cette architecture ; un vaisseau du void, qui utilisera l'espace-temps et les
// dimensions ») : un CŒUR qui bat, deux ANNEAUX inclinés qui l'orbitent, un petit éperon à la proue (d'où partent ses
// coups) ; pas de tuyère : il lâche des éclats de néant (voir `organique` dans la page)
// (… GROSSI DE 45 % — Keko, 16/11 : « grossis le vaisseau dans le hangar et en jeu, il est trop petit » : tout ce qui suit est
// à la nouvelle taille — le cœur, les anneaux, l'éperon, sa place d'arme, sa poupe, l'anneau du bouclier)
// (… ET SANS FEUX DE POSITION — Keko, 17/11 : « il n'a pas de raison d'avoir des lumières comme ça, lui »)
const GABARIT_DU_NEANT: Gabarit = { tuyeres: [{ x: 2, y: 0 }], armes: [{ x: 0.6, y: 0, s: 1 }], feux: null, verriere: 0, nez: 11, flanc: 8.5, anneau: 17, echelle: 1 }
/** Le rayon du cœur du Néant, et ceux de ses deux anneaux (en unités du vaisseau). */
export const COEUR_DU_NEANT = { r: 6.4, anneaux: [11.9, 13.9] }
/**
 * LE BATTEMENT du cœur (celui de l'« Energy core ») : deux battements par tour de 2,4 s, chacun un coup fort et son écho,
 * de 0 à 1.
 */
export function battementDuNeant(t: number): number {
  let m = 0
  for (const [b, k] of [[0.05, 1], [0.25, 0.5], [1.25, 1], [1.45, 0.5]]) {
    const a = (((t - b) % 2.4) + 2.4) % 2.4
    m = Math.max(m, k * (a < 0.03 ? a / 0.03 : Math.exp(-(a - 0.03) / 0.12)))
  }
  return m
}
/** Le centre du cristal qui tourne au milieu du Prisme, en unités du vaisseau : le rayon part de sa pointe, 4,4 devant. */
export const CRISTAL_DU_PRISME = { x: 1.2, y: 0 }
const gabaritNu = (coque: number): Gabarit => (coque === 15 ? GABARIT_DU_TESSERACT : coque === 14 ? GABARIT_DE_LA_MANTE : coque === 13 ? GABARIT_DU_NEANT : coque === 12 ? GABARIT_DU_PRISME : coque === 11 ? GABARIT_DE_LA_VOUIVRE : coque === 10 ? GABARIT_DU_KRAKEN : coque === 4 ? GABARIT_DU_CUIRASSE : coque === 5 ? GABARIT_DE_LA_SALAMANDRE : coque === 6 ? GABARIT_DE_LA_SENTINELLE : coque === 7 ? GABARIT_DE_L_INGENIEUR : coque === 8 ? GABARIT_DU_FRIMAS : coque === 9 ? GABARIT_DU_PULSAR : GABARIT_DE_SERIE)
/**
 * LA TAILLE D'UN VAISSEAU (Keko, 19/11 : « augmenter la taille du pulsar, du prisme et du tesseract, surtout du prisme ») :
 * ses formes et ses repères sont dessinés à cette taille PARTOUT — en vol, au hangar, à l'accueil, dans la grille, dans
 * l'aperçu des armes —, parce qu'ils sortent d'ici à cette taille (`formesDuVaisseau`, `formesDuChassis`, `gabaritDe`,
 * `queueDe`, `placeDOutil`, `placeDArme`, `boucheMontee`, `tuyeresOmni`) ; dedans, tout se calcule à la taille d'origine
 * (`gabaritNu`). La règle ne change pas : son rayon de choc non plus. Chiffres de moi.
 */
export const tailleDe = (coque: number): number => (coque === 12 ? 1.4 : coque === 9 || coque === 15 ? 1.2 : 1)
/** Des formes agrandies de `k` autour de l'origine du vaisseau. */
function agrandir(f: Forme[], k: number): Forme[] {
  if (k === 1) return f
  return f.map((x) => ({
    ...x,
    pts: x.pts.map(([a, b]): [number, number] => [a * k, b * k]),
    ...(x.dome === undefined ? {} : { dome: { x: x.dome.x * k, y: x.dome.y * k, rx: x.dome.rx * k, ry: x.dome.ry * k } }),
    ...(x.feu === undefined ? {} : { feu: { base: x.feu.base * k, pointe: x.feu.pointe * k } }),
    ...(x.coeur === undefined ? {} : { coeur: { ...x.coeur, x: x.coeur.x * k, y: x.coeur.y * k, r: x.coeur.r * k } }),
  }))
}
/** Le gabarit d'une coque, à sa taille (voir `tailleDe`). */
export const gabaritDe = (coque: number): Gabarit => {
  const g = gabaritNu(coque)
  const k = tailleDe(coque)
  if (k === 1) return g
  return {
    ...g,
    tuyeres: g.tuyeres.map((tu) => ({ ...tu, x: tu.x * k, y: tu.y * k, ...(tu.large === undefined ? {} : { large: tu.large * k }) })),
    armes: g.armes.map((a) => ({ ...a, x: a.x * k, y: a.y * k })),
    feux: g.feux === null ? null : { x: g.feux.x * k, y: g.feux.y * k },
    verriere: g.verriere * k,
    nez: g.nez * k,
    flanc: g.flanc * k,
    anneau: g.anneau * k,
    ...(g.outils === undefined ? {} : { outils: g.outils.map((o) => ({ x: o.x * k, y: o.y * k })) }),
    ...(g.omni === undefined ? {} : { omni: { ...g.omni, rayon: g.omni.rayon * k } }),
  }
}
/** La queue d'une coque : l'abscisse du fond de ses tuyères (pour un propulseur de série), à sa taille. */
export const queueDe = (coque: number): number => tailleDe(coque) * (gabaritNu(coque).tuyeres[0]?.pustule === true ? -7.8 : -8.4 + (gabaritNu(coque).tuyeres[0]?.x ?? 0))
/** Où l'outil de la place `k` est dessiné, en décalage du milieu du toit (nul pour une coque sans places à elle). */
export const placeDOutil = (coque: number, k: number): { x: number; y: number } => {
  const places = gabaritNu(coque).outils
  if (places === undefined) return { x: 0, y: 0 }
  const pl = places[Math.max(0, Math.min(places.length - 1, k))]
  return { x: (pl.x + 2.2) * tailleDe(coque), y: pl.y * tailleDe(coque) }
}
/** LES TUYÈRES D'UNE SOUCOUPE (`Gabarit.omni`) : pour chacune, le bout (repère du vaisseau) et la direction où elle souffle. */
export function tuyeresOmni(coque: number): { x: number; y: number; ux: number; uy: number }[] {
  const o = gabaritNu(coque).omni
  if (o === undefined) return []
  const t = tailleDe(coque)
  return Array.from({ length: o.n }, (_, k) => {
    const a = o.depart + (k * 2 * Math.PI) / o.n
    return { x: Math.cos(a) * (o.rayon + 0.9) * t, y: Math.sin(a) * (o.rayon + 0.9) * t, ux: Math.cos(a), uy: Math.sin(a) }
  })
}
/** Une petite tuyère de soucoupe — une buse de manœuvre, comme celles du nez du chasseur —, tournée vers l'extérieur. */
function formesDeLaTuyereOmni(o: { n: number; rayon: number; depart: number }, k: number): Forme[] {
  const a = o.depart + (k * 2 * Math.PI) / o.n
  const P = (r: number, w: number): [number, number] => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w]
  const r0 = o.rayon - 0.5
  const r1 = o.rayon + 0.9
  return [
    { pts: [P(r0, -0.85), P(r1, -0.6), P(r1, 0.6), P(r0, 0.85)], mat: 'metal', relief: 'plat' },
    { pts: [P(r1 - 0.45, -0.68), P(r1, -0.6), P(r1, 0.6), P(r1 - 0.45, 0.68)], mat: 'acier', relief: 'plat' },
  ]
}
/**
 * UNE TOURELLE DE L'INGÉNIEUR, PEINTE COMME LES VAISSEAUX (Keko, 15/11 : « les tours, c'est juste des carrés avec un
 * trait ; un truc un peu plus texturé, plus proche des textures des vaisseaux — pas forcément un carré ») : LE SOCLE,
 * fixe — une plaque octogonale sur quatre pieds en croix, chacun son patin, quatre boulons jaunes —, et LA TÊTE, qui
 * pivote — une couronne d'acier, un carter kaki, un fût et son frein de bouche, une veilleuse à la marque du joueur.
 */
export function formesDuSocleDeTourelle(): Forme[] {
  const f: Forme[] = []
  for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    f.push({ pts: barre(0, 0, dx * 4.1, dy * 4.1, 1.4), mat: 'metal', relief: 'plat' })
    f.push({ pts: ovale(dx * 4.1, dy * 4.1, 1.2, 1.2, 10), mat: 'acier', relief: 'dome', dome: { x: dx * 4.1, y: dy * 4.1, rx: 1.2, ry: 1.2 } })
  }
  const octo = (r: number): [number, number][] => Array.from({ length: 8 }, (_, k) => [Math.cos(Math.PI / 8 + (k * Math.PI) / 4) * r, Math.sin(Math.PI / 8 + (k * Math.PI) / 4) * r])
  // (LE PLATEAU À LA COULEUR DU VAISSEAU — Keko, 09/12 : « les tourelles se confondent un peu avec les ennemis, les mêmes
  // tons, des machines également ; lui faire matcher le skin du vaisseau d'une manière plus visible » : l'octogone est au
  // kaki de l'Ingénieur, que son apparence repeint — jaune de chantier, blanc de secours… ; d'abord en graphite gris)
  f.push({ pts: octo(4.4), mat: 'graphite', relief: 'plat' })
  f.push({ pts: octo(3.9), mat: 'kaki', relief: 'plat' })
  f.push({ pts: octo(2.4), mat: 'acier', relief: 'plat' })
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    f.push({ pts: ovale(Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0.5, 0.5, 8), mat: 'or', relief: 'dome', dome: { x: Math.cos(a) * 3.9, y: Math.sin(a) * 3.9, rx: 0.5, ry: 0.5 } })
  }
  return f
}
/**
 * LA CAPSULE D'UNE TOURELLE LANCÉE (Keko, 15/11 : « trop petite par rapport à la tourelle ; un aspect métallisé ») : la
 * tourelle repliée — un caisson octogonal d'acier, un couvercle plus clair, quatre boulons jaunes, un voyant vert.
 */
export function formesDeLaCapsule(): Forme[] {
  const octo = (r: number): [number, number][] => Array.from({ length: 8 }, (_, k) => [Math.cos(Math.PI / 8 + (k * Math.PI) / 4) * r, Math.sin(Math.PI / 8 + (k * Math.PI) / 4) * r])
  const f: Forme[] = [
    { pts: octo(4.2), mat: 'metal', relief: 'plat' },
    { pts: octo(3.1), mat: 'acier', relief: 'plat' },
  ]
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2
    f.push({ pts: ovale(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0.55, 0.55, 8), mat: 'or', relief: 'dome', dome: { x: Math.cos(a) * 3.4, y: Math.sin(a) * 3.4, rx: 0.55, ry: 0.55 } })
  }
  f.push({ pts: ovale(0, 0, 1.6, 1.6, 12), mat: 'metal', relief: 'dome', dome: { x: 0, y: 0, rx: 1.6, ry: 1.6 } })
  f.push({ pts: ovale(0, 0, 0.6, 0.6, 8), mat: 'marque', relief: 'dome', dome: { x: 0, y: 0, rx: 0.6, ry: 0.6 } })
  return f
}
/**
 * LA SCIE CIRCULAIRE DE L'INGÉNIEUR (Keko, 15/11 : « une scie circulaire qui tourne, qu'on lance et qui revient ») : un
 * disque d'acier à douze dents en biais, un plateau plus sombre percé de trois lumières, un moyeu jaune.
 */
export function formesDeLaScie(): Forme[] {
  const n = 12
  const dents: [number, number][] = []
  for (let k = 0; k < n; k++) {
    const a = (k * 2 * Math.PI) / n
    dents.push([Math.cos(a) * 3.7, Math.sin(a) * 3.7], [Math.cos(a + (2 * Math.PI) / n * 0.8) * 4.9, Math.sin(a + (2 * Math.PI) / n * 0.8) * 4.9])
  }
  const f: Forme[] = [
    { pts: dents, mat: 'acier', relief: 'plat' },
    { pts: ovale(0, 0, 3.2, 3.2, 16), mat: 'metal', relief: 'plat' },
  ]
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3
    f.push({ pts: ovale(Math.cos(a) * 2, Math.sin(a) * 2, 0.6, 0.6, 8), mat: 'graphite', relief: 'plat' })
  }
  f.push({ pts: ovale(0, 0, 1.2, 1.2, 10), mat: 'or', relief: 'dome', dome: { x: 0, y: 0, rx: 1.2, ry: 1.2 } })
  f.push({ pts: ovale(0, 0, 0.45, 0.45, 6), mat: 'acier', relief: 'plat' })
  return f
}
/**
 * UNE BALISE DE L'INGÉNIEUR (Keko, 15/11 : des balises-pièges qui se tirent des rivets) : un plot hexagonal d'acier sur
 * trois pattes, un collier plus clair, un fanal jaune au sommet ; son BEC — un petit canon à rivets — se dessine à part,
 * tourné vers la balise d'en face (`formesDuBecDeBalise`).
 */
export function formesDeLaBalise(): Forme[] {
  const hexa = (r: number): [number, number][] => Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * r, Math.sin((k * Math.PI) / 3) * r])
  const f: Forme[] = []
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 6 + (k * 2 * Math.PI) / 3
    f.push({ pts: barre(0, 0, Math.cos(a) * 3.6, Math.sin(a) * 3.6, 1), mat: 'metal', relief: 'plat' })
  }
  f.push({ pts: hexa(2.7), mat: 'graphite', relief: 'plat' })
  f.push({ pts: hexa(2), mat: 'acier', relief: 'plat' })
  // (le fanal : la marque du joueur — à plusieurs, on sait à qui est le piège)
  f.push({ pts: ovale(0, 0, 1, 1, 10), mat: 'marque', relief: 'dome', dome: { x: 0, y: 0, rx: 1, ry: 1 } })
  return f
}
/** Le bec d'une balise : un court canon à rivets, vers l'avant (le cap le tourne vers la balise d'en face). */
export function formesDuBecDeBalise(): Forme[] {
  return [
    { pts: barre(1.6, 0, 4.2, 0, 0.9), mat: 'acier', relief: 'cyl' },
    { pts: barre(3.6, 0, 4.4, 0, 1.3), mat: 'metal', relief: 'cyl' },
  ]
}
/**
 * UN CRISTAL POSÉ DU PRISME (voir `Arme.balise.irradie`), debout, vu de trois quarts (à peindre sans cap) : une grande
 * aiguille à deux facettes — l'ombre à gauche, la lumière à droite —, une âme d'énergie, deux petits éclats à son pied.
 */
export function formesDuCristalPose(): Forme[] {
  const aiguille = (x: number, y: number, l: number, h: number, bas: number): Forme[] => [
    { pts: [[x, y - h], [x, y + bas], [x - l * 0.6, y + bas * 0.6], [x - l, y - h * 0.45]], mat: 'facette', relief: 'plat', penche: -1 },
    { pts: [[x, y - h], [x + l, y - h * 0.45], [x + l * 0.6, y + bas * 0.6], [x, y + bas]], mat: 'quartz', relief: 'plat', penche: 1 },
  ]
  return [
    ...aiguille(-2.3, 1.2, 1, 2.4, 1),
    ...aiguille(2.1, 1.5, 0.9, 2, 0.9),
    ...aiguille(0, 0, 1.7, 5, 2.4),
    { pts: [[0, -3.6], [0.5, -1], [0, 1.6], [-0.5, -1]], mat: 'energie', relief: 'plat' },
  ]
}
export function formesDeLaTeteDeTourelle(): Forme[] {
  // (un carter anguleux, pas un dôme — rond et gros, il cachait le socle —, le canon épais et long)
  return [
    { pts: ovale(0, 0, 2.6, 2.6, 16), mat: 'metal', relief: 'dome', dome: { x: 0, y: 0, rx: 2.6, ry: 2.6 } },
    { pts: barre(1.5, 0, 6.4, 0, 1), mat: 'acier', relief: 'cyl' },
    { pts: barre(5.5, 0, 6.8, 0, 1.45), mat: 'metal', relief: 'cyl' },
    // (le carter au kaki de l'Ingénieur, la veilleuse à la marque du joueur)
    { pts: [[2.6, -1.7], [1, -2.3], [-2.2, -2.3], [-2.8, -1.2], [-2.8, 1.2], [-2.2, 2.3], [1, 2.3], [2.6, 1.7]], mat: 'kaki', relief: 'cyl' },
    { pts: [[0.6, -2.3], [-0.2, -2.3], [-0.2, 2.3], [0.6, 2.3]], mat: 'acier', relief: 'plat' },
    { pts: ovale(-1.7, 0, 0.7, 0.7, 8), mat: 'marque', relief: 'dome', dome: { x: -1.7, y: 0, rx: 0.7, ry: 0.7 } },
  ]
}
/**
 * LA TÊTE D'UN CANON LOURD (le Bastion — Keko, 07/12 : « il faut que visuellement la tour soit différente aussi ») : un
 * carter plus large, d'acier sombre, cerclé de kaki, DEUX fûts longs et épais côte à côte sous un frein commun, une
 * veilleuse rouge.
 */
export function formesDeLaTeteLourde(): Forme[] {
  return [
    { pts: ovale(0, 0, 3.2, 3.2, 16), mat: 'metal', relief: 'dome', dome: { x: 0, y: 0, rx: 3.2, ry: 3.2 } },
    { pts: barre(1.5, -1.1, 8, -1.1, 1), mat: 'acier', relief: 'cyl' },
    { pts: barre(1.5, 1.1, 8, 1.1, 1), mat: 'acier', relief: 'cyl' },
    { pts: barre(7, 0, 8.6, 0, 3.4), mat: 'graphite', relief: 'cyl' },
    { pts: [[3, -2.4], [1.4, -3.1], [-2.8, -3.1], [-3.6, -1.8], [-3.6, 1.8], [-2.8, 3.1], [1.4, 3.1], [3, 2.4]], mat: 'graphite', relief: 'cyl' },
    { pts: [[2.2, -2.6], [1.2, -3.1], [-2.6, -3.1], [-3.2, -2.2], [-2.4, -2.2], [1.4, -2.2]], mat: 'kaki', relief: 'plat' },
    { pts: [[2.2, 2.6], [1.2, 3.1], [-2.6, 3.1], [-3.2, 2.2], [-2.4, 2.2], [1.4, 2.2]], mat: 'kaki', relief: 'plat' },
    { pts: [[0.8, -3.1], [0, -3.1], [0, 3.1], [0.8, 3.1]], mat: 'acier', relief: 'plat' },
    { pts: ovale(-2, 0, 0.8, 0.8, 8), mat: 'rouge', relief: 'dome', dome: { x: -2, y: 0, rx: 0.8, ry: 0.8 } },
  ]
}
/**
 * LES PROPULSEURS D'UNE TOURELLE (Keko, 07/12 : la carte « Propulseurs » — d'abord des chenilles, « on est dans
 * l'espace ») : deux nacelles de part et d'autre du socle, leurs tuyères vers l'arrière du sens où elle file (la flamme
 * est peinte à part, quand elle file).
 */
export function formesDesPropulseurs(): Forme[] {
  const f: Forme[] = []
  for (const s of [-1, 1]) {
    f.push({ pts: barre(-3.6, s * 6.6, 3, s * 6.6, 2.8), mat: 'graphite', relief: 'cyl' })
    f.push({ pts: [[-3.4, s * 5], [-5.8, s * 4.5], [-5.8, s * 8.7], [-3.4, s * 8.2]], mat: 'acier', relief: 'cyl' })
    f.push({ pts: [[1.2, s * 5.2], [0.2, s * 5.2], [0.2, s * 8], [1.2, s * 8]], mat: 'kaki', relief: 'plat' })
  }
  return f
}
/** Des formes déplacées de (dx, dy) — une arme à sa place, une tuyère à la sienne. */
/** Un éclair qui crépite, de (x0, y0) à (x1, y1) : quatre zigzags tirés de `graine`, d'une lumière d'ion. */
function eclairQuiCrepite(x0: number, y0: number, x1: number, y1: number, graine: number, largeur = 0.22): Forme[] {
  const f: Forme[] = []
  const L = Math.hypot(x1 - x0, y1 - y0) || 1
  const [nx, ny] = [-(y1 - y0) / L, (x1 - x0) / L]
  let [px, py] = [x0, y0]
  for (let k = 1; k <= 4; k++) {
    const u = k / 4
    const ec = k === 4 ? 0 : (hasardDe(graine, k) - 0.5) * L * 0.5
    const [x, y] = [x0 + (x1 - x0) * u + nx * ec, y0 + (y1 - y0) * u + ny * ec]
    f.push({ pts: barre(px, py, x, y, largeur), mat: 'ion', relief: 'lueur', ton: 5 })
    px = x
    py = y
  }
  return f
}
/** Un petit hachage de deux entiers, de 0 à 1 (le crépitement). */
const hasardDe = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** CE QUE LES ARMES DU FRIMAS CHANGENT À SON CORPS (voir `Allure.frimas`). */
function formesDuFrimasArme(fr: NonNullable<Allure['frimas']>, t: number): Forme[] {
  // (… CONTRASTÉS — mesuré à la capture : de la glace claire sur sa nacre presque blanche, ils ne se voyaient pas : leurs
  // corps sont d'indigo, la glace n'en est que la lumière)
  const f: Forme[] = []
  if (fr.nova === true) {
    // LA COURONNE DE GIVRE : un anneau d'indigo autour du cœur, huit pointes qui en sortent et dépassent du corps, un filet
    // de glace qui luit dans chacune ; elles battent ensemble
    const bat = t === 0 ? 1 : 1 + 0.1 * Math.max(0, Math.sin(t * 3))
    const [cx, cy] = [0.2, 0]
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8
      const [ux, uy] = [Math.cos(a), Math.sin(a)]
      const lg = (k % 2 === 0 ? 5 : 4) * bat
      f.push({ pts: [[cx + ux * 2 - uy * 0.7, cy + uy * 2 + ux * 0.7], [cx + ux * lg, cy + uy * lg], [cx + ux * 2 + uy * 0.7, cy + uy * 2 - ux * 0.7]], mat: 'indigo', relief: 'plat' })
      f.push({ pts: barre(cx + ux * 2.2, cy + uy * 2.2, cx + ux * (lg - 0.8), cy + uy * (lg - 0.8), 0.16), mat: 'glace', relief: 'lueur', ton: 5 })
    }
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI * 2
      const a1 = ((k + 1) / 16) * Math.PI * 2
      f.push({ pts: barre(cx + Math.cos(a0) * 2.15, cy + Math.sin(a0) * 2.15, cx + Math.cos(a1) * 2.15, cy + Math.sin(a1) * 2.15, 0.5), mat: 'indigo', relief: 'plat' })
    }
  }
  if (fr.eclats === true) {
    // LES ÉCLATS EN ÉPIS : trois paires d'éclats de glace plantés sur les chevrons du dos, couchés vers l'arrière et le dehors,
    // longs, cernés d'indigo
    for (const [x, lg] of [[-1.4, 5], [-3.2, 4.4], [-5, 3.6]] as [number, number][])
      for (const sg of [-1, 1]) {
        const [bx, by] = [x, sg * 1]
        const [px, py] = [x - lg * 0.5, sg * (1 + lg * 0.85)]
        f.push({ pts: [[bx + 0.75, by], [px, py], [bx - 0.75, by]], mat: 'indigo', relief: 'plat' })
        f.push({ pts: [[bx + 0.4, by], [px + (bx - px) * 0.15, py + (by - py) * 0.15], [bx - 0.4, by]], mat: 'glace', relief: 'cyl' })
      }
  }
  if (fr.blizzard === true) {
    // LE TOURBILLON DE NEIGE : trois bras d'indigo qui s'enroulent et tournent sur la poupe, des flocons de glace qui y
    // luisent, un œil clair au milieu
    const [cx, cy] = [-4.4, 0]
    for (let b = 0; b < 3; b++)
      for (let k = 0; k < 7; k++) {
        const r = 0.6 + k * 0.42
        const a = -t * 3 + b * ((Math.PI * 2) / 3) + r * 1.2
        const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
        const w = 0.55 - 0.04 * k
        f.push({ pts: ovale(x, y, w, w, 6), mat: 'indigo', relief: 'plat' })
        if (k % 2 === 0) f.push({ pts: ovale(x, y, w * 0.5, w * 0.5, 5), mat: 'glace', relief: 'lueur', ton: 5 })
      }
    f.push({ pts: ovale(cx, cy, 0.7, 0.7, 8), mat: 'glace', relief: 'lueur', ton: 5 })
  }
  return f
}
/** CE QUE LES ARMES DU PULSAR CHANGENT À SON CORPS (voir `Allure.pulsar`). */
function formesDuPulsarArme(pu: NonNullable<Allure['pulsar']>, t: number): Forme[] {
  const f: Forme[] = []
  if (pu.orbe === true) {
    // L'ORBE : entre les deux cornes, un orbe de plasma qui palpite, un anneau qui l'entoure
    const r = t === 0 ? 1.15 : 1.15 * (1 + 0.15 * Math.sin(t * 5))
    f.push({ pts: ovale(8.4, 0, r + 0.45, r + 0.45, 12), mat: 'feuArcane', relief: 'lueur', ton: 3 })
    f.push({ pts: ovale(8.4, 0, r, r, 12), mat: 'plasma', relief: 'dome', dome: { x: 8.4, y: 0, rx: r, ry: r } })
    f.push({ pts: ovale(8.15, -0.3, r * 0.35, r * 0.35, 6), mat: 'plasma', relief: 'lueur', ton: 5 })
  }
  if (pu.missiles === true) {
    // LES NACELLES : sur chaque flanc, un berceau d'obsidienne et trois petits missiles côte à côte, la pointe de plasma devant
    for (const sg of [-1, 1]) {
      f.push({ pts: [[2, sg * 4.6], [-2, sg * 4.6], [-2.4, sg * 6.6], [1.6, sg * 6.6]], mat: 'obsidienne', relief: 'plat', penche: sg })
      for (const dy of [5, 5.6, 6.2]) {
        f.push({ pts: barre(-1.8, sg * dy, 1.2, sg * dy, 0.24), mat: 'metal', relief: 'cyl' })
        f.push({ pts: [[2, sg * dy], [1.2, sg * (dy - 0.24)], [1.2, sg * (dy + 0.24)]], mat: 'plasma', relief: 'lueur', ton: 4 })
      }
    }
  }
  if (pu.decharge === true) {
    // LE CADRE D'ARCANE : deux carrés qui tournent à rebours autour du cœur, une étincelle à chaque coin
    for (const [r, sens] of [[3.1, 1], [2.7, -1]] as [number, number][]) {
      const a0 = sens * t * 1.4 + (sens > 0 ? 0 : Math.PI / 4)
      const coins = [0, 1, 2, 3].map((k): [number, number] => [Math.cos(a0 + (k * Math.PI) / 2) * r, Math.sin(a0 + (k * Math.PI) / 2) * r])
      for (let k = 0; k < 4; k++) f.push({ pts: barre(coins[k][0], coins[k][1], coins[(k + 1) % 4][0], coins[(k + 1) % 4][1], 0.2), mat: 'feuArcane', relief: 'lueur', ton: sens > 0 ? 4 : 3 })
      if (sens > 0) for (const [x, y] of coins) f.push({ pts: ovale(x, y, 0.45, 0.45, 6), mat: 'feuArcane', relief: 'lueur', ton: 5 })
    }
  }
  return f
}
/** CE QUE LES ARMES DE LA SENTINELLE CHANGENT À SON CORPS (voir `Allure.sentinelle`), par-dessus son dôme. */
function formesDeLaSentinelleArmee(se: NonNullable<Allure['sentinelle']>, t: number): Forme[] {
  const f: Forme[] = []
  const tic = Math.floor(t * 14)
  if (se.tempete === true) {
    // LA CAGE : un cercle d'acier, deux méridiens, une coiffe ; dedans, trois éclairs qui crépitent du cœur vers la cage
    // (… SOMBRE ET PLUS GRANDE — mesuré à la capture : d'acier clair sur le disque de perle, elle ne se voyait pas)
    const R = 3.9
    for (let k = 0; k < 20; k++) {
      const a0 = (k / 20) * Math.PI * 2
      const a1 = ((k + 1) / 20) * Math.PI * 2
      f.push({ pts: barre(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R, 0.5), mat: 'graphite', relief: 'plat' })
      for (const [rx, ry] of [[R, R * 0.4], [R * 0.4, R]] as [number, number][]) f.push({ pts: barre(Math.cos(a0) * rx, Math.sin(a0) * ry, Math.cos(a1) * rx, Math.sin(a1) * ry, 0.32), mat: 'graphite', relief: 'plat' })
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4
      f.push({ pts: ovale(Math.cos(a) * R, Math.sin(a) * R, 0.55, 0.55, 8), mat: 'metal', relief: 'dome', dome: { x: Math.cos(a) * R, y: Math.sin(a) * R, rx: 0.55, ry: 0.55 } })
    }
    for (let k = 0; k < 3; k++) {
      const a = hasardDe(tic, k) * Math.PI * 2
      f.push(...eclairQuiCrepite(0, 0, Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, tic * 7 + k))
    }
    f.push({ pts: ovale(0, 0, 0.7, 0.7, 8), mat: 'ion', relief: 'lueur', ton: 5 })
  }
  if (se.chaine === true) {
    // LA BOBINE : deux spires de cuivre autour du dôme ; trois antennes d'acier, une boule au bout ; un arc qui saute
    // d'une boule à la suivante, l'une après l'autre
    for (const r of [2.75, 3.3])
      for (let k = 0; k < 16; k++) {
        const a0 = (k / 16) * Math.PI * 2
        const a1 = ((k + 0.8) / 16) * Math.PI * 2
        f.push({ pts: barre(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r, 0.24), mat: 'cuivre', relief: 'plat' })
      }
    const bouts: [number, number][] = []
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 3
      const [ux, uy] = [Math.cos(a), Math.sin(a)]
      // (… SOMBRES — mesuré à la capture : d'acier clair sur la perle, on ne les voyait pas)
      f.push({ pts: barre(ux * 3.2, uy * 3.2, ux * 6, uy * 6, 0.6), mat: 'graphite', relief: 'cyl' })
      f.push({ pts: ovale(ux * 6.3, uy * 6.3, 0.95, 0.95, 10), mat: 'cuivre', relief: 'dome', dome: { x: ux * 6.3, y: uy * 6.3, rx: 0.95, ry: 0.95 } })
      bouts.push([ux * 6.3, uy * 6.3])
    }
    const k = Math.floor(t * 9) % 3
    const [a, b] = [bouts[k], bouts[(k + 1) % 3]]
    f.push(...eclairQuiCrepite(a[0], a[1], b[0], b[1], tic * 3 + k, 0.18))
  }
  return f
}
/** LA SENTINELLE TOURNE SUR ELLE-MÊME (Keko, 19/11) : son disque, ses rivets, ses berceaux, ses voyants — en radians par seconde. */
const TOUR_DE_LA_SENTINELLE = 0.9
/** Des formes tournées de `an` autour du centre du vaisseau (leurs dômes avec). */
function tourner(formes: Forme[], an: number): Forme[] {
  if (an === 0) return formes
  const c = Math.cos(an)
  const s = Math.sin(an)
  const r = (x: number, y: number): [number, number] => [x * c - y * s, x * s + y * c]
  return formes.map((f) => {
    if (f.dome === undefined) return { ...f, pts: f.pts.map(([x, y]) => r(x, y)) }
    const [dx, dy] = r(f.dome.x, f.dome.y)
    return { ...f, pts: f.pts.map(([x, y]) => r(x, y)), dome: { ...f.dome, x: dx, y: dy } }
  })
}
function decaler(formes: Forme[], dx: number, dy: number): Forme[] {
  if (dx === 0 && dy === 0) return formes
  return formes.map((f) => ({ ...f, pts: f.pts.map(([x, y]): [number, number] => [x + dx, y + dy]), dome: f.dome === undefined ? undefined : { ...f.dome, x: f.dome.x + dx, y: f.dome.y + dy }, feu: f.feu === undefined ? undefined : { base: f.feu.base + dx, pointe: f.feu.pointe + dx } }))
}

/** LES FORMES DE LA COQUE d'un cran : le fuseau et la verrière ; le blindé ses plaques, le bouclier ses émetteurs. */
/**
 * UNE PUSTULE QUI BAT (la Vouivre, Keko, 16/11 : « un aspect plus bubonique : des pustules qui battent ») : un bourrelet
 * enflammé de lie, le bubon de venin dessus, qui ENFLE ET DÉSENFLE en double battement, comme un pouls (`t` : l'instant ;
 * à zéro, le pictogramme, immobile).
 */
/** UNE MASSE DE CHAIR : un ovale bosselé, de travers (ses bosses tirées de `graine`), qui RESPIRE (`t` ; à zéro, immobile). */
function masse(cx: number, cy: number, rx: number, ry: number, graine: number, t: number, n = 24, bosses = 0.14): [number, number][] {
  const souffle = t === 0 ? 1 : 1 + 0.035 * Math.sin(t * 2.2 + graine)
  return Array.from({ length: n }, (_, i): [number, number] => {
    const a = (i / n) * Math.PI * 2
    const r = (1 + bosses * (0.55 * Math.sin(3 * a + graine) + 0.3 * Math.sin(5 * a + graine * 1.7) + 0.15 * Math.sin(8 * a + graine * 0.6))) * souffle
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]
  })
}
/** Les pustules du corps de la Vouivre : (x, y, rayon, phase) — de la tête d'épingle à la grosse bosse (Keko, 19/11). */
const PUSTULES_DU_CORPS: [number, number, number, number][] = [
  // (… UNE VINGTAINE, PAS TRENTE — mesuré à la capture : trente couvraient tout, la peau ne se voyait plus et la mine du
  // dos s'y perdait : trois grosses, six moyennes, une douzaine de petites)
  [1.8, -1.6, 1.6, 0], [-3.6, 1.6, 1.3, 0.37], [5.4, 1.3, 1.1, 0.71],
  [-1, 3, 0.8, 0.15], [3.8, -2.9, 0.75, 0.52], [-6.2, -2.4, 0.85, 0.88], [6.8, -1.4, 0.55, 0.63], [-7.8, 0.6, 0.5, 0.79], [3.4, 2.9, 0.5, 0.07],
  [-0.4, -3.5, 0.35, 0.23], [2.6, 0.6, 0.3, 0.41], [4.6, 3.7, 0.3, 0.58], [-4.4, -3.4, 0.35, 0.44], [7.8, 1.6, 0.28, 0.9], [-0.2, 4.2, 0.28, 0.27],
  [1.2, -4.1, 0.25, 0.73], [-6.8, 2.9, 0.28, 0.05], [-8.4, -1.6, 0.25, 0.19], [2.2, 3.9, 0.22, 0.6], [0.4, 1.6, 0.25, 0.12], [-5, -0.6, 0.22, 0.35],
]
/**
 * LES DEUX PUSTULES PROPULSIVES DE LA VOUIVRE (Keko, 19/11 : « deux pustules latérales qui cracheraient du gaz ») : (x, y)
 * leur centre, sur ses flancs ; leur orifice, à l'arrière et vers le dehors, est la tuyère du gabarit.
 */
const PUSTULES_DE_LA_VOUIVRE: [number, number][] = [[-2.6, -6], [-2.6, 6]]
/** CE QUE LES ARMES DE LA VOUIVRE CHANGENT À SON CORPS (voir `Allure.vouivre`), par-dessus sa coque. */
function formesDeLaVouivreArmee(v: NonNullable<Allure['vouivre']>, t: number): Forme[] {
  const f: Forme[] = []
  // (LA RÉSERVE D'ACIDE, entre ses deux pustules : une poche de lie translucide, l'acide qui clapote dedans, un bec qui goutte)
  if (v.reserve === true) {
    const gonfle = t === 0 ? 1 : 1 + 0.06 * Math.sin(t * 2.4)
    f.push({ pts: barre(-9.6, 0, -11.4, 0, 0.9), mat: 'lie', relief: 'cyl' })
    f.push({ pts: ovale(-11.6, 0, 0.55, 0.55, 8), mat: 'venin', relief: 'dome', dome: { x: -11.6, y: 0, rx: 0.55, ry: 0.55 } })
    f.push({ pts: masse(-8.2, 0, 2.5 * gonfle, 2.9 * gonfle, 3.3, t, 20, 0.08), mat: 'lie', relief: 'dome', dome: { x: -8.2, y: 0, rx: 2.5, ry: 2.9 } })
    f.push({ pts: masse(-8.3, 0, 1.9 * gonfle, 2.3 * gonfle, 5.1, t, 18, 0.1), mat: 'venin', relief: 'dome', dome: { x: -8.3, y: 0, rx: 1.9, ry: 2.3 } })
    const clapote = t === 0 ? 0 : Math.sin(t * 3.1) * 0.35
    for (const dx of [-0.6, 0.5]) f.push({ pts: barre(-8.3 + dx + clapote, -1.6, -8.3 + dx - clapote, 1.6, 0.18), mat: 'lie', relief: 'plat' })
  }
  // (LA MINE SUR SON DOS : un amas de quatre cloques, qui part quand une mine est lancée, et repousse)
  if (v.mine !== undefined && v.mine > 0.02) {
    const k = v.mine
    const cloques: [number, number, number][] = [[-1.4, 0, 1.4], [-0.2, -1.3, 0.85], [-0.3, 1.3, 0.9], [-2.8, 0.7, 0.7]]
    // (… CERNÉE DE SUIE — mesuré à la capture : sur le dos bubonique, une mine faite des mêmes pustules s'y perdait)
    f.push({ pts: ovale(-1.4, 0, 3 * k, 2.9 * k, 16), mat: 'suie', relief: 'plat' })
    for (const [x, y, r] of cloques) f.push({ pts: ovale(-1.4 + (x + 1.4) * k, y * k, (r + 0.45) * k, (r + 0.45) * k, 12), mat: 'lie', relief: 'dome', dome: { x: -1.4 + (x + 1.4) * k, y: y * k, rx: (r + 0.45) * k, ry: (r + 0.45) * k } })
    for (const [x, y, r] of cloques) {
      const cx = -1.4 + (x + 1.4) * k
      const rr = r * k * (t === 0 ? 1 : 1 + 0.12 * Math.sin(t * 5 + x * 3))
      f.push({ pts: ovale(cx, y * k, rr, rr, 12), mat: 'venin', relief: 'dome', dome: { x: cx, y: y * k, rx: rr, ry: rr } })
    }
  }
  // (LA TÊTE DU CRACHAT : un cou d'écailles, une tête bosselée, au bout LA GUEULE RONDE de lamproie, cerclée de dents
  // d'os, le venin au fond — d'où l'acide est craché)
  if (v.tete === true) {
    f.push({ pts: barre(7.2, 0.4, 10.4, 0.3, 2.5), mat: 'ecaille', relief: 'cyl' })
    f.push({ pts: masse(11, 0.3, 2.7, 2.5, 6.7, t, 20, 0.1), mat: 'ecaille', relief: 'dome', dome: { x: 11, y: 0.3, rx: 2.7, ry: 2.5 } })
    for (const [x, y, r, ph] of [[10, -1.7, 0.5, 0.2], [10.6, 2, 0.35, 0.6], [8.4, 1.4, 0.3, 0.9]] as [number, number, number, number][]) f.push(...pustule(x, y, r, t, ph))
    const [mx, my] = [13, 0.3]
    f.push({ pts: ovale(mx, my, 1.7, 1.6, 14), mat: 'lie', relief: 'dome', dome: { x: mx, y: my, rx: 1.7, ry: 1.6 } })
    f.push({ pts: ovale(mx + 0.1, my, 1, 0.95, 12), mat: 'venin', relief: 'dome', dome: { x: mx + 0.1, y: my, rx: 1, ry: 0.95 } })
    for (let k = 0; k < 7; k++) {
      const a = (k * 2 * Math.PI) / 7 + 0.3
      const ux = Math.cos(a)
      const uy = Math.sin(a)
      f.push({ pts: [[mx + 0.1 + ux * 1.6 - uy * 0.28, my + uy * 1.55 + ux * 0.28], [mx + 0.1 + ux * 0.75, my + uy * 0.72], [mx + 0.1 + ux * 1.6 + uy * 0.28, my + uy * 1.55 - ux * 0.28]], mat: 'os', relief: 'plat' })
    }
  }
  return f
}
function pustule(x: number, y: number, r: number, t: number, phase: number): Forme[] {
  const ph = (t * 1.6 + phase) % 1
  // (deux coups rapprochés, puis un repos : boum-boum… boum-boum)
  const pouls = t === 0 ? 0 : Math.exp(-(((ph - 0.08) / 0.05) ** 2)) + 0.7 * Math.exp(-(((ph - 0.25) / 0.05) ** 2))
  const rr = r * (1 + 0.28 * pouls)
  return [
    // (le bourrelet de lie, plus mince — les petites pustules n'étaient que lui)
    { pts: ovale(x, y, r * 1.22 + 0.12, r * 1.22 + 0.12, 12), mat: 'lie', relief: 'dome', dome: { x, y, rx: r * 1.22 + 0.12, ry: r * 1.22 + 0.12 } },
    { pts: ovale(x, y, rr, rr, 12), mat: 'venin', relief: 'dome', dome: { x, y, rx: rr, ry: rr } },
  ]
}
export function formesDeLaCoque(cran: number, t = 0, motif?: MotifDuVer, noyau?: string): Forme[] {
  if (cran === 13) {
    // LE NÉANT : LE CŒUR et SES DEUX ANNEAUX (ceux de l'« Energy core ») — chaque anneau est un cercle incliné (l'un de
    // 1,15 rad, l'autre de −0,9) qui tourne autour de l'axe de la vue, l'un en 2,4 s, l'autre deux fois plus vite et dans
    // l'autre sens : vu de dessus, une ellipse qui pivote. Sa moitié de derrière passe SOUS le cœur, plus sombre, celle de
    // devant PAR-DESSUS, un peu plus claire. Devant, un petit éperon d'obsidienne, la pointe allumée : on sait où il regarde,
    // et ses coups en partent ; LA MARQUE DU JOUEUR, une bande en travers de l'éperon — À UN ENDROIT FIXE (Keko, 16/11 : les
    // deux perles qui couraient sur les anneaux, à sa couleur, « ça fait bizarre » ; retirées, et leur traînée blanche avec)
    const pouls = t === 0 ? 0 : battementDuNeant(t)
    const r = COEUR_DU_NEANT.r * (1 + 0.1 * pouls)
    const derriere: Forme[] = []
    const devant: Forme[] = []
    const ANNEAUX = [
      { r: COEUR_DU_NEANT.anneaux[0], incline: 1.15, tourne: (Math.PI * 2 * t) / 2.4 },
      { r: COEUR_DU_NEANT.anneaux[1], incline: -0.9, tourne: (-Math.PI * 4 * t) / 2.4 + 1 },
    ]
    ANNEAUX.forEach((an) => {
      const point = (a: number): [number, number, number] => {
        const x = an.r * Math.cos(a)
        const y = an.r * Math.sin(a) * Math.cos(an.incline)
        const z = an.r * Math.sin(a) * Math.sin(an.incline)
        return [x * Math.cos(an.tourne) - y * Math.sin(an.tourne), x * Math.sin(an.tourne) + y * Math.cos(an.tourne), z]
      }
      const n = 30
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2
        const a1 = ((k + 1.15) / n) * Math.PI * 2
        const [xa, ya, za] = point(a0)
        const [xb, yb, zb] = point(a1)
        const z = (za + zb) / 2
        const ton = z < 0 ? 1 : z > 0.5 * an.r ? 3 : 2 // (derrière, presque éteints ; devant, sombres aussi)
        ;(z < 0 ? derriere : devant).push({ pts: barre(xa, ya, xb, yb, 1.5), mat: 'rayonnement', relief: 'lueur', ton })
      }
    })
    // (… PLUS D'ÉPERON — Keko, 19/11 : « enlève le petit triangle, le cône posé sur le noyau du néant ; on dirait un chapeau
    // d'anniversaire, c'est moche » : ses coups partent toujours de là où était sa pointe — voir sa place d'arme)
    return [...derriere, { pts: ovale(0, 0, r, r, 28), mat: 'neant', relief: 'coeur', coeur: { x: 0, y: 0, r, t, pouls, forme: noyau } }, ...devant]
  }
  if (cran === 15) {
    // LE TESSERACT : LES SEIZE SOMMETS D'UN HYPERCUBE, tournés dans deux plans qui touchent la quatrième dimension (x-w et
    // y-w) et dans un plan ordinaire, ramenés en trois dimensions par perspective (le cube du dedans est celui qui est
    // « plus loin » en w), puis vus de dessus. Ses trente-deux arêtes sont des traits de lumière, plus sombres derrière ;
    // ses sommets, des points vifs. Le cube du dedans passe dehors et revient : il se retourne sur lui-même.
    // (LE VAISSEAU DE LUMIÈRE — Keko, 18/11 : « l'œil au milieu n'est pas très clair ; le remplacer par une boule
    // lumineuse ; le Néant fait ténèbres, le Prisme prismatique, je voudrais que le Tesseract soit le vaisseau de lumière ;
    // rendre ses formes plus lumineuses, et au milieu, un petit cœur de lumière » : AU MILIEU, UN CŒUR DE LUMIÈRE — un halo
    // de la couleur des arêtes, trois disques de plus en plus clairs jusqu'au blanc, qui battent doucement, et quatre
    // rayons en croix qui tournent lentement ; ses arêtes et ses sommets sont d'un ton plus vifs, un peu plus épais)
    // (… PUIS LA LUMIÈRE VA AU PRISME — Keko, 18/11 : « finalement, on associe la lumière au prisme ; le tesseract me plaît
    // comme ça » : il garde son cœur, son concept reste à trouver)
    const S = 3.5
    const sommets = sommetsDUnHypercube(t).map((v) => ({ ...v, x: v.x * S, y: v.y * S }))
    const derriere: Forme[] = []
    const devant: Forme[] = []
    for (const [i, j, d] of ARETES_DE_L_HYPERCUBE) {
        const [a, b] = [sommets[i], sommets[j]]
        const z = (a.z + b.z) / 2
        const ton = z < 0 ? 2 : d === 8 ? 4 : (a.w + b.w) / 2 > 0 ? 5 : 4
        ;(z < 0 ? derriere : devant).push({ pts: barre(a.x, a.y, b.x, b.y, 0.85), mat: 'spectre', relief: 'lueur', ton })
    }
    for (const v of sommets) (v.z < 0 ? derriere : devant).push({ pts: ovale(v.x, v.y, 0.6, 0.6, 8), mat: 'spectre', relief: 'lueur', ton: v.z < 0 ? 3 : 5 })
    // (le cœur : il bat doucement, ses rayons tournent)
    const bat = 0.5 + 0.5 * Math.sin(t * 3)
    const coeur: Forme[] = []
    // (… SA FORME SELON L'ARME — Keko, 19/11 : l'HYPERCUBE, le cœur rond de toujours ; le DÉ, un dé de lumière qui tourne,
    // ses points ; la SUPERPOSITION, un triangle et un hexagone posés l'un sur l'autre, qui tournent en sens contraires)
    if (noyau === 'de') {
      const a = t * 0.9
      const c = 2.3 + 0.15 * bat
      const coin = (k: number): [number, number] => [Math.cos(a + Math.PI / 4 + (k * Math.PI) / 2) * c * Math.SQRT2, Math.sin(a + Math.PI / 4 + (k * Math.PI) / 2) * c * Math.SQRT2]
      coeur.push({ pts: [0, 1, 2, 3].map(coin), mat: 'spectre', relief: 'lueur', ton: 3 })
      coeur.push({ pts: [0, 1, 2, 3].map((k): [number, number] => [coin(k)[0] * 0.8, coin(k)[1] * 0.8]), mat: 'lumiere', relief: 'lueur', ton: 4 })
      const ux = Math.cos(a)
      const uy = Math.sin(a)
      const face = Math.floor(t * 0.6) % 3
      const points: [number, number][] = face === 0 ? [[0, 0]] : face === 1 ? [[-1, -1], [1, 1], [0, 0]] : [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]
      for (const [px, py] of points) {
        const x = (px * ux - py * uy) * c * 0.48
        const y = (px * uy + py * ux) * c * 0.48
        coeur.push({ pts: ovale(x, y, 0.42, 0.42, 8), mat: 'spectre', relief: 'lueur', ton: 1 })
      }
      return [...derriere, ...coeur, ...devant]
    }
    if (noyau === 'coupe') {
      const r = 2.6 + 0.2 * bat
      const poly = (n: number, rr: number, a0: number): [number, number][] => Array.from({ length: n }, (_, k) => [Math.cos(a0 + (k * 2 * Math.PI) / n) * rr, Math.sin(a0 + (k * 2 * Math.PI) / n) * rr])
      const hexa = poly(6, r, t * 0.6)
      const tri = poly(3, r * 1.05, -t * 0.9)
      coeur.push({ pts: hexa, mat: 'spectre', relief: 'lueur', ton: 2 })
      coeur.push({ pts: tri, mat: 'lumiere', relief: 'lueur', ton: 3 })
      for (const pl of [hexa, tri])
        pl.forEach(([x0, y0], k) => {
          const [x1, y1] = pl[(k + 1) % pl.length]
          coeur.push({ pts: barre(x0, y0, x1, y1, 0.3), mat: pl === tri ? 'lumiere' : 'spectre', relief: 'lueur', ton: pl === tri ? 5 : 4 })
        })
      coeur.push({ pts: ovale(0, 0, 0.7, 0.7, 10), mat: 'lumiere', relief: 'lueur', ton: 5 })
      return [...derriere, ...coeur, ...devant]
    }
    for (let k = 0; k < 4; k++) {
      const a = t * 0.8 + (k * Math.PI) / 2
      const L = 3.1 + 0.4 * bat
      coeur.push({ pts: barre(Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.cos(a) * L, Math.sin(a) * L, 0.32), mat: 'lumiere', relief: 'lueur', ton: 4 })
    }
    const r = 2.3 + 0.25 * bat
    coeur.push({ pts: ovale(0, 0, r, r, 18), mat: 'spectre', relief: 'lueur', ton: 3 })
    coeur.push({ pts: ovale(0, 0, r * 0.74, r * 0.74, 16), mat: 'lumiere', relief: 'lueur', ton: 3 })
    coeur.push({ pts: ovale(0, 0, r * 0.5, r * 0.5, 14), mat: 'lumiere', relief: 'lueur', ton: 4 })
    coeur.push({ pts: ovale(-0.15, -0.15, r * 0.27, r * 0.27, 10), mat: 'lumiere', relief: 'lueur', ton: 5 })
    // (ENTRE LES ARÊTES — Keko, 18/11 : « le noyau semble toujours au-dessus, on ne voit jamais les lignes passer devant » :
    // posé par-dessus tout, il a été remis derrière celles de devant)
    return [...derriere, ...coeur, ...devant]
  }
  // (LE VER — à la place de la Mante, Keko, 17/11 : au repos, sans motif ; en vol, `formesDuVaisseau` le fait onduler)
  if (cran === 14) return formesDuVer(t, 0, 0, motif)
  if (cran === 12) {
    // LE PRISME, PLUS UN VAISSEAU (Keko, 17/11 : « on garde le cristal, on garde les deux espèces d'arcs qui viennent
    // emprisonner le cristal, mais on veut vraiment le rapprocher du néant — quelque chose qui ne ressemble presque même pas
    // à un vaisseau ») : LE CRISTAL AU MILIEU, un prisme à six pans qui tourne sur son axe (pointe vers l'avant : le rayon en
    // part) ; SES DEUX ARCHES, plus longues, qui partent de derrière lui et se referment devant comme une cage — elles
    // respirent ; et UNE NUÉE D'ÉCLATS qui l'orbitent, chacun sur son orbite penchée, à sa vitesse, en tournant sur lui-même,
    // reliés au cristal par un fil de lumière ; ceux de derrière passent sous la cage, plus sombres.
    const derriere: Forme[] = []
    const devant: Forme[] = []
    const fils: Forme[] = []
    const { x: cx } = CRISTAL_DU_PRISME
    const ECLATS: [number, number, number, number, number, number][] = [
      // rayon, inclinaison, orientation de l'orbite, vitesse, phase, taille
      [9.6, 1.1, 0.3, 0.55, 0, 1.8],
      [11.2, -0.8, 1.4, -0.42, 2.1, 1.5],
      [8.6, 0.5, 2.6, 0.7, 4, 1.3],
      [12.2, 1.35, -0.9, 0.33, 1.2, 1.7],
      [10.3, -1.25, 0.9, -0.6, 3.3, 1.2],
      [8.1, 0.95, -2, 0.85, 5.2, 1.1],
    ]
    for (const [r, inc, ori, vit, ph, taille] of ECLATS) {
      const a = ph + t * vit
      const ox = r * Math.cos(a)
      const oy = r * Math.sin(a) * Math.cos(inc)
      const z = r * Math.sin(a) * Math.sin(inc)
      const x = cx + ox * Math.cos(ori) - oy * Math.sin(ori)
      const y = ox * Math.sin(ori) + oy * Math.cos(ori)
      const b = t * (1.3 + vit) + ph
      const [ux, uy] = [Math.cos(b), Math.sin(b)]
      const L = taille * 1.25
      const l = taille * 0.5
      const eclat: Forme = { pts: [[x + ux * L, y + uy * L], [x - uy * l, y + ux * l], [x - ux * L * 0.8, y - uy * L * 0.8], [x + uy * l, y - ux * l]], mat: z < 0 ? 'facette' : 'quartz', relief: 'plat', penche: Math.sin(b * 0.7) }
      ;(z < 0 ? derriere : devant).push(eclat)
      // (des fils de LUMIÈRE, plus vifs — Keko, 18/11 : « le vaisseau de lumière »)
      fils.push({ pts: barre(cx, 0, x, y, 0.6), mat: 'energie', relief: 'lueur', ton: z < 0 ? 2 : 4 })
    }
    const cage: Forme[] = []
    const souffle = t === 0 ? 1 : 1 + 0.05 * Math.sin(t * 1.3)
    const arche: [number, number, number][] = [[-5.8, 1, 0.45], [-4.6, 2.6, 1.05], [-2.4, 3.8, 1.2], [0, 4.4, 1.05], [2.4, 4.2, 0.85], [4.4, 3.2, 0.6], [5.8, 2, 0.32], [6.4, 1.4, 0.15]]
    for (const sg of [-1, 1]) {
      const bord = (k: number): [number, number] => [cx + arche[k][0], sg * (arche[k][1] * souffle + arche[k][2])]
      const dedans = (k: number): [number, number] => [cx + arche[k][0], sg * (arche[k][1] * souffle - arche[k][2])]
      cage.push({ pts: [...arche.map((_, k) => bord(k)), ...arche.map((_, k) => dedans(arche.length - 1 - k))], mat: 'facette', relief: 'plat', penche: sg })
      // (son arête de quartz LUIT : un trait de lumière le long de l'arche — elle prenait la lumière, elle la fait)
      cage.push({ pts: [...arche.map(([x, y]): [number, number] => [cx + x, sg * (y * souffle + 0.25)]), ...arche.map(([x, y]): [number, number] => [cx + x, sg * (y * souffle - 0.15)]).reverse()], mat: 'quartz', relief: 'lueur', ton: 4 })
    }
    // LE CRISTAL, À LA MANIÈRE DU « ICE CRYSTAL » DE PIXELFX (Keko, 17/11 : « pour le cristal du prisme, tu peux t'inspirer
    // de ice crystal ») : un vrai cristal en trois dimensions — un prisme à six pans, une longue pointe devant (le rayon en
    // part), une plus courte derrière — couché sur son axe et qui tourne autour ; chaque face vue est peinte d'UN ton, selon
    // la lumière qu'elle prend (sombre de profil, pâle face à la lumière), un pan sur deux d'énergie ; UN CERNE sombre
    // autour de la silhouette ; DES ARÊTES pâles où deux faces se rencontrent ; UN ÉCLAT en étoile sur la face qui renvoie la
    // lumière ; et DES POUSSIÈRES DE GIVRE qui tournent autour de lui, devant et derrière.
    // (… SA FORME SELON L'ARME — Keko, 19/11 : le RAYON, le prisme à six pans de toujours ; les CRISTAUX, un diamant à
    // quatre pans, ses deux pointes égales ; la DÉSINTÉGRATION, une aiguille à trois pans, longue et fine)
    const forme = noyau === 'cristal' ? { n: 4, R: 2.3, corps: 0.15, avant: 1.9, arriere: 1.9 } : noyau === 'rail' ? { n: 3, R: 1.5, corps: 0.9, avant: 3.6, arriere: 2.2 } : { n: 6, R: 2, corps: 0.45, avant: 2.2, arriere: 1.7 }
    const cristal: Forme[] = []
    const th = t * 1.7
    const R = forme.R
    const anneau = (x: number): [number, number, number][] => Array.from({ length: forme.n }, (_, k) => [x, Math.cos(th + (k * 2 * Math.PI) / forme.n) * R, Math.sin(th + (k * 2 * Math.PI) / forme.n) * R])
    const avant = anneau(cx + R * forme.corps)
    const arriere = anneau(cx - R * forme.corps)
    const A: [number, number, number] = [cx + R * forme.avant, 0, 0]
    const Z: [number, number, number] = [cx - R * forme.arriere, 0, 0]
    const faces: { f: [number, number, number][]; mat: Matiere }[] = []
    for (let k = 0; k < forme.n; k++) {
      const j = (k + 1) % forme.n
      const mat: Matiere = k % 2 === 0 ? 'quartz' : 'energie'
      faces.push({ f: [A, avant[k], avant[j]], mat }, { f: [avant[k], arriere[k], arriere[j], avant[j]], mat }, { f: [arriere[k], Z, arriere[j]], mat })
    }
    const vues: { pts: [number, number][]; lit: number; spec: number; mat: Matiere; cx: number; cy: number }[] = []
    const DEMI_VUE = (() => {
      const v = [LUM[0], LUM[1], LUM[2] + 1]
      const n = Math.hypot(v[0], v[1], v[2])
      return v.map((c) => c / n)
    })()
    for (const { f, mat } of faces) {
      const [p0, p1, p2] = f
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]
      const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const ln = Math.hypot(n[0], n[1], n[2]) || 1
      n = n.map((c) => c / ln)
      const mx = f.reduce((s0, q) => s0 + q[0], 0) / f.length
      const my = f.reduce((s0, q) => s0 + q[1], 0) / f.length
      const mz = f.reduce((s0, q) => s0 + q[2], 0) / f.length
      if (n[0] * (mx - cx) + n[1] * my + n[2] * mz < 0) n = n.map((c) => -c)
      if (n[2] <= 0.02) continue
      const lit = Math.max(0, n[0] * LUM[0] + n[1] * LUM[1] + n[2] * LUM[2])
      const spec = Math.max(0, n[0] * DEMI_VUE[0] + n[1] * DEMI_VUE[1] + n[2] * DEMI_VUE[2])
      vues.push({ pts: f.map((q): [number, number] => [q[0], q[1]]), lit, spec, mat, cx: mx, cy: my })
    }
    // (le cerne : la silhouette, un peu plus grande, d'un ton sombre)
    const tous = vues.flatMap((vu) => vu.pts)
    const enveloppe = enveloppeDe(tous)
    const centre = enveloppe.reduce((c0, q) => [c0[0] + q[0] / enveloppe.length, c0[1] + q[1] / enveloppe.length], [0, 0])
    cristal.push({ pts: enveloppe.map(([x, y]): [number, number] => {
      const d = Math.hypot(x - centre[0], y - centre[1]) || 1
      return [x + ((x - centre[0]) / d) * 0.45, y + ((y - centre[1]) / d) * 0.45]
    }), mat: 'facette', relief: 'lueur', ton: 0 })
    for (const vu of vues) cristal.push({ pts: vu.pts, mat: vu.mat, relief: 'lueur', ton: vu.spec > 0.985 ? 5 : Math.max(1, Math.min(5, Math.round(0.6 + Math.pow(vu.lit, 2.2) * 4.6))) })
    for (const vu of vues)
      for (let i = 0; i < vu.pts.length; i++) {
        const [x0, y0] = vu.pts[i]
        const [x1, y1] = vu.pts[(i + 1) % vu.pts.length]
        cristal.push({ pts: barre(x0, y0, x1, y1, 0.32), mat: 'quartz', relief: 'lueur', ton: vu.lit > 0.75 ? 5 : vu.lit > 0.4 ? 4 : 3 })
      }
    // (l'éclat : une petite étoile sur la face qui renvoie la lumière)
    for (const vu of vues)
      if (vu.spec > 0.975) {
        const l = 0.5 + (vu.spec - 0.975) * 30
        cristal.push({ pts: barre(vu.cx - l, vu.cy, vu.cx + l, vu.cy, 0.35), mat: 'energie', relief: 'lueur', ton: 5 }, { pts: barre(vu.cx, vu.cy - l, vu.cx, vu.cy + l, 0.35), mat: 'energie', relief: 'lueur', ton: 5 })
      }
    // (les poussières de givre : elles tournent autour de son axe, vives devant, éteintes derrière)
    const givreDerriere: Forme[] = []
    const givreDevant: Forme[] = []
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + t * (1.4 + (i % 3) * 0.3)
      const rr = 3 + (i % 3) * 0.5
      const x = cx - 2 + ((i * 0.618) % 1) * 5 + Math.sin(t * 0.7 + i) * 0.4
      const y = Math.cos(a) * rr
      const z = Math.sin(a) * rr
      ;(z < 0 ? givreDerriere : givreDevant).push({ pts: ovale(x, y, z < 0 ? 0.3 : 0.38, z < 0 ? 0.3 : 0.38, 6), mat: 'energie', relief: 'lueur', ton: z < 0 ? 3 : 5 })
    }
    return [...fils, ...derriere, ...givreDerriere, ...cage, ...cristal, ...givreDevant, ...devant]
  }
  if (cran === 11) {
    // LA VOUIVRE, UNE BÊTE BUBONIQUE (… PUIS PLUS ORGANIQUE — Keko, 16/11 : « il a trop une forme de vaisseau, on veut un
    // truc plus organique ») : plus de flèche ni d'anneaux — UNE MASSE bosselée, de travers, qui respire (une bosse de plus
    // derrière, une tête renflée devant) ; des VEINES de lie qui serpentent ; des pustules de toutes tailles semées de
    // travers, qui battent
    // (… PUIS DES PUSTULES DE TAILLE TRÈS VARIABLE — Keko, 19/11 : « plus de pustules, de taille très variable » : trente,
    // de la tête d'épingle à la grosse bosse ; LA GUEULE DE LAMPROIE est partie au bout d'une tête, avec le Crachat —
    // voir `formesDeLaVouivreArmee` ; devant, la masse est close)
    const f: Forme[] = [
      { pts: masse(-5.4, -1.3, 3.8, 3.1, 4.1, t), mat: 'ecaille', relief: 'dome', dome: { x: -5.4, y: -1.3, rx: 3.8, ry: 3.1 } },
      { pts: masse(0, 0.2, 8.2, 4.9, 1.3, t), mat: 'ecaille', relief: 'dome', dome: { x: 0, y: 0.2, rx: 8.2, ry: 4.9 } },
      { pts: masse(6.4, 0.5, 3.1, 2.9, 2.2, t), mat: 'ecaille', relief: 'dome', dome: { x: 6.4, y: 0.5, rx: 3.1, ry: 2.9 } },
    ]
    // (les veines : des traits de lie qui serpentent sous la peau)
    for (const [y0, y1, ph] of [[-2.6, -1.4, 0.3], [-0.6, 0.8, 1.9], [2.2, 3, 3.1], [-3.6, -2.2, 4.4]] as [number, number, number][]) {
      let px = 5.4
      let py = y0
      for (let k = 1; k <= 6; k++) {
        const x = 5.4 - k * 2.1
        const y = y0 + ((y1 - y0) * k) / 6 + Math.sin(k * 1.7 + ph) * 0.6
        f.push({ pts: barre(px, py, x, y, 0.42), mat: 'lie', relief: 'plat' })
        px = x
        py = y
      }
    }
    // (les pustules, de travers, de toutes tailles : trois grosses, des moyennes, une poussière de petites)
    for (const [x, y, r, ph] of PUSTULES_DU_CORPS) f.push(...pustule(x, y, r, t, ph))
    return f
  }  if (cran === 10) {
    // LE KRAKEN, UN MANTEAU DE CHITINE : un corps renflé, bosselé, la tête en avant ; trois plaques de carapace sur le
    // dos, séparées par des sillons de chair ; une grappe d'YEUX de bile à l'avant ; et LES TROIS RACINES des tentacules
    // (… PUIS UNE TÊTE À MANDIBULES — Keko, 19/11)
    // (… PUIS UNE BÊTE EN DEUX CORPS, ÉPINEUSE — Keko, 19/11 : « je trouve sa forme trop ovale, ronde ; voici une
    // architecture de corps pour t'inspirer » — une bête des ruches, vue de dessus : UN ABDOMEN large à l'arrière, deux
    // sacs de chair renflés de part et d'autre d'une échine cuirassée, hérissé de GRANDES CORNES d'os recourbées vers
    // l'arrière ; UNE TAILLE étroite ; UN THORAX cuirassé, ses yeux, et devant, LA GUEULE dentée, d'où sort la tentacule
    // à aiguille ; TROIS PAIRES DE MANDIBULES en faux, recourbées vers l'avant. Ses grandes tentacules partent de
    // l'abdomen — voir `formesDuVaisseau`)
    // (une mandibule en faux : quatre maillons qui s'amincissent, de chitine, la pointe d'os)
    const faux = (pts: [number, number][], w: number): Forme[] => pts.slice(1).map(([x, y], k) => ({ pts: barre(pts[k][0], pts[k][1], x, y, w * (1 - k / (pts.length + 0.5))), mat: k === pts.length - 2 ? 'os' : 'chitine', relief: 'plat' }))
    const f: Forme[] = []
    // (… L'ABDOMEN RAPPROCHÉ DE LA TÊTE — Keko, 19/11 : « rapprocher un peu l'abdomen de la tête pour diminuer l'espace fin
    // au milieu » : ses cornes, sa carapace, ses sacs, ses côtes et son échine avancent de `AVANCE`, la taille raccourcit ;
    // les racines des tentacules et la queue suivent — voir `formesDuVaisseau`, `GABARIT_DU_KRAKEN`)
    const AVANCE = AVANCE_DE_L_ABDOMEN_DU_KRAKEN
    const abdomen: Forme[] = []
    for (const sg of [-1, 1]) {
      // (les mandibules : trois paires de faux recourbées vers l'avant, sous la tête)
      f.push(...faux([[6.4, sg * 2.2], [8.6, sg * 3.9], [10.6, sg * 3.7], [11.6, sg * 2.4]], 1))
      f.push(...faux([[5, sg * 2.9], [6.6, sg * 5.1], [8.6, sg * 5.6], [9.8, sg * 4.6]], 0.85))
      f.push(...faux([[3.4, sg * 3.2], [4.2, sg * 5.4], [5.8, sg * 6.4], [7.2, sg * 6.2]], 0.7))
    }
    // (… ET SA QUEUE — Keko, 27/11 : « un petit bout d'abdomen arrière qui viendrait remplacer les 2 tentacules arrière » :
    // un segment plus étroit qui s'effile derrière l'abdomen, sous lui, sa chair entre deux côtes, l'échine qui continue)
    abdomen.push({ pts: [[-8.2, -2.5], [-9.6, -2.7], [-11.2, -2.3], [-12.6, -1.4], [-13.4, 0], [-12.6, 1.4], [-11.2, 2.3], [-9.6, 2.7], [-8.2, 2.5]], mat: 'chitine', relief: 'cyl' })
    abdomen.push({ pts: ovale(-10.7, 0, 1.9, 1.35, 16), mat: 'chair', relief: 'dome', dome: { x: -10.7, y: 0, rx: 1.9, ry: 1.35 } })
    for (const [x, w] of [[-10, 2.6], [-11.7, 1.9]] as [number, number][]) abdomen.push({ pts: [[x + 0.3, -w], [x + 0.6, -w * 0.45], [x + 0.7, 0], [x + 0.6, w * 0.45], [x + 0.3, w], [x - 0.3, w * 0.95], [x + 0.05, w * 0.45], [x + 0.15, 0], [x + 0.05, -w * 0.45], [x - 0.3, -w * 0.95]], mat: 'chitine', relief: 'plat' })
    for (const [x, k] of [[-9.6, 0.8], [-11, 0.65], [-12.3, 0.5]] as [number, number][]) abdomen.push({ pts: [[x + 0.7 * k, 0], [x - 0.3 * k, -1.35 * k], [x - 1.1 * k, -1.15 * k], [x - 0.5 * k, 0], [x - 1.1 * k, 1.15 * k], [x - 0.3 * k, 1.35 * k]], mat: 'graphite', relief: 'plat' })
    // L'ABDOMEN : sa carapace, ses deux sacs de chair, l'échine cuirassée qui le partage, les pustules de bile des sacs
    abdomen.push({ pts: [[-1.2, -2.2], [-2.6, -4.3], [-4.4, -5.3], [-6.6, -5], [-8.4, -3.4], [-9.4, -1.2], [-9.4, 1.2], [-8.4, 3.4], [-6.6, 5], [-4.4, 5.3], [-2.6, 4.3], [-1.2, 2.2]], mat: 'chitine', relief: 'cyl' })
    // (… DES SACS ALLONGÉS, BARRÉS DE CÔTES — mesuré à la capture : deux dômes ronds côte à côte, ça ne se lisait pas
    // comme une bête ; comme sur l'image de Keko, des côtes de chitine les recoupent en lobes)
    for (const sg of [-1, 1]) {
      abdomen.push({ pts: ovale(-5.2, sg * 3.1, 3.4, 1.55, 18), mat: 'chair', relief: 'dome', dome: { x: -5.2, y: sg * 3.1, rx: 3.4, ry: 1.55 } })
      for (const [x, y, r] of [[-4.1, sg * 3.4, 0.35], [-5.9, sg * 2.8, 0.3], [-7.2, sg * 3.1, 0.28]] as [number, number, number][]) abdomen.push({ pts: ovale(x, y, r, r, 8), mat: 'bile', relief: 'dome', dome: { x, y, rx: r, ry: r } })
    }
    for (const x of [-3.2, -5, -6.8]) abdomen.push({ pts: [[x + 0.4, -5], [x + 0.9, -2.4], [x + 1, 0], [x + 0.9, 2.4], [x + 0.4, 5], [x - 0.35, 4.9], [x + 0.15, 2.4], [x + 0.25, 0], [x + 0.15, -2.4], [x - 0.35, -4.9]], mat: 'chitine', relief: 'plat' })
    for (const x of [-1.8, -3.3, -4.8, -6.3, -7.8]) abdomen.push({ pts: [[x + 0.7, 0], [x - 0.3, -1.35], [x - 1.1, -1.15], [x - 0.5, 0], [x - 1.1, 1.15], [x - 0.3, 1.35]], mat: 'graphite', relief: 'plat' })
    // (… PUIS SANS SES CORNES — Keko, 19/11 : « enlève les petits pics beiges de l'abdomen ; avec les tentacules, ça fait un
    // peu trop » : ses trois paires de cornes d'os, celle de la pointe et les deux épines de la taille sont parties)
    // LA TAILLE : un étranglement de chitine, une petite épine de chaque côté
    f.push({ pts: [[1.2, -1.9], [0.4, -2.2], [0.4, 2.2], [1.2, 1.9]], mat: 'chitine', relief: 'cyl' })
    // LE THORAX : sa carapace, un bouclier cuirassé, deux paires d'yeux de bile
    f.push({ pts: [[7.6, -1.5], [6.4, -2.9], [3.8, -3.5], [1, -2.7], [0.6, 0], [1, 2.7], [3.8, 3.5], [6.4, 2.9], [7.6, 1.5]], mat: 'chitine', relief: 'cyl' })
    // (… DEUX SILLONS DE CHAIR et deux épines sur l'échine — un bouclier gris, d'une pièce, y faisait un œuf)
    for (const x of [2.4, 4.4]) f.push({ pts: [[x + 0.3, -3.2], [x - 0.4, -1.6], [x - 0.6, 0], [x - 0.4, 1.6], [x + 0.3, 3.2], [x - 0.2, 3.3], [x - 1, 1.6], [x - 1.2, 0], [x - 1, -1.6], [x - 0.2, -3.3]], mat: 'chair', relief: 'plat' })
    for (const x of [1.8, 3.8]) f.push({ pts: [[x + 1, 0], [x - 0.5, -0.5], [x - 0.2, 0], [x - 0.5, 0.5]], mat: 'os', relief: 'plat' })
    for (const sg of [-1, 1]) for (const [x, y, r] of [[5.9, sg * 2.2, 0.5], [4.8, sg * 2.8, 0.38]] as [number, number, number][]) f.push({ pts: ovale(x, y, r, r, 10), mat: 'bile', relief: 'dome', dome: { x, y, rx: r, ry: r } })
    // (… L'ABDOMEN PAR-DESSUS LE BAS DE LA TÊTE — Keko, 19/11 : « remonte encore l'abdomen pour qu'il aille jusqu'à cacher
    // la partie basse de la tête ; l'impression que l'abdomen est au-dessus, un peu plus gros, et le couvre un peu ; on
    // réduit aussi la hauteur du vaisseau » : il avance de 3,4 et se peint après le thorax, dont il couvre l'arrière)
    f.push(...decaler(abdomen, AVANCE, 0))
    // LA GUEULE : un trou sombre bordé de crocs, la tentacule à aiguille y prend racine
    for (const [x, y] of ANCRES_DU_KRAKEN) {
      f.push({ pts: ovale(x + 0.5, y, 1.1, 1.4, 12), mat: 'suie', relief: 'plat' })
      f.push({ pts: ovale(x + 0.3, y, 0.6, 0.6, 8), mat: 'chair', relief: 'dome', dome: { x: x + 0.3, y, rx: 0.6, ry: 0.6 } })
      for (const sg of [-1, 1]) for (const dy of [0.5, 1.1]) f.push({ pts: [[x + 1.5, sg * dy], [x + 0.9, sg * (dy + 0.3)], [x + 0.9, sg * (dy - 0.3)]], mat: 'os', relief: 'plat' })
    }
    return f
  }
  if (cran === 9) {
    // LE PULSAR, UNE CARAPACE D'OBSIDIENNE : un corps fuselé, le CŒUR DE PLASMA au milieu dans sa bague, deux évents qui
    // luisent sur l'échine ; au nez, DEUX CORNES DE DÉCHARGE mauves, une étincelle de plasma au bout de chacune
    // (… PUIS UN SCEAU ARCANIQUE — Keko, 19/11 : « qu'il évoque un peu plus les arcanes et la magie ; là, il a une structure
    // qui ressemble beaucoup au chasseur » : plus de fuselage ni de nageoires — UNE ÉTOILE À SIX BRANCHES d'obsidienne, deux
    // triangles croisés, cernée d'un fin hexagone mauve ; au milieu, son CŒUR DE PLASMA dans sa bague, un losange mauve
    // derrière ; une rune luit au bout de chaque branche ; au nez, les DEUX CORNES en croissant, entre lesquelles l'orbe se
    // forme ; autour de lui, LE CERCLE DE RUNES qui tourne — voir `formesDesAiles`)
    const f: Forme[] = []
    // (… UNE ÉTOILE À QUATRE GRANDES POINTES, PAS SIX — Keko, 19/11 : « ça fait un peu penser à une étoile de David ; je
    // voudrais quelque chose de politiquement neutre » : une étincelle d'arcane, quatre grandes pointes — devant, derrière,
    // les flancs — et quatre petites entre elles, cernée d'un fin cercle mauve ; une rune au bout des grandes)
    const etoile: [number, number][] = []
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8
      // (… LARGES À LA BASE — mesuré à la capture : fines, les quatre grandes pointes faisaient une croix ; une rose des vents)
      const r = k % 4 === 0 ? 6.6 : k % 4 === 2 ? 4.4 : 2.7
      etoile.push([Math.cos(a) * r, Math.sin(a) * r])
    }
    for (const sg of [-1, 1]) {
      f.push({ pts: [[3.4, sg * 2.4], [6.2, sg * 3.1], [8.6, sg * 2.5], [9.9, sg * 1], [8.7, sg * 1.5], [6.4, sg * 2], [4, sg * 1.5]], mat: 'mauve', relief: 'plat', penche: sg })
      f.push({ pts: ovale(9.6, sg * 1.05, 0.5, 0.5, 8), mat: 'plasma', relief: 'dome', dome: { x: 9.6, y: sg * 1.05, rx: 0.5, ry: 0.5 } })
    }
    f.push({ pts: etoile, mat: 'obsidienne', relief: 'plat' })
    // (le fin cercle mauve, à mi-pointes)
    for (let k = 0; k < 16; k++) {
      const a0 = (k * Math.PI) / 8 + 0.08
      const a1 = ((k + 1) * Math.PI) / 8 - 0.08
      f.push({ pts: barre(Math.cos(a0) * 3.3, Math.sin(a0) * 3.3, Math.cos(a1) * 3.3, Math.sin(a1) * 3.3, 0.26), mat: 'mauve', relief: 'plat' })
    }
    // (une rune au bout de chaque grande pointe : un trait et sa barre, qui luisent)
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      const [ux, uy] = [Math.cos(a), Math.sin(a)]
      f.push({ pts: barre(ux * 4.3, uy * 4.3, ux * 5.6, uy * 5.6, 0.22), mat: 'plasma', relief: 'lueur', ton: 4 })
      f.push({ pts: barre(ux * 4.9 - uy * 0.45, uy * 4.9 + ux * 0.45, ux * 4.9 + uy * 0.45, uy * 4.9 - ux * 0.45, 0.2), mat: 'plasma', relief: 'lueur', ton: 4 })
    }
    f.push({ pts: [[1.9, 1.9], [1.9, -1.9], [-1.9, -1.9], [-1.9, 1.9]], mat: 'mauve', relief: 'plat' })
    f.push({ pts: ovale(0, 0, 2.3, 2.3, 18), mat: 'metal', relief: 'dome', dome: { x: 0, y: 0, rx: 2.3, ry: 2.3 } })
    f.push({ pts: ovale(0, 0, 1.75, 1.75, 16), mat: 'plasma', relief: 'dome', dome: { x: 0, y: 0, rx: 1.75, ry: 1.75 } })
    return f
  }
  if (cran === 8) {
    // LE FRIMAS, UNE CARAPACE D'AILLEURS : un corps en goutte, la pointe en avant ; trois chevrons de carapace sur le dos,
    // comme les anneaux d'un insecte ; un CŒUR de glace au milieu ; un ŒIL fendu à la proue, de glace aussi
    // (sa couleur à lui : une carapace de nacre, des chevrons et des croissants d'indigo, la glace ; le bout des cornes est
    // la marque du joueur)
    const f: Forme[] = [{ pts: [[7.6, 0], [5.6, -1.5], [2.6, -2.7], [-1, -3.3], [-4, -3.1], [-6.2, -2], [-7.1, 0], [-6.2, 2], [-4, 3.1], [-1, 3.3], [2.6, 2.7], [5.6, 1.5]], mat: 'nacre', relief: 'cyl' }]
    for (const x of [-2.4, -4.2, -6]) f.push({ pts: [[x + 0.9, 0], [x - 0.3, -2.1 + (x + 6) * 0.15], [x - 1.1, -2 + (x + 6) * 0.15], [x - 0.1, 0], [x - 1.1, 2 - (x + 6) * 0.15], [x - 0.3, 2.1 - (x + 6) * 0.15]], mat: 'indigo', relief: 'plat' })
    f.push({ pts: ovale(0.2, 0, 1.6, 1.6, 14), mat: 'glace', relief: 'dome', dome: { x: 0.2, y: 0, rx: 1.6, ry: 1.6 } })
    f.push({ pts: [[5.8, 0], [4.6, -0.8], [3, -0.6], [2.6, 0], [3, 0.6], [4.6, 0.8]], mat: 'glace', relief: 'dome', dome: { x: 4.2, y: 0, rx: 1.7, ry: 0.8 } })
    return f
  }
  if (cran === 7) {
    // L'INGÉNIEUR, UN CAISSON (Keko, 15/11 : « mécanique, carré ») : une coque rectangulaire aux coins coupés ; une cabine
    // carrée vitrée à la proue ; la SOUTE À TOURELLES sur le dos, trois modules carrés rangés ; des plaques boulonnées
    // (sa couleur à lui : un caisson kaki, des caissons latéraux de graphite ; les voyants des modules sont la marque)
    const f: Forme[] = [{ pts: [[7.4, -3.4], [6.4, -4.4], [-6.4, -4.4], [-7.4, -3.4], [-7.4, 3.4], [-6.4, 4.4], [6.4, 4.4], [7.4, 3.4]], mat: 'kaki', relief: 'cyl' }]
    // (… PLUS DE DÉTAILS — Keko, 19/11 : « les trois vaisseaux humains manquent de détails comparés au Kraken ; ils ont l'air
    // plus minimalistes, moins travaillés » : un PARE-CHOCS d'acier à la proue, deux PHARES d'ambre, le cadre de la cabine
    // et son montant, une rangée de RIVETS le long de chaque bord, deux CHEMINÉES à la poupe)
    f.push({ pts: [[8, -2.9], [7.4, -3.4], [7.4, 3.4], [8, 2.9]], mat: 'acier', relief: 'cyl' })
    for (const sg of [-1, 1]) f.push({ pts: ovale(7.1, sg * 2.6, 0.5, 0.5, 8), mat: 'ambre', relief: 'dome', dome: { x: 7.1, y: sg * 2.6, rx: 0.5, ry: 0.5 } })
    f.push({ pts: [[6.6, -2], [4, -2], [4, 2], [6.6, 2]], mat: 'acier', relief: 'plat' })
    f.push({ pts: [[6.2, -1.5], [4.4, -1.5], [4.4, 1.5], [6.2, 1.5]], mat: 'verre', relief: 'plat' })
    f.push({ pts: barre(5.3, -1.5, 5.3, 1.5, 0.16), mat: 'acier', relief: 'plat' })
    for (const sg of [-1, 1]) for (const x of [3.2, 1, -1.2, -3.4, -5.6]) f.push({ pts: ovale(x, sg * 3.75, 0.24, 0.24, 6), mat: 'acier', relief: 'dome', dome: { x, y: sg * 3.75, rx: 0.24, ry: 0.24 } })
    f.push({ pts: [[2.6, -3], [-6, -3], [-6, 3], [2.6, 3]], mat: 'metal', relief: 'plat' })
    for (const sg of [-1, 1]) {
      f.push({ pts: ovale(-6.7, sg * 2, 0.75, 0.75, 10), mat: 'acier', relief: 'dome', dome: { x: -6.7, y: sg * 2, rx: 0.75, ry: 0.75 } })
      f.push({ pts: ovale(-6.7, sg * 2, 0.42, 0.42, 8), mat: 'suie', relief: 'plat' })
    }
    // (… LA SOUTE À TOURELLES QUITTE LA COQUE — Keko, 18/11 : « on doit toujours changer visuellement l'arme à chaque fois
    // qu'on change d'arme sur un vaisseau » : elle restait sur le dos avec la scie et le fléau ; c'est l'arme des tourelles
    // qui porte maintenant son lance-tourelles, voir `formesDeLArme`)
    for (const [x, y] of [[6.6, -3.6], [6.6, 3.6], [-6.6, -3.6], [-6.6, 3.6]]) f.push({ pts: [[x + 0.4, y - 0.4], [x - 0.4, y - 0.4], [x - 0.4, y + 0.4], [x + 0.4, y + 0.4]], mat: 'metal', relief: 'plat' })
    return f
  }
  if (cran === 6) {
    // LA SENTINELLE, UNE SOUCOUPE (Keko, 15/11) : un disque, SANS AVANT NI ARRIÈRE — un dôme vitré au centre, huit
    // rivets en couronne, trois BERCEAUX de drone (vides : les drones sont dehors) répartis sur le dessus, des feux
    // verts entre eux ; les huit tuyères sont tout autour (voir `formesDeLaTuyereOmni`)
    // (sa couleur à elle : un disque de perle dans un anneau de sarcelle ; ses trois feux sont la marque du joueur)
    const f: Forme[] = [{ pts: ovale(0, 0, 6.8, 6.8, 28), mat: 'perle', relief: 'cyl' }]
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4
      f.push({ pts: ovale(Math.cos(a) * 5.6, Math.sin(a) * 5.6, 0.45, 0.45, 8), mat: 'metal', relief: 'dome', dome: { x: Math.cos(a) * 5.6, y: Math.sin(a) * 5.6, rx: 0.45, ry: 0.45 } })
    }
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3
      const x = Math.cos(a) * 3.9
      const y = Math.sin(a) * 3.9
      f.push({ pts: ovale(x, y, 1.4, 1.4, 12), mat: 'metal', relief: 'dome', dome: { x, y, rx: 1.4, ry: 1.4 } })
      const b = a + Math.PI / 3
      f.push({ pts: ovale(Math.cos(b) * 3.9, Math.sin(b) * 3.9, 0.75, 0.75, 8), mat: 'marque', relief: 'dome', dome: { x: Math.cos(b) * 3.9, y: Math.sin(b) * 3.9, rx: 0.75, ry: 0.75 } })
    }
    f.push({ pts: ovale(0, 0, 2.3, 2.3, 18), mat: 'verre', relief: 'dome', dome: { x: 0, y: 0, rx: 2.3, ry: 2.3 } })
    return f
  }
  if (cran === 5) {
    // LA SALAMANDRE, UNE AUTRE SILHOUETTE (Keko, 15/11 : « changer légèrement la forme, la rendre plus distinguable du
    // chasseur ») : pas une fléchette — un corps rond et trapu, le nez court et camus, une échine d'acier ; ses
    // réservoirs sont ses nacelles, de part et d'autre (voir `formesDesAiles`) ; la verrière en avant
    // (sa couleur à elle : de la suie, l'échine d'acier, des pylônes de cuivre, la verrière d'ambre)
    const f: Forme[] = [{ pts: [[6.5, 0], [5.8, -2.6], [3.5, -4.2], [-1, -4.7], [-6, -4.5], [-8.4, -3], [-8.9, 0], [-8.4, 3], [-6, 4.5], [-1, 4.7], [3.5, 4.2], [5.8, 2.6]], mat: 'suie', relief: 'cyl' }]
    // (… PLUS DE DÉTAILS — Keko, 19/11 : les vaisseaux humains manquaient de détails comparés au Kraken : des GRILLES DE
    // CHALEUR sur les flancs, une rangée de RIVETS le long du bord, une troisième membrure sur l'échine, ses rivets, le
    // CADRE de la verrière et son montant, deux ÉCHAPPEMENTS à la poupe)
    for (const sg of [-1, 1]) {
      f.push({ pts: [[-3.9, sg * 1.9], [-7.1, sg * 1.9], [-7.1, sg * 3.9], [-3.9, sg * 3.9]], mat: 'acier', relief: 'plat', penche: sg })
      for (const x of [-4.6, -5.5, -6.4]) f.push({ pts: barre(x, sg * 2.3, x, sg * 3.5, 0.34), mat: 'graphite', relief: 'plat' })
      for (const [x, y] of [[3.6, 3.6], [1.4, 4.1], [-0.8, 4.2], [-3, 4.1], [-7.4, 3.2]] as [number, number][]) f.push({ pts: ovale(x, sg * y, 0.24, 0.24, 6), mat: 'metal', relief: 'dome', dome: { x, y: sg * y, rx: 0.24, ry: 0.24 } })
      f.push({ pts: ovale(-8.3, sg * 1.9, 0.6, 0.6, 8), mat: 'metal', relief: 'dome', dome: { x: -8.3, y: sg * 1.9, rx: 0.6, ry: 0.6 } })
      f.push({ pts: ovale(-8.3, sg * 1.9, 0.32, 0.32, 6), mat: 'suie', relief: 'plat' })
    }
    f.push({ pts: [[0.5, -1], [-7, -1.3], [-7, 1.3], [0.5, 1]], mat: 'acier', relief: 'plat' })
    for (const x of [-2.2, -4.6, -6.6]) f.push({ pts: [[x + 0.4, -1.5], [x - 0.4, -1.5], [x - 0.4, 1.5], [x + 0.4, 1.5]], mat: 'metal', relief: 'plat' })
    for (const x of [-1.1, -3.4, -5.6]) for (const y of [-0.75, 0.75]) f.push({ pts: ovale(x, y, 0.2, 0.2, 6), mat: 'metal', relief: 'dome', dome: { x, y, rx: 0.2, ry: 0.2 } })
    f.push({ pts: ovale(2.3, 0, 2.6, 1.9, 18), mat: 'acier', relief: 'dome', dome: { x: 2.3, y: 0, rx: 2.6, ry: 1.9 } })
    f.push({ pts: ovale(2.4, 0, 2.3, 1.6, 18), mat: 'ambre', relief: 'dome', dome: { x: 2.4, y: 0, rx: 2.3, ry: 1.6 } })
    f.push({ pts: barre(1.7, -1.5, 1.7, 1.5, 0.16), mat: 'acier', relief: 'plat' })
    return f
  }
  if (cran === 4) {
    // LE CUIRASSÉ : une longue coque d'acier riveté — la proue en coin, les flancs droits, la poupe carrée —, deux
    // plaques de blindage le long des flancs, une échine de superstructure à membrures, la tour de la passerelle
    // vitrée vers l'avant, deux émetteurs de bouclier à la poupe ; et SES EMPLACEMENTS, vides ou non : huit socles de
    // tourelle sur les ponts latéraux, quatre socles d'outil sur l'échine
    const f: Forme[] = [{ pts: [[38, 0], [31, -5], [20, -9.5], [4, -11.5], [-20, -11.5], [-30, -9.5], [-33, -6.5], [-33, 6.5], [-30, 9.5], [-20, 11.5], [4, 11.5], [20, 9.5], [31, 5]], mat: 'blinde', relief: 'cyl' }]
    for (const sg of [-1, 1]) f.push({ pts: [[18, sg * 6.4], [-24, sg * 7.4], [-24, sg * 10.6], [18, sg * 8.6]], mat: 'blinde', relief: 'plat', penche: sg })
    f.push({ pts: [[15, -3.8], [-19, -4.6], [-22, -3], [-22, 3], [-19, 4.6], [15, 3.8]], mat: 'acier', relief: 'cyl' })
    for (const x of [6.5, -2.5, -11.5, -20]) f.push({ pts: [[x, -4.2], [x - 1, -4.2], [x - 1, 4.2], [x, 4.2]], mat: 'metal', relief: 'plat' })
    for (const pl of OUTILS_DU_CUIRASSE) {
      f.push({ pts: ovale(pl.x, pl.y, 3.3, 3.3, 16), mat: 'metal', relief: 'dome', dome: { x: pl.x, y: pl.y, rx: 3.3, ry: 3.3 } })
      f.push({ pts: ovale(pl.x, pl.y, 2.3, 2.3, 14), mat: 'blinde', relief: 'dome', dome: { x: pl.x, y: pl.y, rx: 2.3, ry: 2.3 } })
    }
    for (const sg of [-1, 1]) f.push({ pts: ovale(-27, sg * 5, 1.6, 1.6, 12), mat: 'emeraude', relief: 'dome', dome: { x: -27, y: sg * 5, rx: 1.6, ry: 1.6 } })
    f.push({ pts: ovale(24, 0, 5.8, 4, 18), mat: 'acier', relief: 'dome', dome: { x: 24, y: 0, rx: 5.8, ry: 4 } })
    f.push({ pts: ovale(25, 0, 4.2, 2.6, 18), mat: 'verre', relief: 'dome', dome: { x: 25, y: 0, rx: 4.2, ry: 2.6 } })
    return f
  }
  const mat: Matiere = cran === 2 ? 'blinde' : 'coque'
  const fuseau: [number, number][] =
    cran === 2
      ? [[8.5, 0], [6.2, -1.9], [3, -3.5], [-3, -4.6], [-6.2, -4.6], [-7.6, -2.8], [-7.6, 2.8], [-6.2, 4.6], [-3, 4.6], [3, 3.5], [6.2, 1.9]]
      : cran === 3
        ? [[9.6, 0], [6.4, -1.7], [2.4, -3.1], [-2.8, -3.8], [-6, -3.5], [-7.2, -2.1], [-7.2, 2.1], [-6, 3.5], [-2.8, 3.8], [2.4, 3.1], [6.4, 1.7]]
        : [[9, 0], [6.2, -1.6], [3, -3], [-2, -3.8], [-5, -4], [-7, -2.4], [-7, 2.4], [-5, 4], [-2, 3.8], [3, 3], [6.2, 1.6]]
  const f: Forme[] = [{ pts: fuseau, mat, relief: 'cyl' }]
  if (cran === 2) {
    // deux plaques de blindage rivetées sur les flancs
    for (const s of [-1, 1]) f.push({ pts: [[2, s * 2.2], [-4.5, s * 2.8], [-4.5, s * 4.1], [2, s * 3.1]], mat: 'blinde', relief: 'plat', penche: s })
  }
  if (cran === 3) {
    // les émetteurs du bouclier, deux pastilles vertes de part et d'autre
    for (const s of [-1, 1]) f.push({ pts: ovale(-3.4, s * 2.7, 0.9, 0.9, 10), mat: 'emeraude', relief: 'dome', dome: { x: -3.4, y: s * 2.7, rx: 0.9, ry: 0.9 } })
  }
  // (… LE CHASSEUR PLUS DÉTAILLÉ — Keko, 19/11 : « les trois vaisseaux humains manquent de détails comparés au Kraken » : un
  // CÔNE DE NEZ sombre, deux ENTRÉES D'AIR de part et d'autre de la verrière, deux JOINTS de panneaux en travers, une
  // ARÊTE dorsale d'acier, des OUÏES à la poupe, le CADRE de la verrière et son montant)
  if (cran === 1) {
    f.push({ pts: [[9, 0], [7.7, -0.8], [7.3, 0], [7.7, 0.8]], mat: 'graphite', relief: 'plat' })
    for (const sg of [-1, 1]) {
      f.push({ pts: [[2.6, sg * 1.9], [-1.4, sg * 3.05], [-1.4, sg * 3.85], [1.9, sg * 2.75]], mat: 'suie', relief: 'plat' })
      for (const x of [-5, -5.7, -6.4]) f.push({ pts: barre(x, sg * 1.6, x, sg * 3, 0.32), mat: 'graphite', relief: 'plat' })
    }
    for (const x of [-2.4, -4.3]) f.push({ pts: barre(x, -3.85, x, 3.85, 0.24), mat: 'graphite', relief: 'plat' })
    f.push({ pts: [[0.8, 0], [-0.3, -0.75], [-6.8, -0.85], [-6.8, 0.85], [-0.3, 0.75]], mat: 'graphite', relief: 'plat' })
    f.push({ pts: [[0.4, 0], [-0.4, -0.3], [-6.6, -0.32], [-6.6, 0.32], [-0.4, 0.3]], mat: 'acier', relief: 'cyl' })
    f.push({ pts: ovale(3.3, 0, 2.85, 1.85, 18), mat: 'acier', relief: 'dome', dome: { x: 3.3, y: 0, rx: 2.85, ry: 1.85 } })
  }
  f.push({ pts: ovale(3.4, 0, 2.5, 1.55, 18), mat: 'verre', relief: 'dome', dome: { x: 3.4, y: 0, rx: 2.5, ry: 1.55 } })
  if (cran === 1) f.push({ pts: barre(2.7, -1.45, 2.7, 1.45, 0.15), mat: 'acier', relief: 'plat' })
  return f
}
/** LES AILES, deux plaques penchées, le bout rouge — le cuirassé, lui, a deux longs bords d'armement. */
/**
 * UN CROISSANT DU FRIMAS (côté `sg`) : une corne courbe qui part de la queue, s'écarte du corps et se referme devant le
 * nez, épaisse au milieu, effilée aux deux bouts — et trois épines de cristal sur son bord extérieur.
 */
function formesDuCroissant(sg: number): Forme[] {
  const R = 8.6
  const cx = -0.5
  const d0 = 25
  const d1 = 160
  const ext: [number, number][] = []
  const int: [number, number][] = []
  for (let d = d0; d <= d1; d += 9) {
    const a = (d * Math.PI) / 180
    const w = 0.2 + 2.3 * Math.sin((Math.PI * (d - d0)) / (d1 - d0))
    ext.push([cx + Math.cos(a) * R, sg * Math.sin(a) * R])
    int.unshift([cx + Math.cos(a) * (R - w), sg * Math.sin(a) * (R - w)])
  }
  const f: Forme[] = [{ pts: [...ext, ...int], mat: 'indigo', relief: 'plat', penche: sg }]
  // (DEUX NERVURES FINES ET COURBES le tiennent au corps — une barre droite faisait trop « humain »)
  f.push({ pts: [[1.4, sg * 2.6], [0.9, sg * 4.4], [-0.2, sg * 6.9], [-1.3, sg * 6.9], [-0.3, sg * 4.4], [0.2, sg * 2.8]], mat: 'nacre', relief: 'plat', penche: sg })
  f.push({ pts: [[-3.6, sg * 3], [-4.6, sg * 4.2], [-5.8, sg * 5.6], [-6.7, sg * 5.3], [-5.4, sg * 3.9], [-4.6, sg * 2.8]], mat: 'nacre', relief: 'plat', penche: sg })
  for (const d of [62, 95, 128]) {
    const a = (d * Math.PI) / 180
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const b0 = [cx + Math.cos(a - 0.09) * (R - 0.3), sg * Math.sin(a - 0.09) * (R - 0.3)] as [number, number]
    const b1 = [cx + Math.cos(a + 0.09) * (R - 0.3), sg * Math.sin(a + 0.09) * (R - 0.3)] as [number, number]
    const pointe = [cx + ux * (R + 1.9), sg * uy * (R + 1.9)] as [number, number]
    f.push({ pts: [b0, pointe, b1], mat: 'glace', relief: 'plat', penche: sg })
  }
  // (le bout de la corne, devant : une goutte de glace)
  const at = (d0 * Math.PI) / 180
  f.push({ pts: ovale(cx + Math.cos(at) * (R - 0.4), sg * Math.sin(at) * (R - 0.4), 0.85, 0.85, 8), mat: 'marque', relief: 'dome', dome: { x: cx + Math.cos(at) * (R - 0.4), y: sg * Math.sin(at) * (R - 0.4), rx: 0.85, ry: 0.85 } })
  return f
}
export function formesDesAiles(coque = 1, t = 0): Forme[] {
  const f: Forme[] = []
  // (le néant n'a pas d'ailes : ses anneaux sont sa coque)
  if (coque === 13) return f
  // (le prisme n'a plus d'ailes — Keko, 17/11 : ses éclats l'orbitent ; ni la mante — ses ailes battent, voir
  // `formesDuVaisseau` — ni le tesseract)
  if (coque === 12 || coque === 14 || coque === 15) return f
  // (ni le kraken : ses nageoires sont devenues des tentacules — Keko, 19/11, voir `formesDuVaisseau`)
  if (coque === 10) return f
  if (coque === 11) {
    // (la vouivre : plus de membranes — TROIS SACS À VENIN qui pendent de travers, de tailles différentes, chacun sur un
    // bourrelet de lie, qui gonflent lentement et portent des pustules ; une glande au bout de deux d'entre eux, à la
    // marque du joueur)
    // (… PUIS DEUX PUSTULES PROPULSIVES À LEUR PLACE — Keko, 19/11 : « que sa propulsion se fasse sur deux pustules latérales
    // qui cracheraient du gaz » : une grosse pustule par flanc, sur un bourrelet de lie, qui gonfle, une petite pustule
    // dessus ; à l'arrière et vers le dehors, L'ORIFICE sombre d'où sort le gaz, bordé de lie)
    PUSTULES_DE_LA_VOUIVRE.forEach(([x, y], k) => {
      const sg = Math.sign(y)
      const gonfle = t === 0 ? 1 : 1 + 0.08 * Math.sin(t * 3.4 + k * 1.3)
      f.push({ pts: masse(x, y, 3, 2.3, 1.7 + k, t), mat: 'lie', relief: 'dome', dome: { x, y, rx: 3, ry: 2.3 } })
      f.push({ pts: masse(x, y + sg * 0.15, 2.4 * gonfle, 1.75 * gonfle, 2.9 + k, t, 18, 0.1), mat: 'venin', relief: 'dome', dome: { x, y, rx: 2.4 * gonfle, ry: 1.75 * gonfle } })
      f.push(...pustule(x + 0.9, y - sg * 0.5, 0.5, t, k * 0.4))
      const [ox, oy] = [x - 1.5, y + sg * 0.6]
      f.push({ pts: ovale(ox, oy, 0.95, 0.85, 10), mat: 'lie', relief: 'dome', dome: { x: ox, y: oy, rx: 0.95, ry: 0.85 } })
      f.push({ pts: ovale(ox - 0.15, oy + sg * 0.1, 0.5, 0.45, 8), mat: 'suie', relief: 'plat' })
    })
    for (const [x, y] of PUSTULES_DE_LA_VOUIVRE) f.push({ pts: ovale(x + 1.6, y + Math.sign(y) * 0.9, 0.6, 0.6, 8), mat: 'marque', relief: 'dome', dome: { x: x + 1.6, y: y + Math.sign(y) * 0.9, rx: 0.6, ry: 0.6 } })
    return f
  }  if (coque === 10) {
    // (le kraken : deux NAGEOIRES DE CHAIR, ourlées d'épines d'os ; une glande sur chacune, à la marque du joueur)
    for (const sg of [-1, 1]) {
      f.push({ pts: [[3.4, sg * 3.6], [1.2, sg * 6], [-1.8, sg * 7.8], [-4.6, sg * 8.2], [-6.4, sg * 6.8], [-6.2, sg * 4.8], [-4.2, sg * 4.6]], mat: 'chair', relief: 'plat', penche: sg })
      for (const [x, y] of [[1, 6], [-2, 7.7], [-5, 8]] as [number, number][]) f.push({ pts: [[x + 0.7, sg * (y - 0.3)], [x - 0.2, sg * (y + 1.6)], [x - 0.6, sg * (y - 0.1)]], mat: 'os', relief: 'plat' })
      f.push({ pts: ovale(-2.6, sg * 6.1, 0.85, 0.85, 10), mat: 'marque', relief: 'dome', dome: { x: -2.6, y: sg * 6.1, rx: 0.85, ry: 0.85 } })
    }
    return f
  }
  if (coque === 9) {
    // (le pulsar : deux grandes NAGEOIRES de raie, mauves…)
    // (… PUIS LE CERCLE DE RUNES — Keko, 19/11 : « qu'il évoque les arcanes et la magie » : un anneau mauve, coupé de six
    // runes de plasma qui luisent, qui TOURNE lentement autour de lui ; une marque à la rune de tête)
    const rot = t * 0.35
    const R0 = 7.6
    // (… QUATRE RUNES, PAS SIX — Keko, 19/11 : rien qui rappelle l'étoile à six branches)
    for (let k = 0; k < 4; k++) {
      const base = rot + Math.PI / 4 + (k * Math.PI) / 2
      // (l'arc entre deux runes, en cinq segments)
      for (let j = 0; j < 5; j++) {
        const a0 = base + 0.16 + (j * (Math.PI / 2 - 0.32)) / 5
        const a1 = base + 0.16 + ((j + 1) * (Math.PI / 2 - 0.32)) / 5
        f.push({ pts: barre(Math.cos(a0) * R0, Math.sin(a0) * R0, Math.cos(a1) * R0, Math.sin(a1) * R0, 0.36), mat: 'mauve', relief: 'plat' })
      }
      // (la rune : un losange de plasma barré d'un trait, dans la coupure)
      const [ux, uy] = [Math.cos(base), Math.sin(base)]
      const [cx, cy] = [ux * R0, uy * R0]
      f.push({ pts: [[cx + ux * 0.75, cy + uy * 0.75], [cx - uy * 0.5, cy + ux * 0.5], [cx - ux * 0.75, cy - uy * 0.75], [cx + uy * 0.5, cy - ux * 0.5]], mat: k === 0 ? 'marque' : 'plasma', relief: 'lueur', ton: 4 })
    }
    return f
  }
  if (coque === 8) {
    // (le frimas : PAS D'AILES — deux CROISSANTS de carapace qui se referment devant lui)
    for (const sg of [-1, 1]) f.push(...formesDuCroissant(sg))
    return f
  }
  if (coque === 7) {
    // (l'ingénieur : PAS D'AILES — deux CAISSONS latéraux, plaques de graphite rayées d'acier, comme un engin de chantier)
    for (const sg of [-1, 1]) {
      f.push({ pts: [[4.4, sg * 4], [-6, sg * 4], [-6, sg * 7.4], [4.4, sg * 7.4]], mat: 'graphite', relief: 'plat', penche: sg })
      for (let k = 0; k < 4; k++) {
        const x = 3.6 - k * 2.6
        // (des bandes d'acier sur le graphite, plus le jaune : il se lisait comme la marque d'un joueur — Keko, 16/11)
        f.push({ pts: [[x, sg * 6.4], [x - 1.3, sg * 6.4], [x - 1.3, sg * 7.4], [x, sg * 7.4]], mat: 'acier', relief: 'plat' })
      }
      f.push({ pts: [[4.4, sg * 4], [3.4, sg * 4], [3.4, sg * 6.4], [4.4, sg * 6.4]], mat: 'acier', relief: 'plat' })
      // (… UNE TRAPPE cerclée d'acier et sa poignée, TROIS OUÏES, des boulons aux coins — Keko, 19/11 : plus de détails)
      f.push({ pts: [[1.8, sg * 4.5], [-1.8, sg * 4.5], [-1.8, sg * 6], [1.8, sg * 6]], mat: 'acier', relief: 'plat', penche: sg })
      f.push({ pts: [[1.4, sg * 4.8], [-1.4, sg * 4.8], [-1.4, sg * 5.7], [1.4, sg * 5.7]], mat: 'graphite', relief: 'plat', penche: sg })
      f.push({ pts: barre(0.5, sg * 5.25, -0.5, sg * 5.25, 0.2), mat: 'acier', relief: 'plat' })
      for (const x of [-3, -3.9, -4.8]) f.push({ pts: barre(x, sg * 4.6, x, sg * 5.9, 0.3), mat: 'suie', relief: 'plat' })
      f.push({ pts: ovale(-5.3, sg * 6.9, 0.45, 0.45, 8), mat: 'marque', relief: 'dome', dome: { x: -5.3, y: sg * 6.9, rx: 0.45, ry: 0.45 } })
      for (const [x, y] of [[2.9, 4.4], [-5.6, 4.4]] as [number, number][]) f.push({ pts: ovale(x, sg * y, 0.22, 0.22, 6), mat: 'acier', relief: 'dome', dome: { x, y: sg * y, rx: 0.22, ry: 0.22 } })
    }
    return f
  }
  if (coque === 6) {
    // (la soucoupe : PAS D'AILES — un ANNEAU tout autour d'elle, où sont fixées ses huit tuyères)
    f.push({ pts: ovale(0, 0, 9.6, 9.6, 32), mat: 'sarcelle', relief: 'plat' })
    f.push({ pts: ovale(0, 0, 8.3, 8.3, 32), mat: 'acier', relief: 'plat' })
    // (… QUI TOURNE — Keko, 19/11 : « qu'elle donne une impression de rotation sur elle-même » : douze encoches sombres sur
    // l'anneau, qui tournent à rebours du disque — voir `TOUR_DE_LA_SENTINELLE`)
    for (let k = 0; k < 12; k++) {
      const a = -t * 0.5 + (k * Math.PI) / 6
      f.push({ pts: barre(Math.cos(a) * 8.5, Math.sin(a) * 8.5, Math.cos(a) * 9.4, Math.sin(a) * 9.4, 0.42), mat: 'graphite', relief: 'plat' })
    }
    return f
  }
  if (coque === 5) {
    // (la salamandre : PAS D'AILES — deux GROS RÉSERVOIRS DE LAITON en nacelles, portés par de courts pylônes, le bout
    // rouge, une bague d'acier à l'arrière)
    for (const sg of [-1, 1]) {
      f.push({ pts: [[0.6, sg * 4.2], [-4.6, sg * 4.2], [-5.6, sg * 6.4], [-0.4, sg * 6.4]], mat: 'cuivre', relief: 'plat', penche: sg })
      // (… UNE CONDUITE d'acier du réservoir au corps, sur le pylône — Keko, 19/11 : plus de détails)
      f.push({ pts: barre(1.4, sg * 3.9, 1.4, sg * 6, 0.32), mat: 'acier', relief: 'plat' })
      f.push({ pts: ovale(-2, sg * 7.6, 5.4, 2.1, 22), mat: 'or', relief: 'dome', dome: { x: -2, y: sg * 7.6, rx: 5.4, ry: 2.1 } })
      // (… DEUX CERCLAGES de cuivre, une VANNE et son volant sur le dessus)
      for (const x of [-4.4, 0.9]) f.push({ pts: barre(x, sg * 5.65, x - 0.15, sg * 9.55, 0.62), mat: 'graphite', relief: 'plat' })
      f.push({ pts: ovale(-1.8, sg * 7.1, 0.55, 0.55, 8), mat: 'acier', relief: 'dome', dome: { x: -1.8, y: sg * 7.1, rx: 0.55, ry: 0.55 } })
      f.push({ pts: ovale(-1.8, sg * 7.1, 0.25, 0.25, 6), mat: 'metal', relief: 'plat' })
      f.push({ pts: [[-5.4, sg * 5.7], [-6.3, sg * 5.8], [-6.3, sg * 9.4], [-5.4, sg * 9.5]], mat: 'metal', relief: 'plat' })
      f.push({ pts: ovale(3.1, sg * 7.6, 1.2, 1.4, 12), mat: 'marque', relief: 'dome', dome: { x: 3.1, y: sg * 7.6, rx: 1.2, ry: 1.4 } })
    }
    return f
  }
  if (coque === 4) {
    // (les deux ponts latéraux du cuirassé, et sur chacun ses quatre socles de tourelle)
    for (const sg of [-1, 1]) {
      f.push({ pts: [[27, sg * 8.6], [22, sg * 15.2], [-26, sg * 17], [-31, sg * 17], [-31, sg * 10]], mat: 'aile', relief: 'plat', penche: sg })
      f.push({ pts: [[27, sg * 8.6], [22, sg * 15.2], [20.4, sg * 15.2], [25.2, sg * 8.8]], mat: 'acier', relief: 'plat', penche: sg })
      f.push({ pts: [[-28.4, sg * 15.2], [-31, sg * 15.2], [-31, sg * 17], [-28.8, sg * 17]], mat: 'rouge', relief: 'plat', penche: sg })
      for (const x of TOURELLES_DU_CUIRASSE.xs) f.push({ pts: ovale(x, sg * TOURELLES_DU_CUIRASSE.y, 3, 2.7, 14), mat: 'metal', relief: 'dome', dome: { x, y: sg * TOURELLES_DU_CUIRASSE.y, rx: 3, ry: 2.7 } })
    }
    return f
  }
  for (const s of [-1, 1]) {
    f.push({ pts: [[1.2, s * 2.4], [-4.8, s * 8.2], [-8, s * 8.7], [-8, s * 7], [-6.2, s * 2.6]], mat: 'aile', relief: 'plat', penche: s })
    // le bord d'attaque, une bande d'acier qui accroche la lumière
    f.push({ pts: [[1.2, s * 2.4], [-4.8, s * 8.2], [-5.6, s * 8.05], [0.2, s * 2.5]], mat: 'acier', relief: 'plat', penche: s })
    // (… UN VOLET au bord de fuite, une ligne de panneau, trois rivets le long du bord d'attaque — Keko, 19/11 : plus de détails)
    if (coque === 1) {
      f.push({ pts: [[-6.3, s * 3.1], [-7.6, s * 6.7], [-6.8, s * 6.9], [-5.5, s * 3.3]], mat: 'graphite', relief: 'plat', penche: s })
      f.push({ pts: barre(-1.6, s * 4.1, -5.4, s * 4.3, 0.24), mat: 'graphite', relief: 'plat' })
      f.push({ pts: [[-2.6, s * 5.1], [-3.4, s * 4.6], [-4.2, s * 5.1], [-3.4, s * 5.6]], mat: 'marque', relief: 'plat', penche: s })
      for (const k of [0.3, 0.5, 0.7]) f.push({ pts: ovale(1.2 - 6 * k - 0.5, s * (2.4 + 5.8 * k + 0.1), 0.2, 0.2, 6), mat: 'metal', relief: 'dome', dome: { x: 1.2 - 6 * k - 0.5, y: s * (2.4 + 5.8 * k + 0.1), rx: 0.2, ry: 0.2 } })
    }
    f.push({ pts: [[-6.6, s * 7.3], [-8, s * 7.5], [-8, s * 8.7], [-7.1, s * 8.5]], mat: 'marque', relief: 'plat', penche: s })
  }
  return f
}
/**
 * LE CHÂSSIS ENTIER d'un cran, pour son pictogramme : la coque ET les ailes (Keko, 10/11 : « le châssis doit inclure
 * tout ce qui ne fait pas partie des autres pièces — les emplacements d'armes sont sur les ailes, donc bien une partie
 * du châssis »). Sur le vaisseau, les deux restent séparées : les armes et la tuyère passent entre l'aile et la coque.
 */
export function formesDuChassis(cran: number, habit?: Habit): Forme[] {
  if (habit === undefined) return agrandir([...formesDesAiles(cran), ...formesDeLaCoque(cran)], tailleDe(cran))
  return agrandir([...formesDesAiles(cran), ...habit.ailes, ...formesDeLaCoque(cran, 0, habit.motif), ...habit.coque].filter((x) => x.mat !== 'marque'), tailleDe(cran))
}
/** LA TUYÈRE d'un cran de propulseur, et sa flamme (longue de 0 à 1). */
/**
 * `devie` : LA FLAMME N'EST PAS RIGIDE (Keko, 13/11) — sa pointe se déporte de côté (en unités du vaisseau), son ventre
 * à moitié moins : elle traîne derrière un vaisseau qui vire ou qui glisse, comme ses braises.
 */
export function formesDuPropulseur(cran: number, flamme: number, t: number, devie = 0): Forme[] {
  const tu = 1.8 + 0.5 * (cran - 1)
  const fond = -8.4 - 0.5 * (cran - 1)
  const f: Forme[] = []
  if (flamme > 0.02) {
    const L = (2.5 + 8 * flamme) * (1 + 0.25 * (cran - 1)) * (0.85 + 0.15 * Math.sin(t * 60))
    f.push({ pts: [[fond + 0.4, -tu * 0.8], [fond - L * 0.55, -tu * 0.55 + devie * 0.4], [fond - L, devie], [fond - L * 0.55, tu * 0.55 + devie * 0.4], [fond + 0.4, tu * 0.8]], mat: cran >= 3 ? 'ion' : 'feu', relief: 'emis', feu: { base: fond, pointe: fond - L } })
  }
  f.push({ pts: [[-6.6, -tu], [fond, -tu * 0.8], [fond, tu * 0.8], [-6.6, tu]], mat: 'metal', relief: 'cyl' })
  // la bague de la tuyère : un anneau d'acier, bleu au cœur pour l'ionique
  f.push({ pts: [[fond + 1.1, -tu * 0.86], [fond, -tu * 0.8], [fond, tu * 0.8], [fond + 1.1, tu * 0.86]], mat: cran >= 3 ? 'ion' : 'acier', relief: 'plat' })
  return f
}
/**
 * LE CANON DU FOREUR d'un cran : son pivot sur le toit (x, en unités du vaisseau), le rayon de son dôme, et la distance
 * du pivot à la BOUCHE. Le rayon du vol part de la bouche : il la lit ici, il ne la recopie pas.
 */
export function canonDeLaForeuse(cran: number): { pivot: number; dome: number; bouche: number } {
  const dome = 1.5 + 0.25 * (cran - 1)
  return { pivot: -2.2, dome, bouche: 3.2 + 0.8 * (cran - 1) + dome }
}
/** LE FOREUR sur le toit, d'un cran : un dôme et un canon, vers l'avant ou tourné de `vise` (en vol, il suit sa cible). */
export function formesDeLaForeuse(cran: number, vise = 0): Forme[] {
  // la tourelle derrière la verrière : un socle, un dôme d'acier (une bague rouge au cran 3), le canon
  const { pivot: x, dome, bouche } = canonDeLaForeuse(cran)
  const bx = x + Math.cos(vise) * bouche
  const by = Math.sin(vise) * bouche
  const f: Forme[] = [
    // (le relief en cylindre suppose un fût le long de l'axe : tourné, le fût est une plaque)
    { pts: barre(x, 0, bx, by, cran >= 2 ? 1.1 : 0.85), mat: 'acier', relief: vise === 0 ? 'cyl' : 'plat' },
    { pts: ovale(x, 0, dome + 0.5, dome + 0.5, 18), mat: 'metal', relief: 'dome', dome: { x, y: 0, rx: dome + 0.5, ry: dome + 0.5 } },
  ]
  if (cran >= 3) f.push({ pts: ovale(x, 0, dome + 0.15, dome + 0.15, 18), mat: 'rouge', relief: 'dome', dome: { x, y: 0, rx: dome + 0.15, ry: dome + 0.15 } })
  f.push({ pts: ovale(x, 0, dome - 0.2, dome - 0.2, 16), mat: 'acier', relief: 'dome', dome: { x, y: 0, rx: dome - 0.2, ry: dome - 0.2 } })
  f.push({ pts: ovale(bx, by, 0.6, 0.6, 8), mat: 'laser', relief: 'dome', dome: { x: bx, y: by, rx: 0.6, ry: 0.6 } })
  return f
}
/** L'AIMANT : un fer à cheval rouge à l'arrière du toit, les pôles d'acier. */
export function formesDeLAimant(cran: number): Forme[] {
  const r = 1.8 + 0.3 * (cran - 1)
  return [
    { pts: [[-5.8, -r - 0.5], [-4.6, -r - 0.5], [-4.6, r + 0.5], [-5.8, r + 0.5]], mat: 'rouge', relief: 'plat' },
    { pts: [[-4.6, -r - 0.5], [-2.6, -r - 0.5], [-2.6, -r + 0.6], [-4.6, -r + 0.6]], mat: 'rouge', relief: 'plat' },
    { pts: [[-4.6, r - 0.6], [-2.6, r - 0.6], [-2.6, r + 0.5], [-4.6, r + 0.5]], mat: 'rouge', relief: 'plat' },
    { pts: [[-2.6, -r - 0.5], [-1.8, -r - 0.5], [-1.8, -r + 0.6], [-2.6, -r + 0.6]], mat: 'acier', relief: 'plat' },
    { pts: [[-2.6, r - 0.6], [-1.8, r - 0.6], [-1.8, r + 0.5], [-2.6, r + 0.5]], mat: 'acier', relief: 'plat' },
  ]
}
/** LE RADAR : un mât et une antenne qui tourne. */
export function formesDuRadar(t: number): Forme[] {
  const a = t * 4
  return [
    { pts: barre(-4.5 - Math.cos(a) * 2.4, -Math.sin(a) * 2.4, -4.5 + Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0.9), mat: 'acier', relief: 'plat' },
    { pts: ovale(-4.5, 0, 1, 1, 10), mat: 'metal', relief: 'dome', dome: { x: -4.5, y: 0, rx: 1, ry: 1 } },
  ]
}
/**
 * LA BOUCHE D'UNE ARME sous l'aile `s`, en unités du vaisseau : le bout de son fût, tel que `formesDeLArme` le dessine
 * juste dessous (le canon finit à x = 2, les deux fûts de la mitrailleuse à 0,6 — entre eux —, le missile sort du nez de
 * sa nacelle, à −0,6). Les obus du vol en partent.
 */
export function boucheDeLArme(id: string, s: number): { x: number; y: number } {
  if (id === 'flammes') return { x: 11.8, y: 0 }
  // (les capsules de tourelle sortent du lance-tourelles, sur le dos ; la scie, de son carter, à la proue)
  if (id === 'tourelle') return { x: 2, y: 0 }
  if (id === 'scie') return { x: 11, y: 0 }
  // (le napalm sort de son mortier, sur le dos — voir `formesDeLArme`)
  if (id === 'napalm') return { x: 1.6, y: 0 }
  // (l'orbe de plasma se forme entre les deux cornes du Pulsar ; l'essaim en part aussi)
  if (id === 'plasma' || id === 'essaim' || id === 'puits' || id === 'meteore') return { x: 9.6, y: 0 }
  // (sur le Néant, la place d'arme est reculée de 2,2 : le puits part de la pointe de son éperon — voir son gabarit)
  // (la Vouivre crache de sa gueule, entre ses mandibules)
  // (… AU BOUT DE SA TÊTE — Keko, 19/11 : « un genre de tête d'où l'acide serait craché », voir `formesDeLaVouivreArmee`)
  if (id === 'crachat') return { x: 14.2, y: 0.3 }
  // (le Prisme tire de son cristal)
  // (son railgun aussi — passé du Pulsar au Prisme, Keko, 16/11)
  if (id === 'faisceau' || id === 'rail') return { x: CRISTAL_DU_PRISME.x + 4.4, y: 0 }
  if (id === 'rayon') return { x: 10.2, y: 0 }
  if (id === 'laser') return { x: 3.4, y: s * 6.2 }
  return id === 'canon' ? { x: 2, y: s * 6.2 } : id === 'rafale' || id === 'mitraille' ? { x: 0.6, y: s * 6.2 } : { x: -0.6, y: s * 6.3 }
}
/** La place d'arme `k` d'une coque (au-delà de ses places : la dernière), et la bouche d'une arme qui y est montée. */
const placeDArmeNue = (coque: number, k: number): { x: number; y: number; s: number } => {
  const places = gabaritNu(coque).armes
  return places[Math.max(0, Math.min(places.length - 1, k))]
}
/** La place d'arme `k` d'une coque, à sa taille. */
export const placeDArme = (coque: number, k: number): { x: number; y: number; s: number } => {
  const pl = placeDArmeNue(coque, k)
  return { ...pl, x: pl.x * tailleDe(coque), y: pl.y * tailleDe(coque) }
}
export function boucheMontee(coque: number, id: string, k: number): { x: number; y: number } {
  const t = tailleDe(coque)
  // (une arme du dos est sur la coque elle-même, pas à une place d'aile)
  if (SUR_LE_DOS.has(id)) {
    const b = boucheDeLArme(id, 1)
    return { x: b.x * t, y: b.y * t }
  }
  const pl = placeDArmeNue(coque, k)
  const b = boucheDeLArme(id, pl.s)
  return { x: (b.x + pl.x) * t, y: (b.y + pl.y) * t }
}
/** Les armes montées SUR la coque, par-dessus elle, en ses coordonnées : le mortier du napalm, le lance-tourelles, le lance-scie de la proue. */
const SUR_LE_DOS = new Set(['napalm', 'tourelle', 'scie'])
/** UNE ARME sous l'aile `s` (−1 la gauche, +1 la droite). */
export function formesDeLArme(id: string, s: number, scie = 1): Forme[] {
  // (les drones ne sont pas sur la coque : ils tournent autour, dessinés par la page ; les tourelles sont posées dans le monde)
  if (id === 'drone' || id === 'nova' || id === 'poison' || id === 'oeufs' || id === 'epine' || id === 'drain' || id === 'vrille' || id === 'balise' || id === 'givre' || id === 'eclats' || id === 'tornade' || id === 'plasma' || id === 'essaim' || id === 'rail' || id === 'tentacule' || id === 'nuee' || id === 'rejeton' || id === 'crachat' || id === 'mine' || id === 'fleau' || id === 'parasite' || id === 'faisceau' || id === 'puits' || id === 'meteore' || id === 'hypercube' || id === 'de' || id === 'coupe') return []
  // (le rayon thermique : une tige d'émetteur, un cristal au bout ; le napalm : un tube large, un mortier)
  if (id === 'rayon') {
    return [
      { pts: barre(4, 0, 9.6, 0, 1.1), mat: 'metal', relief: 'cyl' },
      { pts: barre(7.6, 0, 9, 0, 1.6), mat: 'acier', relief: 'cyl' },
      { pts: ovale(10.2, 0, 1.2, 1.2, 12), mat: 'ion', relief: 'dome', dome: { x: 10.2, y: 0, rx: 1.2, ry: 1.2 } },
    ]
  }
  // (LES ARMES DE L'INGÉNIEUR À LEUR PLACE — Keko, 18/11 : « pour les tourelles, un lance-tourelles sur le dos, d'où sont
  // lancées les tourelles » ; « avec la scie, il nous faut visuellement une arme à l'avant de l'appareil qui tire la scie,
  // quelque chose avec une scie qui tombe dedans ») : LE LANCE-TOURELLES, deux rails le long du dos, un berceau d'acier où
  // attend une tourelle repliée (son voyant à la marque), une bouche de lancement devant ; LE LANCE-SCIE, un carter large
  // qui dépasse de la proue, sa fente sombre, une scie engagée dedans
  if (id === 'tourelle') {
    return [
      { pts: barre(-5.6, -1.9, 2.2, -1.9, 0.7), mat: 'metal', relief: 'cyl' },
      { pts: barre(-5.6, 1.9, 2.2, 1.9, 0.7), mat: 'metal', relief: 'cyl' },
      { pts: [[-0.8, -2.6], [-4.8, -2.6], [-4.8, 2.6], [-0.8, 2.6]], mat: 'acier', relief: 'plat' },
      { pts: [[-1.3, -1.7], [-4.3, -1.7], [-4.3, 1.7], [-1.3, 1.7]], mat: 'kaki', relief: 'cyl' },
      { pts: [[-2.3, -0.6], [-3.3, -0.6], [-3.3, 0.6], [-2.3, 0.6]], mat: 'marque', relief: 'plat' },
      { pts: [[2.6, -2.4], [0.8, -2.4], [0.8, 2.4], [2.6, 2.4]], mat: 'acier', relief: 'plat' },
      { pts: [[2.3, -1.5], [1.2, -1.5], [1.2, 1.5], [2.3, 1.5]], mat: 'graphite', relief: 'plat' },
    ]
  }
  if (id === 'scie') {
    // (… LA LAME DÉPASSE DU CARTER — mesuré à la capture : rentrée dedans, petite, elle ne se lisait pas ; sa moitié avant
    // sort maintenant de la fente, ses dents à l'air)
    // (… À SA TAILLE DU MOMENT — voir `Allure.scie` : partie, il n'y en a plus)
    const k = 0.68 * scie
    const lame = scie <= 0 ? [] : formesDeLaScie().map((x): Forme => ({ pts: x.pts.map(([px, py]) => [9.6 + px * k, py * k]), mat: x.mat, relief: 'plat' }))
    return [
      ...lame,
      { pts: [[9.4, -4], [6.4, -4], [6.4, 4], [9.4, 4]], mat: 'graphite', relief: 'cyl' },
      { pts: [[9.6, -3.4], [8.4, -3.4], [8.4, 3.4], [9.6, 3.4]], mat: 'suie', relief: 'plat' },
      { pts: [[7.2, -4.2], [6.2, -4.2], [6.2, 4.2], [7.2, 4.2]], mat: 'acier', relief: 'plat' },
      { pts: [[9.6, -4.2], [8.8, -4.2], [8.8, -3.2], [9.6, -3.2]], mat: 'acier', relief: 'plat' },
      { pts: [[9.6, 3.2], [8.8, 3.2], [8.8, 4.2], [9.6, 4.2]], mat: 'acier', relief: 'plat' },
    ]
  }
  // (LE NAPALM : UN MORTIER SUR LE DOS — Keko, 18/11 : « plutôt que le visuel du lance-flammes avec la petite pointe au
  // nez, un cylindre sur le dos de l'appareil d'où jaillissent les boules de gel ; on doit toujours changer visuellement
  // l'arme à chaque fois qu'on change d'arme sur un vaisseau » : une embase d'acier, un fût court et large tourné vers
  // l'avant, sa bouche sombre où rougeoie le gel — par-dessus la coque, voir `SUR_LE_DOS`)
  // (… UN CYLINDRE, PAS UNE BOULE — mesuré à la capture : une embase ronde lisait comme la tourelle du rayon thermique ; un
  // fût couché le long du dos, deux bagues, la bouche large et orange devant)
  if (id === 'napalm') {
    return [
      { pts: barre(-4.4, 0, 1.4, 0, 3.4), mat: 'metal', relief: 'cyl' },
      { pts: barre(-3.6, 0, -2.8, 0, 3.9), mat: 'acier', relief: 'cyl' },
      { pts: barre(-0.6, 0, 0.2, 0, 3.9), mat: 'acier', relief: 'cyl' },
      { pts: ovale(1.5, 0, 0.8, 1.6, 12), mat: 'suie', relief: 'plat' },
      { pts: ovale(1.55, 0, 0.5, 1.1, 10), mat: 'feu', relief: 'dome', dome: { x: 1.55, y: 0, rx: 0.5, ry: 1.1 } },
    ]
  }
  if (id === 'flammes') {
    // LE LANCE-FLAMMES : une buse dans l'axe, qui dépasse du nez — le fût, la bague, la veilleuse au bout
    return [
      { pts: barre(4, 0, 10.6, 0, 1.3), mat: 'metal', relief: 'cyl' },
      { pts: barre(9.2, 0, 11.2, 0, 1.8), mat: 'acier', relief: 'cyl' },
      { pts: ovale(11.6, 0, 0.6, 0.6, 10), mat: 'feu', relief: 'dome', dome: { x: 11.6, y: 0, rx: 0.6, ry: 0.6 } },
    ]
  }
  // (LE CAISSON DE LANCEMENT VERTICAL DU SILO — Keko, 30/11 : « change les canons quand on active le silo » : à la place de
  // la nacelle des missiles, un caisson d'acier plus large, ses deux trappes sombres sur le dessus — d'où les missiles
  // montent —, un voyant rouge à chacune, une bande d'acier au milieu)
  if (id === 'silo') {
    return [
      { pts: [[-7, s * 4.6], [-0.6, s * 4.6], [-0.6, s * 8], [-7, s * 8]], mat: 'metal', relief: 'plat' },
      { pts: [[-6.4, s * 5.1], [-4.1, s * 5.1], [-4.1, s * 7.5], [-6.4, s * 7.5]], mat: 'graphite', relief: 'plat' },
      { pts: [[-3.5, s * 5.1], [-1.2, s * 5.1], [-1.2, s * 7.5], [-3.5, s * 7.5]], mat: 'graphite', relief: 'plat' },
      { pts: [[-4.1, s * 4.6], [-3.5, s * 4.6], [-3.5, s * 8], [-4.1, s * 8]], mat: 'acier', relief: 'plat' },
      { pts: [[-5.6, s * 6.0], [-4.9, s * 6.0], [-4.9, s * 6.6], [-5.6, s * 6.6]], mat: 'rouge', relief: 'plat' },
      { pts: [[-2.7, s * 6.0], [-2.0, s * 6.0], [-2.0, s * 6.6], [-2.7, s * 6.6]], mat: 'rouge', relief: 'plat' },
    ]
  }
  if (id === 'canon') {
    return [
      { pts: barre(-5.2, s * 6.2, 1.6, s * 6.2, 1.1), mat: 'metal', relief: 'cyl' },
      { pts: barre(0.6, s * 6.2, 2, s * 6.2, 1.5), mat: 'acier', relief: 'cyl' },
    ]
  }
  // (LE CANON LASER : un fût fin et long, une bague, un émetteur vert au bout)
  if (id === 'laser') {
    return [
      { pts: barre(-5.2, s * 6.2, 2.8, s * 6.2, 0.9), mat: 'metal', relief: 'cyl' },
      { pts: barre(-1, s * 6.2, 0.6, s * 6.2, 1.5), mat: 'acier', relief: 'cyl' },
      { pts: ovale(3.2, s * 6.2, 0.6, 0.7, 10), mat: 'emeraude', relief: 'dome', dome: { x: 3.2, y: s * 6.2, rx: 0.6, ry: 0.7 } },
    ]
  }
  // (la mitrailleuse du Chasseur, au vortex : la même que l'autre)
  if (id === 'rafale' || id === 'mitraille') {
    return [
      { pts: barre(-5, s * 5.4, 0.6, s * 5.4, 0.8), mat: 'metal', relief: 'cyl' },
      { pts: barre(-5, s * 7, 0.6, s * 7, 0.8), mat: 'metal', relief: 'cyl' },
      { pts: [[-5.6, s * 4.9], [-3.2, s * 4.9], [-3.2, s * 7.5], [-5.6, s * 7.5]], mat: 'acier', relief: 'plat' },
    ]
  }
  return [
    { pts: [[-6.6, s * 5.1], [-1.8, s * 5.1], [-0.6, s * 6.3], [-1.8, s * 7.5], [-6.6, s * 7.5]], mat: 'metal', relief: 'cyl' },
    { pts: [[-1.8, s * 5.5], [-0.8, s * 6.3], [-1.8, s * 7.1]], mat: 'rouge', relief: 'plat' },
  ]
}

/**
 * LE VER (Keko, 17/11 : « je voudrais changer la Mante pour un autre concept : un vaisseau sous la forme d'un ver de
 * l'espace ; il faudrait que ses déplacements se fassent un peu par ondulation ») : UNE TÊTE ronde, ouverte devant sur
 * une BOUCHE ronde bordée de dents — une lueur au fond —, deux palpes qui tâtent devant elle ; derrière, NEUF ANNEAUX de
 * plus en plus petits jusqu'à la queue, chacun cerclé de chitine, deux soies sur ses flancs.
 * IL ONDULE : une vague part de la tête et descend vers la queue, ample et rapide quand il pousse (`flamme`), lente et
 * faible au repos ; la tête ne fait que se balancer, la queue balaie ; QUAND IL VIRE (`devie`), la queue se déporte à
 * l'extérieur du virage. Les anneaux gardent leur écart le long du corps : courbé, il raccourcit. Son apparence pose son
 * motif sur chaque anneau (`motif` : des taches, des lueurs qui battent, une bande sur le dos).
 */
export function formesDuVer(t: number, flamme: number, devie: number, motif?: MotifDuVer, chemin?: [number, number][], armes?: Allure['ver']): Forme[] {
  const N = 9
  const L = 2.5
  const pousse = Math.min(1, Math.max(0, flamme))
  // (… CALME — Keko, 17/11 : « dans l'écran de sélection des vaisseaux, le ver se tortille beaucoup trop vite » : la vague
  // va à vitesse fixe, lente, et son ampleur ne suit plus qu'un peu la poussée, qui bat vite dans les portraits)
  const A = 0.7 + 0.9 * pousse
  const phase = t * 2.4
  // (le corps : la tête au premier point, la queue au dernier)
  const pts: { x: number; y: number; r: number }[] = []
  let x = 6.6
  let y = 0
  for (let k = 0; k <= N; k++) {
    const yk = A * Math.sin(phase - k * 0.7) * (0.2 + (0.8 * k) / N) - devie * 0.1 * k * (k / N)
    if (k > 0) x -= Math.sqrt(Math.max(0.3, L * L - (yk - y) ** 2))
    y = yk
    pts.push({ x, y, r: 3.2 - (1.7 * k) / N })
  }
  // (EN VOL, COMME UN SERPENT — Keko, 17/11 : « dans les virages, que le ver se torde ; là, il tourne en rotation ; un peu
  // comme dans Snake » : chaque anneau est posé SUR LE CHEMIN QUE LA TÊTE A PRIS, que la page lui donne ; la vague s'y
  // ajoute, en travers du chemin, moins ample — c'est le chemin qui fait la courbe)
  // (… SANS CONVULSIONS — Keko, 17/11 : « on dirait que le ver a des convulsions, il vibre bizarrement » : la tête est au
  // centre du vaisseau, sur le chemin même — plus devant lui, selon un cap qui tourne ; la vague du chemin est douce et
  // régulière, elle ne suit plus la poussée, qui varie sans cesse)
  if (chemin !== undefined && chemin.length >= N) {
    for (let k = 1; k <= N; k++) {
      const [cx, cy] = chemin[k - 1]
      const [ax, ay] = k >= 2 ? chemin[k - 2] : [0, 0]
      const l = Math.hypot(ax - cx, ay - cy) || 1
      const onde = 0.5 * Math.sin(t * 4 - k * 0.7) * (k / N)
      pts[k] = { x: cx - ((ay - cy) / l) * onde, y: cy + ((ax - cx) / l) * onde, r: pts[k].r }
    }
    pts[0] = { ...pts[0], x: 0, y: 0 }
  }
  const f: Forme[] = []
  const q = pts[N]
  const ap = pts[N - 1]
  const dq = Math.hypot(q.x - ap.x, q.y - ap.y) || 1
  // (le bout de la queue : un DARD D'OS, long, sur un talon de chitine)
  const qx = (q.x - ap.x) / dq
  const qy = (q.y - ap.y) / dq
  f.push({ pts: [[q.x + qx * 1.2, q.y + qy * 1.2], [q.x - qy * q.r * 0.8, q.y + qx * q.r * 0.8], [q.x + qy * q.r * 0.8, q.y - qx * q.r * 0.8]], mat: 'anneau', relief: 'plat' })
  f.push({ pts: [[q.x + qx * 4.2, q.y + qy * 4.2], [q.x + qx * 0.4 - qy * q.r * 0.55, q.y + qy * 0.4 + qx * q.r * 0.55], [q.x + qx * 0.4 + qy * q.r * 0.55, q.y + qy * 0.4 - qx * q.r * 0.55]], mat: 'os', relief: 'plat' })
  for (let k = N; k >= 1; k--) {
    const p = pts[k]
    const d = pts[k - 1]
    const l = Math.hypot(d.x - p.x, d.y - p.y) || 1
    const ux = (d.x - p.x) / l
    const uy = (d.y - p.y) / l
    // (LES PICS D'OS — Keko, 18/11 : « des pics sur le ver, pour qu'il évoque ses attaques d'os ; lui ajouter de la
    // texture, le rendre plus menaçant » : sur chaque flanc de chaque anneau, une épine d'os couchée vers l'arrière, plus
    // longue vers la tête, qui frémit à peine ; elles sortent de sous l'anneau — elles remplacent ses soies)
    for (const s of [-1, 1]) {
      const lg = (1.4 + 1.6 * (1 - k / N)) * (1 + 0.06 * Math.sin(t * 6 + k * 1.3 + s))
      const bx = p.x - uy * s * p.r * 0.8
      const by = p.y + ux * s * p.r * 0.8
      f.push({ pts: [[bx + ux * 0.55, by + uy * 0.55], [bx - ux * lg * 0.85 - uy * s * lg, by - uy * lg * 0.85 + ux * s * lg], [bx - ux * 0.55, by - uy * 0.55]], mat: 'os', relief: 'plat' })
      // (DUNE : un second croc, de sable, devant le pic)
      if (motif === 'dune') {
        const cx = bx + ux * 0.9
        const cy = by + uy * 0.9
        f.push({ pts: [[cx + ux * 0.45, cy + uy * 0.45], [cx - ux * lg * 0.5 - uy * s * lg * 0.7, cy - uy * lg * 0.5 + ux * s * lg * 0.7], [cx - ux * 0.45, cy - uy * 0.45]], mat: 'decor', relief: 'plat' })
      }
      // (GIVRE : un cristal de glace au bout du pic)
      if (motif === 'givre') {
        const tx = bx - ux * lg * 0.85 - uy * s * lg
        const ty = by - uy * lg * 0.85 + ux * s * lg
        const ex = -ux * 0.85 - uy * s
        const ey = -uy * 0.85 + ux * s
        const el = Math.hypot(ex, ey) || 1
        const [vx, vy] = [ex / el, ey / el]
        f.push({ pts: [[tx + vx * 1.3, ty + vy * 1.3], [tx - vy * 0.5, ty + vx * 0.5], [tx - vx * 0.5, ty - vy * 0.5], [tx + vy * 0.5, ty - vx * 0.5]], mat: 'glace', relief: 'plat' })
      }
      // (TOXINE : une pustule de venin sur le flanc)
      if (motif === 'toxine') {
        const r = p.r * 0.3 * (1 + 0.1 * Math.sin(t * 3 + k + s))
        const px = p.x - uy * s * p.r * 0.62 - ux * 0.2
        const py = p.y + ux * s * p.r * 0.62 - uy * 0.2
        f.push({ pts: ovale(px, py, r, r, 10), mat: 'decor', relief: 'dome', dome: { x: px, y: py, rx: r, ry: r } })
      }
    }
    f.push({ pts: ovale(p.x, p.y, p.r * 0.95, p.r, 14), mat: 'ver', relief: 'dome', dome: { x: p.x, y: p.y, rx: p.r * 0.95, ry: p.r } })
    // (son anneau de chitine, en travers, vers l'avant)
    const ax = p.x + ux * p.r * 0.5
    const ay = p.y + uy * p.r * 0.5
    f.push({ pts: barre(ax - uy * p.r * 0.85, ay + ux * p.r * 0.85, ax + uy * p.r * 0.85, ay - ux * p.r * 0.85, 0.5), mat: 'anneau', relief: 'plat' })
    if ((motif === 'taches' || motif === 'dune') && k % 2 === 1) f.push({ pts: ovale(p.x - ux * 0.3, p.y - uy * 0.3, p.r * 0.38, p.r * 0.38, 10), mat: 'decor', relief: 'dome', dome: { x: p.x - ux * 0.3, y: p.y - uy * 0.3, rx: p.r * 0.38, ry: p.r * 0.38 } })
    if (motif === 'lueurs' || motif === 'givre') for (const s of [-1, 1]) f.push({ pts: ovale(p.x - uy * s * p.r * 0.45, p.y + ux * s * p.r * 0.45, 0.42, 0.42, 8), mat: 'decor', relief: 'lueur', ton: Math.round(3 + 2 * (0.5 + 0.5 * Math.sin(t * 4 - k * 0.7))) })
    if (motif === 'bandes') f.push({ pts: barre(p.x - ux * p.r * 0.4, p.y - uy * p.r * 0.4, d.x, d.y, 0.55), mat: 'decor', relief: 'plat' })
    if (motif === 'toxine') f.push({ pts: ovale(p.x - ux * 0.3, p.y - uy * 0.3, p.r * 0.3, p.r * 0.3, 8), mat: 'decor', relief: 'lueur', ton: Math.round(3 + 2 * (0.5 + 0.5 * Math.sin(t * 3 - k * 0.6))) })
    // (sur le dos, UNE PLAQUE D'OS en pointe vers l'arrière, derrière son anneau de chitine : sa colonne, vue d'en haut)
    const dx0 = p.x + ux * p.r * 0.2
    const dy0 = p.y + uy * p.r * 0.2
    f.push({ pts: [[dx0 - uy * p.r * 0.32, dy0 + ux * p.r * 0.32], [p.x - ux * p.r * 0.85, p.y - uy * p.r * 0.85], [dx0 + uy * p.r * 0.32, dy0 - ux * p.r * 0.32]], mat: 'os', relief: 'plat' })
    // (LES ŒUFS QU'IL PORTE — Keko, 19/11 : « des œufs de différentes tailles tout le long de son corps, pour comprendre qu'il
    // transporte des œufs sur lui » : collés sur ses flancs, un ou deux par anneau, de tailles tirées de l'anneau ; une
    // coque nacrée, un reflet, l'ombre du petit au fond)
    if (armes?.oeufs === true && k <= N - 1) {
      for (const [s, taille, recul] of OEUFS_DU_VER[k] ?? []) {
        // (… GROS — mesuré à la capture : à la taille d'un pic, ce n'étaient que des points)
        const r = taille * 1.55 * (0.75 + 0.35 * (p.r / 3.2))
        const ox = p.x - uy * s * p.r * 0.72 - ux * recul
        const oy = p.y + ux * s * p.r * 0.72 - uy * recul
        f.push({ pts: ovale(ox, oy, r * 1.15, r, 10), mat: 'anneau', relief: 'plat' })
        f.push({ pts: ovale(ox, oy, r * 0.95, r * 0.82, 10), mat: 'oeuf', relief: 'dome', dome: { x: ox, y: oy, rx: r * 0.95, ry: r * 0.82 } })
        if (r > 0.6) f.push({ pts: ovale(ox + 0.15, oy + 0.15, r * 0.35, r * 0.3, 8), mat: 'anneau', relief: 'plat' })
      }
    }
  }
  // LA TÊTE : deux MANDIBULES d'os en crochets devant, deux CORNES d'os couchées derrière, la tête ronde, son col de
  // chitine, la bouche et ses dents, la lueur au fond (les mandibules et les cornes ont remplacé les palpes de chair : plus
  // menaçant — Keko, 18/11)
  const h = pts[0]
  const n1 = pts[1]
  const lh = Math.hypot(h.x - n1.x, h.y - n1.y) || 1
  const ux = (h.x - n1.x) / lh
  const uy = (h.y - n1.y) / lh
  const nx = -uy
  const ny = ux
  // (les mandibules s'écartent et se referment avec la bouche)
  const ecarte = 0.35 + 0.3 * Math.sin(t * 2.2)
  for (const s of [-1, 1]) {
    const bx = h.x + ux * 0.9 + nx * s * h.r * 0.75
    const by = h.y + uy * 0.9 + ny * s * h.r * 0.75
    const mx = bx + ux * 1.7 + nx * s * ecarte
    const my = by + uy * 1.7 + ny * s * ecarte
    const tx = bx + ux * 3.1 - nx * s * 0.7
    const ty = by + uy * 3.1 - ny * s * 0.7
    f.push({ pts: [[bx + nx * s * 0.5, by + ny * s * 0.5], [mx + nx * s * 0.45, my + ny * s * 0.45], [tx, ty], [mx - nx * s * 0.15, my - ny * s * 0.15], [bx - nx * s * 0.4, by - ny * s * 0.4]], mat: 'os', relief: 'plat' })
    // (une corne, derrière le col, couchée vers l'arrière et vers l'extérieur)
    const cx0 = h.x - ux * h.r * 0.45 + nx * s * h.r * 0.75
    const cy0 = h.y - uy * h.r * 0.45 + ny * s * h.r * 0.75
    f.push({ pts: [[cx0 + ux * 0.7, cy0 + uy * 0.7], [cx0 - ux * 2.9 + nx * s * 2.1, cy0 - uy * 2.9 + ny * s * 2.1], [cx0 - ux * 0.6, cy0 - uy * 0.6]], mat: 'os', relief: 'plat' })
  }
  f.push({ pts: ovale(h.x, h.y, h.r, h.r, 18), mat: 'ver', relief: 'dome', dome: { x: h.x, y: h.y, rx: h.r, ry: h.r } })
  const cx = h.x - ux * h.r * 0.55
  const cy = h.y - uy * h.r * 0.55
  f.push({ pts: barre(cx - uy * h.r * 0.9, cy + ux * h.r * 0.9, cx + uy * h.r * 0.9, cy - ux * h.r * 0.9, 0.6), mat: 'anneau', relief: 'plat' })
  // (la bouche respire : elle s'ouvre et se referme lentement)
  const mx = h.x + ux * 1.3
  const my = h.y + uy * 1.3
  const ouvre = 1.15 + 0.2 * Math.sin(t * 2.2)
  f.push({ pts: ovale(mx, my, ouvre * 0.85, ouvre, 14), mat: 'obsidienne', relief: 'plat' })
  f.push({ pts: ovale(mx, my, 0.45, 0.55, 8), mat: 'bile', relief: 'lueur', ton: Math.round(3 + 1.5 * (0.5 + 0.5 * Math.sin(t * 3))) })
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + t * 0.4
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const rx = mx + ca * ouvre * 0.85
    const ry = my + sa * ouvre
    f.push({ pts: [[rx + sa * 0.25, ry - ca * 0.25], [rx - sa * 0.25, ry + ca * 0.25], [mx + ca * ouvre * 0.35, my + sa * ouvre * 0.4]], mat: 'os', relief: 'plat' })
  }
  // (L'ÉPINE D'OS DANS SA GUEULE — Keko, 19/11 : « lui mettre la lance dans la bouche » : une lance d'os, large à sa base
  // dans la bouche, pointue devant, qui part au tir et repousse — `epine`, sa longueur)
  if (armes?.epine !== undefined && armes.epine > 0.05) {
    const lg = 6.2 * armes.epine
    const b0 = 0.75
    f.push({ pts: [[mx - ux * 0.6 + nx * b0, my - uy * 0.6 + ny * b0], [mx + ux * lg * 0.55 + nx * 0.5, my + uy * lg * 0.55 + ny * 0.5], [mx + ux * lg, my + uy * lg], [mx + ux * lg * 0.55 - nx * 0.5, my + uy * lg * 0.55 - ny * 0.5], [mx - ux * 0.6 - nx * b0, my - uy * 0.6 - ny * b0]], mat: 'os', relief: 'cyl' })
    for (const q of [0.25, 0.5]) f.push({ pts: barre(mx + ux * lg * q + nx * 0.55, my + uy * lg * q + ny * 0.55, mx + ux * lg * q - nx * 0.55, my + uy * lg * q - ny * 0.55, 0.22), mat: 'anneau', relief: 'plat' })
  }
  // (LE PARASITE SUR SA NUQUE — Keko, 19/11 : « un parasite au niveau de sa nuque, c'est de là que les parasites sauteront
  // vers les ennemis » : un petit cerveau rose aux replis sombres, deux crocs d'os, accroché derrière le col ; il saute au
  // tir et un autre repousse — `parasite`, sa taille)
  if (armes?.parasite !== undefined && armes.parasite > 0.05) {
    const k = armes.parasite * 1.3
    const px = h.x - ux * (h.r + 1.2)
    const py = h.y - uy * (h.r + 1.2)
    // (… COMME CEUX QU'IL LANCE — Keko, 19/11 : le cerveau et la membrane de son apparence, les crocs de sa chair)
    f.push({ pts: ovale(px, py, 1.7 * k, 1.7 * k, 12), mat: 'voile', relief: 'plat' })
    for (const s of [-1, 1]) f.push({ pts: [[px + ux * 1 * k + nx * s * 0.35 * k, py + uy * 1 * k + ny * s * 0.35 * k], [px + ux * 2.1 * k + nx * s * 0.6 * k, py + uy * 2.1 * k + ny * s * 0.6 * k], [px + ux * 1.1 * k + nx * s * 0.75 * k, py + uy * 1.1 * k + ny * s * 0.75 * k]], mat: 'ver', relief: 'plat' })
    f.push({ pts: ovale(px, py, 1.3 * k, 1.2 * k, 12), mat: 'cerveau', relief: 'dome', dome: { x: px, y: py, rx: 1.3 * k, ry: 1.2 * k } })
    f.push({ pts: barre(px - ux * 1.1 * k, py - uy * 1.1 * k, px + ux * 1.1 * k, py + uy * 1.1 * k, 0.2 * k), mat: 'anneau', relief: 'plat' })
  }
  return f
}
/** Les œufs que porte le Ver, anneau par anneau (de 1, derrière la tête, à 8) : (côté, taille, recul) — Keko, 19/11. */
const OEUFS_DU_VER: Record<number, [number, number, number][]> = {
  1: [[1, 0.7, 0.3]],
  2: [[-1, 1.05, 0], [1, 0.5, 0.6]],
  3: [[1, 0.9, 0.2]],
  4: [[-1, 0.6, 0.4], [1, 1.1, -0.2]],
  5: [[-1, 0.95, 0]],
  6: [[1, 0.65, 0.3], [-1, 0.45, -0.3]],
  7: [[-1, 0.75, 0.2]],
  8: [[1, 0.5, 0]],
}

/** TOUT LE VAISSEAU, dans l'ordre où les pièces se recouvrent (les ailes dessous, le foreur sur le toit, tourné de `vise`). */
export function formesDuVaisseau(a: Allure, flamme: number, t: number, vise = 0, devie = 0): Forme[] {
  return agrandir(formesDuVaisseauNu(a, flamme, t, vise, devie), tailleDe(a.coque))
}
function formesDuVaisseauNu(a: Allure, flamme: number, t: number, vise = 0, devie = 0): Forme[] {
  const g = gabaritNu(a.coque)
  // (avec un habit, la marque du joueur part : l'apparence a ses détails à elle)
  const sansMarque = (l: Forme[]): Forme[] => (a.habit === undefined ? l : l.filter((x) => x.mat !== 'marque'))
  const f: Forme[] = [...sansMarque(formesDesAiles(a.coque, t)), ...(a.habit?.ailes ?? [])]
  const armes: Forme[] = []
  // (les armes montées SUR LE DOS passent par-dessus la coque, à leur place sur elle, pas sous une aile)
  const surLeDos: Forme[] = []
  a.armes.forEach((id, i) => {
    if (id === '') return
    if (SUR_LE_DOS.has(id)) return surLeDos.push(...formesDeLArme(id, 1, a.scie ?? 1))
    const pl = placeDArmeNue(a.coque, i)
    armes.push(...decaler(formesDeLArme(id, pl.s), pl.x, pl.y))
  })
  // (sous les ailes pour un chasseur ; sur le pont, par-dessus tout, pour un cuirassé)
  if (!g.surLePont) f.push(...armes)
  // (autant de tuyères que le gabarit en porte : le même propulseur, en plusieurs exemplaires)
  // (le frimas n'a pas de tuyère de métal : son souffle froid sort de la pointe de sa queue)
  // (le pulsar non plus : il souffle du plasma, violet ; ni le kraken : un jet de bile)
  const organique = a.coque === 8 || a.coque === 9 || a.coque >= 10
  // (LE KRAKEN ET LA VOUIVRE N'ONT PLUS DE FLAMME — Keko, 16/11 : « l'aspect feu, c'est pas très cohérent » pour des bêtes :
  // ils poussent en lâchant des bulles, que la page sème ; leurs tentacules et leurs vrilles battent plus fort)
  // (NI LE PRISME, NI LA MANTE, NI LE TESSERACT — Keko, 17/11 : un cristal qui flotte, une bête, une forme d'ailleurs)
  // (… NI LE PULSAR — Keko, 19/11 : il sème des runes, la pointe arrière de son étoile s'allume — voir plus bas)
  if (a.coque < 10 && a.coque !== 9) for (const tu of g.tuyeres) f.push(...decaler(formesDuPropulseur(a.propulseur, flamme, t, devie).map((x): Forme => (tu.large === undefined ? x : { ...x, pts: x.pts.map(([px, py]) => [px, py * tu.large!]) })).filter((x) => !organique || x.relief === 'emis').map((x): Forme => (x.relief === 'emis' && a.coque === 9 ? { ...x, mat: 'feuArcane' } : x.relief === 'emis' && a.coque === 8 ? { ...x, mat: 'feuDeGlace' } : x.relief === 'emis' && a.coque === 10 ? { ...x, mat: 'bile' } : x.relief === 'emis' && a.coque === 11 ? { ...x, mat: 'venin' } : x)), tu.x, tu.y))
  // (LA VOUIVRE TRAÎNE TROIS VRILLES DÉCHIRÉES, de travers, qui ondulent lentement — Keko, 16/11 : plus organique)
  // (… PUIS SOUS SES DEUX PUSTULES PROPULSIVES — Keko, 19/11 : « réutiliser les petites tentacules qu'il a à l'arrière pour
  // les placer sous les pustules » : deux sous l'une, une sous l'autre, qui pendent de leur bord arrière)
  if (a.coque === 11) for (const [x0, y0, n] of [[-4.6, -5.4, 4], [-4.4, -6.8, 3], [-4.6, 6.1, 5]] as [number, number, number][]) {
    let x = x0
    let y = y0
    for (let k = 0; k < n; k++) {
      const an = Math.PI + Math.sign(y0) * 0.25 + Math.sin(t * 2.1 + y0 * 2.3 - k * 0.8) * 0.22 * (1 + k * 0.5) * (1 + 0.9 * flamme) + devie * 0.04 * k
      const nx = x + Math.cos(an) * 1.4
      const ny = y + Math.sin(an) * 1.4
      f.unshift({ pts: barre(x, y, nx, ny, 1.1 * (1 - k / (n + 1))), mat: k % 2 === 0 ? 'lie' : 'ecaille', relief: 'plat' })
      x = nx
      y = ny
    }
  }
  // (LE KRAKEN TRAÎNE QUATRE TENTACULES derrière lui, qui ondulent — sous la flamme et le manteau)
  // (… PUIS SIX GRANDES TENTACULES À LA PLACE DE SES NAGEOIRES — Keko, 19/11 : « plus tentaculaire, un peu comme les
  // rejetons qu'il invoque, qui font penser à des pieuvres ou des méduses ; des tentacules plus gros et plus longs, et à
  // l'arrêt, qu'ils se déploient comme les rejetons » : six bras de sept maillons, épais à la racine, sur l'arrière et
  // les flancs du manteau ; À L'ARRÊT ils s'écartent en étoile autour de lui, chacun dans le prolongement de sa racine ;
  // QUAND IL POUSSE (`flamme`), ils se rabattent derrière et traînent ; une houle les parcourt de la racine au bout)
  if (a.coque === 10) {
    const sorties = new Set(a.kraken?.sorties ?? [])
    cordesDuKraken(flamme, t, devie, a.kraken?.allonge ?? 0).forEach((c, k) => {
      if (sorties.has(k)) return
      const n = c.length - 1
      for (let i = 0; i < n; i++) f.unshift({ pts: barre(c[i][0], c[i][1], c[i + 1][0], c[i + 1][1], 1.7 * (1 - i / (n + 1.5))), mat: i % 2 === 0 ? 'chair' : 'chitine', relief: 'plat' })
      // (LES CROCHETS D'OS, la Tentacule montée — Keko, 19/11 : « on va rajouter des crochets en os au bout de ces
      // tentacules quand l'arme tentacule est équipée »)
      if (a.kraken?.crochets === true) {
        const [x0, y0] = c[n - 1]
        const [x1, y1] = c[n]
        f.splice(1, 0, ...formesDuCrochet(x1, y1, Math.atan2(y1 - y0, x1 - x0), k % 2 === 0 ? 1 : -1))
      }
    })
  }
  // (une soucoupe : ses petites tuyères tout autour, sous l'anneau ; leurs jets sont dessinés par la page)
  if (g.omni !== undefined) for (let k = 0; k < g.omni.n; k++) f.unshift(...formesDeLaTuyereOmni(g.omni, k))
  // (la flamme doit passer SOUS la coque : on la met en tête)
  const feux = f.filter((x) => x.relief === 'emis')
  const reste = f.filter((x) => x.relief !== 'emis')
  // (LE VER ONDULE : sa coque se refait de sa poussée et de son virage)
  const coque = [...sansMarque(a.coque === 14 ? formesDuVer(t, flamme, devie, a.habit?.motif, a.chemin, a.ver) : formesDeLaCoque(a.coque, t, undefined, a.noyau)), ...(a.habit?.coque ?? []), ...(a.coque === 6 && a.sentinelle !== undefined ? formesDeLaSentinelleArmee(a.sentinelle, t) : []), ...(a.coque === 8 && a.frimas !== undefined ? formesDuFrimasArme(a.frimas, t) : []), ...(a.coque === 9 && a.pulsar !== undefined ? formesDuPulsarArme(a.pulsar, t) : [])]
  const tout = [...feux, ...reste, ...(a.coque === 6 ? tourner(coque, t * TOUR_DE_LA_SENTINELLE) : coque)]
  if (g.surLePont) tout.push(...armes)
  tout.push(...surLeDos)
  if (a.habit?.dessus !== undefined) tout.push(...a.habit.dessus)
  if (a.coque === 10 && a.kraken?.rejeton !== undefined) tout.push(...formesDuRejetonDuDos(a.kraken.rejeton, t))
  // (LE PULSAR : la pointe arrière de son étoile s'allume quand il pousse — d'où partent ses runes)
  if (a.coque === 9) {
    const k = Math.min(1, Math.max(0, flamme))
    tout.push({ pts: [[-4.6, 0], [-5.6, -0.7], [-6.9, 0], [-5.6, 0.7]], mat: 'feuArcane', relief: 'lueur', ton: k > 0.5 ? 5 : 4 })
    if (k > 0.05) tout.push({ pts: ovale(-6.6, 0, 0.5 + 0.6 * k, 0.5 + 0.6 * k, 8), mat: 'feuArcane', relief: 'lueur', ton: 5 })
  }
  if (a.coque === 11 && a.vouivre !== undefined) tout.push(...formesDeLaVouivreArmee(a.vouivre, t))
  if (g.outils !== undefined && a.outils !== undefined) {
    // CHAQUE OUTIL À SA PLACE : la foreuse qui creuse suit sa cible, les autres pointent vers l'avant
    a.outils.forEach((o, k) => {
      if (o === null) return
      const pl = g.outils![Math.max(0, Math.min(g.outils!.length - 1, k))]
      if (o.famille === 'foreuse') tout.push(...decaler(formesDeLaForeuse(o.cran, a.vises !== undefined ? (a.vises[k] ?? 0) : k === a.foreusePlace ? vise : 0), pl.x + 2.2, pl.y))
      else if (o.famille === 'aimant') tout.push(...decaler(formesDeLAimant(o.cran), pl.x + 3.8, pl.y))
      else tout.push(...decaler(formesDuRadar(t), pl.x + 4.5, pl.y))
    })
    return tout
  }
  if (a.aimant) tout.push(...formesDeLAimant(2))
  if (a.radar) tout.push(...formesDuRadar(t))
  if (a.foreuse > 0) tout.push(...formesDeLaForeuse(a.foreuse, vise))
  return tout
}

/** La boîte des formes, en unités du vaisseau : [xmin, ymin, xmax, ymax]. */
export function boiteDe(formes: Forme[]): [number, number, number, number] {
  let a = Infinity
  let b = Infinity
  let c = -Infinity
  let d = -Infinity
  for (const f of formes) for (const [x, y] of f.pts) {
    a = Math.min(a, x)
    b = Math.min(b, y)
    c = Math.max(c, x)
    d = Math.max(d, y)
  }
  return [a, b, c, d]
}

/** Peint des formes, nez en haut, MISES À L'ÉCHELLE pour tenir dans une case bw × bh centrée sur (x, y). */
export function peindreDansUneCase(p: Peintre, formes: Forme[], x: number, y: number, bw: number, bh: number, o: Options = {}): void {
  const [xa, ya, xb, yb] = boiteDe(o.cadre ?? formes)
  // nez en haut : la largeur à l'écran vient de y, la hauteur de x
  // (jusqu'à un quart de pixel l'unité : un cuirassé de 72 unités tient dans une case de vingt pixels)
  const s = Math.max(0.25, Math.min(4, (bw - 6) / Math.max(0.5, yb - ya), (bh - 6) / Math.max(0.5, xb - xa)))
  const cx = Math.round(x - ((ya + yb) / 2) * s)
  const cy = Math.round(y + ((xa + xb) / 2) * s)
  peindreFormes(p, formes, cx, cy, s, o)
}
