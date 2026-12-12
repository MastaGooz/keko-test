// LE COFFRE DU VORTEX, VU DE DESSUS (Keko, 12/12 : « change le dessin du coffre pour un truc plus SF, vu de haut au lieu
// d'une vue latérale » ; d'abord le « Chest open » du dépôt, un coffre de bois vu de côté). Une caisse militaire : un cadre
// d'acier chanfreiné, ses quatre boulons, deux pinces sur ses flancs ; dessus, DEUX BATTANTS qui se rejoignent au milieu,
// cerclés de bandes de danger ambre, et un emblème de lumière en losange sur leur jointure. Fermée, la lumière bat dans
// l'emblème. L'OUVERTURE garde les temps du coffre du dépôt : quatre secousses, la lumière qui fuit de la jointure, les
// pinces qui sautent ; à `T_OPEN` les battants SE RÉTRACTENT dans le cadre (un ressort), la cavité s'allume, un éclat, une
// gerbe, des rayons qui tournent ; à `T_POOF` la caisse SE DISSOUT, pixel par pixel, en éclats de lumière.
import { Particles, P, Rng, fit, clamp, smooth, rand, flare, WHITE, TAU } from "pixelfx";

export const meta = {
  name: "Coffre du vortex",
  desc: "A sci-fi crate seen from above rattles, light leaking from its seam; its two doors slide back into the frame, the hold lights up, rays spin out, then it dissolves.",
  tags: ["pickup", "chest", "crate", "loot", "reward", "sci-fi", "top-down", "one-shot"],
  size: [96, 96],
  origin: [48, 48],
  duration: 4.6,
  loop: false,
  fps: 30,
  bg: "space",
  options: {
    coque: ["#07080e", "#0f121c", "#1a1f2e", "#283043", "#3a465e", "#55657f", "#8295b2", "#c4d2e8"],
    lumiere: ["#04141c", "#082f3e", "#0e5a6e", "#1a9ab0", "#3ad8f0", "#8af0ff", "#d4fbff", "#ffffff"],
    ambre: ["#2a1404", "#7a3e08", "#d88a12", "#ffc640"],
    seed: 3,
  },
};

const T_OPEN = 0.8, T_HOLD = 2.5, T_POOF = 3.3;
const RATTLES = [[0.1, 0.4], [0.32, 0.62], [0.5, 0.8], [0.64, 1]];
// la caisse : 30 × 22, son cadre de 2, son intérieur de 26 × 18
const HW = 15, HH = 11, CADRE = 2;

export function create(o) {
  const M = fit(o.coque, 8), L = fit(o.lumiere, 8), A = fit(o.ambre, 4), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [L[7], L[6], L[5], L[4]], haze: L[4] });
  let t = 0, opened = false;
  // (les secousses : un tremblement bref à chacune, et la dernière tension juste avant l'ouverture)
  const shake = () => {
    let dx = 0, dy = 0, pince = 0;
    for (const [t0, s] of RATTLES) {
      const u = t - t0;
      if (u < 0 || u > 0.18) continue;
      const e = 1 - u / 0.18;
      dx += Math.sin(u * 90) * 1.4 * s * e;
      dy += Math.cos(u * 70) * 0.5 * s * e;
      pince = Math.max(pince, e * s);
    }
    if (t < T_OPEN && smooth(T_OPEN - 0.14, T_OPEN, t) > 0.2) dx += (Math.floor(t * 60) % 2 ? 1 : -1) * 0.6;
    return { dx: Math.round(dx), dy: Math.round(dy), pince };
  };
  // (la lumière dedans : elle monte avec les secousses, éclate à l'ouverture, se pose, puis s'éteint)
  const inner = () => {
    if (t < T_OPEN) {
      let k = 0.15 + 0.4 * smooth(0, T_OPEN, t) + 0.5 * smooth(T_OPEN - 0.14, T_OPEN, t);
      for (const [t0, s] of RATTLES) if (t > t0) k += 0.4 * s * Math.exp(-(t - t0) * 9);
      return k;
    }
    return (0.7 + 0.3 * Math.exp(-(t - T_OPEN) * 5)) * (1 - smooth(T_HOLD - 0.3, T_POOF, t));
  };
  // (les battants : 0 fermés, 1 rentrés — un ressort amorti)
  const ouverture = () => {
    if (t < T_OPEN) return 0;
    const u = t - T_OPEN, w = 26, z = 0.5, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + ((z * w) / wd) * Math.sin(wd * u));
  };
  const dissous = () => smooth(T_POOF - 0.4, T_POOF, t);

  // (un pixel de la caisse : hors des coins chanfreinés)
  const dedans = (x, y) => {
    const ax = x < 0 ? -x - 1 : x, ay = y < 0 ? -y - 1 : y;
    return ax < HW && ay < HH && ax + ay < HW + HH - 3;
  };
  const cadre = (x, y) => {
    const ax = x < 0 ? -x - 1 : x, ay = y < 0 ? -y - 1 : y;
    return ax >= HW - CADRE || ay >= HH - CADRE || ax + ay >= HW + HH - 3 - CADRE;
  };

  return {
    update(dt) {
      t += dt;
      const g = inner();
      // (avant : la lumière fuit de la jointure)
      if (t < T_OPEN && R.chance(g * 0.12)) ps.spawn(P.STAR, 0, R.range(-HH + 3, HH - 3), R.range(-24, 24), R.range(-6, 6), R.range(0.2, 0.5), R.chance(0.5) ? L[7] : L[5], R.range(0.4, 1));
      if (!opened && t >= T_OPEN) {
        opened = true;
        for (let i = 0; i < 28; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 210);
          ps.spawn(P.SPARK, Math.cos(a) * 3, Math.sin(a) * 2, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.35));
        }
      }
      // (ouverte : des braises de lumière montent de la cavité)
      if (t > T_OPEN && t < T_HOLD && R.chance(0.35)) {
        const a = R.range(0, TAU), sp = R.range(8, 34);
        ps.spawn(P.EMBER, R.range(-6, 6), R.range(-4, 4), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.5, 1.1), R.chance(0.5) ? L[5] : L[6], R.range(0.6, 1.4));
      }
      // (la dissolution : des éclats de la coque s'envolent)
      const f = dissous();
      if (f > 0 && f < 1)
        for (let i = 0; i < 3; i++) {
          const x = R.range(-HW, HW), y = R.range(-HH, HH);
          ps.spawn(P.STAR, x, y, x * 2.4, y * 2.4, R.range(0.2, 0.5), R.chance(0.5) ? M[7] : L[5], R.range(0.5, 1.2));
        }
      ps.update(dt);
    },
    draw(p) {
      const g = inner(), sh = shake(), op = clamp(ouverture(), 0, 1.15), f = dissous();
      ps.draw(p, "back");
      p.glow(0, 0, 24 + 10 * g, L[4], (0.1 + 0.25 * clamp(op)) * Math.min(1.2, g));
      if (t < T_POOF) {
        const dx = sh.dx, dy = sh.dy;
        const vu = (x, y) => f <= 0 || rand(x, y, 9) > f;
        const px = (x, y, c) => vu(x, y) && p.px(x + dx, y + dy, c);
        // l'ombre de la caisse, un pixel en bas à droite
        for (let y = -HH + 1; y <= HH; y++) for (let x = -HW + 1; x <= HW; x++) if (dedans(x - 1, y - 1) && !dedans(x, y) && vu(x, y)) p.dot(x + dx, y + dy, M[0], 0.6);
        // LA CAVITÉ, sous les battants : une lumière qui monte du fond
        const ix = HW - CADRE, iy = HH - CADRE;
        for (let y = -iy; y < iy; y++)
          for (let x = -ix; x < ix; x++) {
            if (!dedans(x, y) || cadre(x, y)) continue;
            const d = Math.hypot((x + 0.5) / ix, (y + 0.5) / iy);
            const k = clamp(1.1 - d) * (op > 0.02 ? g : 0.25);
            px(x, y, k > 0.75 ? WHITE : k > 0.5 ? L[6] : k > 0.3 ? L[5] : k > 0.15 ? L[3] : L[1]);
          }
        // LES BATTANTS : chacun recule dans le cadre de son côté ; leur jointure luit
        const recul = Math.round(op * (ix - 1));
        for (let y = -iy; y < iy; y++)
          for (let x = -ix; x < ix; x++) {
            if (!dedans(x, y) || cadre(x, y)) continue;
            const gauche = x < 0;
            // (le pixel du battant qui couvre ici : celui de la place d'origine, décalée du recul)
            const ox = gauche ? x + recul : x - recul;
            if (gauche ? ox >= 0 : ox < 0) continue;
            const bord = gauche ? ox === -1 : ox === 0;
            const ext = gauche ? ox <= -ix + 2 : ox >= ix - 3;
            let c = M[3];
            if (y === -iy) c = M[5];
            else if (y === iy - 1) c = M[2];
            else if (bord) c = g > 0.45 ? L[6] : g > 0.25 ? L[4] : M[4];
            else if (ext) c = (ox + y + 40) % 4 < 2 ? A[2] : M[1];
            else if ((gauche ? -ox : ox) % 5 === 2) c = M[2];
            else if (y === 0 && ((gauche ? -ox : ox) % 5 === 1 || (gauche ? -ox : ox) % 5 === 3)) c = M[4];
            // l'emblème : un losange de lumière sur la jointure, qui bat ; il s'en va avec les battants
            const em = Math.abs(ox + 0.5) + Math.abs(y + 0.5);
            if (em <= 3.2) c = em <= 1.2 ? (g > 0.4 ? WHITE : L[6]) : em <= 2.2 ? L[5] : L[3];
            else if (em <= 4.2) c = M[1];
            px(x, y, c);
          }
        // LE CADRE : chanfreiné, éclairé d'en haut à gauche, ses boulons
        for (let y = -HH; y < HH; y++)
          for (let x = -HW; x < HW; x++) {
            if (!dedans(x, y) || !cadre(x, y)) continue;
            const haut = y < 0 && Math.abs(y) >= Math.abs(x) * (HH / HW);
            const gauche = x < 0 && Math.abs(x) * (HH / HW) > Math.abs(y);
            const exterieur = !dedans(x - 1, y) || !dedans(x + 1, y) || !dedans(x, y - 1) || !dedans(x, y + 1);
            px(x, y, exterieur ? M[1] : haut || gauche ? M[5] : M[3]);
          }
        for (const [bx, by] of [[-HW + 3, -HH + 2], [HW - 4, -HH + 2], [-HW + 3, HH - 3], [HW - 4, HH - 3]]) px(bx, by, M[7]), px(bx + 1, by + 1, M[2]);
        // LES PINCES, sur les flancs : elles sautent à chaque secousse, et s'ouvrent pour de bon
        const saut = t >= T_OPEN ? 2 : Math.round(sh.pince * 1.5);
        for (const s of [-1, 1]) {
          const x0 = s < 0 ? -HW - 1 - saut : HW + saut;
          for (let y = -3; y <= 2; y++) px(x0, y, y === -3 ? M[6] : y === 2 ? M[2] : M[4]);
          px(x0 + (s < 0 ? 1 : -1), -1, A[3]), px(x0 + (s < 0 ? 1 : -1), 0, A[2]);
        }
        // avant : la lumière fuit de la jointure, une fente de plus en plus vive
        if (t < T_OPEN && g > 0.35) p.glowLine(dx, -iy + dy, dx, iy + dy, 3, L[5], 0.3 * (g - 0.35));
      }
      // LES RAYONS : ils tournent au-dessus de la cavité ouverte
      if (t >= T_OPEN && t < T_HOLD + 0.6) {
        const k = clamp((t - T_OPEN) / 0.1) * (1 - smooth(T_HOLD - 0.4, T_HOLD + 0.6, t));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + t * 0.9, l = 22 + 8 * Math.sin(t * 6 + i * 1.7);
          p.line(Math.cos(a) * 5, Math.sin(a) * 4, Math.cos(a) * l, Math.sin(a) * l, i % 2 ? L[5] : L[6], 0.55 * k);
          p.glowLine(Math.cos(a) * 5, Math.sin(a) * 4, Math.cos(a) * l * 0.7, Math.sin(a) * l * 0.7, 3, L[4], 0.2 * k);
        }
      }
      if (t >= T_OPEN && t < T_OPEN + 0.22) {
        const a = (t - T_OPEN) / 0.22;
        flare(p, 0, 0, 26 * Math.pow(1 - a, 1.4), 1 - a, o.lumiere);
      }
      ps.draw(p, "front");
    },
  };
}
