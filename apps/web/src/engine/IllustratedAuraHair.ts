import { HairStyle } from "@studiofeed/shared";
import { INK, TurnaroundView, luminance, mix, rgba, shade } from "./IllustratedAuraColor";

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

/** Create a rich 4-stop cel-shaded vertical hair gradient (luminous crown -> vibrant mid -> shaded body -> deep tips). */
function hairGradient(ctx: CanvasRenderingContext2D, color: string, topY: number, botY: number): CanvasGradient {
  const lum = luminance(color);
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  const topTint = lum < 0.16 ? 0.24 : 0.16;
  const midShade = lum < 0.16 ? -0.10 : -0.07;
  const botShade = lum < 0.16 ? -0.28 : -0.24;
  g.addColorStop(0, shade(color, topTint));
  g.addColorStop(0.36, color);
  g.addColorStop(0.72, shade(color, midShade));
  g.addColorStop(1, shade(color, botShade));
  return g;
}

/** Crisp dark hair-tinted ink used for internal lock separations, parting lines, and texture. */
function hairInk(color: string, alpha = 0.72): string {
  const dark = mix(INK, shade(color, -0.62), 0.45);
  return rgba(dark, alpha);
}

/** Fill and stroke a hair shape with multi-tone cel shading, under-shadow rim, glossy highlight ribbon, and crisp ink outline. */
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

  // Clip inside hair for layered cel-shading, secondary shadow ridge & glossy highlight ribbon
  ctx.save();
  ctx.clip();

  // Layer 1: Deep directional side/bottom under-shadow band
  const shGrad = ctx.createLinearGradient(hx - rx * 0.9, topY, hx + rx * 1.15, botY);
  shGrad.addColorStop(0, "rgba(0,0,0,0)");
  shGrad.addColorStop(0.54, "rgba(0,0,0,0)");
  shGrad.addColorStop(0.80, rgba(shade(color, -0.42), 0.28));
  shGrad.addColorStop(1, rgba(shade(color, -0.56), 0.48));
  ctx.fillStyle = shGrad;
  ctx.fillRect(hx - rx * 2.6, topY - 24, rx * 5.2, botY - topY + 70);

  // Layer 2: Sculpted lower-perimeter shadow crescent for clump volume
  ctx.fillStyle = rgba(shade(color, -0.52), 0.24);
  ctx.beginPath();
  ctx.ellipse(hx + rx * 0.12, botY + ry * 0.12, rx * 1.35, Math.max(12, (botY - topY) * 0.24), 0, 0, Math.PI * 2);
  ctx.fill();

  if (withHighlight) {
    // Crisp illustrated cel-shaded highlight ribbon arcing across the crown!
    const lum = luminance(color);
    const hlAlpha = lum < 0.18 ? 0.30 : lum > 0.75 ? 0.44 : 0.36;
    const hlColor = rgba(shade(color, 0.78), hlAlpha);
    ctx.strokeStyle = hlColor;
    ctx.lineCap = "round";

    // Left glossy curved ribbon
    ctx.lineWidth = Math.max(3.5, ry * 0.13);
    ctx.beginPath();
    ctx.moveTo(hx - rx * 0.72, hy - ry * 0.46);
    ctx.quadraticCurveTo(hx - rx * 0.38, hy - ry * 0.72, hx - rx * 0.08, hy - ry * 0.56);
    ctx.stroke();

    // Right glossy curved ribbon
    ctx.lineWidth = Math.max(3.0, ry * 0.11);
    ctx.beginPath();
    ctx.moveTo(hx + rx * 0.12, hy - ry * 0.58);
    ctx.quadraticCurveTo(hx + rx * 0.42, hy - ry * 0.70, hx + rx * 0.68, hy - ry * 0.46);
    ctx.stroke();

    // Crisp bright specular accent glint along upper crown arc
    ctx.strokeStyle = rgba("#ffffff", lum < 0.18 ? 0.18 : 0.30);
    ctx.lineWidth = Math.max(1.8, ry * 0.055);
    ctx.beginPath();
    ctx.moveTo(hx - rx * 0.56, hy - ry * 0.56);
    ctx.quadraticCurveTo(hx - rx * 0.36, hy - ry * 0.69, hx - rx * 0.18, hy - ry * 0.60);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx + rx * 0.24, hy - ry * 0.62);
    ctx.quadraticCurveTo(hx + rx * 0.42, hy - ry * 0.68, hx + rx * 0.56, hy - ry * 0.55);
    ctx.stroke();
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

/** Draw crisp illustrated lock & strand separation lines with subtle parallel highlight streaks. */
function drawStrandHints(
  ctx: CanvasRenderingContext2D,
  color: string,
  strokes: Array<[number, number, number, number, number, number]>,
  width: number,
  withSheen = true
) {
  ctx.save();
  ctx.lineCap = "round";
  if (withSheen) {
    const lum = luminance(color);
    ctx.strokeStyle = rgba(shade(color, 0.55), lum < 0.18 ? 0.20 : 0.28);
    ctx.lineWidth = width * 0.85;
    for (const [x1, y1, cx, cy, x2, y2] of strokes) {
      ctx.beginPath();
      ctx.moveTo(x1 - 1.6, y1 - 0.8);
      ctx.quadraticCurveTo(cx - 1.6, cy - 0.8, x2 - 1.2, y2 - 0.6);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = hairInk(color, 0.68);
  ctx.lineWidth = width;
  for (const [x1, y1, cx, cy, x2, y2] of strokes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw sculpted coil / curl clusters (for Afro & Big Curls) with inner shadow arcs and tiny highlights. */
function drawCoilClusters(
  ctx: CanvasRenderingContext2D,
  color: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ringCount: number,
  strokeW: number
) {
  ctx.save();
  ctx.lineCap = "round";
  const lum = luminance(color);
  const darkCol = hairInk(color, 0.66);
  const hiCol = rgba(shade(color, 0.65), lum < 0.18 ? 0.24 : 0.34);

  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2 + 0.3;
    const rad = i % 2 === 0 ? 0.68 : 0.38;
    const x = cx + Math.cos(a) * rx * rad;
    const y = cy + Math.sin(a) * ry * rad;
    const r = Math.max(4.5, rx * (i % 2 === 0 ? 0.15 : 0.13));

    ctx.strokeStyle = darkCol;
    ctx.lineWidth = strokeW * 0.62;
    ctx.beginPath();
    ctx.arc(x, y, r, a - 0.8, a + 1.5);
    ctx.stroke();

    ctx.strokeStyle = hiCol;
    ctx.lineWidth = strokeW * 0.45;
    ctx.beginPath();
    ctx.arc(x - 1.2, y - 1.2, r * 0.68, a + Math.PI - 0.6, a + Math.PI + 1.0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw crisp crisscross chevron braid segments and an elastic tie cuff. */
function drawBraidDetail(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  topY: number,
  botY: number,
  w: number,
  strokeW: number
) {
  ctx.save();
  ctx.strokeStyle = hairInk(color, 0.76);
  ctx.lineWidth = Math.max(1.3, strokeW * 0.56);
  ctx.lineCap = "round";
  const steps = Math.max(3, Math.round((botY - topY) / 10));
  for (let i = 0; i < steps; i++) {
    const y = topY + ((i + 0.5) / steps) * (botY - topY);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.75, y - 3);
    ctx.lineTo(x, y + 2.5);
    ctx.lineTo(x + w * 0.75, y - 3);
    ctx.stroke();
  }
  // Elastic hair tie cuff at bottom of braid
  ctx.fillStyle = shade(color, -0.35);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.3, strokeW * 0.52);
  ctx.beginPath();
  ctx.roundRect(x - w * 0.78, botY - 3, w * 1.56, 5.2, 2.2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Draw sculpted horizontal loc ridges along dreadlocks. */
function drawLocRidges(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  topY: number,
  botY: number,
  w: number,
  strokeW: number
) {
  ctx.save();
  const darkCol = hairInk(color, 0.72);
  const hiCol = rgba(shade(color, 0.55), 0.28);
  const steps = Math.max(4, Math.round((botY - topY) / 9));
  ctx.lineCap = "round";
  for (let i = 0; i < steps; i++) {
    const y = topY + ((i + 0.5) / steps) * (botY - topY);
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = Math.max(1.2, strokeW * 0.5);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.68, y);
    ctx.quadraticCurveTo(x, y + 2.2, x + w * 0.68, y);
    ctx.stroke();

    ctx.strokeStyle = hiCol;
    ctx.lineWidth = Math.max(1.0, strokeW * 0.36);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y - 2.2);
    ctx.lineTo(x + w * 0.32, y - 2.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw crisp barber fade / hairline stipple strokes for buzz, crops, undercuts, half-shaven & mohawks. */
function drawFadeHatch(
  ctx: CanvasRenderingContext2D,
  color: string,
  hx: number,
  hy: number,
  rx: number,
  ry: number,
  view: TurnaroundView,
  strokeW: number
) {
  ctx.save();
  ctx.strokeStyle = hairInk(color, 0.58);
  ctx.lineWidth = Math.max(1.2, strokeW * 0.48);
  ctx.lineCap = "round";
  if (view === "side") {
    for (let i = 0; i < 6; i++) {
      const x = hx - rx * (0.68 - i * 0.16);
      const y = hy + ry * (0.35 - i * 0.11);
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x - 2.5, y + 4);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < 3; i++) {
        const x = hx + side * rx * (0.72 + i * 0.08);
        const y = hy - ry * (0.42 - i * 0.14);
        ctx.beginPath();
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x - side * 2, y + 4);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** Draw an illustrated elastic hair-tie cuff on ponytails and pigtails. */
function drawHairTie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  color: string,
  strokeW: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = shade(color, -0.4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, strokeW * 0.6);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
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
      drawStrandHints(ctx, color, [
        [hx - rx * 0.68, hy - ry * 0.15, hx - rx * 0.92, hy + ry * 0.65, hx - rx * 0.82, hy + ry * 1.48],
        [hx - rx * 0.34, hy + ry * 0.12, hx - rx * 0.52, hy + ry * 0.88, hx - rx * 0.42, hy + ry * 1.56],
        [hx - rx * 0.06, hy + ry * 0.25, hx - rx * 0.12, hy + ry * 0.92, hx + rx * 0.02, hy + ry * 1.42],
      ], strokeWidth * 0.58);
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
    drawCoilClusters(ctx, color, hx + shift, hy + ry * 0.38, rx * (isSide ? 0.98 : 1.18), ry * 1.08, 10, strokeWidth);
    return;
  }

  if (st === "afro") {
    const shift = isSide ? -rx * 0.16 : 0;
    const build = () => traceCloudPath(ctx, hx + shift, hy - ry * 0.16, rx * (isSide ? 1.32 : 1.48), ry * 1.36, 16, 0.085, 0.1);
    fillAndOutlineHair(ctx, build, color, hy - ry * 1.55, hy + ry * 1.15, strokeWidth, true, hx + shift, hy - ry * 0.2, rx * 1.2, ry * 1.15);
    drawCoilClusters(ctx, color, hx + shift, hy - ry * 0.18, rx * (isSide ? 1.12 : 1.26), ry * 1.15, 14, strokeWidth);
    return;
  }

  if (st === "shoulder-waves") {
    const shift = isSide ? -rx * 0.2 : view === "threeQuarter" ? -rx * 0.12 : 0;
    const w = isSide ? rx * 1.02 : rx * 1.24;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(hx - w * 0.92 + shift, hy - ry * 0.25);
      ctx.bezierCurveTo(hx - w * 1.12 + shift, hy + ry * 0.35, hx - w * 0.92 + shift, hy + ry * 0.82, hx - w * 1.08 + shift, hy + ry * 1.32);
      ctx.quadraticCurveTo(hx - w * 0.52 + shift, hy + ry * 1.46, hx + shift, hy + ry * 1.36);
      ctx.quadraticCurveTo(hx + w * 0.52 + shift, hy + ry * 1.46, hx + w * 1.08 + shift, hy + ry * 1.32);
      ctx.bezierCurveTo(hx + w * 0.92 + shift, hy + ry * 0.82, hx + w * 1.12 + shift, hy + ry * 0.35, hx + w * 0.92 + shift, hy - ry * 0.25);
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, shade(color, -0.06), hy - ry * 0.25, hy + ry * 1.46, strokeWidth, false, hx, hy, rx, ry);
    return;
  }

  if (st === "flipped-lob") {
    const shift = isSide ? -rx * 0.18 : view === "threeQuarter" ? -rx * 0.1 : 0;
    const w = isSide ? rx * 0.96 : rx * 1.16;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(hx - w * 0.9 + shift, hy - ry * 0.25);
      ctx.quadraticCurveTo(hx - w * 1.02 + shift, hy + ry * 0.62, hx - w * 1.22 + shift, hy + ry * 1.16);
      ctx.quadraticCurveTo(hx - w * 0.6 + shift, hy + ry * 1.28, hx + shift, hy + ry * 1.18);
      ctx.quadraticCurveTo(hx + w * 0.6 + shift, hy + ry * 1.28, hx + w * 1.22 + shift, hy + ry * 1.16);
      ctx.quadraticCurveTo(hx + w * 1.02 + shift, hy + ry * 0.62, hx + w * 0.9 + shift, hy - ry * 0.25);
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, shade(color, -0.07), hy - ry * 0.25, hy + ry * 1.28, strokeWidth, false, hx, hy, rx, ry);
    return;
  }

  if (st === "rounded-bob") {
    const shift = isSide ? -rx * 0.18 : view === "threeQuarter" ? -rx * 0.1 : 0;
    const w = isSide ? rx * 1.0 : rx * 1.22;
    const build = () => {
      ctx.beginPath();
      ctx.moveTo(hx - w * 0.96 + shift, hy - ry * 0.22);
      ctx.bezierCurveTo(hx - w * 1.18 + shift, hy + ry * 0.45, hx - w * 1.04 + shift, hy + ry * 1.16, hx - w * 0.56 + shift, hy + ry * 1.18);
      ctx.quadraticCurveTo(hx + shift, hy + ry * 1.22, hx + w * 0.56 + shift, hy + ry * 1.18);
      ctx.bezierCurveTo(hx + w * 1.04 + shift, hy + ry * 1.16, hx + w * 1.18 + shift, hy + ry * 0.45, hx + w * 0.96 + shift, hy - ry * 0.22);
      ctx.closePath();
    };
    fillAndOutlineHair(ctx, build, shade(color, -0.07), hy - ry * 0.22, hy + ry * 1.22, strokeWidth, false, hx, hy, rx, ry);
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
      drawStrandHints(ctx, color, [
        [hx - w * 0.65 + shift, hy + ry * 0.1, hx - w * 0.72 + shift, hy + ry * 0.6, hx - w * 0.64 + shift, hy + ry * 1.04],
        [hx + w * 0.65 + shift, hy + ry * 0.1, hx + w * 0.72 + shift, hy + ry * 0.6, hx + w * 0.64 + shift, hy + ry * 1.04],
      ], strokeWidth * 0.55);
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
      drawStrandHints(ctx, color, [
        [hx + ox + side * rx * 0.16 * scaleX, hy - ry * 0.12, hx + ox + side * rx * 0.48 * scaleX, hy + ry * 0.52, hx + ox + side * rx * 0.34 * scaleX, hy + ry * 1.32],
        [hx + ox + side * rx * 0.08 * scaleX, hy + ry * 0.08, hx + ox + side * rx * 0.28 * scaleX, hy + ry * 0.72, hx + ox + side * rx * 0.22 * scaleX, hy + ry * 1.24],
      ], strokeWidth * 0.56);
      drawHairTie(ctx, hx + ox + side * rx * 0.12 * scaleX, hy - ry * 0.26, rx * 0.28, ry * 0.14, side * 0.45, color, strokeWidth);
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
      drawBraidDetail(ctx, color, hx + ox, hy + ry * 0.16, hy + ry * 1.46, rx * 0.22, strokeWidth);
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
    drawStrandHints(ctx, color, [
      [px + dir * rx * 0.22, py + ry * 0.05, px + dir * rx * 0.92, py + ry * 0.25, px + dir * rx * 0.98, py + ry * 1.42],
      [px + dir * rx * 0.16, py + ry * 0.16, px + dir * rx * 0.68, py + ry * 0.55, px + dir * rx * 0.78, py + ry * 1.32],
    ], strokeWidth * 0.58);
    drawHairTie(ctx, px + dir * rx * 0.1, py + ry * 0.08, rx * 0.34, ry * 0.16, dir * -0.5, color, strokeWidth);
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
      if (st === "dreads") {
        drawLocRidges(ctx, color, lx, hy + ry * 0.04, hy + len - 2, w, strokeWidth);
      } else {
        drawBraidDetail(ctx, color, lx, hy + ry * 0.04, hy + len - 2, w, strokeWidth);
      }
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
    drawFadeHatch(ctx, color, hx, hy, rx, ry, view, strokeWidth);
    ctx.restore();
    return;
  }

  // Afro front hairline / crown highlight (back pass already drew full halo!)
  if (st === "afro") {
    if (view === "back" || view === "backThreeQuarter") {
      const build = () => traceCloudPath(ctx, hx, hy - ry * 0.14, rx * 1.44, ry * 1.34, 16, 0.085, 0.1);
      fillAndOutlineHair(ctx, build, color, hy - ry * 1.5, hy + ry * 1.15, strokeWidth, true, hx, hy - ry * 0.2, rx * 1.2, ry * 1.15);
      drawCoilClusters(ctx, color, hx, hy - ry * 0.16, rx * 1.24, ry * 1.12, 16, strokeWidth);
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
      drawCoilClusters(ctx, color, hx - rx * 0.28, hy - ry * 0.35, rx * 0.82, ry * 0.78, 10, strokeWidth * 0.9);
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
      drawCoilClusters(ctx, color, hx, hy - ry * 0.72, rx * 0.78, ry * 0.34, 7, strokeWidth * 0.85);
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
      drawStrandHints(ctx, color, [
        [hx + rx * 0.25, hy - ry * 0.92, hx + rx * 0.45, hy - ry * 1.25, hx + rx * 0.28, hy - ry * 1.52],
        [hx - rx * 0.18, hy - ry * 0.88, hx - rx * 0.22, hy - ry * 1.28, hx - rx * 0.32, hy - ry * 1.54],
        [hx - rx * 0.65, hy - ry * 0.55, hx - rx * 0.95, hy - ry * 0.82, hx - rx * 1.05, hy - ry * 1.04],
      ], strokeWidth * 0.6);
      drawFadeHatch(ctx, color, hx, hy, rx, ry, view, strokeWidth);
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
      drawStrandHints(ctx, color, [
        [hx - rx * 0.14 + shift, hy - ry * 0.64, hx - rx * 0.18 + shift, hy - ry * 1.15, hx - rx * 0.12 + shift, hy - ry * 1.56],
        [hx + rx * 0.14 + shift, hy - ry * 0.64, hx + rx * 0.18 + shift, hy - ry * 1.15, hx + rx * 0.12 + shift, hy - ry * 1.56],
      ], strokeWidth * 0.56);
      drawFadeHatch(ctx, color, hx, hy, rx, ry, view, strokeWidth);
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
      drawStrandHints(ctx, color, [
        [hx - rx * 0.55 + shift, hy - ry * 0.25, hx - rx * 0.64 + shift, hy + ry * 0.42, hx - rx * 0.62 + shift, hy + ry * 1.02],
        [hx + shift, hy - ry * 0.32, hx + shift, hy + ry * 0.42, hx + shift, hy + ry * 1.04],
        [hx + rx * 0.55 + shift, hy - ry * 0.25, hx + rx * 0.64 + shift, hy + ry * 0.42, hx + rx * 0.62 + shift, hy + ry * 1.02],
      ], strokeWidth * 0.55);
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
      drawStrandHints(ctx, color, [
        [hx - rx * 0.48 + shift, hy - ry * 0.62, hx - rx * 0.56 + shift, hy + ry * 0.12, hx - rx * 0.44 + shift, napeY - ry * 0.16],
        [hx + shift, hy - ry * 0.72, hx + rx * 0.04 + shift, hy + ry * 0.08, hx + shift, napeY - ry * 0.08],
        [hx + rx * 0.48 + shift, hy - ry * 0.62, hx + rx * 0.56 + shift, hy + ry * 0.12, hx + rx * 0.44 + shift, napeY - ry * 0.16],
      ], strokeWidth * 0.55);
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
      drawStrandHints(ctx, color, [
        [px - rx * 0.14, py + ry * 0.25, px - rx * 0.34, py + ry * 1.05, px - rx * 0.16, py + ry * 1.95],
        [px + rx * 0.14, py + ry * 0.25, px + rx * 0.34, py + ry * 1.05, px + rx * 0.16, py + ry * 1.95],
      ], strokeWidth * 0.56);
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
    const isFemaleLong = st === "wavy-layers" || st === "blunt-bob" || st === "twin-pigtails" || st === "twin-braids" || st === "space-buns" || st === "top-bun" || st === "high-ponytail" || st === "big-curls" || st === "shoulder-waves" || st === "flipped-lob" || st === "rounded-bob";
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
  const isSwept = st === "side-swept" || st === "slick-undercut" || st === "slicked-wave" || st === "half-shaven";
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

  // High-definition internal lock separations, crown part lines, and bangs strand linework!
  if (st === "dreads" || st === "braids") {
    for (const bx of [-0.62, -0.22, 0.22, 0.62]) {
      const lx = hx + rx * bx + shift * 0.35;
      if (st === "dreads") {
        drawLocRidges(ctx, color, lx, hy - ry * 0.98, hy - ry * 0.12, rx * 0.14, strokeWidth * 0.85);
      } else {
        drawBraidDetail(ctx, color, lx, hy - ry * 0.98, hy - ry * 0.14, rx * 0.12, strokeWidth * 0.85);
      }
    }
  } else if (st === "big-curls") {
    drawCoilClusters(ctx, color, hx + shift * 0.2, hy - ry * 0.68, rx * 0.88, ry * 0.44, 9, strokeWidth * 0.9);
  } else if (isCurtains || isFeminineSoft) {
    // Crisp center/off-center part line + radiating sculpted bangs & side-lock separations
    const partX = hx + shift * 0.35;
    drawStrandHints(ctx, color, [
      [partX, hy - ry * 1.12, partX, hy - ry * 0.82, partX, hy - ry * 0.48],
      [partX - rx * 0.06, hy - ry * 0.95, hx - rx * 0.48, hy - ry * 0.76, hx - rx * 0.84, hy - ry * 0.18],
      [partX + rx * 0.06, hy - ry * 0.95, hx + rx * 0.48, hy - ry * 0.76, hx + rx * 0.84, hy - ry * 0.18],
      [hx - rx * 0.42 + shift * 0.3, hy - ry * 0.72, hx - rx * 0.46 + shift * 0.3, hy - ry * 0.38, hx - rx * 0.36 + shift * 0.3, hy - ry * 0.06],
      [hx + rx * 0.42 + shift * 0.3, hy - ry * 0.72, hx + rx * 0.46 + shift * 0.3, hy - ry * 0.38, hx + rx * 0.36 + shift * 0.3, hy - ry * 0.06],
    ], strokeWidth * 0.58);
  } else if (isSwept) {
    // Swept directional side part + sleek sculpted flow lines
    const partX = hx - rx * 0.44 + shift * 0.3;
    drawStrandHints(ctx, color, [
      [partX, hy - ry * 1.08, hx - rx * 0.02 + shift * 0.3, hy - ry * 0.96, hx + rx * 0.72 + shift * 0.2, hy - ry * 0.42],
      [partX + rx * 0.12, hy - ry * 0.88, hx + rx * 0.12 + shift * 0.3, hy - ry * 0.74, hx + rx * 0.68 + shift * 0.2, hy - ry * 0.22],
      [hx - rx * 0.58, hy - ry * 0.82, hx - rx * 0.78, hy - ry * 0.56, hx - rx * 0.86, hy - ry * 0.24],
    ], strokeWidth * 0.60);
    if (st === "slick-undercut" || st === "half-shaven") {
      drawFadeHatch(ctx, color, hx, hy, rx, ry, view, strokeWidth);
    }
  } else if (isShortCrop) {
    // Crisp textured crop tufts + temple fade lines
    drawStrandHints(ctx, color, [
      [hx - rx * 0.48 + shift * 0.25, hy - ry * 0.98, hx - rx * 0.52 + shift * 0.25, hy - ry * 0.66, hx - rx * 0.46 + shift * 0.25, hy - ry * 0.34],
      [hx - rx * 0.10 + shift * 0.3, hy - ry * 1.04, hx - rx * 0.08 + shift * 0.3, hy - ry * 0.68, hx - rx * 0.04 + shift * 0.3, hy - ry * 0.32],
      [hx + rx * 0.32 + shift * 0.3, hy - ry * 1.00, hx + rx * 0.36 + shift * 0.3, hy - ry * 0.66, hx + rx * 0.42 + shift * 0.3, hy - ry * 0.34],
    ], strokeWidth * 0.58);
    drawFadeHatch(ctx, color, hx, hy, rx, ry, view, strokeWidth);
  } else {
    // Fluffy layered / messy-fringe / layered-mop sculpted lock separations
    drawStrandHints(ctx, color, [
      [hx - rx * 0.52 + shift * 0.25, hy - ry * 1.02, hx - rx * 0.62 + shift * 0.25, hy - ry * 0.58, hx - rx * 0.64 + shift * 0.25, hy - ry * 0.12],
      [hx - rx * 0.14 + shift * 0.3, hy - ry * 1.08, hx - rx * 0.18 + shift * 0.3, hy - ry * 0.62, hx - rx * 0.24 + shift * 0.3, hy - ry * 0.08],
      [hx + rx * 0.22 + shift * 0.3, hy - ry * 1.06, hx + rx * 0.24 + shift * 0.3, hy - ry * 0.60, hx + rx * 0.16 + shift * 0.3, hy - ry * 0.06],
      [hx + rx * 0.56 + shift * 0.25, hy - ry * 0.98, hx + rx * 0.66 + shift * 0.25, hy - ry * 0.56, hx + rx * 0.66 + shift * 0.25, hy - ry * 0.14],
    ], strokeWidth * 0.58);
  }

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
  const drawSpiralDetail = (bx: number, by: number, r: number) => {
    ctx.save();
    ctx.strokeStyle = hairInk(color, 0.7);
    ctx.lineWidth = Math.max(1.3, strokeWidth * 0.52);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.58, 0.3, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.28, Math.PI * 0.8, Math.PI * 2.1);
    ctx.stroke();
    ctx.restore();
  };

  if (st === "space-buns") {
    const drawBun = (bx: number, by: number, r: number) => {
      const build = () => {
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
      };
      fillAndOutlineHair(ctx, build, color, by - r, by + r, strokeWidth, true, bx, by, r, r);
      drawSpiralDetail(bx, by, r);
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
    drawSpiralDetail(bx, by, r * 0.9);
    drawHairTie(ctx, bx, by + r * 0.72, r * 1.1, r * 0.28, 0, color, strokeWidth);
  }
}
