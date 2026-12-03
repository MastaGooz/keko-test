/**
 * LES CARTES DE TALENT TIENNENT DANS LEUR CADRE (Keko, 03/12 : « la description de Silo dépasse de la carte » ; « il faut
 * s'assurer qu'aucune carte ne dépasse ») : chaque texte se replie à la police et à la largeur de la carte, comme le fait
 * `dessinerUneCarteDeTalent` dans `page.ts` — une spéciale en cinq lignes au plus (`replier(mu.dit, CW - 10)`), une carte
 * de stat en quatre (`replier(effet, CW - 12)`), un titre et le nom de l'arme sur la largeur de la carte.
 * Sans navigateur : la police est une table de glyphes.
 */
import { textWidth } from 'pixelfx'
import './police.ts'
import { ARMES_DE_FACTION, MUTATIONS } from '../../logic/vaisseau/talents.ts'
import { PIECES } from '../../logic/vaisseau/hangar.ts'

let echecs = 0
function verifier(quoi: string, vrai: boolean): void {
  if (!vrai) echecs += 1
  console.log(`  ${vrai ? 'ok  ' : 'ECHEC'}  ${quoi}`)
}

console.log('cartes de talent')
// (les chiffres de `page.ts` : `CARTE_DE_TALENT.w`, et les largeurs et lignes de `dessinerUneCarteDeTalent`)
const CW = 84
const replier = (s: string, largeur: number): string[] => {
  const lignes: string[] = []
  let l = ''
  for (const mot of s.split(' ')) {
    const essai = l === '' ? mot : `${l} ${mot}`
    if (l === '' || textWidth(essai, 'keko') <= largeur) l = essai
    else {
      lignes.push(l)
      l = mot
    }
  }
  if (l !== '') lignes.push(l)
  return lignes
}

const trop = MUTATIONS.filter((m) => replier(m.dit, CW - 10).length > 5)
verifier(`les ${MUTATIONS.length} cartes spéciales disent tout en cinq lignes (trop longues : ${trop.map((m) => `${m.nom} ${replier(m.dit, CW - 10).length}`).join(', ') || 'aucune'})`, trop.length === 0)
const titres = MUTATIONS.filter((m) => textWidth(m.nom, 'keko') > CW - 2)
verifier(`leurs titres tiennent dans la largeur (trop larges : ${titres.map((m) => m.nom).join(', ') || 'aucun'})`, titres.length === 0)
// (le nom de l'arme, sous le titre d'une variation)
const armes = [...new Set(MUTATIONS.filter((m) => m.sorte === 'variation').map((m) => m.arme))].map((id) => ARMES_DE_FACTION.find((a) => a.id === id)?.nom ?? PIECES.find((p) => p.arme?.id === id)?.nom ?? id)
const larges = armes.filter((n) => textWidth(n, 'keko') > CW - 2)
verifier(`les noms des armes sous les variations tiennent (trop larges : ${larges.join(', ') || 'aucun'})`, larges.length === 0)
// (une carte de stat : « de cadence et de durée de <l'arme> », pour toute arme qui a des cartes)
const noms = [...new Set([...PIECES.filter((p) => p.arme !== undefined).map((p) => p.nom), ...ARMES_DE_FACTION.map((a) => a.nom), 'toutes les armes'])]
const effets = ['de dégâts', 'de chance de critique', 'de dégâts critiques', 'de cadence et de durée', 'de portée et de zone']
const stats = effets.flatMap((e) => noms.map((n) => `${e} ${/^[aeiouyàâéèêëîïôœûüh]/i.test(n) ? 'd’' : 'de '}${n}`)).filter((s) => replier(s, CW - 12).length > 4)
verifier(`les cartes de stat tiennent en quatre lignes (trop longues : ${stats.join(' ; ') || 'aucune'})`, stats.length === 0)

if (echecs > 0) throw new Error(`${echecs} verification(s) en echec`)
console.log('Tout passe.')
