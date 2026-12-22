import * as THREE from "three";
import { FaceStyle } from "@studiofeed/shared";

const INK = "#3a2822";
const CACHE = new Map<string, THREE.CanvasTexture>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#4a2a18").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0");
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number, rInner: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawOpenChibiEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  opts: {
    rx: number;
    ry: number;
    eyeColor: string;
    skinTone: string;
    isFemale: boolean;
    lidDrop?: number; // 0..0.55 fraction of top covered by eyelid
    pupilScale?: number;
    starry?: boolean;
    fierceSlant?: number; // radians tilt for upper lid
    side: -1 | 1;
  }
) {
  const { rx, ry, eyeColor, skinTone, isFemale, lidDrop = 0, pupilScale = 1.0, starry = false, fierceSlant = 0, side } = opts;

  ctx.save();
  // Clip to eye oval
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Colored iris (fills ~80% of chibi eye width for classic cute look)
  const irisRx = rx * 0.78;
  const irisRy = ry * 0.86;
  const irisCy = cy + ry * 0.04;
  const irisDark = mixHex(eyeColor, "#120c0a", 0.42);
  const irisLight = mixHex(eyeColor, "#ffffff", 0.44);

  const grad = ctx.createLinearGradient(cx, irisCy - irisRy, cx, irisCy + irisRy);
  grad.addColorStop(0.0, irisDark);
  grad.addColorStop(0.45, eyeColor);
  grad.addColorStop(0.88, irisLight);
  grad.addColorStop(1.0, irisLight);

  ctx.beginPath();
  ctx.ellipse(cx, irisCy, irisRx, irisRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Upper iris shadow band
  ctx.fillStyle = "rgba(18, 12, 10, 0.24)";
  ctx.fillRect(cx - rx - 4, cy - ry - 4, rx * 2 + 8, ry * 0.56);

  // Dark pupil
  ctx.beginPath();
  ctx.ellipse(cx, irisCy + ry * 0.02, irisRx * 0.48 * pupilScale, irisRy * 0.50 * pupilScale, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#16100e";
  ctx.fill();

  // Luminous lower iris crescent highlight
  ctx.beginPath();
  ctx.ellipse(cx, irisCy + irisRy * 0.56, irisRx * 0.56, irisRy * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = starry ? "rgba(255, 252, 220, 0.85)" : "rgba(255, 255, 255, 0.35)";
  ctx.fill();

  // Crisp catchlights
  if (starry) {
    ctx.fillStyle = "#ffffff";
    drawFourPointStar(ctx, cx - irisRx * 0.30, irisCy - irisRy * 0.28, 13, 4.5);
    ctx.fillStyle = "#fef08a";
    drawFourPointStar(ctx, cx + irisRx * 0.34, irisCy + irisRy * 0.30, 7.5, 2.8);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - irisRx * 0.34, irisCy - irisRy * 0.30, rx * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + irisRx * 0.30, irisCy + irisRy * 0.34, rx * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional droopy / sleepy / smirk / fierce upper eyelid
  if (lidDrop > 0.01) {
    const lidY = cy - ry + ry * 2 * lidDrop;
    ctx.save();
    ctx.translate(cx, lidY);
    ctx.rotate(fierceSlant * side);
    ctx.fillStyle = skinTone;
    ctx.fillRect(-rx * 1.5, -ry * 2.2, rx * 3.0, ry * 2.2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = isFemale ? 8.5 : 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-rx * 1.25, 0);
    ctx.lineTo(rx * 1.25, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end clip

  // Crisp outer ink outline around eye
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Thick chibi upper lash arc (when not fully covered by flat lid)
  if (lidDrop < 0.15) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = isFemale ? 9.5 : 8.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1, rx * 1.03, ry * 1.02, 0, Math.PI * 1.10, Math.PI * 1.90);
    ctx.stroke();
    if (isFemale) {
      // Cute subtle outer corner lash flick
      const ex = cx + side * rx * 0.96;
      const ey = cy - ry * 0.34;
      ctx.lineWidth = 6.0;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + side * 9, ey - 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function createChibiFaceTexture(
  faceStyle: FaceStyle,
  eyeColor: string,
  hairColor: string,
  skinTone: string,
  isFemale: boolean
): THREE.CanvasTexture {
  const safeEye = eyeColor || "#4a2a18";
  const safeHair = hairColor || "#2b1e1a";
  const safeSkin = skinTone || "#f3c6a5";
  const key = `${faceStyle}|${safeEye}|${safeHair}|${safeSkin}|${isFemale ? "f" : "m"}`;
  const existing = CACHE.get(key);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  // Normalize legacy face IDs cleanly
  const style =
    faceStyle === "classic"
      ? "friendly"
      : faceStyle === "expressive"
      ? "starry"
      : faceStyle === "dreamy"
      ? "sleepy"
      : faceStyle === "cool"
      ? "smirk"
      : faceStyle;

  const lx = 158;
  const rx = 354;
  const ey = 292;
  const my = 374;
  const browColor = mixHex(safeHair, INK, 0.55);

  // Soft curved forehead contact shadow cast gently by the bangs
  const bangGrad = ctx.createLinearGradient(0, 75, 0, 222);
  bangGrad.addColorStop(0.0, "rgba(74, 40, 30, 0.26)");
  bangGrad.addColorStop(0.55, "rgba(74, 40, 30, 0.11)");
  bangGrad.addColorStop(1.0, "rgba(74, 40, 30, 0)");
  ctx.fillStyle = bangGrad;
  ctx.beginPath();
  ctx.ellipse(256, 118, 220, 108, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm chin / lower-face blend gradient so the 2D face merges seamlessly into the shaded 3D head
  const chinGrad = ctx.createLinearGradient(0, 370, 0, 505);
  chinGrad.addColorStop(0.0, "rgba(78, 42, 32, 0)");
  chinGrad.addColorStop(1.0, "rgba(78, 42, 32, 0.16)");
  ctx.fillStyle = chinGrad;
  ctx.fillRect(0, 370, 512, 142);

  // Lush soft radial-gradient anime-chibi cheek blush
  const blushAlpha = style === "happy" || style === "starry" || style === "cat-smile" ? 0.38 : 0.26;
  for (const bx of [114, 398]) {
    const by = ey + 46;
    const rg = ctx.createRadialGradient(bx, by, 4, bx, by, 38);
    rg.addColorStop(0.0, `rgba(238, 114, 110, ${blushAlpha})`);
    rg.addColorStop(0.55, `rgba(238, 114, 110, ${blushAlpha * 0.45})`);
    rg.addColorStop(1.0, "rgba(238, 114, 110, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(bx, by, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ==================== EYES ====================
  if (style === "happy") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9.5;
    ctx.lineCap = "round";
    for (const ex of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(ex, ey + 14, 34, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (style === "wink") {
    drawOpenChibiEye(ctx, lx, ey, { rx: 40, ry: 46, eyeColor: safeEye, skinTone: safeSkin, isFemale, side: -1 });
    // Right eye playful wink '>'
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(rx + 28, ey - 16);
    ctx.lineTo(rx - 22, ey + 2);
    ctx.lineTo(rx + 28, ey + 20);
    ctx.stroke();
  } else {
    const lidDrop =
      style === "sleepy" ? 0.46 : style === "smirk" ? 0.30 : style === "fierce" ? 0.28 : style === "pout" ? 0.14 : 0;
    const eyeRx = style === "surprised" ? 43 : 40;
    const eyeRy = style === "surprised" ? 50 : style === "starry" ? 49 : 46;
    const pupilScale = style === "surprised" ? 0.62 : 1.0;
    const fierceSlant = style === "fierce" ? -0.22 : style === "pout" ? -0.08 : 0;
    for (const [ex, side] of [
      [lx, -1],
      [rx, 1]
    ] as const) {
      drawOpenChibiEye(ctx, ex, ey, {
        rx: eyeRx,
        ry: eyeRy,
        eyeColor: safeEye,
        skinTone: safeSkin,
        isFemale,
        lidDrop,
        pupilScale,
        starry: style === "starry",
        fierceSlant,
        side
      });
    }
  }

  // ==================== EYEBROWS ====================
  ctx.strokeStyle = browColor;
  ctx.lineWidth = 7.5;
  ctx.lineCap = "round";
  const by = style === "surprised" ? ey - 70 : ey - 58;
  for (const [ex, side] of [
    [lx, -1],
    [rx, 1]
  ] as const) {
    ctx.beginPath();
    if (style === "fierce") {
      ctx.moveTo(ex - side * 26, by + 12);
      ctx.lineTo(ex + side * 28, by - 12);
    } else if (style === "pout") {
      ctx.moveTo(ex - side * 24, by + 6);
      ctx.quadraticCurveTo(ex, by - 2, ex + side * 24, by - 6);
    } else if (style === "smirk") {
      const lift = side === 1 ? -10 : 4;
      ctx.moveTo(ex - 24, by + lift + 4);
      ctx.quadraticCurveTo(ex, by + lift - 10, ex + 24, by + lift + 2);
    } else if (style === "sleepy") {
      ctx.moveTo(ex - 24, by + 8);
      ctx.quadraticCurveTo(ex, by + 4, ex + 24, by + 8);
    } else if (style === "surprised") {
      ctx.moveTo(ex - 22, by + 4);
      ctx.quadraticCurveTo(ex, by - 14, ex + 22, by + 4);
    } else {
      ctx.moveTo(ex - 22, by + 4);
      ctx.quadraticCurveTo(ex, by - 7, ex + 22, by + 4);
    }
    ctx.stroke();
  }

  // ==================== MOUTH ====================
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (style === "pout") {
    // Cute chibi pout frown
    ctx.beginPath();
    ctx.arc(256, my + 24, 20, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
  } else if (style === "smirk") {
    ctx.beginPath();
    ctx.moveTo(230, my + 4);
    ctx.quadraticCurveTo(258, my + 12, 286, my - 8);
    ctx.stroke();
  } else if (style === "cat-smile") {
    // Playful ':3' cat mouth
    ctx.beginPath();
    ctx.moveTo(226, my - 2);
    ctx.quadraticCurveTo(241, my + 18, 256, my + 2);
    ctx.quadraticCurveTo(271, my + 18, 286, my - 2);
    ctx.stroke();
  } else if (style === "sleepy") {
    ctx.beginPath();
    ctx.moveTo(238, my + 4);
    ctx.quadraticCurveTo(256, my + 8, 274, my + 4);
    ctx.stroke();
  } else if (style === "happy" || style === "starry") {
    // Open cheerful D-grin with soft coral tongue
    ctx.beginPath();
    ctx.moveTo(226, my - 6);
    ctx.lineTo(286, my - 6);
    ctx.quadraticCurveTo(284, my + 32, 256, my + 32);
    ctx.quadraticCurveTo(228, my + 32, 226, my - 6);
    ctx.closePath();
    ctx.fillStyle = "#8f2d3a";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#f28b96";
    ctx.beginPath();
    ctx.ellipse(256, my + 26, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else if (style === "surprised") {
    // Cute small open 'o' mouth
    ctx.beginPath();
    ctx.ellipse(256, my + 6, 13, 17, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8f2d3a";
    ctx.fill();
    ctx.stroke();
  } else if (style === "fierce") {
    // Determined firm mouth
    ctx.beginPath();
    ctx.moveTo(232, my + 6);
    ctx.quadraticCurveTo(256, my - 4, 280, my + 6);
    ctx.stroke();
  } else if (style === "wink") {
    ctx.beginPath();
    ctx.arc(256, my - 10, 24, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  } else {
    // Default friendly gentle smile
    ctx.beginPath();
    ctx.arc(256, my - 14, 22, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (CACHE.size > 160) {
    const first = CACHE.keys().next().value;
    if (first) {
      CACHE.get(first)?.dispose();
      CACHE.delete(first);
    }
  }
  CACHE.set(key, tex);
  return tex;
}
