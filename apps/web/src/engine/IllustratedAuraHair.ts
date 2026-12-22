import { HairStyle } from "@studiofeed/shared";
import { INK, TurnaroundView, luminance, rgba, shade } from "./IllustratedAuraColor";

export interface HairDrawSpec {
  style: HairStyle;
  color: string;
  hx: number;
  hy: number;
  rx: number;
  ry: number;
  view: TurnaroundView;
  coveringHat: boolean;
  strokeWidth: number;
}

/** Normalize legacy hair style IDs to their illustrated archetypes while preserving distinct looks. */
function canonicalStyle(style: HairStyle): string {
  switch (style) {
    case "fade": return "french-crop";
    case "wavy": return "messy-fringe";
    case "long": return "wavy-layers";
    case "buns": return "space-buns";
    case "bob": return "blunt-bob";
    case "ponytail": return "high-ponytail";
    case "slick": return "slick-undercut";
    default: return style;
  }
}

/** Create a smooth multi-tone vertical hair fill gradient (luminous crown -> rich base -> soft shaded tips). */
function hairGradient(ctx: CanvasRenderingContext2D, color: string, topY: number, botY: number): CanvasGradient {
  const lum = luminance(color);
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  const topTint = lum < 0.16 ? 0.18 : 0.12;
  const botShade = lum < 0.16 ? -0.22 : -0.18;
  g.addColorStop(0, shade(color, topTint));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, botShade));
  return g;
}

/** Fill and stroke a hair shape with soft inner shading and crisp warm dark-brown outline. */
function fillAndOutlineHair(
  ctx: CanvasRenderingContext2D,
  buildPath: () => void,
  color: string,
  topY: number,
  botY: number,
  strokeWidth: number,
  withHighlight = true,
  hx = 0,
  hy = -170,
  rx = 44,
  ry = 42
) {
  ctx.save();
  buildPath();
  ctx.fillStyle = hairGradient(ctx, color, topY, botY);
  ctx.fill();

  // Clip inside hair for soft cel-shading & anime crown highlight
  ctx.save();
  ctx.clip();

  // Soft bottom-right shadow band
  const shGrad = ctx.createLinearGradient(hx - rx, topY, hx + rx * 1.1, botY);
  shGrad.addColorStop(0, "rgba(0,0,0,0)");
  shGrad.addColorStop(0.68, "rgba(0,0,0,0)");
  shGrad.addColorStop(1, rgba(shade(color, -0.42), 0.34));
  ctx.fillStyle = shGrad;
  ctx.fillRect(hx - rx * 2.5, topY - 20, rx * 5, botY - topY + 60);

  if (withHighlight) {
    // Delicate glossy anime crown shimmer arcs (painterly, soft, never a heavy bar)
    const lum = luminance(color);
    const hlAlpha = lum < 0.18 ? 0.20 : lum > 0.75 ? 0.30 : 0.24;
    const hlColor = rgba(shade(color, 0.72), hlAlpha);
    ctx.fillStyle = hlColor;
    ctx.beginPath();
    ctx.ellipse(hx - rx * 0.34, hy - ry * 0.58, rx * 0.22, ry * 0.075, -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + rx * 0.26, hy - ry * 0.60, rx * 0.18, ry * 0.065, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba("#ffffff", lum < 0.18 ? 0.10 : 0.18);
    ctx.beginPath();
    ctx.ellipse(hx - rx * 0.36, hy - ry * 0.60, rx * 0.10, ry * 0.032, -0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Crisp outer hand-drawn ink outline
  buildPath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

/** Draw subtle hand-drawn strand lines inside hair (never heavy black seams). */
function drawStrandHints(
  ctx: CanvasRenderingContext2D,
  color: string,
  strokes: Array<[number, number, number, number, number, number]>,
  width: number
) {
  ctx.save();
  ctx.strokeStyle = rgba(shade(color, -0.45), 0.38);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  for (const [x1, y1, cx, cy, x2, y2] of strokes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Helper to draw a fluffy scalloped cloud/afro/curl silhouette. */
function traceCloudPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  bump: number,
  phase = 0
) {
  ctx.beginPath();
  const steps = lobes * 2;
  for (let i = 0; i <= steps; i++) {
    const a0 = (i / steps) * Math.PI * 2 + phase;
    const a1 = ((i + 0.5) / steps) * Math.PI * 2 + phase;
    const a2 = ((i + 1) / steps) * Math.PI * 2 + phase;
    const rOuter = 1 + bump;
    const rInner = 1 - bump * 0.38;
    const x0 = cx + Math.cos(a0) * rx * rInner;
    const y0 = cy + Math.sin(a0) * ry * rInner;
    const xc = cx + Math.cos(a1) * rx * rOuter;
    const yc = cy + Math.sin(a1) * ry * rOuter;
    const x2 = cx + Math.cos(a2) * rx * rInner;
    const y2 = cy + Math.sin(a2) * ry * rInner;
    if (i === 0) ctx.moveTo(x0, y0);
    if (i < steps) ctx.quadraticCurveTo(xc, yc, x2, y2);
  }
  ctx.closePath();
}

/**
 * PASS 1: Back hair layer drawn BEHIND the body and head.
 * Gives effortless flowing silhouettes (long wavy layers, pigtails, braids, afro, ponytail, dreads, nape tufts).
 */
export function drawIllustratedHairBack(ctx: CanvasRenderingContext2D, spec: HairDrawSpec) {
  const { color, hx, hy, rx, ry, view, strokeWidth } = spec;
  const st = canonicalStyle(spec.style);
  if (st === "bald" || st === "buzz") return;

  const isSide = view === "side";
  const isBack = view === "back" || view === "backThreeQuarter";

  // 1. Long flowing styles (wavy-layers, big-curls, blunt-bob)
  if (st === "wavy-layers") {
    if (isSide) {
      // Side profile flowing back hair draping over shoulder
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 0.12, hy - ry * 0.92);
        ctx.bezierCurveTo(hx - rx * 1.15, hy - ry * 0.72, hx - rx * 1.24, hy + ry * 0.48, hx - rx * 1.05, hy + ry * 1.55);
        ctx.quadraticCurveTo(hx - rx * 0.62, hy + ry * 1.82, hx - rx * 0.25, hy + ry * 1.58);
        ctx.quadraticCurveTo(hx - rx * 0.05, hy + ry * 1.78, hx + rx * 0.22, hy + ry * 1.38);
        ctx.bezierCurveTo(hx + rx * 0.32, hy + ry * 0.65, hx + rx * 0.28, hy - ry * 0.35, hx - rx * 0.12, hy - ry * 0.92);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, shade(color, -0.06), hy - ry, hy + ry * 1.8, strokeWidth, false, hx, hy, rx, ry);
      return;
    }
    if (!isBack) {
      // Front & 3/4 flowing blonde/colored hair framing both shoulders with soft wavy tips (Image 1!)
      const shift = view === "threeQuarter" ? -rx * 0.14 : 0;
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 1.06 + shift, hy - ry * 0.25);
        ctx.bezierCurveTo(hx - rx * 1.22 + shift, hy + ry * 0.55, hx - rx * 1.36 + shift, hy + ry * 1.18, hx - rx * 1.28 + shift, hy + ry * 1.52);
        ctx.quadraticCurveTo(hx - rx * 0.96 + shift, hy + ry * 1.48, hx - rx * 0.78 + shift, hy + ry * 1.76);
        ctx.quadraticCurveTo(hx - rx * 0.32 + shift, hy + ry * 1.62, hx + shift, hy + ry * 1.72);
        ctx.quadraticCurveTo(hx + rx * 0.38 + shift, hy + ry * 1.62, hx + rx * 0.78 + shift, hy + ry * 1.76);
        ctx.quadraticCurveTo(hx + rx * 0.98 + shift, hy + ry * 1.48, hx + rx * 1.28 + shift, hy + ry * 1.52);
        ctx.bezierCurveTo(hx + rx * 1.36 + shift, hy + ry * 1.18, hx + rx * 1.22 + shift, hy + ry * 0.55, hx + rx * 1.06 + shift, hy - ry * 0.25);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, shade(color, -0.07), hy - ry * 0.3, hy + ry * 1.8, strokeWidth, false, hx, hy, rx, ry);
      drawStrandHints(ctx, color, [
        [hx - rx * 0.95 + shift, hy + ry * 0.55, hx - rx * 1.08 + shift, hy + ry * 1.05, hx - rx * 1.12 + shift, hy + ry * 1.42],
        [hx + rx * 0.95 + shift, hy + ry * 0.55, hx + rx * 1.08 + shift, hy + ry * 1.05, hx + rx * 1.12 + shift, hy + ry * 1.42],
      ], strokeWidth * 0.55);
    }
    return;
  }

  if (st === "big-curls") {
    const shift = isSide ? -rx * 0.25 : view === "threeQuarter" ? -rx * 0.12 : 0;
    const build = () => traceCloudPath(ctx, hx + shift, hy + ry * 0.35, rx * (isSide ? 1.12 : 1.36), ry * 1.28, 12, 0.13, 0.2);
    fillAndOutlineHair(ctx, build, shade(color, -0.06), hy - ry, hy + ry * 1.65, strokeWidth, false, hx, hy, rx, ry);
    return;
  }

  if (st === "afro") {
    const shift = isSide ? -rx * 0.16 : 0;
    const build = () => traceCloudPath(ctx, hx + shift, hy - ry * 0.16, rx * (isSide ? 1.32 : 1.48), ry * 1.36, 16, 0.085, 0.1);
    fillAndOutlineHair(ctx, build, color, hy - ry * 1.55, hy + ry * 1.15, strokeWidth, true, hx + shift, hy - ry * 0.2, rx * 1.2, ry * 1.15);
    return;
  }

  if (st === "blunt-bob") {
    if (!isBack) {
      const shift = isSide ? -rx * 0.18 : view === "threeQuarter" ? -rx * 0.1 : 0;
      const w = isSide ? rx * 0.95 : rx * 1.18;
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - w + shift, hy - ry * 0.2);
        ctx.quadraticCurveTo(hx - w * 1.06 + shift, hy + ry * 0.65, hx - w * 0.94 + shift, hy + ry * 1.12);
        ctx.lineTo(hx + w * 0.94 + shift, hy + ry * 1.12);
        ctx.quadraticCurveTo(hx + w * 1.06 + shift, hy + ry * 0.65, hx + w + shift, hy - ry * 0.2);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, shade(color, -0.08), hy - ry * 0.2, hy + ry * 1.15, strokeWidth, false, hx, hy, rx, ry);
    }
    return;
  }

  if (st === "twin-pigtails") {
    const drawTail = (side: -1 | 1, ox: number, scaleX: number) => {
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx + ox, hy - ry * 0.35);
        ctx.bezierCurveTo(
          hx + ox + side * rx * 0.68 * scaleX, hy - ry * 0.22,
          hx + ox + side * rx * 0.78 * scaleX, hy + ry * 0.85,
          hx + ox + side * rx * 0.42 * scaleX, hy + ry * 1.55
        );
        ctx.quadraticCurveTo(
          hx + ox + side * rx * 0.12 * scaleX, hy + ry * 1.38,
          hx + ox + side * rx * 0.08 * scaleX, hy + ry * 0.78
        );
        ctx.quadraticCurveTo(hx + ox - side * rx * 0.05, hy + ry * 0.15, hx + ox, hy - ry * 0.35);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 0.4, hy + ry * 1.55, strokeWidth, false, hx, hy, rx, ry);
    };
    if (isSide) {
      drawTail(-1, -rx * 0.55, 0.95);
    } else {
      drawTail(-1, -rx * 0.88, 1);
      drawTail(1, rx * 0.88, 1);
    }
    return;
  }

  if (st === "twin-braids") {
    const drawBraid = (ox: number) => {
      for (let i = 0; i < 4; i++) {
        const by = hy + ry * (0.28 + i * 0.32);
        const brx = rx * (0.24 - i * 0.02);
        const bry = ry * 0.21;
        const build = () => {
          ctx.beginPath();
          ctx.ellipse(hx + ox, by, brx, bry, 0, 0, Math.PI * 2);
        };
        fillAndOutlineHair(ctx, build, shade(color, i % 2 === 0 ? 0 : -0.08), by - bry, by + bry, strokeWidth * 0.92, false, hx, hy, rx, ry);
      }
      // Tapered tail tip
      const buildTip = () => {
        ctx.beginPath();
        ctx.moveTo(hx + ox - rx * 0.12, hy + ry * 1.46);
        ctx.quadraticCurveTo(hx + ox, hy + ry * 1.82, hx + ox + rx * 0.12, hy + ry * 1.46);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, buildTip, shade(color, -0.1), hy + ry * 1.4, hy + ry * 1.85, strokeWidth * 0.85, false, hx, hy, rx, ry);
    };
    if (isSide) {
      drawBraid(-rx * 0.62);
    } else {
      drawBraid(-rx * 0.86);
      drawBraid(rx * 0.86);
    }
    return;
  }

  if (st === "high-ponytail") {
    const px = isSide ? hx - rx * 0.68 : view === "threeQuarter" ? hx - rx * 0.42 : hx + rx * 0.12;
    const py = hy - ry * 1.18;
    const dir = isSide ? -1 : view === "threeQuarter" ? -0.95 : 0.88;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.18, py + ry * 0.12);
      ctx.bezierCurveTo(
        px + dir * rx * 0.78, py - ry * 0.52,
        px + dir * rx * 1.48, py + ry * 0.42,
        px + dir * rx * 1.18, py + ry * 1.72
      );
      ctx.quadraticCurveTo(
        px + dir * rx * 0.62, py + ry * 1.38,
        px + dir * rx * 0.48, py + ry * 0.36
      );
      ctx.quadraticCurveTo(px + dir * rx * 0.18, py + ry * 0.18, px - rx * 0.18, py + ry * 0.12);
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, color, py - ry * 0.5, py + ry * 1.75, strokeWidth, true, px, py, rx, ry);
    return;
  }

  if (st === "dreads" || st === "braids") {
    const count = isSide ? 5 : 7;
    const spread = isSide ? rx * 0.85 : rx * 1.05;
    const startX = isSide ? hx - rx * 0.88 : hx - spread;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const lx = startX + t * spread * (isSide ? 1.15 : 2);
      const len = ry * (st === "dreads" ? 1.35 : 1.18) + Math.sin(i * 1.7) * ry * 0.12;
      const w = rx * (st === "dreads" ? 0.15 : 0.115);
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(lx - w, hy - ry * 0.1);
        ctx.quadraticCurveTo(lx - w * 1.1, hy + len * 0.55, lx - w * 0.7, hy + len);
        ctx.quadraticCurveTo(lx, hy + len + ry * 0.12, lx + w * 0.7, hy + len);
        ctx.quadraticCurveTo(lx + w * 1.1, hy + len * 0.55, lx + w, hy - ry * 0.1);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, shade(color, i % 2 === 0 ? -0.05 : -0.13), hy - ry * 0.1, hy + len + 8, strokeWidth * 0.85, false, hx, hy, rx, ry);
    }
    return;
  }

  // Medium-length / layered nape backing for front/3/4
  if ((st === "medium-flow" || st === "layered-mop" || st === "wavy-curtains") && !isBack) {
    const shift = isSide ? -rx * 0.22 : 0;
    const w = isSide ? rx * 0.85 : rx * 1.06;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(hx - w + shift, hy);
      ctx.quadraticCurveTo(hx - w * 1.08 + shift, hy + ry * 0.72, hx - w * 0.72 + shift, hy + ry * 1.05);
      ctx.lineTo(hx + w * 0.72 + shift, hy + ry * 1.05);
      ctx.quadraticCurveTo(hx + w * 1.08 + shift, hy + ry * 0.72, hx + w + shift, hy);
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, shade(color, -0.12), hy, hy + ry * 1.1, strokeWidth * 0.9, false, hx, hy, rx, ry);
  }
}

/**
 * PASS 2: Main crown, bangs, side locks, buns, and back-of-head hair drawn IN FRONT of the head.
 */
export function drawIllustratedHairFront(ctx: CanvasRenderingContext2D, spec: HairDrawSpec) {
  const { color, hx, hy, rx, ry, view, coveringHat, strokeWidth } = spec;
  const st = canonicalStyle(spec.style);
  if (st === "bald") return;

  ctx.save();
  if (coveringHat) {
    // Softly clip upper crown so hair never pokes above/through a hat, while preserving bangs & lower hair
    ctx.beginPath();
    ctx.rect(hx - rx * 2.5, hy - ry * 0.52, rx * 5, ry * 3.5);
    ctx.clip();
  }

  // Completely shaven / buzz cut
  if (st === "buzz") {
    const build = () => {
      ctx.beginPath();
      if (view === "back" || view === "backThreeQuarter") {
        ctx.ellipse(hx, hy - ry * 0.08, rx * 1.01, ry * 0.98, 0, Math.PI * 0.85, Math.PI * 2.15);
        ctx.quadraticCurveTo(hx, hy + ry * 0.72, hx - rx * 0.88, hy + ry * 0.42);
      } else if (view === "side") {
        ctx.arc(hx, hy - ry * 0.04, rx * 0.99, Math.PI * 0.72, Math.PI * 1.88);
        ctx.quadraticCurveTo(hx + rx * 0.35, hy - ry * 0.35, hx - rx * 0.12, hy + ry * 0.15);
        ctx.quadraticCurveTo(hx - rx * 0.45, hy + ry * 0.55, hx - rx * 0.62, hy + ry * 0.72);
      } else {
        ctx.ellipse(hx, hy - ry * 0.16, rx * 1.01, ry * 0.86, 0, Math.PI * 1.04, Math.PI * 1.96);
        ctx.quadraticCurveTo(hx, hy - ry * 0.42, hx - rx * 0.99, hy - ry * 0.05);
      }
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, color, hy - ry, hy + ry * 0.7, strokeWidth * 0.85, false, hx, hy, rx, ry);
    ctx.restore();
    return;
  }

  // Afro front hairline / crown highlight (back pass already drew full halo!)
  if (st === "afro") {
    if (view === "back" || view === "backThreeQuarter") {
      const build = () => traceCloudPath(ctx, hx, hy - ry * 0.14, rx * 1.44, ry * 1.34, 16, 0.085, 0.1);
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.5, hy + ry * 1.15, strokeWidth, true, hx, hy - ry * 0.2, rx * 1.2, ry * 1.15);
    } else if (view === "side") {
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx + rx * 0.78, hy - ry * 0.55);
        ctx.quadraticCurveTo(hx + rx * 0.35, hy - ry * 0.32, hx + rx * 0.12, hy - ry * 0.02);
        ctx.quadraticCurveTo(hx - rx * 0.22, hy + ry * 0.58, hx - rx * 0.82, hy + ry * 0.78);
        ctx.bezierCurveTo(hx - rx * 1.35, hy + ry * 0.35, hx - rx * 1.32, hy - ry * 1.05, hx - rx * 0.18, hy - ry * 1.35);
        ctx.quadraticCurveTo(hx + rx * 0.65, hy - ry * 1.22, hx + rx * 0.78, hy - ry * 0.55);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.4, hy + ry * 0.85, strokeWidth, true, hx, hy - ry * 0.2, rx, ry);
    } else {
      // Soft curly top fringe curving across forehead without covering eyes
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 0.96, hy - ry * 0.25);
        ctx.quadraticCurveTo(hx - rx * 0.65, hy - ry * 0.45, hx - rx * 0.36, hy - ry * 0.32);
        ctx.quadraticCurveTo(hx, hy - ry * 0.52, hx + rx * 0.36, hy - ry * 0.32);
        ctx.quadraticCurveTo(hx + rx * 0.65, hy - ry * 0.45, hx + rx * 0.96, hy - ry * 0.25);
        ctx.quadraticCurveTo(hx + rx * 0.92, hy - ry * 1.08, hx, hy - ry * 1.15);
        ctx.quadraticCurveTo(hx - rx * 0.92, hy - ry * 1.08, hx - rx * 0.96, hy - ry * 0.25);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.2, hy - ry * 0.2, strokeWidth * 0.9, true, hx, hy - ry * 0.2, rx, ry);
    }
    ctx.restore();
    return;
  }

  // Mohawk crest!
  if (st === "mohawk") {
    if (view === "side") {
      // Dramatic side-profile spiky crest running from forehead to nape!
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx + rx * 0.68, hy - ry * 0.68);
        ctx.quadraticCurveTo(hx + rx * 0.82, hy - ry * 1.38, hx + rx * 0.32, hy - ry * 1.56);
        ctx.quadraticCurveTo(hx + rx * 0.05, hy - ry * 1.72, hx - rx * 0.28, hy - ry * 1.58);
        ctx.quadraticCurveTo(hx - rx * 0.88, hy - ry * 1.52, hx - rx * 1.18, hy - ry * 1.02);
        ctx.quadraticCurveTo(hx - rx * 1.28, hy - ry * 0.25, hx - rx * 0.95, hy + ry * 0.62);
        ctx.quadraticCurveTo(hx - rx * 0.62, hy + ry * 0.22, hx - rx * 0.58, hy - ry * 0.45);
        ctx.quadraticCurveTo(hx - rx * 0.05, hy - ry * 0.95, hx + rx * 0.68, hy - ry * 0.68);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.75, hy + ry * 0.65, strokeWidth, true, hx, hy - ry * 0.5, rx, ry);
    } else {
      const shift = view === "threeQuarter" ? rx * 0.14 : view === "backThreeQuarter" ? -rx * 0.14 : 0;
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 0.34 + shift, hy - ry * 0.58);
        ctx.quadraticCurveTo(hx - rx * 0.45 + shift, hy - ry * 1.48, hx - rx * 0.16 + shift, hy - ry * 1.66);
        ctx.quadraticCurveTo(hx + shift, hy - ry * 1.82, hx + rx * 0.18 + shift, hy - ry * 1.64);
        ctx.quadraticCurveTo(hx + rx * 0.46 + shift, hy - ry * 1.45, hx + rx * 0.34 + shift, hy - ry * 0.58);
        ctx.quadraticCurveTo(hx + shift, hy - ry * 0.42, hx - rx * 0.34 + shift, hy - ry * 0.58);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.8, hy - ry * 0.4, strokeWidth, true, hx + shift, hy - ry * 0.6, rx * 0.5, ry);
    }
    ctx.restore();
    return;
  }

  // BACK VIEW & BACK-3/4 VIEW (full lush back-of-head hair!)
  if (view === "back" || view === "backThreeQuarter") {
    const isLong = st === "wavy-layers" || st === "big-curls";
    const isBob = st === "blunt-bob";
    const isMed = st === "medium-flow" || st === "layered-mop" || st === "wavy-curtains";
    const shift = view === "backThreeQuarter" ? -rx * 0.08 : 0;

    if (isLong) {
      // Match Image 1's gorgeous blonde back view!
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 1.02 + shift, hy - ry * 0.42);
        ctx.bezierCurveTo(hx - rx * 0.92 + shift, hy - ry * 1.24, hx + rx * 0.92 + shift, hy - ry * 1.24, hx + rx * 1.02 + shift, hy - ry * 0.42);
        ctx.bezierCurveTo(hx + rx * 1.22 + shift, hy + ry * 0.48, hx + rx * 1.32 + shift, hy + ry * 1.12, hx + rx * 1.24 + shift, hy + ry * 1.56);
        ctx.quadraticCurveTo(hx + rx * 0.88 + shift, hy + ry * 1.52, hx + rx * 0.68 + shift, hy + ry * 1.78);
        ctx.quadraticCurveTo(hx + rx * 0.28 + shift, hy + ry * 1.62, hx + shift, hy + ry * 1.76);
        ctx.quadraticCurveTo(hx - rx * 0.28 + shift, hy + ry * 1.62, hx - rx * 0.68 + shift, hy + ry * 1.78);
        ctx.quadraticCurveTo(hx - rx * 0.88 + shift, hy + ry * 1.52, hx - rx * 1.24 + shift, hy + ry * 1.56);
        ctx.bezierCurveTo(hx - rx * 1.32 + shift, hy + ry * 1.12, hx - rx * 1.22 + shift, hy + ry * 0.48, hx - rx * 1.02 + shift, hy - ry * 0.42);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.2, hy + ry * 1.8, strokeWidth, true, hx + shift, hy, rx, ry);
      drawStrandHints(ctx, color, [
        [hx - rx * 0.52 + shift, hy + ry * 0.25, hx - rx * 0.64 + shift, hy + ry * 0.95, hx - rx * 0.62 + shift, hy + ry * 1.52],
        [hx + shift, hy + ry * 0.32, hx + rx * 0.04 + shift, hy + ry * 1.02, hx + shift, hy + ry * 1.56],
        [hx + rx * 0.52 + shift, hy + ry * 0.25, hx + rx * 0.64 + shift, hy + ry * 0.95, hx + rx * 0.62 + shift, hy + ry * 1.52],
      ], strokeWidth * 0.55);
    } else if (isBob) {
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 1.04 + shift, hy - ry * 0.38);
        ctx.bezierCurveTo(hx - rx * 0.95 + shift, hy - ry * 1.24, hx + rx * 0.95 + shift, hy - ry * 1.24, hx + rx * 1.04 + shift, hy - ry * 0.38);
        ctx.quadraticCurveTo(hx + rx * 1.18 + shift, hy + ry * 0.52, hx + rx * 1.05 + shift, hy + ry * 1.12);
        ctx.lineTo(hx - rx * 1.05 + shift, hy + ry * 1.12);
        ctx.quadraticCurveTo(hx - rx * 1.18 + shift, hy + ry * 0.52, hx - rx * 1.04 + shift, hy - ry * 0.38);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.2, hy + ry * 1.15, strokeWidth, true, hx + shift, hy, rx, ry);
    } else {
      // Fluffy sculpted short/medium back-of-head crown with natural curved nape tufts
      const napeY = isMed ? hy + ry * 1.04 : hy + ry * 0.84;
      const build = () => {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 1.05 + shift, hy - ry * 0.22);
        ctx.quadraticCurveTo(hx - rx * 1.24 + shift, hy - ry * 0.65, hx - rx * 0.88 + shift, hy - ry * 0.96);
        ctx.quadraticCurveTo(hx - rx * 0.55 + shift, hy - ry * 1.28, hx - rx * 0.08 + shift, hy - ry * 1.18);
        ctx.quadraticCurveTo(hx + rx * 0.38 + shift, hy - ry * 1.32, hx + rx * 0.82 + shift, hy - ry * 0.98);
        ctx.quadraticCurveTo(hx + rx * 1.24 + shift, hy - ry * 0.65, hx + rx * 1.05 + shift, hy - ry * 0.22);
        ctx.quadraticCurveTo(hx + rx * 1.12 + shift, hy + ry * 0.42, hx + rx * 0.72 + shift, napeY);
        ctx.quadraticCurveTo(hx + rx * 0.35 + shift, napeY - ry * 0.14, hx + shift, napeY + ry * 0.06);
        ctx.quadraticCurveTo(hx - rx * 0.35 + shift, napeY - ry * 0.14, hx - rx * 0.72 + shift, napeY);
        ctx.quadraticCurveTo(hx - rx * 1.12 + shift, hy + ry * 0.42, hx - rx * 1.05 + shift, hy - ry * 0.22);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.3, napeY + 8, strokeWidth, true, hx + shift, hy, rx, ry);
    }

    // Add back-visible buns & high ponytail cascading over the back of the head
    drawBunsOverlay(ctx, st, color, hx, hy, rx, ry, view, strokeWidth);
    if (st === "high-ponytail") {
      const px = view === "backThreeQuarter" ? hx - rx * 0.16 : hx;
      const py = hy - ry * 0.92;
      const buildTail = () => {
        ctx.beginPath();
        ctx.moveTo(px - rx * 0.24, py);
        ctx.bezierCurveTo(px - rx * 0.62, py + ry * 0.52, px - rx * 0.58, py + ry * 1.48, px - rx * 0.22, py + ry * 2.12);
        ctx.quadraticCurveTo(px, py + ry * 2.26, px + rx * 0.22, py + ry * 2.12);
        ctx.bezierCurveTo(px + rx * 0.58, py + ry * 1.48, px + rx * 0.62, py + ry * 0.52, px + rx * 0.24, py);
        ctx.closePath();
      };
      fillAndOutlineHair(ctx, buildTail, color, py, py + ry * 2.25, strokeWidth, true, px, py + ry * 0.4, rx * 0.6, ry);
      // Hair tie band
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.ellipse(px, py + 2, rx * 0.28, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // SIDE PROFILE VIEW (match Image 1's super-clean side profile chibi hair!)
  if (view === "side") {
    const isFemaleLong = st === "wavy-layers" || st === "blunt-bob" || st === "twin-pigtails" || st === "twin-braids" || st === "space-buns" || st === "top-bun" || st === "high-ponytail" || st === "big-curls";
    const isSlick = st === "slick-undercut" || st === "french-crop";

    const build = () => {
      ctx.beginPath();
      if (isSlick) {
        // Clean swept-back side silhouette
        ctx.moveTo(hx + rx * 0.92, hy - ry * 0.32);
        ctx.quadraticCurveTo(hx + rx * 1.15, hy - ry * 0.85, hx + rx * 0.55, hy - ry * 1.16);
        ctx.bezierCurveTo(hx - rx * 0.25, hy - ry * 1.28, hx - rx * 1.15, hy - ry * 0.92, hx - rx * 1.06, hy - ry * 0.05);
        ctx.quadraticCurveTo(hx - rx * 1.02, hy + ry * 0.48, hx - rx * 0.62, hy + ry * 0.72);
        ctx.quadraticCurveTo(hx - rx * 0.35, hy + ry * 0.35, hx - rx * 0.24, hy + ry * 0.05);
        ctx.quadraticCurveTo(hx - rx * 0.05, hy - ry * 0.32, hx + rx * 0.32, hy - ry * 0.38);
        ctx.quadraticCurveTo(hx + rx * 0.68, hy - ry * 0.42, hx + rx * 0.92, hy - ry * 0.32);
      } else if (isFemaleLong) {
        // Soft curved side-profile crown + sweeping front bangs + ear-framing cheek lock
        ctx.moveTo(hx + rx * 1.02, hy - ry * 0.08);
        ctx.quadraticCurveTo(hx + rx * 1.08, hy - ry * 0.68, hx + rx * 0.52, hy - ry * 1.08);
        ctx.bezierCurveTo(hx - rx * 0.28, hy - ry * 1.25, hx - rx * 1.18, hy - ry * 0.82, hx - rx * 1.08, hy + ry * 0.12);
        ctx.quadraticCurveTo(hx - rx * 1.02, hy + ry * 0.72, hx - rx * 0.58, hy + ry * 0.98);
        ctx.quadraticCurveTo(hx - rx * 0.28, hy + ry * 0.52, hx - rx * 0.14, hy + ry * 0.08);
        // Side lock framing cheek in front of ear
        ctx.quadraticCurveTo(hx + rx * 0.14, hy + ry * 0.52, hx + rx * 0.02, hy + ry * 0.96);
        ctx.quadraticCurveTo(hx + rx * 0.32, hy + ry * 0.55, hx + rx * 0.34, hy - ry * 0.08);
        // Front tapered bangs over eye
        ctx.quadraticCurveTo(hx + rx * 0.62, hy - ry * 0.02, hx + rx * 0.78, hy - ry * 0.22);
        ctx.quadraticCurveTo(hx + rx * 0.92, hy + ry * 0.02, hx + rx * 1.02, hy - ry * 0.08);
      } else {
        // Fluffy anime-chibi side profile matching Image 1's indigo boy!
        ctx.moveTo(hx + rx * 1.08, hy - ry * 0.06);
        ctx.quadraticCurveTo(hx + rx * 1.08, hy - ry * 0.55, hx + rx * 0.78, hy - ry * 0.82);
        ctx.quadraticCurveTo(hx + rx * 0.86, hy - ry * 1.12, hx + rx * 0.35, hy - ry * 1.16);
        ctx.quadraticCurveTo(hx + rx * 0.02, hy - ry * 1.38, hx - rx * 0.38, hy - ry * 1.14);
        ctx.quadraticCurveTo(hx - rx * 0.95, hy - ry * 1.18, hx - rx * 1.08, hy - ry * 0.62);
        ctx.quadraticCurveTo(hx - rx * 1.28, hy - ry * 0.22, hx - rx * 1.06, hy + ry * 0.22);
        ctx.quadraticCurveTo(hx - rx * 1.12, hy + ry * 0.68, hx - rx * 0.62, hy + ry * 0.86);
        // Nape curve around ear
        ctx.quadraticCurveTo(hx - rx * 0.32, hy + ry * 0.52, hx - rx * 0.24, hy + ry * 0.08);
        // Sideburn tuft in front of ear
        ctx.quadraticCurveTo(hx + rx * 0.05, hy + ry * 0.32, hx + rx * 0.14, hy + ry * 0.18);
        // Tapered front bangs
        ctx.quadraticCurveTo(hx + rx * 0.34, hy - ry * 0.22, hx + rx * 0.58, hy - ry * 0.04);
        ctx.quadraticCurveTo(hx + rx * 0.82, hy - ry * 0.22, hx + rx * 1.08, hy - ry * 0.06);
      }
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, color, hy - ry * 1.35, hy + ry * 1.0, strokeWidth, true, hx, hy, rx, ry);
    drawBunsOverlay(ctx, st, color, hx, hy, rx, ry, view, strokeWidth);
    ctx.restore();
    return;
  }

  // FRONT & 3/4 VIEW — Single cohesive silhouette with effortless tapered bangs (ZERO forehead seam!)
  const shift = view === "threeQuarter" ? rx * 0.12 : 0;
  const isFeminineSoft =
    st === "wavy-layers" || st === "blunt-bob" || st === "twin-pigtails" || st === "twin-braids" ||
    st === "space-buns" || st === "top-bun" || st === "high-ponytail" || st === "big-curls";
  const isSwept = st === "side-swept" || st === "slick-undercut" || st === "half-shaven";
  const isCurtains = st === "wavy-curtains" || st === "medium-flow";
  const isShortCrop = st === "french-crop" || st === "textured-crop" || st === "choppy-pixie";

  const buildMainCrown = () => {
    ctx.beginPath();
    if (isFeminineSoft) {
      // Smooth rounded anime-chibi crown + soft curved bangs + cheek-framing side locks (Image 1 blonde girl!)
      ctx.moveTo(hx - rx * 1.08, hy + ry * 0.05);
      ctx.bezierCurveTo(hx - rx * 1.18, hy - ry * 0.82, hx - rx * 0.62, hy - ry * 1.24, hx + shift * 0.4, hy - ry * 1.22);
      ctx.bezierCurveTo(hx + rx * 0.68, hy - ry * 1.24, hx + rx * 1.18, hy - ry * 0.82, hx + rx * 1.08, hy + ry * 0.05);
      // Right cheek-framing side lock
      ctx.quadraticCurveTo(hx + rx * 1.16, hy + ry * 0.62, hx + rx * 0.92, hy + ry * 0.98);
      ctx.quadraticCurveTo(hx + rx * 0.78, hy + ry * 0.45, hx + rx * 0.84, hy - ry * 0.06);
      // Soft tapered bangs across forehead (right -> center -> left)
      ctx.quadraticCurveTo(hx + rx * 0.62 + shift, hy - ry * 0.14, hx + rx * 0.46 + shift, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx + rx * 0.34 + shift, hy - ry * 0.34, hx + rx * 0.18 + shift, hy - ry * 0.04);
      ctx.quadraticCurveTo(hx + shift, hy - ry * 0.32, hx - rx * 0.14 + shift, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx - rx * 0.32 + shift, hy - ry * 0.34, hx - rx * 0.48 + shift, hy - ry * 0.04);
      ctx.quadraticCurveTo(hx - rx * 0.68, hy - ry * 0.18, hx - rx * 0.84, hy - ry * 0.06);
      // Left cheek-framing side lock
      ctx.quadraticCurveTo(hx - rx * 0.78, hy + ry * 0.45, hx - rx * 0.92, hy + ry * 0.98);
      ctx.quadraticCurveTo(hx - rx * 1.16, hy + ry * 0.62, hx - rx * 1.08, hy + ry * 0.05);
    } else if (isSwept) {
      // Stylish side-swept / undercut / half-shaven crown
      const leftDrop = st === "half-shaven" ? -ry * 0.38 : -ry * 0.06;
      ctx.moveTo(hx - rx * 1.02, hy + leftDrop);
      ctx.bezierCurveTo(hx - rx * 1.08, hy - ry * 0.92, hx - rx * 0.35, hy - ry * 1.32, hx + rx * 0.25 + shift, hy - ry * 1.24);
      ctx.bezierCurveTo(hx + rx * 0.92, hy - ry * 1.16, hx + rx * 1.24, hy - ry * 0.68, hx + rx * 1.06, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx + rx * 0.72 + shift, hy - ry * 0.26, hx + rx * 0.42 + shift, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx + rx * 0.08 + shift, hy - ry * 0.34, hx - rx * 0.32 + shift, hy - ry * 0.22);
      ctx.quadraticCurveTo(hx - rx * 0.72, hy - ry * 0.36, hx - rx * 1.02, hy + leftDrop);
    } else if (isCurtains) {
      // Center-parted wavy curtains / medium flow
      ctx.moveTo(hx - rx * 1.12, hy + ry * 0.12);
      ctx.bezierCurveTo(hx - rx * 1.24, hy - ry * 0.78, hx - rx * 0.58, hy - ry * 1.28, hx + shift * 0.5, hy - ry * 1.18);
      ctx.bezierCurveTo(hx + rx * 0.58, hy - ry * 1.28, hx + rx * 1.24, hy - ry * 0.78, hx + rx * 1.12, hy + ry * 0.12);
      ctx.quadraticCurveTo(hx + rx * 0.92, hy + ry * 0.32, hx + rx * 0.76, hy - ry * 0.05);
      ctx.quadraticCurveTo(hx + rx * 0.45 + shift, hy + ry * 0.06, hx + rx * 0.12 + shift, hy - ry * 0.44);
      ctx.quadraticCurveTo(hx + shift, hy - ry * 0.52, hx - rx * 0.12 + shift, hy - ry * 0.44);
      ctx.quadraticCurveTo(hx - rx * 0.45 + shift, hy + ry * 0.06, hx - rx * 0.76, hy - ry * 0.05);
      ctx.quadraticCurveTo(hx - rx * 0.92, hy + ry * 0.32, hx - rx * 1.12, hy + ry * 0.12);
    } else {
      // Fluffy spiky anime-chibi crown & tapered bangs (Image 1's indigo boy!)
      const fluff = isShortCrop ? 0.92 : 1.05;
      ctx.moveTo(hx - rx * 1.04, hy - ry * 0.02);
      // Left outer tuft
      ctx.quadraticCurveTo(hx - rx * (1.28 * fluff), hy - ry * 0.36, hx - rx * 0.98, hy - ry * 0.72);
      // Upper-left spike
      ctx.quadraticCurveTo(hx - rx * (1.16 * fluff), hy - ry * 1.08, hx - rx * 0.58, hy - ry * 1.08);
      // Top crown peak
      ctx.quadraticCurveTo(hx - rx * 0.22, hy - ry * (1.36 * fluff), hx + rx * 0.12 + shift * 0.4, hy - ry * 1.18);
      // Upper-right spike
      ctx.quadraticCurveTo(hx + rx * 0.58, hy - ry * (1.34 * fluff), hx + rx * 0.88, hy - ry * 0.98);
      // Right outer tuft
      ctx.quadraticCurveTo(hx + rx * (1.26 * fluff), hy - ry * 0.68, hx + rx * 1.04, hy - ry * 0.02);
      // Right temple tuck
      ctx.quadraticCurveTo(hx + rx * 0.88, hy - ry * 0.18, hx + rx * 0.74, hy - ry * 0.06);
      // Tapered spiky bangs (right -> center -> left)
      ctx.quadraticCurveTo(hx + rx * 0.56 + shift, hy - ry * 0.36, hx + rx * 0.44 + shift, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx + rx * 0.26 + shift, hy - ry * 0.38, hx + rx * 0.06 + shift, hy + ry * 0.02);
      ctx.quadraticCurveTo(hx - rx * 0.16 + shift, hy - ry * 0.38, hx - rx * 0.36 + shift, hy - ry * 0.02);
      ctx.quadraticCurveTo(hx - rx * 0.56 + shift, hy - ry * 0.34, hx - rx * 0.76, hy - ry * 0.06);
      ctx.quadraticCurveTo(hx - rx * 0.92, hy - ry * 0.18, hx - rx * 1.04, hy - ry * 0.02);
    }
    ctx.closePath();
  };

  fillAndOutlineHair(ctx, buildMainCrown, color, hy - ry * 1.38, hy + ry * 0.95, strokeWidth, true, hx + shift * 0.3, hy, rx, ry);
  drawBunsOverlay(ctx, st, color, hx, hy, rx, ry, view, strokeWidth);
  ctx.restore();
}

/** Draw visible buns (Space Buns, Top Bun) cleanly perched on top of the crown. */
function drawBunsOverlay(
  ctx: CanvasRenderingContext2D,
  st: string,
  color: string,
  hx: number,
  hy: number,
  rx: number,
  ry: number,
  view: TurnaroundView,
  strokeWidth: number
) {
  if (st === "space-buns") {
    const drawBun = (bx: number, by: number, r: number) => {
      const build = () => {
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
      };
      fillAndOutlineHair(ctx, build, color, by - r, by + r, strokeWidth, true, bx, by, r, r);
    };
    if (view === "side") {
      drawBun(hx - rx * 0.32, hy - ry * 1.08, rx * 0.42);
    } else {
      const shift = view === "threeQuarter" ? rx * 0.08 : view === "backThreeQuarter" ? -rx * 0.08 : 0;
      drawBun(hx - rx * 0.82 + shift, hy - ry * 1.04, rx * 0.42);
      drawBun(hx + rx * 0.82 + shift, hy - ry * 1.04, rx * 0.42);
    }
  } else if (st === "top-bun") {
    const bx = view === "side" ? hx - rx * 0.16 : hx;
    const by = hy - ry * 1.34;
    const r = rx * 0.44;
    const build = () => {
      ctx.beginPath();
      ctx.ellipse(bx, by, r * 1.08, r * 0.88, 0, 0, Math.PI * 2);
    };
    fillAndOutlineHair(ctx, build, color, by - r, by + r, strokeWidth, true, bx, by, r, r);
  }
}
