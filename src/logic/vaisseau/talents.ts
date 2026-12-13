/**
 * LES TALENTS du jeu du vortex (Keko, 14/11 : « à chaque fois que la barre est remplie à 100 %, on met le jeu en pause
 * pour tout le monde ; on choisit un talent parmi 3 propositions, c'est-à-dire une amélioration »).
 *
 * (DEPUIS LE 21/11, DES CARTES PAR ARME ET PAR FACTION — Keko : « chaque arme a son propre pool de cartes (cadence, zone,
 * portée, dégâts… en fonction de la pertinence) ; quand le vaisseau level up on tire une carte parmi ce pool ; on y
 * ajoute aussi les cartes de la faction (ex. Xénoïdes : up régén, up PV) ; les upgrades en % (pas absolu), de rareté
 * commune (blanc), uncommon (vert), rare (bleu), épique (violet) et légendaire (orange) ; on signale la catégorie par
 * l'icône de l'arme ou le symbole de la faction » — « +5 / 8 / 12 / 18 / 25 % », et le moteur et l'aimant dans le pool
 * de la faction, choisis parmi trois et deux.)
 *
 * Une carte = une CIBLE (l'arme montée, ou la faction du vaisseau), une STAT, une RARETÉ (son bonus, en part). LE POOL DE
 * L'ARME SE LIT DANS L'ARME : une stat y est si l'arme porte de quoi la changer (des dégâts, un délai, une portée, un
 * rayon, une durée) — les trente-six armes, sans table à tenir. Le pool de la faction est écrit (`STATS_DE_FACTION`).
 * Le même niveau de la même partie propose les mêmes cartes. *Les chances et les bonus des raretés sont de Keko ; le
 * reste est de moi.* PUR : pas de hasard non seedé.
 *
 * LES BONUS S'ADDITIONNENT (Keko, 21/11 : « passe à l'addition » — d'abord ils se multipliaient, carte après carte) :
 * chaque stat de chaque cible garde LA SOMME de ses bonus (`Bonus`), et la configuration se recalcule de celle du
 * décollage, `base × (1 + somme)` — deux « +12 % » font +24 %, dix font +120 % ; la cadence, `délai ÷ (1 + somme)`.
 */
import { CHAMPS_DE_DEGATS, hache, type Arme, type ConfigVaisseau } from './jeu.ts'
import type { Race } from './flotte.ts'

/** LES RARETÉS : leur bonus (une part : 0,05 = +5 %) et leur chance d'être tirée. */
// (`speciale` : LES CARTES SPÉCIALES — voir `MUTATIONS` : jamais tirée au hasard, elle a ses niveaux)
export type Rarete = 'commune' | 'peuCommune' | 'rare' | 'epique' | 'legendaire' | 'speciale'
export const RARETES: { id: Rarete; nom: string; bonus: number; chance: number }[] = [
  { id: 'commune', nom: 'Commune', bonus: 0.05, chance: 0.55 },
  { id: 'peuCommune', nom: 'Peu commune', bonus: 0.08, chance: 0.25 },
  { id: 'rare', nom: 'Rare', bonus: 0.12, chance: 0.13 },
  { id: 'epique', nom: 'Épique', bonus: 0.18, chance: 0.06 },
  { id: 'legendaire', nom: 'Légendaire', bonus: 0.25, chance: 0.01 },
  { id: 'speciale', nom: 'Spéciale', bonus: 0, chance: 0 },
]
export const rareteDe = (id: Rarete): (typeof RARETES)[number] => RARETES.find((r) => r.id === id)!
/**
 * LA TECHNOLOGIE DÉPLACE LES CHANCES, À LA SPELL BRIGADE (Keko, 30/11 : « tu sais comment fonctionne la chance dans Spell
 * Brigade ? » — chaque point de chance y retire 1,2 % aux communes et le rend aux autres raretés ; « ça donnerait quoi une
 * carte avec ce système ? » ; « le texte de la carte un peu vague ») : PAR POINT, −1 % aux communes (leurs 55 % tomberaient
 * à zéro vers 46 points avec 1,2), +0,3 % aux peu communes, +0,3 % aux rares, +0,25 % aux épiques, +0,15 % aux légendaires ;
 * PLUS DE PLAFOND (Keko, 04/12 : « ça me choque pas qu'un joueur qui investisse dans la technologie arrive à un point où les
 * communes ne peuvent plus apparaître ») : à 50 points, 5 / 40 / 28 / 18,5 / 8,5 % ; au-delà de 55, les communes sont à zéro
 * et ce qu'elles perdent encore se prend aux peu communes (le cumul négatif les mange), puis aux rares : à 90 points,
 * 0 / 17 / 40 / 28,5 / 14,5 %. D'abord plafonnée à 50. D'abord, le 30/11, une chance de monter d'un cran tirée comme un
 * critique : trop timide en haut (3,4 % de légendaires à 50 points).
 */
export const CHANCE_PAR_POINT: Record<Rarete, number> = { commune: -0.01, peuCommune: 0.003, rare: 0.003, epique: 0.0025, legendaire: 0.0015, speciale: 0 }
/** La rareté d'un tirage `u` de [0, 1[ : les chances cumulées — déplacées par `technologie` (en part : 0,1 = 10 points). */
export function rareteTiree(u: number, technologie = 0): Rarete {
  const points = Math.max(0, technologie * 100)
  let cumul = 0
  for (const r of RARETES) {
    cumul += r.chance + CHANCE_PAR_POINT[r.id] * points
    if (u < cumul) return r.id
  }
  return 'commune'
}

/**
 * LE POOL CLASSIQUE (Keko, 21/11 : « chance de critique, dégâts des coups critiques, dégâts : ce qui est commun à toutes
 * les armes ; ensuite, zone d'effet pour les armes de type zone, portée pour les armes qui utilisent une portée,
 * cadence pour les armes qui se déclenchent à intervalles réguliers, dégâts du feu pour les armes qui appliquent le feu
 * — uniquement les dégâts périodiques de l'effet —, l'effet corrosif — la vulnérabilité qu'il cause — et le
 * ralentissement du givre » ; et « la durée des armes posées », choisie parmi quatre oublis. Le nombre de projectiles ou
 * de créatures, « extrêmement puissant », est gardé de côté.)
 */
// (LA PORTÉE FAIT AUSSI LA ZONE — Keko, 22/11 : « on peut pas fusionner la portée et la zone, en considérant que la portée
// d'une zone est son rayon ? » puis « va pour Portée qui fait les deux » : une seule carte, qui allonge le tir ET agrandit
// tout ce qui est une zone — voir rmeAmelioree ; plus de carte « Zone »)
export type StatDArme = 'degats' | 'critique' | 'critiques' | 'cadence' | 'portee' | 'feu' | 'corrosion' | 'givre' | 'electrocution'
/**
 * LES CARTES DE FACTION (Keko, 21/11) : pour toutes, le blindage (les points de vie des Xénoïdes), la vitesse, la
 * maniabilité, l'aimant (la distance) et l'expérience (+X % par pépite) ; l'Empire, la RÉCUPÉRATION (22/11 : la chance
 * qu'une roche détruite fasse tomber une plaque — la réparation et « +1 plaque », du 21/11, sont parties) ; les
 * Xénoïdes, la régénération ; les Vectrans, LA CAPACITÉ du bouclier seule (« on ne touche pas au temps qu'il
 * met à se régénérer ») ; les Yhg'tharr, la chance de déphasage, EN POINTS à l'échelle (+1 à +5 points selon la rareté,
 * choisi parmi trois : en relatif, une carte valait à peine +0,2 point), pas sa durée.
 */
//
// (L'EMPIRE N'A PLUS QU'UNE CARTE À LUI, LA RÉCUPÉRATION — Keko, 22/11 : « il a deux cartes alors que les autres n'en ont
// qu'une, et une des deux ne peut arriver qu'en légendaire ; on vire la carte qui augmente le nombre de plaques ; les
// plaques ne se régénèrent plus avec le temps » ; la carte : « augmente les chances d'obtenir des plaques en détruisant
// les astéroïdes » — voir `recuperation` dans `jeu.ts`. La réparation et « +1 plaque » sont parties. Depuis le 23/11, les
// plaques tombent des insectes, plus des astéroïdes : la carte grandit leur chance.)
export type StatDeFaction = 'blindage' | 'moteur' | 'maniabilite' | 'aimant' | 'experience' | 'recuperation' | 'regeneration' | 'bouclier' | 'dephasage' | 'technologie'
// (LA TECHNOLOGIE, AU POOL COMMUN DES QUATRE — Keko, 30/11 : « une carte "technologie" qui correspond à la chance ; on suit
// la distribution des critiques, avec les +X % de chance d'obtenir de meilleures améliorations » : en points comme le
// critique, voir `EN_POINTS`, `ConfigVaisseau.technologie`, `proposer`)
export const STATS_DE_FACTION: Record<Race, StatDeFaction[]> = {
  humains: ['blindage', 'recuperation', 'moteur', 'maniabilite', 'aimant', 'experience', 'technologie'],
  essaim: ['blindage', 'regeneration', 'moteur', 'maniabilite', 'aimant', 'experience', 'technologie'],
  etheres: ['blindage', 'bouclier', 'moteur', 'maniabilite', 'aimant', 'experience', 'technologie'],
  innommes: ['blindage', 'dephasage', 'moteur', 'maniabilite', 'aimant', 'experience', 'technologie'],
}
/** Les cartes qui ne paraissent qu'à une rareté (aucune depuis le départ de « +1 plaque », 22/11). */
export const SEULEMENT_EN: Partial<Record<StatDArme | StatDeFaction, Rarete>> = {}
/**
 * LES CHANCES SE COMPTENT EN POINTS, À L'ÉCHELLE DE LA RARETÉ (le déphasage — Keko ; le critique, pareil : en relatif,
 * « +12 % » d'1 % de chance n'en faisait que 1,12) : la commune +2 points, la légendaire +10 (Keko, 22/11 : « plutôt
 * que 1, 2, 3, 4, 5, on fait 2, 4, 6, 8, 10 » pour le critique, puis « passe le déphasage en 2, 4, 6, 8, 10 »).
 */
export const POINTS_DE_CHANCE: Record<Rarete, number> = { commune: 0.02, peuCommune: 0.04, rare: 0.06, epique: 0.08, legendaire: 0.1, speciale: 0 }
/**
 * LES STATS DES CARTES « TOUTES LES ARMES » : celles d'une arme, critique compris (Keko, 22/11 : « une carte critique
 * globale deux fois moins forte qui concerne toutes les armes, comme pour le reste ») ; une
 * carte n'est proposée que si une arme portée au moins a cette stat, et son bonus est LA MOITIÉ de celui de la rareté.
 */
export const STATS_GLOBALES: StatDArme[] = ['degats', 'critique', 'critiques', 'cadence', 'portee', 'feu', 'corrosion', 'givre', 'electrocution']
export const PART_GLOBALE = 0.5
/**
 * LES ÉTATS — LE FEU, LA CORROSION, LE GIVRE — NE SE PRENNENT QUE POUR TOUTES LES ARMES (Keko, 23/11 : « supprimer les
 * cartes de givre, corrosion et feu propres aux armes ; à partir du moment où on a une attaque qui applique la corrosion,
 * le feu ou la glace, on débloque la carte qui l'augmente pour toutes les armes ; une augmentation d'un état concerne
 * toujours toutes les armes ») : plus de carte d'état à une arme ; la carte « toutes les armes » paraît dès qu'une arme
 * portée applique l'état, et, seule à le faire, ELLE VAUT LE BONUS ENTIER de sa rareté (pas la moitié des autres).
 */
// (… ET L'ÉLECTROCUTION, la quatrième — Keko, 24/11 — voir `Arme.electrocution`)
export const ETATS: ReadonlySet<StatDArme> = new Set<StatDArme>(['feu', 'corrosion', 'givre', 'electrocution'])
const EN_POINTS: ReadonlySet<string> = new Set(['critique', 'dephasage', 'technologie'])

/**
 * LA CIBLE D'UNE CARTE : une arme, la faction — ou TOUTES LES ARMES (Keko, 22/11 : « des catégories globales à toutes
 * les armes, mais divisées par 2 — +X % aux dégâts, à la cadence, à la zone de toutes les armes ; avant, il faut
 * vérifier que le joueur possède au moins une arme qui a un rapport avec la zone » — voir `STATS_GLOBALES`).
 */
export type Cible = { sorte: 'arme'; arme: string } | { sorte: 'faction'; race: Race } | { sorte: 'armes' }
export type Talent = {
  id: string
  cible: Cible
  stat: StatDArme | StatDeFaction | 'mutation'
  rarete: Rarete
  /** Le bonus, en part (0,12 = +12 %). */
  bonus: number
  /** Une carte spéciale : laquelle (voir `MUTATIONS`). */
  mutation?: string
  /** UNE LÉGENDAIRE À LA PLACE D'UNE SPÉCIALE (voir `proposer`) : prise, elle compte comme une spéciale prise. */
  tientLieu?: boolean
  /** FACE CACHÉE (Mystère, la relique — voir `ConfigVaisseau.mystere`) : elle ne se révèle qu'à la prise. */
  cachee?: boolean
}
/** LES BONUS DU VOL : par cible et par stat, la somme des bonus pris (en part) ; les cartes spéciales prises, dans l'ordre. */
export type Bonus = { id: string; cible: Cible; stat: StatDArme | StatDeFaction | 'mutation'; somme: number; /** Combien de cartes font cette somme (une sans le nombre ; voir `bilanDesArmes`). */ n?: number }[]
/** Les bonus, une carte de plus : sa somme grossit de son bonus. */
export function ajouterLeBonus(b: Bonus, ta: Talent): Bonus {
  const deja = b.find((x) => x.id === ta.id)
  const avec: Bonus = deja === undefined ? [...b, { id: ta.id, cible: ta.cible, stat: ta.stat, somme: ta.bonus }] : b.map((x) => (x === deja ? { ...x, somme: x.somme + ta.bonus, n: (x.n ?? 1) + 1 } : x))
  // (une légendaire prise à la place d'une spéciale la compte — une spéciale sans effet, voir `mutationsPrises`)
  return ta.tientLieu === true ? [...avec, { id: `mutation:${LEGENDAIRE_A_LA_PLACE}${avec.filter((x) => x.id.startsWith(`mutation:${LEGENDAIRE_A_LA_PLACE}`)).length}`, cible: ta.cible, stat: 'mutation', somme: 0 }] : avec
}
/** Le nom des spéciales « prises » par une légendaire tenant lieu (voir `proposer`). */
const LEGENDAIRE_A_LA_PLACE = 'legendaire-'
/**
 * LA FLAQUE DE LA DISSOLUTION GRANDIT ET DURE AVEC LES CARTES DES ARMES QUI RONGENT (Keko, 01/12 : « la taille et la durée
 * de la flaque sont affectées par les cartes de zone et de durée ») : la flaque n'est à aucune arme ; elle prend les cartes
 * « Zone / portée » et « Cadence / durée » de l'arme qui ronge le mieux servie — les siennes, et celles de toutes les armes.
 */
// (… ET L'EXPLOSION DE LA COMBUSTION, par les armes qui ENFLAMMENT — Keko, 01/12 : « augmentée en taille par les cartes
// de zone, on prend le même modèle » ; sa zone seulement)
function facteursDeLaFlaque(c: ConfigVaisseau, b: Bonus, rongeuse: (a: Arme) => boolean = (a) => corrodeDe(a).length > 0): { zone: number; duree: number } {
  const rongent = c.armes.filter(rongeuse).map((a) => a.id)
  if (rongent.length === 0) return { zone: 1, duree: 1 }
  const somme = (id: string, stat: 'portee' | 'cadence'): number =>
    b.filter((x) => x.stat === stat && (x.cible.sorte === 'armes' || (x.cible.sorte === 'arme' && x.cible.arme === id))).reduce((s, x) => s + x.somme, 0)
  return { zone: agrandissement(Math.max(...rongent.map((id) => somme(id, 'portee')))), duree: 1 + Math.max(...rongent.map((id) => somme(id, 'cadence'))) }
}
/** LA CONFIGURATION AVEC SES BONUS : celle du décollage, chaque stat à `base × (1 + somme)`. */
export function avecLesBonus(base: ConfigVaisseau, b: Bonus): ConfigVaisseau {
  let c = base
  // LES CARTES SPÉCIALES D'ABORD, dans l'ordre où on les a prises (une carte spéciale change la configuration elle-même —
  // voir `MUTATIONS` ; une carte d'élément aussi, malgré sa cible « toutes les armes », 24/11), PUIS LES CARTES NORMALES
  // PAR-DESSUS — Keko, 26/11 : « s'assurer que Impulsion et Détonation prennent bien en compte les cartes Zone et portée » :
  // une « Zone et portée » prise avant l'Impulsion grandissait une arme qui n'avait pas encore de zone, et l'onde restait à 16
  for (const x of b) if (x.stat === 'mutation') c = [...MUTATIONS, ...RELIQUES, ...RELIQUES_COMMUNES].find((mu) => `mutation:${mu.id}` === x.id)?.appliquer(c) ?? c
  // (LES CARTES D'UNE ARME ET CELLES DE TOUTES LES ARMES S'ADDITIONNENT, PUIS S'APPLIQUENT UNE FOIS — Keko, 04/12 : « il faut
  // vraiment empêcher qu'elles soient multiplicatives entre elles » : +50 % au laser et +20 % à toutes les armes font +70 %,
  // plus ×1,5 × 1,2 = ×1,8 ; la somme par arme et par stat, appliquée à la fin)
  const sommes = new Map<string, Map<StatDArme, number>>()
  const ajouter = (arme: string, stat: StatDArme, k: number): void => {
    const s = sommes.get(arme) ?? new Map<StatDArme, number>()
    s.set(stat, (s.get(stat) ?? 0) + k)
    sommes.set(arme, s)
  }
  for (const x of b) {
    // (« toutes les armes » vient à la fin, ci-dessous : il vaut aussi pour une arme prise après lui)
    if (x.stat === 'mutation' || x.cible.sorte === 'armes') continue
    // (le critique d'une arme est à elle : la chance en points, les dégâts critiques en points du facteur — 150 % +12 % : 162 %)
    if (x.cible.sorte === 'arme') ajouter(x.cible.arme, x.stat as StatDArme, x.somme)
    else c = factionAmelioree(c, x.stat as StatDeFaction, x.somme)
  }
  // TOUTES LES ARMES : chaque arme portée qui a cette stat — même prise après la carte
  c = { ...c, flaqueDeDissolution: facteursDeLaFlaque(c, b), explosionDeCombustion: facteursDeLaFlaque(c, b, (a) => statsDeLArme(a).includes('feu')).zone, auraGlaciale: facteursDeLaFlaque(c, b, (a) => statsDeLArme(a).includes('givre')).zone }
  for (const x of b) {
    if (x.cible.sorte !== 'armes' || x.stat === 'mutation') continue
    const stat = x.stat as StatDArme
    // (le critique de toutes les armes est celui du vaisseau, que chaque arme ajoute au sien)
    if (stat === 'critique') c = { ...c, passifs: { ...c.passifs, critique: c.passifs.critique + x.somme } }
    else if (stat === 'critiques') c = { ...c, passifs: { ...c.passifs, critiqueFacteur: c.passifs.critiqueFacteur + x.somme } }
    // (la brûlure unique du vortex grandit avec la carte « Brûlure » — voir `ConfigVaisseau.brulureDesEtats`)
    else {
      if (stat === 'feu' && c.brulureDesEtats > 0) c = { ...c, brulureDesEtats: c.brulureDesEtats * (1 + x.somme) }
      // (UNE CARTE D'ÉTAT GRANDIT TOUS LES EFFETS DE SON ÉLÉMENT — Keko, 24/11 — ceux de ses armes, et ceux de ses cartes
      // spéciales : voir `ConfigVaisseau.renforts`)
      if (ETATS.has(stat)) c = { ...c, renforts: { ...c.renforts, [stat]: c.renforts[stat as keyof ConfigVaisseau['renforts']] + x.somme } }
      // (une fois par arme, même si deux places portent la même)
      for (const id of new Set(c.armes.filter((a) => statsDeLArme(a).includes(stat)).map((a) => a.id))) ajouter(id, stat, x.somme)
    }
  }
  // LES SOMMES, appliquées une fois par arme et par stat
  c = { ...c, armes: c.armes.map((a) => [...(sommes.get(a.id) ?? [])].reduce((r, [stat, k]) => armeAmelioree(r, stat, k), a)) }
  return c
}

// ---------------------------------------------------------------- les armes : ce qu'elles portent, ce qu'on y change
/** (les branches d'une arme qui ne sont pas des effets : où elle tourne, d'où elle tire, ses ancres) */
const HORS_DES_EFFETS = new Set(['orbite', 'bouche', 'ancres'])
/** Toutes les valeurs numériques d'une arme sous ces clés, branches d'effet comprises. */
function valeurs(o: unknown, cles: ReadonlySet<string>): number[] {
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return []
  const r: number[] = []
  for (const [cle, v] of Object.entries(o)) {
    if (HORS_DES_EFFETS.has(cle)) continue
    if (typeof v === 'number' && cles.has(cle)) r.push(v)
    else r.push(...valeurs(v, cles))
  }
  return r
}
/** L'arme où chaque valeur positive sous ces clés est changée par `f` (les branches d'effet comprises, pas les autres). */
function changer<A>(a: A, cles: ReadonlySet<string>, f: (v: number) => number): A {
  const passe = (o: unknown): unknown => {
    if (o === null || typeof o !== 'object' || Array.isArray(o)) return o
    const r: Record<string, unknown> = {}
    for (const [cle, v] of Object.entries(o)) r[cle] = HORS_DES_EFFETS.has(cle) ? v : typeof v === 'number' && cles.has(cle) ? (v > 0 ? f(v) : v) : passe(v)
    return r
  }
  return passe(a) as A
}
// (… ET `eclat`, le rayon de l'effondrement de la Singularité — 22/11 : il restait à sa taille sous les cartes « Zone »)
const CLES_DE_ZONE: ReadonlySet<string> = new Set(['rayon', 'largeur', 'eclat'])
const CLES_DE_CADENCE: ReadonlySet<string> = new Set(['cadence', 'tous'])
/** L'arme a-t-elle une zone (un rayon, une largeur, un éclat) — ce que la carte « Portée » agrandit aussi. */
export const aUneZone = (a: Arme): boolean => valeurs(a, CLES_DE_ZONE).some((v) => v > 0)
/** (les branches de ce qu'une arme POSE — tourelles, balises, mines, œufs — et leur durée) */
// (… ET LA BOULE QUI DURE — la bobine tesla, l'orbe de plasma —, Keko, 26/11 : « pourquoi la carte de durée n'est pas
// associée à la bobine ? ça pourrait la faire durer plus longtemps » ; elle n'était qu'un tir qui avance)
// (LA DURÉE EST CELLE DE CE QUI A UNE VIE À SOI — Keko, 26/11 : « faire durer plus longtemps une invocation, comme une
// créature, une tourelle, ou la bobine tesla, qui est une forme de tourelle […] ça ne concerne pas les traînées, les zones
// enflammées, les zones gelées » : la flaque de napalm en sort, la balise laser y entre)
// (… ET LA BOUTURE DE LA TENTACULE — Keko, 27/11 : « la durée du tentacule est affectée par les cartes qui jouent sur la durée »)
// (… « CADENCE ET DURÉE », UNE SEULE CARTE — Keko, 27/11 : la carte « Durée » de la tentacule « ne sert que lors du critique,
// c'est pas hyper clair pour le joueur » ; puis, portée et zone séparées un instant : « ou alors on fusionne zone et portée,
// mais aussi cadence et durée ? » — « ok fusionne » : plus de carte « Durée » ; la carte de cadence fait aussi durer ce qui
// a une vie à soi, la bouture comprise. Toutes les armes ont les mêmes cinq cartes.)
// (… ET LA NUÉE FILLE de l'Essaimage — Keko, 27/11 : « la durée augmente le temps du deuxième essaim »)
const POSEES = ['pose', 'balise', 'mine', 'ponte', 'sphere', 'lien', 'bouture', 'essaimage', 'amorce'] as const
const CLES_DU_FEU: ReadonlySet<string> = new Set(['dpsBrulure'])
const CLES_DU_GIVRE: ReadonlySet<string> = new Set(['ralenti'])
/** Ce que l'arme pose, et sa durée. */
const poseesDe = (a: Arme): { cle: (typeof POSEES)[number]; duree: number }[] => POSEES.flatMap((cle) => {
  const b = (a as Record<string, unknown>)[cle] as { duree?: number } | undefined
  return b !== undefined && typeof b.duree === 'number' && b.duree > 0 ? [{ cle, duree: b.duree }] : []
})
/** L'arme corrode-t-elle (son acide, ses mines, sa traînée) — et de combien rend-elle vulnérable. */
/**
 * LA CORROSION DU VORTEX MAJORE DE 20 % (Keko, 23/11 : 25 % au lieu de 35 % ; 24/11 : « passe l'augmentation des dégâts
 * subis par corrosion à 20 % au lieu de 25 % ») : toutes ses sources — la carte Corrosion du laser, l'acide, les mines, les
 * traînées des vaisseaux — à 20 % ; la carte « Corrosion » grandit ce bonus ; le Nova Drifter garde les 35 % de ses fiches.
 * (… 25 % — Keko, 01/12 : « passer l'augmentation de dégâts subis de base de l'effet acide à 25 % au lieu de 20 % »)
 */
export const CORROSION_DU_VORTEX = 0.25
/** L'arme dont chaque corrosion vaut `bonus` (voir `CORROSION_DU_VORTEX`). */
export function corrosionPosee(a: Arme, bonus: number): Arme {
  return {
    ...a,
    ...(a.crachat !== undefined && a.crachat.acide.bonus > 0 ? { crachat: { ...a.crachat, acide: { ...a.crachat.acide, bonus } } } : {}),
    ...(a.mine?.corrosion !== undefined ? { mine: { ...a.mine, corrosion: { ...a.mine.corrosion, bonus } } } : {}),
    ...(a.givre?.corrosion !== undefined ? { givre: { ...a.givre, corrosion: { ...a.givre.corrosion, bonus } } } : {}),
    ...(a.parasite?.acide !== undefined ? { parasite: { ...a.parasite, acide: { ...a.parasite.acide, bonus } } } : {}),
    ...(a.corrosif !== undefined ? { corrosif: { ...a.corrosif, bonus } } : {}),
  }
}
/**
 * L'ÉLECTROCUTION DU VORTEX (Keko, 24/11 — voir `Arme.electrocution`) : posée sur les armes électriques de la Sentinelle —
 * les drones à arcs, la chaîne d'éclairs, la tempête. *Chiffres de moi, à rejuger* : 20 % de chance par coup direct, un
 * arc de 20 (les dégâts d'un arc de drone) à 45 au plus (le saut de la chaîne) ; la durée, celle des états (6 s).
 */
// (L'ARC À 60, LE MÊME PARTOUT — Keko, 24/11 : « 20 me paraît trop faible comparé aux dégâts de brûlure » — voir
// `ConfigVaisseau.arcDElectrocution`, qui le tient)
export const ELECTROCUTION_DU_VORTEX = { duree: 6, chance: 0.2, degats: 60, saut: 45 }
/** L'arme électrique de la Sentinelle électrocute (voir `ELECTROCUTION_DU_VORTEX`) ; les autres, telles quelles. */
export const electrocutionPosee = (a: Arme): Arme => (a.eclair === true || a.chaine !== undefined || a.aura !== undefined ? { ...a, electrocution: { ...ELECTROCUTION_DU_VORTEX } } : a)
export const corrodeDe = (a: Arme): number[] => [a.crachat?.acide.bonus, a.mine?.corrosion?.bonus, a.givre?.corrosion?.bonus, a.parasite?.acide?.bonus, a.corrosif?.bonus].filter((b): b is number => b !== undefined && b > 0)

/**
 * LA PART DE VITESSE QU'ÔTE LE GIVRE pour une part brute `x` (celle de l'arme, × (1 + les cartes « Givre ») — Keko, 01/12) :
 * telle quelle jusqu'à 75 %, puis dégressive sans jamais atteindre 100 % : 1 − 0,25 / (1 + (x − 0,75) / 0,25), qui part à la
 * même pente. Depuis 50 % : +50 %, 75 % ; +75 %, 83 % ; +100 %, 88 % ; +150 %, 92 % ; +200 %, 94 %.
 */
export function ralentissementDuGivre(x: number): number {
  return x <= 0.75 ? x : 1 - 0.25 / (1 + (x - 0.75) / 0.25)
}
/** LE POOL D'UNE ARME : le commun (dégâts, critique), puis ce qu'elle porte. */
export function statsDeLArme(a: Arme): StatDArme[] {
  const s: StatDArme[] = ['degats', 'critique', 'critiques']
  // (la cadence, ou une durée : c'est la même carte — voir `POSEES`)
  if ((a.cadence > 0 && Number.isFinite(a.cadence)) || poseesDe(a).length > 0) s.push('cadence')
  // (la portée, ou une zone : son rayon est sa portée)
  if (a.portee > 0 || aUneZone(a)) s.push('portee')
  // (… ou un tir qui enflamme : les Lucioles de la Nuée, la Thermite, les Incendiaires — la carte « Brûlure » ne leur était pas proposée)
  if (valeurs(a, CLES_DU_FEU).some((v) => v > 0) || a.incendiaire !== undefined) s.push('feu')
  if (corrodeDe(a).length > 0) s.push('corrosion')
  if (valeurs(a, CLES_DU_GIVRE).some((v) => v > 0 && v < 1)) s.push('givre')
  if (a.electrocution !== undefined) s.push('electrocution')
  return s
}
/**
 * L'ARME AMÉLIORÉE de `k` (la somme des bonus) sur `stat` : `base × (1 + k)`. Les dégâts restent des entiers et montent
 * d'un au moins ; la cadence raccourcit aussi l'intervalle de ce qu'elle pose ; le ralentissement grandit la part de
 * vitesse ÔTÉE (un insecte au ralenti 0,5 perd la moitié de sa vitesse ; +20 % : 0,6, il en garde 0,4 — un dixième au
 * moins). Le critique est à l'arme (`Arme.critique`), celui de toutes les armes au vaisseau.
 */
/** CE QUE « ZONE / PORTÉE » FAIT D'UN RAYON OU D'UNE PORTÉE : la racine de 1 + la somme (la surface suit la somme). */
export const agrandissement = (k: number): number => Math.sqrt(Math.max(0.01, 1 + k))
export function armeAmelioree(a: Arme, stat: StatDArme, k: number): Arme {
  switch (stat) {
    case 'degats':
      return changer(a, CHAMPS_DE_DEGATS, (v) => Math.max(v + 1, Math.round(v * (1 + k))))
    case 'cadence': {
      // (plus souvent, ET PLUS LONGTEMPS : ce que l'arme pose dure d'autant plus — « Cadence et durée »)
      const r: Record<string, unknown> = { ...changer(a, CLES_DE_CADENCE, (v) => v / (1 + k)) }
      for (const { cle } of poseesDe(a)) r[cle] = { ...(r as Record<string, object>)[cle], duree: (a as unknown as Record<string, { duree: number }>)[cle].duree * (1 + k) }
      // (… ET LES TRAÎNÉES DURENT D'AUTANT — Keko, 06/12 : « on va faire comme pour l'acide : à partir de maintenant, les
      // traînées sont prises en compte par les durées » ; d'abord, le 26/11, « ça ne concerne pas les traînées » : la Comète
      // du lance-flammes, la traînée de givre ou d'acide semée derrière le vaisseau, celle de la boule de la bobine (Haute
      // tension), le sillon du railgun, la traînée de feu du balayage)
      const ar = r as Arme
      const plus = (d: number): number => d * (1 + k)
      if (ar.flamme?.chemin !== undefined) r.flamme = { ...ar.flamme, chemin: { ...ar.flamme.chemin, duree: plus(ar.flamme.chemin.duree) } }
      if (ar.givre !== undefined) r.givre = { ...ar.givre, duree: plus(ar.givre.duree) }
      if (ar.sphere?.trainee !== undefined) r.sphere = { ...ar.sphere, trainee: { ...ar.sphere.trainee, duree: plus(ar.sphere.trainee.duree) } }
      if (ar.sillon !== undefined) r.sillon = { ...ar.sillon, duree: plus(ar.sillon.duree) }
      if (ar.balayage?.trainee !== undefined) r.balayage = { ...ar.balayage, trainee: { ...ar.balayage.trainee, duree: plus(ar.balayage.trainee.duree) } }
      // (… ET LE RAYON TRACE PLUS VITE — Keko, 06/12 : « si je mets 500 %, ça ne réduit pas tant que ça » : seule l'attente
      // était divisée, le tracé (0,7 s) restait — ×2,9 au lieu de ×6 ; « ok pour le 1 » : le tracé est divisé comme elle, le
      // cycle entier suit la cadence)
      const rb = r.balayage as Arme['balayage']
      // (… LE PILIER EST UNE CHOSE QUI A UNE VIE À SOI : il tombe plus souvent — `tous`, plus haut — ET DURE d'autant)
      // (… ET L'ÉTINCELLE AUSSI, Keko, 07/12 : « pour l'étincelle, c'est juste la durée »)
      // (… ET LE FLÉAU TOURNE PLUS VITE — Keko, 07/12 : « la cadence doit augmenter la vitesse de rotation autour du
      // vaisseau » ; elle ne faisait rien ; son délai entre deux coups sur un même ennemi raccourcit d'autant, sinon il
      // passait sans frapper au-delà de ×2,8)
      // (… ET LA TOUPIE DE LA SCIE TOURNE PLUS LONGTEMPS — Keko, 08/12 : « Cadence / durée allonge l'arrêt »)
      if (ar.scie?.toupie !== undefined) r.scie = { ...ar.scie, toupie: { ...ar.scie.toupie, duree: plus(ar.scie.toupie.duree) } }
      if (ar.fleau !== undefined) r.fleau = { ...ar.fleau, vitesse: ar.fleau.vitesse * (1 + k), rebond: ar.fleau.rebond / (1 + k) }
      if (rb !== undefined) r.balayage = { ...rb, duree: rb.duree / (1 + k), ...(rb.pilier === undefined ? {} : { pilier: { ...rb.pilier, duree: plus(rb.pilier.duree) } }), ...(rb.etincelle === undefined ? {} : { etincelle: { ...rb.etincelle, duree: plus(rb.etincelle.duree) } }) }
      return r as Arme
    }
    case 'portee': {
      // (DÉGRESSIVE — Keko, 06/12 : « un aspect un peu dégressif aux cartes de zone portée ; à plus de 200 %, le
      // lance-flammes prend quasiment la moitié de l'écran » : le rayon grandit comme la RACINE du bonus, la SURFACE comme
      // le bonus — +100 % de zone, deux fois la surface, ×1,41 le rayon ; +300 %, ×2 ; à la façon de Spell Brigade, où la
      // taille compte en surface ; tout ce que la carte allonge suit la même courbe — voir `agrandissement`)
      const g = agrandissement(k)
      // (le tir va plus loin — sa portée, la vie de ses projectiles —, et tout ce qui est une zone grandit d'autant)
      // (… ET LE RICOCHET VA CHERCHER PLUS LOIN — Keko, 26/11 : « le ricochet doit aussi prendre en compte la zone et
      // portée pour la distance de ricochet » ; il restait à 80)
      const z00 = changer(a, CLES_DE_ZONE, (v) => v * g)
      // (… ET LE CÔNE DU LANCE-FLAMMES S'OUVRE D'AUTANT — Keko, 05/12 : « que le cône soit affecté par les cartes de portée et
      // de zone » : son demi-angle, jusqu'à un demi-cercle)
      const z0 = z00.flamme === undefined ? z00 : { ...z00, flamme: { ...z00.flamme, cone: Math.min(Math.PI / 2, z00.flamme.cone * g) } }
      const z1 = z0.ricochet === undefined ? z0 : { ...z0, ricochet: { ...z0.ricochet, portee: z0.ricochet.portee * g } }
      // (… ET L'ÉCLAIR DE LA CONDUCTION SAUTE PLUS LOIN — Keko, 26/11 ; il restait à 45)
      const rb = z1.sphere?.foudre?.rebonds
      const z2a = rb === undefined ? z1 : { ...z1, sphere: { ...z1.sphere!, foudre: { ...z1.sphere!.foudre!, rebonds: { ...rb, saut: rb.saut * g } } } }
      // (… ET LES ARCS DE L'ORAGE AUSSI — voir `Arme.sphere.foudre.eventail`)
      const ea = z2a.sphere?.foudre?.eventail
      const z2 = ea === undefined ? z2a : { ...z2a, sphere: { ...z2a.sphere!, foudre: { ...z2a.sphere!.foudre!, eventail: { ...ea, saut: ea.saut * g } } } }
      // (… ET LES ÉCLATS D'UNE EXPLOSION VONT PLUS LOIN — la Fragmentation des grenades, Keko, 26/11 : l'explosion grandissait,
      // ses éclats restaient à 40, 160 × 0,25 ; leur vie s'allonge, leur vitesse ne change pas)
      const z3 = z2.fragments === undefined ? z2 : { ...z2, fragments: { ...z2.fragments, vie: z2.fragments.vie * g } }
      // (… ET DES DRONES CHASSENT PLUS LOIN — la Chasse de l'escorte, 26/11 : sa proie se choisit à `laisse` du vaisseau,
      // qui restait à 160 ; en chasse ils tournent à 34 de leur cible, la portée de leurs balles ne leur servait à rien)
      const z4 = z3.orbite?.laisse === undefined ? z3 : { ...z3, orbite: { ...z3.orbite, laisse: z3.orbite.laisse * g } }
      // (… ET L'ARC D'ÉLECTROCUTION SAUTE PLUS LOIN — Keko, 30/11 : « s'assurer que la portée de l'arc électrique est bien
      // affectée par les cartes de portée » : elle ne l'était pas, il restait à 45 ; le saut de l'arme qui électrocute)
      const z5a = z4.electrocution === undefined ? z4 : { ...z4, electrocution: { ...z4.electrocution, saut: z4.electrocution.saut * g } }
      // (… ET LE REBOND DE LA MITRAILLEUSE VA PLUS LOIN, comme le Ricochet du laser)
      const z5 = z5a.rebond === undefined ? z5a : { ...z5a, rebond: { ...z5a.rebond, portee: z5a.rebond.portee * g } }
      // (… ET LE TRAIT DU RAYON S'ALLONGE, VISE PLUS LOIN, SON Z S'OUVRE — Keko, 06/12 : « est-ce que les cartes de zone et
      // portée augmentent la longueur des segments du rayon ? » ; non, ni la distance où il choisit sa cible — « ok, fais ça » :
      // `longueur`, `trace.avant` et `apres`)
      const bl = z5.balayage
      // (… ET LE PILIER TOMBE PLUS LOIN — son rayon, lui, est une zone, déjà agrandi)
      const z7 = bl === undefined ? z5 : { ...z5, balayage: { ...bl, longueur: bl.longueur * g, ...(bl.trace === undefined ? {} : { trace: { ...bl.trace, avant: bl.trace.avant * g, apres: bl.trace.apres * g } }), ...(bl.pilier === undefined ? {} : { pilier: { ...bl.pilier, portee: bl.pilier.portee * g } }) } }
      // (… ET LA CHAÎNE DU FLÉAU S'ALLONGE AVEC SA MASSE — Keko, 07/12 : « on augmente la taille de la massue, mais aussi
      // la taille de la chaîne, que la massue ne se superpose pas au vaisseau » : chaîne, masse et prise du même facteur ;
      // seule la masse grandissait, au dessin)
      const fl = z7.fleau
      const z8 = fl === undefined ? z7 : { ...z7, fleau: { ...fl, longueur: fl.longueur * g, prise: fl.prise * g } }
      return a.portee > 0 ? { ...z8, portee: a.portee * g, vie: a.vie * g } : z8
    }
    case 'feu':
      return changer(a, CLES_DU_FEU, (v) => Math.max(v + 1, Math.round(v * (1 + k))))
    case 'corrosion':
      return {
        ...a,
        ...(a.crachat !== undefined ? { crachat: { ...a.crachat, acide: { ...a.crachat.acide, bonus: a.crachat.acide.bonus * (1 + k) } } } : {}),
        ...(a.mine?.corrosion !== undefined ? { mine: { ...a.mine, corrosion: { ...a.mine.corrosion, bonus: a.mine.corrosion.bonus * (1 + k) } } } : {}),
        ...(a.givre?.corrosion !== undefined ? { givre: { ...a.givre, corrosion: { ...a.givre.corrosion, bonus: a.givre.corrosion.bonus * (1 + k) } } } : {}),
        ...(a.parasite?.acide !== undefined ? { parasite: { ...a.parasite, acide: { ...a.parasite.acide, bonus: a.parasite.acide.bonus * (1 + k) } } } : {}),
        ...(a.corrosif !== undefined ? { corrosif: { ...a.corrosif, bonus: a.corrosif.bonus * (1 + k) } } : {}),
      }
    // (LE RALENTISSEMENT GRANDIT, DÉGRESSIF AU-DELÀ DE 75 % — Keko, 01/12 : « comme pour la réduction des dégâts de l'acide ;
    // très facile de monter jusqu'à 75, ensuite dégressif » ; d'abord sans courbe, la vitesse gardée à 10 % au moins —
    // voir `ralentissementDuGivre`)
    case 'givre':
      return changer(a, CLES_DU_GIVRE, (v) => (v < 1 ? 1 - ralentissementDuGivre((1 - v) * (1 + k)) : v))
    // (LA CARTE « ÉLECTROCUTION » GRANDIT LA CHANCE DE L'ARC, en relatif : 20 points +25 % → 25 ; sans plafond, elle se tire
    // comme un critique, point par point, jamais certaine — voir `probaDeCritique`, Keko, 01/12 —
    // Keko, 01/12, retiré puis rendu dans la même heure : « finalement la carte devrait affecter ces chances également ; c'est
    // additif, donc ça ne sera jamais 100 % » ; ses dégâts grandissent par `ConfigVaisseau.renforts`, sa portée par la carte
    // « Zone / portée » de l'arme)
    case 'electrocution':
      return a.electrocution === undefined ? a : { ...a, electrocution: { ...a.electrocution, chance: a.electrocution.chance * (1 + k) } }
    // (LE CRITIQUE EST À L'ARME — Keko, 22/11 : en points, ajoutés à ceux du vaisseau — voir `Arme.critique`)
    case 'critique':
      return { ...a, critique: (a.critique ?? 0) + k }
    case 'critiques':
      return { ...a, critiques: (a.critiques ?? 0) + k }
  }
}
/** La configuration où la faction gagne `k` (la somme des bonus) sur `stat`. */
export function factionAmelioree(c: ConfigVaisseau, stat: StatDeFaction, k: number): ConfigVaisseau {
  const f = 1 + k
  switch (stat) {
    case 'blindage':
      return { ...c, coque: c.coque * f }
    case 'moteur':
      return { ...c, vitesseMax: c.vitesseMax * f, poussee: c.poussee * f }
    case 'maniabilite':
      return { ...c, rotation: c.rotation * f, virage: c.virage * f }
    case 'aimant':
      return { ...c, foreuse: { ...c.foreuse, aimant: c.foreuse.aimant * f } }
    case 'experience':
      return { ...c, invasion: { ...c.invasion, gainXp: (c.invasion.gainXp ?? 1) * f } }
    case 'recuperation':
      // (la chance qu'un insecte fasse tomber une plaque — voir `chanceDePlaque`)
      return { ...c, recuperation: c.recuperation * f }
    case 'regeneration':
      return { ...c, regeneration: c.regeneration * f }
    case 'bouclier':
      return { ...c, bouclier: { ...c.bouclier, points: c.bouclier.points * f } }
    case 'dephasage':
      // (en points : `k` s'ajoute à la chance)
      return { ...c, dephasage: { ...c.dephasage, chance: c.dephasage.chance + k } }
    case 'technologie':
      // (en points aussi : ils déplacent les chances des raretés proposées — voir `rareteTiree`)
      return { ...c, technologie: c.technologie + k }
  }
}

/**
 * LA CARTE « DÉGÂTS CRITIQUES » VAUT TROIS FOIS LE BONUS DE SA RARETÉ (Keko, 04/12 : « la carte de dégâts critiques, étant
 * conditionnelle, ne devrait-elle pas donner un bonus supérieur aux dégâts normaux ? ») : elle ne joue que sur les critiques
 * — à 1 % de chance, elle valait 1 % d'une carte Dégâts, à 34 % moins d'un tiers ; triplée, elle la vaut vers 35 % de
 * chance. Proposée dès le début, sans seuil de chance (Keko).
 */
export const FOIS_DES_CRITIQUES = 3
/** LA CARTE « AIMANT » VAUT DEUX FOIS LE BONUS DE SA RARETÉ (Keko, 10/12 : « je les trouve un peu faibles… peut-être même doubler le pourcentage par carte ; actuellement, c'est pas compétitif avec les autres statistiques »). */
export const FOIS_DE_L_AIMANT = 2
/** Une carte : sa cible, sa stat, sa rareté. */
export function carte(cible: Cible, stat: StatDArme | StatDeFaction, rarete: Rarete): Talent {
  // (une chance, des points à l'échelle ; le reste, le bonus de la rareté)
  // (toutes les armes : la moitié)
  // (un état : le bonus entier — voir `ETATS`)
  // (les dégâts critiques : trois fois — voir `FOIS_DES_CRITIQUES`)
  // (l'aimant : deux fois — voir `FOIS_DE_L_AIMANT`)
  const fois = stat === 'critiques' ? FOIS_DES_CRITIQUES : stat === 'aimant' ? FOIS_DE_L_AIMANT : 1
  const bonus = fois * (cible.sorte === 'armes' ? (stat === 'critique' ? POINTS_DE_CHANCE[rarete] : rareteDe(rarete).bonus) * (ETATS.has(stat as StatDArme) ? 1 : PART_GLOBALE) : EN_POINTS.has(stat) ? POINTS_DE_CHANCE[rarete] : rareteDe(rarete).bonus)
  return { id: `${cible.sorte === 'arme' ? `arme-${cible.arme}` : cible.sorte === 'armes' ? 'armes' : cible.race}:${stat}`, cible, stat, rarete, bonus }
}

// ---------------------------------------------------------------- les cartes spéciales
/**
 * LES CARTES SPÉCIALES (Keko, 22/11 : « des cartes spéciales qui ajoutent une nouvelle arme, qui peut ensuite avoir son
 * propre pool d'amélioration, et d'autres qui modifient l'arme principale dans son gameplay ; au niveau 10, puis 20 et
 * 30, au moins une nouvelle arme et une amélioration de gameplay de l'arme principale — la troisième, un des deux types
 * au hasard ; ensuite, tous les 10 niveaux, des améliorations de gameplay des armes possédées ; le joueur peut avoir
 * jusqu'à 4 armes, ou miser sur une seule arme boostée à fond ; 6 nouvelles armes par faction — chaque vaisseau de la
 * faction peut les avoir — et 6 variations pour chaque arme » ; « 3 variations au choix » après le niveau 30 ; les cartes
 * du premier prototype deviennent des variations). Une carte spéciale est due tous les `NIVEAU_SPECIAL` niveaux ; au
 * premier choix d'un niveau, s'il en est dû une (manquée au délai, elle revient au choix suivant), trois spéciales :
 * pour les `NIVEAUX_MIXTES` premières, des NOUVELLES ARMES (la faction, jusqu'à `ARMES_MAX` armes) et des VARIATIONS DE
 * L'ARME PRINCIPALE, au moins une de chaque ; ensuite, des variations des armes possédées. Chacune se prend une fois.
 * Une nouvelle arme est À PART : son nom, ses dessins, SES CARTES ordinaires (voir `proposer`). Une variation change
 * toutes les armes de son nom (celles qu'elle ajoute comprises : une tourelle, des drones). *Les chiffres sont de moi.*
 */
export const NIVEAU_SPECIAL = 10
export const NIVEAUX_MIXTES = 3
export const ARMES_MAX = 4
// (`element` : une carte d'élément — Keko, 24/11 — voir `ELEMENTAIRES` ; `etat`, l'état qu'une arme portée doit appliquer pour qu'elle paraisse)
export type Mutation = { id: string; arme: string; sorte: 'arme' | 'variation' | 'element' | 'relique'; nom: string; dit: string; race?: Race; etat?: StatDArme; appliquer: (c: ConfigVaisseau) => ConfigVaisseau }
/** L'arme de départ de ce nom (pas une ajoutée par une variation). */
const principale = (c: ConfigVaisseau, id: string): Arme | undefined => c.armes.find((a) => a.id === id && a.ajoutee !== true) ?? c.armes.find((a) => a.id === id)
/** Toutes les armes de ce nom, changées. */
const changerLes = (c: ConfigVaisseau, id: string, f: (a: Arme) => Arme): ConfigVaisseau => ({ ...c, armes: c.armes.map((a) => (a.id === id ? f(a) : a)) })
/** Une arme ajoutée, tirée d'une autre : elle tire tout autour, du centre du vaisseau. */
const ajoutee = (a: Arme, place: number, f: Partial<Arme>): Arme => {
  const { bouche: _b, orbite: _o, ...reste } = a
  return { ...reste, ...f, ajoutee: true, tousSens: true, place }
}
const ajouter = (c: ConfigVaisseau, id: string, f: (a: Arme) => Arme[]): ConfigVaisseau => {
  const a = principale(c, id)
  return a === undefined ? c : { ...c, armes: [...c.armes, ...f(a)] }
}
/** (l'orbite des drones de la Sentinelle) */
const ORBITE_DES_DRONES = { rayon: 20, vitesse: 1.7, laisse: 120, vol: 170, braquage: 7, autour: 26, tour: 2 }
/** `n` drones de l'arme, en orbite, qui partent tirer ses obus sur l'ennemi proche (`decale` : leur place sur l'orbite). */
const drones = (a: Arme, f: Partial<Arme>, n = 2, decale = 0): Arme[] => Array.from({ length: n }, (_, k) => ajoutee(a, 10 + k, { ...f, infaillible: false, orbite: { ...ORBITE_DES_DRONES, phase: decale + (k * 2 * Math.PI) / n } }))
const fois = (a: Arme, k: number): number => Math.max(1, Math.round(a.degats * k))
// (les variations qu'on retrouve d'une arme à l'autre)
const V = {
  tourelle: (a: Arme): Arme[] => [ajoutee(a, 9, { cadence: a.cadence * 0.75, degats: fois(a, 0.6) })],
  incendiaire: (a: Arme): Arme => ({ ...a, incendiaire: { duree: 3, dps: fois(a, 0.6) } }),
  cryo: (a: Arme): Arme => ({ ...a, gel: { duree: 1.5, ralenti: 0.5 } }),
  fragments: (a: Arme): Arme => ({ ...a, fragments: { nombre: 6, degats: fois(a, 0.25), vitesse: 160, vie: 0.25 } }),
  perforant: (a: Arme): Arme => ({ ...a, perforant: true, vie: a.vie * 1.5 }),
  ricochet: (a: Arme): Arme => ({ ...a, ricochet: { rebonds: 2, portee: 80, part: 0.7 } }),
  explosif: (a: Arme): Arme => ({ ...a, zone: { rayon: 12 } }),
  gerbe: (n: number, ecart: number, part: number) => (a: Arme): Arme => ({ ...a, gerbe: { nombre: n, ecart }, degats: fois(a, part) }),
  lourd: (a: Arme): Arme => ({ ...a, zone: a.zone === undefined ? undefined : { rayon: a.zone.rayon * 1.6 }, degats: fois(a, 1.3), cadence: a.cadence * 1.4 }),
}
const variation = (id: string, arme: string, nom: string, dit: string, appliquer: (c: ConfigVaisseau) => ConfigVaisseau): Mutation => ({ id, arme, sorte: 'variation', nom, dit, appliquer })
/** Une carte d'élément : elle paraît si une arme portée applique `etat`, et allume sa règle (voir `ConfigVaisseau.elementaires`). */
const element = (id: string, etat: StatDArme, nom: string, dit: string, regle: keyof ConfigVaisseau['elementaires']): Mutation => ({ id, arme: '', sorte: 'element', etat, nom, dit, appliquer: (c) => ({ ...c, elementaires: { ...c.elementaires, [regle]: true } }) })
const changerA = (arme: string, f: (a: Arme) => Arme) => (c: ConfigVaisseau): ConfigVaisseau => changerLes(c, arme, f)
const ajouterA = (arme: string, f: (a: Arme) => Arme[]) => (c: ConfigVaisseau): ConfigVaisseau => ajouter(c, arme, f)

/** LES NOUVELLES ARMES D'UNE FACTION (aux chiffres du vortex, ses dégâts fois dix) : la (ou les) arme(s) qu'elle ajoute. */
/**
 * LA BOBINE, L'OBUSIER ET LE LANCE-GRENADES TIRENT MÊME SANS CIBLE, DROIT DEVANT (Keko, 24/11 : « ceux qui peuvent avoir
 * un intérêt même en dehors d'ennemis à portée ; pas les lasers, pas le railgun » — voir `Arme.sansCible`) : un obus ou
 * une grenade tombe aux sept dixièmes de sa portée. (La balise laser aussi, Keko, 25/11 : elle s'y pose.)
 */
const SANS_CIBLE = { portee: 0.7 }
export type ArmeDeFaction = { id: string; nom: string; dit: string; race: Race; icone: string; armes: () => Arme[] }
const nouvelle = (a: Omit<Arme, 'dispersion' | 'guide' | 'vitesse' | 'vie'> & Partial<Arme>): Arme => ({ dispersion: 0, guide: false, vitesse: 0, vie: 0, ...a, ajoutee: true, tousSens: true, place: 20 })
export const ARMES_DE_FACTION: ArmeDeFaction[] = [
  // L'EMPIRE : de l'artillerie, de l'électricité, des escortes
  // (ÉQUILIBRÉES SUR LES ARMES DE DÉPART — Keko, 22/11 : « il faut vraiment que les armes qu'on gagne soient équivalentes
  // aux armes qu'on a au début, à un niveau d'amélioration égal » : mesurées par `npm run equilibrage` — `faction-<id>` —,
  // elles étaient de 0,56 à 0,83, le Chasseur de 0,97 à 1,15 ; réglées, de 0,96 à 1,04. ET PLUS DE PUNCH : la balle du
  // railgun abat un insecte d'un coup et le suivant derrière lui, plus rare ; l'obus explose sur 40 au lieu de 26 ; la
  // bobine foudroie moins souvent, plus fort)
  // (UNE BALLE, PLUS UN TRAIT — Keko, 22/11 : « un projectile très rapide qui laisse une traînée, juste visuelle, et qui perd
  // en dégâts à chaque cible traversée » ; un quart à chaque insecte — voir `Arme.balle`)
  // (… 230 PAR BALLE, d'abord 160 — Keko, 10/12 : « s'il est faible en ayant pris en compte son côté dégâts de zone, il faut
  // l'augmenter » : mesuré à 0,97 seul et 2,3 avec ses trois meilleures cartes, le plus bas de l'Empire avec le Mortier ;
  // maintenant 1,37 et 3,2)
  { id: 'railgun', nom: 'Railgun', dit: 'Une balle très rapide qui transperce, un peu moins forte à chaque ennemi.', race: 'humains', icone: 'imp-railgun', armes: () => [nouvelle({ id: 'railgun', cadence: 3, degats: 230, portee: 190, vitesse: 900, vie: 190 / 900, perforant: true, balle: { part: 0.75, calibre: 2 } })] },
  // (TIRÉ EN CLOCHE — Keko, 23/11 : « pour le distinguer un peu des missiles » : il passe au-dessus des insectes et
  // explose en retombant, là où sera sa cible — voir `Arme.cloche`)
  // (NOMMÉ « MORTIER », plus « Obusier » — Keko, 30/11 : « on devrait pas renommer obusier mortier ? » : un mortier tire en
  // cloche, très haut — c'est le sien ; l'ennemi qui portait ce nom devient le Bombardier ; l'identifiant reste `obusier`)
  // (… PLUS VIF ET PLUS FORT — Keko, 10/12 : « diminuer le temps qu'il reste en l'air, rendre le projectile un petit peu
  // plus rapide et augmenter ses dégâts ; le up un peu » : 0,4 s de vol en plus au lieu de 0,8, 160 au lieu de 110, 110
  // points au lieu de 86 — mesuré à 1,0 seul et 2,3 avec ses trois meilleures cartes ; maintenant 1,34 et 3,0)
  { id: 'obusier', nom: 'Mortier', dit: 'De lourds obus tirés en cloche, qui explosent en retombant sur une large zone.', race: 'humains', icone: 'imp-obusier', armes: () => [nouvelle({ id: 'obusier', cadence: 2.4, degats: 110, portee: 150, vitesse: 160, vie: 2.2, dispersion: 0.05, zone: { rayon: 40 }, cloche: { vol: 0.4 }, sansCible: SANS_CIBLE })] },
  // (LA BOBINE TESLA — Keko, 22/11 : « l'arc tesla, c'est une chaîne d'éclair bis » : une boule de foudre lente qui
  // traverse la mêlée en foudroyant les trois insectes les plus proches toutes les 0,6 s ; l'identifiant reste `tesla`)
  { id: 'tesla', nom: 'Bobine tesla', dit: 'Une boule de foudre lente qui foudroie les ennemis autour d’elle.', race: 'humains', icone: 'imp-tesla', armes: () => [nouvelle({ id: 'tesla', cadence: 2.6, degats: 58, portee: 120, sphere: { vitesse: 45, duree: 3, rayon: 42, periode: 0.6, vitesseTir: 0, foudre: { cibles: 3 } }, electrocution: { ...ELECTROCUTION_DU_VORTEX }, sansCible: SANS_CIBLE })] },
  // (… ET ELLE ÉLECTROCUTE, comme les armes de la Sentinelle — Keko, 24/11 : « je voudrais que la bobine inflige l'état
  // électrique » : chaque éclair, rebonds compris, est un coup électrique — voir `Arme.electrocution`)
  // (À RETARDEMENT — Keko, 23/11 : « très proche des missiles : on envoie deux projectiles tout droit qui explosent » ;
  // « trois petites grenades qui clignotent en rouge pour indiquer le timer, et leur clignotement s'intensifie jusqu'à
  // exploser ; la taille de l'explosion entre le missile et l'obus » : trois en éventail, elles s'arrêtent là où sera
  // la cible et explosent au bout de 1,2 s, sur 28 — le missile 18, l'obus 40 ; voir `Arme.minuterie`)
  // (… 51 PAR GRENADE, d'abord 34 — Keko, 10/12 : « on va augmenter massivement les dégâts des grenades pour les remonter » :
  // mesurée la plus faible de l'Empire, partout — 14ᵉ sur un boss qui suit, 15ᵉ immobile, 3,1 avec ses trois meilleures
  // cartes ; à ×1,5, 4,35 — ×2 la faisait la plus forte des armes seules)
  { id: 'grenades', nom: 'Lance-grenades', dit: 'Trois grenades à retardement, qui explosent au bout d’un instant.', race: 'humains', icone: 'imp-grenades', armes: () => [nouvelle({ id: 'grenades', cadence: 1.5, degats: 51, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0.08, zone: { rayon: 28 }, gerbe: { nombre: 3, ecart: 0.3 }, minuterie: { duree: 1.2, frein: 3 }, sansCible: SANS_CIBLE })] },
  // (DES MINI-AVIONS, PAS DES DRONES — Keko, 22/11 : « on a déjà les drones de la Sentinelle » : l'orbite des drones, plus
  // large et plus vive ; la page les dessine en petits chasseurs)
  { id: 'escorte', nom: 'Escorte', dit: 'Deux mini-avions en formation, qui mitraillent les ennemis de loin.', race: 'humains', icone: 'imp-escorte', armes: () => [0, 1].map((k) => ({ ...nouvelle({ id: 'escorte', cadence: 0.45, degats: 24, portee: 110, vitesse: 320, vie: 0.5, dispersion: 0.05 }), place: 20 + k, orbite: { ...ORBITE_DES_DRONES, rayon: 30, vitesse: 2.6, vol: 230, braquage: 9, autour: 34, phase: k * Math.PI, formation: { x: -5, y: k === 0 ? -16 : 16 }, ailier: true } })) },
  // (EN FORMATION, FACE À LEUR CIBLE — Keko, 23/11 : « qu'elle fasse face aux ennemis sur lesquels elle tire ; au lieu de
  // tourner autour du chasseur, qu'elle vole à ses côtés et suive son orientation quand il n'y a pas d'ennemis » : les
  // deux mini-avions à ses ailes, un peu en arrière — voir `orbite.formation`, `Drone.cap`)
  // (… DES AILIERS — Keko, 23/11 : pour la distinguer des drones de la Sentinelle, qui partent chasser au contact : ils
  // ne quittent plus leur place, pivotent vers leur cible et tirent de plus loin, 110 au lieu de 70 — `orbite.ailier`)
  // (LA BALISE LASER, LA SIXIÈME — Keko, 23/11, après les roquettes et le harpon mis de côté : « le vaisseau lance une
  // balise ; tant qu'elle est active, un rayon laser rouge entre elle et le vaisseau ; tous les ennemis traversés
  // subissent des dégâts » — voir `Arme.lien` ; `degats` est ce qu'il brûle par seconde)
  { id: 'lien', nom: 'Balise laser', dit: 'Une balise reliée par un rayon laser, qui brûle tout ce qu’il traverse.', race: 'humains', icone: 'imp-lien', armes: () => [nouvelle({ id: 'lien', cadence: 5, degats: 122, portee: 110, lien: { duree: 4, vol: 0.7, epaisseur: 2 }, sansCible: SANS_CIBLE })] },
]
export const armeDeFaction = (id: string): ArmeDeFaction | undefined => ARMES_DE_FACTION.find((x) => x.id === id)

/**
 * LES RELIQUES, LES CARTES DES PUCES (Keko, 12/12 : « même aspect que les cartes spéciales ; une pour chaque race » — voir
 * `invasion.coffres`) : UNIQUES, elles ne se cumulent pas (prise, elle ne revient plus de la partie). De la sorte `relique` :
 * aucun tirage des spéciales ne les voit, et elles ne comptent pas parmi les spéciales prises.
 * DEUX PAR RACE, et les COMMUNES à toutes (`RELIQUES_COMMUNES`) — Keko, 13/12 : le tout-race essayé, puis « rollback : on
 * diminue notre pool et on se retrouve avec 4 cartes alors qu'on a 3 fois 3 choix dans la partie ». PAS DE DÉGÂTS NI DE CRITIQUE (12/12 : « des cartes
 * défensives ou utilitaires » : Ancrage, Dos au mur, Vétéran, Surchauffe et Trophée retirées ; leurs règles restent écrites —
 * `ConfigVaisseau.ancrage`…, `degatsDesReliques`).
 */
export const RELIQUES: Mutation[] = [
  // L'EMPIRE
  { id: 'relique-humains', arme: 'relique', sorte: 'relique', race: 'humains', nom: 'Blindage d’élite', dit: '+1 plaque de surblindage', appliquer: (c) => ({ ...c, plaques: c.plaques + 1 }) },
  // (RÉACTIF — Keko, 13/12 : « ramasser une plaque rend invincible un bref instant ; 1 seconde, sans le spécifier sur la carte »)
  { id: 'relique-reactif', arme: 'relique', sorte: 'relique', race: 'humains', nom: 'Réactif', dit: 'Ramasser une plaque de surblindage rend brièvement invulnérable', appliquer: (c) => ({ ...c, intouchableALaPlaque: Math.max(c.intouchableALaPlaque, 1) }) },
  // (FERRAILLAGE — Keko, 13/12 : « une chance de trouver du super blindage ; elles régénèrent 2 plaques au lieu d'une ; 10 % »)
  { id: 'relique-ferraillage', arme: 'relique', sorte: 'relique', race: 'humains', nom: 'Ferraillage', dit: 'Vous trouvez du super blindage qui répare 2 plaques', appliquer: (c) => ({ ...c, superPlaque: Math.max(c.superPlaque, 0.1) }) },
  // LES XÉNOÏDES
  { id: 'relique-essaim', arme: 'relique', sorte: 'relique', race: 'essaim', nom: 'Chair vive', dit: '+1 % de régénération par % de vie manquant', appliquer: (c) => ({ ...c, regenerationManquante: c.regenerationManquante + 1 }) },
  // (FESTIN — Keko, 13/12 : « à chaque fois que vous tuez un ennemi, vous régénérez de la vie ; trouver le bon montant » :
  // 0,2 % par ennemi, 1 % par seconde au plus, à régler en jeu)
  { id: 'relique-festin', arme: 'relique', sorte: 'relique', race: 'essaim', nom: 'Festin', dit: 'Chaque ennemi que vous tuez régénère un peu de blindage', appliquer: (c) => ({ ...c, festin: Math.max(c.festin, 0.002) }) },
  // (MUTAGÈNE — Keko, 13/12 : « les ennemis ont une chance de lâcher un petit brin d'ADN ; il rend l'équivalent de 3 secondes
  // de régénération au rythme actuel, cumulable »)
  { id: 'relique-mutagene', arme: 'relique', sorte: 'relique', race: 'essaim', nom: 'Mutagène', dit: 'Vous trouvez de l’ADN qui vous régénère', appliquer: (c) => ({ ...c, adn: Math.max(c.adn, 3) }) },
  // LES VECTRANS
  { id: 'relique-etheres', arme: 'relique', sorte: 'relique', race: 'etheres', nom: 'Condensateur', dit: 'Le bouclier se recharge deux fois plus tôt', appliquer: (c) => ({ ...c, bouclier: { ...c.bouclier, delai: c.bouclier.delai * 0.5 } }) },
  // (SURVOLTEUR — Keko, 13/12 : « pas le délai après lequel il commence ; le temps qu'il lui faut pour se régénérer en entier »)
  { id: 'relique-survolteur', arme: 'relique', sorte: 'relique', race: 'etheres', nom: 'Survolteur', dit: 'Une fois lancée, la recharge du bouclier est deux fois plus rapide', appliquer: (c) => ({ ...c, bouclier: { ...c.bouclier, regain: c.bouclier.regain * 2, ...(c.bouclier.plein !== undefined ? { plein: c.bouclier.plein / 2 } : {}) } }) },
  // (CELLULE — Keko, 13/12 : « OK pour une recharge avec les Vectrans » ; puis « plutôt rendre 25 % du bouclier, sans lancer le
  // rechargement s'il est encore en cd »)
  { id: 'relique-cellule', arme: 'relique', sorte: 'relique', race: 'etheres', nom: 'Cellule', dit: 'Vous trouvez des cellules qui rendent 25 % du bouclier', appliquer: (c) => ({ ...c, cellule: Math.max(c.cellule, 0.25) }) },
  // LES YHG'THARR
  { id: 'relique-innommes', arme: 'relique', sorte: 'relique', race: 'innommes', nom: 'Faille', dit: 'Le déphasage rend brièvement invulnérable', appliquer: (c) => ({ ...c, invulnerableApresDephasage: Math.max(c.invulnerableApresDephasage, 0.5) }) },
  // (REFLUX — Keko, 13/12 : « le déphasage rend un peu de blindage » : 3 %, puis 5 %)
  { id: 'relique-reflux', arme: 'relique', sorte: 'relique', race: 'innommes', nom: 'Reflux', dit: 'Un coup déphasé rend un peu de blindage', appliquer: (c) => ({ ...c, soinAuDephasage: Math.max(c.soinAuDephasage, 0.05) }) },
  // (VESTIGE — Keko, 13/12 : « un objet à ramasser qui augmente la chance de déphasage du prochain coup subi ; s'il n'est pas
  // déclenché, le bonus est quand même consommé » : +25 %, cumulable)
  { id: 'relique-vestige', arme: 'relique', sorte: 'relique', race: 'innommes', nom: 'Vestige', dit: 'Vous trouvez des vestiges qui augmentent le déphasage au prochain coup', appliquer: (c) => ({ ...c, vestige: Math.max(c.vestige, 0.25) }) },
]
/** LES RELIQUES COMMUNES, À TOUTES LES RACES (Keko, 12/12 — inspirées des parchemins de Spell Brigade) : elles complètent le choix d'une puce. */
export const RELIQUES_COMMUNES: Mutation[] = [
  { id: 'relique-prospecteur', arme: 'relique', sorte: 'relique', nom: 'Prospecteur', dit: 'Les astéroïdes donnent 100 % de cristaux en plus', appliquer: (c) => ({ ...c, prospecteur: c.prospecteur + 1 }) }, // (+100 %, d'abord +50 % — Keko, 13/12 : « un peu faible »)
  { id: 'relique-pare-balles', arme: 'relique', sorte: 'relique', nom: 'Pare-balles', dit: '-25 % de dégâts des projectiles ennemis', appliquer: (c) => ({ ...c, pareBalles: Math.min(0.9, c.pareBalles + 0.25) }) },
  { id: 'relique-strategie', arme: 'relique', sorte: 'relique', nom: 'Stratégie', dit: '+1 relance, +1 bannissement, +1 verrou', appliquer: (c) => c },
  // (POLYVALENCE — Keko, 13/12 : « si ça loge, je valide » ; quatre cartes tiennent debout en deux lignes, couché de front)
  { id: 'relique-polyvalence', arme: 'relique', sorte: 'relique', nom: 'Polyvalence', dit: '4 améliorations au choix à chaque niveau au lieu de 3', appliquer: (c) => ({ ...c, cartesAuChoix: Math.max(c.cartesAuChoix, 4) }) },
  // (ADAPTATION — d'abord « Patience », par relance en stock, puis « Mérite », renommée le 13/12)
  // (MYSTÈRE — Keko, 13/12 : « j'aime bien Mystère » : une carte face cachée à chaque niveau, toujours épique ou mieux)
  { id: 'relique-mystere', arme: 'relique', sorte: 'relique', nom: 'Mystère', dit: 'À chaque niveau, une amélioration face cachée, épique ou mieux', appliquer: (c) => ({ ...c, mystere: true }) },
  // (LEURRE — Keko, 13/12 : « c'est vraiment super cool ça, très bonne idée »)
  { id: 'relique-leurre', arme: 'relique', sorte: 'relique', nom: 'Leurre', dit: 'Toutes les 20 s, un leurre fantomatique attire les ennemis 4 s', appliquer: (c) => ({ ...c, leurre: { ...c.leurre, actif: true } }) },
  // (DÉTECTEUR — Keko, 13/12 : « on peut carrément étendre la détection des coffres et des objectifs : les capsules, les
  // tourelles ne sont pas indiquées »)
  { id: 'relique-detecteur', arme: 'relique', sorte: 'relique', nom: 'Détecteur', dit: 'Des flèches indiquent les coffres et tous les objectifs', appliquer: (c) => ({ ...c, detecteur: true }) },
  { id: 'relique-adaptation', arme: 'relique', sorte: 'relique', nom: 'Adaptation', dit: '+10 % d’améliorations plus rares par événement réussi', appliquer: (c) => ({ ...c, merite: c.merite + 0.1 }) }, // (+10 %, d'abord +6 % — Keko, 13/12 : « un peu faible »)
]
/** Une relique de cette race qu'un pilote peut encore prendre, la première (null : toutes prises). */
export function reliqueDue(race: Race, b: Bonus): Talent | null {
  const r = RELIQUES.find((x) => x.race === race && !b.some((y) => y.id === `mutation:${x.id}`))
  return r === undefined ? null : carteSpeciale(r)
}
/**
 * LE CHOIX D'UNE PUCE : trois reliques COMMUNES pas encore prises, tirées sur la graine ; toutes uniques dans la partie.
 * Moins de trois s'il n'en reste pas assez. (Keko, 13/12 : « on retire les cartes spéciales de race du pool des coffres » —
 * elles vont au mini-boss, voir `reliquesDeRace` ; d'abord une relique de race à chaque puce, puis une carte du pool)
 */
// (`exclus` : LE TRI DES COFFRES — ses bannies et ses cartes posées, voir `exclusDuTri` — Keko, 13/12)
export function reliquesDuChoix(graine: number, b: Bonus, exclus: ReadonlySet<string> = new Set()): Talent[] {
  const libre = (mu: Mutation): boolean => !b.some((y) => y.id === `mutation:${mu.id}`) && !exclus.has(`mutation:${mu.id}`)
  const libres = RELIQUES_COMMUNES.filter(libre)
  const cartes: Talent[] = []
  for (let k = 0; cartes.length < 3 && libres.length > 0; k++) cartes.push(carteSpeciale(libres.splice(hache(graine, k, 71) % libres.length, 1)[0]))
  return cartes
}
/**
 * LE CHOIX DU MINI-BOSS (Keko, 13/12 : « quand le mini-boss est tué, à la place de proposer des cartes spéciales d'armes, on
 * propose une carte au choix parmi 3 cartes de race ») : les trois reliques de sa race pas encore prises, une seule par partie.
 */
export function reliquesDeRace(race: Race, b: Bonus): Talent[] {
  return RELIQUES.filter((mu) => mu.race === race && !b.some((y) => y.id === `mutation:${mu.id}`)).map(carteSpeciale)
}
export const MUTATIONS: Mutation[] = [
  // LES NOUVELLES ARMES (une carte chacune)
  ...ARMES_DE_FACTION.map((af): Mutation => ({ id: `arme-${af.id}`, arme: af.id, sorte: 'arme', nom: af.nom, dit: af.dit, race: af.race, appliquer: (c) => (c.armes.some((a) => a.id === af.id) ? c : { ...c, armes: [...c.armes, ...af.armes()] }) })),
  // LE CANON LASER
  // (L'IMPULSION, À LA PLACE DE LA TOURELLE — Keko, 23/11 : « on va enlever la tourelle et rajouter une variation qui
  // s'appelle Impulsion : une petite zone de dégâts autour des cibles du laser, avec un petit effet d'onde verte, qui fait
  // que tous les ennemis à portée sont touchés ; l'effet de portée du laser se répercute sur la taille de la zone » ; « la
  // zone inflige un pourcentage des dégâts » : 16 de rayon — la carte « Portée » l'agrandit —, la moitié des dégâts du tir ;
  // avec Concentration, une zone continue tout le temps du rayon — voir `Arme.zone.part`, `Arme.concentre`)
  // (… LA SURCHAUFFE, À LA PLACE DE L'IMPULSION — Keko, 30/11 : « Impulsion n'apporte pas grand-chose, c'est déjà couvert par
  // Détonation » ; des trois pistes proposées, « Acharnement, mais un autre nom plus laser » ; « et visuellement, on fait
  // grossir le projectile jusqu'à un maximum » : chaque tir sur la même cible que le précédent +20 %, jusqu'à +200 % —
  // la carte qui manquait au laser contre ce qui résiste ; voir `Arme.surchauffe`. La règle de l'Impulsion, `Arme.zone`, reste)
  // (… NOMMÉE « COHÉRENCE » : « Surchauffe », trop proche de « Surcharge » de la balise — voir `talents.verif.ts`)
  // (… ×2,5 AU PLUS, EN 15 TIRS — Keko, 10/12 : « passe le plafond à 2,5 et une montée plus lente » : d'abord +20 % par tir
  // jusqu'à ×3 au 10ᵉ ; avec le Double laser, les deux se multipliaient — le Laser mesuré 9,7 en fin de partie, la 2ᵉ arme 7,9)
  variation('laser-surchauffe', 'laser', 'Cohérence', 'Chaque tir sur la même cible inflige plus de dégâts.', changerA('laser', (a) => ({ ...a, surchauffe: { pas: 0.1, max: 1.5 } }))),
  // (LA DÉTONATION, À LA PLACE DES DRONES — Keko, 23/11 : « pas fan du drone » ; « dans chaque variation d'armes, une qui se
  // déclenche en cas de coup critique : une explosion dans la zone, 200 % des dégâts du critique, qui peut elle aussi être
  // critique » : 24 de rayon, la carte « Portée » l'agrandit — voir `Arme.detonation`)
  // (… 100 % DES DÉGÂTS DU CRITIQUE, plus 200 % — Keko, 04/12, quand la carte « Dégâts critiques » a triplé)
  variation('laser-detonation', 'laser', 'Détonation', 'Les coups critiques libèrent une puissante explosion.', changerA('laser', (a) => ({ ...a, detonation: { rayon: 24, part: 1 } }))),
  // (LE TIR DOUBLE, À LA PLACE DE PERFORANT — Keko, 23/11 : « pas fan de la perforation » ; « une variation où, à chaque
  // fois qu'on tire, les deux canons des deux ailes tirent en même temps » — voir `Arme.jumele` ; le Balayage, essayé
  // avant, ajoutait une attaque à côté : retiré)
  variation('laser-double', 'laser', 'Double laser', 'Les deux canons tirent en même temps.', changerA('laser', (a) => ({ ...a, jumele: true }))),
  variation('laser-ricochet', 'laser', 'Ricochet', 'Les tirs rebondissent sur les ennemis proches.', changerA('laser', V.ricochet)),
  // (LE LASER CONCENTRÉ, À LA PLACE DE LA RAFALE — Keko, 23/11 : la rafale « pas fou » — trois lasers en éventail, puis trois
  // à la suite sur une même cible, puis quatre d'une aile à l'autre, voir `Arme.rafale`, gardée — ; « à la place d'un tir
  // de laser unique, on concentre un rayon pendant un court instant sur la cible, et le temps total de concentration
  // inflige plus de dégâts qu'un seul tir » : chaque tir devient un rayon accroché 0,5 s, qui ronge 135 % d'un tir — voir
  // `Arme.concentre`)
  variation('laser-concentre', 'laser', 'Concentration', 'Transforme le tir en un rayon puissant.', changerA('laser', (a) => ({ ...a, concentre: { duree: 0.5 }, degats: fois(a, 1.35) }))),
  // (CORROSIF, À LA PLACE DE CRYOGÉNIQUE — Keko, 23/11 : « plutôt que cryogénie, on va donner un effet corrosif au laser » :
  // ce qu'il touche est rongé 3 s, il perd 35 % de plus de toutes les sources — la corrosion des mines de la Vouivre ; voir
  // `Arme.corrosif`)
  // (« LASER ACIDE » — Keko, 24/11 : elle s'appelait « Corrosion », comme la carte de l'état ; « il faudrait trouver un autre
  // nom pour la carte de corrosion du laser »)
  variation('laser-corrosif', 'laser', 'Laser acide', 'Les tirs appliquent corrosion.', changerA('laser', (a) => ({ ...a, corrosif: { duree: 3, bonus: CORROSION_DU_VORTEX } }))),
  // LA MITRAILLEUSE
  // (L'INTERCEPTION, ESSAYÉE À LA PLACE DES CANONS JUMELÉS PUIS MISE DE CÔTÉ — Keko, 30/11 : voir `VARIATIONS_EN_RESERVE`)
  // (LA GATLING, À LEUR PLACE — Keko, 30/11 : « on transforme la mitraillette en Gatling ; à la place de tirer des
  // projectiles un par un, on dessine un trait, comme une balle à très haute vitesse, qui tire beaucoup plus vite ; on
  // réduit un peu les dégâts de chaque balle ; un nouveau bruit, comme deux canons Gatling sur les ailes qui feraient
  // presque des hit scans » : trois fois et un tiers plus vite (0,3 de la cadence), 0,36 des dégâts — un cinquième de
  // dégâts par seconde en plus —, cinq fois et un tiers plus rapide (1 600 au lieu de 300), la même portée — voir `Arme.gatling`)
  // (… ET NETTEMENT PLUS FORTE — Keko, 10/12 : « il faut absolument pas qu'elle diminue les dégâts de la mitrailleuse, il
  // faut qu'elle les augmente nettement, c'est le principe de la carte » : à ×0,36 par balle, +11 % sur le papier, elle
  // mesurait −7 % — l'arrondi (5,4 → 5) et un tir qui attend la fin d'une image (0,108 s → 7 images) ; ×0,53, 8 par balle)
  variation('mitraille-gatling', 'mitraille', 'Gatling', 'Des canons rotatifs : un tir bien plus rapide, des balles plus légères.', changerA('mitraille', (a) => ({ ...a, gatling: true, cadence: a.cadence * 0.3, degats: fois(a, 0.53), vie: (a.vie * a.vitesse) / 1600, vitesse: 1600 }))),
  // (LA REVUE DE LA MITRAILLEUSE — Keko, 26/11 : Canons jumelés et Perforantes validées ; « le drone, la tourelle, on le met
  // de côté pour l'instant », la Percussion aussi — « les balles transperçantes permettent déjà de faire l'équivalent de
  // dégâts sur des groupes » : dans `VARIATIONS_EN_RESERVE` ; la variation sur coup critique est à venir)
  // (DES NOMS TOUS DIFFÉRENTS — Keko, 25/11 : « on veut vraiment que les noms des cartes spéciales soient différents » ;
  // voir talents.verif.ts : Incendiaires → Phosphore, Drones des missiles → Satellites, Explosives → Percussion,
  // Fragmentation des missiles → Dispersion, de l'obusier → Sous-munitions, Cryogéniques des missiles → Azote liquide,
  // Incendiaires des missiles → Thermite ; et celles en réserve)
  // (L'ÉLECTRICITÉ, SON ÉLÉMENT, À LA PLACE DU PHOSPHORE — Keko, 26/11 : « l'élément feu va plutôt coller au missile ; on a
  // déjà le laser avec l'élément acide ; je propose d'utiliser l'élément électrique pour les mitraillettes » ; l'électrocution
  // aux chiffres du vortex, des balles bleutées ; le nom, de moi — « Électrique » est au railgun)
  variation('mitraille-chargee', 'mitraille', 'Balles chargées', 'Les balles appliquent électrocution.', changerA('mitraille', (a) => ({ ...a, electrocution: { ...ELECTROCUTION_DU_VORTEX } }))),
  // (… TROIS AU PLUS — Keko, 26/11 : « limiter les transpercements des balles de mitraillette à 3 ennemis maximum ; quand il
  // y a d'énormes packs en late game, tu découpes absolument tout » — voir `Arme.traverse`)
  // (LES PERFORANTES, RETIRÉES — Keko, 30/11 : « on va virer la balle qui traverse, parce que c'est un peu le même avantage »
  // que le Rebond : voir `VARIATIONS_EN_RESERVE` ; les Canons jumelés reprennent la place en attendant)
  // (LE BOUT PORTANT, À LA PLACE DES CANONS JUMELÉS — Keko, 30/11 : « canon jumelé est pas terrible, visuellement on ne voit
  // pas vraiment de changement » ; « on augmente les dégâts jusqu'à +100 % en fonction de la distance à la cible : +100 %
  // quasiment au corps à corps, 0 % à la distance maximum » — voir `Arme.boutPortant`)
  variation('mitraille-bout-portant', 'mitraille', 'Bout portant', 'Plus l’ennemi est proche, plus les balles font mal, jusqu’au double au contact.', changerA('mitraille', (a) => ({ ...a, boutPortant: { max: 1 } }))),
  // (« RIPOSTE », SA VARIATION SUR COUP CRITIQUE — Keko, 26/11 : « à chaque fois que la mitraillette fait un coup critique sur
  // un ennemi, elle lance 3 autres projectiles très rapides sur le même ennemi, s'il a survécu » ; « les 3 nouveaux
  // projectiles ne déclenchent pas eux-mêmes des projectiles rapides » ; la moitié des dégâts chacune, 750 de vitesse — deux
  // fois et demie la balle —, le nom : de moi ; voir `Arme.riposte`)
  // (« EMBALLEMENT » — Keko, 26/11 : « plus la mitraillette tire, plus elle accélère ; dès qu'elle arrête de tirer en continu,
  // elle perd son bonus de cadence de tir ; je te laisse décider quel serait le bonus de vitesse et la durée de tir
  // continu » : deux fois plus vite au bout de 4 s, perdu après 0,5 s sans tirer — de moi, comme le nom ; voir
  // `Arme.emballement`)
  variation('mitraille-emballement', 'mitraille', 'Emballement', 'Plus le tir dure sans interruption, plus la cadence monte.', changerA('mitraille', (a) => ({ ...a, emballement: { max: 2, duree: 4, repit: 0.5 } }))),
  // (« TRAÇANTE » — Keko, 26/11 : « ok pour la traçante », proposée : toutes les 8 balles, une grosse balle lumineuse qui fait 5
  // fois les dégâts — chiffres et nom de moi ; voir `Arme.tracante`)
  // (… UNE TRAÇANTE PAR AILE — Keko, 30/11 : « tous les X temps, les deux prochaines balles tirées par chaque aile sont des
  // traçantes ; on peut réduire un petit peu la puissance pour équilibrer » : les deux derniers tirs de chaque huit, une
  // aile puis l'autre, trois fois plus forts — sur huit tirs, 6 + 2 × 3 = 12, ce que faisaient 7 + 5)
  variation('mitraille-tracante', 'mitraille', 'Traçante', 'Toutes les 8 balles, une grosse balle lumineuse trois fois plus forte.', changerA('mitraille', (a) => ({ ...a, tracante: { tous: 8, facteur: 3 } }))),
  // (… NOMMÉE « ACHARNEMENT », plus « Riposte » — Keko, 30/11 : « ça laisse entendre qu'on riposte à des dégâts subis »)
  // (L'ACHARNEMENT, RETIRÉ — Keko, 30/11 : « avec les tirs rapides de la Gatling, on ne voit même pas qu'il y a trois mini-
  // tirs » : voir `VARIATIONS_EN_RESERVE`)
  // (LE REBOND, SA VARIATION SUR COUP CRITIQUE — Keko, 30/11 : « la balle ricoche sur un autre ennemi, infligeant 100 % de
  // ses dégâts ; et si le ricochet est lui aussi un coup critique, il ricoche à nouveau, et peut ricocher sur l'ennemi
  // d'origine » ; « quand c'est la Gatling qui ricoche, on recopie bien le trait » : sur 80 — « Zone / portée » l'allonge —,
  // huit rebonds au plus d'affilée ; le nom, de moi — « Ricochet » est au laser, « Rebonds » aux roquettes : CARAMBOLAGE ;
  // voir `Arme.rebond`)
  variation('mitraille-rebond', 'mitraille', 'Carambolage', 'Un coup critique ricoche sur un autre ennemi, et encore s’il est critique.', changerA('mitraille', (a) => ({ ...a, rebond: { portee: 80, max: 8 } }))),
  // LES MISSILES (revus le 26/11 : Salve, Dispersion, Lance-missiles et Satellites retirées — Keko : « pas fan »)
  // (THERMITE, SON SEUL ÉLÉMENT — Keko, 26/11 : « on va garder l'élément de feu uniquement » : Azote liquide retirée)
  variation('missile-incendiaire', 'minimissile', 'Thermite', 'Les missiles enflamment ce qu’ils touchent.', changerA('minimissile', V.incendiaire)),
  // (« DÉLUGE » — Keko, 26/11 : « on va réutiliser la volée de mini-missiles qu'on avait mise de côté : à intervalles réguliers,
  // une pluie de mini-missiles cible des ennemis au hasard à portée du vaisseau ; 4 mini-missiles au total » : l'essaim des
  // roquettes (`Arme.essaim`, qui distribue déjà ses missiles au hasard entre les insectes à portée), quatre, toutes les 5 s, la
  // moitié des dégâts du missile, sur 11 — l'intervalle, les dégâts et le nom : de moi. Il garde l'identité du missile : son
  // élément, ses cartes le suivent)
  // (… PLUS PETITS ET PLUS RAPIDES — Keko, 26/11 : « pas assez de différence avec les missiles de base ; transformer les
  // missiles en quelque chose de plus petit, avec la même trajectoire accélérante, peut-être même plus rapide que les
  // missiles de base » : la moitié du missile à l'écran, de 80 à 340 en une seconde — le missile, de 110 à 260 —, des
  // écarts plus vifs ; chiffres de moi. Le missile garde son propre zigzag : voir `TRAJECTOIRE_DU_MISSILE`)
  variation('missile-deluge', 'minimissile', 'Déluge', 'Régulièrement, quatre mini-missiles s’abattent au hasard.', ajouterA('minimissile', (a) => [ajoutee(a, 9, { cadence: 5, degats: fois(a, 0.5), vitesse: 80, vie: 2, guide: false, dispersion: 0, zone: { rayon: 11 }, essaim: { nombre: 4, eventail: 2.4, acces: 260, pointe: 340, braquage: 7, chaos: 1.2, pas: 0.25, calme: 0.8, reprise: 60, taille: 0.5 } })])),
  // (« BORDÉE » — Keko, 26/11 : « comme pour les 2 autres armes du chasseur, les 2 missiles se tirent en même temps » : le
  // Double laser, `Arme.jumele` ; le nom, de moi — « jumelés » est à la mitrailleuse)
  variation('missile-bordee', 'minimissile', 'Bordée', 'Les deux lance-missiles tirent en même temps.', changerA('minimissile', (a) => ({ ...a, jumele: true }))),
  // (SA VARIATION SUR COUP CRITIQUE — Keko, 26/11 : une mine collée sur la cible, qui explose peu après ; voir `Arme.ventouse`)
  // (Keko, 26/11 : une explosion en cône derrière la cible — voir `Arme.souffle`)
  variation('missile-souffle', 'minimissile', 'Souffle', 'L’explosion projette un cône derrière la cible.', changerA('minimissile', (a) => ({ ...a, souffle: { allonge: 2.8, ouverture: 0.45, part: 0.6 } }))),
  variation('missile-ventouse', 'minimissile', 'Ventouse', 'Un impact critique colle sur l’ennemi une mine qui explose peu après.', changerA('minimissile', (a) => ({ ...a, ventouse: { delai: 1, rayon: 14, part: 0.75 } }))),  // (« SILO » — Keko, 26/11 : « un missile tiré depuis un silo, qui ciblerait l'ennemi le plus fort ; un peu plus fréquent
  // qu'une fois toutes les 10 secondes ; un genre de ciblage vers le plus gros ennemi, chose que n'ont pas les cartes de
  // l'obusier » : toutes les 6 s, quatre fois les dégâts du missile, sur 30, à 200 du vaisseau — chiffres et nom de moi ;
  // voir `Arme.silo`. La cadence des missiles le presse, comme le Déluge)
  // (… ET UNE EXPLOSION PLUS PUISSANTE QUE CELLE DU MISSILE — Keko, 27/11 : elle était de ×3 sur 16, plus petite que les
  // 18 du missile ; ×4 sur 30)
  // (… UNE FRAPPE DE PRÉCISION — Keko, 30/11 : « le silo ne marche pas sur les plates-bandes de l'obusier ? » — les deux tombent
  // du ciel, l'un arrose large, l'autre doit percer un point : « ok pour le silo en mode restreint et plus ciblé » : sa
  // zone de 30 à 12, ses dégâts de ×4 à ×6)
  // (… PUIS LES MISSILES DE BASE EUX-MÊMES, SUR LE VERROU — Keko, 30/11 : « c'est pas un peu trop fort, le silo en mono cible ?
  // en plus c'est une zone ? » — mesuré, 80 de dégâts par seconde contre 50 pour toute l'arme ; « quand le joueur
  // verrouille une cible, les missiles de base sont tirés en silo : même effet, mais ça permet de passer au-dessus des
  // défenses et de sniper » : plus de missile en plus ; les mêmes missiles, au même rythme, aux mêmes dégâts, montent et
  // retombent à la verticale sur l'ennemi verrouillé, jusqu'à 200 — voir `Arme.parLeHaut`)
  variation('missile-silo', 'minimissile', 'Silo', 'Les missiles tombent du ciel sur l’ennemi verrouillé, de plus loin.', changerA('minimissile', (a) => ({ ...a, parLeHaut: { portee: 200, montee: 0.45, chute: 0.75 } }))),
  // LE RAILGUN
  // (L'EXÉCUTION, SA CARTE SUR COUP CRITIQUE, À LA PLACE D'INCENDIAIRE — Keko, 23/11 : « on ne fait pas incendiaire : un seul
  // élément par arme » ; « les coups critiques tuent instantanément les ennemis faibles » — voir `Arme.execute`)
  variation('railgun-execution', 'railgun', 'Exécution', 'Les coups critiques tuent instantanément les ennemis faibles.', changerA('railgun', (a) => ({ ...a, execute: true }))),
  // (CRYOGÉNIQUE, SON ÉLÉMENT — Keko, 23/11 : « le même texte que le laser corrosif, en remplaçant corrosion par gel »)
  // (puis « givre » : l'état s'appelle Givre partout — Keko, 24/11)
  // (PUIS ÉLECTRIQUE — Keko, 24/11 : « qu'à la place, elle applique l'état d'électricité » : son élément est l'électrocution,
  // à ses chiffres du vortex — voir `ELECTROCUTION_DU_VORTEX` ; son sillon électrocute aussi)
  variation('railgun-electrique', 'railgun', 'Électrique', 'Les tirs appliquent électrocution.', changerA('railgun', (a) => ({ ...a, electrocution: { ...ELECTROCUTION_DU_VORTEX } }))),
  variation('railgun-large', 'railgun', 'Gros calibre', 'Une balle deux fois et demie plus grosse, qui touche plus large.', changerA('railgun', (a) => ({ ...a, balle: a.balle === undefined ? undefined : { ...a.balle, calibre: a.balle.calibre * 2.5 } }))),
  // (LE SILLON, À LA PLACE DU RAIL JUMEAU — Keko, 23/11 : « la traînée du railgun laisse un sillon électrique, et de gel si
  // on a Cryogénie » ; le Rail jumeau ajoutait une arme à côté au lieu de changer le tir : 2 s, 30 % des dégâts par
  // seconde, 4 de large — de moi, à rejuger ; voir `Arme.sillon`)
  // (UN SILLON D'ÉNERGIE — Keko, 24/11 : « il devient électrique uniquement avec la carte Électrique du railgun ; sinon,
  // c'est juste un sillon d'énergie »)
  variation('railgun-sillon', 'railgun', 'Sillon', 'La balle laisse un sillon d’énergie qui blesse les ennemis.', changerA('railgun', (a) => ({ ...a, sillon: { duree: 2, part: 0.3, largeur: 4 } }))),
  // (« AMPLIFICATION », À LA PLACE DE « BALLE À ÉCLATS » — Keko, 24/11 : « au lieu de diminuer les dégâts à chaque ennemi
  // traversé, on les augmente » : +25 % à chacun, le miroir des −25 % — choisi par Keko ; voir `Arme.balle`)
  variation('railgun-amplification', 'railgun', 'Amplification', 'La balle gagne en force à chaque ennemi traversé.', changerA('railgun', (a) => ({ ...a, balle: a.balle === undefined ? undefined : { ...a.balle, part: 1.25 } }))),
  // (« TRIPLE RAIL », À LA PLACE DE « SURCHARGE » — Keko, 24/11 : « on supprime Surcharge ; deux autres traits plus petits sont
  // tirés en plus du principal, ils partent du même endroit avec un angle différent » ; ± 15°, la moitié des dégâts, une
  // balle moitié moins large — choisis par Keko ; voir `Arme.cotes`)
  variation('railgun-triple', 'railgun', 'Triple rail', 'Deux balles plus petites partent en éventail de chaque côté.', changerA('railgun', (a) => ({ ...a, cotes: { angle: (15 * Math.PI) / 180, part: 0.5, calibre: 0.5 } }))),
  // L'OBUSIER
  // (FRAGMENTATION EN GRAPPE — Keko, 24/11 : « l'obus lâche 3 autres mini-obus quand il est en haut de sa cloche, qui font
  // le même effet mais réduit » ; autour de l'impact, 40 % des dégâts, la moitié de la zone : Keko ; voir `Arme.grappe` —
  // les six éclats restent aux autres armes)
  // (… PLUS LOIN DE L'EXPLOSION PRINCIPALE, ET TOUJOURS — Keko, 30/11 : « les trois sous-munitions un peu plus éloignées ; et
  // qu'avec la zone des cartes, l'écart grandisse aussi, afin qu'elles ne se superposent jamais » : leur centre à 1,7 fois
  // le rayon de l'obus — elles en font la moitié : 0,2 rayon d'air entre elles et lui — ; l'écart se compte en rayons,
  // il grandit avec la zone)
  variation('obusier-fragmentation', 'obusier', 'Sous-munitions', 'En l’air, l’obus lâche trois mini-obus.', changerA('obusier', (a) => ({ ...a, grappe: { nombre: 3, part: 0.4, zone: 0.5, ecart: 1.7 } }))),
  // (INCENDIAIRES, SON ÉLÉMENT — Keko, 24/11 : « on garde les dégâts et on inflige enflammé en plus » : l'obus en cloche ne
  // touche rien en vol, il enflamme toute sa zone en explosant ; Cryogéniques RETIRÉE — « un seul élément par attaque » ;
  // Réplique prend sa place)
  variation('obusier-incendiaire', 'obusier', 'Incendiaires', 'Les obus enflamment tous les ennemis pris dans l’explosion.', changerA('obusier', V.incendiaire)),
  // (« RÉPLIQUE », SA VARIATION SUR COUP CRITIQUE, À LA PLACE DE CRYOGÉNIQUES — Keko, 24/11 : d'abord toute l'explosion
  // répétée 0,4 s plus tard ; puis « les ennemis touchés par un critique de l'obus déclenchent une petite explosion autour
  // d'eux » : rayon 15, 30 % — voir `Arme.replique`)
  variation('obusier-replique', 'obusier', 'Réplique', 'Les ennemis touchés par un coup critique explosent.', changerA('obusier', (a) => ({ ...a, replique: { rayon: 15, part: 0.3 } }))),
  // (« ÉPICENTRE », À LA PLACE DE « SALVE » — Keko, 24/11 : « une variation orientée pour les cibles uniques : pile poil au
  // milieu de l'explosion, les dégâts sont beaucoup plus importants » ; cœur de 10, ×3, la place et le nom : Keko ; Salve
  // recoupait Fragmentation — voir `Arme.epicentre`)
  variation('obusier-epicentre', 'obusier', 'Épicentre', 'Au cœur de l’explosion, les dégâts sont triplés.', changerA('obusier', (a) => ({ ...a, epicentre: { rayon: 10, facteur: 3 } }))),
  // (« TRIANGULATION », À LA PLACE DE « DRONES » — Keko, 24/11 : « l'obus frappe toujours dans la zone qui comporte le plus
  // grand nombre d'ennemis » ; Drones ajoutait une attaque à côté au lieu de changer le tir ; le nom : Keko — voir
  // `Arme.triangulation`)
  // (… RETIRÉE — Keko, 07/12 : « je veux la changer, car on peut le faire avec le verrouillage » ; sa règle reste écrite,
  // plus aucune carte ne la donne)
  // (« IMPLOSION », À SA PLACE — Keko, 07/12 : « ok pour Implosion » : les 0,3 dernières secondes de sa cloche, l'obus
  // aspire vers son point de chute les ennemis à deux fois sa zone, qui arrivent presque au centre quand il explose ; une
  // fois par seconde par ennemi, jamais un grand ; chiffres de moi — voir `Arme.implosion`)
  // (… RABATTUS DANS LA ZONE, PAS AU CENTRE — Keko, 07/12 : « pas qu'il les attire trop vers le centre » : à 0,6 de la zone)
  variation('obusier-implosion', 'obusier', 'Implosion', 'Avant d’exploser, l’obus aspire les ennemis autour de lui.', changerA('obusier', (a) => ({ ...a, implosion: { duree: 0.3, etendue: 2, part: 0.6 } }))),
  // (« ONDE DE CHOC », À LA PLACE DE « GROS CALIBRE » — Keko, 24/11 : Gros calibre « n'apporte pas vraiment une richesse au
  // gameplay : l'augmentation de zone peut déjà avoir un effet là-dessus » ; « l'explosion libère une onde de choc qui se
  // déplace sur une distance beaucoup plus grande » ; 120, 30 %, 0,5 s : Keko — voir `Arme.onde`) (en 1 s — Keko : « il va
  // trop vite ; deux fois moins vite »)
  variation('obusier-onde', 'obusier', 'Onde de choc', 'Chaque explosion libère une large onde de choc.', changerA('obusier', (a) => ({ ...a, onde: { portee: 3, part: 0.3, duree: 1 } }))),
  // L'ARC TESLA
  // (… ORAGE ET CONDUCTION FUSIONNÉES — Keko, 10/12 : « elles ont finalement le même rôle, augmenter le nombre de cibles
  // touchées » : plus de trois ennemis de plus ; chaque ennemi foudroyé lance un arc sur deux autres près de lui, sans
  // perte, hors de la zone s'il le faut, déjà foudroyé ou non — voir `Arme.sphere.foudre.eventail`)
  variation('tesla-rebonds', 'tesla', 'Orage', 'Chaque ennemi foudroyé lance un arc sur deux autres ennemis proches.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, foudre: { cibles: a.sphere.foudre?.cibles ?? 3, ...a.sphere.foudre, eventail: { n: 2, saut: 45 } } } }))),
  // (« POLARITÉ », À LA PLACE DE « CONDUCTION » — Keko, 10/12 (d'abord « Traque » ; « un meilleur nom, un truc avec
  // l'électricité » : la boule et l'ennemi, de charges opposées, s'attirent) : « on enlève Conduction et on remplace par une carte qui fait
  // que la bobine poursuit les cibles proches ; sur un boss mobile, elle le suit plus ou moins » : la boule vire vers
  // l'ennemi verrouillé, sinon le plus proche d'elle, à 80 ; Conduction fusionnée dans l'Orage — voir `Arme.sphere.poursuite`)
  variation('tesla-polarite', 'tesla', 'Polarité', 'La boule poursuit l’ennemi le plus proche, ou l’ennemi verrouillé.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, poursuite: { vue: 80, force: 4 } } }))),
  // (« ACCUMULATEUR », SA VARIATION SUR COUP CRITIQUE, À LA PLACE DE « CRYOGÉNIQUE » — Keko, 24/11 : « les coups critiques de la
  // bobine augmentent ses dégâts de X % pour toute sa durée restante » ; +20 %, cumulable — voir `Arme.sphere.accumulateur`)
  variation('tesla-accumulateur', 'tesla', 'Accumulateur', 'Chaque critique augmente les dégâts pour la durée de la bobine.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, accumulateur: 0.2 } }))),
  // (« HAUTE TENSION », À LA PLACE DE « SURTENSION » — Keko, 24/11 : « la bobine laisse dans son sillage une traînée électrique » ;
  // « 30/s, 2 s, large de 5 », la place et le nom : Keko ; PUIS LARGE COMME TOUTE SA ZONE, 10/s — Keko : « beaucoup moins de
  // dégâts, mais beaucoup plus large » ; les 10/s, de moi — voir `Arme.sphere.trainee`)
  variation('tesla-haute-tension', 'tesla', 'Haute tension', 'La boule laisse une traînée électrique derrière elle.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, trainee: { duree: 2, dps: 10, largeur: 0 } } }))),
  // (« MAGNÉTISME », À LA PLACE DE « CHAMP TESLA » — Keko, 24/11 : « attire les ennemis ET les pépites » ; « douce, sur 60 »,
  // choisi par Keko ; la place, de moi — le champ faisait doublon avec la Tempête de la Sentinelle ; voir `Arme.sphere.magnetisme`)
  variation('tesla-magnetisme', 'tesla', 'Magnétisme', 'La boule attire les ennemis et les cristaux autour d’elle.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, magnetisme: { rayon: 60, periode: 0.9, impulsion: 10 } } }))),
  // (« COURT-CIRCUIT », À LA PLACE DE « GRANDE BOBINE » — Keko, 24/11 : « la bobine explose à la fin dans une décharge d'énergie » ;
  // « 150, 1,5 fois sa zone », la place et le nom : Keko — 150 étant 2,6 fois son éclair de 58, la décharge suit les cartes
  // « Dégâts » ; voir `Arme.sphere.court`)
  variation('tesla-court-circuit', 'tesla', 'Court-circuit', 'À sa fin, la boule explose en une décharge d’énergie.', changerA('tesla', (a) => ({ ...a, sphere: a.sphere === undefined ? undefined : { ...a.sphere, court: { part: 150 / 58, taille: 1.5 } } }))),
  // LE LANCE-GRENADES
  // (LES MINES, À LA PLACE DE LA FRAGMENTATION — Keko, 01/12 : « les fragments vont beaucoup trop loin, visuellement
  // c'est absurde ; changer cette carte » ; il a choisi la mine parmi quatre idées : au bout de sa minuterie, la grenade
  // s'arme et RESTE 4 s — « Cadence / durée » l'allonge —, ses dégâts ×1,5 ; elle explose dès qu'un ennemi entre dans
  // sa zone, ou au bout de ses 4 s — voir `Arme.amorce`)
  variation('grenades-mines', 'grenades', 'Mines', 'Les grenades se posent en mines plus fortes, qu’un ennemi fait sauter.', changerA('grenades', (a) => ({ ...a, amorce: { duree: 4, bonus: 1.5 } }))),
  // (« GRENADES GIVRÉES », SON ÉLÉMENT, À LA PLACE DE « CRYOGÉNIQUES » — Keko, 24/11 : la grenade à retardement ne touche rien
  // en vol, elle givre toute sa zone en explosant, et ses éclats aussi ; Incendiaires RETIRÉE — un seul élément par arme ;
  // le lance-grenades n'a que cinq variations en attendant)
  variation('grenades-givrees', 'grenades', 'Grenades givrées', 'L’explosion applique givre à tous les ennemis touchés.', changerA('grenades', V.cryo)),
  // (« TÉLÉGUIDAGE » — Keko, 24/11 : « les grenades se déplacent et fondent sur les ennemis » ; au contact, à 60, la sixième
  // place : Keko — voir `Arme.teleguidage`)
  variation('grenades-teleguidage', 'grenades', 'Téléguidage', 'Les grenades fondent sur les ennemis et explosent au contact.', changerA('grenades', (a) => ({ ...a, teleguidage: { vitesse: 60 } }))),
  // (RAFALE EN DEMI-CERCLE — Keko, 24/11 : « une variation qui lancerait 6 grenades à la place de 3, dans un éventail
  // beaucoup plus large » ; à la place de l'ancienne Rafale — cinq grenades serrées — ; 70 % chacune, un demi-cercle :
  // Keko — six grenades à 36° l'une de l'autre, 180° en tout, centrées sur la visée) (« BARRAGE » — Keko, 24/11 : « change
  // le nom Rafale, ce n'est pas vraiment une rafale »)
  variation('grenades-rafale', 'grenades', 'Barrage', 'Six grenades à chaque tir, en demi-cercle.', changerA('grenades', (a) => ({ ...a, gerbe: { nombre: 6, ecart: Math.PI / 5 }, degats: fois(a, 0.7) }))),
  // (« ÉTOURDISSEMENT », SA VARIATION SUR COUP CRITIQUE, À LA PLACE DE « DRONES » — Keko, 24/11 : « les ennemis qui subissent
  // des dégâts critiques des grenades sont étourdis » ; 1 s, la place : Keko ; l'explosion seule, pas les éclats — voir
  // `Arme.etourdissement`)
  variation('grenades-etourdissement', 'grenades', 'Étourdissement', 'Les coups critiques des explosions étourdissent les ennemis.', changerA('grenades', (a) => ({ ...a, etourdissement: { duree: 1 } }))),
  // (« DOUBLE EXPLOSION », À LA PLACE DE « GROS CALIBRE » — Keko, 24/11 : Gros calibre faisait doublon avec les cartes
  // « Dégâts » et « Zone et portée » ; « la double explosion, ça apporte vraiment quelque chose » — Leurre et Pièges
  // recoupaient Téléguidage ; 0,5 s, 50 % — voir `Arme.double`) (0,8 s — Keko : « l'animation de la première explosion
  // givrée n'est pas finie que la deuxième se déclenche » : la glace dure 0,7 s)
  // (« CHAPELET », À LA PLACE DE LA DOUBLE EXPLOSION — Keko, 26/11 : « un peu simple et pas terrible » ; « la grenade explose
  // 3 fois, mais en ligne droite », de plus en plus petite — deux de plus, 0,15 s l'une après l'autre, à un rayon devant
  // la précédente, ×0,8 la taille, 60 % des dégâts : de moi — voir `Arme.chapelet`)
  variation('grenades-chapelet', 'grenades', 'Chapelet', 'Chaque grenade explose trois fois, en ligne droite.', changerA('grenades', (a) => ({ ...a, chapelet: { nombre: 2, delai: 0.15, ecart: 1, taille: 0.8, part: 0.6 } }))),
  // LA BALISE LASER
  // (le Fauchage, une barre en travers du rayon, essayé et retiré — Keko, 25/11 : « les deux variantes servent le même
  // objectif ; on reste sur la résonance »)
  // (DÉCHARGE, à la place de Deux balises — une seconde balise ajoutait une attaque à côté — Keko, 25/11 : « une décharge
  // énergétique assez large à l'endroit où la balise est posée initialement » : sur 36, 150 % des dégâts — voir
  // `lien.decharge` ; chiffres de moi)
  variation('lien-decharge', 'lien', 'Décharge', 'En se posant, la balise libère une large décharge d’énergie.', changerA('lien', (a) => ({ ...a, lien: a.lien === undefined ? undefined : { ...a.lien, decharge: { rayon: 36, part: 1.5 } } }))),
  // (FOCALISATION, à la place de Longue vie — « on a déjà des cartes qui pourront augmenter la durée des effets » — Keko,
  // 25/11 : « sur toute sa durée, la barrière gagne en puissance ; le trait s'épaissit et devient plus lumineux, comme si le
  // laser se concentrait, et ses dégâts augmentent jusqu'à la fin » : à sa fin, ×2,5 les dégâts, ×3 l'épaisseur — voir
  // `lien.focale` ; chiffres de moi)
  variation('lien-focale', 'lien', 'Focalisation', 'Plus le rayon dure, plus il est épais et puissant.', changerA('lien', (a) => ({ ...a, lien: a.lien === undefined ? undefined : { ...a.lien, focale: { degats: 2.5, epaisseur: 3 } } }))),
  // (RÉSONANCE, à la place de Faisceau large — Keko, 25/11 : « une onde d'énergie qui fait des allers-retours le long du
  // rayon et fait des dégâts aux ennemis qu'elle traverse » : de la balise au vaisseau en 0,5 s, et retour ; une frappe
  // par passage à 8 d'elle, la moitié des dégâts — voir `lien.onde` ; chiffres de moi ; puis, avec le Fauchage, « augmente
  // un petit peu le rayon de la résonance et ses dégâts » : 10, 60 %)
  variation('lien-onde', 'lien', 'Résonance', 'Une onde d’énergie fait des allers-retours le long du rayon.', changerA('lien', (a) => ({ ...a, lien: a.lien === undefined ? undefined : { ...a.lien, onde: { trajet: 0.5, rayon: 10, part: 0.6 } } }))),
  // (… PLUS GRANDE ET PLUS FORTE QUE LA DÉCHARGE — Keko, 01/12 : « plus dure à toucher avec, alors que l'explosion quand
  // on la pose, c'est plus facile » : 46 et 350 %, d'abord 30 et 300 % ; la Décharge, 36 et 150 %)
  variation('lien-surcharge', 'lien', 'Surcharge', 'À la fin de sa vie, la balise explose.', changerA('lien', (a) => ({ ...a, lien: a.lien === undefined ? undefined : { ...a.lien, explosion: { rayon: 46, part: 3.5 } } }))),
  // (ÉCLATEMENT, SA VARIATION SUR COUP CRITIQUE — Keko, 25/11 : d'abord la Réfraction, un second rayon vers le voisin ;
  // puis « à la place de rebondir sur un autre ennemi, une petite explosion de zone autour de l'ennemi qui subit le
  // critique » : sur 16, 60 % des dégâts, avec le givre — voir `lien.eclat` ; le rayon tire ses critiques)
  variation('lien-eclat', 'lien', 'Éclatement', 'Un coup critique du rayon provoque une petite explosion.', changerA('lien', (a) => ({ ...a, lien: a.lien === undefined ? undefined : { ...a.lien, eclat: { rayon: 16, part: 0.6 } } }))),
  // (CRYOGÉNIQUE, SON ÉLÉMENT — Keko, 25/11 : « on va garder le rayon cryogénique, et supprimer enflammé » ; le givre vaut
  // aussi pour l'explosion de la Surcharge)
  variation('lien-cryo', 'lien', 'Cryogénique', 'Le rayon gèle et ralentit ce qu’il traverse.', changerA('lien', V.cryo)),
  // LES DRONES D'ESCORTE
  // (ESCADRILLE — Keko, 24/11 : un avion de plus, dans l'axe ; puis « plutôt +2 avions, et la formation en mode oiseau » :
  // un V d'oies — les deux de base en tête, à 16 des flancs, les deux nouveaux plus en arrière et plus écartés, à 32)
  variation('escorte-plus', 'escorte', 'Escadrille', 'Deux mini-avions de plus, en V.', ajouterA('escorte', (a) => drones(a, { cadence: a.cadence, degats: a.degats, portee: a.portee }, 2, Math.PI / 2).map((d, k) => ({ ...d, place: 22 + k, orbite: { ...a.orbite!, phase: Math.PI / 2 + k * Math.PI, formation: { x: -17, y: k === 0 ? -32 : 32 } } })))),
  // (LA CADENCE MONTANTE, à la place des Perforantes puis du Kamikaze — Keko, 25/11 : « le tir qui traverse, je suis pas
  // fan », puis du Kamikaze « toutes les 8 secondes, ça fait long » : sur la cible qu'il garde, chaque avion tire de plus
  // en plus vite, ×3 en 3 s, balles ou missiles — voir `Arme.montee` ; chiffres de moi)
  // (… ×2 EN 3 S — Keko, 10/12 : « freiner l'escorte » : avec l'Escadrille et les Mini-missiles, elle se multipliait, mesurée
  // à deux fois les autres armes)
  variation('escorte-montee', 'escorte', 'Cadence montante', 'Sur la même cible, les mini-avions tirent de plus en plus vite.', changerA('escorte', (a) => ({ ...a, montee: { max: 2, duree: 3 } }))),
  // (« BALLES ACIDES », SON ÉLÉMENT, À LA PLACE D'INCENDIAIRES ET DE CRYOGÉNIQUES — Keko, 24/11 : la corrosion, proposée — le
  // feu est à l'obusier, le givre aux grenades, l'électricité au railgun et à la bobine ; l'escorte devient un soutien qui
  // ronge de loin, et tout ce qu'elle touche prend 20 % de plus des autres armes ; la corrosion du laser acide, aux
  // chiffres du vortex ; un seul élément par arme : cinq variations en attendant)
  variation('escorte-acide', 'escorte', 'Acidification','Les tirs des mini-avions appliquent corrosion.', changerA('escorte', (a) => ({ ...a, corrosif: { duree: 3, bonus: CORROSION_DU_VORTEX } }))),
  // (« DÉSIGNATION », SA VARIATION SUR COUP CRITIQUE — Keko, 24/11, proposée : un critique des mini-avions marque l'ennemi
  // 3 s, toutes les armes y ont +25 points de chance critique — sauf l'escorte elle-même, « sinon c'est une boucle » (Keko)
  // — voir `Arme.designation`)
  variation('escorte-designation', 'escorte', 'Désignation', 'Les ennemis touchés par un critique subissent plus de critiques.', changerA('escorte', (a) => ({ ...a, designation: { duree: 3, bonus: 0.25 } }))),
  // (LA CHASSE, à la place du Ricochet — Keko, 25/11 : « au lieu de rester proche du vaisseau, ils partent en chasse » ;
  // « le ricochet et le tir qui traverse, je suis pas fan » : plus d'ailiers, ils vont tous tourner autour du verrouillé,
  // sinon du plus fort à 160 du vaisseau — voir `orbite.chasse`)
  variation('escorte-chasse', 'escorte', 'Chasse', 'Les mini-avions partent chasser la cible la plus forte.', changerA('escorte', (a) => ({ ...a, orbite: { ...a.orbite!, ailier: false, chasse: true, laisse: 160 } }))),
  // (LES MISSILES, à la place des Roquettes — Keko, 25/11 : d'abord un missile toutes les 2 s en plus des balles, « ça se
  // voit pas trop » ; puis « remplacer les tirs normaux carrément par des missiles » : chaque tir est un petit missile
  // guidé qui explose sur 11, cadence ×2,5 et dégâts ×2,5 — les dégâts par seconde des balles sur une cible, la zone en
  // plus ; voir `Arme.missiles`)
  variation('escorte-missiles', 'escorte', 'Mini-missiles','Les mini-avions tirent des missiles guidés qui explosent.', changerA('escorte', (a) => ({ ...a, cadence: a.cadence * 2.5, degats: fois(a, 2.5), missiles: { rayon: 11, vitesse: 140, vie: 1.6 } }))),
  // LA TENTACULE DU KRAKEN (Keko, 27/11 : « on va faire le même travail qu'on a fait pour le chasseur et l'empire » ; Venin,
  // la corrosion, refusé — « on a déjà pas mal d'éléments de type toxique avec les Xénoïdes » —, la Ponction — un soin pris
  // sur les piqûres, « des quantités de points de vie astronomiques » —, la Projection, l'Étreinte et l'Enchaînement retirés)
  // (« MÉDUSE », SON ÉLÉMENT — Keko : « l'élément électrique, un petit peu comme les crochets d'une méduse » ; le nom, de moi,
  // « Électrique » est au railgun)
  variation('tentacule-meduse', 'tentacule', 'Méduse', 'Les piqûres appliquent électrocution.', changerA('tentacule', (a) => ({ ...a, electrocution: { ...ELECTROCUTION_DU_VORTEX } }))),
  // (LA TENAILLE, L'EMPALEMENT ET LA MARIONNETTE — deux fois —, essayés puis SUPPRIMÉS — Keko, 27/11 : « toutes les autres, je les trouve
  // pas terribles, donc on supprime tout ; au final, on a notre élément et notre effet critique » — voir docs/vaisseau.md)
  // (« FOUET », REFAIT — Keko, 27/11 : « j'aime quand même bien l'idée du balayage, mais il était mal exécuté ; prendre le
  // même tentacule et le déplacer comme un fouet, et laisser une traînée de slash » ; il a d'abord remplacé la piqûre, puis
  // « on peut garder la piqûre en permanence et rajouter le balayage quand on prend la carte, en plus de la piqûre, avec un
  // intervalle un petit peu plus long » : UNE ATTAQUE EN PLUS, toutes les 1,2 s — la piqûre reste —, une des tentacules du
  // Kraken balaie un arc de 115° à la distance de l'insecte visé, dégâts entiers — chiffres de moi ; voir `Arme.fouet`)
  variation('tentacule-fouet', 'tentacule', 'Fouet', 'Régulièrement, une tentacule fouette en arc de cercle.', ajouterA('tentacule', (a) => [ajoutee(a, 9, { cadence: 1.2, tentacule: undefined, fouet: { ouverture: 1, duree: 0.25 } })])),
  // (« LACÉRATION » — Keko, 27/11 : d'abord six coups de six tentacules ; puis « 3 coups rapides avec une seule tentacule à
  // chaque attaque, en la faisant onduler rapidement pour faire 3 slash » : la tentacule reste et frappe trois fois, une
  // toutes les 0,1 s, 45 % des dégâts chacune — chiffres de moi ; voir `Arme.tentacule.lacere`)
  variation('tentacule-laceration', 'tentacule', 'Lacération', 'À chaque attaque, la tentacule frappe trois fois de suite.', changerA('tentacule', (a) => (a.tentacule === undefined ? a : { ...a, tentacule: { ...a.tentacule, lacere: { coups: 3, intervalle: 0.1, part: 0.45 } } }))),
  // (« ENVERGURE » — Keko, 27/11 : « quand le Kraken est immobile, sa portée augmente progressivement jusqu'à un maximum ;
  // le balayage bénéficie de cette portée » : jusqu'au double en 3 s sans pousser — pas « immobile » : dès que la propulsion s'arrête —, repliée en 0,4 s quand il pousse — chiffres
  // de moi ; voir `Arme.deploiement`)
  variation('tentacule-envergure', 'tentacule', 'Envergure', 'Sans propulsion, la portée double, puis les coups repoussent.', changerA('tentacule', (a) => ({ ...a, deploiement: { max: 2, montee: 3, descente: 0.4, seuil: 0.05, recul: { distance: 12, tous: 0.8 } } }))),
  // (« LANGUE » — « Harpon » est le nom de l'arme mise de côté — Keko, 27/11 : la carte anti-boss de la Tentacule, le harpon mis de côté le 23/11 pour les Xénoïdes ; « il
  // faudrait qu'il sorte de la gueule du Kraken, comme une langue harpon » : UNE ATTAQUE EN PLUS — la piqûre reste —, la
  // langue part de la gueule sur l'ennemi le plus résistant à portée, s'y plante (un coup de la tentacule) et le ronge de 60 %
  // des dégâts de la tentacule par seconde, jusqu'à quatre fois plus en 4 s ; elle lâche s'il sort de 1,3 fois la portée, et
  // repart 1,5 s après — chiffres de moi ; voir `Arme.harpon.langue`)
  variation('tentacule-langue', 'tentacule', 'Langue', 'Une langue harponne l’ennemi le plus résistant et le ronge.', ajouterA('tentacule', (a) => [ajoutee(a, 11, { cadence: 1.5, degats: fois(a, 0.6), tentacule: undefined, deploiement: undefined, harpon: { vitesse: 300, max: 4, montee: 4, rupture: 1.3, impact: 1.67, langue: [7.8, 0] } })])),
  // (« BOUTURE », SA VARIATION SUR COUP CRITIQUE — Keko : « un mini tentacule pousse sur l'ennemi touché, qui se met à attaquer
  // les ennemis proches » : 4 s, une piqûre toutes les 0,5 s à 30, 40 % des dégâts — chiffres et nom de moi ; voir
  // `Arme.bouture` ; elle grandit de 25 % à chaque critique qui la relance, jusqu'au double — Keko, 27/11, chiffres de moi)
  variation('tentacule-bouture', 'tentacule', 'Bouture', 'Un critique fait pousser sur l’ennemi une tentacule qui attaque.', changerA('tentacule', (a) => ({ ...a, bouture: { duree: 4, periode: 0.5, portee: 30, part: 0.4, croissance: { pas: 0.25, max: 2 } } }))),
  // LA NUÉE DU KRAKEN (Keko, 27/11 : « ok pour luciole, éclosion, essaimage (la durée augmente le temps du deuxième essaim)
  // pour l'instant » ; Curée, Carapace vivante et Piqué proposées, pas retenues pour l'instant)
  // (« LUCIOLES », SON ÉLÉMENT, la brûlure — pas un toxique de plus chez les Xénoïdes ; au vortex la brûlure est la même
  // pour toutes les sources)
  variation('nuee-lucioles', 'nuee', 'Lucioles', 'Les morsures appliquent brûlure.', changerA('nuee', (a) => ({ ...a, incendiaire: { duree: 3, dps: 2 } }))),
  // (« ÉCLOSION », SA VARIATION SUR COUP CRITIQUE : pondu 3 s ; mort, de 1 à 10 larves selon sa taille, 3 s, la moitié du budget pour quatre, qui volent à 55 vers l'insecte le plus proche — chiffres de moi)
  variation('nuee-eclosion', 'nuee', 'Éclosion', 'Un ennemi pondu par un critique libère des larves à sa mort.', changerA('nuee', (a) => ({ ...a, eclosion: { delai: 3, duree: 3, rayon: 20, part: 0.5, vitesse: 55 } }))),
  // (« ESSAIMAGE » : toutes les 20 morsures, 6 s, 60 de vitesse, un nuage de 18, le budget de base, à 150 du vaisseau au plus —
  // chiffres de moi)
  variation('nuee-essaimage', 'nuee', 'Essaimage', 'Bien nourrie, la nuée se dédouble : un second nuage chasse seul.', changerA('nuee', (a) => ({ ...a, essaimage: { duree: 6, vitesse: 60, rayon: 18, part: 1, laisse: 150, morsures: 20 } }))),
  // (« COUVÉE » — Keko, 28/11 : « une carte qui génère périodiquement ces mêmes petits insectes qui foncent sur les ennemis
  // proches » : d'abord quatre larves toutes les 3 s ; « je voyais une génération 1 par 1, mais un peu plus fréquente » : UNE
  // larve toutes les 0,75 s, 3 s, à 80 — quatre en vol, la moitié du budget à elles quatre —, s'il y a un insecte à 150 — nom et chiffres de
  // moi ; « Cadence / durée » presse son minuteur, sans allonger leur vie ; voir `Arme.couvee`)
  variation('nuee-couvee', 'nuee', 'Couvée', 'Régulièrement, des larves foncent sur les ennemis proches.', changerA('nuee', (a) => ({ ...a, couvee: { tous: 0.75, larves: 1, duree: 3, rayon: 20, part: 0.5, vitesse: 80, vue: 150 } }))),
  // (« REINE » — Keko, 28/11 : « j'aime la reine, essayons ça » : un gros insecte en plus, sur l'ennemi le plus résistant à
  // portée ; tout le budget de la nuée à elle seule, fixe, à 140, lâche à 1,3 fois la portée — sa carte contre les gros ;
  // chiffres de moi ; voir `Arme.reine`)
  variation('nuee-reine', 'nuee', 'Reine', 'Une reine s’acharne sur l’ennemi le plus résistant.', changerA('nuee', (a) => ({ ...a, reine: { part: 1, vitesse: 140, lache: 1.3 } }))),
  // (« CHAROGNARDS » — Keko, 28/11 ; d'abord le ramassage des cristaux à portée, « la même chose » que le Magnétisme : les
  // ennemis tués par la nuée donnent leurs cristaux tout de suite, sans les lâcher, et 25 % de plus — chiffre de moi ; voir
  // `Arme.charognards`)
  variation('nuee-charognards', 'nuee', 'Charognards', 'Les ennemis tués par la nuée donnent aussitôt plus de cristaux.', changerA('nuee', (a) => ({ ...a, charognards: { bonus: 0.25 } }))),
  // LES REJETONS DU KRAKEN (Keko, 28/11 : « OK pour Abyssaux, Mitose et Alpha », puis Lignée, les Faucheurs et le Sacrifice ;
  // Étreinte, Meute, Garde et Nichée proposées, pas retenues)
  // (« ABYSSAUX », LEUR ÉLÉMENT, le givre — la Tentacule a l'électrocution, la Nuée la brûlure)
  variation('rejetons-abyssaux', 'rejeton', 'Abyssaux', 'Les coups des rejetons appliquent givre.', changerA('rejeton', V.cryo)),
  // (« MITOSE », LEUR VARIATION SUR COUP CRITIQUE : un petit rejeton, 4 s, la moitié des dégâts, trois au plus, qui ne se
  // divise pas — chiffres de moi ; voir `Arme.mitose`)
  variation('rejetons-mitose', 'rejeton', 'Mitose', 'Un critique d’un rejeton fait naître un petit rejeton éphémère.', changerA('rejeton', (a) => ({ ...a, mitose: { duree: 4, part: 0.5, max: 3 } }))),
  // (« ALPHA » — Keko : « un des rejetons actifs, toujours un, mais pas plus d'un, soit un alpha qui fasse plus de dégâts.
  // Mais c'est tout » — d'abord proposé en rejeton unique et permanent : deux fois les dégâts, chiffre de moi ; voir `Arme.alpha`)
  variation('rejetons-alpha', 'rejeton', 'Alpha', 'Un des rejetons est un alpha, deux fois plus fort.', changerA('rejeton', (a) => ({ ...a, alpha: { degats: 2 } }))),
  // (« LIGNÉE » — Keko, 28/11 : « ok pour la carte lignée » : un rejeton qui tue gagne 2 s et grossit de 10 %, jusqu'au double,
  // 30 s de vie au plus — chiffres de moi ; voir `Arme.lignee`)
  variation('rejetons-lignee', 'rejeton', 'Lignée', 'Un rejeton qui tue vit plus longtemps et grossit.', changerA('rejeton', (a) => ({ ...a, lignee: { vie: 2, pas: 0.1, max: 1, plafond: 30 } }))),
  // (« FAUCHEURS » — Keko, 28/11 : « un peu comme les tentacules du Kraken, le rejeton fait des slashes de zone » : son coup
  // devient un arc de 34, ±1 rad, à 80 % des dégâts sur tout ce qu'il couvre — nom et chiffres de moi ; voir `Arme.faux`)
  variation('rejetons-faucheurs', 'rejeton', 'Faucheurs', 'Les rejetons fauchent en arc tous les ennemis devant eux.', changerA('rejeton', (a) => ({ ...a, faux: { rayon: 34, ouverture: 1, part: 0.8 } }))),
  // (« SACRIFICE » — Keko, 28/11 : « je propose le dernier souffle, où le rejeton fait une attaque kamikaze explosive » ; pas
  // « Dernier souffle » : les missiles ont déjà leur « Souffle » : à la fin de sa vie, il se rue à 220 sur l'insecte le plus
  // proche à 150 et explose — six fois son coup, sur 22, 1,2 s d'élan au plus — chiffres de moi ; voir `Arme.sacrifice`)
  variation('rejetons-sacrifice', 'rejeton', 'Sacrifice', 'En fin de vie, un rejeton se rue sur un ennemi et explose.', changerA('rejeton', (a) => ({ ...a, sacrifice: { rayon: 22, part: 6, vitesse: 220, elan: 1.2, vue: 150 } }))),
  // LE LANCE-FLAMMES DE LA SALAMANDRE (Keko, 05/12 : « passons aux cartes spéciales du lance-flammes ») — pas de carte
  // d'élément : il brûle d'office, comme la bobine électrocute
  // (« CHALUMEAU », sa carte contre les boss — Keko : « lorsqu'on n'a qu'une seule cible, la flamme se resserre en un jet ;
  // quand 2 cibles ou plus viennent à portée, l'attaque s'élargit » : un tiers du cône, une fois et demie la portée, ×2,5
  // — chiffres de moi ; voir `Arme.flamme.jet`)
  // (… PUIS UN SOUFFLE DROIT — Keko, 05/12 : « je vois plutôt un souffle moins en cône et vraiment droit » : 0,35 → 0,1 du
  // demi-angle, l'insecte entier compte ; le dessin, un trait)
  variation('flammes-chalumeau', 'flammes', 'Chalumeau', 'Contre une cible seule, la flamme devient un jet long et puissant.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, jet: { cone: 0.1, portee: 1.5, facteur: 2.5 } } }))),
  // (« COMÈTE » — Keko : « pour le feu derrière, plutôt laisser un chemin de feu sur notre passage » ; à la place de la
  // Tuyère : une flaque de feu tous les 8, de 8, 2,5 s, la moitié des dégâts de la flamme par seconde, qui brûle — nom et
  // chiffres de moi ; voir `Arme.flamme.chemin`)
  variation('flammes-comete', 'flammes', 'Comète', 'Laisse sur son passage un chemin de feu.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, chemin: { pas: 8, rayon: 8, duree: 2.5, dps: fois(a, 0.5) } } }))),
  variation('flammes-fournaise', 'flammes', 'Fournaise', 'Tenue sans arrêt, la flamme chauffe : plus large, plus forte, bleue.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, fournaise: { duree: 2, evasement: 0.5, gain: 0.5, repit: 0.5 } } }))),
  variation('flammes-calcination', 'flammes', 'Calcination', 'Un coup critique inflige ses dégâts une seconde fois sur 6 s. Cumulable.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, calcination: { part: 1, duree: 6 } } }))),
  // (LA DÉFERLANTE — Keko, 06/12, d'abord la Torchère, une flamme qui grossissait par bouffées ; « je propose de changer
  // complètement l'idée : on libère une petite onde de choc en cône, qui correspond au cône de la flamme, mais qui s'étend
  // plus loin devant, qui continue d'avancer, qui enflamme les ennemis et fait des dégâts » : toutes les 2,5 s de tir, jusqu'à
  // 2,5 fois la portée, à 220, une fois et demie les dégâts de l'arme ; chiffres de moi — voir `Arme.flamme.deferlante`)
  variation('flammes-deferlante', 'flammes', 'Déferlante', 'Régulièrement, une vague de feu part devant, plus loin que la flamme.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, deferlante: { tous: 2.5, portee: 2.5, vitesse: 220, part: 1.5 } } }))),
  // (LES FEUX FOLLETS — Keko, 06/12 : « des petites flammes, comme des petits serpents de flammes, assez courts et qui
  // ondulent, partent du vaisseau un petit peu dans toutes les directions et se dirigent vers les ennemis pour les
  // enflammer ; en priorité les plus proches » ; puis « ils appliquent brûlure sans rien faire d'autre ; sur un ennemi qui
  // brûle déjà, des dégâts directs à la place ; en priorité ceux qui ne brûlent pas » : trois toutes les 1,5 s, à 2,5 fois
  // la portée, la moitié des dégâts de l'arme sur un ennemi en feu ; chiffres de moi — voir `Arme.flamme.follets`)
  variation('flammes-follets', 'flammes', 'Feux follets', 'Des flammèches enflamment les ennemis, ou frappent ceux en feu.', changerA('flammes', (a) => (a.flamme === undefined ? a : { ...a, flamme: { ...a.flamme, follets: { tous: 1.5, nombre: 3, portee: 2.5, vitesse: 170, part: 0.5, vie: 1.6 } } }))),
  // (LA FONTE — Keko, 06/12 : « tout ennemi qui subit la flamme va fondre, et subit un pourcentage de dégâts multiplicatif
  // de toutes les autres sources, la brûlure, les autres armes, les autres joueurs ; pas un trop gros pourcent, 15 % » —
  // voir `Arme.flamme.fonte`, `majorerParLAcide`)
  // (… RETIRÉE — Keko, 07/12 : « enlève Fonte » ; le lance-flammes en avait sept, une de trop ; sa règle reste dans
  // `jeu.ts`, plus aucune carte ne la propose)
  // LES TOURELLES DE L'INGÉNIEUR (Keko, 07/12 : « on va passer aux 6 cartes spéciales de la tourelle » ; « allez, fais-moi
  // tout ça ») — chiffres de moi, à rejuger
  // (« DYNAMO », SON ÉLÉMENT — Keko : « ok pour l'électricité, mais Tesla rappelle trop la bobine » : ses balles électrocutent)
  variation('tourelles-dynamo', 'tourelle', 'Dynamo', 'Les balles des tourelles appliquent électrocution.', changerA('tourelle', (a) => ({ ...a, electrocution: { ...ELECTROCUTION_DU_VORTEX } }))),
  // (« COORDINATION », SA VARIATION SUR COUP CRITIQUE — « dès qu'une tour critique, toutes les autres tourelles à portée
  // tirent sur le même ennemi, une balle » — voir `Arme.pose.coordination`)
  variation('tourelles-coordination', 'tourelle', 'Coordination', 'Un critique d’une tourelle fait tirer les autres à portée sur l’ennemi.', changerA('tourelle', (a) => (a.pose === undefined ? a : { ...a, pose: { ...a.pose, coordination: { part: 0.5 } } }))),
  // (« BASTION », SA CARTE CONTRE LES BOSS — une sur quatre, deux fois moins vite, six fois plus fort : trois fois ses dégâts
  // par seconde, sur le plus résistant — voir `Arme.pose.bastion`)
  variation('tourelles-bastion', 'tourelle', 'Bastion', 'Une tourelle sur quatre est un canon lourd qui vise l’ennemi le plus résistant.', changerA('tourelle', (a) => (a.pose === undefined ? a : { ...a, pose: { ...a.pose, bastion: { chaque: 4, facteur: 6, lenteur: 2, ampleur: 1.4 } } }))),
  // (« SHRAPNEL », SA CARTE DE ZONE — ses balles explosent sur 10, la moitié de leurs dégâts ; « Zone / portée » l'agrandit)
  variation('tourelles-shrapnel', 'tourelle', 'Shrapnel', 'Les balles des tourelles explosent sur une petite zone.', changerA('tourelle', (a) => ({ ...a, zone: { rayon: 10, part: 0.5 } }))),
  // (« PROPULSEURS » — d'abord « Chenilles », « on est dans l'espace » (Keko, 07/12) : sans ennemi à portée, elles filent à
  // 25 vers le plus proche à 200 — voir
  // `Arme.pose.propulseurs`)
  variation('tourelles-propulseurs', 'tourelle', 'Propulseurs', 'Sans ennemi à portée, les tourelles se déplacent vers le plus proche.', changerA('tourelle', (a) => (a.pose === undefined ? a : { ...a, pose: { ...a.pose, propulseurs: { vitesse: 25, vue: 200 } } }))),
  // (« AUTODESTRUCTION » — en fin de vie, trois fois ses dégâts sur 22 ; « le combo chenille plus autodestruction : les
  // tourelles se déplacent pour exploser sur un ennemi » — voir `Arme.pose.autodestruction` ; la carte ne dit pas le combo,
  // Keko, 07/12)
  // (… RETIRÉE — Keko, 07/12 : « la tour n'explose que très rarement sur des ennemis… très inférieur aux autres » ; sa
  // règle reste dans `jeu.ts`, `Arme.pose.autodestruction`)
  // (« FUSILLADE », À SA PLACE — Keko, 07/12 : « ok pour barrage » ; le nom est pris par le lance-grenades : toutes les 4 s,
  // le tir d'une tourelle est une salve de cinq balles en éventail ; « Cadence / durée » presse sa minuterie — voir
  // `Arme.pose.barrage`)
  variation('tourelles-fusillade', 'tourelle', 'Fusillade', 'Toutes les 4 s, chaque tourelle tire une salve de cinq balles en éventail.', changerA('tourelle', (a) => (a.pose === undefined ? a : { ...a, pose: { ...a.pose, barrage: { tous: 4, nombre: 5, ouverture: 0.7 } } }))),
  // LA SCIE DE L'INGÉNIEUR (Keko, 08/12 : « on passe à la scie. On lui met une carte acide où la scie devient enveloppée
  // d'acide ») — nom de moi
  // (« VITRIOL », SON ÉLÉMENT — la corrosion : chaque coupe ronge, comme le Laser acide ; à l'écran, la lame sous un film
  // d'acide qui goutte — voir `Arme.corrosif`)
  variation('scie-vitriol', 'scie', 'Vitriol', 'La scie applique corrosion.', changerA('scie', (a) => ({ ...a, corrosif: { duree: 3, bonus: CORROSION_DU_VORTEX } }))),
  // (« TOUPIE », SA CARTE DE ZONE — Keko, 08/12 : « ok pour toupie » : au bout de l'aller, elle s'arrête 1 s et frappe tout
  // ce qui est à 18 d'elle toutes les 0,2 s ; « Zone / portée » agrandit le cercle, « Cadence / durée » allonge l'arrêt —
  // voir `Arme.scie.toupie`)
  variation('scie-toupie', 'scie', 'Toupie', 'En fin de course, la scie tourne 1 s sur place et frappe autour.', changerA('scie', (a) => (a.scie === undefined ? a : { ...a, scie: { ...a.scie, toupie: { duree: 1, rayon: 18, tic: 0.2 } } }))),
  // (« BOOMERANG », SA VARIATION SUR COUP CRITIQUE — Keko, 08/12 : « en cas de coup critique, une scie plus petite est
  // tirée par la grosse scie ; elle dessine un cercle et revient à son origine… ça peut provoquer beaucoup de petites
  // scies quand on tire dans un gros tas » : un cercle de 30 de diamètre qui passe par le milieu de la scie et la suit (« ne
  // décrit pas vraiment un cercle, elle avance et elle recule »), en 0,6 s, à 50 % ; « Zone / portée » agrandit le cercle — voir `Arme.scie.boomerang`)
  variation('scie-boomerang', 'scie', 'Boomerang', 'Un critique de la scie lance une mini-scie qui boucle et lui revient.', changerA('scie', (a) => (a.scie === undefined ? a : { ...a, scie: { ...a.scie, boomerang: { part: 0.5, rayon: 30, duree: 0.6 } } }))),
  // (« ENTAILLE » — Keko, 08/12 : « j'adore l'idée de l'entaille ; le fait d'être touché à l'aller et au retour, c'est
  // très intéressant » ; avec la Toupie, « l'entaille sur toute la trajectoire et tout le moment où elle tourne sur place,
  // déclenchée uniquement à la fin de la rotation et au retour » ; PUIS REFAITE, « un peu trop le bordel » : une scie qui
  // recoupe au retour un ennemi qu'elle a coupé à l'aller lui inflige une coupe bonus, à part, qui peut être critique —
  // voir `Arme.scie.entaille`)
  variation('scie-entaille', 'scie', 'Entaille', 'Coupé à l’aller puis au retour par la même scie : dégâts bonus.', changerA('scie', (a) => (a.scie === undefined ? a : { ...a, scie: { ...a.scie, entaille: { part: 1 } } }))),
  // (« FRONDE » — Keko, 08/12, son idée : « quand la scie revient, elle part dans le sens opposé, comme si le vaisseau la
  // tirait de l'arrière, et elle revient » ; « ok pour fronde, avec la toupie sur les deux courses » — voir
  // `Arme.scie.fronde`)
  variation('scie-fronde', 'scie', 'Fronde', 'À son retour, la scie repart à l’opposé pour une seconde course.', changerA('scie', (a) => (a.scie === undefined ? a : { ...a, scie: { ...a.scie, fronde: true } }))),
  // (« AFFÛTAGE » — Keko, 08/12 : « ok pour affûtage » : chaque ennemi coupé donne +15 % de dégâts à la scie jusqu'à son
  // retour ; la lame blanchit — voir `Arme.scie.affutage`)
  variation('scie-affutage', 'scie', 'Affûtage', 'Chaque ennemi coupé donne +15 % de dégâts à la scie jusqu’à son retour.', changerA('scie', (a) => (a.scie === undefined ? a : { ...a, scie: { ...a.scie, affutage: { part: 0.15 } } }))),
  // LE FLÉAU DE L'INGÉNIEUR (Keko, 08/12)
  // (« GRÊLE », SON ÉLÉMENT, le givre — Keko : « ça matchera mieux avec le côté il faut rester assez proche des ennemis ;
  // si on les ralentit, ça donne un peu plus de survivabilité ; et on a pas mal de feu dans l'Empire » : la masse et la
  // chaîne givrent ce qu'elles frappent ; à l'écran, une masse de glace qui sème du givre — nom de moi, voir `Arme.gel`)
  variation('fleau-grele', 'fleau', 'Grêle', 'La masse et la chaîne du fléau appliquent givre.', changerA('fleau', V.cryo)),
  // (« CONTREPOIDS » — Keko, 08/12 : « implante le contrepoids, j'aime bien l'idée » : une seconde masse, 0,55 fois la
  // première, à 60 % de ses dégâts, au bout opposé de la chaîne, plus court : 0,6 fois — Keko, 08/12 : « réduire un peu
  // sa taille et sa longueur » — voir `Arme.fleau.contrepoids`)
  variation('fleau-contrepoids', 'fleau', 'Contrepoids', 'Une seconde masse, plus petite, tourne au bout opposé de la chaîne.', changerA('fleau', (a) => (a.fleau === undefined ? a : { ...a, fleau: { ...a.fleau, contrepoids: { taille: 0.55, part: 0.6, bras: 0.6 } } }))),
  // (« MASSUE », d'abord « Bombardement » (Keko, 08/12 : « plutôt que bombardement on peut écrire massue ? » ; l'identifiant
  // reste `fleau-bombardement`) — Keko, 08/12 : « des grosses boules à piques qui tombent du ciel sur les ennemis aux alentours,
  // régulièrement, avec une cadence assez lente… une petite onde de zone » : toutes les 3 s, sur un ennemi à 110, 2,5 fois
  // la masse sur 25 (d'abord 14 ; « une petite zone d'effet, de la taille de l'onde de choc ») — voir `Arme.fleau.chute`)
  // (… 1,5 FOIS LA MASSE, d'abord 2,5 — Keko, 10/12 : « diminuer les dégâts, c'est mieux que baisser sa fréquence » ; mesurée
  // ×7,7 sur un groupe serré, la plus forte des cartes spéciales de l'Empire)
  variation('fleau-bombardement', 'fleau', 'Massue', 'Une grosse masse tombe du ciel sur un ennemi proche.', changerA('fleau', (a) => (a.fleau === undefined ? a : { ...a, fleau: { ...a.fleau, chute: { tous: 3, rayon: 25, part: 1.5, vue: 110, delai: 0.7 } } }))),
  // (« AVERSE », SA VARIATION SUR COUP CRITIQUE — Keko, 08/12 : « ok pour Averse » : un critique de la masse, de la chaîne
  // ou du contrepoids appelle une petite Massue du ciel sur l'ennemi touché — moitié de sa zone (12,5) et de ses dégâts (1,25
  // fois la masse), moitié de sa taille, une chute plus courte (0,5 s) — voir `Arme.fleau.averse`)
  variation('fleau-averse', 'fleau', 'Averse', 'Un critique du fléau fait tomber une petite masse du ciel sur l’ennemi.', changerA('fleau', (a) => (a.fleau === undefined ? a : { ...a, fleau: { ...a.fleau, averse: { rayon: 12.5, part: 1.25, delai: 0.5, taille: 0.5 } } }))),
  // (« CHAÎNE D'ANCRE », d'abord « Chaîne lourde » (la racine d'« Ogives lourdes », en réserve) — Keko, 08/12 : « ok pour chaîne lourde » : une chaîne d'ancre à gros maillons, deux fois plus
  // épaisse, qui frappe à 60 % de la masse au lieu de 6 — voir `Arme.fleau.chaine.lourde`)
  variation('fleau-chaine-lourde', 'fleau', 'Chaîne d’ancre', 'La chaîne du fléau s’épaissit et frappe presque comme la masse.', changerA('fleau', (a) => (a.fleau === undefined ? a : { ...a, fleau: { ...a.fleau, chaine: { ...a.fleau.chaine, epaisseur: a.fleau.chaine.epaisseur * 2, lourde: 0.6 } } }))),
  // (« ENCLUME » — Keko, 08/12 : « ok pour enclume », la carte contre les gros : chaque coup de la masse sur un même ennemi
  // +20 % sur le précédent, jusqu'à ×3, oublié après 2 s — voir `Arme.fleau.enclume`)
  variation('fleau-enclume', 'fleau', 'Enclume', 'La masse frappe plus fort à chaque coup sur un même ennemi.', changerA('fleau', (a) => (a.fleau === undefined ? a : { ...a, fleau: { ...a.fleau, enclume: { pas: 1.2, max: 3, oubli: 2 } } }))),
  // LE RAYON THERMIQUE DE LA SALAMANDRE (Keko, 06/12 : « déverrouiller la deuxième arme de la Salamandre, on va faire ses
  // cartes spéciales ») — pas de carte d'élément : il brûle d'office ; noms de moi
  // (« BRÛLIS » — « on enlève la ligne de feu de base et on en fait une carte spéciale » : la traînée d'avant, une flaque
  // tous les 5 du trait, de 6, 6 s, 0,23 des dégâts du coup par seconde — les 3 sur 7 d'avant —, qui brûle ; voir
  // `Arme.balayage.trainee`)
  // (… MOINS DENSE — Keko, 06/12 : « un peu dense ; avec énormément à l'écran en late game, ça va faire baisser le FPS ; la
  // calmer en intensité, comme la Comète, on ne voit rien dedans » : une flaque tous les 8 au lieu de 5, de 7, au dessin léger
  // de la Comète — `Flaque.leger` ; 0,3 du coup par seconde au lieu de 0,23, pour garder sa part de dégâts sur le trait)
  // (… « DÉCHIRURE » — Keko, 07/12 : sa traînée n'est plus du feu mais une déchirure de l'espace, « Déchirure ok » ;
  // l'identifiant reste `rayon-brulis`)
  variation('rayon-brulis', 'rayon', 'Déchirure', 'Le rayon déchire l’espace sur son passage ; ce qui le traverse brûle.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, trainee: { pas: 8, rayon: 7, duree: 6, dps: Math.max(1, Math.round(a.balayage.degats * 0.3)), brulure: 3, dpsBrulure: a.balayage.dpsBrulure } } }))),
  // (« CROISÉE » — « on tire deux rayons en même temps, sur deux trajectoires différentes ; sur une cible unique, les deux lui
  // passent dessus à des angles différents, un genre de croix, pas forcément à angle droit » : le second trait tourné de 60°
  // autour de la cible ; voir `Arme.balayage.double`)
  // (… ESSAYÉE AUTREMENT, PUIS RENDUE — Keko, 06/12 : fondue avec le Zigzag, supprimé, sous le nom de « Balayage », l'un
  // après l'autre, puis en aller-retour, puis en V ; « en fait, c'était mieux, double laser qui se croisent » : les deux
  // traits ensemble, comme au début)
  // (… « MIROIR » — Keko, 07/12 : « pour la Croisée, on la transforme en ton idée de satellite » : un miroir qui tourne
  // autour du vaisseau, à 22, un tour en 3 s ; le second trait part de lui, en même temps ; l'identifiant reste
  // `rayon-croisee` ; elle reste la carte anti-boss — voir `Arme.balayage.miroir`)
  // (… ET SON TRAIT CROISE CELUI DU VAISSEAU, EN SENS INVERSE — Keko, 07/12)
  variation('rayon-croisee', 'rayon', 'Miroir', 'Un miroir tourne autour du vaisseau et renvoie un second rayon.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, miroir: { distance: 22, periode: 3 } } }))),
  // (« POURSUITE » — le rayon permanent qui courait d'ennemi en ennemi — essayée puis SUPPRIMÉE, code compris — Keko,
  // 07/12 : « plutôt qu'un laser continu, fais-lui faire juste un aller-retour »)
  // (« VA-ET-VIENT », LA SIXIÈME — Keko, 07/12 : « un aller-retour avec un léger angle, comme si on dessinait un V » : au
  // bout, le trait repart vers son départ, tourné de 10° — il repasse près de la cible et la touche encore —, et frappe de
  // nouveau ce qu'il touche ; le trait dure deux fois plus ; l'angle est de moi — voir `Arme.balayage.retour`)
  // (… « ALLER-RETOUR » — Keko, 07/12 : « renomme Va-et-vient, Aller-retour plutôt »)
  variation('rayon-retour', 'rayon', 'Aller-retour', 'Le rayon revient sur ses pas, en V, et frappe une seconde fois.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, retour: { angle: 0.18 } } }))),
  // (« PILIER » — Keko, 06/12 : « un gros laser perpendiculaire au sol, venant du ciel, est créé à intervalle régulier et
  // poursuit les ennemis » : toutes les 6 s, s'il y a un ennemi à 110, un pilier de lumière de 10 tombe sur le plus proche,
  // le poursuit 3 s à 50, frappe ce qui est sous lui tous les quarts de seconde, à 0,3 des dégâts du rayon, et brûle ;
  // chiffres de moi — voir `Arme.balayage.pilier`)
  // (… « RAYON ORBITAL » — Keko, 06/12 : « nomme-le rayon orbital » ; le code dit encore « pilier »)
  variation('rayon-orbital', 'rayon', 'Rayon orbital', 'Régulièrement, un rayon tombe du ciel et poursuit les ennemis.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, pilier: { tous: 6, duree: 3, rayon: 10, vitesse: 50, part: 0.3, tic: 0.25, portee: 110 } } }))),
  // (« ÉTINCELLE », SA VARIATION SUR COUP CRITIQUE — Keko, 07/12 : « une étincelle de la même texture que le rayon, mais
  // crépitante, qui poursuit les ennemis en les traversant et en se superposant à eux ; le but, c'est de coller sur un
  // ennemi et de lui faire des dégâts sur la durée, avec la possibilité de critique ; affectée par la durée ; la zone ne
  // grandit pas sa taille, c'est un genre de point dans l'espace » : un critique du trait — pas du Rayon orbital ni d'une
  // autre étincelle — en fait jaillir une, 3 s, à 90, qui frappe tous les quarts de seconde à 0,15 des dégâts du rayon ce
  // qui est à 3 d'elle, et brûle ; sa `taille` n'est pas une clé de zone ; chiffres de moi — voir `menerLesEtincelles`)
  // (… PLUS LENTE — Keko, 07/12 : « un petit peu trop rapide » : 90 → 60)
  variation('rayon-etincelle', 'rayon', 'Étincelle', 'Un critique libère une étincelle qui se colle aux ennemis.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, etincelle: { duree: 3, taille: 3, vitesse: 60, part: 0.15, tic: 0.25 } } }))),
  // (« CRESCENDO » — Keko, 07/12 : « à chaque cible touchée par le rayon, il gagne en puissance : on le grossit un petit
  // peu et il gagne en dégâts ; à chaque cible touchée lors d'un même trait, calculé indépendamment pour les deux rayons si
  // on a la Croisée, jusqu'à doubler ou tripler, c'est toi qui gères » : +25 % par cible, jusqu'à ×2,5 — la septième ;
  // chiffres de moi — voir `Arme.balayage.crescendo`)
  variation('rayon-crescendo', 'rayon', 'Crescendo', 'Le rayon gagne en puissance à chaque ennemi touché.', changerA('rayon', (a) => (a.balayage === undefined ? a : { ...a, balayage: { ...a.balayage, crescendo: { pas: 0.25, max: 2.5 } } }))),
  // LE NAPALM (Keko, 07/12 : « on passe à la dernière arme ») — ses cartes :
  // (« GALET » — Keko : « le napalm rebondit 2 fois en ligne droite » : à terre, la boule repart droit devant, 30 plus
  // loin en 0,45 s, deux fois, et laisse une flaque à chaque contact, comme la première ; chiffres de moi — voir
  // `Arme.napalm.rebonds`)
  variation('napalm-galet', 'napalm', 'Galet', 'La boule rebondit deux fois tout droit et laisse trois flaques.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, rebonds: { nombre: 2, distance: 30, duree: 0.45 } } }))),
  // (« ÉCLABOUSSURES » — Keko : « chaque flaque lance 3 gouttes autour, qui bondissent vers les ennemis, dégâts et
  // brûlure ; elles partent de 3 points différents de la flaque et peuvent cibler un même ennemi » : à 70, en 0,5 s, la
  // moitié d'une seconde de flaque chacune ; chiffres de moi — voir `Arme.napalm.gouttes`)
  variation('napalm-eclaboussures', 'napalm', 'Éclaboussures', 'Chaque flaque projette trois gouttes de feu sur les ennemis.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, gouttes: { nombre: 3, part: 0.5, portee: 70, duree: 0.5 } } }))),
  // (« ÉRUPTION » — Keko, 07/12 : « à la fin de la durée de la flaque, une colonne de flamme jaillit » : elle frappe une
  // fois ce qui est sur la flaque, deux secondes de flaque d'un coup (120), et brûle ; chiffres de moi — voir
  // `Arme.napalm.eruption`)
  // (… À L'IMPACT, PLUS À LA FIN — Keko, 07/12 : « à la fin, ça ne touche quasiment jamais ; lance-la pile au moment de
  // l'atterrissage : ça donnera un bonus de dégâts aux ennemis sur lesquels on la fait atterrir »)
  variation('napalm-eruption', 'napalm', 'Éruption', 'À l’impact, une colonne de flammes jaillit de la flaque.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, eruption: { part: 2 } } }))),
  // (« VOLCAN » — Keko, 07/12 : « à la fin de la flaque, un genre de petite éruption volcanique qui fait une onde de choc
  // qui se déploie plus loin que la flaque ; et ça enflamme » : l'onde de choc de l'obusier, jusqu'à deux fois et demie le
  // rayon de la flaque en 0,5 s, une seconde et demie de flaque (90) à chaque ennemi qu'elle atteint, la brûlure ; chiffres
  // de moi — voir `Arme.napalm.volcan`)
  variation('napalm-volcan', 'napalm', 'Volcan', 'Une flaque qui s’éteint lâche une onde de choc enflammée.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, volcan: { portee: 2.5, duree: 0.5, part: 1.5 } } }))),
  // (« TORCHE », SA VARIATION SUR COUP CRITIQUE — Keko, 07/12 : « ok pour Torche » : l'ennemi frappé d'un critique du napalm
  // s'embrase 2 s et sème, tous les 8 de son chemin, une flaque de la moitié du rayon, 2 s ; les ennemis propagent le feu
  // en courant ; ces flaques ne rallument pas de torche ; chiffres de moi — voir `Arme.napalm.torche`)
  variation('napalm-torche', 'napalm', 'Torche', 'Un ennemi frappé d’un critique sème du napalm en courant.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, torche: { duree: 2, pas: 8, part: 0.5, vie: 2 } } }))),
  // (« BRASIER », LA SIXIÈME — Keko, 07/12 : « sur les flaques, les ennemis subissent des dégâts de brûlure fortement
  // augmentés » : sur une flaque de napalm, la brûlure fait le triple ; chiffre de moi — voir `Arme.napalm.fournaise`)
  // (… « BRASIER » : « Fournaise » est celle du lance-flammes ; l'identifiant reste `napalm-fournaise`)
  variation('napalm-fournaise', 'napalm', 'Brasier', 'Sur les flaques, la brûlure des ennemis fait le triple de dégâts.', changerA('napalm', (a) => (a.napalm === undefined ? a : { ...a, napalm: { ...a.napalm, fournaise: { facteur: 3 } } }))),
  // (« COURONNE » — un second rayon qui faisait le tour du vaisseau toutes les 3 s — essayée puis SUPPRIMÉE, code compris
  // — Keko, 06/12 : « pas terrible, on supprime »)
  // LES CARTES D'ÉLÉMENT (Keko, 24/11 : « des cartes spéciales de chaque élément » ; « des cartes multicolores spéciales qu'on
  // proposera dans le pool des cartes spéciales, si le joueur a au moins une attaque avec l'élément en question » — voir
  // `ELEMENTAIRES` pour leurs chiffres ; leurs noms et leurs textes sont de moi)
  // (« AURA GLACIALE », la seconde du givre — Keko, 24/11)
  element('element-aura', 'givre', 'Aura glaciale', 'Givre tous les ennemis proches.', 'auraGlaciale'),
  element('element-givre', 'givre', 'Gel profond', 'Le givre peut congeler les ennemis déjà givrés.', 'gelure'),
  // (« COMBUSTION » et « RAMIFICATION » — d'abord « Surtension », un doublon de racine avec la « Haute tension » de la
  // bobine, renommée le 01/12 —, les secondes de la brûlure et de l'électrocution — Keko, 24/11)
  element('element-combustion', 'feu', 'Combustion', 'Les ennemis qui meurent en brûlant explosent.', 'combustion'),
  element('element-surtension', 'electrocution', 'Ramification', 'L’arc électrique frappe tous les ennemis à portée.', 'surtension'),
  element('element-feu', 'feu', 'Propagation', 'La brûlure se propage aux ennemis tout proches.', 'incendie'),
  // (« DISSOLUTION », la seconde de la corrosion — Keko, 24/11 : « une carte de plus spéciale pour chaque état, à commencer par
  // la corrosion : un ennemi qui meurt sous l'effet de la corrosion laisse une flaque d'acide »)
  element('element-dissolution', 'corrosion', 'Dissolution', 'Les ennemis qui meurent sous corrosion laissent une flaque d’acide.', 'dissolution'),
  // (« AFFAIBLISSEMENT », À LA PLACE DE « POINT FAIBLE » — Keko, 24/11 : « réduire les dégâts infligés par les ennemis atteints
  // de corrosion » — voir `ELEMENTAIRES`)
  element('element-affaiblissement', 'corrosion', 'Affaiblissement', 'Les ennemis sous corrosion infligent moins de dégâts.', 'affaiblissement'),
  // (« FOUDRE », à la place de « Paralysie » — Keko, 24/11 : « ça fait doublon avec le gel »)
  element('element-electrocution', 'electrocution', 'Foudre', 'Tout coup sur un ennemi électrocuté peut appeler la foudre.', 'foudre'),
]
/**
 * LES ARMES MISES DE CÔTÉ — LES ROQUETTES (Keko, 23/11 : « on va enlever les mini-roquettes, car ça, on va plutôt le mettre comme
 * amélioration des missiles, qui pourront éventuellement lancer des petites roquettes supplémentaires ; on va le virer,
 * le garder sous le coude ») : l'arme et ses six variations, hors des cartes — rien ne les propose. Leur règle (`essaim`),
 * leur dessin et leur son restent.
 */
export const ARMES_EN_RESERVE: ArmeDeFaction[] = [
  // (LE HARPON, MIS DE CÔTÉ POUR LES XÉNOÏDES — Keko, 23/11 : « l'idée est intéressante, mais je pense qu'elle collerait
  // mieux aux Xénoïdes, en mode tentacule harpon ; on va garder ça de côté quand on aura besoin de faire les armes de
  // faction des Xénoïdes » ; sa règle, `Arme.harpon`, son dessin, son icône et ses sons restent)
  // (LE HARPON, LA SIXIÈME — Keko, 23/11 : « on fait un test avec le harpon » ; l'arme anti-boss de l'Empire : il harponne
  // l'insecte le plus résistant à portée, et le câble le ronge de plus en plus fort — voir `Arme.harpon` ; `degats` est
  // ce qu'il ronge par seconde au départ)
  { id: 'harpon', nom: 'Harpon', dit: 'Harponne l’ennemi le plus résistant ; le câble le ronge de plus en plus fort.', race: 'humains', icone: 'imp-harpon', armes: () => [nouvelle({ id: 'harpon', cadence: 0.6, degats: 20, portee: 130, harpon: { vitesse: 320, max: 4, montee: 3, rupture: 1.5, impact: 4 } })] },
  { id: 'roquettes', nom: 'Roquettes', dit: 'Six petites roquettes à la fois, qui explosent chacune sur une petite zone.', race: 'humains', icone: 'imp-roquettes', armes: () => [nouvelle({ id: 'roquettes', cadence: 3, degats: 21, portee: 130, vitesse: 60, vie: 2, zone: { rayon: 11 }, essaim: { nombre: 6, eventail: 2.4, acces: 60, pointe: 90, braquage: 5, chaos: 1.6, pas: 0.32, calme: 1.4, reprise: 45 } })] },
  // (LES ROQUETTES, PLUS LENTES QUE LES MISSILES DU CHASSEUR — Keko, 22/11 : « une version plus lente que les missiles,
  // pour la distinguer » : elles partent à 60, plafonnent à 90 — les missiles volent à 110, guidés —, zigzaguent moins)
  // (… ET PLUS PETITES — Keko, 23/11 : « les multi-roquettes doivent être plus petites que les missiles, et l'obus plus
  // gros que le missile ; une cohérence et un équilibre entre les trois » : six à la fois, chacune explose sur 11 — les
  // missiles sur 18, l'obus sur 40 —, dessinées plus petites que le missile)
]
export const VARIATIONS_EN_RESERVE: Mutation[] = [
  // LA MITRAILLEUSE (Keko, 26/11 : mises de côté ; elles ajoutaient une attaque à côté, ou recoupaient les Perforantes)
  // (… et les Canons jumelés, le 30/11 : « ça apporte pas grand-chose » — remplacés par la Gatling ; ils reviennent au pool
  // le temps de remplacer les Perforantes ; remplacés pour de bon par le Bout portant, le 30/11)
  variation('mitraille-jumelee', 'mitraille', 'Canons jumelés', 'Chaque tir part en double : deux balles côte à côte.', changerA('mitraille', V.gerbe(2, 0.12, 0.7))),
  // (… les Perforantes et l'Acharnement, le 30/11 — voir plus haut)
  variation('mitraille-perforante', 'mitraille', 'Perforantes', 'Les balles traversent jusqu’à trois ennemis.', changerA('mitraille', (a) => ({ ...V.perforant(a), traverse: 3 }))),
  variation('mitraille-riposte', 'mitraille', 'Acharnement', 'Un coup critique lance trois balles très rapides sur l’ennemi touché.', changerA('mitraille', (a) => ({ ...a, riposte: { nombre: 3, part: 0.5, vitesse: 750 } }))),
  // (L'INTERCEPTION, À LA PLACE DES CANONS JUMELÉS — Keko, 30/11 : « les canons jumelés ne sont pas très intéressants » ; de
  // quatre pistes, « j'aime beaucoup Interception » ; « on ne permet pas de verrouiller les projectiles ; si un projectile
  // approche à une certaine distance, la mitraillette le prend automatiquement pour cible — ceux qui représentent un
  // danger » ; « ça risque pas de rendre le vaisseau immunisé ? » : d'abord une par seconde au plus ; puis « on ne peut
  // tirer sur les projectiles que quand ils font face au vaisseau, dans un angle de vue en face ; et on vire le cooldown » :
  // DANS UN CÔNE DE ±40° DEVANT LE NEZ, sans recharge, une seule aile — voir `Arme.interception`)
  variation('mitraille-interception', 'mitraille', 'Interception', 'Abat les projectiles ennemis menaçants qui arrivent de face.', changerA('mitraille', (a) => ({ ...a, interception: { rayon: 60, cone: (40 * Math.PI) / 180 } }))),
  // (… MISE DE CÔTÉ LE JOUR MÊME — Keko, 30/11 : « c'est pas terrible ; soit elle casse le jeu, soit elle est beaucoup trop
  // anecdotique ; en face du vaisseau, ça ne marche pas, car le vaisseau tourne sans arrêt ; et la lisibilité n'est pas claire
  // pour le joueur. Dommage » — sa règle reste dans `jeu.ts`, `Arme.interception`)
  variation('mitraille-tourelle', 'mitraille', 'Tourelle', 'Une mitrailleuse arrose tout autour du vaisseau.', ajouterA('mitraille', (a) => [ajoutee(a, 9, { cadence: a.cadence * 0.9, degats: fois(a, 0.6), portee: a.portee * 0.9 })])),
  variation('mitraille-drones', 'mitraille', 'Drones', 'Deux drones en orbite mitraillent les ennemis proches.', ajouterA('mitraille', (a) => drones(a, { cadence: 0.3, degats: fois(a, 0.6), portee: 70 }))),
  variation('mitraille-explosive', 'mitraille', 'Percussion', 'Chaque balle explose à l’impact.', changerA('mitraille', V.explosif)),
  // LE HARPON
  variation('harpon-barbele', 'harpon', 'Barbelé', 'Les dégâts du câble montent bien plus haut.', changerA('harpon', (a) => ({ ...a, harpon: a.harpon === undefined ? undefined : { ...a.harpon, max: a.harpon.max * 1.5 } }))),
  variation('harpon-treuil', 'harpon', 'Treuil', 'Les dégâts du câble montent deux fois plus vite.', changerA('harpon', (a) => ({ ...a, harpon: a.harpon === undefined ? undefined : { ...a.harpon, montee: a.harpon.montee / 2 } }))),
  variation('harpon-double', 'harpon', 'Double harpon', 'Un second harpon, sur un autre ennemi.', ajouterA('harpon', (a) => [ajoutee(a, (a.place ?? 20) + 1, { degats: fois(a, 0.7) })])),
  variation('harpon-cryo', 'harpon', 'Câble glacé', 'Le câble gèle et ralentit l’ennemi harponné.', changerA('harpon', V.cryo)),
  variation('harpon-incendiaire', 'harpon', 'Câble brûlant', 'Le câble enflamme l’ennemi harponné.', changerA('harpon', V.incendiaire)),
  variation('harpon-fragmentation', 'harpon', 'Échardes', 'L’ennemi harponné qui meurt projette six éclats.', changerA('harpon', V.fragments)),
  // L'ESSAIM DE ROQUETTES
  variation('roquettes-nuee', 'roquettes', 'Nuée', 'Deux fois plus de roquettes, un peu moins fortes.', changerA('roquettes', (a) => ({ ...a, essaim: a.essaim === undefined ? undefined : { ...a.essaim, nombre: a.essaim.nombre * 2 }, degats: fois(a, 0.6) }))),
  // (elles explosent déjà toutes — Keko, 22/11 : « une version plus lente et plus grosse zone que les missiles » —, la
  // carte « Explosives » est devenue « Gros calibre », et « Perforantes », qui perdait l'explosion, « Fragmentation »)
  variation('roquettes-lourdes', 'roquettes', 'Ogives lourdes', 'Des roquettes plus lentes à venir, plus fortes, qui explosent plus large.', changerA('roquettes', V.lourd)),
  variation('roquettes-incendiaires', 'roquettes', 'Roquettes ardentes', 'Les roquettes enflamment ce qu’elles touchent.', changerA('roquettes', V.incendiaire)),
  variation('roquettes-cryo', 'roquettes', 'Roquettes givrantes', 'Les roquettes gèlent ce qu’elles touchent.', changerA('roquettes', V.cryo)),
  variation('roquettes-fragmentation', 'roquettes', 'Pluie de débris', 'Chaque explosion projette six éclats brûlants tout autour.', changerA('roquettes', V.fragments)),
  variation('roquettes-ricochet', 'roquettes', 'Rebonds', 'Chaque roquette rebondit sur deux autres ennemis.', changerA('roquettes', V.ricochet)),
]
/** La carte d'une spéciale. */
// (une carte d'élément vaut pour toutes les armes)
export const carteSpeciale = (mu: Mutation): Talent => ({ id: `mutation:${mu.id}`, cible: mu.sorte === 'relique' && mu.race !== undefined ? { sorte: 'faction', race: mu.race } : mu.sorte === 'relique' || mu.sorte === 'element' ? { sorte: 'armes' } : { sorte: 'arme', arme: mu.arme }, stat: 'mutation', rarete: 'speciale', bonus: 0, mutation: mu.id })
/** Les spéciales déjà prises, d'après les bonus du vol. */
// (… SANS LES RELIQUES : elles ne comptent pas parmi les spéciales des niveaux — voir `RELIQUES`)
export const mutationsPrises = (b: Bonus): string[] => b.filter((x) => x.stat === 'mutation' && !x.id.startsWith('mutation:relique-')).map((x) => x.id.slice('mutation:'.length))
/**
 * LE BILAN D'UNE ARME PORTÉE (Keko, 03/12 : « pendant les 30 secondes de sélection de la carte, consulter les armes que
 * j'ai ») : combien de CARTES PROPRES elle a prises — ses cartes de stat et ses variations, jamais celles de toutes les
 * armes ni la carte qui l'a donnée —, le CUMUL de ses bonus par stat — les siens et ceux de toutes les armes qui la
 * touchent —, et le nom de ses variations.
 */
export type BilanDArme = { arme: string; cartes: number; stats: { stat: StatDArme; somme: number }[]; speciales: string[] }
export function bilanDesArmes(armes: Arme[], b: Bonus): BilanDArme[] {
  return armesPortees(armes).map((a) => {
    const siennes = b.filter((x) => x.cible.sorte === 'arme' && x.cible.arme === a.id)
    const variations = siennes.flatMap((x) => (x.stat !== 'mutation' ? [] : MUTATIONS.filter((mu) => `mutation:${mu.id}` === x.id && mu.sorte === 'variation')))
    const aLui = new Set(statsDeLArme(a))
    const stats = STATS_GLOBALES.map((stat) => ({
      stat,
      somme: siennes.filter((x) => x.stat === stat).reduce((s, x) => s + x.somme, 0) + (aLui.has(stat) ? b.filter((x) => x.cible.sorte === 'armes' && x.stat === stat).reduce((s, x) => s + x.somme, 0) : 0),
    })).filter((x) => x.somme > 0)
    return { arme: a.id, cartes: siennes.filter((x) => x.stat !== 'mutation').reduce((s, x) => s + (x.n ?? 1), 0) + variations.length, stats, speciales: variations.map((mu) => mu.nom) }
  })
}
/**
 * LE BILAN DU VAISSEAU (Keko, 04/12 : « quand aucune arme n'est sélectionnée, on affiche les statistiques qui ne
 * concernent pas les armes — les points de vie, la récupération pour l'Empire, l'expérience, la technologie ») : chaque
 * stat de la faction, dans l'ordre de son pool, le cumul de ses cartes (0 sans carte).
 */
export function bilanDeLaFaction(race: Race, b: Bonus): { stat: StatDeFaction; somme: number }[] {
  return STATS_DE_FACTION[race].map((stat) => ({ stat, somme: b.filter((x) => x.cible.sorte === 'faction' && x.stat === stat).reduce((s, x) => s + x.somme, 0) }))
}
/** Les noms des armes portées, une fois chacun, l'arme principale d'abord. */
export const armesPortees = (armes: Arme[]): Arme[] => armes.filter((a, i) => armes.findIndex((b) => b.id === a.id) === i)

/** LES TROIS SPÉCIALES d'un choix (voir `MUTATIONS`), ou rien : `k`, la combientième spéciale (1 au niveau 10). */
function proposerLesSpeciales(graine: number, niveau: number, k: number, principaleId: string, armes: Arme[], race: Race, prises: string[], nombre = 3): Talent[] {
  const portees = armes.map((a) => a.id)
  // (LES CARTES D'ÉLÉMENT vont avec les variations : chacune si une arme portée applique son état — voir `ELEMENTAIRES`)
  const elements = MUTATIONS.filter((mu) => mu.sorte === 'element' && !prises.includes(mu.id) && armes.some((a) => statsDeLArme(a).includes(mu.etat!)))
  const variationsDe = (ids: string[]): Mutation[] => [...MUTATIONS.filter((mu) => mu.sorte === 'variation' && ids.includes(mu.arme) && !prises.includes(mu.id)), ...elements]
  const nouvelles = portees.length < ARMES_MAX ? MUTATIONS.filter((mu) => mu.sorte === 'arme' && mu.race === race && !portees.includes(mu.arme) && !prises.includes(mu.id)) : []
  let cle = 0
  const tirer = (liste: Mutation[]): Mutation | undefined => (liste.length === 0 ? undefined : liste.splice(hache(hache(graine, niveau, 41), cle++) % liste.length, 1)[0])
  const choisies: Mutation[] = []
  if (k <= NIVEAUX_MIXTES) {
    // (DEUX ARMEMENTS ET UNE VARIATION de l'arme principale — Keko, 22/11 : « plutôt qu'un armement, une variation et
    // l'autre au hasard » ; ce qui manque, le reste le complète)
    const v = variationsDe([principaleId])
    const a = [...nouvelles]
    for (const t of [tirer(a), tirer(a), tirer(v)]) if (t !== undefined) choisies.push(t)
    const reste = [...a, ...v]
    while (choisies.length < nombre) {
      const t = tirer(reste)
      if (t === undefined) break
      choisies.push(t)
    }
  } else {
    const v = variationsDe(portees)
    for (let j = 0; j < nombre; j++) {
      const t = tirer(v)
      if (t !== undefined) choisies.push(t)
    }
  }
  return choisies.map(carteSpeciale)
}

/**
 * LES TROIS CARTES proposées : le pool de l'arme montée et celui de la faction, réunis, trois stats différentes tirées de
 * la graine de la partie, du niveau et du rang du choix (un joueur qui en a deux à faire voit deux tirages) ; chacune sa
 * rareté. LES SPÉCIALES D'ABORD (voir `MUTATIONS`) : au premier choix, s'il en est dû une — une par `NIVEAU_SPECIAL`
 * niveaux — et qu'il en reste, trois spéciales.
 */
// (`armes` : toutes celles que porte le vaisseau — CHAQUE NOUVELLE ARME A SON POOL, réuni à celui de l'arme principale)
// (`enPlus` : des spéciales dues en plus de celles des niveaux — les événements réussis de la partie, voir
// `invasion.progression` dans `jeu.ts`)
// (`technologie` : en points, elle DÉPLACE LES CHANCES DES RARETÉS des cartes ordinaires proposées — voir `rareteTiree`,
// `ConfigVaisseau.technologie`)
// (`exclus` : les identifiants de cartes à ne pas tirer — les bannies et celles déjà posées, voir `Tri`)
// (`nombre` : combien de cartes — quatre avec Polyvalence, voir `ConfigVaisseau.cartesAuChoix`)
export function proposer(graine: number, niveau: number, rang: number, arme: Arme | undefined, race: Race, prises: string[] = [], armes: Arme[] = arme === undefined ? [] : [arme], enPlus = 0, technologie = 0, exclus: ReadonlySet<string> = new Set(), nombre = 3): Talent[] {
  const portees = armesPortees(armes.length > 0 ? armes : arme === undefined ? [] : [arme])
  const libre = (cible: Cible, stat: StatDArme | StatDeFaction): boolean => !exclus.has(carte(cible, stat, 'commune').id)
  const mutationsExclues = [...exclus].filter((id) => id.startsWith('mutation:')).map((id) => id.slice('mutation:'.length))
  // (AU CHOIX OÙ ELLE EST DUE, quel que soit son rang : plusieurs dues à la fois — un banc au niveau 60 —, elles se suivent ;
  // prise, la suivante n'est plus due et le choix d'après est ordinaire)
  let speciales: Talent[] = []
  if (arme !== undefined && Math.floor(niveau / NIVEAU_SPECIAL) + enPlus > prises.length) {
    speciales = proposerLesSpeciales(graine, niveau, prises.length + 1, arme.id, portees, race, [...prises, ...mutationsExclues], nombre)
    if (speciales.length >= nombre) return speciales
    // (PLUS ASSEZ DE SPÉCIALES — Keko, 02/12 : « si je ne prends que les cartes spéciales de mon arme de base, sans nouvelle
    // arme, je n'ai vite plus de cartes spéciales ; dans ce cas, on lui propose uniquement des cartes légendaires des armes
    // qu'il a — pas des légendaires hors armement » : des légendaires des armes portées complètent, chacune tient lieu de
    // la spéciale due, `tientLieu`)
    const legendaires = portees.flatMap((a) => statsDeLArme(a).filter((stat) => !ETATS.has(stat) && (SEULEMENT_EN[stat] === undefined || SEULEMENT_EN[stat] === 'legendaire')).map((stat) => ({ cible: { sorte: 'arme', arme: a.id } as Cible, stat }))).filter((x) => libre(x.cible, x.stat))
    const completees = [...speciales]
    for (let k = 0; completees.length < nombre && legendaires.length > 0; k++) {
      const x = legendaires.splice(hache(hache(graine, niveau, 53), hache(rang, k)) % legendaires.length, 1)[0]
      completees.push({ ...carte(x.cible, x.stat, 'legendaire'), tientLieu: true })
    }
    if (completees.length > 0) return completees
  }
  // (MOINS DE TROIS SPÉCIALES QUI RESTENT — toutes les variations d'une arme seule prises — : des cartes ordinaires complètent)
  const pool: { cible: Cible; stat: StatDArme | StatDeFaction }[] = [
    // (pas d'état à une arme : il est à toutes — voir `ETATS`)
    ...portees.flatMap((a) => statsDeLArme(a).filter((stat) => !ETATS.has(stat)).map((stat) => ({ cible: { sorte: 'arme', arme: a.id } as Cible, stat }))),
    ...STATS_DE_FACTION[race].map((stat) => ({ cible: { sorte: 'faction', race } as Cible, stat })),
    // (toutes les armes : une stat qu'une arme portée au moins a)
    ...STATS_GLOBALES.filter((stat) => portees.some((a) => statsDeLArme(a).includes(stat))).map((stat) => ({ cible: { sorte: 'armes' } as Cible, stat })),
  ].filter((x) => libre(x.cible, x.stat))
  const choisies: Talent[] = []
  for (let k = 0; k < nombre && pool.length > 0; k++) {
    // (la rareté d'abord : une carte qui n'est que d'une rareté n'est tirée qu'à elle — voir `SEULEMENT_EN`)
    const u = (hache(hache(graine, niveau, 17), hache(rang, k, 29)) % 1000000) / 1000000
    const rarete = rareteTiree(u, technologie)
    let permis = pool.filter((x) => SEULEMENT_EN[x.stat as StatDArme | StatDeFaction] === undefined || SEULEMENT_EN[x.stat as StatDArme | StatDeFaction] === rarete)
    // (JAMAIS TROIS CARTES DU MÊME POOL — Keko, 30/11 : « deux catégories : les cartes d'armes — les états compris — et les
    // cartes de faction ; un pool offensif et un pool défensif utilitaire ; s'assurer qu'on n'a jamais les trois cartes dans
    // le même pool » : les deux premières tirées librement ; si elles sont du même pool, la troisième vient de l'autre)
    const defensive = (x: { cible: Cible }): boolean => x.cible.sorte === 'faction'
    if (k === 2 && choisies.length === 2 && defensive(choisies[0]) === defensive(choisies[1])) {
      const autre = permis.filter((x) => defensive(x) !== defensive(choisies[0]))
      if (autre.length > 0) permis = autre
    }
    if (permis.length === 0) break
    const choisie = permis[hache(hache(graine, niveau), hache(rang, k)) % permis.length]
    pool.splice(pool.indexOf(choisie), 1)
    choisies.push(carte(choisie.cible, choisie.stat, rarete))
  }
  return speciales.length > 0 ? [...speciales, ...choisies].slice(0, nombre) : choisies
}

/**
 * LE CHOIX D'UN JOUEUR, quand un niveau est gagné : il en a un à faire, plus ceux qu'il avait EN RÉSERVE (« si personne
 * n'a choisi au bout de 30 secondes, le choix est mis en réserve pour le joueur qui n'a pas choisi, et il aura 2 choix
 * la prochaine fois »). `DUREE_DU_CHOIX` : le temps laissé, pour tout le monde.
 */
export const DUREE_DU_CHOIX = 30
export type Choix = { aFaire: number; rang: number }
export const ouvrirLeChoix = (reserve: number): Choix => ({ aFaire: 1 + Math.max(0, reserve), rang: 0 })
/** Un talent choisi : il en reste un de moins à faire (rend null quand tout est choisi). */
export const apresUnChoix = (ch: Choix): Choix | null => (ch.aFaire <= 1 ? null : { aFaire: ch.aFaire - 1, rang: ch.rang + 1 })
/** Le temps écoulé : ce qui reste à choisir part en réserve. */
export const reserveApresLeDelai = (ch: Choix): number => ch.aFaire

/**
 * LE TRI DES CARTES D'UN PILOTE, POUR LA PARTIE (voir `ConfigVaisseau.tri` — la Relance, le Bannissement et le Verrou de
 * The Spell Brigade) : ce qui lui reste de chacun, les cartes bannies (leurs identifiants, sans la rareté : une stat
 * bannie l'est à toutes les raretés), le TIRAGE (un sel de la graine : chaque relance en tire d'autres) et LES CARTES
 * POSÉES du choix en cours, place par place — une verrouillée, ou une gardée telle quelle pendant qu'on touche aux autres
 * (sans elles, bannir une carte changeait le tirage des deux autres). Les places vides se remplissent du tirage
 * (`cartesDuTri`).
 */
export type PoseeDuTri = { ta: Talent; verrou: boolean } | null
// (`plusRares` : les places où la carte tirée monte d'un cran — la maîtrise « Bannissement » ; `choixFaits` : les choix déjà faits de la partie — la maîtrise « Technologie »)
export type Tri = { relances: number; bannissements: number; verrous: number; bannies: string[]; tirage: number; posees: PoseeDuTri[]; plusRares: number[]; choixFaits: number }
export const triNeuf = (c: { relances: number; bannissements: number; verrous: number }): Tri => ({ relances: c.relances, bannissements: c.bannissements, verrous: c.verrous, bannies: [], tirage: 0, posees: [], plusRares: [], choixFaits: 0 })
/** UNE CARTE UN CRAN PLUS RARE (les maîtrises du Bannissement et du Verrou) : la spéciale, la légendaire et celle qui tient lieu de spéciale restent. */
export function unCranPlusRare(ta: Talent): Talent {
  if (ta.stat === 'mutation' || ta.tientLieu === true || ta.rarete === 'speciale' || ta.rarete === 'legendaire') return ta
  const ordre: Rarete[] = ['commune', 'peuCommune', 'rare', 'epique', 'legendaire']
  return carte(ta.cible, ta.stat, ordre[ordre.indexOf(ta.rarete) + 1] ?? ta.rarete)
}
/** UNE CARTE AU MOINS ÉPIQUE (la maîtrise « Ingénierie » — Keko, 12/12) : en dessous, elle passe épique ; les spéciales restent. */
export function auMoinsEpique(ta: Talent): Talent {
  if (ta.stat === 'mutation' || ta.tientLieu === true || ta.rarete === 'speciale' || ta.rarete === 'epique' || ta.rarete === 'legendaire') return ta
  return carte(ta.cible, ta.stat, 'epique')
}
/** Ce que le tirage ne doit pas donner : les bannies, et les cartes déjà posées. */
export const exclusDuTri = (tri: Tri): Set<string> => new Set([...tri.bannies, ...tri.posees.flatMap((x) => (x === null ? [] : [x.ta.id]))])
/** LES CARTES AFFICHÉES : les posées à leur place, les autres places prises dans l'ordre du tirage (`tirees`, fait sans `exclusDuTri`). */
export function cartesDuTri(tri: Tri, tirees: Talent[], nombre = 3): Talent[] {
  const n = Math.max(nombre, tri.posees.length)
  const reste = [...tirees]
  const out: Talent[] = []
  for (let i = 0; i < n; i++) {
    const x = tri.posees[i] ?? null
    const tiree = x !== null ? undefined : reste.shift()
    const ta = x !== null ? x.ta : tiree !== undefined && tri.plusRares.includes(i) ? unCranPlusRare(tiree) : tiree
    if (ta !== undefined) out.push(ta)
  }
  return out
}
/** Toutes les cartes affichées deviennent posées (celles qui ne l'étaient pas, sans verrou). */
const figer = (tri: Tri, affichees: Talent[]): PoseeDuTri[] => affichees.map((ta, j) => tri.posees[j] ?? { ta, verrou: false })
/** LA RELANCE : un autre tirage ; les cartes verrouillées restent à leur place. */
export function relancer(tri: Tri): Tri {
  if (tri.relances <= 0) return tri
  return { ...tri, relances: tri.relances - 1, tirage: tri.tirage + 1, posees: tri.posees.map((x) => (x?.verrou === true ? x : null)), plusRares: [] }
}
/** LE BANNISSEMENT de la carte `i` : elle ne paraîtra plus de la partie ; une autre prend sa place, les autres restent. Une verrouillée ne se bannit pas. */
// (`plusRare` : la maîtrise « Bannissement » — la carte qui la remplace monte d'un cran)
export function bannir(tri: Tri, affichees: Talent[], i: number, plusRare = false): Tri {
  const ta = affichees[i]
  if (tri.bannissements <= 0 || ta === undefined || tri.posees[i]?.verrou === true) return tri
  const posees = figer(tri, affichees)
  posees[i] = null
  return { ...tri, bannissements: tri.bannissements - 1, bannies: [...tri.bannies, ta.id], tirage: tri.tirage + 1, posees, plusRares: plusRare ? [...tri.plusRares.filter((j) => j !== i), i] : tri.plusRares.filter((j) => j !== i) }
}
/** LE VERROU de la carte `i` : elle reste à sa place, relances comprises, jusqu'au choix suivant ; verrouillée, une tape la libère (et rend le verrou). */
export function verrouiller(tri: Tri, affichees: Talent[], i: number): Tri {
  const ta = affichees[i]
  if (ta === undefined) return tri
  const posees = figer(tri, affichees)
  if (posees[i]?.verrou === true) {
    posees[i] = { ta, verrou: false }
    return { ...tri, verrous: tri.verrous + 1, posees }
  }
  if (tri.verrous <= 0) return tri
  posees[i] = { ta, verrou: true }
  return { ...tri, verrous: tri.verrous - 1, posees }
}
/** UNE CARTE PRISE (la place `i`) : au choix suivant, seules les verrouillées restent à leur place — une dernière fois, sans verrou (« jusqu'au prochain niveau »). */
// (`plusRare` : la maîtrise « Verrou » — la verrouillée revient un cran plus rare)
export function apresLaPrise(tri: Tri, i: number, plusRare = false): Tri {
  return { ...tri, tirage: tri.tirage + 1, posees: tri.posees.map((x, j) => (x?.verrou === true && j !== i ? { ta: plusRare ? unCranPlusRare(x.ta) : x.ta, verrou: false } : null)), plusRares: [], choixFaits: tri.choixFaits + 1 }
}
