/**
 * Vérifications de l'arbre du hangar (le jeu du vortex), sans navigateur.
 */
import { ameliorer, bonusDeLArbre, CASES, configAvecLArbre, depenseDeLArbre, LIGNES, lireArbre, MAITRISE, prixDuNiveau, rembourser, valeurDe, type Arbre } from './arbre.ts'
import { avecLesBonus, ajouterLeBonus, carte } from './talents.ts'
import { encaisser, nouveauMonde, recompenseDeFin, VAISSEAU, type ConfigVaisseau } from './jeu.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('arbre du hangar')
verifier('vingt cases, quatre lignes de cinq, des identifiants uniques, les prix de 100 à 300 dans chaque ligne', CASES.length === 20 && new Set(CASES.map((c) => c.id)).size === 20 && LIGNES.every((l) => CASES.filter((c) => c.ligne === l.id).map((c) => c.base).join() === '100,150,200,250,300'))
verifier('les prix : la base × 1, 2, 4, 7, 11, la maîtrise × 16', [1, 2, 3, 4, 5, 6].map((n) => prixDuNiveau(CASES[0], n)).join() === '100,200,400,700,1100,1600')
const a1 = ameliorer({}, 150, 'degats')
verifier('améliorer paie le prix du niveau ; sans les crédits, refusé', a1 !== null && a1.credits === 50 && a1.arbre.degats === 1 && ameliorer({}, 99, 'degats') === null)
const plein: Arbre = { degats: 5 }
verifier('au niveau 5, la maîtrise pas encore prête ne s’achète pas, même riche', ameliorer(plein, 1e9, 'degats') === null)
verifier('le remboursement rend tout ce que l’arbre a coûté', rembourser({ degats: 2, aimant: 1 }).rendu === 100 + 200 + 100 && depenseDeLArbre({}) === 0)
verifier('relu sans confiance : les inconnues tombent, les niveaux bornés à la maîtrise', JSON.stringify(lireArbre({ degats: 9, zut: 3, aimant: -1, cadence: '2' })) === JSON.stringify({ degats: MAITRISE }))
verifier('la valeur d’une case est celle de son niveau', valeurDe({ degats: 3 }, 'degats') === 0.15 && valeurDe({}, 'degats') === 0)

// LES CARTES S'ADDITIONNENT À L'ARBRE, sans se multiplier
const C0 = VAISSEAU as ConfigVaisseau
const b0 = bonusDeLArbre({ blindage: 5 }, 'humains')
const avecCarte = ajouterLeBonus(b0, carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune'))
const bonusCarte = carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune').bonus
verifier('le blindage de l’arbre et une carte Blindage s’additionnent (une seule entrée, une seule carte comptée)', avecCarte.length === 1 && avecCarte[0].n === 1 && Math.abs(avecLesBonus(C0, avecCarte).coque - C0.coque * (1 + 0.2 + bonusCarte)) < 1e-9)
verifier('la défense de la race va au trait de la race : le déphasage des Yhg’tharr en points', bonusDeLArbre({ defense: 3 }, 'innommes').some((x) => x.stat === 'dephasage' && Math.abs(x.somme - 0.03) < 1e-9) && bonusDeLArbre({ defense: 3 }, 'essaim').some((x) => x.stat === 'regeneration' && Math.abs(x.somme - 0.3) < 1e-9))

// CE QUI N'EST PAS UNE CARTE
const cA = configAvecLArbre(C0, { relance: 2, bannissement: 1, verrou: 5, armure: 5, credits: 4, reanimation: 1, cercle: 5, vitesseReanimation: 5 })
verifier('le tri : un de chaque, plus la case', cA.tri.relances === C0.tri.relances + 2 && cA.tri.bannissements === C0.tri.bannissements + 1 && cA.tri.verrous === C0.tri.verrous + 5 && C0.tri.relances === 1)
verifier('la réanimation : 60 % au niveau 1, le cercle +50 %, le compte 45 % plus rapide', cA.invasion.retour.vie === 0.6 && Math.abs(cA.invasion.retour.rayon - C0.invasion.retour.rayon * 1.5) < 1e-9 && Math.abs(cA.invasion.penalite - C0.invasion.penalite / 1.45) < 1e-9)
const m = nouveauMonde(C0, 1)
const m2 = nouveauMonde(cA, 1)
m.coque = m2.coque = 1000
m.bouclier = m2.bouclier = 0
m.plaques = []
m2.plaques = []
encaisser(C0, m, 0, 0, 100, [])
encaisser(cA, m2, 0, 0, 100, [])
verifier('l’armure (−25 %) retire sa part du coup qui passe au blindage', 1000 - m.coque === 100 && Math.abs(1000 - m2.coque - 75) < 1e-9)
const tableau = { insectes: 10, points: 1000, roches: 0, pointsDeRoches: 0 } as Parameters<typeof recompenseDeFin>[2]
verifier('la prime de crédits grandit la récompense de fin (+20 %)', Math.abs(recompenseDeFin(cA, 10, tableau, { miniBoss: 0, boss: 0 }).total - recompenseDeFin(C0, 10, tableau, { miniBoss: 0, boss: 0 }).total * 1.2) <= 2)

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
