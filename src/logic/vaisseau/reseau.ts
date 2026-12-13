/**
 * LE JEU À DISTANCE, CE QUI EN EST PUR (Keko, 22/11 : « je veux pouvoir jouer à distance avec mon ami, moi sur le
 * téléphone et lui sur le sien, ou moi sur mon PC et lui sur son téléphone ») : L'HÔTE fait tourner le monde et en
 * envoie l'état ; L'INVITÉ le reçoit, le voit depuis son vaisseau, et le fait avancer entre deux états. Ici : un monde
 * (ou une configuration) en texte et retour — ses nombres arrondis, ses `Map` et ses `Set`, ses infinis —, le monde vu
 * depuis le second pilote, l'équipage défait. Le transport (PeerJS) est dans `ui/vaisseau/reseau.ts`.
 */
import { prendreLaMain, type Ennemi, type Monde, type Oeuf } from './jeu.ts'

/** Les œufs de la couveuse en cours (voir `invasion.progression.couveuse`) — aucun hors d'elle. */
const oeufsDe = (m: Monde): Oeuf[] => (m.progression?.enCours?.sorte === 'couveuse' ? m.progression.enCours.oeufs : [])

/** Les décimales gardées des nombres qui ne sont pas entiers (2 : le centième de pixel, de seconde). */
const DECIMALES = 100

/** En texte : les nombres arrondis au centième (les entiers intacts), les `Map`, les `Set` et les non-finis marqués. */
export function versTexte(x: unknown): string {
  return JSON.stringify(x, function (this: unknown, _k: string, v: unknown): unknown {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return { '@n': String(v) }
      return Number.isInteger(v) ? v : Math.round(v * DECIMALES) / DECIMALES
    }
    if (v instanceof Map) return { '@m': [...v] }
    if (v instanceof Set) return { '@s': [...v] }
    return v
  })
}

/**
 * EN TEXTE, SANS RIEN ARRONDIR (la partie gardée — voir la page) : les `Map`, les `Set` et les non-finis marqués comme
 * `versTexte`, les nombres intacts — une configuration a des parts de quelques millièmes. Se relit par `depuisTexte`.
 */
export function versTexteExact(x: unknown): string {
  return JSON.stringify(x, function (this: unknown, _k: string, v: unknown): unknown {
    if (typeof v === 'number' && !Number.isFinite(v)) return { '@n': String(v) }
    if (v instanceof Map) return { '@m': [...v] }
    if (v instanceof Set) return { '@s': [...v] }
    return v
  })
}

/** Le texte de `versTexte`, relu. */
export function depuisTexte<T>(s: string): T {
  return JSON.parse(s, (_k: string, v: unknown): unknown => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const o = v as Record<string, unknown>
      if ('@n' in o) return Number(o['@n'])
      if ('@m' in o) return new Map(o['@m'] as [unknown, unknown][])
      if ('@s' in o) return new Set(o['@s'] as unknown[])
    }
    return v
  }) as T
}

/**
 * L'ORDRE DE L'ÉQUIPAGE VU DU PILOTE `k` : lui d'abord, puis les autres dans leur ordre (l'hôte, le 0, en tête) — la
 * place `j` de cette vue est celle du pilote `ordre[j]` chez l'hôte.
 */
export const ordreVuDu = (n: number, k: number): number[] => [k, ...Array.from({ length: n }, (_, i) => i).filter((i) => i !== k)]

/**
 * LE MONDE VU DEPUIS LE PILOTE `k` (un invité) : il prend le monde et devient le premier, les autres suivent dans leur
 * ordre (voir `ordreVuDu`) ; les pépites aimantées par l'un vont toujours au même vaisseau.
 */
export function vuDu(m: Monde, k: number): void {
  const eq = m.equipage
  if (eq === undefined || k <= 0 || k >= eq.pilotes.length) return
  prendreLaMain(m, k)
  const ordre = ordreVuDu(eq.pilotes.length, k)
  eq.pilotes = ordre.map((i) => eq.pilotes[i])
  eq.actif = 0
  for (const p of m.pepites) if (p.par !== undefined) p.par = ordre.indexOf(p.par)
  // (… LES ŒUFS DE LA COUVEUSE RESTENT AU VAISSEAU QUI LES TRAÎNE — Keko, 05/12 : chez l'invité, l'œuf pris se dessinait
  // relié à un autre joueur)
  for (const o of oeufsDe(m)) if (o.lie !== undefined) o.lie = ordre.indexOf(o.lie)
  // (… ET LES ENNEMIS CHASSENT TOUJOURS LE MÊME JOUEUR — voir `Ennemi.pour`)
  for (const x of [...m.ennemis, ...m.larvesMortes]) if (x.pour !== undefined) x.pour = ordre.indexOf(x.pour)
  // (… ET CHAQUE LEURRE RESTE À SON PILOTE — Keko, 13/12 : « que les leurres soient visibles par tous les joueurs » : chacun se
  // dessine au tour de son pilote, sous son allure ; voir `ConfigVaisseau.leurre`)
  for (const l of m.leurres ?? []) l.k = ordre.indexOf(l.k)
}
/** Le monde vu du second pilote (voir `vuDu`). */
export const vuDuSecond = (m: Monde): void => vuDu(m, 1)

/** LE PILOTE `k` QUITTE L'ÉQUIPAGE (un invité parti) : ceux d'après remontent d'une place ; seul, le premier garde le monde. */
// (`garder` : SA PLACE EST GARDÉE, il reviendra peut-être — voir `remettreUnPilote` : ses ennemis l'attendent en errant, `pour` à
// −1, au lieu de chasser le plus proche)
export function retirerUnPilote(m: Monde, k: number, garder = false): void {
  const eq = m.equipage
  if (eq === undefined || k <= 0 || k >= eq.pilotes.length) return
  prendreLaMain(m, 0)
  eq.pilotes.splice(k, 1)
  for (const p of m.pepites) {
    if (p.par === k) delete p.par
    else if (p.par !== undefined && p.par > k) p.par -= 1
  }
  // (ses leurres s'en vont avec lui)
  if (m.leurres !== undefined) {
    m.leurres = m.leurres.filter((l) => l.k !== k)
    for (const l of m.leurres) if (l.k > k) l.k -= 1
  }
  // (ses œufs tombent là où ils sont)
  for (const o of oeufsDe(m)) {
    if (o.lie === k) delete o.lie
    else if (o.lie !== undefined && o.lie > k) o.lie -= 1
  }
  // (ses ennemis n'ont plus de joueur : ils chassent le plus proche — voir `Ennemi.pour`)
  for (const x of [...m.ennemis, ...m.larvesMortes]) {
    if (x.pour === k) {
      if (garder) x.pour = -1
      else delete x.pour
    } else if (x.pour !== undefined && x.pour > k) x.pour -= 1
  }
  if (eq.pilotes.length <= 1) retirerLesPilotes(m)
}

/** L'ÉQUIPAGE DÉFAIT (l'invité est parti) : le premier pilote garde le monde, seul. */
export function retirerLesPilotes(m: Monde): void {
  if (m.equipage === undefined) return
  prendreLaMain(m, 0)
  delete m.equipage
  for (const p of m.pepites) delete p.par
  for (const o of oeufsDe(m)) if (o.lie !== 0) delete o.lie
  for (const x of [...m.ennemis, ...m.larvesMortes]) if (x.pour !== -1) delete x.pour
}

/**
 * L'ÉTAT ENVOYÉ À UN INVITÉ, ALLÉGÉ (Keko, 04/12 : « déploie les 3 » — le banc à quatre vaisseaux : 82 Ko par message, dont
 * 83 % d'ennemis, quinze fois par seconde à chaque invité) :
 * - SEULEMENT CE QUI EST AUTOUR DE LUI (`autourDe`) : les ennemis à moins de `portee` de son vaisseau — bien au-delà de son
 *   écran —, plus ceux qu'il doit toujours connaître où qu'ils soient : les grands, le boss, les tourelles et les roches
 *   d'or des événements ;
 * - CHAQUE ENNEMI SANS SES VALEURS PAR DÉFAUT (`allegerLEnnemi`) — cargaison vide, butin nul, ni roche ni forage, la chasse —,
 *   que l'invité remet en le recevant (`restaurerLEnnemi`).
 */
export const PORTEE_DE_L_ETAT = 520
const CARGAISON_VIDE = '{"fer":0,"or":0,"cristal":0}'
export function autourDe(m: Monde, x: number, y: number, portee = PORTEE_DE_L_ETAT): Ennemi[] {
  return m.ennemis.filter((e) => e.grand === true || e.segment !== undefined || e.sorte === 'nid' || e.asteroide?.or === true || Math.hypot(e.corps.x - x, e.corps.y - y) <= portee)
}
export function allegerLEnnemi(e: Ennemi): Record<string, unknown> {
  const o: Record<string, unknown> = { ...e }
  if (e.roche === null) delete o.roche
  if (e.forage === null) delete o.forage
  if (e.butin === 0) delete o.butin
  if (e.tirA === 0) delete o.tirA
  if (e.fait === 'aggro') delete o.fait
  if (JSON.stringify(e.cargaison) === CARGAISON_VIDE) delete o.cargaison
  const c: Record<string, unknown> = { ...e.corps }
  if (e.corps.contact === null) delete c.contact
  if (e.corps.poussee === 0) delete c.poussee
  o.corps = c
  return o
}
export function restaurerLEnnemi(o: Record<string, unknown>): Ennemi {
  const c = o.corps as Record<string, unknown>
  return { ...o, roche: o.roche ?? null, forage: o.forage ?? null, butin: o.butin ?? 0, tirA: o.tirA ?? 0, fait: o.fait ?? 'aggro', cargaison: o.cargaison ?? { fer: 0, or: 0, cristal: 0 }, corps: { ...c, contact: c.contact ?? null, poussee: c.poussee ?? 0 } } as unknown as Ennemi
}
