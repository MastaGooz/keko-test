// LE TROU NOIR D'OÙ SORT LE LÉVIATHAN (Keko, 30/11 : « on utilise l'animation Black Hole de PixelFX, en tout cas on s'en
// inspire, pour faire spawn un énorme trou noir au centre de l'arène, duquel sort le boss ») : le « Black hole » du dépôt
// (fx/shadow/black-hole.js), recopié et DÉBARRASSÉ DE SON SOL — il flottait au-dessus d'une dalle d'où montaient des
// cailloux : son centre est maintenant l'origine, rien ne monte du sol, et les débris viennent de tout autour. Il
// GRANDIT avec `size` (1 : celui du dépôt) et S'OUVRE avec `ouvre` (0 à 1 : de rien à tout — le disque grandit depuis
// l'ombre, la lumière s'allume) ; le reste — le disque à bandes qui tourne, son revers courbé par-dessus et par-dessous
// l'ombre, l'anneau de photons, les débris qui s'étirent et sont avalés — est celui du dépôt.
// The dithered tone ramp and the brighter, bluer approaching side are adapted from Sprite Fusion's open-source
// black-hole (https://www.spritefusion.com/pixel-art-vfx/black-hole), MIT License, Copyright (c) 2026 Hugo Duprez.
import { cycle, fit, clamp, smooth, TAU, WHITE, hex, mix } from "pixelfx";
import { VOID, halo, unlight } from "pixelfx/fx/shadow/_lib";

export const meta = {
  name: "Trou noir",
  desc: "The repo's black hole lifted off its floor: a tilted banded disk turning round a black hole, its far side bent over and under, debris spiralling in from all round; it grows with size and opens with ouvre.",
  tags: ["shadow", "black-hole", "void", "space", "gravity", "boss", "loop"],
  size: [240, 180],
  origin: [120, 90],
  duration: 4,
  loop: true,
  fps: 30,
  bg: "space",
  options: { palette: VOID, size: 1, ouvre: 1, seed: 4 },
};

const RS = 13.5, E = 17.5, SI = 0.25, SI_ARCH = 0.46, TILT = -0.14, D = 4;
const CT = Math.cos(TILT), ST = Math.sin(TILT);
const BANDS = [
  { r0: 18, r1: 24, n: 5, hot: 1.35, k: 0.3 },
  { r0: 26, r1: 34, n: 3, hot: 0.92, k: 1.9 },
  { r0: 35.5, r1: 46, n: 2, hot: 0.64, k: 3.7 },
  { r0: 47.5, r1: 60, n: 1, hot: 0.42, k: 5.2 },
];
const ROUT = 60;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const ICE = hex("#e4f7ff");

// (le disque s'ouvre : seules les bandes en deçà de `bord` sont là, la dernière s'estompe à son bord)
function disk(X, Z, t, bord) {
  const rho = Math.sqrt(X * X + Z * Z);
  if (rho > bord) return null;
  for (const b of BANDS) {
    if (rho < b.r0 || rho > b.r1) continue;
    const w = (rho - b.r0) / (b.r1 - b.r0), ph = Math.atan2(Z, X) - (TAU * b.n * t) / D;
    const streak = 0.62 + 0.22 * Math.cos(7 * ph + rho * 0.8 + b.k) + 0.16 * Math.cos(13 * ph - rho * 1.6 + b.k * 2);
    const lane = 0.72 + 0.28 * Math.cos(rho * 2.3 + b.k);
    const edge = smooth(0, 0.18, w) * (1 - smooth(0.78, 1, w));
    return { I: b.hot * streak * lane * (0.35 + 0.65 * edge) * (1 - smooth(bord - 6, bord, rho)), dop: -X / rho };
  }
  return null;
}

// (les distances du dépôt, multipliées par `s` à l'écran : on divise chaque point par `s` avant de lire le disque)
function hole(p, C, t, pulse, s, bord, rs, lum) {
  const RAMP = [C[1], C[2], C[3], C[4], C[5], C[6], C[7], WHITE], n = RAMP.length;
  const W = (ROUT + 2) * s, H = 42 * s;
  // (PAR BLOCS — Keko, 30/11, agrandi presque trois fois : MESURÉ, 5 ms par image à le calculer pixel par pixel ; un bloc
  // de `B` × `B` pixels prend la couleur de son coin — la finesse du dépôt, en gros pixels, quatre fois moins de calcul)
  const B = Math.max(1, Math.round(s / 1.4)), nx = Math.ceil((2 * W) / B) + 2;
  const vu = new Uint8Array(nx * (Math.ceil((2 * H) / B) + 2)), coul = new Int32Array(vu.length), lum_ = new Float32Array(vu.length);
  p.shade(-W, -H, W, H, (x0, y0, out) => {
    const bx = Math.floor((x0 + W) / B), by = Math.floor((y0 + H) / B), j = by * nx + bx;
    if (vu[j] !== 0) {
      if (vu[j] === 1) return;
      if (lum_[j] > 0) out.k = lum_[j];
      return coul[j];
    }
    const o2 = {};
    const c = une(bx * B - W, by * B - H, o2);
    vu[j] = c === undefined ? 1 : 2;
    if (c !== undefined) (coul[j] = c), (lum_[j] = o2.k ?? 0);
    if (o2.k) out.k = o2.k;
    return c;
  });
  function une(x, y, out) {
    const dx = x / s, dy = y / s, u = dx * CT + dy * ST, v = -dx * ST + dy * CT, r = Math.sqrt(u * u + v * v);
    let q = null;
    if (v > 0) q = disk(u, -v / SI, t, bord);
    if (!q && r > rs) {
      const k = 1 - (E * E) / (r * r), bu = u * k, bv = v * k, si = k > 0 ? SI_ARCH : SI;
      if (-bv / si > 0) q = disk(bu, -bv / si, t, bord);
    }
    if (!q || q.I < 0.06) {
      if (r < rs - 0.4 / s) return C[0];
      if (r < rs + 0.7 / s && lum > 0.2) {
        const a = Math.atan2(v, u), f = 0.5 + 0.5 * Math.cos(3 * a + (TAU * 2 * t) / D) + pulse * 0.4;
        out.k = 0.3 * lum;
        return f > 0.55 ? WHITE : C[7];
      }
      return;
    }
    const I = q.I * 1.3 * (1 + 0.55 * q.dop) * (1 + 0.25 * pulse) * lum, f = clamp(I) * (n - 1);
    let i = Math.floor(f);
    if (f - i > BAYER[((Math.floor(y / B) & 3) << 2) | (Math.floor(x / B) & 3)]) i = Math.min(n - 1, i + 1);
    if (i === 0 && I < 0.12) return;
    let c = RAMP[i];
    if (q.dop > 0.35 && i >= n - 3) c = mix(c, ICE, Math.min(1, (q.dop - 0.35) * 2));
    if (q.dop < -0.4 && i >= 2 && i < n - 2) c = mix(c, C[3], 0.35);
    if (i >= n - 4 && ((Math.floor(x / B) + Math.floor(y / B)) & 1) === 0) out.k = 0.3 * Math.min(1, I - 0.35);
    return c;
  }
}

// (l'ouverture : l'ombre d'abord, puis le disque qui s'étend de l'ombre à son bord, la lumière qui monte)
function ouverture(o) {
  const k = clamp(o.ouvre ?? 1);
  return { rs: RS * smooth(0, 0.35, k), bord: RS + (ROUT + 6 - RS) * smooth(0.15, 1, k), lum: smooth(0.1, 0.7, k) };
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 8), s = o.size ?? 1, { lum } = ouverture(o);
  if (lum <= 0) return;
  p.glow(0, 0, 80 * s, C[4], 0.32 * lum);
  p.glow(0, 0, 46 * s, mix(C[6], C[5], 0.5), 0.45 * lum);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), S = o.seed, s = o.size ?? 1, { rs, bord, lum } = ouverture(o);
  if (rs <= 0.3) return;
  const pulse = Math.max(0, Math.cos((TAU * 2 * t) / D)) ** 12;
  hole(p, C, t, pulse, s, bord, rs, lum);
  if (lum > 0.05) {
    // (des grains qui filent de tout autour, et tournent avec le disque en tombant)
    cycle(t, D, 40, S + 7, (r) => r.range(0.5, 0.9), (age, L, r) => {
      const a0 = r.range(0, TAU), d0 = r.range(48, 80), q = Math.pow(age / L, 1.6), d = rs + 2 + (d0 - rs - 2) * (1 - q), a = a0 + 0.9 * q;
      const q2 = Math.pow(Math.max(0, age - 0.09) / L, 1.6), d2 = rs + 2 + (d0 - rs - 2) * (1 - q2), a2 = a0 + 0.9 * q2;
      if (d < rs + 3) return;
      const col = r.pick([WHITE, C[7], C[6], C[5]]);
      p.line(Math.cos(a2) * d2 * 1.15 * s, Math.sin(a2) * d2 * 0.75 * s, Math.cos(a) * d * 1.15 * s, Math.sin(a) * d * 0.75 * s, (u) => (u > 0.6 ? col : C[4]), Math.min(1, age * 6) * lum);
      p.glow(Math.cos(a) * d * 1.15 * s, Math.sin(a) * d * 0.75 * s, 3, col, 0.3 * lum);
    });
    // (les débris qui spiralent : étirés en traits chauds en tombant, avalés d'un éclair à l'anneau ; derrière l'ombre, cachés)
    cycle(t, D, 22, S, (r) => r.range(1.4, 2.4), (age, L, r) => {
      const ph0 = r.range(0, TAU), rho0 = r.range(58, 80), hgt = r.range(-8, 8);
      const at = (aa) => {
        const q = clamp(aa / L), rho = rs + 1 + (rho0 - rs - 1) * (1 - Math.pow(q, 1.5)), ph = ph0 + 2.4 * Math.pow(q, 1.6) * (1 + 1.5 * q);
        const X = Math.cos(ph) * rho, Z = Math.sin(ph) * rho, sx = X, sy = -Z * SI + hgt * (1 - q);
        return { x: (sx * CT - sy * ST) * s, y: (sx * ST + sy * CT) * s, Z, rho };
      };
      const a = at(age), b = at(age - 0.04);
      if (a.Z > 0 && Math.hypot(a.x, a.y) < (rs + 1) * s) return;
      if (a.rho < rs + 3) {
        p.px(a.x, a.y, WHITE);
        p.glow(a.x, a.y, 6, C[6], 0.6 * lum);
        return;
      }
      const heat = 1 - smooth(16, 34, a.rho), len = (1 + heat * 7) * s;
      const dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy) || 1;
      if (heat > 0.05) {
        p.line(a.x - (dx / l) * len, a.y - (dy / l) * len, a.x, a.y, (u) => (u > 0.7 ? WHITE : u > 0.35 ? C[6] : C[4]));
        p.glow(a.x, a.y, 4, C[6], 0.4 * heat * lum);
      } else {
        p.px(b.x, b.y, C[3]);
        p.px(a.x, a.y, C[2]);
        p.px(a.x + 1, a.y, C[1]);
        p.glow(a.x, a.y, 4, C[5], 0.15 * lum);
      }
    });
  }
  halo(p, 0, 0, (rs - 0.4) * s, (rs + 4) * s, C[6], (0.35 + 0.3 * pulse) * lum);
  // (l'ombre reste noire sous toutes les lueurs)
  unlight(p, -rs * s, -rs * s, rs * s, rs * s, (x, y) => {
    const dx = x / s, dy = y / s, v = -dx * ST + dy * CT, u = dx * CT + dy * ST;
    return u * u + v * v < (rs - 0.6 / s) ** 2 && !(v > 0 && disk(u, -v / SI, t, bord));
  });
}
