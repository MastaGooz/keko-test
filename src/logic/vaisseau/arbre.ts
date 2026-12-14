/**
 * L'ARBRE DU HANGAR (Keko, 11/12 : « on va réafficher l'onglet recherche du hangar et on va s'en servir pour faire notre
 * panneau de talents comme dans Spell Brigade ») : les « Enchantments » de The Spell Brigade à notre sauce — VINGT TALENTS
 * EN QUATRE LIGNES DE CINQ, chacun CINQ NIVEAUX et UNE MAÎTRISE, achetés en CRÉDITS, remboursables à tout moment.
 *
 * La grille, décidée avec Keko le 10/12 : la régénération et l'esquive de Spell Brigade restent aux races qui les ont (les
 * Xénoïdes, les Yhg'tharr) — à leur place, UNE CASE « DÉFENSE DE LA RACE », qui grandit le trait du vaisseau piloté ; le
 * « Gain de mana » est l'expérience, la « Prime » les crédits, la « Chance » la technologie, la « Vie max » le blindage.
 * Les prix, les valeurs et les maîtrises sont de moi, validés par Keko le 11/12.
 *
 * LES TALENTS DES CARTES S'AJOUTENT À CEUX DES CARTES (`bonusDeLArbre`) : ils entrent dans les bonus du vol comme une carte
 * déjà prise, sous l'identifiant de la carte qui fait la même chose — une carte « Dégâts » prise en partie s'additionne
 * à eux, jamais ne se multiplie (Keko, 04/12). Les autres (le tri, la réanimation, l'armure, les crédits) changent la
 * configuration du décollage (`configAvecLArbre`).
 *
 * PUR : ni stockage ni dessin (`ui/vaisseau/hangar.ts` garde les niveaux, `page.ts` les dessine).
 */
import type { ConfigVaisseau } from './jeu.ts'
import type { Race } from './flotte.ts'
import { carte, STATS_DE_FACTION, type Bonus, type Cible, type Rarete, type StatDArme, type StatDeFaction } from './talents.ts'

export type LigneDeLArbre = 'attaque' | 'ressources' | 'tirage' | 'survie'
export const LIGNES: { id: LigneDeLArbre; nom: string }[] = [
  { id: 'attaque', nom: 'Attaque' },
  { id: 'ressources', nom: 'Ressources' },
  { id: 'tirage', nom: 'Équipe et tirage' },
  { id: 'survie', nom: 'Survie' },
]
/** Ce que vaut un niveau : un pourcentage (+12 %), des points (+4 points), un nombre (+2), une part de blindage rendue (60 %). */
export type Unite = 'pourcent' | 'points' | 'nombre' | 'rendu' | 'moins'
export type CaseDeLArbre = {
  id: string
  nom: string
  ligne: LigneDeLArbre
  /** Le prix du premier niveau, en crédits (voir `prixDuNiveau`). */
  base: number
  /** La valeur aux niveaux 1 à 5 (une part : 0,12 = 12 % ; des points : 0,04 = 4 points ; un nombre : 2). */
  valeurs: [number, number, number, number, number]
  unite: Unite
  /** Ce que la valeur grandit, en bas de casse (« de dégâts de toutes les armes »). */
  dit: string
  /** LA MAÎTRISE : ce qu'elle fait, au-delà du niveau 5. */
  maitrise: string
}
const P5 = (a: number, b: number, c: number, d: number, e: number): [number, number, number, number, number] => [a, b, c, d, e]
/**
 * LES RANGS 1 À 5 VALENT DEUX FOIS LES CARTES COMMUNE, PEU COMMUNE, RARE, ÉPIQUE ET LÉGENDAIRE (Keko, 11/12 : « est-ce qu'on ne peut
 * pas faire tout simplement en sorte que les rangs correspondent aux cartes ? » — d'abord des valeurs de moi, aux rapports
 * de Spell Brigade, qui ne suivaient pas ceux des cartes) : la carte « toutes les armes » pour l'attaque, celle de la
 * faction pour le reste — lues dans `carte`, elles suivent tout réglage des cartes.
 */
const RANGS: Rarete[] = ['commune', 'peuCommune', 'rare', 'epique', 'legendaire']
// (DEUX FOIS LA CARTE — Keko, 11/12 : « je voulais dire 2 fois le montant des cartes de chaque rareté ; pour les dégâts, on commence à 5 % »)
export const FOIS_LA_CARTE = 2
const commeLaCarte = (cible: Cible, stat: StatDArme | StatDeFaction): [number, number, number, number, number] => RANGS.map((r) => FOIS_LA_CARTE * carte(cible, stat, r).bonus) as [number, number, number, number, number]
const ARMES: Cible = { sorte: 'armes' }
const FACTION: Cible = { sorte: 'faction', race: 'humains' }
/**
 * LE MÊME PRIX POUR TOUTES LES CASES (Keko, 12/12 : « pourquoi le coût augmente vers la droite de chaque ligne ? elles ne
 * sont pas plus fortes à droite qu'à gauche » — d'abord 50, 75, 100, 125, 150 de gauche à droite, repris de Spell Brigade
 * sans raison chez nous ; puis « c'est pas trop cher ? 700, ça fait beaucoup de parties » — MESURÉ, une partie rapporte de
 * ~50 crédits, morte à 5 min, à ~180, entière avec le boss : tout divisé par quatre). Une case : 25, 50, 100, 175, 275, la
 * maîtrise 400 — 1 025 en tout ; l'arbre, 20 500. (… DOUBLÉS — Keko, 14/12 : « je me fais 180 à 200 crédits au tout début, et
 * ça me permet d'acheter trois améliorations sur un même truc ; 25 en coût d'entrée, c'est beaucoup trop faible ; au minimum
 * doubler » — les grands paient plus depuis le même jour : 50, 100, 200, 350, 550, la maîtrise 800 — 2 050 ; l'arbre, 41 000.)
 */
export const PRIX_DE_BASE = 50
/**
 * LES VINGT CASES, ligne par ligne. DES NOMS THÉMATIQUES (Keko, 11/12 : « trop littéraux, c'est
 * pas très fun » ; d'abord Dégâts, Chance de critique…) : la description dit toujours ce que fait la case.
 */
export const CASES: CaseDeLArbre[] = [
  { id: 'degats', nom: 'Puissance de feu', ligne: 'attaque', base: PRIX_DE_BASE, valeurs: commeLaCarte(ARMES, 'degats'), unite: 'pourcent', dit: 'de dégâts', maitrise: '+10 % de dégâts sur les ennemis à plus de 70 % de blindage' },
  { id: 'critique', nom: 'Précision', ligne: 'attaque', base: PRIX_DE_BASE, valeurs: commeLaCarte(ARMES, 'critique'), unite: 'pourcent', dit: 'de chance de critique', maitrise: 'Les attaques tuent les ennemis sous 10 % de blindage (hors mini-boss et boss)' },
  { id: 'critiques', nom: 'Létalité', ligne: 'attaque', base: PRIX_DE_BASE, valeurs: commeLaCarte(ARMES, 'critiques'), unite: 'pourcent', dit: 'de dégâts critiques', maitrise: 'Chaque attaque non critique ajoute 1 % de dégâts au prochain critique (max 100 %)' },
  { id: 'cadence', nom: 'Surrégime', ligne: 'attaque', base: PRIX_DE_BASE, valeurs: commeLaCarte(ARMES, 'cadence'), unite: 'pourcent', dit: 'de cadence et de durée', maitrise: '+20 % de cadence et de durée des attaques quand vous avez moins de 20 % de blindage' },
  { id: 'portee', nom: 'Rayon d’action', ligne: 'attaque', base: PRIX_DE_BASE, valeurs: commeLaCarte(ARMES, 'portee'), unite: 'pourcent', dit: 'de zone et de portée', maitrise: 'En stationnaire, la zone et la portée montent en 2 s jusqu’à +30 %' },
  { id: 'aimant', nom: 'Attraction', ligne: 'ressources', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'aimant'), unite: 'pourcent', dit: 'de portée de l’aimant', maitrise: 'Les aimants apparaissent deux fois plus souvent' },
  { id: 'experience', nom: 'Analyse', ligne: 'ressources', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'experience'), unite: 'pourcent', dit: 'de cristaux récoltés', maitrise: 'Les cristaux violets valent 100 % de plus' },
  { id: 'credits', nom: 'Butin', ligne: 'ressources', base: PRIX_DE_BASE, valeurs: P5(0.05, 0.1, 0.15, 0.2, 0.25), unite: 'pourcent', dit: 'de crédits en fin de partie', maitrise: 'Les crédits des mini-boss et des boss sont triplés' },
  { id: 'relance', nom: 'Nouvelle donne', ligne: 'ressources', base: PRIX_DE_BASE, valeurs: P5(1, 2, 3, 4, 5), unite: 'nombre', dit: 'relance par partie', maitrise: 'Sans relance restante, on peut en payer une avec 10 % du blindage' },
  { id: 'bannissement', nom: 'Purge', ligne: 'ressources', base: PRIX_DE_BASE, valeurs: P5(1, 2, 3, 4, 5), unite: 'nombre', dit: 'bannissement par partie', maitrise: 'La carte qui remplace la bannie est un cran plus rare' },
  { id: 'vitesseReanimation', nom: 'Ténacité', ligne: 'tirage', base: PRIX_DE_BASE, valeurs: P5(0.1, 0.16, 0.25, 0.35, 0.45), unite: 'pourcent', dit: 'de vitesse de réanimation', maitrise: 'Une fois par partie, au lieu d’être abattu, vous récupérez 50 % de blindage' },
  { id: 'cercle', nom: 'Sauvetage', ligne: 'tirage', base: PRIX_DE_BASE, valeurs: P5(0.1, 0.2, 0.3, 0.4, 0.5), unite: 'pourcent', dit: 'de taille du cercle de réanimation', maitrise: 'Après une réanimation, votre cercle reste un moment et répare le blindage' },
  { id: 'reanimation', nom: 'Renaissance', ligne: 'tirage', base: PRIX_DE_BASE, valeurs: P5(0.55, 0.6, 0.65, 0.7, 0.75), unite: 'rendu', dit: 'de blindage à la réanimation', maitrise: 'L’invincibilité après une réanimation dure deux fois plus longtemps' },
  { id: 'technologie', nom: 'Ingénierie', ligne: 'tirage', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'technologie'), unite: 'pourcent', dit: 'de chance d’avoir de meilleures améliorations', maitrise: 'La première amélioration de la partie est épique ou mieux' },
  { id: 'verrou', nom: 'Ancrage', ligne: 'tirage', base: PRIX_DE_BASE, valeurs: P5(1, 2, 3, 4, 5), unite: 'nombre', dit: 'verrou par partie', maitrise: 'La carte verrouillée revient un cran plus rare' },
  { id: 'blindage', nom: 'Coque renforcée', ligne: 'survie', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'blindage'), unite: 'pourcent', dit: 'de blindage', maitrise: 'Chaque réanimation ajoute +5 % de blindage max' },
  { id: 'armure', nom: 'Résilience', ligne: 'survie', base: PRIX_DE_BASE, valeurs: P5(0.05, 0.1, 0.15, 0.2, 0.25), unite: 'moins', dit: 'de dégâts subis', maitrise: 'L’invincibilité après avoir subi des dégâts dure deux fois plus longtemps' },
  { id: 'moteur', nom: 'Propulsion', ligne: 'survie', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'moteur'), unite: 'pourcent', dit: 'de vitesse', maitrise: 'Augmente brièvement la vitesse après avoir subi des dégâts' },
  { id: 'maniabilite', nom: 'Pilotage', ligne: 'survie', base: PRIX_DE_BASE, valeurs: commeLaCarte(FACTION, 'maniabilite'), unite: 'pourcent', dit: 'de maniabilité', maitrise: 'Les collisions avec les astéroïdes font 75 % de dégâts en moins' },
  // (RÉPARATION, À LA PLACE D'HÉRITAGE — Keko, 11/12 : « ça me plaît pas de dépendre du vaisseau sélectionné », « on doit garder
  // les passifs propres » ; les rangs grandissent les soins, la maîtrise répare à chaque niveau, « 20 % »)
  { id: 'reparation', nom: 'Réparation', ligne: 'survie', base: PRIX_DE_BASE, valeurs: P5(0.1, 0.2, 0.3, 0.4, 0.5), unite: 'pourcent', dit: 'de blindage rendu par les soins', maitrise: 'Chaque niveau gagné répare 10 % du blindage' },
]
export const caseDe = (id: string): CaseDeLArbre | undefined => CASES.find((c) => c.id === id)

/** Les niveaux pris : par case, 0 à 6 (6 : la maîtrise). */
export type Arbre = Record<string, number>
export const NIVEAUX = 5
export const MAITRISE = 6
/** CE QUE COÛTE LE NIVEAU `n` (1 à 5, 6 la maîtrise) : le prix de base × 1, 2, 4, 7, 11, puis × 16 pour la maîtrise. */
export const FACTEURS_DE_PRIX = [1, 2, 4, 7, 11, 16]
export const prixDuNiveau = (c: CaseDeLArbre, n: number): number => c.base * (FACTEURS_DE_PRIX[n - 1] ?? 0)
/** Ce qu'une case a coûté jusqu'à son niveau. */
export const depenseDeLaCase = (c: CaseDeLArbre, niveau: number): number => FACTEURS_DE_PRIX.slice(0, niveau).reduce((s, f) => s + c.base * f, 0)
/** Tout ce que l'arbre a coûté : ce que rend le remboursement. */
export const depenseDeLArbre = (a: Arbre): number => CASES.reduce((s, c) => s + depenseDeLaCase(c, niveauDe(a, c.id)), 0)
export const niveauDe = (a: Arbre, id: string): number => Math.max(0, Math.min(MAITRISE, Math.floor(a[id] ?? 0)))
/** LES MAÎTRISES QUI MARCHENT (Keko, 11/12 : « tu peux implanter les maîtrises ? ») : toutes, depuis que Réparation a pris la place d'Héritage. */
export const MAITRISES_PRETES: ReadonlySet<string> = new Set<string>(CASES.map((c) => c.id))
export const estMaitrisee = (a: Arbre, id: string): boolean => niveauDe(a, id) >= MAITRISE

/**
 * MONTER UNE CASE D'UN NIVEAU : refusé (null) si elle est au bout, si la maîtrise n'est pas encore prête, ou s'il manque
 * des crédits ; sinon l'arbre et ce qui reste de crédits.
 */
export function ameliorer(a: Arbre, credits: number, id: string): { arbre: Arbre; credits: number } | null {
  const c = caseDe(id)
  if (c === undefined) return null
  const n = niveauDe(a, id) + 1
  if (n > MAITRISE || (n === MAITRISE && !MAITRISES_PRETES.has(id))) return null
  const prix = prixDuNiveau(c, n)
  if (credits < prix) return null
  return { arbre: { ...a, [id]: n }, credits: credits - prix }
}
/** LE REMBOURSEMENT (comme Spell Brigade : à tout moment, sans perte) : l'arbre vide et ce qu'il avait coûté. */
export const rembourser = (a: Arbre): { arbre: Arbre; rendu: number } => ({ arbre: {}, rendu: depenseDeLArbre(a) })

/** Relire sans confiance les niveaux gardés. */
export function lireArbre(brut: unknown): Arbre {
  const a: Arbre = {}
  if (brut === null || typeof brut !== 'object') return a
  for (const c of CASES) {
    // (une sauvegarde d'avant Réparation : les niveaux d'Héritage, `defense`, à la même place et au même prix, lui reviennent)
    const v = (brut as Record<string, unknown>)[c.id] ?? (c.id === 'reparation' ? (brut as Record<string, unknown>).defense : undefined)
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) a[c.id] = Math.min(MAITRISE, Math.floor(v))
  }
  return a
}

/** La valeur d'une case au niveau qu'elle a (0 sans niveau ; la maîtrise garde celle du niveau 5). */
export const valeurDe = (a: Arbre, id: string): number => {
  const n = Math.min(NIVEAUX, niveauDe(a, id))
  return n === 0 ? 0 : (caseDe(id)?.valeurs[n - 1] ?? 0)
}

/** LES CASES QUI SONT DES CARTES : celles de toutes les armes, puis celles de la faction. */
const DES_ARMES: [string, StatDArme][] = [['degats', 'degats'], ['critiques', 'critiques'], ['cadence', 'cadence'], ['portee', 'portee'], ['critique', 'critique']]
const DE_LA_FACTION: [string, StatDeFaction][] = [['aimant', 'aimant'], ['experience', 'experience'], ['technologie', 'technologie'], ['blindage', 'blindage'], ['moteur', 'moteur'], ['maniabilite', 'maniabilite']]
/**
 * LES BONUS DE L'ARBRE, comme des cartes déjà prises (voir `avecLesBonus`) : sous l'identifiant de la carte du même nom
 * (`armes:degats`, `humains:aimant`…), pour qu'une carte prise en partie s'y ajoute ; `n: 0`, ils ne comptent pour
 * aucune carte. La défense de la race va à la stat de son trait.
 */
export function bonusDeLArbre(a: Arbre, race: Race): Bonus {
  const b: Bonus = []
  for (const [id, stat] of DES_ARMES) {
    const v = valeurDe(a, id)
    if (v > 0) b.push({ id: `armes:${stat}`, cible: { sorte: 'armes' }, stat, somme: v, n: 0 })
  }
  const faction = new Map<StatDeFaction, number>()
  for (const [id, stat] of DE_LA_FACTION) faction.set(stat, (faction.get(stat) ?? 0) + valeurDe(a, id))
  for (const [stat, v] of faction) if (v > 0) b.push({ id: `${race}:${stat}`, cible: { sorte: 'faction', race }, stat, somme: v, n: 0 })
  return b
}
/** Les stats de faction qu'une race a dans ses cartes (pour savoir si la défense de la race lui en ajoute une). */
export const statsDeLaRace = (race: Race): StatDeFaction[] => STATS_DE_FACTION[race]

/**
 * LA CONFIGURATION DU DÉCOLLAGE AVEC L'ARBRE, pour ce qui n'est pas une carte : le tri (un de chaque, plus la case), la
 * réanimation (la vitesse du compte, la taille du cercle, la part du blindage rendue), l'armure, la prime de crédits.
 */
export function configAvecLArbre(c: ConfigVaisseau, a: Arbre): ConfigVaisseau {
  const I = c.invasion
  return {
    ...c,
    tri: { relances: c.tri.relances + valeurDe(a, 'relance'), bannissements: c.tri.bannissements + valeurDe(a, 'bannissement'), verrous: c.tri.verrous + valeurDe(a, 'verrou') },
    armure: c.armure + valeurDe(a, 'armure'),
    primeDeCredits: c.primeDeCredits + valeurDe(a, 'credits'),
    // LES MAÎTRISES : celles que la règle lit (voir `maitrise` dans `jeu.ts`), plus celles qui ne sont qu'un chiffre — l'Armure
    // (l'invincibilité après un coup, doublée — d'abord +0,5 s), la Réanimation (l'invincibilité du retour, doublée)
    maitrises: [...c.maitrises, ...CASES.filter((x) => MAITRISES_PRETES.has(x.id) && estMaitrisee(a, x.id)).map((x) => x.id)],
    invulnerabilite: c.invulnerabilite * (estMaitrisee(a, 'armure') ? 2 : 1),
    invasion: {
      ...I,
      penalite: I.penalite / (1 + valeurDe(a, 'vitesseReanimation')),
      // (LA MAÎTRISE « ATTRACTION » : les aimants tombent 50 % plus souvent — Keko, 12/12 ; d'abord −20 % de dégâts subis pendant
      // qu'un aimant attire les cristaux, puis deux fois plus souvent ; « les cristaux attirés valent 10 % de plus », essayé et
      // retiré aussitôt : « ça encourage les joueurs à ne pas ramasser les cristaux, sauf s'ils ont un aimant »)
      // (… PUIS DE NOUVEAU DEUX FOIS PLUS, SUR UNE BASE PLUS RARE — Keko, 12/12 : « il y a déjà trop d'aimants, surtout en fin de
      // partie : un tous les 400 ennemis, et avec la maîtrise, 200 » — voir `invasion.aimant`)
      aimant: I.aimant * (estMaitrisee(a, 'aimant') ? 2 : 1),
      // (RÉPARATION : les soins ramassés rendent plus — 25 % du blindage de base)
      soin: { ...I.soin, part: I.soin.part * (1 + valeurDe(a, 'reparation')) },
      retour: { ...I.retour, rayon: I.retour.rayon * (1 + valeurDe(a, 'cercle')), vie: Math.max(I.retour.vie, valeurDe(a, 'reanimation')), invincible: I.retour.invincible * (estMaitrisee(a, 'reanimation') ? 2 : 1) },
    },
  }
}
