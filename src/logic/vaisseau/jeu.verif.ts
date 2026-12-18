/**
 * Vérifications du vaisseau, sans navigateur : le temps est injecté.
 */
import { armeAmelioree, proposer } from './talents.ts'
import { vieDuSegment, anneauVulnerable, blesser, abattreLEnnemi, filsDesTisseurs, lierLesVies, enLAir, remettreUnPilote, vaisseauxEnVol, vieAPlusieurs, ELEMENTAIRES, reductionDAffaiblissement, formeDeLaFlaque, formeDuGivre, faiblesseDe, menaceAIntercepter, intercepteur, croissanceDuSegment, type SorteDEvenement, type Monde, type Averse, vivantsMaxDe, SORTES_D_INSECTES, larvesDe, porteeTentaculaire, probaDeCritique, TRAJECTOIRE_DU_MISSILE, type Arme, placeDuDrone, recompenseDeFin, tableauVide, chanceDePlaque, ajouterUnPilote, avancerLEquipage, etatDuPilote, partDe, palierDeLaPartie, gabaritDInsecte, rayonDe, rocheDeLaTempete, vieMultipliee, cadenceDeLaVague, asteroideDeLaCase, coupeDUnCube, asteroidesAutour, avancer, avancerLeMonde, encaisser, purger, impactDuRayon, impactsDuRayon, lancerLaBombe, larguer, porteeDeLaBombe, MINERAIS, nouveauMonde, nouveauVaisseau, solidite, voler, totalDe, stationDeLaCase, stationLaPlusProche, VAISSEAU, verrouiller, ennemiLePlusProche, type ConfigVaisseau, type Ennemi, type Evenement, type Obus, type Vaisseau, xpDuNiveau, gemmesDuButin, tire, type Pepite, type SorteDInsecte, rocheDeLAverse, faireNaitreLeSerpent, tirerLesEvenements, poserLEvenement, vieDUnNid, superCristauxDe, gemmesSerties, cristauxDeLaViolette, soignerParLesGardiens, cargaisonVide } from './jeu.ts'
import { acheter, configDuHangar, hangarNeuf, monter, pieceDe } from './hangar.ts'
import { allegerLEnnemi, autourDe, depuisTexte, restaurerLEnnemi, retirerLesPilotes, retirerUnPilote, versTexte, vuDu, vuDuSecond } from './reseau.ts'

/** Les règles sont vérifiées SANS la zone calme de la base (le rival naît où que soit le joueur) et AVEC les extracteurs par case (éteints en jeu pour l'instant) ; la base et la station seule ont leurs propres vérifications, plus bas. */
const C: ConfigVaisseau = { ...VAISSEAU, base: { ...VAISSEAU.base, calme: 0 }, station: { ...VAISSEAU.station, seule: false } }

/**
 * « TOUT CRITIQUE » pour un test (Keko, 26/11 : chaque point de chance est un tirage à 1 %, 100 % n'est plus certain — voir
 * `probaDeCritique`) : 3 000 points, un coup sur 10¹³ n'est pas critique.
 */
const TOUT_CRITIQUE = 30

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('vaisseau')
const immobile = avancer(C, nouveauVaisseau(), 1, { x: 0, y: 0 }).vaisseau
/** La valeur d'un tas de pépites (au vortex, une gemme vaut 1, 3 ou 10 — voir `invasion.gemmes`). */
const valeurDes = (ps: Pepite[]): number => ps.reduce((n, p) => n + (p.valeur ?? 1), 0)
verifier('sans manche, il ne bouge pas', immobile.x === 0 && immobile.y === 0 && immobile.poussee === 0)

let v: Vaisseau = nouveauVaisseau()
for (let i = 0; i < 60; i++) v = avancer(C, v, 1 / 60, { x: 1, y: 0 }).vaisseau
verifier('poussé à droite une seconde, il va à droite et prend de la vitesse', v.x > 20 && v.vx > 30)
verifier('le nez se tourne vers la droite', Math.abs(v.cap) < 0.05)
for (let i = 0; i < 600; i++) v = avancer(C, v, 1 / 60, { x: 1, y: 0 }).vaisseau
verifier('la vitesse est plafonnée', Math.hypot(v.vx, v.vy) <= C.vitesseMax + 1e-6)
const glisse = avancer(C, v, 2, { x: 0, y: 0 }).vaisseau
verifier('manche lâché, il glisse en freinant à peine', glisse.vx > 0.2 * v.vx && glisse.vx < v.vx)

verifier('le champ est déterministe', JSON.stringify(asteroideDeLaCase(C, 3, -2)) === JSON.stringify(asteroideDeLaCase(C, 3, -2)))
const autour = asteroidesAutour(C, 0, 0, 400)
verifier('il y a des astéroïdes autour du départ, aucun dans le vide du départ', autour.length > 5 && autour.every((a) => Math.hypot(a.x, a.y) >= C.base.rayon))
verifier('tous ont un rayon dans les bornes', autour.every((a) => a.rayon >= C.champ.rayonMin && a.rayon <= C.champ.rayonMax))

// un choc : le vaisseau posé dans un astéroïde en sort, et le choc est rapporté
const a = autour[0]
const dedans: Vaisseau = { ...nouveauVaisseau(), x: a.x - a.rayon + 1, y: a.y, vx: 50, vy: 0 }
const choc = avancer(C, dedans, 1 / 60, { x: 0, y: 0 })
verifier('un choc repousse le vaisseau hors de l’astéroïde', Math.hypot(choc.vaisseau.x - a.x, choc.vaisseau.y - a.y) >= a.rayon + C.rayon - 1e-6)
verifier('et rend un rebond', choc.chocs.length === 1 && choc.vaisseau.vx < 0)
// s'appuyer doucement contre la roche n'est pas un choc, et un contact qui dure n'en refait pas
const appui: Vaisseau = { ...nouveauVaisseau(), x: a.x - a.rayon - C.rayon + 0.5, y: a.y, vx: 4, vy: 0 }
verifier('un contact doux ne fait pas de choc', avancer(C, appui, 1 / 60, { x: 1, y: 0 }).chocs.length === 0)
const deja: Vaisseau = { ...dedans, contact: a.id }
verifier('un contact qui dure ne refait pas de choc', avancer(C, deja, 1 / 60, { x: 0, y: 0 }).chocs.length === 0)

// le forage : posé près d'une roche, le laser la vise ; il la creuse à son débit ; elle éclate en pépites, qui montent à bord
const compter = (evs: Evenement[], type: Evenement['type']) => evs.filter((e) => e.type === type).length
const m = nouveauMonde()
m.prochainEnnemiA = 1e9 // pas d'ennemi pour ce test
m.vaisseau = { ...nouveauVaisseau(), x: a.x - a.rayon - 20, y: a.y }
avancerLeMonde(C, m, 1 / 60, { x: 0, y: 0 })
verifier('à portée, le laser vise la roche la plus proche, sur sa surface', m.forage !== null && m.forage.cible === a.id && Math.abs(Math.hypot(m.forage.x - a.x, m.forage.y - a.y) - a.rayon) < 0.01)
const loin = nouveauMonde()
loin.prochainEnnemiA = 1e9
loin.vaisseau = { ...nouveauVaisseau(), x: a.x - a.rayon - C.forage.portee - 30, y: a.y }
avancerLeMonde(C, loin, 1 / 60, { x: 0, y: 0 })
verifier('hors de portée, pas de forage', loin.forage === null)
let eclats = 0
let pas = 0
while (eclats === 0 && pas < 2000) {
  eclats += compter(avancerLeMonde(C, m, 1 / 60, { x: 0, y: 0 }).evenements, 'eclat')
  pas++
}
const attendu = solidite(C, a) / C.forage.debit
verifier('la roche éclate quand sa solidité est creusée', eclats === 1 && Math.abs(pas / 60 - attendu) < 0.1)
verifier('elle est partie et a laissé des pépites', m.detruits.has(a.id) && m.pepites.length >= 1 && m.forage === null)
let ramasses = 0
for (let i = 0; i < 600 && m.pepites.length > 0; i++) ramasses += compter(avancerLeMonde(C, m, 1 / 60, { x: 0, y: 0 }).evenements, 'ramasse')
verifier('les pépites viennent au vaisseau et montent à bord', m.pepites.length === 0 && ramasses >= 1 && m.minerai === ramasses)
verifier('la cargaison dit le minerai de chaque pépite', totalDe(m.cargaison) === m.minerai && m.cargaison[a.minerai] >= 1)
// LES FILONS (Keko) : chaque roche a un minerai et une richesse ; l'or et le cristal sont plus fréquents loin du départ
const pres = asteroidesAutour(C, 0, 0, 1500)
const loinDuDepart = asteroidesAutour(C, 9000, 9000, 1500)
const saine = (r: { minerai: string; richesse: number }) => (MINERAIS as readonly string[]).includes(r.minerai) && r.richesse >= 0.25 && r.richesse <= 1
const partRare = (l: { minerai: string }[]) => l.filter((r) => r.minerai !== 'fer').length / l.length
verifier('chaque roche porte un minerai et une richesse', pres.length > 50 && pres.every(saine) && loinDuDepart.every(saine))
verifier('l’or et le cristal sont plus fréquents loin du départ', partRare(loinDuDepart) > partRare(pres) + 0.1 && pres.some((r) => r.minerai === 'cristal'))
// la roche partie ne repousse plus : on traverse son ancienne place
m.vaisseau = { ...m.vaisseau, x: a.x, y: a.y, vx: 0, vy: 0 }
const traverse = avancerLeMonde(C, m, 1 / 60, { x: 0, y: 0 })
verifier('une roche détruite ne repousse plus le vaisseau', traverse.chocs.length === 0 && Math.abs(m.vaisseau.x - a.x) < 0.01 && Math.abs(m.vaisseau.y - a.y) < 0.01)

// L'ENNEMI : il apparaît à l'heure dite au loin, mine quand le joueur est loin, chasse et tire quand il est près
const w = nouveauMonde()
let apparu: Evenement | undefined
for (let i = 0; i < Math.ceil(C.ennemi.apparait * 60) + 2 && apparu === undefined; i++) apparu = avancerLeMonde(C, w, 1 / 60, { x: 0, y: 0 }).evenements.find((e) => e.type === 'ennemiApparait')
verifier('l’ennemi apparaît à l’heure dite, au loin', apparu !== undefined && w.ennemis.length === 1 && Math.abs(Math.hypot(w.ennemis[0].corps.x, w.ennemis[0].corps.y) - C.ennemi.distance) < 1)
let aMine = false
/** Sa première roche, et où il était en la creusant (plus tard, chargé, il en choisit d'autres ou fuit). */
let premiere: { roche: number | null; x: number; y: number } | null = null
let tirLoin = false
let tirs = 0
for (let i = 0; i < 60 * 25; i++) {
  const r = avancerLeMonde(C, w, 1 / 60, { x: 0, y: 0 })
  const e = w.ennemis[0]
  if (e === undefined) break
  if (e.fait === 'mine' && e.forage !== null) {
    aMine = true
    if (premiere === null) premiere = { roche: e.roche, x: e.corps.x, y: e.corps.y }
  }
  if (compter(r.evenements, 'tir') > 0 && Math.hypot(e.corps.x - w.vaisseau.x, e.corps.y - w.vaisseau.y) > C.ennemi.voit + 1) tirLoin = true
  tirs += compter(r.evenements, 'tir')
}
verifier('il trouve une roche et la mine', aMine)
const roches = asteroidesAutour(C, 0, 0, 900)
const laRoche = roches.find((r) => r.id === premiere?.roche)
verifier('et c’est une roche près de LUI, là où il rôde', laRoche !== undefined && premiere !== null && Math.hypot(laRoche.x - premiere.x, laRoche.y - premiere.y) - laRoche.rayon <= C.ennemi.cherche && Math.hypot(laRoche.x, laRoche.y) - laRoche.rayon <= C.ennemi.rode)
verifier('il rôde sans se perdre (de roche en roche il reste dans sa laisse)', w.ennemis.length === 1 && Math.hypot(w.ennemis[0].corps.x, w.ennemis[0].corps.y) < C.ennemi.rode + C.ennemi.cherche)
verifier('il ne tire jamais sur un joueur qu’il ne voit pas', !tirLoin)
// le joueur se pose à côté de lui : il chasse, tire, et les traits percent la coque
const e0 = w.ennemis[0]
e0.butin = 0 // (en 25 s de mine il s'est chargé, et chargé il fuirait)
w.vaisseau = { ...nouveauVaisseau(), x: e0.corps.x + C.ennemi.tient, y: e0.corps.y }
w.detruits = new Set(asteroidesAutour(C, w.vaisseau.x, w.vaisseau.y, 300).map((r) => r.id)) // le champ dégagé : rien n'arrête les traits
let touches = 0
tirs = 0
w.coque = C.coque // (il a pu tirer sur le joueur immobile pendant la phase de mine : on repart d'une coque neuve)
for (let i = 0; i < 60 * 14 && w.coque > 1; i++) {
  const r = avancerLeMonde(C, w, 1 / 60, { x: 0, y: 0 })
  tirs += compter(r.evenements, 'tir')
  touches += compter(r.evenements, 'touche')
}
verifier('le joueur à portée, il chasse et tire', w.ennemis[0]?.fait === 'chasse' && tirs >= 3)
verifier('ses traits percent la coque', touches >= 1 && w.coque === C.coque - touches)
// SON LASER NE L'ATTAQUE PAS (Keko) : tenu à portée de forage du joueur, en vue, il tire mais ne pose pas de rayon sur lui
const brule = nouveauMonde()
brule.prochainEnnemiA = 0
avancerLeMonde(C, brule, 1 / 60, { x: 0, y: 0 })
brule.detruits = new Set(asteroidesAutour(C, 0, 0, 400).map((r) => r.id))
brule.coque = C.coque
let rayonSurLeJoueur = false
let coqueEntiere = true
for (let i = 0; i < 90; i++) {
  const en = brule.ennemis[0]
  en.corps = { ...en.corps, x: brule.vaisseau.x - (C.forage.portee - 10), y: brule.vaisseau.y, vx: 0, vy: 0 }
  en.pv = C.ennemi.pv // (le laser du joueur le creuse : on le garde en vie)
  avancerLeMonde(C, brule, 1 / 60, { x: 0, y: 0 })
  if (brule.ennemis[0]?.forage !== null) rayonSurLeJoueur = true
  if (brule.coque !== Math.round(brule.coque)) coqueEntiere = false // (seuls ses traits, entiers, l'entament)
  brule.tirs = []
}
verifier('à portée de forage, en chasse, le rival ne pose pas son laser sur le joueur', !rayonSurLeJoueur && coqueEntiere && brule.ennemis[0].fait === 'chasse')
// LA FOREUSE NE SERT QU'AUX ROCHES (Keko) : collé au rival sans arme, le laser ne l'entame pas ; AVEC UN CANON, il l'abat
const RICHE = 99999
// (LES MISSILES SONT UNE ARME LOURDE depuis le 14/11, que seul le cuirassé porte : ces vérifications-ci, qui s'en servent
// comme d'une arme quelconque sur les petits châssis, les prennent pour légers — le calibre est vérifié dans `flotte.verif.ts`)
pieceDe('arme-missiles')!.lourde = false
const armer = (...ids: string[]): ConfigVaisseau => configDuHangar(C, ids.reduce((h, id) => monter(acheter(h, RICHE, id)!.hangar, id), hangarNeuf()))
const poserPres = (cfg: ConfigVaisseau) => {
  const z = nouveauMonde(cfg)
  z.prochainEnnemiA = 0
  avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
  const en = z.ennemis[0]
  z.vaisseau = { ...nouveauVaisseau(), x: en.corps.x + 30, y: en.corps.y }
  z.detruits = new Set(asteroidesAutour(cfg, z.vaisseau.x, z.vaisseau.y, 300).map((r) => r.id))
  z.coque = 1000 // (le rival tire : on regarde le rival, pas la coque)
  return z
}
const sansArme = poserPres(C)
let rayonSurLeRival = false
for (let i = 0; i < 60 * 3; i++) {
  avancerLeMonde(C, sansArme, 1 / 60, { x: 0, y: 0 })
  if (sansArme.forage !== null && sansArme.forage.sorte !== 'roche') rayonSurLeRival = true
}
verifier('sans arme, collé au rival trois secondes, le laser ne l’entame pas', !rayonSurLeRival && sansArme.ennemis.length === 1 && sansArme.ennemis[0].pv === C.ennemi.pv && sansArme.obus.length === 0)
const canon = armer('arme-canon')
const z = poserPres(canon)
let abattu = 0
let obus = 0
let touchesRival = 0
let pasZ = 0
while (abattu === 0 && pasZ < 60 * 20) {
  const r = avancerLeMonde(canon, z, 1 / 60, { x: 0, y: 0 })
  abattu += compter(r.evenements, 'ennemiDetruit')
  obus += compter(r.evenements, 'obus')
  touchesRival += compter(r.evenements, 'ennemiTouche')
  pasZ++
}
verifier('avec un canon, les obus partent seuls, touchent le rival et l’abattent (il rend ses pépites)', abattu === 1 && obus >= Math.ceil(C.ennemi.pv / 6) && touchesRival >= Math.ceil(C.ennemi.pv / 6) && z.ennemis.length === 0 && z.pepites.length >= C.ennemi.butinRendu)
verifier('la coque de série porte une arme, la blindée deux', armer('arme-canon', 'arme-rafale').armes.length === 1 && armer('coque-2', 'arme-canon', 'arme-rafale', 'arme-missiles').armes.length === 2)
const missiles = armer('arme-missiles')
const zm = poserPres(missiles)
zm.vaisseau = { ...zm.vaisseau, x: zm.ennemis[0].corps.x + 150, y: zm.ennemis[0].corps.y + 40 } // (plus loin que le canon, de biais)
zm.detruits = new Set(asteroidesAutour(missiles, zm.vaisseau.x, zm.vaisseau.y, 400).map((r) => r.id))
let toucheMissile = 0
for (let i = 0; i < 60 * 6 && toucheMissile === 0; i++) toucheMissile += compter(avancerLeMonde(missiles, zm, 1 / 60, { x: 0, y: 0 }).evenements, 'ennemiTouche')
verifier('un missile guidé rattrape le rival de loin', toucheMissile >= 1)
// LE BOUCLIER (la coque à bouclier) prend les traits avant la coque, puis se recharge — des traits posés à la main : le
// rival en chasse recule à 80 et sa dispersion fait manquer un trait sur deux, rien de mesurable
const bouclier = armer('coque-3')
const zb = nouveauMonde(bouclier)
zb.prochainEnnemiA = 1e9
zb.detruits = new Set(asteroidesAutour(bouclier, 0, 0, 300).map((r) => r.id))
let absorbes = 0
let touchesCoque = 0
for (let n = 0; n < 3; n++) {
  zb.intouchableJusque = -1 // (on éprouve le bouclier, pas l'invulnérabilité qui suit un coup)
  zb.tirs.push({ id: 900 + n, x: -12, y: 0, vx: 120, vy: 0, vie: 1 })
  for (let i = 0; i < 30 && zb.tirs.length > 0; i++) {
    const r = avancerLeMonde(bouclier, zb, 1 / 60, { x: 0, y: 0 })
    absorbes += compter(r.evenements, 'bouclier')
    touchesCoque += compter(r.evenements, 'touche')
  }
}
verifier('le bouclier prend les deux premiers traits, la coque le troisième', absorbes === 2 && touchesCoque === 1 && zb.coque === bouclier.coque - 1 && zb.bouclier < 1)
for (let i = 0; i < 60 * (bouclier.bouclier.delai + 2 / bouclier.bouclier.regain + 1); i++) avancerLeMonde(bouclier, zb, 1 / 60, { x: 0, y: 0 })
verifier('sans coup, le bouclier se recharge en entier', zb.bouclier === bouclier.bouclier.points)
// … ET UNE FRACTION DE BOUCLIER COMPTE (Keko, 13/11) : 0,3 de bouclier et un trait d'un point — la coque perd 0,7
zb.bouclier = 0.3
zb.toucheA = zb.t // (un coup tout juste reçu : il ne se recharge pas pendant le vol du trait)
const coqueAvantLaFraction = zb.coque
zb.tirs.push({ id: 950, x: -12, y: 0, vx: 120, vy: 0, vie: 1 })
for (let i = 0; i < 30 && zb.tirs.length > 0; i++) avancerLeMonde(bouclier, zb, 1 / 60, { x: 0, y: 0 })
verifier('une fraction de bouclier prend sa part du coup, la coque le reste', zb.bouclier === 0 && Math.abs(zb.coque - (coqueAvantLaFraction - 0.7)) < 1e-9)
// LA MARCHE ARRIÈRE (Keko, 13/11) : pousser droit derrière le nez ne donne qu'une part de la poussée d'une marche avant
// (`marcheArriere`) ; de côté, toute la poussée ; avec ou sans regard — sans lui, le temps que le nez tourne
{
  const haut = { x: 0, y: -1 }
  const pas = (dir: { x: number; y: number }, regard?: { x: number; y: number }): number => {
    const r = voler(C, C, nouveauVaisseau(), 1 / 60, dir, new Set(), regard).vaisseau
    return Math.hypot(r.vx, r.vy)
  }
  const avant = pas({ x: 0, y: -1 }, haut)
  verifier('nez tenu, la marche arrière pousse à la part voulue', Math.abs(pas({ x: 0, y: 1 }, haut) / avant - C.marcheArriere) < 1e-6)
  verifier('nez tenu, glisser de côté pousse à fond', Math.abs(pas({ x: 1, y: 0 }, haut) / avant - 1) < 1e-6)
  verifier('sans regard aussi, pousser derrière le nez pousse à la part voulue', Math.abs(pas({ x: 0, y: 1 }) / avant - C.marcheArriere) < 1e-6)
  // (… et LA MANIABILITÉ SE SENT : un demi-tour d'un seul manche est plus vif avec un nez qui tourne vite)
  const demiTour = (rotation: number): number => {
    let w = nouveauVaisseau()
    for (let i = 0; i < 30; i++) w = voler({ ...C, rotation }, { ...C, rotation }, w, 1 / 60, { x: 0, y: 1 }, new Set()).vaisseau
    return w.vy
  }
  verifier('d’un seul manche, un demi-tour va plus vite avec un nez plus maniable', demiTour(C.rotation * 2) > demiTour(C.rotation) * 1.02 && demiTour(C.rotation) > demiTour(C.rotation / 2) * 1.02)
}
// DEUX FOREUSES (Keko, 13/11) : chacune creuse la roche la plus proche DE SA PLACE — posées de part et d'autre du
// vaisseau, entre deux roches, elles en creusent deux à la fois
{
  const cfg = { ...VAISSEAU, foreuses: [{ debit: 1, portee: 1, outil: 0, cran: 1, place: { x: 0, y: -30 } }, { debit: 1, portee: 1, outil: 1, cran: 1, place: { x: 0, y: 30 } }] }
  const w = nouveauMonde(cfg)
  w.prochainEnnemiA = 1e9
  const roches = asteroidesAutour(cfg, 0, 0, 900).filter((r) => Math.hypot(r.x, r.y) > 150)
  const [r1] = roches
  // (le vaisseau est posé à côté d'une roche, le nez vers +x : sa foreuse de gauche est à −y… on vérifie surtout que
  // chaque laser part de sa place et prend la roche la plus proche d'elle)
  w.vaisseau = { ...nouveauVaisseau(), x: r1.x - r1.rayon - 20, y: r1.y, cap: 0 }
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const cibles = w.forages.map((f) => f?.cible ?? -1)
  verifier('deux foreuses : deux lasers, un par foreuse, chacun sur une roche à sa portée (ou aucun)', w.forages.length === 2 && cibles.some((id) => id === r1.id) && w.forage !== null)
  const seule = { ...VAISSEAU, foreuses: [{ debit: 1, portee: 1, outil: 0, cran: 1 }] }
  const w2 = nouveauMonde(seule)
  w2.prochainEnnemiA = 1e9
  w2.vaisseau = { ...nouveauVaisseau(), x: r1.x - r1.rayon - 20, y: r1.y, cap: 0 }
  avancerLeMonde(seule, w2, 1 / 60, { x: 0, y: 0 })
  const w3 = nouveauMonde(VAISSEAU)
  w3.prochainEnnemiA = 1e9
  w3.vaisseau = { ...nouveauVaisseau(), x: r1.x - r1.rayon - 20, y: r1.y, cap: 0 }
  avancerLeMonde(VAISSEAU, w3, 1 / 60, { x: 0, y: 0 })
  verifier('une seule foreuse au centre creuse comme le foreur unique d’avant', JSON.stringify(w2.forage) === JSON.stringify(w3.forage) && w2.forage !== null)
}
// L'INVASION (le jeu du vortex) : des vagues d'insectes marchent vers le portail, au centre, et le traversent ;
// approchés, ils chassent le joueur, le mordent, et le lâchent s'ils sont entraînés trop loin
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true }, ennemi: { ...VAISSEAU.ennemi, pv: 6, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  const loin = (w: ReturnType<typeof nouveauMonde>): void => {
    w.vaisseau = { ...nouveauVaisseau(), x: 5000, y: 5000 }
  }
  const w = nouveauMonde(cfg, 7)
  loin(w)
  let vagues = 0
  let traverses = 0
  let nes = 0
  for (let i = 0; i < 60 * 40; i++) {
    const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    loin(w)
    vagues += compter(r.evenements, 'vague')
    traverses += compter(r.evenements, 'traverse')
    nes += compter(r.evenements, 'ennemiApparait')
  }
  verifier('l’invasion : une vague naît sur le cercle, ses insectes marchent au portail et le traversent ; la suivante vient après, plus nombreuse', vagues >= 2 && nes >= cfg.invasion.vague + 1 && traverses >= cfg.invasion.vague && w.invasion.passes === traverses && w.invasion.vague === vagues)
  // l'aggro : le joueur posé près d'un insecte en marche
  const z = nouveauMonde(cfg, 7)
  loin(z)
  for (let i = 0; i < 60 * 6 && z.ennemis.length === 0; i++) {
    avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
    loin(z)
  }
  const ins = z.ennemis[0]
  z.coque = 1000
  z.vaisseau = { ...nouveauVaisseau(), x: ins.corps.x + 30, y: ins.corps.y }
  avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
  const pris = ins.fait === 'aggro'
  for (let i = 0; i < 60 * 3; i++) avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
  verifier('approché, l’insecte prend le joueur en chasse, le rejoint et le mord', pris && Math.hypot(ins.corps.x - z.vaisseau.x, ins.corps.y - z.vaisseau.y) < 20 && z.coque < 1000)
  // (IL POURSUIT TRÈS LOIN — Keko, 16/11 : plus de laisse autour du portail ; il ne lâche que quand le joueur s'éloigne trop
  // de LUI) : le joueur file à 1 500 du portail, l'insecte à 150 derrière lui — il chasse toujours ; puis le joueur saute à
  // `lache` + 40 de l'insecte — il lâche
  ins.corps = { ...ins.corps, x: 1350, y: 0, vx: 0, vy: 0 }
  z.vaisseau = { ...z.vaisseau, x: 1500, y: 0, vx: 0, vy: 0 }
  avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
  const tient = ins.fait === 'aggro'
  z.vaisseau = { ...z.vaisseau, x: ins.corps.x + cfg.invasion.lache + 40, y: 0, vx: 0, vy: 0 }
  avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
  verifier('une grande zone d’aggro ; loin du portail (à 1 500), il poursuit toujours le joueur qui reste à portée de lui ; il ne lâche que quand le joueur s’éloigne trop de lui', cfg.invasion.aggro >= 150 && tient && ins.fait === 'marche')
  // (CE QUE LE VAISSEAU POSE L'ATTIRE SUR LUI — Keko, 20/11) : le joueur loin de l'insecte, hors de toute aggro ; une
  // tourelle posée à 30 de l'insecte (sa portée, 75) le fait chasser le vaisseau — même au-delà de `lache` ; sans elle, il marche
  {
    const tourelle = { id: 'tourelle', cadence: 0.8, degats: 0, portee: 75, vitesse: 220, vie: 0.5, dispersion: 0, guide: false, pose: { tous: 1e9, ecart: 28, max: 5, duree: 18, pivot: 8, jet: 34, vol: 0.4 } }
    const cfgT = { ...cfg, armes: [tourelle] }
    const essai = (pose: 'tourelle' | 'flaque' | null): Ennemi['fait'] => {
      const w = nouveauMonde(cfgT, 7)
      loin(w)
      for (let i = 0; i < 60 * 6 && w.ennemis.length === 0; i++) avancerLeMonde(cfgT, w, 1 / 60, { x: 0, y: 0 }), loin(w)
      const e = w.ennemis[0]
      w.vaisseau = { ...nouveauVaisseau(), x: e.corps.x + cfg.invasion.lache + 100, y: e.corps.y }
      if (pose === 'flaque') w.flaques.push({ id: 998, x: e.corps.x + 5, y: e.corps.y, nee: w.t, rayon: 14, duree: 4, dps: 0, brulure: 0, dpsBrulure: 0 })
      if (pose === 'tourelle') w.tourelles.push({ id: 999, x: e.corps.x + 30, y: e.corps.y, nee: w.t, cap: 0, tirA: 1e9, arme: 0, x0: e.corps.x + 30, y0: e.corps.y, lancee: w.t, deployee: true })
      avancerLeMonde(cfgT, w, 1 / 60, { x: 0, y: 0 })
      avancerLeMonde(cfgT, w, 1 / 60, { x: 0, y: 0 })
      return e.fait
    }
    verifier('un insecte à portée d’une tourelle posée — ou dans une flaque de feu — prend le vaisseau en chasse, même loin de lui ; sans elles, il marche au portail', essai('tourelle') === 'aggro' && essai('flaque') === 'aggro' && essai(null) === 'marche')
  }
  // le contour du portail téléporte, même un insecte en chasse
  const c2 = nouveauMonde(cfg, 7)
  loin(c2)
  for (let i = 0; i < 60 * 6 && c2.ennemis.length === 0; i++) {
    avancerLeMonde(cfg, c2, 1 / 60, { x: 0, y: 0 })
    loin(c2)
  }
  const chasseur = c2.ennemis[0]
  c2.coque = 1000
  chasseur.corps = { ...chasseur.corps, x: cfg.invasion.portail + 20, y: 0, vx: 0, vy: 0 }
  c2.vaisseau = { ...nouveauVaisseau(), x: -40, y: 0 } // (de l'autre côté du portail : il le traverse pour venir)
  let pasChasse = 0
  let franchis = 0
  for (let i = 0; i < 60 * 4 && franchis === 0; i++) {
    franchis += compter(avancerLeMonde(cfg, c2, 1 / 60, { x: 0, y: 0 }).evenements, 'traverse')
    if (i === 0) pasChasse = chasseur.fait === 'aggro' ? 1 : 0
  }
  verifier('un insecte EN CHASSE qui touche le contour du portail est téléporté : il compte comme passé', pasChasse === 1 && franchis === 1 && c2.invasion.passes === 1 && c2.ennemis.length === 0)
  // LA MORT N'EST PAS LA FIN : abattu, le joueur revient au portail après la pénalité ; le monde a continué
  const mort = nouveauMonde(cfg, 7)
  mort.coque = 0.5
  loin(mort)
  for (let i = 0; i < 60 * 6 && mort.ennemis.length === 0; i++) {
    avancerLeMonde(cfg, mort, 1 / 60, { x: 0, y: 0 })
    loin(mort)
  }
  const tueur = mort.ennemis[0]
  mort.vaisseau = { ...nouveauVaisseau(), x: tueur.corps.x + 8, y: tueur.corps.y }
  let perdus = 0
  for (let i = 0; i < 60 * 3 && mort.phase === 'vol'; i++) perdus += compter(avancerLeMonde(cfg, mort, 1 / 60, { x: 0, y: 0 }).evenements, 'perdu')
  const tMort = mort.t
  let retours = 0
  for (let i = 0; i < 60 * (cfg.invasion.penalite + 1); i++) retours += compter(avancerLeMonde(cfg, mort, 1 / 60, { x: 0, y: 0 }).evenements, 'retour')
  verifier('abattu, le joueur revient au portail après la pénalité, blindage et bouclier pleins ; le temps a continué', perdus === 1 && retours === 1 && mort.phase === 'vol' && mort.coque === cfg.coque && Math.hypot(mort.vaisseau.x, mort.vaisseau.y) < 60 && mort.t > tMort + cfg.invasion.penalite - 0.1)
  // L'EXPÉRIENCE : une pépite ramassée, un point ; la barre pleine, un niveau — et rien ne va en soute
  const xp = nouveauMonde(cfg, 7)
  xp.vaisseau = { ...nouveauVaisseau(), x: 2000, y: 0 }
  for (let k = 0; k < xpDuNiveau(cfg, 1) + 1; k++) xp.pepites.push({ id: 900 + k, x: 2000 + k, y: 1, vx: 0, vy: 0, graine: k, minerai: 'fer' })
  let niveaux = 0
  for (let i = 0; i < 60; i++) niveaux += compter(avancerLeMonde(cfg, xp, 1 / 60, { x: 0, y: 0 }).evenements, 'niveau')
  verifier('l’expérience : la barre pleine fait un niveau, le surplus reste ; la soute ne reçoit rien', niveaux === 1 && xp.invasion.niveau === 2 && xp.invasion.xp === 1 && xp.minerai === 0 && xpDuNiveau(cfg, 2) > xpDuNiveau(cfg, 1))
  // (LA COURBE EXPONENTIELLE — Keko, 04/12 : voir `xpCourbe`) : l'expérience de sa partie au boss battu niveau 75 (16 607,
  // la courbe du 03/12) mène au 49 ; celle du niveau 20 (874), toujours au 20 ; les premiers niveaux aussi rapides
  {
    const niveauAvec = (pts: number): number => {
      let n = 1
      while (pts >= xpDuNiveau(cfg, n)) (pts -= xpDuNiveau(cfg, n), n++)
      return n
    }
    // (… MOINS VITE AU DÉBUT, LE MÊME NIVEAU AU BOUT — Keko, 14/12 : l'expérience du niveau 10 de la courbe d'avant (198)
    // mène avant le 10 ; celle de son niveau 55 (27 270), toujours au 55)
    const [a10, a55] = [niveauAvec(198 + 5), niveauAvec(27270)]
    verifier(`la courbe d'expérience : l'ancien niveau 10 mène au ${a10}, l'ancien 55 au ${a55} ; les trois premiers niveaux ${[1, 2, 3].map((n) => xpDuNiveau(cfg, n)).join(', ')}`, a10 >= 7 && a10 <= 9 && a55 >= 54 && a55 <= 56 && xpDuNiveau(cfg, 1) === 5)
  }
  // LA VIE DU PORTAIL : chaque insecte passé lui enlève un pour cent ; à zéro, la partie est finie et plus rien n'avance
  const fragile = { ...cfg, invasion: { ...cfg.invasion, viePortail: 2 } }
  const f = nouveauMonde(fragile, 7)
  loin(f)
  let fins = 0
  let vieApresUn = -1
  for (let i = 0; i < 60 * 60 && fins === 0; i++) {
    const r = avancerLeMonde(fragile, f, 1 / 60, { x: 0, y: 0 })
    loin(f)
    if (f.invasion.passes === 1 && vieApresUn < 0) vieApresUn = f.invasion.vie
    fins += compter(r.evenements, 'fin')
  }
  const tFin = f.t
  avancerLeMonde(fragile, f, 1, { x: 0, y: 0 })
  verifier('le portail commence à 100 %, perd un pour cent par insecte passé ; à zéro, la partie est finie et le monde s’arrête', nouveauMonde(cfg, 7).invasion.vie === 100 && vieApresUn === 1 && fins === 1 && f.invasion.vie === 0 && f.invasion.finie && f.t === tFin)
  // UNE VAGUE VIENT D'UN SEUL CADRAN (un par joueur) : tous ses insectes naissent dans le même quart du monde
  const cadranDe = (x: number, y: number): number => Math.floor((((Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)))
  const parVague = (joueurs: number): Set<number>[] => {
    const cf = { ...cfg, invasion: { ...cfg.invasion, joueurs } }
    const q = nouveauMonde(cf, 7)
    loin(q)
    const vus: Set<number>[] = []
    for (let i = 0; i < 60 * 70; i++) {
      const r = avancerLeMonde(cf, q, 1 / 60, { x: 0, y: 0 })
      loin(q)
      for (const e of r.evenements) {
        if (e.type === 'vague') vus.push(new Set())
        if (e.type === 'ennemiApparait') vus[vus.length - 1].add(cadranDe(e.x, e.y))
      }
    }
    return vus
  }
  const seul = parVague(1)
  const aDeux = parVague(2)
  verifier('seul, chaque vague vient d’un seul cadran, pas le même deux fois de suite ; à deux joueurs, de deux cadrans', seul.length >= 3 && seul.every((v) => v.size === 1) && seul.slice(1).every((v, i) => [...v][0] !== [...seul[i]][0]) && aDeux.length >= 2 && aDeux.every((v) => v.size === 2))
  const paisible = nouveauMonde(VAISSEAU, 7)
  verifier('le Nova Drifter n’a pas d’invasion', !VAISSEAU.invasion.active && paisible.invasion.vague === 0)
}
// LA VISÉE PART DE LA BOUCHE (Keko, 14/11) : un canon monté sur l'aile touche une petite cible immobile, de près comme de loin
{
  const canon = { id: 'canon', cadence: 0.4, degats: 1, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false, bouche: { x: 2, y: 7 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [canon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, rayon: 3, pv: 1000 } }
  const touchesA = (distance: number): number => {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push({ id: 77, corps: { ...nouveauVaisseau(), x: 0, y: -distance }, pv: 1000, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
    let n = 0
    for (let i = 0; i < 60 * 3; i++) {
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: -distance, vx: 0, vy: 0 }
      n += compter(avancerLeMonde({ ...cfg, invasion: { ...cfg.invasion, active: false } }, w, 1 / 60, { x: 0, y: 0 }).evenements, 'ennemiTouche')
    }
    return n
  }
  verifier('un canon sur l’aile touche une petite cible de face, à 20 comme à 100 (la visée part de sa bouche)', touchesA(20) >= 5 && touchesA(100) >= 5)
}
// L'ALTERNANCE (Keko, 14/11) : deux canons rechargés depuis longtemps ne partent pas ensemble — gauche, puis droite, à intervalles égaux
{
  const canon = { id: 'canon', cadence: 2, degats: 1, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, alternance: true, armes: [{ ...canon, place: 0, bouche: { x: 2, y: -7 } }, { ...canon, place: 1, bouche: { x: 2, y: 7 } }], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  w.t = 50 // (les deux canons sont prêts depuis longtemps)
  w.ennemis.push({ id: 77, corps: { ...nouveauVaisseau(), x: 0, y: -60 }, pv: 1000, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const tirs: { t: number; y: number }[] = []
  for (let i = 0; i < 60 * 5; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: -60, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'obus') tirs.push({ t: w.t, y: e.x })
  }
  const ecarts = tirs.slice(1).map((x, i) => x.t - tirs[i].t)
  verifier('deux canons tirent un par un, un côté puis l’autre, à intervalles égaux (la moitié de la cadence)', tirs.length >= 4 && ecarts.every((d) => Math.abs(d - 1) < 0.05) && tirs.slice(1).every((x, i) => Math.sign(x.y) !== Math.sign(tirs[i].y)))
}
// L'ARC DE TIR (Keko, 15/11) : le canon tire sur ce qui est devant le nez, pas sur le côté ni derrière
{
  const canon = { id: 'canon', cadence: 0.5, degats: 1, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arcDeTir: (50 * Math.PI) / 180, armes: [canon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const tirsVers = (x: number, y: number): number => {
    const w = nouveauMonde(cfg, 3) // (le nez vers le haut : −y)
    w.ennemis.push({ id: 77, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
    let n = 0
    for (let i = 0; i < 120; i++) {
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x, y, vx: 0, vy: 0 }
      n += compter(avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements, 'obus')
    }
    return n
  }
  verifier('dans l’arc de tir : devant et de biais, il tire ; sur le côté et derrière, non', tirsVers(0, -60) > 0 && tirsVers(35, -50) > 0 && tirsVers(60, 0) === 0 && tirsVers(0, 60) === 0)
}
// LE RIVAL ARMÉ (Keko, 14/11) : de vraies armes, chacune à sa cadence ; un missile tourne vers le joueur
{
  const canon = { id: 'canon', cadence: 1.1, degats: 6, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false }
  const missile = { id: 'missiles', cadence: 2.8, degats: 14, portee: 190, vitesse: 95, vie: 3, dispersion: 0, guide: true }
  const socle = armer('arme-canon')
  const cfg = { ...socle, ennemi: { ...socle.ennemi, armes: [canon, missile], voit: 200 } }
  const w = poserPres(cfg)
  w.coque = 1000
  let traits = 0
  let guides = 0
  for (let i = 0; i < 60 * 4; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    traits = Math.max(traits, w.tirs.length)
    if (w.tirs.some((x) => x.guide === true)) guides += 1
  }
  verifier('le rival armé tire ses armes, un missile guidé parmi elles, et blesse selon l’arme (un obus de canon : un point)', traits >= 1 && guides > 0 && w.coque < 1000 && Math.abs(canon.degats * cfg.ennemi.partDesDegats - 1) < 1e-9)
  const sans = poserPres(socle)
  let vus = 0
  for (let i = 0; i < 60 * 4; i++) {
    avancerLeMonde(socle, sans, 1 / 60, { x: 0, y: 0 })
    vus += sans.tirs.length
  }
  verifier('sans armes, le rival garde son trait unique, un point', vus > 0 && sans.tirs.every((x) => x.degats === undefined))
}
// LE PILOTAGE À TOURELLES (Keko, 13/11) : le regard ne tourne pas la coque — seul le manche du vol la fait virer
{
  const cfg = { ...VAISSEAU, tourelles: true }
  const w = nouveauMonde(cfg)
  w.prochainEnnemiA = 1e9
  for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: -1 }, { x: 1, y: 0 }, true)
  verifier('à tourelles, le regard ne tourne pas le nez (il reste dans l’axe du manche)', Math.abs(Math.sin(w.vaisseau.cap) + 1) < 1e-6)
  const ch = nouveauMonde(VAISSEAU)
  ch.prochainEnnemiA = 1e9
  for (let i = 0; i < 90; i++) avancerLeMonde(VAISSEAU, ch, 1 / 60, { x: 0, y: -1 }, { x: 1, y: 0 }, true)
  verifier('en chasseur, le regard tourne le nez', Math.cos(ch.vaisseau.cap) > 0.9)
}
// LE POIDS : la coque blindée accélère moins et glisse plus que celle de série
const lourde = armer('coque-2')
let vs = nouveauVaisseau()
let vl = nouveauVaisseau()
for (let i = 0; i < 60; i++) {
  vs = avancer(C, vs, 1 / 60, { x: 1, y: 0 }).vaisseau
  vl = avancer(lourde, vl, 1 / 60, { x: 1, y: 0 }).vaisseau
}
const gs = avancer(C, { ...vs, vx: 60, vy: 0 }, 2, { x: 0, y: 0 }).vaisseau
const gl = avancer(lourde, { ...vl, vx: 60, vy: 0 }, 2, { x: 0, y: 0 }).vaisseau
verifier('la coque blindée a plus de points, accélère moins et glisse plus', lourde.coque === 8 && vl.vx < vs.vx * 0.9 && gl.vx > gs.vx)
// L'AIMANT est un outil (Keko) : une pépite hors de portée de série vient avec le grand aimant (sur la coque à deux outils)
const longue = armer('coque-3', 'aimant-2')
const aimante = (cfg: ConfigVaisseau) => {
  const w = nouveauMonde(cfg)
  w.pepites.push({ id: 99, x: 60, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer' })
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  return w.pepites.length === 0 ? -1 : w.pepites[0].x
}
verifier('à 60 unités, la pépite ne bouge pas de série et vient avec le grand aimant', aimante(C) > 59 && aimante(longue) < 40)
// LES CHOCS FONT MAL : lancé à pleine vitesse sur une petite roche, le joueur perd de la coque et la roche éclate
const petite = autour.filter((r) => r.rayon < 7).sort((r1, r2) => r1.rayon - r2.rayon)[0]
const k = nouveauMonde()
k.prochainEnnemiA = 1e9
k.vaisseau = { ...nouveauVaisseau(), x: petite.x - petite.rayon - C.rayon - 2, y: petite.y, vx: C.vitesseMax, vy: 0 }
// quelques pas : il lui faut le temps d'arriver sur la roche
let chocsK = 0
let touchesK = 0
let eclatsK = 0
for (let i = 0; i < 6 && chocsK === 0; i++) {
  const rk = avancerLeMonde(C, k, 1 / 60, { x: 0, y: 0 })
  chocsK += rk.chocs.length
  touchesK += compter(rk.evenements, 'touche')
  eclatsK += compter(rk.evenements, 'eclat')
}
verifier('un choc à pleine vitesse coûte de la coque, en proportion', chocsK === 1 && k.coque < C.coque && k.coque > C.coque - 3 && touchesK === 1)
verifier('et fait éclater une petite roche', k.detruits.has(petite.id) && eclatsK === 1)
// SOUS BOUCLIER, PAS DE BÉLIER (Keko) : le même choc avec la coque à bouclier — le bouclier encaisse, la roche n'a rien
const kb = nouveauMonde(armer('coque-3'))
kb.prochainEnnemiA = 1e9
kb.vaisseau = { ...nouveauVaisseau(), x: petite.x - petite.rayon - C.rayon - 2, y: petite.y, vx: C.vitesseMax, vy: 0 }
let boucliersKb = 0
let chocsKb = 0
for (let i = 0; i < 6 && chocsKb === 0; i++) {
  const rk = avancerLeMonde(armer('coque-3'), kb, 1 / 60, { x: 0, y: 0 })
  chocsKb += rk.chocs.length
  boucliersKb += compter(rk.evenements, 'bouclier')
}
verifier('sous bouclier, le choc lancé n’abîme pas la roche (le bouclier encaisse)', chocsKb === 1 && boucliersKb === 1 && !kb.detruits.has(petite.id) && (kb.creuse.get(petite.id) ?? 0) < 5) // (le foreur, lui, la creuse un peu : on regarde le choc, qui seul l'aurait fait éclater)
// LES VAISSEAUX SE HEURTENT (Keko) : lancé sur le rival, le joueur rebondit, et les deux prennent des dégâts ; sous
// bouclier, le rival n'a rien
const heurt = (cfg: ConfigVaisseau) => {
  const w = nouveauMonde(cfg)
  w.prochainEnnemiA = 0
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  w.detruits = new Set(asteroidesAutour(cfg, 0, 0, 400).map((r) => r.id))
  w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 30, y: 0, vx: 0, vy: 0 }
  w.vaisseau = { ...nouveauVaisseau(), x: 0, y: 0, vx: C.vitesseMax, vy: 0 }
  let touchesRival = 0
  for (let i = 0; i < 30; i++) touchesRival += compter(avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements, 'ennemiTouche')
  return { w, touchesRival }
}
const h1 = heurt(C)
verifier('le joueur lancé sur le rival rebondit (sa vitesse vers lui s’inverse) et les deux prennent des dégâts', h1.w.vaisseau.vx < C.vitesseMax * 0.5 && h1.w.coque < C.coque && h1.touchesRival >= 1 && h1.w.ennemis[0].pv < C.ennemi.pv && Math.hypot(h1.w.ennemis[0].corps.x - h1.w.vaisseau.x, h1.w.ennemis[0].corps.y - h1.w.vaisseau.y) >= C.rayon + C.ennemi.rayon - 0.5)
// (la pointe de la configuration de base : le propulseur de série, l'étalon le plus bas depuis le 13/11, plafonnait
// l'élan sous le seuil d'un choc)
const h2 = heurt({ ...armer('coque-3'), vitesseMax: C.vitesseMax })
verifier('sous bouclier, le rival heurté n’a rien (pas de bélier)', h2.touchesRival === 0 && h2.w.ennemis[0].pv === C.ennemi.pv && h2.w.bouclier < 2)
const doux = nouveauMonde()
doux.prochainEnnemiA = 1e9
doux.vaisseau = { ...nouveauVaisseau(), x: petite.x - petite.rayon - C.rayon + 0.5, y: petite.y, vx: 6, vy: 0 }
const rd = avancerLeMonde(C, doux, 1 / 60, { x: 1, y: 0 })
// (le laser, lui, creuse la roche voisine : on regarde le choc et la coque, pas le creusement)
verifier('un contact doux ne coûte rien à personne', rd.chocs.length === 0 && doux.coque === C.coque && !doux.detruits.has(petite.id))
// l'ennemi aussi : jeté sur une grosse roche, il perd des points et l'abîme
const grosse = autour.filter((r) => r.rayon > 11)[0]
const q = nouveauMonde()
q.prochainEnnemiA = 0
avancerLeMonde(C, q, 1 / 60, { x: 0, y: 0 })
const enq = q.ennemis[0]
enq.corps = { ...enq.corps, x: grosse.x - grosse.rayon - C.ennemi.rayon - 1, y: grosse.y, vx: C.ennemi.vitesseMax, vy: 0 }
q.vaisseau = { ...nouveauVaisseau(), x: grosse.x + 500, y: grosse.y + 500 }
const rq = avancerLeMonde(C, q, 1 / 60, { x: 0, y: 0 })
verifier('le rival qui heurte une roche perd des points et l’abîme', enq.pv < C.ennemi.pv && (q.creuse.get(grosse.id) ?? 0) > 0 && rq.chocs.length === 1)

// LA STATION : à quai avec du minerai, on dépose à la cadence ; loin d'elle, rien
// RIEN NE SE DÉPOSE AU PASSAGE (Keko : l'extraction est le seul moyen de sécuriser) : à quai, le minerai reste à bord
const st = nouveauMonde()
st.prochainEnnemiA = 1e9
st.minerai = 5
st.sorti = true
for (let i = 0; i < 60 * 2; i++) avancerLeMonde(C, st, 1 / 60, { x: 0, y: 0 })
verifier('à quai, le minerai porté reste à bord tant que l’extraction n’est pas finie', st.minerai === 5 && st.banque === 0 && st.extraction > 1.9)
// LES STATIONS SONT PARTOUT (Keko) : une par case de 900, celle du départ en (0, 0), chacune dans sa case ; la plus
// proche n'est jamais à plus d'une case ; le vide du champ entoure chacune ; on dépose à n'importe laquelle
const origine = stationDeLaCase(C, 0, 0)
let dansSaCase = true
let plusLoinQue = 0
for (let j = -4; j <= 4; j++)
  for (let i = -4; i <= 4; i++) {
    const st = stationDeLaCase(C, i, j)
    if (Math.abs(st.x - i * C.station.case) > C.station.case / 2 || Math.abs(st.y - j * C.station.case) > C.station.case / 2) dansSaCase = false
  }
for (const [x, y] of [[2000, -1300], [-5000, 4200], [731, 12], [-120, -3300]]) {
  const st = stationLaPlusProche(C, x, y)
  plusLoinQue = Math.max(plusLoinQue, Math.hypot(st.x - x, st.y - y))
}
verifier('une station par case, celle du départ au départ, jamais à plus d’une case', origine.x === 0 && origine.y === 0 && dansSaCase && plusLoinQue <= C.station.case * Math.SQRT1_2 * 1.4 + 1)
const lointaine = stationDeLaCase(C, 3, -2)
const autourDElle = asteroidesAutour(C, lointaine.x, lointaine.y, C.champ.vide + C.champ.rayonMax)
verifier('le vide du champ entoure chaque station', (lointaine.x !== 0 || lointaine.y !== 0) && autourDElle.every((a) => Math.hypot(a.x - lointaine.x, a.y - lointaine.y) >= C.champ.vide + a.rayon))
const la = nouveauMonde()
la.prochainEnnemiA = 1e9
la.minerai = 2
la.sorti = true
la.vaisseau = { ...nouveauVaisseau(), x: lointaine.x + 10, y: lointaine.y }
let ouLa: { x: number; y: number } | null = null
for (let i = 0; i < 60 * 11 && la.phase === 'vol'; i++) for (const e of avancerLeMonde(C, la, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'extrait') ouLa = { x: e.x, y: e.y }
// L'EXTRACTION (Keko) : né à quai, le compte ne court pas ; sorti puis revenu, il monte, retombe à zéro si on ressort,
// et au bout de la durée la partie est extraite
const ex = nouveauMonde()
ex.prochainEnnemiA = 1e9
for (let i = 0; i < 60 * 11; i++) avancerLeMonde(C, ex, 1 / 60, { x: 0, y: 0 })
verifier('né à quai, le compte de l’extraction ne court pas', ex.phase === 'vol' && ex.extraction === 0)
ex.vaisseau = { ...nouveauVaisseau(), x: C.station.portee + 40, y: 0 }
avancerLeMonde(C, ex, 1 / 60, { x: 0, y: 0 })
ex.vaisseau = nouveauVaisseau()
for (let i = 0; i < 60 * 5; i++) avancerLeMonde(C, ex, 1 / 60, { x: 0, y: 0 })
const aMiChemin = ex.extraction
ex.vaisseau = { ...nouveauVaisseau(), x: C.station.portee + 40, y: 0 }
for (let i = 0; i < 60; i++) avancerLeMonde(C, ex, 1 / 60, { x: 0, y: 0 })
verifier('revenu à quai le compte monte, ressorti il redescend (il ne retombe pas à zéro)', aMiChemin > 4.9 && aMiChemin < 5.1 && ex.extraction > 3.9 && ex.extraction < 4.1 && ex.phase === 'vol')
ex.vaisseau = nouveauVaisseau()
ex.minerai = 7
ex.cargaison = { fer: 4, or: 2, cristal: 1 }
const resteEx = C.extraction.duree - ex.extraction
let extraits = 0
let ouEx: { x: number; y: number; pepites: number } | null = null
let pasEx = 0
while (ex.phase === 'vol' && pasEx < 60 * 12) {
  for (const e of avancerLeMonde(C, ex, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'extrait') (extraits++, (ouEx = { x: e.x, y: e.y, pepites: e.pepites }))
  pasEx++
}
verifier('resté à quai jusqu’au bout, la partie est extraite et le porté passe en banque', ex.phase === 'extrait' && extraits === 1 && ouEx !== null && ouEx!.x === 0 && ouEx!.y === 0 && ouEx!.pepites === 7 && ex.banque === 7 && ex.minerai === 0 && ex.tresor.or === 2 && ex.tresor.cristal === 1 && totalDe(ex.cargaison) === 0 && Math.abs(pasEx / 60 - resteEx) < 0.1)
// LE RIVAL ACCOURT vers une extraction en cours (Keko : les dix secondes doivent être une menace) : hors de vue mais à
// portée d'« accourt », il chasse dès que le compte court, et mine sinon
const acc = nouveauMonde()
acc.prochainEnnemiA = 0
avancerLeMonde(C, acc, 1 / 60, { x: 0, y: 0 })
acc.detruits = new Set(asteroidesAutour(C, 0, 0, 600).map((r) => r.id))
acc.sorti = true
const poserLeRival = (d: number) => (acc.ennemis[0].corps = { ...acc.ennemis[0].corps, x: d, y: 0, vx: 0, vy: 0 })
poserLeRival(C.ennemi.voit + 100)
acc.extraction = 0
acc.vaisseau = { ...nouveauVaisseau(), x: C.station.portee + 40, y: 0 } // hors du parvis : le compte ne court pas
for (let i = 0; i < 30; i++) avancerLeMonde(C, acc, 1 / 60, { x: 0, y: 0 })
const sansCompte = acc.ennemis[0].fait
poserLeRival(C.ennemi.voit + 100)
acc.vaisseau = nouveauVaisseau() // à quai : le compte court
let tireDeLoin = 0
for (let i = 0; i < 30; i++) tireDeLoin += compter(avancerLeMonde(C, acc, 1 / 60, { x: 0, y: 0 }).evenements, 'tir')
verifier('le rival accourt vers une extraction en cours, sans tirer avant de voir', sansCompte === 'mine' && acc.extraction > 0.4 && acc.ennemis[0].fait === 'chasse' && acc.ennemis[0].corps.x < C.ennemi.voit + 100 - 5 && tireDeLoin === 0)
// CHARGÉ, IL FUIT (Keko : « avec beaucoup de ressources ils fuient le joueur, avec peu le poursuivent ») : le même rival
// à portée de vue, avec peu de butin il chasse ; avec `fuit` pépites il s'éloigne plein gaz sans tirer, et remine hors de vue
const fu = nouveauMonde()
fu.prochainEnnemiA = 0
avancerLeMonde(C, fu, 1 / 60, { x: 0, y: 0 })
fu.detruits = new Set(asteroidesAutour(C, 0, 0, 700).map((r) => r.id))
fu.ennemis[0].corps = { ...fu.ennemis[0].corps, x: C.ennemi.voit - 30, y: 0, vx: 0, vy: 0 }
fu.ennemis[0].butin = C.ennemi.fuit - 1
for (let i = 0; i < 30; i++) avancerLeMonde(C, fu, 1 / 60, { x: 0, y: 0 })
const peuCharge = fu.ennemis[0].fait
fu.ennemis[0].corps = { ...fu.ennemis[0].corps, x: C.ennemi.voit - 30, y: 0, vx: 0, vy: 0 }
fu.ennemis[0].butin = C.ennemi.fuit
let tireEnFuyant = 0
let fuitVu = false
for (let i = 0; i < 60 * 6; i++) {
  tireEnFuyant += compter(avancerLeMonde(C, fu, 1 / 60, { x: 0, y: 0 }).evenements, 'tir')
  if (fu.ennemis[0].fait === 'fuit') fuitVu = true
}
verifier('peu chargé il chasse ; chargé il fuit plein gaz sans tirer, jusqu’au large, puis remine', peuCharge === 'chasse' && fuitVu && tireEnFuyant === 0 && fu.ennemis[0].corps.x > C.ennemi.lache - 2 && fu.ennemis[0].fait === 'mine' && fu.coque === C.coque)
// LA SOUTE (la capacité de la coque — Keko) : pleine, la pépite reste là, ni aimantée ni ramassée
const soute = nouveauMonde({ ...C, capacite: 2 })
soute.prochainEnnemiA = 1e9
soute.minerai = 2
soute.cargaison.fer = 2
soute.pepites.push({ id: 99, x: 20, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer' })
for (let i = 0; i < 60; i++) avancerLeMonde({ ...C, capacite: 2 }, soute, 1 / 60, { x: 0, y: 0 })
verifier('la soute pleine : la pépite à portée d’aimant ne bouge pas et n’est pas ramassée', soute.pepites.length === 1 && soute.pepites[0].x > 19 && soute.minerai === 2)
verifier('on s’extrait à n’importe quelle station, et l’événement dit laquelle', la.phase === 'extrait' && la.banque === 2 && ouLa !== null && ouLa!.x === lointaine.x && ouLa!.y === lointaine.y)

const p = nouveauMonde()
p.coque = 1
p.tirs.push({ id: 1, x: 0, y: 0, vx: 0, vy: 0, vie: 1 })
p.prochainEnnemiA = 1e9
const rp = avancerLeMonde(C, p, 1 / 60, { x: 0, y: 0 })
verifier('la coque percée perd la partie', p.phase === 'perdu' && compter(rp.evenements, 'perdu') === 1)

// LA BASE : le champ est vide sur son envergure, et aucun rival ne naît tant que le joueur est dans sa zone calme
const calme = nouveauMonde()
let neALaBase = false
for (let i = 0; i < (VAISSEAU.ennemi.apparait + 5) * 60; i++) neALaBase ||= avancerLeMonde(VAISSEAU, calme, 1 / 60, { x: 0, y: 0 }).evenements.some((e) => e.type === 'ennemiApparait')
verifier('à la base, aucun rival ne naît, même passé l’heure', !neALaBase && calme.ennemis.length === 0)
calme.vaisseau = { ...calme.vaisseau, x: VAISSEAU.base.calme + 20, y: 0 }
calme.sorti = true
const neAuLarge = avancerLeMonde(VAISSEAU, calme, 1 / 60, { x: 0, y: 0 }).evenements.some((e) => e.type === 'ennemiApparait')
verifier('sorti de la zone calme, il naît — au large, plus loin de la base que le joueur', neAuLarge && calme.ennemis.length === 1 && Math.hypot(calme.ennemis[0].corps.x, calme.ennemis[0].corps.y) > VAISSEAU.base.calme + 20)
verifier('le champ est vide sur l’envergure de la base', asteroidesAutour(VAISSEAU, 0, 0, 400).every((a) => Math.hypot(a.x, a.y) >= VAISSEAU.base.rayon + a.rayon))

// UNE SEULE STATION (Keko : « un seul point d'entrée et de sortie ») : la plus proche est toujours la base, et on ne s'extrait plus au loin
verifier('une seule station : la plus proche est la base, où qu’on soit', [[2000, -1300], [-9000, 4200], [13500, -9000]].every(([x, y]) => { const st = stationLaPlusProche(VAISSEAU, x, y); return st.x === 0 && st.y === 0 }))
const ancienne = stationDeLaCase(VAISSEAU, 3, -2)
const loinDeTout = nouveauMonde()
loinDeTout.prochainEnnemiA = 1e9
loinDeTout.sorti = true
loinDeTout.vaisseau = { ...nouveauVaisseau(), x: ancienne.x, y: ancienne.y }
loinDeTout.detruits = new Set(asteroidesAutour(VAISSEAU, ancienne.x, ancienne.y, 60).map((a) => a.id))
for (let i = 0; i < 60 * 2; i++) avancerLeMonde(VAISSEAU, loinDeTout, 1 / 60, { x: 0, y: 0 })
verifier('là où était un extracteur, on ne s’extrait plus', loinDeTout.extraction === 0 && loinDeTout.phase === 'vol')

// LARGUER : le minerai quitte la soute et n'existe plus ; jamais plus qu'on n'en porte
const lg = nouveauMonde()
lg.cargaison.fer = 7
lg.cargaison.cristal = 2
lg.minerai = 9
const partis = larguer(lg, 'fer', 5)
const trop = larguer(lg, 'cristal', 10)
verifier('larguer : le minerai quitte la soute, sans pépite libre ni trésor ; pas plus qu’on n’en porte', partis === 5 && trop === 2 && lg.cargaison.fer === 2 && lg.cargaison.cristal === 0 && lg.minerai === 2 && lg.pepites.length === 0 && totalDe(lg.tresor) === 0)

// LE MINERAI REFUSÉ : sa pépite n'est ni aimantée ni ramassée ; une autre, à côté, l'est
const rf = nouveauMonde()
rf.prochainEnnemiA = 1e9
rf.refuses.fer = true
rf.pepites.push({ id: 98, x: 20, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer' }, { id: 99, x: -20, y: 0, vx: 0, vy: 0, graine: 2, minerai: 'cristal' })
for (let i = 0; i < 120; i++) avancerLeMonde(C, rf, 1 / 60, { x: 0, y: 0 })
verifier('le minerai refusé : sa pépite ne bouge pas et reste dehors, celle d’un autre minerai monte à bord', rf.pepites.length === 1 && rf.pepites[0].minerai === 'fer' && rf.pepites[0].x > 19 && rf.cargaison.fer === 0 && rf.cargaison.cristal === 1)

// LA GRAINE DU CHAMP : une autre graine, un autre champ ; la même, le même ; la base garde son vide
const champDe = (graine: number) => JSON.stringify(asteroidesAutour({ ...VAISSEAU, champ: { ...VAISSEAU.champ, graine } }, 0, 0, 600).map((a) => [Math.round(a.x), Math.round(a.y), a.minerai]))
verifier('la graine du champ : zéro est le champ de toujours, une autre en fait un autre, la même refait le même', champDe(0) === JSON.stringify(asteroidesAutour(VAISSEAU, 0, 0, 600).map((a) => [Math.round(a.x), Math.round(a.y), a.minerai])) && champDe(7) !== champDe(0) && champDe(7) !== champDe(8) && champDe(7) === champDe(7))
verifier('quelle que soit la graine, le champ est vide sur l’envergure de la base', [3, 99, 4242].every((graine) => asteroidesAutour({ ...VAISSEAU, champ: { ...VAISSEAU.champ, graine } }, 0, 0, 400).every((a) => Math.hypot(a.x, a.y) >= VAISSEAU.base.rayon + a.rayon)))

console.log(echecs === 0 ? 'Tout passe.' : `${echecs} echec(s).`)
// le regard : le nez va où l'on regarde, la poussée où l'on pousse
{
  const m = nouveauMonde()
  for (let i = 0; i < 90; i++) avancerLeMonde(VAISSEAU, m, 1 / 60, { x: 1, y: 0 }, { x: -1, y: 0 })
  const sansRegard = nouveauMonde()
  for (let i = 0; i < 90; i++) avancerLeMonde(VAISSEAU, sansRegard, 1 / 60, { x: 1, y: 0 })
  verifier('avec un regard, le vaisseau avance vers le manche et son nez pointe vers le regard ; sans, le nez suit le manche', m.vaisseau.vx > 20 && Math.cos(m.vaisseau.cap) < -0.9 && Math.cos(sansRegard.vaisseau.cap) > 0.9 && m.vaisseau.vx <= sansRegard.vaisseau.vx + 1e-9 && m.vaisseau.vx > 0.4 * sansRegard.vaisseau.vx) // (regarder à gauche en poussant à droite, c'est reculer : moins de poussée depuis le 13/11)
}

// la bombe : des charges comptées, une explosion qui éclate les roches autour
{
  const m = nouveauMonde()
  const roche = asteroidesAutour(VAISSEAU, 0, 0, 600).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]
  // (posé à côté d'elle, face à elle)
  // (hors de portée du laser, qui la creuserait : la bombe seule)
  m.vaisseau = { ...m.vaisseau, x: roche.x - roche.rayon - 80, y: roche.y, vx: 0, vy: 0, cap: 0 }
  const partie = lancerLaBombe(VAISSEAU, m, { x: 1, y: 0 })
  let explosions = 0
  for (let i = 0; i < 120; i++) explosions += avancerLeMonde(VAISSEAU, m, 1 / 60, { x: 0, y: 0 }).evenements.filter((e) => e.type === 'explosion').length
  verifier('une bombe part droit devant, coûte une charge, éclate une fois au contact de la roche, qui éclate sans rien rendre (aucun laser ne l’a creusée)', partie && m.charges === VAISSEAU.bombe.charges - 1 && explosions === 1 && m.bombes.length === 0 && m.detruits.has(roche.id) && m.pepites.length + m.minerai === 0)
  verifier('la bombe va plus ou moins loin selon la force du geste : au plus près, à mi-chemin sur une tape, à pleine portée', porteeDeLaBombe(VAISSEAU, { x: 0.1, y: 0 }) < porteeDeLaBombe(VAISSEAU) && porteeDeLaBombe(VAISSEAU) < porteeDeLaBombe(VAISSEAU, { x: 0, y: -1 }) && Math.abs(porteeDeLaBombe(VAISSEAU, { x: 3, y: 0 }) - VAISSEAU.bombe.vitesse * VAISSEAU.bombe.vie) < 1e-9)
  for (let i = 0; i < 5; i++) lancerLaBombe(VAISSEAU, m, { x: 0, y: -1 })
  verifier('pas plus de bombes que de charges : la quatrième ne part pas', m.charges === 0 && !lancerLaBombe(VAISSEAU, m) && m.bombes.length === VAISSEAU.bombe.charges - 1 && m.bombes.every((b) => b.vy < 0 && Math.abs(b.vx) < 1e-9))
}

// la bouche d'une arme : ses obus en partent, tournée du cap du vaisseau
{
  const avecBouche = { ...canon, armes: canon.armes.map((a) => ({ ...a, bouche: { x: 2, y: 6 } })) }
  const zb = poserPres(avecBouche)
  zb.vaisseau = { ...zb.vaisseau, cap: Math.PI / 2 } // (le nez vers le bas de l'écran : « devant » est +y, « à droite » est −x)
  let depart: { x: number; y: number } | null = null
  for (let i = 0; i < 60 * 3 && depart === null; i++) {
    const avant = { x: zb.vaisseau.x, y: zb.vaisseau.y, cap: zb.vaisseau.cap }
    const r = avancerLeMonde(avecBouche, zb, 1 / 60, { x: 0, y: 0 })
    for (const e of r.evenements) if (e.type === 'obus') depart = { x: e.x - zb.vaisseau.x, y: e.y - zb.vaisseau.y }
    void avant
  }
  const cap = zb.vaisseau.cap
  verifier('avec une bouche, l’obus part d’elle — à sa place sous l’aile, tournée du cap —, plus du bord du vaisseau', canon.armes[0].place === 0 && depart !== null && Math.abs(depart.x - (Math.cos(cap) * 2 - Math.sin(cap) * 6)) < 0.01 && Math.abs(depart.y - (Math.sin(cap) * 2 + Math.cos(cap) * 6)) < 0.01)
}

// le tir à la main : le regard franc fait tirer les armes non guidées dans sa direction, sans rival
{
  const deux = armer('arme-canon')
  const seul = nouveauMonde(deux)
  seul.detruits = new Set(asteroidesAutour(deux, 0, 0, 400).map((r) => r.id))
  let tirs = 0
  for (let i = 0; i < 60 * 3; i++) tirs += compter(avancerLeMonde(deux, seul, 1 / 60, { x: 0, y: 0 }, { x: 0, y: -1 }, true).evenements, 'obus')
  const vers = seul.obus.every((o) => o.vy < 0 && Math.abs(Math.atan2(o.vy, o.vx) + Math.PI / 2) <= deux.armes[0].dispersion + 1e-9)
  const auto = nouveauMonde(deux)
  let tirsAuto = 0
  for (let i = 0; i < 60 * 3; i++) tirsAuto += compter(avancerLeMonde(deux, auto, 1 / 60, { x: 0, y: 0 }, { x: 0, y: -1 }).evenements, 'obus')
  const missiles = armer('arme-missiles')
  const mm = nouveauMonde(missiles)
  let tirsGuides = 0
  for (let i = 0; i < 60 * 3; i++) tirsGuides += compter(avancerLeMonde(missiles, mm, 1 / 60, { x: 0, y: 0 }, { x: 0, y: -1 }, true).evenements, 'obus')
  verifier('le tir à la main : sans rival, le canon tire à sa cadence dans la direction du regard ; sans « manuel » il se tait ; les missiles partent à la main aussi', tirs >= 2 && seul.obus.length > 0 && vers && tirsAuto === 0 && tirsGuides >= 1)
}

// les pépites d'une roche : la part que la foreuse a creusée
{
  const cfg = armer('arme-canon')
  const w2 = nouveauMonde(cfg)
  const roche = asteroidesAutour(cfg, 0, 0, 900).sort((a, b) => b.rayon - a.rayon)[0]
  // (posé hors de portée du laser, le nez vers elle : on tire à la main dessus)
  w2.vaisseau = { ...w2.vaisseau, x: roche.x - roche.rayon - 100, y: roche.y, vx: 0, vy: 0, cap: 0 }
  w2.detruits = new Set(asteroidesAutour(cfg, w2.vaisseau.x, w2.vaisseau.y, 400).filter((r) => r.id !== roche.id).map((r) => r.id))
  let i = 0
  while (!w2.detruits.has(roche.id) && i++ < 60 * 60) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }, { x: 1, y: 0 }, true)
  verifier('les obus entament la roche et la brisent ; brisée sans foreuse, elle ne rend aucune pépite', w2.detruits.has(roche.id) && w2.pepites.length === 0 && w2.minerai === 0)
  // la même, à moitié forée puis achevée au canon : la moitié des pépites d'une roche toute forée
  const entiere = nouveauMonde(C)
  entiere.vaisseau = { ...entiere.vaisseau, x: roche.x - roche.rayon - 20, y: roche.y, vx: 0, vy: 0 }
  entiere.detruits = new Set(asteroidesAutour(C, entiere.vaisseau.x, entiere.vaisseau.y, 400).filter((r) => r.id !== roche.id).map((r) => r.id))
  let nEntiere = 0
  for (let k = 0; k < 60 * 60 && !entiere.detruits.has(roche.id); k++) nEntiere += compter(avancerLeMonde(C, entiere, 1 / 60, { x: 0, y: 0 }).evenements, 'eclat') * 0
  nEntiere = entiere.pepites.length + entiere.minerai
  const moitie = nouveauMonde(cfg)
  moitie.vaisseau = { ...moitie.vaisseau, x: roche.x - roche.rayon - 100, y: roche.y, vx: 0, vy: 0, cap: 0 }
  moitie.detruits = new Set(entiere.detruits)
  moitie.detruits.delete(roche.id)
  moitie.creuse.set(roche.id, solidite(cfg, roche) / 2)
  moitie.fore.set(roche.id, solidite(cfg, roche) / 2)
  let j = 0
  while (!moitie.detruits.has(roche.id) && j++ < 60 * 60) avancerLeMonde(cfg, moitie, 1 / 60, { x: 0, y: 0 }, { x: 1, y: 0 }, true)
  const nMoitie = moitie.pepites.length + moitie.minerai
  verifier('une roche à moitié forée puis brisée au canon rend la moitié de ses pépites', nEntiere >= 2 && moitie.detruits.has(roche.id) && nMoitie === Math.round(nEntiere / 2))
}

// le poids dans un choc : un vaisseau lourd traverse une petite roche, un léger rebondit
{
  const petite = asteroidesAutour(C, 0, 0, 900).sort((a, b) => a.rayon - b.rayon)[0]
  const lancer = (cfg: ConfigVaisseau) => {
    const w3 = nouveauMonde(cfg)
    w3.vaisseau = { ...w3.vaisseau, x: petite.x - petite.rayon - cfg.rayon - 6, y: petite.y, vx: 100, vy: 0, cap: 0 }
    w3.detruits = new Set(asteroidesAutour(cfg, w3.vaisseau.x, w3.vaisseau.y, 400).filter((r) => r.id !== petite.id).map((r) => r.id))
    w3.coque = 1000
    let perce = 0
    for (let k = 0; k < 30; k++) perce += avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 }).chocs.filter((ch) => ch.perce !== undefined).length
    return { w3, perce }
  }
  const lourd = lancer({ ...C, masse: 400, forage: { ...C.forage, portee: 0 } })
  const leger = lancer({ ...C, forage: { ...C.forage, portee: 0 } })
  verifier('un vaisseau lourd traverse une petite roche : elle éclate sans rien rendre, il garde son cap, à peine ralenti et à peine abîmé', lourd.perce === 1 && lourd.w3.detruits.has(petite.id) && lourd.w3.pepites.length === 0 && lourd.w3.vaisseau.vx > 60 && lourd.w3.vaisseau.x > petite.x && lourd.w3.coque > 999.8)
  verifier('le vaisseau de série, lui, rebondit dessus comme avant', leger.perce === 0 && leger.w3.vaisseau.vx < 0 && C.masse === 30)
}
// LE VERROU (Keko, 15/11) : l'ennemi verrouillé passe devant le plus proche, s'il est à portée ; une seconde tape le rend
{
  const canon = { id: 'canon', cadence: 0.5, degats: 1, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [canon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  // (le premier obus tiré : vers quel x part-il ?)
  const premierTir = (verrou: number | null, loinX: number): number => {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(insecte(1, -30, -40), insecte(2, loinX, -60))
    if (verrou !== null) verrouiller(w, verrou)
    for (let i = 0; i < 60; i++) {
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x: -30, y: -40, vx: 0, vy: 0 }
      w.ennemis[1].corps = { ...w.ennemis[1].corps, x: loinX, y: -60, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      if (w.obus.length > 0) return Math.sign(w.obus[0].vx)
    }
    return 0
  }
  verifier('sans verrou, le canon tire sur le plus proche ; verrouillé, sur l’autre, à portée', premierTir(null, 40) === -1 && premierTir(2, 40) === 1)
  verifier('verrouillé mais hors de portée : le plus proche reprend', premierTir(2, 400) === -1)
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, -30, -40), insecte(2, 40, -60))
  verrouiller(w, 2)
  const verrouille = w.verrou === 2 && ennemiLePlusProche(w, 200)?.x === 40
  verrouiller(w, 2)
  verifier('une seconde tape déverrouille : le nez revient au plus proche ; un id inconnu ne verrouille rien', verrouille && w.verrou === null && ennemiLePlusProche(w, 200)?.x === -30 && (verrouiller(w, 99), w.verrou === null))
  {
    // (LE NEZ S'Y TIENT — Keko, 27/11 : deux insectes à la même distance ne se le disputent plus)
    const wn = nouveauMonde(VAISSEAU, 3)
    const ins = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 10, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
    wn.ennemis.push(ins(1, 40, 0), ins(2, -41, 0))
    const garde: { id: number | null } = { id: null }
    const a1 = ennemiLePlusProche(wn, 200, garde)?.x
    wn.ennemis[1].corps = { ...wn.ennemis[1].corps, x: -39 }
    const a2 = ennemiLePlusProche(wn, 200, garde)?.x
    const sans = ennemiLePlusProche(wn, 200)?.x
    wn.ennemis[1].corps = { ...wn.ennemis[1].corps, x: -25 }
    const a3 = ennemiLePlusProche(wn, 200, garde)?.x
    verifier(`le nez se tient à son insecte : l'autre passe à peine plus près (39 contre 40), il ne change pas (${a1}, ${a2} ; sans tenue : ${sans}) ; nettement plus près (25), il change (${a3})`, a1 === 40 && a2 === 40 && sans === -39 && a3 === -25)
  }
  verrouiller(w, 2)
  w.ennemis = w.ennemis.filter((e) => e.id !== 2)
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier('le verrou tombe avec l’ennemi', w.verrou === null)
}
// LE LANCE-FLAMMES (Keko, 15/11) : un cône continu devant le nez, à courte portée ; ce qu'il touche brûle encore après
{
  const flammes = { id: 'flammes', cadence: 0.1, degats: 10, portee: 45, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.42, brulure: 2, dpsBrulure: 3 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [flammes], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  // (le nez vers le haut : −y ; une seconde de flamme, l'insecte tenu en place)
  const perdu = (x: number, y: number, secondes = 1): { pv: number; crache: boolean } => {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(insecte(1, x, y))
    let crache = false
    for (let i = 0; i < 60 * secondes; i++) {
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x, y, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      crache ||= w.crache
    }
    return { pv: 1000 - w.ennemis[0].pv, crache }
  }
  const devant = perdu(0, -30)
  verifier('devant, à portée : une seconde de flamme coûte ses dégâts par seconde, et il crache', Math.abs(devant.pv - 10) < 0.6 && devant.crache)
  verifier('de côté, ou trop loin devant : rien, et il ne crache pas', perdu(30, 0).pv === 0 && !perdu(30, 0).crache && perdu(0, -80).pv === 0)
  // (sorti de la flamme, il brûle encore deux secondes, puis plus — au Nova Drifter ; au vortex, six : voir
  // `ConfigVaisseau.dureeDesEtats`)
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 0, -30))
  for (let i = 0; i < 30; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: -30, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const apresFlamme = w.ennemis[0].pv
  for (let i = 0; i < 60 * 8; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: 200, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  verifier(`sorti de la flamme, il brûle encore deux secondes (trois points par seconde : ${(apresFlamme - w.ennemis[0].pv).toFixed(1)}, 6), puis plus`, Math.abs(apresFlamme - w.ennemis[0].pv - 6) < 0.3)
  // (le cône prend tout ce qui s'y trouve, pas un seul)
  const w2 = nouveauMonde({ ...cfg, ennemi: { ...cfg.ennemi, pv: 12 } }, 3)
  w2.ennemis.push({ ...insecte(1, -5, -25), pv: 12 }, { ...insecte(2, 5, -30), pv: 12 }, { ...insecte(3, 0, -38), pv: 12 })
  for (let i = 0; i < 90; i++) {
    for (const e of w2.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
    avancerLeMonde({ ...cfg, ennemi: { ...cfg.ennemi, pv: 12 } }, w2, 1 / 60, { x: 0, y: 0 })
  }
  verifier('un groupe serré dans le cône fond d’un coup : trois insectes de 12 points abattus en moins d’une seconde et demie', w2.ennemis.length === 0)
  // (mort par le feu, il le dit : la page le fait se consumer au lieu d'éclater ; abattu par un obus, non)
  const w3 = nouveauMonde({ ...cfg, ennemi: { ...cfg.ennemi, pv: 12 } }, 3)
  w3.ennemis.push({ ...insecte(1, 0, -30), pv: 12 })
  let brule: boolean | undefined
  for (let i = 0; i < 120 && brule === undefined; i++) {
    for (const e of w3.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
    for (const e of avancerLeMonde({ ...cfg, ennemi: { ...cfg.ennemi, pv: 12 } }, w3, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiDetruit') brule = e.brule
  }
  const canon = { id: 'canon', cadence: 0.2, degats: 20, portee: 120, vitesse: 400, vie: 1, dispersion: 0, guide: false }
  const cfg4 = { ...cfg, armes: [canon], ennemi: { ...cfg.ennemi, pv: 12 } }
  const w4 = nouveauMonde(cfg4, 3)
  w4.ennemis.push({ ...insecte(1, 0, -30), pv: 12 })
  let brule4: boolean | undefined
  for (let i = 0; i < 120 && brule4 === undefined; i++) {
    for (const e of w4.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg4, w4, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiDetruit') brule4 = e.brule
  }
  verifier('mort par le feu, l’insecte le dit (il se consumera) ; abattu par un obus, non', brule === true && brule4 === false)
  // (abattu en crachant : le lance-flammes se tait au pas suivant, le temps du retour)
  const w5 = nouveauMonde(cfg, 3)
  w5.ennemis.push(insecte(1, 0, -30))
  avancerLeMonde(cfg, w5, 1 / 60, { x: 0, y: 0 })
  const crachait = w5.crache
  w5.phase = 'perdu'
  avancerLeMonde(cfg, w5, 1 / 60, { x: 0, y: 0 })
  verifier('abattu, le lance-flammes ne crache plus', crachait && !w5.crache)
}
// LES DRONES DE LA SENTINELLE (Keko, 15/11) : au repos, à leur place sur l'orbite ; un ennemi à la laisse, ils partent
// l'attaquer — ils volent jusqu'à lui, lui tournent autour et tirent de là ; mort, ils reviennent sur le vaisseau
{
  const drone = { id: 'drone', cadence: 0.5, degats: 2, portee: 40, vitesse: 200, vie: 0.5, dispersion: 0, guide: false }
  const armes = [0, 1, 2].map((k) => ({ ...drone, place: k, orbite: { rayon: 20, vitesse: 1.7, phase: (k * 2 * Math.PI) / 3, laisse: 120 } }))
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const insecte = (id: number, x: number, y: number, pv = 1000) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const pas = (w: ReturnType<typeof nouveauMonde>, n: number, tenir?: { x: number; y: number }): number => {
    let tirs = 0
    for (let i = 0; i < n; i++) {
      if (tenir !== undefined) for (const e of w.ennemis) e.corps = { ...e.corps, x: tenir.x, y: tenir.y, vx: 0, vy: 0 }
      tirs += compter(avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements, 'obus')
    }
    return tirs
  }
  const aLeurPlace = (w: ReturnType<typeof nouveauMonde>): boolean => w.drones.length === 3 && w.drones.every((d) => Math.abs(Math.hypot(d.x - w.vaisseau.x, d.y - w.vaisseau.y) - 20) < 3)
  const w = nouveauMonde(cfg, 3)
  pas(w, 120)
  verifier('sans ennemi, les trois drones tiennent leur place sur l’orbite, autour du vaisseau', aLeurPlace(w))
  // (un insecte derrière le vaisseau, à 70 : ils partent, lui tournent autour et tirent de près)
  w.ennemis.push(insecte(1, 0, 70))
  const tirs = pas(w, 120, { x: 0, y: 70 })
  verifier('un ennemi à la laisse : ils volent jusqu’à lui, lui tournent autour et tirent', tirs >= 4 && w.drones.every((d) => Math.hypot(d.x, d.y - 70) < 20) && w.ennemis[0].pv < 1000)
  // (il meurt : ils reviennent à leur place)
  w.ennemis[0].pv = 0.5
  pas(w, 30, { x: 0, y: 70 })
  const mort = w.ennemis.length === 0
  pas(w, 150)
  verifier('l’ennemi mort, ils reviennent sur le vaisseau, à leur place', mort && aLeurPlace(w))
  // (trop loin du vaisseau : ils ne partent pas)
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 0, 300))
  const tirs2 = pas(w2, 120, { x: 0, y: 300 })
  verifier('un ennemi au-delà de la laisse : ils restent à leur place, sans tirer', tirs2 === 0 && aLeurPlace(w2))
  // (deux ennemis : ils se partagent les cibles)
  const w3 = nouveauMonde(cfg, 3)
  w3.ennemis.push(insecte(1, -50, 0), insecte(2, 50, 0))
  for (let i = 0; i < 30; i++) {
    w3.ennemis[0].corps = { ...w3.ennemis[0].corps, x: -50, y: 0, vx: 0, vy: 0 }
    w3.ennemis[1].corps = { ...w3.ennemis[1].corps, x: 50, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
  }
  verifier('deux ennemis : les drones se les partagent', new Set(w3.drones.map((d) => d.cible)).size === 2)
}
// L'OMNIDIRECTIONNEL (la Sentinelle, Keko, 15/11) : il file où va le manche sans jamais tourner
{
  const cfg = { ...VAISSEAU, omni: true }
  let w = nouveauVaisseau()
  for (let i = 0; i < 120; i++) w = voler(cfg, cfg, w, 1 / 60, { x: 1, y: 0 }).vaisseau
  let w2 = nouveauVaisseau()
  for (let i = 0; i < 120; i++) w2 = voler(VAISSEAU, VAISSEAU, w2, 1 / 60, { x: 1, y: 0 }).vaisseau
  verifier('omnidirectionnel : il va à droite sans tourner son nez (qui reste en haut) ; un vaisseau ordinaire, lui, tourne', w.vx > 20 && w.cap === nouveauVaisseau().cap && Math.abs(w2.cap) < 0.2)
}
// LES TOURELLES DE L'INGÉNIEUR (Keko, 15/11) : posées sur son passage, espacées, cinq au plus, elles tirent seules et
// s'éteignent au bout de leur durée
{
  const tourelle = { id: 'tourelle', cadence: 0.8, degats: 3, portee: 75, vitesse: 220, vie: 0.5, dispersion: 0, guide: false, pose: { tous: 2.5, ecart: 28, duree: 18, pivot: 8, jet: 34, vol: 0.4 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [tourelle], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  // (immobile : il en LANCE autour de lui, à courte portée, chacune sur une place libre)
  const w = nouveauMonde(cfg, 3)
  for (let i = 0; i < 60 * 8; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const espaceesW = w.tourelles.every((a, i) => w.tourelles.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) >= 28))
  verifier('immobile, il lance ses tourelles autour de lui, à courte portée, chacune sur une place libre', w.tourelles.length >= 3 && espaceesW && w.tourelles.every((tu) => Math.abs(Math.hypot(tu.x, tu.y) - 34) < 0.5))
  // (lancée, elle vole avant de se déployer : elle ne tire qu'une fois posée)
  const wv = nouveauMonde(cfg, 3)
  const evv = avancerLeMonde(cfg, wv, 1 / 60, { x: 0, y: 0 }).evenements
  verifier('lancée, elle vole d’abord, puis se déploie', evv.some((e) => e.type === 'tourelleLancee') && !wv.tourelles[0].deployee && (() => { for (let i = 0; i < 30; i++) avancerLeMonde(cfg, wv, 1 / 60, { x: 0, y: 0 }); return wv.tourelles[0].deployee })())
  // (en volant : plusieurs, espacées, jamais plus de cinq)
  const w2 = nouveauMonde(cfg, 3)
  let auPlus = 0
  for (let i = 0; i < 60 * 30; i++) {
    avancerLeMonde(cfg, w2, 1 / 60, { x: 1, y: 0 })
    auPlus = Math.max(auPlus, w2.tourelles.length)
  }
  const espacees = w2.tourelles.every((a, i) => w2.tourelles.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) >= 28))
  // (plus de plafond — Keko, 07/12 : leur durée ÷ leur délai de pose, 18 ÷ 2,5 : sept ou huit à la fois)
  verifier(`en volant, il en pose sur son passage, espacées, sans plafond : ${auPlus} au plus, leur durée ÷ leur délai`, auPlus >= 7 && auPlus <= 8 && espacees)
  // (une tourelle tire sur un insecte à sa portée, pas au-delà)
  const w3 = nouveauMonde(cfg, 3)
  w3.ennemis.push(insecte(1, 50, 0))
  let tirs = 0
  for (let i = 0; i < 60 * 3; i++) {
    w3.ennemis[0].corps = { ...w3.ennemis[0].corps, x: 50, y: 0, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'obus') tirs++
  }
  verifier('une tourelle pivote vers l’insecte à sa portée et le touche', tirs >= 2 && w3.ennemis[0].pv < 1000)
  const w4 = nouveauMonde(cfg, 3)
  w4.ennemis.push(insecte(1, 200, 0))
  let tirs4 = 0
  for (let i = 0; i < 60 * 3; i++) {
    w4.ennemis[0].corps = { ...w4.ennemis[0].corps, x: 200, y: 0, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg, w4, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'obus') tirs4++
  }
  verifier('au-delà de sa portée, elle ne tire pas', tirs4 === 0)
  // (au bout de sa durée, elle s'éteint)
  const w5 = nouveauMonde(cfg, 3)
  avancerLeMonde(cfg, w5, 1 / 60, { x: 0, y: 0 })
  const posee = w5.tourelles.length === 1
  w5.armesA[0] = 1e9
  let finie = false
  for (let i = 0; i < 60 * 19; i++) for (const e of avancerLeMonde(cfg, w5, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'tourelleFinie') finie = true
  verifier('au bout de sa durée, la tourelle s’éteint', posee && finie && w5.tourelles.length === 0)
  // LES SIX CARTES DES TOURELLES (Keko, 07/12) — on pose les tourelles à la main, déployées, sans en lancer d'autres
  const essai = (pose: Record<string, unknown>, extra: Record<string, unknown>, places: [number, number][], ennemis: [number, number][], secondes: number, tenir = true, critique = 0) => {
    const ar = { ...tourelle, ...extra, pose: { ...tourelle.pose, ...pose } }
    const cf = { ...cfg, armes: [ar], passifs: { ...VAISSEAU.passifs, critique } } as ConfigVaisseau
    const wt = nouveauMonde(cf, 3)
    wt.armesA[0] = 1e9
    for (const [k, [x, y]] of places.entries()) wt.tourelles.push({ id: 900 + k, x, y, nee: 0, cap: 0, tirA: 0, arme: 0, x0: x, y0: y, lancee: 0, deployee: true, ...(pose.lourdes === true ? { lourde: true } : {}) })
    for (const [k, [x, y]] of ennemis.entries()) wt.ennemis.push(insecte(k + 1, x, y))
    const evs: Evenement[] = []
    const obus: Obus[] = []
    for (let i = 0; i < 60 * secondes; i++) {
      if (tenir) wt.ennemis.forEach((e) => (e.corps = { ...e.corps, x: ennemis[e.id - 1][0], y: ennemis[e.id - 1][1], vx: 0, vy: 0 }))
      wt.vaisseau = { ...wt.vaisseau, x: 0, y: 300, vx: 0, vy: 0 }
      evs.push(...avancerLeMonde(cf, wt, 1 / 60, { x: 0, y: 0 }).evenements)
      for (const o of wt.obus) if (!obus.includes(o)) obus.push(o)
    }
    return { wt, evs, obus }
  }
  // (DYNAMO : ses balles électrocutent)
  const dy = essai({}, { electrocution: { duree: 6, chance: 0.2, degats: 60, saut: 45 } }, [[0, 0]], [[40, 0]], 2)
  verifier('la Dynamo : les balles des tourelles électrocutent', dy.obus.length > 0 && dy.obus.every((o) => o.electrocution !== undefined) && dy.wt.ennemis[0].electrocute !== undefined)
  // (SHRAPNEL : la voisine de la cible, à 6 d'elle, perd aussi des points ; sans la carte, rien)
  const sh = essai({}, { zone: { rayon: 10, part: 0.5 } }, [[0, 0]], [[40, 0], [40, 7]], 2)
  const sansSh = essai({}, {}, [[0, 0]], [[40, 0], [40, 14]], 2)
  verifier(`le Shrapnel : la voisine de la cible perd ${(1000 - sh.wt.ennemis[1].pv).toFixed(0)} (sans lui, ${(1000 - sansSh.wt.ennemis[1].pv).toFixed(0)})`, sh.wt.ennemis[1].pv < 1000 && sansSh.wt.ennemis[1].pv === 1000)
  // (BASTION : le canon lourd tire deux fois moins vite, six fois plus fort, et vise le plus résistant)
  const ba = essai({ bastion: { chaque: 4, facteur: 6, lenteur: 2, ampleur: 1.4 }, lourdes: true }, {}, [[0, 0]], [[40, 0], [30, 20]], 3)
  verifier(`le Bastion : le canon lourd tire ${ba.obus.length} obus en 3 s (une tourelle, 4), de ${ba.obus[0]?.degats} (3)`, ba.obus.length >= 1 && ba.obus.length <= 2 && ba.obus.every((o) => o.degats === 18 && o.taille === 2))
  // (… une tourelle lancée sur quatre — la première comprise — est un canon lourd)
  const cfB = { ...cfg, armes: [{ ...tourelle, pose: { ...tourelle.pose, tous: 0.5, bastion: { chaque: 4, facteur: 6, lenteur: 2, ampleur: 1.4 } } }] } as ConfigVaisseau
  const wB = nouveauMonde(cfB, 3)
  for (let i = 0; i < 60 * 5; i++) avancerLeMonde(cfB, wB, 1 / 60, { x: 1, y: 0 })
  const lourdes = wB.tourelles.filter((tu) => tu.lourde === true).length
  verifier(`le Bastion : ${lourdes} lourdes sur ${wB.tourelles.length} tourelles lancées`, wB.tourelles.length >= 8 && lourdes === Math.ceil(wB.tourelles.length / 4))
  // (PROPULSEURS : un insecte à 150, hors de sa portée — elle file vers lui ; à portée, elle reste)
  const ch = essai({ propulseurs: { vitesse: 25, vue: 200 } }, {}, [[0, 0]], [[150, 0]], 2)
  const chP = essai({ propulseurs: { vitesse: 25, vue: 200 } }, {}, [[0, 0]], [[50, 0]], 2)
  verifier(`les Propulseurs : hors de portée, elle file vers l’insecte (${ch.wt.tourelles[0].x.toFixed(0)}) ; à portée, elle reste (${chP.wt.tourelles[0].x.toFixed(0)})`, ch.wt.tourelles[0].x > 40 && chP.wt.tourelles[0].x === 0)
  // (AUTODESTRUCTION : à la fin de sa vie, elle explose — l'insecte à 15, que la tourelle ne vise pas — elle ne tire pas
  // une seule balle dans cet essai, 3 — perd 3 + 9)
  const ad = essai({ autodestruction: { part: 3, rayon: 22 }, duree: 1 }, { cadence: 1e9 }, [[0, 0]], [[15, 0]], 2)
  verifier(`l’Autodestruction : en fin de vie, la tourelle explose — l’insecte à côté perd ${1000 - ad.wt.ennemis[0].pv}`, ad.wt.tourelles.length === 0 && 1000 - ad.wt.ennemis[0].pv === 12)
  // (… AVEC LES PROPULSEURS : elle fonce sur l'insecte à 60 — à sa portée — et explose à son contact, bien avant sa fin)
  // — « elles attendent la fin de leur durée » (Keko, 07/12) : à 0,5 s, elle est encore là ; à 2 s, elle a chargé
  const kz0 = essai({ autodestruction: { part: 3, rayon: 22 }, propulseurs: { vitesse: 25, vue: 200 }, duree: 1 }, { cadence: 1e9 }, [[0, 0]], [[60, 0]], 0.5)
  const kz = essai({ autodestruction: { part: 3, rayon: 22 }, propulseurs: { vitesse: 25, vue: 200 }, duree: 1 }, { cadence: 1e9 }, [[0, 0]], [[60, 0]], 2)
  verifier(`Propulseurs et Autodestruction : la tourelle vit sa durée, puis fonce sur l’insecte et explose à son contact (${1000 - kz.wt.ennemis[0].pv})`, kz0.wt.tourelles.length === 1 && kz0.wt.tourelles[0].x === 0 && kz.wt.tourelles.length === 0 && kz.wt.ennemis[0].pv === 988)
  // (FUSILLADE : en 4,5 s, deux salves de cinq balles en plus des tirs simples — la première dès qu'elle tire)
  const fu = essai({ barrage: { tous: 4, nombre: 5, ouverture: 0.7 } }, {}, [[0, 0]], [[40, 0]], 4.5)
  const sansFu = essai({}, {}, [[0, 0]], [[40, 0]], 4.5)
  verifier(`la Fusillade : ${fu.obus.length} balles en 4,5 s (sans elle, ${sansFu.obus.length})`, fu.obus.length === sansFu.obus.length + 8)
  // (COORDINATION : critique certain ; trois tourelles à portée de l'insecte : chaque critique fait tirer les deux autres
  // une balle de plus, qui n'en relance pas)
  const co = essai({ coordination: { part: 0.5 } }, {}, [[0, 0], [0, 30], [0, -30]], [[40, 0]], 1, true, 1000)
  const sansCo = essai({}, {}, [[0, 0], [0, 30], [0, -30]], [[40, 0]], 1, true, 1000)
  const coordonnees = co.obus.filter((o) => o.coordonne === true).length
  // (… À LA MOITIÉ DES DÉGÂTS — Keko, 10/12 — voir `Arme.pose.coordination`)
  const plein = co.obus.find((o) => o.coordonne !== true)!.degats
  const moitie = co.obus.find((o) => o.coordonne === true)?.degats ?? 0
  verifier(`la Coordination : ${co.obus.length} balles en 1 s, dont ${coordonnees} coordonnées (sans elle, ${sansCo.obus.length}), à ${moitie} au lieu de ${plein}`, coordonnees > 0 && co.obus.length > sansCo.obus.length && co.evs.some((e) => e.type === 'coordination') && Math.abs(moitie - plein / 2) < 1e-9)
}
// LES MINI-MISSILES (Keko, 15/11) : à l'impact, ils explosent et touchent aussi les ennemis aux alentours
{
  const mini = { id: 'minimissile', cadence: 1.6, degats: 5, portee: 120, vitesse: 110, vie: 1.8, dispersion: 0, guide: true, zone: { rayon: 18 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [mini], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const w = nouveauMonde(cfg, 3)
  // (la cible devant, une voisine à côté d'elle, une troisième loin d'elles)
  const places: [number, number][] = [[0, -60], [10, -66], [70, -60]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  let explose = false
  for (let i = 0; i < 60 * 2 && !explose; i++) {
    w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'explosionDeZone') explose = true
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier('un mini-missile explose à l’impact : la cible et sa voisine perdent 5, la lointaine rien', explose && pv[0] === 5 && pv[1] === 5 && pv[2] === 0)
}
// LE CHALUMEAU ET LE NAPALM DE LA SALAMANDRE (Keko, 15/11)
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const chalumeau = { id: 'chalumeau', cadence: 0.1, degats: 22, portee: 80, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.12, brulure: 1, dpsBrulure: 2, seul: true } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [chalumeau], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  const places: [number, number][] = [[0, -30], [0, -55]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  for (let i = 0; i < 60; i++) {
    w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  verifier('le chalumeau ne brûle que la plus proche dans son faisceau, fort', Math.abs(1000 - w.ennemis[0].pv - 22) < 1 && w.ennemis[1].pv === 1000)
  const napalm = { id: 'napalm', cadence: 1.5, degats: 0, portee: 75, vitesse: 120, vie: 1.2, dispersion: 0, guide: false, napalm: { rayon: 14, duree: 4, dps: 6, brulure: 1.5, dpsBrulure: 3 } }
  const cfg2 = { ...cfg, armes: [napalm] }
  const w2 = nouveauMonde(cfg2, 3)
  // (la cible derrière une autre, sur le chemin : la boule passe au-dessus)
  const pl2: [number, number][] = [[0, -60], [0, -30]]
  w2.ennemis.push(insecte(1, 0, -60))
  let flaque = false
  for (let i = 0; i < 60 * 3; i++) {
    w2.ennemis[0].corps = { ...w2.ennemis[0].corps, x: 0, y: -60, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg2, w2, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'flaque') flaque = true
  }
  verifier('le napalm retombe sur la cible en flaque de feu, qui la brûle', flaque && w2.flaques.some((f) => Math.hypot(f.x, f.y + 60) < 4) && 1000 - w2.ennemis[0].pv > 6)
  const w3 = nouveauMonde(cfg2, 3)
  pl2.forEach(([x, y], k) => w3.ennemis.push(insecte(k + 1, x, y)))
  w3.ennemis[1].pv = 1000
  // (on vise la plus lointaine : verrouillée)
  verrouiller(w3, 1)
  let touchee = false
  for (let i = 0; i < 50; i++) {
    w3.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: pl2[k][0], y: pl2[k][1], vx: 0, vy: 0 }))
    for (const e of avancerLeMonde(cfg2, w3, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiTouche' && e.id === 2) touchee = true
  }
  verifier('une boule de napalm passe au-dessus d’un insecte sur son chemin sans le toucher', !touchee && w3.ennemis[1].pv === 1000)
  // (la flaque s'éteint)
  for (let i = 0; i < 60 * 6; i++) avancerLeMonde(cfg2, w2, 1 / 60, { x: 0, y: 0 })
  w2.armesA[0] = 1e9
  for (let i = 0; i < 60 * 5; i++) avancerLeMonde(cfg2, w2, 1 / 60, { x: 0, y: 0 })
  verifier('la flaque s’éteint au bout de sa durée', w2.flaques.length === 0)
}
// LE RAYON THERMIQUE DE LA SALAMANDRE (Keko, 15/11) : il fait le tour du vaisseau, et ce qu'il balaie prend un gros coup
// et brûle — une fois par tour ; hors de portée, il ne part pas
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rayon = { id: 'rayon', cadence: 3, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false, balayage: { tous: 3, duree: 0.9, longueur: 70, degats: 10, brulure: 2, dpsBrulure: 4, depart: -Math.PI / 2 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rayon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  // (quatre insectes tout autour, à portée ; un cinquième trop loin)
  const places: [number, number][] = [[0, -40], [40, 0], [0, 40], [-40, 0], [0, -150]]
  const w = nouveauMonde(cfg, 3)
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  let tours = 0
  for (let i = 0; i < 60; i++) {
    w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'balayage') tours++
  }
  const coups = w.ennemis.map((e) => 1000 - e.pv)
  verifier('le rayon fait un tour : les quatre insectes autour prennent chacun un coup et brûlent, une seule fois ; le lointain, rien', tours === 1 && coups.slice(0, 4).every((d) => d >= 10 && d < 10 + 4 * 1.2) && coups[4] === 0 && w.ennemis[0].bruleA !== undefined)
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 0, -150))
  let tours2 = 0
  for (let i = 0; i < 60 * 4; i++) {
    w2.ennemis[0].corps = { ...w2.ennemis[0].corps, x: 0, y: -150, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'balayage') tours2++
  }
  verifier('personne à portée : le rayon ne part pas', tours2 === 0)
}
// LE RAYON CANALISÉ (Keko, 15/11) : il reste sur une cible et chauffe ; le verrouillé d'abord ; hors de portée, rien
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rayon = { id: 'rayon', cadence: 0.1, degats: 0, portee: 80, vitesse: 0, vie: 0, dispersion: 0, guide: false, canalise: { dps: 10, brulure: 1.5, dpsBrulure: 3 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rayon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const places: [number, number][] = [[0, -40], [50, 30], [0, -200]]
  const w = nouveauMonde(cfg, 3)
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  const pas = (n: number): void => {
    for (let i = 0; i < n; i++) {
      w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
  }
  pas(60)
  const s1 = 1000 - w.ennemis[0].pv
  pas(60)
  const s2 = 1000 - w.ennemis[0].pv - s1
  // (DES DÉGÂTS FIXES — Keko, 20/11 : plus de montée en puissance)
  verifier(`le rayon reste sur le plus proche, à dégâts fixes : la deuxième seconde coûte autant que la première (${s1.toFixed(1)}, ${s2.toFixed(1)}) ; les autres, rien`, Math.abs(s1 - s2) < 0.5 && s1 > 9.5 && w.ennemis[1].pv === 1000 && w.ennemis[2].pv === 1000 && w.canal?.cible === 1)
  verrouiller(w, 2)
  pas(30)
  verifier('verrouillé à portée, il passe sur lui, à pleins dégâts tout de suite (5 en 0,5 s)', w.canal?.cible === 2 && Math.abs(1000 - w.ennemis[1].pv - 5) < 0.3)
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 0, -200))
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
  verifier('personne à portée : pas de rayon', w2.canal === null && w2.ennemis[0].pv === 1000)
}
// L'ÉLECTRICITÉ DE LA SENTINELLE (Keko, 15/11) : les drones frappent d'arcs, la chaîne rebondit, l'aura brûle autour
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const base = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const tenir = (w: ReturnType<typeof nouveauMonde>, cfg: ConfigVaisseau, places: [number, number][], n: number): Evenement[] => {
    const evs: Evenement[] = []
    for (let i = 0; i < n; i++) {
      w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
      evs.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    return evs
  }
  // (les drones : des arcs, pas d'obus)
  const drone = { id: 'drone', cadence: 0.5, degats: 2, portee: 40, vitesse: 200, vie: 0.5, dispersion: 0, guide: false, eclair: true }
  const cfgD = { ...base, armes: [0, 1, 2].map((k) => ({ ...drone, place: k, orbite: { rayon: 20, vitesse: 1.7, phase: (k * 2 * Math.PI) / 3, laisse: 120 } })) }
  const wD = nouveauMonde(cfgD, 3)
  wD.ennemis.push(insecte(1, 0, 60))
  const evD = tenir(wD, cfgD, [[0, 60]], 120)
  verifier('les drones électriques frappent d’arcs, sans obus', evD.some((e) => e.type === 'arc') && !evD.some((e) => e.type === 'obus') && wD.obus.length === 0 && wD.ennemis[0].pv < 1000)
  // (la chaîne : quatre insectes en ligne, espacés de 30 ; un cinquième trop loin du dernier)
  const chaine = { id: 'chaine', cadence: 1.5, degats: 10, portee: 90, vitesse: 0, vie: 0, dispersion: 0, guide: false, chaine: { rebonds: 4, saut: 45, attenuation: 0.8 } }
  const cfgC = { ...base, armes: [chaine] }
  const pl: [number, number][] = [[0, -40], [30, -40], [60, -40], [90, -40], [200, -40]]
  const wC = nouveauMonde(cfgC, 3)
  pl.forEach(([x, y], k) => wC.ennemis.push(insecte(k + 1, x, y)))
  const evC = tenir(wC, cfgC, pl, 1)
  const ch = evC.find((e) => e.type === 'chaine')
  const pertes = wC.ennemis.map((e) => 1000 - e.pv)
  verifier('la chaîne part sur le plus proche et rebondit de proche en proche, en s’affaiblissant ; trop loin, elle s’arrête', ch !== undefined && ch.type === 'chaine' && ch.points.length === 5 && Math.abs(pertes[0] - 10) < 1e-9 && Math.abs(pertes[1] - 8) < 1e-9 && Math.abs(pertes[3] - 5.12) < 1e-9 && pertes[4] === 0)
  // (l'aura : ce qui est dans son rayon perd ses points par seconde ; au-delà, rien)
  const aura = { id: 'aura', cadence: 0.1, degats: 0, portee: 32, vitesse: 0, vie: 0, dispersion: 0, guide: false, aura: { rayon: 32, dps: 4 } }
  const cfgA = { ...base, armes: [aura] }
  const wA = nouveauMonde(cfgA, 3)
  wA.ennemis.push(insecte(1, 20, 0), insecte(2, 80, 0))
  tenir(wA, cfgA, [[20, 0], [80, 0]], 60)
  verifier('l’aura brûle ce qui est autour du vaisseau, sans cesse ; au-delà, rien', Math.abs(1000 - wA.ennemis[0].pv - 4) < 0.1 && wA.ennemis[1].pv === 1000)
}
// LA SCIE DE L'INGÉNIEUR (Keko, 15/11) : lancée vers l'ennemi, elle s'arrête à sa portée, revient au vaisseau là où il
// est, coupe à l'aller et au retour
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const scie = { id: 'scie', cadence: 1.6, degats: 7, portee: 80, vitesse: 0, vie: 0, dispersion: 0, guide: false, scie: { aller: 0.7, retour: 200, virage: 6, rayon: 5 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [scie], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const tenir = (w: ReturnType<typeof nouveauMonde>, places: [number, number][], n: number, dir: { x: number; y: number }): Evenement[] => {
    const evs: Evenement[] = []
    for (let i = 0; i < n; i++) {
      w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
      evs.push(...avancerLeMonde(cfg, w, 1 / 60, dir).evenements)
    }
    return evs
  }
  // (immobile : un insecte à 50 sur son chemin — coupé à l'aller, puis au retour ; la scie va jusqu'à ~80 et revient)
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 50, 0))
  let loin = 0
  const evs: Evenement[] = []
  for (let i = 0; i < 90; i++) {
    evs.push(...tenir(w, [[50, 0]], 1, { x: 0, y: 0 }))
    for (const s of w.scies) loin = Math.max(loin, Math.hypot(s.x, s.y))
    if (evs.some((e) => e.type === 'scieRattrapee')) break
  }
  verifier('la scie part vers l’insecte, s’arrête au bout de sa portée et revient au vaisseau', evs.some((e) => e.type === 'scieLancee') && evs.some((e) => e.type === 'scieRattrapee') && Math.abs(loin - 80) < 6 && w.scies.length === 0)
  verifier('elle coupe à l’aller ET au retour, une fois dans chaque sens', Math.abs(1000 - w.ennemis[0].pv - 14) < 1e-9)
  // (personne à portée : il la garde)
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 200, 0))
  const ev2 = tenir(w2, [[200, 0]], 60, { x: 0, y: 0 })
  verifier('personne à portée : il garde sa scie', !ev2.some((e) => e.type === 'scieLancee') && w2.scies.length === 0)
  // (il se déplace pendant le vol : elle le rejoint là où il est — ce n'est plus le point du lancer)
  const w3 = nouveauMonde(cfg, 3)
  w3.ennemis.push(insecte(1, 0, -60))
  const ev3: Evenement[] = []
  for (let i = 0; i < 240 && !ev3.some((e) => e.type === 'scieRattrapee'); i++) ev3.push(...tenir(w3, [[0, -60]], 1, { x: 1, y: 0 }))
  const re = ev3.find((e) => e.type === 'scieRattrapee')
  // (PLUSIEURS À LA FOIS — Keko, 07/12 : à cadence 0,4, il en lance une nouvelle sans attendre le retour de la première)
  const cfgV = { ...cfg, armes: [{ ...scie, cadence: 0.4 }] }
  const w4 = nouveauMonde(cfgV, 3)
  w4.ennemis.push(insecte(1, 50, 0))
  let enVol = 0
  for (let i = 0; i < 120; i++) {
    w4.ennemis[0].corps = { ...w4.ennemis[0].corps, x: 50, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfgV, w4, 1 / 60, { x: 0, y: 0 })
    enVol = Math.max(enVol, w4.scies.length)
  }
  verifier(`à cadence 0,4, plusieurs scies en vol à la fois : ${enVol}`, enVol >= 3)
  // (LE VITRIOL — Keko, 08/12 : la coupe ronge ; sans la carte, rien)
  const cfgA = { ...cfg, armes: [{ ...scie, corrosif: { duree: 3, bonus: 0.2 } }] }
  const w5 = nouveauMonde(cfgA, 3)
  w5.ennemis.push(insecte(1, 50, 0))
  for (let i = 0; i < 40; i++) {
    w5.ennemis[0].corps = { ...w5.ennemis[0].corps, x: 50, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfgA, w5, 1 / 60, { x: 0, y: 0 })
  }
  verifier('le Vitriol : la scie ronge ce qu’elle coupe ; sans lui, rien', w5.ennemis[0].acide !== undefined && w.ennemis[0].acide === undefined)
  // (LA TOUPIE — Keko, 08/12 : un insecte à 75, au bout de sa course — elle s'y arrête 1 s et le frappe toutes les
  // 0,2 s ; sans elle, deux coupes)
  const mesurer = (sc: Record<string, unknown>, places: [number, number][]) => {
    const cf = { ...cfg, armes: [{ ...scie, cadence: 1e9, scie: { ...scie.scie, ...sc } }] }
    const wx = nouveauMonde(cf, 3)
    places.forEach(([x, y], k) => wx.ennemis.push(insecte(k + 1, x, y)))
    for (let i = 0; i < 60 * 4; i++) {
      wx.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
      avancerLeMonde(cf, wx, 1 / 60, { x: 0, y: 0 })
    }
    return wx.ennemis.map((e) => 1000 - e.pv)
  }
  const [tp] = mesurer({ toupie: { duree: 1, rayon: 18, tic: 0.2 } }, [[75, 0]])
  const [sansTp] = mesurer({}, [[75, 0]])
  verifier(`la Toupie : au bout de sa course, elle tourne sur place et frappe ce qui l’entoure — ${tp} (sans elle, ${sansTp})`, tp >= 7 * 6 && sansTp === 14)
  // (L'ENTAILLE — Keko, 08/12, refaite : la scie qui recoupe au retour un ennemi qu'elle a coupé à l'aller lui inflige une
  // coupe bonus ; avec la Toupie, ce qu'elle a meulé et qu'elle recoupe en partant)
  const [en] = mesurer({ entaille: { part: 1 } }, [[50, 0]])
  const [enTp] = mesurer({ entaille: { part: 1 }, toupie: { duree: 1, rayon: 18, tic: 0.2 } }, [[75, 0]])
  verifier(`l’Entaille : à l’aller puis au retour, ${en} (sans elle, ${sansTp}) ; avec la Toupie, ${enTp} (sans elle, ${tp})`, en === sansTp + 7 && enTp === tp + 7)
  // (LA FRONDE — Keko, 08/12 : un insecte devant, à 40, un derrière, à 50 ; sans elle, celui de derrière n'est jamais
  // coupé ; avec elle, la scie repart par l'arrière et le coupe à l'aller et au retour — avec la Toupie, sur les deux courses)
  const fr = mesurer({ fronde: true }, [[40, 0], [-50, 0]])
  const sansFr = mesurer({}, [[40, 0], [-50, 0]])
  const frTp = mesurer({ fronde: true, toupie: { duree: 1, rayon: 18, tic: 0.2 } }, [[75, 0], [-75, 0]])
  verifier(`la Fronde : derrière, ${fr[1]} (sans elle, ${sansFr[1]}) ; devant, ${fr[0]} ; avec la Toupie, au bout des deux courses, ${frTp[0]} et ${frTp[1]}`, sansFr[1] === 0 && fr[1] === 14 && fr[0] === 14 && frTp[0] >= 42 && frTp[1] >= 42)
  // (L'AFFÛTAGE — cinq insectes en ligne : chacun coupé aiguise la lame pour les suivants)
  const ligne: [number, number][] = [[20, 0], [30, 0], [40, 0], [50, 0], [60, 0]]
  const af = mesurer({ affutage: { part: 0.15 } }, ligne)
  const sansAf = mesurer({}, ligne)
  const somme = (l: number[]) => l.reduce((x, y) => x + y, 0)
  verifier(`l’Affûtage : cinq insectes en ligne prennent ${somme(af).toFixed(0)} (sans lui, ${somme(sansAf)})`, somme(af) > somme(sansAf) * 1.4)
  // (À L'AVANT — Keko, 08/12 : avec un lance-scie à la proue, à 10 devant lui, elle y revient, pas à son centre)
  const cfgB = { ...cfg, armes: [{ ...scie, cadence: 1e9, bouche: { x: 10, y: 0 } }] }
  const w6 = nouveauMonde(cfgB, 3)
  w6.ennemis.push(insecte(1, 0, -60))
  const ev6: Evenement[] = []
  for (let i = 0; i < 300 && !ev6.some((e) => e.type === 'scieRattrapee'); i++) {
    w6.ennemis[0].corps = { ...w6.ennemis[0].corps, x: 0, y: -60, vx: 0, vy: 0 }
    ev6.push(...avancerLeMonde(cfgB, w6, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const re6 = ev6.find((e) => e.type === 'scieRattrapee')
  const bo6 = { x: w6.vaisseau.x + Math.cos(w6.vaisseau.cap) * 10, y: w6.vaisseau.y + Math.sin(w6.vaisseau.cap) * 10 }
  verifier(`elle revient au lance-scie, à l’avant (à ${re6 === undefined ? '—' : Math.hypot(re6.x - bo6.x, re6.y - bo6.y).toFixed(1)} de lui)`, re6 !== undefined && Math.hypot(re6.x - bo6.x, re6.y - bo6.y) <= 7)
  // (LE BOOMERANG — Keko, 08/12 : critique certain ; chaque coupe critique lance une mini-scie, qui boucle et lui revient)
  const cfgM = { ...cfg, armes: [{ ...scie, cadence: 1e9, scie: { ...scie.scie, boomerang: { part: 0.5, rayon: 30, duree: 0.6 } } }], passifs: { ...VAISSEAU.passifs, critique: 1000 } }
  const w7 = nouveauMonde(cfgM, 3)
  w7.ennemis.push(insecte(1, 40, 0), insecte(2, 55, 5))
  let minis = 0
  let loinMini = 0
  const ev7: Evenement[] = []
  for (let i = 0; i < 60 * 3; i++) {
    w7.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: [40, 55][k], y: [0, 5][k], vx: 0, vy: 0 }))
    ev7.push(...avancerLeMonde(cfgM, w7, 1 / 60, { x: 0, y: 0 }).evenements)
    for (const sm of w7.scies) if (sm.mini !== undefined) {
      const mere = w7.scies.find((x) => x.id === sm.mini!.de)
      if (mere !== undefined) loinMini = Math.max(loinMini, Math.hypot(sm.x - mere.x, sm.y - mere.y))
    }
    minis = Math.max(minis, w7.scies.filter((x) => x.mini !== undefined).length)
  }
  verifier(`le Boomerang : ${ev7.filter((e) => e.type === 'boomerang').length} mini-scies lancées sur critique, jusqu’à ${minis} à la fois, à ${loinMini.toFixed(0)} de la scie au plus ; toutes rangées`, ev7.filter((e) => e.type === 'boomerang').length >= 2 && loinMini > 20 && loinMini < 40 && w7.scies.every((x) => x.mini === undefined))
  verifier('il se déplace : elle revient vers lui, là où il est, en arc', re !== undefined && re.type === 'scieRattrapee' && Math.hypot(re.x - w3.vaisseau.x, re.y - w3.vaisseau.y) < 12 && w3.vaisseau.x > 30)
}
// LES BALISES DE L'INGÉNIEUR (Keko, 15/11) : posées sur son passage, reliées deux à deux ; un insecte entre deux balises
// reliées prend un rivet de chaque côté
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const balise = { id: 'balise', cadence: 0.7, degats: 8, portee: 90, vitesse: 0, vie: 0, dispersion: 0, guide: false, balise: { tous: 1.5, ecart: 40, max: 6, duree: 35, garde: 3, periode: 0.5 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [balise], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  // (immobile : une seule balise)
  const w = nouveauMonde(cfg, 3)
  for (let i = 0; i < 180; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier('immobile, il ne pose qu’une balise', w.balises.length === 1)
  // (en volant : des balises espacées sur son passage, reliées à la précédente, quatre au plus)
  const w2 = nouveauMonde(cfg, 3)
  let auPlus = 0
  let premieres: typeof w2.balises = []
  for (let i = 0; i < 60 * 12; i++) {
    avancerLeMonde(cfg, w2, 1 / 60, { x: i < 200 ? 1 : 0, y: i < 200 ? 0 : 1 })
    auPlus = Math.max(auPlus, w2.balises.length)
    if (premieres.length === 0 && w2.balises.length === 3) premieres = w2.balises.map((b) => ({ ...b, liens: [...b.liens] }))
  }
  const espacees = w2.balises.every((b, k) => k === 0 || Math.hypot(b.x - w2.balises[k - 1].x, b.y - w2.balises[k - 1].y) >= 40)
  verifier('en volant, il pose des balises espacées sur son passage, six au plus, par trios : chacune reliée à la précédente de son trio, la première d’un trio à rien', auPlus === 6 && w2.balises.length <= 6 && espacees && w2.balises.every((b, k) => (b.rang === 0 ? b.liens.length === 0 : k === 0 /* (la plus vieille a sauté : la liste peut commencer au milieu d'un trio) */ || b.liens.some((li) => li.vers === w2.balises[k - 1].id))))
  verifier('toutes les trois, la troisième est reliée aussi à la première : un triangle', premieres.length === 3 && premieres[2].liens.map((li) => li.vers).sort().join() === [premieres[0].id, premieres[1].id].sort().join() && premieres[1].liens.length === 1)
  // (après un triangle, la balise suivante commence un autre triangle : elle n'est pas reliée au premier)
  const w5 = nouveauMonde(cfg, 3)
  for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cfg, w5, 1 / 60, { x: i < 100 ? 1 : 0, y: i < 100 ? 0 : 1 })
  const trois = w5.balises.length
  w5.vaisseau = { ...w5.vaisseau, x: w5.vaisseau.x + 500, y: w5.vaisseau.y + 300 }
  for (let i = 0; i < 60 * 2 && w5.balises.length === trois; i++) avancerLeMonde(cfg, w5, 1 / 60, { x: 0, y: 0 })
  const quatrieme = w5.balises[3]
  verifier('après un triangle, la balise suivante commence un autre triangle, sans lien avec le premier', trois === 3 && quatrieme !== undefined && quatrieme.rang === 0 && quatrieme.liens.length === 0 && !w5.balises.slice(0, 3).some((b) => b.liens.some((li) => li.vers === quatrieme.id)))
  // (UN TRIANGLE S'ÉTEINT D'UN BLOC, à la fin de vie de sa dernière balise ; le septième pose fait sauter le plus vieux triangle entier)
  const w6 = nouveauMonde(cfg, 3)
  let n6 = 0
  const tenirJusqua = (t: number, dir: { x: number; y: number }): void => {
    while (w6.t < t) {
      avancerLeMonde(cfg, w6, 1 / 60, dir)
      n6 = Math.max(n6, w6.balises.length)
    }
  }
  tenirJusqua(1.6, { x: 1, y: 0 })
  tenirJusqua(3.3, { x: 0, y: 1 })
  tenirJusqua(3.6, { x: 0, y: 0 })
  const trio = w6.balises.map((b) => b.id)
  w6.armesA[0] = 1e9 // (il dérive encore : plus de pose, on regarde ce triangle seul)
  const derniereNee = Math.max(...w6.balises.map((b) => b.nee))
  tenirJusqua(36, { x: 0, y: 0 })
  const encore = w6.balises.length
  tenirJusqua(derniereNee + 35.1, { x: 0, y: 0 })
  verifier('un triangle s’éteint d’un bloc, à la fin de vie de sa dernière balise (la première, plus vieille, l’attend)', trio.length === 3 && encore === 3 && w6.balises.length === 0)
  // (LES CRISTAUX, SANS NOMBRE MAXIMUM — Keko, 20/11 : leur durée seule borne combien il en reste, comptée du triangle fermé)
  {
    const cristal = { ...balise, id: 'cristal', balise: { tous: 1.5, ecart: 40, duree: 35, garde: 3, periode: 0.5, irradie: { dps: 8 } } }
    const cfgC = { ...cfg, armes: [cristal] }
    const wc = nouveauMonde(cfgC, 3)
    let auPlusC = 0
    for (let i = 0; i < 60 * 12; i++) {
      avancerLeMonde(cfgC, wc, 1 / 60, { x: Math.cos(i / 90), y: Math.sin(i / 90) })
      auPlusC = Math.max(auPlusC, wc.balises.length)
    }
    // (puis il ne pose plus : les triangles fermés s'éteignent 35 s après leur troisième cristal ; un trio resté ouvert demeure)
    wc.armesA[0] = 1e9
    const ouverts = wc.balises.filter((b) => !wc.balises.some((o) => o.trio === b.trio && o.rang === 2)).length
    const fermeA = Math.max(...wc.balises.filter((b) => b.rang === 2).map((b) => b.nee))
    while (wc.t < fermeA + 35.1) avancerLeMonde(cfgC, wc, 1 / 60, { x: 0, y: 0 })
    verifier(`les cristaux, sans nombre maximum : ${auPlusC} posés à la fois en 12 s ; 35 s après sa fermeture, chaque triangle s’est éteint, et le trio resté ouvert (${ouverts}) demeure`, auPlusC > 6 && wc.balises.length === ouverts)
  }
  const w7 = nouveauMonde(cfg, 3)
  const poses: number[] = []
  let apres7 = -1
  for (let i = 0; i < 60 * 12 && apres7 < 0; i++) {
    const r = avancerLeMonde(cfg, w7, 1 / 60, { x: Math.cos(i / 90), y: Math.sin(i / 90) })
    if (r.evenements.some((e) => e.type === 'balisePosee')) poses.push(w7.balises.length)
    if (poses.length === 7) apres7 = w7.balises.length
  }
  verifier('la septième balise fait sauter le plus vieux triangle, entier', apres7 === 4 && new Set(w7.balises.map((b) => b.trio)).size === 2)
  // (deux balises à 60 l'une de l'autre, un insecte qui reste sur la ligne : elle s'éclaire une fois, il prend un coup)
  const w3 = nouveauMonde(cfg, 3)
  w3.vaisseau = { ...w3.vaisseau, x: 0, y: 200 }
  w3.balises.push({ id: 900, x: -30, y: 0, nee: 0, arme: 0, rang: 0, trio: 900, liens: [] }, { id: 901, x: 30, y: 0, nee: 0, arme: 0, rang: 1, trio: 900, liens: [{ vers: 900, sur: [], dechargeA: 0 }] })
  w3.armesA[0] = 1e9
  w3.ennemis.push(insecte(1, 0, 1), insecte(2, 0, 40))
  const ev3: Evenement[] = []
  for (let i = 0; i < 12; i++) {
    w3.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: 0, y: [1, 40][k], vx: 0, vy: 0 }))
    ev3.push(...avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('un insecte franchit la ligne entre deux balises : elle s’éclaire, il prend un coup tout de suite ; à l’écart, rien', ev3.filter((e) => e.type === 'ligne').length === 1 && Math.abs(1000 - w3.ennemis[0].pv - 8) < 1e-9 && w3.ennemis[1].pv === 1000 && !ev3.some((e) => e.type === 'obus'))
  // (deux insectes : l'un entre, l'autre entre deux pas après, le premier encore dessus — sans recharge : deux éclairs,
  // le premier prend deux coups, le second un ; puis l'un sort et rentre : un coup de plus à chacun)
  const w8 = nouveauMonde(cfg, 3)
  w8.vaisseau = { ...w8.vaisseau, x: 0, y: 200 }
  w8.balises.push({ id: 900, x: -30, y: 0, nee: 0, arme: 0, rang: 0, trio: 900, liens: [] }, { id: 901, x: 30, y: 0, nee: 0, arme: 0, rang: 1, trio: 900, liens: [{ vers: 900, sur: [], dechargeA: 0 }] })
  w8.armesA[0] = 1e9
  w8.ennemis.push(insecte(1, -10, 0), insecte(2, 10, 30))
  const ev8: Evenement[] = []
  const pas8 = (y2: number): void => {
    w8.ennemis[0].corps = { ...w8.ennemis[0].corps, x: -10, y: 0, vx: 0, vy: 0 }
    w8.ennemis[1].corps = { ...w8.ennemis[1].corps, x: 10, y: y2, vx: 0, vy: 0 }
    ev8.push(...avancerLeMonde(cfg, w8, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  pas8(30)
  pas8(30)
  pas8(1)
  pas8(1)
  const a8 = [1000 - w8.ennemis[0].pv, 1000 - w8.ennemis[1].pv]
  pas8(30)
  pas8(1)
  verifier('sans recharge : deux insectes qui franchissent l’un après l’autre — deux éclairs, celui encore dessus prend deux coups ; il ressort et rentre, un coup de plus à chacun', ev8.filter((e) => e.type === 'ligne').length === 3 && a8[0] === 16 && a8[1] === 8 && 1000 - w8.ennemis[0].pv === 24 && 1000 - w8.ennemis[1].pv === 16)
  // (LA CLÔTURE ÉLECTRIQUE : il reste dessus 1,1 s — à l'entrée, puis toutes les 0,5 s : trois coups ; sorti, plus rien)
  const w9 = nouveauMonde(cfg, 3)
  w9.vaisseau = { ...w9.vaisseau, x: 0, y: 200 }
  w9.balises.push({ id: 900, x: -30, y: 0, nee: 0, arme: 0, rang: 0, trio: 900, liens: [] }, { id: 901, x: 30, y: 0, nee: 0, arme: 0, rang: 1, trio: 900, liens: [{ vers: 900, sur: [], dechargeA: 0 }] })
  w9.armesA[0] = 1e9
  w9.ennemis.push(insecte(1, 0, 1))
  const ev9: Evenement[] = []
  for (let i = 0; i < 60 * 2; i++) {
    w9.ennemis[0].corps = { ...w9.ennemis[0].corps, x: 0, y: i < 66 ? 1 : 40, vx: 0, vy: 0 }
    ev9.push(...avancerLeMonde(cfg, w9, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('tant qu’il reste sur la ligne, elle continue de décharger (à l’entrée, puis toutes les 0,5 s) ; sorti, plus rien', ev9.filter((e) => e.type === 'ligne').length === 3 && 1000 - w9.ennemis[0].pv === 24)
  // (personne entre elles : elles ne tirent pas)
  const w4 = nouveauMonde(cfg, 3)
  w4.vaisseau = { ...w4.vaisseau, x: 0, y: 200 }
  w4.balises.push({ id: 900, x: -30, y: 0, nee: 0, arme: 0, rang: 0, trio: 900, liens: [] }, { id: 901, x: 30, y: 0, nee: 0, arme: 0, rang: 1, trio: 900, liens: [{ vers: 900, sur: [], dechargeA: 0 }] })
  w4.armesA[0] = 1e9
  w4.ennemis.push(insecte(1, 60, 0))
  const ev4: Evenement[] = []
  for (let i = 0; i < 30; i++) {
    w4.ennemis[0].corps = { ...w4.ennemis[0].corps, x: 60, y: 0, vx: 0, vy: 0 }
    ev4.push(...avancerLeMonde(cfg, w4, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('personne entre elles (un insecte dans l’axe, mais au-delà) : la ligne ne s’éclaire pas', !ev4.some((e) => e.type === 'ligne') && w4.ennemis[0].pv === 1000)
}
// LE GIVRE DU FRIMAS (Keko, 15/11) : une traînée derrière le vaisseau, qui ralentit et ronge les insectes dedans
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const givre = { id: 'givre', cadence: 0.1, degats: 0, portee: 0, vitesse: 0, vie: 0, dispersion: 0, guide: false, givre: { ecart: 5, rayon: 7, duree: 3, dps: 6, ralenti: 0.35 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [givre], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  // (en volant vers la droite : des plaques espacées, toutes DERRIÈRE lui ; elles s'éteignent au bout de leur durée)
  const w = nouveauMonde(cfg, 3)
  for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 1, y: 0 })
  const derriere = w.givres.every((g) => g.x < w.vaisseau.x)
  const espacees = w.givres.every((g, k) => k === 0 || Math.hypot(g.x - w.givres[k - 1].x, g.y - w.givres[k - 1].y) >= 5)
  verifier('en vol, il sème une traînée de givre derrière lui, des plaques espacées', w.givres.length > 5 && derriere && espacees)
  w.vaisseau = { ...w.vaisseau, vx: 0, vy: 0 } // (le vide freine à peine : on l'arrête net)
  for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier('arrêté, il ne sème plus ; les plaques s’éteignent au bout de leur durée', w.givres.length <= 1)
  // (un insecte tenu dans une plaque : il perd ses points par seconde et il est gelé ; un autre, à côté, rien)
  const w2 = nouveauMonde(cfg, 3)
  w2.armesA[0] = 0
  w2.givres.push({ id: 900, arme: 0, x: 100, y: 0, nee: 0, rayon: 7, duree: 1e9, dps: 6, ralenti: 0.35 })
  w2.ennemis.push(insecte(1, 100, 0), insecte(2, 100, 40))
  const ev2: Evenement[] = []
  for (let i = 0; i < 60; i++) {
    w2.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: 100, y: [0, 40][k], vx: 0, vy: 0 }))
    ev2.push(...avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('un insecte dans le givre perd ses points par seconde et il est gelé (une fois annoncé) ; à côté, rien', Math.abs(1000 - w2.ennemis[0].pv - 6) < 0.2 && (w2.ennemis[0].geleA ?? 0) > w2.t && ev2.filter((e) => e.type === 'gele').length === 1 && w2.ennemis[1].pv === 1000 && (w2.ennemis[1].geleA ?? 0) < w2.t)
  // (L'INVASION : deux insectes marchent vers le portail, l'un dans le givre — il avance bien moins vite)
  const cfgI = { ...cfg, invasion: { ...VAISSEAU.invasion, active: true } }
  const w3 = nouveauMonde(cfgI, 3)
  w3.invasion.prochainA = 1e9
  w3.vaisseau = { ...w3.vaisseau, x: -2000, y: 0 }
  w3.givres.push({ id: 900, arme: 0, x: 300, y: 0, nee: 0, rayon: 40, duree: 1e9, dps: 0, ralenti: 0.35 })
  w3.ennemis.push(insecte(1, 300, 0), insecte(2, 0, 300))
  for (let i = 0; i < 90; i++) avancerLeMonde(cfgI, w3, 1 / 60, { x: 0, y: 0 })
  const fait = [300 - Math.hypot(w3.ennemis[0].corps.x, w3.ennemis[0].corps.y), 300 - Math.hypot(w3.ennemis[1].corps.x, w3.ennemis[1].corps.y)]
  verifier('gelé, un insecte avance bien moins vite vers le portail', fait[1] > 10 && fait[0] < fait[1] * 0.5)
}
// LES ÉCLATS DE GLACE DU FRIMAS (Keko, 15/11) : huit éclats à angles égaux tout autour, à sa cadence, s'il y a un insecte
// à portée ; ce qu'ils touchent est gelé
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const eclats = { id: 'eclats', cadence: 1.6, degats: 4, portee: 70, vitesse: 160, vie: 0.45, dispersion: 0, guide: false, salve: { nombre: 8, perce: true }, gel: { duree: 1.5, ralenti: 0.5 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [eclats], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 0, -40))
  const ev: Evenement[] = []
  let angles: number[] = []
  for (let i = 0; i < 30; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: -40, vx: 0, vy: 0 }
    const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
    if (r.some((e) => e.type === 'salve')) angles = w.obus.map((o) => Math.atan2(o.vy, o.vx)).sort((a, b) => a - b)
    ev.push(...r)
  }
  const egaux = angles.length === 8 && angles.every((a, k) => k === 0 || Math.abs(a - angles[k - 1] - Math.PI / 4) < 1e-6)
  verifier('une salve : huit éclats à angles égaux tout autour, une seule à la fois (sa cadence)', ev.filter((e) => e.type === 'salve').length === 1 && egaux)
  verifier('l’éclat qui touche gèle l’insecte (à la moitié de sa vitesse) et lui coûte ses points', 1000 - w.ennemis[0].pv === 4 && (w.ennemis[0].geleA ?? 0) > w.t && w.ennemis[0].ralenti === 0.5 && ev.some((e) => e.type === 'gele'))
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 0, -200))
  const ev2: Evenement[] = []
  for (let i = 0; i < 60; i++) {
    w2.ennemis[0].corps = { ...w2.ennemis[0].corps, x: 0, y: -200, vx: 0, vy: 0 }
    ev2.push(...avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  verifier('personne à portée : pas de salve', !ev2.some((e) => e.type === 'salve') && w2.obus.length === 0)
  // (LA COURONNE S'ORIENTE, LES ÉCLATS TRAVERSENT : deux insectes en ligne, hors des huit directions du nez — le premier
  // éclat part vers le plus proche, les touche tous les deux)
  const w3 = nouveauMonde(cfg, 3)
  const pl: [number, number][] = [[22, -14], [44, -28]]
  pl.forEach(([x, y], k) => w3.ennemis.push(insecte(k + 1, x, y)))
  for (let i = 0; i < 40; i++) {
    w3.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: pl[k][0], y: pl[k][1], vx: 0, vy: 0 }))
    avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
  }
  verifier('la couronne s’oriente sur le plus proche, et l’éclat traverse : les deux insectes en ligne sont touchés et gelés, une fois chacun', w3.ennemis.every((e) => 1000 - e.pv === 4 && (e.geleA ?? 0) > w3.t))
  // (LES GROS ÉCLATS SE BRISENT — Keko, 16/11 : l'éclat s'arrête sur le premier insecte et ses fragments filent en cône
  // derrière lui : celui de derrière en prend UN coup (2), celui de côté, hors du cône, rien ; la cible n'est pas retouchée)
  const cfg4 = { ...cfg, armes: [{ ...eclats, salve: { nombre: 8, eclatement: { nombre: 6, cone: 0.9, vitesse: 150, vie: 0.22, degats: 2 } } }] }
  const w4 = nouveauMonde(cfg4, 3)
  const pl4: [number, number][] = [[30, 0], [50, 0], [45, 18]]
  pl4.forEach(([x, y], k) => w4.ennemis.push(insecte(k + 1, x, y)))
  const ev4: Evenement[] = []
  for (let i = 0; i < 50; i++) {
    w4.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: pl4[k][0], y: pl4[k][1], vx: 0, vy: 0 }))
    ev4.push(...avancerLeMonde(cfg4, w4, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const pv4 = w4.ennemis.map((e) => 1000 - e.pv)
  verifier(`le gros éclat se brise sur la cible et ses fragments partent en cône derrière : ${pv4.join(' / ')} (4 à la cible, 2 à celui de derrière, gelé, 0 à celui de côté)`, ev4.filter((e) => e.type === 'eclatement').length === 1 && pv4[0] === 4 && pv4[1] === 2 && pv4[2] === 0 && (w4.ennemis[1].geleA ?? 0) > w4.t)
}

// LA TORNADE DE GIVRE DU FRIMAS (Keko, 15/11) : elle part du vaisseau, suit les insectes, gèle et ronge ce qui est dedans,
// et s'éteint au bout de sa durée
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const tornade = { id: 'tornade', cadence: 6, degats: 0, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, tornade: { vitesse: 18, virage: 3, duree: 4.5, rayon: 14, dps: 8, ralenti: 0.4 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [tornade], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 24, 20))
  const ev: Evenement[] = []
  let surLui = false
  for (let i = 0; i < 60 * 5; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 24, y: 20, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    if (w.tornades.length > 0 && Math.hypot(w.tornades[0].x - 24, w.tornades[0].y - 20) < 8) surLui = true
  }
  verifier('une tornade part du vaisseau, rejoint l’insecte, le gèle et le ronge, puis s’éteint au bout de sa durée', ev.filter((e) => e.type === 'tornade').length === 1 && surLui && w.ennemis[0].pv < 1000 - 8 * 2 && ev.some((e) => e.type === 'gele') && ev.some((e) => e.type === 'tornadeFinie') && w.tornades.length === 0)
  // (elle SUIT : l'insecte bouge, elle le rattrape là où il est)
  const w2 = nouveauMonde(cfg, 3)
  w2.ennemis.push(insecte(1, 20, 0))
  let pres = Infinity
  for (let i = 0; i < 60 * 4; i++) {
    const ey = (i / 60) * 8
    w2.ennemis[0].corps = { ...w2.ennemis[0].corps, x: 20, y: ey, vx: 0, vy: 8 }
    avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    if (i > 150 && w2.tornades.length > 0) pres = Math.min(pres, Math.hypot(w2.tornades[0].x - 20, w2.tornades[0].y - ey))
  }
  verifier('elle suit l’insecte qui bouge', pres < 10)
  const w3 = nouveauMonde(cfg, 3)
  w3.ennemis.push(insecte(1, 0, -300))
  const cap3 = w3.vaisseau.cap
  avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
  const depart = w3.tornades[0]
  // (… PUIS ELLE PART QUAND MÊME — Keko, 19/11 : « même quand il n'y a pas d'ennemis » : droit devant le nez)
  verifier('personne à portée : elle part quand même, droit devant le nez', w3.tornades.length === 1 && depart !== undefined && Math.abs(Math.atan2(depart.vy, depart.vx) - cap3) < 0.05)
}

// L'ORBE DE PLASMA DU PULSAR (Keko, 16/11) : elle file vers là où sera la cible, traverse ce qu'elle croise, et y éclate
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const plasma = { id: 'plasma', cadence: 1.4, degats: 5, portee: 110, vitesse: 70, vie: 2.2, dispersion: 0, guide: false, plasma: { rayon: 22, degats: 12 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arcDeTir: 0, armes: [plasma], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  // (la cible à 60, une voisine à 15 d'elle, plus loin du vaisseau, et une troisième à 60 de là, hors de l'éclat)
  w.ennemis.push(insecte(1, 60, 0), insecte(2, 68, 13), insecte(3, 60, 70))
  const ev: Evenement[] = []
  for (let i = 0; i < 72; i++) {
    for (const [k, [x, y]] of [[60, 0], [68, 13], [60, 70]].entries()) w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier('une orbe part, traverse la cible (5) et éclate au bout de sa course (12) : la voisine prend l’éclat, la lointaine rien', ev.filter((e) => e.type === 'explosionDeZone' && e.arme === 'plasma').length === 1 && pv[0] === 17 && pv[1] === 12 && pv[2] === 0 && w.obus.length === 0)
}

// LA SPHÈRE DE PLASMA DU PULSAR (Keko, 16/11) : elle part tout droit, tire de petits traits sur les insectes proches
// de sa trajectoire, ne touche rien elle-même, et s'éteint
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const sphere = { id: 'plasma', cadence: 9, degats: 3, portee: 110, vitesse: 0, vie: 0, dispersion: 0, guide: false, sphere: { vitesse: 40, duree: 3.2, rayon: 42, periode: 0.45, vitesseTir: 120 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [sphere], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  // (la cible, la plus proche, sur l'axe ; une voisine de la trajectoire, plus loin, à 25 de côté ; une loin d'elle, à 75)
  const places: [number, number][] = [[60, 0], [100, 25], [60, -75]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  const ev: Evenement[] = []
  let chemin: [number, number][] = []
  for (let i = 0; i < 60 * 3.5; i++) {
    places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    if (w.spheres.length > 0) chemin.push([w.spheres[0].x, w.spheres[0].y])
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  const droit = chemin.length > 10 && chemin.every(([, y]) => Math.abs(y - chemin[0][1]) < 1e-6)
  verifier('une sphère part tout droit vers l’insecte, tire sur la cible et sur la voisine de sa trajectoire (par 3), jamais sur la lointaine, puis s’éteint', ev.filter((e) => e.type === 'sphere').length === 1 && droit && pv[0] > 0 && pv[0] % 3 === 0 && pv[1] > 0 && pv[1] % 3 === 0 && pv[2] === 0 && ev.some((e) => e.type === 'sphereFinie') && w.spheres.length === 0)
}

// LE RAILGUN DU PULSAR (Keko, 16/11) : un trait instantané, très long, qui traverse tout — sur la ligne qui en traverse le plus
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rail = { id: 'rail', cadence: 2.6, degats: 16, portee: 220, vitesse: 0, vie: 0, dispersion: 0, guide: false, rail: { largeur: 3 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rail], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const tirer = (verrou: number | null) => {
    const w = nouveauMonde(cfg, 3)
    // (un seul insecte tout près, à gauche ; trois alignés vers le haut, le plus loin à 200 ; un hors de portée, à 260)
    for (const [k, [x, y]] of ([[-30, 0], [0, -60], [0, -130], [0, -200], [0, -260]] as [number, number][]).entries()) w.ennemis.push(insecte(k + 1, x, y))
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    w.verrou = verrou
    const ev = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
    return { ev, pv: w.ennemis.map((e) => 1000 - e.pv) }
  }
  const libre = tirer(null)
  verifier('le railgun tire à l’instant sur la ligne qui en traverse le plus : les trois alignés, jusqu’à 200, perdent 16 ; le proche à côté et celui au-delà de la portée, rien', libre.ev.filter((e) => e.type === 'rail').length === 1 && libre.pv[0] === 0 && libre.pv[1] === 16 && libre.pv[2] === 16 && libre.pv[3] === 16 && libre.pv[4] === 0)
  const verrouille = tirer(1)
  verifier('un insecte verrouillé : le trait va sur lui', verrouille.pv[0] === 16 && verrouille.pv[1] === 0)
}

// LE CRITIQUE EST À L'ARME (Keko, 22/11) : un coup critique ne plante pas (il s'appelait lui-même à l'infini : le premier
// critique de la partie arrêtait le jeu) ; le facteur est celui du vaisseau plus celui de l'arme
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rail = { id: 'rail', cadence: 2.6, degats: 16, portee: 220, vitesse: 0, vie: 0, dispersion: 0, guide: false, rail: { largeur: 3 }, critique: TOUT_CRITIQUE, critiques: 0.5 }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rail], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 }, passifs: { ...VAISSEAU.passifs, critique: 0, critiqueFacteur: 1.5 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 0, -60))
  w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
  let erreur = ''
  try {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  } catch (e) {
    erreur = String(e)
  }
  verifier(`un coup critique de l'arme (chance 100 %, facteur 150 % + 50 points) : ${erreur || `${1000 - w.ennemis[0].pv} de dégâts (32 attendus)`}`, erreur === '' && 1000 - w.ennemis[0].pv === 32)
}

// LES TENTACULES DU KRAKEN (Keko, 16/11) : chacune s'étend en courbe vers un insecte, le pique au bout de son élan,
// reste plantée, se rétracte, se repose, recommence
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  // (UNE SEULE, À LA PROUE, BEAUCOUP PLUS RAPIDE — Keko, 16/11)
  const tentacule = { id: 'tentacule', cadence: 0.05, degats: 6, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, tentacule: { ancres: [[7.2, 0]] as [number, number][], aller: 0.12, tenue: 0.06, retour: 0.12, virage: 0.35 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [tentacule], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const fouetter = (places: [number, number][], verrou: number | null, duree: number) => {
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    w.verrou = verrou
    const ev: Evenement[] = []
    let premiere = -1
    let virages = new Set<number>()
    for (let i = 0; i < 60 * duree; i++) {
      places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
      ev.push(...r)
      if (premiere < 0 && r.some((e) => e.type === 'piqure')) premiere = w.t
      for (const tn of w.tentacules) if (tn.fait === 'aller') virages.add(Math.sign(tn.virage))
    }
    return { w, ev, premiere, virages, pv: w.ennemis.map((e) => 1000 - e.pv) }
  }
  const un = fouetter([[30, 0], [0, 200]], null, 2)
  const piqures = un.ev.filter((e) => e.type === 'piqure').length
  verifier(`la tentacule s’étend vers l’insecte proche et le pique au bout de son élan (pas avant ${0.12} s) ; ${piqures} piqûres en 2 s — deux et demie par seconde —, 6 chacune ; le lointain, rien`, un.premiere >= 0.12 - 1e-9 && piqures >= 5 && un.pv[0] === piqures * 6 && un.pv[1] === 0)
  verifier('elles ne vont pas droit : chaque élan a son virage, d’un côté ou de l’autre', !un.virages.has(0) && un.virages.size >= 1)
  const proche = fouetter([[40, 0], [25, 10], [-10, 45]], null, 0.2)
  verifier('trois insectes à portée : elle pique le plus proche de sa racine', proche.pv[1] === 6 && proche.pv[0] === 0 && proche.pv[2] === 0)
  const verrou = fouetter([[40, 0], [25, 10], [-10, 45]], 3, 0.2)
  verifier('un insecte verrouillé : elle va sur lui', verrou.pv[2] === 6 && verrou.pv[0] === 0 && verrou.pv[1] === 0)
  // (… TOUR À TOUR, SES SIX TENTACULES DU CORPS — Keko, 19/11 : une seule part à la fois, de la racine du côté de la cible)
  const RACINES: [number, number][] = [[0.9, -4.3], [0.9, 4.3], [-1.1, -5.2], [-1.1, 5.2], [-3.3, -4.9], [-3.3, 4.9]]
  const corps = { ...tentacule, cadence: 0.42, tentacule: { ancres: RACINES, aller: 0.2, tenue: 0.08, retour: 0.24, virage: 0.35, alterne: true } }
  const cfgCorps = { ...cfg, armes: [corps] }
  const tourATour = (places: [number, number][], duree: number) => {
    const w = nouveauMonde(cfgCorps, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    const ev: Evenement[] = []
    let auPlus = 0
    const parties = new Set<number>()
    for (let i = 0; i < 60 * duree; i++) {
      places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(cfgCorps, w, 1 / 60, { x: 0, y: 0 }).evenements)
      const sorties = w.tentacules.filter((tn) => tn.fait !== 'repos')
      auPlus = Math.max(auPlus, sorties.length)
      for (const tn of sorties) parties.add(tn.ancre)
    }
    return { w, ev, auPlus, parties, pv: w.ennemis.map((e) => 1000 - e.pv) }
  }
  const gauche = tourATour([[30, -20]], 4)
  const nGauche = gauche.ev.filter((e) => e.type === 'piqure').length
  verifier(`ses six tentacules : un insecte à gauche devant, seules celles de gauche partent (${[...gauche.parties].join(', ')}), jamais plus de deux dehors (${gauche.auPlus}) ; ${nGauche} piqûres en 4 s — 14 points par seconde`, [...gauche.parties].every((k) => RACINES[k][1] < 0) && gauche.auPlus <= 2 && nGauche >= 8 && nGauche <= 10 && gauche.pv[0] === 6 * nGauche)
  const loin = tourATour([[80, 0]], 1)
  verifier('un insecte à plus de 55 du vaisseau : aucune ne part', loin.ev.every((e) => e.type !== 'tentacule') && loin.pv[0] === 0)

  // LES CARTES SPÉCIALES DE LA TENTACULE (Keko, 27/11)
  const sansCritique = { ...cfgCorps, passifs: { ...cfgCorps.passifs, critique: 0 } }
  const jouerAvec = (arme: Arme, places: [number, number][], duree: number, verrou: number | null = null, autres: Partial<ConfigVaisseau> = {}) => {
    const conf = { ...sansCritique, ...autres, armes: [arme] }
    const w = nouveauMonde(conf, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    w.verrou = verrou
    const ev: Evenement[] = []
    let auPlus = 0
    let boutures = 0
    for (let i = 0; i < 60 * duree; i++) {
      w.ennemis.forEach((e) => (e.corps = { ...e.corps, x: places[e.id - 1][0], y: places[e.id - 1][1], vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
      auPlus = Math.max(auPlus, w.tentacules.filter((tn) => tn.fait !== 'repos').length)
      boutures = Math.max(boutures, w.boutures.length)
    }
    const pv = places.map((_, k) => 1000 - (w.ennemis.find((e) => e.id === k + 1)?.pv ?? 1000))
    return { w, ev, auPlus, boutures, pv, conf }
  }
  // (MÉDUSE : les piqûres électrocutent)
  const meduse = jouerAvec({ ...corps, electrocution: { duree: 6, chance: 0, degats: 60, saut: 45 } }, [[30, -20]], 0.4)
  verifier(`Méduse : la piqûre électrocute (${meduse.pv[0]} de dégâts)`, meduse.pv[0] === 6 && meduse.w.ennemis[0].electrocute !== undefined)
  // (FOUET : une attaque à côté — un arc de ±1 autour de l'insecte visé, une fois chacun, à portée)
  {
    const fouet: Arme = { id: 'tentacule', cadence: 2, degats: 6, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, fouet: { ouverture: 1, duree: 0.25 } }
    const fo = jouerAvec(fouet, [[30, 0], [30, 15], [-30, 0], [80, 0]], 0.6)
    verifier(`Fouet : un coup en arc — le visé et son voisin dans l'arc frappés une fois (${fo.pv.join(', ')}), ni celui de derrière ni le lointain`, fo.ev.filter((e) => e.type === 'fouet').length === 1 && fo.pv[0] === 6 && fo.pv[1] === 6 && fo.pv[2] === 0 && fo.pv[3] === 0 && fo.w.fouets.every((f) => f.fini))
    // (… REFAIT — Keko, 27/11 : c'est une tentacule du Kraken, celle du flanc tourné vers l'insecte ; elle se déploie avant de frapper)
    const tot = jouerAvec(fouet, [[30, 0]], 0.1)
    const flanc = jouerAvec(fouet, [[0, 40]], 0.2)
    verifier(`Fouet : rien avant d'être déployé (${tot.pv[0]} en 0,1 s) ; un insecte du côté des y positifs, il part de ce flanc (${flanc.w.fouets[0]?.cote})`, tot.pv[0] === 0 && flanc.w.fouets[0]?.cote === 1)
    // (… SEUL LE SLASH FRAPPE, à la distance de l'insecte visé — Keko, 27/11 : « là, le bras du tentacule touche également »)
    const bras = jouerAvec(fouet, [[45, 0], [20, 4], [47, 12]], 0.6, 1)
    verifier(`Fouet : le slash est tracé à la distance de l'insecte visé (${bras.w.fouets[0]?.rayon.toFixed(1) ?? 'fini'}) ; il frappe le visé et son voisin dans sa bande (${bras.pv[0]}, ${bras.pv[2]}), pas celui que le bras survole, plus près (${bras.pv[1]})`, bras.pv[0] === 6 && bras.pv[2] === 6 && bras.pv[1] === 0)
  }
  // (LACÉRATION : la tentacule reste et frappe trois fois ; la cible morte, le coup suivant va sur l'insecte le plus proche
  // à portée de sa racine ; pas de piqûre)
  {
    const lacere = { ...corps, tentacule: { ...corps.tentacule, lacere: { coups: 3, intervalle: 0.1, part: 0.45 } } }
    const un = jouerAvec(lacere, [[30, -20]], 0.55)
    const coups = un.ev.filter((e) => e.type === 'laceration')
    const ancres = new Set(coups.map((e) => (e.type === 'laceration' ? e.ancre : -1)))
    verifier(`Lacération : une seule tentacule (${ancres.size} racine) frappe trois fois (${coups.length}), à 45 % — ${un.pv[0]} de dégâts ; pas de piqûre`, coups.length === 3 && ancres.size === 1 && un.pv[0] === 9 && un.ev.every((e) => e.type !== 'piqure'))
    const conf = { ...sansCritique, armes: [lacere] }
    const w = nouveauMonde(conf, 3)
    w.ennemis.push({ ...insecte(1, 30, -20), pv: 4 }, insecte(2, 40, 15), insecte(3, 200, 0))
    w.verrou = null
    for (let i = 0; i < 27; i++) {
      for (const e of w.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 })
    }
    const voisin = 1000 - (w.ennemis.find((e) => e.id === 2)?.pv ?? 1000)
    const loin = 1000 - (w.ennemis.find((e) => e.id === 3)?.pv ?? 1000)
    verifier(`Lacération : la cible morte au deuxième coup, le troisième se reporte sur l'insecte à portée (${voisin}), pas sur le lointain (${loin})`, !w.ennemis.some((e) => e.id === 1) && voisin === 3 && loin === 0)
  }
  // (ENVERGURE : sans pousser, la portée monte jusqu'au double en 3 s — un insecte à 90 est piqué ; en poussant, jamais ;
  // et il se déploie même s'il dérive encore)
  {
    const envergure = { ...corps, deploiement: { max: 2, montee: 3, descente: 0.4, seuil: 0.05, recul: { distance: 12, tous: 0.8 } } }
    const immobile = jouerAvec(envergure, [[90, 0]], 4)
    const conf = { ...sansCritique, armes: [envergure] }
    const w = nouveauMonde(conf, 3)
    w.ennemis.push(insecte(1, 90, 0))
    w.verrou = null
    const ev: Evenement[] = []
    for (let i = 0; i < 240; i++) {
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 90, y: 0, vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 30, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 1, y: 0 }).evenements)
    }
    // (… en dérive, le manche lâché : il se déploie)
    const dv = nouveauMonde(conf, 3)
    for (let i = 0; i < 120; i++) {
      dv.vaisseau = { ...dv.vaisseau, x: 0, y: 0, vx: 30, vy: 0, cap: 0 }
      avancerLeMonde(conf, dv, 1 / 60, { x: 0, y: 0 })
    }
    const nImmobile = immobile.ev.filter((e) => e.type === 'piqure').length
    verifier(`Envergure : sans pousser, la portée monte jusqu'au double (déploiement ${immobile.w.deploiement.toFixed(2)}) — un insecte à 90 est piqué (${nImmobile} fois) ; en poussant, jamais (${ev.filter((e) => e.type === 'piqure').length}, déploiement ${w.deploiement.toFixed(2)}) ; en dérive à 30, le manche lâché, il se déploie (${dv.deploiement.toFixed(2)} en 2 s)`, immobile.w.deploiement === 1 && nImmobile > 0 && ev.every((e) => e.type !== 'piqure') && w.deploiement === 0 && dv.deploiement > 0.6)
    // (… MULTIPLICATIVE : après la carte « Zone et portée » +50 %, la portée déployée est 55 × 1,5 × 2)
    const grande = armeAmelioree(envergure, 'portee', 0.5)
    const confG = { ...sansCritique, armes: [grande] }
    const wg = nouveauMonde(confG, 3)
    wg.deploiement = 1
    verifier(`Envergure : elle multiplie la portée déjà grandie — « Zone et portée » +50 % puis l'Envergure : ${porteeTentaculaire(confG, wg, grande)} (55 × √1,5 × 2 — la zone est dégressive), et la carte ne touche pas son facteur (${grande.deploiement?.max})`, Math.abs(porteeTentaculaire(confG, wg, grande) - 55 * Math.sqrt(1.5) * 2) < 1e-6 && grande.deploiement?.max === 2)
    // (… ELLE REPOUSSE, déployée à fond : un insecte libre recule de 12, une fois toutes les 0,8 s au plus ; pas un grand)
    const repousser = (grand: boolean, duree: number) => {
      const wr = nouveauMonde(conf, 3)
      wr.ennemis.push({ ...insecte(1, 60, 0), ...(grand ? { grand: true } : {}) })
      wr.verrou = null
      wr.deploiement = 1
      const evr: Evenement[] = []
      for (let k = 0; k < 60 * duree; k++) {
        wr.ennemis.forEach((e) => (e.corps = { ...e.corps, vx: 0, vy: 0 }))
        wr.vaisseau = { ...wr.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
        evr.push(...avancerLeMonde(conf, wr, 1 / 60, { x: 0, y: 0 }).evenements)
      }
      return { x: wr.ennemis[0]?.corps.x ?? 0, n: evr.filter((e) => e.type === 'repousse').length, coups: evr.filter((e) => e.type === 'piqure').length }
    }
    const petit = repousser(false, 1.5)
    const gros = repousser(true, 1.5)
    verifier(`Envergure : déployée à fond, la piqûre repousse l'insecte de 12 — de 60 à ${petit.x.toFixed(1)} en 1,5 s, ${petit.n} fois pour ${petit.coups} coups (une fois toutes les 0,8 s au plus) ; un grand n'est pas repoussé (${gros.x.toFixed(1)}, ${gros.n} fois)`, petit.n === 2 && petit.coups > petit.n && petit.x > 83 && petit.x < 86 && gros.x < 63 && gros.n === 0)
  }
  // (HARPON : la langue part de la gueule sur l'insecte le plus résistant à portée, s'y plante, le ronge de plus en plus fort ;
  // elle lâche s'il sort de 1,3 fois la portée, et repart après sa cadence)
  {
    const langue: Arme = { id: 'tentacule', cadence: 1.5, degats: 30, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, harpon: { vitesse: 300, max: 4, montee: 4, rupture: 1.3, impact: 1.67, langue: [7.8, 0] } }
    const conf = { ...sansCritique, armes: [langue] }
    const w = nouveauMonde(conf, 3)
    w.ennemis.push({ ...insecte(1, 30, -20), pv: 200 }, { ...insecte(2, 40, 10), pv: 5000 })
    w.verrou = null
    const ev: Evenement[] = []
    const pas = (n: number, loin = false): void => {
      for (let i = 0; i < n; i++) {
        w.ennemis.forEach((e) => (e.corps = { ...e.corps, ...(loin && e.id === 2 ? { x: 80, y: 0 } : {}), vx: 0, vy: 0 }))
        w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
        ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
      }
    }
    pas(60)
    const apres1 = 5000 - w.ennemis.find((e) => e.id === 2)!.pv
    pas(240)
    const apres5 = 5000 - w.ennemis.find((e) => e.id === 2)!.pv
    const d0 = w.ennemis.find((e) => e.id === 2)!.pv
    pas(60)
    const parSeconde = d0 - w.ennemis.find((e) => e.id === 2)!.pv
    verifier(`Harpon : la langue part de la gueule et se plante dans le plus résistant (${w.harpons[0]?.cible}), pas le plus proche (${200 - w.ennemis.find((e) => e.id === 1)!.pv} de dégâts sur lui) ; elle le ronge de plus en plus fort — ${apres1.toFixed(0)} après 1 s, ${apres5.toFixed(0)} après 5 s, puis ${parSeconde.toFixed(0)} par seconde, quatre fois ses 30`, ev.some((e) => e.type === 'langue') && w.harpons[0]?.cible === 2 && w.ennemis.find((e) => e.id === 1)!.pv === 200 && apres1 > 50 && apres1 < 110 && Math.abs(parSeconde - 120) < 1)
    pas(10, true)
    verifier(`Harpon : l'insecte sorti de 1,3 fois la portée, elle lâche (${w.harpons.filter((h) => h.cible === 2).length} sur lui)`, ev.some((e) => e.type === 'harponCasse') && !w.harpons.some((h) => h.cible === 2 && h.plante !== null))
  }
  // (BOUTURE : un critique fait pousser une petite tentacule sur l'insecte, au bord qui fait face au coup ; elle pique ses
  // voisins, pas lui ; un nouveau critique la fait repartir, sans en ajouter une seconde ; son hôte mort, elle meurt)
  {
    const bouture = { ...corps, critique: 50, bouture: { duree: 4, periode: 0.5, portee: 30, part: 0.4, croissance: { pas: 0.25, max: 2 } } }
    const bo = jouerAvec(bouture, [[30, 0], [30, 25]], 2, 1)
    const b = bo.w.boutures[0]
    verifier(`Bouture : une seule sur l'hôte malgré ${bo.ev.filter((e) => e.type === 'piqure').length} critiques (${bo.boutures}), au bord qui fait face au vaisseau (dx ${b?.dx.toFixed(1)}), qui repart à chaque critique (fin à ${b?.jusque.toFixed(2)} s, à ${bo.w.t.toFixed(2)} s) ; le voisin piqué par elle seule (${bo.pv[1]}), sans bouture à lui`, bo.boutures === 1 && b !== undefined && b.hote === 1 && b.dx < 0 && b.jusque > bo.w.t + 3 && bo.pv[1] > 0 && bo.w.boutures.every((x) => x.hote === 1))
    verifier(`Bouture : chaque critique qui la relance la fait grandir, jusqu'au double (ampleur ${b?.ampleur} après ${bo.ev.filter((e) => e.type === 'piqure').length} piqûres)`, b !== undefined && b.ampleur > 1 && b.ampleur <= 2)
    bo.w.ennemis = bo.w.ennemis.filter((e) => e.id !== 1)
    const fin = avancerLeMonde(bo.conf, bo.w, 1 / 60, { x: 0, y: 0 }).evenements
    verifier('Bouture : son hôte disparu, elle se flétrit', bo.w.boutures.length === 0 && fin.some((e) => e.type === 'boutureFinie'))
  }
}

// LE NUAGE D'INSECTES DU KRAKEN (Keko, 16/11) : il reste autour du vaisseau ; vers les insectes à portée, il étend des
// bras, qui mordent une fois tendus
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const nuee = { id: 'nuee', cadence: 1, degats: 0, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, nuee: { rayon: 14, budget: 14, deploiement: 0.3, periode: 0.4 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [nuee], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const planer = (places: [number, number][], vitesse: number, duree: number) => {
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    const ev: Evenement[] = []
    let bras05 = -1
    for (let i = 0; i < 60 * duree; i++) {
      places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: (vitesse * i) / 60, y: 0, vx: vitesse, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      if (i === 9) bras05 = w.nuees[0]?.bras[0]?.u ?? -1
    }
    return { w, ev, bras05, pv: w.ennemis.map((e) => 1000 - e.pv) }
  }
  const seul = planer([[0, 500]], 40, 1)
  verifier('personne à portée : le nuage reste sur le vaisseau, même quand il file, sans bras', seul.w.nuees[0].x === seul.w.vaisseau.x && seul.w.nuees[0].y === seul.w.vaisseau.y && seul.w.nuees[0].bras.length === 0)
  const un = planer([[40, 0], [0, 90]], 0, 2)
  // (UNE SEULE PORTÉE — Keko, 20/11 : à portée, il est mordu tout de suite ; le jet ne fait que s'étendre à l'image)
  verifier(`un insecte à 40 (à portée) : il est mordu tout de suite (${un.pv[0].toFixed(1)} en 2 s, 14 par seconde), un jet s’étend vers lui (à mi-course au bout de 0,15 s) ; le lointain, rien`, un.bras05 > 0.4 && un.bras05 < 0.7 && Math.abs(un.pv[0] - 28) < 0.5 && un.pv[1] === 0 && un.ev.some((e) => e.type === 'morsure'))
  // LES CARTES SPÉCIALES DE LA NUÉE (Keko, 27/11)
  {
    const jouerN = (arme: Arme, places: [number, number, number][], duree: number, critique = 0) => {
      const conf = { ...cfg, armes: [arme], passifs: { ...cfg.passifs, critique } }
      const w = nouveauMonde(conf, 3)
      places.forEach(([x, y, pv], k) => w.ennemis.push({ ...insecte(k + 1, x, y), pv }))
      const ev: Evenement[] = []
      let filles = 0
      for (let i = 0; i < 60 * duree; i++) {
        w.ennemis.forEach((e) => (e.corps = { ...e.corps, x: places[e.id - 1][0], y: places[e.id - 1][1], vx: 0, vy: 0 }))
        w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
        filles = Math.max(filles, w.nueesFilles.length)
      }
      return { w, ev, filles }
    }
    // (LUCIOLES : les morsures enflamment)
    const lu = jouerN({ ...nuee, incendiaire: { duree: 3, dps: 2 } } as Arme, [[40, 0, 1000]], 1)
    verifier(`Lucioles : l'insecte mordu brûle (jusqu'à ${lu.w.ennemis[0].bruleA?.toFixed(1)} s)`, (lu.w.ennemis[0].bruleA ?? -1) > lu.w.t)
    // (ÉCLOSION : un critique pond ; l'insecte pondu qui meurt éclate en un nuage, qui mord son voisin hors de portée de la
    // nuée, et ne pond pas)
    const ecl = { ...nuee, eclosion: { delai: 3, duree: 3, rayon: 20, part: 0.5, vitesse: 55 } } as Arme
    const ec = jouerN(ecl, [[50, 0, 15], [120, 0, 1000]], 6, 100)
    const voisin = 1000 - (ec.w.ennemis.find((e) => e.id === 2)?.pv ?? 1000)
    verifier(`Éclosion : l'insecte pondu meurt et éclate (${ec.ev.filter((e) => e.type === 'eclosionDeNuee').length} nuage) ; il vole jusqu'à l'insecte à 120, loin de la nuée et de l'éclosion, et le mord (${voisin.toFixed(1)}) et n'est pas pondu`, ec.ev.filter((e) => e.type === 'eclosionDeNuee').length === 1 && voisin > 5 && ec.w.ennemis.find((e) => e.id === 2)?.oeuf === undefined && ec.w.eclosions.length === 0)
    verifier(`Éclosion : autant de larves que l'insecte était gros — moucheron ${larvesDe({ ...insecte(1, 0, 0), sorte: 'moucheron' })}, insecte ${larvesDe(insecte(1, 0, 0))}, cornu ${larvesDe({ ...insecte(1, 0, 0), sorte: 'cornu' })}, cuirassier ${larvesDe({ ...insecte(1, 0, 0), sorte: 'cuirassier' })}, grand ${larvesDe({ ...insecte(1, 0, 0), grand: true })}`, larvesDe({ ...insecte(1, 0, 0), sorte: 'moucheron' }) === 1 && larvesDe(insecte(1, 0, 0)) === 3 && larvesDe({ ...insecte(1, 0, 0), grand: true }) === 10)
    // (COUVÉE : à son minuteur, des larves naissent sur le vaisseau, volent jusqu'à l'insecte hors de portée de la nuée et le
    // mordent, sans pondre ; sans insecte en vue, rien ne naît)
    const cou = { ...nuee, couvee: { tous: 1, larves: 4, duree: 3, rayon: 20, part: 0.5, vitesse: 80, vue: 150 } } as Arme
    const cv = jouerN(cou, [[120, 0, 1000]], 3.5, 100)
    const vide = jouerN(cou, [[400, 0, 1000]], 3.5)
    verifier(`Couvée : ${cv.ev.filter((e) => e.type === 'couvee').length} couvées en 3,5 s ; elles mordent l'insecte à 120 (${(1000 - cv.w.ennemis[0].pv).toFixed(1)}), qui n'est pas pondu ; l'insecte à 400, aucune (${vide.ev.filter((e) => e.type === 'couvee').length})`, cv.ev.filter((e) => e.type === 'couvee').length === 3 && cv.w.ennemis[0].pv < 995 && cv.w.ennemis[0].oeuf === undefined && vide.ev.every((e) => e.type !== 'couvee'))
    // (CHAROGNARDS : l'insecte achevé par la nuée ne lâche aucun cristal, ils comptent tout de suite, un quart en plus ; sans la
    // carte, il les lâche et rien n'est compté)
    {
      const jouerC = (arme: Arme) => {
        const conf = { ...cfg, armes: [arme], invasion: { ...cfg.invasion, active: true, aimant: 0, soin: { ...cfg.invasion.soin, chance: 0 } }, forage: { ...cfg.forage, aimant: 1, ramassage: 1 } }
        const w = nouveauMonde(conf, 3)
        w.ennemis = [{ ...insecte(1, 40, 0), pv: 5 }]
        const ev: Evenement[] = []
        for (let i = 0; i < 60; i++) {
          w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
          w.ennemis = w.ennemis.filter((e) => e.id === 1)
          ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
        }
        return { w, gagne: w.invasion.xp + (w.invasion.niveau - 1) * 1e6, mort: w.ennemis.length === 0 }
      }
      const avec = jouerC({ ...nuee, charognards: { bonus: 0.25 } } as Arme)
      const sans = jouerC(nuee)
      verifier(`Charognards : l'insecte tué par la nuée (${avec.mort}) ne lâche rien (${avec.w.pepites.length} cristal au sol) et rend ${avec.gagne} d'expérience ; sans la carte, ${sans.w.pepites.length} au sol, ${sans.gagne} gagné`, avec.mort && avec.w.pepites.length === 0 && sans.w.pepites.length > 0 && sans.gagne === 0 && Math.abs(avec.gagne - 1.25 * sans.w.pepites.reduce((t, q) => t + (q.valeur ?? 1), 0)) < 1e-9)
    }
    // (REINE : elle se pose sur le plus résistant à portée, qui perd bien plus que l'autre ; hors de portée, elle reste au vaisseau)
    const rei = { ...nuee, reine: { part: 1, vitesse: 140, lache: 1.3 } } as Arme
    const rn = jouerN(rei, [[40, 0, 1000], [-40, 0, 5000]], 2)
    const loin = jouerN(rei, [[200, 0, 5000]], 2)
    verifier(`Reine : sur le plus résistant (proie ${rn.w.nuees[0].reine?.cible}, posée ${rn.w.nuees[0].reine?.pose}), qui perd ${(5000 - rn.w.ennemis[1].pv).toFixed(0)} contre ${(1000 - rn.w.ennemis[0].pv).toFixed(0)} à l'autre ; l'insecte à 200, hors de portée : pas de proie (${loin.w.nuees[0].reine?.cible}), ${5000 - loin.w.ennemis[0].pv} perdu`, rn.w.nuees[0].reine?.cible === 2 && rn.w.nuees[0].reine?.pose === true && 5000 - rn.w.ennemis[1].pv > 2 * (1000 - rn.w.ennemis[0].pv) && loin.w.nuees[0].reine?.cible === undefined && loin.w.ennemis[0].pv === 5000)
    // (ESSAIMAGE : à sa taille maximale, elle se dédouble — mi-taille, une nuée fille, une seule, qui s'éteint au bout de sa durée)
    const ess = { ...nuee, nuee: { ...nuee.nuee, festin: { pas: 0.2, max: 1, fonte: 10 } }, essaimage: { duree: 2, vitesse: 60, rayon: 18, part: 1, laisse: 150, morsures: 3 } } as Arme
    const es = jouerN(ess, [[40, 0, 1e6]], 2.3)
    verifier(`Essaimage : toutes les 3 morsures, la nuée se dédouble (${es.ev.filter((e) => e.type === 'essaimage').length} fois en 2,3 s, jamais plus d'une fille : ${es.filles}) et perd la moitié de ce qu'elle avait (elle en est à ${es.w.nuees[0].croissance.toFixed(2)})`, es.ev.filter((e) => e.type === 'essaimage').length === 1 && es.filles === 1 && es.w.nuees[0].croissance < 0.95 && (es.w.nuees[0].repue ?? 0) > 0)
    const fin = jouerN(ess, [[40, 0, 1e6]], 4.5)
    verifier(`Essaimage : la fille s'éteint au bout de ses 2 s (${fin.ev.filter((e) => e.type === 'nueeFilleFinie').length} éteintes en 4,5 s)`, fin.ev.some((e) => e.type === 'nueeFilleFinie'))
  }
  const cinq = planer([[30, 0], [-30, 0], [0, 35], [0, -40], [45, 30]], 0, 1)
  // (SANS LIMITE — Keko, 20/11 : « la nuée attaque autant d'ennemis à portée, en divisant ses dégâts entre ceux-ci »)
  verifier(`cinq insectes à portée : elle s’étend vers les cinq, et ils se partagent ses 14 points par seconde (${cinq.pv.map((x) => x.toFixed(1)).join(' / ')} en 1 s)`, cinq.w.nuees[0].bras.length === 5 && cinq.pv.every((x) => x > 0) && Math.abs(cinq.pv.reduce((s, x) => s + x, 0) - 14) < 0.5)
  const verrou = (() => {
    const w = nouveauMonde(cfg, 3)
    ;([[30, 0], [-30, 0], [0, 35], [45, 30]] as [number, number][]).forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    w.verrou = 4
    for (let i = 0; i < 60; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      for (const e of w.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return w
  })()
  verifier('un insecte verrouillé, même le plus loin : il a son bras', verrou.nuees[0].bras.some((b) => b.cible === 4))
  // (LE BUDGET DE LA NUÉE — Keko, 17/11 : les insectes mordus en même temps se partagent ses 14 points par seconde)
  const deux = planer([[8, 0], [-8, 0]], 0, 1)
  const trois = planer([[8, 0], [-8, 0], [0, 8]], 0, 1)
  verifier(`la nuée partage son budget : seul, un insecte dans le nuage perd 14 par seconde ; à deux, 7 chacun (${deux.pv.map((x) => x.toFixed(1)).join(' / ')}) ; à trois, 4,7 (${trois.pv.map((x) => x.toFixed(1)).join(' / ')})`, deux.pv.every((x) => Math.abs(x - 7) < 0.2) && trois.pv.every((x) => Math.abs(x - 14 / 3) < 0.2))
  // (ELLE SE NOURRIT — Keko, 20/11 : +1 % de dégâts par insecte mordu, à chaque morsure, jusqu'au double ; à vide, elle maigrit)
  {
    const cfgF = { ...cfg, armes: [{ ...nuee, nuee: { ...nuee.nuee, festin: { pas: 0.01, max: 1, fonte: 10 } } }] }
    const w = nouveauMonde(cfgF, 3)
    const tenir = (places: [number, number][], secondes: number): number => {
      w.ennemis = places.map(([x, y], k) => insecte(k + 1, x, y))
      const pv0 = w.ennemis.reduce((s, e) => s + e.pv, 0)
      for (let i = 0; i < 60 * secondes; i++) {
        places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
        w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        avancerLeMonde(cfgF, w, 1 / 60, { x: 0, y: 0 })
      }
      return pv0 - w.ennemis.reduce((s, e) => s + e.pv, 0)
    }
    const debut = tenir([[30, 0]], 1)
    const apres10 = (tenir([[30, 0]], 10), w.nuees[0].croissance)
    const fin = tenir([[30, 0]], 1)
    tenir([], 0.5)
    const maigrie = w.nuees[0].croissance
    tenir([], 9.6)
    const fondue = w.nuees[0].croissance
    tenir([[30, 0], [-30, 0], [0, 30], [0, -30], [20, 20]], 40)
    verifier(`la nuée se nourrit : un insecte mordu 10 s la fait croître de ${Math.round(apres10 * 100)} % (une morsure toutes les 0,4 s), ses dégâts suivent (${debut.toFixed(1)} puis ${fin.toFixed(1)} par seconde) ; à vide, elle fond vite — ${Math.round(maigrie * 100)} % après 0,5 s, ${Math.round(fondue * 100)} % après 10 s (elle perd son maximum en 10 s) ; cinq insectes 40 s, elle plafonne au double`, Math.abs(apres10 - 0.25) < 0.02 && fin > debut * 1.25 && maigrie < apres10 && fondue === 0 && w.nuees[0].croissance === 1)
  }
}
// LES REJETONS DU KRAKEN (Keko, 16/11) : pondus quand un insecte est à portée, ils nagent jusqu'à lui et le fouettent ;
// trois au plus ; ils meurent au bout de leur durée
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 100000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rejeton = { id: 'rejeton', cadence: 3.5, degats: 4, portee: 110, vitesse: 0, vie: 0, dispersion: 0, guide: false, rejeton: { max: 3, duree: 14, vitesse: 70, acces: 5, vue: 90, allonge: 32, periode: 0.5 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rejeton], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 100000 } }
  const elever = (places: [number, number][], duree: number) => {
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    const ev: Evenement[] = []
    let plus = 0
    for (let i = 0; i < 60 * duree; i++) {
      places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      plus = Math.max(plus, w.rejetons.length)
    }
    return { w, ev, plus, pv: w.ennemis.map((e) => 100000 - e.pv) }
  }
  const rien = elever([[0, 300]], 2)
  // (… MÊME SANS INSECTE, il en naît — Keko, 19/11 —, qui se tiennent derrière le vaisseau)
  const derriere = rien.w.rejetons.length > 0 && rien.w.rejetons.every((r) => r.x < 0)
  verifier(`personne à portée : des rejetons naissent quand même (${rien.w.rejetons.length}), et se tiennent derrière le vaisseau`, rien.ev.some((e) => e.type === 'rejeton') && derriere)
  const un = elever([[60, 0]], 2)
  verifier(`un insecte à 60 : un rejeton naît, nage jusqu’à lui et le fouette (${un.pv[0]} en 2 s, par 4)`, un.ev.filter((e) => e.type === 'rejeton').length === 1 && un.pv[0] >= 8 && un.pv[0] % 4 === 0 && un.ev.some((e) => e.type === 'coupDeRejeton'))
  const long = elever([[60, 0]], 16)
  verifier(`trois au plus (${long.plus}) ; le premier meurt au bout de 14 s`, long.plus === 3 && long.ev.some((e) => e.type === 'rejetonFini'))
  // (LEURS CARTES — Keko, 28/11 : Abyssaux, Mitose, Alpha)
  {
    const avec = (arme: object, critique: number, duree: number) => {
      const conf = { ...cfg, armes: [arme as Arme], passifs: { ...cfg.passifs, critique } }
      const w = nouveauMonde(conf, 3)
      w.ennemis.push(insecte(1, 60, 0))
      let petits = 0
      let alphas = 0
      let grands = 0
      for (let i = 0; i < 60 * duree; i++) {
        w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 60, y: 0, vx: 0, vy: 0 }
        w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 })
        petits = Math.max(petits, w.rejetons.filter((r) => r.petit === true).length)
        alphas = Math.max(alphas, w.rejetons.filter((r) => r.alpha === true).length)
        grands = Math.max(grands, w.rejetons.filter((r) => r.petit !== true).length)
      }
      return { w, petits, alphas, grands, perdu: 100000 - w.ennemis[0].pv }
    }
    const ab = avec({ ...rejeton, gel: { duree: 1.5, ralenti: 0.5 } }, 0, 2)
    verifier(`Abyssaux : l'insecte fouetté est sous givre (jusqu'à ${(ab.w.ennemis[0] as Ennemi).geleA?.toFixed(1)} s)`, ((ab.w.ennemis[0] as Ennemi).geleA ?? -1) > ab.w.t && (avec(rejeton, 0, 2).w.ennemis[0] as Ennemi).geleA === undefined)
    const mi = avec({ ...rejeton, mitose: { duree: 4, part: 0.5, max: 3 } }, 1000, 12)
    const sansCrit = avec({ ...rejeton, mitose: { duree: 4, part: 0.5, max: 3 } }, 0, 12)
    verifier(`Mitose : à chaque critique un petit naît — jamais plus de trois (${mi.petits}), et toujours trois grands au plus (${mi.grands}) ; sans critique, aucun (${sansCrit.petits})`, mi.petits === 3 && mi.grands === 3 && sansCrit.petits === 0)
    const al = avec({ ...rejeton, alpha: { degats: 2 } }, 0, 2)
    const base = avec(rejeton, 0, 2)
    const al3 = avec({ ...rejeton, alpha: { degats: 2 } }, 0, 12)
    // (LIGNÉE : un rejeton qui tue grossit et gagne du temps ; FAUCHEURS : le voisin dans l'arc est fauché, pas celui de derrière)
    {
      const jouer = (arme: object, places: [number, number, number][], duree: number) => {
        const conf = { ...cfg, armes: [arme as Arme] }
        const w = nouveauMonde(conf, 3)
        places.forEach(([x, y, pv], k) => w.ennemis.push({ ...insecte(k + 1, x, y), pv }))
        const ev: Evenement[] = []
        for (let i = 0; i < 60 * duree; i++) {
          for (const e of w.ennemis) if (e.id <= places.length) e.corps = { ...e.corps, x: places[e.id - 1][0], y: places[e.id - 1][1], vx: 0, vy: 0 }
          w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
          ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
        }
        return { w, ev }
      }
      const li = jouer({ ...rejeton, lignee: { vie: 2, pas: 0.1, max: 1, plafond: 30 } }, [[60, 0, 4], [64, 0, 100000]], 3)
      const r0 = li.w.rejetons[0]
      verifier(`Lignée : le rejeton qui a tué a grossi de ${r0?.lignee} et gagné ${r0?.sursis} s`, r0?.lignee === 0.1 && r0?.sursis === 2)
      const fx = jouer({ ...rejeton, faux: { rayon: 34, ouverture: 1, part: 0.5 } }, [[60, 0, 100000], [60, 12, 100000], [-200, 0, 100000]], 2)
      const perdu = fx.w.ennemis.map((e) => 100000 - e.pv)
      verifier(`Faucheurs : le slash frappe la proie (${perdu[0]}) et son voisin dans l'arc (${perdu[1]}), à la moitié des dégâts, pas l'insecte au loin (${perdu[2]})`, perdu[0] > 0 && perdu[0] % 2 === 0 && perdu[1] > 0 && perdu[2] === 0 && fx.ev.some((e) => e.type === 'faucheDeRejeton'))
    }
    // (SACRIFICE : sa vie finie, il se rue sur l'insecte et explose — lui et son voisin, pas l'insecte au loin ; sans la carte, rien)
    {
      const court = { ...rejeton, cadence: 100, rejeton: { ...rejeton.rejeton, duree: 2 } }
      const jouer = (arme: object) => {
        const conf = { ...cfg, armes: [arme as Arme] }
        const w = nouveauMonde(conf, 3)
        const places: [number, number][] = [[120, 0], [128, 0], [-300, 0]]
        places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
        const ev: Evenement[] = []
        for (let i = 0; i < 60 * 4; i++) {
          w.ennemis.forEach((e, k) => (e.corps = { ...e.corps, x: places[k][0], y: places[k][1], vx: 0, vy: 0 }))
          w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
          ev.push(...avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 }).evenements)
        }
        return { ev, perdu: w.ennemis.map((e) => 100000 - e.pv), reste: w.rejetons.length }
      }
      const sa = jouer({ ...court, sacrifice: { rayon: 22, part: 6, vitesse: 220, elan: 1.2, vue: 150 } })
      const sans = jouer(court)
      verifier(`Sacrifice : sa vie finie, il se rue (${sa.ev.filter((e) => e.type === 'rueeDeRejeton').length}) et explose (${sa.ev.filter((e) => e.type === 'sacrificeDeRejeton').length}) : ${sa.perdu[0] - sans.perdu[0]} à sa proie, ${sa.perdu[1] - sans.perdu[1]} au voisin, ${sa.perdu[2]} au loin ; il n'en reste aucun (${sa.reste}) ; sans la carte, aucune explosion`, sa.ev.filter((e) => e.type === 'sacrificeDeRejeton').length === 1 && sa.perdu[0] - sans.perdu[0] === 24 && sa.perdu[1] - sans.perdu[1] === 24 && sa.perdu[2] === 0 && sa.reste === 0 && sans.ev.every((e) => e.type !== 'sacrificeDeRejeton'))
    }
    verifier(`Alpha : seul, le premier rejeton est l'alpha et frappe double (${al.perdu} contre ${base.perdu}) ; à trois, un seul alpha (${al3.alphas})`, al.perdu === 2 * base.perdu && base.perdu > 0 && al3.alphas === 1 && al3.grands === 3)
  }
  // (UN INSECTE QUI NE S'ARRÊTE PAS — Keko, 16/11 : « ils poursuivent toujours sans attaquer » : il tourne en rond à la
  // vitesse d'un insecte, 40 ; le rejeton doit le fouetter de loin, sans avoir à le rattraper)
  {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(insecte(1, 60, 0))
    const ev: Evenement[] = []
    let plusPres = Infinity
    for (let i = 0; i < 60 * 4; i++) {
      const a = (i / 60) * (40 / 60)
      w.ennemis[0].corps = { ...w.ennemis[0].corps, x: Math.cos(a) * 60, y: Math.sin(a) * 60, vx: -Math.sin(a) * 40, vy: Math.cos(a) * 40 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      for (const r of w.rejetons) plusPres = Math.min(plusPres, Math.hypot(r.x - w.ennemis[0].corps.x, r.y - w.ennemis[0].corps.y))
    }
    const coups = ev.filter((e) => e.type === 'coupDeRejeton').length
    verifier(`un insecte qui tourne sans s’arrêter, à 40 : le rejeton le fouette de loin (${coups} coups en 4 s ; il ne l’approche pas à moins de ${plusPres.toFixed(0)})`, coups >= 4 && plusPres > 10)
  }
}

// LE CRACHAT D'ACIDE DE LA VOUIVRE (Keko, 16/11) : un cône craché, une flaque de même forme, l'acide qui ronge et qui
// majore tout ce que l'insecte perd d'autre
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const crachat = { id: 'crachat', cadence: 1.4, degats: 3, portee: 45, vitesse: 0, vie: 0, dispersion: 0, guide: false, crachat: { cone: 0.45, duree: 3, acide: { duree: 3, dps: 2, bonus: 0.35 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [crachat], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  // (deux dans le cône, devant ; un sur le côté, hors du cône ; un au-delà de la portée, dans l'axe)
  for (const [k, [x, y]] of ([[30, 0], [30, 9], [0, 34], [70, 0]] as [number, number][]).entries()) w.ennemis.push(insecte(k + 1, x, y))
  const fixer = (places: [number, number][]) => places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
  w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
  const ev = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
  const p1 = w.ennemis.map((e) => 1000 - e.pv)
  verifier('le crachat : les deux insectes dans le cône perdent 3 et sont rongés ; celui de côté et celui au-delà, rien', ev.filter((e) => e.type === 'crachat').length === 1 && p1[0] >= 3 && p1[0] < 3.2 && p1[1] >= 3 && p1[1] < 3.2 && p1[2] === 0 && p1[3] === 0 && (w.ennemis[0].acide?.jusque ?? 0) > w.t && w.ennemis[2].acide === undefined)
  // (le troisième entre dans la flaque une demi-seconde après : il est rongé à son tour)
  for (let i = 0; i < 30; i++) {
    fixer([[30, 0], [30, 9], [0, 34], [70, 0]])
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  for (let i = 0; i < 10; i++) {
    fixer([[30, 0], [30, 9], [20, -3], [70, 0]])
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  verifier('la flaque : l’insecte qui y entre après le crachat est rongé à son tour', (w.ennemis[2].acide?.jusque ?? 0) > w.t)
  // (L'ACIDE MAJORE TOUTES LES SOURCES : un canon, sur un insecte rongé et sur un autre)
  const canon = { id: 'canon', cadence: 5, degats: 6, portee: 120, vitesse: 170, vie: 1, dispersion: 0, guide: false }
  const cfgC = { ...cfg, armes: [canon] }
  const tirer = (ronge: boolean) => {
    const wc = nouveauMonde(cfgC, 3)
    wc.ennemis.push(insecte(1, 40, 0))
    if (ronge) wc.ennemis[0].acide = { jusque: 100, dps: 0, bonus: 0.35 }
    for (let i = 0; i < 40; i++) {
      wc.ennemis[0].corps = { ...wc.ennemis[0].corps, x: 40, y: 0, vx: 0, vy: 0 }
      wc.vaisseau = { ...wc.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfgC, wc, 1 / 60, { x: 0, y: 0 })
    }
    return 1000 - wc.ennemis[0].pv
  }
  const sain = tirer(false)
  const ronge = tirer(true)
  verifier(`l’acide majore les autres sources : un obus de canon fait ${sain} à un insecte sain, ${ronge.toFixed(2)} à un insecte rongé (35 % de plus)`, sain === 6 && Math.abs(ronge - 6 * 1.35) < 1e-6)
}

// LES MINES D'ACIDE DE LA VOUIVRE (Keko, 16/11) : lancées en cloche vers un insecte, posées, elles éclatent en gaz quand
// un insecte passe près d'elles — dégâts et acide dans le nuage
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const mine = { id: 'mine', cadence: 1.8, degats: 6, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, mine: { max: 6, duree: 10, vol: 0.6, rayon: 20, poison: { duree: 4, dps: 3 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [mine], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  // (PERSONNE : elle en sème quand même, autour d'elle, et elles attendent)
  const w = nouveauMonde(cfg, 3)
  const ev: Evenement[] = []
  for (let i = 0; i < 60 * 4; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const posees = w.mines.filter((mn) => w.t - mn.lancee >= 0.6)
  verifier(`sans un insecte, elle sème des mines en permanence (${ev.filter((e) => e.type === 'mineLancee').length} en 4 s), au sol autour d’elle, entre 18 et 40 ; posées, elles attendent`, ev.filter((e) => e.type === 'mineLancee').length >= 2 && posees.length >= 2 && posees.every((mn) => Math.hypot(mn.x, mn.y) >= 18 - 1e-6 && Math.hypot(mn.x, mn.y) <= 40 + 1e-6) && ev.every((e) => e.type !== 'gaz'))
  // (un insecte entre dans la zone d'une mine posée, à 17 — loin de la toucher : elle éclate ; un voisin à 15 de l'autre
  // côté est pris dans le gaz, un autre à 40 non)
  const cible = posees[0]
  const loin = (cible.x > 0 ? -1 : 1) * 40
  w.ennemis.push(insecte(1, cible.x, cible.y - 17), insecte(2, cible.x, cible.y + 15), insecte(3, cible.x + loin, cible.y))
  const ev2: Evenement[] = []
  for (let i = 0; i < 3; i++) {
    for (const e of w.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev2.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const pv = [1, 2, 3].map((id) => 1000 - (w.ennemis.find((e) => e.id === id)?.pv ?? 1000))
  // (… ET EMPOISONNÉS — Keko, 19/11 : plus rongés)
  const e1 = w.ennemis.find((e) => e.id === 1)
  verifier('un insecte entre dans la zone d’une mine posée (à 17) : elle éclate aussitôt en gaz — lui et le voisin perdent 6 et sont empoisonnés ; le lointain, rien', ev2.some((e) => e.type === 'gaz') && pv[0] >= 6 && pv[1] >= 6 && pv[2] === 0 && (e1?.poison?.jusque ?? 0) > w.t && (e1?.poisonA ?? 0) > w.t && e1?.acide === undefined && !w.mines.includes(cible))
  // (le poison ronge ensuite : 3 par seconde, 4 s)
  const pvApres = 1000 - (e1?.pv ?? 1000)
  for (let i = 0; i < 60; i++) {
    for (const e of w.ennemis) e.corps = { ...e.corps, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const perdu = 1000 - (w.ennemis.find((e) => e.id === 1)?.pv ?? 1000) - pvApres
  verifier(`empoisonné, il perd ensuite 3 points par seconde (${perdu.toFixed(2)} en 1 s)`, Math.abs(perdu - 3) < 0.2)
}
// LE FLÉAU DE L'INGÉNIEUR (Keko, 16/11) : une masse au bout d'une chaîne, qui tourne autour du vaisseau, frappe ce
// qu'elle croise, et traîne derrière lui quand il file
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const fleau = { id: 'fleau', cadence: 1, degats: 8, portee: 30, vitesse: 0, vie: 0, dispersion: 0, guide: false, fleau: { longueur: 22, vitesse: 4.5, rayon: 4.5, prise: 7.5, rebond: 0.5, chaine: { degats: 3, epaisseur: 2.5 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [fleau], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  // (un insecte sur le cercle du fléau, un autre à 50, hors de sa portée)
  w.ennemis.push(insecte(1, 0, -22), insecte(2, 50, 0))
  let tours = 0
  let angle0 = 0
  let ecartMax = 0
  for (let i = 0; i < 60 * 3; i++) {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 0, y: -22, vx: 0, vy: 0 }
    w.ennemis[1].corps = { ...w.ennemis[1].corps, x: 50, y: 0, vx: 0, vy: 0 }
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const f = w.fleaux[0]
    const a = Math.atan2(f.y, f.x)
    if (i > 0) tours += Math.atan2(Math.sin(a - angle0), Math.cos(a - angle0))
    angle0 = a
    ecartMax = Math.max(ecartMax, Math.abs(Math.hypot(f.x, f.y) - 22))
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier(`la masse tourne autour du vaisseau, tenue à 22 par la chaîne (${(tours / (2 * Math.PI)).toFixed(1)} tours en 3 s) ; elle frappe l’insecte sur sa route (${pv[0]}, par 8) ; celui à 50, rien`, tours / (2 * Math.PI) > 1.5 && ecartMax < 1e-6 && pv[0] >= 16 && pv[0] % 8 === 0 && pv[1] === 0)
  // (LA PRISE PLUS LARGE, LA CHAÎNE QUI FRAPPE : un insecte juste au-delà du cercle — à 6 de la masse quand elle passe, hors
  // de sa taille dessinée, dans sa prise — prend ses coups de masse ; un autre près du vaisseau, à 8 — hors de la prise de la masse — ne prend que ceux de la chaîne, 3)
  {
    const rE = cfg.ennemi.rayon
    const w3 = nouveauMonde(cfg, 3)
    w3.ennemis.push(insecte(1, 0, -(22 + 6 + rE)), insecte(2, 8, 0))
    for (let i = 0; i < 60 * 3; i++) {
      w3.ennemis[0].corps = { ...w3.ennemis[0].corps, x: 0, y: -(22 + 6 + rE), vx: 0, vy: 0 }
      w3.ennemis[1].corps = { ...w3.ennemis[1].corps, x: 8, y: 0, vx: 0, vy: 0 }
      w3.vaisseau = { ...w3.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
    }
    const p3 = w3.ennemis.map((e) => 1000 - e.pv)
    verifier(`la masse frappe à sa prise, plus large qu’elle (${p3[0]}, par 8) ; la chaîne frappe aussi, moins fort (${p3[1]}, par 3)`, p3[0] >= 16 && p3[0] % 8 === 0 && p3[1] >= 6 && p3[1] % 3 === 0 && p3[1] <= 18)
  }
  // (LA GRÊLE — Keko, 08/12 : la masse et la chaîne givrent ; les mêmes deux insectes, l'un touché par la masse, l'autre
  // par la chaîne seule ; sans la carte, ni l'un ni l'autre)
  {
    const rE = cfg.ennemi.rayon
    const givres = (gel: boolean) => {
      const cg = { ...cfg, armes: [{ ...fleau, ...(gel ? { gel: { duree: 1.5, ralenti: 0.5 } } : {}) }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, 0, -(22 + 6 + rE)), insecte(2, 8, 0))
      for (let i = 0; i < 60 * 3; i++) {
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: 0, y: -(22 + 6 + rE), vx: 0, vy: 0 }
        wg.ennemis[1].corps = { ...wg.ennemis[1].corps, x: 8, y: 0, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 })
      }
      return wg.ennemis.map((e) => (e.geleA ?? -1) > wg.t)
    }
    const avec = givres(true)
    const sans = givres(false)
    verifier(`la Grêle : la masse givre (${avec[0]}), la chaîne aussi (${avec[1]}) ; sans elle, rien (${sans.join(', ')})`, avec[0] && avec[1] && !sans[0] && !sans[1])
  }
  // (LE CONTREPOIDS — Keko, 08/12 : un insecte à l'opposé de la masse, de l'autre côté du vaisseau, au bout du bras (0,6 × 22), que la grande masse
  // frappe aussi en passant ; avec la carte, il prend en plus les coups du contrepoids, à 60 % — 8 → 4,8)
  {
    const frappe = (contre: boolean) => {
      const cg = { ...cfg, armes: [{ ...fleau, fleau: { ...fleau.fleau, ...(contre ? { contrepoids: { taille: 0.55, part: 0.6, bras: 0.6 } } : {}) } }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, -13.2, 0))
      for (let i = 0; i < 60 * 3; i++) {
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: -13.2, y: 0, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 })
      }
      const f = wg.fleaux[0]
      return { pv: 1000 - wg.ennemis[0].pv, f }
    }
    const avec = frappe(true)
    const sans = frappe(false)
    verifier(`le Contrepoids : l’insecte prend ${avec.pv.toFixed(1)} en 3 s (sans lui, ${sans.pv.toFixed(1)}) — des coups de 4,8 en plus`, avec.pv > sans.pv && Math.abs(((avec.pv - sans.pv) / 4.8) - Math.round((avec.pv - sans.pv) / 4.8)) < 1e-6)
  }
  // (LE BOMBARDEMENT — Keko, 08/12 : deux insectes côte à côte à 80, hors de portée de la masse ; avec la carte, une
  // grosse masse leur tombe dessus toutes les 3 s et frappe les deux ; sans elle, rien)
  {
    const frappe = (avec: boolean) => {
      const cg = { ...cfg, armes: [{ ...fleau, fleau: { ...fleau.fleau, ...(avec ? { chute: { tous: 3, rayon: 25, part: 2.5, vue: 110, delai: 0.7 } } : {}) } }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, 80, 0), insecte(2, 86, 0))
      const ev: Evenement[] = []
      for (let i = 0; i < 60 * 4; i++) {
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: 80, y: 0, vx: 0, vy: 0 }
        wg.ennemis[1].corps = { ...wg.ennemis[1].corps, x: 86, y: 0, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        ev.push(...avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 }).evenements)
      }
      return { pv: wg.ennemis.map((e) => 1000 - e.pv), chutes: ev.filter((e) => e.type === 'chuteDeFleau').length }
    }
    const avec = frappe(true)
    const sans = frappe(false)
    verifier(`le Bombardement : une masse tombe en 4 s (${avec.chutes}) et frappe les deux insectes (${avec.pv.join(', ')}) ; sans lui, rien (${sans.pv.join(', ')})`, avec.chutes === 1 && avec.pv.every((p) => p === 20) && sans.pv.every((p) => p === 0))
  }
  // (L'AVERSE — Keko, 08/12 : critique certain ; un insecte sur la course de la masse : chaque critique de la masse appelle
  // une petite masse du ciel sur lui ; sans la carte, aucune ; ses coups n'en rappellent pas — une chute par coup de masse)
  {
    const pluie = (avec: boolean) => {
      const cg = { ...cfg, passifs: { ...cfg.passifs, critique: 100000 }, armes: [{ ...fleau, fleau: { ...fleau.fleau, ...(avec ? { averse: { rayon: 12.5, part: 1.25, delai: 0.5, taille: 0.5 } } : {}) } }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, 0, -22))
      const ev: Evenement[] = []
      for (let i = 0; i < 60 * 3; i++) {
        wg.ennemis[0].pv = 1000
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: 0, y: -22, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        ev.push(...avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 }).evenements)
      }
      return { chutes: ev.filter((e) => e.type === 'chuteDeFleau').length, masses: ev.filter((e) => e.type === 'fleauFrappe').length }
    }
    const avec = pluie(true)
    const sans = pluie(false)
    verifier(`l’Averse : ${avec.masses} critiques de la masse, ${avec.chutes} petites masses tombées ; sans elle, ${sans.chutes}`, avec.chutes > 0 && Math.abs(avec.chutes - avec.masses) <= 1 && sans.chutes === 0)
  }
  // (LA CHAÎNE LOURDE — Keko, 08/12 : un insecte au milieu de la chaîne, que la masse ne touche pas : il prend autant de
  // coups de chaîne à 60 % de la masse (4,8) au lieu de 3 — et un peu plus de coups : elle est plus épaisse)
  {
    const fouette = (lourde: boolean) => {
      const cg = { ...cfg, armes: [{ ...fleau, fleau: { ...fleau.fleau, chaine: lourde ? { ...fleau.fleau.chaine, epaisseur: 5, lourde: 0.6 } : fleau.fleau.chaine } }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, 9, 0))
      let n = 0
      for (let i = 0; i < 60 * 3; i++) {
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: 9, y: 0, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        n += avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 }).evenements.filter((e) => e.type === 'chaineFrappe').length
      }
      return { coup: (1000 - wg.ennemis[0].pv) / Math.max(1, n), n }
    }
    const lourde = fouette(true)
    const fine = fouette(false)
    verifier(`la Chaîne lourde : ${lourde.coup.toFixed(1)} par coup (${lourde.n} coups) au lieu de ${fine.coup.toFixed(1)} (${fine.n} coups)`, fine.n > 0 && Math.abs(lourde.coup - 4.8) < 1e-6 && Math.abs(fine.coup - 3) < 1e-6)
  }
  // (L'ENCLUME — Keko, 08/12 : un insecte sur la course de la masse, ses coups l'un après l'autre : 8, 9,6, 11,52… jusqu'à
  // 24 (×3) ; sans la carte, 8 à chaque coup)
  {
    const coups = (avec: boolean) => {
      const cg = { ...cfg, armes: [{ ...fleau, fleau: { ...fleau.fleau, chaine: { ...fleau.fleau.chaine, degats: 0 }, ...(avec ? { enclume: { pas: 1.2, max: 3, oubli: 2 } } : {}) } }] }
      const wg = nouveauMonde(cg, 3)
      wg.ennemis.push(insecte(1, 0, -22))
      const vus: number[] = []
      for (let i = 0; i < 60 * 14; i++) {
        wg.ennemis[0].corps = { ...wg.ennemis[0].corps, x: 0, y: -22, vx: 0, vy: 0 }
        wg.vaisseau = { ...wg.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
        const avant = wg.ennemis[0].pv
        const evs = avancerLeMonde(cg, wg, 1 / 60, { x: 0, y: 0 }).evenements
        if (evs.some((e) => e.type === 'fleauFrappe')) vus.push(Math.round((avant - wg.ennemis[0].pv) * 100) / 100)
        wg.ennemis[0].pv = 1000
      }
      return vus
    }
    const avec = coups(true)
    const sans = coups(false)
    const attendu = avec.map((_, k) => Math.round(Math.min(3, Math.pow(1.2, k)) * 8 * 100) / 100)
    verifier(`l’Enclume : les coups de la masse ${avec.join(', ')} ; sans elle, ${sans.join(', ')}`, avec.length >= 8 && avec.every((d, k) => Math.abs(d - attendu[k]) < 0.02) && sans.every((d) => d === 8))
  }
  // (le vaisseau file à 60 : la masse continue de faire le tour autour de lui, tenue à 22 — à vitesse constante, une
  // masse au bout d'une chaîne tourne comme à l'arrêt ; elle ne traîne que quand il accélère ou vire)
  const w2 = nouveauMonde(cfg, 3)
  let tours2 = 0
  let a0 = 0
  for (let i = 0; i < 60 * 2; i++) {
    w2.vaisseau = { ...w2.vaisseau, x: (60 * i) / 60, y: 0, vx: 60, vy: 0 }
    avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    const f = w2.fleaux[0]
    const a = Math.atan2(f.y - w2.vaisseau.y, f.x - w2.vaisseau.x)
    if (i > 0) tours2 += Math.atan2(Math.sin(a - a0), Math.cos(a - a0))
    a0 = a
  }
  verifier(`le vaisseau file à 60 : la masse continue de tourner autour de lui (${(tours2 / (2 * Math.PI)).toFixed(1)} tours en 2 s)`, tours2 / (2 * Math.PI) > 1)
}
// LES PARASITES DE LA VOUIVRE (Keko, 16/11) : une larve s'accroche à un insecte et le ronge ; à sa mort, elle saute sur
// UN seul autre — le plus proche, à portée de saut — ; sans voisin, elle meurt
{
  const insecte = (id: number, x: number, y: number, pv: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const parasite = { id: 'parasite', cadence: 99, degats: 0, portee: 90, vitesse: 90, vie: 0, dispersion: 0, guide: false, parasite: { max: 3, dps: 6, saut: 70, vie: 2.5, acide: { duree: 1.5, dps: 2, bonus: 0.35 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [parasite], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const elever = (places: [number, number, number][], duree: number) => {
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y, pv], k) => w.ennemis.push(insecte(k + 1, x, y, pv)))
    const ev: Evenement[] = []
    for (let i = 0; i < 60 * duree; i++) {
      for (const e of w.ennemis) {
        const [x, y] = places[e.id - 1]
        e.corps = { ...e.corps, x, y, vx: 0, vy: 0 }
      }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    return { w, ev, pv: [1, 2, 3].map((id) => w.ennemis.find((e) => e.id === id)?.pv) }
  }
  // (A, faible, à 40 ; B à 40 de A, C à 60 de A : la larve tue A, saute sur B — le plus proche —, jamais sur C)
  const saut = elever([[40, 0, 20], [80, 0, 1000], [40, 60, 1000]], 6)
  const surB = saut.w.parasites.some((p) => p.hote === 2 || p.cible === 2)
  verifier(`la larve s’accroche à l’insecte, le ronge et le tue ; elle saute alors sur UN seul autre, le plus proche (B : ${(1000 - (saut.pv[1] ?? 1000)).toFixed(0)} perdus) ; C n’a rien`, saut.pv[0] === undefined && saut.ev.filter((e) => e.type === 'parasiteSaute').length === 1 && surB && (saut.pv[1] ?? 1000) < 1000 && saut.pv[2] === 1000)
  // (seul : à sa mort, elle n'a nulle part où sauter — elle meurt)
  const seul = elever([[40, 0, 20], [300, 0, 1000]], 5)
  // (LE SAUT EST UN BOND — Keko, 17/11 : de 0,4 à 0,7 s, puis elle s'accroche)
  const bonds = saut.w.parasites.filter((p) => p.bond !== undefined).length
  verifier(`le saut est un bond, qui finit accroché (${bonds} encore en l'air à la fin)`, bonds === 0 && saut.w.parasites.some((p) => p.hote === 2))
  verifier('seul à portée de saut : à la mort de son hôte, la larve meurt', seul.pv[0] === undefined && seul.ev.some((e) => e.type === 'parasiteMort') && seul.w.parasites.length === 0 && seul.pv[1] === 1000)
}

// LE RAYON BALAYANT DE LA SALAMANDRE (Keko, 16/11 : « un rayon qui balaie et laisse une traînée de feu ») : un arc centré
// sur l'insecte le plus proche ; ce qu'il balaie prend un coup et brûle ; derrière lui, des flaques de feu
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rayon = { id: 'rayon', cadence: 0.1, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false, balayage: { tous: 9, duree: 0.8, longueur: 70, degats: 9, brulure: 2, dpsBrulure: 3, depart: 0, arc: 2.4, vise: true, trainee: { pas: 0.3, distances: [0.45, 0.8], rayon: 8, duree: 2.5, dps: 5, brulure: 1.5, dpsBrulure: 3 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rayon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  const places: [number, number][] = [[30, 0], [40, 25], [-40, 0]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  const ev: Evenement[] = []
  for (let i = 0; i < 60; i++) {
    places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  const attendues = (Math.floor(2.4 / 0.3) + 1) * 2
  verifier(`le rayon balaie un arc centré sur le plus proche : les deux insectes de devant prennent leur coup et brûlent ; celui de derrière, hors de l’arc, rien ; ${w.flaques.length} flaques de feu semées le long (${attendues} attendues)`, ev.filter((e) => e.type === 'balayage').length === 1 && pv[0] >= 9 && pv[1] >= 9 && pv[2] === 0 && w.flaques.length === attendues)
}

// … PUIS UN TRAIT AU SOL (Keko, 16/11 : « il vise un ennemi en traçant un trait qui le touche, de devant vers le fond ») :
// seul le point d'impact frappe — l'insecte visé et celui qui est sur le trait au-delà, pas celui d'à côté — ; le trait
// part en deçà de la cible et finit au-delà ; les flaques sont semées dessus
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const rayon = { id: 'rayon', cadence: 0.1, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false, balayage: { tous: 9, duree: 0.7, longueur: 70, degats: 12, brulure: 2, dpsBrulure: 3, depart: 0, trace: { avant: 24, apres: 24, rayon: 6 }, trainee: { pas: 5, rayon: 6, duree: 2.5, dps: 5, brulure: 1.5, dpsBrulure: 3 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [rayon], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  const places: [number, number][] = [[0, 30], [0, 50], [15, 30]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  const ev: Evenement[] = []
  let premier: { x: number; y: number } | null = null
  for (let i = 0; i < 50; i++) {
    places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    premier ??= impactDuRayon(cfg, w)
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  const attendues = Math.floor(48 / 5) + 1
  const surLeTrait = w.flaques.every((f) => Math.abs(f.x) < 1e-6 && f.y >= 5.9 && f.y <= 54.1)
  // (… EN TRAVERS, de gauche à droite vu du vaisseau : le même trait, tourné d'un quart de tour autour de la cible)
  {
    const rt = { ...rayon, balayage: { ...rayon.balayage, trace: { ...rayon.balayage.trace, travers: true } } }
    const cf = { ...cfg, armes: [rt] }
    const w2 = nouveauMonde(cf, 3)
    const pl: [number, number][] = [[0, 30], [-18, 30], [0, 50]]
    pl.forEach(([x, y], k) => w2.ennemis.push(insecte(k + 1, x, y)))
    const ev2: Evenement[] = []
    let debut: { x: number; y: number } | null = null
    for (let i = 0; i < 50; i++) {
      pl.forEach(([x, y], k) => (w2.ennemis[k].corps = { ...w2.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w2.vaisseau = { ...w2.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev2.push(...avancerLeMonde(cf, w2, 1 / 60, { x: 0, y: 0 }).evenements)
      debut ??= impactDuRayon(cf, w2)
    }
    const pv2 = w2.ennemis.map((e) => 1000 - e.pv)
    const travers = w2.flaques.every((f) => Math.abs(f.y - 30) < 0.5 && f.x >= -24.5 && f.x <= 24.5)
    // (une cible qui marche vers le vaisseau, en travers du trait : le trait la suit, elle prend son coup)
    const w3 = nouveauMonde(cf, 3)
    w3.ennemis.push(insecte(1, 0, 50))
    for (let i = 0; i < 50; i++) {
      w3.ennemis[0].corps = { ...w3.ennemis[0].corps, x: 0, y: 50 - (40 * i) / 60, vx: 0, vy: -40 }
      w3.vaisseau = { ...w3.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cf, w3, 1 / 60, { x: 0, y: 0 })
    }
    verifier(`en travers, une cible qui marche à 40 vers le vaisseau prend quand même son coup : le trait la suit (${1000 - w3.ennemis[0].pv})`, 1000 - w3.ennemis[0].pv >= 12)
    verifier(`en travers, le trait passe sur la cible de sa gauche (x ${debut === null ? '—' : debut.x.toFixed(1)}) à sa droite : la cible et l'insecte sur le trait prennent leur coup (${pv2[0]}, ${pv2[1]}), celui de derrière rien (${pv2[2]}) ; ${w2.flaques.length} flaques en travers`, debut !== null && Math.abs(debut.x - 24) < 1.5 && Math.abs(debut.y - 30) < 0.5 && pv2[0] >= 12 && pv2[1] >= 12 && pv2[2] === 0 && w2.flaques.length === attendues && travers)
  }
  verifier(`le rayon trace un trait au sol de 6 à 54 (départ ${premier === null ? '—' : premier.y.toFixed(1)}) : la cible et l'insecte au-delà prennent leur coup (${pv[0]}, ${pv[1]}), celui d'à côté rien (${pv[2]}) ; ${w.flaques.length} flaques sur le trait (${attendues} attendues)`, ev.filter((e) => e.type === 'balayage').length === 1 && premier !== null && Math.abs(premier.y - 6) < 1.5 && pv[0] >= 12 && pv[1] >= 12 && pv[2] === 0 && w.flaques.length === attendues && surLeTrait)
}

// « ZONE / PORTÉE » ALLONGE LE RAYON THERMIQUE (Keko, 06/12) : son trait, la distance où il vise — à +100 %, ×1,41
{
  const r0 = pieceDe('arme-rayon')!.arme!
  const r1 = armeAmelioree(r0, 'portee', 1).balayage!
  const b0 = r0.balayage!
  const k = Math.SQRT2
  verifier(`« Zone / portée » +100 % sur le rayon : visée ${b0.longueur} → ${r1.longueur.toFixed(1)}, trait ${b0.trace!.avant + b0.trace!.apres} → ${(r1.trace!.avant + r1.trace!.apres).toFixed(1)}, impact ${b0.trace!.rayon} → ${r1.trace!.rayon.toFixed(1)}`,
    Math.abs(r1.longueur - b0.longueur * k) < 1e-6 && Math.abs(r1.trace!.apres - b0.trace!.apres * k) < 1e-6 && Math.abs(r1.trace!.avant - b0.trace!.avant * k) < 1e-6 && Math.abs(r1.trace!.rayon - b0.trace!.rayon * k) < 1e-6)
}

// « CADENCE / DURÉE » PRESSE TOUT LE CYCLE DU RAYON (Keko, 06/12) : l'attente ET le tracé — à +500 %, six fois plus court
{
  const b0 = pieceDe('arme-rayon')!.arme!.balayage!
  const b5 = armeAmelioree(pieceDe('arme-rayon')!.arme!, 'cadence', 5).balayage!
  verifier(`« Cadence / durée » +500 % sur le rayon : cycle ${(b0.duree + b0.tous).toFixed(2)} s → ${(b5.duree + b5.tous).toFixed(2)} s (÷6)`, Math.abs((b0.duree + b0.tous) / 6 - (b5.duree + b5.tous)) < 1e-9)
}

// LES CARTES DU RAYON THERMIQUE (Keko, 06/12) : de base, plus de traînée ; le Brûlis la rend ; la Croisée tire deux traits
// ensemble, à 60° l'un de l'autre, qui passent tous deux sur une cible seule (deux coups) ; le Pilier tombe sur un insecte
// hors de la visée du trait, puis, celui-là mort, poursuit l'autre
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const base = pieceDe('arme-rayon')!.arme!
  const B = base.balayage!
  const tir = (bl: Partial<typeof B>, places: [number, number][], vies: number[] = []) => {
    const arme = { ...base, place: 0, balayage: { ...B, ...bl } }
    const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [arme], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y], k) => w.ennemis.push({ ...insecte(k + 1, x, y), pv: vies[k] ?? 1000 }))
    let traits = 0
    let ensemble = 0
    let departs = 0
    let angle = 0
    for (let i = 0; i < 100; i++) {
      for (const e of w.ennemis) if (e.id <= places.length) e.corps = { ...e.corps, x: places[e.id - 1][0], y: places[e.id - 1][1], vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      departs += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((e) => e.type === 'balayage').length
      const tt = w.balayage?.traits
      if (tt !== undefined) traits = Math.max(traits, tt.length)
      if (tt !== undefined && tt.length === 2 && true) {
        // (l'angle entre les deux droites, de 0 à 90°)
        const [a0, a1] = tt.map((t) => Math.atan2(t.pts[1].y - t.pts[0].y, t.pts[1].x - t.pts[0].x))
        const d = Math.abs(((a1 - a0) % Math.PI + Math.PI) % Math.PI)
        angle = (Math.min(d, Math.PI - d) * 180) / Math.PI
      }
      ensemble = Math.max(ensemble, impactsDuRayon(cfg, w).length)
    }
    return { pv: places.map((_, k) => (vies[k] ?? 1000) - Math.max(0, w.ennemis.find((e) => e.id === k + 1)?.pv ?? 0)), flaques: w.flaques.length, traits, ensemble, departs, angle }
  }
  const nu = tir({}, [[40, 0]])
  const brulis = tir({ trainee: { pas: 5, rayon: 6, duree: 6, dps: 3, brulure: 3, dpsBrulure: 2.5 } }, [[40, 0]])
  const croisee = tir({ miroir: { distance: 22, periode: 3 } }, [[40, 0]])
  // (le trait du miroir croise celui du vaisseau à 60°, comme la Croisée — Keko, 07/12)
  verifier(`le rayon thermique : de base ${nu.flaques} flaque, ${nu.pv[0]} à la cible, ${nu.departs} départ ; le Brûlis ${brulis.flaques} flaques ; le Miroir ${croisee.traits} traits ensemble (${croisee.ensemble} impacts à la fois), à ${croisee.angle.toFixed(0)}° l'un de l'autre, ${croisee.pv[0]} à la cible seule`,
    nu.flaques === 0 && nu.pv[0] >= B.degats && nu.departs === 1 && brulis.flaques > 5 && croisee.traits === 2 && croisee.ensemble === 2 && Math.abs(croisee.angle - 60) < 1 && croisee.pv[0] >= 2 * B.degats && croisee.departs === 1)
  const pilier = { tous: 6, duree: 3, rayon: 10, vitesse: 50, part: 0.3, tic: 0.25, portee: 110 }
  const avecPilier = tir({ pilier }, [[90, 0], [90, 40]], [3, 1000])
  const sansPilier = tir({}, [[90, 0], [90, 40]], [3, 1000])
  // (avec le Brûlis, il sème des flaques sur son chemin : bien plus que le trait seul)
  const brulisSeul = tir({ trainee: { pas: 8, rayon: 7, duree: 6, dps: 4, brulure: 3, dpsBrulure: 1.5 } }, [[90, 0], [90, 40]], [3, 1000])
  const pilierBrulis = tir({ pilier, trainee: { pas: 8, rayon: 7, duree: 6, dps: 4, brulure: 3, dpsBrulure: 1.5 } }, [[90, 0], [90, 40]], [3, 1000])
  verifier(`le Pilier avec le Brûlis : ${pilierBrulis.flaques} flaques (${brulisSeul.flaques} sans le pilier) ; sans le Brûlis, ${avecPilier.flaques}`, pilierBrulis.flaques >= brulisSeul.flaques + 4 && avecPilier.flaques === 0)
  // LE VA-ET-VIENT (Keko, 07/12) : le trait en V, trois points, deux fois la durée ; la cible prend deux coups ; sans lui, un
  const vv = tir({ retour: { angle: 0.18 } }, [[40, 0]])
  verifier(`l'Aller-retour : ${vv.pv[0]} à la cible (${nu.pv[0]} sans lui), ${vv.departs} départ`, vv.pv[0] >= 2 * B.degats && vv.pv[0] > 1.8 * nu.pv[0] && vv.departs === 1)
  // L'ÉTINCELLE (Keko, 07/12) : critique certain, un critique du trait en fait jaillir une, qui va se poser sur l'ennemi le
  // plus proche d'elle et le frappe dans la durée ; sans la carte, rien
  // LE CRESCENDO (Keko, 07/12) : cinq insectes sur le trait, +25 % par cible touchée — 1 + 1,25 + 1,5 + 1,75 + 2 fois le coup,
  // 2,5 coups de plus (la brûlure ne change pas)
  const ligne: [number, number][] = [[40, -30], [40, -15], [40, 0], [40, 15], [40, 30]]
  const sansCr = tir({}, ligne)
  const avecCr = tir({ crescendo: { pas: 0.25, max: 2.5 } }, ligne)
  const somme = (x: number[]) => x.reduce((s, v) => s + v, 0)
  verifier(`le Crescendo : ${somme(avecCr.pv)} sur cinq insectes alignés (${somme(sansCr.pv)} sans lui ; ${avecCr.pv.join(', ')})`, somme(avecCr.pv) - somme(sansCr.pv) >= 2.4 * B.degats && somme(avecCr.pv) - somme(sansCr.pv) <= 2.6 * B.degats && Math.max(...avecCr.pv) >= 1.7 * Math.min(...avecCr.pv))
  const etincelle = { duree: 3, taille: 3, vitesse: 60, part: 0.15, tic: 0.25 }
  const avecEt = (et: boolean) => {
    const arme = { ...base, place: 0, balayage: { ...B, ...(et ? { etincelle } : {}) } }
    const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [arme], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 }, passifs: { ...VAISSEAU.passifs, critique: 1 } }
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push({ ...insecte(1, 40, 0), pv: 1e6 })
    let nees = 0
    let posee = false
    for (let i = 0; i < 120; i++) {
      for (const e of w.ennemis) e.corps = { ...e.corps, x: 40, y: 0, vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      nees = Math.max(nees, (w.etincelles ?? []).length)
      if ((w.etincelles ?? []).some((s) => Math.hypot(s.x - 40, s.y) < 1)) posee = true
    }
    return { nees, posee, pv: 1e6 - w.ennemis[0].pv }
  }
  const sansEt = avecEt(false)
  const etA = avecEt(true)
  verifier(`l'Étincelle : ${etA.nees} étincelle(s), posée sur l'ennemi : ${etA.posee} ; ${etA.pv.toFixed(0)} de dégâts en 2 s (${sansEt.pv.toFixed(0)} sans elle)`, etA.nees >= 1 && etA.posee && etA.pv > sansEt.pv && sansEt.nees === 0)
  verifier(`le Pilier : l'insecte à 90, hors de la visée du trait, est tué (${avecPilier.pv[0]} sur 3 ; sans lui ${sansPilier.pv[0]}), puis il poursuit l'autre, 40 plus loin (${avecPilier.pv[1]})`, avecPilier.pv[0] === 3 && sansPilier.pv[0] === 0 && avecPilier.pv[1] >= 3 * Math.round(B.degats * 0.3))
}

// L'ESSAIM DE MISSILES DU PULSAR (Keko, 16/11) : six missiles à tête chercheuse partent ensemble en éventail, se
// partagent les insectes à portée et les rattrapent, même derrière le vaisseau
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const essaim = { id: 'essaim', cadence: 2.4, degats: 4, portee: 80, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, essaim: { nombre: 6, eventail: 2.4, acces: 120, pointe: 230, braquage: 8, chaos: 2.4, pas: 0.25, calme: 1.3, reprise: 45 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [essaim], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const places: [number, number][] = [[50, 0], [-40, 30], [0, -70], [0, -300]]
  const voler = (verrou: number | null) => {
    const w = nouveauMonde(cfg, 3)
    places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
    w.verrou = verrou
    const ev: Evenement[] = []
    let cibles: number[] = []
    // (le chemin de chaque missile, et d'où il est parti : un vol en zigzag est bien plus long que la ligne droite)
    const chemins = new Map<number, { l: number; x0: number; y0: number; x: number; y: number }>()
    for (let i = 0; i < 140; i++) {
      places.forEach(([x, y], k) => (w.ennemis[k].corps = { ...w.ennemis[k].corps, x, y, vx: 0, vy: 0 }))
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      if (i === 0) cibles = w.obus.map((o) => o.traque?.cible ?? -1)
      for (const o of w.obus) {
        const c = chemins.get(o.id)
        if (c === undefined) chemins.set(o.id, { l: 0, x0: o.x, y0: o.y, x: o.x, y: o.y })
        else (c.l += Math.hypot(o.x - c.x, o.y - c.y)), (c.x = o.x), (c.y = o.y)
      }
    }
    const tordu = [...chemins.values()].reduce((s, c) => s + c.l / Math.max(1, Math.hypot(c.x - c.x0, c.y - c.y0)), 0) / Math.max(1, chemins.size)
    return { w, ev, cibles, tordu, pv: w.ennemis.map((e) => 1000 - e.pv) }
  }
  const libre = voler(null)
  verifier('six missiles partent ensemble, une seule fois, distribués au hasard entre les trois insectes à portée — deux chacun — ; tous finissent par toucher (24 en tout), le lointain rien', libre.ev.filter((e) => e.type === 'essaim').length === 1 && libre.cibles.length === 6 && [1, 2, 3].every((id) => libre.cibles.filter((c) => c === id).length === 2) && libre.pv[0] + libre.pv[1] + libre.pv[2] === 24 && libre.pv[3] === 0 && libre.w.obus.length === 0)
  verifier(`leur vol est chaotique : en moyenne ${libre.tordu.toFixed(2)} fois plus long que la ligne droite (plus de 1,5)`, libre.tordu > 1.5)
  const verrouille = voler(2)
  verifier('un insecte verrouillé : les six missiles vont tous sur lui', verrouille.cibles.length === 6 && verrouille.cibles.every((id) => id === 2) && verrouille.pv[1] >= 16)
  // (sa cible morte, un missile ne reprend qu'un insecte proche de LUI — à moins de 45 —, sinon il s'éteint)
  const w = nouveauMonde(cfg, 3)
  const pres: [number, number][] = [[50, 0], [62, 30], [50, -95]]
  pres.forEach(([x, y], k) => w.ennemis.push({ ...insecte(k + 1, x, y), pv: k === 0 ? 4 : 1000 }))
  w.verrou = 1
  for (let i = 0; i < 140; i++) {
    for (const e of w.ennemis) {
      const [x, y] = pres[e.id - 1]
      e.corps = { ...e.corps, x, y, vx: 0, vy: 0 }
    }
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const voisin = w.ennemis.find((e) => e.id === 2)
  const lointain = w.ennemis.find((e) => e.id === 3)
  verifier('la cible verrouillée meurt au premier coup : les autres missiles reprennent la voisine (à 32 d’elle), jamais la lointaine (à 95)', w.ennemis.every((e) => e.id !== 1) && voisin !== undefined && voisin.pv < 1000 && lointain !== undefined && lointain.pv === 1000 && w.obus.length === 0)
}


// LES CRISTAUX DU PRISME (Keko, 16/11) : les balises, qui IRRADIENT au lieu de frapper — l'insecte qui traverse le
// faisceau perd 20 par seconde tant qu'il y est, et rien une fois sorti (Keko, 16/11 : pas de dégâts sur la durée)
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const cristal = { id: 'cristal', cadence: 0.7, degats: 0, portee: 90, vitesse: 0, vie: 0, dispersion: 0, guide: false, balise: { tous: 1e9, ecart: 40, max: 6, duree: 35, garde: 3, periode: 0.5, irradie: { dps: 20 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [cristal], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
  const w = nouveauMonde(cfg, 3)
  w.armesA[0] = 1e9
  w.balises.push({ id: 900, x: -30, y: 100, nee: 0, arme: 0, rang: 0, trio: 900, liens: [] }, { id: 901, x: 30, y: 100, nee: 0, arme: 0, rang: 1, trio: 900, liens: [{ vers: 900, sur: [], dechargeA: 0 }] })
  w.ennemis.push(insecte(1, 0, 100))
  const ev: Evenement[] = []
  const tenir = (x: number, y: number) => {
    w.ennemis[0].corps = { ...w.ennemis[0].corps, x, y, vx: 0, vy: 0 }
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  for (let i = 0; i < 60; i++) tenir(0, 100)
  const dessus = 1000 - w.ennemis[0].pv
  for (let i = 0; i < 60 * 2; i++) tenir(0, 140)
  const apres = 1000 - w.ennemis[0].pv
  verifier(`un insecte sur le faisceau de deux cristaux : il s'allume, 20 par seconde tant qu'il y est (${dessus.toFixed(1)} en 1 s) ; sorti, plus rien (${(apres - dessus).toFixed(2)} en 2 s)`, ev.some((e) => e.type === 'ligne' && e.arme === 'cristal') && Math.abs(dessus - 20) < 0.5 && apres - dessus < 1e-9)
}

// (le cristal est déposé DEVANT, depuis le cristal de la proue : à `devant` du vaisseau, dans l'axe de son nez)
{
  const cristal = { id: 'cristal', cadence: 0.7, degats: 0, portee: 90, vitesse: 0, vie: 0, dispersion: 0, guide: false, balise: { tous: 1.5, ecart: 40, max: 6, duree: 35, garde: 3, periode: 0.5, irradie: { dps: 20 }, devant: 10 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [cristal], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 } }
  const w = nouveauMonde(cfg, 3)
  w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: Math.PI / 2 }
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const b = w.balises[0]
  const v = w.vaisseau
  verifier(`le cristal est déposé devant le vaisseau, à 10 dans l'axe de son nez (${b === undefined ? '—' : Math.hypot(b.x - v.x, b.y - v.y).toFixed(1)})`, b !== undefined && Math.abs(b.x - (v.x + Math.cos(v.cap) * 10)) < 1 && Math.abs(b.y - (v.y + Math.sin(v.cap) * 10)) < 1)
}

// LE PUITS DU PULSAR (Keko, 16/11) : lancé au cœur de la nuée, il s'ouvre, aspire vers son centre ce qui est dans son
// rayon, puis éclate sur ce qui est près du centre — l'insecte du bord, aspiré, est pris dans l'éclat ; le lointain, rien
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const puits = { id: 'puits', cadence: 99, degats: 22, portee: 130, vitesse: 0, vie: 0, dispersion: 0, guide: false, puits: { vitesse: 150, rayon: 45, force: 70, duree: 2, eclat: 28 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [puits], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  const places: [number, number][] = [[80, 0], [80, 12], [92, -8], [0, -70], [80, 40], [80, 100]]
  places.forEach(([x, y], k) => w.ennemis.push(insecte(k + 1, x, y)))
  const ev: Evenement[] = []
  let ouvertEn: { x: number; y: number } | null = null
  for (let i = 0; i < 60 * 3.5; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      ev.push(e)
      if (e.type === 'puitsOuvert') ouvertEn = { x: e.x, y: e.y }
    }
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier(`le puits s'ouvre au cœur de la nuée (${ouvertEn === null ? '—' : `${ouvertEn.x.toFixed(0)}, ${ouvertEn.y.toFixed(0)}`}), aspire l'insecte du bord dans son éclat et éclate une fois : ${pv.join(' / ')} (22 aux quatre de la nuée, 0 au lointain et à celui hors du rayon)`, ev.filter((e) => e.type === 'puitsEclate').length === 1 && ouvertEn !== null && ouvertEn.x > 70 && pv[0] === 22 && pv[1] === 22 && pv[2] === 22 && pv[3] === 0 && pv[4] === 22 && pv[5] === 0)
}

// LE DRAIN D'ÂME DU NÉANT (Keko, 17/11) : il ACCROCHE TOUT CE QUI PASSE À PORTÉE, sans limite — le lointain, rien — ; puis
// LE LIEN TIENT À TOUTE DISTANCE (le vaisseau part à 300, elles se vident encore) ; un insecte qui entre ensuite dans la
// zone est accroché à son tour. La vie prise purge la corruption, en continu (trois âmes une seconde : 12 points pris, 2,4
// de corruption purgée — un insecte abattu n'en purge que 0,5)
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const drain = { id: 'drain', cadence: 0.1, degats: 0, portee: 42, vitesse: 0, vie: 0, dispersion: 0, guide: false, drain: { rayon: 42, dps: 4 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [drain], coque: 10, corruption: { ronge: 0.5, purge: 0.5 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 30, 0), insecte(2, 0, -35), insecte(3, -38, 0), insecte(4, 120, 0))
  w.corruption = 5
  const pas = (x: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      w.vaisseau = { ...w.vaisseau, x, y: 0, vx: 0, vy: 0, cap: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
  }
  pas(0, 60)
  const pv1 = w.ennemis.map((e) => 1000 - e.pv)
  const purgee = 5 - w.corruption - 0.5
  // (… LA VIE PRISE NE PURGE PLUS — Keko, 19/11 : seule la corruption qui ronge, 0,5 en une seconde, s'en va)
  verifier(`l'intrication accroche tout ce qui est à portée (${pv1.map((x) => x.toFixed(1)).join(' / ')} : 4, 4, 4, 0 au lointain) et ne purge plus la corruption (${purgee.toFixed(2)} purgé)`, Math.abs(pv1[0] - 4) < 0.1 && Math.abs(pv1[1] - 4) < 0.1 && Math.abs(pv1[2] - 4) < 0.1 && pv1[3] === 0 && Math.abs(purgee) < 0.05)
  // (le vaisseau part loin, à 300 : les liens tiennent)
  pas(300, 60)
  const pv2 = w.ennemis.map((e) => 1000 - e.pv)
  verifier(`à 300 du vaisseau, les âmes accrochées se vident encore (${pv2.map((x) => x.toFixed(1)).join(' / ')} : 8, 8, 8, 0)`, Math.abs(pv2[0] - 8) < 0.1 && Math.abs(pv2[1] - 8) < 0.1 && Math.abs(pv2[2] - 8) < 0.1 && pv2[3] === 0)
  // (il passe près du lointain : accroché à son tour)
  pas(110, 30)
  verifier(`le lointain, une fois passé à portée, est accroché à son tour (${(1000 - w.ennemis[3].pv).toFixed(1)} pris, ${w.liens.length} liens)`, w.ennemis[3].pv < 1000 && w.liens.length === 4)
}

// LES VRILLES D'OMBRE DU NÉANT (Keko, 17/11) : elles sortent en des points tirés autour du vaisseau, entre 18 et 40, trois
// à la fois au plus ; ELLES SAISISSENT : un petit insecte tenu ne bouge plus et perd 8 par seconde ; UN GRAND avance encore,
// et quand il sort de l'allonge de sa vrille, il s'arrache — 12 d'un coup — et elle le lâche
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const vrilles = { id: 'vrille', cadence: 1.2, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false, vrille: { max: 3, duree: 6, pres: 18, loin: 40, allonge: 30, sortie: 0.35, dps: 8, periode: 0.5, arrache: 12 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [vrilles], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  for (let k = 0; k < 8; k++) w.ennemis.push(insecte(k + 1, Math.cos((k * Math.PI) / 4) * 30, Math.sin((k * Math.PI) / 4) * 30))
  const ev: Evenement[] = []
  let auPlus = 0
  let distancesOk = true
  for (let i = 0; i < 60 * 8; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      ev.push(e)
      if (e.type === 'vrille' && (Math.hypot(e.x, e.y) < 18 - 1e-6 || Math.hypot(e.x, e.y) > 40 + 1e-6)) distancesOk = false
    }
    auPlus = Math.max(auPlus, w.vrilles.length)
  }
  const sorties = ev.filter((e) => e.type === 'vrille')
  const angles = new Set(sorties.map((e) => (e.type === 'vrille' ? Math.round(Math.atan2(e.y, e.x) * 2) : 0)))
  verifier(`les vrilles sortent autour du vaisseau, entre 18 et 40, en des points variés (${angles.size} directions sur ${sorties.length} sorties), trois à la fois au plus (${auPlus}), et saisissent`, distancesOk && sorties.length >= 5 && angles.size >= 3 && auPlus === 3 && ev.some((e) => e.type === 'saisie') && ev.some((e) => e.type === 'vrilleFinie'))
  // (un petit qui marche vers le portail, saisi : il ne bouge plus ; un grand, saisi, avance et s'arrache)
  const tenir = (grand: boolean) => {
    const c2 = { ...cfg, armes: [{ ...vrilles, cadence: 99 }], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000 } }
    const m2 = nouveauMonde(c2, 3)
    m2.vaisseau = { ...m2.vaisseau, x: 300, y: 0 }
    const e = { ...insecte(1, 310, 0), ...(grand ? { grand: true } : {}) }
    m2.ennemis.push(e)
    m2.vrilles.push({ id: 99, arme: 0, x: 310, y: 0, nee: 0, libreA: 0, cible: null, saisieA: -1, signaleA: -1 })
    m2.armesA[0] = 1e9
    const evs: Evenement[] = []
    let x1 = 0
    for (let i = 0; i < 60 * 3; i++) {
      m2.vaisseau = { ...m2.vaisseau, x: 300, y: 0, vx: 0, vy: 0 }
      evs.push(...avancerLeMonde(c2, m2, 1 / 60, { x: 0, y: 0 }).evenements)
      if (i === 60) x1 = m2.ennemis[0]?.corps.x ?? 0
    }
    return { evs, x1, x3: m2.ennemis[0]?.corps.x ?? 0, pv: 1000 - (m2.ennemis[0]?.pv ?? 0) }
  }
  const petit = tenir(false)
  const grand = tenir(true)
  verifier(`un petit saisi ne bouge plus (${petit.x1.toFixed(1)} puis ${petit.x3.toFixed(1)}) et perd 8 par seconde (${petit.pv.toFixed(1)} en 3 s)`, Math.abs(petit.x3 - petit.x1) < 0.5 && Math.abs(petit.pv - 24) < 0.6 && !petit.evs.some((e) => e.type === 'arrache'))
  verifier(`un grand saisi avance encore (${grand.x1.toFixed(1)} puis ${grand.x3.toFixed(1)}) ; sorti de l'allonge, il s'arrache une fois, 12 d'un coup (${grand.evs.filter((e) => e.type === 'arrache').length} arrachement)`, Math.abs(grand.x3 - grand.x1) > 20 && grand.evs.filter((e) => e.type === 'arrache').length === 1)
}

// LA NOVA DE GIVRE DU FRIMAS (Keko, 17/11) : un insecte à portée, l'onde part — 8 points et gelé à tout ce qui est à moins
// de 38, rien au lointain — et laisse UNE plaque de verglas, grande (22), sous le vaisseau ; pas de traînée derrière lui
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const nova = { id: 'nova', cadence: 3, degats: 8, portee: 38, vitesse: 0, vie: 0, dispersion: 0, guide: false, nova: { rayon: 38, gel: { duree: 2, ralenti: 0.3 }, plaque: { rayon: 22, duree: 4, dps: 4, ralenti: 0.45 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [nova], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 30, 0), insecte(2, 0, -60), insecte(3, 200, 0))
  const ev: Evenement[] = []
  for (let i = 0; i < 30; i++) {
    w.vaisseau = { ...w.vaisseau, x: (i * 2), y: 0, vx: 120, vy: 0, cap: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier(`la nova frappe et gèle ce qui est autour (${pv[0].toFixed(1)} au proche, gelé : ${(w.ennemis[0].geleA ?? 0) > w.t}), rien au lointain, une seule plaque de verglas de 22 (${w.givres.map((g) => g.rayon).join(', ')})`, ev.filter((e) => e.type === 'nova').length === 1 && pv[0] >= 8 && (w.ennemis[0].geleA ?? 0) > w.t && pv[1] === 0 && pv[2] === 0 && w.givres.length === 1 && w.givres[0].rayon === 22 && w.givres[0].verglas === true)
}

// LA TRAÎNÉE DE POISON DU VER (Keko, 17/11) : semée derrière lui comme le givre, elle empoisonne — 7 par seconde — SANS
// geler ni ralentir
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const poison = { id: 'poison', cadence: 0.1, degats: 0, portee: 0, vitesse: 0, vie: 0, dispersion: 0, guide: false, givre: { ecart: 5, rayon: 8, duree: 4, dps: 7, ralenti: 1, poison: true } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [poison], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, -10, 0))
  const ev: Evenement[] = []
  for (let i = 0; i < 60; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
    ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  }
  // (immobile, il sème sa plaque sous lui : l'insecte à 10 y est, son rayon compris)
  const pris = 1000 - w.ennemis[0].pv
  verifier(`la traînée de poison empoisonne (${pris.toFixed(1)} en 1 s) sans geler (${ev.some((e) => e.type === 'gele') ? 'gelé' : 'pas de gel'})`, Math.abs(pris - 7) < 0.3 && !ev.some((e) => e.type === 'gele') && (w.ennemis[0].geleA ?? -1) < w.t && w.givres.every((g) => g.poison === true))
}

// LES ŒUFS DU VER (Keko, 18/11 : « il s'ouvre automatiquement après un délai ; il libère trois mini-vers qui poursuivent
// les ennemis et les mordent ») : immobile, il ne pond pas ; en mouvement il pond, deux à la fois au plus ; SANS INSECTE,
// L'ŒUF ÉCLOT QUAND MÊME à son heure, trois mini-vers en sortent ; ils poursuivent l'insecte, le rattrapent et le mordent
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const oeufs = { id: 'oeufs', cadence: 3, degats: 0, portee: 0, vitesse: 0, vie: 0, dispersion: 0, guide: false, ponte: { tous: 3, max: 2, eclosion: 2, nombre: 3, duree: 5, vitesse: 70, virage: 6, vue: 90, morsure: 2, cadence: 0.6 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [oeufs], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  for (let i = 0; i < 60; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const immobile = w.oeufs.length
  // (il file vers la droite, aucun insecte : 1,5 s — un œuf pondu, pas encore éclos)
  const ev: Evenement[] = []
  let x = 0
  const filer = (n: number): void => {
    for (let i = 0; i < n; i++) {
      x += 30 / 60
      w.vaisseau = { ...w.vaisseau, x, y: 0, vx: 30, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
  }
  filer(90)
  const avant = { oeufs: w.oeufs.length, vers: w.miniVers.length }
  filer(45)
  verifier(`immobile, il ne pond pas (${immobile}) ; il pond, et sans insecte l'œuf éclot à son heure : ${avant.oeufs} œuf et ${avant.vers} mini-ver à 1,5 s, puis ${w.miniVers.length} mini-vers`, immobile === 0 && avant.oeufs === 1 && avant.vers === 0 && w.miniVers.length === 3 && ev.some((e) => e.type === 'eclosion'))
  // (un insecte à 40 de l'œuf qui éclot : les trois mini-vers le rattrapent et le mordent ; au bout de leur vie, ils se dissolvent)
  const w2 = nouveauMonde(cfg, 3)
  w2.armesA[0] = 1e9
  w2.oeufs.push({ id: 77, arme: 0, x: 0, y: 0, cap: 0, pondu: -2 })
  w2.ennemis.push(insecte(1, 40, 0))
  const ev2: Evenement[] = []
  const pas = (n: number): void => {
    for (let i = 0; i < n; i++) {
      w2.vaisseau = { ...w2.vaisseau, x: 2000, y: 0, vx: 0, vy: 0, cap: 0 }
      ev2.push(...avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements)
    }
  }
  pas(60 * 3)
  const mordu = 1000 - (w2.ennemis.find((e) => e.id === 1)?.pv ?? 1000)
  pas(60 * 2 + 5)
  verifier(`les trois mini-vers le poursuivent et le mordent (${mordu} pris en 3 s), puis se dissolvent (${w2.miniVers.length} restent)`, mordu >= 12 && ev2.some((e) => e.type === 'morsureMiniVer') && w2.miniVers.length === 0 && ev2.filter((e) => e.type === 'miniVerFini').length === 3)
}

// L'ÉPINE D'OS DU VER (Keko, 18/11 : « un projectile assez important qui traverse tout » ; « qu'il traverse les ennemis
// sans les repousser ») : elle part sur l'insecte, TRAVERSE toute la file — chacun prend le coup, une fois —, un faible
// meurt au passage, et personne ne bouge ; au bout de sa course, elle disparaît
{
  const insecte = (id: number, x: number, y: number, pv = 1000) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const epine = { id: 'epine', cadence: 2.2, degats: 16, portee: 90, vitesse: 150, vie: 0.7, dispersion: 0, guide: false, epines: { largeur: 3 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [epine], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
  w.ennemis.push(insecte(1, 30, 0), insecte(2, 40, 0), insecte(3, 50, 0, 5), { ...insecte(4, 60, 0), grand: true }, insecte(5, 40, 30))
  const ev: Evenement[] = []
  for (let i = 0; i < 30; i++) ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  const de = (id: number) => w.ennemis.find((e) => e.id === id)
  verifier(`l'épine part sur le plus proche : ${w.brochettes.length} en vol`, w.brochettes.length === 1 && ev.some((e) => e.type === 'epines'))
  verifier(`elle traverse la file : ${[1, 2, 4].map((id) => 1000 - (de(id)?.pv ?? 0)).join(', ')} points, le faible mort (${de(3) === undefined}), le voisin hors ligne intact`, [1, 2, 4].every((id) => de(id)?.pv === 984) && de(3) === undefined && de(5)?.pv === 1000 && ev.filter((e) => e.type === 'transperce').length === 4)
  verifier(`personne n'est repoussé (${[1, 2, 4].map((id) => de(id)!.corps.x).join(', ')})`, de(1)!.corps.x === 30 && de(2)!.corps.x === 40 && de(4)!.corps.x === 60)
  for (let i = 0; i < 20; i++) ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  verifier(`au bout de sa course, elle disparaît`, w.brochettes.length === 0 && ev.some((e) => e.type === 'epineFinie'))
}

// L'HYPERCUBE DU TESSERACT (Keko, 18/11 : « lancé en cloche, il rebondit trois fois ; à chaque rebond, une petite zone
// de dégâts » ; « plus il rebondit, plus il grossit » ; « chaque lancer et chaque rebond font la même taille ; il tire dès
// qu'un ennemi est à portée du troisième rebond ») : le lancer et les rebonds font 50 chacun — contacts à 50, 100, 150 —,
// chaque contact frappe sa zone, de plus en plus large (12, 15,6, 20,3) ; au troisième, il s'éteint
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const hypercube = { id: 'hypercube', cadence: 1.6, degats: 8, portee: 150, vitesse: 0, vie: 0, dispersion: 0, guide: false, hypercube: { rebonds: 3, rayon: 12, vol: 0.5, bond: 50, croissance: 1.3 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [hypercube], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const lancer = (insectes: ReturnType<typeof insecte>[]) => {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(...insectes)
    const ev: Evenement[] = []
    for (let i = 0; i < 92; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    const pv = insectes.map((e) => 1000 - (w.ennemis.find((o) => o.id === e.id)?.pv ?? 1000))
    const contacts = ev.flatMap((e) => (e.type === 'rebondHypercube' ? [`${e.x.toFixed(0)}`] : []))
    const rayons = ev.flatMap((e) => (e.type === 'rebondHypercube' ? [e.rayon.toFixed(1)] : []))
    return { w, ev, pv, contacts, rayons }
  }
  // (un insecte sur chaque contact : à 50, 100, 150 ; un à côté du premier contact, hors de sa zone)
  const a = lancer([insecte(2, 50, 0), insecte(3, 100, 0), insecte(4, 150, 0), insecte(5, 50, -30)])
  verifier(`l'hypercube part une fois, touche le sol trois fois à intervalles égaux (à ${a.contacts.join(', ')}), de plus en plus large (${a.rayons.join(', ')}), et s'éteint`, a.ev.filter((e) => e.type === 'hypercube').length === 1 && a.contacts.join() === '50,100,150' && a.rayons.join() === '12.0,15.6,20.3' && a.ev.some((e) => e.type === 'hypercubeFini') && a.w.hypercubes.length === 0)
  verifier(`chaque contact frappe sa zone : ${a.pv.join(' / ')} (8 sur chaque contact ; rien à côté du premier)`, a.pv.join() === '8,8,8,0')
  // (… PLUS PRÈS QU'UN LANCER, IL LUI TOMBE DESSUS — Keko, 18/11 : un insecte collé à 20 ; les rebonds gardent leurs 50)
  const p2 = lancer([insecte(1, 20, 0), insecte(2, 70, 0), insecte(3, 120, 0)])
  verifier(`un insecte à 20, plus près qu'un lancer : le cube lui tombe dessus, puis rebondit de 50 (${p2.contacts.join(', ')}) — ${p2.pv.join(' / ')}`, p2.contacts.join() === '20,70,120' && p2.pv.join() === '8,8,8')
  const b = lancer([insecte(1, 145, 0)])
  verifier(`un insecte seul à 145, à portée du troisième contact : le lancer raccourcit pour que le troisième tombe sur lui (${b.contacts.join(', ')}) — ${b.pv[0]}`, b.contacts.join() === '45,95,145' && b.pv[0] === 8)
  // (… ET PLUS DE TROU ENTRE DEUX CONTACTS — Keko, 18/11 : « parfois je manque la cible » : à 70, il tombait entre la zone
  // du premier contact, à 50, et celle du deuxième, à 100)
  const t2 = lancer([insecte(1, 70, 0)])
  verifier(`un insecte seul à 70, entre deux contacts : le deuxième tombe sur lui (${t2.contacts.join(', ')}) — ${t2.pv[0]}`, t2.contacts.join() === '20,70,120' && t2.pv[0] === 8)
  // (DES INSECTES QUI CHARGENT, à leur vraie conduite — les insectes du vortex, le vaisseau loin du portail, une seconde
  // d'élan avant le lancer. EN LIGNE DROITE, Keko, 18/11 : le lancer vise là où chacun sera au contact qui peut
  // l'atteindre — un insecte qui chasse le vaisseau fonce vers lui, `ouSeraLInsecte` ; un par contact, et à chaque fois
  // le contact visé le frappe)
  for (const loin of [75, 125, 175]) {
    const cfg2 = { ...cfg, invasion: { ...VAISSEAU.invasion, active: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
    const w = nouveauMonde(cfg2, 3)
    w.ennemis.push({ ...insecte(1, 300 + loin * Math.cos(1), loin * Math.sin(1)), calmeA: undefined })
    w.armesA = [1]
    const ev: Evenement[] = []
    let vise = 0
    let frappe = false
    const caps: number[] = []
    for (let i = 0; i < 160; i++) {
      w.vaisseau = { ...w.vaisseau, x: 300, y: 0, vx: 0, vy: 0, cap: 0 }
      const avant = w.ennemis[0]?.pv ?? 0
      for (const e of avancerLeMonde(cfg2, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        ev.push(e)
        if (e.type === 'hypercube' && vise === 0) vise = w.hypercubes[0].vise
        if (e.type === 'rebondHypercube' && caps.length < 3) caps.push(Math.atan2(e.y, e.x - 300))
        if (e.type === 'rebondHypercube' && e.contact === vise && (w.ennemis[0]?.pv ?? 0) < avant) frappe = true
      }
    }
    verifier(`un insecte qui charge depuis ${loin} : le contact ${vise} le frappe (${frappe}), en ligne droite (caps ${caps.map((a) => a.toFixed(3)).join(', ')})`, vise > 0 && frappe && caps.length === 3 && Math.abs(caps[0] - caps[2]) < 1e-6 && Math.abs(caps[1] - caps[2]) < 1e-6)
  }
  const c2 = lancer([insecte(1, 160, 0)])
  verifier(`à 160, au-delà de son troisième rebond (150) : rien ne part`, c2.ev.every((e) => e.type !== 'hypercube'))
}

// LE DÉ DU DESTIN DU TESSERACT (Keko, 18/11 : « un dé de 1 à 6 qui tourne, puis s'abat sur un ennemi, dans une zone
// d'effet ; des dégâts plus ou moins importants en fonction du chiffre ») : il paraît au-dessus de l'insecte le plus
// proche, le suit, roule 0,9 s, tombe en 0,3 s ; tout insecte dans sa zone perd 4 × le chiffre, rien au-delà ; (… ET LA
// ZONE SUIT LE CHIFFRE — Keko, 18/11 : 22 sur un 4, 4 de plus ou de moins par point, de 10 à 30)
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const de = { id: 'de', cadence: 99, degats: 4, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, de: { roule: 0.9, chute: 0.3, rayon: 22, pas: 4 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [de], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const lancer = (graine: number, insectes: ReturnType<typeof insecte>[], file = 0) => {
    const w = nouveauMonde(cfg, graine)
    w.ennemis.push(...insectes)
    const ev: Evenement[] = []
    let ouEtait = 0
    for (let i = 0; i < 80; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      for (const e of w.ennemis) if (e.id !== 3) e.corps = { ...e.corps, y: e.corps.y + file / 60 }
      for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        ev.push(e)
        if (e.type === 'deImpact') ouEtait = w.ennemis.find((o) => o.id === 1)?.corps.y ?? 0
      }
    }
    const pv = insectes.map((e) => 1000 - (w.ennemis.find((o) => o.id === e.id)?.pv ?? 1000))
    const impact = ev.find((e) => e.type === 'deImpact') as Extract<Evenement, { type: 'deImpact' }> | undefined
    const paru = ev.find((e) => e.type === 'de') as Extract<Evenement, { type: 'de' }> | undefined
    return { ev, pv, impact, paru, ouEtait }
  }
  // (l'insecte visé à 60, qui file vers le bas à 30 par seconde avec son voisin à 15 de lui ; un troisième à 40 de lui, hors de la zone)
  const a = lancer(3, [insecte(1, 60, 0), insecte(2, 75, 0), insecte(3, 60, -40)], 30)
  const f = a.impact?.face ?? 0
  verifier(`le dé paraît une fois, sur l'insecte le plus proche, et s'abat 1,2 s après, là où il est (impact à y ${a.impact?.y.toFixed(1)}, lui à ${a.ouEtait.toFixed(1)}) : un ${f}, ${a.pv.join(' / ')} (${4 * f} à lui et à son voisin, rien au troisième)`, a.ev.filter((e) => e.type === 'de').length === 1 && a.paru?.x === 60 && a.impact !== undefined && a.impact.face === a.paru?.face && a.impact.y > 30 && Math.abs(a.impact.y - a.ouEtait) < 1 && f >= 1 && f <= 6 && a.impact.rayon === 22 + 4 * (f - 4) && a.pv[0] === 4 * f && a.pv[1] === 4 * f && a.pv[2] === 0)
  // (le chiffre : de 1 à 6, chacun à peu près une fois sur six, sur 600 lancers ; un second insecte à 25 du point de
  // chute — 20 de zone plus son rayon de 5 : il n'est pris que par une zone de 20 au moins, un 4, un 5 ou un 6)
  const faces = [0, 0, 0, 0, 0, 0]
  const zones = new Set<string>()
  let ecarts = 0
  for (let g = 1; g <= 600; g++) {
    const b = lancer(g, [insecte(1, 60, 0), insecte(2, 60, 25)])
    if (b.impact === undefined) continue
    faces[b.impact.face - 1]++
    zones.add(`${b.impact.face}:${b.impact.rayon}`)
    if (b.pv[0] !== 4 * b.impact.face || b.pv[1] !== (b.impact.face >= 4 ? 4 * b.impact.face : 0)) ecarts++
  }
  const zonesLues = [...zones].sort().map((z) => z.split(':')[1]).join(', ')
  verifier(`sur 600 lancers, chaque chiffre sort à peu près une fois sur six (${faces.join(' / ')}), frappe 4 fois son chiffre, sur une zone qui grandit avec lui (${zonesLues}) : l'insecte à 25 n'est pris qu'à partir d'un 4 (${ecarts} écart)`, faces.every((n) => n >= 70 && n <= 130) && faces.reduce((x, y) => x + y, 0) === 600 && zonesLues === '10, 14, 18, 22, 26, 30' && ecarts === 0)
  const c2 = lancer(3, [insecte(1, 130, 0)])
  verifier(`à 130, au-delà de sa portée (120) : rien ne paraît`, c2.ev.every((e) => e.type !== 'de'))
}

// LA COUPE DU TESSERACT (Keko, 18/11 : « je voudrais bien voir ce que ça donne ») : la tranche d'un cube qui traverse le
// plan en biais — un point, un triangle, un hexagone, le triangle retourné, un point ; elle frappe ce qu'elle couvre
// toutes les 0,25 s pendant ses 2 s
{
  const tranches = [0.3, 1, 1.5, 2, 2.7].map((h) => coupeDUnCube(h).length).join()
  const plus = Math.max(...[1, 2].flatMap((h) => coupeDUnCube(h).map((p) => Math.hypot(p.x, p.y))))
  verifier(`la tranche d'un cube par le plan perpendiculaire à sa diagonale : ${tranches} sommets à 0,3, 1, 1,5, 2 et 2,7 ; rien à 0 et à 3 ; au plus loin √(2/3) (${plus.toFixed(3)})`, tranches === '3,3,6,3,3' && coupeDUnCube(0).length === 0 && coupeDUnCube(3).length === 0 && Math.abs(plus - Math.sqrt(2 / 3)) < 1e-9)
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const coupe = { id: 'coupe', cadence: 99, degats: 3, portee: 100, vitesse: 0, vie: 0, dispersion: 0, guide: false, coupe: { duree: 2, rayon: 30, periode: 0.25, tour: 0.8, fin: 30 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [coupe], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const lancer = (insectes: ReturnType<typeof insecte>[]) => {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(...insectes)
    const ev: Evenement[] = []
    for (let i = 0; i < 140; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    return { w, ev, pv: insectes.map((e) => 1000 - (w.ennemis.find((o) => o.id === e.id)?.pv ?? 1000)) }
  }
  // (au cœur de la nuée : l'insecte qui a deux voisins tout près, sous le point final ; un quatrième à 15, dans la
  // tranche mais pas sous le point ; un cinquième à 55, au-delà de la tranche)
  const a = lancer([insecte(1, 60, 0), insecte(2, 62, 3), insecte(3, 58, -3), insecte(4, 75, 0), insecte(5, 115, 0)])
  const fin = a.ev.find((e) => e.type === 'coupeFinie') as Extract<Evenement, { type: 'coupeFinie' }> | undefined
  verifier(`une coupe paraît une fois, sur la nuée, frappe sept fois ce qu'elle couvre, puis son point final frappe ce qui est dessous (${a.pv.join(' / ')} : 21 + 30 aux trois sous le point, moins à celui à 15, rien à 55)`, a.ev.filter((e) => e.type === 'coupe').length === 1 && a.pv[0] === 51 && a.pv[1] === 51 && a.pv[2] === 51 && a.pv[3] > 0 && a.pv[3] < 30 && a.pv[4] === 0 && fin?.touches === 3 && a.w.coupes.length === 0)
  const b = lancer([insecte(1, 110, 0)])
  verifier(`à 110, au-delà de sa portée (100) : rien ne paraît`, b.ev.every((e) => e.type !== 'coupe'))
}

// LE CANON LASER DU CHASSEUR (Keko, 18/11 : « un tir qui touche systématiquement une cible : il ne faut pas qu'on loupe la
// cible ») : des insectes qui filent de côté et changent de sens — chaque trait tiré touche ; le même tir, non accroché, en
// manque
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const laser = { id: 'laser', cadence: 0.25, degats: 6, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, infaillible: true }
  const essai = (arme: typeof laser | Omit<typeof laser, 'infaillible'>) => {
    const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [arme], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1e6, vitesseMax: 0, poussee: 0 } }
    let tirs = 0
    let touches = 0
    for (const loin of [40, 80, 115]) {
      const w = nouveauMonde(cfg, 5)
      w.ennemis.push(insecte(1, loin, 0))
      for (let i = 0; i < 240; i++) {
        w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
        // (il file de côté à 90 par seconde, et fait demi-tour toutes les 0,4 s)
        const vy = (Math.floor(i / 24) % 2 === 0 ? 1 : -1) * 90
        w.ennemis[0].corps = { ...w.ennemis[0].corps, vy, y: w.ennemis[0].corps.y + vy / 60 }
        for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
          if (e.type === 'obus') tirs++
          if (e.type === 'ennemiTouche') touches++
        }
      }
      tirs -= w.obus.length
    }
    return { tirs, touches }
  }
  const a = essai(laser)
  const { infaillible: _, ...nonAccroche } = laser
  const b = essai(nonAccroche)
  verifier(`le canon laser ne manque pas un insecte qui file de côté et change de sens : ${a.touches} touches sur ${a.tirs} traits arrivés (non accroché : ${b.touches} sur ${b.tirs})`, a.tirs > 20 && a.touches === a.tirs && b.touches < b.tirs)
  // (… ET LA MITRAILLEUSE DU CHASSEUR, plus lente que lui, accrochée pareil — Keko, 18/11)
  const c = essai({ ...laser, id: 'mitraille', cadence: 0.18, degats: 1.2, portee: 100, vitesse: 300, vie: 0.7 })
  verifier(`la mitrailleuse du Chasseur non plus : ${c.touches} touches sur ${c.tirs} balles arrivées`, c.tirs > 20 && c.touches === c.tirs)
}

// LE VIRAGE (Keko, 18/11 : la maniabilité devient l'agilité — « un vaisseau lourd sera peu maniable, un léger tournera
// sec ») : lancé vers la droite, le manche vers le haut, un vaisseau agile a viré bien plus loin qu'un lourd en 0,3 s, sans
// perdre son élan ; sans virage, rien ne change
{
  const lance = (virage: number) => {
    const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, virage }
    const w = nouveauMonde(cfg, 3)
    w.vaisseau = { ...w.vaisseau, x: 300, y: 0, vx: 100, vy: 0, cap: 0 }
    for (let i = 0; i < 18; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: -1 })
    return { angle: (Math.atan2(-w.vaisseau.vy, w.vaisseau.vx) * 180) / Math.PI, vitesse: Math.hypot(w.vaisseau.vx, w.vaisseau.vy) }
  }
  const sans = lance(0)
  const lourd = lance(1.6)
  const agile = lance(3.6)
  verifier(`le virage : lancé à droite, le manche vers le haut, en 0,3 s il a tourné de ${sans.angle.toFixed(0)}° sans virage, ${lourd.angle.toFixed(0)}° lourd, ${agile.angle.toFixed(0)}° agile — vitesse gardée (${agile.vitesse.toFixed(0)})`, agile.angle > lourd.angle + 10 && lourd.angle > sans.angle + 5 && agile.vitesse >= sans.vitesse - 1)
}

// UN RAYON ANNONCÉ VA AU BOUT (Keko, 18/11 : « le bruit du rayon se lance, mais pas le rayon ») : un insecte à portée qui
// meurt juste avant la fin de la recharge — le son est déjà parti —, le rayon part quand même, vers là où il était
{
  const arme = { ...pieceDe('arme-rayon')!.arme!, place: 0 }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [arme], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push({ id: 1, corps: { ...nouveauVaisseau(), x: 340, y: 0 }, pv: 1000, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  w.armesA = [0.3]
  let part = false
  for (let i = 0; i < 60; i++) {
    w.vaisseau = { ...w.vaisseau, x: 300, y: 0, vx: 0, vy: 0 }
    if (i === 15) w.ennemis = []
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'balayage') part = true
  }
  verifier(`un insecte à portée meurt 0,05 s avant la fin de la recharge du rayon : il part quand même (${part})`, part)
}

// LA MÉTÉORE D'ARCANE DU PULSAR : elle tombe sur l'insecte le plus proche, son point de chute LE SUIT pendant la chute
// (il file de côté, elle ne le manque pas) ; à l'impact, ELLE NE FRAPPE QUE LUI : son voisin tout près, rien
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const meteore = { id: 'meteore', cadence: 99, degats: 18, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, meteore: { chute: 0.6 } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [meteore], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  w.ennemis.push(insecte(1, 60, 0), insecte(2, 68, 0), insecte(3, 60, -60))
  const ev: Evenement[] = []
  let impact: { x: number; y: number } | null = null
  let ouEtait = 0
  for (let i = 0; i < 60; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
    // (les deux premiers filent vers le bas, à 50 par seconde)
    for (const e of w.ennemis) if (e.id !== 3) e.corps = { ...e.corps, y: e.corps.y + 50 / 60 }
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      ev.push(e)
      if (e.type === 'meteoreImpact') (impact = { x: e.x, y: e.y }), (ouEtait = w.ennemis.find((o) => o.id === 1)?.corps.y ?? 0)
    }
  }
  const pv = w.ennemis.map((e) => 1000 - e.pv)
  verifier(`la météore tombe une fois, sur l'insecte qui file (impact à ${impact === null ? '—' : `${impact.x.toFixed(0)}, ${impact.y.toFixed(1)}`}, lui à y ${ouEtait.toFixed(1)}) : ${pv.join(' / ')} (18 à lui seul, 0 à son voisin et au lointain)`, ev.filter((e) => e.type === 'meteoreImpact').length === 1 && impact !== null && impact.y > 25 && Math.abs(impact.y - ouEtait) < 1.5 && pv[0] === 18 && pv[1] === 0 && pv[2] === 0)
}

// LA COQUE QUI SE RÉGÉNÈRE (l'Essaim, Keko, 17/11) : en permanence, sans attendre, jusqu'au plein et pas au-delà
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, regeneration: 0.1 } // (10 % d'une coque de 5 : un demi-point par seconde)
  const mr = nouveauMonde()
  mr.coque = 2
  mr.toucheA = mr.t
  for (let i = 0; i < 60; i++) avancerLeMonde(c, mr, 1 / 60, { x: 0, y: 0 })
  const apresUneSeconde = mr.coque
  for (let i = 0; i < 60 * 20; i++) avancerLeMonde(c, mr, 1 / 60, { x: 0, y: 0 })
  verifier('la coque se régénère tout de suite, de son régime, et s’arrête au plein', Math.abs(apresUneSeconde - 2.5) < 0.02 && mr.coque === c.coque)
  const sans = nouveauMonde()
  sans.coque = 2
  for (let i = 0; i < 120; i++) avancerLeMonde({ ...c, regeneration: 0 }, sans, 1 / 60, { x: 0, y: 0 })
  verifier('sans régénération, elle ne bouge pas', sans.coque === 2)
}

// LES PLAQUES DE BLINDAGE (les humains, Keko, 17/11) : trois plaques, les trois premiers coups, quels qu'ils soient
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, coque: 6, plaques: 3 }
  const mp = nouveauMonde(c)
  // (chaque coup un peu après le précédent : passé l'invulnérabilité qui suit un coup)
  const coup = (d: number): Evenement[] => {
    mp.t += c.invulnerabilite + 0.01
    const ev: Evenement[] = []
    encaisser(c, mp, 0, 0, d, ev)
    return ev
  }
  const e1 = coup(4)
  verifier('la première plaque prend tout le premier coup, même gros : la coque est intacte', mp.coque === 6 && !mp.plaques[0] && mp.plaques[1] && e1.some((e) => e.type === 'plaque'))
  coup(1)
  coup(5)
  verifier('les deux suivantes prennent les deux coups suivants, petits ou gros', mp.coque === 6 && mp.plaques.every((x) => !x))
  coup(1)
  verifier('les plaques cassées, la coque est touchée', mp.coque === 5)
  const morte = coup(9)
  verifier('et percée', mp.coque === 0 && morte.some((e) => e.type === 'perdu'))
}

// L'INVULNÉRABILITÉ APRÈS UN COUP (Keko, 17/11) : un insecte qui touche donnait deux coups dans la même image
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, coque: 6, plaques: 3 }
  const mi = nouveauMonde(c)
  const ev: Evenement[] = []
  encaisser(c, mi, 0, 0, 1, ev)
  encaisser(c, mi, 0, 0, 1, ev)
  verifier('deux coups dans le même instant : la plaque prend le premier, le second ne compte pas — la barre est intacte', mi.coque === 6 && !mi.plaques[0] && mi.plaques[1] && ev.filter((e) => e.type === 'plaque').length === 1 && !ev.some((e) => e.type === 'touche'))
  mi.t += c.invulnerabilite * 0.5
  encaisser(c, mi, 0, 0, 1, ev)
  verifier('pendant l’invulnérabilité, rien ne passe', mi.coque === 6)
  mi.t += c.invulnerabilite
  encaisser(c, mi, 0, 0, 1, ev)
  verifier('passée, le coup suivant compte (la plaque suivante le prend)', mi.coque === 6 && !mi.plaques[1] && mi.plaques[2])
}

// LE BOUCLIER N'A PAS DE RÉPIT (Keko, 19/11 : « touché plusieurs fois d'affilée, il encaisse tous les dégâts ; l'invincibilité
// ne concerne que le blindage »)
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, coque: 6, bouclier: { points: 5, delai: 3, regain: 2.5 } }
  const mb = nouveauMonde(c)
  const ev: Evenement[] = []
  encaisser(c, mb, 0, 0, 1, ev)
  encaisser(c, mb, 0, 0, 1, ev)
  encaisser(c, mb, 0, 0, 1, ev)
  verifier('trois coups dans le même instant sur le bouclier : il les prend tous (5 → 2), sans invincibilité ni clignotement', Math.abs(mb.bouclier - 2) < 1e-9 && mb.coque === 6 && mb.intouchableJusque < mb.t)
  encaisser(c, mb, 0, 0, 3, ev)
  verifier('le coup qui le perce passe à la coque (2 de bouclier, 1 de coque) — et ouvre l’invincibilité', mb.bouclier === 0 && mb.coque === 5 && mb.intouchableJusque > mb.t)
  encaisser(c, mb, 0, 0, 1, ev)
  verifier('pendant elle, la coque ne prend rien', mb.coque === 5)
}

// LA CORRUPTION (les Innommés, Keko, 17/11) : le coup corrompt, la corruption ronge, l'insecte abattu la purge
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, coque: 5, corruption: { ronge: 0.5, purge: 0.5 } }
  const mc = nouveauMonde(c)
  const ev: Evenement[] = []
  encaisser(c, mc, 0, 0, 2, ev)
  verifier('un coup ne vide pas la coque : il la corrompt', mc.coque === 5 && mc.corruption === 2 && ev.some((e) => e.type === 'corrompu'))
  for (let i = 0; i < 60; i++) avancerLeMonde(c, mc, 1 / 60, { x: 0, y: 0 })
  verifier('la corruption ronge la coque d’un demi-point par seconde', Math.abs(mc.coque - 4.5) < 0.02 && Math.abs(mc.corruption - 1.5) < 0.02)
  const avant = mc.corruption
  const pe: Evenement[] = []
  purger(c, mc, 0, 0, pe)
  verifier('un insecte abattu purge un demi-point, rendu sain', Math.abs(mc.corruption - (avant - 0.5)) < 1e-9 && Math.abs(mc.coque - 4.5) < 0.02 && pe.some((e) => e.type === 'purge'))
  const md = nouveauMonde(c)
  md.t += 5
  encaisser(c, md, 0, 0, 7, [])
  verifier('la coque toute corrompue, ce qui dépasse passe tout droit', md.corruption === md.coque && md.coque === 3)
  for (let i = 0; i < 60 * 8 && md.phase === 'vol'; i++) avancerLeMonde(c, md, 1 / 60, { x: 0, y: 0 })
  verifier('toute rongée, la partie est perdue', md.phase === 'perdu' && md.coque === 0)
}

// LE FRIMAS SANS PERSONNE AUTOUR (Keko, 19/11 : « lancer les tempêtes de givre, la nova de givre, même quand il n'y a pas
// d'ennemis ; et doubler le nombre d'éclats de glace ») : la nova et le blizzard partent à leur cadence dans le vide (le
// blizzard droit devant le nez) ; ses éclats sont seize
{
  const nova = { ...pieceDe('arme-nova')!.arme!, place: 0 }
  const tornade = { ...pieceDe('arme-tornade')!.arme!, place: 1 }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [nova, tornade], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 } }
  const w = nouveauMonde(cfg, 5)
  w.vaisseau.cap = Math.PI / 2
  const ev: Evenement[] = []
  for (let i = 0; i < 60 * 7; i++) ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
  const novas = ev.filter((e) => e.type === 'nova').length
  const tornades = ev.filter((e) => e.type === 'tornade').length
  verifier(`sans insecte, la nova part à sa cadence (${novas} en 7 s) et le blizzard aussi (${tornades}), droit devant le nez`, w.ennemis.length === 0 && novas >= 2 && tornades >= 1 && w.tornades.every((tn) => Math.abs(Math.atan2(tn.vy, tn.vx) - Math.PI / 2) < 1e-6))
}
// LA NOVA, UNE ONDE QUI S'OUVRE (Keko, 19/11 : « le cercle touche visuellement les ennemis, mais ils ne subissent pas de
// dégâts ; agrandis la nova pour qu'elle matche sa pleine distance visuelle ») : sa portée est 48 (56 d'abord, réduite le 20/11) ; son front s'ouvre en
// 0,35 s et frappe chaque insecte une fois quand il l'atteint — celui qui y entre en chemin aussi —, rien au-delà
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const nova = { ...pieceDe('arme-nova')!.arme!, place: 0 }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [nova], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 3)
  // (l'un au bord de la portée ; l'autre au-delà ; le troisième, loin au départ, est porté dans l'onde après 0,1 s)
  w.ennemis.push(insecte(1, 47, 0), insecte(2, 0, 56), insecte(3, -90, 0))
  const touches = new Map<number, number>()
  for (let i = 0; i < 40; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    if (i === 6) w.ennemis[2].corps = { ...w.ennemis[2].corps, x: -34, y: 0 }
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiTouche') touches.set(e.id, (touches.get(e.id) ?? 0) + 1)
  }
  verifier(`l'onde frappe au bord de sa portée (48) une fois, celui qui y entre en chemin aussi, rien au-delà (${[1, 2, 3].map((id) => touches.get(id) ?? 0).join(', ')})`, nova.nova?.rayon === 48 && touches.get(1) === 1 && !touches.has(2) && touches.get(3) === 1 && w.novas.length === 0)
}
// LA PLAQUE DE LA NOVA A SA TAILLE (Keko, 19/11 : « que la zone qu'on laisse après la nova ait la même taille que la nova
// prend au moment de l'explosion »)
verifier('la plaque de verglas de la nova est aussi grande que la nova', pieceDe('arme-nova')!.arme!.nova!.plaque.rayon === pieceDe('arme-nova')!.arme!.nova!.rayon)
// LES ÉCHARDES DE GIVRE DU FRIMAS (Keko, 19/11 : « elles se matérialisent autour du vaisseau, jusqu'à 5 ; dès qu'il passe
// à portée d'un ennemi, elles foncent, chacune à son tour, très rapidement, vers les ennemis aux alentours ; elles gèlent ;
// une portée comme le canon du chasseur ») : sans insecte, elles se forment, cinq au plus ; un insecte à 110, toutes
// partent en un tiers de seconde, chacune le touche et le gèle ; un insecte à 160, aucune ne part
{
  const insecte = (id: number, x: number, y: number) => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1000, fait: 'marche' as const, roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const eclats = { ...pieceDe('arme-eclats')!.arme!, place: 0 }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, armes: [eclats], ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, pv: 1000, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(cfg, 4)
  const pas = (n: number): Evenement[] => {
    const ev: Evenement[] = []
    for (let i = 0; i < n; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      ev.push(...avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    return ev
  }
  pas(60 * 5)
  verifier(`sans insecte, elles se forment autour du vaisseau, cinq au plus (${w.echardes.length})`, w.echardes.length === 5 && w.obus.length === 0)
  w.ennemis.push(insecte(1, 160, 0))
  const loin = pas(30)
  verifier('un insecte à 160 (au-delà de 120) : aucune ne part', !loin.some((e) => e.type === 'echarde') && w.echardes.length === 5)
  w.ennemis[0].corps = { ...w.ennemis[0].corps, x: 110, y: 0 }
  // (la dernière part à 0,28 s, et file 110 à 320 : 0,8 s suffit)
  const ev = pas(48)
  const parties = ev.filter((e) => e.type === 'echarde').length
  const touches = ev.filter((e) => e.type === 'ennemiTouche').length
  verifier(`un insecte à 110 : les cinq partent l'une après l'autre en 0,3 s (${parties}), le touchent (${touches}) et le gèlent`, parties === 5 && touches === 5 && (w.ennemis[0].geleA ?? 0) > w.t && w.ennemis[0].pv === 1000 - 5 * eclats.degats)
}

// LE DÉPHASAGE (les Yhg'tharr, Keko, 20/11) : le coup est annulé ; sans chance, rien. PLUS D'INVINCIBILITÉ (Keko, 24/11) :
// le coup qui suit, à l'instant, porte ; et il ne traverse plus les roches
{
  // (mille points : presque sûr — un point est un tirage à 1 %)
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, coque: 5, dephasage: { chance: 10, duree: 0.3 } }
  const md = nouveauMonde(c)
  const ev: Evenement[] = []
  encaisser(c, md, 0, 0, 2, ev)
  verifier('un coup esquivé : la coque ne baisse pas, le déphasage se montre', md.coque === 5 && ev.some((e) => e.type === 'dephase') && !ev.some((e) => e.type === 'touche'))
  md.t += 0.05
  encaisser({ ...c, dephasage: { chance: 0, duree: 0.3 } }, md, 0, 0, 2, [])
  verifier('le coup suivant, à l\'instant, porte : plus d\'invincibilité', md.coque === 3)
  // (déphasé, il ne traverse plus une roche : elle l'arrête comme sans déphasage)
  const champ = { ...VAISSEAU.champ, densite: 1 }
  const roche = asteroidesAutour({ ...c, champ }, 200, 0, 400).find((a) => a.rayon >= 6 && Math.hypot(a.x, a.y) > 60)
  if (roche !== undefined) {
    const traverse = (dephase: boolean): number => {
      const cc: ConfigVaisseau = { ...c, champ }
      const w = nouveauMonde(cc)
      const an = Math.atan2(roche.y, roche.x)
      w.vaisseau = { ...w.vaisseau, x: roche.x - Math.cos(an) * (roche.rayon + 14), y: roche.y - Math.sin(an) * (roche.rayon + 14), vx: Math.cos(an) * 60, vy: Math.sin(an) * 60, cap: an }
      if (dephase) w.dephaseJusque = 1e9
      let plusPres = Infinity
      for (let i = 0; i < 40; i++) {
        avancerLeMonde(cc, w, 1 / 60, { x: Math.cos(an), y: Math.sin(an) })
        plusPres = Math.min(plusPres, Math.hypot(w.vaisseau.x - roche.x, w.vaisseau.y - roche.y))
      }
      return plusPres
    }
    const sans = traverse(false)
    const avec = traverse(true)
    verifier(`déphasé, il ne traverse plus la roche (au plus près : ${avec.toFixed(1)} du centre, ${sans.toFixed(1)} sans déphasage, la roche fait ${roche.rayon.toFixed(1)})`, avec >= roche.rayon && sans >= roche.rayon)
  } else verifier('une roche pour le test du déphasage', false)
  // (sans chance, jamais)
  const c0: ConfigVaisseau = { ...c, dephasage: { chance: 0, duree: 1.5 } }
  const m0 = nouveauMonde(c0)
  const e0: Evenement[] = []
  encaisser(c0, m0, 0, 0, 2, e0)
  verifier('sans chance de déphasage, le coup porte', m0.coque === 3 && !e0.some((e) => e.type === 'dephase'))
  // (15 points — Keko, 30/11 : chaque point un tirage à 1 %, comme le critique — : 1 − 0,99¹⁵, 13,97 %, sur 2 000 coups)
  const c15: ConfigVaisseau = { ...c, coque: 1e9, dephasage: { chance: 0.15, duree: 0 }, invulnerabilite: 0 }
  const m15 = nouveauMonde(c15)
  let esquives = 0
  for (let i = 0; i < 2000; i++) {
    const e: Evenement[] = []
    m15.t += 0.01
    encaisser(c15, m15, 0, 0, 1, e)
    if (e.some((x) => x.type === 'dephase')) esquives++
  }
  // (… et 100 points ne font pas 100 % : 63 %)
  const c100: ConfigVaisseau = { ...c15, dephasage: { chance: 1, duree: 0 } }
  const m100 = nouveauMonde(c100)
  let esquives100 = 0
  for (let i = 0; i < 2000; i++) {
    const e: Evenement[] = []
    m100.t += 0.01
    encaisser(c100, m100, 0, 0, 1, e)
    if (e.some((x) => x.type === 'dephase')) esquives100++
  }
  verifier(`le déphasage, un tirage à 1 % par point : 15 points, ${esquives} esquives sur 2 000 coups (279 attendues) ; 100 points, ${esquives100} (1 264 attendues, pas 2 000)`, esquives > 230 && esquives < 330 && esquives100 > 1180 && esquives100 < 1350)
}

// LES VAGUES SE SERRENT (Keko, 20/11 : « augmente progressivement le nombre d'ennemis qui spawnent par vague ») : chaque
// vague naît dans le temps de la première, ses insectes d'autant plus serrés qu'elle est grosse
{
  const cv = (n: number): number => cadenceDeLaVague(VAISSEAU, n)
  verifier(`le pas des naissances : ${[1, 2, 5, 20, 40].map((n) => cv(n).toFixed(2)).join(' / ')} s aux vagues 1, 2, 5, 20, 40`, Math.abs(cv(1) - 2.2) < 1e-9 && Math.abs(cv(2) - 1.32) < 1e-9 && Math.abs(cv(5) - 6.6 / 11) < 1e-9 && cv(40) === VAISSEAU.invasion.cadenceMin)
  // (dans le monde : la troisième vague, huit insectes, naît en 6,6 s)
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, invasion: { ...VAISSEAU.invasion, active: true, premiere: 0 }, ennemi: { ...VAISSEAU.ennemi, vitesseMax: 0, poussee: 0 } }
  const w = nouveauMonde(c, 5)
  w.vaisseau = { ...w.vaisseau, x: 5000, y: 0 }
  const nes: number[] = []
  for (let i = 0; i < 60 * 60 && nes.length === 0; i++) {
    for (const e of avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'vague' && e.numero === 3) nes.push(w.t)
    // (les vagues d'avant : abattues aussitôt nées, pour que la suivante vienne)
    for (const e of w.ennemis) e.pv = 0
  }
  const debut = nes[0]
  let derniere = debut
  let compte = 1
  for (let i = 0; i < 60 * 12; i++) {
    const n0 = w.ennemis.length
    avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 })
    if (w.ennemis.length > n0) {
      compte += w.ennemis.length - n0
      derniere = w.t
    }
  }
  verifier(`la troisième vague : ${compte} insectes nés en ${(derniere - debut).toFixed(2)} s (8 en 6,6 s)`, compte === 8 && Math.abs(derniere - debut - 6.6) < 0.05)
}

// UNE PÉPITE AIMANTÉE FINIT TOUJOURS À BORD (Keko, 20/11 : « j'aimante une pépite et si je m'éloigne trop vite, je la
// perds ») : prise par l'aimant, puis le vaisseau qui fuit à 200 — elle le rattrape
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, premiere: 1e9 } }
  const w = nouveauMonde(c, 4)
  w.vaisseau = { ...w.vaisseau, x: 1000, y: 0, vx: 0, vy: 0 }
  w.pepites.push({ id: 1, x: 1000 + c.forage.aimant - 2, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer' })
  avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 })
  const prise = w.pepites[0]?.aimanteeA !== undefined
  let aBord = -1
  for (let i = 0; i < 60 * 6 && aBord < 0; i++) {
    // (il fuit tout droit à 200, plus vite qu'aucun vaisseau)
    w.vaisseau = { ...w.vaisseau, x: w.vaisseau.x - 200 / 60, vx: -200, vy: 0 }
    avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 })
    if (w.pepites.length === 0) aBord = w.t
  }
  verifier(`une pépite aimantée rattrape un vaisseau qui fuit à 200 (à bord en ${aBord.toFixed(2)} s)`, prise && aBord > 0 && aBord < 3 && w.invasion.xp === 1)
}

// LES INSECTES NE S'EMPILENT PAS (Keko, 20/11) : douze insectes qui poursuivent un vaisseau tournant en rond, dix
// secondes — jamais deux plus proches que leurs deux rayons (à un demi-pixel près)
{
  const c: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, invasion: { ...VAISSEAU.invasion, active: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 1e6, poussee: 90, vitesseMax: 40, rayon: 5, armes: [] } }
  const w = nouveauMonde(c, 6)
  for (let k = 0; k < 12; k++) w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: 400 + (k % 4) * 3, y: Math.floor(k / 4) * 3 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  let pire = Infinity
  for (let i = 0; i < 600; i++) {
    const an = (i / 60) * 0.75
    w.vaisseau = { ...w.vaisseau, x: 400 + Math.cos(an) * 60, y: Math.sin(an) * 60, vx: -Math.sin(an) * 45, vy: Math.cos(an) * 45 }
    w.intouchableJusque = Infinity
    avancerLeMonde(c, w, 1 / 60, { x: 0, y: 0 })
    if (i > 30)
      for (const a of w.ennemis) for (const b of w.ennemis) if (a.id < b.id) pire = Math.min(pire, Math.hypot(a.corps.x - b.corps.x, a.corps.y - b.corps.y))
  }
  verifier(`douze insectes qui poursuivent un vaisseau en rond ne s'empilent pas (au plus près : ${pire.toFixed(1)}, leurs rayons font 10)`, pire >= 9.5)
}

// LA VIE DU VAISSEAU FOIS CINQUANTE (Keko, 20/11 : « 9 points de vie, c'est beaucoup trop faible ») : le blindage, le
// bouclier et tout ce qui frappe le vaisseau suivent — une morsure prend autant de la barre qu'avant
{
  const c = vieMultipliee({ ...VAISSEAU, coque: 9, bouclier: { points: 3, delai: 4, regain: 0.5 } }, 50)
  verifier(`la vie fois 50 : blindage ${c.coque}, bouclier ${c.bouclier.points} (recharge ${c.bouclier.regain} par seconde), morsure ${c.invasion.morsure}, unité ${c.uniteDeVie}`, c.coque === 450 && c.bouclier.points === 150 && c.bouclier.regain === 25 && c.invasion.morsure === 50 && c.uniteDeVie === 50)
  const w = nouveauMonde({ ...c, bouclier: { ...c.bouclier, points: 0 } })
  encaisser({ ...c, bouclier: { ...c.bouclier, points: 0 } }, w, 0, 0, c.invasion.morsure, [])
  verifier(`une morsure prend la même part de la barre : ${w.coque} sur 450 (8 sur 9 avant)`, w.coque === 400)
}

// LES ROCHES QUI DÉRIVENT (Keko, 20/11) : elles traversent le champ, les armes visent les insectes d'abord, elles
// rendent beaucoup de pépites, et elles heurtent le vaisseau
{
  const roche = (id: number, x: number, y: number, vx: number, vy: number, pv: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y, vx, vy }, pv, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 })
  const base = { ...VAISSEAU, coque: 1e6, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9 } }
  // (elles naissent à leur heure, traversent tout droit, trois au plus, et s'en vont)
  {
    const cfg = { ...base, derive: { ...VAISSEAU.derive, active: true, premier: 0.5, tousMin: 1, tousMax: 1, max: 3 } }
    const w = nouveauMonde(cfg, 5)
    w.vaisseau = { ...w.vaisseau, x: 3000, y: 3000 }
    let auPlus = 0
    let droites = true
    const vus = new Set<number>()
    for (let i = 0; i < 60 * 40; i++) {
      const avant = new Map(w.ennemis.map((e) => [e.id, { vx: e.corps.vx, vy: e.corps.vy }]))
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      w.vaisseau = { ...w.vaisseau, x: 3000, y: 3000, vx: 0, vy: 0 }
      for (const e of w.ennemis) {
        vus.add(e.id)
        const a = avant.get(e.id)
        if (a !== undefined && (a.vx !== e.corps.vx || a.vy !== e.corps.vy)) droites = false
      }
      auPlus = Math.max(auPlus, w.ennemis.length)
    }
    verifier(`les roches dérivent : ${vus.size} passées en 40 s, trois au plus à la fois, chacune tout droit, et elles s’en vont`, auPlus === 3 && vus.size > 3 && droites && w.ennemis.every((e) => e.asteroide !== undefined))
  }
  // (les armes visent l'insecte à portée, pas la roche ; verrouillée, la roche ; seule, la roche)
  {
    const canon = { id: 'canon', cadence: 0.3, degats: 10, portee: 120, vitesse: 400, vie: 1, dispersion: 0, guide: false, infaillible: true }
    const cfg = { ...base, armes: [canon] }
    const w = nouveauMonde(cfg, 5)
    const r = roche(1, 40, 200, 0, 0, 500)
    const ins = insecte(2, -40, 200)
    w.ennemis.push(r, ins)
    const tenir = (secondes: number): void => {
      for (let i = 0; i < 60 * secondes; i++) {
        w.vaisseau = { ...w.vaisseau, x: 0, y: 200, vx: 0, vy: 0 }
        for (const e of w.ennemis) e.corps = { ...e.corps, x: e.id === 1 ? 40 : -40, y: 200, vx: 0, vy: 0 }
        avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      }
    }
    tenir(2)
    const avecInsecte = 500 - r.pv
    const insecteTouche = 1e6 - ins.pv
    verrouiller(w, 1)
    tenir(1)
    const verrouillee = 500 - r.pv - avecInsecte
    w.verrou = null
    w.ennemis = w.ennemis.filter((e) => e.id !== 2)
    const pv0 = r.pv
    tenir(1)
    const seule = pv0 - r.pv
    verifier(`l’insecte d’abord : un insecte à portée, la roche n’est pas visée (${avecInsecte} contre ${insecteTouche}) ; verrouillée, elle l’est (${verrouillee}) ; seule, aussi (${seule})`, avecInsecte === 0 && insecteTouche > 0 && verrouillee > 0 && seule > 0)
  }
  // (… MAIS LE TIR NE LA TRAVERSE PAS — Keko, 20/11 : visant l'insecte qui est derrière elle, il s'écrase sur elle)
  {
    const canon = { id: 'canon', cadence: 0.3, degats: 10, portee: 120, vitesse: 400, vie: 1, dispersion: 0, guide: false, infaillible: true }
    const cfg = { ...base, armes: [canon] }
    const w = nouveauMonde(cfg, 5)
    const r = roche(1, 40, 200, 0, 0, 500)
    const ins = insecte(2, 90, 200)
    w.ennemis.push(r, ins)
    for (let i = 0; i < 60 * 2; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 200, vx: 0, vy: 0 }
      for (const e of w.ennemis) e.corps = { ...e.corps, x: e.id === 1 ? 40 : 90, y: 200, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    verifier(`le tir ne traverse pas la roche : visant l’insecte derrière elle, il la frappe (${500 - r.pv}) et l’épargne (${1e6 - ins.pv}) ; elle reste dans le champ`, r.pv < 500 && ins.pv === 1e6 && w.ennemis.includes(r))
  }
  // (abattue, elle éclate et rend une pépite par 60 points — un insecte, une par 120)
  {
    const canon = { id: 'canon', cadence: 0.3, degats: 10, portee: 120, vitesse: 400, vie: 1, dispersion: 0, guide: false, infaillible: true }
    const cfg = { ...base, armes: [canon], forage: { ...VAISSEAU.forage, aimant: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.ennemis.push(roche(1, 80, 200, 0, 0, 5))
    let eclat = false
    let pepites = 0
    for (let i = 0; i < 60 * 2 && !eclat; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 200, vx: 0, vy: 0 }
      const ev = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
      if (ev.some((e) => e.type === 'eclat')) (eclat = true), (pepites = valeurDes(w.pepites))
    }
    verifier(`abattue, la roche éclate et rend ${pepites} points de pépites (500 points : un par 60) — un insecte de 120 points en rend une`, eclat && pepites === Math.round(500 / 60))
  }
  // (elle heurte le vaisseau : il rebondit et perd `choc` unités de vie, une fois ; elle ne dévie pas)
  {
    const cfg = { ...base, coque: 5 }
    const w = nouveauMonde(cfg, 5)
    w.vaisseau = { ...w.vaisseau, x: 0, y: 200 }
    const r = roche(1, 60, 200, -40, 0, 500)
    w.ennemis.push(r)
    for (let i = 0; i < 60 * 2; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    verifier(`une roche qui dérive heurte le vaisseau : ${5 - w.coque} points de coque perdus (deux), il est repoussé, elle garde sa course`, w.coque === 5 - VAISSEAU.derive.choc && r.corps.vx === -40 && w.vaisseau.x < -10)
  }
}

// SANS PORTAIL (Keko, 20/11 : « on est vraiment sur un Vampire Survivors-like ») : les insectes naissent hors de vue
// AUTOUR DU VAISSEAU et foncent sur lui ; ils évitent les roches qui dérivent, et s'ils en heurtent une, tous deux en
// souffrent ; les roches traversent le champ autour de lui
{
  const roche = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const base = { ...VAISSEAU, coque: 1e6, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0.1 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  // (ils naissent sur le cercle de naissance autour du vaisseau, loin du centre du monde, et le chassent aussitôt)
  {
    const w = nouveauMonde(base, 5)
    w.vaisseau = { ...w.vaisseau, x: 2000, y: -1500 }
    const nes: { d: number; fait: string }[] = []
    for (let i = 0; i < 60 * 3; i++) {
      for (const e of avancerLeMonde(base, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiApparait') {
        const en = w.ennemis.find((x) => x.id === e.id)!
        nes.push({ d: Math.hypot(e.x - w.vaisseau.x, e.y - w.vaisseau.y), fait: en.fait })
      }
      w.vaisseau = { ...w.vaisseau, x: 2000, y: -1500, vx: 0, vy: 0 }
    }
    const d0 = w.ennemis.length > 0 ? Math.min(...w.ennemis.map((e) => Math.hypot(e.corps.x - 2000, e.corps.y + 1500))) : 0
    for (let i = 0; i < 60 * 4; i++) {
      avancerLeMonde(base, w, 1 / 60, { x: 0, y: 0 })
      w.vaisseau = { ...w.vaisseau, x: 2000, y: -1500, vx: 0, vy: 0 }
    }
    const d1 = Math.min(...w.ennemis.map((e) => Math.hypot(e.corps.x - 2000, e.corps.y + 1500)))
    verifier(`sans portail, ${nes.length} insectes naissent à ${Math.round(nes[0]?.d ?? 0)} du vaisseau (hors de vue), en chasse, et foncent sur lui (le plus proche de ${Math.round(d0)} à ${Math.round(d1)})`, nes.length > 0 && nes.every((n) => Math.abs(n.d - VAISSEAU.invasion.naissance) < 1 && n.fait === 'aggro') && d1 < d0 - 100)
  }
  // (une roche entre l'insecte et le vaisseau : il la contourne, sans la toucher)
  {
    const cfg = { ...base, invasion: { ...base.invasion, premiere: 1e9 } }
    const w = nouveauMonde(cfg, 5)
    w.vaisseau = { ...w.vaisseau, x: 200, y: 0 }
    const r = roche(1, 100, 0)
    const ins: Ennemi = { id: 2, corps: { ...nouveauVaisseau(), x: 0, y: 0.5 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
    w.ennemis.push(r, ins)
    let auPlusPres = Infinity
    for (let i = 0; i < 60 * 8; i++) {
      w.vaisseau = { ...w.vaisseau, x: 200, y: 0, vx: 0, vy: 0 }
      r.corps = { ...r.corps, x: 100, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      auPlusPres = Math.min(auPlusPres, Math.hypot(ins.corps.x - 100, ins.corps.y))
    }
    verifier(`une roche entre lui et le vaisseau : l’insecte la contourne (au plus près ${auPlusPres.toFixed(1)} de son centre, elle fait 10, lui 5), sans la heurter, et arrive au vaisseau`, auPlusPres > 15 && r.pv === 500 && Math.hypot(ins.corps.x - 200, ins.corps.y) < 20)
  }
  // (poussé dans une roche, il la heurte : il en sort, sans dégâts)
  {
    const cfg = { ...base, invasion: { ...base.invasion, premiere: 1e9 } }
    const w = nouveauMonde(cfg, 5)
    w.vaisseau = { ...w.vaisseau, x: 600, y: 600 }
    const r = roche(1, 100, 0)
    const ins: Ennemi = { id: 2, corps: { ...nouveauVaisseau(), x: 92, y: 0 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
    w.ennemis.push(r, ins)
    for (let i = 0; i < 20; i++) {
      w.vaisseau = { ...w.vaisseau, x: 600, y: 600, vx: 0, vy: 0 }
      r.corps = { ...r.corps, x: 100, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    // (… SANS DÉGÂTS, NI POUR L'UN NI POUR L'AUTRE — Keko, 26/11 : « les ennemis peuvent être percutés par un astéroïde mais ne
    // subissent pas de dégâts » ; il perdait 60)
    verifier(`un insecte entré dans une roche la heurte : il en est sorti, et ni lui ni elle ne perdent rien (Keko, 21/11 et 26/11) (lui ${120 - ins.pv}, elle ${500 - r.pv})`, ins.pv === 120 && r.pv === 500 && Math.hypot(ins.corps.x - 100, ins.corps.y) >= 15 - 1e-6)
  }
  // (les roches traversent le champ autour du vaisseau)
  {
    const cfg = { ...base, invasion: { ...base.invasion, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: true, premier: 0.1, tousMin: 0.5, tousMax: 0.5, max: 3 } }
    const w = nouveauMonde(cfg, 5)
    w.vaisseau = { ...w.vaisseau, x: -3000, y: 2500 }
    for (let i = 0; i < 60 * 2; i++) {
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      w.vaisseau = { ...w.vaisseau, x: -3000, y: 2500, vx: 0, vy: 0 }
    }
    verifier('sans portail, les roches naissent autour du vaisseau, où qu’il soit', w.ennemis.length === 3 && w.ennemis.every((e) => Math.hypot(e.corps.x + 3000, e.corps.y - 2500) < VAISSEAU.invasion.naissance + VAISSEAU.derive.marge + 1))
  }
}

// LE FLOT CONTINU (Keko, 20/11 : « pas de vagues : un spawn continu, de plus en plus soutenu ») : tout autour du vaisseau,
// un rythme qui monte avec le temps, un plafond d'insectes vivants
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...VAISSEAU.ennemi, pv: 1e9, apparait: 1e9 } }
  const w = nouveauMonde(cfg, 5)
  const nes: number[] = []
  const angles: number[] = []
  for (let i = 0; i < 60 * 300; i++) {
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiApparait') nes.push(w.t), angles.push(Math.atan2(e.y - w.vaisseau.y, e.x - w.vaisseau.x))
    // (le vaisseau ne bouge pas, et rien ne le blesse : on ne garde que les naissances ; les insectes sont retirés)
    w.ennemis = w.ennemis.filter((e) => e.id < 0)
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
  }
  const entre = (a: number, b: number): number => nes.filter((x) => x >= a && x < b).length
  const cadrans = new Set(angles.map((a) => Math.floor(((a + Math.PI) / (Math.PI / 2)) % 4)))
  const vivants = (() => {
    const w2 = nouveauMonde(cfg, 5)
    for (let i = 0; i < 60 * 200; i++) {
      avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
      w2.vaisseau = { ...w2.vaisseau, x: 5000, y: 5000, vx: 0, vy: 0 }
    }
    return w2.ennemis.length
  })()
  verifier(`le flot continu : ${entre(0, 60)} insectes la première minute, ${entre(120, 180)} la troisième, ${entre(240, 300)} la cinquième ; tout autour (${cadrans.size} cadrans) ; jamais plus de 120 en vie (${vivants} ; le flot adouci du 29/11 ne les atteint plus en cinq minutes)`, entre(0, 60) >= 25 && entre(0, 60) <= 50 && entre(120, 180) > entre(0, 60) * 2 && entre(240, 300) > entre(120, 180) && cadrans.size === 4 && vivants <= 120)
}

// UN FLOT RÉDUIT PENDANT LE MINI-BOSS (Keko, 07/12 : « remets-les à un rythme réduit exactement comme avant » ; le 06/12,
// arrêté) : un colosse en vie, moins de naissances ; abattu, le flot reprend
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, morsure: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...VAISSEAU.ennemi, pv: 1e9, apparait: 1e9 } }
  const w = nouveauMonde(cfg, 5)
  w.ennemis.push({ id: 9999, sorte: 'colosse', grand: true, corps: { ...nouveauVaisseau(), x: 3000, y: 3000 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, calmeA: 1e9 } as Ennemi)
  let pendant = 0
  let apres = 0
  for (let i = 0; i < 60 * 40; i++) {
    if (i === 60 * 20) w.ennemis = w.ennemis.filter((e) => e.id !== 9999)
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiApparait') i < 60 * 20 ? pendant++ : apres++
    w.ennemis = w.ennemis.filter((e) => e.id === 9999)
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
  }
  verifier(`un flot réduit pendant le mini-boss : ${pendant} naissances en 20 s avec lui, ${apres} dans les 20 s après (davantage)`, pendant > 0 && apres > pendant)
}

// FUIR NE SERT À RIEN (Keko, 20/11) : un vaisseau qui file tout droit à pleine vitesse garde la meute autour de lui —
// les naissances devant lui, les traînards qui reviennent devant ; sans ces deux règles, il la sème
{
  const avec = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, morsure: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...VAISSEAU.ennemi, pv: 1e9, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  const sans = { ...avec, invasion: { ...avec.invasion, continu: { ...avec.invasion.continu, devant: 0, recycle: Infinity } } }
  const autour = (cfg: ConfigVaisseau): number => {
    const w = nouveauMonde(cfg, 5)
    let somme = 0
    let n = 0
    for (let i = 0; i < 60 * 90; i++) {
      w.vaisseau = { ...w.vaisseau, x: (i / 60) * 100, y: 0, vx: 100, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      w.vaisseau = { ...w.vaisseau, x: (i / 60) * 100, y: 0, vx: 100, vy: 0 }
      if (i >= 60 * 30 && i % 30 === 0) (somme += w.ennemis.filter((e) => Math.hypot(e.corps.x - w.vaisseau.x, e.corps.y) <= 300).length), n++
    }
    return somme / n
  }
  const a = autour(avec)
  const s0 = autour(sans)
  verifier(`fuir ne sert à rien : filant tout droit à 100, il a en moyenne ${a.toFixed(1)} insectes à moins de 300 (${s0.toFixed(1)} sans les deux règles)`, a > 3 * s0 && a > 5)
}

// L'ARÈNE ET SA TEMPÊTE (Keko, 20/11) : l'énergie ronge, les roches de la tempête frappent, le bord retient, et rien ne
// naît dans la tempête
{
  const base = { ...VAISSEAU, coque: 5, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, rayon: 5 }, arene: { ...VAISSEAU.arene, active: true } }
  const A = VAISSEAU.arene
  // (l'énergie : dans la tempête, sans roche, il perd `dps` par seconde ; dans l'arène, rien)
  const ronge = (x: number): number => {
    const cfg = { ...base, arene: { ...base.arene, roches: 0 } }
    const w = nouveauMonde(cfg, 3)
    for (let i = 0; i < 120; i++) {
      w.vaisseau = { ...w.vaisseau, x, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return 5 - w.coque
  }
  const dedans = ronge(A.rayon - 50)
  const tempete = ronge(A.rayon + 50)
  // (le bord : poussé au-delà, il est retenu au bord extérieur)
  const cfgB = { ...base, arene: { ...base.arene, roches: 0, dps: 0 } }
  const wb = nouveauMonde(cfgB, 3)
  wb.vaisseau = { ...wb.vaisseau, x: A.rayon + A.largeur + 80, y: 0, vx: 50, vy: 0 }
  avancerLeMonde(cfgB, wb, 1 / 60, { x: 1, y: 0 })
  // (les roches : posé au milieu de la tempête, une roche finit par le heurter)
  const cfgR = { ...base, coque: 1000, arene: { ...base.arene, dps: 0 } }
  const wr = nouveauMonde(cfgR, 3)
  let heurte = false
  for (let i = 0; i < 60 * 20 && !heurte; i++) {
    wr.vaisseau = { ...wr.vaisseau, x: 0, y: A.rayon + A.largeur * 0.5, vx: 0, vy: 0 }
    if (avancerLeMonde(cfgR, wr, 1 / 60, { x: 0, y: 0 }).chocs.length > 0) heurte = true
  }
  // (les naissances : le vaisseau au bord de l'arène, aucun insecte ne naît dans la tempête)
  const cfgN = { ...base, coque: 1e9, invasion: { ...base.invasion, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...base.ennemi, pv: 1e9 }, arene: { ...base.arene, roches: 0, dps: 0 } }
  const wn = nouveauMonde(cfgN, 3)
  let horsArene = 0
  let nes = 0
  for (let i = 0; i < 60 * 30; i++) {
    wn.vaisseau = { ...wn.vaisseau, x: A.rayon - 40, y: 0, vx: 0, vy: 0 }
    for (const e of avancerLeMonde(cfgN, wn, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiApparait') (nes += 1), (horsArene += Math.hypot(e.x, e.y) > A.rayon - A.marge + 0.01 ? 1 : 0)
  }
  verifier(`l’arène : dans la tempête, l’énergie ronge ${tempete.toFixed(2)} en 2 s (${A.dps} par seconde), rien dans l’arène (${dedans}) ; poussé au-delà, il est retenu au bord (${Math.round(Math.hypot(wb.vaisseau.x, wb.vaisseau.y))}) ; une roche de la tempête le heurte ; ${nes} insectes nés au bord de l’arène, aucun dans la tempête (${horsArene})`, Math.abs(tempete - 2 * A.dps) < 0.05 && dedans === 0 && Math.abs(Math.hypot(wb.vaisseau.x, wb.vaisseau.y) - (A.rayon + A.largeur)) < 0.5 && heurte && wr.coque < 1000 && nes > 10 && horsArene === 0)
}

// LE TRAÎNARD NE REVIENT PAS EN CERCLE (Keko, 20/11 : « quand je respawn, tout un cercle d'ennemis apparaît autour de
// moi ») : une meute restée loin d'un vaisseau à l'arrêt revient DE SON CÔTÉ, à des distances étalées
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, morsure: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...VAISSEAU.ennemi, pv: 1e9, apparait: 1e9, rayon: 5 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  for (let k = 0; k < 40; k++) w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: 700 + (k % 8) * 6, y: 200 + Math.floor(k / 8) * 6 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const secteurs = new Set(w.ennemis.map((e) => Math.floor(((Math.atan2(e.corps.y, e.corps.x) + Math.PI) / (2 * Math.PI)) * 8) % 8))
  const d = w.ennemis.map((e) => Math.hypot(e.corps.x, e.corps.y))
  const etale = Math.max(...d) - Math.min(...d)
  verifier(`la meute revient de son côté : ${secteurs.size} secteurs sur 8, des distances étalées sur ${etale.toFixed(0)} (toutes sous ${VAISSEAU.invasion.continu.recycle})`, secteurs.size <= 3 && etale > 30 && Math.max(...d) < VAISSEAU.invasion.continu.recycle)
}

// LA TEMPÊTE RETIENT CE QUI S'Y ENFONCE (Keko, 21/11 : « de plus en plus ralentis du moment qu'ils vont vers
// l'extérieur, pour empêcher de sortir de l'autre côté ») : poussé tout droit vers le dehors, le vaisseau ralentit à
// mesure qu'il entre et n'atteint jamais le bord ; il revient vers l'arène à pleine vitesse
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.vaisseau = { ...w.vaisseau, x: cfg.arene.rayon - 60, y: 0, cap: 0 }
  let rMax = 0
  let vMilieu = -1
  for (let i = 0; i < 60 * 30; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 1, y: 0 })
    const r = Math.hypot(w.vaisseau.x, w.vaisseau.y)
    rMax = Math.max(rMax, r)
    if (vMilieu < 0 && r >= cfg.arene.rayon + (cfg.arene.largeur * cfg.arene.retenue) / 2) vMilieu = w.vaisseau.vx
  }
  const avant = w.vaisseau.x
  let vRetour = 0
  for (let i = 0; i < 60 * 3; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: -1, y: 0 })
    vRetour = Math.min(vRetour, w.vaisseau.vx)
  }
  const bord = cfg.arene.rayon + cfg.arene.largeur
  verifier(`la tempête retient : poussé dehors 30 s, il s'arrête à ${Math.round(rMax)} (la tempête de ${cfg.arene.rayon} à ${bord}), à ${Math.round(vMilieu)} à mi-chemin (pointe ${cfg.vitesseMax}) ; il en revient à ${Math.round(-vRetour)}`, rMax <= cfg.arene.rayon + cfg.arene.largeur * cfg.arene.retenue + 1 && vMilieu > 0 && vMilieu < cfg.vitesseMax * 0.6 && w.vaisseau.x < avant - 50 && -vRetour > cfg.vitesseMax * 0.8)
}

// ABATTU, LES ROCHES SE COMPTENT DEPUIS LE POINT DE RETOUR (Keko, 21/11 : « un astéroïde passait au même endroit que le
// compteur et disparaissait ») — depuis le même jour, l'épave elle-même, là où l'on revient et où est la caméra : une
// roche qui passe près d'elle reste ; celle qui s'en éloigne au-delà finit par partir
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, penalite: 1e9 }, derive: { ...VAISSEAU.derive, active: true, premier: 1e9 } }
  const roche = (id: number, x: number, vx: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0, vx, vy: 0 }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const w = nouveauMonde(cfg, 5)
  w.prochaineDeriveA = 1e9
  w.vaisseau = { ...w.vaisseau, x: 800, y: 0 }
  w.phase = 'perdu'
  w.invasion.retourA = 1e9
  const auCentre = roche(1, 800, -30)
  const auLoin = roche(2, 1100, 40)
  w.ennemis.push(auCentre, auLoin)
  for (let i = 0; i < 60 * 5; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`abattu, les roches se comptent depuis le point de retour : celle qui passe au centre reste (${w.ennemis.includes(auCentre)}), celle qui s'en va au-delà part (${!w.ennemis.includes(auLoin)})`, w.ennemis.includes(auCentre) && !w.ennemis.includes(auLoin))
}

// LE RETOUR LÀ OÙ L'ON EST TOMBÉ (Keko, 21/11 : « respawn là où il est mort ; mort dans le vortex, au coin de la zone le
// plus proche ; les ennemis de la zone détruits, à part les boss ; deux secondes d'invincibilité où il traverse tout ; à la
// fin, pas bloqué dans un ennemi ») : abattu dans la tempête, il revient en deçà d'elle ; l'explosion abat les insectes
// proches (leur expérience tombe), épargne les plus loin et les roches ; invincible, il passe au travers ; à la fin, rien
// ne le recouvre
{
  const cfg = { ...VAISSEAU, coque: 5, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, rayon: 5 }, forage: { ...VAISSEAU.forage, aimant: 0 } }
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, x: 1100, y: 0 }
  w.phase = 'perdu'
  w.coque = 0
  // (déjà en réanimation, l'explosion dans une demi-seconde — voir `retour.charge`)
  w.invasion.retourA = w.t
  w.reveilA = w.t + 0.5 - cfg.invasion.retour.charge
  const ici = cfg.arene.rayon - cfg.invasion.retour.marge
  const pres = [insecte(100, ici - 40, 30), insecte(101, ici + 20, -40), insecte(102, ici - 80, 0)]
  const loin = insecte(103, ici - 240, 0)
  const roche: Ennemi = { id: 200, corps: { ...nouveauVaisseau(), x: ici + 5, y: 0 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } }
  w.ennemis.push(...pres, loin, roche)
  let deflagration = false
  for (let i = 0; i < 36; i++) for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'deflagration') deflagration = true
  const ou = { x: w.vaisseau.x, y: w.vaisseau.y }
  const abattus = pres.every((e) => !w.ennemis.includes(e))
  // (… LA ROCHE ENTAMÉE AUSSI — Keko, 13/12 : « des dégâts à tout » ; d'abord épargnée)
  const epargnes = w.ennemis.includes(loin) && roche.pv < 1e6
  const pepites = w.pepites.length
  // (un insecte posé sur lui : il ne mord pas, et le vaisseau passe au travers de la roche)
  const colle = insecte(104, ou.x, ou.y)
  w.ennemis.push(colle)
  const coque0 = w.coque
  let mordu = false
  for (let i = 0; i < 60 * 1.9; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    colle.corps = { ...colle.corps, x: w.vaisseau.x, y: w.vaisseau.y }
    if (w.coque < coque0) mordu = true
  }
  for (let i = 0; i < 12; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const libre = Math.hypot(colle.corps.x - w.vaisseau.x, colle.corps.y - w.vaisseau.y) >= cfg.rayon + cfg.ennemi.rayon && Math.hypot(roche.corps.x - w.vaisseau.x, roche.corps.y - w.vaisseau.y) >= cfg.rayon + 10
  verifier(`le retour : tombé à 1 100, il revient à ${Math.round(ou.x)} (en deçà de la tempête, ${ici}) ; l'explosion (${deflagration}) abat les trois proches (${abattus}), épargne le lointain et entame la roche (${epargnes}), ${pepites} pépites tombent ; invincible deux secondes, rien ne le mord (${!mordu}) ; à la fin, rien ne le recouvre (${libre})`, Math.abs(ou.x - ici) < 1 && Math.abs(ou.y) < 1 && deflagration && abattus && epargnes && pepites >= 3 && !mordu && libre && (w.phase as string) === 'vol')
}

// LA BALLE DU RAILGUN (Keko, 22/11 : « un projectile très rapide qui laisse une traînée et qui perd en dégâts à chaque
// cible traversée ») : à 900 par seconde — quinze unités par pas, plus qu'un insecte n'est large —, elle touche les trois
// insectes alignés, chacun une fois, dans l'ordre, un quart de moins à chacun ; elle ne frappe pas tout d'un coup
{
  const railgun = { id: 'railgun', cadence: 2.6, degats: 110, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, perforant: true, tousSens: true, balle: { part: 0.75, calibre: 2 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const pv0 = 1e6
  const ligne = [40, 47, 120].map((x, k): Ennemi => ({ id: 500 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: pv0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...ligne)
  const ordre: number[] = []
  let pas = 0
  for (let i = 0; i < 40 && ordre.length < 3; i++) {
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiTouche' && !ordre.includes(ev.id)) (ordre.push(ev.id), (pas = i))
  }
  const pris = ligne.map((e) => pv0 - e.pv)
  verifier(`la balle du railgun traverse la ligne dans l'ordre (${ordre.join(', ')}) : ${pris.join(' / ')} de dégâts (110, 83, 62) ; un seul coup chacun`, ordre.join() === '500,501,502' && pris[0] === 110 && pris[1] === 83 && pris[2] === 62 && pas > 0)
}

// L'OBUS EN CLOCHE (Keko, 23/11 : « que l'obus soit tiré en cloche pour le distinguer des missiles ») : visant un insecte
// à 120, il passe au-dessus de celui qui est à 40 sur sa ligne, et n'explose qu'en retombant, sur sa cible
{
  const obusier = { id: 'obusier', cadence: 2.4, degats: 62, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const pv0 = 1e6
  const [devant, cible] = [40, 120].map((x, k): Ennemi => ({ id: 600 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: pv0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(devant, cible)
  w.verrou = cible.id
  let ou: number | null = null
  let quand = 0
  for (let i = 0; i < 400 && ou === null; i++) {
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') (ou = ev.x), (quand = w.t)
  }
  // (… ET LENTEMENT — Keko, 23/11 : « une cloche assez lente », puis « un petit peu trop lent » : 0,8 s de plus que la
  // distance à 110, 1,9 s pour 120)
  verifier(`l'obus en cloche passe au-dessus de l'insecte de devant (${pv0 - devant.pv} de dégâts) et explose en retombant à ${ou?.toFixed(0)}, sur sa cible (${pv0 - cible.pv}), au bout de ${quand.toFixed(2)} s (1,9)`, devant.pv === pv0 && cible.pv === pv0 - 62 && ou !== null && Math.abs(ou - 120) < 4 && Math.abs(quand - (0.8 + 120 / 110)) < 0.1)
}

// LA TRIANGULATION (Keko, 24/11 — voir `Arme.triangulation`) : un insecte seul à 50, un groupe de quatre autour de 130 ;
// sans la carte, l'obus tombe sur le seul ; avec, au centre du groupe — même si le seul est verrouillé
{
  const ou = (triangulation: boolean): { x: number; y: number } | null => {
    const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, ...(triangulation ? { triangulation: true } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const es = [[50, 0], [122, 0], [138, 0], [130, 8], [130, -8]].map(([x, y], k): Ennemi => ({ id: 690 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    for (let i = 0; i < 400; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') return { x: ev.x, y: ev.y }
    return null
  }
  const [sans, avec] = [ou(false), ou(true)]
  verifier(`la triangulation : sans elle, l'obus tombe à ${sans?.x.toFixed(0)} (le seul, à 50) ; avec, à ${avec?.x.toFixed(0)}, ${avec?.y.toFixed(0)} (le centre du groupe, 130, 0)`, sans !== null && Math.abs(sans.x - 50) < 4 && avec !== null && Math.hypot(avec.x - 130, avec.y) < 4)
}

// L'ÉPICENTRE (Keko, 24/11 — voir `Arme.epicentre`) : l'obus tombe sur sa cible ; elle, au cœur, prend 3 × 60 ; un voisin à
// 30, dans la zone mais hors du cœur (10 + 5), 60 ; sans la carte, 60 chacun
{
  const pris = (epicentre: boolean): number[] => {
    const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, ...(epicentre ? { epicentre: { rayon: 10, facteur: 3 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const es = [[120, 0], [120, 30]].map(([x, y], k): Ennemi => ({ id: 695 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    let fini = false
    for (let i = 0; i < 400 && !fini; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') fini = true
    return es.map((e) => 1e6 - e.pv)
  }
  const [avec, sans] = [pris(true), pris(false)]
  verifier(`l'épicentre : la cible prend ${avec[0]} (180), le voisin à 30 ${avec[1]} (60) ; sans la carte, ${sans.join(' et ')} (60 et 60)`, avec[0] === 180 && avec[1] === 60 && sans[0] === 60 && sans[1] === 60)
}

// LE NAPALM, SES CARTES (Keko, 07/12) : le Galet — trois flaques en ligne droite d'un seul tir, à 30 l'une de l'autre ;
// les Éclaboussures — un insecte à 50 de la flaque, hors d'elle, est touché par ses trois gouttes et brûle ; sans elles, rien
{
  const tirNapalm = (napalm: Record<string, unknown>, voisin: boolean, secondes = 3, critique = 0, voisinY = 50, brulureDesEtats = 0): { flaques: { x: number; y: number }[]; pris: number; brule: boolean; cible: number } => {
    const arme = { id: 'napalm', cadence: 99, degats: 0, portee: 75, vitesse: 120, vie: 1.2, dispersion: 0, guide: false, tousSens: true, napalm: { rayon: 14, duree: 4, dps: 60, brulure: 1.5, dpsBrulure: 3, ...napalm } }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique }, brulureDesEtats } as ConfigVaisseau
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const es = [[60, 0], ...(voisin ? [[60, voisinY]] : [])].map(([x, y], k): Ennemi => ({ id: 895 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    for (let i = 0; i < 60 * secondes; i++) {
      for (const [k, e] of es.entries()) e.corps = { ...e.corps, x: 60, y: k * voisinY, vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    const v2 = es[1]
    return { flaques: w.flaques.map((f) => ({ x: f.x, y: f.y })), pris: v2 === undefined ? 0 : 1e6 - v2.pv, brule: v2 !== undefined && (v2.bruleA ?? 0) > w.t, cible: 1e6 - es[0].pv }
  }
  const galet = tirNapalm({ rebonds: { nombre: 2, distance: 30, duree: 0.45 } }, false)
  const pas = galet.flaques.slice(1).map((f, k) => Math.hypot(f.x - galet.flaques[k].x, f.y - galet.flaques[k].y))
  const sans = tirNapalm({}, true)
  const ecl = tirNapalm({ gouttes: { nombre: 3, part: 0.5, portee: 70, duree: 0.5 } }, true)
  // (l'Éruption : à l'impact de la boule, une colonne frappe la cible sur laquelle elle tombe — 120 de plus)
  const nu = tirNapalm({}, false, 7)
  const eru = tirNapalm({ eruption: { part: 2 } }, false, 7)
  verifier(`l'Éruption : la cible dans la flaque prend ${eru.cible.toFixed(0)} (${nu.cible.toFixed(0)} sans elle)`, eru.cible - nu.cible >= 115 && eru.cible - nu.cible <= 125)
  // (SES CRITIQUES — Keko, 07/12 : la flaque tire un critique toutes les 0,5 s passées dedans ; critique certain, la
  // cible prend nettement plus qu'à 0 % de critique)
  const sansCrit = tirNapalm({}, false, 5, 0)
  const avecCrit = tirNapalm({}, false, 5, 100)
  verifier(`les critiques de la flaque : la cible prend ${avecCrit.cible.toFixed(0)} à 100 points de critique (${sansCrit.cible.toFixed(0)} sans)`, avecCrit.cible > sansCrit.cible * 1.3)
  // (LE VOLCAN — Keko, 07/12 : un ennemi à 28 de la flaque, hors d'elle, n'en prend rien ; à sa fin, l'onde de choc
  // l'atteint — 90 — et l'enflamme)
  const sansVolcan = tirNapalm({}, true, 6, 0, 28)
  const volcan = tirNapalm({ volcan: { portee: 2.5, duree: 0.5, part: 1.5 } }, true, 6, 0, 28)
  verifier(`le Volcan : le voisin à 28, hors de la flaque, prend ${volcan.pris.toFixed(0)} à sa fin (${sansVolcan.pris.toFixed(0)} sans lui)`, sansVolcan.pris === 0 && volcan.pris >= 90)
  // (LA TORCHE — Keko, 07/12 : critique certain ; la cible, dans la flaque, s'embrase ; on la promène de 40 : elle sème des
  // flaques de torche ; sans la carte, aucune)
  const torche = (avec: boolean): number => {
    const arme = { id: 'napalm', cadence: 99, degats: 0, portee: 75, vitesse: 120, vie: 1.2, dispersion: 0, guide: false, tousSens: true, napalm: { rayon: 14, duree: 4, dps: 60, brulure: 1.5, dpsBrulure: 3, ...(avec ? { torche: { duree: 2, pas: 8, part: 0.5, vie: 2 } } : {}) } }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 1000 } } as ConfigVaisseau
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 995, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e7, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    w.verrou = e.id
    let y = 0
    let semees = 0
    for (let i = 0; i < 60 * 4; i++) {
      // (il attend dans la flaque, puis s'en va vers le bas, 40 en une seconde)
      if (e.torche !== undefined) y = Math.min(40, y + 40 / 60)
      e.corps = { ...e.corps, x: 60, y, vx: 0, vy: 0 }
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      semees = Math.max(semees, w.flaques.filter((f) => f.deTorche === true).length)
    }
    return semees
  }
  const [avecTorche, sansTorche] = [torche(true), torche(false)]
  verifier(`la Torche : l'ennemi embrasé sème ${avecTorche} flaques en s'éloignant de 40 ; sans elle, ${sansTorche}`, avecTorche >= 4 && sansTorche === 0)
  // (LA FOURNAISE — Keko, 07/12 : la cible reste sur la flaque ; sa brûlure y fait le triple)
  // (la brûlure du vortex, 20 par seconde, d'où qu'elle vienne — voir `brulureDesEtats`)
  const sansFour = tirNapalm({}, false, 4, 0, 50, 20)
  const four = tirNapalm({ fournaise: { facteur: 3 } }, false, 4, 0, 50, 20)
  verifier(`la Fournaise : la cible sur la flaque prend ${four.cible.toFixed(0)} (${sansFour.cible.toFixed(0)} sans elle)`, four.cible - sansFour.cible > 40)
  verifier(`le Galet : ${galet.flaques.length} flaques d'un tir, à ${pas.map((d) => d.toFixed(0)).join(' et ')} l'une de l'autre ; les Éclaboussures : le voisin à 50 prend ${ecl.pris.toFixed(0)} — trois gouttes de 30, et la brûlure ; sans elles, ${sans.pris}`, galet.flaques.length === 3 && pas.every((d) => Math.abs(d - 30) < 2) && ecl.pris > 3 * 30 && sans.pris === 0)
}

// L'IMPLOSION (Keko, 07/12 — voir `Arme.implosion`) : la cible à 120, un voisin à 70 d'elle, hors de la zone (40) mais
// dans deux fois elle ; avec la carte, il est rabattu dans la zone, à 0,6 d'elle (24), pas au centre, et pris dans
// l'explosion ; sans, il reste
// dehors ; un grand, à la même place, ne bouge pas
{
  const essai = (implosion: boolean, grand: boolean): { d: number; pris: number } => {
    const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, ...(implosion ? { implosion: { duree: 0.3, etendue: 2, part: 0.6 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const es = [[120, 0], [120, 70]].map(([x, y], k): Ennemi => ({ id: 795 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(grand && k === 1 ? { grand: true } : {}) }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    let fini = false
    for (let i = 0; i < 400 && !fini; i++) {
      es[0].corps = { ...es[0].corps, x: 120, y: 0, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') fini = true
    }
    return { d: Math.hypot(es[1].corps.x - 120, es[1].corps.y), pris: 1e6 - es[1].pv }
  }
  const [avec, sans, grand] = [essai(true, false), essai(false, false), essai(true, true)]
  verifier(`l'Implosion : le voisin finit à ${avec.d.toFixed(0)} de la cible et prend ${avec.pris} ; sans elle, à ${sans.d.toFixed(0)}, ${sans.pris} ; un grand reste à ${grand.d.toFixed(0)}`, avec.d > 18 && avec.d < 30 && avec.pris > 0 && sans.d > 65 && sans.pris === 0 && grand.d > 65)
}

// LES GRENADES GIVRÉES (Keko, 24/11) : l'explosion givre toute sa zone ; avec Fragmentation, ses éclats aussi — douze
// insectes en couronne à 36, hors de la zone (28) : sans les éclats, aucun n'est givré ; avec, plusieurs
{
  const givres = (fragments: boolean): { cible: boolean; couronne: number } => {
    const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, gel: { duree: 1.5, ralenti: 0.5 }, ...(fragments ? { fragments: { nombre: 6, degats: 8, vitesse: 160, vie: 0.25 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const places: [number, number][] = [[90, 0], ...Array.from({ length: 12 }, (_, k): [number, number] => [90 + Math.cos((k / 12) * Math.PI * 2) * 36, Math.sin((k / 12) * Math.PI * 2) * 36])]
    const es = places.map(([x, y], k): Ennemi => ({ id: 760 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    let explose = -1
    for (let i = 0; i < 400; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone' && explose < 0) explose = w.t
      if (explose > 0 && w.t > explose + 0.4) break
    }
    const gele = (e: Ennemi): boolean => (e.geleA ?? -1) > w.t
    return { cible: gele(es[0]), couronne: es.slice(1).filter(gele).length }
  }
  const [avec, sans] = [givres(true), givres(false)]
  verifier(`les grenades givrées : la cible est givrée (${avec.cible}) ; la couronne hors de la zone, ${avec.couronne} givrés par les éclats (plusieurs), ${sans.couronne} sans eux (0)`, avec.cible && sans.cible && avec.couronne >= 3 && sans.couronne === 0)
}

// LA RIPOSTE (Keko, 26/11 — voir `Arme.riposte`) : un critique sur un insecte qui survit lance trois balles rapides sur
// lui, qui arrivent l'une après l'autre ; critiques à leur tour, elles n'en relancent pas ; l'insecte mort, rien ne part
{
  const essai = (pv: number): { balles: number; touches: number[]; perdu: number } => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'mitraille', cadence: 1e9, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, riposte: { nombre: 3, part: 0.5, vitesse: 750 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: TOUT_CRITIQUE } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 840, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    const vus = new Set<number>()
    const touches: number[] = []
    for (let i = 0; i < 60; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiTouche') touches.push(Math.round(w.t * 60))
      for (const o of w.obus) vus.add(o.id)
    }
    return { balles: vus.size, touches, perdu: pv - e.pv }
  }
  const vit = essai(1e9)
  const mort = essai(5)
  const f = VAISSEAU.passifs.critiqueFacteur
  verifier(`la Riposte : un critique, ${vit.balles - 1} balles de riposte (3), qui touchent aux images ${vit.touches.join(', ')} (quatre coups, à des images différentes) ; ${vit.perdu} perdus (${10 * f} + 3 × ${5 * f}) ; l'insecte tué net, ${mort.balles - 1} (0)`, vit.balles === 4 && vit.touches.length === 4 && new Set(vit.touches).size === 4 && Math.abs(vit.perdu - (10 * f + 15 * f)) < 1e-6 && mort.balles === 1)
}

// LA VENTOUSE (Keko, 26/11 — voir `Arme.ventouse`) : un impact critique du missile colle une mine sur l'insecte ; elle le
// suit, et explose une seconde plus tard ; tué par l'explosion du missile, la mine reste là où il était, et explose aussi
{
  const essai = (pv: number): { mines: number; suit: boolean; immobile: boolean; explosions: number[] } => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 1e9, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, zone: { rayon: 18 }, ventouse: { delai: 1, rayon: 14, part: 0.75 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: TOUT_CRITIQUE } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 841, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    const mines = new Set<number>()
    const places: { x: number; y: number }[] = []
    let suit = true
    const explosions: number[] = []
    for (let i = 0; i < 120; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') explosions.push(Math.round(w.t * 60))
      for (const o of w.obus)
        if (o.collee !== undefined) {
          mines.add(o.id)
          places.push({ x: o.x, y: o.y })
          if (w.ennemis.includes(e) && Math.hypot(o.x - e.corps.x - o.collee.dx, o.y - e.corps.y - o.collee.dy) > 1e-6) suit = false
        }
      // (l'insecte, vivant, file vers le haut : la mine doit le suivre)
      e.corps.y += 0.5
    }
    const immobile = places.every((q) => q.x === places[0].x && q.y === places[0].y)
    return { mines: mines.size, suit, immobile, explosions }
  }
  const vit = essai(1e9)
  const mort = essai(5)
  verifier(`la Ventouse : un critique, ${vit.mines} mine (1), qui suit l'insecte (${vit.suit}) et explose ${vit.explosions.length >= 2 ? vit.explosions[1] - vit.explosions[0] : '—'} images après l'impact (60) ; tué par l'explosion, ${mort.mines} mine (1), restée en place (${mort.immobile}), ${mort.explosions.length} explosions (2)`, vit.mines === 1 && vit.suit && vit.explosions.length === 2 && Math.abs(vit.explosions[1] - vit.explosions[0] - 60) <= 1 && mort.mines === 1 && mort.immobile && mort.explosions.length === 2)
}

// LE SOUFFLE (Keko, 26/11 — voir `Arme.souffle`) : le missile explose sur sa cible et souffle un cône derrière elle — un
// insecte dans l'axe, hors de l'explosion ronde, est touché ; un insecte sur le côté, à la même distance, ne l'est pas
{
  const essai = (souffle: boolean, grand = false): { cible: number; derriere: number; cote: number; souffles: number } => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 1e9, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, zone: { rayon: 18 }, ...(souffle ? { souffle: { allonge: 2.8, ouverture: 0.45, part: 0.6 } } : {}) } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
    const cible = { ...insecte(850, 60, 0), ...(grand ? { grand: true } : {}) }
    const derriere = insecte(851, 95, 0)
    const cote = insecte(852, 60, 35)
    w.ennemis.push(cible, derriere, cote)
    let souffles = 0
    for (let i = 0; i < 40; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'souffle') souffles++
    return { cible: 1e9 - cible.pv, derriere: 1e9 - derriere.pv, cote: 1e9 - cote.pv, souffles }
  }
  const avec = essai(true)
  const sans = essai(false)
  // (… ET UN GRAND — mini-boss, boss — PREND LES DEUX, le coup et le souffle : Keko, 26/11)
  const boss = essai(true, true)
  verifier(`le Souffle : ${avec.souffles} souffle (1) ; derrière la cible, ${avec.derriere} perdus (6 — sans la carte ${sans.derriere}) ; sur le côté, ${avec.cote} (0) ; la cible, ${avec.cible} (10, le coup seul) ; une cible grande, ${boss.cible} (16, le coup et le souffle)`, avec.souffles === 1 && Math.abs(avec.derriere - 6) < 1e-6 && sans.derriere === 0 && avec.cote === 0 && Math.abs(avec.cible - 10) < 1e-6 && Math.abs(boss.cible - 16) < 1e-6)
}

// LES ROCHES NE SONT IMMUNISÉES À AUCUNE ARME, SEULEMENT AUX ÉTATS (Keko, 26/11 : « je ne veux pas d'astéroïdes immunisés à
// une arme ou à une variation ; la seule chose à laquelle ils sont immunisés, ce sont les effets de corrosion, feu, glace
// et foudre ») : une roche collée à l'insecte visé — masquée au choix des cibles — prend l'explosion, sans brûler, geler,
// être rongée ni électrocutée ; et le ricochet, sans autre insecte, repart sur elle
{
  const essai = (arme: Partial<Arme>): { roche: Ennemi; insecte: Ennemi } => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'canon', cadence: 0.5, degats: 10, portee: 150, vitesse: 600, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, ...arme } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const roche: Ennemi = { id: 860, corps: { ...nouveauVaisseau(), x: 45, y: 0 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 5, angle0: 0, vitesseAngulaire: 0, pvMax: 1e9 } }
    const insecte: Ennemi = { id: 861, corps: { ...nouveauVaisseau(), x: 45, y: 14 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(roche, insecte)
    for (let i = 0; i < 60 * 3; i++) {
      roche.corps = { ...roche.corps, x: 45, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return { roche, insecte }
  }
  const z = essai({ zone: { rayon: 30 }, incendiaire: { duree: 3, dps: 5 }, gel: { duree: 1.5, ralenti: 0.5 }, corrosif: { duree: 3, bonus: 0.2 }, electrocution: { duree: 3, chance: 0, degats: 10, saut: 30 } })
  const etats = (e: Ennemi): string => [(e.bruleA ?? -1) > 0 ? 'feu' : '', (e.geleA ?? -1) > 0 ? 'givre' : '', e.acide !== undefined ? 'corrosion' : '', e.electrocute !== undefined ? 'électrocution' : ''].filter((x) => x !== '').join(', ')
  const r = essai({ ricochet: { rebonds: 1, portee: 80, part: 0.7 } })
  verifier(`une roche à côté de l'insecte visé : l'explosion lui prend ${1e9 - z.roche.pv} (plus de 0), sans état (« ${etats(z.roche)} ») ; l'insecte en a (« ${etats(z.insecte)} ») ; le ricochet, sans autre insecte, lui prend ${Math.round(1e9 - r.roche.pv)}`, z.roche.pv < 1e9 && etats(z.roche) === '' && etats(z.insecte) === 'feu, givre, corrosion, électrocution' && r.roche.pv < 1e9)
}

// LE MISSILE ZIGZAGUE ET ACCÉLÈRE (Keko, 26/11 — voir `Arme.zigzag`) : il part à sa vitesse, accélère, s'écarte de sa ligne,
// et touche sa cible
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 1e9, degats: 80, portee: 150, vitesse: 110, vie: 1.8, dispersion: 0, guide: true, tousSens: true, zone: { rayon: 18 }, zigzag: TRAJECTOIRE_DU_MISSILE } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 895, corps: { ...nouveauVaisseau(), x: 140, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  const vitesses: number[] = []
  let ecartMax = 0
  for (let i = 0; i < 90 && e.pv === 1e9; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const o = w.obus.find((x) => x.arme === 'minimissile')
    if (o === undefined) continue
    vitesses.push(Math.hypot(o.vx, o.vy))
    ecartMax = Math.max(ecartMax, Math.abs(Math.atan2(o.y, o.x)))
  }
  verifier(`le missile zigzague et accélère : de ${Math.round(vitesses[0])} à ${Math.round(Math.max(...vitesses))} (110 → plus de 200), écarté de sa ligne de ${ecartMax.toFixed(2)} rad au plus (plus de 0,05), et il touche (${e.pv < 1e9})`, vitesses[0] < 140 && Math.max(...vitesses) > 200 && ecartMax > 0.05 && e.pv < 1e9)
}

// LE SILO (Keko, 26/11 — voir `Arme.silo`) : un moucheron tout près, un cuirassier plus loin ; le missile sort pour le
// cuirassier, ne touche rien en montant, le suit quand il bouge, et explose sur lui à l'heure — le moucheron intact
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 6, degats: 240, portee: 200, vitesse: 110, vie: 1.8, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 16 }, silo: { montee: 0.45, chute: 0.75 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const insecte = (id: number, x: number, y: number, sorte?: SorteDInsecte): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(sorte === undefined ? {} : { sorte }) })
  const petit = insecte(860, 12, 0)
  const gros = insecte(861, 150, 0, 'cuirassier')
  w.ennemis.push(petit, gros)
  let silos = 0
  let pourLeGros = false
  let touchesAvant = 0
  let explose = -1
  let impact = false
  for (let i = 0; i < 90 && explose < 0; i++) {
    // (il bouge pendant la chute : le missile le suit)
    if (i === 40) gros.corps.y = 30
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'silo') (silos += 1), (pourLeGros = ev.cible === gros.id)
      if (ev.type === 'ennemiTouche' && i < 70) touchesAvant += 1
      if (ev.type === 'explosionDeZone') explose = i
      if (ev.type === 'impactDuSilo') impact = ev.x === gros.corps.x && ev.y === gros.corps.y
    }
  }
  verifier(`le Silo : ${silos} missile (1), pour le cuirassier plutôt que le moucheron tout près (${pourLeGros}) ; rien de touché en vol (${touchesAvant}) ; il explose à l'image ${explose} (vers 72, 1,2 s) sur le cuirassier, qui a bougé : il perd ${1e9 - gros.pv} (240), le moucheron ${1e9 - petit.pv} (0) ; son impact est annoncé, sur lui (${impact})`, silos === 1 && pourLeGros && touchesAvant === 0 && explose >= 70 && explose <= 74 && 1e9 - gros.pv === 240 && petit.pv === 1e9 && impact)
}

// … ET IL GARDE L'ÉLAN DU VAISSEAU EN MONTANT (Keko, 27/11 : « quand je tire et que je vais vers le haut, on dirait que le
// missile apparaît sous moi ») : le vaisseau file vers le haut au manche ; à mi-montée, le missile est encore sur lui
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 6, degats: 240, portee: 200, vitesse: 110, vie: 1.8, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 30 }, silo: { montee: 0.45, chute: 0.75 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, vx: 0, vy: -80, cap: -Math.PI / 2 }
  w.armesA[0] = 1e9
  w.ennemis.push({ id: 862, corps: { ...nouveauVaisseau(), x: 0, y: -150 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'cuirassier' })
  for (let i = 0; i < 20; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: -1 })
  w.armesA[0] = 0
  let ecart = NaN
  let parcouru = 0
  const y0 = w.vaisseau.y
  for (let i = 0; i < 14; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: -1 })
    const o = w.obus.find((x) => x.silo !== undefined)
    if (o !== undefined) (ecart = Math.hypot(o.x - w.vaisseau.x, o.y - w.vaisseau.y)), (parcouru = y0 - w.vaisseau.y)
  }
  verifier(`le Silo garde l'élan du vaisseau : à mi-montée, le vaisseau a filé de ${parcouru.toFixed(0)} et le missile est à ${ecart.toFixed(1)} de lui (moins de 6)`, parcouru > 15 && ecart < 6)
}

// LE MISSILE TOURNE EN GRAND (Keko, 26/11 — voir `TRAJECTOIRE_DU_MISSILE.virage`) : sa cible passe derrière lui en vol ;
// sans rayon de virage, il freinait presque à l'arrêt et repartait à l'envers ; avec, il garde sa vitesse et décrit un arc
{
  const vol = (virage: number | undefined): { lent: number; rayon: number; touche: boolean } => {
    const zz = { ...TRAJECTOIRE_DU_MISSILE, chaos: 0, virage }
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'minimissile', cadence: 1e9, degats: 80, portee: 150, vitesse: 110, vie: 3, dispersion: 0, guide: true, tousSens: true, zone: { rayon: 18 }, zigzag: zz } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 896, corps: { ...nouveauVaisseau(), x: 140, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    let lent = Infinity
    let rayon = Infinity
    let avant: { cap: number } | null = null
    for (let i = 0; i < 240 && e.pv === 1e9; i++) {
      // (lancé, le missile voit sa cible passer derrière lui, et loin du vaisseau)
      if (i === 15) (e.corps.x = 20), (e.corps.y = 60)
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      const o = w.obus.find((x) => x.arme === 'minimissile')
      if (o === undefined) continue
      const v = Math.hypot(o.vx, o.vy)
      const cap = Math.atan2(o.vy, o.vx)
      if (i > 15) lent = Math.min(lent, v)
      if (avant !== null && i > 15) {
        const tourne = Math.abs(Math.atan2(Math.sin(cap - avant.cap), Math.cos(cap - avant.cap))) * 60
        if (tourne > 1e-6) rayon = Math.min(rayon, v / tourne)
      }
      avant = { cap }
    }
    return { lent: Math.round(lent), rayon: Math.round(rayon), touche: e.pv < 1e9 }
  }
  const sans = vol(undefined)
  const avec = vol(TRAJECTOIRE_DU_MISSILE.virage)
  verifier(`le missile tourne en grand : sa cible passée derrière lui, il vole à ${avec.lent} au plus lent (sans virage, ${sans.lent}), son virage le plus serré fait ${avec.rayon} de rayon (sans, ${sans.rayon}), et il la touche (${avec.touche})`, avec.lent >= 100 && sans.lent < avec.lent && avec.rayon >= 13 && sans.rayon < avec.rayon && avec.touche)
}

// LA CHANCE DE CRITIQUE, UN TIRAGE À 1 % PAR POINT (Keko, 26/11 — voir `probaDeCritique`) : jamais certaine ; et mesurée
// sur 4 000 balles à 100 %, à 63 %
{
  const p = (points: number): number => Math.round(probaDeCritique(points / 100) * 1000) / 10
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'mitraille', cadence: 0.01, degats: 1, portee: 150, vitesse: 3000, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 1 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 890, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  let coups = 0
  let crits = 0
  for (let i = 0; i < 60 * 80 && coups < 4000; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiTouche') (coups += 1), (crits += ev.critique ? 1 : 0)
  verifier(`la chance de critique, 1 % par point : 1 → ${p(1)} %, 10 → ${p(10)} %, 25 → ${p(25)} %, 50 → ${p(50)} %, 100 → ${p(100)} %, 200 → ${p(200)} % ; à 100 %, ${Math.round((crits / coups) * 1000) / 10} % de critiques sur ${coups} coups (63)`, p(1) === 1 && p(100) === 63.4 && p(200) < 100 && coups >= 3000 && Math.abs(crits / coups - 0.634) < 0.03)
}

// LES PERFORANTES DE LA MITRAILLEUSE TOUCHENT TROIS INSECTES AU PLUS (Keko, 26/11 — voir `Arme.traverse`) : cinq en ligne,
// les trois premiers touchés, pas les deux derniers
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'mitraille', cadence: 1e9, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, perforant: true, traverse: 3 } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const ligne = [40, 55, 70, 85, 100].map((x, k): Ennemi => ({ id: 880 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...ligne)
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const touches = ligne.map((e) => (e.pv < 1e9 ? 1 : 0))
  verifier(`les Perforantes de la mitrailleuse : cinq insectes en ligne, touchés ${touches.join(' ')} (1 1 1 0 0)`, touches.join() === '1,1,1,0,0')
}

// LA TRAÇANTE (Keko, 26/11 — voir `Arme.tracante`) : un tir sur huit, cinq fois plus fort, les deux ailes comptant ensemble
// (… UNE PAR AILE — 30/11 : les deux derniers de chaque huit, 7 et 8, 15 et 16, 23 et 24)
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, alternance: true, armes: [0, 1].map((place) => ({ id: 'mitraille', cadence: 0.2, degats: 10, portee: 150, vitesse: 600, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, place, tracante: { tous: 8, facteur: 5 } }) as Arme), champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 870, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  const tirs: boolean[] = []
  for (let i = 0; i < 60 * 4 && tirs.length < 24; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'obus') tirs.push(ev.tracante === true)
  const rangs = tirs.flatMap((x, k) => (x ? [k + 1] : []))
  const perdu = 1e9 - w.ennemis.find((e) => e.id === 870)!.pv
  verifier(`la Traçante : sur ${tirs.length} tirs des deux ailes, les traçantes sont les n° ${rangs.join(', ')} (7, 8, 15, 16, 23, 24 — une à chaque aile)`, rangs.join() === '7,8,15,16,23,24' && perdu > 0)
}

// L'INTERCEPTION (Keko, 30/11 — voir `Arme.interception`) : DE FACE SEULEMENT, sans recharge. Le vaisseau regarde vers +x ;
// sans ennemi, deux crachats foncent sur lui de face (à 50 et 55, un peu décalés), un de dos, un de côté, un de face qui
// passe à côté : les deux de face qui menacent sont abattus, vite, par la même aile ; les autres non. Une bombe de face
// passe avant tout.
{
  const mitraille = (place: number) => ({ id: 'mitraille', cadence: 0.18, degats: 10, portee: 100, vitesse: 300, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, place, bouche: { x: 0.6, y: (place === 0 ? -1 : 1) * 6.2 }, interception: { rayon: 60, cone: (40 * Math.PI) / 180 } }) as Arme
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, alternance: true, armes: [mitraille(0), mitraille(1)], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false } }
  const essai = (bombe: boolean) => {
    const w = nouveauMonde(cfg, 6)
    w.invasion.prochainA = 1e9
    const fixe = () => (w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0, cap: 0 })
    fixe()
    const crachat = (id: number, x: number, y: number, vx: number, vy: number) => ({ id, x, y, vx, vy, vie: 3, degats: 10, arme: 'crachat' })
    w.tirs.push(crachat(9001, 50, 3, -40, 0), crachat(9002, 55, -4, -40, 0), crachat(9003, -50, 0, 40, 0), crachat(9004, 0, 55, 0, -40), crachat(9005, 50, 30, -40, 0))
    if (bombe) w.tirs.push({ id: 9006, x: 58, y: 0, vx: -20, vy: 0, vie: 5, degats: 10, arme: 'bombe', gros: 3, eclat: { pres: 20, n: 6, vitesse: 60, vie: 1, degats: 5 } })
    const premier = menaceAIntercepter(cfg, w, 60, (40 * Math.PI) / 180)?.id
    const abattus: number[] = []
    let fin = 0
    for (let i = 0; i < 60 * 1.6; i++) {
      fixe()
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'projectileAbattu') (abattus.push(Math.round(ev.x)), (fin = w.t))
    }
    return { premier, abattus, fin, intercepteur: intercepteur(cfg) }
  }
  const sans = essai(false)
  const avec = essai(true)
  verifier(`l'Interception, de face, sans recharge : abattus ${sans.abattus.length} (2 — les deux de face qui menacent ; ni celui de dos, ni celui de côté, ni celui qui passe à côté), le dernier à ${sans.fin.toFixed(2)} s (moins d'une demi-seconde) ; l'aile qui intercepte : ${sans.intercepteur} (0) ; une bombe de face d'abord : ${avec.premier === 9006}`, sans.abattus.length === 2 && sans.fin < 0.5 && sans.intercepteur === 0 && avec.premier === 9006)
}

// LE REBOND (Keko, 30/11 — voir `Arme.rebond`) : un coup critique ricoche sur l'ennemi le plus proche, ses dégâts entiers ;
// critique à son tour, il ricoche encore — sur celui d'avant aussi —, huit fois au plus. Tout critique : deux ennemis à
// 40 l'un de l'autre, la balle va et vient, huit rebonds ; un ennemi seul, aucun ; jamais critique, aucun.
{
  const essai = (critique: boolean, deux: boolean): { rebonds: number; perdus: number[] } => {
    const arme = { id: 'mitraille', cadence: 99, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, rebond: { portee: 80, max: 8 } } as Arme
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, critiqueToujours: critique, armes: [arme], passifs: { ...VAISSEAU.passifs, critique: 0, critiqueFacteur: 1.5 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 7)
    w.invasion.prochainA = 1e9
    w.armesA = [0]
    const ins = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
    w.ennemis.push(ins(9101, 60, 0), ...(deux ? [ins(9102, 60, 40)] : []))
    let rebonds = 0
    for (let i = 0; i < 60 * 1.5; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      rebonds += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((x) => x.type === 'rebondDeBalle').length
    }
    return { rebonds, perdus: w.ennemis.filter((e) => e.id >= 9101).map((e) => Math.round(1e6 - e.pv)) }
  }
  const chaine = essai(true, true)
  const seul = essai(true, false)
  const jamais = essai(false, true)
  verifier(`le Rebond : tout critique, deux ennemis, ${chaine.rebonds} rebonds (8), perdus ${chaine.perdus.join(' / ')} (15 × 5 et 15 × 4 : chaque coup entier, critique) ; un ennemi seul, ${seul.rebonds} (0) ; jamais critique, ${jamais.rebonds} (0)`, chaine.rebonds === 8 && chaine.perdus[0] === 75 && chaine.perdus[1] === 60 && seul.rebonds === 0 && jamais.rebonds === 0)
}

// LE BOUT PORTANT (Keko, 30/11 — voir `Arme.boutPortant`) : +100 % au contact, rien à la portée, en ligne droite entre les
// deux — de bord à bord. Une balle de 10, un ennemi au contact, à mi-portée, à 90 (au-delà, son centre sort de la portée).
{
  const coup = (loin: number): number => {
    const arme = { id: 'mitraille', cadence: 99, degats: 10, portee: 100, vitesse: 3000, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, boutPortant: { max: 1 } } as Arme
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [arme], passifs: { ...VAISSEAU.passifs, critique: 0 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 8)
    w.invasion.prochainA = 1e9
    w.armesA = [0]
    const e: Ennemi = { id: 9201, corps: { ...nouveauVaisseau(), x: 0, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    e.corps.x = cfg.rayon + rayonDe(cfg, e) + loin
    w.ennemis.push(e)
    for (let i = 0; i < 30; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return Math.round(1e6 - e.pv)
  }
  const [contact, mi, bout] = [coup(0), coup(50), coup(90)]
  verifier(`le Bout portant : une balle de 10 au contact ${contact} (20), à mi-portée ${mi} (15), à 90 ${bout} (11)`, contact === 20 && mi === 15 && bout === 11)
}

// LE SILO SUR LE VERROU (Keko, 30/11 — voir `Arme.parLeHaut`) : un ennemi verrouillé à 160 — plus loin que les 120 de
// l'arme —, un autre juste devant lui, sur la ligne : verrouillé, les missiles passent par le haut et touchent la cible,
// pas celui de devant ; sans verrou, la cible est hors de portée, le plus proche est visé
{
  const essai = (verrou: boolean): { loin: number; devant: number; silos: number } => {
    const arme = { id: 'minimissile', cadence: 0.5, degats: 50, portee: 120, vitesse: 300, vie: 2, dispersion: 0, guide: true, zone: { rayon: 6 }, parLeHaut: { portee: 200, montee: 0.45, chute: 0.75 } } as Arme
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [arme], passifs: { ...VAISSEAU.passifs, critique: 0 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 9)
    w.invasion.prochainA = 1e9
    w.armesA = [0]
    const ins = (id: number, x: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
    const loin = ins(9301, 160)
    const devant = ins(9302, 100)
    w.ennemis.push(loin, devant)
    if (verrou) w.verrou = loin.id
    let silos = 0
    for (let i = 0; i < 60 * 3; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      silos += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((x) => x.type === 'silo').length
    }
    return { loin: Math.round(1e6 - loin.pv), devant: Math.round(1e6 - devant.pv), silos }
  }
  const avec = essai(true)
  const sans = essai(false)
  verifier(`le Silo sur le verrou : verrouillé à 160, ${avec.silos} missiles par le haut en 3 s, la cible perd ${avec.loin}, celui de devant ${avec.devant} (0) ; sans verrou, ${sans.silos} par le haut, la cible lointaine perd ${sans.loin} (0), celui de devant ${sans.devant}`, avec.silos >= 4 && avec.loin > 0 && avec.devant === 0 && sans.silos === 0 && sans.loin === 0 && sans.devant > 0)
}

// LE SILO FRAPPE COMME UN MISSILE (Keko, 10/12 : « on va lui donner les mêmes choses qu'un missile direct… et transformer
// son souffle en une zone à 360 » — voir `souffler`, `SOUFFLE_DU_SILO`) : le coup direct sur sa cible, la Ventouse sur
// un critique, et le Souffle tout autour — un insecte de chaque côté de la cible, hors de l'explosion, est pris
{
  const arme = { id: 'minimissile', cadence: 0.5, degats: 50, portee: 120, vitesse: 300, vie: 2, dispersion: 0, guide: true, zone: { rayon: 6, degats: 20 }, parLeHaut: { portee: 200, montee: 0.45, chute: 0.75 }, souffle: { allonge: 2.8, ouverture: 0.45, part: 0.6 }, ventouse: { delai: 1, rayon: 14, part: 0.75 } } as Arme
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [arme], passifs: { ...VAISSEAU.passifs, critique: 10 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 9)
  w.invasion.prochainA = 1e9
  w.armesA = [0]
  const ins = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  const cible = ins(9311, 160, 0)
  const avant = ins(9312, 148.5, 0)
  const apres = ins(9313, 171.5, 0)
  w.ennemis.push(cible, avant, apres)
  w.verrou = cible.id
  let couronnes = 0
  let collees = 0
  let parSouffle = [0, 0]
  for (let i = 0; i < 60 * 1.5; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    const pv0 = [avant.pv, apres.pv]
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'souffle' && ev.ouverture >= Math.PI - 1e-9) couronnes++
    // (ce que les voisins perdent à l'image de la couronne — la Ventouse explose plus tard)
    if (couronnes === 1 && parSouffle[0] === 0) parSouffle = [pv0[0] - avant.pv, pv0[1] - apres.pv]
    collees = Math.max(collees, w.obus.filter((o) => o.collee !== undefined).length)
  }
  verifier(`le Silo frappe comme un missile : la cible perd ${Math.round(1e6 - cible.pv)} (au moins son coup direct, 50), une Ventouse collée (${collees}), ${couronnes} souffle en couronne ; à la couronne, l'insecte devant elle perd ${Math.round(parSouffle[0])}, celui derrière ${Math.round(parSouffle[1])}`, 1e6 - cible.pv >= 50 && collees > 0 && couronnes > 0 && parSouffle[0] > 0 && parSouffle[1] > 0)
}

// L'EMBALLEMENT (Keko, 26/11 — voir `Arme.emballement`) : à tirer sans s'arrêter, la cadence double en 4 s ; un arrêt de
// plus de 0,5 s, et elle repart de la base
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'mitraille', cadence: 0.2, degats: 1, portee: 150, vitesse: 600, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, emballement: { max: 2, duree: 4, repit: 0.5 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 850, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  const tirs = (secondes: number): number => {
    let n = 0
    for (let i = 0; i < 60 * secondes; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'obus') n++
    return n
  }
  const debut = tirs(1)
  tirs(3)
  const lance = tirs(1)
  e.corps.x = 1000
  tirs(1)
  e.corps.x = 60
  const repris = tirs(1)
  verifier(`l'Emballement : ${debut} tirs la première seconde (5), ${lance} la cinquième (10), ${repris} après un arrêt d'une seconde (5)`, debut >= 5 && debut <= 6 && lance >= 9 && lance <= 11 && repris >= 5 && repris <= 6)
}

// LA DÉSIGNATION NE MARQUE PAS LES ROCHES (Keko, 26/11 : « la carte spéciale marquage ne doit pas affecter les astéroïdes ») :
// une roche seule, visée et blessée à chaque coup, tout critique — jamais marquée
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'escorte', cadence: 0.1, degats: 10, portee: 150, vitesse: 600, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, designation: { duree: 3, bonus: 0.25 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: TOUT_CRITIQUE } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const roche: Ennemi = { id: 897, corps: { ...nouveauVaisseau(), x: 50, y: 0 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 5, angle0: 0, vitesseAngulaire: 0, pvMax: 1e9 } }
  w.ennemis.push(roche)
  let crits = 0
  for (let i = 0; i < 120; i++) {
    roche.corps = { ...roche.corps, x: 50, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiTouche' && ev.critique) crits++
  }
  verifier(`la Désignation sur une roche : ${crits} critiques (plusieurs), marquée ${roche.designeA !== undefined} (false)`, crits > 3 && roche.designeA === undefined)
}

// LA DÉSIGNATION (Keko, 24/11 — voir `Arme.designation`) : un critique de l'arme qui désigne marque l'insecte 3 s ; une
// autre arme, à 0 % de critique, en fait alors environ 25 % sur lui — et 0 sur un insecte non désigné
{
  const cfgDe = (arme: Partial<Arme>, critique: number): ConfigVaisseau => ({ ...VAISSEAU, coque: 1e9, armes: [{ id: 'escorte', cadence: 0.05, degats: 1, portee: 150, vitesse: 600, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, ...arme } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: critique >= 1 ? TOUT_CRITIQUE : critique } })
  const insecte = (): Ennemi => ({ id: 830, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  // (le marquage)
  const cm = cfgDe({ designation: { duree: 3, bonus: 0.25 } }, 1)
  const wm = nouveauMonde(cm, 5)
  wm.invasion.prochainA = 1e9
  const em = insecte()
  wm.ennemis.push(em)
  for (let i = 0; i < 20; i++) avancerLeMonde(cm, wm, 1 / 60, { x: 0, y: 0 })
  const marque = (em.designeA ?? -1) - wm.t
  // (le taux de critiques d'une autre arme sur un désigné, et sur un insecte sain)
  const taux = (designe: boolean, elleMeme = false): number => {
    const ca = cfgDe(elleMeme ? { designation: { duree: 3, bonus: 0.25 } } : { id: 'canon' }, 0)
    const w = nouveauMonde(ca, 7)
    w.invasion.prochainA = 1e9
    const e = insecte()
    w.ennemis.push(e)
    let coups = 0
    let crits = 0
    for (let i = 0; i < 60 * 30; i++) {
      if (designe) (e.designeA = w.t + 3), (e.designeBonus = 0.25)
      for (const ev of avancerLeMonde(ca, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiTouche') (coups += 1), (crits += ev.critique ? 1 : 0)
    }
    return crits / Math.max(1, coups)
  }
  const [avec, sans, boucle] = [taux(true), taux(false), taux(true, true)]
  // (… PAS L'ARME QUI DÉSIGNE — Keko, 24/11 : « sinon c'est une boucle »)
  verifier(`la désignation : un critique marque l'insecte (${marque.toFixed(2)} s qui restent, vers 3) ; une autre arme à 0 % y fait ${(avec * 100).toFixed(0)} % de critiques (vers 25), ${(sans * 100).toFixed(0)} % sur un insecte sain (0) ; l'escorte elle-même, ${(boucle * 100).toFixed(0)} % (0)`, marque > 2.5 && marque <= 3 && Math.abs(avec - 0.25) < 0.06 && sans === 0 && boucle === 0)
}

// LES MISSILES DE L'ESCORTE (Keko, 25/11 — voir `Arme.missiles`) : un mini-avion, sa cible à portée, tire des missiles
// guidés au lieu de ses balles, à sa cadence ; ils portent la corrosion de l'arme, pas ses traversées, et explosent
{
  const cm = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'escorte', cadence: 2, degats: 60, portee: 110, vitesse: 320, vie: 0.5, dispersion: 0, guide: false, tousSens: true, orbite: { rayon: 30, vitesse: 2.6, phase: 0, formation: { x: -5, y: -16 }, ailier: true }, perforant: true, corrosif: { duree: 3, bonus: 0.2 }, missiles: { rayon: 11, vitesse: 140, vie: 1.6 } } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cm, 9)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 840, corps: { ...nouveauVaisseau(), x: 70, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  let lances = 0
  let explosions = 0
  let balles = 0
  let bon = true
  for (let i = 0; i < 60 * 5; i++) {
    for (const ev of avancerLeMonde(cm, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'obus' && ev.arme === 'minimissile') lances += 1
      if (ev.type === 'explosionDeZone' && ev.arme === 'escorte') explosions += 1
    }
    for (const o of w.obus) if (o.missile !== true) balles += 1
    for (const o of w.obus) if (o.missile === true && (o.ronge === undefined || o.perce !== undefined || o.zone?.rayon !== 11 || !o.guide)) bon = false
  }
  verifier(`les missiles de l'escorte : ${lances} tirés en 5 s (3), aucune balle (${balles}), ${explosions} explosions, rongeants et sans traversée (${bon})`, lances === 3 && balles === 0 && explosions >= 2 && bon)
}

// LA CHASSE DE L'ESCORTE (Keko, 25/11 — voir `orbite.chasse`) : un moucheron à 40 du vaisseau, un cuirassier à 140, un
// autre à 200 (hors de la laisse, 160) : les deux avions vont tourner autour du cuirassier à 140 et le touchent ; le
// moucheron verrouillé, ils y vont ; LE CUIRASSIER HORS DE LA LAISSE verrouillé, ils y vont aussi (Keko : « ils ne la
// lâchent jamais ») ; sans la carte, ailiers, ils restent en formation
{
  const escadrille = (chasse: boolean): Arme[] => [0, 1].map((k) => ({ id: 'escorte', cadence: 0.45, degats: 24, portee: 110, vitesse: 320, vie: 0.5, dispersion: 0, guide: false, tousSens: true, place: 20 + k, orbite: { rayon: 30, vitesse: 2.6, phase: k * Math.PI, vol: 230, braquage: 9, autour: 34, formation: { x: -5, y: k === 0 ? -16 : 16 }, ...(chasse ? { ailier: false, chasse: true, laisse: 160 } : { ailier: true }) } }) as Arme)
  const essai = (chasse: boolean, verrou: number | null): { pres: number; loin: number; horsLaisse: number; dist: number[] } => {
    const cm = { ...VAISSEAU, coque: 1e9, armes: escadrille(chasse), champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, cuirassier: { ...VAISSEAU.invasion.cuirassier, attaques: { ...VAISSEAU.invasion.cuirassier.attaques, vue: 0 } } }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
    const w = nouveauMonde(cm, 11)
    w.invasion.prochainA = 1e9
    const insecte = (id: number, x: number, sorte?: SorteDInsecte): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(sorte === undefined ? {} : { sorte }) })
    const [moucheron, cuirassier, lointain] = [insecte(850, 40), insecte(851, 140, 'cuirassier'), insecte(852, -200, 'cuirassier')]
    w.ennemis.push(moucheron, cuirassier, lointain)
    w.verrou = verrou
    for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cm, w, 1 / 60, { x: 0, y: 0 })
    const cible = verrou === 850 ? moucheron : verrou === 852 ? lointain : cuirassier
    return { pres: 1e9 - moucheron.pv, loin: 1e9 - cuirassier.pv, horsLaisse: 1e9 - lointain.pv, dist: w.drones.map((d) => Math.round(Math.hypot(d.x - cible.corps.x, d.y - cible.corps.y))) }
  }
  const [libre, verrouille, auLoin, ailiers] = [essai(true, null), essai(true, 850), essai(true, 852), essai(false, null)]
  // (le moucheron est sur leur route : une balle peut le toucher en passant)
  verifier(`la chasse : les avions tournent autour du cuirassier (à ${libre.dist.join(', ')}, vers 34), il prend ${libre.loin}, le moucheron ${libre.pres} (au plus une balle), celui hors de la laisse ${libre.horsLaisse} (0) ; le moucheron verrouillé, ils y vont (à ${verrouille.dist.join(', ')}) ; celui à 200 verrouillé, hors de la laisse, aussi (à ${auLoin.dist.join(', ')}, il prend ${auLoin.horsLaisse}) ; sans la carte, ils restent en formation (à ${ailiers.dist.join(', ')} du cuirassier, plus de 100)`, libre.dist.every((x) => Math.abs(x - 34) < 10) && libre.loin > 0 && libre.pres <= 24 && libre.horsLaisse === 0 && verrouille.dist.every((x) => Math.abs(x - 34) < 10) && auLoin.dist.every((x) => Math.abs(x - 34) < 10) && auLoin.horsLaisse > 0 && ailiers.dist.every((x) => x > 100))
}

// LA CADENCE MONTANTE DE L'ESCORTE (Keko, 25/11, à la place du Kamikaze — voir `Arme.montee`) : un avion, un cuirassier
// à 60 ; ses balles par seconde, de 0 à 1 s puis de 4 à 5 s (la cadence montée à ×3) ; à 5 s, le cuirassier part et un
// autre vient : de 5 à 6 s, elle est retombée ; sans la carte, rien ne monte
{
  const essai = (montee: boolean): number[] => {
    const cm = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'escorte', cadence: 0.45, degats: 24, portee: 110, vitesse: 320, vie: 0.5, dispersion: 0, guide: false, tousSens: true, place: 20, orbite: { rayon: 30, vitesse: 2.6, phase: 0, vol: 230, braquage: 9, autour: 34, formation: { x: -5, y: -16 }, ailier: true }, ...(montee ? { montee: { max: 3, duree: 3 } } : {}) } as Arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } } as ConfigVaisseau
    const w = nouveauMonde(cm, 13)
    w.invasion.prochainA = 1e9
    const insecte = (id: number, x: number, sorte?: SorteDInsecte): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(sorte === undefined ? {} : { sorte }) })
    w.ennemis.push(insecte(870, 60, 'cuirassier'))
    const tirs = [0, 0, 0]
    for (let i = 0; i < 60 * 6; i++) {
      if (i === 60 * 5) w.ennemis = [insecte(871, 60, 'cuirassier')]
      const s = i < 60 ? 0 : i >= 60 * 4 && i < 60 * 5 ? 1 : i >= 60 * 5 ? 2 : -1
      for (const ev of avancerLeMonde(cm, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'obus' && ev.arme === 'escorte' && s >= 0) tirs[s]++
    }
    return tirs
  }
  const [avec, sans] = [essai(true), essai(false)]
  verifier(`la cadence montante : ${avec.join(' / ')} balles (0-1 s, 4-5 s, 5-6 s sur une autre cible : peu, environ ×3, de nouveau peu) ; sans la carte ${sans.join(' / ')}`, avec[1] >= 2.5 * sans[1] && avec[0] <= sans[0] + 1 && avec[2] <= sans[2] + 1 && Math.abs(sans[1] - sans[0]) <= 1)
}

// LA BALLE PERFORANTE RONGE (Keko, 24/11 : « l'élément s'applique à toutes les variations ») : une balle acide qui
// traverse deux insectes en ligne les ronge tous les deux
{
  const arme = { id: 'escorte', cadence: 99, degats: 10, portee: 150, vitesse: 300, vie: 1, dispersion: 0, guide: false, tousSens: true, infaillible: true, perforant: true, corrosif: { duree: 3, bonus: 0.2 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, cap: 0 }
  const es = [60, 110].map((x, k): Ennemi => ({ id: 820 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...es)
  for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const ronges = es.map((e) => (e.acide !== undefined && e.acide.jusque > w.t ? 'R' : '-')).join('')
  verifier(`la balle perforante acide ronge les deux insectes traversés (${ronges}, RR)`, ronges === 'RR')
}

// LE CHAPELET (Keko, 26/11 — voir `Arme.chapelet`) : la grenade explose sur l'insecte à 90, puis deux fois de plus, 0,15 s
// l'une après l'autre, en ligne dans son sens, à un rayon de la précédente (28, puis 22,4), ×0,8 la taille (22,4 puis
// 17,92), à 60 % ; l'insecte, au centre de la première, est dans la deuxième (28 ≤ 22,4 + son rayon), pas dans la
// troisième (50,4) : il perd 34 puis 20 ; pas de quatrième
{
  const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, chapelet: { nombre: 2, delai: 0.15, ecart: 1, taille: 0.8, part: 0.6 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 810, corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  w.verrou = e.id
  const zones:{ x: number; y: number; t: number; pv: number; rayon: number }[] = []
  for (let i = 0; i < 60 * 3; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') zones.push({ x: ev.x, y: ev.y, t: w.t, pv: 1e6 - e.pv, rayon: ev.rayon })
  const pas = zones.slice(1).map((z, k) => Math.hypot(z.x - zones[k].x, z.y - zones[k].y))
  const enLigne = zones.length === 3 && Math.abs(Math.atan2(zones[1].y - zones[0].y, zones[1].x - zones[0].x) - Math.atan2(zones[2].y - zones[1].y, zones[2].x - zones[1].x)) < 1e-6 && zones[1].x > zones[0].x
  verifier(`le chapelet : ${zones.length} explosions (3), à ${zones.slice(1).map((z, k) => (z.t - zones[k].t).toFixed(2)).join(' et ')} s d'écart (0,15), en ligne, devant (${enLigne}), à ${pas.map((p) => p.toFixed(1)).join(' puis ')} (28 puis 22,4), de rayon ${zones.map((z) => z.rayon.toFixed(1)).join(', ')} (28, 22,4, 17,9) ; l'insecte perd ${zones.map((z) => z.pv).join(' puis ')} (34, 54, 54)`, zones.length === 3 && zones.slice(1).every((z, k) => Math.abs(z.t - zones[k].t - 0.15) < 0.04) && enLigne && Math.abs(pas[0] - 28) < 1e-6 && Math.abs(pas[1] - 22.4) < 1e-6 && Math.abs(zones[2].rayon - 17.92) < 1e-6 && zones[0].pv === 34 && zones[1].pv === 54 && zones[2].pv === 54)
}

// LA RAFALE EN DEMI-CERCLE (Keko, 24/11) : six grenades à 36° l'une de l'autre, lancées vers un insecte à 90 : six
// explosions, toutes à 90 du vaisseau, de -90° à +90° autour de la visée
{
  const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, gerbe: { nombre: 6, ecart: Math.PI / 5 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 800, corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  w.verrou = 800
  const angles: number[] = []
  const distances: number[] = []
  for (let i = 0; i < 60 * 2 && angles.length < 6; i++)
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      if (ev.type === 'explosionDeZone') angles.push((Math.atan2(ev.y, ev.x) * 180) / Math.PI), distances.push(Math.hypot(ev.x, ev.y))
  angles.sort((p, q) => p - q)
  verifier(`la rafale en demi-cercle : ${angles.length} explosions (6), de ${angles[0]?.toFixed(0)}° à ${angles[angles.length - 1]?.toFixed(0)}° (-90 à 90), à ${Math.min(...distances).toFixed(0)}–${Math.max(...distances).toFixed(0)} du vaisseau (vers 90)`, angles.length === 6 && Math.abs(angles[0] + 90) < 4 && Math.abs(angles[5] - 90) < 4 && distances.every((d) => Math.abs(d - 90) < 12))
}

// SANS CIBLE, DROIT DEVANT (Keko, 24/11 — voir `Arme.sansCible`) : aucun insecte, le vaisseau tourné vers la droite —
// l'obusier tombe à 105 devant (0,7 × 150), la grenade à 77 (0,7 × 110), la boule tesla part vers la droite ; une arme
// sans `sansCible` (le laser) ne tire pas
{
  const tir = (a: Partial<Arme>): { x: number; y: number } | null => {
    const arme = { cadence: 99, degats: 10, portee: 150, vitesse: 110, vie: 2, dispersion: 0, guide: false, tousSens: true, ...a } as Arme
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.vaisseau = { ...w.vaisseau, cap: 0 }
    for (let i = 0; i < 60 * 3; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') return { x: ev.x, y: ev.y }
      if (w.spheres.length > 0 && i > 30) return { x: w.spheres[0].x, y: w.spheres[0].y }
      if (a.zone === undefined && a.sphere === undefined && w.obus.length > 0) return { x: w.obus[0].x, y: w.obus[0].y }
    }
    return null
  }
  const obus = tir({ id: 'obusier', zone: { rayon: 40 }, cloche: { vol: 0.8 }, sansCible: { portee: 0.7 } })
  const grenade = tir({ id: 'grenades', portee: 110, vitesse: 150, vie: 1.2, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, sansCible: { portee: 0.7 } })
  const boule = tir({ id: 'tesla', portee: 120, sphere: { vitesse: 45, duree: 3, rayon: 42, periode: 0.6, vitesseTir: 0, foudre: { cibles: 3 } }, sansCible: { portee: 0.7 } })
  const laser = tir({ id: 'laser', portee: 120, vitesse: 420, vie: 0.7 })
  const devant = (p: { x: number; y: number } | null, x: number): boolean => p !== null && Math.abs(p.x - x) < 8 && Math.abs(p.y) < 3
  verifier(`sans cible, droit devant : l'obus tombe à ${obus?.x.toFixed(0)}, ${obus?.y.toFixed(0)} (105, 0), la grenade à ${grenade?.x.toFixed(0)}, ${grenade?.y.toFixed(0)} (77, 0), la boule file vers ${boule?.x.toFixed(0)}, ${boule?.y.toFixed(0)} (devant) ; le laser ${laser === null ? 'ne tire pas' : 'tire'}`, devant(obus, 105) && devant(grenade, 77) && boule !== null && boule.x > 20 && Math.abs(boule.y) < 3 && laser === null)
  // (LA BALISE LASER AUSSI — Keko, 25/11 : « que le laser soit lancé même en l'absence d'ennemis » : elle se pose à 77
  // devant, 0,7 × 110 ; sans `sansCible`, elle ne part pas)
  const pose = (avec: boolean): { x: number; y: number } | null => {
    const lien = { id: 'lien', cadence: 5, degats: 128, portee: 110, vitesse: 0, vie: 0, dispersion: 0, guide: false, tousSens: true, lien: { duree: 4, vol: 0.7, epaisseur: 2 }, ...(avec ? { sansCible: { portee: 0.7 } } : {}) } as Arme
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [lien], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.vaisseau = { ...w.vaisseau, cap: 0 }
    for (let i = 0; i < 60 * 2; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'balisePosee') return { x: ev.x, y: ev.y }
    return null
  }
  const [balise, sansBalise] = [pose(true), pose(false)]
  verifier(`sans cible, la balise laser se pose à ${balise?.x.toFixed(0)}, ${balise?.y.toFixed(0)} (77, 0) ; sans \`sansCible\`, ${sansBalise === null ? 'elle ne part pas' : 'elle part'}`, devant(balise, 77) && sansBalise === null)
}

// L'ÉTOURDISSEMENT (Keko, 24/11 — voir `Arme.etourdissement`) : tout critique, la cible et le voisin dans l'explosion sont
// étourdis 1 s ; la couronne hors de la zone, que seuls les éclats atteignent, ne l'est pas (« l'explosion initiale, pas
// les fragments ») ; sans critique, personne
{
  const etourdis = (critique: number): { zone: number; couronne: number; touchesParEclats: number } => {
    const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, etourdissement: { duree: 1 }, fragments: { nombre: 6, degats: 8, vitesse: 160, vie: 0.25 } }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: critique >= 1 ? TOUT_CRITIQUE : critique } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const places: [number, number][] = [[90, 0], [90, 15], ...Array.from({ length: 12 }, (_, k): [number, number] => [90 + Math.cos((k / 12) * Math.PI * 2) * 36, Math.sin((k / 12) * Math.PI * 2) * 36])]
    const es = places.map(([x, y], k): Ennemi => ({ id: 790 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    let explose = -1
    for (let i = 0; i < 400; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone' && explose < 0) explose = w.t
      if (explose > 0 && w.t > explose + 0.3) break
    }
    const etourdi = (e: Ennemi): boolean => (e.figeA ?? -1) > w.t && e.fige === 'etourdi'
    return { zone: es.slice(0, 2).filter(etourdi).length, couronne: es.slice(2).filter(etourdi).length, touchesParEclats: es.slice(2).filter((e) => e.pv < 1e6).length }
  }
  const [tout, rien] = [etourdis(1), etourdis(0)]
  verifier(`l'étourdissement : tout critique, ${tout.zone} étourdis dans l'explosion (2) ; la couronne touchée par ${tout.touchesParEclats} éclats, ${tout.couronne} étourdi (0) ; sans critique, ${rien.zone} (0)`, tout.zone === 2 && tout.touchesParEclats >= 3 && tout.couronne === 0 && rien.zone === 0)
}

// LE TÉLÉGUIDAGE (Keko, 24/11 — voir `Arme.teleguidage`) : une grenade lancée vers un insecte à 90 ; il se déplace à
// (90, 45) pendant le vol — sans la carte, elle explose à son point d'arrivée, 1,2 s après ; avec, elle fond sur lui et
// explose à son contact — AVANT SA MINUTERIE (01/12 : elle y va en courbe, quelques centièmes de plus qu'en ligne droite)
{
  const ou = (teleguidage: boolean): { x: number; y: number; t: number } | null => {
    const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, ...(teleguidage ? { teleguidage: { vitesse: 60 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 780, corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    w.verrou = e.id
    let lance = -1
    for (let i = 0; i < 400; i++) {
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'obus' && lance < 0) (lance = w.t), (e.corps = { ...e.corps, x: 90, y: 45 })
        if (ev.type === 'explosionDeZone') return { x: ev.x, y: ev.y, t: w.t - lance }
      }
    }
    return null
  }
  const [sans, avec] = [ou(false), ou(true)]
  verifier(`le téléguidage : sans la carte, la grenade explose à ${sans?.x.toFixed(0)}, ${sans?.y.toFixed(0)} au bout de ${sans?.t.toFixed(2)} s (90, 0, 1,2) ; avec, à ${avec?.x.toFixed(0)}, ${avec?.y.toFixed(0)} au bout de ${avec?.t.toFixed(2)} s (près de 90, 45, avant 1,2)`, sans !== null && Math.hypot(sans.x - 90, sans.y) < 6 && Math.abs(sans.t - 1.2) < 0.05 && avec !== null && Math.hypot(avec.x - 90, avec.y - 45) < 10 && avec.t < 1.15)
}

// LES MINES (Keko, 01/12 — voir `Arme.amorce`) : une grenade lancée vers un insecte à 90, qui part aussitôt à 300. Sans la
// carte, elle explose au bout de sa minuterie, 1,2 s ; avec, elle s'arme là, à l'arrêt, et attend : l'insecte revenu à 12
// d'elle à 2 s, elle explose, ses dégâts ×1,5 (34 → 51) ; personne ne revient, elle explose au bout de ses 4 s, 5,2 s.
// TÉLÉGUIDÉE, une mine reste immobile tant que personne n'est à sa vue (3 × 28) ; l'insecte revenu à 70, elle va à lui et
// explose. AVEC LE CHAPELET, ses deux explosions suivantes partent vers lui et ne sont pas des mines.
{
  type Essai = { explosions: { x: number; y: number; t: number }[]; perte: number; bougeAvant: number }
  const essai = (cartes: Record<string, unknown>, retour: [number, number] | null, avant: number): Essai => {
    const grenades = { id: 'grenades', cadence: 99, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 }, ...cartes }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 790, corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    w.verrou = e.id
    let lance = -1
    const r: Essai = { explosions: [], perte: 0, bougeAvant: 0 }
    let pose: [number, number] | null = null
    for (let i = 0; i < 480; i++) {
      // (au retour, l'insecte se pose à côté de la mine, du côté opposé au vaisseau)
      if (lance >= 0 && retour !== null && w.t - lance >= 2 && e.corps.x > 200) {
        const g = w.obus.find((o) => o.arme === 'grenades')
        if (g !== undefined) (pose = [g.x, g.y]), (e.corps = { ...e.corps, x: g.x + retour[0], y: g.y + retour[1] })
      }
      // (avant le retour, la mine armée ne bouge pas)
      if (lance >= 0 && w.t - lance > 1.3 && w.t - lance < 2) {
        const g = w.obus.find((o) => o.arme === 'grenades')
        if (g !== undefined && pose === null) r.bougeAvant = Math.max(r.bougeAvant, Math.hypot(g.vx, g.vy))
      }
      const pv = e.pv
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'obus' && lance < 0) (lance = w.t), (e.corps = { ...e.corps, x: 300, y: 0 })
        if (ev.type === 'explosionDeZone') r.explosions.push({ x: ev.x, y: ev.y, t: w.t - lance })
      }
      if (r.explosions.length === 1 && r.perte === 0) r.perte = pv - e.pv
      if (r.explosions.length > 0 && w.t - lance > r.explosions[0].t + avant) break
    }
    return r
  }
  const sans = essai({}, null, 0.1)
  const mine = essai({ amorce: { duree: 4, bonus: 1.5 } }, [12, 0], 0.1)
  const seule = essai({ amorce: { duree: 4, bonus: 1.5 } }, null, 0.1)
  // (… UN INSECTE À 24, DANS L'EXPLOSION MAIS HORS DE LA DÉTECTION — la moitié de la zone, `DETECTION_DE_LA_MINE` —, ne la déclenche pas)
  const lisiere = essai({ amorce: { duree: 4, bonus: 1.5 } }, [24, 0], 0.1)
  // (… ET LA DÉTECTION SUIT L'EXPLOSION — Keko, 01/12 : « toujours un pourcentage de la zone d'explosion » : la même
  // grenade à 56 de zone, comme sous des cartes « Zone / portée » ; l'insecte à 24 la déclenche)
  const grande = essai({ amorce: { duree: 4, bonus: 1.5 }, zone: { rayon: 56 } }, [24, 0], 0.1)
  const guette = essai({ amorce: { duree: 4, bonus: 1.5 }, teleguidage: { vitesse: 60 } }, [70, 0], 0.1)
  const ligne = essai({ amorce: { duree: 4, bonus: 1.5 }, chapelet: { nombre: 2, delai: 0.15, ecart: 1, taille: 0.8, part: 0.6 } }, [0, 12], 0.6)
  const t = (x: Essai): string => x.explosions.map((e) => e.t.toFixed(2)).join(' / ')
  verifier(`les mines : sans la carte, l'explosion à ${t(sans)} s (1,2) ; avec, rien à 1,2, elle attend sans bouger (${mine.bougeAvant.toFixed(1)}) et explose au retour de l'insecte à ${t(mine)} s (juste après 2), ${mine.perte} de dégâts (51) ; seule, à ${t(seule)} s (5,2)`, Math.abs(sans.explosions[0].t - 1.2) < 0.05 && mine.explosions[0].t > 2 && mine.explosions[0].t < 2.1 && mine.bougeAvant === 0 && mine.perte === 51 && Math.abs(seule.explosions[0].t - 5.2) < 0.06)
  verifier(`un insecte à 24 de la mine, dans son explosion (28) mais pas dans sa détection (14) : elle n'éclate qu'au bout de ses 4 s, à ${t(lisiere)} s (5,2)`, Math.abs(lisiere.explosions[0].t - 5.2) < 0.06)
  verifier(`la détection suit l'explosion : à 56 de zone, l'insecte à 24 la déclenche à ${t(grande)} s (juste après 2) — à 28, non`, grande.explosions[0].t > 2 && grande.explosions[0].t < 2.1)
  verifier(`une mine téléguidée : immobile sans personne à sa vue (${guette.bougeAvant.toFixed(1)}), l'insecte revenu à 70 elle va à lui et explose à ${t(guette)} s (après 2, avant 3)`, guette.bougeAvant === 0 && guette.explosions[0].t > 2.05 && guette.explosions[0].t < 3)
  const [e0, e1, e2] = ligne.explosions
  verifier(`une mine en chapelet : trois explosions (${ligne.explosions.length}), à ${t(ligne)} s, la ligne vers l'insecte qui l'a déclenchée (${e0 === undefined || e1 === undefined ? '?' : ((Math.atan2(e1.y - e0.y, e1.x - e0.x) * 180) / Math.PI).toFixed(0)}°, 90°), les suivantes 0,15 s l'une après l'autre — pas des mines`, ligne.explosions.length === 3 && e1 !== undefined && e2 !== undefined && Math.abs(Math.atan2(e1.y - e0.y, e1.x - e0.x) - Math.PI / 2) < 0.05 && Math.abs(e1.t - e0.t - 0.15) < 0.03 && Math.abs(e2.t - e1.t - 0.15) < 0.03)
}

// L'ONDE DE CHOC (Keko, 24/11 — voir `Arme.onde`) : l'explosion de 60 sur 40 libère une onde jusqu'à 120 (3 × 40) en
// 1 s, à 30 % : la cible prend 60 + 18 ; un insecte à 80, hors de l'explosion, 18, un peu après, et il brûle
// (Incendiaires) ; un à 140, rien ; l'onde s'éteint
{
  const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, incendiaire: { duree: 3, dps: 0 }, onde: { portee: 3, part: 0.3, duree: 1 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const es = [[120, 0], [120, 80], [120, 140]].map(([x, y], k): Ennemi => ({ id: 697 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...es)
  w.verrou = es[0].id
  let explosionA = -1
  let mediane = -1
  for (let i = 0; i < 60 * 3; i++) {
    const avant = es[1].pv
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone' && explosionA < 0) explosionA = w.t
    if (avant === 1e6 && es[1].pv < 1e6) mediane = w.t
    if (explosionA > 0 && w.t > explosionA + 1.1) break
  }
  const pris = es.map((e) => 1e6 - e.pv)
  const brule = (es[1].bruleA ?? -1) > w.t
  verifier(`l'onde de choc : la cible prend ${pris[0]} (78), celui à 80 ${pris[1]} (18) ${(mediane - explosionA).toFixed(2)} s après l'explosion (vers 0,63) et brûle (${brule}), celui à 140 ${pris[2]} (0) ; ${w.ondes.length} onde reste (0)`, pris[0] === 78 && pris[1] === 18 && mediane - explosionA > 0.55 && mediane - explosionA < 0.72 && brule && pris[2] === 0 && w.ondes.length === 0)
}

// L'OBUS INCENDIAIRE (Keko, 24/11 : « on garde les dégâts et on inflige enflammé en plus ») : l'explosion blesse comme
// avant ET enflamme tout ce qui est dans sa zone — la cible et son voisin à 30 ; celui à 70, hors de la zone de 40, rien
{
  const obusier = { id: 'obusier', cadence: 2.4, degats: 62, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, incendiaire: { duree: 3, dps: 10 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const pv0 = 1e6
  const [cible, voisin, loin] = [0, 30, 70].map((y, k): Ennemi => ({ id: 650 + k, corps: { ...nouveauVaisseau(), x: 120, y }, pv: pv0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(cible, voisin, loin)
  w.verrou = cible.id
  let explose = false
  for (let i = 0; i < 400 && !explose; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') explose = true
  const brule = (e: Ennemi): boolean => (e.bruleA ?? -1) > w.t
  verifier(`l'obus incendiaire : la cible perd ${pv0 - cible.pv} (62 au moins) et brûle (${brule(cible)}), le voisin à 30 perd ${pv0 - voisin.pv} et brûle (${brule(voisin)}) ; celui à 70, ${pv0 - loin.pv} et ${brule(loin)}`, explose && pv0 - cible.pv >= 62 && brule(cible) && voisin.pv < pv0 && brule(voisin) && loin.pv === pv0 && !brule(loin))
}

// LA GRAPPE ET LA RÉPLIQUE DE L'OBUSIER (Keko, 24/11 — voir `Arme.grappe`, `Arme.replique`) : en grappe, l'obus lâche au
// sommet trois mini-obus qui explosent avec lui, à 40 de son point de chute, sur 20, pour 40 % ; en réplique, chaque
// insecte frappé d'un critique explose autour de lui (15, 30 %) — deux insectes collés, tous deux critiques : deux petites
// explosions, chacune touche l'autre, aucune n'en relance ; sans critique, aucune
{
  const essai = (a: Partial<Arme>, critique: number): { zones: { x: number; y: number; rayon: number; t: number }[]; petites: number; pris: number; voisin: number } => {
    const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, ...a }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: critique >= 1 ? TOUT_CRITIQUE : critique } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const cible: Ennemi = { id: 660, corps: { ...nouveauVaisseau(), x: 120, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    const voisin: Ennemi = { ...cible, id: 661, corps: { ...nouveauVaisseau(), x: 120, y: 12 }, pv: 1e6 }
    w.ennemis.push(cible, voisin)
    w.verrou = cible.id
    const zones: { x: number; y: number; rayon: number; t: number }[] = []
    let petites = 0
    for (let i = 0; i < 60 * 3.5; i++)
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'explosionDeZone') zones.push({ x: ev.x, y: ev.y, rayon: ev.rayon, t: w.t })
        if (ev.type === 'detonation') petites++
      }
    return { zones, petites, pris: 1e6 - cible.pv, voisin: 1e6 - voisin.pv }
  }
  const g = essai({ grappe: { nombre: 3, part: 0.4, zone: 0.5, ecart: 1 } }, 0)
  const grande = g.zones.find((z) => z.rayon === 40)
  const minis = g.zones.filter((z) => z.rayon === 20)
  const ecarts = grande === undefined ? [] : minis.map((z) => Math.hypot(z.x - grande.x, z.y - grande.y))
  verifier(`la grappe : ${g.zones.length} explosions (4), trois de 20 à ${ecarts.map((d) => d.toFixed(0)).join(', ')} de la grande (40), en même temps (${minis.every((z) => Math.abs(z.t - (grande?.t ?? -9)) < 0.05)}) ; la cible prend ${g.pris} (60, et 24 par mini-obus qui l'atteint)`, g.zones.length === 4 && grande !== undefined && minis.length === 3 && ecarts.every((d) => Math.abs(d - 40) < 3) && minis.every((z) => Math.abs(z.t - grande.t) < 0.05) && g.pris >= 60)
  const r = essai({ replique: { rayon: 15, part: 0.3 } }, 1)
  const sans = essai({ replique: { rayon: 15, part: 0.3 } }, 0)
  // (L'ÉLÉMENT DANS TOUTES LES VARIATIONS — Keko, 24/11 : « la réplique ou la fragmentation de l'obus doit infliger brûlure
  // si on a Incendiaires » : douze insectes en couronne à 52 de la cible, hors de la grande zone — avec la grappe, ceux que
  // les mini-obus atteignent brûlent ; sans, aucun ; un insecte à 55, à 17 d'un voisin critiqué : la réplique l'enflamme)
  const enFeu = (a: Partial<Arme>, critique: number, places: [number, number][], graine = 5): boolean[] => {
    const obusier = { id: 'obusier', cadence: 99, degats: 60, portee: 150, vitesse: 110, vie: 2.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 40 }, cloche: { vol: 0.8 }, incendiaire: { duree: 3, dps: 10 }, ...a }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [obusier], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: critique >= 1 ? TOUT_CRITIQUE : critique } }
    const w = nouveauMonde(cfg, graine)
    w.invasion.prochainA = 1e9
    const es = [[120, 0] as [number, number], ...places].map(([x, y], k): Ennemi => ({ id: 670 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    w.verrou = es[0].id
    let explose = false
    for (let i = 0; i < 400 && !explose; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'explosionDeZone') explose = true
    // (… ET UNE SECONDE ET DEMIE DE PLUS : le mini-obus de la réplique part 0,4 s après l'explosion et vole 0,7 s — voir
    // `REPLIQUE_APRES`, `REPLIQUE_VOL`, 30/11)
    for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return es.slice(1).map((e) => (e.bruleA ?? -1) > w.t)
  }
  const couronne = Array.from({ length: 12 }, (_, k): [number, number] => [120 + Math.cos((k / 12) * Math.PI * 2) * 52, Math.sin((k / 12) * Math.PI * 2) * 52])
  const grappeEnFeu = enFeu({ grappe: { nombre: 3, part: 0.4, zone: 0.5, ecart: 1 } }, 0, couronne).filter(Boolean).length
  const seulEnFeu = enFeu({}, 0, couronne).filter(Boolean).length
  // (… LE MINI-OBUS DE LA RÉPLIQUE vise un voisin au hasard — 30/11 : sur dix graines, il enflamme parfois celui à 55 ;
  // sans la carte, jamais)
  const graines = Array.from({ length: 10 }, (_, k) => 5 + k)
  const repliqueEnFeu = graines.some((g) => enFeu({ replique: { rayon: 15, part: 0.3 } }, 1, [[120, 38], [120, 55]], g)[1])
  const sansRepliqueEnFeu = graines.some((g) => enFeu({}, 1, [[120, 38], [120, 55]], g)[1])
  verifier(`Incendiaires dans les variations : la grappe enflamme ${grappeEnFeu} insectes de la couronne (3 au moins ; ${seulEnFeu} sans elle) ; la réplique enflamme celui à 55 (${repliqueEnFeu} ; ${sansRepliqueEnFeu} sans elle)`, grappeEnFeu >= 3 && seulEnFeu === 0 && repliqueEnFeu && !sansRepliqueEnFeu)
  const f = VAISSEAU.passifs.critiqueFacteur
  // (LA RÉPLIQUE EN MINI-OBUS — Keko, 30/11 : chaque insecte frappé d'un critique relance un mini-obus vers un voisin au
  // hasard, qui retombe 0,55 s plus tard — voir `REPLIQUE_VOL` ; la cible et son voisin à 12, tout critique : deux
  // mini-obus de 15, l'un sur l'autre, et chacun les couvre tous les deux)
  const grandeR = r.zones.find((z) => z.rayon === 40)
  const minisR = r.zones.filter((z) => z.rayon === 15)
  const apres = minisR.every((z) => z.t - (grandeR?.t ?? 9) >= 0.5)
  verifier(`la réplique : tout critique, l'explosion de l'obus et ${minisR.length} mini-obus (2), retombés après elle (${apres}) ; plus de petite explosion sur place (${r.petites}, 0) ; chacun prend ${r.pris} et ${r.voisin} (${60 * f + 2 * 18 * f} : 60 et deux fois 18, critiques) ; sans critique, ${sans.zones.length} explosion (1)`, grandeR !== undefined && minisR.length === 2 && apres && r.petites === 0 && r.pris === 60 * f + 2 * 18 * f && r.voisin === r.pris && sans.zones.length === 1 && sans.pris === 60)
}

// LA GRENADE À RETARDEMENT (Keko, 23/11 : « trois petites grenades qui clignotent en rouge pour indiquer le timer, et leur
// clignotement s'intensifie jusqu'à exploser ») : lancée vers un insecte à 90, elle passe celui de 40 sans le toucher,
// s'arrête sur sa cible et n'explose qu'au bout de sa minuterie, 1,2 s
{
  const grenades = { id: 'grenades', cadence: 9, degats: 34, portee: 110, vitesse: 150, vie: 1.2, dispersion: 0, guide: false, tousSens: true, zone: { rayon: 28 }, minuterie: { duree: 1.2, frein: 3 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [grenades], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const pv0 = 1e6
  const [devant, cible] = [40, 90].map((x, k): Ennemi => ({ id: 700 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: pv0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(devant, cible)
  w.verrou = cible.id
  let ou: number | null = null
  let quand = 0
  let tire0 = -1
  for (let i = 0; i < 200 && ou === null; i++) {
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'obus' && tire0 < 0) tire0 = w.t
      if (ev.type === 'explosionDeZone') (ou = ev.x), (quand = w.t)
    }
  }
  verifier(`la grenade passe l'insecte de 40 sans le toucher (${pv0 - devant.pv}), s'arrête et explose à ${ou?.toFixed(0)} (90), ${(quand - tire0).toFixed(2)} s après le tir (1,2), sur sa cible (${pv0 - cible.pv})`, devant.pv === pv0 && cible.pv === pv0 - 34 && ou !== null && Math.abs(ou - 90) < 3 && Math.abs(quand - tire0 - 1.2) < 0.05)
}

// L'ESCORTE EN FORMATION (Keko, 23/11 : « qu'elle fasse face aux ennemis sur lesquels elle tire ; au lieu de tourner
// autour du chasseur, qu'elle vole à ses côtés et suive son orientation quand il n'y a pas d'ennemis ») : sans insecte, le
// mini-avion de droite tient sa place à l'aile droite, le nez comme le vaisseau, même tourné ; un insecte à portée, il
// le regarde ET RESTE À SA PLACE (un ailier, Keko, 23/11 — voir `orbite.ailier`), et le touche
{
  const escorte = { id: 'escorte', cadence: 0.45, degats: 24, portee: 110, vitesse: 320, vie: 0.5, dispersion: 0, guide: false, tousSens: true, orbite: { rayon: 30, vitesse: 2.6, phase: 0, laisse: 120, vol: 230, braquage: 9, autour: 34, tour: 2, formation: { x: -5, y: 16 }, ailier: true } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [escorte], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, cap: Math.PI / 2 }
  for (let i = 0; i < 120; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const ici = placeDuDrone(w, escorte)
  const d = w.drones[0]
  const aSaPlace = Math.hypot(d.x - ici.x, d.y - ici.y) < 2 && Math.abs(ici.x - -16) < 1e-6 && Math.abs(ici.y - -5) < 1e-6
  const memeNez = Math.abs(((d.cap ?? 9) - w.vaisseau.cap + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.05
  const e: Ennemi = { id: 800, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const versLui = Math.atan2(e.corps.y - d.y, e.corps.x - d.x)
  const leRegarde = Math.abs(((d.cap ?? 9) - versLui + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.15
  const resteLa = Math.hypot(d.x - ici.x, d.y - ici.y) < 2
  verifier(`l'escorte, vaisseau tourné vers le bas : à sa place à l'aile droite (${aSaPlace}, ${ici.x.toFixed(0)} ; ${ici.y.toFixed(0)}), le nez comme lui (${memeNez}) ; un insecte à 76, elle le regarde (${leRegarde}), reste à sa place (${resteLa}) et le touche (${1e9 - e.pv})`, aSaPlace && memeNez && leRegarde && resteLa && e.pv < 1e9)
}

// LE HARPON (Keko, 23/11 : « on fait un test avec le harpon » — voir `Arme.harpon`) : entre un insecte proche et un plus
// résistant plus loin, il harponne le plus résistant ; planté, il le frappe de quatre fois ses dégâts, puis le câble le
// ronge de plus en plus fort — quatre fois plus vite au bout de la montée ; l'insecte emporté trop loin, le câble casse
{
  const harpon = { id: 'harpon', cadence: 0.6, degats: 20, portee: 130, vitesse: 0, vie: 0, dispersion: 0, guide: false, tousSens: true, harpon: { vitesse: 320, max: 4, montee: 3, rupture: 1.5, impact: 4 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [harpon], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const [proche, dur] = [[40, 1e6], [100, 2e6]].map(([x, pv], k): Ennemi => ({ id: 900 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(proche, dur)
  let plante = -1
  for (let i = 0; i < 60 && plante < 0; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'harponPlante') plante = ev.id
  const apresImpact = 2e6 - dur.pv
  const pv0 = dur.pv
  for (let i = 0; i < 6; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const auDebut = (pv0 - dur.pv) / 0.1
  for (let i = 0; i < 60 * 3; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const pv1 = dur.pv
  for (let i = 0; i < 6; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const auBout = (pv1 - dur.pv) / 0.1
  dur.corps.x = 130 * 1.5 + 20
  let casse = false
  for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'harponCasse') casse = true
  verifier(`le harpon prend le plus résistant (${plante}, ${dur.id} attendu), l'insecte proche intact (${1e6 - proche.pv}) ; l'impact ${apresImpact} (80) ; le câble ${auDebut.toFixed(0)} par seconde au départ, ${auBout.toFixed(0)} au bout de la montée (80) ; emporté à ${dur.corps.x}, il casse (${casse})`, plante === dur.id && proche.pv === 1e6 && Math.abs(apresImpact - 80) < 1e-6 && auDebut > 18 && auDebut < 26 && Math.abs(auBout - 80) < 2 && casse && w.harpons.length === 0)
}

// LA BALISE LASER (Keko, 23/11 : « le vaisseau lance une balise ; tant qu'elle est active, un rayon laser rouge entre elle
// et le vaisseau ; tous les ennemis traversés subissent des dégâts » — voir `Arme.lien`) : lancée vers un insecte à 60,
// elle s'arrête un peu au-delà ; le rayon brûle l'insecte et celui qui est sur sa ligne, pas celui qui est à côté ; au
// bout de sa vie, elle s'éteint
{
  const lien = { id: 'lien', cadence: 5, degats: 128, portee: 110, vitesse: 0, vie: 0, dispersion: 0, guide: false, tousSens: true, lien: { duree: 4, vol: 0.7, epaisseur: 2 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [lien], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const pv0 = 1e6
  const [cible, surLaLigne, aCote] = [[60, 0], [35, 0], [35, 30]].map(([x, y], k): Ennemi => ({ id: 950 + k, corps: { ...nouveauVaisseau(), x, y }, pv: pv0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(surLaLigne, cible, aCote)
  w.verrou = cible.id
  // (EN DEUX TEMPS — Keko, 23/11 : en vol, elle ne brûle rien ; posée, le rayon s'allume)
  let poseeA = -1
  for (let i = 0; i < 60 && poseeA < 0; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'balisePosee') poseeA = w.t
  const b = w.balisesLaser[0]
  const posee = b !== undefined && Math.abs(b.x - 80) < 1 && b.posee !== null
  const avant = pv0 - cible.pv + (pv0 - surLaLigne.pv)
  let finie = false
  for (let i = 0; i < 60 * 4.2 && !finie; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'baliseFinie') finie = true
  const [pc, pl, pa] = [pv0 - cible.pv, pv0 - surLaLigne.pv, pv0 - aCote.pv]
  verifier(`la balise vole ${poseeA.toFixed(2)} s (0,7), sans rien brûler (${avant}), et se pose au-delà de sa cible (${b?.x.toFixed(0)}, 80 attendu) ; posée, en 4 s, le rayon brûle la cible (${pc.toFixed(0)}) et l'insecte sur sa ligne (${pl.toFixed(0)}), ~490 chacun, pas celui d'à côté (${pa}) ; puis elle s'éteint (${finie})`, posee && Math.abs(poseeA - 0.7) < 0.04 && avant === 0 && pc > 460 && pc < 520 && pl > 460 && pl < 520 && pa === 0 && finie && w.balisesLaser.length === 0)
  // (TOUJOURS SES 4 S — Keko, 23/11 : « la durée de la balise semble aléatoire » : elle se coupait quand le vaisseau
  // s'éloignait ; le vaisseau parti à 400 d'elle, elle tient ses 4 s)
  const w2 = nouveauMonde(cfg, 6)
  w2.invasion.prochainA = 1e9
  w2.ennemis.push({ id: 960, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  let poseeA2 = -1
  let finieA = -1
  for (let i = 0; i < 60 * 6 && finieA < 0; i++) {
    if (poseeA2 >= 0) w2.vaisseau = { ...w2.vaisseau, x: -400, y: 0 }
    for (const ev of avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'balisePosee') poseeA2 = w2.t
      if (ev.type === 'baliseFinie') finieA = w2.t
    }
  }
  verifier(`le vaisseau parti à 400 de sa balise, elle tient ${(finieA - poseeA2).toFixed(2)} s (4)`, poseeA2 > 0 && Math.abs(finieA - poseeA2 - 4) < 0.04)
  // (LE RAYON CRYOGÉNIQUE CONGÈLE — Keko, 01/12 : chaque tic du rayon est un coup de givre ; avec le Gel profond, à chance
  // 100 pour le test, l'insecte dans le rayon est figé ; sans la carte, jamais)
  const sauveGel = { ...ELEMENTAIRES.gelure }
  ELEMENTAIRES.gelure.chance = 100
  const congele = (carte: boolean): boolean => {
    const cfgG = { ...cfg, armes: [{ ...lien, gel: { duree: 1.5, ralenti: 0.5 } }], elementaires: { ...cfg.elementaires, gelure: carte } }
    const wg = nouveauMonde(cfgG, 8)
    wg.invasion.prochainA = 1e9
    const e: Ennemi = { id: 965, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    wg.ennemis.push(e)
    let fige = false
    for (let i = 0; i < 60 * 3; i++) for (const ev of avancerLeMonde(cfgG, wg, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'fige' && ev.id === e.id) fige = true
    return fige
  }
  const [gelOuiB, gelNonB] = [congele(true), congele(false)]
  Object.assign(ELEMENTAIRES.gelure, sauveGel)
  verifier(`la balise cryogénique congèle avec le Gel profond (${gelOuiB}), sans la carte jamais (${!gelNonB})`, gelOuiB && !gelNonB)
  // (CRYOGÉNIQUE ET SURCHARGE — Keko, 25/11 : un élément par arme, pour toutes ses variations : l'explosion de la fin
  // givre aussi ; un insecte à 25 de la balise, hors du rayon, n'est givré qu'à l'explosion)
  const cfg3 = { ...cfg, armes: [{ ...lien, gel: { duree: 1.5, ralenti: 0.5 }, lien: { ...lien.lien, explosion: { rayon: 30, part: 3 } } }] }
  const w3 = nouveauMonde(cfg3, 7)
  w3.invasion.prochainA = 1e9
  const [vise, voisin] = [[60, 0], [80, 25]].map(([x, y], k): Ennemi => ({ id: 970 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w3.ennemis.push(vise, voisin)
  w3.verrou = vise.id
  let avantLaFin = true
  let fin3 = false
  for (let i = 0; i < 60 * 6 && !fin3; i++) {
    for (const ev of avancerLeMonde(cfg3, w3, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'baliseFinie') fin3 = true
    if (!fin3 && (voisin.geleA ?? -1) > w3.t) avantLaFin = false
  }
  // (SES CRITIQUES ET L'ÉCLATEMENT — Keko, 25/11 : tout coup critique, la cible sur le rayon en tire un toutes les 0,5 s ;
  // chacun la fait exploser sur 16, 60 % des dégâts, une explosion qui tire aussi son critique ; le voisin à 12 d'elle,
  // hors du rayon, est pris dans chacune ; sans la carte, il n'a rien)
  const eclate = (avec: boolean): { cible: number; voisin: number; explosions: number; critiques: number } => {
    const cfg4 = { ...cfg, passifs: { ...cfg.passifs, critique: TOUT_CRITIQUE }, armes: [{ ...lien, lien: { ...lien.lien, ...(avec ? { eclat: { rayon: 16, part: 0.6 } } : {}) } }] }
    const w4 = nouveauMonde(cfg4, 8)
    w4.invasion.prochainA = 1e9
    const [ci, vo] = [[60, 0], [60, 12]].map(([x, y], k): Ennemi => ({ id: 980 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w4.ennemis.push(ci, vo)
    w4.verrou = ci.id
    let explosions = 0
    let critiques = 0
    let fini = false
    for (let i = 0; i < 60 * 6 && !fini; i++)
      for (const ev of avancerLeMonde(cfg4, w4, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'explosionDeZone' && ev.arme === 'lien') explosions++
        if (ev.type === 'ennemiTouche' && ev.critique === true && ev.id === ci.id) critiques++
        if (ev.type === 'baliseFinie') fini = true
      }
    return { cible: Math.round(1e9 - ci.pv), voisin: Math.round(1e9 - vo.pv), explosions, critiques }
  }
  const [ec, sansEc] = [eclate(true), eclate(false)]
  // (le critique vaut ×2 ici : chaque critique du rayon ajoute 128 × 0,5 = 64 ; chaque explosion, 128 × 0,6 × 2 ≈ 154)
  verifier(`les critiques du rayon : ${sansEc.critiques} en 4 s (7), la cible prend ${sansEc.cible} (512 + 7 × 64 = 960) ; l'Éclatement : ${ec.explosions} explosions (7), le voisin à 12 hors du rayon prend ${ec.voisin} (7 × 154 = 1 075), la cible ${ec.cible} (960 + 1 075) ; sans la carte, ${sansEc.explosions} explosion, le voisin ${sansEc.voisin} (0)`, sansEc.critiques === 7 && Math.abs(sansEc.cible - 960) < 20 && ec.explosions === 7 && Math.abs(ec.voisin - 1075) < 5 && Math.abs(ec.cible - 2035) < 25 && sansEc.explosions === 0 && sansEc.voisin === 0)
  // (LA RÉSONANCE — Keko, 25/11 : une onde fait des allers-retours le long du rayon, de la balise au vaisseau en 0,5 s ;
  // un insecte à 11 du rayon, que le rayon ne touche pas, est frappé une fois par passage — huit en 4 s, 64 chacun)
  const resonne = (avec: boolean): { pris: number; coups: number } => {
    const cfg5 = { ...cfg, passifs: { ...cfg.passifs, critique: 0 }, armes: [{ ...lien, lien: { ...lien.lien, ...(avec ? { onde: { trajet: 0.5, rayon: 8, part: 0.5 } } : {}) } }] }
    const w5 = nouveauMonde(cfg5, 9)
    w5.invasion.prochainA = 1e9
    const [ci, cote] = [[60, 0], [40, 11]].map(([x, y], k): Ennemi => ({ id: 990 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w5.ennemis.push(ci, cote)
    w5.verrou = ci.id
    let coups = 0
    let fini = false
    for (let i = 0; i < 60 * 6 && !fini; i++)
      for (const ev of avancerLeMonde(cfg5, w5, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'ennemiTouche' && ev.id === cote.id) coups++
        if (ev.type === 'baliseFinie') fini = true
      }
    return { pris: Math.round(1e9 - cote.pv), coups }
  }
  const [rs, sansRs] = [resonne(true), resonne(false)]
  verifier(`la Résonance : l'insecte à 11 du rayon frappé ${rs.coups} fois en 4 s (8), ${rs.pris} (8 × 64 = 512) ; sans la carte, ${sansRs.pris} (0)`, rs.coups === 8 && rs.pris === 512 && sansRs.pris === 0)
  // (LA DÉCHARGE — Keko, 25/11 : en se posant, la balise décharge autour d'elle ; posée à 80, un insecte à 30 d'elle, hors
  // du rayon, est frappé une fois, 128 × 1,5 = 192 ; un autre à 55, hors de la décharge, jamais)
  const decharge = (avec: boolean): { pris: number; coups: number; loin: number; evs: number } => {
    const cfg7 = { ...cfg, passifs: { ...cfg.passifs, critique: 0 }, armes: [{ ...lien, lien: { ...lien.lien, ...(avec ? { decharge: { rayon: 36, part: 1.5 } } : {}) } }] }
    const w7 = nouveauMonde(cfg7, 9)
    w7.invasion.prochainA = 1e9
    const [ci, cote, loin] = [[60, 0], [80, 30], [80, 55]].map(([x, y], k): Ennemi => ({ id: 990 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w7.ennemis.push(ci, cote, loin)
    w7.verrou = ci.id
    let coups = 0
    let evs = 0
    let fini = false
    for (let i = 0; i < 60 * 6 && !fini; i++)
      for (const ev of avancerLeMonde(cfg7, w7, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'ennemiTouche' && ev.id === cote.id) coups++
        if (ev.type === 'dechargeDeBalise') evs++
        if (ev.type === 'baliseFinie') fini = true
      }
    return { pris: Math.round(1e9 - cote.pv), coups, loin: Math.round(1e9 - loin.pv), evs }
  }
  const [dch, sansDch] = [decharge(true), decharge(false)]
  verifier(`la Décharge : ${dch.evs} décharge à la pose (1) ; l'insecte à 30 de la balise frappé ${dch.coups} fois (1), ${dch.pris} (192) ; celui à 55, ${dch.loin} (0) ; sans la carte, ${sansDch.pris} (0), ${sansDch.evs} décharge`, dch.evs === 1 && dch.coups === 1 && dch.pris === 192 && dch.loin === 0 && sansDch.pris === 0 && sansDch.evs === 0)
  // (LA FOCALISATION — Keko, 25/11 : le rayon s'épaissit et ses dégâts montent jusqu'à sa fin, ×2,5 et ×3 ; la cible sur
  // le rayon prend 128 × 4 × (1 + 1,5 / 2) = 896 ; un insecte à 4 du rayon, bord à bord, n'y entre qu'à mi-vie, quand
  // l'épaisseur passe 4 : 512 × (0,5 + 1,5 × 3/8) = 544)
  const focale = (avec: boolean): { cible: number; cote: number } => {
    const cfg8 = { ...cfg, passifs: { ...cfg.passifs, critique: 0 }, armes: [{ ...lien, lien: { ...lien.lien, ...(avec ? { focale: { degats: 2.5, epaisseur: 3 } } : {}) } }] }
    const w8 = nouveauMonde(cfg8, 9)
    w8.invasion.prochainA = 1e9
    const [ci, cote] = [[60, 0], [40, 0]].map(([x, y], k): Ennemi => ({ id: 990 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    cote.corps = { ...cote.corps, y: rayonDe(cfg8, cote) + 4 }
    w8.ennemis.push(ci, cote)
    w8.verrou = ci.id
    let fini = false
    for (let i = 0; i < 60 * 6 && !fini; i++)
      for (const ev of avancerLeMonde(cfg8, w8, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'baliseFinie') fini = true
    return { cible: Math.round(1e9 - ci.pv), cote: Math.round(1e9 - cote.pv) }
  }
  const [fo, sansFo] = [focale(true), focale(false)]
  // (PLUSIEURS BALISES À LA FOIS — Keko, 26/11 : la carte Cadence lance la suivante sans attendre la fin de la précédente ;
  // à 5 s de cadence pour 4,7 s de vie, une seule ; à 2 s, trois en même temps)
  const enMemeTemps = (cadence: number): number => {
    const cfg9 = { ...cfg, armes: [{ ...lien, cadence }] }
    const w9 = nouveauMonde(cfg9, 9)
    w9.invasion.prochainA = 1e9
    w9.ennemis.push({ id: 995, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
    let max = 0
    for (let i = 0; i < 60 * 12; i++) (avancerLeMonde(cfg9, w9, 1 / 60, { x: 0, y: 0 }), (max = Math.max(max, w9.balisesLaser.length)))
    return max
  }
  const [une, trois] = [enMemeTemps(5), enMemeTemps(2)]
  verifier(`plusieurs balises à la fois : à 5 s de cadence, ${une} au plus (1) ; à 2 s, ${trois} (3)`, une === 1 && trois === 3)
  verifier(`la Focalisation : la cible sur le rayon prend ${fo.cible} (896), l'insecte à 4 du rayon ${fo.cote} (544) ; sans la carte, ${sansFo.cible} (512) et ${sansFo.cote} (0)`, Math.abs(fo.cible - 896) < 8 && Math.abs(fo.cote - 544) < 12 && Math.abs(sansFo.cible - 512) < 4 && sansFo.cote === 0)
  verifier(`la Surcharge givrée : la cible sur le rayon givrée (${(vise.geleA ?? -1) > w3.t}), le voisin à 25 de la balise pas avant l'explosion (${avantLaFin}), givré par elle (${(voisin.geleA ?? -1) > w3.t}), touché (${1e9 - voisin.pv})`, fin3 && (vise.geleA ?? -1) > w3.t && avantLaFin && (voisin.geleA ?? -1) > w3.t && voisin.pv < 1e9)
}

// LA RAFALE ENTRE LES AILES (Keko, 23/11 : « des rafales de 4 tirs en alternant aile gauche, aile droite, chacune des ailes
// tire 2 fois ; chaque coup peut avoir une cible différente » — voir `Arme.rafale`) : deux ailes à tour de rôle, quatre
// tirs à 0,1 s — gauche, droite, gauche, droite —, puis la cadence d'une aile ; chacun sur la cible la plus proche du moment
{
  const aile = (y: number) => ({ id: 'laser', cadence: 2.2, degats: 69, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, bouche: { x: 0, y }, rafale: { nombre: 4, intervalle: 0.1 } })
  const cfg = { ...VAISSEAU, coque: 1e9, alternance: true, armes: [aile(-6), aile(6)], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 970, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  const tirs: { t: number; aile: number }[] = []
  for (let i = 0; i < 60 * 3; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'obus') tirs.push({ t: w.t, aile: Math.sign(ev.y - w.vaisseau.y) })
  const ecarts = tirs.slice(1).map((x, k) => x.t - tirs[k].t)
  const alterne = tirs.slice(0, 4).every((x, k) => k === 0 || x.aile !== tirs[k - 1].aile)
  verifier(`la rafale des ailes : ${tirs.length} tirs en 3 s (8) ; écarts ${ecarts.map((x) => x.toFixed(2)).join(', ')} (0,1 ×3, puis 2,2) ; une aile puis l'autre (${alterne})`, tirs.length === 8 && ecarts.slice(0, 3).every((x) => Math.abs(x - 0.1) < 0.02) && Math.abs(ecarts[3] - 2.2) < 0.03 && alterne)
}

// LE LASER CONCENTRÉ (Keko, 23/11 : « on concentre un rayon pendant un court instant sur la cible ; le temps total de
// concentration inflige plus de dégâts qu'un seul tir » — voir `Arme.concentre`) : un tir, un rayon de 0,5 s qui ronge 122
// en tout, réparti sur sa durée ; il s'éteint seul
{
  const laser = { id: 'laser', cadence: 9, degats: 122, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, concentre: { duree: 0.5 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 990, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  let mi = -1
  let fin = -1
  let pvMi = 0
  for (let i = 0; i < 60 * 1.2; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (w.faisceaux.length > 0 && mi < 0 && w.t - w.faisceaux[0].nee >= 0.25) (mi = w.t), (pvMi = 1e6 - e.pv)
    if (mi > 0 && fin < 0 && w.faisceaux.length === 0) fin = w.t
  }
  verifier(`le laser concentré : à mi-course ${pvMi.toFixed(0)} rongés (~61), en tout ${(1e6 - e.pv).toFixed(0)} (122), aucun obus (${w.obus.length}) ; il s'éteint seul (${fin > 0})`, Math.abs(1e6 - e.pv - 122) < 0.5 && pvMi > 50 && pvMi < 72 && w.obus.length === 0 && fin > 0)
}

// LA COHÉRENCE GRANDIT AUSSI LE RAYON CONCENTRÉ (Keko, 10/12 : « il faut absolument corriger que Concentration annule
// Cohérence » — voir `Arme.surchauffe`) : sur la même cible, chaque rayon ronge plus que le précédent
{
  const laser = { id: 'laser', cadence: 0.6, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, concentre: { duree: 0.5 }, surchauffe: { pas: 0.2, max: 2 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 991, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  const dps: number[] = []
  for (let i = 0; i < 60 * 5; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const f of w.faisceaux) if (!dps.includes(Math.round(f.dps))) dps.push(Math.round(f.dps))
  }
  verifier(`la Cohérence et la Concentration : les rayons successifs rongent ${dps.join(', ')} par seconde (de plus en plus)`, dps.length >= 4 && dps.every((x, k) => k === 0 || x > dps[k - 1]) && dps[0] === 200)
}

// LE LASER CONCENTRÉ QUI RICOCHE (Keko, 23/11 : « les deux améliorations ensemble » — voir `Arme.concentre`) : trois
// insectes en ligne, le rayon tient sur le premier et rebondit sur le deuxième (70 %), puis sur le troisième (49 %) — le
// troisième plus près du deuxième que le premier
{
  const laser = { id: 'laser', cadence: 9, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, concentre: { duree: 0.5 }, ricochet: { rebonds: 2, portee: 80, part: 0.7 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const ins = [[60, 0], [60, 40], [60, 70]].map(([x, y], k): Ennemi => ({ id: 995 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...ins)
  w.verrou = ins[0].id
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const pris = ins.map((e) => 1e6 - e.pv)
  verifier(`le laser concentré qui ricoche : ${pris.map((x) => x.toFixed(1)).join(' / ')} (100, 70, 49)`, Math.abs(pris[0] - 100) < 0.5 && Math.abs(pris[1] - 70) < 0.5 && Math.abs(pris[2] - 49) < 0.5)
}

// L'IMPULSION (Keko, 23/11 : « une petite zone de dégâts autour des cibles du laser ; la zone inflige un pourcentage des
// dégâts ; avec la concentration, une zone continue tout le temps du laser » — voir `Arme.zone.part`) : un tir sur un
// insecte, son voisin à 10 perd la moitié, le lointain rien ; avec la concentration, pareil sur la durée du rayon
{
  const essai = (concentre: boolean): number[] => {
    const laser = { id: 'laser', cadence: 9, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, zone: { rayon: 16, part: 0.5 }, ...(concentre ? { concentre: { duree: 0.5 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const ins = [[60, 0], [60, 10], [60, 60]].map(([x, y], k): Ennemi => ({ id: 1100 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...ins)
    w.verrou = ins[0].id
    for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return ins.map((e) => 1e6 - e.pv)
  }
  const [tir, rayon] = [essai(false), essai(true)]
  const txt = (v: number[]): string => v.map((x) => x.toFixed(1)).join(' / ')
  verifier(`l'impulsion : un tir, ${txt(tir)} (100 / 50 / 0) ; concentré, ${txt(rayon)} (100 / 50 / 0)`, [tir, rayon].every((v) => Math.abs(v[0] - 100) < 0.5 && Math.abs(v[1] - 50) < 0.5 && v[2] === 0))
}

// LE LASER CORROSIF (Keko, 23/11 : « un effet corrosif au laser » — voir `Arme.corrosif`) : deux tirs sur un insecte ; le
// premier le ronge, le second le frappe de 35 % de plus ; concentré, pareil sur la durée du rayon
{
  const essai = (concentre: boolean): number => {
    const laser = { id: 'laser', cadence: 0.6, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, corrosif: { duree: 3, bonus: 0.35 }, ...(concentre ? { concentre: { duree: 0.5 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 1200, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1e6 - e.pv
  }
  const [tir, rayon] = [essai(false), essai(true)]
  verifier(`le laser corrosif : deux tirs, ${tir.toFixed(1)} (100 + 135 = 235) ; deux rayons, ${rayon.toFixed(1)} (plus de 200 : le second rongé)`, Math.abs(tir - 235) < 0.5 && rayon > 220)
}

// LA DÉTONATION (Keko, 23/11 : « quand un laser fait un coup critique, une explosion dans la zone qui inflige 200 % des
// dégâts du critique, et peut elle aussi être critique » — voir `Arme.detonation`) : tout critique ; la cible perd son
// critique, son voisin deux fois ce critique, critique à son tour ; le lointain rien ; sans critique, rien autour
{
  const essai = (chance: number): number[] => {
    const laser = { id: 'laser', cadence: 9, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, detonation: { rayon: 24, part: 2 } }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: chance } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const ins = [[60, 0], [60, 15], [60, 70]].map(([x, y], k): Ennemi => ({ id: 1300 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...ins)
    w.verrou = ins[0].id
    for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return ins.map((e) => 1e6 - e.pv)
  }
  const [avec, sans] = [essai(1), essai(0)]
  const f = avec[0] / 100
  verifier(`la détonation : tout critique, ${avec.map((x) => x.toFixed(0)).join(' / ')} (${(100 * f).toFixed(0)} / ${(200 * f * f).toFixed(0)} / 0) ; sans critique, ${sans.map((x) => x.toFixed(0)).join(' / ')} (100 / 0 / 0)`, f > 1 && Math.abs(avec[1] - 200 * f * f) < 0.5 && avec[2] === 0 && sans[0] === 100 && sans[1] === 0 && sans[2] === 0)
}

// LE TIR DOUBLE (Keko, 23/11 : « à chaque fois qu'on tire, les deux canons des deux ailes tirent en même temps » — voir
// `Arme.jumele`) : en 3 s, les ailes à tour de rôle tirent 3 fois, une à la fois ; jumelées, 6 fois, par paires du même
// instant (à une image près), au même rythme
{
  const essai = (jumele: boolean): number[] => {
    const aile = (y: number) => ({ id: 'laser', cadence: 2.2, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, bouche: { x: 0, y }, ...(jumele ? { jumele: true } : {}) })
    const cfg = { ...VAISSEAU, coque: 1e9, alternance: true, armes: [aile(-6), aile(6)], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.ennemis.push({ id: 1500, corps: { ...nouveauVaisseau(), x: 0, y: -60 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
    const tirs: number[] = []
    for (let i = 0; i < 180; i++) for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'obus') tirs.push(w.t)
    return tirs
  }
  const [seul, double] = [essai(false), essai(true)]
  const parPaires = double.length % 2 === 0 && double.every((t, k) => k % 2 === 1 || double[k + 1] - t <= 1 / 60 + 1e-9)
  verifier(`le tir double : à tour de rôle ${seul.map((t) => t.toFixed(2)).join(', ')} ; jumelées ${double.map((t) => t.toFixed(2)).join(', ')}`, seul.length === 3 && double.length === 6 && parPaires && Math.abs(double[2] - double[0] - (seul[1] - seul[0])) < 0.05)
}

// CHAQUE REBOND TIRE SON COUP CRITIQUE (Keko, 23/11 : « chaque ricochet qui fait un coup critique a une chance de déclencher
// la détonation ») : à une chance sur deux, sur trente graines, un tir dont le premier coup n'est pas critique et un rebond
// l'est, et l'inverse
{
  const touches = (graine: number): boolean[] => {
    const laser = { id: 'laser', cadence: 99, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, ricochet: { rebonds: 2, portee: 80, part: 0.7 } }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0.5 } }
    const w = nouveauMonde(cfg, graine)
    w.invasion.prochainA = 1e9
    w.ennemis.push(...[[60, 0], [60, 25], [85, 10]].map(([x, y], k): Ennemi => ({ id: 1600 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })))
    w.verrou = 1600
    const vu: boolean[] = []
    for (let i = 0; i < 60; i++) for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiTouche') vu.push(e.critique)
    return vu
  }
  const tirs = Array.from({ length: 30 }, (_, g) => touches(g + 1))
  const plus = tirs.filter((v) => v.length === 3 && !v[0] && v.slice(1).some((x) => x)).length
  const moins = tirs.filter((v) => v.length === 3 && v[0] && v.slice(1).some((x) => !x)).length
  verifier(`chaque rebond tire son critique : ${plus} tirs non critiques dont un rebond l'est, ${moins} critiques dont un rebond ne l'est pas (sur 30)`, plus > 0 && moins > 0 && tirs.every((v) => v.length === 3))
}

// L'EXÉCUTION (Keko, 23/11 : « un coup critique au railgun détruit tous les monstres qui ne sont pas des mini-boss ou des
// boss » — voir `Arme.execute`) : une balle critique traverse un insecte, un grand et un insecte ; les deux insectes sont
// abattus, le grand ne perd que le coup ; sans critique, personne n'est exécuté
{
  const essai = (critique: number): { morts: number[]; grand: number; annonces: number } => {
    const railgun = { id: 'railgun', cadence: 99, degats: 100, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, tousSens: true, perforant: true, balle: { part: 1, calibre: 2 }, execute: true }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique, critiqueFacteur: 1 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const ins = [50, 90, 130].map((x, k): Ennemi => ({ id: 1800 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 5000, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(k === 1 ? { grand: true } : {}) }))
    w.ennemis.push(...ins)
    w.verrou = 1800
    let annonces = 0
    for (let i = 0; i < 30; i++) annonces += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((e) => e.type === 'execution').length
    return { morts: ins.map((e) => (w.ennemis.includes(e) ? 0 : 1)), grand: 5000 - ins[1].pv, annonces }
  }
  const [avec, sans] = [essai(1), essai(0)]
  verifier(`l'exécution : critique, abattus ${avec.morts.join(' / ')} (1 / 0 / 1), le grand perd ${avec.grand} (100), ${avec.annonces} exécutions annoncées (2) ; sans critique, ${sans.morts.join(' / ')} (0 / 0 / 0)`, avec.morts.join() === '1,0,1' && avec.grand === 100 && avec.annonces === 2 && sans.morts.join() === '0,0,0' && sans.annonces === 0)
}

// LES ÉTATS DURENT 6 S AU VORTEX, QUELLE QUE SOIT LEUR SOURCE (Keko, 23/11 — voir `ConfigVaisseau.dureeDesEtats`) : un tir
// qui gèle 1,5 s et ronge 3 s selon sa carte — au vortex, l'insecte touché est gelé et rongé pour 6 s ; au Nova Drifter,
// 1,5 et 3
for (const vortex of [true, false]) {
  const laser = { id: 'laser', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, gel: { duree: 1.5, ralenti: 0.5 }, corrosif: { duree: 3, bonus: 0.35 } }
  const cfg = { ...VAISSEAU, coque: 1e9, dureeDesEtats: vortex ? 6 : 0, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 1900, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  let touche = -1
  for (let i = 0; i < 60 && touche < 0; i++) if (avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.some((x) => x.type === 'ennemiTouche')) touche = w.t
  const [g, r] = vortex ? [6, 6] : [1.5, 3]
  verifier(`${vortex ? 'au vortex' : 'au Nova Drifter'}, les états : gelé ${((e.geleA ?? 0) - touche).toFixed(2)} s (${g}), rongé ${((e.acide?.jusque ?? 0) - touche).toFixed(2)} s (${r})`, Math.abs((e.geleA ?? 0) - touche - g) < 0.02 && Math.abs((e.acide?.jusque ?? 0) - touche - r) < 0.02)
}

// LE SILLON (Keko, 23/11 : « la traînée du railgun laisse un sillon électrique — et de gel si on a Cryogénie » — voir
// `Arme.sillon`) : la balle passe ; un insecte posé dans sa course juste après y perd 30 par seconde (le tiers de 100),
// et rien une fois le sillon éteint ; avec le gel, il gèle
{
  const essai = (gel: boolean): { perdu: number; gele: boolean } => {
    const railgun = { id: 'railgun', cadence: 99, degats: 100, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, tousSens: true, perforant: true, balle: { part: 1, calibre: 2 }, sillon: { duree: 2, part: 0.3, largeur: 4 }, ...(gel ? { gel: { duree: 1.5, ralenti: 0.5 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const cible: Ennemi = { id: 2000, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    const passant: Ennemi = { id: 2001, corps: { ...nouveauVaisseau(), x: 80, y: 60 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(cible, passant)
    w.verrou = 2000
    // (la balle part et file ; puis l'insecte entre dans le sillon et y reste une seconde ; puis deux de plus, éteint)
    for (let i = 0; i < 18; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const avant = passant.pv
    for (let i = 0; i < 60; i++) {
      passant.corps = { ...passant.corps, x: 80, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    const dansLeSillon = avant - passant.pv
    for (let i = 0; i < 120; i++) {
      passant.corps = { ...passant.corps, x: 80, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return { perdu: Math.round(dansLeSillon) + Math.round(avant - passant.pv - dansLeSillon) * 1000, gele: (passant.geleA ?? -1) > 0 }
  }
  const [sec, gele] = [essai(false), essai(true)]
  // (perdu : ce qu'il perd la seconde dans le sillon, plus mille fois ce qu'il perd après — près de rien)
  verifier(`le sillon : une seconde dedans, ${sec.perdu % 1000} (30) ; après, ${Math.floor(sec.perdu / 1000)} de plus (au plus la fin du sillon) ; sans gel, gelé ${sec.gele} ; avec, gelé ${gele.gele}`, Math.abs((sec.perdu % 1000) - 30) <= 1 && Math.floor(sec.perdu / 1000) <= 30 && !sec.gele && gele.gele)
}

// LA BRÛLURE ET L'ARC, LES MÊMES QUELLE QUE SOIT LA SOURCE (Keko, 24/11 — voir `ConfigVaisseau.brulureDesEtats`) : un
// canon incendiaire qui brûlerait à 300 par seconde brûle à 20 au vortex, à 300 ailleurs ; un arc d'électrocution qui
// porterait 20 fait 60 au vortex
{
  const essai = (vortex: boolean): { brule: number; arc: number } => {
    const arme = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, incendiaire: { duree: 3, dps: 300 }, electrocution: { duree: 6, chance: 100, degats: 20, saut: 45 } }
    const cfg = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, brulureDesEtats: vortex ? 20 : 0, arcDElectrocution: vortex ? 60 : 0, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const e: Ennemi = { id: 2400, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, electrocute: { jusque: 8, chance: 100, degats: 20, saut: 45 } }
    const o: Ennemi = { id: 2401, corps: { ...nouveauVaisseau(), x: 40, y: 30 }, pv: 1000, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e, o)
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { brule: e.dpsBrulure ?? 0, arc: 1000 - o.pv }
  }
  const [v, n] = [essai(true), essai(false)]
  // (LES DÉGÂTS DE L'ARC GRANDISSENT AVEC LA CARTE « ÉLECTROCUTION » — Keko, 01/12 : +50 %, 60 → 90)
  const renforce = (() => {
    const arme = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, electrocution: { duree: 6, chance: 100, degats: 20, saut: 45 } }
    const cfg = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, arcDElectrocution: 60, renforts: { ...VAISSEAU.renforts, electrocution: 0.5 }, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const e: Ennemi = { id: 2402, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, electrocute: { jusque: 8, chance: 100, degats: 20, saut: 45 } }
    const o: Ennemi = { id: 2403, corps: { ...nouveauVaisseau(), x: 40, y: 30 }, pv: 1000, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e, o)
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1000 - o.pv
  })()
  verifier(`l'arc sous une carte « Électrocution » de +50 % : ${renforce} (90)`, renforce === 90)
  verifier(`la brûlure et l'arc, les mêmes partout au vortex : une source à 300 brûle à ${v.brule} (20), ailleurs à ${n.brule} (300) ; l'arc fait ${v.arc} (60), ailleurs ${n.arc} (20)`, v.brule === 20 && n.brule === 300 && v.arc === 60 && n.arc === 20)
}

// LES CARTES D'ÉLÉMENT (Keko, 24/11 — voir `ELEMENTAIRES`) : GEL PROFOND, un canon de givre sur un insecte déjà gelé le
// fige (à chance 1 pour le test), et figé il ne bouge plus ; sans la carte, non. PROPAGATION, un insecte en feu allume son
// voisin collé à la seconde, pas celui qui est loin ; sans la carte, non. POINT FAIBLE, un insecte rongé (à chance 1) prend
// des critiques de 50 points plus forts : un canon de 10 lui en ôte 10 × (facteur + 0,5) ; un insecte sain, 10. PARALYSIE, l'insecte dont le coup fait sauter
// l'arc est figé 1 s — puis FOUDRE, à sa place : la foudre tombe sur l'insecte électrocuté, et autour.
{
  const base: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const insecte = (id: number, x: number, y: number, plus: Partial<Ennemi> = {}): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...plus })
  const canon = { id: 'canon', cadence: 0.2, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true }
  const monde = (cfg: ConfigVaisseau, ...es: Ennemi[]) => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.ennemis.push(...es)
    return w
  }
  const regles = (r: Partial<ConfigVaisseau['elementaires']>) => ({ ...base.elementaires, ...r })
  // GEL PROFOND
  const sauve = { ...ELEMENTAIRES.gelure }
  ELEMENTAIRES.gelure.chance = 100
  const gel = (carte: boolean): { fige: boolean; bouge: number } => {
    const cfg = { ...base, armes: [{ ...canon, gel: { duree: 1.5, ralenti: 0.5 } }], elementaires: regles({ gelure: carte }) }
    const e = insecte(2500, 60, 0, { geleA: 10, ralenti: 0.5 })
    const w = monde(cfg, e)
    let fige = false
    let x0 = 0
    for (let i = 0; i < 30; i++) {
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      if (!fige && (e.figeA ?? -1) > w.t) (fige = true), (x0 = e.corps.x)
    }
    return { fige, bouge: fige ? Math.abs(e.corps.x - x0) : -1 }
  }
  const [gelOui, gelNon] = [gel(true), gel(false)]
  Object.assign(ELEMENTAIRES.gelure, sauve)
  // PROPAGATION
  const feu = (carte: boolean): { voisin: boolean; loin: boolean } => {
    const cfg = { ...base, brulureDesEtats: 20, armes: [], elementaires: regles({ incendie: carte }) }
    const a = insecte(2510, 100, 0, { bruleA: 8, dpsBrulure: 20, dureeBrulure: 6 })
    // (collé : à 1 de son bord, l'écart que les insectes se gardent — Keko, 01/12 : il touche)
    const v = insecte(2511, 100, 0)
    v.corps = { ...v.corps, y: rayonDe(cfg, a) + rayonDe(cfg, v) + 1 }
    const l = insecte(2512, 100, 60)
    const w = monde({ ...cfg, ennemi: { ...cfg.ennemi, poussee: 0, vitesseMax: 0 } }, a, v, l)
    for (let i = 0; i < 70; i++) avancerLeMonde({ ...cfg, ennemi: { ...cfg.ennemi, poussee: 0, vitesseMax: 0 } }, w, 1 / 60, { x: 0, y: 0 })
    return { voisin: (v.bruleA ?? -1) > w.t, loin: (l.bruleA ?? -1) > w.t }
  }
  const [feuOui, feuNon] = [feu(true), feu(false)]
  // (LE FEU SE PROPAGE AU CONTACT, DE BORD À BORD — Keko, 01/12 : un colosse en feu allume l'insecte qui le touche, à 1,5 de
  // son bord, bien qu'il soit loin de son centre ; un moucheron en feu n'allume pas son voisin à 4 de lui, qui ne le touche pas)
  const contact = (sorte: 'colosse' | 'moucheron', ecart: number): boolean => {
    const cfg = { ...base, brulureDesEtats: 20, armes: [], elementaires: regles({ incendie: true }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const a = insecte(2513, 100, 0, { sorte, bruleA: 8, dpsBrulure: 20, dureeBrulure: 6, ...(sorte === 'colosse' ? { grand: true } : {}) })
    const v = insecte(2514, 100, 0)
    v.corps = { ...v.corps, y: rayonDe(cfg, a) + rayonDe(cfg, v) + ecart }
    const w = monde(cfg, a, v)
    for (let i = 0; i < 70; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return (v.bruleA ?? -1) > w.t
  }
  const [gros, petit] = [contact('colosse', 1.5), contact('moucheron', 4)]
  // (LE FEU S'ENTRETIENT DANS UN GROUPE — Keko, 01/12 : « A propage à B, A finit son feu, B peut le repropager à A ; dans un
  // gros pack, les mobs s'auto-enflamment » : A en feu jusqu'à 3,5 s, B collé et sain ; en 20 s, le feu va et revient, et l'un
  // d'eux brûle encore à la fin)
  const entretien = (() => {
    const cfg = { ...base, brulureDesEtats: 20, armes: [], elementaires: regles({ incendie: true }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const a = insecte(2515, 100, 0, { bruleA: 3.5, dpsBrulure: 20, dureeBrulure: 6 })
    const b = insecte(2516, 100, 0)
    b.corps = { ...b.corps, y: rayonDe(cfg, a) + rayonDe(cfg, b) + 1 }
    const w = monde(cfg, a, b)
    let versA = 0
    let versB = 0
    for (let i = 0; i < 60 * 20; i++) for (const x of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (x.type === 'feuPropage') x.vers === a.id ? versA++ : versB++
    return { versA, versB, brule: (a.bruleA ?? -1) > w.t || (b.bruleA ?? -1) > w.t }
  })()
  verifier(`le feu s'entretient : A rallumé par B ${entretien.versA} fois, B par A ${entretien.versB} fois (au moins 1 et 2), l'un brûle encore à 20 s (${entretien.brule})`, entretien.versA >= 1 && entretien.versB >= 2 && entretien.brule)
  verifier(`la propagation au contact : le colosse en feu allume celui qui le touche (${gros}), le moucheron n'allume pas celui qui ne le touche pas (${!petit})`, gros && !petit)
  // POINT FAIBLE
  const sauveV = { ...ELEMENTAIRES.vulnerabilite }
  ELEMENTAIRES.vulnerabilite.chance = 1
  const faible = (ronge: boolean): number => {
    const cfg = { ...base, armes: [{ ...canon, cadence: 99 }], elementaires: regles({ vulnerabilite: true }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const e = insecte(2520, 60, 0, ronge ? { acide: { jusque: 10, dps: 0, bonus: 0 } } : {})
    const w = monde(cfg, e)
    w.armesA = [0]
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1e6 - e.pv
  }
  const [faibleOui, faibleNon] = [faible(true), faible(false)]
  Object.assign(ELEMENTAIRES.vulnerabilite, sauveV)
  // FOUDRE (à chance 1 pour le test) : un canon électrique (son arc à chance 0) électrocute l'insecte — la foudre tombe : il
  // perd 10 + 150 ; SUR LUI SEUL (Keko, 01/12) : son voisin à 15 ne perd rien, le lointain non plus ; sans la carte, 10
  const sauveF = { ...ELEMENTAIRES.foudre }
  ELEMENTAIRES.foudre.chance = 100
  const foudre = (carte: boolean): { cible: number; voisin: number; loin: number } => {
    const arme = { ...canon, cadence: 99, electrocution: { duree: 6, chance: 0, degats: 20, saut: 45 } }
    const cfg = { ...base, armes: [arme], elementaires: regles({ foudre: carte }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const e = insecte(2530, 40, 0)
    const o = insecte(2531, 40, 15)
    const l = insecte(2532, 40, 70)
    const w = monde(cfg, e, o, l)
    w.armesA = [0]
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { cible: 1e6 - e.pv, voisin: 1e6 - o.pv, loin: 1e6 - l.pv }
  }
  const [fOui, fNon] = [foudre(true), foudre(false)]
  // (… ET UN COUP QUI N'EST PAS ÉLECTRIQUE — Keko, 30/11 : un canon nu sur un insecte déjà électrocuté fait tomber la foudre ;
  // sur un sain, non)
  const foudreNue = (electrocute: boolean): number => {
    const cfg = { ...base, armes: [{ ...canon, cadence: 99 }], elementaires: regles({ foudre: true }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const e = insecte(2533, 40, 0)
    if (electrocute) e.electrocute = { jusque: 1e9, chance: 0, degats: 20, saut: 45 }
    const w = monde(cfg, e)
    w.armesA = [0]
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1e6 - e.pv
  }
  const [nueOui, nueNon] = [foudreNue(true), foudreNue(false)]
  // (NI LA BRÛLURE NI UNE ZONE AU SOL N'APPELLENT LA FOUDRE NI L'ARC — Keko, 01/12 : « tout ce qui est dégâts sur la durée,
  // comme le feu ou les effets au sol, ne doit pas déclencher l'arc ni la foudre » : un électrocuté (arc à chance 1), en feu,
  // dans une flaque d'acide, sans arme — aucune foudre, aucun arc, et il perd bien sa vie)
  const surLaDuree = (() => {
    const cfg = { ...base, armes: [], brulureDesEtats: 20, elementaires: regles({ foudre: true }), ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const e = insecte(2537, 40, 0, { bruleA: 1e9, dpsBrulure: 20, dureeBrulure: 6 })
    e.electrocute = { jusque: 1e9, chance: 100, degats: 20, saut: 45 }
    const o = insecte(2538, 40, 20)
    const w = monde(cfg, e, o)
    w.givres.push({ id: 99999, arme: -1, x: 40, y: 0, nee: w.t, rayon: 20, duree: 99, dps: 30, ralenti: 1, poison: true })
    let foudres = 0
    let arcs = 0
    for (let i = 0; i < 120; i++) for (const x of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) (foudres += x.type === 'foudreDuCiel' ? 1 : 0), (arcs += x.type === 'arcDElectrocution' ? 1 : 0)
    return { foudres, arcs, perdu: 1e6 - e.pv }
  })()
  verifier(`la brûlure et une flaque n'appellent ni foudre ni arc : ${surLaDuree.foudres} foudre, ${surLaDuree.arcs} arc (0), l'insecte perd pourtant ${surLaDuree.perdu.toFixed(0)}`, surLaDuree.foudres === 0 && surLaDuree.arcs === 0 && surLaDuree.perdu > 50)
  // (… SA CHANCE GRANDIT AVEC LES CARTES « ÉLECTROCUTION » — Keko, 01/12 : à 50 points et +100 %, 100 points, pratiquement à coup sûr (le test en met beaucoup : une chance se tire comme un critique, jamais certaine) ; ses
  // dégâts doublent aussi : 10 + 300)
  ELEMENTAIRES.foudre.chance = 50
  const renforcee = (() => {
    const cfg = { ...base, armes: [{ ...canon, cadence: 99 }], elementaires: regles({ foudre: true }), renforts: { ...base.renforts, electrocution: 1 }, ennemi: { ...base.ennemi, poussee: 0, vitesseMax: 0 } }
    const e = insecte(2534, 40, 0)
    e.electrocute = { jusque: 1e9, chance: 0, degats: 20, saut: 45 }
    const w = monde(cfg, e)
    w.armesA = [0]
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1e6 - e.pv
  })()
  Object.assign(ELEMENTAIRES.foudre, sauveF)
  verifier(`la foudre sous les cartes « Électrocution » (+100 %) : sa chance double (50 → 100 points), ses dégâts aussi — l'électrocuté perd ${renforcee} (310)`, renforcee === 310)
  verifier(`la foudre, d'un coup qui n'est pas électrique : l'électrocuté perd ${nueOui} (160), le sain ${nueNon} (10)`, nueOui === 160 && nueNon === 10)
  verifier(`les cartes d'élément : gel profond, figé ${gelOui.fige} et immobile (${gelOui.bouge.toFixed(2)}), sans la carte ${gelNon.fige} ; propagation, le voisin collé brûle (${feuOui.voisin}), le lointain non (${feuOui.loin}), sans la carte ${feuNon.voisin} ; point faible, un coup de 10 ôte ${faibleOui} au rongé (${10 * (base.passifs.critiqueFacteur + 0.5)}), ${faibleNon} au sain (10) ; foudre, la cible perd ${fOui.cible} (160), le voisin ${fOui.voisin} (0), le lointain ${fOui.loin} (0) ; sans la carte, ${fNon.cible} (10)`,
    gelOui.fige && gelOui.bouge === 0 && !gelNon.fige && feuOui.voisin && !feuOui.loin && !feuNon.voisin && Math.abs(faibleOui - 10 * (base.passifs.critiqueFacteur + 0.5)) < 1e-9 && faibleNon === 10 && fOui.cible === 160 && fOui.voisin === 0 && fOui.loin === 0 && fNon.cible === 10)
}

// DISSOLUTION (Keko, 24/11 — voir `ELEMENTAIRES`) : un insecte rongé tué par un canon laisse une flaque d'acide (1,5 fois
// son rayon, 3 s) ; un second, posé dedans, y est rongé et perd 30 par seconde ; sans la carte, ou mort sain, pas de flaque
{
  const essai = (carte: boolean, ronge: boolean): { flaque: number; perdu: number; rongeDedans: boolean } => {
    const canon = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true }
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: [canon], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 }, elementaires: { ...VAISSEAU.elementaires, dissolution: carte } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const e: Ennemi = { id: 2600, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 5, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(ronge ? { acide: { jusque: 10, dps: 0, bonus: 0.2 } } : {}) }
    w.ennemis.push(e)
    for (let i = 0; i < 30; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const fl = w.givres.find((g) => g.arme === -1)
    const o: Ennemi = { id: 2601, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.armesA = [1e9]
    w.ennemis.push(o)
    for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { flaque: fl?.rayon ?? 0, perdu: Math.round(1e6 - o.pv), rongeDedans: (o.acide?.jusque ?? 0) > w.t }
  }
  const [oui, sans, sain] = [essai(true, true), essai(false, true), essai(true, false)]
  verifier(`dissolution : mort rongé, une flaque de ${oui.flaque} de rayon (1,5 fois le sien) ; un insecte dedans une seconde perd ${oui.perdu} (environ 30, majoré par l'acide), rongé ${oui.rongeDedans} ; sans la carte, ${sans.flaque} ; mort sain, ${sain.flaque}`, oui.flaque > 0 && oui.perdu >= 30 && oui.perdu <= 40 && oui.rongeDedans && sans.flaque === 0 && sain.flaque === 0)
}

// LA FLAQUE GRANDIT ET DURE AVEC LES CARTES DES ARMES QUI RONGENT, ET UN INSECTE RONGÉ PAR ELLE EN LAISSE UNE (Keko, 01/12) :
// sous +50 % de zone et +100 % de durée, la flaque d'un insecte rongé tué est 1,5 fois plus large et dure 12 s ; un second
// insecte, sain, posé dedans, y est rongé, puis tué par le canon : il laisse sa flaque à son tour
{
  const canon = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: [canon], flaqueDeDissolution: { zone: 1.5, duree: 2 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 }, elementaires: { ...VAISSEAU.elementaires, dissolution: true } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [0]
  const e: Ennemi = { id: 2610, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 5, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, acide: { jusque: 10, dps: 0, bonus: 0.25 } }
  w.ennemis.push(e)
  for (let i = 0; i < 30; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const fl = w.givres.find((g) => g.arme === -1)
  const o: Ennemi = { id: 2611, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.armesA = [1e9]
  w.ennemis.push(o)
  for (let i = 0; i < 20; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const rongeParElle = (o.acide?.jusque ?? 0) > w.t
  o.pv = 5
  w.armesA = [0]
  for (let i = 0; i < 30; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const flaques = w.givres.filter((g) => g.arme === -1).length
  verifier(`la flaque sous +50 % de zone et +100 % de durée : rayon ${fl?.rayon.toFixed(1)} (2,25 fois l'insecte : ${(rayonDe(cfg, e) * 2.25).toFixed(1)}), ${fl?.duree} s (12) ; l'insecte qui y passe est rongé (${rongeParElle}), tué il laisse la sienne : ${flaques} flaques (2)`,
    fl !== undefined && Math.abs(fl.rayon - rayonDe(cfg, e) * 2.25) < 1e-9 && fl.duree === 12 && rongeParElle && flaques === 2)
}

// LA FLAQUE IRRÉGULIÈRE (Keko, 01/12) : son bord va de 0,7 à 1,3 fois son rayon selon la direction, la moyenne à 1 ; un
// insecte posé au même écart du centre est dedans d'un côté, dehors de l'autre
{
  const fs = Array.from({ length: 360 }, (_, k) => formeDeLaFlaque(4242, (k * Math.PI) / 180))
  const [mini, maxi] = [Math.min(...fs), Math.max(...fs)]
  const moy = fs.reduce((s, x) => s + x, 0) / fs.length
  const kMin = fs.indexOf(mini)
  const kMax = fs.indexOf(maxi)
  const g = { id: 4242, arme: -1, x: 0, y: 0, nee: 0, rayon: 20, duree: 6, dps: 30, ralenti: 1, poison: true, irreguliere: true }
  const dedans = (k: number): boolean => 20 <= g.rayon * formeDuGivre(g, (k * Math.PI) / 180)
  verifier(`la flaque irrégulière : son bord de ${mini.toFixed(2)} à ${maxi.toFixed(2)} fois son rayon (0,7 à 1,3), en moyenne ${moy.toFixed(2)} (1) ; à 20 du centre, dedans du côté large (${dedans(kMax)}), dehors du côté étroit (${!dedans(kMin)})`, mini >= 0.69 && maxi <= 1.31 && maxi - mini > 0.3 && Math.abs(moy - 1) < 1e-6 && dedans(kMax) && !dedans(kMin))
}

// LA CONGÉLATION ET LES TÉLÉGRAPHES (Keko, 01/12) : congelé 2 s, il reste givré 6 s après ; une larve congelée ne s'amorce
// pas ; givrée, son amorce va moins vite ; un cuirassier congelé au milieu de sa charge la garde en suspens
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, elementaires: { ...VAISSEAU.elementaires, auraGlaciale: true }, auraCongele: true }
  const insecte = (id: number, x: number, sorte?: string): Ennemi => ({ id, ...(sorte === undefined ? {} : { sorte }), corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }) as Ennemi
  // (congelé par l'aura d'essai, puis sorti : il reste givré 6 s après la fin de sa glace)
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const e = insecte(3600, 20)
  w.ennemis.push(e)
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const fin = e.figeA ?? 0
  const givre = (e.geleA ?? 0) - fin
  // (la larve : à portée d'amorce, congelée, elle ne s'amorce pas)
  const wl = nouveauMonde(cfg, 6)
  wl.invasion.prochainA = 1e9
  const l = { ...insecte(3601, 20, 'larve'), figeA: 1, fige: 'glace' } as Ennemi
  wl.ennemis.push(l)
  for (let i = 0; i < 30; i++) avancerLeMonde(cfg, wl, 1 / 60, { x: 0, y: 0 })
  const sansAmorce = l.amorceA === undefined
  // (givrée sans être figée, son amorce prend du retard)
  const cfg2 = { ...cfg, elementaires: { ...cfg.elementaires, auraGlaciale: false }, auraCongele: false }
  const w2 = nouveauMonde(cfg2, 7)
  w2.invasion.prochainA = 1e9
  w2.t = 2
  const l2 = { ...insecte(3602, 20, 'larve'), amorceA: 2, geleA: 1e9, ralenti: 0.5 } as Ennemi
  w2.ennemis.push(l2)
  avancerLeMonde(cfg2, w2, 0.1, { x: 0, y: 0 })
  const retard = (l2.amorceA ?? 0) - 2
  verifier(`la congélation : ${(fin - 0).toFixed(2)} s de glace (2), puis givré ${givre.toFixed(1)} s (6) ; une larve congelée ne s'amorce pas (${sansAmorce}) ; givrée à 0,5, son amorce prend ${retard.toFixed(3)} s de retard en 0,1 s (0,05)`, Math.abs(fin - 2) < 0.02 && Math.abs(givre - 6) < 1e-9 && sansAmorce && Math.abs(retard - 0.05) < 1e-9)
}

// UN COUP ROMPT LES TENTACULES (Keko, 01/12 — voir `lacherLesOeufs`) : trois œufs traînés ; un coup, et ils sont lâchés,
// s'écartent les uns des autres, et ne se relient pas tant que dure le répit, même le vaisseau sur eux ; après, oui
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 10
  const oeufs = [0, 1, 2].map((k) => ({ id: 4100 + k, x: -20 - k, y: k - 1, vx: 0, vy: 0, taille: 7, poids: 1, lie: 0 }))
  w.progression = { ...(w.progression ?? {}), enCours: { sorte: 'couveuse', rang: 0, x: 500, y: 0, oeufs, absorbes: 0, objectif: 3, debut: 0, fin: 1e9 } } as Monde['progression']
  const ev: Evenement[] = []
  encaisser(cfg, w, 0, 0, 1, ev)
  const lache = oeufs.every((o) => o.lie === undefined) && ev.some((x) => x.type === 'oeufsLaches')
  const ecartes = new Set(oeufs.map((o) => Math.round(Math.atan2(o.vy, o.vx) * 10))).size === 3 && oeufs.every((o) => Math.hypot(o.vx, o.vy) > 20)
  // (le vaisseau reste sur eux : pas de lien pendant le répit, puis oui)
  for (const o of oeufs) (o.vx = 0), (o.vy = 0), (o.x = 5), (o.y = 0)
  for (let i = 0; i < 30; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const pendant = oeufs.filter((o) => o.lie !== undefined).length
  for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const apres = oeufs.filter((o) => o.lie !== undefined).length
  verifier(`un coup rompt les tentacules : lâchés (${lache}), dispersés dans trois sens (${ecartes}) ; liés pendant le répit ${pendant} (0), après ${apres} (3)`, lache && ecartes && pendant === 0 && apres === 3)
}

// LE DISPOSITIF EST SOLIDE (Keko, 01/12 — voir `heurterLeDispositif`) : un insecte posé dedans en est sorti ; le vaisseau
// qui le percute à 60 rebondit SANS RIEN PERDRE (Keko, 02/12) ; posé contre lui, lentement, il est seulement repoussé ;
// une roche qui l'atteint s'y brise
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const essai = (vx: number): { sorti: boolean; vx: number; perdu: number; dedans: boolean } => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 10
    w.progression = { ...(w.progression ?? {}), enCours: { sorte: 'defense', rang: 0, x: 60, y: 0, pv: 40, pvMax: 40, debut: 0, fin: 1e9 } } as unknown as Monde['progression']
    const e: Ennemi = { id: 4200, corps: { ...nouveauVaisseau(), x: 62, y: 1 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    w.vaisseau = { ...w.vaisseau, x: 60 - 22 - cfg.rayon - 1, y: 0, vx, vy: 0 }
    const c0 = w.coque
    for (let i = 0; i < 12; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { sorti: Math.hypot(e.corps.x - 60, e.corps.y) >= 22 + rayonDe(cfg, e) - 1e-6, vx: w.vaisseau.vx, perdu: c0 - w.coque, dedans: Math.hypot(w.vaisseau.x - 60, w.vaisseau.y) < 22 + cfg.rayon - 1e-6 }
  }
  const [vite, lent] = [essai(60), essai(3)]
  {
    const w = nouveauMonde(cfg, 6)
    w.invasion.prochainA = 1e9
    w.progression = { ...(w.progression ?? {}), enCours: { sorte: 'defense', rang: 0, x: 60, y: 0, pv: 40, pvMax: 40, debut: 0, fin: 1e9 } } as unknown as Monde['progression']
    const r: Ennemi = { id: 4300, corps: { ...nouveauVaisseau(), x: 60, y: -60, vx: 0, vy: 200 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 12, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 1e6 } }
    w.ennemis.push(r)
    const n0 = w.pepites.length
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    verifier(`une roche lancée sur le dispositif s'y brise (${!w.ennemis.includes(r) || r.pv <= 0}), sans butin (${w.pepites.length - n0})`, (!w.ennemis.includes(r) || r.pv <= 0) && w.pepites.length === n0)
  }
  verifier(`le dispositif est solide : l'insecte en est sorti (${vite.sorti}) ; percuté à 60, le vaisseau rebondit (${vite.vx.toFixed(0)} < 0) et perd ${vite.perdu} (0) ; posé à 3, il perd ${lent.perdu} (0) ; jamais dedans (${!vite.dedans && !lent.dedans})`, vite.sorti && vite.vx < 0 && vite.perdu === 0 && lent.perdu === 0 && !vite.dedans && !lent.dedans)
}

// COMBUSTION, SURTENSION, AURA GLACIALE (Keko, 24/11 — voir `ELEMENTAIRES`) : un insecte en feu tué par un canon explose —
// son voisin à 8 perd 60, le lointain rien ; sans la carte, rien. Un arc (à chance 1) frappe le plus proche seul, ou avec
// la Surtension les deux voisins à portée. L'aure glace l'insecte à 30 du vaisseau, pas celui à 90, sans dégâts, et sans
// le geler net même avec Gel profond (à chance 1)
{
  const base: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const insecte = (id: number, x: number, y: number, plus: Partial<Ennemi> = {}): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...plus })
  const canon = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true }
  const jouer = (cfg: ConfigVaisseau, n: number, ...es: Ennemi[]) => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = cfg.armes.map(() => 0)
    w.ennemis.push(...es)
    for (let i = 0; i < n; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return w
  }
  // COMBUSTION
  const combustion = (carte: boolean): { voisin: number; loin: number } => {
    const cfg = { ...base, armes: [canon], elementaires: { ...base.elementaires, combustion: carte } }
    const v = insecte(2701, 60, 8)
    const l = insecte(2702, 60, 60)
    jouer(cfg, 30, insecte(2700, 60, 0, { pv: 5, bruleA: 10, dpsBrulure: 0, dureeBrulure: 6 }), v, l)
    return { voisin: 1e6 - v.pv, loin: 1e6 - l.pv }
  }
  const [cOui, cNon] = [combustion(true), combustion(false)]
  // (… et grandie de moitié par les cartes « Brûlure » — voir `ConfigVaisseau.renforts` : 90)
  const cRenfort = (() => {
    const cfg = { ...base, armes: [canon], elementaires: { ...base.elementaires, combustion: true }, renforts: { ...base.renforts, feu: 0.5 } }
    const v = insecte(2703, 60, 8)
    jouer(cfg, 30, insecte(2704, 60, 0, { pv: 5, bruleA: 10, dpsBrulure: 0, dureeBrulure: 6 }), v)
    return 1e6 - v.pv
  })()
  // (… ET GRANDIE PAR LES CARTES DE ZONE DES ARMES QUI ENFLAMMENT — Keko, 01/12 : sa zone ×1,5, l'événement le dit, et le
  // voisin à 4,2 fois le rayon, hors de la zone de base, est touché)
  const cZone = (() => {
    const cfg = { ...base, armes: [canon], elementaires: { ...base.elementaires, combustion: true }, explosionDeCombustion: 1.5 }
    const mort = insecte(2705, 60, 0, { pv: 5, bruleA: 10, dpsBrulure: 0, dureeBrulure: 6 })
    const r = rayonDe(cfg, mort)
    const v = insecte(2706, 60, r * 4.2)
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    w.ennemis.push(mort, v)
    let rayon = 0
    for (let i = 0; i < 30; i++) for (const x of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (x.type === 'explosionDeZone') rayon = x.rayon / r
    return { rayon, voisin: 1e6 - v.pv }
  })()
  // (… ET ELLE ENFLAMME CE QU'ELLE TOUCHE — Keko, 01/12 : le voisin survit, et brûle)
  const cFeu = (() => {
    const cfg = { ...base, brulureDesEtats: 20, armes: [canon], elementaires: { ...base.elementaires, combustion: true } }
    const v = insecte(2707, 60, 8)
    const w = jouer(cfg, 30, insecte(2708, 60, 0, { pv: 5, bruleA: 10, dpsBrulure: 20, dureeBrulure: 6 }), v)
    return (v.bruleA ?? -1) > w.t && v.pv > 0
  })()
  verifier(`la combustion enflamme ce qu'elle touche : le voisin brûle (${cFeu})`, cFeu)
  verifier(`la combustion sous +50 % de zone : l'explosion à ${cZone.rayon.toFixed(1)} fois son rayon (4,5), le voisin à 4,2 perd ${cZone.voisin} (60)`, Math.abs(cZone.rayon - 4.5) < 1e-9 && cZone.voisin === 60)
  // SURTENSION
  const surtension = (carte: boolean): number => {
    const arme = { ...canon, electrocution: { duree: 6, chance: 100, degats: 20, saut: 45 } }
    const cfg = { ...base, armes: [arme], elementaires: { ...base.elementaires, surtension: carte } }
    const a = insecte(2711, 40, 25)
    const b = insecte(2712, 40, -30)
    jouer(cfg, 30, insecte(2710, 40, 0, { electrocute: { jusque: 8, chance: 100, degats: 20, saut: 45 } }), a, b)
    return [a, b].filter((x) => x.pv < 1e6).length
  }
  const [sOui, sNon] = [surtension(true), surtension(false)]
  // (RAMIFICATION, TOUS CEUX À PORTÉE ET LE SAUT GRANDI — Keko, 01/12 : quatre voisins à 25, 30, 40 et 55 de lui ; au saut de
  // 45, trois sont frappés, pas celui à 55 ; au saut de 56,25 — « Zone / portée » +25 % —, les quatre)
  const ramification = (saut: number): number => {
    const arme = { ...canon, electrocution: { duree: 6, chance: 100, degats: 20, saut } }
    const cfg = { ...base, armes: [arme], elementaires: { ...base.elementaires, surtension: true } }
    const vs = [insecte(2731, 40, 25), insecte(2732, 40, -30), insecte(2733, 80, 0), insecte(2734, 40, 55)]
    jouer(cfg, 30, insecte(2730, 40, 0, { electrocute: { jusque: 8, chance: 100, degats: 20, saut } }), ...vs)
    return vs.filter((x) => x.pv < 1e6).length
  }
  const [r45, r56] = [ramification(45), ramification(56.25)]
  verifier(`ramification : l'arc frappe ${r45} voisins sur 4 au saut de 45 (3), ${r56} au saut grandi de 56,25 (4)`, r45 === 3 && r56 === 4)
  // AURA GLACIALE
  const sauve = { ...ELEMENTAIRES.gelure }
  ELEMENTAIRES.gelure.chance = 100
  const cfgA = { ...base, armes: [], elementaires: { ...base.elementaires, auraGlaciale: true, gelure: true } }
  const pres = insecte(2720, 30, 0)
  const loin = insecte(2721, 90, 0)
  const wA = jouer(cfgA, 60, pres, loin)
  Object.assign(ELEMENTAIRES.gelure, sauve)
  const glace = (pres.geleA ?? -1) > wA.t && (loin.geleA ?? -1) <= wA.t && pres.pv === 1e6 && (pres.figeA ?? -1) <= wA.t
  verifier(`combustion : le voisin perd ${cOui.voisin} (60), ${cRenfort} sous +50 % de renfort (90), le lointain ${cOui.loin} (0), sans la carte ${cNon.voisin} (0) ; surtension : l'arc frappe ${sOui} voisins (2), sans elle ${sNon} (1) ; aura glaciale : l'insecte proche sous givre, le lointain non, sans dégâts ni gel net (${glace})`,
    cOui.voisin === 60 && cOui.loin === 0 && cNon.voisin === 0 && cRenfort === 90 && sOui === 2 && sNon === 1 && glace)
}

// TRIPLE RAIL (Keko, 24/11 — voir `Arme.cotes`) : un tir du railgun part en trois balles — la principale, et deux à ± 15°,
// moitié moins fortes, moitié moins larges
{
  const railgun = { id: 'railgun', cadence: 99, degats: 160, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, tousSens: true, perforant: true, balle: { part: 0.75, calibre: 2 }, cotes: { angle: (15 * Math.PI) / 180, part: 0.5, calibre: 0.5 } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [0]
  w.ennemis.push({ id: 2800, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const balles = w.obus.filter((o) => o.arme === 'railgun').map((o) => ({ deg: Math.round((Math.atan2(o.vy, o.vx) * 180) / Math.PI), degats: o.degats, calibre: o.balle?.calibre })).sort((p, q) => p.deg - q.deg)
  verifier(`triple rail : ${balles.map((b) => `${b.deg}° ${b.degats} calibre ${b.calibre}`).join(' ; ')} (−15° 80 calibre 1 ; 0° 160 calibre 2 ; 15° 80 calibre 1)`, balles.length === 3 && balles[0].deg === -15 && balles[2].deg === 15 && balles[1].degats === 160 && balles[0].degats === 80 && balles[2].calibre === 1 && balles[1].calibre === 2)
}

// AMPLIFICATION (Keko, 24/11 — voir `Arme.balle`) : la balle gagne 25 % à chaque insecte traversé — trois en ligne
// perdent 160, 200, 250 ; sans la carte, 160, 120, 90
{
  const essai = (part: number): number[] => {
    const railgun = { id: 'railgun', cadence: 99, degats: 160, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, tousSens: true, perforant: true, balle: { part, calibre: 2 } }
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const es = [60, 90, 120].map((x, k): Ennemi => ({ id: 2900 + k, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...es)
    for (let i = 0; i < 20; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return es.map((e) => Math.round(1e6 - e.pv))
  }
  const [plus, moins] = [essai(1.25), essai(0.75)]
  verifier(`amplification : ${plus.join(', ')} (160, 200, 250) ; sans elle ${moins.join(', ')} (160, 120, 90)`, plus.join() === '160,200,250' && moins.join() === '160,120,90')
}

// CONDUCTION (Keko, 24/11 — voir `Arme.sphere.foudre.rebonds`) : la bobine foudroie l'insecte le plus proche (58), et
// l'éclair saute sur deux autres, l'un après l'autre, à −20 % (46,4, puis 37,12) ; le quatrième, trop loin, rien
{
  const tesla = { id: 'tesla', cadence: 2.6, degats: 58, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, sphere: { vitesse: 0, duree: 3, rayon: 20, periode: 0.6, vitesseTir: 0, foudre: { cibles: 1, rebonds: { n: 2, saut: 45, attenuation: 0.8 } } } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [tesla], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [1e9]
  const es = [[100, 10], [100, 40], [100, 70], [100, 160]].map(([x, y], k): Ennemi => ({ id: 3000 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
  w.ennemis.push(...es)
  w.spheres.push({ id: 3100, arme: 0, x: 100, y: 0, vx: 0, vy: 0, nee: w.t, tirA: w.t })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const perdus = es.map((e) => Math.round((1e6 - e.pv) * 100) / 100)
  verifier(`conduction : ${perdus.join(', ')} (58, 46.4, 37.12, 0)`, perdus.join() === '58,46.4,37.12,0')
}

// ACCUMULATEUR (Keko, 24/11 — voir `Arme.sphere.accumulateur`) : critique à chaque coup, une boule qui foudroie un insecte
// à chaque décharge frappe 58, puis 58 × 1,2, puis 58 × 1,4 (le critique en plus) ; sans la carte, toujours 58
{
  const essai = (accu: boolean): number[] => {
    const tesla = { id: 'tesla', cadence: 2.6, degats: 58, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, sphere: { vitesse: 0, duree: 3, rayon: 20, periode: 0.6, vitesseTir: 0, foudre: { cibles: 1 }, ...(accu ? { accumulateur: 0.2 } : {}) } }
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [tesla], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: TOUT_CRITIQUE } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [1e9]
    const e: Ennemi = { id: 3200, corps: { ...nouveauVaisseau(), x: 100, y: 10 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    w.spheres.push({ id: 3201, arme: 0, x: 100, y: 0, vx: 0, vy: 0, nee: w.t, tirA: w.t })
    const coups: number[] = []
    let avant = e.pv
    for (let i = 0; i < 80; i++) {
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      if (e.pv < avant) coups.push(Math.round((avant - e.pv) / cfg.passifs.critiqueFacteur * 100) / 100), (avant = e.pv)
    }
    return coups
  }
  const [oui, non] = [essai(true), essai(false)]
  verifier(`accumulateur : la boule frappe ${oui.join(', ')} avant critique (58, 69.6, 81.2) ; sans la carte ${non.join(', ')} (58, 58, 58)`, oui.slice(0, 3).join() === '58,69.6,81.2' && non.slice(0, 3).join() === '58,58,58')
}

// MAGNÉTISME (Keko, 24/11 — voir `Arme.sphere.magnetisme`) : son anneau se referme toutes les 0,9 s — l'insecte à 50 de
// la boule, touché, est poussé vers elle ; celui à 120 jamais ; le cristal à 40 est emporté et compte au centre ; celui à
// 120 reste là
{
  const tesla = { id: 'tesla', cadence: 2.6, degats: 0, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, sphere: { vitesse: 0, duree: 5, rayon: 1, periode: 99, vitesseTir: 0, foudre: { cibles: 0 }, magnetisme: { rayon: 60, periode: 0.9, impulsion: 10 } } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [tesla], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [1e9]
  const pres: Ennemi = { id: 3300, corps: { ...nouveauVaisseau(), x: 250, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  const loin: Ennemi = { ...pres, id: 3301, corps: { ...nouveauVaisseau(), x: 320, y: 0 } }
  w.ennemis.push(pres, loin)
  w.spheres.push({ id: 3302, arme: 0, x: 200, y: 0, vx: 0, vy: 0, nee: w.t, tirA: 1e9 })
  w.pepites.push({ x: 200, y: 40, vx: 0, vy: 0, minerai: 'fer', valeur: 1 } as (typeof w.pepites)[number], { x: 200, y: -120, vx: 0, vy: 0, minerai: 'fer', valeur: 1 } as (typeof w.pepites)[number])
  const xp0 = w.invasion.xp
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const restants = w.pepites.map((p) => Math.round(p.y))
  verifier(`magnétisme : l'insecte proche, touché par l'anneau, s'est rapproché de ${(250 - pres.corps.x).toFixed(1)} (10, ou 20 s'il a pris deux tours), le lointain de ${(320 - loin.corps.x).toFixed(1)} (0) ; le cristal proche compte (${w.invasion.xp - xp0} d'expérience), restent ${restants.join(', ')} (−120)`, 250 - pres.corps.x >= 9 && 250 - pres.corps.x <= 21 && Math.abs(320 - loin.corps.x) < 1e-6 && w.invasion.xp > xp0 && restants.join() === '-120')
}

// HAUTE TENSION (Keko, 24/11 — voir `Arme.sphere.trainee`) : la boule file à 45 ; un insecte posé une seconde plus tard
// sur sa course, derrière elle, y perd environ 30 en une seconde et y est électrocuté ; trois secondes plus tard, sa
// traînée de là est éteinte
{
  const tesla = { id: 'tesla', cadence: 2.6, degats: 0, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, electrocution: { duree: 6, chance: 0, degats: 20, saut: 45 }, sphere: { vitesse: 45, duree: 6, rayon: 1, periode: 99, vitesseTir: 0, foudre: { cibles: 0 }, trainee: { duree: 2, dps: 30, largeur: 5 } } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: [tesla], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [1e9]
  w.spheres.push({ id: 3400, arme: 0, x: 100, y: 0, vx: 45, vy: 0, nee: w.t, tirA: 1e9 })
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const e: Ennemi = { id: 3401, corps: { ...nouveauVaisseau(), x: 120, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const perdu = 1e6 - e.pv
  const electrocute = (e.electrocute?.jusque ?? 0) > w.t
  for (let i = 0; i < 120; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const avant = e.pv
  for (let i = 0; i < 30; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  // (… LARGE COMME TOUTE SA ZONE, `largeur` 0 : un insecte à 30 de côté de sa course, dans les 42 de la boule, y est pris)
  const large = { ...tesla, sphere: { ...tesla.sphere, rayon: 42, trainee: { duree: 2, dps: 10, largeur: 0 } } }
  const cl: ConfigVaisseau = { ...cfg, armes: [large] }
  const w2 = nouveauMonde(cl, 5)
  w2.invasion.prochainA = 1e9
  w2.t = 2
  w2.armesA = [1e9]
  w2.spheres.push({ id: 3410, arme: 0, x: 100, y: 0, vx: 45, vy: 0, nee: w2.t, tirA: 1e9 })
  for (let i = 0; i < 60; i++) avancerLeMonde(cl, w2, 1 / 60, { x: 0, y: 0 })
  const cote: Ennemi = { ...e, id: 3411, corps: { ...nouveauVaisseau(), x: 120, y: 30 }, pv: 1e6, electrocute: undefined }
  w2.ennemis.push(cote)
  for (let i = 0; i < 60; i++) avancerLeMonde(cl, w2, 1 / 60, { x: 0, y: 0 })
  verifier(`haute tension : une seconde sur la traînée, ${perdu.toFixed(1)} perdus (environ 30), électrocuté ${electrocute} ; éteinte, ${(avant - e.pv).toFixed(1)} (0) ; large comme sa zone, à 30 de côté : ${(1e6 - cote.pv).toFixed(1)} (environ 10)`, perdu > 20 && perdu <= 31 && electrocute && avant - e.pv < 1e-6 && 1e6 - cote.pv > 6 && 1e6 - cote.pv <= 10.5)
}

// AFFAIBLISSEMENT (Keko, 24/11, 01/12 — voir `reductionDAffaiblissement`) : un insecte rongé mord 35 % moins fort ; avec
// +50 % de cartes « Corrosion », 52,5 % ; +100 %, la brute à 70 % passe la ligne, 69,4 % ; +900 %, 96 %, jamais 100 % ;
// sain, toute sa morsure
{
  const essai = (ronge: boolean, renfort: number): number => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1000, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, elementaires: { ...VAISSEAU.elementaires, affaiblissement: true }, renforts: { ...VAISSEAU.renforts, corrosion: renfort } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.ennemis.push({ id: 3500, corps: { ...nouveauVaisseau(), x: cfg.rayon + 3, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 0, ...(ronge ? { acide: { jusque: 10, dps: 0, bonus: 0 } } : {}) })
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return 1000 - w.coque
  }
  const sain = essai(false, 0)
  const [r0, r5, r10, r9] = [essai(true, 0) / sain, essai(true, 0.5) / sain, essai(true, 1) / sain, essai(true, 9) / sain]
  const courbe = [0.65, 0.8, 1.05, 1.75].map((x) => (reductionDAffaiblissement(x) * 100).toFixed(1)).join(' / ')
  verifier(`affaiblissement : une morsure de ${sain} ; rongé, ${r0.toFixed(3)} (0,65) ; +50 % de corrosion, ${r5.toFixed(3)} (0,475) ; +100 %, ${r10.toFixed(3)} (0,306) ; +900 %, ${r9.toFixed(3)} (0,038, jamais 0) ; la courbe aux brutes 65, 80, 105, 175 : ${courbe} %`,
    sain > 0 && Math.abs(r0 - 0.65) < 1e-6 && Math.abs(r5 - 0.475) < 1e-6 && Math.abs(r10 - 0.30625) < 1e-6 && r9 > 0 && r9 < 0.04 && reductionDAffaiblissement(0.65) === 0.65 && reductionDAffaiblissement(0.9125) > 0.799 && reductionDAffaiblissement(0.9125) < 0.801)
}

// L'AFFAIBLISSEMENT SUR TOUS LES DÉGÂTS (Keko, 01/12 : « projectiles, charges, contact, tout ») : un cracheur rongé lance des
// crachats à 65 % ; sain, entiers ; la larve morte rongée explose à 65 %
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, elementaires: { ...VAISSEAU.elementaires, affaiblissement: true } }
  const crachat = (ronge: boolean): number => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.ennemis.push({ id: 3510, sorte: 'cracheur', corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, ...(ronge ? { acide: { jusque: 1e9, dps: 0, bonus: 0 } } : {}) } as Ennemi)
    for (let i = 0; i < 180; i++) {
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      const tr = w.tirs.find((x) => x.arme === 'crachat')
      if (tr !== undefined) return tr.degats ?? 0
    }
    return -1
  }
  const [sain, ronge] = [crachat(false), crachat(true)]
  const larve = (() => {
    const w = nouveauMonde(cfg, 5)
    const e = { id: 3511, sorte: 'larve', corps: { ...nouveauVaisseau(), x: 0, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, acide: { jusque: 1e9, dps: 0, bonus: 0 } } as Ennemi
    return faiblesseDe(cfg, w, e)
  })()
  verifier(`l'affaiblissement sur tout : un crachat sain ${sain}, rongé ${ronge} (${(sain * 0.65).toFixed(2)}) ; la faiblesse d'une larve rongée ${larve} (0,65)`, sain > 0 && Math.abs(ronge - sain * 0.65) < 1e-9 && Math.abs(larve - 0.65) < 1e-9)
}

// COURT-CIRCUIT (Keko, 24/11 — voir `Arme.sphere.court`) : à sa fin, la boule de rayon 20 décharge 2,5 fois ses dégâts de
// 60 sur 30 (1,5 fois sa zone) : l'insecte à 25 perd 150, celui à 50 rien
{
  const tesla = { id: 'tesla', cadence: 2.6, degats: 60, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false, sphere: { vitesse: 0, duree: 0.5, rayon: 20, periode: 99, vitesseTir: 0, foudre: { cibles: 0 }, court: { part: 2.5, taille: 1.5 } } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e9, armes: [tesla], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.t = 2
  w.armesA = [1e9]
  const pres: Ennemi = { id: 3600, corps: { ...nouveauVaisseau(), x: 125, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  const loin: Ennemi = { ...pres, id: 3601, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e6 }
  w.ennemis.push(pres, loin)
  w.spheres.push({ id: 3602, arme: 0, x: 100, y: 0, vx: 0, vy: 0, nee: w.t, tirA: 1e9 })
  for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`court-circuit : l'insecte à 25 perd ${1e6 - pres.pv} (150), celui à 50 ${1e6 - loin.pv} (0) ; la boule est finie (${w.spheres.length === 0})`, 1e6 - pres.pv === 150 && loin.pv === 1e6 && w.spheres.length === 0)
}

// L'ORAGE ET LA POLARITÉ DE LA BOBINE (Keko, 10/12 — voir `Arme.sphere.foudre.eventail`, `Arme.sphere.poursuite`) : chaque
// ennemi foudroyé lance un arc sur ses deux plus proches, à pleins dégâts, hors de la zone s'il le faut, déjà foudroyé ou
// non (A frappe B, B frappe A) ; la boule qui traque vire vers l'ennemi et se pose sur lui
{
  const base = { id: 'tesla', cadence: 2.6, degats: 60, portee: 120, vitesse: 0, vie: 0, dispersion: 0, guide: false }
  const monde = (arme: object): { cfg: ConfigVaisseau; w: ReturnType<typeof nouveauMonde> } => {
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } } as ConfigVaisseau
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [1e9]
    return { cfg, w }
  }
  const ins = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  const o = monde({ ...base, sphere: { vitesse: 0, duree: 1, rayon: 20, periode: 99, vitesseTir: 0, foudre: { cibles: 2, eventail: { n: 2, saut: 45 } } } })
  const A = ins(3610, 110, 0)
  const B = ins(3611, 115, 0)
  const Cx = ins(3612, 150, 0)
  o.w.ennemis.push(A, B, Cx)
  o.w.spheres.push({ id: 3613, arme: 0, x: 100, y: 0, vx: 0, vy: 0, nee: o.w.t, tirA: o.w.t })
  avancerLeMonde(o.cfg, o.w, 1 / 60, { x: 0, y: 0 })
  verifier(`l'Orage : A et B dans la zone, foudroyés et chacun frappé par l'arc de l'autre — ${1e6 - A.pv} et ${1e6 - B.pv} (120) ; C, hors de la zone, par leurs deux arcs — ${1e6 - Cx.pv} (120)`, 1e6 - A.pv === 120 && 1e6 - B.pv === 120 && 1e6 - Cx.pv === 120)
  const t = monde({ ...base, sphere: { vitesse: 45, duree: 5, rayon: 20, periode: 99, vitesseTir: 0, foudre: { cibles: 0 }, poursuite: { vue: 80, force: 4 } } })
  const proie = ins(3620, 100, 50)
  t.w.ennemis.push(proie)
  t.w.spheres.push({ id: 3621, arme: 0, x: 100, y: 0, vx: 45, vy: 0, nee: t.w.t, tirA: 1e9 })
  for (let i = 0; i < 60 * 2.5; i++) avancerLeMonde(t.cfg, t.w, 1 / 60, { x: 0, y: 0 })
  const sp = t.w.spheres[0]
  const d = sp === undefined ? Infinity : Math.hypot(sp.x - 100, sp.y - 50)
  verifier(`la Polarité : lancée de travers, la boule est à ${d.toFixed(1)} de sa proie après 2,5 s (moins de 6)`, d < 6)
}

// LE RAILGUN ÉLECTRIQUE (Keko, 24/11 : la carte Cryogénique « applique l'état d'électricité » à la place) : la balle
// électrocute ce qu'elle traverse, et son sillon ce qui y passe
{
  const railgun = { id: 'railgun', cadence: 99, degats: 100, portee: 190, vitesse: 900, vie: 190 / 900, dispersion: 0, guide: false, tousSens: true, perforant: true, balle: { part: 1, calibre: 2 }, sillon: { duree: 2, part: 0.3, largeur: 4 }, electrocution: { duree: 6, chance: 0, degats: 20, saut: 45 } }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [railgun], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  const cible: Ennemi = { id: 2010, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  const passant: Ennemi = { id: 2011, corps: { ...nouveauVaisseau(), x: 80, y: 60 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(cible, passant)
  w.verrou = 2010
  for (let i = 0; i < 18; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const passantAvant = (passant.electrocute?.jusque ?? 0) > w.t
  for (let i = 0; i < 10; i++) {
    passant.corps = { ...passant.corps, x: 80, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const balle = (cible.electrocute?.jusque ?? 0) > w.t
  const sillon = (passant.electrocute?.jusque ?? 0) > w.t
  verifier(`le railgun électrique : la cible traversée est électrocutée (${balle}) ; l'insecte hors de la course ne l'est pas (${passantAvant}), entré dans le sillon il l'est (${sillon})`, balle && !passantAvant && sillon)
}

// LA CORROSION GAGNE TOUTES LES VARIATIONS DU LASER (Keko, 23/11 : « toutes les variations du laser appliquent corrosion si
// on a la variation Corrosion — ricochet, explosions… ») : la cible, un voisin dans l'onde de l'Impulsion, un insecte plus
// loin où le Ricochet rebondit ; le tir, le rayon concentré, la Détonation (tout critique) — chacun ronge tous ceux qu'il
// touche
{
  const ronges = (sorte: string): string => {
    const laser = { id: 'laser', cadence: 99, degats: 100, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, corrosif: { duree: 3, bonus: 0.35 }, ...(sorte === 'impulsion' || sorte === 'concentre-impulsion' ? { zone: { rayon: 16, part: 0.5 } } : {}), ...(sorte === 'ricochet' || sorte === 'concentre-ricochet' ? { ricochet: { rebonds: 2, portee: 80, part: 0.7 } } : {}), ...(sorte.startsWith('concentre') ? { concentre: { duree: 0.5 } } : {}), ...(sorte === 'detonation' ? { detonation: { rayon: 24, part: 2 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [laser], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false }, passifs: { ...VAISSEAU.passifs, critique: sorte === 'detonation' ? 1 : 0 } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    // (la cible ; un voisin à 12, dans l'onde et la détonation ; un troisième à 23 d'elle — hors de l'onde, 16 + 4, dans la
    // détonation, 24 + 4 —, à 11 du voisin : le rebond y va, plutôt que de revenir sur la cible, à 12)
    const ins = [[60, 0], [60, 12], [60, 23]].map(([x, y], k): Ennemi => ({ id: 2100 + k, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }))
    w.ennemis.push(...ins)
    w.verrou = 2100
    for (let i = 0; i < 40; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return ins.map((e) => (e.acide !== undefined && e.acide.jusque > w.t ? 'R' : '-')).join('')
  }
  // (ce qu'on attend : la cible toujours ; le voisin par l'onde, la détonation ou le rebond ; le troisième par la détonation
  // ou le second rebond)
  const attendu: Record<string, string> = { tir: 'R--', impulsion: 'RR-', ricochet: 'RRR', detonation: 'RRR', concentre: 'R--', 'concentre-impulsion': 'RR-', 'concentre-ricochet': 'RRR' }
  const vu = Object.keys(attendu).map((k) => [k, ronges(k)] as const)
  verifier(`la corrosion gagne toutes les variations du laser (R rongé) : ${vu.map(([k, v]) => `${k} ${v} (${attendu[k]})`).join(', ')}`, vu.every(([k, v]) => v === attendu[k]))
}

// L'ÉLECTROCUTION SAUTE SUR UN COUP ÉLECTRIQUE (Keko, 24/11) : un insecte électrocuté (chance 1) frappé par un canon
// électrique — un arc saute sur son voisin à 30 : 20 points, électrocuté à son tour ; chance 0, rien ; frappé par un canon
// qui ronge, pas électrique, rien (« si j'inflige des dégâts corrosifs à une cible sous électrocution, l'effet ne se
// déclenche pas ») ; brûlé sans être frappé, rien ; le voisin trop loin (60 > 45) : L'ARC REVIENT SUR LUI (30/11)
{
  const essai = (chance: number, tir: boolean, voisin = 30, electrique = true): { arcs: number; perdu: number; electrocute: boolean } => {
    const arme = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, ...(electrique ? { electrocution: { duree: 6, chance, degats: 20, saut: 45 } } : { corrosif: { duree: 3, bonus: 0.2 } }) }
    const cfg = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: tir ? [arme] : [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const e: Ennemi = { id: 2300, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, electrocute: { jusque: 8, chance, degats: 20, saut: 45 }, ...(tir ? {} : { bruleA: 8, dpsBrulure: 100, dureeBrulure: 6 }) }
    const o: Ennemi = { id: 2301, corps: { ...nouveauVaisseau(), x: 40, y: voisin }, pv: 1000, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e, o)
    let arcs = 0
    for (let i = 0; i < 40; i++) arcs += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((x) => x.type === 'arcDElectrocution').length
    return { arcs, perdu: 1000 - o.pv, electrocute: (o.electrocute?.jusque ?? 0) > w.t }
  }
  const [oui, non, ronge, brule, loin] = [essai(100, true), essai(0, true), essai(100, true, 30, false), essai(100, false), essai(100, true, 60)]
  verifier(`l'électrocution saute sur un coup électrique : chance 1, ${oui.arcs} arc (1), le voisin perd ${oui.perdu} (20), électrocuté ${oui.electrocute} ; chance 0, ${non.arcs} arc ; un coup qui ronge, ${ronge.arcs} ; brûlé sans coup, ${brule.arcs} ; voisin à 60, personne à portée, pas d'arc (Keko, 01/12) : ${loin.arcs} (0), le voisin perd ${loin.perdu} (0)`, oui.arcs === 1 && oui.perdu === 20 && oui.electrocute && non.arcs === 0 && ronge.arcs === 0 && brule.arcs === 0 && loin.arcs === 0 && loin.perdu === 0)
  // (LA PORTÉE GRANDIT LE SAUT DE L'ARC — Keko, 30/11 : « Zone / portée » +25 %, 45 → 56,25)
  const portee = armeAmelioree({ id: 'canon', cadence: 1, degats: 10, portee: 100, vitesse: 300, vie: 1, dispersion: 0, guide: false, electrocution: { duree: 6, chance: 0.2, degats: 20, saut: 45 } } as Arme, 'portee', 0.25)
  verifier(`« Zone / portée » +25 % : le saut de l'arc d'électrocution ${portee.electrocution?.saut} (56.25)`, Math.abs((portee.electrocution?.saut ?? 0) - 45 * Math.sqrt(1.25)) < 1e-6)
}

// SEULE UNE ATTAQUE QUI RONGE RELANCE LA CORROSION (Keko, 23/11 : « si une attaque qui n'applique pas corrosion touche un
// ennemi sous corrosion, ça ne relance pas la durée de corrosion ») : un insecte rongé jusqu'à 6 s ; un canon sans
// corrosion le frappe à 2 s — la fin ne bouge pas ; un laser corrosif le frappe — elle repart à 6 s de ce coup
{
  const essai = (corrosif: boolean): number => {
    const arme = { id: 'canon', cadence: 99, degats: 10, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, tousSens: true, infaillible: true, ...(corrosif ? { corrosif: { duree: 3, bonus: 0.25 } } : {}) }
    const cfg = { ...VAISSEAU, coque: 1e9, dureeDesEtats: 6, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 }, derive: { ...VAISSEAU.derive, active: false } }
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.t = 2
    w.armesA = [0]
    const e: Ennemi = { id: 2200, corps: { ...nouveauVaisseau(), x: 40, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, acide: { jusque: 6, dps: 0, bonus: 0.25 } }
    w.ennemis.push(e)
    let touche = -1
    for (let i = 0; i < 60 && touche < 0; i++) if (avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.some((x) => x.type === 'ennemiTouche')) touche = w.t
    return (e.acide?.jusque ?? 0) - (corrosif ? touche : 0)
  }
  const [sans, avec] = [essai(false), essai(true)]
  verifier(`seule une attaque qui ronge relance la corrosion : frappé sans corrosion, elle finit toujours à ${sans.toFixed(2)} (6) ; par un tir corrosif, à ${avec.toFixed(2)} s de ce coup (6)`, Math.abs(sans - 6) < 1e-9 && Math.abs(avec - 6) < 0.02)
}

// TOUCHÉ, ON TRAVERSE LES INSECTES (Keko, 22/11 : « quand on est touché on est invincible un court instant ; je voudrais
// qu'on traverse aussi les ennemis ») : le temps qu'il clignote, un insecte posé sur lui ne l'écarte pas ; après, si ; une
// roche l'arrête toujours
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const ecart = (touche: boolean, roche: boolean): number => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    if (touche) w.intouchableJusque = w.t + cfg.invulnerabilite
    const corps = { ...nouveauVaisseau(), x: 2, y: 0 }
    w.ennemis.push(roche
      ? { id: 300, corps, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } }
      : { id: 300, corps, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }) // (sans morsure : elle le rendrait intouchable)
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return Math.hypot(w.ennemis[0].corps.x - w.vaisseau.x, w.ennemis[0].corps.y - w.vaisseau.y)
  }
  const [touche, frais, roche] = [ecart(true, false), ecart(false, false), ecart(true, true)]
  verifier(`touché, un insecte posé sur lui reste à ${touche.toFixed(1)} (il le traverse) ; sans coup reçu, il est écarté à ${frais.toFixed(1)} ; une roche l'écarte encore (${roche.toFixed(1)})`, touche < 4 && frais >= cfg.rayon && roche >= cfg.rayon)
}

// LONGER LA TEMPÊTE NE MET PAS À L'ABRI (Keko, 22/11 : « si je longe le vortex, les ennemis ne me touchent jamais ») : un
// vaisseau collé au bord de l'arène, arrêté ou qui le suit, est mordu ; les insectes n'entrent pas dans la tempête pour
// autant — d'à peine quelques unités, quand le vaisseau tout au bord les y pousse au contact
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const R = cfg.arene.rayon
  const longer = (d: number, vitesse: number): { mordu: number; dedans: number } => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.vaisseau = { ...w.vaisseau, x: d, y: 0 }
    for (let k = 0; k < 8; k++) w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: d - 150 - 20 * k, y: (k - 4) * 40 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
    let mordu = 0
    let dedans = 0
    let a = 0
    for (let i = 0; i < 60 * 10; i++) {
      a += (vitesse / d) / 60
      w.vaisseau = { ...w.vaisseau, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: -Math.sin(a) * vitesse, vy: Math.cos(a) * vitesse }
      const c0 = w.coque
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      if (w.coque < c0) mordu++
      for (const e of w.ennemis) dedans = Math.max(dedans, Math.hypot(e.corps.x, e.corps.y) - R)
    }
    return { mordu, dedans }
  }
  const cas = [[R - 60, 0], [R - 20, 0], [R - 5, 0], [R - 20, 40], [R - 5, 40]].map(([d, vit]) => ({ d, vit, ...longer(d, vit) }))
  verifier(`au bord de la tempête (${R}), le vaisseau est mordu : ${cas.map((x) => `à ${x.d}${x.vit > 0 ? ` en le suivant à ${x.vit}` : ''}, ${x.mordu} morsures, au plus ${x.dedans.toFixed(1)} dans la tempête`).join(' ; ')}`, cas.every((x) => x.mordu >= 3) && cas.every((x) => x.dedans < 12))
}

// ABATTU PRÈS DE LA TEMPÊTE, ILS ERRENT SANS À-COUPS (Keko, 22/11 : « quand je meurs, les ennemis tournent parfois sur
// place dans une rotation bizarre par à-coups ») : quarante insectes serrés autour d'une épave à cent du bord ; en huit
// secondes, aucun ne change de sens de rotation plus de quatre fois (douze ou treize avant)
{
  const I = VAISSEAU.invasion
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...I, active: true, sansPortail: true, continu: { ...I.continu, actif: true } }, arene: { ...VAISSEAU.arene, active: true }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, pv: 120, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 }, armes: [] }
  const x0 = cfg.arene.rayon - 100
  const w = nouveauMonde(cfg, 5)
  w.vaisseau = { ...w.vaisseau, x: x0, y: 0 }
  for (let k = 0; k < 40; k++) {
    const a = k * 2.399
    const d = 8 + 50 * ((k * 0.618) % 1)
    w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: x0 + Math.cos(a) * d, y: Math.sin(a) * d, cap: a + Math.PI }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  }
  w.phase = 'perdu'
  w.coque = 0
  w.invasion.retourA = 1e9
  const avant = new Map<number, number>()
  const sens = new Map<number, number>()
  const demiTours = new Map<number, number>()
  for (let i = 0; i < 60 * 8; i++) {
    w.invasion.prochainA = 1e9
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const e of w.ennemis) {
      const p = avant.get(e.id)
      avant.set(e.id, e.corps.cap)
      if (p === undefined) continue
      const d = Math.atan2(Math.sin(e.corps.cap - p), Math.cos(e.corps.cap - p))
      if (Math.abs(d) <= 0.01) continue
      if ((sens.get(e.id) ?? 0) !== 0 && Math.sign(d) !== sens.get(e.id)) demiTours.set(e.id, (demiTours.get(e.id) ?? 0) + 1)
      sens.set(e.id, Math.sign(d))
    }
  }
  const pire = Math.max(0, ...demiTours.values())
  verifier(`abattu à 100 de la tempête, 40 insectes errent sans à-coups : au plus ${pire} changements de sens de rotation en 8 s`, pire <= 4)
}

// ABATTU, LES INSECTES ERRENT (Keko, 21/11 : « pour éviter qu'ils se regroupent tous comme des idiots à l'endroit où on va
// respawn ») : trente insectes autour de l'épave ne s'y entassent pas en huit secondes
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  const compter = (errance: number): number => {
    const c2 = { ...cfg, invasion: { ...cfg.invasion, errance } }
    const w = nouveauMonde(c2, 5)
    w.invasion.prochainA = 1e9
    w.phase = 'perdu'
    w.invasion.retourA = 1e9
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * Math.PI * 2
      const d = 120 + 150 * ((k * 0.618) % 1)
      w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: Math.cos(a) * d, y: Math.sin(a) * d }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
    }
    for (let i = 0; i < 60 * 8; i++) avancerLeMonde(c2, w, 1 / 60, { x: 0, y: 0 })
    return w.ennemis.filter((e) => Math.hypot(e.corps.x - w.vaisseau.x, e.corps.y - w.vaisseau.y) < 50).length
  }
  const errent = compter(cfg.invasion.errance)
  verifier(`abattu, les insectes errent : au bout de 8 s, ${errent} sur 30 à moins de 50 de l'épave`, errent <= 3)
}

// LA ROCHE PRISE PAR LA TEMPÊTE (Keko, 21/11 : « pris dans la tempête, il se déplace comme les autres astéroïdes ; son
// verrouillage supprimé ; invincible, ni ciblable ni destructible, inerte ; on le fait disparaître hors de vue ») : entrée
// dans la tempête, elle quitte les ennemis, son verrou tombe ; elle tourne, vers le milieu de l'anneau ; aucun tir ne
// l'entame ; hors de vue, elle quitte le monde
{
  const canon = { id: 'canon', cadence: 0.2, degats: 10, portee: 400, vitesse: 400, vie: 2, dispersion: 0, guide: false, infaillible: true }
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [canon], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 }, derive: { ...VAISSEAU.derive, active: true, premier: 1e9 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.prochaineDeriveA = 1e9
  w.vaisseau = { ...w.vaisseau, x: 900, y: 0 }
  const roche: Ennemi = { id: 300, corps: { ...nouveauVaisseau(), x: 990, y: 0, vx: 40, vy: 0 }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } }
  w.ennemis.push(roche)
  verrouiller(w, 300)
  const verrouillee = w.verrou === 300
  let rMin = Infinity
  let rMax = 0
  let tourne = false
  let partieA = -1
  let tirs = 0
  let vue = false
  let quitte = false
  let verrouTombe = false
  for (let i = 0; i < 60 * 12; i++) {
    const evs = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements
    if (vue) tirs += evs.filter((e) => e.type === 'ennemiTouche').length
    w.vaisseau = { ...w.vaisseau, x: 900, y: 0, vx: 0, vy: 0 }
    const r = w.rochesPrises.find((x) => x.id === 300)
    if (r === undefined) {
      if (vue) {
        partieA = w.t
        break
      }
      continue
    }
    if (!vue) (vue = true), (quitte = !w.ennemis.includes(roche)), (verrouTombe = w.verrou === null)
    const rr = Math.hypot(r.x, r.y)
    if (w.t > 1) (rMin = Math.min(rMin, rr)), (rMax = Math.max(rMax, rr))
    if (r.y > 50) tourne = true
  }
  const milieu = cfg.arene.rayon + cfg.arene.largeur / 2
  verifier(`la roche prise par la tempête : verrouillée (${verrouillee}), elle quitte les ennemis (${quitte}) et son verrou tombe (${verrouTombe}) ; aucun tir ne la touche (${tirs}) ; elle tourne (${tourne}) dans la tempête, vers le milieu de l'anneau (${Math.round(rMin)}–${Math.round(rMax)}, milieu ${milieu}) ; hors de vue, elle part (à ${partieA.toFixed(1)} s)`, verrouillee && quitte && verrouTombe && tirs === 0 && tourne && rMin > cfg.arene.rayon && rMax <= milieu + 1 && partieA > 0 && partieA < 12)
}

// ABATTU, LE MANCHE DÉPLACE LA ZONE DE RETOUR (Keko, 21/11 : « que le joueur puisse déplacer la zone comme il déplace son
// vaisseau, plus lentement ») — SEULEMENT PENDANT LA RÉANIMATION (Keko, 05/12, voir `retour.charge`) : poussée pendant le
// compte, elle ne bouge pas ; pendant la réanimation, elle avance de `charge` fois `retour.vitesse` ; on revient là où elle est
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, x: 100, y: 0 }
  w.phase = 'perdu'
  w.coque = 0
  w.invasion.retourA = w.t + 1
  for (let i = 0; i < 60 * 0.9; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 1, y: 0 })
  const fige = w.vaisseau.x - 100
  for (let i = 0; i < 6; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const x0 = w.vaisseau.x
  const ch = cfg.invasion.retour.charge
  for (let i = 0; i < Math.round(60 * ch) - 1; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 1, y: 0 })
  const fait = w.vaisseau.x - x0
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`abattu, pendant le compte la zone ne bouge pas (${Math.round(fige)}) ; pendant la réanimation, le manche la déplace : ${Math.round(fait)} en ${ch} s (${Math.round(ch * cfg.invasion.retour.vitesse)} attendus) ; il revient là (${Math.round(w.vaisseau.x)})`, Math.abs(fige) < 0.01 && Math.abs(fait - ch * cfg.invasion.retour.vitesse) < 3 && (w.phase as string) === 'vol' && Math.abs(w.vaisseau.x - (100 + fait)) < 1)
}

// RIEN NE SE SUPERPOSE (Keko, 21/11 : « quand un astéroïde entre dans le vortex, des astéroïdes se superposent alors
// qu'ils ne devraient pas ») : les roches de la tempête ne se recouvrent jamais ; une roche prise ne recouvre aucune
// d'elles ; deux roches qui dérivent l'une vers l'autre rebondissent sans se traverser
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0 }, derive: { ...VAISSEAU.derive, active: true, premier: 1e9 } }
  // (la tempête : toutes ses paires, à trois instants)
  let recouvrements = 0
  for (const t of [0, 13.7, 61.2]) {
    const l = Array.from({ length: cfg.arene.roches }, (_, k) => rocheDeLaTempete(cfg, k, t))
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y) < l[i].rayon + l[j].rayon) recouvrements++
  }
  // (une roche prise : sa plus forte pénétration dans une roche de la tempête, sur six secondes)
  const roche = (id: number, x: number, y: number, vx: number, vy: number, rayon: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y, vx, vy }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.prochaineDeriveA = 1e9
  w.vaisseau = { ...w.vaisseau, x: 600, y: 600 }
  w.ennemis.push(roche(300, 990 * Math.cos(0.7), 990 * Math.sin(0.7), 40 * Math.cos(0.7), 40 * Math.sin(0.7), 20))
  let penetration = 0
  let prise = false
  for (let i = 0; i < 60 * 6; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    w.vaisseau = { ...w.vaisseau, x: 600, y: 600, vx: 0, vy: 0 }
    const r = w.rochesPrises.find((x) => x.id === 300)
    if (r === undefined) continue
    prise = true
    for (let k = 0; k < cfg.arene.roches; k++) {
      const q = rocheDeLaTempete(cfg, k, w.t)
      penetration = Math.max(penetration, r.rayon + q.rayon - Math.hypot(r.x - q.x, r.y - q.y))
    }
  }
  // (deux roches qui dérivent l'une vers l'autre)
  const w2 = nouveauMonde(cfg, 5)
  w2.invasion.prochainA = 1e9
  w2.prochaineDeriveA = 1e9
  const a = roche(400, -60, 0, 40, 0, 15)
  const b = roche(401, 60, 0, -40, 0, 15)
  w2.ennemis.push(a, b)
  let dMin = Infinity
  for (let i = 0; i < 60 * 3; i++) {
    avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    if (w2.ennemis.includes(a) && w2.ennemis.includes(b)) dMin = Math.min(dMin, Math.hypot(a.corps.x - b.corps.x, a.corps.y - b.corps.y))
  }
  verifier(`rien ne se superpose : la tempête, ${recouvrements} recouvrement(s) entre ses roches ; une roche prise (${prise}) s'enfonce au plus de ${penetration.toFixed(1)} dans les siennes ; deux roches face à face, au plus près à ${dMin.toFixed(1)} (contact à 30), et elles repartent (${a.corps.vx.toFixed(0)}, ${b.corps.vx.toFixed(0)})`, recouvrements === 0 && prise && penetration <= 0.01 && dMin >= 29.5 && a.corps.vx < 0 && b.corps.vx > 0)
}

// LE CORNU, L'INSECTE DE MILIEU DE GAMME (Keko, 21/11) : aucun la première minute, puis une part qui monte jusqu'au
// cinquième ; trois fois la vie, une fois et demie la taille, plus lent ; il rend trois pépites
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true }, cuirassier: { ...VAISSEAU.invasion.cuirassier, part: 0 }, moucheron: { ...VAISSEAU.invasion.moucheron, part: 0 } }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 }, forage: { ...VAISSEAU.forage, aimant: 0 } }
  const w = nouveauMonde(cfg, 5)
  const parMinute = [0, 0, 0, 0, 0, 0, 0]
  const nesParMinute = [0, 0, 0, 0, 0, 0, 0]
  let cornu: Ennemi | null = null
  for (let i = 0; i < 60 * 60 * 7; i++) {
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      if (e.type === 'ennemiApparait') {
        const en = w.ennemis.find((x) => x.id === e.id)!
        const mn = Math.min(6, Math.floor(w.t / 60))
        nesParMinute[mn]++
        if (en.sorte === 'cornu') (parMinute[mn]++), (cornu ??= { ...en, corps: { ...en.corps } })
      }
    w.ennemis = w.ennemis.filter((e) => e.id < 0)
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    // (les sortes naissent selon le NIVEAU — Keko, 29/11, voir `partDe` : ici trois niveaux par minute, posés à la main)
    w.invasion.niveau = Math.floor(w.t / 60) === 0 ? 0 : 1 + 4 * Math.floor(w.t / 60)
  }
  const part = (k: number): number => parMinute[k] / Math.max(1, nesParMinute[k])
  // (sa vitesse : un cornu et un petit lâchés côte à côte vers le vaisseau, deux secondes)
  const w2 = nouveauMonde(cfg, 5)
  w2.invasion.prochainA = 1e9
  const petit: Ennemi = { id: 500, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
  const gros: Ennemi = { ...petit, id: 501, corps: { ...nouveauVaisseau(), x: 200, y: 40 }, pv: 360, sorte: 'cornu' }
  w2.ennemis.push(petit, gros)
  for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
  const vPetit = Math.hypot(petit.corps.vx, petit.corps.vy)
  const vGros = Math.hypot(gros.corps.vx, gros.corps.vy)
  // (son butin)
  const w3 = nouveauMonde(cfg, 5)
  w3.invasion.prochainA = 1e9
  w3.ennemis.push({ ...gros, id: 600, corps: { ...nouveauVaisseau(), x: 300, y: 300 }, pv: 1 })
  w3.ennemis[0].pv = -1
  for (let i = 0; i < 2; i++) avancerLeMonde({ ...cfg, armes: [{ id: 'canon', cadence: 0.01, degats: 10, portee: 1000, vitesse: 4000, vie: 1, dispersion: 0, guide: false, infaillible: true }] }, w3, 1 / 60, { x: 0, y: 0 })
  verifier(`le cornu : ${part(0) * 100}% au niveau 0, ${Math.round(part(2) * 100)}% au 9, ${Math.round(part(5) * 100)}% au 21 (au palier 2, la moitié du contact — voir invasion.flot) ; ${cornu?.pv} points de vie (le petit 120), rayon ${rayonDe(cfg, cornu!)} (5), ${Math.round(vGros)} contre ${Math.round(vPetit)} de vitesse ; ${valeurDes(w3.pepites)} points de pépites (5,33 : 5 ou 6)`, part(0) === 0 && part(2) > 0.18 && part(2) < 0.33 && part(5) > 0.33 && part(5) < 0.55 && cornu?.pv === 360 && rayonDe(cfg, cornu!) === 7.5 && vGros < vPetit * 0.92 && valeurDes(w3.pepites) >= 5 && valeurDes(w3.pepites) <= 6)
}

// LE CUIRASSIER, L'INSECTE BLINDÉ (Keko, 21/11) : aucun avant trois minutes, puis une part qui monte jusqu'au vingt-
// cinquième vers la huitième ; dix fois la vie, 2,2 fois la taille, plus lent encore ; il rend dix pépites
{
  // (sans sa charge : on mesure sa marche — voir plus bas)
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, cuirassier: { ...VAISSEAU.invasion.cuirassier, attaques: { ...VAISSEAU.invasion.cuirassier.attaques, vue: 0 } } }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  const p = (palier: number): number => partDe(cfg, 'cuirassier', palier)
  const petit: Ennemi = { id: 500, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
  const blinde: Ennemi = { ...petit, id: 501, corps: { ...nouveauVaisseau(), x: 200, y: 60 }, sorte: 'cuirassier' }
  const g = gabaritDInsecte(cfg, blinde)
  const w2 = nouveauMonde(cfg, 5)
  w2.invasion.prochainA = 1e9
  w2.ennemis.push(petit, blinde)
  for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
  const vPetit = Math.hypot(petit.corps.vx, petit.corps.vy)
  const vBlinde = Math.hypot(blinde.corps.vx, blinde.corps.vy)
  verifier(`le cuirassier : ${p(8) * 100} % au palier 8, ${(p(9) * 100).toFixed(1)} % au palier 9 (son palier, d'un coup — Keko, 05/12 : aux événements, plus à la minute), ${(p(10) * 100).toFixed(1)} % au palier 10 ; ${120 * g.vie} points de vie, rayon ${rayonDe(cfg, blinde)}, ${Math.round(vBlinde)} contre ${Math.round(vPetit)} de vitesse, ${g.butin} pépites`, p(8) === 0 && Math.abs(p(9) - 0.7 * 0.08) < 1e-9 && Math.abs(p(10) - 0.65 * 0.08) < 1e-9 && g.vie === 40 && Math.abs(rayonDe(cfg, blinde) - 11) < 1e-9 && vBlinde < vPetit * 0.75 && g.butin === 21)
}

// LE MOUCHERON, LE MENU FRETIN (Keko, 21/11) : un insecte sur trois dès le départ ; un quart de la vie, 0,6 fois la
// taille, plus rapide ; une pépite une fois sur deux
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 } }
  const w = nouveauMonde(cfg, 5)
  let nes = 0
  let mouch = 0
  for (let i = 0; i < 60 * 50; i++) {
    for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements)
      if (e.type === 'ennemiApparait') {
        nes++
        if (w.ennemis.find((x) => x.id === e.id)?.sorte === 'moucheron') mouch++
      }
    w.ennemis = w.ennemis.filter((e) => e.id < 0)
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
  }
  const petit: Ennemi = { id: 500, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
  const mini: Ennemi = { ...petit, id: 501, corps: { ...nouveauVaisseau(), x: 200, y: 60 }, sorte: 'moucheron' }
  const g = gabaritDInsecte(cfg, mini)
  const w2 = nouveauMonde(cfg, 5)
  w2.invasion.prochainA = 1e9
  w2.ennemis.push(petit, mini)
  for (let i = 0; i < 60 * 4; i++) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
  const vPetit = Math.hypot(petit.corps.vx, petit.corps.vy)
  const vMini = Math.hypot(mini.corps.vx, mini.corps.vy)
  // (son butin : cent moucherons abattus)
  const cfg3 = { ...cfg, forage: { ...VAISSEAU.forage, aimant: 0 }, armes: [{ id: 'canon', cadence: 0.001, degats: 1e6, portee: 2000, vitesse: 1e5, vie: 1, dispersion: 0, guide: false, infaillible: true }] }
  const w3 = nouveauMonde(cfg3, 5)
  w3.invasion.prochainA = 1e9
  for (let k = 0; k < 100; k++) w3.ennemis.push({ ...mini, id: 1000 + k, corps: { ...nouveauVaisseau(), x: 300 + (k % 10) * 20, y: 300 + Math.floor(k / 10) * 20 } })
  for (let i = 0; i < 60 * 2; i++) avancerLeMonde(cfg3, w3, 1 / 60, { x: 0, y: 0 })
  verifier(`le moucheron : ${Math.round((100 * mouch) / nes)} % du flot, ${120 * g.vie} points de vie, rayon ${rayonDe(cfg, mini)}, ${Math.round(vMini)} contre ${Math.round(vPetit)} de vitesse ; cent abattus, ${w3.pepites.length} pépites (${w3.ennemis.length} restés)`, /* (supprimé du flot — Keko, 28/11 : il ne naît plus) */ mouch === 0 && g.vie * 120 === 30 && Math.abs(rayonDe(cfg, mini) - 3) < 1e-9 && vMini > vPetit * 1.15 && w3.ennemis.length === 0 && w3.pepites.length > 14 && w3.pepites.length < 37)
}

// LA TEMPÊTE FRAPPE LE BLINDAGE, DIRECTEMENT (Keko, 21/11 : « on ignore les boucliers bleus, les plaques ; on ne peut pas
// déclencher de déphasage ») : un vaisseau à bouclier, à plaques et sûr de se déphaser y perd son blindage, garde son
// bouclier et ses plaques, ne se déphase pas ; abattu, ses projectiles partent avec lui
{
  const cfg = { ...VAISSEAU, coque: 1000, uniteDeVie: 50, plaques: 3, bouclier: { ...VAISSEAU.bouclier, points: 100 }, dephasage: { chance: 1, duree: 0.5 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, roches: 0 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.vaisseau = { ...w.vaisseau, x: cfg.arene.rayon + 60, y: 0 }
  for (let i = 0; i < 60; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    w.vaisseau = { ...w.vaisseau, x: cfg.arene.rayon + 60, y: 0, vx: 0, vy: 0 }
  }
  const perte = 1000 - w.coque
  const attendu = cfg.arene.dps * cfg.uniteDeVie
  const intact = w.bouclier === 100 && w.plaques.every((x) => x) && w.dephaseJusque < w.t
  // (abattu : ses obus partent)
  const w2 = nouveauMonde(cfg, 5)
  w2.obus.push({ id: 900, x: 0, y: 0, vx: 100, vy: 0, vie: 5, degats: 1, guide: false, arme: 'canon' })
  w2.phase = 'perdu'
  w2.invasion.retourA = 1e9
  avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
  verifier(`la tempête frappe le blindage : ${perte.toFixed(1)} perdus en une seconde (${attendu} attendus), bouclier, plaques et déphasage intacts (${intact}) ; abattu, ses obus partent (${w2.obus.length})`, Math.abs(perte - attendu) < 0.5 && intact && w2.obus.length === 0)
}

// AU RETOUR, LES PÉPITES ATTENDENT (Keko, 21/11 : « qu'on attende la fin de l'animation de respawn pour déclencher le
// magnétisme ») : celles que l'explosion sème restent où elles sont tant qu'il est invincible, puis viennent à lui
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, rayon: 5 } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.phase = 'perdu'
  w.coque = 0
  // (déjà en réanimation, l'explosion dans un dixième de seconde — voir `retour.charge`)
  w.invasion.retourA = w.t
  w.reveilA = w.t + 0.1 - cfg.invasion.retour.charge
  for (let k = 0; k < 8; k++) w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: Math.cos(k) * 30, y: Math.sin(k) * 30 }, pv: 120, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  let semees = 0
  let pendant = -1
  for (let i = 0; i < 60 * 4; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (semees === 0 && w.pepites.length > 0) semees = w.pepites.length
    // (… jusqu'à `retour.aimante` — Keko, 29/11 : d'abord toute l'invincibilité)
    if (pendant < 0 && w.renaitJusque > -100 && w.t > w.renaitJusque - cfg.invasion.retour.invincible + cfg.invasion.retour.aimante - 0.1) pendant = w.invasion.xp
  }
  verifier(`au retour, les pépites attendent : ${semees} semées, ${pendant} ramassées pendant la première seconde, ${w.pepites.length} restées après, hors de l'aimant (niveau ${w.invasion.niveau}) — semées en gerbe, elles ont dérivé le temps d'attendre`, semees >= 8 && pendant === 0 && w.pepites.length <= 3 && w.invasion.niveau >= 2)
}

// LES TROIS PÉPITES ET L'AIMANT (Keko, 21/11 : « une petite, une moyenne, une grosse » — 1 / 3 / 10 ; « chaque ennemi a son
// butin propre » ; « un symbole d'aimant ; quand on le prend, ça attire toutes les pépites de la map » — 1 sur 300)
{
  const g = (n: number): string => gemmesDuButin(VAISSEAU, n).join('+')
  verifier(`le butin en gemmes, les plus grosses d'abord : 1 → ${g(1)}, 3 → ${g(3)}, 10 → ${g(10)}, 17 → ${g(17)}`, g(1) === '1' && g(3) === '3' && g(10) === '10' && g(17) === '10+3+3+1')
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.pepites.push({ id: 900, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 10 })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`une grosse vaut 10 : ${w.invasion.xp} points au niveau ${w.invasion.niveau} (5 pour le niveau 2)`, w.invasion.niveau === 2 && w.invasion.xp === 5)
  const loin = [[600, 0], [-500, 300], [0, -700], [350, 450]]
  for (const [i, [x, y]] of loin.entries()) w.pepites.push({ id: 910 + i, x, y, vx: 0, vy: 0, graine: i, minerai: 'fer', valeur: 1 })
  w.pepites.push({ id: 920, x: 0, y: 0, vx: 0, vy: 0, graine: 9, minerai: 'fer', valeur: 0, aimant: true })
  let pris = false
  for (let i = 0; i < 60 * 8; i++) {
    const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (r.evenements.some((e) => e.type === 'aimant')) pris = true
  }
  verifier(`l'aimant pris, les pépites lointaines (jusqu'à 700) arrivent : ${w.pepites.length} restent, ${w.invasion.xp} points au niveau ${w.invasion.niveau} (9 depuis le niveau 2 à 5 : le 3 coûte 10 depuis le 14/12)`, pris && w.pepites.length === 0 && w.invasion.niveau === 2 && w.invasion.xp === 9)
  // (la chance de l'aimant : sur mille insectes abattus, mesurée par le tirage de la règle)
  let aimants = 0
  for (let id = 1; id <= 3000; id++) if (tire(id, 35) < cfg.invasion.aimant) aimants++
  verifier(`l'aimant tombe une fois sur 300 environ : ${aimants} sur 3000`, aimants >= 4 && aimants <= 20)
}

// LES INSECTES ET LA TEMPÊTE (Keko, 21/11 : « il faut toujours que les ennemis évitent le vortex ; s'ils y vont, ils
// subissent les mêmes dégâts que le joueur ; un ennemi qui meurt dans le vortex ne lâche aucune pépite »)
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, arene: { ...VAISSEAU.arene, active: true, roches: 0 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 }, derive: { ...VAISSEAU.derive, active: false } }
  // (le joueur abattu, vingt insectes errent une minute près du bord : aucun n'entre dans la tempête)
  const w = nouveauMonde(cfg, 3)
  w.invasion.prochainA = 1e9
  w.phase = 'perdu'
  w.coque = 0
  w.invasion.retourA = 1e9
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2
    w.ennemis.push({ id: 100 + k, corps: { ...nouveauVaisseau(), x: Math.cos(a) * (cfg.arene.rayon - 60), y: Math.sin(a) * (cfg.arene.rayon - 60) }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  }
  let plusLoin = 0
  for (let i = 0; i < 60 * 60; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const e of w.ennemis) plusLoin = Math.max(plusLoin, Math.hypot(e.corps.x, e.corps.y))
  }
  verifier(`le joueur abattu, vingt insectes errent une minute au bord de l'arène (${cfg.arene.rayon}) : le plus loin à ${Math.round(plusLoin)}, ${w.ennemis.length} restent`, plusLoin < cfg.arene.rayon && w.ennemis.length === 20)
  // (un insecte posé dans la tempête y perd ce que perd le joueur, et y meurt sans rien lâcher)
  const z = nouveauMonde(cfg, 3)
  z.invasion.prochainA = 1e9
  z.vaisseau = { ...z.vaisseau, x: 0, y: 0 }
  z.ennemis.push({ id: 200, corps: { ...nouveauVaisseau(), x: cfg.arene.rayon + 100, y: 0 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  avancerLeMonde(cfg, z, 1, { x: 0, y: 0 })
  const perdu = 120 - (z.ennemis[0]?.pv ?? 0)
  // (il ressort de lui-même : on ne lui laisse qu'un point, au fond de la tempête, pour le voir y mourir avant)
  if (z.ennemis[0] !== undefined) (z.ennemis[0].pv = 1), (z.ennemis[0].corps = { ...z.ennemis[0].corps, x: cfg.arene.rayon + 180, y: 0, vx: 0, vy: 0 })
  let mort = false
  for (let i = 0; i < 60 * 5 && !mort; i++) {
    avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 })
    mort = z.ennemis.length === 0
  }
  verifier(`dans la tempête, l'insecte perd ${perdu.toFixed(2)} par seconde (le joueur ${cfg.arene.dps * cfg.uniteDeVie}), y meurt (${mort}) et ne lâche rien (${z.pepites.length} pépites)`, Math.abs(perdu - cfg.arene.dps * cfg.uniteDeVie) < 0.05 && mort && z.pepites.length === 0 && z.invasion.abattus === 0)
}

// LES TAILLES DES ROCHES (Keko, 21/11 : « de toutes les tailles ; les gros plus rares, un peu plus fréquents avec la partie,
// mais pas tout le temps ; le plus gros, encore plus gros, très dur, beaucoup de pépites »)
{
  const D = VAISSEAU.derive
  const Tl = D.tailles
  const part = (t: number): number => {
    const pg = t < Tl.apres ? 0 : Tl.partDebut + (Tl.partFin - Tl.partDebut) * Math.min(1, (t - Tl.apres) / Tl.montee)
    let geantes = 0
    for (let id = 1; id <= 4000; id++) if (tire(77, id, 49) < pg) geantes++
    return geantes / 4000
  }
  const pvMax = Math.round(D.pvA10 * (D.rayonMax / 10) ** D.exposant)
  verifier(`les géantes (36 à ${D.rayonMax}) : aucune avant ${Tl.apres / 60} minutes (${Math.round(part(Tl.apres - 1) * 100)} %), ${Math.round(part(Tl.apres + 1) * 100)} % à leur arrivée, ${Math.round(part(Tl.apres + Tl.montee) * 100)} % ${Tl.montee / 60} minutes plus tard ; la plus grosse a ${pvMax} points et rend ${gemmesDuButin(VAISSEAU, Math.round(pvMax * D.pepitesParPv)).reduce((a, b) => a + b, 0)} d'expérience`, part(0) === 0 && part(Tl.apres - 1) === 0 && part(Tl.apres + 1) > 0.01 && part(Tl.apres + Tl.montee) > 0.08 && part(Tl.apres + Tl.montee) < 0.13 && pvMax > 10000)
}

// LES ROCHES N'ONT RIEN AUX CHOCS (Keko, 21/11 : « les ennemis et le joueur subissent des dégâts en collision, mais pas les
// astéroïdes ») ; ET LES PETITES DOMINENT AU DÉPART (« trop de gros astéroïdes dès le départ »)
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 120, butinRendu: 1, apparait: 1e9, poussee: 90, vitesseMax: 40, rotation: 6, rayon: 5 }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 3)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 300, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 12, graine: 5, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  for (let k = 0; k < 6; k++) w.ennemis.push({ id: 310 + k, corps: { ...nouveauVaisseau(), x: 200 + Math.cos(k) * 14, y: Math.sin(k) * 14 }, pv: 120, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  for (let i = 0; i < 60 * 3; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const roche = w.ennemis.find((e) => e.id === 300)
  const blesses = w.ennemis.filter((e) => e.id >= 310 && e.pv < 120).length
  const Tl = VAISSEAU.derive.tailles
  const grosses = (t: number): number => {
    const k = Tl.kDebut + (Tl.k - Tl.kDebut) * Math.min(1, t / Tl.montee)
    let n = 0
    for (let id = 1; id <= 4000; id++) if (VAISSEAU.derive.rayonMin + (Tl.courante - VAISSEAU.derive.rayonMin) * tire(77, id, 46) ** k > 24) n++
    return n / 4000
  }
  // (… ET LES INSECTES NON PLUS — Keko, 26/11 : « les ennemis peuvent être percutés par un astéroïde mais ne subissent pas de
  // dégâts » ; il en fallait au moins un blessé)
  verifier(`six insectes heurtent une roche : ${blesses} blessés (0), la roche à ${roche?.pv} sur 500 ; une courante de plus de 24 : ${Math.round(grosses(0) * 100)} % au départ, ${Math.round(grosses(Tl.montee) * 100)} % après ${Tl.montee / 60} minutes`, roche?.pv === 500 && blesses === 0 && grosses(0) < 0.18 && grosses(Tl.montee) > 0.22)
}

// LES PLAQUES SE RÉPARENT, L'EXPÉRIENCE SE GAGNE EN PART, LE BOUCLIER SE RECHARGE EN PART DE LUI-MÊME (Keko, 21/11)
{
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, gainXp: 1.5 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, plaques: 3, reparation: 20, bouclier: { points: 10, delai: 5, regain: 0, plein: 10 } }
  const w = nouveauMonde(cfg, 3)
  w.invasion.prochainA = 1e9
  w.plaques = [false, false, true]
  w.plaqueCasseeA = 0
  w.bouclier = 0
  w.toucheA = 0
  const etat: string[] = []
  let plein = -1
  for (let i = 0; i < 60 * 45; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (i === 60 * 19) etat.push(w.plaques.filter(Boolean).length + '')
    if (i === 60 * 21) etat.push(w.plaques.filter(Boolean).length + '')
    if (i === 60 * 41) etat.push(w.plaques.filter(Boolean).length + '')
    if (plein < 0 && w.bouclier >= 10 - 1e-9) plein = w.t
  }
  verifier(`deux plaques cassées : à 19 s, ${etat[0]} debout ; à 21 s, ${etat[1]} ; à 41 s, ${etat[2]} (une à la fois, toutes les 20 s)`, etat.join() === '1,2,3')
  verifier(`le bouclier à zéro, touché à 0 : plein à ${plein.toFixed(1)} s (5 s sans coup, puis 10 s)`, Math.abs(plein - 15) < 0.1)
  w.pepites.push({ id: 900, x: w.vaisseau.x, y: w.vaisseau.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 3 })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`une moyenne (3) avec +50 % d'expérience : ${w.invasion.xp} points`, w.invasion.xp === 4.5)
}

// LE GAZ DES MINES RONGE (Keko, 21/11 : la vulnérabilité de l'effet corrosif, plus de dégâts du poison)
{
  const mine = { id: 'mine', cadence: 1e9, degats: 11, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, mine: { max: 6, duree: 10, vol: 0.6, rayon: 20, corrosion: { duree: 4, bonus: 0.35 } } }
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, pv: 500, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [mine] }
  const w = nouveauMonde(cfg, 3)
  w.invasion.prochainA = 1e9
  w.mines.push({ id: 1, arme: 0, x: 400, y: 0, x0: 400, y0: 0, nee: -10, posee: true } as never)
  w.ennemis.push({ id: 200, corps: { ...nouveauVaisseau(), x: 400, y: 0 }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  for (let i = 0; i < 6; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const e = w.ennemis.find((x) => x.id === 200)
  const apres = e?.pv ?? 0
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`une mine éclate sur un insecte : ${500 - apres} points, il est rongé (+${Math.round((e?.acide?.bonus ?? 0) * 100)} % de dégâts subis), et ne perd plus rien ensuite (${apres - (e?.pv ?? 0)} en une seconde)`, apres < 500 && (e?.acide?.bonus ?? 0) === 0.35 && (e?.pv ?? 0) === apres)
}

// LES ENNEMIS RÉPARTIS ENTRE LES JOUEURS (Keko, 04/12 — voir `Ennemi.pour`, `invasion.multijoueur`) : deux vaisseaux loin
// l'un de l'autre, un plafond de 10 POUR L'ÉQUIPE, comme en solo : 5 chacun, nés autour de lui, qui le chassent lui ;
// chacun 2,2 fois la vie d'un ennemi du solo
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, morsure: 0, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 3, max: 3, vivantsMin: 10, vivantsMax: 10 }, progression: { ...VAISSEAU.invasion.progression, active: false } }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const w = nouveauMonde(cfg, 41)
  ajouterUnPilote(cfg, w, 1400, 0)
  let nes = 0
  for (let i = 0; i < 60 * 8; i++) for (const evs of avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }]).evenements) for (const e of evs) if (e.type === 'ennemiApparait') nes++
  const p1 = etatDuPilote(w, 1).vaisseau
  const a0 = w.ennemis.filter((e) => e.pour === 0)
  const a1 = w.ennemis.filter((e) => e.pour === 1)
  const fideles = a0.every((e) => Math.hypot(e.corps.x - w.vaisseau.x, e.corps.y - w.vaisseau.y) < Math.hypot(e.corps.x - p1.x, e.corps.y - p1.y)) && a1.every((e) => Math.hypot(e.corps.x - p1.x, e.corps.y - p1.y) < Math.hypot(e.corps.x - w.vaisseau.x, e.corps.y - w.vaisseau.y))
  const vies = w.ennemis.every((e) => Math.abs(e.pv - cfg.ennemi.pv * (e.sorte === undefined ? 1 : cfg.invasion[e.sorte].vie) * 2.2) < 1e-6)
  verifier(`les ennemis répartis : ${a0.length} au premier, ${a1.length} au second (5 chacun, 10 pour l'équipe), ${w.ennemis.length - a0.length - a1.length} sans joueur ; chacun près du sien (${fideles}) ; ${nes} nés en 8 s ; chacun 2,2 fois sa vie (${vies})`, a0.length === 5 && a1.length === 5 && fideles && w.ennemis.length === 10 && vies)
}

// À PLUSIEURS, L'EXPÉRIENCE D'UN NIVEAU ET LA VIE DES GRANDS (Keko, 04/12 — voir `invasion.multijoueur`) : un niveau demande
// ce qu'il demande seul (autant d'ennemis, autant de cristaux) ; le Léviathan a 2,2 fois sa vie (×2, plus la synergie) ; à
// quatre, ×5,2
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const vieDuBoss = (joueurs: number): number => {
    const w = nouveauMonde(cfg, 42)
    for (let k = 1; k < joueurs; k++) ajouterUnPilote(cfg, w, 100 * k, 0)
    const ids = faireNaitreLeSerpent(cfg, w, [])
    return w.ennemis.filter((e) => ids.includes(e.id)).reduce((s, e) => s + e.segment!.pvMax, 0)
  }
  const [v1, v2, v4] = [vieDuBoss(1), vieDuBoss(2), vieDuBoss(4)]
  verifier(`à plusieurs : le niveau 10 demande ${xpDuNiveau(cfg, 10)}, seul ou à deux ; le boss ${v1} de vie seul, ×${(v2 / v1).toFixed(2)} à deux, ×${(v4 / v1).toFixed(2)} à quatre`, Math.abs(v2 / v1 - 2.2) < 1e-9 && Math.abs(v4 / v1 - 5.2) < 1e-9)
}

// À PLUSIEURS, LES ÉVÉNEMENTS (Keko, 04/12 : « la défense du satellite, booster la vie des monstres ; les tourelles, leur vie ;
// la course, des étapes en proportion des joueurs ») : à deux, une tourelle a 2,2 fois la vie qu'elle a seule ; la course, UN
// CIRCUIT PAR JOUEUR de dix portes, dans le temps du solo (Keko, le même jour : « un nouveau circuit par joueur, en parallèle »)
{
  const P = VAISSEAU.invasion.progression
  const cfg = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] } as ConfigVaisseau
  const poser = (joueurs: number, sorte: 'nids' | 'anneaux' | 'couveuse' | 'capsules' | 'or') => {
    const w = nouveauMonde(cfg, 43)
    for (let k = 1; k < joueurs; k++) ajouterUnPilote(cfg, w, 100 * k, 0)
    return { w, e: poserLEvenement(cfg, w, sorte, 0, () => ({ x: 0, y: 0 })) }
  }
  const vieDe = (o: ReturnType<typeof poser>): number => {
    const e = o.e
    const t0 = e.sorte === 'nids' ? o.w.ennemis.find((x) => x.id === e.ids[0])! : undefined
    return t0 === undefined ? 0 : t0.pv / (t0.echelle ?? 1) ** 2
  }
  const [n1, n2, c1, c2] = [poser(1, 'nids'), poser(2, 'nids'), poser(1, 'anneaux'), poser(2, 'anneaux')]
  const portes = (o: ReturnType<typeof poser>): number => (o.e.sorte === 'anneaux' ? o.e.circuits.reduce((s, ci) => s + ci.portes.length, 0) : 0)
  const circuits = (o: ReturnType<typeof poser>): number => (o.e.sorte === 'anneaux' ? o.e.circuits.length : 0)
  const duree = (o: ReturnType<typeof poser>): number => (o.e.sorte === 'anneaux' ? o.e.fin - o.e.debut : 0)
  verifier(`à plusieurs, les événements : une tourelle ×${(vieDe(n2) / vieDe(n1)).toFixed(2)} de vie à deux ; la course ${circuits(c1)} circuit, ${portes(c1)} portes en ${duree(c1)} s seul ; à deux, ${circuits(c2)} circuit, ${portes(c2)} portes en ${duree(c2)} s`, Math.abs(vieDe(n2) / vieDe(n1) - 2.2) < 1e-9 && portes(c1) === P.anneaux.nombre && portes(c2) === P.anneaux.nombre + P.anneaux.parJoueur && circuits(c2) === 1 && duree(c2) === duree(c1))
  // (… LES ŒUFS, LES CAPSULES, L'OR — Keko, 04/12 : trois œufs de plus par joueur, 15 % plus gros ; les capsules fois les joueurs ;
  // l'or, des roches 2,2 fois plus solides, le même or)
  const [o1, o2, k1, k2, r1, r2] = [poser(1, 'couveuse'), poser(2, 'couveuse'), poser(1, 'capsules'), poser(2, 'capsules'), poser(1, 'or'), poser(2, 'or')]
  const oeufs = (o: ReturnType<typeof poser>) => (o.e.sorte === 'couveuse' ? o.e.oeufs : [])
  // (le premier œuf : le même tirage, seul ou à deux)
  const tailleMoy = (o: ReturnType<typeof poser>): number => oeufs(o)[0]?.taille ?? 0
  const caps = (o: ReturnType<typeof poser>) => (o.e.sorte === 'capsules' ? { n: o.e.objets.length, obj: o.e.objectif } : { n: 0, obj: 0 })
  const roche = (o: ReturnType<typeof poser>) => {
    const e = o.e
    const r = e.sorte === 'or' ? o.w.ennemis.find((x) => x.id === e.roches[0].id)! : undefined
    return { pv: r?.pv ?? 0, max: r?.asteroide?.pvMax ?? 0, or: e.sorte === 'or' ? e.roches[0].or : 0 }
  }
  verifier(`à plusieurs, la couveuse ${oeufs(o1).length} → ${oeufs(o2).length} œufs, le premier ${tailleMoy(o1).toFixed(2)} → ${tailleMoy(o2).toFixed(2)} de taille ; les capsules ${caps(k1).obj}/${caps(k1).n} → ${caps(k2).obj}/${caps(k2).n} ; une roche d'or ${roche(r1).pv} → ${roche(r2).pv} de vie, son or ${roche(r1).or} → ${roche(r2).or}`,
    oeufs(o2).length === oeufs(o1).length + 3 && Math.abs(tailleMoy(o2) / tailleMoy(o1) - 1.15) < 1e-9 && caps(k2).n === 2 * caps(k1).n && caps(k2).obj === 2 * caps(k1).obj && Math.abs(roche(r2).pv / roche(r2).max - 2.2) < 1e-9 && roche(r1).pv === roche(r1).max && roche(r2).or === roche(r1).or)
}

// LES PORTAILS À DEUX (Keko, 04/12 : « le même nombre de portails ; le temps fois le nombre de joueurs ; la vitesse fois le nombre
// de joueurs sur la zone ») : 3 portails ; un seul joueur dedans, un portail charge en 20 s ; les deux dedans, en 10 s
{
  const P = VAISSEAU.invasion.progression
  const k = P.ordre.indexOf('portails')
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, morsure: 0, continu: { ...VAISSEAU.invasion.continu, actif: false }, progression: { ...P, duree: 5, melange: false, ordre: [...P.ordre.slice(k), ...P.ordre.slice(0, k)] } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const charge = (lesDeux: boolean): { n: number; en10: number; en20: number } => {
    const w = nouveauMonde(cfg, 44)
    w.invasion.prochainA = 1e9
    ajouterUnPilote(cfg, w, 50, 0)
    let en = w.progression?.enCours
    for (let i = 0; i < 60 * 10 && en?.sorte !== 'portails'; i++) (avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }]), (en = w.progression?.enCours))
    if (en?.sorte !== 'portails') return { n: 0, en10: 0, en20: 0 }
    const po = en.portails[0]
    let en10 = 0
    for (let i = 0; i < 60 * 20; i++) {
      w.vaisseau = { ...w.vaisseau, x: po.x, y: po.y, vx: 0, vy: 0 }
      const p1 = etatDuPilote(w, 1)
      p1.vaisseau = { ...p1.vaisseau, x: lesDeux ? po.x + 5 : po.x + 5000, y: po.y, vx: 0, vy: 0 }
      avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }])
      if (i === 60 * 10 - 1) en10 = po.charge
    }
    return { n: en.portails.length, en10, en20: po.charge }
  }
  const [seul, deux] = [charge(false), charge(true)]
  verifier(`les portails à deux : ${seul.n} portails ; un seul dedans, ${Math.round(seul.en10 * 100)} % en 10 s, ${Math.round(seul.en20 * 100)} % en 20 s ; les deux dedans, ${Math.round(deux.en10 * 100)} % en 10 s`, seul.n === 3 && Math.abs(seul.en10 - 0.5) < 0.02 && seul.en20 > 0.98 && deux.en10 > 0.98)
}

// LA PLACE GARDÉE (Keko, 04/12 : « revenir s'il est déconnecté durant la run » — voir `remettreUnPilote`) : à trois, le second
// part en gardant sa place — ses ennemis errent (`pour` −1), la vie des ennemis compte toujours trois joueurs — ; il revient :
// son vaisseau là où il était, sa coque comme elle était, ses ennemis à lui de nouveau
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const w = nouveauMonde(cfg, 45)
  ajouterUnPilote(cfg, w, 300, 0)
  ajouterUnPilote(cfg, w, -300, 0)
  const sien: Ennemi = { id: 9700, corps: { ...nouveauVaisseau(), x: 320, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, pour: 1 }
  w.ennemis.push(sien)
  const p1 = etatDuPilote(w, 1)
  p1.coque = 77
  const avant = { x: p1.vaisseau.x, y: p1.vaisseau.y }
  const vie3 = vieAPlusieurs(cfg, w)
  retirerUnPilote(w, 1, true)
  w.absents = 1
  const vieAbsent = vieAPlusieurs(cfg, w)
  const erre = sien.pour === -1
  for (let i = 0; i < 30; i++) avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  w.absents = 0
  const k = remettreUnPilote(w, p1)
  sien.pour = sien.pour === -1 ? k : sien.pour
  const revenu = etatDuPilote(w, k)
  verifier(`la place gardée : parti, ses ennemis errent (${erre}), la vie des ennemis ×${vieAbsent.toFixed(1)} (×${vie3.toFixed(1)} à trois) ; revenu à la place ${k}, là où il était (${Math.round(revenu.vaisseau.x)}), sa coque ${revenu.coque}, son ennemi à lui (${sien.pour === k})`,
    erre && Math.abs(vieAbsent - vie3) < 1e-9 && k === 2 && Math.abs(revenu.vaisseau.x - avant.x) < 1e-6 && revenu.coque === 77 && sien.pour === k && w.equipage!.pilotes.length === 3)
}

// L'ÉQUIPAGE (Keko, 22/11 : « Tente l'étape 1 » — deux vaisseaux dans le même monde) : le monde avance une fois par pas,
// l'insecte chasse et mord le plus proche, abattu l'un, l'autre est chassé, la pépite va au plus proche et l'expérience
// est commune, la laisse les garde ensemble
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  const deux = (): ReturnType<typeof nouveauMonde> => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    ajouterUnPilote(cfg, w, 100, 0)
    return w
  }
  const pas = (w: ReturnType<typeof nouveauMonde>, n: number, d0 = { x: 0, y: 0 }, d1 = { x: 0, y: 0 }): void => {
    for (let i = 0; i < n; i++) avancerLEquipage([cfg, cfg], w, 1 / 60, [d0, d1])
  }
  // (le temps : une fois par pas, pas une fois par pilote)
  const w1 = deux()
  pas(w1, 60)
  verifier(`à deux, le temps du monde avance une fois par pas : ${w1.t.toFixed(3)} s après 60 pas de 1/60`, Math.abs(w1.t - 1) < 1e-9)
  // (la chasse : l'insecte à 150 va au second, à 100, et le mord ; le premier n'a rien)
  const w2 = deux()
  w2.ennemis.push(insecte(300, 150, 0))
  pas(w2, 60)
  const e2 = w2.ennemis[0].corps
  const p2 = etatDuPilote(w2, 1)
  verifier(`l’insecte chasse le vaisseau le plus proche : à ${Math.round(Math.hypot(e2.x - p2.vaisseau.x, e2.y - p2.vaisseau.y))} du second ; le second mordu (${Math.round(p2.coque)} / ${cfg.coque}), le premier intact (${Math.round(w2.coque)})`, Math.hypot(e2.x - p2.vaisseau.x, e2.y - p2.vaisseau.y) < 30 && p2.coque < cfg.coque && w2.coque === cfg.coque)
  // (abattu le premier : l'insecte chasse le second, il n'erre pas)
  const w3 = deux()
  w3.phase = 'perdu'
  w3.invasion.retourA = 1e9
  w3.ennemis.push(insecte(301, -200, 0))
  pas(w3, 60)
  verifier(`le premier abattu, l’insecte chasse le second : parti de −200, il est à ${Math.round(w3.ennemis[0].corps.x)} (le second à ${Math.round(etatDuPilote(w3, 1).vaisseau.x)}) ; le temps a avancé (${w3.t.toFixed(2)} s)`, w3.ennemis[0].corps.x > -150 && Math.abs(w3.t - 1) < 1e-9)
  // (la pépite : au second, qui est sur elle ; l'expérience est celle de tous)
  const w4 = deux()
  const s4 = etatDuPilote(w4, 1).vaisseau
  w4.pepites.push({ id: 901, x: s4.x, y: s4.y, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 3 })
  pas(w4, 1)
  verifier(`une pépite sous le second est ramassée, l’expérience est commune : ${w4.invasion.xp} points, ${w4.pepites.length} pépite restante`, w4.invasion.xp === 3 && w4.pepites.length === 0)
  // (la laisse : l'un tire à gauche, l'autre à droite, cinq secondes)
  const w5 = deux()
  pas(w5, 60 * 5, { x: -1, y: 0 }, { x: 1, y: 0 })
  const d5 = Math.hypot(etatDuPilote(w5, 1).vaisseau.x - w5.vaisseau.x, etatDuPilote(w5, 1).vaisseau.y - w5.vaisseau.y)
  // (le second abattu : il revient après sa pénalité, là où il est tombé, le premier dans son cercle — voir `invasion.vies`)
  const w6 = deux()
  w6.equipage!.pilotes[1].morsures.push({ x: 100, y: 0, degats: 1e6 })
  const evs6: string[] = []
  for (let i = 0; i < 60 * (cfg.invasion.penalite + cfg.invasion.retour.charge + 1); i++) for (const e of avancerLEquipage([cfg, cfg], w6, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }]).evenements[1]) if (e.type === 'perdu' || e.type === 'retour') evs6.push(e.type)
  verifier(`le second abattu revient après ${cfg.invasion.penalite} s, le premier dans son cercle (${evs6.join(', ')}) ; une vie prise (${w6.invasion.vies} / ${cfg.invasion.vies})`, evs6.join() === 'perdu,retour' && etatDuPilote(w6, 1).phase === 'vol' && w6.phase === 'vol' && w6.invasion.vies === cfg.invasion.vies - 1)
  verifier(`la laisse : tirés à l’opposé cinq secondes, ils restent à ${Math.round(d5)} l’un de l’autre (laisse ${cfg.equipage.laisse})`, d5 <= cfg.equipage.laisse + 6 && d5 > cfg.equipage.laisse - 20)
}

// À QUATRE, LES INSECTES NAISSENT HORS DE LA VUE DE TOUS (Keko, 30/11 — voir `dansLArene`) : quatre vaisseaux en carré,
// un flot serré ; chaque insecte naît à `naissance` au moins de chacun
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true, roches: 0 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 20, max: 20, vivantsMax: 999 }, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false }, coque: 1e9 }
  const w = nouveauMonde(cfg, 11)
  w.intouchableJusque = Infinity
  ajouterUnPilote(cfg, w, 150, 0)
  ajouterUnPilote(cfg, w, 0, 150)
  ajouterUnPilote(cfg, w, 150, 150)
  let nes = 0
  let pres = Infinity
  const vus = new Set<number>()
  for (let i = 0; i < 60 * 4; i++) {
    const r = avancerLEquipage([cfg, cfg, cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }])
    const vues = [0, 1, 2, 3].map((k) => (k === w.equipage!.actif ? w.vaisseau : etatDuPilote(w, k).vaisseau))
    for (const ev of r.evenements.flat())
      if (ev.type === 'ennemiApparait' && !vus.has(ev.id)) {
        vus.add(ev.id)
        nes++
        pres = Math.min(pres, ...vues.map((q) => Math.hypot(ev.x - q.x, ev.y - q.y)))
      }
  }
  verifier(`à quatre en carré de 150, ${nes} insectes nés, le plus près d'un vaisseau à ${Math.round(pres)} (${cfg.invasion.naissance} au moins)`, nes > 30 && pres >= cfg.invasion.naissance - 2)
}

// LE LÉVIATHAN NAÎT D'UN TROU NOIR AU CENTRE DE L'ARÈNE (Keko, 30/11 — voir `invasion.serpent.trou`) : le trou s'ouvre et
// s'emballe — le boss ramassé au centre, immobile, à la taille zéro — ; puis il en sort, chaque anneau grandissant avec sa
// distance au centre, invincible, sans mordre le vaisseau posé sur le trou ; la queue à sa taille, le trou s'effondre, son
// onde repousse un insecte proche, puis il s'en va ; le boss nage
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true, roches: 0 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: true, duree: 1, etapes: [] as number[] } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const T = cfg.invasion.serpent.trou
  const w = nouveauMonde(cfg, 84)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const insecte: Ennemi = { id: 7700, corps: { ...nouveauVaisseau(), x: 0, y: 120 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  let ouvertA = -1
  let effondreA = -1
  let partiA = -1
  let invincibles = true
  let mordu = false
  let immobile = true
  let croitAvant = 0
  let dInsecte = 0
  let tailles = ''
  let queueAuBout = false
  for (let k = 0; k < 60 * 20 && partiA < 0; k++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    const coque = w.coque
    const tete0 = w.serpent === undefined ? undefined : { ...w.ennemis.find((e) => e.id === w.serpent!.ids[0])!.corps }
    const dAvant = Math.hypot(insecte.corps.x, insecte.corps.y)
    const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const ev of r.evenements) {
      if (ev.type === 'trouNoir') (ouvertA = w.t), w.ennemis.push(insecte)
      if (ev.type === 'trouNoirEffondre') {
        effondreA = w.t
        dInsecte = Math.hypot(insecte.corps.x, insecte.corps.y) - dAvant
        queueAuBout = croissanceDuSegment(cfg, w, w.ennemis.find((e) => e.id === w.serpent!.ids.at(-1))!) >= 1
      }
    }
    const se = w.serpent
    if (se?.naissance !== undefined) {
      invincibles &&= w.ennemis.filter((e) => e.sorte === 'serpent').every((e) => e.invincible === true)
      const tete = w.ennemis.find((e) => e.id === se.ids[0])!
      // (… AUCUN SEGMENT NE MORD TANT QU'IL SORT — Keko, 12/12 : d'abord, un segment déjà à sa taille pouvait mordre)
      // (l'insecte du test, poussé contre le vaisseau, le heurte : ce n'est pas le boss)
      if (w.coque < coque && Math.hypot(insecte.corps.x - w.vaisseau.x, insecte.corps.y - w.vaisseau.y) > 30) mordu = true
      if (w.t < se.naissance.debut - 0.02) {
        if (tete0 !== undefined && Math.hypot(tete.corps.x - tete0.x, tete.corps.y - tete0.y) > 1e-6) immobile = false
        croitAvant = Math.max(croitAvant, croissanceDuSegment(cfg, w, tete))
      }
      // (une seconde après la sortie : la tête a grandi, la queue est encore au fond)
      if (tailles === '' && w.t >= se.naissance.debut + 0.5) tailles = se.ids.map((id) => croissanceDuSegment(cfg, w, w.ennemis.find((e) => e.id === id)!).toFixed(1)).join(' ')
    }
    if (effondreA >= 0 && w.trouNoir === undefined && partiA < 0) partiA = w.t
  }
  const tete = w.ennemis.find((e) => e.id === w.serpent?.ids[0])
  for (let k = 0; k < 60; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const nage = tete === undefined ? 0 : Math.hypot(tete.corps.vx, tete.corps.vy)
  const parts = tailles.split(' ').map(Number)
  // (… ET UN SEGMENT QUI A GRANDI NE RAPETISSE PLUS — Keko, 30/11 : posé de nouveau sur le trou, il garde sa taille)
  const w2 = nouveauMonde(cfg, 85)
  faireNaitreLeSerpent(cfg, w2, [], { x: 0, y: 0 })
  const t2 = w2.ennemis.find((e) => e.id === w2.serpent!.ids[0])!
  t2.corps = { ...t2.corps, x: T.croissance * 2, y: 0 }
  t2.segment!.croissance = croissanceDuSegment(cfg, w2, t2)
  t2.corps = { ...t2.corps, x: 0, y: 0 }
  const garde = croissanceDuSegment(cfg, w2, t2)
  verifier(`le trou noir : ouvert à ${ouvertA.toFixed(1)} s, le Léviathan au fond, immobile (${immobile}), à la taille ${croitAvant} tant que le trou s'emballe ; une demi-seconde après sa sortie, ses tailles de la tête à la queue : ${tailles} ; invincible (${invincibles}), sans mordre en grandissant (${!mordu}) ; effondré ${(effondreA - ouvertA).toFixed(1)} s après l'ouverture, la queue à sa taille (${queueAuBout}), l'insecte proche repoussé de ${Math.round(dInsecte)} ; parti ${(partiA - effondreA).toFixed(1)} s plus tard (${T.fermeture}) ; le boss nage (${Math.round(nage)}) ; repassé sur le trou, un segment garde sa taille (${garde})`,
    garde === 1 && ouvertA >= 0 && croitAvant === 0 && immobile && parts[0] > 0.2 /* (0,3 : sans le choc du vaisseau posé sur le trou, qui la poussait — Keko, 12/12, plus de heurt tant qu'il sort) */ && parts.at(-1) === 0 && parts.every((x, i) => i === 0 || x <= parts[i - 1]) && invincibles && !mordu && effondreA > ouvertA + T.ouverture + T.emballe && queueAuBout && dInsecte >= T.onde.recul * 0.5 && Math.abs(partiA - effondreA - T.fermeture) < 0.05 && nage > 10 && w.progression?.enCours?.sorte === 'boss')
}

// LES TEMPÊTES VARIÉES, ET TOUJOURS HORS DE LA VUE À LEURS BOUTS (Keko, 30/11 — voir `invasion.averse`) : soixante tempêtes,
// le vaisseau au bord de l'arène ; des grosses roches, des bandes plus larges parfois (jamais sous le minimum), et le bout
// de chaque bande loin de lui
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true, roches: 0 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false }, averse: { ...VAISSEAU.invasion.averse, premiere: 0.1, tousMin: 0.5, tousMax: 0.5 } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const A = cfg.invasion.averse
  const w = nouveauMonde(cfg, 86)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.intouchableJusque = Infinity
  const vues: Averse[] = []
  let bout = Infinity
  for (let k = 0; k < 60 * 31 && vues.length < 60; k++) {
    w.vaisseau = { ...w.vaisseau, x: cfg.arene.rayon - 20, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const a of w.averses ?? [])
      if (!vues.includes(a)) {
        vues.push(a)
        for (const l of [0, a.longueur]) bout = Math.min(bout, Math.hypot(a.x0 + a.dx * l - w.vaisseau.x, a.y0 + a.dy * l - w.vaisseau.y))
      }
  }
  const roches = vues.flatMap((a) => a.roches)
  const grosses = roches.filter((r) => r.rayon >= A.grosses.min).length
  const demis = vues.map((a) => a.demi).sort((x, y) => x - y)
  verifier(`${vues.length} tempêtes : ${grosses} grosses roches sur ${roches.length} (${A.grosses.min} à ${A.grosses.max} ; ${Math.round(100 * A.grosses.part)} % attendus), la plus grosse ${Math.max(...roches.map((r) => r.rayon)).toFixed(0)} ; la demi-largeur des bandes de ${Math.round(demis[0])} à ${Math.round(demis.at(-1)!)}, médiane ${Math.round(demis[demis.length >> 1])} ; le vaisseau au bord de l'arène, le bout d'une bande au plus près à ${Math.round(bout)} (au moins 400)`,
    vues.length >= 50 && grosses / roches.length > 0.12 && grosses / roches.length < 0.28 && demis[0] >= A.decaleMin && demis.at(-1)! > 100 && bout >= 400)
}

// UNE SORTE TOUS LES DIX NIVEAUX, LE PLAFOND QUI MONTE JUSQU'AU NIVEAU 100, LE CALME PENDANT LES GRANDS (Keko, 30/11 — voir
// `partDe`, `vivantsMaxDe`, `calmeDesGrands`)
{
  const cfg = { ...VAISSEAU, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  // (… AUX PALIERS DES ÉVÉNEMENTS — Keko, 05/12 : « des tiers, 1 à 5 pour les 5 segments » ; deux sortes de plus à chacun,
  // le cornu au premier, après sa minute)
  const nouvelles = (n: number): string[] => SORTES_D_INSECTES.filter((so) => partDe(cfg, so, n) > 0 && partDe(cfg, so, n - 1) === 0)
  const paliers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `palier ${n} : ${nouvelles(n).join(', ') || '—'}`)
  const wp = nouveauMonde(cfg, 87)
  const palierA = (fini: number): number => {
    wp.progression = { temps: 0, prochain: fini, reussis: 0, resultats: Array.from({ length: fini }, () => 'reussi' as const), enCours: null }
    return palierDeLaPartie(cfg, wp)
  }
  const parFini = [0, 1, 2, 3, 4, 5].map(palierA)
  // (la barre et ses événements ensemble : chaque milieu d'intervalle, puis chaque événement fini — le mini-boss ne compte pas)
  const PG = cfg.invasion.progression
  const parBarre = [0, 1 / 12, 2 / 12, 3 / 12, 4 / 12, 6 / 12, 8 / 12, 9 / 12, 10 / 12, 11 / 12].map((f, k) => {
    const fini = [0, 0, 1, 1, 2, 3, 4, 4, 5, 5][k]
    wp.progression = { temps: f * PG.duree, prochain: fini, reussis: 0, resultats: Array.from({ length: fini }, () => 'reussi' as const), enCours: null }
    return palierDeLaPartie(cfg, wp)
  })
  const cornuAttend = partDe(cfg, 'cornu', 1, 0.5) === 0 && partDe(cfg, 'cornu', 1, 1) > 0
  const w = nouveauMonde(cfg, 87)
  const plafond = (niveau: number, joueurs: number): number => {
    w.invasion.niveau = niveau
    w.equipage = joueurs === 1 ? undefined : { pilotes: Array.from({ length: joueurs }, () => w.equipage?.pilotes[0] ?? ({} as never)), actif: 0 }
    return vivantsMaxDe(cfg, w)
  }
  const [p1, p50, p100, p150, duo, quatuor] = [plafond(1, 1), plafond(50, 1), plafond(100, 1), plafond(150, 1), plafond(100, 2), plafond(100, 4)]
  w.equipage = undefined
  w.invasion.niveau = 100
  w.ennemis.push({ id: 9900, corps: nouveauVaisseau(), pv: 1, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true })
  const miniBoss = vivantsMaxDe(cfg, w)
  w.ennemis = []
  w.trouNoir = { x: 0, y: 0, debut: 0 }
  const boss = vivantsMaxDe(cfg, w)
  verifier(`les paliers : ${paliers.join(' ; ')} ; après 0 à 5 événements finis, le palier ${parFini.join(', ')}, par la barre ${parBarre.join(', ')} ; le cornu attend sa minute (${cornuAttend}) ; le plafond des vivants ${p1} au niveau 1, ${p50} au 50, ${p100} au 100, ${p150} au 150 ; à deux ${duo}, à quatre ${quatuor} ; pendant un mini-boss ${miniBoss}, pendant le boss ${boss}`,
    // (… EN TROIS CATÉGORIES, LE MINI-BOSS HORS DU COMPTE — Keko, 13/12, voir `invasion.flot` : un de plus par catégorie à
    // chaque événement ; le rang 2, le mini-boss, ne fait pas monter le palier)
    // (… PUIS UN PAR UN, AU MILIEU DES INTERVALLES AUSSI — Keko, 13/12)
    ['cornu', 'cracheur', 'larve', 'eventreur', 'cracheurLourd,clignoteur', 'tisseur', 'scindeur', 'mortier,gardien', 'cuirassier', 'rayonneur'].every((x, i) => nouvelles(i + 1).join() === x) && parFini.join() === '1,2,3,3,4,5' && parBarre.join() === '1,2,3,4,5,6,7,8,9,10' && cornuAttend && p1 === 40 && p100 === 120 && p150 === 120 && p50 > 105 && p50 < 115 && duo === 120 && quatuor === 120 && miniBoss === 60 && boss === 0 /* (le flot coupé au boss — Keko, 16/12) */)
}

// LES QUATRE ÉVÉNEMENTS, UN PAR RACE (Keko, 30/11 — voir `invasion.progression`) : la balise (un ennemi tué dans son
// cercle la nourrit, le vaisseau loin), le dispositif (l'assaillant s'arrête à son bord ; le joueur près, il le chasse ;
// loin, il y revient), les portails (trois seul ; restés dedans, ils s'activent, tous, c'est gagné), la couveuse (l'œuf
// se lie, alourdit, tombe avec le vaisseau, se rend à la couveuse)
{
  const base = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const avec = (sorte: SorteDEvenement): ConfigVaisseau => {
    const P = base.invasion.progression
    const k = P.ordre.indexOf(sorte)
    return { ...base, invasion: { ...base.invasion, active: true, sansPortail: true, premiere: 1e9, continu: { ...base.invasion.continu, actif: false }, progression: { ...P, duree: 5, melange: false, ordre: [...P.ordre.slice(k), ...P.ordre.slice(0, k)] } } } as ConfigVaisseau
  }
  const lancer = (cfg: ConfigVaisseau, graine: number): Monde => {
    const w = nouveauMonde(cfg, graine)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.intouchableJusque = Infinity
    for (let i = 0; i < 60 * 2 && w.progression?.enCours == null; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return w
  }
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  // LA BALISE
  const cz = avec('zone')
  const wz = lancer(cz, 41)
  const ez = wz.progression!.enCours!
  wz.vaisseau = { ...wz.vaisseau, x: ez.x + 600, y: ez.y }
  const proie = insecte(8800, ez.x + 20, ez.y)
  wz.ennemis.push(proie)
  proie.pv = -1
  const rz = avancerLeMonde(cz, wz, 1 / 60, { x: 0, y: 0 })
  const tues = ez.sorte === 'zone' ? ez.tues : -1
  const ame = rz.evenements.some((e) => e.type === 'ameAspiree')
  // LE DISPOSITIF
  const cd = avec('defense')
  const wd = lancer(cd, 42)
  const ed = wd.progression!.enCours!
  const D = cd.invasion.progression.defense
  wd.vaisseau = { ...wd.vaisseau, x: ed.x + 900, y: ed.y }
  const as = { ...insecte(8801, ed.x + 120, ed.y), pv: 1e9, assaut: true }
  wd.ennemis.push(as)
  for (let i = 0; i < 60 * 6; i++) {
    wd.vaisseau = { ...wd.vaisseau, x: ed.x + 900, y: ed.y, vx: 0, vy: 0 }
    avancerLeMonde(cd, wd, 1 / 60, { x: 0, y: 0 })
  }
  const auBord = Math.hypot(as.corps.x - ed.x, as.corps.y - ed.y)
  wd.vaisseau = { ...wd.vaisseau, x: as.corps.x + 60, y: as.corps.y }
  avancerLeMonde(cd, wd, 1 / 60, { x: 0, y: 0 })
  const chasse = as.chasse === true
  wd.vaisseau = { ...wd.vaisseau, x: ed.x + 900, y: ed.y }
  avancerLeMonde(cd, wd, 1 / 60, { x: 0, y: 0 })
  const revient = as.chasse !== true
  // LES PORTAILS
  const cp = avec('portails')
  const wp = lancer(cp, 43)
  const ep = wp.progression!.enCours!
  const portails = ep.sorte === 'portails' ? ep.portails : []
  const PT = cp.invasion.progression.portails
  let reussi = false
  for (const po of portails)
    for (let i = 0; i < 60 * (PT.duree + 0.2); i++) {
      wp.vaisseau = { ...wp.vaisseau, x: po.x, y: po.y, vx: 0, vy: 0 }
      for (const e of avancerLeMonde(cp, wp, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'evenementReussi') reussi = true
    }
  // (… ET SA CHARGE SE VIDE QUAND ON EN SORT — Keko, 01/12 : à moitié chargé, une moitié de `vidange` dehors en rend la moitié)
  {
    const wv = lancer(cp, 44)
    const ev_ = wv.progression!.enCours!
    const po = ev_.sorte === 'portails' ? ev_.portails[0] : { x: 0, y: 0, charge: -1 }
    for (let i = 0; i < 60 * (PT.duree / 2); i++) {
      wv.vaisseau = { ...wv.vaisseau, x: po.x, y: po.y, vx: 0, vy: 0 }
      avancerLeMonde(cp, wv, 1 / 60, { x: 0, y: 0 })
    }
    const mi = po.charge
    for (let i = 0; i < 60 * (PT.vidange / 4); i++) {
      wv.vaisseau = { ...wv.vaisseau, x: po.x + 3 * cp.invasion.progression.portails.rayon, y: po.y, vx: 0, vy: 0 }
      avancerLeMonde(cp, wv, 1 / 60, { x: 0, y: 0 })
    }
    verifier(`un portail qu'on quitte se vide : chargé à ${mi.toFixed(2)} (0,50), un quart de vidange dehors le laisse à ${po.charge.toFixed(2)} (0,25)`, Math.abs(mi - 0.5) < 0.02 && Math.abs(po.charge - 0.25) < 0.02)
  }  // LES NIDS DU VIDE (Keko, 01/12) : passifs — ils ne bougent ni ne mordent, même le vaisseau dessus ; tous abattus, c'est
  // gagné
  {
    const cn = avec('nids')
    const wn = lancer(cn, 45)
    const en = wn.progression!.enCours!
    const ids = en.sorte === 'nids' ? en.ids : []
    const nids = wn.ennemis.filter((e) => ids.includes(e.id))
    const avant = nids.map((e) => `${e.corps.x},${e.corps.y}`).join(';')
    const coque0 = wn.coque
    for (let i = 0; i < 60 * 2; i++) {
      wn.vaisseau = { ...wn.vaisseau, x: nids[0].corps.x, y: nids[0].corps.y, vx: 0, vy: 0 }
      avancerLeMonde(cn, wn, 1 / 60, { x: 0, y: 0 })
    }
    const immobiles = nids.map((e) => `${e.corps.x},${e.corps.y}`).join(';') === avant
    const intacte = wn.coque === coque0
    let gagne = false
    for (const e of nids) e.pv = 0.001
    for (let i = 0; i < 60 * 1; i++) {
      for (const e of wn.ennemis) if (ids.includes(e.id)) e.pv = -1
      wn.ennemis = wn.ennemis.filter((e) => !ids.includes(e.id))
      for (const e of avancerLeMonde(cn, wn, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'evenementReussi' && e.sorte === 'nids') gagne = true
    }
    verifier(`les nids du Vide : ${ids.length} (${cn.invasion.progression.nids.nombre}), immobiles (${immobiles}), le vaisseau posé dessus sans dégâts (${intacte}) ; tous détruits, réussi (${gagne})`, ids.length === cn.invasion.progression.nids.nombre && immobiles && intacte && gagne)
  }
  // L'OR (Keko, 01/12) : une roche d'or brisée sème ses pépites ; ramassées une à une en passant dessus, l'aimant ne les
  // prend pas ; assez, c'est gagné
  {
    const co = avec('or')
    const wo = lancer(co, 46)
    const eo = wo.progression!.enCours!
    const roches = eo.sorte === 'or' ? eo.roches.map((r) => r.id) : []
    const dOr = wo.ennemis.filter((e) => roches.includes(e.id) && e.asteroide?.or === true).length
    const semeesALaPose = roches.length
    // (une roche brisée : elle n'est plus là, ses pépites tombent)
    const r0 = eo.sorte === 'or' ? eo.roches[0] : { id: -1, x: 0, y: 0, rayon: 0, or: 0 }
    wo.ennemis = wo.ennemis.filter((e) => e.id !== r0.id)
    wo.vaisseau = { ...wo.vaisseau, x: r0.x + 300, y: r0.y, vx: 0, vy: 0 }
    avancerLeMonde(co, wo, 1 / 60, { x: 0, y: 0 })
    const semees = eo.sorte === 'or' ? eo.objets.length : 0
    // (… ET PAS DE CRISTAUX — Keko, 01/12 : une roche d'or abattue pour de bon n'en lâche aucun)
    const r1 = wo.ennemis.find((e) => e.asteroide?.or === true)!
    const n0 = eo.sorte === 'or' ? r0.or : 0
    const n1 = eo.sorte === 'or' ? eo.roches.find((r) => r.id === r1.id)!.or : 0
    const avantCristaux = wo.pepites.length
    r1.pv = -1
    avancerLeMonde(co, wo, 1 / 60, { x: 0, y: 0 })
    for (let i = 0; i < 3; i++) avancerLeMonde(co, wo, 1 / 60, { x: 0, y: 0 })
    const cristaux = wo.pepites.length - avantCristaux
    // (le vaisseau tout près mais pas dessus : elles ne viennent pas à lui)
    for (let i = 0; i < 60; i++) {
      wo.vaisseau = { ...wo.vaisseau, x: r0.x + 60, y: r0.y, vx: 0, vy: 0 }
      avancerLeMonde(co, wo, 1 / 60, { x: 0, y: 0 })
    }
    const restees = eo.sorte === 'or' ? eo.objets.length : 0
    // (puis il passe sur chacune)
    let ramassees = 0
    for (const o of eo.sorte === 'or' ? [...eo.objets] : []) {
      wo.vaisseau = { ...wo.vaisseau, x: o.x, y: o.y, vx: 0, vy: 0 }
      for (const e of avancerLeMonde(co, wo, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'objetRamasse') ramassees++
    }
    verifier(`une roche d'or abattue ne lâche aucun cristal (${cristaux})`, cristaux === 0)
    verifier(`l'or : ${dOr} roches d'or ; une brisée sème ${semees} pépites (${n0}, à son aire, rayon ${Math.round(r0.rayon)}) ; deux roches brisées, le vaisseau à 60, aucune ne vient (${restees} au sol) ; passé dessus, ${ramassees} ramassées, compte ${eo.sorte === 'or' ? eo.ramasses : -1} / ${eo.sorte === 'or' ? eo.objectif : -1}`, dOr === semeesALaPose && dOr > 0 && semees === n0 && restees === n0 + n1 && ramassees === n0 + n1 && eo.sorte === 'or' && eo.ramasses === n0 + n1)
  }
  // LES CAPSULES (Keko, 01/12) : plus qu'il n'en faut ; ramassées une à une, assez, c'est gagné
  {
    const ck = avec('capsules')
    const wk = lancer(ck, 47)
    const ek = wk.progression!.enCours!
    const K = ck.invasion.progression.capsules
    const n = ek.sorte === 'capsules' ? ek.objets.length : 0
    let gagne = false
    for (const o of ek.sorte === 'capsules' ? [...ek.objets] : []) {
      if (gagne) break
      wk.vaisseau = { ...wk.vaisseau, x: o.x, y: o.y, vx: 0, vy: 0 }
      for (const e of avancerLeMonde(ck, wk, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'evenementReussi' && e.sorte === 'capsules') gagne = true
    }
    verifier(`les capsules : ${n} semées (${K.nombre}) pour ${K.objectif} à récupérer ; ramassées une à une, réussi (${gagne})`, n === K.nombre && n > K.objectif && gagne)
  }
  // LE GARDIEN (Keko, 14/12 : il soigne au lieu de protéger) : l'allié proche entamé regagne 4 % de sa vie pleine par seconde,
  // jamais au-delà, sans être invincible ; le lointain et un autre gardien non
  {
    const cg = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false } } as ConfigVaisseau
    const wg = nouveauMonde(cg, 51)
    const G = cg.invasion.gardien
    const ins = (id: number, x: number, sorte?: SorteDInsecte): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0, cap: 0 }, pv: 100, pv0: 100, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), ...(sorte === undefined ? {} : { sorte }) })
    wg.ennemis = [ins(1, 0, 'gardien'), ins(2, 30), ins(3, G.rayon + 80), ins(4, -30, 'gardien')]
    const [, pres, loin, autre] = wg.ennemis
    pres.pv = 40
    loin.pv = 40
    autre.pv = 40
    for (let i = 0; i < 60; i++) soignerParLesGardiens(cg, wg, 1 / 60)
    const uneSeconde = pres.pv
    for (let i = 0; i < 60 * 30; i++) soignerParLesGardiens(cg, wg, 1 / 60)
    verifier(`le gardien soigne : l'allié à 30, de 40 à ${uneSeconde.toFixed(1)} en 1 s (48 : deux gardiens, deux soins), puis ${pres.pv} au plus (100), invincible ${pres.invincible === true} ; à ${G.rayon + 80}, ${loin.pv} (40) ; un autre gardien, ${autre.pv} (40)`,
      Math.abs(uneSeconde - 48) < 1e-6 && pres.pv === 100 && pres.invincible !== true && loin.pv === 40 && autre.pv === 40)
  }
  // LA COURSE (Keko, 03/12) : dix portes ; traverser une autre que la prochaine ne compte pas, passer à côté non plus ;
  // les dix dans l'ordre, c'est gagné
  {
    const ca = avec('anneaux')
    const wa = lancer(ca, 49)
    const ea = wa.progression!.enCours!
    const portes = ea.sorte === 'anneaux' ? ea.circuits[0].portes : []
    const larg = ea.sorte === 'anneaux' ? ea.largeur : 0
    const vit = 120
    // (traverser la porte g, décalée de `lat` sur sa largeur : un peu avant elle, lancé à travers, trois images)
    const traverser = (g: { x: number; y: number; a: number }, lat: number) => {
      const tx = -Math.sin(g.a)
      const ty = Math.cos(g.a)
      wa.vaisseau = { ...wa.vaisseau, x: g.x + tx * lat - Math.cos(g.a) * 3, y: g.y + ty * lat - Math.sin(g.a) * 3, vx: Math.cos(g.a) * vit, vy: Math.sin(g.a) * vit }
      return [0, 1, 2].flatMap(() => avancerLeMonde(ca, wa, 1 / 60, { x: 0, y: 0 }).evenements)
    }
    const passees = () => { const e = wa.progression!.enCours; return e?.sorte === 'anneaux' ? e.circuits[0].passees : -1 }
    traverser(portes[1], 0)
    const horsOrdre = passees()
    traverser(portes[0], larg / 2 + 6)
    const aCote = passees()
    let gagne = false
    for (const g of portes) for (const e of traverser(g, 0)) if (e.type === 'evenementReussi' && e.sorte === 'anneaux') gagne = true
    const ecarts = portes.slice(1).map((g, k) => Math.hypot(g.x - portes[k].x, g.y - portes[k].y))
    verifier(`la course : ${portes.length} portes larges de ${larg}, de ${Math.round(Math.min(...ecarts))} à ${Math.round(Math.max(...ecarts))} l'une de l'autre ; hors d'ordre ${horsOrdre}, à côté ${aCote} ; les dix dans l'ordre, réussi (${gagne})`, portes.length === 10 && horsOrdre === 0 && aCote === 0 && gagne)
  }
  // LA COURSE À DEUX (Keko, 06/12 : « un circuit par joueur, c'est beaucoup trop difficile ; une étape par joueur, mais c'est
  // tout » ; d'abord un circuit par joueur, 04/12) : un seul circuit, de onze portes ; dix passées, rien encore ; la onzième, gagné
  {
    const ca = avec('anneaux')
    const wa = nouveauMonde(ca, 49)
    wa.invasion.prochainA = 1e9
    ajouterUnPilote(ca, wa, 5000, 0)
    // (sans la laisse de l'écran partagé : à distance, chacun va où il veut)
    for (let i = 0; i < 60 * 10 && wa.progression?.enCours?.sorte !== 'anneaux'; i++) avancerLEquipage([ca, ca], wa, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
    const ea = wa.progression?.enCours
    const cis = ea?.sorte === 'anneaux' ? ea.circuits : []
    const vit = 120
    let gagne = false
    const parcourir = (portes: { x: number; y: number; a: number }[]) => {
      for (const g of portes) {
        wa.vaisseau = { ...wa.vaisseau, x: g.x - Math.cos(g.a) * 3, y: g.y - Math.sin(g.a) * 3, vx: Math.cos(g.a) * vit, vy: Math.sin(g.a) * vit }
        for (let i = 0; i < 3; i++) for (const evs of avancerLEquipage([ca, ca], wa, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false).evenements) for (const e of evs) if (e.type === 'evenementReussi' && e.sorte === 'anneaux') gagne = true
      }
    }
    if (cis.length === 1) parcourir(cis[0].portes.slice(0, -1))
    const apresDix = gagne
    if (cis.length === 1) parcourir(cis[0].portes.slice(-1))
    verifier(`la course à deux : ${cis.length} circuit de ${cis[0]?.portes.length ?? 0} portes ; dix passées, réussi (${apresDix}) ; la onzième, réussi (${gagne})`, cis.length === 1 && cis[0].portes.length === 11 && !apresDix && gagne)
  }
  // PLUS DUR À CHAQUE RANG (Keko, 01/12 : « équilibrer les objectifs en fonction de leur moment d'apparition ») : du premier
  // au quatrième, la couveuse, l'or, les capsules demandent plus, et en sèment plus ; les nids ont plus de vie
  {
    const cr = avec('zone')
    const w = nouveauMonde(cr, 48)
    const place = () => ({ x: 0, y: 0 })
    const au = (sorte: Exclude<SorteDEvenement, 'miniBoss'>, rang: number) => poserLEvenement(cr, w, sorte, rang, place)
    // (le dernier événement : la dernière étape — le mini-boss est au milieu, voir `progression.miniBoss`)
    const der = cr.invasion.progression.etapes.length - 1
    const [c0, c3] = [au('couveuse', 0), au('couveuse', der)]
    const [o0, o3] = [au('or', 0), au('or', der)]
    const [k0, k3] = [au('capsules', 0), au('capsules', der)]
    const n3 = au('nids', der)
    // (rapportée à sa taille : une tourelle a la vie de sa taille au carré — voir `vieDUnNid`)
    const t3 = n3.sorte === 'nids' ? w.ennemis.find((e) => e.id === n3.ids[0])! : undefined
    const vie3 = t3 === undefined ? 0 : t3.pv / (t3.echelle ?? 1) ** 2
    const lu = (e: typeof c0) => (e.sorte === 'couveuse' ? `${e.objectif} œufs` : e.sorte === 'or' ? `${e.objectif} or sur ${e.roches.reduce((n, r) => n + r.or, 0)} (${e.roches.length} roches, rayon moyen ${Math.round(e.roches.reduce((n, r) => n + r.rayon, 0) / e.roches.length)})` : e.sorte === 'capsules' ? `${e.objectif} sur ${e.objets.length}` : '')
    verifier(`du rang 1 au rang 4 : la couveuse ${lu(c0)} → ${lu(c3)} ; l'or ${lu(o0)} → ${lu(o3)} ; les capsules ${lu(k0)} → ${lu(k3)} ; les tourelles ${n3.sorte === 'nids' ? n3.ids.length : 0} au dernier, chacune ×${(vie3 / vieDUnNid(cr, 0)).toFixed(0)} de vie`,
      c0.sorte === 'couveuse' && c3.sorte === 'couveuse' && c0.objectif === 5 && c3.objectif === 8 && o0.sorte === 'or' && o3.sorte === 'or' && o0.objectif === 40 && o3.objectif === 70 && o3.roches.reduce((n, r) => n + r.or, 0) > o3.objectif && o0.roches.reduce((n, r) => n + r.or, 0) > o0.objectif && o3.roches.reduce((n, r) => n + r.rayon, 0) / o3.roches.length > o0.roches.reduce((n, r) => n + r.rayon, 0) / o0.roches.length && k0.sorte === 'capsules' && k3.sorte === 'capsules' && k3.objectif === 29 && k3.objets.length > k3.objectif && Math.abs(vie3 / vieDUnNid(cr, 0) - 1) < 1e-9 && n3.sorte === 'nids' && n3.ids.length === 10)
  }
  // SUR TOUTE LA CARTE (Keko, 04/12 — voir `progression.surLaCarte`) : l'arène ouverte, sur 40 graines et aux quatre rangs,
  // aucune zone d'événement ne touche la tempête (à `margeDuBord` près), le vaisseau ailleurs ne change rien, et les
  // capsules couvrent l'arène : autant dans le disque intérieur que dans l'anneau extérieur de même aire
  {
    const sorties: string[] = []
    let dedans = 0
    let dehors = 0
    let pareil = true
    const P = VAISSEAU.invasion.progression
    for (const sorte of ['zone', 'defense', 'portails', 'couveuse', 'nids', 'or', 'capsules', 'anneaux'] as const) {
      const ca = { ...avec(sorte), arene: { ...VAISSEAU.arene, active: true } } as ConfigVaisseau
      const lim = ca.arene.rayon
      for (let g = 0; g < 40; g++)
        for (let rang = 0; rang < 4; rang++) {
          const w = nouveauMonde(ca, 300 + g)
          const e = poserLEvenement(ca, w, sorte, rang, () => ({ x: 0, y: 0 }))
          const w2 = nouveauMonde(ca, 300 + g)
          w2.vaisseau = { ...w2.vaisseau, x: 500, y: -300 }
          const e2 = poserLEvenement(ca, w2, sorte, rang, () => ({ x: 500, y: -300 }))
          if (e.x !== e2.x || e.y !== e2.y) pareil = false
          // (ce qui doit rester hors de la tempête : le cercle de l'événement, ou chacun de ses objets avec sa taille)
          const cercles: { x: number; y: number; r: number }[] =
            e.sorte === 'zone' ? [{ x: e.x, y: e.y, r: e.rayon }]
            : e.sorte === 'defense' ? [{ x: e.x, y: e.y, r: P.defense.rayon }]
            : e.sorte === 'portails' ? e.portails.map((o) => ({ x: o.x, y: o.y, r: e.rayon }))
            : e.sorte === 'couveuse' ? [{ x: e.x, y: e.y, r: P.couveuse.rayon }, ...e.oeufs.map((o) => ({ x: o.x, y: o.y, r: o.taille }))]
            : e.sorte === 'nids' ? e.ids.map((id) => w.ennemis.find((x) => x.id === id)!.corps).map((o) => ({ x: o.x, y: o.y, r: 20 }))
            : e.sorte === 'or' ? e.roches.map((o) => ({ x: o.x, y: o.y, r: o.rayon }))
            : e.sorte === 'capsules' ? e.objets.map((o) => ({ x: o.x, y: o.y, r: 8 }))
            : e.sorte === 'anneaux' ? e.circuits.flatMap((ci) => ci.portes.map((o) => ({ x: o.x, y: o.y, r: e.largeur / 2 })))
            : []
          const pire = Math.max(...cercles.map((q) => Math.hypot(q.x, q.y) + q.r))
          if (pire > lim) sorties.push(`${sorte} ${Math.round(pire)}`)
          if (e.sorte === 'capsules') for (const o of e.objets) Math.hypot(o.x, o.y) < (lim - P.margeDuBord - 20) / Math.SQRT2 ? dedans++ : dehors++
        }
    }
    const part = dedans / (dedans + dehors)
    verifier(`les événements sur toute la carte : aucun ne touche la tempête (${sorties.length === 0 ? 'aucun' : sorties.slice(0, 4).join(', ')}) ; le vaisseau ailleurs, la même place (${pareil}) ; les capsules ${Math.round(part * 100)} % dans la moitié intérieure de l'aire (50)`, sorties.length === 0 && pareil && Math.abs(part - 0.5) < 0.05)
  }
  // LE TIRAGE (Keko, 01/12) : quatre sortes parmi les sept, sans doublon, dans un ordre qui change d'une partie à l'autre ;
  // la première imposée reste en tête
  {
    const P = VAISSEAU.invasion.progression
    const cfgT = { ...VAISSEAU, invasion: { ...VAISSEAU.invasion, progression: { ...P, melange: true, premierImpose: false } } } as ConfigVaisseau
    const tirages = Array.from({ length: 40 }, (_, g) => tirerLesEvenements(cfgT, nouveauMonde(cfgT, 100 + g)))
    const sansDoublon = tirages.every((l) => l.length === P.etapes.length && new Set(l).size === l.length && l[P.miniBoss.rang] === 'miniBoss')
    const vues = new Set(tirages.flat().filter((s) => s !== 'miniBoss'))
    const ordres = new Set(tirages.map((l) => l.join(','))).size
    const impose = tirerLesEvenements({ ...cfgT, invasion: { ...cfgT.invasion, progression: { ...cfgT.invasion.progression, premierImpose: true, ordre: ['or', ...P.ordre.filter((x) => x !== 'or')] } } } as ConfigVaisseau, nouveauMonde(cfgT, 7))
    verifier(`le tirage des événements : ${P.etapes.length} par partie sans doublon (${sansDoublon}), les ${vues.size} sortes tombent (${P.ordre.length}), ${ordres} ordres différents en 40 parties ; imposé, « or » en tête : ${impose.join(', ')}`, sansDoublon && vues.size === P.ordre.length && ordres >= 25 && impose[0] === 'or' && impose.length === P.etapes.length)
  }

  // LA COUVEUSE
  const cc = avec('couveuse')
  const wc = lancer(cc, 44)
  const ec = wc.progression!.enCours!
  const oeufs = ec.sorte === 'couveuse' ? ec.oeufs : []
  const o0 = oeufs[0]
  wc.vaisseau = { ...wc.vaisseau, x: o0.x, y: o0.y + 5, vx: 0, vy: 0 }
  avancerLeMonde(cc, wc, 1 / 60, { x: 0, y: 0 })
  const lie = o0.lie === 0
  // (alourdi : il pousse vers la droite deux secondes, avec et sans l'œuf)
  const course = (oeuf: boolean): number => {
    const w = lancer(cc, 44)
    const e = w.progression!.enCours!
    const o = e.sorte === 'couveuse' ? e.oeufs[0] : undefined
    w.vaisseau = { ...w.vaisseau, x: o!.x, y: o!.y, vx: 0, vy: 0 }
    if (oeuf) avancerLeMonde(cc, w, 1 / 60, { x: 0, y: 0 })
    else o!.absorbe = true
    const x0 = w.vaisseau.x
    for (let i = 0; i < 120; i++) avancerLeMonde(cc, w, 1 / 60, { x: 1, y: 0 })
    return w.vaisseau.x - x0
  }
  const [libre, charge] = [course(false), course(true)]
  // (abattu : l'œuf reste)
  wc.phase = 'perdu'
  wc.invasion.retourA = 1e9
  avancerLeMonde(cc, wc, 1 / 60, { x: 0, y: 0 })
  const tombe = o0.lie === undefined
  // (traîné jusqu'à elle : rendu)
  wc.phase = 'vol'
  const o1 = oeufs[1]
  wc.vaisseau = { ...wc.vaisseau, x: o1.x, y: o1.y, vx: 0, vy: 0 }
  avancerLeMonde(cc, wc, 1 / 60, { x: 0, y: 0 })
  for (let i = 0; i < 60 * 8 && o1.absorbe !== true; i++) {
    wc.vaisseau = { ...wc.vaisseau, x: ec.x, y: ec.y, vx: 0, vy: 0 }
    avancerLeMonde(cc, wc, 1 / 60, { x: 0, y: 0 })
  }
  const rendus = ec.sorte === 'couveuse' ? ec.absorbes : 0
  verifier(`les événements : la balise nourrie d'un ennemi tué dans son cercle, le vaisseau à 600 (${tues}, une âme ${ame}) ; l'assaillant s'arrête à ${auBord.toFixed(0)} du dispositif (bord ${D.rayon}+), chasse le joueur venu à 60 (${chasse}), y revient quand il s'éloigne (${revient}) ; ${portails.length} portails seul, tous activés : réussi (${reussi}) ; la couveuse : l'œuf se lie (${lie}), alourdi le vaisseau fait ${Math.round(charge)} au lieu de ${Math.round(libre)} en 2 s, abattu il le lâche (${tombe}), traîné à elle il est rendu (${rendus})`,
    tues === 1 && ame && auBord >= D.rayon && auBord < D.rayon + 25 && chasse && revient && portails.length === 3 && reussi && lie && charge < libre * 0.95 && tombe && rendus === 1)
  // (À DEUX — Keko, 05/12 : l'œuf pris par l'invité se dessinait relié à un autre : il est à celui qui l'a pris, son
  // événement va à SA liste, et vu de chez lui l'œuf reste à son vaisseau)
  const wDeux = lancer(cc, 44)
  ajouterUnPilote(cc, wDeux, 300, 0)
  const eDeux = wDeux.progression!.enCours!
  const od = eDeux.sorte === 'couveuse' ? eDeux.oeufs.find((o) => Math.hypot(o.x - wDeux.vaisseau.x, o.y - wDeux.vaisseau.y) > 200)! : undefined!
  wDeux.equipage!.pilotes[1].vaisseau = { ...wDeux.equipage!.pilotes[1].vaisseau, x: od.x, y: od.y + 5, vx: 0, vy: 0 }
  const rd = avancerLEquipage([cc, cc], wDeux, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  const vuInvite = depuisTexte<typeof wDeux>(versTexte(wDeux))
  vuDu(vuInvite, 1)
  const ev2 = vuInvite.progression!.enCours!
  const odVu = ev2.sorte === 'couveuse' ? ev2.oeufs.find((o) => o.id === od.id) : undefined
  verifier(`à deux, l'œuf pris par le second est à lui (${od.lie}), son effet chez lui (${rd.evenements[1].some((e) => e.type === 'oeufLie')}, pas chez l'hôte), et vu de chez lui il reste à son vaisseau (${odVu?.lie})`,
    od.lie === 1 && rd.evenements[1].some((e) => e.type === 'oeufLie') && !rd.evenements[0].some((e) => e.type === 'oeufLie') && odVu?.lie === 0)
}

// LA COHÉRENCE DU LASER (Keko, 30/11 — voir `Arme.surchauffe`) : sur la même cible, chaque tir fait +20 %, jusqu'à +200 % ;
// le tir porte sa chauffe (de 0 à 1)
{
  const laser = { id: 'laser', cadence: 0.2, degats: 10, portee: 200, vitesse: 400, vie: 1, dispersion: 0, guide: false, infaillible: true, surchauffe: { pas: 0.2, max: 2 } }
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [laser] as never[], passifs: { ...VAISSEAU.passifs, critique: 0 }, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, arene: { ...VAISSEAU.arene, active: false }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, poussee: 0, vitesseMax: 0 } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 88)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const cible: Ennemi = { id: 8900, corps: { ...nouveauVaisseau(), x: 60, y: 0 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(cible)
  const coups: number[] = []
  let chauffeMax = 0
  for (let i = 0; i < 60 * 4 && coups.length < 13; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    const avant = cible.pv
    for (const o of w.obus) chauffeMax = Math.max(chauffeMax, o.chauffe ?? 0)
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (cible.pv < avant) coups.push(Math.round(avant - cible.pv))
  }
  verifier(`la Cohérence du laser : ses coups d'affilée sur la même cible ${coups.join(', ')} (10, 12, 14… jusqu'à 30) ; la chauffe du tir monte à ${chauffeMax}`, coups[0] === 10 && coups[1] === 12 && coups[5] === 20 && coups[10] === 30 && coups[12] === 30 && chauffeMax === 1)
}

// LE JEU À DISTANCE (Keko, 22/11) : le monde en texte et retour, vu depuis le second, l'équipage défait
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 4, max: 4 } }, derive: { ...VAISSEAU.derive, active: false }, coque: 1e9 }
  const w = nouveauMonde(cfg, 9)
  ajouterUnPilote(cfg, w, 60, 0)
  w.intouchableJusque = Infinity
  w.creuse.set(4, 2.5)
  w.detruits.add(7)
  for (let i = 0; i < 60 * 8; i++) avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 1, y: 0 }, { x: 0, y: 1 }])
  const texte = versTexte(w)
  const lu = depuisTexte<typeof w>(texte)
  verifier(`le monde en texte (${texte.length} caractères, ${w.ennemis.length} insectes) et retour : l’infini, la Map, le Set et les insectes reviennent`, lu.intouchableJusque === Infinity && lu.creuse.get(4) === 2.5 && lu.detruits.has(7) && lu.ennemis.length === w.ennemis.length && Math.abs(lu.ennemis[0].corps.x - w.ennemis[0].corps.x) < 0.01)
  // (relu, il avance comme l'original, au centième près)
  const a = depuisTexte<typeof w>(texte)
  const b = depuisTexte<typeof w>(texte)
  for (let i = 0; i < 30; i++) {
    avancerLEquipage([cfg, cfg], a, 1 / 60, [{ x: 1, y: 0 }, { x: 0, y: 1 }])
    avancerLEquipage([cfg, cfg], b, 1 / 60, [{ x: 1, y: 0 }, { x: 0, y: 1 }])
  }
  verifier('deux copies relues avancent pareil', versTexte(a) === versTexte(b))
  // (L'ÉTAT ALLÉGÉ — Keko, 04/12, voir `allegerLEnnemi` : chaque ennemi, allégé puis restauré, revient tel quel ; l'état
  // d'un invité ne garde que ce qui est autour de lui, et les grands où qu'ils soient)
  const allege = versTexte(w.ennemis.map(allegerLEnnemi))
  const restaures = depuisTexte<Record<string, unknown>[]>(allege).map(restaurerLEnnemi)
  // (comparés clé par clé, dans l'ordre alphabétique : l'ordre des clés d'un objet restauré n'est pas celui de l'original)
  const trie = (x: unknown): unknown => (Array.isArray(x) ? x.map(trie) : x !== null && typeof x === 'object' && !(x instanceof Map) && !(x instanceof Set) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, trie((x as Record<string, unknown>)[k])])) : x)
  const loin = { ...w.ennemis[0], id: 99001, corps: { ...w.ennemis[0].corps, x: 5000, y: 0 } }
  const grandLoin = { ...loin, id: 99002, grand: true }
  w.ennemis.push(loin, grandLoin)
  const autour = autourDe(w, w.vaisseau.x, w.vaisseau.y)
  w.ennemis = w.ennemis.filter((e) => e !== loin && e !== grandLoin)
  verifier(`l'état allégé : ${allege.length} caractères au lieu de ${versTexte(w.ennemis).length}, ${restaures.length} ennemis restaurés tels quels (${versTexte(trie(restaures)) === versTexte(trie(w.ennemis))}) ; autour du vaisseau, le lointain écarté (${!autour.includes(loin)}), le grand gardé (${autour.includes(grandLoin)})`, w.ennemis.length > 0 && versTexte(trie(restaures)) === versTexte(trie(w.ennemis)) && allege.length < versTexte(w.ennemis).length && !autour.includes(loin) && autour.includes(grandLoin))
  // (vu du second : il prend la place du premier, et l'hôte la sienne)
  const hote = { x: w.vaisseau.x, y: w.vaisseau.y }
  const invite = { ...etatDuPilote(w, 1).vaisseau }
  const v2 = depuisTexte<typeof w>(texte)
  vuDuSecond(v2)
  verifier(`vu du second, il est le premier (${Math.round(v2.vaisseau.x)}, ${Math.round(v2.vaisseau.y)}) et l’hôte le second (${Math.round(etatDuPilote(v2, 1).vaisseau.x)})`, Math.abs(v2.vaisseau.x - invite.x) < 0.01 && Math.abs(v2.vaisseau.y - invite.y) < 0.01 && Math.abs(etatDuPilote(v2, 1).vaisseau.x - hote.x) < 0.01 && v2.equipage?.actif === 0)
  retirerLesPilotes(v2)
  verifier('l’équipage défait, il reste un monde seul', v2.equipage === undefined && Math.abs(v2.vaisseau.x - invite.x) < 0.01)
  // (À QUATRE : vu du troisième, il est le premier, l'hôte le second, puis les autres ; le deuxième parti, le troisième remonte)
  const q = nouveauMonde(cfg, 9)
  ajouterUnPilote(cfg, q, 50, 0)
  ajouterUnPilote(cfg, q, 0, 50)
  ajouterUnPilote(cfg, q, -50, 0)
  const vu3 = depuisTexte<typeof q>(versTexte(q))
  vuDu(vu3, 2)
  verifier(`à quatre, vu du troisième : lui (${Math.round(vu3.vaisseau.x)}, ${Math.round(vu3.vaisseau.y)}), l’hôte, le deuxième, le quatrième`, Math.abs(vu3.vaisseau.y - 50) < 0.01 && Math.abs(etatDuPilote(vu3, 1).vaisseau.x) < 0.01 && Math.abs(etatDuPilote(vu3, 2).vaisseau.x - 50) < 0.01 && Math.abs(etatDuPilote(vu3, 3).vaisseau.x + 50) < 0.01)
  retirerUnPilote(q, 1)
  verifier(`le deuxième parti, ils sont ${q.equipage?.pilotes.length} : le troisième est remonté (${Math.round(etatDuPilote(q, 1).vaisseau.y)})`, q.equipage?.pilotes.length === 3 && Math.abs(etatDuPilote(q, 1).vaisseau.y - 50) < 0.01)
  for (let i = 0; i < 30; i++) avancerLEquipage([cfg, cfg, cfg], q, 1 / 60, [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }])
  verifier('à trois, ils avancent', q.vaisseau.x > 0 && etatDuPilote(q, 1).vaisseau.y > 50 && etatDuPilote(q, 2).vaisseau.x < -50)
}

// LE TRAÎNARD QU'UN AUTRE VOIT NE SE TÉLÉPORTE PAS (Keko, 05/12 : « les ennemis ont disparu devant moi ») : né pour le
// premier, resté loin de lui sous les yeux du second, il reste là et chasse le second ; personne ne le voit, il revient
// devant le premier
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 1e9, max: 0 } }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, coque: 1e9, armes: [] }
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, pour: 0 })
  const w = nouveauMonde(cfg, 4)
  w.invasion.prochainA = 1e9
  ajouterUnPilote(cfg, w, 700, 0)
  const vu = insecte(9001, 690, 30)
  const seul = insecte(9002, -700, 0)
  w.ennemis.push(vu, seul)
  avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  const reste = Math.hypot(vu.corps.x - 690, vu.corps.y - 30) < 5
  const sautSeul = Math.hypot(seul.corps.x + 700, seul.corps.y) > 50
  verifier(`le traînard vu par le second reste là (${reste}) et le chasse (pour ${vu.pour}) ; celui que personne ne voit revient devant le premier (${sautSeul})`, reste && vu.pour === 1 && sautSeul)
}


// À DISTANCE, SANS LAISSE (Keko, 22/11 : « qu'ils puissent partir dans des directions complètement différentes ») : ils
// s'éloignent, et les insectes naissent autour de chacun
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 6, max: 6 } }, derive: { ...VAISSEAU.derive, active: false }, coque: 1e9, armes: [] }
  const w = nouveauMonde(cfg, 4)
  ajouterUnPilote(cfg, w, 50, 0)
  for (let i = 0; i < 60 * 8; i++) {
    avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: -1, y: 0 }, { x: 1, y: 0 }], undefined, false)
    w.coque = 1e9
    w.equipage!.pilotes[1].coque = 1e9
  }
  const b = etatDuPilote(w, 1).vaisseau
  const d = Math.hypot(b.x - w.vaisseau.x, b.y - w.vaisseau.y)
  const pres = (v: { x: number; y: number }): number => w.ennemis.filter((e) => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < 500).length
  verifier(`sans laisse, tirés à l’opposé huit secondes, ils sont à ${Math.round(d)} l’un de l’autre ; des insectes autour de chacun (${pres(w.vaisseau)} et ${pres(b)})`, d > 600 && pres(w.vaisseau) > 3 && pres(b) > 3)
}

// LE FANTÔME DU PILOTE ABATTU, À PLUSIEURS (Keko, 05/12 — voir `invasion.retour.fantome`) : il naît sur l'épave, va à la
// vitesse fixe du fantôme, prend un cristal mais pas l'aimant, n'est pas en vol ; le cercle reste où il est tombé ; la
// tempête le retient ; la réanimation commencée, il s'efface
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, arene: { ...VAISSEAU.arene, active: true, dps: 0, roches: 0 }, derive: { ...VAISSEAU.derive, active: false } }
  const F = cfg.invasion.retour.fantome
  const q = nouveauMonde(cfg, 4)
  q.invasion.prochainA = 1e9
  ajouterUnPilote(cfg, q, 300, 0)
  q.equipage!.pilotes[1].morsures.push({ x: 300, y: 0, degats: 1e6 })
  const pas = (n: number, d1: { x: number; y: number }): void => {
    for (let i = 0; i < n; i++) avancerLEquipage([cfg, cfg], q, 1 / 60, [{ x: 0, y: 0 }, d1], undefined, false)
  }
  pas(2, { x: 0, y: 0 })
  const zone = { ...etatDuPilote(q, 1).vaisseau }
  const ne = etatDuPilote(q, 1).fantome !== undefined
  pas(60 * 3, { x: 0, y: 1 })
  const f = etatDuPilote(q, 1).fantome!
  const vit = Math.hypot(f.vx, f.vy)
  const zoneFixe = Math.hypot(etatDuPilote(q, 1).vaisseau.x - zone.x, etatDuPilote(q, 1).vaisseau.y - zone.y) < 0.01
  const pasEnVol = !vaisseauxEnVol(q).some((x) => x.k === 1)
  // (un cristal et un aimant devant lui)
  const xp0 = q.invasion.xp
  q.pepites.push({ id: 9901, x: f.x, y: f.y + 20, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 3 }, { id: 9902, x: f.x - 20, y: f.y, vx: 0, vy: 0, graine: 2, minerai: 'fer', aimant: true })
  pas(30, { x: 0, y: 0 })
  const pris = q.invasion.xp > xp0 && !q.pepites.some((p) => p.id === 9901)
  const aimantLaisse = q.pepites.some((p) => p.id === 9902)
  // (vers la tempête, longtemps : retenu avant le bord)
  pas(60 * 20, { x: 1, y: 0 })
  const r = Math.hypot(etatDuPilote(q, 1).fantome!.x, etatDuPilote(q, 1).fantome!.y)
  const retenu = r > cfg.arene.rayon && r < cfg.arene.rayon + cfg.arene.largeur
  // (l'allié dans le cercle jusqu'au bout du compte : la réanimation commence, le fantôme s'efface)
  q.vaisseau = { ...q.vaisseau, x: zone.x - 40, y: zone.y, vx: 0, vy: 0 }
  pas(60 * (cfg.invasion.penalite + 0.5), { x: 0, y: 0 })
  const efface = etatDuPilote(q, 1).reveilA !== undefined && etatDuPilote(q, 1).fantome === undefined
  verifier(`à deux, abattu : un fantôme naît (${ne}), file à ${vit.toFixed(0)} (${F.vitesse}), n’est pas en vol (${pasEnVol}), le cercle ne bouge pas (${zoneFixe}) ; il prend le cristal (${pris}), pas l’aimant (${aimantLaisse}) ; la tempête le retient à ${Math.round(r)} (${cfg.arene.rayon}–${cfg.arene.rayon + cfg.arene.largeur}) ; la réanimation commencée, il s’efface (${efface})`,
    ne && Math.abs(vit - F.vitesse) < 3 && pasEnVol && zoneFixe && pris && aimantLaisse && retenu && efface)
}

// LES VIES (Keko, 22/11 : « 5 vies au départ ; à chaque résurrection, on en consomme une ; épuisées, c'est game over » ;
// à plusieurs, « il faut qu'un allié passe 10 secondes dans le cercle pour ressusciter son allié »)
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const abattre = (w: ReturnType<typeof nouveauMonde>): void => {
    w.coque = 0
    w.phase = 'perdu'
    w.invasion.retourA = w.t + cfg.invasion.penalite
  }
  // (seul : le retour prend une vie ; sans vie, abattu, c'est la fin)
  const w = nouveauMonde(cfg, 3)
  w.invasion.prochainA = 1e9
  abattre(w)
  for (let i = 0; i < 60 * (cfg.invasion.penalite + cfg.invasion.retour.charge + 0.5); i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const apres1 = w.invasion.vies
  // (LA MOITIÉ DU BLINDAGE AU RETOUR — Keko, 10/12 : « la réanimation à 50 % »)
  verifier(`revenu, la moitié du blindage : ${w.coque} / ${cfg.coque}`, w.phase === 'vol' && w.coque === Math.round(cfg.coque * 0.5))
  w.invasion.vies = 0
  abattre(w)
  const evs: string[] = []
  for (let i = 0; i < 60; i++) for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) evs.push(e.type)
  verifier(`seul : ${cfg.invasion.vies} vies au départ, un retour en prend une (${apres1}) ; abattu sans vie, la partie est finie (${evs.join(', ')})`, cfg.invasion.vies === 5 && apres1 === 4 && w.phase === 'perdu' && w.invasion.finie && evs.join() === 'fin')
  // (SEUL AUSSI, LA RECHARGE D'UNE VIE — Keko, 10/12 : en vol à zéro vie, la jauge court et rend une vie)
  const z = nouveauMonde(cfg, 4)
  z.invasion.prochainA = 1e9
  z.invasion.vies = 0
  const evz: string[] = []
  const pasZ = Math.ceil(60 * (cfg.invasion.recharge.premiere + 0.5))
  for (let i = 0; i < pasZ; i++) for (const e of avancerLeMonde(cfg, z, 1 / 60, { x: 0, y: 0 }).evenements) evz.push(e.type)
  verifier(`seul, en vol à zéro vie : ${cfg.invasion.recharge.premiere} s plus tard, une vie rendue (${z.invasion.vies}, ${evz.filter((e) => e === 'vieRechargee').length} recharge)`, z.phase === 'vol' && z.invasion.vies === 1 && evz.filter((e) => e === 'vieRechargee').length === 1)
  // (à deux : le second abattu à 300 du premier ne revient pas ; le premier dans son cercle cinq secondes, puis dehors
  // cinq secondes, puis dedans : le compte s'est arrêté dehors et reprend où il était)
  const q = nouveauMonde(cfg, 4)
  q.invasion.prochainA = 1e9
  ajouterUnPilote(cfg, q, 300, 0)
  q.equipage!.pilotes[1].morsures.push({ x: 300, y: 0, degats: 1e6 })
  const pas = (n: number, d0: { x: number; y: number }): void => {
    for (let i = 0; i < n; i++) avancerLEquipage([cfg, cfg], q, 1 / 60, [d0, { x: 0, y: 0 }], undefined, false)
  }
  pas(60 * 12, { x: 0, y: 0 })
  const seul12 = etatDuPilote(q, 1).phase
  const reste = (): number => etatDuPilote(q, 1).retourA - q.t
  const avant = reste()
  // (le premier posé dans le cercle — sans élan, au point de retour)
  const o = etatDuPilote(q, 1).vaisseau
  q.vaisseau = { ...q.vaisseau, x: o.x - 40, y: o.y, vx: 0, vy: 0 }
  pas(60 * 5, { x: 0, y: 0 })
  const dedans5 = reste()
  q.vaisseau = { ...q.vaisseau, x: o.x - 600, y: o.y, vx: 0, vy: 0 }
  pas(60 * 5, { x: 0, y: 0 })
  const dehors5 = reste()
  q.vaisseau = { ...q.vaisseau, x: o.x - 40, y: o.y, vx: 0, vy: 0 }
  pas(60 * (5.5 + cfg.invasion.retour.charge), { x: 0, y: 0 })
  verifier(`à deux, seul dans son cercle rien ne court (${seul12}, ${avant.toFixed(4)} s, pile la pénalité : un pas de trop affichait 11) ; un allié dedans 5 s : ${dedans5.toFixed(1)} s ; dehors 5 s, le compte tient : ${dehors5.toFixed(1)} s ; dedans encore, il revient (${etatDuPilote(q, 1).phase}, ${q.invasion.vies} vies)`, seul12 === 'perdu' && Math.abs(avant - cfg.invasion.penalite) < 1e-6 && Math.abs(dedans5 - 5) < 0.1 && Math.abs(dehors5 - 5) < 0.1 && etatDuPilote(q, 1).phase === 'vol' && q.invasion.vies === cfg.invasion.vies - 1)
  // (sans vie, l'allié a beau être dedans : il ne revient pas ; puis le premier abattu aussi : la partie est finie)
  q.invasion.vies = 0
  q.equipage!.pilotes[1].intouchableJusque = -1
  q.equipage!.pilotes[1].renaitJusque = -100
  q.equipage!.pilotes[1].morsures.push({ x: o.x, y: o.y, degats: 1e6 })
  pas(60 * 12, { x: 0, y: 0 })
  const sansVie = etatDuPilote(q, 1).phase
  abattre(q)
  const fins: string[] = []
  for (let i = 0; i < 30; i++) for (const e of avancerLEquipage([cfg, cfg], q, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false).evenements.flat()) if (e.type === 'fin') fins.push(e.type)
  verifier(`à deux sans vie, l’allié dans le cercle ne relève personne (${sansVie}) ; tous abattus, la partie est finie (${fins.length} fin)`, sansVie === 'perdu' && q.invasion.finie && fins.length === 1)
  // (TOUS ABATTUS AVEC DES VIES : PLUS LA FIN — Keko, 06/12 : « on lance l'auto-résurrection du joueur qui est mort en
  // premier, celui qui attend depuis le plus longtemps » : le second tombe, une seconde après le premier ; personne ne vole,
  // la partie continue ; le second, tombé le premier, se relève seul au bout de son compte et de sa réanimation, une vie
  // en moins ; le premier attend toujours — c'est au relevé de venir le chercher)
  const r = nouveauMonde(cfg, 6)
  r.invasion.prochainA = 1e9
  ajouterUnPilote(cfg, r, 50, 0)
  r.equipage!.pilotes[1].morsures.push({ x: 50, y: 0, degats: 1e6 })
  const pasR = (sec: number): void => {
    for (let i = 0; i < sec * 60; i++) avancerLEquipage([cfg, cfg], r, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  }
  pasR(1)
  abattre(r)
  pasR(0.5)
  const finieTot = r.invasion.finie
  pasR(cfg.invasion.penalite + cfg.invasion.retour.charge + 0.5)
  verifier(`à deux, tous abattus avec des vies : la partie continue (${!finieTot && !r.invasion.finie}) ; le premier tombé se relève seul (${etatDuPilote(r, 1).phase}), une vie en moins (${r.invasion.vies}) ; l'autre attend (${etatDuPilote(r, 0).phase})`,
    !finieTot && !r.invasion.finie && etatDuPilote(r, 1).phase === 'vol' && r.invasion.vies === cfg.invasion.vies - 1 && etatDuPilote(r, 0).phase === 'perdu')
}

// LES PLAQUES TOMBENT DES INSECTES (Keko, 23/11 : « faire dropper les plaques par les ennemis au lieu des astéroïdes » ;
// avant, 22/11, des roches) : d'autant plus souvent que l'insecte est dur ; la Récupération multiplie la chance ; les
// roches n'en lâchent plus
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [], plaques: 3 }
  const insecte = (id: number, sorte?: 'moucheron' | 'cornu' | 'cuirassier'): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 300, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, ...(sorte === undefined ? {} : { sorte }) } as Ennemi)
  const [mouche, ordinaire, cornu, cuirasse] = [chanceDePlaque(cfg, insecte(1, 'moucheron')), chanceDePlaque(cfg, insecte(1)), chanceDePlaque(cfg, insecte(1, 'cornu')), chanceDePlaque(cfg, insecte(1, 'cuirassier'))]
  const deux = chanceDePlaque({ ...cfg, recuperation: 1.25 }, insecte(1, 'cornu'))
  // (… À LA RACINE DE SA VIE ; un morceau de scindeur, rien — Keko, 14/12)
  const racine = Math.abs(cuirasse - cfg.invasion.plaque * Math.sqrt(cfg.invasion.cuirassier.vie)) < 1e-12
  const morceau = chanceDePlaque(cfg, { ...insecte(1), sorte: 'scindeur', scission: 1 } as Ennemi)
  const entier = chanceDePlaque(cfg, { ...insecte(1), sorte: 'scindeur' } as Ennemi)
  const pc = (x: number): string => (x * 100).toFixed(1)
  verifier(`la chance d'une plaque grandit avec la dureté de l'insecte : moucheron ${pc(mouche)} %, insecte ${pc(ordinaire)} %, cornu ${pc(cornu)} %, cuirassier ${pc(cuirasse)} % ; la Récupération la multiplie (+25 % : ${pc(deux)} %) ; à la racine de la vie (${racine}) ; un scindeur entier ${pc(entier)} %, un morceau ${pc(morceau)} %`, mouche < ordinaire && ordinaire < cornu && cornu < cuirasse && Math.abs(deux - cornu * 1.25) < 1e-9 && racine && entier > 0 && morceau === 0)
  // (deux mille cornus abattus : autant de plaques que la chance le dit ; sans plaques au vaisseau, aucune ; deux mille
  // roches : aucune)
  const roche = (id: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 300, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, asteroide: { rayon: 46, pvMax: 1000, graine: id, angle0: 0, vitesseAngulaire: 0 } } as Ennemi)
  const plaquesDe = (conf: ConfigVaisseau, e: Ennemi): number => {
    const w = nouveauMonde(conf, 3)
    w.ennemis.push(e)
    avancerLeMonde(conf, w, 1 / 60, { x: 0, y: 0 })
    return w.pepites.filter((p) => p.plaque === true).length
  }
  let tombees = 0
  let sansPlaques = 0
  let desRoches = 0
  for (let id = 1000; id < 3000; id++) {
    tombees += plaquesDe(cfg, insecte(id, 'cornu'))
    sansPlaques += plaquesDe({ ...cfg, plaques: 0 }, insecte(id, 'cornu'))
    desRoches += plaquesDe(cfg, roche(id))
  }
  verifier(`2 000 cornus : ${tombees} plaques tombées (${Math.round(cornu * 2000)} attendues) ; sans plaques au vaisseau, ${sansPlaques} ; 2 000 grosses roches, ${desRoches}`, Math.abs(tombees - cornu * 2000) < Math.max(8, cornu * 2000 * 0.4) && sansPlaques === 0 && desRoches === 0)
  // (ramassée : la dernière plaque cassée revient ; rien ne manque, elle reste là)
  const w = nouveauMonde(cfg, 4)
  w.plaques = [false, false, true]
  w.pepites.push({ id: 900, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, plaque: true })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const prise = w.plaques.join()
  const xp = w.invasion.xp
  w.pepites.push({ id: 901, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, plaque: true })
  w.plaques = [true, true, true]
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`une plaque ramassée restaure la dernière cassée (${prise}), sans expérience (${xp}) ; plaques pleines, elle reste là (${w.pepites.filter((p) => p.plaque === true).length})`, prise === 'false,true,true' && xp === 0 && w.pepites.some((p) => p.plaque === true))
  // (… ET ELLE S'ÉVANOUIT, faute d'être prise — Keko, 02/12, voir `invasion.plaqueTient`)
  {
    const PT = cfg.invasion.plaqueTient
    const e = nouveauMonde(cfg, 6)
    e.plaques = [true, true, true]
    e.pepites.push({ id: 902, x: 40, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, plaque: true, neeA: e.t })
    let avant = 0
    while (e.t < PT.vie - 0.1) avancerLeMonde(cfg, e, 1 / 60, { x: 0, y: 0 }), (avant = e.pepites.filter((p) => p.plaque === true).length)
    let evanouie = false
    for (let i = 0; i < 30; i++) evanouie = avancerLeMonde(cfg, e, 1 / 60, { x: 0, y: 0 }).evenements.some((x) => x.type === 'plaqueEvanouie') || evanouie
    verifier(`une plaque tombée tient ${PT.vie} s (encore là juste avant : ${avant}), puis s'évanouit (${evanouie}, ${e.pepites.filter((p) => p.plaque === true).length} restante)`, avant === 1 && evanouie && !e.pepites.some((p) => p.plaque === true))
  }
  // (sans plus de réparation : dix minutes, les plaques cassées le restent)
  const r = nouveauMonde(cfg, 5)
  r.plaques = [false, false, false]
  for (let i = 0; i < 60 * 30; i++) avancerLeMonde(cfg, r, 1 / 60, { x: 0, y: 0 })
  verifier(`sans roche, les plaques ne reviennent pas avec le temps (${r.plaques.join()})`, r.plaques.every((x) => !x))
}

// LE SOIN (Keko, 22/11 : « une petite chance, un peu comme l'aimant, de looter un truc qui soigne du blindage, comme une
// potion de soin »)
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const insecte = (id: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 400, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  let soins = 0
  const N = 10000
  for (let id = 5000; id < 5000 + N; id++) {
    const w = nouveauMonde(cfg, 3)
    w.ennemis.push(insecte(id))
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    soins += w.pepites.filter((p) => p.soin === true).length
  }
  verifier(`${N} insectes abattus : ${soins} soins (${Math.round(N * cfg.invasion.soin.chance)} attendus, ${Math.round(cfg.invasion.soin.chance * 1000) / 10} %)`, Math.abs(soins - N * cfg.invasion.soin.chance) < Math.max(6, N * cfg.invasion.soin.chance * 0.4) && cfg.invasion.soin.chance < cfg.invasion.aimant)
  // (ramassé blessé : un quart du blindage revient, pas plus que le plein ; sans blessure, il reste ; l'aimant ne l'attire pas)
  const w = nouveauMonde(cfg, 4)
  w.coque = cfg.coque * 0.5
  w.pepites.push({ id: 900, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const apres = w.coque / cfg.coque
  w.coque = cfg.coque * 0.95
  w.pepites.push({ id: 901, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const plafond = w.coque / cfg.coque
  w.pepites.push({ id: 902, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const reste = w.pepites.filter((p) => p.soin === true).length
  verifier(`un soin ramassé à 50 % : ${Math.round(apres * 100)} % ; à 95 % : ${Math.round(plafond * 100)} % (le plein) ; plein, il reste là (${reste})`, Math.abs(apres - 0.75) < 1e-9 && plafond === 1 && reste === 1)
  // (L'AIMANT NE L'ATTIRE PAS — Keko, 22/11 : « je veux pas que les soins soient attirés par l'aimant, ni le surblindage » :
  // à portée d'aimant mais pas dessus, blessé, il ne bouge pas ; une plaque non plus)
  // (… hors de leur prise, mais dans l'aimant — Keko, 03/12 : leur prise s'est élargie, voir `forage.margeDesObjets`)
  const loin = cfg.rayon + cfg.forage.margeDesObjets + 4
  const a = nouveauMonde(cfg, 7)
  a.coque = cfg.coque * 0.5
  a.plaques = [false, true, true]
  a.pepites.push({ id: 904, x: loin, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
  a.pepites.push({ id: 905, x: -loin, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, plaque: true })
  // (… ni l'aimant lui-même — Keko, 22/11 : « je veux pas que l'aimant soit lui-même aimanté non plus »)
  a.pepites.push({ id: 906, x: 0, y: loin, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, aimant: true })
  for (let i = 0; i < 60 * 3; i++) avancerLeMonde(cfg, a, 1 / 60, { x: 0, y: 0 })
  const immobiles = a.pepites.filter((p) => (p.soin === true && p.x === loin) || (p.plaque === true && p.x === -loin) || (p.aimant === true && p.y === loin)).length
  verifier(`à ${loin} (portée d'aimant ${cfg.forage.aimant}), le soin, la plaque et l'aimant ne viennent pas : ${immobiles} / 3 immobiles, blindage ${Math.round((a.coque / cfg.coque) * 100)} %`, loin < cfg.forage.aimant && immobiles === 3 && a.coque === cfg.coque * 0.5 && a.plaques[0] === false)
  // (… MAIS ILS SE PRENNENT SANS ÊTRE PILE DESSUS — Keko, 23/11 : « parfois je le touche, mais si je suis pas exactement
  // dessus, je le ramasse pas » : à la coque plus 8, il le prend ; à la coque plus 10, non)
  // (… ET FRÔLÉS — Keko, 24/11 : « parfois je les frôle et ça ne les ramasse pas » : à la coque plus 15, pris ; plus 18, non)
  const prisA = (ecart: number): boolean => {
    const b = nouveauMonde(cfg, 8)
    b.coque = cfg.coque * 0.5
    b.pepites.push({ id: 907, x: cfg.rayon + ecart, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
    avancerLeMonde(cfg, b, 1 / 60, { x: 0, y: 0 })
    return !b.pepites.some((p) => p.soin === true)
  }
  // (… D'UN PEU PLUS LOIN — Keko, 03/12 : « il faut vraiment passer pile poil au-dessus » : la coque plus `margeDesObjets`, 26)
  const mo = cfg.forage.margeDesObjets
  verifier(`un soin à la coque + ${mo - 1} est pris (${prisA(mo - 1)}), à la coque + ${mo + 2} non (${!prisA(mo + 2)})`, mo >= 26 && prisA(mo - 1) && !prisA(mo + 2))
  // (à deux : le second blessé, le premier plein et posé dessus — il le laisse ; le second passe dessus, il le prend)
  const q = nouveauMonde(cfg, 6)
  ajouterUnPilote(cfg, q, 40, 0)
  q.equipage!.pilotes[1].coque = cfg.coque * 0.5
  q.pepites.push({ id: 903, x: 0, y: 0, vx: 0, vy: 0, graine: 1, minerai: 'fer', valeur: 0, soin: true })
  for (let i = 0; i < 60; i++) avancerLEquipage([cfg, cfg], q, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  const laisse = q.pepites.some((p) => p.soin === true) && q.coque === cfg.coque
  q.pepites.find((p) => p.soin === true)!.x = 40
  for (let i = 0; i < 60; i++) avancerLEquipage([cfg, cfg], q, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  verifier(`à deux, le soin sous le premier (plein) reste là (${laisse}) ; sous le second, blessé, il le prend : ${Math.round((etatDuPilote(q, 1).coque / cfg.coque) * 100)} %`, laisse && etatDuPilote(q, 1).coque > cfg.coque * 0.5 && q.coque === cfg.coque && !q.pepites.some((p) => p.soin === true))
}

// LA RÉCOMPENSE DE FIN (Keko, 22/11 : « à un niveau 100 où on a fait pas mal de choses, plusieurs milliers » ; le coup
// fatal au pilote qui le porte ; les mini-boss et les boss à l'équipe ; plus de prime : une partie vide ne vaut que son
// niveau 1 — « on n'a pas envie que les joueurs créent des parties et les arrêtent à l'infini pour gagner la prime »)
// (DIVISÉE PAR VINGT le 11/12 — Keko, l'option A, le gain de Spell Brigade : les bornes aussi)
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, armes: [] }
  const rien = recompenseDeFin(cfg, 1, tableauVide(), { miniBoss: 0, boss: 0 })
  // (une partie de niveau 100 bien remplie : 6 000 insectes, un sur six cornu, un sur trente cuirassier, 150 roches, 4 mini-boss, 1 boss) (… les grands relevés — Keko, 14/12 : 600 → 800 au plus)
  const pts = 6000 * (0.5 * 2 + 0.3 * 1) + 1000 * 5 + 200 * 15
  const gros = recompenseDeFin(cfg, 100, { insectes: 7200, points: pts, roches: 150, pointsDeRoches: 150 * 6 }, { miniBoss: 4, boss: 1 })
  const dix = recompenseDeFin(cfg, 10, { insectes: 250, points: 450, roches: 6, pointsDeRoches: 30 }, { miniBoss: 0, boss: 0 })
  verifier(`la récompense : niveau 1 sans rien, ${rien.total} ; niveau 10 ordinaire, ${dix.total} ; niveau 100 bien rempli, ${gros.total} (${gros.lignes.map((l) => `${l.quoi} ${l.credits}`).join(', ')})`, rien.total === 1 && rien.lignes.every((l) => l.quoi !== ('base' as string)) && dix.total > 7 && dix.total < 30 && gros.total > 150 && gros.total < 800)
  // (le coup fatal : à deux, une roche et un insecte abattus au tour du second sont à lui ; un grand, à l'équipe)
  const w = nouveauMonde(cfg, 3)
  ajouterUnPilote(cfg, w, 60, 0)
  const insecte = (id: number, x: number, extra: Partial<Ennemi> = {}): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, ...extra })
  w.ennemis.push(insecte(700, 400, { sorte: 'cornu' }), insecte(701, 420, { asteroide: { rayon: 20, pvMax: 100, graine: 1, angle0: 0, vitesseAngulaire: 0 } }), insecte(702, 440, { grand: true }))
  avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  const t0 = w.tableau
  verifier(`le tableau compte au tour de celui qui abat (le premier : ${t0.insectes} insecte, ${t0.points} points, ${t0.roches} roche, ${t0.pointsDeRoches} points) ; le grand à l'équipe (${w.invasion.miniBoss} mini-boss) ; le second, rien (${etatDuPilote(w, 1).tableau.insectes})`, t0.insectes === 1 && t0.points === 5 && t0.roches === 1 && t0.pointsDeRoches === 5 && w.invasion.miniBoss === 1 && etatDuPilote(w, 1).tableau.insectes === 0)
}

// LES CARTES SPÉCIALES DANS LA RÈGLE (Keko, 22/11) : tout autour, en gerbe, perforant, ricochet, incendiaire, éclats
{
  const cfgDe = (a: Partial<Arme>): ConfigVaisseau => ({ ...VAISSEAU, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, coque: 1e9, arcDeTir: 0.87, armes: [{ id: 'laser', cadence: 1, degats: 10, portee: 200, vitesse: 300, vie: 1, dispersion: 0, guide: false, ...a } as Arme] })
  const insecte = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 100, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  const jouer = (cf: ConfigVaisseau, ennemis: Ennemi[], s: number): ReturnType<typeof nouveauMonde> => {
    const w = nouveauMonde(cf, 2)
    w.invasion.prochainA = 1e9
    w.vaisseau = { ...w.vaisseau, cap: 0 }
    w.ennemis.push(...ennemis)
    for (let i = 0; i < 60 * s; i++) avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
    return w
  }
  // (derrière le nez : l'arme ordinaire ne tire pas ; tout autour, si)
  const derriere = jouer(cfgDe({}), [insecte(1, -80, 0)], 0.5).ennemis[0].pv
  const autour = jouer(cfgDe({ tousSens: true }), [insecte(1, -80, 0)], 0.5).ennemis[0].pv
  // (en gerbe : deux obus à chaque tir)
  const wg = nouveauMonde(cfgDe({ gerbe: { nombre: 2, ecart: 0.1 } }), 2)
  wg.vaisseau = { ...wg.vaisseau, cap: 0 }
  wg.ennemis.push(insecte(1, 150, 0))
  avancerLeMonde(cfgDe({ gerbe: { nombre: 2, ecart: 0.1 } }), wg, 1 / 60, { x: 0, y: 0 })
  // (perforant : deux insectes en ligne, touchés tous deux d'un seul tir)
  const wp = jouer(cfgDe({ perforant: true, infaillible: true, cadence: 99 }), [insecte(1, 60, 0), insecte(2, 110, 0)], 0.6)
  // (ricochet : trois insectes, un tir les touche tous — le troisième plus près du point d'impact sur le deuxième que le premier)
  const wr = jouer(cfgDe({ ricochet: { rebonds: 2, portee: 80, part: 0.7 }, infaillible: true, cadence: 99 }), [insecte(1, 60, 0), insecte(2, 60, 40), insecte(3, 60, 62)], 0.8)
  // (… ET IL PEUT REVENIR — Keko, 23/11 : « retoucher une cible déjà touchée, du moment qu'elle est différente de la
  // précédente » : deux insectes, le tir va de l'un à l'autre puis revient sur le premier — 10, 7, puis 4,9)
  const wr2 = jouer(cfgDe({ ricochet: { rebonds: 2, portee: 80, part: 0.7 }, infaillible: true, cadence: 99 }), [insecte(1, 60, 0), insecte(2, 60, 40)], 1)
  const [p1, p2] = wr2.ennemis.map((e) => 100 - e.pv)
  verifier(`le ricochet revient sur un insecte déjà touché : le premier perd ${p1.toFixed(1)} (14,9 : 10 puis 4,9 au retour), le second ${p2.toFixed(1)} (7)`, Math.abs(p1 - 14.9) < 0.01 && Math.abs(p2 - 7) < 0.01)
  // (incendiaire : touché, il brûle et perd encore après)
  const wi = jouer(cfgDe({ incendiaire: { duree: 3, dps: 10 }, infaillible: true, cadence: 99 }), [insecte(1, 150, 0)], 2)
  verifier(`les spéciales dans la règle : derrière le nez, rien (${derriere}) / tout autour, touché (${autour}) ; en gerbe, ${wg.obus.length} obus d'un tir ; perforant, ${wp.ennemis.map((e) => e.pv).join(' et ')} ; ricochet, ${wr.ennemis.map((e) => Math.round(e.pv)).join(', ')} ; incendiaire, ${Math.round(wi.ennemis[0].pv)} (90 sans le feu)`, derriere === 100 && autour < 100 && wg.obus.length === 2 && wp.ennemis.every((e) => e.pv === 90) && wr.ennemis.every((e) => e.pv < 100) && wi.ennemis[0].pv < 80)
  // (éclats : un missile qui explose en projette six)
  const cf = cfgDe({ id: 'minimissile', zone: { rayon: 18 }, fragments: { nombre: 6, degats: 3, vitesse: 160, vie: 0.25 }, cadence: 99, vitesse: 200 })
  const wf = nouveauMonde(cf, 2)
  wf.vaisseau = { ...wf.vaisseau, cap: 0 }
  wf.ennemis.push(insecte(1, 50, 0))
  let eclats = 0
  for (let i = 0; i < 30; i++) {
    avancerLeMonde(cf, wf, 1 / 60, { x: 0, y: 0 })
    eclats = Math.max(eclats, wf.obus.filter((o) => o.arme === 'mitraille').length)
  }
  verifier(`fragmentation : l'explosion projette ${eclats} éclats`, eclats === 6)
}

// LA LARVE EXPLOSIVE (Keko, 28/11 — voir `invasion.larve`) : elle approche plus près que le bord de sa zone, s'arrête,
// s'amorce, explose après son délai — le vaisseau resté dedans encaisse, celui qui est sorti non ; abattue, SON CADAVRE
// explose quand même, et elle lâche son butin ; elle ne mord jamais ; figée, son compte s'arrête
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, aimant: 0, soin: { ...VAISSEAU.invasion.soin, chance: 0 } }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const ex = cfg.invasion.larve.explosion
  const jouer = (fuit: boolean, tuer = false, figer = false) => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const larve: Ennemi = { id: 900, corps: { ...nouveauVaisseau(), x: 90, y: 0 }, pv: cfg.ennemi.pv * cfg.invasion.larve.vie, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'larve' }
    w.ennemis.push(larve)
    const coque0 = w.coque + w.bouclier
    let amorceeA = -1
    let amorceeDe = -1
    let exploseA = -1
    let touche = false
    let mordu = false
    for (let i = 0; i < 60 * 8 && exploseA < 0 && (w.ennemis.length > 0 || w.larvesMortes.length > 0); i++) {
      // (le joueur fuit dès qu'elle s'amorce ; sinon il ne bouge pas)
      if (amorceeA >= 0 && fuit) w.vaisseau = { ...w.vaisseau, x: w.vaisseau.x - 2, y: 0, vx: 0, vy: 0 }
      else w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      if (amorceeA >= 0 && tuer && i === amorceeA + 10) larve.pv = 0
      if (amorceeA >= 0 && figer && i === amorceeA + 10) larve.figeA = w.t + 1
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'larveAmorcee') (amorceeA = i), (amorceeDe = Math.hypot(larve.corps.x - w.vaisseau.x, larve.corps.y - w.vaisseau.y))
        if (ev.type === 'larveExplose') (exploseA = i), (touche = ev.touche)
      }
      if (amorceeA < 0 && w.coque + w.bouclier < coque0) mordu = true
    }
    return { w, amorceeA, amorceeDe, exploseA, touche, mordu, perdu: coque0 - (w.coque + w.bouclier), reste: w.ennemis.length }
  }
  const reste = jouer(false)
  verifier(`la larve explosive : elle s'amorce à ${reste.amorceeDe.toFixed(1)} du vaisseau — plus près que le bord de sa zone (${ex.rayon}) —, sans l'avoir mordu (${reste.mordu}) ; elle explose ${((reste.exploseA - reste.amorceeA) / 60).toFixed(2)} s plus tard (${ex.delai}) ; le vaisseau resté dedans est touché (${reste.touche}) et perd ${reste.perdu.toFixed(0)} ; elle n'est plus là (${reste.reste}), aucun cristal lâché (${reste.w.pepites.length})`, reste.amorceeA > 0 && reste.amorceeDe < ex.rayon * 0.8 && !reste.mordu && Math.abs((reste.exploseA - reste.amorceeA) / 60 - ex.delai) < 0.05 && reste.touche && reste.perdu > 0 && reste.reste === 0 && reste.w.pepites.length === 0)
  const fuite = jouer(true)
  verifier(`… le vaisseau qui sort de la zone pendant le délai n'est pas touché (${fuite.touche}, ${fuite.perdu} perdu)`, fuite.exploseA > 0 && !fuite.touche && fuite.perdu === 0)
  const tuee = jouer(false, true)
  verifier(`… abattue pendant son délai, son cadavre explose quand même, à l'heure déjà lancée (${((tuee.exploseA - tuee.amorceeA) / 60).toFixed(2)} s) : le vaisseau est touché (${tuee.touche}), et elle a lâché son butin (${tuee.w.pepites.length} cristal au sol, ${tuee.w.invasion.xp} d'expérience déjà ramassée)`, tuee.amorceeA > 0 && Math.abs((tuee.exploseA - tuee.amorceeA) / 60 - ex.delai) < 0.06 && tuee.touche && tuee.w.pepites.length + tuee.w.invasion.xp > 0)
  {
    // (abattue au loin, sans s'être amorcée : son cadavre s'amorce à sa mort et explose son délai plus tard, sans toucher)
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.ennemis.push({ id: 901, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 0, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'larve' })
    let amorcee = -1
    let explose = -1
    let touche = true
    let cadavres = 0
    for (let i = 0; i < 120 && explose < 0; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'larveAmorcee') amorcee = i
        if (ev.type === 'larveExplose') (explose = i), (touche = ev.touche)
      }
      cadavres = Math.max(cadavres, w.larvesMortes.length)
    }
    verifier(`… abattue à 200 du vaisseau : un cadavre (${cadavres}) s'amorce à sa mort et explose ${((explose - amorcee) / 60).toFixed(2)} s plus tard, sans toucher (${touche}) ; il n'en reste rien (${w.larvesMortes.length})`, cadavres === 1 && amorcee >= 0 && Math.abs((explose - amorcee) / 60 - ex.delai) < 0.06 && !touche && w.larvesMortes.length === 0)
  }
  {
    // (L'EXPLOSION BLESSE LES ENNEMIS : un insecte et une autre larve dans la zone du cadavre, un insecte au loin — le
    // premier meurt, la larve aussi et laisse son cadavre, qui explose à son tour ; celui du loin n'a rien)
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const bete = (id: number, x: number, pv: number, sorte?: 'larve'): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: 0 }, pv, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, ...(sorte === undefined ? {} : { sorte }) })
    w.ennemis.push(bete(910, 300, 0, 'larve'), bete(911, 310, cfg.ennemi.pv), bete(912, 290, cfg.ennemi.pv * cfg.invasion.larve.vie, 'larve'), bete(913, 700, cfg.ennemi.pv))
    let explosions = 0
    for (let i = 0; i < 60 * 2.2; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      w.ennemis.forEach((e) => (e.corps = { ...e.corps, x: e.id === 911 ? 310 : e.id === 912 ? 290 : e.id === 913 ? 700 : e.corps.x, y: 0, vx: 0, vy: 0 }))
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'larveExplose') explosions += 1
    }
    verifier(`… l'explosion blesse les ennemis : l'insecte dans la zone est mort (${!w.ennemis.some((e) => e.id === 911)}), l'autre larve aussi, et son cadavre a explosé à son tour (${explosions} explosions) ; l'insecte au loin est intact (${w.ennemis.find((e) => e.id === 913)?.pv === cfg.ennemi.pv})`, !w.ennemis.some((e) => e.id === 911) && !w.ennemis.some((e) => e.id === 912) && explosions === 2 && w.ennemis.find((e) => e.id === 913)?.pv === cfg.ennemi.pv)
  }
  {
    // (TROIS AU PLUS À LA FOIS : un flot fait tout de larves, pendant vingt secondes — jamais plus de trois, cadavres compris)
    const cl = { ...cfg, invasion: { ...cfg.invasion, premiere: 0, continu: { ...cfg.invasion.continu, actif: true, debut: 4, max: 4 }, larve: { ...cfg.invasion.larve, niveau: 0, plein: 0, minute: 0, palier: 0, part: 1 }, moucheron: { ...cfg.invasion.moucheron, part: 0 } } }
    const w = nouveauMonde(cl, 5)
    let plus = 0
    let autres = 0
    for (let i = 0; i < 60 * 20; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cl, w, 1 / 60, { x: 0, y: 0 })
      plus = Math.max(plus, w.ennemis.filter((e) => e.sorte === 'larve').length + w.larvesMortes.length)
      autres = Math.max(autres, w.ennemis.filter((e) => e.sorte === undefined).length)
    }
    verifier(`… trois larves au plus à la fois (${plus}, cadavres compris) ; au-delà, des petits naissent à leur place (${autres})`, plus === 3 && autres > 0)
  }
  const figee = jouer(false, false, true)
  verifier(`… figée une seconde pendant son délai, elle explose une seconde plus tard (${((figee.exploseA - figee.amorceeA) / 60).toFixed(2)} s)`, Math.abs((figee.exploseA - figee.amorceeA) / 60 - (ex.delai + 1)) < 0.08)
}

// LE CRACHEUR (Keko, 28/11 — voir `invasion.cracheur`) : il approche jusqu'à sa portée, s'y tient sans venir au contact,
// vise puis crache ; le crachat traverse un insecte placé entre eux sans le blesser, et touche le vaisseau immobile ; un
// vaisseau qui s'écarte d'un pas de côté pendant le vol l'évite
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const tr = cfg.invasion.cracheur.tir
  const jouer = (esquive: boolean) => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const cr: Ennemi = { id: 920, corps: { ...nouveauVaisseau(), x: 200, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'cracheur' }
    const ecran: Ennemi = { id: 921, corps: { ...nouveauVaisseau(), x: 30, y: 0 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(cr, ecran)
    const coque0 = w.coque + w.bouclier
    let crache = -1
    let auPlusPres = Infinity
    let vole = false
    // (jusqu'à 1,5 s après le premier crachat : le suivant vise là où le vaisseau s'est mis)
    for (let i = 0; i < 60 * 6 && (crache < 0 || i < crache + 90); i++) {
      // (le vaisseau ne bouge pas — sauf, à l'esquive, un pas de côté de 24 dès que le crachat part)
      w.vaisseau = { ...w.vaisseau, x: 0, y: esquive && crache >= 0 ? 24 : 0, vx: 0, vy: 0 }
      ecran.corps = { ...ecran.corps, x: 30, y: 0, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'cracheurCrache' && crache < 0) crache = i
      auPlusPres = Math.min(auPlusPres, Math.hypot(cr.corps.x, cr.corps.y))
      vole ||= w.tirs.some((t) => t.arme === 'crachat')
    }
    return { crache, auPlusPres, vole, perdu: coque0 - (w.coque + w.bouclier), ecran: 1e9 - ecran.pv }
  }
  const reste = jouer(false)
  const esquive = jouer(true)
  verifier(`le cracheur : il approche jusqu'à ${reste.auPlusPres.toFixed(0)} (portée ${tr.portee}, garde ${tr.garde}) sans venir au contact, crache à ${(reste.crache / 60).toFixed(1)} s ; son crachat traverse l'insecte entre eux (${reste.ecran} perdu) et touche le vaisseau immobile (${reste.perdu.toFixed(0)} perdu) ; un pas de côté de 24 l'évite (${esquive.perdu} perdu)`, reste.crache > 0 && reste.auPlusPres > tr.garde * 0.75 && reste.auPlusPres <= tr.portee && reste.vole && reste.ecran === 0 && reste.perdu > 0 && esquive.crache > 0 && esquive.perdu === 0)
}

// LE GIVRE RALENTIT LE RYTHME DES ATTAQUES (Keko, 30/11 — voir `givreDesAttaques`) : un cracheur sous givre à 0,5 met
// deux fois plus de temps entre deux crachats
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const ecart = (givre: boolean): number => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 935, corps: { ...nouveauVaisseau(), x: 80, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'cracheur' }
    w.ennemis.push(e)
    const t: number[] = []
    for (let i = 0; i < 60 * 30 && t.length < 2; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      if (givre) (e.geleA = 1e9), (e.ralenti = 0.5)
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'cracheurCrache') t.push(w.t)
    }
    return t.length < 2 ? -1 : t[1] - t[0]
  }
  const [sain, gele] = [ecart(false), ecart(true)]
  const attendu = cfg.invasion.cracheur.tir.cadence + cfg.invasion.cracheur.tir.charge
  verifier(`le givre ralentit les attaques : un cracheur crache toutes les ${sain.toFixed(2)} s (${attendu.toFixed(2)}), sous givre à 0,5 toutes les ${gele.toFixed(2)} s (${(2 * attendu).toFixed(2)})`, Math.abs(sain - attendu) < 0.05 && Math.abs(gele - 2 * attendu) < 0.1)
}

// LA SUPER CHARGE DU COLOSSE (Keko, 15/12 — voir `colosse.attaques.ruee` ; le bond mis de côté) : le vaisseau loin, il
// trace son couloir vers un point près de lui, pas dessus, et le parcourt sans s'élever ; le vaisseau immobile n'est pas
// percuté — le couloir s'arrête avant lui
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const R = cfg.invasion.colosse.attaques.ruee
  const w = nouveauMonde(cfg, 6)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const co: Ennemi = { id: 950, corps: { ...nouveauVaisseau(), x: 320, y: 0 }, pv: 1e12, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true, mordA: 1e9 }
  w.ennemis.push(co)
  const sortes: string[] = []
  let fin: { x: number; y: number } | null = null
  let enLAirVu = false
  const coque0 = w.coque + w.bouclier
  for (let i = 0; i < 60 * 6 && fin === null; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    const court = co.attaque?.sorte === 'ruee' && co.attaque.phase === 'agit'
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'colossePrepare') sortes.push(ev.sorte)
    if (enLAir(co)) enLAirVu = true
    if (court && co.attaque?.phase === 'repos') fin = { x: co.corps.x, y: co.corps.y }
  }
  const d = fin === null ? -1 : Math.hypot(fin.x, fin.y)
  verifier(`la super charge du colosse : loin (320), il la lance (${sortes[0]}), sans s'élever (${!enLAirVu}), et s'arrête à ${d.toFixed(0)} du vaisseau (${R.pres} à ${R.ecart}) ; immobile, le vaisseau n'est pas percuté (${coque0 - (w.coque + w.bouclier)} perdu)`, sortes[0] === 'ruee' && !enLAirVu && d >= R.pres - 2 && d <= R.ecart + 2 && coque0 === w.coque + w.bouclier)
  // (… et celui qui passe sur son couloir pendant la course est percuté)
  const w2 = nouveauMonde(cfg, 6)
  w2.invasion.prochainA = 1e9
  w2.prochainColosseA = 1e9
  w2.prochaineAverseA = 1e9
  const co2: Ennemi = { ...co, id: 951, corps: { ...nouveauVaisseau(), x: 320, y: 0 }, attaque: undefined, attaqueA: undefined, mouvementA: undefined }
  w2.ennemis.push(co2)
  const c0 = w2.coque + w2.bouclier
  let percute = false
  for (let i = 0; i < 60 * 6 && !percute; i++) {
    const at = co2.attaque
    // (le vaisseau se pose sur le couloir dès que la course part, au milieu)
    const surLeCouloir = at?.sorte === 'ruee' && at.phase === 'agit' && at.longueur !== undefined
    w2.vaisseau = surLeCouloir ? { ...w2.vaisseau, x: at.x0 + at.dx * at.longueur! * 0.6, y: at.y0 + at.dy * at.longueur! * 0.6, vx: 0, vy: 0 } : { ...w2.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    if (w2.coque + w2.bouclier < c0) percute = true
  }
  verifier(`… le vaisseau posé sur son couloir pendant la course est percuté (${percute})`, percute)
}

// À PLUSIEURS (Keko, 12/12 : « un cd de 15 s pour la téléportation et le bond ; en multi, le mini-boss cible le joueur le
// plus loin avec ça pour changer le focus ; vérifie que le boss change régulièrement de cible parmi les joueurs à portée ») :
// le colosse, près du premier, lance sa super charge vers le second, loin, et le garde pour cible ; pas d'autre avant sa
// recharge ; le Léviathan passe d'un pilote à l'autre
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const R = cfg.invasion.colosse.attaques.ruee
  const w = nouveauMonde(cfg, 7)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  ajouterUnPilote(cfg, w, 420, 0)
  const co: Ennemi = { id: 960, corps: { ...nouveauVaisseau(), x: -60, y: 0 }, pv: 1e12, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true }
  w.ennemis.push(co)
  const ruees: { t: number; x: number; y: number }[] = []
  for (let i = 0; i < 60 * (R.recharge - 1); i++) {
    const court = co.attaque?.sorte === 'ruee' && co.attaque.phase === 'agit'
    avancerLEquipage([cfg, cfg], w, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
    if (court && co.attaque?.phase === 'repos') ruees.push({ t: w.t, x: co.corps.x, y: co.corps.y })
  }
  const d2 = ruees.length === 0 ? -1 : Math.hypot(ruees[0].x - 420, ruees[0].y)
  verifier(`à plusieurs, la super charge du colosse va vers le plus loin (arrivé à ${d2.toFixed(0)} du second pilote) et le garde pour cible (${co.focus}) ; une seule en ${R.recharge - 1} s, sa recharge est de ${R.recharge} s (${ruees.length})`, ruees.length === 1 && d2 >= R.pres - 2 && d2 <= R.ecart + 2 && co.focus === 1)
  // (le Léviathan, entre deux pilotes à portée)
  const w2 = nouveauMonde(cfg, 8)
  w2.invasion.prochainA = 1e9
  w2.prochainColosseA = 1e9
  w2.prochaineAverseA = 1e9
  ajouterUnPilote(cfg, w2, 120, 0)
  faireNaitreLeSerpent(cfg, w2, [])
  const vus = new Set<number>()
  let changements = 0
  let avant = -1
  // (… L'ÉTREINTE TOURNE TANT QU'UN PILOTE EST DANS L'ANNEAU — Keko, 16/12 : immobiles, ils y restent ; on regarde 80 s)
  // (… L'ANNEAU FERMÉ NE FINIT QU'ANNEAU VULNÉRABLE CASSÉ — Keko, 17/12 : on le casse)
  for (let i = 0; i < 60 * 80; i++) {
    const at2 = w2.ennemis.find((e) => e.id === w2.serpent?.ids[0])?.attaque
    if (at2?.sorte === 'etreinte' && at2.ferme === true) {
      const q = w2.ennemis.find((e) => e.id === at2.anneau)
      if (q !== undefined) q.pv = 0
    }
    avancerLEquipage([cfg, cfg], w2, 1 / 60, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
    const k = w2.serpent?.cible?.k
    if (k !== undefined) vus.add(k)
    if (k !== undefined && k !== avant) (changements += avant >= 0 ? 1 : 0), (avant = k)
  }
  verifier(`… le Léviathan change de cible : ${[...vus].join(' et ')} visés, ${changements} changements en 80 s (toutes les ${cfg.invasion.serpent.cible.tenue} s, entre deux attaques)`, vus.size === 2 && changements >= 3)
}

// LE CRACHEUR LOURD (Keko, 28/11 — voir `invasion.cracheurLourd`) : trois crachats à la fois, en éventail, celui du
// milieu sur le vaisseau
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  w.ennemis.push({ id: 930, corps: { ...nouveauVaisseau(), x: 220, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'cracheurLourd' })
  let caps: number[] = []
  for (let i = 0; i < 60 * 8 && caps.length === 0; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'cracheurCrache') caps = w.tirs.filter((t) => t.arme === 'crachat').map((t) => Math.atan2(t.vy, t.vx))
  }
  const vers = caps.length === 3 ? Math.atan2(-w.ennemis[0].corps.y, -w.ennemis[0].corps.x) : 0
  const ecarts = caps.map((a) => Math.atan2(Math.sin(a - vers), Math.cos(a - vers))).sort((a, b) => a - b)
  verifier(`le cracheur lourd crache ${caps.length} projectiles à la fois, en éventail autour du vaisseau (${ecarts.map((x) => x.toFixed(2)).join(' / ')} rad)`, caps.length === 3 && Math.abs(ecarts[1]) < 0.15 && Math.abs(ecarts[0] + 0.32) < 0.15 && Math.abs(ecarts[2] - 0.32) < 0.15)
}

// LE COLOSSE, LE PREMIER MINI-BOSS (Keko, 28/11 — voir `invasion.colosse`) : il naît à son heure, seul ; un grand ; le
// givre ne le ralentit pas mais remplit sa jauge (une fois par quart de seconde au plus), le gel la remplit davantage ;
// pleine, il est étourdi trois secondes et elle repart de zéro ; étourdi, rien ne la remplit
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, colosse: { ...VAISSEAU.invasion.colosse, premier: 1, tous: 2, apparait: 0, tousNiveaux: 0, seulEnEvenement: false } }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const st = cfg.invasion.colosse.stagger
  const w = nouveauMonde(cfg, 5)
  w.invasion.prochainA = 1e9
  let nes = 0
  for (let i = 0; i < 60 * 5; i++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'ennemiApparait') nes += 1
  }
  const co = w.ennemis.find((e) => e.sorte === 'colosse')
  verifier(`le colosse naît à son heure, un seul à la fois (${nes} né en 5 s, toutes les 2 s), et c'est un grand (${co?.grand})`, nes === 1 && co?.grand === true)
  // (les contrôles, par la règle : un tir de givre, puis des gels nets — une arme de givre et la carte Gel profond)
  const gw = nouveauMonde(cfg, 5)
  gw.invasion.prochainA = 1e9
  gw.prochainColosseA = 1e9
  const cible: Ennemi = { id: 940, corps: { ...nouveauVaisseau(), x: 200 /* (pas plus loin : au-delà de 220, il lance sa super charge — voir `colosse.attaques.ruee`) */, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true, mordA: 1e9 }
  gw.ennemis.push(cible)
  const givre: Arme = { id: 'givre', cadence: 0.05, degats: 1, portee: 400, vitesse: 2000, vie: 1, dispersion: 0, guide: false, gel: { duree: 2, ralenti: 0.5 } } as Arme
  const cg = { ...cfg, armes: [givre] }
  const etapes: string[] = []
  let etourdiA = -1
  for (let i = 0; i < 60 * 12 && etourdiA < 0; i++) {
    gw.vaisseau = { ...gw.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    cible.corps = { ...cible.corps, x: 200, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cg, gw, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'stagger') etourdiA = gw.t
    if (i === 60) etapes.push(`à 1 s, jauge ${(cible.stagger ?? 0).toFixed(0)}, ralenti ${cible.ralenti ?? 1}`)
  }
  const rempliEn = etourdiA
  // (étourdi : la jauge est à zéro, il est figé ; un tir de givre ne la remplit pas)
  for (let i = 0; i < 30; i++) avancerLeMonde(cg, gw, 1 / 60, { x: 0, y: 0 })
  verifier(`… le givre ne le ralentit pas et remplit sa jauge, quatre fois par seconde au plus (${etapes.join(' ; ')}) ; pleine à ${rempliEn.toFixed(1)} s, il est étourdi ${st.duree} s (${(cible.figeA ?? 0) > gw.t}) et elle repart de zéro sans se remplir pendant ce temps (${cible.stagger})`, (cible.ralenti ?? 1) === 1 && rempliEn > 0 && Math.abs(rempliEn - (st.max / st.givre) * st.givrePas) < 1 && (cible.figeA ?? 0) > gw.t && (cible.stagger ?? 0) === 0)
  // (un gel net : il ne le fige pas, il remplit davantage qu'un coup de givre)
  const fw = nouveauMonde(cfg, 5)
  const f2: Ennemi = { ...cible, id: 941, stagger: 0, figeA: undefined, stunA: undefined, staggerA: undefined, staggerGivreA: undefined }
  fw.ennemis.push(f2)
  const gelNet: Arme = { ...givre, etourdissement: { duree: 1 } } as Arme
  verifier(`… le gel net remplit plus que le givre (${st.gel} contre ${st.givre}), l'étourdissement ${st.etourdi}`, st.gel > st.givre && st.etourdi > st.givre && gelNet.etourdissement?.duree === 1)
}

// LES ATTAQUES DU COLOSSE (Keko, 28/11 ; refait le 15/12 — voir `invasion.colosse.attaques`) : hors de la portée de son
// onde, il charge — deux courses — dans son couloir et percute le vaisseau qui y reste, pas celui qui en sort ; arrivé
// près de lui, il se concentre et son ONDE frappe autour de lui ; plus de salve
{
  // (une coque sans fond : ses morsures tueraient le vaisseau immobile avant la fin)
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e6, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, arene: { ...VAISSEAU.arene, active: false } }
  const A = cfg.invasion.colosse.attaques
  const jouer = (depart: number, duree: number, esquive = false, fuitLOnde = false) => {
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    const co: Ennemi = { id: 950, corps: { ...nouveauVaisseau(), x: depart, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true, mordA: 1e9, /* (il attaque tout de suite, sans poursuivre d'abord) */ attaqueA: 0 }
    w.ennemis.push(co)
    const coque0 = w.coque + w.bouclier
    const ev: Evenement[] = []
    let x0 = 0
    let xMin = Infinity
    let perduAvantOnde = -1
    let premiereFinie = -1
    let perduPremiere = -1
    let esquiveFaite = false
    const ondes: boolean[] = []
    for (let i = 0; i < 60 * duree; i++) {
      // (l'esquive : un pas de côté une fois le couloir figé — avant, il la suivrait)
      const at = co.attaque
      const fige = at?.sorte === 'charge' && ((at.phase === 'prepare' && w.t - at.depuis >= (at.prep ?? A.charge.prepare) - A.charge.verrou) || at.phase === 'agit')
      if (fige && premiereFinie < 0) esquiveFaite = true
      // (fuir l'onde : loin de lui dès qu'il se concentre)
      const fuit = fuitLOnde && at?.sorte === 'onde'
      w.vaisseau = { ...w.vaisseau, x: fuit ? co.corps.x - A.onde.rayon - 40 : 0, y: esquive && esquiveFaite ? 40 : 0, vx: 0, vy: 0 }
      for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        ev.push(e)
        if (e.type === 'colosseCharge') x0 = co.corps.x
        if (e.type === 'colossePrepare' && e.sorte === 'onde' && perduAvantOnde < 0) perduAvantOnde = coque0 - (w.coque + w.bouclier)
        if (e.type === 'colosseOnde') ondes.push(e.touche)
      }
      xMin = Math.min(xMin, co.corps.x)
      if (premiereFinie < 0 && x0 !== 0 && co.attaque?.phase !== 'agit') (premiereFinie = i), (perduPremiere = coque0 - (w.coque + w.bouclier))
    }
    return { ev, x0, xMin, ondes, perduAvantOnde, perduPremiere, perdu: coque0 - (w.coque + w.bouclier), sortes: ev.flatMap((e) => (e.type === 'colossePrepare' ? [e.sorte] : [])) }
  }
  const loin = jouer(140, 8)
  verifier(`le colosse hors de portée de son onde : ses attaques ${loin.sortes.join(', ')} (deux courses, puis l'onde) ; sa dernière course part de ${loin.x0.toFixed(0)} et le porte jusqu'à ${loin.xMin.toFixed(0)}, il percute le vaisseau (${loin.perduAvantOnde} perdu) ; son onde le frappe (${loin.ondes.join(', ')})`, loin.sortes.slice(0, 3).join() === 'charge,charge,onde' && loin.perduAvantOnde > 0 && loin.ondes[0] === true)
  const esquive = jouer(140, 5, true)
  verifier(`… le vaisseau qui sort du couloir une fois qu'il est figé n'est pas percuté par cette course (${esquive.perduPremiere} perdu)`, esquive.ev.some((e) => e.type === 'colosseCharge') && esquive.perduPremiere === 0)
  const pres = jouer(80, 4, false, true)
  verifier(`… près (80), il se concentre d'abord (${pres.sortes[0]}) ; le vaisseau qui sort du cercle (${A.onde.rayon}) n'est pas frappé (${pres.ondes.join(', ')})`, pres.sortes[0] === 'onde' && pres.ondes[0] === false)
  {
    // (UN VAISSEAU QUI FILE EN TRAVERS, à 45 : le couloir vise où il sera — il est percuté)
    const w = nouveauMonde(cfg, 5)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.ennemis.push({ id: 951, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, sorte: 'colosse', grand: true, mordA: 1e9 })
    const coque0 = w.coque + w.bouclier
    let charges = 0
    for (let i = 0; i < 60 * 5 && charges === 0; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: -60 + 45 * w.t, vx: 0, vy: 45 }
      for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'colosseCharge') charges += 1
    }
    for (let i = 0; i < 60 * 1.2; i++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: -60 + 45 * w.t, vx: 0, vy: 45 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    verifier(`… un vaisseau qui file en travers à 45 est percuté quand même : le couloir vise où il sera (${coque0 - (w.coque + w.bouclier)} perdu)`, coque0 - (w.coque + w.bouclier) > 0)
  }
}

// (TOUJOURS EN DERNIER : des blocs ajoutés après cette ligne échouaient sans faire échouer `npm run verif` — 17/11)
// LA CHARGE DU CUIRASSIER (Keko, 29/11 — voir `invasion.cuirassier.attaques`) : à portée de vue, il télégraphie (immobile),
// puis UNE SEULE course, qui percute le vaisseau immobile ; jamais de salve
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 21)
  w.invasion.prochainA = 1e9
  const cu: Ennemi = { id: 960, corps: { ...nouveauVaisseau(), x: 120, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'cuirassier' }
  w.ennemis.push(cu)
  const sortes: string[] = []
  let courses = 0
  let perdu = 0
  const coque0 = w.coque
  for (let i = 0; i < 60 * 4.5; i++)
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'colossePrepare') sortes.push(ev.sorte)
      if (ev.type === 'colosseCharge') courses += 1
    }
  perdu = coque0 - w.coque
  verifier(`la charge du cuirassier : ${sortes.join(', ')} télégraphiée, ${courses} course (1), le vaisseau immobile percuté (${perdu} perdu)`, sortes.length === 1 && sortes[0] === 'charge' && courses === 1 && perdu > 0)
}

// LES TIRS ET LES CHARGES DES ENNEMIS BLESSENT LES ROCHES (Keko, 29/11) : un crachat qui rencontre une roche y perd sa course
// et lui ôte `derive.tirEnnemi` par morsure ; une bombe de mortier y éclate ; une roche sur la course d'un cuirassier éclate
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const roche = (id: number, x: number, y: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const w = nouveauMonde(cfg, 22)
  w.invasion.prochainA = 1e9
  const r1 = roche(970, 60, 0)
  const r2 = roche(971, 0, 60)
  w.ennemis.push(r1, r2)
  w.tirs.push({ id: 972, x: 120, y: 0, vx: -100, vy: 0, vie: 3, degats: 2, arme: 'crachat' })
  w.tirs.push({ id: 973, x: 0, y: 120, vx: 0, vy: -70, vie: 4, degats: 3, arme: 'bombe', gros: 7, eclat: { pres: 20, n: 10, vitesse: 85, vie: 1.4, degats: 1.5 } })
  let eclate = 0
  for (let i = 0; i < 60; i++) for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'bombeEclate') eclate += 1
  const coque0 = w.coque
  // (la charge : une roche entre le cuirassier et le vaisseau)
  const w2 = nouveauMonde(cfg, 23)
  w2.invasion.prochainA = 1e9
  const r3 = roche(974, 40, 0)
  w2.ennemis.push(r3, { id: 975, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'cuirassier' })
  // (… PLUS D'UN COUP — Keko, 07/12 : la charge ôte la moitié de sa vie entière à une roche, une fois par course ; on compte
  // ce qu'elle a perdu à la PREMIÈRE course : la moitié, et elle tient)
  let apresUneCourse = -1
  for (let i = 0; i < 60 * 4; i++) {
    avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    if (apresUneCourse < 0 && r3.pv < 500) apresUneCourse = r3.pv
  }
  // (l'explosion d'une larve : la roche dans sa zone y perd sa morsure)
  const w3 = nouveauMonde(cfg, 24)
  w3.invasion.prochainA = 1e9
  const r4 = roche(976, 200, 0)
  w3.ennemis.push(r4)
  w3.larvesMortes.push({ id: 977, x: 200 - cfg.invasion.larve.explosion.rayon + 5, y: 0, cap: 0, amorceA: 0 })
  for (let i = 0; i < 90; i++) avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
  const souffle = 500 - r4.pv
  verifier(`… et l'explosion d'un kamikaze aussi : la roche à la lisière de sa zone perd ${souffle} (${cfg.invasion.larve.morsure * cfg.derive.tirEnnemi})`, souffle === cfg.invasion.larve.morsure * cfg.derive.tirEnnemi)
  // (AU VORTEX, la vie des vaisseaux fois cinquante : la roche perd pareil — Keko, 29/11 : « j'ai vu du 6000 ou du 12000 »)
  const cv = vieMultipliee(cfg, 50)
  const w5 = nouveauMonde(cv, 25)
  w5.invasion.prochainA = 1e9
  const r5 = roche(978, 0, -60)
  const r6 = roche(979, 200, 0)
  w5.ennemis.push(r5, r6)
  w5.tirs.push({ id: 980, x: 0, y: -120, vx: 0, vy: 100, vie: 3, degats: cv.invasion.morsure * 2, arme: 'crachat' })
  w5.larvesMortes.push({ id: 981, x: 200 - cv.invasion.larve.explosion.rayon + 5, y: 0, cap: 0, amorceA: 0 })
  for (let i = 0; i < 90; i++) avancerLeMonde(cv, w5, 1 / 60, { x: 0, y: 0 })
  verifier(`… au vortex aussi (la vie des vaisseaux fois 50) : le crachat ôte ${500 - r5.pv} (${2 * cv.derive.tirEnnemi}), le kamikaze ${500 - r6.pv} (${cv.invasion.larve.morsure * cv.derive.tirEnnemi}) — une roche de 500 tient ; sans chiffre (${r5.horsArmeA !== undefined && r6.horsArmeA !== undefined})`, 500 - r5.pv === 2 * cv.derive.tirEnnemi && 500 - r6.pv === cv.invasion.larve.morsure * cv.derive.tirEnnemi && r5.horsArmeA !== undefined && r6.horsArmeA !== undefined)
  verifier(`les tirs ennemis blessent les roches : le crachat lui ôte ${500 - r1.pv} (${2 * cfg.derive.tirEnnemi}) et s'arrête (${w.tirs.some((t) => t.id === 972)}), la bombe éclate sur la sienne (${eclate}, ${500 - r2.pv} ôtés) ; la charge du cuirassier ôte à la roche ${500 - apresUneCourse} (la moitié, 250) et elle tient`, 500 - r1.pv >= 2 * cfg.derive.tirEnnemi && !w.tirs.some((t) => t.id === 972) && eclate === 1 && r2.pv < 500 && apresUneCourse === 250 && coque0 >= 0)
}

// LE COLOSSE SELON LE NIVEAU (Keko, 29/11 : « le miniboss m'explose, il apparaît, je suis niveau 9 » — voir
// `invasion.colosse.apparait`) : pas avant son niveau, quelle que soit l'heure ; à son niveau, il naît ; le suivant attend
// `tousNiveaux` niveaux de plus
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, armes: [], coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, colosse: { ...VAISSEAU.invasion.colosse, tous: 1, seulEnEvenement: false } }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 31)
  w.invasion.prochainA = 1e9
  const colosses = (): number => w.ennemis.filter((e) => e.sorte === 'colosse').length
  w.invasion.niveau = 9
  for (let i = 0; i < 60 * 5; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const au9 = colosses()
  w.invasion.niveau = cfg.invasion.colosse.apparait
  for (let i = 0; i < 60 * 2; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const auPremier = colosses()
  w.ennemis = w.ennemis.filter((e) => e.sorte !== 'colosse')
  for (let i = 0; i < 60 * 3; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const avantLeSuivant = colosses()
  verifier(`le colosse selon le niveau : au niveau 9, ${au9} (0) ; au niveau ${cfg.invasion.colosse.apparait}, ${auPremier} (1) ; abattu, le suivant attend ${cfg.invasion.colosse.tousNiveaux} niveaux (${avantLeSuivant})`, au9 === 0 && auPremier === 1 && avantLeSuivant === 0)
}

// LE GRAND NE SE TÉLÉPORTE PAS (Keko, 29/11 — voir `continu.recycle`) : un petit laissé loin derrière réapparaît devant ;
// le colosse, non
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, continu: { ...VAISSEAU.invasion.continu, actif: true } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 41)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  const loin = cfg.invasion.continu.recycle + 100
  const petit: Ennemi = { id: 990, corps: { ...nouveauVaisseau(), x: loin, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } }
  const grand: Ennemi = { ...petit, id: 991, corps: { ...nouveauVaisseau(), x: -loin, y: 0 }, sorte: 'colosse', grand: true }
  w.ennemis.push(petit, grand)
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const sautPetit = Math.hypot(petit.corps.x - loin, petit.corps.y)
  const sautGrand = Math.hypot(grand.corps.x + loin, grand.corps.y)
  verifier(`le grand ne se téléporte pas : le petit laissé à ${loin} a sauté de ${Math.round(sautPetit)}, le colosse de ${sautGrand.toFixed(1)}`, sautPetit > 50 && sautGrand < 5)
}

// LES TEMPÊTES D'ASTÉROÏDES (Keko, 29/11 — voir `invasion.averse`) : annoncée à son heure, sa droite passe près du
// vaisseau et traverse l'arène ; rien ne part pendant le télégraphe ; puis 4 ou 5 roches de tailles différentes la
// parcourent, et le vaisseau immobile sur elle est frappé
{
  const cfg = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, averse: { ...VAISSEAU.invasion.averse, premiere: 1, pres: 0, decale: 0, decaleMin: 0 } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 42)
  w.invasion.prochainA = 1e9
  const A = cfg.invasion.averse
  let annoncee = -1
  let lancee = -1
  let pendantLeTelegraphe = 0
  for (let i = 0; i < 60 * 12; i++) {
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'averseAnnoncee' && annoncee < 0) annoncee = w.t
      if (ev.type === 'averseLancee' && lancee < 0) lancee = w.t
    }
    const a = w.averses?.[0]
    if (a !== undefined && w.t - a.nee < A.telegraphe) pendantLeTelegraphe += a.roches.filter((_, k) => rocheDeLAverse(cfg, a, k, w.t) !== null).length
  }
  const perdu = 1e9 - w.coque
  verifier(`les tempêtes d'astéroïdes : annoncée à ${annoncee.toFixed(2)} s, lancée ${(lancee - annoncee).toFixed(2)} s plus tard (${A.telegraphe}), aucune roche pendant l'annonce (${pendantLeTelegraphe}) ; le vaisseau immobile sur sa droite perd ${Math.round(perdu)} (${A.degats} morsures : touché, il est intouchable une seconde, les suivantes passent)`, annoncee > 0.9 && annoncee < 1.1 && Math.abs(lancee - annoncee - A.telegraphe) < 0.05 && pendantLeTelegraphe === 0 && Math.abs(perdu - A.degats * cfg.invasion.morsure) < 1e-6)
}

// PAS DE VAGUE PENDANT UN ÉVÉNEMENT (Keko, 02/12 — voir `averse.apresCalme`) : l'événement en cours, aucune n'est annoncée ;
// fini, la suivante vient `apresCalme` secondes plus tard
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false }, averse: { ...VAISSEAU.invasion.averse, premiere: 0.1, tousMin: 0.5, tousMax: 0.5 } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 45)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.progression = { ...(w.progression ?? {}), enCours: { sorte: 'zone', rang: 0, x: 0, y: 0, rayon: 160, tues: 0, objectif: 40, debut: 0, fin: 1e9 } } as unknown as Monde['progression']
  for (let k = 0; k < 60 * 5; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const pendant = (w.averses ?? []).length
  w.progression!.enCours = null
  const fin = w.t
  let premiere = -1
  for (let k = 0; k < 60 * 20 && premiere < 0; k++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if ((w.averses ?? []).length > 0) premiere = w.t - fin
  }
  verifier(`pas de vague pendant un événement (${pendant}) ; fini, la suivante ${premiere.toFixed(1)} s après (${cfg.invasion.averse.apresCalme})`, pendant === 0 && Math.abs(premiere - cfg.invasion.averse.apresCalme) < 0.2)
}

// LES ROCHES D'UNE TEMPÊTE HEURTENT CE QU'ELLES CROISENT (Keko, 29/11 — voir `invasion.averse`) : une roche qui dérive
// plus petite éclate, une plus grosse la brise, à grosseur égale toutes deux ; un insecte meurt ; un grand encaisse et la
// brise ; sans chiffres
{
  const base = { ...VAISSEAU, coque: 1e9, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, poussee: 0, vitesseMax: 0 } } as ConfigVaisseau
  // (immobiles, loin du vaisseau ; une tempête d'une seule roche de rayon 10, sur la droite y = 200, qui part tout de suite vers +x)
  const essai = (obstacle: (w: ReturnType<typeof nouveauMonde>) => Ennemi): { o: Ennemi; brisee: boolean; vivant: boolean; w: ReturnType<typeof nouveauMonde>; cristaux: number } => {
    const cfg = { ...base, invasion: { ...base.invasion, averse: { ...base.invasion.averse, premiere: 1e9, telegraphe: 0, rayonMin: 10, rayonMax: 10 } } } as ConfigVaisseau
    const w = nouveauMonde(cfg, 43)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.averses = [{ id: 700, x0: -400, y0: 400, dx: 1, dy: 0, longueur: 800, demi: 14, nee: 0, roches: [{ rayon: 10, retard: 0, decale: 0, graine: 1, touche: false }] }]
    const o = obstacle(w)
    w.ennemis.push(o)
    for (let k = 0; k < 60 * 2.5; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { o, brisee: w.averses?.[0]?.roches[0].brisee === true, vivant: w.ennemis.includes(o), w, cristaux: w.pepites.length }
  }
  const roche = (rayon: number) => (): Ennemi => ({ id: 701, corps: { ...nouveauVaisseau(), x: 0, y: 400 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } })
  const petite = essai(roche(6))
  const grosse = essai(roche(20))
  const egale = essai(roche(10))
  const insecte = essai(() => ({ id: 702, corps: { ...nouveauVaisseau(), x: 0, y: 400 }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'cuirassier' }))
  const grand = essai(() => ({ id: 703, corps: { ...nouveauVaisseau(), x: 0, y: 400 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'cornu', grand: true }))
  // (UN MINI-BOSS L'ESQUIVE, UN NID NE LA SENT PAS — Keko, 02/12, voir `fuiteDeLAverse`)
  // (le colosse, à sa vitesse, sur la droite d'une vague télégraphiée 1,8 s, large de 30 de part et d'autre)
  const colosse = (() => {
    const cfg = { ...base, ennemi: VAISSEAU.ennemi } as ConfigVaisseau
    const w = nouveauMonde(cfg, 44)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.averses = [{ id: 700, x0: -400, y0: 400, dx: 1, dy: 0, longueur: 800, demi: 30, nee: 0, roches: [{ rayon: 20, retard: 0, decale: 0, graine: 1, touche: false }, { rayon: 20, retard: 0.2, decale: 10, graine: 2, touche: false }] }]
    const o: Ennemi = { id: 704, corps: { ...nouveauVaisseau(), x: 0, y: 405 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'colosse', grand: true }
    w.ennemis.push(o)
    for (let k = 0; k < 60 * 4; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    return { o }
  })()
  const nid = essai(() => ({ id: 705, corps: { ...nouveauVaisseau(), x: 0, y: 400 }, pv: 1e6, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'nid', grand: true }))
  verifier(`une vague : le colosse en sort (à ${Math.round(Math.abs(colosse.o.corps.y - 400))} de la droite) et ne perd rien (${1e6 - colosse.o.pv}) ; un nid ne perd rien (${1e6 - nid.o.pv}), elle file (${!nid.brisee})`, colosse.o.pv === 1e6 && nid.o.pv === 1e6 && !nid.brisee)
  const A = base.invasion.averse
  verifier(`les roches d'une tempête heurtent : une plus petite éclate (${!petite.vivant}), elle file (${!petite.brisee}) ; une plus grosse la brise (${grosse.brisee}) et tient (${grosse.vivant}) ; à grosseur égale, toutes deux (${!egale.vivant}, ${egale.brisee}) ; un cuirassier meurt (${!insecte.vivant}), elle file ; la plus grosse perd ${1e9 - grosse.o.pv} (${A.choc} : une roche de 10 à pleine vitesse) ; un grand perd ${1e6 - grand.o.pv} (${A.choc}) et la brise (${grand.brisee}) ; sans chiffres (${grand.o.horsArmeA !== undefined}) ; brisée, ses cristaux tombent (${grosse.cristaux}), et ceux de la roche qu'elle brise (${petite.cristaux})`, !petite.vivant && !petite.brisee && grosse.brisee && grosse.vivant && !egale.vivant && egale.brisee && !insecte.vivant && !insecte.brisee && Math.abs(1e6 - grand.o.pv - A.choc) < 1e-6 && Math.abs(1e9 - grosse.o.pv - A.choc) < 1e-6 && grand.brisee && grand.o.horsArmeA !== undefined && grosse.cristaux > 0 && petite.cristaux > 0)
}

// LES ROCHES D'UNE TEMPÊTE SONT DESTRUCTIBLES PAR LE JOUEUR (Keko, 29/11 : « verrouillables, etc. ») : partie, chacune
// est une roche du vortex parmi les ennemis ; verrouillée, l'arme la vise et l'abat ; elle est brisée, ses cristaux tombent
{
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [{ id: 'canon', cadence: 0.05, degats: 400, portee: 400, vitesse: 4000, vie: 1, dispersion: 0, guide: false, infaillible: true }], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, averse: { ...VAISSEAU.invasion.averse, premiere: 1e9, telegraphe: 0 } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 44)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  w.averses = [{ id: 800, x0: -600, y0: 150, dx: 1, dy: 0, longueur: 1200, demi: 14, nee: 0, roches: [{ rayon: 10, retard: 0, decale: 0, graine: 1, touche: false }] }]
  let ennemi = false
  for (let k = 0; k < 60 * 3; k++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const e = w.ennemis.find((o) => o.averse !== undefined)
    if (e !== undefined) (ennemi = true), (w.verrou = e.id)
  }
  const r = w.averses?.[0]?.roches[0]
  verifier(`les roches d'une tempête sont destructibles : partie, c'est un ennemi (${ennemi}), verrouillée, abattue — brisée (${r?.brisee === true}), ${w.pepites.length} cristaux tombés`, ennemi && r?.brisee === true && w.pepites.length > 0)
}

// LE RAYONNEUR (Keko, 29/11 — voir `invasion.rayonneur`) : à portée, il vise ; sa bande suit le vaisseau, puis se fige ;
// le rayon part, instantané : le vaisseau immobile dedans est touché ; celui qui en sort après le verrou ne l'est pas
{
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const R = cfg.invasion.rayonneur.tir
  const essai = (fuite: boolean): { tire: boolean; perdu: number } => {
    const w = nouveauMonde(cfg, 51)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.ennemis.push({ id: 995, corps: { ...nouveauVaisseau(), x: 120, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'rayonneur' })
    let tire = false
    let viseA = -1
    for (let k = 0; k < 60 * 3 && !tire; k++) {
      const e = w.ennemis[0]
      if (viseA < 0 && e.viseA !== undefined) viseA = e.viseA
      // (après le verrou, il file en travers, hors de la bande)
      if (fuite && viseA > 0 && w.t > viseA - R.verrou + 0.05) w.vaisseau = { ...w.vaisseau, y: w.vaisseau.y + 1.2 }
      else w.vaisseau = { ...w.vaisseau, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'rayonTire') tire = true
    }
    return { tire, perdu: 1e9 - w.coque }
  }
  const reste = essai(false)
  const fuit = essai(true)
  verifier(`le rayonneur : il tire (${reste.tire}) et touche le vaisseau immobile (${reste.perdu} perdu, ${R.degats} morsures) ; sorti de la bande après le verrou, rien (${fuit.tire}, ${fuit.perdu})`, reste.tire && Math.abs(reste.perdu - R.degats * cfg.invasion.morsure) < 1e-6 && fuit.tire && fuit.perdu === 0)
}

// LES PLAFONDS PAR JOUEUR (Keko, 04/12 — voir `invasion.speciauxMax`, `tireursMax`, les `max` du rayonneur, du cuirassier, du
// gardien) : un flot fait tout de spéciaux, puis tout de tireurs, vingt secondes chacun — jamais plus que leurs plafonds ; au-delà,
// des petits naissent à leur place
{
  const flot = (parts: Partial<Record<SorteDInsecte, number>>): { max: Record<string, number>; petits: number } => {
    const inv: Record<string, unknown> = { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true, debut: 4, max: 4 }, moucheron: { ...VAISSEAU.invasion.moucheron, part: 0 }, cornu: { ...VAISSEAU.invasion.cornu, part: 0 }, larve: { ...VAISSEAU.invasion.larve, part: 0 }, cracheur: { ...VAISSEAU.invasion.cracheur, part: 0 } }
    for (const [s, p] of Object.entries(parts)) inv[s] = { ...(VAISSEAU.invasion as unknown as Record<string, object>)[s], niveau: 0, plein: 0, minute: 0, palier: 0, part: p }
    const cfg = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: inv, derive: { ...VAISSEAU.derive, active: false } } as unknown as ConfigVaisseau
    const w = nouveauMonde(cfg, 61)
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    const max: Record<string, number> = {}
    let petits = 0
    const groupes: Record<string, (s?: SorteDInsecte) => boolean> = { speciaux3: (s) => s === 'larve' || s === 'clignoteur' || s === 'gardien', rayonneur: (s) => s === 'rayonneur', cuirassier: (s) => s === 'cuirassier', gardien: (s) => s === 'gardien', larve: (s) => s === 'larve', tireurs: (s) => s === 'cracheur' || s === 'cracheurLourd' || s === 'mortier', speciaux: (s) => s === 'rayonneur' || s === 'cuirassier' || s === 'gardien' || s === 'larve' }
    for (let k = 0; k < 60 * 20; k++) {
      w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      for (const [g, f] of Object.entries(groupes)) max[g] = Math.max(max[g] ?? 0, w.ennemis.filter((e) => f(e.sorte)).length)
      petits = Math.max(petits, w.ennemis.filter((e) => e.sorte === undefined).length)
    }
    return { max, petits }
  }
  const sp = flot({ rayonneur: 0.24, cuirassier: 0.24, gardien: 0.24, larve: 0.24 })
  const ti = flot({ cracheur: 0.3, cracheurLourd: 0.3, mortier: 0.2, rayonneur: 0.18 })
  const I = VAISSEAU.invasion
  verifier(`les plafonds par joueur : rayonneurs ${sp.max.rayonneur} (${I.rayonneur.max}), cuirassiers ${sp.max.cuirassier} (${I.cuirassier.max}), gardiens ${sp.max.gardien} (${I.gardien.max}), larves ${sp.max.larve} (${I.larve.max}) ; des tireurs au plus ${ti.max.tireurs} (${I.tireursMax}), les rayonneurs à part (${ti.max.rayonneur}) ; des petits à leur place (${sp.petits}, ${ti.petits})`,
    sp.max.rayonneur <= I.rayonneur.max && sp.max.cuirassier <= I.cuirassier.max && sp.max.gardien <= I.gardien.max && sp.max.larve <= I.larve.max && ti.max.tireurs === I.tireursMax && ti.max.rayonneur === I.rayonneur.max && sp.petits > 0 && ti.petits > 0)
  // (… ET LES SPÉCIAUX, `flot.speciauxMax` en vie à la fois — Keko, 14/12 : 3 au premier palier, de plus en plus ensuite)
  const sx = flot({ larve: 0.3, clignoteur: 0.3, gardien: 0.3 })
  const SM = I.flot.speciauxMax
  verifier(`les spéciaux en vie à la fois, au premier palier : ${sx.max.speciaux3} (${SM[0]}) ; le plafond monte, ${SM.join(' → ')}`, sx.max.speciaux3 === SM[0] && SM.every((x, i) => i === 0 || x >= SM[i - 1]) && SM[SM.length - 1] > SM[0])
}

// LE SPECTRE, LE SECOND MINI-BOSS (Keko, 29/11 — voir `invasion.spectre`) : le rayon large, la rafale de trois, puis la
// téléportation, à bonne distance du vaisseau ; le vaisseau immobile est touché ; il alterne avec le colosse
{
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const A = cfg.invasion.spectre.attaques
  const w = nouveauMonde(cfg, 71)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  w.ennemis.push({ id: 996, corps: { ...nouveauVaisseau(), x: 150, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'spectre', grand: true })
  const larges: number[] = []
  let fins = 0
  const sauts: number[] = []
  for (let k = 0; k < 60 * 14; k++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'rayonTire') ev.largeur === A.large.largeur ? larges.push(w.t) : (fins += 1)
      if (ev.type === 'spectreTeleporte') sauts.push(Math.round(Math.hypot(ev.x, ev.y)))
    }
  }
  const perdu = 1e9 - w.coque
  // (l'alternance : deux mini-boss d'affilée, le colosse puis le spectre)
  const w2 = nouveauMonde({ ...cfg, invasion: { ...cfg.invasion, colosse: { ...cfg.invasion.colosse, premier: 0, apparait: 0, tous: 0, tousNiveaux: 0, seulEnEvenement: false } } } as ConfigVaisseau, 72)
  w2.invasion.prochainA = 1e9
  const nes: string[] = []
  for (let k = 0; k < 20 && nes.length < 2; k++) {
    avancerLeMonde({ ...cfg, invasion: { ...cfg.invasion, colosse: { ...cfg.invasion.colosse, premier: 0, apparait: 0, tous: 0, tousNiveaux: 0, seulEnEvenement: false } } } as ConfigVaisseau, w2, 1 / 60, { x: 0, y: 0 })
    const g = w2.ennemis.find((e) => e.grand === true && e.asteroide === undefined)
    if (g !== undefined) (nes.push(g.sorte!), (w2.ennemis = w2.ennemis.filter((e) => e !== g)))
  }
  verifier(`le spectre : ${larges.length} rayons larges, ${fins} fins (en rafales de ${A.rafale.n}), ${sauts.length} téléportations, à ${sauts.join(', ')} du vaisseau (${A.teleport.min} à ${A.teleport.max}) ; le vaisseau immobile touché (${perdu}) ; les mini-boss tour à tour : ${nes.join(', ')}`, larges.length >= 1 && fins >= A.rafale.n && fins % A.rafale.n === 0 && sauts.length >= 1 && sauts.every((d) => d >= A.teleport.min - 1 && d <= A.teleport.max + 1) && perdu > 0 && nes[0] === 'colosse' && nes[1] === 'spectre')
}

// LA CITADELLE, LE TROISIÈME MINI-BOSS (Keko, 15/12 — voir `invasion.citadelle`) : l'obus qui éclate en gros éclats, la
// bordée de ses canons latéraux, puis le saut — à bonne distance du vaisseau ; et un saut qui touche un vaisseau sur sa
// course : il le blesse, et elle se téléporte là, pas au bout
{
  const cfg = { ...VAISSEAU, coque: 1e9, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const A = cfg.invasion.citadelle.attaques
  const monde = (graine: number, x: number): Monde => {
    const w = nouveauMonde(cfg, graine)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.ennemis.push({ id: 995, corps: { ...nouveauVaisseau(), x, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9, sorte: 'citadelle', grand: true })
    return w
  }
  const w = monde(73, 150)
  const vus = new Set<number>()
  let obus = 0
  let eclats = 0
  let bordees = 0
  const sauts: number[] = []
  for (let k = 0; k < 60 * 16; k++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'colosseSalve' && ev.id === 995) bordees += 1
      if (ev.type === 'citadelleSaute') sauts.push(Math.round(Math.hypot(ev.x, ev.y)))
    }
    for (const tr of w.tirs) {
      if (vus.has(tr.id)) continue
      vus.add(tr.id)
      if (tr.arme === 'bombe' && tr.gros === A.obus.gros) obus += 1
      if (tr.arme === 'crachat' && tr.gros === A.obus.eclat.gros) eclats += 1
    }
  }
  // (le saut touche un vaisseau sur sa course : le vaisseau posé au milieu du couloir dès qu'elle le prépare)
  const w2 = monde(74, 400)
  let milieu: { x: number; y: number } | null = null
  let point: { x: number; y: number } | null = null
  let pose: { x: number; y: number } | null = null
  for (let k = 0; k < 60 * 14 && pose === null; k++) {
    w2.vaisseau = { ...w2.vaisseau, ...(milieu ?? { x: 0, y: 0 }), vx: 0, vy: 0 }
    for (const ev of avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'citadellePrepare' && ev.sorte === 'saut' && milieu === null) {
        const g = w2.ennemis.find((e) => e.id === 995)!
        point = { x: ev.x, y: ev.y }
        milieu = { x: (g.corps.x + ev.x) / 2, y: (g.corps.y + ev.y) / 2 }
      }
      if (ev.type === 'citadelleSaute') pose = { x: ev.x, y: ev.y }
    }
  }
  const perdu2 = 1e9 - w2.coque
  const pres = pose !== null && milieu !== null && Math.hypot(pose.x - milieu.x, pose.y - milieu.y) < 25
  const loinDuPoint = pose !== null && point !== null && Math.hypot(pose.x - point.x, pose.y - point.y) > 25
  verifier(`la citadelle : ${obus} obus (${eclats} gros éclats), ${bordees} vagues de bordée, ${sauts.length} sauts, à ${sauts.join(', ')} du vaisseau (${A.saut.min} à ${A.saut.max}) ; un saut sur un vaisseau : il le blesse (${perdu2}) et elle se pose sur lui (${pres && loinDuPoint})`,
    obus >= 1 && eclats >= A.obus.eclat.n && bordees >= A.bordee.vagues && sauts.length >= 1 && sauts.every((d) => d >= A.saut.min - 1 && d <= A.saut.max + 1) && perdu2 > 0 && pres && loinDuPoint)
}

// LA PROGRESSION DE LA PARTIE (Keko, 29/11 — voir `invasion.progression`) : la barre en 100 s ; à 20 s, LA PURGE — des
// insectes abattus dans sa zone la réussissent ; à 40 s de barre — elle s'arrête pendant un événement —, LA DÉFENSE — sans arme, les assaillants détruisent le relais :
// ratée ; à 100 s, LE BOSS — le Léviathan ; un événement réussi rend une carte spéciale due
{
  const P = { ...VAISSEAU.invasion.progression, duree: 100, melange: false }
  const canon = { id: 'canon', cadence: 0.05, degats: 1e6, portee: 2000, vitesse: 1e5, vie: 1, dispersion: 0, guide: false, infaillible: true }
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: P }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 81)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const vus: string[] = []
  let purge = false
  let mbNe = 0
  // (la barre s'arrête pendant un événement : le temps de vol va au-delà de 100 s)
  // (… quatre événements — Keko, 30/11 : la défense, les portails, la couveuse échouent sans rien faire ; puis le boss)
  for (let k = 0; k < 60 * 800; k++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    const en = w.progression?.enCours
    // (la purge : des insectes posés dans sa zone, abattus par un canon infaillible)
    let c2 = cfg
    if (en?.sorte === 'zone') {
      purge = true
      if (w.ennemis.length === 0) for (let q = 0; q < 6; q++) w.ennemis.push({ id: 5000 + k * 10 + q, corps: { ...nouveauVaisseau(), x: en.x + q, y: en.y }, pv: 1, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
      c2 = { ...cfg, armes: [canon] } as ConfigVaisseau
    }
    // (LE MINI-BOSS, au milieu — voir `progression.miniBoss` : abattu 25 s après sa naissance ; IL NE BLOQUE PLUS LA BARRE
    // — Keko, 07/12 : l'événement suivant part pendant qu'il vit)
    const mb = w.progression?.miniBoss
    if (mb != null && w.t - mbNe > 25) for (const e of w.ennemis) if (mb.ids.includes(e.id)) e.pv = 0
    for (const ev of avancerLeMonde(c2, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'evenementCommence' || ev.type === 'evenementReussi' || ev.type === 'evenementRate') vus.push(`${ev.type.replace('evenement', '')} ${ev.sorte} ${Math.round(w.t)}`)
      if (ev.type === 'evenementCommence' && ev.sorte === 'miniBoss') mbNe = w.t
    }
  }
  const boss = w.progression?.enCours
  const ids = boss?.sorte === 'boss' ? boss.ids.map((id) => w.ennemis.find((e) => e.id === id)?.sorte) : []
  const dues = proposer(1, 1, 0, cfg.armes[0] ?? (canon as never), 'humains', [], [canon as never], 1)
  verifier(`la progression de la partie : ${vus.join(' ; ')} ; le boss, ${ids.join(' et ')} ; une réussie, ${w.progression?.reussis} carte due — au niveau 1, le choix propose ${dues.filter((ta) => ta.rarete === 'speciale').length} spéciales`, purge && vus.includes('Commence zone 17') && vus.some((x) => x.startsWith('Reussi zone')) && vus.some((x) => x.startsWith('Commence defense')) && vus.some((x) => x.startsWith('Rate defense')) && vus.some((x) => x.startsWith('Rate portails')) && vus.some((x) => x.startsWith('Rate couveuse')) && vus.some((x) => x.startsWith('Reussi miniBoss')) && vus.findIndex((x) => x.startsWith('Commence miniBoss')) === 4 && vus.findIndex((x) => x.startsWith('Commence portails')) < vus.findIndex((x) => x.startsWith('Reussi miniBoss')) && w.progression?.resultats[2] === 'reussi' && ids.length === VAISSEAU.invasion.serpent.anneaux + 1 && ids.every((x) => x === 'serpent') && dues.some((ta) => ta.rarete === 'speciale'))
}

// (L'ALLIÉ D'UN GARDIEN SOUS SON BOUCLIER, visé et touché sans perdre de vie, sans état : retirés avec le bouclier — Keko,
// 14/12 : le gardien soigne, voir `soignerParLesGardiens`)

// LES BOUCLIERS DU LÉVIATHAN (Keko, 01/12) : un segment protégé se verrouille ; verrouillé, les armes le visent et le
// touchent, sans qu'il perde de vie ; SANS VERROU AUSSI, le plus proche (Keko, 04/12 : « on rend les ennemis protégés
// sélectionnables par le tir automatique, tout en montrant que ça ne leur fait rien »), jamais abattu
{
  const canon = { id: 'canon', cadence: 0.1, degats: 50, portee: 400, vitesse: 1e4, vie: 1, dispersion: 0, guide: false, infaillible: true }
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [canon] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const essai = (verrouille: boolean) => {
    const w = nouveauMonde(cfg, 83)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    w.intouchableJusque = Infinity
    const ids = faireNaitreLeSerpent(cfg, w, [])
    // (il a fini de naître : tous ses segments à leur taille)
    for (let i = 0; i < 60 * 8; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const tete = w.ennemis.find((e) => e.id === ids[0])!
    if (verrouille) verrouiller(w, tete.id)
    let touches = 0
    for (let i = 0; i < 60 * 2; i++) {
      w.vaisseau = { ...w.vaisseau, x: tete.corps.x + 60, y: tete.corps.y, vx: 0, vy: 0 }
      // (… UN SEGMENT PROTÉGÉ, pas forcément la tête — Keko, 15/12 : l'étreinte enroule son corps autour du vaisseau)
      for (const e of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) if (e.type === 'ennemiTouche' && ids.slice(0, -1).includes(e.id)) touches++
    }
    // (… LA TÊTE TOUCHÉE VERROUILLE L'ANNEAU VULNÉRABLE — Keko, 14/12, voir `verrouiller`)
    return { touches, protegee: tete.invincible === true, vie: tete.pv > 0, verrou: w.verrou !== null && w.verrou === anneauVulnerable(w)?.id && w.verrou !== tete.id, enVie: w.ennemis.includes(tete) }
  }
  const [avec, sans] = [essai(true), essai(false)]
  verifier(`les boucliers du Léviathan : la tête protégée (${avec.protegee}) touchée verrouille l'anneau vulnérable (${avec.verrou}) ; touchée ${avec.touches} fois, jamais abattue (${avec.enVie && avec.vie}) ; sans verrou, la plus proche, touchée ${sans.touches} fois, jamais abattue (${sans.enVie && sans.vie})`, avec.protegee && avec.verrou && avec.touches >= 0 && avec.enVie && avec.vie && sans.protegee && sans.touches > 5 && sans.enVie && sans.vie)
}

// LE LÉVIATHAN (Keko, 29/11 — voir `invasion.serpent`) : il nage près du vaisseau, ses anneaux à la file ; seule sa queue
// perd sa vie ; abattue, l'anneau d'avant devient vulnérable ; il attaque (charge, salve, souffle)
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 82)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const ids = faireNaitreLeSerpent(cfg, w, [])
  const sortes = new Set<string>()
  let dmin = 1e9
  let dmax = 0
  // (L'ÉTREINTE avant la salve — Keko, 15/12, voir `serpent.attaques.etreinte` ; d'abord trois charges d'affilée)
  let charges = 0
  let salves = 0
  // (… L'ÉTREINTE TOURNE TANT QU'IL EST DANS L'ANNEAU — Keko, 16/12 : son arc décrit, le vaisseau en sort)
  let sorti = false
  for (let k = 0; k < 60 * 20; k++) {
    const at0 = w.ennemis.find((e) => e.id === ids[0])?.attaque
    if (at0?.sorte === 'etreinte' && (at0.parcouru ?? 0) >= Math.PI * 2) sorti = true
    w.vaisseau = { ...w.vaisseau, x: sorti ? 600 : 0, y: 0, vx: 0, vy: 0 }
    const r = avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const ev of r.evenements) if (ev.type === 'colossePrepare' || ev.type === 'rayonTire' || ev.type === 'cracheurCrache') sortes.add(ev.type)
    for (const ev of r.evenements) if (ev.type === 'serpentTire' && ev.gros !== true) salves++
    for (const ev of r.evenements) if (ev.type === 'colosseCharge' && salves === 0) charges++
    const t0 = w.ennemis.find((e) => e.id === ids[0])!
    const d = Math.hypot(t0.corps.x, t0.corps.y)
    if (k > 60 * 3 && !sorti) (dmin = Math.min(dmin, d)), (dmax = Math.max(dmax, d))
  }
  const seg = ids.map((id) => w.ennemis.find((e) => e.id === id)!)
  const long = seg.slice(1).reduce((s2, e, i) => s2 + Math.hypot(e.corps.x - seg[i].corps.x, e.corps.y - seg[i].corps.y), 0)
  // (un coup sur la tête : rien ; la queue abattue : l'anneau d'avant devient vulnérable)
  seg[0].pv = 1
  seg[seg.length - 1].pv = 0
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const vivants = ids.filter((id) => w.ennemis.some((e) => e.id === id))
  // (… LE SUIVANT N'EST VULNÉRABLE QU'APRÈS `serpent.relais` — Keko, 17/12)
  for (let q = 0; q < 40; q++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const avantDerniere = w.ennemis.find((e) => e.id === ids[ids.length - 2])!
  verifier(`le Léviathan : sa tête entre ${Math.round(dmin)} et ${Math.round(dmax)} du vaisseau, long de ${Math.round(long)}, ${[...sortes].join(', ')} ; la tête frappée garde sa vie (${seg[0].pv}), la queue abattue (${vivants.length} restent), l'anneau d'avant vulnérable (${avantDerniere.invincible !== true}) ; l'étreinte (${charges}), puis la salve (${salves > 0})`, charges === 1 && salves > 0 && dmin < 200 && long > 250 && sortes.has('colossePrepare') && sortes.has('rayonTire') && seg[0].pv === seg[0].segment!.pvMax && vivants.length === ids.length - 1 && avantDerniere.invincible !== true)
}

// LA JAUGE DU LÉVIATHAN EST CELLE DE SA TÊTE (Keko, 10/12 : « quand je tapais sur les segments du boss, je ne faisais pas
// du tout monter la barre de stagger ») : le fléau givrant sur la queue, seule vulnérable, remplit la jauge de la tête
{
  const cfg = { ...VAISSEAU, coque: 1e12, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 } } as ConfigVaisseau
  // (le cas de Keko : le fléau et sa carte de givre, la Grêle — il frappe tout ce qu'il croise, les segments se chevauchent)
  const fleau = { id: 'fleau', cadence: 1, degats: 16, portee: 42, vitesse: 0, vie: 0, dispersion: 0, guide: false, gel: { duree: 2, ralenti: 0.5 }, fleau: { longueur: 34, vitesse: 4.5, rayon: 5.5, prise: 9.5, rebond: 0.5, chaine: { degats: 6, epaisseur: 2.5 } } } as Arme
  const cg = { ...cfg, armes: [fleau] }
  const w = nouveauMonde(cg, 83)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const ids = faireNaitreLeSerpent(cg, w, [])
  for (let k = 0; k < 60 * 2; k++) {
    // (le vaisseau sur la queue : la chaîne et la masse la balaient)
    const q = w.ennemis.find((e) => e.id === ids.at(-1))!.corps
    w.vaisseau = { ...w.vaisseau, x: q.x, y: q.y, vx: 0, vy: 0 }
    avancerLeMonde(cg, w, 1 / 60, { x: 0, y: 0 })
  }
  const tete = w.ennemis.find((e) => e.id === ids[0])!
  const queue = w.ennemis.find((e) => e.id === ids.at(-1))
  verifier(`la jauge du Léviathan : le fléau givrant sur sa queue remplit celle de sa tête (${(tete.stagger ?? 0).toFixed(0)}, ou étourdie : ${(tete.stunA ?? 0) > w.t}), pas celle de la queue (${queue?.stagger ?? 0})`, ((tete.stagger ?? 0) > 0 || (tete.stunA ?? 0) > w.t) && (queue?.stagger ?? 0) === 0)
}

// LES ROCHES REBONDISSENT SUR LE LÉVIATHAN (Keko, 17/12 — voir `rebondirSurLeLeviathan`) : posée entre deux anneaux, et
// lancée sur lui, une roche en est sortie, sa vitesse renvoyée ; l'anneau n'a pas bougé
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 95)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const ids = faireNaitreLeSerpent(cfg, w, [])
  for (let k = 0; k < 60 * 30 && w.serpent?.naissance !== undefined; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const [a, b] = [5, 6].map((k) => w.ennemis.find((e) => e.id === ids[k])!)
  const nx = -(b.corps.y - a.corps.y)
  const ny = b.corps.x - a.corps.x
  const n = Math.hypot(nx, ny) || 1
  const roche: Ennemi = { id: 9960, corps: { ...nouveauVaisseau(), x: (a.corps.x + b.corps.x) / 2 + (nx / n) * 4, y: (a.corps.y + b.corps.y) / 2 + (ny / n) * 4, vx: (-nx / n) * 80, vy: (-ny / n) * 80 }, pv: 500, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: 12, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 500 } }
  w.ennemis.push(roche)
  // (le vaisseau près d'elle : loin de lui, une roche qui s'éloigne quitte le champ)
  w.vaisseau = { ...w.vaisseau, x: roche.corps.x + (nx / n) * 120, y: roche.corps.y + (ny / n) * 120, vx: 0, vy: 0 }
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const [a2, b2] = [5, 6].map((k) => w.ennemis.find((e) => e.id === ids[k])!)
  const ax = b2.corps.x - a2.corps.x
  const ay = b2.corps.y - a2.corps.y
  const u = Math.max(0, Math.min(1, ((roche.corps.x - a2.corps.x) * ax + (roche.corps.y - a2.corps.y) * ay) / (ax * ax + ay * ay)))
  const d = Math.hypot(roche.corps.x - (a2.corps.x + ax * u), roche.corps.y - (a2.corps.y + ay * u))
  const min = 12 + rayonDe(cfg, a2) * (1 - u) + rayonDe(cfg, b2) * u
  const renvoyee = roche.corps.vx * (-nx / n) + roche.corps.vy * (-ny / n) <= 0
  verifier(`les roches rebondissent sur le Léviathan : posée entre deux anneaux, elle en est sortie (${d.toFixed(1)} de son corps, ${min.toFixed(1)} au moins), sa vitesse renvoyée (${renvoyee})`, d >= min - 1 && renvoyee)
}

// L'ANNEAU ÉLECTRIQUE DU LÉVIATHAN (Keko, 17/12 — voir `serpent.attaques.etreinte`) : le tour fait, le vaisseau dedans,
// l'anneau se ferme et ne finit plus de lui-même ; la queue y tire son boulet ; on le casse — l'anneau vulnérable abattu —,
// ou on traverse l'électricité, blessé, et c'est fini
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const essai = (fin: 'reste' | 'casse' | 'traverse'): { ferme: number; fini: number; electrise: number; boulets: number; touche: boolean } => {
    const w = nouveauMonde(cfg, 91)
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    const ids = faireNaitreLeSerpent(cfg, w, [])
    const r = { ferme: -1, fini: -1, electrise: 0, boulets: 0, touche: false }
    let pos = { x: 0, y: 0 }
    for (let k = 0; k < 60 * 30 && r.fini < 0; k++) {
      const at = w.ennemis.find((e) => e.id === ids[0])?.attaque
      if (at?.sorte === 'etreinte' && at.ferme === true && r.ferme < 0) r.ferme = w.t
      if (r.ferme >= 0 && (at?.sorte !== 'etreinte' || at.phase !== 'agit')) r.fini = w.t
      if (r.ferme >= 0 && w.t - r.ferme > 6 && at?.sorte === 'etreinte' && at.cible !== undefined && at.cercle !== undefined) {
        if (fin === 'casse') {
          const q = w.ennemis.find((e) => e.id === at.anneau)
          if (q !== undefined) q.pv = 0
        }
        if (fin === 'traverse' && pos.x === 0 && pos.y === 0) {
          // (au milieu de la traînée, sur le cercle ; puis dehors)
          const q = w.ennemis.find((e) => e.id === ids[ids.length - 1])!
          const aq = Math.atan2(q.corps.y - at.cible.y, q.corps.x - at.cible.x)
          const a = aq - (at.sens ?? 1) * (at.trainee ?? 0) / 2
          pos = { x: at.cible.x + Math.cos(a) * at.cercle.r, y: at.cible.y + Math.sin(a) * at.cercle.r }
        } else if (fin === 'traverse') pos = { x: pos.x * 1.02, y: pos.y * 1.02 }
      }
      const coque0 = w.coque
      w.vaisseau = { ...w.vaisseau, x: pos.x, y: pos.y, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'etreinteElectrise') r.electrise++
        if (ev.type === 'serpentTire' && ev.gros === true && r.ferme >= 0) r.boulets++
      }
      if (r.ferme >= 0) r.touche ||= w.coque < coque0
    }
    return r
  }
  const reste = essai('reste')
  const casse = essai('casse')
  const traverse = essai('traverse')
  verifier(`l'anneau électrique : fermé (${reste.ferme >= 0}), immobile dedans il dure (${reste.fini < 0 ? 'toujours' : (reste.fini - reste.ferme).toFixed(1) + ' s'}), le boulet de la queue y tire (${reste.boulets}) ; l'anneau vulnérable cassé, fini (${casse.fini >= 0}, ${casse.electrise} électrisé) ; l'électricité traversée, électrisé (${traverse.electrise}) et fini (${traverse.fini >= 0})`,
    reste.ferme >= 0 && reste.fini < 0 && reste.boulets > 0 && casse.fini >= 0 && casse.electrise === 0 && traverse.electrise === 1 && traverse.fini >= 0)
}

// LES EFFETS FINISSENT, LE JOUEUR ABATTU (Keko, 17/12 : « quand je meurs, certains effets restent à l'infini ») : l'onde
// de choc déjà partie s'éteint ; le sillon accroché au vaisseau part avec lui
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9 }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 94)
  w.invasion.prochainA = 1e9
  w.ondes.push({ x: 0, y: 0, nee: 0, portee: 40, duree: 1, degats: 10, arme: 'x', deja: [] })
  w.sillons.push({ nee: 0, duree: 1e9 } as never)
  w.phase = 'perdu'
  w.invasion.retourA = 1e9
  for (let k = 0; k < 60 * 2; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`les effets finissent, le joueur abattu : ${w.ondes.length} onde de choc, ${w.sillons.length} sillon après 2 s`, w.ondes.length === 0 && w.sillons.length === 0)
}

// L'ARRIVÉE DU BOSS (Keko, 16/12 — voir `arriveeDuBoss`) : la barre au bout, le flot s'arrête ; le boss attend que le
// dernier ennemi soit abattu, puis naît
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 0, continu: { ...VAISSEAU.invasion.continu, actif: true } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const P = cfg.invasion.progression
  const w = nouveauMonde(cfg, 93)
  w.progression = { temps: P.duree, prochain: P.etapes.length, reussis: 0, resultats: [], enCours: null }
  w.invasion.prochainA = 0
  w.ennemis.push({ id: 9950, corps: { ...nouveauVaisseau(), x: 300, y: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } })
  for (let k = 0; k < 60 * 10; k++) {
    w.vaisseau = { ...w.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const pendant = w.ennemis.filter((e) => e.asteroide === undefined).length
  const attend = w.serpent === undefined && w.progression.attente != null
  w.ennemis = w.ennemis.filter((e) => e.id !== 9950)
  for (let k = 0; k < 10; k++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  verifier(`l'arrivée du boss : la barre au bout, un ennemi en vie, 10 s plus tard ${pendant} ennemi (le flot coupé) et le boss attend (${attend}) ; le dernier abattu, il naît (${w.serpent !== undefined})`, pendant === 1 && attend && w.serpent !== undefined)
}

// LE LÉVIATHAN REPENSÉ (Keko, 15/12 — voir `serpent.attaques.phases`, `etreinte`, `souffle`) : L'ÉTREINTE — sa tête fait le
// tour du vaisseau puis serre, son corps enroulé autour de lui ; LE RAYON CHARGÉ PAR SES ANNEAUX — plus lent, plus large et
// plus fort avec son corps entier qu'avec trois anneaux ; SES PHASES — il les annonce, et la tête seule n'a plus ni salve ni
// boulet, charge droit et balaie de son rayon
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  // (le vaisseau immobile au centre : la première attaque est l'étreinte — son corps entier, puis sept anneaux)
  // (… IL TOURNE TANT QU'ON EST DANS L'ANNEAU — Keko, 16/12 : `rester` secondes au centre, puis le vaisseau en sort)
  const etreinte = (garder: number, rester = 0): { r: number; arc: number; vitesse: number; mesure: number; parcouru: number; breche: number; touche: boolean } => {
    const w1 = nouveauMonde(cfg, 91)
    w1.invasion.prochainA = 1e9
    w1.prochainColosseA = 1e9
    w1.prochaineAverseA = 1e9
    const ids1 = faireNaitreLeSerpent(cfg, w1, [])
    for (let k = ids1.length - 1; k > garder; k--) {
      const e = w1.ennemis.find((x) => x.id === ids1[k])
      if (e !== undefined) e.pv = 0
      // (… LE SUIVANT N'EST VULNÉRABLE QU'APRÈS `serpent.relais` — Keko, 17/12)
      for (let q = 0; q < 40; q++) avancerLeMonde(cfg, w1, 1 / 60, { x: 0, y: 0 })
    }
    const r = { r: 0, arc: 0, vitesse: 0, mesure: 0, parcouru: 0, breche: 0, touche: false }
    const coque0 = w1.coque
    let tourneDepuis = -1
    for (let k = 0; k < 60 * 30 && r.breche === 0; k++) {
      const at0 = w1.ennemis.find((e) => e.id === ids1[0])?.attaque
      if (at0?.sorte === 'etreinte' && at0.tourne === true && tourneDepuis < 0) tourneDepuis = w1.t
      const sorti = tourneDepuis >= 0 && w1.t - tourneDepuis >= rester && (at0?.parcouru ?? 0) >= Math.PI * 2
      if (!sorti) r.touche ||= w1.coque < coque0
      w1.vaisseau = { ...w1.vaisseau, x: sorti ? 900 : 0, y: 0, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w1, 1 / 60, { x: 0, y: 0 })
      const tete = w1.ennemis.find((e) => e.id === ids1[0])!
      const at = tete.attaque
      if (at?.sorte === 'etreinte' && at.cercle !== undefined) Object.assign(r, at.cercle)
      if (at?.sorte === 'etreinte' && at.tourne === true && at.cible !== undefined) {
        r.mesure = Math.max(r.mesure, Math.hypot(tete.corps.x - at.cible.x, tete.corps.y - at.cible.y))
        r.parcouru = at.parcouru ?? 0
      }
      // (l'arc fini : la plus large brèche entre deux segments voisins autour du centre, bord à bord)
      if (at?.sorte === 'etreinte' && at.phase === 'repos' && at.cible !== undefined) {
        const ce = at.cible
        const segs = ids1.map((id) => w1.ennemis.find((x) => x.id === id)).filter((e): e is Ennemi => e !== undefined && Math.hypot(e.corps.x - ce.x, e.corps.y - ce.y) < r.r + 40)
        const an = segs.map((e) => ({ a: Math.atan2(e.corps.y - ce.y, e.corps.x - ce.x), r: rayonDe(cfg, e) })).sort((p1, p2) => p1.a - p2.a)
        for (let q = 0; q < an.length; q++) {
          const p2 = an[(q + 1) % an.length]
          const da = (p2.a - an[q].a + Math.PI * 4) % (Math.PI * 2) || Math.PI * 2
          r.breche = Math.max(r.breche, da * r.r - an[q].r - p2.r)
        }
      }
    }
    return r
  }
  const plein = etreinte(99)
  const sept = etreinte(7)
  const reste = etreinte(99, 6)
  verifier(`l'étreinte du Léviathan : corps entier, un cercle de ${Math.round(plein.r)} (mesuré ${Math.round(plein.mesure)}), son arc ${(plein.parcouru / Math.PI / 2).toFixed(2)} tour, à ${plein.vitesse}, une brèche de ${Math.round(plein.breche)} bord à bord ; sept anneaux : ${Math.round(sept.r)}, ${(sept.arc / Math.PI / 2).toFixed(2)} tour, à ${sept.vitesse}, brèche de ${Math.round(sept.breche)} ; le vaisseau au centre jamais touché (${!plein.touche && !sept.touche}) ; resté 6 s dans l'anneau, il y a tourné ${(reste.parcouru / Math.PI / 2).toFixed(2)} tours, puis s'est arrêté (${reste.breche > 0})`,
    Math.abs(plein.mesure - plein.r) < 4 && Math.abs(plein.parcouru - Math.PI * 2) < 0.1 && plein.r > sept.r && sept.vitesse > plein.vitesse && sept.arc < plein.arc && plein.breche > 4 * cfg.rayon && sept.breche > plein.breche && !plein.touche && !sept.touche && reste.parcouru > Math.PI * 2 + 0.5 && reste.breche > 0)
  // (LE RAYON, À SON CORPS : on le lit sur l'attaque qu'il prépare ; puis la tête seule)
  const rayon = (garder: number): { prep: number; largeur: number; degats: number; sortes: string[]; boulets: number; phases: number[]; balaie: boolean } => {
    const w2 = nouveauMonde(cfg, 92)
    w2.invasion.prochainA = 1e9
    w2.prochainColosseA = 1e9
    w2.prochaineAverseA = 1e9
    const ids2 = faireNaitreLeSerpent(cfg, w2, [])
    for (let k = 0; k < 60 * 2; k++) avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 })
    const r = { prep: 0, largeur: 0, degats: 0, sortes: [] as string[], boulets: 0, phases: [] as number[], balaie: false }
    for (let k = ids2.length - 1; k > garder; k--) {
      const e = w2.ennemis.find((x) => x.id === ids2[k])
      if (e !== undefined) e.pv = 0
      // (… LE SUIVANT N'EST VULNÉRABLE QU'APRÈS `serpent.relais` — Keko, 17/12)
      for (let q = 0; q < 40; q++) for (const ev of avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'serpentPhase') r.phases.push(ev.phase)
    }
    let cap0: number | null = null
    for (let k = 0; k < 60 * 40; k++) {
      // (… L'ANNEAU FERMÉ : le vaisseau en sort — Keko, 17/12)
      const at2 = w2.ennemis.find((e) => e.id === ids2[0])?.attaque
      w2.vaisseau = { ...w2.vaisseau, x: at2?.sorte === 'etreinte' && at2.ferme === true ? 900 : 0, y: 0, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w2, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (ev.type === 'colossePrepare' && ev.id === ids2[0]) r.sortes.push(ev.attaque ?? ev.sorte)
        if (ev.type === 'serpentTire' && ev.gros === true) r.boulets++
        if (ev.type === 'serpentPhase') r.phases.push(ev.phase)
      }
      const at = w2.ennemis.find((e) => e.id === ids2[0])?.attaque
      if (at?.sorte === 'large' && at.phase === 'prepare' && r.prep === 0 && w2.serpent?.essaim === undefined) (r.prep = at.prep ?? 0), (r.largeur = at.largeur ?? 0), (r.degats = at.degats ?? 0)
      if (at?.sorte === 'large' && at.phase === 'agit') {
        const a = Math.atan2(at.dy, at.dx)
        cap0 ??= a
        if (Math.abs(Math.atan2(Math.sin(a - cap0), Math.cos(a - cap0))) > 1) r.balaie = true
      }
    }
    return r
  }
  const entier = rayon(99)
  const huit = rayon(8)
  const deux7 = rayon(7)
  const trois = rayon(3)
  const seule = rayon(0)
  // (… LE MÊME EN PHASE 1, sept anneaux cassés — Keko, 17/12 — ; plus fin, plus rapide, moins fort en phase 2, ET LE MÊME
  // TOUTE LA PHASE 2, quels que soient les anneaux — Keko, 17/12)
  verifier(`… le rayon à son corps : entier, ${entier.prep.toFixed(1)} s, ${entier.largeur.toFixed(0)} de large, ${entier.degats.toFixed(1)} morsures ; sept anneaux cassés (phase 1), ${huit.prep.toFixed(1)} s, ${huit.largeur.toFixed(0)}, ${huit.degats.toFixed(1)} ; phase 2, sept anneaux, ${deux7.prep.toFixed(1)} s, ${deux7.largeur.toFixed(0)}, ${deux7.degats.toFixed(1)}, trois anneaux, ${trois.prep.toFixed(1)} s, ${trois.largeur.toFixed(0)}, ${trois.degats.toFixed(1)}`,
    deux7.prep === trois.prep && deux7.largeur === trois.largeur && deux7.degats === trois.degats && huit.prep === entier.prep && huit.largeur === entier.largeur && huit.degats === entier.degats && entier.prep > trois.prep && entier.largeur > trois.largeur && entier.degats > trois.degats)
  verifier(`… ses phases annoncées (trois anneaux : ${trois.phases.join(', ') || 'aucune'} ; la tête seule : ${seule.phases.join(', ')}) ; la tête seule : ${[...new Set(seule.sortes)].join(', ')}, ${seule.boulets} boulet, son rayon balaie (${seule.balaie})`,
    trois.phases.join() === '2' && seule.phases.join() === '2,3' && seule.sortes.length >= 2 && seule.sortes.every((x) => x === 'charge' || x === 'large') && seule.boulets === 0 && seule.balaie)

  // L'ESSAIM DE LA PHASE 2 (Keko, 18/12 — voir `serpent.attaques.essaim`) : il éclate, ses anneaux dérivent autour de la tête
  // sans se chevaucher et tirent chacun pour soi, la tête au petit laser ; l'anneau vulnérable abattu, il se recompose
  {
    const E = cfg.invasion.serpent.attaques.essaim
    const w3 = nouveauMonde(cfg, 93)
    w3.invasion.prochainA = 1e9
    w3.prochainColosseA = 1e9
    w3.prochaineAverseA = 1e9
    const ids3 = faireNaitreLeSerpent(cfg, w3, [])
    for (let k = 0; k < 60 * 2; k++) avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
    for (let k = ids3.length - 1; k > 7; k--) {
      const e = w3.ennemis.find((x) => x.id === ids3[k])
      if (e !== undefined) e.pv = 0
      for (let q = 0; q < 40; q++) avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
    }
    const tete3 = w3.ennemis.find((e) => e.id === ids3[0])!
    tete3.attaque = undefined
    tete3.coups = 0
    tete3.attaqueA = w3.t
    let eclateA = -1
    let ecartMin = 1e9
    let loinMax = 0
    const tireurs = new Set<number>()
    const lasers: number[] = []
    let tirs3 = 0
    let tirsDepuis = -1
    let tirsJusque = -1
    for (let k = 0; k < 60 * 16; k++) {
      w3.vaisseau = { ...w3.vaisseau, x: 0, y: 0, vx: 0, vy: 0 }
      for (const ev of avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 }).evenements) if (ev.type === 'serpentTire' && ev.gros !== true && w3.serpent?.essaim !== undefined) {
        tireurs.add(ev.id)
        // (les tirs en régime, après le premier tour de l'essaim)
        if (eclateA > 0 && w3.t - eclateA >= E.laser.premiere + 7 / E.tir.parSeconde) tirs3++, (tirsDepuis = tirsDepuis < 0 ? w3.t : tirsDepuis), (tirsJusque = w3.t)
      }
      const es = w3.serpent?.essaim
      if (es === undefined) continue
      if (eclateA < 0) eclateA = w3.t
      const at = w3.ennemis.find((e) => e.id === ids3[0])?.attaque
      if (at?.sorte === 'large' && at.phase === 'prepare' && !lasers.includes(at.depuis)) lasers.push(at.depuis), lasers.push(at.largeur ?? 0)
      if (w3.t - eclateA < 2) continue
      const corps = es.parts.map((x) => w3.ennemis.find((e) => e.id === x.id)!)
      for (const a of corps) {
        loinMax = Math.max(loinMax, Math.hypot(a.corps.x - tete3.corps.x, a.corps.y - tete3.corps.y))
        for (const b of corps) if (a !== b) ecartMin = Math.min(ecartMin, Math.hypot(a.corps.x - b.corps.x, a.corps.y - b.corps.y) - rayonDe(cfg, a) - rayonDe(cfg, b))
      }
    }
    const vulnerable = w3.ennemis.find((e) => e.id === w3.serpent?.essaim?.anneau)
    if (vulnerable !== undefined) vulnerable.pv = 0
    let recompose = -1
    for (let k = 0; k < 60 * 4 && recompose < 0; k++) {
      avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
      if (w3.serpent?.essaim === undefined) recompose = k / 60
    }
    // (recomposé : chaque anneau à sa place, l'écart d'un anneau au suivant)
    const vivants3 = ids3.map((id) => w3.ennemis.find((e) => e.id === id)).filter((e) => e !== undefined)
    const pas = vivants3.slice(1).map((e, k) => Math.hypot(e!.corps.x - vivants3[k]!.corps.x, e!.corps.y - vivants3[k]!.corps.y))
    const largeurs = lasers.filter((_, k) => k % 2 === 1)
    const parSeconde = (tirs3 - 1) / Math.max(0.01, tirsJusque - tirsDepuis)
    verifier(`… l'essaim de la phase 2 : éclaté à ${eclateA.toFixed(1)} s, ses anneaux à ${Math.round(loinMax)} au plus de la tête (≤ ${E.rayon[1] + 70}, la tête nage), jamais chevauchés (au plus près ${ecartMin.toFixed(1)} bord à bord), ${tireurs.size} anneaux sur 7 ont tiré, ${parSeconde.toFixed(2)} tirs par seconde pour tout l'essaim (${E.tir.parSeconde} voulus), ${largeurs.length} petits lasers (${largeurs.join(', ')} de large) ; l'anneau vulnérable abattu, recomposé en ${recompose.toFixed(2)} s, ses anneaux à ${Math.round(Math.min(...pas))}–${Math.round(Math.max(...pas))} l'un de l'autre`,
      eclateA > 0 && loinMax <= E.rayon[1] + 70 && ecartMin > -2 && tireurs.size >= 5 && Math.abs(parSeconde / E.tir.parSeconde - 1) < 0.35 && largeurs.length >= 3 && largeurs.every((x) => x === E.laser.largeur) && recompose > 0 && Math.max(...pas) < cfg.invasion.serpent.ecart * 1.3)
  }
}

// LE BOULET DU LÉVIATHAN (Keko, 03/12 — voir `serpent.attaques.boulet`) : sa quatrième attaque, après le souffle ; une
// seule boule, très grosse, tirée de sa queue
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 86)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const ids = faireNaitreLeSerpent(cfg, w, [])
  let boulets = 0
  let deLaQueue = true
  let rayon = 0
  let charges = 0
  let teteBoulet = false
  // (HORS DU CYCLE DE LA TÊTE — Keko, 12/12 : d'abord loin de la queue, 20 s, rien ; puis tout près d'elle)
  const B = cfg.invasion.serpent.attaques.boulet
  for (let k = 0; k < 60 * 65 && boulets === 0; k++) {
    const q = w.ennemis.find((e) => e.id === ids[ids.length - 1])!
    const loin = k < 60 * 20
    const a = Math.atan2(q.corps.y, q.corps.x)
    const d = loin ? B.portee + 200 : B.portee / 2
    w.vaisseau = { ...w.vaisseau, x: q.corps.x + Math.cos(a) * d, y: q.corps.y + Math.sin(a) * d, vx: 0, vy: 0 }
    // (… HORS DE L'ÉTREINTE : dedans, il vise à toute distance — Keko, 17/12)
    const etr = w.ennemis.find((e) => e.id === ids[0])?.attaque
    const enEtreinte = etr?.sorte === 'etreinte' && etr.phase !== 'repos'
    for (const ev of avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (ev.type === 'bouletSeCharge' && loin && !enEtreinte) charges++
      if (ev.type === 'serpentTire' && ev.gros === true) (boulets++, (deLaQueue &&= ev.id === ids[ids.length - 1]), (rayon = Math.max(0, ...w.tirs.map((t) => t.gros ?? 0))))
    }
    if ((w.ennemis.find((e) => e.id === ids[0])?.attaque?.sorte as string) === 'boulet') teteBoulet = true
  }
  verifier(`le boulet du Léviathan : tiré (${boulets}), de sa queue (${deLaQueue}), une boule de ${rayon} de rayon (${B.gros})`, boulets === 1 && deLaQueue && rayon === B.gros)
  verifier(`… hors du cycle de la tête (${!teteBoulet}), et seulement le vaisseau à ${B.portee} de la queue (loin : ${charges} charge)`, !teteBoulet && charges === 0)
  // (… IL TRAVERSE TOUT — Keko, 12/12 : il blesse le vaisseau une fois, continue, et s'efface loin de lui)
  const boule = w.tirs.find((t) => t.transperce !== undefined)
  let traverse = false
  let efface = false
  const v0 = { ...w.vaisseau }
  for (let k = 0; k < 60 * 8 && boule !== undefined && !efface; k++) {
    w.vaisseau = { ...w.vaisseau, x: v0.x, y: v0.y, vx: 0, vy: 0 }
    w.ennemis = w.ennemis.filter((e) => e.sorte !== 'serpent')
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (boule.transperce!.vaisseau && w.tirs.includes(boule)) traverse = true
    if (!w.tirs.includes(boule)) efface = Math.hypot(boule.x - v0.x, boule.y - v0.y) > B.horsDeVue - 5
  }
  verifier(`… le boulet traverse le vaisseau (${traverse}) et s'efface au-delà de ${B.horsDeVue} (${efface})`, traverse && efface)
}

// LE LÉVIATHAN AU BORD DE L'ARÈNE (Keko, 29/11 : « si le boss charge dans le vortex, ça peut le faire buger ? ») : le vaisseau
// collé au bord, il charge vers lui ; sa charge s'arrête au bord, la tempête ne le tue pas
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: true }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 83)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  const bord = cfg.arene.rayon - 30
  w.vaisseau = { ...w.vaisseau, x: bord, y: 0 }
  const ids = faireNaitreLeSerpent(cfg, w, [])
  let plusLoin = 0
  for (let k = 0; k < 60 * 40; k++) {
    w.vaisseau = { ...w.vaisseau, x: bord, y: 0, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    const t0 = w.ennemis.find((e) => e.id === ids[0])
    if (t0 !== undefined) plusLoin = Math.max(plusLoin, Math.hypot(t0.corps.x, t0.corps.y) - cfg.arene.rayon)
  }
  const restent = ids.filter((id) => w.ennemis.some((e) => e.id === id)).length
  verifier(`le Léviathan au bord de l'arène : ${restent}/${ids.length} segments restent en 40 s, sa tête au plus à ${Math.round(plusLoin)} dans la tempête`, restent === ids.length && plusLoin < 40)
}

// LES SUPER CRISTAUX (Keko, 02/12 — voir `invasion.superCristal`) : le Léviathan en lâche cinq à la mort de son dernier
// segment, et pas avant ; un mini-boss deux ; une roche violette deux à six, petite ou grosse, qu'elle porte sertis, et pas un vert ; une
// géante, un insecte, aucun
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 84)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  w.intouchableJusque = Infinity
  const ids = faireNaitreLeSerpent(cfg, w, [])
  for (let i = 0; i < 60 * 8; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const supers = () => w.pepites.filter((p) => p.super === true).length
  let avant = 0
  for (let k = ids.length - 1; k >= 0; k--) {
    // (… LE SUIVANT N'EST VULNÉRABLE QU'APRÈS `serpent.relais` — Keko, 17/12)
    if (k < ids.length - 1) for (let q = 0; q < 40; q++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    if (k === 0) avant = supers()
    const e = w.ennemis.find((o) => o.id === ids[k])
    if (e !== undefined) e.pv = 0
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const apres = supers()
  const S = cfg.invasion.superCristal
  const valeur = w.pepites.find((p) => p.super === true)?.valeur
  const faux = (o: Partial<Ennemi>) => o as Ennemi
  const [Vp, V] = [cfg.derive.violette.petite, cfg.derive.violette.grosse]
  const roche = (rayon: number, violette = false) => faux({ asteroide: { rayon, pvMax: 1, graine: 1, angle0: 0, vitesseAngulaire: 0, ...(violette ? { violette: true } : {}) } as never })
  const mini = superCristauxDe(cfg, faux({ grand: true }))
  const geante = superCristauxDe(cfg, roche(cfg.derive.tailles.geante))
  const [petiteV, grosseV] = [superCristauxDe(cfg, roche(Vp.rayonMin, true)), superCristauxDe(cfg, roche(V.rayonMax, true))]
  const insecte = superCristauxDe(cfg, faux({}))
  const sertisV = gemmesSerties(cfg, V.rayonMax, 30, true)
  const sertisG = gemmesSerties(cfg, cfg.derive.tailles.geante, 30)
  // (une violette abattue : ses super cristaux, pas un vert)
  const w3 = nouveauMonde(cfg, 85)
  w3.ennemis.push({ id: 999, corps: { ...nouveauVaisseau(), x: 300, y: 0 }, pv: 0, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, grand: true, asteroide: { rayon: V.rayonMax, graine: 3, angle0: 0, vitesseAngulaire: 0, pvMax: 100, violette: true } })
  avancerLeMonde(cfg, w3, 1 / 60, { x: 0, y: 0 })
  const lachesV = w3.pepites.filter((p) => p.super === true).length
  const vertsV = w3.pepites.filter((p) => p.super !== true && (p.valeur ?? 0) > 0).length
  verifier(`les super cristaux : le Léviathan ${avant} avant son dernier segment, ${apres} à sa mort (valeur ${valeur}) ; un mini-boss ${mini} ; une roche violette ${petiteV} à ${grosseV} (sertis ${sertisV.join(',')}), abattue ${lachesV} violets et ${vertsV} verts ; une géante ${geante} (sertis ${sertisG.join(',')}), un insecte ${insecte}`,
    avant === 0 && apres === S.boss && valeur === S.valeur && mini === S.miniBoss && petiteV === cristauxDeLaViolette(cfg, Vp.rayonMin) && grosseV === cristauxDeLaViolette(cfg, V.rayonMax) && sertisV.length === grosseV && sertisV.every((v) => v === S.valeur) && lachesV === grosseV && vertsV === 0 && geante === 0 && !sertisG.includes(S.valeur) && insecte === 0)
}

// LES ROCHES VIOLETTES EN VOL (Keko, 02/12 — voir `derive.violette`) : la petite plus rapide que toute roche courante et
// un peu plus solide qu'une verte de sa taille ; la grosse aussi plus rapide qu'une courante, bien plus solide
{
  const base = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } } } as ConfigVaisseau
  const D = base.derive
  const cfg = { ...base, derive: { ...D, active: true, premier: 0, tousMin: 0.05, tousMax: 0.05, max: 400, violette: { ...D.violette, part: 1, petite: { ...D.violette.petite, apres: 0 }, grosse: { ...D.violette.grosse, apres: 0 } } } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 86)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  // (leur vitesse à la naissance : ensuite, elles se heurtent entre elles)
  const nees = new Map<number, number>()
  for (let i = 0; i < 60 * 6; i++) {
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    for (const e of w.ennemis) if (e.asteroide?.violette === true && !nees.has(e.id)) nees.set(e.id, Math.hypot(e.corps.vx, e.corps.vy))
  }
  const vs = w.ennemis.filter((e) => e.asteroide?.violette === true)
  const P = D.violette.petite
  const [petites, grosses] = [vs.filter((e) => e.asteroide!.rayon <= P.rayonMax), vs.filter((e) => e.asteroide!.rayon > P.rayonMax)]
  const solidite = (e: Ennemi) => e.asteroide!.pvMax / (D.pvA10 * (e.asteroide!.rayon / 10) ** D.exposant)
  // (la médiane : nées serrées pour l'essai, quelques-unes se heurtent dès la première image)
  const vMin = [...nees.values()].sort((u, v) => u - v)[Math.floor(nees.size / 2)]
  verifier(`les roches violettes en vol : ${petites.length} petites, ${grosses.length} grosses ; à leur naissance, ${Math.round(vMin)} en médiane (une courante ${D.vitesseMax} au plus) ; ×${solidite(petites[0]).toFixed(1)} et ×${solidite(grosses[0]).toFixed(1)} la vie d'une verte de leur taille`,
    petites.length > grosses.length && grosses.length > 0 && vMin > D.vitesseMax && Math.abs(solidite(petites[0]) - P.solidite) < 0.01 && Math.abs(solidite(grosses[0]) - D.violette.grosse.solidite) < 0.01)
}

// LES ROCHES VIOLETTES, UN OBJET DE FIN DE PARTIE (Keko, 02/12 — voir `derive.violette`) : au moins deux fois la vie d'une
// verte de leur taille ; plus rentables par point de vie qu'une verte, LA GROSSE PLUS QUE LA PETITE, à toutes les tailles ;
// aucune avant 10 minutes, aucune grosse avant 15
{
  const cfg = VAISSEAU as ConfigVaisseau
  const D = cfg.derive
  const [P, G] = [D.violette.petite, D.violette.grosse]
  // (l'expérience par point de vie, rapportée à celle d'une verte)
  const parPv = (V: typeof P, r: number) => (cristauxDeLaViolette(cfg, r) * cfg.invasion.superCristal.valeur) / (D.pvA10 * (r / 10) ** D.exposant * V.solidite) / D.pepitesParPv
  const rp = [P.rayonMin, (P.rayonMin + P.rayonMax) / 2, P.rayonMax].map((r) => parPv(P, r))
  const rg = [G.rayonMin, (G.rayonMin + G.rayonMax) / 2, G.rayonMax].map((r) => parPv(G, r))
  // (le calendrier : des roches serrées, une sur deux violette, mesurées à 9, 14 et 16 minutes)
  const base = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } } } as ConfigVaisseau
  const vues = (t0: number) => {
    const c2 = { ...base, derive: { ...base.derive, active: true, premier: 0, tousMin: 0.05, tousMax: 0.05, max: 400, violette: { ...D.violette, part: 0.5 } } } as ConfigVaisseau
    const w = nouveauMonde(c2, 87)
    w.t = t0
    w.invasion.prochainA = 1e9
    w.prochainColosseA = 1e9
    w.prochaineAverseA = 1e9
    for (let i = 0; i < 60 * 3; i++) avancerLeMonde(c2, w, 1 / 60, { x: 0, y: 0 })
    const vs = w.ennemis.filter((e) => e.asteroide?.violette === true)
    return [vs.filter((e) => e.asteroide!.rayon <= P.rayonMax).length, vs.filter((e) => e.asteroide!.rayon > P.rayonMax).length]
  }
  const [a9, a14, a16] = [vues(9 * 60), vues(14 * 60), vues(16 * 60)]
  const f = (xs: number[]) => xs.map((x) => '×' + x.toFixed(2)).join(' ')
  verifier(`les roches violettes, en fin de partie : ×${P.solidite} et ×${G.solidite} la vie d'une verte ; par point de vie, la petite ${f(rp)}, la grosse ${f(rg)} ; petites / grosses à 9 min ${a9.join(' / ')}, à 14 min ${a14.join(' / ')}, à 16 min ${a16.join(' / ')}`,
    P.solidite >= 2 && G.solidite >= 2 && Math.min(...rp) > 1 && Math.min(...rg) > Math.max(...rp) && a9[0] + a9[1] === 0 && a14[0] > 0 && a14[1] === 0 && a16[1] > 0)
}

// LA RECHARGE D'UNE VIE, À PLUSIEURS, À ZÉRO VIE (Keko, 05/12 — voir `invasion.recharge`) : à deux, l'équipage sans vie, une
// vie revient après 60 s ; à nouveau à zéro, après 80 s ; avec une vie, la jauge ne court pas ; SEUL AUSSI (Keko, 10/12 :
// « il faudrait que ce soit aussi le cas en solo ») : une vie après 60 s
{
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, armes: [], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false }, continu: { ...VAISSEAU.invasion.continu, actif: false } }, derive: { ...VAISSEAU.derive, active: false } }
  const w = nouveauMonde(cfg, 46)
  ajouterUnPilote(cfg, w, 3000, 0)
  w.invasion.vies = 0
  const p1 = etatDuPilote(w, 1)
  p1.phase = 'perdu'
  const pas = 1 / 20
  let aTous = 0
  const jusquA = (): number => {
    let s = 0
    for (let i = 0; i < 20 * 200 && w.invasion.vies === 0; i++) {
      const r = avancerLEquipage([cfg, cfg], w, pas, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
      s += pas
      if (r.evenements.every((ev) => ev.some((e) => e.type === 'vieRechargee'))) aTous += 1
    }
    return Math.round(s)
  }
  const premiere = jusquA()
  w.invasion.vies = 0
  const seconde = jusquA()
  // (une vie en poche : rien ne court)
  for (let i = 0; i < 20 * 5; i++) avancerLEquipage([cfg, cfg], w, pas, [{ x: 0, y: 0 }, { x: 0, y: 0 }], undefined, false)
  const auRepos = w.invasion.recharge === undefined && w.invasion.vies === 1
  // (seul : jamais)
  const s = nouveauMonde(cfg, 47)
  s.invasion.vies = 0
  for (let i = 0; i < 20 * 70; i++) avancerLeMonde(cfg, s, pas, { x: 0, y: 0 })
  verifier(`la recharge des vies : à deux, sans vie, une vie après ${premiere} s (60), la suivante après ${seconde} s (80) ; avec une vie, la jauge au repos (${auRepos}) ; seul, ${s.invasion.vies} vie après 70 s (1) ; l'annonce aux deux joueurs ${aTous} fois (2)`,
    aTous === 2 && premiere === 60 && seconde === 80 && auRepos && s.invasion.vies === 1)
}

// L'ÉTAT DE FEU EST LE MÊME QUELLE QUE SOIT LA SOURCE (Keko, 05/12 — voir `brulerLEnnemi`) : au vortex (20/s, 6 s), un
// insecte dans le cône d'un lance-flammes sans dégâts propres perd 20/s PENDANT le contact, puis 6 s après ; abattu, le
// joueur ne fige pas les brûlures
{
  const flammes: Arme = { id: 'flammes', cadence: 0.1, degats: 0, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 2, dpsBrulure: 2 } }
  const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, armes: [flammes], brulureDesEtats: 20, dureeDesEtats: 6, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } }
  const w = nouveauMonde(cfg, 48)
  w.invasion.prochainA = 1e9
  const e: Ennemi = { id: 9800, corps: { ...nouveauVaisseau(), x: 20, y: 0 }, pv: 1e6, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
  w.ennemis.push(e)
  const pas = 1 / 60
  const devant = (): { x: number; y: number } => ({ x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * 20, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * 20 })
  for (let i = 0; i < 120; i++) (e.corps = { ...e.corps, ...devant(), vx: 0, vy: 0 }), avancerLeMonde(cfg, w, pas, { x: 0, y: 0 })
  const auContact = 1e6 - e.pv
  const resteA = (e.bruleA ?? 0) - w.t
  // (il sort du cône : 6 s de brûlure, le joueur abattu au milieu)
  e.corps = { ...e.corps, x: 2000, y: 0 }
  const avant = e.pv
  for (let i = 0; i < 180; i++) (e.corps = { ...e.corps, x: 2000, y: 0, vx: 0, vy: 0 }), avancerLeMonde(cfg, w, pas, { x: 0, y: 0 })
  w.phase = 'perdu'
  w.invasion.retourA = 1e9
  for (let i = 0; i < 300; i++) (e.corps = { ...e.corps, x: 2000, y: 0, vx: 0, vy: 0 }), avancerLeMonde(cfg, w, pas, { x: 0, y: 0 })
  const apres = avant - e.pv
  verifier(`l'état de feu, le même partout : dans le cône 2 s, ${auContact.toFixed(1)} de brûlure (40), son état ${resteA.toFixed(2)} s (6) ; sorti, ${apres.toFixed(1)} en 8 s, abattu au milieu (120 : 6 s)`,
    Math.abs(auContact - 40) < 1.5 && Math.abs(resteA - 6) < 0.05 && Math.abs(apres - 120) < 1.5)
}

// LE LANCE-FLAMMES PAR COUPS (Keko, 05/12 — voir `TIC_DE_LA_FLAMME`) : 60/s au départ, en coups de 6 toutes les 0,1 s ; la
// carte « Cadence / durée » +100 % double le rythme, 120/s ; « Zone / portée » +100 % ouvre le cône du double, au plus un
// demi-cercle ; chaque coup tire son critique, au facteur de toutes les armes
{
  const flammes: Arme = { id: 'flammes', cadence: 0.1, degats: 60, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0 } }
  const mesurer = (arme: Arme, toujours = false): { perdu: number; critiques: number } => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, armes: [arme], critiqueToujours: toujours, champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } }
    const w = nouveauMonde(cfg, 49)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 9810, corps: nouveauVaisseau(), pv: 1e7, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    let critiques = 0
    for (let i = 0; i < 120; i++) {
      e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * 20, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * 20, vx: 0, vy: 0 }
      critiques += avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 }).evenements.filter((x) => x.type === 'ennemiTouche' && x.critique).length
    }
    return { perdu: 1e7 - e.pv, critiques }
  }
  const base = mesurer(flammes)
  const vite = mesurer(armeAmelioree(flammes, 'cadence', 1))
  const crit = mesurer(flammes, true)
  const large = armeAmelioree(flammes, 'portee', 1)
  const tresLarge = armeAmelioree(flammes, 'portee', 4)
  verifier(`le lance-flammes par coups : ${Math.round(base.perdu)} en 2 s (120), ${base.critiques} critique ; cadence +100 %, ${Math.round(vite.perdu)} (240) ; tout critique, ${Math.round(crit.perdu)} (240, facteur 2) en ${crit.critiques} coups signalés (20) ; zone +100 %, le demi-cône ${large.flamme?.cone.toFixed(3)} (0,707 — la zone est dégressive) et la portée ${large.portee.toFixed(1)} (56,6) ; +400 %, ${tresLarge.flamme?.cone.toFixed(2)} (1,12, au plus 1,57)`,
    Math.abs(base.perdu - 120) <= 6 && base.critiques === 0 && Math.abs(vite.perdu - 240) <= 12 && Math.abs(crit.perdu - 240) <= 12 && crit.critiques >= 19 && crit.critiques <= 21 && Math.abs((large.flamme?.cone ?? 0) - 0.5 * Math.SQRT2) < 1e-9 && Math.abs(large.portee - 40 * Math.SQRT2) < 1e-9 && Math.abs((tresLarge.flamme?.cone ?? 0) - 0.5 * Math.sqrt(5)) < 1e-9)
}

// LE LANCE-FLAMMES CRACHE DÈS QU'UN INSECTE EST À SA PORTÉE (Keko, 05/12 : « as-tu bien augmenté proportionnellement le
// moment où il se met à tirer ? ») : celui du catalogue, 55 — un insecte dont le bord est à 54 de la bouche brûle, à 56 non
{
  const flammes = { ...pieceDe('arme-flammes')!.arme!, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0 } }
  const touche = (bord: number): boolean => {
    const cfg: ConfigVaisseau = { ...VAISSEAU, coque: 1e12, armes: [flammes], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } }
    const w = nouveauMonde(cfg, 50)
    w.invasion.prochainA = 1e9
    const e: Ennemi = { id: 9811, corps: nouveauVaisseau(), pv: 1e7, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 }
    w.ennemis.push(e)
    const d = bord + rayonDe(cfg, e)
    for (let i = 0; i < 30; i++) {
      e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * d, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * d, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    }
    return e.pv < 1e7
  }
  verifier(`le lance-flammes crache à sa portée (${flammes.portee}) : à 54 du bord, ${touche(54) ? 'touché' : 'rien'} ; à 56, ${touche(56) ? 'touché' : 'rien'}`, flammes.portee === 55 && touche(54) && !touche(56))
}

// LE CHALUMEAU ET LA COMÈTE (Keko, 05/12 — voir `Arme.flamme.jet`, `Arme.flamme.chemin`) : seul à portée du jet, un insecte
// à 70 — au-delà des 55 du cône — prend 2,5 fois la flamme ; un second à côté, le cône se rouvre et ne l'atteint plus ;
// en volant, la Comète sème des flaques de feu qui brûlent ce qui passe derrière
{
  const base: Arme = { id: 'flammes', cadence: 0.1, degats: 60, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0, jet: { cone: 0.1, portee: 1.5, facteur: 2.5 } } }
  const cfgDe = (arme: Arme): ConfigVaisseau => ({ ...VAISSEAU, coque: 1e12, armes: [arme], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false }, ennemi: { ...VAISSEAU.ennemi, apparait: 1e9, poussee: 0, vitesseMax: 0 } })
  const insecte = (id: number): Ennemi => ({ id, corps: nouveauVaisseau(), pv: 1e7, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 }, mordA: 1e9 })
  const jet = (bord: number, voisin: boolean): { perdu: number; enJet: boolean; vise: number } => {
    const cfg = cfgDe(base)
    const w = nouveauMonde(cfg, 51)
    w.invasion.prochainA = 1e9
    const e = insecte(9820)
    const f = insecte(9821)
    w.ennemis.push(e)
    if (voisin) w.ennemis.push(f)
    const d = bord + rayonDe(cfg, e)
    let enJet = false
    let vise = 0
    for (let i = 0; i < 120; i++) {
      e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * d, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * d, vx: 0, vy: 0 }
      f.corps = { ...f.corps, x: w.vaisseau.x - Math.cos(w.vaisseau.cap) * 30, y: w.vaisseau.y - Math.sin(w.vaisseau.cap) * 30, vx: 0, vy: 0 }
      avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
      enJet = w.jet === true
      // (le jet se dessine vers sa cible : l'écart entre `jetCap` et la direction de la buse à elle)
      const vv = w.vaisseau
      if (w.jetCap !== undefined) vise = Math.max(vise, Math.abs(Math.atan2(Math.sin(w.jetCap - Math.atan2(e.corps.y - vv.y, e.corps.x - vv.x)), Math.cos(w.jetCap - Math.atan2(e.corps.y - vv.y, e.corps.x - vv.x)))))
    }
    return { perdu: 1e7 - e.pv, enJet, vise }
  }
  const seul = jet(70, false)
  const deux = jet(70, true)
  const deuxPres = jet(20, true)
  verifier(`le Chalumeau : seul, à 70, ${Math.round(seul.perdu)} en 2 s (300, en jet : ${seul.enJet}, visé à ${seul.vise.toFixed(3)} rad près) ; deux à portée, à 70, ${Math.round(deux.perdu)} (0, en jet : ${deux.enJet}) ; deux, à 20, ${Math.round(deuxPres.perdu)} (120)`,
    Math.abs(seul.perdu - 300) <= 15 && seul.enJet && seul.vise < 0.05 && deux.perdu === 0 && !deux.enJet && Math.abs(deuxPres.perdu - 120) <= 6)

  const comete: Arme = { ...base, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0, chemin: { pas: 8, rayon: 8, duree: 2.5, dps: 30 } } }
  const cfg = cfgDe(comete)
  const w = nouveauMonde(cfg, 52)
  w.invasion.prochainA = 1e9
  for (let i = 0; i < 60; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 1, y: 0 })
  const posees = w.flaques.filter((f) => f.chemin === true)
  const derniere = posees[0]
  const e = insecte(9822)
  w.ennemis.push(e)
  for (let i = 0; i < 60; i++) {
    e.corps = { ...e.corps, x: derniere.x, y: derniere.y, vx: 0, vy: 0 }
    avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  }
  const parcouru = posees.slice(1).reduce((a, f, i) => a + Math.hypot(f.x - posees[i].x, f.y - posees[i].y), 0)
  verifier(`la Comète : ${posees.length} flaques de feu sur ${Math.round(parcouru)} de vol (une tous les 8), et l'insecte posé sur la première perd ${Math.round(1e7 - e.pv)} en 1 s (30)`,
    posees.length >= 2 && Math.abs(1e7 - e.pv - 30) <= 3)

  // (LA FOURNAISE — voir `Arme.flamme.fournaise` : à froid 60 par seconde ; tenue 2 s, elle chauffe à fond, et la seconde
  // d'après fait 90 ; une seconde sans cracher, elle retombe à froid)
  {
    const four: Arme = { ...base, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0, fournaise: { duree: 2, evasement: 0.5, gain: 0.5, repit: 0.5 } } }
    const cf = cfgDe(four)
    const w = nouveauMonde(cf, 53)
    w.invasion.prochainA = 1e9
    const e = insecte(9823)
    const tenir = (s: number, la: boolean): number => {
      const pv = e.pv
      for (let i = 0; i < s * 60; i++) {
        const d = la ? 20 + rayonDe(cf, e) : 400
        e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * d, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * d, vx: 0, vy: 0 }
        avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
      }
      return pv - e.pv
    }
    w.ennemis.push(e)
    const froid = tenir(1, true)
    tenir(1.5, true)
    const chaud = tenir(1, true)
    const chauffe = w.chauffe ?? 0
    tenir(1, false)
    const refroidi = tenir(0.5, true) * 2
    verifier(`la Fournaise : à froid ${Math.round(froid)} la première seconde (60 à 75), chauffée ${Math.round(chaud)} (90, chauffe ${chauffe.toFixed(2)}), après une pause ${Math.round(refroidi)} par seconde sur la demi-seconde qui suit (60 à 80)`,
      froid > 60 && froid < 76 && Math.abs(chaud - 90) <= 4 && chauffe === 1 && refroidi >= 60 && refroidi <= 80)
  }
  // (LA DÉFERLANTE — voir `Arme.flamme.deferlante` : un insecte collé à la buse fait cracher la flamme ; un autre à 120,
  // droit devant, loin hors de ses 55 mais dans les 137 de la vague : la première vague part au premier contact et le
  // frappe une fois, 90, et l'enflamme ; en 3,5 s, deux vagues)
  {
    const a: Arme = { ...base, flamme: { cone: 0.5, brulure: 2, dpsBrulure: 0, deferlante: { tous: 2.5, portee: 2.5, vitesse: 220, part: 1.5 } } }
    const cf = cfgDe(a)
    const w = nouveauMonde(cf, 55)
    w.invasion.prochainA = 1e9
    const loin = insecte(9825)
    const pres = insecte(9826)
    w.ennemis.push(loin, pres)
    const pertes: number[] = []
    let enFeu = false
    for (let i = 0; i < 3.5 * 60; i++) {
      const cap = w.vaisseau.cap
      loin.corps = { ...loin.corps, x: w.vaisseau.x + Math.cos(cap) * 120, y: w.vaisseau.y + Math.sin(cap) * 120, vx: 0, vy: 0 }
      pres.corps = { ...pres.corps, x: w.vaisseau.x + Math.cos(cap) * 12, y: w.vaisseau.y + Math.sin(cap) * 12, vx: 0, vy: 0 }
      const pv = loin.pv
      avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
      if (loin.pv < pv) pertes.push(Math.round(pv - loin.pv))
      if ((loin.bruleA ?? -1) > w.t) enFeu = true
    }
    verifier(`la Déferlante : l'insecte à 120 devant, hors de la flamme, est frappé par ${pertes.length} vagues en 3,5 s (2), ${pertes.join(', ')} (90 chacune), et s'enflamme (${enFeu})`,
      pertes.length === 2 && pertes.every((x) => x === 90) && enFeu)
  }
  // (LA FONTE — voir `Arme.flamme.fonte` : un insecte tenu dans la flamme perd 15 % de plus — la flamme comprise, et
  // toutes les autres sources ; sorti de la flamme, plus rien)
  {
    const fond = (avec: boolean): number => {
      const a: Arme = { ...base, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0, ...(avec ? { fonte: { bonus: 0.15 } } : {}) } }
      const cf = cfgDe(a)
      const w = nouveauMonde(cf, 56)
      w.invasion.prochainA = 1e9
      const e = insecte(9827)
      w.ennemis.push(e)
      for (let i = 0; i < 2 * 60; i++) {
        const d = 20 + rayonDe(cf, e)
        e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * d, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * d, vx: 0, vy: 0 }
        avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
      }
      return 1e7 - e.pv
    }
    const sans = fond(false)
    const avec = fond(true)
    verifier(`la Fonte : 2 s dans la flamme, ${Math.round(sans)} sans la carte, ${Math.round(avec)} avec (×${(avec / sans).toFixed(3)}, 1,13 à 1,15)`, avec / sans > 1.13 && avec / sans <= 1.151)
  }
  // (LES FEUX FOLLETS — voir `Arme.flamme.follets` : trois insectes à 100, hors du cône — derrière et de côté — ; la
  // première volée les enflamme sans dégâts ; la seconde, 1,5 s plus tard, les trouve en feu et les frappe de 30)
  {
    const a: Arme = { ...base, flamme: { cone: 0.5, brulure: 6, dpsBrulure: 0, follets: { tous: 1.5, nombre: 3, portee: 2.5, vitesse: 170, part: 0.5, vie: 1.6 } } }
    const cf = cfgDe(a)
    const w = nouveauMonde(cf, 57)
    w.invasion.prochainA = 1e9
    const cibles = [Math.PI, Math.PI / 2, -Math.PI / 2].map((an, k) => {
      const e = insecte(9830 + k)
      e.corps = { ...e.corps, x: Math.cos(w.vaisseau.cap + an) * 100, y: Math.sin(w.vaisseau.cap + an) * 100, vx: 0, vy: 0 }
      return e
    })
    w.ennemis.push(...cibles)
    const pas = (s: number): void => {
      for (let i = 0; i < s * 60; i++) {
        for (const e of cibles) e.corps = { ...e.corps, vx: 0, vy: 0 }
        avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
      }
    }
    pas(1.4)
    const d1 = cibles.map((e) => Math.round(1e7 - e.pv))
    const feu = cibles.map((e) => (e.bruleA ?? -1) > w.t)
    pas(1.6)
    const d2 = cibles.map((e) => Math.round(1e7 - e.pv))
    verifier(`les Feux follets : la première volée enflamme les trois insectes (${feu.join(', ')}) sans dégâts (${d1.join(', ')}) ; la seconde les frappe (${d2.join(', ')} ; 30 chacun)`,
      feu.every((x) => x) && d1.every((x) => x === 0) && d2.every((x) => x === 30))
  }
  // (LA CALCINATION — voir `Arme.flamme.calcination` : tout critique, une seconde de flamme ; sans la carte, l'insecte perd
  // ce que la flamme lui a fait ; avec, deux fois plus, la moitié en plus étalée sur les 6 s d'après, puis plus rien)
  {
    const calc = (avec: boolean): { une: number; tout: number; apres: number } => {
      const a: Arme = { ...base, flamme: { cone: 0.5, brulure: 0, dpsBrulure: 0, ...(avec ? { calcination: { part: 1, duree: 6 } } : {}) } }
      const cf = { ...cfgDe(a), critiqueToujours: true }
      const w = nouveauMonde(cf, 54)
      w.invasion.prochainA = 1e9
      const e = insecte(9824)
      w.ennemis.push(e)
      const pas = (la: boolean): void => {
        const d = la ? 20 + rayonDe(cf, e) : 400
        e.corps = { ...e.corps, x: w.vaisseau.x + Math.cos(w.vaisseau.cap) * d, y: w.vaisseau.y + Math.sin(w.vaisseau.cap) * d, vx: 0, vy: 0 }
        avancerLeMonde(cf, w, 1 / 60, { x: 0, y: 0 })
      }
      for (let i = 0; i < 60; i++) pas(true)
      const une = 1e7 - e.pv
      for (let i = 0; i < 7 * 60; i++) pas(false)
      const tout = 1e7 - e.pv
      for (let i = 0; i < 60; i++) pas(false)
      return { une, tout, apres: 1e7 - e.pv - tout }
    }
    const sans = calc(false)
    const avec = calc(true)
    verifier(`la Calcination : tout critique, 1 s de flamme fait ${Math.round(sans.tout)} sans elle, ${Math.round(avec.tout)} avec (le double), puis plus rien (${Math.round(avec.apres)})`,
      sans.tout > 0 && Math.abs(avec.tout - 2 * sans.tout) <= sans.tout * 0.02 && avec.apres === 0)
  }
}

// LE SCINDEUR (Keko, 13/12) : abattu, il se coupe en deux moitiés, qui se coupent en deux quarts, qui ne se coupent plus —
// sept corps en tout ; chacun sa part de la vie et sa taille ; mort sans butin, il ne se coupe pas
{
  const cs = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const S = cs.invasion.scindeur
  const ws = nouveauMonde(cs, 61)
  const ev: Evenement[] = []
  const entier: Ennemi = { id: 9100, corps: { ...nouveauVaisseau(), x: 200, y: 0, cap: 0 }, pv: 1, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), sorte: 'scindeur' }
  ws.ennemis = [entier]
  let morts = 0
  for (let tour = 0; tour < 4 && ws.ennemis.length > 0; tour++)
    for (const e of [...ws.ennemis]) {
      if (e.sorte !== 'scindeur') continue
      abattreLEnnemi(cs, ws, e, ev)
      morts++
    }
  const coupes = ev.filter((e) => e.type === 'scindeurCoupe').length
  const ws2 = nouveauMonde(cs, 62)
  const e2: Ennemi = { ...entier, id: 9200 }
  ws2.ennemis = [e2]
  abattreLEnnemi(cs, ws2, e2, [])
  const moitie = ws2.ennemis[0]
  const vieMoitie = cs.ennemi.pv * S.vie * S.scission.part
  const ws3 = nouveauMonde(cs, 63)
  const e3: Ennemi = { ...entier, id: 9300 }
  ws3.ennemis = [e3]
  abattreLEnnemi(cs, ws3, e3, [], true)
  verifier(`le scindeur : ${morts} corps abattus (7), ${coupes} coupes (3) ; une moitié de génération ${moitie?.scission}, sa vie ${Math.round(moitie?.pv ?? 0)} (${Math.round(vieMoitie)}), sa taille ×${moitie?.echelle} ; mort sans butin, ${ws3.ennemis.length} moitié`,
    morts === 7 && coupes === 3 && ws2.ennemis.length === 2 && moitie.scission === 1 && Math.abs(moitie.pv - vieMoitie) < 1e-6 && moitie.echelle === S.scission.echelle && ws3.ennemis.length === 0)
}
// LES TISSEURS (Keko, 13/12) : deux tisseurs liés de part et d'autre du vaisseau ; leur fil se tend sans frapper pendant sa
// charge, puis frappe le vaisseau qui le touche ; l'un abattu, plus de fil
{
  const ct = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const F = ct.invasion.tisseur.fil
  const wt = nouveauMonde(ct, 64)
  const { x, y } = wt.vaisseau
  const tis = (id: number, dy: number, lien: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x, y: y + dy, cap: 0 }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), sorte: 'tisseur', lien, mordA: 1e9 })
  wt.ennemis = [tis(9401, -45, 9402), tis(9402, 45, 9401)]
  let avant = 0
  let apres = 0
  let tendu = 0
  for (let i = 0; i < 90; i++) {
    const evs = avancerLeMonde(ct, wt, 1 / 60, { x: 0, y: 0 }).evenements
    for (const e of evs) {
      if (e.type === 'filTendu') tendu++
      if (e.type === 'filFrappe') wt.t < F.charge ? avant++ : apres++
    }
  }
  const fils = filsDesTisseurs(ct, wt).length
  abattreLEnnemi(ct, wt, wt.ennemis.find((e) => e.id === 9402)!, [])
  avancerLeMonde(ct, wt, 1 / 60, { x: 0, y: 0 })
  verifier(`les tisseurs : le fil tendu (${tendu}), ${avant} coup pendant sa charge (0), ${apres} après (1 au moins) ; ${fils} fil, l'un abattu ${filsDesTisseurs(ct, wt).length}`,
    tendu === 1 && avant === 0 && apres >= 1 && fils === 1 && filsDesTisseurs(ct, wt).length === 0)
}
// LA VIE LIÉE DES TISSEURS (Keko, 13/12) : un coup sur l'un l'ôte aux deux ; deux coups dans la même image s'additionnent ;
// à zéro, ils tombent ensemble ; l'un abattu, l'autre aussi
{
  const cl = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const wl = nouveauMonde(cl, 65)
  const tis = (id: number, lien: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 300, y: id, cap: 0 }, pv: 100, fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), sorte: 'tisseur', lien })
  wl.ennemis = [tis(9501, 9502), tis(9502, 9501)]
  lierLesVies(cl, wl, [])
  wl.ennemis[0].pv -= 30
  lierLesVies(cl, wl, [])
  const un = wl.ennemis.map((e) => e.pv).join('/')
  wl.ennemis[0].pv -= 40
  wl.ennemis[1].pv -= 20
  lierLesVies(cl, wl, [])
  const deux = wl.ennemis.map((e) => e.pv).join('/')
  wl.ennemis[1].pv -= 15
  lierLesVies(cl, wl, [])
  const zero = wl.ennemis.length
  const wl2 = nouveauMonde(cl, 66)
  wl2.ennemis = [tis(9601, 9602), tis(9602, 9601)]
  abattreLEnnemi(cl, wl2, wl2.ennemis[0], [])
  verifier(`la vie liée des tisseurs : 30 sur l'un, ${un} (70/70) ; 40 et 20 à la fois, ${deux} (10/10) ; 15 de plus, ${zero} vivant ; l'un abattu, ${wl2.ennemis.length} reste`,
    un === '70/70' && deux === '10/10' && zero === 0 && wl2.ennemis.length === 0)
}
// LE FLOT EN TROIS CATÉGORIES (Keko, 13/12 — voir `invasion.flot`) : au dernier palier, le rayonneur deux fois plus rare que
// le cuirassier ; le petit à 6,5 % ; les parts font le tout
{
  const pd = (s: SorteDInsecte): number => partDe(VAISSEAU, s, 10)
  const somme = SORTES_D_INSECTES.reduce((t, s) => t + pd(s), 0)
  const petit = 1 - somme
  verifier(`le flot en fin de partie : petit ${(petit * 100).toFixed(1)} %, cornu ${(pd('cornu') * 100).toFixed(1)}, cuirassier ${(pd('cuirassier') * 100).toFixed(1)}, rayonneur ${(pd('rayonneur') * 100).toFixed(1)}, kamikaze ${(pd('larve') * 100).toFixed(1)}, clignoteur ${(pd('clignoteur') * 100).toFixed(1)}, gardien ${(pd('gardien') * 100).toFixed(1)}`,
    Math.abs(petit - 0.065) < 1e-9 && Math.abs(pd('cuirassier') - 0.052) < 1e-9 && Math.abs(pd('rayonneur') - 0.03) < 1e-9 && Math.abs(pd('larve') - 0.04) < 1e-9 && Math.abs(pd('clignoteur') - 0.03) < 1e-9 && Math.abs(pd('tisseur') - 0.018) < 1e-9 && Math.abs(pd('gardien') - 0.012) < 1e-9 && pd('moucheron') === 0)
}

// LE CLIGNOTEUR (Keko, 14/12, à l'essai) : à portée, il annonce son saut, puis surgit au centre du cercle une seconde plus
// tard ; le vaisseau resté dedans est touché, celui qui en est sorti ne l'est pas
{
  const ck = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const K = ck.invasion.clignoteur.saut
  const essai = (fuir: boolean): { annonces: number; surgi: boolean; touche: boolean; pres: number } => {
    const w = nouveauMonde(ck, fuir ? 68 : 67)
    w.invasion.prochainA = 1e9
    const { x, y } = w.vaisseau
    w.ennemis = [{ id: 9701, corps: { ...nouveauVaisseau(), x: x + 100, y, cap: Math.PI }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0.01, butin: 0, cargaison: cargaisonVide(), sorte: 'clignoteur', mordA: 1e9 }]
    let annonces = 0
    let surgi = false
    let touche = false
    for (let i = 0; i < 90 && !surgi; i++) {
      for (const e of avancerLeMonde(ck, w, 1 / 60, { x: 0, y: 0 }).evenements) {
        if (e.type === 'clignoteurAnnonce') {
          annonces++
          if (fuir) w.vaisseau = { ...w.vaisseau, x: w.vaisseau.x, y: w.vaisseau.y + K.rayon * 3 }
        }
        if (e.type === 'clignoteurSurgit') (surgi = true), (touche = e.touche)
      }
      if (!fuir || annonces === 0) w.vaisseau = { ...w.vaisseau, vx: 0, vy: 0 }
    }
    const e = w.ennemis.find((o) => o.id === 9701)!
    return { annonces, surgi, touche, pres: Math.hypot(e.corps.x - x, e.corps.y - y) }
  }
  const reste = essai(false)
  const fuit = essai(true)
  verifier(`le clignoteur : annonce (${reste.annonces}), surgit (${reste.surgi}) à ${reste.pres.toFixed(0)} du vaisseau resté, touché (${reste.touche}) ; sorti du cercle, touché (${fuit.touche})`,
    reste.annonces === 1 && reste.surgi && reste.touche && reste.pres < K.rayon && fuit.surgi && !fuit.touche)
}
// … ET IL NE SURGIT JAMAIS DANS UNE ROCHE (Keko, 14/12) : une roche posée sur le vaisseau pendant l'annonce, il surgit à son bord
{
  const ck = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const w = nouveauMonde(ck, 69)
  w.invasion.prochainA = 1e9
  const { x, y } = w.vaisseau
  w.ennemis = [{ id: 9801, corps: { ...nouveauVaisseau(), x: x + 100, y, cap: Math.PI }, pv: 1e9, fait: 'aggro', roche: null, forage: null, tirA: 0.01, butin: 0, cargaison: cargaisonVide(), sorte: 'clignoteur', mordA: 1e9 }]
  let surgi = false
  let roche: Ennemi | undefined
  for (let i = 0; i < 90 && !surgi; i++) {
    for (const e of avancerLeMonde(ck, w, 1 / 60, { x: 0, y: 0 }).evenements) {
      if (e.type === 'clignoteurAnnonce') {
        roche = { id: 9802, corps: { ...nouveauVaisseau(), x: e.x + 3, y: e.y }, pv: 1e9, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: cargaisonVide(), grand: true, asteroide: { rayon: 20, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 1e9 } }
        w.ennemis.push(roche)
      }
      if (e.type === 'clignoteurSurgit') surgi = true
    }
    w.vaisseau = { ...w.vaisseau, vx: 0, vy: 0 }
  }
  const cl = w.ennemis.find((o) => o.id === 9801)!
  const d = roche === undefined ? 0 : Math.hypot(cl.corps.x - roche.corps.x, cl.corps.y - roche.corps.y)
  verifier(`le clignoteur ne surgit pas dans une roche : à ${d.toFixed(1)} de son centre (au moins ${20 + rayonDe(ck, cl)})`, surgi && d >= 20 + rayonDe(ck, cl))
}

// LE LÉVIATHAN NE PAIE QU'ABATTU TOUT ENTIER (Keko, 14/12 : « je n'ai pas tué le boss et j'ai eu les crédits du boss ») :
// trois anneaux abattus l'un après l'autre, le boss ne compte qu'au dernier
{
  const cb = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const wb = nouveauMonde(cb, 70)
  const anneau = (id: number, rang: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 300 + rang * 20, y: 0 }, pv: 1, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: cargaisonVide(), sorte: 'serpent', grand: true, boss: true, segment: { rang, taille: 1, pvMax: 1 } })
  wb.ennemis = [anneau(9901, 0), anneau(9902, 1), anneau(9903, 2)]
  const comptes: number[] = []
  for (const id of [9903, 9902, 9901]) {
    abattreLEnnemi(cb, wb, wb.ennemis.find((e) => e.id === id)!, [])
    comptes.push(wb.invasion.boss)
  }
  verifier(`le Léviathan paie abattu tout entier : boss comptés anneau après anneau ${comptes.join(', ')} (0, 0, 1)`, comptes.join() === '0,0,1')
}

// LES DÉGÂTS PAR ATTAQUE (Keko, 14/12) : ce qui entame compte, pas au-delà de la vie qui restait, pas une roche ; le dernier
// coup fait le tueur
{
  const ca = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const wa = nouveauMonde(ca, 71)
  const ins: Ennemi = { id: 9951, corps: { ...nouveauVaisseau(), x: 300, y: 0 }, pv: 100, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: cargaisonVide(), mordA: 1e9 }
  const roc: Ennemi = { ...ins, id: 9952, grand: true, asteroide: { rayon: 10, graine: 1, angle0: 0, vitesseAngulaire: 0, pvMax: 100 } }
  wa.ennemis = [ins, roc]
  blesser(wa, ins, 70, 'canon')
  blesser(wa, ins, 50, 'brulure')
  blesser(wa, roc, 50, 'canon')
  if (ins.pv <= 0) abattreLEnnemi(ca, wa, ins, [])
  const A = wa.attaques ?? {}
  verifier(`les dégâts par attaque : le canon ${A.canon?.degats} (70), la brûlure ${A.brulure?.degats} (30 : la vie qui restait), tuée par elle (${A.brulure?.tues}), la roche ne compte pas`,
    A.canon?.degats === 70 && A.canon.tues === 0 && A.brulure?.degats === 30 && A.brulure.tues === 1)
}
// LA VICTOIRE (Keko, 14/12) : le boss abattu, la partie finit `victoire.apres` secondes plus tard
{
  const cv = { ...VAISSEAU, coque: 1e12, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const wv = nouveauMonde(cv, 72)
  wv.invasion.prochainA = 1e9
  wv.prochainColosseA = 1e9
  wv.prochaineAverseA = 1e9
  wv.intouchableJusque = Infinity
  wv.progression = { temps: 0, prochain: 5, reussis: 0, resultats: [], enCours: { sorte: 'boss', rang: 5, x: 0, y: 0, ids: [], debut: 0 } }
  let finA = -1
  let avant = false
  for (let i = 0; i < 60 * 7 && finA < 0; i++) {
    avancerLeMonde(cv, wv, 1 / 60, { x: 0, y: 0 })
    if (wv.invasion.finie) finA = wv.t
    if (wv.t < cv.invasion.victoire.apres - 0.1 && wv.invasion.finie) avant = true
  }
  verifier(`la victoire : le boss abattu, la partie finit à ${finA.toFixed(2)} s (${cv.invasion.victoire.apres}), pas avant (${avant}), gagnée (${wv.invasion.victoireA !== undefined})`,
    !avant && Math.abs(finA - cv.invasion.victoire.apres) < 0.1 && wv.invasion.victoireA !== undefined)
}

// LE LÉVIATHAN, UNE SEULE CIBLE (Keko, 14/12) : un anneau touché verrouille l'anneau vulnérable (le dernier en vie) ; l'anneau
// verrouillé abattu, le verrou passe au suivant ; non verrouillé, rien ne se verrouille ; une seconde tape déverrouille
{
  const cl = { ...VAISSEAU, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true } } as ConfigVaisseau
  const wl = nouveauMonde(cl, 73)
  const anneau = (id: number, rang: number): Ennemi => ({ id, corps: { ...nouveauVaisseau(), x: 300 + rang * 20, y: 0 }, pv: 1, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: cargaisonVide(), sorte: 'serpent', grand: true, boss: true, segment: { rang, taille: 1, pvMax: 1 } })
  wl.ennemis = [anneau(9961, 0), anneau(9962, 1), anneau(9963, 2)]
  wl.serpent = { ids: [9961, 9962, 9963] } as unknown as Monde['serpent']
  verrouiller(wl, 9961)
  const premier = wl.verrou
  abattreLEnnemi(cl, wl, wl.ennemis.find((e) => e.id === 9963)!, [])
  const suivant = wl.verrou
  verrouiller(wl, 9961)
  const lache = wl.verrou
  abattreLEnnemi(cl, wl, wl.ennemis.find((e) => e.id === 9962)!, [])
  verifier(`le Léviathan, une seule cible : la tête touchée verrouille l'anneau ${premier} (9963), lui abattu ${suivant} (9962) ; une seconde tape, ${lache} (rien) ; non verrouillé, un anneau abattu ne verrouille rien (${wl.verrou})`,
    premier === 9963 && suivant === 9962 && lache === null && wl.verrou === null)
}

// LA VIE DES ANNEAUX À LEUR TAILLE, ET LA PHASE 2 À 8 ANNEAUX CASSÉS (Keko, 17/12 — voir `vieDuSegment`, `phases.deuxieme`) :
// la queue, la plus fine, a le moins de vie, l'anneau contre la tête le plus ; tous ensemble, autant qu'avant ; né, il est en
// phase 1 ; sept anneaux cassés, toujours ; le huitième, la phase 2
{
  const S = VAISSEAU.invasion.serpent
  const vies = Array.from({ length: S.anneaux }, (_, k) => vieDuSegment(S, k + 1))
  const total = vies.reduce((x, y) => x + y, 0)
  const croissante = vies.every((v, k) => k === 0 || v <= vies[k - 1])
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 98)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  w.intouchableJusque = Infinity
  const ids = faireNaitreLeSerpent(cfg, w, [])
  const pvQueue = w.ennemis.find((e) => e.id === ids[ids.length - 1])!.segment!.pvMax
  const pvPremier = w.ennemis.find((e) => e.id === ids[1])!.segment!.pvMax
  for (let i = 0; i < 60 * 8; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const phases: number[] = [w.serpent?.phase ?? 1]
  for (let casses = 1; casses <= 8; casses++) {
    const e = w.ennemis.find((o) => o.id === ids[ids.length - casses])
    if (e !== undefined) e.pv = 0
    for (let q = 0; q < 40; q++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
    phases.push(w.serpent?.phase ?? 1)
  }
  verifier(`la vie des anneaux du Léviathan à leur taille : de ${vies[0].toFixed(1)} (contre la tête, ${pvPremier}) à ${vies[vies.length - 1].toFixed(1)} (la queue, ${pvQueue}), ${total.toFixed(1)} en tout (${S.anneaux * S.vie} avant) ; les phases, anneau par anneau cassé : ${phases.join(' ')}`,
    croissante && vies[0] > vies[vies.length - 1] && Math.abs(total - S.anneaux * S.vie) < 1e-6 && pvPremier > pvQueue && phases.slice(0, 8).every((p) => p === 1) && phases[8] === 2)
}

// UN ANNEAU ABATTU, LE SUIVANT VULNÉRABLE APRÈS `relais` SECONDES (Keko, 17/12 : l'explosion du retour en détruisait un et
// blessait le suivant) : un même coup qui abat la queue et touche l'anneau d'avant le laisse plein ; il reste protégé
// `relais` secondes, puis vulnérable, sa vie entière. ET LE VERROU D'UN ANNEAU DISPARU PASSE À L'ANNEAU VULNÉRABLE (celui
// d'un coéquipier, d'un invité : « qu'il ne soit pas déverrouillé de manière inopinée »)
{
  const cfg = { ...VAISSEAU, coque: 1e12, armes: [] as never[], champ: { ...VAISSEAU.champ, densite: 0 }, station: { ...VAISSEAU.station, portee: -1 }, arene: { ...VAISSEAU.arene, active: false }, invasion: { ...VAISSEAU.invasion, active: true, sansPortail: true, premiere: 1e9, progression: { ...VAISSEAU.invasion.progression, active: false } }, derive: { ...VAISSEAU.derive, active: false } } as ConfigVaisseau
  const w = nouveauMonde(cfg, 97)
  w.invasion.prochainA = 1e9
  w.prochainColosseA = 1e9
  w.prochaineAverseA = 1e9
  w.intouchableJusque = Infinity
  const ids = faireNaitreLeSerpent(cfg, w, [])
  for (let i = 0; i < 60 * 8; i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const queue = w.ennemis.find((e) => e.id === ids[ids.length - 1])!
  const avant = w.ennemis.find((e) => e.id === ids[ids.length - 2])!
  const vulnerableAvant = queue.invincible !== true
  // (le verrou d'un autre pilote, gardé sur la queue : elle abattue par un autre coup)
  const autre = queue.id
  // (le même coup, sur les deux, dans l'ordre de l'explosion du retour)
  for (const e of [queue, avant]) {
    blesser(w, e, 1e9, 'retour')
    if (e.pv <= 0) abattreLEnnemi(cfg, w, e, [])
  }
  w.verrou = autre
  avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const verrouPasse = w.verrou === avant.id
  const protegeTot = avant.invincible === true && avant.pv === avant.segment!.pvMax
  for (let i = 0; i < Math.ceil(60 * (cfg.invasion.serpent.relais + 0.1)); i++) avancerLeMonde(cfg, w, 1 / 60, { x: 0, y: 0 })
  const vulnerablePlein = avant.invincible !== true && avant.pv === avant.segment!.pvMax && w.ennemis.includes(avant)
  verifier(`le relais du Léviathan : la queue vulnérable (${vulnerableAvant}), abattue avec l'anneau d'avant dans le même coup ; lui protégé et plein (${protegeTot}), puis vulnérable, plein, après ${cfg.invasion.serpent.relais} s (${vulnerablePlein}) ; le verrou d'un anneau disparu passe à l'anneau vulnérable (${verrouPasse})`,
    vulnerableAvant && protegeTot && vulnerablePlein && verrouPasse)
}

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
