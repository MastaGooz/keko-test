// LES COFFRES DU VORTEX (voir `invasion.coffres`), joués par la règle : il paraît dans sa fenêtre, sur la barre de la partie ;
// détruit par les armes, il lâche sa puce, qui ne se prend qu'une fois le couvercle ouvert ; tant qu'il attend, le suivant
// attend, et sa fenêtre passée, il est perdu.
import { avancerLeMonde, nouveauMonde, VAISSEAU, type ConfigVaisseau, type Evenement } from './jeu.ts'
import { acheter, configDuHangar, hangarNeuf, monter } from './hangar.ts'
import { ajouterLeBonus, avecLesBonus, mutationsPrises, reliqueDue, type Bonus } from './talents.ts'
import { encaisser } from './jeu.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs++
  console.log(`  ${vrai ? 'ok   ' : 'ECHEC'} ${quoi}`)
}

// (un vrai canon, monté au hangar : rien d'autre à viser, il vise le coffre)
const base = configDuHangar(VAISSEAU as ConfigVaisseau, monter(acheter(hangarNeuf(), 99999, 'arme-canon')!.hangar, 'arme-canon'))
const cfg = (fenetres: [number, number][], distance: number): ConfigVaisseau => ({
  ...base,
  coque: 1e9,
  champ: { ...base.champ, densite: 0 },
  station: { ...base.station, portee: -1 },
  invasion: {
    ...base.invasion,
    active: true,
    sansPortail: true,
    premiere: 1e9,
    continu: { ...base.invasion.continu, actif: false },
    progression: { ...base.invasion.progression, duree: 100, etapes: [] },
    coffres: { ...base.invasion.coffres, fenetres, distanceMin: distance, distanceMax: distance, vie: 200 },
  },
  ennemi: { ...base.ennemi, apparait: 1e9 },
})
const coffres = (m: ReturnType<typeof nouveauMonde>): number => m.ennemis.filter((e) => e.asteroide?.coffre === true).length

// (1) il paraît dans sa fenêtre ; sa puce, prise en passant dessus, une fois le coffre disparu
{
  const c = cfg([[0.05, 0.08], [0.5, 0.6], [0.9, 0.95]], 40)
  const m = nouveauMonde(c, 7)
  const evs: Evenement[] = []
  let t = 0
  for (; t < 9 && coffres(m) === 0; t += 1 / 60) evs.push(...avancerLeMonde(c, m, 1 / 60, { x: 0, y: 0 }).evenements)
  const apparu = evs.find((e) => e.type === 'coffreApparu')
  verifier(`un coffre paraît dans sa fenêtre (barre ${m.progression?.temps.toFixed(1)} s, entre 5 et 8)`, apparu !== undefined && coffres(m) === 1 && (m.progression?.temps ?? 0) >= 5 && (m.progression?.temps ?? 0) <= 8.1)
  // (sa destruction par les armes se voit en jeu — `&coffre` ; ici, sa puce posée là où il était, comme il la lâche)
  const co = m.ennemis.find((e) => e.asteroide?.coffre === true)!
  m.ennemis = m.ennemis.filter((e) => e !== co)
  m.pepites.push({ id: 999999, x: co.corps.x, y: co.corps.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', puce: true, neeA: m.t })
  const puce = m.pepites.find((p) => p.puce === true)
  // (le vaisseau sur la puce, tout de suite : le couvercle n'est pas encore ouvert, elle reste)
  m.vaisseau = { ...m.vaisseau, x: puce!.x, y: puce!.y, vx: 0, vy: 0 }
  const tot = avancerLeMonde(c, m, 1 / 60, { x: 0, y: 0 }).evenements
  verifier('sa puce ne se prend pas avant que le couvercle s\'ouvre', !tot.some((e) => e.type === 'puce') && m.pepites.some((p) => p.puce === true))
  const apres: Evenement[] = []
  for (let k = 0; k < 60 * 4; k++) {
    m.vaisseau = { ...m.vaisseau, x: puce!.x, y: puce!.y, vx: 0, vy: 0 }
    apres.push(...avancerLeMonde(c, m, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('… puis elle se prend : l\'événement « puce », une seule fois', apres.filter((e) => e.type === 'puce').length === 1 && !m.pepites.some((p) => p.puce === true))
}

// (2) un coffre qui attend : le suivant attend ; sa fenêtre passée, il est perdu
{
  const c = cfg([[0.05, 0.08], [0.2, 0.3], [0.5, 0.6]], 2000)
  const m = nouveauMonde(c, 11)
  for (let k = 0; k < 60 * 9; k++) avancerLeMonde(c, m, 1 / 60, { x: 0, y: 0 })
  verifier('le premier coffre paraît (loin, hors de portée)', coffres(m) === 1)
  for (let k = 0; k < 60 * 25; k++) avancerLeMonde(c, m, 1 / 60, { x: 0, y: 0 })
  verifier(`le premier attend toujours : le second n'est pas venu, sa fenêtre est perdue (fenêtre suivante : ${m.coffres?.prochaine})`, coffres(m) === 1 && m.coffres?.prochaine === 2)
}

// (3) LES RELIQUES (Keko, 12/12) : la seule de sa race, unique ; leurs effets ; elles ne comptent pas parmi les spéciales
{
  const c = base
  const r = reliqueDue('humains', [])!
  verifier('la puce de l’Empire propose sa relique, « Blindage d’élite »', r !== null && r.mutation === 'relique-humains' && r.rarete === 'speciale')
  const b: Bonus = ajouterLeBonus([], r)
  verifier('prise, elle ne revient plus (unique), et ne compte pas parmi les spéciales', reliqueDue('humains', b) === null && mutationsPrises(b).length === 0)
  verifier('Empire : +1 de surblindage', avecLesBonus(c, b).plaques === c.plaques + 1)
  verifier('Vectrans : le bouclier se recharge deux fois plus tôt', avecLesBonus(c, ajouterLeBonus([], reliqueDue('etheres', [])!)).bouclier.delai === c.bouclier.delai * 0.5)
  const cx = avecLesBonus(c, ajouterLeBonus([], reliqueDue('essaim', [])!))
  verifier('Xénoïdes : la régénération grandit de 1 % par % de vie manquant', cx.regenerationManquante === 1)
  const cy = avecLesBonus({ ...c, coque: 100, dephasage: { ...c.dephasage, chance: 1e6 } }, ajouterLeBonus([], reliqueDue('innommes', [])!))
  const m = nouveauMonde(cy, 3)
  encaisser(cy, m, 0, 0, 10, [])
  verifier(`Yhg'tharr : un coup déphasé rend invulnérable 0,5 s (jusqu'à ${(m.intouchableJusque - m.t).toFixed(2)} s)`, Math.abs(m.intouchableJusque - m.t - 0.5) < 1e-9 && m.coque === 100)
}

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
