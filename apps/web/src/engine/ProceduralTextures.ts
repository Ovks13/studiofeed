import * as THREE from "three";
import type { VenueId } from "@studiofeed/shared";

export interface SurfaceTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  bumpScale: number;
}

const albedoCache = new Map<string, THREE.CanvasTexture>();
const bumpCache = new Map<string, THREE.CanvasTexture>();

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function finishTexture(c: HTMLCanvasElement, repeat = true, isAlbedo = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (isAlbedo) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function tintHex(hex: string, delta: number): string {
  const col = new THREE.Color(hex);
  if (delta >= 0) {
    col.lerp(new THREE.Color("#fff8ee"), Math.min(1, delta));
  } else {
    col.multiplyScalar(Math.max(0.2, 1 + delta));
  }
  return "#" + col.getHexString();
}

/** Shared grayscale bump map generator for tactile depth under directional + rim lights. */
export function getSharedBumpMap(
  kind: "wood" | "fabric" | "metal" | "brick" | "tile" | "terrazzo" | "concrete" | "sand" | "stucco" | "foliage" | "glass"
): THREE.CanvasTexture {
  const cached = bumpCache.get(kind);
  if (cached) return cached;

  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  if (kind === "wood") {
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.12) * 8 + (hash2(1, y, 7) - 0.5) * 14;
      const v = Math.max(90, Math.min(170, Math.round(132 + wave)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 2);
    }
    ctx.fillStyle = "#3a3a3a";
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(0, row * 64, size, 2);
      const sx = ((row * 97) % 180) + 32;
      ctx.fillRect(sx, row * 64, 2, 64);
    }
  } else if (kind === "fabric") {
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const checker = ((x >> 2) + (y >> 2)) & 1;
        const n = (hash2(x, y, 13) - 0.5) * 20;
        const v = Math.max(70, Math.min(190, Math.round((checker ? 148 : 112) + n)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
  } else if (kind === "metal") {
    for (let y = 0; y < size; y += 2) {
      const v = Math.round(118 + hash2(3, y, 21) * 26);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 2);
    }
  } else if (kind === "brick") {
    ctx.fillStyle = "#484848";
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const v = Math.round(145 + hash2(col, r, 31) * 35);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(col * 64 + off + 3, r * rowH + 3, 58, rowH - 6);
      }
    }
  } else if (kind === "tile") {
    ctx.fillStyle = "#424242";
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const v = Math.round(150 + hash2(col, r, 41) * 22);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(col * 64 + 3, r * 64 + 3, 58, 58);
      }
    }
  } else if (kind === "terrazzo") {
    ctx.fillStyle = "#949494";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#5c5c5c";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    for (let i = 0; i < 160; i++) {
      const x = hash2(i, 1, 51) * size;
      const y = hash2(i, 2, 51) * size;
      const r = 1.5 + hash2(i, 3, 51) * 3.5;
      const v = hash2(i, 4, 51) > 0.5 ? 168 : 118;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "concrete" || kind === "stucco") {
    const step = kind === "concrete" ? 4 : 3;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const v = Math.round(112 + hash2(x, y, kind === "concrete" ? 61 : 67) * 36);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, step, step);
      }
    }
    if (kind === "concrete") {
      ctx.strokeStyle = "#525252";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
    }
  } else if (kind === "sand") {
    for (let y = 0; y < size; y += 3) {
      const ripple = Math.sin((y / size) * Math.PI * 6) * 18;
      for (let x = 0; x < size; x += 3) {
        const grain = (hash2(x, y, 73) - 0.5) * 28;
        const v = Math.max(70, Math.min(195, Math.round(128 + ripple + grain)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 3, 3);
      }
    }
  } else if (kind === "foliage") {
    for (let i = 0; i < 90; i++) {
      const x = hash2(i, 1, 83) * size;
      const y = hash2(i, 2, 83) * size;
      const r = 8 + hash2(i, 3, 83) * 14;
      const v = Math.round(115 + hash2(i, 4, 83) * 60);
      ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "glass") {
    ctx.fillStyle = "#848484";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#a8a8a8";
    ctx.lineWidth = 8;
    for (let i = -size; i < size * 2; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - 64, size);
      ctx.stroke();
    }
  }

  const tex = finishTexture(c, true, false);
  bumpCache.set(kind, tex);
  return tex;
}

/** Tactile woven upholstery fabric texture (sofas, couches, armchairs, booths). */
export function getFabricWeaveTexture(hex: string): THREE.CanvasTexture {
  const key = "fabric:" + hex.toLowerCase();
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);

  const light = tintHex(hex, 0.14);
  const dark = tintHex(hex, -0.10);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x >> 2) + (y >> 2)) & 1;
      ctx.fillStyle = alt ? light : dark;
      ctx.globalAlpha = 0.20 + hash2(x, y, 17) * 0.10;
      ctx.fillRect(x, y, alt ? 3 : 2, alt ? 2 : 3);
    }
  }
  ctx.globalAlpha = 1;
  const tex = finishTexture(c, true, true);
  tex.repeat.set(2, 2);
  albedoCache.set(key, tex);
  return tex;
}

/** Warm illustrated wood plank/grain texture (desks, tables, stools, speaker cabinets, benches). */
export function getWoodGrainTexture(hex: string): THREE.CanvasTexture {
  const key = "wood:" + hex.toLowerCase();
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);

  const grainDark = tintHex(hex, -0.18);
  const grainLight = tintHex(hex, 0.14);
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.16) * 0.5 + 0.5;
    ctx.fillStyle = wave > 0.5 ? grainLight : grainDark;
    ctx.globalAlpha = 0.16 + hash2(2, y, 29) * 0.10;
    ctx.fillRect(0, y, size, 2);
  }
  // Subtle wood knots & plank seams
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = grainDark;
  ctx.fillRect(0, 63, size, 2);
  ctx.beginPath();
  ctx.ellipse(42, 30, 12, 3.5, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(96, 94, 10, 3, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const tex = finishTexture(c, true, true);
  tex.repeat.set(1.5, 1.5);
  albedoCache.set(key, tex);
  return tex;
}

/** Brushed anodized metal texture (DJ booths, stage trusses, terminal benches, mic stands). */
export function getBrushedMetalTexture(hex: string): THREE.CanvasTexture {
  const key = "metal:" + hex.toLowerCase();
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, tintHex(hex, 0.18));
  grad.addColorStop(0.5, hex);
  grad.addColorStop(1, tintHex(hex, -0.14));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.10)";
    ctx.fillRect(0, y, size, 1);
  }

  const tex = finishTexture(c, true, true);
  albedoCache.set(key, tex);
  return tex;
}

/** Painterly chibi foliage texture with subtle leaf clusters & sunlit highlight dabs. */
export function getFoliageTexture(hex: string): THREE.CanvasTexture {
  const key = "foliage:" + hex.toLowerCase();
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, tintHex(hex, 0.22));
  grad.addColorStop(0.55, hex);
  grad.addColorStop(1, tintHex(hex, -0.20));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const hi = tintHex(hex, 0.30);
  const sh = tintHex(hex, -0.24);
  for (let i = 0; i < 65; i++) {
    const x = hash2(i, 1, 91) * size;
    const y = hash2(i, 2, 91) * size;
    const rx = 5 + hash2(i, 3, 91) * 8;
    const ry = 3 + hash2(i, 4, 91) * 5;
    const rot = hash2(i, 5, 91) * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = i % 2 === 0 ? hi : sh;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  const tex = finishTexture(c, true, true);
  albedoCache.set(key, tex);
  tex.userData.plantColor = hex;
  return tex;
}

/** Glossy glass curtain-wall reflection streak texture (The Hub terminal windows & room windows). */
export function getGlassReflectionTexture(tint = "#bae6fd"): THREE.CanvasTexture {
  const key = "glass:" + tint.toLowerCase();
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, tintHex(tint, 0.28));
  grad.addColorStop(0.55, tint);
  grad.addColorStop(1, tintHex(tint, -0.18));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal sunlit reflection streaks
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(74, 0);
  ctx.lineTo(14, size);
  ctx.lineTo(-20, size);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.moveTo(110, 0);
  ctx.lineTo(132, 0);
  ctx.lineTo(72, size);
  ctx.lineTo(52, size);
  ctx.closePath();
  ctx.fill();

  const tex = finishTexture(c, true, true);
  albedoCache.set(key, tex);
  return tex;
}

export interface FacadeWindowInfo {
  seed: number;
  warmLight: string;
}

/**
 * Illustrated repeating skyscraper facade texture (brick/glass/stucco courses + 3-tone lit/dark windows).
 * Lets rooftop background buildings and host skyscraper skirts plunge down to y = -58
 * with crisp continuous architectural detail and near-zero extra draw calls!
 */
export function getSkyscraperFacadeTexture(
  city: "tokyo" | "nyc" | "cdmx",
  wallHex: string,
  sideHex: string,
  winA: string,
  winB: string,
  seed: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const key = `facade:${city}:${wallHex}:${sideHex}:${winA}:${winB}:${seed}:${repeatX.toFixed(1)}:${repeatY.toFixed(1)}`;
  const cached = albedoCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);

  // Base masonry / architectural panel tone
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical architectural shading & masonry/panel micro-grain
  const panelGrad = ctx.createLinearGradient(0, 0, w, 0);
  panelGrad.addColorStop(0, "rgba(18,16,32,0.18)");
  panelGrad.addColorStop(0.15, "rgba(255,255,255,0.06)");
  panelGrad.addColorStop(0.85, "rgba(255,255,255,0.03)");
  panelGrad.addColorStop(1, "rgba(18,16,32,0.22)");
  ctx.fillStyle = panelGrad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal mortar / cladding texture lines
  ctx.fillStyle = "rgba(45, 31, 26, 0.14)";
  for (let y = 0; y < h; y += 16) {
    ctx.fillRect(0, y, w, 1.5);
  }

  // 8 stories x 4 window bays per tile
  const cols = 4;
  const rows = 8;
  const cellW = w / cols;
  const cellH = h / rows;
  const winC = seed % 2 === 0 ? "#67e8f9" : "#fda4af";
  const winDark = city === "cdmx" ? "#261b30" : "#151226";

  for (let r = 0; r < rows; r++) {
    // Recessed floor spandrel band
    ctx.fillStyle = sideHex;
    ctx.globalAlpha = 0.62;
    ctx.fillRect(0, r * cellH + cellH - 7, w, 6);
    ctx.globalAlpha = 1;

    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + 12;
      const wy = r * cellH + 11;
      const ww = cellW - 24;
      const wh = cellH - 24;
      const k = Math.floor(hash2(col + seed * 3, r + seed * 7, seed + 11) * 8);
      const isDark = k === 0 || k === 3;
      const litCol = k === 6 ? winC : k === 5 || k === 2 ? winB : winA;

      // Dark-brown ink window frame
      ctx.fillStyle = "#2d1f1a";
      ctx.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);

      if (isDark) {
        const dg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        dg.addColorStop(0, "#24223d");
        dg.addColorStop(1, winDark);
        ctx.fillStyle = dg;
        ctx.fillRect(wx, wy, ww, wh);
        // subtle sky reflection streak
        ctx.fillStyle = "rgba(186,230,253,0.16)";
        ctx.fillRect(wx + 3, wy + 3, 5, wh - 6);
      } else {
        const lg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        lg.addColorStop(0, tintHex(litCol, 0.25));
        lg.addColorStop(0.65, litCol);
        lg.addColorStop(1, tintHex(litCol, -0.18));
        ctx.fillStyle = lg;
        ctx.fillRect(wx, wy, ww, wh);
        // Window mullion crosshair
        ctx.fillStyle = "rgba(45, 31, 26, 0.42)";
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        ctx.fillRect(wx, wy + wh * 0.52, ww, 2);
      }

      // Window sill highlight
      ctx.fillStyle = "rgba(255,248,235,0.22)";
      ctx.fillRect(wx - 2, wy + wh + 2, ww + 4, 2.5);
    }
  }

  const tex = finishTexture(c, true, true);
  tex.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
  albedoCache.set(key, tex);
  tex.userData.facadeWindows = { seed, warmLight: winA === "#67e8f9" ? "#fde68a" : winA } satisfies FacadeWindowInfo;
  return tex;
}

/** Pick the best matching bump map and bump scale for a venue's floor material. */
export function getVenueFloorBump(venueId: VenueId | null, floorPattern?: string): { bumpMap: THREE.CanvasTexture; bumpScale: number } {
  if (!venueId) {
    if (floorPattern === "wood" || floorPattern === "oak" || floorPattern === "walnut" || floorPattern === "parquet") {
      return { bumpMap: getSharedBumpMap("wood"), bumpScale: 0.032 };
    }
    if (floorPattern === "carpet" || floorPattern === "rug" || floorPattern === "plush") {
      return { bumpMap: getSharedBumpMap("fabric"), bumpScale: 0.038 };
    }
    if (floorPattern === "checker" || floorPattern === "tile" || floorPattern === "marble") {
      return { bumpMap: getSharedBumpMap("tile"), bumpScale: 0.025 };
    }
    return { bumpMap: getSharedBumpMap("wood"), bumpScale: 0.026 };
  }

  switch (venueId) {
    case "the-hub":
      return { bumpMap: getSharedBumpMap("terrazzo"), bumpScale: 0.018 };
    case "nyc-boroughs":
    case "london-soho-arches":
      return { bumpMap: getSharedBumpMap("brick"), bumpScale: 0.038 };
    case "berlin-underground":
    case "seoul-hongdae-night":
      return { bumpMap: getSharedBumpMap("concrete"), bumpScale: 0.030 };
    case "mexico-city-roma-plaza":
    case "las-vegas-strip":
      return { bumpMap: getSharedBumpMap("tile"), bumpScale: 0.028 };
    case "ibiza-superclub":
    case "miami-wynwood":
    case "rio-carnival":
      return { bumpMap: getSharedBumpMap("sand"), bumpScale: 0.034 };
    case "sydney-harbour-deck":
    case "bangkok-nightlife":
      return { bumpMap: getSharedBumpMap("wood"), bumpScale: 0.034 };
    case "iceland-aurora-lagoon":
      return { bumpMap: getSharedBumpMap("concrete"), bumpScale: 0.042 };
    default:
      return { bumpMap: getSharedBumpMap("tile"), bumpScale: 0.025 };
  }
}
