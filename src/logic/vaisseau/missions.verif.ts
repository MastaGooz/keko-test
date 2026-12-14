/**
 * Vérifications des missions du vortex, sans navigateur.
 */
import { VAISSEAU } from './jeu.ts'
import { TYPES_D_EVENEMENTS, progressionTotale, aReclamer, aVenir, BRANCHES, brancheVisible, cleDe, estDebloque, lireMissions, missionActive, missionsNeuves, noter, progresDe, reclamer, texteDe, type Pret } from './missions.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('missions du vortex')
const tout: Pret = () => true
const branche = (id: string) => BRANCHES.find((b) => b.id === id)!
const e0 = missionsNeuves()
const visibles = (e = e0) => BRANCHES.filter((b) => brancheVisible(e, b)).map((b) => b.id).join()
verifier(`au départ, le Chasseur seul, et trois panneaux (les premiers vaisseaux des autres races masqués) : ${visibles()}`, visibles() === 'chasseur,debloquer-salamandre,debloquer-ingenieur' && estDebloque(e0, { sorte: 'vaisseau', id: 'chasseur' }) && !estDebloque(e0, { sorte: 'vaisseau', id: 'kraken' }))
verifier('des identifiants de missions uniques ; aucun vaisseau ne se débloque par un boss', new Set(BRANCHES.flatMap((b) => b.missions.map((m) => m.id))).size === BRANCHES.flatMap((b) => b.missions).length && BRANCHES.flatMap((b) => b.missions).every((m) => m.recompense.sorte !== 'vaisseau' || m.compteur !== 'boss'))

// LA SUITE D'UN VAISSEAU N'AVANCE QU'EN LE PILOTANT ; un déblocage, avec tous
let e = noter(e0, 'kraken', 'ennemis', 500, tout)
verifier('la suite du Chasseur n’avance pas en pilotant un autre vaisseau', progresDe(e, branche('chasseur').missions[0]) === 0)
e = noter(e0, 'chasseur', 'ennemis', 2999, tout)
verifier('… en le pilotant, si ; pas encore à réclamer', progresDe(e, branche('chasseur').missions[0]) === 2999 && reclamer(e, 'chasseur', tout) === null && aReclamer(e, tout) === 0)
e = noter(e, 'chasseur', 'ennemis', 50, tout)
const r = reclamer(e, 'chasseur', tout)
verifier('accomplie (bornée à sa cible), elle se réclame : la mitrailleuse débloquée, la suivante commence à zéro', r !== null && progresDe(e, branche('chasseur').missions[0]) === 3000 && cleDe(r.recompense) === 'arme:arme-mitrailleuse' && estDebloque(r.etat, r.recompense) && missionActive(r.etat, branche('chasseur'), tout)?.id === 'chasseur-2' && progresDe(r.etat, branche('chasseur').missions[1]) === 0)

// UNE PARTIE : le plus grand ; une mission ne compte qu'une fois active
e = noter(r!.etat, 'chasseur', 'niveauPartie', 22, tout)
e = noter(e, 'chasseur', 'niveauPartie', 18, tout)
verifier('dans une partie, on garde le plus grand (22, pas 40)', progresDe(e, branche('chasseur').missions[1]) === 22)
e = noter(e0, 'salamandre', 'miniBoss', 1, tout)
const rs = reclamer(e, 'debloquer-salamandre', tout)
verifier('un mini-boss vaincu, avec n’importe quel vaisseau : la Salamandre ; son panneau de déblocage disparaît, sa suite paraît', rs !== null && estDebloque(rs.etat, { sorte: 'vaisseau', id: 'salamandre' }) && !visibles(rs.etat).includes('debloquer-salamandre') && visibles(rs.etat).includes(',salamandre'))

// LES ESPÈCES : différentes, comptées depuis le début
e = noter(e0, 'chasseur', 'miniBossDifferents', 0, tout, 'colosse')
e = noter(e, 'chasseur', 'miniBossDifferents', 0, tout, 'colosse')
verifier('deux colosses : un seul mini-boss différent', progresDe(e, branche('debloquer-kraken').missions[0]) === 1)
e = noter(e, 'chasseur', 'miniBossDifferents', 0, tout, 'spectre')
verifier('le colosse et le spectre : la mission du Kraken accomplie, mais masquée pour l’instant — elle ne se réclame pas', progresDe(e, branche('debloquer-kraken').missions[0]) === 2 && reclamer(e, 'debloquer-kraken', tout) === null)
const ek = { ...e0, debloques: [...e0.debloques, 'vaisseau:kraken'] }
verifier('le Kraken débloqué (`&tous`, plus tard sa mission) : sa suite et ses deux vaisseaux à débloquer paraissent', visibles(ek).includes(',kraken') && visibles(ek).includes('debloquer-vouivre') && visibles(ek).includes('debloquer-devoreur'))

// « À VENIR » : passée, la branche va à la suivante
const sansChaine: Pret = (rc) => !(rc.sorte === 'arme' && rc.id === 'arme-chaine')
const s = branche('sentinelle')
verifier('une arme pas prête : sa mission est « à venir », la suivante est active', aVenir(e0, s, sansChaine).map((m) => m.id).join() === 'sentinelle-1' && missionActive(e0, s, sansChaine)?.id === 'sentinelle-2')
const rien: Pret = (rc) => rc.sorte !== 'vaisseau'
verifier('un vaisseau pas prêt : son déblocage n’a pas de mission active, et ne compte rien', missionActive(e0, branche('debloquer-vouivre'), rien) === null && noter(e0, 'chasseur', 'ennemis', 10, rien).progres['debloquer-vouivre'] === undefined)

// RELU SANS CONFIANCE
const lu = lireMissions({ debloques: ['vaisseau:kraken', 3], faites: ['chasseur-1', 'zut'], progres: { 'chasseur-2': 12, zut: 4, 'chasseur-3': -1 }, especes: { miniBossDifferents: ['colosse', 'colosse', 2] } })
verifier('relu sans confiance : le Chasseur toujours débloqué, les inconnues tombent, les espèces sans doublon', lu.debloques.join() === 'vaisseau:chasseur,vaisseau:kraken' && lu.faites.join() === 'chasseur-1' && JSON.stringify(lu.progres) === '{"chasseur-2@niveauPartie":12}' && lu.especes.miniBossDifferents.join() === 'colosse' && JSON.stringify(lireMissions(null)) === JSON.stringify(missionsNeuves()))
verifier('les textes : à l’infinitif, l’espace insécable des milliers', texteDe(branche('chasseur').missions[0]) === 'Abattre 3 000 ennemis' && texteDe(branche('debloquer-prisme').missions[0]) === 'Résoudre 6 événements différents')

verifier('la progression totale : 0 au départ, une mission faite sur toutes ensuite', progressionTotale(e0) === 0 && Math.abs(progressionTotale(r!.etat) - 1 / BRANCHES.reduce((n, b) => n + b.missions.length, 0)) < 1e-9)

// DEUX QUÊTES UNIQUES (Keko, 14/12) : les événements d'une partie débloquent l'Ingénieur, les mini-boss la Salamandre — aucune
// autre mission ne les compte ; ET DANS CHAQUE SUITE, UNE ARME, UNE APPARENCE, UNE ARME, UNE APPARENCE
const usages = (c: string): string[] => BRANCHES.flatMap((b) => b.missions.filter((mi) => mi.compteur === c).map((mi) => mi.id))
const alternees = BRANCHES.filter((b) => b.vaisseau !== undefined).every((b) => b.missions.slice(0, 4).map((mi) => mi.recompense.sorte).join() === 'arme,peau,arme,peau')
verifier(`deux quêtes uniques : les événements d'une partie ${usages('evenementsPartie').join()} (debloquer-ingenieur), les mini-boss ${usages('miniBoss').join()} (debloquer-salamandre) ; chaque suite alterne arme et apparence (${alternees})`,
  usages('evenementsPartie').join() === 'debloquer-ingenieur' && usages('miniBoss').join() === 'debloquer-salamandre' && alternees)

// LES APPARENCES, LES MÊMES QUÊTES POUR TOUS (Keko, 14/12) : la première au niveau 30 dans une partie, l'avant-dernière
// chaque sorte d'événement réussie, la dernière un boss ; et ces sortes sont bien celles de la partie
const quetesDesPeaux = BRANCHES.filter((b) => b.vaisseau !== undefined).every((b) => {
  const [p1, p2, p3] = [b.missions[1], b.missions[3], b.missions[4]]
  return p1.compteur === 'niveauPartie' && p1.cible === 30 && p2.compteur === 'typesDEvenements' && p2.cible === TYPES_D_EVENEMENTS && p3.compteur === 'boss' && p3.cible === 1
})
const sortes = VAISSEAU.invasion.progression.ordre.filter((x) => x !== 'miniBoss').length
verifier(`les apparences de chaque vaisseau : niveau 30, ${TYPES_D_EVENEMENTS} événements différents (${sortes} sortes dans la partie), un boss (${quetesDesPeaux})`, quetesDesPeaux && sortes === TYPES_D_EVENEMENTS)

// LA SALAMANDRE (Keko, 14/12) : ses dégâts de brûlure s'additionnent, en la pilotant seulement ; ses coffres comptent dans
// une même partie (le plus grand)
{
  let es = { ...e0, debloques: [...e0.debloques, 'vaisseau:salamandre', 'arme:arme-rayon'], faites: [...e0.faites, 'salamandre-1'] }
  const s1 = branche('salamandre').missions[0]
  let eb = { ...e0, debloques: [...e0.debloques, 'vaisseau:salamandre'] }
  eb = noter(eb, 'salamandre', 'brulure', 50000, tout)
  eb = noter(eb, 'chasseur', 'brulure', 50000, tout)
  eb = noter(eb, 'salamandre', 'brulure', 40000, tout)
  es = { ...es, debloques: [...es.debloques, 'peau:salamandre/givre'], faites: [...es.faites, 'salamandre-2'] }
  const s3 = branche('salamandre').missions[2]
  es = noter(es, 'salamandre', 'coffresPartie', 2, tout)
  es = noter(es, 'salamandre', 'coffresPartie', 1, tout)
  verifier(`la Salamandre : « ${texteDe(s1)} », ${progresDe(eb, s1)} en la pilotant (90000 : le Chasseur ne compte pas) ; « ${texteDe(s3)} », ${progresDe(es, s3)} (2, le plus grand)`,
    progresDe(eb, s1) === 90000 && progresDe(es, s3) === 2 && texteDe(s3) === 'Trouver 3 coffres dans une même partie')
}

// L'AVANCÉE RETIENT CE QU'ELLE COMPTE (Keko, 14/12) : une avancée d'avant le 14/12 n'est reprise que si sa mission compte
// toujours la même chose — 35 astéroïdes ne deviennent pas 4 événements de l'Ingénieur sur 4 ; une avancée rangée sous un
// autre objectif tombe ; la cible changée, l'avancée reste (bornée)
{
  const vieux = lireMissions({ debloques: [], faites: [], progres: { 'debloquer-ingenieur': 35, 'debloquer-salamandre': 3, 'chasseur-1': 1200, 'chasseur-3': 7, 'salamandre-1@asteroides': 20, 'salamandre-1@brulure': 5000 }, especes: {} })
  const pi = progresDe(vieux, branche('debloquer-ingenieur').missions[0])
  const ps = progresDe(vieux, branche('debloquer-salamandre').missions[0])
  const pc = progresDe(vieux, branche('chasseur').missions[0])
  const pm = progresDe(vieux, branche('chasseur').missions[2])
  const pb = progresDe(vieux, branche('salamandre').missions[0])
  verifier(`l'avancée retient son objectif : l'Ingénieur ${pi} (0, ses astéroïdes tombent), la Salamandre ${ps} (0), le Chasseur gardé ${pc} (1200) et ses Missiles ${pm} (6, bornés à la nouvelle cible) ; le Rayon thermique ${pb} (5000, pas les astéroïdes)`,
    pi === 0 && ps === 0 && pc === 1200 && pm === 6 && pb === 5000)
}

if (echecs > 0) throw new Error(`${echecs} vérification(s) en échec`)
