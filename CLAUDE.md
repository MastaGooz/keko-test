# keko-test

**LE PROJET EST LE GACHA FANTASY, SUR LE MOTEUR DE LA COLLECTION D'EMOJI.**
Keko (23/10/2026) : « le jeu n'est plus au sujet des emojis (on vire tout et
on remplace par le pool orc/gobelin) ». Le sachet, le défilé, la collection,
les stickers et le deck restent ; **le catalogue est celui de
`docs/fantasy.md`** (le concept, le pool, les fiches, les taux).

| | où | statut |
|---|---|---|
| **le GACHA FANTASY** | la racine, et `?paquet` | **le projet — tout le travail va là** |
| les PEINTURES | `?paquet&art` | une seconde collection, gardée ouvrable |
| le jeu d'EXTRACTION | `?extraction`, `?r3f`, `?jeu` | **archive** : il marche, on n'y touche plus |
| les EMOJI, les ANIMAUX, les PERSONNAGES, le PLATEAU | — | **retirés** (le pipeline emoji reste, inutilisé) |

**LA PAGE PAR DÉFAUT APPARTIENT À CE SUR QUOI ON TRAVAILLE**, et c'est le
mouvement qui avait déjà donné la racine au moteur 3D le jour où il a rattrapé
le jeu : *un projet principal s'ouvre sans paramètre, une archive s'ouvre par
son nom.* L'extraction garde **trois** adresses parce que tous les liens déjà
donnés à Keko passent par là — *une adresse qu'on a distribuée ne doit pas
cesser de marcher le jour où elle change de rang.*

**LE PLATEAU EST PARTI AVEC LES PERSONNAGES, et ce n'était pas un choix.** Ses
deux prototypes (`?board`, `?duel`) lisaient le catalogue des personnages et le
graphe de leurs articles Wikipédia : *sans eux, il n'a plus ni cartes ni
liens.* Keko avait dit « je veux pas arrêter ce proto » — **c'est la donnée sur
laquelle il était bâti qui a été abandonnée**, pas le proto lui-même, et tout
ce qu'il a appris est dans `git log`.

*Les leçons transverses des modes supprimés RESTENT écrites dans ce fichier* —
le canvas qui peint à la taille d'affichage, la police qu'il faut attendre
glyphe par glyphe, les quantiles plutôt que des bornes écrites à la main, « une
mesure écrite une fois ne reste pas vraie quand ce qui la produit a bougé ».
***Supprimer l'histoire d'une décision ne supprime pas la décision, ça supprime
la raison de s'y tenir.***

Les deux collections sont des jeux web (Vite + TypeScript, React + React Three
Fiber pour le rendu des cartes), joués **au doigt sur téléphone**. ***LA
COLLECTION EST EN PORTRAIT (le paysage du téléphone tient aussi), L'ARCHIVE EN PAYSAGE*** — tranché par Keko en
demandant l'ouverture de lexicodex : « le but est en partie de basculer le jeu
en format vertical sur le téléphone (fini le mode paysage) ».


## LE PROJET : LA COLLECTION D'EMOJI — les règles vivantes

**L'histoire complète de chaque décision est dans `docs/emoji.md`** (260 Ko) :
on y va quand on touche à une chose précise — le sachet, la gerbe, la plaque,
le flip — et on lit la section qui la concerne avant de la modifier. *Ce qui
suit est ce qu'il faut savoir avant d'ouvrir un fichier.*

### Le catalogue

- `scripts/generate-fantasy.py` (Python du banc SDXL, il a PIL) écrit
  `public/data/fantasy.json` et `public/cartes/<race>/<cran>/NN-nom.webp`
  (512 carré) : les noms et sexes depuis les fiches numérotées de
  `docs/fantasy.md`, les images depuis les découpes PNG de
  `public/generations/` (la source, gardée). **118 cartes** : gobelin 63, orc 55.
- **Deux tailles par illustration** : `cartes/` en 512 pour la grille, et
  `cartes-hd/` en 1024, agrandie par IA (`scripts/agrandir-fantasy.py`,
  Real-ESRGAN anime 6B dans le venv du banc, `--seul=nom`) — Keko : « le
  petit format pour la collection, le grand pour les zooms ». *C'est la
  taille de la peinture qui choisit* (`enGrand`, au-dessus de 512) ; une
  jumelle absente rend le petit (`chargerOuPetit`) ; `?hd=0` le petit partout.
  Une découpe nouvelle se relance dans les DEUX scripts.
- **Le type garde son nom d'emoji** (`CarteEmoji`, `logic/emoji/`) : race,
  rôle (les deux tags, la pastille les affiche), sexe, image, cran FIXÉ par la
  fiche, `rang` = l'ordre du catalogue. `emoji` est toujours `''` (le peintre
  reconnaît une carte à sticker à sa présence), `animable` toujours faux.
- **Taux du fantasy** (`ECHELLE_FANTASY`, `PITIE_*` dans `logic/paquet.ts`) :
  cartes 1–4 81/16/2,5/0,4/0,02 %, la 5ᵉ au moins peu commune, épique
  garantie au 24ᵉ paquet sans, légendaire au 200ᵉ (`sansEpique`,
  `sansLegendaire` dans la collection). **Les légendaires ont des doublons**
  comme les autres (Keko, 27/10 : la fusion en a besoin ; `sansDoublon` reste
  dans `logic/paquet.ts`, inutilisé). Stockage `keko-fantasy-*` : les collections emoji ne sont
  plus lues.
- L'histoire du catalogue d'emoji (notoriété, drapeaux, animés) est dans
  `docs/emoji.md`.

### La carte

- **Cinq crans, cinq couleurs** (blanc / vert / bleu / violet / orange,
  `METAUX` nommés par couleur), mode emoji seulement. Pyramide 50/25/15/7,5/2,5,
  chances du paquet 70/16/10/3,2/0,8, garantie « rare » — chiffres de moi, à
  rejuger par Keko. `logic/paquet.ts` est générique sur `Echelle<R>`.
- **Deux bonus tirés à l'ouverture** (`logic/emoji/tirage.ts`) : holo 1 % (Keko),
  animé 0,3 %. L'animé exige `animable`. **La holo est
  une feuille de paillettes cosmos** (`COSMOS`) : de petits miroirs penchés au
  hasard qui renvoient la lampe clé, **sur l'emoji aussi** (`COSMOS.surEmoji`) — rien que des étoiles à quatre branches sur l'emoji, des points ronds sur le fond (`COSMOS.etoile`) —, plus la bande qui passe ;
  l'emoji s'en distingue par son **cerne arc-en-ciel** (`COSMOS.cerne`) et
  son **relief** (`RELIEF`, profondeur **0,5** choisie par Keko, `?relief=0`,
  `?relief=0.2` la règle, l'agrandissement du fond s'en calcule) : *une carte
  à fenêtre* — l'emoji
  reste à la surface, le décor de la fenêtre d'art s'enfonce (lu décalé selon
  le regard dans la carte sans emoji, `sansSujet`, `uNu` ; la silhouette est
  l'alpha du sticker posé, `silhouetteDe`, pas une différence de couleurs), plus grand que la
  fenêtre pour ne jamais montrer de bord, sans ombre portée (retirée) ; les rayons brillants le suivent, les paillettes
  restent à la surface. Essayés et
  retirés : nacre, caméléon (recoloraient), vernis, poussière d'or (ne se
  lisaient pas), hologramme (fatiguait les yeux). **Le bonus se pose sur
  le cran, il ne le repeint pas** : seul le foil se cumule, le liseré et
  l'auréole restent au cran. `animable` dit une possibilité, jamais un état.
- **Les rayons des cartes ANIMÉES tournent** (`RAYONS_TOURNANTS`, `?tourne=0`),
  toutes raretés : en 3D, la carte charge sa peinture sans emoji ni rayons
  (`sansRayons`) et le nuanceur redessine les rayons du cran à l'identique
  (`rayonsDuCran`), tournés, l'emoji posé par sa silhouette (repeinte à chaque
  image de l'animation) ; la vignette se monte en trois couches (fond, rayons
  qui tournent en CSS, sticker **qui joue l'animation à l'écran**, les images
  de l'album, arc-en-ciel pour une holo) — **la couche des rayons est la différence
  entre la carte peinte avec et sans eux** (`coucheDesRayons`, brillant
  compris, prolongée hors fenêtre par le fondu des rayons) : redessinés à la
  main, les animées avaient le fond plus sombre.
- **Le reflet prend la couleur du cran** (`TON_LUSTRE`, dérivé de `METAUX`).
- **Les rayons sombres reçoivent 40 % de la lumière des clairs**
  (`ECLAIRE_SOMBRES`, lu par le peintre, la vignette qui tourne et le
  nuanceur ; `?sombres=0` rend l'ancien contraste, `?sombres=0.6` essaie).
- **Contour simple** (`contour === 'simple'`), plaque claire, Baloo 2 (800 /
  400 / 700), pastille de type, coins à 5,5 % (`RAYON_SIMPLE`, lu par la face,
  le corps extrudé ET le dos), bordure 2,7 U, air du sujet 7 U. **La plaque
  est blanche sur les cinq crans** (`PLAQUE_BLANCHE`, celle de la carte sans
  rang) : le cran se lit au cadre, aux rayons et au décor nuit. La teinte
  dérivée du métal reste derrière `?plaque=cran` (`CHROMA_PLAQUE`,
  `PLANCHER_PLAQUE`, `GAIN_PLAQUE`).
- **Le titre est à taille fixe, pendu par le haut de la plaque** (air 1,8 U),
  deux lignes au plus, 6,63 U calculé. Bancs : `?contour=`, `?texte=sombre`,
  `?titre=crans`, `?dos=gabarit`.
- **L'emoji est un STICKER sur la face** (`stickerDeLEmoji`, le cerne crème et
  l'ombre de `collerSticker`, `CERNE_CARTE` 2,8 % ; l'animé aussi, chaque image
  collée au décodage par `stickerAnime`, `?sticker=0`). Il est peint au canvas (`imageDeLEmoji`, 512), entre entier
  (`illustrationEntiere`) et passe par `illustration()` comme une image. On
  demande la police POUR CE CARACTÈRE (`document.fonts.load(police, emoji)`) :
  Google découpe Noto Color Emoji en onze sous-ensembles et `check` ment.
  Baloo 2 aussi se demande explicitement. **Sur la carte, le dessin porte un fin TRAIT CRÈME** (Keko, « en blanc au lieu de foncé » ; `?trait=brun` l'encre brune ; `CERNE_DE_CARTE` = `'encre'`, `BRUN_ENCRE`, `EPAISSEUR_ENCRE` 0,4 du cerne crème, `?encre=0.6` essaie ; Keko : « pas assez détachés du background » ; **il ne comble pas les trous**, il en borde le bord) (`varianteDuSticker` ; `?cerne=nu` sans trait, `?cerne=cran` le cerne au ton moyen du cadre, essayé et écarté, `?cerne=blanc` le crème ; **la holo a le même trait fin, sans comblement** (Keko), le nuanceur l'irise ; seul le sticker décollé reste plein) : au décollage, le cerne crème du sticker naît en gonflant (`DECOLLAGE.cerne`). **Le dos du sticker couvre tout ce
  qui porte de l'encre, translucide compris** (`SEUIL_ENCRE`, binarisé AVANT
  le flou de `cerneDe`) : seul le transparent franc est un trou — 🫧 crénelait.
- **Les emoji dessinés par Keko** remplacent le glyphe Noto, un par un
  (`EMOJI_DE_KEKO` dans `ui/art.ts`, identifiant → fichier de `public/`) :
  PNG ou WebP 512 carré, fond transparent, ~5 % de marge, sans contour ni
  ombre — le jeu en fait le même sticker. Absent ou en échec : le glyphe.
  **Ou EN FENÊTRE** (`{ fichier, fenetre: true }`, Keko : « que l'image aille
  jusqu'à la bordure ») : l'image COUVRE la fenêtre d'art, coupée à ses bords,
  cerne emporté par la coupe (`stickerEnFenetre`), 1024 × 888 conseillé.
- **La bordure brille comme le film du sachet** (`BRILLANT`), **et reste
  plate** (Keko a refusé le biseau) : la réflexion de la clé du sachet (haut
  droit) sur la face plate, multipliée, avec un éclair teinté et du Fresnel,
  **plafonnée sous le seuil du bloom** (sinon elle rayonne hors de la carte).
  **Les rayons clairs brillent pareil** (`RAYONS_BRILLANTS`) : retrouvés au
  nuanceur (`RAYONS_DANS_LA_CARTE`), l'emoji épargné par `masqueDuSujet` (repeint à
  chaque image pour l'animé). **Jamais
  de `dFdx` dans un `if`** : NaN, et le bloom efface des blocs de carte. Le lin
  tressé a été essayé et retiré (`?lin=0.09` le rend).
- **La lueur du sujet ne se peint plus en mode emoji** (`AVEC_LUEUR_EMOJI`,
  `?lueur=1` la rend) : un emoji est un aplat net, son halo se lisait comme
  posé autour. Le bloom reste pour les autres modes (`adoucir`, rayon 2, sur
  le prémultiplié), le sujet en retrait dans sa fenêtre.
- **Les animés se décodent image par image** (`ImageDecoder`, WebP 512, en
  192, une image sur deux, repli statique silencieux). La carte se repeint
  entière à chaque image sur **deux toiles alternées** (une peinture commence
  par effacer) ; la texture est privée, refaite à chaque palier (three ne
  réalloue pas une `CanvasTexture`), et l'animation redit `face.map` à chaque
  image pendant que le cache statique s'abstient.
- **LA DA EST « TAVERNE & PARCHEMIN »** (Keko, 23/10) : le dos est un cuir violet aubergine capitonné (losanges piqués ; le sachet garde la marbrure)
  cousu (`DOS_CUIR`, `peindreCuir`) au liseré d'or, frappé du SYMBOLE de
  Keko (`symbole.webp`, le poing d'or sur l'écu violet, `peindreSymbole`) et
  de quatre clous ; le sachet du même cuir porte le même symbole
  (`?marque=ancienne` : le blason peint et le bouquet de personnages) ; la plaque est un parchemin
  (`PLAQUE_CLAIRE`), l'encre brune ; titre du sachet et noms en **Grenze 800**
  (`FAMILLE_TITRE`), Baloo pour le reste ; fond de bois et bokehs de bougie ; les rayons ont un MOTIF (`MOTIF_DES_RAYONS`, `?motif=eclat|flammes|droits`, l'éclat par défaut — seize pointes inégales —, rosace essayée et retirée : `FORMES_DES_CLAIRS` + `ondeDesRayons`, une seule fonction `clairDuMotif` lue par le brillant des vignettes et, en GLSL (`CLAIR_DU_MOTIF_GLSL`), par le nuanceur ; le peintre trace les mêmes formes) — *le masque du sujet, le cerne holo et le relief en dépendent : on change la forme, pas le système* ; **chaque race a son camp peint par Keko** (`fondImage` → `public/fonds/orc.webp` et `gobelin.webp`, à la place des touches et des rayons ; le masque reste posé, le décor reste BRUT : ni lueur, ni pointes, ni le gain de saturation de l'aplat en 3D (`lueurDeLaToile`, `motifDeLaToile`, `satureDeLaToile`) ; `?brillantfond=doux` la lueur (à moitié en vignette), `?brillantfond=eclat` les pointes de l'éclat en brillant, `?camp=ancien` le premier camp, `?camp=0` l'éclat ; le masque du sujet est à 384 : plus fin, sans cerne il brûlait le bord du dessin ; élargi, il traçait un contour sombre) ; le
  blanc des communes tire vers l'ivoire. Cache par rayon et par piste.

### L'ouverture — portrait, une carte à la fois

- **Le sachet** : `Sachet3D`, fait des mêmes peintres que le dos
  (`peindreDecor`, `peindreTouches`, `peindreBouquet`), titre « Em😄jis » en
  stickers posés un par un (`TITRE_DU_SACHET`, `peindreTitreDuSachet`), rapport 1,535 déduit de la carte (`POCHE`, 78 % de
  largeur), dents dans `cheminDuSachet`, soudures crème, plus de contour.
- **Matière au nuanceur** : ventre plateau + flanc droit (`min` arrondi,
  `ARRONDI_VENTRE` 0,85, `RAYON_COIN_VENTRE`, `MARGE_VENTRE` 3,5 %,
  `REL_BOMBE` 4,2 %, `BORNE_PENTE` calculée), 70 plis en segments dans une
  normal map (seedés en dur, pas sRGB), quatre lampes relevées chez lexicodex
  (`GAIN_SOURCES` 2,1, métallicité 0,85, clé à 45° dans le plan et 36,9°
  d'incidence), Fresnel, lustre multiplié. **L'axe horizontal du penchant est
  à contre-physique exprès** (le sachet s'allume en s'ouvrant) : ne pas le
  « corriger ». **Jamais de backtick dans un commentaire GLSL** (six fois).
- **L'accueil « Touchez pour jouer »** (`Accueil` dans `Jeu.tsx`, le titre
  du sachet par `toileDuTitre`, rogné au dessin et grand ; il tombe, frappe —
  secousse, éclair, gerbe — puis respire sous un reflet) **a remplacé la prise** : c'est son
  relâchement qui rend le son à la page sur tactile, une fois par session. Le
  paquet n'est monté qu'après, et chaque sachet arrive déjà pris
  (`sansPrise`). `Prise` et « Touchez le paquet » ne restent que pour `&art` et
  `&peau`, qui n'ont pas d'accueil.
- **Le geste** : le front suit le doigt (exposant 1), « Ouvrir ici » au départ
  du pointillé, **cliquet** (`p` ne recule jamais, pas de retour sous la
  moitié), le doigt posé penche le sachet (`viseDepuis`, borné ±0,7), le
  gyroscope aussi (`render/inclinaison.ts`, zéro = première lecture, `?gyro=0`).
- **Les étincelles** : quads instanciés, naissance écrite au CPU, émises
  seulement si `avance > 0` (accumulateur, rafale bornée à 22, anneau de 256).
  Découpe : cloche `vy·u(1−u)`, pesanteur 1,5 relative, 60–120°, source
  dispersée ±0,06 autour du front. Arrachement : régime `FEU` (frein 4,5,
  pesanteur 1, ±60°, vie 0,6–1 s, fondu dès 60 %, 115 d'un coup, naît allumé),
  moitié crème `FENTE_*`, moitié couleur `AMBIANCE` du cran le plus rare
  (`lueurRare`). Éclat à quatre branches, mélange `One, One`, alpha jamais 1,
  `DoubleSide` (un quad orienté sur sa vitesse est miroité). `?gerbe`.
- **La bande** se recourbe (`PLI_*`, chiffres de lexicodex), montre son
  propre endroit retourné (normales inversées, pas de matière d'envers),
  triangles renversés + `renderOrder`, puis est **projetée** (`LANCER`, culbute
  fixe) et s'efface avec le film (`FONDU_BANDE`).
- **Le film descend dès le pop** (`pc^1,7`, course calculée hors cadre) ;
  `onOuvert` quand il est hors cadre, `onParti` quand tout est fini — **et
  `onParti` est verrouillé derrière `onOuvert`** (sinon le paquet reste mort).
- **Sons** (`render/sons.ts`) : `pop.aac` programmé au lâcher sur l'horloge
  audio, latence déduite, départ au premier échantillon audible (`TETES`) ;
  `cracks.aac` en boucle dosée par un gain (`TENUE_CRAQUE`, `LISSAGE`), **née
  dans le `pointerdown`** ; le contexte se reprend à chaque relâchement. Sur
  tactile le premier glisser d'une session reste muet, c'est le navigateur.
  Bancs : `?craque`, `?son`.
- **Le sachet attend en haut, hors du cadre, que la scène soit prête**
  (`Arrivee`, Keko : « un petit freeze/lag dans l'animation d'apparition ») :
  ses cinq cartes peintes, puis TOUS les nuanceurs compilés (`Precompiler` :
  `compileAsync` dans la cible du bloom ET à l'écran, deux images après la
  peinture pour l'émissif, puis `getUniforms`), et chaque pas de la chute est
  borné (`PAS_MAX`). **Le Canvas dit `shadows="percentage"`** : `shadows` seul
  demande le PCF doux, que three r186 remplace au premier rendu d'ombre —
  et cette clé changée recompilait tout au début de la chute. **Le cerne
  des stickers se calcule dans un Worker** (`cerne-calcul.ts`, sans DOM ;
  `cerne.worker.ts` ; `preparerLeCerne` range le résultat au cache où
  `cerneDe` le trouve) : c'était le plus gros bloc du fil principal à
  l'arrivée d'un paquet. Même calcul, au pixel près. **Le paquet suivant se
  peint pendant le bilan** (le tirage est une fonction du numéro,
  `tirerLePaquet` ; ses faces passent au cache de `textureDeCarte`), et la
  sortie des cartes avance par pas bornés : « Terminé » ne peint plus rien.
- **Les cartes** attendent derrière le sachet dès le départ, reculées de `RECUL_DU_BAS` calculé, à la
  taille de la `POCHE` corrigée de la profondeur (`Z_DEDANS`), une seule
  toile (`tailleTexture`). Le film parti, la carte se rapproche
  (`tailleDuDefile`, 78 % de largeur / 58 % de hauteur, `Z_MAIN`).
- **Le défilé** : un flip retourne LE PAQUET (`retourne`, booléen), chaque
  tape/balayage suivant passe à la suivante qui sort par la droite ; les
  suivantes sont à taille nulle PENDANT le flip (`pileOuverte`), puis derrière
  à `ECART_PILE`. Carte `inerte`, geste posé une fois lisant une ref, 400 ms
  d'anti-rebond. Culbute archivée derrière `?culbute`. Bilan en grille, trois
  colonnes en portrait, chaque ligne centrée sur son compte — **et les cinq
  cartes y répondent** : survol, doigt posé, gyroscope (un curseur par carte,
  `curseursBilan`), une tape zoome la carte au centre, une autre la repose.

### La navigation et la collection

- **La barre est celle de lexicodex** (`Jeu.tsx`, `ui/collection.css`) : une
  pilule crème en haut sur PC, **EN BAS AU DOIGT** (`@media (pointer: coarse)`,
  Keko : « plus pratique pour les doigts… juste sur téléphone, pas PC » ; la
  jauge suit, le menu monte, « X disponibles » passe en haut, `--barre-bas`
  dit sa hauteur), **« Cartes » à gauche, qui déroule un menu** (Keko) :
  « Collection » (ce qu'on a, pastille rouge = VERSIONS nouvelles,
  `Possession.nouvelles`, la bulle sur la seule version qu'on n'avait pas) et
  « Toutes les cartes » (le catalogue entier, la même `PageCollection` avec `toutes`,
  les manquantes en grisé, ouvrables en 3D sans « Fusionner ») ; le booster
  rond au centre, **« Deck » à droite**, qui déroule « Mes decks » et
  « Jouer » (la place des stickers, partis avec la fusion ; le compte
  « réunis / 118 » est en tête de la collection). Le panneau filtres a une
  puce « Nouveau ». Icônes dessinées en SVG (`IconeCollection` : trois cartes
  en éventail aux couleurs des crans, sans étoile ; `IconeDeck` : trois cartes
  de dos empilées, un seul trait autour de la pile), trait en `currentColor`. **Elle
  ne se montre que quand rien ne se joue** (`onCalme` : sachet qui attend, ou
  bilan sans paquet à suivre) — jamais pendant la déchirure ni le défilé, **ni
  au bilan avant « Terminé »** (Keko).
- **Le paquet entre dans la collection quand il est ouvert** (`onPaquetOuvert`,
  une fois par numéro). **Changer de page démonte le paquet**, et
  `numeroCourant` survit : on ne retombe pas sur le même tirage, et un sachet
  non déchiré reste le même — *on ne retire pas un paquet en changeant de page.*
- **Une place par VERSION possédée** (`Variante` : normale, holo, animée, holo
  animée ; `compteDe`, la possession compte aussi `ha`, les holo animés) :
  chaque version a sa vignette et son compte, et c'est elle qu'on ouvre.
- **La grille est peinte, pas rendue en 3D** : chaque vignette est
  `peindreCarte` à sa taille d'écran, quand elle entre dans la vue, une à la
  fois — **avec le brillant de la carte 3D au repos** (`brillantDuRepos` : les
  rayons clairs et la bordure sous la lampe, calculés par les chiffres du
  nuanceur ; sans lui les vignettes étaient ternes). *La 3D est gardée pour la carte ouverte* (`CarteOuverte`, la même
  `Carte3D`, avec le holo ou l'animé si on possède l'exemplaire). Une ligne :
  la recherche et un bouton-icône (réglettes) qui ouvre un panneau (trier — récentes, A → Z, rareté,
  niveau —, rareté, type, bonus) — classes `filtres-panneau…`, *`.panneau` est pris par l'archive*.
  Le panneau se ferme en tirant sa tête vers le bas
  (`touch-action: none`, et `overscroll-behavior-y: none` sur `html` tant qu'il
  est ouvert : sinon le navigateur recharge la page).
- **LES STICKERS SONT PARTIS** (Keko, 27/10 : « pas convaincu de la
  lisibilité et du réel intérêt de convertir une carte en sticker ») : le
  décollage, l'album, les stickers collés sur les cartes et leur Like. *Le
  doublon est la progression, sans geste à deviner.* Le peintre sait encore
  poser un sticker collé (`colles`), rien ne le lui demande ; l'histoire est
  dans `docs/emoji.md` et `git log`.
- **Le NIVEAU d'un personnage se gagne en FUSIONNANT ses exemplaires**
  (`Collection.niveaux`, `fusionner`, `aFusionnerPour`) : au personnage,
  toutes versions ensemble, **cinq niveaux**, et *le niveau visé dit combien
  de cartes fusionner, la gardée comprise* (Keko : « pour passer niveau 2 il
  faut deux exemplaires, et niveau 5 il en faut 5 ») — dix doublons du 1 au
  5. **La plus belle reste** (Keko) : la fusion emporte le simple d'abord,
  le holo animé en dernier (`exemplaireAFusionner`). On fusionne depuis la
  CARTE OUVERTE de la collection (étoiles, jauge des exemplaires, « Fusionner
  N cartes » éteint tant qu'il en manque). **« Tout fusionner · N »** en tête de « Ma collection » (`fusionnerTout`, une confirmation si des decks y perdent). **Une flèche d'or qui bondit et brille**, au-dessus du « ×N », marque, sur les vignettes, les cartes qu'on peut fusionner (`.vignette-fusion`). **La fusion FRAPPE la carte**
  (`FrappeDuNiveau`, Keko : « un effet beaucoup plus juicy ») : une étoile
  d'or entre par le bord, en arc, et frappe la place exacte de l'étoile du
  nouveau niveau (`etoileDuNiveau`) — éclair, onde, gerbe d'étincelles ; À
  L'IMPACT la carte flashe (`FlashDeLaCarte`), rebondit et se repeint (`niveauVu`), le titre éclate, le
  son et la vibration partent. « Fusionner » attend que la carte zoomée soit apparue (`apparue`). La collection est fusionnée au clic ; **si la fusion retire des exemplaires à des decks, elle se confirme d'abord** (`pertesALaFusion`, `decksQuiPerdent`) ; depuis l'éditeur d'un deck, ce sont les autres decks qui perdent (`garderPossedeesPartout(…, prioritaire)`). **+1 de puissance par niveau**, l'écu dit la puissance totale ;
  sur la carte, **une étoile d'or cernée de blanc par niveau gagné**, à
  droite de l'écu, aucune au premier (`peindreNiveau`). Les cartes lisent le
  niveau par `declarerLesNiveaux` (posé par `Jeu.tsx`). Une collection du
  temps de l'album relit son niveau (`{ niveau, poses }` → le niveau).
- `&art` et `&peau` gardent le paquet seul, sans barre.
- **La réserve de paquets** (`logic/emoji/reserve.ts`, `RESERVE`) : 10 au plus,
  **un toutes les 10 minutes** (Keko), pleine au départ, décomptée à
  l'ouverture. *Le temps est injecté et rien ne compte des secondes* : on garde
  l'instant de départ de la recharge, l'écoulé se calcule à la lecture — un
  téléphone en veille recharge pareil. La jauge est sous la barre, le compte
  sur le booster rond ; vide, l'écran d'attente montre le minuteur et le
  sachet descend tout seul à zéro ; au bilan, « Ouvrir un autre paquet » cède
  la place à « Prochain paquet dans … ». `&illimite` ne la vide jamais.
- **LA PUISSANCE N'EST PLUS UNE MONNAIE, L'OR EN EST UNE** (Keko, 28/10) : la
  puissance des cartes jouées (le code dit encore « Likes », `IconeLike` = le
  symbole du jeu) ne fait que remplir la jauge des LIEUX (ci-dessous), qui
  rendent de l'OR (`EtatLieux.or`, `IconeOr`). `Collection.likes` reste lu,
  plus rien ne l'augmente. Le compteur (l'or) est en haut à droite **SUR LE
  BOOSTER ET « JOUER » SEULS** (il prenait la place de la colonne du deck) —
  voile sombre, pas de pilule crème —, caché avec la barre ; au doigt, « X
  disponibles » et la tête de « Jouer » (`collection-avec-likes`) passent
  dessous. `&or=N` pose l'or de l'appareil.
- **LES LIEUX** (`logic/emoji/lieux.ts`, `render/Deck.tsx`, Keko 28/10 :
  « je voudrais attaquer les lieux ») : **chaque deck joue sur un lieu**
  (`Deck.lieu`, un deck par lieu, `poserSurLieu`), tous en même temps ; il ne
  joue que complet ET posé, et **un deck qui devient incomplet QUITTE son lieu** (Keko ; `demarrer`). **Sa puissance remplit la jauge du lieu ; pleine,
  elle verse son or dans le COFFRE du lieu** (`remplirLaJauge`), sous sa jauge sur la carte ; une tape l'ouvre et les pièces volent au compteur, l'or versé à leur arrivée (Keko, 29/10 : « plutôt qu'un loot auto » ; `ouvrirLeCoffre`, `CoffreDuLieu`, `public/objets/coffre.webp`, n° 014 du tri). **La Taverne est ouverte au départ,
  les autres s'achètent en or** (`ouvrirLeLieu`) ; **chaque lieu favorise un
  rôle** (`valeurDansLeLieu` : la Mine +1 aux soutiens, l'Arène +1 à la
  mêlée). Trois lieux, un par deck. Jauge 100 → 10 or, lieu à 150 or : de
  moi, à rejuger. **LES PALIERS DE L'HEURE** (Keko : « certains loots ne
  devraient être accessibles qu'aux joueurs puissants ») : chaque jauge
  remplie dans l'heure rend `hausse` (1) or de plus que la précédente, tout
  repart du palier 1 à l'heure pleine (`FENETRE`, `palierDe`, `orDuPalier`) —
  *la récompense suit la VITESSE du deck* ; hors ligne, chaque main tombe dans
  SA fenêtre (`parMain`, `premiere` de `deckAJour`). Prévue : l'ARMURE d'un
  lieu (une main sous X ne remplit rien). **« Jouer » est une CARTE** (Keko : « sous la forme d'une map, avec des
  chemins ») : les lieux en petit (`public/lieux/`, tri de Keko), posés en
  zigzag (`PLACE_SUR_LA_CARTE`), reliés par un chemin pointillé qui monte de
  la Taverne ; le nom au-dessus, la jauge dessous (ses nombres abrégés, « 1,2k », `nombreCourt`), un DECK POSÉ en biais à côté (`DeckPose`, Keko : « juste pour indiquer qu'il y a un deck » ;
  le deck et le lieu ouvrent la PAGE DU LIEU, où tout se fait (Keko) ; là, une tape sur la place ouvre le choix : le lieu et sa place en tête, les étuis dessous, on GLISSE un étui sur la place pour le poser, le deck posé vers la grille pour le retirer, la tape reste — `ChoixDuDeck` ; en pastille à son coin bas extérieur, le MINUTEUR de la main suivante, `MinuteurDeMain`) ; fermés, grisés, « Ouvrir 150 ». Le bonus et le reste
  sont dans l'écran du lieu (une tape sur l'image). Une sauvegarde d'avant les lieux met le deck qui jouait
  à la Taverne (`lireDecks`). Stockage `keko-fantasy-lieux`.
- **Le deck qui joue** (`logic/emoji/deck.ts`, `render/Deck.tsx` ; Keko : « un
  système idle où tu construis un deck ») : trente EXEMPLAIRES possédés
  (`EntreeDeck` : emoji + version, une place par version dans la grille en
  mode deck, menu « Cartes » → « Deck », `ChoixDuDeck`), **un emoji au plus
  une fois par deck, un exemplaire dans un seul deck** (`disponibles`, « pris
  par le Deck 2 » estompé) — **le prendre à un autre deck se CONFIRME** (« Prendre X à Deck 2 ? », `aPrendre`) ; **plusieurs decks** (`Decks`, **TROIS au plus** — `DECKS_MAX`,
  Keko 27/10 ; une sauvegarde qui en a davantage les garde, `DECKS_LUS_MAX`) : **« Mes decks » les montre en ÉTUIS** (`render/Decks.tsx`, Keko :
  « matérialiser les decks par des paquets » ; le DOS des cartes en fond,
  `peindreDosEmoji` sans ses clous, nom frappé en or, la carte la plus forte en fenêtre sur son camp; **LA PUISSANCE D'UN DECK RESTE SECRÈTE** (Keko, 28/10 : ni étui, ni éditeur, ni « Jouer ») ; la ligne de l'éditeur dit « X / 30 cartes » et une bulle complet / incomplet ; rien ne dit lequel joue), une
  tape ouvre l'éditeur — la grille en mode deck, SANS ONGLETS, « ‹ Mes
  decks » pour revenir, en face le crayon (renommer le titre) puis la corbeille, qui confirme dans une fenêtre (la colonne ne dit plus que son compte, ses lignes taisent la rareté : la couleur la dit) ; **au doigt la colonne est un BANDEAU** rangé dans le défilé sous la jauge et au-dessus de la recherche, qui défile avec la page (Keko : pas collé en haut) (`useAuDoigt`, `colonneDuDeck` ; miniatures qui défilent de côté, la grille en trois colonnes) **et le glisser y est remplacé par la TAPE** : une tape ajoute ou retire, l'appui long zoome (`toucher`, `taper`, `APPUI_LONG_MS`) ; la souris garde le glisser-déposer ; complet et posé sur un lieu, il joue tout seul **une main de cinq toutes les dix
  secondes, un de puissance par carte PLUS UN PAR CRAN (commune 1 … légendaire 5,
  Keko ; `ValeurDeCarte` injectée depuis le catalogue), plus le bonus du lieu, sur
  toutes les pages** ; vidé, il se remélange (`melange` seedé, la graine suit). *Le temps
  est injecté* comme pour la réserve : `decksAJour` rejoue l'écoulé à la
  lecture, deck par deck, huit heures au plus hors ligne. Le lieu montre la pile, la
  dernière main résolue carte par carte, son total qui monte. Changer le deck relance sa partie ;
  une carte détruite le quitte. Cadence et limite hors ligne de moi, à rejuger.

### Ce qui reste à trancher par Keko

Voir les sections « CE QUI RESTE À TRANCHER » de `docs/emoji.md` : la plaque
(police, départ, chroma), la rareté (parts, chances, bonus, feuille), le sachet
(tous ses chiffres), les emoji (drapeaux, non classés, poids des animés, dos,
noms longs).

### Les leçons transverses, à ne pas réapprendre

- *Une mesure écrite une fois ne reste pas vraie quand ce qui la produit a
  bougé* ; *deux endroits qui décrivent la même valeur se désaccordent au
  premier réglage* ; *le z se calcule, il ne s'écrit pas*.
- Un canvas peint avant que le GLYPHE soit là part en cache tel quel.
- Une rotation est une translation déguisée en profondeur.
- Quand un signal en conclut un autre, on garantit l'ORDRE, pas le délai.
- Ce qui marche sur la machine de dev et pas chez Keko est une fonctionnalité
  de rendu que son appareil n'a pas (modes de fusion non séparables, vitesse
  de lecture audio pilotée) : d'abord le support, pas le réglage.
- Une sonde vit DANS la page (monde isolé de l'outil) ; une action JS ne
  ramène pas l'onglet au premier plan, une capture si ; quand l'extension
  perd l'onglet, `chrome.exe --headless=new --screenshot` avec un profil à
  part et SwiftShader rend la scène WebGL en 390 × 844.
- Un `git checkout` ne défait pas une sonde, il défait un fichier.
- Ce qui se teste doit pouvoir s'ouvrir d'un lien.

## UN MODE À PART : LE DONJON COOPÉRATIF — `?donjon`

Un clicker coopératif à saisons (Keko, 02/11) : un ennemi commun, des étages,
une semaine par saison, quatre bots et le joueur. **Tout l'équilibrage est
dans `logic/donjon/config.ts`** ; un seul réducteur (`appliquer`) derrière
l'interface `EtatPartage`, prête pour un backend ; l'auto est un tap qui se donne tout
seul (mêmes dégâts, toutes les 2 s, « Auto-tap » l'accélère ; le contour du bouton l'annonce ; un tap à la main remet son compte à zéro), chacun peut être critique (une fonction de l'instant, pas un tirage).
La FORME (0 à 200 % sur les taps) se compte en minutes de spam (dégâts ÷ DPS d'un spammeur), on commence au milieu d'un palier à 100 % (±1 min, le tiers du trait) ; un trait sous le bouton la montre. Le tap a une recharge (0,25 s), règle comprise ; un voile la montre sur le bouton. L'ennemi est une carte du pool sur le camp de sa race, dans une
scène bornée ; on frappe par le bouton « Attaquer », en bas ; le niveau est le bouton des améliorations (il s'allume
quand il reste des points : un point par niveau dans cinq stats libres — Dégâts, Vitesse, Critique, Dégâts critiques, Récupération — et l'arme fait l'identité : épée, dague, bâton — et l'arc, l'épée à deux mains, les deux haches, les deux massues, la lance, les deux marteaux, l'arbalète, le pistolet, le mousquet, la rapière, le fouet, le fléau, les griffes, la fronde, le shuriken, le boomerang, le kunai, le couteau de lancer, le luth et la baguette, PROVISOIRES (ni bonus, ni capacité, ni passif encore, sauf la Taille de l'épée à deux mains, l'Élan des haches, les Points faibles de la lance et de la rapière, le Fracas des massues, des marteaux et du fléau, les Runes de la baguette, la Lacération des griffes et du fouet, la Visée de l'arc, de l'arbalète et de la fronde) —, chacune ses dégâts, sa recharge, son bonus, et DEUX CAPACITÉS de part et d'autre du bouton d'attaque, prises dans un pool — `config.capacites`, plus fortes, à longue recharge ou à condition, sans user la forme ; et un GESTE DE CLASSE, une COMPÉTENCE ACTIVE qui change le jeu au doigt : les taps à la main le chargent (`taps`, l'auto ne compte pas), LE BOUTON DE GAUCHE de l'attaque l'ouvre quand on veut (un seul à la fois ; changer d'arme le décharge) ; la capacité de l'arme a le bouton de droite, UNE PAR ARME (Frappe lourde, Furie, Boule de feu ; Brise-garde, Lames de l'ombre et Méditation attendent une place) ; à côté, un PASSIF SIMPLE, l'OUVERTURE, le même pour toutes les classes, ouvert par une chance à chaque tap à la main (pas l'auto ; une pitié ; jamais pendant un geste) : une cible d'or 1,2 s sur l'ennemi, touchée, un coup (`ouverture`, ×0,1 ÷ chance) — les deux épées taillent (des traits à tracer d'un geste, en série de plus en plus rapide), les deux haches prennent leur élan (poser le doigt, lâcher quand la charge est dans la zone ; tout tombe en un coup au premier manqué), la dague, la lance et la rapière enchaînent des points faibles à toucher à temps, qui frappent tous au premier manqué, les massues, les marteaux et le fléau frappent en Fracas (toucher quand l'anneau recouvre le rond), les griffes et le fouet lacèrent en rafale (tapoter 2 s le plus vite possible, puis chaque tap revient en griffure), l'arc, l'arbalète et la fronde visent (une cible va et vient sur un segment de l'ennemi, on la touche ; une tape à côté, c'est raté ; tout tombe en un coup au premier raté), le bâton et la baguette tracent des runes (relier au doigt, d'un trait, les points d'une rune dans l'ordre ; un point de plus à chaque rune, tout tombe en un coup au premier raté) — `config.passifs`, `config.ouverture` ; à mains nues, ni l'un ni l'autre ; et son COUP À L'ÉCRAN : l'épée tranche d'un trait droit, la hache d'un croissant, la dague ouvre une plaie, la massue cogne, la massue à deux mains en plus long, l'arc tire la flèche, l'arbalète un gros carreau, le pistolet et le mousquet explosent, la lance perce d'un estoc qui se retire, la rapière d'une aiguille, le fouet claque, le fléau tombe au bout de sa chaîne, les griffes lacèrent de trois entailles, la fronde tire en cloche, le shuriken tournoie et se fiche, le boomerang revient, le kunai et le couteau de lancer se lancent comme la flèche, le luth joue des notes, la baguette lance un orbe, le bâton un gros orbe plus lent, le marteau tombe à plat et écrase, les armes à deux mains fendent de haut en bas, les mains nues frappent d'une onde ronde) ; toutes les classes CSS sont préfixées `donjon-` (`.moi` est
prise par l'archive). `npm run donjon` simule une saison. `&neuf` repart de zéro. Tout
est dans `docs/donjon.md`.

## UN TEST À PART : LE GÉNÉRATEUR D'ICÔNES — `preview.html`

Des icônes tirées d'un identifiant (même id, même visuel), palettes fixes,
symétrie : en SVG plat, trois races × trois rôles de
vaisseaux, planètes, astéroïdes, origamis qui se déplient, gribouillis,
personnages en trois styles, héros, masques, créatures de type, emoji gobelins à la Noto (finis dans Inkscape : `cubiques`, `Forme.flou`) ; en 3D toon
figurines, vaisseaux, stations, planètes, astéroïdes et la
créature de Keko modélisée (`feuillu.ts`). `logic/procgen/` (pur, dans
`npm run verif`), `ui/procgen/` (`renderIcon`), la page
`preview.html?serie=N` hors du jeu. **Aucun emoji n'est remplacé.** Tout est
dans `docs/procgen.md`.

## LA SECONDE COLLECTION : LES PEINTURES — `?paquet&art`

Gardée ouvrable, plus travaillée. Pipeline `npm run peintures` (Wikidata +
Wikipédia, 2 840 cartes, seuil `--seuil=N`, œuvre entière avec
`illustrationEntiere`). Tout est dans `docs/peintures.md`, mesuré avant le
rangement et non rejoué depuis.

## Architecture — la règle à ne pas casser

```
src/
  logic/   # PUR : aucun accès au DOM, à Date.now() ou au hasard non seedé
    rng.ts       # mulberry32 seedé — tout aléatoire passe par là
    paquet.ts    # le tirage d'un paquet — générique sur l'échelle de rareté
    quantiles.ts # le découpage en crans PAR GROUPE — les deux collections le lisent
    emoji/       # LE PROJET : une carte = un EMOJI
      types.ts      # CarteEmoji, la validation, les seize groupes (neuf d'Unicode + cœurs, créatures, mains, corps, nature, éléments, véhicules), les cinq crans
      tirage.ts     # les deux bonus, holo et animé, tirés à l'ouverture
      collection.ts # ce qu'on a obtenu : ajouter un paquet, relire le stockage
      deck.ts       # le deck de trente qui joue tout seul sur son lieu : mains, cycles, puissance, temps injecté
      lieux.ts      # les lieux : jauges, or, achat, bonus de rôle
    procgen/     # LE TEST : humain, alien ou biologique × combat, minage, station ; une planète ou un astéroïde — dessinés depuis un id (chemins SVG, pas de DOM)
    paintings/   # la seconde collection : une carte = une PEINTURE
      types.ts      # CartePeinture, la validation, le siècle, les rayons
    combat.ts    # ARCHIVE : le tour par tour, les cartes, les effets
    descente.ts  # ARCHIVE : la boucle de run
    hub.ts       # ARCHIVE : l'armurerie
    armes.ts     # ARCHIVE : le catalogue des pièces et de leurs sets
    cartes.ts    # ARCHIVE : les groupes d'ennemis, la table de butin
  render/  # LE RENDU (React + R3F)
    texture-carte.ts # LA CARTE peinte au canvas — le coeur des deux collections
    Carte3D.tsx      # le pavé, ses matériaux, sa place amortie
    Jeu.tsx          # les deux pages (booster, collection) et la barre de navigation
    Paquet3D.tsx     # l'ouverture d'un paquet : l'emoji par défaut, `&art` les peintures
    Collection.tsx   # la grille des cartes obtenues, et la carte ouverte en 3D
    Deck.tsx         # la page « Jouer » : la pile, la dernière main et son total qui monte
    peinture-vignette.ts # la carte peinte en petit (vignette), et sa holo
    Sachet3D.tsx     # la pochette qui se déchire en brûlant, avant la rangée
    carte-emoji.ts   # CarteEmoji -> CarteAPeindre
    carte-peinture.ts # CartePeinture -> CarteAPeindre
    emoji-anime.ts   # le WebP animé décodé image par image
    Scene.tsx        # ARCHIVE : la descente entière
    Armurerie3D.tsx  # ARCHIVE : le coffre et le chargement
    Main3D.tsx       # ARCHIVE : l'éventail et le geste de la main de combat
  ui/      # CE QUI SORT DU PUR : les entrées-sorties et le chrome
    emoji.ts        # chargerEmojis() : le fetch du catalogue (logic/ est pur)
    procgen/        # renderIcon() : le dessin engendré rendu en <svg> ; la page preview.html
    collection.ts   # la collection dans localStorage — le seul à y toucher
    peintures.ts    # chargerPeintures()
    texte-carte.ts  # le texte d'une carte, sans DOM
    art.ts + art/   # les illustrations et leur table
    sons.ts         # les sons synthétisés
    version.ts      # le garde-fou anti-cache
    styles.css      # tout le chrome HTML
  entree.ts  # l'aiguillage : l'emoji par défaut, `?extraction`, `?ecusson`
scripts/   # HORS du build Vite : lancé par `node`, pas couvert par tsconfig
  outils.ts               # cache par requête, lots, journal — partagé
  generate-emoji.ts       # Unicode + CLDR -> public/data/emoji.json
  sparql.ts               # le Query Service en CSV, par tranches, troncature détectée
  commons.ts              # la fabrique d'URL de vignette, et l'année d'une date
  generate-paintings.ts   # Wikidata + Wikipedia -> public/data/paintings.json
  .cache/                 # le cache des requêtes, gitignoré
```

**CE QUI EST PARTI AU RANGEMENT**, et c'est `git log` qui le garde : les deux
dossiers `logic/animals/` et `logic/characters/`, leurs convertisseurs de carte
et leurs chargeurs, leurs deux pipelines (dont `generate-characters.ts`, 115 Ko
de SPARQL et de CirrusSearch), la table des 701 métiers — et **tout `logic/board/`
avec `render/board.ts`, `render/duel.ts` et `generate-links.ts`**, qui lisaient
le catalogue des personnages et le graphe de leurs articles.

*`scripts/sparql.ts` et `scripts/commons.ts` ne survivent que par les
peintures* : le jour où elles tombent, ils tombent avec.

`logic/` doit rester testable sans navigateur. Ce dont il a besoin du monde
extérieur (horloge, seed, catalogue) lui est **injecté** depuis `ui/` ou le
rendu. **Ne pas importer `ui/` ni `render/` depuis `logic/`.**

Toute règle va dans `src/logic/` et doit être jouable sans DOM. Tout tirage
aléatoire passe par le RNG seedé.

**C'EST CETTE RÈGLE QUI A RENDU LE RANGEMENT POSSIBLE EN UN COMMIT.** Les
formules de rareté, les quantiles et le tirage d'un paquet ne savent rien de
leur catalogue — `logic/paquet.ts` ne demande à une carte que son identité et
son cran — donc retirer deux modes sur quatre n'a touché ni le tirage, ni le
peintre, ni le geste. *C'est la quatrième fois que la pureté rend ce qu'elle
coûte*, après les deux changements de moteur et la suppression du jeu 2D.

**LA SEULE SAUVEGARDE EST LA COLLECTION D'EMOJI**, et elle est revenue par la
porte prévue : `logic/emoji/collection.ts` dit ce qu'est une collection, y
ajoute un paquet (date injectée) et relit sans confiance ce qu'on a gardé ;
`ui/collection.ts` est le seul à toucher `localStorage`. *Elle vit sur
l'appareil*, il n'y a pas de compte. `STATE_VERSION`, `GameState` et le
`StoragePort` du jeu 2D restent partis.

## Contraintes mobile — l'essentiel

Le détail (variables CSS, pièges de `%` dans une variable, formats vérifiés,
plein écran, sons synthétisés, arches) est dans `docs/mobile-et-sons.md`.

- Cibles tactiles **≥ 48 px**. Tester au doigt.
- **La collection est en portrait et n'exige rien** ; **LE TÉLÉPHONE EN
  PAYSAGE MARCHE AUSSI** (Keko, 27/10) : la barre devient un RAIL VERTICAL À
  GAUCHE (`(pointer: coarse) and (orientation: landscape) and (max-height:
  32rem)`, `--rail`), l'éditeur de deck reprend sa colonne de droite (le
  bandeau est au portrait seul), la carte ouverte passe à gauche, ses lignes
  à droite (`carte-ouverte-a-cote`) ; le paquet prend la mise en page paysage
  du PC. L'archive reste en paysage avec son écran de rotation
  (`paysage-requis`). Le manifeste dit `any` et **porte la date du build** (`manifesteVersionne`) ; une app
  installée fige l'orientation de son manifeste, il faut la réinstaller.
  **L'icône est le symbole de Keko** (le poing d'or sur l'écu, `icone-emoji*`,
  engendrées par `scripts/generate-icone.py` depuis `Symbole.png`). **`?vaisseau` est sa propre app, « Nova Drifter »** (13/11) : `index.html` lui substitue `manifest-vaisseau.webmanifest` et ses icônes `nova-*.png` (dessinées par `scripts/generate-icone-vaisseau.py` : une nova d'or et la dérive d'un vaisseau autour).
- Toute ressource de `public/` est servie sans empreinte : **son URL porte la
  date du build**, sinon la remplacer ne change rien. La casse et les accents
  du nom comptent (GitHub Pages est sous Linux) : on recopie depuis `ls`.
- Le jeu ne scrolle jamais ; l'interface est en `rem`, `html { font-size:
  clamp(16px, min(0.6vw + 13.4px, 2.4vh), 24px) }` ; c'est la hauteur qui
  manque, jamais la largeur.
- `cssTarget` dans `vite.config.ts` ; plancher Chrome 111 / Safari 16.2.
- Les sons de Keko sont des fichiers AAC dans `public/` ; le contexte audio ne
  naît que sur un geste, aucun son ne peut casser le jeu, le cache ne retient
  que les succès.

## Commandes

```bash
npm run dev          # dev local -- la racine ouvre la collection d'emoji
npm run dev:mobile   # vite --host -> tester sur le téléphone via l'adresse Network
npm run build        # tsc (types) puis vite build ; doit passer sans erreur
npm run verif        # vérifications des règles, sans navigateur
npm run emoji        # (re)engendre public/data/emoji.json depuis Unicode + CLDR
npm run emoji -- --peau   # le banc avec les variantes de peau -> emoji-peau.json
npm run peintures    # (re)engendre public/data/paintings.json (la seconde collection)
npm run equilibrage  # ?vortex : mesure la puissance des 36 armes par la règle (docs/vaisseau.md)
```

Les deux pipelines tournent **hors du build** et profitent du cache de
`scripts/.cache/`, donc une relance ne redemande que ce qui avait échoué ;
`--frais` l'ignore.

**LES ROUTES**, et toutes marchent :

| | |
|---|---|
| la racine, `?paquet` | la collection d'emoji |
| `&peau` | le banc avec les variantes de couleur de peau |
| `&art` | les peintures |
| `?paquet=<n>` | rejoue un tirage précis |
| `&nu` | saute le sachet |
| `&illimite` | la réserve de paquets ne se vide jamais, pour tester sans attendre |
| `&retirer` | retire la moitié des emoji de la collection DE CET APPAREIL, au hasard, avec tous leurs exemplaires ; les niveaux ne bougent pas — le miroir de `&debloquer` |
| `&oublier=<id>[,<id>]` | ces emoji quittent la collection DE CET APPAREIL, cartes ET niveau (les decks suivent) — pour effacer ce qu'un test y a laissé |
| `&page=collection`, `&page=catalogue`, `&page=decks`, `&page=deck`, `&page=jouer` | ouvre cette page d'emblée, sans l'accueil — *ce qui se teste doit pouvoir s'ouvrir d'un lien* |
| `&decks=N` | des decks de test PLEINS jusqu'à N (20 au plus) ; la collection DE CET APPAREIL reçoit les exemplaires simples qui manquent ; avec `&debloquer`, après lui |
| `&or=N` | pose l'or DE CET APPAREIL (pour ouvrir un lieu sans attendre) ; rouvrir ne double rien |
| `&debloquer` | complète la collection DE CET APPAREIL jusqu'à la moitié du catalogue, au hasard, sans « Nouveau » ; rouvrir ne double rien ; `&debloquer=tout` : tout le catalogue |
| `&bonus` | la dernière carte est 🥂 **animée, sans holo** |
| `&perso` | la première carte est 🫠, peinte depuis l'emoji dessiné par Keko (`Test.png`) |
| `&holo` | toutes les cartes du paquet sont holographiques (`?cosmos=0` : sans les paillettes) |
| `&anime` | toutes les cartes du paquet sont animées (une carte non animable cède sa place à une animable du même cran) ; `&holo&anime` : que des holo animés |
| `&gerbe` | tire la déchirure puis s'arrête, pour juger les étincelles |
| `&craque` | le fichier `cracks.aac` en boucle, tel quel, dès le premier contact — *pour savoir si c'est le fichier ou le jeu qu'on n'entend pas* |
| `&son` | la ligne de diagnostic du son pendant la déchirure : chemin, état et horloge du contexte, `pf`, la dose du craquement, le doigt — *l'appareil dit ce qu'il voit* |
| `?contour=fin\|plaque\|large`, `?texte=sombre`, `?titre=crans`, `?dos=gabarit` | les bancs du gabarit |
| `?fond=sombre` | le fond du paquet sans lumières ni emoji flottants |
| `?bloom=0` | le paquet sans le halo des points brillants |
| `?plaque=cran` | la plaque teintée du cran, au lieu du blanc |
| `?lueur=1` | la lueur floutée du sujet derrière l'emoji (retirée par défaut) |
| `?sticker=0` | l'emoji nu, sans son cerne de sticker |
| `?brillant=0`, `?rayonsbrillants=0`, `?lin=0.09` | la bordure, les rayons clairs sans leur brillant ; le lin tressé essayé puis retiré |
| `?visage=🤩` | un autre emoji à la place du « o » du titre du sachet |
| `&frappe=lent` | la frappe de la fusion cinq fois plus lente, pour la regarder |
| `?niv=N` | montre le niveau N (1 à 5) sur toutes les cartes, quel que soit leur vrai niveau |
| `?sombres=0.6` | la part de lumière des rayons clairs posée sur les sombres (0,4 par défaut, 0 = l'ancien contraste) |
| `?camp=0`, `?camp=ancien`, `?brillantfond=doux\|eclat` | les cartes sur l'éclat ; le premier camp (rochers devant) ; le camp sous une lueur, ou sous les pointes brillantes de l'éclat |
| `?rayons=0`, `?touches=1`, `?decor=bleu` | derrière l'emoji : sans les rayons du cran, avec les touches de clavier, avec le bleu nuit commun au lieu de la nuit du cran |
| `?donjon`, `&neuf`, `&armes=N`, `&fleche`, `&rune` | le donjon coopératif ; `&neuf` (ou le bouton « Recommencer », deux tapes) oublie la saison de cet appareil ; `&armes=N` montre N armes dans l'armurerie (test de la grille) ; `&fleche` rend à la dague la flèche de l'arc ; `&rune` rend au bâton le cercle de rune, gardé pour ailleurs |
| `?invaders` | les envahisseurs, un side project : un Space Invaders au doigt, les vaisseaux du générateur (`docs/invaders.md`) |
| `?tourelle` | sa variante : la tourelle fixe tire seule, les ennemis foncent, trois améliorations au choix entre les vagues |
| `?survivor`, `&controle=suivre` | un Vampire Survivors : le héros au manche flottant, les armes frappent seules, trois choix à chaque niveau ; l'autre contrôle, le héros marche vers le doigt (`docs/survivor.md`) |
| `?commande`, `&acte=N` | la commande action, un side project : un roguelike au tour par tour à la Paper Mario : un petit magicien et ses sorts, chacun son geste (la boule de feu qu'on charge, l'éclair aux anneaux, les missiles qu'on tapote), la garde au bon moment, sur une carte à embranchements (élites, feux, boutiques, événements, or et objets) ; `&acte=N` commence à l'acte N (`docs/commande.md`) |
| `?vaisseau`, `&direct`, `&controle=suivre`, `&minerai=N`, `&ennemi`, `&quai`, `&tresor=N`, `&pieces` | le vaisseau — NOVA DRIFTER, son titre (Keko, 11/11) : il s'ouvre sur un écran ÉTEINT, « Toucher pour allumer » (« Cliquer » à la souris) — un navigateur ne joue aucun son avant un geste, alors le geste passe devant —, dont la tape allume le tube et fait frapper le titre AVEC LEURS SONS (une nova, le vaisseau monté qui dérive), puis « Toucher pour commencer » ouvre le hangar ; `&direct` saute tout —, un side project : un petit vaisseau en PIXEL ART (pixelfx) qu'on pilote au manche flottant du survivor — le manche POUSSE, le vide freine à peine, le nez suit ; LES CAPACITÉS ACTIVES à charges (12/11) ont leur geste — une tape sur leur case, en bas à droite, ARME ; un appui sur la moitié droite vise et lance au relâchement — mais aucune n'est montée : la bombe d'essai est retirée, sa règle reste dans `jeu.ts` (L'ÉCRAN A DEUX MOITIÉS, 12/11 — leur côté se règle dans l'onglet « PARAMÈTRES » de la feuille « Plus » : un doigt à GAUCHE pose le manche du vol, un doigt à DROITE celui du REGARD — il tourne le nez sans pousser, la caméra avance vers le nez — ou la visée d'une capacité armée ; LE TIR RESTE AUTOMATIQUE (14/11 : ce manche faisait tirer à la main quand on le tenait, retiré) ; LE ZOOM EST AUTOMATIQUE, PAR LA VITESSE (14/11, à l'essai : de près à l'arrêt, jusqu'à ×1,7 à la pointe ; le monde a son tampon et son canevas, l'interface garde sa taille ; `&zoom=boutons` rend les boutons « + » et « − ») ; SUR PC, ZQSD vole et LA SOURIS VISE) —, un champ d'astéroïdes infini et seedé qui repousse — UN AUTRE À CHAQUE VOL, ciel compris, pour l'instant (une graine tirée au décollage ; `&graine=N` la fixe, 0 = l'espace de toujours) —, trois couches d'étoiles et QUATRE d'ASTRES en parallaxe, voilés par la distance et variés par leur graine (`celeste.ts` : nébuleuses de gaz, planètes de sept textures, anneaux, lunes, galaxies, étoiles de quatre feux, pulsars, trous noirs, astéroïdes énormes ; la planète à anneaux fixe derrière la base n'est plus que dans le ciel de la graine zéro), un foreur laser sur le toit qui mine les roches en pépites (trois minerais, fer / or / cristal, les filons visibles sur la roche disent sa richesse, l'or et le cristal loin du départ), UNE SEULE STATION, LA BASE, au point de départ (Keko, 11/11 : « un seul point d'entrée et de sortie » ; les extracteurs par case de 4 500 unités restent écrits, éteints par `station.seule`) : une vraie station spatiale animée qu'on survole (EN DEUX PLANS : le pont au plan du vol, le reste plus bas — plus sombre, en parallaxe, sous l'ombre du pont et du vaisseau), la flèche jaune y ramène, dans une zone calme (aucun rival ne naît tant qu'on est à moins de 380 d'elle) : dix secondes à quai achèvent l'expédition et mettent le minerai porté en banque — LE SEUL MOYEN de le sécuriser, il se perd avec la coque —, LA SOUTE S'OUVRE EN VOL (la plaque de soute est un bouton ; le monde en pause, on y LARGUE du minerai, qui est détruit, et on y REFUSE la collecte d'un minerai (l'aimant l'ignore) — Keko, 11/11 : le fer ramassé par l'aimant prenait la place du cristal), un rival qui mine les mêmes roches, tire dès qu'il voit le joueur et accourt vers une extraction en cours, mais FUIT une fois chargé de 10 pépites (son laser ne sert qu'à miner ; seules les armes du hangar l'abattent) ; UN HANGAR avant de décoller (vu de dessus, le vaisseau posé sur son aire, plus de monde ni de consignes derrière), où le TRÉSOR (le minerai extrait, gardé sur l'appareil) achète des pièces qui restent — propulseur (accélération, pointe, nez), coque (points, poids, bouclier, SOUTE, et combien d'OUTILS et d'ARMES elle porte ; chaque pièce a un POIDS, le total fait l'inertie et s'affiche au hangar — et, dans un choc, un vaisseau assez lourd TRAVERSE une roche assez légère en la brisant (12/11) — un système d'énergie / réacteur a été essayé et retiré le 09/11, « on le garde pour des compétences actives »), les outils (trois foreuses — débit, portée, aimant — ou un RADAR qui désigne le rival : sans foreuse on ne creuse pas, on chasse), les armes qui tirent seules sur le rival (canon, mitrailleuse, missiles guidés) ; LA COULEUR DU CHÂSSIS se choisit sur sa page, par le bouton « Couleur » à gauche de « Changer », dix livrées libres (12/11 ; `LIVREES` dans `rendu-vaisseau.ts`) ; LES PLACES D'OUTILS ET D'ARMES SONT FIXES (une pièce reste à la place où on l'a mise, la 1 peut rester vide) et la même pièce débloquée se monte à plusieurs places —, toutes visibles sur le vaisseau, chacune décrite par des JAUGES comparées à la pièce montée, le prix affiché avec le solde ; LES MISSIONS (le code dit « quêtes » ; renommées le 12/11) (11/11 ; `logic/vaisseau/quetes.ts`) : un quatrième onglet — d'abord un TUTORIEL, une quête à la fois, dont deux OUVRENT LE COMMERCE puis LA TECH (ces onglets ne sont pas dans la barre avant), puis toujours UNE QUÊTE PAR ACTIVITÉ tirée d'un catalogue, toutes en parallèle, payées en crédits qu'on réclame (`&tuto=0` passe le tutoriel) ; une vue LABO (affichée « RECHERCHE » depuis le 12/11, après « TECH » ; l'ENTREPÔT s'affiche « COMMERCE » (« Comptoir » essayé puis retiré le 12/11) — les identifiants du code ne changent pas), L'ARBRE DES RECHERCHES (Keko, 11/11 ; `logic/vaisseau/labo.ts`) : découpé PAR ACTIVITÉ (minage, combat, exploration, commerce — celle-ci agit sur le marché), sans lien entre branches, trois rangs par branche (un rang s'ouvre quand un nœud du rang d'avant est débloqué), trois sortes de nœuds — une PIÈCE (débloquée, elle paraît AU HANGAR, où « Acheter » et son prix en crédits tiennent la place d'« Équiper »), un PASSIF (acquis, vaut pour tout vaisseau), une MÉCANIQUE (acquise ; la première : la POSTCOMBUSTION, une double tape en vol) — et UN NŒUD SE DÉBLOQUE TOUJOURS EN MINERAI de l'entrepôt ; les pièces d'aujourd'hui y sont posées en attendant leur refonte (chaque branche aura ses châssis et propulseurs) ; le hangar montre ce qu'on a et ce que le labo a débloqué — la page d'une place ne montre que LA PIÈCE ÉQUIPÉE et « Changer », qui ouvre un panneau plein écran de toutes les pièces où l'on équipe, achète ou retire (12/11) (une cible verte marque la zone du vaisseau que la catégorie concerne), une vue ENTREPOT (onglets en colonne à gauche) : la grille d'inventaire à la place du vaisseau, une icône par minerai, la fiche du minerai choisi et son COURS en CRÉDITS — la monnaie du jeu, qui paie les pièces —, et « Vendre » ouvre LE MARCHÉ (Keko, 11/11 ; `logic/vaisseau/marche.ts`) — NU AU DÉBUT (12/11) : vendre au cours, c'est tout ; la courbe (`courbe`) et le prix fixé (`ordres`) sont deux mécaniques de la branche commerce de la recherche — : la courbe du cours (une fonction du temps, injecté, par pas d'une minute), une quantité sur un curseur, vendue AU COURS tout de suite ou par un ORDRE à prix fixé qui réserve le minerai et se règle quand le cours l'atteint, même hors du jeu (`&marche=N` accélère l'heure du marché) ; LA FLOTTE (14/11, `logic/vaisseau/flotte.ts`) : LE VAISSEAU EST L'UNITÉ DU JEU — un modèle a SES châssis, SES propulseurs (vitesse, accélération ET maniabilité), ses armes légères ou LOURDES selon ses places, ses outils ; LA RECHERCHE DÉBLOQUE DES VAISSEAUX (carrés), des passifs (ronds) et des déblocages clés (losanges), PLUS AUCUNE PIÈCE ; chaque vaisseau a sa suite de missions (onglet « Vaisseaux » des missions), qui n'avance qu'en le pilotant, et chaque mission réclamée OUVRE UNE PIÈCE À L'ACHAT sur lui, en crédits ET en minerai — ON CONSTRUIT DES EXEMPLAIRES (« ×N », un par place), et CEUX QUI SONT MONTÉS SONT PERDUS AVEC LE VAISSEAU ; les pièces de base d'un vaisseau ne se perdent pas ; `&ouvertes` les ouvre toutes, `&crash=N` détruit le vaisseau après N s; LA FOREUSE NE SERT QU'AUX ROCHES ; TOUT EST EN PIXELS dans le seul canvas, l'écran, le hangar, le manche et la date du build compris (Keko : « plus un seul élément non pixel » ; la police du dépôt, des capitales sans accents ; les plaques et le mot en relief des effets ui/ du dépôt) ; LE CAP (13/11) : LES DEUX MANCHES EN PAYSAGE, pour la coop et le PvP, « un pouce suffit, le second est un supplément » — TÉLÉPHONE COUCHÉ, LE VOL EST EN PAYSAGE (vue fixe 320 × 180, deux bandeaux de côté) et TOUTE LA BASE AUSSI (un rail d'onglets à gauche, une ligne de titre, la scène de l'onglet à gauche — vaisseau, grille, arbre — et son contenu dans une colonne de 180 à droite, dessinés par les fonctions du portrait à travers `fenetre`) ; l'écran éteint et l'accueil aussi (le titre à gauche, le vaisseau à droite) ; le portrait reste, c'est l'orientation du téléphone qui choisit ; LA VUE DU VOL EST FIXE, 180 × 320 SUR TOUS LES ÉCRANS debout (11/11 : la hauteur en trop va à deux bandeaux d'interface, en haut — soute, porté, coque — et en bas — le pouce ; la date du build n'est plus que dans la feuille « PLUS ») ; LE VOL PARLE LA LANGUE DE LA BASE (11/11 : le vaisseau et le rival par le rendu du hangar, les nuées en pixels cuites dans le fond, la soute, le porté et la coque en plaques, les ressorts et les gerbes de la base) ; `&minerai=N` part avec N pépites, `&ennemi` fait naître le rival tout de suite, `&coque=N` part avec N points de coque au plus, `&astres` pose un astre de chaque sorte autour de la base (la vitrine du fond), `&coup=N` donne un coup toutes les N secondes sans percer la coque et `&bouclier=N` ajoute N points de bouclier (le banc de la barre de blindage : une barre de longueur fixe, un trait par point, le bouclier en bleu à son bout (13/11) ; la soute en face est son miroir, sans chiffres, un coup joué comme le « health bar hit » de pixelfx), `&quai` fait courir le compte de l'extraction dès le départ, `&tresor=N` pose N fer de trésor, `&stock=N` N pépites de chaque minerai (pour l'arbre du labo), `&tuto=0` passe le tutoriel des quêtes, `&credits=N` pose N crédits, les quantités de RESSOURCES s'écrivent en court au-delà de quatre chiffres (« 12k », « 1,2M », `montantCourt` : les cases ; la fiche du minerai garde l'exact) — LES CRÉDITS, EUX, TOUJOURS EN ENTIER (12/11 : ils ont LEUR LIGNE dans la barre du haut, sous le titre de la vue, qui reste en grande lettre), `&doigts` la ligne de diagnostic des deux manches, `&armes` donne les trois armes au hangar, `&latence` affiche la latence audio, `&sons=arcade` rend les anciens sons de ZzFX (les sons sont COMPOSÉS par `synthe.ts` — sinus, souffle filtré, réverbération, stéréo, calculés dans un Worker —, réglés à la mesure ; l'arrivée du vaisseau a son son, et la charge de l'extraction une note qui monte d'une octave avec l'arc), `&onglets=N` des onglets d'essai jusqu'à N (dans la feuille « PLUS » de la barre du bas ; la base est en quatre étages : la barre du haut avec la vue et les crédits, la scène, le contenu, la barre des onglets en bas), `&pieces` ajoute des dizaines de pièces d'essai au hangar (`docs/vaisseau.md`) |
| `?vortex`, `&direct`, `&vaisseau=ID`, `&arme=ID`, `&evenement=balise|station|portails|couveuse|nids|or|capsules` (la partie commence par lui ; sept sortes, quatre tirées au hasard par partie), `&pres` (les événements tout près, 12 s), `&lent=N` (le jeu N fois plus lent), `&peau=ID`, `&consume`, `&meteore=eclat`, `&coop`, `&salon[=CODE]`, `&rejoindre=CODE`, `&pseudo=X`, `&hangar` | un autre jeu sur le moteur du vaisseau (14-15/11) : `&coop`, L'ÉQUIPAGE (22/11, `avancerLEquipage`) — un second vaisseau dans le même monde, la moitié droite de l'écran (les flèches) le pilote ; monde, insectes, pépites et niveau communs, chacun sa vie, ses armes, ses talents ; À DISTANCE (22/11, `reseau.ts`, PeerJS), JUSQU'À QUATRE : « Inviter », dans les autres onglets du hangar, demande le pseudo et donne le lien (`&salon[=CODE]` d'un lien) ; l'invité arrive par `&rejoindre=CODE`, donne son pseudo ; les joueurs du salon sont à gauche du vaisseau au hangar ; « Décoller » dit PRÊT (enfoncé, une seconde tape l'annule), tous prêts, la partie part pour tous ; l'hôte fait tourner le monde, chacun pilote son vaisseau chez lui ; `&pseudo=X` le donne d'un lien (huit lettres au plus), `&hangar` saute l'accueil ; on défendait un portail contre des vagues d'insectes — PLUS DE PORTAIL DEPUIS LE 20/11, UN VAMPIRE SURVIVORS-LIKE : les insectes naissent hors de vue autour du vaisseau et foncent sur lui, en un FLOT CONTINU de plus en plus soutenu (plus de vagues, `continu`), en évitant les roches qui dérivent (`sansPortail`) et en chassant jusqu'au bord de la tempête (22/11, `approcheDuBord`), DANS UNE ARÈNE RONDE bordée d'une TEMPÊTE (`arene` : l'énergie ronge, ses roches frappent, elle retient ce qui s'y enfonce ; LES INSECTES L'ÉVITENT TOUJOURS, et y meurent sans butin, rongés comme le joueur ; `&bord` y décolle ; `&flot=N` : N insectes par seconde dès le départ ; LE MOUCHERON, le menu fretin, LE CORNU, l'insecte de milieu de gamme, et LE CUIRASSIER, le blindé — `&moucherons=P`, `&cornus=P`, `&cuirassiers=P` en mettent cette part dès le départ ; LA LARVE EXPLOSIVE (28/11, `invasion.larve`, `&larves=P`) : TROIS AU PLUS À LA FOIS, cadavres compris (`larve.max` ; contre les chaînes sans fin), 5 % du flot, une fois et un tiers la taille d'un petit ; une larve volante à poche de bile, qui s'arrête à 22 du vaisseau — plus près que le bord de sa zone, 36 —, s'amorce et explose 0,9 s plus tard ; SON TÉLÉGRAPHE EST UNE TEXTURE AU SOL, sous tout le monde — ÉPURÉ (la toile de veines, « trop chargée ») : le cercle de la zone en trait fin, un disque translucide qui le remplit du centre vers le bord, de fines ondes dedans, le tout qui bat en clair sur la fin (`dessinerLesAmorces`) — la qualité est dans l'animation, pas dans le détail ; TOUS LES TÉLÉGRAPHES DES ENNEMIS SONT ROUGES (Keko : le joueur doit lire le danger, et que ce n'est pas un de ses effets) ; abattue, SON CADAVRE EXPLOSE quand même (`Monde.larvesMortes`) ; SON EXPLOSION BLESSE AUSSI LES INSECTES de sa zone (la vie d'un petit ; une autre larve y laisse son cadavre : une chaîne) ; TOUS LES INSECTES DU VORTEX SONT DES RAIES DU VIDE, l'espèce du colosse (28/11 : « on a déjà les Xénoïdes pour les insectes » — `RAIES`, `peindreUneRaie` : un manteau indigo peint au pixel, échine d'os, cœur de bile, yeux rouges, filaments ; chaque sorte sa silhouette ; le code dit encore « insecte » ; `&bestiaire` les montre immobiles, un de chaque) ; LE CRACHEUR (28/11, `invasion.cracheur`, `&cracheurs=P`) : il approche, tient sa place à portée (95, recule sous 60), vise 0,45 s — sa gueule rougit — et crache un projectile ROUGE VIF, plus franc que les télégraphes, dessiné par-dessus les insectes, qu'il traverse (`m.tirs`, `arme: 'crachat'`) ; rapide mais évitable (105) ; LE CRACHEUR LOURD (28/11, `invasion.cracheurLourd`, `&lourds=P`) : sa version plus grosse, carapace sombre à cornes, trois gueules — trois crachats en éventail (`tir.eventail`) ; LE COLOSSE, LE PREMIER MINI-BOSS (28/11, `invasion.colosse`, `&colosse` à 2 s) : un grand, quatre fois un petit, 60 fois sa vie ; LES MINI-BOSS SONT L'ÉVÉNEMENT DU MILIEU DE LA PARTIE (02/12, `progression.miniBoss` : la 3e de cinq étapes, le colosse, le spectre ou la citadelle, plus au niveau ; l'ancienne tête de mort du boss sur la barre, la grande à cornes au boss) ; SA BARRE DE VIE ET SA JAUGE DE STAGGER dans l'interface, sous le haut (`dessinerLaBarreDuGrand`) ; LES CONTRÔLES NE CONTRÔLENT PAS UN GRAND, ILS REMPLISSENT SA JAUGE (`ebranler` : givre 5 par quart de seconde au plus, gel net 30, étourdissement 25 sur 100) ; pleine, étourdi 3 s ; UNE RAIE DU VIDE (un manteau indigo en croissant, une échine d'os, des chevrons de bile qui courent, un cœur qui bat sous une fenêtre de chair, trois yeux, quatre filaments — ni pattes ni ailes d'insecte : « plus original et alien ») — REFAIT LE 15/12 EN BOSS DES MONSTRES DE MÊLÉE, le Broyeur-roi : l'acier de la trame, une coque large hérissée de pics, deux scies et une foreuse à plat au nez — : il POURSUIT le vaisseau, à la vitesse du cornu ; de près, L'ONDE DE CHOC (il se concentre, un disque rouge de 130 se remplit autour de lui, puis frappe) ; plus loin, LA CHARGE dans un couloir large comme lui — qui suit le vaisseau en visant où il sera, se fige au dernier tiers de seconde, enchaîne deux courses, traverse les insectes et fait éclater les roches — ; loin, LA SUPER CHARGE, son mouvement (un couloir vers un point près du vaisseau, pas dessus ; elle percute ce qu'elle traverse) ; chacune sa recharge (`menerLeColosse`, `colosse.attaques`) ; la salve retirée, le bond gardé pour un prochain mini-boss ; `&paix` : le vaisseau sans arme, pour juger un ennemi ; `&intouchable` : sans prendre de coup ; `&hasard=N` : N cartes prises au hasard au décollage, comme les niveaux 1 à N (50 par défaut), pour juger le boss en fin de partie ; `&serpent&anneaux=N` : le Léviathan né avec N anneaux, pour juger ses phases ; `&serpent&attente` : il attend que l'arène soit nettoyée, comme en partie) ; LA CITADELLE, LE TROISIÈME MINI-BOSS (15/12, `invasion.citadelle`, `&citadelle` à 2 s) : la fourche du mortier en forteresse, un gros canon rond et quatre canons latéraux — L'OBUS (une bombe plus grosse que celle du mortier, en gros éclats), LA BORDÉE (des éventails par ses canons latéraux, l'ancienne salve du colosse) et LE SAUT, son mouvement (un projectile vers un point près du vaisseau ; il blesse ce qu'il touche, roche ou vaisseau, et là où il finit, elle s'y téléporte, `atterrirLaCitadelle`) — ; ABATTU, ON REVIENT LÀ OÙ L'ON EST TOMBÉ (21/11, `invasion.retour`) — CINQ VIES COMMUNES À L'ÉQUIPAGE, une par retour, épuisées c'est la fin — et LA FIN PAIE EN CRÉDITS, un écran qui compte (22/11, `recompenseDeFin` : pas de prime, le niveau commun, les ennemis et les roches du coup fatal de chacun, les grands de l'équipe ; `&fin=N`) ; à plusieurs, on ne revient que si un allié reste dans le cercle d'or (le compte s'arrête quand il sort), et tous abattus c'est la fin (22/11, `invasion.vies`) —, dix secondes plus tard, dans une explosion de lumière qui nettoie la zone, deux secondes invincible sous une bulle d'or — ; LES TALENTS SONT DES CARTES DE L'ARME MONTÉE ET DE LA FACTION, EN POUR CENT, DE CINQ RARETÉS, QUI S'ADDITIONNENT (21/11, `talents.ts` : +5 à +25 % ; l'arme — dégâts, critique, impact, et selon elle cadence, « ZONE / PORTÉE » ET « CADENCE / DURÉE », LES TITRES DES DEUX CARTES (un « / », pas « et », 27/11) — « ZONE ET PORTÉE », UNE SEULE CARTE (la portée fait aussi la zone, 22/11 ; ce nom partout, 25/11 ; séparées puis refusionnées le 27/11 ; elle grandit aussi la distance du Ricochet, le saut des arcs de l'Orage de la bobine, la course des éclats de la Fragmentation et la distance où la Chasse de l'escorte choisit sa proie) ET « CADENCE ET DURÉE », UNE SEULE CARTE AUSSI (27/11 : « on fusionne zone et portée, mais aussi cadence et durée » — plus de carte « Durée » ; la cadence fait aussi durer ce qui a une vie à soi, POSEES) : TOUTES LES ARMES ONT LES MÊMES CINQ CARTES ; les cartes spéciales s'appliquent AVANT les cartes normales, 26/11 : une carte prise avant l'Impulsion laissait son onde à 16), durée de CE QUI A UNE VIE À SOI — tourelles, mines, créatures, la boule de la bobine, l'orbe de plasma, la balise laser ; jamais une traînée ni une zone, le napalm en sort (Keko, 26/11), feu, corrosion, givre ; « toutes les armes » — la moitié, les stats qu'une arme portée a, `STATS_GLOBALES` ; LES ÉTATS — feu, corrosion, givre, ÉLECTROCUTION (24/11 : les armes de la Sentinelle l'appliquent ; chaque COUP ÉLECTRIQUE — pas un autre — sur un électrocuté a 20 % de chance qu'un arc saute sur un voisin, 60 points, électrocuté à son tour ; l'arc n'en appelle pas d'autre ; `Arme.electrocution`, `ELECTROCUTION_DU_VORTEX`) — NE SONT QUE « TOUTES LES ARMES », au bonus entier, dès qu'une arme portée les applique (`ETATS`, 23/11) ; ILS DURENT 6 S, quelle que soit leur source — `dureeDesEtats`, le vortex seul ; LES CARTES D'ÉTAT DISENT « +X % À TOUS LES EFFETS ET DÉGÂTS LIÉS À » L'ÉLÉMENT ET GRANDISSENT AUSSI CEUX DE SES CARTES SPÉCIALES (24/11, `ConfigVaisseau.renforts` ; pas d'indexation au niveau, Keko : « juste la solution des cartes suffit ») ; QUATRE CARTES SPÉCIALES D'ÉLÉMENT, prismatiques, au pool des spéciales si une attaque portée applique l'élément (24/11, `ELEMENTAIRES`, `ConfigVaisseau.elementaires`) — Gel profond (un coup de givre sur un insecte déjà sous givre, 15 % de le geler net 1,5 s), Propagation (chaque seconde, le feu passe aux voisins à 6 de bord à bord), Affaiblissement (rongé, un insecte mord 30 % moins fort, jusqu'à 60 % avec les cartes Corrosion ; à la place de Point faible, 24/11), Foudre (chaque fois qu'un coup électrique ou un arc électrocute, 10 % que la foudre tombe du ciel : 150, et 75 à 20 autour ; à la place de la Paralysie, « doublon avec le gel ») ; PUIS UNE SECONDE CARTE PAR ÉTAT : Dissolution (corrosion : mort rongé, une flaque d'acide de 1,5 fois sa taille, 3 s, qui ronge et blesse de 30/s), Combustion (brûlure : mort en feu, il explose, 60 à trois fois son rayon), Surtension (électrocution : l'arc frappe tous les insectes à portée), Aura glaciale (givre : tout insecte à 50 du vaisseau est sous givre, sans dégâts ni gel net) ; LA BRÛLURE FAIT 20 PAR SECONDE ET L'ARC D'ÉLECTROCUTION 60, QUELLE QUE SOIT LEUR SOURCE (24/11, `brulureDesEtats`, `arcDElectrocution` ; la carte « Brûlure » grandit la brûlure, les cartes « Dégâts » ne touchent ni l'une ni l'autre) ; LA CORROSION MAJORE DE 20 % (`CORROSION_DU_VORTEX`, 24/11), et seule une attaque qui ronge la relance ; la faction — blindage, vitesse, maniabilité, aimant, expérience, et pour l'Empire la RÉCUPÉRATION — ses plaques ne se réparent plus, elles TOMBENT DES INSECTES (23/11 ; des roches le 22/11), 0,4 % fois la vie de l'insecte — moucheron 0,1 %, cornu 1,6 %, cuirassier 6 % (`invasion.plaque`, `chanceDePlaque`, un écu gris qui ne va qu'à qui en manque, et s'évanouit en clignotant après 12 s, `plaqueTient` ; au hangar, « Vous pouvez ramasser du surblindage. ») —, régénération, capacité du bouclier, déphasage en points ; la corrosion ne fait plus de dégâts sur la durée, le bouclier du vortex se recharge en 10 s après 5 s ; se prennent en maintenant la carte ; `&choix` en ouvre un au décollage, `&rarete=R` ; LA CARTE « PORTÉE » D'UNE ARME À ZONE GRANDIT TOUTE SON ANIMATION, `zoneDuVol`, `&zone=N` — 22/11 ; AUX NIVEAUX 10, 20, 30, TROIS CARTES SPÉCIALES PRISMATIQUES (les armes de l'Empire ont leurs sons, `synthe.ts`, 22/11 ; le Railgun de l'Empire (BLANC, d'un acier neutre, tant qu'il n'a pas sa carte Électrique ; bleu avec elle — 24/11, `couleursDuRailgun`) est une BALLE très rapide qui perd un quart de ses dégâts à chaque insecte traversé, sa traînée juste dessinée — 22/11, `Arme.balle` ; ses cartes : Gros calibre, Électrique (« Les tirs appliquent électrocution. », à la place de Cryogénique, 24/11 ; l'état du gel s'appelle Givre partout, le feu Brûlure), Exécution (son critique abat net tout ce qui n'est pas grand, `Arme.execute`, une croix cyan taillée et un « shing »), Sillon (la balle laisse un sillon D'ÉNERGIE — une bande de lumière droite, au bourdon doux (`sillonEnergie`) —, ÉLECTRIQUE avec la carte Électrique seulement, 24/11 : l'éclair qui serpente, son grésillement, et il électrocute, `Arme.sillon`, à la place du Rail jumeau), Triple rail (deux balles plus petites à ± 15°, la moitié des dégâts, à la place de Surcharge, 24/11, `Arme.cotes`), Amplification (la balle GAGNE 25 % à chaque insecte traversé au lieu d'en perdre 25, à la place de Balle à éclats, 24/11), Incendiaire retirée — UN SEUL ÉLÉMENT PAR ARME, ET IL VAUT POUR TOUTES SES VARIATIONS (24/11 : la Réplique et la les Sous-munitions de l'obus brûlent avec Incendiaires, `elementsDansLaZone`) ; l'Obusier : Incendiaires, son élément (l'explosion garde ses dégâts et enflamme toute sa zone), Sous-munitions (d'abord « Fragmentation » ; au sommet de sa cloche, trois mini-obus qui retombent autour, ½ zone, 40 %, `Arme.grappe`), Réplique à la place de Cryogéniques (SA VARIATION SUR COUP CRITIQUE : chaque insecte frappé d'un critique par l'explosion explose autour de lui, 15, 30 %, sans relance — d'abord toute l'explosion répétée, « des répliques quasiment permanentes » ; `Arme.replique`), Triangulation à la place de Drones (l'obus vise toujours le plus gros groupe à portée, verrou compris, `Arme.triangulation`), Épicentre à la place de Salve (au cœur de l'explosion, à 10, les dégâts ×3, `Arme.epicentre`), Onde de choc à la place de Gros calibre (UN NUAGE DE POUSSIÈRE — grise, aux tons du feu avec Incendiaires seulement — qui s'étend jusqu'à trois fois la zone en 1 s, 30 %, avec l'élément, sans Réplique, `Arme.onde`, `Monde.ondes`) — 24/11 ; le Lance-grenades : Grenades givrées, son élément (à la place de Cryogéniques ; Incendiaires retirée), Mines à la place de la Fragmentation (01/12 : au bout de sa minuterie, la grenade s'arme et reste 4 s — « Cadence / durée » l'allonge —, ×1,5, et explose dès qu'un insecte entre dans sa zone ; téléguidée, elle guette à trois fois sa zone puis le suit ; en chapelet, la ligne part vers lui, `Arme.amorce`), Téléguidage (chacune sa proie et sa courbe, explosent au contact, `Arme.teleguidage`) ; Étourdissement, SA VARIATION SUR COUP CRITIQUE, à la place de Drones (un critique de l'explosion — pas des éclats — étourdit 1 s, `Arme.etourdissement`) ; Barrage, d'abord « Rafale » (six grenades en demi-cercle, 70 % chacune) ; Chapelet à la place de la Double explosion (26/11 : « un peu simple et pas terrible » ; la grenade explose trois fois EN LIGNE DROITE, dans son sens, de plus en plus petite — deux de plus, 0,15 s l'une après l'autre, à un rayon devant la précédente, ×0,8 la taille, 60 %, `Arme.chapelet` ; d'abord une seconde au même endroit 0,8 s plus tard, à 50 %) ; givrées, elles explosent EN GLACE, leurs éclats en échardes — 24/11 ; ÉQUILIBRÉES SUR LES ARMES DE DÉPART, mesurées par `npm run equilibrage` — `faction-<id>` —, de 0,96 à 1,04 (le Railgun et le Mortier relevés le 10/12 : faibles avec leurs cartes spéciales), et la boule de feu d'une explosion grandit avec son rayon ; missile 18 < obus 40, les roquettes MISES DE CÔTÉ pour une amélioration des missiles (`ARMES_EN_RESERVE`), le HARPON essayé puis mis de côté pour les Xénoïdes, en tentacule — il harponne le plus résistant, le câble le ronge de plus en plus fort, `Arme.harpon` — ; la BALISE LASER sixième, lancée en cloche, puis posée, son rayon rouge du vaisseau à elle brûle ce qu'il traverse et balaie quand on bouge, `Arme.lien` (25/11 : son élément, Cryogénique — Incendiaire retirée —, givre aussi l'explosion de la Surcharge ; le rayon tire un critique toutes les 0,5 s passées dedans, `TIC_DU_LIEN` ; PLUSIEURS BALISES À LA FOIS, 26/11 : la suivante part à la cadence sans attendre la fin de la précédente — 5 s pour 4,7 s de vie, une seule au départ, la carte Cadence les fait se chevaucher ; SA VARIATION SUR COUP CRITIQUE, Éclatement (d'abord la Réfraction, un second rayon vers le voisin) : un critique du rayon fait exploser l'insecte touché, sur 16, 60 %, avec le givre — en glace, comme la Surcharge —, `lien.eclat` ; Résonance à la place de Faisceau large : une onde — le rayon ondule en hélice là où elle passe ; la sphère et la barre en travers (Fauchage) essayées et retirées — fait des allers-retours le long du rayon, 0,5 s par trajet, et frappe une fois par passage ce qui est à 10 d'elle, 60 %, `lien.onde`, `ondeDuLien` ; Décharge à la place de Deux balises : en se posant, elle décharge sur 36, 150 %, `lien.decharge` ; Focalisation à la place de Longue vie — « on a déjà des cartes qui augmentent la durée » — : le rayon s'épaissit et blanchit jusqu'à sa fin, ×3 l'épaisseur, ×2,5 les dégâts, `lien.focale`, `focaleDuLien`) ; LA MITRAILLEUSE REVUE (26/11) : Balles chargées, son élément, l'électrocution, des balles bleutées (à la place du Phosphore : le feu ira aux missiles), Canons jumelés et Perforantes validées (trois insectes au plus, 26/11 : « en late game tu découpes absolument tout », `Arme.traverse`), Tourelle, Drones et Percussion de côté ; SA VARIATION SUR COUP CRITIQUE, Riposte : un critique sur un insecte qui survit lance trois balles très rapides sur lui, la moitié des dégâts, qui ne ripostent pas, `Arme.riposte` ; Emballement, à tirer sans s'arrêter la cadence double en 4 s, perdue après 0,5 s sans tir, `Arme.emballement` ; Traçante, un tir sur huit, des deux ailes ensemble, cinq fois plus fort, en grosse balle lumineuse, `Arme.tracante` ; LES MISSILES REVUS (26/11) : ILS ZIGZAGUENT ET ACCÉLÈRENT COMME UN VRAI MISSILE (de 110 à 260 en une seconde, `Arme.zigzag`, `TRAJECTOIRE_DU_MISSILE`, au vortex seul), TOURNENT EN GRAND (leur cap pivote sur un rayon d'au moins 40, qui se resserre au tiers après 0,8 s de vol, `virage` : plus de demi-tour sur place), EXPLOSENT À LA « BARREL EXPLOSION » DE PIXELFX (un cœur blanc et son étoile de lumière, une gerbe d'étincelles, des braises, des morceaux en feu — `gerbeDeBaril`, le cône du Souffle aussi) ET LAISSENT UNE TRAÎNÉE DE FUMÉE BLANCHE de 0,7 s (`fumeesDesMissiles` ; le gros missile, EN BOUFFÉES — une tous les 3 pixels, faite comme la fumée de pixelfx, qui gonfle et grisaille —, pas en trait) ; le missile, un vrai corps une fois et demie plus gros (`GROS_MISSILE`), sous une traînée large — les mini-missiles du Déluge, des traits fins sous un filet, Thermite, leur seul élément (Azote liquide retirée), Déluge (toutes les 5 s, quatre mini-missiles deux fois plus petits et plus rapides, de 80 à 340, dorés à flamme bleue — l'essaim des roquettes mises de côté — sur des insectes au hasard à portée, 40 chacun, avec l'élément du missile), Bordée (les deux ailes ensemble, `Arme.jumele`) ; SA VARIATION SUR COUP CRITIQUE, Ventouse : un impact critique colle sur l'insecte une mine qui le suit et explose 1 s plus tard (14, 75 % de la zone, avec l'élément) ; l'insecte mort, elle reste où il était, `Arme.ventouse` ; Souffle (l'explosion projette derrière la cible un cône de feu, 2,8 fois son rayon, 60 %, `Arme.souffle` ; la cible y échappe, sauf un grand — mini-boss, boss —, qui prend le coup et le souffle ; FAIT DE LA MATIÈRE DE L'EXPLOSION — ses boules de feu, braises et fumée semées dans le cône, allumées de l'impact vers la pointe —, et des étincelles qui filent jusqu'à sa pointe ; plus de triangle peint)  ; Silo (toutes les 6 s, l'insecte le plus fort à 200 — le verrouillé d'abord, puis boss, mini-boss, cuirassier… — reçoit un missile qui sort du toit, garde l'élan du vaisseau, file hors de vue et retombe à la verticale sur lui, sous une cible rouge qui se resserre ; ×4, sur 30 — plus fort que le missile —, `Arme.silo`, `positionDuSilo` ; son impact a son événement, `impactDuSilo` : éclair blanc, onde de choc, cratère, colonne de feu, forte secousse) ; Salve, Dispersion, Lance-missiles et Satellites retirées ; LA TENTACULE DU KRAKEN (27/11, SES SIX CARTES ; Tenaille, Empalement et Marionnette essayées puis SUPPRIMÉES, code compris) : Méduse, son élément, l'électrocution (Venin refusé : « déjà pas mal de toxique »), Fouet (UNE ATTAQUE EN PLUS, LA PIQÛRE RESTE — d'abord à la place de la piqûre : toutes les 1,2 s, une des six tentacules — celle du milieu du flanc tourné vers l'insecte — se déploie, balaie un arc de 115° et laisse UN SLASH — le croissant du « Sword slash » de pixelfx, `slash` de `pixelfx/fx/melee/_lib` ; SEUL LE SLASH FRAPPE, tracé à la distance de l'insecte visé — pas le bras, `Arme.fouet`, `dessinerLesFouets`), la piqûre a sa PERCÉE, le « Thrust » de pixelfx en miniature, tourné dans son axe (`keko/percee`, `size` 0,4 ; la lame et la gerbe en éventail dessinées à la main, refusées), Lacération (refaite : la tentacule part comme une piqûre, puis RESTE et frappe trois fois, une toutes les 0,1 s, à 45 %, en se reculant et en fouettant d'un côté puis de l'autre — un petit croissant du « Dagger flurry » par coup ; la cible morte, le coup suivant va sur l'insecte le plus proche ; d'abord six coups de six tentacules, « on voit rien », `Arme.tentacule.lacere`), Envergure (DÈS QU'IL NE POUSSE PLUS — pas « immobile » —, le Kraken se déploie : sa portée — piqûre, Lacération, Fouet — monte jusqu'au double en 3 s, retombe en 0,4 s quand il bouge, ses tentacules au repos s'allongent en ondulant ; LE DOUBLE MULTIPLIE la portée déjà grandie par les cartes ; déployé à fond, ses coups REPOUSSENT de 12, une fois par insecte toutes les 0,8 s, pas un grand, `Arme.deploiement`, `porteeTentaculaire`), Langue (le harpon mis de côté, en LANGUE-HARPON qui sort de la gueule : une attaque en plus, sur l'ennemi le plus résistant à portée, elle s'y plante et le ronge de plus en plus fort, ×4 en 4 s, lâche à 1,3 fois la portée, `Arme.harpon.langue`, `dessinerLaLangue` — la carte anti-boss), Marionnette (un tube de contrôle mental, avec leurre) ABANDONNÉE, code compris ; la Massue au « Hammer smash » annulée, pour le fléau de l'Ingénieur ; Bouture, sa variation sur coup critique (une petite tentacule pousse sur l'insecte, au point touché, et pique ses voisins, `Arme.bouture`, « Cadence et durée » la prolonge ; chaque critique qui la relance la fait grandir de 25 %, jusqu'au double — portée et dégâts compris) — tous ses coups par `coupDeTentacule` ; LA NUÉE DU KRAKEN (27-28/11, SES SIX CARTES) : ses morsures tirent un critique (`coupDeNuee`), Lucioles, son élément, la brûlure (ses moucherons luisent), Éclosion, sur coup critique (pondu, l'insecte qui meurt dans les 3 s libère DES LARVES — de 1 (moucheron) à 10 (grand) selon sa taille, `larvesDe`, leurs dégâts avec leur nombre —, de petits insectes ailés qui chassent 3 s l'insecte le plus proche et ne pond pas, `Arme.eclosion`), Essaimage (toutes les 20 morsures — pas « à sa taille maximale », qu'elle n'atteignait jamais —, elle perd la moitié de sa taille et une nuée fille chasse seule 6 s, que « Cadence et durée » allonge, `Arme.essaimage`), Couvée (28/11 : toutes les 0,75 s, UNE larve de l'Éclosion naît sur lui et chasse 3 s — d'abord quatre toutes les 3 s —, s'il y a un insecte à 150 ; « Cadence / durée » presse son minuteur, `Arme.couvee`), Reine (28/11 : un gros insecte en plus, qui se pose sur l'ennemi le plus résistant à portée — le verrouillé d'abord — et le mord seul, le budget de la nuée, fixe, `Arme.reine` — sa carte anti-boss), Charognards (28/11 : un ennemi tué par la nuée ne lâche pas ses cristaux, ils comptent tout de suite, 25 % en plus, `Arme.charognards`, `Ennemi.devore` — d'abord le ramassage des cristaux à portée, « la même chose » que le Magnétisme) ; LES ARMES SONT EN PAUSE DEPUIS LE 28/11 (Keko : « on reprendra plus tard là où on s'est arrêté » — le Kraken a ses trois armes à six cartes, restent les armes communes des Xénoïdes ; on travaille les ENNEMIS) ; LES REJETONS DU KRAKEN (28/11, LEURS SIX CARTES) : Abyssaux, leur élément, le givre (leur bile en glace), Mitose, sur coup critique (un petit rejeton naît, 4 s, demi-dégâts, trois au plus, qui ne se divise pas, `Arme.mitose`), Alpha (un des rejetons en vie, toujours un, jamais plus, frappe double — plus gros, deux cornes d'os —, `Arme.alpha`), Lignée (un rejeton qui tue gagne 2 s et grossit de 10 %, jusqu'au double, 30 s au plus, `Arme.lignee`), Faucheurs (leur coup devient un slash en arc, 34, qui frappe tout ce qu'il couvre à 80 % — leur carte de zone, `Arme.faux`), Sacrifice (pas « Dernier souffle », les missiles ont leur Souffle : à la fin de sa vie, un rejeton se rue sur l'insecte le plus proche et explose, six fois son coup sur 22, `Arme.sacrifice`) ; le canon laser à six cartes — Concentration, Ricochet, Impulsion, Laser acide (d'abord « Corrosion », comme la carte d'état, 24/11), Détonation (sur coup critique, `Arme.detonation`, explosion `keko/explosion-laser`), Double laser (d'abord « Tir double » ; les deux ailes ensemble au lieu de tour à tour, `Arme.jumele` ; à la place de Perforant ; le Balayage essayé et retiré : UNE VARIATION CHANGE LE TIR DE L'ARME, ELLE N'AJOUTE PAS UNE AUTRE ATTAQUE À CÔTÉ ; chaque rebond tire son propre critique, `Obus.brut`) — ; LA BOBINE TESLA, ses variations en cours (24/11) : Orage (10/12 : fusionnée avec la Conduction — chaque ennemi foudroyé lance un arc sur ses deux plus proches, sans perte, hors de la zone s'il le faut, déjà foudroyés compris, `sphere.foudre.eventail`), Polarité à la place de la Conduction (10/12, d'abord « Traque » : la boule vire vers l'ennemi verrouillé, sinon le plus proche d'elle, à 80, et se pose sur lui, `sphere.poursuite`), Magnétisme (un anneau part de 60 et se referme sur la boule toutes les 0,9 s : ce qu'il touche, cristal, il l'emporte et le compte en expérience ; insecte, il le fait bondir de 10 vers elle, une fois par tour, à la place de Champ tesla, `sphere.magnetisme`), Haute tension (la boule laisse une traînée électrique LARGE COMME TOUTE SA ZONE, chaque bout 2 s, 10/s, à la place de Surtension, `sphere.trainee`, `Sillon.parSegment`), Court-circuit (à sa fin, la boule décharge 150 — 2,6 fois son éclair — sur 1,5 fois sa zone, à la place de Grande bobine, `sphere.court`), Accumulateur (SA VARIATION SUR COUP CRITIQUE : chaque critique d'une boule lui ajoute +20 % de dégâts jusqu'à sa fin, cumulable, `sphere.accumulateur`) à la place de Cryogénique — la bobine n'a pas d'autre élément : ELLE ÉLECTROCUTE d'office, comme les armes de la Sentinelle (24/11) ; LA BOBINE, L'OBUSIER, LE LANCE-GRENADES ET LA BALISE LASER (25/11) TIRENT MÊME SANS CIBLE, DROIT DEVANT (24/11, `Arme.sansCible` ; pas le laser ni le railgun) ; LE VERROU NE CHANGE PAS CE QUI EST TOUCHÉ (le survol essayé et retiré, 23/11) ;, UNE CARTE PAR ARME SUR COUP CRITIQUE à venir ; l'escorte EN AILIERS (son élément, la CORROSION — Acidification, d'abord « Balles acides », 24/11 ; Incendiaires et Cryogéniques retirées ; Escadrille, deux avions de plus, la formation en V d'oiseaux ; SA VARIATION SUR COUP CRITIQUE, Désignation : un critique marque l'insecte 3 s, les AUTRES armes y ont +25 points de critique — pas l'escorte, ce serait une boucle —, `Arme.designation` ; une petite cible ronde ROUGE au centre de lui, pas la mire du verrou ; Mini-missiles (d'abord « Missiles ») à la place des Roquettes, 25/11 : leurs balles DEVIENNENT des missiles guidés qui explosent sur 11, cadence et dégâts ×2,5, `Arme.missiles` — un missile toutes les 2 s en plus des balles « ne se voyait pas » ; avec Acidification, ils explosent EN ACIDE, `dessinerLesExplosionsDAcide` ; Chasse à la place du Ricochet, 25/11 : plus d'ailiers, toute l'escadrille tourne autour du verrouillé À TOUTE DISTANCE (« ils ne la lâchent jamais »), sinon du plus fort à 160 du vaisseau — boss, mini-boss, cuirassier, cornu, moucheron —, `orbite.chasse`, `rangDeChasse` ; Cadence montante à la place des Perforantes, 25/11 (le Kamikaze essayé et retiré : « 8 s, ça fait long », et un piqué qui remplace le tir se battait avec les Mini-missiles) : sur la cible qu'il garde, chaque avion tire de plus en plus vite, ×2 en 3 s (×3 jusqu'au 10/12), balles ou missiles, ses canons rougissent, `Arme.montee`, `chauffeDuDrone`), qui ne quittent jamais leur place aux ailes du vaisseau et tirent de loin face à leur cible, `orbite.formation`, `orbite.ailier`, `Drone.cap` ; les grenades À RETARDEMENT, trois qui s'arrêtent, clignotent de plus en plus vite et explosent sur 28, `Arme.minuterie` ; l'obus TIRÉ EN CLOCHE, `Arme.cloche` (`vol` 0,8 s de plus que la distance), haut et lent, dessiné en obus d'artillerie, qui éclate en « Big explosion » sans sol, `keko/explosion-obus` ; la traînée du railgun reste 1,2 s et se dissipe ; le cercle de la bobine pulse en bleu à chaque décharge, `bobineDechargeA` — 23/11) — DEUX NOUVELLES ARMES de la faction (6 par faction, chacune son pool de cartes, 4 armes au plus) et une VARIATION de l'arme principale —, puis tous les 10 niveaux trois variations des armes portées (6 par arme) — `MUTATIONS`, `ARMES_DE_FACTION`, l'Empire d'abord, `&speciale`, `&spe=id,id`, `&montrer=id,id,id` (avec `&choix` : ces cartes au choix ; TOUS LEURS NOMS SONT DIFFÉRENTS — pas même la racine d'un mot en commun, réserve comprise ; `talents.verif.ts` le vérifie (25/11 : « attention avec cryogénie, cryogénique ») ; LEUR TEXTE TIENT EN CINQ LIGNES, vérifié en capture ; TOUS LES TITRES EN LETTRE FINE EN RELIEF, le sous-titre à plat) — `&seule` sans les armes du vaisseau, rien que celles des cartes ; `&niveau=N` part au niveau N, toutes les spéciales dues à choisir ; `&cartes=N`, N choix d'affilée comme les niveaux 1 à N) ; un seul manche, le vaisseau se tourne et tire seul — sur une cible ; seules le napalm, les tourelles et le fléau tirent sans elle —, expérience et talents ; DOUZE VAISSEAUX EN QUATRE RACES, trois par race (17/11, `RACES` dans `flotte.ts`, la liste du hangar rangée par race) — VERROUILLÉS JUSQU'À LEUR MISSION (12/12 ; d'abord quatre ouverts, 20/11 ; les autres en silhouette noire, « ??? », le symbole de sa race en couleur, ni jauges ni défense, « Ce vaisseau n’est pas encore disponible. », `&tous` les ouvre ; DE MÊME, SEULE LA PREMIÈRE ARME DE CHAQUE VAISSEAU EST OUVERTE, 27/11 : les autres en silhouette d'icône, « ??? », sans aperçu, « Cette arme n’est pas encore disponible. », `armeVerrouillee` ; les autres débloquées par les missions de leur vaisseau, 12/12 ; `&arme=ID` passe encore) — L'EMPIRE (les humains, renommés le 19/11) : le chasseur, le plus maniable — LA MANIABILITÉ EST L'AGILITÉ EN VOL, la rotation rapportée au poids : la vitesse plie vers le manche d'autant plus vite (`ConfigVaisseau.virage`), et L'ACCÉLÉRATION EN DÉCOULE (plus de jauge à elle) — (au vortex sa pointe, sa poussée, sa rotation et son blindage — de moitié — sont réglés par-dessus ses pièces, et les jauges de vol s'étirent du plus faible de la flotte, 15 %, au meilleur, 75 % — la marge des améliorations à venir) (son CANON LASER, des traits verts, et sa MITRAILLEUSE, des balles jaunes, accrochés à leur cible : ils ne manquent pas ; plus de foreuse sur le toit), la SALAMANDRE au lance-flammes, L'INGÉNIEUR, la version blindée (tourelles — un lance-tourelles sur le dos —, scie — un lance-scie à la proue, le nez vers les insectes —, fléau ; au vortex, le Chasseur rapide et maniable mais peu blindé, la Salamandre lente et lourde, blindée plus que surblindée, l'Ingénieur le plus lent, blindage moyen, surblindage fort — blindage 4 / 7 / 6, plaques (« Surblindage ») 3 / 4 / 6, sur des barres qui ne sont jamais pleines) ; LES XÉNOÏDES (l'essaim, renommé le 19/11 ; l'identifiant reste `essaim`), les bêtes : LE KRAKEN à tentacules (une bête des ruches en deux corps — un abdomen aux sacs barrés de côtes collé à un thorax, une gueule dentée et trois paires de mandibules en faux —, six grandes tentacules, TROIS PAR FLANC, LATÉRALES (27/11 : « on dirait qu'il a des jambes »), qui s'étalent en éventail à l'arrêt et traînent quand il nage, une queue à la place de la paire arrière ; LA TENTACULE les projette vers l'avant, une à la fois, armées de crochets d'os ; les Rejetons montés, un rejeton accroché sur son dos qui part à chaque naissance ; la Nuée montée, des insectes autour de lui, même au hangar), LA VOUIVRE de l'acide, une masse bubonique aux pustules de toutes tailles, propulsée par deux pustules sur ses flancs qui crachent du gaz (le Crachat acide — une tête au bout d'un cou —, les Mines toxiques — une mine sur son dos —, la Traînée corrosive — une poche d'acide à l'arrière) ; LES DESCRIPTIONS DES ARMES NE PARLENT JAMAIS DU VAISSEAU NI DES INSECTES (« Crache… », « les ennemis »), LE DÉVOREUR (d'abord la Mante, puis le Ver ; l'identifiant reste `mante`), un ver de l'espace tout en anneaux hérissés d'os qui nage en ondulant et se tord comme un serpent (les parasites, de petits cerveaux à crocs qui s'accrochent et bondissent de l'un à l'autre ; des œufs qui éclosent d'eux-mêmes en trois mini-vers, ses copies en petit, qui chassent et mordent ; une grande épine d'os qui transperce tous les insectes sur sa course, sans les repousser) ; LES VECTRANS (les éthérés, renommés le 19/11 ; l'identifiant reste `etheres`), plus avancés : LA SENTINELLE électrique, un disque qui tourne sur lui-même (drones à arcs — aux couleurs de son apparence, trois petits pics autour d'eux, qui tournent autour d'elle au hangar et à l'accueil —, chaîne d'éclairs — une bobine à trois antennes sur son dôme —, tempête — l'aura, renommée ; une cage sur son dôme, où l'électricité crépite), LE FRIMAS du givre (sa nova laisse le sol en verglas), LE PULSAR du plasma et des arcanes, un sceau — une étoile d'arcane à quatre grandes pointes et quatre petites (pas six : rien de politiquement marqué), dans un cercle de runes qui tourne, deux cornes devant (l'Orbe de plasma, le Missile ionique, la Décharge arcanique en étoile filante — `&meteore=eclat` la première ; ses noms du 19/11) ; LES YHG'THARR (les innommés, renommés le 19/11 — d'abord les Xl'qoth, un X comme les Xénoïdes ; l'identifiant reste `innommes`), « eldritch », des formes qui ne sont presque pas des vaisseaux ; LEUR DÉFENSE EST LE DÉPHASAGE (20/11, à la place de la corruption) : une chance par vaisseau (le Prisme 4 %, le Tesseract 6 %, le Néant 8 %) d'ANNULER COMPLÈTEMENT UN COUP, un éclair violet — PLUS D'INVINCIBILITÉ NI DE TRAVERSÉE (24/11 : à forte chance, il enchaînait l'invincibilité presque à l'infini ; le coup suivant porte) (`&dephasage=P`) ; LES DÉGÂTS INFLIGÉS S'AFFICHENT, un chiffre par insecte qui s'additionne, 1 % de coups critiques à 150 % qui ont le leur — CHAQUE POINT DE CHANCE EST UN TIRAGE À 1 %, jamais certain (26/11 : 100 points font 63 %, `probaDeCritique`) ; le chiffre du critique naît à ses couleurs, sans blanc (`&degats=0` les cache, `&critique=P`) ; une pépite aimantée ne se perd plus ; DES ASTÉROÏDES DÉRIVENT À TRAVERS LE CHAMP (20/11, `derive`) : ils heurtent le vaisseau, rendent bien plus de pépites qu'un insecte, et les armes ne les visent qu'une fois aucun insecte à portée, ou verrouillés — MAIS TOUT CE QUI PASSE SUR UNE ROCHE LA BLESSE, toutes armes et variations (26/11 : Monde.masquees, choisissable ne jouent qu'au choix d'une cible), et elles sont IMMUNISÉES AUX ÉTATS (corrosion, feu, givre, électricité, cartes d'élément) ; UNE ROCHE NE BLESSE PLUS UN INSECTE, elle l'écarte (26/11) — (`&roche` en fait passer tout de suite, `&roche=0` les éteint ; de 8 à 32 de rayon, et des GÉANTES de 36 à 46, aucune avant huit minutes, puis 3 % à 10 %, très dures et très riches — `&geante` les montre dès le départ ; DES ROCHES VIOLETTES, petites et rapides ou grosses et solides, rien que des super cristaux violets — `&violette` ; la barre de vie d'une roche est grise, aucune barre ne clignote) ; LES PÉPITES — « CRISTAUX » À L'ÉCRAN (24/11 : « remplace partout dans le jeu le mot pépite par cristaux » ; le code dit encore pépite) — SONT DES GEMMES DE TROIS TAILLES, 1 / 3 / 10 points (21/11, `invasion.gemmes` : chaque insecte la sienne, une roche les siennes, PRISES DANS SA PIERRE comme les pépites d'un cookie, certaines dépassent — une roche naturelle et sombre, `dessinerRocheDuVortex` ; des morceaux de minerai, pas des diamants), et L'AIMANT, 1 insecte sur 300, attire toutes les pépites ; LE SOIN, 1 sur 500, une croix à la couleur de la barre de vie, rend un quart du blindage à qui est blessé (22/11, `invasion.soin`) ; TOUCHÉ, ON CLIGNOTE UNE SECONDE, intouchable, ET L'ON TRAVERSE LES INSECTES (22/11, `invulnerabilite`) — LE SOIN, LA PLAQUE ET L'AIMANT NE S'AIMANTENT PAS, on passe dessus (22/11), et se prennent à 16 au-delà de la coque (24/11 : « parfois je les frôle et ça ne les ramasse pas » ; 9 le 23/11 ; `forage.margeDesObjets`), dessinés à ~17 pixels (24/11) (`&aimant=P`, `&vitrine` les pose autour du vaisseau, plaque et soin compris) ; LES VAGUES SE SERRENT, chacune naît dans le temps de la première ; SES NOMBRES SONT FOIS DIX (`ECHELLE_DU_VORTEX` : dégâts et vie des insectes, jamais de virgule ; le catalogue garde ceux du Nova Drifter) ET LA VIE DES VAISSEAUX FOIS CINQUANTE (`ECHELLE_DE_LA_VIE`, `vieMultipliee` : un seul étalon, l'insecte 120, les vaisseaux 200 à 450) : LE NÉANT, un cœur qui bat entre deux anneaux (la singularité — d'abord le puits —, l'intrication — d'abord le drain d'âme —, les vrilles d'ombre), LE PRISME, le vaisseau de lumière, un cristal d'or blanc dans sa cage d'arches, des éclats en orbite (rayon d'énergie, cristaux reliés, désintégration — l'ancien railgun —, tous à la couleur de son cristal), LE TESSERACT, un hypercube qui se retourne autour d'un cœur de lumière (il lance en cloche un petit hypercube qui rebondit trois fois, à pas égaux, en ligne droite, le lancer réglé pour que le premier contact qui peut atteindre l'insecte tombe là où il sera, grossit à chaque rebond et frappe à chaque contact — il tire dès qu'un insecte est à portée du dernier ; LE DÉ DU DESTIN, un dé en 4D qui roule au-dessus d'un insecte, s'arrête sur un chiffre tiré de 1 à 6 et s'abat sur une zone qui grandit avec lui — 22 sur un 4, 4 de plus ou de moins par point —, 4 points par point du dé ; LA SUPERPOSITION (d'abord la coupe), à l'essai : un cube qui traverse le plan en biais, dont on ne voit que la tranche — un point, un triangle, un hexagone, le triangle retourné, un point —, qui frappe ce qu'elle couvre, puis son point final frappe fort ce qui est dessous, un faisceau de lumière qui jaillit vers le haut ; elle a pris la place des balises) ; les noms des races d'aliens sont de moi (le cuirassé mis de côté) ; CHAQUE ARME SE VOIT SUR SON VAISSEAU, changer d'arme change son visuel (18/11, `SUR_LE_DOS` pour celles posées sur la coque ; pour les bêtes et les Vectrans, les champs de `Allure` — `kraken`, `vouivre`, `ver`, `sentinelle`, `frimas`, `pulsar`) ; TROIS APPARENCES PAR VAISSEAU (17/11, `peaux.ts` : ses couleurs et ses petits détails ; la couleur du joueur et sa marque retirées), PLUS TROIS VERROUILLÉES (02/12, `A_DEBLOQUER` : silhouette, cadenas, « ??? » ; une tape dit dans un encart « Cette apparence est à débloquer. », ou le petit mot d'une disponible, `DESCRIPTIONS` ; `&tous`) ; il a son accueil, sa base (hangar, RECHERCHE — L'ARBRE DU HANGAR depuis le 11/12, vingt talents à la Spell Brigade en crédits, et leurs vingt maîtrises, `logic/vaisseau/arbre.ts`, `&arbre=N` tout au niveau N ; LES MISSIONS — depuis le 12/12, `logic/vaisseau/missions.ts` : LE CHASSEUR SEUL AU DÉPART, un panneau par branche active — la suite de chaque vaisseau ouvert (ses armes et ses apparences, en le pilotant), et chaque vaisseau ou race à débloquer (avec tous) ; aucun vaisseau ne dépend d'un boss ; ce qui n'est pas fini est « à venir » ; `&missions` ouvre l'onglet) — LE HANGAR EST CELUI DE LA RACE du vaisseau piloté (19/11, `hangars.ts` : l'acier de l'Empire, l'antre des Xénoïdes, la baie des Vectrans, le vide des Yhg'tharr ; son sol, ses lumières, son aire) — et SA sauvegarde (`docs/vaisseau.md`) |
| `?magicien` | le magicien, un side project : LA TOUR DU MAGICIEN VUE DE CÔTÉ, EN PIXEL ART (pixelfx) — le magicien à gauche et les gobelins par la droite sont LES BESTIOLES dessinées pixel par pixel (`keko/magicien-bestiole`, `keko/gobelin-bestiole`, avec leur incantation et leur coup), les orcs, golems et squelettes encore nos mannequins du squelette, les sorts en effets du dépôt ; la même règle que `?magie`, la même roue (`docs/magicien.md`) |
| `?magie` | la tour du magicien, un side project : des ennemis approchent de tous les bords, on compose ses sorts à la Magicka (feu, froid, foudre, terre, vie, mort ; trois au plus, les opposés s'annulent) et on les choisit sur une roue sous le doigt (glisser vers un quartier), une tape lançant le sort vers ce point (`docs/magie.md`) |
| `?neon` | Néon, un side project : un arcade incrémental/roguelike en formes néon sur fond sombre ; le cercle en bas ne bouge pas et tire seul, les formes descendent, on tape pour PARER juste avant le contact (pile dessus : parfaite, ×3 et une onde) ; trois améliorations à chaque niveau (`docs/neon.md`) |
| `?pixelfx` | le banc des effets `pixelfx` (patch-gg/pixelfx, MIT, la première dépendance de code, à la demande de Keko pour juger) : les 244 effets en pixel art listés par catégorie, le lecteur en haut (palette, fond, graine, retourné, vitesse) ; **la catégorie « keko », en tête, ce sont les nôtres**, écrits avec le skill du dépôt (`src/ui/pixelfx/fx/keko/`), et **nos personnages** (`src/ui/pixelfx/perso/` : le squelette du dépôt recopié et paramétré, le gobelin ; un choix « personnage » sur tout ce qui a un acte) (`docs/pixelfx.md`) |
| `?extraction`, `?r3f`, `?jeu` | l'archive |
| `?ecusson` | la planche des symboles de coût |
| `preview.html?serie=N` | la page du générateur d'icônes, hors du jeu |

## Déploiement — workflow attendu par Keko

**Pousser sur `main` après chaque modification**, sans attendre qu'il le
demande. Keko teste depuis son téléphone et un PC distant, jamais sur la machine
de dev : tant que ce n'est pas poussé, il voit une version périmée.

Le push déclenche `.github/workflows/deploy.yml` (~1 min) qui publie sur
<https://mastagooz.github.io/keko-test/> (base Vite `/keko-test/` au build,
`/` en dev). GitHub Pages est déjà configuré sur "GitHub Actions" — ne plus y
toucher.

Cycle : `npm run build` -> commit -> push -> attendre la fin du workflow ->
dire à Keko d'aller tester. Lui rappeler de vérifier la **date de build affichée
sur la page** pour être sûr qu'il ne voit pas une version en cache.

**TERMINER CHAQUE RÉPONSE PAR LE LIEN DE CE QU'ON VIENT DE FAIRE.** Keko teste
depuis son téléphone et un PC distant : le lien doit être sous son pouce, pas à
retrouver dans l'historique. Il l'a demandé — « tu peux me remettre le lien à
chaque fois ? de la version nouvelle ».

**LA RACINE OUVRE LA COLLECTION D'EMOJI**, puisque c'est le projet : c'est donc
elle qu'on donne par défaut.

| | |
|---|---|
| **la collection d'emoji** | `https://mastagooz.github.io/keko-test/?v=<sha>` |
| un tirage précis | `…/?paquet=1314&v=<sha>` |
| les peintures | `…/?paquet&art&v=<sha>` |
| l'archive (le jeu d'extraction) | `…/?extraction&v=<sha>` |

**Y ACCROCHER LE HASH DU COMMIT** (`?v=<sha court>`) : l'URL change donc à chaque
déploiement, et le navigateur ne peut pas resservir un vieux bundle. Le
garde-fou `verifierVersion` et la date de build affichée restent les filets —
mais *un garde-fou ajouté ne corrige pas rétroactivement un cache déjà posé*,
alors qu'une URL neuve, si. Le paramètre est ignoré par `entree.ts`, qui ne lit
que `extraction` / `r3f` / `jeu` et `ecusson`.

**Attendre le bon run, pas le dernier.** Comparer le `headSha` du run au `HEAD`
local avant de conclure : juste après un push, `gh run list --limit 1` renvoie
encore le run **précédent**, déjà terminé, et on annonce un déploiement qui n'a
pas eu lieu. C'est arrivé.

## Méthode de travail

On avance **étape par étape** : dire à Keko ce qui a été fait, commiter quand
ça marche, ne pas coder tant qu'une décision de design en attente n'est pas
tranchée par lui. Faire exactement ce qu'il demande, sans compensation ;
ajuster après.

**Ce que Keko doit juger doit être présentable** — « tester avec un truc un
minimum visuellement agréable aide beaucoup ». Pas de dépendance, pas
d'asset qui ne vienne pas de Keko ; ses images (WebP avec perte, 1024 × 1463
pour une illustration) et ses sons sont servis depuis `public/`. *Quatre
exceptions, décidées par Keko : `pixelfx` (08/11, du code MIT, pas un
asset), `zzfx` (10/11, MIT, les premiers sons du `?vaisseau`, gardés derrière `&sons=arcade`), et `peerjs` (22/11, MIT, le jeu à distance du `?vortex`, avec le serveur public de PeerJS), et **LUMINA SFX** (04/12, code MIT, sons sous sa licence et CC0 : `public/lumina/`, nos recettes dans `scripts/lumina/`) — **TOUT SON NOUVEAU SE FAIT AVEC LUMINA** (Keko : « tous les nouveaux sons qu'on crée à partir de maintenant ») ; les sons existants restent tels quels, l'essai derrière `&sons=lumina`, à reprendre plus tard.*

**On mesure, on ne devine pas** : une sonde dans la page, une capture, un
balayage hors navigateur contre les mêmes modules. Un chiffre écrit dans une
note se refait avant d'être resservi.

Le reste — les règles d'illustration, l'anatomie de la carte, les polices, la
planche de prototype — est dans `docs/methode.md`.

## Langue

Keko écrit en français ; lui répondre en français. Commentaires de code et
messages de commit en français également.

**ON NE TUTOIE JAMAIS LE JOUEUR dans les textes du jeu** : « Touchez », « Votre
collection » (Keko, déjà tranché pour l'archive — `docs/archive-extraction.md`
— et redit le 27/10 : « ne tutoie jamais le joueur dans les textes, je l'avais
déjà dit »). L'infinitif (« Ouvrir un paquet ») et l'énoncé restent bons.

## L'ARCHIVE : LE JEU D'EXTRACTION

**Entier et jouable** derrière `?extraction`, `?r3f`, `?jeu` — et *on n'y
touche plus* : son réglage est un rasoir que personne ne rejoue. Il reste la
référence du gabarit de carte et de toutes les leçons de rendu, de geste et
de mesure que le projet emoji cite (« la règle déjà payée sur… »). **Tout est
dans `docs/archive-extraction.md`** (660 Ko) : le concept, les décisions de
design, l'état du jeu, le passage en 3D, la suppression du 2D. On y va quand
une note de `docs/emoji.md` y renvoie.

## Les documents

| fichier | ce qu'il contient |
|---|---|
| `docs/emoji.md` | l'histoire de chaque décision de la collection d'emoji, section par section |
| `docs/peintures.md` | la seconde collection, son pipeline et ses mesures |
| `docs/mobile-et-sons.md` | les contraintes mobile en détail, les variables CSS, les sons |
| `docs/methode.md` | la méthode, les images de Keko, l'anatomie et le vocabulaire de la carte |
| `docs/archive-extraction.md` | le jeu d'extraction entier, du concept au moteur 3D |
| `docs/donjon.md` | le donjon coopératif : ses fichiers, ses décisions, le premier rapport |
| `docs/procgen.md` | le générateur d'icônes (toutes ses familles) et sa page de preview |
| `docs/invaders.md` | les envahisseurs (`?invaders`), le side project Space Invaders |
| `docs/survivor.md` | le survivor (`?survivor`), un Vampire Survivors en side project |
| `docs/commande.md` | la commande action (`?commande`), un combat à la Paper Mario en side project |
| `docs/magie.md` | la tour du magicien (`?magie`), des sorts composés à la Magicka en side project |
| `docs/magicien.md` | le magicien (`?magicien`), la tour vue de côté en pixel art, avec nos mannequins pixelfx |
| `docs/vaisseau.md` | le vaisseau (`?vaisseau`), un petit vaisseau en pixel art au manche flottant dans un champ d'astéroïdes |
| `docs/neon.md` | Néon (`?neon`), l'arcade incrémental/roguelike où l'on pare au doigt, en side project |
| `docs/pixelfx.md` | le banc des effets pixelfx (`?pixelfx`), et ce qu'on en pense |

*Ces documents ne sont pas chargés avec ce fichier : on les ouvre à la
demande, par la section qui concerne ce qu'on touche* (`grep -n '^###'` pour
en lister les titres). **Une décision nouvelle s'écrit dans le document
concerné, et seule sa règle vivante remonte ici — ce fichier doit rester
sous 40 Ko.**
