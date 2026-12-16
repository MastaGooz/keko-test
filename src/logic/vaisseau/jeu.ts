/**
 * LE VAISSEAU — `?vaisseau`, un side project (Keko, 08/11 : « un nouveau proto
 * où on conduit un petit vaisseau dans l'espace, le déplacement qu'on avait
 * utilisé pour le vampire survivor : juste le vaisseau et un fond type espace
 * avec quelques astéroïdes »).
 *
 * Le contrôle est le MANCHE FLOTTANT du survivor (`directionDuManche`,
 * `centreQuiSuit`, repris tels quels) ; mais un vaisseau n'est pas un héros
 * qui marche : **le manche POUSSE** (une accélération vers la direction
 * voulue), le vide freine à peine, la vitesse est plafonnée, et le nez se
 * tourne vers là où l'on va. Le CHAMP D'ASTÉROÏDES est infini et seedé : chaque
 * case du monde tire son astéroïde de ses coordonnées, le même à chaque
 * visite, sans rien stocker. Un astéroïde touché repousse le vaisseau et le
 * fait rebondir.
 *
 * LE FORAGE (Keko : « un dispositif de forage laser sur le toit ») : le laser
 * vise seul ce qui est le plus proche à portée, roche ou ennemi, et le creuse ;
 * une roche éclatée laisse des pépites aimantées. L'ENNEMI (Keko : « un ennemi
 * qui mine et qui tire ») : un rival qui apparaît au loin, mine la roche la
 * plus proche de lui (les deux creusent les mêmes roches), ramasse ses propres
 * pépites, et dès qu'il a le joueur à portée, le garde à distance et lui tire
 * dessus ; abattu, il rend son butin.
 *
 * Pur : le temps est injecté (en secondes), le monde modifié en place. Les
 * unités sont celles de la scène en pixels (le vaisseau fait 4 unités de rayon).
 */
import { centreQuiSuit, directionDuManche, type ConfigSurvivor, type Vecteur } from '../survivor/jeu.ts'

export { centreQuiSuit, directionDuManche }
export type { Vecteur }

/**
 * LE TEMPS DE TOUS LES ÉVÉNEMENTS DE LA PARTIE (Keko, 01/12 : « tous les événements devraient avoir le même temps » ;
 * 2 min, proposé contre 2 min 30 — la barre de la partie s'arrête pendant un événement : quatre fois 2 min 30 ajoutaient
 * dix minutes à la partie). Réussir avant, ou tenir jusque-là — la défense du satellite.
 */
export const TEMPS_DES_EVENEMENTS = 120
export const VAISSEAU = {
  /** La poussée du manche à fond, en unités par seconde carrée. */
  poussee: 150,
  /**
   * LA PART DE LA POUSSÉE QUAND ON POUSSE À L'OPPOSÉ DU NEZ (Keko, 13/11) — d'abord la marche arrière du pilotage à
   * deux manches (70 %), puis ÉTENDUE AU MANCHE SEUL ET CREUSÉE À 50 % : « c'est dommage que la maniabilité ne se
   * sente pas quand on utilise un seul stick ». Le propulseur pousse dans l'axe du nez : tant que le nez n'a pas
   * tourné vers la direction demandée, la poussée est réduite — la moitié droit derrière lui, tout de côté et devant,
   * au prorata entre les deux. UN PROPULSEUR MANIABLE aligne son nez vite et retrouve vite sa pleine poussée : la
   * maniabilité se sent à chaque demi-tour.
   */
  marcheArriere: 0.5,
  /**
   * LE PILOTAGE À TOURELLES (Keko, 13/11 — le cuirassé : « ses armes sont des armes embarquées, il peut tirer dans
   * toutes les directions en continuant d'avancer ; le deuxième stick ne devrait pas le faire tourner sur lui-même ») :
   * DEUX SYSTÈMES. Faux — LE CHASSEUR : le regard (le second manche, la souris) tourne le nez, les armes tirent où il
   * pointe. Vrai — LE VAISSEAU À TOURELLES : le regard ne tourne PAS la coque, il ne dirige que le tir des armes (et
   * la caméra) ; seul le manche du vol la fait virer, à la vitesse de sa maniabilité.
   */
  tourelles: false as boolean,
  /**
   * OMNIDIRECTIONNEL (la Sentinelle, Keko, 15/11 : « une soucoupe sans devant ni derrière, des propulseurs tout autour,
   * qui se déplace sans changer d'orientation ») : la coque NE TOURNE JAMAIS ; la poussée suit le manche, comme toujours.
   */
  omni: false as boolean,
  /** La vitesse de pointe. */
  vitesseMax: 110,
  /** Le frein du vide, par seconde : `v *= exp(−frein·dt)`. Faible : on glisse. */
  frein: 0.55,
  /** La vitesse à laquelle le nez se tourne vers le cap voulu, en radians par seconde. */
  rotation: 7,
  /** Le rayon du vaisseau. */
  rayon: 4,
  /** LA MASSE du vaisseau, en tonnes : le poids total de ses pièces (le hangar la pose ; 30 de série). Elle se mesure à celle des roches, dans un choc. */
  masse: 30,
  /**
   * LE VIRAGE, l'agilité en déplacement (Keko, 18/11, pour le vortex : la maniabilité ne réglait plus que le nez, qui se
   * tourne seul — « un vaisseau lourd sera peu maniable, un vaisseau léger tournera sec ») : quand on pousse, la vitesse
   * PLIE vers le manche à `virage` radians par seconde, sans rien perdre de son élan — un vaisseau agile vire sec, un
   * lourd glisse et dérive avant de répondre. 0 : rien ne plie (`?vaisseau`, les insectes) ; le vortex le calcule
   * (`configDuVol`).
   */
  virage: 0,
  /** La part de vitesse rendue par un rebond sur un astéroïde. */
  rebond: 0.45,
  /** En dessous de cette vitesse normale, toucher une roche n'est pas un choc (on s'y appuie, on glisse le long). */
  seuilChoc: 12,
  /** La coque du joueur : tant de points avant d'être percée (un trait en enlève un, un choc en enlève selon sa vitesse). */
  coque: 5,
  /**
   * LE BOUCLIER du joueur (la coque à bouclier du hangar) : tant de points qui prennent les coups avant la coque, et se
   * rechargent de `regain` point par seconde passé `delai` secondes sans coup. Zéro point : pas de bouclier.
   */
  // (`plein` : en tant de secondes le bouclier se remplit tout entier — sa recharge EN PART de lui-même, Keko, 21/11 : « le
  // bouclier se régénère après 5 secondes sans subir de dégâts, et met 10 secondes à se régénérer totalement » ; une carte
  // qui le grandit grandit ce qu'il regagne ; 0 : `regain` points par seconde, comme avant)
  bouclier: { points: 0, delai: 4, regain: 0.5 } as { points: number; delai: number; regain: number; plein?: number },
  /**
   * LA COQUE SE RÉGÉNÈRE (l'Essaim, Keko, 17/11 : « une barre de vie qui se régénère lentement sur la durée, beaucoup
   * plus lentement que le bouclier, mais en permanence ») : TANT DE LA COQUE PLEINE PAR SECONDE, coup reçu ou non — une
   * part, pas des points (Keko, 17/11 : « on régénère les PV en % » : elle suit la coque qui grandit). Zéro : jamais.
   */
  regeneration: 0,
  /** LA RÉGÉNÉRATION GRANDIT AVEC LA VIE MANQUANTE : +k % par % manquant (la relique des Xénoïdes — voir `RELIQUES`). */
  regenerationManquante: 0,
  /**
   * LA RÉPARATION DES PLAQUES (l'Empire, Keko, 21/11 — « réparation en % », choisi parmi trois) : une plaque cassée
   * revient au bout de `reparation` secondes sans qu'une autre casse — une à la fois. Zéro : elles ne se réparent pas.
   */
  reparation: 0,
  /**
   * LES PLAQUES DE BLINDAGE (les humains, Keko, 17/11 — d'abord une plaque par portion de la barre ; puis « tout
   * simplement : tu as 3 plaques, tu peux subir 3 coups avant que ta vraie barre de vie soit entamée ; l'histoire de
   * correspondre à des portions de vie va rendre les joueurs confus ») : tant qu'il reste une plaque, LE COUP EST PRIS
   * TOUT ENTIER par la première encore debout (que ce soit 1 ou 4 points), et elle casse ; ensuite seulement la coque est
   * touchée. Elles ne se réparent pas (elles reviennent pleines quand le vaisseau revient au portail). Zéro : aucune.
   */
  plaques: 0,
  /**
   * LA RÉCUPÉRATION DES PLAQUES (l'Empire, Keko, 22/11 : « les plaques ne vont pas se régénérer avec le temps ; en
   * détruisant des astéroïdes, on a une chance de faire tomber un petit objet en forme de bouclier gris, brillant, qui
   * restaure une plaque ; plus l'astéroïde est gros, plus la chance est importante ; ainsi, pour réparer ces plaques, ils
   * devront miner des astéroïdes ») : ce qui multiplie la chance d'une roche (`derive.plaque`) — les cartes
   * « Récupération » la grandissent. Seul un vaisseau à plaques en fait tomber.
   * (… PUIS DES INSECTES, PLUS DES ROCHES — Keko, 23/11 : « on va faire dropper les plaques par les ennemis au lieu des
   * astéroïdes » : la chance est celle d'un insecte, `invasion.plaque` — voir `chanceDePlaque`.)
   */
  recuperation: 1,
  /**
   * LA CORRUPTION (les Innommés, Keko, 17/11 : les blessures différées, « quelque chose qui se voit sur la barre de vie
   * pour comprendre rapidement son fonctionnement ») : un coup ne vide pas la coque — LA PART TOUCHÉE DEVIENT CORROMPUE (la
   * vie en sursis), puis LA CORRUPTION RONGE la coque de `ronge` points par seconde ; chaque insecte abattu en PURGE `purge`
   * points (ils reviennent sains). La coque toute corrompue, le coup suivant passe tout droit. `ronge` à zéro : aucune.
   */
  corruption: { ronge: 0, purge: 0 },
  /**
   * LE DÉPHASAGE (les Yhg'tharr, Keko, 20/11 — à la place de la corruption, « pas hyper facile à comprendre » : « chaque
   * vaisseau obtient une chance de déphasage, entre 5 et 15 % ; à chaque fois que le vaisseau est touché, il joue cette
   * chance, et s'il réussit, à la place de subir les dégâts, il entre en déphasage ; il devient invincible et traverse tous
   * les obstacles, pendant un court instant ») : un coup qui atteint le blindage (le bouclier, s'il y en a un, le prend
   * d'abord) est esquivé avec la chance `chance` — un tirage seedé —, et pendant `duree` secondes le vaisseau ne prend
   * plus aucun coup et ne heurte plus rien, ni roche ni insecte. `chance` à zéro : jamais. (La durée est de moi.)
   * PLUS D'INVINCIBILITÉ (Keko, 24/11 : « on lui enlève son effet d'invincibilité ; juste une chance d'annuler complètement
   * les dégâts subis ; si on monte trop haut la chance, il se déclenche régulièrement — sans l'invincibilité, on évite un
   * coup, et l'instant d'après on peut en prendre un deuxième ; avec, on enchaîne l'invincibilité presque à l'infini ») :
   * le coup esquivé est annulé, c'est tout — ni intouchable, ni traversée ; `duree` n'est plus que celle de son dessin.
   */
  dephasage: { chance: 0, duree: 0.3 },
  /** UN DÉPHASAGE REND INVULNÉRABLE tant de secondes (la relique des Yhg'tharr — voir `RELIQUES`). */
  invulnerableApresDephasage: 0,
  /** REFLUX (la relique des Yhg'tharr — voir `RELIQUES`) : un coup déphasé rend cette part du blindage. */
  soinAuDephasage: 0,
  /** RÉACTIF (la relique de l'Empire) : une plaque de surblindage ramassée rend intouchable tant de secondes. */
  intouchableALaPlaque: 0,
  /** FERRAILLAGE (la carte de race de l'Empire, au mini-boss — Keko, 13/12) : la part des plaques tombées qui sont du SUPER BLINDAGE, qui répare deux plaques. */
  superPlaque: 0,
  /**
   * LES OBJETS DE RACE (les cartes de race du mini-boss — Keko, 13/12) : un ennemi abattu en lâche un aussi rarement qu'une
   * plaque (`invasion.plaque`, sans la Récupération — voir `chanceDObjet`), qui s'évanouit comme elle (`invasion.plaqueTient`)
   * et ne s'aimante pas ; seul un pilote qui a la carte le ramasse, et l'ADN ou la cellule attendent qu'il en manque.
   * L'ADN (Mutagène, les Xénoïdes) rend d'un coup `adn` secondes de sa régénération, au rythme du moment ; la CELLULE (les
   * Vectrans) `cellule` du bouclier plein, sans toucher à son délai (la recharge ne part pas plus tôt) ; le VESTIGE (les Yhg'tharr) ajoute `vestige` de chance de
   * déphaser le prochain coup subi — consommé par ce coup, déphasé ou non. Tous cumulables. *Les montants sont de moi.*
   */
  adn: 0,
  cellule: 0,
  vestige: 0,
  /**
   * FESTIN (la relique des Xénoïdes — Keko, 13/12 : « un genre de vol de vie ; pas sur les dégâts, ce serait trop fort ;
   * uniquement ce que le joueur tue lui-même, pas les astéroïdes ni les kamikazes ») : chaque ennemi abattu par ses armes rend
   * cette part du blindage, au plus `festinMax` par seconde (en fin de partie, on en tue des dizaines par seconde).
   */
  festin: 0,
  festinMax: 0.01,
  /**
   * LEURRE (la relique — Keko, 13/12 : « ça laisse un leurre fantomatique à l'emplacement du vaisseau toutes les 20 secondes,
   * pendant 4 secondes, qui attire les ennemis ») : les insectes à `portee` de lui — pas les grands — foncent sur lui au lieu
   * du vaisseau, et les cracheurs ne visent plus ; il ne se mord pas.
   */
  leurre: { actif: false as boolean, periode: 20, duree: 4, portee: 160 },
  /**
   * LES RELIQUES COMMUNES (voir `RELIQUES`, Keko, 12/12) : ANCRAGE, des dégâts à l'arrêt (jusqu'à tant, montés en 2 s) ; DOS AU
   * MUR, des dégâts quand le blindage baisse (tant à zéro) ; VÉTÉRAN, des dégâts par événement réussi ; SURCHAUFFE, des dégâts par
   * cristal ramassé dans les `surchauffeDuree` dernières secondes, jusqu'à `surchauffeMax` ; TROPHÉE, des cristaux de plus pour un
   * ennemi tué d'un critique ; PROSPECTEUR, les roches rendent tant de cristaux en plus ; MÉRITE, des points de chance d'avoir de
   * meilleures améliorations par événement réussi (la page les ajoute au tirage).
   */
  ancrage: 0,
  dosAuMur: 0,
  dosAuMurSous: 0.2,
  veteran: 0,
  surchauffe: 0,
  surchauffeMax: 0.2,
  surchauffeDuree: 2,
  trophee: 0,
  prospecteur: 0,
  merite: 0,
  /** PARE-BALLES (la relique) : la part des dégâts des projectiles ennemis — crachats, salves, boulets — qu'il retire. */
  pareBalles: 0,
  /** COMBIEN DE CARTES À CHAQUE CHOIX DE NIVEAU (trois ; quatre avec Polyvalence, la relique — voir `RELIQUES`). */
  cartesAuChoix: 3,
  /** MYSTÈRE (la relique — voir `RELIQUES_COMMUNES`) : à chaque choix de niveau, une carte face cachée, épique ou mieux. */
  mystere: false as boolean,
  /** DÉTECTEUR (la relique) : des flèches vers les coffres et les objectifs qu'on cherche — nids, or, capsules (la page les dessine). */
  detecteur: false as boolean,
  /** TOUS LES COUPS SONT CRITIQUES (le panneau de debug de la page, Keko, 30/11) — voir `chanceDeCritique`. */
  critiqueToujours: false as boolean,
  /** LA TECHNOLOGIE (la carte de faction, Keko, 30/11 — voir `rareteTiree` dans `talents.ts`) : en points, elle déplace les chances des raretés proposées vers le haut. */
  technologie: 0 as number,
  /**
   * L'INVULNÉRABILITÉ APRÈS UN COUP (Keko, 17/11 : « quand le vaisseau touche un ennemi, il devrait subir des dégâts,
   * clignoter une petite seconde, et pendant cet intervalle ne pas pouvoir prendre d'autres dégâts ; sinon on peut se
   * faire éclater en un rien de temps avec de multiples touches très rapides ») : tant de secondes, après un coup reçu —
   * dans le bouclier, une plaque ou la coque —, pendant lesquelles les autres ne comptent pas. Un insecte qui touche
   * donnait DEUX coups dans la même image, sa morsure et le choc : la plaque prenait le premier, la barre le second.
   */
  invulnerabilite: 1,
  /**
   * LE TRI DES CARTES, PAR PARTIE (Keko, 10/12 : « la relance, le bannissement et le verrouillage, on ne l'a pas, mais on
   * va l'implanter ; il nous le faut absolument » — les « Reroll », « Banish » et « Lock » de The Spell Brigade) :
   * `relances` retirages des cartes d'un choix (les verrouillées restent), `bannissements` cartes retirées du reste de la
   * partie (une autre prend sa place), `verrous` cartes gardées à leur place jusqu'au choix suivant. *Deux de chaque, de
   * moi, en attendant l'arbre du hangar, qui les donnera.* Voir `relancer`, `bannir`, `verrouiller` dans `talents.ts`.
   * (UN DE CHAQUE, l'arbre du hangar en ajoute jusqu'à cinq — Keko, 11/12 ; voir `arbre.ts`)
   * (PUIS AUCUN DE BASE — Keko, 11/12 : « 0 bannissement, 0 reroll et 0 verrouillage de base ; on les obtient uniquement
   * par les améliorations »)
   */
  tri: { relances: 0, bannissements: 0, verrous: 0 },
  /** L'ARMURE (le talent de l'arbre du hangar, Keko, 11/12) : la part des dégâts qui passent au blindage qu'elle retire (0,25 : −25 %). Le bouclier n'en profite pas. */
  armure: 0 as number,
  /** LA PRIME DE CRÉDITS (le talent « Crédits » de l'arbre du hangar) : les crédits de fin de partie en plus, en part (0,25 : +25 %). */
  primeDeCredits: 0 as number,
  /** LES MAÎTRISES ACQUISES de l'arbre du hangar (leurs identifiants, ceux des cases — voir `logic/vaisseau/arbre.ts`, `maitrise`). */
  maitrises: [] as string[],
  /**
   * L'UNITÉ DE VIE : ce que vaut « un point » de blindage ou de bouclier (1 ; au vortex, `vieMultipliee` la pose — Keko,
   * 20/11 : « 9 points de vie, c'est beaucoup trop faible, ça laisse trop peu de marge pour les échelles de dégâts ») :
   * ce qu'ajoute un talent « un point de plus », ce qu'il faut de bouclier pour qu'il soit levé.
   */
  uniteDeVie: 1,
  /** LE FOREUR DU JOUEUR d'après la foreuse montée au hangar (`hangar.ts`) : des facteurs sur le débit et la portée de `forage`, et sur la portée de son aimant (1 = de série). Le rival creuse avec `forage` tel quel. IL NE SERT QU'AUX ROCHES (Keko, 09/11 : « rendre la foreuse exclusive aux astéroïdes, plus une arme »). */
  foreuse: { debit: 1, portee: 1, aimant: 1 },
  /**
   * LES ARMES TIRENT À TOUR DE RÔLE (le jeu du vortex — Keko, 14/11 : « je voudrais vraiment que les deux tirent un par
   * un, pas en même temps : d'abord gauche, puis droite, dans un rythme équilibré ») : quand une arme tire, les autres
   * attendent au moins sa cadence divisée par le nombre d'armes. Sans cela, des armes rechargées en même temps — tout
   * le temps passé sans cible — partaient ensemble à la première cible, et restaient ensemble.
   */
  alternance: false as boolean,
  /**
   * LA DURÉE DES ÉTATS — le gel, le feu, la corrosion —, QUELLE QUE SOIT LEUR SOURCE (le vortex — Keko, 23/11 : « on met la
   * durée de tous les effets à 6 s quel que soit leur source ») : 0, chaque source garde la sienne (le Nova Drifter, dont
   * les fiches la disent) ; le vortex pose 6.
   */
  dureeDesEtats: 0 as number,
  /**
   * LA BRÛLURE ET L'ARC D'ÉLECTROCUTION, LES MÊMES QUELLE QUE SOIT LEUR SOURCE (le vortex — Keko, 24/11 : « je veux que les
   * dégâts de brûlure soient toujours les mêmes quelle que soit la source ; pareil pour électrocution ») : ce qu'un insecte
   * brûlé perd par seconde, ce qu'un arc fait ; 0, ceux de la source (le Nova Drifter). Le vortex pose 20 et 60 ; la carte
   * « Brûlure » grandit la brûlure (voir `avecLesBonus`), les cartes « Dégâts » d'une arme ne touchent ni l'une ni l'autre.
   */
  brulureDesEtats: 0 as number,
  arcDElectrocution: 0 as number,
  /**
   * CE QUE LES CARTES D'ÉTAT AJOUTENT À TOUS LES EFFETS DE LEUR ÉLÉMENT (Keko, 24/11 : « je valide le fait que les cartes
   * augmentent tous les effets d'un élément » — contre les dégâts fixes des cartes spéciales, qui seraient devenus obsolètes
   * en fin de partie ; « juste la solution des cartes suffit », pas d'indexation au niveau) : la somme de leurs bonus, en part
   * (0,25 = +25 %). Brûlure : la combustion ; corrosion : la flaque, l'affaiblissement, le point faible ; électrocution :
   * l'arc, la foudre (ses dégâts ET sa chance, 01/12) ; givre : la chance du gel profond. Ce que ces cartes grandissaient déjà — la brûlure (`brulureDesEtats`), la vulnérabilité, le
   * ralenti, la chance d'arc — reste aux armes (voir `avecLesBonus`).
   */
  renforts: { feu: 0, corrosion: 0, givre: 0, electrocution: 0 } as { feu: number; corrosion: number; givre: number; electrocution: number },
  /** LA FLAQUE DE LA DISSOLUTION, grandie et prolongée par les cartes des armes qui rongent (voir `facteursDeLaFlaque`). */
  flaqueDeDissolution: { zone: 1, duree: 1 } as { zone: number; duree: number },
  /** L'EXPLOSION DE LA COMBUSTION, grandie par les cartes de zone des armes qui enflamment (voir `facteursDeLaFlaque`). */
  explosionDeCombustion: 1 as number,
  /** L'AURA GLACIALE, grandie par les cartes de zone des armes qui givrent (voir `facteursDeLaFlaque`). */
  auraGlaciale: 1 as number,
  /** (UN ESSAI — Keko, 01/12 : « que l'aura congèle automatiquement les ennemis qu'elle touche, pour tester le visuel de la
   * congélation » ; son bouton du debug retiré le même jour, la règle reste pour les vérifications, voir `menerLAuraGlaciale`) */
  auraCongele: false as boolean,
  /** LES CARTES SPÉCIALES D'ÉLÉMENT PRISES (Keko, 24/11 — voir `ELEMENTAIRES`). */
  elementaires: { gelure: false, incendie: false, vulnerabilite: false, foudre: false, dissolution: false, combustion: false, surtension: false, auraGlaciale: false, affaiblissement: false } as { gelure: boolean; incendie: boolean; vulnerabilite: boolean; foudre: boolean; dissolution: boolean; combustion: boolean; surtension: boolean; auraGlaciale: boolean; affaiblissement: boolean },
  /**
   * L'ARC DE TIR (le jeu du vortex — Keko, 15/11 : « limiter les tirs du canon à un angle qui va devant le vaisseau ;
   * pas forcément tout droit, mais les empêcher de tirer en angle droit sur les côtés et en arrière, pour forcer le
   * joueur à se positionner face aux ennemis ») : le demi-angle, en radians, de part et d'autre du nez ; une arme ne
   * prend pour cible qu'un ennemi dans cet arc, et son tir n'en sort pas. Zéro : aucune limite (le Nova Drifter).
   */
  arcDeTir: 0,
  /**
   * CHAQUE FOREUSE MONTÉE CREUSE (Keko, 13/11 — le cuirassé en porte deux, une seule travaillait : « chaque foreuse
   * attaque la roche la plus près de sa propre position, et à portée ») : la liste des foreuses du vaisseau — leurs
   * facteurs de débit et de portée, la place d'outil où chacune est montée, son cran, et OÙ ELLE EST sur le vaisseau
   * (en unités, depuis son centre : c'est le rendu qui le sait, la page le pose au décollage). Vide : le foreur
   * unique de `foreuse`, comme avant (la configuration nue, le rival).
   */
  foreuses: [] as { debit: number; portee: number; outil: number; cran: number; place?: Vecteur }[],
  /** LES ARMES du joueur, montées au hangar (deux au plus) : chacune tire seule sur le rival le plus proche à sa portée. Aucune de série. */
  armes: [] as Arme[],
  /** LE RADAR du joueur (un outil du hangar) : à tant d'unités, le rival est désigné au bord de l'écran ; zéro, pas de radar. La page le lit, la règle n'en fait rien. */
  radar: { portee: 0 },
  /**
   * LES PASSIFS DU LABO qui ne sont pas des facteurs sur le reste (`labo.ts`) : la chance qu'une pépite d'une roche
   * creusée PAR LE JOUEUR naisse double ; la chance qu'un obus soit CRITIQUE, et ce qu'il fait alors. Zéro de série.
   */
  passifs: { pepiteDouble: 0, critique: 0, critiqueFacteur: 2 },
  /**
   * LA POSTCOMBUSTION, une mécanique du labo (`postcombustion`) : pendant `duree` secondes la poussée et la pointe sont
   * multipliées, puis la pointe retombe en `retombee` secondes (coupée net, la vitesse butait d'un coup) ; elle se
   * recharge en `recharge` secondes depuis son départ. Sans manche, elle pousse droit devant. Éteinte de série.
   */
  postcombustion: { active: false as boolean, duree: 1.1, retombee: 0.6, recharge: 6, poussee: 2.6, vitesse: 1.8 },
  /** LA CAPACITÉ de la soute (une caractéristique de la coque — Keko) : tant de pépites à bord au plus ; pleine, les pépites restent là où elles sont. */
  capacite: 20,
  /**
   * LES CHOCS FONT MAL AUX DEUX (Keko : « des dégâts proportionnels à la vitesse de la collision, aux deux parties ») :
   * au-delà du seuil de choc, chaque unité de vitesse normale coûte tant de points de coque au vaisseau (le joueur ou
   * l'ennemi) et creuse la roche de tant de points. À pleine vitesse (110), le joueur perd 2 points et la roche en
   * prend 29 : une roche de 6 de rayon éclate d'un coup, une de 14 (118 points) en demande quatre. Le rival ÉVITE les
   * roches à moins de `evite` unités (il est poussé à l'écart) : sondé, une seule collision lui coûtait 72 % de sa vie.
   */
  /**
   * … ET LE POIDS COMPTE (Keko, 12/11 : « qu'un gros vaisseau n'ait pas l'air de se faire arrêter net par un petit
   * astéroïde ») : une roche pèse `masseRoche` tonnes par unité de rayon au carré (25 t à 5 de rayon, 196 à 14). Quand
   * elle pèse moins de `perce` fois le vaisseau, un choc franc LA BRISE au lieu de le faire rebondir : il la traverse en
   * ne perdant que la part de sa vitesse que pèse la roche (roche ÷ vaisseau), et sa coque ne prend que cette part du
   * coup. De série (30 t) rien n'est assez léger ; il faut plus de 50 t pour traverser les plus petites.
   */
  collision: { degatsCoque: 0.02, degatsEnnemi: 0.12, degatsRoche: 0.3, evite: 24, masseRoche: 1, perce: 0.5 },
  /**
   * LES STATIONS D'EXTRACTION (Keko : « un point d'extraction où déposer les ressources qu'on porte » ; puis « on
   * devrait mettre des extracteurs régulièrement, si le joueur se balade pendant vingt minutes ça va être compliqué ») :
   * UNE PAR CASE de tant d'unités (900 d'abord, puis 2 000 : « trop fréquent, on veut qu'il y ait quand même une prise de
   * risque à s'éloigner » ; « encore trop fréquent »), posée dans sa case d'après ses coordonnées hachées (celle de la case (0, 0) est au
   * point de départ), le vide du champ autour de chacune en parvis. RIEN NE S'Y DÉPOSE AU PASSAGE (Keko : « on peut
   * extraire les ressources sans mettre fin à la partie, donc à quoi sert le timer ? il faudrait que ce soit le seul
   * moyen de sécuriser les ressources ») : le minerai reste à bord jusqu'à l'EXTRACTION, et se perd avec la coque.
   * (`cadence` reste pour la cadence d'un éventuel retour du dépôt ; plus rien ne la lit.)
   */
  /**
   * LES FILONS (Keko : « récolter différentes ressources, des tiers de ressources ») : trois minerais, le FER (commun),
   * l'OR (peu commun), le CRISTAL (rare). Chaque roche en porte un, tiré de sa case, et une RICHESSE (0,25 à 1, biaisée
   * vers les pauvres) qui dit combien de pépites elle rend. L'or et le cristal sont plus fréquents LOIN du départ (la
   * part monte de `…Pres` à `…Loin` sur `horizon` unités) : s'éloigner des stations paie, et c'est là qu'est le risque.
   */
  filons: { horizon: 3000, orPres: 0.16, orLoin: 0.38, cristalPres: 0.03, cristalLoin: 0.16 },
  /**
   * UNE SEULE STATION POUR L'INSTANT (Keko, 11/11 : « supprimer les petits extracteurs du jeu pour l'instant, je préfère
   * un seul point d'entrée et de sortie ») : `seule` ne garde que la base, au point de départ — `stationLaPlusProche`
   * la rend toujours. Les extracteurs par case restent écrits (`stationDeLaCase`), éteints.
   */
  station: { case: 4500, rayon: 11, portee: 36, cadence: 0.12, seule: true as boolean },
  /**
   * LA BASE (Keko, 11/11 : « modifier le premier extracteur, celui du spawn, pour qu'il n'y ait pas d'ennemi à proximité
   * au début, et surtout l'agrandir pour qu'il ressemble à une station spatiale ») : la station du point de départ est
   * une vraie station — le champ est vide jusqu'à `rayon` d'elle (son envergure), et C'EST UNE ZONE CALME : aucun rival
   * ne NAÎT tant que le joueur est à moins de `calme` d'elle, et il naît du côté opposé à elle. (Un rival déjà né peut
   * y suivre le joueur : l'extraction reste une menace au retour.)
   */
  base: { rayon: 100, calme: 380 },
  /**
   * L'EXTRACTION (Keko : « un timer quand le joueur est dans la zone de l'extracteur ; s'il reste jusqu'au bout, la
   * partie prend fin ») : à quai, un compte monte pendant tant de secondes ; on en sort, il REDESCEND à la même
   * vitesse (il retombait à zéro : un frôlement du bord punissait tout) ; au bout, la partie est EXTRAITE (finie,
   * gagnée) et TOUT LE MINERAI PORTÉ PASSE EN BANQUE — le seul moyen de le mettre à l'abri. Il ne court qu'après être
   * sorti une fois du parvis : on naît à quai.
   */
  extraction: { duree: 10 },
  /**
   * L'INVASION (le jeu du vortex — Keko, 14/11 : « des ennemis, forme insectoïde, qui se rendent au portail pour le
   * traverser ; arrivés dans la zone du portail, ils y disparaissent. Si le joueur est dans la zone de l'unité, elle
   * l'aggro et le suit ; elle arrête de le suivre s'il l'éloigne trop de sa zone ou du portail. Idée : on défend le
   * portail des vagues d'ennemis »). Éteinte dans le Nova Drifter. Le portail est au centre du monde ; les insectes
   * naissent sur un cercle autour (`naissance`), PAR VAGUES (`vague` insectes, `renfort` de plus à chaque vague, un
   * toutes les `cadence` secondes ; `repos` entre deux vagues, une fois la précédente finie), et MARCHENT vers lui ; à
   * `portail` de son centre — LE CONTOUR DU PORTAIL —, ils le TRAVERSENT, EN CHASSE OU NON (Keko : « quand un ennemi
   * rentre en contact avec le contour du portail, il doit obligatoirement être téléporté, même s'il a aggro le
   * joueur »). L'AGGRO : le joueur à moins de `aggro` d'un insecte — une GRANDE zone (« beaucoup plus importante ») —,
   * il le prend en chasse ; il ne LÂCHE que si LE JOUEUR part vraiment loin du portail, à plus de `lache` (d'abord une
   * laisse de 120 autour de l'endroit où il avait été pris : « l'ennemi ne doit quitter son aggro que si le joueur
   * part vraiment loin du portail ») ; il reprend alors sa marche, et ne se laisse plus distraire pendant `calme`
   * secondes. Au contact, il MORD (`morsure` points, toutes les
   * `cadenceMorsure` secondes). *Tous les chiffres sont de moi, à rejuger.*
   */
  invasion: { active: false as boolean, portail: 32, naissance: 360, vague: 4, renfort: 2, cadence: 2.2, cadenceMin: 0.15, /** Ce qui sépare deux insectes au plus près, au-delà de leurs rayons (voir `ecarterLesInsectes`). */ ecart: 1, repos: 6, premiere: 3, aggro: 170, lache: 260, calme: 2.5, morsure: 1, cadenceMorsure: 0.9,
    /**
     * (Keko, 14/11, la suite.) LA MORT N'EST PAS LA FIN : abattu, le joueur revient AU PORTAIL après `penalite` secondes
     * (le monde continue sans lui). LES PÉPITES que les insectes lâchent NE VONT PAS EN SOUTE : chacune vaut un point
     * d'expérience ; `xpBase` points pour le niveau 2, plus ce que demande `xpCourbe` ; un niveau gagné s'annonce
     * (`niveau`) — la page met alors le jeu en pause pour le choix d'un talent.
     */
    penalite: 10, xpBase: 5,
    /**
     * LA COURBE REVUE EN ENTIER (Keko, 03/12 : « j'ai fini le boss niveau 120, il faudrait tendre vers 100 » ; « la
     * puissance s'emballe avant le niveau 40, déjà au 30 on en a un peu trop » ; « revoir toute la courbe, un genre
     * d'exponentielle inversée ») : le niveau n demande `xpBase` + `facteur` × (n − 1)^`exposant` — les premiers niveaux
     * aussi rapides qu'avant (5, 8, 11…), puis chacun plus cher, sans palier. D'abord 5 + 3 par niveau, plus un carré
     * au-delà du 40 (02/12). *Chiffres de moi.*
     * (… EXPONENTIELLE, LE BOSS VERS LE NIVEAU 50 — Keko, 04/12 : « le niveau 100 est un niveau maximum trop haut ; viser
     * le niveau 50 ; la même courbe qu'actuellement au début, mais beaucoup plus exponentielle » ; puis, le boss battu au
     * niveau 75 avec +45 % d'expérience : « encore beaucoup trop haut ; on ne cherche pas trop à toucher au premier niveau,
     * mais la progression doit beaucoup plus se sentir » : le niveau n demande `xpBase` + `facteur` × ((1 + `taux`)^(n − 1)
     * − 1) — CHAQUE NIVEAU 8 % PLUS CHER QUE LE PRÉCÉDENT. CALCULÉ : l'expérience de sa partie finie au niveau 75 (16 607)
     * mène au 49 ; les niveaux 5, 10, 15, 20 restent où ils étaient ; l'ancien 30 mène au 27, le 40 au 34, le 50 au 39, le
     * 60 au 44, le 100 au 57. Les ennemis qui arrivent au-delà du 20 sont passés aux niveaux qui tombent au même moment de
     * la partie — voir `cracheurLourd`, `cuirassier`, `mortier`, `rayonneur`, `gardien`, `continu.vivantsNiveau`.)
     */
    // (… MOINS VITE AU DÉBUT, PLUS VITE À LA FIN, LE MÊME NIVEAU AU BOUT — Keko, 14/12 : « je suis satisfait du niveau qu'on
    // atteint en fin de partie ; par contre on prend les niveaux un peu trop vite au début et trop lentement vers la fin : à la
    // fin, on a l'impression de ramasser énormément de cristaux sans prendre de niveau » : chaque niveau 6 % plus cher que le
    // précédent, d'abord 8 ; le facteur 34 → 80, pour que l'expérience du niveau 55 d'alors (27 270) mène toujours au 55.
    // CALCULÉ : le niveau 10 demande 60 au lieu de 39 (il faut 1,5 fois plus pour l'atteindre), le 20 166 au lieu de 118, le
    // 40 698 au lieu de 655 ; le 50 1 309 au lieu de 1 448, le 55 1 776 au lieu de 2 141)
    xpCourbe: { facteur: 80, taux: 0.06 },
    /**
     * À PLUSIEURS (Keko, 04/12, après la répartition des ennemis — voir `Ennemi.pour` : « l'XP nécessaire multipliée par le
     * nombre de joueurs ; et la vie des mini-boss et boss également multipliée par le nombre de joueurs, si ce n'est plus :
     * deux joueurs font peut-être plus de dégâts que deux joueurs, par les synergies — la corrosion de l'un booste les
     * dégâts de l'autre ») : LA VIE DES GRANDS — mini-boss, boss — fois le nombre de joueurs, PLUS `synergie` par joueur en
     * plus sur le tout (`vieAPlusieurs` : ×2,2 à deux, ×3,6 à trois, ×5,2 à quatre). *La synergie est de moi, à rejuger.*
     * (… PUIS LE NOMBRE D'ENNEMIS DU SOLO, LEUR VIE FOIS LES JOUEURS — Keko, le même jour : « on avait tout faux sur augmenter le
     * nombre d'ennemis ; on fait marche arrière ; à la place, on applique la même chose pour leur vie » : le flot, le plafond
     * et les plafonds de sortes sont ceux du solo, pour toute l'équipe, toujours répartis entre les joueurs (`Ennemi.pour`) ;
     * LA VIE DE TOUT ENNEMI, `vieAPlusieurs` fois la sienne — chacun a N fois moins d'ennemis, N fois plus durs : la vie à
     * abattre par joueur est celle du solo ; L'EXPÉRIENCE D'UN NIVEAU REDEVIENT CELLE DU SOLO — autant d'ennemis, autant de
     * cristaux ; d'abord fois le nombre de joueurs.)
     */
    multijoueur: { synergie: 0.1 }, /** Ce que vaut l'expérience d'une pépite, en part (les cartes « Expérience » le grandissent). */ gainXp: 1,
    /**
     * LE RETOUR, SANS PORTAIL (Keko, 21/11 : « on ne devrait pas faire respawn le vaisseau au milieu de la map, mais là où
     * il est mort ; mort dans le vortex, en dehors de la zone, au coin de la zone le plus proche ; on garde le compteur et
     * dix secondes ; pendant le compteur, une zone circulaire autour de lui, et tous les ennemis dedans, à part les boss et
     * les mini-boss, sont détruits au respawn — une explosion de lumière ; puis deux secondes d'invincibilité complète,
     * une animation dorée en bouclier ; il traverse tout ; à la fin, il ne doit pas rester bloqué dans un ennemi. Un peu
     * comme Spell Brigade ») : le point de retour est l'épave, ramenée à `marge` en deçà de la tempête (`pointDeRetour`) ;
     * au retour, tout ce qui n'est pas GRAND (ni boss, ni mini-boss, ni roche qui dérive) à moins de `rayon` est abattu —
     * il lâche son expérience (Keko) — ; puis `invincible` secondes où rien ne le touche et où il passe au travers de
     * tout ; à leur fin, ce qui le recouvre est écarté (`degager`). Le rayon (110) choisi par Keko parmi trois.
     */
    // (`vitesse` : celle de la zone que le manche déplace pendant le compte — la moitié de la pointe d'un vaisseau ; de moi)
    // (`aimante` : au retour, l'aimant reprend après ce temps — Keko, 29/11 : « raccourcir un peu le temps où le magnétisme
    // se redéclenche quand on respawn ; il tarde un peu » : d'abord toute l'invincibilité, 2 s ; 1 s)
    // (`charge` : LA RÉANIMATION — Keko, 05/12 : « le cercle de réanimation ne bouge plus tant qu'on n'est pas réanimé ;
    // une fois la réanimation validée, une montée en puissance et l'explosion, sur 2 secondes ; durant l'animation, le
    // joueur peut bouger le cercle, un petit peu plus vite » : le compte fini — ou l'allié resté assez longtemps —, `charge`
    // secondes où la lumière monte et où le manche déplace la zone, à `vitesse` ; puis l'explosion, une seconde ; … PUIS
    // 5 SECONDES EN TOUT — Keko, 05/12 : « c'est trop court » : 4 s de montée ; et la zone un peu plus vite, 85)
    // (`fantome` : LE FANTÔME DU PILOTE ABATTU, À PLUSIEURS — Keko, 05/12 : « plutôt que d'être bloqué sur place, une
    // version fantomatique du vaisseau, qui ne peut pas attaquer ni subir de dégâts, mais peut se déplacer à une vitesse
    // fixe, la même pour tous les vaisseaux, la même maniabilité, un truc moyen ; il peut récolter les cristaux, pas les
    // aimants ; aucune interaction avec les joueurs ni les ennemis ; il traverse tout ; bloqué par le vortex comme les
    // joueurs » : `vitesse` sa pointe, `reactivite` à quelle allure sa vitesse rejoint le manche (par seconde), `aimant`
    // d'où il attire un cristal, `ramassage` où il le prend — voir `menerLeFantome`)
    // (`vie` : LA PART DU BLINDAGE RENDUE AU RETOUR — Keko, 10/12 : « la réanimation à 50 % » ; d'abord tout ; le futur
    // talent « Réanimation » de l'arbre du hangar la remontera — le bouclier et les plaques reviennent pleins)
    // (`degats` : L'EXPLOSION DU RETOUR, en vies d'un petit — Keko, 11/12 : « de gros dégâts, mais pas tuer net ; assez pour
    // tuer net la plupart des ennemis, mais pas les plus costauds, ni les boss et les mini-boss, qui prennent quand même les
    // dégâts de base » ; 30 abat jusqu'à l'éventreur (24), pas le rayonneur (64), le mortier (70), le cuirassier (75) ni le
    // gardien (96) ; d'abord tout ce qui n'était pas un grand, net)
    retour: { vie: 0.5, rayon: 110, degats: 30, invincible: 2, marge: 60, vitesse: 85, charge: 4, fantome: { vitesse: 100, reactivite: 3, /** (FIXE, SANS LES CARTES — Keko, 05/12 : « très important » ; d'abord l'aimant de base du vaisseau, 40 ; puis « on va augmenter un peu l'aimant du fantôme à 45 ») */ aimant: 45, ramassage: 8, /** Le fantôme MÊME SEUL — l'essai `&fantome` (Keko, 05/12) : le compte de 10 s fait l'allié qui relève. */ seul: false as boolean }, aimante: 1, /** LA BULLE D'OR APRÈS UNE CARTE (Keko, 03/12 : « à la sortie d'une carte, si on est en plein milieu des ennemis, ça peut être chiant ») : la carte prise — niveau ou événement —, le même bouclier d'or que le retour, tant de secondes (voir `prendreLeTalent` dans `page.ts`). */ apresUneCarte: 1 },
    /**
     * LES VIES (Keko, 22/11 : « on a 5 vies au départ d'une partie, et à chaque fois qu'on est ressuscité, on consomme une
     * vie ; quand toutes les vies ont été épuisées, c'est game over ») : COMMUNES À L'ÉQUIPAGE (Keko) — chaque retour, de
     * qui que ce soit, en prend une. Seul, abattu sans vie, la partie est finie. À PLUSIEURS, LE RETOUR N'EST PLUS
     * AUTOMATIQUE (Keko : « il faut qu'un autre joueur se trouve dans le cercle doré du joueur qui est mort pour lancer le
     * compteur des 10 secondes ; à chaque fois qu'un allié ressort du cercle, le compteur bloque et s'arrête ») : le compte
     * n'avance que tant qu'un allié en vol est dans le cercle (`retour.rayon`, voir `alliesAuRetour`) ; sans vie, il
     * n'avance plus. Tous abattus à la fois, la partie est finie, qu'il reste des vies ou non (Keko). 0 : sans limite.
     */
    vies: 5,
    /**
     * LA RECHARGE D'UNE VIE, À PLUSIEURS, À ZÉRO VIE (Keko, 05/12 : « la recharge des vies en multijoueur quand on est à 0 ;
     * on commence avec 60 secondes et on ajoute 20 secondes à chaque fois que le compteur est consommé et qu'on perd à
     * nouveau la vie » — l'idée de Spell Brigade) : l'équipage sans vie, une jauge se remplit en `premiere` secondes de
     * monde (figée en pause et aux choix de cartes) et rend UNE vie ; la suivante demande `enPlus` secondes de plus. SEUL
     * AUSSI (Keko, 10/12 : « il faudrait que ce soit aussi le cas en solo ») : on vole à zéro vie, la jauge court, et
     * l'abattu ne finit la partie que si elle n'a pas rendu la vie à temps. Voir `menerLaRechargeDesVies`.
     */
    recharge: { premiere: 60, enPlus: 20 },
    /** La part de leur poussée avec laquelle les insectes errent, le joueur abattu (voir `conduireLInsecte`). *De moi.* */
    errance: 0.45,
    /**
     * LE CORNU, L'INSECTE DE MILIEU DE GAMME (Keko, 21/11 : « un nouveau type d'insecte, milieu de gamme, un peu plus
     * résistant et plus gros que les petits » — un scarabée cornu blindé ; ×3 de vie et ×1,5 de taille ; après une minute,
     * de plus en plus souvent ; choisis parmi trois) : `vie` fois les points de vie d'un insecte, `taille` fois son rayon,
     * `vitesse` fois sa pointe et sa poussée, `morsure` fois sa morsure, `butin` pépites. Sa part dans le flot : rien avant
     * `debut` secondes de vol, puis elle monte en ligne droite jusqu'à `part` en `montee` secondes.
     */
    // (LE PETIT SEUL AU DÉBUT — Keko, 04/12 : « le cornu apparaît au niveau 3 pour 25 % » ; ses PV, un temps 250, sont
    // revenus à 240 — Keko : « au niveau des points de vie des monstres, tu peux rollback et les remettre comme avant »)
    cornu: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 4) */ vie: 3, taille: 1.5, vitesse: 35 / 40, morsure: 1.5, butin: 16 / 3, niveau: 3, plein: 3, minute: 1, palier: 1, part: 0.25 },
    /**
     * LE MOUCHERON, LE MENU FRETIN (Keko, 21/11 : « des ennemis encore plus petits que les plus petits, vraiment des trash ;
     * en revanche un peu plus rapides » — un moucheron ; « ¼ de vie, ×0,6 de taille, vitesse 52 » ; « dès le début, en
     * nombre » ; choisis parmi trois) : `butin` peut être fractionnaire — une pépite une fois sur deux.
     */
    // (… SUPPRIMÉ DU FLOT — Keko, 28/11 : « supprime le plus petit » : il ne naît plus — part 0 ; `&moucherons=P` le rend)
    moucheron: { vie: 0.25, taille: 0.6, vitesse: 52 / 40, morsure: 0.5, butin: 0.25, niveau: 0, plein: 0, minute: 0, palier: 99, part: 0 },
    /**
     * LE CUIRASSIER, L'INSECTE BLINDÉ (Keko, 21/11 : « un troisième type d'ennemi blindé, plus gros et plus résistant encore
     * que le scarabée » — « un cuirassier à plaques », « ×10 de vie, ×2,2 de taille », « après trois minutes, rare » ;
     * choisis parmi trois) : les mêmes champs que le cornu.
     */
    // (… ET IL CHARGE — Keko, 29/11 : « rajouter au gros vaisseau de mêlée une charge, un peu comme le mini-boss, sauf
    // qu'il ne fait pas une double charge : une seule ; évidemment, un télégraphe » : LA CHARGE DU COLOSSE, menée par la même
    // règle (`menerLeColosse`) et télégraphiée pareil, plus courte, une seule course, une toutes les `pause` secondes quand il
    // voit le vaisseau à `vue` ; pas de salve — la sienne n'est jamais tirée. *Chiffres de moi.*)
    // (… ADOUCIE — Keko, 29/11, « très difficile » : une toutes les 6,5 s au lieu de 4,5, télégraphiée 1,2 s au lieu de 1,
    // 2 morsures au lieu de 3 ; et les tireurs tirent moins vite — le cracheur toutes les 3 s (2,4), le lourd 3,8 (3,2),
    // le mortier 6 (5))
    // (… AU NIVEAU 40, APRÈS LE CRACHEUR LOURD — Keko, 04/12 : « le cracheur lourd devrait apparaître avant le cuirassier » : ils échangent leurs paliers)
    cuirassier: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 75) */ vie: 40, /** (×5 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 15) */ taille: 2.2, vitesse: 28 / 40, morsure: 2.5, butin: 21, /** (niveau 40 → 34 : la courbe exponentielle, au même moment de la partie — 04/12, voir `xpCourbe`) */ niveau: 34, plein: 34, minute: 0, palier: 4, part: 0.04, /** (3 au plus à la fois par joueur — Keko, 04/12) */ max: 3,
      attaques: { premiere: 2, pause: 6.5, vue: 150, garde: 0, repos: 0.6, charge: { prepare: 1.2, verrou: 0.3, longueur: 100, depasse: 50, longueurMax: 190, vitesse: 260, degats: 2, enchaine: 1, prepareSuite: 0.6, /** (SON COULOIR, PLUS LARGE QUE LUI — Keko, 30/11 : « la bande un peu étroite par rapport à la largeur de leur scie » : ×1,5 son rayon, au dessin comme au coup) */ couloir: 1.5 }, salve: { prepare: 0.8, n: 12, vagues: 2, ecart: 0.4, vitesse: 75, vie: 3, degats: 2 } } },
    /**
     * L'ÉVENTREUR, L'INTERMÉDIAIRE (Keko, 28/11 : « un ennemi intermédiaire entre le plus gros et celui d'avant, pour les
     * ennemis de corps à corps ; on a une étape qui passe un peu vite à la taille du plus gros ») : entre le cornu et le
     * cuirassier — sa vie, sa taille, sa vitesse, sa morsure ; après deux minutes. *Chiffres de moi.*
     */
    eventreur: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 24) */ vie: 8, /** (×3 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 8) */ taille: 1.8, vitesse: 31 / 40, morsure: 2, butin: 11, niveau: 20, plein: 20, minute: 0, palier: 3, part: 0.08 },
    /**
     * UN NID DU VIDE (Keko, 01/12 — voir `invasion.progression.nids`) : une structure des raies, PASSIVE — elle ne bouge
     * pas, ne mord pas, n'attaque pas ; elle ne naît jamais du flot (`part` nulle), seulement d'un événement. Toutes les
     * armes la touchent comme un insecte. *Chiffres de moi.*
     */
    /**
     * LES TOURELLES (le code dit encore « nid ») — Keko, 04/12 : « varier la taille des nids, certains plus gros et plus de
     * points de vie, d'autres moins gros ; qu'ils puissent tirer des projectiles sur le joueur, une grosse boule de la taille
     * des mortiers, qui ne se sépare pas en petites boules, un peu plus rapide ; on va en faire des petites tourelles » :
     * - LEUR TAILLE, de `tailleMin` à `tailleMax` fois `taille`, réparties d'une tourelle à l'autre ; LEUR VIE, au carré de
     *   leur taille (voir `vieDUnNid`) ;
     * - LEUR TIR : le vaisseau à `portee`, elles pivotent vers lui, chargent `charge` secondes — leur gueule rougit —, et
     *   crachent UNE GROSSE BOULE (`gros`, le rayon de la bombe du mortier), à `vitesse` (le mortier, 70), qui n'éclate pas ;
     *   une toutes les `cadence` secondes, la première `premier` secondes après leur arrivée. *Chiffres de moi.*
     */
    // (LEUR VIE DE BASE, 20 → 15 — Keko, 06/12 : « diminuer un petit peu leur point de vie de base, celui qu'on multiplie
    // ensuite selon le nombre de joueurs ; même en solo, je les trouve un petit peu hauts » : un quart de moins, tout le
    // reste — la taille, le rang, les joueurs — la multiplie comme avant)
    nid: { vie: 15, taille: 2.6, vitesse: 0, morsure: 0, butin: 15, niveau: 1e9, plein: 1e9, minute: 1e9, palier: 99, part: 0, tailleMin: 0.75, tailleMax: 1.45, tir: { portee: 180, cadence: 3.5, charge: 0.9, vitesse: 95, vie: 2.6, degats: 3, gros: 7, premier: 1.5 } },
    /**
     * LA LARVE EXPLOSIVE (Keko, 28/11 : « un genre de larve volante qui s'approche du joueur et, une fois assez proche,
     * explose dans un genre d'explosion biologique. Elle n'explose pas dès que le joueur est à portée de l'explosion : elle
     * se rapproche un peu plus près que la portée maximale. Ensuite, une petite animation télégraphe l'explosion, avec la
     * zone circulaire autour de l'ennemi, qui permet au joueur de voir que cette zone est un danger ») : les champs des
     * autres sortes — elle ne mord pas, `morsure` est ce que vaut SON EXPLOSION, en morsures d'insecte —, et `explosion` :
     * arrivée à `declenche` du vaisseau (de centre à centre ; au plus près de sa coque sinon), elle S'ARRÊTE et S'AMORCE
     * (`Ennemi.amorceA`) ; `delai` secondes plus tard elle explose : le vaisseau dont le centre est à `rayon` d'elle
     * encaisse le coup. Elle meurt dans son explosion, sans butin. Figée (gel, étourdissement), son compte s'arrête.
     * *Chiffres de moi.*
     */
    // (… ET SON CADAVRE EXPLOSE — Keko, 28/11 : « quand ce type d'ennemi est tué, il ne disparaît pas instantanément. Dès
    // qu'il est tué, il lance automatiquement son attaque explosive. En tout cas, son cadavre lance l'attaque » : abattue —
    // d'abord, cela annulait l'explosion —, elle lâche son butin et laisse UN CADAVRE (`Monde.larvesMortes`) qui s'amorce à
    // l'instant, ou garde le compte déjà lancé, et explose de même. Morte dans la tempête, elle ne laisse rien.)
    // (… ET L'EXPLOSION BLESSE AUSSI LES ENNEMIS — Keko, 28/11 : « il faudrait que les explosions fassent également des
    // dégâts aux ennemis » : tout insecte dans la zone — pas une roche — perd la vie d'un cornu (voir plus bas) ;
    // abattu ainsi, il lâche son butin, et une autre larve y laisse son cadavre, qui explosera à son tour : une chaîne,
    // d'un délai à l'autre. *Chiffre de moi.*)
    // (… PLUS GROSSE, PLUS RARE, TROIS AU PLUS — Keko, 28/11 : « augmente un peu la taille des insectes explosifs, ils sont
    // trop petits ; diminue leur nombre et empêche-les d'être trop nombreux à la fois, pour éviter les réactions en chaîne
    // infinies : maximum 2 ou 3 à la fois » : 0,9 → 1,35 de taille, 8 % → 5 % du flot, et `max` larves à la fois, cadavres
    // amorcés compris — au-delà, c'est un petit insecte qui naît à sa place)
    // (… PLUS GROSSE — Keko, 28/11 : « celui qui explose, tu peux le faire plus gros, de la taille du 2e ou du 3e de mêlée » : 1,35 → 1,8)
    // (… SA ZONE UN PEU PLUS GRANDE — Keko, 28/11 : « augmenter un tout petit peu l'aire de l'attaque » : 36 → 42)
    // (… DOUBLÉE, ET PLUS TÔT — Keko, 29/11 : « les kamikazes sont complètement inefficaces, ils ne s'activent que très près
    // du joueur ; doubler leur zone d'effet et qu'ils s'activent plus tôt » : zone 42 → 84, amorce à 22 → 55)
    // (… PLUS DUR, MOINS FORT — Keko, 29/11 : « le kamikaze devrait avoir au moins 120 points de vie, et son explosion
    // infliger 150 » : vie 0,6 → 2 (36 → 120 au vortex), morsure 4 → 3 (200 → 150) ; et pour garder la chaîne — une larve
    // abattue par l'explosion d'une autre explose à son tour —, ce qu'elle fait aux insectes de sa zone 1 → 2 fois la vie
    // d'un petit (120 : les petits et les larves en meurent))
    // (… AU NIVEAU 5 — Keko, 04/12 ; ses PV et son explosion essayés à 150 et 100, revenus à 120 et 150 ; et 200 AUX AUTRES
    // ENNEMIS — Keko : « remets-lui les dégâts de 200 sur les autres ennemis » : `auxInsectes` 2 → 10/3 du petit, qui a 60)
    // (… LA VIE EXACTE DU CORNU — Keko, 14/12 : « diminuer les dégâts de l'explosion du kamikaze au PV exact du cornu : on
    // s'assure que le cornu est tué, mais on limite les dégâts sur les autres monstres » : 200 → 180, lue sur `cornu.vie` —
    // plus de `auxInsectes` —, et fois les joueurs, comme sa vie)
    larve: { vie: 2, /** (PAS ×2 COMME SON PALIER — 06/12 : son explosion, la vie d'un petit ×10/3, n'abattrait plus une autre larve, et la chaîne tomberait) */ taille: 1.8, vitesse: 46 / 40, morsure: 3, butin: 2, niveau: 5, plein: 5, minute: 0, palier: 2, part: 0.05, max: 3, explosion: { declenche: 55, rayon: 84, delai: 0.9 } },
    /**
     * LE CRACHEUR, L'INSECTE QUI TIRE (Keko, 28/11 : « un ennemi qui tire un projectile, dans les tons du télégraphe, rouge,
     * mais un peu plus en avant, qu'on comprenne bien que c'est un projectile. L'ennemi s'approche ; quand il est à portée de
     * tir, il tire sur le joueur. Le projectile doit être assez rapide mais évitable. Il ne touche pas les autres ennemis, il
     * les traverse ») : les champs des autres sortes, et `tir` : à `portee` du vaisseau, il ralentit et tient sa place —
     * il recule en deçà de `garde` — ; toutes les `cadence` secondes il VISE `charge` secondes (sa gueule rougit), puis
     * crache un projectile (`Tir`, `arme: 'crachat'`) vers où est le vaisseau à cet instant, à `vitesse`, qui vole `vie`
     * secondes et vaut `degats` morsures d'insecte. Le projectile traverse les insectes (les tirs ennemis ne touchent que le
     * vaisseau). Figé, sa visée attend. *Chiffres de moi.*
     */
    // (PLUS GRANDS — Keko, 29/11 : « le petit tireur prend la taille du plus gros, et celui qui tire trois boules devient
    // plus gros encore ; c'est un tireur, il est dangereux, il doit être plus visible » : 1,3 → 1,9, la taille à l'écran
    // qu'avait le lourd ; le lourd 2 → 2,7)
    // (… SON CRACHAT 50, 15 % DU FLOT — Keko, 04/12 : `degats` 2 → 1, part 0,07 → 0,15 ; ses PV, un temps 200, revenus à 90)
    cracheur: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 3) */ vie: 2, /** (×2 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 1.5) */ taille: 1.9, vitesse: 34 / 40, morsure: 1, butin: 4, niveau: 10, plein: 10, minute: 0, palier: 2, part: 0.15, tir: { portee: 95, garde: 60, cadence: 3, charge: 0.45, vitesse: 105, vie: 2.2, degats: 1, eventail: { n: 1, ecart: 0 } } },
    /**
     * LE CRACHEUR LOURD (Keko, 28/11 : « un nouveau type d'ennemi qui tire 3 projectiles en éventail ; la version plus grosse
     * du tireur numéro 1 ») : les champs du cracheur ; `eventail` : `n` crachats à la fois, écartés de `ecart` radians l'un
     * de l'autre, celui du milieu sur le vaisseau. Plus gros, plus dur, plus lent, il vise plus longtemps et de plus loin.
     * *Chiffres de moi.*
     */
    /**
     * LE COLOSSE, LE PREMIER MINI-BOSS (Keko, 28/11 : « un premier essai de mini-boss : un ennemi beaucoup plus gros que les
     * autres, avec une barre de vie quelque part sur l'interface, et une barre de stagger sous la barre de vie. Une fois
     * qu'elle se remplit, le boss est stun, incapacité, pendant un certain temps. Toutes les attaques qui infligent une forme
     * de contrôle — le ralentissement de la glace, le gel, l'étourdissement — remplissent cette barre ; appliquer le gel
     * remplit un peu plus que juste refroidir ») : un GRAND (`Ennemi.grand`), hors du flot (`part` 0) — il naît à `premier`
     * secondes de vol, puis toutes les `tous` secondes, un seul à la fois. LES CONTRÔLES NE LE CONTRÔLENT PAS (le givre ne
     * le ralentit pas, le gel et l'étourdissement ne le figent pas) : ils remplissent SA JAUGE (`Ennemi.stagger`, voir
     * `ebranler`) — `givre` par coup de givre (une fois par `givrePas` secondes au plus : une zone qui givre à chaque image
     * ne la remplit pas plus vite qu'un tir), `gel` par gel net, `etourdi` par étourdissement ; pleine (`max`), il est
     * ÉTOURDI `duree` secondes — il ne bouge ni ne mord — et elle repart de zéro ; pendant ce temps, rien ne la remplit.
     * Sans contrôle depuis `repit` secondes, elle fond de `fonte` par seconde. *Chiffres de moi.*
     */
    /**
     * LES TEMPÊTES D'ASTÉROÏDES, UN ÉVÉNEMENT DE L'ARÈNE (Keko, 29/11 : « des tempêtes d'astéroïdes : un marqueur, un triangle
     * et un point d'exclamation, un panneau d'alerte, avec la trajectoire des astéroïdes en télégraphe rouge ; la trajectoire
     * traverse toute la carte, ensuite des astéroïdes à vitesse importante se déplacent le long de cette trajectoire ; par 4
     * ou 5, de tailles un peu différentes, qui font quand même de gros dégâts ; un petit son d'alerte au moment où ils
     * apparaissent ») : la première à `premiere` secondes de vol, puis toutes les `tousMin` à `tousMax` secondes ; une
     * DROITE qui passe à moins de `pres` du vaisseau, d'un bord de l'arène à l'autre, TÉLÉGRAPHIÉE `telegraphe` secondes ;
     * puis `nMin` à `nMax` roches de `rayonMin` à `rayonMax`, en groupe désordonné (parties dans les `etalement` secondes,
     * à ±`decale` de la droite), la parcourent à `vitesse` ; chacune qui touche le vaisseau lui ôte `degats` morsures, une fois. Elles ne
     * blessent ni les insectes ni les roches, et rien ne les arrête. *Chiffres de moi.*
     */
    // (… EN GROUPE DÉSORDONNÉ DANS UNE LARGE BANDE — Keko, 29/11 : « une bande beaucoup plus large, signalée uniquement par
    // les bandes extérieures, dans laquelle les astéroïdes arrivent en groupe désorganisé plutôt qu'en ligne » : à ±`decale`
    // 12 → 50 de la droite, chacune partie au hasard dans les `etalement` secondes — d'abord l'une derrière l'autre, à
    // `ecart`)
    // (… D'UNE LARGEUR AU HASARD — Keko, 29/11 : « rendre la largeur aléatoire, plus ou moins large en fonction de la
    // répartition » : chaque tempête tire son étalement entre ±`decaleMin` et ±`decale`, ses roches s'y répartissent, et sa
    // bande est juste aussi large qu'elles — `Averse.demi`)
    // (… L'ANNONCE PLUS COURTE — Keko, 29/11 : « réduire un poil le temps du télégraphe, c'est un peu long » : 2,4 → 1,8 s)
    // (… ET ELLES HEURTENT CE QU'ELLES CROISENT — Keko, 29/11 : « que les astéroïdes se détruisent en collisionnant avec les
    // astéroïdes normaux : le plus gros détruit toujours le plus petit, et à grosseur égale ils sont détruits tous les deux ;
    // et les astéroïdes frappent les ennemis — on n'affiche pas les chiffres ; si l'ennemi ne meurt pas (mini-boss, boss),
    // l'astéroïde se détruit à la collision » : une roche de la tempête contre une roche qui dérive, la plus grosse brise
    // l'autre, et toutes deux à `egales` de rayon près ; contre un insecte, il meurt ; contre un grand, il perd `auxGrands`,
    // et elle se brise. Sans chiffres (`Ennemi.horsArmeA`))
    // (… LE CHOC SELON SA TAILLE ET SA VITESSE — Keko, 29/11 : « le petit se détruit, mais le gros subit des dégâts qui
    // dépendent de la taille et de la vitesse de l'autre astéroïde ; pareil pour un mini-boss ou un boss » : la roche plus
    // grosse qu'elle, et le grand, perdent `choc` × (son rayon / 10)² × (leur vitesse relative / `vitesse`) — sa masse et
    // sa vitesse : `choc` pour une roche de 10 à pleine vitesse sur une cible immobile ; d'abord 1 200 au grand, rien à la
    // roche)
    // (… DES GROSSES, ET DES BANDES PLUS LARGES PARFOIS — Keko, 30/11 : « jamais de très gros astéroïdes dans les vagues ;
    // varier un peu plus ; et varier la largeur de la bande — on ne touche pas à la largeur minimale, mais des bandes un peu
    // plus larges parfois » : une roche sur `grosses.part` est une GROSSE, de `grosses.min` à `grosses.max` de rayon ;
    // l'écartement est tiré de `decaleMin` à `decale` (70 → 130) au carré d'un tirage — les étroites restent les plus
    // nombreuses —, et une bande plus large que 70 prend une roche de plus par 25 au-delà, qu'elle ne soit pas vide)
    // (… LA BANDE SORT TOUJOURS DE LA VUE — Keko : « parfois la bande s'arrête net et les astéroïdes disparaissent au bout ;
    // parfois le bout est visible, c'est très moche ; qu'elle dépasse du vortex un peu plus loin » : MESURÉ, elle ne passait
    // que de 260 la limite de l'arène — la tempête et 40 —, quand un joueur près du bord, dézoomé, voit jusqu'à 310 ; elle
    // passe maintenant de `horsDeVue` la tempête, et de 1 200 le vaisseau sans arène)
    averse: { premiere: 70, tousMin: 50, tousMax: 80, telegraphe: 1.8, nMin: 4, nMax: 5, rayonMin: 7, rayonMax: 15, grosses: { part: 0.2, min: 20, max: 30 }, vitesse: 320, etalement: 0.6, decaleMin: 20, decale: 130, pres: 70, degats: 3, choc: 1200, egales: 1, horsDeVue: 500, apresCalme: 15, /** (LE MINI-BOSS L'ESQUIVE — voir `fuiteDeLAverse` : sa vitesse fois tant, et ce qu'il garde d'écart au bord de la bande. *De moi.*) */ esquive: 2, ecart: 8 },
    // (… TROIS FOIS PLUS DE VIE POUR LES DEUX MINI-BOSS — Keko, 02/12 : « je les ai vraiment tués très très vite ; il faut
    // rajouter beaucoup de points de vie aux mini-boss » : le colosse 60 → 180, le spectre 50 → 150)
    // (… ENCORE TROIS FOIS — Keko, 02/12 : « encore un peu trop faible ; il a explosé d'un coup » : 180 → 540, 150 → 450)
    colosse: { /** (÷2 — Keko, 14/12 : « on divise par 2 la vie du mini-boss et du boss » ; d'abord 518) */ vie: 259, /** (−20 % — Keko, 06/12 : « le mini-boss devrait être nerf » ; d'abord 540 ; puis +20 %, 432 → 518, le flot arrêté pendant lui — voir `continu.pendantLesGrands`) */ taille: 4, /** (… À LA VITESSE DU CORNU — Keko, 15/12 : « qu'il se rapproche du joueur en permanence, à une vitesse de déplacement normale » ; d'abord 24 / 40) */ vitesse: 35 / 40, morsure: 4, butin: 60, niveau: 0, plein: 0, minute: 0, palier: 99, part: 0, /** (SELON LE NIVEAU — Keko, 29/11 : « le miniboss m'explose, il apparaît, je suis niveau 9 » : le premier au niveau `apparait`, puis tous les `tousNiveaux` niveaux, jamais moins de `tous` secondes après le précédent ; d'abord à 2 min 30 de vol) */ apparait: 30, tousNiveaux: 10, premier: 0, tous: 180, /** (PLUS AU NIVEAU — Keko, 02/12 : ils ne naissent plus qu'à l'événement du milieu de la partie, voir `progression.miniBoss` ; `&colosse`, `&spectre` les rendent) */ seulEnEvenement: true as boolean, /** Les mini-boss, à tour de rôle (voir `spectre`). */ ordre: ['colosse', 'spectre', 'citadelle'] as SorteDInsecte[], stagger: { max: 100, givre: 5, givrePas: 0.25, gel: 30, etourdi: 25, duree: 3, fonte: 4, repit: 2 },
      // (SES ATTAQUES — Keko, 28/11 : « il faudrait qu'il ait au moins 2 ou 3 attaques différentes, comme une charge avec un
      // télégraphe qui indique un trait large, le couloir de sa charge ; pourquoi pas un tir » : voir `menerLeColosse`. Il
      // se tient à `garde` du vaisseau ; `pause` secondes après chaque attaque (la première à `premiere`), s'il voit le
      // vaisseau à `vue`, il prépare LA CHARGE ou LA SALVE, tour à tour, TÉLÉGRAPHIÉE `prepare` secondes, immobile, puis
      // jouée, puis `repos` secondes immobile. LA CHARGE : un couloir large comme lui, de `longueur`, vers où était le
      // vaisseau ; il le parcourt à `vitesse`, et le vaisseau qu'il percute encaisse `degats` morsures, une fois. LA
      // SALVE : `vagues` couronnes de `n` crachats, l'une décalée d'une demi-maille, `ecart` secondes l'une après l'autre.
      // L'ONDE, une troisième — un cercle autour de lui — est retirée : Keko, « personne n'est jamais aussi près de ce boss,
      // elle ne se lance quasiment jamais, et quand elle se lance, on est beaucoup trop en danger ». Étourdi, l'attaque en
      // cours est perdue.)
      // (… LE REWORK DU 15/12 — Keko : « le boss des monstres de mêlée ; il garde sa charge ; on enlève les projectiles tout
      // autour de lui : il se concentre et génère une onde de choc rouge autour de lui ; plutôt que le bond — on le garde pour
      // un prochain mini-boss —, une super charge vers un point proche du joueur à l'écran ». SON CYCLE : il POURSUIT le
      // vaisseau ; à `onde.portee`, l'ONDE si elle est prête ; hors de cette portée et à `vue`, LA CHARGE (deux courses) si
      // elle est prête ; plus loin que `ruee.loin`, LA SUPER CHARGE. Chacune a sa recharge (`recharge`, depuis son départ) ;
      // `pause` après chaque attaque. La salve est retirée)
      // (… ET PRESQUE PLUS DE REPOS — Keko, 15/12 : « entre ses attaques, le boss ne bouge pas » : 0,7 → 0,25 s immobile
      // après une attaque ; la pause, il poursuit)
      attaques: { premiere: 1.5, pause: 0.8, vue: 220, garde: 24, repos: 0.25, charge: { prepare: 1.1, verrou: 0.35, longueur: 150, depasse: 70, longueurMax: 280, vitesse: 320, degats: 5, enchaine: 2, prepareSuite: 0.6, couloir: 1, /** (Keko, 15/12 : « quand la charge est en rechargement, il tente de se rapprocher pour faire son attaque de zone ») */ recharge: 6 },
      // (… LA CHARGE REFAITE — Keko, 28/11 : « elle ne touche absolument jamais un vaisseau en mouvement ; est-ce qu'on peut
      // pas la rendre plus dangereuse ? » : son couloir SUIT le vaisseau pendant le télégraphe, en visant où il sera — sa
      // vitesse comptée sur le temps de la course — et ne se FIGE que les `verrou` dernières secondes ; il va jusqu'à
      // `depasse` au-delà de ce point (de `longueur` à `longueurMax`) ; et elle ENCHAÎNE : `enchaine` courses, la suivante
      // retélégraphiée `prepareSuite` secondes, du point d'arrivée. « Qu'elle traverse tous les autres ennemis, et détruise
      // les astéroïdes sur sa course » : en course, il ne s'écarte de personne — ce sont eux qui s'écartent
      // (`ecarterLesInsectes`) —, et une roche qu'il touche éclate.)
      /**
       * L'ONDE DE CHOC (Keko, 15/12 : « il se concentre et génère une onde de choc rouge autour de lui ; un télégraphe, et une
       * fois rempli, une grosse zone autour de lui — assez grosse, le joueur ne va pas rester collé au boss ») : le vaisseau
       * à `portee`, il s'arrête `prepare` secondes — un disque rouge de `rayon` se remplit autour de lui —, puis l'onde
       * frappe tout vaisseau dedans (`degats` morsures) et les roches. *Chiffres de moi.*
       */
      onde: { portee: 100, rayon: 130, prepare: 1.3, degats: 5, recharge: 4 },
      /**
       * LA SUPER CHARGE, SON MOUVEMENT (Keko, 15/12 : « un point proche du joueur à l'écran, pas sur le joueur ni trop proche
       * de lui ; un télégraphe du mini-boss à ce point ; il percute tout ce qui se trouve sur son passage ; ce n'est pas une
       * grosse menace, elle ne vise pas le joueur ») : le vaisseau à plus de `loin`, sa recharge passée, il choisit un point
       * entre `pres` et `ecart` du vaisseau, de son côté à ±`angle` rad ; le couloir s'y trace `prepare` secondes, puis il le
       * parcourt à `vitesse` : chaque vaisseau qu'il percute encaisse `degats` morsures, une fois. À PLUSIEURS, vers LE PLUS
       * LOIN, qu'il prend pour cible (comme le bond). *Chiffres de moi.*
       */
      ruee: { loin: 220, prepare: 1, vitesse: 460, degats: 3, pres: 55, ecart: 80, angle: 1, recharge: 10 },
      /**
       * LE BOND, SA TROISIÈME (Keko, 12/12 : « donner au mini-boss qui ne se téléporte pas une capacité de mouvement ; le
       * spectre a deux attaques et la téléportation, lui n'a que la charge et la salve — une asymétrie » ; le bond choisi parmi
       * mes propositions) : DÈS QUE LE VAISSEAU EST À PLUS DE `loin`, et une fois sur trois dans son cycle (charge, salve,
       * bond). Il se ramasse `prepare` secondes — un cercle rouge SUIT le vaisseau —, puis s'élève : le cercle se fige là où
       * était le vaisseau, et il plane `vol` secondes au-dessus de tout (ni morsure ni heurt), jusqu'à lui ; il retombe :
       * l'onde frappe le vaisseau dans `rayon` (`degats` morsures) et les roches dessous (comme sa charge). *Chiffres de moi.*
       */
      // (… UNE RECHARGE DE 15 S — Keko, 12/12 : « un cd assez long, 15 s, pour la téléportation et le bond, que le mini-boss
      // ne colle pas tout le temps » ; À PLUSIEURS, il bondit sur LE PLUS LOIN et le prend pour cible — « pour changer le
      // focus » —, voir `Ennemi.focus`)
      // (… MIS DE CÔTÉ — Keko, 15/12 : « on le garde pour un prochain mini-boss » ; le colosse ne le lance plus, sa règle reste)
      bond: { loin: 260, prepare: 0.6, vol: 1.1, rayon: 46, degats: 5, recharge: 15 } } },
    /**
     * LE LÉVIATHAN, LE PREMIER BOSS (Keko, 29/11 : « un premier essai de boss : un énorme serpent mécanique ; pour le tuer, il
     * faut toujours attaquer sa queue — toutes les autres parties sont invincibles ; le joueur peut sélectionner ces segments,
     * mais il ne fait de dégâts qu'au dernier et doit remonter jusqu'à la tête ; au moins trois patterns d'attaque ; immense »)
     * : une TÊTE et `anneaux` ANNEAUX qui suivent sa trace, à `ecart` l'un de l'autre, de plus en plus fins (`tailleTete`,
     * `tailleAnneau` → `tailleQueue`) — chacun un ennemi (`Ennemi.segment`), le GRAND de la partie (`boss`). SEUL LE DERNIER
     * EN VIE EST VULNÉRABLE (`Ennemi.invincible` sur les autres : leurs points de vie reviennent, ils ne meurent pas, les armes
     * ne les visent pas d'elles-mêmes — on peut les verrouiller) ; la tête, quand il n'y a plus d'anneau. Il nage à `vitesse`
     * autour du vaisseau, à `orbite`, en tournant de `virage` au plus ; son corps mord au contact. `pause` secondes après
     * chaque attaque, une autre, tour à tour : LA CHARGE (sa tête file dans un couloir télégraphié, le corps suit), LA SALVE
     * DORSALE (chaque anneau crache, l'un après l'autre de la tête à la queue), LE SOUFFLE (un rayon large de sa gueule,
     * comme celui du spectre). *Chiffres de moi.*
     */
    // (… BIEN PLUS SOLIDE — Keko, 02/12 : « je l'ai complètement anéanti ; il manque énormément de points de vie » : chaque
    // anneau 20 → 80, la tête 40 → 200 — quatre et cinq fois)
    serpent: { /** (÷2 — Keko, 14/12 : « on divise par 2 la vie du mini-boss et du boss » ; d'abord 160) */ vie: 80, /** (×2, la tête aussi — Keko, 06/12 : « le boss est trop facile, je le détruis » ; d'abord 80 et 200) */ taille: 3, vitesse: 1, morsure: 3, butin: 30, niveau: 0, plein: 0, minute: 0, palier: 99, part: 0,
      anneaux: 15, /** (L'ESSAI `&anneaux=N` — Keko, 15/12, ses phases à juger : il naît avec ses N premiers anneaux seulement, les autres déjà tombés) */ enVie: 99, /** (÷2 — Keko, 14/12 ; d'abord 400) */ vieTete: 200, /** (… PLUS ESPACÉS — Keko, 01/12 : « les segments protégés masquent les vulnérables derrière eux ; toujours un point de contact, mais moins proches » : 40 → 54, ils se touchent sans se recouvrir — mesuré en capture, un anneau est dessiné 1,35 fois plus large que 40) */ ecart: 54, tailleTete: 8, tailleAnneau: 7, tailleQueue: 4, orbite: 150, vitesseNage: 78, virage: 1.3,
      /**
       * IL NAÎT D'UN TROU NOIR AU CENTRE DE L'ARÈNE (Keko, 30/11 : « pour le boss, c'est compliqué car il est vraiment gros ;
       * on s'inspire de l'animation Black Hole de PixelFX : un énorme trou noir au centre de l'arène, duquel sort le boss ») :
       * d'abord la tête sortait et le corps glissait derrière elle ; puis (« on peut essayer pour le ver aussi : le faire
       * sortir du trou noir avec un effet de grossissement ») ; puis, tout le corps grandissant d'un coup : « pas terrible ;
       * chaque anneau part d'une petite taille depuis le centre du trou noir jusqu'à sa taille normale, progressivement,
       * comme s'il montait vers nous depuis le bas ; pas un fondu, la taille qui grossit ». Le trou s'ouvre (`ouverture`),
       * S'EMBALLE (`emballe` : il tourne plus vite — le télégraphe), puis LA TÊTE EN SORT, le corps derrière elle, à
       * `vitesse` fois sa nage : CHAQUE ANNEAU GRANDIT avec sa distance au centre, de rien à sa taille à `croissance` (voir
       * `croissanceDuSegment`) ; ce qui grandit encore ne mord pas ; tant qu'il sort, tout est invincible et il n'attaque
       * pas. La queue à sa taille, LE TROU S'EFFONDRE (`fermeture`) : un éclair, une onde qui repousse les insectes à
       * `onde.rayon` de `onde.recul` (la moitié à son bord ; d'un coup, comme l'Envergure : un élan était aussitôt plafonné
       * par leur vitesse — MESURÉ, 160 donnés, 72 gardés). *Chiffres de moi.*
       */
      // (`vitesse` 1,8 → 1 — Keko, 30/11 : « le faire sortir moins vite » : il sort à sa nage)
      trou: { ouverture: 2.5, emballe: 1.2, vitesse: 1, croissance: 120, fermeture: 0.6, onde: { rayon: 200, recul: 60 } },
      /** À PLUSIEURS, IL CHANGE DE CIBLE (Keko, 12/12 : « vérifie que le boss change régulièrement de cible parmi les joueurs à
       * portée » — il ne visait que le premier pilote, et seul lui était blessé par son corps, sa charge et son souffle) :
       * toutes les `tenue` secondes, entre deux attaques, LE SUIVANT des vaisseaux en vol à `portee` de lui (voir
       * `Monde.serpent.cible`) ; son corps, sa charge et son souffle blessent chacun de ceux qu'ils touchent. */
      cible: { tenue: 8, portee: 500 },
      attaques: { premiere: 3, pause: 2.2, repos: 0.6, anticipe: 0.5,
        /**
         * SES TROIS PHASES (Keko, 15/12 : « le rayon et la charge ne dépendent ni de son corps ni des phases du boss ; c'est
         * deux problèmes à corriger ») : 1, LE CORPS ENTIER — plus de `moitie` de ses anneaux —, lent et lourd ; 2, ENTAMÉ, il
         * nage à `nage[1]` et ENCHAÎNE SES ATTAQUES DEUX PAR DEUX (`enchaine` secondes entre les deux d'une paire) ; 3, LA TÊTE
         * SEULE, frénétique : plus de salve ni de boulet (plus d'anneau, plus de queue), la charge en courses droites et
         * rapides, le rayon court qui balaie, `pauseTete` entre deux. *Chiffres de moi.*
         */
        phases: { moitie: 0.5, nage: [1, 1.2, 1.5], enchaine: 0.5, pauseTete: 1.1 },
        /**
         * L'ÉTREINTE, SA CHARGE TANT QU'IL A UN CORPS (Keko, 15/12) : un cercle se marque autour de sa cible `prepare`
         * secondes (il la suit, puis se fige ses `verrou` dernières) ; il y fonce, et le décrit — son corps suit sa trace.
         * (… JAMAIS LE TOUR COMPLET — Keko, 15/12 : « un cercle d'autant plus large qu'il y a d'anneaux ; toujours un espace
         * pour que le joueur puisse sortir ; plus le boss perd d'anneaux, plus cet espace est grand, mais plus il tourne
         * vite » ; d'abord un tour fermé puis resserré, où le vaisseau immobile mourait) : il en parcourt `1 − brèche` — la
         * BRÈCHE de `breche[0]` du cercle, son corps entier, à `breche[1]`, un seul anneau —, et LE CERCLE A LA LONGUEUR DE
         * SON CORPS sur ce parcours (au moins `rayonMin`) : il se referme jusqu'à la brèche, jamais dessus. Sa vitesse, de
         * `vitesse`, son corps entier, à `vitesseSeul`, un seul anneau. Sa tête frappe `degats` morsures, une fois par pilote ;
         * son corps mord au contact. Voir `cercleDeLEtreinte`. *Chiffres de moi.*
         */
        // (… LA BRÈCHE PLUS GRANDE, LE CORPS ENTIER — Keko, 15/12 : « quand le ver est intact, c'est un peu petit » : 18 → 25 %, et 45 → 50 % à un anneau)
        // (… IL TOURNE TANT QU'UN PILOTE EST DANS L'ANNEAU — Keko, 16/12 —, `duree` secondes au plus)
        // (… UN CERCLE PLUS LARGE, IL S'Y POSE VITE, PUIS TOURNE MOINS VITE — Keko, 16/12 : « le boss tourne trop vite dans le
        // cercle, le joueur ne peut pas sortir » ; « quand le télégraphe apparaît, le joueur peut facilement en sortir avant
        // que le boss lui tourne autour ; on élargit le cercle pour que la position du joueur et le bord soient plus loin ; le
        // boss va rapidement se positionner dans le cercle, et une fois en position, il tourne moins vite » : le rayon de son
        // corps fois `ampleur`, au moins `rayonMin` (60 → 170) ; il fonce à sa place à `approche` ; il tourne de `vitesse` à
        // `vitesseSeul` (d'abord 320 et 520). Un vaisseau de base, 104 de vitesse, met 2 s à sortir d'un cercle de 200 ; à
        // +200 %, 0,7 s : il y passe à peine)
        // (… IL REFERME LE CERCLE D'UN TRAIT, PUIS RALENTIT — Keko, 16/12 : « si on élargit le cercle, le boss met plus
        // longtemps à le remplir, donc le joueur peut quand même s'échapper » : son premier arc à `pose`, près d'une seconde ;
        // un vaisseau de base n'y fait qu'une centaine, le bord est à 200 ; ensuite, `vitesse` à `vitesseSeul`. *900 est de moi*)
        etreinte: { prepare: 1.4, verrou: 0.4, rayonMin: 170, ampleur: 1.4, approche: 650, pose: 900, breche: [0.25, 0.5], vitesse: 190, vitesseSeul: 300, degats: 4, duree: 15 },
        /** (TROIS CHARGES D'AFFILÉE — Keko, 30/11 : « la charge est un peu facile à éviter ; trois charges qui s'enchaînent » :
         * au bout de son couloir, il en retélégraphie une autre, plus vite (`prepareSuite`), de là où il est arrivé) */
        // (… LA CHARGE DE LA TÊTE SEULE — Keko, 15/12 : tant qu'il a un corps, c'est l'étreinte ; tête seule, cinq courses
        // rapides : d'abord 1,3 s de télégraphe, 380 de vitesse, trois courses, 0,7 s entre deux)
        charge: { prepare: 0.9, verrou: 0.3, longueur: 460, vitesse: 460, degats: 4, enchaine: 5, prepareSuite: 0.45 },
        /** (… PLUS RAPIDES — Keko, 30/11 : « l'attaque la plus inutile du boss, on n'est jamais touché » : 110 → 170 ; les
         * vaisseaux plafonnent entre 70 et 105 ; puis « augmente encore la vitesse des projectiles du boss » : 240) */
        salve: { prepare: 0.9, pas: 0.07, vitesse: 240, vie: 6, degats: 2, /** (le rayon des boules — Keko, 29/11 : « trop ridicules à côté de la taille du boss » ; 7 → 9, et leur vie 2,6 → 6 s : « grossis-les encore un peu, et augmente beaucoup leur durée de vie ») */ gros: 9 },
        /** LE BOULET, SA QUATRIÈME ATTAQUE (Keko, 03/12 : « une attaque lancée uniquement par son dernier segment, une seule
         * boule tirée, mais très grosse ; ce serait cool qu'il ait quatre attaques ») : la boule grossit sur sa queue (le
         * dernier en vie) `prepare` secondes, puis part droit sur le vaisseau, lente et énorme — `gros` de rayon, `degats`
         * morsures. *Chiffres de moi.*
         * HORS DU CYCLE DE LA TÊTE (Keko, 12/12 : « il fait un télégraphe qui part de sa tête alors que son tir part du dernier
         * anneau ; ça prête à confusion — aucun télégraphe pour cette attaque, et qu'elle se produise indépendamment du cycle
         * des autres ; quand le joueur est à portée du segment vulnérable, de temps en temps, une animation qui explique que le
         * segment va bientôt tirer ») : la tête tourne sur ses trois attaques ; la queue, à part, charge sa boule quand le
         * vaisseau est à `portee` d'elle, `premiere` secondes après la sortie du boss, puis `recharge` après chaque boule
         * (`Monde.serpent.boulet`). La boule qui grossit sur elle EST l'animation, sans bande ni couloir. */
        // (… PLUS PRÈS, ET IL TRAVERSE TOUT — Keko, 12/12 : « qu'elle ne se lance que quand le joueur est relativement proche
        // du segment, sa portée est un peu trop longue ; je ne veux pas qu'elle soit détruite quand elle touche le joueur ou un
        // astéroïde : elle traverse tout, fait des dégâts en traversant, et avance jusqu'à sortir de l'écran » : `portee` 260 →
        // 150 ; elle blesse UNE FOIS ce qu'elle traverse — le vaisseau, chaque roche — et s'en va, effacée à `horsDeVue` du
        // vaisseau — plus loin que le bord de l'écran — ou au bout de `vie`)
        boulet: { prepare: 1.4, vitesse: 120, vie: 12, degats: 5, gros: 24, portee: 150, premiere: 4, recharge: 6, horsDeVue: 330 },
        /**
         * LE RAYON CHARGÉ PAR SES ANNEAUX (Keko, 15/12 : « un rayon lent et très puissant ; moins il y a d'anneaux, moins il est
         * puissant, mais plus il est rapide ») : l'énergie remonte son corps de la queue à la tête, chaque anneau s'allume à son
         * tour ; `prepare`, `largeur` et `degats`, plus `parAnneau` par anneau en vie (le corps entier : 2,1 s, 50 de large, 4,5
         * morsures ; un anneau : 0,7 s, 16, 1,7). LA TÊTE SEULE (`tete`) : un rayon court qui BALAIE `balayage` radians le
         * temps de sa `tenue`. D'abord 1,5 s, 40 de large, 4 morsures, quel que soit le corps. *Chiffres de moi.*
         */
        souffle: { prepare: 0.6, verrou: 0.5, largeur: 14, longueur: 700, degats: 1.5, parAnneau: { prepare: 0.1, largeur: 2.4, degats: 0.2 }, tete: { prepare: 0.7, longueur: 480, largeur: 16, degats: 1.5, balayage: 1.6, /** (il ne le prépare qu'à cette distance de sa cible — MESURÉ : au bout de ses courses, sa tête est à 350–420 du vaisseau et mettait près de 5 s à revenir à 200 ; d'abord un rayon court, 300, qui balayait hors de portée) */ portee: 450 }, /** (D'OÙ IL PART : la sphère de sa tête, à cette part de son rayon le long de son cap — Keko, 29/11 : « le souffle doit venir de la sphère verte sur la tête ») */ depuis: -0.26, /** (IL SE FIGE LE TEMPS DU RAYON — Keko, 29/11 : « la naissance du rayon reste au même endroit alors que la tête bouge ; le boss devrait rester immobile toute la durée du rayon » : le dessin dure autant) */ tenue: 0.9 } } },
    /**
     * LE SPECTRE, LE SECOND MINI-BOSS (Keko, 29/11 : « un autre mini-boss : il tire des rayons, un peu comme les rayonneurs —
     * soit un très large, soit trois d'affilée en rafale ; et il a la capacité de se téléporter près du joueur, pas trop près,
     * mais dans sa vision, avec un télégraphe qui indique la zone de téléportation ») : un GRAND, hors du flot (`part` 0) —
     * il alterne avec le colosse (voir `colosse.ordre`). Il se tient à `garde` ; `pause` secondes après chaque attaque (la
     * première à `premiere`), il en lance une, tour à tour : LE RAYON LARGE (une bande de `largeur`, qui vise où sera le
     * vaisseau puis se fige ses `verrou` dernières secondes ; instantané, `degats` morsures), LA RAFALE (`n` rayons fins
     * l'un après l'autre, chacun revisé — `prepare` pour le premier, `suite` pour les autres), LA TÉLÉPORTATION (un cercle
     * marque sa destination, entre `min` et `max` du vaisseau, de son côté à ±1,2 rad ; au bout de `prepare`, il y est) —
     * celle-ci aussi dès qu'il est à plus de `loin` du vaisseau. Étourdi, l'attaque en cours est perdue. *Chiffres de moi.*
     */
    // (… PLUS ESQUIVABLE, ET DE LA TAILLE DU COLOSSE — Keko, 29/11 : « je n'arrive pas du tout à éviter ses tirs, il est un
    // peu trop précis ; à peu près la même taille que le colosse » : il n'anticipe plus que la moitié du chemin du vaisseau
    // (`anticipe`) ; la bande se fige plus tôt — le rayon large 0,35 → 0,6 s avant, la rafale 0,25 → 0,4, ses suivants
    // 0,5 → 0,65 s ; taille 3,4 → 4, celle du colosse)
    spectre: { /** (÷2 — Keko, 14/12 : « on divise par 2 la vie du mini-boss et du boss » ; d'abord 432) */ vie: 216, /** (−20 % — Keko, 06/12 ; d'abord 450 ; puis +20 %, 360 → 432) */ taille: 4, vitesse: 26 / 40, morsure: 3, butin: 50, niveau: 0, plein: 0, minute: 0, palier: 99, part: 0,
      attaques: { premiere: 2, pause: 1.6, repos: 0.6, garde: 120, loin: 230, anticipe: 0.5,
        large: { prepare: 1.4, verrou: 0.6, largeur: 40, longueur: 700, degats: 4 },
        rafale: { n: 3, prepare: 0.9, suite: 0.65, verrou: 0.4, largeur: 12, longueur: 700, degats: 3 },
        // (… UNE RECHARGE DE 15 S, et À PLUSIEURS, sur LE PLUS LOIN — Keko, 12/12, comme le bond du colosse)
        teleport: { prepare: 1.1, min: 110, max: 160, recharge: 15 } } },
    /**
     * LA CITADELLE, LE TROISIÈME MINI-BOSS (Keko, 15/12 : « on se base sur le délire du mortier : un gros canon à l'avant,
     * plusieurs canons sur les côtés ») : elle approche à `garde`, s'y tient (recule en deçà), et tour à tour :
     * - L'OBUS (`obus`) : « il crache une grosse boule, plus grosse que celle du mortier, qui se sépare en plusieurs autres
     *   boules, encore une fois plus grosses que les boules normales ; l'attaque du mortier, à plus grande échelle » — son
     *   gros canon vise `prepare` secondes (il suit le vaisseau, puis se fige les `verrou` dernières), et la bombe part :
     *   `gros` de rayon, elle éclate comme celle du mortier (à `eclat.pres` du vaisseau, ou au bout de sa course) en
     *   `eclat.n` éclats de `eclat.gros` de rayon ;
     * - LA BORDÉE (`bordee`) : « celle du colosse d'avant, où il tire des boules sur les côtés, par ses canons latéraux » —
     *   chaque canon latéral (à `angles` de son cap, de chaque côté) tire `parCanon` boules en éventail, `vagues` fois, la
     *   suivante décalée d'une demi-maille ;
     * - LE SAUT (`saut`), SON MOUVEMENT : « il tire un projectile spécial qui fait des dégâts s'il touche un astéroïde ou un
     *   joueur ; s'il touche, ou s'il arrive en bout de course — il vise un endroit relativement proche du joueur, dans son
     *   écran —, le projectile est détruit, et lui est téléporté à l'endroit final du projectile » : un point à `min`–`max`
     *   du vaisseau, du côté d'où elle vient (± `angle`), dans l'arène ; sa recharge passée, une fois sur trois, et
     *   TOUJOURS quand le vaisseau est à plus de `loin` (à plusieurs, près du plus loin, comme le spectre).
     * *Chiffres de moi.*
     */
    citadelle: { vie: 230, taille: 4, vitesse: 26 / 40, morsure: 3, butin: 50, niveau: 0, plein: 0, minute: 0, palier: 99, part: 0,
      attaques: { premiere: 2, pause: 1.2, repos: 0.5, garde: 110, loin: 230,
        obus: { prepare: 1.3, verrou: 0.4, vitesse: 85, vie: 4, degats: 5, gros: 16, eclat: { pres: 80, n: 10, vitesse: 90, vie: 1.6, degats: 2, gros: 7 } },
        bordee: { prepare: 1, vagues: 2, ecart: 0.45, /** (QUATRE PETITS CANONS PAR FLANC — Keko, 15/12 : « les projectiles sortent du milieu du boss, les canons sont juste là pour décorer » : la bouche de chacun (avant, côté) en unités de `taille`, côté droit, en miroir, et son angle au cap ; d'abord deux longs canons à 1,25 et 1,9) */ canons: [[5.63, 9.33, 1.35], [1.71, 11.28, 1.5], [-2.77, 11.5, 1.7], [-5.71, 9.81, 1.95]] as [number, number, number][], parCanon: 2, eventail: 0.25, vitesse: 80, vie: 3.2, degats: 2, gros: 5 },
        saut: { prepare: 0.9, vitesse: 260, degats: 3, gros: 15, min: 90, max: 140, angle: 1.2, recharge: 12 } } },
    /**
     * LE MORTIER (Keko, 29/11 : « un nouveau tireur, plus gros que celui qui tire trois boules ; un vrai gros canon ; il tire
     * une boule beaucoup plus grosse, qui se sépare en plusieurs petites en fin de course — quand elle arrive à une certaine
     * portée, elle éclate ») : plus lent, de plus loin, une longue visée ; sa BOMBE (`tir.gros`, son rayon) file droit vers
     * où était le vaisseau, SOLIDAIRE, et N'ÉCLATE QU'ARRIVÉE À `eclat.pres` DU VAISSEAU (Keko, 29/11 : « la boule rouge
     * reste solidaire, et quand elle arrive à une certaine distance du joueur, c'est là qu'elle explose » ; d'abord à une
     * distance fixée au tir ; à 50, puis 75 : « on attend un peu que le joueur soit trop proche »), OU AU BOUT DE SA COURSE
     * (`vie`), dans tous les cas (« quand il arrive à sa portée maximale, il doit exploser ») — en `eclat.n` éclats en couronne (la couronne tournée d'une moitié de pas d'un tir à l'autre). Touchée de plein fouet,
     * elle fait `degats` ; chaque éclat, `eclat.degats`. *Chiffres de moi.*
     */
    mortier: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 70) */ vie: 14, /** (×5 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 14) */ taille: 3.4, vitesse: 22 / 40, morsure: 2, butin: 25, /** (niveau 50 → 39 : la courbe exponentielle, au même moment de la partie — 04/12, voir `xpCourbe`) */ niveau: 39, plein: 39, minute: 0, palier: 4, part: 0.02, tir: { portee: 150, garde: 100, cadence: 6, charge: 1.1, vitesse: 70, vie: 4, degats: 3, eventail: { n: 1, ecart: 0 }, gros: 7, eclat: { pres: 75, n: 10, vitesse: 85, vie: 1.4, degats: 1.5 } } },
    /**
     * LE RAYONNEUR, UN TIREUR À RAYON (Keko, 29/11 : « un nouveau type d'ennemi, pas un mini-boss : un ennemi qui tire un
     * rayon ; un télégraphe, une bande rouge ; une fois chargé, il tire un rayon instantané dans la bande ») : il approche
     * à `portee`, tient sa place (recule sous `garde`), et VISE `charge` secondes, immobile — la bande, large de `largeur`,
     * longue de `longueur`, le suit d'abord (le vaisseau où il est), puis se FIGE les `verrou` dernières secondes ; au bout,
     * le rayon part, INSTANTANÉ, dans la bande : le vaisseau dedans encaisse `degats` morsures. Un toutes les `cadence`
     * secondes. Il compte parmi les tireurs (`tireursMax`). *Chiffres de moi.*
     * (… JUSQU'AU BOUT, ET PLUS LARGE — Keko, 29/11 : « quand on sort de sa portée, il annule son tir ; qu'il continue quand
     * même dans la direction du joueur : une fois le tir lancé, il va jusqu'au bout ; augmente un peu la largeur » : la règle
     * tirait bien, mais la bande s'arrêtait à 240 — hors de portée, le rayon tombait court ; elle file à 620, au-delà de
     * l'écran ; 8 → 12 de large ; puis « l'animation où le télégraphe se remplit, un peu plus longue » : la visée 1,4 → 1,8 s ;
     * puis « trop lent à se remplir, et c'est quasiment impossible de se faire toucher : ils n'anticipent pas la trajectoire »
     * : la visée 1,1 s, le verrou 0,3 ; et la bande VISE OÙ SERA LE VAISSEAU au moment du tir — sa vitesse comptée sur le
     * temps qui reste —, comme la charge du colosse ; puis « qu'il tire de plus loin, dès que le joueur le voit à l'écran » :
     * sa portée 140 → 210 — la vue debout fait 270 sur 480 au champ de 1,5 —, sa garde 90 → 150)
     */
    // (… PLUS GRAND, PLUS DUR — Keko, 29/11 : « augmenter sa taille pour qu'il corresponde à peu près à l'envergure du
    // mortier ; forcément, un peu ses PV aussi » : MESURÉ, son envergure 26 contre 39 au mortier — taille 2 → 3 (39) ;
    // vie 5 → 8, 300 → 480 au vortex)
    // (… LE DERNIER À PARAÎTRE — Keko, 02/12 : « clairement l'ennemi le plus dangereux, mets-le en dernier dans l'ordre
    // d'apparition » : niveau 50 → 60, le bombardier 60 → 50)
    // (… UN TÉLÉGRAPHE UN PEU PLUS LONG — Keko, 03/12 : « l'ennemi le plus menaçant du jeu dès qu'il apparaît ; son côté
    // sniper rend le rayon très difficile à éviter » : la visée 1,1 → 1,35 s, et la bande figée avant le tir 0,3 → 0,45 s —
    // le temps de sortir de la bande ; elle vise toujours où sera le vaisseau)
    rayonneur: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 64) */ vie: 27, /** (×8 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 8) */ taille: 3, vitesse: 30 / 40, morsure: 1.5, butin: 10, /** (niveau 60 → 44 : la courbe exponentielle, au même moment de la partie — 04/12, voir `xpCourbe`) */ niveau: 44, plein: 44, minute: 0, palier: 5, part: 0.03, /** (2 au plus à la fois par joueur, à part des autres tireurs — Keko, 04/12) */ max: 2, tir: { portee: 210, garde: 150, cadence: 4.5, charge: 1.35, /** (0,45 → 0,6 — Keko, 14/12, voir `anticipe`) */ verrou: 0.6, /** (LA PART DU CHEMIN DU VAISSEAU QU'IL ANTICIPE — Keko, 14/12 : « leur capacité à anticiper la trajectoire rend l'évitement de leur laser, dans la mêlée et la folie du combat, très difficile ; il me touche 4 fois sur 5 » : la moitié, comme le spectre ; d'abord tout) */ anticipe: 0.5, longueur: 620, largeur: 12, degats: 3, vitesse: 0, vie: 0, eventail: { n: 1, ecart: 0 } } },
    /**
     * LE GARDIEN, LE DERNIER À PARAÎTRE (Keko, 03/12 : « un nouvel ennemi qui arrive en dernier par rapport aux autres, et qui
     * donne un bouclier, dans le style du bouclier du boss, à tous ses alliés autour de lui ») : un drone qui ne mord presque
     * pas et se tient en retrait, à `garde` du vaisseau, derrière les siens ; tout allié à `rayon` de lui — pas un grand, ni
     * une roche, ni un autre gardien —, ses `protege` plus proches au plus, est sous son bouclier : INVINCIBLE comme un
     * segment protégé du Léviathan (les armes ne le voient pas, ses tirs le traversent ; sa vie revient). Il faut l'abattre
     * d'abord. `max` gardiens à la fois par joueur. *Chiffres de moi.*
     * (… IL SOIGNE AU LIEU DE PROTÉGER — Keko, 14/12 : « plutôt que rendre invincible, ce qui peut être un peu frustrant, il
     * soigne sur la durée toutes les cibles dans son cercle » : tout allié à `rayon` — mêmes exclus, sans limite de nombre —
     * regagne `soin` de sa vie pleine par seconde, jamais au-delà ; plus d'invincibilité. Le dessin en rouge, « + » compris.)
     */
    // (… AU NIVEAU 70 — Keko, 04/12 : « le gardien devrait apparaître au niveau 70 » ; d'abord 75)
    gardien: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 96) */ vie: 28, /** (×8 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 12) */ taille: 2.6, vitesse: 26 / 40, morsure: 1, butin: 20, /** (niveau 70 → 48 : la courbe exponentielle, au même moment de la partie — 04/12, voir `xpCourbe`) */ niveau: 48, plein: 48, minute: 0, palier: 5, part: 0.02, rayon: 80, /** (4 % DE SA VIE PLEINE PAR SECONDE — Keko, 14/12 ; d'abord `protege: 8`, le bouclier) */ soin: 0.04, garde: 120, /** (UN À LA FOIS — Keko, 13/12 ; d'abord 2) */ max: 1 },
    /**
     * LE SCINDEUR (Keko, 13/12 : « au-dessus des autres monstres qu'on a déjà, late game ») : un corps à corps qui, abattu,
     * SE COUPE EN DEUX plus petits, qui se coupent à leur tour une fois — un, deux, quatre (`scission.generations`). Chaque
     * moitié a `scission.part` de la vie et du butin de celui dont elle sort, `scission.echelle` de sa taille, `vitesse` fois
     * sa vitesse et `morsure` fois sa morsure ; elles partent de côté à `scission.ecart`. Mort sans butin — la tempête —, il
     * ne se coupe pas. Au dernier palier, avec le rayonneur et le gardien ; `max` entiers à la fois. *Chiffres de moi.*
     */
    scindeur: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 80) */ vie: 12.5, taille: 2.8, vitesse: 30 / 40, morsure: 2.5, butin: 16, niveau: 48, plein: 48, minute: 0, palier: 5, part: 0.03, max: 2, scission: { generations: 2, part: 0.35, echelle: 0.72, vitesse: 1.2, morsure: 0.7, ecart: 70 } },
    /**
     * LES TISSEURS (Keko, 13/12 : « plutôt que ralentir, tire un trait entre les deux qui fait des dégâts quand on le
     * traverse » ; au dernier palier) : ils naissent PAR DEUX, liés ; entre eux, à moins de `fil.portee`, UN FIL — il se
     * tend en `fil.charge` secondes (le télégraphe, sans dégâts), puis frappe de `fil.degats` morsures le vaisseau qui le
     * touche, une fois toutes les `fil.cadence` secondes au plus. Ils approchent côte à côte, à `fil.ecart` l'un de l'autre,
     * le fil en travers de la route du vaisseau : on le contourne par un bout, ou on abat l'un des deux. L'un figé, le fil
     * tombe. Seul, un tisseur se lie à un autre tisseur seul à `fil.cherche` ; sinon il mord. `max` à la fois (une paire
     * compte deux). *Chiffres de moi.*
     * (… LEUR VIE EST LIÉE — Keko, 13/12 : « les dégâts qu'on inflige touchent les deux ; deux barres de vie reliées, pour
     * éviter qu'il y en ait un qui se retrouve seul et ne serve plus à rien » : une seule vie pour la paire, que chacun
     * porte — un coup sur l'un l'ôte aux deux (`lierLesVies`) — ; l'un abattu, l'autre tombe avec lui. `vie` est celle de la
     * paire : 112, ce que valaient ses deux tisseurs de 56)
     */
    /** (L'ESSAI `&seules=scindeur,tisseur` — Keko, 13/12 : « des tisseurs et des scindeurs, mais pas d'autres ennemis » : le flot ne fait naître que ces sortes, tirées à parts égales ; une sorte à son plafond, rien ne naît à sa place) */
    seules: undefined as SorteDInsecte[] | undefined,
    /**
     * LE FLOT EN TROIS CATÉGORIES (Keko, 13/12 : « on va repenser un peu l'organisation des monstres ») : chaque insecte qui
     * naît tire d'abord sa CATÉGORIE — au contact, à distance, les spéciaux —, puis sa sorte dans la table de la sienne ; au
     * contact, ce qui reste va au petit. Une colonne par palier : le départ, puis un de plus à chaque événement fini — LE
     * MINI-BOSS NE COMPTE PAS (Keko, voir `palierDeLaPartie`). Le cornu attend sa `minute`. À chaque événement, un de plus
     * dans chaque catégorie, du plus simple au plus dangereux — au contact : le cornu à 50 %, l'éventreur, le scindeur, le
     * cuirassier ; à distance : le cracheur, le lourd, le mortier, le rayonneur ; les spéciaux : le kamikaze, les tisseurs,
     * le gardien (Keko : les kamikazes au premier, les tisseurs au deuxième, le gardien au troisième). En fin de partie, du
     * flot : petit 6,5 %, cornu 32,5, éventreur 13, scindeur 7,8, cuirassier 5,2 ; cracheur 10, lourd 7, mortier 5,
     * rayonneur 3 (« le plus gros danger ; pas plus fréquent que le cuirassier ») ; kamikaze 5, tisseurs 3, gardien 2. À son
     * plafond, une sorte cède sa place à une sorte au contact. *Les parts sont de moi, sur ce que Keko a fixé — le cornu à
     * 25 puis 50 %, le petit à 10 % de son contact à la fin.* Une sorte que met un lien d'essai (`&rayonneurs=P`… : son
     * `palier` à 0) garde sa `part`, en plus.
     * (… UN PAR UN, LISSÉS — Keko, 13/12 : « plutôt que deux par deux à chaque événement, un par un : après un événement,
     * entre deux événements… » ; « un créneau avant l'événement, entre le début et l'événement » : DIX PALIERS — le départ,
     * puis tour à tour le milieu d'un intervalle de la barre et la fin d'un événement, jusqu'au milieu entre le dernier et le
     * boss (voir `palierDeLaPartie`). Dans l'ordre : le cracheur ; le kamikaze et le cornu à 50 % ; l'éventreur ; le
     * cracheur lourd ; les tisseurs ; le scindeur ; le mortier et le gardien ; le cuirassier ; le rayonneur. Les parts de fin
     * de partie sont celles d'avant.)
     * (… LE CLIGNOTEUR, LE DEUXIÈME SPÉCIAL — Keko, 14/12 : « après les kamikazes » : au palier 5, avec le cracheur lourd ; les
     * spéciaux en fin de partie, du flot : kamikaze 4 %, clignoteur 2, tisseurs 2,5, gardien 1,5 ; d'abord 5, 3, 2 sans lui)
     * (… LES BAS DE GAMME PLUS SOUVENT — Keko, 14/12 : « plus de chances d'avoir les low tier, moins les high tier, comme le
     * gardien et le tisseur » : kamikaze 4 %, clignoteur 3, tisseurs 1,8, gardien 1,2 ; et `speciauxMax`)
     */
    flot: {
      categories: [[1, 0, 0], [0.9, 0.1, 0], [0.85, 0.1, 0.05], [0.85, 0.1, 0.05], [0.8, 0.15, 0.05], [0.77, 0.15, 0.08], [0.77, 0.15, 0.08], [0.7, 0.2, 0.1], [0.7, 0.2, 0.1], [0.65, 0.25, 0.1]] as number[][],
      contact: { cornu: [0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], eventreur: [0, 0, 0, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2], scindeur: [0, 0, 0, 0, 0, 0, 0.1, 0.1, 0.12, 0.12], cuirassier: [0, 0, 0, 0, 0, 0, 0, 0, 0.08, 0.08] } as Partial<Record<SorteDInsecte, number[]>>,
      distance: { cracheur: [0, 1, 1, 1, 0.6, 0.6, 0.6, 0.45, 0.45, 0.4], cracheurLourd: [0, 0, 0, 0, 0.4, 0.4, 0.4, 0.3, 0.3, 0.28], mortier: [0, 0, 0, 0, 0, 0, 0, 0.25, 0.25, 0.2], rayonneur: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.12] } as Partial<Record<SorteDInsecte, number[]>>,
      speciaux: { larve: [0, 0, 1, 1, 0.7, 0.45, 0.45, 0.4, 0.4, 0.4], clignoteur: [0, 0, 0, 0, 0.3, 0.35, 0.35, 0.3, 0.3, 0.3], tisseur: [0, 0, 0, 0, 0, 0.2, 0.2, 0.18, 0.18, 0.18], gardien: [0, 0, 0, 0, 0, 0, 0, 0.12, 0.12, 0.12] } as Partial<Record<SorteDInsecte, number[]>>,
      /** (LES SPÉCIAUX EN VIE À LA FOIS, par palier — Keko, 14/12 : « un cap maximal de 3 ennemis spéciaux à la fois, qui augmente au fur et à mesure de la partie » ; une paire de tisseurs compte pour un, une larve vivante pour un ; au plafond, le spécial cède sa place au contact) */
      speciauxMax: [3, 3, 3, 3, 3, 4, 4, 5, 5, 6] as number[],
    },
    /**
     * LE CLIGNOTEUR (Keko, 14/12 : « fais un essai avec le clignoteur » — un quatrième spécial) : il s'approche ; à
     * `saut.portee` du vaisseau (pas plus près que `saut.min`), sa recharge passée, il ANNONCE son saut — un cercle rouge au
     * sol, de `saut.rayon`, là où le vaisseau sera dans `saut.anticipe` × `saut.annonce` secondes — puis, `saut.annonce` plus
     * tard, il SURGIT au centre du cercle : tout vaisseau dedans prend `saut.degats` morsures. Ensuite il mord comme les
     * autres, jusqu'au saut suivant, `saut.recharge` plus tard. UN SEUL SAUT ANNONCÉ À LA FOIS (deux qui tombaient
     * ensemble au même endroit abattaient le Chasseur d'un coup). Figé, son annonce attend ; sous givre, elle ralentit. À
     * L'ESSAI, puis DANS LE FLOT (Keko, 14/12 : le deuxième spécial, voir `invasion.flot`). *Chiffres de moi.*
     */
    clignoteur: { /** (40 → 21 : il arrive au palier 5 ; puis 9 — Keko, 14/12, LA COURBE DES VIES, voir `cornu`) */ vie: 9, taille: 2, vitesse: 30 / 40, morsure: 1.5, butin: 12, niveau: 48, plein: 48, minute: 0, palier: 5, part: 0, max: 2, saut: { portee: 170, min: 45, rayon: 24, annonce: 1, anticipe: 0.6, degats: 2.5, recharge: 5, premier: 1.5 } },
    tisseur: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 112) */ vie: 15, taille: 2.2, vitesse: 27 / 40, morsure: 1.5, butin: 11, niveau: 48, plein: 48, minute: 0, palier: 5, part: 0.03, max: 4, fil: { portee: 190, ecart: 110, charge: 0.8, degats: 2, epaisseur: 4, cadence: 1, cherche: 220 } },
    cracheurLourd: { /** (LA COURBE DES VIES — Keko, 14/12 : « les monstres ont un peu trop de points de vie » ; une référence qui monte de 38 % par palier, 180 au premier — le contact à 100 %, la distance à 50, le kamikaze 40, les tisseurs 50 chacun, le clignoteur 80, le gardien 100, le scindeur entier 60 ; d'abord 18) */ vie: 5.5, /** (×3 — Keko, 06/12 : la vie croît par palier, ×2 / ×3 / ×5 / ×8 ; d'abord 6) */ taille: 2.7, vitesse: 28 / 40, morsure: 2, butin: 12, /** (niveau 30 → 27 : la courbe exponentielle, au même moment de la partie — 04/12, voir `xpCourbe`) */ niveau: 27, plein: 27, minute: 0, palier: 3, part: 0.03, tir: { portee: 115, garde: 75, cadence: 3.8, charge: 0.65, vitesse: 95, vie: 2.6, degats: 2, eventail: { n: 3, ecart: 0.32 } } },
    /**
     * LES TROIS PÉPITES (Keko, 21/11 : « différentes pépites, une petite, une moyenne et une grosse, afin que les ennemis
     * lootent des ensembles un peu plus variés » — « 1 / 3 / 10 », « chaque ennemi a son butin propre ») : leurs valeurs
     * en points d'expérience, de la plus grosse à la plus petite. Un butin se paie avec les plus grosses d'abord
     * (`gemmesDuButin`) : le moucheron et le petit, une petite ; le cornu, une moyenne ; le cuirassier, une grosse ; une
     * roche qui dérive, selon sa taille — et ce qu'elle rend, on le voit serti dans sa pierre.
     */
    gemmes: [10, 3, 1],
    /**
     * LES SUPER CRISTAUX (Keko, 02/12 : « un autre type de cristaux violets, des super cristaux, lâchés par le boss, les
     * mini-boss et les astéroïdes énormes — on voit des pépites vertes et violettes sur eux ») : de l'expérience, beaucoup
     * (`valeur`, « beaucoup d'XP », choisi parmi trois) ; le Léviathan en lâche `boss` à sa mort, un mini-boss `miniBoss`,
     * une géante `geante` (voir `derive.tailles.geante`), EN PLUS de leurs cristaux verts. Une géante les porte sertis.
     * (… PLUS SUR LES GÉANTES, MAIS SUR UNE ROCHE VIOLETTE À PART — Keko, 02/12 : « ça fait bizarre d'avoir un seul cristal
     * violet sur l'astéroïde ; créer des astéroïdes spéciaux uniquement violets, avec une couleur de roche différente » :
     * voir `derive.violette` ; les géantes ne portent plus que du vert.)
     */
    superCristal: { valeur: 25, boss: 5, miniBoss: 2 },
    // (LE RENDEMENT MONTE AVEC LA TAILLE — Keko, 21/11 : « pas terrible que le moucheron ait un rendement plus haut que
    // les autres ennemis ; plus l'ennemi est gros, plus son rendement devrait être important, sans écart énorme ; et les
    // astéroïdes plus rentables que les ennemis par PV » — « monter les gros », choisi parmi deux : en pépites pour 100
    // PV, le moucheron 0,83 (butin 0,25 : une fois sur quatre), le petit 1 (1,2 — `butinRendu` du vortex), le cornu 1,11
    // (4), le cuirassier 1,17 (14), les roches 1,67 (`derive.pepitesParPv`) ; c'était 1,67 / 0,83 / 0,83 / 0,83 / 1,67)
    // (… ET LES GROS PLUS DURS, LEUR BUTIN AVEC — Keko, 21/11 : « augmenter les PV des mobs plus forts que le ×1 et
    // augmenter les pépites en conséquence » — « cornu ×4, cuirassier ×15 », choisi parmi trois : le cornu 480 PV et 5,33
    // pépites (une moyenne et deux petites, une troisième une fois sur trois), le cuirassier 1 800 PV et 21 ; leurs
    // rendements ne bougent pas — c'était ×3 et 4, ×10 et 14)
    /**
     * L'AIMANT (Keko, 21/11 : « que les ennemis aient une faible chance de looter un petit symbole de la couleur des
     * pépites, un symbole d'aimant ; quand on le prend, ça attire toutes les pépites de la map » — « 1 sur 300 ») : la
     * chance qu'un insecte abattu le lâche ; ramassé, toutes les pépites du monde sont aimantées vers le joueur.
     */
    // (… UN TOUS LES 400 — Keko, 12/12 : « trop d'aimants, surtout en fin de partie » ; d'abord un sur 300 ; la maîtrise
    // « Attraction » le double)
    aimant: 1 / 400,
    /**
     * LE SOIN (Keko, 22/11 : « un dernier drop des ennemis : une petite chance, un peu comme l'aimant, de looter un truc
     * qu'on peut ramasser et qui soigne du blindage — ou de la carapace pour les Xénoïdes ; comme une potion de soin ») :
     * la chance qu'un insecte abattu le lâche, et la part du blindage qu'il rend. Il ne va qu'à qui est blessé ; personne,
     * il attend. (1 SUR 500 — Keko, 22/11 : « trop élevé ; il faut que le soin tombe moins souvent que l'aimant » ; 1 sur 200
     * avant ; le quart du blindage plein de qui le ramasse, confirmé.)
     */
    soin: { chance: 1 / 500, part: 0.25 },
    /**
     * LA PLAQUE QU'UN INSECTE FAIT TOMBER (Keko, 23/11 : « faire dropper les plaques de surblindage de l'Empire par les
     * ennemis au lieu des astéroïdes » — voir `recuperation`) : la chance d'un insecte ordinaire, FOIS SA VIE (le
     * moucheron un quart, le cornu 4, le cuirassier 15 : un insecte plus dur à abattre en lâche plus souvent) —
     * 0,4 %, 0,1 %, 1,6 %, 6 %. Seul un vaisseau à plaques en fait tomber. *Les chiffres sont de moi.*
     */
    plaque: 1 / 250,
    /**
     * … QUI NE RESTE PAS (Keko, 02/12 : « les surblindages de l'Empire sont trop fréquents ; limiter le temps de leur
     * existence, au bout d'un moment on le fait clignoter et disparaître, avec un petit effet, pour éviter leur accumulation
     * au cours de la partie ») : `vie` secondes après sa chute, elle s'évanouit ; les `clignote` dernières, elle clignote de
     * plus en plus vite. *Les chiffres sont de moi.*
     */
    plaqueTient: { vie: 12, clignote: 3 },
    /**
     * LES POINTS D'UN ABATTU (Keko, 22/11 : « chaque monstre aura un score en points ») : le petit insecte, le moucheron,
     * le cornu, le cuirassier ; une roche, `roche` points par unité de rayon (au moins `rocheMin`). Ne compte que LE COUP
     * FATAL, au pilote qui le porte (voir `Monde.tableau`). *De moi, à rejuger.*
     */
    points: { insecte: 2, moucheron: 1, cornu: 5, cuirassier: 15, larve: 3, cracheur: 4, cracheurLourd: 10, mortier: 20, rayonneur: 12, colosse: 50, spectre: 50, citadelle: 50, serpent: 20, eventreur: 9, nid: 12, gardien: 15, clignoteur: 10, scindeur: 6, tisseur: 12, roche: 0.25, rocheMin: 2 },
    /**
     * LA RÉCOMPENSE DE FIN DE PARTIE, EN CRÉDITS (Keko, 22/11 : « une récompense qui dépend du niveau, commun, mais unique
     * pour chaque joueur, car elle prend en compte ses kills — chaque monstre un score en points — et les astéroïdes qu'il a
     * détruits ; les mini-boss et les boss au nom de l'équipe ; au minimum une centaine de crédits ; à un niveau 100 où on
     * a fait pas mal de choses, plusieurs milliers ») — voir `recompenseDeFin` : le niveau, `parNiveau` × niveau et
     * `carreNiveau` × (niveau − 1)² (il compte de plus en plus). PLUS DE PRIME DE PARTIE (Keko, 22/11 : « avec le niveau 1,
     * très facilement atteignable, on a déjà un peu de crédit » ; « on n'a pas envie que les joueurs créent des parties et
     * les arrêtent à l'infini pour gagner la prime ») : une partie vide ne rapporte que son niveau 1 ; `parPoint` crédit par point d'insecte ;
     * `parPointDeRoche` par point de roche ; `miniBoss` et `boss` chacun, à toute l'équipe. *De moi, à rejuger.*
     */
    /** (DIVISÉE PAR VINGT — Keko, 11/12, l'option A : le gain d'une partie de Spell Brigade, ~500 contre ~10 000 ; d'abord parNiveau 10, carreNiveau 0,25, parPoint 0,1, parPointDeRoche 0,5, miniBoss 100, boss 400) */ /** (… LES ROCHES ×12 — Keko, 12/12 : « les astéroïdes ne donnent pas assez de crédits : avec 12, seulement 1 crédit, avec 4, rien — une ligne inutile » : une roche, ~3 points, valait 0,08 crédit ; elle en vaut un, à peu près) */ recompense: { parNiveau: 0.5, carreNiveau: 0.0125, parPoint: 0.005, parPointDeRoche: 0.3, /** (5 → 25, et le boss 20 → 50 — Keko, 14/12 : « le 5 du mini-boss paraît vraiment anecdotique ; si on réussit à le tuer, que ce soit vraiment significatif ») */ miniBoss: 25, boss: 50 },
    /**
     * LA VIE DU PORTAIL (Keko, 14/11 : « elle s'exprime en pourcentage : il commence à 100 %, et s'il atteint 0 c'est
     * la fin de la partie ; pour l'instant les ennemis lui enlèvent 1 % à chaque fois qu'ils passent ») : `viePortail`
     * au départ, `degatsAuPortail` par insecte qui le traverse. À zéro, la partie est FINIE (`fin`) : plus rien n'avance.
     */
    viePortail: 100, degatsAuPortail: 1,
    /**
     * UNE VAGUE VIENT D'UN SEUL CADRAN (Keko, 14/11 : « les ennemis attaquent parfois de deux côtés en même temps ; tout
     * seul, protéger les deux côtés, c'est quasiment impossible. Tu prends le vortex, tu t'en sers de centre pour
     * diviser la carte, ça te donne 4 cadrans : il faudrait que les ennemis arrivent d'un cadran à la fois au sein
     * d'une même vague. Lorsqu'il y a 2, 3 ou 4 joueurs — 4 au maximum —, on rajoute un cadran supplémentaire ») :
     * `joueurs` dit combien de cadrans une vague occupe (un par joueur, quatre au plus) ; ils sont tirés au début de
     * la vague, jamais le même que le premier de la vague d'avant quand il y a le choix.
     */
    joueurs: 1,
    /**
     * SANS PORTAIL (le jeu du vortex — Keko, 20/11 : « on va supprimer le portail ; les ennemis apparaissent toujours hors
     * du champ de vision du joueur, mais foncent sur le joueur pour l'attaquer ; on est vraiment sur un Vampire
     * Survivors-like, avec de plus en plus d'ennemis au fur et à mesure que la partie avance ») : `sansPortail` — les
     * insectes naissent sur le cercle de naissance AUTOUR DU VAISSEAU (dans les cadrans de la vague, autour de lui), le
     * chassent tous dès leur naissance et ne le lâchent jamais ; personne ne traverse plus rien ; les roches qui
     * dérivent traversent le champ autour de lui. LES INSECTES ÉVITENT LES ROCHES : ils s'en écartent à moins de
     * `eviteRoche` de leur bord ; un insecte qui en heurte une quand même en est écarté, sans dégâts (Keko, 26/11).
     */
    sansPortail: false as boolean,
    /**
     * UN FLOT CONTINU, PLUS DE VAGUES (Keko, 20/11 : « je ne veux pas que les ennemis spawnent par vagues, on arrête ça ;
     * on fait un spawn continu, de plus en plus soutenu ») : `continu.actif` — un insecte naît tout autour du centre du
     * champ (plus de cadrans), au rythme de `debut` par seconde, qui monte de `montee` par minute de vol jusqu'à `max` ;
     * jamais plus de `vivantsMax` insectes à la fois. *Les chiffres sont de moi.*
     */
    // (… ET FUIR NE SERT À RIEN — Keko, 20/11 : « un joueur qui fonce tout droit à l'infini esquive très facilement les
    // ennemis » — le vaisseau va deux fois et demie plus vite qu'eux : `devant` — quand il file (plus de 20 par seconde),
    // cette part des naissances se fait DANS SON AXE DE VOL, à ±`cone` radians ; `recycle` — un insecte resté à plus de
    // tant du vaisseau RÉAPPARAÎT hors de vue, devant lui (la règle de Vampire Survivors). *Chiffres de moi.*)
    // (… ET LE TRAÎNARD NE REVIENT PAS EN CERCLE — Keko, 20/11 : « quand je meurs et que je respawn, tout un cercle
    // d'ennemis apparaît autour de moi dans toutes les directions ; ça fait pas très organique » : revenu au centre, toute
    // la meute était traînarde et réapparaissait d'un coup, à la même distance, tout autour. Vaisseau lent, le traînard
    // revient DU CÔTÉ OÙ IL ÉTAIT, à ±`cone` ; à toute vitesse, devant comme avant ; et à une distance étalée de la
    // naissance jusqu'à `etalement` de plus — sous `recycle`, sinon il repartirait aussitôt)
    // (… MOINS DENSE — Keko, 29/11 : « je me fais très vite atomiser avec les nouveaux monstres qui tirent et ceux qui
    // chargent ; réduire un peu la densité d'ennemis et revoir l'équilibrage » : 0,5 → 0,4 par seconde au départ, +0,5 →
    // +0,35 par minute, 6 → 4,5 au plus ; et `tireursMax`)
    // (… LE PLAFOND MONTE AVEC LE NIVEAU, ET AVEC L'ÉQUIPAGE — Keko, 30/11 : « augmenter progressivement le nombre de mobs
    // maximum en même temps ; il dépend du nombre de joueurs — pas ×2 à deux, mais un peu plus ; le maximum au niveau 100, le
    // maximum d'aujourd'hui, étalé entre 1 et 100 » : `vivantsMin` au niveau 1, `vivantsMax` au niveau `vivantsNiveau`, en
    // ligne droite ; chaque joueur de plus, `vivantsParJoueur` de plus — voir `vivantsMaxDe` (PUIS PAR JOUEUR, 04/12 : chacun ce plafond, de son côté — voir `Ennemi.pour`). D'abord 120, fixe, quel que
    // soit l'équipage)
    continu: { actif: false as boolean, debut: 0.4, montee: 0.35, max: 4.5, vivantsMin: 40, vivantsMax: 120, /** (100 → 57 : la courbe exponentielle, au même moment — 04/12, voir `xpCourbe`) */ vivantsNiveau: 57, /** (PENDANT UN GRAND, MOINS DE MONDE — Keko, 30/11 : « quand un mini-boss spawn, on diminue le nombre de monstres à côté pour centrer l'attention sur lui, on ralentit le rythme de spawn ; et durant le boss, pareil — sinon, impossible avec l'écran saturé » : le rythme du flot ET son plafond, multipliés par `miniBoss` tant qu'un mini-boss vit, par `boss` tant que le boss vit ou naît — voir `calmeDesGrands`) (… PLUS DE FLOT DU TOUT PENDANT LE MINI-BOSS — Keko, 06/12 : « on peut faire durer le combat du mini-boss à l'infini tant qu'on ne le tue pas, et engranger un maximum de cristaux » ; la rage, une durée, des ennemis sans cristaux écartés — « ça pénalise les builds d'endurance » — : « on arrête le flow pendant le mini-boss, et on augmente ses points de vie de 20 % » : 0,5 → 0) */ pendantLesGrands: { miniBoss: 0.5, /** (… ET PENDANT LE BOSS FINAL — Keko, 06/12 : « arrête également le flow pendant le boss final » : 0,35 → 0) (… LE FLOT REVIENT, RÉDUIT COMME AVANT, PENDANT L'UN ET L'AUTRE — Keko, 07/12 : « plutôt que d'annuler le flot pendant le mini-boss et le boss, remets-les à un rythme réduit exactement comme avant, mais on ne bloque pas le timer de progression » : 0,5 et 0,35 ; contre la ferme, c'est la barre qui avance — voir `Monde.progression.miniBoss`) (… PLUS DE FLOT DU TOUT AU BOSS — Keko, 16/12 : « dès qu'on arrive au boss, on coupe le flow, on laisse le joueur finir les monstres, et là on fait spawn le boss, pour un vrai combat épique » : 0,35 → 0, dès que la barre atteint le boss — voir `progression.attenteMax`) */ boss: 0, /** (PENDANT UN OBJECTIF, UN PEU MOINS — Keko, 03/12 : « tellement d'ennemis que l'accomplissement des objectifs devient virtuellement impossible » ; « on réduit légèrement le flot d'ennemis durant les objectifs » : tant qu'un événement est en cours, hors mini-boss et boss. *De moi.*) */ evenement: 0.75 }, devant: 0.6, cone: 0.9, recycle: 460, etalement: 0.2 },
    eviteRoche: 24,
    /** LES TIREURS — cracheurs, lourds, bombardiers — JAMAIS PLUS DE TANT À LA FOIS PAR JOUEUR (Keko, 29/11 : ils restent à distance et s'accumulent ; au-delà, un petit naît à leur place ; par joueur, et le rayonneur à part — Keko, 04/12). */
    tireursMax: 5,
    /**
     * LA PROGRESSION DE LA PARTIE (Keko, 29/11 : « une barre de continuité dans la partie, une métrique qui considère le temps
     * de la partie qui avance ; à des intervalles réguliers, des événements à résoudre — tuer un certain nombre d'ennemis dans
     * une zone, empêcher les ennemis de détruire quelque chose… ; quatre événements, le cinquième serait le boss ; à chaque
     * événement réussi, une carte spéciale — en plus de celles des dix niveaux ») : la barre se remplit en `duree` secondes de
     * vol ; à chaque `etapes` (en part de la barre), un ÉVÉNEMENT — tour à tour LA PURGE (`zone` : abattre `tues` ennemis, plus
     * `tuesEnPlus` par événement, dans un cercle de `rayon` posé à `distance` du vaisseau, en `duree` secondes) et LA DÉFENSE
     * (`defense` : un relais de `pv` morsures posé à `distance`, que des ASSAILLANTS — un toutes les `cadence` secondes, nés à
     * `naissance` de lui, une part `cornus` de cornus — viennent mordre ; tenir `duree` secondes) ; au bout, LE BOSS (en
     * attendant le sien, les deux mini-boss à la fois ; abattus, c'est gagné). Réussi, un choix de cartes spéciales
     * (`Monde.progression.reussis`, voir `proposer`). *Chiffres de moi.*
     */
    // (… QUATRE ÉVÉNEMENTS, UN PAR RACE — Keko, 30/11 : « chaque événement va être lié à une race » : LA BALISE DES
    // YHG'THARR (`zone` : on la nourrit des âmes des ennemis tués dans son cercle — le joueur n'a pas à y être), LE
    // DISPOSITIF DE L'EMPIRE (`defense` : sur une station d'extraction, les assaillants l'entourent et le mordent ; le
    // joueur à leur portée, ils le chassent, puis y reviennent), LES PORTAILS DES VECTRANS (`portails` : `nombre` portails,
    // plus `parJoueur` par joueur en plus, à activer en restant `duree` secondes dans leur cercle), LA COUVEUSE DES XÉNOÏDES
    // (`couveuse` : des œufs semés autour d'elle, qu'on attrape d'un tentacule, qu'on traîne — chacun alourdit le vaisseau
    // selon son poids — jusqu'à elle ; `oeufs` + `oeufsParJoueur` à lui rendre). `ordre` : leur suite dans la partie)
    // (… SEPT SORTES, QUATRE TIRÉES AU HASARD, DANS UN ORDRE AU HASARD — Keko, 01/12 : « tirer 4 événements au hasard parmi
    // les 7, avec une randomisation de l'ordre ; qu'on ne sache pas ce qui va tomber » : `melange` ; `premierImpose` garde
    // la première de `ordre` en tête — un lien d'essai, `&evenement` —, les autres au hasard)
    /**
     * LE MINI-BOSS, L'ÉVÉNEMENT DU MILIEU DE LA PARTIE (Keko, 02/12 : « après le deuxième événement, entre le deuxième et le
     * troisième, un événement mini-boss avec sa propre icône ; on en fait l'événement de milieu de partie ») : l'étape de
     * rang `miniBoss.rang` n'est pas tirée, c'est lui — le colosse ou le spectre, au hasard de la graine ; abattu, c'est
     * réussi (une carte spéciale) ; il n'a pas de temps. Les mini-boss ne naissent plus au niveau (`colosse.seulEnEvenement`).
     */
    /**
     * LES COFFRES (Keko, 12/12 : « on fait spawn des coffres ; trouvés et détruits, on offre à tous les joueurs un choix parmi un
     * pool de cartes spéciales uniques ; évidemment rares — regarde dans Spell Brigade le spawn des coffres à parchemins ») :
     * comme ceux de Spell Brigade, TROIS FENÊTRES dans la partie, un instant tiré dans chacune — sur LA BARRE DE LA PARTIE
     * (`progression.temps`, qui s'arrête pendant les événements : ils tombent entre deux) : avant le premier événement, juste
     * après le mini-boss, avant le boss. Il paraît à `distanceMin`–`distanceMax` du vaisseau, dans l'arène, et RESTE jusqu'à
     * ce qu'on le détruise — MAIS (Keko : « si le coffre précédent n'a pas été détruit, on ne spawn pas le prochain s'il ne
     * l'est pas avant la fin de la fenêtre du deuxième ; on évite de cumuler, et le joueur a l'obligation de les trouver ») :
     * tant qu'un coffre attend, le suivant attend aussi ; sa fenêtre passée, il est perdu. Sa vie, `vie` (fois `vieAPlusieurs`).
     */
    coffres: { active: true as boolean, fenetres: [[0.05, 0.12], [0.55, 0.62], [0.88, 0.95]] as [number, number][], distanceMin: 400, distanceMax: 600, marge: 60, /** (la caisse fait 30 × 22) */ rayon: 14, /** (2 500 → 5 000 — Keko, 12/12 : « double les PV du coffre » ; puis 600, DIX PETITS — Keko, 14/12 : « réduire très nettement, à peu près 10 petits ») */ vie: 600, /** LA PUCE NE SE PREND QU'UNE FOIS BIEN VISIBLE, LE COFFRE DISPARU (Keko, 12/12 ; l'animation du coffre s'efface à 3,3 s — voir la page ; d'abord 0,9 s, le couvercle ouvert ; 3,4 → 2,7 — Keko, 14/12 : l'animation part de 0,72 s, il s'ouvre tout de suite, voir `AVANCE_DE_L_OUVERTURE` dans la page) */ puceApres: 2.7, /** Elle se prend coque contre son boîtier (la puce fait 26 pixels, pattes comprises) ; 7 → 11 — Keko, 12/12 : « c'est trop peu » (la marge des objets fait 16). */ contact: 11 },
    /** LA VICTOIRE : la partie finit `apres` secondes après le boss abattu (voir `menerLaProgression`). *Les 5 s sont de moi.* */
    victoire: { apres: 5 },
    /**
     * L'ARRIVÉE DU BOSS (Keko, 16/12 : « dès qu'on arrive au boss, on coupe le flow, on laisse le joueur finir les monstres,
     * et là on fait spawn le boss ») : la barre au bout, le flot s'arrête (`continu.pendantLesGrands.boss`) et le boss attend
     * qu'il n'y ait plus un ennemi en vie — `attenteMax` secondes au plus, qu'un ennemi coincé ne bloque pas la partie
     * (`Monde.progression.attente`). *Les 60 s sont de moi.*
     */
    arriveeDuBoss: { attenteMax: 60 },
    progression: { active: true as boolean, /** (LES ÉVÉNEMENTS SUR TOUTE LA CARTE — Keko, 04/12 : « les faire spawn dans la map, indépendamment de la position du joueur ; ne jamais les faire spawn en superposition avec le contour du vortex ; on essaie d'occuper tout l'espace » : chacun tiré dans l'arène, sa zone à `margeDuBord` au moins de la tempête ; ce qu'il sème, réparti sur toute l'arène — voir `poserAuRang` ; faux, autour du vaisseau à leurs distances, comme avant — `&pres`) */ surLaCarte: true as boolean, margeDuBord: 40, duree: 900, etapes: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] as number[] /* (… À PAS ÉGAUX — Keko, 02/12 : « l'écart entre les événements le même qu'entre les événements et le mini-boss ; cinq étapes réparties de manière uniforme » : un sixième de barre entre chacune, et jusqu'au boss) */, miniBoss: { rang: 2 }, ordre: ['zone', 'defense', 'portails', 'couveuse', 'nids', 'or', 'capsules', 'anneaux'] as SorteDEvenement[], melange: true as boolean, premierImpose: false as boolean,
      // (… PLUS FACILES — Keko, 29/11 : « les objectifs sont beaucoup trop difficiles ; la zone est beaucoup trop petite ; le
      // relais beaucoup trop difficile à défendre, on n'a pas assez de dégâts pour nettoyer » : la zone 75 → 120 de rayon, 18
      // → 12 abattus (+6 → +4 par rang), 45 → 60 s ; le relais 24 → 40 morsures, un assaillant toutes les 0,8 → 1,5 s, 30 → 15 %
      // de cornus, tenir 40 → 30 s)
      // (… ENCORE PLUS GRAND — Keko, 30/11 : 120 → 160)
      // (… BIEN PLUS D'ABATTUS — Keko, 02/12 : « beaucoup trop facile à réaliser ; il faudrait beaucoup plus de kills à
      // l'intérieur pour la remplir » : 12 → 40, +4 → +15 par rang)
      zone: { rayon: 160, distance: 160, tues: 40, tuesEnPlus: 15, duree: TEMPS_DES_EVENEMENTS },
      // (`rayon` 9 → 26 : le dispositif sur le pont de la station ; les assaillants s'arrêtent à son bord ; `chasse` : le
      // joueur à cette distance d'un assaillant, il le chasse ; à `lache`, il retourne au dispositif)
      // (… TENIR DEUX MINUTES — Keko, 01/12 : sa vie ×3, 40 → 120, le même rythme d'assaillants)
      // (… PLUS DUR À CHAQUE RANG — Keko, 01/12 : « équilibrer les objectifs en fonction de leur moment d'apparition ; le
      // joueur est beaucoup plus puissant tard dans la partie » : chaque événement grandit du rang 1 au rang 4 — voir
      // `auRang` ; le satellite, ses assaillants de plus en plus pressés, `cadenceFin`, et de plus en plus de cornus,
      // `cornusFin` ; les portails, `dureeFin` de charge ; la couveuse, `oeufsParRang` ; les nids, `vieParRang` ; l'or,
      // `objectifParRang` et `rochesParRang` ; les capsules, `objectifParRang`, `nombreParRang`, `distanceParRang`.
      // *Chiffres de moi.*)
      // (… PLUS FACILE QUE LES AUTRES — Keko, 02/12 : « l'événement de défense du satellite est plus difficile que les
      // autres » : sa vie 120 → 180, ses assaillants au dernier rang toutes les 0,9 → 1,2 s, 45 → 30 % de cornus)
      // (… ENCORE PLUS DE VIE — Keko, 06/12 : « il suffit que je meure une fois et c'est complètement mort ; la moindre mort,
      // c'est l'échec assuré ; un petit peu plus de vie pour qu'il dure un peu plus longtemps » : 180 → 300)
      defense: { pv: 300, rayon: 26, solide: 22, distance: 150, cadence: 1.5, cadenceFin: 1.2, naissance: 250, cornus: 0.15, cornusFin: 0.3, duree: TEMPS_DES_EVENEMENTS, chasse: 120, lache: 240 },
      // (… UNE ZONE DEUX FOIS PLUS GRANDE, DIX SECONDES À TOUS LES RANGS — Keko, 02/12 : « leur zone d'activation est trop
      // petite, ça pousse le joueur à rester dans cette petite zone ; garder le même temps pour activer un portail, peu importe
      // le niveau, c'est plus lisible ; 10 secondes ; au moins doubler la zone » : 42 → 90 de rayon, 6 à 10 s → 10 s)
      portails: { nombre: 3, /** (0 : le même nombre à plusieurs — Keko, 04/12 ; d'abord 1 de plus par joueur) */ parJoueur: 0, /** (100, au lieu de 90 — Keko, 03/12 : « on élargit un petit peu la zone des portails et leur taille aussi » ; leur taille, `TAILLE_DU_PORTAIL` dans `page.ts`) */ rayon: 100, duree: 10, dureeFin: 10, /** (20 s de plein à vide, au lieu de 6 — Keko, 03/12 : « ils perdent beaucoup trop vite ») */ vidange: 20, distanceMin: 200, distanceMax: 480, temps: TEMPS_DES_EVENEMENTS },
      // (LES TROIS NOUVEAUX — Keko, 01/12 : LES NIDS DU VIDE, l'événement des ennemis — des structures passives semées tout
      // autour, à détruire, `nombre` plus `parJoueur` ; L'OR, celui du minerai — des roches veinées d'or, qui lâchent en
      // éclatant `parRoche` pépites d'or, à ramasser une à une en passant dessus (l'aimant ne les prend pas), `objectif`
      // à récolter, plus qu'il n'en faut ; LES CAPSULES DE SAUVETAGE, l'événement neutre — semées sur toute la carte, à
      // récupérer en passant dessus. *Chiffres de moi.*)
      // (… PLUS NOMBREUSES PLUTÔT QUE PLUS DURES AU FIL DE LA PARTIE — Keko, 04/12 : « augmente le nombre de tourelles plutôt que
      // leur vie » : `vieParRang` 1 → 0 (×1 à ×4 du premier au dernier), `nombreParRang` 2 (4, 6, 8, 10). *De moi, le 2.*)
      nids: { nombre: 4, /** (0 : à plusieurs, leur vie seule monte, comme les ennemis — Keko, 04/12 : « l'augmentation de PV comme les ennemis suffit » ; d'abord une de plus par joueur) */ parJoueur: 0, nombreParRang: 2, vieParRang: 0, distanceMin: 180, distanceMax: 460, temps: TEMPS_DES_EVENEMENTS },
      /**
       * (… DES ROCHES QUI BOUGENT, DE TOUTES TAILLES, À LA MESURE DE L'OBJECTIF — Keko, 03/12 : « trop dur : les astéroïdes
       * sont trop difficiles à détruire ; et immobiles — je voudrais qu'ils bougent un petit peu, sinon c'est le même
       * objectif que les structures ennemies, en plus il faut ramasser ; toujours de taille variée, plus de petits que de
       * gros ; en late game on demande plus de pépites, mais avec des astéroïdes globalement plus gros ») :
       * - leur RAYON, de `rayonMin` à `rayonMax` au premier rang, jusqu'à `rayonMinFin` à `rayonMaxFin` au dernier ; tiré en
       *   u^`petites` — plus de petites que de grosses ;
       * - leur OR À LEUR AIRE, rayon² / `parAire` (une de 8 : 2 ; de 18 : 8 ; de 28 : 20) ;
       * - LEUR NOMBRE, ce qu'il faut pour que l'or semé fasse `marge` fois l'objectif ;
       * - leur VIE, `solidite` fois celle d'une roche de leur taille (une de 8 : 160 ; de 18 : 810) ;
       * - elles DÉRIVENT, de `vitesseMin` à `vitesseMax`, et rebondissent sur le bord de l'arène sans jamais partir.
       * *Les chiffres sont de moi.*
       */
      // (… DEUX FOIS PLUS D'OR — Keko, 04/12 : « trop facile ; il faudrait plus d'or à récolter » : 20 → 40, +5 → +10 par rang,
      // +6 → +12 par joueur ; les roches suivent, assez pour `marge` fois l'objectif)
      or: { objectif: 40, objectifParJoueur: 12, objectifParRang: 10, rayonMin: 8, rayonMax: 18, rayonMinFin: 12, rayonMaxFin: 28, petites: 2, parAire: 40, marge: 1.6, solidite: 0.5, vitesseMin: 6, vitesseMax: 14, distanceMin: 120, distanceMax: 420, /** (19, au lieu de 9 — Keko, 03/12 : pris d'un peu plus loin, voir `forage.margeDesObjets`) */ prise: 19, jet: 50, frein: 3, temps: TEMPS_DES_EVENEMENTS },
      // (… BIEN PLUS NOMBREUSES, SUR TOUTE LA CARTE — Keko, 04/12 : « beaucoup trop facile ; augmenter le nombre de capsules
      // qu'on a à ramasser, et les disperser de manière homogène dans la map » : 12 → 30 semées, 8 → 20 à ramasser, +4 et +3
      // par rang. ESTIMÉ (le plus court en allant à la plus proche, sur une arène de 1 000) : 20 sur 30, 55 s de trajet pur à
      // 100 de vitesse ; 29 sur 42 au dernier rang, 66 s — 12 sur la carte en demandaient déjà 35. *Chiffres de moi.*)
      capsules: { nombre: 30, nombreParRang: 4, objectif: 20, objectifParRang: 3, distanceMin: 140, distanceMax: 560, distanceParRang: 60, /** (19, au lieu de 9 — Keko, 03/12) */ prise: 19, temps: TEMPS_DES_EVENEMENTS },
      /**
       * LA COURSE (Keko, 03/12 : « passer dans des anneaux dans un ordre précis, comme une course spatiale — des segments,
       * vu que c'est vu de haut ; on doit en passer 10, avec un indicateur qui indique le prochain ») : `nombre` portes en
       * file, la première à `premier` du vaisseau, chacune à `ecart` de la précédente, le cap de la course tourné au plus de
       * `virage` d'une porte à l'autre (et ramené vers le centre près du bord de l'arène) ; chaque porte est un segment en
       * travers, large de `largeur` au premier rang, `largeurFin` au dernier. Seule la prochaine compte : la traverser,
       * dans un sens ou dans l'autre, la passe. *Chiffres de moi.*
       */
      // (… BIEN PLUS ESPACÉES — Keko, 03/12 : « espacer grandement les étapes, vraiment beaucoup plus » : 125 → 320, la
      // première 90 → 160 ; et reliées par des courbes, voir `courbeDuCircuit` ; puis 320 → 640 — Keko, 03/12 : « double la distance »)
      // (… UNE PORTE DE PLUS PAR RANG — Keko, 04/12 : « rajoute des étapes, en plus de rendre les passages un peu plus étroits » :
      // 10, 11, 12, 13 par circuit, dans le même temps ; puis DEUX — Keko, le même jour : « 10 au début, 16 à la fin, avec un
      // circuit pour chaque joueur » : 10, 12, 14, 16 ; 16 portes à 640, 85 de vitesse moyenne en 120 s)
      // (… PLUS ÉTROITES AU FIL DE LA PARTIE, PUIS PLUS DU TOUT — Keko, 05/12, la course en troisième : « c'est trop dur ; il ne
      // faut pas raccourcir la taille des checkpoints en fonction de la difficulté, on rajoute déjà des checkpoints » :
      // `largeurFin` = `largeur` ; et UNE PORTE DE PLUS PAR RANG, plus deux — Keko, le même jour : 10, 11, 12, 13)
      // (… UN SEUL CIRCUIT, UNE PORTE DE PLUS PAR JOUEUR — Keko, 06/12 : « un circuit par joueur, c'est beaucoup trop difficile ;
      // on continue de rajouter une étape par position dans la run, et une étape par joueur, mais c'est tout » : `parJoueur`)
      anneaux: { nombre: 10, nombreParRang: 1, parJoueur: 1, premier: 160, ecart: 640, virage: 0.9, largeur: 48, largeurFin: 48, temps: TEMPS_DES_EVENEMENTS },
      // (… SES ŒUFS PLUS PRÈS D'ELLE — Keko, 02/12 : « les œufs spawnent trop loin de la couveuse parfois » : semés de 170–560
      // à 120–340)
      couveuse: { distance: 260, /** (62, au lieu de 44 — Keko, 03/12 : « on élargit la zone de la couveuse et sa taille » ; sa taille, `TAILLE_DE_LA_COUVEUSE` dans `page.ts`, du même rapport) (… 95, la zone seule — Keko, 06/12 : « la zone de la couveuse doit être plus large, le combo ralenti + zone recouverte d'ennemis, c'est impossible » ; le corps garde sa taille) */ rayon: 95, oeufs: 5, /** (3 au lieu de 2 — Keko, 04/12 : « 2 œufs de plus par joueur, ça me paraît compliqué ; peut-être 3 ; et augmenter la taille des œufs, en gardant une variation » — voir `tailleParJoueur`) */ oeufsParJoueur: 3, /** (… LEURS TAILLES, +15 % PAR JOUEUR EN PLUS, la variation gardée — plus lourds à traîner. *De moi.*) */ tailleParJoueur: 0.15, oeufsParRang: 1, enPlus: 0, semeMin: 120, semeMax: 340, /** (30, au lieu de 20 — Keko, 03/12) */ prise: 30, corde: 30, cordeEnPlus: 9, raideur: 14, amorti: 2.4, tailleMin: 5, tailleMax: 11, /** (0,11, au lieu de 0,22 : la moitié — Keko, 06/12 : « les œufs ralentissent trop ») */ ralenti: 0.11, temps: TEMPS_DES_EVENEMENTS, repit: 1.5, dispersion: 70 } },
    /**
     * (… LE RAYONNEUR, LE CUIRASSIER, LE GARDIEN ET LA LARVE — Keko, 04/12 ; d'abord le cuirassier, le rayonneur et le bombardier)
     * LES ENNEMIS SPÉCIAUX — ceux qui chargent (le broyeur), le rayonneur, le mortier —, JAMAIS PLUS DE TANT À LA FOIS PAR
     * JOUEUR (Keko, 29/11 : « qu'il n'y ait pas trop d'ennemis spéciaux, pas transformer le champ de bataille en bullet hell ;
     * je ne parle pas des tireurs simples ; cinq ou six à la fois au plus par joueur ») : au-delà, un petit naît à leur place.
     * (… RETIRÉ — Keko, 13/12 : chacun son plafond, voir `invasion.flot`.)
     */
    /**
     * LES INSECTES ÉVITENT LA TEMPÊTE, TOUJOURS (Keko, 21/11 : « quand je meurs, les ennemis se dispersent et vont dans le
     * vortex ; on veut absolument éviter ça ; il faut toujours que les ennemis évitent le vortex ») : à moins de
     * `eviteTempete` de son bord, l'insecte est repoussé vers le centre, d'autant plus qu'il en est près — en chasse comme
     * quand il erre. *De moi.*
     */
    eviteTempete: 90,
    /** EN CHASSE, l'insecte va jusqu'au bord de la tempête : sur cette distance avant lui, il perd la part de sa course qui y entre (Keko, 22/11 — voir `conduireLInsecte`). *De moi.* */
    approcheDuBord: 30,
  },
  /** Le manche, en pixels CSS : son rayon (au bord, la pleine poussée), sa zone morte. */
  manche: { rayon: 56, mort: 0.12 },
  champ: {
    /** La taille d'une case du monde ; une case sur deux environ porte un astéroïde. */
    case: 110,
    densite: 0.55,
    rayonMin: 5,
    rayonMax: 14,
    /** Autour du point de départ, rien : le joueur apprend le manche à vide. */
    vide: 70,
    /**
     * LA GRAINE DU CHAMP (Keko, 11/11 : « l'espace est randomisé ? j'ai l'impression de tomber sur la même map » —
     * « je propose de randomiser à chaque vol pour l'instant, histoire de tester ») : zéro, c'est le champ de toujours ;
     * une autre graine en fait un AUTRE champ, tout aussi déterministe (la page en tire une à chaque décollage — le
     * hasard reste hors de `logic/`, il lui est injecté).
     */
    graine: 0,
  },
  /**
   * LE FORAGE : le laser vise seul ce qui est le plus proche à portée et le creuse à tant de points par seconde ;
   * une roche a `durete × rayon²` points ; éclatée, elle laisse des pépites (tant par unité de rayon) qui viennent
   * au vaisseau le plus proche à portée d'aimant, et comptent une fois à bord.
   */
  forage: { portee: 64, debit: 28, durete: 0.6, pepitesParRayon: 0.45, aimant: 44, vitessePepite: 160, ramassage: 5, /** UN SOIN, UNE PLAQUE, UN AIMANT — qui ne s'aimantent pas — se prennent à tant AU-DELÀ DE LA COQUE (Keko, 23/11 : « parfois je le touche, mais si je suis pas exactement dessus, je le ramasse pas » : 9, au lieu de 3) (16 — Keko, 24/11 : « parfois je les frôle et ça ne les ramasse pas » ; dessinés plus grands, ~17 pixels, ils touchaient la coque à 9 : la moitié d'un objet, plus 8 de tolérance). */ /** (26 — Keko, 03/12 : « il faut vraiment passer pile poil au-dessus, c'est chiant » : d'un peu plus loin, sans aimant) */ margeDesObjets: 26, /** Une pépite aimantée par le joueur : de combien sa vitesse monte chaque seconde (voir « une pépite aimantée »). */ accelerationAimantee: 400 },
  /**
   * LA BOMBE, la première CAPACITÉ ACTIVE (Keko, 12/11 : « une action un peu puissante, soumise à un nombre de charges
   * par vol ») — une capacité d'ESSAI, pour juger le geste : tant de charges par vol ; lancée, elle file à tant d'unités
   * par seconde (plus la moitié de l'élan du vaisseau), vit tant de secondes, et ÉCLATE au bout ou au premier contact
   * d'une roche ou d'un rival : toute roche à tant d'unités de sa surface éclate (ses pépites restent), tout rival dans
   * ce rayon prend tant de dégâts. Elle ne blesse pas le joueur.
   */
  // (ELLE VA PLUS OU MOINS LOIN selon la force du geste — Keko : « envoyer la bombe plus ou moins loin en fonction du
  // niveau dans lequel le joueur pousse le joystick » : de `pres` à 1 fois sa portée, `tape` sans glissement)
  bombe: { charges: 3, vitesse: 170, vie: 0.6, rayon: 44, degats: 80, pres: 0.25, tape: 0.5 },
  /**
   * L'ENNEMI : il apparaît à tant de secondes puis tant après sa mort, à tant d'unités (hors de l'écran le plus haut, 180
   * sur 480, avance de caméra comprise : à 200, Keko le voyait « apparaître de nulle part ») ; il a tant de points (le laser
   * du joueur les creuse comme une roche), pousse et va moins vite que le joueur ; il cherche une roche à tant de LUI, parmi celles à tant du joueur (il RÔDE : il mine là où il est, mais
   * sans s'éloigner — Keko, 09/11 : « je trouve l'ennemi trop présent » : il venait miner exprès dans le coin du joueur, à
   * 150, et ne le lâchait plus ; sans laisse du tout, de roche en roche il était à 570 au bout de 25 s, perdu) ; il
   * voit le joueur à tant, se tient à tant de lui, et tire toutes les tant de secondes des traits à tant d'unités par
   * seconde qui vivent tant ; UNE EXTRACTION EN COURS, il la voit de plus loin (`accourt`) et vient (les dix secondes
   * à quai doivent être une menace, pas une formalité) ; un trait enlève un point de coque. CHARGÉ de tant de pépites,
   * IL FUIT au lieu de chasser (Keko, 09/11 : « les vaisseaux ennemis avec beaucoup de ressources fuient le joueur, avec
   * peu le poursuivent ») : plein gaz à l'opposé dès qu'il voit le joueur, jusqu'à tant (hors écran, sinon il oscillait
   * au bord de sa vue), sans tirer — il va moins vite, on peut le rattraper, et abattu il rend tout ce qu'il porte. SON LASER NE SERT QU'À MINER (Keko, 08/11 : essayé
   * en arme à portée de forage, les deux rayons se superposaient en face à face — « on va juste empêcher l'ennemi
   * d'utiliser le laser de manière offensive »). Abattu, il rend son butin plus tant de pépites.
   */
  /**
   * L'ARÈNE ET SA TEMPÊTE (le jeu du vortex — Keko, 20/11 : « on va partir sur une arène circulaire ; pour marquer
   * visuellement le contour, une tempête circulaire tout autour de la zone, dans laquelle des particules et des
   * astéroïdes tournent assez vite ; si le joueur va dans la zone de la tempête, il risque de se faire frapper par les
   * astéroïdes, et de toute façon il subit des dégâts sur la durée à cause de l'énergie ») : éteinte hors du vortex. Le
   * jeu se tient dans un cercle de `rayon` autour du centre du monde ; au-delà, sur `largeur`, LA TEMPÊTE : le vaisseau
   * y perd `dps` unités de vie par seconde (DROIT AU BLINDAGE depuis le 21/11 — voir `blesserParLaTempete` ; déphasé,
   * rien ne le touche, comme ailleurs), et `roches`
   * roches de `rocheMin` à `rocheMax` y tournent autour du centre, à `vitesse` le long du cercle — une roche qui le
   * heurte lui coûte `choc` unités de vie et l'emporte. Au bord extérieur, rien ne passe : le vaisseau et les insectes y
   * sont retenus. Les insectes ne naissent et ne reviennent que dans l'arène, à `marge` de la tempête. *Les chiffres
   * sont de moi.*
   */
  // (… ET ELLE RETIENT CE QUI S'Y ENFONCE — Keko, 21/11 : « quand les vaisseaux vont dans le vortex, qu'ils soient de plus
  // en plus ralentis du moment qu'ils vont vers l'extérieur, pour empêcher de sortir de l'autre côté » : dans la tempête,
  // la vitesse VERS L'EXTÉRIEUR est plafonnée à `vitesseMax` fois la part qui reste devant lui de la `retenue` de la
  // tempête (ses six dixièmes) — rien au-delà : on s'arrête en douceur dans la tempête, loin de son bord, au milieu de
  // ses roches ; tourner et revenir vers l'arène restent libres)
  /**
   * L'ÉQUIPAGE (à plusieurs dans un même monde — voir `avancerLEquipage`) : deux vaisseaux ne s'éloignent pas de plus de
   * `laisse` l'un de l'autre — ils restent ensemble à l'écran, la caméra entre eux. *De moi.*
   */
  equipage: { laisse: 220 },
  arene: { active: false as boolean, rayon: 1000, largeur: 220, dps: 0.6, roches: 110, rocheMin: 7, rocheMax: 24, vitesse: 150, choc: 2, marge: 30, retenue: 0.6 },
  /**
   * LES ASTÉROÏDES QUI DÉRIVENT (le jeu du vortex — Keko, 20/11 : « un système d'astéroïdes un peu comme avant : chaque
   * astéroïde lâche des pépites, les mêmes que les ennemis ; mais ils dérivent : de temps en temps on fait passer des
   * astéroïdes qui avancent plus ou moins lentement — certains vite, d'autres plus lentement, ce qui peut aussi
   * représenter un danger de collision ; si le joueur les détruit, il récupère un nombre important de pépites — le ratio
   * est meilleur que sur les ennemis ; en revanche, on cible en priorité les ennemis : pour détruire un astéroïde, il faut
   * être loin des ennemis, sans ennemi à portée, ou utiliser le verrouillage ») : éteints hors du vortex. Toutes les
   * `tousMin` à `tousMax` secondes (le premier à `premier`), `max` à la fois au plus, une roche de `rayonMin` à `rayonMax`
   * naît sur un cercle à `marge` au-delà de celui des insectes et TRAVERSE LE CHAMP en ligne droite, vers un point tiré à
   * moins de `visee` du portail, à `vitesseMin`–`vitesseMax` ; elle quitte le monde une fois repassée à `marge` au-delà.
   * C'EST UN ENNEMI D'UN GENRE À PART (`Ennemi.asteroide`) : toutes les armes la frappent, elle ne mord ni ne marche au
   * portail, et LES ARMES NE LA VOIENT PAS tant qu'un insecte est à portée du vaisseau (voir `rochesMasquees`), sauf
   * verrouillée. Elle a `pvA10` points à 10 de rayon, à la puissance `exposant` du rayon (un rayon tiré de 8 à 46, voir `tailles` —
   * Keko, 20/11 : « varie davantage la taille des astéroïdes, ils sont trop petits et tous d'une taille trop similaire » ;
   * c'était 6 à 13, et 5 × rayon² : une grosse roche aurait demandé une minute) ; détruite, elle lâche `pepitesParPv` pépite par point de vie (un
   * insecte, une pour 120) ; elle heurte le vaisseau de `choc` unités de vie. *Les chiffres sont de moi, à rejuger.*
   */
  derive: { active: false as boolean, /** Ce que garde un choc entre deux roches qui dérivent (voir `heurterLesDerives`). */ rebond: 0.6, premier: 12, tousMin: 8, tousMax: 16, max: 3, marge: 60, visee: 200, rayonMin: 8, rayonMax: 46, vitesseMin: 10, vitesseMax: 42, pvA10: 500, exposant: 2, pepitesParPv: 1 / 60, choc: 2, /** Ce qu'un tir ennemi ôte à une roche, par morsure qu'il vaut (voir les traits plus bas — Keko, 29/11). */ tirEnnemi: 60,
    /**
     * LES TAILLES (Keko, 21/11 : « rendre les gros astéroïdes un peu plus rares ; on en fait vraiment de toutes les
     * tailles ; plus on avance dans la partie, plus les gros deviennent un peu plus fréquents, mais pas tout le temps ;
     * les gros vraiment durs à détruire et qui donnent vraiment beaucoup de pépites ; le plus gros, encore plus gros ») :
     * une GÉANTE (de `geante` à `rayonMax`) — AUCUNE AVANT `apres` secondes de vol (Keko, 21/11, au test des géantes :
     * « le test est très bon, on valide ; remets les astéroïdes de taille normale ; les géants ne doivent apparaître que
     * tard dans la partie ») — naît ensuite à `partDebut`, cette part montant jusqu'à `partFin` en `montee` secondes ;
     * sinon une roche COURANTE, de `rayonMin` à `courante`, toutes tailles (u^k) — LES PETITES DOMINENT AU DÉPART (Keko,
     * 21/11 : « trop de gros astéroïdes dès le départ ») : k passe de `kDebut` à `k` en `montee` secondes (une roche de
     * plus de 24 : 14 % au départ, 27 % ensuite — c'était 27 % dès le départ). Et les points à la puissance 2
     * du rayon (1,5 avant), le butin suivant : la plus grosse, 46 de rayon (34 avant), 10 580 points et 176 d'expérience
     * (3 135 et 52 pour celle de 34 avant). *Les chiffres sont de moi.*
     */
    // (… ET LES GROSSES COURANTES, PEU À PEU — Keko, 03/12 : « tout en début de partie, un énorme astéroïde flottant a été
    // détruit et j'ai pris 8 niveaux d'affilée ; les gros ne devraient apparaître que plus tard » : une courante de 32 rend
    // 85 d'expérience, huit niveaux au départ ; leur plus grande taille monte de `couranteDebut` (16, 21 d'expérience) à
    // `courante` en `montee` secondes)
    tailles: { courante: 32, couranteDebut: 16, geante: 36, kDebut: 2.6, k: 1.3, montee: 420, apres: 480, partDebut: 0.03, partFin: 0.1 },
    /**
     * LA ROCHE VIOLETTE (Keko, 02/12 — voir `invasion.superCristal`) : une pierre d'obsidienne violacée, sertie UNIQUEMENT
     * de super cristaux, qu'elle lâche tous, sans cristal vert. Rare : aucune avant `apres` secondes, puis une roche sur
     * `1 / part` (« rare, après 5 min », choisi parmi trois). DE DEUX SORTES (Keko, 02/12 : « plutôt qu'une grosse, qui
     * nous forcerait à faire plus de pépites violettes ; quelque chose de rare, relativement rapide, un peu plus solide ») :
     * LA PETITE (`petite`), la plupart, rapide — difficile à attraper — et un peu plus solide qu'une verte de sa taille ;
     * LA GROSSE (`grosse`, une sur `1 / partGrosse`), plus riche, bien plus solide, et toujours plus rapide qu'une roche
     * courante (`vitesseMax`). Chacune : son rayon, ses cristaux (de `cristauxMin` à `cristauxMax` selon le rayon), sa
     * vitesse, et `solidite` fois la vie d'une verte de sa taille. *Les chiffres sont de moi.*
     * UN OBJET DE FIN DE PARTIE (Keko, 02/12 : « que la rentabilité s'inverse : les petits moins rentables que les gros,
     * plus rares, plus difficiles à détruire ; des PV au moins deux fois ceux des vertes ; pas de violets avant 10 minutes,
     * les petits à 10, les gros à 15 ; un petit boost d'XP ») : chacune naît après SES `apres` secondes, et SES CRISTAUX SE
     * COMPTENT PAR SA VIE — `rentabilite` fois l'expérience qu'une verte rend par point de vie (`pepitesParPv`), en super
     * cristaux, un au moins (`cristauxDeLaViolette`) : la petite ×1,3 environ, la grosse ×2.
     */
    violette: { part: 0.04, partGrosse: 0.3,
      petite: { apres: 600, rayonMin: 11, rayonMax: 15, rentabilite: 1.5, vitesseMin: 70, vitesseMax: 95, solidite: 2 },
      grosse: { apres: 900, rayonMin: 22, rayonMax: 30, rentabilite: 2, vitesseMin: 50, vitesseMax: 65, solidite: 2.5 } } },
    // (LES ROCHES NE FONT PLUS TOMBER DE PLAQUES — Keko, 23/11 : ce sont les insectes, voir `invasion.plaque` ; elles en
    // donnaient de 1 % pour la plus petite à 5 % pour la plus grosse)
  ennemi: { apparait: 10, revient: 5, distance: 320, pv: 36, poussee: 120, vitesseMax: 85, rotation: 5, rayon: 4, cherche: 260, rode: 450, voit: 130, accourt: 420, tient: 80, fuit: 10, lache: 260, cadence: 1.8, vitesseTir: 130, dispersion: 0.16, vieTir: 2, butinRendu: 3,
    /**
     * LE RIVAL PEUT PORTER DE VRAIES ARMES (Keko, 14/11 : « deux canons, le reste en mitraillette, et deux missiles dans
     * ses slots lourds ») : celles du joueur — chacune tire à SA cadence, à sa portée (bornée par ce que le rival voit),
     * avec ses obus ; les missiles tournent vers le joueur. Vide : le tir unique d'avant (`cadence`, `vitesseTir`).
     * `partDesDegats` : ce qu'un point de dégât d'arme enlève au blindage du joueur — les armes sont réglées contre les
     * 36 points du rival, le joueur en a cinq : un obus de canon (6) lui enlève un point.
     */
    armes: [] as Arme[],
    partDesDegats: 1 / 6,
    /** Un missile du rival tourne vers le joueur à tant de rad/s (moins que ceux du joueur : il s'esquive). */
    guidage: 2.2,
  },
} as const
/** La configuration, les nombres élargis : une page peut en passer une variante (`&ennemi` fait naître l'ennemi tout de suite). */
type Large<T> = { [K in keyof T]: T[K] extends number ? number : T[K] extends object ? Large<T[K]> : T[K] }
export type ConfigVaisseau = Large<typeof VAISSEAU>
/** UNE MAÎTRISE DE L'ARBRE DU HANGAR est-elle acquise ? (voir `ConfigVaisseau.maitrises`, `logic/vaisseau/arbre.ts`) */
export const maitrise = (c: ConfigVaisseau, id: string): boolean => c.maitrises.includes(id)
/** Le manche du vaisseau dans la langue du survivor (sa vitesse et sa réponse n'y servent pas). */
export const MANCHE: ConfigSurvivor = { vitesse: 0, reponse: 0, manche: VAISSEAU.manche }

/** Une arme du joueur : sa cadence, ce que fait un coup, sa portée, la vitesse et la vie de ses obus, leur dispersion ; guidée, l'obus tourne vers le rival. */
export type Arme = {
  id: string
  /** LE CRITIQUE PROPRE À L'ARME (Keko, 22/11 : « le critique de chaque arme propre à l'arme ») : des points de chance et de facteur, ajoutés à ceux du vaisseau — voir `chanceDeCritique`. */
  critique?: number
  critiques?: number
  cadence: number
  degats: number
  portee: number
  vitesse: number
  vie: number
  dispersion: number
  guide: boolean
  /** La place où elle est montée (0 : l'aile gauche, 1 : la droite), posée par le hangar. */
  place?: number
  /**
   * SA BOUCHE, en unités du vaisseau (x vers le nez, y vers la droite), posée par le rendu qui la dessine : ses obus
   * en partent (Keko, 12/11 : « que les projectiles des armes partent de l'endroit réel où se trouve la pièce »). Sans
   * elle, ils partent du bord du vaisseau, vers la cible.
   */
  bouche?: Vecteur
  /**
   * UN LANCE-FLAMMES (la Salamandre, Keko, 15/11 : « un vaisseau en mode lance-flammes qui arrose à courte portée avec
   * des dégâts importants ») : pas d'obus — UN CÔNE CONTINU devant la bouche, de demi-angle `cone`, jusqu'à `portee` ;
   * tout ce qui s'y trouve perd `degats` PAR SECONDE, et BRÛLE ENCORE `brulure` secondes à `dpsBrulure` par seconde.
   * Il crache dès qu'un ennemi est dans le cône.
   */
  // (`jet` : LE CHALUMEAU — Keko, 05/12 : « lorsqu'on n'a qu'une seule cible, la flamme se resserre en un jet ; quand 2
  // cibles ou plus viennent à portée, l'attaque s'élargit — la puissance contre un boss quand il est seul, sans perdre
  // l'effet de zone, sa signature » : tant qu'il n'y a pas plus d'un insecte à la portée du jet — les roches ne comptent
  // pas —, le demi-angle est `cone` fois le sien, la portée `portee` fois, les dégâts `degats` fois ; voir `Monde.jet`)
  // (`chemin` : LA COMÈTE — Keko, 05/12 : « laisser un chemin de feu sur notre passage » : tous les `pas` parcourus, une
  // flaque de feu sous le vaisseau, de `rayon`, `duree` secondes, `dps` par seconde à ce qui y passe, qui brûle — l'état
  // de toutes les armes, voir `brulerLesFlaques` ; qu'il crache ou non)
  // (`fournaise` : LA FOURNAISE — Keko, 05/12 : « la carte qui augmente la flamme pendant qu'elle continue de tirer ;
  // changer la teinte progressivement vers le bleu, en flamme super chaude » : à cracher sans s'arrêter, la flamme chauffe
  // de 0 à 1 en `duree` secondes — son demi-angle grandit jusqu'à 1 + `largeur` fois, ses dégâts jusqu'à 1 + `degats` fois ;
  // `repit` secondes sans cracher, elle retombe à froid. L'état est `Monde.chauffe`, le dessin la bleuit)
  // (`calcination` : LA CALCINATION, SA VARIATION SUR COUP CRITIQUE — Keko, 05/12 : « les coups critiques infligent des
  // dégâts bonus sur la durée, 100 % des dégâts sur 6 s, qui s'ajoutent à la brûlure, comme une sur-brûlure ; plusieurs
  // critiques se cumulent » : chaque critique de la flamme pose sur l'insecte `part` fois ses dégâts, rendus en `duree`
  // secondes — `Ennemi.calcinations`, voir `calcinerLEnnemi` ; indépendante de l'état de feu)
  flamme?: { cone: number; brulure: number; dpsBrulure: number; /** UNE SEULE CIBLE : la plus proche dans le cône (le chalumeau). */ seul?: boolean; jet?: { cone: number; portee: number; facteur: number }; chemin?: { pas: number; /** Le rayon de ses flaques — une zone, que « Zone / portée » élargit, dégressive (Keko, 06/12). */ rayon: number; duree: number; dps: number }; fournaise?: { duree: number; evasement: number; gain: number; repit: number }; calcination?: { part: number; duree: number }; /** LA DÉFERLANTE : toutes les `tous` s de tir, une vague de feu en cône part de la buse et court jusqu'à `portee` × la portée de l'arme, à `vitesse` ; tout ce qu'elle passe perd `part` × ses dégâts et s'enflamme (voir `menerLesDeferlantes`). */ deferlante?: { tous: number; portee: number; vitesse: number; part: number }; /** LA FONTE : tant qu'il est dans la flamme, un ennemi perd `bonus` de plus de toutes les sources (voir `majorerParLAcide`). */ fonte?: { bonus: number }; /** LES FEUX FOLLETS : toutes les `tous` s, `nombre` petites flammes partent vers les ennemis les plus proches à `portee` × la portée de l'arme, et les frappent de `part` × ses dégâts en les enflammant (voir `menerLesFollets`). */ follets?: { tous: number; nombre: number; portee: number; vitesse: number; part: number; vie: number } }
  /**
   * UN DRONE (la Sentinelle, Keko, 15/11 : « entourée de petits drones qui attaquent indépendamment » ; puis « qu'ils
   * partent eux-mêmes de leur position pour voler autour de l'ennemi et l'attaquer, et qu'ils reviennent sur le
   * vaisseau une fois l'ennemi mort ») : l'arme n'est pas sur le vaisseau, c'est un petit engin (`Monde.drones`, mené
   * par `menerLesDrones`). Au repos, il tient SA PLACE sur une orbite autour du vaisseau — à `rayon`, à `vitesse`
   * rad/s, partie de `phase` ; un ennemi à moins de `laisse` du vaisseau, il PART : il vole jusqu'à lui (à `vol` au
   * plus, en tournant de `braquage`) et lui TOURNE AUTOUR à `autour`, `tour` rad/s, en tirant de là à sa cadence ;
   * l'ennemi mort ou trop loin, il en prend un autre, ou il revient à sa place.
   */
  // (… OU EN FORMATION — l'Escorte de l'Empire, Keko, 23/11 : « au lieu de tourner autour du chasseur, qu'elle vole à ses
  // côtés et suive son orientation quand il n'y a pas d'ennemis » : `formation`, sa place au repos dans le repère du
  // vaisseau — x vers le nez, y vers la droite —, qui tourne avec lui ; l'orbite ne sert plus)
  // (… ET DES AILIERS QUI NE LE QUITTENT PAS — Keko, 23/11, pour la distinguer des drones de la Sentinelle : « on essaie »
  // l'escorte qui reste toujours en formation, pivote vers sa cible et tire de plus loin, sans partir chasser : `ailier`
  // — il tient sa place même en combat ; sa cible est un insecte à SA portée de tir, mesurée de lui)
  // (… SAUF EN CHASSE — la variation « Chasse » de l'Escorte, Keko, 25/11 : « au lieu de rester proche du vaisseau, ils
  // partent en chasse ; la cible verrouillée s'il en existe une ; sinon, ils tirent en tournant autour de la cible la plus
  // prioritaire, un mini-boss, un boss ou un gros ennemi » : `chasse` — plus d'ailier, tous les drones vont au même
  // insecte à `laisse` du vaisseau (160) : le verrouillé, sinon le plus fort — boss, mini-boss, cuirassier, cornu,
  // moucheron, roche ; à rang égal, ils gardent le leur, sinon le plus proche du vaisseau —, et lui tournent autour ;
  // LE VERROUILLÉ, ILS LE SUIVENT À TOUTE DISTANCE, la laisse ne vaut que pour la proie qu'ils choisissent — Keko, 25/11 :
  // « même si on s'en va très loin, les chasseurs ne la lâchent jamais »)
  orbite?: { rayon: number; vitesse: number; phase: number; laisse?: number; vol?: number; braquage?: number; autour?: number; tour?: number; formation?: Vecteur; ailier?: boolean; chasse?: boolean }
  /**
   * DES TOURELLES POSÉES (l'Ingénieur, Keko, 15/11 : « quelque chose de mécanique, carré, qui pose des petites tours sur
   * son passage ») : l'arme n'est pas sur le vaisseau, il la POSE dans le monde (`Monde.tourelles`, `menerLesTourelles`)
   * — une tourelle toutes les `tous` secondes au plus, là où il passe, à `ecart` au moins de la plus proche (immobile, il
   * n'en pose pas d'autre) ; `max` à la fois (la plus vieille saute), chacune vit `duree` secondes. Une tourelle pivote
   * (`pivot` rad/s) vers l'ennemi le plus proche à sa portée — le verrouillé d'abord — et tire à la cadence de l'arme.
   */
  pose?: { tous: number; ecart: number; /** Combien à la fois, au plus (plus de plafond aux Tourelles de l'Ingénieur — Keko, 07/12 : « la limite devient une limite due à la cadence » : leur durée ÷ leur délai de pose). */ max?: number; duree: number; pivot: number; /** (LANCÉE — Keko, 15/11) : à quelle distance, et en combien de temps de vol. */ jet: number; vol: number
    /** LA COORDINATION, SA VARIATION SUR COUP CRITIQUE (Keko, 07/12 : « dès qu'une tour critique, toutes les autres tourelles à portée tirent sur le même ennemi, une balle ») : voir `coordonner`. */
    /** (… À `part` DES DÉGÂTS — Keko, 10/12 : « diminuer en pourcentage les dégâts des balles provoquées par l'effet des critiques… une balle égale à 50 % des dégâts » : avec 25 % de critique et le canon lourd du Bastion, elle doublait les Tourelles) */
    coordination?: { part: number }
    /** LE BASTION, SA CARTE CONTRE LES BOSS (Keko, 07/12 : « il faut que visuellement la tour soit différente aussi ») : une tourelle lancée sur `chaque` est un canon lourd — `lenteur` fois moins vite, `facteur` fois plus fort — qui vise l'ennemi le plus résistant à sa portée, le verrouillé d'abord. */
    bastion?: { chaque: number; facteur: number; lenteur: number; /** Ses explosions (Shrapnel, Autodestruction) ont un rayon `ampleur` fois plus grand (Keko, 07/12 : « un petit peu plus grosse qu'une tourelle de base »). */ ampleur: number }
    /** LES PROPULSEURS (Keko, 07/12 : « très bonne idée » ; d'abord « Chenilles ») : sans ennemi à sa portée, une tourelle file à `vitesse` vers l'insecte le plus proche à `vue`. */
    propulseurs?: { vitesse: number; vue: number }
    /** L'AUTODESTRUCTION (Keko, 07/12) : à la fin de sa vie, une tourelle explose sur `rayon`, `part` fois ses dégâts ; AVEC LES PROPULSEURS (« les tourelles se déplacent pour exploser sur un ennemi » — « elles attendent la fin de leur durée », Keko, 07/12), en fin de vie elle CHARGE l'insecte le plus proche à sa vue, trois fois plus vite, et explose à son contact (ou au bout de 3 s, ou s'il n'y a personne, là où elle est). */
    autodestruction?: { part: number; rayon: number }
    /** LA FUSILLADE (Keko, 07/12 : à la place de l'Autodestruction) : toutes les `tous` s, le tir d'une tourelle est une salve de `nombre` balles en éventail, sur `ouverture` radians. */
    barrage?: { tous: number; nombre: number; ouverture: number }
  }
  /**
   * UNE EXPLOSION (les mini-missiles du chasseur, Keko, 15/11 : « quand le missile touche l'ennemi, il explose et peut
   * toucher les ennemis aux alentours — un côté zone d'effet qu'aucun autre projectile n'a ») : à l'impact — ou au bout
   * de sa course —, tout autre ennemi à moins de `rayon` perd `degats`.
   */
  // (… LES MÊMES DÉGÂTS DANS TOUTE LA ZONE — Keko, 20/11 : « ne sépare pas les dégâts du missile et les dégâts de zone ;
  // les mêmes dégâts dans toute la zone, peu importe que l'ennemi soit touché directement ou par la zone » : plus de
  // `degats` à elle, ce sont ceux de l'arme)
  // (… OU UNE PART DE SES DÉGÂTS — la carte « Impulsion » du canon laser, Keko, 23/11 : « une petite zone de dégâts autour des
  // cibles du laser ; la zone inflige un pourcentage des dégâts du projectile ou de la concentration totale du laser » :
  // `part`, ce que la zone inflige des dégâts du tir — tout, sans elle)
  zone?: { rayon: number; part?: number }
  /**
   * DU NAPALM (la Salamandre, Keko, 15/11) : le tir est une boule de gel LANCÉE EN CLOCHE vers la cible — elle passe
   * au-dessus des insectes et retombe là où la cible sera — et y laisse UNE FLAQUE DE FEU (`Monde.flaques`) de `rayon`,
   * `duree` secondes : tout insecte dedans perd `dps` par seconde, et brûle encore `brulure` s à `dpsBrulure` en sortant.
   */
  napalm?: {
    rayon: number
    duree: number
    dps: number
    brulure: number
    dpsBrulure: number
    /** LE GALET (Keko, 07/12 : « le napalm rebondit 2 fois en ligne droite ») : à terre, la boule repart `nombre` fois droit devant, à `distance`, en `duree` s chaque bond, et laisse une flaque à chaque contact. */
    rebonds?: { nombre: number; distance: number; duree: number }
    /** LES ÉCLABOUSSURES (Keko, 07/12 : « chaque flaque lance 3 gouttes autour, qui bondissent vers les ennemis — dégâts et brûlure ; elles partent de 3 points différents de la flaque et peuvent cibler un même ennemi ») : à sa naissance, chaque flaque lance `nombre` gouttes de son bord, chacune sur l'ennemi le plus proche d'elle à `portee` — hors de la flaque, où l'on brûle déjà —, en `duree` s ; `part` du dps de la flaque, en un coup (voir `menerLesGouttes`). */
    gouttes?: { nombre: number; part: number; portee: number; duree: number }
    /** L'ÉRUPTION (Keko, 07/12 : « à la fin de la durée de la flaque, une colonne de flamme jaillit » ; puis « lance-la pile au moment de l'atterrissage de la boule : à la fin, ça ne touche quasiment jamais ») : quand la boule touche le sol, une colonne de feu jaillit de sa flaque et frappe une fois ce qui est dessus — `part` fois son dps, critique possible, et la brûlure. */
    eruption?: { part: number }
    /** LE VOLCAN (Keko, 07/12 : « à la fin de la flaque, un genre de petite éruption volcanique qui fait une onde de choc qui se déploie plus loin que la flaque ; même à la fin, ça touchera, vu que c'est une zone ; et ça enflamme ») : quand elle s'éteint, une onde de choc part de son centre jusqu'à `portee` fois son rayon en `duree` s — l'onde de l'obusier, `Monde.ondes` —, `part` fois son dps à chaque ennemi qu'elle atteint, critique possible, et la brûlure. */
    volcan?: { portee: number; duree: number; part: number }
    /** LA TORCHE, SA VARIATION SUR COUP CRITIQUE (Keko, 07/12 : « ok pour Torche ») : un ennemi frappé d'un critique du napalm — flaque, goutte, Éruption, onde du Volcan — s'embrase `duree` s et sème derrière lui, tous les `pas` de son chemin, une petite flaque (`part` du rayon) de `vie` s ; ces flaques tirent leurs critiques mais n'en rallument pas (voir `allumerUneTorche`, `menerLesTorches`). */
    torche?: { duree: number; pas: number; part: number; vie: number }
    /** LA FOURNAISE (Keko, 07/12 : « sur les flaques, les ennemis subissent des dégâts de brûlure fortement augmentés ») : tant qu'un ennemi est sur une flaque de napalm, sa brûlure — d'où qu'elle vienne — fait `facteur` fois ses dégâts (voir `Ennemi.surNapalmA`, `brulerLEnnemi`). */
    fournaise?: { facteur: number }
  }
  /**
   * TIRÉ EN CLOCHE (l'Obusier de l'Empire, Keko, 23/11 : « que l'obus soit tiré en cloche pour le distinguer un peu des
   * missiles ») : comme la boule de napalm, l'obus vole juste le temps d'atteindre la cible — là où elle sera —, passe
   * au-dessus de tout en vol, et n'explose (sa `zone`) qu'en retombant.
   */
  // (… ET LENTEMENT — Keko, 23/11 : « l'obus est toujours trop rapide à toucher sa cible ; je veux vraiment une cloche
  // assez lente » : son vol dure `vol` secondes DE PLUS que la distance à la `vitesse` de l'arme — même tout près, il
  // prend son temps — ; sa vitesse au sol en découle, pour retomber pile là où sera la cible)
  cloche?: { vol: number }
  /**
   * EN GRAPPE (la Fragmentation de l'Obusier, Keko, 24/11 : « l'obus lâche 3 autres mini-obus quand il est en haut de sa
   * cloche, qui font le même effet mais réduit ») : au sommet de sa course, un obus en cloche lâche `nombre` mini-obus qui
   * retombent en même temps que lui, en triangle autour de son point de chute, à `ecart` fois son rayon de zone ; chacun
   * explose à `zone` fois son rayon pour `part` de ses dégâts, avec ses autres effets (« autour de l'impact », « 40 %
   * des dégâts, la moitié de la zone » : Keko).
   */
  grappe?: { nombre: number; part: number; zone: number; ecart: number }
  /**
   * LA RÉPLIQUE (la variation sur coup critique de l'Obusier, Keko, 24/11) : chaque insecte qu'une explosion de l'arme
   * frappe d'un coup critique déclenche une petite explosion autour de lui — `rayon`, `part` des dégâts de la zone —, qui
   * tire ses propres critiques mais n'en déclenche pas d'autre (« rayon 15, 30 % » : Keko). D'abord toute l'explosion
   * qui se répétait 0,4 s plus tard dès qu'un seul insecte y prenait un critique : Keko, « il y a de grandes chances que si
   * beaucoup d'ennemis sont touchés, au moins un provoque un critique ; des répliques quasiment permanentes » — à 20 % de
   * critique, huit insectes dans la zone la répétaient 83 fois sur 100.
   */
  replique?: { rayon: number; part: number }
  /**
   * LA TRIANGULATION (l'Obusier, Keko, 24/11 : « l'obus frappe toujours dans la zone qui comporte le plus grand nombre
   * d'ennemis ») : au lieu du plus proche, il vise l'insecte à portée qui a le plus d'insectes dans un rayon de sa zone
   * autour de lui — le plus proche, à égalité —, et tombe au CENTRE de ce groupe ; le verrou n'y change rien (« toujours »).
   */
  triangulation?: boolean
  /**
   * L'IMPLOSION (l'Obusier, Keko, 07/12 : « ok pour Implosion », à la place de la Triangulation — elle faisait ce que fait le
   * verrou) : les `duree` dernières secondes de sa cloche, l'obus aspire vers son point de chute les ennemis à `etendue`
   * fois sa zone, RABATTUS DANS LA ZONE, PAS AU CENTRE (Keko, 07/12 : « là, ils sont attirés pile au centre ; les rabattre
   * un peu vers la zone ») : ceux plus loin que `part` fois la zone y arrivent quand il explose, les autres ne bougent
   * pas ; un ennemi une fois par seconde
   * au plus, jamais un grand ni une roche (contre le contrôle à la cadence). `etendue` est un facteur : la zone, agrandie,
   * l'agrandit.
   */
  implosion?: { duree: number; etendue: number; part: number }
  /**
   * L'ÉPICENTRE (l'Obusier, Keko, 24/11 : « une variation orientée pour les cibles uniques : pile poil au milieu de
   * l'explosion, les dégâts sont beaucoup plus importants ») : tout insecte à `rayon` du centre de l'explosion — bord à
   * bord — prend `facteur` fois ses dégâts ; le reste de la zone, les mêmes (« cœur de 10, ×3 », le nom : Keko).
   */
  epicentre?: { rayon: number; facteur: number }
  /**
   * L'ONDE DE CHOC (l'Obusier, Keko, 24/11 : « l'explosion de l'obus libère une onde de choc qui se déplace sur une
   * distance beaucoup plus grande, en faisant un petit peu moins mal qu'une vraie explosion d'obus ») : à chaque
   * explosion, un anneau part de son centre et s'étend jusqu'à `portee` fois le rayon de la zone en `duree` secondes ;
   * chaque insecte qu'il traverse prend `part` des dégâts de la zone, une fois, avec l'élément du tir — ses critiques ne
   * déclenchent pas la Réplique ; les mini-obus de la grappe n'en lâchent pas (« jusqu'à 120 — trois fois 40 —, 30 %,
   * en 0,5 s, son élément seulement » : Keko ; puis en 1 s : « il va trop vite »). L'état est `Monde.ondes`.
   */
  onde?: { portee: number; part: number; duree: number }
  /**
   * À RETARDEMENT (le Lance-grenades de l'Empire, Keko, 23/11 : « l'idée du compte à rebours me plaît beaucoup : trois
   * petites grenades, qui clignotent en rouge pour indiquer le timer, et leur clignotement s'intensifie jusqu'à
   * exploser » — sans rebond : « on est dans l'espace ; seul l'hypercube peut rebondir sur l'espace-temps ») : le tir ne
   * touche rien en vol ; lancé juste assez vite pour, freiné de `frein` par seconde, S'ARRÊTER là où sera sa cible au
   * bout de `duree` secondes, il y explose (sa `zone`). Le feu et le gel de ses cartes prennent toute la zone.
   */
  minuterie?: { duree: number; frein: number }
  /**
   * TÉLÉGUIDÉES (le Lance-grenades, Keko, 24/11 : « les grenades se déplacent et fondent sur les ennemis ») : dès son
   * lancer, une grenade à retardement file vers l'insecte le plus proche d'elle, à sa vitesse qui freine, jamais sous
   * `vitesse` ; elle EXPLOSE AU CONTACT — ou au bout de sa minuterie si elle n'en a rattrapé aucun (« au contact », 60 :
   * Keko ; d'abord la chasse ne commençait qu'une fois freinée à `vitesse` : elle ne rattrapait pas un insecte parti à 45).
   */
  teleguidage?: { vitesse: number }
  /**
   * LES MINES (le Lance-grenades, Keko, 01/12 : à la place de la Fragmentation) : au bout de sa minuterie, la grenade
   * S'ARME au lieu d'exploser — ses dégâts et ceux de sa zone ×`bonus` — et reste `duree` secondes (« Cadence / durée »
   * l'allonge, voir `POSEES`) ; elle explose dès qu'un insecte entre dans sa zone, ou au bout de sa durée. TÉLÉGUIDÉE
   * (`teleguidage`), une mine reste sur place tant qu'aucun insecte n'est à `VUE_DE_LA_MINE` fois sa zone ; dès qu'il y
   * en a un, elle le suit. Avec le CHAPELET, la ligne part vers l'insecte qui l'a déclenchée. Avant de s'armer, la grenade
   * est une grenade : téléguidée, elle explose au contact sans le bonus.
   */
  amorce?: { duree: number; bonus: number }
  /**
   * L'ÉTOURDISSEMENT (la variation sur coup critique du Lance-grenades, Keko, 24/11 : « les ennemis qui subissent des
   * dégâts critiques des grenades sont étourdis pendant X secondes » ; « l'étourdissement ne peut venir que de l'explosion
   * initiale, pas des fragments de Fragmentation ») : tout insecte que l'explosion frappe d'un critique est figé `duree`
   * secondes — ni pas, ni morsure (`figer`, sorte « etourdi ») ; 1 s : Keko.
   */
  etourdissement?: { duree: number }
  /**
   * ELLE TIRE MÊME SANS CIBLE (Keko, 24/11 : « lancer en tir automatique, même en l'absence d'ennemis, ceux qui ne
   * nécessitent pas une cible particulière ou qui peuvent avoir un intérêt même sans ennemi à portée — la bobine Tesla,
   * les obus, les grenades ; pas les lasers, pas le railgun ; en l'absence d'ennemis, on le tire tout simplement droit
   * devant ») : personne à portée, elle tire à sa cadence, droit devant le nez — un obus ou une grenade tombe aux
   * `portee` de sa portée (0,7, de moi), une boule tesla part tout droit. (LA BALISE LASER AUSSI — Keko, 25/11 : « que
   * le laser soit lancé même en l'absence d'ennemis » : elle se pose droit devant, à la même part de sa portée.)
   */
  sansCible?: { portee: number }
  /**
   * LE CHAPELET (le Lance-grenades, Keko, 26/11, à la place de la Double explosion — « un peu simple et pas terrible » :
   * « la grenade explose 3 fois, mais en ligne droite ; une première explosion normale, une deuxième un peu devant, une
   * troisième encore un petit peu devant ; à chaque explosion la taille diminue un petit peu, comme si la grenade
   * explosait sur une petite ligne ») : après la sienne, `nombre` explosions de plus, chacune `delai` secondes après la
   * précédente, `ecart` fois le rayon de la précédente plus loin DANS LE SENS DE LA GRENADE, `taille` fois sa taille, à
   * `part` des dégâts — avec l'élément, les éclats et les critiques. *Les chiffres sont de moi.*
   * (D'ABORD LA DOUBLE EXPLOSION, 24/11 : une seconde au même endroit, 0,8 s plus tard, à 50 %.)
   */
  chapelet?: { nombre: number; delai: number; ecart: number; taille: number; part: number }
  /**
   * LA DÉSIGNATION (la variation sur coup critique de l'Escorte, Keko, 24/11, proposée : « l'escorte repère les cibles et
   * le reste les abat ») : un critique de l'arme marque l'insecte `duree` secondes ; LES AUTRES ARMES ont `bonus` points
   * de chance critique de plus sur lui (3 s, +25 points) — pas elle-même : ce serait une boucle (Keko). Un nouveau
   * critique relance la marque.
   */
  designation?: { duree: number; bonus: number }
  /**
   * LA RIPOSTE (la mitrailleuse, sa variation sur coup critique — Keko, 26/11 : « à chaque fois que la mitraillette fait un
   * coup critique sur un ennemi, elle lance 3 autres projectiles très rapides sur le même ennemi, s'il a survécu » ; « les
   * 3 nouveaux projectiles ne déclenchent pas eux-mêmes des projectiles rapides en cas de critique ») : `nombre` balles
   * accrochées à lui, du vaisseau, à `vitesse` (la deuxième et la troisième un peu moins vite : elles arrivent l'une après
   * l'autre), `part` des dégâts du tir chacune ; chacune son critique, sans riposte (voir `riposter`).
   */
  riposte?: { nombre: number; part: number; vitesse: number }
  /**
   * LE REBOND (la mitrailleuse, sa variation sur coup critique — Keko, 30/11, voir `MUTATIONS`) : une balle qui frappe d'un
   * critique repart de l'ennemi touché vers l'ennemi le plus proche à `portee` — un autre que lui, celui d'avant compris —,
   * avec ses dégâts entiers (sans le critique), et tire son propre critique : critique à son tour, elle rebondit encore —
   * `max` fois au plus d'affilée. Voir `rebondir`, `Obus.rebond`.
   */
  rebond?: { portee: number; max: number }
  /**
   * LE BOUT PORTANT (la mitrailleuse — Keko, 30/11, voir `MUTATIONS`) : chaque tir fait jusqu'à `max` de dégâts en plus
   * (1 : +100 %) selon la distance de sa cible au départ — tout au contact (de bord à bord), rien à la portée de l'arme ;
   * en ligne droite entre les deux. « Zone / portée » allonge la portée, et le bonus avec. Le tir porte sa part (`pres`).
   */
  boutPortant?: { max: number }
  /**
   * LE SILO (le missile — Keko, 26/11 : « un missile tiré depuis un silo, qui ciblerait l'ennemi le plus fort […] un
   * missile bien ciblé qui tombe sur un boss » ; la frappe nucléaire, « un peu trop puissante », écartée) : à la cadence,
   * l'insecte le plus fort à portée — le verrouillé d'abord ; sinon boss, mini-boss, cuirassier, cornu, moucheron, et à rang
   * égal le plus de points de vie — reçoit un missile qui sort du toit à la verticale (`montee` s), puis retombe sur lui
   * (`chute` s) en le suivant, et explose sur sa zone, avec l'élément du missile. Il ne touche rien en vol ; sa cible morte,
   * il tombe là où elle était. Voir `tirerLesSilos`.
   */
  silo?: { montee: number; chute: number }
  /**
   * LE SILO, SUR LE VERROU (les missiles, Keko, 30/11 — voir `MUTATIONS`) : tant que l'ennemi verrouillé est à `portee`
   * (200, plus loin que l'arme), CHAQUE missile tiré sur lui sort du toit, garde l'élan du vaisseau `montee` s, puis retombe
   * à la verticale sur lui en `chute` s — le vol du Silo (`Obus.silo`) — : il passe par-dessus tout ce qui est entre eux et
   * touche toujours sa cible. Les mêmes dégâts, la même zone, le même rythme ; son explosion est celle du missile (pas
   * l'impact du Silo, `Obus.silo.leger`). Sans verrou, les missiles volent comme avant.
   */
  parLeHaut?: { portee: number; montee: number; chute: number }
  /**
   * LA VENTOUSE (le missile, sa variation sur coup critique — Keko, 26/11 : « les missiles qui font des explosions
   * critiques laissent une petite mine collée sur la cible, clignotante, qui explose après un court délai ; si l'ennemi
   * est tué par l'explosion, la mine reste à son emplacement ») : un impact critique colle sur l'insecte touché une mine
   * qui le suit ; au bout de `delai`, elle explose sur `rayon`, `part` des dégâts de zone du tir, avec l'élément du
   * missile ; mort avant, elle reste là où il était. Ses critiques n'en collent pas d'autre. Voir `coller`.
   */
  ventouse?: { delai: number; rayon: number; part: number }
  /**
   * LE SOUFFLE (le missile — Keko, 26/11 : « une variation qui déclenche une explosion en cône derrière la cible touchée
   * par le missile ; comme si le missile explosait et lançait un cône d'explosion derrière lui ») : quand le missile
   * explose, une déflagration part de l'impact dans le sens de sa course, sur `allonge` fois le rayon de son explosion et
   * `ouverture` de part et d'autre (en radians), `part` des dégâts de zone à tout ce qu'elle couvre — la cible exceptée,
   * elle a pris le coup —, chacun son critique, avec l'élément du tir. Voir `souffler`.
   */
  souffle?: { allonge: number; ouverture: number; part: number }
  /**
   * L'EMBALLEMENT (la mitrailleuse — Keko, 26/11 : « plus la mitraillette tire, plus elle accélère ; dès qu'elle arrête de
   * tirer en continu, elle perd son bonus de cadence » ; « je te laisse décider quel serait le bonus et la durée de tir
   * continu ») : tant qu'elle tire sans s'arrêter plus de `repit` secondes, sa cadence monte en ligne droite jusqu'à `max`
   * fois en `duree` secondes ; un arrêt, et elle repart de zéro (voir `emballementDe`, `Monde.emballements`).
   */
  emballement?: { max: number; duree: number; repit: number }
  /**
   * LA TRAÇANTE (la mitrailleuse — Keko, 26/11 : « ok pour la traçante » : « toutes les 8 balles, une grosse balle lumineuse
   * qui fait 5 fois les dégâts ») : un tir sur `tous` — les ailes comptent ensemble, une gerbe compte pour un tir — part
   * `facteur` fois plus fort, en grosse balle lumineuse (`Obus.tracante`, `Monde.tracantes`).
   * (… UNE PAR AILE — Keko, 30/11 : les derniers tirs de chaque `tous`, autant que d'ailes qui la portent — l'une puis
   * l'autre, elles se relaient)
   */
  tracante?: { tous: number; facteur: number }
  /**
   * L'INTERCEPTION (la mitrailleuse — Keko, 30/11, voir `MUTATIONS`) : LA PREMIÈRE AILE qui la porte abat, à la place de sa
   * balle, le projectile ennemi le plus menaçant à `rayon` du vaisseau ET DANS UN CÔNE DE ±`cone` DEVANT SON NEZ (voir
   * `menaceAIntercepter`) — « on ne peut tirer sur les projectiles que quand ils font face au vaisseau » ; l'autre aile
   * garde sa cible. Pas de recharge (d'abord une par seconde : « on vire le cooldown ») : l'aile qui intercepte ne tire plus
   * sur les ennemis, c'est le prix. Les projectiles ne se verrouillent jamais. Le projectile tombe quand la balle l'atteint
   * (`Tir.intercepteA`) ; une bombe de mortier, sans éclater.
   */
  interception?: { rayon: number; cone: number }
  /**
   * LA GATLING (la mitrailleuse — Keko, 30/11, voir `MUTATIONS`) : sa cadence, ses dégâts et sa vitesse sont posés par la
   * carte ; ce drapeau dit à la page de dessiner ses balles EN TRAITS (`Obus.trait`) et de jouer le son de la Gatling.
   */
  gatling?: boolean
  /**
   * UN TIR QUI TRAVERSE NE TOUCHE QUE `traverse` INSECTES (les Perforantes de la mitrailleuse — Keko, 26/11 : « limiter les
   * transpercements à 3 ennemis maximum ; quand il y a d'énormes packs en late game, tu découpes absolument tout ») : le
   * dernier l'arrête. Sans lui, il traverse tout (voir `Arme.perforant`).
   */
  traverse?: number
  /**
   * LES MISSILES DE L'ESCORTE (Keko, 25/11, à la place des Roquettes) : les drones TIRENT des petits missiles guidés au
   * lieu de leurs balles, qui explosent sur `rayon` — avec l'élément de l'arme et sa Désignation, pas ses traversées ni
   * ses rebonds (la carte espace les tirs et grandit les dégâts). D'abord un missile toutes les 2 s EN PLUS des balles :
   * « ça se voit pas trop ; ça ne donne pas une vraie sensation de changement dans le gameplay » (Keko).
   */
  missiles?: { rayon: number; vitesse: number; vie: number }
  /**
   * LA CADENCE MONTANTE (l'Escorte, Keko, 25/11, à la place du Kamikaze — « toutes les 8 s, ça fait long », et un piqué
   * qui remplacerait le tir se battait avec les Mini-missiles) : tant qu'un drone GARDE LA MÊME CIBLE, sa cadence monte,
   * de ×1 à ×`max` en `duree` secondes, en ligne droite ; une autre cible, ou aucune, et elle retombe à ×1 (voir
   * `Drone.tenue`, `chauffeDuDrone`). Elle vaut pour ce qu'il tire, balles ou missiles. *Chiffres de moi* (×3 en 3 s).
   */
  montee?: { max: number; duree: number }
  /**
   * UN HARPON (la sixième arme de l'Empire, Keko, 23/11 : « on fait un test avec le harpon » — proposé : « il harponne
   * l'insecte le plus résistant à portée, le relie au vaisseau par un câble, et le câble lui inflige des dégâts qui
   * augmentent tant qu'il tient ; il casse si l'insecte meurt ou s'éloigne trop » ; l'arme anti-boss de l'Empire) : le
   * harpon part à `vitesse` vers sa cible — le verrouillé à portée, sinon L'INSECTE QUI A LE PLUS DE POINTS DE VIE à
   * portée, une roche seulement sans insecte — et la suit ; planté, le câble la ronge de `degats` par seconde, qui montent
   * en ligne droite jusqu'à `max` fois en `montee` secondes ; il casse quand elle meurt ou passe à plus de `rupture` fois
   * la portée, ou s'il ne l'a pas atteinte avant de parcourir deux portées ; la cadence est son délai de relance, cassé.
   * L'état est `Monde.harpons`. *Les chiffres sont de moi.* (EN SE PLANTANT, IL FRAPPE de `impact` fois ses dégâts : sans ce
   * coup, la montée du câble faisait traîner chaque petit insecte — mesuré, 0,28 sur la vague.)
   */
  // (… ET LA LANGUE-HARPON DU KRAKEN — Keko, 27/11 : le harpon, mis de côté le 23/11 « pour les Xénoïdes, en mode tentacule
  // harpon », revient en carte de la Tentacule ; « il faudrait qu'il sorte de la gueule du Kraken, comme une langue
  // harpon » : `langue`, la gueule d'où il part, en unités du vaisseau — il sonne et se dessine en chair, applique l'élément
  // de l'arme en se plantant et tant qu'il tient, fait pousser une bouture sur un critique, et sa portée suit l'Envergure)
  harpon?: { vitesse: number; max: number; montee: number; rupture: number; impact: number; langue?: [number, number] }
  /**
   * UNE BALISE LASER (la sixième arme de l'Empire, Keko, 23/11 : « le vaisseau lance une balise, et durant tout le temps où
   * la balise est active, un rayon laser rouge est tracé entre la balise et le vaisseau ; tous les ennemis traversés par le
   * rayon subissent des dégâts, et ont une petite animation sur eux — un petit crépitement rouge ») : un insecte à portée,
   * la balise est lancée vers lui et un peu au-delà ; (EN DEUX TEMPS — Keko, 23/11 : « d'abord lancer la balise en cloche
   * quelque part, et qu'elle ne s'active qu'une fois posée, pas dès qu'elle est tirée : un temps où on pose la balise, un
   * temps où le rayon se déclenche ») ELLE VOLE EN CLOCHE `vol` secondes, ne touche rien, SE POSE, et alors seulement
   * elle s'active ; posée, elle vit `duree` secondes, une à la fois par arme ; pendant ce temps, LE RAYON DU VAISSEAU À ELLE frappe de `degats`
   * par seconde tout ce qui est à moins de `epaisseur` de lui — il balaie quand le vaisseau bouge. (TOUJOURS SA DURÉE
   * PLEINE — Keko, 23/11 : « j'ai l'impression que la durée de la balise est aléatoire » : il s'éteignait quand le vaisseau
   * s'en éloignait à plus de 1,8 portée, et on bouge sans cesse ; plus de coupure.) `explosion` (une carte) : à sa fin,
   * elle explose. L'état est `Monde.balisesLaser`. *Les chiffres sont de moi.*
   * (SES CRITIQUES — Keko, 25/11, pour sa variation sur coup critique : le rayon brûlait sans jamais en faire ; toutes les
   * `TIC_DU_LIEN` secondes passées dans le rayon, un insecte tire un critique, qui ajoute ce que ce temps-là a brûlé fois
   * le facteur de critique, moins un.) `eclat` (sa variation sur coup critique, « Éclatement », Keko, 25/11, à la place
   * de la Réfraction — un second rayon vers le voisin — : « à la place de rebondir sur un autre ennemi, une petite
   * explosion de zone autour de l'ennemi qui subit le critique ») : un critique du rayon fait EXPLOSER l'insecte touché,
   * sur `rayon`, à `part` des dégâts de l'arme, avec son élément ; l'explosion tire ses critiques, sans rien relancer.
   * `onde` (« Résonance », Keko, 25/11 : « une onde d'énergie se déplace depuis la balise vers le vaisseau et retourne
   * du vaisseau vers la balise, et fait des allers-retours comme ça le long du rayon en infligeant des dégâts aux ennemis
   * qu'elle traverse ; la forme, je te laisse décider ») : UNE ONDE court le long du rayon, de la balise au vaisseau en
   * `trajet` secondes, et revient, tant que la balise vit (voir `ondeDuLien`) ; à chaque passage, elle frappe une fois
   * tout insecte à `rayon` d'elle — plus large que le rayon — de `part` fois les dégâts de l'arme, un coup qui tire son
   * critique, avec l'élément de l'arme.
   * `decharge` (« Décharge », Keko, 25/11 : « une décharge énergétique assez large à l'endroit où la balise est posée
   * initialement ») : À L'INSTANT OÙ ELLE SE POSE, la balise décharge sur `rayon` autour d'elle, `part` fois les dégâts de
   * l'arme, un coup qui tire son critique, avec l'élément de l'arme (événement `dechargeDeBalise`).
   * `focale` (« Focalisation », Keko, 25/11, à la place de Longue vie : « sur toute sa durée, la barrière gagne en
   * puissance ; le trait s'épaissit au fur et à mesure et devient plus lumineux, comme si le laser se concentrait, et ses
   * dégâts augmentent jusqu'à la fin ») : de sa pose à sa fin, le rayon passe de son épaisseur et de ses dégâts à
   * `epaisseur` et `degats` fois ceux-ci, en ligne droite (voir `focaleDuLien`) ; ses critiques suivent.
   */
  lien?: { duree: number; vol: number; epaisseur: number; explosion?: { rayon: number; part: number }; eclat?: { rayon: number; part: number }; onde?: { trajet: number; rayon: number; part: number }; decharge?: { rayon: number; part: number }; focale?: { degats: number; epaisseur: number } }
  /**
   * UN RAYON QUI BALAIE (la Salamandre, Keko, 15/11 : « un rayon à haute énergie qui part au-dessus du vaisseau et
   * descend en décrivant un cercle autour de lui : il enflamme et fait de gros dégâts ») : toutes les `tous` secondes, si
   * un ennemi est à portée, un rayon de `longueur` part du vaisseau vers le haut (`depart`, un angle du monde) et en
   * FAIT LE TOUR en `duree` secondes ; chaque ennemi qu'il balaie prend `degats` — une fois par tour — et s'enflamme
   * (`brulure` s à `dpsBrulure`). L'état du tour en cours est `Monde.balayage`.
   */
  // (… PUIS UN BALAYAGE QUI LAISSE UNE TRAÎNÉE DE FEU — Keko, 16/11 : « le rayon de la Salamandre devient un rayon qui balaie
  // et laisse une traînée de feu » : `arc` — l'angle balayé, un tour sans lui ; `vise` — l'arc centré sur l'insecte le
  // plus proche, le sens alternant d'un balayage à l'autre ; `trainee` — tous les `pas` radians, des flaques de feu (celles
  // du napalm) aux parts `distances` de sa longueur)
  // (… PUIS UN TRAIT AU SOL — Keko, 16/11 : « un truc qui part du toit du vaisseau, qui va vers le bas, qui ne touche pas
  // les ennemis touchés par le rayon mais l'endroit où le rayon touche le sol ; il vise un ennemi en traçant un trait qui le
  // touche, de devant vers le fond » : `trace` — le rayon descend sur le sol ; son POINT D'IMPACT parcourt en `duree` un
  // trait droit, de `avant` en deçà de l'insecte le plus proche (vu du vaisseau) à `apres` au-delà ; seul ce point frappe,
  // dans `rayon` ; la traînée y sème une flaque tous les `pas` de trait, sur le trait même)
  // (… PUIS EN TRAVERS — Keko, 16/11 : « on peut essayer perpendiculairement, le rayon fait la même chose mais de gauche à
  // droite » : `travers` — le trait passe sur l'insecte EN TRAVERS de la droite qui le joint au vaisseau, de `avant` à sa
  // gauche à `apres` à sa droite, vu du vaisseau)
  // (… SES CARTES SPÉCIALES — Keko, 06/12 : « on enlève la ligne de feu de base et on en fait une carte spéciale » : `trainee`
  // n'est plus que celle du Brûlis ; « deux rayons en même temps, sur deux trajectoires différentes ; sur une cible unique, les
  // deux lui passent dessus à des angles différents, un genre de croix » : `double`, le second trait tourné de `angle` autour
  // de la cible, en même temps. Essayés puis abandonnés (Keko, 06/12) : l'un après l'autre, puis un aller-retour sur la même
  // ligne, puis en V avec une nouvelle cible au retour — « en fait, c'était mieux, double laser qui se croisent ». Le Z
  // (`zigzag`) et la Couronne (`ronde`) essayés et SUPPRIMÉS, code compris)
  // (LE PILIER — Keko, 06/12 : « un gros laser perpendiculaire au sol, venant du ciel, est créé à intervalle régulier et
  // poursuit les ennemis » : `pilier`, toutes les `tous` s, s'il y a un ennemi à `portee` du vaisseau, une colonne de
  // lumière tombe sur le plus proche et le poursuit `duree` s à `vitesse` ; tous les `tic` s, elle frappe ce qui est à
  // `rayon` de son centre, `part` des dégâts du rayon, et brûle — voir `menerLesPiliers`)
  balayage?: { tous: number; duree: number; longueur: number; degats: number; brulure: number; dpsBrulure: number; depart: number; arc?: number; vise?: boolean; trace?: { avant: number; apres: number; rayon: number; travers?: boolean }; trainee?: { pas: number; distances?: number[]; rayon: number; duree: number; dps: number; brulure: number; dpsBrulure: number }; /** LE MIROIR (Keko, 07/12 : la Croisée « transformée en satellite ») : un miroir tourne autour du vaisseau à `distance` — pas une clé de zone : la zone ne l'éloigne pas —, un tour en `periode` s ; le second trait part de lui (voir `positionDuMiroir`). */ miroir?: { distance: number; periode: number }; /** LE VA-ET-VIENT (Keko, 07/12 : « un aller-retour avec un léger angle, comme si on dessinait un V ») : arrivé au bout, le trait repart vers son départ, tourné de `angle` autour de ce bout ; chaque branche frappe ce qu'elle touche, et dure ce que dure le trait (voir `dureeDuTrait`). */ retour?: { angle: number }; pilier?: { tous: number; duree: number; rayon: number; vitesse: number; part: number; tic: number; portee: number }; etincelle?: { duree: number; taille: number; vitesse: number; part: number; tic: number }; /** LE CRESCENDO (Keko, 07/12) : chaque cible touchée par un trait ajoute `pas` à sa force, jusqu'à `max` (×) — trait par trait. */ crescendo?: { pas: number; max: number } }
  /**
   * UN RAYON CANALISÉ (le rayon thermique de la Salamandre, Keko, 15/11 : « un rayon comme celui qui sert à forer les
   * astéroïdes, permanent, qu'on canalise sur l'ennemi ») : il part d'une tourelle sur le toit et reste sur UNE cible à
   * portée — la verrouillée d'abord, sinon il garde la sienne, sinon la plus proche — ; il CHAUFFE : ses dégâts par
   * seconde montent de `dpsMin` à `dpsMax` en `montee` secondes sur la même cible ; ce qu'il touche brûle. L'état est
   * `Monde.canal`.
   */
  // (… PUIS DES DÉGÂTS FIXES — Keko, 20/11 : « pour le rayon du Prisme, celui qui se concentre sur un ennemi, je ne veux pas
  // de montée en puissance ; je veux que ses dégâts soient fixes » : `dps` par seconde, dès qu'il est sur sa cible ; plus
  // de `dpsMin`, `dpsMax` ni `montee`, et sa chauffe, à l'image, est toujours pleine)
  canalise?: { dps: number; brulure: number; dpsBrulure: number }
  /**
   * L'ÉLECTRICITÉ (la Sentinelle, Keko, 15/11 : « le vaisseau spécialisé dans l'électricité ») — `eclair` : un drone
   * ne tire plus d'obus, il frappe sa cible D'UN ARC ÉLECTRIQUE, à l'instant ; `chaine` : un éclair part du vaisseau sur
   * une cible à portée — la verrouillée d'abord, sinon la plus proche — et REBONDIT `rebonds` fois, sur l'ennemi le plus
   * proche du dernier touché à moins de `saut`, sans revenir sur un déjà touché, perdant `attenuation` à chaque bond ;
   * `aura` : tout ennemi à moins de `rayon` du vaisseau perd `dps` par seconde, sans cesse.
   */
  eclair?: boolean
  chaine?: { rebonds: number; saut: number; attenuation: number }
  aura?: { rayon: number; dps: number }
  /**
   * UNE SCIE CIRCULAIRE QUI REVIENT (l'Ingénieur, Keko, 15/11 : « une scie circulaire qui tourne ; on la lance et au bout
   * de sa trajectoire elle revient vers le vaisseau, comme un boomerang — en fonction de notre position au lancement et à
   * la réception, elle décrit un arc différent, et le placement du joueur devient stratégique ») : une cible à portée —
   * la verrouillée d'abord, sinon la plus proche —, il la LANCE vers elle ; elle file droit en ralentissant et s'arrête à
   * `portee` au bout de `aller` secondes, puis REVIENT vers le vaisseau, là où il est, en virant de `virage` (par
   * seconde) vers lui, jusqu'à `retour` de vitesse ; il la RATTRAPE au contact et la relance `cadence` secondes après.
   * Elle traverse tout : chaque insecte à moins de `rayon` d'elle prend `degats` une fois à l'aller, une fois au retour.
   * L'état est `Monde.scies`.
   * LA TOUPIE (Keko, 08/12) : au bout de l'aller, elle s'arrête et tourne sur place `duree` secondes, frappant tout ce qui
   * est à `rayon` d'elle toutes les `tic` secondes, puis revient. L'AFFÛTAGE (Keko, 08/12) : chaque insecte coupé dans ce
   * lancer — une fois par sens, une fois dans la Toupie — lui donne `part` de dégâts en plus, jusqu'à son retour.
   */
  scie?: { aller: number; retour: number; virage: number; rayon: number; /** LE BOOMERANG (Keko, 08/12 : « une mini-scie fait un effet boomerang lorsque la scie fait un coup critique ») : chaque critique de la scie lance, de la scie, une mini-scie vers l'ennemi touché ; elle décrit UN CERCLE de diamètre `rayon` qui passe par le centre de la scie et la suit (Keko, 08/12 : « qu'elle suive la position de la scie principale, tout en décrivant un cercle… qui passe sur le milieu de la scie originelle »), en `duree` secondes, et revient au milieu de la scie, frappant à `part` ce qu'elle traverse, une fois par ennemi ; une mini-scie n'en lance pas. */ boomerang?: { part: number; rayon: number; duree: number }; /** LA FRONDE (Keko, 08/12 : « quand la scie revient, elle part dans le sens opposé, comme si le vaisseau la tirait de l'arrière ») : à son premier retour, au lieu d'être rattrapée, elle traverse le vaisseau et ressort EN LIGNE DROITE dans le sens où elle arrive, de l'autre côté, pour une seconde course entière — Toupie comprise (« avec la toupie sur les deux courses ») —, puis rattrapée ; l'Affûtage court sur les deux, l'Entaille compte chaque course à part. */ fronde?: boolean; /** L'ENTAILLE (Keko, 08/12 — refaite : « une seule scie inflige des dégâts bonus au retour si elle a touché le même ennemi à l'aller ; c'est la scie qui porte l'information ») : quand une scie recoupe au retour un ennemi qu'ELLE a coupé à l'aller (Toupie comprise), il prend en plus une coupe bonus de `part` — des dégâts à part, pas une majoration, qui ont leur propre critique. */ entaille?: { part: number }; toupie?: { duree: number; rayon: number; tic: number }; affutage?: { part: number } }
  /**
   * DES BALISES-PIÈGES (l'Ingénieur, Keko, 15/11 : « il pose des balises sur son passage ; quand un ennemi passe entre
   * deux balises, chaque balise tire vers celle d'en face — des espèces de clous, de rivets —, l'ennemi en reçoit un de
   * chaque côté ; les balises servent de piège ») : il en POSE une là où il est, toutes les `tous` secondes au plus, à
   * `ecart` au moins de la dernière (immobile, il n'en pose pas) ; `max` à la fois (la plus vieille saute), chacune vit
   * `duree` secondes. LES BALISES VONT PAR TROIS, CHAQUE TRIO UN TRIANGLE (Keko, 15/11 : « 1, 2 et 3 forment un
   * triangle, ensuite 4, 5, 6 forment un triangle ; mais les deux triangles ne doivent pas être reliés ») : la deuxième
   * d'un trio est reliée à la première, la troisième à la deuxième ET à la première, à toute distance ; la première d'un
   * trio n'est reliée à rien. UN TRIANGLE S'ÉTEINT D'UN BLOC (Keko, 15/11 : « les trois balises d'un triangle
   * disparaissent simultanément, à la fin du temps de vie de la dernière balise du triangle ») : `duree` secondes après
   * la pose de sa dernière balise (`finDuTrio`) ; et quand il y en a plus de `max`, c'est le plus vieux triangle entier
   * qui saute. LA LIGNE S'ÉCLAIRE QUAND ON LA FRANCHIT (Keko, 15/11 : « à la place des deux projectiles, éclairer la
   * ligne à chaque fois qu'elle est franchie par un ennemi, et ils reçoivent des dégâts une fois ; si deux ennemis la
   * traversent quasiment en même temps, ils sont touchés tous les deux — voire deux fois s'ils sont encore sur la
   * ligne ; pas de temps de recharge ») : un insecte est SUR une ligne à moins de `garde` d'elle (plus son rayon),
   * entre ses deux balises ; chaque fois qu'un insecte y ENTRE, la ligne s'éclaire et TOUT INSECTE SUR ELLE prend
   * `degats` — sans recharge : deux qui entrent ensemble, chacun prend deux coups. ET ELLE CONTINUE DE DÉCHARGER (Keko,
   * 15/11 : « tant que l'ennemi est dedans, quitte à le toucher plusieurs fois — comme une clôture électrique qu'on
   * continuerait de toucher ») : tant qu'un insecte est dessus, elle se décharge encore toutes les `periode` secondes
   * depuis sa dernière décharge.
   */
  // (… ET DES CRISTAUX RELIÉS PAR DES FAISCEAUX, la deuxième arme du Prisme — Keko, 16/11 : « on réutilise notre système
  // de balises : on place des cristaux reliés par des faisceaux d'énergie ; dès qu'un ennemi le traverse, le faisceau s'active
  // et lui inflige des dégâts » : `irradie` — au lieu d'un coup à chaque décharge, la ligne IRRADIE ce qui est dessus,
  // `dps` points par seconde TANT QU'IL Y EST, et rien après (Keko, 16/11 : pas de dégâts sur la durée) ; `devant` — posé à
  // cette distance devant le vaisseau, là où est le cristal de sa proue : « comme s'il était déposé depuis le cristal de devant »)
  // (… ET LES CRISTAUX SANS NOMBRE MAXIMUM — Keko, 20/11 : « pas de nombre de cristaux maximum : c'est la durée de vie des
  // cristaux qui détermine le nombre qui peuvent subsister en même temps, sachant qu'elle est comptée à partir du moment
  // où le triangle est fermé » : `max` absent, rien ne saute ; un triangle s'éteint `duree` après la pose de sa
  // troisième balise, et un triangle encore ouvert ne s'éteint pas — voir `finDuTrio`)
  balise?: { tous: number; ecart: number; max?: number; duree: number; garde: number; periode: number; irradie?: { dps: number }; devant?: number }
  /**
   * UNE TRAÎNÉE DE GIVRE (le Frimas, Keko, 15/11 : « une attaque qui laisse une traînée de givre derrière le vaisseau,
   * qui ralentit et inflige des dégâts aux ennemis tant qu'ils restent dedans ») : en vol, il sème DERRIÈRE LUI (à
   * l'opposé de sa vitesse) une plaque de givre chaque fois qu'il s'est éloigné de `ecart` de la dernière ; chacune, de
   * `rayon`, dure `duree` secondes. Un insecte dans une plaque perd `dps` par seconde et avance à `ralenti` de sa vitesse
   * (il le reste un instant après en être sorti). L'état est `Monde.givres`.
   */
  // (… ET UNE TRAÎNÉE DE POISON, celle du Ver — Keko, 17/11 : « le Ver récupère un sort qui fait une traînée de poison » :
  // `poison` — la même traînée, qui ne gèle ni ne ralentit ; un insecte dedans est empoisonné, `Ennemi.poisonA`)
  givre?: { ecart: number; rayon: number; duree: number; dps: number; ralenti: number; poison?: boolean; /** CORROSIVE (la traînée du Ver) : qui y est est rongé — voir `ronger`. */ corrosion?: { duree: number; bonus: number } }
  /**
   * UNE NOVA DE GIVRE (le Frimas, à la place de sa traînée — Keko, 17/11 : « une nova de givre qui laisse une plaque de
   * verglas, plus grosse, mais pas en permanence une traînée ») : à sa cadence, un insecte à moins de `rayon`, une onde
   * de froid part du vaisseau : tout insecte à moins de `rayon` prend `degats` (ceux de l'arme) et GÈLE (`gel`) ; elle
   * laisse sous lui UNE PLAQUE DE VERGLAS (`plaque` : une plaque de givre, `Monde.givres`, bien plus grande que celles de
   * la traînée) qui ralentit et ronge ce qui y marche.
   * (… UNE ONDE QUI S'OUVRE — Keko, 19/11 : « le cercle autour de la nova touche visuellement les ennemis, mais ils ne
   * subissent pas de dégâts » : elle frappait tout d'un coup au départ, et son front, à l'écran, s'ouvrait ensuite. Elle
   * s'ouvre maintenant en `ouverture` secondes, du cœur à `rayon`, comme à l'écran, et frappe chaque insecte UNE FOIS,
   * quand son front l'atteint — y compris celui qui y entre en chemin. L'état est `Monde.novas`.)
   */
  nova?: { rayon: number; ouverture?: number; gel: { duree: number; ralenti: number }; plaque: { rayon: number; duree: number; dps: number; ralenti: number } }
  // (D'ABORD DES MINI-VERS QUI COPIENT SES MOUVEMENTS — Keko, 17/11 : « il pose des œufs sur son passage, qui éclosent une
  // ou deux secondes plus tard, et un mini-ver de poison en sort, qui copie les mouvements du ver » ; tout insecte près de
  // lui était empoisonné)
  // (… PUIS DES ŒUFS-PIÈGES — Keko, 17/11 : « c'est extrêmement difficile de toucher les ennemis avec les vers qui copient
  // le ver principal ; en jeu, c'est un enfer » ; « que les vers sortent dès qu'un ennemi entre à proximité de l'œuf, dans sa
  // zone ; l'œuf éclot et le ver le poursuit ») : il pond toujours en bougeant, toutes les `tous` secondes, `max` à la fois ;
  // L'ŒUF ATTEND, `attente` secondes au plus, qu'un insecte entre à moins de `detection` ; alors il SE FEND et éclot
  // `eclosion` secondes plus tard ; le mini-ver POURSUIT cet insecte — puis, mort, le plus proche à `vue` —, à `vitesse`,
  // en virant de `virage` par seconde (il serpente) ; il vit `duree` secondes ; tout insecte à moins de `rayon` de lui prend
  // le venin)
  // (D'ABORD DES SALVES DE SES FLANCS — Keko, 17/11 : « il lance des épines d'os sur ses côtés, en longueur, des deux côtés,
  // à intervalles réguliers » —, puis tirées droites sans viser ; « c'est affreux de toucher avec les pics, c'est pas fun »)
  /**
   * L'ÉPINE D'OS QUI TRANSPERCE (la troisième arme du Ver — Keko, 18/11 : « un projectile assez important qui traverse tout
   * et qui embroche les ennemis ») : à sa cadence, un insecte à `portee` (le verrouillé d'abord, sinon le plus proche),
   * UNE GRANDE ÉPINE part de sa tête vers lui, à `vitesse`, `vie` secondes. ELLE TRAVERSE TOUT : chaque insecte à moins de
   * `largeur` (plus son rayon) prend `degats`, une fois, ET RESTE OÙ IL EST. L'état est `Monde.brochettes`.
   * (… SANS EMPORTER PERSONNE — Keko, 18/11 : « je ne sais pas si c'est une bonne idée de faire reculer les monstres :
   * parfois, quand je les poursuis, je les pousse dans le vortex ; que le projectile d'os traverse les ennemis sans les
   * repousser » : elle les enfilait sur sa tige et les emportait jusqu'au bout de sa course, où ils prenaient l'impact)
   */
  epines?: { largeur: number }
  // (… PUIS LA LARVE PREND LE CONTRÔLE — Keko, 17/11 : « le parasite qui sort de l'œuf prend le contrôle de l'hôte, qui
  // devient un serviteur du ver, temporairement ; il attaque les autres ennemis, sans qu'ils le prennent pour cible » ; « des
  // dégâts à la fin de l'effet, pas pendant » ; « pas de contrôle mental sur les gros insectes ») : la larve sortie de l'œuf
  // court sur sa proie ; au contact, UN PETIT DEVIENT UN SERVITEUR (`servant`) pendant `duree` secondes — `max` à la fois :
  // il QUITTE LA NUÉE (plus personne ne le vise, ni les insectes, ni nos armes), chasse l'insecte le plus proche et le mord
  // (`morsure`, toutes les `cadence` secondes) ; à la fin, il revient dans la nuée et perd `fin` points d'un coup. UN GRAND
  // (ou un petit quand il y a déjà `max` serviteurs) n'est pas contrôlé : la larve s'accroche et le ronge — le venin — et
  // le freine. (Keko, 18/11 : « je ne suis pas fan du contrôle mental ; c'est plutôt un bonus durant la partie, une chance
  // d'appliquer un contrôle mental sur les attaques » : retiré, `git log` le garde)
  /**
   * DES ŒUFS QUI ÉCLOSENT D'EUX-MÊMES (la deuxième arme du Ver — Keko, 18/11 : « quand un œuf est posé, il s'ouvre
   * automatiquement après un délai, il n'attend pas qu'un ennemi passe à côté ; à son ouverture, il libère trois mini-vers,
   * des copies du gros ver en miniature, qui poursuivent les ennemis et les mordent ») : tant qu'il bouge, il POND un œuf
   * derrière lui toutes les `tous` secondes — `max` œufs à la fois ; l'œuf ÉCLOT `eclosion` secondes après la ponte et
   * libère `nombre` MINI-VERS, partis en étoile. Chacun vit `duree` secondes : il POURSUIT un insecte à moins de `vue` de
   * lui — d'abord un que ses frères ne chassent pas —, à `vitesse`, en virant de `virage` par seconde (il serpente) ; au
   * contact, il le MORD : `morsure` points toutes les `cadence` secondes. Sans proie, il nage en ondulant. L'état est
   * `Monde.oeufs` et `Monde.miniVers`.
   */
  ponte?: { tous: number; max: number; eclosion: number; nombre: number; duree: number; vitesse: number; virage: number; vue: number; morsure: number; cadence: number }
  /**
   * UNE SALVE TOUT AUTOUR (les éclats de glace du Frimas, Keko, 15/11 : « périodiquement, des éclats de glace dans toutes
   * les directions autour de lui, portée moyenne ; huit éclats répartis uniformément ; évidemment, ils ralentissent ») :
   * à sa cadence, s'il y a un insecte à portée, il tire `nombre` obus à la fois, à angles égaux autour de lui (le
   * premier vers son nez). Avec `gel`, un obus qui touche GÈLE l'insecte `duree` secondes, à `ralenti` de sa vitesse.
   * PUIS (Keko, 15/11 : « c'est super faible, j'ai de la chance si un seul éclat touche ») : LA COURONNE S'ORIENTE — le
   * premier éclat part vers la cible (la verrouillée à portée d'abord, sinon la plus proche) — ET, `perce`, LES ÉCLATS
   * TRAVERSENT : chacun touche tout ce qu'il croise, une fois chacun, jusqu'au bout de sa course.
   * PUIS (Keko, 16/11 : « les 8 fragments, mais beaucoup plus gros ; et quand ils touchent, ils se séparent en petits
   * fragments — ceux de l'effet Ice Shatter — pour créer un petit cône derrière ») : avec `eclatement`, un éclat
   * S'ARRÊTE au premier insecte touché et s'y brise en `nombre` petits fragments, lancés DERRIÈRE LUI dans un cône de
   * `cone` radians autour de sa course, à `vitesse`, `vie` secondes ; chacun traverse ce qu'il croise (jamais l'insecte
   * brisé) : `degats` points, et le même `gel`.
   */
  salve?: { nombre: number; perce?: boolean; eclatement?: { nombre: number; cone: number; vitesse: number; vie: number; degats: number } }
  /**
   * DES ÉCHARDES DE GIVRE QUI SE CONDENSENT (le Frimas, à la place de sa salve — Keko, 19/11 : « les éclats se matérialisent
   * quelque part autour du vaisseau, comme si l'humidité de l'air se condensait pour former un éclat de givre, et foncent
   * vers une cible à portée, une portée à peu près comme le canon du chasseur ; ils gèlent la cible ; le vaisseau crée des
   * échardes autour de lui jusqu'à un certain nombre, disons 5, et dès qu'il passe à portée d'un ennemi, les 5 foncent,
   * chacune à leur tour, très rapidement, vers les ennemis aux alentours ») : une écharde se forme toutes les `cadence`
   * secondes à une place libre autour du vaisseau (`max` places sur un cercle de `rayon`, qui tourne lentement), PRÊTE
   * après `apparition` secondes ; dès qu'un insecte est à `portee`, toutes les prêtes partent, une toutes les `intervalle`
   * secondes, chacune vers un insecte à portée — le verrouillé d'abord, puis du plus proche au plus lointain, en boucle —,
   * ACCROCHÉE À LUI (elle ne le manque pas) : ses `degats`, et `gel`. Pleines, elles attendent ; partie une, la suivante
   * se forme `cadence` secondes plus tard. L'état est `Monde.echardes`.
   */
  condense?: { max: number; rayon: number; apparition: number; intervalle: number }
  /**
   * UNE TORNADE DE GIVRE (la troisième arme du Frimas, Keko, 15/11 : « une tornade de givre qui part du vaisseau et qui
   * suit automatiquement les ennemis, et disparaît au bout d'un certain temps ; elle crée une petite zone dans laquelle
   * les ennemis sont ralentis et prennent des dégâts tant qu'ils sont dedans ») : à sa cadence, un insecte à portée, une
   * tornade part du vaisseau ; elle file à `vitesse` vers l'insecte le plus proche d'ELLE (le verrouillé d'abord), en
   * virant de `virage` par seconde ; elle vit `duree` secondes. Tout insecte à moins de `rayon` d'elle perd `dps` par
   * seconde et avance à `ralenti` de sa vitesse. L'état est `Monde.tornades`.
   */
  tornade?: { vitesse: number; virage: number; duree: number; rayon: number; dps: number; ralenti: number }
  gel?: { duree: number; ralenti: number }
  /**
   * UNE ORBE DE PLASMA (le Pulsar, Keko, 16/11 : « un style de jeu basé sur le plasma et l'énergie ; des explosions de
   * plasma violet-bleu ») : un obus lent, tiré droit vers LÀ OÙ SERA la cible, qui vole juste le temps d'y arriver ; en
   * chemin il TRAVERSE tout ce qu'il croise (`degats`, une fois chacun), et au bout de sa course il ÉCLATE : tout insecte
   * à moins de `rayon` perd `plasma.degats`.
   */
  plasma?: { rayon: number; degats: number }
  /**
   * UN ESSAIM DE MISSILES À TÊTE CHERCHEUSE (la deuxième arme du Pulsar, Keko, 16/11 : « dans le style des missiles
   * magiques — l'Arcane missiles de pixelfx —, en mode plasma : plein de petits missiles à tête chercheuse tirés en même
   * temps, comme une salve, qui foncent sur les ennemis aux alentours ») : à sa cadence, un insecte à portée, `nombre`
   * missiles partent ensemble de la bouche, EN ÉVENTAIL (de −`eventail` à +`eventail` autour de la première cible), puis
   * se recourbent et foncent de plus en plus vite : leur vitesse monte de `vitesse` de `acces` × âge², jusqu'à
   * `pointe` ; leur braquage se resserre avec l'âge (`braquage`). LES CIBLES SE PARTAGENT : les insectes à portée, du
   * plus proche au plus loin (le verrouillé d'abord), un missile chacun à tour de rôle ; une cible morte, le missile
   * prend l'insecte le plus proche de lui. Chacun fait `degats` à ce qu'il touche.
   */
  // PUIS DES MISSILES MAGIQUES, CHAOTIQUES (Keko, 16/11 : « ils ont trop une trajectoire de missiles ordinaires ; les
  // missiles magiques font des zigzags dans tous les sens et finissent par arriver sur leur cible ; chaque missile prend
  // une cible aléatoire parmi celles à portée — sauf si une cible est verrouillée : tous vont sur elle ») : chacun part
  // dans une direction tirée au hasard (à ±`eventail` de sa cible) ; il vole PAR BONDS de `pas` secondes (un peu plus ou
  // un peu moins pour chacun), et à chaque bond il change brusquement de cap — vers sa cible, plus un écart tiré au
  // hasard, d'un bord à l'autre, jusqu'à ±`chaos` ; l'écart S'ÉTEINT en `calme` secondes : il finit droit sur elle. Il
  // braque fort (`braquage`, par seconde) : les changements de cap sont des cassures, pas des courbes. Sa vitesse monte
  // de `vitesse` de `acces` × âge², jusqu'à `pointe`. LA CIBLE : tirée au hasard parmi les insectes à portée, missile par
  // missile — le verrouillé, s'il est à portée, pour tous ; une cible morte, le missile prend l'insecte le plus proche de
  // lui.
  /**
   * UNE SPHÈRE DE PLASMA QUI TIRE EN PASSANT (la première arme du Pulsar refaite, Keko, 16/11 : « on tire en ligne droite
   * la sphère directement — celle qu'on dessine lors de l'explosion, pas le petit projectile d'avant — et elle tire des
   * petits projectiles arcaniques sur tous les ennemis proches sur sa trajectoire ») : à sa cadence, un insecte à portée
   * (le verrouillé d'abord, sinon le plus proche), une sphère part de la bouche vers lui, TOUT DROIT, à `vitesse` ; elle
   * vit `duree` secondes. Toutes les `periode` secondes, elle tire UN PETIT PROJECTILE sur CHAQUE insecte à moins de
   * `rayon` d'elle : un trait arcanique, à tête chercheuse, un peu zigzagant (les missiles de l'essaim, en petit), qui
   * part à `vitesseTir` et fait `degats` (ceux de l'arme). Elle-même ne touche rien. L'état est `Monde.spheres`.
   */
  // (`foudre` : LA BOBINE TESLA de l'Empire — Keko, 22/11 : « l'arc tesla, c'est une chaîne d'éclair bis » : au lieu de
  // petits traits, elle FOUDROIE à l'instant les `cibles` insectes les plus proches dans son rayon, à chaque période)
  // (`foudre.rebonds` : CONDUCTION — Keko, 24/11 : « l'arc rebondit sur 2 autres cibles, en mode chaîne d'éclair » : chaque
  // éclair saute ensuite `n` fois d'ennemi en ennemi, à `saut` au plus, perdant `attenuation` à chaque bond, jamais deux fois
  // sur le même dans sa chaîne)
  // (`foudre.eventail` : ORAGE — Keko, 10/12 : « fusionner Orage et Conduction, qui ont finalement le même rôle » : chaque
  // ennemi foudroyé par la boule lance `n` arcs, à pleins dégâts, sur les `n` autres ennemis les plus proches DE LUI à `saut`
  // au plus — hors de la zone de la boule s'il le faut, et même sur un ennemi qu'elle a déjà foudroyé : A frappe B, B frappe
  // A ; un arc n'en relance pas)
  // (`poursuite` : POLARITÉ (d'abord « Traque ») — Keko, 10/12 : « une carte qui fait que la bobine poursuit les cibles proches ; sur un boss mobile,
  // elle le suit plus ou moins » : la boule vire vers l'ennemi verrouillé s'il est à `vue` d'elle, sinon vers le plus proche
  // d'elle à `vue`, à sa vitesse, et ralentit sur lui — `force` dit à quelle vitesse elle tourne)
  // (`magnetisme` : MAGNÉTISME — Keko, 24/11 : « attire les ennemis ET les pépites » — les cristaux : les insectes à `rayon` de
  // la boule glissent vers elle à `vitesse`, sans s'y coller ; les cristaux à `rayon` d'elle volent vers elle à `cristaux`
  // et comptent dès qu'ils l'atteignent ; ni les plaques, ni les soins, ni l'aimant)
  // (… PAR SON ANNEAU — Keko, 24/11 : « quand le cercle extérieur se contracte, c'est quand il touche qu'il ramasse les
  // pépites, et qu'il donne aux ennemis une petite impulsion vers l'intérieur » : toutes les `periode` secondes, un anneau
  // part de `rayon` et se referme sur la boule (`anneauMagnetique`) ; un cristal qu'il touche est emporté avec lui et compte
  // au centre ; un insecte qu'il touche fait un bond de `impulsion` vers elle)
  // (`trainee` : HAUTE TENSION — Keko, 24/11 : « la bobine laisse dans son sillage une traînée électrique » : un sillon (voir
  // `Arme.sillon`) dont chaque bout dure `duree` ; ce qui y passe perd `dps` par seconde et est électrocuté si la bobine
  // l'est — sans faire sauter d'arc : c'est continu)
  // (`court` : COURT-CIRCUIT — Keko, 24/11 : « la bobine explose à la fin dans une décharge d'énergie » : à sa fin, tout ce qui est
  // à `taille` fois son rayon prend `part` fois ses dégâts — un coup électrique, avec son critique et sa charge)
  // (`accumulateur` : ACCUMULATEUR — Keko, 24/11 : « les coups critiques de la bobine augmentent ses dégâts de X % pour toute
  // sa durée restante » : chaque critique d'une boule lui ajoute cette part de dégâts, jusqu'à sa fin — +20 %, cumulable)
  sphere?: { vitesse: number; duree: number; rayon: number; periode: number; vitesseTir: number; foudre?: { cibles: number; rebonds?: { n: number; saut: number; attenuation: number }; eventail?: { n: number; saut: number } }; accumulateur?: number; poursuite?: { vue: number; force: number }; magnetisme?: { rayon: number; periode: number; impulsion: number }; trainee?: { duree: number; dps: number; largeur: number }; court?: { part: number; taille: number } }
  /**
   * UN PUITS DE PLASMA (la troisième arme du Pulsar, Keko, 16/11 : « on va tenter le puits » — une petite singularité lancée
   * au milieu de la nuée, qui aspire les insectes vers son centre puis éclate) : à la cadence, un insecte à portée, il part
   * de la bouche vers L'INSECTE QUI A LE PLUS DE VOISINS à moins de `rayon` (le verrouillé d'abord), à `vitesse`, et
   * s'ouvre au point visé (pris au départ) ; ouvert `duree` secondes, il TIRE VERS SON CENTRE tout insecte à moins de
   * `rayon`, à `force` par seconde ; puis il ÉCLATE : `degats` (ceux de l'arme) à tout ce qui est à moins de `eclat`.
   * L'état est `Monde.puits`.
   */
  puits?: { vitesse: number; rayon: number; force: number; duree: number; eclat: number }
  /**
   * UNE MÉTÉORE D'ARCANE (la troisième arme du Pulsar, Keko, 16/11 : « une petite météore d'arcane vient du ciel et tombe
   * sur un ennemi ; ce serait la seule attaque qui frappe directement l'ennemi sans projectile ») : à la cadence, un
   * insecte à portée (le verrouillé d'abord, sinon le plus proche), une météore tombe du ciel sur lui en `chute` secondes
   * — son point de chute SUIT l'insecte (elle ne le manque pas ; mort avant, elle tombe où il était, sur rien) ; à
   * l'impact, `degats` (ceux de l'arme) À LUI SEUL (Keko, 16/11 : « annuler la zone d'effet, on frappe juste la cible »).
   * Rien ne vole dans le plan du jeu : l'état (`Monde.meteores`) ne dit que le point visé et l'heure de l'impact.
   */
  meteore?: { chute: number }
  /**
   * UN RAILGUN (passé du Pulsar au Prisme le 16/11, en bleu ; d'abord la troisième arme du Pulsar, Keko, 16/11 : « un tir de plasma instantané type railgun, sur une
   * très grande distance, longue portée, qui traverse tout ») : à sa cadence, un insecte à `portee`, UN TRAIT INSTANTANÉ
   * part de la bouche, long de `portee` : tout insecte à moins de `largeur` (plus son rayon) de la ligne perd `degats`. Sa
   * direction : vers le verrouillé, s'il est à portée ; sinon, des lignes qui passent par chaque insecte à portée, celle
   * qui en traverse LE PLUS (à égalité, vers le plus proche).
   */
  rail?: { largeur: number }
  /**
   * DES TENTACULES À AIGUILLE (la première arme du Kraken, Keko, 16/11 : « un vaisseau organique — les vaisseaux zergs, le
   * Léviathan ; des tentacules avec des aiguilles au bout qui s'étendent vers les ennemis et qui les piquent ; pas en
   * ligne droite : la tentacule fait un petit virage, un truc bien organique ») : `ancres.length` tentacules, chacune
   * fixée au vaisseau à son ancre (en unités du vaisseau, le nez vers +x ; posées par le rendu, qui dessine leurs
   * racines). Une tentacule au repos prend un insecte à `portee` de son ancre — le verrouillé d'abord ; sinon le plus
   * proche qu'aucune autre ne vise, ou le plus proche tout court — et S'ÉTEND vers lui en `aller` secondes, en suivant
   * une courbe (son `virage`, d'un côté ou de l'autre, tiré au hasard : le dessin la courbe d'autant) ; tendue, elle
   * PIQUE (`degats`), reste plantée `tenue` secondes, puis SE RÉTRACTE en `retour` ; elle repart `cadence` secondes
   * après. Sa cible morte ou trop loin avant la piqûre, elle se rétracte. L'état est `Monde.tentacules`.
   */
  tentacule?: {
    ancres: [number, number][]
    aller: number
    tenue: number
    retour: number
    virage: number
    /**
     * TOUR À TOUR (Keko, 19/11 : « il a déjà des tentacules naturellement ; qu'il utilise ses tentacules arrière et les
     * projette vers l'avant, un peu comme les rejetons ») : les ancres sont les racines de ses tentacules, et une seule
     * part à la fois, toutes les `cadence` secondes — celle au repos dont la racine est la plus proche de la cible, prise
     * à `portee` du VAISSEAU (le verrouillé d'abord, puis le plus proche que les autres ne visent pas). Sans lui, chaque
     * tentacule choisit seule, depuis son ancre, et repart `cadence` après son retour.
     */
    alterne?: boolean
    /**
     * LA LACÉRATION (Keko, 27/11 : d'abord « l'attaque devient une attaque avec toutes les tentacules à tour de rôle très
     * rapide » — six coups de six racines, « on voit rien, et au final ça se rapproche beaucoup trop de l'attaque normale
     * avec une vitesse élevée en late game » ; puis « 3 coups rapides avec une seule tentacule à chaque attaque, en la
     * faisant onduler rapidement pour faire 3 slash » ; et toujours « si la cible des coups meurt, les autres coups se
     * reportent sur un autre ennemi à portée ») : la tentacule part comme une piqûre ; arrivée, elle RESTE et frappe
     * `coups` fois, une toutes les `intervalle` secondes — elle se recule et fouette d'un côté puis de l'autre, à l'image —,
     * `part` des dégâts de l'arme chacune ; la cible morte, le coup suivant va sur l'insecte le plus proche à portée de sa
     * racine ; plus personne, elle se retire. Sans piqûre : chaque coup est une `laceration`.
     */
    lacere?: { coups: number; intervalle: number; part: number }
  }
  /**
   * LE FOUET (Keko, 27/11 : « une attaque supplémentaire, qui fait un fouet et décrit un arc de cercle ; on ne transforme
   * pas la pointe du tentacule qui pique ») : à sa cadence, un insecte à `portee`, une tentacule part du vaisseau vers lui
   * et balaie en `duree` secondes un arc de `ouverture` de chaque côté de lui ; tout ce que l'arc passe, à `portee`, est
   * frappé une fois. L'état est `Monde.fouets`.
   * (… REFAIT — Keko, 27/11 : « prendre le même tentacule et le déplacer comme un fouet, et laisser une traînée de slash » :
   * c'est l'une des six tentacules du Kraken, celle du milieu du flanc tourné vers l'insecte (`cote`) ; elle se déploie en
   * `DEPLOIEMENT_DU_FOUET`, balaie d'un coup (`balayageDuFouet`), se retire en `RETRAIT_DU_FOUET`)
   * (… ET SEUL LE SLASH FRAPPE — Keko, 27/11 : « il faut uniquement que le slash touche les ennemis, et que la distance du
   * slash par rapport au vaisseau s'adapte en fonction de la proximité de la cible principale ; là, le bras du tentacule
   * touche également » : l'arc est tracé à la distance de l'insecte visé (`rayon`, de `RAYON_MIN_DU_FOUET` à `portee`), et
   * ne frappe que ce qui est dans sa bande, à `BANDE_DU_FOUET` de lui ; ce que le bras survole, plus près, n'est pas touché)
   */
  fouet?: { ouverture: number; duree: number }
  /**
   * L'ENVERGURE (Keko, 27/11 : « lorsque le Kraken est immobile, ses tentacules s'étendent de plus en plus loin ; elles ont
   * déjà un mode flottant où elles s'écartent ; on les fait se déployer en ondulant beaucoup plus loin et attaquer avec une
   * portée beaucoup plus grande ; le balayage bénéficie de cette portée ; quand le Kraken est immobile, sa portée augmente
   * progressivement jusqu'à un maximum » ; puis « il faudrait que le déploiement commence dès qu'on arrête d'utiliser la
   * propulsion, pas quand on est immobile ») : sous `seuil` de POUSSÉE (le manche lâché — il dérive encore), le DÉPLOIEMENT
   * monte de 0 à 1 en `montee` secondes ; au-dessus, il retombe en `descente` secondes ; la portée de la tentacule et du fouet est multipliée par 1 + (`max` − 1) ×
   * le déploiement — voir `porteeTentaculaire`, `Monde.deploiement`.
   */
  // (… MULTIPLICATIVE, ET ELLE REPOUSSE — Keko, 27/11 : « on peut obtenir la même chose avec la carte de portée ; cette carte
  // pourrait augmenter la portée déjà augmentée, un bonus multiplicatif ; et un effet de repoussement des ennemis quand ils
  // sont frappés, quand on est en portée maximum » : `max` multiplie la portée APRÈS les cartes « Zone et portée » — aucune
  // carte ne le grandit — ; et, déployé à fond, chaque coup de la piqûre, de la lacération ou du fouet REPOUSSE l'insecte de
  // `recul.distance`, à l'opposé du vaisseau — pas un grand ni une roche, et le même insecte une fois toutes les
  // `recul.tous` secondes au plus : un minuteur à lui, pas la cadence)
  deploiement?: { max: number; montee: number; descente: number; seuil: number; recul: { distance: number; tous: number } }
  /**
   * LA BOUTURE (Keko, 27/11 : « sur un coup critique, un mini tentacule pousse sur l'ennemi touché, qui se met à attaquer
   * les ennemis proches pendant un certain temps ; la durée est affectée par les cartes de durée ; si un coup critique est
   * à nouveau fait sur un ennemi qui a déjà un tentacule, sa durée est réinitialisée » ; « il doit pousser à l'endroit où
   * l'ennemi est touché, pas au milieu de son image ») : chaque coup critique de l'arme — pas ceux des boutures — fait
   * pousser sur l'insecte touché, au bord qui fait face au coup, une petite tentacule qui vit `duree` secondes ; toutes les
   * `periode` secondes, elle pique l'insecte le plus proche d'elle à `portee`, SAUF son hôte (elle se retourne contre les
   * siens) : `part` des dégâts de l'arme, avec son élément. Son hôte mort, elle meurt. L'état est `Monde.boutures`.
   */
  bouture?: {
    duree: number
    periode: number
    portee: number
    part: number
    /**
     * (… ELLE GRANDIT — Keko, 27/11 : « augmenter la taille du tentacule jusqu'à un certain montant, tant qu'on renouvelle
     * la durée du tentacule avec de nouveaux coups critiques sur le même ennemi » : chaque critique qui la relance ajoute
     * `pas` à son ampleur, qui part de 1, jusqu'à `max` ; sa portée et ses dégâts en sont multipliés — voir `Bouture.ampleur`)
     */
    croissance?: { pas: number; max: number }
  }
  /**
   * UN ESSAIM D'INSECTES EN NUAGE (la deuxième arme du Kraken, Keko, 16/11 : « un essaim d'insectes, tout petits mais en
   * nuage, qui flotte autour du vaisseau ») : un nuage de `rayon` qui SUIT le vaisseau sur un ressort (`raideur`,
   * `frein`) — il traîne derrière lui quand il file, le rattrape quand il s'arrête — et qui SE PENCHE vers l'insecte le
   * plus proche à `portee` du vaisseau (le verrouillé d'abord), sans s'éloigner du vaisseau de plus de `laisse`. Tout
   * insecte dans le nuage perd `dps` par seconde (une morsure se signale toutes les `periode` secondes). À la différence
   * de l'aura de la Sentinelle, il n'est pas collé au vaisseau : on le promène, on le traîne sur la nuée. L'état est
   * `Monde.nuees`.
   */
  // PUIS UN NUAGE QUI RESTE AUTOUR DU VAISSEAU ET S'ÉTIRE (Keko, 16/11 : « que l'essaim reste bien autour du vaisseau
  // quand pas d'ennemis à portée ; et quand des ennemis sont à portée, l'essaim se déforme et s'étend vers les ennemis ») :
  // le nuage, de `rayon`, est CENTRÉ SUR LE VAISSEAU (plus de ressort ni de traîne) ; vers les `bras` insectes à `portee`
  // les plus proches (le verrouillé d'abord), il ÉTEND UN BRAS, qui s'allonge en `deploiement` secondes et se rétracte de
  // même quand son insecte meurt ou s'éloigne. Un insecte au bout d'un bras tendu, ou dans le nuage, perd `dps` par
  // seconde (une morsure se signale toutes les `periode` secondes).
  // (… RENOMMÉ « LA NUÉE », ET SES DÉGÂTS SONT UN BUDGET — Keko, 17/11 : « l'essaim, c'est déjà le nom de la race » ; « la
  // nuée a un budget de X dégâts par seconde : si un seul ennemi est attaqué, il prend la totalité ; si deux, c'est divisé
  // par deux » : les insectes mordus en même temps — au bout d'un bras tendu, ou dans le nuage — se partagent `budget`
  // points par seconde, à parts égales)
  // (… ET SANS LIMITE D'INSECTES — Keko, 20/11 : « on va carrément enlever le système de bras : la nuée attaque autant
  // d'ennemis à portée, en divisant ses dégâts entre ceux-ci, sans limite d'ennemis » : plus de `bras` au plus ; elle
  // s'étend vers TOUS les insectes à `portee`, et tous ceux qu'elle mord se partagent `budget`)
  // (… ET UNE SEULE PORTÉE — Keko, 20/11 : « fusionner la zone et la portée de la nuée ; on va juste dire portée, et dès
  // qu'un ennemi est à portée, la nuée l'attaque ; pas besoin d'une zone où elle attaque et d'une zone où elle poursuit » :
  // tout insecte à `portee` est mordu TOUT DE SUITE ; les jets qui s'étendent vers lui ne sont plus qu'à l'image, et
  // `rayon` n'est plus que la taille du nuage dessiné autour du vaisseau)
  // (… ET ELLE SE NOURRIT — Keko, 20/11 : « la nuée est clairement en dessous : on prend beaucoup de risques, le vaisseau
  // est peu maniable, lent, proche des ennemis ; à chaque fois que la nuée inflige des dégâts, ses dégâts partagés et le
  // nombre de ses particules augmentent, et plus on passe de temps sans infliger de dégâts, plus ça diminue, avec un
  // maximum ; à chaque tic de dégâts, de 1 % par exemple » : `festin` — à chaque morsure signalée (toutes les `periode`
  // secondes), CHAQUE INSECTE MORDU ajoute `pas` à sa croissance, jusqu'à `max` ; une morsure sans personne à mordre en
  // retire `perte`. (… PUIS ELLE FOND VITE — Keko, 20/11 : « la taille de l'essaim doit diminuer beaucoup plus vite qu'elle
  // ne grossit : dans ce type de jeu, on est quasiment tout le temps en train d'infliger des dégâts, on doit vraiment punir
  // un joueur qui ne frappe plus avec la nuée ; en 3 secondes, l'essaim doit avoir rétréci » : plus de `perte` par
  // morsure ; sans personne à portée, elle perd tout son maximum en `fonte` secondes, en continu — 3, puis 5 : « l'essaim
  // diminue trop vite ; il peut passer de sa taille 100 % à sa taille minimale en 5 secondes » ; puis 10 : « elle réduit encore trop vite, en une
  // seconde ou deux sa taille a réduit énormément » — la fonte est linéaire, une nuée à moitié pleine fondait en 2,5 s.) Ses dégâts sont `budget` × (1 + croissance) ; la page en multiplie ses moucherons. *Les chiffres sont
  // de moi.*)
  nuee?: { rayon: number; budget: number; deploiement: number; periode: number; festin?: { pas: number; max: number; /** En combien de secondes sans rien à mordre elle perd tout (voir plus haut). */ fonte: number; /** Sa croissance au départ (0 ; `&festin=P` l'essaie). */ depart?: number } }
  /**
   * L'ÉCLOSION (la Nuée, SA VARIATION SUR COUP CRITIQUE — Keko, 27/11) : une morsure critique de la nuée POND dans l'insecte ;
   * s'il meurt dans les `delai` secondes, il éclate en un petit nuage, de `rayon`, qui mord `duree` secondes ce qui l'entoure
   * — `part` du budget de la nuée, partagé, avec son élément — et NE POND PAS : l'effet ne s'entretient pas seul. L'état est
   * `Ennemi.oeuf`, `Monde.eclosions`.
   */
  // (… ET IL SUIT LES ENNEMIS — Keko, 27/11 : « il faudrait que le nuage qui apparaît suive les ennemis et ne reste pas sur
  // place ; sinon, je trouve ça un peu trop faible » : il vole à `vitesse` vers l'insecte le plus proche de lui)
  // (… AUTANT DE LARVES QUE L'INSECTE ÉTAIT GROS — Keko, 27/11 : « beaucoup trop d'insectes par nuée ; 3 ou 4 par insecte tué
  // suffisent ; on peut déterminer le nombre par rapport à la taille de la cible tuée : un petit moucheron donnerait un seul
  // insecte, les plus gros jusqu'à 10 » : voir `larvesDe` ; `part` est la part du budget POUR QUATRE LARVES, chacune mord)
  eclosion?: { delai: number; duree: number; rayon: number; part: number; vitesse: number }
  /**
   * LA COUVÉE (la Nuée — Keko, 28/11 : « une nouvelle carte qui génère périodiquement ces mêmes petits insectes qui foncent
   * sur les ennemis proches ») : toutes les `tous` secondes — SON minuteur, que la carte « Cadence / durée » presse —, s'il y
   * a un insecte à `vue` du vaisseau, `larves` larves de l'Éclosion naissent sur lui et chassent `duree` secondes, à `vitesse`,
   * l'insecte le plus proche d'elles ; elles mordent ce qu'elles couvrent (`rayon`) — `part` du budget de la nuée POUR QUATRE
   * LARVES, avec son élément et ses critiques — et NE PONDENT PAS. Elles vivent dans `Monde.eclosions` (`couvee`).
   */
  couvee?: { tous: number; larves: number; duree: number; rayon: number; part: number; vitesse: number; vue: number }
  /**
   * LA REINE (la Nuée — Keko, 28/11 : « j'aime la reine, essayons ça ») : UN GROS INSECTE EN PLUS, qui tourne autour du
   * vaisseau ; il vole à `vitesse` se poser sur l'insecte LE PLUS RÉSISTANT à portée de la nuée — le verrouillé d'abord — et
   * le mord seul, `part` du budget de la nuée par seconde (fixe : la croissance de la nuée n'y fait rien), avec son élément
   * et ses critiques, tant qu'il vit et reste à `lache` fois la portée. Une seule reine, une seule proie. L'état est
   * `Monde.nuees[].reine`.
   */
  reine?: { part: number; vitesse: number; lache: number }
  /**
   * LES CHAROGNARDS (la Nuée — Keko, 28/11 : « on permet à la nuée de ramasser les cristaux, et les cristaux nourrissent la
   * nuée, un peu comme les ennemis : un confort de ramassage, et un moyen de nourrir la nuée en l'absence d'ennemis ») : un
   * cristal à portée de la nuée était pris par ses moucherons et rapporté, et la nourrissait.
   */
  // (… REFAITS — Keko, 28/11 : « il y a déjà le magnétisme qui ramasse les cristaux, ça ferait la même chose. Les ennemis qui
  // sont tués par la nuée rapportent immédiatement leurs cristaux sans les lâcher : directement absorbés, au lieu qu'on ait
  // besoin de les chercher sur place. Et en plus, on augmente le pourcentage de cristaux gagnés » : un insecte — pas une roche —
  // achevé par une morsure de la nuée, de ses larves, de sa fille ou de sa reine (`Ennemi.devore`) ne lâche pas ses cristaux :
  // ils comptent tout de suite, `bonus` en plus ; l'aimant, la plaque et le soin tombent comme avant)
  charognards?: { bonus: number }
  /**
   * L'ESSAIMAGE (la Nuée — Keko, 27/11 : « la durée augmente le temps du deuxième essaim ») : quand la nuée atteint sa taille
   * maximale (`festin.max`), elle SE DÉDOUBLE — elle retombe à mi-taille, et un second nuage, de `rayon`, part chasser seul
   * `duree` secondes (la carte « Cadence et durée » l'allonge) : il vole à `vitesse` vers l'insecte le plus proche de lui, à
   * `laisse` du vaisseau au plus, et mord ce qu'il couvre — `part` du budget de la nuée, partagé, avec son élément et ses
   * critiques. Un seul à la fois. L'état est `Monde.nueesFilles`.
   */
  // (… AUX MORSURES, PAS À LA TAILLE — Keko, 27/11 : « j'ai l'impression que l'essaimage ne se déclenche jamais » : mesuré, en
  // une minute de partie la nuée reste petite — un petit insecte meurt en trois morsures, et elle fond avant le suivant ; même
  // à 40 % de sa taille, elle n'y arrivait pas. Elle COMPTE SES MORSURES, sans fonte (`Monde.nuees[].repue`) : toutes les
  // `morsures`, elle se dédouble, et perd la moitié de sa taille)
  essaimage?: { duree: number; vitesse: number; rayon: number; part: number; laisse: number; morsures: number }
  /**
   * DES REJETONS (la troisième arme du Kraken, Keko, 16/11 : « on spawn un mini vaisseau qui est autonome et attaque les
   * ennemis, un genre de truc avec des tentacules qui flottent derrière lui et s'en sert pour attaquer ») : à sa cadence,
   * un insecte à `portee` du vaisseau, il POND un rejeton derrière lui — `max` à la fois, chacun vit `duree` secondes.
   * Un rejeton NAGE PAR À-COUPS (sa vitesse bat, comme une méduse), jusqu'à `vitesse`, en tournant de `acces` par
   * seconde vers ce qu'il veut : l'insecte le plus proche DE LUI à `vue` (le verrouillé d'abord) ; sans proie, la place
   * derrière le vaisseau. À `allonge` de sa proie, il la FOUETTE d'une tentacule : `degats`, toutes les `periode`
   * secondes. L'état est `Monde.rejetons`.
   */
  rejeton?: { max: number; duree: number; vitesse: number; acces: number; vue: number; allonge: number; periode: number }
  /**
   * LA MITOSE (les Rejetons, LEUR VARIATION SUR COUP CRITIQUE — Keko, 28/11) : le coup critique d'un rejeton le fait SE
   * DIVISER — un PETIT rejeton naît à côté de lui (`Rejeton.petit`), vit `duree` secondes et frappe à `part` des dégâts.
   * Un petit ne se divise pas, `max` petits à la fois, et ils ne comptent pas dans les `rejeton.max`.
   */
  mitose?: { duree: number; part: number; max: number }
  /**
   * L'ALPHA (les Rejetons — Keko, 28/11 : « un des rejetons actifs, toujours un actif, mais pas plus d'un, soit un rejeton
   * alpha qui fasse plus de dégâts. Mais c'est tout ») : parmi les rejetons en vie, UN — jamais plus, jamais un petit — est
   * l'alpha (`Rejeton.alpha`) et frappe `degats` fois plus fort ; mort, le plus ancien prend sa place.
   */
  alpha?: { degats: number }
  /**
   * LA LIGNÉE (les Rejetons — Keko, 28/11 : « ok pour la carte lignée ») : un rejeton — pas un petit — qui TUE un insecte
   * gagne `vie` secondes et GROSSIT de `pas` (taille et dégâts), jusqu'à `max` (1 : le double) ; sa vie entière ne dépasse
   * pas `plafond` secondes. L'état est `Rejeton.lignee`, `Rejeton.sursis`.
   */
  lignee?: { vie: number; pas: number; max: number; plafond: number }
  /**
   * LES FAUCHEURS (les Rejetons — Keko, 28/11 : « un peu comme les tentacules du Kraken, le rejeton fait des slashes de zone ;
   * ce qui permettrait d'avoir au moins une carte qui joue sur les effets de zone ») : son coup devient UN SLASH — un arc de
   * `rayon`, ouvert de `ouverture` de part et d'autre de sa proie —, qui frappe tout ce qu'il couvre, roches comprises, à
   * `part` des dégâts ; chacun tire son critique. La carte « Zone / portée » grandit son rayon.
   */
  faux?: { rayon: number; ouverture: number; part: number }
  /**
   * LE SACRIFICE (les Rejetons — Keko, 28/11 : « je propose le dernier souffle, où le rejeton fait une attaque kamikaze
   * explosive ») : À LA FIN DE SA VIE, un rejeton — pas un petit — ne s'éteint pas : il SE RUE (`Rejeton.ruee`), à `vitesse`,
   * sur l'insecte le plus proche de lui (le verrouillé d'abord) à `vue`, et EXPLOSE au contact — ou au bout de `elan`
   * secondes — : `part` fois ses dégâts à tout ce qui est à `rayon`, roches comprises, avec son élément ; chacun tire son
   * critique. Sans insecte en vue, il s'éteint comme avant. Une explosion par rejeton ; elle ne nourrit ni Mitose ni Lignée.
   */
  sacrifice?: { rayon: number; part: number; vitesse: number; elan: number; vue: number }
  /**
   * UN CRACHAT D'ACIDE (la première arme de la Vouivre, Keko, 16/11 : « un vaisseau alien organique spécialisé dans la
   * corrosion et le toxique ; un crachat : un cône d'acide craché devant, qui laisse une trace — une flaque conique ; le
   * crachat et la flaque infligent le statut ACIDE, qui inflige des dégâts faibles mais augmente les dégâts subis de
   * toutes les sources ») : à sa cadence, un insecte à `portee` (le verrouillé d'abord, sinon le plus proche), il crache
   * de la bouche vers lui un CÔNE de demi-angle `cone`, long de `portee` : tout insecte dedans perd `degats` et est
   * RONGÉ. Le cône laisse au sol UNE FLAQUE de même forme, qui vit `duree` secondes : tout insecte dedans est rongé.
   * L'ACIDE (`Ennemi.acide`) dure `acide.duree` secondes après le dernier contact : l'insecte perd `acide.dps` par seconde,
   * et TOUT CE QU'IL PERD D'AUTRE, DE TOUTES LES SOURCES, est majoré de `acide.bonus` (une part : 0,35 = 35 % de plus).
   * L'état est `Monde.flaquesAcides`.
   */
  crachat?: { cone: number; duree: number; acide: { duree: number; dps: number; bonus: number } }
  /**
   * DES MINES D'ACIDE (la deuxième arme de la Vouivre, Keko, 16/11 : « des mines : elle lance en cloche depuis son dos des
   * bulles, des pustules d'acide, qui explosent à courte distance des ennemis : une explosion de gaz qui fait des dégâts
   * et infecte — la corrosion ») : à sa cadence, elle LANCE EN CLOCHE une pustule depuis son dos (… PUIS AU SOL, SANS
   * CIBLE, EN PERMANENCE : autour d'elle, entre `portee` × 0,45 et `portee`, voir `menerLesMines`) ; la pustule vole `vol` secondes, se pose et ATTEND, `duree` secondes au plus — `max` à la fois
   * (la plus vieille saute). Posée, dès qu'un insecte entre dans sa zone — à moins de `rayon` —, elle ÉCLATE EN GAZ : tout
   * insecte à moins de `rayon` perd `degats` et est RONGÉ (`acide`, comme le crachat). L'état est `Monde.mines`.
   */
  // (… ET ELLE ÉCLATE DÈS QU'UN INSECTE ENTRE DANS SA ZONE D'EFFET — Keko, 16/11 : le déclenchement, c'est le `rayon`)
  // (… PUIS ELLES EMPOISONNENT — Keko, 19/11 : « les mines de la Vouivre doivent appliquer l'état empoisonné » : plus
  // l'acide du crachat, `poison` — voir `Ennemi.poison`)
  mine?: { max: number; duree: number; vol: number; rayon: number; poison?: { duree: number; dps: number }; /** Son gaz RONGE (Keko, 21/11 : l'effet corrosif, la vulnérabilité, à la place des dégâts du poison). */ corrosion?: { duree: number; bonus: number } }
  /**
   * UN FLÉAU D'ARMES (la troisième arme de l'Ingénieur, à la place des balises — gardées pour un futur vaisseau ; Keko,
   * 16/11 : « une chaîne reliée au vaisseau qui tourne autour de lui, et au bout de la chaîne une grosse massue avec des
   * pics, en mode fléau d'armes ; le fléau fait le tour du vaisseau et blesse les ennemis sur sa route ») : une MASSE au
   * bout d'une chaîne de `longueur`, qui TOURNE autour du vaisseau à `vitesse` (rad/s). Elle a son INERTIE : poussée
   * tangentiellement vers sa vitesse de rotation, la chaîne la tient à sa longueur — quand le vaisseau file, elle traîne
   * derrière, puis reprend son tour. Tout insecte à moins de `rayon` d'elle prend `degats`, une fois toutes les `rebond`
   * secondes au plus. L'état est `Monde.fleaux`.
   */
  // (… PUIS UNE PRISE PLUS LARGE QUE LA BOULE, ET UNE CHAÎNE QUI FRAPPE AUSSI — Keko, 16/11 : « que la boule ait une hitbox un
  // peu plus grosse, et que la chaîne fasse aussi des dégâts, moins forts que la boule ») : la masse touche à `prise` (sa
  // taille dessinée reste `rayon`) ; un insecte à moins de `chaine.epaisseur` de la chaîne prend `chaine.degats`, une
  // fois toutes les `rebond` secondes au plus — jamais au même pas qu'un coup de masse)
  // (… ET LE CONTREPOIDS — Keko, 08/12 : « j'aime bien l'idée » : la chaîne traverse le vaisseau et porte, à son autre
  // bout, une seconde masse plus petite, `taille` fois la première (sa taille et sa prise), qui frappe à `part` de ses
  // dégâts ; elle tourne en miroir, à l'opposé de la grande, au bout d'un bras de `bras` fois la chaîne (Keko : « réduire
  // un peu sa taille et sa longueur, histoire de mieux les différencier ») ; la chaîne frappe sur toute sa longueur, des
  // deux côtés)
  fleau?: { longueur: number; vitesse: number; rayon: number; prise: number; rebond: number; chaine: {
      degats: number
      epaisseur: number
      /** LA CHAÎNE LOURDE (Keko, 08/12 : « ok pour chaîne lourde ») : une chaîne d'ancre, plus épaisse (la carte double `epaisseur`), qui frappe à cette part des dégâts de la masse au lieu de `degats`. */
      lourde?: number
    }
    /**
     * L'ENCLUME (Keko, 08/12 : « ok pour enclume » — la carte contre les gros) : chaque coup de la MASSE sur un même ennemi
     * frappe `pas` fois plus fort que le précédent (1,2 : +20 %), jusqu'à `max` (×3) ; la suite repart de zéro s'il n'a pas
     * été frappé par elle depuis `oubli` s (voir `Fleau.enclume`).
     */
    enclume?: { pas: number; max: number; oubli: number }
    contrepoids?: { taille: number; part: number; bras: number }
    /**
     * LE BOMBARDEMENT (Keko, 08/12 : « faire tomber du ciel des grosses boules à piques, une version un peu grossie du
     * fléau avec des pics plus épais, sur les ennemis aux alentours, régulièrement, avec une cadence assez lente… une
     * petite onde de zone ») : toutes les `tous` secondes (la carte Cadence / durée les presse), une grosse masse tombe du
     * ciel sur un ennemi tiré au hasard à `vue` du vaisseau ; elle le suit pendant sa chute (`delai` s) et frappe, en
     * touchant le sol, tout ce qui est à `rayon` (la carte Zone / portée l'élargit), à `part` des dégâts de la masse ;
     * la Grêle la givre. Personne à `vue` : elle attend.
     */
    chute?: { tous: number; rayon: number; part: number; vue: number; delai: number }
    /**
     * L'AVERSE, SA VARIATION SUR COUP CRITIQUE (Keko, 08/12 : « ok pour Averse ») : un critique de la masse, de la chaîne ou
     * du contrepoids appelle du ciel, sur l'ennemi touché, une petite masse — la chute de la Massue (`chute`), à `taille`
     * fois sa taille dessinée, qui frappe à `rayon` (la carte Zone / portée l'élargit) et à `part` des dégâts de la masse,
     * en `delai` s ; avec ou sans la carte Massue. Ses coups ne rappellent pas d'averse.
     */
    averse?: { rayon: number; part: number; delai: number; taille: number } }
  /**
   * DES PARASITES (la troisième arme de la Vouivre, Keko, 16/11 : « ok pour le parasite, mais il ne saute que sur une
   * seule autre cible à sa mort ») : à sa cadence, un insecte à `portee` qui n'en porte pas (le verrouillé d'abord, sinon
   * le plus proche), elle crache une LARVE vers lui — `max` à la fois. La larve vole à `vitesse`, à tête chercheuse ; au
   * contact elle S'ACCROCHE et ronge son hôte : `dps` par seconde, et l'ACIDE (`acide`, tenu tant qu'elle y est). À LA MORT
   * DE SON HÔTE, elle SAUTE sur UN seul autre insecte — le plus proche à moins de `saut` qui n'en porte pas — ; s'il n'y en
   * a pas, ou qu'elle ne l'atteint pas en `vie` secondes, elle meurt. L'état est `Monde.parasites`.
   * (… SANS POISON — Keko, 18/11 : « je ne voudrais pas que ce soit des parasites de poison ; plutôt de petits cerveaux
   * avec des dents qui s'accrochent, un peu comme les métroïdes » : l'acide est facultatif, celui du Ver n'en a plus — il
   * ne fait que dévorer, `dps`)
   */
  parasite?: { max: number; dps: number; saut: number; vie: number; acide?: { duree: number; dps: number; bonus: number } }
  /**
   * LE DRAIN D'ÂME (le Néant, Keko, 17/11 : « l'effet Soul Drain de pixelfx : ça touchera tous les ennemis à portée et ça
   * drainera la vie vers le vaisseau ; cette attaque aura la particularité de recharger plus vite la corruption que les
   * autres attaques ») : tout insecte à moins de `rayon` du vaisseau perd `dps` par seconde, sans cesse (comme l'aura) ;
   * et LA VIE DRAINÉE PURGE LA CORRUPTION : chaque point pris en purge `purge` — en continu, quand un insecte abattu par
   * une autre arme n'en purge que `corruption.purge`, une fois.
   * (… DEUX INSECTES À LA FOIS AU PLUS — Keko, 17/11 : « on va limiter le drain d'âme à deux ennemis simultanément ; avec
   * les améliorations durant une run, on pourra augmenter ce nombre » : `cibles` — le verrouillé d'abord, puis les plus
   * proches)
   * (… ET IL ACCROCHE — Keko, 17/11 : « le drain accroche les cibles et continue d'être actif quand on s'éloigne ; la
   * portée ne sert qu'à accrocher la cible, et peu importe la distance, le drain continue » : un insecte à moins de `rayon`
   * est ACCROCHÉ — `cibles` liens à la fois — et le lien tient, à toute distance, jusqu'à sa mort ; alors la place se
   * libère pour le prochain qui passe à portée. L'état est `Monde.liens` ; voir `liesAuDrain`)
   */
  // (… PUIS SANS LIMITE — Keko, 17/11 : « enlever la limite à deux ennemis ; autant d'ennemis que possible, du moment qu'ils
  // ont été dans la zone, ils sont pris dans le drain » : `cibles` absent, tout ce qui passe à portée est accroché)
  drain?: { rayon: number; dps: number; cibles?: number }
  /**
   * LES VRILLES D'OMBRE (le Néant, Keko, 17/11 : « l'effet Shadow Tendrils de pixelfx : on crée une tentacule dans un
   * endroit aléatoire autour du vaisseau, et ce tentacule attaque les ennemis proches ») : à sa cadence, un insecte à
   * `portee` du vaisseau, UNE VRILLE sort d'une flaque d'ombre en un point tiré au hasard autour de lui, entre `pres` et
   * `loin` — `max` à la fois (la plus vieille rentre) ; elle vit `duree` secondes, IMMOBILE (le vaisseau peut la quitter).
   * PUIS ELLE SAISIT AU LIEU DE FOUETTER (Keko, 17/11 : « ça ressemble trop aux tourelles de l'ingénieur ; la tentacule
   * saisit un ennemi et s'enroule autour de lui ; les petits ennemis sont immobilisés sur place et subissent des dégâts
   * par seconde ; un ennemi trop grand, un mini-boss ou un boss, elle le saisit mais ne l'immobilise plus ; et s'il
   * s'éloigne hors de sa portée, il subit des dégâts au moment où il la quitte ») : sortie (`sortie` secondes), libre,
   * elle SAISIT l'insecte le plus proche d'elle à moins de `allonge` qu'aucune autre ne tient (le verrouillé d'abord) ;
   * elle le serre : `dps` par seconde (signalé toutes les `periode` secondes) ; UN PETIT est IMMOBILISÉ (`Ennemi.tenuA`),
   * UN GRAND (`Ennemi.grand`) avance encore — s'il sort de `allonge`, il S'ARRACHE : `arrache` points d'un coup, et elle le
   * lâche. Sa proie morte ou partie, elle en saisit une autre. L'état est `Monde.vrilles`.
   */
  vrille?: { max: number; duree: number; pres: number; loin: number; allonge: number; sortie: number; dps: number; periode: number; arrache: number }
  /**
   * L'HYPERCUBE (la première arme du Tesseract, Keko, 18/11 : « il lance un cube en quatre dimensions, un peu comme sa
   * propre structure, en cloche, qui rebondit trois fois ; à chaque fois qu'il rebondit, il inflige une petite zone de
   * dégâts ») : à sa cadence, sur un insecte à `portee` (le verrouillé d'abord, sinon le plus proche), il LANCE EN CLOCHE
   * un hypercube là où l'insecte sera à sa chute (`vol` secondes plus tard). Il touche le sol `rebonds` fois : à chaque
   * contact, tout insecte à moins de `rayon` perd `degats` ; puis il REBONDIT plus loin, dans le sens de son lancer, de
   * `bond` — chaque bond `amorti` fois plus court, et plus bref, que le précédent. Au dernier contact, il s'éteint. L'état
   * est `Monde.hypercubes`.
   * (… IL PORTE JUSQU'À SON DERNIER REBOND — Keko, 18/11 : « qu'il lance son cube en calculant la portée non pas du
   * premier rebond mais du dernier : si un ennemi est loin, il le lance quand même, quitte à ce qu'il rebondisse avant
   * l'ennemi » : il vise un insecte jusqu'à `portee` PLUS la longueur de tous ses bonds (`allongeDeLHypercube`) ; au-delà
   * de `portee`, son premier contact tombe en deçà, pour que LE PREMIER CONTACT QUI PEUT L'ATTEINDRE tombe sur lui.
   * … ET IL GROSSIT À CHAQUE REBOND — « on ajoute une dimension de taille : plus il rebondit, plus il grossit » : sa zone
   * est `croissance` fois plus large à chaque contact — `rayon` au premier, puis `rayon` × `croissance`, etc.)
   * (… PUIS TOUS SES BONDS ÉGAUX — Keko, 18/11 : « ne varie pas la portée du premier lancer ; chaque lancer et chaque
   * rebond font la même taille : la même distance X entre le vaisseau et le premier rebond, puis entre le premier et le
   * deuxième ; il tire dès qu'un ennemi est à portée du troisième rebond » : le lancer et chaque rebond font `bond` de
   * long et durent `vol` ; il tire sur un insecte à moins de `bond` × `rebonds`, vers là où il sera au contact qui
   * tombe le plus près de lui)
   * (… ET IL TOMBE SUR UN INSECTE PLUS PRÈS — Keko, 18/11 : « si l'ennemi est au-delà de la distance du premier lancer, on
   * lance à la distance max ; s'il est plus près, on lui lance dessus » : le lancer raccourcit jusqu'à lui, les rebonds
   * gardent leur longueur ; un insecte collé au vaisseau passait sous la cloche)
   * (… ET IL NE MANQUE PLUS SA CIBLE — Keko, 18/11 : « parfois je manque la cible alors qu'elle est à portée du premier
   * rebond ; qu'un ennemi à portée du premier rebond soit touché systématiquement ; hors de portée du premier, on ajuste
   * le tir pour que le deuxième le touche ; hors de portée du deuxième, pour que le troisième le touche » : un insecte
   * entre deux contacts — à 70, entre 50 et 100 — tombait dans le trou entre leurs zones. Le contact visé est le premier
   * qui peut l'atteindre (`vise`), et le LANCER RACCOURCIT pour que ce contact tombe sur lui (les rebonds gardent leur
   * longueur) ; puis LE CUBE LE SUIT : à chaque rebond avant le contact visé, il se réoriente vers là où l'insecte sera
   * à ce contact, et pendant le bond qui doit le toucher, son point de chute suit l'insecte, d'un quart de bond au plus
   * au-delà de sa longueur)
   * (… PUIS SA TRAJECTOIRE RESTE DROITE — Keko, 18/11 : « j'aurais voulu que la trajectoire reste droite, que le cube ne
   * change pas de trajectoire ; on garde ça pour des améliorations en run » : le suivi n'est plus que derrière `suit`,
   * éteint ; le lancer réglé sur le contact visé, lui, reste)
   */
  hypercube?: { rebonds: number; rayon: number; vol: number; bond: number; croissance: number; /** LE CUBE SUIT SA CIBLE (pour une amélioration en run) : réorienté à chaque rebond, son point de chute qui la suit. */ suit?: boolean }
  /**
   * LE DÉ DU DESTIN (la deuxième arme du Tesseract, Keko, 18/11 : « un cube en 4D, un peu comme le vaisseau, au-dessus du
   * champ de bataille, et on lui attribue un chiffre aléatoire, comme un D6 : on lance un dé de 1 à 6 qui tourne avec une
   * petite animation, et ensuite il s'abat sous la forme d'un dé en 4D sur un ennemi ; un peu le sort de la comète, sauf
   * qu'il s'abat dans une zone d'effet : tous les ennemis dans la zone subissent des dégâts plus ou moins importants en
   * fonction du chiffre tiré ») : à la cadence, un insecte à `portee` (le verrouillé d'abord, sinon le plus proche), un
   * dé paraît au-dessus de lui ; son chiffre, de 1 à 6, est TIRÉ AU LANCER (seedé) ; il ROULE `roule` secondes en l'air,
   * puis S'ABAT en `chute` secondes. Jusqu'à l'impact il reste au-dessus de son insecte et le suit, comme la météore (mort
   * avant, il tombe où il était) ; à l'impact, TOUT INSECTE À MOINS DE `rayon` perd `degats` × LE CHIFFRE. L'état est
   * `Monde.des`.
   * (… ET SA ZONE SUIT LE CHIFFRE — Keko, 18/11 : « on peut corréler le chiffre du dé avec la grandeur de la zone ; la
   * zone actuelle correspondrait à un chiffre de 4 ; plus petite, c'est un chiffre plus petit, plus grosse, un chiffre
   * plus gros » : `rayon` est la zone d'un 4, chaque point de plus ou de moins l'élargit ou la resserre de `pas` —
   * `zoneDuDe`)
   */
  /**
   * UN TIR QUI NE MANQUE PAS (le canon laser du Chasseur, Keko, 18/11 : « un tir de laser à la Star Wars, vert, très
   * rapide, qui touche systématiquement une cible : il ne faut pas qu'on loupe la cible ») : l'obus part ACCROCHÉ à
   * l'insecte qu'il vise (`Obus.verrou`) et, à chaque pas, file droit vers là où il est ; plus près qu'un pas, il le touche.
   * Sa cible morte avant, il continue tout droit.
   */
  infaillible?: boolean
  /**
   * LES CARTES SPÉCIALES (Keko, 22/11 : « tous les 5 niveaux, des cartes spéciales qui modifient fondamentalement l'arme en
   * cours, voire lui ajoutent des effets ou des tirs ; dans les survivors, on accumule plusieurs armes » — voir
   * `MUTATIONS` dans `talents.ts`) : `ajoutee`, une arme AJOUTÉE par l'une d'elles (elle ne tire pas à tour de rôle avec
   * les ailes) ; `tousSens`, elle tire tout autour (pas seulement devant le nez) ; `gerbe`, chaque tir part en
   * `nombre` obus écartés de `ecart` radians ; `perforant`, ses obus traversent ; `ricochet`, ils rebondissent sur
   * `rebonds` autres ennemis à `portee`, à `part` de leurs dégâts ; `incendiaire`, ce qu'ils touchent brûle `duree`
   * secondes à `dps` ; `fragments`, son explosion projette des éclats tout autour.
   */
  ajoutee?: boolean
  tousSens?: boolean
  gerbe?: { nombre: number; ecart: number }
  /**
   * DEUX TIRS DE CÔTÉ (la carte « Triple rail » du railgun — Keko, 24/11 : « deux autres traits plus petits sont tirés en
   * plus du principal, ils partent du même endroit mais avec un angle différent ») : à ± `angle` (en radians) du tir,
   * `part` de ses dégâts, une balle `calibre` fois la sienne.
   */
  cotes?: { angle: number; part: number; calibre: number }
  /**
   * EN RAFALE (la carte « Rafale » du canon laser, Keko, 23/11 : « à la place de tirer un seul gros laser, l'avion va tirer
   * des rafales de trois lasers ; il faut que le total des trois fasse plus de dégâts que le laser seul ») : `nombre` tirs
   * à la suite, à `intervalle` secondes l'un de l'autre, chacun visant sa cible à nouveau ; puis la cadence de l'arme. Les
   * ailes alternent à la fin d'une rafale, pas entre ses tirs (`Monde.rafales` : où en est la rafale de chaque arme).
   * (… PUIS ENTRE LES AILES — Keko, 23/11 : « des rafales de 4 tirs en alternant aile gauche, aile droite, chacune des ailes
   * tire 2 fois ; exactement le même fonctionnement que le laser normal, sauf qu'on tire 4 coups plus rapides, et chaque
   * coup peut avoir une cible différente » : une arme qui tire À TOUR DE RÔLE AVEC LES AUTRES AILES partage sa rafale avec
   * elles — `Monde.rafaleDesAiles` — : après chaque tir, l'autre aile tire `intervalle` plus tard ; au bout de `nombre`,
   * toutes attendent la cadence de l'arme. Chaque tir choisit sa cible, comme un tir ordinaire. Essayé avant : trois tirs
   * sur la même cible, qui partaient même la cible morte.)
   */
  rafale?: { nombre: number; intervalle: number }
  /**
   * UN LASER CONCENTRÉ (la carte « Concentration » du canon laser, à la place de la rafale — Keko, 23/11 : « plutôt
   * qu'un seul tir de laser, un laser un peu comme celui du Prisme, mais qui dure un temps limité : on concentre un rayon
   * pendant un court instant sur la cible, et le temps total de concentration inflige plus de dégâts qu'un seul tir ») :
   * au lieu d'un obus, chaque tir accroche UN RAYON de la bouche de l'arme à sa cible, pendant `duree` secondes ; il la
   * ronge de `degats` EN TOUT, répartis sur sa durée ; il s'éteint plus tôt si elle meurt ou passe à plus d'une fois et
   * demie la portée. L'état est `Monde.faisceaux`.
   * (… QUI RICOCHE — Keko, 23/11 : « les deux améliorations ensemble, le laser sur la durée et le ricochet » : sans obus,
   * le ricochet ne faisait rien ; avec `ricochet`, LE RAYON REBONDIT de sa cible vers l'insecte le plus proche à `portee`
   * — pas celui qu'il quitte, comme le ricochet d'un tir —, à `part` de ce qu'il ronge, puis de celui-là au suivant, `rebonds`
   * fois ; refait à chaque image, la chaîne suit la mêlée.)
   */
  concentre?: { duree: number }
  /**
   * LES DEUX AILES À LA FOIS (la carte « Double laser » — d'abord « Tir double » — du canon laser, à la place de « Perforant » — Keko, 23/11 : « une
   * variation où, à chaque fois qu'on tire, les deux canons des deux ailes tirent en même temps ») : les ailes ne tirent
   * plus à tour de rôle (voir `ConfigVaisseau.alternance`) — au rythme où l'une puis l'autre tirait, TOUTES LES AILES
   * JUMELÉES TIRENT ENSEMBLE, chacune sur sa cible, avec tout ce que le tir porte. La première qui tire entraîne les autres
   * (`Monde.salveDesAiles`) ; une aile qui ne l'est pas garde son tour.
   */
  jumele?: boolean
  perforant?: boolean
  /**
   * LE RAILGUN DE L'EMPIRE (Keko, 22/11 : « un projectile très rapide qui laisse une traînée — juste visuelle — et qui
   * perd en dégâts à chaque cible traversée ; ça suffit à le distinguer » de la Désintégration du Prisme, un trait
   * instantané) : un tir qui traverse (perforant) garde part de ses dégâts après chaque insecte touché ; son corps
   * touche à calibre au-delà du bord d'un insecte (1,5 sinon), et sa course se suit d'un bout à l'autre du pas — il va
   * si vite qu'il sauterait par-dessus ; les éclats d'une variation partent de chaque insecte traversé.
   */
  balle?: { part: number; calibre: number }
  ricochet?: { rebonds: number; portee: number; part: number }
  incendiaire?: { duree: number; dps: number }
  /**
   * CORROSIF (la carte « Corrosif » du canon laser, à la place de « Cryogénique » — Keko, 23/11 : « plutôt que cryogénie, on
   * va donner un effet corrosif au laser ») : ce qu'il touche est RONGÉ `duree` secondes — tout ce qu'il perd d'autre, de
   * toutes les sources, est majoré de `bonus` (voir `Ennemi.acide`, `ronger`) ; sans dégâts sur la durée. Ses tirs, son
   * rayon concentré et ses rebonds rongent ; les cartes « Corrosion » grandissent `bonus`.
   */
  corrosif?: { duree: number; bonus: number }
  /**
   * L'ÉLECTROCUTION (Keko, 24/11 : « quand une attaque électrique — du Sentinelle principalement — touche un ennemi, on lui
   * met un état d'électrocution ; à chaque fois qu'il subit des dégâts directs — pas ceux d'un effet sur la durée —, il a un
   * pourcentage de chance de créer un petit arc électrique sur un ennemi proche, de lui infliger des dégâts et de lui
   * appliquer électrocution également ») : ce que l'arme touche est électrocuté `duree` secondes (voir `dureeDEtat`) ; à
   * chaque coup direct qu'il prend, une chance `chance` qu'un arc saute, à `saut` au plus, sur l'ennemi le plus proche :
   * `degats`, et électrocuté à son tour (voir `Ennemi.electrocute`, `propagerLElectrocution`). Les cartes « Électrocution »
   * grandissent `chance`.
   */
  electrocution?: { duree: number; chance: number; degats: number; saut: number }
  /**
   * UNE DÉTONATION SUR COUP CRITIQUE (la carte « Détonation » du canon laser — Keko, 23/11 : « dans chaque variation
   * d'armes, on va en mettre une qui se déclenche en cas de coup critique ; quand un laser fait un coup critique — ses
   * dégâts directs ou ceux d'un de ses ricochets, pas la zone de l'impulsion —, on déclenche une explosion dans la zone qui
   * inflige 200 % des dégâts du critique, et peut elle aussi être critique ») : un coup critique de l'arme fait exploser,
   * autour de l'insecte touché, une zone de `rayon` (la carte « Portée » l'agrandit) ; tout ce qui est dedans, sauf lui,
   * perd `part` fois les dégâts du critique — et chacun peut être critique à son tour. Avec la concentration, un rayon
   * critique détone à son départ, de `part` fois tout ce qu'il ronge.
   */
  detonation?: { rayon: number; part: number }
  /**
   * LA SURCHAUFFE (le canon laser, Keko, 30/11 — voir `MUTATIONS`) : chaque tir sur la même cible que le précédent fait
   * `pas` de dégâts de plus, jusqu'à `max` de plus (0,2 et 2 : +20 %, jusqu'à +200 % au dixième d'affilée) ; une autre
   * cible, et elle retombe. Seul le coup direct monte — pas les rebonds du Ricochet (`Obus.brut`). Le tir grossit et
   * blanchit avec elle (`Obus.chauffe`). L'état : `Monde.surchauffes`.
   */
  surchauffe?: { pas: number; max: number }
  /**
   * L'EXÉCUTION (la carte « Exécution » du railgun, sa carte sur coup critique, à la place d'« Incendiaire » — Keko, 23/11 :
   * « les coups critiques tuent instantanément les ennemis faibles ; un coup critique au railgun détruit tous les monstres
   * qui ne sont pas des mini-boss ou des boss ») : un tir critique de l'arme abat net chaque insecte qu'il touche, sauf un
   * grand (`Ennemi.grand`, mini-boss ou boss : il prend le coup) ; une roche prend le coup aussi. Le critique se tire au
   * départ du tir : une balle critique exécute toute sa ligne.
   */
  execute?: boolean
  /**
   * LE SILLON ÉLECTRIQUE (la carte « Sillon » du railgun, à la place de « Rail jumeau » — Keko, 23/11 : « la traînée du
   * railgun laisse un sillon électrique — et de gel si on a Cryogénie ») : là où la balle passe, elle laisse un sillon qui
   * crépite `duree` secondes ; tout insecte dedans (à `largeur` de sa course, plus son rayon) perd `part` fois les dégâts
   * de l'arme par seconde — et, si l'arme gèle (`gel`), il est gelé. L'état est `Monde.sillons`.
   */
  sillon?: { duree: number; part: number; largeur: number }
  fragments?: { nombre: number; degats: number; vitesse: number; vie: number }
  de?: { roule: number; chute: number; /** La zone d'un 4. */ rayon: number; /** Ce que chaque point du dé ajoute à la zone (ou lui retire, sous 4). */ pas: number }
  /**
   * LA COUPE (la troisième arme du Tesseract, Keko, 18/11 : « je voudrais bien voir ce que ça donne visuellement, la
   * coupe » — de mes idées : un objet de plus de dimensions qui traverse notre plan n'y paraît que par tranches) : à la
   * cadence, un insecte à `portee` (le verrouillé d'abord, sinon celui qui a le plus de voisins à moins de `rayon`), UN
   * CUBE TRAVERSE LE PLAN DU JEU EN BIAIS, là où il est, en `duree` secondes — le plan perpendiculaire à sa grande
   * diagonale : on n'en voit que LA COUPE (`coupeDUnCube`), un point qui s'ouvre en triangle, devient hexagone, se
   * referme en triangle retourné, puis en point ; elle tourne sur elle-même (`tour` radians par seconde) et son plus
   * grand sommet est à `rayon`. Toutes les `periode` secondes, TOUT INSECTE DANS LA COUPE (à son rayon près) perd
   * `degats`. Elle ne bouge pas. L'état est `Monde.coupes`.
   * (… ET SON POINT FINAL FRAPPE FORT — Keko, 18/11 : « quand la zone se referme en un seul point, la cible sous ce point
   * prend des dégâts très importants ; ça rend la zone un peu différente, et sur les boss, qui prennent beaucoup de place,
   * ça lui permet d'être efficace » : quand la tranche se referme, tout insecte dont le corps couvre son centre perd
   * `fin` d'un coup)
   */
  coupe?: { duree: number; rayon: number; periode: number; tour: number; /** Le coup du point final, à ce qui est dessous. */ fin: number }
  // (SA CIBLE MORTE, il ne reprend qu'un insecte à moins de `reprise` de lui, et repart en zigzag — voir `traquer`)
  // (`taille` : leur taille à l'écran — les mini-missiles du Déluge, plus petits que le missile, voir `Obus.taille`)
  essaim?: { nombre: number; eventail: number; acces: number; pointe: number; braquage: number; chaos: number; pas: number; calme: number; reprise: number; taille?: number }
  /**
   * UN TIR QUI ZIGZAGUE ET ACCÉLÈRE (le missile du chasseur au vortex — Keko, 26/11 : « les trajectoires des missiles du
   * déluge font beaucoup plus missiles que les missiles de base ; on va passer la trajectoire des missiles de base d'une
   * manière similaire, avec les espèces de zigzags un petit peu ; les faire zigzaguer lentement au début, comme leur vitesse
   * actuelle, et les accélérer au fur et à mesure, comme un vrai missile ») : le vol de l'essaim (voir `traquer`), d'un seul
   * missile, accroché à la cible du tir — il part à sa vitesse, monte à `pointe` (`acces` × âge²), ses écarts s'éteignent
   * en `calme`. Voir `TRAJECTOIRE_DU_MISSILE`.
   */
  zigzag?: { acces: number; pointe: number; braquage: number; chaos: number; pas: number; calme: number; reprise: number; virage?: number }
}

export type Vaisseau = {
  x: number
  y: number
  vx: number
  vy: number
  /** Le cap du nez, en radians (0 vers la droite, −π/2 vers le haut). */
  cap: number
  /** La poussée en cours, 0 à 1 : la flamme du moteur la suit. */
  poussee: number
  /** Le chemin parcouru, en unités. */
  parcouru: number
  /** L'astéroïde contre lequel on était au pas précédent (`null` sinon) : un contact qui dure n'est pas un nouveau choc. */
  contact: number | null
}

/** Les trois minerais, du commun au rare. */
export const MINERAIS = ['fer', 'or', 'cristal'] as const
export type Minerai = (typeof MINERAIS)[number]
/** Tant de pépites de chaque minerai. */
export type Cargaison = Record<Minerai, number>
export const cargaisonVide = (): Cargaison => ({ fer: 0, or: 0, cristal: 0 })
/** Le nombre de pépites d'une cargaison. */
export const totalDe = (c: Cargaison): number => c.fer + c.or + c.cristal
/** Une roche : son minerai et sa richesse (0,25 à 1) disent ce qu'elle rend ; ses filons se voient dessus. */
/** UNE TEMPÊTE D'ASTÉROÏDES (voir `invasion.averse`) : sa droite — son départ (`x0`, `y0`), sa direction, sa longueur —, l'heure de son télégraphe, et ses roches. */
export type Averse = { id: number; x0: number; y0: number; dx: number; dy: number; longueur: number; /** La demi-largeur de sa bande : jusqu'au bord de sa roche la plus écartée. */ demi: number; nee: number; lancee?: boolean; roches: { rayon: number; retard: number; decale: number; graine: number; touche: boolean; /** Brisée sur une roche plus grosse, ou sur un grand — ou détruite par le joueur. */ brisee?: boolean; /** L'ennemi qui la porte, une fois partie. */ ennemi?: number }[] }
/** LES SORTES D'ÉVÉNEMENT (voir `invasion.progression.ordre`). */
export type SorteDEvenement = 'zone' | 'defense' | 'portails' | 'couveuse' | 'nids' | 'or' | 'capsules' | 'anneaux' | 'miniBoss'
/** UNE PORTE DE LA COURSE (voir `invasion.progression.anneaux`) : son milieu, et le cap de la course qui la traverse (la porte est en travers). */
export type PorteDeCourse = { x: number; y: number; a: number }
/** UN CIRCUIT DE LA COURSE : ses portes, d'où il part (tourné vers la première), combien sont passées. */
export type CircuitDeCourse = { portes: PorteDeCourse[]; depart: PorteDeCourse; passees: number }
/** UN OBJET À RAMASSER D'UN ÉVÉNEMENT — une pépite d'or, une capsule (voir `invasion.progression.or`, `.capsules`) : où il est, son élan. */
export type ObjetARamasser = { id: number; x: number; y: number; vx: number; vy: number }
/** UN TRAIT DU RAYON (voir `Monde.balayage.traits`) : sa ligne brisée, ce qu'il a frappé, les flaques qu'il a semées. */
export type TraitDuRayon = { pts: { x: number; y: number }[]; touches: number[]; posees: number; /** Sa force, ×1 au départ (voir `Arme.balayage.crescendo`). */ force?: number; /** Il part du miroir (voir `Arme.balayage.miroir`). */ miroir?: boolean; /** Il a passé le bout de son V : ce qu'il touche, il le touche de nouveau (voir `Arme.balayage.retour`). */ tourne?: boolean }
/** UN ŒUF XÉNOÏDE (voir `invasion.progression.couveuse`) : où il est, son élan, sa taille, son poids ; `lie` : le pilote qui le traîne ; `absorbe` : rendu à la couveuse. */
export type Oeuf = { id: number; x: number; y: number; vx: number; vy: number; taille: number; poids: number; lie?: number; absorbe?: boolean; /** Lâché par un coup (voir `lacherLesOeufs`) : il ne se lie à personne avant cet instant. */ libreA?: number }
/** UN ÉVÉNEMENT DE LA PARTIE (voir `invasion.progression`) : la balise, le dispositif, les portails, la couveuse, ou le boss. */
export type EvenementDeLaPartie =
  | { sorte: 'zone'; rang: number; x: number; y: number; rayon: number; tues: number; objectif: number; debut: number; fin: number }
  | { sorte: 'defense'; rang: number; x: number; y: number; pv: number; pvMax: number; debut: number; fin: number; prochainA: number }
  | { sorte: 'portails'; rang: number; x: number; y: number; rayon: number; portails: { x: number; y: number; charge: number; actif: boolean }[]; debut: number; fin: number }
  | { sorte: 'couveuse'; rang: number; x: number; y: number; oeufs: Oeuf[]; absorbes: number; objectif: number; debut: number; fin: number }
  | { sorte: 'nids'; rang: number; x: number; y: number; ids: number[]; detruits: number; debut: number; fin: number }
  | { sorte: 'or'; rang: number; x: number; y: number; roches: { id: number; x: number; y: number; /** Son rayon, et l'or qu'elle sème en éclatant (voir `progression.or`). */ rayon: number; or: number }[]; objets: ObjetARamasser[]; ramasses: number; objectif: number; debut: number; fin: number }
  | { sorte: 'capsules'; rang: number; x: number; y: number; objets: ObjetARamasser[]; ramasses: number; objectif: number; debut: number; fin: number }
  /** LA COURSE : ses portes dans l'ordre, leur largeur, combien sont passées ; `x`, `y` : la prochaine. */
  | { sorte: 'anneaux'; rang: number; x: number; y: number; /** Un circuit par joueur (voir `invasion.progression.anneaux`). */ circuits: CircuitDeCourse[]; largeur: number; debut: number; fin: number }
  | { sorte: 'boss'; rang: number; x: number; y: number; ids: number[]; debut: number }
  /** LE MINI-BOSS, l'événement du milieu de la partie (voir `progression.miniBoss`) : abattu, c'est réussi. */
  | { sorte: 'miniBoss'; rang: number; x: number; y: number; ids: number[]; debut: number }
export type Asteroide = { id: number; x: number; y: number; rayon: number; graine: number; angle0: number; vitesseAngulaire: number; minerai: Minerai; richesse: number }
/** Un laser posé sur sa roche : laquelle, le point d'impact, la part déjà creusée (0 à 1). *Il a visé le rival un temps ; la foreuse ne sert plus qu'aux roches (Keko).* */
export type Forage = { sorte: 'roche'; cible: number; x: number; y: number; part: number }
/** Les objets de race (voir `ConfigVaisseau.adn`), dans l'ordre de leurs tirages. */
export const OBJETS_DE_RACE = ['adn', 'cellule', 'vestige'] as const
export type ObjetDeRace = (typeof OBJETS_DE_RACE)[number]
export type Pepite = { id: number; x: number; y: number; vx: number; vy: number; graine: number; minerai: Minerai; /** Sa valeur (au vortex, en points d'expérience) : 1, 3 ou 10 — une petite, une moyenne, une grosse ; 1 si absente. */ valeur?: number; /** EMPORTÉ PAR L'ANNEAU D'UNE BOULE MAGNÉTIQUE (son id — voir `Arme.sphere.magnetisme`) : il se referme avec lui, et compte au centre. */ emportee?: number; /** L'AIMANT (voir `invasion.aimant`) : pris, il attire toutes les pépites. */ aimant?: boolean; /** Quand elle est tombée (une plaque : voir `invasion.plaqueTient`). */ neeA?: number
 /** UNE PLAQUE (voir `recuperation`) : prise, elle restaure une plaque cassée ; personne n'en manque, elle attend. */ plaque?: boolean; /** DU SUPER BLINDAGE (Ferraillage — voir `ConfigVaisseau.superPlaque`) : la plaque en répare deux. */ superPlaque?: boolean; /** UN OBJET DE RACE (voir `ConfigVaisseau.adn`). */ objet?: ObjetDeRace; /** UN SOIN (voir `invasion.soin`) : pris, il rend du blindage ; personne n'est blessé, il attend. */ soin?: boolean; /** UN SUPER CRISTAL, violet (voir `invasion.superCristal`) : sa `valeur` est la sienne. */ super?: boolean; /** LA PUCE D'UN COFFRE (voir `invasion.coffres`) : prise, tous les pilotes ont un choix de carte spéciale ; elle ne s'aimante pas. */ puce?: boolean; /** L'instant où l'aimant du JOUEUR l'a prise : elle ne le lâche plus (voir plus bas, « une pépite aimantée »). */ aimanteeA?: number; /** À plusieurs : le pilote qui l'aimante (voir `avancerLEquipage`). */ par?: number }
/** Un choc contre un astéroïde : où, et avec quelle vitesse normale (pour l'étincelle et la vibration). */
export type Choc = { x: number; y: number; force: number; asteroide: number; /** Le vaisseau a TRAVERSÉ la roche, trop légère pour lui : la part de sa vitesse qu'il y a laissée (roche ÷ vaisseau). */ perce?: number }
/** Un trait tiré par l'ennemi. */
/** (un trait du rival armé porte les dégâts de son arme, son nom, et s'il est guidé — absents : le trait d'avant, un point) */
export type Tir = { id: number; x: number; y: number; vx: number; vy: number; vie: number; degats?: number; guide?: boolean; arme?: string; /** Intercepté (voir `Arme.interception`) : il tombe à cet instant, quand la balle l'atteint. */ intercepteA?: number; /** Une bombe de mortier : son rayon. */ gros?: number; /** … et son éclatement : arrivée à `pres` du vaisseau, `n` éclats (voir `invasion.mortier`). */ eclat?: { pres: number; n: number; vitesse: number; vie: number; degats: number; /** Le rayon des éclats (la citadelle : plus gros que les crachats). */ gros?: number }; /** LE SAUT DE LA CITADELLE : son id — là où ce tir finit, elle se téléporte (voir `citadelle.attaques.saut`). */ saut?: number; /** IL TRAVERSE TOUT (le boulet du Léviathan) : ce qu'il a déjà blessé — les roches, le vaisseau — et la distance du vaisseau au-delà de laquelle il s'efface. */ transperce?: { roches: number[]; vaisseau: boolean; horsDeVue: number } }
/** Un obus du joueur : un trait qui porte des dégâts, de l'arme qui l'a tiré ; guidé, il tourne vers le rival. */
export type Obus = Tir & { degats: number; guide: boolean; arme: string; /** Tiré par cette tourelle (voir `Arme.pose`) ; `coordonne` : par la Coordination, il n'en relance pas. */ tourelle?: number; coordonne?: boolean; /** Ses ricochets qui restent (voir `Arme.ricochet`), ceux qu'il a déjà touchés (il ne les retouche pas en repartant). */ rebonds?: { n: number; portee: number; part: number }; deja?: number[]; /** Ses dégâts sans le coup critique : un rebond retire le sien (voir `Arme.ricochet`). */ brut?: number; /** Ce qu'il enflamme (voir `Arme.incendiaire`). */ brule?: { duree: number; dps: number }; /** Les éclats de son explosion (voir `Arme.fragments`). */ fragments?: { nombre: number; degats: number; vitesse: number; vie: number }; /** L'insecte auquel il est accroché (voir `Arme.infaillible`). */ verrou?: number; /** Un coup critique (le passif du labo) : ses dégâts sont déjà multipliés. */ critique?: boolean; /** Il explose (voir `Arme.zone`) ; son cœur frappe plus fort (voir `Arme.epicentre`). */ zone?: { rayon: number; degats: number; coeur?: { rayon: number; facteur: number } }; /** Il gèle ce qu'il touche (voir `Arme.gel`). */ gel?: { duree: number; ralenti: number }; /** Il ronge ce qu'il touche (voir `Arme.corrosif`). */ ronge?: { duree: number; bonus: number }; /** Il électrocute ce qu'il touche (voir `Arme.electrocution`). */ electrocution?: { duree: number; chance: number; degats: number; saut: number }; /** Il détone sur un coup critique (voir `Arme.detonation`). */ detonation?: { rayon: number; part: number }; /** Sa SURCHAUFFE, de 0 à 1 (voir `Arme.surchauffe`) : il grossit et blanchit avec elle. */ chauffe?: number; /** Critique, il exécute (voir `Arme.execute`). */ execute?: boolean; /** Il laisse un sillon (voir `Arme.sillon`) : sa durée, ce qu'il fait par seconde, sa largeur, son gel. */ sillon?: { duree: number; dps: number; largeur: number; gel?: { duree: number; ralenti: number }; electrocution?: { duree: number; chance: number; degats: number; saut: number } }; /** Il traverse (voir `Arme.salve`) : les insectes déjà touchés. */ perce?: number[]; /** Une balle de railgun (voir `Arme.balle`) : la part de ses dégâts qu'elle garde à chaque insecte traversé, son calibre. */ balle?: { part: number; calibre: number }; /** Il se brise au premier insecte touché en petits fragments, en cône derrière lui (voir `Arme.salve`). */ eclatement?: { nombre: number; cone: number; vitesse: number; vie: number; degats: number }; /** Un missile d'essaim (voir `Arme.essaim`) : sa cible, sa naissance, sa vitesse de départ, et comment il fonce. */ traque?: { cible: number; nee: number; v0: number; acces: number; pointe: number; braquage: number; chaos: number; pas: number; calme: number; reprise: number; /** Son plus petit rayon de virage (voir `traquer`) ; sans lui, il braque sur place. */ virage?: number; /** L'instant où il a repris une autre cible (la sienne morte) : son chaos repart de là. */ depuis?: number }; /** Une boule de napalm, lancée en cloche (voir `Arme.napalm`) : sa durée de vol au départ ; elle ne touche rien en vol. */ napalm?: NonNullable<Arme['napalm']>; vie0?: number; /** Un obus tiré en cloche (voir `Arme.cloche`) : il ne touche rien en vol, il explose en retombant. */ cloche?: boolean; /** Une grenade à retardement (voir `Arme.minuterie`) : son frein par seconde ; elle ne touche rien, elle explose au bout de sa vie. */ minuterie?: number; /** Il lâche des mini-obus au sommet de sa cloche (voir `Arme.grappe`). */ grappe?: { nombre: number; part: number; zone: number; ecart: number }; /** Ses critiques d'explosion en déclenchent de petites (voir `Arme.replique`). */ replique?: { rayon: number; part: number }; /** Sa taille à l'écran (un mini-obus de la grappe : 0,6). */ taille?: number; /** Son élément gagne toute sa zone quand il éclate, même au contact (l'obusier et ses drones — voir `elementsDansLaZone`). */ embrase?: boolean; /** Son explosion libère une onde de choc (voir `Arme.onde`). */ onde?: { portee: number; part: number; duree: number }; /** Une grenade téléguidée (voir `Arme.teleguidage`) : sa vitesse de chasse ; sa proie, et le côté de sa courbe. */ teleguidage?: { vitesse: number; cible?: number; courbe?: number }; /** Une grenade qui devient une mine (voir `Arme.amorce`) ; `armee`, elle l'est. */ amorce?: { duree: number; bonus: number; armee?: boolean }; /** Ses critiques d'explosion étourdissent (voir `Arme.etourdissement`). */ etourdissement?: { duree: number }; /** Il explose en chapelet (voir `Arme.chapelet`) ; `cap`, le sens de la ligne, posé à la première explosion. */ chapelet?: { nombre: number; delai: number; ecart: number; taille: number; part: number; cap?: number }; /** Ses critiques désignent (voir `Arme.designation`). */ designation?: { duree: number; bonus: number }; /** Ses critiques ripostent (voir `Arme.riposte`). */ riposte?: { nombre: number; part: number; vitesse: number }; /** Ses critiques rebondissent (voir `Arme.rebond`) : combien de fois encore. */ rebond?: { portee: number; reste: number }; /** Son explosion souffle un cône devant elle (voir `Arme.souffle`). */ souffle?: { allonge: number; ouverture: number; part: number }; /** Ses impacts critiques collent une mine (voir `Arme.ventouse`). */ ventouse?: { delai: number; rayon: number; part: number }; /** UN MISSILE DE SILO (voir `Arme.silo`) : sa cible, la durée de sa montée, et là où il retombera (la cible, tant qu'elle vit) ; `leger`, un missile de base tiré par le haut (voir `Arme.parLeHaut`) : son explosion est la sienne ; `dx`, `dy`, son point de chute à côté du centre de la cible. */ silo?: { cible: number; montee: number; tx: number; ty: number; leger?: boolean; dx?: number; dy?: number }; /** UNE MINE COLLÉE (voir `Arme.ventouse`) : l'insecte qu'elle suit, et sa place sur lui. */ collee?: { cible: number; dx: number; dy: number }; /** Une traçante (voir `Arme.tracante`) : elle se dessine en grosse balle lumineuse. */ tracante?: boolean; /** Une balle de Gatling (voir `Arme.gatling`) : elle se dessine en trait. */ trait?: boolean; /** UN OBUS DE LA TRIANGULATION SUR UN VRAI GROUPE (voir `Arme.triangulation`, `GROUPE_TRIANGULE`) : la page marque son point de chute. */ triangule?: boolean; /** Son BOUT PORTANT, de 0 à 1 (voir `Arme.boutPortant`) : elle se dessine plus vive. */ pres?: number; /** Combien d'insectes il touche au plus en traversant (voir `Arme.traverse`). */ traverse?: number; /** Une explosion suivante d'un chapelet (voir `Arme.chapelet`) : elle attend là où elle éclatera, rien ne se dessine. */ echo?: boolean; /** Un petit missile de l'escorte (voir `Arme.missiles`) : il se dessine en missile. */ missile?: boolean; /** Il implose avant d'exploser (voir `Arme.implosion`) ; `partie` : il a commencé. */ implosion?: { duree: number; etendue: number; part: number; partie?: boolean } }
/** Une bombe en vol (la capacité active d'essai). */
export type Bombe = Tir
/** Le rival : un vaisseau comme l'autre, des points, ce qu'il fait, sa roche, son laser, son prochain tir, son butin. */
export type Ennemi = {
  id: number
  corps: Vaisseau
  pv: number
  /** SA VIE QUAND ON L'A VU LA PREMIÈRE FOIS (sa vie pleine, à peu près) : les maîtrises Dégâts et Chance de critique s'y mesurent. */
  pv0?: number
  /** (`marche` et `aggro` : un insecte de l'invasion — il marche vers le portail, ou il chasse le joueur) */
  fait: 'mine' | 'chasse' | 'fuit' | 'marche' | 'aggro'
  /** Un insecte : jusqu'à quand il ne se laisse plus distraire ; sa prochaine morsure ; il a traversé le portail. */
  calmeA?: number
  /** LA DERNIÈRE FOIS QU'IL ÉTAIT SUR UNE FLAQUE DE NAPALM (voir `Arme.napalm.fournaise`). */
  surNapalmA?: number
  /** IL EST UNE TORCHE jusqu'à `jusque` (voir `Arme.napalm.torche`) : où il était, le chemin fait depuis la dernière flaque. */
  torche?: { jusque: number; x: number; y: number; parcouru: number }
  /** Son prochain critique dans une flaque de napalm, et la dernière fois qu'il y était (voir `TIC_DE_LA_FLAQUE`). */
  critFlaque?: { a: number; vu: number }
  /** L'obus qui l'aspire et depuis quand (voir `Arme.implosion`). */
  implose?: { obus: number; depuis: number }
  mordA?: number
  parti?: boolean
  /** UN SEGMENT DU LÉVIATHAN (voir `invasion.serpent`) : son rang (0, la tête) ; sa taille à lui ; sa vie pleine. */
  segment?: { rang: number; taille: number; pvMax: number; /** Né du trou noir : la plus grande taille qu'il a eue (voir `croissanceDuSegment`). */ croissance?: number }
  /** INVINCIBLE : ses points de vie reviennent, il ne meurt pas, les armes ne le visent pas d'elles-mêmes (le Léviathan, sauf sa queue). */
  invincible?: boolean
  /** LA SOURCE DU DERNIER COUP QUI L'A ENTAMÉ (voir `blesser`) : celle qui le tue. */
  dernierCoup?: string
  /** SOIGNÉ PAR UN GARDIEN À CE PAS (voir `invasion.gardien`) : lequel — il n'était pas à sa vie pleine. */
  soignePar?: number
  /** Quand ce segment du Léviathan a craché, à la salve (il rougit avant et pâlit après, au dessin). */
  crachatA?: number
  /** UN MINI-BOSS : quand son mouvement (le bond, la téléportation) est de nouveau prêt, et LE PILOTE QU'IL A PRIS POUR CIBLE en bondissant sur lui (à plusieurs — voir `colosse.attaques.bond`). */
  mouvementA?: number
  focus?: number
  /** LE COLOSSE : quand sa charge, et son onde, sont de nouveau prêtes (voir `colosse.attaques`). */
  chargeA?: number
  ondeA?: number
  /** UN ASSAILLANT DE LA DÉFENSE : il va au relais, pas au vaisseau (voir `invasion.progression.defense`). */
  assaut?: boolean
  /** … qui chasse le joueur venu à sa portée, plutôt que le dispositif (voir `defense.chasse`). */
  chasse?: boolean
  /** LE RAYONNEUR : la direction de sa bande, tant qu'il vise — elle suit le vaisseau, puis se fige (voir `invasion.rayonneur`). */
  rayonVise?: { dx: number; dy: number }
  /** LE CAP OÙ IL ERRE, le joueur abattu : tiré à sa mort, gardé jusqu'au retour (voir `conduireLInsecte`). */
  errance?: number
  /** UNE ROCHE D'UNE TEMPÊTE D'ASTÉROÏDES (voir `invasion.averse`) : laquelle, et son rang — menée le long de sa droite, pas par la dérive. */
  averse?: { id: number; k: number }
  roche: number | null
  forage: Forage | null
  tirA: number
  /** Le prochain tir de CHACUNE de ses armes, quand il en porte (`ennemi.armes`). */
  tirsA?: number[]
  /** IL BRÛLE (le lance-flammes) jusqu'à cet instant, à tant de points par seconde. */
  bruleA?: number
  dpsBrulure?: number
  dureeBrulure?: number
  /** SES CALCINATIONS EN COURS (voir `Arme.flamme.calcination`) : chacune, ses points par seconde jusqu'à sa fin ; elles se cumulent. */
  calcinations?: { dps: number; fin: number }[]
  /** LA FONTE : il est dans la flamme jusqu'à cet instant, et perd `bonus` de plus de toutes les sources (voir `Arme.flamme.fonte`). */
  fonte?: { jusque: number; bonus: number }
  /** IL EST GELÉ (le givre) jusqu'à cet instant, et avance à cette part de sa vitesse. */
  geleA?: number
  ralenti?: number
  /** IL EST RONGÉ PAR L'ACIDE (voir `Arme.crachat`) jusqu'à cet instant : il perd tant par seconde, et tout ce qu'il perd d'autre est majoré de cette part. */
  acide?: { jusque: number; dps: number; bonus: number }
  /** IL EST FIGÉ jusqu'à cet instant — pris dans la glace (« Gel profond ») : immobile, il ne mord pas (voir `ELEMENTAIRES`). */
  figeA?: number
  /** DÉSIGNÉ par un critique de l'escorte (voir `Arme.designation`) : jusqu'à quand, et les points de chance critique en plus. */
  designeA?: number
  designeBonus?: number
  fige?: 'glace' | 'etourdi'
  /** IL EST ÉLECTROCUTÉ (voir `Arme.electrocution`) jusqu'à cet instant : chaque coup direct a cette chance de faire sauter un arc. */
  electrocute?: { jusque: number; chance: number; degats: number; saut: number }
  /** IL EST IRRADIÉ (voir `Arme.balise.irradie`) : il est sur un faisceau de cristaux, jusqu'à cet instant (à peine au-delà : pour le dessin). */
  irradie?: { jusque: number }
  /** IL EST EMPOISONNÉ (la traînée de poison du Ver) jusqu'à cet instant (pour le dessin). */
  poisonA?: number
  /**
   * L'ÉTAT EMPOISONNÉ (les mines de la Vouivre, Keko, 19/11) : jusqu'à cet instant, il perd `dps` par seconde — le plus
   * long et le plus fort l'emportent ; il le montre comme dans la traînée (`poisonA`).
   */
  poison?: { jusque: number; dps: number }
  /** IL EST TENU PAR UNE VRILLE (voir `Arme.vrille`) jusqu'à cet instant : immobilisé sur place. */
  tenuA?: number
  /** ACHEVÉ PAR LA NUÉE (voir `Arme.charognards`) : posé juste avant de l'abattre. */
  devore?: boolean
  /** LA LARVE EXPLOSIVE S'EST AMORCÉE (voir `invasion.larve`) : depuis quand. */
  /** LE CRACHEUR VISE (voir `invasion.cracheur`) : il crachera à cet instant. */
  /** LA JAUGE DE STAGGER D'UN GRAND (voir `invasion.colosse`, `ebranler`) : où elle en est, le dernier contrôle qui l'a remplie, le dernier coup de givre compté, la fin de l'étourdissement qu'elle a donné. */
  stagger?: number
  staggerA?: number
  staggerGivreA?: number
  stunA?: number
  /** L'ATTAQUE EN COURS DU COLOSSE (voir `menerLeColosse`) : laquelle, sa phase et depuis quand, sa direction et son départ, s'il a touché, combien de vagues parties. */
  attaque?: { sorte: 'charge' | 'etreinte' | 'salve' | 'large' | 'rafale' | 'teleport' | 'boulet' | 'bond' | 'onde' | 'ruee' | 'obus' | 'bordee' | 'saut'; /** La super charge : les pilotes déjà percutés. */ percutes?: number[]; /** Le bond : là où il retombera. */ cible?: Vecteur; phase: 'prepare' | 'agit' | 'repos'; depuis: number; dx: number; dy: number; x0: number; y0: number; touche: boolean; vagues: number; /** La charge : la longueur de son couloir, la durée de son télégraphe (la première, ou une suivante). */ longueur?: number; prep?: number; /** Les roches que cette course a déjà frappées (voir `PART_DES_ROCHES_A_LA_CHARGE`). */ roches?: number[]; /** L'ÉTREINTE DU LÉVIATHAN (voir `serpent.attaques.etreinte`) : le centre de son cercle (`cible`), s'il en fait déjà le tour, l'angle de sa tête, son sens, l'angle parcouru. LE SOUFFLE balayé : `angle`, son départ, `sens`. */ tourne?: boolean; angle?: number; sens?: number; parcouru?: number; /** Son cercle (voir `cercleDeLEtreinte`) : son rayon, l'arc que décrit sa tête, sa vitesse. */ cercle?: { r: number; arc: number; vitesse: number }; /** LE SOUFFLE DU LÉVIATHAN (voir `serpent.attaques.souffle`) : sa largeur et ses dégâts, à son corps. */ largeur?: number; degats?: number }
  /** Quand le colosse pourra attaquer, et combien d'attaques il a lancées. */
  attaqueA?: number
  coups?: number
  viseA?: number
  amorceA?: number
  /** UNE MORSURE CRITIQUE DE LA NUÉE A PONDU EN LUI (voir `Arme.eclosion`) : jusqu'à quand, et de quelle arme. */
  oeuf?: { jusque: number; arme: number }
  /** L'instant où un coup de l'Envergure peut le repousser à nouveau (voir `Arme.deploiement.recul`). */
  repousseA?: number
  /** SA SORTE, s'il n'est pas un petit : le cornu, le cuirassier (voir `invasion.cornu`, `invasion.cuirassier`). */
  sorte?: SorteDInsecte
  /**
   * LE JOUEUR POUR QUI IL EST NÉ (à plusieurs — Keko, 04/12 : « je veux la même expérience qu'en solo, mais en multi ; que
   * chaque joueur ait le même nombre de monstres de son côté ; bien répartir les monstres sur les joueurs ») : il le chasse,
   * lui seul, et compte dans ses plafonds (voir `menerLInvasion`, `faireNaitreUnInsecte`) ; TOUS LES JOUEURS LE VOIENT ET LE
   * FRAPPENT (« je ne veux pas dire que les ennemis d'un joueur sont invisibles pour l'autre »). Sans lui — seul, un grand,
   * un objectif —, il chasse le plus proche.
   */
  pour?: number
  /** SA TAILLE, rapportée à celle de sa sorte (une tourelle — voir `invasion.nid.tailleMin`) ; 1 sans elle. */
  echelle?: number
  /** UNE MOITIÉ DE SCINDEUR (voir `invasion.scindeur`) : sa génération — 1, une moitié ; 2, un quart. Absent : entier. */
  scission?: number
  /** UN TISSEUR (voir `invasion.tisseur`) : celui à qui il est lié ; et, sur le premier des deux, depuis quand leur fil est tendu. */
  lien?: number
  filDepuis?: number
  /** LE SAUT ANNONCÉ D'UN CLIGNOTEUR (voir `invasion.clignoteur`) : où il surgira, et depuis quand c'est annoncé. */
  clignote?: { x: number; y: number; depuis: number }
  /** LA VIE LIÉE D'UN TISSEUR (voir `lierLesVies`) : celle de la paire, à la dernière mise en commun. */
  pvLie?: number
  /** UN GRAND : un mini-boss, un boss (aucun encore) — une vrille le saisit sans l'immobiliser. */
  grand?: boolean
  /** Un grand qui est UN BOSS (sinon, un mini-boss) — voir `invasion.recompense`. */
  boss?: boolean
  /**
   * L'instant où il a perdu de la vie AUTREMENT QUE PAR UNE ARME — la tempête, l'explosion du retour, une roche (23/11) — : la page n'en fait
   * pas un chiffre de dégâts (Keko, 22/11 : « des chiffres blancs énormes » — l'explosion du retour montrait toute la vie
   * qui restait aux insectes qu'elle abat, des milliers au niveau 60).
   */
  horsArmeA?: number
  /** Son dernier choc contre une roche qui dérive (voir `sansPortail`). */
  heurteA?: number
  /** UN ASTÉROÏDE QUI DÉRIVE (voir `derive`) : sa taille, son dessin (graine, angle, rotation), ses points au départ. */
  asteroide?: { rayon: number; graine: number; angle0: number; vitesseAngulaire: number; pvMax: number; /** SA SOLIDITÉ À PLUSIEURS (voir `vieAPlusieurs`) : sa vie de départ, `pvMax` fois elle ; son butin reste celui de `pvMax`. */ solidite?: number; /** Une roche d'or d'un événement (voir `invasion.progression.or`) : elle ne dérive pas, ses filons sont d'or. */ or?: boolean; /** UNE ROCHE VIOLETTE (voir `derive.violette`) : rien que des super cristaux. */ violette?: boolean; /** UN COFFRE (voir `invasion.coffres`) : immobile, il ne blesse pas ; détruit, il lâche une puce. */ coffre?: boolean }
  butin: number
  cargaison: Cargaison
}

/** Tout le monde : le joueur, les ennemis, ce que les lasers ont creusé, les roches parties, les pépites, les traits, le minerai. */
export type Monde = {
  /** LA MAÎTRISE « DÉGÂTS CRITIQUES » (voir `critiqueSur`) : l'élan amassé par les coups non critiques, et celui que le dernier critique emporte. */
  elanCritique?: number
  elanDuCritique?: number
  t: number
  /** En vol ; perdu (la coque percée) ; extrait (resté à quai jusqu'au bout du compte : la partie est finie, gagnée). */
  phase: 'vol' | 'perdu' | 'extrait'
  vaisseau: Vaisseau
  coque: number
  /** Le bouclier qui reste (voir la configuration), et l'instant du dernier coup reçu (il se recharge passé un délai). */
  bouclier: number
  /** Les plaques de blindage, de la portion du haut de la barre à celle du bas : vrai, elle tient (voir la configuration). */
  plaques: boolean[]
  /** Le blindage plein de ce pilote (sa configuration, posée à chaque pas) : à plusieurs, les autres savent s'il est blessé — voir `invasion.soin`. */
  coqueMax?: number
  /** LE TABLEAU DE CE PILOTE (voir `invasion.points`) : ses insectes abattus et leurs points, ses roches détruites et les leurs — le coup fatal seul. */
  tableau: Tableau
  /** Jusqu'à quel instant (`t` du monde) le joueur ne prend plus de coup — voir `invulnerabilite`. */
  intouchableJusque: number
  /** La part de la coque qui est corrompue (en points, jamais plus que la coque) — voir la configuration. */
  corruption: number
  /** Jusqu'à quel instant (`t` du monde) le joueur est déphasé — voir `dephasage`. */
  dephaseJusque: number
  /** Quand une plaque a cassé pour la dernière fois, ou a été réparée (voir `reparation`). */
  plaqueCasseeA: number
  /** Jusqu'à quel instant le joueur revenu est invincible et passe au travers de tout — voir `invasion.retour` ; -100 : rien. */
  renaitJusque: number
  /** LES DÉGÂTS ET LES ENNEMIS TUÉS PAR ATTAQUE (voir `blesser`). */
  attaques?: Record<string, CompteDUneAttaque>
  /** JUSQU'À QUAND LA BULLE D'OR SE MONTRE sans le retour (Réactif — voir `ConfigVaisseau.intouchableALaPlaque`) : rien que le dessin, l'invulnérabilité est `intouchableJusque`. */
  bulleJusque?: number
  /** LA RÉANIMATION EN COURS (voir `invasion.retour.charge`) : l'instant où elle a commencé ; absente, on attend encore. */
  reveilA?: number
  /** LE FANTÔME DU PILOTE ABATTU, à plusieurs (voir `invasion.retour.fantome`) : où il est, sa vitesse, son cap ; absent hors de l'attente. */
  fantome?: { x: number; y: number; vx: number; vy: number; cap: number }
  /** Les roches qui dérivaient et que la tempête a prises : elles tournent avec les siennes (voir `menerLesRochesPrises`). */
  rochesPrises: RochePrise[]
  toucheA: number
  forage: Forage | null
  /** Le laser de CHAQUE foreuse du joueur, dans l'ordre de `foreuses` (`forage` reste le premier qui creuse). */
  forages: (Forage | null)[]
  ennemis: Ennemi[]
  prochainEnnemiA: number
  /** La prochaine roche qui dérive (voir `derive`). */
  prochaineDeriveA: number
  /** L'invasion : la vague en cours, ce qu'il lui reste à faire naître, l'instant de la prochaine naissance, ceux qui ont traversé le portail, ceux qu'on a abattus. */
  invasion: { vague: number; aNaitre: number; prochainA: number; passes: number; abattus: number; /** L'expérience du niveau en cours, le niveau (1 au départ), l'instant du retour d'un joueur abattu. */ xp: number; niveau: number; retourA: number; /** La vie du portail, en pour cent ; à zéro, la partie est finie. */ vie: number; /** Les vies de l'équipage (voir `invasion.vies`). */ vies: number; /** LA RECHARGE D'UNE VIE (voir `invasion.recharge`) : ses secondes écoulées, et combien de vies elle a déjà rendues. */ recharge?: number; recharges?: number; /** Les mini-boss et les boss abattus, par toute l'équipe (voir `invasion.recompense`). */ miniBoss: number; boss: number; finie: boolean; /** LE BOSS ABATTU : l'instant où la partie finira, gagnée (voir `invasion.victoire`). */ victoireA?: number; /** Les cadrans d'où vient la vague en cours (0 : est-sud, puis en tournant), et combien de ses insectes sont nés. */ cadrans: number[]; nes: number }
  tirs: Tir[]
  /** Les obus du joueur, et l'instant où chaque arme montée peut tirer à nouveau. */
  obus: Obus[]
  armesA: number[]
  /** Les points creusés par roche (son id), tant qu'elle tient. */
  creuse: Map<number, number>
  /**
   * … et, parmi eux, LES POINTS CREUSÉS À LA FOREUSE (Keko, 12/11 : « si un astéroïde est cassé autrement que par les
   * foreuses il ne donne pas de minerai : son drop est proportionnel au % de sa vie enlevé via foreuse ») : une roche
   * brisée par un choc, un obus ou une bombe ne rend que la part de ses pépites qu'un laser a creusée.
   */
  fore: Map<number, number>
  detruits: Set<number>
  pepites: Pepite[]
  /** Le minerai PORTÉ (à bord, perdu avec la coque), et la BANQUE : le total extrait, qui ne bouge qu'à une extraction — en nombre de pépites, et par minerai (`cargaison`, `tresor`). */
  minerai: number
  banque: number
  cargaison: Cargaison
  /**
   * LES MINERAIS REFUSÉS (Keko, 11/11 : « une option dans le panneau soute pour bloquer la collecte d'un élément ») :
   * une pépite d'un minerai refusé n'est ni aimantée ni ramassée par le joueur — comme si la soute était pleine pour
   * elle. Le rival, lui, la prend.
   */
  refuses: Record<Minerai, boolean>
  tresor: Cargaison
  /** Le compte de l'extraction (secondes passées à quai d'affilée), et si le vaisseau est déjà sorti d'un parvis. */
  extraction: number
  sorti: boolean
  /** L'instant du dernier départ de la postcombustion (très ancien : jamais). */
  boostA: number
  /** Les bombes en vol, et les charges qui restent pour ce vol. */
  bombes: Bombe[]
  charges: number
  prochainId: number
  graine: number
  /**
   * L'ENNEMI VERROUILLÉ (Keko, 15/11 : « quand on tape sur un ennemi, un petit verrouillage s'affiche dessus ; il devient
   * l'ennemi prioritaire, s'il est à portée de tir ; une seconde tape le déverrouille ») : son id, ou null. Il tombe
   * avec l'ennemi.
   */
  verrou: number | null
  /** Le lance-flammes crache, à ce pas (le dessin et le son le lisent). */
  crache: boolean
  /** Le lance-flammes crache EN JET, à ce pas (le Chalumeau — voir `Arme.flamme.jet`). */
  jet?: boolean
  /** … et VERS QUEL ANGLE, celui de sa cible (le jet se dessine sur elle, même en tournant autour — voir `cracherLaFlamme`). */
  jetCap?: number
  /** LA CHAUFFE DE LA FOURNAISE, de 0 à 1, et le dernier instant où la flamme a craché (voir `Arme.flamme.fournaise`). */
  chauffe?: number
  chauffeA?: number
  /**
   * UNE COPIE DU MONDE DE L'HÔTE, chez un invité (Keko, 06/12 : « les bandes d'alerte des vagues d'astéroïdes, il en voyait
   * apparaître une très brièvement, disparaître et réapparaître ailleurs, à plusieurs reprises ») : entre deux états, l'invité
   * fait avancer le monde ; à l'heure d'une tempête, il en tirait une à lui — autour de SON vaisseau, d'un autre numéro —, que
   * l'état suivant de l'hôte effaçait. Une copie ne fait pas naître de tempête : elle attend celle de l'hôte.
   */
  copie?: boolean
  /** LE DÉPART DE LA DERNIÈRE DÉFERLANTE, et les vagues en cours (voir `Arme.flamme.deferlante`). */
  bouffeeA?: number
  deferlantes?: Deferlante[]
  /** LES FEUX FOLLETS en vol, et l'instant où part la prochaine volée (voir `Arme.flamme.follets`). */
  follets?: Follet[]
  folletsA?: number
  /** LES DRONES, un par arme à orbite (dans leur ordre) : où ils sont, leur vitesse, l'ennemi qu'ils attaquent. */
  drones: Drone[]
  /** LES TOURELLES POSÉES (voir `Arme.pose`) : où, depuis quand, leur canon, leur prochain tir, l'arme qui les a posées. */
  tourelles: Tourelle[]
  /** LES FLAQUES DE NAPALM (voir `Arme.napalm`). */
  flaques: Flaque[]
  /** LE TOUR DU RAYON en cours (voir `Arme.balayage`) : l'arme, son début, l'angle atteint, les ennemis déjà touchés ; ou null. */
  // (`ligne` : le trait au sol d'un rayon qui trace, en coordonnées du monde — voir `Arme.balayage.trace`)
  // (`traits` : les traits au sol d'un rayon qui trace, en lignes brisées du monde — un, deux croisés avec `double` ;
  // chacun frappe une fois ce qu'il passe et sème sa traînée — voir `Arme.balayage.trace`)
  balayage: { arme: number; debut: number; angle: number; touches: number[]; depart: number; sens: number; posees: number; traits?: TraitDuRayon[]; suivi?: { id: number; x: number; y: number } } | null
  /** LES PILIERS DU RAYON (voir `Arme.balayage.pilier`) : son arme, où il est, quand il est tombé, sa prochaine frappe ; le prochain quand il peut tomber. */
  piliers?: { id: number; arme: number; x: number; y: number; nee: number; ticA: number; /** Le chemin parcouru, les flaques semées (le Brûlis), son sens de marche. */ parcouru?: number; posees?: number; cap?: number }[]
  pilierA?: number
  /** LES GOUTTES DE NAPALM en l'air (voir `Arme.napalm.gouttes`) : d'où, quand, leur cible (ou leur point de chute sans elle), ce qu'elles font. */
  gouttes?: { id: number; arme: number; x0: number; y0: number; x: number; y: number; t0: number; duree: number; cible: number | null; x1: number; y1: number; degats: number; brulure: number; dpsBrulure: number }[]
  /** LES ÉTINCELLES DU RAYON en vie (voir `Arme.balayage.etincelle`). */
  etincelles?: { id: number; arme: number; x: number; y: number; nee: number; ticA: number }[]
  /** Le dernier insecte que le rayon a vu à sa portée : où, et quand (voir `menerLeRayon`) ; null avant. */
  rayonVu: { x: number; y: number; t: number } | null
  /** LE RAYON CANALISÉ (voir `Arme.canalise`) : sa cible, depuis quand il est dessus, où elle est, sa chauffe (0 à 1) ; ou null. */
  canal: { arme: number; cible: number; depuis: number; x: number; y: number; chauffe: number } | null
  /** LES HARPONS (voir `Arme.harpon`) : un par arme, en vol ou plantés (`plante`, l'instant où il s'est planté). */
  harpons: Harpon[]
  /** OÙ EN EST LA RAFALE DE CHAQUE ARME (voir `Arme.rafale`) : les tirs déjà partis, par arme ; et celle des ailes, partagée. */
  rafales: number[]
  rafaleDesAiles: number
  /** L'INSTANT DE LA DERNIÈRE SALVE DES AILES JUMELÉES (voir `Arme.jumele`) : celle qui tire la première entraîne les autres. */
  salveDesAiles: number
  /** LE TIR CONTINU DE CHAQUE ARME QUI S'EMBALLE (voir `Arme.emballement`), par identifiant d'arme — ses ailes le partagent : depuis quand il dure, son dernier tir. */
  emballements: Record<string, { depuis: number; dernier: number }>
  /** LES MINI-OBUS DE LA RÉPLIQUE EN ATTENTE (voir `repliquer`) : leur heure, là où était l'insecte, son id, le tir qui les porte. */
  repliques?: { a: number; x: number; y: number; id: number; o: Obus }[]
  /** LES TIRS DE CHAQUE ARME QUI TIRE DES TRAÇANTES depuis la dernière (voir `Arme.tracante`), par identifiant d'arme — ses ailes les partagent. */
  tracantes: Record<string, number>
  /** LES ROCHES MASQUÉES AU CHOIX DES CIBLES le temps que les armes tirent (voir `rochesMasquees`) : leurs identifiants ; absent hors de ce temps. */
  masquees?: Set<number>
  /** LES RAYONS CONCENTRÉS (voir `Arme.concentre`) : leur arme, leur cible, leur naissance, ce qu'ils rongent par seconde. */
  faisceaux: { arme: number; cible: number; nee: number; dps: number; /** Ses rebonds de l'image (voir `Arme.concentre`). */ chaine?: number[] }[]
  /** LES SILLONS ÉLECTRIQUES (voir `Arme.sillon`) : un par balle, sa course en segments, sa naissance, ce qu'il fait. */
  sillons: Sillon[]
  /** LES ONDES DE CHOC (voir `Arme.onde`) : leur centre, leur naissance, jusqu'où et à quelle vitesse, ce qu'elles font, qui elles ont déjà frappé. */
  ondes: OndeDeChoc[]
  /** LES SCIES EN VOL (voir `Arme.scie`) ; une arme dont la scie n'y est pas l'a à bord. */
  scies: Scie[]
  /** Combien de tourelles chaque arme a lancées (le Bastion — voir `Arme.pose.bastion`). */
  tourellesLancees?: Record<number, number>
  /** LES BALISES POSÉES (voir `Arme.balise`). */
  balises: Balise[]
  /** LES PLAQUES DE GIVRE (voir `Arme.givre`). */
  givres: Givre[]
  /** LES TORNADES DE GIVRE (voir `Arme.tornade`). */
  tornades: Tornade[]
  /** LES ONDES DE NOVA qui s'ouvrent (voir `Arme.nova`) : leur arme, leur cœur, leur naissance, les insectes déjà frappés. */
  novas: { arme: number; x: number; y: number; nee: number; frappes: number[] }[]
  /** LES ÉCHARDES DE GIVRE qui attendent autour du vaisseau (voir `Arme.condense`) : leur arme, leur naissance, leur place, leur départ prévu et leur rang dans la rafale. */
  echardes: { id: number; arme: number; nee: number; place: number; depart?: number; rang?: number }[]
  /** LES SPHÈRES DE PLASMA (voir `Arme.sphere`). */
  spheres: Sphere[]
  /** LES PUITS DE PLASMA (voir `Arme.puits`). */
  puits: Puits[]
  /** LES MÉTÉORES D'ARCANE qui tombent (voir `Arme.meteore`) : leur insecte, le point visé, quand elles sont parties, quand elles frappent. */
  meteores: { id: number; arme: number; cible: number; x: number; y: number; lancee: number; tombe: number }[]
  /** LES TENTACULES (voir `Arme.tentacule`) : une par ancre, au repos ou non. */
  tentacules: Tentacule[]
  /** LES COUPS DE FOUET (voir `Arme.fouet`) : son arme, le milieu de l'arc, le sens du balayage, quand il est parti, ce qu'il a déjà frappé. */
  fouets: { arme: number; cap: number; sens: number; /** Le flanc du vaisseau d'où il part (−1 : celui des y négatifs). */ cote: number; /** La distance au vaisseau où son slash est tracé : celle de l'insecte visé. */ rayon: number; depuis: number; touches: number[]; /** Son balayage est fini : il se retire. */ fini: boolean }[]
  /** LES BOUTURES (voir `Arme.bouture`) : leur hôte, leur place sur lui, jusqu'à quand, leur prochain coup, le dernier (quand, où). */
  boutures: Bouture[]
  /** LES ÉCLOSIONS (voir `Arme.eclosion`) : leur arme, où, de quand à quand, la dernière morsure signalée. */
  eclosions: { arme: number; x: number; y: number; nee: number; jusque: number; mordA: number; /** Combien de larves (voir `larvesDe`). */ larves: number; /** Nées de la Couvée, pas d'un insecte pondu (voir `Arme.couvee`). */ couvee?: boolean }[]
  /** LES NUÉES FILLES (voir `Arme.essaimage`) : leur arme, où, de quand à quand, la dernière morsure signalée. */
  nueesFilles: { arme: number; x: number; y: number; nee: number; jusque: number; mordA: number }[]
  /** LE DÉPLOIEMENT DES TENTACULES (voir `Arme.deploiement`), de 0 (repliées) à 1 (à leur envergure). */
  deploiement: number
  /** LES CERCLES DE SAUVETAGE (la maîtrise — voir `SAUVETAGE`) : où, de quel rayon, jusqu'à quand ; à tout l'équipage. */
  cerclesDeSauvetage?: { x: number; y: number; rayon: number; nee: number; jusque: number }[]
  /** EN STATIONNAIRE (la maîtrise du Rayon d'action — voir `STATIONNAIRE`), de 0 (il accélère) à 1 (5 s sans accélérer). */
  stationnaire?: number
  /** LES NUAGES D'INSECTES (voir `Arme.nuee`) : un par arme, où (sur le vaisseau), la dernière morsure signalée, ses bras — leur insecte, leur allongement (0 à 1), le dernier point où il était. */
  nuees: { arme: number; x: number; y: number; mordA: number; bras: { cible: number; u: number; tx: number; ty: number }[]; /** Ce qu'elle a mangé : la part de dégâts qu'elle a gagnée (0 à `festin.max`). */ croissance: number; /** Les morsures comptées depuis le dernier essaimage (voir `Arme.essaimage`). */ repue?: number; /** Quand la dernière couvée est née (voir `Arme.couvee`). */ couveeA?: number; /** Sa reine (voir `Arme.reine`) : où, son cap, sa proie, posée dessus ou non, sa dernière morsure signalée. */ reine?: { x: number; y: number; cap: number; cible?: number; pose: boolean; mordA: number } }[]
  /** LES REJETONS (voir `Arme.rejeton`). */
  rejetons: Rejeton[]
  /** Quand naîtra le prochain colosse (voir `invasion.colosse`). */
  prochainColosseA?: number
  /** Le niveau où naîtra le prochain colosse (voir `invasion.colosse.apparait`). */
  prochainColosseNiveau?: number
  /**
   * LA PROGRESSION DE LA PARTIE (voir `invasion.progression`) : le prochain événement (0 à 3, puis 4, le boss ; 5, finie),
   * ce qu'ont donné les passés, l'événement en cours, et combien sont réussis (une carte spéciale chacun).
   */
  progression?: { temps: number; prochain: number; reussis: number; resultats: ('reussi' | 'rate')[]; enCours: EvenementDeLaPartie | null; /** LE MINI-BOSS EN VIE, À CÔTÉ (Keko, 07/12 : « on ne bloque pas le timer de progression ; dès que le mini-boss apparaît, la jauge continue de se remplir jusqu'au prochain événement ») : son rang et ses ids ; il n'est pas `enCours`, la barre avance et l'événement suivant part à son heure ; abattu, son résultat va à son rang. */ miniBoss?: { rang: number; ids: number[] } | null; /** LA BARRE AU BOSS, L'ARÈNE PAS ENCORE NETTOYÉE (voir `arriveeDuBoss`) : depuis quand on l'attend ; `null` une fois né. */ attente?: number | null; /** Les sortes tirées pour cette partie, dans leur ordre (voir `progression.melange`). */ tirage?: SorteDEvenement[] }
  /** Combien de mini-boss sont nés (leur tour — voir `colosse.ordre`). */
  grandsNes?: number
  /** LE LÉVIATHAN (voir `invasion.serpent`) : la trace de sa tête (des points tous les 3, la tête d'abord), son cap, ses segments (la tête d'abord), son orbite. */
  /** LA SURCHAUFFE de chaque arme qui l'a (voir `Arme.surchauffe`) : sa dernière cible, et combien de tirs d'affilée sur elle. */
  surchauffes?: Record<string, { cible: number; n: number }>
  /** ANCRAGE (la relique — voir `ConfigVaisseau.ancrage`) : de 0 à 1, monté à l'arrêt. */
  ancre?: number
  /** SURCHAUFFE (la relique) : les instants des cristaux ramassés, les plus récents. */
  cristauxRecents?: number[]
  /** LES COFFRES (voir `invasion.coffres`) : la prochaine fenêtre. */
  coffres?: { prochaine: number }
  /** FESTIN (la relique — voir `ConfigVaisseau.festin`) : ce qu'il peut encore rendre, en part du blindage ; il se remplit à `festinMax` par seconde. */
  festinReserve?: number
  /** VESTIGE (l'objet des Yhg'tharr — voir `ConfigVaisseau.vestige`) : la chance de déphasage en plus au prochain coup subi. */
  vestigeBonus?: number
  /** LEURRE (la relique — voir `ConfigVaisseau.leurre`) : quand le pilote posera le prochain. */
  leurreA?: number
  /** LES LEURRES POSÉS, à tous les pilotes (voir `ConfigVaisseau.leurre`) : où, son cap, jusqu'à quand, à qui. */
  leurres?: { x: number; y: number; cap: number; neA: number; jusque: number; k: number }[]
  /** LA TÉNACITÉ A DÉJÀ SERVI dans cette partie (voir `TENACITE`) — à chaque pilote la sienne. */
  tenaciteUsee?: boolean
  serpent?: { trace: Vecteur[]; cap: number; ids: number[]; tour: number; /** SA PHASE (voir `serpent.attaques.phases`) : 1 le corps entier, 2 entamé, 3 la tête seule. */ phase?: 1 | 2 | 3; /** Le pilote qu'il vise, jusqu'à quand (voir `serpent.cible`). */ cible?: { k: number; jusque: number }; /** LE BOULET DE LA QUEUE, hors du cycle de la tête (voir `serpent.attaques.boulet`) : celui qui se charge — depuis quand, sur quel anneau —, et l'heure où le prochain peut se charger. */ boulet?: { depuis: number; id: number }; bouletA?: number; /** IL NAÎT DU TROU NOIR (voir `invasion.serpent.trou`) : son centre, quand sa tête commence à en sortir, et si elle en est sortie (son cri). */ naissance?: { x: number; y: number; debut: number; sortie?: boolean } }
  /** LE TROU NOIR D'OÙ SORT LE BOSS (voir `invasion.serpent.trou`) : son centre, l'instant où il s'ouvre, celui où il se referme. */
  trouNoir?: { x: number; y: number; debut: number; fermeA?: number }
  /** LES CADAVRES DES LARVES EXPLOSIVES (voir `invasion.larve`) : où, tournés comment, amorcés depuis quand. */
  larvesMortes: { id: number; x: number; y: number; cap: number; amorceA: number; /** Le joueur de la larve (voir `Ennemi.pour`). */ pour?: number; /** Rongée à sa mort (voir `faiblesseDe`) : la part de ses dégâts qui reste. */ faible?: number }[]
  /** LES TEMPÊTES D'ASTÉROÏDES en cours (voir `invasion.averse`, `rocheDeLAverse`). */
  averses?: Averse[]
  /** L'heure de la prochaine tempête d'astéroïdes. */
  prochaineAverseA?: number
  /** LES FLAQUES D'ACIDE (voir `Arme.crachat`) : un cône au sol — sa pointe, son cap, quand il est né, son arme. */
  flaquesAcides: { id: number; arme: number; x: number; y: number; cap: number; nee: number }[]
  /** LES MINES D'ACIDE (voir `Arme.mine`) : d'où elles partent, où elles tombent, quand elles ont été lancées. */
  mines: { id: number; arme: number; x0: number; y0: number; x: number; y: number; lancee: number }[]
  /** LES FLÉAUX (voir `Arme.fleau`) : un par arme — la masse, sa vitesse, quand elle a frappé chaque insecte. */
  fleaux: { arme: number; x: number; y: number; vx: number; vy: number; frappes: Record<number, number>; frappesChaine: Record<number, number>; /** Quand le CONTREPOIDS a frappé chaque insecte (voir `Arme.fleau.contrepoids`). */ frappesContre?: Record<number, number>; /** Quand tombera la prochaine masse du BOMBARDEMENT (voir `Arme.fleau.chute`). */ chuteA?: number; /** L'ENCLUME (voir `Arme.fleau.enclume`) : par ennemi, combien de coups de la masse d'affilée, et le dernier. */ enclume?: Record<number, { n: number; a: number }> }[]
  /** LES MASSES DU BOMBARDEMENT qui tombent (voir `Arme.fleau.chute`) : leur arme, où elles tomberont (sur `cible`, tant qu'elle vit), quand elles sont parties. */
  chutes?: { arme: number; x: number; y: number; cible: number; nee: number; /** Sa zone, sa part des dégâts de la masse, sa durée de chute, sa taille dessinée (1 : la Massue ; l'Averse, plus petite). */ rayon: number; part: number; delai: number; taille: number }[]
  /** LES PARASITES (voir `Arme.parasite`) : en vol vers leur cible, ou accrochés à leur hôte ; où, leur vitesse, depuis quand. */
  // (`bond` : il saute d'un hôte mort au suivant — d'où, en combien de temps ; voir `menerLesParasites`)
  parasites: { id: number; arme: number; hote: number | null; cible: number | null; x: number; y: number; vx: number; vy: number; depuis: number; bond?: { x0: number; y0: number; duree: number } }[]
  /** LES ÉPINES D'OS DU VER EN VOL (voir `Arme.epines`) : où, leur vitesse, ce qu'il leur reste à voler, qui elles ont touché. */
  brochettes: { id: number; arme: number; x: number; y: number; vx: number; vy: number; vie: number; touches: number[] }[]
  /** LES HYPERCUBES DU TESSERACT (voir `Arme.hypercube`) : le bond en cours (d'où, où, quand il est parti, combien de temps), son cap, ses contacts au sol. */
  hypercubes: { id: number; arme: number; x0: number; y0: number; x1: number; y1: number; depart: number; duree: number; cap: number; contacts: number; /** L'insecte visé, et le contact qui doit tomber sur lui (1 à `rebonds`). */ cible: number | null; vise: number }[]
  /** LES COUPES DU TESSERACT (voir `Arme.coupe`) : où, quand elles ont paru, leur angle de départ, l'heure de leur prochain coup. */
  coupes: { id: number; arme: number; x: number; y: number; nee: number; angle: number; prochain: number }[]
  /** LES DÉS DU TESSERACT (voir `Arme.de`) : leur insecte, le point visé (qui le suit), quand ils ont paru, quand ils frappent, le chiffre tiré. */
  des: { id: number; arme: number; cible: number; x: number; y: number; lance: number; tombe: number; face: number }[]
  /** LES ŒUFS DU VER (voir `Arme.ponte`) : où, leur cap, quand ils ont été pondus. */
  oeufs: { id: number; arme: number; x: number; y: number; cap: number; pondu: number }[]
  /** LES MINI-VERS (voir `Arme.ponte`) : où, leur cap, quand ils sont nés, leur proie, leur prochaine morsure. */
  miniVers: { id: number; arme: number; x: number; y: number; cap: number; ne: number; cible: number | null; mordA: number }[]
  /** LES LIENS DU DRAIN D'ÂME (voir `Arme.drain`) : son arme, l'âme accrochée, depuis quand. */
  liens: { arme: number; cible: number; depuis: number }[]
  /** LES BALISES LASER (voir `Arme.lien`) : leur arme, où elles sont, leur élan, leur naissance. */
  balisesLaser: BaliseLaser[]
  /** LES VRILLES D'OMBRE (voir `Arme.vrille`) : où elles sont sorties, quand, leur prochain coup, leur dernière proie. */
  vrilles: { id: number; arme: number; x: number; y: number; nee: number; libreA: number; cible: number | null; saisieA: number; signaleA: number }[]
  /** L'ÉQUIPAGE, à plusieurs (voir `avancerLEquipage`) ; absent, on vole seul. */
  equipage?: Equipage
  /** LES JOUEURS PARTIS UN MOMENT (déconnectés, leur place gardée — voir `remettreUnPilote`) : ils comptent encore dans la partie (`joueursDe`). */
  absents?: number
}

/** Un rejeton du Kraken (voir `Arme.rejeton`) : son arme, où, sa vitesse, quand il est né, sa proie, son prochain coup. */
export type Rejeton = { id: number; arme: number; x: number; y: number; vx: number; vy: number; nee: number; cible: number | null; frappeA: number; /** Né d'une Mitose (voir `Arme.mitose`). */ petit?: boolean; /** L'alpha (voir `Arme.alpha`). */ alpha?: boolean; /** Sa lignée (voir `Arme.lignee`) : ce qu'il a gagné de dégâts et de taille (0 à `max`), et de vie, en secondes. */ lignee?: number; sursis?: number; /** Ses slashes comptés, pour alterner leur sens (voir `Arme.faux`). */ fauches?: number; /** Depuis quand il se rue pour exploser (voir `Arme.sacrifice`). */ ruee?: number }

/**
 * Une tentacule (voir `Arme.tentacule`) : son arme, son ancre, ce qu'elle fait (au repos, elle s'étend, plantée, elle se
 * rétracte) et depuis quand ; sa cible et le dernier point où elle était ; son allongement (0 à 1) ; son virage (signé).
 */
export type Tentacule = { arme: number; ancre: number; fait: 'repos' | 'aller' | 'plantee' | 'retour'; depuis: number; cible: number | null; tx: number; ty: number; u: number; /** La lacération (voir `Arme.tentacule.lacere`) : ses coups portés, l'instant du dernier. */ faits?: number; frappeA?: number; virage: number }
/** Une bouture (voir `Arme.bouture`) : son arme, son hôte et sa place sur lui (dans le monde, depuis son centre), sa naissance, sa fin, son prochain coup, le dernier — quand, où. */
export type Bouture = { id: number; arme: number; hote: number; /** Sa taille, de 1 à `croissance.max` : sa portée et ses dégâts en sont multipliés (voir `Arme.bouture.croissance`). */ ampleur: number; dx: number; dy: number; x: number; y: number; nee: number; jusque: number; frappeA: number; frappe: number; tx: number; ty: number }

/** Une sphère de plasma (voir `Arme.sphere`) : son arme, où, sa vitesse, quand elle est née, quand elle tire. */
// (`charge` : ce que ses coups critiques lui ont ajouté — voir `Arme.sphere.accumulateur`)
// (`pousses` : les insectes que l'anneau de ce tour a déjà poussés — voir `Arme.sphere.magnetisme` ; `tour`, son rang)
export type Sphere = { id: number; arme: number; x: number; y: number; vx: number; vy: number; nee: number; tirA: number; charge?: number; tour?: number; pousses?: number[] }
/** Un puits de plasma (voir `Arme.puits`) : son arme, d'où il part, où il s'ouvre, où il est ; quand il arrive ; ouvert ou en vol. */
export type Puits = { id: number; arme: number; x0: number; y0: number; cx: number; cy: number; x: number; y: number; lance: number; arrive: number; ouvert: boolean }

/** Une tornade de givre (voir `Arme.tornade`) : son arme, où, sa vitesse, quand elle est née. */
export type Tornade = { id: number; arme: number; x: number; y: number; vx: number; vy: number; nee: number }

/** Une plaque de givre semée par le vaisseau (voir `Arme.givre`). */
export type Givre = { id: number; arme: number; x: number; y: number; nee: number; rayon: number; duree: number; dps: number; ralenti: number; /** De poison (le Ver), pas de givre ; de verglas (la nova). */ poison?: boolean; verglas?: boolean; corrosion?: { duree: number; bonus: number }; /** Une flaque au bord irrégulier (la Dissolution — voir `formeDeLaFlaque`). */ irreguliere?: boolean }
/**
 * LE BORD D'UNE FLAQUE IRRÉGULIÈRE (la Dissolution — Keko, 01/12 : « donner une forme un peu irrégulière à la flaque : des
 * cercles parfaits, ça fait bizarre ») : la part de son rayon dans la direction `ang`, tirée de son identité — trois ondes
 * de phases à elle, de 0,7 à 1,3, la moyenne à 1. LA RÈGLE ET LE DESSIN LISENT LA MÊME : un insecte est dedans là où elle
 * est peinte.
 */
export function formeDeLaFlaque(id: number, ang: number): number {
  const [p1, p2, p3] = phasesDeLaFlaque(id)
  return 1 + 0.16 * Math.sin(3 * ang + p1) + 0.09 * Math.sin(5 * ang + p2) + 0.05 * Math.sin(7 * ang + p3)
}
/** Les phases des trois ondes du bord d'une flaque (voir `formeDeLaFlaque`) — le dessin les tire une fois par flaque. */
// (… MÉMORISÉES PAR FLAQUE — Keko, 07/12 : « je rame énormément » avec le napalm et toutes ses cartes ; mesuré, plus d'un
// tiers du temps à refaire ces trois tirages, pour chaque pixel peint et chaque ennemi testé, à chaque image)
const PHASES_DES_FLAQUES = new Map<number, [number, number, number]>()
export const phasesDeLaFlaque = (id: number): [number, number, number] => {
  let ph = PHASES_DES_FLAQUES.get(id)
  if (ph === undefined) {
    if (PHASES_DES_FLAQUES.size > 4096) PHASES_DES_FLAQUES.clear()
    ph = [tire(id, 61) * 6.283, tire(id, 62) * 6.283, tire(id, 63) * 6.283]
    PHASES_DES_FLAQUES.set(id, ph)
  }
  return ph
}
/** Les bornes de `formeDeLaFlaque` : 1 ∓ (0,16 + 0,09 + 0,05). */
export const FORME_MIN = 0.7
export const FORME_MAX = 1.3
/** La forme d'une flaque de givre ou de poison dans la direction `ang` : 1, sauf une flaque irrégulière. */
export const formeDuGivre = (g: Givre, ang: number): number => (g.irreguliere === true ? formeDeLaFlaque(g.id, ang) : 1)

/** Une balise posée (voir `Arme.balise`) : où, quand, son arme, la balise à laquelle elle est reliée (son id, ou null), le prochain tir de leur paire. */
export type Balise = { id: number; x: number; y: number; nee: number; arme: number; /** Son rang dans son trio (0, 1, 2 : la troisième ferme le triangle), et son trio (l'id de sa première balise). */ rang: number; trio: number; /** Les balises auxquelles elle est reliée (posées avant elle), et pour chaque ligne les insectes qui sont dessus et l'instant de sa prochaine décharge s'ils y restent. */ liens: { vers: number; sur: number[]; dechargeA: number }[] }

/** Une scie lancée (voir `Arme.scie`) : son arme, où, sa vitesse, sa direction de départ, quand, si elle revient, ceux qu'elle a touchés dans ce sens. */
export type Scie = { id: number; arme: number; x: number; y: number; vx: number; vy: number; cap0: number; lancee: number; revient: boolean; touches: number[]; /** LA TOUPIE : depuis quand elle tourne sur place, sa dernière frappe, ceux qu'elle a déjà meulés (pour l'Affûtage). */ toupie?: { depuis: number; ticA: number; meules: number[] }; /** UNE MINI-SCIE DU BOOMERANG (voir `Arme.scie.boomerang`) : la scie d'où elle part (elle y revient), son origine — celle de la scie, suivie tant qu'elle vole —, son cap de départ, son côté. */ mini?: { de: number; ox: number; oy: number; cap: number; cote: number }; /** L'ENTAILLE : ceux qu'elle a coupés à l'aller (Toupie comprise) dans ce lancer (voir `Arme.scie.entaille`). */ aller?: number[]; /** LA FRONDE : elle a été relancée par l'arrière (sa seconde course). */ relancee?: boolean; /** L'AFFÛTAGE : combien d'insectes elle a coupés dans ce lancer. */ affute?: number }

/** Une flaque de feu au sol (voir `Arme.napalm`). */
export type Flaque = { /** L'arme qui l'a posée (voir `blesser`). */ arme?: string; id: number; x: number; y: number; nee: number; rayon: number; duree: number; dps: number; brulure: number; dpsBrulure: number; /** Posée par la Comète, sur le passage (voir `Arme.flamme.chemin`). */ chemin?: boolean; /** ELLE TIRE SES CRITIQUES (le napalm — voir `TIC_DE_LA_FLAQUE`). */ critique?: boolean; /** Semée par une torche : ses critiques n'en rallument pas (voir `Arme.napalm.torche`). */ deTorche?: boolean; /** Elle finit en volcan (voir `Arme.napalm.volcan`) ; `volcanParti` : son onde est partie. */ volcan?: { portee: number; duree: number; part: number }; volcanParti?: boolean; /** UN BORD DE FLAQUE, pas un cercle (le napalm — Keko, 07/12 : « une forme flaque plutôt qu'un cercle, comme les flaques de dissolution ») : la règle et le dessin lisent `formeDeLaFlaque`. */ irreguliere?: boolean; /** LÉGÈRE comme celles de la Comète, sans en être (le Brûlis du rayon — Keko, 06/12 : « un peu dense ; on ne voit rien dedans »). */ leger?: boolean; /** UNE DÉCHIRURE DE L'ESPACE, pas du feu, dans ce sens (le Brûlis du rayon — Keko, 07/12 : « des traînées de la texture du laser, comme si le laser avait un peu déchiré l'espace sous son passage » ; elle brûle toujours) : seul le dessin change. */ dechirure?: number }

/** Une tourelle posée dans le monde (voir `Arme.pose`). */
export type Tourelle = { id: number; x: number; y: number; nee: number; cap: number; tirA: number; arme: number; /** LANCÉE : d'où, quand ; elle se déploie à `nee` (avant, elle vole). */ x0: number; y0: number; lancee: number; deployee: boolean; /** Un canon lourd (voir `Arme.pose.bastion`). */ lourde?: boolean; /** Elle roule, dans ce sens (voir `Arme.pose.propulseurs`) ; `roule` : à cet instant. */ route?: number; roule?: number; /** EN FIN DE VIE, ELLE CHARGE (les Propulseurs et l'Autodestruction) : depuis cet instant. */ charge?: number; /** Sa prochaine salve (voir `Arme.pose.barrage`). */ salveA?: number }

/** Un drone en vol (voir `Arme.orbite`). */
/** (`cap` : où son nez regarde — vers sa cible quand il en a une, voir `menerLesDrones`.) */
export type Drone = { x: number; y: number; vx: number; vy: number; cible: number | null; cap?: number; /** IL GARDE CETTE CIBLE depuis cet instant (voir `Arme.montee`). */ tenue?: { cible: number; depuis: number } }

/** Ce qui s'est passé pendant un pas, pour le dessin et le son. */
export type Evenement =
  | { type: 'plaqueReparee'; k: number }
  /** Une plaque tombée s'est évanouie, faute d'avoir été prise (voir `invasion.plaqueTient`). */
  | { type: 'plaqueEvanouie'; x: number; y: number; objet?: ObjetDeRace }
  | { type: 'aimant'; x: number; y: number }
  /** Un soin ramassé (voir `invasion.soin`). */
  | { type: 'soin'; x: number; y: number }
  /** Un objet de race ramassé (voir `ConfigVaisseau.adn`). */
  | { type: 'objetPris'; objet: ObjetDeRace; x: number; y: number }
  | { type: 'eclat'; x: number; y: number; rayon: number; graine: number; minerai: Minerai; /** BRISÉE PAR LE JOUEUR — ses armes —, pas par un ennemi, une charge ni la tempête (voir `Ennemi.horsArmeA` ; les missions du vortex, Keko, 12/12). */ parLeJoueur?: boolean }
  /** UN SEGMENT DU LÉVIATHAN DÉTRUIT (voir `invasion.serpent`) ; `tete` : la sienne, la fin. */
  | { type: 'segmentDetruit'; id: number; x: number; y: number; rayon: number; tete: boolean; cap: number }
  /** UN ANNEAU DU LÉVIATHAN TIRE (la salve) : d'où, et vers où. */
  | { type: 'serpentTire'; id: number; x: number; y: number; dx: number; dy: number; /** Le boulet de sa queue (voir `serpent.attaques.boulet`). */ gros?: boolean }
  /** LA QUEUE DU LÉVIATHAN COMMENCE À CHARGER SON BOULET (voir `serpent.attaques.boulet`) : pas un télégraphe, l'animation. */
  | { type: 'bouletSeCharge'; id: number; x: number; y: number }
  | { type: 'ramasse'; x: number; y: number; par: 'joueur' | 'ennemi'; minerai: Minerai; /** Un cristal VIOLET (les missions du vortex). */ super?: boolean }
  /** Une pépite déposée à la station. */
  | { type: 'extrait'; x: number; y: number; pepites: number; cargaison: Cargaison }
  | { type: 'tir'; x: number; y: number }
  | { type: 'touche'; x: number; y: number }
  /** Le bouclier a pris le coup à la place de la coque. */
  | { type: 'bouclier'; x: number; y: number }
  /** Une plaque de blindage a pris le coup, et cassé (`k` : laquelle, depuis la première). */
  | { type: 'plaque'; x: number; y: number; k: number }
  /** Un leurre est posé (voir `ConfigVaisseau.leurre`). */
  | { type: 'leurre'; x: number; y: number }
  /** Le coup a corrompu la coque (les Innommés) : elle ne baisse pas encore. */
  | { type: 'corrompu'; x: number; y: number }
  /** Le coup a été esquivé : le vaisseau entre en déphasage (voir `dephasage`). */
  | { type: 'dephase'; x: number; y: number }
  /** Un insecte abattu a purgé de la corruption (`x`, `y` : où il est mort). */
  | { type: 'purge'; x: number; y: number }
  /** Une arme du joueur tire. */
  | { type: 'obus'; x: number; y: number; arme: string; /** Une traçante part (voir `Arme.tracante`). */ tracante?: boolean; /** UNE BALLE DE GATLING (voir `Arme.gatling`) : là où elle va — la page en tire le trait tout de suite, elle arrive souvent dans l'image même. */ vers?: Vecteur; /** Sa Cohérence, de 0 à 1 (voir `Arme.surchauffe`) : son son s'alourdit. */ chauffe?: number; /** Son BOUT PORTANT, de 0 à 1 (voir `Arme.boutPortant`). */ pres?: number; /** UN RAYON CONCENTRÉ (voir `Arme.concentre`) : sa cible au départ — la page en tire un trait, même si elle meurt dans l'image. */ rayonVers?: Vecteur }
  | { type: 'ennemiApparait'; id: number; x: number; y: number }
  /** Une tourelle est lancée ; elle se déploie (posée) ; une tourelle s'éteint (sa durée est passée, ou une plus jeune l'a remplacée). */
  | { type: 'tourelleLancee'; x: number; y: number }
  | { type: 'tourellePosee'; x: number; y: number }
  /** Un arc électrique d'un drone (son rang, `drone`) à sa cible (`id`), d'un point à l'autre (voir `Arme.eclair`). */
  | { type: 'arc'; x0: number; y0: number; x1: number; y1: number; drone: number; id: number }
  /** Une chaîne d'éclairs : du vaisseau, puis de cible en cible — `ids`, les ennemis touchés, dans l'ordre (voir `Arme.chaine`). */
  | { type: 'chaine'; points: Vecteur[]; ids: number[] }
  /** Le rayon commence son tour (voir `Arme.balayage`). */
  | { type: 'balayage'; duree: number; arme: string }
  /** Un pilier de lumière tombe du ciel (voir `Arme.balayage.pilier`) : où. */
  | { type: 'pilier'; x: number; y: number }
  | { type: 'implosion'; x: number; y: number; rayon: number; duree: number }
  | { type: 'goutte'; x: number; y: number; touche: boolean }
  | { type: 'eruption'; x: number; y: number; rayon: number }
  | { type: 'volcan'; x: number; y: number; rayon: number }
  /** Une entaille de la scie se rouvre (voir `Arme.scie.entaille`). */
  | { type: 'entailleOuverte'; id: number; x: number; y: number; /** Le sens de la scie qui coupe. */ cap: number; critique: boolean }
  /** Une scie coupe un ennemi (sa course, sa Toupie, une mini-scie) — la page en fait un son. */
  | { type: 'scieCoupe'; x: number; y: number }
  /** Le vaisseau relance sa scie par l'arrière (voir `Arme.scie.fronde`). */
  | { type: 'frondeRelance'; x: number; y: number }
  /** Un critique de la scie lance une mini-scie (voir `Arme.scie.boomerang`). */
  | { type: 'boomerang'; x: number; y: number }
  /** Une scie part ; le vaisseau la rattrape (voir `Arme.scie`). */
  | { type: 'scieLancee'; x: number; y: number; arme: string }
  | { type: 'scieRattrapee'; x: number; y: number }
  /** Une balise est posée ; une balise s'éteint ; une ligne entre deux balises, franchie, s'éclaire (voir `Arme.balise`). */
  | { type: 'balisePosee'; x: number; y: number; arme: string }
  | { type: 'baliseFinie'; x: number; y: number; arme: string }
  /** Une balise laser décharge en se posant (voir `lien.decharge`). */
  | { type: 'dechargeDeBalise'; x: number; y: number; rayon: number }
  | { type: 'ligne'; x0: number; y0: number; x1: number; y1: number; arme: string }
  /** Une boule de napalm s'écrase en flaque de feu (voir `Arme.napalm`). */
  | { type: 'flaque'; x: number; y: number; rayon: number }
  /** Un mini-missile explose (voir `Arme.zone`). */
  | { type: 'explosionDeZone'; x: number; y: number; rayon: number; /** L'arme qui éclate (l'orbe de plasma a sa gerbe à elle). */ arme?: string; /** Le rayon de son cœur (voir `Arme.epicentre`). */ coeur?: number }
  /** Le missile du Silo touche le sol, juste après son `explosionDeZone` (voir `Arme.silo`). */
  | { type: 'impactDuSilo'; x: number; y: number; rayon: number }
  | { type: 'tourelleFinie'; x: number; y: number }
  /** La Coordination : ces tourelles tirent ensemble sur l'ennemi en (x, y) (voir `Arme.pose.coordination`). */
  | { type: 'coordination'; x: number; y: number; de: Vecteur[] }
  /** Un obus touche le rival. */
  | { type: 'ennemiTouche'; id: number; x: number; y: number; critique: boolean }
  | { type: 'ennemiDetruit'; /** IL COMPTE : abattu, pas rongé par la tempête ni soufflé par sa propre larve (`sansButin` — les missions du vortex). */ compte?: boolean; id: number; x: number; y: number; vx: number; vy: number; /** Il est mort EN BRÛLANT (le lance-flammes) : il se consume au lieu d'éclater. */ brule?: boolean; /** Il est mort GELÉ (le givre) : il vole en éclats de glace. */ gele?: boolean; /** Sa sorte et sa taille (ses débris prennent l'acier de sa coque, en nombre selon sa taille). */ sorte?: SorteDInsecte; rayon?: number; /** Ce qu'il a lâché d'expérience en cristaux (Trophée le lâche une seconde fois). */ butin?: number }
  /** Une tornade de givre part du vaisseau ; elle s'éteint (voir `Arme.tornade`). */
  | { type: 'tornade'; x: number; y: number; arme: string }
  | { type: 'tornadeFinie'; x: number; y: number }
  /** Une salve part tout autour du vaisseau (voir `Arme.salve`). */
  | { type: 'salve'; x: number; y: number; arme: string }
  /** Une écharde de givre se condense autour du vaisseau ; une écharde part (voir `Arme.condense`). */
  | { type: 'condensation'; x: number; y: number }
  | { type: 'echarde'; x: number; y: number; arme: string }
  /** Un éclat se brise sur un insecte, ses fragments partent en cône derrière lui, le long de `cap` (voir `Arme.salve`). */
  | { type: 'eclatement'; x: number; y: number; cap: number }
  /** Un essaim de missiles part (voir `Arme.essaim`), de la bouche. */
  | { type: 'essaim'; x: number; y: number; arme: string }
  /** Un missile sort du silo (voir `Arme.silo`) : d'où, et sur quel insecte il retombera. */
  | { type: 'silo'; x: number; y: number; cible: number; arme: string }
  /** Une sphère de plasma part (voir `Arme.sphere`), s'éteint, tire ses petits traits (combien). */
  | { type: 'sphere'; x: number; y: number; arme: string }
  /** Un puits de plasma part, s'ouvre, éclate (voir `Arme.puits`). */
  | { type: 'puits'; x: number; y: number; arme: string }
  | { type: 'puitsOuvert'; x: number; y: number; rayon: number }
  | { type: 'puitsEclate'; x: number; y: number; rayon: number }
  /** Une météore d'arcane part du ciel ; elle frappe le sol (voir `Arme.meteore`). */
  | { type: 'meteore'; id: number; x: number; y: number; arme: string; /** La bouche du vaisseau au lancer : c'est de là qu'elle est appelée. */ x0: number; y0: number }
  | { type: 'meteoreImpact'; id: number; x: number; y: number }
  | { type: 'sphereFinie'; x: number; y: number }
  | { type: 'sphereTir'; x: number; y: number; tirs: number }
  /** Un railgun tire (voir `Arme.rail`) : le trait, de la bouche au bout de la portée. */
  | { type: 'rail'; x0: number; y0: number; x1: number; y1: number; arme: string }
  /** La bobine tesla foudroie un insecte (voir `Arme.sphere.foudre`). */
  | { type: 'foudre'; x0: number; y0: number; x1: number; y1: number }
  /** Un harpon se plante dans sa cible, ou son câble casse (voir `Arme.harpon`). */
  | { type: 'harponPlante'; x: number; y: number; id: number; /** La langue-harpon du Kraken (voir `Arme.harpon.langue`). */ langue?: boolean }
  /** Un coup critique détone (voir `Arme.detonation`). */
  | { type: 'detonation'; x: number; y: number; rayon: number; arme?: string }
  /** Le souffle d'un missile (voir `Arme.souffle`) : le cône part de (x, y) vers `cap`, sur `longueur`, `ouverture` de chaque côté. */
  | { type: 'souffle'; x: number; y: number; cap: number; longueur: number; ouverture: number; arme?: string }
  /** Une balle laisse un sillon électrique (voir `Arme.sillon`). */
  | { type: 'sillon'; x: number; y: number; gel: boolean; electrique: boolean }
  /** Un coup critique exécute un insecte qui en aurait réchappé (voir `Arme.execute`) : où, et sa taille. */
  | { type: 'execution'; x: number; y: number; rayon: number }
  | { type: 'harponCasse'; x: number; y: number; langue?: boolean }
  /** La balle du railgun traverse un insecte (voir `Arme.balle`), là où il est, filant à `cap`. */
  | { type: 'balleTraverse'; x: number; y: number; cap: number }
  /** Une tentacule s'étend vers un insecte, le pique (voir `Arme.tentacule`). */
  | { type: 'tentacule'; x: number; y: number }
  | { type: 'piqure'; x: number; y: number }
  /** Un coup de fouet part (voir `Arme.fouet`). */
  | { type: 'fouet'; x: number; y: number }
  /** Une bouture pousse sur son hôte, pique un voisin, se flétrit (voir `Arme.bouture`). */
  | { type: 'bouture'; x: number; y: number }
  | { type: 'coupDeBouture'; x: number; y: number }
  | { type: 'boutureFinie'; x: number; y: number }
  /** Un insecte pondu éclate en un petit nuage ; la nuée se dédouble ; la nuée fille s'éteint (voir `Arme.eclosion`, `Arme.essaimage`). */
  | { type: 'eclosionDeNuee'; x: number; y: number }
  | { type: 'essaimage'; x: number; y: number }
  /** Une couvée de larves naît sur le vaisseau (voir `Arme.couvee`). */
  | { type: 'couvee'; x: number; y: number }
  | { type: 'nueeFilleFinie'; x: number; y: number }
  /** La langue-harpon part de la gueule (voir `Arme.harpon.langue`). */
  | { type: 'langue'; x: number; y: number }
  /** Un coup de l'Envergure repousse un insecte (voir `Arme.deploiement.recul`) : où il était, et vers où (un vecteur unité). */
  | { type: 'repousse'; x: number; y: number; ux: number; uy: number }
  /** Un coup de la lacération (voir `Arme.tentacule.lacere`) : où, depuis quelle racine (son rang), le combientième. */
  | { type: 'laceration'; x: number; y: number; ancre: number; n: number }
  /** Le nuage d'insectes mord un insecte (voir `Arme.nuee`) : signalé toutes les `periode` secondes. */
  | { type: 'morsure'; id: number; x: number; y: number }
  /** Un rejeton naît, fouette sa proie (où elle est), s'éteint (voir `Arme.rejeton`). */
  | { type: 'rejeton'; x: number; y: number }
  /** Le cracheur vise, puis crache (voir `invasion.cracheur`). */
  | { type: 'cracheurVise'; id: number; x: number; y: number }
  /** La jauge d'un grand est pleine : il est étourdi (voir `ebranler`). */
  | { type: 'stagger'; id: number; x: number; y: number }
  /** Le colosse prépare une attaque, charge, crache une couronne (voir `menerLeColosse`). */
  // (`attaque` : celle du Léviathan, dont la charge, le souffle et le boulet se télégraphient tous en « charge » — pour son son)
  | { type: 'colossePrepare'; id: number; sorte: 'charge' | 'salve' | 'bond' | 'onde' | 'ruee'; x: number; y: number; attaque?: string }
  /** LE COLOSSE S'ÉLÈVE pour son bond, et RETOMBE — là, dans le cercle de `rayon` ; `touche` : le vaisseau y était (voir `colosse.attaques.bond`). */
  | { type: 'colosseBondit'; id: number; x: number; y: number }
  | { type: 'colosseAtterrit'; id: number; x: number; y: number; rayon: number; touche: boolean }
  | { type: 'colosseCharge'; id: number; x: number; y: number }
  | { type: 'colosseSalve'; id: number; x: number; y: number }
  /** L'ONDE DE CHOC DU COLOSSE, autour de lui, de `rayon` ; `touche` : un vaisseau y était (voir `colosse.attaques.onde`). */
  | { type: 'colosseOnde'; id: number; x: number; y: number; rayon: number; touche: boolean }
  | { type: 'cracheurCrache'; id: number; x: number; y: number }
  /** La bombe d'un mortier éclate (voir `invasion.mortier`). */
  | { type: 'bombeEclate'; x: number; y: number }
  /** UN MINI-OBUS DE LA RÉPLIQUE PART (voir `repliquer`), de l'insecte frappé d'un critique. */
  | { type: 'repliqueLancee'; x: number; y: number }
  /** UNE BALLE REBONDIT (voir `Arme.rebond`) : d'un ennemi à l'autre ; une balle de Gatling, en trait. */
  | { type: 'rebondDeBalle'; x0: number; y0: number; x1: number; y1: number; trait: boolean }
  /** UNE INTERCEPTION PART (voir `Arme.interception`) : de la bouche au point de rencontre, en `duree` s ; une bombe de mortier ou non. */
  | { type: 'interception'; x0: number; y0: number; x1: number; y1: number; duree: number; bombe: boolean }
  /** … ET LE PROJECTILE EST ABATTU, là. */
  | { type: 'projectileAbattu'; x: number; y: number; bombe: boolean }
  /** Un événement de la partie commence, réussit ou échoue (voir `invasion.progression`). */
  | { type: 'evenementCommence'; sorte: SorteDEvenement | 'boss'; rang: number; x: number; y: number }
  | { type: 'evenementReussi'; sorte: SorteDEvenement | 'boss'; rang: number; x: number; y: number }
  | { type: 'evenementRate'; sorte: SorteDEvenement | 'boss'; rang: number; x: number; y: number }
  /** UNE ÂME AUX YHG'THARR : un ennemi tué dans le cercle de la balise, son âme qui y est aspirée (voir `invasion.progression.zone`). */
  | { type: 'ameAspiree'; x: number; y: number; vers: { x: number; y: number } }
  /** UN OBJET D'UN ÉVÉNEMENT EST RAMASSÉ — une pépite d'or, une capsule (voir `invasion.progression.or`, `.capsules`). */
  /** (`pilote` : qui l'a ramassé — à plusieurs, l'événement va à SA liste, voir `avancerLEquipage`) */
  | { type: 'objetRamasse'; sorte: 'or' | 'capsules'; x: number; y: number; pilote?: number }
  /** UNE PORTE DE LA COURSE EST FRANCHIE (voir `invasion.progression.anneaux`) : la combientième, et si c'était la dernière. */
  | { type: 'porteFranchie'; x: number; y: number; a: number; k: number; derniere: boolean; /** Le circuit (voir `CircuitDeCourse`). */ circuit?: number }
  /** UNE ROCHE D'OR ÉCLATE et sème ses pépites (voir `invasion.progression.or`). */
  | { type: 'rocheDOrEclatee'; x: number; y: number; rayon: number }
  /** UN PORTAIL VECTRAN S'ACTIVE (voir `invasion.progression.portails`). */
  | { type: 'portailActive'; x: number; y: number }
  /** UN ŒUF XÉNOÏDE se lie à un vaisseau ; est rendu à la couveuse ; tombe d'un vaisseau abattu (voir `invasion.progression.couveuse`). */
  | { type: 'oeufLie'; x: number; y: number; pilote?: number }
  | { type: 'oeufAbsorbe'; x: number; y: number; vers: { x: number; y: number }; taille: number; id: number }
  /** Un assaillant mord le relais de la défense. */
  | { type: 'relaisMordu'; x: number; y: number }
  /** Le rayon d'un rayonneur part, dans sa bande (voir `invasion.rayonneur`). */
  | { type: 'rayonTire'; id: number; x: number; y: number; dx: number; dy: number; longueur: number; largeur?: number }
  /** Le spectre prépare sa téléportation (`x`, `y` : où il ira), puis s'y téléporte (`x0`, `y0` : d'où il part). */
  | { type: 'spectrePrepare'; id: number; sorte: 'large' | 'rafale' | 'teleport'; x: number; y: number }
  | { type: 'spectreTeleporte'; id: number; x0: number; y0: number; x: number; y: number }
  /** La citadelle prépare une attaque (`x`, `y` : le point de son saut), puis saute là où son projectile a fini (`x0`, `y0` : d'où elle part). */
  | { type: 'citadellePrepare'; id: number; sorte: 'obus' | 'bordee' | 'saut'; x: number; y: number }
  | { type: 'citadelleSaute'; id: number; x0: number; y0: number; x: number; y: number }
  /** Une tempête d'astéroïdes est annoncée : son télégraphe commence (voir `invasion.averse`). */
  | { type: 'averseAnnoncee'; id: number; x0: number; y0: number; dx: number; dy: number; longueur: number }
  /** Ses roches partent, au bout de son télégraphe. */
  | { type: 'averseLancee'; id: number; x: number; y: number }
  /** Une larve explosive s'amorce, puis explose (voir `invasion.larve`) ; `touche` : le vaisseau était dans sa zone. */
  | { type: 'larveAmorcee'; id: number; x: number; y: number; rayon: number; delai: number }
  /** Un scindeur se coupe en deux (voir `invasion.scindeur`). */
  | { type: 'scindeurCoupe'; x: number; y: number; cap: number; rayon: number }
  /** Le fil d'une paire de tisseurs se tend, tombe, frappe un vaisseau (voir `invasion.tisseur`). */
  | { type: 'filTendu'; x: number; y: number }
  /** Un clignoteur annonce son saut, puis surgit (voir `invasion.clignoteur`) ; `de` : d'où il part. */
  | { type: 'clignoteurAnnonce'; id: number; x: number; y: number }
  | { type: 'clignoteurSurgit'; id: number; x: number; y: number; de: { x: number; y: number }; touche: boolean }
  | { type: 'filCoupe'; x: number; y: number }
  | { type: 'filFrappe'; x: number; y: number }
  | { type: 'larveExplose'; x: number; y: number; rayon: number; touche: boolean }
  | { type: 'coupDeRejeton'; id: number; x: number; y: number }
  /** Le slash d'un rejeton faucheur (voir `Arme.faux`) : d'où, vers quel cap, dans quel sens, son arc. */
  | { type: 'faucheDeRejeton'; id: number; x: number; y: number; cap: number; sens: number; rayon: number; ouverture: number }
  | { type: 'rejetonFini'; x: number; y: number }
  | { type: 'folletFini'; x: number; y: number }
  | { type: 'deferlante'; x: number; y: number }
  /** Un rejeton se rue pour exploser, puis explose (voir `Arme.sacrifice`). */
  | { type: 'rueeDeRejeton'; id: number; x: number; y: number }
  | { type: 'sacrificeDeRejeton'; x: number; y: number; rayon: number }
  /** Une vrille d'ombre sort de sa flaque, saisit sa proie, la serre (signalé toutes les `periode` secondes), se fait arracher par un grand, rentre (voir `Arme.vrille`). */
  | { type: 'vrille'; id: number; x: number; y: number }
  /** Le Ver pond un œuf, il éclot, un mini-ver se dissout, un mini-ver mord (voir `Arme.ponte`). */
  | { type: 'oeuf'; x: number; y: number }
  | { type: 'eclosion'; id: number; x: number; y: number }
  | { type: 'miniVerFini'; id: number; x: number; y: number }
  | { type: 'morsureMiniVer'; id: number; x: number; y: number }
  /** Le Ver lance son épine d'os ; elle transperce un insecte ; elle finit sa course (voir `Arme.epines`). */
  | { type: 'epines'; x: number; y: number }
  | { type: 'transperce'; id: number; x: number; y: number }
  | { type: 'epineFinie'; x: number; y: number; cap: number }
  /** Le Tesseract lance son hypercube ; il touche le sol (son rang de contact, de 1 à `rebonds`) ; il s'éteint (voir `Arme.hypercube`). */
  | { type: 'hypercube'; x: number; y: number; arme: string }
  | { type: 'rebondHypercube'; id: number; x: number; y: number; rayon: number; contact: number }
  | { type: 'hypercubeFini'; x: number; y: number }
  /** Un dé du destin paraît au-dessus d'un insecte, son chiffre déjà tiré ; il s'abat (voir `Arme.de`). */
  | { type: 'de'; id: number; x: number; y: number; arme: string; face: number }
  | { type: 'deImpact'; id: number; x: number; y: number; face: number; rayon: number }
  /** Une coupe paraît (un cube commence à traverser le plan) ; elle se referme (voir `Arme.coupe`). */
  | { type: 'coupe'; id: number; x: number; y: number; arme: string }
  | { type: 'coupeFinie'; id: number; x: number; y: number; /** Combien d'insectes son point final a frappés. */ touches: number }
  /** Le drain d'âme accroche une âme (voir `Arme.drain`). */
  | { type: 'accroche'; id: number; x: number; y: number }
  | { type: 'saisie'; id: number; cible: number; x: number; y: number }
  | { type: 'serre'; id: number; x: number; y: number }
  | { type: 'arrache'; id: number; x: number; y: number }
  | { type: 'vrilleFinie'; id: number; x: number; y: number }
  /** La Vouivre crache (voir `Arme.crachat`) : la bouche, le cap, le cône ; un insecte se met à être rongé. */
  | { type: 'crachat'; x: number; y: number; cap: number; cone: number; portee: number; arme: string }
  | { type: 'ronge'; id: number; x: number; y: number }
  /** Une mine d'acide est lancée, éclate en gaz, s'éteint sans avoir servi (voir `Arme.mine`). */
  | { type: 'mineLancee'; x: number; y: number; arme: string }
  | { type: 'gaz'; x: number; y: number; rayon: number }
  | { type: 'mineFinie'; x: number; y: number }
  /** Le fléau frappe un insecte (voir `Arme.fleau`). */
  | { type: 'fleauFrappe'; x: number; y: number }
  /** Une masse du Bombardement touche le sol (voir `Arme.fleau.chute`). */
  | { type: 'chuteDeFleau'; x: number; y: number; rayon: number }
  | { type: 'chaineFrappe'; x: number; y: number }
  /** Un parasite est craché, s'accroche, saute à la mort de son hôte, meurt (voir `Arme.parasite`). */
  | { type: 'parasiteLance'; x: number; y: number; arme: string }
  | { type: 'parasiteAccroche'; id: number; x: number; y: number }
  | { type: 'parasiteSaute'; x: number; y: number }
  | { type: 'parasiteMort'; x: number; y: number }
  /** Un insecte entre dans le givre (il n'y était pas). */
  | { type: 'gele'; id: number; x: number; y: number }
  /** Un insecte se met à être électrocuté (il ne l'était pas) ; un arc d'électrocution saute de l'un à l'autre. */
  | { type: 'electrocute'; id: number; x: number; y: number }
  | { type: 'arcDElectrocution'; de: number; vers: number; x0: number; y0: number; x1: number; y1: number }
  /** Un insecte est figé (voir `Ennemi.figeA`) ; le feu se propage de l'un à l'autre (voir `propagerLeFeu`). */
  | { type: 'fige'; id: number; x: number; y: number; sorte: 'glace' | 'etourdi' }
  /** LE TROU NOIR s'ouvre au centre de l'arène ; le Léviathan né, il s'effondre (voir `invasion.serpent.trou`). */
  | { type: 'trouNoir'; x: number; y: number }
  | { type: 'trouNoirEffondre'; x: number; y: number; rayon: number }
  | { type: 'serpentSort'; x: number; y: number }
  /** LE LÉVIATHAN CHANGE DE PHASE (voir `serpent.attaques.phases`). */
  | { type: 'serpentPhase'; id: number; x: number; y: number; phase: number }
  /** La foudre tombe du ciel sur un insecte électrocuté (« Foudre » — voir `foudroyer`). */
  | { type: 'foudreDuCiel'; id: number; x: number; y: number }
  | { type: 'oeufsLaches'; x: number; y: number; n: number }
  /** Un insecte mort rongé laisse une flaque d'acide (« Dissolution » — voir `ELEMENTAIRES`). */
  | { type: 'flaqueDAcide'; x: number; y: number; rayon: number }
  | { type: 'feuPropage'; de: number; vers: number; x0: number; y0: number; x1: number; y1: number }
  /** Un obus en grappe lâche ses mini-obus au sommet de sa cloche (voir `Arme.grappe`). */
  | { type: 'grappe'; x: number; y: number; vie0: number }
  /** Un insecte est désigné par un critique de l'escorte (voir `Arme.designation`). */
  | { type: 'designe'; id: number; x: number; y: number }
  /** Une onde de choc part d'une explosion (voir `Arme.onde`). */
  | { type: 'ondeDeChoc'; x: number; y: number; portee: number; duree: number }
  /** Une boule tesla finit en décharge (« Court-circuit » — voir `Arme.sphere.court`). */
  | { type: 'courtCircuit'; x: number; y: number; rayon: number }
  /** Une boule tesla se charge d'un coup critique (« Accumulateur » — voir `Arme.sphere.accumulateur`). */
  | { type: 'sphereChargee'; x: number; y: number; charge: number }
  /** Un coup électrique sur un insecte déjà électrocuté : il tire sa chance de faire sauter un arc (voir `propagerLElectrocution`). */
  | { type: 'coupElectrique'; id: number; x: number; y: number; jusque: number; chance: number; degats: number; saut: number }
  /** Une nova de givre part du vaisseau (voir `Arme.nova`). */
  | { type: 'nova'; x: number; y: number; rayon: number }
  /** Une bombe part ; une bombe éclate. */
  | { type: 'bombe'; x: number; y: number }
  | { type: 'explosion'; x: number; y: number; rayon: number }
  | { type: 'perdu' }
  /** UN COFFRE PARAÎT (voir `invasion.coffres`) ; DÉTRUIT, il s'ouvre ; SA PUCE EST PRISE (`id` : la puce, pour ne la compter qu'une fois). */
  | { type: 'coffreApparu'; id: number; x: number; y: number }
  | { type: 'coffreOuvert'; id: number; x: number; y: number }
  | { type: 'puce'; id: number; x: number; y: number }
  /** LA TÉNACITÉ LE SAUVE (la maîtrise — voir `TENACITE`) : il n'est pas abattu, il reprend la moitié de son blindage. */
  | { type: 'tenacite'; x: number; y: number }
  /** L'invasion : une vague commence ; un insecte traverse le portail. */
  | { type: 'vague'; numero: number; nombre: number; cadrans: number[] }
  | { type: 'traverse'; id: number; x: number; y: number }
  /** L'invasion : un niveau gagné ; le joueur abattu revient au portail. */
  | { type: 'niveau'; niveau: number }
  | { type: 'retour' }
  /** LA RÉANIMATION COMMENCE (voir `invasion.retour.charge`) : là où elle est, sa durée avant l'explosion. */
  | { type: 'reanimation'; x: number; y: number; duree: number }
  /** UNE VIE RECHARGÉE, l'équipage était à zéro (voir `invasion.recharge`). */
  | { type: 'vieRechargee' }
  /** L'explosion de lumière du retour (voir `invasion.retour`) : là où il revient, et sur quel rayon. */
  | { type: 'deflagration'; x: number; y: number; rayon: number }
  /** L'invasion : le portail est tombé, la partie est finie. */
  | { type: 'fin'; vague: number }

export function nouveauVaisseau(): Vaisseau {
  return { x: 0, y: 0, vx: 0, vy: 0, cap: -Math.PI / 2, poussee: 0, parcouru: 0, contact: null }
}

export function nouveauMonde(c: ConfigVaisseau = VAISSEAU, graine = 1): Monde {
  return { t: 0, phase: 'vol', vaisseau: nouveauVaisseau(), coque: c.coque, coqueMax: c.coque, tableau: tableauVide(), bouclier: c.bouclier.points, plaques: Array.from({ length: c.plaques }, () => true), intouchableJusque: -1, corruption: 0, dephaseJusque: -100, plaqueCasseeA: 0, renaitJusque: -100, rochesPrises: [], toucheA: -100, forage: null, forages: [], ennemis: [], prochainEnnemiA: c.ennemi.apparait, prochaineDeriveA: c.derive.premier, invasion: { vague: 0, aNaitre: 0, prochainA: c.invasion.premiere, passes: 0, abattus: 0, xp: 0, niveau: 1, retourA: 0, vie: c.invasion.viePortail, vies: c.invasion.vies, miniBoss: 0, boss: 0, finie: false, cadrans: [], nes: 0 }, tirs: [], obus: [], armesA: [], creuse: new Map(), fore: new Map(), detruits: new Set(), pepites: [], minerai: 0, banque: 0, cargaison: cargaisonVide(), refuses: { fer: false, or: false, cristal: false }, tresor: cargaisonVide(), extraction: 0, sorti: false, boostA: -1000, bombes: [], charges: c.bombe.charges, prochainId: 1, graine: graine >>> 0 || 1, verrou: null, crache: false, drones: [], tourelles: [], flaques: [], balayage: null, canal: null, harpons: [], rafales: [], rafaleDesAiles: 0, salveDesAiles: -1e9, emballements: {}, tracantes: {}, faisceaux: [], sillons: [], ondes: [], balisesLaser: [], scies: [], balises: [], givres: [], tornades: [], novas: [], echardes: [], spheres: [], puits: [], meteores: [], tentacules: [], fouets: [], boutures: [], eclosions: [], nueesFilles: [], deploiement: 0, nuees: [], rejetons: [], larvesMortes: [], flaquesAcides: [], mines: [], fleaux: [], parasites: [], vrilles: [], liens: [], oeufs: [], brochettes: [], miniVers: [], hypercubes: [], des: [], coupes: [], rayonVu: null }
}

/** Un hachage entier déterministe (celui de pixelfx), et un réel dans [0, 1) qui en sort. */
export function hache(...ns: number[]): number {
  let h = 0x9e3779b9
  for (const n of ns) {
    h = Math.imul(h ^ (n | 0), 0x85ebca6b)
    h ^= h >>> 13
    h = Math.imul(h, 0xc2b2ae35)
    h ^= h >>> 16
  }
  return h >>> 0
}
export const tire = (...ns: number[]): number => hache(...ns) / 4294967296

/** (Le `tire` du module, sous un autre nom : `asteroideDeLaCase` le masque par sa version à graine.) */
const tirer = (...v: number[]): number => tire(...v)

/** L'astéroïde de la case (i, j), ou `null` si elle est vide : le même à chaque appel, pour une graine du champ donnée. */
export function asteroideDeLaCase(c: ConfigVaisseau, i: number, j: number): Asteroide | null {
  // (la graine du champ entre dans chaque tirage ; à zéro, les tirages de toujours)
  const g = c.champ.graine
  const tire = (a: number, b: number, k: number): number => (g === 0 ? tirer(a, b, k) : tirer(a, b, k, g))
  if (tire(i, j, 1) >= c.champ.densite) return null
  const taille = c.champ.case
  const rayon = c.champ.rayonMin + (c.champ.rayonMax - c.champ.rayonMin) * tire(i, j, 2) ** 1.6
  const x = (i + 0.2 + 0.6 * tire(i, j, 3)) * taille
  const y = (j + 0.2 + 0.6 * tire(i, j, 4)) * taille
  // le vide autour de chaque station (le parvis)
  const st = stationLaPlusProche(c, x, y)
  if (Math.hypot(x - st.x, y - st.y) < (st.x === 0 && st.y === 0 ? c.base.rayon : c.champ.vide) + rayon) return null
  // le filon : l'or et le cristal plus fréquents loin du départ ; la richesse biaisée vers les pauvres
  const loin = Math.min(1, Math.hypot(x, y) / c.filons.horizon)
  const pc = c.filons.cristalPres + (c.filons.cristalLoin - c.filons.cristalPres) * loin
  const po = c.filons.orPres + (c.filons.orLoin - c.filons.orPres) * loin
  const u = tire(i, j, 8)
  const minerai: Minerai = u < pc ? 'cristal' : u < pc + po ? 'or' : 'fer'
  const richesse = 0.25 + 0.75 * tire(i, j, 9) ** 1.4
  return { id: hache(i, j), x, y, rayon, graine: g === 0 ? hache(i, j, 5) : hache(i, j, 5, g), angle0: tire(i, j, 6) * Math.PI * 2, vitesseAngulaire: (tire(i, j, 7) - 0.5) * 1.2, minerai, richesse }
}

/**
 * LES STATIONS : une par case de `station.case` unités, les cases centrées sur les multiples (la case (i, j) va de
 * (i − ½) à (i + ½)) ; celle de (0, 0) est au point de départ, les autres à ±0,2 case de leur centre d'après leurs
 * coordonnées hachées. Rien n'est stocké : on retrouve la même station en revenant.
 */
export function stationDeLaCase(c: ConfigVaisseau, i: number, j: number): Vecteur {
  if (i === 0 && j === 0) return { x: 0, y: 0 }
  const taille = c.station.case
  return { x: (i + (tire(i, j, 81) - 0.5) * 0.4) * taille, y: (j + (tire(i, j, 82) - 0.5) * 0.4) * taille }
}

/** La station la plus proche de (x, y), parmi celles des neuf cases autour (une station ne sort jamais de sa case). */
export function stationLaPlusProche(c: ConfigVaisseau, x: number, y: number): Vecteur {
  if (c.station.seule) return { x: 0, y: 0 }
  const i0 = Math.round(x / c.station.case)
  const j0 = Math.round(y / c.station.case)
  let meilleure: Vecteur = { x: 0, y: 0 }
  let dmin = Infinity
  for (let j = j0 - 1; j <= j0 + 1; j++)
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const st = stationDeLaCase(c, i, j)
      const d = Math.hypot(st.x - x, st.y - y)
      if (d < dmin) (dmin = d), (meilleure = st)
    }
  return meilleure
}

/** Les astéroïdes dont la case touche le carré de demi-côté `portee` autour de (x, y). */
export function asteroidesAutour(c: ConfigVaisseau, x: number, y: number, portee: number): Asteroide[] {
  const taille = c.champ.case
  const i0 = Math.floor((x - portee) / taille)
  const i1 = Math.floor((x + portee) / taille)
  const j0 = Math.floor((y - portee) / taille)
  const j1 = Math.floor((y + portee) / taille)
  const liste: Asteroide[] = []
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const a = asteroideDeLaCase(c, i, j)
      if (a !== null) liste.push(a)
    }
  return liste
}

/** Les astéroïdes autour de (x, y) qui tiennent encore. */
export function asteroidesVisibles(c: ConfigVaisseau, m: Monde, x: number, y: number, portee: number): Asteroide[] {
  return asteroidesAutour(c, x, y, portee).filter((a) => !m.detruits.has(a.id))
}

/** Les points qu'une roche peut encaisser avant d'éclater. */
export const solidite = (c: ConfigVaisseau, a: Asteroide): number => c.forage.durete * a.rayon * a.rayon

/** L'écart d'angle le plus court de `de` vers `vers`, dans [−π, π]. */
/** La vitesse à laquelle un tireur à portée pivote vers sa cible (radians par seconde — voir `conduireLInsecte`). */
const PIVOT_DES_TIREURS = 4
const ecartDAngle = (de: number, vers: number): number => Math.atan2(Math.sin(vers - de), Math.cos(vers - de))

type Moteur = { poussee: number; vitesseMax: number; rotation: number; rayon: number; /** Il traverse les roches (le joueur déphasé — voir `dephasage`). */ fantome?: boolean; /** Sa masse, s'il peut traverser les roches légères (le joueur ; le rival n'en a pas). */ masse?: number; /** Son virage (voir `ConfigVaisseau.virage`) : le joueur seul. */ virage?: number }

/**
 * Fait voler un corps de `dt` secondes sous une direction (longueur 0 à 1) : la poussée, le frein du vide, le plafond,
 * le nez qui se tourne, puis les chocs contre les astéroïdes — sauf ceux de `detruits`, qui ne sont plus là (Keko :
 * « quand je détruis un astéroïde je collisionne toujours avec son ancienne position »). Rend le corps neuf et les chocs.
 */
export function voler(c: ConfigVaisseau, moteur: Moteur, v: Vaisseau, dt: number, direction: Vecteur, detruits: ReadonlySet<number> = new Set(), regard?: Vecteur): { vaisseau: Vaisseau; chocs: Choc[] } {
  const n = Math.hypot(direction.x, direction.y)
  const force = Math.min(1, n)
  // (pousser à l'opposé du nez pousse moins — que le nez soit tenu par un regard ou qu'il n'ait pas encore tourné)
  const derriere = n > 0 ? Math.max(0, -((direction.x / n) * Math.cos(v.cap) + (direction.y / n) * Math.sin(v.cap))) : 0
  const part = 1 - (1 - c.marcheArriere) * derriere
  let vx = v.vx + (n > 0 ? (direction.x / n) * force * part * moteur.poussee * dt : 0)
  let vy = v.vy + (n > 0 ? (direction.y / n) * force * part * moteur.poussee * dt : 0)
  // LE FREIN DU VIDE NE S'OPPOSE PLUS À LA POUSSÉE (Keko, 13/11 : « très chiant que l'accélération basse entraîne une
  // incapacité d'atteindre la vitesse max — il ne faudrait jamais que ça arrive »). Le frein étant proportionnel à la
  // vitesse, une petite poussée s'équilibrait avec lui bien avant la pointe : la pointe n'était qu'un plafond rarement
  // atteint. Désormais il ne freine que CE QUI N'EST PAS POUSSÉ : la part de la vitesse qui va dans le sens du manche
  // lui échappe (à proportion de la force du manche), le reste — la dérive de côté, l'élan contraire — freine comme
  // avant. Manche lâché, tout freine. Ainsi LA POINTE EST TOUJOURS ATTEINTE, et l'accélération dit en combien de temps.
  const frein = Math.exp(-c.frein * dt)
  if (n > 0) {
    const ux = direction.x / n
    const uy = direction.y / n
    const pousse = Math.max(0, vx * ux + vy * uy)
    const garde = pousse * (force + (1 - force) * frein)
    vx = (vx - pousse * ux) * frein + garde * ux
    vy = (vy - pousse * uy) * frein + garde * uy
  } else {
    vx *= frein
    vy *= frein
  }
  // (LE VIRAGE : la vitesse plie vers le manche, sans perdre son élan, d'autant plus vite qu'on pousse fort)
  const vir = moteur.virage ?? 0
  if (vir > 0 && n > 0.05) {
    const sp = Math.hypot(vx, vy)
    if (sp > 1) {
      const a = Math.atan2(vy, vx)
      const e = ecartDAngle(a, Math.atan2(direction.y, direction.x))
      const r = a + Math.sign(e) * Math.min(Math.abs(e), vir * force * dt)
      vx = Math.cos(r) * sp
      vy = Math.sin(r) * sp
    }
  }
  const vitesse = Math.hypot(vx, vy)
  if (vitesse > moteur.vitesseMax) {
    vx *= moteur.vitesseMax / vitesse
    vy *= moteur.vitesseMax / vitesse
  }
  // le nez : vers le manche quand on pousse, sinon vers où l'on glisse (s'il y a une vitesse à suivre) — SAUF SI ON
  // REGARDE AILLEURS (Keko, 12/11 : un second doigt « prend le pas sur l'orientation » : on avance d'un côté, on
  // regarde de l'autre) : `regard`, s'il est donné et franc, dit où va le nez ; la poussée, elle, suit toujours le manche
  let cap = v.cap
  const regarde = regard !== undefined && Math.hypot(regard.x, regard.y) > 0.05
  const voulu = regarde ? Math.atan2(regard.y, regard.x) : n > 0.05 ? Math.atan2(direction.y, direction.x) : vitesse > 6 ? Math.atan2(vy, vx) : cap
  const ecart = ecartDAngle(cap, voulu)
  if (!c.omni) cap += Math.sign(ecart) * Math.min(Math.abs(ecart), moteur.rotation * dt)
  let x = v.x + vx * dt
  let y = v.y + vy * dt
  // les chocs : repoussé hors de l'astéroïde, la vitesse normale rendue en partie ; un choc n'est rapporté que s'il
  // est franc (au-dessus du seuil) et nouveau (on ne touchait pas déjà cette roche)
  const chocs: Choc[] = []
  let contact: number | null = null
  for (const a of moteur.fantome === true ? [] : asteroidesAutour(c, x, y, c.champ.rayonMax + moteur.rayon + 2)) {
    if (detruits.has(a.id)) continue
    const dx = x - a.x
    const dy = y - a.y
    const d = Math.hypot(dx, dy) || 0.001
    const minimum = a.rayon + moteur.rayon
    if (d >= minimum) continue
    const nx = dx / d
    const ny = dy / d
    const vn = vx * nx + vy * ny
    // (UNE ROCHE TROP LÉGÈRE pour ce vaisseau, heurtée franchement : il la traverse — ni repoussé, ni renvoyé —, ralenti
    // de la part qu'elle pèse ; c'est l'appelant qui la brise)
    const q = moteur.masse === undefined ? Infinity : (c.collision.masseRoche * a.rayon * a.rayon) / moteur.masse
    if (q < c.collision.perce && -vn >= c.seuilChoc) {
      vx *= 1 - q
      vy *= 1 - q
      chocs.push({ x: a.x + nx * a.rayon, y: a.y + ny * a.rayon, force: -vn, asteroide: a.id, perce: q })
      continue
    }
    x = a.x + nx * minimum
    y = a.y + ny * minimum
    if (vn < 0) {
      vx -= (1 + c.rebond) * vn * nx
      vy -= (1 + c.rebond) * vn * ny
      if (-vn >= c.seuilChoc && v.contact !== a.id) chocs.push({ x: a.x + nx * a.rayon, y: a.y + ny * a.rayon, force: -vn, asteroide: a.id })
    }
    contact = a.id
  }
  return { vaisseau: { x, y, vx, vy, cap, poussee: force, parcouru: v.parcouru + vitesse * dt, contact }, chocs }
}

/** Le vaisseau du joueur avance (le moteur du joueur). */
export function avancer(c: ConfigVaisseau, v: Vaisseau, dt: number, direction: Vecteur, detruits: ReadonlySet<number> = new Set()): { vaisseau: Vaisseau; chocs: Choc[] } {
  return voler(c, c, v, dt, direction, detruits)
}

/** La roche la plus proche (de sa surface) de (x, y), à `portee` au plus ; `null` sinon. */
function rocheLaPlusProche(c: ConfigVaisseau, m: Monde, x: number, y: number, portee: number): { roche: Asteroide; d: number } | null {
  let meilleure: { roche: Asteroide; d: number } | null = null
  for (const a of asteroidesVisibles(c, m, x, y, portee + c.champ.rayonMax)) {
    const d = Math.hypot(a.x - x, a.y - y) - a.rayon
    if (d <= portee && (meilleure === null || d < meilleure.d)) meilleure = { roche: a, d }
  }
  return meilleure
}

/** Un laser creuse une roche de `points` : elle éclate si elle n'en peut plus (ses pépites naissent), sinon le forage est rendu. */
function creuserLaRoche(c: ConfigVaisseau, m: Monde, a: Asteroide, depuis: Vecteur, points: number, ev: Evenement[], double = 0): Forage | null {
  const dx = a.x - depuis.x
  const dy = a.y - depuis.y
  const d = Math.hypot(dx, dy) || 1
  const creuse = (m.creuse.get(a.id) ?? 0) + points
  const total = solidite(c, a)
  m.fore.set(a.id, (m.fore.get(a.id) ?? 0) + points)
  if (creuse < total) {
    m.creuse.set(a.id, creuse)
    return { sorte: 'roche', cible: a.id, x: a.x - (dx / d) * a.rayon, y: a.y - (dy / d) * a.rayon, part: creuse / total }
  }
  eclaterLaRoche(c, m, a, ev, double)
  return null
}

/** La roche éclate : elle quitte le monde et laisse ses pépites — chacune a `double` chances de naître deux fois (le filon double du labo, pour le laser du joueur seul). */
function eclaterLaRoche(c: ConfigVaisseau, m: Monde, a: Asteroide, ev: Evenement[], double = 0): void {
  // (LA PART CREUSÉE À LA FOREUSE : c'est elle qui rend des pépites — entière si le laser a tout fait, nulle s'il n'y a pas touché)
  const part = Math.min(1, (m.fore.get(a.id) ?? 0) / solidite(c, a))
  m.creuse.delete(a.id)
  m.fore.delete(a.id)
  m.detruits.add(a.id)
  ev.push({ type: 'eclat', x: a.x, y: a.y, rayon: a.rayon, graine: a.graine, minerai: a.minerai })
  // tant de pépites de son minerai : selon sa taille ET sa richesse (une pauvre en rend le tiers d'une riche), fois la part forée
  const n = part >= 1 ? Math.max(1, Math.round(a.rayon * c.forage.pepitesParRayon * (0.4 + 1.2 * a.richesse))) : Math.round(Math.max(1, a.rayon * c.forage.pepitesParRayon * (0.4 + 1.2 * a.richesse)) * part)
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2 + tire(a.graine, 20, i) * 1.2
    const vit = 20 + 40 * tire(a.graine, 21, i)
    m.pepites.push({ id: m.prochainId++, x: a.x + Math.cos(an) * a.rayon * 0.5, y: a.y + Math.sin(an) * a.rayon * 0.5, vx: Math.cos(an) * vit, vy: Math.sin(an) * vit, graine: hache(a.graine, i), minerai: a.minerai })
    if (double > 0 && tire(a.graine, 22, i) < double) {
      const an2 = an + 0.5
      m.pepites.push({ id: m.prochainId++, x: a.x + Math.cos(an2) * a.rayon * 0.5, y: a.y + Math.sin(an2) * a.rayon * 0.5, vx: Math.cos(an2) * vit * 0.8, vy: Math.sin(an2) * vit * 0.8, graine: hache(a.graine, i, 7), minerai: a.minerai })
    }
  }
}

/**
 * LES DÉGÂTS PAR ATTAQUE (Keko, 14/12 : « à la fin, un tableau avec chaque arme, les dégâts qu'elle a faits, en chiffres et
 * en pourcentage des dégâts totaux, et le nombre d'ennemis qu'elle a tués ») : tout coup porté à un ennemi passe par ici,
 * avec sa SOURCE — l'identifiant de l'arme, ou un état (`brulure`, `corrosion`, `electrocution`, `poison`), ou autre chose
 * (`averse`, `kamikaze`, `retour`, `bombe` ; les collisions, plus — Keko, 14/12). Ne compte que ce qui entame vraiment : pas une roche, pas un
 * invincible, pas au-delà de la vie qui restait. Le dernier qui l'a touché est noté : c'est lui qui le tue
 * (`Monde.attaques`, au pilote dont c'est le tour).
 */
export type CompteDUneAttaque = { degats: number; tues: number }
export function blesser(m: Monde, e: Ennemi, degats: number, source: string | undefined): void {
  if (source !== undefined && degats > 0 && e.pv > 0 && e.asteroide === undefined && e.invincible !== true) {
    const a = ((m.attaques ??= {})[source] ??= { degats: 0, tues: 0 })
    a.degats += Math.min(degats, e.pv)
    e.dernierCoup = source
  }
  e.pv -= degats
}
/** Un choc abîme la roche heurtée de tant de points ; elle éclate si elle n'en peut plus. */
function abimerLaRoche(c: ConfigVaisseau, m: Monde, choc: Choc, points: number, ev: Evenement[]): void {
  if (points <= 0) return
  const a = asteroidesVisibles(c, m, choc.x, choc.y, c.champ.rayonMax + 2).find((r) => r.id === choc.asteroide)
  if (a === undefined) return
  const creuse = (m.creuse.get(a.id) ?? 0) + points
  if (creuse >= solidite(c, a)) eclaterLaRoche(c, m, a, ev)
  else m.creuse.set(a.id, creuse)
}

/** Les points qu'un choc coûte, par unité de vitesse au-delà du seuil. */
const coutDuChoc = (c: ConfigVaisseau, choc: Choc, parUnite: number): number => Math.max(0, choc.force - c.seuilChoc) * parUnite

/**
 * LARGUER (Keko, 11/11 : « je remplis ma soute avec du fer involontairement (l'aimant) et quand j'arrive au cristal je
 * n'ai pas la place » — « permettre l'accès à la soute via un bouton, avec la possibilité de larguer des loots ; ils sont
 * alors détruits ») : tant de pépites de ce minerai quittent la soute et ne vont nulle part (ni pépites libres, ni
 * trésor). Rend combien sont vraiment parties (pas plus qu'on n'en porte).
 */
export function larguer(m: Monde, minerai: Minerai, combien: number): number {
  const n = Math.max(0, Math.min(Math.floor(combien), m.cargaison[minerai]))
  m.cargaison[minerai] -= n
  m.minerai -= n
  return n
}

/** L'ennemi est abattu : il quitte le monde, le suivant est annoncé, il rend son butin et des pépites. */
/** LA PURGE (les Innommés) : un insecte abattu en (x, y) rend saine une part de la corruption — voir la configuration. */
export function purger(c: ConfigVaisseau, m: Monde, x: number, y: number, ev: Evenement[]): void {
  if (c.corruption.purge <= 0 || m.corruption <= 0 || m.phase !== 'vol') return
  m.corruption = Math.max(0, m.corruption - c.corruption.purge)
  ev.push({ type: 'purge', x, y })
}
/** (`sansButin` : il meurt sans rien lâcher — dans la tempête, voir `conduireLInsecte` ; et il ne compte pas comme abattu) */
export function abattreLEnnemi(c: ConfigVaisseau, m: Monde, e: Ennemi, ev: Evenement[], sansButin = false): void {
  // (DÉJÀ PARTI, il ne meurt pas deux fois : mort dans la tempête, un coup de la même image le retrouvait à zéro et lui
  // faisait lâcher son butin — mesuré)
  if (!m.ennemis.includes(e)) return
  // (INVINCIBLE — le Léviathan, sauf sa queue : il ne meurt pas, sa vie revient — voir `invasion.serpent`)
  if (e.invincible === true) {
    e.pv = e.segment?.pvMax ?? Math.max(1, e.pv)
    return
  }
  m.ennemis = m.ennemis.filter((x) => x !== e)
  // (UN TISSEUR NE MEURT PAS SEUL : sa vie est celle de la paire, son jumeau tombe avec lui — voir `invasion.tisseur`)
  if (e.sorte === 'tisseur' && e.lien !== undefined) {
    const j = m.ennemis.find((o) => o.id === e.lien && o.lien === e.id)
    if (j !== undefined) abattreLEnnemi(c, m, j, ev, sansButin)
  }
  m.prochainEnnemiA = m.t + c.ennemi.revient
  // (UN COFFRE DÉTRUIT s'ouvre et lâche SA PUCE — voir `invasion.coffres` ; ni cristaux, ni compte de roche)
  if (e.asteroide?.coffre === true) {
    ev.push({ type: 'coffreOuvert', id: e.id, x: e.corps.x, y: e.corps.y })
    // (AU CENTRE DU COFFRE — Keko, 12/12 ; d'abord un peu au-dessus)
    m.pepites.push({ id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: 0, vy: 0, graine: hache(e.id, 77), minerai: 'fer', puce: true, neeA: m.t })
    return
  }
  // (LA PURGE : un ennemi qui meurt dans sa zone y compte, de quoi qu'il meure — voir `invasion.progression.zone`)
  const pz = m.progression?.enCours
  if (pz?.sorte === 'zone' && e.asteroide === undefined && Math.hypot(e.corps.x - pz.x, e.corps.y - pz.y) <= pz.rayon + rayonDe(c, e)) {
    pz.tues += 1
    // (… SON ÂME AUX YHG'THARR — Keko, 30/11 : « quand on tue un ennemi dans la zone, une âme aspirée par la balise »)
    ev.push({ type: 'ameAspiree', x: e.corps.x, y: e.corps.y, vers: { x: pz.x, y: pz.y } })
  }
  // (UNE LARVE EXPLOSIVE ABATTUE LAISSE SON CADAVRE, qui explosera — voir `invasion.larve`, `menerLesLarvesMortes`)
  if (e.sorte === 'larve' && !sansButin && c.invasion.active) {
    m.larvesMortes.push({ id: e.id, x: e.corps.x, y: e.corps.y, cap: e.corps.cap, amorceA: e.amorceA ?? m.t, faible: faiblesseDe(c, m, e), ...(e.pour === undefined ? {} : { pour: e.pour }) })
    if (e.amorceA === undefined) ev.push({ type: 'larveAmorcee', id: e.id, x: e.corps.x, y: e.corps.y, rayon: c.invasion.larve.explosion.rayon, delai: c.invasion.larve.explosion.delai })
  }
  // (PONDU PAR LA NUÉE, il éclate en un petit nuage — voir `Arme.eclosion`)
  if (e.oeuf !== undefined && e.oeuf.jusque > m.t && e.asteroide === undefined) {
    const ec = c.armes[e.oeuf.arme]?.eclosion
    if (ec !== undefined) {
      m.eclosions.push({ arme: e.oeuf.arme, x: e.corps.x, y: e.corps.y, nee: m.t, jusque: m.t + ec.duree, mordA: m.t, larves: larvesDe(e) })
      ev.push({ type: 'eclosionDeNuee', x: e.corps.x, y: e.corps.y })
    }
  }
  // (UN SCINDEUR ABATTU SE COUPE EN DEUX — voir `invasion.scindeur` ; mort sans butin, dans la tempête, il s'y perd entier)
  if (e.sorte === 'scindeur' && !sansButin && c.invasion.active && (e.scission ?? 0) < c.invasion.scindeur.scission.generations) scinder(c, m, e, ev)
  const ro = e.asteroide
  if (c.invasion.active && ro === undefined && !sansButin) m.invasion.abattus += 1
  // (« DISSOLUTION » : mort rongé, il laisse une flaque d'acide à sa taille — voir `ELEMENTAIRES` ; elle n'est à aucune arme)
  if (ro === undefined && !sansButin && c.elementaires.dissolution && e.acide !== undefined && e.acide.jusque > m.t) {
    const D = ELEMENTAIRES.dissolution
    // (sa taille, celle de l'insecte ; sa taille et sa durée, grandies par les cartes des armes qui rongent — Keko, 01/12)
    const F = c.flaqueDeDissolution
    const rayon = rayonDe(c, e) * D.taille * F.zone
    m.givres.push({ id: m.prochainId++, arme: -1, x: e.corps.x, y: e.corps.y, nee: m.t, rayon, duree: D.duree * F.duree, dps: D.dps * (1 + c.renforts.corrosion), ralenti: 1, poison: true, irreguliere: true, corrosion: { duree: D.duree, bonus: e.acide.bonus } })
    ev.push({ type: 'flaqueDAcide', x: e.corps.x, y: e.corps.y, rayon })
  }
  // (« COMBUSTION » : mort en feu, il explose — voir `ELEMENTAIRES` ; ELLE ENFLAMME CE QU'ELLE TOUCHE — Keko, 01/12 —, donc ce
  // qu'elle tue explose à son tour)
  if (ro === undefined && !sansButin && c.elementaires.combustion && (e.bruleA ?? -1) > m.t) {
    const B = ELEMENTAIRES.combustion
    const r = rayonDe(c, e) * B.taille * c.explosionDeCombustion
    ev.push({ type: 'explosionDeZone', x: e.corps.x, y: e.corps.y, rayon: r })
    for (const o of [...m.ennemis]) {
      if (o.asteroide !== undefined || Math.hypot(o.corps.x - e.corps.x, o.corps.y - e.corps.y) > r + rayonDe(c, o)) continue
      brulerAuContact(c, m, o, 6, c.brulureDesEtats > 0 ? c.brulureDesEtats : e.dpsBrulure ?? 0)
      blesser(m, o, B.degats * (1 + c.renforts.feu), 'brulure')
      ev.push({ type: 'ennemiTouche', id: o.id, x: o.corps.x, y: o.corps.y, critique: false })
      if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
    }
  }
  // (UN ANNEAU DU LÉVIATHAN VERROUILLÉ ABATTU : le verrou passe à l'anneau vulnérable suivant — voir `verrouiller`)
  if (e.segment !== undefined && e.sorte === 'serpent' && m.verrou === e.id) m.verrou = anneauVulnerable(m)?.id ?? null
  // (LE TABLEAU : au pilote dont c'est le tour — celui qui porte le coup fatal ; les grands, à l'équipe — voir `invasion.points`)
  if (c.invasion.active && !sansButin) {
    if (ro !== undefined) m.tableau = { ...m.tableau, roches: m.tableau.roches + 1, pointsDeRoches: m.tableau.pointsDeRoches + pointsDeLaRoche(c, ro.rayon) }
    else if (e.grand === true) {
      // (LE LÉVIATHAN NE COMPTE QU'ABATTU TOUT ENTIER — Keko, 14/12 : « je n'ai pas tué le boss et j'ai eu les crédits du
      // boss » : chaque anneau abattu comptait un boss ; seul le dernier compte)
      if (e.segment !== undefined && m.ennemis.some((o) => o.segment !== undefined && o.sorte === e.sorte)) {
        // (un anneau, pas le dernier : rien)
      } else if (e.boss === true) m.invasion.boss += 1
      else m.invasion.miniBoss += 1
    } else m.tableau = { ...m.tableau, insectes: m.tableau.insectes + 1, points: m.tableau.points + pointsDeLInsecte(c, e) }
    // (SON TUEUR : la source du dernier coup — voir `blesser`)
    if (ro === undefined && e.dernierCoup !== undefined) ((m.attaques ??= {})[e.dernierCoup] ??= { degats: 0, tues: 0 }).tues += 1
  }
  purger(c, m, e.corps.x, e.corps.y, ev)
  // (UNE ROCHE QUI DÉRIVE éclate comme une roche, et rend ses pépites — voir `derive`)
  if (ro !== undefined) ev.push({ type: 'eclat', x: e.corps.x, y: e.corps.y, rayon: ro.rayon, graine: ro.graine, minerai: 'fer', parLeJoueur: !sansButin && (e.horsArmeA === undefined || m.t - e.horsArmeA > 0.1) })
  // (UN SEGMENT DU LÉVIATHAN : il explose, et NE LÂCHE PAS DE CRISTAUX — Keko, 29/11)
  else if (e.segment !== undefined) {
    ev.push({ type: 'segmentDetruit', id: e.id, x: e.corps.x, y: e.corps.y, rayon: rayonDe(c, e), tete: e.segment.rang === 0, cap: e.corps.cap })
    // (… SAUF LA TÊTE, la dernière à tomber : le Léviathan abattu lâche ses super cristaux — voir `invasion.superCristal` ;
    // SEULE LA TÊTE, quoi qu'il arrive — Keko, 03/12 : « chaque segment détruit lâche un paquet de cristaux violets » ;
    // d'abord « le dernier segment vivant », lu sur la vie des autres)
    if (!sansButin && e.segment.rang === 0)
      for (let i = 0; i < c.invasion.superCristal.boss; i++) {
        const an = (i / c.invasion.superCristal.boss) * Math.PI * 2 + tire(e.id, 39, i)
        const vit = 30 + 40 * tire(e.id, 40, i)
        m.pepites.push({ id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: Math.cos(an) * vit, vy: Math.sin(an) * vit, graine: hache(e.id, 50 + i), minerai: 'fer', super: true, valeur: c.invasion.superCristal.valeur })
      }
    return
  } else ev.push({ type: 'ennemiDetruit', compte: !sansButin, id: e.id, x: e.corps.x, y: e.corps.y, vx: e.corps.vx, vy: e.corps.vy, brule: (e.bruleA ?? -1) > m.t, gele: (e.bruleA ?? -1) <= m.t && (e.geleA ?? -1) > m.t, ...(e.sorte !== undefined ? { sorte: e.sorte } : {}), rayon: rayonDe(c, e) })
  // il rend sa cargaison, minerai par minerai, plus tant de pépites de fer
  const rendues: Minerai[] = []
  for (const k of MINERAIS) for (let i = 0; i < e.cargaison[k]; i++) rendues.push(k)
  if (sansButin) return
  // (UNE ROCHE D'OR ne lâche pas de cristaux — Keko, 01/12 : seulement ses pépites d'or, voir `invasion.progression.or`)
  if (ro?.or === true) return
  // (une roche violette : pas de cristal vert, seulement ses super cristaux — voir `derive.violette`)
  // (PROSPECTEUR, la relique : les roches rendent plus — voir `ConfigVaisseau.prospecteur`)
  const total = ro?.violette === true ? 0 : ro !== undefined ? Math.round(butinDeLaRoche(c, ro.pvMax) * (1 + c.prospecteur)) : butinDe(c, e)
  // (son butin, sur son événement — voir Trophée, `ConfigVaisseau.trophee`)
  for (let i = ev.length - 1; i >= 0; i--) {
    const x = ev[i]
    if (x.type === 'ennemiDetruit' && x.id === e.id) {
      x.butin = total
      break
    }
  }
  // (AU VORTEX, LE BUTIN EN GEMMES — voir `invasion.gemmes` ; et l'aimant, rarement — voir `invasion.aimant`)
  const valeurs: number[] = []
  if (c.invasion.active) for (const v of gemmesDuButin(c, total)) (rendues.push('fer'), valeurs.push(v))
  // (UN MINI-BOSS, UNE ROCHE VIOLETTE : leurs super cristaux — voir `invasion.superCristal`, `derive.violette`)
  if (c.invasion.active) for (let i = 0; i < superCristauxDe(c, e); i++) (rendues.push('fer'), valeurs.push(-3))
  else for (let i = 0; i < total; i++) rendues.push('fer')
  const aimant = c.invasion.active && ro === undefined && tire(e.id, 35) < c.invasion.aimant
  if (aimant) (rendues.push('fer'), valeurs.push(0))
  // (UN INSECTE, SOUS LES ARMES D'UN VAISSEAU À PLAQUES : peut-être une plaque — voir `invasion.plaque`)
  // (… DU SUPER BLINDAGE, avec Ferraillage — voir `ConfigVaisseau.superPlaque`)
  if (c.invasion.active && ro === undefined && c.plaques > 0 && tire(e.id, 37) < chanceDePlaque(c, e)) (rendues.push('fer'), valeurs.push(c.superPlaque > 0 && tire(e.id, 41) < c.superPlaque ? -4 : -1))
  // (UN OBJET DE RACE, avec sa carte — voir `ConfigVaisseau.adn`)
  if (c.invasion.active && ro === undefined) OBJETS_DE_RACE.forEach((o, j) => (c[o] > 0 && tire(e.id, 42 + j) < chanceDObjet(c, e) ? (rendues.push('fer'), valeurs.push(-5 - j)) : undefined))
  // (UN INSECTE : peut-être un soin — voir `invasion.soin`)
  if (c.invasion.active && ro === undefined && tire(e.id, 38) < c.invasion.soin.chance) (rendues.push('fer'), valeurs.push(-2))
  const n = rendues.length
  const dec = n - valeurs.length
  // (LES CHAROGNARDS : achevé par la nuée, l'insecte ne lâche pas ses cristaux, ils comptent tout de suite, et plus — voir `Arme.charognards`)
  const charo = c.invasion.active && ro === undefined && e.devore === true ? c.armes.find((a) => a.charognards !== undefined)?.charognards : undefined
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2 + tire(e.id, 30, i)
    const vit = 20 + 40 * tire(e.id, 31, i)
    const val = i >= dec ? valeurs[i - dec] : undefined
    if (charo !== undefined && val !== undefined && val > 0) {
      gagnerLaPepite(c, m, { id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: 0, vy: 0, graine: hache(e.id, i), minerai: rendues[i], valeur: val * (1 + charo.bonus) }, ev)
      ev.push({ type: 'ramasse', x: e.corps.x, y: e.corps.y, par: 'joueur', minerai: rendues[i] })
      continue
    }
    m.pepites.push({ id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: Math.cos(an) * vit + e.corps.vx * 0.3, vy: Math.sin(an) * vit + e.corps.vy * 0.3, graine: hache(e.id, i), minerai: rendues[i], ...(val === undefined ? {} : val === 0 ? { aimant: true, valeur: 0 } : val === -1 || val === -4 ? { plaque: true, valeur: 0, neeA: m.t, ...(val === -4 ? { superPlaque: true } : {}) } : val <= -5 ? { objet: OBJETS_DE_RACE[-5 - val], valeur: 0, neeA: m.t } : val === -2 ? { soin: true, valeur: 0 } : val === -3 ? { super: true, valeur: c.invasion.superCristal.valeur } : { valeur: val }) })
  }
}
/**
 * LE SCINDEUR SE COUPE EN DEUX (voir `invasion.scindeur`) : deux moitiés de la génération suivante, de part et d'autre de
 * lui, lancées de côté ; elles chassent tout de suite, et ne mordent qu'une demi-seconde plus tard. Nées après le coup qui
 * l'abat, ce coup ne les touche pas.
 */
function scinder(c: ConfigVaisseau, m: Monde, e: Ennemi, ev: Evenement[]): void {
  const S = c.invasion.scindeur
  const k = (e.scission ?? 0) + 1
  const nx = -Math.sin(e.corps.cap)
  const ny = Math.cos(e.corps.cap)
  const r = rayonDe(c, e) * 0.5
  for (const sg of [-1, 1])
    m.ennemis.push({
      id: m.prochainId++,
      corps: { ...e.corps, x: e.corps.x + nx * r * sg, y: e.corps.y + ny * r * sg, vx: e.corps.vx * 0.5 + nx * S.scission.ecart * sg, vy: e.corps.vy * 0.5 + ny * S.scission.ecart * sg },
      pv: c.ennemi.pv * S.vie * S.scission.part ** k * vieAPlusieurs(c, m),
      fait: 'aggro',
      roche: null,
      forage: null,
      tirA: 0,
      butin: 0,
      cargaison: cargaisonVide(),
      sorte: 'scindeur',
      scission: k,
      echelle: S.scission.echelle ** k,
      mordA: m.t + 0.5,
      ...(e.pour === undefined ? {} : { pour: e.pour }),
    })
  ev.push({ type: 'scindeurCoupe', x: e.corps.x, y: e.corps.y, cap: e.corps.cap, rayon: rayonDe(c, e) })
}
/** LE JUMEAU D'UN TISSEUR (voir `invasion.tisseur`) : celui à qui il est lié, s'il vit encore — sinon null. */
export function jumeauDuTisseur(m: Monde, e: Ennemi): Ennemi | null {
  if (e.lien === undefined) return null
  const j = m.ennemis.find((o) => o.id === e.lien)
  return j !== undefined && j.lien === e.id ? j : null
}
/**
 * LA VIE LIÉE DES TISSEURS (voir `invasion.tisseur`), après les armes : ce que chacun a perdu depuis la dernière mise en
 * commun est ôté à la vie de la paire, que les deux reprennent ; à zéro, ils tombent ensemble.
 */
export function lierLesVies(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  for (const e of [...m.ennemis]) {
    if (e.sorte !== 'tisseur' || !m.ennemis.includes(e)) continue
    const j = jumeauDuTisseur(m, e)
    if (j === null || e.id > j.id) continue
    const base = e.pvLie !== undefined && j.pvLie === e.pvLie ? e.pvLie : Math.min(e.pv, j.pv)
    // (CE QUE CHACUN A GAGNÉ COMPTE AUSSI — le soin d'un gardien, 14/12)
    const vie = e.pv + j.pv - base
    e.pv = j.pv = e.pvLie = j.pvLie = vie
    if (vie <= 0) abattreLEnnemi(c, m, e, ev)
  }
}
/** LES FILS TENDUS DES TISSEURS (voir `invasion.tisseur`) : leurs deux bouts, et leur tension (1 : il frappe). */
export function filsDesTisseurs(c: ConfigVaisseau, m: Monde): { a: Ennemi; b: Ennemi; tension: number }[] {
  const r: { a: Ennemi; b: Ennemi; tension: number }[] = []
  for (const e of m.ennemis) {
    if (e.sorte !== 'tisseur' || e.filDepuis === undefined) continue
    const j = jumeauDuTisseur(m, e)
    if (j !== null) r.push({ a: e, b: j, tension: Math.min(1, (m.t - e.filDepuis) / c.invasion.tisseur.fil.charge) })
  }
  return r
}
/**
 * LE FIL DES TISSEURS (voir `invasion.tisseur`), mené par le premier des deux : seul, un tisseur se lie à un autre seul ;
 * les deux à portée et ni l'un ni l'autre figé, le fil se tend, puis frappe tout vaisseau en vol qui le touche.
 */
function menerLeFil(c: ConfigVaisseau, m: Monde, e: Ennemi, fige: boolean, ev: Evenement[]): void {
  const F = c.invasion.tisseur.fil
  const b = e.corps
  let j = jumeauDuTisseur(m, e)
  if (j === null) {
    e.lien = undefined
    e.filDepuis = undefined
    const autre = m.ennemis.find((o) => o !== e && o.sorte === 'tisseur' && jumeauDuTisseur(m, o) === null && Math.hypot(o.corps.x - b.x, o.corps.y - b.y) <= F.cherche)
    if (autre === undefined) return
    e.lien = autre.id
    autre.lien = e.id
    autre.filDepuis = undefined
    j = autre
  }
  if (e.id > j.id) return
  const tendu = !fige && (j.figeA ?? -1) <= m.t && Math.hypot(j.corps.x - b.x, j.corps.y - b.y) <= F.portee
  if (!tendu) {
    if (e.filDepuis !== undefined) ev.push({ type: 'filCoupe', x: (b.x + j.corps.x) / 2, y: (b.y + j.corps.y) / 2 })
    e.filDepuis = undefined
    return
  }
  if (e.filDepuis === undefined) {
    e.filDepuis = m.t
    ev.push({ type: 'filTendu', x: (b.x + j.corps.x) / 2, y: (b.y + j.corps.y) / 2 })
  }
  // (le tisseur ne tire pas : sa recharge, `tirA`, est celle du fil)
  if (m.t - e.filDepuis < F.charge || m.t < e.tirA) return
  let frappe = false
  for (const x of vaisseauxEnVol(m)) {
    if (distanceAuSegment(x.v.x, x.v.y, b.x, b.y, j.corps.x, j.corps.y) > c.rayon + F.epaisseur / 2) continue
    frappe = true
    const degats = c.invasion.morsure * F.degats * faiblesseDe(c, m, e)
    if (m.equipage === undefined || x.k === m.equipage.actif) encaisser(c, m, x.v.x, x.v.y, degats, ev)
    else m.equipage.pilotes[x.k].morsures.push({ x: x.v.x, y: x.v.y, degats })
    ev.push({ type: 'filFrappe', x: x.v.x, y: x.v.y })
  }
  if (frappe) e.tirA = m.t + F.cadence
}
/** LES SUPER CRISTAUX D'UNE ROCHE VIOLETTE (voir `derive.violette`) : la petite ou la grosse, selon son rayon ; par sa vie, `rentabilite` fois ce qu'une verte rend par point de vie. */
export function cristauxDeLaViolette(c: ConfigVaisseau, rayon: number): number {
  const D = c.derive
  const V = rayon <= D.violette.petite.rayonMax ? D.violette.petite : D.violette.grosse
  const pv = D.pvA10 * (rayon / 10) ** D.exposant * V.solidite
  return Math.max(1, Math.round((pv * D.pepitesParPv * V.rentabilite) / c.invasion.superCristal.valeur))
}
/** LES SUPER CRISTAUX D'UN ENNEMI ABATTU (voir `invasion.superCristal`) : un mini-boss, une roche violette ; le Léviathan, à part. */
export function superCristauxDe(c: ConfigVaisseau, e: Ennemi): number {
  if (e.asteroide !== undefined) return e.asteroide.violette === true ? cristauxDeLaViolette(c, e.asteroide.rayon) : 0
  return e.grand === true && e.boss !== true ? c.invasion.superCristal.miniBoss : 0
}
/** CE QU'UNE ROCHE PORTE SERTI (voir `dessinerRocheDuVortex`) : une violette, ses super cristaux seuls ; une autre, ses gemmes. */
export function gemmesSerties(c: ConfigVaisseau, rayon: number, butin: number, violette = false): number[] {
  return violette ? Array<number>(cristauxDeLaViolette(c, rayon)).fill(c.invasion.superCristal.valeur) : gemmesDuButin(c, butin)
}

/** Le tableau d'un pilote (voir `Monde.tableau`). */
export type Tableau = { insectes: number; points: number; roches: number; pointsDeRoches: number }
export const tableauVide = (): Tableau => ({ insectes: 0, points: 0, roches: 0, pointsDeRoches: 0 })
/** Les points d'un insecte abattu (voir `invasion.points`). */
export const pointsDeLInsecte = (c: ConfigVaisseau, e: Ennemi): number => c.invasion.points[e.sorte ?? 'insecte']
/** Les points d'une roche détruite (voir `invasion.points`) : d'autant plus qu'elle est grosse. */
export const pointsDeLaRoche = (c: ConfigVaisseau, rayon: number): number => Math.max(c.invasion.points.rocheMin, Math.round(rayon * c.invasion.points.roche))
/**
 * LA RÉCOMPENSE DE FIN DE PARTIE (voir `invasion.recompense`) : ce que gagne un pilote, ligne par ligne — le niveau
 * (commun), ses insectes et ses roches (à lui), les mini-boss et les boss (à l'équipe) — et le total, en crédits
 * entiers. Pas de prime : une partie vide ne vaut que son niveau.
 */
export type LigneDeRecompense = { quoi: 'niveau' | 'insectes' | 'roches' | 'miniBoss' | 'boss'; nombre: number; credits: number }
export function recompenseDeFin(c: ConfigVaisseau, niveau: number, tableau: Tableau, equipe: { miniBoss: number; boss: number }): { lignes: LigneDeRecompense[]; total: number } {
  const R = c.invasion.recompense
  const n = Math.max(0, niveau - 1)
  const lignes: LigneDeRecompense[] = ([
    { quoi: 'niveau', nombre: niveau, credits: Math.round(R.parNiveau * niveau + R.carreNiveau * n * n) },
    { quoi: 'insectes', nombre: tableau.insectes, credits: Math.round(tableau.points * R.parPoint) },
    { quoi: 'roches', nombre: tableau.roches, credits: Math.round(tableau.pointsDeRoches * R.parPointDeRoche) },
    // (LA MAÎTRISE « CRÉDITS » de l'arbre du hangar : les grands paient double)
    // (… TRIPLÉS — Keko, 12/12 : d'abord doublés)
    { quoi: 'miniBoss', nombre: equipe.miniBoss, credits: equipe.miniBoss * R.miniBoss * (maitrise(c, 'credits') ? 3 : 1) },
    { quoi: 'boss', nombre: equipe.boss, credits: equipe.boss * R.boss * (maitrise(c, 'credits') ? 3 : 1) },
  ] as LigneDeRecompense[]).map((l): LigneDeRecompense => ({ ...l, credits: Math.round(l.credits * (1 + c.primeDeCredits)) })) // (la prime de l'arbre du hangar, ligne par ligne)
    // (… ET AU MOINS 1 CRÉDIT POUR UNE LIGNE QUI COMPTE QUELQUE CHOSE — Keko, 12/12 : « il faut minimum 1, non ? »)
    .map((l): LigneDeRecompense => (l.nombre > 0 ? { ...l, credits: Math.max(1, l.credits) } : l))
  return { lignes, total: lignes.reduce((s, l) => s + l.credits, 0) }
}

/** La chance qu'un insecte abattu fasse tomber une plaque (voir `invasion.plaque`, `recuperation`) : d'autant plus qu'il est dur. */
export function chanceDePlaque(c: ConfigVaisseau, e: Ennemi): number {
  return Math.min(1, chanceDObjet(c, e) * c.recuperation)
}
/**
 * La chance qu'un insecte abattu fasse tomber un objet de race (voir `ConfigVaisseau.adn`) : celle d'une plaque, sans la
 * Récupération. (… À LA RACINE DE SA VIE, ET RIEN DES MORCEAUX D'UN SCINDEUR — Keko, 14/12 : « le taux de drop des plaques est
 * trop élevé » : elle suivait sa vie, la fin de partie en jetait une quinzaine par minute — le cuirassier 16 %, le gardien
 * 11 %, chacun des sept morceaux du scindeur 5 % ; à la racine, le cuirassier 2,5 %, le gardien 2,1 %, de l'ordre de trois
 * par minute en fin de partie ; le petit garde 0,4 %)
 */
export function chanceDObjet(c: ConfigVaisseau, e: Ennemi): number {
  if (e.scission !== undefined) return 0
  return Math.min(1, c.invasion.plaque * Math.sqrt(e.sorte === undefined ? 1 : c.invasion[e.sorte].vie))
}
/** Ce que le bouclier regagne par seconde, une fois sa recharge lancée. */
export const rechargeDuBouclier = (c: ConfigVaisseau): number => ((c.bouclier.plein ?? 0) > 0 ? c.bouclier.points / c.bouclier.plein! : c.bouclier.regain)
/** Ce que la régénération rend par seconde, au blindage du moment (grandie par la vie qui manque — voir `regenerationManquante`). */
export const regenerationParSeconde = (c: ConfigVaisseau, m: Monde): number => c.regeneration * (1 + c.regenerationManquante * (1 - m.coque / c.coque)) * c.coque

/** L'ennemi naît au loin, dans une direction tirée de la graine du monde, et regarde le joueur. */
function faireNaitreUnEnnemi(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  // (au large de la base : dans le demi-plan opposé à elle, à ±70° — jamais entre le joueur et sa station)
  let a = c.base.calme > 0 ? Math.atan2(v.y, v.x) + (tire(m.graine, m.prochainId, 3) - 0.5) * 2.4 : tire(m.graine, m.prochainId, 3) * Math.PI * 2
  m.graine = hache(m.graine, 7)
  let x = v.x + Math.cos(a) * c.ennemi.distance
  let y = v.y + Math.sin(a) * c.ennemi.distance
  // pas dans une roche : on tourne autour du joueur jusqu'à un coin libre
  for (let essai = 0; essai < 12; essai++) {
    const libre = asteroidesVisibles(c, m, x, y, c.champ.rayonMax + 20).every((r) => Math.hypot(r.x - x, r.y - y) > r.rayon + c.ennemi.rayon + 12)
    if (libre) break
    a += Math.PI / 6
    x = v.x + Math.cos(a) * c.ennemi.distance
    y = v.y + Math.sin(a) * c.ennemi.distance
  }
  const e: Ennemi = { id: m.prochainId++, corps: { ...nouveauVaisseau(), x, y, cap: Math.atan2(v.y - y, v.x - x) }, pv: c.ennemi.pv, fait: 'mine', roche: null, forage: null, tirA: m.t + c.ennemi.cadence, butin: 0, cargaison: cargaisonVide() }
  m.ennemis.push(e)
  ev.push({ type: 'ennemiApparait', id: e.id, x, y })
}

/**
 * LE RAYON D'UN ENNEMI, pour qu'on le touche : celui des insectes (`ennemi.rayon`), ou celui de la roche qui dérive —
 * toute sa surface se touche, pas seulement son cœur (Keko, 20/11 : des roches plus grosses, jusqu'à 34).
 */
export const rayonDe = (c: ConfigVaisseau, e: Ennemi): number => e.asteroide?.rayon ?? c.ennemi.rayon * (e.segment?.taille ?? (e.sorte === undefined ? 1 : c.invasion[e.sorte].taille)) * (e.echelle ?? 1)
/** Les sortes d'insectes autres que le petit : le moucheron (le menu fretin), le cornu (milieu de gamme), le cuirassier (blindé). */
// (… et la larve explosive — Keko, 28/11, voir `invasion.larve`)
export type SorteDInsecte = 'moucheron' | 'cornu' | 'cuirassier' | 'larve' | 'cracheur' | 'cracheurLourd' | 'mortier' | 'rayonneur' | 'colosse' | 'spectre' | 'citadelle' | 'serpent' | 'eventreur' | 'nid' | 'gardien' | 'scindeur' | 'tisseur' | 'clignoteur'
export const SORTES_D_INSECTES: SorteDInsecte[] = ['moucheron', 'cornu', 'cuirassier', 'larve', 'cracheur', 'cracheurLourd', 'mortier', 'rayonneur', 'colosse', 'spectre', 'citadelle', 'serpent', 'eventreur', 'nid', 'gardien', 'scindeur', 'tisseur', 'clignoteur']
/** LE TIR D'UN CRACHEUR, simple ou lourd (voir `invasion.cracheur`, `invasion.cracheurLourd`) ; un autre insecte n'en a pas. */
export const tirDuCracheur = (c: ConfigVaisseau, e: Ennemi) => (e.sorte === 'cracheur' ? c.invasion.cracheur.tir : e.sorte === 'cracheurLourd' ? c.invasion.cracheurLourd.tir : e.sorte === 'mortier' ? c.invasion.mortier.tir : e.sorte === 'rayonneur' ? c.invasion.rayonneur.tir : undefined)
/** Un butin de `total` points en gemmes (voir `invasion.gemmes`) : les plus grosses d'abord. */
export function gemmesDuButin(c: ConfigVaisseau, total: number): number[] {
  const g: number[] = []
  let reste = Math.max(0, Math.round(total))
  for (const v of c.invasion.gemmes)
    while (reste >= v) {
      g.push(v)
      reste -= v
    }
  return g
}
/** Ce qu'une roche qui dérive rend, en points (voir `derive.pepitesParPv`). */
export const butinDeLaRoche = (c: ConfigVaisseau, pvMax: number): number => Math.max(1, Math.round(pvMax * c.derive.pepitesParPv))
/** Ce qu'un insecte rend de pépites : son butin, et sa part fractionnaire tirée de son identité (le moucheron : une fois sur deux). */
function butinDe(c: ConfigVaisseau, e: Ennemi): number {
  const b = gabaritDInsecte(c, e).butin
  return Math.floor(b) + (tire(e.id, 33) < b - Math.floor(b) ? 1 : 0)
}
/** Le gabarit d'un insecte : ses facteurs de vie, de taille, de vitesse, de morsure, et son butin (un petit : 1, et `butinRendu`). */
export function gabaritDInsecte(c: ConfigVaisseau, e: Ennemi): { vie: number; taille: number; vitesse: number; morsure: number; butin: number } {
  // (UNE MOITIÉ DE SCINDEUR : sa part de la vie et du butin, plus vite, mord moins — voir `invasion.scindeur` ; sa taille est son `echelle`)
  if (e.sorte === 'scindeur' && e.scission !== undefined) {
    const S = c.invasion.scindeur
    const k = e.scission
    return { ...S, vie: S.vie * S.scission.part ** k, vitesse: S.vitesse * S.scission.vitesse ** k, morsure: S.morsure * S.scission.morsure ** k, butin: S.butin * S.scission.part ** k }
  }
  return e.sorte === undefined ? { vie: 1, taille: 1, vitesse: 1, morsure: 1, butin: c.ennemi.butinRendu } : c.invasion[e.sorte]
}

/**
 * UNE ROCHE DE LA TEMPÊTE (voir `arene`) : la k-ième, à l'instant `t` — tirée de son rang, rien n'est gardé. ELLE NE
 * TOURNE PAS SUR ELLE-MÊME (Keko, 21/11 : « pas obligé de faire tourner les astéroïdes dans le vortex ») : elle tourne
 * autour du centre, c'est tout — et la page n'en garde qu'une image.
 */
// (… ET ELLE TOURNE D'UN BLOC — Keko, 21/11 : « des astéroïdes se superposent alors qu'ils ne devraient pas » : chacune
// tournait à sa vitesse, elles se dépassaient et se traversaient. TOUTES TOURNENT À LA MÊME VITESSE ANGULAIRE
// (`vitesseDeLaTempete` : `arene.vitesse` le long du milieu de l'anneau), et elles sont PLACÉES UNE FOIS SANS SE
// RECOUVRIR (`placementDeLaTempete`) : elles ne se rencontrent jamais)
export function rocheDeLaTempete(c: ConfigVaisseau, k: number, t: number): { x: number; y: number; vx: number; vy: number; rayon: number; graine: number; angle0: number; vitesseAngulaire: number } {
  const pl = placementDeLaTempete(c)[k]
  const w = vitesseDeLaTempete(c)
  const a = pl.a0 + w * t
  return { x: Math.cos(a) * pl.r, y: Math.sin(a) * pl.r, vx: -Math.sin(a) * w * pl.r, vy: Math.cos(a) * w * pl.r, rayon: pl.rayon, graine: hache(7, k), angle0: tire(7, k, 5) * 6.28, vitesseAngulaire: 0 }
}
/** La vitesse angulaire de la tempête, la même pour toutes ses roches (voir `rocheDeLaTempete`). */
export const vitesseDeLaTempete = (c: ConfigVaisseau): number => c.arene.vitesse / (c.arene.rayon + c.arene.largeur / 2)
/**
 * OÙ SONT LES ROCHES DE LA TEMPÊTE À L'INSTANT ZÉRO : la k-ième, son rayon et son angle tirés de son rang — et, si elle
 * recouvre une de celles d'avant, retirés (quarante fois au plus) jusqu'à ce qu'elle ne recouvre plus rien. Calculé une
 * fois par réglage de l'arène, gardé.
 */
const placements = new Map<string, { r: number; a0: number; rayon: number }[]>()
function placementDeLaTempete(c: ConfigVaisseau): { r: number; a0: number; rayon: number }[] {
  const A = c.arene
  const cle = `${A.rayon}:${A.largeur}:${A.roches}:${A.rocheMin}:${A.rocheMax}`
  const deja = placements.get(cle)
  if (deja !== undefined) return deja
  const l: { r: number; a0: number; rayon: number }[] = []
  for (let k = 0; k < A.roches; k++) {
    const rayon = A.rocheMin + (A.rocheMax - A.rocheMin) * tire(7, k, 4) ** 1.5
    let pl = { r: 0, a0: 0, rayon }
    for (let essai = 0; essai < 40; essai++) {
      const r = A.rayon + A.largeur * (0.15 + 0.7 * tire(7, k, 1, essai))
      const a0 = ((k + tire(7, k, 3, essai) * 0.8) / A.roches) * Math.PI * 2
      pl = { r, a0, rayon }
      if (l.every((q) => Math.hypot(Math.cos(a0) * r - Math.cos(q.a0) * q.r, Math.sin(a0) * r - Math.sin(q.a0) * q.r) >= rayon + q.rayon + 2)) break
    }
    l.push(pl)
  }
  placements.set(cle, l)
  return l
}

/**
 * UN COUP DE LA TEMPÊTE — son énergie, ses roches (Keko, 21/11 : « on attaque directement le blindage ; on ignore les
 * boucliers bleus, les plaques de blindage ; on ne peut pas déclencher de déphasage ») : les `degats` passent au blindage
 * tout droit, sans `encaisser` — ni bouclier, ni plaque, ni corruption, ni déphasage, ni invincibilité ; percé, le vaisseau
 * est perdu. `signal` : le coup se montre (une roche) ; l'énergie, qui ronge à chaque pas, se tait.
 */
function blesserParLaTempete(c: ConfigVaisseau, m: Monde, x: number, y: number, degats: number, ev: Evenement[], signal: boolean): void {
  m.coque -= degats
  m.corruption = Math.min(m.corruption, Math.max(0, m.coque))
  if (signal) ev.push({ type: 'touche', x, y })
  if (m.coque <= 1e-9) {
    m.coque = 0
    m.phase = 'perdu'
    if (c.invasion.active) m.invasion.retourA = m.t + c.invasion.penalite
    ev.push({ type: 'perdu' })
  }
}

/** UN POINT DE NAISSANCE DANS L'ARÈNE (voir `arene`) : à `d` du vaisseau dans la direction `a` — tourné, ou ramené, s'il tombait dans la tempête. */
// (`centre` : d'où compter — à plusieurs, le pilote pour qui il naît, ou celui qu'il chasse ; par défaut le milieu de
// l'équipage, seul le vaisseau)
// (… ET HORS DE LA VUE DE TOUS — Keko, 30/11 : « à quatre joueurs qui quadrillent la zone, va-t-on avoir du mal à faire
// apparaître les monstres hors du champ de vision des joueurs ? » : né à `d` d'un pilote, il pouvait tomber dans l'écran d'un
// autre. Un point n'est bon qu'à `naissance` au moins de CHAQUE vaisseau de l'équipage — abattus compris, leur caméra
// regarde leur épave ; sinon on tourne, puis on s'éloigne (×1,3, ×1,6) ; rien de bon : le point de l'arène le plus loin
// de toutes les vues. Seul, rien ne change : le point est à `d` ≥ `naissance` de lui.)
function dansLArene(c: ConfigVaisseau, m: Monde, a: number, d: number, centre: Vecteur = centreDeLEquipage(m)): Vecteur {
  const v = centre
  const limite = c.arene.rayon - c.arene.marge
  const vues = vuesDeLEquipage(m)
  const loinDeTous = (p: Vecteur): number => Math.min(...vues.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
  let repli: Vecteur | null = null
  let repliLoin = -1
  for (const dd of [d, d * 1.3, d * 1.6])
    for (let essai = 0; essai < 12; essai++) {
      const an = a + (essai % 2 === 0 ? 1 : -1) * Math.ceil(essai / 2) * 0.5
      const p = { x: v.x + Math.cos(an) * dd, y: v.y + Math.sin(an) * dd }
      if (c.arene.active && Math.hypot(p.x, p.y) > limite) continue
      const loin = loinDeTous(p)
      if (loin >= c.invasion.naissance - 1) return p
      if (loin > repliLoin) (repli = p), (repliLoin = loin)
    }
  if (repli !== null) return repli
  const p = { x: v.x + Math.cos(a) * d, y: v.y + Math.sin(a) * d }
  const r = Math.hypot(p.x, p.y) || 1
  return { x: (p.x / r) * limite, y: (p.y / r) * limite }
}

/**
 * L'ARÈNE (voir `arene`) : la tempête ronge le vaisseau qui y est, ses roches le heurtent ; au bord extérieur, le
 * vaisseau et les insectes sont retenus. Rend les chocs (pour l'étincelle) ; le vaisseau perdu, la phase change.
 */
function subirLArene(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[], avant: Vaisseau = m.vaisseau): Choc[] {
  const A = c.arene
  if (!A.active) return []
  const chocs: Choc[] = []
  const v = m.vaisseau
  const butoir = A.rayon + A.largeur
  // (le bord extérieur : on ne va pas plus loin)
  const retenir = (b: Vaisseau): Vaisseau => {
    const r = Math.hypot(b.x, b.y)
    if (r <= butoir) return b
    const nx = b.x / r
    const ny = b.y / r
    const vn = b.vx * nx + b.vy * ny
    return { ...b, x: nx * butoir, y: ny * butoir, vx: b.vx - Math.max(0, vn) * nx, vy: b.vy - Math.max(0, vn) * ny }
  }
  // (LA RETENUE DE LA TEMPÊTE : la vitesse vers l'extérieur plafonnée, d'autant plus bas qu'on s'y enfonce — voir
  // `retenue` ; et LE PAS AUSSI, depuis là où il était avant de voler : plafonner la vitesse seule laissait la poussée
  // de chaque image le faire avancer d'un rien, et en trente secondes il touchait le bord — mesuré)
  const plafondA = (r: number): number => c.vitesseMax * Math.max(0, 1 - (r - A.rayon) / (A.largeur * A.retenue))
  const retenue = (b: Vaisseau): Vaisseau => {
    let r = Math.hypot(b.x, b.y)
    if (r <= A.rayon) return b
    let x = b.x
    let y = b.y
    const r0 = Math.hypot(avant.x, avant.y)
    const permis = Math.max(A.rayon, r0 + plafondA(r0) * dt)
    if (r > permis && r > r0) {
      x = (x / r) * Math.max(r0, permis)
      y = (y / r) * Math.max(r0, permis)
      r = Math.hypot(x, y)
    }
    const nx = x / r
    const ny = y / r
    const vn = b.vx * nx + b.vy * ny
    const plafond = plafondA(r)
    if (vn <= plafond) return { ...b, x, y }
    return { ...b, x, y, vx: b.vx - (vn - plafond) * nx, vy: b.vy - (vn - plafond) * ny }
  }
  m.vaisseau = retenue(retenir(v))
  for (const e of m.ennemis) if (e.asteroide === undefined) e.corps = retenir(e.corps)
  const w = m.vaisseau
  if (Math.hypot(w.x, w.y) <= A.rayon || m.t < m.renaitJusque) return chocs
  // (L'ÉNERGIE RONGE LE BLINDAGE, DIRECTEMENT — Keko, 21/11 : « on attaque directement le blindage ; on ignore les
  // boucliers bleus, les plaques de blindage ; et on ne peut pas déclencher de déphasage aux dégâts de la tempête » :
  // voir `blesserParLaTempete`)
  blesserParLaTempete(c, m, w.x, w.y, A.dps * c.uniteDeVie * dt, ev, false)
  if (m.phase !== 'vol') return chocs
  // (LES ROCHES DE LA TEMPÊTE : celle qui le touche le repousse et l'emporte ; un choc lui coûte `choc` — et celles qu'elle a
  // prises, pareil)
  const wt = vitesseDeLaTempete(c)
  const prises = m.rochesPrises.map((r) => {
    const a = Math.atan2(r.y, r.x)
    const rr = Math.hypot(r.x, r.y)
    return { x: r.x, y: r.y, vx: -Math.sin(a) * wt * rr, vy: Math.cos(a) * wt * rr, rayon: r.rayon }
  })
  for (let k = 0; k < A.roches + prises.length; k++) {
    const r = k < A.roches ? rocheDeLaTempete(c, k, m.t) : prises[k - A.roches]
    const dx = w.x - r.x
    const dy = w.y - r.y
    const d = Math.hypot(dx, dy) || 0.001
    const min = c.rayon + r.rayon
    if (d >= min) continue
    const nx = dx / d
    const ny = dy / d
    const vn = (w.vx - r.vx) * nx + (w.vy - r.vy) * ny
    m.vaisseau = { ...m.vaisseau, x: r.x + nx * min, y: r.y + ny * min, vx: vn < 0 ? m.vaisseau.vx - (1 + c.rebond) * vn * nx : m.vaisseau.vx, vy: vn < 0 ? m.vaisseau.vy - (1 + c.rebond) * vn * ny : m.vaisseau.vy }
    if (vn < -c.seuilChoc) {
      chocs.push({ x: r.x + nx * r.rayon, y: r.y + ny * r.rayon, force: -vn, asteroide: -2 })
      blesserParLaTempete(c, m, r.x + nx * r.rayon, r.y + ny * r.rayon, A.choc * c.uniteDeVie * chocDesRoches(c), ev, true)
      if (m.phase !== 'vol') return chocs
    }
  }
  return chocs
}

/** LES ROCHES QUI DÉRIVENT (voir `derive`) : une naît à son heure, tant qu'il y en a moins de `max`. */
function menerLesDerives(c: ConfigVaisseau, m: Monde): void {
  const D = c.derive
  if (!D.active || m.t < m.prochaineDeriveA) return
  const id = m.prochainId++
  m.prochaineDeriveA = m.t + D.tousMin + (D.tousMax - D.tousMin) * tire(m.graine, id, 41)
  if (m.ennemis.filter((e) => e.asteroide !== undefined && e.averse === undefined).length >= D.max) return
  const a = tire(m.graine, id, 42) * Math.PI * 2
  const loin = c.invasion.naissance + D.marge
  // (à plusieurs, autour de l'un d'eux, à tour de rôle)
  const o = m.equipage === undefined ? centreDesRoches(c, m) : pilotePourNaitre(m, id)
  const x = o.x + Math.cos(a) * loin
  const y = o.y + Math.sin(a) * loin
  // (vers un point tiré près du centre du champ — le portail, ou le vaisseau : elle traverse le champ)
  const av = tire(m.graine, id, 43) * Math.PI * 2
  const dv = D.visee * Math.sqrt(tire(m.graine, id, 44))
  const cap = Math.atan2(o.y + Math.sin(av) * dv - y, o.x + Math.cos(av) * dv - x)
  const vit = D.vitesseMin + (D.vitesseMax - D.vitesseMin) * tire(m.graine, id, 45)
  // (une géante, de plus en plus souvent ; sinon une courante — voir `derive.tailles`)
  const Tl = D.tailles
  const partGeante = m.t < Tl.apres ? 0 : Tl.partDebut + (Tl.partFin - Tl.partDebut) * Math.min(1, (m.t - Tl.apres) / Tl.montee)
  const kT = Tl.kDebut + (Tl.k - Tl.kDebut) * Math.min(1, m.t / Tl.montee)
  const geante = tire(m.graine, id, 49) < partGeante
  // (… OU, RAREMENT, UNE VIOLETTE — voir `derive.violette`)
  // (la petite, rapide et un peu plus solide ; ou la grosse, plus riche, bien plus solide, plus rapide qu'une courante)
  // (la petite après ses 10 minutes, la grosse après ses 15)
  const violette = !geante && m.t >= D.violette.petite.apres && tire(m.graine, id, 50) < D.violette.part
  const V = m.t >= D.violette.grosse.apres && tire(m.graine, id, 51) < D.violette.partGrosse ? D.violette.grosse : D.violette.petite
  const rayon = geante ? Tl.geante + (D.rayonMax - Tl.geante) * tire(m.graine, id, 46) : violette ? V.rayonMin + (V.rayonMax - V.rayonMin) * tire(m.graine, id, 46) : D.rayonMin + (Tl.couranteDebut + (Tl.courante - Tl.couranteDebut) * Math.min(1, m.t / Tl.montee) - D.rayonMin) * tire(m.graine, id, 46) ** kT
  const pv = Math.round(D.pvA10 * (rayon / 10) ** D.exposant * (violette ? V.solidite : 1))
  // (… PLUS SOLIDE À PLUSIEURS, LE MÊME BUTIN — Keko, 04/12 : « augmenter la résistance des roches qui contiennent des cristaux
  // verts et violets, comme pour les ennemis ; en multi, elles seront plus faciles à casser » — voir `asteroide.solidite`)
  const solidite = vieAPlusieurs(c, m)
  const vv = violette ? V.vitesseMin + (V.vitesseMax - V.vitesseMin) * tire(m.graine, id, 52) : vit
  m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x, y, vx: Math.cos(cap) * vv, vy: Math.sin(cap) * vv, cap }, pv: pv * solidite, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), grand: true, asteroide: { rayon, graine: hache(m.graine, id), angle0: tire(m.graine, id, 47) * Math.PI * 2, vitesseAngulaire: (tire(m.graine, id, 48) - 0.5) * 1.2, pvMax: pv, solidite, ...(violette ? { violette: true } : {}) } })
}

/**
 * LE POINT DE RETOUR DU JOUEUR ABATTU (voir `invasion.retour`) : là où est son épave — ramené, s'il est tombé dans la
 * tempête ou trop près d'elle, au point le plus proche à `retour.marge` en deçà de son bord.
 */
export function pointDeRetour(c: ConfigVaisseau, m: Monde): Vecteur {
  const v = m.vaisseau
  if (!c.arene.active) return { x: v.x, y: v.y }
  const limite = c.arene.rayon - c.invasion.retour.marge
  const r = Math.hypot(v.x, v.y)
  return r <= limite ? { x: v.x, y: v.y } : { x: (v.x / r) * limite, y: (v.y / r) * limite }
}

/**
 * LA FIN DE L'INVINCIBILITÉ DU RETOUR (voir `invasion.retour` ; Keko : « attention à ce qu'à la fin, il ne reste pas
 * bloqué à l'intérieur d'un ennemi ») : sorti d'une roche (elle est la plus lourde, c'est lui qui bouge), puis les
 * insectes qui le recouvrent écartés au contact — sans choc ni dégâts.
 */
function degager(c: ConfigVaisseau, m: Monde): void {
  for (const e of m.ennemis) {
    if (e.asteroide === undefined) continue
    const v = m.vaisseau
    const dx = v.x - e.corps.x
    const dy = v.y - e.corps.y
    const d = Math.hypot(dx, dy) || 0.001
    const min = c.rayon + e.asteroide.rayon + 1
    if (d < min) m.vaisseau = { ...v, x: e.corps.x + (dx / d) * min, y: e.corps.y + (dy / d) * min }
  }
  const v = m.vaisseau
  for (const e of m.ennemis) {
    if (e.asteroide !== undefined) continue
    const dx = e.corps.x - v.x
    const dy = e.corps.y - v.y
    const d = Math.hypot(dx, dy) || 0.001
    const min = c.rayon + rayonDe(c, e) + 1
    if (d < min) e.corps = { ...e.corps, x: v.x + (dx / d) * min, y: v.y + (dy / d) * min }
  }
}

/** Une roche dérive tout droit, sans rien voir ; repassée au-delà de son cercle de naissance, elle quitte le monde. */
function deriver(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number): void {
  const b = e.corps
  // PRISE PAR LA TEMPÊTE (Keko, 21/11 : « quand un astéroïde arrive dans le vortex, qu'il soit pris dans la tempête et se
  // déplace comme les autres astéroïdes ; on le fait disparaître dès qu'on a l'occasion, hors du champ de vision » ; puis :
  // « s'il est verrouillé, on supprime son verrouillage ; il devient invincible, sa barre de vie disparaît, il prend
  // exactement le comportement des rochers du vortex : on ne peut ni le cibler ni le détruire, il est inerte ; inutile
  // de calculer pour lui ce qu'on calcule pour les autres rochers ») : entrée dans la tempête, ELLE QUITTE LES ENNEMIS —
  // plus de visée, de coups, de pépites, d'évitement par les insectes — et rejoint `rochesPrises`, son verrou levé
  const A = c.arene
  const ro = e.asteroide!
  // (UN COFFRE NE BOUGE PAS — voir `invasion.coffres`)
  if (ro.coffre === true) return
  // (UNE ROCHE D'OR DÉRIVE SANS JAMAIS PARTIR — voir `progression.or` : près du bord de l'arène, elle rebondit vers le centre)
  if (ro.or === true) {
    let { vx, vy } = b
    const x = b.x + vx * dt
    const y = b.y + vy * dt
    const d = Math.hypot(x, y) || 1
    if (A.active && d > A.rayon - ro.rayon - 30 && x * vx + y * vy > 0) {
      const vn = (vx * x + vy * y) / d
      vx -= (2 * vn * x) / d
      vy -= (2 * vn * y) / d
    }
    e.corps = { ...b, x, y, vx, vy }
    return
  }
  if (A.active && Math.hypot(b.x, b.y) > A.rayon) {
    // (… et, comme elles, elle cesse de tourner sur elle-même : figée à l'angle où elle est prise)
    m.rochesPrises.push({ id: e.id, x: b.x, y: b.y, rayon: ro.rayon, graine: ro.graine, angle0: ro.angle0 + ro.vitesseAngulaire * m.t, vitesseAngulaire: 0, butin: butinDeLaRoche(c, ro.pvMax), ...(ro.violette === true ? { violette: true } : {}) })
    if (m.verrou === e.id) m.verrou = null
    e.parti = true
    return
  }
  e.corps = { ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt }
  // (à plusieurs : elle ne part que loin de tous, en s'éloignant de chacun)
  const parti = lieuxDesRoches(c, m).every((o) => {
    const dx = e.corps.x - o.x
    const dy = e.corps.y - o.y
    return Math.hypot(dx, dy) > c.invasion.naissance + c.derive.marge + 1 && dx * b.vx + dy * b.vy > 0
  })
  if (parti) e.parti = true
}

/**
 * LE CENTRE DES ROCHES QUI DÉRIVENT : celui du champ — mais LE VAISSEAU ABATTU, c'est son point de retour, là où la
 * caméra est partie (Keko, 21/11 : « quand je suis mort et que la caméra était sur le compteur, j'ai vu un astéroïde
 * passer au même endroit que le compteur et disparaître » : comptées depuis l'épave, loin de là, les roches qu'on voyait
 * passer près du compteur sortaient du monde sous les yeux).
 */
function centreDesRoches(c: ConfigVaisseau, m: Monde): Vecteur {
  // (… DEPUIS LE 21/11, ON REVIENT LÀ OÙ ON EST TOMBÉ : l'épave glisse à son point de retour, la caméra la suit — voir
  // `invasion.retour` ; le centre des roches est le sien, comme en vol)
  if (c.invasion.sansPortail && m.phase === 'perdu') return pointDeRetour(c, m)
  return centreDuChamp(c, m)
}

/** Une roche prise par la tempête (voir `deriver`) : où elle est, et de quoi la peindre. */
export type RochePrise = { id: number; x: number; y: number; rayon: number; graine: number; angle0: number; vitesseAngulaire: number; /** Ce qu'elle portait de points (voir `butinDeLaRoche`) : on voit encore ses gemmes. */ butin?: number; /** Une roche violette (voir `derive.violette`). */ violette?: boolean }

/**
 * LES ROCHES PRISES PAR LA TEMPÊTE (voir `deriver`) : elles tournent autour du centre comme les siennes, à `arene.vitesse`
 * le long du cercle, en glissant vers le milieu de l'anneau ; elles heurtent le vaisseau comme elles (`subirLArene`) ;
 * elles quittent le monde dès qu'elles sont aussi loin du centre des roches que là où les roches naissent (420 : hors de
 * vue même dézoomé au plus — la demi-diagonale de la vue y fait 367).
 */
function menerLesRochesPrises(c: ConfigVaisseau, m: Monde, dt: number): void {
  if (m.rochesPrises.length === 0) return
  const A = c.arene
  const lieux = lieuxDesRoches(c, m)
  const w = vitesseDeLaTempete(c)
  m.rochesPrises = m.rochesPrises.filter((r) => {
    // (elle tourne avec la tempête, d'un bloc, en glissant vers le milieu de l'anneau)
    const rr = Math.hypot(r.x, r.y) || 1
    const vers = rr + (A.rayon + A.largeur / 2 - rr) * Math.min(1, dt * 0.8)
    const a = Math.atan2(r.y, r.x) + w * dt
    r.x = Math.cos(a) * vers
    r.y = Math.sin(a) * vers
    return lieux.some((o) => Math.hypot(r.x - o.x, r.y - o.y) <= c.invasion.naissance + c.derive.marge)
  })
  // (ELLE NE RECOUVRE RIEN — Keko, 21/11 : « des astéroïdes se superposent » : elle se pousse hors des roches de la
  // tempête qu'elle touche, et deux roches prises s'écartent l'une de l'autre ; tournant toutes d'un bloc, elles
  // restent ensuite à leur place)
  for (const r of m.rochesPrises) {
    for (let k = 0; k < A.roches; k++) {
      const q = rocheDeLaTempete(c, k, m.t)
      const dx = r.x - q.x
      const dy = r.y - q.y
      const d = Math.hypot(dx, dy) || 0.001
      const min = r.rayon + q.rayon + 1
      if (d < min) (r.x = q.x + (dx / d) * min), (r.y = q.y + (dy / d) * min)
    }
  }
  for (let i = 0; i < m.rochesPrises.length; i++)
    for (let j = i + 1; j < m.rochesPrises.length; j++) {
      const a = m.rochesPrises[i]
      const b = m.rochesPrises[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 0.001
      const min = a.rayon + b.rayon + 1
      if (d >= min) continue
      const e = (min - d) / 2
      a.x -= (dx / d) * e
      a.y -= (dy / d) * e
      b.x += (dx / d) * e
      b.y += (dy / d) * e
    }
}

/**
 * LES ROCHES QUI DÉRIVENT SE HEURTENT (Keko, 21/11 : « des astéroïdes se superposent alors qu'ils ne devraient pas ») :
 * deux roches qui se recouvrent sont écartées, et rebondissent l'une sur l'autre — chacune pèse le carré de son rayon,
 * le choc garde `derive.rebond` de leur vitesse relative.
 */
function heurterLesDerives(c: ConfigVaisseau, m: Monde): void {
  // (pas les roches d'une tempête : elles brisent ou se brisent — voir `menerLesAverses`)
  const roches = m.ennemis.filter((e) => e.asteroide !== undefined && e.averse === undefined)
  for (let i = 0; i < roches.length; i++)
    for (let j = i + 1; j < roches.length; j++) {
      const a = roches[i]
      const b = roches[j]
      const ra = a.asteroide!.rayon
      const rb = b.asteroide!.rayon
      const dx = b.corps.x - a.corps.x
      const dy = b.corps.y - a.corps.y
      const d = Math.hypot(dx, dy) || 0.001
      const min = ra + rb
      if (d >= min) continue
      const nx = dx / d
      const ny = dy / d
      const ma = ra * ra
      const mb = rb * rb
      const ia = mb / (ma + mb)
      const ib = ma / (ma + mb)
      const vn = (b.corps.vx - a.corps.vx) * nx + (b.corps.vy - a.corps.vy) * ny
      const j_ = vn < 0 ? -(1 + c.derive.rebond) * vn : 0
      a.corps = { ...a.corps, x: a.corps.x - nx * (min - d) * ia, y: a.corps.y - ny * (min - d) * ia, vx: a.corps.vx - nx * j_ * ia, vy: a.corps.vy - ny * j_ * ia }
      b.corps = { ...b.corps, x: b.corps.x + nx * (min - d) * ib, y: b.corps.y + ny * (min - d) * ib, vx: b.corps.vx + nx * j_ * ib, vy: b.corps.vy + ny * j_ * ib }
    }
}

/** LE CENTRE DU CHAMP : le portail, au centre du monde ; sans portail, le vaisseau (voir `sansPortail`). */
function centreDuChamp(c: ConfigVaisseau, m: Monde): Vecteur {
  return c.invasion.sansPortail ? centreDeLEquipage(m) : { x: 0, y: 0 }
}

/**
 * LES INSECTES HEURTENT LES ROCHES (voir `sansPortail`) : un insecte entré dans une roche qui dérive en est sorti. LA
 * ROCHE N'A RIEN (Keko, 21/11 : « enlever les dégâts subis par les astéroïdes au contact des autres objets, comme les
 * ennemis ou le joueur »), ET L'INSECTE NON PLUS (Keko, 26/11 : « les astéroïdes n'infligent plus que des dégâts aux
 * joueurs quand ils le percutent ; les ennemis peuvent être percutés par un astéroïde mais ne subissent pas de dégâts ;
 * l'ennemi évite l'astéroïde en quelque sorte » — il perdait `derive.chocInsecte`).
 */
function heurterLesRoches(c: ConfigVaisseau, m: Monde): void {
  const roches = m.ennemis.filter((e) => e.asteroide !== undefined)
  if (roches.length === 0) return
  for (const e of m.ennemis) {
    if (e.asteroide !== undefined) continue
    for (const r of roches) {
      const dx = e.corps.x - r.corps.x
      const dy = e.corps.y - r.corps.y
      const d = Math.hypot(dx, dy) || 0.001
      const min = r.asteroide!.rayon + rayonDe(c, e)
      if (d >= min) continue
      e.corps = { ...e.corps, x: r.corps.x + (dx / d) * min, y: r.corps.y + (dy / d) * min }
      break
    }
  }
}

/**
 * LE DISPOSITIF EST SOLIDE (Keko, 01/12 : « il ne faudrait pas qu'on puisse traverser le dispositif ; il est à hauteur du
 * jeu ; les ennemis devraient le contourner, et si le joueur s'y percute, il subit des dégâts ») : un disque de `solide`
 * (22, le générateur dessiné) au centre de l'événement ; un insecte entré dedans en est sorti, il glisse autour ; le
 * vaisseau y rebondit, et un choc franc (au-delà de `seuilChoc`) lui coûte ce que lui coûte une roche (`derive.choc`).
 */
function heurterLeDispositif(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const en = m.progression?.enCours
  if (en?.sorte !== 'defense') return
  const S = c.invasion.progression.defense.solide
  for (const e of [...m.ennemis]) {
    // (UNE ROCHE NE LE TRAVERSE PAS, elle s'y brise, sans butin — Keko, 02/12 : « s'assurer qu'aucune vague d'astéroïdes ne
    // peut traverser la balise, ça serait bizarre » ; la roche qui dérive aussi)
    if (e.asteroide !== undefined) {
      if (e.pv > 0 && Math.hypot(e.corps.x - en.x, e.corps.y - en.y) < S + e.asteroide.rayon) {
        e.pv = 0
        abattreLEnnemi(c, m, e, ev, true)
      }
      continue
    }
    const dx = e.corps.x - en.x
    const dy = e.corps.y - en.y
    const d = Math.hypot(dx, dy) || 0.001
    const min = S + rayonDe(c, e)
    if (d >= min) continue
    e.corps = { ...e.corps, x: en.x + (dx / d) * min, y: en.y + (dy / d) * min }
  }
  if (m.phase !== 'vol') return
  const v = m.vaisseau
  const dx = v.x - en.x
  const dy = v.y - en.y
  const d = Math.hypot(dx, dy) || 0.001
  const min = S + c.rayon
  if (d >= min) return
  const nx = dx / d
  const ny = dy / d
  v.x = en.x + nx * min
  v.y = en.y + ny * min
  const vn = v.vx * nx + v.vy * ny
  if (vn < 0) {
    v.vx -= (1 + c.rebond) * vn * nx
    v.vy -= (1 + c.rebond) * vn * ny
    // (… SANS DÉGÂTS — Keko, 02/12 : « le joueur peut se tuer en la percutant assez facilement, et ce n'est pas lisible que
    // c'est une collision » : il rebondit, c'est tout)
  }
}

/**
 * LES INSECTES D'ABORD (Keko, 20/11 : « on cible en priorité les ennemis avant de s'attaquer aux astéroïdes ; pour en
 * détruire un, il faut être loin des ennemis, sans ennemi à portée, ou utiliser le verrouillage ») : tant qu'un insecte
 * est à portée du vaisseau — la plus longue de ses armes, 60 au moins —, LES ROCHES SONT MASQUÉES AUX ARMES (pas la
 * verrouillée) : elles ne les choisissent pas pour cible ; ce qui passe sur une roche la blesse. Rend les roches masquées.
 */
// (… AU CHOIX DES CIBLES SEULEMENT — Keko, 26/11 : « toutes les armes et toutes les variations infligent des dégâts aux
// astéroïdes comme ils le font pour les monstres ; je ne veux pas d'astéroïdes immunisés à une arme ou à une variation » :
// elles étaient retirées du monde le temps du tir, et toute zone, tout rayon, toute explosion les ignorait ; elles restent,
// et seul le choix d'une cible les saute — voir `choisissable`)
function rochesMasquees(c: ConfigVaisseau, m: Monde): Ennemi[] {
  if (!m.ennemis.some((e) => e.asteroide !== undefined)) return []
  const v = m.vaisseau
  const portee = Math.max(60, ...c.armes.map((a) => Math.max(a.portee, a.orbite?.laisse ?? 0)))
  const insecte = m.ennemis.some((e) => e.asteroide === undefined && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= portee + rayonDe(c, e))
  return insecte ? m.ennemis.filter((e) => e.asteroide !== undefined && e.id !== m.verrou) : []
}

/**
 * OÙ NAÎT UN INSECTE DU FLOT CONTINU (voir `continu`) : tout autour du vaisseau ; mais quand il file, `devant` des
 * naissances se font dans son axe de vol, à ±`cone`. `k` : une clé du tirage.
 */
function angleDeNaissance(c: ConfigVaisseau, m: Monde, k: number, v: Vaisseau = m.vaisseau): number {
  const fl = c.invasion.continu
  if (Math.hypot(v.vx, v.vy) > 20 && tire(m.graine, k, 51) < fl.devant) return Math.atan2(v.vy, v.vx) + (tire(m.graine, k, 52) * 2 - 1) * fl.cone
  return tire(m.graine, k, 3) * Math.PI * 2
}

/** Un insecte de l'invasion naît sur le cercle de naissance, dans une direction tirée de la graine du monde, tourné vers le portail. */
/** La part d'une sorte d'insectes parmi ceux qui naissent à l'instant `t` du vol (voir `invasion.cornu`). */
// (… SELON LE NIVEAU DU JOUEUR, PLUS LE TEMPS — Keko, 29/11 : « faire spawn les ennemis en fonction du niveau du joueur :
// les gros arriveraient dans les niveaux un peu plus hauts, pas dès le début » : une sorte naît à partir du niveau `niveau`,
// sa part monte jusqu'à `plein`, où elle vaut `part` ; d'abord en secondes de vol, `debut` et `montee`. Le colosse, hors du
// flot, garde son heure — voir `invasion.colosse.premier`)
// (… PLUS TARD — Keko, 29/11 : « l'apparition progressive des ennemis et du mini-boss, beaucoup trop tôt ; le mini-boss pas
// avant au moins le niveau 30 » : tous les paliers repoussés d'environ moitié ; le colosse au 30, au lieu du 20)
// (… PAR PALIERS DE DIX NIVEAUX, QUI S'AJOUTENT — Keko, 29/11 : « changer le pool d'ennemis tous les 10 niveaux plutôt » ;
// des trois façons proposées, « ils s'ajoutent » : chaque palier fait entrer ses sortes d'un coup, à leur part pleine
// (`plein` = `niveau`), et les anciennes restent — 1 : les petits, le kamikaze, celui à pinces ; 10 : la Vigie, le Foreur ;
// 20 : le Bastion, le Broyeur ; 30 : le Mortier, et le colosse)
// (… UNE SEULE SORTE TOUS LES DIX NIVEAUX — Keko, 30/11 : « vers le niveau 20, un cap de difficulté trop important ; on
// rajoute un seul type d'ennemi tous les 10 niveaux » : 1 : les petits, le kamikaze, celui à pinces ; 10 : la Vigie ; 20 :
// le Foreur ; 30 : le Broyeur, et le premier mini-boss ; 40 : le Bastion ; 50 : le Rayonneur ; 60 : le Mortier)
/**
 * LA PART D'UNE SORTE À CETTE MINUTE DE LA PARTIE (Keko, 04/12 : « que ça n'apparaisse pas en fonction du niveau, mais en
 * fonction du minutage de la partie, entre 0 et 20 minutes ») : nulle avant sa `minute`, sa `part` dès elle ; le temps du
 * monde, les pauses et les choix de cartes n'y comptent pas. D'abord à son `niveau` (resté écrit, plus lu) — tous les
 * dix, puis aux niveaux de la courbe exponentielle. *Les minutes sont de moi : l'ordre d'avant, étalé de 1 à 19.*
 */
// (… PAR PALIERS, UN PAR SEGMENT DE LA BARRE — Keko, 05/12 : « ce serait plus cohérent que les monstres spawn en fonction
// des événements ; on fait des tiers, 1 à 5 pour les 5 segments » : une sorte naît dès que le palier de la partie atteint
// son `palier` (voir `palierDeLaPartie`), à sa `part` ; sa `minute` n'est plus qu'une attente — le petit seul la première
// minute, le cornu après. L'ordre d'avant, deux sortes par palier : 1 le cornu ; 2 la larve, le cracheur ; 3 l'éventreur,
// le cracheur lourd ; 4 le cuirassier, le mortier ; 5 le rayonneur, le gardien. *La répartition est de moi.*)
// (… EN TROIS CATÉGORIES — Keko, 13/12, voir `invasion.flot` : la part de sa catégorie au palier, fois la sienne dans sa
// table ; `palier` et `part` de chaque sorte ne servent plus qu'aux liens d'essai — `palier: 0`)
export function partDe(c: ConfigVaisseau, sorte: SorteDInsecte, palier: number, minutes = Infinity): number {
  const C = c.invasion[sorte]
  if (minutes < C.minute) return 0
  if (C.palier === 0) return C.part
  if (palier < 1) return 0
  const F = c.invasion.flot
  const k = Math.min(F.categories.length - 1, palier - 1)
  const tables = [F.contact, F.distance, F.speciaux]
  for (let i = 0; i < tables.length; i++) {
    const t = tables[i][sorte]
    if (t !== undefined) return F.categories[k][i] * t[k]
  }
  return 0
}

/**
 * LE PALIER DE LA PARTIE (voir `partDe`, `invasion.flot`) : 1 au départ, un de plus à chaque événement fini, réussi ou
 * raté — LE MINI-BOSS NE COMPTE PAS (Keko, 13/12) —, ET UN DE PLUS AU MILIEU DE CHAQUE INTERVALLE DE LA BARRE (Keko, 13/12 :
 * « un par un ») : entre le départ et le premier événement, entre deux événements, entre le dernier et le boss — le temps de
 * la barre, qui s'arrête pendant un événement ; 10 au plus. Sans la barre des événements, un toutes les 90 secondes.
 */
export const PALIER_MAX = 10
export function palierDeLaPartie(c: ConfigVaisseau, m: Monde): number {
  const P = c.invasion.progression
  const pr = P.active ? m.progression : undefined
  if (pr === undefined) return Math.min(PALIER_MAX, 1 + Math.floor(m.t / 90))
  const finis = pr.resultats.filter((x, i) => x != null && i !== P.miniBoss.rang).length
  const jalons = [0, ...P.etapes.filter((_, i) => i !== P.miniBoss.rang), 1]
  let milieux = 0
  for (let i = 0; i + 1 < jalons.length; i++) if (pr.temps + 1e-6 >= ((jalons[i] + jalons[i + 1]) / 2) * P.duree) milieux++
  return Math.min(PALIER_MAX, 1 + finis + milieux)
}

function faireNaitreUnInsecte(c: ConfigVaisseau, m: Monde, ev: Evenement[], force?: SorteDInsecte, pour?: number): void {
  // (dans UN DES CADRANS DE LA VAGUE, à tour de rôle ; pas sur ses bords : un dixième de marge de chaque côté — en flot
  // continu, tout autour)
  const cadrans = m.invasion.cadrans.length > 0 ? m.invasion.cadrans : [0]
  const q = cadrans[m.invasion.nes % cadrans.length]
  // (À PLUSIEURS, AUTOUR DE CHACUN À TOUR DE RÔLE — voir `pilotePourNaitre` : ils peuvent être loin l'un de l'autre)
  // (… OU AUTOUR DE CELUI POUR QUI IL NAÎT — voir `Ennemi.pour`)
  const nait = m.equipage === undefined ? null : pour !== undefined ? (vaisseauxEnVol(m).find((x) => x.k === pour)?.v ?? pilotePourNaitre(m, m.invasion.nes)) : pilotePourNaitre(m, m.invasion.nes)
  m.invasion.nes += 1
  const a = c.invasion.continu.actif ? angleDeNaissance(c, m, m.prochainId, nait ?? m.vaisseau) : (q + 0.1 + 0.8 * tire(m.graine, m.prochainId, 3)) * (Math.PI / 2)
  m.graine = hache(m.graine, 7)
  // (SANS PORTAIL : autour du vaisseau, hors de sa vue, et il le chasse dès sa naissance)
  const o = nait ?? centreDuChamp(c, m)
  // (DANS L'ARÈNE : un point de naissance tombé dans la tempête est tourné, ou ramené dedans)
  const { x, y } = c.invasion.sansPortail ? dansLArene(c, m, a, c.invasion.naissance, nait ?? undefined) : { x: o.x + Math.cos(a) * c.invasion.naissance, y: o.y + Math.sin(a) * c.invasion.naissance }
  // (UN CORNU, UN CUIRASSIER, selon leurs parts du moment — voir `invasion.cornu`, `invasion.cuirassier`)
  let u = tire(m.graine, m.prochainId, 71)
  const palier = palierDeLaPartie(c, m)
  let sorte: SorteDInsecte | undefined
  for (const s of SORTES_D_INSECTES) {
    const pa = partDe(c, s, palier, m.t / 60)
    if (u < pa) {
      sorte = s
      break
    }
    u -= pa
  }
  // (L'ESSAI : ces sortes seules, à parts égales — voir `invasion.seules`)
  const seules = force === undefined ? c.invasion.seules : undefined
  if (seules !== undefined && seules.length > 0) sorte = seules[Math.min(seules.length - 1, Math.floor(tire(m.graine, m.prochainId, 72) * seules.length))]
  // (LES LARVES EXPLOSIVES, TROIS AU PLUS À LA FOIS PAR JOUEUR, cadavres compris — voir `invasion.larve.max` ; par joueur :
  // Keko, 04/12, « 3 par joueur pour les kamikazes » ; d'abord 3 en tout)
  // (… POUR TOUTE L'ÉQUIPE, comme en solo — Keko, 04/12, voir `invasion.multijoueur` ; un moment chacun les siens)
  const voulue = sorte
  if (sorte === 'larve' && m.ennemis.filter((x) => x.sorte === 'larve').length + m.larvesMortes.length >= c.invasion.larve.max) sorte = undefined
  // (LES PLAFONDS SONT PAR JOUEUR — Keko, 04/12 : « 2 rayonneurs max par joueur à la fois, différent des autres tireurs ; les
  // autres tireurs, 5 max par joueur tout compris ; les cuirassiers 3 ; gardien 2 ; et une limite d'ennemis spéciaux parmi
  // rayonneur, cuirassier, gardien, kamikaze : pas plus de 5 par joueur » ; d'abord les tireurs 5 en tout, rayonneur compris)
  const combien = (f: (s?: SorteDInsecte) => boolean): number => m.ennemis.filter((x) => f(x.sorte)).length
  // (LES TIREURS — cracheurs, lourds, bombardiers —, `tireursMax` au plus à la fois par joueur ; le rayonneur à part)
  const tireur = (s?: SorteDInsecte): boolean => s === 'cracheur' || s === 'cracheurLourd' || s === 'mortier'
  if (tireur(sorte) && combien(tireur) >= c.invasion.tireursMax) sorte = undefined
  // (LES RAYONNEURS, LES CUIRASSIERS, LES GARDIENS, chacun son `max` au plus à la fois par joueur)
  for (const s of ['rayonneur', 'cuirassier', 'gardien', 'clignoteur'] as const) if (sorte === s && combien((x) => x === s) >= c.invasion[s].max) sorte = undefined
  // (LES SPÉCIAUX, `flot.speciauxMax` au plus en vie à la fois, selon le palier — une paire de tisseurs compte pour un)
  const special = (s?: SorteDInsecte): boolean => s !== undefined && c.invasion.flot.speciaux[s] !== undefined
  if (special(sorte) && seules === undefined) {
    const SM = c.invasion.flot.speciauxMax
    const vivants = combien((x) => special(x) && x !== 'tisseur') + Math.ceil(combien((x) => x === 'tisseur') / 2)
    if (vivants >= SM[Math.min(SM.length - 1, Math.max(0, palier - 1))]) sorte = undefined
  }
  // (LE SCINDEUR : seuls ses entiers comptent ; LES TISSEURS naissent par deux — voir `invasion.scindeur`, `invasion.tisseur` ;
  // hors des spéciaux, ils ont leurs plafonds à eux)
  const scindeursPleins = m.ennemis.filter((x) => x.sorte === 'scindeur' && x.scission === undefined).length >= c.invasion.scindeur.max
  if (sorte === 'scindeur' && scindeursPleins) sorte = undefined
  if (sorte === 'tisseur' && combien((x) => x === 'tisseur') + 2 > c.invasion.tisseur.max) sorte = undefined
  // (PLUS DE PLAFOND COMMUN DES SPÉCIAUX — Keko, 13/12 : chacun le sien, voir `invasion.flot` ; d'abord `speciauxMax`, 5
  // rayonneurs, cuirassiers, gardiens et larves en tout)
  // (UNE SORTE À SON PLAFOND CÈDE SA PLACE À UNE SORTE AU CONTACT, tirée dans sa table, à son plafond elle aussi — sinon un
  // petit ; d'abord toujours un petit)
  if (voulue !== undefined && sorte === undefined && seules === undefined) {
    const F = c.invasion.flot
    const k = Math.min(F.categories.length - 1, palier - 1)
    let w = tire(m.graine, m.prochainId, 73)
    for (const [s, t] of Object.entries(F.contact) as [SorteDInsecte, number[]][]) {
      if (m.t / 60 < c.invasion[s].minute) continue
      if (w < t[k]) {
        const plein = s === 'cuirassier' ? combien((x) => x === 'cuirassier') >= c.invasion.cuirassier.max : s === 'scindeur' && scindeursPleins
        if (!plein) sorte = s
        break
      }
      w -= t[k]
    }
  }
  // (une sorte imposée : le colosse, à son heure — voir `menerLesColosses`)
  if (force !== undefined) sorte = force
  if (seules !== undefined && seules.length > 0 && (sorte === undefined || !seules.includes(sorte))) return
  const e: Ennemi = { id: m.prochainId++, corps: { ...nouveauVaisseau(), x, y, cap: Math.atan2(o.y - y, o.x - x) }, pv: c.ennemi.pv * (sorte === undefined ? 1 : c.invasion[sorte].vie), fait: c.invasion.sansPortail ? 'aggro' : 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), ...(sorte === undefined ? {} : { sorte }), ...(pour === undefined || force !== undefined ? {} : { pour }) }
  // (LE COLOSSE est un grand — voir `invasion.colosse`)
  if (sorte === 'colosse' || sorte === 'spectre' || sorte === 'citadelle') e.grand = true
  // (… SA VIE, FOIS LES JOUEURS — tout ennemi, voir `vieAPlusieurs`)
  e.pv *= vieAPlusieurs(c, m)
  m.ennemis.push(e)
  ev.push({ type: 'ennemiApparait', id: e.id, x, y })
  // (UN TISSEUR NAÎT AVEC SON JUMEAU, à côté de lui, liés — voir `invasion.tisseur`)
  if (sorte === 'tisseur') {
    const F = c.invasion.tisseur.fil
    const jx = x - Math.sin(e.corps.cap) * F.ecart
    const jy = y + Math.cos(e.corps.cap) * F.ecart
    const jumeau: Ennemi = { ...e, id: m.prochainId++, corps: { ...e.corps, x: jx, y: jy }, cargaison: cargaisonVide(), lien: e.id }
    e.lien = jumeau.id
    m.ennemis.push(jumeau)
    ev.push({ type: 'ennemiApparait', id: jumeau.id, x: jx, y: jy })
  }
}

/** LES VAGUES de l'invasion : une vague commence quand la précédente est finie (plus un insecte) et le repos passé ; ses insectes naissent un à un. */
/**
 * UN COUP EST-IL CRITIQUE ? (la chance des passifs ; au vortex, 1 % de base — Keko, 20/11 : « donne 1 % de chance à chaque
 * dégât d'être un coup critique ») : CHAQUE COUP qui frappe d'un coup en tire un ; les dégâts continus (une zone, un
 * poison, un rayon qui chauffe) n'ont pas de coup à tirer.
 */
/** LE CRITIQUE D'UNE ARME : celui du vaisseau (le même pour toutes) plus le sien (voir `Arme.critique`). */
/**
 * LA TRAJECTOIRE DU MISSILE AU VORTEX (voir `Arme.zigzag` ; Keko, 26/11) : il part à sa vitesse (110), monte à 260 en une
 * seconde, zigzague un peu (0,7 rad au plus) en s'apaisant en 0,9 s — de moi, à rejuger.
 */
// (… ET IL TOURNE EN GRAND, `virage` — Keko, 26/11 : « une roquette ne tourne pas à 90 degrés d'un coup ; parfois elle fait
// un demi-tour très rapide ; quand ça tourne, ça prend du temps, ça fait des trajectoires plus amples » : voir `traquer`)
export const TRAJECTOIRE_DU_MISSILE = { acces: 150, pointe: 260, braquage: 6, chaos: 0.7, pas: 0.3, calme: 0.9, reprise: 60, virage: 40 }
// (`critiqueToujours` : le panneau de debug — Keko, 30/11 : « une option 100 % critique » ; mille points : certain)
const chanceDeCritique = (c: ConfigVaisseau, a: Arme | undefined): number => (c.critiqueToujours === true ? 1000 : c.passifs.critique + (a?.critique ?? 0))
/**
 * LA CHANCE RÉELLE D'UN COUP CRITIQUE pour une chance affichée `ch` (1 = 100 %) — CHAQUE POINT EST UN TIRAGE À 1 % (Keko,
 * 26/11 : « est-ce que si j'ai 100 % de chance de critique, je fais forcément que des critiques ? je ne voudrais pas ;
 * à chaque fois qu'on tire, on donne 1 % de chance de critique fois le nombre de pourcentage de chance de critique qu'on
 * a ; comme ça, on n'a jamais une certitude absolue ») : au moins un des `100 × ch` tirages réussit, 1 − 0,99^(100 ch) —
 * 1 point, 1 % ; 10, 9,6 % ; 25, 22 % ; 50, 39 % ; 100, 63 % ; 200, 87 %. Jamais certain.
 * (… ET TOUTE CHANCE DE DÉCLENCHER UN EFFET — Keko, 01/12 : « à chaque fois qu'un pourcentage de chance est utilisé, on
 * utilise la même méthode que le critique pour ne jamais arriver à 100 % » : l'arc d'électrocution, la Foudre, le Gel
 * profond, le déphasage ; l'Étourdissement des grenades est un critique. Pas le butin des insectes ni le tirage du monde.)
 */
export const probaDeCritique = (ch: number): number => (ch <= 0 ? 0 : 1 - Math.pow(0.99, ch * 100))
const facteurDeCritique = (c: ConfigVaisseau, a: Arme | undefined): number => c.passifs.critiqueFacteur + (a?.critiques ?? 0)
/**
 * LES CARTES SPÉCIALES D'ÉLÉMENT (Keko, 24/11 : « des cartes spéciales de chaque élément » — multicolores, au pool des
 * spéciales, si une attaque portée applique l'élément ; voir `MUTATIONS`, `ConfigVaisseau.elementaires`) — leurs chiffres :
 * - GEL PROFOND : un coup de givre sur un insecte déjà sous givre a 15 % de chance de le geler net 1,5 s (pris dans la
 *   glace, immobile, il ne mord pas) — « 15 %, 1,5 s », choisi par Keko ;
 * - PROPAGATION : chaque seconde, un insecte en feu allume ses voisins QUI LE TOUCHENT, de bord à bord — d'abord à 6, choisi par
 *   Keko ; 2 le 01/12 (« quand deux ennemis se touchent, le feu se propage » : les insectes se tiennent à 1 l'un de l'autre,
 *   `invasion.ecart`) ; DE BORD À BORD, un grand propage à ceux qui le touchent, un petit qui ne touche pas n'allume
 *   rien ; jamais grandie par une carte de zone ;
 * - POINT FAIBLE : un insecte rongé prend +25 points de chance critique et +50 points de dégâts critiques (150 % → 200 %) —
 *   « +25 points », choisi par Keko ; RETIRÉE le même jour (sa règle reste écrite — `vulnerable`, `critiqueSur`), pour :
 * - AFFAIBLISSEMENT (Keko : « réduire les dégâts infligés par les ennemis atteints de corrosion ») : un insecte rongé mord
 *   35 % moins fort (d'abord 30 %) — TOUS SES DÉGÂTS, pas sa seule morsure (01/12, voir `faiblesseDe`) ; les cartes « Corrosion » grandissent la réduction — SANS PLAFOND, DÉGRESSIVE AU-DELÀ
 *   DE 65 % (Keko, 01/12 : « tendre vers 100 % sans jamais l'atteindre ; jusqu'à 65 % assez facilement, au-delà la
 *   dégression se sent, passer 80 % devrait être difficile » ; d'abord 60 % au plus), voir `reductionDAffaiblissement` ;
 * - FOUDRE (à la place de la Paralysie, le même jour — Keko : « ça fait doublon avec le gel ; je préfère garder le givre pour
 *   le contrôle ; quand l'effet d'électrocution est appliqué, une chance pour qu'un éclair tombe du ciel sur la cible ») :
 *   chaque coup — DE TOUTE SORTE (30/11, voir `appelerLaFoudre`) — que prend un insecte électrocuté, 20 % de chance que
 *   la foudre tombe sur lui (Keko, 01/12 : « égal au pourcentage de chance de déclencher un arc, 20 % » — d'abord 10 % ;
 *   tirée À PART de l'arc : l'un sans l'autre, et inversement ; les cartes « Électrocution » la grandissent) : 150 À LA
 *   CIBLE SEULE (01/12 : « l'éclair ne devrait faire de dégâts qu'à sa cible ; le but de cette carte est de compenser
 *   l'électrocution, presque inutile sur une cible seule ; les arcs font déjà les dégâts autour » — d'abord la moitié à
 *   20 autour). Les mêmes partout, comme l'arc.
 * LA SECONDE CARTE DE CHAQUE ÉTAT (Keko, 24/11 : « une carte de plus spéciale pour chaque état, à commencer par la
 * corrosion ») :
 * - DISSOLUTION : un insecte qui meurt rongé laisse une flaque d'acide là où il est mort, d'un rayon de 1,5 fois le sien,
 *   3 s (6 s le 01/12 : « doubler sa durée de base »), AU BORD IRRÉGULIER (`formeDeLaFlaque`) — elle ronge ce qui y passe, et le blesse de 30 par seconde (« ronge et blesse, mais pour 30/s », « 1,5 fois la
 *   taille, 3 s », le nom : Keko) ; SA TAILLE ET SA DURÉE GRANDISSENT avec les cartes « Zone / portée » et « Cadence /
 *   durée » des armes qui rongent (01/12, `ConfigVaisseau.flaqueDeDissolution`). Un insecte qui meurt rongé par elle en
 *   laisse une à son tour : c'est d'être rongé qui la fait, pas ses dégâts. La flaque est une plaque de la traînée corrosive de la Vouivre (`Givre`, `poison`).
 * - COMBUSTION (Keko : « les ennemis qui meurent alors qu'ils sont affectés par brûlure déclenchent une explosion ») : 60
 *   à tout ce qui est à trois fois son rayon, ET ELLE L'ENFLAMME (Keko, 01/12 : « l'explosion applique aussi l'état enflammé
 *   aux cibles qu'elle touche » — d'abord elle n'allumait rien) — GRANDI PAR LES CARTES « ZONE / PORTÉE » des armes qui enflamment, comme la
 *   flaque de la Dissolution (01/12, `ConfigVaisseau.explosionDeCombustion`) ; ce qu'elle tue, enflammé par elle, explose à son
 *   tour (« 60, à sa taille ×3 », le nom : Keko).
 * - RAMIFICATION (d'abord « Surtension », renommée le 01/12 : la bobine avait eu une « Surtension », devenue « Haute
 *   tension » — un doublon de racine ; Keko : « lorsque l'effet d'électrocution se déclenche, à la place de toucher un autre
 *   ennemi proche, la cible déclenche son effet sur tous les ennemis à portée ») : l'arc frappe tous les insectes à son
 *   saut, pas le plus proche seul — chacun ses dégâts, électrocuté. Ses portées : celles de l'arc.
 * - AURA GLACIALE (Keko : « tous les ennemis dans une zone autour du vaisseau ont automatiquement l'effet givre ; ça
 *   n'inflige pas de dégâts, et ça ne peut pas déclencher la congélation de l'autre carte de givre ») : tout insecte à 50
 *   — × les cartes « Zone / portée » des armes qui givrent (01/12, `ConfigVaisseau.auraGlaciale`) ; qui en sort reste
 *   givré 6 s, comme de tout givre —
 *   du vaisseau est sous givre, au ralenti le plus fort des armes portées (leurs cartes « Givre » comprises) ; ce n'est
 *   pas un coup : Gel profond ne s'y déclenche pas (« 50 », le nom : Keko).
 */
/**
 * LA RÉDUCTION DE L'AFFAIBLISSEMENT pour une réduction brute `x` (35 % × (1 + les cartes « Corrosion »)) : telle quelle
 * jusqu'à 65 %, puis dégressive sans jamais atteindre 100 % — 1 − 0,35 / (1 + (x − 0,65) / 0,35), qui part à la même pente.
 * Brute 70 % (+100 %), 69 % ; 80 % (+129 %), 75,5 % ; 91 % (+161 %), 80 % ; 1,05 (+200 %), 84 % ; 1,4 (+300 %), 89 % ; 1,75 (+400 %), 92 %.
 */
export function reductionDAffaiblissement(x: number): number {
  const L = ELEMENTAIRES.affaiblissement.lineaire
  return x <= L ? x : 1 - (1 - L) / (1 + (x - L) / (1 - L))
}
/**
 * CE QUE FAIT ENCORE UN INSECTE RONGÉ (« Affaiblissement » — voir `reductionDAffaiblissement`) : la part de ses dégâts qui
 * reste, 1 sans la carte ou sain. TOUS SES DÉGÂTS (Keko, 01/12 : « s'applique à tous les dégâts que les ennemis font :
 * projectiles, charges, contact, tout ») — morsure, contact, crachats (pris au départ : un crachat parti d'un rongé reste
 * faible), bombe et ses éclats, rayons, charges, salves, souffle, explosion de la larve et de son cadavre, collision.
 */
export function faiblesseDe(c: ConfigVaisseau, m: Monde, e: Ennemi): number {
  if (!c.elementaires.affaiblissement || e.acide === undefined || e.acide.jusque <= m.t) return 1
  return 1 - reductionDAffaiblissement(ELEMENTAIRES.affaiblissement.reduction * (1 + c.renforts.corrosion))
}
export const ELEMENTAIRES = { gelure: { chance: 0.15, duree: 2 }, incendie: { ecart: 2, periode: 1 }, vulnerabilite: { chance: 0.25, facteur: 0.5 }, foudre: { chance: 0.2, degats: 150 }, dissolution: { taille: 1.5, duree: 6, dps: 30 }, combustion: { degats: 60, taille: 3 }, auraGlaciale: { rayon: 50, ralenti: 0.5 }, affaiblissement: { reduction: 0.35, lineaire: 0.65 } }
/** UN INSECTE VULNÉRABLE (« Point faible ») : rongé, il prend plus de critiques, et plus forts. */
const vulnerable = (c: ConfigVaisseau, m: Monde, e: Ennemi | undefined): boolean => e !== undefined && c.elementaires.vulnerabilite && e.acide !== undefined && e.acide.jusque > m.t
/**
 * Les points de chance critique qu'un insecte DÉSIGNÉ donne aux AUTRES armes (voir `Arme.designation`) — pas à celle qui
 * désigne (Keko, 24/11 : « il ne faut pas que la désignation augmente les chances de critique des avions eux-mêmes,
 * sinon c'est une boucle » : un critique en appelait un autre, la marque ne tombait plus).
 */
/**
 * SOUS UN BOUCLIER — un gardien, un segment protégé du Léviathan (`Ennemi.invincible`) — : NI DÉGÂTS, NI ÉTAT, NI CONTRÔLE
 * (Keko, 06/12 : « les ennemis protégés par les boucliers ne sont pas immunisés aux effets d'état ; le bouclier doit
 * immuniser au contrôle, aux effets d'état, aux dégâts ») : aucun état ne se pose, rien ne le pousse ni ne le fige.
 */
const sousSonBouclier = (e: Ennemi): boolean => e.invincible === true
/**
 * … ET LE BOUCLIER POSÉ DISSIPE TOUT (Keko, 06/12 : « quand il est appliqué, il dissipe tout ») : brûlure, calcinations,
 * fonte, givre, gel, corrosion, électrocution, poison, désignation, vrille, œuf. L'étourdissement d'un grand (sa jauge) reste.
 */
function dissiperLesEtats(e: Ennemi): void {
  delete e.bruleA
  delete e.dpsBrulure
  delete e.dureeBrulure
  delete e.calcinations
  delete e.fonte
  delete e.geleA
  delete e.ralenti
  delete e.acide
  if (e.grand !== true || e.fige !== 'etourdi') {
    delete e.figeA
    delete e.fige
  }
  delete e.designeA
  delete e.designeBonus
  delete e.electrocute
  delete e.irradie
  delete e.poisonA
  delete e.poison
  delete e.tenuA
  delete e.oeuf
}
const designe = (m: Monde, e: Ennemi | undefined, designante: boolean): number => (!designante && e !== undefined && (e.designeA ?? -1) > m.t ? (e.designeBonus ?? 0) : 0)
/** Un critique d'une arme qui désigne marque sa cible (voir `Arme.designation`). */
function designer(m: Monde, e: Ennemi, d: { duree: number; bonus: number } | undefined, ev: Evenement[]): void {
  if (d === undefined || e.asteroide !== undefined || e.pv <= 0 || sousSonBouclier(e)) return
  e.designeA = m.t + d.duree
  e.designeBonus = Math.max(e.designeBonus ?? 0, d.bonus)
  ev.push({ type: 'designe', id: e.id, x: e.corps.x, y: e.corps.y })
}
/** UN COUP CRITIQUE SUR `e` ? Sa chance, celle de l'arme et du vaisseau, et de `e` s'il est vulnérable ou désigné ; `u` n'est tiré que si elle n'est pas nulle. */
const critiqueSur = (c: ConfigVaisseau, m: Monde, a: Arme | undefined, e: Ennemi | undefined, u: () => number): boolean => {
  const ch = chanceDeCritique(c, a) + (vulnerable(c, m, e) ? ELEMENTAIRES.vulnerabilite.chance * (1 + c.renforts.corrosion) : 0) + designe(m, e, a?.designation !== undefined)
  const critique = ch > 0 && u() < probaDeCritique(ch)
  // (LA MAÎTRISE « DÉGÂTS CRITIQUES » : chaque coup non critique ajoute 1 point aux dégâts critiques — 100 au plus, de moi —,
  // que le critique suivant emporte ; voir `facteurSur`)
  if (maitrise(c, 'critiques')) {
    if (critique) ((m.elanDuCritique = m.elanCritique ?? 0), (m.elanCritique = 0))
    else ((m.elanCritique = Math.min(ELAN_CRITIQUE_MAX, (m.elanCritique ?? 0) + 0.01)), (m.elanDuCritique = 0))
  }
  return critique
}
const ELAN_CRITIQUE_MAX = 1
/** Le facteur d'un coup critique sur `e` (voir `critiqueSur`). */
const facteurSur = (c: ConfigVaisseau, m: Monde, a: Arme | undefined, e: Ennemi | undefined): number => facteurDeCritique(c, a) + (maitrise(c, 'critiques') ? (m.elanDuCritique ?? 0) : 0) + (vulnerable(c, m, e) ? ELEMENTAIRES.vulnerabilite.facteur * (1 + c.renforts.corrosion) : 0)
const critiqueTire = (c: ConfigVaisseau, m: Monde, a: Arme | undefined, e?: Ennemi): boolean => critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))

/**
 * LA VIE DU VAISSEAU À UNE AUTRE ÉCHELLE (Keko, 20/11 : « les chiffres utilisés pour la vie sont trop faibles ; 9 points
 * de vie, c'est beaucoup trop faible ; donne-leur un multiple, genre ×50, et pense l'échelle de dégâts en fonction ») :
 * le blindage, le bouclier et sa recharge, et TOUT CE QUI LUI FAIT DU MAL — la morsure d'un insecte, les chocs, la
 * corruption — fois `k` ; l'unité de vie aussi (un talent « un point de plus » en ajoute `k`). Les plaques, le déphasage
 * et la régénération (une part de la vie pleine) n'ont pas d'échelle.
 */
export function vieMultipliee(c: ConfigVaisseau, k: number): ConfigVaisseau {
  return {
    ...c,
    coque: c.coque * k,
    bouclier: { ...c.bouclier, points: c.bouclier.points * k, regain: c.bouclier.regain * k },
    corruption: { ronge: c.corruption.ronge * k, purge: c.corruption.purge * k },
    invasion: { ...c.invasion, morsure: c.invasion.morsure * k },
    collision: { ...c.collision, degatsCoque: c.collision.degatsCoque * k },
    uniteDeVie: c.uniteDeVie * k,
  }
}

/** Les champs de dégâts d'une arme (ceux qu'une échelle multiplie) — jamais une portée, un rayon, une durée ni une part. */
export const CHAMPS_DE_DEGATS: ReadonlySet<string> = new Set(['degats', 'dps', 'dpsBrulure', 'budget', 'morsure', 'arrache', 'fin'])
/**
 * UNE ARME À UNE AUTRE ÉCHELLE (Keko, 20/11 : « je ne veux pas de chiffres à virgule ; le dégât minimum infligé doit être
 * 1 — multiplie les dégâts et les PV ennemis par un facteur qui résolve ce problème ») : tous ses champs de dégâts, à
 * toute profondeur, multipliés par `k` et arrondis à l'entier.
 */
export function degatsMultiplies<A>(a: A, k: number): A {
  const fois = (o: unknown): unknown => {
    if (o === null || typeof o !== 'object' || Array.isArray(o)) return o
    const r: Record<string, unknown> = {}
    for (const [cle, v] of Object.entries(o)) r[cle] = typeof v === 'number' && CHAMPS_DE_DEGATS.has(cle) ? Math.round(v * k) : fois(v)
    return r
  }
  return fois(a) as A
}

/**
 * LES INSECTES NE S'EMPILENT PAS (Keko, 20/11 : « empêche les ennemis de se paquer au même endroit : si on tourne
 * autour, ils se regroupent en un seul point, ce n'est pas très beau ») : deux insectes plus proches que leurs deux
 * rayons et `ecart` se repoussent, chacun de la moitié de ce qui manque — un insecte saisi (une vrille le tient) ne
 * bouge pas, l'autre fait tout le chemin. Une grille de cases de cette distance : on ne compare que les voisins.
 */
function ecarterLesInsectes(c: ConfigVaisseau, m: Monde): void {
  // (la case : l'écart de deux des plus gros ; chaque paire garde le sien, selon leurs rayons)
  const cas = 2 * c.ennemi.rayon * Math.max(1, ...SORTES_D_INSECTES.map((s) => c.invasion[s].taille)) + c.invasion.ecart
  const grille = new Map<number, Ennemi[]>()
  const cle = (i: number, j: number): number => i * 100003 + j
  for (const e of m.ennemis) {
    if (e.asteroide !== undefined) continue
    const k = cle(Math.floor(e.corps.x / cas), Math.floor(e.corps.y / cas))
    const l = grille.get(k)
    if (l === undefined) grille.set(k, [e])
    else l.push(e)
  }
  // (… ET LE COLOSSE EN CHARGE : il ne s'écarte de personne, ce sont eux qui s'écartent — voir `invasion.colosse.attaques`)
  // (… ET LE LÉVIATHAN, toujours : il suit sa trace, ses anneaux se chevauchent — voir `invasion.serpent`)
  const tenu = (e: Ennemi): boolean => ((e.tenuA ?? -1) > m.t && e.grand !== true) || ((e.attaque?.sorte === 'charge' || e.attaque?.sorte === 'ruee') && e.attaque.phase === 'agit') || e.segment !== undefined || e.sorte === 'nid'
  // (le rayon de chacun, une fois — Keko, 04/12, le banc à quatre : des centaines d'insectes, chacun comparé à ses voisins)
  const rayons = new Map<Ennemi, number>()
  const rayonDeE = (e: Ennemi): number => {
    let r = rayons.get(e)
    if (r === undefined) rayons.set(e, (r = rayonDe(c, e)))
    return r
  }
  for (const e of m.ennemis) {
    if (e.asteroide !== undefined) continue
    const i0 = Math.floor(e.corps.x / cas)
    const j0 = Math.floor(e.corps.y / cas)
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++)
        for (const o of grille.get(cle(i0 + di, j0 + dj)) ?? []) {
          if (o.id <= e.id) continue
          let dx = o.corps.x - e.corps.x
          let dy = o.corps.y - e.corps.y
          let d = Math.hypot(dx, dy)
          const min = rayonDeE(e) + rayonDeE(o) + c.invasion.ecart
          if (d >= min) continue
          // (pile au même point : on les sépare selon leurs identités, toujours dans le même sens)
          if (d < 1e-6) {
            const a = ((e.id * 7 + o.id * 13) % 360) * (Math.PI / 180)
            dx = Math.cos(a)
            dy = Math.sin(a)
            d = 1
          }
          const manque = min - d
          const te = tenu(e)
          const to = tenu(o)
          if (te && to) continue
          const pe = te ? 0 : to ? 1 : 0.5
          const po = 1 - pe
          e.corps = { ...e.corps, x: e.corps.x - (dx / d) * manque * pe, y: e.corps.y - (dy / d) * manque * pe }
          o.corps = { ...o.corps, x: o.corps.x + (dx / d) * manque * po, y: o.corps.y + (dy / d) * manque * po }
        }
  }
}

/**
 * LE PAS DES NAISSANCES D'UNE VAGUE (Keko, 20/11 : « augmente progressivement le nombre d'ennemis qui spawnent par vague :
 * on a toujours le même nombre, ça devient difficile de tester l'efficacité d'une arme ») : une vague comptait déjà
 * `renfort` insectes de plus que la précédente, mais ils naissaient un par un toutes les `cadence` secondes — à l'écran,
 * toujours le même filet, la vague ne faisait que durer plus longtemps. DÉSORMAIS UNE VAGUE NAÎT EN UN MÊME TEMPS, celui
 * de la première : ses insectes arrivent d'autant plus serrés qu'elle est grosse (4 insectes en 6,6 s, puis 6, 8, 10…
 * dans le même temps) ; jamais plus d'un tous les `cadenceMin`.
 */
export function cadenceDeLaVague(c: ConfigVaisseau, vague: number): number {
  const nombre = c.invasion.vague + (Math.max(1, vague) - 1) * c.invasion.renfort
  return Math.max(c.invasion.cadenceMin, (c.invasion.cadence * (c.invasion.vague - 1)) / Math.max(1, nombre - 1))
}

/** COMBIEN D'INSECTES EN VIE AU PLUS (voir `continu.vivantsMax`) : selon le niveau de la partie, et l'équipage. */
export function vivantsMaxDe(c: ConfigVaisseau, m: Monde): number {
  const fl = c.invasion.continu
  const k = Math.max(0, Math.min(1, (m.invasion.niveau - 1) / Math.max(1, fl.vivantsNiveau - 1)))
  // (PAR JOUEUR — Keko, 04/12 : chacun le plafond du solo, de son côté — voir `Ennemi.pour` ; d'abord +40 % pour tous par
  // joueur en plus)
  return Math.round((fl.vivantsMin + (fl.vivantsMax - fl.vivantsMin) * k) * calmeDesGrands(c, m))
}
/** LE FLOT S'APAISE PENDANT UN GRAND (voir `continu.pendantLesGrands`) : 1 sans grand ; moins pendant un mini-boss ; encore moins pendant le boss. */
export function calmeDesGrands(c: ConfigVaisseau, m: Monde): number {
  const G = c.invasion.continu.pendantLesGrands
  // (… ET DÈS QUE LA BARRE ATTEINT LE BOSS — voir `arriveeDuBoss`)
  const P = c.invasion.progression
  const auBoss = P.active && m.progression != null && m.progression.prochain >= P.etapes.length && m.progression.temps >= P.duree
  if (m.serpent !== undefined || m.trouNoir !== undefined || auBoss) return G.boss
  if (m.ennemis.some((e) => e.sorte === 'colosse' || e.sorte === 'spectre' || e.sorte === 'citadelle')) return G.miniBoss
  const en = m.progression?.enCours
  if (en != null && en.sorte !== 'boss' && en.sorte !== 'miniBoss') return G.evenement
  return 1
}
function menerLInvasion(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const inv = m.invasion
  if (m.t < inv.prochainA) return
  // LE FLOT CONTINU (voir `continu`) : un insecte, puis le suivant au rythme du moment
  const fl = c.invasion.continu
  if (fl.actif) {
    // (À PLUSIEURS, LE FLOT ET LE PLAFOND DU SOLO, POUR TOUTE L'ÉQUIPE, RÉPARTIS — Keko, 04/12, voir `invasion.multijoueur` :
    // chaque naissance va au joueur en vol qui a le moins d'ennemis à lui — voir `Ennemi.pour` ; d'abord, chacun son flot et
    // son plafond, quatre fois plus d'ennemis à quatre)
    // (un flot à zéro — le mini-boss — ne naît pas, et se redemande un quart de seconde plus tard)
    const calme = calmeDesGrands(c, m)
    if (calme <= 0) return void (inv.prochainA = m.t + 0.25)
    inv.prochainA = m.t + 1 / (Math.min(fl.max, fl.debut + (fl.montee * m.t) / 60) * calme)
    if (m.ennemis.filter((e) => e.asteroide === undefined).length >= vivantsMaxDe(c, m)) return
    const volants = m.equipage === undefined ? [] : vaisseauxEnVol(m)
    if (volants.length === 0) {
      faireNaitreUnInsecte(c, m, ev)
      return
    }
    const siens = (k: number): number => m.ennemis.filter((e) => e.pour === k).length
    let pour = volants[inv.nes % volants.length].k
    for (const x of volants) if (siens(x.k) < siens(pour)) pour = x.k
    faireNaitreUnInsecte(c, m, ev, undefined, pour)
    return
  }
  if (inv.aNaitre === 0) {
    if (m.ennemis.some((e) => e.asteroide === undefined)) return
    inv.vague += 1
    inv.aNaitre = c.invasion.vague + (inv.vague - 1) * c.invasion.renfort
    // SES CADRANS : un par joueur, tirés de la graine — le premier n'est pas celui de la vague d'avant
    const combien = Math.max(1, Math.min(4, Math.round(c.invasion.joueurs)))
    const avant = inv.cadrans[0]
    const reste = [0, 1, 2, 3]
    const tires: number[] = []
    for (let k = 0; k < combien; k++) {
      const choix = k === 0 && combien < 4 && avant !== undefined ? reste.filter((x) => x !== avant) : reste
      const pris = choix[hache(m.graine, inv.vague, k) % choix.length]
      tires.push(pris)
      reste.splice(reste.indexOf(pris), 1)
    }
    inv.cadrans = tires
    inv.nes = 0
    ev.push({ type: 'vague', numero: inv.vague, nombre: inv.aNaitre, cadrans: tires })
  }
  faireNaitreUnInsecte(c, m, ev)
  inv.aNaitre -= 1
  inv.prochainA = m.t + (inv.aNaitre > 0 ? cadenceDeLaVague(c, inv.vague) : c.invasion.repos)
}

/**
 * CE QUE LE VAISSEAU A POSÉ ATTIRE LES INSECTES SUR LUI (Keko, 20/11 : « quand un ennemi se trouve à portée d'un
 * rejeton, du Kraken, d'une tourelle ou de n'importe quelle chose que le vaisseau pose, il aggro sur le vaisseau ») : un
 * insecte à portée d'une tourelle déployée (la portée de son arme), d'un rejeton ou d'un mini-ver (leur vue), d'une vrille
 * (son allonge) ou d'une mine posée (sa zone) prend le vaisseau en chasse — même hors de `aggro`, même pendant son
 * calme — et ne le lâche pas tant qu'il y est.
 * (… ET CE QU'IL SÈME AU SOL — Keko, 20/11, « oui » à : « les flaques, les traînées et les cristaux, faut-il qu'un ennemi
 * qui marche dedans prenne aussi le vaisseau en chasse ? » : un insecte DANS une flaque de feu (le napalm, la traînée du
 * rayon thermique), une plaque de givre, de poison ou de verglas, une flaque d'acide, ou SUR la ligne de deux cristaux.)
 */
function aPorteeDUnePose(c: ConfigVaisseau, m: Monde, e: Ennemi): boolean {
  const b = e.corps
  const pres = (x: number, y: number, r: number | undefined): boolean => r !== undefined && Math.hypot(b.x - x, b.y - y) <= r + c.ennemi.rayon
  const arme = (i: number): Arme | undefined => c.armes[i]
  return m.tourelles.some((t) => t.deployee && pres(t.x, t.y, arme(t.arme)?.portee))
    || m.rejetons.some((r) => pres(r.x, r.y, arme(r.arme)?.rejeton?.vue))
    || m.miniVers.some((v) => pres(v.x, v.y, arme(v.arme)?.ponte?.vue))
    || m.vrilles.some((v) => pres(v.x, v.y, arme(v.arme)?.vrille?.allonge))
    || m.mines.some((mi) => {
      const a = arme(mi.arme)?.mine
      return a !== undefined && m.t >= mi.lancee + a.vol && pres(mi.x, mi.y, a.rayon)
    })
    || m.flaques.some((f) => pres(f.x, f.y, f.rayon))
    || m.givres.some((g) => pres(g.x, g.y, g.rayon))
    || m.flaquesAcides.some((f) => {
      const a = arme(f.arme)
      return a?.crachat !== undefined && dansLeCone(b.x, b.y, f.x, f.y, f.cap, a.crachat.cone, a.portee, c.ennemi.rayon)
    })
    || m.balises.some((ba) => ba.liens.some((li) => li.sur.includes(e.id)))
}

/** LE LEURRE LE PLUS PROCHE DE CE POINT, à sa portée (voir `ConfigVaisseau.leurre`), ou null. */
function leurreQuiAttire(c: ConfigVaisseau, m: Monde, b: Vecteur): { x: number; y: number } | null {
  if (m.leurres === undefined || m.leurres.length === 0) return null
  let meilleur: { x: number; y: number } | null = null
  let dm = c.leurre.portee
  for (const l of m.leurres) {
    if (m.t >= l.jusque) continue
    const d = Math.hypot(l.x - b.x, l.y - b.y)
    if (d <= dm) (dm = d), (meilleur = l)
  }
  return meilleur
}

/** Ce que fait UN INSECTE pendant `dt` : il marche vers le portail et le traverse ; ou il chasse le joueur qui l'a approché, le mord, et le lâche s'il est entraîné trop loin. */
function conduireLInsecte(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number, ev: Evenement[]): Choc[] {
  const I = c.invasion
  // (abattu plus tôt dans ce même pas — soufflé par l'explosion d'une larve —, il ne fait plus rien)
  if (!m.ennemis.includes(e)) return []
  // (UN NID DU VIDE : il ne bouge pas, ne mord pas, n'est jamais ramené devant le vaisseau — voir `invasion.nid`)
  if (e.sorte === 'nid') {
    e.corps = { ...e.corps, vx: 0, vy: 0 }
    // (… UNE TOURELLE, QUI TIRE — Keko, 04/12, voir `invasion.nid.tir` : elle pivote vers le vaisseau à portée, charge, et
    // crache une grosse boule qui n'éclate pas ; figée, sa charge attend ; sous givre, elle charge plus lentement)
    const T = I.nid.tir
    const cible = cibleDeLInsecte(m, e.corps)
    if (cible === null) {
      e.viseA = undefined
      return []
    }
    const v = cible.v
    const b = e.corps
    const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
    if ((e.figeA ?? -1) > m.t) {
      if (e.viseA !== undefined) e.viseA += dt
      return []
    }
    if (e.viseA !== undefined) e.viseA += dt * (1 - givreDesAttaques(m, e))
    if (dj <= T.portee || e.viseA !== undefined) {
      const ec = ecartDAngle(b.cap, Math.atan2(v.y - b.y, v.x - b.x))
      e.corps = { ...b, cap: b.cap + Math.sign(ec) * Math.min(Math.abs(ec), PIVOT_DES_TIREURS * dt) }
    }
    if (e.viseA !== undefined && m.t >= e.viseA) {
      e.viseA = undefined
      e.tirA = m.t + T.cadence
      // (de sa gueule, au bout de son canon ; vers le vaisseau)
      const r0 = rayonDe(c, e) * 1.15
      const x0 = b.x + Math.cos(e.corps.cap) * r0
      const y0 = b.y + Math.sin(e.corps.cap) * r0
      const a0 = Math.atan2(v.y - y0, v.x - x0)
      m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(a0) * T.vitesse, vy: Math.sin(a0) * T.vitesse, vie: T.vie, degats: I.morsure * T.degats * faiblesseDe(c, m, e), arme: 'crachat', gros: T.gros })
      ev.push({ type: 'cracheurCrache', id: e.id, x: x0, y: y0 })
    } else if (e.viseA === undefined && dj <= T.portee && m.t >= e.tirA) {
      e.viseA = m.t + T.charge
      ev.push({ type: 'cracheurVise', id: e.id, x: b.x, y: b.y })
    }
    return []
  }
  const b = e.corps
  // (À PLUSIEURS, IL CHASSE LE VAISSEAU EN VOL LE PLUS PROCHE DE LUI — voir `avancerLEquipage` ; Keko, 21/11 : « à plusieurs
  // joueurs, ils iraient vers les autres » ; seul, le vaisseau du joueur, s'il vole)
  // (UN MINI-BOSS SUIT LE PILOTE SUR QUI IL A BONDI — voir `Ennemi.focus` ; abattu, le plus proche)
  const cible = (e.focus !== undefined ? cibleDeLInsecte(m, b, e.focus) : null) ?? cibleDeLInsecte(m, b, e.pour)
  const v = cible?.v ?? m.vaisseau
  const enVol = cible !== null
  const abattu = m.equipage === undefined ? m.phase === 'perdu' : !enVol
  const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
  const dp = Math.hypot(b.x, b.y) || 1
  // LE CONTOUR DU PORTAIL : qui le touche est téléporté, en chasse ou non — il quitte le monde (la page joue sa disparition)
  if (!I.sansPortail && dp <= I.portail) {
    e.parti = true
    m.invasion.passes += 1
    ev.push({ type: 'traverse', id: e.id, x: b.x, y: b.y })
    // (chaque insecte passé entame le portail ; à zéro, c'est la fin de la partie)
    if (!m.invasion.finie) {
      m.invasion.vie = Math.max(0, m.invasion.vie - I.degatsAuPortail)
      if (m.invasion.vie <= 0) {
        m.invasion.finie = true
        ev.push({ type: 'fin', vague: m.invasion.vague })
      }
    }
    return []
  }
  // DANS LA TEMPÊTE, IL SUBIT CE QUE SUBIT LE JOUEUR (Keko, 21/11 : « si les ennemis vont dans le vortex, ils doivent subir
  // les mêmes dégâts que le joueur ; un ennemi qui meurt dans le vortex ne lâche aucune pépite ») : `arene.dps` unités de
  // vie par seconde ; il y meurt sans butin
  // (… PAS LE LÉVIATHAN — Keko, 29/11 : « si le boss charge dans le vortex, ça peut le faire buger ? » : sa queue, ou sa tête
  // à la fin, y mourait toute seule ; il se tient hors de la tempête, voir `menerLeSerpent`)
  if (c.arene.active && Math.hypot(b.x, b.y) > c.arene.rayon && e.segment === undefined) {
    e.horsArmeA = m.t
    e.pv -= c.arene.dps * c.uniteDeVie * dt
    if (e.pv <= 0) {
      abattreLEnnemi(c, m, e, ev, true)
      return []
    }
  }
  // (CE QUE LE VAISSEAU A POSÉ L'ATTIRE SUR LUI — voir `aPorteeDUnePose`)
  const attire = enVol && aPorteeDUnePose(c, m, e)
  // (UN LEURRE À PORTÉE L'ATTIRE — voir `ConfigVaisseau.leurre` ; pas un grand)
  const leurre = enVol && !abattu && e.grand !== true ? leurreQuiAttire(c, m, b) : null
  // (LE TRAÎNARD REVIENT DEVANT — voir `continu.recycle` : resté trop loin derrière, il réapparaît hors de vue, dans l'axe
  // de vol du vaisseau)
  // (… PAS LES GRANDS — Keko, 29/11 : « on empêche le boss de se téléporter ; il ne doit pas changer de position comme les
  // autres ennemis »)
  // (… SAUF SI UN AUTRE JOUEUR LE VOIT — Keko, 05/12, la partie à deux : « je regardais des ennemis qui poursuivaient mon
  // pote, et tout d'un coup ils ont disparu devant moi ; il faudrait empêcher qu'un ennemi se téléporte lorsqu'un autre
  // joueur le voit ; si un joueur s'éloigne trop d'un ennemi et qu'un autre joueur le voit, il change de cible » : un autre
  // vaisseau en vol à moins de `naissance` de lui — là où naissent les insectes, hors de vue — le voit ; il le prend pour
  // cible, le plus proche s'ils sont plusieurs, et reste où il est)
  const temoin = I.continu.actif && enVol && dj > I.continu.recycle && e.grand !== true && e.assaut !== true && m.equipage !== undefined ? temoinDeLInsecte(m, b, cible.k, I.naissance) : null
  if (temoin !== null) e.pour = temoin
  else if (I.continu.actif && enVol && dj > I.continu.recycle && e.grand !== true && e.assaut !== true) {
    const cle = Math.floor(m.t * 10)
    // (à plusieurs : devant celui qu'il chasse)
    const a = Math.hypot(v.vx, v.vy) > 20 ? angleDeNaissance(c, m, e.id * 7919 + cle, v) : Math.atan2(b.y - v.y, b.x - v.x) + (tire(m.graine, e.id, 53, cle) * 2 - 1) * I.continu.cone
    const { x, y } = dansLArene(c, m, a, I.naissance * (1 + I.continu.etalement * tire(m.graine, e.id, 54, cle)), v)
    e.corps = { ...b, x, y, vx: 0, vy: 0, cap: Math.atan2(v.y - y, v.x - x) }
    return []
  }
  // (SANS PORTAIL, il chasse toujours le vaisseau — abattu, il erre : voir plus bas)
  if (I.sansPortail) e.fait = 'aggro'
  else if (e.fait === 'aggro') {
    // (IL LÂCHE QUAND LE JOUEUR S'ÉLOIGNE TROP DE LUI — Keko, 16/11 : « qu'ils poursuivent le joueur beaucoup plus loin dans
    // l'espace ; que l'ennemi arrête de suivre le joueur quand le joueur s'éloigne trop de lui, mais tant qu'il est à une
    // certaine distance, il peut le poursuivre très loin » : plus de laisse autour du portail — il lâche à `lache` du
    // joueur, ou le joueur abattu ; jamais tant qu'il est à portée de ce que le vaisseau a posé)
    if (!enVol || (dj > I.lache && !attire)) {
      e.fait = 'marche'
      e.calmeA = m.t + I.calme
    }
  } else if (attire || (enVol && dj <= I.aggro && m.t >= (e.calmeA ?? 0))) e.fait = 'aggro'
  else e.fait = 'marche'
  // (FIGÉ — pris dans la glace, paralysé —, il ne mord pas, et ne bouge pas : voir plus bas)
  const fige = (e.figeA ?? -1) > m.t
  // (SOUS GIVRE, SES ATTAQUES RALENTISSENT AUSSI — voir `givreDesAttaques`)
  const kg = givreDesAttaques(m, e)
  if (kg < 1 && !fige) {
    const retard = dt * (1 - kg)
    if (e.viseA !== undefined) e.viseA += retard
    else if (m.t < e.tirA) e.tirA += retard
    if (e.attaque !== undefined) e.attaque.depuis += retard
    else if (e.attaqueA !== undefined && m.t < e.attaqueA) e.attaqueA += retard
    // (… ET LE TÉLÉGRAPHE DE LA LARVE — Keko, 01/12 : « le givre doit aussi ralentir le remplissage des télégraphes, la
    // charge, le rayon ou l'explosion du kamikaze » ; d'abord la larve en était exclue)
    if (e.amorceA !== undefined) e.amorceA += retard
    if (e.clignote !== undefined) e.clignote.depuis += retard
  }
  // (FIGÉ, TOUT EST FIGÉ — Keko, 01/12 : « si un télégraphe est en cours et qu'on le gèle, tout est gelé, et il reprend à la
  // fin » : la recharge du tir aussi, pas seulement sa visée)
  if (fige && e.viseA === undefined && m.t < e.tirA) e.tirA += dt
  // LA LARVE EXPLOSIVE (voir `invasion.larve`) : assez près, elle s'arrête et s'amorce ; son délai passé, elle explose
  if (e.sorte === 'larve') {
    const ex = I.larve.explosion
    // (… PAS FIGÉE — Keko, 01/12 : prise dans la glace, elle ne s'amorce pas ; elle s'amorcera en sortant)
    if (e.amorceA === undefined && !fige && enVol && !abattu && e.fait === 'aggro' && dj <= Math.max(ex.declenche, c.rayon + rayonDe(c, e) + 4)) {
      e.amorceA = m.t
      ev.push({ type: 'larveAmorcee', id: e.id, x: b.x, y: b.y, rayon: ex.rayon, delai: ex.delai })
    }
    if (e.amorceA !== undefined) {
      // (figée, son compte s'arrête)
      if (fige) e.amorceA += dt
      e.corps = { ...b, vx: 0, vy: 0 }
      if (m.t - e.amorceA >= ex.delai) {
        const touche = enVol && dj <= ex.rayon
        ev.push({ type: 'larveExplose', x: b.x, y: b.y, rayon: ex.rayon, touche })
        if (touche) {
          const degats = I.morsure * I.larve.morsure * faiblesseDe(c, m, e)
          if (m.equipage === undefined || cible!.k === m.equipage.actif) encaisser(c, m, v.x, v.y, degats, ev)
          else m.equipage.pilotes[cible!.k].morsures.push({ x: v.x, y: v.y, degats })
        }
        soufflerLesInsectes(c, m, b.x, b.y, ev, e)
        abattreLEnnemi(c, m, e, ev, true)
      }
      return []
    }
  }
  // LE CLIGNOTEUR (voir `invasion.clignoteur`) : à portée, il annonce son saut ; l'annonce passée, il surgit dans le cercle
  if (e.sorte === 'clignoteur') {
    const K = I.clignoteur.saut
    if (e.clignote === undefined && e.tirA === 0) e.tirA = m.t + K.premier
    if (e.clignote === undefined && !fige && enVol && !abattu && e.fait === 'aggro' && dj <= K.portee && dj >= K.min && m.t >= e.tirA && !m.ennemis.some((o) => o.clignote !== undefined)) {
      const { x, y } = pointDuSaut(c, m, e, v.x + v.vx * K.annonce * K.anticipe, v.y + v.vy * K.annonce * K.anticipe)
      e.clignote = { x, y, depuis: m.t }
      ev.push({ type: 'clignoteurAnnonce', id: e.id, x, y })
    }
    if (e.clignote !== undefined) {
      if (fige) e.clignote.depuis += dt
      e.corps = { ...b, vx: 0, vy: 0 }
      if (m.t - e.clignote.depuis < K.annonce) return []
      // (… REPRIS À L'ARRIVÉE : une roche a pu dériver sur le cercle pendant l'annonce)
      const { x, y } = pointDuSaut(c, m, e, e.clignote.x, e.clignote.y)
      e.clignote = undefined
      e.tirA = m.t + K.recharge
      e.corps = { ...b, x, y, vx: 0, vy: 0 }
      e.mordA = m.t + I.cadenceMorsure
      let touche = false
      for (const q of vaisseauxEnVol(m)) {
        if (Math.hypot(q.v.x - x, q.v.y - y) > K.rayon + c.rayon) continue
        touche = true
        const degats = I.morsure * K.degats * faiblesseDe(c, m, e)
        if (m.equipage === undefined || q.k === m.equipage.actif) encaisser(c, m, q.v.x, q.v.y, degats, ev)
        else m.equipage.pilotes[q.k].morsures.push({ x: q.v.x, y: q.v.y, degats })
      }
      ev.push({ type: 'clignoteurSurgit', id: e.id, x, y, de: { x: b.x, y: b.y }, touche })
      return []
    }
  }
  // (LE LÉVIATHAN est mené tout entier par `menerLeSerpent`)
  if (e.sorte === 'serpent') return []
  // LE COLOSSE ATTAQUE (voir `invasion.colosse.attaques`) : pendant une attaque, c'est elle qui le mène
  // (… ET LE CUIRASSIER, SA CHARGE — voir `invasion.cuirassier.attaques`)
  // (UN MINI-BOSS ESQUIVE LES VAGUES D'ASTÉROÏDES, AVANT TOUT — voir `fuiteDeLAverse`)
  if (e.grand === true && (e.sorte === 'colosse' || e.sorte === 'spectre' || e.sorte === 'citadelle') && !fige) {
    const fuite = fuiteDeLAverse(c, m, b.x, b.y, rayonDe(c, e))
    if (fuite !== null) {
      const k = gabaritDInsecte(c, e).vitesse * I.averse.esquive
      e.corps = voler(c, { ...c.ennemi, poussee: c.ennemi.poussee * k, vitesseMax: c.ennemi.vitesseMax * k }, b, dt, fuite, m.detruits).vaisseau
      return []
    }
  }
  if ((e.sorte === 'colosse' || e.sorte === 'cuirassier') && menerLeColosse(c, m, e, dt, ev, enVol && !abattu, fige, v, cible?.k)) return []
  // (LE SPECTRE, SES RAYONS ET SA TÉLÉPORTATION — voir `invasion.spectre`)
  if (e.sorte === 'spectre' && menerLeSpectre(c, m, e, dt, ev, enVol && !abattu, fige, v, cible?.k)) return []
  // (LA CITADELLE, SON OBUS, SA BORDÉE ET SON SAUT — voir `invasion.citadelle`)
  if (e.sorte === 'citadelle' && menerLaCitadelle(c, m, e, dt, ev, enVol && !abattu, fige, v)) return []
  // (LE FIL DES TISSEURS — voir `invasion.tisseur`)
  if (e.sorte === 'tisseur') menerLeFil(c, m, e, fige, ev)
  let direction: Vecteur
  // (UN ASSAILLANT DE LA DÉFENSE : il va au relais et le mord — voir `invasion.progression.defense`)
  // (… ET LE JOUEUR À SA PORTÉE, IL LE CHASSE — Keko, 30/11 : « si le joueur est à portée d'aggro, le monstre se détache
  // de la balise pour foncer sur lui ; s'il s'éloigne trop, il retourne sur la balise » : à `chasse`, il le prend ; à
  // `lache`, il le lâche — `Ennemi.chasse`)
  const enDefense = e.assaut === true && m.progression?.enCours?.sorte === 'defense' ? m.progression.enCours : null
  if (enDefense !== null) {
    const D_ = I.progression.defense
    if (enVol && !abattu && dj <= D_.chasse) e.chasse = true
    else if (!enVol || abattu || dj > D_.lache) e.chasse = undefined
  }
  const relais = enDefense !== null && e.chasse !== true ? enDefense : null
  if (relais !== null) {
    const rx = relais.x - b.x
    const ry = relais.y - b.y
    const dr = Math.hypot(rx, ry) || 1
    // (… IL NE SE MET PAS DESSUS : il s'arrête à son bord, et en est repoussé s'il y entre — Keko, 30/11)
    const bord = I.progression.defense.rayon + rayonDe(c, e)
    direction = dr < bord + 3 ? { x: 0, y: 0 } : { x: rx / dr, y: ry / dr }
    if (!fige && dr <= I.progression.defense.rayon + rayonDe(c, e) + 2 && m.t >= (e.mordA ?? 0)) {
      e.mordA = m.t + I.cadenceMorsure
      relais.pv -= gabaritDInsecte(c, e).morsure
      ev.push({ type: 'relaisMordu', x: relais.x, y: relais.y })
    }
  } else if (I.sansPortail && abattu) {
    // LE JOUEUR ABATTU, ILS ERRENT (Keko, 21/11 : « à partir du moment où un ennemi réussit à nous tuer, on laisse les
    // ennemis se déplacer un peu au hasard — à plusieurs joueurs, ils iraient vers les autres ; seul, ils déambulent, pour
    // éviter qu'ils se regroupent tous comme des idiots à l'endroit où on va respawn ») : chacun suit son cap, tiré de son
    // identité, qui tourne doucement au fil du temps (deux sinus lents : rien n'est gardé), à `errance` de sa poussée
    // (… EN LIGNE DROITE, EN S'ÉLOIGNANT — Keko, 29/11 : « quand je meurs, les monstres n'arrêtent pas de changer de
    // direction un peu au hasard, on dirait qu'ils font la boussole sur place ; qu'à la mort chacun prenne une direction au
    // hasard, puis qu'ils arrêtent de changer et s'éloignent un peu en ligne droite » : plus de sinus ; chacun s'écarte de
    // l'épave, de biais d'un angle tiré de son identité, une fois pour toutes — loin d'elle, ce cap ne bouge plus)
    e.errance ??= Math.atan2(b.y - v.y, b.x - v.x) + (tire(m.graine, e.id, 61) * 2 - 1) * 0.9
    direction = { x: Math.cos(e.errance) * I.errance, y: Math.sin(e.errance) * I.errance }
    // (UN TIR DÉJÀ VISÉ PART QUAND MÊME, À SON HEURE — Keko, 09/12 : « quand je meurs alors qu'un rayonneur affiche son
    // télégraphe, le télégraphe reste visible durant toute ma mort ; il ne peut pas le maintenir infiniment » : la visée
    // n'avançait que dans la poursuite. Le rayon du rayonneur part dans sa bande figée, SANS DÉGÂTS — l'épave ne prend rien ;
    // un cracheur, lui, ravale son crachat : rien ne vole vers l'endroit où l'on reviendra)
    if (e.viseA !== undefined) {
      if (fige) e.viseA += dt
      else if (m.t >= e.viseA) {
        const tr = tirDuCracheur(c, e)
        e.viseA = undefined
        e.tirA = m.t + (tr?.cadence ?? 0)
        if (e.sorte === 'rayonneur') {
          const r0 = rayonDe(c, e)
          const d = e.rayonVise ?? { dx: Math.cos(b.cap), dy: Math.sin(b.cap) }
          ev.push({ type: 'rayonTire', id: e.id, x: b.x + Math.cos(b.cap) * r0, y: b.y + Math.sin(b.cap) * r0, dx: d.dx, dy: d.dy, longueur: I.rayonneur.tir.longueur })
        }
        e.rayonVise = undefined
      }
    }
  } else if (e.fait === 'aggro') {
    e.errance = undefined
    direction = { x: (v.x - b.x) / dj, y: (v.y - b.y) / dj }
    // (LE CRACHEUR : à portée, il tient sa place, vise, crache — voir `invasion.cracheur`)
    const tr = tirDuCracheur(c, e)
    if (tr !== undefined && enVol) {
      const ry = e.sorte === 'rayonneur' ? I.rayonneur.tir : undefined
      // (LE RAYONNEUR : sa bande suit le vaisseau, sauf ses `verrou` dernières secondes — voir `invasion.rayonneur`)
      if (ry !== undefined && e.viseA !== undefined && !fige && m.t < e.viseA - ry.verrou) {
        const reste = (e.viseA - m.t) * ry.anticipe
        const px = v.x + v.vx * reste - b.x
        const py = v.y + v.vy * reste - b.y
        const d = Math.hypot(px, py) || 1
        e.rayonVise = { dx: px / d, dy: py / d }
      }
      if (e.viseA !== undefined) {
        if (fige) e.viseA += dt
        else if (m.t >= e.viseA) {
          e.viseA = undefined
          e.tirA = m.t + tr.cadence
          const r0 = rayonDe(c, e)
          const x0 = b.x + Math.cos(b.cap) * r0
          const y0 = b.y + Math.sin(b.cap) * r0
          // (LE RAYON PART, INSTANTANÉ, DANS SA BANDE : le vaisseau dedans encaisse)
          if (ry !== undefined) {
            const d = e.rayonVise ?? { dx: Math.cos(b.cap), dy: Math.sin(b.cap) }
            e.rayonVise = undefined
            const px = v.x - x0
            const py = v.y - y0
            const s = px * d.dx + py * d.dy
            if (s >= -c.rayon && s <= ry.longueur + c.rayon && Math.abs(px * d.dy - py * d.dx) <= ry.largeur / 2 + c.rayon) {
              const degats = I.morsure * ry.degats * faiblesseDe(c, m, e)
              if (m.equipage === undefined || cible!.k === m.equipage.actif) encaisser(c, m, v.x, v.y, degats, ev)
              else m.equipage.pilotes[cible!.k].morsures.push({ x: v.x, y: v.y, degats })
            }
            ev.push({ type: 'rayonTire', id: e.id, x: x0, y: y0, dx: d.dx, dy: d.dy, longueur: ry.longueur })
          } else {
          // (en éventail : `n` crachats, celui du milieu sur le vaisseau — voir `invasion.cracheurLourd`)
          const a0 = Math.atan2(v.y - y0, v.x - x0)
          // (LE MORTIER : une seule grosse bombe, qui éclatera là où était le vaisseau — voir `invasion.mortier`)
          const mo = e.sorte === 'mortier' ? c.invasion.mortier.tir : undefined
          if (mo !== undefined) {
            const ec = mo.eclat
            m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(a0) * mo.vitesse, vy: Math.sin(a0) * mo.vitesse, vie: mo.vie, degats: I.morsure * mo.degats * faiblesseDe(c, m, e), arme: 'bombe', gros: mo.gros, eclat: { pres: ec.pres, n: ec.n, vitesse: ec.vitesse, vie: ec.vie, degats: I.morsure * ec.degats * faiblesseDe(c, m, e) } })
          } else
          for (let q = 0; q < tr.eventail.n; q++) {
            const a = a0 + (q - (tr.eventail.n - 1) / 2) * tr.eventail.ecart
            m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(a) * tr.vitesse, vy: Math.sin(a) * tr.vitesse, vie: tr.vie, degats: I.morsure * tr.degats * faiblesseDe(c, m, e), arme: 'crachat' })
          }
          ev.push({ type: 'cracheurCrache', id: e.id, x: x0, y: y0 })
          }
        }
      } else if (!fige && leurre === null && dj <= tr.portee && m.t >= e.tirA && (ry === undefined || Math.abs(ecartDAngle(b.cap, Math.atan2(v.y - b.y, v.x - b.x))) < 0.3)) {
        // (le rayonneur n'ouvre sa bande qu'une fois tourné vers le vaisseau — il pivote, voir plus bas)
        e.viseA = m.t + tr.charge
        if (ry !== undefined) e.rayonVise = { dx: (v.x - b.x) / dj, dy: (v.y - b.y) / dj }
        ev.push({ type: 'cracheurVise', id: e.id, x: b.x, y: b.y })
      }
      // (il tient sa place : il glisse vers le vaisseau jusqu'à sa portée, recule en deçà de sa garde, ne bouge pas en visant)
      if (e.viseA !== undefined) direction = { x: direction.x * 0.02, y: direction.y * 0.02 }
      else if (dj < tr.garde) direction = { x: -direction.x * 0.6, y: -direction.y * 0.6 }
      else if (dj <= tr.portee) direction = { x: direction.x * 0.15, y: direction.y * 0.15 }
    }
    // (LE COLOSSE tient sa place à sa garde, entre deux attaques — voir `invasion.colosse.attaques`)
    if (e.sorte === 'colosse' && dj < I.colosse.attaques.garde) direction = { x: direction.x * 0.1, y: direction.y * 0.1 }
    if (e.sorte === 'spectre' && dj < I.spectre.attaques.garde) direction = { x: -direction.x * 0.3, y: -direction.y * 0.3 }
    if (e.sorte === 'citadelle' && dj < I.citadelle.attaques.garde) direction = { x: -direction.x * 0.3, y: -direction.y * 0.3 }
    // (LE GARDIEN se tient en retrait, derrière les siens — voir `invasion.gardien`)
    if (e.sorte === 'gardien') direction = dj < I.gardien.garde ? { x: -direction.x * 0.5, y: -direction.y * 0.5 } : dj < I.gardien.garde + 40 ? { x: direction.x * 0.1, y: direction.y * 0.1 } : direction
    // (LES TISSEURS : côte à côte, chacun de son côté, à `fil.ecart` l'un de l'autre, le fil en travers de la route du
    // vaisseau — ils visent les deux points de part et d'autre de lui ; leur fil le balaie — voir `invasion.tisseur`)
    const jumeau = e.sorte === 'tisseur' ? jumeauDuTisseur(m, e) : null
    if (jumeau !== null) {
      const mx = (b.x + jumeau.corps.x) / 2
      const my = (b.y + jumeau.corps.y) / 2
      const dm = Math.hypot(v.x - mx, v.y - my) || 1
      const ux = (v.x - mx) / dm
      const uy = (v.y - my) / dm
      // (chacun garde son côté : ils ne se croisent pas)
      const pr = ux * (b.y - my) - uy * (b.x - mx)
      const cote = Math.abs(pr) > 1 ? Math.sign(pr) : e.id < jumeau.id ? 1 : -1
      const tx = v.x - uy * cote * (I.tisseur.fil.ecart / 2) - b.x
      const ty = v.y + ux * cote * (I.tisseur.fil.ecart / 2) - b.y
      const dc = Math.hypot(tx, ty) || 1
      const k = Math.min(1, dc / 20)
      direction = { x: (tx / dc) * k, y: (ty / dc) * k }
    }
    // (ATTIRÉ PAR UN LEURRE, IL FONCE SUR LUI — voir `ConfigVaisseau.leurre`)
    if (leurre !== null) {
      const dl = Math.hypot(leurre.x - b.x, leurre.y - b.y) || 1
      direction = { x: (leurre.x - b.x) / dl, y: (leurre.y - b.y) / dl }
    }
    // (la larve explosive ne mord pas : elle explose — voir plus haut)
    if (enVol && !fige && e.sorte !== 'larve' && dj <= c.rayon + rayonDe(c, e) + 2 && m.t >= (e.mordA ?? 0)) {
      e.mordA = m.t + I.cadenceMorsure
      // (un autre pilote que celui dont c'est le tour : sa morsure l'attend, il l'encaissera à son tour)
      // (« AFFAIBLISSEMENT » : rongé, il mord moins fort — voir `faiblesseDe`)
      const degats = I.morsure * gabaritDInsecte(c, e).morsure * faiblesseDe(c, m, e)
      if (m.equipage === undefined || cible!.k === m.equipage.actif) encaisser(c, m, v.x, v.y, degats, ev)
      else m.equipage.pilotes[cible!.k].morsures.push({ x: v.x, y: v.y, degats })
    }
  } else direction = { x: -b.x / dp, y: -b.y / dp }
  // (IL ÉVITE LES ROCHES QUI DÉRIVENT : à moins de `eviteRoche` de leur bord, il s'en écarte d'autant plus qu'il en est près)
  if (I.sansPortail) {
    let ex = 0
    let ey = 0
    for (const r of m.ennemis) {
      if (r.asteroide === undefined) continue
      const dx = b.x - r.corps.x
      const dy = b.y - r.corps.y
      const d = Math.hypot(dx, dy) || 0.001
      const marge = d - r.asteroide.rayon - rayonDe(c, e)
      if (marge >= I.eviteRoche) continue
      const k = 2.5 * (1 - Math.max(0, marge) / I.eviteRoche)
      // (il s'en écarte ET LA CONTOURNE : une poussée de côté, du côté où il allait — pile en face, selon son identité ;
      // sans elle, un insecte aligné sur la roche et le vaisseau butait dessus)
      const nx = dx / d
      const ny = dy / d
      const vers = -ny * direction.x + nx * direction.y
      const cote = Math.abs(vers) > 0.05 ? Math.sign(vers) : e.id % 2 === 0 ? 1 : -1
      ex += (nx * 0.6 - ny * cote) * k
      ey += (ny * 0.6 + nx * cote) * k
    }
    if (ex !== 0 || ey !== 0) {
      const sx = direction.x + ex
      const sy = direction.y + ey
      const n = Math.hypot(sx, sy) || 1
      direction = { x: sx / n, y: sy / n }
    }
  }
  // (IL ÉVITE LA TEMPÊTE — voir `eviteTempete` : repoussé vers le centre, d'autant plus fort qu'il en est près, plus fort que
  // sa chasse au bord même)
  // (EN CHASSE, IL VA JUSQU'AU BORD — Keko, 22/11 : « si je longe le vortex, les ennemis ne me touchent jamais » : repoussé
  // dès `eviteTempete` du bord, il s'arrêtait à soixante de lui, et un vaisseau qui le longeait était hors d'atteinte. Il
  // perd seulement, sur `approcheDuBord`, la part de sa course qui va vers la tempête, et n'est repoussé qu'au bord même)
  const chasse = e.fait === 'aggro' && !(I.sansPortail && abattu)
  if (c.arene.active && chasse) {
    const dc = Math.hypot(b.x, b.y) || 1
    const bord = c.arene.rayon - rayonDe(c, e)
    const ux = b.x / dc
    const uy = b.y / dc
    const sort = direction.x * ux + direction.y * uy
    const u = (dc - (bord - I.approcheDuBord)) / I.approcheDuBord
    if (u > 0) {
      const r = (sort > 0 ? sort * Math.min(1, u) : 0) + (dc > bord ? 3 * Math.min(1.5, (dc - bord) / I.approcheDuBord) : 0)
      const sx = direction.x - ux * r
      const sy = direction.y - uy * r
      const n = Math.hypot(sx, sy) || 1
      direction = { x: sx / n, y: sy / n }
    }
  } else if (c.arene.active) {
    const dc = Math.hypot(b.x, b.y) || 1
    const seuil = c.arene.rayon - I.eviteTempete
    if (dc > seuil) {
      // (SA COURSE Y EST RENVOYÉE, pas contrée — Keko, 22/11 : « quand je meurs, les ennemis tournent parfois sur place dans
      // une rotation bizarre par à-coups » : repoussé d'une force qui grandissait vers le bord, l'insecte qui errait vers la
      // tempête s'arrêtait là où elle égalait sa course, et ce qui restait de leur somme, presque rien, basculait d'un côté à
      // l'autre — douze demi-tours en huit secondes, en bande le long du bord. Désormais la part de sa course qui va vers la
      // tempête se renverse, d'autant plus qu'il en est près : il glisse et repart vers le milieu, sans jamais s'arrêter ;
      // DANS la tempête, il en est chassé comme avant)
      const w = (dc - seuil) / I.eviteTempete
      const ux = b.x / dc
      const uy = b.y / dc
      const sort = direction.x * ux + direction.y * uy
      // (de rien au seuil — sinon il cassait sa course en y entrant — à tout renversée au bord)
      const r = Math.max(0, sort) * 2 * Math.min(1, w) + (w > 1 ? 3 * Math.min(1.5, w - 1) : 0)
      const sx = direction.x - ux * r
      const sy = direction.y - uy * r
      const n = Math.max(1, Math.hypot(sx, sy))
      direction = { x: sx / n, y: sy / n }
    }
  }
  // (FIGÉ, il reste où il est — voir `Ennemi.figeA`)
  if (fige) {
    e.corps = { ...b, vx: 0, vy: 0 }
    return []
  }
  // (GELÉ, il avance à une part de sa vitesse : son moteur et sa pointe baissent d'autant, et il est freiné tout de suite)
  const gele = (e.geleA ?? -1) > m.t
  // (UN CORNU, UN CUIRASSIER vont moins vite — voir `invasion.cornu`)
  const k = (gele ? (e.ralenti ?? 1) : 1) * gabaritDInsecte(c, e).vitesse
  e.corps = voler(c, k !== 1 ? { ...c.ennemi, poussee: c.ennemi.poussee * k, vitesseMax: c.ennemi.vitesseMax * k } : c.ennemi, b, dt, direction, m.detruits).vaisseau
  // (L'ASSAILLANT NE SE MET PAS SUR LE DISPOSITIF — Keko, 30/11 : « les monstres ne peuvent pas se mettre dessus ; ils se
  // collent autour » : passé son bord, il y est ramené, sa vitesse vers lui annulée)
  if (relais !== null) {
    const bord = I.progression.defense.rayon + rayonDe(c, e)
    const qx = e.corps.x - relais.x
    const qy = e.corps.y - relais.y
    const dq = Math.hypot(qx, qy) || 1
    if (dq < bord) {
      const ux = qx / dq
      const uy = qy / dq
      const vn = Math.min(0, e.corps.vx * ux + e.corps.vy * uy)
      e.corps = { ...e.corps, x: relais.x + ux * bord, y: relais.y + uy * bord, vx: e.corps.vx - ux * vn, vy: e.corps.vy - uy * vn }
    }
  }
  // (LE CRACHEUR À PORTÉE FREINE : le vide ne freine presque pas, et sans cela il filait sur le vaisseau — et il fait face
  // à sa cible pour viser)
  const trc = tirDuCracheur(c, e)
  if (trc !== undefined && e.fait === 'aggro' && Math.hypot(v.x - e.corps.x, v.y - e.corps.y) <= trc.portee) {
    const f = Math.exp(-4 * dt)
    // (le rayonneur fait face à sa bande — figée, elle ne suit plus le vaisseau)
    // (… ET IL PIVOTE, IL NE TOURNE PAS D'UN COUP — Keko, 29/11 : « l'ennemi tourne d'un seul coup et lance son télégraphe ;
    // la rotation instantanée est bizarre » : son cap va vers sa cible à `PIVOT_DES_TIREURS` radians par seconde au plus)
    const vers = e.rayonVise !== undefined ? Math.atan2(e.rayonVise.dy, e.rayonVise.dx) : Math.atan2(v.y - e.corps.y, v.x - e.corps.x)
    // (depuis son cap d'AVANT le vol : à portée, il recule ou glisse sans que sa course lui tourne le nez)
    const ec = ecartDAngle(b.cap, vers)
    e.corps = { ...e.corps, vx: e.corps.vx * f, vy: e.corps.vy * f, cap: b.cap + Math.sign(ec) * Math.min(Math.abs(ec), PIVOT_DES_TIREURS * dt) }
  }
  const vit = Math.hypot(e.corps.vx, e.corps.vy)
  if (gele && vit > c.ennemi.vitesseMax * k) e.corps = { ...e.corps, vx: (e.corps.vx * c.ennemi.vitesseMax * k) / vit, vy: (e.corps.vy * c.ennemi.vitesseMax * k) / vit }
  // (… ET N'Y ENTRE PAS : son élan l'y aurait porté ; au bord, il est retenu, sa vitesse vers la tempête perdue — il glisse
  // le long d'elle)
  if (c.arene.active && chasse) {
    const dc = Math.hypot(e.corps.x, e.corps.y) || 1
    const bord = c.arene.rayon - rayonDe(c, e)
    // (seulement s'il était en deçà : un insecte que la tempête tient déjà — projeté par un coup — en est repoussé, plus haut)
    if (dc > bord && Math.hypot(b.x, b.y) <= bord + 0.5) {
      const ux = e.corps.x / dc
      const uy = e.corps.y / dc
      const sort = Math.max(0, e.corps.vx * ux + e.corps.vy * uy)
      e.corps = { ...e.corps, x: ux * bord, y: uy * bord, vx: e.corps.vx - ux * sort, vy: e.corps.vy - uy * sort }
    }
  }
  return []
}

/**
 * LES ATTAQUES DU COLOSSE (voir `invasion.colosse.attaques`) : rend vrai tant qu'une attaque le mène (il ne se conduit pas
 * lui-même). `vise` : le vaisseau qu'il chasse est en vol ; `k` : son pilote, à plusieurs.
 */
/**
 * LE GIVRE RALENTIT AUSSI LE RYTHME DES ATTAQUES (Keko, 30/11 : « il faut qu'il ralentisse la vitesse de déplacement des
 * ennemis, mais aussi leur rythme d'attaque ; les monstres qui chargent ou qui tirent sont ralentis au niveau du temps de
 * recharge de leur attaque ») : sous givre, ses minuteurs d'attaque n'avancent qu'à sa part de vitesse — la recharge et la
 * visée du cracheur, du cracheur lourd, du mortier, du rayonneur ; la pause, le télégraphe, la course et le repos de la
 * charge du cuirassier — : on les repousse du reste, à chaque pas. PAS LA LARVE (« elle déclenche son attaque en fonction
 * de la position du joueur »), PAS UN GRAND (le givre remplit sa jauge, `geler` le laisse à 1). Rend la part, 1 sans givre.
 */
function givreDesAttaques(m: Monde, e: Ennemi): number {
  // (… LA LARVE AUSSI, son amorce — Keko, 01/12)
  if (e.grand === true || (e.geleA ?? -1) <= m.t) return 1
  return Math.max(0, Math.min(1, e.ralenti ?? 1))
}
/** Ce qu'une charge enlève à une roche sur sa course, en part de sa vie entière (voir la charge de `menerLeColosse`). */
export const PART_DES_ROCHES_A_LA_CHARGE = 0.5
/** LE COLOSSE EN L'AIR, dans son bond (voir `colosse.attaques.bond`) : il ne mord ni ne heurte. */
export const enLAir = (e: Ennemi): boolean => e.attaque?.sorte === 'bond' && e.attaque.phase === 'agit'
/**
 * OÙ SURGIT UN CLIGNOTEUR (voir `invasion.clignoteur` ; Keko, 14/12 : « s'il se téléporte et qu'un autre ennemi ou un
 * astéroïde se place sur sa zone, ça va pas buger ? ») : dans l'arène, jamais dans la tempête ; HORS DE TOUTE ROCHE — posé
 * sur une, il en sort par le bord le plus proche. Sur un autre ennemi, rien à faire : ils s'écartent l'un de l'autre comme
 * toujours (`ecarterLesInsectes`).
 */
function pointDuSaut(c: ConfigVaisseau, m: Monde, e: Ennemi, x0: number, y0: number): Vecteur {
  const r = rayonDe(c, e)
  let { x, y } = dansLArenePour(c, x0, y0, r + c.invasion.clignoteur.saut.rayon)
  for (let tour = 0; tour < 3; tour++) {
    let dedans = false
    for (const o of m.ennemis) {
      if (o.asteroide === undefined) continue
      const dx = x - o.corps.x
      const dy = y - o.corps.y
      const d = Math.hypot(dx, dy)
      const min = o.asteroide.rayon + r + 1
      if (d >= min) continue
      dedans = true
      const a = d > 0.001 ? Math.atan2(dy, dx) : tire(m.graine, e.id, 74) * Math.PI * 2
      x = o.corps.x + Math.cos(a) * min
      y = o.corps.y + Math.sin(a) * min
    }
    if (!dedans) break
  }
  return { x, y }
}
/** Un point ramené dans l'arène, à `marge` de la tempête (le cercle du bond). */
function dansLArenePour(c: ConfigVaisseau, x: number, y: number, marge: number): Vecteur {
  const d = Math.hypot(x, y)
  const max = c.arene.rayon - marge
  return !c.arene.active || d <= max || d === 0 ? { x, y } : { x: (x / d) * max, y: (y / d) * max }
}
function menerLeColosse(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number, ev: Evenement[], vise: boolean, fige: boolean, v: Vaisseau, k?: number): boolean {
  const I = c.invasion
  // (le cuirassier : la charge seule, voir `invasion.cuirassier.attaques`)
  const A = e.sorte === 'cuirassier' ? I.cuirassier.attaques : I.colosse.attaques
  const b = e.corps
  // (étourdi, figé : l'attaque en cours est perdue — UN GRAND ; LE CUIRASSIER PRIS DANS LA GLACE, LUI, LA GARDE EN SUSPENS —
  // Keko, 01/12 : « tout est gelé, et il reprend à la fin de sa congélation »)
  if (fige && e.grand !== true) {
    if (e.attaque !== undefined) e.attaque.depuis += dt
    else if (e.attaqueA !== undefined && m.t < e.attaqueA) e.attaqueA += dt
    return false
  }
  if (fige) {
    if (e.attaque !== undefined) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
    return false
  }
  const frapper = (degats: number): void => {
    const f = faiblesseDe(c, m, e)
    if (m.equipage === undefined || k === undefined || k === m.equipage.actif) encaisser(c, m, v.x, v.y, I.morsure * degats * f, ev)
    else m.equipage.pilotes[k].morsures.push({ x: v.x, y: v.y, degats: I.morsure * degats * f })
  }
  const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
  e.attaqueA ??= m.t + A.premiere
  if (e.attaque === undefined) {
    const AC = I.colosse.attaques
    // (LA SUPER CHARGE, LOIN DU VAISSEAU — voir `colosse.attaques.ruee` ; le colosse seul, sa recharge passée ; à plusieurs,
    // LE PLUS LOIN des vaisseaux en vol)
    const pret = e.sorte === 'colosse' && m.t >= (e.mouvementA ?? 0)
    const auLoin = pret ? plusLoinDe(m, b) : null
    const loin = pret && (auLoin?.d ?? dj) > AC.ruee.loin
    // (… SANS ATTENDRE SON HEURE : loin, il part tout de suite — comme le spectre se téléporte)
    if (!vise || (m.t < e.attaqueA && !loin)) return false
    // (… PAS PENDANT UNE TEMPÊTE D'ASTÉROÏDES : il l'esquive — voir `fuiteDeLAverse` —, et ses courses la traverseraient)
    if (e.sorte === 'colosse' && (m.averses ?? []).length > 0) return false
    // (LE CYCLE DU COLOSSE — voir `colosse.attaques` : l'onde de près, la charge plus loin, chacune à sa recharge ; sinon il
    // poursuit le vaisseau ; le cuirassier, la charge seule, à `vue`)
    const sorte: 'charge' | 'onde' | 'ruee' | null =
      e.sorte !== 'colosse' ? (dj <= A.vue ? 'charge' : null)
      : loin ? 'ruee'
      : dj <= AC.onde.portee ? (m.t >= (e.ondeA ?? 0) ? 'onde' : null)
      : dj <= A.vue && m.t >= (e.chargeA ?? 0) ? 'charge' : null
    if (sorte === null) return false
    const n = e.coups ?? 0
    e.coups = n + 1
    if (e.sorte === 'colosse' && sorte === 'charge') e.chargeA = m.t + AC.charge.recharge
    if (sorte === 'onde') e.ondeA = m.t + AC.onde.recharge
    e.attaque = { sorte, phase: 'prepare', depuis: m.t, dx: (v.x - b.x) / dj, dy: (v.y - b.y) / dj, x0: b.x, y0: b.y, touche: false, vagues: 0 }
    if (sorte === 'ruee') {
      // (son point : près du vaisseau visé, de son côté, jamais dessus — le couloir s'arrête avant lui)
      const R = AC.ruee
      e.mouvementA = m.t + R.recharge
      let vers: Vecteur = v
      if (auLoin !== null && m.equipage !== undefined) (e.focus = auLoin.k), (vers = auLoin.v)
      const a = Math.atan2(b.y - vers.y, b.x - vers.x) + (tire(m.graine, e.id, 310 + n) * 2 - 1) * R.angle
      const d = R.pres + tire(m.graine, e.id, 410 + n) * (R.ecart - R.pres)
      const pt = dansLArenePour(c, vers.x + Math.cos(a) * d, vers.y + Math.sin(a) * d, rayonDe(c, e))
      const L = Math.hypot(pt.x - b.x, pt.y - b.y) || 1
      e.attaque = { ...e.attaque, dx: (pt.x - b.x) / L, dy: (pt.y - b.y) / L, longueur: L, prep: R.prepare, cible: pt, percutes: [] }
    }
    ev.push({ type: 'colossePrepare', id: e.id, sorte, x: b.x, y: b.y })
  }
  const at = e.attaque
  const age = m.t - at.depuis
  if (at.phase === 'prepare') {
    // (LA CHARGE VISE : tant qu'elle n'est pas figée, son couloir suit le vaisseau, là où il sera à son arrivée)
    const ch = A.charge
    const prep = at.sorte === 'charge' || at.sorte === 'ruee' ? (at.prep ?? ch.prepare) : at.sorte === 'bond' ? I.colosse.attaques.bond.prepare : I.colosse.attaques.onde.prepare
    // (LE BOND VISE : son cercle suit le vaisseau, dans l'arène)
    if (at.sorte === 'bond' && vise) at.cible = dansLArenePour(c, v.x, v.y, rayonDe(c, e))
    if (at.sorte === 'charge' && age < prep - ch.verrou && vise) {
      const t0 = dj / ch.vitesse
      const px = v.x + v.vx * t0 - b.x
      const py = v.y + v.vy * t0 - b.y
      const d = Math.hypot(px, py) || 1
      at.dx = px / d
      at.dy = py / d
      at.longueur = Math.max(ch.longueur, Math.min(ch.longueurMax, d + ch.depasse))
    }
    // (immobile, tourné vers son couloir — ou vers le vaisseau)
    e.corps = { ...b, vx: 0, vy: 0, cap: at.sorte === 'charge' || at.sorte === 'ruee' ? Math.atan2(at.dy, at.dx) : Math.atan2(v.y - b.y, v.x - b.x) }
    if (age < prep) return true
    at.phase = 'agit'
    at.depuis = m.t
    at.x0 = b.x
    at.y0 = b.y
    if (at.sorte === 'charge' || at.sorte === 'ruee') ev.push({ type: 'colosseCharge', id: e.id, x: b.x, y: b.y })
    if (at.sorte === 'bond') ev.push({ type: 'colosseBondit', id: e.id, x: b.x, y: b.y })
    return true
  }
  if (at.phase === 'agit' && at.sorte === 'bond') {
    // (IL PLANE jusqu'au cercle, au-dessus de tout — ni morsure ni heurt, voir `enLAir` —, et retombe)
    const bd = I.colosse.attaques.bond
    const u = Math.min(1, age / bd.vol)
    const lisse = u * u * (3 - 2 * u)
    const cib = at.cible ?? { x: at.x0, y: at.y0 }
    e.corps = { ...b, x: at.x0 + (cib.x - at.x0) * lisse, y: at.y0 + (cib.y - at.y0) * lisse, vx: 0, vy: 0, cap: Math.atan2(cib.y - at.y0, cib.x - at.x0) }
    if (u < 1) return true
    const touche = vise && Math.hypot(v.x - cib.x, v.y - cib.y) <= bd.rayon + c.rayon
    if (touche) frapper(bd.degats)
    // (les roches dessous, comme sa charge — voir `PART_DES_ROCHES_A_LA_CHARGE`)
    for (const o of [...m.ennemis]) {
      if (o.asteroide === undefined || o.pv <= 0 || Math.hypot(o.corps.x - cib.x, o.corps.y - cib.y) > bd.rayon + o.asteroide.rayon) continue
      o.horsArmeA = m.t
      o.pv -= o.asteroide.pvMax * (o.asteroide.solidite ?? 1) * PART_DES_ROCHES_A_LA_CHARGE
      ev.push({ type: 'ennemiTouche', id: o.id, x: o.corps.x, y: o.corps.y, critique: false })
      if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
    }
    ev.push({ type: 'colosseAtterrit', id: e.id, x: cib.x, y: cib.y, rayon: bd.rayon, touche })
    ;(at.phase = 'repos'), (at.depuis = m.t)
    return true
  }
  if (at.phase === 'agit' && at.sorte === 'onde') {
    // (L'ONDE : tout vaisseau dans son rayon, et les roches — voir `colosse.attaques.onde`)
    const O = I.colosse.attaques.onde
    e.corps = { ...b, vx: 0, vy: 0 }
    let touche = false
    for (const q of vaisseauxEnVol(m)) {
      if (Math.hypot(q.v.x - b.x, q.v.y - b.y) > O.rayon + c.rayon) continue
      touche = true
      blesserLePilote(c, m, q.k, q.v.x, q.v.y, I.morsure * O.degats * faiblesseDe(c, m, e), ev)
    }
    for (const o of [...m.ennemis]) {
      if (o.asteroide === undefined || o.pv <= 0 || Math.hypot(o.corps.x - b.x, o.corps.y - b.y) > O.rayon + o.asteroide.rayon) continue
      o.horsArmeA = m.t
      o.pv -= o.asteroide.pvMax * (o.asteroide.solidite ?? 1) * PART_DES_ROCHES_A_LA_CHARGE
      ev.push({ type: 'ennemiTouche', id: o.id, x: o.corps.x, y: o.corps.y, critique: false })
      if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
    }
    ev.push({ type: 'colosseOnde', id: e.id, x: b.x, y: b.y, rayon: O.rayon, touche })
    ;(at.phase = 'repos'), (at.depuis = m.t)
    return true
  }
  if (at.phase === 'agit' && (at.sorte === 'charge' || at.sorte === 'ruee')) {
    // (il file dans son couloir ; le vaisseau qu'il percute encaisse, une fois ; au bout, ou au bord de la tempête, il s'arrête)
    const ch = A.charge
    const ruee = at.sorte === 'ruee' ? I.colosse.attaques.ruee : null
    // (sous givre, sa course aussi ralentit — voir `givreDesAttaques`)
    const vit = (ruee?.vitesse ?? ch.vitesse) * givreDesAttaques(m, e)
    const pas = vit * dt
    e.corps = { ...b, x: b.x + at.dx * pas, y: b.y + at.dy * pas, vx: at.dx * vit, vy: at.dy * vit, cap: Math.atan2(at.dy, at.dx) }
    // (… dans toute la largeur de son couloir — voir `charge.couloir`)
    if (ruee === null && !at.touche && vise && Math.hypot(v.x - e.corps.x, v.y - e.corps.y) <= rayonDe(c, e) * ch.couloir + c.rayon) (at.touche = true), frapper(ch.degats)
    // (LA SUPER CHARGE percute CHAQUE vaisseau sur sa course, une fois — voir `colosse.attaques.ruee`)
    if (ruee !== null)
      for (const q of vaisseauxEnVol(m)) {
        if ((at.percutes ?? []).includes(q.k) || Math.hypot(q.v.x - e.corps.x, q.v.y - e.corps.y) > rayonDe(c, e) + c.rayon) continue
        ;(at.percutes ??= []).push(q.k)
        blesserLePilote(c, m, q.k, q.v.x, q.v.y, I.morsure * ruee.degats * faiblesseDe(c, m, e), ev)
      }
    // (LES ROCHES SUR SA COURSE ÉCLATENT)
    // (… PLUS D'UN COUP — Keko, 07/12 : « parfois il y a des astéroïdes énormes, détruits en un coup par ces monstres ;
    // qu'ils leur infligent de gros dégâts, mais sans one-shot un astéroïde gigantesque » : chaque course frappe une roche
    // une fois, de `PART_DES_ROCHES_A_LA_CHARGE` de sa vie entière ; il en faut deux pour en briser une)
    for (const o of [...m.ennemis]) {
      if (o.asteroide === undefined || o.pv <= 0 || (at.roches ?? []).includes(o.id) || Math.hypot(o.corps.x - e.corps.x, o.corps.y - e.corps.y) > rayonDe(c, e) + o.asteroide.rayon) continue
      ;(at.roches ??= []).push(o.id)
      o.horsArmeA = m.t
      o.pv -= o.asteroide.pvMax * (o.asteroide.solidite ?? 1) * PART_DES_ROCHES_A_LA_CHARGE
      ev.push({ type: 'ennemiTouche', id: o.id, x: o.corps.x, y: o.corps.y, critique: false })
      if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
    }
    const auBord = c.arene.active && Math.hypot(e.corps.x, e.corps.y) > c.arene.rayon - rayonDe(c, e)
    if (Math.hypot(e.corps.x - at.x0, e.corps.y - at.y0) >= (at.longueur ?? ch.longueur) || auBord) {
      e.corps = { ...e.corps, vx: 0, vy: 0 }
      // (ELLE ENCHAÎNE : une course de plus, retélégraphiée de là où il est arrivé — pas la super charge)
      if (ruee === null && at.vagues + 1 < ch.enchaine && !auBord) {
        at.vagues += 1
        at.phase = 'prepare'
        at.depuis = m.t
        at.prep = ch.prepareSuite
        at.touche = false
        at.roches = []
        ev.push({ type: 'colossePrepare', id: e.id, sorte: 'charge', x: e.corps.x, y: e.corps.y })
      } else (at.phase = 'repos'), (at.depuis = m.t)
    }
    return true
  }
  // (le repos : immobile, puis la pause avant la suivante)
  e.corps = { ...b, vx: 0, vy: 0 }
  if (age >= A.repos) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
  return true
}
/**
 * OÙ EST UNE ROCHE D'UNE TEMPÊTE À L'INSTANT `t` (voir `invasion.averse`) : `null` tant qu'elle n'est pas partie, ou une
 * fois la droite parcourue — partie du bord de l'arène un peu en arrière (son rayon), à `vitesse`, à `decale` de la droite.
 */
export function rocheDeLAverse(c: ConfigVaisseau, a: Averse, k: number, t: number): Vecteur | null {
  const A = c.invasion.averse
  const r = a.roches[k]
  if (r.brisee === true) return null
  const s = (t - a.nee - A.telegraphe - r.retard) * A.vitesse - r.rayon * 2
  if (t - a.nee - A.telegraphe - r.retard < 0 || s > a.longueur + r.rayon * 2) return null
  return { x: a.x0 + a.dx * s - a.dy * r.decale, y: a.y0 + a.dy * s + a.dx * r.decale }
}
/**
 * LE MINI-BOSS SORT D'UNE VAGUE D'ASTÉROÏDES (Keko, 02/12 : « il s'est encore fait éclater d'un coup, il a pris une vague ;
 * ne pas l'empêcher de subir les dégâts des astéroïdes, mais lui donner la capacité de les éviter en se déplaçant ; en
 * priorité, il doit toujours essayer de sortir d'une zone d'astéroïdes ») : dans la bande d'une vague — du télégraphe au
 * passage de sa dernière roche, `marge` en plus —, la direction qui l'en sort par le bord le plus proche ; sinon `null`.
 */
export function fuiteDeLAverse(c: ConfigVaisseau, m: Monde, x: number, y: number, marge: number): Vecteur | null {
  const A = c.invasion.averse
  for (const a of m.averses ?? []) {
    const rx = x - a.x0
    const ry = y - a.y0
    const s = rx * a.dx + ry * a.dy
    const travers = -rx * a.dy + ry * a.dx
    if (Math.abs(travers) >= a.demi + marge + A.ecart) continue
    // (une roche encore à venir à sa hauteur : pas brisée, pas encore passée)
    const aVenir = a.roches.some((r) => r.brisee !== true && (m.t - a.nee - A.telegraphe - r.retard) * A.vitesse - r.rayon * 2 < s + r.rayon + marge)
    if (!aVenir) continue
    const cote = travers === 0 ? 1 : Math.sign(travers)
    return { x: -a.dy * cote, y: a.dx * cote }
  }
  return null
}
/** LES TEMPÊTES D'ASTÉROÏDES (voir `invasion.averse`) : la suivante annoncée à son heure ; les roches lancées frappent le vaisseau qu'elles touchent. */
function menerLesAverses(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const A = c.invasion.averse
  // (… ABATTU, ELLE FINIT SA COURSE — Keko, 02/12 : « je suis mort durant une vague d'astéroïdes ; les astéroïdes
  // continuent à tourner sur eux-mêmes mais restent sur place au lieu de finir leur vague » : hors du vol, aucune ne naît
  // et elles ne frappent plus le vaisseau, mais celles qui passent vont au bout de leur droite)
  if (!c.invasion.active || !c.invasion.sansPortail) return
  const enVol = m.phase === 'vol'
  m.averses ??= []
  m.prochaineAverseA ??= A.premiere
  const v = m.vaisseau
  // (PAS DE VAGUE PENDANT UN ÉVÉNEMENT NI CONTRE UN GRAND — Keko, 02/12 : « empêcher les vagues d'astéroïdes de se produire
  // pendant les combats de mini-boss, boss, ou pendant les événements, ce serait plus simple » : tant qu'un événement est en
  // cours — mini-boss et boss compris — ou qu'un grand vit, aucune n'est annoncée ; la suivante vient `apresCalme` secondes
  // au plus tôt après)
  if (m.progression?.enCours != null || m.ennemis.some((e) => e.grand === true && e.asteroide === undefined)) m.prochaineAverseA = Math.max(m.prochaineAverseA, m.t + A.apresCalme)
  if (enVol && m.t >= m.prochaineAverseA && m.copie !== true) {
    const id = m.prochainId++
    m.prochaineAverseA = m.t + A.tousMin + (A.tousMax - A.tousMin) * tire(m.graine, id, 81)
    // (une droite au hasard, qui passe à moins de `pres` du vaisseau, d'un bord de l'arène à l'autre)
    const th = tire(m.graine, id, 82) * Math.PI * 2
    const dx = Math.cos(th)
    const dy = Math.sin(th)
    const o = (tire(m.graine, id, 83) * 2 - 1) * A.pres
    const px = v.x - dy * o
    const py = v.y + dx * o
    let s0 = -1200
    let s1 = 1200
    if (c.arene.active) {
      const R = c.arene.rayon
      const b = px * dx + py * dy
      const disc = Math.max(0, b * b - (px * px + py * py - R * R))
      // (… DEHORS DE LA TEMPÊTE — Keko, 29/11 : « que les astéroïdes spawnent en dehors du vortex ; là, ils commencent pile à
      // sa limite, c'est bizarre » : la droite part de l'autre côté de l'anneau de la tempête, et y ressort)
      const hors = c.arene.largeur + A.horsDeVue
      s0 = -b - Math.sqrt(disc) - hors
      s1 = -b + Math.sqrt(disc) + hors
    }
    // (rangées de la première partie à la dernière : `roches[0]` mène — le télégraphe s'éteint devant elle)
    const etale = A.decaleMin + (A.decale - A.decaleMin) * tire(m.graine, id, 89) ** 2
    const n = A.nMin + Math.floor(tire(m.graine, id, 84) * (A.nMax - A.nMin + 1)) + Math.max(0, Math.floor((etale - 70) / 25))
    const rayonDeRoche = (k: number): number => (tire(m.graine, id, 90, k) < A.grosses.part ? A.grosses.min + (A.grosses.max - A.grosses.min) * tire(m.graine, id, 85, k) : A.rayonMin + (A.rayonMax - A.rayonMin) * tire(m.graine, id, 85, k))
    const roches = Array.from({ length: n }, (_, k) => ({ rayon: rayonDeRoche(k), retard: k === 0 ? 0 : tire(m.graine, id, 88, k) * A.etalement, decale: (tire(m.graine, id, 86, k) * 2 - 1) * etale, graine: Math.floor(tire(m.graine, id, 87, k) * 1e6), touche: false })).sort((a, b) => a.retard - b.retard)
    const demi = Math.max(...roches.map((r) => Math.abs(r.decale) + r.rayon)) + 4
    const a: Averse = { id, x0: px + dx * s0, y0: py + dy * s0, dx, dy, longueur: s1 - s0, demi, nee: m.t, roches }
    m.averses.push(a)
    ev.push({ type: 'averseAnnoncee', id, x0: a.x0, y0: a.y0, dx, dy, longueur: a.longueur })
  }
  for (const a of m.averses) {
    const age = m.t - a.nee - A.telegraphe
    if (age >= 0 && a.lancee !== true) (a.lancee = true), ev.push({ type: 'averseLancee', id: a.id, x: a.x0, y: a.y0 })
    a.roches.forEach((r, k) => {
      // (… DESTRUCTIBLES PAR LE JOUEUR — Keko, 29/11 : « rends les astéroïdes destructibles par le joueur, verrouillables,
      // etc. » : partie, chaque roche est UN ENNEMI, une roche du vortex — visée, verrouillée, blessée, abattue comme
      // les autres, ses cristaux compris —, menée ici le long de sa droite ; abattue, elle est brisée ; au bout, elle part)
      let e = r.ennemi === undefined ? undefined : m.ennemis.find((o) => o.id === r.ennemi)
      if (r.ennemi !== undefined && e === undefined) r.brisee = true
      const q = rocheDeLAverse(c, a, k, m.t)
      if (q === null) {
        if (e !== undefined) {
          if (m.verrou === e.id) m.verrou = null
          e.parti = true
        }
        return
      }
      if (e === undefined) {
        const pv = Math.round(c.derive.pvA10 * (r.rayon / 10) ** c.derive.exposant)
        // (… plus solide à plusieurs, le même butin — voir `asteroide.solidite`)
        e = { id: m.prochainId++, corps: { ...nouveauVaisseau(), x: q.x, y: q.y }, pv: pv * vieAPlusieurs(c, m), fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), grand: true, asteroide: { rayon: r.rayon, graine: r.graine, angle0: r.graine, vitesseAngulaire: 5, pvMax: pv, solidite: vieAPlusieurs(c, m) }, averse: { id: a.id, k } }
        r.ennemi = e.id
        m.ennemis.push(e)
      }
      e.corps = { ...e.corps, x: q.x, y: q.y, vx: a.dx * A.vitesse, vy: a.dy * A.vitesse, cap: Math.atan2(a.dy, a.dx) }
      const elle = e
      // (CE QU'ELLE CROISE : une roche qui dérive — la plus grosse brise l'autre ; un insecte — il meurt ; un grand — il
      // encaisse, elle se brise ; UN NID, RIEN — Keko, 02/12 : « les vagues ne doivent pas toucher les structures ennemies de
      // la quête » : elle passe dessus)
      const briser = (): void => {
        r.brisee = true
        if (m.verrou === elle.id) m.verrou = null
        // (… SES CRISTAUX TOMBENT — Keko, 29/11 : « les astéroïdes, de la vague ou normaux, doivent toujours lâcher leurs
        // cristaux » ; brisée, elle n'en lâchait pas)
        abattreLEnnemi(c, m, elle, ev)
      }
      for (const o of [...m.ennemis]) {
        if (r.brisee === true) break
        if (o === elle || o.averse !== undefined || o.sorte === 'nid' || !m.ennemis.includes(o)) continue
        const ro = o.asteroide
        if (Math.hypot(o.corps.x - q.x, o.corps.y - q.y) > r.rayon + (ro !== undefined ? ro.rayon : rayonDe(c, o))) continue
        o.horsArmeA = m.t
        const choc = A.choc * (r.rayon / 10) ** 2 * (Math.hypot(a.dx * A.vitesse - o.corps.vx, a.dy * A.vitesse - o.corps.vy) / A.vitesse)
        const encaisse = (): void => {
          blesser(m, o, choc, 'averse')
          ev.push({ type: 'ennemiTouche', id: o.id, x: q.x, y: q.y, critique: false })
          if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
        }
        if (ro !== undefined) {
          if (ro.rayon <= r.rayon + A.egales) abattreLEnnemi(c, m, o, ev)
          else encaisse()
          if (ro.rayon >= r.rayon - A.egales) briser()
        } else if (o.grand === true) {
          // (un grand encaisse, elle se brise — un mini-boss, lui, ESQUIVE la vague, voir `fuiteDeLAverse`)
          encaisse()
          briser()
        } else {
          blesser(m, o, Math.max(0, o.pv), 'averse') // (la vague l'abat net : ce qui lui restait compte pour elle — Keko, 14/12 : « je n'ai pas eu la ligne astéroïdes »)
          o.pv = Math.min(o.pv, 0)
          abattreLEnnemi(c, m, o, ev)
        }
      }
      if (!enVol || r.brisee === true || r.touche || Math.hypot(q.x - v.x, q.y - v.y) > r.rayon + c.rayon) return
      r.touche = true
      encaisser(c, m, q.x, q.y, c.invasion.morsure * A.degats * chocDesRoches(c), ev)
    })
  }
  // (finie : la dernière roche au bout de la droite)
  m.averses = m.averses.filter((a) => m.t - a.nee < A.telegraphe + Math.max(...a.roches.map((r) => r.retard)) + (a.longueur + A.rayonMax * 4) / A.vitesse + 0.1)
  m.ennemis = m.ennemis.filter((e) => e.averse === undefined || e.parti !== true)
}
/**
 * LES ATTAQUES DE LA CITADELLE (voir `invasion.citadelle.attaques`) : rend vrai tant qu'une attaque la mène. `vise` : le
 * vaisseau qu'elle chasse est en vol. Étourdie, l'attaque en cours est perdue — sauf un saut déjà tiré : elle ira où il finit.
 */
function menerLaCitadelle(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number, ev: Evenement[], vise: boolean, fige: boolean, v: Vaisseau): boolean {
  const A = c.invasion.citadelle.attaques
  const b = e.corps
  if (fige) {
    if (e.attaque !== undefined && !(e.attaque.sorte === 'saut' && e.attaque.phase === 'agit')) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
    return false
  }
  const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
  e.attaqueA ??= m.t + A.premiere
  if (e.attaque === undefined) {
    if (!vise || m.t < e.attaqueA) return false
    const n = e.coups ?? 0
    // (loin du vaisseau, ou une fois sur trois, sa recharge passée : le saut ; sinon l'obus et la bordée, tour à tour)
    const pret = m.t >= (e.mouvementA ?? 0)
    const auLoin = pret ? plusLoinDe(m, b) : null
    const sorte: 'obus' | 'bordee' | 'saut' = pret && ((auLoin?.d ?? dj) > A.loin || n % 3 === 2) ? 'saut' : n % 3 === 1 ? 'bordee' : 'obus'
    e.coups = n + 1
    let x0 = b.x
    let y0 = b.y
    let vers: Vecteur = v
    if (sorte === 'saut') {
      e.mouvementA = m.t + A.saut.recharge
      if (auLoin !== null && m.equipage !== undefined) (e.focus = auLoin.k), (vers = auLoin.v)
      const an = Math.atan2(b.y - vers.y, b.x - vers.x) + (tire(m.graine, e.id, 93, n) * 2 - 1) * A.saut.angle
      const d = A.saut.min + (A.saut.max - A.saut.min) * tire(m.graine, e.id, 94, n)
      ;({ x: x0, y: y0 } = dansLArenePour(c, vers.x + Math.cos(an) * d, vers.y + Math.sin(an) * d, rayonDe(c, e)))
      vers = { x: x0, y: y0 }
    }
    const d0 = Math.hypot(vers.x - b.x, vers.y - b.y) || 1
    e.attaque = { sorte, phase: 'prepare', depuis: m.t, dx: (vers.x - b.x) / d0, dy: (vers.y - b.y) / d0, x0, y0, touche: false, vagues: 0, prep: A[sorte].prepare }
    ev.push({ type: 'citadellePrepare', id: e.id, sorte, x: x0, y: y0 })
  }
  const at = e.attaque
  const age = m.t - at.depuis
  e.corps = { ...b, vx: b.vx * Math.exp(-6 * dt), vy: b.vy * Math.exp(-6 * dt) }
  if (at.phase === 'prepare') {
    const prep = at.prep ?? 1
    // (l'obus suit le vaisseau, puis se fige ; le saut vise son point ; elle pivote vers eux — la bordée, de flanc, ne vise pas)
    if (at.sorte === 'obus' && vise && age < prep - A.obus.verrou) (at.dx = (v.x - b.x) / dj), (at.dy = (v.y - b.y) / dj)
    if (at.sorte === 'saut') {
      const d = Math.hypot(at.x0 - b.x, at.y0 - b.y) || 1
      ;(at.dx = (at.x0 - b.x) / d), (at.dy = (at.y0 - b.y) / d)
    }
    if (at.sorte !== 'bordee') {
      const ec = ecartDAngle(b.cap, Math.atan2(at.dy, at.dx))
      e.corps = { ...e.corps, cap: b.cap + Math.sign(ec) * Math.min(Math.abs(ec), 4 * dt) }
    }
    if (age < prep) return true
    const r0 = rayonDe(c, e)
    const x0 = e.corps.x + at.dx * r0
    const y0 = e.corps.y + at.dy * r0
    const f = faiblesseDe(c, m, e)
    if (at.sorte === 'obus') {
      const O = A.obus
      const ec = O.eclat
      m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: at.dx * O.vitesse, vy: at.dy * O.vitesse, vie: O.vie, degats: c.invasion.morsure * O.degats * f, arme: 'bombe', gros: O.gros, eclat: { pres: ec.pres, n: ec.n, vitesse: ec.vitesse, vie: ec.vie, degats: c.invasion.morsure * ec.degats * f, gros: ec.gros } })
      ev.push({ type: 'cracheurCrache', id: e.id, x: x0, y: y0 })
      ;(at.phase = 'repos'), (at.depuis = m.t)
    } else if (at.sorte === 'saut') {
      // (LE PROJECTILE DU SAUT : il file vers son point et y finit — avant, s'il touche une roche ou un vaisseau)
      const S = A.saut
      const L = Math.hypot(at.x0 - x0, at.y0 - y0)
      m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: at.dx * S.vitesse, vy: at.dy * S.vitesse, vie: L / S.vitesse, degats: c.invasion.morsure * S.degats * f, arme: 'saut', gros: S.gros, saut: e.id })
      ev.push({ type: 'cracheurCrache', id: e.id, x: x0, y: y0 })
      ;(at.phase = 'agit'), (at.depuis = m.t)
    } else (at.phase = 'agit'), (at.depuis = m.t)
    return true
  }
  if (at.phase === 'agit' && at.sorte === 'bordee') {
    // (LA BORDÉE : chaque canon latéral, son éventail ; la vague suivante décalée d'une demi-maille)
    const B = A.bordee
    while (at.vagues < B.vagues && age >= at.vagues * B.ecart) {
      // (… de la bouche de chaque canon, plus du milieu du corps)
      for (const bo of bouchesDeLaBordee(c, e))
        for (let q = 0; q < B.parCanon; q++) {
          const a = bo.a + (q - (B.parCanon - 1) / 2 + (at.vagues % 2) * 0.5) * B.eventail
          m.tirs.push({ id: m.prochainId++, x: bo.x, y: bo.y, vx: Math.cos(a) * B.vitesse, vy: Math.sin(a) * B.vitesse, vie: B.vie, degats: c.invasion.morsure * B.degats * faiblesseDe(c, m, e), arme: 'crachat', gros: B.gros })
        }
      at.vagues += 1
      ev.push({ type: 'colosseSalve', id: e.id, x: b.x, y: b.y })
    }
    if (at.vagues >= B.vagues) (at.phase = 'repos'), (at.depuis = m.t)
    return true
  }
  if (at.phase === 'agit' && at.sorte === 'saut') {
    // (elle attend son projectile, immobile ; perdu sans finir — il n'y en a plus —, elle reste où elle est)
    if (!m.tirs.some((tr) => tr.saut === e.id)) (at.phase = 'repos'), (at.depuis = m.t)
    return true
  }
  if (age >= A.repos) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
  return true
}
/** LES BOUCHES DES CANONS LATÉRAUX DE LA CITADELLE (voir `citadelle.attaques.bordee.canons`), dans le monde, et l'angle de leur tir. */
export function bouchesDeLaBordee(c: ConfigVaisseau, e: Ennemi): { x: number; y: number; a: number }[] {
  const r = c.invasion.citadelle.taille
  const ca = Math.cos(e.corps.cap)
  const sa = Math.sin(e.corps.cap)
  return [-1, 1].flatMap((sg) => c.invasion.citadelle.attaques.bordee.canons.map(([u, w, an]) => ({ x: e.corps.x + (u * ca - sg * w * sa) * r, y: e.corps.y + (u * sa + sg * w * ca) * r, a: e.corps.cap + sg * an })))
}
/** LE SAUT DE LA CITADELLE FINIT (voir `citadelle.attaques.saut`) : elle se téléporte là où son projectile a fini, dans l'arène. */
function atterrirLaCitadelle(c: ConfigVaisseau, m: Monde, tr: Tir, ev: Evenement[]): void {
  if (tr.saut === undefined) return
  const g = m.ennemis.find((e) => e.id === tr.saut)
  if (g === undefined) return
  const { x, y } = dansLArenePour(c, tr.x, tr.y, rayonDe(c, g))
  ev.push({ type: 'citadelleSaute', id: g.id, x0: g.corps.x, y0: g.corps.y, x, y })
  g.corps = { ...g.corps, x, y, vx: 0, vy: 0 }
  if (g.attaque?.sorte === 'saut') (g.attaque.phase = 'repos'), (g.attaque.depuis = m.t)
}
/**
 * LES ATTAQUES DU SPECTRE (voir `invasion.spectre.attaques`) : rend vrai tant qu'une attaque le mène. `vise` : le vaisseau
 * qu'il chasse est en vol ; `k` : son pilote, à plusieurs.
 */
function menerLeSpectre(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number, ev: Evenement[], vise: boolean, fige: boolean, v: Vaisseau, k?: number): boolean {
  const I = c.invasion
  const A = I.spectre.attaques
  const b = e.corps
  if (fige) {
    if (e.attaque !== undefined) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
    return false
  }
  const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
  e.attaqueA ??= m.t + A.premiere
  if (e.attaque === undefined) {
    if (!vise || m.t < e.attaqueA) return false
    const n = e.coups ?? 0
    // (loin du vaisseau, ou une fois sur trois : il se téléporte ; sinon le rayon large et la rafale, tour à tour)
    // (… SA RECHARGE PASSÉE, et À PLUSIEURS, PRÈS DU PLUS LOIN, qu'il prend pour cible — Keko, 12/12, voir `teleport.recharge`)
    const pret = m.t >= (e.mouvementA ?? 0)
    const auLoin = pret ? plusLoinDe(m, b) : null
    const sorte: 'large' | 'rafale' | 'teleport' = pret && ((auLoin?.d ?? dj) > A.loin || n % 3 === 2) ? 'teleport' : n % 3 === 1 ? 'rafale' : 'large'
    e.coups = n + 1
    let x0 = b.x
    let y0 = b.y
    if (sorte === 'teleport') {
      e.mouvementA = m.t + A.teleport.recharge
      let vers: Vecteur = v
      if (auLoin !== null && m.equipage !== undefined) (e.focus = auLoin.k), (vers = auLoin.v)
      const an = Math.atan2(b.y - vers.y, b.x - vers.x) + (tire(m.graine, e.id, 91, n) * 2 - 1) * 1.2
      const d = A.teleport.min + (A.teleport.max - A.teleport.min) * tire(m.graine, e.id, 92, n)
      x0 = vers.x + Math.cos(an) * d
      y0 = vers.y + Math.sin(an) * d
      // (dans l'arène, loin de la tempête)
      const r = Math.hypot(x0, y0)
      const lim = c.arene.active ? c.arene.rayon - 60 : Infinity
      if (r > lim) (x0 = (x0 / r) * lim), (y0 = (y0 / r) * lim)
    }
    e.attaque = { sorte, phase: 'prepare', depuis: m.t, dx: (v.x - b.x) / dj, dy: (v.y - b.y) / dj, x0, y0, touche: false, vagues: 0, prep: sorte === 'large' ? A.large.prepare : sorte === 'rafale' ? A.rafale.prepare : A.teleport.prepare }
    ev.push({ type: 'spectrePrepare', id: e.id, sorte, x: x0, y: y0 })
  }
  const at = e.attaque
  const age = m.t - at.depuis
  e.corps = { ...b, vx: b.vx * Math.exp(-6 * dt), vy: b.vy * Math.exp(-6 * dt) }
  if (at.phase === 'prepare') {
    const prep = at.prep ?? 1
    if (at.sorte === 'teleport') {
      if (age < prep) return true
      ev.push({ type: 'spectreTeleporte', id: e.id, x0: b.x, y0: b.y, x: at.x0, y: at.y0 })
      e.corps = { ...e.corps, x: at.x0, y: at.y0, vx: 0, vy: 0, cap: Math.atan2(v.y - at.y0, v.x - at.x0) }
      ;(at.phase = 'repos'), (at.depuis = m.t)
      return true
    }
    const R = at.sorte === 'large' ? A.large : A.rafale
    // (la bande vise où sera le vaisseau au moment du tir, puis se fige ; il pivote vers elle)
    if (age < prep - R.verrou && vise) {
      const reste = (prep - age) * A.anticipe
      const px = v.x + v.vx * reste - b.x
      const py = v.y + v.vy * reste - b.y
      const d = Math.hypot(px, py) || 1
      at.dx = px / d
      at.dy = py / d
    }
    const ec = ecartDAngle(b.cap, Math.atan2(at.dy, at.dx))
    e.corps = { ...e.corps, cap: b.cap + Math.sign(ec) * Math.min(Math.abs(ec), 6 * dt) }
    if (age < prep) return true
    // (LE RAYON PART, INSTANTANÉ, dans sa bande, de sa bouche)
    const r0 = rayonDe(c, e)
    const x0 = e.corps.x + at.dx * r0
    const y0 = e.corps.y + at.dy * r0
    const px = v.x - x0
    const py = v.y - y0
    const s = px * at.dx + py * at.dy
    if (vise && s >= -c.rayon && s <= R.longueur + c.rayon && Math.abs(px * at.dy - py * at.dx) <= R.largeur / 2 + c.rayon) {
      const degats = I.morsure * R.degats * faiblesseDe(c, m, e)
      if (m.equipage === undefined || k === undefined || k === m.equipage.actif) encaisser(c, m, v.x, v.y, degats, ev)
      else m.equipage.pilotes[k].morsures.push({ x: v.x, y: v.y, degats })
    }
    ev.push({ type: 'rayonTire', id: e.id, x: x0, y: y0, dx: at.dx, dy: at.dy, longueur: R.longueur, largeur: R.largeur })
    at.vagues += 1
    // (LA RAFALE : le suivant, revisé, plus vite)
    if (at.sorte === 'rafale' && at.vagues < A.rafale.n) {
      at.depuis = m.t
      at.prep = A.rafale.suite
      return true
    }
    ;(at.phase = 'repos'), (at.depuis = m.t)
    return true
  }
  if (age >= A.repos) (e.attaque = undefined), (e.attaqueA = m.t + A.pause)
  return true
}
/** LE BONUS DE DÉGÂTS DES RELIQUES COMMUNES, en part (voir `ConfigVaisseau.ancrage`…) : ce pas, pour le pilote dont c'est le tour. */
export function degatsDesReliques(c: ConfigVaisseau, m: Monde): number {
  let k = 0
  if (c.ancrage > 0) k += c.ancrage * (m.ancre ?? 0)
  // (DOS AU MUR : tout le bonus sous `dosAuMurSous` du blindage — Keko, 12/12 : « plutôt qu'un truc progressif »)
  if (c.dosAuMur > 0 && c.coque > 0 && m.coque < c.dosAuMurSous * c.coque) k += c.dosAuMur
  if (c.veteran > 0) k += c.veteran * (m.progression?.reussis ?? 0)
  if (c.surchauffe > 0) k += Math.min(c.surchauffeMax, c.surchauffe * (m.cristauxRecents ?? []).filter((t) => m.t - t < c.surchauffeDuree).length)
  return k
}
/** LES COFFRES (voir `invasion.coffres`) : le suivant paraît à son instant, si aucun n'attend ; sa fenêtre passée, il est perdu. */
function menerLesCoffres(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const C = c.invasion.coffres
  const pr = m.progression
  if (!C.active || pr === undefined || m.phase !== 'vol') return
  m.coffres ??= { prochaine: 0 }
  const k = m.coffres.prochaine
  if (k >= C.fenetres.length) return
  const D = c.invasion.progression.duree
  const [a, b] = C.fenetres[k]
  const attend = m.ennemis.some((e) => e.asteroide?.coffre === true)
  if (attend) {
    if (pr.temps >= b * D) m.coffres.prochaine += 1
    return
  }
  if (pr.temps < (a + (b - a) * tire(m.graine, 913, k)) * D) return
  m.coffres.prochaine += 1
  // (sa place : autour du vaisseau, à sa distance, dans l'arène — loin de la tempête)
  const an = tire(m.graine, 914, k) * Math.PI * 2
  const d = C.distanceMin + (C.distanceMax - C.distanceMin) * tire(m.graine, 915, k)
  let x = m.vaisseau.x + Math.cos(an) * d
  let y = m.vaisseau.y + Math.sin(an) * d
  const A = c.arene
  const r = Math.hypot(x, y)
  if (A.active && r > A.rayon - C.marge) (x = (x / r) * (A.rayon - C.marge)), (y = (y / r) * (A.rayon - C.marge))
  const id = m.prochainId++
  const pv = C.vie * vieAPlusieurs(c, m)
  m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x, y, vx: 0, vy: 0, cap: 0 }, pv, fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), grand: true, asteroide: { rayon: C.rayon, graine: hache(m.graine, id), angle0: 0, vitesseAngulaire: 0, pvMax: C.vie, solidite: vieAPlusieurs(c, m), coffre: true } })
  ev.push({ type: 'coffreApparu', id, x, y })
}

/**
 * LA PROGRESSION DE LA PARTIE (voir `invasion.progression`) : l'événement en cours se mène — réussi ou raté —, le suivant
 * part à son heure, le vaisseau en vol. Un événement réussi ajoute une carte spéciale due (`reussis`).
 */
function menerLaProgression(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const P = c.invasion.progression
  if (!c.invasion.active || !c.invasion.sansPortail || !P.active) return
  m.progression ??= { temps: 0, prochain: 0, reussis: 0, resultats: [], enCours: null }
  const pr = m.progression
  pr.tirage ??= tirerLesEvenements(c, m)
  // (… ELLE S'ARRÊTE PENDANT UN ÉVÉNEMENT — Keko, 29/11 : « lorsqu'un événement est actif, on bloque la progression de la
  // barre » : son temps à elle, qui n'avance qu'entre deux)
  if (pr.enCours === null) pr.temps += dt
  menerLesCoffres(c, m, ev)
  const v = m.vaisseau
  // (LE MINI-BOSS, À CÔTÉ : abattu, c'est réussi, à son rang — voir `progression.miniBoss`)
  const mb = pr.miniBoss
  if (mb != null && !mb.ids.some((id) => m.ennemis.some((e) => e.id === id))) {
    pr.resultats[mb.rang] = 'reussi'
    pr.reussis += 1
    const g = m.ennemis.find((e) => e.id === mb.ids[0])
    ev.push({ type: 'evenementReussi', sorte: 'miniBoss', rang: mb.rang, x: g?.corps.x ?? v.x, y: g?.corps.y ?? v.y })
    pr.miniBoss = null
  }
  // (LA VICTOIRE — Keko, 14/12 : « quelques secondes après avoir tué le boss — que l'animation de sa destruction soit bien
  // complète —, on termine la partie, on met « Victoire » et le tableau des crédits » : `victoire.apres` secondes après)
  if (m.invasion.victoireA !== undefined && !m.invasion.finie && m.t >= m.invasion.victoireA) {
    m.invasion.finie = true
    ev.push({ type: 'fin', vague: m.invasion.vague })
    return
  }
  const en = pr.enCours
  const finir = (ok: boolean): void => {
    pr.resultats[en!.rang] = ok ? 'reussi' : 'rate'
    if (ok) pr.reussis += 1
    if (ok && en!.sorte === 'boss') m.invasion.victoireA ??= m.t + c.invasion.victoire.apres
    ev.push({ type: ok ? 'evenementReussi' : 'evenementRate', sorte: en!.sorte, rang: en!.rang, x: en!.x, y: en!.y })
    // (les assaillants qui restent chassent le vaisseau, comme les autres)
    for (const e of m.ennemis) if (e.assaut === true) e.assaut = undefined
    pr.enCours = null
    pr.prochain += 1
  }
  if (en !== null) {
    if (en.sorte === 'zone') {
      if (en.tues >= en.objectif) finir(true)
      else if (m.t >= en.fin) finir(false)
    } else if (en.sorte === 'defense') {
      if (en.pv <= 0) finir(false)
      else if (m.t >= en.fin) finir(true)
      else if (m.t >= en.prochainA && m.ennemis.filter((e) => e.asteroide === undefined).length < vivantsMaxDe(c, m)) {
        // (UN ASSAILLANT naît à `naissance` du relais, au hasard autour, et va droit sur lui)
        const D = P.defense
        const u = auRang(c, rangSansLeMiniBoss(c, en.rang))
        en.prochainA = m.t + D.cadence + (D.cadenceFin - D.cadence) * u
        const id = m.prochainId++
        const a = tire(m.graine, id, 95) * Math.PI * 2
        const x = en.x + Math.cos(a) * D.naissance
        const y = en.y + Math.sin(a) * D.naissance
        const cornu = tire(m.graine, id, 96) < D.cornus + (D.cornusFin - D.cornus) * u
        m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x, y, cap: a + Math.PI }, pv: c.ennemi.pv * (cornu ? c.invasion.cornu.vie : 1) * vieAPlusieurs(c, m), fait: 'aggro', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), assaut: true, ...(cornu ? { sorte: 'cornu' as SorteDInsecte } : {}) })
        ev.push({ type: 'ennemiApparait', id, x, y })
      }
    } else if (en.sorte === 'portails') {
      // (LES PORTAILS : chacun se charge tant qu'un vaisseau en vol est dans son cercle ; tous actifs, c'est gagné)
      const PT = P.portails
      const vs = vaisseauxEnVol(m)
      for (const po of en.portails) {
        if (po.actif) continue
        // (… ET SE VIDE QUAND ON EN SORT — Keko, 01/12 : « si on s'éloigne du portail, le cercle se vide, comme s'il fallait
        // rester dedans ; quand on en sort, on perd la progression au fur et à mesure » : en `vidange` secondes de vide à plein)
        // (… PLUS LONGS À CHARGER À PLUSIEURS, PLUS VITE À PLUSIEURS DEDANS — Keko, 04/12 : « on garde le même nombre de portails ;
        // on multiplie le temps par le nombre de joueurs, et la vitesse de remplissage par le nombre de joueurs sur la zone :
        // s'il faut 10 s en solo, à deux il faut 20 s ; les deux sur la zone, 10 s » ; d'abord un portail de plus par joueur,
        // le temps fois les joueurs — impossible dans le temps de l'objectif)
        const dedans = vs.filter((x) => Math.hypot(x.v.x - po.x, x.v.y - po.y) <= en.rayon).length
        if (dedans > 0) po.charge = Math.min(1, po.charge + (dt * dedans) / ((PT.duree + (PT.dureeFin - PT.duree) * auRang(c, rangSansLeMiniBoss(c, en.rang))) * joueursDe(m)))
        else po.charge = Math.max(0, po.charge - dt / PT.vidange)
        if (po.charge >= 1) (po.actif = true), ev.push({ type: 'portailActive', x: po.x, y: po.y })
      }
      if (en.portails.every((po) => po.actif)) finir(true)
      else if (m.t >= en.fin) finir(false)
    } else if (en.sorte === 'couveuse') {
      menerLesOeufsXenoides(c, m, en, dt, ev)
      if (en.absorbes >= en.objectif) finir(true)
      else if (m.t >= en.fin) finir(false)
    } else if (en.sorte === 'nids') {
      // (LES NIDS : tous détruits, c'est gagné ; le temps passé, ceux qui restent s'en vont)
      en.detruits = en.ids.filter((id) => !m.ennemis.some((e) => e.id === id && !e.parti)).length
      if (en.detruits >= en.ids.length) finir(true)
      else if (m.t >= en.fin) {
        for (const e of m.ennemis) if (en.ids.includes(e.id)) e.parti = true
        if (m.verrou !== null && en.ids.includes(m.verrou)) m.verrou = null
        finir(false)
      }
    } else if (en.sorte === 'or' || en.sorte === 'capsules') {
      // (L'OR : une roche d'or qui n'est plus là a éclaté — sauf prise par la tempête — et sème ses pépites autour d'elle)
      if (en.sorte === 'or') {
        const O = P.or
        en.roches = en.roches.filter((r) => {
          const e = m.ennemis.find((x) => x.id === r.id && !x.parti)
          if (e !== undefined) {
            r.x = e.corps.x
            r.y = e.corps.y
            return true
          }
          if (!m.rochesPrises.some((q) => q.id === r.id)) {
            ev.push({ type: 'rocheDOrEclatee', x: r.x, y: r.y, rayon: r.rayon })
            for (let k = 0; k < r.or; k++) {
              const a = (k / r.or) * Math.PI * 2 + tire(m.graine, r.id, 60, k) * 1.2
              const vit = O.jet * (0.6 + 0.4 * tire(m.graine, r.id, 61, k))
              en.objets.push({ id: m.prochainId++, x: r.x, y: r.y, vx: Math.cos(a) * vit, vy: Math.sin(a) * vit })
            }
          }
          return false
        })
        // (elles glissent, freinées, puis restent où elles sont)
        const f = Math.exp(-O.frein * dt)
        for (const o of en.objets) (o.x += o.vx * dt), (o.y += o.vy * dt), (o.vx *= f), (o.vy *= f)
      }
      // (RAMASSÉS UN À UN, EN PASSANT DESSUS — Keko, 01/12 : « l'aimant n'attire pas les pépites d'or ; il faut vraiment
      // passer dessus un par un » : un vaisseau en vol à `prise` au-delà de sa coque)
      const prise = c.rayon + (en.sorte === 'or' ? P.or.prise : P.capsules.prise)
      const vs = vaisseauxEnVol(m)
      en.objets = en.objets.filter((o) => {
        const qui = vs.find((x) => Math.hypot(x.v.x - o.x, x.v.y - o.y) <= prise)
        if (qui === undefined) return true
        en.ramasses += 1
        ev.push({ type: 'objetRamasse', sorte: en.sorte as 'or' | 'capsules', x: o.x, y: o.y, pilote: qui.k })
        return false
      })
      if (en.ramasses >= en.objectif) {
        // (réussi : les roches d'or qui restent s'en vont avec l'événement)
        if (en.sorte === 'or') for (const e of m.ennemis) if (en.roches.some((r) => r.id === e.id)) e.parti = true
        finir(true)
      } else if (m.t >= en.fin) {
        if (en.sorte === 'or') for (const e of m.ennemis) if (en.roches.some((r) => r.id === e.id)) e.parti = true
        finir(false)
      }
    } else if (en.sorte === 'anneaux') {
      // (LA COURSE : un vaisseau en vol qui traverse la prochaine porte — son trajet de cette image coupe le segment — la passe ;
      // à chaque circuit sa prochaine porte — voir `invasion.progression.anneaux`)
      en.circuits.forEach((ci, j) => {
        if (ci.passees >= ci.portes.length) return
        const g = ci.portes[ci.passees]
        const nx = Math.cos(g.a)
        const ny = Math.sin(g.a)
        for (const x of vaisseauxEnVol(m)) {
          const x1 = x.v.x - g.x
          const y1 = x.v.y - g.y
          const x0 = x1 - x.v.vx * dt
          const y0 = y1 - x.v.vy * dt
          const s0 = x0 * nx + y0 * ny
          const s1 = x1 * nx + y1 * ny
          if (s0 === s1 || Math.sign(s0) === Math.sign(s1)) continue
          const f = s0 / (s0 - s1)
          const lat = (x0 + (x1 - x0) * f) * -ny + (y0 + (y1 - y0) * f) * nx
          if (Math.abs(lat) > en.largeur / 2) continue
          ci.passees += 1
          ev.push({ type: 'porteFranchie', x: g.x, y: g.y, a: g.a, k: ci.passees, derniere: ci.passees >= ci.portes.length, circuit: j })
          break
        }
      })
      // (son lieu : la prochaine porte du premier circuit pas fini)
      const reste = en.circuits.find((ci) => ci.passees < ci.portes.length)
      if (reste !== undefined) (en.x = reste.portes[reste.passees].x), (en.y = reste.portes[reste.passees].y)
      if (reste === undefined) finir(true)
      else if (m.t >= en.fin) finir(false)
    } else if (!en.ids.some((id) => m.ennemis.some((e) => e.id === id))) finir(true)
    return
  }
  if (m.phase !== 'vol' || pr.prochain > P.etapes.length) return
  const seuil = pr.prochain < P.etapes.length ? P.etapes[pr.prochain] : 1
  if (pr.temps < seuil * P.duree) return
  const rang = pr.prochain
  // (là où il se passe : à sa distance du vaisseau, au hasard autour, dans l'arène)
  const place = (d: number): Vecteur => {
    const a = tire(m.graine, 900 + rang, 97) * Math.PI * 2
    let x = v.x + Math.cos(a) * d
    let y = v.y + Math.sin(a) * d
    const lim = c.arene.active ? c.arene.rayon - 80 : Infinity
    const rr = Math.hypot(x, y)
    if (rr > lim) (x = (x / rr) * lim), (y = (y / rr) * lim)
    return { x, y }
  }
  if (rang >= P.etapes.length) {
    // (… L'ARÈNE NETTOYÉE D'ABORD — voir `arriveeDuBoss` : le flot coupé, on attend le dernier ennemi)
    pr.attente ??= m.t
    const restent = m.ennemis.some((e) => e.asteroide === undefined)
    if (restent && m.t - pr.attente < c.invasion.arriveeDuBoss.attenteMax) return
    pr.attente = null
    // (LE BOSS : le Léviathan — voir `invasion.serpent` ; d'abord, en attendant, les deux mini-boss à la fois)
    // (… QUI NAÎT D'UN TROU NOIR AU CENTRE DE L'ARÈNE : le trou s'ouvre ici ; le boss y est déjà, ramassé en son centre, à
    // la taille zéro — il en sortira quand le trou se sera emballé, voir `invasion.serpent.trou`)
    m.trouNoir = { x: 0, y: 0, debut: m.t }
    ev.push({ type: 'trouNoir', x: 0, y: 0 })
    const ids = faireNaitreLeSerpent(c, m, ev, { x: 0, y: 0 })
    pr.enCours = { sorte: 'boss', rang, x: 0, y: 0, ids, debut: m.t }
  } else {
    const tirees = pr.tirage ?? P.ordre
    const sorte = tirees[rang % tirees.length]
    if (sorte === 'miniBoss') {
      // (LE MINI-BOSS — voir `progression.miniBoss` : le colosse ou le spectre, au hasard de la graine)
      const co = c.invasion.colosse
      const grand = co.ordre[Math.floor(tire(m.graine, 961) * co.ordre.length) % co.ordre.length]
      const avant = m.prochainId
      faireNaitreUnInsecte(c, m, ev, grand)
      m.grandsNes = (m.grandsNes ?? 0) + 1
      const ids = m.ennemis.filter((e) => e.id >= avant && e.grand === true).map((e) => e.id)
      const g = m.ennemis.find((e) => e.id === ids[0])
      // (… IL NE BLOQUE PLUS LA BARRE — Keko, 07/12 : il vit à côté, `pr.miniBoss`, et la partie avance vers le suivant)
      pr.miniBoss = { rang, ids }
      pr.prochain += 1
      ev.push({ type: 'evenementCommence', sorte: 'miniBoss', rang, x: g?.corps.x ?? v.x, y: g?.corps.y ?? v.y })
      return
    } else pr.enCours = poserLEvenement(c, m, sorte, rang, place)
  }
  ev.push({ type: 'evenementCommence', sorte: pr.enCours.sorte, rang, x: pr.enCours.x, y: pr.enCours.y })
}
/**
 * LE CIRCUIT DE LA COURSE ENTRE DEUX PORTES (voir `progression.anneaux`) : une courbe d'Hermite qui part de `g0` dans son
 * cap et arrive en `g1` dans le sien, en `u` de 0 à 1 — le tracé qu'on dessine, en pointillés, d'une porte à la suivante.
 */
export function courbeDuCircuit(g0: PorteDeCourse, g1: PorteDeCourse, u: number): Vecteur {
  const d = Math.hypot(g1.x - g0.x, g1.y - g0.y)
  const u2 = u * u
  const u3 = u2 * u
  const h00 = 2 * u3 - 3 * u2 + 1
  const h10 = u3 - 2 * u2 + u
  const h01 = -2 * u3 + 3 * u2
  const h11 = u3 - u2
  return {
    x: h00 * g0.x + h10 * Math.cos(g0.a) * d + h01 * g1.x + h11 * Math.cos(g1.a) * d,
    y: h00 * g0.y + h10 * Math.sin(g0.a) * d + h01 * g1.y + h11 * Math.sin(g1.a) * d,
  }
}
/** OÙ EN EST LA PARTIE À L'ÉVÉNEMENT DE RANG `rang` : 0 au premier, 1 au dernier (voir `progression.etapes`). */
export function auRang(c: ConfigVaisseau, rang: number): number {
  const P = c.invasion.progression
  const n = P.etapes.length - (P.miniBoss.rang >= 0 && P.miniBoss.rang < P.etapes.length ? 1 : 0)
  return n <= 1 ? 0 : Math.min(1, Math.max(0, rang / (n - 1)))
}
/** LA VIE D'UN NID DE L'ÉVÉNEMENT DE RANG `rang` (voir `invasion.progression.nids.vieParRang`). */
export const vieDUnNid = (c: ConfigVaisseau, rang: number, echelle = 1): number => c.ennemi.pv * c.invasion.nid.vie * (1 + c.invasion.progression.nids.vieParRang * rang) * echelle * echelle
/**
 * LES SORTES D'ÉVÉNEMENT DE LA PARTIE (voir `progression.melange`) : autant que d'étapes, tirées parmi `ordre` sans
 * remise et dans un ordre au hasard — de la graine du monde, à la première heure de la partie ; `premierImpose`, la
 * première de `ordre` reste en tête. Sans mélange, `ordre` tel quel.
 */
export function tirerLesEvenements(c: ConfigVaisseau, m: Monde): SorteDEvenement[] {
  const P = c.invasion.progression
  // (… LE MINI-BOSS À SA PLACE, NON TIRÉ — voir `progression.miniBoss`)
  const mb = P.miniBoss.rang
  const avecMb = mb >= 0 && mb < P.etapes.length
  const poser = (l: SorteDEvenement[]): SorteDEvenement[] => (avecMb ? [...l.slice(0, mb), 'miniBoss', ...l.slice(mb)] : l)
  const ordre = P.ordre.filter((s) => s !== 'miniBoss')
  if (!P.melange) return poser([...ordre])
  const tete = P.premierImpose ? [ordre[0]] : []
  const reste = ordre.slice(tete.length)
  const g = m.graine
  const melange = reste.map((s, k) => ({ s, u: tire(g, 950, k) })).sort((a, b) => a.u - b.u).map((x) => x.s)
  return poser([...tete, ...melange].slice(0, Math.max(1, P.etapes.length - (avecMb ? 1 : 0))))
}
/** POSE L'ÉVÉNEMENT `sorte` de rang `rang` (voir `invasion.progression`) ; `place(d)` : un point à `d` du vaisseau, dans l'arène. */
export function poserLEvenement(c: ConfigVaisseau, m: Monde, sorte: Exclude<SorteDEvenement, 'miniBoss'>, rangDeLaBarre: number, place: (d: number) => Vecteur): EvenementDeLaPartie {
  // (SA DIFFICULTÉ SE COMPTE SANS LE MINI-BOSS d'avant lui — voir `progression.miniBoss` : la courbe d'avant ; il garde
  // son rang sur la barre)
  const ev = poserAuRang(c, m, sorte, rangSansLeMiniBoss(c, rangDeLaBarre), place)
  ev.rang = rangDeLaBarre
  return ev
}
/** LE RANG D'UN ÉVÉNEMENT SANS LE MINI-BOSS (voir `progression.miniBoss`) : celui qui fait sa difficulté. */
/** L'OR QU'UNE ROCHE D'OR SÈME (voir `progression.or`) : à son aire, une pépite au moins. */
export const orDUneRoche = (c: ConfigVaisseau, rayon: number): number => Math.max(1, Math.round((rayon * rayon) / c.invasion.progression.or.parAire))
export const rangSansLeMiniBoss = (c: ConfigVaisseau, rang: number): number => rang - (c.invasion.progression.miniBoss.rang >= 0 && c.invasion.progression.miniBoss.rang < rang ? 1 : 0)
function poserAuRang(c: ConfigVaisseau, m: Monde, sorte: Exclude<SorteDEvenement, 'miniBoss'>, rang: number, place: (d: number) => Vecteur): EvenementDeLaPartie {
  const P = c.invasion.progression
  const joueurs = m.equipage?.pilotes.length ?? 1
  const dansLArene_ = (x: number, y: number): Vecteur => {
    const lim = c.arene.active ? c.arene.rayon - 80 : Infinity
    const rr = Math.hypot(x, y)
    return rr > lim ? { x: (x / rr) * lim, y: (y / rr) * lim } : { x, y }
  }
  // SUR TOUTE LA CARTE (voir `progression.surLaCarte`) : un point de l'arène tiré uniformément, à `emprise` (la zone de
  // l'événement, ce qu'il sème autour) plus `margeDuBord` au moins de la tempête ; ou `n` points RÉPARTIS sur toute l'arène —
  // en tournesol, chacun bougé un peu dans son anneau : homogènes, sans trou ni paquet
  const surCarte = P.surLaCarte && c.arene.active
  const R = c.arene.rayon - P.margeDuBord
  const pointLibre = (emprise: number, cle: number): Vecteur => {
    const rr = Math.max(0, R - emprise) * Math.sqrt(tire(m.graine, cle + rang, 41))
    const a = tire(m.graine, cle + rang, 42) * Math.PI * 2
    return { x: Math.cos(a) * rr, y: Math.sin(a) * rr }
  }
  const repartir = (n: number, emprise: number, cle: number): Vecteur[] => {
    const Rm = Math.max(0, R - emprise)
    const a0 = tire(m.graine, cle + rang, 43) * Math.PI * 2
    const dore = Math.PI * (3 - Math.sqrt(5))
    return Array.from({ length: n }, (_, k) => {
      const rr = Rm * Math.sqrt((k + 0.2 + 0.6 * tire(m.graine, cle + rang, 44, k)) / n)
      const a = a0 + k * dore + (tire(m.graine, cle + rang, 45, k) - 0.5) * 0.5
      return { x: Math.cos(a) * rr, y: Math.sin(a) * rr }
    })
  }
  if (sorte === 'zone') {
    const Z = P.zone
    const o = surCarte ? pointLibre(Z.rayon, 990) : place(Z.distance)
    return { sorte, rang, x: o.x, y: o.y, rayon: Z.rayon, tues: 0, objectif: Z.tues + Z.tuesEnPlus * rang, debut: m.t, fin: m.t + Z.duree }
  }
  if (sorte === 'defense') {
    const D = P.defense
    // (son emprise : le dispositif, et la distance où l'on chasse ses assaillants)
    const o = surCarte ? pointLibre(D.rayon + D.chasse, 995) : place(D.distance)
    return { sorte, rang, x: o.x, y: o.y, pv: D.pv, pvMax: D.pv, debut: m.t, fin: m.t + D.duree, prochainA: m.t }
  }
  const v = m.vaisseau
  if (sorte === 'portails') {
    // (LES PORTAILS : `nombre`, plus `parJoueur` par joueur en plus, répartis tout autour du vaisseau, chacun à sa distance)
    const PT = P.portails
    const n = PT.nombre + PT.parJoueur * (joueurs - 1)
    const a0 = tire(m.graine, 910 + rang, 1) * Math.PI * 2
    const portails = surCarte
      ? repartir(n, PT.rayon, 910).map((o) => ({ ...o, charge: 0, actif: false }))
      : Array.from({ length: n }, (_, k) => {
          const a = a0 + (k / n) * Math.PI * 2 + (tire(m.graine, 910 + rang, 2, k) - 0.5) * (Math.PI / n)
          const d = PT.distanceMin + (PT.distanceMax - PT.distanceMin) * tire(m.graine, 910 + rang, 3, k)
          return { ...dansLArene_(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d), charge: 0, actif: false }
        })
    return { sorte, rang, x: portails[0].x, y: portails[0].y, rayon: PT.rayon, portails, debut: m.t, fin: m.t + PT.temps }
  }
  // (semés tout autour du vaisseau : `n` points, chacun à sa distance, de `dMin` à `dMax`, les angles répartis — sur la
  // carte, répartis sur toute l'arène, chacun à `emprise` de plus de la tempête)
  const semer = (n: number, cle: number, dMin: number, dMax: number, emprise = 20): Vecteur[] => {
    if (surCarte) return repartir(n, emprise, cle)
    const a0 = tire(m.graine, cle + rang, 1) * Math.PI * 2
    return Array.from({ length: n }, (_, k) => {
      const a = a0 + (k / n) * Math.PI * 2 + (tire(m.graine, cle + rang, 2, k) - 0.5) * (Math.PI / n)
      const d = dMin + (dMax - dMin) * Math.sqrt(tire(m.graine, cle + rang, 3, k))
      return dansLArene_(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d)
    })
  }
  if (sorte === 'nids') {
    // (LES NIDS DU VIDE : des insectes « nid », immobiles, semés tout autour — voir `invasion.nid`)
    const N_ = P.nids
    const NI = c.invasion.nid
    const n = N_.nombre + N_.parJoueur * (joueurs - 1) + N_.nombreParRang * rang
    // (LEURS TAILLES, RÉPARTIES de la plus petite à la plus grosse, puis mêlées aux places — voir `invasion.nid.tailleMin`)
    const rangs = Array.from({ length: n }, (_, k) => k).sort((a, b) => tire(m.graine, 965 + rang, a) - tire(m.graine, 965 + rang, b))
    const ids = semer(n, 960, N_.distanceMin, N_.distanceMax, 30 * NI.tailleMax).map((o, k) => {
      // (leur vie grandit avec le rang, et avec leur taille — voir `vieDUnNid`)
      const id = m.prochainId++
      const echelle = NI.tailleMin + (NI.tailleMax - NI.tailleMin) * (n <= 1 ? 0.5 : (rangs[k] + 0.25 + 0.5 * tire(m.graine, id, 6)) / n)
      m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x: o.x, y: o.y, cap: tire(m.graine, id, 4) * Math.PI * 2 }, pv: vieDUnNid(c, rang, echelle) * vieAPlusieurs(c, m), fait: 'marche', roche: null, forage: null, tirA: m.t + NI.tir.premier + tire(m.graine, id, 7) * NI.tir.cadence, butin: 0, cargaison: cargaisonVide(), sorte: 'nid', mordA: 1e9 + k, echelle })
      return id
    })
    const o = m.ennemis.find((e) => e.id === ids[0])!.corps
    return { sorte, rang, x: o.x, y: o.y, ids, detruits: 0, debut: m.t, fin: m.t + N_.temps }
  }
  if (sorte === 'or') {
    // (LES ROCHES D'OR : veinées d'or, qui dérivent lentement ; de toutes tailles, plus grosses plus tard — voir `progression.or`)
    const O = P.or
    const D = c.derive
    const objectif = O.objectif + O.objectifParJoueur * (joueurs - 1) + O.objectifParRang * rang
    const k_ = auRang(c, rang)
    const rMin = O.rayonMin + (O.rayonMinFin - O.rayonMin) * k_
    const rMax = O.rayonMax + (O.rayonMaxFin - O.rayonMax) * k_
    const rayons: number[] = []
    for (let total = 0, k = 0; total < objectif * O.marge && k < 60; k++) {
      const r = rMin + (rMax - rMin) * tire(m.graine, 975 + rang, 5, k) ** O.petites
      rayons.push(r)
      total += orDUneRoche(c, r)
    }
    const roches = semer(rayons.length, 970, O.distanceMin, O.distanceMax, O.rayonMaxFin + 10).map((o, k) => {
      const id = m.prochainId++
      const rayon = rayons[k]
      // (… plus solide à plusieurs, le même or — voir `asteroide.solidite` ; Keko, 04/12 : « jouer sur la résistance des roches »)
      const pv = Math.round(D.pvA10 * (rayon / 10) ** D.exposant * O.solidite)
      const cap = tire(m.graine, id, 49) * Math.PI * 2
      const vit = O.vitesseMin + (O.vitesseMax - O.vitesseMin) * tire(m.graine, id, 50)
      m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x: o.x, y: o.y, vx: Math.cos(cap) * vit, vy: Math.sin(cap) * vit, cap: 0 }, pv: pv * vieAPlusieurs(c, m), fait: 'marche', roche: null, forage: null, tirA: 0, butin: 0, cargaison: cargaisonVide(), grand: true, asteroide: { rayon, graine: hache(m.graine, id), angle0: tire(m.graine, id, 47) * Math.PI * 2, vitesseAngulaire: (tire(m.graine, id, 48) - 0.5) * 0.6, pvMax: pv, solidite: vieAPlusieurs(c, m), or: true } })
      return { id, x: o.x, y: o.y, rayon, or: orDUneRoche(c, rayon) }
    })
    return { sorte, rang, x: roches[0].x, y: roches[0].y, roches, objets: [], ramasses: 0, objectif, debut: m.t, fin: m.t + O.temps }
  }
  if (sorte === 'capsules') {
    // (LES CAPSULES DE SAUVETAGE : semées sur toute la carte autour du vaisseau)
    const K = P.capsules
    // (… EN PROPORTION DES JOUEURS — Keko, 04/12 : « vraiment augmenter le nombre de capsules proportionnellement au nombre de
    // joueurs ; si c'est 20 à un joueur, c'est 40 à deux » : semées et à ramasser, fois les joueurs ; `parJoueur` retiré)
    const objets = semer((K.nombre + K.nombreParRang * rang) * joueurs, 980, K.distanceMin, K.distanceMax + K.distanceParRang * rang).map((o) => ({ id: m.prochainId++, x: o.x, y: o.y, vx: 0, vy: 0 }))
    return { sorte, rang, x: objets[0].x, y: objets[0].y, objets, ramasses: 0, objectif: (K.objectif + K.objectifParRang * rang) * joueurs, debut: m.t, fin: m.t + K.temps }
  }
  if (sorte === 'anneaux') {
    // (LA COURSE : une file de portes qui part du vaisseau ; le cap tourne un peu à chaque porte, et revient vers le centre
    // quand la file s'approche du bord de l'arène)
    // (… UN CIRCUIT PAR JOUEUR, EN PARALLÈLE — Keko, 04/12 : « on ne rajoute pas d'étapes au circuit, ça devient irréalisable,
    // et être plusieurs ne permet pas d'accélérer ; on crée un nouveau circuit par joueur, qui peuvent être faits en parallèle,
    // avec le même nombre d'étapes que le circuit en solo » : `joueurs` circuits de `nombre` portes, dans le temps du solo ;
    // n'importe quel vaisseau passe la prochaine porte de n'importe quel circuit ; tous finis, c'est gagné. Le premier circuit
    // est celui du solo, les autres partent de leur point à eux)
    const A = P.anneaux
    const lim = c.arene.active ? c.arene.rayon - 80 : Infinity
    const circuit = (j: number): CircuitDeCourse => {
      const cle = 985 + 1000 * j
      let cap = tire(m.graine, cle + rang, 1) * Math.PI * 2
      // (… DEPUIS UN POINT DE LA CARTE, pas du vaisseau — voir `progression.surLaCarte` ; le départ loin du bord)
      const depart = surCarte ? pointLibre(R * 0.4, cle) : { x: v.x, y: v.y }
      let x = depart.x
      let y = depart.y
      const portes: PorteDeCourse[] = []
      for (let k = 0; k < A.nombre + A.nombreParRang * rang + A.parJoueur * (joueurs - 1); k++) {
        if (k > 0) cap += (tire(m.graine, cle + rang, 2, k) - 0.5) * 2 * A.virage
        const d = k === 0 ? A.premier : A.ecart
        let nx = x + Math.cos(cap) * d
        let ny = y + Math.sin(cap) * d
        // (trop près du bord : le cap se tourne vers le centre, de moitié)
        if (Math.hypot(nx, ny) > lim * 0.75) {
          const versLeCentre = Math.atan2(-y, -x)
          let dc = versLeCentre - cap
          dc = Math.atan2(Math.sin(dc), Math.cos(dc))
          cap += dc * 0.6
          nx = x + Math.cos(cap) * d
          ny = y + Math.sin(cap) * d
        }
        const o = dansLArene_(nx, ny)
        cap = Math.atan2(o.y - y, o.x - x)
        ;(x = o.x), (y = o.y)
        portes.push({ x, y, a: cap })
      }
      // (… CHAQUE PORTE EN TRAVERS DU CIRCUIT, pas de la ligne droite qui y mène — Keko, 03/12 : « les relier par des courbes,
      // comme un vrai circuit » : son cap est la tangente de la courbe qui passe par elle, de la porte d'avant à celle d'après —
      // voir `courbeDuCircuit`)
      const caps = portes.map((g, k) => {
        const av = k === 0 ? depart : portes[k - 1]
        const ap = portes[k + 1] ?? g
        return Math.atan2(ap.y - av.y, ap.x - av.x)
      })
      portes.forEach((g, k) => (g.a = caps[k]))
      return { portes, depart: { x: depart.x, y: depart.y, a: Math.atan2(portes[0].y - depart.y, portes[0].x - depart.x) }, passees: 0 }
    }
    // (… UN SEUL, depuis le 06/12 — voir `anneaux.parJoueur` ; le tableau reste, pour ne rien changer au reste)
    const circuits = [circuit(0)]
    return { sorte, rang, x: circuits[0].portes[0].x, y: circuits[0].portes[0].y, circuits, largeur: A.largeur + (A.largeurFin - A.largeur) * auRang(c, rang), debut: m.t, fin: m.t + A.temps }
  }
  // (LA COUVEUSE : posée à `distance` ; ses œufs semés autour d'elle, de `semeMin` à `semeMax`, de tailles et de poids divers)
  const C = P.couveuse
  // (son emprise : ses œufs semés jusqu'à `semeMax`)
  const o = surCarte ? pointLibre(C.semeMax + 30, 920) : place(C.distance)
  const objectif = C.oeufs + C.oeufsParJoueur * (joueurs - 1) + C.oeufsParRang * rang
  const oeufs: Oeuf[] = Array.from({ length: objectif + C.enPlus }, (_, k) => {
    const a = tire(m.graine, 920 + rang, 1, k) * Math.PI * 2
    const d = C.semeMin + (C.semeMax - C.semeMin) * Math.sqrt(tire(m.graine, 920 + rang, 2, k))
    const taille = (C.tailleMin + (C.tailleMax - C.tailleMin) * tire(m.graine, 920 + rang, 3, k)) * (1 + C.tailleParJoueur * (joueurs - 1))
    return { id: m.prochainId++, ...dansLArene_(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d), vx: 0, vy: 0, taille, poids: (taille / 7) ** 2 }
  })
  return { sorte, rang, x: o.x, y: o.y, oeufs, absorbes: 0, objectif, debut: m.t, fin: m.t + C.temps }
}
/**
 * LES ŒUFS XÉNOÏDES (voir `invasion.progression.couveuse` — Keko, 30/11 : « quand on approche d'un œuf, il se lie à nous
 * par un tentacule et on le traîne derrière nous avec une physique sympa, comme un boulet ; près de la couveuse, il se
 * détache et elle l'absorbe » ; puis « on peut en attraper plusieurs à la fois, mais chacun ralentit le vaisseau ; des
 * tailles et des poids différents ; quand on meurt, ils restent là où on est mort ») : un œuf libre à `prise` d'un vaisseau
 * en vol s'y lie ; lié, il est tiré par une corde élastique (`corde`, plus `cordeEnPlus` par œuf déjà traîné : ils
 * s'étagent), amortie ; un vaisseau qui n'est plus en vol les lâche, là où ils sont ; à `rayon` de la couveuse, il lui est
 * rendu.
 */
function menerLesOeufsXenoides(c: ConfigVaisseau, m: Monde, en: Extract<EvenementDeLaPartie, { sorte: 'couveuse' }>, dt: number, ev: Evenement[]): void {
  const C = c.invasion.progression.couveuse
  const vs = vaisseauxEnVol(m)
  const parPilote = new Map<number, number>()
  for (const o of en.oeufs) {
    if (o.absorbe === true) continue
    if (o.lie !== undefined && !vs.some((x) => x.k === o.lie)) o.lie = undefined
    if (o.lie === undefined) {
      // (… PAS TOUT DE SUITE APRÈS UN COUP — voir `lacherLesOeufs`)
      const pris = (o.libreA ?? -1) > m.t ? undefined : vs.find((x) => Math.hypot(x.v.x - o.x, x.v.y - o.y) <= C.prise + o.taille)
      if (pris !== undefined) (o.lie = pris.k), ev.push({ type: 'oeufLie', x: o.x, y: o.y, pilote: pris.k })
    }
    const lien = o.lie === undefined ? undefined : vs.find((x) => x.k === o.lie)
    if (lien !== undefined) {
      const rang = parPilote.get(lien.k) ?? 0
      parPilote.set(lien.k, rang + 1)
      const dx = lien.v.x - o.x
      const dy = lien.v.y - o.y
      const d = Math.hypot(dx, dy) || 1
      const L = C.corde + C.cordeEnPlus * rang
      // (la corde ne tire que tendue ; plus il est lourd, moins elle le secoue)
      if (d > L) {
        const k = (C.raideur * (d - L)) / Math.max(0.5, o.poids)
        o.vx += (dx / d) * k * dt
        o.vy += (dy / d) * k * dt
      }
    }
    const frein = Math.exp(-(lien !== undefined ? C.amorti : C.amorti * 1.5) * dt)
    o.vx *= frein
    o.vy *= frein
    o.x += o.vx * dt
    o.y += o.vy * dt
    if (o.lie !== undefined && Math.hypot(o.x - en.x, o.y - en.y) <= C.rayon) {
      o.absorbe = true
      o.lie = undefined
      en.absorbes += 1
      ev.push({ type: 'oeufAbsorbe', x: o.x, y: o.y, vers: { x: en.x, y: en.y }, taille: o.taille, id: o.id })
    }
  }
}
/**
 * UN COUP ROMPT LES TENTACULES (Keko, 01/12 : « quand le vaisseau subit des dégâts, les liaisons avec les œufs sont
 * rompues : sinon le joueur prend beaucoup d'œufs, est très ralenti, et prend des dégâts à la chaîne ; il peut repartir sans
 * sacrifier toute sa vie ») : les œufs du pilote `k` sont lâchés ET SE DISPERSENT (« pour pas qu'ils soient tous au même
 * endroit et que le prochain qui revient se lie à tous d'un coup ») — chacun s'écarte du milieu du paquet, de biais d'un
 * angle à lui, à `dispersion`, moins vite s'il est lourd —, et aucun ne se relie avant `repit` secondes.
 */
function lacherLesOeufs(c: ConfigVaisseau, m: Monde, k: number, ev: Evenement[]): void {
  const en = m.progression?.enCours
  if (en?.sorte !== 'couveuse') return
  const siens = en.oeufs.filter((o) => o.lie === k && o.absorbe !== true)
  if (siens.length === 0) return
  const C = c.invasion.progression.couveuse
  const mx = siens.reduce((s, o) => s + o.x, 0) / siens.length
  const my = siens.reduce((s, o) => s + o.y, 0) / siens.length
  for (const o of siens) {
    const a0 = siens.length === 1 || Math.hypot(o.x - mx, o.y - my) < 1 ? tire(m.graine, o.id, 77) * Math.PI * 2 : Math.atan2(o.y - my, o.x - mx)
    const a = a0 + (tire(m.graine, o.id, 78, Math.floor(m.t)) - 0.5) * 1.2
    const vit = (C.dispersion * (0.7 + 0.6 * tire(m.graine, o.id, 79, Math.floor(m.t)))) / Math.sqrt(Math.max(0.5, o.poids))
    o.lie = undefined
    o.libreA = m.t + C.repit
    o.vx = Math.cos(a) * vit
    o.vy = Math.sin(a) * vit
  }
  ev.push({ type: 'oeufsLaches', x: mx, y: my, n: siens.length })
}
/** LE POIDS DES ŒUFS QUE TRAÎNE LE PILOTE `k` (voir `menerLesOeufsXenoides`) : il ralentit son vaisseau (voir `couveuse.ralenti`). */
export function poidsDesOeufs(m: Monde, k: number): number {
  const en = m.progression?.enCours
  if (en?.sorte !== 'couveuse') return 0
  return en.oeufs.reduce((s, o) => s + (o.lie === k && o.absorbe !== true ? o.poids : 0), 0)
}
/** La taille du segment de rang `k` du Léviathan : la tête, puis des anneaux de plus en plus fins, par demi-crans (chaque taille a ses images gardées, au dessin). */
function tailleDuSegment(S: ConfigVaisseau['invasion']['serpent'], k: number): number {
  return k === 0 ? S.tailleTete : Math.round(2 * (S.tailleAnneau + ((S.tailleQueue - S.tailleAnneau) * (k - 1)) / Math.max(1, S.anneaux - 1))) / 2
}
/**
 * OÙ EST LE SEGMENT DE RANG `k` sur la trace, en distance derrière la tête (Keko, 29/11 : « les derniers anneaux semblent
 * détachés du reste du corps ») : `ecart` entre la tête et le premier anneau, puis un écart qui s'amincit AVEC les anneaux
 * (la moyenne des deux tailles, rapportée à `tailleAnneau`) — à pas fixe, la queue, deux fois plus fine, s'espaçait.
 */
function placeDuSegment(S: ConfigVaisseau['invasion']['serpent'], k: number): number {
  let d = k >= 1 ? S.ecart : 0
  for (let j = 2; j <= k; j++) d += (S.ecart * (tailleDuSegment(S, j - 1) + tailleDuSegment(S, j))) / (2 * S.tailleAnneau)
  return d
}
/**
 * LE LÉVIATHAN NAÎT (voir `invasion.serpent`) : sa tête hors de vue, à `naissance` du vaisseau, et ses anneaux en ligne derrière
 * elle (sa trace, droite) ; il rend les identités de ses segments.
 */
// (`trou` : IL NAÎT DU TROU NOIR — tout son corps ramassé en son centre, la tête tournée vers le vaisseau ; il en sortira
// en nageant, chaque anneau grandissant en s'éloignant du centre — voir `invasion.serpent.trou`, `croissanceDuSegment`)
export function faireNaitreLeSerpent(c: ConfigVaisseau, m: Monde, ev: Evenement[], trou?: Vecteur): number[] {
  const S = c.invasion.serpent
  const v = m.vaisseau
  const a = trou !== undefined ? Math.atan2(trou.y - v.y, trou.x - v.x) : tire(m.graine, m.prochainId, 98) * Math.PI * 2
  const n = S.anneaux
  const cap = a + Math.PI
  const hx = trou !== undefined ? trou.x : v.x + Math.cos(a) * c.invasion.naissance
  const hy = trou !== undefined ? trou.y : v.y + Math.sin(a) * c.invasion.naissance
  const longueur = S.ecart * (n + 2)
  const trace: Vecteur[] = []
  for (let d = 0; d <= longueur; d += 3) trace.push(trou !== undefined ? { x: hx, y: hy } : { x: hx - Math.cos(cap) * d, y: hy - Math.sin(cap) * d })
  const ids: number[] = []
  for (let k = 0; k <= Math.min(n, S.enVie); k++) {
    const taille = tailleDuSegment(S, k)
    // (… fois les joueurs — voir `vieAPlusieurs`)
    const pv = c.ennemi.pv * (k === 0 ? S.vieTete : S.vie) * vieAPlusieurs(c, m)
    const q = trace[Math.min(trace.length - 1, Math.round(placeDuSegment(S, k) / 3))]
    const id = m.prochainId++
    m.ennemis.push({ id, corps: { ...nouveauVaisseau(), x: q.x, y: q.y, cap }, pv, fait: 'aggro', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: cargaisonVide(), mordA: 0, sorte: 'serpent', grand: true, boss: true, segment: { rang: k, taille, pvMax: pv } })
    ids.push(id)
    ev.push({ type: 'ennemiApparait', id, x: q.x, y: q.y })
  }
  if (trou !== undefined) {
    const T = S.trou
    m.serpent = { trace, cap, ids, tour: a, naissance: { x: trou.x, y: trou.y, debut: m.t + T.ouverture + T.emballe } }
  } else m.serpent = { trace, cap, ids, tour: a }
  return ids
}
/** LA TAILLE D'UN SEGMENT QUI NAÎT DU TROU NOIR (voir `invasion.serpent.trou`), de 0 au centre à 1 à `croissance` de lui ; 1 s'il est né. */
// (… ET NE RAPETISSE JAMAIS — Keko, 30/11 : « quand le boss repasse devant le trou noir, il rapetisse à nouveau » : la plus
// grande taille qu'il a eue, gardée sur le segment à chaque pas — voir `menerLeSerpent`)
export function croissanceDuSegment(c: ConfigVaisseau, m: Monde, e: Ennemi): number {
  const na = m.serpent?.naissance
  if (na === undefined || e.segment === undefined) return 1
  return Math.max(e.segment.croissance ?? 0, Math.min(1, Math.hypot(e.corps.x - na.x, e.corps.y - na.y) / c.invasion.serpent.trou.croissance))
}
/**
 * LE TROU NOIR (voir `invasion.serpent.trou`) : le Léviathan à sa taille, IL S'EFFONDRE — un éclair, une onde qui repousse
 * les insectes — puis disparaît.
 */
function menerLeTrouNoir(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const tr = m.trouNoir
  if (tr === undefined) return
  const T = c.invasion.serpent.trou
  const se = m.serpent
  // (SA TÊTE SORT : son cri — Keko, 30/11)
  if (se?.naissance !== undefined && se.naissance.sortie !== true && m.t >= se.naissance.debut) {
    se.naissance.sortie = true
    ev.push({ type: 'serpentSort', x: tr.x, y: tr.y })
  }
  // (… la queue à sa taille)
  const queue = se === undefined ? undefined : m.ennemis.find((e) => e.id === se.ids[se.ids.length - 1])
  if (tr.fermeA === undefined && (se?.naissance === undefined || queue === undefined || croissanceDuSegment(c, m, queue) >= 1)) {
    if (se !== undefined) se.naissance = undefined
    tr.fermeA = m.t
    const tete = se === undefined ? undefined : m.ennemis.find((e) => e.id === se.ids[0])
    if (tete !== undefined) tete.attaqueA = m.t + c.invasion.serpent.attaques.premiere
    ev.push({ type: 'trouNoirEffondre', x: tr.x, y: tr.y, rayon: T.onde.rayon })
    for (const e of m.ennemis) {
      if (e.asteroide !== undefined || e.grand === true) continue
      const dx = e.corps.x - tr.x
      const dy = e.corps.y - tr.y
      const d = Math.hypot(dx, dy) || 1
      if (d > T.onde.rayon + rayonDe(c, e)) continue
      const recul = T.onde.recul * (1 - (0.5 * d) / T.onde.rayon)
      e.corps = { ...e.corps, x: e.corps.x + (dx / d) * recul, y: e.corps.y + (dy / d) * recul, vx: 0, vy: 0 }
    }
  }
  if (tr.fermeA !== undefined && m.t - tr.fermeA >= T.fermeture) m.trouNoir = undefined
}
/**
 * LE CERCLE DE L'ÉTREINTE (voir `serpent.attaques.etreinte`), au corps du Léviathan : sa brèche et sa vitesse à ses anneaux
 * en vie, son rayon à sa longueur — de sa tête au bout de sa queue —, que la tête parcourt l'arc entier hors brèche.
 */
export function cercleDeLEtreinte(c: ConfigVaisseau, vivants: Ennemi[]): { r: number; arc: number; vitesse: number } {
  const S = c.invasion.serpent
  const E = S.attaques.etreinte
  const queue = vivants[vivants.length - 1]
  const k = Math.max(0, Math.min(1, (vivants.length - 1) / S.anneaux))
  const breche = E.breche[0] + (E.breche[1] - E.breche[0]) * (1 - k)
  const arc = Math.PI * 2 * (1 - breche)
  const L = placeDuSegment(S, queue.segment?.rang ?? 0) + rayonDe(c, queue)
  return { r: Math.max(E.rayonMin, (L / arc) * E.ampleur), arc, vitesse: E.vitesse + (E.vitesseSeul - E.vitesse) * (1 - k) }
}
/**
 * LE LÉVIATHAN (voir `invasion.serpent`) : sa tête nage autour du vaisseau — ou mène une attaque —, ses anneaux suivent sa
 * trace ; seul le dernier en vie est vulnérable ; son corps mord au contact.
 */
function menerLeSerpent(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const se = m.serpent
  if (se === undefined) return
  const S = c.invasion.serpent
  const A = S.attaques
  const vivants = se.ids.map((id) => m.ennemis.find((e) => e.id === id)).filter((e): e is Ennemi => e !== undefined)
  if (vivants.length === 0) {
    m.serpent = undefined
    return
  }
  // (SEUL LE DERNIER EN VIE EST VULNÉRABLE ; les autres, invincibles, retrouvent leur vie)
  // (… TOUS, TANT QU'IL NAÎT DU TROU NOIR — voir `invasion.serpent.trou`)
  vivants.forEach((e, k) => {
    e.invincible = k < vivants.length - 1 || se.naissance !== undefined ? true : undefined
    if (e.invincible === true) (e.pv = e.segment!.pvMax), dissiperLesEtats(e)
  })
  const tete = vivants[0].segment!.rang === 0 ? vivants[0] : null
  // SA PHASE (voir `serpent.attaques.phases`) : au nombre de ses anneaux en vie ; quand elle change, il le dit
  const anneauxEnVie = vivants.length - (tete !== null ? 1 : 0)
  const phase: 1 | 2 | 3 = anneauxEnVie === 0 ? 3 : anneauxEnVie > S.anneaux * A.phases.moitie ? 1 : 2
  if (se.phase !== undefined && phase > se.phase) {
    const o = (tete ?? vivants[0]).corps
    ev.push({ type: 'serpentPhase', id: (tete ?? vivants[0]).id, x: o.x, y: o.y, phase })
  }
  se.phase = phase
  // SA CIBLE (voir `serpent.cible`) : à plusieurs, le suivant des vaisseaux en vol à portée, toutes les `tenue` secondes, entre
  // deux attaques ; seul, le vaisseau
  const volants = vaisseauxEnVol(m)
  {
    const o = (tete ?? vivants[0]).corps
    const aPortee = volants.filter((x) => Math.hypot(x.v.x - o.x, x.v.y - o.y) <= S.cible.portee)
    const libre = tete === null || tete.attaque === undefined
    if (se.cible === undefined || !volants.some((x) => x.k === se.cible!.k) || (libre && m.t >= se.cible.jusque)) {
      const choix = aPortee.length > 0 ? aPortee : volants
      if (choix.length > 0) se.cible = { k: choix[(choix.findIndex((x) => x.k === se.cible?.k) + 1) % choix.length].k, jusque: m.t + S.cible.tenue }
    }
  }
  const cib = volants.find((x) => x.k === se.cible?.k)
  const v = cib?.v ?? m.vaisseau
  const enVol = cib !== undefined
  // LA QUEUE : SON BOULET, HORS DU CYCLE DE LA TÊTE (Keko, 12/12 — voir `serpent.attaques.boulet`) ; étourdi, sorti du vol, ou
  // l'anneau qui chargeait détruit, il est perdu
  {
    const B = A.boulet
    const queue = vivants[vivants.length - 1]
    const etourdi = tete !== null && (tete.figeA ?? -1) > m.t
    se.bouletA ??= m.t + B.premiere
    if (se.naissance !== undefined) se.bouletA = Math.max(se.bouletA, m.t + B.premiere)
    // (… PLUS DE BOULET, LA TÊTE SEULE : plus de queue — voir `serpent.attaques.phases`)
    if (se.boulet !== undefined && (etourdi || !enVol || se.boulet.id !== queue.id || phase === 3)) (se.boulet = undefined), (se.bouletA = m.t + B.recharge)
    if (se.boulet === undefined) {
      if (enVol && !etourdi && phase < 3 && se.naissance === undefined && m.t >= se.bouletA && volants.some((x) => Math.hypot(x.v.x - queue.corps.x, x.v.y - queue.corps.y) <= B.portee)) {
        se.boulet = { depuis: m.t, id: queue.id }
        ev.push({ type: 'bouletSeCharge', id: queue.id, x: queue.corps.x, y: queue.corps.y })
      }
    } else if (m.t - se.boulet.depuis >= B.prepare) {
      // (IL PART : de la queue, droit sur le vaisseau — à plusieurs, le plus proche d'elle)
      queue.crachatA = m.t
      const vq = volants.reduce<Vaisseau>((p, x) => (Math.hypot(x.v.x - queue.corps.x, x.v.y - queue.corps.y) < Math.hypot(p.x - queue.corps.x, p.y - queue.corps.y) ? x.v : p), v)
      const a0 = Math.atan2(vq.y - queue.corps.y, vq.x - queue.corps.x)
      m.tirs.push({ id: m.prochainId++, x: queue.corps.x, y: queue.corps.y, vx: Math.cos(a0) * B.vitesse, vy: Math.sin(a0) * B.vitesse, vie: B.vie, degats: c.invasion.morsure * B.degats * faiblesseDe(c, m, queue), arme: 'crachat', gros: B.gros, transperce: { roches: [], vaisseau: false, horsDeVue: B.horsDeVue } })
      ev.push({ type: 'serpentTire', id: queue.id, x: queue.corps.x, y: queue.corps.y, dx: Math.cos(a0), dy: Math.sin(a0), gros: true })
      ;(se.boulet = undefined), (se.bouletA = m.t + B.recharge)
    }
  }
  // LA TÊTE : elle nage, ou mène son attaque
  if (tete !== null) {
    const b = tete.corps
    const dj = Math.hypot(v.x - b.x, v.y - b.y) || 1
    const fige = (tete.figeA ?? -1) > m.t
    tete.attaqueA ??= m.t + A.premiere
    // (il naît du trou noir : pas d'attaque ; immobile tant que le trou s'emballe, puis il en sort, plus vite — voir
    // `menerLeTrouNoir`)
    const nait = se.naissance !== undefined
    const attend = nait && m.t < se.naissance!.debut
    if (nait) tete.attaqueA = Math.max(tete.attaqueA, m.t + A.premiere)
    let vitesse = attend ? 0 : S.vitesseNage * (nait ? S.trou.vitesse : A.phases.nage[phase - 1])
    let vers: number | null = null
    const at = tete.attaque
    if (fige) {
      tete.attaque = undefined
      vitesse = 0
    } else if (at === undefined) {
      // (il tourne autour du vaisseau, à son orbite ; une attaque à son heure, tour à tour)
      se.tour += dt * 0.35
      const ox = v.x + Math.cos(se.tour) * S.orbite
      const oy = v.y + Math.sin(se.tour) * S.orbite
      vers = Math.atan2(oy - b.y, ox - b.x)
      // (… LA TÊTE SEULE, LOIN, REVIENT DROIT SUR SA CIBLE — voir `serpent.attaques.phases` : au bout de ses courses, elle
      // s'éloignait encore en suivant son orbite)
      if (phase === 3 && dj > S.orbite * 2) vers = Math.atan2(v.y - b.y, v.x - b.x)
      if (enVol && m.t >= tete.attaqueA && !(phase === 3 && (tete.coups ?? 0) % 2 === 1 && dj > A.souffle.tete.portee)) {
        const n = tete.coups ?? 0
        // (TROIS ATTAQUES : le boulet de la queue n'en est plus — voir `serpent.attaques.boulet`)
        // (… L'ÉTREINTE TANT QU'IL A UN CORPS ; LA TÊTE SEULE, la charge et le rayon — voir `serpent.attaques.phases`)
        const sorte = phase === 3 ? (['charge', 'large'] as const)[n % 2] : (['etreinte', 'salve', 'large'] as const)[n % 3]
        tete.coups = n + 1
        // (LE RAYON, À SON CORPS — voir `serpent.attaques.souffle`)
        const SO = A.souffle
        const prep = sorte === 'charge' ? A.charge.prepare : sorte === 'etreinte' ? A.etreinte.prepare : sorte === 'salve' ? A.salve.prepare : phase === 3 ? SO.tete.prepare : SO.prepare + SO.parAnneau.prepare * anneauxEnVie
        tete.attaque = { sorte, phase: 'prepare', depuis: m.t, dx: (v.x - b.x) / dj, dy: (v.y - b.y) / dj, x0: b.x, y0: b.y, touche: false, vagues: 0, prep }
        if (sorte === 'large')
          Object.assign(tete.attaque, phase === 3 ? { longueur: SO.tete.longueur, largeur: SO.tete.largeur, degats: SO.tete.degats, sens: n % 4 < 2 ? 1 : -1 } : { longueur: SO.longueur, largeur: SO.largeur + SO.parAnneau.largeur * anneauxEnVie, degats: SO.degats + SO.parAnneau.degats * anneauxEnVie })
        // (L'ÉTREINTE : son cercle à son corps, son sens — l'un puis l'autre —, et d'où il y entre — voir `cercleDeLEtreinte`)
        if (sorte === 'etreinte') Object.assign(tete.attaque, { cible: { x: v.x, y: v.y }, cercle: cercleDeLEtreinte(c, vivants), sens: Math.floor(n / 3) % 2 === 0 ? 1 : -1, angle: Math.atan2(b.y - v.y, b.x - v.x) })
        ev.push({ type: 'colossePrepare', id: tete.id, sorte: sorte === 'salve' ? 'salve' : 'charge', x: b.x, y: b.y, attaque: sorte })
      }
    } else {
      const age = m.t - at.depuis
      const prep = at.prep ?? 1
      if (at.phase === 'prepare') {
        // (il ralentit et se tourne vers sa cible ; la bande vise où sera le vaisseau, puis se fige)
        vitesse = S.vitesseNage * 0.35
        const R = at.sorte === 'charge' ? A.charge : at.sorte === 'large' ? { verrou: Math.min(A.souffle.verrou, prep / 2) } : at.sorte === 'etreinte' ? A.etreinte : null
        if (R !== null && age < prep - R.verrou) {
          const reste = (prep - age) * A.anticipe
          const px = v.x + v.vx * reste - b.x
          const py = v.y + v.vy * reste - b.y
          const d = Math.hypot(px, py) || 1
          at.dx = px / d
          at.dy = py / d
          // (L'ÉTREINTE : son cercle suit la cible, et reste dans l'arène)
          if (at.sorte === 'etreinte') {
            let cx = v.x + v.vx * reste
            let cy = v.y + v.vy * reste
            const dc = Math.hypot(cx, cy)
            const max = c.arene.rayon - (at.cercle?.r ?? 0) - 40
            if (c.arene.active && dc > max) (cx *= max / dc), (cy *= max / dc)
            at.cible = { x: cx, y: cy }
          }
        }
        // (… et le point d'où il y entre, en face de sa tête — fixé quand il part)
        if (at.sorte === 'etreinte' && at.cible !== undefined) at.angle = Math.atan2(b.y - at.cible.y, b.x - at.cible.x)
        vers = Math.atan2(at.dy, at.dx)
        if (age >= prep) {
          at.phase = 'agit'
          at.depuis = m.t
          at.x0 = b.x
          at.y0 = b.y
          if (at.sorte === 'charge' || at.sorte === 'etreinte') ev.push({ type: 'colosseCharge', id: tete.id, x: b.x, y: b.y })
          if (at.sorte === 'etreinte') (at.tourne = false), (at.roches = [])
          if (at.sorte === 'large' && phase === 3) {
            // (LA TÊTE SEULE : son rayon BALAIE — il part d'un côté de la visée, voir la phase `agit`)
            const a0 = Math.atan2(at.dy, at.dx) - (at.sens ?? 1) * (A.souffle.tete.balayage / 2)
            at.angle = a0
            at.dx = Math.cos(a0)
            at.dy = Math.sin(a0)
            at.roches = []
            se.cap = a0
            const r0 = rayonDe(c, tete) * A.souffle.depuis
            ev.push({ type: 'rayonTire', id: tete.id, x: b.x + Math.cos(se.cap) * r0, y: b.y + Math.sin(se.cap) * r0, dx: at.dx, dy: at.dy, longueur: at.longueur ?? A.souffle.tete.longueur, largeur: at.largeur })
          } else if (at.sorte === 'large') {
            // (LE SOUFFLE, instantané, de sa gueule)
            const r0 = rayonDe(c, tete) * A.souffle.depuis
            const x0 = b.x + Math.cos(se.cap) * r0
            const y0 = b.y + Math.sin(se.cap) * r0
            // (… CHACUN DANS SA BANDE — Keko, 12/12 : seul le premier pilote était blessé)
            for (const x of volants) {
              const px = x.v.x - x0
              const py = x.v.y - y0
              const s = px * at.dx + py * at.dy
              if (s >= -c.rayon && s <= (at.longueur ?? A.souffle.longueur) + c.rayon && Math.abs(px * at.dy - py * at.dx) <= (at.largeur ?? A.souffle.largeur) / 2 + c.rayon) blesserLePilote(c, m, x.k, x.v.x, x.v.y, c.invasion.morsure * (at.degats ?? A.souffle.degats) * faiblesseDe(c, m, tete), ev)
            }
            ev.push({ type: 'rayonTire', id: tete.id, x: x0, y: y0, dx: at.dx, dy: at.dy, longueur: at.longueur ?? A.souffle.longueur, largeur: at.largeur ?? A.souffle.largeur })
            ;(at.phase = 'repos'), (at.depuis = m.t)
          }
        }
      } else if (at.phase === 'agit' && at.sorte === 'charge') {
        // (LA CHARGE : il file droit dans son couloir ; la tête qui percute le vaisseau le frappe, une fois — la tête seule)
        vitesse = A.charge.vitesse
        vers = Math.atan2(at.dy, at.dx)
        se.cap = vers
        // (… CHACUN QU'ELLE PERCUTE, une fois par course — Keko, 12/12)
        for (const x of volants)
          if (!(at.roches ?? []).includes(-1 - x.k) && Math.hypot(x.v.x - b.x, x.v.y - b.y) <= rayonDe(c, tete) + c.rayon) (at.roches ??= []).push(-1 - x.k), blesserLePilote(c, m, x.k, x.v.x, x.v.y, c.invasion.morsure * A.charge.degats * faiblesseDe(c, m, tete), ev)
        // (elle s'arrête au bord de l'arène : il ne charge pas dans la tempête)
        const auBord = c.arene.active && Math.hypot(b.x, b.y) > c.arene.rayon - rayonDe(c, tete) && b.x * at.dx + b.y * at.dy > 0
        if (Math.hypot(b.x - at.x0, b.y - at.y0) >= A.charge.longueur || auBord) {
          // (ELLE ENCHAÎNE : une course de plus, retélégraphiée de là où il est arrivé — voir `charge.enchaine`)
          if (at.vagues + 1 < A.charge.enchaine) {
            at.vagues += 1
            at.phase = 'prepare'
            at.depuis = m.t
            at.prep = A.charge.prepareSuite
            at.touche = false
            at.roches = []
            ev.push({ type: 'colossePrepare', id: tete.id, sorte: 'charge', x: b.x, y: b.y })
          } else (at.phase = 'repos'), (at.depuis = m.t)
        }
      } else if (at.phase === 'agit' && at.sorte === 'etreinte') {
        // (L'ÉTREINTE — voir `serpent.attaques.etreinte` : il fonce à son point d'entrée, puis décrit son arc, la brèche
        // devant lui ; sa tête va droit au point voulu, son corps suit sa trace)
        const E = A.etreinte
        const ce = at.cible ?? { x: v.x, y: v.y }
        const C = at.cercle ?? cercleDeLEtreinte(c, vivants)
        if (at.tourne !== true) {
          const a0 = at.angle ?? Math.atan2(b.y - ce.y, b.x - ce.x)
          const ex = ce.x + Math.cos(a0) * C.r
          const ey = ce.y + Math.sin(a0) * C.r
          if (Math.hypot(ex - b.x, ey - b.y) <= E.approche * dt) {
            at.tourne = true
            at.parcouru = 0
          } else {
            se.cap = Math.atan2(ey - b.y, ex - b.x)
            vitesse = E.approche
          }
        }
        if (at.tourne === true) {
          // (le premier arc d'un trait, à `pose` ; puis il tourne à sa vitesse)
          const dq = Math.min(((at.parcouru ?? 0) < C.arc ? E.pose : C.vitesse) * dt, Math.max(C.vitesse * dt, (C.arc - (at.parcouru ?? 0)) * C.r)) / C.r
          at.parcouru = (at.parcouru ?? 0) + dq
          at.angle = (at.angle ?? 0) + (at.sens ?? 1) * dq
          const tx = ce.x + Math.cos(at.angle) * C.r
          const ty = ce.y + Math.sin(at.angle) * C.r
          se.cap = Math.atan2(ty - b.y, tx - b.x)
          vitesse = Math.hypot(tx - b.x, ty - b.y) / Math.max(1e-6, dt)
          // (IL TOURNE TANT QU'UN PILOTE N'EN EST PAS SORTI — Keko, 16/12 : « qu'il continue de tourner dans l'anneau tant
          // que le joueur n'est pas sorti » : son arc décrit au moins une fois, il s'arrête quand plus aucun n'est en deçà du
          // bord extérieur de l'anneau ; d'abord, l'arc décrit une fois, il repartait nager. Sa tête frappe une fois par tour)
          if (Math.floor(at.parcouru / (Math.PI * 2)) > Math.floor((at.parcouru - dq) / (Math.PI * 2))) at.roches = []
          const dedans = volants.some((x) => Math.hypot(x.v.x - ce.x, x.v.y - ce.y) < C.r + rayonDe(c, tete) + c.rayon)
          if (at.parcouru >= C.arc && !dedans) (at.phase = 'repos'), (at.depuis = m.t)
        }
        // (sa tête frappe chacun qu'elle percute, une fois)
        for (const x of volants)
          if (!(at.roches ?? []).includes(-1 - x.k) && Math.hypot(x.v.x - b.x, x.v.y - b.y) <= rayonDe(c, tete) + c.rayon) (at.roches ??= []).push(-1 - x.k), blesserLePilote(c, m, x.k, x.v.x, x.v.y, c.invasion.morsure * E.degats * faiblesseDe(c, m, tete), ev)
        // (au plus `duree` secondes : qu'il ne tourne pas sans fin s'il n'atteint pas son cercle, ou si l'on reste dedans)
        if (age > E.duree) (at.phase = 'repos'), (at.depuis = m.t)
      } else if (at.phase === 'agit' && at.sorte === 'large') {
        // (LE RAYON QUI BALAIE, LA TÊTE SEULE : immobile, il tourne avec son rayon, qui blesse chacun qu'il touche une fois)
        vitesse = 0
        const T = A.souffle.tenue
        const u = Math.min(1, age / T)
        const a = (at.angle ?? 0) + (at.sens ?? 1) * A.souffle.tete.balayage * u * u * (3 - 2 * u)
        at.dx = Math.cos(a)
        at.dy = Math.sin(a)
        se.cap = a
        const r0 = rayonDe(c, tete) * A.souffle.depuis
        const x0 = b.x + Math.cos(a) * r0
        const y0 = b.y + Math.sin(a) * r0
        const L = at.longueur ?? A.souffle.tete.longueur
        for (const x of volants) {
          if ((at.roches ?? []).includes(-1 - x.k)) continue
          const px = x.v.x - x0
          const py = x.v.y - y0
          const s2 = px * at.dx + py * at.dy
          if (s2 >= -c.rayon && s2 <= L + c.rayon && Math.abs(px * at.dy - py * at.dx) <= (at.largeur ?? A.souffle.tete.largeur) / 2 + c.rayon) (at.roches ??= []).push(-1 - x.k), blesserLePilote(c, m, x.k, x.v.x, x.v.y, c.invasion.morsure * (at.degats ?? A.souffle.tete.degats) * faiblesseDe(c, m, tete), ev)
        }
        if (age >= T) (at.phase = 'repos'), (at.depuis = m.t - T)
      } else if (at.phase === 'agit' && at.sorte === 'salve') {
        // (LA SALVE DORSALE : chaque anneau crache vers le vaisseau, l'un après l'autre, de la tête à la queue)
        while (at.vagues < vivants.length && age >= at.vagues * A.salve.pas) {
          const e = vivants[at.vagues]
          e.crachatA = m.t
          const a0 = Math.atan2(v.y - e.corps.y, v.x - e.corps.x)
          m.tirs.push({ id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: Math.cos(a0) * A.salve.vitesse, vy: Math.sin(a0) * A.salve.vitesse, vie: A.salve.vie, degats: c.invasion.morsure * A.salve.degats * faiblesseDe(c, m, e), arme: 'crachat', gros: A.salve.gros })
          ev.push({ type: 'serpentTire', id: e.id, x: e.corps.x, y: e.corps.y, dx: Math.cos(a0), dy: Math.sin(a0) })
          at.vagues += 1
        }
        if (at.vagues >= vivants.length) (at.phase = 'repos'), (at.depuis = m.t)
      } else if (at.sorte === 'large' && age < A.souffle.tenue) {
        // (LE SOUFFLE : immobile tant que le rayon est là, le corps aussi)
        vitesse = 0
      } else if (age >= A.repos + (at.sorte === 'large' ? A.souffle.tenue : 0)) {
        // (… DEUX PAR DEUX, ENTAMÉ ; VITE, LA TÊTE SEULE — voir `serpent.attaques.phases`)
        tete.attaque = undefined
        tete.attaqueA = m.t + (phase === 3 ? A.phases.pauseTete : phase === 2 && (tete.coups ?? 0) % 2 === 1 ? A.phases.enchaine : A.pause)
      }
    }
    // (il tourne vers son cap voulu, de `virage` au plus — la charge, droit ; et reste dans l'arène)
    if (c.arene.active && vitesse > 0 && Math.hypot(b.x, b.y) > c.arene.rayon - 120) vers = Math.atan2(-b.y, -b.x)
    if (vers !== null && !attend && !(at?.phase === 'agit' && (at.sorte === 'charge' || at.sorte === 'etreinte' || at.sorte === 'large'))) {
      const ec = Math.atan2(Math.sin(vers - se.cap), Math.cos(vers - se.cap))
      se.cap += Math.sign(ec) * Math.min(Math.abs(ec), S.virage * dt * (at?.phase === 'prepare' ? 2.5 : 1) * (phase === 3 ? 2.5 : 1))
    }
    tete.corps = { ...b, x: b.x + Math.cos(se.cap) * vitesse * dt, y: b.y + Math.sin(se.cap) * vitesse * dt, vx: Math.cos(se.cap) * vitesse, vy: Math.sin(se.cap) * vitesse, cap: se.cap }
    // (la trace : un point tous les 3 parcourus)
    const p0 = se.trace[0]
    let d0 = Math.hypot(tete.corps.x - p0.x, tete.corps.y - p0.y)
    while (d0 >= 3) {
      const u = 3 / d0
      const q = se.trace[0]
      se.trace.unshift({ x: q.x + (tete.corps.x - q.x) * u, y: q.y + (tete.corps.y - q.y) * u })
      d0 -= 3
    }
    const garde = Math.ceil((S.ecart * (S.anneaux + 2)) / 3) + 2
    if (se.trace.length > garde) se.trace.length = garde
  }
  // LES ANNEAUX : chacun à sa place sur la trace, tourné vers celui d'avant
  // (… RESSERRÉS TANT QU'ILS NAISSENT — Keko, 30/11 : « avec le grossissement des anneaux, certains ne touchent pas les
  // autres car ils sont rétrécis ; resserrer un peu leur position durant l'apparition » : l'écart entre deux segments est
  // multiplié par la moyenne de leurs tailles — au moins 0,15, qu'ils ne s'empilent pas)
  const placeIci = new Map<number, number>()
  if (se.naissance !== undefined) {
    const parRang = new Map(vivants.map((e) => [e.segment!.rang, e]))
    const taille = (k: number): number => parRang.get(k)?.segment!.croissance ?? 0
    let d = 0
    for (let k = 1; k <= S.anneaux; k++) {
      d += (placeDuSegment(S, k) - placeDuSegment(S, k - 1)) * Math.max(0.15, (taille(k - 1) + taille(k)) / 2)
      placeIci.set(k, d)
    }
  }
  for (const e of vivants) {
    const k = e.segment!.rang
    if (k === 0 && tete !== null) continue
    const i = Math.min(se.trace.length - 1, Math.round((placeIci.get(k) ?? placeDuSegment(S, k)) / 3))
    const q = se.trace[i]
    const avant = se.trace[Math.max(0, i - 2)]
    e.corps = { ...e.corps, x: q.x, y: q.y, vx: 0, vy: 0, cap: Math.atan2(avant.y - q.y, avant.x - q.x) }
  }
  // (NÉ DU TROU NOIR : chacun garde la plus grande taille qu'il a eue — voir `croissanceDuSegment`)
  if (se.naissance !== undefined) for (const e of vivants) e.segment!.croissance = croissanceDuSegment(c, m, e)
  // SON CORPS MORD AU CONTACT, une fois par `cadenceMorsure` par segment
  // (… PAS TANT QU'IL SORT DU TROU NOIR — Keko, 12/12 : « que le boss et le trou noir ne blessent pas le joueur tant que
  // l'animation n'est pas finie, la hitbox est bizarre pendant » : un anneau sorti mordait déjà pendant que les autres
  // grandissaient encore ; le trou, lui, ne blesse pas)
  // (… CHACUN QU'IL TOUCHE — Keko, 12/12 : seul le premier pilote était mordu)
  if (se.naissance === undefined)
    for (const e of vivants)
      for (const x of volants)
        if (croissanceDuSegment(c, m, e) >= 1 && Math.hypot(x.v.x - e.corps.x, x.v.y - e.corps.y) <= rayonDe(c, e) + c.rayon && m.t >= (e.mordA ?? 0)) {
          e.mordA = m.t + c.invasion.cadenceMorsure
          blesserLePilote(c, m, x.k, x.v.x, x.v.y, c.invasion.morsure * S.morsure * faiblesseDe(c, m, e), ev)
        }
}
/** Le vaisseau en vol le plus loin de `b`, et sa distance (seul : le sien). */
function plusLoinDe(m: Monde, b: Vecteur): { k: number; v: Vaisseau; d: number } | null {
  let r: { k: number; v: Vaisseau; d: number } | null = null
  for (const x of vaisseauxEnVol(m)) {
    const d = Math.hypot(x.v.x - b.x, x.v.y - b.y)
    if (r === null || d > r.d) r = { ...x, d }
  }
  return r
}
/** Blesse le pilote `k` : celui de ce tour tout de suite, un autre à son tour (voir `avancerLEquipage`). */
function blesserLePilote(c: ConfigVaisseau, m: Monde, k: number, x: number, y: number, degats: number, ev: Evenement[]): void {
  if (m.equipage === undefined || k === m.equipage.actif) encaisser(c, m, x, y, degats, ev)
  else m.equipage.pilotes[k].morsures.push({ x, y, degats })
}
/** LES COLOSSES (voir `invasion.colosse`) : le prochain naît à son heure, un seul à la fois ; leur jauge fond sans contrôle. */
function menerLesColosses(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const co = c.invasion.colosse
  if (!c.invasion.active || !c.invasion.sansPortail || m.phase !== 'vol') return
  m.prochainColosseA ??= co.premier
  m.prochainColosseNiveau ??= co.apparait
  // (il compte dans le plafond des vivants du flot : au plafond, il attend une place ; pendant le boss de la partie, rien)
  if (!co.seulEnEvenement && m.progression?.enCours?.sorte !== 'boss' && m.t >= m.prochainColosseA && m.invasion.niveau >= m.prochainColosseNiveau && m.ennemis.filter((e) => e.asteroide === undefined).length < vivantsMaxDe(c, m)) {
    m.prochainColosseA = m.t + co.tous
    m.prochainColosseNiveau = m.invasion.niveau + co.tousNiveaux
    // (… À TOUR DE RÔLE, LE COLOSSE ET LE SPECTRE — voir `colosse.ordre`)
    if (!m.ennemis.some((e) => e.sorte === 'colosse' || e.sorte === 'spectre' || e.sorte === 'citadelle')) {
      const ordre = co.ordre
      faireNaitreUnInsecte(c, m, ev, ordre[(m.grandsNes ?? 0) % ordre.length])
      m.grandsNes = (m.grandsNes ?? 0) + 1
    }
  }
  for (const e of m.ennemis) if (e.grand === true && (e.stagger ?? 0) > 0 && m.t - (e.staggerA ?? -1e9) > co.stagger.repit) e.stagger = Math.max(0, (e.stagger ?? 0) - co.stagger.fonte * dt)
}
/**
 * UN CONTRÔLE SUR UN GRAND (voir `invasion.colosse`) : il ne le contrôle pas, il remplit sa jauge de `quantite` ; pleine,
 * le grand est étourdi `duree` secondes et elle repart de zéro. Étourdi, rien ne la remplit.
 */
function ebranler(c: ConfigVaisseau, m: Monde, e0: Ennemi, quantite: number, ev: Evenement[]): void {
  const st = c.invasion.colosse.stagger
  if (e0.grand !== true || sousSonBouclier(e0)) return
  // (LE LÉVIATHAN N'A QU'UNE JAUGE, CELLE DE SA TÊTE — Keko, 10/12 : « quand je tapais sur les segments du boss, je ne
  // faisais pas du tout monter la barre de stagger » : chaque segment remplissait la sienne, que rien ne montrait, et la
  // tête, invincible tant qu'il reste des segments, refusait tout. Un segment vulnérable touché remplit la jauge de la
  // tête — c'est elle qui nage et attaque, c'est elle que l'étourdissement fige ; sans tête, le premier segment en vie)
  const e = e0.sorte === 'serpent' && m.serpent !== undefined ? (m.serpent.ids.map((id) => m.ennemis.find((x) => x.id === id)).find((x) => x !== undefined) ?? e0) : e0
  if ((e.figeA ?? -1) > m.t) return
  e.stagger = (e.stagger ?? 0) + quantite
  e.staggerA = m.t
  if (e.stagger < st.max) return
  e.stagger = 0
  e.figeA = m.t + st.duree
  e.stunA = m.t + st.duree
  e.fige = 'etourdi'
  ev.push({ type: 'fige', id: e.id, x: e.corps.x, y: e.corps.y, sorte: 'etourdi' })
  ev.push({ type: 'stagger', id: e.id, x: e.corps.x, y: e.corps.y })
}
/**
 * L'EXPLOSION D'UNE LARVE BLESSE LES INSECTES DE SA ZONE (voir `invasion.larve`) — pas elle-même (`sauf`) — ET LES ROCHES
 * (Keko, 29/11 : « que les projectiles et les kamikazes endommagent les astéroïdes » : une roche y perd ce que vaut sa
 * morsure, comme sous un tir ennemi — voir `derive.tirEnnemi`).
 */
function soufflerLesInsectes(c: ConfigVaisseau, m: Monde, x: number, y: number, ev: Evenement[], sauf?: Ennemi): void {
  const ex = c.invasion.larve.explosion
  const degats = c.ennemi.pv * c.invasion.cornu.vie * vieAPlusieurs(c, m)
  // (en morsures : `invasion.morsure` est multipliée par la vie des vaisseaux au vortex — voir les traits ennemis)
  const auxRoches = c.invasion.larve.morsure * c.derive.tirEnnemi
  for (const o of [...m.ennemis]) {
    if (o === sauf || Math.hypot(o.corps.x - x, o.corps.y - y) > ex.rayon + (o.asteroide !== undefined ? o.asteroide.rayon : rayonDe(c, o))) continue
    // (SOUS UN BOUCLIER — un gardien, un segment protégé du Léviathan —, l'explosion ne l'entame pas, même si elle abat le
    // gardien au même instant : il était protégé quand elle a soufflé — Keko, 03/12)
    if (o.invincible === true) continue
    if (o.asteroide !== undefined) o.horsArmeA = m.t
    blesser(m, o, o.asteroide !== undefined ? auxRoches : degats, 'kamikaze')
    ev.push({ type: 'ennemiTouche', id: o.id, x: o.corps.x, y: o.corps.y, critique: false })
    if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
  }
}
/** LES CADAVRES DES LARVES EXPLOSIVES (voir `invasion.larve`) : leur délai passé, ils explosent comme elle — le vaisseau dans la zone encaisse. */
function menerLesLarvesMortes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const I = c.invasion
  const ex = I.larve.explosion
  for (let k = m.larvesMortes.length - 1; k >= 0; k--) {
    const l = m.larvesMortes[k]
    if (m.t - l.amorceA < ex.delai) continue
    m.larvesMortes.splice(k, 1)
    const cible = cibleDeLInsecte(m, l)
    const touche = cible !== null && Math.hypot(cible.v.x - l.x, cible.v.y - l.y) <= ex.rayon
    ev.push({ type: 'larveExplose', x: l.x, y: l.y, rayon: ex.rayon, touche })
    soufflerLesInsectes(c, m, l.x, l.y, ev)
    if (!touche) continue
    const degats = I.morsure * I.larve.morsure * (l.faible ?? 1)
    if (m.equipage === undefined || cible!.k === m.equipage.actif) encaisser(c, m, cible!.v.x, cible!.v.y, degats, ev)
    else m.equipage.pilotes[cible!.k].morsures.push({ x: cible!.v.x, y: cible!.v.y, degats })
  }
}

/** Ce que fait un ennemi pendant `dt` : il chasse le joueur s'il le voit, sinon il mine la roche la plus proche de lui. Rend ses chocs. */
function conduireLEnnemi(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number, ev: Evenement[]): Choc[] {
  if (e.asteroide !== undefined) {
    // (une roche d'une tempête est menée le long de sa droite — voir `menerLesAverses`)
    if (e.averse === undefined) deriver(c, m, e, dt)
    return []
  }
  // (TENU PAR UNE VRILLE, un petit ne bouge plus, ne mord ni ne tire — voir `Arme.vrille`)
  if ((e.tenuA ?? -1) > m.t && e.grand !== true) {
    e.corps = { ...e.corps, vx: 0, vy: 0 }
    return []
  }
  if (c.invasion.active) return conduireLInsecte(c, m, e, dt, ev)
  const v = m.vaisseau
  const b = e.corps
  const dxj = v.x - b.x
  const dyj = v.y - b.y
  const dj = Math.hypot(dxj, dyj) || 1
  let direction: Vecteur = { x: 0, y: 0 }
  e.forage = null
  const charge = e.butin >= c.ennemi.fuit
  if (charge && (dj <= c.ennemi.voit || (e.fait === 'fuit' && dj <= c.ennemi.lache)) && m.phase === 'vol') {
    // LA FUITE : chargé, il protège son butin — plein gaz à l'opposé du joueur, sans tirer (Keko : « avec beaucoup de
    // ressources, ils fuient le joueur ») ; hors de vue, il retourne miner
    e.fait = 'fuit'
    e.roche = null
    direction = { x: -dxj / dj, y: -dyj / dj }
  } else if (!charge && (dj <= c.ennemi.voit || (m.extraction > 0 && dj <= c.ennemi.accourt)) && m.phase === 'vol') {
    // LA CHASSE : il se tient à distance du joueur (il s'approche s'il est loin, recule s'il est trop près), et tire avec
    // de l'avance — dès qu'il le voit, ou de plus loin quand une EXTRACTION est en cours (il accourt, sans tirer tant
    // qu'il ne le voit pas)
    e.fait = 'chasse'
    const ecart = dj - c.ennemi.tient
    const k = Math.max(-1, Math.min(1, ecart / 25))
    direction = { x: (dxj / dj) * k, y: (dyj / dj) * k }
    if (c.ennemi.armes.length > 0) {
      // SES ARMES, chacune à sa cadence et à sa portée — leurs premiers tirs décalés, pour qu'elles ne partent pas ensemble
      if (e.tirsA === undefined) e.tirsA = c.ennemi.armes.map((a, k) => m.t + 0.3 + (a.cadence * k) / c.ennemi.armes.length)
      const ca = Math.cos(b.cap)
      const sa = Math.sin(b.cap)
      c.ennemi.armes.forEach((a, k) => {
        if (m.t < e.tirsA![k] || dj > Math.min(a.portee, c.ennemi.voit)) return
        e.tirsA![k] = m.t + a.cadence
        // (sa bouche, sur le vaisseau, si le rendu l'a posée ; sinon le bord, vers la cible)
        const x0 = a.bouche === undefined ? b.x : b.x + a.bouche.x * ca - a.bouche.y * sa
        const y0 = a.bouche === undefined ? b.y : b.y + a.bouche.x * sa + a.bouche.y * ca
        const temps = dj / a.vitesse
        const angle = Math.atan2(v.y + v.vy * temps - y0, v.x + v.vx * temps - x0) + (tire(m.graine, m.prochainId, 9) - 0.5) * 2 * a.dispersion
        m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(angle) * a.vitesse, vy: Math.sin(angle) * a.vitesse, vie: a.vie, degats: a.degats * c.ennemi.partDesDegats, guide: a.guide, arme: a.id })
        ev.push({ type: 'tir', x: x0, y: y0 })
      })
    } else if (m.t >= e.tirA && dj <= c.ennemi.voit) {
      e.tirA = m.t + c.ennemi.cadence
      const temps = dj / c.ennemi.vitesseTir
      const cx = v.x + v.vx * temps - b.x
      const cy = v.y + v.vy * temps - b.y
      // un peu de dispersion, tirée du monde : un joueur qui bouge peut esquiver, un joueur immobile n'est pas touché à tous les coups
      const angle = Math.atan2(cy, cx) + (tire(m.graine, m.prochainId, 9) - 0.5) * 2 * c.ennemi.dispersion
      const x0 = b.x + Math.cos(angle) * (c.ennemi.rayon + 3)
      const y0 = b.y + Math.sin(angle) * (c.ennemi.rayon + 3)
      m.tirs.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(angle) * c.ennemi.vitesseTir, vy: Math.sin(angle) * c.ennemi.vitesseTir, vie: c.ennemi.vieTir })
      ev.push({ type: 'tir', x: x0, y: y0 })
    }
  } else {
    // LA MINE : sa roche, ou la plus proche de lui ; il s'en approche à portée de laser, puis la creuse ; sans roche, il dérive vers le joueur
    e.fait = 'mine'
    let roche: Asteroide | null = null
    if (e.roche !== null && !m.detruits.has(e.roche)) roche = asteroidesVisibles(c, m, b.x, b.y, c.ennemi.cherche + c.champ.rayonMax).find((a) => a.id === e.roche) ?? null
    if (roche === null) {
      // la roche la plus proche de LUI, parmi celles où il RÔDE (à `rode` du joueur, hors écran) : il mine là où il est et on
      // le croise (venir exprès dans le coin du joueur le rendait « trop présent » ; sans laisse, il se perdait)
      let meilleure: Asteroide | null = null
      let dmin = Infinity
      for (const r of asteroidesVisibles(c, m, b.x, b.y, c.ennemi.cherche + c.champ.rayonMax)) {
        const dv = Math.hypot(r.x - v.x, r.y - v.y) - r.rayon
        if (dv > c.ennemi.rode || (charge && dv < c.ennemi.lache)) continue // (chargé : pas de roche à portée de vue du joueur)
        const d = Math.hypot(r.x - b.x, r.y - b.y) - r.rayon
        if (d <= c.ennemi.cherche && d < dmin) (dmin = d), (meilleure = r)
      }
      roche = meilleure
      e.roche = roche?.id ?? null
    }
    // sans roche à miner autour de lui où il rôde, il revient vers le joueur — chargé, il reste au large
    if (roche === null) {
      if (!charge) direction = { x: (dxj / dj) * 0.7, y: (dyj / dj) * 0.7 }
      else if (dj < c.ennemi.lache) direction = { x: -dxj / dj, y: -dyj / dj }
    }
    else {
      const dx = roche.x - b.x
      const dy = roche.y - b.y
      const d = Math.hypot(dx, dy) - roche.rayon
      if (d > c.forage.portee - 12) {
        const k = Math.min(1, (d - (c.forage.portee - 12)) / 30 + 0.3)
        direction = { x: (dx / (d + roche.rayon)) * k, y: (dy / (d + roche.rayon)) * k }
      } else {
        // à portée : il freine (pousse contre sa vitesse) et creuse
        const vit = Math.hypot(b.vx, b.vy)
        if (vit > 4) direction = { x: (-b.vx / vit) * Math.min(1, vit / 30), y: (-b.vy / vit) * Math.min(1, vit / 30) }
        e.forage = creuserLaRoche(c, m, roche, b, c.forage.debit * dt, ev)
        if (e.forage === null) e.roche = null
      }
    }
  }
  // il évite les roches qui ne sont pas la sienne : poussé à l'écart de celles qu'il frôle
  for (const r of asteroidesVisibles(c, m, b.x, b.y, c.collision.evite + c.champ.rayonMax)) {
    if (e.roche === r.id && e.fait === 'mine') continue
    const dx = b.x - r.x
    const dy = b.y - r.y
    const dist = Math.hypot(dx, dy) || 1
    const marge = dist - r.rayon - c.ennemi.rayon
    if (marge > c.collision.evite) continue
    const k = (1 - Math.max(0, marge) / c.collision.evite) * 1.3
    direction = { x: direction.x + (dx / dist) * k, y: direction.y + (dy / dist) * k }
  }
  const l = Math.hypot(direction.x, direction.y)
  if (l > 1) direction = { x: direction.x / l, y: direction.y / l }
  const r = voler(c, c.ennemi, b, dt, direction, m.detruits)
  e.corps = r.vaisseau
  // en chasse, le nez reste sur le joueur
  // EN CHASSE, SON NEZ TOURNE VERS LE JOUEUR À SA MANIABILITÉ, PLUS D'UN COUP (Keko, 14/11 : le cuirassé rival « se
  // retourne instantanément vers moi, et la pointe de son vaisseau suit mon chasseur à toute vitesse » — le cap était
  // posé droit sur le joueur à chaque pas, quelle que soit sa rotation)
  if (e.fait === 'chasse') {
    const ecart = ecartDAngle(b.cap, Math.atan2(dyj, dxj))
    e.corps = { ...e.corps, cap: b.cap + Math.sign(ecart) * Math.min(Math.abs(ecart), c.ennemi.rotation * dt) }
  }
  // ses chocs lui coûtent des points, et abîment la roche
  for (const choc of r.chocs) {
    // (un choc contre une roche non plus — voir `horsArmeA`)
    e.horsArmeA = m.t
    e.pv -= coutDuChoc(c, choc, c.collision.degatsEnnemi)
    abimerLaRoche(c, m, choc, coutDuChoc(c, choc, c.collision.degatsRoche), ev)
  }
  return r.chocs
}

/**
 * Fait avancer LE MONDE de `dt` secondes : le joueur (et ses chocs), son laser qui vise le plus proche, roche ou
 * ennemi, les ennemis qui minent ou chassent, leurs traits, les roches qui éclatent, les pépites aimantées et
 * ramassées. Modifie `m` en place ; rend les chocs du joueur et ce qui s'est passé.
 */
/** Le bouclier du joueur est levé (il lui reste au moins un point) : ses chocs n'abîment pas ce qu'il heurte. */
const sousBouclier = (c: ConfigVaisseau, m: Monde): boolean => c.bouclier.points > 0 && m.bouclier >= c.uniteDeVie

/**
 * LES VAISSEAUX SE HEURTENT (Keko : « fais en sorte que les vaisseaux collident entre eux ») : le joueur et un rival qui
 * se recouvrent sont écartés à mi-chemin, et s'ils se rapprochaient, ils échangent leur vitesse normale (même masse,
 * amortie par le rebond) ; au-delà du seuil de choc, chacun prend des dégâts comme contre une roche — LE RIVAL N'EN
 * PREND PAS si le bouclier du joueur est levé (Keko : pas de bélier). Rend faux si la partie est perdue.
 */
function heurterLesVaisseaux(c: ConfigVaisseau, m: Monde, ev: Evenement[]): boolean {
  // (revenu, il passe au travers — voir `invasion.retour` ; déphasé, plus — voir `dephasage`)
  if (m.t < m.renaitJusque) return true
  const v = m.vaisseau
  // (TOUCHÉ, IL TRAVERSE LES INSECTES le temps qu'il clignote — Keko, 22/11 : « quand on est touché on est invincible un
  // court instant ; je voudrais qu'on traverse aussi les ennemis » — voir `invulnerabilite` ; les roches l'arrêtent encore)
  const traverse = c.invasion.active && m.t < m.intouchableJusque
  for (const e of [...m.ennemis]) {
    if (traverse && e.asteroide === undefined) continue
    // (LE LÉVIATHAN QUI SORT DU TROU NOIR ne heurte pas — Keko, 12/12 : « la hitbox est bizarre pendant l'animation » : ses
    // anneaux, encore petits, heurtaient de toute leur taille)
    if (e.segment !== undefined && m.serpent?.naissance !== undefined) continue
    // (LE COLOSSE EN L'AIR, dans son bond, non plus)
    if (enLAir(e)) continue
    const b = e.corps
    const dx = b.x - v.x
    const dy = b.y - v.y
    const d = Math.hypot(dx, dy) || 0.001
    const minimum = c.rayon + rayonDe(c, e)
    if (d >= minimum) continue
    // (UNE ROCHE D'UNE TEMPÊTE : elle le frappe, sans rebond — voir `menerLesAverses`)
    if (e.averse !== undefined) continue
    // (UNE ROCHE QUI DÉRIVE : bien plus lourde que lui — il rebondit sur elle, elle ne dévie pas ; un choc franc lui coûte
    // `derive.choc` unités de vie, la roche n'a rien)
    if (e.asteroide !== undefined) {
      const nx = dx / d
      const ny = dy / d
      v.x -= nx * (minimum - d)
      v.y -= ny * (minimum - d)
      const vn = (b.vx - v.vx) * nx + (b.vy - v.vy) * ny
      if (vn < 0) {
        v.vx += (1 + c.rebond) * vn * nx
        v.vy += (1 + c.rebond) * vn * ny
        // (LA MAÎTRISE « MANIABILITÉ » : elles ne le heurtent plus — il rebondit sans dommage)
        if (-vn >= c.seuilChoc && e.asteroide.coffre !== true) encaisser(c, m, v.x + nx * c.rayon, v.y + ny * c.rayon, c.derive.choc * c.uniteDeVie * chocDesRoches(c), ev)
        if (m.phase !== 'vol') return false
      }
      continue
    }
    const nx = dx / d
    const ny = dy / d
    const recul = (minimum - d) / 2
    v.x -= nx * recul
    v.y -= ny * recul
    const vn = (b.vx - v.vx) * nx + (b.vy - v.vy) * ny
    let bx = b.x + nx * recul
    let by = b.y + ny * recul
    let bvx = b.vx
    let bvy = b.vy
    if (vn < 0) {
      const j = (-(1 + c.rebond) * vn) / 2
      v.vx -= j * nx
      v.vy -= j * ny
      bvx += j * nx
      bvy += j * ny
      const choc: Choc = { x: v.x + nx * c.rayon, y: v.y + ny * c.rayon, force: -vn, asteroide: -1 }
      const protege = sousBouclier(c, m)
      const contreJoueur = coutDuChoc(c, choc, c.collision.degatsCoque) * faiblesseDe(c, m, e)
      if (contreJoueur > 0) encaisser(c, m, choc.x, choc.y, contreJoueur, ev)
      const contreRival = protege ? 0 : coutDuChoc(c, choc, c.collision.degatsEnnemi)
      if (contreRival > 0) {
        blesser(m, e, contreRival, undefined) // (hors du tableau de la fin — Keko, 14/12 : « la collision, on s'en fout »)
        ev.push({ type: 'ennemiTouche', id: e.id, x: choc.x, y: choc.y, critique: false })
      }
    }
    e.corps = { ...b, x: bx, y: by, vx: bvx, vy: bvy }
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    if (m.phase !== 'vol') return false
  }
  return true
}

/**
 * Le joueur encaisse un coup. LE BOUCLIER EST DE LA VIE EN PLUS, DEVANT LA COQUE (Keko, 13/11 : « il peut être consommé
 * par des dégâts directement : si tu as 1 PV + 0,3 de bouclier et que tu prends 1 dégât, il te reste 0,3 PV ») : les
 * dégâts vident d'abord ce qu'il en reste, même une fraction en pleine recharge, et LE RESTE passe à la coque ; percée,
 * la partie est perdue. (Avant : un point entier de bouclier par coup, quel que soit le coup, et rien sous un point.)
 */
export function encaisser(c: ConfigVaisseau, m: Monde, x: number, y: number, degats0: number, ev: Evenement[]): void {
  // (encore intouchable depuis le dernier coup : celui-ci ne compte pas)
  if (m.t < m.intouchableJusque) return
  m.toucheA = m.t
  const degats = degats0
  // (UN COUP, BOUCLIER COMPRIS, ROMPT SES TENTACULES — voir `lacherLesOeufs`)
  lacherLesOeufs(c, m, m.equipage?.actif ?? 0, ev)
  let reste = degats
  if (c.bouclier.points > 0 && m.bouclier > 0) {
    const pris = Math.min(m.bouclier, reste)
    m.bouclier -= pris
    reste -= pris
    ev.push({ type: 'bouclier', x, y })
    // (LE BOUCLIER N'A PAS DE RÉPIT — Keko, 19/11 : « il ne faut pas que le bouclier bénéficie du clignotement et de
    // l'invincibilité après avoir été touché ; touché plusieurs fois d'affilée, il encaisse tous les dégâts ; l'invincibilité
    // ne concerne que le blindage » : tout bu par lui, le coup n'ouvre aucune invincibilité)
    if (reste <= 1e-9) return
  }
  // LE DÉPHASAGE (voir la configuration) : le coup qui atteindrait le blindage est annulé — sans invincibilité ni traversée
  // (`dephaseJusque` ne sert plus qu'au dessin)
  // (CHAQUE POINT EST UN TIRAGE À 1 %, comme le critique — Keko, 30/11 : « on ne calcule pas l'esquive à partir du taux
  // directement, on tente 1 % à la fois » : 8 points font 7,7 %, 100 en feraient 63 % ; voir `probaDeCritique`)
  // (… ET LE VESTIGE, l'objet des Yhg'tharr : sa chance en plus, consommée par ce coup, déphasé ou non — voir `ConfigVaisseau.vestige`)
  const vestige = m.vestigeBonus ?? 0
  if (vestige > 0) m.vestigeBonus = 0
  const chanceDeDephaser = 1 - (1 - (c.dephasage.chance > 0 ? probaDeCritique(c.dephasage.chance) : 0)) * (1 - vestige)
  if (chanceDeDephaser > 0 && tire(m.graine, m.prochainId++, 31) < chanceDeDephaser) {
    m.dephaseJusque = m.t + c.dephasage.duree
    // (… ET UN INSTANT D'INVULNÉRABILITÉ, avec la relique des Yhg'tharr — voir `RELIQUES`)
    if (c.invulnerableApresDephasage > 0) m.intouchableJusque = Math.max(m.intouchableJusque, m.t + c.invulnerableApresDephasage)
    // (… ET UN PEU DE BLINDAGE, avec Reflux — voir `ConfigVaisseau.soinAuDephasage`)
    if (c.soinAuDephasage > 0 && m.coque > 0) m.coque = Math.min(c.coque, m.coque + c.soinAuDephasage * c.coque)
    ev.push({ type: 'dephase', x, y })
    return
  }
  // (L'ARMURE de l'arbre du hangar : le coup qui passe au blindage en perd sa part)
  if (c.armure > 0) reste *= 1 - Math.min(0.9, c.armure)
  // (le coup passe au blindage — plaques, corruption, coque : l'invincibilité s'ouvre, il clignote)
  m.intouchableJusque = m.t + c.invulnerabilite
  // LES PLAQUES (voir la configuration) : la première encore debout prend le coup tout entier
  const k = m.plaques.indexOf(true)
  if (k >= 0) {
    m.plaques[k] = false
    m.plaqueCasseeA = m.t
    ev.push({ type: 'plaque', x, y, k })
    return
  }
  // LA CORRUPTION (voir la configuration) : le coup corrompt la part saine de la coque ; ce qui dépasse passe tout droit
  if (c.corruption.ronge > 0) {
    const pris = Math.min(Math.max(0, m.coque - m.corruption), reste)
    m.corruption += pris
    reste -= pris
    ev.push({ type: 'corrompu', x, y })
    if (reste <= 1e-9) return
  }
  m.coque -= reste
  m.corruption = Math.min(m.corruption, Math.max(0, m.coque))
  ev.push({ type: 'touche', x, y })
  // (LA MAÎTRISE « TÉNACITÉ » — la case `vitesseReanimation` : UNE FOIS PAR PARTIE, le coup qui l'abattrait lui rend 50 % de
  // son blindage, et une seconde intouchable — Keko, 12/12 ; d'abord, touché, la recharge d'une vie avançait de 3 s : « à quatre
  // joueurs, on se fait taper pas mal et on récupère la vie super vite » ; chacun la sienne, voir `CHAMPS_DU_PILOTE`)
  if (m.coque <= 0 && maitrise(c, 'vitesseReanimation') && m.tenaciteUsee !== true) {
    m.tenaciteUsee = true
    m.coque = c.coque * TENACITE.blindage
    m.intouchableJusque = Math.max(m.intouchableJusque, m.t + TENACITE.intouchable)
    ev.push({ type: 'tenacite', x: m.vaisseau.x, y: m.vaisseau.y })
    return
  }
  if (m.coque <= 0) {
    m.coque = 0
    m.phase = 'perdu'
    if (c.invasion.active) m.invasion.retourA = m.t + c.invasion.penalite
    ev.push({ type: 'perdu' })
  }
}
/** LA MAÎTRISE « TÉNACITÉ » (voir `encaisser`) : la part du blindage rendue, la seconde intouchable. */
export const TENACITE = { blindage: 0.5, intouchable: 1 }

/**
 * LE LANCE-FLAMMES crache : tout ennemi dans le cône, devant la bouche, jusqu'à la portée (plus son rayon), perd les
 * dégâts de l'arme par seconde et se met à brûler. Le cône suit le nez — c'est le nez qui se tourne vers la cible.
 */
// (… PAR COUPS — Keko, 05/12 : « les cartes de cadence augmentent le rythme auquel les ennemis prennent les 60 points de
// dégâts par seconde ; ça tique plus vite » : toutes les `cadence` secondes (0,1 au départ), chaque ennemi du cône prend
// `degats` × `TIC_DE_LA_FLAMME` — 6 au vortex, 60 par seconde ; la carte resserre les coups, chacun garde ses points. La
// brûlure, elle, se pose à chaque instant du contact. Le compte des coups est `armesA` de l'arme, remis à l'instant
// quand le cône est vide : la flamme frappe dès qu'un ennemi y entre)
export const TIC_DE_LA_FLAMME = 0.1
/** UN FEU FOLLET (voir `Arme.flamme.follets`) : sa place, son cap, sa vitesse, sa proie, sa naissance, son arme. */
export type Follet = { id: number; x: number; y: number; cap: number; vit: number; cible: number; nee: number; arme: number }
/** UNE DÉFERLANTE (voir `Arme.flamme.deferlante`) : d'où elle part, son cap, son demi-angle, sa naissance, son arme, qui elle a déjà frappé. */
export type Deferlante = { id: number; x: number; y: number; cap: number; cone: number; nee: number; arme: number; touches: number[] }
/** LE RAYON DU FRONT D'UNE DÉFERLANTE, et sa fin (le dessin le lit aussi). */
export function frontDeLaDeferlante(a: Arme | undefined, d: Deferlante, t: number): { r: number; fin: number } {
  const de = a?.flamme?.deferlante
  if (a === undefined || de === undefined) return { r: 0, fin: 0 }
  return { r: (t - d.nee) * de.vitesse, fin: a.portee * de.portee }
}
function cracherLaFlamme(c: ConfigVaisseau, m: Monde, arme: Arme, fl: NonNullable<Arme['flamme']>, dt: number, ev: Evenement[], i = -1): void {
  const v = m.vaisseau
  const bo = arme.bouche
  const bx = bo === undefined ? v.x : v.x + Math.cos(v.cap) * bo.x - Math.sin(v.cap) * bo.y
  const by = bo === undefined ? v.y : v.y + Math.sin(v.cap) * bo.x + Math.cos(v.cap) * bo.y
  // (LA COMÈTE : une flaque de feu là où l'on passe, dès qu'aucune des siennes n'est à `pas` — voir `Arme.flamme.chemin`)
  const ch = fl.chemin
  if (ch !== undefined && m.phase === 'vol' && !m.flaques.some((f) => f.chemin === true && Math.hypot(f.x - v.x, f.y - v.y) < ch.pas)) {
    m.flaques.push({ arme: arme.id, id: m.prochainId++, x: v.x, y: v.y, nee: m.t, rayon: ch.rayon, duree: ch.duree, dps: ch.dps, brulure: fl.brulure, dpsBrulure: fl.dpsBrulure, chemin: true })
  }
  // (LE CHALUMEAU : un seul insecte à la portée du jet, la flamme se resserre — voir `Arme.flamme.jet`)
  const jt = fl.jet
  const enJet = jt !== undefined && m.ennemis.filter((e) => e.asteroide === undefined && Math.hypot(e.corps.x - bx, e.corps.y - by) <= arme.portee * jt.portee + rayonDe(c, e)).length <= 1
  m.jet = enJet
  // (LA FOURNAISE : la chaleur d'avant ce pas — voir `Arme.flamme.fournaise`)
  const fo = fl.fournaise
  if (fo !== undefined && m.chauffeA !== undefined && m.t - m.chauffeA > fo.repit) m.chauffe = 0
  const chaud = fo === undefined ? 0 : (m.chauffe ?? 0)
  const cone = (enJet ? fl.cone * jt.cone : fl.cone) * (fo === undefined ? 1 : 1 + fo.evasement * chaud)
  const portee = enJet ? arme.portee * jt.portee : arme.portee
  const fort = (enJet ? jt.facteur : 1) * (fo === undefined ? 1 : 1 + fo.gain * chaud)
  const dans = m.ennemis.filter((e) => {
    const d = Math.hypot(e.corps.x - bx, e.corps.y - by)
    if (d > portee + rayonDe(c, e)) return false
    // (collé à la bouche, il est dedans quel que soit l'angle)
    // (… en jet, l'insecte entier compte : le trait est si fin que son centre seul passait à côté)
    const marge = enJet ? Math.atan2(rayonDe(c, e), Math.max(1, d)) : 0
    return d <= rayonDe(c, e) + 1 || Math.abs(ecartDAngle(v.cap, Math.atan2(e.corps.y - by, e.corps.x - bx))) <= cone + marge
  })
  if (dans.length === 0) {
    if (i >= 0) m.armesA[i] = m.t
    delete m.jetCap
    return
  }
  m.crache = true
  if (fo !== undefined) (m.chauffe = Math.min(1, chaud + dt / fo.duree)), (m.chauffeA = m.t)
  // (LA DÉFERLANTE PART quand la flamme crache et que la dernière date de `tous` — la Cadence la presse — : la première au
  // premier contact ; dans le cône de la flamme du moment, depuis la buse)
  const de = fl.deferlante
  if (de !== undefined && (m.bouffeeA === undefined || m.t - m.bouffeeA >= de.tous)) {
    m.bouffeeA = m.t
    ;(m.deferlantes ??= []).push({ id: m.prochainId++, x: bx, y: by, cap: enJet ? (m.jetCap ?? v.cap) : v.cap, cone: fl.cone * (fo === undefined ? 1 : 1 + fo.evasement * chaud), nee: m.t, arme: Math.max(0, i), touches: [] })
    ev.push({ type: 'deferlante', x: bx, y: by })
  }
  // (LE JET VISE SA CIBLE — Keko, 05/12 : « quand je tourne autour de la cible, le jet ne la touche pas visuellement » :
  // l'angle de la buse à l'insecte qu'il brûle, que le dessin suit au lieu du nez)
  if (enJet) {
    const e = dans.reduce((a, x) => (Math.hypot(x.corps.x - bx, x.corps.y - by) < Math.hypot(a.corps.x - bx, a.corps.y - by) ? x : a))
    m.jetCap = Math.atan2(e.corps.y - by, e.corps.x - bx)
  } else delete m.jetCap
  // (les coups de ce pas : autant de `cadence` écoulées depuis le dernier — hors de l'équipage d'armes, `dt` comme avant)
  let coups = dt / TIC_DE_LA_FLAMME
  if (i >= 0 && arme.cadence > 0) {
    const prochain = Math.max(m.armesA[i] ?? m.t, m.t - dt)
    coups = 0
    let a = prochain
    while (a <= m.t) (coups += 1), (a += arme.cadence)
    m.armesA[i] = a
  }
  // (LE CHALUMEAU ne brûle que la plus proche dans son faisceau)
  if (fl.seul === true) dans.splice(0, dans.length, dans.reduce((a, e) => (Math.hypot(e.corps.x - bx, e.corps.y - by) < Math.hypot(a.corps.x - bx, a.corps.y - by) ? e : a)))
  for (const e of dans) {
    // (… ET CHAQUE COUP TIRE SON CRITIQUE — Keko, 05/12 : « que le feu du lance-flammes puisse faire un coup critique ; les
    // dégâts de l'arme, pas l'état » : le tirage et le facteur de toutes les armes, comme la morsure de la nuée ; seul un
    // critique se signale, son chiffre à ses couleurs)
    for (let k = 0; k < Math.floor(coups); k++) {
      const critique = critiqueTire(c, m, arme, e)
      const coup = arme.degats * fort * TIC_DE_LA_FLAMME * (critique ? facteurSur(c, m, arme, e) : 1)
      blesser(m, e, coup, arme.id)
      // (LA CALCINATION : le critique brûle encore, en plus — voir `Arme.flamme.calcination`)
      const ca = fl.calcination
      if (critique && ca !== undefined && e.asteroide === undefined && !sousSonBouclier(e)) (e.calcinations ??= []).push({ dps: (coup * ca.part) / ca.duree, fin: m.t + ca.duree })
      if (critique) ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: true })
    }
    // (hors de l'équipage d'armes, un pas sans coups entiers : la part, sans critique)
    blesser(m, e, arme.degats * fort * TIC_DE_LA_FLAMME * (coups - Math.floor(coups)), arme.id)
    brulerAuContact(c, m, e, fl.brulure, fl.dpsBrulure)
    // (LA FONTE : il fond tant qu'il est dans la flamme — un souffle de marge, la flamme tique par coups)
    if (fl.fonte !== undefined && e.asteroide === undefined && !sousSonBouclier(e)) e.fonte = { jusque: m.t + 0.2, bonus: fl.fonte.bonus }
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/** LA CHAÎNE D'ÉCLAIRS ET L'AURA (voir `Arme.chaine`, `Arme.aura`). */
function mener_L_Electricite(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const au = a.aura
    if (au !== undefined)
      for (const e of [...m.ennemis]) {
        if (Math.hypot(e.corps.x - v.x, e.corps.y - v.y) > au.rayon + rayonDe(c, e)) continue
        // (elle électrocute ce qui est dedans ; ses dégâts, sans cesse, ne sont pas des coups directs : ils ne font pas sauter d'arc)
        if (a.electrocution !== undefined) electrocuter(c, m, e, a.electrocution, ev)
        blesser(m, e, au.dps * dt, a?.id)
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    const ch = a.chaine
    if (ch === undefined || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    let premiere: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) premiere = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (premiere = e)
      }
    }
    if (premiere === undefined) return
    m.armesA[i] = m.t + a.cadence
    const touches: Ennemi[] = [premiere]
    while (touches.length <= ch.rebonds) {
      const der = touches[touches.length - 1]
      let suiv: Ennemi | undefined
      // (les insectes d'abord, puis les roches masquées — voir `choisissable`)
      for (const tous of [false, true]) {
        if (suiv !== undefined) break
        let dc = ch.saut + c.ennemi.rayon
        for (const e of m.ennemis) {
          if (touches.includes(e) || (!tous && !choisissable(m, e))) continue
          const d = Math.hypot(e.corps.x - der.corps.x, e.corps.y - der.corps.y)
          if (d <= dc) (dc = d), (suiv = e)
        }
      }
      if (suiv === undefined) break
      touches.push(suiv)
    }
    ev.push({ type: 'chaine', points: [{ x: v.x, y: v.y }, ...touches.map((e) => ({ x: e.corps.x, y: e.corps.y }))], ids: touches.map((e) => e.id) })
    touches.forEach((e, k) => {
      const critique = critiqueTire(c, m, a, e)
      effetsDuCoup(c, m, a, e, ev)
      blesser(m, e, (a.degats * Math.pow(ch.attenuation, k)) * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    })
  })
}

/** LES SCIES (voir `Arme.scie`) : le lancer, l'aller qui ralentit, le retour qui vire vers le vaisseau, les coupes. */
function menerLesScies(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const sc = a.scie
    // (PLUSIEURS SCIES EN VOL — Keko, 07/12 : « on ne se limite pas à une seule scie à la fois ; on peut lancer plusieurs
    // scies d'affilée » : elle part à sa cadence, qu'une autre soit en vol ou non ; d'abord une seule, relancée 0,3 s après
    // son retour — la carte « Cadence / durée » ne changeait presque rien)
    if (sc === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) return
    // (elle part du bord du vaisseau — ou de son lance-scie, à la proue, s'il en a un : `bouche` —, à la vitesse qui la
    // fait s'arrêter pile à `portee` : 2 × portée ÷ aller)
    const b = a.bouche === undefined ? null : boucheDansLeMonde(v, a)
    const cap0 = Math.atan2(cible.corps.y - (b?.y ?? v.y), cible.corps.x - (b?.x ?? v.x))
    const x0 = b?.x ?? v.x + Math.cos(cap0) * (c.rayon + 2)
    const y0 = b?.y ?? v.y + Math.sin(cap0) * (c.rayon + 2)
    const v0 = (2 * (a.portee - c.rayon - 2)) / sc.aller
    m.scies.push({ id: m.prochainId++, arme: i, x: x0, y: y0, vx: Math.cos(cap0) * v0, vy: Math.sin(cap0) * v0, cap0, lancee: m.t, revient: false, touches: [] })
    m.armesA[i] = m.t + a.cadence
    ev.push({ type: 'scieLancee', x: x0, y: y0, arme: a.id })
  })
  for (let k = m.scies.length - 1; k >= 0; k--) {
    const s = m.scies[k]
    const a = c.armes[s.arme]
    const sc = a?.scie
    if (a === undefined || sc === undefined) {
      m.scies.splice(k, 1)
      continue
    }
    const age = m.t - s.lancee
    // LA MINI-SCIE DU BOOMERANG : sa boucle, comptée de la scie qui l'a lancée, et ses coupes ; finie, elle s'y range
    const bm = sc.boomerang
    if (s.mini !== undefined) {
      if (bm === undefined || age >= bm.duree) {
        m.scies.splice(k, 1)
        continue
      }
      const mere = m.scies.find((x) => x.id === s.mini!.de)
      if (mere !== undefined) (s.mini.ox = mere.x), (s.mini.oy = mere.y)
      // (le cercle : son centre à un rayon devant la scie, vers l'ennemi ; elle part du milieu de la scie, en fait le tour
      // dans le sens tiré, et y revient)
      const u = age / bm.duree
      const r = bm.rayon / 2
      const cx = s.mini.ox + Math.cos(s.mini.cap) * r
      const cy = s.mini.oy + Math.sin(s.mini.cap) * r
      const an = s.mini.cap + Math.PI + s.mini.cote * 2 * Math.PI * u
      const nx = cx + Math.cos(an) * r
      const ny = cy + Math.sin(an) * r
      ;(s.vx = (nx - s.x) / Math.max(dt, 1e-6)), (s.vy = (ny - s.y) / Math.max(dt, 1e-6))
      ;(s.x = nx), (s.y = ny)
      for (const e of [...m.ennemis]) {
        if (s.touches.includes(e.id) || Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > sc.rayon * 0.5 + rayonDe(c, e)) continue
        s.touches.push(e.id)
        if (a.corrosif !== undefined) ronger(c, m, e, { ...a.corrosif, dps: 0 }, ev)
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
        blesser(m, e, a.degats * bm.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        ev.push({ type: 'scieCoupe', x: e.corps.x, y: e.corps.y })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
      continue
    }
    const boomerang = (e: Ennemi): void => {
      if (bm === undefined) return
      const cap = Math.atan2(e.corps.y - s.y, e.corps.x - s.x)
      m.scies.push({ id: m.prochainId++, arme: s.arme, x: s.x, y: s.y, vx: 0, vy: 0, cap0: cap, lancee: m.t, revient: false, touches: [], mini: { de: s.id, ox: s.x, oy: s.y, cap, cote: tire(m.graine, m.prochainId, 13) < 0.5 ? -1 : 1 } })
      ev.push({ type: 'boomerang', x: s.x, y: s.y })
    }
    const tp = sc.toupie
    // (L'AFFÛTAGE : ses dégâts, plus `part` par insecte coupé dans ce lancer)
    const coup = (): number => a.degats * (1 + (sc.affutage?.part ?? 0) * (s.affute ?? 0))
    // (L'ENTAILLE : la scie retient qui elle a coupé à l'aller ; au retour, le recouper lui coûte une coupe bonus, à part,
    // avec son critique)
    const entailler = (e: Ennemi): void => {
      if (sc.entaille === undefined) return
      s.aller ??= []
      if (!s.aller.includes(e.id)) s.aller.push(e.id)
    }
    const rouvrir = (e: Ennemi): void => {
      if (sc.entaille === undefined || s.aller === undefined || !s.aller.includes(e.id)) return
      s.aller = s.aller.filter((x) => x !== e.id)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, coup() * sc.entaille.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      ev.push({ type: 'entailleOuverte', id: e.id, x: e.corps.x, y: e.corps.y, cap: Math.atan2(s.vy, s.vx), critique })
    }
    if (!s.revient) {
      // L'ALLER : droit, de plus en plus lent ; arrêtée, elle revient — et peut retoucher ceux de l'aller
      const vit = ((2 * (a.portee - c.rayon - 2)) / sc.aller) * Math.max(0, 1 - age / sc.aller)
      s.vx = Math.cos(s.cap0) * vit
      s.vy = Math.sin(s.cap0) * vit
      if (age >= sc.aller) {
        // (LA TOUPIE : arrêtée, elle tourne sur place et meule tout autour, puis revient)
        if (tp !== undefined && age < sc.aller + tp.duree) {
          s.toupie ??= { depuis: m.t, ticA: m.t, meules: [] }
          if (m.t >= s.toupie.ticA) {
            s.toupie.ticA = m.t + tp.tic
            for (const e of [...m.ennemis]) {
              if (Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > tp.rayon + rayonDe(c, e)) continue
              if (a.corrosif !== undefined) ronger(c, m, e, { ...a.corrosif, dps: 0 }, ev)
              const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
              blesser(m, e, coup() * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
              ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
              ev.push({ type: 'scieCoupe', x: e.corps.x, y: e.corps.y })
              if (critique) boomerang(e)
              entailler(e)
              if (!s.toupie.meules.includes(e.id)) s.toupie.meules.push(e.id), (s.affute = (s.affute ?? 0) + 1)
              if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
            }
          }
        } else (s.revient = true), (s.touches = [])
      }
    } else {
      // LE RETOUR : elle vire vers le vaisseau, là où il est maintenant, et accélère jusqu'à `retour` — VERS SON LANCE-SCIE,
      // à l'avant (Keko, 08/12 : « qu'elle revienne à l'avant du vaisseau et pas en son centre ») ; sans bouche, son centre
      const bo = boucheDansLeMonde(v, a)
      const dx = bo.x - s.x
      const dy = bo.y - s.y
      const d = Math.hypot(dx, dy) || 1
      const voulue = sc.retour * Math.min(1, (age - sc.aller - (tp?.duree ?? 0)) / 0.25)
      const k2 = Math.min(1, sc.virage * dt)
      s.vx += ((dx / d) * voulue - s.vx) * k2
      s.vy += ((dy / d) * voulue - s.vy) * k2
    }
    s.x += s.vx * dt
    s.y += s.vy * dt
    // LES COUPES : une fois par insecte et par sens
    for (const e of [...m.ennemis]) {
      if (s.touches.includes(e.id) || Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > sc.rayon + rayonDe(c, e)) continue
      s.touches.push(e.id)
      // (LE VITRIOL : la coupe ronge — voir `Arme.corrosif`)
      if (a.corrosif !== undefined) ronger(c, m, e, { ...a.corrosif, dps: 0 }, ev)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, coup() * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      // (L'ENTAILLE : coupé à l'aller, recoupé au retour — la coupe bonus)
      if (s.revient) rouvrir(e)
      else entailler(e)
      s.affute = (s.affute ?? 0) + 1
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      ev.push({ type: 'scieCoupe', x: e.corps.x, y: e.corps.y })
      // (LE BOOMERANG : un critique lance une mini-scie vers lui)
      if (critique) boomerang(e)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    // LA RÉCEPTION : au contact du vaisseau, au retour (ou, perdue trop longtemps, elle rentre d'elle-même)
    // (au lance-scie ; ou, si elle passe par la coque en venant de l'arrière, dans la coque)
    const bo = boucheDansLeMonde(v, a)
    const rentree = s.revient && (Math.hypot(bo.x - s.x, bo.y - s.y) <= 6 || Math.hypot(v.x - s.x, v.y - s.y) <= c.rayon)
    // (LA FRONDE : à son premier retour, le vaisseau la relance par l'arrière — une seconde course entière, sa Toupie
    // comprise ; l'Entaille repart de zéro, l'Affûtage continue)
    if (rentree && sc.fronde === true && s.relancee !== true) {
      // (EN LIGNE DROITE, DANS LE SENS OÙ ELLE ARRIVE — Keko, 08/12 : « qu'elle reparte en ligne droite dans le sens
      // exactement opposé » : elle traverse le vaisseau et ressort de l'autre côté, dans le prolongement de sa course de
      // retour ; d'abord à l'opposé de son lancer, de travers dès que le vaisseau avait bougé)
      const cap = Math.hypot(s.vx, s.vy) > 1 ? Math.atan2(s.vy, s.vx) : s.cap0 + Math.PI
      const v0 = (2 * (a.portee - c.rayon - 2)) / sc.aller
      ;(s.x = v.x + Math.cos(cap) * (c.rayon + 2)), (s.y = v.y + Math.sin(cap) * (c.rayon + 2))
      ;(s.vx = Math.cos(cap) * v0), (s.vy = Math.sin(cap) * v0), (s.cap0 = cap)
      ;(s.lancee = m.t), (s.revient = false), (s.touches = []), (s.relancee = true)
      delete s.toupie
      delete s.aller
      ev.push({ type: 'frondeRelance', x: s.x, y: s.y })
      continue
    }
    if (rentree || age > sc.aller + (tp?.duree ?? 0) + 6) {
      m.scies.splice(k, 1)
      ev.push({ type: 'scieRattrapee', x: s.x, y: s.y })
    }
  }
}

/** LE GIVRE (voir `Arme.givre`) : la traînée semée derrière le vaisseau, les insectes qu'elle ralentit et ronge. */
function menerLeGivre(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  m.givres = m.givres.filter((g) => m.t - g.nee < g.duree)
  c.armes.forEach((a, i) => {
    const gi = a.givre
    if (gi === undefined || m.phase !== 'vol') return
    // (DERRIÈRE LUI : à l'opposé de sa vitesse, au bord de la coque ; à l'arrêt, sous lui)
    const vit = Math.hypot(v.vx, v.vy)
    const x = vit > 5 ? v.x - (v.vx / vit) * c.rayon : v.x
    const y = vit > 5 ? v.y - (v.vy / vit) * c.rayon : v.y
    let derniere: Givre | undefined
    for (const g of m.givres) if (g.arme === i) derniere = g
    if (derniere !== undefined && Math.hypot(derniere.x - x, derniere.y - y) < gi.ecart) return
    m.givres.push({ id: m.prochainId++, arme: i, x, y, nee: m.t, rayon: gi.rayon, duree: gi.duree, dps: gi.dps, ralenti: gi.ralenti, ...(gi.poison === true ? { poison: true } : {}), ...(gi.corrosion !== undefined ? { corrosion: gi.corrosion } : {}) })
  })
  if (m.givres.length === 0) return
  for (const e of [...m.ennemis]) {
    // (la plaque qui ralentit le plus, s'il y en a plusieurs ; ses dégâts une fois, pas une fois par plaque — le poison à
    // part : un insecte dans du givre et du poison prend les deux)
    let pire: Givre | undefined
    let venin: Givre | undefined
    const marge = rayonDe(c, e) * 0.5
    for (const g of m.givres) {
      // (le bord irrégulier n'est calculé que dans sa couronne, de 0,7 à 1,3 fois le rayon — voir `FORME_MIN`, `FORME_MAX` :
      // des centaines de flaques de la Dissolution faisaient chaque insecte calculer chacune)
      const dx = e.corps.x - g.x
      const dy = e.corps.y - g.y
      const d = Math.hypot(dx, dy)
      if (g.irreguliere === true ? d > g.rayon * FORME_MAX + marge || (d > g.rayon * FORME_MIN + marge && d > g.rayon * formeDeLaFlaque(g.id, Math.atan2(dy, dx)) + marge) : d > g.rayon + marge) continue
      if (g.arme === -1 && e.asteroide !== undefined) continue
      if (g.poison === true) {
        if (venin === undefined || g.dps > venin.dps) venin = g
      } else if (pire === undefined || g.ralenti < pire.ralenti) pire = g
    }
    if (venin !== undefined) {
      if (e.asteroide === undefined && !sousSonBouclier(e)) e.poisonA = m.t + 0.4
      blesser(m, e, venin.dps * dt, c.armes[venin.arme]?.id)
      // (LA TRAÎNÉE CORROSIVE RONGE : qui y est est vulnérable — voir `ronger`)
      if (venin.corrosion !== undefined) ronger(c, m, e, { duree: venin.corrosion.duree, dps: 0, bonus: venin.corrosion.bonus }, ev)
    }
    if (pire !== undefined) {
      geler(c, m, e, 0.25, pire.ralenti, ev)
      blesser(m, e, pire.dps * dt, c.armes[pire.arme]?.id)
    }
    if (pire === undefined && venin === undefined) continue
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/** LES NOVAS DE GIVRE (voir `Arme.nova`) : l'onde qui frappe et gèle tout autour, la plaque de verglas qu'elle laisse. */
function lancerLesNovas(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const nv = a.nova
    if (nv === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (… MÊME SANS PERSONNE AUTOUR — Keko, 19/11 : « lancer la nova de givre même quand il n'y a pas d'ennemis » : elle
    // part à chaque cadence, et sa plaque de verglas attend)
    m.armesA[i] = m.t + a.cadence
    ev.push({ type: 'nova', x: v.x, y: v.y, rayon: nv.rayon })
    m.givres.push({ id: m.prochainId++, arme: i, x: v.x, y: v.y, nee: m.t, rayon: nv.plaque.rayon, duree: nv.plaque.duree, dps: nv.plaque.dps, ralenti: nv.plaque.ralenti, verglas: true })
    m.novas.push({ arme: i, x: v.x, y: v.y, nee: m.t, frappes: [] })
  })
  // (l'onde s'ouvre — vite d'abord, puis elle se pose, la même courbe qu'à l'écran — et frappe ce que son front atteint)
  for (let k = m.novas.length - 1; k >= 0; k--) {
    const o = m.novas[k]
    const a = c.armes[o.arme]
    const nv = a?.nova
    const ouverture = nv?.ouverture ?? 0.35
    if (nv === undefined || m.t - o.nee > ouverture + 1e-9) {
      m.novas.splice(k, 1)
      if (nv === undefined) continue
    }
    const front = frontDeLaNova(nv.rayon, m.t - o.nee, ouverture)
    for (const e of m.ennemis) {
      if (o.frappes.includes(e.id) || e.pv <= 0) continue
      if (Math.hypot(e.corps.x - o.x, e.corps.y - o.y) > front + rayonDe(c, e)) continue
      o.frappes.push(e.id)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      geler(c, m, e, nv.gel.duree, nv.gel.ralenti, ev, true)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
}
/** Le front d'une onde de nova de `rayon`, `age` secondes après son départ, ouverte en `ouverture` : vite, puis posé. */
export function frontDeLaNova(rayon: number, age: number, ouverture = 0.35): number {
  return rayon * (1 - Math.pow(1 - Math.min(1, Math.max(0, age) / ouverture), 3))
}

/** GELER un insecte (le givre, un éclat de glace) : `duree` secondes, à `ralenti` de sa vitesse — le gel le plus fort l'emporte. */
/**
 * LA DURÉE D'UN ÉTAT (voir `ConfigVaisseau.dureeDesEtats`) : au vortex, 6 s, quelle que soit la source — d'un tir, d'un
 * rayon, d'une flaque, d'une zone, d'une mine, de 0,25 à 4 s chacune avant — ; ailleurs, celle de la source. Un nouveau coup
 * remet le compte ; une source qui ne brûle pas (`brulure` 0) ne brûle toujours pas.
 */
const dureeDEtat = (c: ConfigVaisseau, duree: number): number => (c.dureeDesEtats > 0 ? c.dureeDesEtats : duree)
function geler(c: ConfigVaisseau, m: Monde, e: Ennemi, duree: number, ralenti: number, ev: Evenement[], coup = false): void {
  if (sousSonBouclier(e)) return
  // (UNE ROCHE N'A PAS D'ÉTAT — Keko, 26/11 : « les astéroïdes sont immunisés aux effets de corrosion, feu, glace et foudre »)
  if (e.asteroide !== undefined) return
  const deja = (e.geleA ?? -1) > m.t
  // (UN GRAND N'EST PAS RALENTI : le givre remplit sa jauge — une fois par `givrePas` au plus ; voir `invasion.colosse`)
  const stg = c.invasion.colosse.stagger
  if (e.grand === true && m.t - (e.staggerGivreA ?? -1e9) >= stg.givrePas) (e.staggerGivreA = m.t), ebranler(c, m, e, stg.givre, ev)
  // (« GEL PROFOND » : un COUP de givre — pas une zone qui gèle sans cesse — sur un insecte qui l'était déjà ; voir `ELEMENTAIRES`)
  if (coup && deja && c.elementaires.gelure && e.asteroide === undefined && tire(m.graine, m.prochainId++, 99) < probaDeCritique(ELEMENTAIRES.gelure.chance * (1 + c.renforts.givre))) figer(c, m, e, ELEMENTAIRES.gelure.duree, 'glace', ev)
  if (!deja) ev.push({ type: 'gele', id: e.id, x: e.corps.x, y: e.corps.y })
  e.ralenti = e.grand === true ? 1 : deja ? Math.min(e.ralenti ?? 1, ralenti) : ralenti
  e.geleA = Math.max(e.geleA ?? -1, m.t + dureeDEtat(c, duree))
}
/** IL BRÛLE (une flamme, un rayon, une traînée, une flaque) : `brulure` secondes à `dps` (voir `dureeDEtat`), si la source brûle. */
// (… LE MÊME ÉTAT QU'UN TIR INCENDIAIRE — Keko, 05/12, voir `brulerLEnnemi` : la règle d'`enflammer`, le plus fort l'emporte)
function brulerAuContact(c: ConfigVaisseau, m: Monde, e: Ennemi, brulure: number, dps: number): void {
  if (sousSonBouclier(e)) return
  if (brulure <= 0) return
  enflammer(c, m, e, { duree: brulure, dps })
}
/**
 * L'ÉTAT DE FEU FAIT SES DÉGÂTS (voir `bruleA`, `dpsBrulure`). AU VORTEX, À CHAQUE INSTANT OÙ IL BRÛLE, QUELLE QUE SOIT LA
 * SOURCE (Keko, 05/12 : « les armes qui infligent l'état de feu infligent bien le même état de feu, exactement comme les
 * armes du chasseur ; la durée de l'état de feu et son effet sont universels ; on normalise tout ça ») : d'abord, seulement
 * quand la source ne le touchait plus — dans le cône du lance-flammes, dans une flaque de napalm, sur la traînée du rayon,
 * il était en feu sans que le feu lui fasse rien. Ailleurs (le Nova Drifter, `brulureDesEtats` 0), à sa sortie seulement :
 * dans la flamme, c'est elle qui brûle.
 */
function brulerLEnnemi(c: ConfigVaisseau, m: Monde, e: Ennemi, dt: number): void {
  calcinerLEnnemi(m, e, dt)
  if ((e.bruleA ?? -1) <= m.t) return
  // (LA FOURNAISE : sur une flaque de napalm, sa brûlure fait plus — voir `Arme.napalm.fournaise` ; « sur » : à cette image
  // ou la précédente, les flaques brûlant après lui)
  const fo = e.surNapalmA !== undefined && m.t - e.surNapalmA <= dt * 1.5 ? c.armes.find((a) => a.napalm?.fournaise !== undefined)?.napalm?.fournaise : undefined
  if (c.brulureDesEtats > 0 || (e.bruleA ?? 0) - m.t < (e.dureeBrulure ?? 0) - dt * 1.5) blesser(m, e, (e.dpsBrulure ?? 0) * dt * (fo?.facteur ?? 1), 'brulure')
}
/** LES CALCINATIONS FONT LEURS DÉGÂTS, toutes ensemble, et s'éteignent à leur fin (voir `Arme.flamme.calcination`). */
function calcinerLEnnemi(m: Monde, e: Ennemi, dt: number): void {
  const cs = e.calcinations
  if (cs === undefined) return
  for (const k of cs) blesser(m, e, k.dps * Math.max(0, Math.min(dt, k.fin - (m.t - dt))), 'brulure')
  const reste = cs.filter((k) => k.fin > m.t)
  if (reste.length === 0) delete e.calcinations
  else e.calcinations = reste
}
/** CE QU'UNE BRÛLURE FAIT PAR SECONDE (voir `ConfigVaisseau.brulureDesEtats`) : au vortex, la même partout ; ailleurs, celle de la source. */
const brulureDEtat = (c: ConfigVaisseau, dps: number): number => (c.brulureDesEtats > 0 ? c.brulureDesEtats : dps)

/** LES TORNADES DE GIVRE (voir `Arme.tornade`) : le départ, la poursuite, la zone qui gèle et ronge, la fin. */
function menerLesTornades(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const to = a.tornade
    if (to === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    let cible: Ennemi | undefined
    let dc = a.portee + c.ennemi.rayon
    for (const e of m.ennemis) {
      const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
      if (choisissable(m, e) && d <= dc) (dc = d), (cible = e)
    }
    // (… MÊME SANS PERSONNE À PORTÉE — Keko, 19/11 : « lancer les tempêtes de givre même quand il n'y a pas d'ennemis » :
    // elle part droit devant le nez, et chasse le premier insecte qui paraît)
    m.armesA[i] = m.t + a.cadence
    const an = cible === undefined ? v.cap : Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
    m.tornades.push({ id: m.prochainId++, arme: i, x: v.x, y: v.y, vx: Math.cos(an) * to.vitesse, vy: Math.sin(an) * to.vitesse, nee: m.t })
    ev.push({ type: 'tornade', x: v.x, y: v.y, arme: a.id })
  })
  for (let k = m.tornades.length - 1; k >= 0; k--) {
    const tn = m.tornades[k]
    const to = c.armes[tn.arme]?.tornade
    if (to === undefined || m.t - tn.nee >= to.duree) {
      m.tornades.splice(k, 1)
      ev.push({ type: 'tornadeFinie', x: tn.x, y: tn.y })
      continue
    }
    // ELLE SUIT : le verrouillé d'abord, sinon l'insecte le plus proche d'elle ; personne, elle file droit
    let cible = ennemiVerrouille(m) ?? undefined
    if (cible === undefined) {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - tn.x, e.corps.y - tn.y)
        if (choisissable(m, e) && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible !== undefined) {
      const dx = cible.corps.x - tn.x
      const dy = cible.corps.y - tn.y
      const d = Math.hypot(dx, dy)
      if (d < to.rayon) {
        // (SUR LUI : elle va droit dessus et freine — elle se pose sur l'insecte au lieu de le dépasser en boucles)
        const vit = Math.min(to.vitesse, d * 5)
        tn.vx = d > 0.01 ? (dx / d) * vit : 0
        tn.vy = d > 0.01 ? (dy / d) * vit : 0
      } else {
        // (de loin, elle vire vers lui, de `virage` par seconde au plus : sa course s'incurve)
        const vit = Math.max(Math.hypot(tn.vx, tn.vy), to.vitesse * 0.3)
        const cap = Math.atan2(tn.vy, tn.vx)
        const ecart = ecartDAngle(cap, Math.atan2(dy, dx))
        const nc = cap + Math.sign(ecart) * Math.min(Math.abs(ecart), to.virage * dt)
        const nv = Math.min(to.vitesse, vit + to.vitesse * 2 * dt)
        tn.vx = Math.cos(nc) * nv
        tn.vy = Math.sin(nc) * nv
      }
    }
    tn.x += tn.vx * dt
    tn.y += tn.vy * dt
    // LA ZONE : ce qui est dedans est gelé et rongé
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - tn.x, e.corps.y - tn.y) > to.rayon + rayonDe(c, e) * 0.5) continue
      geler(c, m, e, 0.25, to.ralenti, ev)
      blesser(m, e, to.dps * dt, c.armes[tn.arme]?.id)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
}

/** LES SALVES (voir `Arme.salve`) : à la cadence, un insecte à portée, `nombre` obus à angles égaux autour du vaisseau. */
function tirerLesSalves(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const sa = a.salve
    if (sa === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (LA COURONNE S'ORIENTE : le premier éclat vers la cible — la verrouillée à portée, sinon la plus proche)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const cap0 = Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
    for (let k = 0; k < sa.nombre; k++) {
      const an = cap0 + (k * 2 * Math.PI) / sa.nombre
      const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, a))
      m.obus.push({ id: m.prochainId++, x: v.x + Math.cos(an) * (c.rayon + 2), y: v.y + Math.sin(an) * (c.rayon + 2), vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, vie: a.vie, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: a.id, critique, ...(a.gel === undefined ? {} : { gel: a.gel }), ...(sa.perce === true ? { perce: [] } : {}), ...(sa.eclatement === undefined ? {} : { eclatement: sa.eclatement }) })
    }
    ev.push({ type: 'salve', x: v.x, y: v.y, arme: a.id })
  })
}

/** Où est une écharde de givre (voir `Arme.condense`) : sa place sur son cercle, qui tourne lentement autour du vaisseau. */
export function placeDeLEcharde(c: ConfigVaisseau, m: Monde, e: Monde['echardes'][number]): { x: number; y: number; an: number } {
  const cd = c.armes[e.arme]?.condense
  const an = (e.place / (cd?.max ?? 5)) * Math.PI * 2 + m.t * 0.7
  const r = cd?.rayon ?? 16
  return { x: m.vaisseau.x + Math.cos(an) * r, y: m.vaisseau.y + Math.sin(an) * r, an }
}
/** LES ÉCHARDES DE GIVRE (voir `Arme.condense`) : elles se forment, attendent, et partent en rafale vers les insectes à portée. */
function condenserLesEchardes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const cd = a.condense
    if (cd === undefined || m.phase !== 'vol') return
    const miennes = m.echardes.filter((e) => e.arme === i)
    // (la formation : une place libre ; pleines, l'horloge attend — la suivante viendra `cadence` après un départ)
    if (miennes.length >= cd.max) m.armesA[i] = Math.max(m.armesA[i] ?? 0, m.t + a.cadence)
    else if (m.t >= (m.armesA[i] ?? 0)) {
      const prises = new Set(miennes.map((e) => e.place))
      let place = 0
      while (prises.has(place)) place++
      const e = { id: m.prochainId++, arme: i, nee: m.t, place }
      m.echardes.push(e)
      miennes.push(e)
      m.armesA[i] = m.t + a.cadence
      const pe = placeDeLEcharde(c, m, e)
      ev.push({ type: 'condensation', x: pe.x, y: pe.y })
    }
    // (les cibles : à portée, le verrouillé d'abord, puis du plus proche au plus lointain)
    const ve = ennemiVerrouille(m)
    const cibles = m.ennemis
      .filter((e) => e.pv > 0 && choisissable(m, e) && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e))
      .sort((p, q) => (p === ve ? -1 : q === ve ? 1 : Math.hypot(p.corps.x - v.x, p.corps.y - v.y) - Math.hypot(q.corps.x - v.x, q.corps.y - v.y)))
    // (la rafale : toutes les prêtes, l'une après l'autre)
    if (cibles.length > 0 && !miennes.some((e) => e.depart !== undefined)) {
      const pretes = miennes.filter((e) => m.t - e.nee >= cd.apparition).sort((p, q) => p.place - q.place)
      pretes.forEach((e, k) => {
        e.depart = m.t + k * cd.intervalle
        e.rang = k
      })
    }
    for (const e of miennes) {
      if (e.depart === undefined || m.t < e.depart) continue
      // (plus personne à portée : elle reste, et attendra la prochaine rafale)
      if (cibles.length === 0) {
        delete e.depart
        continue
      }
      const cible = cibles[(e.rang ?? 0) % cibles.length]
      const p = placeDeLEcharde(c, m, e)
      m.echardes.splice(m.echardes.indexOf(e), 1)
      const an = Math.atan2(cible.corps.y - p.y, cible.corps.x - p.x)
      const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, a))
      m.obus.push({ id: m.prochainId++, x: p.x, y: p.y, vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, vie: a.vie, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: a.id, critique, verrou: cible.id, ...(a.gel === undefined ? {} : { gel: a.gel }) })
      ev.push({ type: 'echarde', x: p.x, y: p.y, arme: a.id })
    }
  })
}

/** LES ESSAIMS (voir `Arme.essaim`) : à la cadence, un insecte à portée, `nombre` missiles, chacun sa cible tirée au hasard (le verrouillé pour tous). */
function tirerLesEssaims(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const es = a.essaim
    if (es === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    const ve = ennemiVerrouille(m)
    const cibles = ve !== null && aPortee(ve) ? [ve] : m.ennemis.filter((e) => choisissable(m, e) && aPortee(e))
    if (cibles.length === 0) return
    m.armesA[i] = m.t + a.cadence
    const bo = a.bouche
    const x0 = bo === undefined ? v.x : v.x + Math.cos(v.cap) * bo.x - Math.sin(v.cap) * bo.y
    const y0 = bo === undefined ? v.y : v.y + Math.sin(v.cap) * bo.x + Math.cos(v.cap) * bo.y
    // (LES MISSILES SE DISTRIBUENT — Keko, 16/11 : « pas tous les missiles sur une même cible : on prend toutes les cibles
    // à portée et on leur attribue les missiles un par un, au hasard » : tirés chacun de son côté, plusieurs tombaient sur
    // le même insecte ; les insectes à portée sont MÉLANGÉS, et chacun reçoit un missile avant qu'un autre en ait deux)
    const ordre: Ennemi[] = []
    for (let tour = 0; ordre.length < es.nombre; tour++) {
      const paquet = [...cibles]
      for (let j = paquet.length - 1; j > 0; j--) {
        const r = Math.min(j, Math.floor(tire(m.graine, m.prochainId, 22, tour * 64 + j) * (j + 1)))
        ;[paquet[j], paquet[r]] = [paquet[r], paquet[j]]
      }
      ordre.push(...paquet)
    }
    for (let k = 0; k < es.nombre; k++) {
      const id = m.prochainId++
      const cible = ordre[k]
      // (il part dans une direction tirée au hasard, à ±`eventail` de sa cible)
      const an = Math.atan2(cible.corps.y - y0, cible.corps.x - x0) + (tire(m.graine, id, 23) - 0.5) * 2 * es.eventail
      const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, id, 12) < probaDeCritique(chanceDeCritique(c, a))
      m.obus.push({ id, x: x0, y: y0, vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, vie: a.vie, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: a.id, critique, ...effetsDuTir(a), ...(es.taille === undefined ? {} : { taille: es.taille }), traque: { cible: cible.id, nee: m.t, v0: a.vitesse, acces: es.acces, pointe: es.pointe, braquage: es.braquage, chaos: es.chaos, pas: es.pas * (0.7 + 0.6 * tire(m.graine, id, 24)), calme: es.calme, reprise: es.reprise } })
    }
    ev.push({ type: 'essaim', x: x0, y: y0, arme: a.id })
  })
}

/** LES SILOS (voir `Arme.silo`) : à la cadence, un missile sort du toit pour l'insecte le plus fort à portée. */
function tirerLesSilos(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const si = a.silo
    if (si === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => e.asteroide === undefined && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    const ve = ennemiVerrouille(m)
    let cible: Ennemi | null = ve !== null && aPortee(ve) ? ve : null
    if (cible === null)
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aPortee(e)) continue
        if (cible === null || rangDeChasse(e) > rangDeChasse(cible) || (rangDeChasse(e) === rangDeChasse(cible) && e.pv > cible.pv)) cible = e
      }
    if (cible === null) return
    m.armesA[i] = m.t + a.cadence
    const vie = si.montee + si.chute
    // (IL GARDE L'ÉLAN DU VAISSEAU PENDANT SA MONTÉE — Keko, 27/11 : « quand je tire et que je vais vers le haut, on dirait
    // que le missile apparaît sous moi » : parti du point de tir, il restait en arrière d'un vaisseau qui file)
    m.obus.push({ id: m.prochainId++, x: v.x, y: v.y, vx: v.vx, vy: v.vy, vie, vie0: vie, degats: 0, guide: false, arme: a.id, ...effetsDuTir(a), silo: { cible: cible.id, montee: si.montee, tx: cible.corps.x, ty: cible.corps.y } })
    ev.push({ type: 'silo', x: v.x, y: v.y, cible: cible.id, arme: a.id })
  })
}

/** La bouche d'une arme, dans le monde (sans bouche : le centre du vaisseau). */
export function boucheDansLeMonde(v: Vaisseau, a: Arme): Vecteur {
  const bo = a.bouche
  return bo === undefined ? { x: v.x, y: v.y } : { x: v.x + Math.cos(v.cap) * bo.x - Math.sin(v.cap) * bo.y, y: v.y + Math.sin(v.cap) * bo.x + Math.cos(v.cap) * bo.y }
}

/** LES SPHÈRES DE PLASMA (voir `Arme.sphere`) : le lancer, le vol tout droit, les petits tirs sur les insectes proches, l'extinction. */
/** LE RAYON DE L'ANNEAU D'UNE BOULE MAGNÉTIQUE (voir `Arme.sphere.magnetisme`), `age` secondes après sa naissance : il part du bord, se referme de plus en plus vite sur elle, et renaît au bord. */
export function anneauMagnetique(mg: { rayon: number; periode: number }, age: number): number {
  const u = (Math.max(0, age) % mg.periode) / mg.periode
  return mg.rayon * (1 - u * u)
}

function menerLesSpheres(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const sp = a.sphere
    if (sp === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (cible = e)
      }
    }
    // (SANS CIBLE, DROIT DEVANT — voir `Arme.sansCible`)
    if (cible === undefined && a.sansCible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const b = boucheDansLeMonde(v, a)
    const cap = cible === undefined ? v.cap : Math.atan2(cible.corps.y - b.y, cible.corps.x - b.x)
    m.spheres.push({ id: m.prochainId++, arme: i, x: b.x, y: b.y, vx: Math.cos(cap) * sp.vitesse, vy: Math.sin(cap) * sp.vitesse, nee: m.t, tirA: m.t + sp.periode * 0.5 })
    ev.push({ type: 'sphere', x: b.x, y: b.y, arme: a.id })
  })
  for (let k = m.spheres.length - 1; k >= 0; k--) {
    const s = m.spheres[k]
    const a = c.armes[s.arme]
    const sp = a?.sphere
    if (a === undefined || sp === undefined || m.t - s.nee >= sp.duree) {
      m.spheres.splice(k, 1)
      ev.push({ type: 'sphereFinie', x: s.x, y: s.y })
      // (COURT-CIRCUIT : elle finit en décharge — voir `Arme.sphere.court`)
      const cc = sp?.court
      if (a !== undefined && cc !== undefined && m.phase === 'vol') {
        const r = sp!.rayon * cc.taille
        ev.push({ type: 'courtCircuit', x: s.x, y: s.y, rayon: r })
        for (const e of [...m.ennemis]) {
          if (Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > r + rayonDe(c, e)) continue
          const critique = critiqueTire(c, m, a, e)
          effetsDuCoup(c, m, a, e, ev)
          blesser(m, e, a.degats * cc.part * (1 + (s.charge ?? 0)) * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
          ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
          if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
        }
      }
      continue
    }
    const x0 = s.x
    const y0 = s.y
    // (POLARITÉ : elle vire vers sa proie — voir `Arme.sphere.poursuite`)
    const po = sp.poursuite
    if (po !== undefined && m.phase === 'vol') {
      const ve = ennemiVerrouille(m)
      let proie: Ennemi | undefined = ve !== null && Math.hypot(ve.corps.x - s.x, ve.corps.y - s.y) <= po.vue + rayonDe(c, ve) ? ve : undefined
      if (proie === undefined) {
        let dc = Infinity
        for (const e of m.ennemis) {
          const d = Math.hypot(e.corps.x - s.x, e.corps.y - s.y)
          if (choisissable(m, e) && d <= po.vue + rayonDe(c, e) && d < dc) (dc = d), (proie = e)
        }
      }
      if (proie !== undefined) {
        const dx = proie.corps.x - s.x
        const dy = proie.corps.y - s.y
        const d = Math.hypot(dx, dy) || 1
        // (sur elle, elle ralentit : elle s'y pose au lieu de la dépasser et de tourner autour)
        const voulue = sp.vitesse * Math.min(1, d / 12)
        const k = Math.min(1, po.force * dt)
        s.vx += ((dx / d) * voulue - s.vx) * k
        s.vy += ((dy / d) * voulue - s.vy) * k
      }
    }
    s.x += s.vx * dt
    s.y += s.vy * dt
    // (HAUTE TENSION : sa course laisse une traînée électrique — voir `Arme.sphere.trainee` ; un bout tous les 4 au moins,
    // pour que l'éclair ait de quoi serpenter)
    const tr = sp.trainee
    if (tr !== undefined && m.phase === 'vol') {
      let si = m.sillons.find((x) => x.balle === s.id)
      if (si === undefined) {
        // (`largeur` 0 : TOUTE LA ZONE DE LA BOULE — Keko, 24/11 : « une traînée dont la largeur est égale à la zone totale de la
        // bobine ; beaucoup moins de dégâts, mais beaucoup plus large » : son rayon, Grande bobine et cartes « Portée » comprises)
        si = { arme: a.id, parSegment: true, balle: s.id, segments: [], nee: m.t, duree: tr.duree, dps: tr.dps, largeur: tr.largeur > 0 ? tr.largeur : sp.rayon, ...(a.electrocution === undefined ? {} : { electrocution: a.electrocution }) }
        m.sillons.push(si)
      }
      const der = si.segments[si.segments.length - 1]
      if (der !== undefined && Math.hypot(der.x1 - der.x0, der.y1 - der.y0) < 4 && m.t - (der.t ?? m.t) < 0.2) (der.x1 = s.x), (der.y1 = s.y)
      else si.segments.push({ x0: der?.x1 ?? x0, y0: der?.y1 ?? y0, x1: s.x, y1: s.y, t: m.t })
    }
    // (MAGNÉTISME : son anneau se referme, emporte les cristaux et pousse les insectes vers elle — voir `Arme.sphere.magnetisme`)
    const mg = sp.magnetisme
    if (mg !== undefined && m.phase === 'vol') {
      const age = m.t - s.nee
      const ici = anneauMagnetique(mg, age)
      const avant = anneauMagnetique(mg, Math.max(0, age - dt))
      // (le balayage de ce pas : de `avant` à `ici` ; un anneau qui renaît au bord ne balaie rien)
      const balaye = (d: number): boolean => ici < avant && d <= avant && d >= ici
      // (UNE IMPULSION PAR TOUR : poussé, l'insecte était rattrapé par l'anneau à l'image suivante, et emporté jusqu'à la
      // boule — mesuré, 44 en une seconde)
      const tour = Math.floor(Math.max(0, age) / mg.periode)
      if (s.tour !== tour) (s.tour = tour), (s.pousses = [])
      for (const e of m.ennemis) {
        if (e.asteroide !== undefined || sousSonBouclier(e)) continue
        const dx = s.x - e.corps.x
        const dy = s.y - e.corps.y
        const d = Math.hypot(dx, dy)
        if (d < 1 || s.pousses!.includes(e.id) || (!balaye(d - rayonDe(c, e)) && !balaye(d))) continue
        s.pousses!.push(e.id)
        // (UN PETIT BOND vers elle, pas un élan : la pointe d'un insecte l'aurait bu à l'image suivante — mesuré, le test ne
        // le voyait pas bouger ; jamais jusque dans la boule)
        const pas = Math.min(mg.impulsion, Math.max(0, d - rayonDe(c, e) - 2))
        e.corps = { ...e.corps, x: e.corps.x + (dx / d) * pas, y: e.corps.y + (dy / d) * pas }
      }
      // (LES CRISTAUX : touchés, emportés avec l'anneau ; au centre, ils comptent en expérience — Keko, 24/11 : « ajoutés à
      // l'XP, pas envoyés sur le vaisseau » ; ni les plaques, ni les soins, ni l'aimant, ni ceux que le vaisseau aimante déjà ;
      // l'expérience n'est qu'au vortex : ailleurs, les cristaux sont du minerai, ils restent au vaisseau)
      for (let n = c.invasion.active ? m.pepites.length - 1 : -1; n >= 0; n--) {
        const q = m.pepites[n]
        if (q.aimanteeA !== undefined || q.aimant === true || q.plaque === true || q.objet !== undefined || q.soin === true || q.puce === true) continue
        const dx = q.x - s.x
        const dy = q.y - s.y
        const d = Math.hypot(dx, dy)
        if (q.emportee !== s.id) {
          if (q.emportee !== undefined || !balaye(d)) continue
          q.emportee = s.id
        }
        // (l'anneau renaît au bord, ou il a atteint la boule : le cristal compte)
        if (ici >= avant || ici <= 3 || d <= 3) {
          m.pepites.splice(n, 1)
          gagnerLaPepite(c, m, q, ev)
          ev.push({ type: 'ramasse', x: s.x, y: s.y, par: 'joueur', minerai: q.minerai })
          continue
        }
        const r = Math.min(d, ici)
        q.x = s.x + (d > 0 ? (dx / d) * r : 0)
        q.y = s.y + (d > 0 ? (dy / d) * r : 0)
        q.vx = 0
        q.vy = 0
      }
    }
    if (m.t < s.tirA) continue
    s.tirA = m.t + sp.periode
    // (LA FOUDRE : les plus proches dans son rayon, frappés à l'instant — voir `Arme.sphere.foudre`)
    if (sp.foudre !== undefined) {
      const proches = ciblesDeLaBobine(c, m, s, sp.rayon, sp.foudre.cibles)
      // (un éclair : de `de` à `e`, `part` de ses dégâts)
      const frapper = (e: Ennemi, de: { x: number; y: number }, part: number): void => {
        const critique = critiqueTire(c, m, a, e)
        effetsDuCoup(c, m, a, e, ev)
        blesser(m, e, a.degats * (1 + (s.charge ?? 0)) * part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        // (ACCUMULATEUR : un critique la charge pour la suite — voir `Arme.sphere.accumulateur`)
        if (critique && sp.accumulateur !== undefined) {
          s.charge = (s.charge ?? 0) + sp.accumulateur
          ev.push({ type: 'sphereChargee', x: s.x, y: s.y, charge: s.charge })
        }
        ev.push({ type: 'foudre', x0: de.x, y0: de.y, x1: e.corps.x, y1: e.corps.y })
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
      const rb = sp.foudre.rebonds
      const ev2 = sp.foudre.eventail
      for (const e of proches) {
        frapper(e, s, 1)
        // (ORAGE : il lance ses arcs sur les plus proches de lui — voir `Arme.sphere.foudre.eventail`)
        if (ev2 !== undefined) {
          const voisins = m.ennemis
            .filter((o) => o !== e && o.pv > 0 && Math.hypot(o.corps.x - e.corps.x, o.corps.y - e.corps.y) <= ev2.saut + rayonDe(c, o))
            // (les insectes d'abord, puis les roches masquées — voir `choisissable`)
            .sort((p, q) => Number(!choisissable(m, p)) - Number(!choisissable(m, q)) || Math.hypot(p.corps.x - e.corps.x, p.corps.y - e.corps.y) - Math.hypot(q.corps.x - e.corps.x, q.corps.y - e.corps.y))
            .slice(0, ev2.n)
          const de = { x: e.corps.x, y: e.corps.y }
          for (const o of voisins) if (o.pv > 0 && m.ennemis.includes(o)) frapper(o, de, 1)
        }
        // (CONDUCTION : puis il saute d'ennemi en ennemi — voir `Arme.sphere.foudre.rebonds`)
        if (rb === undefined) continue
        const chaine = new Set<Ennemi>([e])
        let der = { x: e.corps.x, y: e.corps.y }
        for (let k = 1; k <= rb.n; k++) {
          let suiv: Ennemi | undefined
          // (les insectes d'abord, puis les roches masquées — voir `choisissable`)
          for (const tous of [false, true]) {
            if (suiv !== undefined) break
            let dc = Infinity
            for (const o of m.ennemis) {
              if (chaine.has(o) || (!tous && !choisissable(m, o))) continue
              const d = Math.hypot(o.corps.x - der.x, o.corps.y - der.y)
              if (d <= rb.saut + rayonDe(c, o) && d < dc) (dc = d), (suiv = o)
            }
          }
          if (suiv === undefined) break
          chaine.add(suiv)
          const ici = { x: suiv.corps.x, y: suiv.corps.y }
          frapper(suiv, der, Math.pow(rb.attenuation, k))
          der = ici
        }
      }
      if (proches.length > 0) ev.push({ type: 'sphereTir', x: s.x, y: s.y, tirs: proches.length })
      continue
    }
    // (un petit trait sur CHAQUE insecte à portée d'elle : il part vers lui, un peu de travers, et le rattrape en zigzaguant)
    let tirs = 0
    for (const e of m.ennemis) {
      if (Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > sp.rayon + rayonDe(c, e)) continue
      const id = m.prochainId++
      const an = Math.atan2(e.corps.y - s.y, e.corps.x - s.x) + (tire(m.graine, id, 23) - 0.5) * 1.6
      const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, id, 12) < probaDeCritique(chanceDeCritique(c, a))
      m.obus.push({ id, x: s.x, y: s.y, vx: Math.cos(an) * sp.vitesseTir, vy: Math.sin(an) * sp.vitesseTir, vie: 1, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: 'arcane', critique, traque: { cible: e.id, nee: m.t, v0: sp.vitesseTir, acces: 200, pointe: 260, braquage: 14, chaos: 0.9, pas: 0.09, calme: 0.3, reprise: 20 } })
      tirs++
    }
    if (tirs > 0) ev.push({ type: 'sphereTir', x: s.x, y: s.y, tirs })
  }
}

/** LES MÉTÉORES D'ARCANE (voir `Arme.meteore`) : le choix de l'insecte, la chute qui le suit, l'impact. */
function menerLesMeteores(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const me = a.meteore
    if (me === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const d = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    let cible = ennemiVerrouille(m)
    if (cible === null || d(cible) > a.portee + c.ennemi.rayon) {
      cible = null
      for (const e of m.ennemis) if (choisissable(m, e) && d(e) <= a.portee + rayonDe(c, e) && (cible === null || d(e) < d(cible))) cible = e
    }
    if (cible === null) return
    m.armesA[i] = m.t + a.cadence
    const id = m.prochainId++
    m.meteores.push({ id, arme: i, cible: cible.id, x: cible.corps.x, y: cible.corps.y, lancee: m.t, tombe: m.t + me.chute })
    const b = boucheDansLeMonde(v, a)
    ev.push({ type: 'meteore', id, x: cible.corps.x, y: cible.corps.y, arme: a.id, x0: b.x, y0: b.y })
  })
  for (let k = m.meteores.length - 1; k >= 0; k--) {
    const mt = m.meteores[k]
    const a = c.armes[mt.arme]
    const me = a?.meteore
    if (a === undefined || me === undefined) {
      m.meteores.splice(k, 1)
      continue
    }
    // (le point de chute suit son insecte tant qu'il vit)
    const e0 = m.ennemis.find((e) => e.id === mt.cible)
    if (e0 !== undefined) (mt.x = e0.corps.x), (mt.y = e0.corps.y)
    if (m.t < mt.tombe) continue
    m.meteores.splice(k, 1)
    ev.push({ type: 'meteoreImpact', id: mt.id, x: mt.x, y: mt.y })
    // (elle ne frappe QUE son insecte — plus de zone d'effet)
    if (e0 !== undefined) {
      const e = e0
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
}

/** LES PUITS DE PLASMA (voir `Arme.puits`) : le lancer au cœur de la nuée, le vol, l'aspiration, l'éclat. */
function menerLesPuits(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const pu = a.puits
    if (pu === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    // (au cœur de la nuée : l'insecte qui a le plus de voisins dans le rayon du puits ; le verrouillé d'abord)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let meilleur = -1
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aPortee(e)) continue
        const n = m.ennemis.filter((o) => Math.hypot(o.corps.x - e.corps.x, o.corps.y - e.corps.y) <= pu.rayon).length
        if (n > meilleur) (meilleur = n), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const b = boucheDansLeMonde(v, a)
    const { x, y } = cible.corps
    m.puits.push({ id: m.prochainId++, arme: i, x0: b.x, y0: b.y, cx: b.x, cy: b.y, x, y, lance: m.t, arrive: m.t + Math.hypot(x - b.x, y - b.y) / pu.vitesse, ouvert: false })
    ev.push({ type: 'puits', x: b.x, y: b.y, arme: a.id })
  })
  for (let k = m.puits.length - 1; k >= 0; k--) {
    const p = m.puits[k]
    const a = c.armes[p.arme]
    const pu = a?.puits
    if (a === undefined || pu === undefined) {
      m.puits.splice(k, 1)
      continue
    }
    if (!p.ouvert) {
      const u = Math.min(1, (m.t - p.lance) / Math.max(1e-6, p.arrive - p.lance))
      p.cx = p.x0 + (p.x - p.x0) * u
      p.cy = p.y0 + (p.y - p.y0) * u
      if (u < 1) continue
      p.ouvert = true
      ev.push({ type: 'puitsOuvert', x: p.x, y: p.y, rayon: pu.rayon })
    }
    // (OUVERT : il tire vers son centre ce qui est dans son rayon — sans le dépasser)
    for (const e of m.ennemis) {
      if (sousSonBouclier(e)) continue
      const dx = p.x - e.corps.x
      const dy = p.y - e.corps.y
      const d = Math.hypot(dx, dy)
      if (d > pu.rayon + rayonDe(c, e) || d < 1e-6) continue
      const pas = Math.min(d, pu.force * dt)
      e.corps = { ...e.corps, x: e.corps.x + (dx / d) * pas, y: e.corps.y + (dy / d) * pas }
    }
    if (m.t < p.arrive + pu.duree) continue
    // (L'ÉCLAT : tout ce qui est près du centre)
    m.puits.splice(k, 1)
    ev.push({ type: 'puitsEclate', x: p.x, y: p.y, rayon: pu.eclat })
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - p.x, e.corps.y - p.y) > pu.eclat + rayonDe(c, e)) continue
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
}

/** LES RAILGUNS (voir `Arme.rail`) : à la cadence, un insecte à portée, le trait instantané — sur la ligne qui en traverse le plus. */
function tirerLesRails(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const ra = a.rail
    if (ra === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const b = boucheDansLeMonde(v, a)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - b.x, e.corps.y - b.y) <= a.portee + rayonDe(c, e)
    const enVue = m.ennemis.filter((e) => choisissable(m, e) && aPortee(e))
    if (enVue.length === 0) return
    // (ceux que traverse la ligne de la bouche, dans la direction `an`, sur toute la portée)
    const traverses = (an: number): Ennemi[] => {
      const ux = Math.cos(an)
      const uy = Math.sin(an)
      return m.ennemis.filter((e) => {
        const ex = e.corps.x - b.x
        const ey = e.corps.y - b.y
        const le = ex * ux + ey * uy
        return le >= -rayonDe(c, e) && le <= a.portee + rayonDe(c, e) && Math.abs(ex * uy - ey * ux) <= ra.largeur + rayonDe(c, e)
      })
    }
    const ve = ennemiVerrouille(m)
    let an: number
    if (ve !== null && aPortee(ve)) an = Math.atan2(ve.corps.y - b.y, ve.corps.x - b.x)
    else {
      let meilleur = -1
      let dc = Infinity
      an = 0
      for (const e of enVue) {
        const a0 = Math.atan2(e.corps.y - b.y, e.corps.x - b.x)
        const n = traverses(a0).length
        const d = Math.hypot(e.corps.x - b.x, e.corps.y - b.y)
        if (n > meilleur || (n === meilleur && d < dc)) (meilleur = n), (dc = d), (an = a0)
      }
    }
    m.armesA[i] = m.t + a.cadence
    const touches = traverses(an)
    ev.push({ type: 'rail', x0: b.x, y0: b.y, x1: b.x + Math.cos(an) * a.portee, y1: b.y + Math.sin(an) * a.portee, arme: a.id })
    for (const e of touches) {
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      effetsDuCoup(c, m, a, e, ev)
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  })
}

/** Une ancre de tentacule (en unités du vaisseau, le nez vers +x), dans le monde. */
export function ancreDansLeMonde(v: Vaisseau, a: [number, number]): Vecteur {
  return { x: v.x + Math.cos(v.cap) * a[0] - Math.sin(v.cap) * a[1], y: v.y + Math.sin(v.cap) * a[0] + Math.cos(v.cap) * a[1] }
}

/** LES TENTACULES (voir `Arme.tentacule`) : chacune prend sa cible, s'étend, pique, reste plantée, se rétracte, se repose. */
/** LA PORTÉE D'UNE TENTACULE OU D'UN FOUET, déployés (voir `Arme.deploiement`) : leur portée, grandie par l'envergure. */
export function porteeTentaculaire(c: ConfigVaisseau, m: Monde, a: Arme): number {
  const d = c.armes.find((x) => x.deploiement !== undefined)?.deploiement
  return d === undefined ? a.portee : a.portee * (1 + (d.max - 1) * m.deploiement)
}
/** LE DÉPLOIEMENT (voir `Arme.deploiement`) : il monte dès que le vaisseau ne pousse plus, retombe quand il pousse. */
function deployerLesTentacules(c: ConfigVaisseau, m: Monde, dt: number): void {
  const d = c.armes.find((x) => x.deploiement !== undefined)?.deploiement
  if (d === undefined || m.phase !== 'vol') {
    m.deploiement = 0
    return
  }
  const lache = m.vaisseau.poussee < d.seuil
  m.deploiement = lache ? Math.min(1, m.deploiement + dt / d.montee) : Math.max(0, m.deploiement - dt / d.descente)
}
/**
 * LA MAÎTRISE « RAYON D'ACTION » de l'arbre du hangar (Keko, 11/12 : « augmenter la zone et la portée progressivement
 * jusqu'à un maximum tant que le vaisseau n'accélère plus ; pas forcément immobile, il y a une petite inertie » ; le mot,
 * « en stationnaire ») : la détection de l'Envergure du Kraken — le vaisseau ne pousse plus —, qui monte en `montee`
 * secondes et retombe en `descente` ; la page en fait un bonus de zone et de portée de toutes les armes, jusqu'à `max`
 * (d'abord 15 % des explosions à 140 % de zone : ne valait que pour la zone).
 */
// (`montee` 5 → 2 — Keko, 12/12)
export const STATIONNAIRE = { max: 0.3, montee: 2, descente: 0.5, seuil: 0.05 }
function tenirLeStationnaire(c: ConfigVaisseau, m: Monde, dt: number): void {
  // (L'ANCRAGE, la relique — voir `ConfigVaisseau.ancrage` : la même montée, sa jauge à elle)
  if (c.ancrage > 0 && m.phase === 'vol') {
    const a = m.ancre ?? 0
    m.ancre = m.vaisseau.poussee < STATIONNAIRE.seuil ? Math.min(1, a + dt / STATIONNAIRE.montee) : Math.max(0, a - dt / STATIONNAIRE.descente)
  }
  if (!maitrise(c, 'portee') || m.phase !== 'vol') {
    m.stationnaire = 0
    return
  }
  const s = m.stationnaire ?? 0
  m.stationnaire = m.vaisseau.poussee < STATIONNAIRE.seuil ? Math.min(1, s + dt / STATIONNAIRE.montee) : Math.max(0, s - dt / STATIONNAIRE.descente)
}
function menerLesTentacules(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const te = a.tentacule
    if (te === undefined) return
    // (une par ancre, nées au repos)
    for (let k = 0; k < te.ancres.length; k++) if (!m.tentacules.some((x) => x.arme === i && x.ancre === k)) m.tentacules.push({ arme: i, ancre: k, fait: 'repos', depuis: -1e9, cible: null, tx: 0, ty: 0, u: 0, virage: 0 })
  })
  // (TOUR À TOUR : une seule part, de la racine la plus proche de sa cible — voir `Arme.tentacule.alterne`)
  c.armes.forEach((a, i) => {
    const te = a.tentacule
    if (te?.alterne !== true || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const libres = m.tentacules.filter((x) => x.arme === i && x.fait === 'repos')
    if (libres.length === 0) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= porteeTentaculaire(c, m, a) + rayonDe(c, e)
    const visees = new Set(m.tentacules.filter((x) => x.fait !== 'repos').map((x) => x.cible))
    const ve = ennemiVerrouille(m)
    let choix: Ennemi | undefined = ve !== null && aPortee(ve) ? ve : undefined
    if (choix === undefined) {
      let dc = Infinity
      let dLibre = Infinity
      let proche: Ennemi | undefined
      let libre: Ennemi | undefined
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aPortee(e)) continue
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (d < dc) (dc = d), (proche = e)
        if (!visees.has(e.id) && d < dLibre) (dLibre = d), (libre = e)
      }
      choix = libre ?? proche
    }
    if (choix === undefined) return
    const cible = choix
    const distance = (x: Tentacule): number => {
      const an = ancreDansLeMonde(v, te.ancres[x.ancre] ?? [0, 0])
      return Math.hypot(cible.corps.x - an.x, cible.corps.y - an.y)
    }
    const partir = (x: Tentacule, virage: number): void => {
      x.fait = 'aller'
      x.faits = 0
      x.depuis = m.t
      x.cible = cible.id
      x.tx = cible.corps.x
      x.ty = cible.corps.y
      x.virage = virage
    }
    const tn = libres.reduce((b, x) => (distance(x) < distance(b) ? x : b))
    const an = ancreDansLeMonde(v, te.ancres[tn.ancre] ?? [0, 0])
    const h = tire(m.graine, m.prochainId++, 31)
    partir(tn, (h < 0.5 ? -1 : 1) * te.virage * (0.6 + 0.8 * Math.abs(h - 0.5)))
    m.armesA[i] = m.t + a.cadence
    ev.push({ type: 'tentacule', x: an.x, y: an.y })
  })
  for (const tn of m.tentacules) {
    const a = c.armes[tn.arme]
    const te = a?.tentacule
    if (a === undefined || te === undefined) continue
    const an = ancreDansLeMonde(v, te.ancres[tn.ancre] ?? [0, 0])
    const age = m.t - tn.depuis
    const cible = tn.cible === null ? undefined : m.ennemis.find((e) => e.id === tn.cible)
    if (cible !== undefined) (tn.tx = cible.corps.x), (tn.ty = cible.corps.y)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - an.x, e.corps.y - an.y) <= porteeTentaculaire(c, m, a) + rayonDe(c, e)
    if (tn.fait === 'repos') {
      tn.u = 0
      if (te.alterne === true || m.phase !== 'vol' || age < a.cadence) continue
      let choix: Ennemi | undefined
      const ve = ennemiVerrouille(m)
      if (ve !== null && aPortee(ve)) choix = ve
      else {
        // (le plus proche que les autres ne visent pas ; sinon le plus proche tout court)
        const visees = new Set(m.tentacules.filter((x) => x !== tn && x.fait !== 'repos').map((x) => x.cible))
        let dc = Infinity
        let dLibre = Infinity
        let libre: Ennemi | undefined
        let proche: Ennemi | undefined
        for (const e of m.ennemis) {
          if (!choisissable(m, e) || !aPortee(e)) continue
          const d = Math.hypot(e.corps.x - an.x, e.corps.y - an.y)
          if (d < dc) (dc = d), (proche = e)
          if (!visees.has(e.id) && d < dLibre) (dLibre = d), (libre = e)
        }
        choix = libre ?? proche
      }
      if (choix === undefined) continue
      tn.fait = 'aller'
      tn.depuis = m.t
      tn.cible = choix.id
      tn.tx = choix.corps.x
      tn.ty = choix.corps.y
      // (son virage : d'un côté ou de l'autre, plus ou moins fort, tiré au hasard)
      const h = tire(m.graine, m.prochainId++, 31)
      tn.virage = (h < 0.5 ? -1 : 1) * te.virage * (0.6 + 0.8 * Math.abs(h - 0.5))
      ev.push({ type: 'tentacule', x: an.x, y: an.y })
    } else if (tn.fait === 'aller') {
      // (sa cible morte, ou partie trop loin : elle se rétracte d'où elle en est)
      if (cible === undefined || Math.hypot(tn.tx - an.x, tn.ty - an.y) > (porteeTentaculaire(c, m, a) + c.ennemi.rayon) * 1.3 + (te.alterne === true ? 20 : 0)) {
        tn.fait = 'retour'
        tn.depuis = m.t - (1 - tn.u) * te.retour
        continue
      }
      tn.u = Math.min(1, age / te.aller)
      if (tn.u >= 1) {
        tn.fait = 'plantee'
        tn.depuis = m.t
        // (LA LACÉRATION : son premier coup — voir `Arme.tentacule.lacere`)
        if (te.lacere !== undefined) {
          tn.faits = 1
          tn.frappeA = m.t
          ev.push({ type: 'laceration', x: cible.corps.x, y: cible.corps.y, ancre: tn.ancre, n: 0 })
          coupDeTentacule(c, m, a, tn.arme, cible, an.x, an.y, ev, te.lacere.part)
        } else {
          ev.push({ type: 'piqure', x: cible.corps.x, y: cible.corps.y })
          coupDeTentacule(c, m, a, tn.arme, cible, an.x, an.y, ev)
        }
      }
    } else if (tn.fait === 'plantee') {
      tn.u = 1
      // (LA LACÉRATION : elle reste et frappe encore ; sa cible morte, sur l'insecte le plus proche à portée de sa racine ;
      // plus personne, elle se retire)
      const la = te.lacere
      if (la !== undefined && (tn.faits ?? 0) < la.coups) {
        if (m.t >= (tn.frappeA ?? 0) + la.intervalle) {
          let proie = cible !== undefined && cible.pv > 0 && choisissable(m, cible) ? cible : undefined
          if (proie === undefined) {
            let dc = Infinity
            for (const e of m.ennemis) {
              if (e.pv <= 0 || !choisissable(m, e) || !aPortee(e)) continue
              const d = Math.hypot(e.corps.x - an.x, e.corps.y - an.y)
              if (d < dc) (dc = d), (proie = e)
            }
          }
          if (proie === undefined) tn.faits = la.coups
          else {
            tn.cible = proie.id
            tn.tx = proie.corps.x
            tn.ty = proie.corps.y
            ev.push({ type: 'laceration', x: proie.corps.x, y: proie.corps.y, ancre: tn.ancre, n: tn.faits ?? 0 })
            tn.faits = (tn.faits ?? 0) + 1
            tn.frappeA = m.t
            tn.depuis = m.t
            coupDeTentacule(c, m, a, tn.arme, proie, an.x, an.y, ev, la.part)
          }
        }
        if ((tn.faits ?? 0) < la.coups) continue
      }
      if (age >= te.tenue || cible === undefined) {
        tn.fait = 'retour'
        tn.depuis = m.t
      }
    } else {
      tn.u = Math.max(0, 1 - age / te.retour)
      if (tn.u <= 0) {
        tn.fait = 'repos'
        tn.depuis = m.t
        tn.cible = null
      }
    }
  }
}

/**
 * UN COUP DE LA TENTACULE — la piqûre, la lacération, le fouet, la bouture : son critique, son élément (Keko, 27/11 : la
 * Méduse électrocute, et l'élément vaut pour toutes les variations), `part` de ses dégâts ; un critique fait pousser une
 * bouture au bord de `e` qui fait face à (ox, oy) — sauf le coup d'une bouture (voir `Arme.bouture`).
 */
function coupDeTentacule(c: ConfigVaisseau, m: Monde, a: Arme, i: number, e: Ennemi, ox: number, oy: number, ev: Evenement[], part = 1, deBouture = false): void {
  const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
  effetsDuCoup(c, m, a, e, ev)
  blesser(m, e, Math.max(1, Math.round(a.degats * part)) * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
  ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
  if (critique && !deBouture && a.bouture !== undefined && e.pv > 0) bouturer(c, m, a.bouture, i, e, ox, oy, ev)
  // (L'ENVERGURE, déployée à fond, REPOUSSE — voir `Arme.deploiement.recul`)
  const re = c.armes.find((x) => x.deploiement !== undefined)?.deploiement?.recul
  if (re !== undefined && !deBouture && m.deploiement >= 1 && e.pv > 0 && e.grand !== true && e.asteroide === undefined && !sousSonBouclier(e) && m.t >= (e.repousseA ?? 0)) {
    const d = Math.hypot(e.corps.x - m.vaisseau.x, e.corps.y - m.vaisseau.y) || 1
    const ux = (e.corps.x - m.vaisseau.x) / d
    const uy = (e.corps.y - m.vaisseau.y) / d
    ev.push({ type: 'repousse', x: e.corps.x, y: e.corps.y, ux, uy })
    e.repousseA = m.t + re.tous
    e.corps = { ...e.corps, x: e.corps.x + ux * re.distance, y: e.corps.y + uy * re.distance, vx: 0, vy: 0 }
  }
  if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
}
/** Une bouture pousse sur `e`, au bord qui fait face à (ox, oy) — ou, s'il en porte déjà une, la sienne repart pour toute sa durée. */
function bouturer(c: ConfigVaisseau, m: Monde, bo: NonNullable<Arme['bouture']>, i: number, e: Ennemi, ox: number, oy: number, ev: Evenement[]): void {
  if (e.asteroide !== undefined) return
  const deja = m.boutures.find((b) => b.hote === e.id)
  if (deja !== undefined) {
    deja.jusque = m.t + bo.duree
    if (bo.croissance !== undefined) deja.ampleur = Math.min(bo.croissance.max, deja.ampleur + bo.croissance.pas)
    return
  }
  const d = Math.hypot(ox - e.corps.x, oy - e.corps.y) || 1
  const r = rayonDe(c, e) * 0.85
  const dx = ((ox - e.corps.x) / d) * r
  const dy = ((oy - e.corps.y) / d) * r
  m.boutures.push({ id: m.prochainId++, arme: i, hote: e.id, ampleur: 1, dx, dy, x: e.corps.x + dx, y: e.corps.y + dy, nee: m.t, jusque: m.t + bo.duree, frappeA: m.t + Math.min(0.3, bo.periode), frappe: -1e9, tx: 0, ty: 0 })
  ev.push({ type: 'bouture', x: e.corps.x + dx, y: e.corps.y + dy })
}
/** LES BOUTURES (voir `Arme.bouture`) : elles suivent leur hôte, piquent le voisin le plus proche, se flétrissent. */
function menerLesBoutures(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  for (let k = m.boutures.length - 1; k >= 0; k--) {
    const b = m.boutures[k]
    const a = c.armes[b.arme]
    const bo = a?.bouture
    const hote = m.ennemis.find((e) => e.id === b.hote)
    if (hote !== undefined) (b.x = hote.corps.x + b.dx), (b.y = hote.corps.y + b.dy)
    if (a === undefined || bo === undefined || hote === undefined || hote.pv <= 0 || m.t >= b.jusque || m.phase !== 'vol') {
      ev.push({ type: 'boutureFinie', x: b.x, y: b.y })
      m.boutures.splice(k, 1)
      continue
    }
    if (m.t < b.frappeA) continue
    let proie: Ennemi | undefined
    let dp = Infinity
    for (const e of m.ennemis) {
      if (e === hote || !choisissable(m, e)) continue
      const d = Math.hypot(e.corps.x - b.x, e.corps.y - b.y) - rayonDe(c, e)
      if (d <= bo.portee * b.ampleur && d < dp) (dp = d), (proie = e)
    }
    // (personne à piquer : elle guette)
    if (proie === undefined) {
      b.frappeA = m.t + 0.1
      continue
    }
    b.frappeA = m.t + bo.periode
    b.frappe = m.t
    b.tx = proie.corps.x
    b.ty = proie.corps.y
    ev.push({ type: 'coupDeBouture', x: proie.corps.x, y: proie.corps.y })
    coupDeTentacule(c, m, a, b.arme, proie, b.x, b.y, ev, bo.part * b.ampleur, true)
  }
}
/** L'angle `x` ramené dans ]−π, π]. */
const angleRamene = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x))
/** LES COUPS DE FOUET (voir `Arme.fouet`) : à la cadence, un arc vers l'insecte proche ; puis il balaie, frappant une fois ce qu'il passe. */
function menerLesFouets(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    if (a.fouet === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const portee = porteeTentaculaire(c, m, a)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= portee + rayonDe(c, e)
    const ve = ennemiVerrouille(m)
    let cible: Ennemi | undefined = ve !== null && aPortee(ve) ? ve : undefined
    if (cible === undefined) {
      let dc = Infinity
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aPortee(e)) continue
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const cap = Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
    // (le flanc tourné vers l'insecte ; droit devant ou derrière, au hasard)
    const travers = Math.sin(cap - v.cap)
    const sens = tire(m.graine, m.prochainId++, 33) < 0.5 ? -1 : 1
    const rayon = Math.max(RAYON_MIN_DU_FOUET, Math.min(portee, Math.hypot(cible.corps.x - v.x, cible.corps.y - v.y)))
    m.fouets.push({ arme: i, cap, sens, cote: Math.abs(travers) > 0.2 ? Math.sign(travers) : sens, rayon, depuis: m.t, touches: [], fini: false })
    ev.push({ type: 'fouet', x: v.x, y: v.y })
  })
  for (let k = m.fouets.length - 1; k >= 0; k--) {
    const f = m.fouets[k]
    const a = c.armes[f.arme]
    const fo = a?.fouet
    if (a === undefined || fo === undefined) {
      m.fouets.splice(k, 1)
      continue
    }
    // (il se déploie, puis balaie ; son balayage fini, il frappe encore ce qu'il a passé au dernier pas, puis ne frappe plus :
    // il se retire, le temps que la page le rentre)
    const brut = (m.t - f.depuis - DEPLOIEMENT_DU_FOUET) / fo.duree
    if (m.t - f.depuis >= DEPLOIEMENT_DU_FOUET + fo.duree + RETRAIT_DU_FOUET) m.fouets.splice(k, 1)
    if (f.fini || brut < 0) continue
    if (brut >= 1) f.fini = true
    // (ce qu'il a balayé, depuis le bord de départ : 0 à 2 × `ouverture`)
    const balaye = 2 * fo.ouverture * balayageDuFouet(Math.min(1, brut))
    for (const e of [...m.ennemis]) {
      if (e.pv <= 0 || f.touches.includes(e.id)) continue
      const dx = e.corps.x - v.x
      const dy = e.corps.y - v.y
      const d = Math.hypot(dx, dy)
      const r = rayonDe(c, e)
      // (dans la bande du slash seulement)
      if (Math.abs(d - f.rayon) > BANDE_DU_FOUET + r) continue
      const depuisLeBord = angleRamene(Math.atan2(dy, dx) - f.cap) * f.sens + fo.ouverture
      const marge = d > r ? Math.asin(r / d) : Math.PI
      if (depuisLeBord < -marge || depuisLeBord > balaye + marge) continue
      f.touches.push(e.id)
      coupDeTentacule(c, m, a, f.arme, e, v.x, v.y, ev)
    }
  }
}
/** LE FOUET (voir `Arme.fouet`) : le temps où il se déploie avant de balayer, et celui où il se retire après, en secondes. */
export const DEPLOIEMENT_DU_FOUET = 0.12
/** LE SLASH DU FOUET : jusqu'où de son arc il frappe, de part et d'autre, et la distance au vaisseau où il est tracé au plus près. */
export const BANDE_DU_FOUET = 6
export const RAYON_MIN_DU_FOUET = 14
export const RETRAIT_DU_FOUET = 0.22
/**
 * La part de son arc qu'un fouet a balayée, à la part `u` de son balayage (de 0 à 1) : il FILE D'UN COUP et freine au bout —
 * le « outExpo » du slash de pixelfx (Keko, 27/11 : « regarde la catégorie mêlée de pixelfx pour t'inspirer des effets de
 * slash, ils sont beaucoup plus jolis »), pour que le dard et le croissant aillent ensemble.
 */
export const balayageDuFouet = (u: number): number => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u))

/** Un insecte EMPOISONNÉ (voir `Ennemi.poison`) : jusqu'à `duree` d'ici — le plus long et le plus fort l'emportent. */
function empoisonner(m: Monde, e: Ennemi, po: { duree: number; dps: number }): void {
  if (sousSonBouclier(e)) return
  const encore = e.poison !== undefined && e.poison.jusque > m.t
  e.poison = { jusque: Math.max(encore ? e.poison!.jusque : 0, m.t + po.duree), dps: Math.max(encore ? e.poison!.dps : 0, po.dps) }
  e.poisonA = Math.max(e.poisonA ?? 0, e.poison.jusque)
}

/** Un insecte RONGÉ par l'acide (voir `Arme.crachat`) : jusqu'à `duree` d'ici — le plus long et le plus fort l'emportent. */
function ronger(c: ConfigVaisseau, m: Monde, e: Ennemi, ac: { duree: number; dps: number; bonus: number }, ev: Evenement[]): void {
  if (sousSonBouclier(e)) return
  if (e.asteroide !== undefined) return
  if (e.acide === undefined || e.acide.jusque <= m.t) ev.push({ type: 'ronge', id: e.id, x: e.corps.x, y: e.corps.y })
  e.acide = { jusque: Math.max(e.acide?.jusque ?? 0, m.t + dureeDEtat(c, ac.duree)), dps: Math.max(e.acide?.jusque !== undefined && e.acide.jusque > m.t ? e.acide.dps : 0, ac.dps), bonus: Math.max(e.acide?.jusque !== undefined && e.acide.jusque > m.t ? e.acide.bonus : 0, ac.bonus) }
}

/**
 * LE COUP D'UN OBUS SUR `e` : son critique est tiré au départ, sans cible ; sur un insecte vulnérable (« Point faible »),
 * un critique gagne les points de facteur de plus, et un coup qui ne l'était pas a sa chance de plus de le devenir.
 */
function coupDObus(c: ConfigVaisseau, m: Monde, o: Obus, e: Ennemi): { degats: number; critique: boolean } {
  const vu = vulnerable(c, m, e)
  // (DÉSIGNÉ : sa chance de plus, tirée à l'impact — voir `Arme.designation`)
  const d = designe(m, e, o.designation !== undefined)
  if (!vu && d === 0) return { degats: o.degats, critique: o.critique === true }
  const a = c.armes.find((x) => x.id === o.arme)
  const f = facteurDeCritique(c, a)
  const plus = 1 + c.renforts.corrosion
  const fv = vu ? ELEMENTAIRES.vulnerabilite.facteur * plus : 0
  if (o.critique === true) return { degats: (o.degats * (f + fv)) / f, critique: true }
  if (tire(m.graine, m.prochainId++, 98) < probaDeCritique((vu ? ELEMENTAIRES.vulnerabilite.chance * plus : 0) + d)) return { degats: o.degats * (f + fv), critique: true }
  return { degats: o.degats, critique: false }
}

/** Un insecte FIGÉ (voir `Ennemi.figeA`) : pris dans la glace, `duree` secondes. */
function figer(c: ConfigVaisseau, m: Monde, e: Ennemi, duree: number, sorte: 'glace' | 'etourdi', ev: Evenement[]): void {
  if (e.asteroide !== undefined || sousSonBouclier(e)) return
  // (UN GRAND N'EST PAS FIGÉ : le gel et l'étourdissement remplissent sa jauge, le gel un peu plus — voir `invasion.colosse`)
  if (e.grand === true) {
    ebranler(c, m, e, sorte === 'glace' ? c.invasion.colosse.stagger.gel : c.invasion.colosse.stagger.etourdi, ev)
    return
  }
  e.figeA = Math.max(e.figeA ?? -1, m.t + duree)
  e.fige = sorte
  // (LA CONGÉLATION FINIE, IL RESTE GIVRÉ — Keko, 01/12 : « quand la congélation prend fin, la cible reste givrée 6 s ; la
  // fin de la congélation relance l'effet de givre » : son givre court jusqu'à la durée d'un état après la glace)
  if (sorte === 'glace') {
    e.geleA = Math.max(e.geleA ?? -1, e.figeA + dureeDEtat(c, 6))
    e.ralenti = Math.min(e.ralenti ?? 1, ralentiDesArmes(c, 0.5))
  }
  ev.push({ type: 'fige', id: e.id, x: e.corps.x, y: e.corps.y, sorte })
}

/** Le ralenti le plus fort que portent les armes (leur givre, leur gel, leur nova…) ; sans givre, `defaut`. */
function ralentiDesArmes(c: ConfigVaisseau, defaut: number): number {
  let r = defaut
  let vu = false
  const fouiller = (o: unknown): void => {
    if (o === null || typeof o !== 'object') return
    for (const [cle, v] of Object.entries(o)) {
      if (cle === 'ralenti' && typeof v === 'number' && v > 0 && v < 1) r = vu ? Math.min(r, v) : v, (vu = true)
      else fouiller(v)
    }
  }
  for (const a of c.armes) fouiller(a)
  return r
}
/**
 * L'AURA GLACIALE (voir `ELEMENTAIRES.auraGlaciale`) : tout insecte à son rayon du vaisseau est sous givre — sans dégâts,
 * et sans être un coup de givre (`geler` sans `coup` : pas de Gel profond).
 */
function menerLAuraGlaciale(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  if (!c.elementaires.auraGlaciale || m.phase !== 'vol') return
  const A = ELEMENTAIRES.auraGlaciale
  const v = m.vaisseau
  const ralenti = ralentiDesArmes(c, A.ralenti)
  for (const e of m.ennemis) {
    // (SON RAYON GRANDIT AVEC LES CARTES « ZONE / PORTÉE » des armes qui givrent — Keko, 01/12 ; qui en sort reste givré 6 s)
    if (e.asteroide !== undefined || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) > A.rayon * c.auraGlaciale + rayonDe(c, e)) continue
    geler(c, m, e, 0.25, ralenti, ev)
    // (L'ESSAI : figé 1,5 s, puis libre une demi-seconde, et ainsi de suite tant qu'il y est)
    if (c.auraCongele && (e.figeA ?? -1) < m.t - 0.5) figer(c, m, e, ELEMENTAIRES.gelure.duree, 'glace', ev)
  }
}

/**
 * LA BRÛLURE SE PROPAGE (« Propagation » — voir `ELEMENTAIRES.incendie` ; Keko, 24/11 : « si deux ennemis sont très
 * proches, le feu se répand ») : chaque seconde de la partie, tout insecte en feu allume ceux qui ne brûlent pas, presque
 * collés à lui (`ecart` de bord à bord) — une brûlure entière, comme d'un coup. Ceux qu'il allume attendent la seconde suivante.
 */
function propagerLeFeu(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const P = ELEMENTAIRES.incendie
  if (!c.elementaires.incendie || Math.floor(m.t / P.periode) === Math.floor((m.t - dt) / P.periode)) return
  const enFeu = m.ennemis.filter((e) => e.asteroide === undefined && (e.bruleA ?? -1) > m.t)
  for (const a of enFeu)
    for (const b of m.ennemis) {
      if (b === a || b.asteroide !== undefined || (b.bruleA ?? -1) > m.t) continue
      if (Math.hypot(b.corps.x - a.corps.x, b.corps.y - a.corps.y) - rayonDe(c, a) - rayonDe(c, b) > P.ecart) continue
      brulerAuContact(c, m, b, a.dureeBrulure ?? 2, a.dpsBrulure ?? 0)
      ev.push({ type: 'feuPropage', de: a.id, vers: b.id, x0: a.corps.x, y0: a.corps.y, x1: b.corps.x, y1: b.corps.y })
    }
}

/**
 * Un insecte ÉLECTROCUTÉ (voir `Arme.electrocution`) : jusqu'à `duree` d'ici (voir `dureeDEtat`) — le plus fort l'emporte.
 * `direct` : c'est un COUP ÉLECTRIQUE (un arc de drone, un éclair, une balle électrique) — s'il l'était déjà, ce coup tire
 * sa chance de faire sauter un arc (voir `propagerLElectrocution`) ; une zone qui électrocute sans cesse (la tempête, le
 * sillon) ou l'arc lui-même ne le sont pas.
 */
function electrocuter(c: ConfigVaisseau, m: Monde, e: Ennemi, el: { duree: number; chance: number; degats: number; saut: number }, ev: Evenement[], direct = false): void {
  if (e.asteroide !== undefined || sousSonBouclier(e)) return
  const encore = e.electrocute !== undefined && e.electrocute.jusque > m.t
  if (!encore) ev.push({ type: 'electrocute', id: e.id, x: e.corps.x, y: e.corps.y })
  e.electrocute = {
    jusque: Math.max(encore ? e.electrocute!.jusque : 0, m.t + dureeDEtat(c, el.duree)),
    chance: Math.max(encore ? e.electrocute!.chance : 0, el.chance),
    degats: Math.max(encore ? e.electrocute!.degats : 0, el.degats),
    saut: Math.max(encore ? e.electrocute!.saut : 0, el.saut),
  }
  if (direct && encore) ev.push({ type: 'coupElectrique', id: e.id, x: e.corps.x, y: e.corps.y, ...e.electrocute })
  // (« FOUDRE » ne se tire plus ici : sur tout coup que prend un électrocuté — voir `appelerLaFoudre`)
}
/**
 * « FOUDRE » : CHAQUE COUP QUE PREND UN INSECTE ÉLECTROCUTÉ, QUEL QU'IL SOIT, tire sa chance que la foudre tombe sur lui
 * (Keko, 30/11 : « on n'a pas besoin de faire des dégâts de foudre pour provoquer l'effet de la foudre ; n'importe quel
 * type de dégâts peut le provoquer, du moment que la cible est affectée par l'électrocution » — d'abord, seuls un coup
 * électrique ou un arc la tiraient). Un coup, c'est un `ennemiTouche` de ce pas — les arcs compris, pas ce qui ronge ou
 * brûle sur la durée, qui n'en pousse pas. La foudre elle-même n'en appelle pas d'autre (ses coups viennent après).
 */
function appelerLaFoudre(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  if (!c.elementaires.foudre) return
  const parId = new Map(m.ennemis.map((e) => [e.id, e]))
  const coups = ev.length
  for (let i = 0; i < coups; i++) {
    const x = ev[i]
    if (x.type !== 'ennemiTouche') continue
    const e = parId.get(x.id)
    if (e === undefined || e.pv <= 0 || e.asteroide !== undefined || e.electrocute === undefined || e.electrocute.jusque <= m.t) continue
    // (SA CHANCE GRANDIT AVEC LES CARTES « ÉLECTROCUTION », comme celle de l'arc — Keko, 01/12 —, et ses dégâts aussi, voir
    // `foudroyer` ; un tirage à elle, pas celui de l'arc)
    if (tire(m.graine, m.prochainId++, 96) < probaDeCritique(ELEMENTAIRES.foudre.chance * (1 + c.renforts.electrocution))) foudroyer(c, m, e, ev)
  }
}
/**
 * LA FOUDRE TOMBE DU CIEL (« Foudre » — voir `ELEMENTAIRES`) sur `e`, et sur lui seul : ses dégâts. Ce n'est pas un coup
 * électrique : elle ne fait pas sauter d'arc, et n'en appelle pas une autre.
 */
function foudroyer(c: ConfigVaisseau, m: Monde, e: Ennemi, ev: Evenement[]): void {
  ev.push({ type: 'foudreDuCiel', id: e.id, x: e.corps.x, y: e.corps.y })
  blesser(m, e, ELEMENTAIRES.foudre.degats * (1 + c.renforts.electrocution), 'electrocution')
  ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: false })
  if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
}
/** (au plus tant d'arcs d'électrocution par pas) */
const ARCS_PAR_PAS = 24
/**
 * L'ÉLECTROCUTION SE PROPAGE (voir `Arme.electrocution`) : chaque COUP ÉLECTRIQUE de ce pas sur un insecte déjà électrocuté
 * (Keko, 24/11 : « il faut que ce soit des dégâts électriques qui soient infligés ; si j'inflige des dégâts corrosifs à
 * une cible sous électrocution, l'effet ne se déclenche pas » — d'abord, tout coup direct le déclenchait) tire sa chance ;
 * si elle sort, un arc saute de lui — même s'il en est mort — sur l'insecte le plus proche à `saut` au plus : `degats`, et
 * il est électrocuté à son tour. L'ARC N'EN APPELLE PAS UN AUTRE (en chaîne, deux insectes électrocutés se renvoyaient
 * l'arc sans fin — le test, à chance 1, en comptait vingt-quatre) ; l'insecte qu'il électrocute fera sauter le sien au
 * prochain coup électrique qu'il prendra.
 */
function propagerLElectrocution(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  let arcs = 0
  const coups = ev.length
  for (let i = 0; i < coups && arcs < ARCS_PAR_PAS; i++) {
    const x = ev[i]
    if (x.type !== 'coupElectrique') continue
    if (tire(m.graine, m.prochainId++, 97) >= probaDeCritique(x.chance)) continue
    // (le plus proche à son saut ; avec « RAMIFICATION », tous ceux qui y sont — voir `ELEMENTAIRES`)
    // (PERSONNE À PORTÉE, PAS D'ARC — Keko, 01/12 : « l'arc ne doit bondir que sur des cibles autres que la cible originelle ;
    // l'électrocution est avant tout faite pour les groupes » ; le 30/11, il revenait sur lui)
    const aPortee = m.ennemis.filter((o) => o.id !== x.id && o.asteroide === undefined && Math.hypot(o.corps.x - x.x, o.corps.y - x.y) <= x.saut + rayonDe(c, o))
    if (aPortee.length === 0) continue
    const vises = c.elementaires.surtension ? aPortee : [aPortee.reduce((p, o) => (Math.hypot(o.corps.x - x.x, o.corps.y - x.y) < Math.hypot(p.corps.x - x.x, p.corps.y - x.y) ? o : p))]
    arcs++
    for (const proche of vises) {
      ev.push({ type: 'arcDElectrocution', de: x.id, vers: proche.id, x0: x.x, y0: x.y, x1: proche.corps.x, y1: proche.corps.y })
      electrocuter(c, m, proche, { duree: Math.max(0, x.jusque - m.t), chance: x.chance, degats: x.degats, saut: x.saut }, ev)
      // (au vortex, l'arc fait partout la même chose — voir `ConfigVaisseau.arcDElectrocution`)
      blesser(m, proche, (c.arcDElectrocution > 0 ? c.arcDElectrocution : x.degats) * (1 + c.renforts.electrocution), 'electrocution')
      ev.push({ type: 'ennemiTouche', id: proche.id, x: proche.corps.x, y: proche.corps.y, critique: false })
      if (proche.pv <= 0) abattreLEnnemi(c, m, proche, ev)
    }
  }
}

/** L'AILE QUI INTERCEPTE (voir `Arme.interception`) : la première arme qui la porte, hors armes ajoutées ; −1 sans elle. */
export const intercepteur = (c: ConfigVaisseau): number => c.armes.findIndex((a) => a.interception !== undefined && a.ajoutee !== true)
/**
 * LA PRISE D'UN TIR ENNEMI : CELLE DE SON DESSIN (Keko, 09/12 : « parfois mon vaisseau semble être touché visuellement par la
 * balle, mais il subit rien » : le crachat rouge est dessiné d'un rayon de 3,3 — `gros` pour une grosse boule —, il ne
 * touchait qu'à 1 ; il passait sur le bord de la coque sans rien faire). Dans ses 0,35 dernières secondes, il rapetisse à
 * l'œil en se dissolvant (voir le dessin des tirs) : sa prise aussi — pas la bombe du mortier, qui éclate. Les autres tirs — un trait, une balle — gardent 1.
 */
export const rayonDuTir = (tr: Tir): number => (tr.arme === 'crachat' ? (tr.gros ?? 3.3) * (tr.eclat !== undefined ? 1 : Math.min(1, Math.max(0, tr.vie) / 0.35)) : (tr.gros ?? 1))
/**
 * LE PROJECTILE ENNEMI LE PLUS MENAÇANT, à `rayon` du vaisseau (voir `Arme.interception`) — Keko, 30/11 : « ceux qui
 * représentent particulièrement un danger » : seulement s'il VA TOUCHER (sa trajectoire, prolongée par rapport au vaisseau,
 * passe sur la coque — ou, une bombe de mortier, assez près pour qu'elle éclate) ; LES BOMBES D'ABORD (abattue avant, toute
 * sa gerbe d'éclats évitée), puis celui qui arrive le plus tôt, puis le plus fort. Un projectile déjà intercepté, non.
 * DE FACE SEULEMENT (Keko, 30/11) : à ±`cone` du nez du vaisseau.
 */
export function menaceAIntercepter(c: ConfigVaisseau, m: Monde, rayon: number, cone = Math.PI): Tir | null {
  const v = m.vaisseau
  let meilleur: Tir | null = null
  let rang: [number, number, number] = [9, Infinity, 0]
  for (const tr of m.tirs) {
    if (tr.intercepteA !== undefined) continue
    const rx = tr.x - v.x
    const ry = tr.y - v.y
    if (Math.hypot(rx, ry) > rayon || Math.abs(ecartDAngle(v.cap, Math.atan2(ry, rx))) > cone) continue
    const wx = tr.vx - v.vx
    const wy = tr.vy - v.vy
    const w2 = wx * wx + wy * wy
    if (w2 < 1e-6) continue
    const ts = -(rx * wx + ry * wy) / w2
    if (ts <= 0 || ts > tr.vie + 0.05) continue
    const marge = tr.eclat !== undefined ? tr.eclat.pres + 6 : c.rayon + rayonDuTir(tr) + 4
    if (Math.hypot(rx + wx * ts, ry + wy * ts) > marge) continue
    const r: [number, number, number] = [tr.eclat !== undefined ? 0 : 1, ts, -(tr.degats ?? 0)]
    if (r[0] < rang[0] || (r[0] === rang[0] && (r[1] < rang[1] - 1e-6 || (Math.abs(r[1] - rang[1]) <= 1e-6 && r[2] < rang[2])))) {
      meilleur = tr
      rang = r
    }
  }
  return meilleur
}

/** Un point dans un cône (sa pointe, son cap, son demi-angle, sa longueur), un insecte compté avec son rayon. */
function dansLeCone(x: number, y: number, px: number, py: number, cap: number, cone: number, longueur: number, rayon: number): boolean {
  const dx = x - px
  const dy = y - py
  const d = Math.hypot(dx, dy)
  if (d > longueur + rayon) return false
  if (d <= rayon) return true
  return Math.abs(ecartDAngle(cap, Math.atan2(dy, dx))) <= cone + Math.asin(Math.min(1, rayon / d))
}

/** LES CRACHATS D'ACIDE (voir `Arme.crachat`) : le cône craché, la flaque qu'il laisse, et l'acide qui ronge. */
function cracherLAcide(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const cr = a.crachat
    if (cr === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const b = boucheDansLeMonde(v, a)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - b.x, e.corps.y - b.y) <= a.portee + rayonDe(c, e)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - b.x, e.corps.y - b.y)
        if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const cap = Math.atan2(cible.corps.y - b.y, cible.corps.x - b.x)
    m.flaquesAcides.push({ id: m.prochainId++, arme: i, x: b.x, y: b.y, cap, nee: m.t })
    ev.push({ type: 'crachat', x: b.x, y: b.y, cap, cone: cr.cone, portee: a.portee, arme: a.id })
    for (const e of [...m.ennemis]) {
      if (!dansLeCone(e.corps.x, e.corps.y, b.x, b.y, cap, cr.cone, a.portee, rayonDe(c, e))) continue
      ronger(c, m, e, cr.acide, ev)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  })
  // (les flaques : elles s'effacent au bout de leur durée ; tout insecte dedans est rongé)
  m.flaquesAcides = m.flaquesAcides.filter((f) => {
    const a = c.armes[f.arme]
    const cr = a?.crachat
    if (a === undefined || cr === undefined || m.t - f.nee >= cr.duree) return false
    for (const e of m.ennemis) if (dansLeCone(e.corps.x, e.corps.y, f.x, f.y, f.cap, cr.cone, a.portee, rayonDe(c, e))) ronger(c, m, e, cr.acide, ev)
    return true
  })
  // (l'acide ronge : ses dégâts à lui ; le poison, les siens)
  for (const e of [...m.ennemis]) {
    const ronge = e.acide !== undefined && e.acide.jusque > m.t
    const empoisonne = e.poison !== undefined && e.poison.jusque > m.t
    if (!ronge && !empoisonne) continue
    if (ronge) blesser(m, e, e.acide!.dps * dt, 'corrosion')
    if (empoisonne) blesser(m, e, e.poison!.dps * dt, 'poison')
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/** LES PARASITES (voir `Arme.parasite`) : le crachat d'une larve, son vol, l'accroche, le festin, le saut à la mort de l'hôte. */
function menerLesParasites(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  const porteurs = (): Set<number> => new Set(m.parasites.flatMap((p) => [p.hote, p.cible]).filter((x): x is number => x !== null))
  c.armes.forEach((a, i) => {
    const pa = a.parasite
    if (pa === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    if (m.parasites.filter((p) => p.arme === i).length >= pa.max) return
    const pris = porteurs()
    const libre = (e: Ennemi): boolean => !pris.has(e.id) && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && libre(ve)) cible = ve
    else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && libre(e) && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const an = Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
    m.parasites.push({ id: m.prochainId++, arme: i, hote: null, cible: cible.id, x: v.x, y: v.y, vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, depuis: m.t })
    ev.push({ type: 'parasiteLance', x: v.x, y: v.y, arme: a.id })
  })
  m.parasites = m.parasites.filter((p) => {
    const a = c.armes[p.arme]
    const pa = a?.parasite
    if (a === undefined || pa === undefined) return false
    if (p.hote !== null) {
      const hote = m.ennemis.find((e) => e.id === p.hote)
      if (hote !== undefined) {
        // (accroché : il suit son hôte et le ronge)
        p.x = hote.corps.x
        p.y = hote.corps.y
        if (pa.acide !== undefined) ronger(c, m, hote, pa.acide, ev)
        blesser(m, hote, pa.dps * dt, a?.id)
        if (hote.pv <= 0) abattreLEnnemi(c, m, hote, ev)
        return true
      }
      // (SON HÔTE EST MORT : il saute sur UN autre — le plus proche à moins de `saut` qui n'en porte pas — ou il meurt)
      const pris = porteurs()
      let suivant: Ennemi | undefined
      // (les insectes d'abord, puis les roches masquées — voir `choisissable`)
      for (const tous of [false, true]) {
        if (suivant !== undefined) break
        let dc = pa.saut + c.ennemi.rayon
        for (const e of m.ennemis) {
          const d = Math.hypot(e.corps.x - p.x, e.corps.y - p.y)
          if ((tous || choisissable(m, e)) && !pris.has(e.id) && d <= dc) (dc = d), (suivant = e)
        }
      }
      if (suivant === undefined) {
        ev.push({ type: 'parasiteMort', x: p.x, y: p.y })
        return false
      }
      p.hote = null
      p.cible = suivant.id
      p.depuis = m.t
      const an = Math.atan2(suivant.corps.y - p.y, suivant.corps.x - p.x)
      p.vx = Math.cos(an) * a.vitesse
      p.vy = Math.sin(an) * a.vitesse
      // (UN BOND, PAS UN VOL — Keko, 17/11 : « on ne le voit pas sauter d'ennemi en ennemi, on dirait qu'il se téléporte » :
      // il rejoint le suivant en un temps fixé par la distance, de 0,4 à 0,7 s, le long d'une cloche que le dessin trace)
      p.bond = { x0: p.x, y0: p.y, duree: Math.max(0.4, Math.min(0.7, Math.hypot(suivant.corps.x - p.x, suivant.corps.y - p.y) / 110)) }
      ev.push({ type: 'parasiteSaute', x: p.x, y: p.y })
      return true
    }
    // (en vol : il file sur sa cible ; elle disparue, ou trop long, il meurt)
    const cible = m.ennemis.find((e) => e.id === p.cible)
    if (cible === undefined || m.t - p.depuis > pa.vie) {
      ev.push({ type: 'parasiteMort', x: p.x, y: p.y })
      return false
    }
    // (EN PLEIN BOND : il va de son point de départ à l'insecte, là où celui-ci est, et s'y accroche à l'arrivée)
    if (p.bond !== undefined) {
      const u = Math.min(1, (m.t - p.depuis) / p.bond.duree)
      const e = u * u * (3 - 2 * u)
      p.x = p.bond.x0 + (cible.corps.x - p.bond.x0) * e
      p.y = p.bond.y0 + (cible.corps.y - p.bond.y0) * e
      if (u >= 1) {
        p.bond = undefined
        p.hote = cible.id
        p.cible = null
        ev.push({ type: 'parasiteAccroche', id: cible.id, x: cible.corps.x, y: cible.corps.y })
      }
      return true
    }
    const dx = cible.corps.x - p.x
    const dy = cible.corps.y - p.y
    const d = Math.hypot(dx, dy) || 1
    const k = Math.min(1, 8 * dt)
    p.vx += ((dx / d) * a.vitesse - p.vx) * k
    p.vy += ((dy / d) * a.vitesse - p.vy) * k
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (Math.hypot(cible.corps.x - p.x, cible.corps.y - p.y) <= rayonDe(c, cible) + 2) {
      p.hote = cible.id
      p.cible = null
      ev.push({ type: 'parasiteAccroche', id: cible.id, x: cible.corps.x, y: cible.corps.y })
    }
    return true
  })
}

/** LES MASSES DU BOMBARDEMENT (voir `Arme.fleau.chute`) : elles suivent leur cible en tombant, puis frappent leur zone. */
function menerLesChutes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  if (m.chutes === undefined || m.chutes.length === 0) return
  m.chutes = m.chutes.filter((ch) => {
    const a = c.armes[ch.arme]
    if (a?.fleau === undefined) return false
    const cible = m.ennemis.find((e) => e.id === ch.cible)
    if (cible !== undefined) (ch.x = cible.corps.x), (ch.y = cible.corps.y)
    if (m.t - ch.nee < ch.delai) return true
    ev.push({ type: 'chuteDeFleau', x: ch.x, y: ch.y, rayon: ch.rayon })
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - ch.x, e.corps.y - ch.y) > ch.rayon + rayonDe(c, e)) continue
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * ch.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    return false
  })
}
/** L'AVERSE (voir `Arme.fleau.averse`) : une petite masse part du ciel vers `e`, frappé d'un critique. */
function appelerLAverse(m: Monde, arme: number, fl: NonNullable<Arme['fleau']>, e: Ennemi): void {
  const av = fl.averse
  if (av === undefined) return
  m.chutes ??= []
  m.chutes.push({ arme, x: e.corps.x, y: e.corps.y, cible: e.id, nee: m.t, rayon: av.rayon, part: av.part, delai: av.delai, taille: av.taille })
}
/** La prise du Contrepoids, rapportée à sa taille : l'ancre dessinée déborde de sa boule (voir `Arme.fleau.contrepoids`). */
const PRISE_DE_L_ANCRE = 1.2
/** LES FLÉAUX (voir `Arme.fleau`) : la masse tourne au bout de sa chaîne, avec son inertie, et frappe ce qu'elle croise. */
function menerLesFleaux(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const fl = a.fleau
    if (fl === undefined) return
    let f = m.fleaux.find((x) => x.arme === i)
    if (f === undefined) {
      f = { arme: i, x: v.x + fl.longueur, y: v.y, vx: v.vx, vy: v.vy + fl.vitesse * fl.longueur, frappes: {}, frappesChaine: {} }
      m.fleaux.push(f)
    }
    // (poussée le long du cercle, vers sa vitesse de tour — relative au vaisseau)
    let dx = f.x - v.x
    let dy = f.y - v.y
    let d = Math.hypot(dx, dy) || 1
    let ux = dx / d
    let uy = dy / d
    const tx = -uy
    const ty = ux
    const vt = (f.vx - v.vx) * tx + (f.vy - v.vy) * ty
    const k = Math.min(1, 5 * dt)
    f.vx += tx * (fl.vitesse * fl.longueur - vt) * k
    f.vy += ty * (fl.vitesse * fl.longueur - vt) * k
    f.x += f.vx * dt
    f.y += f.vy * dt
    // (la chaîne la tient à sa longueur : ramenée sur le cercle, sa vitesse le long de la chaîne retirée)
    dx = f.x - v.x
    dy = f.y - v.y
    d = Math.hypot(dx, dy) || 1
    ux = dx / d
    uy = dy / d
    f.x = v.x + ux * fl.longueur
    f.y = v.y + uy * fl.longueur
    const vr = (f.vx - v.vx) * ux + (f.vy - v.vy) * uy
    f.vx -= ux * vr
    f.vy -= uy * vr
    if (m.phase !== 'vol') return
    // (LE BOMBARDEMENT : à son heure, une grosse masse part du ciel vers un ennemi tiré au hasard à sa vue — voir
    // `Arme.fleau.chute`)
    const ch = fl.chute
    if (ch !== undefined) {
      f.chuteA ??= m.t + ch.tous
      if (m.t >= f.chuteA) {
        const proches = m.ennemis.filter((e) => e.asteroide === undefined && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= ch.vue)
        // (… LE VERROUILLÉ D'ABORD, à sa vue — Keko, 10/12 : « le verrouillage ne force pas la boule de pique qui tombe à
        // cibler l'ennemi verrouillé » ; une roche verrouillée aussi)
        const ve = ennemiVerrouille(m)
        const verrouille = ve !== null && Math.hypot(ve.corps.x - v.x, ve.corps.y - v.y) <= ch.vue ? ve : null
        if (verrouille !== null || proches.length > 0) {
          const e = verrouille ?? proches[Math.floor(tire(m.graine, m.prochainId++, 41) * proches.length)]
          m.chutes ??= []
          m.chutes.push({ arme: i, x: e.corps.x, y: e.corps.y, cible: e.id, nee: m.t, rayon: ch.rayon, part: ch.part, delai: ch.delai, taille: 1 })
          f.chuteA = m.t + ch.tous
        }
      }
    }
    // (LE CONTREPOIDS, à l'opposé exact de la masse — voir `Arme.fleau.contrepoids`)
    const cp = fl.contrepoids
    const cx = v.x - ux * fl.longueur * (cp?.bras ?? 1)
    const cy = v.y - uy * fl.longueur * (cp?.bras ?? 1)
    for (const e of [...m.ennemis]) {
      // (SA PRISE COUVRE L'ANCRE DESSINÉE — Keko, 08/12 : « il touche visuellement mais ça fait pas de dégâts » : ses bras
      // et ses pattes débordent de sa taille, une fois et demie, comme la prise de la masse déborde de sa boule)
      if (cp !== undefined && Math.hypot(e.corps.x - cx, e.corps.y - cy) <= fl.prise * cp.taille * PRISE_DE_L_ANCRE + rayonDe(c, e)) {
        f.frappesContre ??= {}
        if (m.t - (f.frappesContre[e.id] ?? -1e9) < fl.rebond) continue
        f.frappesContre[e.id] = m.t
        f.frappesChaine[e.id] = m.t
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
        blesser(m, e, a.degats * cp.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        if (critique) appelerLAverse(m, i, fl, e)
        if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
        ev.push({ type: 'fleauFrappe', x: e.corps.x, y: e.corps.y })
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
        continue
      }
      // (LA MASSE, à sa prise)
      if (Math.hypot(e.corps.x - f.x, e.corps.y - f.y) <= fl.prise + rayonDe(c, e)) {
        if (m.t - (f.frappes[e.id] ?? -1e9) < fl.rebond) continue
        f.frappes[e.id] = m.t
        f.frappesChaine[e.id] = m.t
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
        // (L'ENCLUME : sur le même ennemi, chaque coup plus fort que le précédent — voir `Arme.fleau.enclume`)
        let forge = 1
        if (fl.enclume !== undefined) {
          f.enclume ??= {}
          const prec = f.enclume[e.id]
          const n = prec !== undefined && m.t - prec.a <= fl.enclume.oubli ? prec.n + 1 : 0
          f.enclume[e.id] = { n, a: m.t }
          forge = Math.min(fl.enclume.max, Math.pow(fl.enclume.pas, n))
        }
        blesser(m, e, a.degats * forge * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        // (L'AVERSE : un critique appelle une petite masse du ciel sur lui — voir `Arme.fleau.averse`)
        if (critique) appelerLAverse(m, i, fl, e)
        // (LA GRÊLE : la masse givre — voir `Arme.gel`)
        if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
        ev.push({ type: 'fleauFrappe', x: e.corps.x, y: e.corps.y })
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
        continue
      }
      // (LA CHAÎNE : à moins de son épaisseur du segment, du vaisseau à la masse)
      const ex = e.corps.x - v.x
      const ey = e.corps.y - v.y
      const le = ex * ux + ey * uy
      if (le < (cp !== undefined ? -fl.longueur * cp.bras : 0) || le > fl.longueur || Math.abs(ex * uy - ey * ux) > fl.chaine.epaisseur + rayonDe(c, e)) continue
      if (m.t - (f.frappesChaine[e.id] ?? -1e9) < fl.rebond) continue
      f.frappesChaine[e.id] = m.t
      const critique = critiqueTire(c, m, a, e)
      // (LA CHAÎNE LOURDE frappe à une part de la masse — voir `Arme.fleau.chaine.lourde`)
      blesser(m, e, (fl.chaine.lourde !== undefined ? a.degats * fl.chaine.lourde : fl.chaine.degats) * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      // (… ET LA CHAÎNE AUSSI APPELLE L'AVERSE — Keko, 08/12 : « que l'effet critique se déclenche pour le fléau, pour la
      // chaîne et pour le contrepoids aussi »)
      if (critique) appelerLAverse(m, i, fl, e)
      // (… et la chaîne aussi)
      if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
      ev.push({ type: 'chaineFrappe', x: e.corps.x, y: e.corps.y })
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  })
}

/** LES MINES D'ACIDE (voir `Arme.mine`) : le lancer en cloche, l'attente, l'éclatement en gaz, la fin. */
function menerLesMines(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const mi = a.mine
    if (mi === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (… PUIS SANS CIBLE, EN PERMANENCE — Keko, 16/11 : « les mines ne ciblent pas les ennemis : le vaisseau les lance au
    // sol en permanence ; elles explosent quand un ennemi approche » : à sa cadence, insectes ou pas, une pustule tombe
    // autour de lui, dans une direction tirée au hasard, entre `portee` × 0,45 et `portee`)
    m.armesA[i] = m.t + a.cadence
    const id = m.prochainId++
    const an = tire(m.graine, id, 41) * Math.PI * 2
    const d = a.portee * (0.45 + 0.55 * tire(m.graine, id, 42))
    const x = v.x + Math.cos(an) * d
    const y = v.y + Math.sin(an) * d
    m.mines.push({ id, arme: i, x0: v.x, y0: v.y, x, y, lancee: m.t })
    const miennes = m.mines.filter((x2) => x2.arme === i)
    if (miennes.length > mi.max) m.mines.splice(m.mines.indexOf(miennes[0]), 1)
    ev.push({ type: 'mineLancee', x: v.x, y: v.y, arme: a.id })
  })
  m.mines = m.mines.filter((mn) => {
    const a = c.armes[mn.arme]
    const mi = a?.mine
    if (a === undefined || mi === undefined) return false
    const age = m.t - mn.lancee
    // (en vol, elle ne touche rien ; posée, elle attend)
    if (age < mi.vol) return true
    if (age >= mi.vol + mi.duree) {
      ev.push({ type: 'mineFinie', x: mn.x, y: mn.y })
      return false
    }
    if (!m.ennemis.some((e) => Math.hypot(e.corps.x - mn.x, e.corps.y - mn.y) <= mi.rayon + rayonDe(c, e))) return true
    // (ELLE ÉCLATE EN GAZ : tout ce qui est dans le nuage perd ses dégâts et est EMPOISONNÉ — Keko, 19/11)
    ev.push({ type: 'gaz', x: mn.x, y: mn.y, rayon: mi.rayon })
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - mn.x, e.corps.y - mn.y) > mi.rayon + rayonDe(c, e)) continue
      // (LE GAZ RONGE — Keko, 21/11 : la vulnérabilité de l'effet corrosif, à la place des dégâts du poison)
      if (mi.corrosion !== undefined) ronger(c, m, e, { duree: mi.corrosion.duree, dps: 0, bonus: mi.corrosion.bonus }, ev)
      else if (mi.poison !== undefined) empoisonner(m, e, mi.poison)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    return false
  })
}

/**
 * L'ACIDE MAJORE TOUT (voir `Arme.crachat`) : ce que chaque insecte rongé a perdu depuis `avant` — de toutes les sources
 * de ce pas, quelles qu'elles soient — lui est retiré une part `bonus` de plus. (Mesuré sur ses points plutôt que dans
 * chaque arme : une arme ajoutée demain sera majorée sans qu'on y pense.)
 */
// (… ET LA FONTE DU LANCE-FLAMMES PAREIL — Keko, 06/12 : « tant que la cible est sous l'effet du lance-flammes, elle subit
// X % de plus de toutes les sources » ; les deux se multiplient — voir `Arme.flamme.fonte`)
// (`avant` : ses points au début du pas, et la majoration d'alors)
function majorerParLAcide(c: ConfigVaisseau, m: Monde, avant: Map<Ennemi, [number, number]>, ev: Evenement[]): void {
  for (const [e, [pv0, bonus]] of avant) {
    if (!m.ennemis.includes(e)) continue
    const perdu = pv0 - e.pv
    if (perdu <= 0) continue
    blesser(m, e, perdu * bonus, 'corrosion')
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/**
 * LA MAÎTRISE « CHANCE DE CRITIQUE » de l'arbre du hangar : ce qui a perdu de la vie pendant ce pas et passe sous 10 % de
 * sa vie pleine (`pv0`) est achevé — pas un grand (mini-boss, boss), ni une roche. La croix de l'Exécution du railgun.
 */
function achever(c: ConfigVaisseau, m: Monde, avant: Map<Ennemi, number>, ev: Evenement[]): void {
  for (const [e, pv] of avant) {
    if (!m.ennemis.includes(e) || e.pv >= pv || e.pv <= 0 || e.grand === true || e.asteroide !== undefined) continue
    if (e.pv >= 0.1 * (e.pv0 ?? pv)) continue
    ev.push({ type: 'execution', x: e.corps.x, y: e.corps.y, rayon: rayonDe(c, e) })
    blesser(m, e, e.pv, e.dernierCoup)
    abattreLEnnemi(c, m, e, ev)
  }
}

/** LES REJETONS (voir `Arme.rejeton`) : la ponte, la nage par à-coups, la chasse, les coups de tentacule, la fin. */
/**
 * LES FEUX FOLLETS DU LANCE-FLAMMES (Keko, 06/12 : « des petites flammes, comme des petits serpents de flammes, assez courts
 * et qui ondulent, partent du vaisseau un petit peu dans toutes les directions et se dirigent vers les ennemis pour les
 * enflammer ; en priorité les plus proches ») : toutes les `tous` secondes — la Cadence les presse —, s'il y a un ennemi
 * à portée, `nombre` follets partent, chacun vers l'un des plus proches (les premiers d'abord, puis on reprend), lancés
 * de biais, et tournent vers lui en accélérant ; au contact, ses dégâts, son critique et la brûlure de la flamme. Sa proie
 * morte, il prend la plus proche de lui ; aucune, ou sa vie finie, il s'éteint. Pas sur les roches.
 */
function menerLesFollets(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const fo = a.flamme?.follets
    if (fo === undefined || m.phase !== 'vol' || m.t < (m.folletsA ?? 0)) return
    const portee = a.portee * fo.portee
    const proies = m.ennemis.filter((e) => e.asteroide === undefined && e.pv > 0 && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= portee + rayonDe(c, e))
    if (proies.length === 0) return
    // (… CEUX QUI NE BRÛLENT PAS D'ABORD — Keko, 06/12 —, puis les plus proches)
    const brule = (e: Ennemi): number => ((e.bruleA ?? -1) > m.t ? 1 : 0)
    proies.sort((p, q) => brule(p) - brule(q) || Math.hypot(p.corps.x - v.x, p.corps.y - v.y) - Math.hypot(q.corps.x - v.x, q.corps.y - v.y))
    m.folletsA = m.t + fo.tous
    for (let k = 0; k < fo.nombre; k++) {
      const e = proies[k % proies.length]
      const vers = Math.atan2(e.corps.y - v.y, e.corps.x - v.x)
      // (lancés de biais, un peu dans toutes les directions : chacun s'écarte de sa proie, d'un côté puis de l'autre)
      const ecart = (k % 2 === 0 ? 1 : -1) * (0.6 + 1.2 * tire(m.graine, m.prochainId, 31))
      ;(m.follets ??= []).push({ id: m.prochainId++, x: v.x, y: v.y, cap: vers + ecart, vit: fo.vitesse * 0.4, cible: e.id, nee: m.t, arme: i })
    }
  })
  const fs = m.follets
  if (fs === undefined) return
  for (let k = fs.length - 1; k >= 0; k--) {
    const f = fs[k]
    const a = c.armes[f.arme]
    const fo = a?.flamme?.follets
    const fl = a?.flamme
    if (a === undefined || fo === undefined || fl === undefined || m.phase !== 'vol' || m.t - f.nee >= Math.max(fo.vie, (1.5 * a.portee * fo.portee) / fo.vitesse)) {
      fs.splice(k, 1)
      ev.push({ type: 'folletFini', x: f.x, y: f.y })
      continue
    }
    let e = m.ennemis.find((x) => x.id === f.cible && x.pv > 0)
    if (e === undefined) {
      // (la plus proche de lui, qui ne brûle pas d'abord)
      let dc = Infinity
      for (const x of m.ennemis) {
        const d = Math.hypot(x.corps.x - f.x, x.corps.y - f.y)
        if (x.asteroide !== undefined || x.pv <= 0 || d > a.portee * fo.portee) continue
        const cle = d + ((x.bruleA ?? -1) > m.t ? 1e6 : 0)
        if (cle < dc) (dc = cle), (e = x)
      }
      if (e === undefined) {
        fs.splice(k, 1)
        ev.push({ type: 'folletFini', x: f.x, y: f.y })
        continue
      }
      f.cible = e.id
    }
    // (il tourne vers sa proie, de plus en plus serré, et accélère jusqu'à sa vitesse)
    const vise = Math.atan2(e.corps.y - f.y, e.corps.x - f.x)
    const age = m.t - f.nee
    const virage = (4 + 10 * Math.min(1, age / 0.5)) * dt
    f.cap += Math.max(-virage, Math.min(virage, ecartDAngle(f.cap, vise)))
    f.vit = Math.min(fo.vitesse, f.vit + fo.vitesse * 2 * dt)
    f.x += Math.cos(f.cap) * f.vit * dt
    f.y += Math.sin(f.cap) * f.vit * dt
    if (Math.hypot(e.corps.x - f.x, e.corps.y - f.y) > rayonDe(c, e) + 2) continue
    // (IL ENFLAMME, OU IL FRAPPE — Keko, 06/12 : « ils appliquent brûlure sans rien faire d'autre ; mais si l'ennemi est déjà
    // affecté par brûlure, ils infligent des dégâts directs à la place »)
    if ((e.bruleA ?? -1) > m.t) {
      const critique = critiqueTire(c, m, a, e)
      blesser(m, e, a.degats * fo.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
    } else brulerAuContact(c, m, e, fl.brulure, fl.dpsBrulure)
    fs.splice(k, 1)
    ev.push({ type: 'folletFini', x: f.x, y: f.y })
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/**
 * LES DÉFERLANTES DU LANCE-FLAMMES (Keko, 06/12 : « on libère une petite onde de choc en cône, qui correspond au cône de
 * la flamme, mais qui s'étend plus loin devant, qui continue d'avancer, et qui enflamme les ennemis et fait des dégâts ») :
 * son front avance de la buse jusqu'à sa fin ; tout ce qu'il passe dans son cône, une fois, perd ses dégâts — son critique
 * — et s'enflamme (les roches n'ont que les dégâts).
 */
function menerLesDeferlantes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const ds = m.deferlantes
  if (ds === undefined) return
  for (let k = ds.length - 1; k >= 0; k--) {
    const d = ds[k]
    const a = c.armes[d.arme]
    const de = a?.flamme?.deferlante
    if (a === undefined || de === undefined || m.phase !== 'vol') {
      ds.splice(k, 1)
      continue
    }
    const { r, fin } = frontDeLaDeferlante(a, d, m.t)
    for (const e of [...m.ennemis]) {
      if (d.touches.includes(e.id)) continue
      const dist = Math.hypot(e.corps.x - d.x, e.corps.y - d.y)
      const re = rayonDe(c, e)
      if (dist - re > Math.min(r, fin)) continue
      if (dist > re + 1 && Math.abs(ecartDAngle(d.cap, Math.atan2(e.corps.y - d.y, e.corps.x - d.x))) > d.cone + Math.atan2(re, Math.max(1, dist))) continue
      d.touches.push(e.id)
      const critique = critiqueTire(c, m, a, e)
      blesser(m, e, a.degats * de.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.asteroide === undefined) brulerAuContact(c, m, e, a.flamme?.brulure ?? 0, a.flamme?.dpsBrulure ?? 0)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    if (r >= fin) ds.splice(k, 1)
  }
}

function menerLesRejetons(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const rj = a.rejeton
    if (rj === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    if (m.rejetons.filter((r) => r.arme === i && r.petit !== true).length >= rj.max) return
    // (MÊME SANS INSECTE — Keko, 19/11 : « que le Kraken invoque des rejetons même en l'absence d'ennemis » : sans proie, un
    // rejeton se tient à sa place derrière le vaisseau, prêt)
    m.armesA[i] = m.t + a.cadence
    // (pondu derrière le vaisseau, lancé vers l'arrière)
    const x = v.x - Math.cos(v.cap) * 8
    const y = v.y - Math.sin(v.cap) * 8
    m.rejetons.push({ id: m.prochainId++, arme: i, x, y, vx: -Math.cos(v.cap) * 30 + v.vx, vy: -Math.sin(v.cap) * 30 + v.vy, nee: m.t, cible: null, frappeA: m.t })
    ev.push({ type: 'rejeton', x, y })
  })
  // (L'ALPHA : toujours un, jamais plus — le plus ancien des grands, quand il n'y en a pas ; voir `Arme.alpha`)
  c.armes.forEach((a, i) => {
    const grands = m.rejetons.filter((r) => r.arme === i && r.petit !== true)
    if (a.alpha === undefined) for (const r of grands) delete r.alpha
    else if (grands.length > 0 && !grands.some((r) => r.alpha === true)) grands[0].alpha = true
  })
  for (let k = m.rejetons.length - 1; k >= 0; k--) {
    const r = m.rejetons[k]
    const a = c.armes[r.arme]
    const rj = a?.rejeton
    const finDeVie = a !== undefined && rj !== undefined && m.t - r.nee >= (r.petit === true ? (a.mitose?.duree ?? 0) : rj.duree + (r.sursis ?? 0))
    const sc = r.petit === true ? undefined : a?.sacrifice
    if (a === undefined || rj === undefined || m.phase !== 'vol' || (finDeVie && sc === undefined)) {
      m.rejetons.splice(k, 1)
      ev.push({ type: 'rejetonFini', x: r.x, y: r.y })
      continue
    }
    // (sa proie : le verrouillé à sa vue, sinon le plus proche de lui)
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - r.x, e.corps.y - r.y)
    // (LE SACRIFICE : sa vie finie, il se rue sur l'insecte le plus proche et explose — voir `Arme.sacrifice`)
    if (finDeVie && sc !== undefined) {
      let but: Ennemi | undefined
      const vr = ennemiVerrouille(m)
      if (vr !== null && vr.asteroide === undefined && dist(vr) <= sc.vue) but = vr
      else {
        let dc = sc.vue
        for (const e of m.ennemis) if (e.asteroide === undefined && e.pv > 0 && dist(e) < dc) (dc = dist(e)), (but = e)
      }
      // (personne en vue quand sa vie finit : il s'éteint comme avant)
      if (but === undefined && r.ruee === undefined) {
        m.rejetons.splice(k, 1)
        ev.push({ type: 'rejetonFini', x: r.x, y: r.y })
        continue
      }
      if (r.ruee === undefined) (r.ruee = m.t), ev.push({ type: 'rueeDeRejeton', id: r.id, x: r.x, y: r.y })
      r.cible = but?.id ?? null
      if (but !== undefined) {
        const d = dist(but) || 1
        r.vx = ((but.corps.x - r.x) / d) * sc.vitesse
        r.vy = ((but.corps.y - r.y) / d) * sc.vitesse
        const pas = Math.min(d, sc.vitesse * dt)
        r.x += ((but.corps.x - r.x) / d) * pas
        r.y += ((but.corps.y - r.y) / d) * pas
      }
      if (but === undefined || dist(but) <= rayonDe(c, but) + 2 || m.t - r.ruee >= sc.elan) {
        const force = a.degats * sc.part * (r.alpha === true ? (a.alpha?.degats ?? 1) : 1) * (1 + (r.lignee ?? 0))
        for (const e of [...m.ennemis]) {
          if ((e.asteroide === undefined && e.pv <= 0) || dist(e) > sc.rayon + rayonDe(c, e)) continue
          const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
          blesser(m, e, force * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
          effetsDuCoup(c, m, a, e, ev)
          ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
          if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
        }
        ev.push({ type: 'sacrificeDeRejeton', x: r.x, y: r.y, rayon: sc.rayon })
        m.rejetons.splice(k, 1)
      }
      continue
    }
    let proie: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && dist(ve) <= rj.vue) proie = ve
    else {
      let dc = rj.vue
      for (const e of m.ennemis) if (choisissable(m, e) && dist(e) < dc) (dc = dist(e)), (proie = e)
    }
    r.cible = proie?.id ?? null
    // (où il veut aller : sur sa proie, jusqu'à portée de tentacule ; sans proie, sa place derrière le vaisseau)
    let bx: number
    let by: number
    let arret: number
    // (… ET IL TIENT SES DISTANCES — Keko, 16/11 : « ils poursuivent toujours sans attaquer ; il faut qu'ils attaquent un peu à
    // distance en projetant leurs tentacules » : il s'arrête aux deux tiers de son allonge, d'où sa tentacule porte)
    if (proie !== undefined) (bx = proie.corps.x), (by = proie.corps.y), (arret = rj.allonge * 0.65)
    else {
      const cote = r.id % 2 === 0 ? 1 : -1
      bx = v.x - Math.cos(v.cap) * 16 - Math.sin(v.cap) * 9 * cote
      by = v.y - Math.sin(v.cap) * 16 + Math.cos(v.cap) * 9 * cote
      arret = 2
    }
    const dx = bx - r.x
    const dy = by - r.y
    const d = Math.hypot(dx, dy) || 1
    // (il nage par à-coups : sa vitesse voulue bat, deux fois et demie par seconde)
    const bat = 0.55 + 0.45 * Math.max(0, Math.sin((m.t - r.nee) * 2.5 * Math.PI * 2 + r.id))
    const vit = d <= arret ? 0 : Math.min(rj.vitesse * bat, (d - arret) * 4)
    const k2 = Math.min(1, rj.acces * dt)
    r.vx += ((dx / d) * vit - r.vx) * k2
    r.vy += ((dy / d) * vit - r.vy) * k2
    r.x += r.vx * dt
    r.y += r.vy * dt
    // (à portée de tentacule : il fouette)
    if (proie !== undefined && dist(proie) <= rj.allonge + rayonDe(c, proie) && m.t >= r.frappeA) {
      r.frappeA = m.t + rj.periode
      // (l'alpha frappe plus fort, un petit moins, un rejeton de lignée selon ce qu'il a tué — voir `Arme.alpha`,
      // `Arme.mitose`, `Arme.lignee`)
      const fa = a.faux
      const force = (r.alpha === true ? (a.alpha?.degats ?? 1) : 1) * (r.petit === true ? (a.mitose?.part ?? 1) : 1) * (1 + (r.lignee ?? 0)) * (fa?.part ?? 1)
      // (QUI IL TOUCHE : sa proie ; FAUCHEUR, tout ce qui est dans l'arc de son slash, tourné vers elle — voir `Arme.faux`)
      const cap = Math.atan2(proie.corps.y - r.y, proie.corps.x - r.x)
      const dansLArc = (e: Ennemi): boolean => {
        if (fa === undefined || dist(e) > fa.rayon + rayonDe(c, e)) return false
        let ec = Math.atan2(e.corps.y - r.y, e.corps.x - r.x) - cap
        while (ec > Math.PI) ec -= Math.PI * 2
        while (ec < -Math.PI) ec += Math.PI * 2
        return Math.abs(ec) <= fa.ouverture
      }
      const touches = fa === undefined ? [proie] : m.ennemis.filter((e) => e === proie || ((e.asteroide !== undefined || e.pv > 0) && dansLArc(e)))
      if (fa !== undefined) ev.push({ type: 'faucheDeRejeton', id: r.id, x: r.x, y: r.y, cap, sens: (r.fauches = (r.fauches ?? 0) + 1) % 2 === 0 ? 1 : -1, rayon: fa.rayon, ouverture: fa.ouverture })
      ev.push({ type: 'coupDeRejeton', id: r.id, x: proie.corps.x, y: proie.corps.y })
      let unCritique = false
      let tues = 0
      for (const e of touches) {
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
        unCritique ||= critique
        blesser(m, e, a.degats * force * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        // (son élément : les Abyssaux givrent)
        effetsDuCoup(c, m, a, e, ev)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) {
          if (e.asteroide === undefined) tues += 1
          abattreLEnnemi(c, m, e, ev)
        }
      }
      // (LA MITOSE : son critique le divise — un petit, qui ne se divisera pas ; un par coup)
      const mi = a.mitose
      if (unCritique && mi !== undefined && r.petit !== true && m.rejetons.filter((x) => x.arme === r.arme && x.petit === true).length < mi.max) {
        const an = tire(m.graine, m.prochainId++, 13) * Math.PI * 2
        m.rejetons.push({ id: m.prochainId++, arme: r.arme, x: r.x + Math.cos(an) * 4, y: r.y + Math.sin(an) * 4, vx: Math.cos(an) * 30, vy: Math.sin(an) * 30, nee: m.t, cible: null, frappeA: m.t + rj.periode, petit: true })
        ev.push({ type: 'rejeton', x: r.x, y: r.y })
      }
      // (LA LIGNÉE : il a tué — il vivra plus longtemps, et grossit ; voir `Arme.lignee`)
      const li = a.lignee
      if (li !== undefined && r.petit !== true && tues > 0) {
        r.sursis = Math.min(Math.max(0, li.plafond - rj.duree), (r.sursis ?? 0) + li.vie * tues)
        r.lignee = Math.min(li.max, (r.lignee ?? 0) + li.pas * tues)
      }
    }
  }
}

/** L'ÉPINE D'OS DU VER (voir `Arme.epines`) : le tir sur l'insecte, la course qui traverse tout sans rien emporter. */
function menerLesEpines(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    if (a.epines === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (le verrouillé à portée d'abord, sinon le plus proche)
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    const ve = ennemiVerrouille(m)
    let cible: Ennemi | null = ve !== null && dist(ve) <= a.portee ? ve : null
    if (cible === null) {
      let dc = a.portee
      for (const e of m.ennemis) if (choisissable(m, e) && dist(e) <= dc) (dc = dist(e)), (cible = e)
    }
    if (cible === null) return
    m.armesA[i] = m.t + a.cadence
    // (là où il sera quand elle arrivera)
    const temps = dist(cible) / a.vitesse
    const an = Math.atan2(cible.corps.y + cible.corps.vy * temps - v.y, cible.corps.x + cible.corps.vx * temps - v.x)
    const x = v.x + Math.cos(an) * (c.rayon + 2)
    const y = v.y + Math.sin(an) * (c.rayon + 2)
    m.brochettes.push({ id: m.prochainId++, arme: i, x, y, vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, vie: a.vie, touches: [] })
    ev.push({ type: 'epines', x, y })
  })
  m.brochettes = m.brochettes.filter((b) => {
    const a = c.armes[b.arme]
    const ep = a?.epines
    if (a === undefined || ep === undefined) return false
    b.vie -= dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    // (ELLE TRAVERSE TOUT : chacun à sa largeur prend le coup, une fois, et reste où il est)
    for (const e of [...m.ennemis]) {
      if (b.touches.includes(e.id) || Math.hypot(e.corps.x - b.x, e.corps.y - b.y) > rayonDe(c, e) + ep.largeur) continue
      b.touches.push(e.id)
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, b.id * 31 + e.id, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      ev.push({ type: 'transperce', id: e.id, x: e.corps.x, y: e.corps.y })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    if (b.vie > 0) return true
    ev.push({ type: 'epineFinie', x: b.x, y: b.y, cap: Math.atan2(b.vy, b.vx) })
    return false
  })
}

/** JUSQU'OÙ PORTE UN HYPERCUBE : jusqu'à son dernier contact, tous ses bonds de la même longueur. */
export const allongeDeLHypercube = (a: Arme): number => (a.hypercube === undefined ? a.portee : a.hypercube.bond * a.hypercube.rebonds)

/**
 * OÙ SERA UN INSECTE dans `T` secondes (la visée de l'hypercube) : un insecte qui CHASSE LE VAISSEAU (`aggro`) fonce vers
 * lui — vers là où le vaisseau sera, à sa vitesse —, accélère jusqu'à sa pointe et s'arrête à son contact ; les autres
 * filent droit à leur vitesse. (Mesuré : prédits en ligne droite, les insectes qui chargent étaient vus passer à travers
 * le vaisseau, et le premier contact ne touchait que 37 fois sur 90.)
 */
function ouSeraLInsecte(c: ConfigVaisseau, m: Monde, e: Ennemi, T: number): Vecteur {
  if (e.fait !== 'aggro') return { x: e.corps.x + e.corps.vx * T, y: e.corps.y + e.corps.vy * T }
  const v = m.vaisseau
  const pres = c.rayon + c.ennemi.rayon + 2
  let x = e.corps.x
  let y = e.corps.y
  let vx = e.corps.vx
  let vy = e.corps.vy
  const pas = 1 / 30
  for (let t = 0; t < T - 1e-9; t += pas) {
    const dt = Math.min(pas, T - t)
    const cx = v.x + v.vx * t - x
    const cy = v.y + v.vy * t - y
    const d = Math.hypot(cx, cy)
    if (d <= pres) return { x, y }
    // (il veut sa pointe vers le vaisseau ; sa poussée l'y amène)
    const ax = (cx / d) * c.ennemi.vitesseMax - vx
    const ay = (cy / d) * c.ennemi.vitesseMax - vy
    const la = Math.hypot(ax, ay)
    const k = la > c.ennemi.poussee * dt ? (c.ennemi.poussee * dt) / la : 1
    vx += ax * k
    vy += ay * k
    x += vx * dt
    y += vy * dt
  }
  return { x, y }
}

/**
 * LA COUPE D'UN CUBE d'arête 1 par le plan x + y + z = `h` (de 0 à 3), perpendiculaire à sa grande diagonale : ses
 * sommets dans ce plan, autour de la diagonale, rangés en tournant — rien à 0 et à 3, un triangle jusqu'à 1, un hexagone
 * entre 1 et 2 (régulier à 1,5), le triangle retourné jusqu'à 3. Le plus loin qu'un sommet aille : √(2/3), à 1 et à 2.
 */
export function coupeDUnCube(h: number): Vecteur[] {
  const pts: Vecteur[] = []
  // (la base du plan : deux directions perpendiculaires à la diagonale, et perpendiculaires entre elles)
  const e1 = [1 / Math.SQRT2, -1 / Math.SQRT2, 0]
  const e2 = [1 / Math.sqrt(6), 1 / Math.sqrt(6), -2 / Math.sqrt(6)]
  for (let i = 0; i < 8; i++)
    for (const axe of [1, 2, 4]) {
      if (i & axe) continue
      const a = [i & 1 ? 1 : 0, i & 2 ? 1 : 0, i & 4 ? 1 : 0]
      const sa = a[0] + a[1] + a[2]
      // (l'arête de a vers b monte de 1 en x + y + z : elle coupe le plan si h est entre ses deux bouts)
      if (h < sa - 1e-9 || h > sa + 1 + 1e-9) continue
      const p = a.slice()
      p[axe === 1 ? 0 : axe === 2 ? 1 : 2] += h - sa
      const q = [p[0] - 0.5, p[1] - 0.5, p[2] - 0.5]
      const v = { x: q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2], y: q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2] }
      if (!pts.some((o) => Math.hypot(o.x - v.x, o.y - v.y) < 1e-6)) pts.push(v)
    }
  if (pts.length < 3) return []
  const cx = pts.reduce((s0, p) => s0 + p.x, 0) / pts.length
  const cy = pts.reduce((s0, p) => s0 + p.y, 0) / pts.length
  return pts.sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx))
}

/** LA COUPE dans le monde à l'instant `t` (voir `Arme.coupe`) : ses sommets, tournés et à l'échelle — vide avant et après sa traversée. */
export function formeDeLaCoupe(co: Monde['coupes'][number], cp: NonNullable<Arme['coupe']>, t: number): Vecteur[] {
  const u = (t - co.nee) / cp.duree
  if (u <= 0 || u >= 1) return []
  const k = cp.rayon / Math.sqrt(2 / 3)
  const an = co.angle + cp.tour * (t - co.nee)
  const c0 = Math.cos(an)
  const s0 = Math.sin(an)
  return coupeDUnCube(3 * u).map((p) => ({ x: co.x + (p.x * c0 - p.y * s0) * k, y: co.y + (p.x * s0 + p.y * c0) * k }))
}

/** Un point est-il dans une forme convexe (rangée en tournant), à `marge` près ? */
function dansLaForme(f: Vecteur[], x: number, y: number, marge: number): boolean {
  if (f.length < 3) return false
  // (le sens des sommets : celui de la première arête vue du centre)
  const cx = f.reduce((s0, p) => s0 + p.x, 0) / f.length
  const cy = f.reduce((s0, p) => s0 + p.y, 0) / f.length
  for (let i = 0; i < f.length; i++) {
    const a = f[i]
    const b = f[(i + 1) % f.length]
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    if (L < 1e-9) continue
    const cote = (px: number, py: number): number => ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) / L
    const sens = Math.sign(cote(cx, cy)) || 1
    if (cote(x, y) * sens < -marge) return false
  }
  return true
}

/** LES COUPES DU TESSERACT (voir `Arme.coupe`) : le choix du lieu, la traversée, les coups à ce qui est dedans. */
function menerLesCoupes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const cp = a.coupe
    if (cp === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    // (au cœur de la nuée : l'insecte qui a le plus de voisins dans sa coupe ; le verrouillé d'abord)
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else {
      let meilleur = -1
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aPortee(e)) continue
        const n = m.ennemis.filter((o) => Math.hypot(o.corps.x - e.corps.x, o.corps.y - e.corps.y) <= cp.rayon).length
        if (n > meilleur) (meilleur = n), (cible = e)
      }
    }
    if (cible === undefined) return
    m.armesA[i] = m.t + a.cadence
    const id = m.prochainId++
    const { x, y } = cible.corps
    m.coupes.push({ id, arme: i, x, y, nee: m.t, angle: tire(m.graine, id, 63) * Math.PI * 2, prochain: m.t + cp.periode })
    ev.push({ type: 'coupe', id, x, y, arme: a.id })
  })
  m.coupes = m.coupes.filter((co) => {
    const a = c.armes[co.arme]
    const cp = a?.coupe
    if (a === undefined || cp === undefined) return false
    // (À CHAQUE PÉRIODE, la coupe frappe tout ce qui est dedans — de sa forme à cet instant)
    while (m.t >= co.prochain && co.prochain < co.nee + cp.duree) {
      const f = formeDeLaCoupe(co, cp, co.prochain)
      for (const e of [...m.ennemis]) {
        if (!dansLaForme(f, e.corps.x, e.corps.y, rayonDe(c, e))) continue
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, co.id * 31 + e.id * 7 + Math.round(co.prochain * 100), 12))
        blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
      co.prochain += cp.periode
    }
    if (m.t < co.nee + cp.duree) return true
    // (LE POINT FINAL : la tranche se referme sur son centre, et ce qui est dessous prend le gros coup)
    let touches = 0
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - co.x, e.corps.y - co.y) > rayonDe(c, e)) continue
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, co.id * 31 + e.id * 7, 64))
      blesser(m, e, cp.fin * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      touches++
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    ev.push({ type: 'coupeFinie', id: co.id, x: co.x, y: co.y, touches })
    return false
  })
}

/** LA ZONE D'UN DÉ DU DESTIN selon son chiffre (voir `Arme.de`) : `rayon` sur un 4, `pas` de plus par point au-dessus, de moins en dessous. */
export const zoneDuDe = (de: NonNullable<Arme['de']>, face: number): number => de.rayon + de.pas * (face - 4)

/** LES DÉS DU DESTIN (voir `Arme.de`) : le choix de l'insecte, le chiffre tiré, le dé qui le suit, l'impact sur la zone. */
function menerLesDes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const de = a.de
    if (de === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const d = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    let cible = ennemiVerrouille(m)
    if (cible === null || d(cible) > a.portee + c.ennemi.rayon) {
      cible = null
      for (const e of m.ennemis) if (choisissable(m, e) && d(e) <= a.portee + rayonDe(c, e) && (cible === null || d(e) < d(cible))) cible = e
    }
    if (cible === null) return
    m.armesA[i] = m.t + a.cadence
    const id = m.prochainId++
    // (LE CHIFFRE, de 1 à 6 : tiré au lancer — le dessin le fait rouler, puis s'arrêter sur lui)
    const face = 1 + Math.min(5, Math.floor(tire(m.graine, id, 61) * 6))
    m.des.push({ id, arme: i, cible: cible.id, x: cible.corps.x, y: cible.corps.y, lance: m.t, tombe: m.t + de.roule + de.chute, face })
    ev.push({ type: 'de', id, x: cible.corps.x, y: cible.corps.y, arme: a.id, face })
  })
  for (let k = m.des.length - 1; k >= 0; k--) {
    const dd = m.des[k]
    const a = c.armes[dd.arme]
    const de = a?.de
    if (a === undefined || de === undefined) {
      m.des.splice(k, 1)
      continue
    }
    // (il reste au-dessus de son insecte tant qu'il vit)
    const e0 = m.ennemis.find((e) => e.id === dd.cible)
    if (e0 !== undefined) (dd.x = e0.corps.x), (dd.y = e0.corps.y)
    if (m.t < dd.tombe) continue
    m.des.splice(k, 1)
    const zone = zoneDuDe(de, dd.face)
    ev.push({ type: 'deImpact', id: dd.id, x: dd.x, y: dd.y, face: dd.face, rayon: zone })
    // (IL S'ABAT : toute la zone, d'autant plus large et plus fort que le chiffre est haut)
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - dd.x, e.corps.y - dd.y) > zone + rayonDe(c, e)) continue
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, dd.id * 31 + e.id * 7, 12))
      blesser(m, e, a.degats * dd.face * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
}

/** L'HYPERCUBE DU TESSERACT (voir `Arme.hypercube`) : le lancer en cloche, les contacts au sol qui frappent, les rebonds. */
function menerLesHypercubes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const hc = a.hypercube
    if (hc === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (le verrouillé à son allonge d'abord, sinon le plus proche — JUSQU'À SON DERNIER CONTACT)
    const allonge = allongeDeLHypercube(a)
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    const ve = ennemiVerrouille(m)
    let cible: Ennemi | null = ve !== null && dist(ve) <= allonge ? ve : null
    if (cible === null) {
      let dc = allonge
      for (const e of m.ennemis) if (choisissable(m, e) && dist(e) <= dc) (dc = dist(e)), (cible = e)
    }
    if (cible === null) return
    m.armesA[i] = m.t + a.cadence
    // (LE CONTACT QUI TOMBE SUR LUI : le premier qui peut l'atteindre LÀ OÙ IL SERA À CE CONTACT-LÀ — le k-ième tombe
    // `k` × `vol` secondes après le lancer, à `k` bonds au plus ; un insecte qui charge à 85 se rapproche de 40 par bond.
    // LE LANCER RACCOURCIT pour que ce contact tombe pile sur lui)
    // (le j-ième contact l'atteint si le lancer qu'il demande tient entre 0 et un bond ; un insecte qui charge vite peut
    // n'en laisser aucun — trop loin pour l'un, déjà en deçà du suivant : alors celui qui s'en écarte le moins)
    let k = 1
    let x = cible.corps.x
    let y = cible.corps.y
    let ecart = Infinity
    for (let j = 1; j <= hc.rebonds; j++) {
      const p = ouSeraLInsecte(c, m, cible, hc.vol * j)
      const lancer = Math.hypot(p.x - v.x, p.y - v.y) - (j - 1) * hc.bond
      const hors = Math.max(0, lancer - hc.bond, -lancer)
      if (hors < ecart) (ecart = hors), (k = j), (x = p.x), (y = p.y)
      if (hors === 0) break
    }
    const d = Math.hypot(x - v.x, y - v.y)
    const cap = d > 1e-6 ? Math.atan2(y - v.y, x - v.x) : v.cap
    const lancer = Math.max(0, Math.min(hc.bond, d - (k - 1) * hc.bond))
    const x1 = v.x + Math.cos(cap) * lancer
    const y1 = v.y + Math.sin(cap) * lancer
    m.hypercubes.push({ id: m.prochainId++, arme: i, x0: v.x, y0: v.y, x1, y1, depart: m.t, duree: hc.vol, cap, contacts: 0, cible: cible.id, vise: k })
    ev.push({ type: 'hypercube', x: v.x, y: v.y, arme: a.id })
  })
  m.hypercubes = m.hypercubes.filter((h) => {
    const a = c.armes[h.arme]
    const hc = a?.hypercube
    if (a === undefined || hc === undefined) return false
    // (S'IL SUIT SA CIBLE — `suit` : PENDANT LE BOND QUI DOIT LA TOUCHER, son point de chute suit l'insecte visé, là où il
    // sera à la chute ; sinon il file droit)
    const visee = h.cible === null || hc.suit !== true ? undefined : m.ennemis.find((e) => e.id === h.cible)
    if (visee !== undefined && h.contacts + 1 === h.vise) {
      const { x: px, y: py } = ouSeraLInsecte(c, m, visee, Math.max(0, h.depart + h.duree - m.t))
      const l = Math.hypot(px - h.x0, py - h.y0)
      const lm = Math.min(l, hc.bond * 1.25)
      if (l > 1e-6) (h.cap = Math.atan2(py - h.y0, px - h.x0)), (h.x1 = h.x0 + Math.cos(h.cap) * lm), (h.y1 = h.y0 + Math.sin(h.cap) * lm)
    }
    if (m.t < h.depart + h.duree) return true
    // (IL TOUCHE LE SOL : une petite zone de dégâts, plus large à chaque contact)
    h.contacts++
    const rayon = hc.rayon * Math.pow(hc.croissance, h.contacts - 1)
    ev.push({ type: 'rebondHypercube', id: h.id, x: h.x1, y: h.y1, rayon, contact: h.contacts })
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - h.x1, e.corps.y - h.y1) > rayon + rayonDe(c, e)) continue
      const critique = critiqueSur(c, m, a, e, () => tire(m.graine, h.id * 31 + e.id * 7 + h.contacts, 12))
      blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    if (h.contacts >= hc.rebonds) {
      ev.push({ type: 'hypercubeFini', x: h.x1, y: h.y1 })
      return false
    }
    // (IL REBONDIT, plus loin dans le sens de son lancer, d'un bond de la même longueur et de la même durée — S'IL SUIT
    // SA CIBLE, avant le contact visé, réorienté vers là où l'insecte sera à ce contact)
    h.depart += h.duree
    h.duree = hc.vol
    h.x0 = h.x1
    h.y0 = h.y1
    if (visee !== undefined && h.contacts < h.vise) {
      const { x: px, y: py } = ouSeraLInsecte(c, m, visee, (h.vise - h.contacts) * hc.vol)
      if (Math.hypot(px - h.x0, py - h.y0) > 1e-6) h.cap = Math.atan2(py - h.y0, px - h.x0)
    }
    h.x1 = h.x0 + Math.cos(h.cap) * hc.bond
    h.y1 = h.y0 + Math.sin(h.cap) * hc.bond
    return true
  })
}

/** LES ŒUFS DU VER (voir `Arme.ponte`) : la ponte derrière lui, l'éclosion à son heure, les mini-vers qui chassent et mordent. */
function menerLesOeufs(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  const vit = Math.hypot(v.vx, v.vy)
  c.armes.forEach((a, i) => {
    const po = a.ponte
    if (po === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0) || vit < 10) return
    if (m.oeufs.filter((o) => o.arme === i).length >= po.max) return
    m.armesA[i] = m.t + po.tous
    // (derrière lui, au bout de son corps)
    const x = v.x - (v.vx / vit) * 16
    const y = v.y - (v.vy / vit) * 16
    m.oeufs.push({ id: m.prochainId++, arme: i, x, y, cap: v.cap, pondu: m.t })
    ev.push({ type: 'oeuf', x, y })
  })
  // (L'ŒUF ÉCLOT À SON HEURE, qu'il y ait un insecte ou non : ses mini-vers partent en étoile)
  m.oeufs = m.oeufs.filter((o) => {
    const po = c.armes[o.arme]?.ponte
    if (po === undefined || m.phase !== 'vol') return false
    if (m.t - o.pondu < po.eclosion) return true
    for (let k = 0; k < po.nombre; k++) {
      const cap = o.cap + Math.PI + ((k + 0.5) / po.nombre - 0.5) * Math.PI * 1.4
      m.miniVers.push({ id: m.prochainId++, arme: o.arme, x: o.x + Math.cos(cap) * 2, y: o.y + Math.sin(cap) * 2, cap, ne: m.t, cible: null, mordA: m.t })
    }
    ev.push({ type: 'eclosion', id: o.id, x: o.x, y: o.y })
    return false
  })
  m.miniVers = m.miniVers.filter((w) => {
    const po = c.armes[w.arme]?.ponte
    if (po === undefined || m.phase !== 'vol') return false
    if (m.t - w.ne >= po.duree) {
      ev.push({ type: 'miniVerFini', id: w.id, x: w.x, y: w.y })
      return false
    }
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - w.x, e.corps.y - w.y)
    // (SA PROIE : celle qu'il chasse, tant qu'elle vit ; sinon la plus proche à sa vue que ses frères ne chassent pas — à défaut, la plus proche)
    let proie = w.cible === null ? undefined : m.ennemis.find((e) => e.id === w.cible)
    if (proie === undefined) {
      const prises = new Set(m.miniVers.filter((x) => x !== w && x.arme === w.arme).map((x) => x.cible))
      let libre: Ennemi | undefined
      let prise: Ennemi | undefined
      for (const e of m.ennemis) {
        const d = dist(e)
        if (d > po.vue || !choisissable(m, e)) continue
        if (!prises.has(e.id) && (libre === undefined || d < dist(libre))) libre = e
        if (prise === undefined || d < dist(prise)) prise = e
      }
      proie = libre ?? prise
      w.cible = proie?.id ?? null
    }
    // (il serpente vers elle ; sans proie, il nage en ondulant, plus lentement)
    const voulu = proie === undefined ? w.cap + Math.sin(m.t * 2.5 + w.id) * 1.2 : Math.atan2(proie.corps.y - w.y, proie.corps.x - w.x)
    let e = voulu - w.cap
    while (e > Math.PI) e -= Math.PI * 2
    while (e < -Math.PI) e += Math.PI * 2
    // (sans proie, il vire doucement : à pleine vitesse de virage, il tournait en rond)
    const vire = proie === undefined ? Math.min(po.virage, 1.5) : po.virage
    w.cap += Math.max(-vire * dt, Math.min(vire * dt, e))
    const pas = proie === undefined ? po.vitesse * 0.4 * dt : Math.min(po.vitesse * dt, Math.max(0, dist(proie) - rayonDe(c, proie) - 1))
    w.x += Math.cos(w.cap) * pas
    w.y += Math.sin(w.cap) * pas
    // (AU CONTACT, IL MORD, à sa cadence)
    if (proie !== undefined && dist(proie) <= rayonDe(c, proie) + 3 && m.t >= w.mordA) {
      w.mordA = m.t + po.cadence
      const critique = critiqueTire(c, m, c.armes[w.arme], proie)
      blesser(m, proie, po.morsure * (critique ? facteurSur(c, m, c.armes[w.arme], proie) : 1), c.armes[w.arme]?.id)
      ev.push({ type: 'morsureMiniVer', id: proie.id, x: proie.corps.x, y: proie.corps.y })
      ev.push({ type: 'ennemiTouche', id: proie.id, x: proie.corps.x, y: proie.corps.y, critique })
      if (proie.pv <= 0) abattreLEnnemi(c, m, proie, ev)
    }
    return true
  })
}

/** LES INSECTES QUE LE DRAIN D'ÂME TIENT (voir `Arme.drain`) : ceux de ses liens, toujours en vie. Le dessin lit les mêmes. */
export const liesAuDrain = (m: Monde): Ennemi[] => m.liens.flatMap((l) => m.ennemis.filter((e) => e.id === l.cible))

/** LE DRAIN D'ÂME (voir `Arme.drain`) : il accroche les âmes à portée, les draine à toute distance, et ce qui est pris purge la corruption. */
function menerLeDrain(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  if (m.phase !== 'vol') return
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const dr = a.drain
    if (dr === undefined) return
    // (un lien dont l'âme est morte se défait : la place se libère)
    m.liens = m.liens.filter((l) => l.arme !== i || m.ennemis.some((e) => e.id === l.cible))
    const siens = m.liens.filter((l) => l.arme === i).length
    if (siens < (dr.cibles ?? Infinity)) {
      // (LA PORTÉE N'ACCROCHE QUE : le verrouillé d'abord, puis les plus proches, qu'aucun lien ne tient déjà)
      const tenus = new Set(m.liens.map((l) => l.cible))
      const d = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
      const dans = m.ennemis.filter((e) => !tenus.has(e.id) && d(e) <= dr.rayon + rayonDe(c, e)).sort((p, q) => Number(!choisissable(m, p)) - Number(!choisissable(m, q)) || d(p) - d(q))
      const ve = ennemiVerrouille(m)
      if (ve !== null && dans.includes(ve)) dans.splice(dans.indexOf(ve), 1), dans.unshift(ve)
      for (const e of dans.slice(0, (dr.cibles ?? Infinity) - siens)) {
        m.liens.push({ arme: i, cible: e.id, depuis: m.t })
        ev.push({ type: 'accroche', id: e.id, x: e.corps.x, y: e.corps.y })
      }
    }
    // (ET LE LIEN TIENT, À TOUTE DISTANCE : l'âme perd sa vie, qui revient au vaisseau)
    for (const l of m.liens.filter((x) => x.arme === i)) {
      const e = m.ennemis.find((x) => x.id === l.cible)
      if (e === undefined) continue
      blesser(m, e, dr.dps * dt, c.armes[i]?.id)
      // (… PLUS DE PURGE — Keko, 19/11 : « on va supprimer le bonus de purge de l'intrication » : la vie prise ne revient
      // plus au vaisseau ; un insecte qu'elle abat purge comme les autres)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  })
}

/** LES VRILLES D'OMBRE (voir `Arme.vrille`) : la sortie en un point tiré autour du vaisseau, la saisie, l'étreinte, l'arrachement, la fin. */
function menerLesVrilles(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const vr = a.vrille
    if (vr === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    if (!m.ennemis.some((e) => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e))) return
    m.armesA[i] = m.t + a.cadence
    // (la plus vieille rentre si elles sont déjà toutes sorties)
    const siennes = m.vrilles.filter((r) => r.arme === i)
    if (siennes.length >= vr.max) {
      const vieille = siennes.reduce((x, y) => (y.nee < x.nee ? y : x))
      m.vrilles.splice(m.vrilles.indexOf(vieille), 1)
      ev.push({ type: 'vrilleFinie', id: vieille.id, x: vieille.x, y: vieille.y })
    }
    // (un point tiré au hasard autour du vaisseau, entre `pres` et `loin`)
    const id = m.prochainId++
    const an = tire(m.graine, id, 41) * Math.PI * 2
    const d = vr.pres + (vr.loin - vr.pres) * Math.sqrt(tire(m.graine, id, 42))
    const x = v.x + Math.cos(an) * d
    const y = v.y + Math.sin(an) * d
    m.vrilles.push({ id, arme: i, x, y, nee: m.t, libreA: m.t + vr.sortie, cible: null, saisieA: -1, signaleA: -1 })
    ev.push({ type: 'vrille', id, x, y })
  })
  for (let k = m.vrilles.length - 1; k >= 0; k--) {
    const r = m.vrilles[k]
    const a = c.armes[r.arme]
    const vr = a?.vrille
    if (a === undefined || vr === undefined || m.t - r.nee >= vr.duree || m.phase !== 'vol') {
      m.vrilles.splice(k, 1)
      ev.push({ type: 'vrilleFinie', id: r.id, x: r.x, y: r.y })
      continue
    }
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - r.x, e.corps.y - r.y)
    const allonge = vr.allonge + c.ennemi.rayon
    let proie = r.cible === null ? undefined : m.ennemis.find((e) => e.id === r.cible)
    // (UN GRAND S'ARRACHE : sorti de son allonge, il prend un coup et elle le lâche)
    if (proie !== undefined && dist(proie) > allonge) {
      const critique = critiqueTire(c, m, a, proie)
      blesser(m, proie, vr.arrache * (critique ? facteurSur(c, m, a, proie) : 1), a?.id)
      ev.push({ type: 'arrache', id: r.id, x: proie.corps.x, y: proie.corps.y })
      ev.push({ type: 'ennemiTouche', id: proie.id, x: proie.corps.x, y: proie.corps.y, critique })
      if (proie.pv <= 0) abattreLEnnemi(c, m, proie, ev)
      proie = undefined
      r.cible = null
      r.libreA = m.t + 0.3
    }
    if (proie === undefined && r.cible !== null) (r.cible = null), (r.libreA = m.t + 0.2)
    if (proie === undefined) {
      if (m.t < r.libreA) continue
      // (LIBRE, elle saisit : le verrouillé à son allonge, sinon le plus proche d'elle qu'aucune autre ne tient)
      const tenus = new Set(m.vrilles.map((x) => x.cible))
      const ve = ennemiVerrouille(m)
      if (ve !== null && dist(ve) <= allonge && !tenus.has(ve.id)) proie = ve
      else {
        let dc = allonge
        for (const e of m.ennemis) if (choisissable(m, e) && !tenus.has(e.id) && dist(e) <= dc) (dc = dist(e)), (proie = e)
      }
      if (proie === undefined) continue
      r.cible = proie.id
      r.saisieA = m.t
      r.signaleA = m.t
      ev.push({ type: 'saisie', id: r.id, cible: proie.id, x: proie.corps.x, y: proie.corps.y })
    }
    // (ELLE SERRE : un petit ne bouge plus ; tous perdent leur vie)
    if (proie.grand !== true && !sousSonBouclier(proie)) proie.tenuA = m.t + 0.1
    blesser(m, proie, vr.dps * dt, a?.id)
    if (m.t - r.signaleA >= vr.periode) {
      r.signaleA = m.t
      ev.push({ type: 'serre', id: proie.id, x: proie.corps.x, y: proie.corps.y })
    }
    if (proie.pv <= 0) {
      abattreLEnnemi(c, m, proie, ev)
      r.cible = null
      r.libreA = m.t + 0.2
    }
  }
}

/** LES NUAGES D'INSECTES (voir `Arme.nuee`) : centrés sur le vaisseau, leurs bras qui s'étendent vers les insectes proches, les morsures. */
function menerLesNuees(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const nu = a.nuee
    if (nu === undefined) return
    let n = m.nuees.find((x) => x.arme === i)
    if (n === undefined) {
      n = { arme: i, x: v.x, y: v.y, mordA: m.t, bras: [], croissance: nu.festin?.depart ?? 0 }
      m.nuees.push(n)
    }
    n.x = v.x
    n.y = v.y
    // (vers qui il s'étend : tous les insectes à portée, le verrouillé d'abord)
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    const proches = m.phase === 'vol' ? m.ennemis.filter((e) => dist(e) <= a.portee + rayonDe(c, e)).sort((p, q) => dist(p) - dist(q)) : []
    const ve = ennemiVerrouille(m)
    if (ve !== null && proches.includes(ve)) proches.splice(proches.indexOf(ve), 1), proches.unshift(ve)
    const vises = new Set(proches.map((e) => e.id))
    const pas = dt / nu.deploiement
    // (les bras tendus vers un insecte encore visé s'allongent ; les autres se rétractent, vers le dernier point où il était)
    for (const b of n.bras) {
      const e = vises.has(b.cible) ? m.ennemis.find((x) => x.id === b.cible) : undefined
      if (e !== undefined) (b.u = Math.min(1, b.u + pas)), (b.tx = e.corps.x), (b.ty = e.corps.y)
      else b.u -= pas
    }
    n.bras = n.bras.filter((b) => b.u > 0)
    for (const id of vises) if (!n.bras.some((b) => b.cible === id && vises.has(b.cible))) {
      const e = m.ennemis.find((x) => x.id === id)!
      n.bras.push({ cible: id, u: pas, tx: e.corps.x, ty: e.corps.y })
    }
    if (m.phase !== 'vol') return
    const signale = m.t - n.mordA >= nu.periode
    if (signale) n.mordA = m.t
    // (mordus : tous ceux à portée, tout de suite — ils se partagent le budget de la nuée)
    const mordus = proches
    // (ELLE SE NOURRIT : à chaque morsure, un pas par insecte mordu ; une morsure à vide, elle maigrit)
    const fe = nu.festin
    if (fe !== undefined && signale && mordus.length > 0) n.croissance = Math.min(fe.max, n.croissance + fe.pas * mordus.length)
    if (fe !== undefined && mordus.length === 0) n.croissance = Math.max(0, n.croissance - (fe.max * dt) / fe.fonte)
    for (const e of mordus) {
      const part = (nu.budget * (1 + n.croissance)) / mordus.length
      blesser(m, e, part * dt, a?.id)
      if (signale) {
        ev.push({ type: 'morsure', id: e.id, x: e.corps.x, y: e.corps.y })
        coupDeNuee(c, m, a, i, e, part * nu.periode, ev, true)
      }
      if (e.pv <= 0) (e.devore = true), abattreLEnnemi(c, m, e, ev)
    }
    // (L'ESSAIMAGE : à sa taille maximale, elle se dédouble — voir `Arme.essaimage`)
    const es = a.essaimage
    if (es !== undefined && signale) n.repue = (n.repue ?? 0) + mordus.length
    if (es !== undefined && m.phase === 'vol' && (n.repue ?? 0) >= es.morsures && !m.nueesFilles.some((x) => x.arme === i)) {
      n.repue = 0
      n.croissance = n.croissance / 2
      m.nueesFilles.push({ arme: i, x: v.x, y: v.y, nee: m.t, jusque: m.t + es.duree, mordA: m.t })
      ev.push({ type: 'essaimage', x: v.x, y: v.y })
    }
    // (LA COUVÉE : à son minuteur, des larves naissent et partent chasser — voir `Arme.couvee`)
    const co = a.couvee
    if (co !== undefined) {
      n.couveeA ??= m.t
      if (m.t - n.couveeA >= co.tous && m.ennemis.some((e) => e.asteroide === undefined && e.pv > 0 && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= co.vue)) {
        n.couveeA = m.t
        m.eclosions.push({ arme: i, x: v.x, y: v.y, nee: m.t, jusque: m.t + co.duree, mordA: m.t, larves: co.larves, couvee: true })
        ev.push({ type: 'couvee', x: v.x, y: v.y })
      }
    }
    // (LA REINE : elle garde sa proie, sinon prend la plus résistante à portée ; elle vole s'y poser et la mord — voir `Arme.reine`)
    const re = a.reine
    if (re !== undefined) {
      const r = (n.reine ??= { x: v.x, y: v.y, cap: 0, pose: false, mordA: m.t })
      let proie = r.cible === undefined ? undefined : m.ennemis.find((e) => e.id === r.cible && e.pv > 0 && dist(e) <= a.portee * re.lache + rayonDe(c, e))
      if (proie === undefined) {
        const vr = ennemiVerrouille(m)
        if (vr !== null && vr.asteroide === undefined && vr.pv > 0 && dist(vr) <= a.portee + rayonDe(c, vr)) proie = vr
        else for (const e of m.ennemis) if (e.asteroide === undefined && e.pv > 0 && dist(e) <= a.portee + rayonDe(c, e) && (proie === undefined || e.pv > proie.pv)) proie = e
        r.cible = proie?.id
        r.pose = false
      }
      if (proie === undefined) {
        // (sans proie, elle tourne autour du vaisseau, et le suit de près)
        const tx = v.x + Math.cos(m.t * 1.6) * (nu.rayon + 6)
        const ty = v.y + Math.sin(m.t * 1.6) * (nu.rayon + 6)
        const k = Math.min(1, dt * 8)
        if (Math.hypot(tx - r.x, ty - r.y) > 0.5) r.cap = Math.atan2(ty - r.y, tx - r.x)
        r.x += (tx - r.x) * k
        r.y += (ty - r.y) * k
      } else {
        const d = Math.hypot(proie.corps.x - r.x, proie.corps.y - r.y)
        const prise = rayonDe(c, proie) * 0.5
        if (d > 0.5) r.cap = Math.atan2(proie.corps.y - r.y, proie.corps.x - r.x)
        if (d > prise) {
          const pas = Math.min(d - prise, re.vitesse * dt)
          r.x += ((proie.corps.x - r.x) / d) * pas
          r.y += ((proie.corps.y - r.y) / d) * pas
        }
        r.pose = Math.hypot(proie.corps.x - r.x, proie.corps.y - r.y) <= prise + 0.5
        if (r.pose) {
          const part = nu.budget * re.part
          blesser(m, proie, part * dt, a?.id)
          if (m.t - r.mordA >= nu.periode) {
            r.mordA = m.t
            ev.push({ type: 'morsure', id: proie.id, x: proie.corps.x, y: proie.corps.y })
            coupDeNuee(c, m, a, i, proie, part * nu.periode, ev, true)
          }
          if (proie.pv <= 0) (proie.devore = true), abattreLEnnemi(c, m, proie, ev)
        }
      }
    }
  })
  menerLesPetitsNuages(c, m, dt, ev)
}
/**
 * UNE MORSURE SIGNALÉE DE LA NUÉE (toutes les `periode` secondes) sur `e`, qui vient de perdre `tic` : son élément (les
 * Lucioles enflamment), et SON CRITIQUE — la morsure vaut `tic` de plus fois son facteur ; avec l'Éclosion, et si `pond`, il
 * pond (voir `Arme.eclosion`).
 */
function coupDeNuee(c: ConfigVaisseau, m: Monde, a: Arme, i: number, e: Ennemi, tic: number, ev: Evenement[], pond: boolean): void {
  if (e.asteroide !== undefined) return
  effetsDuCoup(c, m, a, e, ev)
  if (!critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))) return
  blesser(m, e, tic * (facteurSur(c, m, a, e) - 1), a?.id)
  ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: true })
  if (pond && a.eclosion !== undefined && !sousSonBouclier(e)) e.oeuf = { jusque: m.t + a.eclosion.delai, arme: i }
}
/** COMBIEN DE LARVES sortent d'un insecte pondu (voir `Arme.eclosion`) : un moucheron 1, un insecte 3, un cornu 5, un cuirassier 8, un grand 10. */
export const larvesDe = (e: Ennemi): number => (e.grand === true ? 10 : e.sorte === 'moucheron' ? 1 : e.sorte === 'cornu' ? 5 : e.sorte === 'cuirassier' ? 8 : 3)
/** LES ÉCLOSIONS ET LES NUÉES FILLES (voir `Arme.eclosion`, `Arme.essaimage`) : de petits nuages qui mordent ce qu'ils couvrent, et s'éteignent. */
function menerLesPetitsNuages(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  const mordre = (a: Arme, i: number, n: { x: number; y: number; mordA: number }, rayon: number, budget: number, pond: boolean): void => {
    const nu = a.nuee!
    const signale = m.t - n.mordA >= nu.periode
    if (signale) n.mordA = m.t
    const mordus = m.ennemis.filter((e) => e.pv > 0 && Math.hypot(e.corps.x - n.x, e.corps.y - n.y) <= rayon + rayonDe(c, e))
    for (const e of mordus) {
      const part = budget / mordus.length
      blesser(m, e, part * dt, a?.id)
      if (signale) {
        ev.push({ type: 'morsure', id: e.id, x: e.corps.x, y: e.corps.y })
        coupDeNuee(c, m, a, i, e, part * nu.periode, ev, pond)
      }
      if (e.pv <= 0) (e.devore = true), abattreLEnnemi(c, m, e, ev)
    }
  }
  for (let k = m.eclosions.length - 1; k >= 0; k--) {
    const n = m.eclosions[k]
    const a = c.armes[n.arme]
    // (des larves d'un insecte pondu, ou de la Couvée : les mêmes, chacune ses chiffres)
    const la = n.couvee === true ? a?.couvee : a?.eclosion
    if (a?.nuee === undefined || la === undefined || m.t >= n.jusque || m.phase !== 'vol') {
      m.eclosions.splice(k, 1)
      continue
    }
    // (il fond sur l'insecte le plus proche de lui)
    let proie: Ennemi | undefined
    let dp = Infinity
    for (const e of m.ennemis) {
      if (e.asteroide !== undefined || e.pv <= 0) continue
      const d = Math.hypot(e.corps.x - n.x, e.corps.y - n.y)
      if (d < dp) (dp = d), (proie = e)
    }
    if (proie !== undefined && dp > 0.5) {
      const pas = Math.min(dp, la.vitesse * dt)
      n.x += ((proie.corps.x - n.x) / dp) * pas
      n.y += ((proie.corps.y - n.y) / dp) * pas
    }
    mordre(a, n.arme, n, la.rayon, (a.nuee.budget * la.part * n.larves) / 4, false)
  }
  for (let k = m.nueesFilles.length - 1; k >= 0; k--) {
    const n = m.nueesFilles[k]
    const a = c.armes[n.arme]
    const es = a?.essaimage
    if (a?.nuee === undefined || es === undefined || m.t >= n.jusque || m.phase !== 'vol') {
      ev.push({ type: 'nueeFilleFinie', x: n.x, y: n.y })
      m.nueesFilles.splice(k, 1)
      continue
    }
    // (sa proie : l'insecte le plus proche d'elle, pas plus loin du vaisseau que sa laisse ; sans proie, elle revient)
    let but: { x: number; y: number } = { x: v.x, y: v.y }
    let dp = Infinity
    for (const e of m.ennemis) {
      if (e.asteroide !== undefined || e.pv <= 0 || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) > es.laisse) continue
      const d = Math.hypot(e.corps.x - n.x, e.corps.y - n.y)
      if (d < dp) (dp = d), (but = { x: e.corps.x, y: e.corps.y })
    }
    const d = Math.hypot(but.x - n.x, but.y - n.y)
    const pas = Math.min(d, es.vitesse * dt)
    if (d > 0.5) (n.x += ((but.x - n.x) / d) * pas), (n.y += ((but.y - n.y) / d) * pas)
    mordre(a, n.arme, n, es.rayon, a.nuee.budget * es.part, true)
  }
}
/**
 * UN MISSILE D'ESSAIM ZIGZAGUE (voir `Arme.essaim`) : vers sa cible — ou, morte, l'insecte le plus proche de lui —, par
 * bonds : à chaque bond un cap neuf, l'écart tiré au hasard d'un bord à l'autre et qui s'éteint avec l'âge.
 */
function traquer(m: Monde, o: Obus, dt: number): void {
  const tq = o.traque
  if (tq === undefined) return
  let cible = m.ennemis.find((e) => e.id === tq.cible)
  if (cible === undefined) {
    // (SA CIBLE EST MORTE — Keko, 16/11 : « ils foncent en ligne droite vers un autre ennemi, parfois assez loin ; ils
    // perdent leur comportement chaotique, ça fait un effet de rebond entre les ennemis, avec une portée très grande » :
    // il ne reprend qu'un insecte à moins de `reprise` de lui — sinon il s'éteint —, et il REPART EN ZIGZAG, sur un
    // calme moitié moins long, avec de quoi voler jusque-là)
    let dc = tq.reprise
    let autre: Ennemi | undefined
    for (const e of m.ennemis) {
      const d = Math.hypot(e.corps.x - o.x, e.corps.y - o.y)
      if (choisissable(m, e) && d < dc) (dc = d), (autre = e)
    }
    if (autre === undefined) {
      o.vie = Math.min(o.vie, 0.12)
      return
    }
    cible = autre
    tq.cible = autre.id
    tq.depuis = m.t
    o.vie = Math.max(o.vie, tq.calme * 0.5 + 0.3)
  }
  // (le chaos compte depuis le départ — ou depuis la reprise d'une autre cible)
  const age = m.t - (tq.depuis ?? tq.nee)
  const calme = tq.depuis === undefined ? tq.calme : tq.calme * 0.5
  const dx = cible.corps.x - o.x
  const dy = cible.corps.y - o.y
  const sp = Math.min(tq.pointe, tq.v0 + tq.acces * age * age)
  // (le bond en cours, et son écart : d'un côté puis de l'autre, d'une ampleur tirée au hasard, qui s'éteint en `calme`)
  const bond = Math.floor(age / tq.pas)
  const ampleur = tq.chaos * Math.max(0, 1 - age / calme)
  // (un bond sur quatre ne change pas de côté : un crochet, une boucle, pas un zigzag régulier)
  // (repris, ses bonds se tirent sur une autre clé : pas les mêmes écarts qu'au départ)
  const cle = tq.depuis === undefined ? bond : bond + 1000
  const cote = (bond % 2 === 0 ? 1 : -1) * (o.id % 2 === 0 ? 1 : -1) * (tire(m.graine, o.id, 26, cle) < 0.25 ? -1 : 1)
  const ecart = cote * ampleur * (0.35 + 0.65 * tire(m.graine, o.id, 25, cle))
  const voulu = Math.atan2(dy, dx) + ecart
  const k = Math.min(1, tq.braquage * dt)
  if (tq.virage === undefined) {
    o.vx += (Math.cos(voulu) * sp - o.vx) * k
    o.vy += (Math.sin(voulu) * sp - o.vy) * k
    return
  }
  // (UN VRAI MISSILE TOURNE EN GRAND — voir `TRAJECTOIRE_DU_MISSILE` : mêler sa vitesse à celle qu'il veut le faisait
  // freiner presque à l'arrêt et repartir à l'envers, un demi-tour sur place ; son CAP tourne maintenant d'au plus sa
  // vitesse sur `virage` par seconde — un arc d'au moins ce rayon —, et sa vitesse suit à part. Passé 0,8 s de vol, le
  // rayon se resserre, jusqu'au tiers : sans quoi une cible prise à l'intérieur de son virage le ferait tourner autour)
  const v = Math.hypot(o.vx, o.vy) || 1
  const cap = Math.atan2(o.vy, o.vx)
  const d = Math.atan2(Math.sin(voulu - cap), Math.cos(voulu - cap))
  const rayon = tq.virage * Math.max(0.35, 1 - Math.max(0, m.t - tq.nee - 0.8) * 0.6)
  const tour = (v / rayon) * dt
  const nc = cap + Math.max(-tour, Math.min(tour, d))
  const nv = v + (sp - v) * k
  o.vx = Math.cos(nc) * nv
  o.vy = Math.sin(nc) * nv
}

/** L'instant où le triangle d'une balise s'éteint : `duree` après qu'il est FERMÉ, à la pose de sa troisième balise ; encore ouvert, jamais (voir `Arme.balise`). */
export function finDuTrio(m: Monde, b: Balise, duree: number): number {
  const trio = m.balises.filter((o) => o.trio === b.trio)
  const troisieme = trio.find((o) => o.rang === 2)
  return troisieme === undefined ? Infinity : troisieme.nee + duree
}

/** LES BALISES (voir `Arme.balise`) : la pose sur le passage, l'extinction, les lignes qui s'éclairent quand on les franchit. */
function menerLesBalises(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  // les triangles finis s'éteignent, d'un bloc
  const finis = new Set(m.balises.filter((b) => {
    const ba = c.armes[b.arme]?.balise
    return ba === undefined || m.t >= finDuTrio(m, b, ba.duree)
  }).map((b) => b.trio))
  m.balises = m.balises.filter((b) => {
    if (!finis.has(b.trio)) return true
    ev.push({ type: 'baliseFinie', x: b.x, y: b.y, arme: c.armes[b.arme]?.id ?? '' })
    return false
  })
  c.armes.forEach((a, i) => {
    const ba = a.balise
    if (ba === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const miennes = m.balises.filter((b) => b.arme === i)
    const derniere = miennes[miennes.length - 1]
    const px = v.x + Math.cos(v.cap) * (ba.devant ?? 0)
    const py = v.y + Math.sin(v.cap) * (ba.devant ?? 0)
    if (derniere !== undefined && Math.hypot(derniere.x - px, derniere.y - py) < ba.ecart) return
    m.armesA[i] = m.t + ba.tous
    const rang = derniere === undefined ? 0 : (derniere.rang + 1) % 3
    const liens: Balise['liens'] = []
    if (derniere !== undefined && rang > 0) liens.push({ vers: derniere.id, sur: [], dechargeA: 0 })
    // (LE TRIANGLE : la troisième d'un trio est reliée aussi à la première, si elle est encore là)
    const premiere = miennes[miennes.length - 2]
    if (rang === 2 && derniere?.rang === 1 && premiere?.rang === 0) liens.push({ vers: premiere.id, sur: [], dechargeA: 0 })
    const id = m.prochainId++
    m.balises.push({ id, x: px, y: py, nee: m.t, arme: i, rang, trio: rang === 0 || derniere === undefined ? id : derniere.trio, liens })
    ev.push({ type: 'balisePosee', x: px, y: py, arme: a.id })
    // (trop de balises : le plus vieux triangle saute, entier)
    if (ba.max !== undefined && miennes.length + 1 > ba.max) {
      const vieux = miennes[0].trio
      for (const b of m.balises) if (b.trio === vieux) ev.push({ type: 'baliseFinie', x: b.x, y: b.y, arme: a.id })
      m.balises = m.balises.filter((b) => b.trio !== vieux)
    }
  })
  // LE PIÈGE : chaque insecte qui ENTRE sur une ligne l'éclaire, et tous ceux qui sont dessus prennent un coup ; tant
  // qu'il en reste dessus, elle redécharge toutes les `periode` secondes
  for (const b of m.balises) for (const li of b.liens) {
    const a = c.armes[b.arme]
    const ba = a?.balise
    const autre = m.balises.find((o) => o.id === li.vers)
    if (a === undefined || ba === undefined || autre === undefined) continue
    const dx = autre.x - b.x
    const dy = autre.y - b.y
    const l2 = dx * dx + dy * dy || 1
    const dessus = m.ennemis.filter((e) => {
      const u = ((e.corps.x - b.x) * dx + (e.corps.y - b.y) * dy) / l2
      return u > 0 && u < 1 && Math.hypot(b.x + dx * u - e.corps.x, b.y + dy * u - e.corps.y) <= ba.garde + rayonDe(c, e)
    })
    let decharges = dessus.filter((e) => !li.sur.includes(e.id)).length
    if (decharges === 0 && dessus.length > 0 && m.t >= li.dechargeA) decharges = 1
    li.sur = dessus.map((e) => e.id)
    if (decharges > 0) li.dechargeA = m.t + ba.periode
    // (UN FAISCEAU DE CRISTAUX BRÛLE TANT QU'ON EST DESSUS, ET RIEN APRÈS — Keko, 16/11 : « on ne veut pas de dégâts sur la
    // durée : il subit des dégâts tant qu'il touche le trait, sinon rien » : `dps` par seconde, à chaque instant passé dessus)
    if (ba.irradie !== undefined)
      for (const e of dessus) {
        if (!m.ennemis.includes(e)) continue
        blesser(m, e, ba.irradie.dps * dt, c.armes[b.arme]?.id)
        if (!sousSonBouclier(e)) e.irradie = { jusque: m.t + 0.12 }
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    for (let k = 0; k < decharges; k++) {
      ev.push({ type: 'ligne', x0: b.x, y0: b.y, x1: autre.x, y1: autre.y, arme: a.id })
      for (const e of dessus) {
        if (!m.ennemis.includes(e)) continue
        const critique = critiqueSur(c, m, a, e, () => tire(m.graine, m.prochainId++, 12))
        blesser(m, e, a.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    }
  }
}

/** LE RAYON CANALISÉ (voir `Arme.canalise`) : il choisit sa cible, chauffe sur elle, la brûle. */
function canaliserLeRayon(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const i = c.armes.findIndex((a) => a.canalise !== undefined)
  const a = c.armes[i]
  const ca = a?.canalise
  if (a === undefined || ca === undefined) {
    m.canal = null
    return
  }
  const v = m.vaisseau
  const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
  let cible: Ennemi | undefined
  const ve = ennemiVerrouille(m)
  if (ve !== null && aPortee(ve)) cible = ve
  else if (m.canal !== null) cible = m.ennemis.find((e) => e.id === m.canal!.cible && aPortee(e))
  if (cible === undefined) {
    let dc = Infinity
    for (const e of m.ennemis) {
      const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
      if (choisissable(m, e) && aPortee(e) && d < dc) (dc = d), (cible = e)
    }
  }
  if (cible === undefined) {
    m.canal = null
    return
  }
  const depuis = m.canal !== null && m.canal.cible === cible.id ? m.canal.depuis : m.t
  m.canal = { arme: i, cible: cible.id, depuis, x: cible.corps.x, y: cible.corps.y, chauffe: 1 }
  blesser(m, cible, ca.dps * dt, a?.id)
  brulerAuContact(c, m, cible, ca.brulure, ca.dpsBrulure)
  if (cible.pv <= 0) {
    abattreLEnnemi(c, m, cible, ev)
    m.canal = null
  }
}

/** LES RAYONS CONCENTRÉS (voir `Arme.concentre`) : chacun ronge sa cible, et s'éteint au bout de sa durée, sa cible morte ou trop loin. */
function concentrerLesFaisceaux(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  m.faisceaux = m.faisceaux.filter((f) => {
    const a = c.armes[f.arme]
    const co = a?.concentre
    if (a === undefined || co === undefined || m.phase !== 'vol' || m.t - f.nee >= co.duree) return false
    const e = m.ennemis.find((x) => x.id === f.cible)
    if (e === undefined || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) > a.portee * 1.5 + rayonDe(c, e)) return false
    const ronge = f.dps * Math.min(dt, co.duree - (m.t - dt - f.nee))
    const toucher = (x: Ennemi, part: number): void => {
      blesser(m, x, ronge * part, a?.id)
      if (a.gel !== undefined) geler(c, m, x, 0.3, a.gel.ralenti, ev)
      if (a.incendiaire !== undefined) enflammer(c, m, x, a.incendiaire)
      if (a.corrosif !== undefined) ronger(c, m, x, { ...a.corrosif, dps: 0 }, ev)
    }
    // (SA ZONE, CONTINUE — la carte « Impulsion », Keko, 23/11 : « si on a déjà la concentration, la zone autour de
    // l'ennemi touché devient une zone continue qui dure tout le temps du laser » : tout ce qui est autour d'un insecte que le
    // rayon ronge perd `zone.part` de ce qu'il ronge)
    const zonePerdue: Ennemi[] = []
    const autour = (x: Ennemi, part: number): void => {
      if (a.zone === undefined) return
      for (const g of m.ennemis) {
        if (g === x || Math.hypot(g.corps.x - x.corps.x, g.corps.y - x.corps.y) > a.zone.rayon + rayonDe(c, g)) continue
        blesser(m, g, ronge * part * (a.zone.part ?? 1), a?.id)
        // (la zone continue ronge aussi, avec la Corrosion — Keko, 23/11)
        if (a.corrosif !== undefined) ronger(c, m, g, { ...a.corrosif, dps: 0 }, ev)
        zonePerdue.push(g)
      }
    }
    toucher(e, 1)
    autour(e, 1)
    // (LE RAYON QUI RICOCHE — voir `Arme.concentre` : de proche en proche, jamais sur celui qu'il quitte)
    f.chaine = []
    if (a.ricochet !== undefined) {
      let ici = e
      let part = 1
      for (let n = 0; n < a.ricochet.rebonds; n++) {
        let suite: Ennemi | null = null
        // (les insectes d'abord, puis les roches masquées — voir `choisissable`)
        for (const tous of [false, true]) {
          if (suite !== null) break
          let ds = a.ricochet.portee
          for (const g of m.ennemis) {
            if (g === ici || (!tous && !choisissable(m, g))) continue
            const d = Math.hypot(g.corps.x - ici.corps.x, g.corps.y - ici.corps.y)
            if (d < ds) (ds = d), (suite = g)
          }
        }
        if (suite === null) break
        part *= a.ricochet.part
        toucher(suite, part)
        autour(suite, part)
        f.chaine.push(suite.id)
        ici = suite
      }
    }
    for (const x of [e, ...f.chaine.map((id) => m.ennemis.find((g) => g.id === id)), ...zonePerdue]) if (x !== undefined && x.pv <= 0) abattreLEnnemi(c, m, x, ev)
    return e.pv > 0
  })
}
/** UNE ONDE DE CHOC (voir `Arme.onde`). */
export type OndeDeChoc = { x: number; y: number; nee: number; portee: number; duree: number; degats: number; arme: string; deja: number[]; brule?: { duree: number; dps: number }; gel?: { duree: number; ralenti: number }; electrocution?: { duree: number; chance: number; degats: number; saut: number } }
/** Le rayon d'une onde de choc à l'instant `t` : elle grandit à vitesse constante jusqu'à sa portée. */
export function rayonDeLOnde(o: OndeDeChoc, t: number): number {
  return Math.min(o.portee, (o.portee * (t - o.nee)) / Math.max(0.01, o.duree))
}
/** LES ONDES DE CHOC (voir `Arme.onde`) : chacune frappe une fois chaque insecte que son anneau atteint, puis s'éteint à sa portée. */
function menerLesOndes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  m.ondes = m.ondes.filter((o) => {
    const r = rayonDeLOnde(o, m.t)
    const a = c.armes.find((x) => x.id === o.arme)
    for (const e of [...m.ennemis]) {
      if (o.deja.includes(e.id) || Math.hypot(e.corps.x - o.x, e.corps.y - o.y) - rayonDe(c, e) > r) continue
      o.deja.push(e.id)
      if (o.gel !== undefined) geler(c, m, e, o.gel.duree, o.gel.ralenti, ev, true)
      if (o.brule !== undefined) enflammer(c, m, e, o.brule)
      if (o.electrocution !== undefined) electrocuter(c, m, e, o.electrocution, ev, true)
      const critique = critiqueTire(c, m, a, e)
      blesser(m, e, o.degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
      // (l'onde du Volcan est du napalm : ses critiques allument une torche)
      if (critique && o.arme === 'napalm') allumerUneTorche(c, m, e)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    return r < o.portee && m.phase === 'vol'
  })
}
/** UN SILLON ÉLECTRIQUE (voir `Arme.sillon`) : la balle qui le trace, sa course, sa naissance et sa durée, ce qu'il fait, son gel. */
// (`parSegment` : chaque bout s'éteint `duree` après sa pose, `t` — la traînée d'une boule tesla, voir `Arme.sphere.trainee`)
export type Sillon = { /** L'arme qui l'a tracé (voir `blesser`). */ arme?: string; parSegment?: boolean; balle: number; segments: { x0: number; y0: number; x1: number; y1: number; t?: number }[]; nee: number; duree: number; dps: number; largeur: number; gel?: { duree: number; ralenti: number }; electrocution?: { duree: number; chance: number; degats: number; saut: number } }
/** LES SILLONS (voir `Arme.sillon`) : tout insecte dedans perd leurs dégâts par seconde, une fois par sillon, et gèle s'il gèle ; puis ils s'éteignent. */
function menerLesSillons(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  // (une traînée de boule : ses bouts s'éteignent un à un ; elle reste tant qu'il en reste, ou que sa boule vit)
  m.sillons = m.sillons.filter((si) => {
    if (m.phase !== 'vol') return false
    if (si.parSegment !== true) return m.t - si.nee < si.duree
    si.segments = si.segments.filter((g) => m.t - (g.t ?? si.nee) < si.duree)
    return si.segments.length > 0 || m.spheres.some((s) => s.id === si.balle)
  })
  if (m.sillons.length === 0) return
  const touches: Ennemi[] = []
  for (const si of m.sillons)
    for (const e of m.ennemis) {
      const r = rayonDe(c, e) + si.largeur
      if (!si.segments.some((g) => distanceAuSegment(e.corps.x, e.corps.y, g.x0, g.y0, g.x1, g.y1) <= r)) continue
      blesser(m, e, si.dps * dt, si.arme)
      if (si.gel !== undefined) geler(c, m, e, si.gel.duree, si.gel.ralenti, ev)
      // (un sillon électrique électrocute — la carte « Électrique » du railgun ; ses dégâts, sans cesse, ne font pas sauter d'arc)
      if (si.electrocution !== undefined) electrocuter(c, m, e, si.electrocution, ev)
      touches.push(e)
    }
  for (const e of touches) if (e.pv <= 0 && m.ennemis.includes(e)) abattreLEnnemi(c, m, e, ev)
}
/** Une balise laser de l'Empire (voir `Arme.lien`) : en vol, son élan et son temps de vol ; posée, l'instant où elle s'est posée. */
export type BaliseLaser = {
  arme: number
  x: number
  y: number
  vx: number
  vy: number
  nee: number
  vol: number
  posee: number | null
  /** Le prochain critique que le rayon tire sur chaque insecte (voir `TIC_DU_LIEN`). */
  tics?: Record<number, number>
  /** LE DERNIER PASSAGE DE SON ONDE qui a frappé chaque insecte (voir `lien.onde`). */
  ondes?: Record<number, number>
}
/**
 * OÙ EST L'ONDE D'UNE BALISE LASER à l'instant `t` (voir `lien.onde`) : partie de la balise à sa pose, elle court jusqu'au
 * bord du vaisseau en `trajet` secondes, revient, repart — `s` de 0 (la balise) à 1 (le vaisseau), `passe` le numéro de
 * l'aller ou du retour en cours ; null sans onde ou balise en vol.
 */
export function ondeDuLien(c: ConfigVaisseau, m: Monde, b: BaliseLaser, t = m.t): { x: number; y: number; s: number; passe: number; vers: 1 | -1 } | null {
  const on = c.armes[b.arme]?.lien?.onde
  if (on === undefined || b.posee === null) return null
  const age = Math.max(0, t - b.posee)
  const passe = Math.floor(age / on.trajet)
  const f = age / on.trajet - passe
  const s = passe % 2 === 0 ? f : 1 - f
  const v = m.vaisseau
  const L = Math.hypot(v.x - b.x, v.y - b.y) || 1
  const bord = Math.max(0, L - c.rayon - 1)
  return { x: b.x + ((v.x - b.x) / L) * bord * s, y: b.y + ((v.y - b.y) / L) * bord * s, s, passe, vers: passe % 2 === 0 ? 1 : -1 }
}
/** Toutes les combien de secondes passées dans le rayon d'une balise un insecte tire un critique (voir `Arme.lien`). */
export const TIC_DU_LIEN = 0.5
/**
 * OÙ EN EST LA FOCALISATION D'UNE BALISE LASER à l'instant `t` (voir `lien.focale`) : `u` de 0 (posée) à 1 (sa fin), son
 * épaisseur et le facteur de ses dégâts ; sans la carte, `u` 0, l'épaisseur de l'arme et ×1.
 */
export function focaleDuLien(c: ConfigVaisseau, m: Monde, b: BaliseLaser, t = m.t): { u: number; epaisseur: number; degats: number } {
  const li = c.armes[b.arme]?.lien
  if (li === undefined) return { u: 0, epaisseur: 0, degats: 1 }
  const fo = li.focale
  if (fo === undefined || b.posee === null) return { u: 0, epaisseur: li.epaisseur, degats: 1 }
  const u = Math.max(0, Math.min(1, (t - b.posee) / li.duree))
  return { u, epaisseur: li.epaisseur * (1 + (fo.epaisseur - 1) * u), degats: 1 + (fo.degats - 1) * u }
}
/** CE QUE LE RAYON D'UNE BALISE LASER TRAVERSE (voir `Arme.lien`) : du vaisseau à elle, à son épaisseur (focalisée, voir `lien.focale`). */
export function ennemisDuLien(c: ConfigVaisseau, m: Monde, b: BaliseLaser): Ennemi[] {
  const li = c.armes[b.arme]?.lien
  if (li === undefined || b.posee === null) return []
  const v = m.vaisseau
  const ep = focaleDuLien(c, m, b).epaisseur
  return m.ennemis.filter((e) => distanceAuSegment(e.corps.x, e.corps.y, v.x, v.y, b.x, b.y) <= ep + rayonDe(c, e))
}
/** LES BALISES LASER (voir `Arme.lien`) : lancées vers un insecte, elles freinent et tiennent ; le rayon brûle ce qu'il traverse. */
function menerLesBalisesLaser(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const li = a.lien
    // (PLUSIEURS BALISES À LA FOIS — Keko, 26/11 : « on autorise plusieurs balises à la fois » : elle attendait que la
    // précédente s'éteigne, et la carte Cadence ne servait plus à rien au-delà de +6 % — 5 s de cadence pour 4,7 s de vie)
    if (li === undefined || m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    // (vers le verrouillé à portée, sinon l'insecte le plus proche ; une roche sans insecte)
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.portee + rayonDe(c, e)
    const dist = (e: Ennemi): number => Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    let cible: Ennemi | null = null
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    for (const insecte of [true, false]) if (cible === null) for (const e of m.ennemis) if ((e.asteroide === undefined) === insecte && choisissable(m, e) && aPortee(e) && (cible === null || dist(e) < dist(cible))) cible = e
    // (SANS CIBLE, DROIT DEVANT — Keko, 25/11 : « que le laser soit lancé même en l'absence d'ennemis » ; voir
    // `Arme.sansCible` : elle se pose devant le nez, aux `portee` de sa portée)
    if (cible === null && a.sansCible === undefined) return
    const an = cible === null ? v.cap : Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
    const x0 = v.x + Math.cos(an) * (c.rayon + 2)
    const y0 = v.y + Math.sin(an) * (c.rayon + 2)
    // (lancée en cloche pour se poser un peu au-delà de lui, à la portée au plus, au bout de son vol)
    const loin = Math.max(0, (cible === null ? a.portee * (a.sansCible?.portee ?? 0) : Math.min(a.portee, dist(cible) + 20)) - c.rayon - 2)
    m.balisesLaser.push({ arme: i, x: x0, y: y0, vx: (Math.cos(an) * loin) / li.vol, vy: (Math.sin(an) * loin) / li.vol, nee: m.t, vol: li.vol, posee: null })
    m.armesA[i] = m.t + a.cadence
    ev.push({ type: 'tourelleLancee', x: x0, y: y0 })
  })
  for (let j = m.balisesLaser.length - 1; j >= 0; j--) {
    const b = m.balisesLaser[j]
    const a = c.armes[b.arme]
    const li = a?.lien
    if (a === undefined || li === undefined || m.phase !== 'vol') {
      m.balisesLaser.splice(j, 1)
      continue
    }
    // (EN VOL : elle file, ne touche rien ; au bout de son vol, elle se pose, et s'active)
    if (b.posee === null) {
      // (le temps de vol de ce pas : de sa naissance au plus tôt, jusqu'à son atterrissage au plus tard)
      const pas = Math.max(0, Math.min(m.t, b.nee + b.vol) - Math.max(m.t - dt, b.nee))
      b.x += b.vx * pas
      b.y += b.vy * pas
      if (m.t - b.nee >= b.vol - 1e-9) {
        b.posee = m.t
        b.vx = 0
        b.vy = 0
        ev.push({ type: 'balisePosee', x: b.x, y: b.y, arme: a.id })
        // (LA DÉCHARGE : en se posant, elle frappe tout ce qui est à son rayon — voir `lien.decharge`)
        const dc = li.decharge
        if (dc !== undefined) {
          ev.push({ type: 'dechargeDeBalise', x: b.x, y: b.y, rayon: dc.rayon })
          for (const e of [...m.ennemis]) {
            if (Math.hypot(e.corps.x - b.x, e.corps.y - b.y) > dc.rayon + rayonDe(c, e)) continue
            if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
            const critique = critiqueTire(c, m, a, e)
            blesser(m, e, a.degats * dc.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
            ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
            if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
          }
        }
      }
      continue
    }
    if (m.t - b.posee >= li.duree) {
      if (li.explosion !== undefined) {
        // (L'EXPLOSION PORTE LE GIVRE DU RAYON — Keko, 25/11 : un élément par arme, qui vaut pour toutes ses variations)
        if (a.gel !== undefined)
          for (const e of m.ennemis) if (Math.hypot(e.corps.x - b.x, e.corps.y - b.y) <= li.explosion.rayon + rayonDe(c, e)) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
        exploser(c, m, b.x, b.y, { rayon: li.explosion.rayon, degats: a.degats * li.explosion.part }, null, ev, a.id)
      }
      ev.push({ type: 'baliseFinie', x: b.x, y: b.y, arme: a.id })
      m.balisesLaser.splice(j, 1)
      continue
    }
    const tics = (b.tics ??= {})
    const eclats: Ennemi[] = []
    // (LA FOCALISATION : ses dégâts montent jusqu'à sa fin — voir `lien.focale` ; sans la carte, ×1)
    const fd = focaleDuLien(c, m, b).degats
    for (const e of ennemisDuLien(c, m, b)) {
      blesser(m, e, a.degats * fd * dt, a?.id)
      if (a.gel !== undefined) geler(c, m, e, 0.3, a.gel.ralenti, ev)
      if (a.incendiaire !== undefined) enflammer(c, m, e, a.incendiaire)
      // (SES CRITIQUES : toutes les `TIC_DU_LIEN` secondes passées dans le rayon — la première au bout d'un tic)
      const tic = tics[e.id]
      if (tic === undefined) tics[e.id] = m.t + TIC_DU_LIEN
      else if (m.t >= tic) {
        tics[e.id] = m.t + TIC_DU_LIEN
        // (CHAQUE TIC EST UN COUP DE GIVRE — Keko, 01/12 : « la balise laser avec cryogénie peut-elle congeler ? il faudrait
        // qu'elle le puisse » : le rayon gelait sans cesse, sans jamais tirer le Gel profond ; il le tire une fois par tic)
        if (a.gel !== undefined) geler(c, m, e, 0.3, a.gel.ralenti, ev, true)
        if (critiqueTire(c, m, a, e)) {
          blesser(m, e, a.degats * fd * TIC_DU_LIEN * (facteurSur(c, m, a, e) - 1), a?.id)
          ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: true })
          // (L'ÉCLATEMENT : il explose — après le rayon, pour ne pas changer ce qu'il traverse en le parcourant)
          if (li.eclat !== undefined) eclats.push(e)
        }
      }
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    // (L'ÉCLATEMENT — voir `lien.eclat` : autour de chaque insecte qu'un critique du rayon a frappé, là où il est — ou
    // était —, une petite explosion avec le givre de l'arme ; elle tire ses critiques, sans rien relancer)
    const ec = li.eclat
    if (ec !== undefined)
      for (const e of eclats) {
        if (a.gel !== undefined)
          for (const x of m.ennemis) if (Math.hypot(x.corps.x - e.corps.x, x.corps.y - e.corps.y) <= ec.rayon + rayonDe(c, x)) geler(c, m, x, a.gel.duree, a.gel.ralenti, ev, true)
        exploser(c, m, e.corps.x, e.corps.y, { rayon: ec.rayon, degats: a.degats * ec.part }, null, ev, a.id)
      }
    // (LA RÉSONANCE : l'onde frappe une fois par passage tout insecte à son rayon — voir `lien.onde`)
    const on = li.onde
    const po = ondeDuLien(c, m, b)
    if (on !== undefined && po !== null) {
      const vus = (b.ondes ??= {})
      for (const e of [...m.ennemis]) {
        if (vus[e.id] === po.passe || Math.hypot(e.corps.x - po.x, e.corps.y - po.y) > on.rayon + rayonDe(c, e)) continue
        vus[e.id] = po.passe
        if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
        const critique = critiqueTire(c, m, a, e)
        blesser(m, e, a.degats * on.part * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    }
  }
}
/** Un harpon de l'Empire (voir `Arme.harpon`) : son arme, où il est, sa cible, l'instant où il s'est planté, ce qu'il peut encore voler. */
export type Harpon = { arme: number; x: number; y: number; vx: number; vy: number; cible: number; plante: number | null; reste: number }
/** LES HARPONS (voir `Arme.harpon`) : ils partent, suivent leur cible, s'y plantent, la rongent de plus en plus fort, cassent. */
function harponner(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  c.armes.forEach((a, i) => {
    const hp = a.harpon
    if (hp === undefined) return
    const h = m.harpons.find((x) => x.arme === i)
    if (h === undefined) {
      if (m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
      // (sa cible : le verrouillé à portée ; sinon l'insecte qui a le plus de points de vie — un qu'aucun autre harpon ne
      // tient, s'il y en a ; une roche sans insecte)
      const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= (hp.langue !== undefined ? porteeTentaculaire(c, m, a) : a.portee) + rayonDe(c, e)
      const tenus = new Set(m.harpons.map((x) => x.cible))
      let cible: Ennemi | null = null
      const ve = ennemiVerrouille(m)
      if (ve !== null && aPortee(ve)) cible = ve
      for (const libre of [true, false]) if (cible === null) for (const e of m.ennemis) if (e.asteroide === undefined && aPortee(e) && (!libre || !tenus.has(e.id)) && (cible === null || e.pv > cible.pv)) cible = e
      if (cible === null) for (const e of m.ennemis) if (choisissable(m, e) && aPortee(e) && (cible === null || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < Math.hypot(cible.corps.x - v.x, cible.corps.y - v.y))) cible = e
      if (cible === null) return
      const an = Math.atan2(cible.corps.y - v.y, cible.corps.x - v.x)
      // (la langue part de la gueule ; le harpon, du bord du vaisseau)
      const gueule = hp.langue === undefined ? null : ancreDansLeMonde(v, hp.langue)
      const x0 = gueule?.x ?? v.x + Math.cos(an) * (c.rayon + 2)
      const y0 = gueule?.y ?? v.y + Math.sin(an) * (c.rayon + 2)
      m.harpons.push({ arme: i, x: x0, y: y0, vx: Math.cos(an) * hp.vitesse, vy: Math.sin(an) * hp.vitesse, cible: cible.id, plante: null, reste: a.portee * 4 })
      ev.push(hp.langue !== undefined ? { type: 'langue', x: x0, y: y0 } : { type: 'obus', x: x0, y: y0, arme: a.id })
      return
    }
    const e = m.ennemis.find((x) => x.id === h.cible)
    const casse = (): void => {
      m.harpons = m.harpons.filter((x) => x !== h)
      m.armesA[i] = m.t + a.cadence
      ev.push({ type: 'harponCasse', x: h.x, y: h.y, ...(hp.langue !== undefined ? { langue: true } : {}) })
    }
    if (e === undefined || m.phase !== 'vol') return casse()
    if (h.plante === null) {
      // (il file droit sur sa cible, là où elle est)
      const dx = e.corps.x - h.x
      const dy = e.corps.y - h.y
      const d = Math.hypot(dx, dy) || 1
      const pas = hp.vitesse * dt
      if (d <= pas + rayonDe(c, e)) {
        h.plante = m.t
        h.x = e.corps.x
        h.y = e.corps.y
        ev.push({ type: 'harponPlante', x: e.corps.x, y: e.corps.y, id: e.id, ...(hp.langue !== undefined ? { langue: true } : {}) })
        const critique = critiqueTire(c, m, a, e)
        if (hp.langue !== undefined) effetsDuCoup(c, m, a, e, ev)
        blesser(m, e, a.degats * hp.impact * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (hp.langue !== undefined && critique && a.bouture !== undefined && e.pv > 0) bouturer(c, m, a.bouture, i, e, v.x, v.y, ev)
        if (e.pv <= 0) {
          if (a.fragments !== undefined) fragmenter(m, e.corps.x, e.corps.y, a.fragments, e, elementDe(a))
          abattreLEnnemi(c, m, e, ev)
          casse()
        }
        return
      }
      h.vx = (dx / d) * hp.vitesse
      h.vy = (dy / d) * hp.vitesse
      h.x += h.vx * dt
      h.y += h.vy * dt
      h.reste -= pas
      if (h.reste <= 0) casse()
      return
    }
    h.x = e.corps.x
    h.y = e.corps.y
    if (Math.hypot(e.corps.x - v.x, e.corps.y - v.y) > (hp.langue !== undefined ? porteeTentaculaire(c, m, a) : a.portee) * hp.rupture + rayonDe(c, e)) return casse()
    // (la langue garde son élément sur sa proie : l'électrocution de la Méduse, relancée avant qu'elle ne s'éteigne)
    if (hp.langue !== undefined && a.electrocution !== undefined && (e.electrocute === undefined || e.electrocute.jusque - m.t < 1)) effetsDuCoup(c, m, a, e, ev)
    const part = Math.min(1, (m.t - h.plante) / hp.montee)
    blesser(m, e, a.degats * (1 + (hp.max - 1) * part) * dt, a?.id)
    // (les cartes : le câble gèle et ralentit, enflamme ce qu'il tient ; à sa mort, des éclats)
    if (a.gel !== undefined) geler(c, m, e, 0.3, a.gel.ralenti, ev)
    if (a.incendiaire !== undefined) enflammer(c, m, e, a.incendiaire)
    if (e.pv <= 0) {
      if (a.fragments !== undefined) fragmenter(m, e.corps.x, e.corps.y, a.fragments, e, elementDe(a))
      abattreLEnnemi(c, m, e, ev)
      casse()
    }
  })
  // (une arme partie — l'équipement changé —, son harpon avec)
  m.harpons = m.harpons.filter((h) => c.armes[h.arme]?.harpon !== undefined)
}

/** L'ANGLE DU RAYON (voir `Arme.balayage`), à l'instant du monde, pendant son tour ; son départ et son sens ; null hors d'un tour. */
export function angleDuBalayage(c: ConfigVaisseau, m: Monde): { angle: number; part: number; longueur: number; depart: number; sens: number } | null {
  const b = m.balayage
  const a = b === null ? undefined : c.armes[b.arme]?.balayage
  if (b === null || a === undefined) return null
  const part = Math.min(1, (m.t - b.debut) / a.duree)
  if (b.traits !== undefined) return null
  return { angle: b.depart + b.sens * part * (a.arc ?? 2 * Math.PI), part, longueur: a.longueur, depart: b.depart, sens: b.sens }
}
/** LA LONGUEUR D'UNE LIGNE BRISÉE (voir `TraitDuRayon`). */
export const longueurDuTrait = (pts: { x: number; y: number }[]): number => pts.reduce((s, q, k) => (k === 0 ? 0 : s + Math.hypot(q.x - pts[k - 1].x, q.y - pts[k - 1].y)), 0)
/** LE POINT D'UNE LIGNE BRISÉE à la distance `d` de son début (bornée à ses bouts). */
export function pointDuTrait(pts: { x: number; y: number }[], d: number): { x: number; y: number } {
  let reste = Math.max(0, d)
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]]
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (reste <= l || k === pts.length - 1) {
      const u = l > 0 ? Math.min(1, reste / l) : 0
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
    }
    reste -= l
  }
  return pts[0]
}
/** LES POINTS D'IMPACT D'UN RAYON QUI TRACE (voir `Arme.balayage.trace`), un par trait : où il touche le sol, sa part du trait, le trait ; vide hors d'un trait. */
export function impactsDuRayon(c: ConfigVaisseau, m: Monde): { x: number; y: number; part: number; pts: { x: number; y: number }[]; force: number; miroir: boolean }[] {
  const b = m.balayage
  const a = b === null ? undefined : c.armes[b.arme]?.balayage
  if (b === null || a === undefined || b.traits === undefined) return []
  const part = Math.min(1, (m.t - b.debut) / dureeDuTrait(a))
  return b.traits.map((tr) => ({ ...pointDuTrait(tr.pts, part * longueurDuTrait(tr.pts)), part, pts: tr.pts, force: tr.force ?? 1, miroir: tr.miroir === true }))
}
/** LE POINT D'IMPACT DU PREMIER TRAIT (voir `impactsDuRayon`) ; null hors d'un trait. */
export const impactDuRayon = (c: ConfigVaisseau, m: Monde): { x: number; y: number; part: number; pts: { x: number; y: number }[]; force: number; miroir: boolean } | null => impactsDuRayon(c, m)[0] ?? null

/**
 * LE TRAIT DU RAYON SUR SA CIBLE : il passe sur elle, de `avant` en deçà à `apres` au-delà, le long de `dx, dy` — en travers,
 * sa droite vu du vaisseau qui regarde l'insecte, y vers le bas ; sinon la droite du vaisseau à elle, jamais sous le
 * vaisseau ; `envers` : de l'autre bout.
 */
function traitSurLaCible(c: ConfigVaisseau, v: Vaisseau, cible: { x: number; y: number }, T: NonNullable<NonNullable<Arme['balayage']>['trace']>, tourne = 0): TraitDuRayon {
  const d = Math.hypot(cible.x - v.x, cible.y - v.y)
  const ux = d > 0 ? (cible.x - v.x) / d : Math.cos(v.cap)
  const uy = d > 0 ? (cible.y - v.y) / d : Math.sin(v.cap)
  const [ax, ay] = T.travers === true ? [-uy, ux] : [ux, uy]
  // (`tourne` : le trait tourné de cet angle autour de la cible)
  const [dx, dy] = [ax * Math.cos(tourne) - ay * Math.sin(tourne), ax * Math.sin(tourne) + ay * Math.cos(tourne)]
  const { x, y } = cible
  const avant = T.travers === true ? T.avant : d - Math.max(c.ennemi.rayon, d - T.avant)
  return { pts: [{ x: x - dx * avant, y: y - dy * avant }, { x: x + dx * T.apres, y: y + dy * T.apres }], touches: [], posees: 0 }
}
/** LA DURÉE D'UN TRAIT DU RAYON : le double avec le Va-et-vient, une branche par `duree` (voir `Arme.balayage.retour`). */
export const dureeDuTrait = (bl: NonNullable<Arme['balayage']>): number => bl.duree * (bl.retour === undefined ? 1 : 2)
/** LE V DU VA-ET-VIENT (voir `Arme.balayage.retour`) : au bout du trait, la branche qui repart vers son départ, tournée de `angle`. */
function enV(tr: TraitDuRayon, angle: number): TraitDuRayon {
  const [a, b] = [tr.pts[0], tr.pts[tr.pts.length - 1]]
  const [dx, dy] = [a.x - b.x, a.y - b.y]
  return { ...tr, pts: [...tr.pts, { x: b.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: b.y + dx * Math.sin(angle) + dy * Math.cos(angle) }] }
}
/** OÙ EST LE MIROIR DU RAYON (voir `Arme.balayage.miroir`) : autour du vaisseau, il tourne avec le temps ; null sans lui. */
export function positionDuMiroir(c: ConfigVaisseau, m: Monde, v: { x: number; y: number } = m.vaisseau): { x: number; y: number } | null {
  const mi = c.armes.find((a) => a.balayage?.miroir !== undefined)?.balayage?.miroir
  if (mi === undefined) return null
  const a = (m.t / mi.periode) * Math.PI * 2
  return { x: v.x + Math.cos(a) * mi.distance, y: v.y + Math.sin(a) * mi.distance }
}
/** LE RAYON (voir `Arme.balayage`) : il part à l'heure, si un ennemi est à portée ; il balaie son arc ; ce qu'il balaie brûle ; il sème sa traînée de feu. */
function menerLeRayon(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const v = m.vaisseau
  // (le dernier insecte vu à sa portée — le plus proche —, pour qu'un rayon annoncé parte même s'il vient de mourir)
  for (const a of c.armes) {
    if (a.balayage === undefined) continue
    let proche: Ennemi | undefined
    for (const e of m.ennemis) if (choisissable(m, e) && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= a.balayage.longueur + rayonDe(c, e) && (proche === undefined || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < Math.hypot(proche.corps.x - v.x, proche.corps.y - v.y))) proche = e
    if (proche !== undefined) m.rayonVu = { x: proche.corps.x, y: proche.corps.y, t: m.t }
  }
  c.armes.forEach((a, i) => {
    const bl = a.balayage
    if (bl === undefined || m.balayage !== null || m.t < (m.armesA[i] ?? 0)) return
    const enVue = m.ennemis.filter((e) => choisissable(m, e) && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= bl.longueur + rayonDe(c, e))
    // (UN RAYON ANNONCÉ VA AU BOUT — Keko, 18/11 : « le bruit du rayon se lance, mais pas le rayon ; dès qu'on commence un
    // rayon, il faut aller jusqu'au bout » — mesuré : la page joue son son d'avance, jusqu'à 0,25 s, dès qu'un insecte est à
    // portée ; mort ou sorti entre-temps, le rayon ne partait plus, 6 % des fois. S'il a vu un insecte à portée dans la
    // demi-seconde, il part vers là où il l'a vu)
    const vu = m.rayonVu
    const aPortee = enVue.length > 0 ? enVue : vu !== null && m.t - vu.t <= 0.5 ? [{ id: -1, corps: { ...v, x: vu.x, y: vu.y, vx: 0, vy: 0 }, pv: Infinity, fait: 'marche', roche: null, forage: null, tirA: 1e9, butin: 0, cargaison: { fer: 0, or: 0, cristal: 0 } } as Ennemi] : []
    if (aPortee.length === 0) return
    const arc = bl.arc ?? 2 * Math.PI
    let depart = bl.depart
    // (son sens, d'un côté ou de l'autre, tiré de l'instant où il part : sans mémoire, il varie d'un balayage à l'autre)
    const sens = bl.vise === true ? (Math.round(m.t * 10) % 2 === 0 ? 1 : -1) : 1
    if (bl.vise === true) {
      let proche = aPortee[0]
      for (const e of aPortee) if (Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < Math.hypot(proche.corps.x - v.x, proche.corps.y - v.y)) proche = e
      depart = Math.atan2(proche.corps.y - v.y, proche.corps.x - v.x) - (sens * arc) / 2
    }
    m.balayage = { arme: i, debut: m.t, angle: depart, touches: [], depart, sens, posees: 0 }
    // (le trait au sol : sur la droite du vaisseau à l'insecte le plus proche, d'en deçà de lui à au-delà — jamais sous le vaisseau)
    if (bl.trace !== undefined) {
      let proche = aPortee[0]
      for (const e of aPortee) if (Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < Math.hypot(proche.corps.x - v.x, proche.corps.y - v.y)) proche = e
      // (LE MIROIR : un second trait, en même temps, qui part du miroir — Keko, 07/12 : « pour la Croisée, on la transforme
      // en satellite » ; puis « fais tirer le satellite dans le sens inverse du vaisseau, pour qu'on ait le même effet de
      // croisement qu'avant » : tourné de 60° autour de la cible, comme la Croisée, et tracé dans l'autre sens ; vu du miroir,
      // il était presque parallèle au premier)
      const mp = positionDuMiroir(c, m, v)
      const premier = traitSurLaCible(c, v, proche.corps, bl.trace)
      const second = traitSurLaCible(c, v, proche.corps, bl.trace, Math.PI / 3)
      const traits = mp === null ? [premier] : [premier, { ...second, pts: [...second.pts].reverse(), miroir: true }]
      // (LE VA-ET-VIENT : chacun en V — voir `Arme.balayage.retour`)
      const rt = bl.retour
      m.balayage.traits = rt === undefined ? traits : traits.map((tr) => enV(tr, rt.angle))
      m.balayage.suivi = { id: proche.id, x: proche.corps.x, y: proche.corps.y }
    }
    ev.push({ type: 'balayage', duree: bl.duree, arme: a.id })
  })
  const b = m.balayage
  const bl = b === null ? undefined : c.armes[b.arme]?.balayage
  if (b === null || bl === undefined) return
  if (b.traits !== undefined && bl.trace !== undefined) {
    // LE TRAIT SUIT SA CIBLE (Keko, 16/11 : « le vaisseau manque souvent la cible… alors que dans l'autre sens non » — en
    // travers, l'insecte qui marche sort du trait posé où il était) : tant qu'elle vit, le trait glisse avec elle
    const s = b.suivi
    const suivie = s === undefined ? undefined : m.ennemis.find((e) => e.id === s.id)
    if (s !== undefined && suivie !== undefined) {
      const [dx, dy] = [suivie.corps.x - s.x, suivie.corps.y - s.y]
      for (const tr of b.traits) for (const q of tr.pts) (q.x += dx), (q.y += dy)
      ;(s.x = suivie.corps.x), (s.y = suivie.corps.y)
    }
    // LE POINT D'IMPACT DE CHAQUE TRAIT frappe ce qui est sous lui — une fois par trait : deux traits croisés frappent deux
    // fois —, sème sa traînée sur le trait parcouru
    const part = Math.min(1, (m.t - b.debut) / dureeDuTrait(bl))
    for (const trait of b.traits) {
      const long = longueurDuTrait(trait.pts)
      // (LE VA-ET-VIENT : passé le bout du V, ce qu'il touche, il le touche de nouveau)
      if (bl.retour !== undefined && trait.tourne !== true && part * long > longueurDuTrait(trait.pts.slice(0, 2))) (trait.touches = []), (trait.tourne = true)
      const { x: ix, y: iy } = pointDuTrait(trait.pts, part * long)
      for (const e of [...m.ennemis]) {
        if (trait.touches.includes(e.id) || e.pv <= 0 || Math.hypot(e.corps.x - ix, e.corps.y - iy) > bl.trace.rayon + rayonDe(c, e)) continue
        trait.touches.push(e.id)
        const critique = critiqueTire(c, m, c.armes[b.arme], e)
        // (LE CRESCENDO : la force du trait, qui monte à chaque cible qu'il touche)
        const force = trait.force ?? 1
        blesser(m, e, bl.degats * force * (critique ? facteurSur(c, m, c.armes[b.arme], e) : 1), c.armes[b.arme]?.id)
        if (bl.crescendo !== undefined) trait.force = Math.min(bl.crescendo.max, force + bl.crescendo.pas)
        brulerAuContact(c, m, e, bl.brulure, bl.dpsBrulure)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        // (L'ÉTINCELLE : un critique du trait en fait jaillir une, là où il a frappé — voir `menerLesEtincelles`)
        if (critique && bl.etincelle !== undefined) (m.etincelles ??= []).push({ id: m.prochainId++, arme: b.arme, x: e.corps.x, y: e.corps.y, nee: m.t, ticA: m.t + bl.etincelle.tic })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
      const tr = bl.trainee
      if (tr !== undefined) {
        const faites = Math.floor((part * long) / tr.pas + 1e-9)
        for (; trait.posees <= faites; trait.posees++) {
          const dq = Math.min(long, trait.posees * tr.pas)
          const q = pointDuTrait(trait.pts, dq)
          // (son sens : celui de la branche où elle tombe — un V en a deux)
          const q2 = pointDuTrait(trait.pts, Math.min(long, dq + 1))
          const q1 = pointDuTrait(trait.pts, Math.max(0, dq - 1))
          const sens = Math.atan2(q2.y - q1.y, q2.x - q1.x)
          m.flaques.push({ arme: c.armes[b.arme]?.id, id: m.prochainId++, x: q.x, y: q.y, nee: m.t, rayon: tr.rayon, duree: tr.duree, dps: tr.dps, brulure: tr.brulure, dpsBrulure: tr.dpsBrulure, leger: true, dechirure: sens })
        }
      }
    }
    if (part >= 1) {
      m.armesA[b.arme] = m.t + bl.tous
      m.balayage = null
    }
    return
  }
  const arc = bl.arc ?? 2 * Math.PI
  const part = Math.min(1, (m.t - b.debut) / bl.duree)
  const avant = b.angle
  const apres = b.depart + b.sens * part * arc
  b.angle = apres
  // (balayé : son angle est entre l'angle d'avant et celui d'après, dans le sens du balayage, à sa largeur près)
  const de = b.sens > 0 ? avant : apres
  const ouverture = Math.abs(apres - avant)
  for (const e of [...m.ennemis]) {
    if (b.touches.includes(e.id)) continue
    const dx = e.corps.x - v.x
    const dy = e.corps.y - v.y
    const d = Math.hypot(dx, dy)
    if (d > bl.longueur + rayonDe(c, e)) continue
    const marge = Math.atan2(rayonDe(c, e), Math.max(1, d))
    let ecart = (Math.atan2(dy, dx) - de) % (2 * Math.PI)
    if (ecart < -marge) ecart += 2 * Math.PI
    if (ecart > ouverture + marge) continue
    b.touches.push(e.id)
    const critique = critiqueTire(c, m, c.armes[b.arme], e)
    blesser(m, e, bl.degats * (critique ? facteurSur(c, m, c.armes[b.arme], e) : 1), c.armes[b.arme]?.id)
    brulerAuContact(c, m, e, bl.brulure, bl.dpsBrulure)
    ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
  // (LA TRAÎNÉE : tous les `pas` radians balayés, des flaques de feu le long du rayon)
  const tr = bl.trainee
  if (tr !== undefined) {
    const faites = Math.floor((part * arc) / tr.pas + 1e-9)
    for (; b.posees <= faites; b.posees++) {
      const an = b.depart + b.sens * b.posees * tr.pas
      for (const u of tr.distances ?? [1]) {
        const x = v.x + Math.cos(an) * bl.longueur * u
        const y = v.y + Math.sin(an) * bl.longueur * u
        m.flaques.push({ arme: c.armes[b.arme]?.id, id: m.prochainId++, x, y, nee: m.t, rayon: tr.rayon, duree: tr.duree, dps: tr.dps, brulure: tr.brulure, dpsBrulure: tr.dpsBrulure })
      }
    }
  }
  if (part >= 1) {
    m.armesA[b.arme] = m.t + bl.tous
    m.balayage = null
  }
}
/**
 * LES PILIERS DU RAYON (voir `Arme.balayage.pilier` — Keko, 06/12) : toutes les `tous` s, si un ennemi est à `portee` du
 * vaisseau, un pilier tombe sur le plus proche ; il glisse vers l'ennemi le plus proche de lui à `vitesse` et, tous les
 * `tic` s, frappe ce qui est sous lui. Il s'éteint après `duree` s. La cadence le presse et le fait durer, la zone l'élargit.
 */
function menerLesPiliers(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  const i = c.armes.findIndex((a) => a.balayage?.pilier !== undefined)
  const bl = i < 0 ? undefined : c.armes[i].balayage
  const pi = bl?.pilier
  m.piliers ??= []
  if (bl === undefined || pi === undefined) return void (m.piliers = [])
  m.piliers = m.piliers.filter((p) => m.t - p.nee < pi.duree)
  if (m.t >= (m.pilierA ?? 0)) {
    // (le verrouillé d'abord, à sa portée — Keko, 10/12, comme le Bombardement du fléau)
    const ve = ennemiVerrouille(m)
    let proche: Ennemi | undefined = ve !== null && ve.pv > 0 && Math.hypot(ve.corps.x - v.x, ve.corps.y - v.y) <= pi.portee + rayonDe(c, ve) ? ve : undefined
    if (proche === undefined) for (const e of m.ennemis) if (e.pv > 0 && choisissable(m, e) && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= pi.portee + rayonDe(c, e) && (proche === undefined || Math.hypot(e.corps.x - v.x, e.corps.y - v.y) < Math.hypot(proche.corps.x - v.x, proche.corps.y - v.y))) proche = e
    if (proche !== undefined) {
      m.piliers.push({ id: m.prochainId++, arme: i, x: proche.corps.x, y: proche.corps.y, nee: m.t, ticA: m.t })
      m.pilierA = m.t + pi.tous
      ev.push({ type: 'pilier', x: proche.corps.x, y: proche.corps.y })
    }
  }
  for (const p of m.piliers) {
    // (il poursuit : l'ennemi vivant le plus proche de lui)
    let proie: Ennemi | undefined
    for (const e of m.ennemis) if (e.pv > 0 && choisissable(m, e) && (proie === undefined || Math.hypot(e.corps.x - p.x, e.corps.y - p.y) < Math.hypot(proie.corps.x - p.x, proie.corps.y - p.y))) proie = e
    if (proie !== undefined) {
      const dx = proie.corps.x - p.x
      const dy = proie.corps.y - p.y
      const d = Math.hypot(dx, dy)
      const pas = Math.min(d, pi.vitesse * dt)
      if (d > 1e-6) (p.x += (dx / d) * pas), (p.y += (dy / d) * pas), (p.parcouru = (p.parcouru ?? 0) + pas), (p.cap = Math.atan2(dy, dx))
    }
    // (AVEC LE BRÛLIS, IL LAISSE SA TRAÎNÉE DE FEU — Keko, 06/12 : « que le pilier laisse une traînée de flamme quand on a
    // Brûlis » : une flaque à sa chute, puis tous les `pas` de son chemin, au dessin léger, comme celles du trait)
    const tr = bl.trainee
    if (tr !== undefined) {
      for (; (p.posees ?? 0) * tr.pas <= (p.parcouru ?? 0); p.posees = (p.posees ?? 0) + 1) {
        m.flaques.push({ arme: c.armes[i]?.id, id: m.prochainId++, x: p.x, y: p.y, nee: m.t, rayon: tr.rayon, duree: tr.duree, dps: tr.dps, brulure: tr.brulure, dpsBrulure: tr.dpsBrulure, leger: true, dechirure: p.cap ?? 0 })
      }
    }
    for (; p.ticA <= m.t; p.ticA += pi.tic) {
      for (const e of [...m.ennemis]) {
        if (e.pv <= 0 || Math.hypot(e.corps.x - p.x, e.corps.y - p.y) > pi.rayon + rayonDe(c, e)) continue
        const critique = critiqueTire(c, m, c.armes[i], e)
        blesser(m, e, Math.max(1, Math.round(bl.degats * pi.part)) * (critique ? facteurSur(c, m, c.armes[i], e) : 1), c.armes[i]?.id)
        brulerAuContact(c, m, e, bl.brulure, bl.dpsBrulure)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    }
  }
}
/** UN CRITIQUE DU NAPALM EMBRASE L'ENNEMI (voir `Arme.napalm.torche`) : il devient une torche — ou la reste plus longtemps. */
function allumerUneTorche(c: ConfigVaisseau, m: Monde, e: Ennemi): void {
  const to = c.armes.find((a) => a.napalm?.torche !== undefined)?.napalm?.torche
  if (to === undefined || e.pv <= 0 || e.asteroide !== undefined) return
  e.torche = { jusque: m.t + to.duree, x: e.corps.x, y: e.corps.y, parcouru: to.pas }
}
/**
 * LES TORCHES (voir `Arme.napalm.torche`) : un ennemi embrasé sème une petite flaque de napalm tous les `pas` de son
 * chemin — la première où il s'embrase —, du feu de l'arme ; elles tirent leurs critiques, sans rallumer de torche.
 */
function menerLesTorches(c: ConfigVaisseau, m: Monde): void {
  const na = c.armes.find((a) => a.napalm?.torche !== undefined)?.napalm
  const to = na?.torche
  for (const e of m.ennemis) {
    const tc = e.torche
    if (tc === undefined) continue
    if (na === undefined || to === undefined || m.t >= tc.jusque) {
      e.torche = undefined
      continue
    }
    tc.parcouru += Math.hypot(e.corps.x - tc.x, e.corps.y - tc.y)
    ;(tc.x = e.corps.x), (tc.y = e.corps.y)
    if (tc.parcouru < to.pas) continue
    tc.parcouru = 0
    m.flaques.push({ arme: c.armes.find((a) => a.napalm?.torche !== undefined)?.id, id: m.prochainId++, x: e.corps.x, y: e.corps.y, nee: m.t, rayon: na.rayon * to.part, duree: to.vie, dps: na.dps, brulure: na.brulure, dpsBrulure: na.dpsBrulure, irreguliere: true, critique: true, deTorche: true })
  }
}
/**
 * LES GOUTTES DE NAPALM (voir `Arme.napalm.gouttes` — Keko, 07/12) : elles bondissent de leur flaque vers leur ennemi, là
 * où il est (elles le suivent en l'air) ; à terre, elles frappent l'ennemi le plus proche à 4 de leur point de chute — un
 * coup, critique possible, et la brûlure. Sans cible, elles retombent à côté de la flaque.
 */
function menerLesGouttes(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  if (m.gouttes === undefined || m.gouttes.length === 0) return
  m.gouttes = m.gouttes.filter((g) => {
    const cible = g.cible === null ? undefined : m.ennemis.find((e) => e.id === g.cible && e.pv > 0)
    if (cible !== undefined) (g.x1 = cible.corps.x), (g.y1 = cible.corps.y)
    const u = Math.min(1, (m.t - g.t0) / g.duree)
    ;(g.x = g.x0 + (g.x1 - g.x0) * u), (g.y = g.y0 + (g.y1 - g.y0) * u)
    if (u < 1) return true
    let vise: Ennemi | undefined
    for (const e of m.ennemis) if (e.pv > 0 && Math.hypot(e.corps.x - g.x, e.corps.y - g.y) <= 4 + rayonDe(c, e) && (vise === undefined || Math.hypot(e.corps.x - g.x, e.corps.y - g.y) < Math.hypot(vise.corps.x - g.x, vise.corps.y - g.y))) vise = e
    if (vise !== undefined) {
      const a = c.armes[g.arme]
      const critique = a !== undefined && critiqueTire(c, m, a, vise)
      blesser(m, vise, g.degats * (critique && a !== undefined ? facteurSur(c, m, a, vise) : 1), a?.id)
      brulerAuContact(c, m, vise, g.brulure, g.dpsBrulure)
      if (critique) allumerUneTorche(c, m, vise)
      ev.push({ type: 'ennemiTouche', id: vise.id, x: vise.corps.x, y: vise.corps.y, critique })
      if (vise.pv <= 0) abattreLEnnemi(c, m, vise, ev)
    }
    ev.push({ type: 'goutte', x: g.x, y: g.y, touche: vise !== undefined })
    return false
  })
}
/**
 * LES ÉTINCELLES DU RAYON (voir `Arme.balayage.etincelle` — Keko, 07/12) : nées d'un critique du trait, elles filent à
 * `vitesse` vers l'ennemi vivant le plus proche d'elles, s'y posent et le suivent, et tous les `tic` s frappent ce qui est
 * sous elles (`taille`, un point plus qu'une zone) — `part` des dégâts du rayon, critique possible, la brûlure du rayon. Elles
 * s'éteignent après `duree` s ; seule la durée les change.
 */
function menerLesEtincelles(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const i = c.armes.findIndex((a) => a.balayage?.etincelle !== undefined)
  const bl = i < 0 ? undefined : c.armes[i].balayage
  const et = bl?.etincelle
  if (bl === undefined || et === undefined) return void (m.etincelles = [])
  m.etincelles = (m.etincelles ?? []).filter((s) => m.t - s.nee < et.duree)
  for (const s of m.etincelles) {
    let proie: Ennemi | undefined
    for (const e of m.ennemis) if (e.pv > 0 && choisissable(m, e) && (proie === undefined || Math.hypot(e.corps.x - s.x, e.corps.y - s.y) < Math.hypot(proie.corps.x - s.x, proie.corps.y - s.y))) proie = e
    if (proie !== undefined) {
      const dx = proie.corps.x - s.x
      const dy = proie.corps.y - s.y
      const d = Math.hypot(dx, dy)
      const pas = Math.min(d, et.vitesse * dt)
      if (d > 1e-6) (s.x += (dx / d) * pas), (s.y += (dy / d) * pas)
    }
    for (; s.ticA <= m.t; s.ticA += et.tic) {
      for (const e of [...m.ennemis]) {
        if (e.pv <= 0 || Math.hypot(e.corps.x - s.x, e.corps.y - s.y) > et.taille + rayonDe(c, e)) continue
        const critique = critiqueTire(c, m, c.armes[i], e)
        blesser(m, e, Math.max(1, Math.round(bl.degats * et.part)) * (critique ? facteurSur(c, m, c.armes[i], e) : 1), c.armes[i]?.id)
        brulerAuContact(c, m, e, bl.brulure, bl.dpsBrulure)
        ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
        if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
      }
    }
  }
}
/**
 * LES CIBLES DE LA PROCHAINE DÉCHARGE D'UNE BOBINE TESLA (voir `Arme.sphere.foudre`) : les `n` plus proches dans son `rayon`,
 * les choisissables d'abord. La règle les frappe ; la page en tire ses arcs fins d'annonce (Keko, 06/12).
 */
export function ciblesDeLaBobine(c: ConfigVaisseau, m: Monde, s: { x: number; y: number }, rayon: number, n: number): Ennemi[] {
  return m.ennemis.filter((e) => Math.hypot(e.corps.x - s.x, e.corps.y - s.y) <= rayon + rayonDe(c, e)).sort((e1, e2) => Number(!choisissable(m, e1)) - Number(!choisissable(m, e2)) || Math.hypot(e1.corps.x - s.x, e1.corps.y - s.y) - Math.hypot(e2.corps.x - s.x, e2.corps.y - s.y)).slice(0, n)
}
/**
 * LES CRITIQUES D'UNE FLAQUE DE NAPALM (Keko, 07/12 : « chaque arme doit pouvoir critiquer, c'est une règle de base du
 * jeu » ; elle brûlait en continu, sans jamais en tirer) : comme le rayon de la balise (`TIC_DU_LIEN`), toutes les
 * `TIC_DE_LA_FLAQUE` secondes passées dedans, un ennemi tire un critique, qui ajoute ce que ce temps-là a brûlé fois le
 * facteur de critique, moins un. Sorti un instant, son compte repart.
 */
export const TIC_DE_LA_FLAQUE = 0.5
/** Les dernières secondes d'une flaque de feu, où le dessin l'efface (et où part le Volcan — voir `Arme.napalm.volcan`). */
export const FONDU_DE_LA_FLAQUE = 0.8
/** LES FLAQUES DE NAPALM brûlent ce qui est dedans (voir `Arme.napalm`) ; elles s'éteignent au bout de leur durée. */
function brulerLesFlaques(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  // (LE VOLCAN : une flaque qui s'éteint lâche son onde de choc enflammée — voir `Arme.napalm.volcan`)
  for (const f of m.flaques) {
    // (… QUAND ELLE COMMENCE À S'EFFACER, PAS À LA FIN — Keko, 07/12 : « au moment où visuellement la tache commence à fade »)
    if (f.volcan === undefined || f.volcanParti === true || m.t - f.nee < f.duree - FONDU_DE_LA_FLAQUE) continue
    f.volcanParti = true
    m.ondes.push({ x: f.x, y: f.y, nee: m.t, portee: f.rayon * f.volcan.portee, duree: f.volcan.duree, degats: Math.max(1, Math.round(f.dps * f.volcan.part)), arme: 'napalm', deja: [], brule: { duree: f.brulure, dps: f.dpsBrulure } })
    ev.push({ type: 'volcan', x: f.x, y: f.y, rayon: f.rayon })
  }
  m.flaques = m.flaques.filter((f) => m.t - f.nee < f.duree)
  if (m.flaques.length === 0) return
  for (const e of [...m.ennemis]) {
    // (plusieurs flaques ne s'additionnent pas : la plus forte)
    let f: Flaque | undefined
    // (un bord irrégulier — le napalm : son rayon dans la direction de l'insecte, voir `formeDeLaFlaque`)
    for (const g of m.flaques) if (Math.hypot(e.corps.x - g.x, e.corps.y - g.y) <= g.rayon * (g.irreguliere === true ? formeDeLaFlaque(g.id, Math.atan2(e.corps.y - g.y, e.corps.x - g.x)) : 1) + rayonDe(c, e) * 0.5 && (f === undefined || g.dps > f.dps)) f = g
    if (f === undefined) continue
    blesser(m, e, f.dps * dt, f.arme)
    brulerAuContact(c, m, e, f.brulure, f.dpsBrulure)
    // (SES CRITIQUES — voir `TIC_DE_LA_FLAQUE` ; la première au bout d'un tic)
    const na = f.critique === true ? c.armes.find((x) => x.napalm !== undefined) : undefined
    // (LA FOURNAISE : il est sur le napalm — voir `Arme.napalm.fournaise`)
    if (na !== undefined) e.surNapalmA = m.t
    if (na !== undefined) {
      const cf = e.critFlaque
      if (cf === undefined || m.t - cf.vu > 0.1) e.critFlaque = { a: m.t + TIC_DE_LA_FLAQUE, vu: m.t }
      else {
        cf.vu = m.t
        if (m.t >= cf.a) {
          cf.a = m.t + TIC_DE_LA_FLAQUE
          if (critiqueTire(c, m, na, e)) {
            blesser(m, e, f.dps * TIC_DE_LA_FLAQUE * (facteurSur(c, m, na, e) - 1), na?.id)
            ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: true })
            if (f.deTorche !== true) allumerUneTorche(c, m, e)
          }
        }
      }
    }
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}

/** UNE EXPLOSION DE ZONE (voir `Arme.zone`) : tout ennemi à moins du rayon — sauf celui qu'on vient de toucher — en perd. */
/** La distance du point (x, y) au segment de (x0, y0) à (x1, y1). */
function distanceAuSegment(x: number, y: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0
  const dy = y1 - y0
  const l2 = dx * dx + dy * dy
  const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2))
  return Math.hypot(x - (x0 + dx * u), y - (y0 + dy * u))
}
/** CE QU'UN TIR EMPORTE DE SON ARME : sa zone, et ce que les cartes spéciales lui ont donné (voir `Arme.ajoutee`). */
function effetsDuTir(a: Arme): Partial<Obus> {
  return {
    ...(a.zone === undefined ? {} : { zone: { rayon: a.zone.rayon, degats: a.degats * (a.zone.part ?? 1), ...(a.epicentre === undefined ? {} : { coeur: { ...a.epicentre } }) } }),
    ...(a.implosion === undefined ? {} : { implosion: { ...a.implosion } }),
    ...(a.perforant === true ? { perce: [], ...(a.traverse === undefined ? {} : { traverse: a.traverse }) } : {}),
    ...(a.balle === undefined ? {} : { balle: { ...a.balle } }),
    ...(a.ricochet === undefined ? {} : { rebonds: { n: a.ricochet.rebonds, portee: a.ricochet.portee, part: a.ricochet.part } }),
    ...(a.incendiaire === undefined ? {} : { brule: { ...a.incendiaire } }),
    ...(a.fragments === undefined ? {} : { fragments: { ...a.fragments } }),
    ...(a.grappe === undefined ? {} : { grappe: { ...a.grappe } }),
    ...(a.replique === undefined ? {} : { replique: { ...a.replique } }),
    ...(a.onde === undefined ? {} : { onde: { ...a.onde } }),
    ...(a.teleguidage === undefined ? {} : { teleguidage: { ...a.teleguidage } }),
    ...(a.amorce === undefined ? {} : { amorce: { ...a.amorce } }),
    ...(a.etourdissement === undefined ? {} : { etourdissement: { ...a.etourdissement } }),
    ...(a.chapelet === undefined ? {} : { chapelet: { ...a.chapelet } }),
    ...(a.designation === undefined ? {} : { designation: { ...a.designation } }),
    ...(a.riposte === undefined ? {} : { riposte: { ...a.riposte } }),
    ...(a.rebond === undefined ? {} : { rebond: { portee: a.rebond.portee, reste: a.rebond.max } }),
    ...(a.ventouse === undefined ? {} : { ventouse: { ...a.ventouse } }),
    ...(a.souffle === undefined ? {} : { souffle: { ...a.souffle } }),
    // (une arme de l'obusier — ses drones compris, qui gardent sa cloche — : son élément gagne toute sa zone)
    ...(a.cloche === undefined ? {} : { embrase: true }),
    ...(a.gel === undefined ? {} : { gel: { ...a.gel } }),
    ...(a.corrosif === undefined ? {} : { ronge: { ...a.corrosif } }),
    ...(a.electrocution === undefined ? {} : { electrocution: { ...a.electrocution } }),
    ...(a.detonation === undefined ? {} : { detonation: { ...a.detonation } }),
    ...(a.execute === true ? { execute: true } : {}),
    ...(a.sillon === undefined ? {} : { sillon: { duree: a.sillon.duree, dps: a.degats * a.sillon.part, largeur: a.sillon.largeur, ...(a.gel === undefined ? {} : { gel: { ...a.gel } }), ...(a.electrocution === undefined ? {} : { electrocution: { ...a.electrocution } }) } }),
  }
}

/**
 * LA RIPOSTE (voir `Arme.riposte`) : l'insecte `e` vient de prendre un critique de `o` et a survécu — `nombre` balles
 * partent du vaisseau, accrochées à lui, chacune plus lente que la précédente (elles arrivent l'une après l'autre), avec
 * ce que le tir emporte de son arme (son élément, ses Perforantes), mais SANS RIPOSTE : leurs critiques n'en relancent pas.
 */
function riposter(c: ConfigVaisseau, m: Monde, o: Obus, e: Ennemi, ev: Evenement[]): void {
  const ri = o.riposte
  if (ri === undefined || e.pv <= 0) return
  const a = c.armes.find((x) => x.id === o.arme)
  const v = m.vaisseau
  const cap = Math.atan2(e.corps.y - v.y, e.corps.x - v.x)
  const x0 = v.x + Math.cos(cap) * (c.rayon + 3)
  const y0 = v.y + Math.sin(cap) * (c.rayon + 3)
  const { riposte: _r, ...effets } = a === undefined ? ({} as Partial<Obus>) : effetsDuTir(a)
  const brut = Math.max(1, Math.round((o.brut ?? o.degats) * ri.part))
  for (let k = 0; k < ri.nombre; k++) {
    const vit = ri.vitesse * (1 - 0.15 * k)
    const critique = critiqueTire(c, m, a)
    m.obus.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(cap) * vit, vy: Math.sin(cap) * vit, vie: 2, degats: brut * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: o.arme, critique, verrou: e.id, ...effets, brut })
  }
  ev.push({ type: 'obus', x: x0, y: y0, arme: o.arme })
}
/** LE POINT DU BORD DE `e` tourné vers (x, y) : là où frappe un tir qui vient de là (voir le tir accroché, `Obus.verrou`). */
export function bordVise(c: ConfigVaisseau, e: Ennemi, x: number, y: number): Vecteur {
  const dx = e.corps.x - x
  const dy = e.corps.y - y
  const d = Math.hypot(dx, dy)
  if (d < 1e-6) return { x: e.corps.x, y: e.corps.y }
  const r = Math.min(rayonDe(c, e), d)
  return { x: e.corps.x - (dx / d) * r, y: e.corps.y - (dy / d) * r }
}
/**
 * LE REBOND (voir `Arme.rebond`) : `o` vient de frapper `e` d'un critique — une balle repart de `e` vers l'ennemi le plus
 * proche à `portee` (pas `e` ; celui d'avant, oui), ses dégâts entiers sans le critique (`brut`), son propre critique
 * tiré ; elle garde les effets de l'arme, son trait de Gatling, un rebond de moins. La page en dessine le trait
 * (`rebondDeBalle`).
 */
function rebondir(c: ConfigVaisseau, m: Monde, o: Obus, e: Ennemi, ev: Evenement[]): void {
  const rb = o.rebond
  if (rb === undefined || rb.reste <= 0) return
  let suite: Ennemi | null = null
  let ds = rb.portee
  for (const f of m.ennemis) {
    if (f === e || f.pv <= 0 || f.asteroide !== undefined || !choisissable(m, f)) continue
    const d = Math.hypot(f.corps.x - e.corps.x, f.corps.y - e.corps.y) - rayonDe(c, f)
    if (d < ds) (ds = d), (suite = f)
  }
  if (suite === null) return
  const a = c.armes.find((x) => x.id === o.arme)
  const brut = o.brut ?? o.degats
  const critique = critiqueTire(c, m, a)
  const dx = suite.corps.x - e.corps.x
  const dy = suite.corps.y - e.corps.y
  const d = Math.hypot(dx, dy) || 1
  const vit = Math.hypot(o.vx, o.vy) || a?.vitesse || 300
  const { riposte: _r, rebond: _b, tracante: _t, ...effets } = a === undefined ? ({} as Partial<Obus>) : effetsDuTir(a)
  m.obus.push({ id: m.prochainId++, x: e.corps.x, y: e.corps.y, vx: (dx / d) * vit, vy: (dy / d) * vit, vie: 2, degats: brut * (critique ? facteurDeCritique(c, a) : 1), guide: false, arme: o.arme, critique, verrou: suite.id, deja: [e.id], ...effets, ...(o.trait === true ? { trait: true } : {}), rebond: { portee: rb.portee, reste: rb.reste - 1 }, brut })
  const de = bordVise(c, e, suite.corps.x, suite.corps.y)
  const vers = bordVise(c, suite, e.corps.x, e.corps.y)
  ev.push({ type: 'rebondDeBalle', x0: de.x, y0: de.y, x1: vers.x, y1: vers.y, trait: o.trait === true })
}
/**
 * LA MINE COLLÉE (voir `Arme.ventouse`) : `o` vient de frapper `e` d'un critique — une mine se pose sur lui, un peu à
 * côté de son centre, du côté d'où venait le tir ; elle emporte l'élément du tir, rien d'autre (ni ventouse, ni éclats).
 */
function coller(c: ConfigVaisseau, m: Monde, o: Obus, e: Ennemi): void {
  const vt = o.ventouse
  if (vt === undefined || o.zone === undefined) return
  const cap = Math.atan2(o.vy, o.vx)
  const r = rayonDe(c, e) * 0.5
  const dx = -Math.cos(cap) * r
  const dy = -Math.sin(cap) * r
  m.obus.push({
    id: m.prochainId++,
    x: e.corps.x + dx,
    y: e.corps.y + dy,
    vx: 0,
    vy: 0,
    vie: vt.delai,
    vie0: vt.delai,
    degats: 0,
    guide: false,
    arme: o.arme,
    zone: { rayon: vt.rayon, degats: Math.max(1, Math.round(o.zone.degats * vt.part)) },
    collee: { cible: e.id, dx, dy },
    ...(o.brule === undefined ? {} : { brule: o.brule }),
    ...(o.gel === undefined ? {} : { gel: o.gel }),
    ...(o.electrocution === undefined ? {} : { electrocution: o.electrocution }),
  })
}
/** CE QU'UN COUP SANS OBUS FAIT EN PLUS (le rail, l'arc) : le feu, le gel, les éclats — voir les cartes spéciales. */
function effetsDuCoup(c: ConfigVaisseau, m: Monde, a: Arme, e: Ennemi, ev: Evenement[]): void {
  if (a.incendiaire !== undefined) enflammer(c, m, e, a.incendiaire)
  if (a.gel !== undefined) geler(c, m, e, a.gel.duree, a.gel.ralenti, ev, true)
  if (a.electrocution !== undefined) electrocuter(c, m, e, a.electrocution, ev, true)
  if (a.fragments !== undefined) fragmenter(m, e.corps.x, e.corps.y, a.fragments, e, elementDe(a))
}
/** Un ennemi touché par un tir qui enflamme (voir `Arme.incendiaire`) : il brûle, le plus fort l'emporte. */
function enflammer(c: ConfigVaisseau, m: Monde, e: Ennemi, b: { duree: number; dps: number }): void {
  if (e.asteroide !== undefined || sousSonBouclier(e)) return
  const brule = (e.bruleA ?? -1) > m.t
  e.dpsBrulure = brule ? Math.max(e.dpsBrulure ?? 0, brulureDEtat(c, b.dps)) : brulureDEtat(c, b.dps)
  e.bruleA = Math.max(e.bruleA ?? -1, m.t + dureeDEtat(c, b.duree))
  e.dureeBrulure = dureeDEtat(c, b.duree)
}
/** UNE MINE TÉLÉGUIDÉE GUETTE à tant de fois sa zone (voir `Arme.amorce`) : 84 pour la grenade de 28. */
export const VUE_DE_LA_MINE = 3
/** UNE MINE SE DÉCLENCHE plus près que son explosion (voir `Arme.amorce`) : un insecte dont le bord est à cette part de sa zone. */
export const DETECTION_DE_LA_MINE = 0.5
/** L'élément d'une arme, tel qu'un tir le porte (voir `fragmenter`). */
const elementDe = (a: Arme): Pick<Obus, 'gel' | 'brule' | 'electrocution'> => ({ ...(a.gel === undefined ? {} : { gel: a.gel }), ...(a.incendiaire === undefined ? {} : { brule: a.incendiaire }), ...(a.electrocution === undefined ? {} : { electrocution: a.electrocution }) })
/**
 * LES ÉCLATS D'UNE EXPLOSION (voir `Arme.fragments`) : tout autour, des balles brûlantes qui traversent, une fois chacun —
 * AVEC L'ÉLÉMENT DU TIR (`el` ; Keko, 24/11 : « quand on applique un élément, il s'applique à toutes les variations de
 * cette arme » : les éclats des grenades givrées givrent).
 */
function fragmenter(m: Monde, x: number, y: number, f: { nombre: number; degats: number; vitesse: number; vie: number }, touche: Ennemi | null, el: Pick<Obus, 'gel' | 'brule' | 'electrocution'> = {}): void {
  const deja = touche === null ? [] : [touche.id]
  const a0 = tire(m.graine, m.prochainId, 71) * Math.PI * 2
  for (let k = 0; k < f.nombre; k++) {
    const an = a0 + (k / f.nombre) * Math.PI * 2
    m.obus.push({ id: m.prochainId++, x, y, vx: Math.cos(an) * f.vitesse, vy: Math.sin(an) * f.vitesse, vie: f.vie, degats: f.degats, guide: false, arme: 'mitraille', perce: deja, ...el })
  }
}
/**
 * L'ÉLÉMENT D'UN TIR GAGNE TOUTE SA ZONE : le feu, le gel, l'électrocution qu'il porte, sur tout ce qui est dans `rayon`
 * autour de (x, y). (Keko, 24/11 : « quand on applique un élément, il s'applique à toutes les variations de cette arme ;
 * la réplique ou la fragmentation de l'obus doit infliger brûlure si on a Incendiaires ».)
 */
function elementsDansLaZone(c: ConfigVaisseau, m: Monde, o: Obus, x: number, y: number, rayon: number, ev: Evenement[]): void {
  if (o.gel === undefined && o.brule === undefined && o.electrocution === undefined) return
  for (const e of m.ennemis) {
    if (Math.hypot(e.corps.x - x, e.corps.y - y) > rayon + rayonDe(c, e)) continue
    if (o.gel !== undefined) geler(c, m, e, o.gel.duree, o.gel.ralenti, ev, true)
    if (o.brule !== undefined) enflammer(c, m, e, o.brule)
    if (o.electrocution !== undefined) electrocuter(c, m, e, o.electrocution, ev, true)
  }
}
/**
 * LA RÉPLIQUE (voir `Arme.replique`) : chaque insecte qu'une explosion a frappé d'un critique explose autour de lui —
 * avec l'élément du tir ; ces petites explosions ne relancent rien.
 */
// (… PUIS UN MINI-OBUS QUI REBONDIT — Keko, 30/11 : d'abord une petite explosion autour de lui, retardée après l'explosion
// principale ; « à la place de faire exploser les ennemis victimes de coups critiques, chaque ennemi victime d'un coup
// critique relance un mini-obus en visant un ennemi aléatoire autour ; comme si le premier obus avait rebondi » ; puis « on
// ne voit pas le mini-mortier partir de la cible, monter en l'air et s'écraser ; il faudrait vraiment voir le premier
// arriver, exploser, et à l'endroit du coup critique, un deuxième petit mortier qui fait une cloche plus petite » : il part
// `REPLIQUE_APRES` s après l'explosion — qu'elle soit retombée —, de l'insecte s'il vit, sinon de là où il est tombé
// (`repliqueLancee` : la page montre son départ), vole `REPLIQUE_VOL` s en cloche vers un autre insecte au hasard à
// `REPLIQUE_PORTEE` (là où il sera ; sinon un point au hasard à côté) ; sa zone `rayon`, `part` des dégâts, l'élément du
// tir ; il ne relance rien — ni réplique, ni grappe, ni onde. Voir `Monde.repliques`, `lancerLesRepliques`)
export const REPLIQUE_APRES = 0.4
export const REPLIQUE_VOL = 0.7
export const REPLIQUE_PORTEE = 70
function repliquer(m: Monde, o: Obus, critiques: Ennemi[]): void {
  if (o.replique === undefined || o.zone === undefined) return
  for (const e of critiques) (m.repliques ??= []).push({ a: m.t + REPLIQUE_APRES, x: e.corps.x, y: e.corps.y, id: e.id, o })
}
/** LES MINI-OBUS DE LA RÉPLIQUE partent à leur heure (voir `repliquer`). */
function lancerLesRepliques(c: ConfigVaisseau, m: Monde, ev: Evenement[]): void {
  const Q = m.repliques
  if (Q === undefined || Q.length === 0) return
  for (let i = Q.length - 1; i >= 0; i--) {
    const rq = Q[i]
    if (m.t < rq.a) continue
    Q.splice(i, 1)
    const o = rq.o
    const rp = o.replique
    if (rp === undefined || o.zone === undefined) continue
    const e = m.ennemis.find((x) => x.id === rq.id)
    const x0 = e?.corps.x ?? rq.x
    const y0 = e?.corps.y ?? rq.y
    const voisins = m.ennemis.filter((f) => f !== e && f.pv > 0 && f.asteroide === undefined && Math.hypot(f.corps.x - x0, f.corps.y - y0) <= REPLIQUE_PORTEE + rayonDe(c, f))
    const id = m.prochainId++
    let tx: number
    let ty: number
    if (voisins.length > 0) {
      const f = voisins[Math.floor(tire(m.graine, id, 91) * voisins.length)]
      ;(tx = f.corps.x + f.corps.vx * REPLIQUE_VOL), (ty = f.corps.y + f.corps.vy * REPLIQUE_VOL)
    } else {
      const an = tire(m.graine, id, 92) * Math.PI * 2
      const d = 20 + 30 * tire(m.graine, id, 93)
      ;(tx = x0 + Math.cos(an) * d), (ty = y0 + Math.sin(an) * d)
    }
    const degats = Math.max(1, Math.round(o.zone.degats * rp.part))
    const mini: Obus = { ...o, id, x: x0, y: y0, vx: (tx - x0) / REPLIQUE_VOL, vy: (ty - y0) / REPLIQUE_VOL, vie: REPLIQUE_VOL, vie0: REPLIQUE_VOL, cloche: true, degats, zone: { rayon: rp.rayon, degats }, taille: 0.75 }
    delete mini.replique
    delete mini.grappe
    delete mini.onde
    delete mini.chapelet
    delete mini.verrou
    delete mini.fragments
    delete mini.triangule
    m.obus.push(mini)
    ev.push({ type: 'repliqueLancee', x: x0, y: y0 })
  }
}
/** (combien d'insectes dans sa zone pour que la Triangulation soit « effective » et se montre — voir `Obus.triangule`) */
export const GROUPE_TRIANGULE = 3
/**
 * LE PLUS GROS GROUPE (voir `Arme.triangulation`) : parmi `candidats`, celui qui a le plus d'insectes à `rayon` autour de
 * lui (le plus proche de (x, y), à égalité) ; rend le centre de son groupe, à sa vitesse moyenne, comme une cible sans id.
 */
function lePlusGrosGroupe(c: ConfigVaisseau, m: Monde, candidats: Ennemi[], rayon: number, x: number, y: number): Ennemi | null {
  const insectes = m.ennemis.filter((e) => e.asteroide === undefined)
  let meilleur: Ennemi[] = []
  let dm = Infinity
  for (const e of candidats) {
    const groupe = insectes.filter((g) => Math.hypot(g.corps.x - e.corps.x, g.corps.y - e.corps.y) <= rayon + rayonDe(c, g))
    const d = Math.hypot(e.corps.x - x, e.corps.y - y)
    if (groupe.length > meilleur.length || (groupe.length === meilleur.length && d < dm)) (meilleur = groupe), (dm = d)
  }
  if (meilleur.length === 0) return null
  const n = meilleur.length
  const moy = (f: (e: Ennemi) => number): number => meilleur.reduce((s, e) => s + f(e), 0) / n
  return { id: -1, corps: { ...meilleur[0].corps, x: moy((e) => e.corps.x), y: moy((e) => e.corps.y), vx: moy((e) => e.corps.vx), vy: moy((e) => e.corps.vy) } } as Ennemi
}
/** La profondeur du Souffle en couronne du Silo, en part de la longueur de son cône (voir `souffler`). */
export const SOUFFLE_DU_SILO = 0.5
/**
 * LE SOUFFLE (voir `Arme.souffle`) : `o` vient d'exploser en (x, y) — sa déflagration part dans le sens de sa course et
 * frappe ce qu'elle couvre, `touche` excepté ; ce qui est collé à l'impact (à son propre rayon) est dedans quel que soit
 * l'angle.
 */
function souffler(c: ConfigVaisseau, m: Monde, o: Obus, x: number, y: number, touche: Ennemi | null, ev: Evenement[]): void {
  const so = o.souffle
  // (AU SILO, UNE COURONNE — Keko, 10/12 : « transformer son souffle en une zone à 360 plutôt qu'un cône, qui va un peu
  // moins loin, mais qui fait le tour » : le missile tombe du ciel, il n'a pas de sens de course ; tout autour, sur
  // `SOUFFLE_DU_SILO` de la longueur du cône)
  const autour = o.silo?.leger === true
  if (so === undefined || o.zone === undefined || (!autour && Math.hypot(o.vx, o.vy) < 1e-6)) return
  const cap = autour ? 0 : Math.atan2(o.vy, o.vx)
  const longueur = o.zone.rayon * so.allonge * (autour ? SOUFFLE_DU_SILO : 1)
  const ouverture = autour ? Math.PI : so.ouverture
  ev.push({ type: 'souffle', x, y, cap, longueur, ouverture, arme: o.arme })
  const a = c.armes.find((z) => z.id === o.arme)
  const degats = Math.max(1, Math.round(o.zone.degats * so.part))
  for (const e of [...m.ennemis]) {
    // (… SAUF UN GRAND — Keko, 26/11 : « si je tire sur un énorme boss ou un ennemi important, qu'il soit touché à la fois
    // par l'explosion et par le souffle » : un mini-boss, un boss déborde dans le cône, il prend les deux)
    if (e === touche && e.grand !== true) continue
    const dx = e.corps.x - x
    const dy = e.corps.y - y
    const d = Math.hypot(dx, dy)
    const r = rayonDe(c, e)
    if (d > longueur + r) continue
    let ecart = Math.abs(Math.atan2(dy, dx) - cap) % (Math.PI * 2)
    if (ecart > Math.PI) ecart = Math.PI * 2 - ecart
    // (le bord de l'insecte compte : un gros dépasse dans le cône même si son centre est à côté)
    if (d > r && ecart > ouverture + Math.asin(Math.min(1, r / d))) continue
    if (o.gel !== undefined) geler(c, m, e, o.gel.duree, o.gel.ralenti, ev, true)
    if (o.brule !== undefined) enflammer(c, m, e, o.brule)
    if (o.electrocution !== undefined) electrocuter(c, m, e, o.electrocution, ev, true)
    if (a?.corrosif !== undefined) ronger(c, m, e, { ...a.corrosif, dps: 0 }, ev)
    const critique = critiqueTire(c, m, a, e)
    blesser(m, e, degats * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
    ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
}
/** Une explosion de zone ; elle rend les insectes qu'elle a frappés d'un coup critique (voir `Arme.replique`). */
function exploser(c: ConfigVaisseau, m: Monde, x: number, y: number, zone: { rayon: number; degats: number; coeur?: { rayon: number; facteur: number } }, touche: Ennemi | null, ev: Evenement[], arme?: string, detonation = false): Ennemi[] {
  // (une détonation sur coup critique a son événement à elle — voir `Arme.detonation`)
  ev.push(detonation ? { type: 'detonation', x, y, rayon: zone.rayon, ...(arme === undefined ? {} : { arme }) } : { type: 'explosionDeZone', x, y, rayon: zone.rayon, ...(arme === undefined ? {} : { arme }), ...(zone.coeur === undefined ? {} : { coeur: zone.coeur.rayon }) })
  const a = c.armes.find((x) => x.id === arme)
  const critiques: Ennemi[] = []
  for (const e of [...m.ennemis]) {
    if (e === touche || Math.hypot(e.corps.x - x, e.corps.y - y) > zone.rayon + rayonDe(c, e)) continue
    // (L'ARME QUI RONGE RONGE AUSSI PAR SES EXPLOSIONS — Keko, 23/11 : « toutes les variations du laser appliquent corrosion
    // si on a la variation Corrosion » : l'onde de l'Impulsion, à chaque impact et à chaque rebond, la Détonation)
    if (a?.corrosif !== undefined) ronger(c, m, e, { ...a.corrosif, dps: 0 }, ev)
    const critique = critiqueTire(c, m, a, e)
    if (critique) critiques.push(e)
    // (L'ÉPICENTRE : au cœur, `facteur` fois — voir `Arme.epicentre`)
    const coeur = zone.coeur !== undefined && Math.hypot(e.corps.x - x, e.corps.y - y) <= zone.coeur.rayon + rayonDe(c, e) ? zone.coeur.facteur : 1
    blesser(m, e, zone.degats * coeur * (critique ? facteurSur(c, m, a, e) : 1), a?.id)
    ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
    if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
  }
  return critiques
}

/** LA PLACE D'UN DRONE au repos, à l'instant du monde : sur son orbite autour du vaisseau — ou à sa place dans la formation. */
export function placeDuDrone(m: Monde, arme: Arme): Vecteur {
  const o = arme.orbite
  if (o === undefined) return { x: m.vaisseau.x, y: m.vaisseau.y }
  if (o.formation !== undefined) {
    const v = m.vaisseau
    const f = o.formation
    return { x: v.x + Math.cos(v.cap) * f.x - Math.sin(v.cap) * f.y, y: v.y + Math.sin(v.cap) * f.x + Math.cos(v.cap) * f.y }
  }
  const a = o.phase + o.vitesse * m.t
  return { x: m.vaisseau.x + Math.cos(a) * o.rayon, y: m.vaisseau.y + Math.sin(a) * o.rayon }
}

/**
 * LES DRONES (voir `Arme.orbite`) : chacun choisit sa cible — le verrouillé s'il est à la laisse, sinon il garde la
 * sienne, sinon le plus proche de lui qu'aucun autre drone n'attaque (le plus proche tout court, s'ils sont tous
 * pris) —, vole vers elle et lui tourne autour, tire de là ; sans cible, il rejoint sa place sur l'orbite, en suivant
 * le vaisseau. *Chiffres de moi, à rejuger.*
 */
/** La charge d'une tourelle en fin de vie (les Propulseurs et l'Autodestruction), au plus. */
const CHARGE_DE_TOURELLE = 3
function menerLesTourelles(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const v = m.vaisseau
  // les vieilles s'éteignent — AVEC LES PROPULSEURS ET L'AUTODESTRUCTION, elles chargent d'abord (voir plus bas)
  m.tourelles = m.tourelles.filter((tu) => {
    const po = c.armes[tu.arme]?.pose
    if (po !== undefined && m.t - tu.nee < po.duree) return true
    if (po?.propulseurs !== undefined && po.autodestruction !== undefined && tu.deployee && m.phase === 'vol' && (tu.charge === undefined || m.t - tu.charge < CHARGE_DE_TOURELLE)) {
      tu.charge ??= m.t
      return true
    }
    ev.push({ type: 'tourelleFinie', x: tu.x, y: tu.y })
    autodetruire(c, m, tu, ev)
    return false
  })
  c.armes.forEach((a, i) => {
    const po = a.pose
    if (po === undefined) return
    // LE LANCER (Keko, 15/11 : « à la place de poser la tourelle sur lui, il la lance à très courte portée — un petit
    // objet qui se déploie en tourelle ; ça éviterait que, s'il est immobile, rien ne se passe ; il cible une zone qui
    // n'a pas déjà une tourelle ») : à l'heure, en vol, il cherche autour de lui, à `jet`, une PLACE LIBRE — à `ecart`
    // au moins de toute tourelle, en vol comprise — : la plus proche de l'insecte le plus proche, s'il y en a un pas
    // trop loin ; sinon celle qui est devant lui. Aucune place : il ne lance rien.
    if (m.phase !== 'vol' || m.t < (m.armesA[i] ?? 0)) return
    const libres: Vecteur[] = []
    for (let k = 0; k < 12; k++) {
      const an = v.cap + (k * Math.PI) / 6
      const pl = { x: v.x + Math.cos(an) * po.jet, y: v.y + Math.sin(an) * po.jet }
      if (m.tourelles.every((tu) => Math.hypot(tu.x - pl.x, tu.y - pl.y) >= po.ecart)) libres.push(pl)
    }
    if (libres.length > 0) {
      let proche: Ennemi | undefined
      let dp = 150
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && d < dp) (dp = d), (proche = e)
      }
      const ou = proche === undefined ? libres[0] : libres.reduce((b, pl) => (Math.hypot(pl.x - proche!.corps.x, pl.y - proche!.corps.y) < Math.hypot(b.x - proche!.corps.x, b.y - proche!.corps.y) ? pl : b))
      m.armesA[i] = m.t + po.tous
      // (la capsule part du lance-tourelles, sur le dos, s'il y en a un : `bouche`)
      const b = boucheDansLeMonde(v, a)
      // (LE BASTION : une sur `chaque` est un canon lourd — la première comprise)
      const n = ((m.tourellesLancees ??= {})[i] = (m.tourellesLancees[i] ?? 0) + 1)
      const lourde = po.bastion !== undefined && (n - 1) % po.bastion.chaque === 0
      m.tourelles.push({ id: m.prochainId++, x: ou.x, y: ou.y, nee: m.t + po.vol, cap: v.cap, tirA: m.t + po.vol + 0.4, arme: i, x0: b.x, y0: b.y, lancee: m.t, deployee: false, ...(lourde ? { lourde: true } : {}) })
      ev.push({ type: 'tourelleLancee', x: b.x, y: b.y })
      const miennes = m.tourelles.filter((tu) => tu.arme === i)
      if (po.max !== undefined && miennes.length > po.max) {
        const vieille = miennes[0]
        m.tourelles = m.tourelles.filter((tu) => tu !== vieille)
        ev.push({ type: 'tourelleFinie', x: vieille.x, y: vieille.y })
        autodetruire(c, m, vieille, ev)
      }
    }
  })
  // LE DÉPLOIEMENT : une tourelle qui a fini son vol se pose
  for (const tu of m.tourelles)
    if (!tu.deployee && m.t >= tu.nee) {
      tu.deployee = true
      ev.push({ type: 'tourellePosee', x: tu.x, y: tu.y })
    }
  // LES PROPULSEURS : sans ennemi à sa portée, elle file vers l'insecte le plus proche ; EN FIN DE VIE, avec
  // l'Autodestruction, elle le charge, trois fois plus vite, et explose à son contact — personne à sa vue : là où elle est
  // (voir `Arme.pose.propulseurs`)
  for (const tu of [...m.tourelles]) {
    const a = c.armes[tu.arme]
    const ch = a?.pose?.propulseurs
    if (a === undefined || ch === undefined || !tu.deployee || m.phase !== 'vol') continue
    const kamikaze = tu.charge !== undefined
    let proie: Ennemi | undefined
    let dp = ch.vue
    let aPortee = false
    for (const e of m.ennemis) {
      if (e.asteroide !== undefined || !choisissable(m, e)) continue
      const d = Math.hypot(e.corps.x - tu.x, e.corps.y - tu.y)
      if (d <= a.portee) aPortee = true
      if (d < dp) (dp = d), (proie = e)
    }
    if (kamikaze && proie === undefined) tu.charge = -Infinity
    if (proie === undefined || (aPortee && !kamikaze)) continue
    if (kamikaze && dp <= rayonDe(c, proie) + 4) {
      m.tourelles = m.tourelles.filter((x) => x !== tu)
      ev.push({ type: 'tourelleFinie', x: tu.x, y: tu.y })
      autodetruire(c, m, tu, ev)
      continue
    }
    const route = Math.atan2(proie.corps.y - tu.y, proie.corps.x - tu.x)
    const vit = ch.vitesse * (kamikaze ? 3 : 1)
    tu.x += Math.cos(route) * vit * dt
    tu.y += Math.sin(route) * vit * dt
    ;(tu.route = route), (tu.roule = m.t)
  }
  // LE TIR : chacune pivote vers sa cible et tire, alignée
  for (const tu of m.tourelles) {
    const a = c.armes[tu.arme]
    if (a === undefined || a.pose === undefined || !tu.deployee) continue
    const aPortee = (e: Ennemi): boolean => Math.hypot(e.corps.x - tu.x, e.corps.y - tu.y) <= a.portee
    let cible: Ennemi | undefined
    const ve = ennemiVerrouille(m)
    if (ve !== null && aPortee(ve)) cible = ve
    else if (tu.lourde === true) {
      // (LE CANON LOURD vise le plus résistant : boss, mini-boss, cuirassier… ; à rang égal, le plus de vie — voir
      // `Arme.pose.bastion`)
      for (const e of m.ennemis)
        if (choisissable(m, e) && aPortee(e) && (cible === undefined || rangDeChasse(e) > rangDeChasse(cible) || (rangDeChasse(e) === rangDeChasse(cible) && e.pv > cible.pv))) cible = e
    } else {
      let dc = Infinity
      for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - tu.x, e.corps.y - tu.y)
        if (choisissable(m, e) && d <= a.portee && d < dc) (dc = d), (cible = e)
      }
    }
    if (cible === undefined) continue
    const dist = Math.hypot(cible.corps.x - tu.x, cible.corps.y - tu.y)
    const temps = dist / a.vitesse
    const voulu = Math.atan2(cible.corps.y + cible.corps.vy * temps - tu.y, cible.corps.x + cible.corps.vx * temps - tu.x)
    const ecart = ecartDAngle(tu.cap, voulu)
    tu.cap += Math.sign(ecart) * Math.min(Math.abs(ecart), a.pose.pivot * dt)
    if (m.t < tu.tirA || Math.abs(ecartDAngle(tu.cap, voulu)) > 0.25) continue
    const bs = tu.lourde === true ? a.pose.bastion : undefined
    tu.tirA = m.t + a.cadence * (bs?.lenteur ?? 1)
    const angle = tu.cap + (tire(m.graine, m.prochainId, 11) - 0.5) * 2 * a.dispersion
    const x0 = tu.x + Math.cos(tu.cap) * 4
    const y0 = tu.y + Math.sin(tu.cap) * 4
    // (LA FUSILLADE : à l'heure, ce tir est une salve en éventail — chaque balle son critique ; voir `Arme.pose.barrage`)
    const br = a.pose.barrage
    const salve = br !== undefined && m.t >= (tu.salveA ?? tu.nee)
    if (salve) tu.salveA = m.t + br.tous
    const n = salve ? br.nombre : 1
    for (let q = 0; q < n; q++) {
      const an = n === 1 ? angle : tu.cap + (q / (n - 1) - 0.5) * br!.ouverture
      const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, a))
      m.obus.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(an) * a.vitesse, vy: Math.sin(an) * a.vitesse, vie: a.vie, guide: false, arme: a.id, critique, ...tirDeTourelle(c, a, tu, critique) })
    }
    ev.push({ type: 'obus', x: x0, y: y0, arme: a.id })
  }
}
/**
 * CE QU'EMPORTE LA BALLE D'UNE TOURELLE : ses dégâts — le canon lourd plus fort, voir `Arme.pose.bastion` — et ce que les
 * cartes donnent au tir (l'électrocution de la Dynamo, l'explosion du Shrapnel — voir `effetsDuTir`).
 */
function tirDeTourelle(c: ConfigVaisseau, a: Arme, tu: Tourelle, critique: boolean): Partial<Obus> & { degats: number } {
  const fort = tu.lourde === true ? (a.pose?.bastion?.facteur ?? 1) : 1
  const brut = a.degats * fort
  const fx = effetsDuTir(a)
  const ample = fort > 1 ? (a.pose?.bastion?.ampleur ?? 1) : 1
  return { ...fx, ...(fx.zone === undefined ? {} : { zone: { ...fx.zone, rayon: fx.zone.rayon * ample, degats: fx.zone.degats * fort } }), degats: brut * (critique ? facteurDeCritique(c, a) : 1), brut, tourelle: tu.id, ...(fort > 1 ? { taille: 2 } : {}) }
}
/** L'AUTODESTRUCTION D'UNE TOURELLE (voir `Arme.pose.autodestruction`) : elle explose là où elle est, son canon lourd plus fort. */
function autodetruire(c: ConfigVaisseau, m: Monde, tu: Tourelle, ev: Evenement[]): void {
  const a = c.armes[tu.arme]
  const ad = a?.pose?.autodestruction
  if (a === undefined || ad === undefined || !tu.deployee || m.phase !== 'vol') return
  const fort = tu.lourde === true ? (a.pose!.bastion?.facteur ?? 1) : 1
  const ample = tu.lourde === true ? (a.pose!.bastion?.ampleur ?? 1) : 1
  exploser(c, m, tu.x, tu.y, { rayon: ad.rayon * ample, degats: a.degats * ad.part * fort }, null, ev, a.id)
}
/**
 * LA COORDINATION (voir `Arme.pose.coordination`) : la balle `o` d'une tourelle vient de frapper `e` d'un critique — toutes
 * les AUTRES tourelles de la même arme qui l'ont à leur portée se tournent vers lui et lui tirent une balle, accrochée à
 * lui, avec ce que le tir emporte ; ces balles-là n'en relancent pas.
 */
function coordonner(c: ConfigVaisseau, m: Monde, o: Obus, e: Ennemi, ev: Evenement[]): void {
  if (o.tourelle === undefined || o.coordonne === true || e.pv <= 0) return
  const i = c.armes.findIndex((x) => x.id === o.arme)
  const a = c.armes[i]
  const part = a?.pose?.coordination?.part
  if (part === undefined) return
  const de: Vecteur[] = []
  for (const tu of m.tourelles) {
    if (tu.arme !== i || tu.id === o.tourelle || !tu.deployee || Math.hypot(e.corps.x - tu.x, e.corps.y - tu.y) > a.portee) continue
    const cap = Math.atan2(e.corps.y - tu.y, e.corps.x - tu.x)
    tu.cap = cap
    const critique = critiqueTire(c, m, a, e)
    const x0 = tu.x + Math.cos(cap) * 4
    const y0 = tu.y + Math.sin(cap) * 4
    // (… à `part` de ses dégâts, sa zone comprise)
    const tir = tirDeTourelle(c, a, tu, critique)
    m.obus.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(cap) * a.vitesse, vy: Math.sin(cap) * a.vitesse, vie: 2, guide: false, arme: a.id, critique, ...tir, degats: tir.degats * part, ...(tir.brut === undefined ? {} : { brut: tir.brut * part }), ...(tir.zone === undefined ? {} : { zone: { ...tir.zone, degats: tir.zone.degats * part } }), verrou: e.id, coordonne: true })
    de.push({ x: tu.x, y: tu.y })
  }
  if (de.length > 0) ev.push({ type: 'coordination', x: e.corps.x, y: e.corps.y, de })
}

/** UNE CIBLE QU'UNE ARME PEUT CHOISIR : tout, sauf une roche masquée (voir `rochesMasquees`) — qu'elle blesse pourtant si elle passe dessus. */
// (… UN SEGMENT PROTÉGÉ DU LÉVIATHAN, SEULEMENT VERROUILLÉ — Keko, 01/12 : voir `verrouiller`)
// (… ET UN PROTÉGÉ, comme les autres — Keko, 04/12 : voir `vieDesProteges`)

const choisissable = (m: Monde, e: Ennemi): boolean => m.masquees === undefined || !m.masquees.has(e.id)

/** LE RANG D'UNE PROIE pour les chasseurs (voir `orbite.chasse`) : boss, mini-boss, cuirassier, cornu, moucheron, roche. */
export function rangDeChasse(e: Ennemi): number {
  if (e.asteroide !== undefined) return 0
  if (e.boss === true) return 5
  if (e.grand === true) return 4
  return e.sorte === 'cuirassier' ? 3 : e.sorte === 'cornu' ? 2 : 1
}

/** OÙ EN EST L'EMBALLEMENT D'UNE ARME, de 0 à 1 (voir `Arme.emballement`) : la part de sa montée ; arrêtée plus de `repit`, 0. */
export function emballementDe(a: Arme, m: Monde, t = m.t): number {
  const em = a.emballement
  const tc = m.emballements[a.id]
  if (em === undefined || tc === undefined || t - tc.dernier > em.repit) return 0
  return Math.min(1, Math.max(0, (t - tc.depuis) / em.duree))
}

/** LA CHAUFFE D'UN DRONE, de 0 à 1 : où en est la montée de sa cadence sur la cible qu'il garde (voir `Arme.montee`). */
export function chauffeDuDrone(a: Arme, d: Drone, t: number): number {
  if (a.montee === undefined || d.tenue === undefined) return 0
  return Math.min(1, Math.max(0, (t - d.tenue.depuis) / a.montee.duree))
}

function menerLesDrones(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const armes = c.armes.map((a, i) => ({ a, i })).filter((x) => x.a.orbite !== undefined)
  if (armes.length === 0) {
    m.drones = []
    return
  }
  if (m.drones.length !== armes.length)
    m.drones = armes.map(({ a }) => {
      const h = placeDuDrone(m, a)
      return { x: h.x, y: h.y, vx: m.vaisseau.vx, vy: m.vaisseau.vy, cible: null }
    })
  const v = m.vaisseau
  // LA PROIE DES CHASSEURS (voir `orbite.chasse`), choisie une fois pour tous : le plus fort à la laisse ; à rang égal, celle
  // qu'ils chassaient déjà, sinon la plus proche du vaisseau (le verrouillé passe avant, drone par drone)
  let proie: Ennemi | undefined
  const chasseur = armes.findIndex((x) => x.a.orbite!.chasse === true)
  if (chasseur >= 0) {
    const laisse = armes[chasseur].a.orbite!.laisse ?? 120
    const avant = m.drones[chasseur].cible
    let rp = -1
    let dp = Infinity
    for (const e of m.ennemis) {
      const dist = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
      if (dist > laisse || !choisissable(m, e)) continue
      const r = rangDeChasse(e)
      if (r > rp || (r === rp && proie?.id !== avant && (e.id === avant || dist < dp))) (proie = e), (rp = r), (dp = dist)
    }
  }
  armes.forEach(({ a, i }, k) => {
    const d = m.drones[k]
    const o = a.orbite!
    const laisse = o.laisse ?? 120
    // (un ailier ne choisit qu'à sa portée de tir, mesurée de lui — voir `orbite.ailier`)
    const aLaLaisse = (e: Ennemi): boolean => (o.ailier === true ? Math.hypot(e.corps.x - d.x, e.corps.y - d.y) <= a.portee : Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= laisse)
    let cible: Ennemi | undefined = d.cible === null ? undefined : m.ennemis.find((e) => e.id === d.cible && aLaLaisse(e))
    const ve = ennemiVerrouille(m)
    // (EN CHASSE, LE VERROUILLÉ À TOUTE DISTANCE — Keko, 25/11 : « même si on s'en va très loin, les chasseurs ne la
    // lâchent jamais » ; sinon, la proie de l'escadrille, la même pour tous — voir `orbite.chasse`)
    if (ve !== null && (o.chasse === true || aLaLaisse(ve))) cible = ve
    else if (o.chasse === true) cible = proie
    if (cible === undefined) {
      const prises = new Set(m.drones.filter((x, j) => j !== k && x.cible !== null).map((x) => x.cible))
      let libre: Ennemi | undefined
      let proche: Ennemi | undefined
      let dl = Infinity
      let dp = Infinity
      for (const e of m.ennemis) {
        if (!choisissable(m, e) || !aLaLaisse(e)) continue
        const dist = Math.hypot(e.corps.x - d.x, e.corps.y - d.y)
        if (dist < dp) (dp = dist), (proche = e)
        if (!prises.has(e.id) && dist < dl) (dl = dist), (libre = e)
      }
      cible = libre ?? proche
    }
    d.cible = cible === undefined ? null : cible.id
    // (LA CIBLE QU'IL GARDE, depuis quand — voir `Arme.montee` : une autre, et sa cadence retombe)
    if (a.montee === undefined || cible === undefined) d.tenue = undefined
    else if (d.tenue?.cible !== cible.id) d.tenue = { cible: cible.id, depuis: m.t }
    // où il vole : autour de sa cible, ou à sa place (qu'il rejoint en suivant le vaisseau)
    let px: number
    let py: number
    if (cible !== undefined && o.ailier !== true) {
      const an = m.t * (o.tour ?? 3) + (k * 2 * Math.PI) / armes.length
      px = cible.corps.x + Math.cos(an) * (o.autour ?? 13)
      py = cible.corps.y + Math.sin(an) * (o.autour ?? 13)
    } else {
      const h = placeDuDrone(m, a)
      px = h.x
      py = h.y
    }
    const dx = px - d.x
    const dy = py - d.y
    const l = Math.hypot(dx, dy) || 1
    const vit = Math.min(o.vol ?? 170, l * 6)
    const suit = cible === undefined || o.ailier === true
    const wx = (dx / l) * vit + (suit ? v.vx : 0)
    const wy = (dy / l) * vit + (suit ? v.vy : 0)
    const kb = Math.min(1, dt * (o.braquage ?? 7))
    d.vx += (wx - d.vx) * kb
    d.vy += (wy - d.vy) * kb
    d.x += d.vx * dt
    d.y += d.vy * dt
    // (SON NEZ — Keko, 23/11 : « que l'escorte fasse face aux ennemis sur lesquels elle tire » : vers sa cible ; sans
    // cible, rendu à sa place, celui du vaisseau ; en route, sa course ; il y tourne à 12 rad/s au plus)
    {
      const vd = Math.hypot(d.vx - v.vx, d.vy - v.vy)
      const voulu = cible !== undefined ? Math.atan2(cible.corps.y - d.y, cible.corps.x - d.x) : l < 8 || vd < 20 ? v.cap : Math.atan2(d.vy, d.vx)
      const cap = d.cap ?? voulu
      const ec = ecartDAngle(cap, voulu)
      d.cap = cap + Math.sign(ec) * Math.min(Math.abs(ec), 12 * dt)
    }
    // il tire, sa cible à portée
    if (cible === undefined || m.t < (m.armesA[i] ?? 0)) return
    const dist = Math.hypot(cible.corps.x - d.x, cible.corps.y - d.y)
    if (dist > a.portee) return
    // (sa cadence monte sur la cible qu'il garde — voir `Arme.montee`)
    m.armesA[i] = m.t + a.cadence / (a.montee === undefined ? 1 : 1 + (a.montee.max - 1) * chauffeDuDrone(a, d, m.t))
    // (UN DRONE ÉLECTRIQUE frappe d'un arc, à l'instant)
    if (a.eclair === true) {
      const critique = critiqueTire(c, m, a, cible)
      if (a.electrocution !== undefined) electrocuter(c, m, cible, a.electrocution, ev, true)
      blesser(m, cible, a.degats * (critique ? facteurSur(c, m, a, cible) : 1), a?.id)
      ev.push({ type: 'arc', x0: d.x, y0: d.y, x1: cible.corps.x, y1: cible.corps.y, drone: k, id: cible.id })
      ev.push({ type: 'ennemiTouche', id: cible.id, x: cible.corps.x, y: cible.corps.y, critique })
      if (cible.pv <= 0) abattreLEnnemi(c, m, cible, ev)
      return
    }
    const temps = dist / a.vitesse
    const vise = Math.atan2(cible.corps.y + cible.corps.vy * temps - d.y, cible.corps.x + cible.corps.vx * temps - d.x)
    const angle = vise + (tire(m.graine, m.prochainId, 11) - 0.5) * 2 * a.dispersion
    const critique = chanceDeCritique(c, a) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, a))
    // (UN PETIT MISSILE au lieu de la balle — voir `Arme.missiles` : guidé, il explose, sans traverser ni rebondir)
    const mi = a.missiles
    if (mi !== undefined) {
      const ef = effetsDuTir(a)
      delete ef.perce
      delete ef.rebonds
      m.obus.push({ id: m.prochainId++, x: d.x, y: d.y, vx: Math.cos(vise) * mi.vitesse, vy: Math.sin(vise) * mi.vitesse, vie: mi.vie, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: true, arme: a.id, critique, ...ef, zone: { rayon: mi.rayon, degats: a.degats }, missile: true })
      ev.push({ type: 'obus', x: d.x, y: d.y, arme: 'minimissile' })
      return
    }
    m.obus.push({ id: m.prochainId++, x: d.x, y: d.y, vx: Math.cos(angle) * a.vitesse, vy: Math.sin(angle) * a.vitesse, vie: a.vie, degats: a.degats * (critique ? facteurDeCritique(c, a) : 1), guide: a.guide, arme: a.id, critique, ...effetsDuTir(a) })
    ev.push({ type: 'obus', x: d.x, y: d.y, arme: a.id })
  })
}

/**
 * LES SOINS DES GARDIENS (voir `invasion.gardien`), à chaque pas : tout allié à la portée d'un gardien — pas un grand, une
 * roche, un nid, un segment ni un autre gardien — regagne `soin` de sa vie pleine (`pv0`) par seconde, jamais au-delà ; deux
 * gardiens sur lui, deux soins. `soignePar` dit, pour le dessin, qui l'a soigné à ce pas.
 */
export function soignerParLesGardiens(c: ConfigVaisseau, m: Monde, dt: number): void {
  const G = c.invasion.gardien
  for (const e of m.ennemis) e.soignePar = undefined
  for (const g of m.ennemis) {
    if (g.sorte !== 'gardien' || g.parti === true) continue
    for (const e of m.ennemis) {
      if (e === g || e.sorte === 'gardien' || e.sorte === 'nid' || e.asteroide !== undefined || e.segment !== undefined || e.grand === true || e.parti === true) continue
      if (Math.hypot(e.corps.x - g.corps.x, e.corps.y - g.corps.y) > G.rayon + rayonDe(c, e)) continue
      e.pv0 ??= e.pv
      if (e.pv >= e.pv0) continue
      e.pv = Math.min(e.pv0, e.pv + G.soin * e.pv0 * dt)
      e.soignePar = g.id
    }
  }
}
/** Verrouille l'ennemi `id` — ou le déverrouille, s'il l'était déjà. Un id qui n'est pas un ennemi ne change rien. */
export function verrouiller(m: Monde, id: number): void {
  // (… MÊME UN SEGMENT PROTÉGÉ DU LÉVIATHAN — Keko, 01/12 : « permettre de verrouiller n'importe quel segment et la tête,
  // même s'il n'est pas vulnérable ; il peut tirer dessus et il voit bien que le bouclier réagit » ; le 29/11, on ne
  // pouvait pas : sans bouclier, « ça induisait en erreur »)
  // (… LE LÉVIATHAN, UNE SEULE CIBLE — Keko, 14/12 : « si le joueur clique sur le boss pour le verrouiller, le verrouillage se
  // met toujours sur le segment vulnérable, comme si le boss n'était qu'une seule entité ; et quand une partie est détruite,
  // le verrou passe à l'autre segment » : un anneau touché, c'est l'anneau vulnérable qui est verrouillé — voir aussi
  // `abattreLEnnemi` ; une seconde tape sur le boss le déverrouille)
  const touche = m.ennemis.find((e) => e.id === id)
  const vise = touche?.segment !== undefined && touche.sorte === 'serpent' ? (anneauVulnerable(m) ?? touche) : touche
  if (vise === undefined) {
    if (m.verrou === id) m.verrou = null
    return
  }
  m.verrou = m.verrou === vise.id ? null : vise.id
}
/** L'ANNEAU VULNÉRABLE DU LÉVIATHAN : le dernier en vie (voir `menerLeSerpent`) ; null sans boss. */
export function anneauVulnerable(m: Monde): Ennemi | null {
  const se = m.serpent
  if (se === undefined) return null
  for (let k = se.ids.length - 1; k >= 0; k--) {
    const e = m.ennemis.find((x) => x.id === se.ids[k])
    if (e !== undefined) return e
  }
  return null
}

/**
 * LA PORTÉE DU VERROU : la plus longue des armes portées, CELLE DE LEURS VARIATIONS COMPRISE (Keko, 10/12 : la masse du
 * Bombardement tombe plus loin que le fléau ne frappe — le verrou restait gris alors qu'elle allait sur lui). Les coins
 * sont rouges en deçà. Une variation qui porte plus loin que son arme et prend le verrouillé l'ajoute ici.
 */
export function porteeDuVerrou(c: ConfigVaisseau): number {
  return Math.max(0, ...c.armes.map((a) => Math.max(a.portee, a.parLeHaut?.portee ?? 0, a.fleau?.chute?.vue ?? 0, a.balayage?.pilier?.portee ?? 0)))
}

/** L'ennemi verrouillé, s'il est encore là. */
export function ennemiVerrouille(m: Monde): Ennemi | null {
  return m.verrou === null ? null : (m.ennemis.find((e) => e.id === m.verrou) ?? null)
}

/**
 * Où est l'ennemi le plus proche du joueur, à `portee` au plus — ou null. (Le jeu du vortex y tourne son nez tout seul.)
 * L'ENNEMI VERROUILLÉ PASSE DEVANT, s'il est à `portee` ; plus loin, c'est le plus proche.
 * (… ET IL S'Y TIENT — Keko, 27/11 : « parfois le Kraken change d'orientation très vite (oscille), et les tentacules
 * tremblent bizarrement » : deux insectes à la même distance, de part et d'autre, se disputaient le nez d'une image à
 * l'autre. `garde` retient celui qu'on regarde : tant qu'il est à `portee`, un autre ne le remplace que s'il est NETTEMENT
 * plus près — à moins de `TENUE_DU_REGARD` fois sa distance.)
 */
export const TENUE_DU_REGARD = 0.75
export function ennemiLePlusProche(m: Monde, portee: number, garde?: { id: number | null }): Vecteur | null {
  const v = m.vaisseau
  const ve = ennemiVerrouille(m)
  if (ve !== null && Math.hypot(ve.corps.x - v.x, ve.corps.y - v.y) <= portee) {
    if (garde !== undefined) garde.id = ve.id
    return { x: ve.corps.x, y: ve.corps.y }
  }
  let cible: Ennemi | null = null
  let dc = portee
  for (const e of m.ennemis) {
    const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
    if (d <= dc) (dc = d), (cible = e)
  }
  if (garde !== undefined) {
    const tenu = garde.id === null ? undefined : m.ennemis.find((e) => e.id === garde.id)
    const dt = tenu === undefined ? Infinity : Math.hypot(tenu.corps.x - v.x, tenu.corps.y - v.y)
    if (tenu !== undefined && dt <= portee && dc >= dt * TENUE_DU_REGARD) cible = tenu
    garde.id = cible?.id ?? null
  }
  return cible === null ? null : { x: cible.corps.x, y: cible.corps.y }
}

/** Ce qu'il faut d'expérience pour passer du niveau `n` au suivant. */
/**
 * LA PÉPITE RAMASSÉE AU VORTEX : sa valeur en expérience (1, 3 ou 10 — voir `invasion.gemmes`) ; la barre pleine, un
 * niveau, autant de fois qu'il le faut. L'AIMANT (voir `invasion.aimant`) : toutes les pépites du monde sont aimantées.
 */
function gagnerLaPepite(c: ConfigVaisseau, m: Monde, p: Pepite, ev: Evenement[]): void {
  // (UNE PLAQUE : la dernière cassée revient — voir `recuperation`)
  // (… DEUX, DU SUPER BLINDAGE — voir `ConfigVaisseau.superPlaque`)
  if (p.plaque === true) {
    for (let n = p.superPlaque === true ? 2 : 1; n > 0; n--) {
      const k = m.plaques.lastIndexOf(false)
      if (k < 0) break
      m.plaques[k] = true
      ev.push({ type: 'plaqueReparee', k })
      // (… ET UN INSTANT INTOUCHABLE, avec Réactif — voir `ConfigVaisseau.intouchableALaPlaque`)
      // (… SOUS LA BULLE D'OR, pas en clignotant — Keko, 14/12 : « plutôt que l'animation de clignotement qui suit la prise de
      // dégâts, la petite bulle dorée qu'on a après avoir choisi une carte ; c'est plus clair » : `bulleJusque`)
      if (c.intouchableALaPlaque > 0) {
        m.intouchableJusque = Math.max(m.intouchableJusque, m.t + c.intouchableALaPlaque)
        m.bulleJusque = Math.max(m.bulleJusque ?? -100, m.t + c.intouchableALaPlaque)
      }
    }
    return
  }
  // (UN OBJET DE RACE — voir `ConfigVaisseau.adn`)
  if (p.objet !== undefined) {
    if (p.objet === 'adn') m.coque = Math.min(c.coque, m.coque + c.adn * regenerationParSeconde(c, m))
    else if (p.objet === 'cellule') m.bouclier = Math.min(c.bouclier.points, m.bouclier + c.cellule * c.bouclier.points)
    else m.vestigeBonus = Math.min(1, (m.vestigeBonus ?? 0) + c.vestige)
    ev.push({ type: 'objetPris', objet: p.objet, x: p.x, y: p.y })
    return
  }
  // (LA PUCE D'UN COFFRE : tous les pilotes ont un choix de carte spéciale — voir `invasion.coffres` ; la page l'ouvre)
  if (p.puce === true) {
    ev.push({ type: 'puce', id: p.id, x: p.x, y: p.y })
    return
  }
  // (UN SOIN : une part du blindage revient, sans dépasser le plein — voir `invasion.soin`)
  if (p.soin === true) {
    m.coque = Math.min(c.coque, m.coque + c.coque * c.invasion.soin.part)
    ev.push({ type: 'soin', x: p.x, y: p.y })
    return
  }
  if (p.aimant === true) {
    for (const q of m.pepites) {
      // (l'aimant n'attire ni les plaques ni les soins : ils vont à qui en manque)
      if (q.aimant === true || q.plaque === true || q.objet !== undefined || q.soin === true || q.puce === true) continue
      q.aimanteeA = m.t
      if (m.equipage !== undefined) q.par = m.equipage.actif
    }
    ev.push({ type: 'aimant', x: p.x, y: p.y })
    return
  }
  // (SURCHAUFFE, la relique : ce cristal compte quelques secondes — voir `degatsDesReliques`)
  if (c.surchauffe > 0) m.cristauxRecents = [...(m.cristauxRecents ?? []).filter((t) => m.t - t < c.surchauffeDuree), m.t].slice(-100)
  // (LA MAÎTRISE « ANALYSE » — la case `experience` : les cristaux violets valent 100 % de plus — Keko, 11/12 ; d'abord les
  // cristaux de dix points et plus, +50 %)
  m.invasion.xp += (p.valeur ?? 1) * (maitrise(c, 'experience') && p.super === true ? 2 : 1) * (c.invasion.gainXp ?? 1)
  while (m.invasion.xp >= xpDuNiveau(c, m.invasion.niveau)) {
    m.invasion.xp -= xpDuNiveau(c, m.invasion.niveau)
    m.invasion.niveau += 1
    ev.push({ type: 'niveau', niveau: m.invasion.niveau })
    // (LA MAÎTRISE « RÉPARATION » : chaque niveau gagné répare 20 % du blindage — seul ici ; à plusieurs, chacun la sienne,
    // voir `avancerLEquipage`)
    if (m.equipage === undefined) reparerAuNiveau(c, m)
  }
}
/** LA MAÎTRISE « RÉPARATION » (Keko, 11/12 : « 20 % du blindage à chaque niveau ») : sur le pilote dont c'est le tour, en vol. */
// (20 % → 10 % — Keko, 12/12 : on gagne des niveaux si vite qu'elle soignait sans cesse)
/**
 * LA MAÎTRISE « PILOTAGE » — la case `maniabilite` : les collisions avec les astéroïdes — ceux qui dérivent, ceux des vagues
 * d'astéroïdes, ceux de la tempête de l'arène — font 75 % de dégâts en moins (Keko, 12/12 ; d'abord, seuls ceux qui dérivent
 * ne blessaient plus).
 */
export const chocDesRoches = (c: ConfigVaisseau): number => (maitrise(c, 'maniabilite') ? 0.25 : 1)
export const REPARATION_AU_NIVEAU = 0.1
function reparerAuNiveau(c: ConfigVaisseau, m: Monde): void {
  if (maitrise(c, 'reparation') && m.phase === 'vol') m.coque = Math.min(c.coque, m.coque + REPARATION_AU_NIVEAU * c.coque)
}
export const xpDuNiveau = (c: ConfigVaisseau, n: number): number => c.invasion.xpBase + Math.round(c.invasion.xpCourbe.facteur * ((1 + c.invasion.xpCourbe.taux) ** (Math.max(1, n) - 1) - 1))
/** COMBIEN DE JOUEURS DANS LA PARTIE (l'équipage, abattus compris ; seul, 1) — voir `invasion.multijoueur`. */
// (… ET CEUX QUI SONT PARTIS UN MOMENT, leur place gardée — Keko, 04/12 : la vie des ennemis reste celle de l'équipe entière)
export const joueursDe = (m: Monde): number => (m.equipage?.pilotes.length ?? 1) + (m.absents ?? 0)
/** LA VIE DES ENNEMIS À PLUSIEURS, en facteur — les grands comme les autres (voir `invasion.multijoueur`) : 1 seul ; ×N, plus la synergie. */
export const vieAPlusieurs = (c: ConfigVaisseau, m: Monde): number => {
  const n = joueursDe(m)
  return n * (1 + c.invasion.multijoueur.synergie * (n - 1))
}

/**
 * L'INVASION CONTINUE SANS LE JOUEUR ABATTU : les vagues naissent, les insectes marchent et traversent le portail ; sa
 * pénalité passée, il REVIENT au portail, blindage et bouclier pleins.
 */
function avancerSansLeJoueur(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[], direction: Vecteur = { x: 0, y: 0 }, seul = false): void {
  // (`seul` : le tour d'un pilote de l'équipage — le monde commun a déjà avancé, voir `avancerLEquipage`)
  // LA PARTIE EST FINIE (voir `invasion.vies`) : seul, abattu sans vie ; à plusieurs, au tour du premier — c'est que
  // personne ne vole plus (voir `avancerLEquipage`)
  // (… À PLUSIEURS, TOUS ABATTUS, CE N'EST PLUS LA FIN TANT QU'IL RESTE UNE VIE — Keko, 06/12 : « quand un joueur est déjà
  // mort et qu'un autre meurt, plutôt que de mettre fin à la partie, on lance l'auto-résurrection de celui qui attend depuis
  // le plus longtemps » : voir `doyenDesAbattus` ; sans vie, c'est la fin, comme seul)
  if (!seul && c.invasion.vies > 0 && m.invasion.vies <= 0) {
    m.invasion.finie = true
    ev.push({ type: 'fin', vague: m.invasion.vague })
    return
  }
  if (!seul) {
    m.t += dt
    menerLInvasion(c, m, ev)
    menerLesDerives(c, m)
    menerLesRochesPrises(c, m, dt)
    menerLesLarvesMortes(c, m, ev)
    menerLesColosses(c, m, dt, ev)
    menerLesAverses(c, m, ev)
    menerLaProgression(c, m, dt, ev)
    menerLaRechargeDesVies(c, m, dt, ev)
    menerLeTrouNoir(c, m, ev)
    menerLeSerpent(c, m, dt, ev)
    for (const e of [...m.ennemis]) {
      conduireLEnnemi(c, m, e, dt, ev)
      // (… ET LES BRÛLURES COURENT, le joueur abattu — voir `brulerLEnnemi`)
      brulerLEnnemi(c, m, e, dt)
      if (e.pv <= 0 && m.ennemis.includes(e)) abattreLEnnemi(c, m, e, ev)
    }
    m.ennemis = m.ennemis.filter((e) => !e.parti)
    ecarterLesInsectes(c, m)
    heurterLesDerives(c, m)
    if (c.invasion.sansPortail) heurterLesRoches(c, m)
    heurterLeDispositif(c, m, ev)
  }
  // (SANS PORTAIL, L'ÉPAVE GLISSE VERS SON POINT DE RETOUR — voir `invasion.retour` : les insectes y convergent, les roches
  // s'y comptent, la caméra y va)
  const I = c.invasion
  const reanime = m.reveilA !== undefined
  if (I.sansPortail) {
    // (… ET LE MANCHE LA DÉPLACE — Keko, 21/11 : « pendant le décompte de la résurrection, que le joueur puisse déplacer la
    // zone comme il déplace son vaisseau, plus lentement ; pour essayer d'exploser un maximum d'insectes » : à
    // `retour.vitesse` au plus ; elle reste dans l'arène, ramenée comme le point de retour)
    // (… SEULEMENT PENDANT LA RÉANIMATION — Keko, 05/12 : pendant le compte, ou tant qu'on attend un allié, le cercle ne
    // bouge plus — voir `retour.charge`)
    // (… À PLUSIEURS, EN ATTENDANT, LE MANCHE MÈNE SON FANTÔME — voir `menerLeFantome` ; la réanimation commencée, il
    // s'efface : la caméra revient à la zone)
    if (!reanime && (aPlusieurs(m) || I.retour.fantome.seul)) menerLeFantome(c, m, dt, direction, ev)
    else delete m.fantome
    const n = Math.hypot(direction.x, direction.y)
    if (reanime && n > 0.01) {
      const k = (I.retour.vitesse * Math.min(1, n) * dt) / n
      m.vaisseau = { ...m.vaisseau, x: m.vaisseau.x + direction.x * k, y: m.vaisseau.y + direction.y * k }
    }
    const o = pointDeRetour(c, m)
    const b = m.vaisseau
    const d = Math.hypot(o.x - b.x, o.y - b.y)
    const pas = Math.min(d, 400 * dt)
    m.vaisseau = { ...b, x: d > 0 ? b.x + ((o.x - b.x) / d) * pas : b.x, y: d > 0 ? b.y + ((o.y - b.y) / d) * pas : b.y, vx: 0, vy: 0 }
  }
  if (!reanime) {
    // (À PLUSIEURS, LE COMPTE NE COURT QUE SOUS UN ALLIÉ, et jamais sans vie : il est retenu — voir `invasion.vies`)
    // (… SAUF LE DOYEN DES ABATTUS quand plus personne ne vole : son compte court seul — voir `doyenDesAbattus`)
    // (… JAMAIS AU-DELÀ DE SA PÉNALITÉ — Keko, 06/12 : « quand mon allié est mort, le compte affiché sur sa zone, avant même
    // que je rentre dedans, c'était 11 secondes » : un pilote abattu à son tour, après que le monde a avancé, était retenu
    // dans le même pas — un pas de trop, 10,0167 s, arrondi au-dessus à 11)
    if (I.vies > 0 && aPlusieurs(m) && (m.invasion.vies <= 0 || (alliesAuRetour(c, m) === 0 && !doyenDesAbattus(m)))) m.invasion.retourA = Math.min(m.invasion.retourA + dt, m.t + I.penalite)
    if (m.t < m.invasion.retourA) return
    // (LE COMPTE FINI, LA RÉANIMATION COMMENCE : plus rien ne la retient — voir `retour.charge`)
    if (I.sansPortail && I.retour.charge > 0) {
      m.reveilA = m.t
      const o = pointDeRetour(c, m)
      ev.push({ type: 'reanimation', x: o.x, y: o.y, duree: I.retour.charge })
      return
    }
  } else if (m.t < m.reveilA! + I.retour.charge) return
  delete m.reveilA
  if (I.vies > 0) m.invasion.vies = Math.max(0, m.invasion.vies - 1)
  if (I.sansPortail) {
    // IL REVIENT LÀ OÙ IL EST TOMBÉ, dans une explosion de lumière qui abat ce qui l'entoure
    const o = pointDeRetour(c, m)
    m.vaisseau = { ...nouveauVaisseau(), x: o.x, y: o.y }
    const degats = c.ennemi.pv * I.retour.degats * vieAPlusieurs(c, m)
    for (const e of [...m.ennemis]) {
      // (… ET TOUT CE QU'ELLE TOUCHE — Keko, 13/12 : « l'animation de respawn ne fait pas de dégâts aux astéroïdes et aux
      // coffres ; je veux qu'elle fasse des dégâts à tout » : les roches et les coffres aussi ; d'abord épargnés)
      if (Math.hypot(e.corps.x - o.x, e.corps.y - o.y) > I.retour.rayon + rayonDe(c, e)) continue
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: false })
      blesser(m, e, degats, 'retour')
      if (e.pv <= 0) {
        e.horsArmeA = m.t
        abattreLEnnemi(c, m, e, ev)
      }
    }
    ev.push({ type: 'deflagration', x: o.x, y: o.y, rayon: I.retour.rayon })
    // (LA MAÎTRISE « SAUVETAGE » : le cercle reste — voir `SAUVETAGE`)
    if (maitrise(c, 'cercle')) (m.cerclesDeSauvetage ??= []).push({ x: o.x, y: o.y, rayon: I.retour.rayon, nee: m.t, jusque: m.t + SAUVETAGE.duree })
  } else m.vaisseau = nouveauVaisseau()
  // (LA MOITIÉ DU BLINDAGE AU RETOUR — voir `retour.vie` ; le bouclier et les plaques, pleins)
  m.coque = I.sansPortail ? Math.max(1, Math.round(c.coque * I.retour.vie)) : c.coque
  m.bouclier = c.bouclier.points
  m.plaques = Array.from({ length: c.plaques }, () => true)
  m.intouchableJusque = m.t + c.invulnerabilite // (il revient en clignotant : rien ne le touche le temps d'un souffle)
  m.corruption = 0
  m.dephaseJusque = -100
  m.toucheA = -100
  // (… ET IL EST INVINCIBLE ET PASSE AU TRAVERS DE TOUT, le temps de se replacer — voir `invasion.retour`)
  if (I.sansPortail) {
    m.renaitJusque = m.t + I.retour.invincible
    m.intouchableJusque = Math.max(m.intouchableJusque, m.renaitJusque)
  }
  m.phase = 'vol'
  ev.push({ type: 'retour' })
}

/**
 * LE FANTÔME DU PILOTE ABATTU, À PLUSIEURS (voir `invasion.retour.fantome`) : il naît sur l'épave ; sa vitesse rejoint
 * celle que demande le manche (`vitesse`, la même pour tous) à `reactivite` ; il traverse tout — rien ne le heurte, rien
 * ne le vise (il n'est pas en vol : `vaisseauxEnVol` ne le voit pas) — mais la tempête le RETIENT comme un vaisseau : sa
 * vitesse vers l'extérieur plafonnée, d'autant plus bas qu'il s'y enfonce, jusqu'à zéro (voir `subirLArene`). Il attire
 * les cristaux à `aimant` et les prend à `ramassage` — pas l'aimant, ni les plaques, ni les soins, ni ceux qu'un autre
 * aimante déjà.
 */
function menerLeFantome(c: ConfigVaisseau, m: Monde, dt: number, direction: Vecteur, ev: Evenement[]): void {
  const F = c.invasion.retour.fantome
  const f = (m.fantome ??= { x: m.vaisseau.x, y: m.vaisseau.y, vx: 0, vy: 0, cap: m.vaisseau.cap })
  const n = Math.hypot(direction.x, direction.y)
  const k = n > 1 ? 1 / n : 1
  const amorti = 1 - Math.exp(-F.reactivite * dt)
  f.vx += (direction.x * k * F.vitesse - f.vx) * amorti
  f.vy += (direction.y * k * F.vitesse - f.vy) * amorti
  if (Math.hypot(f.vx, f.vy) > 5) f.cap = Math.atan2(f.vy, f.vx)
  const A = c.arene
  if (A.active) {
    const r0 = Math.hypot(f.x, f.y)
    // (LA RETENUE DE LA TEMPÊTE, comme pour un vaisseau : la vitesse vers l'extérieur plafonnée, à zéro au bout)
    const plafond = (r: number): number => F.vitesse * Math.max(0, 1 - (r - A.rayon) / (A.largeur * A.retenue))
    if (r0 > A.rayon) {
      const nx = f.x / r0
      const ny = f.y / r0
      const vn = f.vx * nx + f.vy * ny
      const pl = plafond(r0)
      if (vn > pl) (f.vx -= (vn - pl) * nx), (f.vy -= (vn - pl) * ny)
    }
    f.x += f.vx * dt
    f.y += f.vy * dt
    const r = Math.hypot(f.x, f.y)
    const permis = Math.max(A.rayon, r0 + plafond(r0) * dt)
    if (r > permis && r > r0) (f.x = (f.x / r) * Math.max(r0, permis)), (f.y = (f.y / r) * Math.max(r0, permis))
  } else {
    f.x += f.vx * dt
    f.y += f.vy * dt
  }
  // (LES CRISTAUX : attirés, puis pris — l'expérience est celle de tous)
  for (let i = m.pepites.length - 1; i >= 0; i--) {
    const p = m.pepites[i]
    if (p.aimant === true || p.plaque === true || p.objet !== undefined || p.soin === true || p.puce === true || p.aimanteeA !== undefined) continue
    const dx = f.x - p.x
    const dy = f.y - p.y
    const d = Math.hypot(dx, dy)
    if (d > F.aimant) continue
    if (d <= F.ramassage) {
      m.pepites.splice(i, 1)
      gagnerLaPepite(c, m, p, ev)
      ev.push({ type: 'ramasse', x: p.x, y: p.y, par: 'joueur', minerai: p.minerai, ...(p.super === true ? { super: true } : {}) })
      continue
    }
    const vite = Math.max(c.forage.vitessePepite, Math.hypot(f.vx, f.vy) + 60)
    const pas = Math.min(vite * dt, d)
    p.vx = (dx / d) * vite
    p.vy = (dy / d) * vite
    p.x += (dx / d) * pas
    p.y += (dy / d) * pas
  }
}

/**
 * LA POSTCOMBUSTION (une mécanique du labo) : sa part en cours — 1 tant qu'elle pousse, puis de 1 à 0 pendant la
 * retombée, 0 hors d'elle.
 */
export function partDeLaPostcombustion(c: ConfigVaisseau, m: Monde): number {
  if (!c.postcombustion.active) return 0
  const age = m.t - m.boostA
  if (age < 0 || age >= c.postcombustion.duree + c.postcombustion.retombee) return 0
  return age < c.postcombustion.duree ? 1 : 1 - (age - c.postcombustion.duree) / c.postcombustion.retombee
}
/** Sa recharge, de 0 (elle vient de partir) à 1 (prête). */
export const rechargeDeLaPostcombustion = (c: ConfigVaisseau, m: Monde): number => Math.max(0, Math.min(1, (m.t - m.boostA) / c.postcombustion.recharge))
/** La lancer : vrai si elle part (débloquée, en vol, rechargée). */
export function postcombustion(c: ConfigVaisseau, m: Monde): boolean {
  if (!c.postcombustion.active || m.phase !== 'vol' || m.t - m.boostA < c.postcombustion.recharge) return false
  m.boostA = m.t
  return true
}

/** La part de sa portée qu'une bombe parcourt, selon la force du geste (0 à 1) : sans geste franc, celle d'une tape. */
export function porteeDeLaBombe(c: ConfigVaisseau, direction?: Vecteur): number {
  const n = direction === undefined ? 0 : Math.min(1, Math.hypot(direction.x, direction.y))
  return c.bombe.vitesse * c.bombe.vie * (n > 0.05 ? c.bombe.pres + (1 - c.bombe.pres) * n : c.bombe.tape)
}
/**
 * LANCE UNE BOMBE, s'il reste une charge : vers `direction` si elle est donnée et franche — d'autant plus loin qu'elle
 * est longue —, sinon droit devant le nez, à la portée d'une tape. Elle ne garde rien de l'élan du vaisseau : elle
 * éclate là où la visée l'a montré. Rend vrai si elle est partie.
 */
export function lancerLaBombe(c: ConfigVaisseau, m: Monde, direction?: Vecteur): boolean {
  if (m.phase !== 'vol' || m.charges <= 0) return false
  const v = m.vaisseau
  const n = direction === undefined ? 0 : Math.hypot(direction.x, direction.y)
  const ux = n > 0.05 ? direction!.x / n : Math.cos(v.cap)
  const uy = n > 0.05 ? direction!.y / n : Math.sin(v.cap)
  m.charges -= 1
  m.bombes.push({ id: m.prochainId++, x: v.x, y: v.y, vx: ux * c.bombe.vitesse, vy: uy * c.bombe.vitesse, vie: porteeDeLaBombe(c, direction) / c.bombe.vitesse })
  return true
}

/**
 * `regard` : où le nez se tourne (voir `voler`). `manuel` : LE TIR EST À LA MAIN (Keko, 12/11 : « quand le joueur utilise
 * le stick d'orientation, le tir des armes passe en manuel — sauf les missiles, à tête chercheuse — et tire dans la
 * direction de la visée ») : tant que le regard est franc, les armes tirent à leur cadence DANS SA DIRECTION, rival ou
 * pas — les missiles aussi, qui virent ensuite vers le rival s'il y en a un.
 */
// (`seul` : LE TOUR D'UN PILOTE DE L'ÉQUIPAGE, le monde commun déjà avancé — ni le temps, ni les insectes, ni les roches ne
// bougent : son vaisseau, ses armes, ses coups, ses pépites — voir `avancerLEquipage`)
export function avancerLeMonde(c: ConfigVaisseau, m: Monde, dt: number, direction: Vecteur, regard?: Vecteur, manuel = false, seul = false): { chocs: Choc[]; evenements: Evenement[] } {
  const ev: Evenement[] = []
  m.coqueMax = c.coque
  // (le lance-flammes ne crache qu'en vol, à ce pas : abattu, il se tait — Keko, 15/11 : « quand je meurs, le souffle
  // du lance-flammes reste en place pendant le compte du retour »)
  m.crache = false
  // (… NI SES PROJECTILES, NI CE QU'IL A POSÉ — Keko, 21/11 : « quand je suis mort, les balles de mitraillette sont restées
  // sur place, sans bouger, durant tout le temps de la résurrection » : rien ne les menait plus ; obus, bombes, traits,
  // flaques, givres, balises et tourelles partent avec lui)
  if (m.phase !== 'vol') (m.obus = []), (m.bombes = []), (m.tirs = []), (m.flaques = []), (m.givres = []), (m.balises = []), (m.tourelles = [])
  if (m.phase !== 'vol') (m.drones = []), (m.balayage = null), (m.piliers = []), (m.etincelles = []), (m.gouttes = []), (m.canal = null), (m.scies = []), (m.tornades = []), (m.novas = []), (m.echardes = []), (m.spheres = []), (m.puits = []), (m.meteores = []), (m.tentacules = []), (m.fouets = []), (m.boutures = []), (m.eclosions = []), (m.nueesFilles = []), (m.deploiement = 0), (m.nuees = []), (m.rejetons = []), (m.flaquesAcides = []), (m.mines = []), (m.fleaux = []), (m.parasites = []), (m.vrilles = []), (m.liens = []), (m.oeufs = []), (m.brochettes = []), (m.miniVers = []), (m.hypercubes = []), (m.des = []), (m.coupes = [])
  // (le portail tombé, la partie est finie : plus rien n'avance)
  if (m.invasion.finie) return { chocs: [], evenements: ev }
  if (m.verrou !== null && ennemiVerrouille(m) === null) m.verrou = null
  if (m.phase !== 'vol') {
    if (c.invasion.active && m.phase === 'perdu') avancerSansLeJoueur(c, m, dt, ev, direction, seul)
    return { chocs: [], evenements: ev }
  }
  if (!seul) m.t += dt
  // le bouclier se recharge, passé le délai sans coup
  if (c.bouclier.points > 0 && m.bouclier < c.bouclier.points && m.t - m.toucheA >= c.bouclier.delai) m.bouclier = Math.min(c.bouclier.points, m.bouclier + rechargeDuBouclier(c) * dt)
  // (LES PLAQUES SE RÉPARENT — voir `reparation` : la dernière cassée revient, une à la fois)
  if (c.reparation > 0 && m.phase === 'vol' && m.t - m.plaqueCasseeA >= c.reparation) {
    const k = m.plaques.lastIndexOf(false)
    if (k >= 0) {
      m.plaques[k] = true
      m.plaqueCasseeA = m.t
      ev.push({ type: 'plaqueReparee', k })
    }
  }
  // la coque se régénère, sans attendre (l'Essaim)
  // (… GRANDIE PAR LA VIE QUI MANQUE — la relique des Xénoïdes, voir `regenerationManquante`)
  if (c.regeneration > 0 && m.coque > 0 && m.coque < c.coque) m.coque = Math.min(c.coque, m.coque + regenerationParSeconde(c, m) * dt)
  // la corruption ronge la coque (les Innommés) ; toute rongée, la partie est perdue
  if (c.corruption.ronge > 0 && m.corruption > 0) {
    const d = Math.min(m.corruption, c.corruption.ronge * dt)
    m.corruption -= d
    m.coque -= d
    if (m.coque <= 1e-9) {
      m.coque = 0
      m.corruption = 0
      m.phase = 'perdu'
      if (c.invasion.active) m.invasion.retourA = m.t + c.invasion.penalite
      ev.push({ type: 'perdu' })
      return { chocs: [], evenements: ev }
    }
  }
  // LA POSTCOMBUSTION : la poussée et la pointe multipliées le temps qu'elle dure, la pointe qui retombe ensuite ; sans
  // manche, elle pousse droit devant
  const boost = partDeLaPostcombustion(c, m)
  const pousse = boost > 0 && m.t - m.boostA < c.postcombustion.duree
  const moteur0 = boost > 0 ? { poussee: c.poussee * (pousse ? c.postcombustion.poussee : 1), vitesseMax: c.vitesseMax * (1 + (c.postcombustion.vitesse - 1) * boost), rotation: c.rotation, rayon: c.rayon, masse: c.masse, virage: c.virage } : c
  // (LES ŒUFS QU'IL TRAÎNE L'ALOURDISSENT — voir `poidsDesOeufs`, `couveuse.ralenti`)
  const lest = poidsDesOeufs(m, m.equipage?.actif ?? 0)
  const moteur = lest > 0 ? { ...moteur0, poussee: moteur0.poussee / (1 + c.invasion.progression.couveuse.ralenti * lest), vitesseMax: moteur0.vitesseMax / (1 + c.invasion.progression.couveuse.ralenti * lest) } : moteur0
  const dir = pousse && Math.hypot(direction.x, direction.y) < 0.2 ? { x: Math.cos(m.vaisseau.cap), y: Math.sin(m.vaisseau.cap) } : direction
  // (un vaisseau à tourelles ne tourne pas vers son regard : il ne sert plus bas qu'à viser)
  // (REVENU, il traverse les roches — voir `invasion.retour` ; déphasé, plus — voir `dephasage`)
  const r = voler(c, m.t < m.renaitJusque ? { ...moteur, fantome: true } : moteur, m.vaisseau, dt, dir, m.detruits, c.tourelles ? undefined : regard)
  const avantLeVol = m.vaisseau
  m.vaisseau = r.vaisseau
  // (L'ARÈNE : la tempête, ses roches, son bord — voir `arene`)
  const chocsDeLArene = subirLArene(c, m, dt, ev, avantLeVol)
  if (m.phase !== 'vol') return { chocs: chocsDeLArene, evenements: ev }
  const v = m.vaisseau
  const chocs = [...r.chocs, ...chocsDeLArene]
  // les chocs du joueur : la coque en souffre selon la vitesse, la roche aussi — SAUF SOUS BOUCLIER (Keko : sinon les
  // joueurs s'en servent de bélier) : le bouclier prend le coup, la roche n'a rien
  for (const choc of r.chocs) {
    // (la roche traversée éclate, bouclier ou pas ; la coque ne prend que la part du coup que pèse la roche)
    const degats = coutDuChoc(c, choc, c.collision.degatsCoque) * (choc.perce ?? 1)
    if (choc.perce !== undefined) {
      const a = asteroidesVisibles(c, m, choc.x, choc.y, c.champ.rayonMax + 2).find((x) => x.id === choc.asteroide)
      if (a !== undefined) eclaterLaRoche(c, m, a, ev)
    } else if (!sousBouclier(c, m)) abimerLaRoche(c, m, choc, coutDuChoc(c, choc, c.collision.degatsRoche), ev)
    if (degats <= 0) continue
    encaisser(c, m, choc.x, choc.y, degats, ev)
    if (m.phase !== 'vol') return { chocs, evenements: ev }
  }

  // l'ennemi : il naît à l'heure dite, un à la fois ; ses chocs comptent aussi, et peuvent l'abattre
  // (jamais tant que le joueur est dans la zone calme de la base)
  // (L'ACIDE : ce que les insectes rongés perdent pendant ce pas — de toutes les sources — sera majoré, voir `majorerParLAcide`)
  const avantLAcide = new Map<Ennemi, [number, number]>()
  // (LES MAÎTRISES « DÉGÂTS » — +10 % sur ce qui a plus de 70 % de sa vie, majoré comme l'acide — ET « CHANCE DE CRITIQUE »
  // — ce qui passe sous 10 % de sa vie pendant ce pas est achevé, sauf les grands ; voir `achever`)
  const fortSurLesPleins = maitrise(c, 'degats')
  const degatsDesReliquesDuPas = degatsDesReliques(c, m)
  const avantLAchevement = maitrise(c, 'critique') ? new Map<Ennemi, number>() : null
  for (const e of m.ennemis) {
    e.pv0 ??= e.pv
    const acide = e.acide !== undefined && e.acide.jusque > m.t ? e.acide.bonus : 0
    const fonte = e.fonte !== undefined && e.fonte.jusque > m.t ? e.fonte.bonus : 0
    const plein = fortSurLesPleins && e.asteroide === undefined && e.pv > 0.7 * e.pv0 ? 0.1 : 0
    // (LES RELIQUES COMMUNES — Ancrage, Dos au mur, Vétéran, Surchauffe : voir `degatsDesReliques`)
    const relique = e.asteroide === undefined ? degatsDesReliquesDuPas : 0
    if (acide > 0 || fonte > 0 || plein > 0 || relique > 0) avantLAcide.set(e, [e.pv, (1 + acide) * (1 + fonte) * (1 + plein) * (1 + relique) - 1])
    avantLAchevement?.set(e, e.pv)
  }
  if (!seul) {
    if (c.invasion.active) menerLInvasion(c, m, ev)
    else if (m.ennemis.length === 0 && m.t >= m.prochainEnnemiA && Math.hypot(v.x, v.y) >= c.base.calme) faireNaitreUnEnnemi(c, m, ev)
    menerLesDerives(c, m)
    menerLesRochesPrises(c, m, dt)
    menerLesLarvesMortes(c, m, ev)
    menerLesColosses(c, m, dt, ev)
    menerLesAverses(c, m, ev)
    menerLaProgression(c, m, dt, ev)
    menerLaRechargeDesVies(c, m, dt, ev)
    menerLeTrouNoir(c, m, ev)
    menerLeSerpent(c, m, dt, ev)
    for (const e of [...m.ennemis]) {
      chocs.push(...conduireLEnnemi(c, m, e, dt, ev))
      brulerLEnnemi(c, m, e, dt)
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
    // (les insectes passés par le portail ont quitté le monde)
    if (c.invasion.active) m.ennemis = m.ennemis.filter((e) => !e.parti)
    if (c.invasion.active) ecarterLesInsectes(c, m)
    heurterLesDerives(c, m)
    if (c.invasion.sansPortail) heurterLesRoches(c, m)
    heurterLeDispositif(c, m, ev)
  }
  // (L'INVINCIBILITÉ DU RETOUR FINIE : ce qui le recouvre est écarté — voir `degager`)
  if (m.renaitJusque > -100 && m.t >= m.renaitJusque) {
    degager(c, m)
    m.renaitJusque = -100
  }
  if (!heurterLesVaisseaux(c, m, ev)) return { chocs, evenements: ev }

  // le laser du joueur : la roche la plus proche à portée, au débit et à la portée de SA foreuse (le hangar) — LES ROCHES
  // SEULES : il a creusé le rival un temps, Keko l'a réservé aux astéroïdes, ce sont les armes qui l'attaquent
  if (c.foreuses.length > 0) {
    // (CHAQUE FOREUSE, depuis SA place sur le vaisseau, sur la roche la plus proche D'ELLE, à sa portée et à son débit ;
    // une roche éclatée par la première n'est plus là pour la suivante)
    const ca = Math.cos(v.cap)
    const sa = Math.sin(v.cap)
    m.forages = c.foreuses.map((f) => {
      const ou = { x: v.x + (f.place === undefined ? 0 : f.place.x * ca - f.place.y * sa), y: v.y + (f.place === undefined ? 0 : f.place.x * sa + f.place.y * ca) }
      const roche = rocheLaPlusProche(c, m, ou.x, ou.y, c.forage.portee * f.portee)
      return roche !== null ? creuserLaRoche(c, m, roche.roche, ou, c.forage.debit * f.debit * dt, ev, c.passifs.pepiteDouble) : null
    })
    m.forage = m.forages.find((f) => f !== null) ?? null
  } else {
    const portee = c.forage.portee * c.foreuse.portee
    const debit = c.forage.debit * c.foreuse.debit
    const roche = rocheLaPlusProche(c, m, v.x, v.y, portee)
    m.forage = roche !== null ? creuserLaRoche(c, m, roche.roche, v, debit * dt, ev, c.passifs.pepiteDouble) : null
    m.forages = [m.forage]
  }

  // LES ARMES : chacune tire seule, à sa cadence, sur le rival le plus proche à sa portée, avec de l'avance et sa dispersion
  // (LES INSECTES D'ABORD : les roches qui dérivent leur sont masquées tant qu'un insecte est à portée — voir `rochesMasquees`)
  const masquees = rochesMasquees(c, m)
  if (masquees.length > 0) m.masquees = new Set(masquees.map((e) => e.id))
  else delete m.masquees
  // (… ET LES SEGMENTS INVINCIBLES DU LÉVIATHAN N'Y SONT PAS — Keko, 29/11 : « empêche le tir et le verrouillage sur les
  // parties invulnérables du boss, ça induit en erreur » : les armes ne les voient pas, leurs tirs les traversent ; ils
  // reviennent au monde après elles)
  // (… SAUF LE VERROUILLÉ — Keko, 01/12 : son bouclier prend les coups, sans dégâts — sa vie revient, voir `abattreLEnnemi`)
  // (UNE FOIS PAR PAS, pas une fois par pilote — Keko, 04/12, le banc à quatre vaisseaux : MESURÉ, 7 % de l'image sur un
  // processeur de téléphone, refaite au tour de chacun ; le tour du premier la pose pour tous)
  if (!seul) soignerParLesGardiens(c, m, dt)
  // (… PUIS TOUS, VISÉS ET TOUCHÉS COMME LES AUTRES — Keko, 04/12 : « il faut absolument que les alliés protégés et les
  // segments du boss protégés prennent des tirs automatiques, comme des ennemis normaux ; là, le joueur cible automatiquement
  // le gardien, vu que les autres sont protégés, et il ne sert littéralement à rien ; sur le boss, je cible automatiquement
  // le dernier segment, alors qu'il faudrait le verrouiller, ou être plus près de lui ; on rend les ennemis protégés
  // sélectionnables par le tir automatique, tout en montrant que ça ne leur fait rien » : ils restent au monde, les armes les
  // choisissent — le plus proche d'abord —, leur bouclier prend les coups, et LEUR VIE LEUR EST RENDUE après les armes.
  // SEUL LE LÉVIATHAN QUI SORT DE SON TROU reste hors du monde, comme avant : il n'est pas encore là)
  const sortDuTrou = (e: Ennemi): boolean => e.segment !== undefined && m.serpent?.naissance !== undefined
  const intangibles = m.ennemis.filter((e) => e.invincible === true && e.id !== m.verrou && sortDuTrou(e))
  if (intangibles.length > 0) m.ennemis = m.ennemis.filter((e) => !intangibles.includes(e))
  const vieDesProteges = new Map(m.ennemis.filter((e) => e.invincible === true).map((e) => [e, e.pv] as const))
  m.crache = false
  menerLesDrones(c, m, dt, ev)
  menerLesTourelles(c, m, dt, ev)
  brulerLesFlaques(c, m, dt, ev)
  menerLeRayon(c, m, ev)
  menerLesPiliers(c, m, dt, ev)
  menerLesEtincelles(c, m, dt, ev)
  menerLesGouttes(c, m, ev)
  menerLesTorches(c, m)
  canaliserLeRayon(c, m, dt, ev)
  harponner(c, m, dt, ev)
  concentrerLesFaisceaux(c, m, dt, ev)
  menerLesBalisesLaser(c, m, dt, ev)
  menerLesSillons(c, m, dt, ev)
  menerLesOndes(c, m, ev)
  lancerLesRepliques(c, m, ev)
  mener_L_Electricite(c, m, dt, ev)
  menerLesScies(c, m, dt, ev)
  menerLesBalises(c, m, dt, ev)
  menerLeGivre(c, m, dt, ev)
  lancerLesNovas(c, m, ev)
  tirerLesSalves(c, m, ev)
  condenserLesEchardes(c, m, ev)
  tirerLesEssaims(c, m, ev)
  tirerLesSilos(c, m, ev)
  menerLesSpheres(c, m, dt, ev)
  menerLesPuits(c, m, dt, ev)
  menerLesMeteores(c, m, ev)
  tirerLesRails(c, m, ev)
  deployerLesTentacules(c, m, dt)
  tenirLeStationnaire(c, m, dt)
  soignerDansLesCercles(c, m, dt)
  menerLesTentacules(c, m, ev)
  menerLesFouets(c, m, ev)
  menerLesBoutures(c, m, ev)
  menerLesNuees(c, m, dt, ev)
  menerLesRejetons(c, m, dt, ev)
  menerLesFollets(c, m, dt, ev)
  menerLesDeferlantes(c, m, ev)
  cracherLAcide(c, m, dt, ev)
  menerLesMines(c, m, ev)
  menerLesFleaux(c, m, dt, ev)
  menerLesChutes(c, m, ev)
  menerLesParasites(c, m, dt, ev)
  menerLeDrain(c, m, dt, ev)
  menerLesVrilles(c, m, dt, ev)
  menerLesOeufs(c, m, dt, ev)
  menerLesEpines(c, m, dt, ev)
  menerLesHypercubes(c, m, ev)
  menerLesDes(c, m, ev)
  menerLesCoupes(c, m, ev)
  menerLesTornades(c, m, dt, ev)
  c.armes.forEach((arme, i) => {
    if (arme.flamme !== undefined) return cracherLaFlamme(c, m, arme, arme.flamme, dt, ev, i)
    if (arme.orbite !== undefined || arme.pose !== undefined || arme.balayage !== undefined || arme.canalise !== undefined || arme.harpon !== undefined || arme.lien !== undefined || arme.chaine !== undefined || arme.aura !== undefined || arme.scie !== undefined || arme.balise !== undefined || arme.givre !== undefined || arme.nova !== undefined || arme.salve !== undefined || arme.condense !== undefined || arme.tornade !== undefined || arme.essaim !== undefined || arme.silo !== undefined || arme.sphere !== undefined || arme.puits !== undefined || arme.meteore !== undefined || arme.rail !== undefined || arme.tentacule !== undefined || arme.fouet !== undefined || arme.nuee !== undefined || arme.rejeton !== undefined || arme.crachat !== undefined || arme.mine !== undefined || arme.fleau !== undefined || arme.parasite !== undefined || arme.drain !== undefined || arme.vrille !== undefined || arme.ponte !== undefined || arme.epines !== undefined || arme.hypercube !== undefined || arme.de !== undefined || arme.coupe !== undefined) return
    if (m.t < (m.armesA[i] ?? 0)) return
    // (les missiles aussi — Keko : « de toute façon ils suivent pareil, et s'il n'y a rien à suivre ils vont tout droit »)
    const aLaMain = manuel && regard !== undefined && Math.hypot(regard.x, regard.y) > 0.05
    // (LA BOUCHE DE L'ARME, sur le vaisseau : c'est D'ELLE qu'on vise, pas du centre — Keko, 14/11 : « les projectiles
    // manquent parfois les ennemis alors que je suis de face ; le canon est sur l'aile, donc sur le côté » : visé du
    // centre et tiré de l'aile, l'obus partait PARALLÈLE à la bonne ligne, décalé de l'écart de l'aile — de près, il
    // passait à côté d'une petite cible)
    const bo0 = arme.bouche
    const bx = bo0 === undefined ? v.x : v.x + Math.cos(v.cap) * bo0.x - Math.sin(v.cap) * bo0.y
    const by = bo0 === undefined ? v.y : v.y + Math.sin(v.cap) * bo0.x + Math.cos(v.cap) * bo0.y
    let vise: number
    // (une boule de napalm vole juste le temps d'atteindre la cible — là où elle sera)
    let vieDuTir = arme.vie
    // (… et un obus en cloche file au sol juste assez vite pour y retomber au bout de son vol — voir `Arme.cloche`)
    let vitesseDuTir = arme.vitesse
    // (la cible visée : un tir infaillible s'y accroche)
    let cibleDuTir: Ennemi | null = null
    // (la Triangulation a trouvé un vrai groupe — voir `Obus.triangule`)
    let triangule = false
    if (aLaMain) vise = Math.atan2(regard!.y, regard!.x)
    else {
      let cible: Ennemi | null = null
      let dc = Infinity
      // (hors de portée, ou hors de l'arc de tir, devant le nez : pas une cible)
      const enVue = (e: Ennemi): boolean => Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= arme.portee && !(c.arcDeTir > 0 && arme.tousSens !== true && Math.abs(ecartDAngle(v.cap, Math.atan2(e.corps.y - v.y, e.corps.x - v.x))) > c.arcDeTir)
      // (L'ENNEMI VERROUILLÉ D'ABORD, s'il est en vue ; sinon le plus proche)
      const ve = ennemiVerrouille(m)
      // (LE SILO SUR LE VERROU le prend de plus loin — voir `Arme.parLeHaut`)
      const parLeHaut = (e: Ennemi): boolean => arme.parLeHaut !== undefined && Math.hypot(e.corps.x - v.x, e.corps.y - v.y) <= arme.parLeHaut.portee + rayonDe(c, e)
      if (ve !== null && (enVue(ve) || parLeHaut(ve))) cible = ve
      else for (const e of m.ennemis) {
        const d = Math.hypot(e.corps.x - v.x, e.corps.y - v.y)
        if (choisissable(m, e) && enVue(e) && d < dc) (dc = d), (cible = e)
      }
      // (TRIANGULATION : le plus gros groupe à portée — voir `Arme.triangulation`)
      if (arme.triangulation === true && arme.zone !== undefined) {
        const groupe = lePlusGrosGroupe(c, m, m.ennemis.filter((e) => e.asteroide === undefined && enVue(e)), arme.zone.rayon, bx, by)
        if (groupe !== null) {
          cible = groupe
          // (… ET ELLE N'EST « EFFECTIVE » QUE SUR UN VRAI GROUPE — Keko, 30/11 : « la zone ne se dessine que lorsque la
          // triangulation vise un groupe large et qu'elle est effective ; un ou deux ennemis dessous, ou aucun, c'est pas la
          // peine » : `GROUPE_TRIANGULE` insectes au moins dans la zone autour du point visé — voir `Obus.triangule`)
          const dedans = m.ennemis.filter((e) => e.asteroide === undefined && Math.hypot(e.corps.x - groupe.corps.x, e.corps.y - groupe.corps.y) <= arme.zone!.rayon + rayonDe(c, e)).length
          triangule = dedans >= GROUPE_TRIANGULE
        }
      }
      // (LE NAPALM TIRE MÊME SANS CIBLE — Keko, 18/11 : « le napalm devrait tirer même en l'absence d'ennemis, un peu au
      // hasard autour de lui : il laisse une flaque, ça peut avoir un intérêt de tirer sans cible ; pas le lance-flammes ni
      // le rayon thermique » : personne en vue, il vise un point tiré au hasard, entre 45 et 95 % de sa portée)
      if (cible === null && arme.napalm !== undefined) {
        const an = tire(m.graine, m.prochainId, 13) * Math.PI * 2
        const loin = arme.portee * (0.45 + 0.5 * tire(m.graine, m.prochainId, 14))
        cible = { id: -1, corps: { ...v, x: bx + Math.cos(an) * loin, y: by + Math.sin(an) * loin, vx: 0, vy: 0 } } as Ennemi
      }
      // (SANS CIBLE, DROIT DEVANT — voir `Arme.sansCible`)
      if (cible === null && arme.sansCible !== undefined) {
        const loin = arme.portee * arme.sansCible.portee
        cible = { id: -1, corps: { ...v, x: bx + Math.cos(v.cap) * loin, y: by + Math.sin(v.cap) * loin, vx: 0, vy: 0 } } as Ennemi
      }
      // (PERSONNE EN VUE, MAIS UN PROJECTILE MENACE : l'Interception tire quand même — voir `Arme.interception`)
      if (cible === null && arme.interception !== undefined && m.phase === 'vol' && intercepteur(c) === i) {
        const menace = menaceAIntercepter(c, m, arme.interception.rayon, arme.interception.cone)
        if (menace !== null) cible = { id: -1, corps: { ...v, x: menace.x, y: menace.y, vx: menace.vx, vy: menace.vy } } as Ennemi
      }
      if (cible === null) return
      if (cible.id >= 0) cibleDuTir = cible
      const temps = arme.minuterie !== undefined ? arme.minuterie.duree : (arme.cloche?.vol ?? 0) + Math.hypot(cible.corps.x - bx, cible.corps.y - by) / arme.vitesse
      vise = Math.atan2(cible.corps.y + cible.corps.vy * temps - by, cible.corps.x + cible.corps.vx * temps - bx)
      // (l'avance prise sur la cible ne fait pas sortir le tir de l'arc)
      if (c.arcDeTir > 0 && arme.tousSens !== true) vise = v.cap + Math.max(-c.arcDeTir, Math.min(c.arcDeTir, ecartDAngle(v.cap, vise)))
      // (sans bouche, le tir part du bord du vaisseau : d'autant moins à voler)
      // (une orbe de plasma aussi : elle éclate là où sera la cible ; et un obus tiré en cloche, il y retombe)
      // (une grenade à retardement : lancée juste assez vite pour s'arrêter, freinée, là où sera la cible — la distance
      // parcourue en `duree` à `frein` par seconde est v × (1 − e^(−frein × duree)) / frein)
      if (arme.minuterie !== undefined) {
        const k = arme.minuterie.frein
        vieDuTir = temps
        vitesseDuTir = (Math.max(0, Math.hypot(cible.corps.x + cible.corps.vx * temps - bx, cible.corps.y + cible.corps.vy * temps - by) - (arme.bouche === undefined ? c.rayon + 3 : 0)) * k) / (1 - Math.exp(-k * temps))
      } else if (arme.cloche !== undefined) {
        vieDuTir = temps
        vitesseDuTir = Math.max(0, Math.hypot(cible.corps.x + cible.corps.vx * temps - bx, cible.corps.y + cible.corps.vy * temps - by) - (arme.bouche === undefined ? c.rayon + 3 : 0)) / temps
      } else if (arme.napalm !== undefined || arme.plasma !== undefined) vieDuTir = Math.min(arme.vie, Math.max(0, Math.hypot(cible.corps.x + cible.corps.vx * temps - bx, cible.corps.y + cible.corps.vy * temps - by) - (arme.bouche === undefined ? c.rayon + 3 : 0)) / arme.vitesse)
    }
    // (ELLE S'EMBALLE À TIRER SANS S'ARRÊTER — voir `Arme.emballement` : ce tir prolonge le tir continu, ou en ouvre un)
    const em = arme.emballement
    if (em !== undefined) {
      const tc = m.emballements[arme.id]
      if (tc === undefined || m.t - tc.dernier > em.repit) m.emballements[arme.id] = { depuis: m.t, dernier: m.t }
      else tc.dernier = m.t
    }
    const cadence = em === undefined ? arme.cadence : arme.cadence / (1 + (em.max - 1) * emballementDe(arme, m))
    // (EN RAFALE : le tir suivant de la rafale vient vite ; la rafale finie, la cadence de l'arme — voir `Arme.rafale`)
    // (ENTRE LES AILES, la rafale est partagée : l'autre aile tire juste après — voir `Arme.rafale`)
    const ra = arme.rafale
    const enAiles = c.alternance && arme.ajoutee !== true
    const coup = ra === undefined ? 0 : (enAiles ? m.rafaleDesAiles : (m.rafales[i] ?? 0)) + 1
    if (ra !== undefined && coup < ra.nombre) {
      if (enAiles) {
        m.rafaleDesAiles = coup
        m.armesA[i] = m.t + 2 * ra.intervalle
        c.armes.forEach((b, j) => {
          if (j !== i && b.ajoutee !== true) m.armesA[j] = m.t + ra.intervalle
        })
      } else {
        m.rafales[i] = coup
        m.armesA[i] = m.t + ra.intervalle
      }
    } else if (ra !== undefined && enAiles) {
      // (la rafale finie : toutes les ailes attendent la cadence)
      m.rafaleDesAiles = 0
      c.armes.forEach((b, j) => {
        if (j === i || b.ajoutee !== true) m.armesA[j] = m.t + cadence
      })
    } else if (arme.jumele === true && c.alternance && arme.ajoutee !== true) {
      // (LES AILES JUMELÉES TIRENT ENSEMBLE — voir `Arme.jumele` : chacune au rythme où les ailes se relayaient ; la première
      // d'une salve entraîne les autres jumelées, tout de suite ; les autres ailes attendent leur tour, comme avant)
      const ailes = c.armes.filter((b) => b.ajoutee !== true).length
      m.armesA[i] = m.t + cadence / ailes
      if (m.t - m.salveDesAiles >= cadence / ailes / 2) {
        m.salveDesAiles = m.t
        c.armes.forEach((b, j) => {
          if (j !== i && b.ajoutee !== true && b.jumele === true) m.armesA[j] = m.t
        })
      }
      c.armes.forEach((b, j) => {
        if (j !== i && b.ajoutee !== true && b.jumele !== true) m.armesA[j] = Math.max(m.armesA[j] ?? 0, m.t + cadence / ailes)
      })
    } else {
      if (ra !== undefined) m.rafales[i] = 0
      m.armesA[i] = m.t + cadence
      // (À TOUR DE RÔLE ENTRE LES AILES SEULEMENT : une arme ajoutée par une carte spéciale tire à son pas — voir `Arme.ajoutee`)
      if (c.alternance && arme.ajoutee !== true) {
        const ailes = c.armes.filter((b) => b.ajoutee !== true).length
        c.armes.forEach((b, j) => {
          if (j !== i && b.ajoutee !== true) m.armesA[j] = Math.max(m.armesA[j] ?? 0, m.t + cadence / ailes)
        })
      }
    }
    // (L'INTERCEPTION ABAT UN PROJECTILE QUI MENACE DE FACE à la place de cette balle — voir `Arme.interception` : visé là où
    // la balle le rencontrera ; la première aile seulement)
    const ic = arme.interception
    if (ic !== undefined && m.phase === 'vol' && intercepteur(c) === i) {
      const menace = menaceAIntercepter(c, m, ic.rayon, ic.cone)
      if (menace !== null) {
        let tt = Math.hypot(menace.x - bx, menace.y - by) / Math.max(1, arme.vitesse)
        for (let k = 0; k < 2; k++) tt = Math.hypot(menace.x + menace.vx * tt - bx, menace.y + menace.vy * tt - by) / Math.max(1, arme.vitesse)
        menace.intercepteA = m.t + tt
        ev.push({ type: 'obus', x: bx, y: by, arme: arme.id })
        ev.push({ type: 'interception', x0: bx, y0: by, x1: menace.x + menace.vx * tt, y1: menace.y + menace.vy * tt, duree: tt, bombe: menace.eclat !== undefined })
        return
      }
    }
    // (LE SILO SUR LE VERROU : ce missile part par le haut — voir `Arme.parLeHaut`)
    const ph = arme.parLeHaut
    // (… DE SON AILE, ET À CÔTÉ — Keko, 30/11, avec la Bordée : « fais la correction » — partis du centre du vaisseau et
    // retombés au même point, les deux missiles d'une salve n'en faisaient qu'un à l'écran : chacun sort de la bouche de son
    // aile, retombe sur la cible du côté de son aile — à 0,4 fois son rayon de son centre, en travers de la ligne de tir —,
    // et celui de l'aile droite un dixième de seconde plus tard : deux frappes, « boum-boum »)
    if (ph !== undefined && cibleDuTir !== null && ennemiVerrouille(m)?.id === cibleDuTir.id) {
      const cote = Math.sign(arme.bouche?.y ?? 0)
      const vie = ph.montee + ph.chute + (cote > 0 ? 0.1 : 0)
      const ax = cibleDuTir.corps.x - v.x
      const ay = cibleDuTir.corps.y - v.y
      const la = Math.hypot(ax, ay) || 1
      const ecart = rayonDe(c, cibleDuTir) * 0.4 * cote
      const dx = (-ay / la) * ecart
      const dy = (ax / la) * ecart
      // (… ET IL FRAPPE COMME UN MISSILE — Keko, 10/12 : « on va lui donner les mêmes choses qu'un missile direct » : il
      // tombait sans coup direct — ni ses dégâts, ni la Ventouse, ni le Souffle ; il porte ses dégâts et son critique,
      // tirés au départ comme ceux d'un missile — voir l'impact, plus bas)
      const critiqueDuSilo = chanceDeCritique(c, arme) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, arme))
      m.obus.push({ id: m.prochainId++, x: bx, y: by, vx: v.vx, vy: v.vy, vie, vie0: vie, degats: arme.degats * (critiqueDuSilo ? facteurDeCritique(c, arme) : 1), brut: arme.degats, critique: critiqueDuSilo, guide: false, arme: arme.id, ...effetsDuTir(arme), silo: { cible: cibleDuTir.id, montee: ph.montee, tx: cibleDuTir.corps.x + dx, ty: cibleDuTir.corps.y + dy, leger: true, dx, dy } })
      ev.push({ type: 'silo', x: bx, y: by, cible: cibleDuTir.id, arme: arme.id })
      return
    }
    // (LA SURCHAUFFE : un tir de plus sur la même cible, ou la première — voir `Arme.surchauffe` ; comptée AVANT le rayon
    // concentré, qui la porte aussi — Keko, 10/12 : « il faut absolument corriger que Concentration annule Cohérence » :
    // le rayon partait avant elle, la Cohérence ne grandissait plus rien)
    let chauffe = 0
    if (arme.surchauffe !== undefined && cibleDuTir !== null) {
      const S = (m.surchauffes ??= {})
      const avant = S[arme.id]
      const n = avant !== undefined && avant.cible === cibleDuTir.id ? avant.n + 1 : 0
      S[arme.id] = { cible: cibleDuTir.id, n }
      chauffe = Math.min(1, (n * arme.surchauffe.pas) / arme.surchauffe.max)
    }
    // (UN LASER CONCENTRÉ : pas d'obus, un rayon accroché à la cible — voir `Arme.concentre`)
    if (arme.concentre !== undefined) {
      if (cibleDuTir === null) return
      const critique = critiqueSur(c, m, arme, cibleDuTir, () => tire(m.graine, m.prochainId, 12))
      m.prochainId++
      m.faisceaux = m.faisceaux.filter((f) => f.arme !== i)
      const chauffeDuRayon = arme.surchauffe === undefined ? 1 : 1 + chauffe * arme.surchauffe.max
      m.faisceaux.push({ arme: i, cible: cibleDuTir.id, nee: m.t, dps: (arme.degats * chauffeDuRayon * (critique ? facteurSur(c, m, arme, cibleDuTir) : 1)) / arme.concentre.duree })
      // (UN RAYON CRITIQUE DÉTONE à son départ, de `part` fois tout ce qu'il ronge — voir `Arme.detonation`)
      if (critique && arme.detonation !== undefined) exploser(c, m, cibleDuTir.corps.x, cibleDuTir.corps.y, { rayon: arme.detonation.rayon, degats: arme.degats * facteurSur(c, m, arme, cibleDuTir) * arme.detonation.part }, cibleDuTir, ev, arme.id, true)
      ev.push({ type: 'obus', x: bx, y: by, arme: arme.id, rayonVers: { x: cibleDuTir.corps.x, y: cibleDuTir.corps.y }, ...(chauffe > 0 ? { chauffe } : {}) })
      return
    }
    // (UNE TRAÇANTE TOUS LES `tous` TIRS — voir `Arme.tracante`)
    const tr = arme.tracante
    let trace = false
    if (tr !== undefined) {
      const ailes = c.alternance && arme.ajoutee !== true ? Math.max(1, c.armes.filter((b) => b.id === arme.id && b.ajoutee !== true).length) : 1
      const n = (m.tracantes[arme.id] ?? 0) + 1
      trace = n > tr.tous - ailes
      m.tracantes[arme.id] = n >= tr.tous ? 0 : n
    }
    const degatsDuTir = arme.degats * (trace ? tr!.facteur : 1)
    const surchauffe = arme.surchauffe === undefined ? 1 : 1 + chauffe * arme.surchauffe.max
    // (LE BOUT PORTANT : la part de la distance qui reste, de bord à bord — voir `Arme.boutPortant`)
    const pres = arme.boutPortant === undefined || cibleDuTir === null ? 0 : Math.max(0, Math.min(1, 1 - (Math.hypot(cibleDuTir.corps.x - v.x, cibleDuTir.corps.y - v.y) - rayonDe(c, cibleDuTir) - c.rayon) / Math.max(1, arme.portee)))
    const boutPortant = arme.boutPortant === undefined ? 1 : 1 + pres * arme.boutPortant.max
    // (EN GERBE : plusieurs obus à chaque tir, écartés — voir `Arme.gerbe`)
    const nGerbe = arme.gerbe?.nombre ?? 1
    for (let g = 0; g < nGerbe; g++) {
      const angle = vise + (tire(m.graine, m.prochainId, 11) - 0.5) * 2 * arme.dispersion + (nGerbe > 1 ? (g - (nGerbe - 1) / 2) * (arme.gerbe?.ecart ?? 0) : 0)
      const bo = arme.bouche
      const x0 = bo === undefined ? v.x + Math.cos(angle) * (c.rayon + 3) : v.x + Math.cos(v.cap) * bo.x - Math.sin(v.cap) * bo.y
      const y0 = bo === undefined ? v.y + Math.sin(angle) * (c.rayon + 3) : v.y + Math.sin(v.cap) * bo.x + Math.cos(v.cap) * bo.y
      // (le coup critique du labo : tiré du même hachage que la dispersion, sur une autre clé)
      const critique = chanceDeCritique(c, arme) > 0 && tire(m.graine, m.prochainId, 12) < probaDeCritique(chanceDeCritique(c, arme))
      m.obus.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(angle) * vitesseDuTir, vy: Math.sin(angle) * vitesseDuTir, vie: vieDuTir, degats: degatsDuTir * surchauffe * boutPortant * (critique ? facteurDeCritique(c, arme) : 1), ...(pres > 0 ? { pres } : {}), guide: arme.guide, arme: arme.id, critique, ...(chauffe > 0 ? { chauffe } : {}), ...(arme.infaillible === true && cibleDuTir !== null ? { verrou: cibleDuTir.id } : {}), ...effetsDuTir(arme), ...(trace ? { tracante: true } : {}), ...(arme.gatling === true ? { trait: true } : {}), ...(triangule ? { triangule: true } : {}), ...(arme.zigzag !== undefined && cibleDuTir !== null ? { guide: false, traque: { cible: cibleDuTir.id, nee: m.t, v0: vitesseDuTir, ...arme.zigzag, pas: arme.zigzag.pas * (0.7 + 0.6 * tire(m.graine, m.prochainId, 24)) } } : {}), ...(arme.napalm === undefined ? {} : { napalm: arme.napalm, vie0: vieDuTir }), ...(arme.plasma === undefined ? {} : { zone: arme.plasma, perce: [], vie0: vieDuTir }), ...(arme.cloche !== undefined ? { cloche: true, vie0: vieDuTir } : {}), ...(arme.minuterie !== undefined ? { minuterie: arme.minuterie.frein, vie0: vieDuTir } : {}), brut: degatsDuTir })
      if (g === 0) ev.push({ type: 'obus', x: x0, y: y0, arme: arme.id, ...(trace ? { tracante: true } : {}), ...(arme.gatling === true && cibleDuTir !== null ? { vers: bordVise(c, cibleDuTir, x0, y0) } : {}), ...(chauffe > 0 ? { chauffe } : {}), ...(pres > 0 ? { pres } : {}) })
    }
    // (DEUX TIRS DE CÔTÉ, PLUS PETITS — voir `Arme.cotes` : de la même bouche, à ± `angle` du tir, `part` de ses dégâts, une
    // balle `calibre` fois plus fine ; chacun son critique, sans verrou)
    const co = arme.cotes
    if (co !== undefined) {
      const bo = arme.bouche
      for (const s of [-1, 1]) {
        const angle = vise + s * co.angle
        const x0 = bo === undefined ? v.x + Math.cos(angle) * (c.rayon + 3) : v.x + Math.cos(v.cap) * bo.x - Math.sin(v.cap) * bo.y
        const y0 = bo === undefined ? v.y + Math.sin(angle) * (c.rayon + 3) : v.y + Math.sin(v.cap) * bo.x + Math.cos(v.cap) * bo.y
        const petite = { ...arme, degats: arme.degats * co.part }
        const critique = critiqueTire(c, m, arme)
        const effets = effetsDuTir(petite)
        m.obus.push({ id: m.prochainId++, x: x0, y: y0, vx: Math.cos(angle) * vitesseDuTir, vy: Math.sin(angle) * vitesseDuTir, vie: vieDuTir, degats: petite.degats * (critique ? facteurDeCritique(c, arme) : 1), guide: false, arme: arme.id, critique, ...effets, ...(effets.balle === undefined ? {} : { balle: { ...effets.balle, calibre: effets.balle.calibre * co.calibre } }), brut: petite.degats })
      }
    }
  })
  // les obus volent (les guidés tournent vers le rival le plus proche, à 3,5 rad/s), touchent le rival, s'écrasent sur une roche
  for (let i = m.obus.length - 1; i >= 0; i--) {
    const o = m.obus[i]
    o.vie -= dt
    traquer(m, o, dt)
    if (o.guide && m.ennemis.some((e) => choisissable(m, e))) {
      let cible = ennemiVerrouille(m) ?? m.ennemis.find((e) => choisissable(m, e))!
      if (m.verrou === null || cible.id !== m.verrou) for (const e of m.ennemis) if (choisissable(m, e) && Math.hypot(e.corps.x - o.x, e.corps.y - o.y) < Math.hypot(cible.corps.x - o.x, cible.corps.y - o.y)) cible = e
      const vit = Math.hypot(o.vx, o.vy)
      const voulu = Math.atan2(cible.corps.y - o.y, cible.corps.x - o.x)
      const ecart = ecartDAngle(Math.atan2(o.vy, o.vx), voulu)
      const cap = Math.atan2(o.vy, o.vx) + Math.sign(ecart) * Math.min(Math.abs(ecart), 3.5 * dt)
      o.vx = Math.cos(cap) * vit
      o.vy = Math.sin(cap) * vit
    }
    // (UN TIR INFAILLIBLE file droit vers l'insecte auquel il est accroché, là où il est ; plus près qu'un pas, il est sur
    // lui — la touche se fait plus bas, comme pour les autres)
    let bouge = true
    if (o.verrou !== undefined) {
      const e = m.ennemis.find((x) => x.id === o.verrou)
      if (e === undefined) delete o.verrou
      else {
        const dx = e.corps.x - o.x
        const dy = e.corps.y - o.y
        const d = Math.hypot(dx, dy)
        const vit = Math.hypot(o.vx, o.vy)
        // (… SUR SON BORD, PAS EN SON CENTRE — Keko, 30/11 : « quand je cible les astéroïdes avec la mitraillette, ça vise pile
        // au centre au lieu de frapper la bordure » : arrivé à un pas de son bord, il s'y pose, du côté d'où il vient ; la
        // touche se fait là — un grand rocher se frappe sur sa roche)
        const bord = rayonDe(c, e)
        if (d - bord <= vit * dt) (o.x = e.corps.x - (dx / Math.max(d, 1e-6)) * Math.min(bord, d)), (o.y = e.corps.y - (dy / Math.max(d, 1e-6)) * Math.min(bord, d)), (bouge = false)
        else (o.vx = (dx / d) * vit), (o.vy = (dy / d) * vit)
        // (il ne meurt pas en route vers elle)
        o.vie = Math.max(o.vie, dt)
      }
    }
    // (EN GRAPPE : au sommet de sa cloche, il lâche ses mini-obus, qui retombent avec lui autour de son point de chute —
    // voir `Arme.grappe`)
    const gr = o.grappe
    if (gr !== undefined && o.cloche === true && o.vie0 !== undefined && o.vie <= o.vie0 / 2 && o.zone !== undefined) {
      delete o.grappe
      const reste = Math.max(o.vie, 0.01)
      const cx = o.x + o.vx * reste
      const cy = o.y + o.vy * reste
      const a0 = tire(m.graine, o.id, 72) * Math.PI * 2
      for (let k = 0; k < gr.nombre; k++) {
        const an = a0 + (k / gr.nombre) * Math.PI * 2
        const tx = cx + Math.cos(an) * o.zone.rayon * gr.ecart
        const ty = cy + Math.sin(an) * o.zone.rayon * gr.ecart
        const mini: Obus = { ...o, id: m.prochainId++, vx: (tx - o.x) / reste, vy: (ty - o.y) / reste, vie: reste, degats: o.degats * gr.part, zone: { rayon: o.zone.rayon * gr.zone, degats: o.zone.degats * gr.part, ...(o.zone.coeur === undefined ? {} : { coeur: { ...o.zone.coeur, rayon: o.zone.coeur.rayon * gr.zone } }) }, taille: 0.6 }
        delete mini.verrou
        delete mini.onde
        m.obus.push(mini)
      }
      ev.push({ type: 'grappe', x: o.x, y: o.y, vie0: o.vie0 })
    }
    // (L'IMPLOSION : à la fin de sa cloche, il aspire vers son point de chute — voir `Arme.implosion`)
    const im = o.implosion
    if (im !== undefined && o.cloche === true && o.zone !== undefined && o.vie <= im.duree && o.vie > 0) {
      const reste = Math.max(o.vie, dt)
      const cx = o.x + o.vx * reste
      const cy = o.y + o.vy * reste
      const R_ = o.zone.rayon * im.etendue
      if (im.partie !== true) (im.partie = true), ev.push({ type: 'implosion', x: cx, y: cy, rayon: R_, duree: reste })
      for (const e of m.ennemis) {
        if (e.pv <= 0 || e.grand === true || e.asteroide !== undefined) continue
        const dx = cx - e.corps.x
        const dy = cy - e.corps.y
        const d = Math.hypot(dx, dy)
        const rc = o.zone.rayon * im.part
        if (d > R_ + rayonDe(c, e) || d <= rc) continue
        if (e.implose !== undefined && e.implose.obus !== o.id && m.t - e.implose.depuis < 1) continue
        if (e.implose?.obus !== o.id) e.implose = { obus: o.id, depuis: m.t }
        // (le chemin jusqu'au bord de `rc`, couvert à vitesse égale d'ici l'explosion)
        const pas = (d - rc) * Math.min(1, dt / reste)
        ;(e.corps.x += (dx / d) * pas), (e.corps.y += (dy / d) * pas)
      }
    }
    const ox = o.x
    const oy = o.y
    // (une grenade à retardement freine — voir `Arme.minuterie`)
    if (o.minuterie !== undefined) {
      const f = Math.exp(-o.minuterie * dt)
      o.vx *= f
      o.vy *= f
      // (TÉLÉGUIDÉE : elle file vers l'insecte le plus proche, jamais sous sa vitesse de chasse ; au contact, elle explose —
      // voir `Arme.teleguidage`)
      const tg = o.teleguidage
      // (LA MINE — voir `Arme.amorce` : au bout de sa minuterie, elle s'arme, à l'arrêt, plus forte)
      const am = o.amorce
      if (am !== undefined && am.armee !== true && o.vie <= 0) {
        am.armee = true
        o.vie = am.duree
        o.vie0 = am.duree
        o.vx = 0
        o.vy = 0
        o.degats = Math.max(1, Math.round(o.degats * am.bonus))
        if (o.zone !== undefined) o.zone = { ...o.zone, degats: Math.max(1, Math.round(o.zone.degats * am.bonus)) }
        ev.push({ type: 'balisePosee', x: o.x, y: o.y, arme: o.arme })
      }
      if (am?.armee === true && o.zone !== undefined && o.vie > 0) {
        // (elle explose dès qu'un insecte est dans sa zone — les roches masquées passent sans la déclencher, voir `choisissable`)
        // (… DANS SA ZONE DE DÉTECTION, PLUS PETITE QUE L'EXPLOSION — Keko, 01/12 : « le moindre ennemi qui met un pied dedans
        // explose, et ses copains à côté ne subissent pas de dégâts » : le bord de l'insecte à `DETECTION_DE_LA_MINE` de la
        // zone ; ceux qui le suivent ont le temps d'entrer)
        const zr = o.zone.rayon
        const declencheur = m.ennemis.find((e) => choisissable(m, e) && Math.hypot(e.corps.x - o.x, e.corps.y - o.y) - rayonDe(c, e) <= zr * DETECTION_DE_LA_MINE)
        if (declencheur !== undefined) {
          o.vie = 0
          // (LE CHAPELET part vers lui : la ligne le traverse)
          if (o.chapelet !== undefined && o.chapelet.cap === undefined) o.chapelet = { ...o.chapelet, cap: Math.atan2(declencheur.corps.y - o.y, declencheur.corps.x - o.x) }
        } else if (tg !== undefined) {
          // (TÉLÉGUIDÉE, elle guette : immobile tant que personne n'est à sa vue, puis elle suit le plus proche)
          let proie: Ennemi | null = null
          let dp = zr * VUE_DE_LA_MINE
          for (const e of m.ennemis) {
            if (!choisissable(m, e)) continue
            const d = Math.hypot(e.corps.x - o.x, e.corps.y - o.y) - rayonDe(c, e)
            if (d < dp) (dp = d), (proie = e)
          }
          const dd = proie === null ? 0 : Math.hypot(proie.corps.x - o.x, proie.corps.y - o.y) || 1
          o.vx = proie === null ? 0 : ((proie.corps.x - o.x) / dd) * tg.vitesse
          o.vy = proie === null ? 0 : ((proie.corps.y - o.y) / dd) * tg.vitesse
        }
      }
      if (tg !== undefined && o.vie > 0 && am?.armee !== true) {
        // (CHACUNE SA PROIE, CHACUNE SON CHEMIN — Keko, 01/12 : « elles ont tendance à se superposer et à ne faire qu'une ;
        // que chacune ait son chemin » : parties ensemble, elles visaient toutes le même insecte, le plus proche, en ligne
        // droite. Une grenade GARDE sa proie tant qu'elle vit ; elle en prend une que les autres grenades ne chassent pas,
        // s'il y en a, sinon la plus proche ; et elle y va EN COURBE, d'un côté ou de l'autre, qui se redresse en arrivant)
        let proie: Ennemi | null = tg.cible === undefined ? null : (m.ennemis.find((e) => e.id === tg.cible) ?? null)
        if (proie === null) {
          const prises = new Set<number>()
          for (const g of m.obus) if (g !== o && g.teleguidage?.cible !== undefined) prises.add(g.teleguidage.cible)
          let dp = Infinity
          // (les insectes libres d'abord, puis les insectes pris, puis les roches masquées — voir `choisissable`)
          for (const passe of [0, 1, 2]) {
            if (proie !== null) break
            for (const e of m.ennemis) {
              if (passe < 2 && !choisissable(m, e)) continue
              if (passe === 0 && prises.has(e.id)) continue
              const d = Math.hypot(e.corps.x - o.x, e.corps.y - o.y)
              if (d < dp) (dp = d), (proie = e)
            }
          }
          if (proie !== null) {
            tg.cible = proie.id
            tg.courbe = (tire(m.graine, o.id, 73) < 0.5 ? -1 : 1) * (0.25 + 0.25 * tire(m.graine, o.id, 74))
          }
        }
        if (proie !== null) {
          const dp = Math.hypot(proie.corps.x - o.x, proie.corps.y - o.y) || 1
          if (dp <= rayonDe(c, proie) + 2) o.vie = 0
          else {
            const vit = Math.max(tg.vitesse, Math.hypot(o.vx, o.vy))
            const an = Math.atan2(proie.corps.y - o.y, proie.corps.x - o.x) + (tg.courbe ?? 0) * Math.min(1, Math.max(0, (dp - 10) / 50))
            o.vx = Math.cos(an) * vit
            o.vy = Math.sin(an) * vit
          }
        }
      }
    }
    // (UNE MINE COLLÉE suit son insecte ; mort, elle reste là où il était — voir `Arme.ventouse`)
    if (o.collee !== undefined) {
      const porteur = m.ennemis.find((e) => e.id === o.collee!.cible)
      if (porteur !== undefined) (o.x = porteur.corps.x + o.collee.dx), (o.y = porteur.corps.y + o.collee.dy)
    }
    // (UN MISSILE DE SILO garde l'œil sur sa cible ; monté, il retombe sur elle — morte, là où elle était : voir `Arme.silo`)
    if (o.silo !== undefined) {
      const sc = o.silo
      const cible = m.ennemis.find((e) => e.id === sc.cible)
      if (cible !== undefined) (sc.tx = cible.corps.x + (sc.dx ?? 0)), (sc.ty = cible.corps.y + (sc.dy ?? 0))
      if ((o.vie0 ?? 0) - o.vie >= sc.montee) (o.x = sc.tx), (o.y = sc.ty), (o.vx = 0), (o.vy = 0)
    }
    if (bouge) {
      o.x += o.vx * dt
      o.y += o.vy * dt
    }
    // (SA COURSE LAISSE UN SILLON — voir `Arme.sillon` : un segment par pas, au sillon de la balle)
    if (o.sillon !== undefined && (o.x !== ox || o.y !== oy)) {
      let si = m.sillons.find((x) => x.balle === o.id)
      if (si === undefined) {
        si = { arme: o.arme, balle: o.id, segments: [], nee: m.t, duree: o.sillon.duree, dps: o.sillon.dps, largeur: o.sillon.largeur, ...(o.sillon.gel === undefined ? {} : { gel: o.sillon.gel }), ...(o.sillon.electrocution === undefined ? {} : { electrocution: o.sillon.electrocution }) }
        m.sillons.push(si)
        ev.push({ type: 'sillon', x: ox, y: oy, gel: o.sillon.gel !== undefined, electrique: o.sillon.electrocution !== undefined })
      }
      si.segments.push({ x0: ox, y0: oy, x1: o.x, y1: o.y })
    }
    let fini = o.vie <= 0
    let eclate = false
    // (CE QU'UN OBUS PEUT TOUCHER : les insectes, ET LES ROCHES QUI DÉRIVENT même masquées — Keko, 20/11 : « je tire sur un
    // ennemi, il y a un astéroïde entre moi et l'ennemi, et mon projectile traverse l'astéroïde comme s'il n'était pas
    // là » : `rochesMasquees` ne retire les roches qu'au choix des cibles ; sur la course du tir, elles sont là — le
    // napalm passe au-dessus, comme d'un insecte)
    const touchables = m.ennemis
    // (LE VERROU NE CHANGE PAS CE QUI EST TOUCHÉ — Keko, 23/11 : un tir vers l'ennemi verrouillé a survolé un temps tout le
    // reste jusqu'à lui ; « finalement, c'est une mauvaise idée : si des ennemis sont entre l'ennemi verrouillé et le joueur,
    // ils arrêtent le projectile, comme c'était avant »)
    const abattre = (e: Ennemi): void => abattreLEnnemi(c, m, e, ev)
    // (une boule de napalm ne touche rien en vol : elle passe au-dessus ; à terre, elle devient une flaque)
    if (fini && o.napalm !== undefined) {
      const { rebonds, gouttes, eruption, ...nap } = o.napalm
      const idF = m.prochainId++
      m.flaques.push({ arme: o.arme, id: idF, x: o.x, y: o.y, nee: m.t, ...nap, irreguliere: true, critique: true })
      ev.push({ type: 'flaque', x: o.x, y: o.y, rayon: o.napalm.rayon })
      // (L'ÉRUPTION : une colonne de feu jaillit de la flaque à l'impact, et frappe ce qui est sur elle — voir
      // `Arme.napalm.eruption`)
      if (eruption !== undefined) {
        const a = c.armes.find((x) => x.napalm !== undefined)
        for (const e of [...m.ennemis]) {
          if (e.pv <= 0 || Math.hypot(e.corps.x - o.x, e.corps.y - o.y) > o.napalm.rayon * formeDeLaFlaque(idF, Math.atan2(e.corps.y - o.y, e.corps.x - o.x)) + rayonDe(c, e) * 0.5) continue
          const critique = a !== undefined && critiqueTire(c, m, a, e)
          blesser(m, e, Math.max(1, Math.round(o.napalm.dps * eruption.part)) * (critique && a !== undefined ? facteurSur(c, m, a, e) : 1), a?.id)
          brulerAuContact(c, m, e, o.napalm.brulure, o.napalm.dpsBrulure)
          if (critique) allumerUneTorche(c, m, e)
          ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique })
          if (e.pv <= 0) abattre(e)
        }
        ev.push({ type: 'eruption', x: o.x, y: o.y, rayon: o.napalm.rayon })
      }
      // (LE GALET : elle repart droit devant, plus bas — voir `Arme.napalm.rebonds`)
      if (rebonds !== undefined && rebonds.nombre > 0) {
        const vv = Math.hypot(o.vx, o.vy)
        const [ux, uy] = vv > 1e-6 ? [o.vx / vv, o.vy / vv] : [Math.cos(tire(m.graine, o.id, 51) * Math.PI * 2), Math.sin(tire(m.graine, o.id, 51) * Math.PI * 2)]
        m.obus.push({ ...o, id: m.prochainId++, vx: (ux * rebonds.distance) / rebonds.duree, vy: (uy * rebonds.distance) / rebonds.duree, vie: rebonds.duree, napalm: { ...o.napalm, rebonds: { ...rebonds, nombre: rebonds.nombre - 1 } }, vie0: rebonds.duree })
      }
      // (LES ÉCLABOUSSURES : trois gouttes de son bord, chacune sur l'ennemi le plus proche d'elle — voir `Arme.napalm.gouttes`)
      if (gouttes !== undefined) {
        const iA = c.armes.findIndex((a) => a.napalm !== undefined)
        const a0 = tire(m.graine, idF, 33) * Math.PI * 2
        for (let k = 0; k < gouttes.nombre; k++) {
          const an = a0 + (k / gouttes.nombre) * Math.PI * 2
          const r0 = o.napalm.rayon * 0.8 * formeDeLaFlaque(idF, an)
          const [x0, y0] = [o.x + Math.cos(an) * r0, o.y + Math.sin(an) * r0]
          let proche: Ennemi | undefined
          // (… HORS DE LA FLAQUE : ceux qui y sont y brûlent déjà)
          const dedans = (e: Ennemi): boolean => Math.hypot(e.corps.x - o.x, e.corps.y - o.y) <= o.napalm!.rayon * formeDeLaFlaque(idF, Math.atan2(e.corps.y - o.y, e.corps.x - o.x))
          for (const e of m.ennemis) if (e.pv > 0 && choisissable(m, e) && !dedans(e) && Math.hypot(e.corps.x - x0, e.corps.y - y0) <= gouttes.portee + rayonDe(c, e) && (proche === undefined || Math.hypot(e.corps.x - x0, e.corps.y - y0) < Math.hypot(proche.corps.x - x0, proche.corps.y - y0))) proche = e
          const [x1, y1] = proche !== undefined ? [proche.corps.x, proche.corps.y] : [o.x + Math.cos(an) * (r0 + 20), o.y + Math.sin(an) * (r0 + 20)]
          ;(m.gouttes ??= []).push({ id: m.prochainId++, arme: iA, x0, y0, x: x0, y: y0, t0: m.t, duree: gouttes.duree, cible: proche?.id ?? null, x1, y1, degats: Math.max(1, Math.round(o.napalm.dps * gouttes.part)), brulure: o.napalm.brulure, dpsBrulure: o.napalm.dpsBrulure })
        }
      }
    }
    // (UN ÉCLAT QUI TRAVERSE : il touche tout ce qu'il croise, une fois chacun, et continue)
    if (!fini && o.perce !== undefined) {
      // (UNE BALLE DE RAILGUN — voir `Arme.balle` : tout ce que sa course du pas a croisé, dans l'ordre où elle l'a croisé)
      const ba = o.balle
      const croises = ba === undefined ? touchables : touchables.filter((e) => !o.perce!.includes(e.id) && distanceAuSegment(e.corps.x, e.corps.y, ox, oy, o.x, o.y) <= rayonDe(c, e) + ba.calibre).sort((p, q) => Math.hypot(p.corps.x - ox, p.corps.y - oy) - Math.hypot(q.corps.x - ox, q.corps.y - oy))
      for (const e of [...croises]) {
        if (o.perce.includes(e.id) || (ba === undefined && Math.hypot(e.corps.x - o.x, e.corps.y - o.y) > rayonDe(c, e) + 1.5)) continue
        o.perce.push(e.id)
        // (UN TIR INFAILLIBLE QUI TRAVERSE lâche sa cible une fois sur elle, et file droit — voir `Arme.perforant`)
        if (o.verrou === e.id) delete o.verrou
        if (o.gel !== undefined) geler(c, m, e, o.gel.duree, o.gel.ralenti, ev, true)
        if (o.brule !== undefined) enflammer(c, m, e, o.brule)
        // (… ET IL RONGE — Keko, 24/11 : « l'élément s'applique à toutes les variations » : les balles perforantes de
        // l'escorte acide ne rongeaient rien)
        if (o.ronge !== undefined) ronger(c, m, e, { ...o.ronge, dps: 0 }, ev)
        if (o.electrocution !== undefined) electrocuter(c, m, e, o.electrocution, ev, true)
        const coup = coupDObus(c, m, o, e)
        blesser(m, e, coup.degats, o.arme)
        if (coup.critique) designer(m, e, o.designation, ev)
        // (UN CRITIQUE QUI EXÉCUTE abat net ce qui n'est ni grand ni roche — voir `Arme.execute` ; s'il en réchappait, la page
        // le montre)
        if (coup.critique && o.execute === true && e.asteroide === undefined && e.grand !== true && e.pv > 0) {
          blesser(m, e, e.pv, o.arme)
          ev.push({ type: 'execution', x: e.corps.x, y: e.corps.y, rayon: rayonDe(c, e) })
        }
        ev.push({ type: 'ennemiTouche', id: e.id, x: ba === undefined ? o.x : e.corps.x, y: ba === undefined ? o.y : e.corps.y, critique: coup.critique })
        if (coup.critique) riposter(c, m, o, e, ev)
        if (coup.critique) rebondir(c, m, o, e, ev)
        // (la balle perd une part de ses dégâts ; ses éclats partent de l'insecte traversé)
        if (ba !== undefined) {
          ev.push({ type: 'balleTraverse', x: e.corps.x, y: e.corps.y, cap: Math.atan2(o.vy, o.vx) })
          if (o.fragments !== undefined) fragmenter(m, e.corps.x, e.corps.y, o.fragments, e, { ...(o.gel === undefined ? {} : { gel: o.gel }), ...(o.brule === undefined ? {} : { brule: o.brule }), ...(o.electrocution === undefined ? {} : { electrocution: o.electrocution }) })
          o.degats = Math.max(1, Math.round(o.degats * ba.part))
        }
        if (e.pv <= 0) abattre(e)
        // (LE DERNIER QU'IL PEUT TRAVERSER L'ARRÊTE — voir `Arme.traverse`)
        if (o.traverse !== undefined && o.perce.length >= o.traverse) {
          fini = true
          break
        }
      }
    }
    // (un obus en cloche non plus : il passe au-dessus — voir `Arme.cloche`)
    if (!fini && o.napalm === undefined && o.cloche !== true && o.minuterie === undefined && o.perce === undefined && o.collee === undefined && o.silo === undefined) {
      for (const e of touchables) {
        if (o.deja?.includes(e.id) === true || Math.hypot(e.corps.x - o.x, e.corps.y - o.y) > rayonDe(c, e) + 1.5) continue
        fini = true
        // (un éclat de glace gèle ce qu'il touche — avant le coup : mort, il vole en éclats)
        if (o.gel !== undefined) geler(c, m, e, o.gel.duree, o.gel.ralenti, ev, true)
        if (o.brule !== undefined) enflammer(c, m, e, o.brule)
        if (o.ronge !== undefined) ronger(c, m, e, { ...o.ronge, dps: 0 }, ev)
        if (o.electrocution !== undefined) electrocuter(c, m, e, o.electrocution, ev, true)
        const coup = coupDObus(c, m, o, e)
        blesser(m, e, coup.degats, o.arme)
        if (coup.critique) designer(m, e, o.designation, ev)
        if (coup.critique && o.execute === true && e.asteroide === undefined && e.grand !== true && e.pv > 0) {
          blesser(m, e, e.pv, o.arme)
          ev.push({ type: 'execution', x: e.corps.x, y: e.corps.y, rayon: rayonDe(c, e) })
        }
        ev.push({ type: 'ennemiTouche', id: e.id, x: o.x, y: o.y, critique: coup.critique })
        // (UN COUP CRITIQUE RIPOSTE, s'il a survécu — voir `Arme.riposte`)
        if (coup.critique) riposter(c, m, o, e, ev)
        if (coup.critique) rebondir(c, m, o, e, ev)
        // (… OU LES AUTRES TOURELLES TIRENT AVEC ELLE — voir `Arme.pose.coordination`)
        if (coup.critique) coordonner(c, m, o, e, ev)
        // (… OU COLLE UNE MINE — voir `Arme.ventouse`)
        if (coup.critique) coller(c, m, o, e)
        // (UN COUP CRITIQUE DÉTONE autour de l'insecte touché — rebonds compris — voir `Arme.detonation`)
        if (coup.critique && o.detonation !== undefined) exploser(c, m, e.corps.x, e.corps.y, { rayon: o.detonation.rayon, degats: coup.degats * o.detonation.part }, e, ev, o.arme, true)
        if (e.pv <= 0) abattre(e)
        // (LE RICOCHET : il repart vers l'ennemi le plus proche, affaibli — voir `Arme.ricochet`)
        if (o.rebonds !== undefined && o.rebonds.n > 0) {
          let suite: Ennemi | null = null
          let ds = o.rebonds.portee
          for (const f of m.ennemis) {
            // (IL PEUT REVENIR SUR UN INSECTE DÉJÀ TOUCHÉ, PAS SUR CELUI QU'IL QUITTE — Keko, 23/11 : « permettre au laser de
            // retoucher une cible déjà touchée, du moment qu'elle est différente de la précédente ; ça distingue bien
            // l'attaque de la chaîne d'éclair » : il ne les excluait plus tous)
            // (… LA DISTANCE SE PREND DU CENTRE DE L'INSECTE QU'IL QUITTE, pas de la balle — 30/11 : la balle s'arrête maintenant
            // sur son bord, côté d'où elle vient, voir `Obus.verrou` ; mesuré de là, elle revenait en arrière)
            if (f === e || !choisissable(m, f)) continue
            const d = Math.hypot(f.corps.x - e.corps.x, f.corps.y - e.corps.y)
            if (d < ds) (ds = d), (suite = f)
          }
          // (… puis, sans insecte, la roche masquée la plus proche — voir `choisissable`)
          if (suite === null)
            for (const f of m.ennemis) {
              if (f === e) continue
              const d = Math.hypot(f.corps.x - e.corps.x, f.corps.y - e.corps.y)
              if (d < ds) (ds = d), (suite = f)
            }
          if (suite !== null) {
            // (SA ZONE ÉCLATE À CHAQUE IMPACT, REBONDS COMPRIS — la carte « Impulsion » avec le ricochet : il partait sans
            // éclater ; la zone s'affaiblit avec lui)
            if (o.zone !== undefined) {
              exploser(c, m, o.x, o.y, o.zone, e, ev, o.arme)
              o.zone = { ...o.zone, degats: o.zone.degats * o.rebonds.part }
            }
            fini = false
            const vit = Math.hypot(o.vx, o.vy) || 1
            const dv = Math.hypot(suite.corps.x - o.x, suite.corps.y - o.y) || 1
            o.vx = ((suite.corps.x - o.x) / dv) * vit
            o.vy = ((suite.corps.y - o.y) / dv) * vit
            o.verrou = suite.id
            o.deja = [e.id]
            // (CHAQUE REBOND TIRE SON PROPRE COUP CRITIQUE — Keko, 23/11 : « chaque ricochet qui fait un coup critique a une
            // chance de déclencher la détonation ; avec un seul tir, on peut déclencher autant de détonations que de
            // ricochets » : le critique était tiré une fois au départ, et tous les rebonds le suivaient ; il repart de ses
            // dégâts sans critique, affaiblis)
            if (o.brut !== undefined) {
              const a = c.armes.find((x) => x.id === o.arme)
              o.brut *= o.rebonds.part
              o.critique = critiqueTire(c, m, a)
              o.degats = o.brut * (o.critique ? facteurDeCritique(c, a) : 1)
            } else o.degats *= o.rebonds.part
            o.rebonds = { ...o.rebonds, n: o.rebonds.n - 1 }
            o.vie = Math.max(o.vie, 0.4)
            ev.push({ type: 'obus', x: o.x, y: o.y, arme: o.arme })
            break
          }
        }
        // (UN OBUS DE L'OBUSIER QUI ÉCLATE AU CONTACT — ses drones — porte aussi son élément sur toute sa zone, et sa réplique)
        if (o.zone !== undefined && o.embrase === true) elementsDansLaZone(c, m, o, o.x, o.y, o.zone.rayon, ev)
        if (o.zone !== undefined) {
          const critiques = exploser(c, m, o.x, o.y, o.zone, e, ev, o.arme)
          souffler(c, m, o, o.x, o.y, e, ev)
          repliquer(m, o, critiques)
          for (const x of critiques) designer(m, x, o.designation, ev)
        }
        if (o.zone !== undefined && o.fragments !== undefined) fragmenter(m, o.x, o.y, o.fragments, e, { ...(o.gel === undefined ? {} : { gel: o.gel }), ...(o.brule === undefined ? {} : { brule: o.brule }), ...(o.electrocution === undefined ? {} : { electrocution: o.electrocution }) })
        // (UN ÉCLAT QUI SE BRISE : ses petits fragments filent en cône derrière l'insecte, sans le retoucher)
        if (o.eclatement !== undefined) {
          const ec = o.eclatement
          const cap = Math.atan2(o.vy, o.vx)
          // (une seule liste pour tous les fragments d'un éclat : un insecte n'en prend qu'un coup, même s'il est dans tout le cône)
          const dejaTouches = [e.id]
          for (let k = 0; k < ec.nombre; k++) {
            const an = cap + (ec.nombre === 1 ? 0 : (k / (ec.nombre - 1) - 0.5) * ec.cone)
            m.obus.push({ id: m.prochainId++, x: o.x, y: o.y, vx: Math.cos(an) * ec.vitesse, vy: Math.sin(an) * ec.vitesse, vie: ec.vie, degats: ec.degats, guide: false, arme: 'fragment', perce: dejaTouches, ...(o.gel === undefined ? {} : { gel: o.gel }) })
          }
          ev.push({ type: 'eclatement', x: o.x, y: o.y, cap })
        }
        eclate = true
        break
      }
    }
    // (LES ARMES ENTAMENT LES ROCHES — Keko, 12/11 : l'obus qui s'écrase sur une roche l'abîme de ses dégâts ; brisée
    // ainsi, elle ne rend que sa part forée — l'obus en cloche passe au-dessus)
    if (!fini && o.cloche !== true && o.minuterie === undefined && o.collee === undefined && o.silo === undefined) {
      const a = asteroidesVisibles(c, m, o.x, o.y, c.champ.rayonMax + 2).find((r) => Math.hypot(o.x - r.x, o.y - r.y) <= r.rayon)
      if (a !== undefined) {
        fini = true
        abimerLaRoche(c, m, { x: o.x, y: o.y, force: 0, asteroide: a.id }, o.degats, ev)
      }
    }
    // (un mini-missile au bout de sa course explose aussi, là où il est — et l'orbe de plasma, c'est là qu'elle éclate)
    // (le test disait `!fini`, et `fini` est vrai dès que la course est finie : il n'explosait jamais — 16/11)
    if (o.vie <= 0 && o.zone !== undefined && !eclate) {
      // (UN TIR QUI NE TOUCHE RIEN EN VOL — l'obus en cloche, la grenade à retardement — enflamme et gèle TOUTE SA ZONE :
      // sans contact, le feu et le gel de ses cartes ne prendraient nulle part)
      if (o.cloche === true || o.minuterie !== undefined || o.embrase === true || o.collee !== undefined || o.silo !== undefined) elementsDansLaZone(c, m, o, o.x, o.y, o.zone.rayon, ev)
      // (LE MISSILE DU SILO FRAPPE SA CIBLE D'UN COUP DIRECT, comme un missile qui la touche — Keko, 10/12 — : ses dégâts, son
      // critique, la Ventouse, la Détonation ; puis l'explosion, sans elle, comme au contact)
      const visee = o.silo?.leger === true ? m.ennemis.find((e) => e.id === o.silo!.cible && e.pv > 0 && Math.hypot(e.corps.x - o.x, e.corps.y - o.y) <= rayonDe(c, e) + 1.5) : undefined
      if (visee !== undefined) {
        const coup = coupDObus(c, m, o, visee)
        blesser(m, visee, coup.degats, o.arme)
        if (coup.critique) designer(m, visee, o.designation, ev)
        ev.push({ type: 'ennemiTouche', id: visee.id, x: o.x, y: o.y, critique: coup.critique })
        if (coup.critique) coller(c, m, o, visee)
        if (coup.critique && o.detonation !== undefined) exploser(c, m, visee.corps.x, visee.corps.y, { rayon: o.detonation.rayon, degats: coup.degats * o.detonation.part }, visee, ev, o.arme, true)
        if (visee.pv <= 0) abattreLEnnemi(c, m, visee, ev)
      }
      const critiques = exploser(c, m, o.x, o.y, o.zone, visee ?? null, ev, o.arme)
      // (LE SILO FRAPPE PLUS FORT QU'UN MISSILE, ET ÇA SE VOIT — Keko, 27/11 : son impact a son événement, que la page
      // ajoute à l'explosion du missile)
      if (o.silo !== undefined && o.silo.leger !== true) ev.push({ type: 'impactDuSilo', x: o.x, y: o.y, rayon: o.zone.rayon })
      souffler(c, m, o, o.x, o.y, visee ?? null, ev)
      // (L'ÉTOURDISSEMENT : les critiques de l'explosion seule — pas ses éclats — voir `Arme.etourdissement`)
      const et = o.etourdissement
      if (et !== undefined) for (const e of critiques) if (m.ennemis.includes(e)) figer(c, m, e, et.duree, 'etourdi', ev)
      if (o.fragments !== undefined) fragmenter(m, o.x, o.y, o.fragments, null, { ...(o.gel === undefined ? {} : { gel: o.gel }), ...(o.brule === undefined ? {} : { brule: o.brule }), ...(o.electrocution === undefined ? {} : { electrocution: o.electrocution }) })
      repliquer(m, o, critiques)
      // (LE CHAPELET : la suivante attend un peu plus loin dans le sens de la grenade, plus petite — voir `Arme.chapelet` ;
      // le sens est pris à la première, de sa vitesse freinée, sinon du vaisseau vers elle)
      const ch = o.chapelet
      if (ch !== undefined && ch.nombre > 0) {
        const cap = ch.cap ?? (Math.hypot(o.vx, o.vy) > 1e-6 ? Math.atan2(o.vy, o.vx) : Math.atan2(o.y - m.vaisseau.y, o.x - m.vaisseau.x))
        const pas = o.zone.rayon * ch.ecart
        const premiere = o.echo !== true
        const suivante: Obus = {
          ...o,
          id: m.prochainId++,
          x: o.x + Math.cos(cap) * pas,
          y: o.y + Math.sin(cap) * pas,
          vx: 0,
          vy: 0,
          vie: ch.delai,
          vie0: ch.delai,
          echo: true,
          chapelet: { ...ch, nombre: ch.nombre - 1, cap },
          // (la part se prend sur la PREMIÈRE ; la taille, sur la précédente ; des dégâts entiers — jamais de virgule au vortex)
          ...(premiere ? { degats: Math.max(1, Math.round(o.degats * ch.part)) } : {}),
          zone: { ...o.zone, rayon: o.zone.rayon * ch.taille, ...(premiere ? { degats: Math.max(1, Math.round(o.zone.degats * ch.part)) } : {}) },
        }
        delete suivante.teleguidage
        delete suivante.verrou
        // (une explosion suivante n'est pas une mine — voir `Arme.amorce`)
        delete suivante.amorce
        m.obus.push(suivante)
      }
      // (L'ONDE DE CHOC part de l'explosion — voir `Arme.onde`)
      const od = o.onde
      if (od !== undefined) {
        m.ondes.push({ x: o.x, y: o.y, nee: m.t, portee: o.zone.rayon * od.portee, duree: od.duree, degats: o.zone.degats * od.part, arme: o.arme, deja: [], ...(o.brule === undefined ? {} : { brule: o.brule }), ...(o.gel === undefined ? {} : { gel: o.gel }), ...(o.electrocution === undefined ? {} : { electrocution: o.electrocution }) })
        ev.push({ type: 'ondeDeChoc', x: o.x, y: o.y, portee: o.zone.rayon * od.portee, duree: od.duree })
      }
    }
    if (fini) m.obus.splice(i, 1)
  }

  // LES BOMBES volent, puis éclatent — au bout de leur vie, ou au contact d'une roche ou d'un rival
  for (let i = m.bombes.length - 1; i >= 0; i--) {
    const b = m.bombes[i]
    b.vie -= dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    let eclate = b.vie <= 0
    if (!eclate) eclate = m.ennemis.some((e) => Math.hypot(e.corps.x - b.x, e.corps.y - b.y) <= rayonDe(c, e) + 3)
    if (!eclate) eclate = asteroidesVisibles(c, m, b.x, b.y, c.champ.rayonMax + 3).some((a) => Math.hypot(b.x - a.x, b.y - a.y) <= a.rayon + 1)
    if (!eclate) continue
    m.bombes.splice(i, 1)
    ev.push({ type: 'explosion', x: b.x, y: b.y, rayon: c.bombe.rayon })
    for (const a of asteroidesVisibles(c, m, b.x, b.y, c.bombe.rayon + c.champ.rayonMax)) if (Math.hypot(b.x - a.x, b.y - a.y) - a.rayon <= c.bombe.rayon) eclaterLaRoche(c, m, a, ev)
    for (const e of [...m.ennemis]) {
      if (Math.hypot(e.corps.x - b.x, e.corps.y - b.y) > c.bombe.rayon + rayonDe(c, e)) continue
      blesser(m, e, c.bombe.degats, 'bombe')
      ev.push({ type: 'ennemiTouche', id: e.id, x: e.corps.x, y: e.corps.y, critique: false })
      if (e.pv <= 0) abattreLEnnemi(c, m, e, ev)
    }
  }
  propagerLElectrocution(c, m, ev)
  appelerLaFoudre(c, m, ev)
  propagerLeFeu(c, m, dt, ev)
  menerLAuraGlaciale(c, m, ev)
  majorerParLAcide(c, m, avantLAcide, ev)
  // (TROPHÉE, la relique : un ennemi tué ce pas, frappé d'un critique ce pas, LÂCHE SES CRISTAUX UNE SECONDE FOIS — Keko, 12/12 :
  // « un petit cristal de plus, c'est pas fou ; ça dépend de l'ennemi ? » ; voir `ConfigVaisseau.trophee`)
  if (c.trophee > 0 && c.invasion.active) {
    const critiques = new Set(ev.filter((x) => x.type === 'ennemiTouche' && x.critique).map((x) => (x as { id: number }).id))
    for (const x of ev)
      if (x.type === 'ennemiDetruit' && x.compte && critiques.has(x.id) && (x.butin ?? 0) > 0)
        gemmesDuButin(c, (x.butin ?? 0) * c.trophee).forEach((valeur, i) => {
          const an = tire(x.id, 61, i) * Math.PI * 2
          m.pepites.push({ id: m.prochainId++, x: x.x, y: x.y, vx: Math.cos(an) * 30, vy: Math.sin(an) * 30, graine: hache(x.id, 62 + i), minerai: 'fer', valeur })
        })
  }
  // (LEURRE, la relique : toutes les `periode` secondes, un leurre à la place du vaisseau — voir `ConfigVaisseau.leurre`)
  if (m.leurres !== undefined) m.leurres = m.leurres.filter((l) => m.t < l.jusque)
  if (c.leurre.actif && c.invasion.active && m.phase === 'vol') {
    m.leurreA ??= m.t + c.leurre.periode
    if (m.t >= m.leurreA) {
      m.leurreA = m.t + c.leurre.periode
      const v = m.vaisseau
      ;(m.leurres ??= []).push({ x: v.x, y: v.y, cap: v.cap, neA: m.t, jusque: m.t + c.leurre.duree, k: m.equipage?.actif ?? 0 })
      ev.push({ type: 'leurre', x: v.x, y: v.y })
    }
  }
  // (FESTIN, la relique : chaque ennemi abattu ce pas rend un peu de blindage, dans la limite de sa réserve — voir `ConfigVaisseau.festin`)
  if (c.festin > 0 && c.invasion.active) {
    m.festinReserve = Math.min(c.festinMax, (m.festinReserve ?? c.festinMax) + c.festinMax * dt)
    const tues = ev.filter((x) => x.type === 'ennemiDetruit' && x.compte === true).length
    if (tues > 0 && m.coque > 0 && m.coque < c.coque) {
      const rendu = Math.min(m.festinReserve, tues * c.festin)
      m.festinReserve -= rendu
      m.coque = Math.min(c.coque, m.coque + rendu * c.coque)
    }
  }
  if (avantLAchevement !== null) achever(c, m, avantLAchevement, ev)
  delete m.masquees
  for (const [e, pv] of vieDesProteges) if (e.invincible === true) (e.pv = pv), dissiperLesEtats(e)
  lierLesVies(c, m, ev)
  if (intangibles.length > 0) m.ennemis.push(...intangibles)

  // L'EXTRACTION, à la station la plus proche : à quai (après être sorti une fois d'un parvis), le compte monte ; hors
  // du parvis il redescend ; au bout, la partie est extraite et tout le minerai porté passe en banque
  const st = stationLaPlusProche(c, v.x, v.y)
  if (Math.hypot(v.x - st.x, v.y - st.y) <= c.station.portee) {
    if (m.sorti) {
      m.extraction += dt
      if (m.extraction >= c.extraction.duree) {
        m.extraction = c.extraction.duree
        m.phase = 'extrait'
        const pepites = m.minerai
        const cargaison = { ...m.cargaison }
        m.banque += pepites
        m.minerai = 0
        for (const k of MINERAIS) {
          m.tresor[k] += m.cargaison[k]
          m.cargaison[k] = 0
        }
        ev.push({ type: 'extrait', x: st.x, y: st.y, pepites, cargaison })
      }
    }
  } else {
    m.extraction = Math.max(0, m.extraction - dt)
    m.sorti = true
  }

  // les traits : ils volent, s'éteignent, s'écrasent sur une roche, touchent le joueur
  for (let i = m.tirs.length - 1; i >= 0; i--) {
    const tr = m.tirs[i]
    // (INTERCEPTÉ : la balle l'atteint, il tombe — une bombe, sans éclater ; voir `Arme.interception`)
    if (tr.intercepteA !== undefined && m.t >= tr.intercepteA) {
      ev.push({ type: 'projectileAbattu', x: tr.x, y: tr.y, bombe: tr.eclat !== undefined })
      atterrirLaCitadelle(c, m, tr, ev)
      m.tirs.splice(i, 1)
      continue
    }
    tr.vie -= dt
    if (tr.guide && m.phase === 'vol') {
      // (un missile du rival tourne vers le joueur)
      const vit = Math.hypot(tr.vx, tr.vy)
      const ecart = ecartDAngle(Math.atan2(tr.vy, tr.vx), Math.atan2(v.y - tr.y, v.x - tr.x))
      const cap = Math.atan2(tr.vy, tr.vx) + Math.sign(ecart) * Math.min(Math.abs(ecart), c.ennemi.guidage * dt)
      tr.vx = Math.cos(cap) * vit
      tr.vy = Math.sin(cap) * vit
    }
    tr.x += tr.vx * dt
    tr.y += tr.vy * dt
    let fini = tr.vie <= 0
    // (LA BOMBE DU MORTIER ÉCLATE, à son heure, en une couronne d'éclats — voir `invasion.mortier`)
    const eclater = (): void => {
      const ec = tr.eclat!
      const a0 = Math.atan2(tr.vy, tr.vx) + (tr.id % 2) * (Math.PI / ec.n)
      for (let q = 0; q < ec.n; q++) {
        const a = a0 + (q / ec.n) * Math.PI * 2
        m.tirs.push({ id: m.prochainId++, x: tr.x, y: tr.y, vx: Math.cos(a) * ec.vitesse, vy: Math.sin(a) * ec.vitesse, vie: ec.vie, degats: ec.degats, arme: 'crachat', ...(ec.gros !== undefined ? { gros: ec.gros } : {}) })
      }
      ev.push({ type: 'bombeEclate', x: tr.x, y: tr.y })
    }
    if (tr.eclat !== undefined && m.phase === 'vol') {
      if (Math.hypot(tr.x - v.x, tr.y - v.y) <= tr.eclat.pres || tr.vie <= 0) {
        eclater()
        fini = true
      }
    }
    // (LES TIRS ENNEMIS BLESSENT LES ROCHES QUI DÉRIVENT — Keko, 29/11 : « que les projectiles des ennemis endommagent bien
    // les astéroïdes » : ils les traversaient ; touchée, la roche perd `derive.tirEnnemi` par morsure du tir, et le tir
    // s'arrête — la bombe du mortier y éclate)
    if (!fini && c.invasion.active)
      for (const o of [...m.ennemis]) {
        if (o.asteroide === undefined || Math.hypot(tr.x - o.corps.x, tr.y - o.corps.y) > o.asteroide.rayon + rayonDuTir(tr)) continue
        // (LE BOULET la traverse : il la blesse une fois, et continue)
        if (tr.transperce !== undefined && tr.transperce.roches.includes(o.id)) continue
        if (tr.transperce !== undefined) tr.transperce.roches.push(o.id)
        // (… EN MORSURES, pas en points de vie du vaisseau — Keko, 29/11 : « les tirs et le kamikaze détruisent les rochers en
        // un seul coup ; j'ai vu du 6000 ou du 12000 » : au vortex, `degats` est multiplié par la vie des vaisseaux (fois
        // cinquante, `vieMultipliee`) ; et pas de chiffre — `horsArmeA` : ce n'est pas une de nos armes)
        o.pv -= ((tr.degats ?? c.invasion.morsure) / c.invasion.morsure) * c.derive.tirEnnemi
        o.horsArmeA = m.t
        ev.push({ type: 'ennemiTouche', id: o.id, x: tr.x, y: tr.y, critique: false })
        if (o.pv <= 0) abattreLEnnemi(c, m, o, ev)
        if (tr.transperce !== undefined) continue
        if (tr.eclat !== undefined) eclater()
        fini = true
        break
      }
    if (!fini && m.phase === 'vol' && Math.hypot(tr.x - v.x, tr.y - v.y) <= c.rayon + rayonDuTir(tr) && tr.transperce?.vaisseau !== true) {
      if (tr.transperce !== undefined) tr.transperce.vaisseau = true
      else fini = true
      // (PARE-BALLES, la relique : les projectiles ennemis blessent moins — voir `ConfigVaisseau.pareBalles`)
      encaisser(c, m, tr.x, tr.y, (tr.degats ?? 1) * (1 - c.pareBalles), ev)
    }
    // (le boulet s'efface loin de l'écran)
    if (tr.transperce !== undefined && Math.hypot(tr.x - v.x, tr.y - v.y) > tr.transperce.horsDeVue) fini = true
    if (!fini && tr.transperce === undefined) for (const a of asteroidesVisibles(c, m, tr.x, tr.y, c.champ.rayonMax + 2)) if (Math.hypot(tr.x - a.x, tr.y - a.y) <= a.rayon) fini = true
    if (fini) atterrirLaCitadelle(c, m, tr, ev)
    if (fini) m.tirs.splice(i, 1)
  }

  // les pépites : elles dérivent en freinant, viennent au vaisseau le plus proche à portée d'aimant, montent à bord au contact
  // (dans l'invasion, les insectes ne ramassent rien : les pépites sont au joueur)
  const corps: { x: number; y: number; par: 'joueur' | 'ennemi'; e: Ennemi | null }[] = [{ x: v.x, y: v.y, par: 'joueur', e: null }, ...(c.invasion.active ? [] : m.ennemis.map((e) => ({ x: e.corps.x, y: e.corps.y, par: 'ennemi' as const, e })))]
  // (À PLUSIEURS, UNE PÉPITE VA AU VAISSEAU EN VOL LE PLUS PROCHE D'ELLE, et celle qu'un autre aimante est à lui : elles
  // attendent son tour — voir `avancerLEquipage`)
  const ici = m.equipage?.actif ?? 0
  const autres = m.equipage === undefined ? [] : vaisseauxEnVol(m).filter((x) => x.k !== ici)
  for (let i = m.pepites.length - 1; i >= 0; i--) {
    const p = m.pepites[i]
    // (EMPORTÉE PAR L'ANNEAU D'UNE BOULE : c'est elle qui la mène — voir `menerLesSpheres` ; la boule partie, elle est relâchée)
    if (p.emportee !== undefined) {
      if (m.spheres.some((s) => s.id === p.emportee)) continue
      delete p.emportee
    }
    // (UNE PLAQUE QUI A FAIT SON TEMPS S'ÉVANOUIT — voir `invasion.plaqueTient`)
    // (… ET UN OBJET DE RACE — voir `ConfigVaisseau.adn`)
    if ((p.plaque === true || p.objet !== undefined) && p.neeA !== undefined && m.t - p.neeA >= c.invasion.plaqueTient.vie) {
      m.pepites.splice(i, 1)
      ev.push({ type: 'plaqueEvanouie', x: p.x, y: p.y, ...(p.objet !== undefined ? { objet: p.objet } : {}) })
      continue
    }
    // (UNE PLAQUE, UN SOIN NE VONT QU'À QUI EN MANQUE — voir `recuperation`, `invasion.soin` : à plusieurs, au plus proche
    // de ceux-là ; personne n'en manque, ils flottent, au plus proche de tous)
    const reserve = p.plaque === true || p.soin === true
    const enManque = (x: { plaques: boolean[]; coque: number; coqueMax?: number }): boolean => (p.plaque === true ? x.plaques.includes(false) : x.coque < (x.coqueMax ?? Infinity) - 1e-6)
    const manqueIci = reserve && enManque(m)
    let rivaux = autres
    if (reserve && m.equipage !== undefined) {
      const enManquent = autres.filter((x) => enManque(m.equipage!.pilotes[x.k]))
      if (manqueIci || enManquent.length > 0) {
        if (!manqueIci) continue
        rivaux = enManquent
      }
    }
    if (rivaux.length > 0) {
      if (p.aimanteeA !== undefined && (p.par ?? 0) !== ici && rivaux.some((x) => x.k === (p.par ?? 0))) continue
      if (p.aimanteeA === undefined && rivaux.some((x) => Math.hypot(x.v.x - p.x, x.v.y - p.y) < Math.hypot(v.x - p.x, v.y - p.y))) continue
    }
    let plusProche = corps[0]
    let dmin = Infinity
    for (const b of corps) {
      const d = Math.hypot(b.x - p.x, b.y - p.y)
      if (d < dmin) (dmin = d), (plusProche = b)
    }
    const dx = plusProche.x - p.x
    const dy = plusProche.y - p.y
    const d = dmin || 1
    // LA SOUTE PLEINE (la capacité de la coque — Keko), ou LE MINERAI REFUSÉ : la pépite reste là, ni ramassée ni aimantée
    // (… ET LA PLAQUE, pour qui n'en manque pas : elle reste là, elle aussi)
    // (… ET L'OBJET DE RACE, pour qui n'a pas sa carte, ou n'en manque pas — voir `ConfigVaisseau.adn`)
    const objetRefuse = p.objet !== undefined && !(c[p.objet] > 0 && (p.objet === 'adn' ? m.coque < c.coque - 1e-6 : p.objet === 'cellule' ? m.bouclier < c.bouclier.points - 1e-6 : true))
    const soutePleine = (!c.invasion.active && plusProche.e === null && (m.minerai >= c.capacite || m.refuses[p.minerai])) || (reserve && !manqueIci) || objetRefuse
    // (LE JOUEUR QUI REVIENT N'AIMANTE RIEN TANT QU'IL EST INVINCIBLE — Keko, 21/11 : « que les pépites ne soient pas attirées
    // immédiatement quand on respawn, qu'on attende la fin de l'animation : pile au retour, ça lance un gain de niveau la
    // plupart du temps » — l'explosion du retour en sème tout autour ; voir `invasion.retour`)
    const attend = c.invasion.active && m.t < m.renaitJusque - c.invasion.retour.invincible + c.invasion.retour.aimante
    // (UNE PLAQUE, UN SOIN NE S'AIMANTENT PAS — Keko, 22/11 : « je veux pas que les soins soient attirés par l'aimant, ni le
    // surblindage » : on les prend en passant dessus, le vaisseau les touche)
    // (… NI L'AIMANT LUI-MÊME — Keko, 22/11 : « je veux pas que l'aimant soit lui-même aimanté non plus »)
    // (… NI LA PUCE D'UN COFFRE, qui ne se prend qu'une fois le couvercle ouvert — voir `invasion.coffres`)
    const aPasser = reserve || p.objet !== undefined || p.aimant === true || p.puce === true
    // (LA PUCE, AU CONTACT — Keko, 12/12 : « je la ramasse sans la toucher » : la coque sur son boîtier, pas la marge des objets)
    const ramassage = p.puce === true ? c.rayon + c.invasion.coffres.contact : aPasser ? Math.max(c.forage.ramassage, c.rayon + c.forage.margeDesObjets) : c.forage.ramassage
    const pucePasPrete = p.puce === true && m.t - (p.neeA ?? -Infinity) < c.invasion.coffres.puceApres
    if (d <= ramassage && !soutePleine && !attend && !pucePasPrete) {
      m.pepites.splice(i, 1)
      if (c.invasion.active) gagnerLaPepite(c, m, p, ev)
      else if (plusProche.e === null) {
        m.minerai += 1
        m.cargaison[p.minerai] += 1
      } else {
        plusProche.e.butin += 1
        plusProche.e.cargaison[p.minerai] += 1
      }
      ev.push({ type: 'ramasse', x: p.x, y: p.y, par: plusProche.par, minerai: p.minerai, ...(p.super === true ? { super: true } : {}) })
      continue
    }
    // UNE PÉPITE AIMANTÉE PAR LE JOUEUR FINIT TOUJOURS À BORD (Keko, 20/11 : « quand une pépite est aimantée, elle doit
    // augmenter en vitesse : j'aimante une pépite et si je m'éloigne trop vite, je la perds ; une pépite aimantée devrait
    // toujours finir par être capturée ») : prise une fois, elle ne le lâche plus, où qu'il aille — elle fonce droit sur
    // lui, de plus en plus vite (`accelerationAimantee` par seconde, depuis `vitessePepite` au moins), et toujours plus
    // vite que lui ; la soute pleine ou le minerai refusé la relâchent
    const aimanteParLui = !attend && p.aimanteeA !== undefined && !soutePleine
    if (aimanteParLui) {
      const jx = v.x - p.x
      const jy = v.y - p.y
      const dj = Math.hypot(jx, jy) || 1
      if (dj <= c.forage.ramassage + Math.hypot(v.vx, v.vy) * dt * 2) {
        // (à bord : la même chose que plus haut, pour le joueur)
        m.pepites.splice(i, 1)
        if (c.invasion.active) gagnerLaPepite(c, m, p, ev)
        else {
          m.minerai += 1
          m.cargaison[p.minerai] += 1
        }
        ev.push({ type: 'ramasse', x: p.x, y: p.y, par: 'joueur', minerai: p.minerai, ...(p.super === true ? { super: true } : {}) })
        continue
      }
      const vite = Math.max(c.forage.vitessePepite + c.forage.accelerationAimantee * (m.t - (p.aimanteeA ?? m.t)), Math.hypot(v.vx, v.vy) + 60)
      const pasMax = Math.min(vite * dt, dj)
      p.vx = (jx / dj) * vite
      p.vy = (jy / dj) * vite
      p.x += (jx / dj) * pasMax
      p.y += (jy / dj) * pasMax
      continue
    }
    if (p.aimanteeA !== undefined) delete p.aimanteeA
    const frein = Math.exp(-2.5 * dt)
    p.vx *= frein
    p.vy *= frein
    const aimant = c.forage.aimant * (plusProche.e === null ? c.foreuse.aimant : 1) // (l'aimant du joueur suit sa foreuse)
    if (d <= aimant && !soutePleine && !attend && !aPasser && plusProche.e === null && c.forage.accelerationAimantee > 0) {
      p.aimanteeA = m.t
      if (m.equipage !== undefined) p.par = ici
    }
    if (d <= aimant && !soutePleine && !attend && !aPasser) {
      const tirage = c.forage.vitessePepite * (1 - d / aimant) + 40
      p.vx += (dx / d) * tirage * dt * 6
      p.vy += (dy / d) * tirage * dt * 6
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
  }
  return { chocs, evenements: ev }
}

/**
 * L'ÉQUIPAGE — PLUSIEURS VAISSEAUX DANS UN MÊME MONDE (Keko, 22/11 : « Tente l'étape 1 » — deux vaisseaux dans le même
 * monde, le second piloté par un second manche sur le même écran, avant le réseau). LE MONDE EST COMMUN : le temps, les
 * insectes, les roches, la tempête, les pépites, l'expérience et le niveau. CHAQUE PILOTE A LE SIEN : son vaisseau, sa
 * coque, son bouclier, ses plaques, ses armes et tout ce qu'elles ont lancé ou posé, son verrou, sa mort et son retour.
 * La règle d'un vaisseau ne change pas : le pilote dont c'est le tour est DANS le monde — ses champs sont ceux de
 * `Monde` —, les autres attendent dans `equipage.pilotes` ; `prendreLaMain` les échange.
 */
export const CHAMPS_DU_PILOTE = ['phase', 'vaisseau', 'coque', 'coqueMax', 'tableau', 'bouclier', 'plaques', 'intouchableJusque', 'corruption', 'dephaseJusque', 'plaqueCasseeA', 'renaitJusque', 'bulleJusque', 'attaques', 'reveilA', 'fantome', 'toucheA', 'forage', 'forages', 'tirs', 'obus', 'armesA', 'extraction', 'sorti', 'boostA', 'bombes', 'charges', 'verrou', 'crache', 'jet', 'jetCap', 'chauffe', 'chauffeA', 'bouffeeA', 'deferlantes', 'follets', 'folletsA', 'drones', 'tourelles', 'flaques', 'balayage', 'piliers', 'pilierA', 'etincelles', 'gouttes', 'rayonVu', 'canal', 'harpons', 'rafales', 'rafaleDesAiles', 'salveDesAiles', 'emballements', 'tracantes', 'faisceaux', 'sillons', 'balisesLaser', 'scies', 'balises', 'givres', 'tornades', 'novas', 'echardes', 'spheres', 'puits', 'meteores', 'tentacules', 'fouets', 'boutures', 'eclosions', 'nueesFilles', 'deploiement', 'nuees', 'rejetons', 'flaquesAcides', 'mines', 'fleaux', 'parasites', 'brochettes', 'hypercubes', 'coupes', 'des', 'oeufs', 'miniVers', 'liens', 'vrilles', 'tenaciteUsee', 'ancre', 'cristauxRecents', 'festinReserve', 'leurreA', 'vestigeBonus'] as const
/** Un pilote qui attend son tour : ses champs du monde, l'instant de son retour s'il est abattu, les morsures qu'il doit encaisser. */
export type Pilote = Pick<Monde, (typeof CHAMPS_DU_PILOTE)[number]> & { retourA: number; morsures: { x: number; y: number; degats: number }[] }
/** Les pilotes (celui dont c'est le tour, `actif`, a sa place gardée mais périmée : il est dans le monde). */
export type Equipage = { pilotes: Pilote[]; actif: number }

function sortirLePilote(m: Monde, morsures: Pilote['morsures'] = []): Pilote {
  const p = { retourA: m.invasion.retourA, morsures } as Pilote
  for (const k of CHAMPS_DU_PILOTE) (p as Record<string, unknown>)[k] = m[k]
  return p
}

/** Le pilote `k` prend le monde : celui qui l'avait retourne attendre. */
export function prendreLaMain(m: Monde, k: number): void {
  const eq = m.equipage
  if (eq === undefined || eq.actif === k) return
  eq.pilotes[eq.actif] = sortirLePilote(m, eq.pilotes[eq.actif].morsures)
  const p = eq.pilotes[k]
  for (const c of CHAMPS_DU_PILOTE) (m as Record<string, unknown>)[c] = p[c]
  m.invasion.retourA = p.retourA
  eq.actif = k
}

/** Ce qu'est le pilote `k` à cet instant (celui dont c'est le tour : lu dans le monde). */
export function etatDuPilote(m: Monde, k: number): Pilote {
  const eq = m.equipage
  if (eq === undefined || eq.actif === k) return sortirLePilote(m)
  return eq.pilotes[k]
}

/** Un pilote de plus, de la configuration `c`, son vaisseau posé à (dx, dy) du premier. */
/**
 * UN PILOTE REVIENT À SA PLACE GARDÉE (Keko, 04/12 : « permettre à un joueur qui rejoint ma partie d'y revenir s'il est
 * déconnecté durant la run ») : son pilote tel qu'il était à son départ — vaisseau, coque, plaques, instants — reprend une
 * place, la dernière de l'équipage ; rend sa place.
 */
export function remettreUnPilote(m: Monde, p: Pilote): number {
  if (m.equipage === undefined) m.equipage = { pilotes: [sortirLePilote(m)], actif: 0 }
  m.equipage.pilotes.push(p)
  return m.equipage.pilotes.length - 1
}
export function ajouterUnPilote(c: ConfigVaisseau, m: Monde, dx: number, dy: number): void {
  if (m.equipage === undefined) m.equipage = { pilotes: [sortirLePilote(m)], actif: 0 }
  const neuf = nouveauMonde(c, m.graine)
  neuf.vaisseau = { ...neuf.vaisseau, x: m.vaisseau.x + dx, y: m.vaisseau.y + dy, cap: m.vaisseau.cap }
  neuf.invasion.retourA = 0
  m.equipage.pilotes.push(sortirLePilote(neuf))
}

/** Les vaisseaux en vol, et à qui ils sont (seul : le joueur, s'il vole). */
export function vaisseauxEnVol(m: Monde): { k: number; v: Vaisseau }[] {
  const eq = m.equipage
  if (eq === undefined) return m.phase === 'vol' ? [{ k: 0, v: m.vaisseau }] : []
  return eq.pilotes.flatMap((p, k) => {
    const phase = k === eq.actif ? m.phase : p.phase
    return phase === 'vol' ? [{ k, v: k === eq.actif ? m.vaisseau : p.vaisseau }] : []
  })
}

/** UN AUTRE PILOTE EN VOL QUI VOIT CE POINT (voir « le traînard revient devant » dans `conduireLInsecte`) : le plus proche à moins de `vue`, hors `sauf` ; null : personne. */
function temoinDeLInsecte(m: Monde, b: Vecteur, sauf: number, vue: number): number | null {
  let k: number | null = null
  let dm = vue
  for (const x of vaisseauxEnVol(m)) {
    if (x.k === sauf) continue
    const d = Math.hypot(x.v.x - b.x, x.v.y - b.y)
    if (d < dm) (dm = d), (k = x.k)
  }
  return k
}

/** À plusieurs : plus d'un pilote dans l'équipage. */
/**
 * LE DOYEN DES ABATTUS (Keko, 06/12 — voir `avancerSansLeJoueur`) : vrai pour le pilote dont c'est le tour quand PLUS
 * PERSONNE NE VOLE et qu'il est celui dont le retour est le plus proche — tombé le premier : les comptes de ceux qu'on
 * retient avancent ensemble, l'ordre de leurs chutes reste. Le sien court alors sans allié dans le cercle, et il se relève
 * seul ; les autres attendent qu'il vienne les chercher.
 */
export function doyenDesAbattus(m: Monde): boolean {
  const eq = m.equipage
  if (eq === undefined || eq.pilotes.length <= 1) return false
  let qui = -1
  let plusTot = Infinity
  for (let k = 0; k < eq.pilotes.length; k++) {
    const actif = k === eq.actif
    if ((actif ? m.phase : eq.pilotes[k].phase) === 'vol') return false
    const retour = actif ? m.invasion.retourA : eq.pilotes[k].retourA
    if (retour < plusTot) (plusTot = retour), (qui = k)
  }
  return qui === eq.actif
}
export const aPlusieurs = (m: Monde): boolean => m.equipage !== undefined && m.equipage.pilotes.length > 1

/** LA DURÉE DE LA RECHARGE EN COURS (voir `invasion.recharge`) : `premiere`, puis `enPlus` de plus à chaque vie rendue. */
export const dureeDeLaRecharge = (c: ConfigVaisseau, m: Monde): number => c.invasion.recharge.premiere + c.invasion.recharge.enPlus * (m.invasion.recharges ?? 0)

/** LA RECHARGE D'UNE VIE (voir `invasion.recharge`) : l'équipage à zéro vie — seul ou à plusieurs —, la jauge court ; pleine, une vie. */
function menerLaRechargeDesVies(c: ConfigVaisseau, m: Monde, dt: number, ev: Evenement[]): void {
  const I = m.invasion
  if (c.invasion.vies <= 0 || I.finie || I.vies > 0) {
    delete I.recharge
    return
  }
  I.recharge = (I.recharge ?? 0) + dt
  if (I.recharge < dureeDeLaRecharge(c, m)) return
  delete I.recharge
  I.recharges = (I.recharges ?? 0) + 1
  I.vies = 1
  ev.push({ type: 'vieRechargee' })
}

/**
 * LA MAÎTRISE « SAUVETAGE » (la case `cercle`) : à son retour, le cercle de celui qui l'a RESTE `duree` secondes là où il
 * revient, et rend `parSeconde` du blindage à quiconque y vole — lui compris, ses alliés aussi (Keko, 11/12 : « c'est utile
 * uniquement en multijoueur et pas du tout en solo » ; « au moins 5 % par seconde pendant 5 secondes » ; d'abord, le cercle
 * d'un pilote encore abattu régénérait de 2 % les alliés qui y entraient).
 */
export const SAUVETAGE = { duree: 5, parSeconde: 0.05 }
function soignerDansLesCercles(c: ConfigVaisseau, m: Monde, dt: number): void {
  const C = m.cerclesDeSauvetage
  if (C === undefined || C.length === 0) return
  if (m.equipage === undefined || m.equipage.actif === 0) m.cerclesDeSauvetage = C.filter((o) => o.jusque > m.t)
  if (m.phase !== 'vol' || m.coque >= c.coque) return
  if (C.some((o) => o.jusque > m.t && Math.hypot(o.x - m.vaisseau.x, o.y - m.vaisseau.y) <= o.rayon)) m.coque = Math.min(c.coque, m.coque + SAUVETAGE.parSeconde * c.coque * dt)
}

/** Combien d'AUTRES pilotes en vol sont dans le cercle du retour de celui dont c'est le tour (voir `invasion.vies`). */
export function alliesAuRetour(c: ConfigVaisseau, m: Monde): number {
  const eq = m.equipage
  if (eq === undefined) return 0
  const o = pointDeRetour(c, m)
  return vaisseauxEnVol(m).filter((x) => x.k !== eq.actif && Math.hypot(x.v.x - o.x, x.v.y - o.y) <= c.invasion.retour.rayon).length
}

/** LE MILIEU DE L'ÉQUIPAGE : celui des vaisseaux en vol — personne : le vaisseau dont c'est le tour (seul : le sien). */
/**
 * À PLUSIEURS, POUR QUI NAÎT CE QUI NAÎT (Keko, 22/11 : « je voudrais qu'ils puissent partir dans des directions
 * complètement différentes ») : un des vaisseaux en vol, à tour de rôle (`cle`) — personne : celui dont c'est le tour.
 */
function pilotePourNaitre(m: Monde, cle: number): Vaisseau {
  const vs = vaisseauxEnVol(m)
  return vs.length === 0 ? m.vaisseau : vs[((cle % vs.length) + vs.length) % vs.length].v
}

/** D'OÙ SE COMPTENT LES ROCHES QUI DÉRIVENT : seul, le centre des roches ; à plusieurs, chaque vaisseau en vol. */
function lieuxDesRoches(c: ConfigVaisseau, m: Monde): Vecteur[] {
  if (m.equipage === undefined) return [centreDesRoches(c, m)]
  const vs = vaisseauxEnVol(m)
  return vs.length === 0 ? [centreDesRoches(c, m)] : vs.map((x) => x.v)
}

/** D'OÙ L'ÉQUIPAGE REGARDE : chaque vaisseau, en vol ou abattu (sa caméra reste sur son épave) ; seul, le vaisseau. */
function vuesDeLEquipage(m: Monde): Vecteur[] {
  const eq = m.equipage
  if (eq === undefined) return [m.vaisseau]
  return eq.pilotes.map((p, k) => (k === eq.actif ? m.vaisseau : p.vaisseau))
}
function centreDeLEquipage(m: Monde): Vecteur {
  const vs = m.equipage === undefined ? [] : vaisseauxEnVol(m)
  if (vs.length === 0) return { x: m.vaisseau.x, y: m.vaisseau.y }
  return { x: vs.reduce((s, x) => s + x.v.x, 0) / vs.length, y: vs.reduce((s, x) => s + x.v.y, 0) / vs.length }
}

/** Le vaisseau en vol le plus proche de ce point, ou null : personne ne vole. */
const volantsDuPas = new WeakMap<Monde, { t: number; actif: number; vaisseau: Vaisseau; liste: { k: number; v: Vaisseau }[] }>()
function cibleDeLInsecte(m: Monde, b: Vecteur, pour?: number): { k: number; v: Vaisseau } | null {
  // (seul, sans rien chercher : à chaque insecte, à chaque pas)
  if (m.equipage === undefined) return m.phase === 'vol' ? { k: 0, v: m.vaisseau } : null
  // (LES VAISSEAUX EN VOL, une fois par pas et par tour — Keko, 04/12, le banc à quatre vaisseaux : chaque insecte en refaisait
  // la liste, des centaines de listes par pas)
  const vus = volantsDuPas.get(m)
  const volants = vus !== undefined && vus.t === m.t && vus.actif === m.equipage.actif && vus.vaisseau === m.vaisseau ? vus.liste : vaisseauxEnVol(m)
  if (vus?.liste !== volants) volantsDuPas.set(m, { t: m.t, actif: m.equipage.actif, vaisseau: m.vaisseau, liste: volants })
  // (CELUI POUR QUI IL EST NÉ, lui seul — voir `Ennemi.pour` ; abattu, l'insecte erre, comme en solo, sans aller sur un autre)
  if (pour !== undefined && pour < m.equipage.pilotes.length) return volants.find((x) => x.k === pour) ?? null
  let meilleur: { k: number; v: Vaisseau } | null = null
  let dm = Infinity
  for (const x of volants) {
    const d = Math.hypot(x.v.x - b.x, x.v.y - b.y)
    if (d < dm) (dm = d), (meilleur = x)
  }
  return meilleur
}

/**
 * UN PAS DE L'ÉQUIPAGE : LE MONDE COMMUN AVANCE UNE FOIS, au tour du premier pilote en vol (personne : le premier) — le
 * temps, les naissances, les insectes, les roches —, puis CHAQUE AUTRE PILOTE A SON TOUR, sans lui : il encaisse les
 * morsures qui l'attendaient, vole, tire, ramasse. Les deux tours sont ceux d'un vaisseau seul (`avancerLeMonde`,
 * `seul`). Ensuite la laisse (voir `equipage.laisse`) ; le premier pilote reprend le monde. Rend les chocs et les
 * événements de chacun. `regardDe(k)` : où regarde le pilote `k` — demandé quand il est dans le monde.
 */
// (`laisse` : la laisse les garde ensemble — à l'écran partagé ; à distance, chacun va où il veut)
export function avancerLEquipage(cs: ConfigVaisseau[], m: Monde, dt: number, directions: Vecteur[], regardDe?: (k: number) => Vecteur | undefined, laisse = true): { chocs: Choc[][]; evenements: Evenement[][] } {
  const eq = m.equipage
  if (eq === undefined) {
    const r = avancerLeMonde(cs[0], m, dt, directions[0] ?? { x: 0, y: 0 }, regardDe?.(0))
    return { chocs: [r.chocs], evenements: [r.evenements] }
  }
  const n = eq.pilotes.length
  const phaseDe = (k: number): Monde['phase'] => (k === eq.actif ? m.phase : eq.pilotes[k].phase)
  let chef = 0
  while (chef < n && phaseDe(chef) !== 'vol') chef++
  if (chef === n) chef = 0
  const chocs: Choc[][] = Array.from({ length: n }, () => [])
  const evenements: Evenement[][] = Array.from({ length: n }, () => [])
  const tour = (k: number, seul: boolean): void => {
    prendreLaMain(m, k)
    const c = cs[k] ?? cs[0]
    const ev: Evenement[] = []
    for (const mo of eq.pilotes[k].morsures.splice(0)) if (m.phase === 'vol') encaisser(c, m, mo.x, mo.y, mo.degats, ev)
    const r = avancerLeMonde(c, m, dt, directions[k] ?? { x: 0, y: 0 }, regardDe?.(k), false, seul)
    chocs[k] = r.chocs
    evenements[k] = [...ev, ...r.evenements]
  }
  tour(chef, false)
  for (let k = 0; k < n; k++) if (k !== chef) tour(k, true)
  // (LE NIVEAU EST COMMUN : chacun répare son blindage s'il a la maîtrise « Réparation » — voir `reparerAuNiveau`)
  const niveaux = evenements.reduce((s, evs) => s + evs.filter((e) => e.type === 'niveau').length, 0)
  for (let i = 0; i < niveaux; i++)
    for (let k = 0; k < n; k++) {
      prendreLaMain(m, k)
      reparerAuNiveau(cs[k] ?? cs[0], m)
    }
  // (CE QUI EST RAMASSÉ AU TOUR DU MONDE — un œuf, l'or, une capsule — VA À CELUI QUI L'A RAMASSÉ, Keko, 05/12 : son
  // effet se joue sur son vaisseau, pas sur celui dont c'était le tour)
  for (let i = 0; i < n; i++)
    evenements[i] = evenements[i].filter((e) => {
      const k = 'pilote' in e ? e.pilote : undefined
      if (k === undefined || k === i || k < 0 || k >= n) return true
      evenements[k].push(e)
      return false
    })
  // (… ET LA VIE RECHARGÉE, À TOUT L'ÉQUIPAGE — voir `invasion.recharge`)
  for (const e of evenements[chef]) if (e.type === 'vieRechargee') for (let k = 0; k < n; k++) if (k !== chef) evenements[k].push(e)
  // (… ET LA PUCE D'UN COFFRE, prise par l'un : le choix est à tous — voir `invasion.coffres`)
  for (let i = 0; i < n; i++) for (const e of [...evenements[i]]) if (e.type === 'puce') for (let k = 0; k < n; k++) if (k !== i) evenements[k].push(e)
  prendreLaMain(m, 0)
  if (laisse) retenirLEquipage(cs[0], m, dt)
  return { chocs, evenements }
}

/**
 * LA LAISSE (voir `equipage.laisse`) : deux vaisseaux — ou une épave qui attend son retour — plus loin que la laisse l'un
 * de l'autre sont ramenés vers elle, chacun de sa moitié, en un dixième de seconde environ, et ce qui les écartait
 * encore est annulé.
 */
function retenirLEquipage(c: ConfigVaisseau, m: Monde, dt: number): void {
  const eq = m.equipage
  if (eq === undefined) return
  const L = c.equipage.laisse
  const lire = (k: number): Vaisseau => (k === eq.actif ? m.vaisseau : eq.pilotes[k].vaisseau)
  const poser = (k: number, w: Vaisseau): void => {
    if (k === eq.actif) m.vaisseau = w
    else eq.pilotes[k].vaisseau = w
  }
  for (let i = 0; i < eq.pilotes.length; i++)
    for (let j = i + 1; j < eq.pilotes.length; j++) {
      const a = lire(i)
      const b = lire(j)
      const d = Math.hypot(b.x - a.x, b.y - a.y)
      if (d <= L) continue
      const nx = (b.x - a.x) / d
      const ny = (b.y - a.y) / d
      const pas = ((d - L) / 2) * Math.min(1, dt * 10)
      const ecarte = Math.max(0, (b.vx - a.vx) * nx + (b.vy - a.vy) * ny) / 2
      poser(i, { ...a, x: a.x + nx * pas, y: a.y + ny * pas, vx: a.vx + nx * ecarte, vy: a.vy + ny * ecarte })
      poser(j, { ...b, x: b.x - nx * pas, y: b.y - ny * pas, vx: b.vx - nx * ecarte, vy: b.vy - ny * ecarte })
    }
}
