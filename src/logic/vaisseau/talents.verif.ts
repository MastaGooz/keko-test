/**
 * Vérifications des talents du jeu du vortex, sans navigateur.
 */
import { aUneZone, corrosionPosee, CORROSION_DU_VORTEX, electrocutionPosee, ETATS, armeDeFaction, ARMES_DE_FACTION, type Mutation, NIVEAU_SPECIAL, carteSpeciale, MUTATIONS, mutationsPrises, ajouterLeBonus, apresUnChoix, armeAmelioree, avecLesBonus, carte, factionAmelioree, type Bonus, ouvrirLeChoix, proposer, RARETES, rareteTiree, reserveApresLeDelai, STATS_DE_FACTION, statsDeLArme, ARMES_EN_RESERVE, VARIATIONS_EN_RESERVE, bilanDesArmes, type Talent, type Tri, triNeuf, exclusDuTri, cartesDuTri, relancer, bannir, verrouiller, apresLaPrise } from './talents.ts'
import { VAISSEAU as C, type Arme, type ConfigVaisseau } from './jeu.ts'

let echecs = 0
// (« ZONE / PORTÉE » EST DÉGRESSIVE — Keko, 06/12 : un rayon ou une portée grandit de la racine de 1 + la somme — voir `agrandissement`)
const P = (v: number, k: number): number => v * Math.sqrt(1 + k)
const proche = (x: number | undefined, v: number): boolean => x !== undefined && Math.abs(x - v) < 1e-6
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('talents')
const canon: Arme = { id: 'canon', cadence: 1.1, degats: 60, portee: 120, vitesse: 170, vie: 1, dispersion: 0.05, guide: false }
const napalm = { ...canon, id: 'napalm', napalm: { rayon: 14, duree: 3, dps: 20, brulure: 2, dpsBrulure: 10 } } as Arme
const drones = { ...canon, id: 'drones', orbite: { rayon: 30, vitesse: 2, phase: 0 } } as Arme
const base: ConfigVaisseau = { ...C, armes: [canon], bouclier: { ...C.bouclier, points: 3 }, regeneration: 0.01, dephasage: { chance: 0.05, duree: 1.5 } }

// LES CARTES D'UNE ARME ET DE TOUTES LES ARMES S'ADDITIONNENT (Keko, 04/12) : le canon (60, cadence 1,1, portée 120), deux
// légendaires au canon (+50 %) et une légendaire « toutes les armes » (+12,5 %) : +62,5 %, pas ×1,5 × 1,125
{
  const leg = (cible: Parameters<typeof carte>[0], stat: Parameters<typeof carte>[1]) => carte(cible, stat, 'legendaire')
  let b: Bonus = []
  for (const stat of ['degats', 'cadence', 'portee'] as const) b = ajouterLeBonus(ajouterLeBonus(ajouterLeBonus(b, leg({ sorte: 'arme', arme: 'canon' }, stat)), leg({ sorte: 'arme', arme: 'canon' }, stat)), leg({ sorte: 'armes' }, stat))
  const a = avecLesBonus(base, b).armes[0]
  verifier(`les cartes du canon et de toutes les armes s'additionnent : dégâts ${a.degats} (98), cadence ${a.cadence.toFixed(3)} (${(1.1 / 1.625).toFixed(3)}), portée ${a.portee.toFixed(1)} (${P(120, 0.625).toFixed(1)})`, a.degats === 98 && Math.abs(a.cadence - 1.1 / 1.625) < 1e-9 && proche(a.portee, P(120, 0.625)))
}

// LES RARETÉS : la somme des chances, le tirage
// (les raretés TIRÉES : la spéciale a ses niveaux, jamais le hasard — voir `MUTATIONS`)
const TIREES = RARETES.filter((r) => r.id !== 'speciale')
verifier(`les chances des raretés font 100 % (${Math.round(RARETES.reduce((n, r) => n + r.chance, 0) * 100)}), leurs bonus montent : ${TIREES.map((r) => `+${Math.round(r.bonus * 100)} %`).join(' ')}`, Math.abs(RARETES.reduce((n, r) => n + r.chance, 0) - 1) < 1e-9 && TIREES.every((r, i) => i === 0 || r.bonus > TIREES[i - 1].bonus))
const tirees = Array.from({ length: 10000 }, (_, i) => rareteTiree((i + 0.5) / 10000))
verifier(`le tirage suit les chances : ${RARETES.map((r) => `${r.nom} ${Math.round((tirees.filter((x) => x === r.id).length / 100) * 10) / 10} %`).join(', ')}`, Math.abs(tirees.filter((x) => x === 'commune').length - 5500) <= 1 && tirees.filter((x) => x === 'legendaire').length === 100)

// LE POOL D'UNE ARME : le commun (dégâts, critique, coups critiques), puis ce qu'elle porte
const crachat = { ...canon, id: 'crachat', crachat: { cone: 0.4, duree: 3, acide: { duree: 3, dps: 0, bonus: 0.35 } } } as Arme
const givre = { ...canon, id: 'givre', cadence: 0.1, portee: 0, givre: { ecart: 5, rayon: 8, duree: 4, dps: 12, ralenti: 0.5 } } as Arme
const tourelle = { ...canon, id: 'tourelle', pose: { tous: 3, ecart: 10, max: 3, duree: 8, pivot: 1 } } as unknown as Arme
verifier(`le canon : ${statsDeLArme(canon).join(', ')} ; le napalm : ${statsDeLArme(napalm).join(', ')} ; le crachat : ${statsDeLArme(crachat).join(', ')} ; le givre : ${statsDeLArme(givre).join(', ')} ; les tourelles : ${statsDeLArme(tourelle).join(', ')} ; les drones (leur orbite n'est pas une zone) : ${statsDeLArme(drones).join(', ')}`, statsDeLArme(canon).join() === 'degats,critique,critiques,cadence,portee' && statsDeLArme(napalm).join() === 'degats,critique,critiques,cadence,portee,feu' && statsDeLArme(crachat).includes('corrosion') && statsDeLArme(givre).includes('givre') && statsDeLArme(givre).includes('portee') && !(statsDeLArme(tourelle) as string[]).includes('pose') && statsDeLArme(tourelle).includes('cadence') && !aUneZone(drones))
// (LE FLÉAU — Keko, 07/12 : « la cadence augmente la vitesse de rotation » ; « zone / portée : la massue et la chaîne
// grandissent ensemble », pour que la masse ne touche jamais le vaisseau)
{
  const fleau = { ...canon, id: 'fleau', fleau: { longueur: 34, vitesse: 4.5, rayon: 5.5, prise: 7.5, rebond: 0.5, chaine: { degats: 6, epaisseur: 2.5 } } } as Arme
  const fc = armeAmelioree(fleau, 'cadence', 1).fleau!
  const fp = armeAmelioree(fleau, 'portee', 1).fleau!
  verifier(`le fléau, cadence +100 % : ${fc.vitesse} rad/s (4,5), un coup toutes les ${fc.rebond} s (0,5) ; portée +100 % : chaîne ${fp.longueur.toFixed(1)}, masse ${fp.rayon.toFixed(2)}, prise ${fp.prise.toFixed(2)} — même rapport`, proche(fc.vitesse, 9) && proche(fc.rebond, 0.25) && proche(fp.longueur, P(34, 1)) && proche(fp.rayon, P(5.5, 1)) && proche(fp.prise, P(7.5, 1)))
}
const n2 = armeAmelioree(napalm, 'portee', 0.12)
const f2 = armeAmelioree(napalm, 'feu', 0.2)
const g2 = armeAmelioree(givre, 'givre', 0.2)
verifier(`portée +12 % → rayon ${n2.napalm!.rayon.toFixed(2)} (14), portée ${n2.portee.toFixed(1)} (${napalm.portee}) ; la traînée de givre, sans portée, agrandie quand même (${armeAmelioree(givre, 'portee', 0.12).givre!.rayon.toFixed(2)}) ; feu +20 % → la brûlure ${f2.napalm!.dpsBrulure} (10), le reste non (${f2.napalm!.dps}, ${f2.degats}) ; givre +20 % → ralenti ${g2.givre!.ralenti.toFixed(2)} (0,5 : on ôte 60 % de la vitesse au lieu de 50) ; corrosion +20 % → vulnérabilité ${armeAmelioree(crachat, 'corrosion', 0.2).crachat!.acide.bonus.toFixed(2)} (0,35) ; cadence et durée +25 % → les tourelles durent ${(armeAmelioree(tourelle, 'cadence', 0.25) as unknown as { pose: { duree: number } }).pose.duree} (8)`, proche(n2.napalm!.rayon, P(14, 0.12)) && proche(n2.portee, P(napalm.portee, 0.12)) && proche(armeAmelioree(givre, 'portee', 0.12).givre!.rayon, P(8, 0.12)) && armeAmelioree(givre, 'portee', 0.12).portee === 0 && f2.napalm!.dpsBrulure === 12 && f2.napalm!.dps === 20 && f2.degats === 60 && Math.abs(g2.givre!.ralenti - 0.4) < 1e-9 && Math.abs(armeAmelioree(crachat, 'corrosion', 0.2).crachat!.acide.bonus - 0.42) < 1e-9 && (armeAmelioree(tourelle, 'cadence', 0.25) as unknown as { pose: { duree: number } }).pose.duree === 10)
// TOUTES LES ARMES : la moitié du bonus, sur chaque arme qui a la stat — même prise après la carte ; proposée seulement si
// une arme portée a la stat
{
  const g = carte({ sorte: 'armes' }, 'degats', 'legendaire')
  const zoneG = carte({ sorte: 'armes' }, 'portee', 'rare')
  const ca = { ...base, armes: [canon, napalm] }
  const avec = avecLesBonus(ca, ajouterLeBonus(ajouterLeBonus([], g), zoneG))
  verifier(`toutes les armes : la moitié (+${(g.bonus * 100).toFixed(1)} % de dégâts, la légendaire en donne 25) ; le canon ${avec.armes[0].degats} (${canon.degats}), le napalm ${avec.armes[1].degats} (${napalm.degats}) ; la portée de toutes les armes : le canon tire à ${avec.armes[0].portee.toFixed(1)} (${canon.portee}), le rayon du napalm ${avec.armes[1].napalm!.rayon.toFixed(2)} (${napalm.napalm!.rayon})`, Math.abs(g.bonus - 0.125) < 1e-9 && avec.armes[0].degats > canon.degats && avec.armes[1].degats > napalm.degats && proche(avec.armes[0].portee, P(canon.portee, 0.06)) && proche(avec.armes[1].napalm!.rayon, P(napalm.napalm!.rayon, 0.06)))
  // (une arme ajoutée après la carte la reçoit aussi)
  const apres = avecLesBonus({ ...base, armes: [canon] }, ajouterLeBonus([], g))
  const plusTard = avecLesBonus({ ...base, armes: [canon, napalm] }, ajouterLeBonus([], g))
  verifier(`toutes les armes vaut pour une arme venue après (napalm ${plusTard.armes[1].degats} au lieu de ${napalm.degats})`, plusTard.armes[1].degats > napalm.degats && apres.armes[0].degats > canon.degats)
  // (le feu n'est proposé qu'avec une arme qui en a ; la portée, toujours)
  const statsGlobalesVues = (armes: Arme[]): Set<string> => {
    const vues = new Set<string>()
    for (let n = 1; n < 400; n++) for (const ta of proposer(n, n, 1, armes[0], 'humains', Array.from({ length: 999 }, (_, k) => `deja-${k}`), armes)) if (ta.cible.sorte === 'armes') vues.add(ta.stat)
    return vues
  }
  const seul = statsGlobalesVues([canon])
  const avecZone = statsGlobalesVues([canon, napalm])
  verifier(`toutes les armes, proposées selon ce qu'on porte : le canon seul ${[...seul].join(', ')} ; avec le napalm ${[...avecZone].join(', ')}`, seul.has('degats') && seul.has('portee') && !seul.has('feu') && seul.has('critique') && avecZone.has('portee') && avecZone.has('feu'))
}
{
  // (LE CRITIQUE EST À L'ARME — Keko, 22/11 : celui du canon ne touche que le canon ; « toutes les armes », la moitié, au vaisseau)
  const deux = avecLesBonus({ ...base, armes: [canon, napalm] }, ajouterLeBonus(ajouterLeBonus([], carte({ sorte: 'arme', arme: 'canon' }, 'critique', 'commune')), carte({ sorte: 'arme', arme: 'canon' }, 'critiques', 'rare')))
  const cg = carte({ sorte: 'armes' }, 'critique', 'legendaire')
  const glob = avecLesBonus({ ...base, armes: [canon, napalm] }, ajouterLeBonus([], cg))
  verifier(`le critique est à l'arme : une commune +2 points au canon (${((deux.armes[0].critique ?? 0) * 100).toFixed(0)}), une rare +36 points de dégâts critiques (trois fois 12) (${((deux.armes[0].critiques ?? 0) * 100).toFixed(0)}) ; le napalm rien (${deux.armes[1].critique ?? 0}), le vaisseau rien (${deux.passifs.critique}) ; « toutes les armes » légendaire : +${(cg.bonus * 100).toFixed(0)} points au vaisseau`, Math.abs((deux.armes[0].critique ?? 0) - 0.02) < 1e-9 && Math.abs((deux.armes[0].critiques ?? 0) - 0.36) < 1e-9 && deux.armes[1].critique === undefined && deux.passifs.critique === base.passifs.critique && Math.abs(cg.bonus - 0.05) < 1e-9 && Math.abs(glob.passifs.critique - base.passifs.critique - 0.05) < 1e-9)
}

// LA TECHNOLOGIE (Keko, 30/11 — voir `rareteTiree`) : à toutes les factions ; en points comme le critique (une légendaire,
// +10) ; elle déplace les chances, à la Spell Brigade — par point, −1 % aux communes, +0,3 / +0,3 / +0,25 / +0,15 aux autres,
// SANS PLAFOND (Keko, 04/12) : à 10, 45 / 28 / 16 / 8,5 / 2,5 % ; à 50, 5 / 40 / 28 / 18,5 / 8,5 % ; au-delà de 55 les communes
// sont à zéro et ce qu'elles perdent encore est pris aux suivantes : à 90, 0 / 17 / 40 / 28,5 / 14,5 ; à 150, 0 / 0 / 33 / 43,5 / 23,5
{
  const part = (techno: number): Record<string, number> => {
    const n: Record<string, number> = {}
    for (let i = 0; i < 100000; i++) {
      const r0 = rareteTiree((i + 0.5) / 100000, techno)
      n[r0] = (n[r0] ?? 0) + 1 / 1000
    }
    return n
  }
  const p10 = part(0.1)
  const p50 = part(0.5)
  const p90 = part(0.9)
  const p150 = part(1.5)
  const vu = (p: Record<string, number>): string => ['commune', 'peuCommune', 'rare', 'epique', 'legendaire'].map((k) => (p[k] ?? 0).toFixed(1)).join(' / ')
  const proche = (p: Record<string, number>, attendu: number[]): boolean => ['commune', 'peuCommune', 'rare', 'epique', 'legendaire'].every((k, j) => Math.abs((p[k] ?? 0) - attendu[j]) < 0.05)
  const carte10 = carte({ sorte: 'faction', race: 'humains' }, 'technologie', 'legendaire')
  verifier(`la Technologie : à toutes les factions (${Object.values(STATS_DE_FACTION).every((l) => l.includes('technologie'))}) ; une légendaire +${Math.round(carte10.bonus * 100)} points (10) ; à 10 points ${vu(p10)} (45 / 28 / 16 / 8.5 / 2.5) ; à 50, ${vu(p50)} (5 / 40 / 28 / 18.5 / 8.5) ; à 90, ${vu(p90)} (0 / 17 / 40 / 28.5 / 14.5) ; à 150, ${vu(p150)} (0 / 0 / 33 / 43.5 / 23.5)`, Object.values(STATS_DE_FACTION).every((l) => l.includes('technologie')) && Math.abs(carte10.bonus - 0.1) < 1e-9 && proche(p10, [45, 28, 16, 8.5, 2.5]) && proche(p50, [5, 40, 28, 18.5, 8.5]) && proche(p90, [0, 17, 40, 28.5, 14.5]) && proche(p150, [0, 0, 33, 43.5, 23.5]))
}

// JAMAIS TROIS CARTES DU MÊME POOL (Keko, 30/11 — voir `proposer`) : sur 3 000 choix ordinaires, chacun a au moins une carte
// de faction et une carte d'arme (ou de toutes les armes) ; et les deux pools restent tirés tous deux en tête
{
  const laser0 = { id: 'laser', cadence: 1, degats: 10, portee: 120, vitesse: 400, vie: 0.7, dispersion: 0, guide: false } as Arme
  let mixtes = 0
  let total = 0
  let factionEnTete = 0
  for (let g = 0; g < 3000; g++) {
    const c3 = proposer(5000 + g, 3, 0, laser0, 'humains', [], [laser0])
    if (c3.length !== 3) continue
    total++
    const f = c3.filter((x) => x.cible.sorte === 'faction').length
    if (f >= 1 && f <= 2) mixtes++
    if (c3[0].cible.sorte === 'faction') factionEnTete++
  }
  verifier(`jamais trois cartes du même pool : ${mixtes} choix mixtes sur ${total} ; la faction en première carte ${((factionEnTete / total) * 100).toFixed(0)} % (son poids dans le pool, ~41 %)`, mixtes === total && total === 3000 && factionEnTete / total > 0.3 && factionEnTete / total < 0.5)
}

// LE POOL D'UNE FACTION (sept cartes depuis la Technologie, 30/11)
verifier(`les factions : ${Object.entries(STATS_DE_FACTION).map(([r, s]) => `${r} ${s.join('/')}`).join(' ; ')}`, (Object.values(STATS_DE_FACTION) as string[][]).every((s) => ['blindage', 'moteur', 'maniabilite', 'aimant', 'experience'].every((x) => s.includes(x))) && STATS_DE_FACTION.essaim.includes('regeneration') && STATS_DE_FACTION.etheres.includes('bouclier') && STATS_DE_FACTION.innommes.includes('dephasage') && STATS_DE_FACTION.humains.includes('recuperation') && (Object.values(STATS_DE_FACTION) as string[][]).every((s) => s.length === 7 && s.includes('technologie')))
const f = (s: Parameters<typeof factionAmelioree>[1], k = 0.25): ConfigVaisseau => factionAmelioree({ ...base, plaques: 3 }, s, k)
verifier(`PV, régénération, bouclier, expérience (${f('experience').invasion.gainXp}), récupération (×${f('recuperation').recuperation}), maniabilité ; le déphasage EN POINTS (+3 : ${(f('dephasage', 0.03).dephasage.chance * 100).toFixed(0)} %) ; les plaques ne bougent pas (${f('recuperation').plaques})`, f('blindage').coque === base.coque * 1.25 && f('regeneration').regeneration === 0.0125 && f('bouclier').bouclier.points === 3.75 && f('experience').invasion.gainXp === 1.25 && f('recuperation').recuperation === 1.25 && f('maniabilite').rotation === base.rotation * 1.25 && Math.abs(f('dephasage', 0.03).dephasage.chance - 0.08) < 1e-12 && f('recuperation').plaques === 3)

// UNE CARTE : elle ne touche que son arme ; elle se cumule
const deux: ConfigVaisseau = { ...base, armes: [canon, { ...canon, id: 'autre' }] }
const c1 = carte({ sorte: 'arme', arme: 'canon' }, 'degats', 'rare')
const un: Bonus = ajouterLeBonus([], c1)
const dix = Array.from({ length: 10 }).reduce<Bonus>((b) => ajouterLeBonus(b, c1), [])
const cad = Array.from({ length: 10 }).reduce<Bonus>((b) => ajouterLeBonus(b, carte({ sorte: 'arme', arme: 'canon' }, 'cadence', 'rare')), [])
const pv = ajouterLeBonus(ajouterLeBonus([], carte({ sorte: 'faction', race: 'essaim' }, 'blindage', 'rare')), carte({ sorte: 'faction', race: 'essaim' }, 'blindage', 'commune'))
verifier(`une carte d'arme ne change que son arme (${avecLesBonus(deux, un).armes.map((a) => a.degats).join(', ')}) ; LES BONUS S'ADDITIONNENT : dix « +12 % » de dégâts font +120 % (${avecLesBonus(base, dix).armes[0].degats} sur 60), de cadence un délai ÷ 2,2 (${avecLesBonus(base, cad).armes[0].cadence.toFixed(3)} sur 1,1), +12 % puis +5 % de PV font +17 % (${avecLesBonus(base, pv).coque} sur ${base.coque})`, avecLesBonus(deux, un).armes[0].degats === 67 && avecLesBonus(deux, un).armes[1].degats === 60 && avecLesBonus(base, dix).armes[0].degats === 132 && Math.abs(avecLesBonus(base, cad).armes[0].cadence - 0.5) < 1e-9 && Math.abs(avecLesBonus(base, pv).coque - base.coque * 1.17) < 1e-9 && dix.length === 1 && Math.abs(dix[0].somme - 1.2) < 1e-9)

// LE TIRAGE DES TROIS CARTES
const p1 = proposer(7, 2, 0, canon, 'essaim')
verifier(`trois cartes différentes, du pool de l'arme et de la faction : ${p1.map((x) => `${x.id} (${x.rarete})`).join(', ')} ; les mêmes pour la même partie et le même niveau`, p1.length === 3 && new Set(p1.map((x) => x.id)).size === 3 && proposer(7, 2, 0, canon, 'essaim').map((x) => x.id + x.rarete).join() === p1.map((x) => x.id + x.rarete).join() && p1.every((x) => (x.cible.sorte === 'arme' ? x.cible.arme === 'canon' : x.cible.sorte === 'armes' || x.cible.race === 'essaim')))
let rien = true
for (let n = 1; n < 200; n++) for (const x of proposer(3, n, 0, canon, 'humains')) if (x.stat === 'bouclier' || x.stat === 'regeneration' || x.stat === 'dephasage' || x.stat === 'feu') rien = false
verifier('une carte hors du pool n’est jamais proposée (le canon n’a pas de feu, l’Empire ni bouclier, ni régénération, ni déphasage)', rien)
const rar = new Map<string, number>()
// (des choix ordinaires : aucune spéciale due — sinon, sans spéciale possible, des légendaires tiendraient lieu, voir `proposer`)
for (let n = 1; n <= 3000; n++) for (const x of proposer(11, n, 0, canon, 'etheres', Array.from({ length: 999 }, (_, k) => `deja-${k}`))) rar.set(x.rarete, (rar.get(x.rarete) ?? 0) + 1)
verifier(`sur 9 000 cartes tirées : ${RARETES.map((r) => `${r.nom} ${Math.round(((rar.get(r.id) ?? 0) / 9000) * 1000) / 10} %`).join(', ')}`, Math.abs((rar.get('commune') ?? 0) / 9000 - 0.55) < 0.03 && (rar.get('legendaire') ?? 0) > 30 && (rar.get('legendaire') ?? 0) < 160)

verifier('un choix à faire, plus la réserve ; le dernier choisi, c’est fini', ouvrirLeChoix(0).aFaire === 1 && ouvrirLeChoix(1).aFaire === 2 && apresUnChoix(ouvrirLeChoix(0)) === null && apresUnChoix(ouvrirLeChoix(1))?.aFaire === 1 && apresUnChoix(ouvrirLeChoix(1))?.rang === 1)
const recup = new Map<string, number>()
for (let n = 1; n <= 4000; n++) for (const x of proposer(5, n, 1, canon, 'humains', Array.from({ length: 999 }, (_, k) => `deja-${k}`))) if (x.stat === 'recuperation') recup.set(x.rarete, (recup.get(x.rarete) ?? 0) + 1)
verifier(`la Récupération de l'Empire paraît à toutes les raretés (${TIREES.map((r) => `${r.nom} ${recup.get(r.id) ?? 0}`).join(', ')}), son bonus celui de la rareté`, TIREES.every((r) => (recup.get(r.id) ?? 0) > 0) && carte({ sorte: 'faction', race: 'humains' }, 'recuperation', 'rare').bonus === 0.12)
verifier('le délai passé, ce qui restait à choisir part en réserve', reserveApresLeDelai(ouvrirLeChoix(0)) === 1 && reserveApresLeDelai(ouvrirLeChoix(1)) === 2 && reserveApresLeDelai(apresUnChoix(ouvrirLeChoix(1))!) === 1)

{
  // (LA ZONE GRANDIT TOUT CE QUI EST UNE ZONE — 22/11 : le rayon de la Singularité, et celui de son effondrement)
  const puits = { id: 'puits', cadence: 5, degats: 11.5, portee: 130, vitesse: 0, vie: 0, dispersion: 0, guide: false, puits: { vitesse: 150, rayon: 45, force: 70, duree: 2, eclat: 28 } } as Arme
  const z = armeAmelioree(puits, 'portee', 0.25)
  verifier(`une carte « Portée » de +25 % : la Singularité, lancée à ${z.portee} (130), attire à ${z.puits!.rayon} (45), s'effondre à ${z.puits!.eclat} (28) ; sa force ne bouge pas (${z.puits!.force})`, proche(z.puits!.rayon, P(45, 0.25)) && proche(z.portee, P(130, 0.25)) && proche(z.puits!.eclat, P(28, 0.25)) && z.puits!.force === 70)
}
{
  // (« ZONE ET PORTÉE » GRANDIT L'IMPULSION, LA DÉTONATION ET LE RICOCHET DU LASER, prise avant ou après la variation —
  // Keko, 26/11 : prise avant, la variation posait sa zone par-dessus, à sa taille de départ)
  const laser = { id: 'laser', cadence: 1.1, degats: 9, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, infaillible: true } as Arme
  const cfg: ConfigVaisseau = { ...C, armes: [{ ...laser, place: 0 }] }
  const zp = carte({ sorte: 'arme', arme: 'laser' }, 'portee', 'legendaire')
  const spe = (id: string) => carteSpeciale(MUTATIONS.find((x) => x.id === id)!)
  const vu = (ids: string[], avant: boolean): Arme => {
    let b: Bonus = avant ? ajouterLeBonus([], zp) : []
    for (const id of ids) b = ajouterLeBonus(b, spe(id))
    return avecLesBonus(cfg, avant ? b : ajouterLeBonus(b, zp)).armes[0]
  }
  const ids = ['laser-detonation', 'laser-ricochet']
  const av = vu(ids, true)
  const ap = vu(ids, false)
  const tg = carte({ sorte: 'armes' }, 'portee', 'legendaire')
  const gl = avecLesBonus(cfg, ajouterLeBonus(ids.reduce<Bonus>((b, id) => ajouterLeBonus(b, spe(id)), []), tg)).armes[0]
  // (LA DURÉE FAIT DURER LA BOULE DE LA BOBINE — Keko, 26/11)
  const tesla = armeDeFaction('tesla')!.armes()[0]
  const td = armeAmelioree(tesla, 'cadence', 0.25)
  verifier(`la bobine tesla (${statsDeLArme(tesla).join(', ')}) : « Cadence et durée » +25 %, sa boule dure ${td.sphere?.duree} s (3)`, statsDeLArme(tesla).includes('cadence') && td.sphere?.duree === 3.75)
  // (« ZONE ET PORTÉE » SUR LES VARIATIONS DE LA BOBINE — Keko, 26/11 : le saut des arcs de l'Orage (d'abord la Conduction), l'anneau du Magnétisme,
  // l'explosion du Court-circuit, qui vaut `taille` fois la boule)
  const cfgT: ConfigVaisseau = { ...C, armes: [{ ...tesla, place: 0 }] }
  const bT = ['tesla-rebonds', 'tesla-magnetisme', 'tesla-court-circuit'].reduce<Bonus>((b, id) => ajouterLeBonus(b, spe(id)), ajouterLeBonus([], carte({ sorte: 'arme', arme: 'tesla' }, 'portee', 'legendaire')))
  const tz = avecLesBonus(cfgT, bT).armes[0].sphere!
  verifier(`« Zone et portée » légendaire sur la bobine : la boule ${tz.rayon} (42), le saut de l'Orage ${tz.foudre?.eventail?.saut} (45), l'anneau du Magnétisme ${tz.magnetisme?.rayon} (60), l'explosion du Court-circuit ${tz.rayon * tz.court!.taille} (63)`, proche(tz.rayon, P(42, 0.25)) && proche(tz.foudre?.eventail?.saut, P(45, 0.25)) && proche(tz.magnetisme?.rayon, P(60, 0.25)) && proche(tz.rayon * tz.court!.taille, P(63, 0.25)))
  // (LES MINES DURENT PLUS LONGTEMPS AVEC « CADENCE / DURÉE » — Keko, 01/12 : « évidemment sensible aux cartes qui
  // modifient la durée des effets »)
  const gr = armeDeFaction('grenades')!.armes()[0]
  const gm = avecLesBonus({ ...C, armes: [{ ...gr, place: 0 }] }, ajouterLeBonus(ajouterLeBonus([], carte({ sorte: 'arme', arme: 'grenades' }, 'cadence', 'legendaire')), spe('grenades-mines'))).armes[0]
  // (« ZONE / PORTÉE » SUR LES MINES grandit leur explosion, donc leur détection, qui en est la moitié — `DETECTION_DE_LA_MINE`)
  const gz = avecLesBonus({ ...C, armes: [{ ...gr, place: 0 }] }, ajouterLeBonus(ajouterLeBonus([], carte({ sorte: 'arme', arme: 'grenades' }, 'portee', 'legendaire')), spe('grenades-mines'))).armes[0]
  verifier(`« Zone / portée » légendaire sur les Mines : l'explosion ${gz.zone?.rayon} (28), la mine gardée (${gz.amorce !== undefined})`, proche(gz.zone?.rayon, P(28, 0.25)) && gz.amorce !== undefined)
  verifier(`« Cadence / durée » légendaire sur les Mines : la mine dure ${gm.amorce?.duree} s (4), la cadence ${gm.cadence} (1,5)`, gm.amorce?.duree === 5 && gm.cadence === 1.2)
  // (LA DURÉE, CE QUI A UNE VIE À SOI — Keko, 26/11 : la balise laser oui, la flaque de napalm non)
  const li = armeDeFaction('lien')!.armes()[0]
  verifier(`la balise laser, « Cadence et durée » (${statsDeLArme(li).join(', ')}) : +25 %, elle dure ${armeAmelioree(li, 'cadence', 0.25).lien?.duree} s (4) ; la flaque de napalm ne l'a plus`, statsDeLArme(li).includes('cadence') && armeAmelioree(li, 'cadence', 0.25).lien?.duree === 5)
  // (LE DÉLUGE ET LA BORDÉE DES MISSILES — Keko, 26/11 : une pluie de quatre mini-missiles à intervalles réguliers, qui garde
  // l'élément du missile ; les deux ailes ensemble)
  const mm = { id: 'minimissile', cadence: 3.2, degats: 80, portee: 120, vitesse: 110, vie: 1.8, dispersion: 0.25, guide: true, zone: { rayon: 18 } } as Arme
  const cm: ConfigVaisseau = { ...C, armes: [{ ...mm, place: 0 }, { ...mm, place: 1 }] }
  const dl = avecLesBonus(cm, ajouterLeBonus(ajouterLeBonus(ajouterLeBonus([], spe('missile-deluge')), spe('missile-incendiaire')), spe('missile-bordee'))).armes
  const pluie = dl.find((a) => a.essaim !== undefined)
  verifier(`le Déluge : ${dl.length} armes (3), la pluie de ${pluie?.essaim?.nombre} (4) toutes les ${pluie?.cadence} s (5), ${pluie?.degats} chacun (40), elle brûle avec Thermite (${pluie?.incendiaire !== undefined}) ; la Bordée, les deux ailes jumelées (${dl.filter((a) => a.jumele === true && a.essaim === undefined).length}, 2)`, dl.length === 3 && pluie?.essaim?.nombre === 4 && pluie.cadence === 5 && pluie.degats === 40 && pluie.incendiaire !== undefined && dl.filter((a) => a.jumele === true && a.essaim === undefined).length === 2)
  // (LA CHASSE DE L'ESCORTE CHOISIT SA PROIE PLUS LOIN — 26/11)
  const es = armeDeFaction('escorte')!.armes()[0]
  const ec = avecLesBonus({ ...C, armes: [{ ...es, place: 0 }] }, ajouterLeBonus(ajouterLeBonus([], carte({ sorte: 'arme', arme: 'escorte' }, 'portee', 'legendaire')), spe('escorte-chasse'))).armes[0]
  verifier(`« Zone et portée » légendaire sur l'escorte en Chasse : sa proie se choisit à ${ec.orbite?.laisse} du vaisseau (160)`, proche(ec.orbite?.laisse, P(160, 0.25)) && ec.orbite !== undefined && ec.orbite.chasse === true)
  // (l'Impulsion, retirée le 30/11 — remplacée par la Surchauffe, qui n'a pas de zone)
  verifier(`« Zone et portée » légendaire (+25 %), prise AVANT les variations : la Détonation ${av.detonation?.rayon} (24), le Ricochet ${av.ricochet?.portee} (80) ; prise après : ${ap.detonation?.rayon}, ${ap.ricochet?.portee} ; « toutes les armes » (+12,5 %) : ${gl.detonation?.rayon}, ${gl.ricochet?.portee}`, [av, ap].every((a) => proche(a.detonation?.rayon, P(24, 0.25)) && proche(a.ricochet?.portee, P(80, 0.25)) && proche(a.portee, P(120, 0.25))) && proche(gl.detonation?.rayon, P(24, 0.125)) && proche(gl.ricochet?.portee, P(80, 0.125)))
}
{
  // LES CARTES SPÉCIALES (Keko, 22/11 : aux niveaux 10, 20, 30, une nouvelle arme et une variation de l'arme principale au
  // moins ; ensuite, des variations des armes portées ; 4 armes au plus ; 6 armes par faction, 6 variations par arme)
  const laser = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, infaillible: true } as Arme
  const base: ConfigVaisseau = { ...C, armes: [{ ...laser, place: 0 }, { ...laser, place: 1 }] }
  const mu = (id: string): Mutation => MUTATIONS.find((x) => x.id === id)!
  const sortes = (cs: { mutation?: string }[]): string[] => cs.map((x) => mu(x.mutation!).sorte)
  const n9 = proposer(9, 9, 0, laser, 'humains')
  const n10 = proposer(9, 10, 0, laser, 'humains')
  const n10b = proposer(9, 10, 1, laser, 'humains', ['laser-corrosif'])
  const n15 = proposer(9, 15, 0, laser, 'humains', ['arme-railgun'])
  const n15manque = proposer(9, 15, 0, laser, 'humains')
  verifier(`au niveau ${NIVEAU_SPECIAL}, trois spéciales, deux nouvelles armes et une variation du laser (${n10.map((x) => x.mutation).join(', ')}) ; pas au 9, ni au second choix une fois prise, ni au 15 si on l'a prise ; manquée, elle revient`, n9.every((x) => x.rarete !== 'speciale') && n10.length === 3 && sortes(n10).filter((x) => x === 'arme').length === 2 && n10.some((x) => mu(x.mutation!).sorte === 'variation' && mu(x.mutation!).arme === 'laser') && n10b.every((x) => x.rarete !== 'speciale') && n15.every((x) => x.rarete !== 'speciale') && n15manque.every((x) => x.rarete === 'speciale'))
  // (quatre armes : plus de nouvelle arme ; après le niveau 30, des variations des armes portées)
  const armesDe = (ids: string[]): Arme[] => [laser, ...ids.flatMap((id) => armeDeFaction(id)!.armes())]
  const quatre = proposer(9, 30, 0, laser, 'humains', ['arme-railgun', 'arme-tesla'], armesDe(['railgun', 'tesla', 'obusier']))
  const n40 = proposer(9, 40, 0, laser, 'humains', ['arme-railgun', 'laser-corrosif', 'laser-ricochet'], armesDe(['railgun']))
  // (une arme seule, cinq de ses six variations prises : la dernière, et deux cartes ordinaires pour faire trois)
  const presque = proposer(9, 60, 0, laser, 'humains', ['laser-surchauffe', 'laser-detonation', 'laser-double', 'laser-ricochet', 'laser-concentre'])
  verifier(`moins de trois spéciales qui restent : des ordinaires complètent (${presque.map((x) => x.mutation ?? x.stat).join(', ')})`, presque.length === 3 && presque[0].mutation === 'laser-corrosif' && presque.slice(1).every((x) => x.rarete !== 'speciale'))
  verifier(`quatre armes portées : plus que des variations (${sortes(quatre).join(', ')}) ; au 40, trois variations des armes portées (${n40.map((x) => x.mutation).join(', ')})`, quatre.length > 0 && sortes(quatre).every((x) => x === 'variation') && n40.length === 3 && n40.every((x) => mu(x.mutation!).sorte === 'variation' && ['laser', 'railgun'].includes(mu(x.mutation!).arme) && !['laser-corrosif', 'laser-ricochet'].includes(x.mutation!)))
  // (une nouvelle arme a SON pool : ses cartes ordinaires reviennent avec celles du laser)
  let cartesDuRail = 0
  for (let n = 41; n < 300; n++) for (const x of proposer(5, n, 1, laser, 'humains', Array.from({ length: 999 }, (_, k) => `deja-${k}`), armesDe(['railgun']))) if (x.cible.sorte === 'arme' && x.cible.arme === 'railgun') cartesDuRail++
  // (prendre une nouvelle arme l'ajoute ; ses variations la changent)
  let b = ajouterLeBonus([], carteSpeciale(mu('arme-railgun')))
  b = ajouterLeBonus(b, carteSpeciale(mu('railgun-large')))
  b = ajouterLeBonus(b, carteSpeciale(mu('laser-detonation')))
  const c1 = avecLesBonus(base, b)
  verifier(`une nouvelle arme a ses cartes (${cartesDuRail} pour le railgun) ; prise, elle s'ajoute (${c1.armes.map((a) => a.id).join(', ')}), sa variation la change (calibre ${c1.armes.find((a) => a.id === 'railgun')?.balle?.calibre}) ; prises : ${mutationsPrises(b).join(', ')}`, cartesDuRail > 20 && c1.armes.filter((a) => a.id === 'railgun').length === 1 && c1.armes.find((a) => a.id === 'railgun')!.balle!.calibre === 5 && c1.armes.filter((a) => a.id === 'laser').length === 2 && c1.armes.every((a) => a.id !== 'laser' || a.detonation !== undefined) && mutationsPrises(b).join() === 'arme-railgun,railgun-large,laser-detonation')
  // (… les roquettes, puis le harpon, mis de côté — Keko, 23/11 — ; la balise laser est la sixième)
  // (le compte : six armes pour l'Empire, six variations pour chacune des neuf armes en jeu ; chaque variation change bien sa config)
  const ids = ['laser', 'mitraille', 'minimissile', ...ARMES_DE_FACTION.filter((x) => x.race === 'humains').map((x) => x.id)]
  let sansEffet = ''
  for (const id of ids)
    for (const v of MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === id)) {
      const depart = id === 'laser' ? base : id === 'mitraille' || id === 'minimissile' ? { ...C, armes: [{ ...laser, id, place: 0 }] } : avecLesBonus(base, ajouterLeBonus([], carteSpeciale(mu(`arme-${id}`))))
      if (JSON.stringify(v.appliquer(depart)) === JSON.stringify(depart)) sansEffet += ` ${v.id}`
    }
  // (les armes EN REVUE, leurs variations pas encore toutes tranchées — aucune depuis le Silo des missiles, 26/11)
  const EN_REVUE: Record<string, number> = {}
  verifier(`l'Empire a ${ARMES_DE_FACTION.filter((x) => x.race === 'humains').length} nouvelles armes ; six variations par arme (${ids.map((id) => `${id} ${MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === id).length}`).join(', ')}) ; aucune sans effet (${sansEffet || 'aucune'})`, ARMES_DE_FACTION.filter((x) => x.race === 'humains').length === 6 && ids.every((id) => MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === id).length === (EN_REVUE[id] ?? 6)) && sansEffet === '')
}
{
  // LA TENTACULE DU KRAKEN (Keko, 27/11) : ses variations — la Méduse, le Fouet refait, la Lacération, l'Envergure, la Langue, la Bouture : les six — changent toutes sa config ;
  // le Fouet AJOUTE une attaque, sans tentacule à lui — la piqûre reste ;
  // la Méduse ouvre les cartes d'électrocution
  const tentacule: Arme = { id: 'tentacule', cadence: 0.42, degats: 50, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, place: 0, tentacule: { ancres: [[-0.2, -4.8], [-0.2, 4.8]], aller: 0.2, tenue: 0.08, retour: 0.24, virage: 0.35, alterne: true } }
  const depart: ConfigVaisseau = { ...C, armes: [tentacule] }
  const variations = MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === 'tentacule')
  const sansEffet = variations.filter((v) => JSON.stringify(v.appliquer(depart)) === JSON.stringify(depart)).map((v) => v.id)
  const mu = (id: string): Mutation => MUTATIONS.find((x) => x.id === id)!
  const bouture = mu('tentacule-bouture').appliquer(depart).armes[0]
  const meduse = mu('tentacule-meduse').appliquer(depart).armes[0]
  const avecFouet = mu('tentacule-fouet').appliquer(depart)
  const fouet = avecFouet.armes[1]
  verifier(`la Tentacule a ${variations.length} variations (${variations.map((v) => v.nom).join(', ')}), aucune sans effet (${sansEffet.join(', ') || 'aucune'})`, variations.length === 6 && sansEffet.length === 0)
  verifier(`Bouture : « Cadence et durée » +50 % la fait vivre ${armeAmelioree(bouture, 'cadence', 0.5).bouture?.duree} s au lieu de 4`, armeAmelioree(bouture, 'cadence', 0.5).bouture?.duree === 6)
  {
    // (LA NUÉE : ses trois cartes ; « Cadence et durée » allonge la nuée fille ; les Lucioles ouvrent la carte « Brûlure »)
    const nuee: Arme = { id: 'nuee', cadence: 1, degats: 0, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, place: 0, nuee: { rayon: 14, budget: 110, deploiement: 0.3, periode: 0.4, festin: { pas: 0.01, max: 1, fonte: 10 } } }
    const dn: ConfigVaisseau = { ...C, armes: [nuee] }
    const vn = MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === 'nuee')
    const fille = mu('nuee-essaimage').appliquer(dn).armes[0]
    const lucioles = mu('nuee-lucioles').appliquer(dn).armes[0]
    const couvee = mu('nuee-couvee').appliquer(dn).armes[0]
    verifier(`Couvée : « Cadence / durée » +50 % la fait naître toutes les ${armeAmelioree(couvee, 'cadence', 0.5).couvee?.tous} s au lieu de 0,75, ses larves vivent toujours ${armeAmelioree(couvee, 'cadence', 0.5).couvee?.duree} s`, armeAmelioree(couvee, 'cadence', 0.5).couvee?.tous === 0.5 && armeAmelioree(couvee, 'cadence', 0.5).couvee?.duree === 3)
    verifier(`la Nuée a ${vn.length} variations (${vn.map((v) => v.nom).join(', ')}) ; « Cadence et durée » +50 % fait vivre la nuée fille ${armeAmelioree(fille, 'cadence', 0.5).essaimage?.duree} s au lieu de 6 ; les Lucioles ouvrent la carte « Brûlure »`, vn.length === 6 && vn.every((v) => JSON.stringify(v.appliquer(dn)) !== JSON.stringify(dn)) && armeAmelioree(fille, 'cadence', 0.5).essaimage?.duree === 9 && statsDeLArme(lucioles).includes('feu') && !statsDeLArme(nuee).includes('feu'))
  }
  {
    // (LES REJETONS : leurs trois premières cartes ; les Abyssaux ouvrent la carte « Givre »)
    const rejeton: Arme = { id: 'rejeton', cadence: 3.5, degats: 2, portee: 110, vitesse: 0, vie: 0, dispersion: 0, guide: false, place: 0, rejeton: { max: 3, duree: 14, vitesse: 70, acces: 5, vue: 90, allonge: 32, periode: 0.5 } }
    const dr: ConfigVaisseau = { ...C, armes: [rejeton] }
    const vr = MUTATIONS.filter((x) => x.sorte === 'variation' && x.arme === 'rejeton')
    const abyssaux = mu('rejetons-abyssaux').appliquer(dr).armes[0]
    verifier(`les Rejetons ont ${vr.length} variations (${vr.map((v) => v.nom).join(', ')}), aucune sans effet ; les Abyssaux ouvrent la carte « Givre »`, vr.length === 6 && statsDeLArme(mu('rejetons-faucheurs').appliquer(dr).armes[0]).includes('portee') && proche(armeAmelioree(mu('rejetons-faucheurs').appliquer(dr).armes[0], 'portee', 0.5).faux?.rayon, P(34, 0.5)) && vr.every((v) => JSON.stringify(v.appliquer(dr)) !== JSON.stringify(dr)) && statsDeLArme(abyssaux).includes('givre') && !statsDeLArme(rejeton).includes('givre'))
  }
  verifier('Méduse : la tentacule électrocute, la carte « Électrocution » paraît', statsDeLArme(meduse).includes('electrocution') && !statsDeLArme(tentacule).includes('electrocution'))
  verifier(`Fouet : la piqûre reste, le fouet s'y ajoute — une seconde arme sans tentacule (${fouet?.degats} toutes les ${fouet?.cadence} s)`, avecFouet.armes.length === 2 && avecFouet.armes[0].tentacule !== undefined && fouet.tentacule === undefined && fouet.fouet !== undefined && fouet.degats === 50 && fouet.cadence === 1.2)
}
{
  // LES ÉTATS NE SE PRENNENT QUE POUR TOUTES LES ARMES (Keko, 23/11 : « une augmentation d'un état concerne toujours toutes
  // les armes ») : un laser corrosif — jamais de carte d'état à une arme ; la corrosion de toutes les armes paraît, au
  // bonus entier ; ni feu ni givre, que rien n'applique ; un laser nu, aucune carte d'état
  const nu = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, infaillible: true } as Arme
  const corrosif = { ...nu, corrosif: { duree: 3, bonus: 0.35 } } as Arme
  const deja = Array.from({ length: 999 }, (_, k) => `deja-${k}`)
  const tirees = (a: Arme) => Array.from({ length: 400 }, (_, n) => proposer(7, n + 1, 0, a, 'humains', deja, [a])).flat()
  const avec = tirees(corrosif)
  const aUneArme = avec.filter((x) => x.cible.sorte === 'arme' && ['feu', 'corrosion', 'givre'].includes(x.stat)).length
  const aToutes = avec.filter((x) => x.cible.sorte === 'armes' && x.stat === 'corrosion').length
  const autres = avec.filter((x) => x.cible.sorte === 'armes' && (x.stat === 'feu' || x.stat === 'givre')).length
  const sans = tirees(nu).filter((x) => ['feu', 'corrosion', 'givre'].includes(x.stat)).length
  const entier = carte({ sorte: 'armes' }, 'corrosion', 'rare').bonus === carte({ sorte: 'arme', arme: 'laser' }, 'degats', 'rare').bonus
  verifier(`les états à toutes les armes : à une arme ${aUneArme} (0), corrosion de toutes ${aToutes} (plus de 0, au bonus entier : ${entier}), feu ou givre ${autres} (0) ; un laser nu, ${sans} (0)`, aUneArme === 0 && aToutes > 0 && entier && autres === 0 && sans === 0)
}
{
  // LA CORROSION DU VORTEX À 20 % (Keko, 24/11) : la carte Corrosion du laser la pose ; `corrosionPosee` met chaque source
  // d'une arme (acide, mines, traînée, parasites, laser) à ce bonus
  const laser = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false } as Arme
  const corrode = MUTATIONS.find((x) => x.id === 'laser-corrosif')!.appliquer({ ...C, armes: [laser] }).armes[0].corrosif?.bonus
  const vouivre = { ...laser, crachat: { cone: 1, duree: 3, acide: { duree: 3, dps: 0, bonus: 0.35 } }, mine: { corrosion: { duree: 4, bonus: 0.35 } } } as unknown as Arme
  const posee = corrosionPosee(vouivre, CORROSION_DU_VORTEX)
  verifier(`la corrosion du vortex : la carte du laser ${corrode} (0,25) ; posée, l'acide ${posee.crachat?.acide.bonus}, les mines ${posee.mine?.corrosion?.bonus} (0,25)`, corrode === 0.25 && posee.crachat?.acide.bonus === 0.25 && posee.mine?.corrosion?.bonus === 0.25)
}
{
  // L'ÉLECTROCUTION (Keko, 24/11) : posée sur les drones à arcs, la chaîne et la tempête, pas sur le canon ; sa carte n'est
  // qu'à toutes les armes, au bonus entier ; légendaire, sa chance passe de 20 % à 25 % (Keko, 01/12)
  const chaine = { id: 'chaine', cadence: 1.5, degats: 80, portee: 90, vitesse: 0, vie: 0, dispersion: 0, guide: false, chaine: { rebonds: 4, saut: 45, attenuation: 0.8 } } as Arme
  const posee = electrocutionPosee(chaine)
  const nue = electrocutionPosee({ id: 'canon', cadence: 1, degats: 10, portee: 100, vitesse: 300, vie: 1, dispersion: 0, guide: false } as Arme)
  const plus = armeAmelioree(posee, 'electrocution', 0.25)
  verifier(`l'électrocution : la chaîne électrocute (${posee.electrocution?.chance}), le canon non (${nue.electrocution === undefined}) ; une carte de +25 % : la chance ${plus.electrocution?.chance} (0,25) ; à toutes les armes seulement (${ETATS.has('electrocution') && statsDeLArme(posee).includes('electrocution')})`, posee.electrocution?.chance === 0.2 && nue.electrocution === undefined && Math.abs((plus.electrocution?.chance ?? 0) - 0.25) < 1e-9 && ETATS.has('electrocution'))
}
{
  // CE QUE FONT LES QUATRE CARTES D'ÉTAT, PRISES COMME EN JEU (Keko, 01/12) — à +25 % chacune, sur des armes qui appliquent
  // l'état : ÉLECTROCUTION, les dégâts de l'arc (le renfort, voir `jeu.verif.ts`) ET sa chance (20 % → 25 %) — et « Zone / portée » de
  // l'arme, son saut ; CORROSION, ce que l'insecte rongé prend en plus (20 % → 25 %) ; BRÛLURE, ses dégâts par seconde
  // (20 → 25) ; GIVRE, le ralentissement (un insecte à 0,5 de sa vitesse, la moitié ôtée ; +25 % : 0,625 ôtée, 0,375)
  const bobine = armeDeFaction('tesla')!.armes()[0]
  const corrosif = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, corrosif: { duree: 3, bonus: 0.2 } } as Arme
  const flammes = { id: 'flammes', cadence: 0.1, degats: 60, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 2, dpsBrulure: 20 } } as Arme
  const glace = { id: 'glace', cadence: 1, degats: 10, portee: 100, vitesse: 300, vie: 1, dispersion: 0, guide: false, givre: { rayon: 20, duree: 2, dps: 0, ralenti: 0.5 } } as unknown as Arme
  const tous = (stat: Parameters<typeof armeAmelioree>[1]) => ({ id: `armes:${stat}`, cible: { sorte: 'armes' } as const, stat, somme: 0.25 })
  const cv = avecLesBonus({ ...C, brulureDesEtats: 20, arcDElectrocution: 60, armes: [bobine, corrosif, flammes, glace] }, [tous('electrocution'), tous('corrosion'), tous('feu'), tous('givre'), { id: `arme:${bobine.id}:portee`, cible: { sorte: 'arme', arme: bobine.id }, stat: 'portee', somme: 0.25 }])
  const [b, l, , g] = cv.armes
  const ralenti = (g as unknown as { givre: { ralenti: number } }).givre.ralenti
  verifier(`les quatre cartes d'état à +25 % : électrocution, renfort ${cv.renforts.electrocution} (0,25), chance ${b.electrocution?.chance} (0,25), saut sous « Zone / portée » ${b.electrocution?.saut} (56,25) ; corrosion ${l.corrosif?.bonus} (0,25) ; brûlure ${cv.brulureDesEtats} (25) ; givre, le ralenti ${ralenti} (0,375)`,
    cv.renforts.electrocution === 0.25 && Math.abs((b.electrocution?.chance ?? 0) - 0.25) < 1e-9 && proche(b.electrocution?.saut, P(45, 0.25)) && Math.abs((l.corrosif?.bonus ?? 0) - 0.25) < 1e-9 && cv.brulureDesEtats === 25 && Math.abs(ralenti - 0.375) < 1e-9)
}
{
  // LA BRÛLURE UNIQUE DU VORTEX GRANDIT AVEC LA CARTE « BRÛLURE » (Keko, 24/11) : 20 par seconde, +25 % → 25
  const flammes = { id: 'flammes', cadence: 0.1, degats: 60, portee: 40, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 2, dpsBrulure: 20 } } as Arme
  const cv = avecLesBonus({ ...C, brulureDesEtats: 20, armes: [flammes] }, [{ id: 'armes:feu', cible: { sorte: 'armes' }, stat: 'feu', somme: 0.25 }])
  verifier(`la brûlure du vortex : 20, une carte de +25 %, ${cv.brulureDesEtats} (25)`, cv.brulureDesEtats === 25)
}
{
  // LES CARTES D'ÉLÉMENT AU POOL DES SPÉCIALES (Keko, 24/11) : seulement si une arme portée applique l'élément — un laser
  // corrosif, au niveau 40, sur vingt tirages : la carte de la corrosion paraît, jamais celle du givre ni du feu ; prise,
  // elle allume sa règle
  const corrosif = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, corrosif: { duree: 3, bonus: 0.2 } } as Arme
  const vues = new Set<string>()
  for (let g = 1; g <= 20; g++) for (const t of proposer(g, 40, 0, corrosif, 'humains', ['arme-railgun', 'arme-obusier', 'arme-tesla'], [corrosif])) if (t.mutation !== undefined) vues.add(t.mutation)
  const mu = MUTATIONS.find((x) => x.id === 'element-affaiblissement')!
  // (PRISE COMME EN JEU, par les bonus du vol — `avecLesBonus` : elle ne s'appliquait pas, sa cible « toutes les armes » la sautait)
  const prise = avecLesBonus({ ...C, armes: [corrosif] }, ajouterLeBonus([], carteSpeciale(mu)))
  verifier(`les cartes d'élément : un laser corrosif voit ${[...vues].filter((x) => x.startsWith('element')).join(', ') || 'aucune'} (element-affaiblissement) ; prise, la règle ${prise.elementaires.affaiblissement}`, vues.has('element-affaiblissement') && !vues.has('element-givre') && !vues.has('element-feu') && !vues.has('element-electrocution') && prise.elementaires.affaiblissement)
}
{
  // UNE CARTE D'ÉTAT GRANDIT TOUS LES EFFETS DE SON ÉLÉMENT (Keko, 24/11 — voir `ConfigVaisseau.renforts`) : une carte
  // « Corrosion » de +25 % et une « Électrocution » de +10 % font leurs renforts ; le givre et le feu restent à zéro
  const corrosif = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, corrosif: { duree: 3, bonus: 0.2 } } as Arme
  const cr = avecLesBonus({ ...C, armes: [corrosif] }, [{ id: 'armes:corrosion', cible: { sorte: 'armes' }, stat: 'corrosion', somme: 0.25 }, { id: 'armes:electrocution', cible: { sorte: 'armes' }, stat: 'electrocution', somme: 0.1 }])
  verifier(`les renforts des cartes d'état : corrosion ${cr.renforts.corrosion} (0,25), électrocution ${cr.renforts.electrocution} (0,1), givre ${cr.renforts.givre}, feu ${cr.renforts.feu} (0)`, cr.renforts.corrosion === 0.25 && cr.renforts.electrocution === 0.1 && cr.renforts.givre === 0 && cr.renforts.feu === 0)
}
{
  // LA BOBINE TESLA ÉLECTROCUTE (Keko, 24/11) : son arme porte l'électrocution du vortex, et la carte « Électrocution » est
  // à son pool
  const bobine = armeDeFaction('tesla')!.armes()[0]
  verifier(`la bobine électrocute : chance ${bobine.electrocution?.chance} (0,2), sa carte d'état ${statsDeLArme(bobine).includes('electrocution')}`, bobine.electrocution?.chance === 0.2 && statsDeLArme(bobine).includes('electrocution'))
}
{
  // LA FLAQUE DE LA DISSOLUTION PREND LES CARTES DE L'ARME QUI RONGE (Keko, 01/12) : un laser corrosif à « Zone / portée »
  // +25 % et « Cadence / durée » +50 %, plus « Zone / portée » +10 % à toutes les armes ; un canon sain à +200 % de zone,
  // qui ne compte pas : zone 1,35, durée 1,5 ; sans arme qui ronge, 1 et 1
  const corrosif = { id: 'laser', cadence: 2.2, degats: 90, portee: 120, vitesse: 420, vie: 0.7, dispersion: 0, guide: false, corrosif: { duree: 3, bonus: 0.25 } } as Arme
  const sain = { id: 'canon', cadence: 1, degats: 10, portee: 100, vitesse: 300, vie: 1, dispersion: 0, guide: false } as Arme
  const b: Bonus = [
    { id: 'arme:laser:portee', cible: { sorte: 'arme', arme: 'laser' }, stat: 'portee', somme: 0.25 },
    { id: 'arme:laser:cadence', cible: { sorte: 'arme', arme: 'laser' }, stat: 'cadence', somme: 0.5 },
    { id: 'armes:portee', cible: { sorte: 'armes' }, stat: 'portee', somme: 0.1 },
    { id: 'arme:canon:portee', cible: { sorte: 'arme', arme: 'canon' }, stat: 'portee', somme: 2 },
  ]
  const f = avecLesBonus({ ...C, armes: [corrosif, sain] }, b).flaqueDeDissolution
  const rien = avecLesBonus({ ...C, armes: [sain] }, b).flaqueDeDissolution
  // (… ET L'EXPLOSION DE LA COMBUSTION, celles de l'arme qui enflamme : un canon incendiaire à « Zone / portée » +40 %)
  const brule = { ...sain, id: 'feu', incendiaire: { duree: 3, dps: 20 } } as Arme
  const ex = avecLesBonus({ ...C, armes: [brule, sain] }, [...b, { id: 'arme:feu:portee', cible: { sorte: 'arme', arme: 'feu' }, stat: 'portee', somme: 0.4 }]).explosionDeCombustion
  verifier(`l'explosion de la combustion prend les cartes de l'arme qui enflamme : ${ex.toFixed(2)} (1,5)`, proche(ex, Math.sqrt(1.5)))
  // (… ET L'AURA GLACIALE, celles de l'arme qui givre : « Zone / portée » +30 %, et +10 % à toutes les armes : 1,4)
  const glace = { ...sain, id: 'glace', gel: { duree: 1.5, ralenti: 0.5 } } as Arme
  const au = avecLesBonus({ ...C, armes: [glace, sain] }, [...b, { id: 'arme:glace:portee', cible: { sorte: 'arme', arme: 'glace' }, stat: 'portee', somme: 0.3 }]).auraGlaciale
  verifier(`l'aura glaciale prend les cartes de l'arme qui givre : ${au.toFixed(2)} (1,4)`, proche(au, Math.sqrt(1.4)))
  // (LE RALENTISSEMENT DU GIVRE, DÉGRESSIF AU-DELÀ DE 75 % — Keko, 01/12 : de 50 %, +50 % le mène à 75 %, +100 % à 87,5 %,
  // +900 % reste sous 100 %)
  const ote = (k: number): number => 1 - ((armeAmelioree(glace, 'givre', k) as unknown as { gel: { ralenti: number } }).gel.ralenti)
  verifier(`le givre ôte ${(ote(0) * 100).toFixed(1)} % (50), +50 % ${(ote(0.5) * 100).toFixed(1)} % (75), +100 % ${(ote(1) * 100).toFixed(1)} % (87,5), +900 % ${(ote(9) * 100).toFixed(1)} % (sous 100)`, Math.abs(ote(0) - 0.5) < 1e-9 && Math.abs(ote(0.5) - 0.75) < 1e-9 && Math.abs(ote(1) - 0.875) < 1e-9 && ote(9) < 1)
  verifier(`la flaque prend les cartes de l'arme qui ronge : zone ${f.zone.toFixed(2)} (1,35), durée ${f.duree} (1,5) ; sans arme qui ronge, ${rien.zone} et ${rien.duree} (1)`, proche(f.zone, Math.sqrt(1.35)) && f.duree === 1.5 && rien.zone === 1 && rien.duree === 1)
}
{
  // (LES MINI-MISSILES DE L'ESCORTE EXPLOSENT PLUS LARGE AVEC « ZONE / PORTÉE » — Keko, 01/12 : leur rayon, 11, est une zone ;
  // la carte de l'escorte, légendaire, le grandit — dans les deux ordres)
  const esc = armeDeFaction('escorte')!.armes()
  const zone = (b: Bonus): number | undefined => avecLesBonus({ ...C, armes: esc.map((a, i) => ({ ...a, place: i })) }, b).armes.find((a) => a.id === 'escorte')?.missiles?.rayon
  const mi = carteSpeciale(MUTATIONS.find((x) => x.id === 'escorte-missiles')!)
  const po = carte({ sorte: 'arme', arme: 'escorte' }, 'portee', 'legendaire')
  const [z0, z1, z2] = [zone(ajouterLeBonus([], mi)), zone(ajouterLeBonus(ajouterLeBonus([], mi), po)), zone(ajouterLeBonus(ajouterLeBonus([], po), mi))]
  verifier(`les mini-missiles de l'escorte : explosion ${z0} (11), sous « Zone / portée » légendaire ${z1} et ${z2} (${11 * (1 + po.bonus)})`, z0 === 11 && z1 !== undefined && proche(z1, P(11, po.bonus)) && z1 === z2)
}
// LES BALLES ACIDES DE L'ESCORTE (Keko, 24/11) : prise, la carte pose la corrosion du vortex sur tous les mini-avions,
// ceux de l'Escadrille compris, dans les deux ordres
{
  const mu = (id: string): Mutation => MUTATIONS.find((x) => x.id === id)!
  const prendre = (ids: string[]): ConfigVaisseau => avecLesBonus(base, ids.reduce((b, id) => ajouterLeBonus(b, carteSpeciale(mu(id))), [] as ReturnType<typeof ajouterLeBonus>))
  const ronge = (c: ConfigVaisseau): string => c.armes.filter((a) => a.id === 'escorte').map((a) => (a.corrosif?.bonus === CORROSION_DU_VORTEX ? 'R' : '-')).join('')
  const [avant, apres] = [prendre(['arme-escorte', 'escorte-acide', 'escorte-plus']), prendre(['arme-escorte', 'escorte-plus', 'escorte-acide'])]
  verifier(`les balles acides : les mini-avions rongent (${ronge(avant)} et ${ronge(apres)}, RRRR) ; plus de feu ni de gel (${MUTATIONS.some((x) => x.id === 'escorte-incendiaires' || x.id === 'escorte-cryo')})`, ronge(avant) === 'RRRR' && ronge(apres) === 'RRRR' && !MUTATIONS.some((x) => x.id === 'escorte-incendiaires' || x.id === 'escorte-cryo'))
  // (LES MISSILES, à la place des Roquettes — Keko, 25/11 : les quatre avions de l'Escadrille en tirent, à la même cadence
  // et aux mêmes dégâts, dans les deux ordres)
  const lance = (c: ConfigVaisseau): string => c.armes.filter((a) => a.id === 'escorte').map((a) => (a.missiles?.rayon === 11 && Math.abs(a.cadence - 0.45 * 2.5) < 1e-9 && a.degats === 60 ? 'M' : '-')).join('')
  const [m1, m2] = [prendre(['arme-escorte', 'escorte-missiles', 'escorte-plus']), prendre(['arme-escorte', 'escorte-plus', 'escorte-missiles'])]
  verifier(`les missiles de l'escorte : ${lance(m1)} et ${lance(m2)} (MMMM) ; plus de Roquettes (${MUTATIONS.some((x) => x.id === 'escorte-roquettes')})`, lance(m1) === 'MMMM' && lance(m2) === 'MMMM' && !MUTATIONS.some((x) => x.id === 'escorte-roquettes'))
  // (LA CHASSE, à la place du Ricochet — Keko, 25/11 : les quatre avions de l'Escadrille chassent, dans les deux ordres)
  const chassent = (c: ConfigVaisseau): string => c.armes.filter((a) => a.id === 'escorte').map((a) => (a.orbite?.chasse === true && a.orbite.ailier === false && a.orbite.laisse === 160 ? 'C' : '-')).join('')
  const [c1, c2] = [prendre(['arme-escorte', 'escorte-chasse', 'escorte-plus']), prendre(['arme-escorte', 'escorte-plus', 'escorte-chasse'])]
  verifier(`la chasse de l'escorte : ${chassent(c1)} et ${chassent(c2)} (CCCC) ; plus de Ricochet (${MUTATIONS.some((x) => x.id === 'escorte-ricochet')})`, chassent(c1) === 'CCCC' && chassent(c2) === 'CCCC' && !MUTATIONS.some((x) => x.id === 'escorte-ricochet'))
  // (LA CADENCE MONTANTE, à la place du Kamikaze — Keko, 25/11 : les quatre avions de l'Escadrille l'ont, dans les deux ordres)
  const montent = (c: ConfigVaisseau): string => c.armes.filter((a) => a.id === 'escorte').map((a) => (a.montee?.max === 2 && a.montee.duree === 3 ? 'C' : '-')).join('')
  const [k1, k2] = [prendre(['arme-escorte', 'escorte-montee', 'escorte-plus']), prendre(['arme-escorte', 'escorte-plus', 'escorte-montee'])]
  verifier(`la cadence montante de l'escorte : ${montent(k1)} et ${montent(k2)} (CCCC) ; plus de Kamikaze ni de Perforantes (${MUTATIONS.some((x) => x.id === 'escorte-kamikaze' || x.id === 'escorte-perforantes')})`, montent(k1) === 'CCCC' && montent(k2) === 'CCCC' && !MUTATIONS.some((x) => x.id === 'escorte-kamikaze' || x.id === 'escorte-perforantes'))
}
// DES NOMS DE CARTES SPÉCIALES TOUS DIFFÉRENTS (Keko, 25/11 : « attention avec les titres cryogénie, cryogénique ; on veut
// vraiment que les noms des cartes spéciales soient différents ; passe tout en vérification ») : les armes, les variations
// et les cartes d'élément — celles en réserve comprises, pour le jour où elles reviennent. Deux noms se ressemblent trop
// s'ils sont pareils aux accents, à la casse et au pluriel près, ou s'ils partagent la racine d'un mot (ses six premières
// lettres, ou toutes s'il en a moins) — sauf les noms des projectiles, « double » et « lance », qui disent seulement sur
// quoi porte la carte (« Grenades givrées », « Lance-grenades », « Lance-missiles »)
{
  const GENERIQUES = ['laser', 'missile', 'balle', 'grenade', 'roquette', 'cable', 'balise', 'harpon', 'double', 'lance']
  const mots = (nom: string): string[] =>
    nom
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z]+/)
      .map((m) => m.replace(/[sx]$/, ''))
      .filter((m) => m.length > 0)
  const racines = (nom: string): string[] => mots(nom).filter((m) => m.length >= 5 && !GENERIQUES.includes(m))
  const proches = (a: string, b: string): boolean => {
    if (mots(a).join(' ') === mots(b).join(' ')) return true
    return racines(a).some((x) => racines(b).some((y) => x.slice(0, Math.min(6, x.length, y.length)) === y.slice(0, Math.min(6, x.length, y.length))))
  }
  const cartes = [...MUTATIONS, ...VARIATIONS_EN_RESERVE, ...ARMES_EN_RESERVE.map((af) => ({ id: `arme-${af.id}`, nom: af.nom }))]
  const doublons: string[] = []
  cartes.forEach((x, i) => cartes.slice(i + 1).forEach((y) => proches(x.nom, y.nom) && doublons.push(`${x.nom} (${x.id}) / ${y.nom} (${y.id})`)))
  verifier(`${cartes.length} cartes spéciales, aucun nom trop proche d'un autre (${doublons.join(' ; ') || 'aucun'})`, doublons.length === 0)
}
// PLUS DE SPÉCIALES POUR L'ARME (Keko, 02/12 — voir `proposer`) : toutes les variations du laser prises, sans nouvelle
// arme, une spéciale due propose des LÉGENDAIRES DE SES ARMES, pas une hors armement ; prise, elle compte comme une spéciale
{
  const laser = { id: 'laser', cadence: 1, degats: 10, portee: 120, vitesse: 400, vie: 0.7, dispersion: 0, guide: false } as Arme
  const variations = MUTATIONS.filter((mu) => mu.sorte === 'variation' && mu.arme === 'laser').map((mu) => mu.id)
  // (assez de spéciales déjà prises pour dépasser les niveaux mixtes : seules les variations seraient proposées)
  const prises = [...variations, ...Array.from({ length: 6 }, (_, k) => `deja-${k}`)]
  const niveau = (prises.length + 1) * NIVEAU_SPECIAL
  const c = proposer(31, niveau, 0, laser, 'humains', prises, [laser])
  const toutes = c.every((ta) => ta.rarete === 'legendaire' && ta.tientLieu === true && ta.cible.sorte === 'arme' && ta.cible.arme === 'laser')
  let b: Bonus = []
  b = ajouterLeBonus(b, c[0])
  b = ajouterLeBonus(b, c[0])
  verifier(`plus de spéciales pour l'arme : ${c.map((ta) => `${ta.rarete} ${ta.stat}`).join(', ')} ; prises deux fois, ${mutationsPrises(b).length} spéciales comptées`, c.length === 3 && toutes && new Set(c.map((ta) => ta.stat)).size === 3 && mutationsPrises(b).length === 2)
}

// LE BILAN DES ARMES (Keko, 03/12 — voir `bilanDesArmes`) : deux cartes de critique sur l'arme et une de dégâts, une
// variation : quatre cartes propres ; la carte de critique de toutes les armes s'ajoute au cumul, pas au compte ; une autre
// arme n'a que le cumul de toutes les armes
{
  const [a0, a1] = [armeDeFaction('railgun')!.armes()[0], armeDeFaction('obusier')!.armes()[0]]
  const v = MUTATIONS.find((mu) => mu.sorte === 'variation' && mu.arme === a0.id)!
  let b: Bonus = []
  for (const ta of [carte({ sorte: 'arme', arme: a0.id }, 'critique', 'rare'), carte({ sorte: 'arme', arme: a0.id }, 'critique', 'commune'), carte({ sorte: 'arme', arme: a0.id }, 'degats', 'rare'), carteSpeciale(v), carte({ sorte: 'armes' }, 'critique', 'rare'), carte({ sorte: 'faction', race: 'humains' }, 'blindage', 'rare')]) b = ajouterLeBonus(b, ta)
  const [x0, x1] = bilanDesArmes([a0, a1], b)
  const crit = (x: typeof x0) => x.stats.find((s) => s.stat === 'critique')?.somme ?? 0
  const attendu = b.filter((x) => x.stat === 'critique').reduce((s, x) => s + x.somme, 0)
  verifier(`le bilan des armes : ${a0.id} ${x0.cartes} cartes (4), critique +${Math.round(crit(x0) * 1000) / 10} %, spéciales ${x0.speciales.join(', ')} ; ${a1.id} ${x1.cartes} carte, critique +${Math.round(crit(x1) * 1000) / 10} %`, x0.cartes === 4 && Math.abs(crit(x0) - attendu) < 1e-9 && x0.speciales.length === 1 && x0.speciales[0] === v.nom && x1.cartes === 0 && crit(x1) > 0 && crit(x1) < crit(x0) && x1.speciales.length === 0)
}

// LES CARTES SPÉCIALES DU LANCE-FLAMMES ET LES CARTES NORMALES (Keko, 06/12 : « s'assurer que chaque carte spéciale du
// lance-flammes est affectée par les cartes de zone / portée et de cadence / durée ») : toutes prises, la carte « Dégâts »
// ne touche que les dégâts de l'arme — pas les facteurs des spéciales (le jet passait de ×2,5 à ×3,5 à +10 %) ;
// « Cadence / durée » presse la flamme, la Déferlante et les Feux follets, une seule fois ; « Zone / portée » allonge la
// flamme (et donc le jet, la vague, la quête des follets), ouvre le cône, élargit la Comète (dégressive, comme toute zone), pas l'évasement de la Fournaise ; la durée allonge la Comète
{
  const lf = MUTATIONS.filter((mu) => mu.sorte === 'variation' && mu.arme === 'flammes').reduce((c, mu) => mu.appliquer(c), { ...C, armes: [{ id: 'flammes', cadence: 0.1, degats: 60, portee: 55, vitesse: 0, vie: 0, dispersion: 0, guide: false, flamme: { cone: 0.5, brulure: 2, dpsBrulure: 20 } } as Arme] } as ConfigVaisseau).armes[0]
  const fl = lf.flamme!
  const d = armeAmelioree(lf, 'degats', 0.1)
  const ca = armeAmelioree(lf, 'cadence', 1)
  const po = armeAmelioree(lf, 'portee', 1)
  const memes = (x: Arme): boolean => x.flamme!.jet!.facteur === fl.jet!.facteur && x.flamme!.fournaise!.gain === fl.fournaise!.gain && x.flamme!.deferlante!.part === fl.deferlante!.part && x.flamme!.follets!.part === fl.follets!.part
  verifier(`les spéciales du lance-flammes : Dégâts +10 % → l'arme ${d.degats} (66), les facteurs intacts (${memes(d)}) ; Cadence +100 % → la flamme ${ca.cadence} s, la vague ${ca.flamme!.deferlante!.tous} s, les follets ${ca.flamme!.follets!.tous} s (0,05 ; 1,25 ; 0,75) ; Portée +100 % → ${po.portee}, cône ${po.flamme!.cone}, Comète ${po.flamme!.chemin!.rayon.toFixed(2)} et ${ca.flamme!.chemin!.duree} s, évasement ${po.flamme!.fournaise!.evasement} (110 ; 1 ; ${P(fl.chemin!.rayon, 1).toFixed(2)} et ${fl.chemin!.duree * 2} s ; ${fl.fournaise!.evasement})`,
    d.degats === 66 && memes(d) && ca.cadence === 0.05 && ca.flamme!.deferlante!.tous === 1.25 && ca.flamme!.follets!.tous === 0.75 && proche(po.portee, P(55, 1)) && proche(po.flamme!.cone, P(0.5, 1)) && proche(po.flamme!.chemin!.rayon, P(fl.chemin!.rayon, 1)) && ca.flamme!.chemin!.duree === fl.chemin!.duree * 2 && po.flamme!.fournaise!.evasement === fl.fournaise!.evasement)
}

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
// (le Rayon orbital : la zone l'élargit, la durée le fait durer ; l'Étincelle : la durée seule — Keko, 07/12)
{
  const r = { id: 'rayon', cadence: 0.1, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false } as Arme
  const bl = { tous: 2.6, duree: 0.7, longueur: 70, degats: 13, brulure: 2, dpsBrulure: 1.5, depart: 0, trace: { avant: 48, apres: 48, rayon: 6, travers: true }, pilier: { tous: 6, duree: 3, rayon: 10, vitesse: 50, part: 0.3, tic: 0.25, portee: 110 }, etincelle: { duree: 3, taille: 3, vitesse: 90, part: 0.15, tic: 0.25 } }
  const a = { ...r, balayage: bl }
  const z = armeAmelioree(a, 'portee', 1).balayage!
  const d = armeAmelioree(a, 'cadence', 1).balayage!
  verifier(`zone +100 % : le Rayon orbital ${z.pilier!.rayon.toFixed(1)} de large (10), l'Étincelle ${z.etincelle!.taille} (3) ; durée +100 % : le Rayon orbital ${d.pilier!.duree} s (3), l'Étincelle ${d.etincelle!.duree} s (3), sa taille ${d.etincelle!.taille}`,
    Math.abs(z.pilier!.rayon - 10 * Math.SQRT2) < 1e-9 && z.etincelle!.taille === 3 && z.etincelle!.duree === 3 && d.pilier!.duree === 6 && d.etincelle!.duree === 6 && d.etincelle!.taille === 3)
}

// LES SIX CARTES DU RAYON SOUS « ZONE / PORTÉE » ET « CADENCE / DURÉE » (Keko, 07/12 : « vérifie que toutes les cartes
// spéciales du rayon thermique fonctionnent bien avec les cartes de zone portée et cadence durée ») : les vraies
// variations, prises toutes, puis +100 % de chaque carte — la zone et la portée ×1,41 (la racine), la cadence divise
// l'attente et le tracé par deux, la durée double ce qui a une vie à soi ; ce qui n'est ni l'un ni l'autre ne bouge pas
{
  const r = { id: 'rayon', cadence: 0.1, degats: 0, portee: 70, vitesse: 0, vie: 0, dispersion: 0, guide: false, balayage: { tous: 2.6, duree: 0.7, longueur: 70, degats: 13, brulure: 2, dpsBrulure: 1.5, depart: 0, trace: { avant: 48, apres: 48, rayon: 6, travers: true } } } as Arme
  const six = ['rayon-brulis', 'rayon-croisee', 'rayon-orbital', 'rayon-etincelle', 'rayon-crescendo', 'rayon-retour']
  let cf = { ...C, armes: [r] } as ConfigVaisseau
  for (const id of six) cf = MUTATIONS.find((mu) => mu.id === id)!.appliquer(cf)
  const a = cf.armes[0]
  const b = a.balayage!
  const z = armeAmelioree(a, 'portee', 1).balayage!
  const d = armeAmelioree(a, 'cadence', 1).balayage!
  const R2 = Math.SQRT2
  const pres = (x: number, y: number): boolean => Math.abs(x - y) < 1e-6
  const zoneOk = {
    trait: pres(z.longueur, b.longueur * R2) && pres(z.trace!.avant, b.trace!.avant * R2) && pres(z.trace!.apres, b.trace!.apres * R2) && pres(z.trace!.rayon, b.trace!.rayon * R2),
    dechirure: pres(z.trainee!.rayon, b.trainee!.rayon * R2) && z.trainee!.duree === b.trainee!.duree,
    miroir: z.miroir!.distance === b.miroir!.distance,
    orbital: pres(z.pilier!.rayon, b.pilier!.rayon * R2) && pres(z.pilier!.portee, b.pilier!.portee * R2) && z.pilier!.duree === b.pilier!.duree,
    etincelle: z.etincelle!.taille === b.etincelle!.taille && z.etincelle!.duree === b.etincelle!.duree,
    crescendo: z.crescendo!.pas === b.crescendo!.pas && z.crescendo!.max === b.crescendo!.max,
    retour: z.retour!.angle === b.retour!.angle,
  }
  const cadenceOk = {
    trait: pres(d.tous, b.tous / 2) && pres(d.duree, b.duree / 2) && d.longueur === b.longueur,
    dechirure: pres(d.trainee!.duree, b.trainee!.duree * 2) && d.trainee!.rayon === b.trainee!.rayon,
    miroir: d.miroir!.distance === b.miroir!.distance && d.miroir!.periode === b.miroir!.periode,
    orbital: pres(d.pilier!.tous, b.pilier!.tous / 2) && pres(d.pilier!.duree, b.pilier!.duree * 2) && d.pilier!.rayon === b.pilier!.rayon,
    etincelle: pres(d.etincelle!.duree, b.etincelle!.duree * 2) && d.etincelle!.taille === b.etincelle!.taille,
    crescendo: d.crescendo!.pas === b.crescendo!.pas,
    retour: d.retour!.angle === b.retour!.angle,
  }
  const mal = [...Object.entries(zoneOk).filter(([, ok]) => !ok).map(([k]) => `zone:${k}`), ...Object.entries(cadenceOk).filter(([, ok]) => !ok).map(([k]) => `cadence:${k}`)]
  verifier(`les six cartes du rayon sous « Zone / portée » et « Cadence / durée » : ${mal.length === 0 ? 'toutes justes' : `fausses — ${mal.join(', ')}`} (zone +100 % : trait ${z.longueur.toFixed(0)} de portée, ${z.trace!.rayon.toFixed(1)} d'impact, Déchirure ${z.trainee!.rayon.toFixed(1)}, Rayon orbital ${z.pilier!.rayon.toFixed(1)}, miroir à ${z.miroir!.distance} ; cadence +100 % : tous les ${d.tous} s, tracé en ${d.duree} s, Déchirure ${d.trainee!.duree} s, Rayon orbital tous les ${d.pilier!.tous} s pendant ${d.pilier!.duree} s, Étincelle ${d.etincelle!.duree} s)`, mal.length === 0)
}

// LA CARTE « AIMANT » VAUT DEUX FOIS SA RARETÉ (Keko, 10/12 : « pas compétitif avec les autres statistiques »)
{
  const ok = RARETES.filter((r) => r.id !== 'speciale').every((r) => Math.abs(carte({ sorte: 'faction', race: 'humains' }, 'aimant', r.id).bonus - 2 * carte({ sorte: 'faction', race: 'humains' }, 'blindage', r.id).bonus) < 1e-9)
  verifier(`la carte Aimant vaut le double de sa rareté : ${RARETES.filter((r) => r.id !== 'speciale').map((r) => Math.round(carte({ sorte: 'faction', race: 'humains' }, 'aimant', r.id).bonus * 100) + ' %').join(' / ')}`, ok)
}

// LE TRI DES CARTES (Keko, 10/12 — la relance, le bannissement, le verrou de The Spell Brigade)
{
  const canonT = canon
  const tirer = (tri: Tri, niveau = 2): Talent[] => cartesDuTri(tri, proposer(7 + 104729 * tri.tirage, niveau, 0, canonT, 'essaim', [], [canonT], 0, 0, exclusDuTri(tri)))
  const t0 = triNeuf({ relances: 1, bannissements: 1, verrous: 1 })
  const a0 = tirer(t0)
  // (verrouiller la deuxième, puis relancer : elle reste à sa place, les deux autres changent, il n'en reste plus)
  const t1 = relancer(verrouiller(t0, a0, 1))
  const a1 = tirer(t1)
  verifier(`le verrou tient la carte à sa place sous la relance (${a0[1].id} → ${a1[1].id}), les autres changent (${a0[0].id}, ${a0[2].id} → ${a1[0].id}, ${a1[2].id}) ; plus de relance ni de verrou (${t1.relances}, ${t1.verrous}) ; une relance de plus ne fait rien`,
    a1[1].id === a0[1].id && a1[1].rarete === a0[1].rarete && (a1[0].id !== a0[0].id || a1[2].id !== a0[2].id) && t1.relances === 0 && t1.verrous === 0 && relancer(t1) === t1)
  // (bannir la première : elle est remplacée, les deux autres ne bougent pas ; elle ne paraît plus jamais)
  const t2 = bannir(t0, a0, 0)
  const a2 = tirer(t2)
  let jamais = true
  for (let n = 1; n < 300; n++) for (const ta of cartesDuTri({ ...t2, posees: [] }, proposer(n, n, 0, canonT, 'essaim', [], [canonT], 0, 0, exclusDuTri({ ...t2, posees: [] })))) if (ta.id === a0[0].id) jamais = false
  verifier(`le bannissement remplace la carte (${a0[0].id} → ${a2[0].id}) sans toucher aux autres (${a2[1].id}, ${a2[2].id}) ; elle ne paraît plus de la partie (${jamais})`, a2[0].id !== a0[0].id && a2[1].id === a0[1].id && a2[2].id === a0[2].id && jamais && t2.bannissements === 0)
  // (une verrouillée ne se bannit pas ; déverrouillée, le verrou est rendu)
  const t3 = verrouiller(t0, a0, 2)
  verifier('une carte verrouillée ne se bannit pas ; une tape la libère et rend le verrou', bannir(t3, a0, 2) === t3 && verrouiller(t3, a0, 2).verrous === 1)
  // (la prise : au choix suivant, la verrouillée paraît à sa place, une dernière fois, sans verrou)
  const t4 = apresLaPrise(t3, 0)
  const a4 = tirer(t4, 3)
  verifier(`après la prise, au choix suivant, la verrouillée est encore là (${a4[2].id}), sans verrou ; les autres sont tirées`, a4[2].id === a0[2].id && t4.posees[2]?.verrou === false && t4.posees[0] === null && new Set(a4.map((x) => x.id)).size === a4.length)
}
