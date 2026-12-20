import type { EmoteId, VoteBadge } from "@studiofeed/shared";
// Bold-outlined, cel-shaded chibi characters shared by the in-game renderer and avatar previews.
import { AvatarConfig, ClothingOption, CLOTHING_CATALOG, Direction8 } from "@studiofeed/shared";
import type { RenderCharacter } from "./IsoRenderer";
import { gridToWorld, shade } from "./IsoRenderer";

const CLOTHING_BY_ID = new Map<string, ClothingOption>(CLOTHING_CATALOG.map((c) => [c.id, c]));

export const INK = "#261714";

const FACING_VEC: Record<Direction8, [number, number]> = {
  E: [1, 0],
  SE: [0.707, 0.707],
  S: [0, 1],
  SW: [-0.707, 0.707],
  W: [-1, 0],
  NW: [-0.707, -0.707],
  N: [0, -1],
  NE: [0.707, -0.707]
};

const BODY: Record<string, { w: number; hip: number }> = {
  slim: { w: 0.88, hip: 0.92 },
  athletic: { w: 1.0, hip: 1.0 },
  curvy: { w: 0.98, hip: 1.16 },
  broad: { w: 1.18, hip: 1.06 }
};

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

// ---------- path helpers ----------
function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Closed smooth curve through points (quadratic midpoints). */
function smoothClosed(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

function poly(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
}

/** Fill current path with soft directional 3D shading and subtle rim edge (outline-free semi-realistic style). */
function cel(ctx: Ctx, shapePath: () => void, color: string, shadow?: (g: Ctx) => void, lw = 2.4, shadowAmt = -0.22) {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Soft directional ambient gradient (upper-left key light -> lower-right shadow)
  const g = ctx.createLinearGradient(-22, -72, 22, 6);
  g.addColorStop(0, "rgba(255,255,255,0.14)");
  g.addColorStop(0.45, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(8,10,18,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(-60, -100, 120, 120);
  if (shadow) {
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = shade(color, shadowAmt);
    shadow(pathCtx(ctx));
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (lw > 0) {
    ctx.save();
    shapePath();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = shade(color, -0.42);
    ctx.lineWidth = 0.55;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }
}

/** Shadow band on the lower-right side of a shape (light comes from upper-left). */
/** Proxy whose path-building calls accumulate into a Path2D; fill() paints that Path2D. */
function pathCtx(ctx: Ctx): Ctx {
  let p = new Path2D();
  const proxy = new Proxy(ctx, {
    get(target, prop) {
      if (prop === "beginPath") return () => { p = new Path2D(); };
      if (prop === "fill") return () => target.fill(p);
      const v = (p as unknown as Record<string | symbol, unknown>)[prop];
      if (typeof v === "function" && ["rect", "ellipse", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "closePath", "arc"].includes(String(prop))) {
        return (...args: unknown[]) => (v as (...a: unknown[]) => void).apply(p, args);
      }
      const tv = (target as unknown as Record<string | symbol, unknown>)[prop];
      return typeof tv === "function" ? (tv as (...a: unknown[]) => unknown).bind(target) : tv;
    },
    set(target, prop, value) {
      (target as unknown as Record<string | symbol, unknown>)[prop] = value;
      return true;
    }
  });
  return proxy as Ctx;
}

function shadeSide(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, dir = 1) {
  return () => {
    ctx.beginPath();
    ctx.ellipse(cx + dir * rx * 0.78, cy + ry * 0.62, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
  };
}

function strokeLine(ctx: Ctx, color: string, lw: number, pts: Pt[], close = false) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  if (close) ctx.closePath();
  ctx.stroke();
}

// ---------- hair ----------
interface HairCtx {
  hx: number;
  hy: number;
  R: number;
  color: string;
  back: boolean;
  profile: boolean;
  fx: number; // horizontal facing (-1..1)
  sway: number; // animation sway
}

const HR = 19; // reference head radius hair is authored against

function hairPath(ctx: Ctx, h: HairCtx, pts: Pt[], mirror = false) {
  const k = h.R / HR;
  const m = mirror ? -1 : 1;
  poly(
    ctx,
    pts.map(([x, y]) => [h.hx + m * x * k, h.hy + y * k])
  );
}

function hairSmooth(ctx: Ctx, h: HairCtx, pts: Pt[], mirror = false) {
  const k = h.R / HR;
  const m = mirror ? -1 : 1;
  smoothClosed(
    ctx,
    pts.map(([x, y]) => [h.hx + m * x * k, h.hy + y * k])
  );
}

function hairShine(ctx: Ctx, h: HairCtx, x: number, y: number, len: number, rot: number, thick = 3.2) {
  const k = h.R / HR;
  const light = h.color.toLowerCase() === "#18181b" ? "#6b6b78" : shade(h.color, 0.42);
  ctx.save();
  ctx.translate(h.hx + x * k, h.hy + y * k);
  ctx.rotate(rot);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(-len * k * 0.5, 0);
  ctx.quadraticCurveTo(0, -thick * k * 1.2, len * k * 0.5, 0);
  ctx.quadraticCurveTo(0, -thick * k * 0.2, -len * k * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Hair drawn behind the head/body. */
function drawHairBack(ctx: Ctx, h: HairCtx, style: string) {
  const { hx, hy, R } = h;
  const k = R / HR;
  const sw = h.sway * k;
  const base = shade(h.color, -0.12);
  switch (style) {
    case "long": {
      // flowing layered hair falling past the shoulders
      const shapePath1 = () => {
        hairSmooth(ctx, h, [
          [-20, -12], [-23, 2], [-22 + sw, 18], [-18 + sw, 27], [-13 + sw, 22], [-8 + sw, 28],
          [0 + sw, 23], [8 + sw, 28], [13 + sw, 22], [18 + sw, 27], [22 + sw, 18], [23, 2], [20, -12], [0, -22]
        ]);
      };
      shapePath1();
      cel(ctx, shapePath1, base, () => {
        ctx.beginPath();
        ctx.rect(hx + R * 0.35, hy - R * 1.5, R * 1.5, R * 3.5);
      }, 2.6);
      break;
    }
    case "bob": {
      const shapePath2 = () => {
        hairSmooth(ctx, h, [
          [-20, -12], [-22, 0], [-21, 12], [-17, 17], [-8, 18], [0, 17], [8, 18], [17, 17], [21, 12], [22, 0], [20, -12], [0, -22]
        ]);
      };
      shapePath2();
      cel(ctx, shapePath2, base, () => {
        ctx.beginPath();
        ctx.rect(hx + R * 0.4, hy - R * 1.5, R * 1.5, R * 3);
      }, 2.6);
      break;
    }
    case "ponytail": {
      const side = h.back ? 0.55 : h.profile ? -h.fx : 1;
      const px = hx + side * R * (h.back ? 0.2 : 0.95);
      const shapePath3 = () => {
        ctx.beginPath();
        ctx.moveTo(px - 4 * k, hy - 12 * k);
        ctx.bezierCurveTo(px + side * 16 * k, hy - 18 * k, px + side * 20 * k + sw, hy + 4 * k, px + side * 11 * k + sw * 1.5, hy + 24 * k);
        ctx.quadraticCurveTo(px + side * 8 * k + sw, hy + 14 * k, px + side * 2 * k, hy + 12 * k);
        ctx.bezierCurveTo(px + side * 9 * k, hy + 2 * k, px + side * 6 * k, hy - 8 * k, px - 4 * k, hy - 12 * k);
        ctx.closePath();
      };
      shapePath3();
      cel(ctx, shapePath3, base, () => {
        ctx.beginPath();
        ctx.rect(px + (side >= 0 ? 4 : -30) * k, hy - R, R * 1.5, R * 3);
      }, 2.6);
      // tie
      const shapePath4 = () => {
        ell(ctx, px + side * 1 * k, hy - 10 * k, 3.4 * k, 3 * k);
      };
      shapePath4();
      cel(ctx, shapePath4, "#f43f5e", undefined, 1.8);
      break;
    }
    case "afro": {
      const shapePath5 = () => {
        puff(ctx, hx, hy - 4 * k, R * 1.5, R * 1.42, 11);
      };
      shapePath5();
      cel(ctx, shapePath5, base, () => {
        ctx.beginPath();
        ctx.ellipse(hx + R * 0.9, hy + R * 0.6, R * 1.3, R * 1.2, 0, 0, Math.PI * 2);
      }, 2.8);
      break;
    }
    case "buns": {
      const shapePath6 = () => {
        puff(ctx, hx - R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
      };
      shapePath6();
      cel(ctx, shapePath6, base, undefined, 2.4);
      const shapePath7 = () => {
        puff(ctx, hx + R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
      };
      shapePath7();
      cel(ctx, shapePath7, base, undefined, 2.4);
      break;
    }
    default:
      break;
  }
}

function puff(ctx: Ctx, x: number, y: number, rx: number, ry: number, bumps: number) {
  const pts: Pt[] = [];
  for (let i = 0; i < bumps * 2; i++) {
    const a = (i / (bumps * 2)) * Math.PI * 2;
    const f = i % 2 === 0 ? 1 : 0.9;
    pts.push([x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f]);
  }
  smoothClosed(ctx, pts);
}

/** Hair drawn on top of the head. */
function drawHairTop(ctx: Ctx, h: HairCtx, style: string) {
  const { hx, hy, R, back, profile, fx } = h;
  const k = R / HR;
  const col = h.color;
  const shadowBand = () => {
    ctx.beginPath();
    ctx.rect(hx - R * 2, hy + R * 0.05, R * 4, R * 2);
  };

  if (back) {
    // back of the head: full hair coverage with layered tufts
    switch (style) {
      case "afro":
        puff(ctx, hx, hy - 4 * k, R * 1.5, R * 1.42, 11);
        break;
      case "fade":
        hairSmooth(ctx, h, [[-19, 4], [-20, -6], [-16, -16], [-8, -21], [0, -22.5], [8, -21], [16, -16], [20, -6], [19, 4], [16, 16], [7, 21], [0, 20], [-7, 21], [-16, 16]]);
        break;
      default:
        const backHairPath = () => {
        hairPath(ctx, h, [
            [-20, 6], [-21, -6], [-17, -16], [-12, -19], [-13, -25], [-6, -21], [-2, -27], [3, -21], [9, -26], [11, -19], [17, -17], [21, -6], [20, 6],
            [15, 19], [9, 22], [3, 20], [-4, 22], [-10, 20], [-15, 21]
          ]);
        };
        backHairPath();
    cel(ctx, backHairPath, col, () => {
      ctx.beginPath();
      ctx.rect(hx - R * 2, hy + R * 0.1, R * 4, R * 2);
    }, 2.8, -0.18);
    // strand lines
    ctx.save();
    ctx.strokeStyle = shade(col, -0.35);
    ctx.lineWidth = 1.6 * k;
    ctx.lineCap = "round";
    for (const sx of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(hx + sx * k, hy - 12 * k);
      ctx.quadraticCurveTo(hx + sx * 1.2 * k, hy - 2 * k, hx + sx * 1.3 * k, hy + 7 * k);
      ctx.stroke();
    }
    ctx.restore();
    hairShine(ctx, h, -6, -15, 12, -0.35);
    if (style === "buns") {
      const shapePath8 = () => {
        puff(ctx, hx - R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
      };
      shapePath8();
      cel(ctx, shapePath8, col, undefined, 2.4);
      const shapePath9 = () => {
        puff(ctx, hx + R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
      };
      shapePath9();
      cel(ctx, shapePath9, col, undefined, 2.4);
    }
    if (style === "fade") {
      // faded sides
      ctx.save();
      ell(ctx, hx, hy - 2 * k, R * 1.02, R * 1.02);
      ctx.clip();
      ctx.fillStyle = shade(col, 0.18);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(hx - R * 1.2, hy + 1 * k, R * 2.4, R);
      ctx.restore();
    }
    }
    return;
  }

  // side profile: shift the hair mass opposite to the facing direction
  const shift = profile ? -fx * 2.5 : fx * 1.2;
  const hh: HairCtx = { ...h, hx: hx + shift * k };
  const mirror = fx < -0.1; // author shapes facing right; mirror for left-facing

  switch (style) {
    case "fade":
      hairPath(ctx, hh, [[-20, 2], [-20, -8], [-16, -16], [-10, -19], [-8, -24], [-3, -20], [2, -26], [6, -20], [12, -23], [13, -17], [19, -13], [20, -4], [19, 1], [14, -4], [8, -7], [0, -6], [-9, -5], [-15, -2]], mirror);
      break;
    case "slick":
      hairSmooth(ctx, hh, [[-20, 3], [-21, -7], [-17, -16], [-9, -21], [1, -22], [11, -19], [18, -13], [21, -5], [19, 0], [15, -6], [8, -9], [-2, -9], [-12, -6], [-17, -1]], mirror);
      break;
    case "wavy":
      hairSmooth(ctx, hh, [[-20, 4], [-22, -5], [-19, -13], [-21, -18], [-13, -19], [-10, -24], [-3, -21], [3, -25], [8, -20], [15, -21], [16, -15], [22, -11], [19, -5], [21, 2], [16, 6], [13, -2], [8, -6], [3, -1], [-2, -6], [-9, -3], [-13, 3], [-16, 8]]);
      break;
    case "afro":
      puff(ctx, hh.hx, hy - 7 * k, R * 1.48, R * 1.32, 11);
      break;
    case "buns":
      hairPath(ctx, hh, [[-20, 3], [-20, -8], [-15, -17], [-7, -21], [0, -22], [7, -21], [15, -17], [20, -8], [20, 3], [15, -3], [10, -7], [4, -3], [-2, -8], [-8, -4], [-14, -6]], mirror);
      break;
    case "long":
    case "bob":
    case "ponytail":
    default:
      // chunky layered fringe with side locks framing the face
      hairPath(
        ctx,
        hh,
        [
          [-20, 14], [-22, 0], [-20, -10], [-15, -18], [-7, -22], [2, -23], [11, -20], [18, -15], [21, -6], [21, 12], [17, 15], [16, 2],
          [12, -4], [9, 3], [5, -6], [0, 1], [-5, -7], [-10, -2], [-14, -6], [-16, 3], [-16, 14]
        ],
        mirror
      );
      break;
  }
  const frontHairPath = () => {
    if (profile && style !== "afro") {
      // side view: hair mass sits over the back of the skull, face stays open toward the facing side
      const hp: HairCtx = { ...hh, hx: hx - fx * 1.5 * k };
      const pm = fx < 0;
      if (style === "fade" || style === "slick") {
        hairPath(ctx, hp, [[-20, 3], [-21, -7], [-16, -16], [-8, -21], [1, -22], [9, -19], [15, -14], [17, -9], [11, -11], [4, -9], [-4, -9], [-11, -6], [-16, -1]], pm);
      } else if (style === "wavy") {
        hairSmooth(ctx, hp, [[-21, 6], [-23, -4], [-19, -13], [-21, -18], [-12, -19], [-8, -24], [-1, -21], [6, -24], [11, -19], [17, -16], [18, -10], [12, -11], [6, -8], [-1, -9], [-8, -5], [-13, 1], [-16, 9]], pm);
      } else if (style === "buns") {
        hairPath(ctx, hp, [[-21, 6], [-21, -7], [-15, -17], [-6, -21], [3, -21], [11, -17], [16, -11], [17, -7], [10, -9], [3, -6], [-4, -9], [-10, -5], [-15, 0], [-17, 8]], pm);
      } else {
        // long / bob / ponytail: swept-back crown with a fringe sweeping toward the face and a side lock behind the cheek
        hairPath(ctx, hp, [[-21, 15], [-23, 2], [-21, -9], [-15, -18], [-6, -22], [3, -23], [11, -20], [17, -15], [19, -9], [13, -11], [8, -6], [3, -10], [-2, -5], [-8, -8], [-12, -2], [-14, 6], [-15, 16]], pm);
      }
      return;
    }
    switch (style) {
      case "fade":
        hairPath(ctx, hh, [[-20, 2], [-20, -8], [-16, -16], [-10, -19], [-8, -24], [-3, -20], [2, -26], [6, -20], [12, -23], [13, -17], [19, -13], [20, -4], [19, 1], [14, -4], [8, -7], [0, -6], [-9, -5], [-15, -2]], mirror);
        break;
      case "slick":
        hairSmooth(ctx, hh, [[-20, 3], [-21, -7], [-17, -16], [-9, -21], [1, -22], [11, -19], [18, -13], [21, -5], [19, 0], [15, -6], [8, -9], [-2, -9], [-12, -6], [-17, -1]], mirror);
        break;
      case "wavy":
        hairSmooth(ctx, hh, [[-20, 4], [-22, -5], [-19, -13], [-21, -18], [-13, -19], [-10, -24], [-3, -21], [3, -25], [8, -20], [15, -21], [16, -15], [22, -11], [19, -5], [21, 2], [16, 6], [13, -2], [8, -6], [3, -1], [-2, -6], [-9, -3], [-13, 3], [-16, 8]]);
        break;
      case "afro":
        puff(ctx, hh.hx, hy - 7 * k, R * 1.48, R * 1.32, 11);
        break;
      case "buns":
        hairPath(ctx, hh, [[-20, 3], [-20, -8], [-15, -17], [-7, -21], [0, -22], [7, -21], [15, -17], [20, -8], [20, 3], [15, -3], [10, -7], [4, -3], [-2, -8], [-8, -4], [-14, -6]], mirror);
        break;
      default:
        hairPath(
          ctx,
          hh,
          [
            [-20, 14], [-22, 0], [-20, -10], [-15, -18], [-7, -22], [2, -23], [11, -20], [18, -15], [21, -6], [21, 12], [17, 15], [16, 2],
            [12, -4], [9, 3], [5, -6], [0, 1], [-5, -7], [-10, -2], [-14, -6], [-16, 3], [-16, 14]
          ],
          mirror
        );
    }
  };
  cel(ctx, frontHairPath, col, style === "afro" ? () => {
    ctx.beginPath();
    ctx.ellipse(hh.hx + R * 0.9, hy + R * 0.2, R * 1.3, R * 1.2, 0, 0, Math.PI * 2);
  } : shadowBand, 2.8, -0.2);

  // cel-shaded shine arcs
  const dir = mirror ? -1 : 1;
  if (style === "slick") {
    hairShine(ctx, hh, -4 * dir, -16, 16, -0.15 * dir, 3);
    hairShine(ctx, hh, 8 * dir, -12, 8, 0.35 * dir, 2.4);
  } else if (style === "afro") {
    hairShine(ctx, hh, -8, -17, 12, -0.5, 3.4);
    hairShine(ctx, hh, 4, -20, 7, -0.1, 2.6);
  } else {
    hairShine(ctx, hh, -7 * dir, -15, 13, -0.4 * dir, 3.4);
    hairShine(ctx, hh, 5 * dir, -17, 6, -0.1 * dir, 2.4);
  }

  if (style === "fade") {
    ctx.save();
    ctx.fillStyle = shade(col, 0.2);
    ctx.globalAlpha = 0.5;
    ell(ctx, hx - dir * R * 0.92 + shift * k, hy - 1 * k, R * 0.16, R * 0.3);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- face ----------
function drawFace(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, profile: boolean, skin: string) {
  const k = R / HR;
  const look = profile ? fx * 5.8 : fx * 2.2;
  const cx = hx + look * k;
  const eyeY = hy + 3.2 * k;
  const style = a.faceStyle;
  const lashCol = "#1a1412";
  const browCol = shade(a.hairColor || "#2c221e", -0.22);

  const eyeXs = profile ? [cx + fx * 1.4 * k] : [cx - 6.6 * k, cx + 6.6 * k];

  // Subtle nose bridge & tip shadow
  if (!profile) {
    ctx.fillStyle = shade(skin, -0.16);
    ctx.globalAlpha = 0.45;
    ell(ctx, cx + fx * 0.6 * k, eyeY + 4.8 * k, 1.3 * k, 0.85 * k);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = shade(skin, -0.2);
    ctx.lineWidth = 1.1 * k;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + fx * 4.5 * k, eyeY + 1.2 * k);
    ctx.lineTo(cx + fx * 5.8 * k, eyeY + 4.6 * k);
    ctx.lineTo(cx + fx * 4.2 * k, eyeY + 5.3 * k);
    ctx.stroke();
  }

  if (style === "cool") {
    const lensW = profile ? 10.5 : 10.8;
    const lensH = 6.6;
    if (profile) {
      const shapePath10 = () => {
        rrect(ctx, cx - lensW * 0.4 * k + fx * 1 * k, eyeY - 3.2 * k, lensW * k, lensH * k, 2.4 * k);
      };
      shapePath10();
      cel(ctx, shapePath10, "#14161f", undefined, 1.2);
      strokeLine(ctx, "#2b2f3d", 1.5 * k, [[cx - fx * 4.8 * k, eyeY - 1.5 * k], [hx - fx * R * 0.9, eyeY - 2.2 * k]]);
    } else {
      strokeLine(ctx, "#2b2f3d", 1.4 * k, [[cx - 1.8 * k, eyeY - 1.2 * k], [cx + 1.8 * k, eyeY - 1.2 * k]]);
      for (const ex of [cx - 6.8 * k, cx + 6.8 * k]) {
        const shapePath11 = () => {
          rrect(ctx, ex - (lensW / 2) * k, eyeY - 3.2 * k, lensW * k, lensH * k, 2.4 * k);
        };
        shapePath11();
        cel(ctx, shapePath11, "#14161f", () => {
          ctx.beginPath();
          ctx.rect(ex - 6 * k, eyeY + 0.5 * k, 12 * k, 4 * k);
        }, 1.2, 0.18);
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1.3 * k;
        ctx.beginPath();
        ctx.moveTo(ex - 3.2 * k, eyeY - 1.8 * k);
        ctx.lineTo(ex - 0.8 * k, eyeY + 1.8 * k);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else {
    for (const ex of eyeXs) {
      const rx = (style === "expressive" ? 3.2 : 2.9) * k * (profile ? 0.85 : 1);
      const ry = (style === "fierce" ? 2.1 : style === "expressive" ? 2.7 : 2.4) * k;
      if (style === "dreamy") {
        ctx.strokeStyle = lashCol;
        ctx.lineWidth = 1.7 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.6 * k, 3.0 * k, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        continue;
      }
      ell(ctx, ex, eyeY, rx * 1.08, ry * 0.92);
      ctx.fillStyle = "#f2efe9";
      ctx.fill();
      const irisR = Math.min(rx * 0.78, ry * 0.92);
      ell(ctx, ex + fx * 0.35 * k, eyeY + 0.1 * k, irisR, irisR * 1.04);
      ctx.fillStyle = "#3a2a22";
      ctx.fill();
      ell(ctx, ex + fx * 0.35 * k, eyeY + 0.1 * k, irisR * 0.56, irisR * 0.6);
      ctx.fillStyle = "#110d0b";
      ctx.fill();
      ctx.strokeStyle = lashCol;
      ctx.lineWidth = 1.65 * k;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - rx * 1.12, eyeY + 0.2 * k);
      ctx.quadraticCurveTo(ex, eyeY - ry * 1.25, ex + rx * 1.12, eyeY + 0.15 * k);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ell(ctx, ex - irisR * 0.28, eyeY - irisR * 0.32, 0.75 * k, 0.75 * k);
      ctx.fill();
    }
    for (const ex of eyeXs) {
      const by = eyeY - 5.2 * k;
      const left = ex < cx - 0.5 || (profile && fx < 0);
      ctx.strokeStyle = browCol;
      ctx.lineWidth = 1.55 * k;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (style === "fierce") {
        const inner = left ? 1 : -1;
        ctx.moveTo(ex - 3.4 * k, by + (inner < 0 ? 1.1 : -0.8) * k);
        ctx.lineTo(ex + 3.4 * k, by + (inner < 0 ? -0.8 : 1.1) * k);
      } else if (style === "classic") {
        ctx.moveTo(ex - 3.2 * k, by + 0.2 * k);
        ctx.quadraticCurveTo(ex, by - 0.7 * k, ex + 3.2 * k, by + 0.2 * k);
      } else {
        ctx.moveTo(ex - 3.3 * k, by + 0.5 * k);
        ctx.quadraticCurveTo(ex, by - 1.1 * k, ex + 3.3 * k, by + 0.3 * k);
      }
      ctx.stroke();
    }
  }

  const blushXs = profile ? [cx + fx * 3.5 * k] : [cx - 9.2 * k, cx + 9.2 * k];
  for (const bx of blushXs) {
    const bg = ctx.createRadialGradient(bx, eyeY + 4.4 * k, 0.5 * k, bx, eyeY + 4.4 * k, 3.6 * k);
    bg.addColorStop(0, "rgba(210,108,105,0.22)");
    bg.addColorStop(1, "rgba(210,108,105,0)");
    ctx.fillStyle = bg;
    ell(ctx, bx, eyeY + 4.4 * k, 3.6 * k, 2.2 * k);
    ctx.fill();
  }

  const mx = cx + (profile ? fx * 1.4 * k : 0);
  const my = eyeY + 8.6 * k;
  const lipCol = shade(skin, -0.34);
  ctx.lineWidth = 1.45 * k;
  ctx.strokeStyle = lipCol;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (style === "expressive" || style === "friendly") {
    ctx.beginPath();
    ctx.moveTo(mx - 3.2 * k, my - 0.3 * k);
    ctx.quadraticCurveTo(mx, my + 2.2 * k, mx + 3.2 * k, my - 0.3 * k);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 0.8 * k;
    ctx.beginPath();
    ctx.moveTo(mx - 1.4 * k, my + 1.6 * k);
    ctx.lineTo(mx + 1.4 * k, my + 1.6 * k);
    ctx.stroke();
  } else if (style === "fierce") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.6 * k, my + 0.4 * k);
    ctx.quadraticCurveTo(mx + 0.4 * k, my + 0.2 * k, mx + 3.0 * k, my - 0.8 * k);
    ctx.stroke();
  } else if (style === "cool") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.4 * k, my + 0.2 * k);
    ctx.quadraticCurveTo(mx, my + 0.8 * k, mx + 2.6 * k, my - 0.4 * k);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mx - 2.6 * k, my);
    ctx.quadraticCurveTo(mx, my + 1.4 * k, mx + 2.6 * k, my);
    ctx.stroke();
  }
}

type Outfit =
  | "hoodie"
  | "bomber"
  | "linen"
  | "tech"
  | "blazer"
  | "cropped"
  | "dress"
  | "satin"
  | "moto"
  | "glam";

function outfitOf(id: string): Outfit {
  if (id.includes("hoodie")) return "hoodie";
  if (id.includes("bomber")) return "bomber";
  if (id.includes("linen")) return "linen";
  if (id.includes("tech")) return "tech";
  if (id.includes("blazer")) return "blazer";
  if (id.includes("cropped")) return "cropped";
  if (id.includes("sunset-dress")) return "dress";
  if (id.includes("riviera")) return "satin";
  if (id.includes("leather")) return "moto";
  if (id.includes("cyber")) return "glam";
  return "hoodie";
}

// ---------- main ----------
export function drawChibiCharacter(ctx: Ctx, ch: RenderCharacter, scale = 1) {
  const a = ch.avatar;
  const c = gridToWorld(ch.x, ch.y);
  const [fx, fy] = FACING_VEC[ch.facing] ?? FACING_VEC.S;
  const back = fy < -0.3;
  const profile = Math.abs(fx) > 0.9;
  const body = BODY[a.bodySize] ?? BODY.athletic;
  const cloth = CLOTHING_BY_ID.get(a.clothingId) ?? CLOTHING_CATALOG[0];
  const outfit = outfitOf(a.clothingId);
  const skin = a.skinTone || "#f3c6a5";
  const t = ch.walkPhase;

  const action = ch.moving ? "idle" : (ch.action ?? "idle");
  const actT = ch.actionTime ?? t;
  const beat = ch.beatPulse ?? 0;
  const isDancing = action === "dance";
  const isSitting = action === "sit";
  const isWaving = action === "wave";
  const isHopping = action === "hop";

  // bouncy walk bob + action motion (dance, sit, wave, hop)
  const step = Math.sin(t);
  const bounce = ch.moving ? Math.abs(Math.sin(t)) : 0;
  const breath = ch.moving ? 0 : Math.sin(t * 0.5);
  const dancePhase = actT * 6.5;
  const danceBounce = isDancing ? Math.abs(Math.sin(dancePhase)) * 3.8 + beat * 4.5 : 0;
  const hopWave = isHopping ? Math.abs(Math.sin(actT * 6.2)) : 0;
  const hopLift = isHopping ? Math.pow(hopWave, 0.72) * 19 : 0;
  const sitDrop = isSitting ? 8.5 : 0;

  const bob = ch.moving
    ? bounce * 3.2
    : isHopping
    ? hopLift
    : isDancing
    ? danceBounce
    : isSitting
    ? (breath + 1) * 0.25
    : (breath + 1) * 0.5 * 0.9;

  const squashX = ch.moving
    ? 1 + (1 - bounce) * 0.035
    : isHopping
    ? 1 + (1 - hopWave) * 0.11 - hopWave * 0.06
    : isDancing
    ? 1 + Math.cos(dancePhase * 2) * 0.045
    : 1 + breath * 0.012;
  const squashY = ch.moving
    ? 1 - (1 - bounce) * 0.045
    : isHopping
    ? 1 - (1 - hopWave) * 0.11 + hopWave * 0.07
    : isDancing
    ? 1 - Math.cos(dancePhase * 2) * 0.045
    : 1 + breath * 0.018;
  const swing = ch.moving ? step : isDancing ? Math.sin(dancePhase) * 0.8 : 0;
  const sway = ch.moving
    ? Math.sin(t - 0.8) * 1.6
    : isDancing
    ? Math.sin(dancePhase) * 3.2
    : isWaving
    ? Math.sin(actT * 9) * 1.4
    : Math.sin(t * 0.5 - 0.6) * 0.5;

  ctx.save();
  ctx.translate(c.x, c.y + 4);
  ctx.scale(scale, scale);

  // grounded multi-layer soft ambient-occlusion shadow beneath feet
  const shadowScale = isHopping ? Math.max(0.5, 1 - hopLift / 40) : ch.moving ? 1 - bounce * 0.08 : 1;
  ctx.save();
  const sg = ctx.createRadialGradient(0, 1, 2, 0, 1, 22 * body.w * shadowScale);
  sg.addColorStop(0, "rgba(6,8,14,0.48)");
  sg.addColorStop(0.55, "rgba(6,8,14,0.22)");
  sg.addColorStop(1, "rgba(6,8,14,0)");
  ctx.fillStyle = sg;
  ctx.save();
  ctx.scale(1, 0.38);
  ctx.beginPath();
  ctx.arc(0, 2.5, 22 * body.w * shadowScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  if (ch.isPlayer) {
    ctx.strokeStyle = "rgba(56,189,248,0.9)";
    ctx.lineWidth = 2.2;
    ell(ctx, 0, 0, 21 * body.w, 8);
    ctx.stroke();
  }

  ctx.translate(isDancing ? Math.sin(dancePhase) * 2.8 : 0, -bob + sitDrop);
  ctx.scale(squashX, squashY);
  // lean into movement, groove when dancing, gentle tilt when waving
  if (ch.moving) ctx.rotate(fx * 0.035);
  else if (isDancing) ctx.rotate(Math.sin(dancePhase) * 0.09);
  else if (isWaving) ctx.rotate(-0.04 + Math.sin(actT * 4.5) * 0.025);

  const bw = body.w;
  const torsoHalf = 10.6 * bw;
  const hipHalf = 10.0 * body.hip;
  const shoulderY = -42;
  const hemY = -23;
  const legColor = cloth.bottomColor;
  const top = cloth.topColor;
  const accent = cloth.accentColor;
  const isDress = outfit === "dress" || outfit === "satin";
  const longCoat = outfit === "tech";

  const R = 13.5;
  const hx = fx * (profile ? 1.8 : 0.85);
  const hy = -57;
  const hair: HairCtx = { hx, hy, R, color: a.hairColor, back, profile, fx, sway };

  // ---- back hair ----
  if (!(back && (a.hairStyle === "ponytail"))) drawHairBack(ctx, hair, a.hairStyle);
  if (back && a.hairStyle === "ponytail") {
    // ponytail hangs down the back
    const sw = sway;
    const shapePath12 = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 5, hy - 14);
      ctx.bezierCurveTo(hx - 12, hy - 4, hx - 9 + sw, hy + 18, hx - 3 + sw * 1.5, hy + 30);
      ctx.quadraticCurveTo(hx + sw, hy + 24, hx + 4 + sw * 1.5, hy + 30);
      ctx.bezierCurveTo(hx + 9 + sw, hy + 16, hx + 12, hy - 4, hx + 5, hy - 14);
      ctx.closePath();
    };
    shapePath12();
    cel(ctx, shapePath12, shade(a.hairColor, -0.1), () => {
      ctx.beginPath();
      ctx.rect(hx + 2, hy - 20, 20, 60);
    }, 2.6);
  }

  // hood behind head for hoodies
  if (outfit === "hoodie") {
    const shapePath13 = () => {
      ell(ctx, fx * 0.5 - (back ? 0 : fx * 1.5), shoulderY - 1, torsoHalf * 0.95, 7.5);
    };
    shapePath13();
    cel(ctx, shapePath13, shade(top, -0.18), undefined, 2.4);
  }
  // coat collar behind
  if (longCoat) {
    const shapePath14 = () => {
      poly(ctx, [[-torsoHalf - 1, shoulderY - 4], [torsoHalf + 1, shoulderY - 4], [torsoHalf + 3, shoulderY + 4], [-torsoHalf - 3, shoulderY + 4]]);
    };
    shapePath14();
    cel(ctx, shapePath14, shade(top, 0.12), undefined, 2.4);
  }

  // ---- legs & shoes ----
  const legSpread = 4.5 * body.hip;
  const legW = 5.5;
  const shoeCol = outfit === "blazer" || outfit === "satin" ? "#3b2418" : outfit === "dress" ? accent : "#f8f4ea";
  for (const side of [-1, 1] as const) {
    const fwd = side * swing; // -1..1
    const lift = ch.moving ? Math.max(0, fwd) * 3.2 : isDancing ? Math.max(0, fwd) * 2.4 : isSitting ? 4.5 : 0;
    const lx = side * (isSitting ? legSpread * 1.18 : legSpread) + (profile ? fx * fwd * 3.2 : fwd * 0.8) + (isSitting ? fx * 3.2 : 0);
    const legTop = hemY - 2;
    const legBot = (isSitting ? -11.5 : -5.5) - lift;
    if (isDress) {
      // bare legs
      const shapePath15 = () => {
        rrect(ctx, lx - legW / 2 + 0.6, legTop, legW - 1.2, legBot - legTop + 2, 3);
      };
      shapePath15();
      cel(ctx, shapePath15, skin, () => {
        ctx.beginPath();
        ctx.rect(lx + 1, legTop - 2, legW, 30);
      }, 2.3, -0.14);
    } else {
      const shapePath16 = () => {
        rrect(ctx, lx - legW / 2, legTop, legW, legBot - legTop + 2, 3);
      };
      shapePath16();
      cel(ctx, shapePath16, legColor, () => {
        ctx.beginPath();
        ctx.rect(lx + 1, legTop - 2, legW, 30);
      }, 2.3);
    }
    // chunky shoe
    const toe = profile ? fx * 2.2 : fx * 1.0;
    const sy = (isSitting ? -11.5 : -6.2) - lift;
    const shapePath17 = () => {
      ctx.beginPath();
      ctx.moveTo(lx - legW / 2 - 0.6 + Math.min(0, toe), sy + 1.2);
      ctx.quadraticCurveTo(lx - legW / 2 - 0.9 + Math.min(0, toe) * 1.2, sy + 6.2, lx + toe * 0.45, sy + 6.6);
      ctx.quadraticCurveTo(lx + legW / 2 + 1.1 + Math.max(0, toe) * 1.2, sy + 6.4, lx + legW / 2 + 0.6 + Math.max(0, toe), sy + 1.5);
      ctx.quadraticCurveTo(lx + legW / 2, sy - 0.8, lx, sy - 0.8);
      ctx.quadraticCurveTo(lx - legW / 2, sy - 0.8, lx - legW / 2 - 0.6 + Math.min(0, toe), sy + 1.2);
      ctx.closePath();
    };
    shapePath17();
    cel(ctx, shapePath17, shoeCol, () => {
      ctx.beginPath();
      ctx.rect(lx - 12, sy + 5.4, 24, 5);
    }, 2.3, -0.16);
    // sole line
    if (outfit !== "blazer" && outfit !== "satin") {
      strokeLine(ctx, accent === shoeCol ? INK : shade(accent, -0.1), 1.4, [[lx - legW / 2 + 0.5, sy + 2.2], [lx + legW / 2 + 0.2, sy + 2.2]]);
    }
  }

  // ---- dress skirt / torso ----
  if (isDress) {
    const flare = outfit === "dress" ? 7 : 4;
    const shapePath18 = () => {
      ctx.beginPath();
      ctx.moveTo(-torsoHalf * 0.8, shoulderY + 1);
      ctx.lineTo(torsoHalf * 0.8, shoulderY + 1);
      ctx.lineTo(hipHalf + flare * 0.7, -14);
      ctx.quadraticCurveTo(hipHalf * 0.5, -12, 0, -13);
      ctx.quadraticCurveTo(-hipHalf * 0.5, -12, -hipHalf - flare * 0.7, -14);
      ctx.closePath();
    };
    shapePath18();
    cel(ctx, shapePath18, top, () => {
      ctx.beginPath();
      ctx.moveTo(torsoHalf * 0.35, shoulderY - 2);
      ctx.lineTo(hipHalf + flare + 2, shoulderY - 2);
      ctx.lineTo(hipHalf + flare + 2, -4);
      ctx.lineTo(torsoHalf * 0.1, -4);
      ctx.quadraticCurveTo(torsoHalf * 0.55, -18, torsoHalf * 0.35, shoulderY - 2);
      ctx.closePath();
    }, 2.6);
    // waist sash
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-torsoHalf * 0.8, shoulderY + 1);
    ctx.lineTo(torsoHalf * 0.8, shoulderY + 1);
    ctx.lineTo(hipHalf + flare * 0.7, -14);
    ctx.quadraticCurveTo(0, -11.5, -hipHalf - flare * 0.7, -14);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = accent;
    ctx.fillRect(-30, -29, 60, 2.8);
    if (outfit === "satin") {
      ctx.fillStyle = shade(top, 0.35);
      ctx.fillRect(-30, shoulderY + 3, 60, 2);
    }
    ctx.restore();
    strokeLine(ctx, shade(accent, -0.25), 0.9, [[-torsoHalf * 0.92, -29], [torsoHalf * 0.92, -29]]);
  } else {
    const bottom = longCoat ? -16 : outfit === "cropped" ? -29 : hemY;
    const flareB = longCoat ? 2.5 : 0;
    const shapePath19 = () => {
      ctx.beginPath();
      ctx.moveTo(-torsoHalf + 1.5, shoulderY);
      ctx.quadraticCurveTo(0, shoulderY - 2.5, torsoHalf - 1.5, shoulderY);
      ctx.lineTo(torsoHalf + 0.5 + flareB, bottom - 3);
      ctx.quadraticCurveTo(torsoHalf + 0.5 + flareB, bottom, torsoHalf - 3 + flareB, bottom);
      ctx.lineTo(-torsoHalf + 3 - flareB, bottom);
      ctx.quadraticCurveTo(-torsoHalf - 0.5 - flareB, bottom, -torsoHalf - 0.5 - flareB, bottom - 3);
      ctx.closePath();
    };
    shapePath19();
    cel(ctx, shapePath19, top, () => {
      ctx.beginPath();
      ctx.moveTo(torsoHalf * 0.45, shoulderY - 4);
      ctx.lineTo(torsoHalf + 6, shoulderY - 4);
      ctx.lineTo(torsoHalf + 6, bottom + 4);
      ctx.lineTo(torsoHalf * 0.2, bottom + 4);
      ctx.quadraticCurveTo(torsoHalf * 0.7, (shoulderY + bottom) / 2, torsoHalf * 0.45, shoulderY - 4);
      ctx.closePath();
    }, 2.6);

    if (outfit === "cropped") {
      // bare midriff + joggers waist
      ctx.fillStyle = skin;
      ctx.fillRect(-torsoHalf * 0.82, bottom - 0.5, torsoHalf * 1.64, 3.5);
      const shapePath20 = () => {
        rrect(ctx, -hipHalf, bottom + 2.5, hipHalf * 2, hemY - bottom - 1, 2.5);
      };
      shapePath20();
      cel(ctx, shapePath20, legColor, () => {
        ctx.beginPath();
        ctx.rect(hipHalf * 0.35, bottom, hipHalf * 2, 20);
      }, 2.3);
      strokeLine(ctx, accent, 1.6, [[-1.5 + fx, bottom + 3.5], [-2.5 + fx, bottom + 7]]);
      strokeLine(ctx, accent, 1.6, [[1.5 + fx, bottom + 3.5], [2.5 + fx, bottom + 7]]);
    }

    if (!back) {
      const f = fx * 1.2;
      switch (outfit) {
        case "hoodie": {
          // kangaroo pocket
          ctx.beginPath();
          ctx.moveTo(-torsoHalf * 0.55, hemY - 8);
          ctx.lineTo(torsoHalf * 0.55, hemY - 8);
          ctx.lineTo(torsoHalf * 0.45, hemY - 1.5);
          ctx.lineTo(-torsoHalf * 0.45, hemY - 1.5);
          ctx.closePath();
          ctx.fillStyle = shade(top, -0.14);
          ctx.fill();
          strokeLine(ctx, INK, 1.6, [[-torsoHalf * 0.55, hemY - 8], [-torsoHalf * 0.45, hemY - 1.5]]);
          strokeLine(ctx, INK, 1.6, [[torsoHalf * 0.55, hemY - 8], [torsoHalf * 0.45, hemY - 1.5]]);
          // drawstrings
          strokeLine(ctx, accent, 1.8, [[-2.2 + f, shoulderY + 3], [-2.8 + f, shoulderY + 10]]);
          strokeLine(ctx, accent, 1.8, [[2.2 + f, shoulderY + 3], [1.8 + f, shoulderY + 10]]);
          break;
        }
        case "bomber": {
          strokeLine(ctx, shade(accent, -0.05), 2, [[f, shoulderY + 1], [f, hemY - 1]]);
          ctx.fillStyle = accent;
          ctx.fillRect(f - 1.2, shoulderY + 3, 2.4, 2.4);
          // ribbed hem & gold stripe
          ctx.save();
          ctx.fillStyle = shade(top, -0.3);
          ctx.fillRect(-torsoHalf - 1, hemY - 3.5, torsoHalf * 2 + 2, 3.5);
          ctx.fillStyle = accent;
          ctx.fillRect(-torsoHalf - 1, hemY - 5.5, torsoHalf * 2 + 2, 1.8);
          ctx.restore();
          strokeLine(ctx, INK, 1.6, [[-torsoHalf, hemY - 3.5], [torsoHalf, hemY - 3.5]]);
          // chest patch
          rrect(ctx, -torsoHalf * 0.75 + f, shoulderY + 4, 5, 3.6, 1);
          ctx.fillStyle = accent;
          ctx.fill();
          break;
        }
        case "linen": {
          // open collar with undershirt
          const shapePath21 = () => {
            poly(ctx, [[-4.5 + f, shoulderY - 0.5], [4.5 + f, shoulderY - 0.5], [f, shoulderY + 7]]);
          };
          shapePath21();
          cel(ctx, shapePath21, skin, undefined, 1.8);
          strokeLine(ctx, shade(top, -0.3), 1.6, [[f, shoulderY + 7], [f, hemY - 1]]);
          for (const by of [shoulderY + 10, shoulderY + 14]) {
            ell(ctx, f + 2.2, by, 1.1, 1.1);
            ctx.fillStyle = accent;
            ctx.fill();
          }
          // floral accent
          ctx.fillStyle = accent;
          ell(ctx, torsoHalf * 0.55, shoulderY + 6, 2.2, 2.2);
          ctx.fill();
          break;
        }
        case "tech": {
          strokeLine(ctx, accent, 1.8, [[f + 2, shoulderY + 1], [f - 1, bottom - 1]]);
          strokeLine(ctx, shade(top, 0.25), 1.4, [[-torsoHalf + 3, shoulderY + 8], [-torsoHalf + 3, bottom - 4]]);
          rrect(ctx, torsoHalf * 0.25 + f, -28, 5.5, 4, 1);
          ctx.fillStyle = shade(top, 0.18);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          break;
        }
        case "blazer": {
          // shirt
          poly(ctx, [[-4.5 + f, shoulderY - 0.5], [4.5 + f, shoulderY - 0.5], [1.5 + f, shoulderY + 12], [-1.5 + f, shoulderY + 12]]);
          ctx.fillStyle = "#1e3a5f";
          ctx.fill();
          // lapels
          const shapePath22 = () => {
            poly(ctx, [[-6 + f, shoulderY - 0.5], [-1 + f, shoulderY + 1], [-2.5 + f, shoulderY + 12], [-7.5 + f, shoulderY + 6]]);
          };
          shapePath22();
          cel(ctx, shapePath22, shade(top, -0.1), undefined, 1.8);
          const shapePath23 = () => {
            poly(ctx, [[6 + f, shoulderY - 0.5], [1 + f, shoulderY + 1], [2.5 + f, shoulderY + 12], [7.5 + f, shoulderY + 6]]);
          };
          shapePath23();
          cel(ctx, shapePath23, shade(top, -0.1), undefined, 1.8);
          // tie / pocket square
          const shapePath24 = () => {
            poly(ctx, [[-1.4 + f, shoulderY + 1], [1.4 + f, shoulderY + 1], [2 + f, shoulderY + 8], [f, shoulderY + 10], [-2 + f, shoulderY + 8]]);
          };
          shapePath24();
          cel(ctx, shapePath24, accent, undefined, 1.4);
          for (const by of [shoulderY + 14, hemY - 4]) {
            ell(ctx, f, by, 1.2, 1.2);
            ctx.fillStyle = INK;
            ctx.fill();
          }
          break;
        }
        case "moto": {
          // asymmetric zip
          strokeLine(ctx, shade(accent, -0.1), 2, [[-torsoHalf * 0.4 + f, shoulderY + 1], [torsoHalf * 0.25 + f, hemY - 1]]);
          const shapePath25 = () => {
            poly(ctx, [[-torsoHalf + 0.5, shoulderY], [-2 + f, shoulderY + 1], [-torsoHalf * 0.45 + f, shoulderY + 7], [-torsoHalf + 0.5, shoulderY + 5]]);
          };
          shapePath25();
          cel(ctx, shapePath25, shade(top, 0.15), undefined, 1.6);
          strokeLine(ctx, accent, 1.6, [[torsoHalf - 3, hemY - 5], [torsoHalf - 3, hemY - 1]]);
          break;
        }
        case "glam": {
          // stage fit: accent diagonal sash + glowing trim
          ctx.save();
          ctx.beginPath();
          ctx.rect(-torsoHalf - 2, shoulderY - 2, torsoHalf * 2 + 4, hemY - shoulderY + 3);
          ctx.clip();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(-torsoHalf - 2, shoulderY + 3);
          ctx.lineTo(torsoHalf + 2, hemY - 6);
          ctx.lineTo(torsoHalf + 2, hemY - 2.5);
          ctx.lineTo(-torsoHalf - 2, shoulderY + 6.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          strokeLine(ctx, shade(top, 0.3), 1.5, [[-torsoHalf + 2, hemY - 3], [torsoHalf - 2, hemY - 3]]);
          break;
        }
        default:
          break;
      }
    } else {
      // back details
      if (outfit === "hoodie") {
        strokeLine(ctx, shade(top, -0.25), 1.6, [[-torsoHalf * 0.6, shoulderY + 5], [torsoHalf * 0.6, shoulderY + 5]]);
      } else if (outfit === "tech") {
        strokeLine(ctx, accent, 1.8, [[0, shoulderY + 2], [0, bottom - 2]]);
      } else if (outfit === "bomber" || outfit === "moto") {
        strokeLine(ctx, shade(top, -0.3), 1.5, [[-torsoHalf + 2, hemY - 4], [torsoHalf - 2, hemY - 4]]);
      }
    }
    if (isDress) void 0;
  }

  // ---- arms (stubby) ----
  const sleeveShort = outfit === "linen" || outfit === "cropped" || isDress;
  const armSwing = swing * 3.2;
  const armW = 4.6;
  const armLen = sleeveShort ? 9.5 : 15.5;
  const drawArm = (side: -1 | 1) => {
    const ax = side * (torsoHalf + armW * 0.42);
    const ay = shoulderY + 1.5 + side * armSwing * 0.5;
    let tilt = side * 0.18 + side * armSwing * 0.03;
    if (isWaving && side === 1) {
      // Friendly raised waving arm!
      tilt = -2.45 + Math.sin(actT * 10.5) * 0.42;
    } else if (isDancing) {
      // Alternating rhythmic party groove arms
      const groove = Math.sin(dancePhase + (side > 0 ? 0 : Math.PI));
      tilt = side * (0.45 - groove * 1.55);
    } else if (isHopping) {
      // Joyful lifted arms on hop
      tilt = side * (0.25 + hopWave * 1.35);
    } else if (isSitting) {
      tilt = side * 0.12;
    }
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(tilt);
    const shapePath26 = () => {
      rrect(ctx, -armW / 2, 0, armW, armLen, armW / 2);
    };
    shapePath26();
    cel(ctx, shapePath26, isDress ? top : top, () => {
      ctx.beginPath();
      ctx.rect(side > 0 ? 0.6 : -armW, -2, armW, armLen + 4);
    }, 2.3);
    if (outfit === "bomber" || outfit === "moto") {
      ctx.fillStyle = shade(top, -0.3);
      ctx.fillRect(-armW / 2 + 0.8, armLen - 3, armW - 1.6, 2);
    }
    // hand
    const handY = armLen + (sleeveShort ? 3.2 : 2.4);
    const shapePath27 = () => {
      ell(ctx, 0, handY, 2.6, 2.7);
    };
    shapePath27();
    cel(ctx, shapePath27, skin, () => {
      ctx.beginPath();
      ctx.rect(0.8, handY - 5, 5, 10);
    }, 2.1, -0.14);
    ctx.restore();
  };
  if (profile) {
    // far arm first
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(-fx * 2, 0);
    drawArm(fx > 0 ? -1 : 1);
    ctx.restore();
  } else {
    drawArm(-1);
    drawArm(1);
  }

  // ---- scarf (cozy reference detail) on jackets / glam ----
  const scarf = outfit === "bomber" || outfit === "moto" || outfit === "glam" || outfit === "tech";
  const scarfCol = accent;

  // ---- neck & head ----
  rrect(ctx, -3.0, shoulderY - 6.5, 6, 8.5, 2.2);
  ctx.fillStyle = shade(skin, -0.12);
  ctx.fill();

  // ears
  if (!profile) {
    for (const s of [-1, 1]) {
      const shapePath28 = () => {
        ell(ctx, hx + s * R * 0.92, hy + 2.5, 2.2, 3.0);
      };
      shapePath28();
      cel(ctx, shapePath28, skin, undefined, 2.2, -0.1);
    }
  } else {
    const shapePath29 = () => {
      ell(ctx, hx - fx * R * 0.25, hy + 2.5, 2.2, 3.0);
    };
    shapePath29();
    cel(ctx, shapePath29, shade(skin, -0.06), undefined, 2.2);
  }

  // head: big rounded chibi skull, slightly wider than tall, soft cheeks
  const hrx = R * (profile ? 0.9 : 0.94);
  const hry = R * 1.05;
  const shapePath30 = () => {
    ctx.beginPath();
    ctx.moveTo(hx - hrx, hy - 1);
    ctx.bezierCurveTo(hx - hrx, hy - hry * 1.25, hx + hrx, hy - hry * 1.25, hx + hrx, hy - 1);
    ctx.bezierCurveTo(hx + hrx * 1.0, hy + hry * 0.75, hx + hrx * 0.6, hy + hry * 1.05, hx, hy + hry * 1.05);
    ctx.bezierCurveTo(hx - hrx * 0.6, hy + hry * 1.05, hx - hrx * 1.0, hy + hry * 0.75, hx - hrx, hy - 1);
    ctx.closePath();
  };
  shapePath30();
  cel(ctx, shapePath30, skin, () => {
    ctx.beginPath();
    ctx.ellipse(hx + hrx * 0.85, hy + hry * 0.75, hrx * 0.8, hry * 0.85, 0, 0, Math.PI * 2);
  }, 2.8, -0.13);

  if (!back) drawFace(ctx, a, hx, hy, R, fx, profile, skin);

  // ---- top hair ----
  drawHairTop(ctx, hair, a.hairStyle);
  if (a.hairStyle === "buns" && !back) {
    const shapePath31 = () => {
      puff(ctx, hx - R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
    };
    shapePath31();
    cel(ctx, shapePath31, a.hairColor, undefined, 2.4);
    const shapePath32 = () => {
      puff(ctx, hx + R * 0.92, hy - R * 0.95, R * 0.5, R * 0.48, 7);
    };
    shapePath32();
    cel(ctx, shapePath32, a.hairColor, undefined, 2.4);
  }

  // near arm for profile overlaps body; redraw front arm after head? keep simple
  if (profile) {
    ctx.save();
    ctx.translate(fx * 1.5, 0);
    drawArm(fx > 0 ? 1 : -1);
    ctx.restore();
  }

  if (scarf) {
    // chunky scarf wrapped around the neck with a dangling tail
    const syy = shoulderY - 1;
    const shapePath33 = () => {
      rrect(ctx, -torsoHalf * 0.72 + fx * 0.8, syy - 3.5, torsoHalf * 1.44, 7, 3.4);
    };
    shapePath33();
    cel(ctx, shapePath33, scarfCol, () => {
      ctx.beginPath();
      ctx.rect(-30, syy + 0.8, 60, 6);
    }, 2.4, -0.2);
    if (!back) {
      const tx = torsoHalf * 0.35 + fx * 1.5;
      const shapePath34 = () => {
        ctx.beginPath();
        ctx.moveTo(tx - 3, syy + 1);
        ctx.lineTo(tx + 3.2, syy + 1);
        ctx.lineTo(tx + 4 + sway * 0.6, syy + 12);
        ctx.lineTo(tx + 0.5 + sway * 0.6, syy + 10.5);
        ctx.lineTo(tx - 2.5 + sway * 0.6, syy + 12.5);
        ctx.closePath();
      };
      shapePath34();
      cel(ctx, shapePath34, scarfCol, () => {
        ctx.beginPath();
        ctx.rect(tx + 1, syy, 8, 16);
      }, 2.2, -0.2);
    } else {
      strokeLine(ctx, INK, 1.6, [[-2, syy - 3], [-2, syy + 3]]);
    }
  }

  ctx.restore(); // body transform

  // sleek glassmorphic name tag
  ctx.save();
  ctx.font = (ch.isPlayer ? "700 " : "600 ") + "10.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const name = a.displayName;
  let ny = c.y - 84 * scale;
  if (name) {
    const tw = ctx.measureText(name).width;
    rrTag(ctx, c.x - tw / 2 - 7, ny - 8, tw + 14, 15.5, 7.5);
    ctx.fillStyle = ch.isPlayer ? "rgba(14,116,184,0.88)" : "rgba(15,23,42,0.78)";
    ctx.fill();
    ctx.strokeStyle = ch.isPlayer ? "rgba(125,211,252,0.55)" : "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, c.x, ny);
  } else {
    ny = c.y - 78 * scale;
  }
  ctx.restore();

  const topAnchor = c.y - (84 + bob - sitDrop) * scale;
  if (ch.bubble) {
    drawChibiBubble(ctx, c.x, Math.min(ny, topAnchor) - 14, ch.bubble, ch.isPlayer);
  }
  if (ch.emote) {
    const emoteY = ch.bubble ? Math.min(ny, topAnchor) - 56 : Math.min(ny, topAnchor) - 18;
    drawFloatingEmote(ctx, c.x, emoteY, ch.emote.id, ch.emote.age);
  }
  if (ch.voteBadge) {
    const vx = c.x + (ch.emote ? 28 : 22);
    const vy = Math.min(ny, topAnchor) - 16;
    drawVoteBadge(ctx, vx, vy, ch.voteBadge.kind, ch.voteBadge.age);
  }
}

function rrTag(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  rrect(ctx, x, y, w, h, r);
}

/** Cozy rounded white speech bubble with dark-brown outline (reference style). */
export function drawChibiBubble(ctx: Ctx, x: number, bottomY: number, text: string, mine: boolean) {
  ctx.save();
  ctx.font = "700 12.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const maxW = 180;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const tt = cur ? cur + " " + w : w;
    if (ctx.measureText(tt).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tt;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 4);
  const iconW = 18;
  const w = Math.min(maxW, Math.max(...shown.map((l) => ctx.measureText(l).width))) + 22 + iconW;
  const h = shown.length * 16 + 14;
  const top = bottomY - h - 8;
  const r = Math.min(14, h / 2);
  const left = x - w / 2;
  const right = x + w / 2;
  const bot = top + h;

  // single path: rounded rect + tail, so the outline is continuous
  ctx.beginPath();
  ctx.moveTo(left + r, top);
  ctx.lineTo(right - r, top);
  ctx.quadraticCurveTo(right, top, right, top + r);
  ctx.lineTo(right, bot - r);
  ctx.quadraticCurveTo(right, bot, right - r, bot);
  ctx.lineTo(x + 6, bot);
  ctx.lineTo(x - 1, bot + 8);
  ctx.lineTo(x - 6, bot);
  ctx.lineTo(left + r, bot);
  ctx.quadraticCurveTo(left, bot, left, bot - r);
  ctx.lineTo(left, top + r);
  ctx.quadraticCurveTo(left, top, left + r, top);
  ctx.closePath();
  ctx.save();
  ctx.shadowColor = "rgba(38,23,20,0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = mine ? "#fff8ec" : "#fffdf8";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.stroke();

  // little heart / chat icon like the guild reference
  const ix = left + 8 + iconW / 2 - 3;
  const iy = top + h / 2;
  ctx.fillStyle = mine ? "#f59e0b" : "#ef4444";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ix, iy + 4.5);
  ctx.bezierCurveTo(ix - 7, iy - 0.5, ix - 4, iy - 6, ix, iy - 2.2);
  ctx.bezierCurveTo(ix + 4, iy - 6, ix + 7, iy - 0.5, ix, iy + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3a241c";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tx = (left + iconW + right) / 2;
  shown.forEach((l, i) => ctx.fillText(l, tx, top + 15 + i * 16));
  ctx.restore();
}


/** Crisp bold-outlined floating emote bubble (heart, heartbreak, laugh). */
export function drawFloatingEmote(ctx: Ctx, x: number, bottomY: number, emote: EmoteId, age: number) {
  const pop = age < 0.22 ? 0.5 + (age / 0.22) * 0.62 : age < 0.34 ? 1.12 - ((age - 0.22) / 0.12) * 0.12 : 1;
  const fade = age > 3.2 ? Math.max(0, 1 - (age - 3.2) / 0.8) : 1;
  const floatY = Math.sin(age * 4.2) * 3 - Math.min(age, 1.5) * 4;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, bottomY - 16 + floatY);
  ctx.scale(pop, pop);

  // Rounded pill bubble with tail
  const r = 18;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.save();
  ctx.shadowColor = "rgba(15,23,42,0.3)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = "#fffdf8";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (emote === "heart") {
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.bezierCurveTo(-13, 0.5, -10.5, -10.5, 0, -4.5);
    ctx.bezierCurveTo(10.5, -10.5, 13, 0.5, 0, 8.5);
    ctx.closePath();
    ctx.fillStyle = "#f43f5e";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();
    // glossy highlight
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ell(ctx, -4.2, -3.5, 2.3, 1.4, -0.5);
    ctx.fill();
  } else if (emote === "heartbreak") {
    // Left half
    ctx.beginPath();
    ctx.moveTo(-1, 8.5);
    ctx.bezierCurveTo(-13, 0.5, -11, -10, -1.2, -4.6);
    ctx.lineTo(-3.2, -0.5);
    ctx.lineTo(0.2, 2.8);
    ctx.closePath();
    ctx.fillStyle = "#9f1239";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    // Right half (slightly tilted apart)
    ctx.save();
    ctx.translate(1.8, -0.5);
    ctx.rotate(0.14);
    ctx.beginPath();
    ctx.moveTo(0.2, 8.5);
    ctx.lineTo(1.2, 2.8);
    ctx.lineTo(-2.2, -0.5);
    ctx.lineTo(0.4, -4.6);
    ctx.bezierCurveTo(10.5, -10, 12.5, 0.5, 0.2, 8.5);
    ctx.closePath();
    ctx.fillStyle = "#e11d48";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.restore();
  } else {
    // Laughing face with happy closed eyes & cyan tears of joy
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();
    // Closed laughing eyes (><)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6.8, -3.8);
    ctx.lineTo(-3.2, -2.2);
    ctx.lineTo(-6.8, -0.6);
    ctx.moveTo(6.8, -3.8);
    ctx.lineTo(3.2, -2.2);
    ctx.lineTo(6.8, -0.6);
    ctx.stroke();
    // Wide open grin
    ctx.beginPath();
    ctx.arc(0, 1.5, 6.2, 0.05, Math.PI - 0.05);
    ctx.closePath();
    ctx.fillStyle = "#7c2d12";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // White top teeth
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-4.5, 1.8, 9, 2.2);
    // Joy tears
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8.2, -0.5);
      ctx.quadraticCurveTo(s * 12.5, 2.5, s * 10.5, 5.2);
      ctx.quadraticCurveTo(s * 7.8, 4.5, s * 8.2, -0.5);
      ctx.closePath();
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** Floating live-track vote indicator above crowd characters. */
export function drawVoteBadge(ctx: Ctx, x: number, bottomY: number, kind: VoteBadge, age: number) {
  const pop = age < 0.18 ? 0.4 + (age / 0.18) * 0.75 : age < 0.3 ? 1.15 - ((age - 0.18) / 0.12) * 0.15 : 1;
  const fade = age > 1.9 ? Math.max(0, 1 - (age - 1.9) / 0.6) : 1;
  const lift = Math.min(age, 1.6) * 10;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, bottomY - 12 - lift);
  ctx.scale(pop, pop);

  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = kind === "up" ? "#22c55e" : "#475569";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Crisp thumb silhouette
  ctx.save();
  if (kind === "down") ctx.scale(1, -1);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-5.5, -1, 3.2, 6.5, 1.2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.lineTo(0.5, -6.2);
  ctx.quadraticCurveTo(2.8, -6.2, 2.5, -2.5);
  ctx.lineTo(5.6, -2.5);
  ctx.quadraticCurveTo(6.8, -2.5, 6.5, -0.5);
  ctx.lineTo(5.7, 4.2);
  ctx.quadraticCurveTo(5.5, 5.5, 4, 5.5);
  ctx.lineTo(-2, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
