// LE HANGAR GARDÉ SUR L'APPAREIL : le trésor des expéditions achevées (par minerai), les CRÉDITS (la monnaie du jeu,
// ce que l'entrepôt paie le minerai), les pièces (possédées, montées) et LE LABO (les nœuds débloqués).
//
// LA CLÉ A CHANGÉ AVEC L'ARBRE DU LABO (Keko, 11/11 : « on reset la sauvegarde à l'implantation ») : la sauvegarde
// d'avant n'est plus lue, et on l'efface.
//
// La règle est dans `logic/vaisseau/hangar.ts`, qui relit sans confiance ; ce module ne fait qu'écrire et lire, comme
// `ui/collection.ts` pour la collection. Tout passe dans un try : *sans stockage (navigation privée, quota), on joue
// sans mémoire*, le hangar vit le temps de la page.
import { lireCredits, lireTresor } from '../../logic/vaisseau/hangar.ts'
import { flotteNeuve, hangarActif, lireFlotte, type Flotte } from '../../logic/vaisseau/flotte.ts'
import { aLaMecanique, laboNeuf, lireLabo, noeudsBruts, passifsDe, vaisseauxDebloques, type Labo, type Mecanique } from '../../logic/vaisseau/labo.ts'
import { lireMarche, marcheNeuf, type Marche } from '../../logic/vaisseau/marche.ts'
import { lireQuetes, quetesNeuves, type EtatQuetes } from '../../logic/vaisseau/quetes.ts'
import { cargaisonVide, type Cargaison } from '../../logic/vaisseau/jeu.ts'
import { lireArbre, type Arbre } from '../../logic/vaisseau/arbre.ts'
import { lireMissions, type EtatMissions } from '../../logic/vaisseau/missions.ts'

/**
 * UNE SAUVEGARDE PAR JEU (15/11) : le jeu du vortex a son hangar, sa recherche et ses missions à lui — ses clés portent
 * son nom ; celles du Nova Drifter ne changent pas. À dire AVANT de charger quoi que ce soit.
 */
let JEU = ''
export function sauvegardeDe(jeu: string): void {
  JEU = jeu
}
const cle = (base: string): string => (JEU === '' ? base : `${base}-${JEU}`)
const CLE = 'keko-vaisseau-hangar-2'
const CLE_D_AVANT = 'keko-vaisseau-hangar'

export type Progression = { flotte: Flotte; tresor: Cargaison; credits: number; labo: Labo; marche: Marche; quetes: EtatQuetes }
const neuve = (instant: number): Progression => ({ flotte: flotteNeuve(), tresor: cargaisonVide(), credits: 0, labo: laboNeuf(), marche: marcheNeuf(instant), quetes: quetesNeuves() })

/** `instant` : l'heure du marché (la page la donne — elle peut l'accélérer pour un essai). */
export function chargerHangar(instant: number): Progression {
  try {
    localStorage.removeItem(CLE_D_AVANT)
    const brut = localStorage.getItem(cle(CLE))
    if (brut === null) return neuve(instant)
    const b = JSON.parse(brut) as { hangar?: unknown; flotte?: unknown; tresor?: unknown; credits?: unknown; labo?: unknown; marche?: unknown; quetes?: unknown } | null
    // (le labo d'abord : son plafond relevé dit quels ordres gardés sont encore valables)
    const labo = lireLabo(b?.labo)
    const pa = passifsDe(labo)
    // (LA FLOTTE — 14/11 : une sauvegarde d'avant n'a qu'un `hangar`, qui devient celui du chasseur)
    const flotte = lireFlotte(b?.flotte, vaisseauxDebloques(labo), b?.hangar, noeudsBruts(b?.labo))
    const hangar = hangarActif(flotte)
    const tresor = lireTresor(b?.tresor)
    const credits = lireCredits(b?.credits)
    // (une sauvegarde d'avant les quêtes, qui a déjà joué, ne refait pas le tutoriel — ses onglets ne se referment pas)
    const dejaJoue = credits > 0 || labo.debloques.length > 0 || hangar.possedees.length > 3 || tresor.fer + tresor.or + tresor.cristal > 0
    return { flotte, tresor, credits, labo, marche: lireMarche(b?.marche, instant, { prime: pa.vente, plafond: pa.plafond }), quetes: lireQuetes(b?.quetes, dejaJoue, (x) => aLaMecanique(labo, x as Mecanique)) }
  } catch {
    return neuve(instant)
  }
}

export function sauverHangar(flotte: Flotte, tresor: Cargaison, credits: number, labo: Labo, marche: Marche, quetes: EtatQuetes): void {
  try {
    localStorage.setItem(cle(CLE), JSON.stringify({ flotte, tresor, credits, labo, marche, quetes }))
  } catch {
    // Sans stockage, le hangar vit le temps de la page.
  }
}

/** LA LIVRÉE du vaisseau (sa couleur), gardée à part : elle ne tient à aucune règle. */
const CLE_LIVREE = 'keko-vaisseau-livree'
/**
 * (PAR VAISSEAU — Keko, 14/11 : « le style devrait être propre au vaisseau, pas général » : une clé par modèle ; le
 * premier vaisseau garde la clé d'avant, pour retrouver la couleur déjà choisie.)
 */
const cleDeLivree = (vaisseau: string): string => cle(vaisseau === 'chasseur' ? CLE_LIVREE : `${CLE_LIVREE}-${vaisseau}`)
export function chargerLivree(vaisseau: string): string {
  try {
    return localStorage.getItem(cleDeLivree(vaisseau)) ?? 'serie'
  } catch {
    return 'serie'
  }
}
/** L'ARME ÉQUIPÉE du jeu du vortex (une pour les deux ailes), PAR VAISSEAU, gardée sur l'appareil ; vide s'il n'y en a pas. */
const CLE_ARME = 'keko-vaisseau-arme'
const cleDArme = (vaisseau: string): string => cle(vaisseau === 'chasseur' ? CLE_ARME : `${CLE_ARME}-${vaisseau}`)
export function chargerArme(vaisseau: string): string {
  try {
    return localStorage.getItem(cleDArme(vaisseau)) ?? ''
  } catch {
    return ''
  }
}
export function sauverArme(vaisseau: string, id: string): void {
  try {
    localStorage.setItem(cleDArme(vaisseau), id)
  } catch {
    // Sans stockage, l'arme vit le temps de la page.
  }
}
export function sauverLivree(vaisseau: string, id: string): void {
  try {
    localStorage.setItem(cleDeLivree(vaisseau), id)
  } catch {
    // Sans stockage, la couleur vit le temps de la page.
  }
}

/**
 * LES RÉGLAGES du joueur (l'onglet « Paramètres »), gardés à part : le côté de l'écran où se pose le manche du vol
 * — l'orientation et les capacités sont de l'autre.
 */
// (… ET LES DEUX VOLUMES, de 0 à 1 — Keko, 12/12 : les effets sonores et la musique, chacun le sien)
export type Reglages = { vol: 'gauche' | 'droite'; effets: number; musique: number }
const CLE_REGLAGES = 'keko-vaisseau-reglages'
export function chargerReglages(): Reglages {
  try {
    const b = JSON.parse(localStorage.getItem(cle(CLE_REGLAGES)) ?? 'null') as { vol?: unknown; effets?: unknown; musique?: unknown } | null
    const volume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1)
    return { vol: b?.vol === 'droite' ? 'droite' : 'gauche', effets: volume(b?.effets), musique: volume(b?.musique) }
  } catch {
    return { vol: 'gauche', effets: 1, musique: 1 }
  }
}
export function sauverReglages(r: Reglages): void {
  try {
    localStorage.setItem(cle(CLE_REGLAGES), JSON.stringify(r))
  } catch {
    // Sans stockage, les réglages vivent le temps de la page.
  }
}

/**
 * LES RESSOURCES CONNUES : celles dont le joueur a déjà extrait au moins un exemplaire (l'onglet « Commerce » ne montre
 * qu'elles) — gardées à part : les vendre toutes ne les fait pas oublier.
 */
const CLE_CONNUES = 'keko-vaisseau-connues'
export function chargerConnues(): string[] {
  try {
    const b = JSON.parse(localStorage.getItem(cle(CLE_CONNUES)) ?? '[]') as unknown
    return Array.isArray(b) ? b.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
export function sauverConnues(ids: string[]): void {
  try {
    localStorage.setItem(cle(CLE_CONNUES), JSON.stringify(ids))
  } catch {
    // Sans stockage, elles vivent le temps de la page.
  }
}

/** L'ARBRE DU HANGAR du jeu du vortex (voir `logic/vaisseau/arbre.ts`) : les niveaux pris, gardés sur l'appareil. */
const CLE_ARBRE = 'keko-vaisseau-arbre'
export function chargerArbre(): Arbre {
  try {
    const brut = localStorage.getItem(cle(CLE_ARBRE))
    return brut === null ? {} : lireArbre(JSON.parse(brut))
  } catch {
    return {}
  }
}
export function sauverArbre(a: Arbre): void {
  try {
    localStorage.setItem(cle(CLE_ARBRE), JSON.stringify(a))
  } catch {
    // Sans stockage, l'arbre vit le temps de la page.
  }
}

/**
 * LES MISSIONS du jeu du vortex (voir `logic/vaisseau/missions.ts`) : ce qu'elles ont débloqué, où elles en sont. `null` :
 * rien de gardé — une sauvegarde d'avant les missions (Keko, 12/12 : « remets tout à zéro, on repart avec le Chasseur seul »).
 */
const CLE_MISSIONS = 'keko-vaisseau-missions'
export function chargerMissions(): EtatMissions | null {
  try {
    const brut = localStorage.getItem(cle(CLE_MISSIONS))
    return brut === null ? null : lireMissions(JSON.parse(brut))
  } catch {
    return null
  }
}
export function sauverMissions(e: EtatMissions): void {
  try {
    localStorage.setItem(cle(CLE_MISSIONS), JSON.stringify(e))
  } catch {
    // Sans stockage, les missions vivent le temps de la page.
  }
}
