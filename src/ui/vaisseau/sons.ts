// LES SONS DU VAISSEAU. Ils sont COMPOSÉS par `synthe.ts` (Keko, 10/11 : « plus ronds / doux et moins type arcade old
// school, avec une qualité la plus haute possible ») : des sinus, du souffle filtré, une réverbération, en stéréo, à
// la fréquence du contexte — calculés une fois dans un Worker, puis rejoués. LES ANCIENS, ceux de ZzFX (Keko, 10/11 :
// « on peut essayer ZzFX ? » — une ligne de paramètres par son, MIT, de Frank Force), restent derrière `&sons=arcade`,
// pour comparer à l'oreille. Le contexte audio ne naît que sur un geste (`reveiller`), et aucun son ne peut casser le
// jeu : tout passe dans un try. Les réglages sont de moi, MESURÉS (niveaux, spectre) mais pas écoutés : à juger à
// l'oreille.
import { CHANSONS_DE_LA_PARTIE, FREQUENCE_DE_LA_MUSIQUE, type Morceau } from './musique.ts'
import { ZZFX } from 'zzfx'
import { ECLOSION_DE_L_ARRIVEE, NOMS_DES_SONS, synthetiser, variantesDe, type Son } from './synthe.ts'

export type { Son }
export { ECLOSION_DE_L_ARRIVEE }

/** `&sons=arcade` : les sons d'avant, ceux de ZzFX, et l'ancienne voix de la foreuse. */
const ARCADE = new URLSearchParams(location.search).get('sons') === 'arcade'
/**
 * `&sons=lumina` : L'ESSAI DE LUMINA SFX (Keko, 03/12 : « fais le test uniquement pour le son du railgun ») — des sons
 * rendus par le skill Lumina SFX (LuminaBench, code MIT, sons sous sa licence de jeu ouverte : voir
 * `public/lumina/LICENSE.txt`), servis depuis `public/lumina/`, à la place des sons composés. Trois variantes par son,
 * tirées au hasard sans redire la même deux fois de suite ; `gain` les met au niveau des nôtres (MESURÉ : l'Ion Blaster
 * Shot culmine à 0,16, notre railgun à 0,55).
 */
const LUMINA = new URLSearchParams(location.search).get('sons') === 'lumina'
const SONS_LUMINA: Partial<Record<Son, { fichiers: string[]; gain: number }>> = {
  railgun: { fichiers: ['ion-blaster-shot-01.wav', 'ion-blaster-shot-02.wav', 'ion-blaster-shot-03.wav'], gain: 3.2 },
}
/**
 * … ET LES SONS CONTINUS (Keko, 03/12 : « commencer par les sons continus ; la propulsion du chasseur ») : LA PROPULSION
 * DE L'EMPIRE (le genre « souffle » : le Chasseur, la Salamandre, l'Ingénieur) devient deux boucles de réacteur de
 * chasseur — Lumina n'a pas de propulseur spatial : la CROISIÈRE (« dry thrust cruise ») et le PLEIN RÉGIME
 * (« augmented exhaust roar ») —, fondues à puissance égale selon la poussée, sous le passe-bas qui s'ouvre avec elle ;
 * `niveau` les met à la discrétion du souffle (MESURÉ : les boucles à 0,072 de RMS, le souffle à pleine poussée à 0,0036).
 */
// (… TROIS DEMI-TONS PLUS GRAVE — Keko, 03/12 : « un petit peu plus grave » : rendues à −3 par Lumina (`pitchShift`, la
// même durée, le raccord propre) ; leur niveau en a bougé — MESURÉ, la croisière 0,063, le plein régime 0,089 : `croisiereA`
// et `pleineA` les ramènent à 0,072, l'équilibre d'avant)
// (… PUIS UN DEMI-TON ET DEMI SEULEMENT — Keko, 03/12 : « un peu trop grave » : à −1,5 ; Lumina normalise chaque rendu,
// les niveaux mesurés restent les mêmes)
const PROPULSION_LUMINA = { croisiere: 'interceptor-turbofan-dry-thrust-cruise-loop-mi.wav', pleine: 'interceptor-turbofan-augmented-exhaust-roar-loop-mi.wav', niveau: 0.05, croisiereA: 1.14, /** (0,81 pour l'équilibre, puis 0,65, environ 2 dB de moins — Keko, 03/12 : « baisser un petit peu le volume à pleine puissance ») */ pleineA: 0.65 }
let bouclesLumina: { croisiere: AudioBuffer; pleine: AudioBuffer } | null = null
/**
 * … ET LE SOUFFLE D'UNE TEMPÊTE D'ASTÉROÏDES (Keko, 03/12 : « la tempête d'astéroïdes maintenant, le souffle ») : d'abord
 * le vent de tempête côtière de Lumina — « une petite saccade, c'est pas vraiment un whoosh » : ses rafales (MESURÉ, 14 dB
 * d'écart, des sauts de 5 dB en 50 ms) ; puis NOTRE RECETTE, rendue par le moteur de Lumina (`scripts/lumina/tempete-souffle.ts`) :
 * un grondement sourd et un souffle dont la couleur tourne entre quatre bandes larges, sans rafale (3,6 dB d'écart, 2,3 dB
 * au plus en 50 ms). Même conduite que le souffle d'avant — plus fort de près, placé —, sous un passe-bas qui s'ouvre au
 * lieu du passe-bande. MESURÉ : la boucle à 0,089 de RMS, le souffle d'avant à 0,0218 au contact, gain compris — `niveau` 0,245.
 */
// (… EN DEUX COUCHES — Keko, 03/12 : « trop dans les graves sur la fin, surtout quand il y a peu d'astéroïdes ; plus grave
// quand il y en a beaucoup ou des gros, plus léger quand ce sont des petits ou peu nombreux » : LE SOUFFLE suit la roche la
// plus proche ; LE GRONDEMENT suit LA MASSE de la tempête (le nombre et la taille de ses roches, voir `rocheQuiSouffle`) ; le
// passe-bas ne se ferme plus qu'à 1 500 Hz — fermé à 700, la roche qui s'éloignait ne laissait que le grondement. MESURÉ :
// avant normalisation, le grondement à 0,188 de RMS, le souffle à 0,325 (0,376 ensemble) ; normalisés chacun à 0,089 —
// `souffle` 0,212 et `grondement` 0,123 rendent le mélange d'avant, la masse pleine ; `grondementMax` le laisse monter un peu
// au-delà pour une tempête de grosses roches)
const TEMPETE_LUMINA = { souffle: 'tempete-souffle-loop.wav', grondement: 'tempete-grondement-loop.wav', niveauSouffle: 0.212, niveauGrondement: 0.123, grondementMax: 1.25 }
let bouclesDeTempete: { souffle: AudioBuffer; grondement: AudioBuffer } | null = null
/**
 * … ET LES QUATRE ARMES CONTINUES (Keko, 03/12 : « le lance-flammes, le rayon, le laser concentré et le bourdonnement de la
 * nuée ») — chacune MESURÉE contre la voix d'avant (simulée hors du navigateur, mêmes filtres) et mise à son niveau :
 * - LE LANCE-FLAMMES : notre recette du jet (`scripts/lumina/lance-flammes.ts` : un grondement continu qui flambe) et, dessus,
 *   le feu de broussailles de Lumina pour ses crépitements (un feu seul fait des à-coups de 10 à 12 dB) — 0,0153 de RMS ;
 * - LE RAYON DE LA BALISE : le « câble en surcharge » de Lumina, un grésillement continu (l'arc électrique, lui, crépite
 *   par à-coups de 12 dB : Keko avait refusé « plein de petites percussions ») — 0,0127 ;
 * - LE LASER CONCENTRÉ : le bourdonnement de « lame d'énergie » de Lumina, régulier (4,2 dB d'écart) — 0,0106 ;
 * - LA NUÉE : les abeilles en vol de Lumina — 0,0030 quand elle mord, 0,0012 au repos, plus avec sa taille ; son passe-bas
 *   s'ouvre quand elle mord.
 */
const ARMES_LUMINA = { jet: 'lance-flammes-loop.wav', feu: 'feu-de-broussailles-loop.wav', rayon: 'cable-surcharge-loop.wav', arc: 'arc-electrique-loop.wav', vrombit: 'rayon-vrombissement-loop.wav', lame: 'lame-d-energie-loop.wav', nuee: 'abeilles-loop.wav' }
// (… LE RAYON TROIS DEMI-TONS PLUS AIGU — Keko, 03/12 : « un petit peu grave, du coup on ne l'entend pas très bien » : rendu
// à +3 par Lumina, MESURÉ à 0,0316 de RMS — son niveau 0,174 → 0,40, le même volume ; ET LA NUÉE UN PEU PLUS FORTE — « on ne
// l'entend pas beaucoup » : ×1,4, environ 3 dB)
// (… PUIS TOUS LES DEUX PLUS FORTS — Keko, 03/12 : « augmenter le son de la nuée et de la balise laser » : ×1,6, environ 4 dB ;
// puis « encore plus, le volume » : encore ×1,6 — ×2,56 en tout, environ 8 dB au-dessus du niveau de leurs voix d'avant)
// (… ET LE RAYON CRÉPITE — Keko, 03/12 : « un peu mou, ça manque un peu de crépitement » : sous le grésillement, l'ARC
// ÉLECTRIQUE de Lumina, trois demi-tons plus haut lui aussi — ses claquements montent à 0,92 — à `arc`, moins de la moitié du
// grésillement en RMS (0,0145 contre 0,032) : ses crêtes passent un peu au-dessus, le fond reste le câble)
// (… ET IL VROMBIT — Keko, 03/12 : « un léger vrombissement du laser en plus » : notre recette
// `scripts/lumina/rayon-vrombissement.ts`, un bourdon grave à la quinte qui bat 6 fois par seconde, à `vrombit`, environ un
// tiers du grésillement en RMS — 0,011 contre 0,032 ; puis « beaucoup plus fort, on ne l'entend pas comparé au crépitement » :
// ×3, environ 10 dB, autant que le grésillement — 0,034)
const NIVEAUX_DES_ARMES = { jet: 0.154, feu: 0.29, rayon: 1.02, arc: 0.185, vrombit: 0.38, lame: 0.21, nueeMord: 0.48, nueeRepos: 0.19 }
let armesLumina: Record<keyof typeof ARMES_LUMINA, AudioBuffer> | null = null
/** Une boucle Lumina qui tourne, branchée sur `vers` (départ décalé de `depart` secondes). */
function boucleLumina(ctx: AudioContext, b: AudioBuffer, vers: AudioNode, depart = 0): void {
  const s = ctx.createBufferSource()
  s.buffer = b
  s.loop = true
  s.connect(vers)
  s.start(0, depart % b.duration)
}
/** Une voix Lumina : une ou deux boucles (leurs gains fixes), un passe-bas, placée si `place`. */
function voixLumina(ctx: AudioContext, boucles: [AudioBuffer, number][], coupe: number, place: boolean): Voix & { pan: StereoPannerNode } {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = coupe
  const pan = ctx.createStereoPanner()
  const gain = ctx.createGain()
  gain.gain.value = 0
  filtre.connect(pan).connect(gain).connect(sortieDe(ctx))
  if (!place) pan.pan.value = 0
  boucles.forEach(([b, niveau], k) => {
    const g = ctx.createGain()
    g.gain.value = niveau
    g.connect(filtre)
    boucleLumina(ctx, b, g, k * 1.7)
  })
  return { gain, filtre, pan, lumina: true }
}
/** Les tampons Lumina décodés, et la dernière variante jouée de chacun. */
const tamponsLumina = new Map<Son, AudioBuffer[]>()
const derniereLumina = new Map<Son, number>()
/** Charge les sons Lumina (décodés au rythme du contexte) ; un son qui manque reste le nôtre. */
function chargerLumina(): void {
  for (const [son, l] of Object.entries(SONS_LUMINA) as [Son, { fichiers: string[] }][]) {
    Promise.all(l.fichiers.map((f) => fetch(`${import.meta.env.BASE_URL}lumina/${f}?v=${encodeURIComponent(__BUILD_TIME__)}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))).then((a) => ZZFX.audioContext.decodeAudioData(a))))
      .then((bs) => tamponsLumina.set(son, bs))
      .catch(() => undefined)
  }
  const charger = (f: string): Promise<AudioBuffer> => fetch(`${import.meta.env.BASE_URL}lumina/${f}?v=${encodeURIComponent(__BUILD_TIME__)}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))).then((a) => ZZFX.audioContext.decodeAudioData(a))
  const noms = Object.keys(ARMES_LUMINA) as (keyof typeof ARMES_LUMINA)[]
  Promise.all(noms.map((k) => charger(ARMES_LUMINA[k])))
    .then((bs) => (armesLumina = Object.fromEntries(noms.map((k, i) => [k, bs[i]])) as Record<keyof typeof ARMES_LUMINA, AudioBuffer>))
    .catch(() => undefined)
  Promise.all([charger(TEMPETE_LUMINA.souffle), charger(TEMPETE_LUMINA.grondement)])
    .then(([souffle, grondement]) => (bouclesDeTempete = { souffle, grondement }))
    .catch(() => undefined)
  Promise.all([charger(PROPULSION_LUMINA.croisiere), charger(PROPULSION_LUMINA.pleine)])
    .then(([croisiere, pleine]) => (bouclesLumina = { croisiere, pleine }))
    .catch(() => undefined)
}
/** Le gain des sons composés (ZzFX joue les siens à 0,3) : leurs crêtes sont réglées pour lui, son par son. */
const VOLUME = 0.5

/** Les paramètres ZzFX : volume, hasard, fréquence, attaque, tenue, relâche, forme, courbe, glissé, glissé², saut, temps du saut, répétition, bruit, modulation, écrasement, écho, volume de tenue, déclin, trémolo, filtre. */
type Parametres = (number | undefined)[]

const SONS_ARCADE = {
  /** une roche éclate : un souffle grave et bruité */
  eclat: [0.5, 0.1, 110, 0, 0.05, 0.3, 4, 1, -5, , , , , 1.5],
  /** une pépite monte à bord : un tintement qui saute vers l'aigu */
  ramasse: [0.3, 0, 1200, 0, 0.02, 0.08, 1, 2, , , 300, 0.04],
  /** le canon : un coup sec qui descend */
  canon: [0.4, 0.05, 480, 0, 0.02, 0.09, 1, 1.5, -9, , , , , , , , , 0.6],
  /** la mitrailleuse : un claquement très court */
  rafale: [0.18, 0.05, 820, 0, 0.01, 0.04, 2, 1, -20],
  /** un missile part : un souffle qui monte */
  missiles: [0.35, 0.05, 180, 0.02, 0.1, 0.3, 4, 1, 10, , , , , 1],
  /** un obus touche le rival : un tac métallique */
  ennemiTouche: [0.25, 0.1, 300, 0, 0.01, 0.06, 2, 1, -15],
  /** le rival explose */
  ennemiDetruit: [0.8, 0.1, 80, 0.01, 0.1, 0.6, 4, 0.5, -2, , , , , 2],
  /** un trait du rival perce la coque */
  touche: [0.5, 0.1, 170, 0, 0.03, 0.18, 3, 2, -10, , , , , 1],
  /** le bouclier prend le coup : un ping vitré */
  bouclier: [0.35, 0.05, 640, 0, 0.05, 0.2, 0, 1, , , -200, 0.05],
  /** l'extraction : une montée claire */
  extrait: [0.5, 0, 300, 0.1, 0.3, 0.5, 0, 1, 5, , 400, 0.1, 0.1],
  /** la coque percée : un grondement long */
  perdu: [0.9, 0.1, 60, 0.02, 0.3, 1, 4, 0.5, -1, , , , , 2],
  // LES SONS DE LA BASE (Keko, 10/11 : « très juicy, un bon gamefeel ») — un retour à chaque geste
  /** un bouton : un tic sec et clair */
  clic: [0.22, 0, 950, 0, 0.008, 0.03, 1, 2, , , , , , , , , , 0.5],
  /** un onglet : un blip qui monte */
  onglet: [0.28, 0, 520, 0.005, 0.03, 0.08, 0, 1.5, 9],
  /** le retour, la fermeture : le même blip, qui descend */
  retour: [0.26, 0, 640, 0.005, 0.03, 0.08, 0, 1.5, -9],
  /** « PLUS » s'ouvre : un souffle court qui monte */
  ouvre: [0.22, 0, 300, 0.02, 0.04, 0.1, 0, 1, 14],
  /** un achat : la pièce qui saute, deux fois */
  achat: [0.45, 0, 880, 0, 0.05, 0.28, 1, 1.5, , , 440, 0.06, 0.12],
  /** une pièce équipée : un clac métallique et une montée */
  equipe: [0.5, 0.05, 180, 0, 0.03, 0.22, 3, 1.4, 5, , 300, 0.05],
  /** une vente : des pièces qui tintent */
  vente: [0.4, 0, 1400, 0, 0.03, 0.16, 1, 2, , , 700, 0.05, 0.07],
  /** un bouton éteint qu'on touche : un bourdon bas, battu */
  refus: [0.35, 0, 130, 0, 0.06, 0.12, 2, 1, , , , , 0.04],
  /** le décollage : un grondement qui monte */
  decolle: [0.7, 0.1, 70, 0.05, 0.45, 0.5, 4, 1, 5, , , , , 1.2],
} satisfies Partial<Record<Son, Parametres>>
/** La ligne ZzFX d'un son, s'il en avait une : les sons nés après le synthé (l'arrivée) n'en ont pas, et restent composés. */
function ancienDe(son: Son): Parametres | undefined {
  return ARCADE ? (SONS_ARCADE as Partial<Record<Son, Parametres>>)[son] : undefined
}

/**
 * LE CONTEXTE AU PLUS COURT (Keko : « encore un petit décalage, le son de collision arrive avec une petite latence ») :
 * ZzFX crée son contexte avec la latence par défaut ; on le remplace par un contexte qui demande la plus petite latence
 * que l'appareil accepte (`latencyHint: 0`, en secondes — le navigateur la borne à ce qu'il sait tenir).
 */
try {
  const court = new AudioContext({ latencyHint: 0 })
  const ancien = ZZFX.audioContext
  ZZFX.audioContext = court
  void ancien.close()
} catch {
  // on garde le contexte de ZzFX
}

/**
 * LES DEUX VOLUMES (Keko, 12/12 : « un bouton Paramètres où l'on peut changer sur un slider le volume des effets sonores et
 * de la musique indépendamment ») : chaque son se branche sur LA SORTIE DE SON CONTEXTE (`sortieDe`) — un gain, celui des
 * effets pour le contexte des bruitages, celui de la musique pour le sien —, que `reglerLesVolumes` règle (0 à 1).
 */
/** Le contexte de la musique (voir `ctxDeLaMusique`), déclaré ici : `sortieDe` le lit dès le premier son. */
let contexteDeLaMusique: AudioContext | null = null
let volumeDesEffets = 1
let volumeDeLaMusique = 1
const sorties = new Map<BaseAudioContext, GainNode>()
function sortieDe(ctx: BaseAudioContext): AudioNode {
  let g = sorties.get(ctx)
  if (g === undefined) {
    g = ctx.createGain()
    g.gain.value = ctx === contexteDeLaMusique && ctx !== ZZFX.audioContext ? volumeDeLaMusique : volumeDesEffets
    g.connect(ctx.destination)
    sorties.set(ctx, g)
  }
  return g
}
export function reglerLesVolumes(effets: number, musique: number): void {
  volumeDesEffets = Math.max(0, Math.min(1, effets))
  volumeDeLaMusique = Math.max(0, Math.min(1, musique))
  try {
    for (const [ctx, g] of sorties) g.gain.setTargetAtTime(ctx === contexteDeLaMusique && ctx !== ZZFX.audioContext ? volumeDeLaMusique : volumeDesEffets, ctx.currentTime, 0.03)
  } catch {
    // le volume suivra au prochain son
  }
}

/** La latence de sortie mesurée par le navigateur, en millisecondes (`&latence` l'affiche en vol). */
export function latenceMs(): number {
  try {
    const ctx = ZZFX.audioContext
    return Math.round(((ctx.baseLatency ?? 0) + ((ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0)) * 1000)
  } catch {
    return -1
  }
}
/**
 * LES TAMPONS PRÊTS (Keko : « une légère latence sur les sons ») : jouer ne fait que brancher une source sur un
 * tampon déjà calculé. Les sons composés coûtent plus cher qu'une ligne de ZzFX (jusqu'à 80 ms pour les plus longs,
 * sur le PC) : ils se calculent DANS UN WORKER, dès l'ouverture de la page, la base d'abord — le fil principal ne
 * fait que les ranger. Un son demandé avant d'être prêt se calcule sur place, une fois ; si le Worker manque, ils se
 * préparent un par un, entre deux images.
 */
const tampons = new Map<string, AudioBuffer>()
function ranger(son: Son, variante: number, g: Float32Array, d: Float32Array): AudioBuffer {
  const ctx = ZZFX.audioContext
  const b = ctx.createBuffer(2, g.length, ctx.sampleRate)
  b.getChannelData(0).set(g)
  b.getChannelData(1).set(d)
  tampons.set(`${son}:${variante}`, b)
  return b
}
function tampon(son: Son, variante: number): AudioBuffer {
  const pret = tampons.get(`${son}:${variante}`)
  if (pret !== undefined) return pret
  const ancien = ancienDe(son)
  if (ancien !== undefined) {
    const echantillons = ZZFX.buildSamples(...ancien) as number[]
    const b = ZZFX.audioContext.createBuffer(1, echantillons.length, ZZFX.sampleRate)
    b.getChannelData(0).set(echantillons)
    tampons.set(`${son}:${variante}`, b)
    return b
  }
  const { g, d } = synthetiser(son, ZZFX.audioContext.sampleRate, variante)
  return ranger(son, variante, g, d)
}
/** Sans Worker : un son par tour de boucle, pour ne jamais tenir le fil plus que le temps d'un son. */
function preparerUnParUn(): void {
  const reste = NOMS_DES_SONS.flatMap((son) => Array.from({ length: variantesDe(son) }, (_, v) => [son, v] as const)).filter(([son, v]) => !tampons.has(`${son}:${v}`))
  if (reste.length === 0) return
  try {
    tampon(...reste[0])
  } catch {
    return
  }
  setTimeout(preparerUnParUn, 30)
}
if (!ARCADE) {
  try {
    const travailleur = new Worker(new URL('./synthe.worker.ts', import.meta.url), { type: 'module' })
    travailleur.onmessage = (e: MessageEvent<{ son: Son; variante: number; g: Float32Array; d: Float32Array }>): void => {
      try {
        if (!tampons.has(`${e.data.son}:${e.data.variante}`)) ranger(e.data.son, e.data.variante, e.data.g, e.data.d)
      } catch {
        // ce son se calculera à sa première lecture
      }
    }
    travailleur.onerror = preparerUnParUn
    travailleur.postMessage({ sr: ZZFX.audioContext.sampleRate })
  } catch {
    preparerUnParUn()
  }
}
/**
 * LES SONS NOUVEAUX, FAITS AVEC LUMINA (Keko, 04/12 : « tous les nouveaux sons qu'on crée à partir de maintenant ») —
 * toujours chargés, pas derrière `&sons=lumina` : LA MONTÉE DE LA RÉANIMATION (05/12, notre recette
 * `scripts/lumina/reanimation-montee.ts`, 4 s, calée sur `retour.charge`). Un fichier qui manque se tait.
 */
// (… ET LA COUPE DE LA SCIE — Keko, 08/12 : « un petit bruit de coupure quand la scie coupe les ennemis » : le « Brushed
// metal whip cut » du catalogue de Lumina, un coup de métal sec de 0,12 s, ses trois prises jouées tour à tour)
const NOUVEAUX_LUMINA = {
  reanimation: { fichiers: ['reanimation-montee.wav'], gain: 0.9 },
  // (… MOINS AIGU — Keko, 08/12 : « un peu criard » : sous un passe-bas à 2 200 Hz, un peu moins fort)
  coupeDeScie: { fichiers: ['scie-coupe-01.wav', 'scie-coupe-02.wav', 'scie-coupe-03.wav'], gain: 0.4, passeBas: 2200 },
  // (… ET L'ASPIRATION DE L'IMPLOSION — Keko, 08/12 : « fais le son d'implosion » : notre recette
  // `scripts/lumina/implosion-aspiration.ts`, 0,3 s, un souffle à l'envers qui enfle et s'arrête net quand l'obus explose)
  implosion: { fichiers: ['implosion-aspiration.wav'], gain: 0.55 },
  // (… ET LE DÉPLOIEMENT D'UNE TOURELLE — Keko, 09/12 : « un truc un petit peu plus mécanique ; là, ça fait juste un petit
  // clic » : notre recette `scripts/lumina/tourelle-deploiement.ts`, 0,8 s — le choc au sol, un servo en cinq pas sous un
  // cliquet, deux clacs de verrouillage, un petit bip ; trois prises, jouées tour à tour)
  deploiement: { fichiers: ['tourelle-deploiement-01.wav', 'tourelle-deploiement-02.wav', 'tourelle-deploiement-03.wav'], gain: 0.5 },
  // (… ET L'ANNONCE D'UN ÉVÉNEMENT, ET CELLE D'UN GRAND — Keko, 11/12 : « un son bien fait pour les événements, un autre pour
  // boss et mini-boss, deux sons différents » : nos recettes `scripts/lumina/annonce-evenement.ts` — un coup sourd, deux
  // cloches à la quinte, un scintillement, 1,8 s — et `annonce-grand.ts` — un impact profond, un cuivre grave dissonant qui
  // enfle, un grondement, 2,6 s)
  // (UN PEU MOINS FORTS — Keko, 11/12 : d'abord 0,8 et 0,9)
  annonceEvenement: { fichiers: ['annonce-evenement.wav'], gain: 0.55 },
  annonceGrand: { fichiers: ['annonce-grand.wav'], gain: 0.6 },
  // (… ET LES SONS DES GRANDS — Keko, 11/12 : « rework les sons des mini-boss et du boss avec Lumina, des sons pour leurs
  // attaques, et le cri du boss quand il spawn, sur la durée » : nos recettes `scripts/lumina/grand-*.ts`, `spectre-*.ts`,
  // `leviathan-cri.ts`, sur les briques de `grands.ts` — une gorge de bête, un souffle, un impact)
  grandPrepareCharge: { fichiers: ['grand-prepare-charge.wav'], gain: 0.55 },
  grandPrepareTir: { fichiers: ['grand-prepare-tir.wav'], gain: 0.5 },
  grandCharge: { fichiers: ['grand-charge.wav'], gain: 0.6 },
  // (… UNE CHARGE À CHACUN — Keko, 12/12 : `grandCharge` n'est plus joué, gardé pour comparer)
  colosseCharge: { fichiers: ['colosse-charge.wav'], gain: 0.6 },
  leviathanCharge: { fichiers: ['leviathan-charge.wav'], gain: 0.65 },
  leviathanBoulet: { fichiers: ['leviathan-boulet.wav'], gain: 0.75 },
  // (… LE COLOSSE RETOMBE DE SON BOND — Keko, 12/12)
  colosseAtterrit: { fichiers: ['colosse-atterrit.wav'], gain: 0.75 },
  grandSalve: { fichiers: ['grand-salve.wav'], gain: 0.55 },
  spectreRayon: { fichiers: ['spectre-rayon.wav'], gain: 0.6 },
  // (… ET SON GRAND RAYON, à part — Keko, 11/12 : « pas le même bruit que les trois petits »)
  spectreGrandRayon: { fichiers: ['spectre-grand-rayon.wav'], gain: 0.65 },
  // (… ET LE SOUFFLE DU LÉVIATHAN, son rayon — Keko, 12/12 : « les lasers des grands un peu mous… plus percutant »)
  leviathanSouffle: { fichiers: ['leviathan-souffle.wav'], gain: 0.7 },
  spectreTeleport: { fichiers: ['spectre-teleport.wav'], gain: 0.55 },
  leviathanCri: { fichiers: ['leviathan-cri.wav'], gain: 0.7 },
  // (… ET SON CRI DE DOULEUR, un anneau détruit — Keko, 17/12 : « un petit cri » : `scripts/lumina/leviathan-blesse.ts`, 1,1 s)
  leviathanBlesse: { fichiers: ['leviathan-blesse.wav'], gain: 0.6 },
  grandMort: { fichiers: ['grand-mort.wav'], gain: 0.7 },
  // (… ET LE COFFRE QUI S'OUVRE, LA PUCE PRISE — Keko, 12/12 : nos recettes `scripts/lumina/coffre-ouverture.ts`, calée sur
  // l'animation du coffre, 3,5 s, et `puce-prise.ts`, un arpège numérique qui monte, 0,8 s)
  coffreOuverture: { fichiers: ['coffre-ouverture.wav'], gain: 0.7 },
  pucePrise: { fichiers: ['puce-prise.wav'], gain: 0.65 },
  // (… ET LA VICTOIRE — Keko, 14/12 : « un son différent pour la victoire » : `scripts/lumina/victoire.ts`, une montée de
  // cuivres, la timbale et l'accord de do majeur à la frappe du titre, 2,8 s)
  victoire: { fichiers: ['victoire.wav'], gain: 0.7 },
} as Record<'coffreOuverture' | 'pucePrise' | 'victoire' | 'reanimation' | 'coupeDeScie' | 'implosion' | 'deploiement' | 'annonceEvenement' | 'annonceGrand' | 'grandPrepareCharge' | 'grandPrepareTir' | 'grandCharge' | 'colosseCharge' | 'leviathanCharge' | 'leviathanBoulet' | 'colosseAtterrit' | 'grandSalve' | 'spectreRayon' | 'spectreGrandRayon' | 'leviathanSouffle' | 'spectreTeleport' | 'leviathanCri' | 'leviathanBlesse' | 'grandMort', { fichiers: string[]; gain: number; /** Un passe-bas à la lecture (Hz). */ passeBas?: number }>
const nouveauxLumina = new Map<keyof typeof NOUVEAUX_LUMINA, AudioBuffer[]>()
const prisesJouees = new Map<keyof typeof NOUVEAUX_LUMINA, number>()
try {
  for (const [nom, l] of Object.entries(NOUVEAUX_LUMINA) as [keyof typeof NOUVEAUX_LUMINA, { fichiers: string[] }][])
    l.fichiers.forEach((fichier, k) =>
      fetch(`${import.meta.env.BASE_URL}lumina/${fichier}?v=${encodeURIComponent(__BUILD_TIME__)}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(fichier))))
        .then((a) => ZZFX.audioContext.decodeAudioData(a))
        .then((b) => {
          const l2 = nouveauxLumina.get(nom) ?? []
          l2[k] = b
          nouveauxLumina.set(nom, l2)
        })
        .catch(() => undefined),
    )
} catch {
  // ces sons se taisent
}
/** Joue un son nouveau de Lumina (voir `NOUVEAUX_LUMINA`), d'un coup, à `volume` (0 à 1). */
/** (`depuis` : le son part de tant de secondes dans son fichier — le coffre, dont l'animation saute son début.) */
export function jouerUnNouveau(nom: keyof typeof NOUVEAUX_LUMINA, volume = 1, depuis = 0): void {
  try {
    // (plusieurs prises : jouées tour à tour)
    const prises = (nouveauxLumina.get(nom) ?? []).filter((x) => x !== undefined)
    const n = prisesJouees.get(nom) ?? 0
    prisesJouees.set(nom, n + 1)
    const b = prises.length === 0 ? undefined : prises[n % prises.length]
    const ctx = ZZFX.audioContext
    if (b === undefined || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = b
    const gain = ctx.createGain()
    gain.gain.value = NOUVEAUX_LUMINA[nom].gain * volume
    const pb = NOUVEAUX_LUMINA[nom].passeBas
    if (pb !== undefined) {
      const filtre = ctx.createBiquadFilter()
      filtre.type = 'lowpass'
      filtre.frequency.value = pb
      filtre.Q.value = 0.5
      source.connect(filtre).connect(gain).connect(sortieDe(ctx))
    } else source.connect(gain).connect(sortieDe(ctx))
    source.start(0, Math.min(depuis, Math.max(0, b.duration - 0.01)))
  } catch {
    // un son raté ne casse rien
  }
}

/**
 * LA MUSIQUE (Keko, 12/12 — voir `musique.ts`) : les deux morceaux, l'accueil puis le hangar, calculés dans un Worker dès la
 * première demande — avant même que l'écran s'allume ; la page dit à chaque image lequel elle veut (`laMusique`), et l'un
 * passe à l'autre en fondu : celui qui part s'efface en 0,8 s, le hangar monte en 2,5 s, l'accueil part net, sur son temps.
 */
// (LE HANGAR : 0,32 → 0,22 → 0,14 — Keko : « le volume un peu fort », puis « encore un poil trop forte » ; sans le carillon,
// la crête qui faisait la normalisation, le morceau remontait de 25 % ; L'ACCUEIL un peu plus présent, il est fait pour taper)
// (L'ACCUEIL 0,18 → 0,15 quand sa caisse claire, qui faisait la crête, a baissé : le reste remontait de 18 %)
// (LA PARTIE un peu sous l'accueil : elle passe sous les bruitages du combat)
const VOLUMES_DE_LA_MUSIQUE: Record<Morceau, number> = { hangar: 0.14, accueil: 0.15, ...Object.fromEntries(CHANSONS_DE_LA_PARTIE.map((c) => [c, 0.12])) } as Record<Morceau, number>
const morceaux = new Map<Morceau, AudioBuffer>()
/**
 * SON PROPRE CONTEXTE, RÉGLÉ POUR LA LECTURE (Keko, 12/12 : « toujours des crépitements, comme une enceinte assez moche ») :
 * celui des bruitages demande la latence la plus courte (voir plus haut) — sa marge est si mince qu'une image lourde du
 * hangar le laisse sans échantillons un instant, un craquement ; sur un bruitage court, rien ne s'entend, sur une musique
 * continue, si. La musique n'a pas besoin de répondre au doigt : `playback`, la plus grande marge.
 */
function ctxDeLaMusique(): AudioContext {
  if (contexteDeLaMusique === null) {
    try {
      contexteDeLaMusique = new AudioContext({ latencyHint: 'playback' })
    } catch {
      contexteDeLaMusique = ZZFX.audioContext
    }
  }
  return contexteDeLaMusique
}
/** La latence de sortie d'un contexte (s), ce que le navigateur en dit. */
const latenceDe = (c: AudioContext): number => (c.baseLatency ?? 0) + (c.outputLatency ?? 0)
let musiqueDemandee = false
let musiqueJoue: { nom: Morceau; source: AudioBufferSourceNode; gain: GainNode } | null = null
/**
 * Le morceau voulu (`null` : le silence) ; `dans` : il part dans tant de secondes (son premier temps sur un geste) ;
 * `fondu` : celui qui part s'efface en tant de secondes.
 */
/**
 * LES MORCEAUX SE CALCULENT À LA DEMANDE, UN À LA FOIS (Keko, 12/12 : cinq chansons de partie — voir `musique.ts`), dans un
 * Worker qui reste : l'accueil et le hangar d'abord ; une chanson quand la page la prépare (`preparerLaMusique`). Seuls le
 * morceau qui joue et ceux qu'on garde (`garderLaMusique`) restent en mémoire.
 */
const demandes = new Set<Morceau>()
let travailleurDeLaMusique: Worker | null = null
function demanderUnMorceau(nom: Morceau): void {
  if (morceaux.has(nom) || demandes.has(nom)) return
  try {
    const ctx = ctxDeLaMusique()
    if (travailleurDeLaMusique === null) {
      travailleurDeLaMusique = new Worker(new URL('./musique.worker.ts', import.meta.url), { type: 'module' })
      travailleurDeLaMusique.onmessage = (e: MessageEvent<{ nom: Morceau; g: Float32Array; d: Float32Array }>): void => {
        demandes.delete(e.data.nom)
        try {
          const b = ctx.createBuffer(2, e.data.g.length, FREQUENCE_DE_LA_MUSIQUE)
          b.copyToChannel(e.data.g as Float32Array<ArrayBuffer>, 0)
          b.copyToChannel(e.data.d as Float32Array<ArrayBuffer>, 1)
          morceaux.set(e.data.nom, b)
        } catch {
          // ce morceau se tait
        }
      }
    }
    demandes.add(nom)
    travailleurDeLaMusique.postMessage({ sr: FREQUENCE_DE_LA_MUSIQUE, nom })
  } catch {
    // la musique se tait
  }
}
/** Fait calculer ces morceaux d'avance (s'ils ne le sont pas). */
export function preparerLaMusique(...noms: Morceau[]): void {
  for (const nom of noms) demanderUnMorceau(nom)
}
/** Oublie les chansons de la partie qui ne sont ni celle qui joue, ni dans `garder` (leurs tampons pèsent ~15 Mo chacun). */
export function garderLaMusique(garder: Morceau[]): void {
  for (const nom of CHANSONS_DE_LA_PARTIE) if (!garder.includes(nom) && musiqueJoue?.nom !== nom) morceaux.delete(nom)
}
export function laMusique(nom: Morceau | null, dans = 0, fondu = 0.8): void {
  try {
    const ctx = ctxDeLaMusique()
    if (!musiqueDemandee) {
      musiqueDemandee = true
      demanderUnMorceau('accueil')
      demanderUnMorceau('hangar')
    }
    if (nom !== null) demanderUnMorceau(nom)
    if (musiqueJoue !== null && musiqueJoue.nom !== nom) {
      const { source, gain } = musiqueJoue
      musiqueJoue = null
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fondu)
      source.stop(ctx.currentTime + fondu + 0.1)
    }
    const b = nom === null ? undefined : morceaux.get(nom)
    // (le contexte des bruitages tourne : le geste a eu lieu, celui de la musique peut repartir)
    if (ctx.state !== 'running' && ZZFX.audioContext.state === 'running') void ctx.resume()
    if (nom !== null && musiqueJoue === null && b !== undefined && ctx.state === 'running') {
      const source = ctx.createBufferSource()
      source.buffer = b
      source.loop = true
      const gain = ctx.createGain()
      // (sa marge plus grande retarde le son : le départ est avancé d'autant, le premier temps reste sur la frappe)
      const depart = ctx.currentTime + Math.max(0, dans - Math.max(0, latenceDe(ctx) - latenceDe(ZZFX.audioContext)))
      // (le hangar monte en 2,5 s, une chanson de la partie aussi — elle répond au fondu de la précédente ; l'accueil part net,
      // sur son temps)
      const montee = nom === 'accueil' ? 0 : 2.5
      if (montee > 0) {
        gain.gain.setValueAtTime(0, ctx.currentTime)
        gain.gain.linearRampToValueAtTime(VOLUMES_DE_LA_MUSIQUE[nom], ctx.currentTime + montee)
      } else gain.gain.value = VOLUMES_DE_LA_MUSIQUE[nom]
      source.connect(gain).connect(sortieDe(ctx))
      source.start(depart)
      musiqueJoue = { nom, source, gain }
    }
  } catch {
    // la musique se tait, le jeu continue
  }
}

let prepares = false
if (LUMINA) {
  try {
    chargerLumina()
  } catch {
    // nos sons restent
  }
}

/** Réveille le contexte audio : à appeler dans un geste (le navigateur n'en joue pas avant). */
export function reveiller(): void {
  try {
    if (ZZFX.audioContext.state !== 'running') void ZZFX.audioContext.resume()
    if (contexteDeLaMusique !== null && contexteDeLaMusique.state !== 'running') void contexteDeLaMusique.resume()
    // les sons de ZzFX : tous les tampons d'un coup, au premier geste (quelques millisecondes)
    if (ARCADE && !prepares) {
      prepares = true
      for (const son of NOMS_DES_SONS) tampon(son, 0)
    }
  } catch {
    // sans audio, on joue en silence
  }
}

/**
 * LES VARIANTES : un son très répété (la pépite, la mitrailleuse) a plusieurs tampons, joués à la suite (la pépite, au hasard depuis le 14/12 — voir `HASARD`) ; d'abord la pépite
 * monte d'un cran à chaque prise et repart du bas après un silence. (Pas de `playbackRate` : l'appareil de Keko ne
 * sait pas piloter la vitesse de lecture.)
 */
const tours = new Map<Son, { v: number; t: number }>()
/** (… LA PÉPITE NE MONTE PLUS, ELLE TIRE SA VARIANTE AU HASARD, jamais la même deux fois de suite — Keko, 14/12 : « au lieu d'augmenter le pitch à chaque ramassage, randomiser un peu le pitch ») */
const HASARD: ReadonlySet<Son> = new Set<Son>(['ramasse'])
function varianteSuivante(son: Son, t: number): number {
  const n = ARCADE ? 1 : variantesDe(son)
  if (n === 1) return 0
  if (HASARD.has(son)) {
    const avant = tours.get(son)?.v ?? -1
    let v = Math.floor(Math.random() * n)
    if (v === avant) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n
    tours.set(son, { v, t })
    return v
  }
  const dernier = tours.get(son)
  const v = dernier === undefined || t - dernier.t > 1.2 ? 0 : (dernier.v + 1) % n
  tours.set(son, { v, t })
  return v
}

/** À cette distance du vaisseau, un son ne s'entend plus (unités du monde : un peu plus que la demi-hauteur de l'écran). */
const PORTEE = 320

/**
 * Joue un son (rien si le contexte dort encore). LE SON DANS L'ESPACE (Keko : « j'entends l'ennemi détruire des
 * rochers comme si j'étais à côté ») : passé `ou`, l'écart au vaisseau, le volume tombe avec la distance (au carré,
 * muet à `PORTEE`) et le son glisse à gauche ou à droite selon l'écart horizontal. `dans` : le son part dans tant de
 * secondes, sur l'horloge audio (pour tomber sur une image qui n'est pas encore là). `variante` : celle-là, pas la suivante
 * (un son à paliers — voir `laserCoherent`).
 */
/** Combien de ces sons peuvent sonner ensemble (voir `jouer`) ; un son absent n'a pas de limite. *Chiffre de moi.* */
const VOIX_MAX: Partial<Record<Son, number>> = { ramasse: 4 }
/** La fin de chaque voix en cours de ces sons, sur l'horloge audio. */
const enCours: Partial<Record<Son, number[]>> = {}
export function jouer(son: Son, ou?: { dx: number; dy: number }, dans = 0, variante?: number): void {
  try {
    // LE SON DU GESTE QUI RÉVEILLE (Keko : « je clique sur l'écran d'accueil, puis sur Décoller, et je n'ai aucun son
    // au décollage ») : `resume()` ne rend le contexte que quelques millisecondes plus tard — le son demandé dans le
    // même geste trouvait le contexte endormi et se taisait. Il ATTEND maintenant le réveil, et part s'il arrive dans
    // les 400 ms (au-delà, le geste est passé : on ne lâche pas une salve de vieux sons au premier réveil venu).
    if (ZZFX.audioContext.state !== 'running') {
      const demande = performance.now()
      void ZZFX.audioContext.resume().then(() => {
        if (performance.now() - demande < 400 && ZZFX.audioContext.state === 'running') jouer(son, ou, dans, variante)
      }).catch(() => undefined)
      return
    }
    let volume = 1
    let pan = 0
    if (ou !== undefined) {
      const d = Math.hypot(ou.dx, ou.dy)
      if (d >= PORTEE) return
      volume = (1 - d / PORTEE) ** 2
      pan = Math.max(-1, Math.min(1, ou.dx / 160))
    }
    const ctx = ZZFX.audioContext
    // (PAS PLUS DE `VOIX_MAX` À LA FOIS — Keko, 03/12 : « quand je prends un aimant, l'accumulation du son de ramassage
    // des cristaux va trop fort » : au-delà, le son se tait)
    const max = VOIX_MAX[son]
    const fins = max === undefined ? undefined : (enCours[son] ??= []).filter((f) => f > ctx.currentTime)
    if (fins !== undefined && fins.length >= (max ?? Infinity)) return
    const source = ctx.createBufferSource()
    // (UN SON LUMINA, s'il est chargé — voir `LUMINA` : une variante au hasard, jamais la même deux fois de suite)
    const lu = tamponsLumina.get(son)
    let gainLumina = 1
    if (lu !== undefined && lu.length > 0) {
      const avant = derniereLumina.get(son) ?? -1
      let k = Math.floor(Math.random() * lu.length)
      if (lu.length > 1 && k === avant) k = (k + 1) % lu.length
      derniereLumina.set(son, k)
      source.buffer = lu[k]
      gainLumina = SONS_LUMINA[son]?.gain ?? 1
    } else source.buffer = tampon(son, variante ?? varianteSuivante(son, ctx.currentTime))
    if (fins !== undefined) enCours[son] = [...fins, ctx.currentTime + dans + source.buffer.duration]
    const gain = ctx.createGain()
    gain.gain.value = (ancienDe(son) === undefined ? VOLUME : ZZFX.volume) * volume * gainLumina
    source.connect(new StereoPannerNode(ctx, { pan })).connect(gain).connect(sortieDe(ctx))
    source.start(ctx.currentTime + dans)
  } catch {
    // un son raté ne casse rien
  }
}

/**
 * LES SONS CONTINUS (Keko : « un son pour la foreuse, et un bruit de propulsion quand on avance ») : deux voix qui
 * tournent en permanence, muettes, dont on règle le volume à chaque image — LE PROPULSEUR, un souffle (du bruit
 * filtré bas, qui s'ouvre et monte avec la poussée), LA FOREUSE, un bourdon (voir `voixDeForage`). Elles naissent au premier réglage après le réveil du contexte ; le volume
 * glisse (`setTargetAtTime`) pour ne jamais claquer. Et LA CHARGE de l'extraction (voir `voixDeCharge`), et LE LANCE-FLAMMES (voir `voixDeFlamme`).
 */
type Voix = { gain: GainNode; filtre?: BiquadFilterNode; notes?: OscillatorNode[]; lfo?: OscillatorNode; /** Une voix faite d'une boucle Lumina (voir `LUMINA`). */ lumina?: boolean; /** LA PROPULSION LUMINA : ses deux couches, la croisière et le plein régime (voir `PROPULSION_LUMINA`). */ couches?: [GainNode, GainNode] }
/**
 * LA VOIX DU PROPULSEUR, SELON LE VAISSEAU (Keko, 16/11 : « au Léviathan et à la Vouivre, un son plus biologique et gazeux
 * en déplacement ; le Néant, un son plus science-fiction, vibrant, très grave, un peu dimensionnel ») : le SOUFFLE de
 * toujours ; la BÊTE, un gargouillis de gaz ; le NÉANT, un bourdon grave qui bat. Une voix par genre, née au besoin ;
 * celles des autres genres se taisent.
 */
export type GenreDePropulsion = 'souffle' | 'bete' | 'nage' | 'neant' | 'ethere'
const propulsions = new Map<GenreDePropulsion, Voix>()
let propulsion: Voix | null = null
let forage: Voix | null = null
let charge: (Voix & { notes: OscillatorNode[]; lfo: OscillatorNode }) | null = null
let chargeMuette = true
let flamme: Voix | null = null
let bourdon: Voix | null = null
let laser: (Voix & { pan: StereoPannerNode }) | null = null
let laserVert: (Voix & { pan: StereoPannerNode }) | null = null
let souffle: (Voix & { pan: StereoPannerNode }) | null = null
/** Au-delà, la roche d'une tempête ne s'entend plus (voir `voixDuSouffle`). */
const PORTEE_DU_SOUFFLE = 380
/**
 * LE SOUFFLE D'UNE TEMPÊTE D'ASTÉROÏDES (Keko, 29/11 : « un son woosh à la position des astéroïdes, en 3D », puis « je
 * voulais un son woosh continu ») : un bruit qui file, en continu, porté par la roche la plus proche — d'autant plus fort
 * et plus aigu qu'elle est près, placé à gauche ou à droite d'où elle est ; il se tait sans roche. (D'abord un souffle
 * ponctuel à son passage.)
 */
/** LE SOUFFLE LUMINA (voir `TEMPETE_LUMINA`) : ses deux couches — le souffle sous un passe-bas, le grondement à part —, placées ensemble. */
function voixDuSouffleLumina(ctx: AudioContext, b: { souffle: AudioBuffer; grondement: AudioBuffer }): Voix & { pan: StereoPannerNode } {
  const pan = ctx.createStereoPanner()
  const gain = ctx.createGain()
  gain.gain.value = 1
  pan.connect(gain).connect(sortieDe(ctx))
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 1500
  const boucle = (tampon: AudioBuffer, depart: number): AudioBufferSourceNode => {
    const s = ctx.createBufferSource()
    s.buffer = tampon
    s.loop = true
    s.start(0, depart)
    return s
  }
  const gs = ctx.createGain()
  gs.gain.value = 0
  boucle(b.souffle, 0).connect(filtre).connect(gs).connect(pan)
  const gg = ctx.createGain()
  gg.gain.value = 0
  boucle(b.grondement, 2.1).connect(gg).connect(pan)
  return { gain, filtre, pan, lumina: true, couches: [gs, gg] }
}
function voixDuSouffle(ctx: AudioContext): Voix & { pan: StereoPannerNode } {
  const n = ctx.sampleRate
  const b = ctx.createBuffer(1, n, n)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const bruit = ctx.createBufferSource()
  bruit.buffer = b
  bruit.loop = true
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'bandpass'
  filtre.frequency.value = 600
  filtre.Q.value = 0.8
  const pan = ctx.createStereoPanner()
  const gain = ctx.createGain()
  gain.gain.value = 0
  bruit.connect(filtre).connect(pan).connect(gain).connect(sortieDe(ctx))
  bruit.start()
  return { gain, filtre, pan }
}

/**
 * LE RAYON DE LA BALISE LASER QUI BRÛLE, UNE VOIX CONTINUE (Keko, 23/11 : « trop percutant, plein de petites
 * percussions ; il faudrait plutôt un son un peu continu qui évoque un laser électrique » — c'était un son court, rejoué
 * toutes les 0,11 s ; voir `Arme.lien`) : deux dents de scie graves à la quinte (98 et 147 Hz, un peu désaccordées, qui
 * battent), une carrée à l'octave, à peine, dans un passe-bande vers 900 Hz ; dessus, un grésillement — du bruit en
 * boucle, passe-bande vers 1 800 Hz — ; le tout tremble à 33 Hz, électrique. Il ne sonne que tant que le rayon brûle
 * quelque chose : il monte en 30 ms, retombe en 100 ; placé et éloigné comme les sons ponctuels.
 */
// (… ET CELLE DU LASER CONCENTRÉ DU CANON — Keko, 23/11 : « rajouter un son quand le laser est actif » : la même voix,
// une quinte plus haut et plus claire — `base`, `clair` —, pour distinguer le rayon vert du rouge)
function voixDuLaser(ctx: AudioContext, base = 98, clair = 900): Voix & { pan: StereoPannerNode } {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'bandpass'
  filtre.frequency.value = clair
  filtre.Q.value = 0.9
  const tremolo = ctx.createGain()
  tremolo.gain.value = 0.8
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 33
  const profondeur = ctx.createGain()
  profondeur.gain.value = 0.2
  lfo.connect(profondeur).connect(tremolo.gain)
  for (const [type, f, cents, v] of [['sawtooth', base, 0, 0.5], ['sawtooth', base * 1.5, 6, 0.4], ['square', base * 2, -4, 0.12]] as const) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = f
    o.detune.value = cents
    const g = ctx.createGain()
    g.gain.value = v
    o.connect(g).connect(filtre)
    o.start()
  }
  const n = ctx.sampleRate
  const b = ctx.createBuffer(1, n, n)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const bruit = ctx.createBufferSource()
  bruit.buffer = b
  bruit.loop = true
  const grain = ctx.createBiquadFilter()
  grain.type = 'bandpass'
  grain.frequency.value = 1800
  grain.Q.value = 1.5
  const gBruit = ctx.createGain()
  gBruit.gain.value = 0.25
  bruit.connect(grain).connect(gBruit).connect(tremolo)
  bruit.start()
  // (… ET DE TRÈS LÉGERS CRÉPITEMENTS — Keko, 23/11 : comme ceux du lance-flammes, plus rares et plus discrets : une seconde
  // de petits claquements semés au hasard, en boucle, passe-haut, sous le bourdon)
  const cb = ctx.createBuffer(1, n, n)
  const c = cb.getChannelData(0)
  for (let k = 0; k < 35; k++) {
    const at = Math.floor(Math.random() * (n - 300))
    const fort = 0.3 + 0.7 * Math.random()
    for (let i = 0; i < 200; i++) c[at + i] += (Math.random() * 2 - 1) * fort * Math.exp(-i / 35)
  }
  const crepite = ctx.createBufferSource()
  crepite.buffer = cb
  crepite.loop = true
  const aigu = ctx.createBiquadFilter()
  aigu.type = 'highpass'
  aigu.frequency.value = 2200
  const gCrepite = ctx.createGain()
  gCrepite.gain.value = 0.22
  crepite.start()
  const gain = ctx.createGain()
  gain.gain.value = 0
  const pan = new StereoPannerNode(ctx, { pan: 0 })
  crepite.connect(aigu).connect(gCrepite).connect(gain)
  filtre.connect(tremolo).connect(gain).connect(pan).connect(sortieDe(ctx))
  lfo.start()
  return { gain, filtre, lfo, pan }
}

/**
 * LA NUÉE, UN BOURDONNEMENT CONTINU (Keko, 20/11 : « change le bruit de l'essaim, c'est un peu bizarre ; pas un son par
 * à-coups : un genre de bourdonnement léger mais continu, qui s'intensifie un petit peu quand l'essaim attaque » — c'était
 * le grincement de la morsure, rejoué à chaque morsure) : cinq ailes, des dents de scie entre 180 et 236 Hz qui ne
 * s'accordent jamais (elles battent entre elles), chacune tremblant de quelques hertz à son rythme ; un passe-bande vers
 * 900 Hz qui en garde le froissement ; un battement d'ailes à 24 Hz, à peine. Au repos, à peine audible ; quand l'essaim
 * mord, plus fort (0,075 puis 0,09 — Keko, 20/11 : « monte très légèrement le bruit de l'essaim quand il attaque »), plus
 * haut, plus clair ; il grossit un peu avec l'essaim.
 */
const AILES_DE_LA_NUEE = [180, 191, 203, 219, 236]
function voixDeLaNuee(ctx: AudioContext): Voix {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'bandpass'
  filtre.frequency.value = 900
  filtre.Q.value = 0.8
  const battement = ctx.createGain()
  battement.gain.value = 0.85
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 24
  const profondeur = ctx.createGain()
  profondeur.gain.value = 0.15
  lfo.connect(profondeur).connect(battement.gain)
  const gain = ctx.createGain()
  gain.gain.value = 0
  const notes = AILES_DE_LA_NUEE.map((f, k) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    // (chaque aile tremble à son rythme : quelques hertz, 5 à 9 fois par seconde)
    const vib = ctx.createOscillator()
    vib.frequency.value = 5 + k
    const ampleur = ctx.createGain()
    ampleur.gain.value = 3 + k
    vib.connect(ampleur).connect(o.frequency)
    vib.start()
    const g = ctx.createGain()
    g.gain.value = 0.2
    o.connect(g).connect(filtre)
    o.start()
    ;(o as OscillatorNode & { rapport?: number }).rapport = f / AILES_DE_LA_NUEE[0]
    return o
  })
  filtre.connect(battement).connect(gain).connect(sortieDe(ctx))
  lfo.start()
  return { gain, filtre, notes, lfo }
}

/**
 * LE LANCE-FLAMMES, UNE VOIX CONTINUE (Keko, 15/11 : « le bruit est un peu bizarre, il faudrait un bruit continu, là on
 * dirait un bruit par à-coups » — c'était un son court, rejoué) : un SOUFFLE grave (du bruit en boucle, passe-bas
 * ~700 Hz, qui flotte un peu) et, dessus, un CRÉPITEMENT (une seconde de petits claquements semés au hasard, en
 * boucle, passe-haut) ; le volume monte vite quand il crache, retombe un peu moins vite.
 */
function voixDeFlamme(ctx: AudioContext): Voix {
  const n = ctx.sampleRate
  const b = ctx.createBuffer(1, n, n)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const souffle = ctx.createBufferSource()
  souffle.buffer = b
  souffle.loop = true
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 700
  filtre.Q.value = 0.8
  // (il flotte : une ondulation lente du passe-bas)
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 7
  const profondeur = ctx.createGain()
  profondeur.gain.value = 160
  lfo.connect(profondeur).connect(filtre.frequency)
  const cb = ctx.createBuffer(1, n, n)
  const c = cb.getChannelData(0)
  for (let k = 0; k < 90; k++) {
    const at = Math.floor(Math.random() * (n - 400))
    const fort = 0.3 + 0.7 * Math.random()
    for (let i = 0; i < 300; i++) c[at + i] += (Math.random() * 2 - 1) * fort * Math.exp(-i / 50)
  }
  const crepite = ctx.createBufferSource()
  crepite.buffer = cb
  crepite.loop = true
  const aigu = ctx.createBiquadFilter()
  aigu.type = 'highpass'
  aigu.frequency.value = 1800
  const gCrepite = ctx.createGain()
  gCrepite.gain.value = 0.5
  const gain = ctx.createGain()
  gain.gain.value = 0
  souffle.connect(filtre).connect(gain)
  crepite.connect(aigu).connect(gCrepite).connect(gain)
  gain.connect(sortieDe(ctx))
  souffle.start()
  crepite.start()
  lfo.start()
  return { gain, filtre }
}

/**
 * LA BÊTE : un FOND DE GAZ continu — du bruit dans un passe-bande qui ondule doucement (3,7 et 1,3 Hz), sans à-coups, et un
 * peu de bruit grave —, et par-dessus, semées par `regler`, DE PETITES BULLES (voir `bulle`) : celles de son décollage, en
 * plus discret, en continu. (Le volume était d'abord HACHÉ à 9 Hz — Keko, 16/11 : « un bruit par à-coups, au lieu de
 * quelque chose de continu ; j'aime bien le petit bruit de bulle du décollage : en vol, ce petit bruit, plus discret et
 * permanent ».)
 * PUIS UN JET DE GAZ (Keko, 20/11 : « ça fait le bruit d'une casserole d'eau qui bout, avec des bulles ; il manque un
 * petit côté gaz, ça fait vraiment trop liquide ») : PLUS DE BULLES EN VOL, et plus de passe-bande serré (Q 3,2 : il
 * glougloutait) ; un SOUFFLE — du bruit, passe-haut à 700 Hz, dans une bande large vers 1,6 kHz qui flotte lentement —,
 * un corps plus sourd vers 450 Hz, à peine résonant, le grondement grave ; et LES DEUX PUSTULES QUI CRACHENT : le souffle
 * enfle et retombe par bouffées irrégulières (deux ondes lentes, 2,3 et 0,9 Hz, qui ne s'accordent pas).
 */
function voixDeBete(ctx: AudioContext): Voix {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const bruit = ctx.createBufferSource()
  bruit.buffer = b
  bruit.loop = true
  // (le souffle : passe-haut, puis une bande large qui flotte)
  const haut = ctx.createBiquadFilter()
  haut.type = 'highpass'
  haut.frequency.value = 700
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'bandpass'
  filtre.frequency.value = 1600
  filtre.Q.value = 0.6
  const flotte = ctx.createOscillator()
  flotte.frequency.value = 0.7
  const ampFlotte = ctx.createGain()
  ampFlotte.gain.value = 300
  flotte.connect(ampFlotte).connect(filtre.frequency)
  // (les bouffées : le souffle enfle et retombe, irrégulier)
  const bouffees = ctx.createGain()
  bouffees.gain.value = 0.55
  for (const [f, a] of [[2.3, 0.22], [0.9, 0.15]]) {
    const o = ctx.createOscillator()
    o.frequency.value = f
    const g = ctx.createGain()
    g.gain.value = a
    o.connect(g).connect(bouffees.gain)
    o.start()
  }
  // (le corps, sourd ; le grondement)
  const corps = ctx.createBiquadFilter()
  corps.type = 'bandpass'
  corps.frequency.value = 450
  corps.Q.value = 0.9
  const gainCorps = ctx.createGain()
  gainCorps.gain.value = 0.3
  const grave = ctx.createBiquadFilter()
  grave.type = 'lowpass'
  grave.frequency.value = 200
  const gainGrave = ctx.createGain()
  gainGrave.gain.value = 0.45
  const gain = ctx.createGain()
  gain.gain.value = 0
  bruit.connect(haut).connect(filtre).connect(bouffees).connect(gain)
  bruit.connect(corps).connect(gainCorps).connect(gain)
  bruit.connect(grave).connect(gainGrave).connect(gain)
  gain.connect(sortieDe(ctx))
  bruit.start()
  flotte.start()
  return { gain, filtre }
}

/**
 * LA NAGE DU KRAKEN (Keko, 27/11 : « le bruit de la propulsion est bizarre ; quelque chose de plus biologique, de plus
 * organique et de plus diffus ; je trouve que ça fait trop artificiel » — il avait le jet de gaz des bêtes, écrit pour les
 * pustules de la Vouivre) : DE L'EAU QUE DES BRAS BRASSENT, entendue de dedans — du bruit ROSE (plus de sifflement), dans un
 * passe-bas doux vers 320 Hz, sans résonance ; son volume enfle et retombe au rythme d'une brasse lente (0,8 Hz) qu'une
 * seconde onde (0,31 Hz) décale, jamais deux fois pareil ; en dessous, UN CORPS QUI BAT — un sinus à 58 Hz, à peine, que la
 * même brasse fait respirer ; et le tout DIFFUS : deux échos courts (47 et 83 ms) qui se renvoient, étouffés, à gauche et à
 * droite. Rien d'aigu, rien de net. `regler` ouvre un peu le passe-bas avec la poussée.
 */
function voixDeLaNage(ctx: AudioContext): Voix {
  // (du bruit rose : six passe-bas du premier ordre sommés — la recette de Paul Kellet)
  const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const d = b.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  const bruit = ctx.createBufferSource()
  bruit.buffer = b
  bruit.loop = true
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 320
  filtre.Q.value = 0.3
  // (la brasse : le volume enfle et retombe, lentement, irrégulier)
  const brasse = ctx.createGain()
  brasse.gain.value = 0.6
  const coeur = ctx.createGain()
  coeur.gain.value = 0.1
  for (const [f, a] of [[0.8, 0.3], [0.31, 0.16]]) {
    const o = ctx.createOscillator()
    o.frequency.value = f
    const g = ctx.createGain()
    g.gain.value = a
    o.connect(g).connect(brasse.gain)
    const gc = ctx.createGain()
    gc.gain.value = a * 0.2
    o.connect(gc).connect(coeur.gain)
    o.start()
  }
  // (le corps qui bat, très bas)
  const corps = ctx.createOscillator()
  corps.type = 'sine'
  corps.frequency.value = 58
  // (diffus : deux échos courts croisés, étouffés, de part et d'autre)
  const sec = ctx.createGain()
  const gain = ctx.createGain()
  gain.gain.value = 0
  bruit.connect(filtre).connect(brasse).connect(sec)
  corps.connect(coeur).connect(sec)
  sec.connect(gain)
  const retours: DelayNode[] = []
  for (const [temps, cote] of [[0.047, -0.7], [0.083, 0.7]]) {
    const retard = ctx.createDelay(0.2)
    retard.delayTime.value = temps
    const sourd = ctx.createBiquadFilter()
    sourd.type = 'lowpass'
    sourd.frequency.value = 500
    const part = ctx.createGain()
    part.gain.value = 0.55
    const pan = ctx.createStereoPanner()
    pan.pan.value = cote
    sec.connect(retard)
    retard.connect(sourd).connect(part).connect(pan).connect(gain)
    retours.push(retard)
    // (chacun renvoie un peu dans l'autre)
    const renvoi = ctx.createGain()
    renvoi.gain.value = 0.35
    sourd.connect(renvoi)
    ;(retard as DelayNode & { renvoi?: GainNode }).renvoi = renvoi
  }
  ;(retours[0] as DelayNode & { renvoi?: GainNode }).renvoi!.connect(retours[1])
  ;(retours[1] as DelayNode & { renvoi?: GainNode }).renvoi!.connect(retours[0])
  gain.connect(sortieDe(ctx))
  bruit.start()
  corps.start()
  return { gain, filtre }
}

/**
 * LE NÉANT : deux dents de scie à 41 et 41,7 Hz (elles battent), une troisième à l'octave, dans un passe-bas qui respire
 * lentement (0,23 Hz : le son « tourne », dimensionnel) ; un trémolo de 6 Hz le fait vibrer. Très grave : ses harmoniques
 * le portent jusqu'à un petit haut-parleur.
 */
function voixDuNeant(ctx: AudioContext): Voix {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 260
  filtre.Q.value = 5
  const respire = ctx.createOscillator()
  respire.frequency.value = 0.23
  const ampRespire = ctx.createGain()
  ampRespire.gain.value = 90
  respire.connect(ampRespire).connect(filtre.frequency)
  const vibre = ctx.createGain()
  vibre.gain.value = 0.65
  const tremolo = ctx.createOscillator()
  tremolo.frequency.value = 6
  const ampTremolo = ctx.createGain()
  ampTremolo.gain.value = 0.35
  tremolo.connect(ampTremolo).connect(vibre.gain)
  for (const [f, niv] of [[41, 0.5], [41.7, 0.5], [82.3, 0.28]] as [number, number][]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    const g = ctx.createGain()
    g.gain.value = niv
    o.connect(g).connect(filtre)
    o.start()
  }
  const gain = ctx.createGain()
  gain.gain.value = 0
  filtre.connect(vibre).connect(gain).connect(sortieDe(ctx))
  respire.start()
  tremolo.start()
  return { gain, filtre }
}

/**
 * LES VECTRANS (Keko, 19/11 : « un son de propulsion différent pour les éthérés ; d'une technologie différente » — ils
 * soufflaient comme les humains) — PUIS UNE ONDE D'ÉNERGIE (Keko, 19/11 : « des petits sons aigus, un peu de glace, pas
 * très joli ; une onde un peu énergétique ; pareil pour le son en vol ») : plus de bourdon cristallin ni de sifflement
 * d'ions — UN BOURDON GRAVE ET ROND (un sinus à 82 Hz, sa quinte, une dent de scie à l'octave pour qu'un petit
 * haut-parleur l'entende), dans un passe-bas résonant qui ONDULE (0,7 Hz) ; et il BAT PAR PULSATIONS, des vagues
 * d'énergie, de 3 par seconde à l'arrêt à 7 à pleine poussée ; avec la poussée, il monte d'une quarte et s'ouvre.
 * SES NIVEAUX, CALCULÉS CONTRE LE SOUFFLE (pas écoutés) : à ces niveaux, la valeur efficace du bourdon est d'environ 0,18,
 * et les pulsations la ramènent vers 0,12 en moyenne — celle d'un bruit blanc passé sous 900 Hz.
 */
const BASE_ETHERE = 82.4
function voixDesEtheres(ctx: AudioContext): Voix {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 600
  filtre.Q.value = 6
  // (le filtre ondule : la vague)
  const ondule = ctx.createOscillator()
  ondule.frequency.value = 0.7
  const ampOndule = ctx.createGain()
  ampOndule.gain.value = 220
  ondule.connect(ampOndule).connect(filtre.frequency)
  const notes: OscillatorNode[] = []
  for (const [rapport, niv, type] of [[1, 0.25, 'sine'], [1.5, 0.12, 'sine'], [2, 0.06, 'sawtooth']] as [number, number, OscillatorType][]) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = BASE_ETHERE * rapport
    ;(o as OscillatorNode & { rapport?: number }).rapport = rapport
    const g = ctx.createGain()
    g.gain.value = niv
    o.connect(g).connect(filtre)
    o.start()
    notes.push(o)
  }
  // (les pulsations : le volume bat, de 0,3 à 1)
  const pulse = ctx.createGain()
  pulse.gain.value = 0.65
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 3
  const ampLfo = ctx.createGain()
  ampLfo.gain.value = 0.35
  lfo.connect(ampLfo).connect(pulse.gain)
  const gain = ctx.createGain()
  gain.gain.value = 0
  filtre.connect(pulse).connect(gain).connect(sortieDe(ctx))
  ondule.start()
  lfo.start()
  return { gain, filtre, notes, lfo }
}

/** LA PROPULSION LUMINA (voir `PROPULSION_LUMINA`) : ses deux boucles, chacune son gain, dans un passe-bas commun. */
function voixDePropulsionLumina(ctx: AudioContext, b: { croisiere: AudioBuffer; pleine: AudioBuffer }): Voix {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 1200
  const gain = ctx.createGain()
  gain.gain.value = 0
  filtre.connect(gain).connect(sortieDe(ctx))
  const couche = (tampon: AudioBuffer, depart: number): GainNode => {
    const s = ctx.createBufferSource()
    s.buffer = tampon
    s.loop = true
    const g = ctx.createGain()
    g.gain.value = 0
    s.connect(g).connect(filtre)
    s.start(0, depart % tampon.duration)
    return g
  }
  return { gain, filtre, couches: [couche(b.croisiere, 0), couche(b.pleine, 1.3)] }
}
function voixDePropulsion(ctx: AudioContext): Voix {
  // une seconde de bruit blanc, en boucle
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const bruit = ctx.createBufferSource()
  bruit.buffer = b
  bruit.loop = true
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 300
  const gain = ctx.createGain()
  gain.gain.value = 0
  bruit.connect(filtre).connect(gain).connect(sortieDe(ctx))
  bruit.start()
  return { gain, filtre }
}

/**
 * LA FOREUSE, UN BOURDON ROND : les huit premiers harmoniques de 74 Hz EN SINUS (le deuxième devant : un petit
 * haut-parleur ne rend pas le fondamental), deux oscillateurs à quatre cents d'écart qui se battent lentement, un
 * passe-bas à 700 Hz, un trémolo à 14 Hz qui ronronne. L'ancienne (`&sons=arcade`) grinçait : une dent de scie et un
 * carré, battus à 22 Hz.
 */
const HARMONIQUES_DE_LA_FOREUSE = [0.5, 1, 0.7, 0.5, 0.25, 0.3, 0.1, 0.12]
function voixDeForage(ctx: AudioContext): Voix {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = ARCADE ? 900 : 700
  const tremolo = ctx.createGain()
  tremolo.gain.value = ARCADE ? 0.6 : 0.75
  const lfo = ctx.createOscillator()
  lfo.frequency.value = ARCADE ? 22 : 14
  const profondeur = ctx.createGain()
  profondeur.gain.value = ARCADE ? 0.4 : 0.25
  lfo.connect(profondeur).connect(tremolo.gain)
  const gain = ctx.createGain()
  gain.gain.value = 0
  if (ARCADE) {
    for (const [type, f, v] of [['sawtooth', 74, 0.5], ['square', 149, 0.25]] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = v
      o.connect(g).connect(filtre)
      o.start()
    }
  } else {
    const onde = ctx.createPeriodicWave(new Float32Array(HARMONIQUES_DE_LA_FOREUSE.length + 1), Float32Array.from([0, ...HARMONIQUES_DE_LA_FOREUSE]))
    for (const cents of [0, 4]) {
      const o = ctx.createOscillator()
      o.setPeriodicWave(onde)
      o.frequency.value = 74
      o.detune.value = cents
      const g = ctx.createGain()
      g.gain.value = 0.5
      o.connect(g).connect(filtre)
      o.start()
    }
  }
  filtre.connect(tremolo).connect(gain).connect(sortieDe(ctx))
  lfo.start()
  return { gain, filtre }
}

/**
 * LA CHARGE DE L'EXTRACTION (Keko : « quand l'extracteur se charge, quand le joueur est dedans et que le cercle se
 * remplit ») : une note ronde qui MONTE avec l'arc d'or — des harmoniques en sinus, le deuxième devant, deux
 * oscillateurs à cinq cents d'écart. Du début à la fin du compte elle monte d'une octave (ré3 → ré4 : elle arrive sur
 * la nappe et la première clochette du son de l'extraction, qui prend sa suite), son passe-bas s'ouvre, son trémolo
 * presse le pas, son volume enfle. Hors du parvis, le compte redescend : la note redescend avec lui, à mi-voix.
 * Niveau calculé contre la foreuse (voir docs/vaisseau.md).
 */
const HARMONIQUES_DE_LA_CHARGE = [0.5, 1, 0.6, 0.35, 0.15, 0.1]
const RE3 = 146.83
function voixDeCharge(ctx: AudioContext): NonNullable<typeof charge> {
  const filtre = ctx.createBiquadFilter()
  filtre.type = 'lowpass'
  filtre.frequency.value = 600
  const tremolo = ctx.createGain()
  tremolo.gain.value = 0.8
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 3
  const profondeur = ctx.createGain()
  profondeur.gain.value = 0.2
  lfo.connect(profondeur).connect(tremolo.gain)
  const gain = ctx.createGain()
  gain.gain.value = 0
  const onde = ctx.createPeriodicWave(new Float32Array(HARMONIQUES_DE_LA_CHARGE.length + 1), Float32Array.from([0, ...HARMONIQUES_DE_LA_CHARGE]))
  const notes = [0, 5].map((cents) => {
    const o = ctx.createOscillator()
    o.setPeriodicWave(onde)
    o.frequency.value = RE3
    o.detune.value = cents
    const g = ctx.createGain()
    g.gain.value = 0.5
    o.connect(g).connect(filtre)
    o.start()
    return o
  })
  filtre.connect(tremolo).connect(gain).connect(sortieDe(ctx))
  lfo.start()
  return { gain, filtre, notes, lfo }
}

/**
 * Règle les sons continus, à chaque image : la poussée du vaisseau (0 à 1), si la foreuse creuse, où en est le compte
 * de l'extraction (`compte`, de 0 à 1) et s'il monte (à quai) ou redescend (hors du parvis).
 */
export function regler(poussee: number, creuse: boolean, compte: number, monte: boolean, crache = false, genre: GenreDePropulsion = 'souffle', nuee: { taille: number; mord: boolean } | null = null, brule: { fort: number; dx: number; dy: number } | null = null, concentre: { dx: number; dy: number } | null = null, averse: { dx: number; dy: number; masse?: number } | null = null): void {
  try {
    const ctx = ZZFX.audioContext
    if (ctx.state !== 'running') return
    // (le genre du vaisseau : sa voix, née au besoin ; les autres se taisent — `&sons=arcade` garde le souffle)
    const g = ARCADE ? 'souffle' : genre
    if (!propulsions.has(g) && poussee > 0.02) propulsions.set(g, g === 'bete' ? voixDeBete(ctx) : g === 'nage' ? voixDeLaNage(ctx) : g === 'neant' ? voixDuNeant(ctx) : g === 'ethere' ? voixDesEtheres(ctx) : voixDePropulsion(ctx))
    // (`&sons=lumina` : les boucles chargées, la voix de l'Empire devient la leur — l'ancienne se tait)
    if (g === 'souffle' && LUMINA && bouclesLumina !== null && propulsions.get('souffle')?.couches === undefined) {
      propulsions.get('souffle')?.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      propulsions.set('souffle', voixDePropulsionLumina(ctx, bouclesLumina))
    }
    for (const [autre, vx] of propulsions) if (autre !== g) vx.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    propulsion = propulsions.get(g) ?? null
    if (forage === null && creuse) forage = voixDeForage(ctx)
    if (charge === null && compte > 0) charge = voixDeCharge(ctx)
    // (`&sons=lumina` : les quatre armes continues de Lumina, dès leurs boucles chargées — une voix d'avant déjà née se tait
    // et leur cède la place ; voir `ARMES_LUMINA`)
    const A = LUMINA ? armesLumina : null
    const ceder = <V extends Voix>(vx: V | null): V | null => {
      if (vx !== null && A !== null && vx.lumina !== true) {
        vx.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
        return null
      }
      return vx
    }
    flamme = ceder(flamme)
    bourdon = ceder(bourdon)
    laser = ceder(laser)
    laserVert = ceder(laserVert)
    const N_ = NIVEAUX_DES_ARMES
    if (flamme === null && crache) flamme = A !== null ? voixLumina(ctx, [[A.jet, N_.jet], [A.feu, N_.feu]], 12000, false) : voixDeFlamme(ctx)
    if (bourdon === null && nuee !== null) bourdon = A !== null ? voixLumina(ctx, [[A.nuee, 1]], 3500, false) : voixDeLaNuee(ctx)
    if (laser === null && brule !== null) laser = A !== null ? voixLumina(ctx, [[A.rayon, N_.rayon], [A.arc, N_.arc], [A.vrombit, N_.vrombit]], 14000, true) : voixDuLaser(ctx)
    if (laserVert === null && concentre !== null) laserVert = A !== null ? voixLumina(ctx, [[A.lame, N_.lame]], 12000, true) : voixDuLaser(ctx, 147, 1400)
    if (souffle === null && averse !== null) souffle = LUMINA && bouclesDeTempete !== null ? voixDuSouffleLumina(ctx, bouclesDeTempete) : voixDuSouffle(ctx)
    // (`&sons=lumina` : la boucle arrivée après la première roche, le souffle d'avant lui cède la place)
    else if (souffle !== null && souffle.lumina !== true && LUMINA && bouclesDeTempete !== null) {
      souffle.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      souffle = voixDuSouffleLumina(ctx, bouclesDeTempete)
    }
    const t = ctx.currentTime
    // (le rayon de la balise laser : tant qu'il brûle, éloigné et placé comme un son ponctuel ; il se tait sans lui)
    if (laser !== null) {
      const d = brule === null ? PORTEE : Math.hypot(brule.dx, brule.dy)
      const loin = d >= PORTEE ? 0 : (1 - d / PORTEE) ** 2
      // (0,14 d'abord — Keko, 23/11 : « augmente un peu le volume, je le trouve trop discret » : 0,22, environ 4 dB de plus ;
      // puis « encore plus fort » : 0,35, encore 4 dB)
      const fort = brule === null ? 0 : (laser.lumina === true ? 1 : ZZFX.volume * 0.35) * brule.fort * loin
      laser.gain.gain.setTargetAtTime(fort, t, fort > 0 ? 0.03 : 0.1)
      if (brule !== null) laser.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, brule.dx / 160)), t, 0.05)
    }
    // (le laser concentré du canon : tant qu'un rayon tient, placé sur sa cible)
    if (laserVert !== null) {
      const d = concentre === null ? PORTEE : Math.hypot(concentre.dx, concentre.dy)
      const loin = d >= PORTEE ? 0 : (1 - d / PORTEE) ** 2
      const fort = concentre === null ? 0 : (laserVert.lumina === true ? 1 : ZZFX.volume * 0.3) * loin
      laserVert.gain.gain.setTargetAtTime(fort, t, fort > 0 ? 0.02 : 0.06)
      if (concentre !== null) laserVert.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, concentre.dx / 160)), t, 0.05)
    }
    // (le souffle d'une tempête : sa roche la plus proche, plus forte et plus aiguë de près, placée ; il se tait sans elle)
    if (souffle !== null) {
      const d = averse === null ? PORTEE_DU_SOUFFLE : Math.hypot(averse.dx, averse.dy)
      const pres = d >= PORTEE_DU_SOUFFLE ? 0 : 1 - d / PORTEE_DU_SOUFFLE
      if (souffle.lumina === true && souffle.couches !== undefined) {
        const masse = averse?.masse ?? 0
        souffle.couches[0].gain.setTargetAtTime(TEMPETE_LUMINA.niveauSouffle * pres * pres, t, 0.05)
        souffle.couches[1].gain.setTargetAtTime(TEMPETE_LUMINA.niveauGrondement * TEMPETE_LUMINA.grondementMax * masse * pres, t, 0.15)
        souffle.filtre!.frequency.setTargetAtTime(1500 + 5200 * pres, t, 0.06)
      } else {
        souffle.gain.gain.setTargetAtTime(ZZFX.volume * 0.32 * pres * pres, t, 0.05)
        souffle.filtre!.frequency.setTargetAtTime(450 + 1800 * pres, t, 0.06)
      }
      if (averse !== null) souffle.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, averse.dx / 160)), t, 0.05)
    }
    // (la nuée : à peine au repos, un peu plus quand elle mord, et avec sa taille ; elle se tait sans nuée)
    if (bourdon !== null && bourdon.lumina === true) {
      // (la nuée de Lumina : ses abeilles, plus fortes et plus claires quand elle mord)
      const fort = nuee === null ? 0 : (nuee.mord ? NIVEAUX_DES_ARMES.nueeMord : NIVEAUX_DES_ARMES.nueeRepos) * (1 + 0.4 * nuee.taille)
      bourdon.gain.gain.setTargetAtTime(fort, t, nuee?.mord === true ? 0.08 : 0.25)
      bourdon.filtre!.frequency.setTargetAtTime(nuee?.mord === true ? 9000 : 3500, t, 0.15)
    } else if (bourdon !== null) {
      const fort = nuee === null ? 0 : (nuee.mord ? 0.09 : 0.035) * (1 + 0.4 * nuee.taille)
      bourdon.gain.gain.setTargetAtTime(ZZFX.volume * fort, t, nuee?.mord === true ? 0.08 : 0.25)
      bourdon.filtre!.frequency.setTargetAtTime(nuee?.mord === true ? 1300 : 850, t, 0.15)
      for (const o of bourdon.notes ?? []) o.frequency.setTargetAtTime(AILES_DE_LA_NUEE[0] * ((o as OscillatorNode & { rapport?: number }).rapport ?? 1) * (nuee?.mord === true ? 1.12 : 1), t, 0.2)
    }
    if (flamme !== null) flamme.gain.gain.setTargetAtTime(crache ? (flamme.lumina === true ? 1 : ZZFX.volume * 0.38) : 0, t, crache ? 0.03 : 0.07) // (0,5 d'abord — Keko, 15/11 : « un tout petit peu moins fort »)
    if (propulsion !== null) {
      if (g === 'bete') {
        // (le jet de gaz, discret : il souffle plus fort et plus clair avec la poussée — plus de bulles en vol, Keko, 20/11)
        propulsion.gain.gain.setTargetAtTime(ZZFX.volume * 0.09 * poussee, t, 0.06)
        propulsion.filtre!.frequency.setTargetAtTime(1300 + 900 * poussee, t, 0.12)
      } else if (g === 'nage') {
        // (la nage : elle enfle doucement et retombe lentement — une eau qu'on brasse, pas un moteur qu'on allume ; son
        // passe-bas s'ouvre à peine)
        propulsion.gain.gain.setTargetAtTime(ZZFX.volume * 0.5 * poussee, t, poussee > 0.05 ? 0.25 : 0.5)
        propulsion.filtre!.frequency.setTargetAtTime(260 + 240 * poussee, t, 0.3)
      } else if (g === 'neant') {
        // (le bourdon, grave : 0,22 d'abord — Keko, 16/11 : « réduis le volume du son que fait la propulsion du Néant en vol »)
        propulsion.gain.gain.setTargetAtTime(ZZFX.volume * 0.1 * poussee, t, 0.08)
        propulsion.filtre!.frequency.setTargetAtTime(200 + 260 * poussee, t, 0.12)
      } else if (g === 'ethere') {
        // (l'onde : elle monte d'une quarte avec la poussée, son passe-bas s'ouvre, ses pulsations pressent le pas ;
        // discrète comme le souffle)
        propulsion.gain.gain.setTargetAtTime(ZZFX.volume * 0.1 * poussee, t, 0.06)
        propulsion.filtre!.frequency.setTargetAtTime(500 + 900 * poussee, t, 0.1)
        propulsion.lfo?.frequency.setTargetAtTime(3 + 4 * poussee, t, 0.15)
        for (const o of propulsion.notes ?? []) o.frequency.setTargetAtTime(BASE_ETHERE * ((o as OscillatorNode & { rapport?: number }).rapport ?? 1) * 2 ** ((5 * poussee) / 12), t, 0.12)
      } else if (propulsion.couches !== undefined) {
        // (LA PROPULSION LUMINA : la croisière cède au plein régime à mesure qu'on pousse, à puissance égale ; le passe-bas
        // s'ouvre ; le tout à la discrétion du souffle)
        const p = Math.max(0, Math.min(1, poussee))
        propulsion.couches[0].gain.setTargetAtTime(PROPULSION_LUMINA.croisiereA * Math.cos((p * Math.PI) / 2), t, 0.1)
        propulsion.couches[1].gain.setTargetAtTime(PROPULSION_LUMINA.pleineA * Math.sin((p * Math.PI) / 2), t, 0.1)
        propulsion.gain.gain.setTargetAtTime(PROPULSION_LUMINA.niveau * poussee, t, 0.06)
        propulsion.filtre!.frequency.setTargetAtTime(1200 + 6000 * p, t, 0.1)
      } else {
        propulsion.gain.gain.setTargetAtTime(ZZFX.volume * 0.1 * poussee, t, 0.05) // (0,55 puis 0,35 puis 0,15 : trop fort — Keko : « un son quasi permanent, il doit être discret »)
        propulsion.filtre!.frequency.setTargetAtTime(250 + 650 * poussee, t, 0.08)
      }
    }
    if (forage !== null) forage.gain.gain.setTargetAtTime(creuse ? ZZFX.volume * (ARCADE ? 0.2 : 0.27) : 0, t, 0.04) // (baissée d'un tiers, environ 3 dB — Keko, 13/11 : « diminuer un peu le volume de la foreuse ») // (0,18 avant : Keko la veut plus forte ; 0,38 : le bourdon rond, au même niveau mesuré que l'ancien à 0,28)
    if (charge !== null) {
      const u = Math.max(0, Math.min(1, compte))
      charge.gain.gain.setTargetAtTime(u > 0 ? ZZFX.volume * 0.16 * (0.5 + 0.5 * u) * (monte ? 1 : 0.5) : 0, t, 0.06)
      // la hauteur ne se règle que pendant le compte : au bout (ou au hangar) la voix se tait SUR sa note, sans
      // retomber ; et un compte qui commence pose sa note pendant que la voix est muette, sans glisser
      if (u > 0) {
        const regle = (p: AudioParam, valeur: number, lissage: number): void => {
          if (chargeMuette) p.setValueAtTime(valeur, t)
          else p.setTargetAtTime(valeur, t, lissage)
        }
        for (const o of charge.notes) regle(o.frequency, RE3 * 2 ** u, 0.05)
        regle(charge.filtre!.frequency, 600 + 1800 * u, 0.08)
        regle(charge.lfo.frequency, 3 + 6 * u, 0.08)
      }
      chargeMuette = u === 0
    }
  } catch {
    // un son raté ne casse rien
  }
}

/**
 * EN ARRIÈRE-PLAN, TOUT SE TAIT (Keko, 23/11 : « parfois quand je suis sur téléphone et que je change d'app, le son — celui
 * du laser rouge — reste en boucle en arrière-plan ») : la page cachée ne dessine plus, plus rien ne règle les voix
 * continues (`regler`), et elles gardaient leur dernier volume. Cachée — ou quittée —, toutes les voix continues tombent
 * à zéro sur-le-champ et le contexte audio se suspend ; revenue, il reprend (`reveiller`), et les voix se règlent à
 * l'image suivante.
 */
function taireLesVoix(): void {
  try {
    const ctx = ZZFX.audioContext
    for (const v of [...propulsions.values(), forage, charge, flamme, bourdon, laser, laserVert]) {
      if (v === null) continue
      v.gain.gain.cancelScheduledValues(ctx.currentTime)
      v.gain.gain.setValueAtTime(0, ctx.currentTime)
    }
    void ctx.suspend()
  } catch {
    // un son raté ne casse rien
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      taireLesVoix()
      // (la musique se tait aussi, page cachée ; `reveiller` la reprend)
      if (contexteDeLaMusique !== null && contexteDeLaMusique !== ZZFX.audioContext) void contexteDeLaMusique.suspend()
    } else reveiller()
  })
  window.addEventListener('pagehide', taireLesVoix)
}
