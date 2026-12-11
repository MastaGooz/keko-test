/**
 * Vérifications de l'arbre du hangar (le jeu du vortex), sans navigateur.
 */
import { ameliorer, bonusDeLArbre, CASES, configAvecLArbre, depenseDeLArbre, LIGNES, lireArbre, MAITRISE, prixDuNiveau, rembourser, valeurDe, valeurDeLaDefense, FOIS_LA_CARTE, type Arbre } from './arbre.ts'
import { avecLesBonus, ajouterLeBonus, apresLaPrise, bannir, carte, cartesDuTri, triNeuf, unCranPlusRare, verrouiller } from './talents.ts'
import { ajouterUnPilote, avancerLEquipage, avancerLeMonde, encaisser, etatDuPilote, nouveauMonde, recompenseDeFin, VAISSEAU, type ConfigVaisseau } from './jeu.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('arbre du hangar')
verifier('vingt cases, quatre lignes de cinq, des identifiants uniques, les prix de 50 à 150 dans chaque ligne (la moitié de l’arbre d’abord, l’option A de Keko)', CASES.length === 20 && new Set(CASES.map((c) => c.id)).size === 20 && LIGNES.every((l) => CASES.filter((c) => c.ligne === l.id).map((c) => c.base).join() === '50,75,100,125,150'))
verifier('les prix : la base × 1, 2, 4, 7, 11, la maîtrise × 16', [1, 2, 3, 4, 5, 6].map((n) => prixDuNiveau(CASES[0], n)).join() === '50,100,200,350,550,800')
const a1 = ameliorer({}, 75, 'degats')
verifier('améliorer paie le prix du niveau ; sans les crédits, refusé', a1 !== null && a1.credits === 25 && a1.arbre.degats === 1 && ameliorer({}, 49, 'degats') === null)
const plein: Arbre = { degats: 5 }
verifier('au niveau 5, la maîtrise s’achète (×16) ; celle de la Défense de la race, pas encore prête, non', ameliorer(plein, 800, 'degats')?.arbre.degats === MAITRISE && ameliorer({ defense: 5 }, 1e9, 'defense') === null)
verifier('le remboursement rend tout ce que l’arbre a coûté', rembourser({ degats: 2, aimant: 1 }).rendu === 50 + 100 + 50 && depenseDeLArbre({}) === 0)
verifier('relu sans confiance : les inconnues tombent, les niveaux bornés à la maîtrise', JSON.stringify(lireArbre({ degats: 9, zut: 3, aimant: -1, cadence: '2' })) === JSON.stringify({ degats: MAITRISE }))
verifier('la valeur d’une case est celle de son niveau', valeurDe({ degats: 3 }, 'degats') === FOIS_LA_CARTE * carte({ sorte: 'armes' }, 'degats', 'rare').bonus && valeurDe({}, 'degats') === 0)

// LES CARTES S'ADDITIONNENT À L'ARBRE, sans se multiplier
const C0 = VAISSEAU as ConfigVaisseau
const b0 = bonusDeLArbre({ blindage: 5 }, 'humains')
const avecCarte = ajouterLeBonus(b0, carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune'))
const bonusCarte = carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune').bonus
verifier('le blindage de l’arbre et une carte Blindage s’additionnent (une seule entrée, une seule carte comptée)', avecCarte.length === 1 && avecCarte[0].n === 1 && Math.abs(avecLesBonus(C0, avecCarte).coque - C0.coque * (1 + valeurDe({ blindage: 5 }, 'blindage') + bonusCarte)) < 1e-9)
verifier('la défense de la race va au trait de la race : le déphasage des Yhg’tharr en points', bonusDeLArbre({ defense: 3 }, 'innommes').some((x) => x.stat === 'dephasage' && Math.abs(x.somme - FOIS_LA_CARTE * carte({ sorte: 'faction', race: 'innommes' }, 'dephasage', 'rare').bonus) < 1e-9) && bonusDeLArbre({ defense: 3 }, 'essaim').some((x) => x.stat === 'regeneration' && Math.abs(x.somme - FOIS_LA_CARTE * carte({ sorte: 'faction', race: 'essaim' }, 'regeneration', 'rare').bonus) < 1e-9))

// CE QUI N'EST PAS UNE CARTE
const cA = configAvecLArbre(C0, { relance: 2, bannissement: 1, verrou: 5, armure: 5, credits: 4, reanimation: 1, cercle: 5, vitesseReanimation: 5 })
verifier('le tri : aucun de base, rien que la case', cA.tri.relances === C0.tri.relances + 2 && cA.tri.bannissements === C0.tri.bannissements + 1 && cA.tri.verrous === C0.tri.verrous + 5 && C0.tri.relances === 0 && C0.tri.bannissements === 0 && C0.tri.verrous === 0)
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

// LES MAÎTRISES
const cM = configAvecLArbre(C0, { armure: 6, reanimation: 6, degats: 6, aimant: 6, maniabilite: 5 })
verifier('acquises, elles passent à la configuration ; au niveau 5, non', cM.maitrises.includes('degats') && cM.maitrises.includes('aimant') && !cM.maitrises.includes('maniabilite'))
verifier('l’Armure maîtrisée : l’invulnérabilité après un coup passe à 1,5 s ; la Réanimation : l’invincibilité du retour, doublée', cM.invulnerabilite === C0.invulnerabilite + 0.5 && cM.invasion.retour.invincible === 2 * C0.invasion.retour.invincible)
const mA = nouveauMonde(cM, 1)
mA.coque = 1000
mA.bouclier = 0
mA.plaques = []
mA.pepites.push({ aimanteeA: 0 } as (typeof mA.pepites)[number])
encaisser({ ...cM, armure: 0 }, mA, 0, 0, 100, [])
verifier('l’Aimant maîtrisé : −20 % tant qu’un aimant attire les cristaux', Math.abs(1000 - mA.coque - 80) < 1e-9)
const cC = configAvecLArbre(C0, { credits: 6 })
verifier('les Crédits maîtrisés : les mini-boss et les boss paient double', recompenseDeFin(cC, 1, tableau, { miniBoss: 1, boss: 1 }).total - recompenseDeFin(cC, 1, tableau, { miniBoss: 0, boss: 0 }).total === Math.round(2 * (C0.invasion.recompense.miniBoss + C0.invasion.recompense.boss) * (1 + cC.primeDeCredits)))
const commune = carte({ sorte: 'armes' }, 'degats', 'commune')
verifier('un cran plus rare : commune → peu commune ; la légendaire reste', unCranPlusRare(commune).rarete === 'peuCommune' && unCranPlusRare(carte({ sorte: 'armes' }, 'degats', 'legendaire')).rarete === 'legendaire')
const t0 = { ...triNeuf({ relances: 1, bannissements: 1, verrous: 1 }) }
const trois = [carte({ sorte: 'armes' }, 'degats', 'commune'), carte({ sorte: 'armes' }, 'cadence', 'commune'), carte({ sorte: 'armes' }, 'portee', 'commune')]
const t1 = bannir(t0, trois, 1, true)
verifier('le Bannissement maîtrisé : la carte qui remplace la bannie monte d’un cran, les autres non', cartesDuTri(t1, [carte({ sorte: 'armes' }, 'critique', 'commune')])[1].rarete === 'peuCommune' && cartesDuTri(t1, [carte({ sorte: 'armes' }, 'critique', 'commune')])[0].rarete === 'commune')
const t2 = apresLaPrise(verrouiller(t0, trois, 2), 0, true)
verifier('le Verrou maîtrisé : la verrouillée revient un cran plus rare ; un choix de plus compté', t2.posees[2]?.ta.rarete === 'peuCommune' && t2.choixFaits === 1)

verifier('les rangs 1 à 5 valent deux fois les cartes commune à légendaire : le blindage de faction, la chance de critique en points', valeurDe({ blindage: 1 }, 'blindage') === FOIS_LA_CARTE * carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune').bonus && valeurDe({ critique: 5 }, 'critique') === FOIS_LA_CARTE * carte({ sorte: 'armes' }, 'critique', 'legendaire').bonus && valeurDeLaDefense('innommes', 5) === FOIS_LA_CARTE * carte({ sorte: 'faction', race: 'innommes' }, 'dephasage', 'legendaire').bonus)

// LE RAYON D'ACTION MAÎTRISÉ : en stationnaire, monte en 5 s ; il accélère, retombe
const cS = configAvecLArbre(C0, { portee: 6 })
const mS = nouveauMonde(cS, 1)
for (let k = 0; k < 150; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 0, y: 0 })
const mi = mS.stationnaire ?? 0
for (let k = 0; k < 200; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 0, y: 0 })
const pleinS = mS.stationnaire ?? 0
for (let k = 0; k < 40; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 1, y: 0 })
const mN = nouveauMonde(C0, 1)
for (let k = 0; k < 60; k++) avancerLeMonde(C0, mN, 1 / 60, { x: 0, y: 0 })
verifier('le Rayon d’action maîtrisé : en stationnaire, à mi-course en 2,5 s, plein en 5 s ; il accélère, il retombe ; sans la maîtrise, rien', Math.abs(mi - 0.5) < 0.02 && pleinS === 1 && (mS.stationnaire ?? 0) < 0.1 && (mN.stationnaire ?? 0) === 0)

// SAUVETAGE MAÎTRISÉ : le cercle de l'abattu QUI L'A régénère l'allié qui y entre ; l'allié qui l'a, dans le cercle d'un autre, non
const sauvetage = (avec: 0 | 1): number => {
  const base: ConfigVaisseau = { ...C0, champ: { ...C0.champ, densite: 0 }, station: { ...C0.station, portee: -1 }, derive: { ...C0.derive, premier: 1e9 }, ennemi: { ...C0.ennemi, apparait: 1e9 } }
  const cs = [0, 1].map((k) => configAvecLArbre(base, k === avec ? { cercle: 6 } : {}))
  const w = nouveauMonde(cs[0], 3)
  ajouterUnPilote(cs[0], w, 30, 0)
  etatDuPilote(w, 1).phase = 'perdu'
  w.coque = 0.5 * cs[0].coque
  for (let k = 0; k < 60; k++) avancerLEquipage(cs, w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  return etatDuPilote(w, 0).coque / cs[0].coque
}
const parLAbattu = sauvetage(1)
const parLuiMeme = sauvetage(0)
verifier(`Sauvetage maîtrisé : dans le cercle de l’abattu qui l’a, +2 % en 1 s (${(parLAbattu * 100).toFixed(1)} %) ; avec la sienne seule, rien (${(parLuiMeme * 100).toFixed(1)} %)`, Math.abs(parLAbattu - 0.52) < 0.002 && Math.abs(parLuiMeme - 0.5) < 1e-9)

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
