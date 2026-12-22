import type { EmoteId, VoteBadge } from "@studiofeed/shared";
// Smooth 64-bit isometric Auras (outline-free, soft-shaded) shared by the in-game renderer and avatar previews.
import { AvatarConfig, HeadShape, BottomStyle, Direction8, FacialHairId, GlassesId, HatId, JewelryId, resolveAvatarOutfit, ShoeStyle, TopStyle } from "@studiofeed/shared";
import type { RenderCharacter } from "./IsoRenderer";
import { gridToWorld, shade } from "./IsoRenderer";
import { NEW_2D_HAIR_STYLES, drawNewHair2D } from "./SculptedHair2D";

function hexLum(hex: string): number {
  const c = (hex || "#808080").replace("#", "");
  const full = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return 0.5;
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Subtle seam/detail color that stays readable on both very dark and very light user-chosen hexes. */
function seamColor(hex: string, strength = 0.28): string {
  return hexLum(hex) < 0.16 ? shade(hex, strength + 0.12) : shade(hex, -strength);
}

/** Derived contrasting trim/hardware/sole accent from a base hex. */
function trimColor(hex: string): string {
  const l = hexLum(hex);
  if (l < 0.18) return shade(hex, 0.36);
  if (l > 0.78) return shade(hex, -0.34);
  return shade(hex, 0.28);
}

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
  const isJet = h.color.toLowerCase() === "#18181b";
  const light = isJet ? "#7c7e8f" : shade(h.color, 0.46);
  const mid = isJet ? "#4b4d5c" : shade(h.color, 0.22);
  const half = len * k * 0.5;
  ctx.save();
  ctx.translate(h.hx + x * k, h.hy + y * k);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-half, 0, half, 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.22, mid);
  g.addColorStop(0.5, light);
  g.addColorStop(0.78, mid);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = isJet ? 0.62 : 0.55;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.quadraticCurveTo(0, -thick * k * 1.35, half, 0);
  ctx.quadraticCurveTo(0, -thick * k * 0.22, -half, 0);
  ctx.closePath();
  ctx.fill();
  // Crisp thin specular thread along top of sheen band
  ctx.globalAlpha = 0.34;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 0.75 * k;
  ctx.beginPath();
  ctx.moveTo(-half * 0.62, -thick * k * 0.48);
  ctx.quadraticCurveTo(0, -thick * k * 0.92, half * 0.62, -thick * k * 0.48);
  ctx.stroke();
  ctx.restore();
}

/** Layered strand texture, subtle parting, and baby-hair contour over the front/3/4/side hair silhouette. */
function drawFrontHairDetails(ctx: Ctx, h: HairCtx, style: string, dir: number, clipPath: () => void) {
  const { hx, hy, R } = h;
  const k = R / HR;
  const darkStrand = hexLum(h.color) < 0.14 ? shade(h.color, 0.24) : shade(h.color, -0.34);
  const lightStrand = hexLum(h.color) < 0.14 ? shade(h.color, 0.36) : shade(h.color, 0.28);

  ctx.save();
  clipPath();
  ctx.clip();
  ctx.lineCap = "round";

  if (style === "afro") {
    // Soft coiled curl arcs throughout the crown
    ctx.strokeStyle = darkStrand;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.15 * k;
    for (const [cx, cy, r, a0] of [
      [-12, -11, 3.8, 0.4], [-4, -17, 4.2, 0.2], [7, -15, 4.0, 0.6],
      [13, -6, 3.6, 0.8], [-15, -2, 3.5, 0.5], [0, -10, 3.9, 0.3]
    ]) {
      ctx.beginPath();
      ctx.arc(hx + cx * k, hy + cy * k, r * k, a0, a0 + Math.PI * 1.25);
      ctx.stroke();
    }
    ctx.strokeStyle = lightStrand;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 0.9 * k;
    for (const [cx, cy, r] of [[-9, -15, 3.2], [3, -19, 3.4], [-13, -6, 2.8]]) {
      ctx.beginPath();
      ctx.arc(hx + cx * k, hy + cy * k, r * k, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    // Layered directional strand flow lines
    const partX = (style === "bob" || style === "long" ? -4.5 : style === "slick" ? -6 : -2) * dir;
    ctx.strokeStyle = darkStrand;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.05 * k;
    const offsets = style === "fade" ? [-10, -5, 0, 5, 10] : [-13, -8, -3, 3, 8, 13];
    for (const ox of offsets) {
      const sx = hx + (partX * 0.45 + ox * 0.72) * k;
      const sy = hy - 20.5 * k;
      const ex = hx + ox * 1.15 * k;
      const ey = hy + (style === "long" || style === "bob" ? 6 : style === "fade" ? -6 : -2) * k;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(hx + (ox * 1.05 + dir * 1.5) * k, hy - 11 * k, ex, ey);
      ctx.stroke();
    }
    // Fine midtone sheen strands
    ctx.strokeStyle = lightStrand;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 0.85 * k;
    for (const ox of [-9, -2, 6]) {
      ctx.beginPath();
      ctx.moveTo(hx + ox * 0.7 * k, hy - 19 * k);
      ctx.quadraticCurveTo(hx + (ox + 1.5 * dir) * k, hy - 12 * k, hx + ox * 1.1 * k, hy - 5 * k);
      ctx.stroke();
    }
    // Subtle natural parting line for parted styles
    if (style === "long" || style === "bob" || style === "wavy" || style === "slick") {
      ctx.strokeStyle = darkStrand;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 1.2 * k;
      ctx.beginPath();
      ctx.moveTo(hx + partX * k, hy - 20 * k);
      ctx.quadraticCurveTo(hx + (partX + dir * 1.2) * k, hy - 15 * k, hx + (partX + dir * 0.6) * k, hy - 10.5 * k);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Subtle baby-hair / hairline wisp contour at temples (front/3/4)
  if (!h.profile && style !== "afro") {
    ctx.save();
    ctx.strokeStyle = shade(h.color, -0.1);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.9 * k;
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + s * 13.5 * k, hy - 5.2 * k);
      ctx.quadraticCurveTo(hx + s * 15.2 * k, hy - 2.5 * k, hx + s * 14.0 * k, hy - 0.8 * k);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Hair drawn behind the head/body (visible from front/3/4/side views; back views render full sculpted hair in drawHairTop). */
function drawHairBack(ctx: Ctx, h: HairCtx, style: string) {
  const { hx, hy, R } = h;
  const k = R / HR;
  const sw = h.sway * k;
  const base = shade(h.color, -0.14);
  if (h.back) {
    // For back-facing views (N, NE, NW), drawHairTop paints full continuous back-of-head hair over the skull.
    // Only afro needs a soft halo base behind the shoulders/neck, and long hair needs the lower drape behind shoulders if desired.
    if (style === "afro") {
      const sp = () => puff(ctx, hx, hy - 3 * k, R * 1.48, R * 1.4, 12);
      sp();
      cel(ctx, sp, base, () => {
        ctx.beginPath();
        ctx.ellipse(hx + R * 0.85, hy + R * 0.55, R * 1.3, R * 1.2, 0, 0, Math.PI * 2);
      }, 2.4);
    }
    return;
  }

  switch (style) {
    case "long": {
      const shift = h.profile ? -h.fx * 5.4 : -h.fx * 3.4;
      const shapePath1 = () => {
        hairSmooth(ctx, { ...h, hx: hx + shift * k }, [
          [-20, -12], [-23, 2], [-22 + sw, 18], [-17 + sw, 28], [-11 + sw, 24], [-6 + sw, 29],
          [0 + sw, 25], [6 + sw, 29], [11 + sw, 24], [17 + sw, 28], [22 + sw, 18], [23, 2], [20, -12], [0, -22]
        ]);
      };
      shapePath1();
      cel(ctx, shapePath1, base, () => {
        ctx.beginPath();
        ctx.rect(hx + R * 0.35, hy - R * 1.5, R * 1.5, R * 3.5);
      }, 2.4);
      break;
    }
    case "bob": {
      const shift = h.profile ? -h.fx * 4.2 : -h.fx * 2.8;
      const shapePath2 = () => {
        hairSmooth(ctx, { ...h, hx: hx + shift * k }, [
          [-20, -12], [-22, 0], [-21, 13], [-16, 18], [-8, 19], [0, 18], [8, 19], [16, 18], [21, 13], [22, 0], [20, -12], [0, -22]
        ]);
      };
      shapePath2();
      cel(ctx, shapePath2, base, () => {
        ctx.beginPath();
        ctx.rect(hx + R * 0.4, hy - R * 1.5, R * 1.5, R * 3);
      }, 2.4);
      break;
    }
    case "ponytail": {
      // Swings cleanly behind the head on E/W and onto the far rear side on SE/SW
      const side = h.profile ? -h.fx : Math.abs(h.fx) > 0.2 ? -Math.sign(h.fx) : 1;
      const px = hx + side * R * (h.profile ? 0.96 : 0.94);
      const shapePath3 = () => {
        ctx.beginPath();
        ctx.moveTo(px - side * 3 * k, hy - 11 * k);
        ctx.bezierCurveTo(px + side * 17 * k, hy - 17 * k, px + side * 21 * k + sw, hy + 4 * k, px + side * 11 * k + sw * 1.4, hy + 25 * k);
        ctx.quadraticCurveTo(px + side * 7 * k + sw, hy + 14 * k, px + side * 2 * k, hy + 12 * k);
        ctx.bezierCurveTo(px + side * 9 * k, hy + 2 * k, px + side * 6 * k, hy - 7 * k, px - side * 3 * k, hy - 11 * k);
        ctx.closePath();
      };
      shapePath3();
      cel(ctx, shapePath3, base, () => {
        ctx.beginPath();
        ctx.rect(px + (side >= 0 ? 4 : -30) * k, hy - R, R * 1.5, R * 3);
      }, 2.4);
      // subtle hair tie
      const shapePath4 = () => {
        ell(ctx, px + side * 1.2 * k, hy - 9.5 * k, 3.2 * k, 2.8 * k);
      };
      shapePath4();
      cel(ctx, shapePath4, "#334155", undefined, 1.4);
      break;
    }
    case "afro": {
      const afroShift = h.profile ? -h.fx * 3.8 * k : -h.fx * 2.2 * k;
      const shapePath5 = () => {
        puff(ctx, hx + afroShift, hy - 4 * k, R * 1.5, R * 1.42, 12);
      };
      shapePath5();
      cel(ctx, shapePath5, base, () => {
        ctx.beginPath();
        ctx.ellipse(hx + afroShift + R * 0.9, hy + R * 0.6, R * 1.3, R * 1.2, 0, 0, Math.PI * 2);
      }, 2.4);
      break;
    }
    case "buns": {
      if (h.profile) {
        // Side profile: draw ONLY the recessed far-side bun behind the head; foreground bun is drawn in drawHairTop for true 3D depth
        const farX = hx - h.fx * R * 0.34;
        const farY = hy - R * 1.04;
        const farBun = () => puff(ctx, farX, farY, R * 0.42, R * 0.4, 8);
        farBun();
        cel(ctx, farBun, shade(base, -0.08), undefined, 2.0);
      } else {
        // Front / 3-4: shift buns horizontally with head turn and scale far bun slightly smaller
        const turnShift = h.fx * R * 0.32;
        const leftScale = h.fx > 0.1 ? 0.9 : 1.04;
        const rightScale = h.fx < -0.1 ? 0.9 : 1.04;
        const shapePath6 = () => {
          puff(ctx, hx - R * 0.88 + turnShift, hy - R * 0.92, R * 0.48 * leftScale, R * 0.46 * leftScale, 8);
        };
        shapePath6();
        cel(ctx, shapePath6, base, undefined, 2.2);
        const shapePath7 = () => {
          puff(ctx, hx + R * 0.88 + turnShift, hy - R * 0.92, R * 0.48 * rightScale, R * 0.46 * rightScale, 8);
        };
        shapePath7();
        cel(ctx, shapePath7, base, undefined, 2.2);
      }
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

/** Hair drawn on top of the head (includes full, sculpted back-of-head coverage for every hairstyle). */
function drawHairTop(ctx: Ctx, h: HairCtx, style: string) {
  const { hx, hy, R, back, profile, fx } = h;
  const k = R / HR;
  const col = h.color;
  const sw = h.sway * k;
  const shadowBand = () => {
    ctx.beginPath();
    ctx.rect(hx - R * 2, hy + R * 0.05, R * 4, R * 2);
  };

  if (back) {
    // Three-quarter rear shift for NE/NW so hair details follow head angle naturally
    const rearShift = fx * 4.8 * k;
    const hb: HairCtx = { ...h, hx: hx + rearShift * 0.25 };
    const strandCol = hexLum(col) < 0.12 ? shade(col, 0.22) : shade(col, -0.32);

    switch (style) {
      case "afro": {
        const afroPath = () => puff(ctx, hx, hy - 3.5 * k, R * 1.48, R * 1.42, 12);
        afroPath();
        cel(ctx, afroPath, col, () => {
          ctx.beginPath();
          ctx.ellipse(hx + R * 0.85, hy + R * 0.45, R * 1.35, R * 1.25, 0, 0, Math.PI * 2);
        }, 2.4, -0.22);
        // Sculpted curl cluster texture on back of head
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.25 * k;
        for (const [cx, cy, r] of [[-9, -10, 4.2], [5, -13, 4.5], [-11, 2, 4.0], [9, 0, 4.3], [-2, -2, 4.6], [2, 10, 3.8], [-8, 12, 3.5]]) {
          ctx.beginPath();
          ctx.arc(hx + cx * k, hy + cy * k, r * k, 0.3, Math.PI * 1.45);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, h, -7, -15, 13, -0.45, 3.2);
        hairShine(ctx, h, 5, -18, 7, -0.1, 2.4);
        return;
      }

      case "fade": {
        // Tapered lower nape fade base covering the lower occipital skull cleanly (never bald)
        const napePath = () => {
          hairSmooth(ctx, hb, [
            [-18.8, -4], [-18.8, 7], [-15.2, 15.8], [-8.5, 19.6], [0, 20.2], [8.5, 19.6], [15.2, 15.8], [18.8, 7], [18.8, -4], [0, -18]
          ]);
        };
        napePath();
        // Smooth barber-taper gradient from full hair color at mid-back down to lighter fade at nape
        ctx.save();
        const fg = ctx.createLinearGradient(hx, hy - 2 * k, hx, hy + 20 * k);
        fg.addColorStop(0, col);
        fg.addColorStop(0.58, shade(col, -0.06));
        fg.addColorStop(0.86, shade(col, 0.14));
        fg.addColorStop(1, shade(col, 0.24));
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.restore();

        // Full textured upper crown & mid-back mass
        const crownPath = () => {
          hairSmooth(ctx, hb, [
            [-19.2, 3], [-20.2, -7], [-16.8, -16.5], [-9, -21.8], [0, -23.2], [9, -21.8], [16.8, -16.5], [20.2, -7], [19.2, 3],
            [15.5, 9.5], [8, 12.2], [0, 12.8], [-8, 12.2], [-15.5, 9.5]
          ]);
        };
        crownPath();
        cel(ctx, crownPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx + R * 0.2, hy - R * 1.4, R * 1.5, R * 2.8);
        }, 2.2, -0.2);

        // Subtle texture lines at crown
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.34;
        ctx.lineWidth = 1.2 * k;
        ctx.lineCap = "round";
        for (const sx of [-9, -3, 3, 9]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * k, hy - 14 * k);
          ctx.quadraticCurveTo(hx + sx * 1.08 * k, hy - 4 * k, hx + sx * 0.95 * k, hy + 4 * k);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -5, -16, 12, -0.3, 3.0);
        return;
      }

      case "slick": {
        const slickPath = () => {
          hairSmooth(ctx, hb, [
            [-19.4, 5], [-20.5, -6], [-17, -16.5], [-9, -21.8], [0, -23], [9, -21.8], [17, -16.5], [20.5, -6], [19.4, 5],
            [15.8, 15.8], [9, 19.6], [0, 20.5], [-9, 19.6], [-15.8, 15.8]
          ]);
        };
        slickPath();
        cel(ctx, slickPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx + R * 0.25, hy - R * 1.4, R * 1.5, R * 3.0);
        }, 2.4, -0.2);
        // Combed-back directional sheen lines
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.38;
        ctx.lineWidth = 1.25 * k;
        ctx.lineCap = "round";
        for (const sx of [-11, -5.5, 0, 5.5, 11]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * 0.85 * k, hy - 17 * k);
          ctx.quadraticCurveTo(hx + sx * 1.05 * k, hy - 2 * k, hx + sx * 0.72 * k, hy + 15 * k);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -4, -15, 15, -0.18, 3.1);
        hairShine(ctx, hb, 5, -9, 9, 0.22, 2.2);
        return;
      }

      case "wavy": {
        const wavyPath = () => {
          hairSmooth(ctx, hb, [
            [-20.8, 8], [-22, -3], [-19.5, -13], [-15.5, -19], [-8, -23], [0, -24.2], [8, -23], [15.5, -19], [19.5, -13], [22, -3], [20.8, 8],
            [17.5, 17.5], [11, 21.2], [4, 19.8], [-3, 21.5], [-10.5, 20.5], [-17.5, 17.5]
          ]);
        };
        wavyPath();
        cel(ctx, wavyPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx - R * 2, hy + R * 0.12, R * 4, R * 2);
        }, 2.4, -0.2);
        // Flowing S-wave strand lines across the back
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1.35 * k;
        ctx.lineCap = "round";
        for (const sx of [-11, -4, 3, 10]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * k, hy - 15 * k);
          ctx.bezierCurveTo(hx + (sx - 2.5) * k, hy - 5 * k, hx + (sx + 2.8) * k, hy + 4 * k, hx + (sx - 1) * k, hy + 15 * k);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -6, -15, 13, -0.35, 3.2);
        hairShine(ctx, hb, 6, -12, 8, 0.25, 2.3);
        return;
      }

      case "bob": {
        const bobPath = () => {
          hairSmooth(ctx, hb, [
            [-20.5, 4], [-21.5, -7], [-17.5, -17], [-9.5, -22], [0, -23.5], [9.5, -22], [17.5, -17], [21.5, -7], [20.5, 4],
            [20.2, 15], [14.5, 20.5], [6, 21.2], [0, 20.8], [-6, 21.2], [-14.5, 20.5], [-20.2, 15]
          ]);
        };
        bobPath();
        cel(ctx, bobPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx - R * 2, hy + R * 0.25, R * 4, R * 2);
        }, 2.4, -0.2);
        // Subtle crown part & silky vertical fall
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 1.25 * k;
        ctx.lineCap = "round";
        for (const sx of [-10, -3.5, 3.5, 10]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * 0.75 * k, hy - 14 * k);
          ctx.quadraticCurveTo(hx + sx * 1.1 * k, hy + 2 * k, hx + sx * 0.92 * k, hy + 16 * k);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -5, -13, 15, -0.2, 3.2);
        hairShine(ctx, hb, 7, -11, 8, 0.2, 2.3);
        return;
      }

      case "long": {
        const longPath = () => {
          hairSmooth(ctx, hb, [
            [-20.8, 4], [-21.8, -7], [-17.5, -17], [-9.5, -22.2], [0, -23.5], [9.5, -22.2], [17.5, -17], [21.8, -7], [20.8, 4],
            [21.5 + sw * 0.5, 18], [18.5 + sw, 29], [11.5 + sw, 32], [4 + sw, 30], [0 + sw, 32.5], [-4 + sw, 30], [-11.5 + sw, 32], [-18.5 + sw, 29], [-21.5 + sw * 0.5, 18]
          ]);
        };
        longPath();
        cel(ctx, longPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx + R * 0.3, hy - R * 1.5, R * 1.5, R * 3.6);
        }, 2.4, -0.2);
        // Subtle crown part + flowing back strand lines
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 1.25 * k;
        ctx.lineCap = "round";
        for (const sx of [-11, -5, 0, 5, 11]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * 0.7 * k, hy - 15 * k);
          ctx.quadraticCurveTo(hx + sx * 1.05 * k + sw * 0.3, hy + 4 * k, hx + sx * 0.9 * k + sw * 0.85, hy + 25 * k);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -5, -13, 16, -0.18, 3.2);
        hairShine(ctx, hb, 6, 4, 12, 0.08, 2.5);
        return;
      }

      case "ponytail": {
        // 1. Full pulled-back hair covering the entire back of the skull & nape
        const capPath = () => {
          hairSmooth(ctx, hb, [
            [-19.5, 5], [-20.5, -6], [-17, -16.8], [-9, -22], [0, -23.2], [9, -22], [17, -16.8], [20.5, -6], [19.5, 5],
            [15.8, 16.5], [9, 20.2], [0, 21], [-9, 20.2], [-15.8, 16.5]
          ]);
        };
        capPath();
        cel(ctx, capPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx - R * 2, hy + R * 0.15, R * 4, R * 2);
        }, 2.4, -0.2);

        const tieX = hx + rearShift * 0.75;
        const tieY = hy - 7.5 * k;

        // Pulled-up converging hair strands toward the ponytail tie
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 1.15 * k;
        ctx.lineCap = "round";
        for (const [sx, sy] of [[-12, 14], [-6, 17], [0, 18], [6, 17], [12, 14], [-13, -12], [13, -12]]) {
          ctx.beginPath();
          ctx.moveTo(hx + sx * k, hy + sy * k);
          ctx.quadraticCurveTo(hx + sx * 0.45 * k, hy + (sy * 0.25) * k, tieX, tieY);
          ctx.stroke();
        }
        ctx.restore();
        hairShine(ctx, hb, -5, -16, 11, -0.35, 2.8);

        // 2. Sculpted flowing ponytail tail draping down the back from the tie
        const tailPath = () => {
          ctx.beginPath();
          ctx.moveTo(tieX - 3.6 * k, tieY - 1 * k);
          ctx.bezierCurveTo(tieX - 11.5 * k, tieY + 7 * k, tieX - 10 * k + sw, tieY + 24 * k, tieX - 4 * k + sw * 1.4, tieY + 35 * k);
          ctx.quadraticCurveTo(tieX + sw * 1.2, tieY + 30 * k, tieX + 4.5 * k + sw * 1.4, tieY + 35 * k);
          ctx.bezierCurveTo(tieX + 10.5 * k + sw, tieY + 24 * k, tieX + 11.5 * k, tieY + 7 * k, tieX + 3.6 * k, tieY - 1 * k);
          ctx.closePath();
        };
        tailPath();
        cel(ctx, tailPath, shade(col, -0.04), () => {
          ctx.beginPath();
          ctx.rect(tieX + 1.5 * k, tieY - 4 * k, 16 * k, 42 * k);
        }, 2.3, -0.2);

        // Hair tie band around the base of the ponytail
        const bandPath = () => rrect(ctx, tieX - 4.2 * k, tieY - 2.3 * k, 8.4 * k, 4.4 * k, 2.2 * k);
        bandPath();
        cel(ctx, bandPath, "#334155", undefined, 1.3);
        hairShine(ctx, { ...h, hx: tieX, hy: tieY + 12 * k }, -2, 0, 8, -0.15, 2.4);
        return;
      }

      case "buns": {
        // Full pulled-up back hair with center part + two sculpted twin buns on top
        const capPath = () => {
          hairSmooth(ctx, hb, [
            [-19.5, 5], [-20.5, -6], [-17, -16.8], [-9, -22], [0, -23.2], [9, -22], [17, -16.8], [20.5, -6], [19.5, 5],
            [15.8, 16.5], [9, 20.2], [0, 21], [-9, 20.2], [-15.8, 16.5]
          ]);
        };
        capPath();
        cel(ctx, capPath, col, () => {
          ctx.beginPath();
          ctx.rect(hx - R * 2, hy + R * 0.15, R * 4, R * 2);
        }, 2.4, -0.2);

        // Subtle center part & upward swept lines
        ctx.save();
        ctx.strokeStyle = strandCol;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.2 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(hx + rearShift * 0.35, hy - 20 * k);
        ctx.lineTo(hx + rearShift * 0.25, hy + 18 * k);
        ctx.stroke();
        ctx.restore();

        hairShine(ctx, hb, -6, -14, 10, -0.35, 2.8);

        for (const s of [-1, 1]) {
          const bx = hx + s * R * 0.88 + rearShift * 0.35;
          const by = hy - R * 0.92;
          const bunPath = () => puff(ctx, bx, by, R * 0.5, R * 0.48, 8);
          bunPath();
          cel(ctx, bunPath, col, () => {
            ctx.beginPath();
            ctx.ellipse(bx + R * 0.25, by + R * 0.25, R * 0.45, R * 0.45, 0, 0, Math.PI * 2);
          }, 2.2, -0.2);
          const tiePath = () => ell(ctx, bx - s * R * 0.18, by + R * 0.32, 3.0 * k, 1.8 * k, s * 0.5);
          tiePath();
          cel(ctx, tiePath, "#334155", undefined, 1.2);
        }
        return;
      }

      default: {
        const fallbackPath = () => {
          hairSmooth(ctx, hb, [
            [-19.5, 5], [-20.5, -6], [-17, -16.8], [-9, -22], [0, -23.2], [9, -22], [17, -16.8], [20.5, -6], [19.5, 5],
            [15.8, 16.5], [9, 20.2], [0, 21], [-9, 20.2], [-15.8, 16.5]
          ]);
        };
        fallbackPath();
        cel(ctx, fallbackPath, col, shadowBand, 2.4, -0.2);
        hairShine(ctx, hb, -6, -15, 12, -0.35, 3.0);
        return;
      }
    }
  }

  // Front, three-quarter front (SE/SW), and side profile (E/W) views
  // Shift crown, bangs, and part smoothly with fx so turning the head visibly rotates the hairstyle in 3D
  const shift = profile ? -fx * 1.4 : fx * 3.2;
  const hh: HairCtx = { ...h, hx: hx + shift * k };
  const mirror = fx < -0.1; // author shapes facing right; mirror for left-facing

  const frontHairPath = () => {
    if (profile && style !== "afro") {
      // Side profile: each hairstyle has its own unmistakable rotated silhouette
      const hp: HairCtx = { ...hh, hx: hx - fx * 1.0 * k };
      const pm = fx < 0;
      if (style === "fade") {
        // High tapered temple fade + textured spiky top projecting slightly forward at the brow
        hairSmooth(ctx, hp, [
          [-19, 10], [-20.5, 1], [-20.5, -8], [-16, -17.5], [-9, -22.5], [-2, -24.5], [4, -22.5], [10, -25], [15, -20], [19.5, -14], [18.5, -9],
          [11.5, -10.5], [4.5, -9.5], [-3, -9.2], [-9.5, -6.5], [-12.5, 1], [-14.5, 9], [-17, 13.5]
        ], pm);
      } else if (style === "slick") {
        // Sleek swept-back pompadour wave lifting cleanly above the forehead and flowing back
        hairSmooth(ctx, hp, [
          [-19.5, 15], [-22, 4], [-22, -7], [-17, -17], [-8, -22.5], [2, -24], [12, -23.5], [19.5, -17.5], [19, -10.5],
          [11.5, -12.5], [3.5, -10.5], [-4, -9], [-10, -3.5], [-11.8, 5.5], [-14, 14.5], [-17.2, 17.8]
        ], pm);
      } else if (style === "wavy") {
        // Layered directional S-waves cascading down the rear nape & sweeping forward over the brow
        hairSmooth(ctx, hp, [
          [-20.5, 19], [-24, 12], [-21.5, 5], [-24, -2], [-21, -10], [-16, -18.5], [-8, -23.5], [1, -24], [10, -21.5], [17.5, -15.5], [19.5, -8.5],
          [12.5, -9.5], [7, -6.5], [1, -8.5], [-6, -5], [-10.5, 3], [-12.5, 13], [-16, 21]
        ], pm);
      } else if (style === "ponytail") {
        // Pulled-tight sleek crown sweeping directly back toward the rear ponytail tie
        hairSmooth(ctx, hp, [
          [-19.5, 13], [-21.5, 2], [-20.8, -8], [-15, -17.5], [-6, -21.8], [3.5, -21.5], [12, -17.5], [17, -11.5], [17.5, -7.5],
          [10, -10], [2.5, -8.5], [-4.5, -9], [-10, -4], [-12, 4], [-14, 12], [-16.8, 15.5]
        ], pm);
      } else if (style === "buns") {
        // Pulled-up neat crown (foreground depth-offset bun drawn right after fill)
        hairSmooth(ctx, hp, [
          [-19.5, 14], [-21.2, 3], [-20.8, -8], [-15, -17.5], [-6, -21.8], [3.5, -21.5], [12, -17.5], [17, -11.5], [17.8, -7],
          [10.5, -9.5], [3, -7], [-4, -8.5], [-9.5, -3.5], [-11.5, 4.5], [-13.8, 13], [-16.5, 16.5]
        ], pm);
      } else if (style === "bob") {
        // Rounded sculpted bob with a distinct angled chin-length curve cupping forward toward the jaw
        hairSmooth(ctx, hp, [
          [-20.5, 16], [-23, 4], [-21.8, -8], [-15.5, -18], [-6, -22.5], [3.5, -22.8], [12, -19.5], [18, -14], [19, -7.5],
          [12.5, -9], [7, -5.5], [1.5, -8], [-4.5, -3.5], [-7, 6], [-5.5, 16.5], [-11.5, 19], [-17.5, 19]
        ], pm);
      } else {
        // long: sleek crown + face-framing front lock + flowing drape behind ear/shoulder
        hairSmooth(ctx, hp, [
          [-21, 22], [-23.5, 6], [-21.8, -8], [-15.5, -18], [-6, -22.5], [3.5, -23], [12, -20], [18, -14.5], [19.2, -8],
          [13, -9.5], [8.5, -5], [3.5, -8.5], [-2, -4], [-8, -6.5], [-11, 2], [-12.5, 13], [-15.5, 23]
        ], pm);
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
        hairSmooth(ctx, hh, [[-20, 4], [-22, -5], [-19, -13], [-21, -18], [-13, -19], [-10, -24], [-3, -21], [3, -25], [8, -20], [15, -21], [16, -15], [22, -11], [19, -5], [21, 2], [16, 6], [13, -2], [8, -6], [3, -1], [-2, -6], [-9, -3], [-13, 3], [-16, 8]], mirror);
        break;
      case "afro": {
        const cx = hh.hx;
        if (profile) {
          const d = fx >= 0 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(cx - d * 22 * k, hy - 2 * k);
          ctx.quadraticCurveTo(cx - d * 24 * k, hy - 18 * k, cx - d * 10 * k, hy - 25 * k);
          ctx.quadraticCurveTo(cx + d * 4 * k, hy - 28 * k, cx + d * 15 * k, hy - 18 * k);
          ctx.quadraticCurveTo(cx + d * 19 * k, hy - 12 * k, cx + d * 14 * k, hy - 8.5 * k);
          ctx.quadraticCurveTo(cx + d * 6 * k, hy - 11.5 * k, cx - d * 3 * k, hy - 8.5 * k);
          ctx.quadraticCurveTo(cx - d * 11 * k, hy - 4 * k, cx - d * 13 * k, hy + 4 * k);
          ctx.quadraticCurveTo(cx - d * 20 * k, hy + 4 * k, cx - d * 22 * k, hy - 2 * k);
          ctx.closePath();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx - 19 * k, hy - 7.5 * k);
          ctx.quadraticCurveTo(cx - 23 * k, hy - 18 * k, cx - 12 * k, hy - 24.5 * k);
          ctx.quadraticCurveTo(cx, hy - 29 * k, cx + 12 * k, hy - 24.5 * k);
          ctx.quadraticCurveTo(cx + 23 * k, hy - 18 * k, cx + 19 * k, hy - 7.5 * k);
          ctx.quadraticCurveTo(cx + 14 * k, hy - 11.5 * k, cx + 8 * k, hy - 10 * k);
          ctx.quadraticCurveTo(cx + 3 * k, hy - 13 * k, cx, hy - 10.5 * k);
          ctx.quadraticCurveTo(cx - 3 * k, hy - 13 * k, cx - 8 * k, hy - 10 * k);
          ctx.quadraticCurveTo(cx - 14 * k, hy - 11.5 * k, cx - 19 * k, hy - 7.5 * k);
          ctx.closePath();
        }
        break;
      }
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

  frontHairPath();
  cel(ctx, frontHairPath, col, style === "afro" ? () => {
    ctx.beginPath();
    ctx.ellipse(hh.hx + R * 0.9, hy + R * 0.2, R * 1.3, R * 1.2, 0, 0, Math.PI * 2);
  } : shadowBand, 2.4, -0.2);

  // Layered hair strands, parting & hairline contour
  const dir = mirror ? -1 : 1;
  drawFrontHairDetails(ctx, hh, style, dir, frontHairPath);

  // Subtle multi-stop sheen highlights
  if (style === "slick") {
    hairShine(ctx, hh, -4 * dir, -16, 16, -0.15 * dir, 3);
    hairShine(ctx, hh, 8 * dir, -12, 8, 0.35 * dir, 2.4);
  } else if (style === "afro") {
    hairShine(ctx, hh, -8, -17, 12, -0.5, 3.4);
    hairShine(ctx, hh, 4, -20, 7, -0.1, 2.6);
  } else {
    hairShine(ctx, hh, -7 * dir, -15, 13, -0.4 * dir, 3.2);
    hairShine(ctx, hh, 5 * dir, -17, 6, -0.1 * dir, 2.3);
  }

  if (style === "fade") {
    ctx.save();
    ctx.fillStyle = shade(col, 0.22);
    ctx.globalAlpha = profile ? 0.55 : 0.45;
    if (profile) {
      // Tapered temple fade gradient above the ear
      ell(ctx, hx - fx * R * 0.56, hy + 2.5 * k, R * 0.22, R * 0.38);
    } else {
      ell(ctx, hx - dir * R * 0.92 + shift * k, hy - 1 * k, R * 0.16, R * 0.3);
    }
    ctx.fill();
    ctx.restore();
  }

  // Side-profile foreground bun for true 3D depth (recessed rear bun is in drawHairBack)
  if (profile && style === "buns") {
    const nearX = hx + fx * R * 0.18;
    const nearY = hy - R * 0.96;
    const nearBun = () => puff(ctx, nearX, nearY, R * 0.48, R * 0.46, 8);
    nearBun();
    cel(ctx, nearBun, col, () => {
      ctx.beginPath();
      ctx.ellipse(nearX + R * 0.22, nearY + R * 0.22, R * 0.42, R * 0.42, 0, 0, Math.PI * 2);
    }, 2.2, -0.2);
    const tie = () => ell(ctx, nearX - fx * R * 0.08, nearY + R * 0.34, 3.2 * k, 1.8 * k, fx * 0.35);
    tie();
    cel(ctx, tie, "#334155", undefined, 1.2);
  }
}

// ---------- face ----------
/** Authentic side-profile face for pure E/W facings: single side-view eye + brow near the front edge, nostril, lips & chin shading, profile facial hair. */
function drawProfileFace(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, skin: string) {
  const d = fx >= 0 ? 1 : -1;
  const X = (x: number) => hx + d * x * R;
  const Y = (y: number) => hy + y * R;
  const style = a.faceStyle;
  const lashCol = "#1a1412";
  const browCol = shade(a.hairColor || "#2c221e", -0.22);
  const hair: FacialHairId = a.facialHair ?? "none";
  const beardCol = shade(a.hairColor || "#2c221e", -0.06);

  // soft cheek contour shadow under the cheekbone, behind the eye
  ctx.save();
  ctx.strokeStyle = shade(skin, -0.22);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(X(0.2), Y(0.42));
  ctx.quadraticCurveTo(X(0.42), Y(0.5), X(0.62), Y(0.46));
  ctx.stroke();
  ctx.restore();

  // nostril hint on the underside of the nose
  ctx.fillStyle = shade(skin, -0.38);
  ell(ctx, X(0.9), Y(0.37), R * 0.045, R * 0.03);
  ctx.fill();

  if (hair !== "none") {
    ctx.save();
    if (hair === "stubble" || hair === "full-beard") {
      const stubble = hair === "stubble";
      ctx.beginPath();
      // sideburn in front of the ear, down the jaw, around the chin, up to the lower lip
      ctx.moveTo(X(-0.02), Y(-0.02));
      ctx.quadraticCurveTo(X(-0.06), Y(0.6), X(0.1), Y(0.92));
      ctx.quadraticCurveTo(X(0.4), Y(1.1), X(0.72), Y(0.95));
      ctx.quadraticCurveTo(X(0.9), Y(0.82), X(0.86), Y(0.66));
      ctx.lineTo(X(0.7), Y(0.64));
      ctx.quadraticCurveTo(X(0.62), Y(0.8), X(0.4), Y(0.78));
      ctx.quadraticCurveTo(X(0.26), Y(0.5), X(0.24), Y(0.2));
      ctx.quadraticCurveTo(X(0.12), Y(0.02), X(-0.02), Y(-0.02));
      ctx.closePath();
      if (stubble) {
        ctx.fillStyle = beardCol;
        ctx.globalAlpha = 0.26;
        ctx.fill();
      } else {
        ctx.fillStyle = beardCol;
        ctx.fill();
        ctx.strokeStyle = shade(beardCol, -0.25);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    } else if (hair === "goatee" || hair === "van-dyke") {
      ctx.beginPath();
      ctx.moveTo(X(0.62), Y(0.7));
      ctx.quadraticCurveTo(X(0.92), Y(0.78), X(0.74), Y(0.96));
      ctx.quadraticCurveTo(X(0.5), Y(1.06), X(0.42), Y(0.92));
      ctx.quadraticCurveTo(X(0.5), Y(0.78), X(0.62), Y(0.7));
      ctx.closePath();
      ctx.fillStyle = beardCol;
      ctx.fill();
    }
    ctx.restore();
  }

  // lips: subtle profile mouth line tucked under the nose
  ctx.strokeStyle = shade(skin, -0.4);
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (style === "expressive" || style === "friendly") {
    ctx.moveTo(X(0.66), Y(0.61));
    ctx.quadraticCurveTo(X(0.76), Y(0.64), X(0.84), Y(0.59));
  } else {
    ctx.moveTo(X(0.68), Y(0.6));
    ctx.lineTo(X(0.83), Y(0.6));
  }
  ctx.stroke();
  // chin crease under the lower lip
  ctx.strokeStyle = shade(skin, -0.25);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(X(0.72), Y(0.72));
  ctx.quadraticCurveTo(X(0.8), Y(0.73), X(0.84), Y(0.71));
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (hair === "mustache" || hair === "goatee" || hair === "van-dyke" || hair === "full-beard") {
    ctx.beginPath();
    ctx.moveTo(X(0.62), Y(0.45));
    ctx.quadraticCurveTo(X(0.78), Y(0.41), X(0.88), Y(0.47));
    ctx.quadraticCurveTo(X(0.84), Y(0.55), X(0.64), Y(0.53));
    ctx.closePath();
    ctx.fillStyle = shade(a.hairColor || "#2c221e", -0.1);
    ctx.fill();
  }

  // blush
  const bg = ctx.createRadialGradient(X(0.5), Y(0.36), 0.4, X(0.5), Y(0.36), R * 0.24);
  bg.addColorStop(0, "rgba(210,108,105,0.22)");
  bg.addColorStop(1, "rgba(210,108,105,0)");
  ctx.fillStyle = bg;
  ell(ctx, X(0.5), Y(0.36), R * 0.24, R * 0.14);
  ctx.fill();

  // single side-view eye near the front edge of the profile
  const ex = X(0.56);
  const ey = Y(0.1);
  const hasShades = style === "cool" && !(a.glasses && a.glasses !== "none");
  if (hasShades) {
    ctx.beginPath();
    ctx.moveTo(X(0.34), Y(-0.02));
    ctx.lineTo(X(0.8), Y(-0.04));
    ctx.lineTo(X(0.78), Y(0.2));
    ctx.quadraticCurveTo(X(0.56), Y(0.27), X(0.36), Y(0.18));
    ctx.closePath();
    ctx.fillStyle = "#14161f";
    ctx.fill();
    strokeLine(ctx, "#2b2f3d", 1.2, [[X(0.34), Y(0.02)], [X(-0.05), Y(0.04)], [X(-0.2), Y(0.14)]]);
  } else if (style === "dreamy") {
    ctx.strokeStyle = lashCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(0.44), Y(0.1));
    ctx.quadraticCurveTo(X(0.57), Y(0.02), X(0.7), Y(0.1));
    ctx.stroke();
  } else {
    // almond side-view eye: pointed toward the nose (front), rounded at the back
    ctx.beginPath();
    ctx.moveTo(X(0.42), Y(0.1));
    ctx.quadraticCurveTo(X(0.55), Y(-0.03), X(0.71), Y(0.08));
    ctx.quadraticCurveTo(X(0.56), Y(0.22), X(0.42), Y(0.1));
    ctx.closePath();
    ctx.fillStyle = "#f2efe9";
    ctx.fill();
    // iris looking forward
    ell(ctx, X(0.61), ey + R * 0.0, R * 0.075, R * (style === "fierce" ? 0.08 : 0.1));
    ctx.fillStyle = "#3a2a22";
    ctx.fill();
    ell(ctx, X(0.625), ey, R * 0.04, R * 0.055);
    ctx.fillStyle = "#110d0b";
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ell(ctx, X(0.6), ey - R * 0.04, R * 0.025, R * 0.025);
    ctx.fill();
    // upper lash line
    ctx.strokeStyle = lashCol;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(X(0.41), Y(0.1));
    ctx.quadraticCurveTo(X(0.55), Y(-0.04), X(0.72), Y(0.07));
    ctx.stroke();
  }

  // single eyebrow above the eye, angled toward the brow ridge
  if (!hasShades) {
    ctx.strokeStyle = browCol;
    ctx.lineWidth = 1.45;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (style === "fierce") {
      ctx.moveTo(X(0.4), Y(-0.08));
      ctx.lineTo(X(0.74), Y(-0.17));
    } else {
      ctx.moveTo(X(0.4), Y(-0.12));
      ctx.quadraticCurveTo(X(0.58), Y(-0.22), X(0.75), Y(-0.15));
    }
    ctx.stroke();
  }
}

function drawFace(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, profile: boolean, skin: string) {
  const k = R / HR;
  const look = profile ? fx * 5.8 : fx * 2.2;
  const cx = hx + look * k;
  const eyeY = hy + 3.2 * k;
  const style = a.faceStyle;
  const lashCol = "#1a1412";
  const browCol = shade(a.hairColor || "#2c221e", -0.22);

  const eyeXs = profile ? [cx + fx * 1.4 * k] : [cx - 6.6 * k, cx + 6.6 * k];

  // Soft curved forehead contact shadow under the bangs (blends hair cleanly onto the face)
  if (!profile) {
    const fg = ctx.createLinearGradient(cx, hy - R * 0.65, cx, eyeY - 3.5 * k);
    fg.addColorStop(0, "rgba(74,40,30,0.22)");
    fg.addColorStop(1, "rgba(74,40,30,0)");
    ctx.fillStyle = fg;
    ell(ctx, cx, hy - R * 0.35, R * 0.78, R * 0.36);
    ctx.fill();
  }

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

  const hasCustomGlasses = Boolean(a.glasses && a.glasses !== "none");
  if (style === "cool" && !hasCustomGlasses) {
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
    const eyeCol = a.eyeColor || "#4a2a18";
    eyeXs.forEach((ex, idx) => {
      const rx = (style === "expressive" || style === "starry" || style === "surprised" ? 3.3 : 3.0) * k * (profile ? 0.85 : 1);
      const ry = (style === "fierce" || style === "sleepy" ? 2.1 : style === "surprised" || style === "starry" ? 3.1 : 2.8) * k;
      if (style === "dreamy" || style === "happy") {
        ctx.strokeStyle = "#3a2822";
        ctx.lineWidth = 1.85 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.8 * k, 3.0 * k, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        return;
      }
      if (style === "wink" && idx === 1) {
        ctx.strokeStyle = "#3a2822";
        ctx.lineWidth = 1.85 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex + 2.4 * k, eyeY - 1.4 * k);
        ctx.lineTo(ex - 2.0 * k, eyeY + 0.2 * k);
        ctx.lineTo(ex + 2.4 * k, eyeY + 1.8 * k);
        ctx.stroke();
        return;
      }
      ell(ctx, ex, eyeY, rx * 1.06, ry * 0.98);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#3a2822";
      ctx.lineWidth = 1.1 * k;
      ctx.stroke();
      const irisR = Math.min(rx * 0.80, ry * 0.92);
      ell(ctx, ex + fx * 0.35 * k, eyeY + 0.1 * k, irisR, irisR * 1.04);
      ctx.fillStyle = eyeCol;
      ctx.fill();
      const pScale = style === "surprised" ? 0.40 : 0.54;
      ell(ctx, ex + fx * 0.35 * k, eyeY + 0.1 * k, irisR * pScale, irisR * pScale);
      ctx.fillStyle = "#16100e";
      ctx.fill();
      ctx.strokeStyle = "#3a2822";
      ctx.lineWidth = 1.85 * k;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - rx * 1.08, eyeY - ry * 0.15);
      ctx.quadraticCurveTo(ex, eyeY - ry * 1.25, ex + rx * 1.08, eyeY - ry * 0.15);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ell(ctx, ex - irisR * 0.30, eyeY - irisR * 0.32, (style === "starry" ? 1.05 : 0.82) * k, (style === "starry" ? 1.05 : 0.82) * k);
      ctx.fill();
    });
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
  const facialHair: FacialHairId = a.facialHair ?? "none";
  if (facialHair !== "none") {
    drawFacialHairLower(ctx, facialHair, a.hairColor || "#2c221e", hx, hy, R, fx, profile, cx, eyeY, mx, my);
  }
  const lipCol = shade(skin, -0.34);
  ctx.lineWidth = 1.45 * k;
  ctx.strokeStyle = lipCol;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#3a2822";
  if (style === "pout") {
    ctx.beginPath();
    ctx.arc(mx, my + 2.2 * k, 2.2 * k, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
  } else if (style === "cat-smile") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.8 * k, my - 0.2 * k);
    ctx.quadraticCurveTo(mx - 1.4 * k, my + 1.8 * k, mx, my + 0.2 * k);
    ctx.quadraticCurveTo(mx + 1.4 * k, my + 1.8 * k, mx + 2.8 * k, my - 0.2 * k);
    ctx.stroke();
  } else if (style === "surprised") {
    ctx.fillStyle = "#8f2d3a";
    ell(ctx, mx, my + 0.6 * k, 1.3 * k, 1.6 * k);
    ctx.fill();
    ctx.stroke();
  } else if (style === "happy" || style === "starry" || style === "expressive") {
    ctx.beginPath();
    ctx.moveTo(mx - 3.0 * k, my - 0.4 * k);
    ctx.quadraticCurveTo(mx, my + 2.8 * k, mx + 3.0 * k, my - 0.4 * k);
    ctx.stroke();
  } else if (style === "fierce") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.6 * k, my + 0.6 * k);
    ctx.quadraticCurveTo(mx, my - 0.5 * k, mx + 2.6 * k, my + 0.6 * k);
    ctx.stroke();
  } else if (style === "smirk" || style === "cool") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.4 * k, my + 0.3 * k);
    ctx.quadraticCurveTo(mx + 0.4 * k, my + 0.8 * k, mx + 2.8 * k, my - 0.8 * k);
    ctx.stroke();
  } else if (style === "sleepy") {
    ctx.beginPath();
    ctx.moveTo(mx - 2.0 * k, my + 0.2 * k);
    ctx.lineTo(mx + 2.0 * k, my + 0.2 * k);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mx - 2.6 * k, my);
    ctx.quadraticCurveTo(mx, my + 1.6 * k, mx + 2.6 * k, my);
    ctx.stroke();
  }

  if (facialHair !== "none") {
    drawFacialHairUpper(ctx, facialHair, a.hairColor || "#2c221e", R, fx, profile, mx, my);
  }
}

// ---------- facial hair (jaw/chin layer under mouth + mustache layer over upper lip) ----------
function drawFacialHairLower(
  ctx: Ctx,
  style: FacialHairId,
  hairCol: string,
  hx: number,
  hy: number,
  R: number,
  fx: number,
  profile: boolean,
  cx: number,
  eyeY: number,
  mx: number,
  my: number
) {
  const k = R / HR;
  const beardCol = shade(hairCol, -0.06);
  const beardDark = shade(hairCol, -0.26);
  const strandCol = hexLum(hairCol) < 0.14 ? shade(hairCol, 0.22) : shade(hairCol, -0.34);
  const hrx = R * (profile ? 0.9 : 0.94);
  const hry = R * 1.05;

  ctx.save();
  if (style === "stubble") {
    ctx.fillStyle = beardCol;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    if (profile) {
      ctx.moveTo(cx + fx * 1.5 * k, eyeY + 5.8 * k);
      ctx.quadraticCurveTo(cx + fx * 6.4 * k, hy + hry * 0.96, mx - fx * 3.8 * k, hy + hry * 1.02);
      ctx.quadraticCurveTo(hx - fx * 3.5 * k, hy + hry * 0.85, hx - fx * 3.2 * k, eyeY + 4.5 * k);
    } else {
      ctx.moveTo(hx - hrx * 0.86, eyeY + 4.2 * k);
      ctx.bezierCurveTo(hx - hrx * 0.82, hy + hry * 0.92, hx - hrx * 0.35, hy + hry * 1.08, hx, hy + hry * 1.07);
      ctx.bezierCurveTo(hx + hrx * 0.35, hy + hry * 1.08, hx + hrx * 0.82, hy + hry * 0.92, hx + hrx * 0.86, eyeY + 4.2 * k);
      ctx.quadraticCurveTo(cx, my + 2.8 * k, hx - hrx * 0.86, eyeY + 4.2 * k);
    }
    ctx.closePath();
    ctx.fill();
    // Fine textured stubble ticks along jawline
    ctx.strokeStyle = beardDark;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 0.75 * k;
    ctx.lineCap = "round";
    const xs = profile ? [-2, 0, 2, 4] : [-8, -5, -2.5, 0, 2.5, 5, 8];
    for (const ox of xs) {
      const px = mx + ox * k;
      const py = my + (3.2 - Math.abs(ox) * 0.14) * k;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 0.3 * k, py + 1.1 * k);
      ctx.stroke();
    }
  } else if (style === "goatee") {
    const gPath = () => {
      ctx.beginPath();
      if (profile) {
        ctx.moveTo(mx + fx * 3.6 * k, my - 1.2 * k);
        ctx.quadraticCurveTo(mx + fx * 4.5 * k, my + 4.8 * k, mx + fx * 0.8 * k, hy + hry * 1.08);
        ctx.quadraticCurveTo(mx - fx * 2.2 * k, hy + hry * 1.02, mx - fx * 1.4 * k, my + 1.8 * k);
      } else {
        ctx.moveTo(mx - 4.8 * k, my - 0.8 * k);
        ctx.quadraticCurveTo(mx - 5.2 * k, my + 5.2 * k, mx, hy + hry * 1.1);
        ctx.quadraticCurveTo(mx + 5.2 * k, my + 5.2 * k, mx + 4.8 * k, my - 0.8 * k);
        ctx.quadraticCurveTo(mx, my + 2.4 * k, mx - 4.8 * k, my - 0.8 * k);
      }
      ctx.closePath();
    };
    gPath();
    cel(ctx, gPath, beardCol, undefined, 1.15, -0.18);
  } else if (style === "van-dyke") {
    // Pointed chin beard + soul patch (mustache drawn in upper layer)
    const vdPath = () => {
      ctx.beginPath();
      if (profile) {
        ctx.moveTo(mx + fx * 3.4 * k, my + 1.5 * k);
        ctx.lineTo(mx + fx * 4.2 * k, hy + hry * 1.16);
        ctx.lineTo(mx - fx * 0.8 * k, hy + hry * 1.04);
        ctx.closePath();
      } else {
        ctx.moveTo(mx - 3.6 * k, my + 1.9 * k);
        ctx.quadraticCurveTo(mx, my + 3.0 * k, mx + 3.6 * k, my + 1.9 * k);
        ctx.quadraticCurveTo(mx + 2.4 * k, hy + hry * 1.05, mx, hy + hry * 1.18);
        ctx.quadraticCurveTo(mx - 2.4 * k, hy + hry * 1.05, mx - 3.6 * k, my + 1.9 * k);
        ctx.closePath();
      }
    };
    vdPath();
    cel(ctx, vdPath, beardCol, undefined, 1.1, -0.2);
  } else if (style === "full-beard") {
    const fbPath = () => {
      ctx.beginPath();
      if (profile) {
        ctx.moveTo(hx - fx * 2.5 * k, eyeY + 2.2 * k);
        ctx.quadraticCurveTo(cx + fx * 3.2 * k, eyeY + 4.8 * k, mx + fx * 4.0 * k, my - 1.2 * k);
        ctx.quadraticCurveTo(mx + fx * 5.2 * k, hy + hry * 0.98, mx + fx * 0.6 * k, hy + hry * 1.16);
        ctx.quadraticCurveTo(hx - fx * 4.8 * k, hy + hry * 1.0, hx - fx * 4.2 * k, eyeY + 2.8 * k);
      } else {
        ctx.moveTo(hx - hrx * 0.94, eyeY + 2.0 * k);
        ctx.quadraticCurveTo(hx - hrx * 0.62, eyeY + 5.6 * k, mx - 4.4 * k, my - 1.0 * k);
        ctx.quadraticCurveTo(mx, my + 2.6 * k, mx + 4.4 * k, my - 1.0 * k);
        ctx.quadraticCurveTo(hx + hrx * 0.62, eyeY + 5.6 * k, hx + hrx * 0.94, eyeY + 2.0 * k);
        ctx.bezierCurveTo(hx + hrx * 0.98, hy + hry * 0.86, hx + hrx * 0.56, hy + hry * 1.16, hx, hy + hry * 1.16);
        ctx.bezierCurveTo(hx - hrx * 0.56, hy + hry * 1.16, hx - hrx * 0.98, hy + hry * 0.86, hx - hrx * 0.94, eyeY + 2.0 * k);
      }
      ctx.closePath();
    };
    fbPath();
    cel(ctx, fbPath, beardCol, () => {
      ctx.beginPath();
      ctx.rect(hx + R * 0.15, eyeY, R * 1.2, R * 1.5);
    }, 1.35, -0.2);
    // Subtle beard hair grain lines
    ctx.strokeStyle = strandCol;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 0.85 * k;
    ctx.lineCap = "round";
    for (const ox of profile ? [-1, 1.5] : [-6, -2.5, 2.5, 6]) {
      ctx.beginPath();
      ctx.moveTo(mx + ox * k, my + 2.6 * k);
      ctx.lineTo(mx + ox * 0.9 * k, hy + hry * 1.04);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFacialHairUpper(
  ctx: Ctx,
  style: FacialHairId,
  hairCol: string,
  R: number,
  fx: number,
  profile: boolean,
  mx: number,
  my: number
) {
  if (style !== "mustache" && style !== "goatee" && style !== "van-dyke" && style !== "full-beard") return;
  const k = R / HR;
  const col = shade(hairCol, -0.1);
  const w = style === "mustache" || style === "van-dyke" ? 5.6 : 4.8;
  const h = style === "mustache" ? 2.1 : 1.7;

  ctx.save();
  const mPath = () => {
    ctx.beginPath();
    if (profile) {
      ctx.moveTo(mx - fx * 0.8 * k, my - 1.6 * k);
      ctx.quadraticCurveTo(mx + fx * 3.0 * k, my - 2.6 * k, mx + fx * 5.0 * k, my - 0.5 * k);
      ctx.quadraticCurveTo(mx + fx * 2.4 * k, my - 0.6 * k, mx - fx * 0.8 * k, my - 0.5 * k);
    } else {
      ctx.moveTo(mx - w * k, my - 0.3 * k);
      ctx.quadraticCurveTo(mx - w * 0.45 * k, my - (h + 1.2) * k, mx, my - 1.5 * k);
      ctx.quadraticCurveTo(mx + w * 0.45 * k, my - (h + 1.2) * k, mx + w * k, my - 0.3 * k);
      ctx.quadraticCurveTo(mx + w * 0.4 * k, my - 0.9 * k, mx, my - 0.6 * k);
      ctx.quadraticCurveTo(mx - w * 0.4 * k, my - 0.9 * k, mx - w * k, my - 0.3 * k);
    }
    ctx.closePath();
  };
  mPath();
  cel(ctx, mPath, col, undefined, 0.9, -0.18);
  ctx.restore();
}

// ---------- accessories: glasses ----------
function drawGlasses(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, back: boolean, profile: boolean) {
  const style: GlassesId = a.glasses ?? "none";
  if (style === "none") return;
  const k = R / HR;
  const look = profile ? fx * 5.8 : fx * 2.2;
  const cx = hx + look * k;
  const eyeY = hy + 3.0 * k;

  if (back) {
    // Subtle temple tips peeking near ears from behind
    const frameCol = style === "aviators" || style === "round-wire" ? "#d4af37" : style === "cat-eye" ? "#5c1f2e" : "#262934";
    strokeLine(ctx, frameCol, 1.3 * k, [[hx - R * 0.95, eyeY - 1.0 * k], [hx - R * 0.78, eyeY - 0.5 * k]]);
    strokeLine(ctx, frameCol, 1.3 * k, [[hx + R * 0.95, eyeY - 1.0 * k], [hx + R * 0.78, eyeY - 0.5 * k]]);
    return;
  }

  ctx.save();
  const eyeXs = profile ? [cx + fx * 1.6 * k] : [cx - 6.7 * k, cx + 6.7 * k];

  if (style === "aviators") {
    const frame = "#d4af37";
    // Double brow bar & nose bridge
    if (!profile) {
      strokeLine(ctx, frame, 1.2 * k, [[cx - 3.2 * k, eyeY - 3.2 * k], [cx + 3.2 * k, eyeY - 3.2 * k]]);
      strokeLine(ctx, frame, 1.1 * k, [[cx - 1.8 * k, eyeY - 1.2 * k], [cx + 1.8 * k, eyeY - 1.2 * k]]);
    } else {
      strokeLine(ctx, frame, 1.3 * k, [[cx - fx * 3.5 * k, eyeY - 1.8 * k], [hx - fx * R * 0.3, eyeY - 0.6 * k]]);
    }
    for (const ex of eyeXs) {
      const s = profile ? fx : ex < cx ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(ex - 4.6 * k, eyeY - 2.8 * k);
      ctx.lineTo(ex + 4.6 * k, eyeY - 2.8 * k);
      ctx.bezierCurveTo(ex + 5.2 * k, eyeY + 1.6 * k, ex + (s > 0 ? 3.8 : 2.2) * k, eyeY + 4.4 * k, ex + s * 0.8 * k, eyeY + 4.2 * k);
      ctx.bezierCurveTo(ex - (s < 0 ? 3.8 : 2.2) * k, eyeY + 4.4 * k, ex - 5.2 * k, eyeY + 1.6 * k, ex - 4.6 * k, eyeY - 2.8 * k);
      ctx.closePath();
      const lg = ctx.createLinearGradient(ex, eyeY - 3 * k, ex, eyeY + 4.5 * k);
      lg.addColorStop(0, "rgba(32, 24, 18, 0.82)");
      lg.addColorStop(1, "rgba(120, 74, 34, 0.56)");
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.25 * k;
      ctx.stroke();
      // Diagonal glint
      strokeLine(ctx, "rgba(255,255,255,0.38)", 1.0 * k, [[ex - 2.6 * k, eyeY - 1.4 * k], [ex - 0.6 * k, eyeY + 1.8 * k]]);
    }
  } else if (style === "wayfarers") {
    const frame = "#181a22";
    if (!profile) {
      strokeLine(ctx, frame, 2.0 * k, [[cx - 2.2 * k, eyeY - 1.6 * k], [cx + 2.2 * k, eyeY - 1.6 * k]]);
    } else {
      strokeLine(ctx, frame, 2.1 * k, [[cx - fx * 3.5 * k, eyeY - 1.8 * k], [hx - fx * R * 0.3, eyeY - 0.4 * k]]);
    }
    for (const ex of eyeXs) {
      const w = (profile ? 8.6 : 9.8) * k;
      const h = 6.2 * k;
      rrect(ctx, ex - w / 2, eyeY - 3.0 * k, w, h, 1.8 * k);
      ctx.fillStyle = "rgba(16, 20, 30, 0.86)";
      ctx.fill();
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.85 * k;
      ctx.stroke();
      // Silver hinge rivet
      ctx.fillStyle = "#cbd5e1";
      ell(ctx, ex + (ex < cx ? -w * 0.42 : w * 0.42), eyeY - 1.8 * k, 0.65 * k, 0.65 * k);
      ctx.fill();
      // Specular glint
      strokeLine(ctx, "rgba(255,255,255,0.32)", 1.15 * k, [[ex - 2.6 * k, eyeY - 1.8 * k], [ex - 0.4 * k, eyeY + 1.8 * k]]);
    }
  } else if (style === "round-wire") {
    const frame = "#c9a459";
    if (!profile) {
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.1 * k;
      ctx.beginPath();
      ctx.arc(cx, eyeY - 0.4 * k, 2.1 * k, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      strokeLine(ctx, frame, 1.15 * k, [[cx - fx * 3.2 * k, eyeY - 0.8 * k], [hx - fx * R * 0.3, eyeY - 0.2 * k]]);
    }
    for (const ex of eyeXs) {
      const r = (profile ? 4.0 : 4.6) * k;
      ell(ctx, ex, eyeY + 0.2 * k, r, r);
      ctx.fillStyle = "rgba(224, 242, 254, 0.18)";
      ctx.fill();
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.15 * k;
      ctx.stroke();
      // Curved crystal reflection
      ctx.strokeStyle = "rgba(255,255,255,0.52)";
      ctx.lineWidth = 0.85 * k;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 0.2 * k, r * 0.68, Math.PI * 1.15, Math.PI * 1.55);
      ctx.stroke();
    }
  } else if (style === "cat-eye") {
    const frame = "#5e1d30";
    if (!profile) {
      strokeLine(ctx, frame, 1.5 * k, [[cx - 2.0 * k, eyeY - 1.2 * k], [cx + 2.0 * k, eyeY - 1.2 * k]]);
    } else {
      strokeLine(ctx, frame, 1.6 * k, [[cx - fx * 3.2 * k, eyeY - 1.8 * k], [hx - fx * R * 0.3, eyeY - 0.4 * k]]);
    }
    for (const ex of eyeXs) {
      const s = profile ? fx : ex < cx ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(ex - s * 4.4 * k, eyeY - 1.8 * k);
      ctx.quadraticCurveTo(ex + s * 1.5 * k, eyeY - 2.6 * k, ex + s * 5.6 * k, eyeY - 4.0 * k);
      ctx.quadraticCurveTo(ex + s * 5.0 * k, eyeY + 3.0 * k, ex, eyeY + 3.2 * k);
      ctx.quadraticCurveTo(ex - s * 4.6 * k, eyeY + 2.8 * k, ex - s * 4.4 * k, eyeY - 1.8 * k);
      ctx.closePath();
      ctx.fillStyle = "rgba(44, 18, 32, 0.52)";
      ctx.fill();
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.6 * k;
      ctx.stroke();
      // Gold corner accent
      ctx.fillStyle = "#f4cf6a";
      ell(ctx, ex + s * 4.9 * k, eyeY - 3.3 * k, 0.85 * k, 0.65 * k);
      ctx.fill();
    }
  } else if (style === "rimless") {
    const metal = "#cbd5e1";
    if (!profile) {
      strokeLine(ctx, metal, 1.15 * k, [[cx - 2.0 * k, eyeY - 0.9 * k], [cx + 2.0 * k, eyeY - 0.9 * k]]);
    } else {
      strokeLine(ctx, metal, 1.1 * k, [[cx - fx * 3.2 * k, eyeY - 1.0 * k], [hx - fx * R * 0.3, eyeY - 0.3 * k]]);
    }
    for (const ex of eyeXs) {
      const w = (profile ? 8.2 : 9.4) * k;
      const h = 5.4 * k;
      rrect(ctx, ex - w / 2, eyeY - 2.6 * k, w, h, 1.2 * k);
      ctx.fillStyle = "rgba(226, 232, 240, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(226, 232, 240, 0.62)";
      ctx.lineWidth = 0.85 * k;
      ctx.stroke();
      strokeLine(ctx, "rgba(255,255,255,0.52)", 0.95 * k, [[ex - 2.8 * k, eyeY - 1.6 * k], [ex - 1.0 * k, eyeY + 1.4 * k]]);
    }
  }
  ctx.restore();
}

// ---------- accessories: jewelry (neck & ear) ----------
function drawJewelryNeck(ctx: Ctx, a: AvatarConfig, fx: number, back: boolean, shoulderY: number, torsoHalf: number) {
  const style: JewelryId = a.jewelry ?? "none";
  if (style !== "gold-chain" && style !== "silver-chain" && style !== "pearl-necklace" && style !== "chain-watch" && style !== "layered-chain") return;
  const f = fx * 1.15;

  ctx.save();
  if (back) {
    // Subtle neck chain clasp on back of collar
    const col = style === "pearl-necklace" ? "#f5f1e6" : style === "silver-chain" || style === "layered-chain" ? "#dbe4ee" : "#e5b84b";
    ctx.strokeStyle = col;
    ctx.lineWidth = style === "pearl-necklace" ? 1.8 : 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, shoulderY - 1.6, 4.4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const drop = style === "pearl-necklace" ? 6.2 : style === "chain-watch" ? 7.8 : 9.0;
  const span = Math.min(torsoHalf * 0.56, 5.6);

  if (style === "pearl-necklace") {
    const count = 9;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const ang = 0.15 + t * (Math.PI - 0.3);
      const px = f + Math.cos(ang) * span;
      const py = shoulderY - 0.4 + Math.sin(ang) * drop;
      ell(ctx, px, py, 1.35, 1.35);
      ctx.fillStyle = "#f4efe4";
      ctx.fill();
      ctx.strokeStyle = "rgba(148,136,120,0.45)";
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ell(ctx, px - 0.35, py - 0.35, 0.42, 0.42);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
  } else {
    const isSilver = style === "silver-chain";
    const base = isSilver ? "#cbd5e1" : "#e0b03b";
    const hi = isSilver ? "#f8fafc" : "#fde68a";
    const dark = isSilver ? "#64748b" : "#926712";

    // Shadow under chain
    ctx.strokeStyle = "rgba(15,23,42,0.32)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(f - span, shoulderY + 0.4);
    ctx.quadraticCurveTo(f, shoulderY + drop + 1.4, f + span, shoulderY + 0.4);
    ctx.stroke();

    // Metallic Cuban link curve
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(f - span, shoulderY - 0.2);
    ctx.quadraticCurveTo(f, shoulderY + drop + 0.6, f + span, shoulderY - 0.2);
    ctx.stroke();

    ctx.strokeStyle = base;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    // Link specular glints
    ctx.fillStyle = hi;
    for (const t of [0.22, 0.38, 0.5, 0.62, 0.78]) {
      const omt = 1 - t;
      const gx = omt * omt * (f - span) + 2 * omt * t * f + t * t * (f + span);
      const gy = omt * omt * (shoulderY - 0.2) + 2 * omt * t * (shoulderY + drop + 0.6) + t * t * (shoulderY - 0.2);
      ell(ctx, gx, gy - 0.2, 0.6, 0.45);
      ctx.fill();
    }

    if (style === "layered-chain") {
      // second, longer layered chain with a small pendant
      ctx.strokeStyle = "#e0b03b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(f - span * 0.9, shoulderY + 0.6);
      ctx.quadraticCurveTo(f, shoulderY + drop + 6.2, f + span * 0.9, shoulderY + 0.6);
      ctx.stroke();
      ell(ctx, f, shoulderY + drop * 0.5 + 3.4, 1.2, 1.6);
      ctx.fillStyle = "#fde68a";
      ctx.fill();
    }
    // Sleek pendant bar for silver-chain
    if (isSilver) {
      rrect(ctx, f - 1.0, shoulderY + drop - 0.4, 2.0, 3.2, 0.6);
      ctx.fillStyle = hi;
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawJewelryEars(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, profile: boolean) {
  const style: JewelryId = a.jewelry ?? "none";
  if (style !== "hoop-earrings" && style !== "gold-studs") return;
  const k = R / HR;
  const earPoints: [number, number][] = profile
    ? [[hx - fx * R * 0.25, hy + 4.8 * k]]
    : [[hx - R * 0.94, hy + 4.8 * k], [hx + R * 0.94, hy + 4.8 * k]];

  ctx.save();
  for (const [ex, ey] of earPoints) {
    if (style === "hoop-earrings") {
      ctx.strokeStyle = "#b4821a";
      ctx.lineWidth = 1.9 * k;
      ctx.beginPath();
      ctx.arc(ex, ey + 2.0 * k, 2.6 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#f7d469";
      ctx.lineWidth = 1.15 * k;
      ctx.stroke();
    } else {
      // Gold stud with bright glint
      ell(ctx, ex, ey - 0.3 * k, 1.45 * k, 1.45 * k);
      ctx.fillStyle = "#f4c852";
      ctx.fill();
      ctx.strokeStyle = "#8a5e10";
      ctx.lineWidth = 0.6 * k;
      ctx.stroke();
      ell(ctx, ex - 0.35 * k, ey - 0.65 * k, 0.55 * k, 0.55 * k);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- accessories: hats & studio headphones ----------
function drawHat(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, back: boolean, profile: boolean) {
  const style: HatId = a.hat ?? "none";
  const k = R / HR;

  ctx.save();
  if (style === "backwards-snapback") {
    const capCol = "#24344d";
    const brimCol = "#162235";
    const underBrim = "#38bdf8";
    const accent = "#38bdf8";

    // Backwards snapback: bold, long flat visor extending BEHIND the head (-fx) with a crisp contrasting under-brim edge
    const drawBackwardsBrim = () => {
      ctx.beginPath();
      if (profile) {
        // Side/profile view (E/W): bold flat snapback bill projecting clearly backward (-fx)
        ctx.moveTo(hx - fx * 10 * k, hy - 9.4 * k);
        ctx.lineTo(hx - fx * 34.5 * k, hy - 8.2 * k);
        ctx.quadraticCurveTo(hx - fx * 35.8 * k, hy - 5.6 * k, hx - fx * 33.2 * k, hy - 4.6 * k);
        ctx.lineTo(hx - fx * 9 * k, hy - 5.8 * k);
      } else if (back) {
        // Back view (N/NE/NW): wide flat snapback bill projecting prominently toward the viewer
        const shift = -fx * 6.5 * k;
        ctx.moveTo(hx - 20.5 * k + shift * 0.45, hy - 8.2 * k);
        ctx.quadraticCurveTo(hx + shift, hy - 11.2 * k, hx + 20.5 * k + shift * 0.45, hy - 8.2 * k);
        ctx.quadraticCurveTo(hx + 21.5 * k + shift * 0.55, hy - 2.2 * k, hx + 16.5 * k + shift * 0.85, hy + 0.2 * k);
        ctx.quadraticCurveTo(hx + shift * 1.05, hy + 2.6 * k, hx - 16.5 * k + shift * 0.85, hy + 0.2 * k);
        ctx.quadraticCurveTo(hx - 21.5 * k + shift * 0.55, hy - 2.2 * k, hx - 20.5 * k + shift * 0.45, hy - 8.2 * k);
      } else if (Math.abs(fx) > 0.2) {
        // 3/4 front view (SE/SW): flat bill projects unmistakably out behind the far rear side (-fx)
        const d = -Math.sign(fx);
        ctx.moveTo(hx + d * 12 * k, hy - 9.4 * k);
        ctx.lineTo(hx + d * 29.5 * k, hy - 8.0 * k);
        ctx.quadraticCurveTo(hx + d * 30.8 * k, hy - 5.6 * k, hx + d * 28.0 * k, hy - 4.6 * k);
        ctx.lineTo(hx + d * 11 * k, hy - 5.8 * k);
      } else {
        // Pure front view (S): flat bill peeks cleanly out behind both rear edges
        ctx.moveTo(hx - 22.8 * k, hy - 8.4 * k);
        ctx.quadraticCurveTo(hx, hy - 11.5 * k, hx + 22.8 * k, hy - 8.4 * k);
        ctx.quadraticCurveTo(hx + 22.2 * k, hy - 4.8 * k, hx + 18.0 * k, hy - 4.8 * k);
        ctx.lineTo(hx - 18.0 * k, hy - 4.8 * k);
        ctx.quadraticCurveTo(hx - 22.2 * k, hy - 4.8 * k, hx - 22.8 * k, hy - 8.4 * k);
      }
      ctx.closePath();
    };

    const drawUnderBrimAccent = () => {
      ctx.save();
      ctx.strokeStyle = underBrim;
      ctx.lineWidth = 1.65 * k;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (profile) {
        ctx.moveTo(hx - fx * 15 * k, hy - 5.3 * k);
        ctx.lineTo(hx - fx * 33.4 * k, hy - 4.9 * k);
      } else if (back) {
        const shift = -fx * 6.5 * k;
        ctx.moveTo(hx - 16.5 * k + shift * 0.85, hy + 0.0 * k);
        ctx.quadraticCurveTo(hx + shift * 1.05, hy + 2.4 * k, hx + 16.5 * k + shift * 0.85, hy + 0.0 * k);
      } else if (Math.abs(fx) > 0.2) {
        const d = -Math.sign(fx);
        ctx.moveTo(hx + d * 15 * k, hy - 5.4 * k);
        ctx.lineTo(hx + d * 28.2 * k, hy - 4.9 * k);
      } else {
        ctx.moveTo(hx - 22.0 * k, hy - 5.6 * k);
        ctx.lineTo(hx - 18.0 * k, hy - 5.1 * k);
        ctx.moveTo(hx + 18.0 * k, hy - 5.1 * k);
        ctx.lineTo(hx + 22.0 * k, hy - 5.6 * k);
      }
      ctx.stroke();
      ctx.restore();
    };

    // For S / SE / SW, brim peeks behind the crown
    if (!back && !profile) {
      drawBackwardsBrim();
      cel(ctx, drawBackwardsBrim, brimCol, undefined, 1.8, -0.15);
      drawUnderBrimAccent();
    }

    // Structured 6-panel dome
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 19.2 * k, hy - 7.5 * k);
      ctx.bezierCurveTo(hx - 19.8 * k, hy - 25.0 * k, hx + 19.8 * k, hy - 25.0 * k, hx + 19.2 * k, hy - 7.5 * k);
      ctx.quadraticCurveTo(hx, hy - 5.2 * k, hx - 19.2 * k, hy - 7.5 * k);
      ctx.closePath();
    };
    crown();
    cel(ctx, crown, capCol, () => {
      ctx.beginPath();
      ctx.rect(hx + 3 * k, hy - 26 * k, 22 * k, 24 * k);
    }, 2.0, -0.22);

    // Panel seam lines & top button
    strokeLine(ctx, "rgba(255,255,255,0.16)", 0.95 * k, [[hx - 9 * k, hy - 7.6 * k], [hx - 3 * k, hy - 21.5 * k]]);
    strokeLine(ctx, "rgba(255,255,255,0.16)", 0.95 * k, [[hx + 9 * k, hy - 7.6 * k], [hx + 3 * k, hy - 21.5 * k]]);
    ell(ctx, hx, hy - 22.2 * k, 2.1 * k, 1.25 * k);
    ctx.fillStyle = accent;
    ctx.fill();

    if (back) {
      // Back view (N/NE/NW): emblem panel on rear-facing crown + prominent flat visor toward viewer
      rrect(ctx, hx - 4.0 * k - fx * 3.0 * k, hy - 15.2 * k, 8.0 * k, 4.4 * k, 1.3 * k);
      ctx.fillStyle = accent;
      ctx.fill();
      drawBackwardsBrim();
      cel(ctx, drawBackwardsBrim, brimCol, undefined, 1.8, -0.18);
      drawUnderBrimAccent();
    } else if (profile) {
      // Side/profile view (E/W): draw bold flat backwards brim projecting cleanly from rear crown
      drawBackwardsBrim();
      cel(ctx, drawBackwardsBrim, brimCol, undefined, 1.8, -0.15);
      drawUnderBrimAccent();
      // Open snapback keyhole arch & studded plastic strap on the forehead side (+fx)
      const kx = hx + fx * 13.4 * k;
      ctx.fillStyle = shade(a.skinTone || "#d89b6a", -0.05);
      ctx.beginPath();
      ctx.arc(kx, hy - 7.1 * k, 4.2 * k, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.85 * k;
      ctx.stroke();
      rrect(ctx, kx - 3.8 * k, hy - 8.4 * k, 7.6 * k, 2.3 * k, 1.0 * k);
      ctx.fillStyle = "#475569";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.8 * k;
      ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      for (const dx of [-1.8, 0, 1.8]) {
        ctx.beginPath();
        ctx.arc(kx + dx * k, hy - 7.25 * k, 0.52 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Front / 3-4 view (S/SE/SW): unmistakable open snapback keyhole cutout + studded plastic strap above forehead
      const kx = hx + fx * 4.6 * k;
      ctx.fillStyle = shade(a.skinTone || "#d89b6a", -0.05);
      ctx.beginPath();
      ctx.arc(kx, hy - 7.0 * k, 5.8 * k, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.05 * k;
      ctx.stroke();
      // Plastic snapback strap with clear studs
      rrect(ctx, kx - 6.2 * k, hy - 8.5 * k, 12.4 * k, 2.5 * k, 1.1 * k);
      ctx.fillStyle = "#475569";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.85 * k;
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      for (const dx of [-3.0, -1.0, 1.0, 3.0]) {
        ctx.beginPath();
        ctx.arc(kx + dx * k, hy - 7.25 * k, 0.58 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === "snapback" || style === "cap") {
    // Forward-facing snapback / classic baseball cap: brim projects in the facing direction
    const isClassic = style === "cap";
    const capCol = isClassic ? "#1e3354" : "#7c2d3e";
    const brimCol = isClassic ? "#16263f" : "#5b2030";
    const accent = isClassic ? "#e7e2d6" : "#f1f5f9";
    const drawForwardBrim = () => {
      ctx.beginPath();
      if (back) {
        // brim hidden behind the crown when facing away
        ctx.rect(0, 0, 0, 0);
      } else if (profile) {
        ctx.moveTo(hx + fx * 6 * k, hy - 8.6 * k);
        ctx.quadraticCurveTo(hx + fx * 20 * k, hy - 9.6 * k, hx + fx * 27.5 * k, hy - 4.6 * k);
        ctx.quadraticCurveTo(hx + fx * 18 * k, hy - 3.2 * k, hx + fx * 6 * k, hy - 5.6 * k);
      } else {
        const shift = fx * 3.0 * k;
        ctx.moveTo(hx - 17.5 * k + shift, hy - 7.6 * k);
        ctx.quadraticCurveTo(hx + shift, hy - 1.2 * k, hx + 17.5 * k + shift, hy - 7.6 * k);
        ctx.quadraticCurveTo(hx + shift, hy + (isClassic ? 0.4 : -0.4) * k, hx - 17.5 * k + shift, hy - 7.6 * k);
      }
      ctx.closePath();
    };
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 18.6 * k, hy - 7.2 * k);
      ctx.bezierCurveTo(hx - 19.2 * k, hy - (isClassic ? 22.5 : 24.5) * k, hx + 19.2 * k, hy - (isClassic ? 22.5 : 24.5) * k, hx + 18.6 * k, hy - 7.2 * k);
      ctx.quadraticCurveTo(hx, hy - 5.0 * k, hx - 18.6 * k, hy - 7.2 * k);
      ctx.closePath();
    };
    crown();
    cel(ctx, crown, capCol, () => {
      ctx.beginPath();
      ctx.rect(hx + 3 * k, hy - 26 * k, 22 * k, 24 * k);
    }, 2.0, -0.22);
    strokeLine(ctx, "rgba(255,255,255,0.14)", 0.95 * k, [[hx - 9 * k, hy - 7.4 * k], [hx - 3 * k, hy - 20 * k]]);
    strokeLine(ctx, "rgba(255,255,255,0.14)", 0.95 * k, [[hx + 9 * k, hy - 7.4 * k], [hx + 3 * k, hy - 20 * k]]);
    ell(ctx, hx, hy - (isClassic ? 20.4 : 21.8) * k, 1.9 * k, 1.1 * k);
    ctx.fillStyle = accent;
    ctx.fill();
    if (back) {
      // rear strap / buckle
      rrect(ctx, hx - 3.4 * k, hy - 10.6 * k, 6.8 * k, 3.4 * k, 1.0 * k);
      ctx.fillStyle = shade(capCol, -0.3);
      ctx.fill();
    } else {
      if (!profile && !isClassic) {
        // flat-brim snapback front panel emblem
        rrect(ctx, hx - 3.2 * k + fx * 2.4 * k, hy - 15.6 * k, 6.4 * k, 4.6 * k, 1.0 * k);
        ctx.fillStyle = accent;
        ctx.fill();
      }
      drawForwardBrim();
      cel(ctx, drawForwardBrim, brimCol, undefined, 1.6, -0.18);
    }
  } else if (style === "beanie") {
    const knit = "#7c2d3e";
    const dome = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 18.6 * k, hy - 6.8 * k);
      ctx.bezierCurveTo(hx - 20.5 * k, hy - 25.5 * k, hx + 20.5 * k, hy - 25.5 * k, hx + 18.6 * k, hy - 6.8 * k);
      ctx.closePath();
    };
    dome();
    cel(ctx, dome, knit, () => {
      ctx.beginPath();
      ctx.rect(hx + 3 * k, hy - 28 * k, 22 * k, 26 * k);
    }, 2.0, -0.22);

    // Subtle vertical knit ribs on crown
    ctx.strokeStyle = shade(knit, -0.28);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.05 * k;
    for (const ox of [-11, -5.5, 0, 5.5, 11]) {
      ctx.beginPath();
      ctx.moveTo(hx + ox * k, hy - 9 * k);
      ctx.quadraticCurveTo(hx + ox * 0.72 * k, hy - 17 * k, hx + ox * 0.3 * k, hy - 22.5 * k);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Folded ribbed cuff
    const cuff = () => rrect(ctx, hx - 19.6 * k, hy - 11.4 * k, 39.2 * k, 6.2 * k, 3.0 * k);
    cuff();
    cel(ctx, cuff, shade(knit, -0.08), () => {
      ctx.beginPath();
      ctx.rect(hx + 4 * k, hy - 12 * k, 18 * k, 8 * k);
    }, 1.9, -0.2);
    ctx.strokeStyle = shade(knit, -0.32);
    ctx.lineWidth = 0.9 * k;
    for (let ox = -15; ox <= 15; ox += 4.3) {
      ctx.beginPath();
      ctx.moveTo(hx + ox * k, hy - 10.8 * k);
      ctx.lineTo(hx + ox * k, hy - 5.8 * k);
      ctx.stroke();
    }
    // Woven front patch tab
    if (!back) {
      rrect(ctx, hx + 6.5 * k + fx * 1.5 * k, hy - 10.0 * k, 4.8 * k, 3.4 * k, 0.8 * k);
      ctx.fillStyle = "#e8dfd1";
      ctx.fill();
    }
  } else if (style === "bucket-hat") {
    const fabric = "#d2c3a8";
    const band = "#8b795e";
    // Sloped downward 360 brim
    const brim = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 24.5 * k, hy - 4.5 * k);
      ctx.quadraticCurveTo(hx, hy - 13.5 * k, hx + 24.5 * k, hy - 4.5 * k);
      ctx.quadraticCurveTo(hx, hy - 0.5 * k, hx - 24.5 * k, hy - 4.5 * k);
      ctx.closePath();
    };
    brim();
    cel(ctx, brim, shade(fabric, -0.14), undefined, 1.8, -0.18);

    // Tapered cylindrical crown
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 15.2 * k, hy - 19.5 * k);
      ctx.quadraticCurveTo(hx, hy - 22.2 * k, hx + 15.2 * k, hy - 19.5 * k);
      ctx.lineTo(hx + 18.2 * k, hy - 8.2 * k);
      ctx.quadraticCurveTo(hx, hy - 5.8 * k, hx - 18.2 * k, hy - 8.2 * k);
      ctx.closePath();
    };
    crown();
    cel(ctx, crown, fabric, () => {
      ctx.beginPath();
      ctx.rect(hx + 4 * k, hy - 24 * k, 20 * k, 20 * k);
    }, 1.9, -0.18);

    // Stitched hatband & brim stitch lines
    strokeLine(ctx, band, 2.2 * k, [[hx - 17.8 * k, hy - 9.0 * k], [hx, hy - 7.4 * k], [hx + 17.8 * k, hy - 9.0 * k]]);
    strokeLine(ctx, "rgba(80,68,52,0.35)", 0.85 * k, [[hx - 21.5 * k, hy - 4.9 * k], [hx, hy - 3.0 * k], [hx + 21.5 * k, hy - 4.9 * k]]);
  } else if (style === "fedora") {
    const felt = "#2b2623";
    const ribbon = "#8f2d38";
    // Wide sculpted brim
    const brim = () => ell(ctx, hx + fx * 1.4 * k, hy - 8.6 * k, 25.5 * k, 5.2 * k);
    brim();
    cel(ctx, brim, shade(felt, -0.06), undefined, 1.85, -0.2);

    // Pinched fedora crown
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - 16.5 * k, hy - 9.5 * k);
      ctx.lineTo(hx - 13.8 * k, hy - 21.5 * k);
      ctx.quadraticCurveTo(hx - 6 * k, hy - 23.2 * k, hx, hy - 20.6 * k);
      ctx.quadraticCurveTo(hx + 6 * k, hy - 23.2 * k, hx + 13.8 * k, hy - 21.5 * k);
      ctx.lineTo(hx + 16.5 * k, hy - 9.5 * k);
      ctx.quadraticCurveTo(hx, hy - 7.4 * k, hx - 16.5 * k, hy - 9.5 * k);
      ctx.closePath();
    };
    crown();
    cel(ctx, crown, felt, () => {
      ctx.beginPath();
      ctx.rect(hx + 3 * k, hy - 24 * k, 18 * k, 18 * k);
    }, 1.9, -0.24);

    // Grosgrain ribbon band
    ctx.strokeStyle = ribbon;
    ctx.lineWidth = 3.0 * k;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx - 15.8 * k, hy - 10.6 * k);
    ctx.quadraticCurveTo(hx, hy - 8.8 * k, hx + 15.8 * k, hy - 10.6 * k);
    ctx.stroke();
  }
  // Studio headphones are never wearable: drawn only while the Aura is at the Studio PC.
  ctx.restore();
}

/** Studio over-ear headphones, shown only while this Aura is at the Studio PC creating music. */
function drawStudioPcHeadphones(ctx: Ctx, hx: number, hy: number, R: number, fx: number, back: boolean, profile: boolean) {
  ctx.save();
  drawHeadphones(ctx, hx, hy, R, fx, back, profile);
  ctx.restore();
}

// ---------- headwear helpers ----------
function isCoveringHat(hat?: HatId): boolean {
  return hat === "snapback" || hat === "backwards-snapback" || hat === "cap" || hat === "beanie" || hat === "bucket-hat" || hat === "fedora";
}

/**
 * Clip region keeping only hair at/below the hat band line. The band follows the head's curve
 * (lower at the sides) so side hair never pokes past the hat crown edge, while sideburns, bangs
 * and lower long/bob/ponytail hair below the band stay intact. Caller must ctx.restore().
 */
function beginHatHairClip(ctx: Ctx, hx: number, hy: number, R: number) {
  const k = R / HR;
  const yMid = hy - R * 0.3; // band line at the centre of the face
  const ySide = hy - R * 0.12; // band dips lower toward the temples / sides
  const W = 140;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(hx - W, ySide + 2 * k);
  ctx.lineTo(hx - W, 220);
  ctx.lineTo(hx + W, 220);
  ctx.lineTo(hx + W, ySide + 2 * k);
  ctx.quadraticCurveTo(hx + R * 1.05, ySide, hx + R * 0.72, yMid + R * 0.05);
  ctx.quadraticCurveTo(hx, yMid - R * 0.06, hx - R * 0.72, yMid + R * 0.05);
  ctx.quadraticCurveTo(hx - R * 1.05, ySide, hx - W, ySide + 2 * k);
  ctx.closePath();
  ctx.clip();
}

/** Soft contact shadow cast by the hat brim/band onto the forehead and lower hair beneath it. */
function drawHatContactShadow(ctx: Ctx, a: AvatarConfig, hx: number, hy: number, R: number, fx: number, back: boolean, profile: boolean) {
  const k = R / HR;
  const hat = a.hat ?? "none";
  const bandY = hat === "bucket-hat" ? hy - 1.2 * k : hat === "fedora" ? hy - 4.2 * k : hy - 5.0 * k;
  const halfW = hat === "bucket-hat" ? 21 * k : hat === "fedora" ? 19 * k : 17.5 * k;
  ctx.save();
  // keep the shadow on the head/hair only (not floating beside the head)
  ctx.beginPath();
  ctx.ellipse(hx, hy + 0.5 * k, R * (profile ? 1.25 : 1.3), R * 1.35, 0, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(0, bandY - 1 * k, 0, bandY + 6.5 * k);
  g.addColorStop(0, back ? "rgba(4,6,12,0.42)" : "rgba(20,10,8,0.40)");
  g.addColorStop(1, "rgba(4,6,12,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(hx - halfW, bandY - 1.5 * k);
  ctx.quadraticCurveTo(hx + fx * 1.5 * k, bandY + 1.6 * k, hx + halfW, bandY - 1.5 * k);
  ctx.lineTo(hx + halfW, bandY + 6.5 * k);
  ctx.lineTo(hx - halfW, bandY + 6.5 * k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Perspective-aware over-ear studio headphones for all 8 facings. */
function drawHeadphones(ctx: Ctx, hx: number, hy: number, R: number, fx: number, back: boolean, profile: boolean) {
  const k = R / HR;
  const shell = "#1e2430";
  const shellDark = "#0b0f18";
  const metal = "#94a3b8";
  const accent = "#38bdf8";
  const threeQ = !profile && Math.abs(fx) > 0.3;

  const band = (pts: Pt[], width = 3.6) => {
    ctx.lineCap = "round";
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    };
    ctx.strokeStyle = shellDark;
    ctx.lineWidth = (width + 1.8) * k;
    trace();
    ctx.stroke();
    ctx.strokeStyle = shell;
    ctx.lineWidth = width * k;
    trace();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1.0 * k;
    ctx.beginPath();
    ctx.moveTo(pts[1][0] * 0.6 + pts[0][0] * 0.4, pts[1][1] - 1.2 * k);
    ctx.quadraticCurveTo((pts[1][0] + pts[2][0]) / 2, Math.min(pts[1][1], pts[2][1]) - 1.6 * k, pts[2][0] * 0.6 + pts[3][0] * 0.4, pts[2][1] - 1.2 * k);
    ctx.stroke();
  };

  const cup = (cx: number, cy: number, rx: number, ry: number, view: "outer" | "back" | "edge", stemTop: number) => {
    if (stemTop < cy - ry * 0.4) {
      strokeLine(ctx, shellDark, 3.0 * k, [[cx, stemTop], [cx, cy - ry * 0.55]]);
      strokeLine(ctx, metal, 1.6 * k, [[cx, stemTop], [cx, cy - ry * 0.55]]);
    }
    const cupPath = () => ell(ctx, cx, cy, rx, ry);
    cupPath();
    cel(ctx, cupPath, view === "back" ? shade(shell, -0.12) : shell, () => {
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.5, cy + ry * 0.35, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    }, 1.7, -0.22);
    if (view === "edge") {
      strokeLine(ctx, "rgba(148,163,184,0.55)", 0.9 * k, [[cx, cy - ry * 0.7], [cx, cy + ry * 0.7]]);
      return;
    }
    ctx.strokeStyle = "rgba(148,163,184,0.45)";
    ctx.lineWidth = 0.8 * k;
    ell(ctx, cx, cy, rx * 0.78, ry * 0.8);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = view === "back" ? 0.7 : 1;
    ctx.lineWidth = 1.1 * k;
    ell(ctx, cx, cy, rx * 0.5, ry * 0.55);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = view === "back" ? shade(shell, 0.12) : "#0f172a";
    ell(ctx, cx, cy, rx * 0.24, ry * 0.26);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ell(ctx, cx - rx * 0.35, cy - ry * 0.45, rx * 0.2, ry * 0.12, -0.5);
    ctx.fill();
  };

  const topY = hy - R * 1.36;
  if (profile) {
    // Side profile: band curves over the crown and down the centre-side into ONE near earcup over the ear
    const ex = hx - fx * R * 0.2;
    const ey = hy + 2.4 * k;
    band([
      [hx + fx * R * 0.62, hy - R * 0.78],
      [hx + fx * R * 0.55, topY - 1 * k],
      [ex - fx * R * 0.35, topY - 1.5 * k],
      [ex, ey - 7.2 * k]
    ]);
    cup(ex, ey, 5.3 * k, 6.4 * k, "outer", ey - 7.2 * k);
    ctx.strokeStyle = metal;
    ctx.lineWidth = 1.2 * k;
    ctx.beginPath();
    ctx.arc(ex, ey - 1.2 * k, 5.6 * k, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (threeQ) {
    // 3/4 views: headband foreshortened toward the near ear, big near cup, recessed far cup at far edge
    const near = fx > 0 ? 1 : -1;
    const farX = hx - near * R * 1.02;
    const nearX = hx + near * R * 0.86;
    const cupY = hy + 2.3 * k;
    cup(farX, cupY - 0.6 * k, 2.3 * k, 5.0 * k, "edge", topY + 6 * k);
    band([
      [farX, topY + 6.5 * k],
      [farX + near * R * 0.25, topY - 2.2 * k],
      [hx + near * R * 0.75, topY - 2.4 * k],
      [nearX, cupY - 7.4 * k]
    ], 3.4);
    cup(nearX, cupY, 4.6 * k, 6.1 * k, back ? "back" : "outer", cupY - 7.2 * k);
  } else {
    // Front (S) / Back (N): symmetric arch with both cups hugging the sides
    band([
      [hx - R * 1.1, hy - 3.6 * k],
      [hx - R * 1.12, topY - 2.5 * k],
      [hx + R * 1.12, topY - 2.5 * k],
      [hx + R * 1.1, hy - 3.6 * k]
    ], back ? 3.9 : 3.6);
    if (back) {
      ctx.strokeStyle = "rgba(148,163,184,0.28)";
      ctx.lineWidth = 0.8 * k;
      ctx.beginPath();
      ctx.arc(hx, hy + 0.5 * k, R * 1.2, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    }
    for (const s of [-1, 1]) {
      cup(hx + s * R * 1.1, hy + 2.2 * k, 3.8 * k, 5.9 * k, back ? "back" : "outer", hy - 3.8 * k);
    }
  }
}

// ---------- articulated stylized hand ----------
function drawHand(ctx: Ctx, side: -1 | 1, handY: number, skin: string, openGesture: boolean, hasWatch: boolean) {
  ctx.save();
  // Wrist cuff transition + optional metallic watch on left wrist
  if (hasWatch && side === -1) {
    rrect(ctx, -2.3, handY - 3.9, 4.6, 2.2, 0.8);
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // Watch dial
    ell(ctx, 0, handY - 2.8, 1.45, 1.35);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 0.65;
    ctx.stroke();
    // Tiny hands on watch dial
    strokeLine(ctx, "#f8fafc", 0.55, [[0, handY - 2.8], [0.65, handY - 3.2]]);
  }

  // Sculpted palm & tapered fingers silhouette
  const spread = openGesture ? 1.18 : 1.0;
  const thumbSide = -side;
  const palmPath = () => {
    ctx.beginPath();
    ctx.moveTo(-1.7, handY - 2.2);
    ctx.lineTo(1.7, handY - 2.2);
    ctx.quadraticCurveTo(2.7 * spread, handY - 0.5, 2.35 * spread, handY + 1.8);
    ctx.quadraticCurveTo(1.4 * spread, handY + 3.4, 0, handY + 3.45);
    ctx.quadraticCurveTo(-1.4 * spread, handY + 3.4, -2.35 * spread, handY + 1.8);
    ctx.quadraticCurveTo(-2.7 * spread, handY - 0.5, -1.7, handY - 2.2);
    ctx.closePath();
  };
  palmPath();
  cel(ctx, palmPath, skin, () => {
    ctx.beginPath();
    ctx.rect(0.7, handY - 3.5, 4, 8);
  }, 1.45, -0.15);

  // Distinct angled thumb on the inner side
  const thumbPath = () => {
    ctx.beginPath();
    ctx.ellipse(
      thumbSide * (2.35 * spread),
      handY - 0.15,
      1.15,
      1.85,
      thumbSide * (openGesture ? -0.52 : -0.28),
      0,
      Math.PI * 2
    );
  };
  thumbPath();
  cel(ctx, thumbPath, shade(skin, 0.02), undefined, 1.25, -0.12);

  // Crisp subtle finger division lines
  const fingerCol = shade(skin, -0.32);
  ctx.strokeStyle = fingerCol;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 0.72;
  ctx.lineCap = "round";
  for (const fxOff of [-0.75 * spread, 0.15 * spread, 1.05 * spread]) {
    ctx.beginPath();
    ctx.moveTo(fxOff, handY + 1.35);
    ctx.lineTo(fxOff * (openGesture ? 1.12 : 1.0), handY + 2.95);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- modular shoe renderer ----------
function drawShoe(
  ctx: Ctx,
  style: ShoeStyle,
  lx: number,
  sy: number,
  legW: number,
  toe: number,
  shoeCol: string,
  skin: string
) {
  const soleCol = hexLum(shoeCol) > 0.65 ? "#cbd5e1" : "#f1f5f9";
  const darkSole = "#161922";
  const lineCol = seamColor(shoeCol, 0.3);

  if (style === "slides") {
    // Contoured sandal footbed + toes + wide strap
    const footPath = () => {
      rrect(ctx, lx - legW / 2 - 0.8 + Math.min(0, toe), sy + 3.2, legW + 1.8 + Math.abs(toe) * 0.9, 3.3, 1.5);
    };
    footPath();
    cel(ctx, footPath, shade(shoeCol, -0.22), undefined, 1.4);
    // bare foot / toes peeking
    const toesPath = () => {
      ell(ctx, lx + toe * 0.55, sy + 2.5, legW * 0.52, 2.2);
    };
    toesPath();
    cel(ctx, toesPath, skin, undefined, 1.1, -0.1);
    // wide padded slide strap
    const strapPath = () => {
      rrect(ctx, lx - legW / 2 - 0.2 + toe * 0.1, sy + 0.6, legW + 0.5, 3.2, 1.4);
    };
    strapPath();
    cel(ctx, strapPath, shoeCol, undefined, 1.4, -0.18);
    return;
  }

  const isBoot = style === "chelsea" || style === "platform";
  const isHigh = style === "hightops" || isBoot;
  const isPlatform = style === "platform";
  const isRunner = style === "runners";
  const topY = isHigh ? sy - 3.6 : sy - 0.8;
  const botY = isPlatform ? sy + 7.8 : isRunner ? sy + 7.4 : sy + 6.8;

  const upperPath = () => {
    ctx.beginPath();
    ctx.moveTo(lx - legW / 2 - 0.5 + Math.min(0, toe), topY + 1.2);
    ctx.lineTo(lx - legW / 2 - 0.8 + Math.min(0, toe) * 1.15, botY - 1.4);
    ctx.quadraticCurveTo(lx + toe * 0.45, botY + 0.4, lx + legW / 2 + 1.1 + Math.max(0, toe) * 1.15, botY - 1.2);
    ctx.lineTo(lx + legW / 2 + 0.5 + Math.max(0, toe), topY + 1.4);
    ctx.quadraticCurveTo(lx + legW / 2, topY, lx, topY);
    ctx.quadraticCurveTo(lx - legW / 2, topY, lx - legW / 2 - 0.5 + Math.min(0, toe), topY + 1.2);
    ctx.closePath();
  };
  upperPath();
  cel(ctx, upperPath, shoeCol, () => {
    ctx.beginPath();
    ctx.rect(lx - 12, botY - 1.6, 24, 5);
  }, 1.8, -0.18);

  if (style === "sneakers" || style === "hightops" || style === "runners" || style === "skate") {
    // Crisp contrast midsole + rubber outsole tread line + toe cap
    ctx.save();
    upperPath();
    ctx.clip();
    ctx.fillStyle = soleCol;
    ctx.fillRect(lx - 12, botY - (isRunner ? 2.7 : 2.1), 24, isRunner ? 2.9 : 2.3);
    // Distinct rubber outsole bottom edge
    ctx.fillStyle = darkSole;
    ctx.fillRect(lx - 12, botY - 0.75, 24, 1.1);
    // Subtle toe-cap highlight
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ell(ctx, lx + toe * 0.75, botY - 2.4, legW * 0.42, 1.6);
    ctx.fill();
    if (style === "hightops") {
      // Padded ankle collar stripe
      ctx.fillStyle = trimColor(shoeCol);
      ctx.fillRect(lx - 10, topY + 0.8, 20, 1.6);
    }
    if (style === "skate") {
      // Skate shoe: chunky flat vulcanized sole with contrast sidewall stripe
      ctx.fillStyle = "#e7e2d6";
      ctx.fillRect(lx - 12, botY - 2.6, 24, 2.0);
      ctx.fillStyle = shade(shoeCol, 0.3);
      ctx.fillRect(lx - 12, botY - 1.5, 24, 0.7);
    }
    if (isRunner) {
      // Sculpted midsole wave & heel air-pod accent
      ctx.fillStyle = trimColor(shoeCol);
      ell(ctx, lx - toe * 0.45, botY - 2.4, 2.3, 1.25);
      ctx.fill();
      strokeLine(ctx, seamColor(soleCol, 0.22), 0.75, [
        [lx - legW * 0.45, botY - 1.5],
        [lx + legW * 0.45 + toe * 0.4, botY - 2.0]
      ]);
    }
    ctx.restore();
    // Crisscross lace highlights
    const laceCol = hexLum(shoeCol) > 0.65 ? lineCol : "#f8fafc";
    strokeLine(ctx, laceCol, 0.85, [[lx - 1.35 + toe * 0.25, sy + 0.4], [lx + 1.35 + toe * 0.25, sy + 1.3]]);
    strokeLine(ctx, laceCol, 0.85, [[lx + 1.35 + toe * 0.25, sy + 0.4], [lx - 1.35 + toe * 0.25, sy + 1.3]]);
    if (style === "hightops") {
      strokeLine(ctx, laceCol, 0.8, [[lx - 1.2 + toe * 0.2, sy - 1.2], [lx + 1.2 + toe * 0.2, sy - 0.5]]);
    }
  } else if (style === "platform") {
    // Bold lugged platform sole + shaft pull-tab + toe seam
    ctx.save();
    upperPath();
    ctx.clip();
    ctx.fillStyle = darkSole;
    ctx.fillRect(lx - 12, botY - 3.2, 24, 3.6);
    ctx.restore();
    strokeLine(ctx, shade(darkSole, 0.3), 0.9, [
      [lx - legW / 2, botY - 3.0],
      [lx + legW / 2 + toe * 0.6, botY - 3.0]
    ]);
    // Rear shaft pull-tab loop
    strokeLine(ctx, trimColor(shoeCol), 1.3, [[lx - toe * 0.5, topY + 0.4], [lx - toe * 0.5, topY - 1.5]]);
    // Stitched boot toe cap
    strokeLine(ctx, lineCol, 0.85, [[lx - 1.6 + toe * 0.4, sy + 2.6], [lx + 1.8 + toe * 0.4, sy + 2.6]]);
  } else if (style === "chelsea") {
    // Elastic side gore panel, leather heel welt & top pull-tab
    ctx.save();
    upperPath();
    ctx.clip();
    ctx.fillStyle = darkSole;
    ctx.fillRect(lx - 12, botY - 1.7, 24, 2.0);
    ctx.fillStyle = seamColor(shoeCol, 0.24);
    rrect(ctx, lx - 1.5, topY + 1.1, 3.0, 3.8, 1.0);
    ctx.fill();
    ctx.restore();
    strokeLine(ctx, shade(shoeCol, 0.25), 1.2, [[lx - toe * 0.45, topY + 0.5], [lx - toe * 0.45, topY - 1.3]]);
  } else if (style === "loafers") {
    // Refined penny-loafer saddle strap, apron stitch & slim leather sole
    ctx.save();
    upperPath();
    ctx.clip();
    ctx.fillStyle = darkSole;
    ctx.fillRect(lx - 12, botY - 1.4, 24, 1.8);
    ctx.restore();
    strokeLine(ctx, lineCol, 1.45, [[lx - 2.1 + toe * 0.25, sy + 1.2], [lx + 2.1 + toe * 0.25, sy + 1.2]]);
    strokeLine(ctx, trimColor(shoeCol), 0.75, [[lx - 1.5 + toe * 0.35, sy + 2.7], [lx + 1.5 + toe * 0.35, sy + 2.7]]);
  }
}

/**
 * Seated legs with real bent knees. Hips rest on the cushion; thighs angle forward along the
 * facing vector (foreshortened toward/away from the viewer), knees bend, shins drop vertically
 * to shoes planted near the floor.
 */
function drawSeatedLegs(
  ctx: Ctx,
  o: {
    fx: number;
    fy: number;
    profile: boolean;
    back: boolean;
    legSpread: number;
    baseLegW: number;
    legColor: string;
    legSeam: string;
    skin: string;
    shoeCol: string;
    shoeStyle: ShoeStyle;
    bottomStyle: BottomStyle;
    isSkirt: boolean;
    isShorts: boolean;
  }
) {
  const { fx, fy, profile, legSpread, baseLegW, legColor, legSeam, skin, shoeCol, shoeStyle, bottomStyle, isSkirt, isShorts } = o;
  const hipY = -21.5;
  // Forward direction projected onto the screen: horizontal component from fx, vertical from fy (iso-compressed)
  const gx = fx;
  const gy = fy * 0.5;
  const front = fy > 0.3;
  const away = fy < -0.3;
  const thighLen = profile ? 12.5 : front ? 12.5 : away ? 8.5 : 10.5;
  const shoeY = -6.6;
  const hipDrawY = front && !profile ? hipY + 3.2 : hipY;
  const thighW = isSkirt ? 5.0 : baseLegW + 0.4;
  const shinW = isSkirt || isShorts ? 4.6 : baseLegW * 0.92;

  const limb = (x1: number, y1: number, x2: number, y2: number, w: number, col: string, shadeSide = 1) => {
    const path = () => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * (w / 2);
      const ny = (dx / len) * (w / 2);
      ctx.beginPath();
      ctx.moveTo(x1 + nx, y1 + ny);
      ctx.lineTo(x2 + nx, y2 + ny);
      ctx.arc(x2, y2, w / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
      ctx.lineTo(x1 - nx, y1 - ny);
      ctx.arc(x1, y1, w / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
      ctx.closePath();
    };
    path();
    cel(ctx, path, col, () => {
      ctx.beginPath();
      ctx.rect(Math.min(x1, x2) + (shadeSide > 0 ? w * 0.15 : -w * 2), Math.min(y1, y2) - w, w * 2.2, Math.abs(y2 - y1) + w * 2.4);
    }, 1.7, -0.16);
  };

  const sides: (-1 | 1)[] = profile ? [fx > 0 ? -1 : 1, fx > 0 ? 1 : -1] : [-1, 1];
  for (const side of sides) {
    const spread = side * legSpread * (front ? 1.12 : 1.0);
    const hipX = spread;
    // knees: forward along facing, slightly splayed
    let kneeX = hipX + gx * thighLen + side * (profile ? 0 : 1.4);
    let kneeY = hipY + gy * thighLen + (front ? 1.2 : 0);
    if (front && !profile) {
      // Front / 3-4 front: thighs angle forward toward the viewer and splay outward so the
      // bent knees read clearly below the hem, with shins dropping straight to the shoes.
      kneeX = side * (legSpread + 4.4) + gx * 3.2;
      kneeY = -12.8 + gy * 1.5;
    }
    // keep knees from dropping below the seat front unnaturally
    kneeY = Math.min(kneeY, -12.2);
    // shins drop straight down from the knee, feet slightly forward
    const footX = kneeX + gx * (profile ? 2.2 : front ? 0.6 : 1.0);
    const ankleY = shoeY - 0.6;

    // far leg in profile is slightly darker
    const far = profile && side !== (fx > 0 ? 1 : -1);
    const legCol = far ? shade(legColor, -0.14) : legColor;
    const skinCol = far ? shade(skin, -0.12) : skin;

    // shin
    if (isSkirt || isShorts) {
      limb(kneeX, kneeY + 1.5, footX, ankleY, shinW, skinCol);
    } else {
      limb(kneeX, kneeY, footX, ankleY + 0.8, shinW, legCol);
      if (bottomStyle === "joggers") {
        ctx.fillStyle = shade(legCol, -0.2);
        rrect(ctx, footX - shinW / 2 + 0.3, ankleY - 1.6, shinW - 0.6, 2.2, 1.0);
        ctx.fill();
      }
    }
    // thigh (drawn over shin top so the knee bend reads clearly)
    const thighCol = isSkirt ? skinCol : legCol;
    limb(hipX, hipDrawY, kneeX, kneeY, thighW, thighCol);
    if (isShorts) {
      // denim short covering the upper thigh
      limb(hipX, hipDrawY, hipX + (kneeX - hipX) * 0.62, hipDrawY + (kneeY - hipDrawY) * 0.62, thighW + 0.8, legCol);
    }
    // knee seam highlight
    if (!isSkirt && !away) {
      ctx.strokeStyle = legSeam;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, thighW * 0.28, 0, Math.PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // shoe planted flat on the floor, toe pointing along facing
    const toe = profile ? fx * 2.2 : fx * 1.0 + (front ? 0 : 0);
    drawShoe(ctx, shoeStyle, footX + (profile ? fx * 0.8 : 0), shoeY, baseLegW, away ? -toe * 0.4 : toe, far ? shade(shoeCol, -0.12) : shoeCol, skin);
  }

  // seated pelvis resting on the cushion, uniting the thighs at the hips
  if (!isSkirt) {
    const pelvis = () => rrect(ctx, -legSpread - baseLegW * 0.62, hipY - 4.2, (legSpread + baseLegW * 0.62) * 2, 7.4, 3.0);
    pelvis();
    cel(ctx, pelvis, legColor, () => {
      ctx.beginPath();
      ctx.rect(1.5, hipY - 5, 20, 10);
    }, 1.7);
  }
}

/** Seated arm: upper arm drops from the shoulder, elbow bends, forearm rests forward on the lap / armrest. */
function drawSeatedArm(
  ctx: Ctx,
  side: -1 | 1,
  armW: number,
  sleeveLen: number,
  sleeveShort: boolean,
  top: string,
  topSeam: string,
  topStyle: TopStyle,
  skin: string,
  hasWatch: boolean,
  fx: number,
  fy: number,
  profile: boolean
) {
  const front = fy > 0.3;
  const elbowX = side * 1.2;
  const elbowY = 11.2;
  const inward = profile ? fx * 7.6 : front ? -side * 3.6 + fx * 2.5 : -side * 2.6 + fx * 3.0;
  const wristX = elbowX + inward;
  const wristY = elbowY + (front ? 5.2 : profile ? 5.6 : 4.0);

  const seg = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    };
    ctx.lineCap = "round";
    ctx.strokeStyle = shade(col, -0.38);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = w + 1.2;
    path();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    path();
    ctx.stroke();
    ctx.strokeStyle = shade(col, -0.2);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = w * 0.32;
    ctx.beginPath();
    ctx.moveTo(x1 + w * 0.3, y1);
    ctx.lineTo(x2 + w * 0.3, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  // forearm from elbow to wrist (skin for short sleeves, otherwise sleeve fabric)
  seg(elbowX, elbowY, wristX, wristY, armW * 0.86, sleeveShort ? skin : shade(top, -0.04));
  // upper arm (always sleeved at the shoulder)
  seg(0, 0.5, elbowX, elbowY, armW, top);
  if (sleeveShort && sleeveLen < elbowY) {
    // short sleeve ends mid upper-arm: repaint lower upper arm as skin
    const t = sleeveLen / elbowY;
    seg(elbowX * t, elbowY * t, elbowX, elbowY, armW * 0.9, skin);
  }
  if (!sleeveShort && (topStyle === "bomber" || topStyle === "moto" || topStyle === "hoodie" || topStyle === "sweater")) {
    ctx.strokeStyle = shade(top, -0.26);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(wristX - (wristX - elbowX) * 0.14, wristY - (wristY - elbowY) * 0.14);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();
  } else if (sleeveShort) {
    ctx.strokeStyle = topSeam;
  }
  ctx.save();
  ctx.translate(wristX, wristY);
  ctx.rotate(Math.atan2(wristY - elbowY, wristX - elbowX) - Math.PI / 2);
  drawHand(ctx, side, 1.6, skin, false, hasWatch);
  ctx.restore();
}

// ---------- main ----------
/** 2D fallback head contours per Face Shape (right half, crown -> chin; x/y in units of head radius R). */
const FACE_SHAPE_2D: Partial<Record<HeadShape, [number, number][]>> = {
  oval: [[0, -1.1], [0.5, -1.04], [0.82, -0.78], [0.94, -0.35], [0.94, 0.05], [0.86, 0.45], [0.66, 0.8], [0.36, 1.02], [0, 1.1]],
  round: [[0, -1.0], [0.56, -0.94], [0.9, -0.66], [1.03, -0.25], [1.04, 0.12], [0.96, 0.46], [0.74, 0.74], [0.42, 0.92], [0, 0.98]],
  square: [[0, -1.08], [0.56, -1.04], [0.86, -0.82], [0.94, -0.4], [0.95, 0.05], [0.97, 0.5], [0.95, 0.82], [0.84, 1.0], [0.5, 1.05], [0, 1.06]],
  heart: [[0, -1.1], [0.56, -1.05], [0.9, -0.82], [1.02, -0.45], [1.0, -0.1], [0.86, 0.28], [0.64, 0.62], [0.38, 0.92], [0.12, 1.1], [0, 1.13]],
  diamond: [[0, -1.14], [0.36, -1.08], [0.6, -0.82], [0.82, -0.46], [1.06, -0.08], [1.0, 0.22], [0.78, 0.56], [0.5, 0.88], [0.2, 1.12], [0, 1.16]],
  long: [[0, -1.26], [0.44, -1.2], [0.68, -0.94], [0.76, -0.45], [0.77, 0.1], [0.74, 0.6], [0.66, 0.98], [0.5, 1.2], [0.26, 1.28], [0, 1.3]],
  broad: [[0, -1.08], [0.66, -1.03], [0.98, -0.78], [1.07, -0.36], [1.09, 0.05], [1.1, 0.5], [1.06, 0.84], [0.92, 1.02], [0.54, 1.07], [0, 1.08]]
};

export function drawChibiCharacter(ctx: Ctx, ch: RenderCharacter, scale = 1) {
  const a = ch.avatar;
  const c = gridToWorld(ch.x, ch.y);
  const [fx, fy] = FACING_VEC[ch.facing] ?? FACING_VEC.S;
  const back = fy < -0.3;
  const profile = Math.abs(fx) > 0.9;
  const body = BODY[a.bodySize] ?? BODY.athletic;
  const resolved = resolveAvatarOutfit(a);
  const topStyle: TopStyle = resolved.topStyle;
  const bottomStyle: BottomStyle = resolved.bottomStyle;
  const shoeStyle: ShoeStyle = resolved.shoeStyle;
  const top = resolved.topColor;
  const legColor = resolved.bottomColor;
  const shoeCol = resolved.shoeColor;
  const accent = trimColor(top);
  const topSeam = seamColor(top, 0.28);
  const legSeam = seamColor(legColor, 0.26);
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
  const sitDrop = isSitting ? 0 : 0;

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
  if (ch.moving) ctx.rotate(fx * 0.035);
  else if (isDancing) ctx.rotate(Math.sin(dancePhase) * 0.09);
  else if (isWaving) ctx.rotate(-0.04 + Math.sin(actT * 4.5) * 0.025);

  const bw = body.w;
  // Side profile (E/W): slimmer torso depth seen edge-on, with chest/back contour
  const torsoHalf = 10.6 * bw * (profile ? 0.74 : 1);
  const hipHalf = 10.0 * body.hip * (profile ? 0.78 : 1);
  const shoulderY = -42;
  const hemY = -23;
  const longCoat = topStyle === "tech";

  const R = 14.6; // expressive stylized head ~36% of standing height
  const hx = fx * (profile ? 1.8 : 0.85);
  const hy = -59.4;
  const hair: HairCtx = { hx, hy, R, color: a.hairColor, back, profile, fx, sway };

  // ---- back hair (behind body for front/side views) ----
  // Head-covering hats hide the crown: clip hair above the hat band so nothing pokes through the crown.
  const coveringHat = isCoveringHat(a.hat);
  if (coveringHat) beginHatHairClip(ctx, hx, hy, R);
  if (NEW_2D_HAIR_STYLES.has(a.hairStyle)) drawNewHair2D(ctx, hair, a.hairStyle, "back", { shade, skin });
  else drawHairBack(ctx, hair, a.hairStyle);
  if (coveringHat) ctx.restore();

  // hood resting behind neck for hoodies
  if (topStyle === "hoodie") {
    const hoodPath = () => {
      ell(ctx, fx * 0.5 - (back ? 0 : fx * 1.5), shoulderY - 1, torsoHalf * 0.94, 7.2);
    };
    hoodPath();
    cel(ctx, hoodPath, shade(top, -0.16), undefined, 2.0);
  }
  // structured high collar behind neck for tech pullover
  if (longCoat) {
    const collarPath = () => {
      poly(ctx, [[-torsoHalf * 0.72, shoulderY - 4.5], [torsoHalf * 0.72, shoulderY - 4.5], [torsoHalf * 0.85, shoulderY + 3.5], [-torsoHalf * 0.85, shoulderY + 3.5]]);
    };
    collarPath();
    cel(ctx, collarPath, shade(top, 0.1), undefined, 1.8);
  }

  // ---- legs, bottoms & shoes ----
  const legSpread = 4.5 * body.hip;
  const baseLegW = bottomStyle === "wideleg" ? 6.8 : bottomStyle === "baggy" ? 7.0 : bottomStyle === "cargo" ? 6.3 : bottomStyle === "jeans" ? 5.3 : 5.5;
  const isSkirt = bottomStyle === "skirt";
  const isShorts = bottomStyle === "shorts";

  if (isSitting) {
    drawSeatedLegs(ctx, {
      fx, fy, profile, back, legSpread, baseLegW, legColor, legSeam, skin, shoeCol, shoeStyle, bottomStyle, isSkirt, isShorts
    });
  }
  for (const side of [-1, 1] as const) {
    if (isSitting) break;
    const fwd = side * swing;
    const lift = ch.moving ? Math.max(0, fwd) * 3.2 : isDancing ? Math.max(0, fwd) * 2.4 : isSitting ? 4.5 : 0;
    const lx = side * (isSitting ? legSpread * 1.18 : legSpread) + (profile ? fx * fwd * 3.2 : fwd * 0.8) + (isSitting ? fx * 3.2 : 0);
    const legTop = hemY - 2;
    const legBot = (isSitting ? -11.5 : -5.5) - lift;
    const toe = profile ? fx * 2.2 : fx * 1.0;
    const sy = (isSitting ? -11.5 : -6.2) - lift;

    if (isSkirt) {
      // Bare legs beneath pleated skirt
      const legPath = () => {
        rrect(ctx, lx - 2.3, legTop, 4.6, legBot - legTop + 2, 2.3);
      };
      legPath();
      cel(ctx, legPath, skin, () => {
        ctx.beginPath();
        ctx.rect(lx + 0.8, legTop - 2, 5, 30);
      }, 1.8, -0.14);
    } else if (isShorts) {
      // Bare lower leg + denim short leg upper
      const barePath = () => {
        rrect(ctx, lx - 2.3, legTop + 5, 4.6, Math.max(4, legBot - legTop - 3), 2.3);
      };
      barePath();
      cel(ctx, barePath, skin, () => {
        ctx.beginPath();
        ctx.rect(lx + 0.8, legTop, 5, 30);
      }, 1.8, -0.14);
      const shortPath = () => {
        rrect(ctx, lx - 3.0, legTop - 1, 6.0, 9.2, 2.0);
      };
      shortPath();
      cel(ctx, shortPath, legColor, () => {
        ctx.beginPath();
        ctx.rect(lx + 1, legTop - 2, 6, 12);
      }, 1.8);
      // Hem cuff stitch
      strokeLine(ctx, legSeam, 1.0, [[lx - 2.6, legTop + 7.2], [lx + 2.6, legTop + 7.2]]);
    } else if (bottomStyle === "baggy") {
      // Baggy / relaxed jeans: loose straight leg with stacked cuffed hem
      const baggyPath = () => {
        ctx.beginPath();
        ctx.moveTo(lx - baseLegW * 0.5, legTop);
        ctx.lineTo(lx + baseLegW * 0.5, legTop);
        ctx.lineTo(lx + baseLegW * 0.48, legBot + 1.4);
        ctx.quadraticCurveTo(lx, legBot + 2.2, lx - baseLegW * 0.48, legBot + 1.4);
        ctx.closePath();
      };
      baggyPath();
      cel(ctx, baggyPath, legColor, () => {
        ctx.beginPath();
        ctx.rect(lx + 1.4, legTop - 2, baseLegW, 30);
      }, 1.8);
      strokeLine(ctx, legSeam, 0.9, [[lx - baseLegW * 0.18, legTop + 1.5], [lx - baseLegW * 0.22, legBot - 3.2]]);
      ctx.fillStyle = shade(legColor, -0.14);
      rrect(ctx, lx - baseLegW * 0.5, legBot - 1.4, baseLegW * 0.98, 3.0, 0.9);
      ctx.fill();
      strokeLine(ctx, legSeam, 0.9, [[lx - baseLegW * 0.46, legBot - 1.3], [lx + baseLegW * 0.44, legBot - 1.3]]);
    } else if (bottomStyle === "wideleg") {
      // Wide-leg flared trouser silhouette
      const widePath = () => {
        ctx.beginPath();
        ctx.moveTo(lx - baseLegW * 0.42, legTop);
        ctx.lineTo(lx + baseLegW * 0.42, legTop);
        ctx.lineTo(lx + baseLegW * 0.56, legBot + 2);
        ctx.lineTo(lx - baseLegW * 0.56, legBot + 2);
        ctx.closePath();
      };
      widePath();
      cel(ctx, widePath, legColor, () => {
        ctx.beginPath();
        ctx.rect(lx + 1.2, legTop - 2, baseLegW, 30);
      }, 1.8);
    } else {
      // jeans, cargo, joggers, trousers
      const legPath = () => {
        rrect(ctx, lx - baseLegW / 2, legTop, baseLegW, legBot - legTop + 2, bottomStyle === "joggers" ? 3.2 : 2.2);
      };
      legPath();
      cel(ctx, legPath, legColor, () => {
        ctx.beginPath();
        ctx.rect(lx + 1, legTop - 2, baseLegW, 30);
      }, 1.8);

      if (bottomStyle === "cargo") {
        // Sculpted outer cargo pocket on each leg
        const px = lx + side * (baseLegW * 0.36);
        const pocketPath = () => rrect(ctx, px - 1.5, legTop + 4.8, 3.0, 4.8, 1.0);
        pocketPath();
        cel(ctx, pocketPath, shade(legColor, 0.08), undefined, 1.1);
        strokeLine(ctx, legSeam, 0.9, [[px - 1.2, legTop + 6.0], [px + 1.2, legTop + 6.0]]);
      } else if (bottomStyle === "joggers") {
        // Elastic ankle cuff
        ctx.fillStyle = shade(legColor, -0.2);
        rrect(ctx, lx - baseLegW / 2 + 0.3, legBot - 1.2, baseLegW - 0.6, 2.4, 1.0);
        ctx.fill();
      } else if (bottomStyle === "trousers") {
        // Slim chinos: center crease + cuffed hem
        if (!back) strokeLine(ctx, legSeam, 0.9, [[lx + fx * 0.4, legTop + 2.5], [lx + fx * 0.4, legBot - 2.6]]);
        ctx.fillStyle = shade(legColor, -0.16);
        rrect(ctx, lx - baseLegW / 2 - 0.2, legBot - 1.6, baseLegW + 0.4, 2.4, 0.7);
        ctx.fill();
      } else if (bottomStyle === "jeans") {
        // Subtle denim hem cuff
        strokeLine(ctx, legSeam, 1.0, [[lx - baseLegW / 2 + 0.6, legBot - 0.6], [lx + baseLegW / 2 - 0.6, legBot - 0.6]]);
      }
    }

    drawShoe(ctx, shoeStyle, lx, sy, baseLegW, toe, shoeCol, skin);
  }

  // ---- waistband / pelvis / pleated skirt ----
  if (isSkirt) {
    const skirtTop = hemY - 4.5;
    const skirtBot = isSitting ? -15 : -13.5;
    const skirtPath = () => {
      ctx.beginPath();
      ctx.moveTo(-hipHalf * 0.92, skirtTop);
      ctx.lineTo(hipHalf * 0.92, skirtTop);
      ctx.lineTo(hipHalf + 3.6, skirtBot);
      ctx.quadraticCurveTo(0, skirtBot + 1.6, -hipHalf - 3.6, skirtBot);
      ctx.closePath();
    };
    skirtPath();
    cel(ctx, skirtPath, legColor, () => {
      ctx.beginPath();
      ctx.rect(hipHalf * 0.2, skirtTop - 2, hipHalf + 6, 20);
    }, 2.0);
    // Clean vertical pleat lines
    for (const p of [-0.62, -0.24, 0.24, 0.62]) {
      strokeLine(ctx, legSeam, 1.0, [
        [p * hipHalf * 0.85, skirtTop + 2],
        [p * (hipHalf + 2.6), skirtBot + 0.2]
      ]);
    }
  } else {
    // Clean waist/hip block uniting the legs (especially visible with cropped tops)
    const waistTop = topStyle === "cropped" ? -26.5 : hemY - 3.5;
    const waistPath = () => {
      rrect(ctx, -hipHalf * 0.95, waistTop, hipHalf * 1.9, hemY - waistTop + 3.2, 2.5);
    };
    waistPath();
    cel(ctx, waistPath, legColor, () => {
      ctx.beginPath();
      ctx.rect(hipHalf * 0.3, waistTop - 1, hipHalf * 1.5, 14);
    }, 1.8);
    if (!back) {
      // Crisp waistband stitch + belt & metallic buckle hint on structured bottoms
      if (bottomStyle === "jeans" || bottomStyle === "trousers" || bottomStyle === "cargo" || bottomStyle === "shorts" || bottomStyle === "wideleg") {
        ctx.fillStyle = shade(legColor, -0.26);
        ctx.fillRect(-hipHalf * 0.92, waistTop + 0.4, hipHalf * 1.84, 2.2);
        // Subtle metallic belt buckle
        rrect(ctx, fx * 0.9 - 1.5, waistTop + 0.5, 3.0, 2.0, 0.5);
        ctx.fillStyle = "#cbd5e1";
        ctx.fill();
        // Center fly seam
        strokeLine(ctx, legSeam, 0.95, [[fx * 0.9, waistTop + 2.8], [fx * 0.9, hemY + 0.5]]);
      } else if (bottomStyle === "joggers" && topStyle === "cropped") {
        strokeLine(ctx, trimColor(legColor), 1.3, [[-1.5 + fx, waistTop + 1.5], [-2.3 + fx, waistTop + 4.8]]);
        strokeLine(ctx, trimColor(legColor), 1.3, [[1.5 + fx, waistTop + 1.5], [2.3 + fx, waistTop + 4.8]]);
      }
    }
  }

  // ---- bare midriff when wearing cropped top ----
  if (topStyle === "cropped") {
    ctx.fillStyle = skin;
    ctx.fillRect(-torsoHalf * 0.78, -29.5, torsoHalf * 1.56, 3.6);
  }

  // ---- torso / top ----
  const bottom = longCoat ? -16.5 : topStyle === "cropped" ? -29 : hemY;
  const flareB = longCoat ? 2.2 : topStyle === "hoodie" || topStyle === "sweater" ? 0.6 : 0;
  const torsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(-torsoHalf - 0.6, shoulderY + 2.6);
    ctx.quadraticCurveTo(-torsoHalf + 1.2, shoulderY - 0.6, -torsoHalf * 0.42, shoulderY - 1.6);
    ctx.quadraticCurveTo(0, shoulderY - 2.6, torsoHalf * 0.42, shoulderY - 1.6);
    ctx.quadraticCurveTo(torsoHalf - 1.2, shoulderY - 0.6, torsoHalf + 0.6, shoulderY + 2.6);
    ctx.lineTo(torsoHalf + 0.4 + flareB, bottom - 3);
    ctx.quadraticCurveTo(torsoHalf + 0.4 + flareB, bottom, torsoHalf - 3 + flareB, bottom);
    ctx.lineTo(-torsoHalf + 3 - flareB, bottom);
    ctx.quadraticCurveTo(-torsoHalf - 0.4 - flareB, bottom, -torsoHalf - 0.4 - flareB, bottom - 3);
    ctx.closePath();
  };
  torsoPath();
  cel(ctx, torsoPath, top, () => {
    ctx.beginPath();
    ctx.moveTo(torsoHalf * 0.45, shoulderY - 4);
    ctx.lineTo(torsoHalf + 6, shoulderY - 4);
    ctx.lineTo(torsoHalf + 6, bottom + 4);
    ctx.lineTo(torsoHalf * 0.2, bottom + 4);
    ctx.quadraticCurveTo(torsoHalf * 0.7, (shoulderY + bottom) / 2, torsoHalf * 0.45, shoulderY - 4);
    ctx.closePath();
  }, 2.2);

  if (!back) {
    const f = fx * 1.2;
    // Subtle soft fabric drape shadow across torso
    ctx.save();
    ctx.strokeStyle = topSeam;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-torsoHalf * 0.55, shoulderY + 8);
    ctx.quadraticCurveTo(-torsoHalf * 0.15, shoulderY + 11.5, torsoHalf * 0.35, shoulderY + 9);
    ctx.stroke();
    ctx.restore();

    switch (topStyle) {
      case "tee": {
        // Double-stitched ribbed crew-neck collar & subtle hem stitch
        ctx.save();
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 0.5, 4.4, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 0.5, 5.4, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.restore();
        strokeLine(ctx, topSeam, 0.9, [[-torsoHalf + 1.8, hemY - 1.8], [torsoHalf - 1.8, hemY - 1.8]]);
        ctx.save();
        ctx.globalAlpha = 0.35;
        strokeLine(ctx, topSeam, 0.9, [[-torsoHalf * 0.5, shoulderY + 7.5], [torsoHalf * 0.45, shoulderY + 8.2]]);
        ctx.restore();
        break;
      }
      case "hoodie": {
        // Sculpted kangaroo pocket with top-stitching + ribbed hem
        ctx.fillStyle = shade(top, -0.2);
        ctx.fillRect(-torsoHalf + 0.4, hemY - 2.4, torsoHalf * 2 - 0.8, 2.3);
        ctx.beginPath();
        ctx.moveTo(-torsoHalf * 0.56, hemY - 8.4);
        ctx.lineTo(torsoHalf * 0.56, hemY - 8.4);
        ctx.lineTo(torsoHalf * 0.45, hemY - 2.2);
        ctx.lineTo(-torsoHalf * 0.45, hemY - 2.2);
        ctx.closePath();
        ctx.fillStyle = shade(top, -0.13);
        ctx.fill();
        strokeLine(ctx, topSeam, 1.15, [[-torsoHalf * 0.56, hemY - 8.4], [-torsoHalf * 0.45, hemY - 2.2]]);
        strokeLine(ctx, topSeam, 1.15, [[torsoHalf * 0.56, hemY - 8.4], [torsoHalf * 0.45, hemY - 2.2]]);
        strokeLine(ctx, topSeam, 0.9, [[-torsoHalf * 0.52, hemY - 8.4], [torsoHalf * 0.52, hemY - 8.4]]);
        // Drawstrings with metal aglet tips
        strokeLine(ctx, accent, 1.45, [[-2.3 + f, shoulderY + 2.8], [-2.8 + f, shoulderY + 9.2]]);
        strokeLine(ctx, accent, 1.45, [[2.3 + f, shoulderY + 2.8], [1.9 + f, shoulderY + 9.2]]);
        ctx.fillStyle = "#cbd5e1";
        ell(ctx, -2.8 + f, shoulderY + 9.5, 0.7, 0.9);
        ctx.fill();
        ell(ctx, 1.9 + f, shoulderY + 9.5, 0.7, 0.9);
        ctx.fill();
        break;
      }
      case "bomber": {
        // Metallic zipper track + zipper pull + ribbed hem + chest utility flap + side welt pockets
        strokeLine(ctx, shade(top, -0.35), 2.4, [[f, shoulderY + 1], [f, hemY - 3.2]]);
        strokeLine(ctx, accent, 1.35, [[f, shoulderY + 1], [f, hemY - 3.2]]);
        // Zipper pull tab
        rrect(ctx, f - 1.1, shoulderY + 3.2, 2.2, 2.6, 0.5);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        ctx.fillStyle = shade(top, -0.26);
        ctx.fillRect(-torsoHalf - 0.2, hemY - 3.4, torsoHalf * 2 + 0.4, 3.2);
        strokeLine(ctx, accent, 1.2, [[-torsoHalf + 1, hemY - 4.0], [torsoHalf - 1, hemY - 4.0]]);
        // Chest pocket flap + snap
        rrect(ctx, -torsoHalf * 0.72 + f, shoulderY + 4.2, 4.6, 3.4, 0.9);
        ctx.fillStyle = shade(top, 0.12);
        ctx.fill();
        strokeLine(ctx, accent, 0.95, [[-torsoHalf * 0.72 + f, shoulderY + 5.2], [-torsoHalf * 0.72 + f + 4.6, shoulderY + 5.2]]);
        // Diagonal side welt pockets
        strokeLine(ctx, topSeam, 1.15, [[-torsoHalf * 0.68, hemY - 5.2], [-torsoHalf * 0.38, hemY - 7.4]]);
        strokeLine(ctx, topSeam, 1.15, [[torsoHalf * 0.68, hemY - 5.2], [torsoHalf * 0.38, hemY - 7.4]]);
        break;
      }
      case "tank": {
        // Sleeveless scoop / athletic neckline + armhole curves + hem stitch
        ctx.save();
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 1.2, 4.0, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.lineWidth = 1.0;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(-torsoHalf - 0.4, shoulderY + 2.8);
        ctx.quadraticCurveTo(-torsoHalf + 3.2, shoulderY + 5.5, -torsoHalf + 2.6, shoulderY + 10.5);
        ctx.moveTo(torsoHalf + 0.4, shoulderY + 2.8);
        ctx.quadraticCurveTo(torsoHalf - 3.2, shoulderY + 5.5, torsoHalf - 2.6, shoulderY + 10.5);
        ctx.stroke();
        ctx.restore();
        strokeLine(ctx, topSeam, 0.9, [[-torsoHalf + 1.8, hemY - 1.8], [torsoHalf - 1.8, hemY - 1.8]]);
        break;
      }
      case "overshirt": {
        // Open layered shirt over a contrasting crew tee
        const under = hexLum(top) > 0.55 ? "#334155" : "#ebe6dc";
        const vPath = () => poly(ctx, [[-3.6 + f, shoulderY - 0.8], [3.6 + f, shoulderY - 0.8], [2.2 + f, hemY], [-2.2 + f, hemY]]);
        vPath();
        ctx.fillStyle = under;
        ctx.fill();
        ctx.save();
        ctx.strokeStyle = seamColor(under, 0.3);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 0.6, 3.0, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.restore();
        strokeLine(ctx, shade(top, -0.3), 1.6, [[-3.6 + f, shoulderY - 0.4], [-2.4 + f, hemY]]);
        strokeLine(ctx, shade(top, -0.3), 1.6, [[3.6 + f, shoulderY - 0.4], [2.4 + f, hemY]]);
        const lCol = () => poly(ctx, [[-3.6 + f, shoulderY - 0.6], [-7.2 + f, shoulderY + 1.2], [-4.6 + f, shoulderY + 5.2], [-2.6 + f, shoulderY + 2.4]]);
        lCol();
        cel(ctx, lCol, shade(top, 0.12), undefined, 1.0);
        const rCol = () => poly(ctx, [[3.6 + f, shoulderY - 0.6], [7.2 + f, shoulderY + 1.2], [4.6 + f, shoulderY + 5.2], [2.6 + f, shoulderY + 2.4]]);
        rCol();
        cel(ctx, rCol, shade(top, 0.12), undefined, 1.0);
        for (const by of [shoulderY + 8.5, shoulderY + 13.0]) {
          ell(ctx, -3.9 + f, by, 0.75, 0.75);
          ctx.fillStyle = shade(top, -0.35);
          ctx.fill();
        }
        rrect(ctx, torsoHalf * 0.3 + f, shoulderY + 8.0, 4.0, 4.2, 0.7);
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        break;
      }
      case "buttondown": {
        // Crisp pointed collar + button placket
        strokeLine(ctx, shade(top, -0.28), 1.9, [[f, shoulderY + 3.6], [f, hemY - 1.2]]);
        const blCol = () => poly(ctx, [[-0.4 + f, shoulderY - 0.6], [-5.4 + f, shoulderY - 0.2], [-2.2 + f, shoulderY + 4.6], [f, shoulderY + 3.4]]);
        blCol();
        cel(ctx, blCol, shade(top, 0.16), undefined, 1.0);
        const brCol = () => poly(ctx, [[0.4 + f, shoulderY - 0.6], [5.4 + f, shoulderY - 0.2], [2.2 + f, shoulderY + 4.6], [f, shoulderY + 3.4]]);
        brCol();
        cel(ctx, brCol, shade(top, 0.16), undefined, 1.0);
        for (const by of [shoulderY + 6.4, shoulderY + 10.2, shoulderY + 14.0, shoulderY + 17.6]) {
          ell(ctx, f + 1.3, by, 0.75, 0.75);
          ctx.fillStyle = "#f4efe6";
          ctx.fill();
        }
        rrect(ctx, -torsoHalf * 0.74 + f, shoulderY + 7.4, 4.0, 4.2, 0.7);
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        break;
      }
      case "linen": {
        // Open resort collar with folded lapels, placket & 3 mother-of-pearl buttons + chest pocket
        const vPath = () => poly(ctx, [[-4.4 + f, shoulderY - 0.5], [4.4 + f, shoulderY - 0.5], [f, shoulderY + 6.8]]);
        vPath();
        cel(ctx, vPath, skin, undefined, 1.15);
        // Folded collar lapels
        strokeLine(ctx, topSeam, 1.25, [[-4.4 + f, shoulderY - 0.5], [-6.2 + f, shoulderY + 4.2], [f, shoulderY + 6.8]]);
        strokeLine(ctx, topSeam, 1.25, [[4.4 + f, shoulderY - 0.5], [6.2 + f, shoulderY + 4.2], [f, shoulderY + 6.8]]);
        strokeLine(ctx, topSeam, 1.2, [[f, shoulderY + 6.8], [f, hemY - 1.5]]);
        for (const by of [shoulderY + 9.0, shoulderY + 12.8, shoulderY + 16.4]) {
          ell(ctx, f + 1.8, by, 0.85, 0.85);
          ctx.fillStyle = "#f4efe6";
          ctx.fill();
        }
        rrect(ctx, -torsoHalf * 0.72 + f, shoulderY + 7.2, 4.2, 4.4, 0.8);
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        break;
      }
      case "sweater": {
        // Chunky ribbed crew neck, woven cable/knit texture lines & ribbed waist cuff
        ctx.save();
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 0.4, 4.6, 0.12, Math.PI - 0.12);
        ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 0.95;
        for (const ky of [shoulderY + 5.8, shoulderY + 10.0, shoulderY + 14.0]) {
          ctx.beginPath();
          ctx.moveTo(-torsoHalf + 2.2, ky);
          ctx.lineTo(torsoHalf - 2.2, ky);
          ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = shade(top, -0.22);
        ctx.fillRect(-torsoHalf + 0.5, hemY - 3.0, torsoHalf * 2 - 1, 2.8);
        break;
      }
      case "moto": {
        // Asymmetric metallic zip track + pull + notched lapel with silver snaps + zipped pocket
        strokeLine(ctx, shade(top, -0.35), 2.3, [[-torsoHalf * 0.36 + f, shoulderY + 1], [torsoHalf * 0.26 + f, hemY - 1]]);
        strokeLine(ctx, accent, 1.35, [[-torsoHalf * 0.36 + f, shoulderY + 1], [torsoHalf * 0.26 + f, hemY - 1]]);
        const lapelPath = () => poly(ctx, [[-torsoHalf + 0.8, shoulderY], [-1.8 + f, shoulderY + 1], [-torsoHalf * 0.42 + f, shoulderY + 7.4], [-torsoHalf + 0.8, shoulderY + 5.4]]);
        lapelPath();
        cel(ctx, lapelPath, shade(top, 0.15), undefined, 1.2);
        // Silver lapel snap stud
        ell(ctx, -torsoHalf * 0.72 + f * 0.4, shoulderY + 4.0, 0.85, 0.85);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        // Diagonal zip pocket
        strokeLine(ctx, accent, 1.25, [[torsoHalf * 0.18 + f, hemY - 6.8], [torsoHalf * 0.72 + f, hemY - 4.8]]);
        break;
      }
      case "cropped": {
        // Ribbed scoop neckline, subtle princess seam lines & elastic hem
        ctx.save();
        ctx.strokeStyle = topSeam;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.arc(f, shoulderY - 0.8, 4.6, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.restore();
        strokeLine(ctx, topSeam, 0.8, [[-torsoHalf * 0.45, shoulderY + 4.5], [-torsoHalf * 0.4, bottom - 2.0]]);
        strokeLine(ctx, topSeam, 0.8, [[torsoHalf * 0.45, shoulderY + 4.5], [torsoHalf * 0.4, bottom - 2.0]]);
        strokeLine(ctx, topSeam, 1.2, [[-torsoHalf + 1.8, bottom - 1.5], [torsoHalf - 1.8, bottom - 1.5]]);
        break;
      }
      case "blazer": {
        // Tailored inner shirt + sculpted notched lapels + breast welt pocket + twin buttons + hip flap pockets
        const shirtCol = hexLum(top) > 0.55 ? "#1e293b" : "#ebe6dc";
        poly(ctx, [[-4.2 + f, shoulderY - 0.5], [4.2 + f, shoulderY - 0.5], [1.4 + f, shoulderY + 11.5], [-1.4 + f, shoulderY + 11.5]]);
        ctx.fillStyle = shirtCol;
        ctx.fill();
        const lPath = () => poly(ctx, [[-5.8 + f, shoulderY - 0.5], [-1.2 + f, shoulderY + 1], [-2.3 + f, shoulderY + 11.5], [-7.4 + f, shoulderY + 6]]);
        lPath();
        cel(ctx, lPath, shade(top, -0.1), undefined, 1.2);
        const rPath = () => poly(ctx, [[5.8 + f, shoulderY - 0.5], [1.2 + f, shoulderY + 1], [2.3 + f, shoulderY + 11.5], [7.4 + f, shoulderY + 6]]);
        rPath();
        cel(ctx, rPath, shade(top, -0.1), undefined, 1.2);
        // Breast pocket square hint
        strokeLine(ctx, shirtCol, 1.5, [[torsoHalf * 0.25 + f, shoulderY + 5.8], [torsoHalf * 0.65 + f, shoulderY + 5.8]]);
        // Twin blazer buttons
        for (const by of [shoulderY + 13.0, hemY - 3.6]) {
          ell(ctx, f, by, 1.05, 1.05);
          ctx.fillStyle = topSeam;
          ctx.fill();
        }
        // Hip flap pockets
        strokeLine(ctx, topSeam, 1.1, [[-torsoHalf * 0.78, hemY - 4.8], [-torsoHalf * 0.28, hemY - 4.8]]);
        strokeLine(ctx, topSeam, 1.1, [[torsoHalf * 0.28, hemY - 4.8], [torsoHalf * 0.78, hemY - 4.8]]);
        break;
      }
      case "tech": {
        // Storm-flap diagonal zip track + pull, welded chest cargo pocket & matte panel seam
        strokeLine(ctx, shade(top, -0.3), 2.2, [[f + 2, shoulderY + 1], [f - 1, bottom - 1.2]]);
        strokeLine(ctx, accent, 1.35, [[f + 2, shoulderY + 1], [f - 1, bottom - 1.2]]);
        rrect(ctx, f + 0.8, shoulderY + 3.0, 2.0, 2.5, 0.5);
        ctx.fillStyle = accent;
        ctx.fill();
        strokeLine(ctx, topSeam, 1.15, [[-torsoHalf + 3, shoulderY + 7.2], [-torsoHalf + 3, bottom - 3.2]]);
        rrect(ctx, torsoHalf * 0.2 + f, -29.0, 5.4, 4.2, 1);
        ctx.fillStyle = shade(top, 0.14);
        ctx.fill();
        strokeLine(ctx, topSeam, 1.0, [[torsoHalf * 0.2 + f, -27.8], [torsoHalf * 0.2 + f + 5.4, -27.8]]);
        break;
      }
    }
  } else {
    // Clean back-of-top yoke & seam details
    strokeLine(ctx, topSeam, 0.9, [[-torsoHalf * 0.72, shoulderY + 3.6], [torsoHalf * 0.72, shoulderY + 3.6]]);
    if (topStyle === "hoodie") {
      strokeLine(ctx, topSeam, 1.4, [[-torsoHalf * 0.58, shoulderY + 5.4], [torsoHalf * 0.58, shoulderY + 5.4]]);
    } else if (topStyle === "tech") {
      strokeLine(ctx, accent, 1.5, [[0, shoulderY + 2], [0, bottom - 2]]);
    } else if (topStyle === "bomber" || topStyle === "moto") {
      strokeLine(ctx, topSeam, 1.3, [[-torsoHalf + 1.8, hemY - 3.8], [torsoHalf - 1.8, hemY - 3.8]]);
    } else if (topStyle === "blazer") {
      strokeLine(ctx, topSeam, 1.1, [[0, shoulderY + 5], [0, hemY - 1.5]]);
    } else if (topStyle === "sweater") {
      ctx.fillStyle = shade(top, -0.2);
      ctx.fillRect(-torsoHalf + 0.5, hemY - 2.8, torsoHalf * 2 - 1, 2.6);
    } else if (topStyle === "buttondown" || topStyle === "overshirt") {
      strokeLine(ctx, topSeam, 1.2, [[-torsoHalf * 0.6, shoulderY + 1.2], [0, shoulderY + 3.4], [torsoHalf * 0.6, shoulderY + 1.2]]);
    }
  }

  // ---- neck jewelry (draped naturally over top collar/chest) ----
  drawJewelryNeck(ctx, a, fx, back, shoulderY, torsoHalf);

  // ---- arms ----
  const sleeveShort = topStyle === "tee" || topStyle === "linen" || topStyle === "cropped" || topStyle === "tank" || topStyle === "overshirt";
  const sleeveless = topStyle === "tank";
  const armSwing = swing * 3.2;
  const armW = 4.6;
  const fullArmLen = 15.2;
  const sleeveLen = sleeveless ? 1.6 : sleeveShort ? 6.8 : fullArmLen;
  const hasWatch = a.jewelry === "chain-watch" || a.jewelry === "watch";
  const drawArm = (side: -1 | 1) => {
    const ax = side * (torsoHalf + armW * 0.42);
    const ay = shoulderY + 1.5 + side * armSwing * 0.5 - (isHopping ? hopWave * 1.8 : 0);
    let tilt = side * 0.18 + side * armSwing * 0.03;
    if (isWaving && side === 1) {
      tilt = -2.45 + Math.sin(actT * 10.5) * 0.42;
    } else if (isDancing) {
      const groove = Math.sin(dancePhase + (side > 0 ? 0 : Math.PI));
      tilt = side * (0.45 - groove * 1.55);
    } else if (isHopping) {
      // Both arms raised joyfully high in the air in an energetic overhead V-shape celebration pose!
      tilt = -side * (2.38 + hopWave * 0.4);
    } else if (isSitting) {
      // relaxed: elbows tucked, forearms angled forward/inward resting on the lap / armrests
      tilt = -side * 0.34;
    }
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(tilt);

    if (isSitting && !(isWaving && side === 1)) {
      drawSeatedArm(ctx, side, armW, sleeveLen, sleeveShort, top, topSeam, topStyle, skin, hasWatch, fx, fy, profile);
      ctx.restore();
      return;
    }

    if (sleeveShort) {
      // Bare forearm beneath short sleeve
      const forearmPath = () => rrect(ctx, -armW * 0.42, sleeveLen - 1.5, armW * 0.84, fullArmLen - sleeveLen + 2.2, armW * 0.4);
      forearmPath();
      cel(ctx, forearmPath, skin, () => {
        ctx.beginPath();
        ctx.rect(side > 0 ? 0.5 : -armW, sleeveLen - 2, armW, fullArmLen);
      }, 1.6, -0.14);
    }

    const sleevePath = () => rrect(ctx, -armW / 2, 0, armW, sleeveLen, armW / 2);
    sleevePath();
    cel(ctx, sleevePath, sleeveless ? skin : top, () => {
      ctx.beginPath();
      ctx.rect(side > 0 ? 0.6 : -armW, -2, armW, sleeveLen + 4);
    }, 1.9);

    // Sleeve cuff / rib transition
    if (sleeveless) {
      // bare shoulders
    } else if (topStyle === "bomber" || topStyle === "moto" || topStyle === "hoodie" || topStyle === "sweater") {
      ctx.fillStyle = shade(top, -0.26);
      ctx.fillRect(-armW / 2 + 0.5, sleeveLen - 2.7, armW - 1.0, 2.2);
    } else {
      strokeLine(ctx, topSeam, 0.9, [[-armW / 2 + 0.6, sleeveLen - 1.0], [armW / 2 - 0.6, sleeveLen - 1.0]]);
    }

    // Articulated stylized hand
    const handY = fullArmLen + 2.1;
    const openGesture = isHopping || (isWaving && side === 1);
    drawHand(ctx, side, handY, skin, openGesture, hasWatch);
    ctx.restore();
  };

  if (profile) {
    ctx.save();
    ctx.translate(-fx * 2, 0);
    drawArm(fx > 0 ? -1 : 1);
    ctx.restore();
  } else {
    drawArm(-1);
    drawArm(1);
  }

  // ---- neck & head ----
  rrect(ctx, -3.1, shoulderY - 8.6, 6.2, 10.6, 2.4);
  ctx.fillStyle = shade(skin, -0.12);
  ctx.fill();

  // ears
  if (!profile) {
    for (const s of [-1, 1]) {
      const earPath = () => ell(ctx, hx + s * R * 0.92, hy + 2.5, 2.2, 3.0);
      earPath();
      cel(ctx, earPath, skin, undefined, 1.8, -0.1);
    }
  }
  if (!profile) drawJewelryEars(ctx, a, hx, hy, R, fx, profile);

  // sculpted head
  const hrx = R * (profile ? 0.9 : 0.94);
  const hry = R * 1.05;
  const profileHeadPath = () => {
    // Authored facing right (+x); mirrored for W. Units are fractions of R.
    const d = fx >= 0 ? 1 : -1;
    const P = (x: number, y: number): [number, number] => [hx + d * x * R, hy + y * R];
    const C = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => {
      const a = P(x1, y1), b = P(x2, y2), c = P(x, y);
      ctx.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]);
    };
    const Q = (x1: number, y1: number, x: number, y: number) => {
      const a = P(x1, y1), c = P(x, y);
      ctx.quadraticCurveTo(a[0], a[1], c[0], c[1]);
    };
    const st = P(-0.9, -0.12);
    ctx.beginPath();
    ctx.moveTo(st[0], st[1]);
    // rounded cranium over the crown to the forehead
    // Crown height matches the normal (front) head top (~1.0 R above centre) so the skull never pokes
    // out above side-profile hair or hat crowns.
    C(-0.98, -0.92, -0.5, -1.06, 0.08, -1.02);
    C(0.52, -0.99, 0.8, -0.9, 0.8, -0.6);
    // subtle forehead slope down to the brow ridge
    Q(0.8, -0.4, 0.78, -0.26);
    // brow ridge, nose bridge sloping out to the protruding nose tip
    Q(0.8, -0.12, 0.86, 0.0);
    Q(0.98, 0.16, 1.12, 0.3);
    // underside of the nose to the nostril / philtrum
    Q(1.02, 0.4, 0.84, 0.4);
    // upper lip, mouth notch, lower lip
    Q(0.92, 0.48, 0.88, 0.55);
    Q(0.82, 0.6, 0.88, 0.65);
    // chin contour
    Q(0.9, 0.8, 0.72, 0.93);
    // jaw sweeping back to the neck
    Q(0.42, 1.08, 0.02, 1.07);
    Q(-0.45, 1.04, -0.76, 0.66);
    // back of skull
    Q(-0.92, 0.3, -0.9, -0.12);
    ctx.closePath();
  };
  const faceShape: HeadShape = a.headShape ?? "oval";
  const shapedHeadPath = () => {
    // Right-half outline from crown top down to chin bottom, fractions of R: [x, y]
    const half = FACE_SHAPE_2D[faceShape] ?? FACE_SHAPE_2D.oval!;
    const pts: [number, number][] = [];
    for (const [x, y] of half) pts.push([hx + x * R, hy + y * R]);
    for (let i = half.length - 2; i >= 1; i--) pts.push([hx - half[i][0] * R, hy + half[i][1] * R]);
    ctx.beginPath();
    // smooth closed curve through midpoints
    const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const m0 = mid(pts[pts.length - 1], pts[0]);
    ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const m = mid(p, q);
      ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    ctx.closePath();
  };
  const headPath = profile ? profileHeadPath : faceShape !== "oval" && FACE_SHAPE_2D[faceShape] ? shapedHeadPath : () => {
    ctx.beginPath();
    ctx.moveTo(hx - hrx, hy - 1);
    ctx.bezierCurveTo(hx - hrx, hy - hry * 1.25, hx + hrx, hy - hry * 1.25, hx + hrx, hy - 1);
    ctx.bezierCurveTo(hx + hrx * 1.0, hy + hry * 0.75, hx + hrx * 0.6, hy + hry * 1.05, hx, hy + hry * 1.05);
    ctx.bezierCurveTo(hx - hrx * 0.6, hy + hry * 1.05, hx - hrx * 1.0, hy + hry * 0.75, hx - hrx, hy - 1);
    ctx.closePath();
  };
  headPath();
  cel(ctx, headPath, skin, () => {
    ctx.beginPath();
    ctx.ellipse(hx + hrx * 0.85, hy + hry * 0.75, hrx * 0.8, hry * 0.85, 0, 0, Math.PI * 2);
  }, 2.2, -0.13);

  if (profile) {
    // visible side-profile ear on the side of the head (slightly behind centre, toward the back)
    const ex = hx - fx * R * 0.2;
    const ey = hy + R * 0.2;
    const earPath = () => ell(ctx, ex, ey, R * 0.19, R * 0.27);
    earPath();
    cel(ctx, earPath, shade(skin, -0.04), undefined, 1.5, -0.1);
    ctx.strokeStyle = shade(skin, -0.3);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(ex + fx * R * 0.02, ey + R * 0.02, R * 0.09, R * 0.15, 0, -Math.PI * 0.5, Math.PI * 0.6);
    ctx.stroke();
    drawJewelryEars(ctx, a, hx, hy, R, fx, profile);
  }

  if (!back) {
    if (profile) drawProfileFace(ctx, a, hx, hy, R, fx, skin);
    else drawFace(ctx, a, hx, hy, R, fx, profile, skin);
  }

  // ---- top & back-of-head hair ----
  if (coveringHat) beginHatHairClip(ctx, hx, hy, R);
  if (NEW_2D_HAIR_STYLES.has(a.hairStyle)) drawNewHair2D(ctx, hair, a.hairStyle, "top", { shade, skin });
  else drawHairTop(ctx, hair, a.hairStyle);
  if (a.hairStyle === "buns" && !back) {
    const b1 = () => puff(ctx, hx - R * 0.9, hy - R * 0.92, R * 0.48, R * 0.46, 8);
    b1();
    cel(ctx, b1, a.hairColor, undefined, 2.0);
    const b2 = () => puff(ctx, hx + R * 0.9, hy - R * 0.92, R * 0.48, R * 0.46, 8);
    b2();
    cel(ctx, b2, a.hairColor, undefined, 2.0);
  }
  if (coveringHat) ctx.restore();

  // ---- eyewear & headwear accessories ----
  drawGlasses(ctx, a, hx, hy, R, fx, back, profile);
  drawHat(ctx, a, hx, hy, R, fx, back, profile);
  if (ch.isAtStudioPc) drawStudioPcHeadphones(ctx, hx, hy, R, fx, back, profile);
  if (coveringHat) drawHatContactShadow(ctx, a, hx, hy, R, fx, back, profile);

  // near arm for profile
  if (profile) {
    ctx.save();
    ctx.translate(fx * 1.5, 0);
    drawArm(fx > 0 ? 1 : -1);
    ctx.restore();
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
