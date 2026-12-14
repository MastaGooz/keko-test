/**
 * Vérifications de l'arbre du hangar (le jeu du vortex), sans navigateur.
 */
import { ameliorer, bonusDeLArbre, CASES, configAvecLArbre, depenseDeLArbre, LIGNES, lireArbre, MAITRISE, prixDuNiveau, rembourser, valeurDe, FOIS_LA_CARTE, type Arbre } from './arbre.ts'
import { auMoinsEpique, avecLesBonus, ajouterLeBonus, apresLaPrise, bannir, carte, cartesDuTri, triNeuf, unCranPlusRare, verrouiller } from './talents.ts'
import { avancerLeMonde, encaisser, nouveauMonde, SAUVETAGE, TENACITE, recompenseDeFin, VAISSEAU, type ConfigVaisseau } from './jeu.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('arbre du hangar')
verifier('vingt cases, quatre lignes de cinq, des identifiants uniques, le même prix de base partout, 50 (Keko, 12/12 : d’abord de 50 à 150 de gauche à droite ; 25, puis doublé le 14/12)', CASES.length === 20 && new Set(CASES.map((c) => c.id)).size === 20 && LIGNES.every((l) => CASES.filter((c) => c.ligne === l.id).map((c) => c.base).join() === '50,50,50,50,50'))
verifier('les prix : la base × 1, 2, 4, 7, 11, la maîtrise × 16', [1, 2, 3, 4, 5, 6].map((n) => prixDuNiveau(CASES[0], n)).join() === '50,100,200,350,550,800')
const a1 = ameliorer({}, 150, 'degats')
verifier('améliorer paie le prix du niveau ; sans les crédits, refusé', a1 !== null && a1.credits === 100 && a1.arbre.degats === 1 && ameliorer({}, 49, 'degats') === null)
const plein: Arbre = { degats: 5 }
verifier('au niveau 5, la maîtrise s’achète (×16)', ameliorer(plein, 800, 'degats')?.arbre.degats === MAITRISE)
verifier('le remboursement rend tout ce que l’arbre a coûté', rembourser({ degats: 2, aimant: 1 }).rendu === 50 + 100 + 50 && depenseDeLArbre({}) === 0)
verifier('relu sans confiance : les inconnues tombent, les niveaux bornés à la maîtrise', JSON.stringify(lireArbre({ degats: 9, zut: 3, aimant: -1, cadence: '2' })) === JSON.stringify({ degats: MAITRISE }))
verifier('la valeur d’une case est celle de son niveau', valeurDe({ degats: 3 }, 'degats') === FOIS_LA_CARTE * carte({ sorte: 'armes' }, 'degats', 'rare').bonus && valeurDe({}, 'degats') === 0)

// LES CARTES S'ADDITIONNENT À L'ARBRE, sans se multiplier
const C0 = VAISSEAU as ConfigVaisseau
const b0 = bonusDeLArbre({ blindage: 5 }, 'humains')
const avecCarte = ajouterLeBonus(b0, carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune'))
const bonusCarte = carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune').bonus
verifier('le blindage de l’arbre et une carte Blindage s’additionnent (une seule entrée, une seule carte comptée)', avecCarte.length === 1 && avecCarte[0].n === 1 && Math.abs(avecLesBonus(C0, avecCarte).coque - C0.coque * (1 + valeurDe({ blindage: 5 }, 'blindage') + bonusCarte)) < 1e-9)
verifier('Réparation : les soins rendent plus (25 % → 37,5 % au rang 5) ; une sauvegarde d’avant garde ses niveaux d’Héritage sur elle', Math.abs(configAvecLArbre(C0, { reparation: 5 }).invasion.soin.part - C0.invasion.soin.part * 1.5) < 1e-9 && lireArbre({ defense: 3 }).reparation === 3)

// CE QUI N'EST PAS UNE CARTE
const cA = configAvecLArbre(C0, { relance: 2, bannissement: 1, verrou: 5, armure: 5, credits: 4, reanimation: 1, cercle: 5, vitesseReanimation: 5 })
verifier('le tri : aucun de base, rien que la case', cA.tri.relances === C0.tri.relances + 2 && cA.tri.bannissements === C0.tri.bannissements + 1 && cA.tri.verrous === C0.tri.verrous + 5 && C0.tri.relances === 0 && C0.tri.bannissements === 0 && C0.tri.verrous === 0)
verifier('la réanimation : 55 % au niveau 1, le cercle +50 %, le compte 45 % plus rapide', cA.invasion.retour.vie === 0.55 && Math.abs(cA.invasion.retour.rayon - C0.invasion.retour.rayon * 1.5) < 1e-9 && Math.abs(cA.invasion.penalite - C0.invasion.penalite / 1.45) < 1e-9)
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
verifier('l’Armure maîtrisée : l’invincibilité après un coup, doublée ; la Réanimation : l’invincibilité du retour, doublée', cM.invulnerabilite === 2 * C0.invulnerabilite && cM.invasion.retour.invincible === 2 * C0.invasion.retour.invincible)
verifier('Attraction maîtrisée : les aimants tombent deux fois plus souvent', Math.abs(cM.invasion.aimant - 2 * C0.invasion.aimant) < 1e-12 && configAvecLArbre(C0, { aimant: 5 }).invasion.aimant === C0.invasion.aimant)
const cC = configAvecLArbre(C0, { credits: 6 })
verifier('les Crédits maîtrisés : les mini-boss et les boss paient triple', recompenseDeFin(cC, 1, tableau, { miniBoss: 1, boss: 1 }).total - recompenseDeFin(cC, 1, tableau, { miniBoss: 0, boss: 0 }).total === Math.round(3 * C0.invasion.recompense.miniBoss * (1 + cC.primeDeCredits)) + Math.round(3 * C0.invasion.recompense.boss * (1 + cC.primeDeCredits))) // (arrondis ligne par ligne, comme la récompense)
const commune = carte({ sorte: 'armes' }, 'degats', 'commune')
verifier('un cran plus rare : commune → peu commune ; la légendaire reste', unCranPlusRare(commune).rarete === 'peuCommune' && unCranPlusRare(carte({ sorte: 'armes' }, 'degats', 'legendaire')).rarete === 'legendaire')
const t0 = { ...triNeuf({ relances: 1, bannissements: 1, verrous: 1 }) }
const trois = [carte({ sorte: 'armes' }, 'degats', 'commune'), carte({ sorte: 'armes' }, 'cadence', 'commune'), carte({ sorte: 'armes' }, 'portee', 'commune')]
const t1 = bannir(t0, trois, 1, true)
verifier('le Bannissement maîtrisé : la carte qui remplace la bannie monte d’un cran, les autres non', cartesDuTri(t1, [carte({ sorte: 'armes' }, 'critique', 'commune')])[1].rarete === 'peuCommune' && cartesDuTri(t1, [carte({ sorte: 'armes' }, 'critique', 'commune')])[0].rarete === 'commune')
const t2 = apresLaPrise(verrouiller(t0, trois, 2), 0, true)
verifier('le Verrou maîtrisé : la verrouillée revient un cran plus rare ; un choix de plus compté', t2.posees[2]?.ta.rarete === 'peuCommune' && t2.choixFaits === 1)

verifier('les rangs 1 à 5 valent deux fois les cartes commune à légendaire : le blindage de faction, la chance de critique en points', valeurDe({ blindage: 1 }, 'blindage') === FOIS_LA_CARTE * carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'commune').bonus && valeurDe({ critique: 5 }, 'critique') === FOIS_LA_CARTE * carte({ sorte: 'armes' }, 'critique', 'legendaire').bonus)

// LE RAYON D'ACTION MAÎTRISÉ : en stationnaire, monte en 2 s ; il accélère, retombe
const cS = configAvecLArbre(C0, { portee: 6 })
const mS = nouveauMonde(cS, 1)
for (let k = 0; k < 60; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 0, y: 0 })
const mi = mS.stationnaire ?? 0
for (let k = 0; k < 200; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 0, y: 0 })
const pleinS = mS.stationnaire ?? 0
for (let k = 0; k < 40; k++) avancerLeMonde(cS, mS, 1 / 60, { x: 1, y: 0 })
const mN = nouveauMonde(C0, 1)
for (let k = 0; k < 60; k++) avancerLeMonde(C0, mN, 1 / 60, { x: 0, y: 0 })
verifier('le Rayon d’action maîtrisé : en stationnaire, à mi-course en 1 s, plein en 2 s ; il accélère, il retombe ; sans la maîtrise, rien', Math.abs(mi - 0.5) < 0.02 && pleinS === 1 && (mS.stationnaire ?? 0) < 0.1 && (mN.stationnaire ?? 0) === 0)

// SAUVETAGE MAÎTRISÉ : le cercle laissé au retour rend 5 % de blindage par seconde à qui y vole, 5 s ; dehors ou après, rien
const cV: ConfigVaisseau = { ...C0, champ: { ...C0.champ, densite: 0 }, station: { ...C0.station, portee: -1 }, derive: { ...C0.derive, premier: 1e9 }, ennemi: { ...C0.ennemi, apparait: 1e9 } }
const soin = (dx: number, depuis: number): number => {
  const w = nouveauMonde(cV, 3)
  w.coque = 0.5 * cV.coque
  w.cerclesDeSauvetage = [{ x: w.vaisseau.x + dx, y: w.vaisseau.y, rayon: 60, nee: w.t, jusque: w.t + SAUVETAGE.duree - depuis }]
  for (let k = 0; k < 60; k++) avancerLeMonde(cV, w, 1 / 60, { x: 0, y: 0 })
  return w.coque / cV.coque
}
verifier(`Sauvetage maîtrisé : dans le cercle, +5 % en 1 s (${(soin(0, 0) * 100).toFixed(1)} %) ; hors du cercle ou cercle éteint, rien`, Math.abs(soin(0, 0) - 0.55) < 0.002 && soin(200, 0) === 0.5 && soin(0, 6) === 0.5)

// RÉPARATION MAÎTRISÉE : un niveau gagné répare 20 % du blindage ; sans la maîtrise, rien
const auNiveau = (arbre: Arbre): [number, number] => {
  const c = configAvecLArbre({ ...cV, invasion: { ...cV.invasion, active: true, sansPortail: true, premiere: 1e9 } }, arbre)
  const w = nouveauMonde(c, 5)
  w.coque = 0.5 * c.coque
  w.pepites.push({ id: 9999, x: w.vaisseau.x, y: w.vaisseau.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 6 } as (typeof w.pepites)[number])
  for (let k = 0; k < 30; k++) avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 })
  return [w.invasion.niveau, w.coque / c.coque]
}
const [nR, coqueR] = auNiveau({ reparation: 6 })
const [nS, coqueS] = auNiveau({})
verifier(`Réparation maîtrisée : niveau ${nR}, blindage ${(coqueR * 100).toFixed(0)} % ; sans elle, niveau ${nS}, ${(coqueS * 100).toFixed(0)} %`, nR === 2 && nS === 2 && Math.abs(coqueR - 0.6) < 0.005 && Math.abs(coqueS - 0.5) < 0.005)

// LA TÉNACITÉ (Keko, 12/12) : une fois par partie, le coup fatal rend 50 % du blindage ; le suivant abat
{
  const cT = configAvecLArbre({ ...C0, coque: 100 } as ConfigVaisseau, { vitesseReanimation: MAITRISE })
  const w = nouveauMonde(cT, 3)
  w.coque = 10
  const evs: { type: string }[] = []
  encaisser(cT, w, 0, 0, 50, evs as never)
  const sauve = w.phase === 'vol' && Math.abs(w.coque - cT.coque * TENACITE.blindage) < 1e-9 && evs.some((e) => e.type === 'tenacite')
  w.intouchableJusque = -1
  encaisser(cT, w, 0, 0, 1e6, evs as never)
  const w2 = nouveauMonde(configAvecLArbre({ ...C0, coque: 100 } as ConfigVaisseau, {}), 3)
  encaisser(configAvecLArbre({ ...C0, coque: 100 } as ConfigVaisseau, {}), w2, 0, 0, 1e6, [])
  verifier(`Ténacité maîtrisée : le premier coup fatal laisse ${TENACITE.blindage * 100} % du blindage (${sauve}), le second abat (${w.phase}) ; sans elle, abattu (${w2.phase})`, sauve && w.phase === 'perdu' && w2.phase === 'perdu')
}

verifier('Ingénierie maîtrisée : la première amélioration est épique ou mieux — une commune, une rare passent épiques, une légendaire reste', auMoinsEpique(carte({ sorte: 'armes' }, 'degats', 'commune')).rarete === 'epique' && auMoinsEpique(carte({ sorte: 'armes' }, 'degats', 'rare')).rarete === 'epique' && auMoinsEpique(carte({ sorte: 'armes' }, 'degats', 'legendaire')).rarete === 'legendaire')

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
