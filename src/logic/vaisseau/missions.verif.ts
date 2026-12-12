/**
 * Vérifications des missions du vortex, sans navigateur.
 */
import { aReclamer, aVenir, BRANCHES, brancheVisible, cleDe, estDebloque, lireMissions, missionActive, missionsNeuves, noter, progresDe, reclamer, texteDe, type Pret } from './missions.ts'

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
verifier(`au départ, le Chasseur seul, et six panneaux : ${visibles()}`, visibles() === 'chasseur,debloquer-salamandre,debloquer-ingenieur,debloquer-xenoides,debloquer-vectrans,debloquer-yhgtharr' && estDebloque(e0, { sorte: 'vaisseau', id: 'chasseur' }) && !estDebloque(e0, { sorte: 'vaisseau', id: 'kraken' }))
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
e = noter(e0, 'salamandre', 'evenementsPartie', 4, tout)
const rs = reclamer(e, 'debloquer-salamandre', tout)
verifier('quatre événements dans une partie, avec n’importe quel vaisseau : la Salamandre ; son panneau de déblocage disparaît, sa suite paraît', rs !== null && estDebloque(rs.etat, { sorte: 'vaisseau', id: 'salamandre' }) && !visibles(rs.etat).includes('debloquer-salamandre') && visibles(rs.etat).includes(',salamandre'))

// LES ESPÈCES : différentes, comptées depuis le début
e = noter(e0, 'chasseur', 'miniBossDifferents', 0, tout, 'colosse')
e = noter(e, 'chasseur', 'miniBossDifferents', 0, tout, 'colosse')
verifier('deux colosses : un seul mini-boss différent', progresDe(e, branche('debloquer-xenoides').missions[0]) === 1)
e = noter(e, 'chasseur', 'miniBossDifferents', 0, tout, 'spectre')
const rx = reclamer(e, 'debloquer-xenoides', tout)
verifier('le colosse et le spectre : les Xénoïdes, le Kraken ; ses deux vaisseaux à débloquer paraissent', rx !== null && estDebloque(rx.etat, { sorte: 'vaisseau', id: 'kraken' }) && visibles(rx.etat).includes('debloquer-vouivre') && visibles(rx.etat).includes('debloquer-devoreur'))

// « À VENIR » : passée, la branche va à la suivante
const sansChaine: Pret = (rc) => !(rc.sorte === 'arme' && rc.id === 'arme-chaine')
const s = branche('sentinelle')
verifier('une arme pas prête : sa mission est « à venir », la suivante est active', aVenir(e0, s, sansChaine).map((m) => m.id).join() === 'sentinelle-1' && missionActive(e0, s, sansChaine)?.id === 'sentinelle-2')
const rien: Pret = (rc) => rc.sorte !== 'vaisseau'
verifier('un vaisseau pas prêt : son déblocage n’a pas de mission active, et ne compte rien', missionActive(e0, branche('debloquer-vouivre'), rien) === null && noter(e0, 'chasseur', 'ennemis', 10, rien).progres['debloquer-vouivre'] === undefined)

// RELU SANS CONFIANCE
const lu = lireMissions({ debloques: ['vaisseau:kraken', 3], faites: ['chasseur-1', 'zut'], progres: { 'chasseur-2': 12, zut: 4, 'chasseur-3': -1 }, especes: { miniBossDifferents: ['colosse', 'colosse', 2] } })
verifier('relu sans confiance : le Chasseur toujours débloqué, les inconnues tombent, les espèces sans doublon', lu.debloques.join() === 'vaisseau:chasseur,vaisseau:kraken' && lu.faites.join() === 'chasseur-1' && JSON.stringify(lu.progres) === '{"chasseur-2":12}' && lu.especes.miniBossDifferents.join() === 'colosse' && JSON.stringify(lireMissions(null)) === JSON.stringify(missionsNeuves()))
verifier('les textes : à l’infinitif, l’espace insécable des milliers', texteDe(branche('chasseur').missions[0]) === 'Abattre 3 000 ennemis' && texteDe(branche('debloquer-yhgtharr').missions[0]) === 'Réussir 6 types d’événements différents')

if (echecs > 0) throw new Error(`${echecs} vérification(s) en échec`)
