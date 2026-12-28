import * as THREE from "three";

/**
 * Illustrated 2D sprite pipeline for StudioFeed furniture.
 *
 * Loads transparent illustrated PNG sprites (served from
 * `${import.meta.env.BASE_URL}sprites/furniture/` so local dev, preview and
 * GitHub Pages under /studiofeed/ all resolve identically), caches them as
 * HTMLImageElements (2D fallback) and THREE.Textures (3D renderer), and
 * produces custom-colour tinted variants on an offscreen canvas.
 */

export type SpriteRotation = 0 | 1 | 2 | 3;

export interface FurnitureSpriteEntry {
  /** Sprite file key (without .png) inside sprites/furniture/. */
  spriteKey: string;
  /** Footprint width in tiles (informational / shadow sizing). */
  widthTiles: number;
  /** On-screen sprite height in world units (before isometric pitch compensation). */
  heightWorld: number;
  /** Horizontal stretch applied to the sprite (used to widen the 3-seat couch). */
  widthScale: number;
  /** Screen-space vertical nudge in world units (+ moves the sprite down on screen). */
  yOffset: number;
  /** True when the sprite art is mirrored relative to the stored file. */
  flipX: boolean;
  /** True when this rotation shows the back of the piece (backrest on the near side). */
  backView: boolean;
  /** Ground contact shadow radii in world units. */
  shadowRx: number;
  shadowRz: number;
  /** How far below the tile centre the bottom of the art is anchored (world units). */
  anchorBelow: number;
}

type Family =
  | "chair" | "couch" | "pc-desk" | "speaker"
  | "chair-retro" | "chair-modern"
  | "couch-retro" | "couch-retro-velvet" | "couch-booth" | "couch-modern" | "sofa-modern"
  | "stool" | "sidetable" | "coffeetable" | "fridge"
  | "minifridge" | "speaker-retro" | "speaker-modern" | "divider-half" | "divider-full";

interface FamilySpec {
  heightWorld: number;
  widthScale: number;
  widthTiles: number;
  yOffset: number;
  shadowRx: number;
  shadowRz: number;
  /** Which mask rule to use when tinting. */
  tint: "chair" | "couch" | "wood" | "none" | "auto";
  /** How far below the tile centre the bottom of the art is anchored. */
  anchorBelow: number;
}

// Tuned against the in-game Aura (standing sprite screen height 2.65 world units).
const FAMILIES: Record<Family, FamilySpec> = {
  chair: { heightWorld: 1.38, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.47, shadowRz: 0.47, tint: "chair", anchorBelow: 0.28 },
  couch: { heightWorld: 1.38, widthScale: 1.08, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.47, tint: "couch", anchorBelow: 0.46 },
  "pc-desk": { heightWorld: 1.82, widthScale: 1.0, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.48, tint: "wood", anchorBelow: 0.42 },
  speaker: { heightWorld: 1.65, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.46, shadowRz: 0.46, tint: "wood", anchorBelow: 0.26 },
  "chair-retro": { heightWorld: 1.28, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.47, shadowRz: 0.47, tint: "auto", anchorBelow: 0.28 },
  "chair-modern": { heightWorld: 1.34, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.46, shadowRz: 0.46, tint: "auto", anchorBelow: 0.28 },
  "couch-retro": { heightWorld: 1.36, widthScale: 1.05, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.47, tint: "auto", anchorBelow: 0.46 },
  "couch-retro-velvet": { heightWorld: 1.36, widthScale: 1.05, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.47, tint: "auto", anchorBelow: 0.46 },
  "couch-booth": { heightWorld: 1.34, widthScale: 1.05, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.47, tint: "auto", anchorBelow: 0.46 },
  "couch-modern": { heightWorld: 1.28, widthScale: 1.05, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.47, tint: "auto", anchorBelow: 0.46 },
  "sofa-modern": { heightWorld: 1.24, widthScale: 1.05, widthTiles: 2, yOffset: 0.0, shadowRx: 0.96, shadowRz: 0.48, tint: "auto", anchorBelow: 0.46 },
  stool: { heightWorld: 1.12, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.42, shadowRz: 0.42, tint: "auto", anchorBelow: 0.24 },
  sidetable: { heightWorld: 0.92, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.44, shadowRz: 0.44, tint: "auto", anchorBelow: 0.24 },
  coffeetable: { heightWorld: 0.72, widthScale: 1.0, widthTiles: 2, yOffset: 0.0, shadowRx: 0.94, shadowRz: 0.46, tint: "auto", anchorBelow: 0.38 },
  fridge: { heightWorld: 2.18, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.48, shadowRz: 0.48, tint: "auto", anchorBelow: 0.28 },
  minifridge: { heightWorld: 1.24, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.45, shadowRz: 0.45, tint: "auto", anchorBelow: 0.26 },
  "speaker-retro": { heightWorld: 1.62, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.46, shadowRz: 0.46, tint: "auto", anchorBelow: 0.26 },
  "speaker-modern": { heightWorld: 1.7, widthScale: 1, widthTiles: 1, yOffset: 0.0, shadowRx: 0.46, shadowRz: 0.46, tint: "auto", anchorBelow: 0.26 },
  "divider-half": { heightWorld: 1.22, widthScale: 1.02, widthTiles: 2, yOffset: 0.0, shadowRx: 0.94, shadowRz: 0.34, tint: "auto", anchorBelow: 0.38 },
  "divider-full": { heightWorld: 1.98, widthScale: 1.02, widthTiles: 2, yOffset: 0.0, shadowRx: 0.94, shadowRz: 0.34, tint: "auto", anchorBelow: 0.38 }
};

/**
 * Cozy hand-illustrated sprites are fitted into the previous sprite canvases, and the
 * wider-aspect drawings (PC desk front, modern chair, mini fridges, mid-century stool, ...)
 * end up with transparent padding above the art. The renderer sizes a sprite by its full
 * image height, so that padding would shrink the drawing on screen.
 *
 * Each factor is the square root of oldContentHeight / newContentHeight for that sprite.
 * Restoring the full height ratio also widens these wider-aspect drawings by the same
 * factor (PC desk front x1.61, modern chair x1.65), which made them swamp neighbouring
 * tiles and the seated Aura, so the square root splits the correction between height and
 * footprint: pieces regain most of their lost height while staying close to their tile.
 * The factor multiplies the sprite height AND width equally (uniform, aspect-preserving); the bottom edge stays anchored, so
 * bases remain grounded on the tile. sofa-modern fills its canvas height and needs no boost.
 */
const COZY_CONTENT_SCALE: Record<string, number> = {
  "chair-modern-ne": 1.313,
  "chair-modern-nw": 1.313,
  "chair-modern-se": 1.283,
  "chair-modern-sw": 1.283,
  "chair-ne": 1.155,
  "chair-nw": 1.155,
  "chair-retro-ne": 1.131,
  "chair-retro-nw": 1.131,
  "chair-retro-se": 1.152,
  "chair-retro-sw": 1.152,
  "chair-se": 1.180,
  "chair-sw": 1.194,
  "coffeetable-mid-ne": 1.108,
  "coffeetable-mid-nw": 1.108,
  "coffeetable-mid-se": 1.108,
  "coffeetable-mid-sw": 1.108,
  "coffeetable-modern-ne": 1.100,
  "coffeetable-modern-nw": 1.100,
  "coffeetable-modern-se": 1.100,
  "coffeetable-modern-sw": 1.100,
  "coffeetable-retro-ne": 1.159,
  "coffeetable-retro-nw": 1.159,
  "coffeetable-retro-se": 1.159,
  "coffeetable-retro-sw": 1.159,
  "couch-booth-ne": 1.090,
  "couch-booth-nw": 1.090,
  "couch-booth-se": 1.086,
  "couch-booth-sw": 1.086,
  "couch-modern-ne": 1.072,
  "couch-modern-nw": 1.072,
  "couch-modern-se": 1.088,
  "couch-modern-sw": 1.088,
  "couch-ne": 1.115,
  "couch-nw": 1.115,
  "couch-retro-ne": 1.063,
  "couch-retro-nw": 1.063,
  "couch-retro-se": 1.017,
  "couch-retro-sw": 1.017,
  "couch-retro-velvet-ne": 1.027,
  "couch-retro-velvet-nw": 1.027,
  "couch-retro-velvet-se": 1.055,
  "couch-retro-velvet-sw": 1.055,
  "couch-se": 1.094,
  "couch-sw": 1.094,
  "divider-full-ne": 1.026,
  "divider-full-nw": 1.026,
  "divider-full-se": 1.026,
  "divider-full-sw": 1.026,
  "divider-half-ne": 1.168,
  "divider-half-nw": 1.168,
  "divider-half-se": 1.168,
  "divider-half-sw": 1.168,
  "fridge-mid-ne": 1.071,
  "fridge-mid-nw": 1.071,
  "fridge-mid-se": 1.035,
  "fridge-mid-sw": 1.035,
  "fridge-modern-ne": 1.159,
  "fridge-modern-nw": 1.159,
  "fridge-modern-se": 1.155,
  "fridge-modern-sw": 1.155,
  "fridge-retro-ne": 1.030,
  "fridge-retro-nw": 1.030,
  "fridge-retro-se": 1.030,
  "fridge-retro-sw": 1.030,
  "minifridge-mid-ne": 1.236,
  "minifridge-mid-nw": 1.236,
  "minifridge-mid-se": 1.224,
  "minifridge-mid-sw": 1.224,
  "minifridge-modern-ne": 1.229,
  "minifridge-modern-nw": 1.229,
  "minifridge-modern-se": 1.236,
  "minifridge-modern-sw": 1.236,
  "minifridge-retro-ne": 1.231,
  "minifridge-retro-nw": 1.231,
  "minifridge-retro-se": 1.208,
  "minifridge-retro-sw": 1.208,
  "pc-desk-ne": 1.079,
  "pc-desk-nw": 1.079,
  "pc-desk-se": 1.268,
  "pc-desk-sw": 1.268,
  "sidetable-mid-ne": 1.159,
  "sidetable-mid-nw": 1.159,
  "sidetable-mid-se": 1.159,
  "sidetable-mid-sw": 1.159,
  "sidetable-modern-ne": 1.147,
  "sidetable-modern-nw": 1.147,
  "sidetable-modern-se": 1.147,
  "sidetable-modern-sw": 1.147,
  "sidetable-retro-ne": 1.068,
  "sidetable-retro-nw": 1.068,
  "sidetable-retro-se": 1.068,
  "sidetable-retro-sw": 1.068,
  "speaker-modern-ne": 1.086,
  "speaker-modern-nw": 1.086,
  "speaker-modern-se": 1.068,
  "speaker-modern-sw": 1.068,
  "speaker-ne": 1.112,
  "speaker-nw": 1.112,
  "speaker-retro-ne": 1.111,
  "speaker-retro-nw": 1.111,
  "speaker-retro-se": 1.092,
  "speaker-retro-sw": 1.092,
  "speaker-se": 1.122,
  "speaker-sw": 1.122,
  "stool-mid-ne": 1.229,
  "stool-mid-nw": 1.229,
  "stool-mid-se": 1.229,
  "stool-mid-sw": 1.229,
  "stool-modern-ne": 1.129,
  "stool-modern-nw": 1.129,
  "stool-modern-se": 1.129,
  "stool-modern-sw": 1.129,
  "stool-retro-ne": 1.164,
  "stool-retro-nw": 1.164,
  "stool-retro-se": 1.164,
  "stool-retro-sw": 1.164,
};

/** itemId → sprite family (shared sizing / tint spec). */
const ITEM_FAMILY: Record<string, Family> = {
  "chair-mid": "chair",
  "chair-retro": "chair-retro",
  "chair-modern": "chair-modern",
  "couch-mid": "couch",
  "couch-retro": "couch-retro",
  "couch-booth": "couch-booth",
  "sofa-modern": "sofa-modern",
  "couch-modern": "couch-modern",
  "couch-retro-velvet": "couch-retro-velvet",
  "studio-desk-pc": "pc-desk",
  "speaker-mid": "speaker",
  "speaker-retro": "speaker-retro",
  "speaker-modern": "speaker-modern",
  "stool-retro": "stool",
  "stool-mid": "stool",
  "stool-modern": "stool",
  "sidetable-retro": "sidetable",
  "sidetable-mid": "sidetable",
  "sidetable-modern": "sidetable",
  "coffeetable-retro": "coffeetable",
  "coffeetable-mid": "coffeetable",
  "coffeetable-modern": "coffeetable",
  "fridge-retro": "fridge",
  "fridge-mid": "fridge",
  "fridge-modern": "fridge",
  "minifridge-retro": "minifridge",
  "minifridge-mid": "minifridge",
  "minifridge-modern": "minifridge",
  "divider-half": "divider-half",
  "divider-full": "divider-full"
};

/** Sprite file prefix per item where it differs from the family name. */
const ITEM_PREFIX: Record<string, string> = {
  "stool-retro": "stool-retro",
  "stool-mid": "stool-mid",
  "stool-modern": "stool-modern",
  "sidetable-retro": "sidetable-retro",
  "sidetable-mid": "sidetable-mid",
  "sidetable-modern": "sidetable-modern",
  "coffeetable-retro": "coffeetable-retro",
  "coffeetable-mid": "coffeetable-mid",
  "coffeetable-modern": "coffeetable-modern",
  "fridge-retro": "fridge-retro",
  "fridge-mid": "fridge-mid",
  "fridge-modern": "fridge-modern",
  "minifridge-retro": "minifridge-retro",
  "minifridge-mid": "minifridge-mid",
  "minifridge-modern": "minifridge-modern"
};

/**
 * Rotation → sprite direction.
 * rotation 0 faces S (screen down-left, SW front view)
 * rotation 1 faces W (screen up-left, NW back view)
 * rotation 2 faces N (screen up-right, NE back view)
 * rotation 3 faces E (screen down-right, SE front view)
 */
const ROT_DIR: Record<SpriteRotation, { dir: "sw" | "nw" | "ne" | "se"; back: boolean }> = {
  0: { dir: "sw", back: false },
  1: { dir: "nw", back: true },
  2: { dir: "ne", back: true },
  3: { dir: "se", back: false }
};

/** Footprint length in tiles along the piece's long axis (1 for single-tile pieces). */
export function furnitureSpriteWidthTiles(itemId: string): number {
  const fam = ITEM_FAMILY[itemId];
  return fam ? FAMILIES[fam].widthTiles : 1;
}

export function isSpriteFurniture(itemId: string): boolean {
  return itemId in ITEM_FAMILY;
}

export function getFurnitureSprite(itemId: string, rotation: number): FurnitureSpriteEntry | null {
  const fam = ITEM_FAMILY[itemId];
  if (!fam) return null;
  const rot = ((((Math.round(rotation) % 4) + 4) % 4) as SpriteRotation);
  const spec = FAMILIES[fam];
  const rd = ROT_DIR[rot];
  const cozyScale = COZY_CONTENT_SCALE[(ITEM_PREFIX[itemId] ?? fam) + "-" + rd.dir] ?? 1;
  return {
    spriteKey: (ITEM_PREFIX[itemId] ?? fam) + "-" + rd.dir,
    widthTiles: spec.widthTiles,
    heightWorld: spec.heightWorld * cozyScale,
    widthScale: spec.widthScale,
    yOffset: spec.yOffset,
    flipX: false,
    backView: rd.back,
    shadowRx: spec.shadowRx,
    shadowRz: spec.shadowRz,
    anchorBelow: spec.anchorBelow
  };
}

const PREFIX_FAMILY: Record<string, Family> = (() => {
  const m: Record<string, Family> = {};
  for (const [itemId, fam] of Object.entries(ITEM_FAMILY)) m[ITEM_PREFIX[itemId] ?? fam] = fam;
  return m;
})();

function spriteFamily(spriteKey: string): Family {
  return PREFIX_FAMILY[spriteKey.replace(/-(se|sw|ne|nw)$/, "")] ?? "chair";
}

const BASE = (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL || "/";

export function spriteUrl(spriteKey: string): string {
  return BASE.replace(/\/?$/, "/") + "sprites/furniture/" + spriteKey + ".png";
}

interface LoadedSprite {
  img: HTMLCanvasElement | HTMLImageElement;
  texture: THREE.Texture;
  width: number;
  height: number;
}

const loaded = new Map<string, LoadedSprite>();
const pending = new Map<string, Promise<LoadedSprite | null>>();
const tintedImages = new Map<string, HTMLCanvasElement>();
const tintedTextures = new Map<string, THREE.Texture>();
const listeners = new Set<() => void>();
let version = 0;

/** Increments whenever a sprite finishes loading (lets renderers rebuild meshes). */
export function spriteAssetVersion(): number {
  return version;
}

export function onSpriteAssetsLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function configureTexture(tex: THREE.Texture) {
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.premultiplyAlpha = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
}

/**
 * Ensure 100% solid opaque fills (alpha = 255) inside every furniture sprite
 * silhouette so background wall/floor lines NEVER bleed through foreground furniture.
 * Only the 1px outer anti-aliased edge keeps smooth alpha; interior pixels >= 180 snap to 255.
 */
function solidifySpriteAlpha(src: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
  if (typeof document === "undefined" || !src.naturalWidth || !src.naturalHeight) return src;
  const c = document.createElement("canvas");
  c.width = src.naturalWidth;
  c.height = src.naturalHeight;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src;
  ctx.drawImage(src, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const w = c.width;
  const h = c.height;
  const alphaAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    return px[(y * w + x) * 4 + 3];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4 + 3;
      const a = px[i];
      if (a < 24) {
        px[i] = 0;
        continue;
      }
      const edge =
        alphaAt(x - 1, y) < 24 ||
        alphaAt(x + 1, y) < 24 ||
        alphaAt(x, y - 1) < 24 ||
        alphaAt(x, y + 1) < 24;
      // Interior body pixels are fully opaque so floor/wall lines never show through.
      // Only the outer anti-aliased silhouette edge keeps its partial alpha.
      if (!edge || a >= 180) px[i] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

export function loadSprite(spriteKey: string): Promise<LoadedSprite | null> {
  const have = loaded.get(spriteKey);
  if (have) return Promise.resolve(have);
  const p = pending.get(spriteKey);
  if (p) return p;
  if (typeof Image === "undefined") return Promise.resolve(null);
  const promise = new Promise<LoadedSprite | null>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const solid = solidifySpriteAlpha(img);
      const texture = new THREE.Texture(solid);
      configureTexture(texture);
      texture.userData.shared = true;
      const entry = { img: solid, texture, width: img.naturalWidth, height: img.naturalHeight };
      loaded.set(spriteKey, entry);
      pending.delete(spriteKey);
      version++;
      listeners.forEach((cb) => cb());
      resolve(entry);
    };
    img.onerror = () => {
      pending.delete(spriteKey);
      resolve(null);
    };
    img.src = spriteUrl(spriteKey);
  });
  pending.set(spriteKey, promise);
  return promise;
}

/** Kick off loading of every registered furniture sprite. */
export function preloadFurnitureSprites() {
  const keys = new Set<string>();
  for (const [itemId, fam] of Object.entries(ITEM_FAMILY)) {
    for (const d of ["se", "sw", "ne", "nw"]) keys.add((ITEM_PREFIX[itemId] ?? fam) + "-" + d);
  }
  keys.forEach((k) => void loadSprite(k));
}

function hexToRgb(hex: string): [number, number, number] | null {
  let h = hex.trim().replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h: number;
  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

function hue2rgb(p: number, q: number, t: number) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = h / 360;
  return [hue2rgb(p, q, hk + 1 / 3), hue2rgb(p, q, hk), hue2rgb(p, q, hk - 1 / 3)];
}

/**
 * Ink-preserving 2-tone cel furniture tinting.
 *
 * Separates dark espresso-ink outline pixels (#2e1c14 / low luminance) from
 * painted body pixels so custom-colored furniture (even very light cream, pink,
 * or pastel tints) always keeps razor-sharp #2e1c14 ink outlines untouched,
 * with smooth anti-aliasing at the ink edge and crisp 2-tone cel shading
 * (base + shadow + subtle highlight) matching the cozy illustrated aesthetic.
 *
 * Cached by spriteKey + hexColor (covers itemId + rotation + hexColor).
 */
/** Extra bottom canvas padding fraction so baked ground contact shadows are never clipped. */
export const SPRITE_SHADOW_PAD_FRAC = 0.06;

/**
 * Bake a soft warm espresso-brown ground contact shadow directly underneath a furniture
 * sprite's own painted bottom silhouette (following each column's exact lowest opaque pixel
 * so diagonal isometric bases — dividers, sofas, desks, coffee tables, chairs — align 100%
 * with the sprite's true shape and rotation angle).
 */
function bakeGroundContactShadow(source: HTMLCanvasElement | HTMLImageElement, srcW: number, srcH: number): HTMLCanvasElement {
  const padBottom = Math.max(14, Math.round(srcH * SPRITE_SHADOW_PAD_FRAC));
  const outH = srcH + padBottom;

  const probe = document.createElement("canvas");
  probe.width = srcW;
  probe.height = srcH;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  if (!pctx) return source instanceof HTMLCanvasElement ? source : probe;
  pctx.drawImage(source, 0, 0, srcW, srcH);
  const imgData = pctx.getImageData(0, 0, srcW, srcH);
  const px = imgData.data;

  // Find opaque vertical bounds and each column's lowest opaque pixel (follows exact isometric floor angle)
  let minY = srcH;
  let maxY = 0;
  const colMaxY = new Int32Array(srcW).fill(-1);
  for (let y = 0; y < srcH; y++) {
    const rowOff = y * srcW * 4;
    for (let x = 0; x < srcW; x++) {
      if (px[rowOff + x * 4 + 3] >= 120) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        colMaxY[x] = y;
      }
    }
  }

  const out = document.createElement("canvas");
  out.width = srcW;
  out.height = outH;
  const octx = out.getContext("2d");
  if (!octx) return probe;

  if (maxY > minY) {
    const bodyH = maxY - minY;
    const bandH = Math.max(8, Math.round(bodyH * 0.14));
    const sil = document.createElement("canvas");
    sil.width = srcW;
    sil.height = outH;
    const sctx = sil.getContext("2d");
    if (sctx) {
      const silData = sctx.createImageData(srcW, outH);
      const sd = silData.data;
      // Paint a compact, vertically compressed espresso-brown (#2e1c14) contact silhouette
      // hugging each column's bottom base edge so wide diagonal pieces (dividers, sofas, desks)
      // cast a tight grounded shadow strictly along their true isometric footprint.
      for (let x = 0; x < srcW; x++) {
        const by = colMaxY[x];
        if (by < 0) continue;
        const yStart = Math.max(0, by - bandH);
        for (let y = yStart; y <= by; y++) {
          const a = px[(y * srcW + x) * 4 + 3];
          if (a < 120) continue;
          // Compress upward pixels down toward the base pixel by 62% for a flat floor-hugger shadow
          const ty = Math.min(outH - 1, Math.round(by - (by - y) * 0.38));
          const di = (ty * srcW + x) * 4;
          sd[di] = 46;
          sd[di + 1] = 28;
          sd[di + 2] = 20;
          sd[di + 3] = 255;
        }
      }
      sctx.putImageData(silData, 0, 0);

      // Soft ambient shadow pass slightly below base
      const dySoft = Math.max(4, Math.round(srcH * 0.015));
      octx.save();
      octx.filter = "blur(4px)";
      octx.globalAlpha = 0.24;
      octx.drawImage(sil, 0, dySoft);
      // Tighter grounded contact pass right under legs/base
      const dyCore = Math.max(2, Math.round(srcH * 0.008));
      octx.filter = "blur(1.8px)";
      octx.globalAlpha = 0.16;
      octx.drawImage(sil, 0, dyCore);
      octx.restore();
    }
  }

  // Draw the 100% solid opaque furniture sprite strictly ON TOP of its baked ground contact shadow
  octx.filter = "none";
  octx.globalAlpha = 1;
  octx.drawImage(probe, 0, 0);
  return out;
}

export function getTintedSpriteCanvas(spriteKey: string, customColor?: string): HTMLCanvasElement | HTMLImageElement | null {
  const src = loaded.get(spriteKey);
  if (!src) {
    void loadSprite(spriteKey);
    return null;
  }
  const fam = spriteFamily(spriteKey);
  const rule = FAMILIES[fam]?.tint ?? "none";
  const hasTint = Boolean(customColor && rule !== "none" && hexToRgb(customColor));
  const key = spriteKey + ":" + (hasTint ? customColor!.toLowerCase() : "__base__");
  const cached = tintedImages.get(key);
  if (cached) return cached;
  if (!hasTint) {
    const shadowedBase = bakeGroundContactShadow(src.img, src.width, src.height);
    tintedImages.set(key, shadowedBase);
    return shadowedBase;
  }
  const target = hexToRgb(customColor!)!;

  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src.img;
  ctx.drawImage(src.img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const [th, ts, tl] = rgbToHsl(target[0], target[1], target[2]);

  // Derive 2-tone cel palette from target custom color:
  // - Base tone: player's chosen color
  // - Shadow tone: richer, slightly deeper cel shadow (never muddy)
  // - Highlight tone: soft warm cel lift
  const baseL = Math.max(0.16, Math.min(0.92, tl));
  const shadowL = Math.max(0.11, baseL * 0.77 - 0.02);
  const hiL = Math.min(0.96, baseL + (1 - baseL) * 0.24);
  const baseS = ts;
  const shadowS = ts < 0.06 ? ts : Math.min(1, ts * 1.08 + 0.03);
  const hiS = ts < 0.06 ? ts : Math.max(0, ts * 0.88);
  // Subtle warm-shift on shadow hue for cozy illustrated depth
  const shadowH = (th + (th > 40 && th < 220 ? 6 : -4) + 360) % 360;
  const [baseR, baseG, baseB] = hslToRgb(th, baseS, baseL);
  const [shadR, shadG, shadB] = hslToRgb(shadowH, shadowS, shadowL);
  const [hiR, hiG, hiB] = hslToRgb(th, hiS, hiL);

  // Reference lightness of the source material so shadow/base/highlight cel bands
  // align cleanly with the hand-illustrated sprite's existing shading.
  let refL = rule === "couch" ? 0.48 : rule === "chair" ? 0.50 : 0.42;

  let autoHue = 0;
  let autoNeutralBody = false;
  if (rule === "auto") {
    const bins = new Float64Array(36);
    const lightSum = new Float64Array(36);
    let neutralCount = 0;
    let neutralLSum = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 200) continue;
      const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < 0.26 || lum > 0.92) continue;
      const [h, s, l] = rgbToHsl(r, g, b);
      if (s < 0.16) {
        neutralCount++;
        neutralLSum += l;
        continue;
      }
      const bin = Math.min(35, Math.floor(h / 10));
      bins[bin] += s;
      lightSum[bin] += l * s;
    }
    let best = -1, bestV = 0;
    const sm = new Float64Array(36);
    for (let k = 0; k < 36; k++) sm[k] = bins[(k + 35) % 36] * 0.5 + bins[k] + bins[(k + 1) % 36] * 0.5;
    for (let k = 0; k < 36; k++) if (sm[k] > bestV) { bestV = sm[k]; best = k; }
    if (best < 0 || bestV < 60) {
      // Neutral-bodied modern furniture (grey/slate/white sofas, fridges, tables)
      if (neutralCount < 60) {
        const sb = bakeGroundContactShadow(src.img, src.width, src.height);
        tintedImages.set(key, sb);
        return sb;
      }
      autoNeutralBody = true;
      refL = neutralLSum / neutralCount;
    } else {
      autoHue = best * 10 + 5;
      let ls = 0, ws = 0;
      for (let d = -1; d <= 1; d++) { const k = (best + d + 36) % 36; ls += lightSum[k]; ws += bins[k]; }
      refL = ws > 0 ? ls / ws : 0.48;
    }
  }

  for (let i = 0; i < px.length; i += 4) {
    let a = px[i + 3];
    if (a < 24) { px[i + 3] = 0; continue; }
    if (a >= 180) { px[i + 3] = 255; a = 255; }
    const r = px[i] / 255;
    const g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    // 1) Strictly protect dark espresso-ink outlines (#2e1c14, lum ~0.12) & dark screens/drivers.
    // Smooth anti-aliased edge ramp from lum 0.20 (100% preserved ink) to 0.30 (100% tintable fill).
    if (lum <= 0.20) continue;
    const inkDist = Math.hypot(r - 0.18, g - 0.11, b - 0.078);
    if (inkDist < 0.12) continue;
    const inkMask = smooth(lum, 0.20, 0.30) * smooth(inkDist, 0.12, 0.22);
    if (inkMask <= 0) continue;

    const mx = Math.max(r, g, b);
    const [h, s, l] = rgbToHsl(r, g, b);

    // 2) Preserve crisp near-white/cream specular glints & paper highlights.
    const specKeep = lum > 0.90 && s < 0.14 ? 1 - smooth(lum, 0.90, 0.96) : 1;
    if (specKeep <= 0) continue;

    const orange = r - b;
    const warm = h >= 6 && h <= 52 && s > 0.24;
    if (rule !== "auto" && !warm) continue;

    let w = 0;
    if (rule === "chair") {
      w = smooth(orange, 0.36, 0.50) * smooth(mx, 0.48, 0.58);
    } else if (rule === "couch") {
      w = smooth(orange, 0.30, 0.44) * smooth(mx, 0.42, 0.52);
    } else if (rule === "wood") {
      w = smooth(lum, 0.24, 0.34);
    } else if (rule === "auto") {
      if (autoNeutralBody) {
        w = (1 - smooth(s, 0.18, 0.30)) * smooth(lum, 0.24, 0.34);
      } else {
        if (s < 0.16) continue;
        let dh = Math.abs(h - autoHue);
        if (dh > 180) dh = 360 - dh;
        w = (1 - smooth(dh, 24, 42)) * smooth(s, 0.16, 0.28);
      }
    }
    w *= inkMask * specKeep;
    if (w <= 0) continue;

    // 3) Crisp 2-tone cel shading (shadow -> base -> subtle highlight) driven by source luminance
    const dl = l - refL;
    let nr: number, ng: number, nb: number;
    if (dl < 0.04) {
      // Stepped cel transition between shadow tone and base tone
      const t = smooth(dl, -0.10, 0.01);
      nr = shadR + (baseR - shadR) * t;
      ng = shadG + (baseG - shadG) * t;
      nb = shadB + (baseB - shadB) * t;
    } else {
      // Subtle cel highlight on bright top planes
      const t = smooth(dl, 0.06, 0.18);
      nr = baseR + (hiR - baseR) * t;
      ng = baseG + (hiG - baseG) * t;
      nb = baseB + (hiB - baseB) * t;
    }

    px[i] = Math.round((r + (nr - r) * w) * 255);
    px[i + 1] = Math.round((g + (ng - g) * w) * 255);
    px[i + 2] = Math.round((b + (nb - b) * w) * 255);
  }
  ctx.putImageData(data, 0, 0);
  const shadowedTinted = bakeGroundContactShadow(c, src.width, src.height);
  tintedImages.set(key, shadowedTinted);
  return shadowedTinted;
}

function smooth(x: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** THREE texture for a sprite, optionally tinted. Null until the PNG has loaded. */
export function getSpriteTexture(spriteKey: string, customColor?: string): THREE.Texture | null {
  const src = loaded.get(spriteKey);
  if (!src) {
    void loadSprite(spriteKey);
    return null;
  }
  const canvasOrImg = getTintedSpriteCanvas(spriteKey, customColor);
  if (!canvasOrImg) return src.texture;
  const fam = spriteFamily(spriteKey);
  const rule = FAMILIES[fam]?.tint ?? "none";
  const hasTint = Boolean(customColor && rule !== "none" && hexToRgb(customColor));
  const key = spriteKey + ":" + (hasTint ? customColor!.toLowerCase() : "__base__");
  let tex = tintedTextures.get(key);
  if (!tex) {
    tex = new THREE.Texture(canvasOrImg);
    configureTexture(tex);
    tex.userData.shared = true;
    tintedTextures.set(key, tex);
  }
  return tex;
}

export function getLoadedSpriteSize(spriteKey: string): { width: number; height: number } | null {
  const src = loaded.get(spriteKey);
  return src ? { width: src.width, height: src.height } : null;
}

/** Image source for the 2D canvas fallback (tinted when a custom colour is set). */
export function getSpriteImageSource(spriteKey: string, customColor?: string): HTMLImageElement | HTMLCanvasElement | null {
  return getTintedSpriteCanvas(spriteKey, customColor);
}

// ───────────────────────── Three.js sprite furniture ─────────────────────────

const ISO_COS_PITCH = Math.cos(Math.PI / 6);
/** Unit vector from the scene toward the isometric orthographic camera. */
export const CAM_VIEW_DIR = new THREE.Vector3(0.6123724, 0.5, 0.6123724);

export type FurnitureShadowShape = "rect" | "strip" | "circle";

export interface FurnitureShadowProfile {
  shape: FurnitureShadowShape;
  /** World-space shadow extent along the piece's primary axis (aligned with tile X when rot 0/2, tile Z when rot 1/3). */
  length: number;
  /** World-space shadow extent perpendicular to the primary axis. */
  depth: number;
  /** Corner roundness fraction (0..0.45) for rectangular silhouettes. */
  cornerFrac: number;
}

/**
 * Compute a shape- and angle-matched floor shadow profile for a furniture piece so its
 * shadow follows the piece's exact isometric base silhouette and tile rotation.
 */
export function getFurnitureShadowProfile(
  itemId: string,
  entry: FurnitureSpriteEntry
): FurnitureShadowProfile {
  const id = itemId.toLowerCase();
  if (id.startsWith("divider-") || id.includes("divider")) {
    return { shape: "strip", length: 1.82, depth: 0.28, cornerFrac: 0.35 };
  }
  if (id.startsWith("stool-") || id.includes("round") || id.startsWith("plant-") || id.startsWith("lamp-")) {
    return { shape: "circle", length: 0.72, depth: 0.72, cornerFrac: 0.5 };
  }
  if (entry.widthTiles === 2 || id === "studio-desk-pc" || id.includes("desk")) {
    if (id.startsWith("coffeetable-")) {
      return { shape: "rect", length: 1.56, depth: 0.76, cornerFrac: 0.16 };
    }
    if (id.startsWith("couch-") || id.startsWith("sofa-") || id.startsWith("booth-")) {
      return { shape: "rect", length: 1.82, depth: 0.90, cornerFrac: 0.18 };
    }
    return { shape: "rect", length: 1.80, depth: 0.86, cornerFrac: 0.12 };
  }
  if (id.startsWith("speaker-") || id.startsWith("fridge-") || id.startsWith("minifridge-")) {
    return { shape: "rect", length: 0.76, depth: 0.72, cornerFrac: 0.12 };
  }
  return { shape: "rect", length: 0.82, depth: 0.78, cornerFrac: 0.16 };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

const shapedShadowTexCache = new Map<string, THREE.CanvasTexture>();
function getShapedShadowTexture(shape: FurnitureShadowShape, cornerFrac: number): THREE.CanvasTexture {
  const key = shape + ":" + cornerFrac.toFixed(2);
  const hit = shapedShadowTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Warm espresso-brown (#2e1c14) softly feathered shadow (~0.22 core opacity)
    if (shape === "circle") {
      const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 56);
      g.addColorStop(0, "rgba(46, 28, 20, 0.24)");
      g.addColorStop(0.65, "rgba(46, 28, 20, 0.20)");
      g.addColorStop(0.86, "rgba(46, 28, 20, 0.09)");
      g.addColorStop(1, "rgba(46, 28, 20, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    } else {
      // Multi-layer feathered rounded rectangle matching the exact furniture base angle
      const layers: [number, number][] = [
        [6, 0.035],
        [10, 0.045],
        [14, 0.055],
        [18, 0.060],
        [22, 0.065]
      ];
      for (const [pad, alpha] of layers) {
        const w = size - pad * 2;
        const h = size - pad * 2;
        const r = Math.max(4, Math.min(w, h) * cornerFrac);
        drawRoundedRectPath(ctx, pad, pad, w, h, r);
        ctx.fillStyle = `rgba(46, 28, 20, ${alpha})`;
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  shapedShadowTexCache.set(key, tex);
  return tex;
}

export interface SpriteFurnitureGroup extends THREE.Group {
  userData: {
    illustratedSprite: true;
    spriteKey: string;
    backView: boolean;
    customColor?: string;
    spriteMesh: THREE.Mesh;
    spriteMat: THREE.MeshBasicMaterial;
    basePos: THREE.Vector3;
    [k: string]: unknown;
  };
}

/**
 * Build a camera-facing illustrated sprite for a registered furniture item.
 * Returns null when the item is not registered or its PNG has not loaded yet
 * (callers fall back to the cel-shaded 3D builder in that case).
 */
export function buildSpriteFurniture(
  itemId: string,
  rotation: number,
  customColor?: string
): THREE.Group | null {
  const entry = getFurnitureSprite(itemId, rotation);
  if (!entry) return null;
  const tex = getSpriteTexture(entry.spriteKey, customColor);
  const size = getLoadedSpriteSize(entry.spriteKey);
  if (!tex || !size) return null;

  const g = new THREE.Group() as SpriteFurnitureGroup;
  g.name = "sprite-furn-" + itemId;

  // Ground contact shadow is baked directly into the sprite canvas from the sprite's own
  // bottom silhouette (100% shape- & isometric-angle-aligned, zero separate misaligned plane).
  const padPx = Math.max(14, Math.round(size.height * SPRITE_SHADOW_PAD_FRAC));
  const paddedH = size.height + padPx;
  const baseWorldH = entry.heightWorld / ISO_COS_PITCH;
  const worldH = baseWorldH * (paddedH / size.height);
  const padWorldH = worldH - baseWorldH;
  const worldW = baseWorldH * (size.width / size.height) * entry.widthScale;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    premultipliedAlpha: true,
    alphaTest: 0.02,
    opacity: 1,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
    // Billboards never write depth: neighbouring sprite quads and room walls can no
    // longer depth-slice a furniture sprite. Ordering is done by renderOrder
    // (back-to-front isometric footprint sort in ThreeSceneRenderer).
    depthWrite: false
  });
  applyFloorClipGuard(mat);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), mat);
  mesh.rotation.y = Math.PI * 0.25;
  mesh.userData.isFurnitureSprite = true;
  if (entry.flipX) mesh.scale.x = -1;

  // Anchor: keep the painted furniture body at the exact original vertical position while
  // letting the baked bottom contact shadow extend smoothly into the bottom padding below it.
  const anchorBelow = entry.anchorBelow;
  const base = new THREE.Vector3(0, baseWorldH / 2 - padWorldH / 2 - anchorBelow - entry.yOffset, 0);
  mesh.position.copy(base);
  g.add(mesh);

  g.userData = {
    illustratedSprite: true,
    spriteKey: entry.spriteKey,
    backView: entry.backView,
    customColor,
    spriteMesh: mesh,
    spriteMat: mat,
    basePos: base.clone()
  };
  return g;
}


/** Shift a sprite furniture mesh along the camera view ray (no screen-space drift). */
export function setSpriteFurnitureDepthBias(g: THREE.Group, bias: number) {
  const ud = g.userData as SpriteFurnitureGroup["userData"];
  if (!ud?.illustratedSprite) return;
  ud.spriteMesh.position.copy(ud.basePos).addScaledVector(CAM_VIEW_DIR, bias);
}

// ───────────────────────── Floor-clip guard ─────────────────────────
//
// Illustrated furniture sprites are vertical camera-facing planes whose bottom
// edge is anchored slightly BELOW the tile centre (so the footprint's front
// corner, which is lower on screen, reads as grounded). That puts the lower part
// of wide sprites (3-seat couches, desks) below y = 0, i.e. underneath the floor
// slab (tile boxes whose top is y = 0). The floor is closer to the camera there,
// so it depth-tested those pixels away and sliced the bottom off along a straight
// horizontal line.
//
// Fix: for fragments below y = 0 only, pull the fragment depth toward the camera
// by exactly the distance from the fragment to where its view ray crosses the
// floor, plus a hair, so the fragment lands just in front of the floor surface.
// Screen position is untouched, fragments above the floor keep their true depth,
// and anything standing in front of the floor at that pixel (an Aura walking past,
// another piece of furniture) is still nearer than the floor and still occludes
// the sprite correctly.
const FLOOR_GUARD_NEAR = 0.5;
const FLOOR_GUARD_FAR = 220;

function applyFloorClipGuard(mat: THREE.MeshBasicMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vSpriteWorldY;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n  vSpriteWorldY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSpriteWorldY;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
  gl_FragDepth = gl_FragCoord.z;
  if ( vSpriteWorldY < 0.0 ) {
    // distance along the view ray from the fragment up to the floor plane y = 0
    float sFloor = -vSpriteWorldY / ${CAM_VIEW_DIR.y.toFixed(6)} + 0.03;
    gl_FragDepth = gl_FragDepth - sFloor / ${(FLOOR_GUARD_FAR - FLOOR_GUARD_NEAR).toFixed(1)};
  }`
      );
  };
  mat.customProgramCacheKey = () => "sprite-floor-clip-guard";
}
