import {
  AvatarConfig,
  Direction8,
  resolveAvatarOutfit,
  sanitizeWearableHat
} from "@studiofeed/shared";
import { AuraPoseState, direction8ToViewSpec, hexToRgb } from "./IllustratedAuraColor";

export type PaperdollView = "front" | "back" | "sit-front" | "sit-3q";

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/");

function assetUrl(relPath: string): string {
  return BASE.replace(/\/?$/, "/") + "sprites/aura-paperdoll/" + relPath;
}

/** Exact set of existing -accent.png files from manifest.json (prevents 404 console errors). */
const ACCENT_FILES = new Set<string>([
  "hair/high-ponytail-back-over-accent.png",
  "hair/high-ponytail-front-over-accent.png",
  "hair/high-ponytail-sit-front-over-accent.png",
  "tops/bomber-back-accent.png",
  "tops/bomber-front-accent.png",
  "tops/bomber-sit-front-accent.png",
  "tops/hoodie-front-accent.png",
  "tops/hoodie-sit-front-accent.png",
  "tops/overshirt-front-accent.png",
  "tops/overshirt-sit-front-accent.png",
  "tops/puffer-front-accent.png",
  "tops/puffer-sit-front-accent.png",
  "tops/rugby-back-accent.png",
  "tops/rugby-front-accent.png",
  "tops/rugby-sit-front-accent.png",
  "tops/sweater-front-accent.png",
  "tops/sweater-sit-front-accent.png",
  "tops/tee-back-accent.png",
  "tops/tee-front-accent.png",
  "tops/tee-sit-front-accent.png",
  "tops/zip-hoodie-front-accent.png",
  "tops/zip-hoodie-sit-front-accent.png",
  "bottoms/overall-skirt-back-accent.png",
  "bottoms/overall-skirt-front-accent.png",
  "bottoms/overall-skirt-sit-3q-accent.png",
  "bottoms/overall-skirt-sit-front-accent.png",
  "bottoms/shorts-back-accent.png",
  "bottoms/shorts-front-accent.png",
  "bottoms/shorts-sit-3q-accent.png",
  "bottoms/shorts-sit-front-accent.png",
  "bottoms/skirt-back-accent.png",
  "bottoms/skirt-front-accent.png",
  "bottoms/skirt-sit-3q-accent.png",
  "bottoms/skirt-sit-front-accent.png",
  "shoes/chelsea-sit-3q-accent.png",
  "shoes/chelsea-sit-front-accent.png",
  "shoes/hightops-back-accent.png",
  "shoes/hightops-front-accent.png",
  "shoes/hightops-sit-3q-accent.png",
  "shoes/hightops-sit-front-accent.png",
  "shoes/loafers-sit-3q-accent.png",
  "shoes/loafers-sit-front-accent.png",
  "shoes/platform-front-accent.png",
  "shoes/platform-sit-3q-accent.png",
  "shoes/platform-sit-front-accent.png",
  "shoes/runners-back-accent.png",
  "shoes/runners-front-accent.png",
  "shoes/runners-sit-3q-accent.png",
  "shoes/runners-sit-front-accent.png",
  "shoes/skate-back-accent.png",
  "shoes/skate-front-accent.png",
  "shoes/skate-sit-3q-accent.png",
  "shoes/skate-sit-front-accent.png",
  "shoes/slides-sit-3q-accent.png",
  "shoes/slides-sit-front-accent.png",
  "shoes/sneakers-back-accent.png",
  "shoes/sneakers-front-accent.png",
  "shoes/sneakers-sit-3q-accent.png",
  "shoes/sneakers-sit-front-accent.png",
  "hats/backwards-snapback-front-accent.png",
  "hats/backwards-snapback-sit-front-accent.png",
  "hats/baseball-cap-back-accent.png",
  "hats/beanie-front-accent.png",
  "hats/beanie-sit-front-accent.png",
  "hats/fedora-back-accent.png",
  "hats/fedora-front-accent.png",
  "hats/fedora-sit-front-accent.png",
  "hats/snapback-back-accent.png"
]);

const VALID_HAIR = new Set([
  // Men's 9
  "french-crop", "slick-undercut", "wavy-curtains", "medium-flow", "textured-crop",
  "side-swept", "slicked-wave", "messy-fringe", "layered-mop",
  // Women's 9
  "top-bun", "space-buns", "twin-braids", "high-ponytail", "blunt-bob",
  "shoulder-waves", "flipped-lob", "wavy-layers", "rounded-bob",
  // Shared by men and women
  "dreads", "afro"
]);

const HAIR_ALIAS: Record<string, string | null> = {
  bald: null,
  fade: "french-crop",
  buzz: "french-crop",
  mohawk: "textured-crop",
  "half-shaven": "side-swept",
  slick: "slicked-wave",
  wavy: "messy-fringe",
  long: "wavy-layers",
  braids: "twin-braids",
  "big-curls": "afro",
  "choppy-pixie": "flipped-lob",
  buns: "space-buns",
  "twin-pigtails": "twin-braids",
  bob: "blunt-bob",
  ponytail: "high-ponytail"
};

/** Hair styles whose back layer contains a ponytail, buns, or braids that must hide under hats. */
const HAT_TUCKED_BACK_HAIR_STYLES = new Set(["high-ponytail", "space-buns", "top-bun", "twin-braids"]);
/** Clean compact hair cap drawn as the back layer for those styles while a hat is worn. */
const HAT_TUCKED_BACK_HAIR = "hat-tuck";

const VALID_FACES = new Set([
  "cat-smile", "cheerful", "friendly", "happy", "heart-eyes",
  "sleepy", "smirk", "starry", "surprised", "tongue-out", "wink"
]);

const FACE_ALIAS: Record<string, string> = {
  cool: "smirk",
  expressive: "happy",
  classic: "friendly",
  dreamy: "sleepy"
};

const LAYERED_BG_TOPS = new Set([
  "hoodie", "zip-hoodie", "puffer", "bomber", "overshirt",
  "buttondown", "sweater", "rugby", "turtleneck"
]);

const VALID_TOPS = new Set([
  "bomber", "buttondown", "cropped", "hoodie", "puffer",
  "rugby", "sweater", "tee", "turtleneck", "zip-hoodie",
  "overshirt"
]);

const TOP_ALIAS: Record<string, string> = {
  "bear-hoodie": "hoodie",
  "cat-hoodie": "hoodie",
  "frog-hoodie": "hoodie",
  "graphic-tee": "tee",
  jersey: "tee",
  tank: "tee",
  moto: "bomber",
  windbreaker: "bomber",
  tech: "bomber",
  linen: "buttondown",
  blazer: "buttondown",
  vest: "sweater"
};

const VALID_BOTTOMS = new Set([
  "baggy", "cargo", "jeans", "joggers", "overall-skirt", "shorts", "skirt", "trousers"
]);

const BOTTOM_ALIAS: Record<string, string> = {
  wideleg: "baggy"
};

const VALID_SHOES = new Set([
  "chelsea", "hightops", "loafers", "platform", "runners", "skate", "slides", "sneakers"
]);

const VALID_HATS = new Set([
  "snapback", "beanie", "baseball-cap", "backwards-snapback",
  "bucket-hat", "cadet-cap", "ivy-cap", "fedora"
]);

const HAT_ALIAS: Record<string, string | null> = {
  none: null,
  headphones: null,
  cap: "baseball-cap",
  cadet: "cadet-cap",
  beret: "ivy-cap",
  cowboy: "fedora",
  "top-hat": "fedora",
  headband: "beanie"
};

const HAT_DEFAULT_COLORS: Record<string, string> = {
  snapback: "#2f4a6b",
  beanie: "#9c4352",
  "baseball-cap": "#3b526b",
  cap: "#3b526b",
  "backwards-snapback": "#485280",
  "bucket-hat": "#5a7243",
  "cadet-cap": "#384152",
  cadet: "#384152",
  "ivy-cap": "#6e5a47",
  beret: "#8c3737",
  fedora: "#8a5a34",
  cowboy: "#a66d2e",
  "top-hat": "#2a2d34",
  headband: "#e8e2d5"
};

const VALID_GLASSES = new Set([
  "wayfarer", "round", "aviator", "oversized", "slim-rect",
  "pantos", "cat-eye", "navigator", "sport-wrap", "flat-top"
]);

const GLASSES_ALIAS: Record<string, string | null> = {
  none: null,
  "round-wire": "round",
  wayfarers: "wayfarer",
  aviators: "aviator",
  rimless: "slim-rect"
};

const VALID_ACCESSORIES = new Set([
  "gold-chain",
  "silver-chain",
  "gold-bracelet",
  "silver-bracelet",
  "gold-watch",
  "silver-watch",
  "black-sports-watch",
  "white-sports-watch",
  "gold-earrings",
  "silver-earrings",
  "crossbody-bag"
]);

const HEAD_OVER_ACCESSORIES = new Set(["gold-earrings", "silver-earrings"]);

function mapHairId(id: string | undefined): string | null {
  if (!id) return "french-crop";
  if (VALID_HAIR.has(id)) return id;
  if (id in HAIR_ALIAS) return HAIR_ALIAS[id];
  return "french-crop";
}

function mapFaceId(id: string | undefined): string {
  if (!id) return "friendly";
  if (VALID_FACES.has(id)) return id;
  return FACE_ALIAS[id] ?? "friendly";
}

function mapTopId(id: string | undefined): string {
  if (!id) return "tee";
  if (VALID_TOPS.has(id)) return id;
  return TOP_ALIAS[id] ?? "tee";
}

function mapBottomId(id: string | undefined): string {
  if (!id) return "jeans";
  if (VALID_BOTTOMS.has(id)) return id;
  return BOTTOM_ALIAS[id] ?? "jeans";
}

function mapShoeId(id: string | undefined): string {
  if (!id) return "sneakers";
  if (VALID_SHOES.has(id)) return id;
  return "sneakers";
}

function mapHatId(id: string | undefined): string | null {
  const safe = sanitizeWearableHat(id);
  if (!safe || safe === "none") return null;
  if (VALID_HATS.has(safe)) return safe;
  if (safe in HAT_ALIAS) return HAT_ALIAS[safe];
  return "snapback";
}

function mapGlassesId(id: string | undefined): string | null {
  if (!id || id === "none") return null;
  if (VALID_GLASSES.has(id)) return id;
  if (id in GLASSES_ALIAS) return GLASSES_ALIAS[id];
  return "round";
}

function mapJewelryIds(id: string | undefined): string[] {
  if (!id || id === "none") return [];
  if (VALID_ACCESSORIES.has(id)) return [id];
  switch (id) {
    case "gold-studs":
    case "hoop-earrings":
      return ["gold-earrings"];
    case "watch":
      return ["silver-watch"];
    case "chain-watch":
      return ["gold-chain", "gold-watch"];
    case "pearl-necklace":
      return ["silver-chain"];
    case "layered-chain":
      return ["gold-chain"];
    default:
      return [];
  }
}

// ---------- Image Loader & Asset Version Counter ----------

interface ImageEntry {
  img: HTMLImageElement;
  status: "loading" | "loaded" | "error";
}

const imageCache = new Map<string, ImageEntry>();
let assetVersion = 0;

export function getPaperdollAssetVersion(): number {
  return assetVersion;
}

function getOrLoadImage(relPath: string): ImageEntry {
  const existing = imageCache.get(relPath);
  if (existing) return existing;
  const img = new Image();
  img.decoding = "async";
  const entry: ImageEntry = { img, status: "loading" };
  imageCache.set(relPath, entry);
  img.onload = () => {
    entry.status = "loaded";
    assetVersion++;
  };
  img.onerror = () => {
    entry.status = "error";
    assetVersion++;
  };
  img.src = assetUrl(relPath);
  return entry;
}

export function preloadPaperdollCore(): void {
  if (typeof Image === "undefined") return;
  for (const v of ["front", "back", "sit-front"] as PaperdollView[]) {
    getOrLoadImage(`body/torso-${v}-shade.png`);
    getOrLoadImage(`body/torso-${v}-ink.png`);
    getOrLoadImage(`body/head-${v}-shade.png`);
    getOrLoadImage(`body/head-${v}-ink.png`);
  }
  getOrLoadImage("body/torso-sit-3q-shade.png");
  getOrLoadImage("body/torso-sit-3q-ink.png");
}

// ---------- Exact 2-Tone Cel Tinting Cache (RGB multiply preserving alpha & #2e1c14 ink) ----------

interface TintCacheEntry {
  canvas: HTMLCanvasElement;
  lastUsed: number;
}

const tintCache = new Map<string, TintCacheEntry>();
let tintClock = 0;
const MAX_TINT_CACHE = 320;

function getTintedCanvas(relPath: string, img: HTMLImageElement, hexColor: string): HTMLCanvasElement {
  const normHex = (hexColor || "#ffffff").toLowerCase();
  const key = relPath + "|" + normHex;
  const hit = tintCache.get(key);
  if (hit) {
    hit.lastUsed = ++tintClock;
    return hit.canvas;
  }

  const w = img.naturalWidth || 512;
  const h = img.naturalHeight || 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.drawImage(img, 0, 0, w, h);
    const [tr, tg, tb] = hexToRgb(normHex);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const rf = tr / 255;
    const gf = tg / 255;
    const bf = tb / 255;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.round(d[i] * rf);
      d[i + 1] = Math.round(d[i + 1] * gf);
      d[i + 2] = Math.round(d[i + 2] * bf);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (tintCache.size >= MAX_TINT_CACHE) {
    const entries = Array.from(tintCache.entries()).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    for (let i = 0; i < 60 && i < entries.length; i++) {
      tintCache.delete(entries[i][0]);
    }
  }
  tintCache.set(key, { canvas: c, lastUsed: ++tintClock });
  return c;
}

// ---------- Layer Stack Builder & Compositor ----------

type LimbGroup = "back" | "torso" | "shoes" | "bottoms" | "top" | "hands" | "acc" | "head";

interface DrawStep {
  relPath: string;
  tintHex?: string;
  group?: LimbGroup;
  clipTopY?: number;
  brimClip?: BrimHat;
}

type BrimHat = string;

// Left half of a line running through the middle of each brim, ending at the center.
// Hair above this line is tucked under the hat.
const BRIM_CLIP_HALF: Record<string, [number, number][]> = {
  "fedora": [[0, 134], [110, 132], [120, 130], [132, 129], [148, 127], [168, 126], [256, 125]],
  "bucket-hat": [[0, 146], [120, 141], [128, 138], [136, 136], [148, 133], [164, 130], [184, 127], [256, 123]]
};

const brimPaths = new Map<BrimHat, Path2D>();

/** Build a clip that keeps wide hairstyles below the brim or cuff of any hat. */
function ensureSharedHatClip(key: string, hatImages: HTMLImageElement[]): boolean {
  if (brimPaths.has(key)) return true;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const cx = c.getContext("2d", { willReadFrequently: true });
  if (!cx) return false;
  for (const img of hatImages) cx.drawImage(img, 0, 0, 512, 512);
  const data = cx.getImageData(0, 0, 512, 512).data;
  const cut: (number | null)[] = [];
  for (let x = 0; x < 512; x++) {
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < 220; y++) {
      if (data[(y * 512 + x) * 4 + 3] > 200) {
        if (top < 0) top = y;
        bottom = y;
      }
    }
    cut.push(top < 0 ? null : Math.max((top + bottom) / 2, bottom - 9));
  }
  let left = cut.findIndex((v) => v !== null);
  let right = 511;
  while (right >= 0 && cut[right] === null) right--;
  if (left < 0 || right < 0) return false;
  const leftCut = (cut[left] as number) + 5;
  const rightCut = (cut[right] as number) + 5;
  const path = new Path2D();
  path.moveTo(0, leftCut);
  for (let x = left; x <= right; x += 2) {
    path.lineTo(x, cut[x] ?? Math.max(leftCut, rightCut));
  }
  path.lineTo(right, rightCut);
  path.lineTo(512, rightCut);
  path.lineTo(512, 512);
  path.lineTo(0, 512);
  path.closePath();
  brimPaths.set(key, path);
  return true;
}

function getBrimPath(hat: BrimHat): Path2D {
  const cached = brimPaths.get(hat);
  if (cached) return cached;
  const left = BRIM_CLIP_HALF[hat as keyof typeof BRIM_CLIP_HALF];
  const right = left.slice(0, -1).reverse().map(([x, y]) => [512 - x, y]);
  const path = new Path2D();
  path.moveTo(0, left[0][1]);
  for (const [x, y] of [...left.slice(1), ...right]) path.lineTo(x, y);
  path.lineTo(512, 512);
  path.lineTo(0, 512);
  path.closePath();
  brimPaths.set(hat, path);
  return path;
}

function pushTintablePiece(
  steps: DrawStep[],
  folder: string,
  base: string,
  colorHex: string,
  group?: LimbGroup,
  clipTopY?: number
) {
  steps.push({ relPath: `${folder}/${base}-shade.png`, tintHex: colorHex, group, clipTopY });
  const accentRel = `${folder}/${base}-accent.png`;
  if (ACCENT_FILES.has(accentRel)) {
    steps.push({ relPath: accentRel, group, clipTopY });
  }
  steps.push({ relPath: `${folder}/${base}-ink.png`, group, clipTopY });
}

const PAPERDOLL_DRAW_SIZE = 232;
const PAPERDOLL_FEET_BASELINE = 476; // from rig.json (out of 512)

// ---------- Walk Cycle: swinging arms + stepping legs (pre-composited per cached frame) ----------

const WALK_SRC = 512;
const ARM_SPLIT_L = 199;
const ARM_SPLIT_R = 313;
const LEG_TOP = 384;
const HIP_KEEP = 404;
const SKIRT_BOTTOMS = new Set(["skirt", "overall-skirt"]);
const WRIST_ACCESSORY = /(bracelet|watch)/;

interface WalkStride {
  armL: number;
  armR: number;
  armLdx: number;
  armRdx: number;
  legL: number;
  legR: number;
  legLdx: number;
  legRdx: number;
}

/** Source-pixel offsets (512 canvas). Frame 1: image-left leg steps up, image-right arm swings up. */
const WALK_STRIDES: Record<number, WalkStride> = {
  // Larger counter-phase vertical arm swing so the swinging hands read clearly (no sideways shift, which exposed cut seams).
  1: { armL: 10, armR: -38, armLdx: 0, armRdx: 0, legL: -20, legR: 4, legLdx: -5, legRdx: 0 },
  3: { armL: -38, armR: 10, armLdx: 0, armRdx: 0, legL: 4, legR: -20, legLdx: 0, legRdx: 5 }
};

type Rect = [number, number, number, number];
const L_ARM_RECT: Rect = [0, 236, ARM_SPLIT_L, 430];
const R_ARM_RECT: Rect = [ARM_SPLIT_R, 236, WALK_SRC, 430];
const L_STUB_RECT: Rect = [0, 236, ARM_SPLIT_L + 6, 318];
const R_STUB_RECT: Rect = [ARM_SPLIT_R - 6, 236, WALK_SRC, 318];
const L_LEG_RECT: Rect = [0, LEG_TOP, 256, WALK_SRC];
const R_LEG_RECT: Rect = [256, LEG_TOP, WALK_SRC, WALK_SRC];
const HIP_RECT: Rect = [0, LEG_TOP, WALK_SRC, HIP_KEEP];

const walkPool: HTMLCanvasElement[] = [];
function acquireWalkCanvas(): HTMLCanvasElement {
  const c = walkPool.pop() ?? document.createElement("canvas");
  if (c.width !== WALK_SRC) {
    c.width = WALK_SRC;
    c.height = WALK_SRC;
  }
  const cx = c.getContext("2d");
  if (cx) {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = "source-over";
    cx.clearRect(0, 0, WALK_SRC, WALK_SRC);
  }
  return c;
}
function releaseWalkCanvas(c: HTMLCanvasElement) {
  if (walkPool.length < 24) walkPool.push(c);
}

function rectMask(rects: Rect[]): HTMLCanvasElement {
  const m = acquireWalkCanvas();
  const cx = m.getContext("2d");
  if (cx) {
    cx.fillStyle = "#000";
    for (const [x0, y0, x1, y1] of rects) cx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  return m;
}

/** Copy of src restricted to mask (keep=true) or with mask removed (keep=false). */
function maskCanvas(src: HTMLCanvasElement, mask: HTMLCanvasElement, keep: boolean): HTMLCanvasElement {
  const out = acquireWalkCanvas();
  const cx = out.getContext("2d");
  if (cx) {
    cx.drawImage(src, 0, 0);
    cx.globalCompositeOperation = keep ? "destination-in" : "destination-out";
    cx.drawImage(mask, 0, 0);
    cx.globalCompositeOperation = "source-over";
  }
  return out;
}

function drawWalkCycle(
  ctx: CanvasRenderingContext2D,
  entries: { step: DrawStep; entry: ImageEntry }[],
  stride: WalkStride,
  skirt: boolean,
  dx: number,
  dy: number,
  drawSize: number
) {
  const groups: Partial<Record<LimbGroup, HTMLCanvasElement>> = {};
  const wrist = acquireWalkCanvas();
  const wristCtx = wrist.getContext("2d");
  const groupOf = (g: LimbGroup) => {
    let c = groups[g];
    if (!c) {
      c = acquireWalkCanvas();
      groups[g] = c;
    }
    return c;
  };
  for (const { step, entry } of entries) {
    if (entry.status !== "loaded") continue;
    const src: CanvasImageSource = step.tintHex ? getTintedCanvas(step.relPath, entry.img, step.tintHex) : entry.img;
    const g = step.group ?? "head";
    if (g === "acc" && WRIST_ACCESSORY.test(step.relPath)) {
      wristCtx?.drawImage(src, 0, 0, WALK_SRC, WALK_SRC);
      continue;
    }
    const gCtx = groupOf(g).getContext("2d");
    if (step.brimClip && gCtx) {
      gCtx.save();
      gCtx.clip(getBrimPath(step.brimClip));
      gCtx.drawImage(src, 0, 0, WALK_SRC, WALK_SRC);
      gCtx.restore();
    } else if (step.clipTopY) {
      const cy = step.clipTopY;
      gCtx?.drawImage(src, 0, cy, WALK_SRC, WALK_SRC - cy, 0, cy, WALK_SRC, WALK_SRC - cy);
    } else {
      gCtx?.drawImage(src, 0, 0, WALK_SRC, WALK_SRC);
    }
  }
  const empty = acquireWalkCanvas();
  const G = (g: LimbGroup) => groups[g] ?? empty;

  const lArm = rectMask([L_ARM_RECT]);
  const rArm = rectMask([R_ARM_RECT]);
  const armsAll = rectMask([L_ARM_RECT, R_ARM_RECT]);
  const stubs = rectMask([L_STUB_RECT, R_STUB_RECT]);
  const lLeg = rectMask([L_LEG_RECT]);
  const rLeg = rectMask([R_LEG_RECT]);
  const legsAll = rectMask([L_LEG_RECT, R_LEG_RECT]);
  const hip = rectMask([HIP_RECT]);

  // Arm-removal mask = arm rects minus shoulder stubs (stubs stay on the body so lowered arms stay attached)
  const armRemove = maskCanvas(armsAll, stubs, false);
  // Leg-removal mask = leg rects minus hip band (hip band stays so lowered legs stay attached)
  const legRemove = maskCanvas(legsAll, hip, false);
  const hipLegs = maskCanvas(legsAll, hip, true);

  const temps: HTMLCanvasElement[] = [];
  const T = (c: HTMLCanvasElement) => {
    temps.push(c);
    return c;
  };

  const composeArm = (m: HTMLCanvasElement) => {
    const a = acquireWalkCanvas();
    const ax = a.getContext("2d");
    if (ax) {
      ax.drawImage(T(maskCanvas(G("torso"), m, true)), 0, 0);
      ax.drawImage(T(maskCanvas(G("top"), m, true)), 0, 0);
      ax.drawImage(T(maskCanvas(G("hands"), m, true)), 0, 0);
      ax.drawImage(T(maskCanvas(wrist, m, true)), 0, 0);
    }
    return a;
  };
  const composeLeg = (m: HTMLCanvasElement) => {
    const a = acquireWalkCanvas();
    const ax = a.getContext("2d");
    if (ax) {
      ax.drawImage(T(maskCanvas(G("torso"), m, true)), 0, 0);
      ax.drawImage(T(maskCanvas(G("shoes"), m, true)), 0, 0);
      if (!skirt) ax.drawImage(T(maskCanvas(G("bottoms"), m, true)), 0, 0);
    }
    return a;
  };

  const armL = composeArm(lArm);
  const armR = composeArm(rArm);
  const legLc = composeLeg(lLeg);
  const legRc = composeLeg(rLeg);

  const frame = acquireWalkCanvas();
  const fx = frame.getContext("2d");
  if (fx) {
    fx.drawImage(legLc, stride.legLdx, stride.legL);
    fx.drawImage(legRc, stride.legRdx, stride.legR);
    fx.drawImage(G("back"), 0, 0);
    const torso1 = T(maskCanvas(G("torso"), armRemove, false));
    fx.drawImage(T(maskCanvas(torso1, legRemove, false)), 0, 0);
    if (skirt) {
      fx.drawImage(G("bottoms"), 0, 0);
    } else {
      const bottomsStatic = T(maskCanvas(G("bottoms"), legRemove, false));
      fx.drawImage(bottomsStatic, 0, 0);
      void hipLegs;
    }
    fx.drawImage(T(maskCanvas(G("top"), armRemove, false)), 0, 0);
    const hands1 = T(maskCanvas(G("hands"), lArm, false));
    fx.drawImage(T(maskCanvas(hands1, rArm, false)), 0, 0);
    fx.drawImage(armL, stride.armLdx, stride.armL);
    fx.drawImage(armR, stride.armRdx, stride.armR);
    fx.drawImage(G("acc"), 0, 0);
    const wristStatic = T(maskCanvas(T(maskCanvas(wrist, lArm, false)), rArm, false));
    fx.drawImage(wristStatic, 0, 0);
    fx.drawImage(G("head"), 0, 0);
  }

  ctx.drawImage(frame, dx, dy, drawSize, drawSize);

  for (const c of [wrist, empty, lArm, rArm, armsAll, stubs, lLeg, rLeg, legsAll, hip, armRemove, legRemove, hipLegs, armL, armR, legLc, legRc, frame, ...temps, ...Object.values(groups)]) {
    if (c) releaseWalkCanvas(c);
  }
}

/**
 * Draw the layered 512x512 paper-doll Aura centered on (0, 0) at feet baseline.
 * Returns true if the core PNG layers are loaded and drawn; returns false while still loading
 * so the caller can render a seamless procedural fallback for the brief initial fetch.
 */
export function drawPaperdollAura(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  facing: Direction8,
  pose: AuraPoseState
): boolean {
  if (typeof Image === "undefined" || typeof document === "undefined") return false;

  const { view: turnaroundView, mirror } = direction8ToViewSpec(facing);
  const isBack = turnaroundView === "back" || turnaroundView === "backThreeQuarter";
  const isSitting = pose.action === "sit";
  const isSit3Q = isSitting && !isBack && (turnaroundView === "threeQuarter" || turnaroundView === "side");
  const lowerView: PaperdollView = isBack ? "back" : isSit3Q ? "sit-3q" : isSitting ? "sit-front" : "front";
  const view: PaperdollView = isBack ? "back" : isSitting ? "sit-front" : "front";

  const outfit = resolveAvatarOutfit(avatar);
  const skin = avatar.skinTone || "#f3c6a5";
  const hairId = mapHairId(avatar.hairStyle);
  const hairColor = avatar.hairColor || "#3d291f";
  const faceId = mapFaceId(avatar.faceStyle);
  const topId = mapTopId(outfit.topStyle);
  const topColor = outfit.topColor || "#4f6d8f";
  const bottomId = mapBottomId(outfit.bottomStyle);
  const bottomColor = outfit.bottomColor || "#3b5578";
  const shoeId = mapShoeId(outfit.shoeStyle);
  const shoeColor = outfit.shoeColor || "#ece9e2";
  const hatId = mapHatId(avatar.hat);
  const hatColor = avatar.hatColor ?? HAT_DEFAULT_COLORS[avatar.hat ?? ""] ?? HAT_DEFAULT_COLORS[hatId ?? ""] ?? outfit.accentColor ?? "#c89e5c";
  const glassesId = mapGlassesId(avatar.glasses);
  // Ponytail & bun styles bake the tail / bun domes into the "-back" hair layer, which pokes out
  // past every hat (side tail, top buns). While any hat is worn, swap that back layer for a clean
  // tucked hair cap (medium-flow) and keep the style's own front bangs / face-framing locks.
  const backHairId = hatId && hairId && HAT_TUCKED_BACK_HAIR_STYLES.has(hairId) ? HAT_TUCKED_BACK_HAIR : hairId;
  const accessories = mapJewelryIds(avatar.jewelry);
  const torsoOverAcc = accessories.filter((a) => !HEAD_OVER_ACCESSORIES.has(a));
  const headOverAcc = accessories.filter((a) => HEAD_OVER_ACCESSORIES.has(a));

  const steps: DrawStep[] = [];

  if (!isBack) {
    // FRONT / SIT-FRONT / SIT-3Q:
    // Standing: shoes -> bottoms -> tops (so baggy & cargo pants genuinely drape OVER the tops of the shoes!).
    // Sitting: bottoms -> shoes (forward-facing plush shoe soles sit IN FRONT of the splayed legs!) -> tops.
    const hattedShared = Boolean(hatId && (hairId === "dreads" || hairId === "afro"));
    if (backHairId) pushTintablePiece(steps, "hair", hattedShared ? `${backHairId}-${view}-hatted-back` : `${backHairId}-${view}-back`, hairColor, "back");
    if (!hatId && hairId && HAT_TUCKED_BACK_HAIR_STYLES.has(hairId)) {
      // Front-facing and side views: opaque buns, ponytail and braids sit behind the head and ears.
      pushTintablePiece(steps, "hair", `${hairId}-${view}-over`, hairColor, "back");
    } else if (hatId && hairId === "twin-braids") {
      // Braids keep hanging down beneath hats, behind the head and ears.
      pushTintablePiece(steps, "hair", `twin-braids-${view}-hatted`, hairColor, "back", 112);
    }
    // Background clothing depth layer (rear hood cowl, jacket collar & inner back hem behind torso/head)
    if (LAYERED_BG_TOPS.has(topId)) {
      pushTintablePiece(steps, "tops", `${topId}-bg-${view}`, topColor, "back");
    }
    pushTintablePiece(steps, "body", `torso-${lowerView}`, skin, "torso");
    if (isSitting) {
      pushTintablePiece(steps, "bottoms", `${bottomId}-${lowerView}`, bottomColor, "bottoms");
      pushTintablePiece(steps, "shoes", `${shoeId}-${lowerView}`, shoeColor, "shoes");
    } else {
      pushTintablePiece(steps, "shoes", `${shoeId}-${lowerView}`, shoeColor, "shoes");
      pushTintablePiece(steps, "bottoms", `${bottomId}-${lowerView}`, bottomColor, "bottoms");
    }
    pushTintablePiece(steps, "tops", `${topId}-${view}`, topColor, "top");
    // Visible skin-tinted chibi hands peeking crisply out of sleeve cuffs (behind wrist accessories)
    pushTintablePiece(steps, "body", `hands-${lowerView}`, skin, "hands");
    for (const acc of torsoOverAcc) {
      if (acc === "crossbody-bag") {
        pushTintablePiece(steps, "accessories", `crossbody-bag-${view}`, "#8a5a3b", "acc");
      } else {
        steps.push({ relPath: `accessories/${acc}-${view}-ink.png` , group: "acc" });
      }
    }
    pushTintablePiece(steps, "body", `head-${view}`, skin, "head");
    steps.push({ relPath: `faces/${faceId}-${view}.png` , group: "head" });
    const hatHairClipY = hatId ? 62 : undefined;
    if (hairId) pushTintablePiece(steps, "hair", hattedShared ? `${hairId}-${view}-hatted-front` : `${hairId}-${view}-front`, hairColor, "head", hatHairClipY);
    if (glassesId) steps.push({ relPath: `glasses/${glassesId}-${view}-ink.png` , group: "head" });
    if (hatId) {
      pushTintablePiece(steps, "hats", `${hatId}-${view}`, hatColor, "head");
    }
    for (const acc of headOverAcc) {
      steps.push({ relPath: `accessories/${acc}-${view}-ink.png` , group: "head" });
    }
  } else {
    // BACK:
    // body/torso -> shoes -> bottoms -> tops -> torso-over accessories -> body/head -> hair-back (over head!) -> hats
    pushTintablePiece(steps, "body", `torso-${view}`, skin, "torso");
    pushTintablePiece(steps, "shoes", `${shoeId}-${view}`, shoeColor, "shoes");
    pushTintablePiece(steps, "bottoms", `${bottomId}-${view}`, bottomColor, "bottoms");
    pushTintablePiece(steps, "tops", `${topId}-${view}`, topColor, "top");
    pushTintablePiece(steps, "body", `hands-${view}`, skin, "hands");
    for (const acc of torsoOverAcc) {
      if (acc === "crossbody-bag") {
        pushTintablePiece(steps, "accessories", `crossbody-bag-${view}`, "#8a5a3b", "acc");
      } else {
        steps.push({ relPath: `accessories/${acc}-${view}-ink.png` , group: "acc" });
      }
    }
    pushTintablePiece(steps, "body", `head-${view}`, skin, "head");
    if (hairId) {
      const hatHairClipY = hatId ? 62 : undefined;
      const hattedShared = Boolean(hatId && (hairId === "dreads" || hairId === "afro"));
      pushTintablePiece(steps, "hair", hattedShared ? `${backHairId}-${view}-hatted-back` : `${backHairId}-${view}-back`, hairColor, "head", hatHairClipY);
      pushTintablePiece(steps, "hair", hattedShared ? `${hairId}-${view}-hatted-front` : `${hairId}-${view}-front`, hairColor, "head", hatHairClipY);
      if (!hatId && hairId && HAT_TUCKED_BACK_HAIR_STYLES.has(hairId)) {
        // Opaque buns, ponytail and braids sit above the head and fringe; hats tuck them away.
        pushTintablePiece(steps, "hair", `${hairId}-${view}-over`, hairColor, "head");
      } else if (hatId && hairId === "twin-braids") {
        // Braids keep hanging down beneath hats, over the head and back hair.
        pushTintablePiece(steps, "hair", `twin-braids-${view}-hatted`, hairColor, "head", 112);
      }
    }
    if (hatId) {
      pushTintablePiece(steps, "hats", `${hatId}-${view}`, hatColor, "head");
    }
  }

  const sharedClipKey = hatId && (hairId === "dreads" || hairId === "afro")
    ? "shared-" + hatId + "-" + (isBack ? "back" : "front")
    : null;
  if (hatId === "fedora" || hatId === "bucket-hat") {
    for (const step of steps) {
      if (step.relPath.startsWith("hair/")) step.brimClip = hatId;
    }
  }

  // Kick off loads for every layer in this stack; require core body + outfit to be ready before switching off fallback
  let allReady = true;
  const entries: { step: DrawStep; entry: ImageEntry }[] = [];
  for (const step of steps) {
    const entry = getOrLoadImage(step.relPath);
    entries.push({ step, entry });
    if (entry.status === "loading") allReady = false;
  }

  // Wait until all layers for this view are loaded (or failed) so we never flash a headless or shirtless frame
  if (!allReady) return false;

  if (sharedClipKey) {
    const hatImages = entries
      .filter(({ step, entry }) => step.relPath.startsWith("hats/") && entry.status === "loaded")
      .map(({ entry }) => entry.img);
    if (ensureSharedHatClip(sharedClipKey, hatImages)) {
      for (const step of steps) {
        if (step.relPath.startsWith("hair/")) step.brimClip = sharedClipKey;
      }
    }
  }

  // Body size subtle width scale
  const bodyScaleX =
    avatar.bodySize === "slim" ? 0.95 :
    avatar.bodySize === "curvy" ? 1.04 :
    avatar.bodySize === "broad" ? 1.07 : 1.0;

  // Subtle walk/dance/wave/hop motion so in-game animations stay lively
  let bobY = 0;
  let tiltRad = 0;
  if (pose.moving) {
    const stride = pose.frame % 4;
    bobY = stride === 1 || stride === 3 ? -3.2 : 0.6;
    tiltRad = stride === 1 ? -0.028 : stride === 3 ? 0.028 : 0;
  } else if (pose.action === "dance") {
    bobY = pose.frame % 2 === 0 ? -4.5 : 1.0;
    tiltRad = pose.frame % 2 === 0 ? -0.045 : 0.045;
  } else if (pose.action === "wave") {
    bobY = pose.frame % 2 === 0 ? -2.0 : 0;
    tiltRad = pose.frame % 2 === 0 ? -0.03 : 0.02;
  } else if (pose.action === "hop") {
    bobY = pose.frame % 2 === 0 ? -12 : 0;
  } else if (isSitting) {
    bobY = isBack ? 6 : 8;
  }

  const drawSize = PAPERDOLL_DRAW_SIZE;
  const dx = -drawSize / 2;
  const dy = -PAPERDOLL_FEET_BASELINE * (drawSize / 512);

  ctx.save();
  ctx.translate(0, bobY);
  if (tiltRad !== 0) ctx.rotate(tiltRad);
  ctx.scale((mirror ? -1 : 1) * bodyScaleX, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const strideIdx = pose.frame % 4;
  const walkStride = pose.moving && !isSitting ? WALK_STRIDES[strideIdx] : undefined;
  if (walkStride) {
    // Mid-stride frames: swinging arms/hands + stepping legs/shoes (counter-phase)
    drawWalkCycle(ctx, entries, walkStride, SKIRT_BOTTOMS.has(bottomId), dx, dy, drawSize);
  } else {
    for (const { step, entry } of entries) {
      if (entry.status !== "loaded") continue;
      const src: CanvasImageSource = step.tintHex
        ? getTintedCanvas(step.relPath, entry.img, step.tintHex)
        : entry.img;
      if (step.brimClip) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(drawSize / 512, drawSize / 512);
        ctx.clip(getBrimPath(step.brimClip));
        ctx.drawImage(src, 0, 0, 512, 512);
        ctx.restore();
      } else if (step.clipTopY) {
        const cy = step.clipTopY;
        const frac = cy / 512;
        ctx.drawImage(src, 0, cy, 512, 512 - cy, dx, dy + frac * drawSize, drawSize, (1 - frac) * drawSize);
      } else {
        ctx.drawImage(src, dx, dy, drawSize, drawSize);
      }
    }
  }

  ctx.restore();
  return true;
}
