// LES COFFRES DU VORTEX (voir `invasion.coffres`), joués par la règle : il paraît dans sa fenêtre, sur la barre de la partie ;
// détruit par les armes, il lâche sa puce, qui ne se prend qu'une fois le couvercle ouvert ; tant qu'il attend, le suivant
// attend, et sa fenêtre passée, il est perdu.
import { vuDu } from './reseau.ts'
import { avancerLeMonde, nouveauMonde, nouveauVaisseau, VAISSEAU, type ConfigVaisseau, type Ennemi, type Evenement } from './jeu.ts'
import { acheter, configDuHangar, hangarNeuf, monter } from './hangar.ts'
import { ajouterLeBonus, avecLesBonus, carteSpeciale, mutationsPrises, proposer, reliqueDue, reliquesDeRace, reliquesDuChoix, RELIQUES, RELIQUES_COMMUNES, type Bonus } from './talents.ts'
import { degatsDesReliques, encaisser } from './jeu.ts'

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

// (3) LES RELIQUES (Keko, 12-13/12) : quatre par race, uniques ; leurs effets ; elles ne comptent pas parmi les spéciales
const relique = (id: string) => carteSpeciale([...RELIQUES, ...RELIQUES_COMMUNES].find((x) => x.id === id)!)
{
  const c = base
  verifier('trois reliques par race, et des communes', (['humains', 'essaim', 'etheres', 'innommes'] as const).every((r) => RELIQUES.filter((x) => x.race === r).length === 3) && RELIQUES.every((x) => x.race !== undefined) && RELIQUES_COMMUNES.length >= 5 && RELIQUES_COMMUNES.every((x) => x.race === undefined))
  const r = reliqueDue('humains', [])!
  verifier('l’Empire a sa relique, « Blindage d’élite » d’abord', r !== null && r.mutation === 'relique-humains' && r.rarete === 'speciale')
  const b: Bonus = ajouterLeBonus([], r)
  verifier('prise, elle ne revient plus (unique), et ne compte pas parmi les spéciales', reliqueDue('humains', b)?.mutation !== 'relique-humains' && mutationsPrises(b).length === 0)
  verifier('Empire : +1 de surblindage', avecLesBonus(c, b).plaques === c.plaques + 1)
  verifier('Vectrans : le bouclier se recharge deux fois plus tôt', avecLesBonus(c, ajouterLeBonus([], relique('relique-etheres'))).bouclier.delai === c.bouclier.delai * 0.5)
  const cs = avecLesBonus({ ...c, bouclier: { ...c.bouclier, regain: 3, plein: 10 } }, ajouterLeBonus([], relique('relique-survolteur')))
  verifier('Vectrans, Survolteur : la recharge deux fois plus rapide, pas plus tôt', cs.bouclier.regain === 6 && cs.bouclier.plein === 5 && cs.bouclier.delai === c.bouclier.delai)
  const cx = avecLesBonus(c, ajouterLeBonus([], relique('relique-essaim')))
  verifier('Xénoïdes : la régénération grandit de 1 % par % de vie manquant', cx.regenerationManquante === 1)
  const cy = avecLesBonus({ ...c, coque: 100, dephasage: { ...c.dephasage, chance: 1e6 } }, ajouterLeBonus(ajouterLeBonus([], relique('relique-innommes')), relique('relique-reflux')))
  const m = nouveauMonde(cy, 3)
  m.coque = 50
  encaisser(cy, m, 0, 0, 10, [])
  verifier(`Yhg'tharr : un coup déphasé rend invulnérable 0,5 s (jusqu'à ${(m.intouchableJusque - m.t).toFixed(2)} s), et Reflux rend 5 % du blindage (${m.coque})`, Math.abs(m.intouchableJusque - m.t - 0.5) < 1e-9 && Math.abs(m.coque - 55) < 1e-9)
}

// (4) LE CHOIX D'UNE PUCE : trois reliques de sa race ; toutes uniques ; les règles des reliques de dégâts restent écrites
{
  const c = base
  const choix = reliquesDuChoix(5, [])
  verifier(`une puce : trois reliques communes (${choix.map((x) => x.mutation).join(', ')})`, choix.length === 3 && new Set(choix.map((x) => x.mutation)).size === 3 && choix.every((x) => RELIQUES_COMMUNES.some((y) => y.id === x.mutation)))
  const avecRace = Array.from({ length: 200 }, (_, g) => reliquesDuChoix(g, []).some((x) => RELIQUES.some((y) => y.id === x.mutation))).filter(Boolean).length
  verifier(`… jamais de relique de race (${avecRace} puces sur 200)`, avecRace === 0)
  const race = reliquesDeRace('innommes', [])
  verifier(`le mini-boss : les trois reliques de sa race (${race.map((x) => x.mutation).join(', ')})`, race.length === 3 && race.every((x) => RELIQUES.find((y) => y.id === x.mutation)?.race === 'innommes'))
  let b: Bonus = []
  for (const x of choix) b = ajouterLeBonus(b, x)
  // (LE TRI DES COFFRES : ses bannies et ses posées ne sont pas tirées)
  const bannies = new Set(choix.map((x) => x.id))
  const sansElles = reliquesDuChoix(5, [], bannies)
  verifier(`le tri des coffres : les bannies ne reviennent pas (${sansElles.map((x) => x.mutation).join(', ')})`, sansElles.length === 3 && sansElles.every((x) => !bannies.has(x.id)))
  const ensuite = reliquesDuChoix(9, b)
  verifier(`la suivante : rien de déjà pris (${ensuite.map((x) => x.mutation).join(', ')})`, ensuite.length === 3 && ensuite.every((x) => !choix.some((y) => y.mutation === x.mutation)))
  // (les règles des reliques de dégâts retirées du pool restent écrites : jouées par la configuration)
  const cd = { ...c, dosAuMur: 0.4 }
  const m = nouveauMonde(cd, 1)
  m.coque = cd.coque * 0.5
  const aMi = degatsDesReliques(cd, m)
  m.coque = cd.coque * 0.15
  verifier(`Dos au mur : rien à mi-blindage (${(aMi * 100).toFixed(0)} %), +40 % sous 20 % (${(degatsDesReliques(cd, m) * 100).toFixed(0)} %)`, aMi === 0 && Math.abs(degatsDesReliques(cd, m) - 0.4) < 1e-9)
  const cv = { ...c, veteran: 0.05 }
  const mv = nouveauMonde(cv, 1)
  mv.progression = { temps: 0, prochain: 0, reussis: 3, resultats: [], enCours: null }
  verifier('Vétéran : trois événements réussis, +15 %', Math.abs(degatsDesReliques(cv, mv) - 0.15) < 1e-9)
  const cs = { ...c, surchauffe: 0.005 }
  const ms = nouveauMonde(cs, 1)
  ms.cristauxRecents = Array.from({ length: 100 }, () => 0)
  verifier('Surchauffe : cent cristaux récents, plafonnée à +20 %', Math.abs(degatsDesReliques(cs, ms) - 0.2) < 1e-9)
  ms.t = 3
  verifier('… retombée à zéro deux secondes après', degatsDesReliques(cs, ms) === 0)
  const ca = { ...c, ancrage: 0.2 }
  const ma = nouveauMonde(ca, 1)
  for (let k = 0; k < 60 * 3; k++) avancerLeMonde(ca, ma, 1 / 60, { x: 0, y: 0 })
  verifier(`Ancrage : à l'arrêt, +20 % en deux secondes (${(degatsDesReliques(ca, ma) * 100).toFixed(0)} %)`, Math.abs(degatsDesReliques(ca, ma) - 0.2) < 1e-9)
}

// (5) POLYVALENCE : quatre cartes à chaque choix de niveau, ordinaire ou spécial
{
  const cp = avecLesBonus(base, ajouterLeBonus([], relique('relique-polyvalence')))
  const ordinaire = proposer(7, 2, 0, cp.armes[0], 'humains', [], cp.armes, 0, 0, new Set(), cp.cartesAuChoix)
  const speciale = proposer(7, 10, 0, cp.armes[0], 'humains', [], cp.armes, 0, 0, new Set(), cp.cartesAuChoix)
  verifier(`Polyvalence : ${ordinaire.length} cartes ordinaires, ${speciale.length} spéciales, toutes différentes`, cp.cartesAuChoix === 4 && ordinaire.length === 4 && new Set(ordinaire.map((x) => x.id)).size === 4 && speciale.length === 4 && new Set(speciale.map((x) => x.id)).size === 4)
}

// (6) RÉACTIF : une plaque ramassée rend intouchable 1 s ; FESTIN : un ennemi abattu rend du blindage, au plus 1 % par seconde
{
  const cr = avecLesBonus({ ...cfg([[0.9, 0.95]], 400), plaques: 2 }, ajouterLeBonus([], relique('relique-reactif')))
  const m = nouveauMonde(cr, 5)
  m.plaques = [true, false]
  m.pepites.push({ id: 999998, x: m.vaisseau.x, y: m.vaisseau.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', plaque: true, valeur: 0, neeA: m.t })
  avancerLeMonde(cr, m, 1 / 60, { x: 0, y: 0 })
  verifier(`Réactif : la plaque ramassée, intouchable ${(m.intouchableJusque - m.t).toFixed(2)} s`, m.plaques[1] === true && Math.abs(m.intouchableJusque - m.t - 1) < 0.02)
  const cf = avecLesBonus({ ...cfg([[0.9, 0.95]], 400), coque: 1000 }, ajouterLeBonus([], relique('relique-festin')))
  verifier('Festin : 0,2 % par ennemi, 1 % par seconde au plus', cf.festin === 0.002 && cf.festinMax === 0.01)
}

// (8) LES CARTES DE RACE DU MINI-BOSS : le super blindage répare deux plaques ; l'ADN, la cellule, le vestige
{
  const c0 = { ...cfg([[0.9, 0.95]], 400), coque: 1000 }
  const poser = (m: ReturnType<typeof nouveauMonde>, x: object): void => {
    m.pepites.push({ id: 999990 + m.pepites.length, x: m.vaisseau.x, y: m.vaisseau.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, neeA: m.t, ...x })
  }
  const cf = avecLesBonus({ ...c0, plaques: 3 }, ajouterLeBonus([], relique('relique-ferraillage')))
  const mf = nouveauMonde(cf, 5)
  mf.plaques = [true, false, false]
  poser(mf, { plaque: true, superPlaque: true })
  avancerLeMonde(cf, mf, 1 / 60, { x: 0, y: 0 })
  verifier(`Ferraillage : 10 % de super blindage, qui répare deux plaques (${mf.plaques.join(', ')})`, cf.superPlaque === 0.1 && mf.plaques.every((x) => x))
  const cx = avecLesBonus({ ...c0, regeneration: 0.01 }, ajouterLeBonus([], relique('relique-mutagene')))
  const mx = nouveauMonde(cx, 5)
  mx.coque = 500
  poser(mx, { objet: 'adn' })
  avancerLeMonde(cx, mx, 1 / 60, { x: 0, y: 0 })
  verifier(`Mutagène : l'ADN rend 3 s de régénération (${mx.coque.toFixed(1)}, ~530)`, Math.abs(mx.coque - 530) < 1)
  const ce = avecLesBonus({ ...c0, bouclier: { ...c0.bouclier, points: 100, regain: 0, plein: 10, delai: 1e9 } }, ajouterLeBonus([], relique('relique-cellule')))
  const me = nouveauMonde(ce, 5)
  me.bouclier = 0
  poser(me, { objet: 'cellule' })
  avancerLeMonde(ce, me, 1 / 60, { x: 0, y: 0 })
  verifier(`Cellule : 25 % du bouclier (${me.bouclier.toFixed(1)} / 100), sans lancer sa recharge`, Math.abs(me.bouclier - 25) < 1e-6)
  // (sans la carte, on passe dessus sans la prendre)
  const ms = nouveauMonde(c0, 5)
  ms.coque = 500
  poser(ms, { objet: 'adn' })
  avancerLeMonde(c0, ms, 1 / 60, { x: 0, y: 0 })
  verifier('… sans la carte, l’objet reste là', ms.pepites.some((p) => p.objet === 'adn'))
  const cv = avecLesBonus({ ...c0, dephasage: { ...c0.dephasage, chance: 0 } }, ajouterLeBonus([], relique('relique-vestige')))
  const mv = nouveauMonde(cv, 5)
  poser(mv, { objet: 'vestige' })
  poser(mv, { objet: 'vestige' })
  avancerLeMonde(cv, mv, 1 / 60, { x: 0, y: 0 })
  const tenu = mv.vestigeBonus ?? 0
  const evs: Evenement[] = []
  const avant = mv.coque
  mv.intouchableJusque = -1
  encaisser(cv, mv, 0, 0, 10, evs)
  verifier(`Vestige : +25 % chacun, cumulés (${tenu}), consommés par le coup suivant, déphasé ou non (${mv.vestigeBonus})`, Math.abs(tenu - 0.5) < 1e-9 && mv.vestigeBonus === 0 && (evs.some((e) => e.type === 'dephase') || mv.coque < avant || evs.some((e) => e.type === 'plaque')))
  // (… et sur cent coups, à 50 % : déphasés à peu près une fois sur deux)
  let dephases = 0
  for (let k = 0; k < 400; k++) {
    mv.vestigeBonus = 0.5
    mv.intouchableJusque = -1
    const e2: Evenement[] = []
    encaisser(cv, mv, 0, 0, 1, e2)
    if (e2.some((e) => e.type === 'dephase')) dephases++
  }
  verifier(`… à +50 %, ${dephases} coups déphasés sur 400`, dephases > 150 && dephases < 250)
}

// (7) LEURRE : toutes les 20 s, un leurre 4 s là où est le vaisseau ; MYSTÈRE et DÉTECTEUR, posés par leur carte
{
  const cl = avecLesBonus(cfg([[0.9, 0.95]], 400), ajouterLeBonus([], relique('relique-leurre')))
  const m = nouveauMonde(cl, 5)
  const evs: Evenement[] = []
  for (let k = 0; k < 60 * 21; k++) evs.push(...avancerLeMonde(cl, m, 1 / 60, { x: 0, y: 0 }).evenements)
  const l = m.leurres?.[0]
  verifier(`Leurre : posé à 20 s (${evs.filter((e) => e.type === 'leurre').length} posé), pour 4 s, là où était le vaisseau`, evs.filter((e) => e.type === 'leurre').length === 1 && l !== undefined && Math.abs(l.jusque - l.neA - 4) < 1e-9 && Math.abs(l.neA - 20) < 0.05)
  for (let k = 0; k < 60 * 5; k++) avancerLeMonde(cl, m, 1 / 60, { x: 0, y: 0 })
  verifier('… et il s’en va après 4 s', (m.leurres ?? []).length === 0)
  // (un insecte à 60 d'un leurre posé à 120 du vaisseau : il va sur le leurre, pas sur le vaisseau)
  const ca = { ...cl, armes: [], invasion: { ...cl.invasion, continu: { ...cl.invasion.continu, actif: false } } }
  const ma = nouveauMonde(ca, 9)
  ma.leurres = [{ x: 120, y: 0, cap: 0, neA: 0, jusque: 1e9, k: 0 }]
  ma.ennemis.push({ id: 7001, corps: { ...nouveauVaisseau(), x: 120, y: 60 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } } as unknown as Ennemi)
  for (let k = 0; k < 60; k++) avancerLeMonde(ca, ma, 1 / 60, { x: 0, y: 0 })
  const ins = ma.ennemis.find((e) => e.id === 7001)!
  verifier(`… un insecte à portée fonce sur le leurre (à ${Math.hypot(ins.corps.x - 120, ins.corps.y).toFixed(0)} de lui, ${Math.hypot(ins.corps.x, ins.corps.y).toFixed(0)} du vaisseau)`, Math.hypot(ins.corps.x - 120, ins.corps.y) < 45)
  // (VUS DE TOUS : chez un invité, chaque leurre reste à son pilote)
  const mr = nouveauMonde(ca, 2)
  mr.equipage = { actif: 0, pilotes: [{}, {}, {}] } as never
  mr.leurres = [{ x: 0, y: 0, cap: 0, neA: 0, jusque: 9, k: 0 }, { x: 0, y: 0, cap: 0, neA: 0, jusque: 9, k: 2 }]
  const ordre = [2, 0, 1]
  const avant = mr.leurres.map((l) => l.k)
  try {
    vuDu(mr, 2)
  } catch {
    /* (un équipage d'essai, sans ses champs : seul le renumérotage compte ici) */
  }
  verifier(`… vus de tous : chez l'invité 2, chaque leurre reste à son pilote (${avant.join(', ')} → ${mr.leurres.map((l) => l.k).join(', ')})`, mr.leurres.every((l, i) => ordre[l.k] === avant[i]))
  verifier('Mystère et Détecteur : posés par leur carte', avecLesBonus(base, ajouterLeBonus([], relique('relique-mystere'))).mystere && avecLesBonus(base, ajouterLeBonus([], relique('relique-detecteur'))).detecteur)
}

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
