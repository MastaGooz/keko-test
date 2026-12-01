// LA QUÊTE TERMINÉE (Keko, 12/11 : « utiliser achievement en inspiration dans pixelfx pour les validations de quêtes,
// plutôt que juste un texte »). C'est le `ui/achievement` du dépôt, tel quel dans sa chorégraphie — le toast glisse
// sur ses traits de vitesse, dépasse et se pose ; la médaille d'or y saute dans une gerbe d'étoiles, un reflet balaie
// le tout, puis il repart — avec DEUX CHANGEMENTS pour nos textes : la plaque est plus large (164 au lieu de 130 : le
// jeu fait 180 de large), et la seconde ligne, le nom de la quête, est à l'échelle 1, dans la police qu'on lui donne
// (`font` : la page passe la nôtre). Le titre reste dans la petite capitale du dépôt, sans accents — et sans M.
import { Particles, Lights, P, Rng, fit, sparkle, star, seg, ease, rand, TAU, WHITE, hex } from "pixelfx";
import { spell, drawWord, panel } from "pixelfx/fx/ui/_lib";

export const meta = {
  name: "Mission réussie",
  desc: "Le toast d'une mission réussie : il glisse, se pose, une médaille d'or y saute dans une gerbe d'étoiles, un reflet le balaie, il repart.",
  tags: ["ui", "quete", "toast", "medaille", "recompense", "texte", "one-shot"],
  size: [240, 72],
  origin: [120, 36],
  duration: 2.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"],
    ribbon: ["#0c1430", "#1f3a7a", "#2f66c4", "#5aa0f0", "#a6d4ff"],
    title: "MISSION REUSSIE",
    // la police du titre : la petite capitale du dépôt, doublée — ou une police de la page, à l'échelle 1 (« MISSION »
    // a un M, que la petite capitale rend comme un N : la page passe la sienne)
    titleFont: "mini",
    text: "CARGAISON DE FER",
    // la police de la seconde ligne : la petite capitale du dépôt, ou une police enregistrée par la page (la nôtre,
    // grasse, à accents — le M de la petite capitale se lit comme un N)
    font: "mini",
    // l'emblème qui saute sur le toast : la médaille d'une mission réussie, ou "check" — une case cochée, pour UNE ÉTAPE
    // d'une mission (Keko, 13/11 : la médaille ne doit pas saluer un sous-objectif ; la page passe alors une palette verte)
    emblem: "medal",
    seed: 9,
  },
};

const PW = 164, PH = 34, PX = -PW / 2, PY = -PH / 2, IN = 0.2, MEDAL = 0.26, SHINE = 0.95, OUT = 1.92;
const MX = PX + 17, MY = 2;
const INK = { outline: hex("#0d0a14"), rim: hex("#5a4f74"), top: hex("#2a2338"), body: hex("#211b2d"), low: hex("#15111c") };

// the medal: ribbon straps behind it, a scalloped-free gold disc with a lit rim and a raised star
function medal(p, G, B, x, y, s, white, shine) {
  const r = 10 * s;
  for (const sd of [-1, 1]) {
    // a strap from the medal up to the toast's top edge
    p.poly([[x + sd * 2 * s, y - r + 2], [x + sd * 7 * s, y - r + 2], [x + sd * 9 * s, PY + 1], [x + sd * 4 * s, PY + 1]], (px) => (Math.abs(px - x) < 4.5 * s ? B[2] : B[3]));
    p.line(x + sd * 2 * s, y - r + 2, x + sd * 4 * s, PY + 1, B[0]);
    p.line(x + sd * 7 * s, y - r + 2, x + sd * 9 * s, PY + 1, B[0]);
  }
  const st = star(x, y + 0.5, 2.8 * s, 6.5 * s, 5);
  const inStar = (px, py) => {
    let inside = false;
    for (let i = 0, j = st.length - 1; i < st.length; j = i++) {
      const [xi, yi] = st[i], [xj, yj] = st[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  p.shade(x - r - 1, y - r - 1, x + r + 1, y + r + 1, (px, py) => {
    const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
    if (d > r) return;
    if (white) return r - d < 1 ? G[6] : WHITE;
    if (r - d < 1) return G[0];
    const l = -(dx * 0.6 + dy * 0.8) / r;
    if (shine !== null && Math.abs(dx - dy * 0.6 - shine) < 1.2) return WHITE;
    if (r - d < 2.5) return l > 0.2 ? G[6] : l > -0.3 ? G[4] : G[3];
    // the raised star: a dark edge, a lit upper-left face, a shaded lower-right one
    if (inStar(px, py)) return !inStar(px + 1, py) || !inStar(px - 1, py) || !inStar(px, py + 1) || !inStar(px, py - 1) ? G[2] : dx + dy < 0 ? G[7] : G[6];
    return l > 0.4 ? G[5] : l > -0.2 ? G[4] : G[3];
  });
}

// the step's emblem: a ticked box — a dark rim, a lit face, a white check with its shadow
function check(p, G, x, y, s, white) {
  const r = Math.round(8 * s);
  p.rect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 3, G[0]);
  p.rect(x - r, y - r, 2 * r, 2 * r, white ? WHITE : G[3]);
  if (white) return;
  p.rect(x - r, y - r, 2 * r, 1, G[5]);
  p.rect(x - r, y - r, 1, 2 * r, G[4]);
  p.rect(x - r, y + r - 1, 2 * r, 1, G[2]);
  p.rect(x + r - 1, y - r, 1, 2 * r, G[2]);
  const k = s * 1.6;
  for (const [o, c] of [[1, G[1]], [0, WHITE]])
    for (let e = 0; e < 3; e++) {
      p.line(x - 3.5 * k, y + 0.2 * k + e + o, x - 1 * k, y + 2.6 * k + e + o, c);
      p.line(x - 1 * k, y + 2.6 * k + e + o, x + 3.6 * k, y - 2.8 * k + e + o, c);
    }
}

// the cancel emblem: a box with a white cross and its shadow (Keko, 22/11 : « quand l'hôte quitte un salon, plutôt que
// le petit validé en vert, mets une croix rouge, en mode il y a eu une annulation » — the page passes a red palette)
function cross(p, G, x, y, s, white) {
  const r = Math.round(8 * s);
  p.rect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 3, G[0]);
  p.rect(x - r, y - r, 2 * r, 2 * r, white ? WHITE : G[3]);
  if (white) return;
  p.rect(x - r, y - r, 2 * r, 1, G[5]);
  p.rect(x - r, y - r, 1, 2 * r, G[4]);
  p.rect(x - r, y + r - 1, 2 * r, 1, G[2]);
  p.rect(x + r - 1, y - r, 1, 2 * r, G[2]);
  const k = s * 1.5;
  for (const [o, c] of [[1, G[1]], [0, WHITE]])
    for (let e = 0; e < 2; e++) {
      p.line(x - 3 * k + e, y - 3 * k + o, x + 3 * k + e, y + 3 * k + o, c);
      p.line(x + 3 * k + e, y - 3 * k + o, x - 3 * k + e, y + 3 * k + o, c);
    }
}

// the alert emblem: a box with a white "!" and its shadow (Keko, 29/11 : « quand un événement commence, l'icône est déjà le
// check vert ; il faudrait un truc qui ne renvoie pas à un truc validé » — the page passes a gold palette)
function alert(p, G, x, y, s, white) {
  const r = Math.round(8 * s);
  p.rect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 3, G[0]);
  p.rect(x - r, y - r, 2 * r, 2 * r, white ? WHITE : G[3]);
  if (white) return;
  p.rect(x - r, y - r, 2 * r, 1, G[5]);
  p.rect(x - r, y - r, 1, 2 * r, G[4]);
  p.rect(x - r, y + r - 1, 2 * r, 1, G[2]);
  p.rect(x + r - 1, y - r, 1, 2 * r, G[2]);
  const k = s * 1.5;
  for (const [o, c] of [[1, G[1]], [0, WHITE]]) {
    p.rect(Math.round(x - k), Math.round(y - 4 * k + o), Math.max(2, Math.round(2 * k)), Math.round(5 * k), c);
    p.rect(Math.round(x - k), Math.round(y + 2 * k + o), Math.max(2, Math.round(2 * k)), Math.max(2, Math.round(2 * k)), c);
  }
}

export function create(o) {
  const G = fit(o.palette, 8), B = fit(o.ribbon, 5), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [G[7], G[6], G[5], G[3]] }), lights = new Lights();
  const TS = o.titleFont === "mini" ? 2 : 1, title = spell(o.title, o.titleFont), sub = spell(o.text, o.font);
  // (LA PLAQUE À LA TAILLE DE SES MOTS — Keko, 22/11 : « le message qui indique qu'on est bien connecté a un conteneur qui
  // ne correspond pas à la taille de son texte » : 164 au moins, et autant qu'il faut pour le titre et la ligne, plus la
  // place de l'emblème à gauche et une marge à droite)
  // (… EN PIXELS ENTIERS — Keko, 01/12 : « un tremblement bizarre ; la petite barre jaune en haut semble se vider et se
  // re-remplir » : MESURÉ, la plaque ne se posait jamais — son rebond, −3·e^(−12t)·sin(30t), tend vers zéro en changeant de
  // signe, et sur une plaque à demi-pixel (`px` fractionnaire) chaque changement l'arrondissait de l'autre côté : un
  // pixel d'aller-retour sans fin, toutes les 0,1 s, les bouts de sa barre d'or avec. Plus de rebond : elle glisse, se
  // pose et ne bouge plus ; sa place et son pas sont des pixels entiers)
  const pw = Math.round(Math.max(PW, 34 + Math.max(title.w * TS, sub.w) + 9)), px = Math.round(PX + (PW - pw) / 2), mx = px + 17;
  const TX = px + 34, SY = o.font === "mini" ? PY + 22 : PY + 18;
  let t = 0, popped = false;
  const end = meta.duration - 0.05;
  // the toast slides in from the right and settles; at the end it eases back and slides off
  const xAt = (t) => Math.round(t < IN ? 30 * Math.pow(1 - t / IN, 3) : t < OUT ? 0 : seg(t, OUT, OUT + 0.06) < 1 ? -3 * seg(t, OUT, OUT + 0.06) : -3 + 33 * ease.inQuad(seg(t, OUT + 0.06, OUT + 0.24)));
  return {
    update(dt) {
      t += dt;
      if (!popped && t >= MEDAL + 0.06) {
        popped = true;
        lights.add(mx, MY, 36, G[5], 0.7, 0.4);
        const n = o.emblem === "check" || o.emblem === "cross" || o.emblem === "alert" ? 7 : 12;
        for (let i = 0; i < n; i++) {
          const an = (i / n) * TAU + R.range(-0.2, 0.2), sp = R.range(40, 90);
          ps.spawn(P.STAR, mx + Math.cos(an) * 9, MY + Math.sin(an) * 9, Math.cos(an) * sp, Math.sin(an) * sp * 0.6, R.range(0.25, 0.45), R.pick([G[7], G[6], G[5]]), i % 3 ? 0.6 : R.range(1.2, 1.8));
        }
      }
      if (o.emblem === "medal" && t > 0.5 && t < OUT && R.chance(0.05)) ps.spawn(P.STAR, mx + R.range(-11, 11), MY + R.range(-11, 9), 0, -R.range(4, 10), Math.min(R.range(0.3, 0.5), end - t), G[6], R.chance(0.3) ? 1.4 : 0.6);
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const x = xAt(t), out = t > OUT + 0.06, a = t < 0.05 ? 0.5 : out ? 1 - seg(t, OUT + 0.12, OUT + 0.24) : 1;
      if (a <= 0) return;
      // speed lines trail it while it moves
      const moving = t < IN * 0.8 || out;
      if (moving)
        for (let i = 0; i < 8; i++) {
          const y = PY + 3 + rand(Math.floor(t * 30), i, 1) * (PH - 6), L = 10 + rand(Math.floor(t * 30), i, 2) * 26, x0 = x + pw / 2 + 2 + rand(i, 3) * 6;
          p.line(x0, y, Math.min(pw / 2 + 36, x0 + L), y, (u) => (u < 0.3 ? WHITE : u < 0.6 ? G[6] : G[4]), (u) => a * (1.1 - u));
        }
      // the plate and its gold edge; a shine sweeps the whole toast
      const sh = seg(t, SHINE, SHINE + 0.36), shine = sh > 0 && sh < 1 ? px - 12 + (pw + 30) * ease.inOutSine(sh) : null;
      panel(p, px + x, PY, pw, PH, INK, { r: 4, a, shine: shine === null ? null : shine + x });
      p.line(px + x + 4, PY + 1, px + x + pw - 5, PY + 1, G[4], a);
      p.px(px + x + 3, PY + 1, G[2]);
      // the words: a gold title, a white line under it
      const ti = title.letters.filter((L) => L.g).map((L) => ({ g: L.g, x: TX + x + L.x * TS, y: PY + (TS === 2 ? 5 : 4), sx: TS, sy: TS, a }));
      drawWord(p, ti, { fill: [G[4], G[5], G[6]], edge: G[7], under: G[3], outline: INK.outline, shadow: 0, shine: shine === null ? null : shine + x, shineY: PY, glint: G[7] });
      const si = sub.letters.filter((L) => L.g).map((L) => ({ g: L.g, x: TX + x + L.x, y: SY, sx: 1, sy: 1, a }));
      drawWord(p, si, { fill: [hex("#9a94b0"), hex("#d8d4e6"), WHITE], edge: WHITE, under: hex("#6e6886"), outline: INK.outline, shadow: 0, shine: shine === null ? null : shine + x, shineY: PY });
      // the medal pops onto it: big and white for a frame, then springs to size
      const mk = t - MEDAL;
      if (mk > 0) {
        const s = mk < 0.035 ? 1.5 : 1 + 0.35 * Math.exp(-mk * 16) * Math.cos(mk * 28);
        if (o.emblem === "check") check(p, G, Math.round(mx + x), MY, s, mk < 0.07);
        else if (o.emblem === "cross") cross(p, G, Math.round(mx + x), MY, s, mk < 0.07);
        else if (o.emblem === "alert") alert(p, G, Math.round(mx + x), MY, s, mk < 0.07);
        else medal(p, G, B, mx + x, MY, s, mk < 0.07, shine === null ? null : shine - mx + 4);
        p.glow(mx + x, MY, 20, G[5], 0.3 * a + (mk < 0.15 ? 0.5 * (1 - mk / 0.15) : 0));
        const g = ((t - 1.5) % 0.9) / 0.9;
        if (o.emblem === "medal" && t > 1.5 && g < 0.25) sparkle(p, mx + x - 4, MY - 4, 4 * Math.sin((g / 0.25) * Math.PI), G[7], G[6], 0.5);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
