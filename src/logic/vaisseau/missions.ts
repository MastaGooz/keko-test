/**
 * LES MISSIONS DU VORTEX (Keko, 12/12 : « réafficher les missions afin de créer des missions qui permettent de débloquer les
 * différents vaisseaux, leurs armes et aussi les skins »). Tranché par Keko :
 * - ON COMMENCE AVEC LE CHASSEUR SEUL ; les autres vaisseaux et les autres races sont verrouillés ;
 * - LE TABLEAU A UN PANNEAU PAR BRANCHE ACTIVE : la suite de chaque vaisseau ouvert (ses armes et ses apparences, qui
 *   n'avance qu'en le pilotant), et une mission par vaisseau ou par race qu'on peut débloquer (qui avance avec tous) ;
 *   au départ : le Chasseur, la Salamandre, l'Ingénieur, les Xénoïdes, les Vectrans, les Yhg'tharr ; une race ouverte
 *   ouvre ses deux autres vaisseaux à débloquer ;
 * - UNE MISSION RÉCLAMÉE DÉBLOQUE DIRECTEMENT ;
 * - AUCUN VAISSEAU NE DÉPEND D'UN BOSS (« c'est très difficile au début, sans amélioration ») : les boss ne donnent que des
 *   apparences ; rien de « sans subir de dégâts » contre un boss ; ni « survivre X minutes » (« revient au même qu'un
 *   niveau »), ni un type d'événement précis ;
 * - DES MINI-BOSS ET DES TYPES D'ÉVÉNEMENTS « DIFFÉRENTS », pas « chacun » : on en ajoutera ;
 * - LES ASTÉROÏDES DÉTRUITS PAR LE JOUEUR seulement, une vingtaine par partie au plus ;
 * - CE QUI N'EST PAS FINI EST VISIBLE, « À VENIR » : la mission ne se joue pas, la branche passe à la suivante.
 *
 * Une mission compte un COMPTEUR jusqu'à une cible, À PARTIR DU MOMENT OÙ ELLE EST ACTIVE : les compteurs qui s'additionnent
 * (`ADDITIFS`), ceux d'une seule partie dont on garde le plus grand (`DE_LA_PARTIE`), et les ESPÈCES (mini-boss et types
 * d'événements différents, comptés depuis le début : la liste vue). La page dit ce qui se passe (`noter`), la règle fait
 * avancer les missions concernées. *Les cibles sont de moi, calées sur une partie simulée (au plus ~3 000 ennemis et le
 * niveau ~45 en 15 min, un mini-boss vers 10 min, le boss vers 15), à rejuger.* La règle est pure : l'état est une valeur.
 */

/** Ce qu'une mission compte. */
export type Compteur =
  | 'ennemis'
  | 'miniBoss'
  | 'boss'
  | 'colosse'
  | 'spectre'
  | 'evenements'
  | 'asteroides'
  | 'violets'
  /** LES DÉGÂTS DE L'ÉTAT BRÛLURE (la page les lit sur `Monde.attaques`). */
  | 'brulure'
  /** LES ENNEMIS ABATTUS PAR LES TOURELLES (la page les lit sur `Monde.attaques`). */
  | 'tuesTourelles'
  /** (… DANS UNE MÊME PARTIE : la page donne le compte de la partie en cours, on garde le plus grand) */
  | 'ennemisPartie'
  | 'evenementsPartie'
  | 'niveauPartie'
  | 'niveauSansVie'
  | 'nouvellesArmesPartie'
  | 'ameliorationsPartie'
  | 'coffresPartie'
  | 'asteroidesPartie'
  /** (… DIFFÉRENTS : la page donne l'espèce) */
  | 'miniBossDifferents'
  | 'typesDEvenements'

export const DE_LA_PARTIE: Compteur[] = ['ennemisPartie', 'evenementsPartie', 'niveauPartie', 'niveauSansVie', 'nouvellesArmesPartie', 'ameliorationsPartie', 'coffresPartie', 'asteroidesPartie']
export const ESPECES: Compteur[] = ['miniBossDifferents', 'typesDEvenements']

/** Ce qu'une mission débloque : un vaisseau, une arme (sur son vaisseau), une apparence (`modele/id`). */
export type Recompense = { sorte: 'vaisseau'; id: string } | { sorte: 'arme'; id: string } | { sorte: 'peau'; modele: string; id: string }
export const cleDe = (r: Recompense): string => (r.sorte === 'peau' ? `peau:${r.modele}/${r.id}` : `${r.sorte}:${r.id}`)

export type Mission = { id: string; compteur: Compteur; cible: number; recompense: Recompense }
/** Une BRANCHE : la suite d'un vaisseau (`vaisseau` : elle n'avance qu'en le pilotant) ou un déblocage (tous la font avancer) ; elle paraît quand `visible` est débloqué. */
export type Branche = { id: string; titre: string; vaisseau?: string; visible?: string; /** MASQUÉE pour l'instant (Keko, 12/12 : les premiers vaisseaux des autres races) : ni montrée, ni comptée. */ masquee?: boolean; missions: Mission[] }

const arme = (id: string): Recompense => ({ sorte: 'arme', id })
const peau = (modele: string, id: string): Recompense => ({ sorte: 'peau', modele, id })
const vaisseau = (id: string): Recompense => ({ sorte: 'vaisseau', id })
const suite = (v: string, titre: string, l: [Compteur, number, Recompense][]): Branche => ({ id: v, titre, vaisseau: v, visible: `vaisseau:${v}`, missions: l.map(([compteur, cible, recompense], k) => ({ id: `${v}-${k + 1}`, compteur, cible, recompense })) })
const deblocage = (id: string, titre: string, visible: string | undefined, compteur: Compteur, cible: number, v: string, masquee = false): Branche => ({ id: `debloquer-${id}`, titre, visible, ...(masquee ? { masquee } : {}), missions: [{ id: `debloquer-${id}`, compteur, cible, recompense: vaisseau(v) }] })

/** LE PREMIER VAISSEAU, ouvert d'emblée avec sa première arme et ses apparences libres. */
export const PREMIER = 'chasseur'

/** LES SORTES D'ÉVÉNEMENTS de la partie (`invasion.progression.ordre`, sans le mini-boss — `missions.verif.ts` le vérifie). */
export const TYPES_D_EVENEMENTS = 8

// (LES APPARENCES DE CHAQUE VAISSEAU, LES MÊMES QUÊTES — Keko, 14/12 : « pour tous les véhicules : le premier skin, atteindre le
// niveau 30 ; l'avant-dernier, réussir chacun des différents événements — « résoudre X événements différents », au cas où on
// en rajoute ; le dernier, vaincre un boss » ; les armes gardent chacune la leur ; les Missions du Chasseur, améliorer 6 fois
// une même arme, d'abord 8 : « dur, surtout pour le premier »)
export const BRANCHES: Branche[] = [
  suite('chasseur', 'Chasseur', [['ennemis', 3000, arme('arme-mitrailleuse')], ['niveauPartie', 30, peau('chasseur', 'jungle')], ['ameliorationsPartie', 6, arme('arme-minimissiles')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('chasseur', 'polaire')], ['boss', 1, peau('chasseur', 'pourpre')]]),
  // (ÉCHANGÉS — Keko, 14/12 : « détruire 50 astéroïdes, c'est hyper facile, alors que 4 événements dans une partie, ce n'est
  // pas évident » : l'Ingénieur aux quatre événements, la Salamandre à un mini-boss ; d'abord la Salamandre aux événements,
  // l'Ingénieur aux astéroïdes)
  deblocage('salamandre', 'Salamandre', undefined, 'miniBoss', 1, 'salamandre'),
  deblocage('ingenieur', 'Ingénieur', undefined, 'evenementsPartie', 4, 'ingenieur'),
  // (… ET CES DEUX QUÊTES SONT UNIQUES — Keko, 14/12 : « réussir 4 événements dans une même partie et tuer un mini-boss :
  // des quêtes uniques, on ne les réutilise pas » : plus aucune autre mission ne compte les événements d'une partie ni les
  // mini-boss — l'Ingénieur, la Sentinelle et le Dévoreur en avaient ; voir `missions.verif.ts`)
  // (LE PREMIER VAISSEAU DE CHAQUE RACE, PAS « LA RACE » — Keko, 12/12 : « une quête pour le premier vaisseau de chaque race,
  // pas besoin de dire qu'on débloque la race » ; MASQUÉES POUR L'INSTANT)
  deblocage('kraken', 'Kraken', undefined, 'miniBossDifferents', 2, 'kraken', true),
  deblocage('sentinelle', 'Sentinelle', undefined, 'nouvellesArmesPartie', 3, 'sentinelle', true),
  deblocage('prisme', 'Prisme', undefined, 'typesDEvenements', 6, 'prisme', true),
  // (LA SALAMANDRE, SES ARMES — Keko, 14/12 : le Rayon thermique, « infliger des dégâts avec l'état brûlure, l'équivalent des
  // 3 000 ennemis du Chasseur » — 150 000, de moi : une partie de la Salamandre en fait de l'ordre de 100 000 à 200 000, à
  // mesurer au tableau des dégâts ; d'abord 30 astéroïdes — ; le Napalm, « trouver 3 coffres dans une même partie », d'abord
  // vaincre le colosse 2 fois)
  suite('salamandre', 'Salamandre', [['brulure', 150000, arme('arme-rayon')], ['niveauPartie', 30, peau('salamandre', 'givre')], ['coffresPartie', 3, arme('arme-napalm')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('salamandre', 'soufre')], ['boss', 1, peau('salamandre', 'magma')]]),
  // (LES ARMES DE L'INGÉNIEUR — Keko, 14/12 : la Scie, « abattre un certain nombre d'ennemis avec les tourelles ; 3 000 pour le
  // Chasseur, uniquement avec les tourelles, un peu moins » — 2 000, de moi ; le Fléau, « 40 astéroïdes dans une même partie :
  // avec la scie, c'est beaucoup plus facile qu'avec les tourelles » ; d'abord 40 astéroïdes en tout et 12 événements)
  suite('ingenieur', 'Ingénieur', [['tuesTourelles', 2000, arme('arme-scie')], ['niveauPartie', 30, peau('ingenieur', 'desert')], ['asteroidesPartie', 40, arme('arme-fleau')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('ingenieur', 'marine')], ['boss', 1, peau('ingenieur', 'rouille')]]),
  suite('kraken', 'Kraken', [['ennemisPartie', 2500, arme('arme-nuee')], ['niveauPartie', 30, peau('kraken', 'volcan')], ['nouvellesArmesPartie', 3, arme('arme-rejetons')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('kraken', 'toxique')], ['boss', 1, peau('kraken', 'ivoire')]]),
  deblocage('vouivre', 'Vouivre', 'vaisseau:kraken', 'ennemis', 10000, 'vouivre'),
  deblocage('devoreur', 'Dévoreur', 'vaisseau:kraken', 'colosse', 4, 'mante'),
  suite('sentinelle', 'Sentinelle', [['niveauSansVie', 30, arme('arme-chaine')], ['niveauPartie', 30, peau('sentinelle', 'jade')], ['spectre', 2, arme('arme-aura')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('sentinelle', 'obsidienne')], ['boss', 1, peau('sentinelle', 'corail')]]),
  deblocage('frimas', 'Frimas', 'vaisseau:sentinelle', 'ameliorationsPartie', 10, 'frimas'),
  deblocage('pulsar', 'Pulsar', 'vaisseau:sentinelle', 'evenements', 15, 'pulsar'),
  suite('prisme', 'Prisme', [['violets', 50, arme('arme-cristaux')], ['niveauPartie', 30, peau('prisme', 'saphir')], ['colosse', 3, arme('arme-rail')], ['typesDEvenements', TYPES_D_EVENEMENTS, peau('prisme', 'amethyste')], ['boss', 1, peau('prisme', 'onyx')]]),
  deblocage('tesseract', 'Tesseract', 'vaisseau:prisme', 'spectre', 3, 'tesseract'),
  deblocage('neant', 'Néant', 'vaisseau:prisme', 'asteroides', 80, 'neant'),
]

/**
 * L'état : ce qui est débloqué (clés de `cleDe`), les missions faites, l'avancée de chaque mission active, et les espèces vues
 * (les mini-boss vaincus, les types d'événements réussis).
 */
export type EtatMissions = { debloques: string[]; faites: string[]; progres: Record<string, number>; especes: Record<string, string[]> }
export const missionsNeuves = (): EtatMissions => ({ debloques: [`vaisseau:${PREMIER}`], faites: [], progres: {}, especes: {} })

/** Ce qui est prêt à être débloqué (injecté : l'arme a ses cartes, le vaisseau est fini) ; ce qui ne l'est pas est « à venir ». */
export type Pret = (r: Recompense) => boolean
export const estDebloque = (e: EtatMissions, r: Recompense): boolean => e.debloques.includes(cleDe(r))

/** La branche paraît-elle ? Sa condition débloquée, et il lui reste une mission (un déblocage fait disparaît). */
export const brancheVisible = (e: EtatMissions, b: Branche): boolean => b.masquee !== true && (b.visible === undefined || e.debloques.includes(b.visible)) && b.missions.some((mi) => !e.faites.includes(mi.id))

/** LA MISSION ACTIVE d'une branche : la première pas faite dont la récompense est prête ; null, il ne reste que de l'« à venir ». */
export function missionActive(e: EtatMissions, b: Branche, pret: Pret): Mission | null {
  return b.missions.find((mi) => !e.faites.includes(mi.id) && pret(mi.recompense)) ?? null
}
/** Les missions pas faites dont la récompense n'est pas prête (« à venir »). */
export const aVenir = (e: EtatMissions, b: Branche, pret: Pret): Mission[] => b.missions.filter((mi) => !e.faites.includes(mi.id) && !pret(mi.recompense))

/** Où en est une mission (bornée à sa cible) — les espèces : le nombre d'espèces vues. */
/**
 * LA CLÉ DE L'AVANCÉE D'UNE MISSION : sa place ET CE QU'ELLE COMPTE (Keko, 14/12 : « il se passe quoi pour les joueurs qui
 * avaient déjà commencé des quêtes qu'on a changées ? » — l'avancée était rangée sous la seule place, `chasseur-4`, et passait
 * telle quelle au nouvel objectif : 35 astéroïdes devenaient 4 événements sur 4). L'objectif d'une mission changé, son
 * avancée repart de zéro toute seule ; sa cible changée, elle la garde.
 */
export const cleDeProgres = (mi: Mission): string => `${mi.id}@${mi.compteur}`
/**
 * CE QUE COMPTAIT CHAQUE MISSION AVANT LE 14/12, quand l'avancée se rangeait sous sa seule place : une avancée d'alors n'est
 * reprise que si sa mission compte toujours la même chose (voir `lireMissions`).
 */
const COMPTEURS_AVANT_LE_14_12: Record<string, Compteur> = { 'chasseur-1': 'ennemis', 'chasseur-2': 'niveauPartie', 'chasseur-3': 'ameliorationsPartie', 'chasseur-4': 'evenements', 'chasseur-5': 'boss', 'debloquer-salamandre': 'evenementsPartie', 'debloquer-ingenieur': 'asteroides', 'debloquer-kraken': 'miniBossDifferents', 'debloquer-sentinelle': 'nouvellesArmesPartie', 'debloquer-prisme': 'typesDEvenements', 'salamandre-1': 'asteroides', 'salamandre-2': 'nouvellesArmesPartie', 'salamandre-3': 'colosse', 'salamandre-4': 'niveauPartie', 'salamandre-5': 'boss', 'ingenieur-1': 'evenementsPartie', 'ingenieur-2': 'ennemis', 'ingenieur-3': 'miniBoss', 'ingenieur-4': 'ameliorationsPartie', 'ingenieur-5': 'boss', 'kraken-1': 'ennemisPartie', 'kraken-2': 'spectre', 'kraken-3': 'nouvellesArmesPartie', 'kraken-4': 'evenements', 'kraken-5': 'boss', 'debloquer-vouivre': 'ennemis', 'debloquer-devoreur': 'miniBoss', 'sentinelle-1': 'niveauSansVie', 'sentinelle-2': 'asteroides', 'sentinelle-3': 'miniBoss', 'sentinelle-4': 'evenementsPartie', 'sentinelle-5': 'boss', 'debloquer-frimas': 'ameliorationsPartie', 'debloquer-pulsar': 'evenements', 'prisme-1': 'violets', 'prisme-2': 'ameliorationsPartie', 'prisme-3': 'colosse', 'prisme-4': 'niveauPartie', 'prisme-5': 'boss', 'debloquer-tesseract': 'spectre', 'debloquer-neant': 'asteroides' }
export function progresDe(e: EtatMissions, mi: Mission): number {
  const v = ESPECES.includes(mi.compteur) ? (e.especes[mi.compteur]?.length ?? 0) : (e.progres[cleDeProgres(mi)] ?? 0)
  return Math.min(mi.cible, v)
}
export const estAccomplie = (e: EtatMissions, mi: Mission): boolean => progresDe(e, mi) >= mi.cible

/**
 * IL S'EST PASSÉ QUELQUE CHOSE en pilotant `pilote` : `valeur` de ce compteur (pour une partie : le compte de la partie en
 * cours ; pour une espèce : `espece`). Les missions actives qui le comptent avancent — celles d'un vaisseau, seulement s'il est
 * piloté. Rend le même état si rien ne bouge.
 */
export function noter(e: EtatMissions, pilote: string, compteur: Compteur, valeur: number, pret: Pret, espece?: string): EtatMissions {
  let r = e
  if (ESPECES.includes(compteur)) {
    if (espece === undefined) return e
    const vues = e.especes[compteur] ?? []
    if (!vues.includes(espece)) r = { ...r, especes: { ...r.especes, [compteur]: [...vues, espece] } }
    return r
  }
  if (!(valeur > 0)) return e
  for (const b of BRANCHES) {
    if (!brancheVisible(r, b) || (b.vaisseau !== undefined && b.vaisseau !== pilote)) continue
    const mi = missionActive(r, b, pret)
    if (mi === null || mi.compteur !== compteur) continue
    const avant = r.progres[cleDeProgres(mi)] ?? 0
    const apres = Math.min(mi.cible, DE_LA_PARTIE.includes(compteur) ? Math.max(avant, valeur) : avant + valeur)
    if (apres !== avant) r = { ...r, progres: { ...r.progres, [cleDeProgres(mi)]: apres } }
  }
  return r
}

/** RÉCLAMER la mission active de la branche, si elle est accomplie : sa récompense est débloquée. Null sinon. */
export function reclamer(e: EtatMissions, brancheId: string, pret: Pret): { etat: EtatMissions; recompense: Recompense } | null {
  const b = BRANCHES.find((x) => x.id === brancheId)
  if (b === undefined || !brancheVisible(e, b)) return null
  const mi = missionActive(e, b, pret)
  if (mi === null || !estAccomplie(e, mi)) return null
  const { [mi.id]: _, ...progres } = e.progres
  const cle = cleDe(mi.recompense)
  return { etat: { ...e, faites: [...e.faites, mi.id], progres, debloques: e.debloques.includes(cle) ? e.debloques : [...e.debloques, cle] }, recompense: mi.recompense }
}

/** LA PROGRESSION TOTALE, de 0 à 1 (Keko, 12/12 : « la progression totale des quêtes en pourcentage ») : les missions faites sur toutes, masquées et « à venir » comprises — le compte ne recule pas quand elles paraissent. */
export const progressionTotale = (e: EtatMissions): number => e.faites.length / BRANCHES.reduce((n, b) => n + b.missions.length, 0)
/** Combien de missions sont prêtes à réclamer (la pastille de l'onglet). */
export const aReclamer = (e: EtatMissions, pret: Pret): number => BRANCHES.filter((b) => brancheVisible(e, b)).filter((b) => {
  const mi = missionActive(e, b, pret)
  return mi !== null && estAccomplie(e, mi)
}).length

/** Relit des missions gardées, sans confiance : rien de gardé, des missions neuves ; le premier vaisseau toujours débloqué. */
export function lireMissions(brut: unknown): EtatMissions {
  const o = brut !== null && typeof brut === 'object' ? (brut as Record<string, unknown>) : null
  if (o === null) return missionsNeuves()
  const chaines = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])
  const ids = new Set(BRANCHES.flatMap((b) => b.missions.map((mi) => mi.id)))
  const progres: Record<string, number> = {}
  // (l'avancée d'une mission telle qu'elle est ; une avancée d'avant le 14/12, rangée sous la seule place, reprise si sa
  // mission compte toujours la même chose — sinon elle repart de zéro ; voir `cleDeProgres`)
  const missionsParCle = new Map(BRANCHES.flatMap((b) => b.missions).map((mi) => [cleDeProgres(mi), mi] as const))
  const missionsParId = new Map(BRANCHES.flatMap((b) => b.missions).map((mi) => [mi.id, mi] as const))
  if (o.progres !== null && typeof o.progres === 'object')
    for (const [k, v] of Object.entries(o.progres as Record<string, unknown>)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue
      const mi = missionsParCle.get(k) ?? (missionsParId.get(k)?.compteur === COMPTEURS_AVANT_LE_14_12[k] ? missionsParId.get(k) : undefined)
      if (mi !== undefined) progres[cleDeProgres(mi)] = Math.min(mi.cible, v)
    }
  const especes: Record<string, string[]> = {}
  if (o.especes !== null && typeof o.especes === 'object') for (const c of ESPECES) especes[c] = [...new Set(chaines((o.especes as Record<string, unknown>)[c]))]
  const debloques = [...new Set([`vaisseau:${PREMIER}`, ...chaines(o.debloques)])]
  return { debloques, faites: [...new Set(chaines(o.faites).filter((f) => ids.has(f)))], progres, especes }
}

/** Le texte d'une mission, à l'infinitif (on ne tutoie pas le joueur). */
export function texteDe(mi: Mission): string {
  const n = mi.cible.toLocaleString('fr-FR').replace(/ /g, ' ')
  const s = mi.cible > 1
  switch (mi.compteur) {
    case 'ennemis': return `Abattre ${n} ennemis`
    case 'ennemisPartie': return `Abattre ${n} ennemis dans une même partie`
    case 'miniBoss': return `Vaincre ${n} mini-boss`
    case 'miniBossDifferents': return `Vaincre ${n} mini-boss différents`
    case 'boss': return s ? `Vaincre ${n} boss` : 'Vaincre un boss'
    case 'colosse': return s ? `Vaincre le colosse ${n} fois` : 'Vaincre le colosse'
    case 'spectre': return s ? `Vaincre le spectre ${n} fois` : 'Vaincre le spectre'
    case 'evenements': return `Réussir ${n} événements`
    case 'evenementsPartie': return `Réussir ${n} événements dans une même partie`
    case 'typesDEvenements': return `Résoudre ${n} événements différents`
    case 'asteroides': return `Détruire ${n} astéroïdes`
    case 'asteroidesPartie': return `Détruire ${n} astéroïdes dans une même partie`
    case 'violets': return `Ramasser ${n} cristaux violets`
    case 'brulure': return `Infliger ${n} dégâts de brûlure`
    case 'tuesTourelles': return `Abattre ${n} ennemis avec les tourelles`
    case 'coffresPartie': return s ? `Trouver ${n} coffres dans une même partie` : 'Trouver un coffre'
    case 'niveauPartie': return `Atteindre le niveau ${n} dans une partie`
    case 'niveauSansVie': return `Atteindre le niveau ${n} sans perdre de vie`
    case 'nouvellesArmesPartie': return `Obtenir ${n} nouvelles armes dans une même partie`
    case 'ameliorationsPartie': return `Améliorer ${n} fois une même arme dans une partie`
  }
}
