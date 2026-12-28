import {
  AvatarConfig,
  CLOTHING_CATALOG,
  CharacterAction,
  ClothingOption,
  Direction8,
  EmoteId,
  FURNITURE_CATALOG,
  FurnitureItem,
  PROXIMITY_MAX_UNITS,
  DEFAULT_ROOM_STYLE,
  PlacedFurniture,
  PlaqueMilestone,
  RoomShapeId,
  RoomStyle,
  VenueInfo,
  VoteBadge,
  getFurnitureCenterOffset,
  getFurnitureFootprintTiles
} from "@studiofeed/shared";
import { SceneLayout, VenueProp } from "../data/WorldLayouts";
import { drawChibiCharacter } from "./ChibiCharacter";
import { drawIllustratedAura } from "./IllustratedAura2D";
import {
  SPRITE_SHADOW_PAD_FRAC,
  getFurnitureSprite,
  getLoadedSpriteSize,
  getSpriteImageSource,
  isSpriteFurniture,
  preloadFurnitureSprites
} from "./SpriteAssetLoader";

export const TILE_W = 64;
export const TILE_H = 32;

export type SceneKind =
  | { type: "venue"; venue: VenueInfo }
  | { type: "private"; accent: string; shape?: RoomShapeId };

export interface RenderCharacter {
  id: string;
  x: number;
  y: number;
  facing: Direction8;
  avatar: AvatarConfig;
  isPlayer: boolean;
  moving: boolean;
  walkPhase: number;
  bubble?: string;
  /** Upward-floating stacking speech bubbles (newest last). */
  bubbles?: { id: string; text: string; age: number }[];
  action?: CharacterAction;
  actionTime?: number;
  beatPulse?: number;
  emote?: { id: EmoteId; age: number };
  voteBadge?: { kind: VoteBadge; age: number };
  /** True only while this Aura is at the Studio PC creating music: shows studio headphones. */
  isAtStudioPc?: boolean;
}

export interface RenderOptions {
  scene: SceneKind;
  layout: SceneLayout;
  camera: { x: number; y: number };
  zoom: number;
  time: number;
  audioPulse: number;
  currentStep?: number;
  showProximityCircle: boolean;
  proximityRadius?: number;
  characters: RenderCharacter[];
  furniture: PlacedFurniture[];
  selectedFurnitureId?: string | null;
  selectedVenuePropId?: string | null;
  venueMoveGhost?: { x: number; y: number; valid: boolean } | null;
  placementGhost?: { itemId: string; x: number; y: number; rotation: number; valid: boolean; customColor?: string } | null;
  /** Furniture currently being moved: drawn dimmed/lifted at its original spot while the ghost preview shows the destination. */
  movingFurnitureId?: string | null;
  targetMarker?: { x: number; y: number; t: number } | null;
  /** Subtle isometric tile-hover highlight under the pointer. */
  hoverTile?: { x: number; y: number } | null;
  highlightDesk?: boolean;
  /** Pointer is hovering the exit door / gate. */
  doorHover?: boolean;
  liveTrackTitle?: string | null;
  stageQueueIds?: string[];
  stagePerformerId?: string | null;
  roomStyle?: RoomStyle;
  unlockedPlaques?: PlaqueMilestone[];
}

const STAGE_ELEV = 15;

const FURNITURE_BY_ID = new Map<string, FurnitureItem>(FURNITURE_CATALOG.map((f) => [f.id, f]));
const CLOTHING_BY_ID = new Map<string, ClothingOption>(CLOTHING_CATALOG.map((c) => [c.id, c]));
void CLOTHING_BY_ID;

export function gridToWorld(gx: number, gy: number): { x: number; y: number } {
  return { x: (gx - gy) * (TILE_W / 2), y: (gx + gy) * (TILE_H / 2) };
}

export function worldToGrid(wx: number, wy: number): { x: number; y: number } {
  const gx = (wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2;
  const gy = (wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2;
  return { x: gx, y: gy };
}

export function screenDirToGrid(sx: number, sy: number): { x: number; y: number } {
  return { x: sx / TILE_W + sy / TILE_H, y: sy / TILE_H - sx / TILE_W };
}

// ---------- color helpers ----------
function hexToRgb(hex: string): [number, number, number] {
  if (hex.startsWith("rgb")) {
    const m = hex.match(/\d+/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount))));
  return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return "rgba(" + r + "," + g + "," + b + "," + a + ")";
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function diamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
}

function vGrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

/** Draw an isometric box centered on tile center (cx, cy) = bottom-center of footprint. */
function isoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fw: number,
  fh: number,
  height: number,
  top: string,
  left: string,
  right: string,
  stroke?: string
) {
  const hw = fw / 2;
  const hh = fh / 2;
  // left face
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - height);
  ctx.lineTo(cx, cy + hh - height);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fillStyle = left;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  // right face
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy - height);
  ctx.lineTo(cx, cy + hh - height);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx + hw, cy);
  ctx.closePath();
  ctx.fillStyle = right;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  // top face
  diamond(ctx, cx, cy - height, fw, fh);
  ctx.fillStyle = top;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function softShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.32) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
  g.addColorStop(0, "rgba(0,0,0," + a + ")");
  g.addColorStop(0.55, "rgba(0,0,0," + (a * 0.52) + ")");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Grounded two-layer ambient-occlusion contact shadow for heavy solid objects. */
function contactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, strength = 0.46) {
  softShadow(ctx, x, y + 1.5, rx * 1.12, ry * 1.12, strength * 0.52);
  softShadow(ctx, x, y, rx * 0.78, ry * 0.78, strength);
}

/** Solid opaque 3D isometric cylinder (round tables, planters, pedestals, lamp bases). */
function isoCylinder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  height: number,
  topCol: string,
  bodyCol: string,
  rimCol?: string
) {
  // Curved cylindrical side body with horizontal directional lighting
  const bg = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
  bg.addColorStop(0, shade(bodyCol, 0.14));
  bg.addColorStop(0.32, shade(bodyCol, 0.04));
  bg.addColorStop(0.72, shade(bodyCol, -0.22));
  bg.addColorStop(1, shade(bodyCol, -0.34));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy - height);
  ctx.ellipse(cx, cy - height, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();

  // Crisp dark-brown (#2d1f1a) illustrated ink outline on cylinder silhouette
  ctx.strokeStyle = "rgba(45,31,26,0.85)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Subtle base contact rim
  ctx.strokeStyle = "rgba(45,31,26,0.55)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0.08, Math.PI - 0.08);
  ctx.stroke();

  // Solid beveled top ellipse with directional sheen
  const tg = ctx.createLinearGradient(cx - rx, cy - height - ry, cx + rx, cy - height + ry);
  tg.addColorStop(0, shade(topCol, 0.18));
  tg.addColorStop(0.55, topCol);
  tg.addColorStop(1, shade(topCol, -0.1));
  ellipse(ctx, cx, cy - height, rx, ry);
  ctx.fillStyle = tg;
  ctx.fill();

  ctx.strokeStyle = rimCol ?? "rgba(45,31,26,0.78)";
  ctx.lineWidth = 1.15;
  ctx.stroke();
}

/** Solid opaque beveled isometric block with gradient faces and subtle edge catch-lights. */
function isoBeveledBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fw: number,
  fh: number,
  height: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  bevel = 2.0
) {
  const hw = fw / 2;
  const hh = fh / 2;
  const b = Math.min(bevel, hw * 0.25, height * 0.25);

  // Left face with vertical shading
  const lg = ctx.createLinearGradient(cx - hw, cy - height, cx, cy + hh);
  lg.addColorStop(0, shade(leftCol, 0.1));
  lg.addColorStop(1, shade(leftCol, -0.14));
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - height + b * 0.5);
  ctx.lineTo(cx, cy + hh - height + b * 0.5);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fillStyle = lg;
  ctx.fill();

  // Right face with vertical shading
  const rg = ctx.createLinearGradient(cx, cy - height, cx + hw, cy + hh);
  rg.addColorStop(0, shade(rightCol, 0.06));
  rg.addColorStop(1, shade(rightCol, -0.18));
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy - height + b * 0.5);
  ctx.lineTo(cx, cy + hh - height + b * 0.5);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx + hw, cy);
  ctx.closePath();
  ctx.fillStyle = rg;
  ctx.fill();

  // Chamfered upper bevel band
  diamond(ctx, cx, cy - height + b * 0.5, fw, fh);
  ctx.fillStyle = shade(topCol, -0.14);
  ctx.fill();

  // Main top face inset by bevel
  const tg = ctx.createLinearGradient(cx - hw, cy - height - hh, cx + hw, cy - height + hh);
  tg.addColorStop(0, shade(topCol, 0.16));
  tg.addColorStop(0.6, topCol);
  tg.addColorStop(1, shade(topCol, -0.08));
  diamond(ctx, cx, cy - height, Math.max(2, fw - b * 1.4), Math.max(1, fh - b * 0.7));
  ctx.fillStyle = tg;
  ctx.fill();

  // Crisp #2d1f1a dark-brown illustrated ink silhouette & edge catch-light
  ctx.strokeStyle = "rgba(45,31,26,0.82)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - height + b * 0.5);
  ctx.lineTo(cx, cy - height - hh + b * 0.5);
  ctx.lineTo(cx + hw, cy - height + b * 0.5);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "rgba(45,31,26,0.45)";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx, cy + hh - height + b * 0.5);
  ctx.lineTo(cx, cy + hh);
  ctx.stroke();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength: number) {
  if (strength <= 0.01) return;
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, alpha(color, Math.min(0.85, strength)));
  g.addColorStop(0.5, alpha(color, Math.min(0.4, strength * 0.45)));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- atmospheric backdrop ----------
function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
  const v0 = opts.scene.type === "venue" ? opts.scene.venue : null;
  if (v0 && v0.vibe === "outdoor") {
    drawCelCity(ctx, w, h, opts.time, v0.id === "bangkok-nightlife" ? "la" : "ny");
    drawCityBackdropAccents(ctx, w, h, opts.time, v0.id);
    return;
  }
  if (v0 && v0.vibe === "rooftop") {
    const kind = v0.id === "bangkok-nightlife" ? "la" : "ny";
    drawCelCity(ctx, w, h, opts.time, kind);
    drawCityBackdropAccents(ctx, w, h, opts.time, v0.id);
    return;
  }
  if (v0 && v0.vibe === "beach") {
    const warmMed = v0.id === "ibiza-superclub" || v0.id === "mexico-city-roma-plaza";
    drawCelBeachBackdrop(ctx, w, h, opts.time, warmMed);
    drawCityBackdropAccents(ctx, w, h, opts.time, v0.id);
    return;
  }
  drawCelIndoorBackdrop(ctx, w, h, opts);
}

function drawBackdropLegacy(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const top = venue ? venue.skyTop : "#090d1a";
  const bot = venue ? venue.skyBottom : "#171f36";
  const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : opts.scene.accent;

  ctx.fillStyle = vGrad(ctx, 0, h, [
    [0, top],
    [0.65, bot],
    [1, shade(top, -0.35)]
  ]);
  ctx.fillRect(0, 0, w, h);

  // subtle radial ambient vignette behind diorama
  glow(ctx, w * 0.5, h * 0.46, Math.max(w, h) * 0.55, accent, 0.16 + opts.audioPulse * 0.07);

  // Surrounding distant city skyline extending beneath & around rooftop venues
  if (venue && (venue.vibe === "rooftop" || venue.id === "tokyo-shibuya-sky" || venue.id === "nyc-boroughs" || venue.id === "mexico-city-roma-plaza")) {
    const isLA = venue.id === "bangkok-nightlife" || venue.id === "mexico-city-roma-plaza";
    const isNyc = venue.id === "nyc-boroughs";
    const isTokyo = venue.id === "tokyo-shibuya-sky";
    const baseY = h * 0.88;
    // Distant haze horizon
    const haze = ctx.createLinearGradient(0, h * 0.42, 0, h);
    haze.addColorStop(0, "rgba(0,0,0,0)");
    haze.addColorStop(0.55, isNyc ? "rgba(168,85,247,0.22)" : isTokyo ? "rgba(34,211,238,0.18)" : isLA ? "rgba(251,146,60,0.20)" : "rgba(56,189,248,0.14)");
    haze.addColorStop(1, "rgba(7,10,22,0.85)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * 0.42, w, h * 0.58);

    // Multi-layered skyscraper silhouettes around the edges
    const bldgs = 24;
    const step = w / bldgs;
    for (let i = 0; i < bldgs; i++) {
      const bw = step * (0.72 + ((i * 19) % 5) * 0.08);
      const bh = h * (0.22 + ((i * 37) % 11) * 0.036);
      const bx = i * step;
      const by = baseY - bh;
      ctx.fillStyle = i % 2 === 0 ? (isLA ? "#1f1833" : "#0e1529") : (isLA ? "#2b1d3d" : "#151f38");
      ctx.fillRect(bx, by, bw, h - by);
      // Crisp rooftop rim highlight
      ctx.fillStyle = isLA ? "rgba(253,186,116,0.22)" : "rgba(125,211,252,0.2)";
      ctx.fillRect(bx, by, bw, 1.5);
      // Glowing distant skyscraper windows
      for (let wy = by + 10; wy < baseY - 12; wy += 12) {
        for (let wx = bx + 5; wx < bx + bw - 8; wx += 9) {
          if (((i * 13 + Math.floor(wy) + Math.floor(wx)) % 5) < 2) {
            ctx.fillStyle = (wx + wy) % 3 === 0 ? "rgba(253,224,71,0.42)" : "rgba(125,211,252,0.34)";
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }
  }

  // subtle stars in night/dusk venues & private rooms
  if (!venue || venue.vibe !== "beach") {
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197) % 1000) / 1000 * w;
      const sy = ((i * 113) % 600) / 1000 * h;
      const tw = 0.4 + 0.6 * Math.sin(opts.time * 1.4 + i * 1.7);
      ctx.globalAlpha = tw * 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 1.5 : 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- diorama palette per venue / private room ----------
interface DioramaTheme {
  wallLeft: string;
  wallRight: string;
  wallCap: string;
  baseboard: string;
  slabLeft: string;
  slabRight: string;
  floorA: string;
  floorB: string;
  accentFloor: string;
  windowSkyTop: string;
  windowSkyBot: string;
  neonA: string;
  neonB: string;
  style:
    | "bangkok"
    | "berlin"
    | "ibiza"
    | "rio"
    | "nyc"
    | "vegas"
    | "amsterdam"
    | "miami"
    | "cdmx"
    | "budapest"
    | "private";
}

function getTheme(opts: RenderOptions): DioramaTheme {
  if (opts.scene.type === "private") {
    return {
      wallLeft: "#2c3446",
      wallRight: "#212836",
      wallCap: "#465169",
      baseboard: "#5b6780",
      slabLeft: "#1a202e",
      slabRight: "#121622",
      floorA: "#473b32",
      floorB: "#42372e",
      accentFloor: "#3b4557",
      windowSkyTop: "#0a1020",
      windowSkyBot: "#1a2e4c",
      neonA: "#38bdf8",
      neonB: "#e5b869",
      style: "private"
    };
  }
  const v = opts.scene.venue;
  switch (v.id) {
    case "bangkok-nightlife":
      return {
        wallLeft: "#322246",
        wallRight: "#251836",
        wallCap: "#5c3b6e",
        baseboard: "#f59e0b",
        slabLeft: "#1f152e",
        slabRight: "#140d1f",
        floorA: "#332842",
        floorB: "#2d233b",
        accentFloor: "#422b4d",
        windowSkyTop: "#0d0921",
        windowSkyBot: "#4c1d59",
        neonA: "#f59e0b",
        neonB: "#ec4899",
        style: "bangkok"
      };
    case "berlin-underground":
      return {
        wallLeft: "#484c57",
        wallRight: "#383b45",
        wallCap: "#646978",
        baseboard: "#22d3ee",
        floorA: "#3c404a",
        floorB: "#373b44",
        accentFloor: "#454854",
        slabLeft: "#262930",
        slabRight: "#1b1d24",
        windowSkyTop: "#05070b",
        windowSkyBot: "#111827",
        neonA: "#22d3ee",
        neonB: "#f59e0b",
        style: "berlin"
      };
    case "ibiza-superclub":
      return {
        wallLeft: "#1e293b",
        wallRight: "#0f172a",
        wallCap: "#f8fafc",
        baseboard: "#e879f9",
        slabLeft: "#5a3d28",
        slabRight: "#422b1b",
        floorA: "#9b6b43",
        floorB: "#8f603a",
        accentFloor: "#e879f9",
        windowSkyTop: "#090f24",
        windowSkyBot: "#1e3a8a",
        neonA: "#e879f9",
        neonB: "#22d3ee",
        style: "ibiza"
      };
    case "rio-carnival":
      return {
        wallLeft: "#225c54",
        wallRight: "#184741",
        wallCap: "#3c8f80",
        baseboard: "#facc15",
        slabLeft: "#5c4e38",
        slabRight: "#453928",
        floorA: "#dfd5c3",
        floorB: "#d4c8b4",
        accentFloor: "#2f3542",
        windowSkyTop: "#0b2545",
        windowSkyBot: "#1e5b70",
        neonA: "#10b981",
        neonB: "#facc15",
        style: "rio"
      };
    case "nyc-boroughs":
      return {
        wallLeft: "#4d352a",
        wallRight: "#3c2820",
        wallCap: "#6e4d3d",
        baseboard: "#c49a62",
        slabLeft: "#261b17",
        slabRight: "#1c1310",
        floorA: "#4f3d30",
        floorB: "#48372b",
        accentFloor: "#5c3e32",
        windowSkyTop: "#0b132b",
        windowSkyBot: "#243459",
        neonA: "#f59e0b",
        neonB: "#38bdf8",
        style: "nyc"
      };
    case "las-vegas-strip":
      return {
        wallLeft: "#242842",
        wallRight: "#1a1d33",
        wallCap: "#3f466e",
        baseboard: "#06b6d4",
        slabLeft: "#16192b",
        slabRight: "#0f1120",
        floorA: "#2c314a",
        floorB: "#262b42",
        accentFloor: "#363e5e",
        windowSkyTop: "#0f0826",
        windowSkyBot: "#4a106e",
        neonA: "#06b6d4",
        neonB: "#d946ef",
        style: "vegas"
      };
    case "tokyo-shibuya-sky":
      return {
        wallLeft: "#4a3833",
        wallRight: "#3a2b27",
        wallCap: "#6e564e",
        baseboard: "#f97316",
        slabLeft: "#282b33",
        slabRight: "#1d1f26",
        floorA: "#434752",
        floorB: "#3c404a",
        accentFloor: "#664937",
        windowSkyTop: "#0c182c",
        windowSkyBot: "#2f4466",
        neonA: "#f97316",
        neonB: "#38bdf8",
        style: "amsterdam"
      };
    case "miami-wynwood":
      return {
        wallLeft: "#5b2149",
        wallRight: "#3b1533",
        wallCap: "#fb7185",
        baseboard: "#f472b6",
        slabLeft: "#8c5a32",
        slabRight: "#6b4324",
        floorA: "#f0d39c",
        floorB: "#e8c88c",
        accentFloor: "#22d3ee",
        windowSkyTop: "#2a1438",
        windowSkyBot: "#fb7185",
        neonA: "#f472b6",
        neonB: "#22d3ee",
        style: "miami"
      };
    case "mexico-city-roma-plaza":
      return {
        wallLeft: "#8c7456",
        wallRight: "#735e44",
        wallCap: "#b59b78",
        baseboard: "#38bdf8",
        slabLeft: "#574837",
        slabRight: "#423629",
        floorA: "#d6c5ab",
        floorB: "#ccba9e",
        accentFloor: "#a88f6d",
        windowSkyTop: "#0f172a",
        windowSkyBot: "#1e4e6e",
        neonA: "#38bdf8",
        neonB: "#f59e0b",
        style: "cdmx"
      };
    case "seoul-hongdae-night":
    default:
      return {
        wallLeft: "#5c3f34",
        wallRight: "#473027",
        wallCap: "#7d5849",
        baseboard: "#2dd4bf",
        slabLeft: "#2e221d",
        slabRight: "#211814",
        floorA: "#473b34",
        floorB: "#40352f",
        accentFloor: "#574a42",
        windowSkyTop: "#12101a",
        windowSkyBot: "#362738",
        neonA: "#2dd4bf",
        neonB: "#f59e0b",
        style: "budapest"
      };
  }
}

// ---------- cutaway diorama back walls ----------
const WALL_H = 104;
const WALL_THICK = 9;
const SLAB_H = 18;

function drawWallPatternOnQuad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pattern: RoomStyle["wallPattern"],
  baseColor: string
) {
  if (pattern === "matte") return;
  const lerp = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u });
  const quad = (u0: number, u1: number, h0: number, h1: number) => {
    const a = lerp(u0);
    const b = lerp(u1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - h0);
    ctx.lineTo(b.x, b.y - h0);
    ctx.lineTo(b.x, b.y - h1);
    ctx.lineTo(a.x, a.y - h1);
    ctx.closePath();
  };

  if (pattern === "wood-slats") {
    for (let i = 0; i < 6; i++) {
      const u0 = i / 6 + 0.025;
      const u1 = (i + 1) / 6 - 0.025;
      quad(u0, u1, 9, WALL_H - 6);
      ctx.fillStyle = shade(baseColor, i % 2 === 0 ? 0.08 : -0.06);
      ctx.fill();
      quad(u1, (i + 1) / 6, 9, WALL_H - 6);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fill();
    }
  } else if (pattern === "stripes") {
    for (let i = 0; i < 4; i++) {
      if (i % 2 === 0) {
        quad(i / 4, (i + 1) / 4, 9, WALL_H - 5);
        ctx.fillStyle = "rgba(255,255,255,0.065)";
        ctx.fill();
      }
    }
  } else if (pattern === "brick") {
    const rows = 9;
    const rowH = (WALL_H - 16) / rows;
    for (let r = 0; r < rows; r++) {
      const h0 = 9 + r * rowH;
      const h1 = h0 + rowH;
      const a = lerp(0);
      const b = lerp(1);
      ctx.strokeStyle = "rgba(255,245,235,0.13)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - h0);
      ctx.lineTo(b.x, b.y - h0);
      ctx.stroke();
      const offset = r % 2 === 0 ? 0.5 : 0.25;
      for (const u of [offset, offset + 0.5]) {
        if (u > 0.04 && u < 0.96) {
          const p = lerp(u);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - h0);
          ctx.lineTo(p.x, p.y - h1);
          ctx.stroke();
        }
      }
    }
  } else if (pattern === "wainscot") {
    // Classic lower wood wainscot panel with chair rail
    quad(0, 1, 9, 36);
    ctx.fillStyle = shade(baseColor, -0.14);
    ctx.fill();
    quad(0.12, 0.88, 13, 31);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.0;
    ctx.stroke();
    quad(0, 1, 35, 38.5);
    ctx.fillStyle = shade(baseColor, 0.18);
    ctx.fill();
  } else if (pattern === "geometric") {
    // Refined Art-Deco diamond/chevron motif
    const m = lerp(0.5);
    const l = lerp(0.08);
    const r = lerp(0.92);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 0.95;
    for (const cy of [34, 66]) {
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - (cy + 14));
      ctx.lineTo(r.x, r.y - cy);
      ctx.lineTo(m.x, m.y - (cy - 14));
      ctx.lineTo(l.x, l.y - cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
}

function drawWallPlaque(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  side: "NW" | "NE",
  plaque: PlaqueMilestone
) {
  const lerp = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u });
  const quad = (u0: number, u1: number, h0: number, h1: number) => {
    const a = lerp(u0);
    const b = lerp(u1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - h0);
    ctx.lineTo(b.x, b.y - h0);
    ctx.lineTo(b.x, b.y - h1);
    ctx.lineTo(a.x, a.y - h1);
    ctx.closePath();
  };
  const pm = lerp(0.5);

  // Drop shadow & dark velvet museum display frame
  quad(0.2, 0.82, 42, 79);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.fill();

  quad(0.18, 0.8, 44, 81);
  ctx.fillStyle = "#111622";
  ctx.fill();
  ctx.strokeStyle = plaque.frameColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner metallic bezel trim
  quad(0.24, 0.74, 48, 77);
  ctx.strokeStyle = alpha(plaque.secondaryColor, 0.55);
  ctx.lineWidth = 0.75;
  ctx.stroke();

  const tilt = side === "NW" ? -0.35 : 0.35;
  if (plaque.category === "likes") {
    // Record award disc(s)
    if (plaque.id === "plaque-multi-platinum") {
      // Dual overlapping platinum discs
      for (const [du, dh] of [[-0.08, -2], [0.08, 2]]) {
        const dp = lerp(0.5 + du);
        ctx.beginPath();
        ctx.ellipse(dp.x, dp.y - (64 + dh), 5.6, 7.2, tilt, 0, Math.PI * 2);
        ctx.fillStyle = plaque.primaryColor;
        ctx.fill();
        ctx.strokeStyle = plaque.secondaryColor;
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(dp.x, dp.y - (64 + dh), 1.6, 2.0, tilt, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
      }
    } else if (plaque.id === "plaque-diamond") {
      // Faceted crystalline Diamond record emblem
      ctx.beginPath();
      ctx.ellipse(pm.x, pm.y - 64, 7.4, 9.4, tilt, 0, Math.PI * 2);
      ctx.fillStyle = plaque.primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pm.x, pm.y - 71);
      ctx.lineTo(pm.x + 5, pm.y - 64);
      ctx.lineTo(pm.x, pm.y - 57);
      ctx.lineTo(pm.x - 5, pm.y - 64);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fill();
    } else {
      // Gold or Platinum single record disc
      ctx.beginPath();
      ctx.ellipse(pm.x, pm.y - 64, 7.0, 9.0, tilt, 0, Math.PI * 2);
      ctx.fillStyle = plaque.primaryColor;
      ctx.fill();
      ctx.strokeStyle = plaque.secondaryColor;
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(pm.x, pm.y - 64, 2.1, 2.6, tilt, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
    }
  } else {
    // Friends Add Plaque: faceted gemstone crest emblem
    ctx.beginPath();
    ctx.moveTo(pm.x, pm.y - 73);
    ctx.lineTo(pm.x + 6.5, pm.y - 64);
    ctx.lineTo(pm.x, pm.y - 55);
    ctx.lineTo(pm.x - 6.5, pm.y - 64);
    ctx.closePath();
    ctx.fillStyle = plaque.primaryColor;
    ctx.fill();
    ctx.strokeStyle = plaque.secondaryColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Upper gemstone facet glint
    ctx.beginPath();
    ctx.moveTo(pm.x, pm.y - 71);
    ctx.lineTo(pm.x + 3.5, pm.y - 64);
    ctx.lineTo(pm.x, pm.y - 62);
    ctx.lineTo(pm.x - 3.5, pm.y - 64);
    ctx.closePath();
    ctx.fillStyle = alpha(plaque.secondaryColor, 0.72);
    ctx.fill();
  }

  // Engraved nameplate bar at bottom of plaque
  quad(0.32, 0.68, 49, 52.5);
  ctx.fillStyle = plaque.primaryColor;
  ctx.fill();
}

function drawPrivateWindow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  theme: DioramaTheme
) {
  const lerp = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u });
  const quad = (u0: number, u1: number, h0: number, h1: number) => {
    const a = lerp(u0);
    const b = lerp(u1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - h0);
    ctx.lineTo(b.x, b.y - h0);
    ctx.lineTo(b.x, b.y - h1);
    ctx.lineTo(a.x, a.y - h1);
    ctx.closePath();
  };
  // Human-scale proportions: sill at 30px (above chair backs/waist), top at 88px (well above character heads)
  const sillH = 30;
  const topH = 88;
  const pm = lerp(0.5);

  // Outer recessed architectural casing
  quad(0.06, 0.94, sillH - 2, topH + 2);
  ctx.fillStyle = "rgba(10,14,22,0.55)";
  ctx.fill();

  // Glass opening with soft twilight/sky exterior glow
  quad(0.11, 0.89, sillH, topH);
  ctx.fillStyle = vGrad(ctx, pm.y - topH, pm.y - sillH, [
    [0, theme.windowSkyTop],
    [0.65, theme.windowSkyBot],
    [1, "#2a456b"]
  ]);
  ctx.fill();

  // Distant twilight skyline silhouette inside window
  quad(0.18, 0.38, sillH, sillH + 18);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  quad(0.46, 0.72, sillH, sillH + 26);
  ctx.fillStyle = "#162033";
  ctx.fill();
  quad(0.55, 0.62, sillH + 14, sillH + 18);
  ctx.fillStyle = "#fbbf24";
  ctx.fill();

  // Subtle architectural glass sheen
  quad(0.16, 0.36, sillH + 10, topH - 6);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fill();

  // Crisp inner mullions (center vertical + upper transom bar)
  const mid = lerp(0.5);
  ctx.strokeStyle = "#526075";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y - sillH);
  ctx.lineTo(mid.x, mid.y - topH);
  ctx.stroke();

  const tr0 = lerp(0.11);
  const tr1 = lerp(0.89);
  ctx.beginPath();
  ctx.moveTo(tr0.x, tr0.y - (topH - 15));
  ctx.lineTo(tr1.x, tr1.y - (topH - 15));
  ctx.stroke();

  // Frame border
  quad(0.11, 0.89, sillH, topH);
  ctx.strokeStyle = "#6b7a90";
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Protruding architectural bottom window sill ledge
  quad(0.04, 0.96, sillH - 3.5, sillH + 0.5);
  ctx.fillStyle = "#94a3b8";
  ctx.fill();
}

function drawDioramaWalls(ctx: CanvasRenderingContext2D, opts: RenderOptions, tileSet: Set<string>, theme: DioramaTheme) {
  const { layout, time, audioPulse: beatPulse } = opts;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const isPrivate = theme.style === "private";
  const rStyle = isPrivate ? (opts.roomStyle ?? DEFAULT_ROOM_STYLE) : null;

  const wallLeftCol = rStyle ? rStyle.wallColor : theme.wallLeft;
  const wallRightCol = rStyle ? shade(rStyle.wallColor, -0.11) : theme.wallRight;
  const baseboardCol = rStyle ? shade(rStyle.wallColor, -0.25) : theme.baseboard;
  const wallCapCol = rStyle ? shade(rStyle.wallColor, 0.14) : theme.wallCap;

  // For private rooms: strictly 1 centered window on NW wall and 1 centered window on NE wall,
  // plus map unlocked plaques ONLY to open wall tiles (zero default/unearned plaques!).
  let nwWindowY = -1;
  let neWindowX = -1;
  const plaqueSlotMap = new Map<string, PlaqueMilestone>();

  if (isPrivate) {
    const nwYs = layout.tiles.filter((t) => !tileSet.has((t.x - 1) + "," + t.y) && t.x === 0).map((t) => t.y).sort((a, b) => a - b);
    const neXs = layout.tiles.filter((t) => !tileSet.has(t.x + "," + (t.y - 1)) && t.y === 0).map((t) => t.x).sort((a, b) => a - b);
    const doorY = layout.doorTile?.y ?? 3;
    if (nwYs.length > 0) {
      let midY = nwYs[Math.floor(nwYs.length / 2)];
      if (Math.abs(midY - doorY) <= 1) midY = Math.min(nwYs[nwYs.length - 2] ?? midY, doorY + 3);
      nwWindowY = midY;
    }
    if (neXs.length > 0) {
      neWindowX = neXs[Math.floor(neXs.length / 2)];
    }

    const plaques = opts.unlockedPlaques ?? [];
    if (plaques.length > 0) {
      const slots: string[] = [];
      // Plaques are wider than a single slot's centre gap, so also skip the tiles directly
      // beside each window and the door: plaques never overlap windows or doors.
      for (const x of neXs) {
        if (Math.abs(x - neWindowX) <= 1 || x === 0) continue;
        slots.push("NE:" + x);
      }
      for (const y of nwYs) {
        if (Math.abs(y - nwWindowY) <= 1 || Math.abs(y - doorY) <= 2 || y === 0) continue;
        slots.push("NW:" + y);
      }
      for (let i = 0; i < Math.min(plaques.length, slots.length); i++) {
        plaqueSlotMap.set(slots[i], plaques[i]);
      }
    }
  }

  // Sort back-to-front so overlapping wall corners (especially V-shape notch!) paint cleanly
  const sorted = [...layout.tiles].sort((a, b) => a.x + a.y - (b.x + b.y));

  for (const t of sorted) {
    const c = gridToWorld(t.x, t.y);
    const hasNW = tileSet.has((t.x - 1) + "," + t.y); // left-back neighbor
    const hasNE = tileSet.has(t.x + "," + (t.y - 1)); // right-back neighbor

    // NW wall face (runs along top-left edge of tile: from (cx - hw, cy) to (cx, cy - hh))
    if (!hasNW) {
      const x0 = c.x - hw;
      const y0 = c.y;
      const x1 = c.x;
      const y1 = c.y - hh;

      // Solid opaque architectural plaster/concrete wall face
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, y1 - WALL_H, y0, [
        [0, shade(wallLeftCol, 0.14)],
        [0.62, wallLeftCol],
        [1, shade(wallLeftCol, -0.2)]
      ]);
      ctx.fill();

      if (rStyle) {
        drawWallPatternOnQuad(ctx, x0, y0, x1, y1, rStyle.wallPattern, wallLeftCol);
      }

      // Subtle architectural vertical panel seam
      ctx.strokeStyle = "rgba(0,0,0,0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.stroke();

      // Solid opaque baseboard skirting with top bead highlight
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - 9);
      ctx.lineTo(x0, y0 - 9);
      ctx.closePath();
      ctx.fillStyle = shade(baseboardCol, -0.22);
      ctx.fill();
      ctx.strokeStyle = shade(baseboardCol, 0.16);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 9);
      ctx.lineTo(x1, y1 - 9);
      ctx.stroke();

      // Solid upper cornice molding band
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H + 5);
      ctx.lineTo(x1, y1 - WALL_H + 5);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = shade(wallCapCol, -0.14);
      ctx.fill();

      // Top parapet / coping cap (extruded outward by WALL_THICK)
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x1 - WALL_THICK, y1 - WALL_H - WALL_THICK * 0.5);
      ctx.lineTo(x0 - WALL_THICK, y0 - WALL_H - WALL_THICK * 0.5);
      ctx.closePath();
      ctx.fillStyle = shade(wallCapCol, 0.08);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Grounded wall-to-floor ambient occlusion crease
      ctx.strokeStyle = "rgba(0,0,0,0.34)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      if (isPrivate) {
        const doorX = layout.doorTile?.x ?? 0;
        const doorY = layout.doorTile?.y ?? 3;
        if (t.x === doorX && t.y === doorY) {
          drawEntranceDoor(ctx, x0, y0, x1, y1, "NW", theme);
        } else if (t.x === 0 && t.y === nwWindowY) {
          drawPrivateWindow(ctx, x0, y0, x1, y1, theme);
        } else {
          const pl = plaqueSlotMap.get("NW:" + t.y);
          if (pl) drawWallPlaque(ctx, x0, y0, x1, y1, "NW", pl);
        }
      } else {
        drawWallDetail(ctx, x0, y0, x1, y1, t.y, "NW", theme, time, beatPulse);
      }
    }

    // NE wall face (runs along top-right edge of tile: from (cx, cy - hh) to (cx + hw, cy))
    if (!hasNE) {
      const x0 = c.x;
      const y0 = c.y - hh;
      const x1 = c.x + hw;
      const y1 = c.y;

      // Solid opaque architectural wall face
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, y0 - WALL_H, y1, [
        [0, shade(wallRightCol, 0.1)],
        [0.62, wallRightCol],
        [1, shade(wallRightCol, -0.24)]
      ]);
      ctx.fill();

      if (rStyle) {
        drawWallPatternOnQuad(ctx, x0, y0, x1, y1, rStyle.wallPattern, wallRightCol);
      }

      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.stroke();

      // Solid opaque baseboard skirting
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - 9);
      ctx.lineTo(x0, y0 - 9);
      ctx.closePath();
      ctx.fillStyle = shade(baseboardCol, -0.32);
      ctx.fill();
      ctx.strokeStyle = shade(baseboardCol, 0.08);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 9);
      ctx.lineTo(x1, y1 - 9);
      ctx.stroke();

      // Solid upper cornice molding band
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H + 5);
      ctx.lineTo(x1, y1 - WALL_H + 5);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = shade(wallCapCol, -0.22);
      ctx.fill();

      // Top coping cap
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x1 + WALL_THICK, y1 - WALL_H - WALL_THICK * 0.5);
      ctx.lineTo(x0 + WALL_THICK, y0 - WALL_H - WALL_THICK * 0.5);
      ctx.closePath();
      ctx.fillStyle = shade(wallCapCol, -0.06);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Grounded wall-to-floor ambient occlusion crease
      ctx.strokeStyle = "rgba(0,0,0,0.36)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      if (isPrivate) {
        if (t.y === 0 && t.x === neWindowX) {
          drawPrivateWindow(ctx, x0, y0, x1, y1, theme);
        } else {
          const pl = plaqueSlotMap.get("NE:" + t.x);
          if (pl) drawWallPlaque(ctx, x0, y0, x1, y1, "NE", pl);
        }
      } else {
        drawWallDetail(ctx, x0, y0, x1, y1, t.x, "NE", theme, time, beatPulse);
      }
    }
  }
}


/** Draw a distinct deep-recessed framed architectural entrance doorway + warm sconce + woven threshold mat. */
function drawEntranceDoor(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  side: "NW" | "NE",
  theme: DioramaTheme
) {
  const lerp = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  const wallQuad = (u0: number, u1: number, h0: number, h1: number) => {
    const p0 = lerp(u0);
    const p1 = lerp(u1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - h0);
    ctx.lineTo(p1.x, p1.y - h0);
    ctx.lineTo(p1.x, p1.y - h1);
    ctx.lineTo(p0.x, p0.y - h1);
    ctx.closePath();
  };

  // Outer architectural door casing & lintel
  wallQuad(0.11, 0.89, 0, 76);
  ctx.fillStyle = shade(theme.wallCap, -0.32);
  ctx.fill();
  ctx.strokeStyle = shade(theme.wallCap, 0.14);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Deep recessed door jamb shadow
  wallQuad(0.17, 0.83, 0, 71);
  ctx.fillStyle = "#0e131e";
  ctx.fill();

  // Solid hardwood / brushed-steel architectural door leaf
  const pm = lerp(0.5);
  const darkDoor = theme.style === "berlin" || theme.style === "vegas";
  wallQuad(0.21, 0.79, 1, 68);
  ctx.fillStyle = vGrad(ctx, pm.y - 68, pm.y - 1, [
    [0, darkDoor ? "#3a4558" : "#7c4a26"],
    [0.5, darkDoor ? "#2b3444" : "#63391c"],
    [1, darkDoor ? "#1f2633" : "#4a2913"]
  ]);
  ctx.fill();

  // Recessed architectural door panels (upper + lower)
  for (const [h0, h1] of [[37, 60], [8, 31]] as const) {
    wallQuad(0.29, 0.71, h0, h1);
    ctx.fillStyle = darkDoor ? "#232b38" : "#563118";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // Brushed brass lever handle + escutcheon plate
  const handle = lerp(0.68);
  ctx.fillStyle = "#b8904c";
  ctx.fillRect(handle.x - 1.5, handle.y - 34, 3, 7);
  ctx.strokeStyle = "#e8c47a";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(handle.x, handle.y - 31);
  ctx.lineTo(handle.x - 5, handle.y - 30);
  ctx.stroke();

  // Warm architectural sconce / header fixture above door
  wallQuad(0.32, 0.68, 78, 83);
  ctx.fillStyle = "#262f3e";
  ctx.fill();
  wallQuad(0.36, 0.64, 78.5, 81.5);
  ctx.fillStyle = "#fde6b4";
  ctx.fill();
  glow(ctx, pm.x, pm.y - 79, 22, "#f5c978", 0.32);

  // Solid woven welcome threshold mat on the floor directly in front of the doorway
  const dx = side === "NW" ? 16 : -16;
  const dy = 8;
  const m0 = lerp(0.18);
  const m1 = lerp(0.82);
  ctx.beginPath();
  ctx.moveTo(m0.x, m0.y);
  ctx.lineTo(m1.x, m1.y);
  ctx.lineTo(m1.x + dx, m1.y + dy);
  ctx.lineTo(m0.x + dx, m0.y + dy);
  ctx.closePath();
  ctx.fillStyle = "#3c342e";
  ctx.fill();
  ctx.strokeStyle = "#8a7560";
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function drawWallDetail(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  idx: number,
  side: "NW" | "NE",
  theme: DioramaTheme,
  time: number,
  beatPulse: number
) {
  // Every room & venue gets a clear framed entrance doorway on the NW wall (tile idx 3)
  if (side === "NW" && idx === 3) {
    drawEntranceDoor(ctx, x0, y0, x1, y1, side, theme);
    return;
  }

  const lerp = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });

  // Helper to draw a wall-aligned quad from u0..u1 along wall and h0..h1 height above floor
  const wallQuad = (u0: number, u1: number, h0: number, h1: number) => {
    const p0 = lerp(u0);
    const p1 = lerp(u1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - h0);
    ctx.lineTo(p1.x, p1.y - h0);
    ctx.lineTo(p1.x, p1.y - h1);
    ctx.lineTo(p0.x, p0.y - h1);
    ctx.closePath();
  };

  if (theme.style === "berlin") {
    // Sleek neon horizontal light strips at top & mid wall
    wallQuad(0, 1, WALL_H - 12, WALL_H - 8);
    ctx.fillStyle = alpha(theme.neonA, 0.78 + beatPulse * 0.22);
    ctx.fill();
    wallQuad(0, 1, WALL_H - 20, WALL_H - 17);
    ctx.fillStyle = alpha(theme.neonB, 0.65 + beatPulse * 0.25);
    ctx.fill();

    // Vertical glowing architectural columns every 3rd tile
    if (idx % 3 === 1) {
      wallQuad(0.14, 0.86, 16, WALL_H - 26);
      const mid = lerp(0.5);
      ctx.fillStyle = vGrad(ctx, mid.y - (WALL_H - 26), mid.y - 16, [
        [0, theme.windowSkyTop],
        [0.5, alpha(theme.neonB, 0.35)],
        [1, alpha(theme.neonA, 0.45)]
      ]);
      ctx.fill();
      ctx.strokeStyle = alpha(theme.neonA, 0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Subtle glowing EQ/shutter bars inside Tokyo panels
      if (false) {
        for (let b = 0; b < 4; b++) {
          const bh = 24 + b * 13;
          wallQuad(0.24, 0.76, bh, bh + 3);
          ctx.fillStyle = alpha(b % 2 === 0 ? "#fbbf24" : theme.neonA, 0.55 + 0.3 * Math.sin(time * 2.5 + idx + b));
          ctx.fill();
        }
      }
    }
    return;
  }

  if (theme.style === "nyc") {
    // Human-scale arched warm gallery windows (sill above chair backs, top well above character heads)
    if (idx % 2 === 1 && idx >= 1 && idx <= 11) {
      const p0 = lerp(0.13);
      const p1 = lerp(0.87);
      const pm = lerp(0.5);
      const h0 = 28;
      const h1 = WALL_H - 14;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - h0);
      ctx.lineTo(p1.x, p1.y - h0);
      ctx.lineTo(p1.x, p1.y - (h1 - 14));
      ctx.quadraticCurveTo(pm.x, pm.y - (h1 + 8), p0.x, p0.y - (h1 - 14));
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, pm.y - h1, pm.y - h0, [
        [0, "#f59e0b"],
        [0.6, "#fcd34d"],
        [1, "#fef3c7"]
      ]);
      ctx.fill();
      ctx.strokeStyle = "#d4a359";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Warm diagonal light shaft spilling onto the floor!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      const dx = side === "NW" ? 42 : -42;
      const dy = 24;
      ctx.lineTo(p1.x + dx, p1.y + dy);
      ctx.lineTo(p0.x + dx, p0.y + dy);
      ctx.closePath();
      ctx.fillStyle = "rgba(253, 224, 71, 0.11)";
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (theme.style === "private") {
    // Alternating acoustic studio foam panels, panoramic city window, and Gold/Platinum Record Plaques
    if (idx % 4 === 1) {
      // Recessed twilight studio window
      wallQuad(0.12, 0.88, 28, WALL_H - 20);
      const pm = lerp(0.5);
      ctx.fillStyle = vGrad(ctx, pm.y - WALL_H + 20, pm.y - 28, [
        [0, theme.windowSkyTop],
        [1, theme.windowSkyBot]
      ]);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.stroke();
      // City skyline silhouette dots inside window
      wallQuad(0.22, 0.42, 28, 48);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      wallQuad(0.54, 0.78, 28, 56);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      wallQuad(0.62, 0.68, 42, 46);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();
    } else if (idx % 4 === 2) {
      // Acoustic studio foam panel (ribbed charcoal soundproofing)
      wallQuad(0.14, 0.86, 24, WALL_H - 22);
      ctx.fillStyle = "#1e2536";
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.stroke();
      for (let r = 0; r < 5; r++) {
        const rh = 30 + r * 10;
        wallQuad(0.2, 0.8, rh, rh + 3);
        ctx.fillStyle = "rgba(148,163,184,0.2)";
        ctx.fill();
      }
    } else if (idx % 4 === 3) {
      // Mounted StudioFeed Gold Record Plaque
      wallQuad(0.22, 0.78, 38, 78);
      ctx.fillStyle = "#111827";
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const pm = lerp(0.5);
      ctx.beginPath();
      ctx.ellipse(pm.x, pm.y - 60, 7.5, 9.5, side === "NW" ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fillStyle = idx % 2 === 0 ? "#fbbf24" : "#cbd5e1";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(pm.x, pm.y - 60, 2.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
    }
    return;
  }

  // NY, LA, Miami, Monaco, Seattle: panoramic windows + warm trim
  if (idx % 3 === 1 || idx % 3 === 2) {
    if (theme.style === "budapest") {
      // Exposed brick lines + warm sconce lamp every 3rd tile
      if (idx % 3 === 1) {
        for (let row = 0; row < 6; row++) {
          const rh = 16 + row * 13;
          wallQuad(0.08, 0.92, rh, rh + 1.4);
          ctx.fillStyle = "rgba(255,220,190,0.12)";
          ctx.fill();
        }
        const pm = lerp(0.5);
        glow(ctx, pm.x, pm.y - 62, 24, "#fbbf24", 0.35);
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(pm.x, pm.y - 62, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Human-scale recessed vista window (sill at 30px above floor, top at 88px above character heads)
    if (idx % 3 === 1) {
      const wSill = 30;
      const wTop = WALL_H - 16;
      wallQuad(0.06, 0.94, wSill - 2, wTop + 2);
      ctx.fillStyle = "rgba(8,12,20,0.45)";
      ctx.fill();
      wallQuad(0.11, 0.89, wSill, wTop);
      const pm = lerp(0.5);
      ctx.fillStyle = vGrad(ctx, pm.y - wTop, pm.y - wSill, [
        [0, theme.windowSkyTop],
        [1, theme.windowSkyBot]
      ]);
      ctx.fill();
      // Crisp mullions & bottom architectural sill ledge
      ctx.strokeStyle = alpha(theme.wallCap, 0.72);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pm.x, pm.y - wSill);
      ctx.lineTo(pm.x, pm.y - wTop);
      ctx.stroke();
      wallQuad(0.11, 0.89, wSill, wTop);
      ctx.strokeStyle = alpha(theme.wallCap, 0.92);
      ctx.lineWidth = 2;
      ctx.stroke();
      wallQuad(0.05, 0.95, wSill - 3, wSill + 0.5);
      ctx.fillStyle = shade(theme.wallCap, 0.16);
      ctx.fill();

      if (theme.style === "vegas" || theme.style === "amsterdam") {
        // Manhattan skyline towers inside window
        wallQuad(0.2, 0.38, 24, 58);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        wallQuad(0.45, 0.68, 24, 68);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        wallQuad(0.52, 0.58, 52, 56);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        wallQuad(0.26, 0.32, 42, 46);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
      } else if (theme.style === "miami" || theme.style === "ibiza" || theme.style === "rio" || theme.style === "cdmx") {
        // Turquoise ocean horizon line inside window
        wallQuad(0.12, 0.88, 24, 42);
        ctx.fillStyle = theme.style === "miami" ? "#ec4899" : theme.style === "rio" ? "#10b981" : "#38bdf8";
        ctx.fill();
      } else if (theme.style === "bangkok") {
        // Warm sunset sun disc
        ctx.beginPath();
        ctx.arc(pm.x, pm.y - 44, 8, 0, Math.PI * 2);
        ctx.fillStyle = "#fde047";
        ctx.fill();
      }
    }
  }
}

// ---------- tiles & thick extruded 3D floor slabs ----------
function tileHash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawTiles(ctx: CanvasRenderingContext2D, opts: RenderOptions, tileSet: Set<string>, theme: DioramaTheme) {
  const { layout, time, audioPulse: beatPulse } = opts;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  const sorted = [...layout.tiles].sort((a, b) => a.x + a.y - (b.x + b.y));
  const isBeach = theme.style === "ibiza" || theme.style === "rio" || theme.style === "miami" || theme.style === "cdmx";
  const stageSet = new Set<string>(layout.tiles.filter((t) => t.kind === "stage").map((t) => t.x + "," + t.y));

  for (const t of sorted) {
    const c = gridToWorld(t.x, t.y);
    const alt = (t.x + t.y) % 2 === 0;
    const hVal = tileHash(t.x, t.y);
    const isStage = t.kind === "stage";
    const isWater = t.kind === "water";
    const isDance = t.kind === "dancefloor";
    const isAccent = t.kind === "accent";

    const hasSW = tileSet.has(t.x + "," + (t.y + 1));
    const hasSE = tileSet.has((t.x + 1) + "," + t.y);

    const isRooftop = theme.style === "bangkok" || theme.style === "vegas" || theme.style === "amsterdam";
    const dropH = isRooftop ? 172 : SLAB_H;

    if (!hasSW && !isBeach) {
      ctx.beginPath();
      ctx.moveTo(c.x - hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + dropH);
      ctx.lineTo(c.x - hw, c.y + dropH);
      ctx.closePath();
      ctx.fillStyle = isRooftop
        ? vGrad(ctx, c.y, c.y + dropH, [
            [0, shade(theme.slabLeft, 0.14)],
            [0.12, theme.slabLeft],
            [0.65, shade(theme.slabLeft, -0.35)],
            [1, shade(theme.slabLeft, -0.68)]
          ])
        : theme.slabLeft;
      ctx.fill();

      ctx.strokeStyle = isRooftop ? "rgba(226,232,240,0.22)" : "rgba(255,255,255,0.14)";
      ctx.lineWidth = isRooftop ? 2.2 : 1;
      ctx.beginPath();
      ctx.moveTo(c.x - hw, c.y + 3);
      ctx.lineTo(c.x, c.y + hh + 3);
      ctx.stroke();

      if (isRooftop) {
        for (let floor = 0; floor < 4; floor++) {
          const fy = 22 + floor * 36;
          ctx.strokeStyle = "rgba(15,23,42,0.55)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(c.x - hw, c.y + fy - 4);
          ctx.lineTo(c.x, c.y + hh + fy - 4);
          ctx.stroke();

          for (let pane = 0; pane < 2; pane++) {
            const u0 = pane === 0 ? 0.08 : 0.52;
            const u1 = pane === 0 ? 0.48 : 0.92;
            const x0 = c.x - hw + hw * u0;
            const y0 = c.y + hh * u0 + fy;
            const x1 = c.x - hw + hw * u1;
            const y1 = c.y + hh * u1 + fy;
            const winH = 22;
            const wh = tileHash(t.x * 3 + pane, floor * 7 + t.y);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x1, y1 + winH);
            ctx.lineTo(x0, y0 + winH);
            ctx.closePath();
            if (wh > 0.72) {
              const wg = ctx.createLinearGradient(x0, y0, x0, y0 + winH);
              wg.addColorStop(0, theme.style === "bangkok" ? "rgba(255,205,135,0.44)" : "rgba(253,218,145,0.38)");
              wg.addColorStop(1, "rgba(245,168,85,0.14)");
              ctx.fillStyle = wg;
            } else if (wh > 0.52) {
              const wg = ctx.createLinearGradient(x0, y0, x0, y0 + winH);
              wg.addColorStop(0, "rgba(186,214,240,0.24)");
              wg.addColorStop(1, "rgba(96,130,170,0.10)");
              ctx.fillStyle = wg;
            } else {
              const wg = ctx.createLinearGradient(x0, y0, x1, y1 + winH);
              wg.addColorStop(0, "rgba(38,54,82,0.52)");
              wg.addColorStop(0.5, "rgba(18,26,44,0.72)");
              wg.addColorStop(1, "rgba(10,14,24,0.82)");
              ctx.fillStyle = wg;
            }
            ctx.fill();
            ctx.strokeStyle = "rgba(203,213,225,0.12)";
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
        ctx.strokeStyle = "rgba(148,163,184,0.22)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y);
        ctx.lineTo(c.x - hw, c.y + dropH);
        ctx.stroke();
      }
    } else if (!hasSW && isBeach) {
      ctx.beginPath();
      ctx.moveTo(c.x - hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + 10);
      ctx.lineTo(c.x - hw, c.y + 10);
      ctx.closePath();
      ctx.fillStyle = shade(theme.slabLeft, -0.05);
      ctx.fill();
    }

    if (!hasSE && !isBeach) {
      ctx.beginPath();
      ctx.moveTo(c.x + hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + dropH);
      ctx.lineTo(c.x + hw, c.y + dropH);
      ctx.closePath();
      ctx.fillStyle = isRooftop
        ? vGrad(ctx, c.y, c.y + dropH, [
            [0, shade(theme.slabRight, 0.12)],
            [0.12, theme.slabRight],
            [0.65, shade(theme.slabRight, -0.38)],
            [1, shade(theme.slabRight, -0.72)]
          ])
        : theme.slabRight;
      ctx.fill();

      ctx.strokeStyle = isRooftop ? "rgba(203,213,225,0.16)" : "rgba(255,255,255,0.1)";
      ctx.lineWidth = isRooftop ? 2.2 : 1;
      ctx.beginPath();
      ctx.moveTo(c.x + hw, c.y + 3);
      ctx.lineTo(c.x, c.y + hh + 3);
      ctx.stroke();

      if (isRooftop) {
        for (let floor = 0; floor < 4; floor++) {
          const fy = 22 + floor * 36;
          ctx.strokeStyle = "rgba(10,15,28,0.62)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(c.x + hw, c.y + fy - 4);
          ctx.lineTo(c.x, c.y + hh + fy - 4);
          ctx.stroke();

          for (let pane = 0; pane < 2; pane++) {
            const u0 = pane === 0 ? 0.08 : 0.52;
            const u1 = pane === 0 ? 0.48 : 0.92;
            const x0 = c.x + hw - hw * u0;
            const y0 = c.y + hh * u0 + fy;
            const x1 = c.x + hw - hw * u1;
            const y1 = c.y + hh * u1 + fy;
            const winH = 22;
            const wh = tileHash(t.y * 5 + pane + 11, floor * 9 + t.x);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x1, y1 + winH);
            ctx.lineTo(x0, y0 + winH);
            ctx.closePath();
            if (wh > 0.74) {
              const wg = ctx.createLinearGradient(x0, y0, x0, y0 + winH);
              wg.addColorStop(0, theme.style === "bangkok" ? "rgba(255,195,120,0.36)" : "rgba(251,210,130,0.30)");
              wg.addColorStop(1, "rgba(230,150,70,0.10)");
              ctx.fillStyle = wg;
            } else if (wh > 0.56) {
              const wg = ctx.createLinearGradient(x0, y0, x0, y0 + winH);
              wg.addColorStop(0, "rgba(148,185,222,0.20)");
              wg.addColorStop(1, "rgba(75,105,145,0.08)");
              ctx.fillStyle = wg;
            } else {
              const wg = ctx.createLinearGradient(x0, y0, x1, y1 + winH);
              wg.addColorStop(0, "rgba(28,40,64,0.58)");
              wg.addColorStop(1, "rgba(8,12,22,0.85)");
              ctx.fillStyle = wg;
            }
            ctx.fill();
            ctx.strokeStyle = "rgba(203,213,225,0.09)";
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
        ctx.strokeStyle = "rgba(148,163,184,0.16)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y);
        ctx.lineTo(c.x + hw, c.y + dropH);
        ctx.stroke();
      }
    } else if (!hasSE && isBeach) {
      ctx.beginPath();
      ctx.moveTo(c.x + hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + 10);
      ctx.lineTo(c.x + hw, c.y + 10);
      ctx.closePath();
      ctx.fillStyle = shade(theme.slabRight, -0.05);
      ctx.fill();
    }

    if (t.kind === "ocean") {
      const wave = 0.5 + 0.5 * Math.sin(time * 1.4 + t.x * 0.65 + t.y * 0.45);
      const foam = t.y === 10;
      diamond(ctx, c.x, c.y, TILE_W + 0.8, TILE_H + 0.8);
      const baseWater = theme.style === "ibiza" || theme.style === "cdmx" ? "#1e6794" : "#113854";
      ctx.fillStyle = shade(baseWater, (wave - 0.5) * 0.08 + (hVal - 0.5) * 0.03);
      ctx.fill();
      if (foam) {
        ctx.fillStyle = "rgba(235,248,255," + (0.18 + wave * 0.14) + ")";
        ctx.beginPath();
        ctx.ellipse(c.x, c.y - 3, 24, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (wave > 0.62) {
        ctx.strokeStyle = "rgba(215,238,255," + ((wave - 0.55) * 0.35) + ")";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(c.x - 10, c.y);
        ctx.lineTo(c.x + 10, c.y);
        ctx.stroke();
      }
      continue;
    }

    if (t.kind === "sand" || t.kind === "deck") {
      diamond(ctx, c.x, c.y, TILE_W + 0.6, TILE_H + 0.6);
      if (t.kind === "sand") {
        const sandBase = theme.style === "ibiza" ? "#e5dccb" : theme.style === "cdmx" ? "#d6c4a5" : "#cbb38a";
        const delta = (hVal - 0.5) * 0.065 + Math.sin(t.x * 0.45 + t.y * 0.35) * 0.025;
        ctx.fillStyle = shade(sandBase, delta);
        ctx.fill();
        ctx.fillStyle = "rgba(120,88,48,0.12)";
        ctx.fillRect(c.x - 9 + Math.floor(hVal * 12), c.y - 2 + Math.floor((hVal * 7) % 5), 1.5, 1.2);
        ctx.fillRect(c.x + 5 - Math.floor(hVal * 9), c.y + 3, 1.4, 1.1);
      } else if (theme.style === "ibiza" || theme.style === "cdmx") {
        const teakBase = "#c8b392";
        ctx.fillStyle = shade(teakBase, (hVal - 0.5) * 0.05);
        ctx.fill();
        ctx.strokeStyle = "rgba(92,70,42,0.16)";
        ctx.lineWidth = 0.85;
        for (const o of [-6, 2, 10]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 20, c.y + o - 5);
          ctx.lineTo(c.x + 14, c.y + o + 9);
          ctx.stroke();
        }
      } else {
        const teakBase = "#8c6542";
        ctx.fillStyle = shade(teakBase, (hVal - 0.5) * 0.07);
        ctx.fill();
        ctx.strokeStyle = "rgba(38,22,10,0.28)";
        ctx.lineWidth = 0.9;
        for (const o of [-8, -1, 6]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 22, c.y + o - 5);
          ctx.lineTo(c.x + 12, c.y + o + 10);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(255,232,190,0.08)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(c.x - 16, c.y - 3);
        ctx.lineTo(c.x + 10, c.y + 8);
        ctx.stroke();
      }
      continue;
    }

    if (isWater) {
      diamond(ctx, c.x, c.y + 3, TILE_W, TILE_H);
      const wave = 0.5 + 0.5 * Math.sin(time * 2.0 + t.x * 0.8 + t.y * 0.6);
      const g = ctx.createLinearGradient(c.x - hw, c.y - hh, c.x + hw, c.y + hh);
      g.addColorStop(0, shade("#0e7490", wave * 0.1));
      g.addColorStop(1, shade("#0c4a6e", -0.06 + wave * 0.08));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "rgba(224,242,254," + (0.16 + wave * 0.18) + ")";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(c.x - 9, c.y + 2);
      ctx.quadraticCurveTo(c.x, c.y + wave * 1.8, c.x + 10, c.y + 3);
      ctx.stroke();
      continue;
    }

    if (isStage) {
      const stageH = STAGE_ELEV;
      const woodStage = isBeach || theme.style === "nyc" || theme.style === "budapest" || theme.style === "amsterdam";
      const deckBase = woodStage ? "#543b27" : "#252c38";
      const riserLeft = woodStage ? "#362518" : "#151a24";
      const riserRight = woodStage ? "#2a1c12" : "#10141d";
      const trimCol = woodStage ? "#9c7c56" : "#627084";
      const hasStageSW = stageSet.has(t.x + "," + (t.y + 1));
      const hasStageSE = stageSet.has((t.x + 1) + "," + t.y);

      // Grounded cast shadow onto adjacent floor tiles along exposed front riser edges
      if (!hasStageSW) {
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x - 4, c.y + hh + 7);
        ctx.lineTo(c.x - hw - 4, c.y + 7);
        ctx.closePath();
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.fill();
      }
      if (!hasStageSE) {
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x + 4, c.y + hh + 7);
        ctx.lineTo(c.x + hw + 4, c.y + 7);
        ctx.closePath();
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.fill();
      }

      // Solid opaque riser skirt only on exposed SW / SE edges
      if (!hasStageSW) {
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y - stageH);
        ctx.lineTo(c.x, c.y + hh - stageH);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x - hw, c.y);
        ctx.closePath();
        ctx.fillStyle = riserLeft;
        ctx.fill();
        // Recessed vertical acoustic panel grooves
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 0.8;
        for (const u of [0.25, 0.5, 0.75]) {
          const rx = c.x - hw + hw * u;
          const ry = c.y + hh * u;
          ctx.beginPath();
          ctx.moveTo(rx, ry - stageH + 3);
          ctx.lineTo(rx, ry - 1);
          ctx.stroke();
        }
        // Subtle warm architectural strip tucked under top lip
        ctx.strokeStyle = "rgba(245,201,120,0.48)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(c.x - hw + 1, c.y - stageH + 2.4);
        ctx.lineTo(c.x - 1, c.y + hh - stageH + 2.4);
        ctx.stroke();
        // Brushed-metal / walnut top nosing lip
        ctx.strokeStyle = trimCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y - stageH + 0.6);
        ctx.lineTo(c.x, c.y + hh - stageH + 0.6);
        ctx.stroke();
      }

      if (!hasStageSE) {
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y - stageH);
        ctx.lineTo(c.x, c.y + hh - stageH);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x + hw, c.y);
        ctx.closePath();
        ctx.fillStyle = riserRight;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 0.8;
        for (const u of [0.25, 0.5, 0.75]) {
          const rx = c.x + hw - hw * u;
          const ry = c.y + hh * u;
          ctx.beginPath();
          ctx.moveTo(rx, ry - stageH + 3);
          ctx.lineTo(rx, ry - 1);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(245,201,120,0.36)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(c.x + hw - 1, c.y - stageH + 2.4);
        ctx.lineTo(c.x + 1, c.y + hh - stageH + 2.4);
        ctx.stroke();
        ctx.strokeStyle = shade(trimCol, -0.14);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y - stageH + 0.6);
        ctx.lineTo(c.x, c.y + hh - stageH + 0.6);
        ctx.stroke();
      }

      // 100% solid opaque stage deck top (hardwood planks or honed dark slate)
      diamond(ctx, c.x, c.y - stageH, TILE_W + 0.6, TILE_H + 0.6);
      ctx.fillStyle = shade(deckBase, (hVal - 0.5) * 0.065);
      ctx.fill();

      // Subtle architectural plank / slate seam lines (zero wireframe neon grid!)
      ctx.strokeStyle = woodStage ? "rgba(28,16,8,0.28)" : "rgba(0,0,0,0.22)";
      ctx.lineWidth = 0.75;
      for (const o of [-6, 1, 8]) {
        ctx.beginPath();
        ctx.moveTo(c.x - 19, c.y - stageH + o - 5);
        ctx.lineTo(c.x + 15, c.y - stageH + o + 8);
        ctx.stroke();
      }
      if (!woodStage && hVal > 0.58) {
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        diamond(ctx, c.x, c.y - stageH, TILE_W - 8, TILE_H - 4);
        ctx.fill();
      }
      continue;
    }

    if (isDance) {
      const palette = [theme.neonA, theme.neonB, "#e5b869", "#34d399"];
      const idx = (t.x * 3 + t.y * 5 + Math.floor(time * 1.1)) % palette.length;
      const pulse = 0.18 + 0.14 * Math.sin(time * 2.6 + t.x + t.y) + beatPulse * 0.28;
      diamond(ctx, c.x, c.y, TILE_W - 1.5, TILE_H - 0.8);
      ctx.fillStyle = "#161b28";
      ctx.fill();
      diamond(ctx, c.x, c.y, TILE_W - 9, TILE_H - 4.5);
      ctx.fillStyle = alpha(palette[idx], Math.min(0.62, pulse));
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 0.7;
      ctx.stroke();
      continue;
    }

    const rStyle = theme.style === "private" ? (opts.roomStyle ?? DEFAULT_ROOM_STYLE) : null;
    diamond(ctx, c.x, c.y, TILE_W + 0.4, TILE_H + 0.4);
    let baseCol = isAccent ? theme.accentFloor : alt ? theme.floorA : theme.floorB;
    if (rStyle) {
      if (rStyle.floorPattern === "checkerboard") {
        baseCol = alt ? shade(rStyle.floorColor, 0.18) : shade(rStyle.floorColor, -0.18);
      } else {
        baseCol = alt ? rStyle.floorColor : shade(rStyle.floorColor, -0.045);
      }
    }
    ctx.fillStyle = shade(baseCol, (hVal - 0.5) * 0.05);
    ctx.fill();

    ctx.strokeStyle = "rgba(0,0,0,0.14)";
    ctx.lineWidth = 0.75;
    ctx.stroke();

    if (rStyle) {
      const fp = rStyle.floorPattern;
      if (fp === "hardwood") {
        ctx.strokeStyle = "rgba(0,0,0,0.16)";
        ctx.lineWidth = 0.75;
        for (const o of [-6, 1, 8]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 19, c.y + o - 5);
          ctx.lineTo(c.x + 15, c.y + o + 7);
          ctx.stroke();
        }
      } else if (fp === "herringbone") {
        ctx.strokeStyle = "rgba(0,0,0,0.17)";
        ctx.lineWidth = 0.75;
        for (const o of [-7, 0, 7]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 16, c.y + o);
          ctx.lineTo(c.x, c.y + o - 5);
          ctx.lineTo(c.x + 16, c.y + o);
          ctx.stroke();
        }
      } else if (fp === "concrete") {
        if (hVal > 0.52) {
          ctx.fillStyle = "rgba(255,255,255,0.045)";
          diamond(ctx, c.x, c.y, TILE_W - 10, TILE_H - 5);
          ctx.fill();
        }
      } else if (fp === "terrazzo") {
        const specks = [
          [-10, -2, "#f8fafc"],
          [8, 3, "#cbd5e1"],
          [-2, 5, "#fbbf24"],
          [11, -3, "#0f172a"],
          [-13, 3, "#94a3b8"]
        ] as const;
        for (let si = 0; si < specks.length; si++) {
          const [sx, sy, sc] = specks[si];
          const jx = ((hVal * (si + 3) * 11) % 5) - 2.5;
          const jy = ((hVal * (si + 5) * 7) % 3) - 1.5;
          ctx.fillStyle = alpha(sc, 0.45);
          ctx.fillRect(c.x + sx + jx, c.y + sy + jy, 2.2, 1.5);
        }
      } else if (fp === "marble") {
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(c.x - 17, c.y - 2 + (hVal - 0.5) * 4);
        ctx.quadraticCurveTo(c.x, c.y + (hVal - 0.5) * 6, c.x + 17, c.y + 3);
        ctx.stroke();
      }
    } else if (theme.style === "berlin" || theme.style === "vegas") {
      if (hVal > 0.62) {
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        diamond(ctx, c.x, c.y, TILE_W - 6, TILE_H - 3);
        ctx.fill();
      }
      if (!tileSet.has(t.x - 1 + "," + t.y) || !tileSet.has(t.x + "," + (t.y - 1))) {
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        diamond(ctx, c.x, c.y, TILE_W, TILE_H);
        ctx.fill();
      }
    } else if (theme.style === "bangkok" || theme.style === "nyc" || theme.style === "budapest" || theme.style === "amsterdam" || theme.style === "private") {
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = 0.7;
      for (const o of [-5, 4]) {
        ctx.beginPath();
        ctx.moveTo(c.x - 16, c.y + o - 4);
        ctx.lineTo(c.x + 16, c.y + o + 4);
        ctx.stroke();
      }
    } else if (theme.style === "rio") {
      if (hVal > 0.55) {
        ctx.fillStyle = "rgba(186,230,253,0.03)";
        diamond(ctx, c.x, c.y, TILE_W - 8, TILE_H - 4);
        ctx.fill();
      }
    }
  }

  // Proportional 3-step isometric staircase connecting main floor (y=3) cleanly flush to stage deck (y=2, z=STAGE_ELEV)
  if (stageSet.size > 0 && opts.scene.type === "venue") {
    const woodStage = isBeach || theme.style === "nyc" || theme.style === "budapest" || theme.style === "amsterdam";
    const treadCol = woodStage ? "#694a31" : "#343e50";
    const riserFrontCol = woodStage ? "#3c281a" : "#181e29";
    const stringerCol = woodStage ? "#4f3623" : "#222938";
    const nosingCol = woodStage ? "#d9b478" : "#94a3b8";

    // Span x = 8 and x = 9 along front edge between stage (y=2) and floor (y=3)
    const stairXs = [8, 9].filter((sx) => stageSet.has(sx + ",2") && tileSet.has(sx + ",3"));
    if (stairXs.length > 0) {
      const steps = 3;
      const stepH = STAGE_ELEV / steps; // 5px per riser
      const treadFrac = 0.28; // comfortable tread depth in grid units along +y
      // Draw from top step (closest to stage) to bottom step (closest to floor)
      for (let s = steps; s >= 1; s--) {
        const zTop = s * stepH;
        const zBot = (s - 1) * stepH;
        const yBack = 2.5 + (steps - s) * treadFrac;
        const yFront = yBack + treadFrac;
        const xLeft = stairXs[0] - 0.5;
        const xRight = stairXs[stairXs.length - 1] + 0.5;

        const pBL = gridToWorld(xLeft, yBack);
        const pBR = gridToWorld(xRight, yBack);
        const pFL = gridToWorld(xLeft, yFront);
        const pFR = gridToWorld(xRight, yFront);

        // Step tread top face
        ctx.beginPath();
        ctx.moveTo(pBL.x, pBL.y - zTop);
        ctx.lineTo(pBR.x, pBR.y - zTop);
        ctx.lineTo(pFR.x, pFR.y - zTop);
        ctx.lineTo(pFL.x, pFL.y - zTop);
        ctx.closePath();
        ctx.fillStyle = shade(treadCol, (s - 2) * 0.04);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.22)";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Front SW riser face (facing viewer)
        ctx.beginPath();
        ctx.moveTo(pFL.x, pFL.y - zTop);
        ctx.lineTo(pFR.x, pFR.y - zTop);
        ctx.lineTo(pFR.x, pFR.y - zBot);
        ctx.lineTo(pFL.x, pFL.y - zBot);
        ctx.closePath();
        ctx.fillStyle = riserFrontCol;
        ctx.fill();

        // Right SE side stringer cheek
        ctx.beginPath();
        ctx.moveTo(pBR.x, pBR.y - zTop);
        ctx.lineTo(pFR.x, pFR.y - zTop);
        ctx.lineTo(pFR.x, pFR.y);
        ctx.lineTo(pBR.x, pBR.y);
        ctx.closePath();
        ctx.fillStyle = stringerCol;
        ctx.fill();

        // Subtle brushed-metal / brass nosing highlight along front lip of each tread
        ctx.strokeStyle = alpha(nosingCol, 0.72);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(pFL.x, pFL.y - zTop + 0.5);
        ctx.lineTo(pFR.x, pFR.y - zTop + 0.5);
        ctx.stroke();
      }
    }
  }
}

// ---------- venue props ----------
function drawStage(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const accent = venue ? venue.stageAccent : "#38bdf8";
  const secondary = venue ? venue.secondaryColor : "#e5b869";
  const woodStage = venue?.vibe === "beach" || venue?.id === "nyc-boroughs" || venue?.id === "seoul-hongdae-night" || venue?.id === "tokyo-shibuya-sky";
  const pulse = opts.audioPulse;

  // Very subtle, tasteful overhead stage wash (never washes out solid stage below)
  ctx.save();
  for (const dx of [-52, 0, 52]) {
    const g = ctx.createLinearGradient(c.x + dx, c.y - 122, c.x + dx * 0.35, c.y + 8);
    g.addColorStop(0, alpha(dx === 0 ? accent : secondary, 0.1 + pulse * 0.05));
    g.addColorStop(0.65, alpha(accent, 0.035));
    g.addColorStop(1, alpha(accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c.x + dx - 6, c.y - 122);
    ctx.lineTo(c.x + dx + 6, c.y - 122);
    ctx.lineTo(c.x + dx * 0.35 + 36, c.y + 8);
    ctx.lineTo(c.x + dx * 0.35 - 36, c.y + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sculpted, 100% solid opaque architectural DJ console seated flush on the STAGE_ELEV deck
  const baseY = c.y - STAGE_ELEV;
  contactShadow(ctx, c.x, baseY + 3, 52, 24, 0.52);

  // Recessed brushed-metal plinth / toe-kick
  isoBeveledBox(ctx, c.x, baseY + 1, 78, 32, 5, "#2d3544", "#121620", "#0d1018", 1.2);

  // Main matte-obsidian & walnut/titanium solid beveled body
  const bodyTop = "#2c3444";
  const bodyLeft = woodStage ? "#4a3322" : "#1b212d";
  const bodyRight = woodStage ? "#382618" : "#131822";
  isoBeveledBox(ctx, c.x, baseY - 3, 88, 36, 26, bodyTop, bodyLeft, bodyRight, 2.6);

  // Fluted architectural vertical slats along front-left & front-right fascia
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 0.9;
  for (let i = 1; i <= 5; i++) {
    const u = i / 6;
    const lx = c.x - 44 + 44 * u;
    const ly = baseY - 3 + 18 * u;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 22);
    ctx.lineTo(lx, ly - 3);
    ctx.stroke();
    const rx = c.x + 44 - 44 * u;
    const ry = baseY - 3 + 18 * u;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 22);
    ctx.lineTo(rx, ry - 3);
    ctx.stroke();
  }

  // Overhanging beveled brushed-steel top console counter
  isoBeveledBox(ctx, c.x, baseY - 28, 94, 40, 4.5, "#424d61", "#252c3b", "#1c222f", 1.6);

  // Crisp recessed anodized EQ meter bezel inset into the front fascia
  const eqY = baseY - 12;
  ctx.beginPath();
  ctx.moveTo(c.x - 24, eqY - 7);
  ctx.lineTo(c.x, eqY + 4);
  ctx.lineTo(c.x + 24, eqY - 7);
  ctx.lineTo(c.x + 24, eqY + 2);
  ctx.lineTo(c.x, eqY + 13);
  ctx.lineTo(c.x - 24, eqY + 2);
  ctx.closePath();
  ctx.fillStyle = "#0b0f17";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4; // -1..1
    const bx = c.x + t * 19;
    const slopeY = eqY + 9 - Math.abs(t) * 9.5;
    const barH = 2.5 + Math.abs(Math.sin(opts.time * 4.5 + i * 0.85)) * (4.2 + pulse * 4.5);
    ctx.fillStyle = i % 3 === 0 ? secondary : accent;
    ctx.fillRect(bx - 1.4, slopeY - barH, 2.8, barH);
  }

  // Recessed dual CDJ / vinyl turntable platters + central mixer deck on top
  const deckY = baseY - 33.5;
  // Central mixer housing
  isoBeveledBox(ctx, c.x, deckY + 2, 18, 12, 2.2, "#1f2634", "#111622", "#161c28", 0.8);
  // Tiny mixer fader slots & warm cue LEDs
  for (const fx of [-3.5, 0, 3.5]) {
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.x + fx, deckY - 1);
    ctx.lineTo(c.x + fx, deckY + 3);
    ctx.stroke();
  }
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(c.x - 4, deckY - 2.5, 2, 1.4);
  ctx.fillStyle = "#34d399";
  ctx.fillRect(c.x + 2, deckY - 2.5, 2, 1.4);

  // Dual solid vinyl / CDJ platters
  for (const dx of [-22, 22]) {
    // Brushed aluminum platter well
    ellipse(ctx, c.x + dx, deckY, 12.2, 6.2);
    ctx.fillStyle = "#525e73";
    ctx.fill();
    // Matte grooved black vinyl disc
    ellipse(ctx, c.x + dx, deckY - 0.5, 10.6, 5.3);
    ctx.fillStyle = "#11151f";
    ctx.fill();
    // Subtle vinyl groove ring
    ellipse(ctx, c.x + dx, deckY - 0.5, 7.2, 3.6);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // Center record label & spindle
    ellipse(ctx, c.x + dx, deckY - 0.5, 3.4, 1.7);
    ctx.fillStyle = dx < 0 ? secondary : accent;
    ctx.fill();
    ellipse(ctx, c.x + dx, deckY - 0.5, 1.0, 0.5);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    // Tonearm
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(c.x + dx + (dx < 0 ? -9 : 9), deckY - 3.5);
    ctx.lineTo(c.x + dx + (dx < 0 ? -4 : 4), deckY + 1.5);
    ctx.stroke();
  }

  // Clean architectural live stage banner pill above console
  const label = opts.liveTrackTitle ? "♪ " + opts.liveTrackTitle : "STUDIOFEED LIVE STAGE";
  ctx.save();
  ctx.font = "700 10.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const tw = ctx.measureText(label).width;
  const pillX = c.x + 26;
  const pillY = c.y - 68;
  rr(ctx, pillX - tw / 2 - 12, pillY - 10.5, tw + 24, 21, 10);
  ctx.fillStyle = "rgba(15,20,30,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(203,213,225,0.34)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, pillX, pillY);
  ctx.restore();
}

function drawVenueSpeaker(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const wood = venue?.vibe === "beach" || venue?.id === "nyc-boroughs" || venue?.id === "seoul-hongdae-night" || venue?.id === "tokyo-shibuya-sky";
  contactShadow(ctx, c.x, c.y + 3, 24, 12, 0.48);

  // Isolation plinth feet
  isoBeveledBox(ctx, c.x, c.y, 32, 19, 3.5, "#1f2633", "#0e121b", "#0a0d14", 0.8);
  // Solid beveled matte-ebony or walnut studio cabinet
  const topC = wood ? "#5e4129" : "#2d3646";
  const leftC = wood ? "#422c1b" : "#181e29";
  const rightC = wood ? "#302013" : "#121720";
  isoBeveledBox(ctx, c.x, c.y - 3, 34, 20, 46, topC, leftC, rightC, 2.2);

  const thump = 1 + opts.audioPulse * 0.14;
  const face = faceFromDirection(p.facing ?? "SE");
  if (facesViewer(face)) {
    // Recessed dark acoustic front baffle
    drawFaceQuad(ctx, c.x, c.y - 3, 34, 20, face, -0.78, 0.78, 4, 42, "#0d1119", "rgba(255,255,255,0.08)");
    // Lower main woofer cone
    drawCone(ctx, c.x, c.y - 3, 34, 20, face, 0, 15, 6.4 * thump, "#7a869a", "#262e3d");
    // Upper mid-driver / silk-dome tweeter
    drawCone(ctx, c.x, c.y - 3, 34, 20, face, 0, 32, 4.4 * thump, "#9aa6b8", "#323c4e");
    // Subtle warm power indicator LED
    const lp = facePoint(c.x, c.y - 3, 34, 20, face, 0.56, 39);
    ctx.fillStyle = "#e5b869";
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawFaceQuad(ctx, c.x, c.y - 3, 34, 20, 0, -0.35, 0.35, 8, 18, "#0b1018");
  }
}

function getVenueSeatPalette(venue: VenueInfo | null, style: "chair" | "couch" | "booth" | "lounger"): SeatPalette {
  if (style === "lounger") return { base: "#6e4c2e", cushion: "#ede5d7", back: "#dfd5c3", accent: "#c7a368" };
  switch (venue?.id) {
    case "bangkok-nightlife":
      return { base: "#40284d", cushion: "#b0487c", back: "#943a67", accent: "#fbbf24" };
    case "berlin-underground":
      return { base: "#242833", cushion: "#4d5669", back: "#3f4757", accent: "#22d3ee" };
    case "ibiza-superclub":
      return { base: "#8c6d4d", cushion: "#f0eae0", back: "#e3dacb", accent: "#fb923c" };
    case "rio-carnival":
      return { base: "#5e442b", cushion: "#1f7a62", back: "#17634f", accent: "#facc15" };
    case "nyc-boroughs":
      return { base: "#452a1e", cushion: "#8f3444", back: "#752936", accent: "#e5b869" };
    case "las-vegas-strip":
      return { base: "#20243b", cushion: "#6b388f", back: "#562c75", accent: "#22d3ee" };
    case "tokyo-shibuya-sky":
      return { base: "#4d3629", cushion: "#c4622b", back: "#a65122", accent: "#e5c391" };
    case "miami-wynwood":
      return { base: "#63462f", cushion: "#2b7e91", back: "#226778", accent: "#f472b6" };
    case "mexico-city-roma-plaza":
      return { base: "#6e5339", cushion: "#3b6e8c", back: "#305b75", accent: "#f59e0b" };
    case "seoul-hongdae-night":
      return { base: "#4a3228", cushion: "#2d7a73", back: "#23635d", accent: "#f59e0b" };
    default:
      return { base: "#59412e", cushion: "#4f6a87", back: "#415973", accent: "#cbb38a" };
  }
}

function drawLoungeBackrestOnly(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions, cx: number, cy: number) {
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const style: "chair" | "couch" | "booth" | "lounger" = p.seat === "cabana" ? "booth" : p.seat === "bench" ? "couch" : p.seat === "bistro" || p.seat === "chrome" || p.seat === "ottoman" || p.seat === "pouf" ? "chair" : (p.seat ?? "booth");
  const pal = getVenueSeatPalette(venue, style);
  drawOrientedSeat(ctx, cx, cy, faceFromDirection(p.facing), style, pal, "backrest", p.multiSlot);
}

function drawLounge(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const style: "chair" | "couch" | "booth" | "lounger" = p.seat === "cabana" ? "booth" : p.seat === "bench" ? "couch" : p.seat === "bistro" || p.seat === "chrome" || p.seat === "ottoman" || p.seat === "pouf" ? "chair" : (p.seat ?? "booth");
  const pal = getVenueSeatPalette(venue, style);
  drawOrientedSeat(ctx, c.x, c.y, faceFromDirection(p.facing), style, pal, seatPartFor(p.x, p.y, opts), p.multiSlot);
}

function drawBar(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#d4a85a";
  contactShadow(ctx, c.x, c.y + 4, 32, 16, 0.46);

  // Recessed brushed-brass toe-kick plinth
  isoBeveledBox(ctx, c.x, c.y, 44, 24, 4, "#8a6d3b", "#5c4724", "#47361b", 0.8);

  // Solid fluted walnut / obsidian credenza body
  isoBeveledBox(ctx, c.x, c.y - 3, 48, 26, 22, "#384152", "#262d3b", "#1c222e", 2.0);
  // Fluted architectural slats on front faces
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 0.85;
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    const lx = c.x - 24 + 24 * u;
    const ly = c.y - 3 + 13 * u;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 19);
    ctx.lineTo(lx, ly - 2);
    ctx.stroke();
    const rx = c.x + 24 - 24 * u;
    const ry = c.y - 3 + 13 * u;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 19);
    ctx.lineTo(rx, ry - 2);
    ctx.stroke();
  }

  // Overhanging honed veined-marble counter slab
  isoBeveledBox(ctx, c.x, c.y - 25, 54, 30, 4.5, "#e5dfd4", "#bfb7aa", "#a69e91", 1.6);
  // Brushed brass trim reveal under marble lip
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(c.x - 24, c.y - 24);
  ctx.lineTo(c.x, c.y - 11.5);
  ctx.lineTo(c.x + 24, c.y - 24);
  ctx.stroke();

  // Opaque brushed-steel espresso/cocktail dispenser + warm brass bar lamp on counter
  isoBeveledBox(ctx, c.x - 8, c.y - 29, 13, 8, 11, "#cfd7e3", "#586478", "#3d4759", 1.0);
  isoCylinder(ctx, c.x + 10, c.y - 29, 4.5, 2.4, 2.5, "#c9a45c", "#8c6e38");
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(c.x + 10, c.y - 31.5);
  ctx.lineTo(c.x + 10, c.y - 39);
  ctx.stroke();
  isoCylinder(ctx, c.x + 10, c.y - 38, 6.2, 3.2, 5.5, "#f5e3be", "#d9b468");
  glow(ctx, c.x + 10, c.y - 36, 18, accent, 0.24);
}

function drawPalm(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions, inSand = false) {
  const c = gridToWorld(p.x, p.y);
  const onBeach = inSand || (opts.scene?.type === "venue" && opts.scene.venue.vibe === "beach");
  const sway = Math.sin(opts.time * 1.15 + p.x * 0.9 + p.y * 0.4) * 2.4;
  const lean = (Math.sin(p.x * 3.1 + p.y * 1.7) * 0.5) * 14;
  const height = 78 + Math.abs(Math.sin(p.x * 2.3 + p.y)) * 16;

  softShadow(ctx, c.x + 8, c.y + 4, 30, 13, 0.28);
  softShadow(ctx, c.x, c.y + 2, 14, 7, 0.34);

  if (onBeach) {
    ellipse(ctx, c.x, c.y + 1, 11, 5.5);
    ctx.fillStyle = "rgba(130,98,62,0.42)";
    ctx.fill();
  } else {
    isoBox(ctx, c.x, c.y, 22, 13, 13, "#7a6e63", "#574e46", "#453e37");
    ellipse(ctx, c.x, c.y - 12, 8.5, 4.5);
    ctx.fillStyle = "#36281c";
    ctx.fill();
  }

  const baseY = onBeach ? c.y : c.y - 11;
  const topX = c.x + lean + sway;
  const topY = baseY - height;
  const ctrlX = c.x + lean * 0.35 + sway * 0.35;
  const ctrlY = baseY - height * 0.52;

  const segs = 11;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const pt = (t: number) => ({
      x: (1 - t) * (1 - t) * c.x + 2 * (1 - t) * t * ctrlX + t * t * topX,
      y: (1 - t) * (1 - t) * baseY + 2 * (1 - t) * t * ctrlY + t * t * topY
    });
    const p0 = pt(t0);
    const p1 = pt(t1);
    const w = 6.8 - t0 * 3.2;
    ctx.strokeStyle = i % 2 === 0 ? "#694e38" : "#59412e";
    ctx.lineWidth = w;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(220,190,150,0.22)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(p0.x - w * 0.35, p0.y);
    ctx.lineTo(p1.x - w * 0.35, p1.y);
    ctx.stroke();
  }

  for (const [dx, dy] of [[-3, 3], [3, 3], [0, 5]] as const) {
    ctx.fillStyle = "#4d3520";
    ctx.beginPath();
    ctx.arc(topX + dx, topY + dy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const fronds = 9;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < fronds; i++) {
      if ((pass === 0 && i % 2 === 1) || (pass === 1 && i % 2 === 0)) continue;
      const ang = (i / fronds) * Math.PI * 2 + 0.25 + sway * 0.015;
      const len = 30 + (i % 3) * 5;
      const fx = topX + Math.cos(ang) * len;
      const fy = topY + Math.sin(ang) * (len * 0.44) + 10;
      const mx = topX + Math.cos(ang) * (len * 0.52);
      const my = topY + Math.sin(ang) * (len * 0.16) - 11;

      const frondCol = pass === 0 ? "#1f5434" : i % 3 === 0 ? "#3b7d4c" : "#2d693e";
      ctx.fillStyle = frondCol;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(mx, my - 5, fx, fy);
      ctx.quadraticCurveTo(mx, my + 6, topX, topY + 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pass === 0 ? "#163d25" : "#569663";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(mx, my, fx, fy);
      ctx.stroke();
    }
  }
}

function drawVenueLamp(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#f2d29b";
  contactShadow(ctx, c.x, c.y + 3, 15, 7.5, 0.36);

  // Solid turned stone/bronze round base
  isoCylinder(ctx, c.x, c.y, 8.5, 4.5, 5, "#4a5364", "#28303e");
  // Tapered brushed-bronze stem
  ctx.strokeStyle = "#8a7a62";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 5);
  ctx.lineTo(c.x, c.y - 47);
  ctx.stroke();

  // Warm ambient downlight
  glow(ctx, c.x, c.y - 50, 34, accent, 0.32 + opts.audioPulse * 0.08);
  // Solid opaque tapered architectural lantern / drum shade
  isoCylinder(ctx, c.x, c.y - 44, 7.8, 4.0, 12, "#fff5db", shade(accent, 0.12), "rgba(255,255,255,0.4)");
  // Dark bronze top cap finial
  isoCylinder(ctx, c.x, c.y - 56, 5.2, 2.6, 2.2, "#4a5364", "#262e3c");
}

function drawVenuePlant(ctx: CanvasRenderingContext2D, p: VenueProp) {
  const c = gridToWorld(p.x, p.y);
  contactShadow(ctx, c.x, c.y + 3, 18, 9, 0.4);

  // Curved fluted ceramic / terracotta cylindrical planter
  isoCylinder(ctx, c.x, c.y, 11.5, 6.2, 15, "#877667", "#706053", "rgba(255,255,255,0.16)");
  // Rolled top rim
  isoCylinder(ctx, c.x, c.y - 13.5, 12.2, 6.6, 2.6, "#968474", "#78685a");
  // Subtle vertical ceramic flutes
  ctx.strokeStyle = "rgba(0,0,0,0.16)";
  ctx.lineWidth = 0.8;
  for (const dx of [-7, -3.5, 0, 3.5, 7]) {
    ctx.beginPath();
    ctx.moveTo(c.x + dx, c.y - 13);
    ctx.lineTo(c.x + dx, c.y + 2);
    ctx.stroke();
  }
  // Rich dark soil bed
  ellipse(ctx, c.x, c.y - 15.8, 9.2, 4.6);
  ctx.fillStyle = "#2b2017";
  ctx.fill();

  // Multi-layered organic shaded foliage clusters
  const stems: [number, number, number, number, number, string][] = [
    [-11, -25, 8.5, 4.8, -0.48, "#1f4a30"],
    [11, -24, 8.5, 4.8, 0.46, "#255738"],
    [-7, -33, 9.0, 5.2, -0.28, "#2e6944"],
    [8, -32, 9.0, 5.2, 0.3, "#2a613f"],
    [0, -39, 9.5, 5.5, 0.04, "#3b7d53"],
    [-2, -28, 8.0, 4.5, -0.12, "#34704a"],
    [3, -24, 7.2, 4.2, 0.2, "#295e3d"]
  ];
  for (const [dx, dy, rx, ry, rot, col] of stems) {
    ctx.strokeStyle = "#1a3824";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 15);
    ctx.quadraticCurveTo(c.x + dx * 0.4, c.y + dy * 0.65, c.x + dx, c.y + dy);
    ctx.stroke();

    ctx.save();
    ctx.translate(c.x + dx, c.y + dy);
    ctx.rotate(rot);
    const lg = ctx.createLinearGradient(-rx, -ry, rx, ry);
    lg.addColorStop(0, shade(col, 0.24));
    lg.addColorStop(0.65, col);
    lg.addColorStop(1, shade(col, -0.22));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(215,245,220,0.22)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.75, 0);
    ctx.lineTo(rx * 0.75, 0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDeskPc(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  contactShadow(ctx, c.x, c.y + 4, 34, 17, 0.48);

  // Sturdy angled matte-steel A-frame legs
  for (const sx of [-17, 17]) {
    ctx.strokeStyle = "#2b3342";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c.x + sx - 4, c.y + 4);
    ctx.lineTo(c.x + sx, c.y - 18);
    ctx.lineTo(c.x + sx + 5, c.y + 1);
    ctx.stroke();
  }
  // Matte desktop workstation tower tucked under right side
  isoBeveledBox(ctx, c.x + 15, c.y + 1, 12, 16, 17, "#2d3545", "#171c26", "#10141c", 1.2);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(c.x + 12, c.y - 11, 2.2, 1.4);

  // Solid beveled walnut studio tabletop with subtle grain
  isoBeveledBox(ctx, c.x, c.y - 18, 56, 30, 5.5, "#9c6334", "#6b4120", "#543218", 1.8);
  ctx.strokeStyle = "rgba(42,20,6,0.22)";
  ctx.lineWidth = 0.7;
  for (const o of [-4, 1, 6]) {
    ctx.beginPath();
    ctx.moveTo(c.x - 18, c.y - 24 + o);
    ctx.lineTo(c.x + 18, c.y - 20 + o);
    ctx.stroke();
  }

  // Compact flanking studio monitor speakers on desk
  for (const dx of [-18, 12]) {
    isoBeveledBox(ctx, c.x + dx, c.y - 23.5, 9, 6.5, 11, "#2a3242", "#141923", "#1c2230", 0.9);
    const cp = facePoint(c.x + dx, c.y - 23.5, 9, 6.5, 0, 0, 5);
    ellipse(ctx, cp.x, cp.y, 2.2, 2.4);
    ctx.fillStyle = "#3f4b5e";
    ctx.fill();
  }

  // Brushed-aluminum monitor stand + sleek thin-bezel widescreen studio monitor
  isoBeveledBox(ctx, c.x - 3, c.y - 23.5, 10, 6, 2, "#8a96a8", "#556072", "#434c5c", 0.6);
  ctx.strokeStyle = "#7a8699";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(c.x - 3, c.y - 25);
  ctx.lineTo(c.x - 3, c.y - 31);
  ctx.stroke();
  isoBeveledBox(ctx, c.x - 3, c.y - 29, 25, 5.5, 17, "#283040", "#111620", "#1a202e", 1.1);
  drawFaceQuad(ctx, c.x - 3, c.y - 29, 25, 5.5, 0, -0.84, 0.84, 2.2, 14.8, "#0c192c");
  // Crisp DAW waveform & timeline tracks on screen
  for (let i = 0; i < 6; i++) {
    const bh = 2 + Math.abs(Math.sin(opts.time * 4 + i * 0.9)) * 6.5;
    ctx.fillStyle = i % 2 === 0 ? "#38bdf8" : "#e5b869";
    const wp = facePoint(c.x - 3, c.y - 29, 25, 5.5, 0, -0.66 + i * 0.25, 3.5);
    ctx.fillRect(wp.x, wp.y - bh, 2.1, bh);
  }
  glow(ctx, c.x - 3, c.y - 37, 22, "#38bdf8", 0.22);

  // Opaque studio MIDI controller keyboard on desk
  isoBeveledBox(ctx, c.x + 6, c.y - 23, 21, 11, 2.8, "#262e3d", "#141923", "#1b212e", 0.8);
  diamond(ctx, c.x + 6, c.y - 25.8, 17, 7.5);
  ctx.fillStyle = "#eceef2";
  ctx.fill();
  ctx.strokeStyle = "#1e2430";
  ctx.lineWidth = 0.85;
  for (let k = -5; k <= 5; k += 2.5) {
    ctx.beginPath();
    ctx.moveTo(c.x + 6 + k, c.y - 27);
    ctx.lineTo(c.x + 6 + k + 2.2, c.y - 25.8);
    ctx.stroke();
  }

  // Clean floating "Studio PC" tag
  ctx.save();
  ctx.font = "700 10px -apple-system, Segoe UI, Roboto, sans-serif";
  const txt = "Studio PC";
  const tw = ctx.measureText(txt).width;
  rr(ctx, c.x - tw / 2 - 7, c.y - 66, tw + 14, 17, 8);
  ctx.fillStyle = "rgba(14,165,233,0.92)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, c.x, c.y - 57.5);
  ctx.restore();
}

// ---------- tactile 3D isometric furniture ----------
/** Which part of a seat to draw for the current furniture drawable (depth-split around seated characters). */
let seatPartOverride: "all" | "base" | "backrest" | null = null;

/**
 * When a seated character faces away from the viewer, the seat's backrest is on the near side and
 * must be drawn AFTER the character (it covers their back). Returns the part for the base pass.
 */
function seatPartFor(x: number, y: number, opts: RenderOptions): "all" | "base" {
  return seatNeedsFrontBackrest(x, y, opts) ? "base" : "all";
}

function seatNeedsFrontBackrest(x: number, y: number, opts: RenderOptions): boolean {
  // Seated Auras always render ON TOP of their seat (all seats, all rotations), so the
  // backrest is never re-drawn over a seated character.
  void x;
  void opts;
  return false;
  return opts.characters.some(
    (ch) =>
      !ch.moving &&
      ch.action === "sit" &&
      Math.hypot(ch.x - x, ch.y - y) < 0.65 &&
      (ch.facing === "N" || ch.facing === "NE" || ch.facing === "NW")
  );
}


// ---------- LUM-18: themed matching-set pieces (sofas, stools, side tables, coffee tables) ----------
interface OriAxes {
  side: { x: number; y: number };
  back: { x: number; y: number };
}
function oriAxes(face: IsoFace): OriAxes {
  return {
    back: faceVec(((face + 2) % 4) as IsoFace, 1),
    side: faceVec(((face + 1) % 4) as IsoFace, 1)
  };
}
function oriPt(cx: number, cy: number, ax: OriAxes, s: number, d: number, z: number) {
  return { x: cx + ax.side.x * s + ax.back.x * d, y: cy + ax.side.y * s + ax.back.y * d - z };
}

/** Solid oriented isometric box (footprint aligned to the furniture's facing). */
function oriBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ax: OriAxes,
  s0: number,
  s1: number,
  d0: number,
  d1: number,
  z0: number,
  z1: number,
  col: string,
  topCol?: string
) {
  const P = (s: number, d: number, z: number) => oriPt(cx, cy, ax, s, d, z);
  const walls: { pts: { x: number; y: number }[]; depth: number; shadeAmt: number }[] = [];
  const addWall = (a: [number, number], b: [number, number]) => {
    const pa = P(a[0], a[1], 0);
    const pb = P(b[0], b[1], 0);
    const midY = (pa.y + pb.y) / 2;
    walls.push({
      pts: [P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)],
      depth: midY,
      shadeAmt: 0
    });
  };
  addWall([s0, d0], [s1, d0]);
  addWall([s1, d0], [s1, d1]);
  addWall([s1, d1], [s0, d1]);
  addWall([s0, d1], [s0, d0]);
  walls.sort((a, b) => a.depth - b.depth);
  // back two walls hidden; draw the two front walls
  walls.slice(2).forEach((w, i) => {
    const topY = Math.min(...w.pts.map((p) => p.y));
    const botY = Math.max(...w.pts.map((p) => p.y));
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    const base = i === 0 ? shade(col, -0.08) : shade(col, -0.24);
    g.addColorStop(0, shade(base, 0.1));
    g.addColorStop(1, shade(base, -0.12));
    ctx.beginPath();
    ctx.moveTo(w.pts[0].x, w.pts[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(w.pts[k].x, w.pts[k].y);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
  });
  const tc = topCol ?? col;
  const t = [P(s0, d0, z1), P(s1, d0, z1), P(s1, d1, z1), P(s0, d1, z1)];
  const tg = ctx.createLinearGradient(t[0].x, t[0].y, t[2].x, t[2].y);
  tg.addColorStop(0, shade(tc, 0.2));
  tg.addColorStop(0.55, tc);
  tg.addColorStop(1, shade(tc, -0.06));
  ctx.beginPath();
  ctx.moveTo(t[0].x, t[0].y);
  for (let k = 1; k < 4; k++) ctx.lineTo(t[k].x, t[k].y);
  ctx.closePath();
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** Tapered leg from (s,d) on the floor up to height z. */
function oriLeg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ax: OriAxes,
  s: number,
  d: number,
  z: number,
  col: string,
  lw = 2.8,
  splay = 0.06
) {
  const top = oriPt(cx, cy, ax, s, d, z);
  const bot = oriPt(cx, cy, ax, s * (1 + splay * 3), d * (1 + splay * 3), 0);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(bot.x, bot.y + 1);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
}

/** Vertical line detail on an oriented box's viewer-facing front face (d = d1 side). */
function oriFrontLine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ax: OriAxes,
  s: number,
  d: number,
  z0: number,
  z1: number,
  col: string,
  lw = 0.9
) {
  const a = oriPt(cx, cy, ax, s, d, z0);
  const b = oriPt(cx, cy, ax, s, d, z1);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Soft rounded, pillowed upholstered cushion drawn in the furniture's oriented axes (plush sofas). */
function oriRoundedCushion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ax: OriAxes,
  sC: number,
  dC: number,
  halfSide: number,
  halfDepth: number,
  zBot: number,
  zTop: number,
  col: string,
  opts?: { dome?: number; corner?: number; piping?: boolean }
) {
  const dome = opts?.dome ?? 2.2;
  const corner = opts?.corner ?? 0.34;
  const piping = opts?.piping ?? true;
  const pt = (s: number, d: number, z: number) => oriPt(cx, cy, ax, sC + s, dC + d, z);
  const trace = (z: number, lift = 0) => {
    const cs = halfSide * corner;
    const cd = halfDepth * corner;
    const c0 = pt(-halfSide, -halfDepth, z);
    const c1 = pt(halfSide, -halfDepth, z);
    const c2 = pt(halfSide, halfDepth, z);
    const c3 = pt(-halfSide, halfDepth, z);
    const e0a = pt(-halfSide + cs, -halfDepth, z);
    const e0b = pt(halfSide - cs, -halfDepth, z);
    const e1a = pt(halfSide, -halfDepth + cd, z);
    const e1b = pt(halfSide, halfDepth - cd, z);
    const e2a = pt(halfSide - cs, halfDepth, z);
    const e2b = pt(-halfSide + cs, halfDepth, z);
    const e3a = pt(-halfSide, halfDepth - cd, z);
    const e3b = pt(-halfSide, -halfDepth + cd, z);
    const m0 = pt(0, -halfDepth, z + lift);
    const m1 = pt(halfSide, 0, z + lift * 0.7);
    const m2 = pt(0, halfDepth, z + lift);
    const m3 = pt(-halfSide, 0, z + lift * 0.7);
    ctx.beginPath();
    ctx.moveTo(e0a.x, e0a.y);
    ctx.quadraticCurveTo(m0.x, m0.y, e0b.x, e0b.y);
    ctx.quadraticCurveTo(c1.x, c1.y, e1a.x, e1a.y);
    ctx.quadraticCurveTo(m1.x, m1.y, e1b.x, e1b.y);
    ctx.quadraticCurveTo(c2.x, c2.y, e2a.x, e2a.y);
    ctx.quadraticCurveTo(m2.x, m2.y, e2b.x, e2b.y);
    ctx.quadraticCurveTo(c3.x, c3.y, e3a.x, e3a.y);
    ctx.quadraticCurveTo(m3.x, m3.y, e3b.x, e3b.y);
    ctx.quadraticCurveTo(c0.x, c0.y, e0a.x, e0a.y);
    ctx.closePath();
  };
  const b0 = pt(-halfSide, -halfDepth, zBot);
  const b1 = pt(halfSide, -halfDepth, zBot);
  const b2 = pt(halfSide, halfDepth, zBot);
  const b3 = pt(-halfSide, halfDepth, zBot);
  const t0 = pt(-halfSide, -halfDepth, zTop);
  const t1 = pt(halfSide, -halfDepth, zTop);
  const t2 = pt(halfSide, halfDepth, zTop);
  const t3 = pt(-halfSide, halfDepth, zTop);
  const edges: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }, number][] = [
    [b0, b1, t1, t0, (b0.y + b1.y) / 2],
    [b1, b2, t2, t1, (b1.y + b2.y) / 2],
    [b2, b3, t3, t2, (b2.y + b3.y) / 2],
    [b3, b0, t0, t3, (b3.y + b0.y) / 2]
  ];
  edges.sort((a, b) => a[4] - b[4]);
  edges.slice(2).forEach(([p0, p1, p2, p3], idx) => {
    const mxTop = (p2.x + p3.x) / 2;
    const myTop = (p2.y + p3.y) / 2 - dome * 0.6;
    const mxBot = (p0.x + p1.x) / 2;
    const myBot = (p0.y + p1.y) / 2 + 1.2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(mxBot, myBot, p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.quadraticCurveTo(mxTop, myTop, p3.x, p3.y);
    ctx.closePath();
    ctx.fillStyle = shade(col, idx === 0 ? -0.06 : -0.2);
    ctx.fill();
  });
  const g = ctx.createLinearGradient(t0.x, t0.y, t2.x, t2.y);
  g.addColorStop(0, shade(col, 0.22));
  g.addColorStop(0.5, shade(col, 0.08));
  g.addColorStop(1, shade(col, -0.08));
  trace(zTop, dome);
  ctx.fillStyle = g;
  ctx.fill();
  if (piping) {
    trace(zTop, dome);
    ctx.strokeStyle = shade(col, 0.24);
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

/**
 * Distinct multi-seat SOFAS per theme (separate silhouettes from the plush couches):
 *  - couch-retro  : Groove Corduroy Sofa — plush rounded corduroy cushions, sculpted back & rolled arms on a walnut sled
 *  - couch-booth  : Mid-Century Walnut Frame Sofa — exposed walnut frame, slim cushions
 *  - sofa-modern  : Modern Low-Profile Sectional Sofa — low slab cushions on a chrome sled base
 */
function drawThemedSofa(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  face: IsoFace,
  item: FurnitureItem,
  part: "all" | "base" | "backrest"
) {
  const ax = oriAxes(face);
  const P = item.primaryColor;
  const A = item.accentColor;
  const kind = item.id;
  const hs = 0.5;
  const hd = 0.3;

  const base = () => {
    if (kind === "couch-retro") {
      // Walnut sled base + softly rounded corduroy plinth
      oriBox(ctx, cx, cy, ax, -hs * 0.92, hs * 0.92, -hd * 0.92, hd * 0.92, 0, 4.2, "#6b3e1e");
      oriRoundedCushion(ctx, cx, cy, ax, 0, 0, hs, hd, 4.2, 13.5, shade(P, -0.12), { dome: 0.8, corner: 0.3, piping: false });
      // three plump rounded corduroy seat cushions
      const inner = hs * 0.76;
      for (let i = 0; i < 3; i++) {
        const c = -inner + ((i + 0.5) * (2 * inner)) / 3;
        const w = inner / 3 - 0.012;
        oriRoundedCushion(ctx, cx, cy, ax, c, hd * 0.08, w, hd * 0.82, 13.2, 19.2, i === 1 ? shade(P, 0.04) : P, { dome: 2.6, corner: 0.42 });
        // fine corduroy wales across each cushion top
        for (let r = -2; r <= 2; r++) {
          const a = oriPt(cx, cy, ax, c + r * w * 0.3, -hd * 0.55, 20.4);
          const b = oriPt(cx, cy, ax, c + r * w * 0.3, hd * 0.75, 20.4);
          ctx.strokeStyle = "rgba(0,0,0,0.13)";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      // corduroy channel ribs on the rounded front skirt
      for (let i = -7; i <= 7; i++) {
        oriFrontLine(ctx, cx, cy, ax, (i / 8) * hs * 0.86, hd * 0.99, 6, 12.2, "rgba(0,0,0,0.14)", 0.8);
      }
    } else if (kind === "couch-booth") {
      // Exposed walnut frame: legs + wooden side panels & rails
      for (const s of [-hs * 0.9, hs * 0.9]) for (const d of [-hd * 0.85, hd * 0.85]) oriLeg(ctx, cx, cy, ax, s, d, 7, "#7a4a22", 3.0, 0.05);
      oriBox(ctx, cx, cy, ax, -hs, hs, -hd, hd, 6, 10, "#8a5528");
      // two slim seat cushions
      oriBox(ctx, cx, cy, ax, -hs * 0.86, -0.01, -hd * 0.8, hd * 0.86, 10, 15, P);
      oriBox(ctx, cx, cy, ax, 0.01, hs * 0.86, -hd * 0.8, hd * 0.86, 10, 15, shade(P, 0.04));
      // wooden arm caps
      for (const s of [-1, 1]) {
        oriBox(ctx, cx, cy, ax, s * hs * 0.86, s * hs, -hd, hd, 10, 19, "#8a5528", "#a86a34");
      }
    } else {
      // Modern low-profile sectional: chrome sled base, low slab
      for (const s of [-hs * 0.92, hs * 0.92]) {
        const a = oriPt(cx, cy, ax, s, -hd * 0.9, 3.2);
        const b = oriPt(cx, cy, ax, s, hd * 0.9, 3.2);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + 3);
        ctx.lineTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(b.x, b.y + 3);
        ctx.stroke();
      }
      oriBox(ctx, cx, cy, ax, -hs, hs, -hd, hd, 3, 10.5, shade(P, -0.18));
      // three low seat slabs + chaise extension hint on right
      for (let i = 0; i < 3; i++) {
        const s0 = -hs + (i * (2 * hs)) / 3 + 0.012;
        const s1 = -hs + ((i + 1) * (2 * hs)) / 3 - 0.012;
        oriBox(ctx, cx, cy, ax, s0, s1, -hd * 0.7, hd * 0.94, 10.5, 14, P);
      }
      // thin slab armrests
      for (const s of [-1, 1]) {
        oriBox(ctx, cx, cy, ax, s * hs, s * (hs + 0.05), -hd, hd, 3, 16.5, shade(P, -0.08));
      }
      // cyan accent piping along front base
      const a = oriPt(cx, cy, ax, -hs, hd, 3.6);
      const b = oriPt(cx, cy, ax, hs, hd, 3.6);
      ctx.strokeStyle = A;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  };

  const backrest = () => {
    if (kind === "couch-retro") {
      // sculpted rounded back shell
      oriRoundedCushion(ctx, cx, cy, ax, 0, -hd * 0.62, hs, hd * 0.38, 12.5, 30.5, shade(P, -0.02), { dome: 2.4, corner: 0.36 });
      // three plump corduroy back cushions
      const bin = hs * 0.95;
      for (let i = 0; i < 3; i++) {
        const c = -bin + ((i + 0.5) * (2 * bin)) / 3;
        oriRoundedCushion(ctx, cx, cy, ax, c, -hd * 0.42, bin / 3 - 0.012, hd * 0.2, 17.5, 28.8, shade(P, 0.08), { dome: 2.2, corner: 0.45 });
        for (let r = -1; r <= 1; r++) {
          oriFrontLine(ctx, cx, cy, ax, c + r * (bin / 3) * 0.28, -hd * 0.22, 19.5, 27.2, "rgba(0,0,0,0.13)", 0.7);
        }
      }
      // rolled, rounded armrests with soft domed tops
      for (const sd of [-1, 1]) {
        oriRoundedCushion(ctx, cx, cy, ax, sd * hs * 0.88, 0, hs * 0.13, hd * 0.96, 13, 23.5, shade(P, -0.03), { dome: 3.0, corner: 0.6 });
      }
      // accent piping along the back crest
      const a = oriPt(cx, cy, ax, -hs * 0.9, -hd * 0.62, 32.4);
      const b = oriPt(cx, cy, ax, hs * 0.9, -hd * 0.62, 32.4);
      ctx.strokeStyle = A;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (kind === "couch-booth") {
      // walnut back frame with two loose back cushions
      oriBox(ctx, cx, cy, ax, -hs, hs, -hd, -hd * 0.55, 10, 31, "#8a5528", "#a86a34");
      oriBox(ctx, cx, cy, ax, -hs * 0.84, -0.012, -hd * 0.55, -hd * 0.2, 14.5, 28.5, shade(P, 0.06));
      oriBox(ctx, cx, cy, ax, 0.012, hs * 0.84, -hd * 0.55, -hd * 0.2, 14.5, 28.5, shade(P, 0.1));
      // brass button accents
      for (const s of [-hs * 0.42, hs * 0.42]) {
        const p = oriPt(cx, cy, ax, s, -hd * 0.2, 22);
        ctx.fillStyle = A;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // low modern back slab, three panels
      oriBox(ctx, cx, cy, ax, -hs, hs, -hd, -hd * 0.4, 10.5, 24, shade(P, -0.05));
      for (const s of [-hs / 3, hs / 3]) oriFrontLine(ctx, cx, cy, ax, s, -hd * 0.4, 12, 23, "rgba(0,0,0,0.22)", 0.9);
    }
  };

  if (part === "all") contactShadow(ctx, cx, cy + 4, 36, 18, 0.44);
  if (part === "base") {
    base();
    return;
  }
  if (part === "backrest") {
    backrest();
    return;
  }
  if (facesViewer(face)) {
    backrest();
    base();
  } else {
    base();
    backrest();
  }
}

/** Retro Velvet Shag Couch: rolled arm piping + tufted buttons to read as deep shag velvet. */
function drawRetroVelvetCouchTrim(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  face: IsoFace,
  P: string,
  A: string
) {
  const ax = oriAxes(face);
  const hs = 0.45;
  const hd = 0.29;
  // button tufts on the backrest
  for (const s of [-hs * 0.55, 0, hs * 0.55]) {
    for (const z of [21, 26.5]) {
      const p = oriPt(cx, cy, ax, s, hd * 0.56, z);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = A;
      ctx.beginPath();
      ctx.arc(p.x - 0.3, p.y - 0.3, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // gold piping along the front seat lip
  const a = oriPt(cx, cy, ax, -hs * 0.8, hd, 15.6);
  const b = oriPt(cx, cy, ax, hs * 0.8, hd, 15.6);
  ctx.strokeStyle = shade(A, -0.05);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  void P;
}

function drawThemedStool(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  item: FurnitureItem,
  beatPulse: number
) {
  const P = item.primaryColor;
  const A = item.accentColor;
  contactShadow(ctx, cx, cy + 3, 16, 8, 0.42);
  if (item.style === "retro") {
    // Chrome pedestal diner stool with footring and cherry vinyl seat
    isoCylinder(ctx, cx, cy, 11, 5.5, 2.6, "#e2e8f0", "#94a3b8", "#f8fafc");
    isoCylinder(ctx, cx, cy - 2.6, 3.2, 1.7, 14.5, "#f1f5f9", "#9aa6b8", "#f8fafc");
    // footring
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 9, 8.2, 4.1, 0, 0, Math.PI * 2);
    ctx.stroke();
    isoCylinder(ctx, cx, cy - 16.5, 11.5, 5.8, 5.2, shade(P, 0.12), P, shade(A, 0.1));
    // button dimple
    ellipse(ctx, cx, cy - 21.7, 2.2, 1.1);
    ctx.fillStyle = shade(P, -0.3);
    ctx.fill();
  } else if (item.style === "mid-century") {
    // Walnut counter stool: splayed tapered legs, brass footrest stretchers, round walnut seat
    const ax = oriAxes(0);
    for (const [s, d] of [[-0.2, -0.14], [0.2, -0.14], [0.2, 0.14], [-0.2, 0.14]] as [number, number][]) {
      oriLeg(ctx, cx, cy, ax, s, d, 18, shade(P, -0.05), 2.6, 0.12);
    }
    // brass footrest ring
    ctx.strokeStyle = A;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 7, 10.5, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    isoCylinder(ctx, cx, cy - 18, 11, 5.6, 4.2, shade(P, 0.18), P, shade(A, -0.1));
    ellipse(ctx, cx, cy - 22.2, 6.5, 3.2);
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else {
    // Modern minimalist studio stool: matte column, cyan LED base ring
    isoCylinder(ctx, cx, cy, 10.5, 5.2, 2.4, "#334155", "#0f172a");
    ctx.strokeStyle = A;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1.2, 10.6, 5.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    glow(ctx, cx, cy - 1, 14, A, 0.18 + beatPulse * 0.1);
    isoCylinder(ctx, cx, cy - 2.4, 2.6, 1.4, 16.5, "#64748b", "#334155");
    isoCylinder(ctx, cx, cy - 18.5, 10.5, 5.3, 4.4, shade(P, 0.22), P, "#475569");
  }
}

function drawThemedSideTable(ctx: CanvasRenderingContext2D, cx: number, cy: number, item: FurnitureItem) {
  const P = item.primaryColor;
  const A = item.accentColor;
  contactShadow(ctx, cx, cy + 3, 17, 8.5, 0.4);
  if (item.style === "retro") {
    // Walnut record-cabinet side table: short legs, cabinet body with record slots, globe lamp on top
    for (const [x, y] of [[-9, 1], [9, 1], [0, 4.5]] as [number, number][]) {
      ctx.strokeStyle = "#5b3416";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + x, cy + y);
      ctx.lineTo(cx + x, cy + y - 5);
      ctx.stroke();
    }
    isoBeveledBox(ctx, cx, cy - 4.5, 26, 16, 15, shade(P, 0.16), P, shade(P, -0.22), 1.4);
    // record storage slots on both visible faces
    for (const f of [0, 1] as IsoFace[]) {
      drawFaceQuad(ctx, cx, cy - 4.5, 26, 16, f, -0.8, 0.8, 2.5, 12.5, shade(P, -0.35));
      for (let i = 0; i < 5; i++) {
        const u = -0.66 + i * 0.3;
        drawFaceQuad(ctx, cx, cy - 4.5, 26, 16, f, u, u + 0.16, 3.2, 11.8, i % 2 ? "#1f2937" : shade(A, -0.25));
      }
    }
    // stacked vinyl on top + tiny globe lamp
    isoBeveledBox(ctx, cx - 6, cy - 19.5, 11, 7, 2.2, "#111827", "#0b0f17", "#080b11", 0.5);
    ellipse(ctx, cx - 6, cy - 21.8, 3.2, 1.6);
    ctx.fillStyle = A;
    ctx.fill();
    isoCylinder(ctx, cx + 7, cy - 19.5, 2.2, 1.2, 2.5, "#cbd5e1", "#94a3b8");
    const g = ctx.createRadialGradient(cx + 5.5, cy - 25.5, 0.5, cx + 7, cy - 24, 5);
    g.addColorStop(0, "#fffbeb");
    g.addColorStop(0.6, "#fde68a");
    g.addColorStop(1, "#f59e0b");
    ctx.beginPath();
    ctx.arc(cx + 7, cy - 24, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    glow(ctx, cx + 7, cy - 24, 12, "#fbbf24", 0.28);
  } else if (item.style === "mid-century") {
    // Round teak top on three splayed tapered legs
    for (const [x, y, tx] of [[-8, 2, -11], [8, 2, 11], [0, 5.5, 0]] as [number, number, number][]) {
      ctx.strokeStyle = shade(P, -0.12);
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + tx, cy + y + 1);
      ctx.lineTo(cx + x * 0.7, cy - 19);
      ctx.stroke();
    }
    isoCylinder(ctx, cx, cy - 18.5, 14, 7.2, 3.2, shade(P, 0.2), P, shade(P, 0.3));
    // teal ceramic dish + small book on top
    isoCylinder(ctx, cx - 4, cy - 21.7, 4.2, 2.2, 1.6, shade(A, 0.2), A);
    isoBeveledBox(ctx, cx + 5, cy - 21.7, 7, 4.5, 1.8, "#f5efe2", "#d6cdb9", "#c2b7a0", 0.4);
  } else {
    // Smoked-glass round top on polished chrome pedestal
    isoCylinder(ctx, cx, cy, 8.5, 4.3, 2.2, "#e2e8f0", "#94a3b8", "#f8fafc");
    isoCylinder(ctx, cx, cy - 2.2, 2.4, 1.3, 17.5, "#f1f5f9", "#a8b4c4");
    // smoked glass: solid opaque dark tinted disc with chrome rim (reads solid, not translucent)
    isoCylinder(ctx, cx, cy - 19.5, 14.5, 7.4, 2.4, shade(P, 0.2), shade(P, -0.1), "#e2e8f0");
    ellipse(ctx, cx - 3, cy - 21.9, 6, 2.4);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    // chrome rim highlight
    ellipse(ctx, cx, cy - 21.9, 14.5, 7.4);
    ctx.strokeStyle = A;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

function drawThemedCoffeeTable(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  face: IsoFace,
  item: FurnitureItem
) {
  const P = item.primaryColor;
  const A = item.accentColor;
  const ax = oriAxes(face);
  contactShadow(ctx, cx, cy + 3, 28, 13, 0.4);
  if (item.style === "retro") {
    // Kidney / boomerang teak table on splayed peg legs
    for (const [s, d] of [[-0.42, -0.12], [0.42, -0.12], [0.3, 0.16], [-0.3, 0.16]] as [number, number][]) {
      oriLeg(ctx, cx, cy, ax, s, d, 9.5, "#5b3416", 2.4, 0.1);
    }
    const k = (s: number, d: number, z: number) => oriPt(cx, cy, ax, s, d, z);
    const outline = (z: number) => {
      const p0 = k(-0.56, -0.1, z);
      const p1 = k(0.56, -0.1, z);
      const p2 = k(0.5, 0.2, z);
      const pm = k(0, 0.06, z);
      const p3 = k(-0.5, 0.2, z);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(k(0, -0.34, z).x, k(0, -0.34, z).y, p1.x, p1.y);
      ctx.quadraticCurveTo(k(0.62, 0.08, z).x, k(0.62, 0.08, z).y, p2.x, p2.y);
      ctx.quadraticCurveTo(k(0.25, 0.3, z).x, k(0.25, 0.3, z).y, pm.x, pm.y);
      ctx.quadraticCurveTo(k(-0.25, 0.3, z).x, k(-0.25, 0.3, z).y, p3.x, p3.y);
      ctx.quadraticCurveTo(k(-0.62, 0.08, z).x, k(-0.62, 0.08, z).y, p0.x, p0.y);
      ctx.closePath();
    };
    // thickness
    outline(6.5);
    ctx.fillStyle = shade(P, -0.3);
    ctx.fill();
    const dz = 3.2;
    ctx.beginPath();
    // side band
    ctx.save();
    ctx.translate(0, dz);
    outline(6.5);
    ctx.restore();
    ctx.fillStyle = shade(P, -0.22);
    ctx.fill();
    outline(6.5 + dz);
    const tg = ctx.createLinearGradient(cx - 30, cy - 14, cx + 30, cy - 4);
    tg.addColorStop(0, shade(P, 0.22));
    tg.addColorStop(1, shade(P, -0.02));
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = shade(A, -0.2);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // vinyl record & cup on top
    const rp = k(-0.18, -0.08, 9.8);
    ellipse(ctx, rp.x, rp.y, 6, 3);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ellipse(ctx, rp.x, rp.y, 1.8, 0.9);
    ctx.fillStyle = A;
    ctx.fill();
    const cp = k(0.22, -0.06, 9.8);
    isoCylinder(ctx, cp.x, cp.y, 2.4, 1.3, 4, "#fef3c7", "#f8fafc");
  } else if (item.style === "mid-century") {
    // Low walnut slab on angled tapered legs
    for (const [s, d] of [[-0.46, -0.18], [0.46, -0.18], [0.46, 0.18], [-0.46, 0.18]] as [number, number][]) {
      oriLeg(ctx, cx, cy, ax, s, d, 8.5, shade(P, -0.18), 2.8, 0.1);
    }
    oriBox(ctx, cx, cy, ax, -0.6, 0.6, -0.27, 0.27, 8.5, 12, shade(P, 0.08), shade(P, 0.16));
    // wood grain lines
    for (const d of [-0.14, 0, 0.14]) {
      const a = oriPt(cx, cy, ax, -0.54, d, 12);
      const b = oriPt(cx, cy, ax, 0.54, d + 0.02, 12);
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // books + brass bowl
    const bp = oriPt(cx, cy, ax, -0.25, 0, 12);
    isoBeveledBox(ctx, bp.x, bp.y, 12, 7, 2, "#0f766e", "#0b5a55", "#084743", 0.4);
    isoBeveledBox(ctx, bp.x, bp.y - 2, 10, 6, 1.8, "#f5efe2", "#d6cdb9", "#c2b7a0", 0.4);
    const wp = oriPt(cx, cy, ax, 0.26, 0.02, 12);
    isoCylinder(ctx, wp.x, wp.y, 4.4, 2.3, 2.6, shade(A, 0.25), A);
  } else {
    // Modern matte-slate coffee table: block plinth base with cyan edge light
    oriBox(ctx, cx, cy, ax, -0.4, 0.4, -0.16, 0.16, 0, 7.5, "#0f172a");
    oriBox(ctx, cx, cy, ax, -0.62, 0.62, -0.28, 0.28, 7.5, 11.5, P, shade(P, 0.14));
    const a = oriPt(cx, cy, ax, -0.62, 0.28, 8.2);
    const b = oriPt(cx, cy, ax, 0.62, 0.28, 8.2);
    const c = oriPt(cx, cy, ax, 0.62, -0.28, 8.2);
    ctx.strokeStyle = A;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(a.x, a.y);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    // low tray with candle
    const tp = oriPt(cx, cy, ax, -0.2, 0, 11.5);
    isoBeveledBox(ctx, tp.x, tp.y, 13, 7, 1.4, "#475569", "#334155", "#1e293b", 0.4);
    const kp = oriPt(cx, cy, ax, 0.24, 0, 11.5);
    isoCylinder(ctx, kp.x, kp.y, 2.6, 1.4, 4.5, "#f8fafc", "#e2e8f0");
  }
}

const STUDIO_ESSENTIAL_2D = new Set([
  "gear-rack-tech",
  "sampler-vinyl-rack",
  "monitor-speakers",
  "mic-stand-studio",
  "cables-wires",
  "oscilloscope-monitor",
  "lamp-studio-desk",
  "cd-stack-blank"
]);

/** Isometric drawings for the original StudioFeed Studio Essentials catalogue pieces. */
function drawStudioEssential2D(ctx: CanvasRenderingContext2D, item: FurnitureItem, cx: number, cy: number) {
  const P = item.primaryColor;
  const A = item.accentColor;
  switch (item.id) {
    case "gear-rack-tech": {
      contactShadow(ctx, cx, cy + 3, 22, 11, 0.44);
      isoBeveledBox(ctx, cx, cy, 34, 22, 56, shade(P, 0.16), P, shade(P, -0.22), 2);
      drawFaceQuad(ctx, cx, cy, 34, 22, 2, -0.82, 0.82, 4, 52, "#0f172a", "rgba(255,255,255,0.08)");
      for (let r = 0; r < 6; r++) {
        const h0 = 6 + r * 7.6;
        drawFaceQuad(ctx, cx, cy, 34, 22, 2, -0.74, 0.74, h0, h0 + 5.4, r % 2 ? "#1e293b" : "#263244");
        for (let k = 0; k < 3; k++) drawFaceQuad(ctx, cx, cy, 34, 22, 2, -0.66 + k * 0.14, -0.58 + k * 0.14, h0 + 1.6, h0 + 3.8, "#cbd5e1");
        drawFaceQuad(ctx, cx, cy, 34, 22, 2, 0.12, 0.62, h0 + 1.8, h0 + 3.6, r % 3 === 0 ? "#f43f5e" : r % 3 === 1 ? "#22c55e" : A);
      }
      break;
    }
    case "sampler-vinyl-rack": {
      contactShadow(ctx, cx, cy + 3, 28, 13, 0.42);
      isoBeveledBox(ctx, cx, cy, 46, 22, 30, shade(P, 0.18), P, shade(P, -0.22), 2);
      for (const [h0, h1] of [[3, 14], [17, 28]]) {
        drawFaceQuad(ctx, cx, cy, 46, 22, 2, -0.9, 0.9, h0, h1, "#2a1a10");
        for (let i = 0; i < 8; i++) {
          const u = -0.84 + i * 0.22;
          drawFaceQuad(ctx, cx, cy, 46, 22, 2, u, u + 0.12, h0 + 0.8, h1 - 0.8, i % 2 ? "#111827" : "#1f2937");
          drawFaceQuad(ctx, cx, cy, 46, 22, 2, u + 0.03, u + 0.09, h0 + 3.5, h0 + 6.5, i % 2 ? A : "#f8fafc");
        }
      }
      drawFaceQuad(ctx, cx, cy, 46, 22, 2, -0.92, 0.92, 14.5, 16.5, shade(P, -0.3));
      // Sampler on top
      isoBeveledBox(ctx, cx, cy - 30, 30, 16, 4, "#1f2937", "#111827", "#0b1120", 1);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        ctx.fillStyle = A;
        ctx.fillRect(cx - 11 + c * 6, cy - 36 + r * 3.2 - c * 0.0, 4, 2.2);
      }
      break;
    }
    case "monitor-speakers": {
      for (const s of [-1, 1]) {
        const x = cx + s * 15;
        contactShadow(ctx, x, cy + 3, 11, 6, 0.38);
        isoCylinder(ctx, x, cy, 7, 3.6, 2.5, "#334155", "#1e293b");
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x, cy - 2); ctx.lineTo(x, cy - 28); ctx.stroke();
        isoBeveledBox(ctx, x, cy - 28, 17, 12, 24, shade(P, 0.16), P, shade(P, -0.22), 1.6);
        drawFaceQuad(ctx, x, cy - 28, 17, 12, 2, -0.8, 0.8, 2, 22, "#0f172a");
        ellipse(ctx, x, cy - 28 - 8, 4.6, 5.2); ctx.fillStyle = A; ctx.fill();
        ellipse(ctx, x, cy - 28 - 18, 2.2, 2.4); ctx.fillStyle = "#cbd5e1"; ctx.fill();
      }
      break;
    }
    case "mic-stand-studio": {
      contactShadow(ctx, cx, cy + 2, 14, 7, 0.36);
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx - 12, cy + 3); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx + 12, cy + 3); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx + 2, cy - 7); ctx.stroke();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx, cy - 2); ctx.lineTo(cx, cy - 58); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - 56); ctx.lineTo(cx + 18, cy - 62); ctx.stroke();
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx + 19, cy - 60, 5.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.fillRect(cx + 16.5, cy - 64, 5, 10);
      ctx.beginPath(); ctx.arc(cx + 19, cy - 65, 4, 0, Math.PI * 2); ctx.fillStyle = A; ctx.fill();
      ctx.strokeStyle = "rgba(15,23,42,0.5)"; ctx.stroke();
      break;
    }
    case "cables-wires": {
      for (let i = 0; i < 4; i++) {
        ellipse(ctx, cx - 4, cy - i * 1.6, 20 - i * 3.2, 10 - i * 1.6);
        ctx.strokeStyle = [P, A, "#111827", "#e2e8f0"][i];
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 2);
      ctx.bezierCurveTo(cx + 26, cy + 10, cx + 30, cy - 8, cx + 16, cy - 12);
      ctx.bezierCurveTo(cx + 6, cy - 15, cx + 2, cy - 6, cx + 10, cy - 4);
      ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(cx + 8, cy - 6, 5, 3);
      break;
    }
    case "oscilloscope-monitor": {
      contactShadow(ctx, cx, cy + 3, 24, 12, 0.42);
      isoBeveledBox(ctx, cx, cy, 32, 20, 16, "#9c6b3f", "#7c4a26", "#5b351b", 1.6);
      isoBeveledBox(ctx, cx, cy - 16, 40, 22, 30, shade(P, 0.18), P, shade(P, -0.22), 2);
      drawFaceQuad(ctx, cx, cy - 16, 40, 22, 2, -0.86, 0.56, 4, 26, "#052e16", "rgba(255,255,255,0.1)");
      ctx.save();
      ctx.strokeStyle = A;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = A;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const px = cx - 17 + t * 26;
        const py = cy - 16 - 15 + Math.sin(t * Math.PI * 4) * 5 + t * 6;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, cx + 15, cy - 16 - 22 + i * 7 + 3, 2.2, 2.4);
        ctx.fillStyle = "#cbd5e1"; ctx.fill();
      }
      break;
    }
    case "lamp-studio-desk": {
      contactShadow(ctx, cx, cy + 3, 14, 7, 0.36);
      isoCylinder(ctx, cx, cy, 10, 5.2, 3.5, shade(P, 0.1), shade(P, -0.2));
      ctx.strokeStyle = P;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx, cy - 3); ctx.lineTo(cx, cy - 54); ctx.lineTo(cx + 12, cy - 50); ctx.stroke();
      glow(ctx, cx + 14, cy - 40, 26, A, 0.4);
      ctx.fillStyle = shade(P, 0.12);
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy - 50); ctx.lineTo(cx + 18, cy - 47); ctx.lineTo(cx + 22, cy - 38); ctx.lineTo(cx + 6, cy - 41);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.ellipse(cx + 14, cy - 39.5, 7, 2.6, 0.15, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "cd-stack-blank": {
      contactShadow(ctx, cx, cy + 2, 14, 7, 0.34);
      for (let i = 0; i < 9; i++) {
        const y = cy - i * 1.9;
        isoCylinder(ctx, cx + (i % 3) * 0.4 - 0.4, y, 13, 6.6, 1.6, i % 2 ? P : shade(P, 0.12), i % 3 === 0 ? A : i % 3 === 1 ? "#67e8f9" : "#f9a8d4");
      }
      ellipse(ctx, cx, cy - 9 * 1.9 - 1.4, 4, 2);
      ctx.fillStyle = "#f8fafc"; ctx.fill();
      break;
    }
  }
}

function drawFurnitureCore(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  cx: number,
  cy: number,
  rotation: number,
  time: number,
  beatPulse: number,
  customColor?: string
) {
  if (customColor) item = { ...item, primaryColor: customColor };
  const P = item.primaryColor;
  const A = item.accentColor;
  const face = faceFromRotation(rotation);
  const frontVisible = facesViewer(face);

  if (STUDIO_ESSENTIAL_2D.has(item.id)) {
    drawStudioEssential2D(ctx, item, cx, cy);
    return;
  }

  switch (item.category) {
    case "rug": {
      // Soft woven/tufted rug with grounded edge, contrasting border, and subtle textile lines
      diamond(ctx, cx, cy + 2, TILE_W * 1.18, TILE_H * 1.18);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fill();
      diamond(ctx, cx, cy + 1, TILE_W * 1.15, TILE_H * 1.15);
      ctx.fillStyle = shade(P, -0.04);
      ctx.fill();
      ctx.strokeStyle = shade(A, -0.08);
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Inner woven border & medallion
      diamond(ctx, cx, cy + 1, TILE_W * 0.96, TILE_H * 0.96);
      ctx.strokeStyle = shade(P, 0.16);
      ctx.lineWidth = 1.0;
      ctx.stroke();
      diamond(ctx, cx, cy + 1, TILE_W * 0.72, TILE_H * 0.72);
      ctx.fillStyle = shade(P, 0.1);
      ctx.fill();
      diamond(ctx, cx, cy + 1, TILE_W * 0.36, TILE_H * 0.36);
      ctx.fillStyle = shade(A, -0.12);
      ctx.fill();
      // Subtle woven tuft texture lines
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 0.7;
      for (const o of [-8, -2, 4, 10]) {
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy + o - 4);
        ctx.lineTo(cx + 18, cy + o + 5);
        ctx.stroke();
      }
      break;
    }

    case "desk-pc": {
      // Moveable & rotatable Studio PC workstation desk
      const flip = rotation === 1 || rotation === 3;
      const facingBack = rotation === 2 || rotation === 3;
      contactShadow(ctx, cx, cy + 4, 34, 17, 0.48);

      // Sturdy matte-steel A-frame legs
      for (const sx of [-16, 16]) {
        ctx.strokeStyle = "#2b3342";
        ctx.lineWidth = 3.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx + sx - 4, cy + 4);
        ctx.lineTo(cx + sx, cy - 18);
        ctx.lineTo(cx + sx + 4, cy + 1);
        ctx.stroke();
      }
      // Desktop workstation tower tucked under one side
      const towerDx = flip ? -14 : 14;
      isoBeveledBox(ctx, cx + towerDx, cy + 1, 11, 14, 17, "#2d3545", "#171c26", "#10141c", 1.1);
      ctx.fillStyle = A;
      ctx.fillRect(cx + towerDx - 2, cy - 11, 2.4, 1.4);

      // Solid beveled walnut tabletop
      const deskW = flip ? 46 : 56;
      const deskD = flip ? 34 : 30;
      isoBeveledBox(ctx, cx, cy - 18, deskW, deskD, 5.5, P, shade(P, -0.28), shade(P, -0.42), 1.8);

      // Flanking mini studio monitors
      for (const dx of [-17, 13]) {
        isoBeveledBox(ctx, cx + dx, cy - 23.5, 8.5, 6, 10.5, "#2a3242", "#141923", "#1c2230", 0.8);
      }

      // Widescreen DAW monitor
      const monX = flip ? 3 : -3;
      isoBeveledBox(ctx, cx + monX, cy - 23.5, 9, 5.5, 2, "#8a96a8", "#556072", "#434c5c", 0.6);
      ctx.strokeStyle = "#7a8699";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + monX, cy - 25);
      ctx.lineTo(cx + monX, cy - 30);
      ctx.stroke();
      isoBeveledBox(ctx, cx + monX, cy - 29, 24, 5.5, 16.5, "#283040", "#111620", "#1a202e", 1.1);
      if (!facingBack) {
        drawFaceQuad(ctx, cx + monX, cy - 29, 24, 5.5, 0, -0.84, 0.84, 2.2, 14.5, "#0c192c");
        for (let i = 0; i < 6; i++) {
          const bh = 2 + Math.abs(Math.sin(time * 4 + i * 0.9)) * 6.2;
          ctx.fillStyle = i % 2 === 0 ? A : "#e5b869";
          const wp = facePoint(cx + monX, cy - 29, 24, 5.5, 0, -0.66 + i * 0.25, 3.5);
          ctx.fillRect(wp.x, wp.y - bh, 2.0, bh);
        }
        glow(ctx, cx + monX, cy - 37, 20, A, 0.2);
      }

      // Studio MIDI keyboard controller
      const kbX = flip ? -5 : 5;
      isoBeveledBox(ctx, cx + kbX, cy - 23, 19, 10, 2.6, "#262e3d", "#141923", "#1b212e", 0.8);
      diamond(ctx, cx + kbX, cy - 25.6, 15.5, 6.8);
      ctx.fillStyle = "#eceef2";
      ctx.fill();

      // Crisp floating Studio PC tag
      ctx.save();
      ctx.font = "700 9.5px -apple-system, Segoe UI, Roboto, sans-serif";
      const txt = "Studio PC";
      const tw = ctx.measureText(txt).width;
      rr(ctx, cx - tw / 2 - 6, cy - 64, tw + 12, 16, 8);
      ctx.fillStyle = "rgba(14,165,233,0.92)";
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, cx, cy - 56);
      ctx.restore();
      break;
    }

    case "divider": {
      const isFull = item.id === "divider-full";
      const wallH = isFull ? 78 : 28; // full near-wall height vs waist/chest height (~45% of char)
      const hw = TILE_W * 0.46;
      const hh = TILE_H * 0.46;
      const alongNE = rotation % 2 === 0;
      const x0 = alongNE ? cx - hw : cx - hw;
      const y0 = alongNE ? cy + hh * 0.04 : cy - hh * 0.04;
      const ax0 = alongNE ? cx - hw * 0.96 : cx - hw * 0.96;
      const ay0 = alongNE ? cy + hh * 0.96 - hh : cy - hh * 0.96 + hh;
      void x0; void y0; void ax0; void ay0;

      // Exact isometric endpoints aligned cleanly with tile axes
      const p0 = alongNE ? { x: cx - hw, y: cy + hh * 0.0 } : { x: cx, y: cy - hh };
      const p1 = alongNE ? { x: cx, y: cy - hh } : { x: cx + hw, y: cy };
      // Center the divider across the middle of the tile
      const shiftX = alongNE ? hw * 0.5 : -hw * 0.5;
      const shiftY = alongNE ? hh * 0.5 : hh * 0.5;
      const a0 = { x: p0.x + shiftX, y: p0.y + shiftY };
      const a1 = { x: p1.x + shiftX, y: p1.y + shiftY };
      const thickX = alongNE ? 4.5 : -4.5;
      const thickY = 2.25;

      contactShadow(ctx, cx, cy + 3, 28, 13, 0.42);

      // Front visible architectural face
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.lineTo(a1.x, a1.y - wallH);
      ctx.lineTo(a0.x, a0.y - wallH);
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, a0.y - wallH, a0.y, [
        [0, shade(P, 0.16)],
        [0.65, P],
        [1, shade(P, -0.24)]
      ]);
      ctx.fill();
      ctx.strokeStyle = shade(P, -0.35);
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Side thickness edge
      const se = alongNE ? a1 : a0;
      ctx.beginPath();
      ctx.moveTo(se.x, se.y);
      ctx.lineTo(se.x + thickX, se.y + thickY);
      ctx.lineTo(se.x + thickX, se.y + thickY - wallH);
      ctx.lineTo(se.x, se.y - wallH);
      ctx.closePath();
      ctx.fillStyle = shade(P, -0.32);
      ctx.fill();

      // Top brushed-metal / wood coping cap
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y - wallH);
      ctx.lineTo(a1.x, a1.y - wallH);
      ctx.lineTo(a1.x + thickX, a1.y + thickY - wallH);
      ctx.lineTo(a0.x + thickX, a0.y + thickY - wallH);
      ctx.closePath();
      ctx.fillStyle = shade(A, 0.12);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Base architectural plinth kickplate
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.lineTo(a1.x, a1.y - 5.5);
      ctx.lineTo(a0.x, a0.y - 5.5);
      ctx.closePath();
      ctx.fillStyle = "#181f2c";
      ctx.fill();

      // Vertical architectural wood slats or frosted glass panel inset
      const lerpP = (u: number) => ({ x: a0.x + (a1.x - a0.x) * u, y: a0.y + (a1.y - a0.y) * u });
      if (!isFull) {
        // Half-height divider: lower wood slats + upper frosted glass inset
        for (let i = 1; i <= 5; i++) {
          const sp = lerpP(i / 6);
          ctx.strokeStyle = "rgba(0,0,0,0.28)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - 6);
          ctx.lineTo(sp.x, sp.y - 16);
          ctx.stroke();
        }
        const g0 = lerpP(0.08);
        const g1 = lerpP(0.92);
        ctx.beginPath();
        ctx.moveTo(g0.x, g0.y - 17);
        ctx.lineTo(g1.x, g1.y - 17);
        ctx.lineTo(g1.x, g1.y - (wallH - 3));
        ctx.lineTo(g0.x, g0.y - (wallH - 3));
        ctx.closePath();
        ctx.fillStyle = "rgba(203,230,248,0.28)";
        ctx.fill();
        ctx.strokeStyle = alpha(A, 0.55);
        ctx.lineWidth = 0.85;
        ctx.stroke();
      } else {
        // Full-height divider: crisp recessed acoustic timber slats + mid transom
        for (let i = 1; i <= 6; i++) {
          const sp = lerpP(i / 7);
          ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.34)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - 6);
          ctx.lineTo(sp.x, sp.y - (wallH - 5));
          ctx.stroke();
        }
        const m0 = lerpP(0.04);
        const m1 = lerpP(0.96);
        ctx.strokeStyle = alpha(A, 0.48);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m0.x, m0.y - wallH * 0.52);
        ctx.lineTo(m1.x, m1.y - wallH * 0.52);
        ctx.stroke();
      }
      break;
    }

    case "chair":
    case "couch": {
      const style = item.category === "chair" ? "chair" : item.id === "couch-booth" ? "booth" : "couch";
      const sofaIds = new Set(["couch-retro", "couch-booth", "sofa-modern"]);
      const isSofa = sofaIds.has(item.id);
      const part = seatPartOverride ?? "all";
      if (isSofa) {
        drawThemedSofa(ctx, cx, cy, faceFromRotation(rotation), item, part);
      } else {
        drawOrientedSeat(
          ctx,
          cx,
          cy,
          faceFromRotation(rotation),
          style,
          {
            base: shade(P, -0.3),
            cushion: item.id === "couch-retro-velvet" ? shade(P, 0.04) : P,
            back: shade(P, 0.08),
            accent: A
          },
          part
        );
        if (item.id === "couch-retro-velvet" && part !== "base") {
          drawRetroVelvetCouchTrim(ctx, cx, cy, faceFromRotation(rotation), P, A);
        }
      }
      break;
    }

    case "stool": {
      drawThemedStool(ctx, cx, cy, item, beatPulse);
      break;
    }

    case "side-table": {
      drawThemedSideTable(ctx, cx, cy, item);
      break;
    }

    case "coffee-table": {
      drawThemedCoffeeTable(ctx, cx, cy, faceFromRotation(rotation), item);
      break;
    }

    case "speaker": {
      contactShadow(ctx, cx, cy + 3, 22, 11, 0.44);
      const thump = 1 + beatPulse * 0.16;
      if (item.id === "speaker-mid") {
        // Sculptural Globe Pod Speaker on turned tapered pedestal stand
        isoCylinder(ctx, cx, cy, 11, 5.8, 4.5, "#5b677b", "#2a3342");
        ctx.strokeStyle = shade(P, -0.25);
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 4.5);
        ctx.lineTo(cx, cy - 27);
        ctx.stroke();
        // Solid spherical acoustic pod with soft 3D directional lighting
        const g = ctx.createRadialGradient(cx - 5, cy - 42, 2, cx, cy - 36, 17);
        g.addColorStop(0, shade(P, 0.34));
        g.addColorStop(0.62, P);
        g.addColorStop(1, shade(P, -0.38));
        ctx.beginPath();
        ctx.arc(cx, cy - 36, 15.5, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.28)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        // Recessed driver cone
        const gd = faceVec(face, 0.16);
        if (frontVisible) {
          ellipse(ctx, cx + gd.x, cy - 36 + gd.y * 0.6, 6.4 * thump, 7.6 * thump);
          ctx.fillStyle = "#111620";
          ctx.fill();
          ctx.strokeStyle = "#8a96a8";
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ellipse(ctx, cx + gd.x * 1.15, cy - 36 + gd.y * 0.68, 2.6 * thump, 3.1 * thump);
          ctx.fillStyle = shade(A, -0.1);
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(15,23,42,0.5)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx - gd.x * 0.6, cy - 36 - gd.y * 0.4, 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (item.id === "speaker-rack") {
        // Solid beveled Studio Turntable & Amp Rack
        isoBeveledBox(ctx, cx, cy, 36, 22, 46, "#3a4456", P, shade(P, -0.22), 2.0);
        if (frontVisible) {
          drawFaceQuad(ctx, cx, cy, 36, 22, face, -0.82, 0.82, 5, 41, "#121722", "rgba(255,255,255,0.08)");
          for (let r = 0; r < 3; r++) {
            const hgt = 10 + r * 11;
            drawFaceQuad(ctx, cx, cy, 36, 22, face, -0.74, 0.74, hgt, hgt + 6, "#222a38", "rgba(255,255,255,0.08)");
            drawFaceQuad(ctx, cx, cy, 36, 22, face, 0.1, 0.55, hgt + 2, hgt + 4.2, r === 2 ? A : "#e5b869");
            drawFaceQuad(ctx, cx, cy, 36, 22, face, -0.62, -0.28, hgt + 2, hgt + 3.8, "#34d399");
          }
        } else {
          drawFaceQuad(ctx, cx, cy, 36, 22, 0, -0.6, 0.6, 8, 38, "rgba(15,23,42,0.28)");
          drawFaceQuad(ctx, cx, cy, 36, 22, 1, -0.6, 0.6, 8, 38, "rgba(15,23,42,0.28)");
        }
        // Solid vinyl turntable platter on top
        ellipse(ctx, cx, cy - 46.5, 11.5, 6.0);
        ctx.fillStyle = "#525e73";
        ctx.fill();
        ellipse(ctx, cx, cy - 47, 10, 5.2);
        ctx.fillStyle = "#0f141e";
        ctx.fill();
        ellipse(ctx, cx, cy - 47, 3.2, 1.7);
        ctx.fillStyle = "#e5b869";
        ctx.fill();
      } else {
        // Beveled Studio Monitor on Stand (retro) or Active Sub Tower (modern)
        const h = item.style === "retro" ? 38 : 46;
        if (item.style === "retro") {
          isoCylinder(ctx, cx, cy, 11, 5.8, 4.5, "#424d61", "#1d2432");
          isoCylinder(ctx, cx, cy - 4.5, 3.6, 2.0, 12, "#556175", "#2b3444");
          isoBeveledBox(ctx, cx, cy - 16, 30, 18, 26, shade(P, 0.14), P, shade(P, -0.22), 1.8);
        } else {
          isoBeveledBox(ctx, cx, cy, 32, 20, h, shade(P, 0.12), P, shade(P, -0.24), 2.0);
        }
        const wy1 = item.style === "retro" ? -26 : -15;
        const wy2 = item.style === "retro" ? -37 : -33;
        const bw = item.style === "retro" ? 30 : 32;
        const bh = item.style === "retro" ? 18 : 20;
        const baseLift = item.style === "retro" ? 16 : 0;
        if (frontVisible) {
          drawFaceQuad(ctx, cx, cy - baseLift, bw, bh, face, -0.78, 0.78, 3, (item.style === "retro" ? 23 : h - 4), "#0d1119");
          drawCone(ctx, cx, cy - baseLift, bw, bh, face, 0, -wy1 - baseLift, 5.8 * thump, "#8a96a8", "#262e3d");
          drawCone(ctx, cx, cy - baseLift, bw, bh, face, 0, -wy2 - baseLift, 4.0 * thump, "#a8b4c7", "#364154");
        } else {
          drawFaceQuad(ctx, cx, cy - baseLift, bw, bh, 0, -0.3, 0.3, 6, 12, "#0f172a");
        }
      }
      break;
    }

    case "full-fridge": {
      contactShadow(ctx, cx, cy + 3, 24, 12, 0.44);
      // Grounded dark appliance feet
      isoBeveledBox(ctx, cx, cy, 30, 18, 3, "#1f2633", "#0e121b", "#0a0d14", 0.6);
      // Rounded-bevel opaque enamel / brushed-stainless fridge body
      isoBeveledBox(ctx, cx, cy - 2.5, 32, 20, 50, shade(P, 0.16), P, shade(P, -0.2), 2.6);
      if (frontVisible) {
        // Crisp beveled freezer/fridge door reveal seam
        const l = facePoint(cx, cy - 2.5, 32, 20, face, -0.94, 34);
        const rgt = facePoint(cx, cy - 2.5, 32, 20, face, 0.94, 34);
        ctx.strokeStyle = "rgba(15,23,42,0.52)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(rgt.x, rgt.y);
        ctx.stroke();
        // Recessed chrome handles
        drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, face, 0.46, 0.62, 37, 46, "#d4dce8", "rgba(15,23,42,0.35)");
        drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, face, 0.46, 0.62, 11, 30, "#d4dce8", "rgba(15,23,42,0.35)");
        if (item.style === "modern") {
          // Solid recessed water/ice dispenser alcove
          drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, face, -0.62, -0.26, 17, 29, "#141a26", "rgba(255,255,255,0.18)");
          drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, face, -0.56, -0.32, 26, 28, A);
        }
      } else {
        drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, 0, -0.7, 0.7, 6, 44, "rgba(15,23,42,0.18)");
        drawFaceQuad(ctx, cx, cy - 2.5, 32, 20, 1, -0.5, 0.5, 6, 16, "rgba(15,23,42,0.28)");
      }
      break;
    }

    case "mini-fridge": {
      contactShadow(ctx, cx, cy + 3, 20, 10, 0.4);
      isoBeveledBox(ctx, cx, cy, 24, 15, 2.5, "#1f2633", "#0e121b", "#0a0d14", 0.5);
      isoBeveledBox(ctx, cx, cy - 2, 26, 16, 25, shade(P, 0.16), P, shade(P, -0.2), 2.2);
      if (frontVisible) {
        if (item.style === "modern") {
          // Solid dark-tinted beverage cooler door panel with internal shelf strips (100% opaque!)
          drawFaceQuad(ctx, cx, cy - 2, 26, 16, face, -0.62, 0.48, 4, 21, "#182334", "#94a3b8");
          drawFaceQuad(ctx, cx, cy - 2, 26, 16, face, -0.52, 0.38, 11.5, 13, "#475569");
          drawFaceQuad(ctx, cx, cy - 2, 26, 16, face, -0.52, 0.38, 17, 18.5, "#475569");
          drawFaceQuad(ctx, cx, cy - 2, 26, 16, face, 0.56, 0.68, 7, 18, "#d4dce8");
        } else {
          drawFaceQuad(ctx, cx, cy - 2, 26, 16, face, 0.46, 0.62, 6, 19, "#d4dce8", "rgba(15,23,42,0.35)");
        }
      } else {
        drawFaceQuad(ctx, cx, cy - 2, 26, 16, 1, -0.5, 0.5, 5, 12, "rgba(15,23,42,0.28)");
      }
      break;
    }

    case "poster": {
      contactShadow(ctx, cx, cy + 3, 18, 9, 0.36);
      // Solid walnut / charcoal display plinth + beveled framed artwork
      isoBeveledBox(ctx, cx, cy, 24, 11, 4.5, "#4a3828", "#2d2218", "#211911", 1.0);
      isoBeveledBox(ctx, cx, cy - 4, 28, 6.5, 36, shade(A, -0.1), P, shade(P, -0.24), 1.4);
      if (item.id === "poster-retro") {
        // Framed Retro Vinyl Soundwave Print (not an award plaque)
        ctx.fillStyle = "#141923";
        ctx.fillRect(cx - 10, cy - 36, 20, 28);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(cx - 10, cy - 36, 20, 28);
        for (let b = 0; b < 5; b++) {
          const bh = 6 + ((b * 5) % 13);
          ctx.fillStyle = b % 2 === 0 ? A : "#38bdf8";
          ctx.fillRect(cx - 7.5 + b * 3.2, cy - 15 - bh, 2.1, bh);
        }
      } else {
        ctx.fillStyle = "#f4efe6";
        ctx.fillRect(cx - 9.5, cy - 35, 19, 25);
        ctx.fillStyle = A;
        ctx.fillRect(cx - 7.5, cy - 33, 15, 21);
        ctx.fillStyle = P;
        ctx.beginPath();
        ctx.arc(cx, cy - 23, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "lamp": {
      contactShadow(ctx, cx, cy + 3, 18, 9, 0.36);
      if (item.id === "lamp-cube") {
        // Solid alabaster / frosted architectural cylinder lantern on stone plinth
        isoCylinder(ctx, cx, cy, 10.5, 5.5, 5.5, "#596475", "#2d3544");
        glow(ctx, cx, cy - 18, 36, P, 0.4 + 0.06 * Math.sin(time * 2.5));
        isoCylinder(ctx, cx, cy - 5.5, 10.2, 5.4, 19, "#ffffff", shade(P, 0.08), "rgba(255,255,255,0.55)");
      } else if (item.id === "lamp-mid") {
        // Curved brushed-brass arch floor lamp on round marble base
        isoCylinder(ctx, cx, cy, 10, 5.2, 5.5, "#e6e0d5", "#bfb7aa");
        ctx.strokeStyle = P;
        ctx.lineWidth = 3.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 3, cy - 5.5);
        ctx.quadraticCurveTo(cx - 9, cy - 48, cx + 10, cy - 46);
        ctx.stroke();
        glow(ctx, cx + 10, cy - 40, 30, A, 0.38);
        // Solid brushed-brass dome shade
        ctx.fillStyle = P;
        ctx.beginPath();
        ctx.arc(cx + 10, cy - 44, 7.2, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ellipse(ctx, cx + 10, cy - 44, 7.2, 3.0);
        ctx.fillStyle = "#fff5db";
        ctx.fill();
      } else {
        // Tall studio uplight torchere with turned metal base & solid woven shade
        isoCylinder(ctx, cx, cy, 9.5, 5.0, 5, "#6b778a", "#384152");
        ctx.strokeStyle = P;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy - 50);
        ctx.stroke();
        glow(ctx, cx, cy - 55, 36, A, 0.38 + beatPulse * 0.1);
        isoCylinder(ctx, cx, cy - 46, 9.0, 4.6, 12, "#fff7e2", "#e8dec8", "rgba(255,255,255,0.45)");
      }
      break;
    }

    case "plant": {
      const isChibiPlant = item.id.startsWith("plant-") && !["plant-retro", "plant-mid", "plant-modern"].includes(item.id);
      if (isChibiPlant) {
        ctx.save();
        ctx.translate(cx, cy + 6);
        ctx.scale(0.76, 0.76);
        ctx.translate(-cx, -cy);
        contactShadow(ctx, cx, cy + 3, 19, 9.5, 0.36);
        const INK_COL = "#3e2a1e";
        const potCol = P;
        const potShade = shade(P, -0.14);
        const isBulb = item.id === "plant-monstera-pot" || item.id === "plant-trailing-ivy" || item.id === "plant-string-pearls" || item.id === "plant-daisy-planter";

        // Chibi pot with bold dark-brown outline
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.strokeStyle = INK_COL;
        ctx.lineWidth = 2.1;

        if (isBulb) {
          // Footed rounded ceramic pot
          ctx.fillStyle = potShade;
          for (const fx of [-8, 8]) {
            ctx.beginPath();
            ctx.arc(cx + fx, cy + 0.5, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = potCol;
          ctx.beginPath();
          ctx.ellipse(cx, cy - 8, 14.5, 10.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Rim
          ctx.fillStyle = shade(potCol, 0.08);
          ctx.beginPath();
          ctx.ellipse(cx, cy - 16, 12.6, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Tapered terracotta / glazed pot with lip
          ctx.fillStyle = potCol;
          ctx.beginPath();
          ctx.moveTo(cx - 12.5, cy - 15);
          ctx.lineTo(cx + 12.5, cy - 15);
          ctx.lineTo(cx + 9.2, cy + 1);
          ctx.lineTo(cx - 9.2, cy + 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Pot lip
          ctx.fillStyle = shade(potCol, 0.08);
          ctx.beginPath();
          ctx.roundRect(cx - 14.2, cy - 19.5, 28.4, 5.8, 2.5);
          ctx.fill();
          ctx.stroke();
        }
        // Soil oval
        ctx.fillStyle = "#5a3b26";
        ctx.beginPath();
        ctx.ellipse(cx, cy - 16.5, 10.2, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();

        const baseY = cy - 17;
        const drawLeaf = (x: number, y: number, rx: number, ry: number, rot: number, col: string) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        };

        if (item.id === "plant-monstera-pot") {
          drawLeaf(cx - 12, baseY - 14, 10.5, 8.2, -0.45, "#569b48");
          drawLeaf(cx + 12, baseY - 16, 10.5, 8.2, 0.42, "#82c263");
          drawLeaf(cx, baseY - 22, 11.2, 8.8, 0.05, "#6cb35c");
          drawLeaf(cx + 8, baseY - 7, 7.2, 5.5, 0.3, "#4c9450");
        } else if (item.id === "plant-fiddle-fig") {
          ctx.strokeStyle = "#5c3b22";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(cx, baseY);
          ctx.lineTo(cx, baseY - 22);
          ctx.stroke();
          ctx.strokeStyle = INK_COL;
          ctx.lineWidth = 2.0;
          drawLeaf(cx - 12, baseY - 13, 8.5, 6.2, -0.5, "#377341");
          drawLeaf(cx + 12, baseY - 14, 8.5, 6.2, 0.5, "#4c9450");
          drawLeaf(cx - 8, baseY - 24, 9.2, 7.0, -0.28, "#569b48");
          drawLeaf(cx + 8, baseY - 24, 9.2, 7.0, 0.28, "#82c263");
          drawLeaf(cx, baseY - 29, 7.8, 5.8, 0, "#72b858");
        } else if (item.id === "plant-trailing-ivy") {
          for (const [lx, ly, r, col] of [
            [-11, -10, 6.5, "#569b48"], [11, -10, 6.5, "#6cb35c"], [0, -14, 7.5, "#82c263"],
            [-6, -18, 6.2, "#4c9450"], [7, -18, 6.2, "#72b858"],
            [-16, -2, 4.4, "#82c263"], [-19, 5, 3.6, "#569b48"],
            [16, -2, 4.4, "#82c263"], [19, 5, 3.6, "#569b48"]
          ] as [number, number, number, string][]) {
            drawLeaf(cx + lx, baseY + ly, r, r * 0.8, 0, col);
          }
        } else if (item.id === "plant-aloe-succulent") {
          for (const [dx, h, rot, col] of [
            [-9, 22, -0.45, "#5ea85a"], [-4, 28, -0.18, "#74b86a"], [2, 30, 0.08, "#88c977"], [8, 24, 0.38, "#5ea85a"]
          ] as [number, number, number, string][]) {
            ctx.save();
            ctx.translate(cx + dx, baseY);
            ctx.rotate(rot);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(-4, 0);
            ctx.lineTo(0, -h);
            ctx.lineTo(4, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          // Rosy succulent puff
          drawLeaf(cx + 8, baseY - 3, 6.2, 4.5, 0.1, "#e89a9e");
          drawLeaf(cx + 8, baseY - 5, 4.2, 3.2, -0.1, "#98d48c");
        } else if (item.id === "plant-string-pearls") {
          const beads: [number, number, number][] = [
            [-8, -6, 4.2], [-2, -9, 4.4], [5, -8, 4.2], [10, -5, 4.0], [0, -13, 4.2], [-6, -12, 3.8], [6, -12, 3.8],
            [-14, 0, 3.5], [-16, 6, 3.2], [-14, 12, 3.0],
            [14, 0, 3.5], [16, 6, 3.2], [13, 12, 3.0],
            [-4, 2, 3.3], [-5, 8, 3.0], [5, 3, 3.3], [6, 9, 3.0]
          ];
          for (const [bx, by, br] of beads) {
            ctx.fillStyle = (bx + by) % 2 === 0 ? "#83c95b" : "#62a844";
            ctx.beginPath();
            ctx.arc(cx + bx, baseY + by, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (item.id === "plant-tulips-pot") {
          for (const [dx, rot] of [[-7, -0.25], [7, 0.25], [0, 0]] as [number, number][]) {
            drawLeaf(cx + dx, baseY - 9, 3.5, 10.5, rot, "#6cb35c");
          }
          for (const [bx, by, col] of [[-10, -21, "#fb7185"], [0, -27, "#fde68a"], [10, -22, "#fda4af"]] as [number, number, string][]) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.ellipse(cx + bx, baseY + by, 5.6, 7.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (item.id === "plant-daisy-planter") {
          drawLeaf(cx - 8, baseY - 7, 4.2, 8.5, -0.45, "#569b48");
          drawLeaf(cx + 8, baseY - 7, 4.2, 8.5, 0.45, "#6cb35c");
          for (const [dx, dy] of [[-9, -20], [0, -26], [9, -20]] as [number, number][]) {
            for (let p = 0; p < 6; p++) {
              const pa = (p / 6) * Math.PI * 2;
              ctx.fillStyle = "#fffdf5";
              ctx.beginPath();
              ctx.arc(cx + dx + Math.cos(pa) * 4.5, baseY + dy + Math.sin(pa) * 4.5, 3.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.fillStyle = "#facc15";
            ctx.beginPath();
            ctx.arc(cx + dx, baseY + dy, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (item.id === "plant-coral-blossom") {
          drawLeaf(cx - 10, baseY - 8, 7.5, 5.2, -0.3, "#569b48");
          drawLeaf(cx + 10, baseY - 8, 7.5, 5.2, 0.3, "#6cb35c");
          for (const [bx, by, col] of [[-9, -18, "#fb7185"], [0, -24, "#fb923c"], [9, -18, "#fb7185"], [0, -14, "#fda4af"]] as [number, number, string][]) {
            for (let p = 0; p < 5; p++) {
              const pa = (p / 5) * Math.PI * 2;
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.arc(cx + bx + Math.cos(pa) * 4.0, baseY + by + Math.sin(pa) * 4.0, 3.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(cx + bx, baseY + by, 2.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
        ctx.restore();
        break;
      }
      contactShadow(ctx, cx, cy + 3, 19, 9.5, 0.4);
      // Curved fluted ceramic / terracotta cylindrical planter
      isoCylinder(ctx, cx, cy, 11.5, 6.2, 15, shade(A, 0.1), A, "rgba(255,255,255,0.18)");
      isoCylinder(ctx, cx, cy - 13.5, 12.2, 6.6, 2.4, shade(A, 0.18), shade(A, 0.04));
      ellipse(ctx, cx, cYOffset(cy, -15.6), 9.2, 4.6);
      ctx.fillStyle = "#2b2017";
      ctx.fill();
      const sway = Math.sin(time * 1.4 + cx * 0.05) * 1.3;
      const fronds: [number, number, number, number, number, string][] =
        item.id === "plant-modern"
          ? [
              [-9 + sway, -28, 8.8, 5.2, -0.35, P],
              [9 + sway, -26, 8.8, 5.2, 0.35, shade(P, -0.14)],
              [0 + sway, -43, 9.6, 6.2, 0.04, shade(P, 0.16)],
              [-6 + sway, -36, 8.2, 5.0, -0.22, shade(P, -0.08)],
              [7 + sway, -38, 8.2, 5.0, 0.24, P]
            ]
          : [
              [-11 + sway, -23, 9.2, 5.0, -0.45, shade(P, -0.14)],
              [11 + sway, -23, 9.2, 5.0, 0.45, P],
              [0 + sway, -32, 10.2, 6.2, 0.04, shade(P, 0.18)],
              [-7 + sway, -34, 8.2, 4.8, -0.25, P],
              [7 + sway, -33, 8.2, 4.8, 0.25, shade(P, 0.08)]
            ];
      if (item.id === "plant-modern") {
        ctx.strokeStyle = "#5c3d22";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 15);
        ctx.lineTo(cx + sway * 0.6, cy - 38);
        ctx.stroke();
      }
      for (const [dx, dy, rx, ry, rot, col] of fronds) {
        ctx.save();
        ctx.translate(cx + dx, cy + dy);
        ctx.rotate(rot);
        const lg = ctx.createLinearGradient(-rx, -ry, rx, ry);
        lg.addColorStop(0, shade(col, 0.22));
        lg.addColorStop(1, shade(col, -0.2));
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(210,245,215,0.22)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.7, 0);
        ctx.lineTo(rx * 0.7, 0);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
  }
}

function cYOffset(cy: number, d: number) { return cy + d; }


/** Draw a registered illustrated furniture sprite (2D fallback). Returns false if not available. */
preloadFurnitureSprites();

function drawSpriteFurniture(
  ctx: CanvasRenderingContext2D,
  itemId: string,
  rotation: number,
  cx: number,
  cy: number,
  customColor: string | undefined,
  ghost: boolean
): boolean {
  if (!isSpriteFurniture(itemId)) return false;
  const entry = getFurnitureSprite(itemId, rotation);
  if (!entry) return false;
  const img = getSpriteImageSource(entry.spriteKey, customColor);
  const size = getLoadedSpriteSize(entry.spriteKey);
  if (!img || !size) return false;
  const pxPerUnit = 32 * Math.SQRT2;
  const baseH = entry.heightWorld * pxPerUnit;
  const padPx = Math.max(14, Math.round(size.height * SPRITE_SHADOW_PAD_FRAC));
  const h = baseH * ((size.height + padPx) / size.height);
  const w = baseH * (size.width / size.height) * entry.widthScale;
  const anchorBelow = entry.anchorBelow;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const topY = cy + anchorBelow * pxPerUnit + entry.yOffset * pxPerUnit - baseH;
  if (entry.flipX) {
    ctx.translate(cx, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, topY, w, h);
  } else {
    ctx.drawImage(img, cx - w / 2, topY, w, h);
  }
  ctx.restore();
  return true;
}

function drawFurniture(
  ctx: CanvasRenderingContext2D,
  f: { itemId: string; x: number; y: number; rotation: number; customColor?: string },
  opts: RenderOptions,
  ghost?: { valid: boolean }
) {
  const item = FURNITURE_BY_ID.get(f.itemId);
  if (!item) return;
  const cOff = getFurnitureCenterOffset(f.itemId, f.rotation);
  const c = gridToWorld(f.x + cOff.dx, f.y + cOff.dy);
  const fTiles = getFurnitureFootprintTiles(f.itemId, f.x, f.y, f.rotation);

  ctx.save();
  if (ghost) {
    ctx.globalAlpha = 1;
    for (const ft of fTiles) {
      const tc = gridToWorld(ft.x, ft.y);
      diamond(ctx, tc.x, tc.y, TILE_W - 4, TILE_H - 2);
      ctx.fillStyle = ghost.valid ? "rgba(125,166,120,0.38)" : "rgba(224,122,95,0.40)";
      ctx.fill();
      ctx.strokeStyle = ghost.valid ? "#4ade80" : "#e07a5f";
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  const isMovingSource =
    !!opts.movingFurnitureId && "instanceId" in f && (f as PlacedFurniture).instanceId === opts.movingFurnitureId;
  if (ghost) ctx.globalAlpha = 0.65;
  else if (isMovingSource) ctx.globalAlpha = 0.42;
  if (!drawSpriteFurniture(ctx, f.itemId, f.rotation, c.x, c.y, f.customColor, Boolean(ghost))) {
    drawFurnitureCore(ctx, item, c.x, c.y, f.rotation, opts.time, opts.audioPulse, f.customColor);
  }
  if (ghost || isMovingSource) ctx.globalAlpha = 1;

  if (
    opts.movingFurnitureId &&
    "instanceId" in f &&
    (f as PlacedFurniture).instanceId === opts.movingFurnitureId
  ) {
    // Dim the original piece while it is being moved so the ghost destination reads clearly.
    ctx.save();
    diamond(ctx, c.x, c.y, TILE_W - 2, TILE_H - 1);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.95)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  if (opts.selectedFurnitureId && "instanceId" in f && (f as PlacedFurniture).instanceId === opts.selectedFurnitureId) {
    for (const ft of fTiles) {
      const tc = gridToWorld(ft.x, ft.y);
      diamond(ctx, tc.x, tc.y, TILE_W - 2, TILE_H - 1);
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Render a crisp live isometric thumbnail of a FurnitureItem for the Online Catalog UI. */
export function drawFurnitureThumbnail(canvas: HTMLCanvasElement, item: FurnitureItem, customColor?: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 96;
  const h = canvas.clientHeight || 82;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Soft studio pedestal backdrop
  const bg = ctx.createRadialGradient(w / 2, h * 0.55, 6, w / 2, h * 0.55, w * 0.55);
  bg.addColorStop(0, "rgba(245,196,81,0.16)");
  bg.addColorStop(1, "rgba(46,28,20,0.03)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle floor diamond
  const cy = item.category === "rug" ? h * 0.56 : h * 0.76;
  diamond(ctx, w / 2, cy, 56, 28);
  ctx.fillStyle = "rgba(148,163,184,0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148,163,184,0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  const scale = item.category === "full-fridge" || item.category === "lamp" ? 0.92 : 1.0;
  ctx.translate(w / 2, cy);
  ctx.scale(scale, scale);
  drawFurnitureCore(ctx, item, 0, 0, 0, 1.2, 0.2, customColor);
  ctx.restore();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, ch: RenderCharacter, scale = 1) {
  drawChibiCharacter(ctx, ch, scale);
}

export function drawAvatarPreview(canvas: HTMLCanvasElement, avatar: AvatarConfig, facing: Direction8 = "S", isAtStudioPc = false) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 160;
  const h = canvas.clientHeight || 200;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const g = ctx.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.65);
  g.addColorStop(0, "rgba(56,189,248,0.22)");
  g.addColorStop(1, "rgba(15,23,42,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const previewScale = Math.min(w / 205, h / 285) * 0.96;
  ctx.save();
  ctx.translate(w / 2, h * 0.86);
  ctx.scale(previewScale, previewScale);
  drawIllustratedAura(ctx, avatar, facing, {
    action: "idle",
    moving: false,
    frame: 0,
    isAtStudioPc
  });
  ctx.restore();
}

// ---------- main render ----------
export function renderScene(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const { layout, camera, zoom } = opts;

  drawBackdrop(ctx, width, height, opts);

  const tileSet = new Set<string>(layout.tiles.map((t) => t.x + "," + t.y));
  const theme = getTheme(opts);
  const camScreen = gridToWorld(camera.x, camera.y);

  ctx.save();
  ctx.translate(width / 2, height / 2 + 12);
  ctx.scale(zoom, zoom);
  ctx.translate(-camScreen.x, -camScreen.y);

  const previewVenueId = opts.scene.type === "venue" ? opts.scene.venue.id : null;
  const isRooftopScene =
    theme.style === "vegas" ||
    theme.style === "amsterdam" ||
    theme.style === "cdmx" ||
    previewVenueId === "nyc-boroughs" ||
    previewVenueId === "tokyo-shibuya-sky" ||
    previewVenueId === "mexico-city-roma-plaza";
  const isBeachScene = theme.style === "ibiza" || theme.style === "rio" || theme.style === "miami";

  if (isBeachScene) drawBeachSurround(ctx, layout, theme, opts.time);

  // 1. Back walls — open-air rooftops get low parapets + glass railings and a compact penthouse
  //    exit; beaches are fully open with a boardwalk gate.
  if (isRooftopScene) {
    drawRooftopBackParapet(ctx, layout, tileSet, theme);
    drawRooftopPenthouse(ctx, layout, theme, !!opts.doorHover);
  } else if (isBeachScene) {
    drawBeachGate(ctx, layout, theme, !!opts.doorHover, opts.time);
  } else if (theme.style === "berlin") {
    drawDioramaWalls(ctx, opts, tileSet, theme);
    drawUndergroundDressing(ctx, layout, tileSet, theme, opts.time, opts.audioPulse);
    if (opts.doorHover) {
      const d = getDoorGeometry(layout);
      glow(ctx, d.cx, d.cy - 36, 58, "#fde68a", 0.5);
    }
  } else {
    drawDioramaWalls(ctx, opts, tileSet, theme);
    if (opts.doorHover) {
      const d = getDoorGeometry(layout);
      glow(ctx, d.cx, d.cy - 36, 58, "#fde68a", 0.5);
    }
  }

  // 2. Thick 3D floor slabs & richly patterned tiles
  drawTiles(ctx, opts, tileSet, theme);

  // 3. Floor decal furniture (rugs)
  for (const f of opts.furniture) {
    const item = FURNITURE_BY_ID.get(f.itemId);
    if (item?.isFloorDecal) drawFurniture(ctx, f, opts);
  }

  // 4. Proximity 1-2 unit chat ring around player
  const playerChar = opts.characters.find((c) => c.isPlayer);
  if (opts.showProximityCircle && playerChar) {
    const pc = gridToWorld(playerChar.x, playerChar.y);
    const rx = PROXIMITY_MAX_UNITS * TILE_W * 0.72;
    const ry = PROXIMITY_MAX_UNITS * TILE_H * 0.72;
    ellipse(ctx, pc.x, pc.y, rx, ry);
    ctx.fillStyle = "rgba(56,189,248,0.08)";
    ctx.fill();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "rgba(56,189,248,0.58)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4b. Visible Stage Queue Line & velvet rope stanchions
  if (layout.queueSpots && layout.queueSpots.length > 0 && opts.scene.type === "venue") {
    drawStageQueue(ctx, layout, opts);
  }

  // 4b-2. Back-left corner stage EXIT stairs (2D fallback) with exit-green trim
  if (layout.stageExitSpot && opts.scene.type === "venue") {
    const ex = layout.stageExitSpot;
    ctx.save();
    for (let i = 2; i >= 0; i--) {
      const sx = ex.x - 0.35 - i * 0.3;
      const zTop = STAGE_ELEV * ((3 - i) / 3) * 0.55;
      const a = gridToWorld(sx - 0.15, ex.y - 0.7);
      const b = gridToWorld(sx + 0.15, ex.y - 0.7);
      const c = gridToWorld(sx + 0.15, ex.y + 0.7);
      const d = gridToWorld(sx - 0.15, ex.y + 0.7);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - zTop);
      ctx.lineTo(b.x, b.y - zTop);
      ctx.lineTo(c.x, c.y - zTop);
      ctx.lineTo(d.x, d.y - zTop);
      ctx.closePath();
      ctx.fillStyle = "#343e50";
      ctx.fill();
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    const fs = layout.stageExitFloorSpot ?? { x: ex.x, y: ex.y + 1 };
    const fp = gridToWorld(fs.x, fs.y);
    ctx.font = "800 8px -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.fillStyle = "#6ee7b7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", fp.x, fp.y);
    ctx.restore();
  }

  // 4c. City-specific local signage, billboards & atmospheric architectural dressing
  if (opts.scene.type === "venue") {
    drawVenueSignageAndDressing(ctx, layout, opts.scene.venue, theme, opts.time, opts.audioPulse);
  }

  // 5. Tap-to-move target marker
  if (opts.targetMarker && opts.time - opts.targetMarker.t < 1.2) {
    const age = Math.max(0, opts.time - opts.targetMarker.t);
    const tc = gridToWorld(opts.targetMarker.x, opts.targetMarker.y);
    const a = 1 - age / 1.2;
    const r = 10 + age * 14;
    ellipse(ctx, tc.x, tc.y, r, r * 0.5);
    ctx.strokeStyle = "rgba(56,189,248," + a * 0.9 + ")";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 6. Depth-sorted solid objects (props, furniture, characters)
  type Drawable = { depth: number; draw: () => void };
  const drawables: Drawable[] = [];

  for (const p of layout.props) {
    if (p.kind === "lounge" && seatNeedsFrontBackrest(p.x, p.y, opts)) {
      drawables.push({
        depth: p.x + p.y + 0.36,
        draw: () => {
          const c = gridToWorld(p.x, p.y);
          drawLoungeBackrestOnly(ctx, p, opts, c.x, c.y);
        }
      });
    }
    drawables.push({
      depth: p.x + p.y + (p.kind === "stage" ? 0.4 : 0.1),
      draw: () => {
        if (opts.selectedVenuePropId && p.id === opts.selectedVenuePropId) {
          const sc = gridToWorld(p.x, p.y);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(sc.x, sc.y - TILE_H / 2 - 2);
          ctx.lineTo(sc.x + TILE_W / 2 + 2, sc.y);
          ctx.lineTo(sc.x, sc.y + TILE_H / 2 + 2);
          ctx.lineTo(sc.x - TILE_W / 2 - 2, sc.y);
          ctx.closePath();
          ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }
        if (p.kind === "stage") drawStage(ctx, p, opts);
        else if (p.kind === "speaker") {
          drawVenueSpeaker(ctx, p, opts);
        }
        else if (p.kind === "lounge") drawLounge(ctx, p, opts);
        else if (p.kind === "table") drawLoungeTable(ctx, p);
        else if (p.kind === "bar") drawBar(ctx, p, opts);
        else if (p.kind === "palm") drawPalm(ctx, p, opts);
        else if (p.kind === "lamp") drawVenueLamp(ctx, p, opts);
        else if (p.kind === "plant") drawVenuePlant(ctx, p);
        else if (p.kind === "desk-pc") drawDeskPc(ctx, p, opts);
      }
    });
  }

  for (const f of opts.furniture) {
    const item = FURNITURE_BY_ID.get(f.itemId);
    if (item?.isFloorDecal) continue;
    const isSeatFurn = item?.category === "chair" || item?.category === "couch" || item?.category === "stool";
    const splitSeat = isSeatFurn && seatNeedsFrontBackrest(f.x, f.y, opts);
    drawables.push({
      depth: f.x + f.y + 0.12,
      draw: () => {
        seatPartOverride = splitSeat ? "base" : null;
        drawFurniture(ctx, f, opts);
        seatPartOverride = null;
      }
    });
    if (splitSeat) {
      drawables.push({
        depth: f.x + f.y + 0.36,
        draw: () => {
          seatPartOverride = "backrest";
          drawFurniture(ctx, f, opts);
          seatPartOverride = null;
        }
      });
    }
  }

  if (opts.placementGhost) {
    const g = opts.placementGhost;
    drawables.push({
      depth: g.x + g.y + 0.18,
      draw: () => drawFurniture(ctx, g, opts, { valid: g.valid })
    });
  }

  if (opts.venueMoveGhost) {
    const vg = opts.venueMoveGhost;
    drawables.push({
      depth: vg.x + vg.y + 0.05,
      draw: () => {
        const gc = gridToWorld(vg.x, vg.y);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(gc.x, gc.y - TILE_H / 2);
        ctx.lineTo(gc.x + TILE_W / 2, gc.y);
        ctx.lineTo(gc.x, gc.y + TILE_H / 2);
        ctx.lineTo(gc.x - TILE_W / 2, gc.y);
        ctx.closePath();
        ctx.fillStyle = vg.valid ? "rgba(34, 197, 94, 0.3)" : "rgba(239, 68, 68, 0.32)";
        ctx.fill();
        ctx.strokeStyle = vg.valid ? "#4ade80" : "#f87171";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  for (const ch of opts.characters) {
    const onStage = !!layout.stageSpot && Math.hypot(ch.x - layout.stageSpot.x, ch.y - layout.stageSpot.y) < 0.72;
    drawables.push({
      depth: ch.x + ch.y + (onStage ? 0.45 : 0.25),
      draw: () => {
        if (onStage) {
          ctx.save();
          ctx.translate(0, -STAGE_ELEV);
          drawCharacter(ctx, ch, 1);
          ctx.restore();
        } else {
          drawCharacter(ctx, ch, 1);
        }
      }
    });
  }

  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();

  if (isBeachScene) {
    drawBeachFestivalRig(ctx, layout, theme, opts.time, opts.audioPulse);
    drawBeachLampsAndCabanas(ctx, theme, opts.time);
  }

  // Realistic waist-height architectural balustrades (~25px = ~40% of character height) along front edges
  if (theme.style === "bangkok" || theme.style === "vegas" || theme.style === "amsterdam") {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const curbH = 6;
    const railH = 19;
    const totalH = curbH + railH;
    const steelTop = theme.style === "amsterdam" ? "#5c4a3a" : "#3a4556";
    const steelHi = theme.style === "amsterdam" ? "#b09478" : "#94a3b8";
    const drawRailSegment = (x0: number, y0: number, x1: number, y1: number, curbShade: number) => {
      // Low solid stone curb
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - curbH);
      ctx.lineTo(x0, y0 - curbH);
      ctx.closePath();
      ctx.fillStyle = shade(theme.wallCap, curbShade);
      ctx.fill();
      ctx.strokeStyle = shade(theme.wallCap, curbShade + 0.24);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - curbH);
      ctx.lineTo(x1, y1 - curbH);
      ctx.stroke();

      // Subtle tempered-glass infill panel
      ctx.beginPath();
      ctx.moveTo(x0, y0 - curbH);
      ctx.lineTo(x1, y1 - curbH);
      ctx.lineTo(x1, y1 - totalH + 1.5);
      ctx.lineTo(x0, y0 - totalH + 1.5);
      ctx.closePath();
      ctx.fillStyle = "rgba(186,230,253,0.11)";
      ctx.fill();

      // Mid horizontal tension bar
      ctx.strokeStyle = alpha(steelTop, 0.85);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - curbH - railH * 0.48);
      ctx.lineTo(x1, y1 - curbH - railH * 0.48);
      ctx.stroke();

      // Evenly spaced slim vertical stanchions (start & midpoint per tile)
      ctx.strokeStyle = steelTop;
      ctx.lineWidth = 1.8;
      for (const u of [0, 0.5]) {
        const sx = x0 + (x1 - x0) * u;
        const sy = y0 + (y1 - y0) * u;
        ctx.beginPath();
        ctx.moveTo(sx, sy - curbH);
        ctx.lineTo(sx, sy - totalH);
        ctx.stroke();
      }

      // Solid brushed-metal top handrail + specular top edge
      ctx.strokeStyle = steelTop;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - totalH);
      ctx.lineTo(x1, y1 - totalH);
      ctx.stroke();
      ctx.strokeStyle = steelHi;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - totalH - 0.9);
      ctx.lineTo(x1, y1 - totalH - 0.9);
      ctx.stroke();
    };

    for (const t of layout.tiles) {
      const c = gridToWorld(t.x, t.y);
      if (!tileSet.has(t.x + "," + (t.y + 1))) {
        drawRailSegment(c.x - hw, c.y, c.x, c.y + hh, -0.06);
      }
      if (!tileSet.has((t.x + 1) + "," + t.y)) {
        drawRailSegment(c.x + hw, c.y, c.x, c.y + hh, -0.18);
      }
    }

    // Crisscrossed warm Edison string lights across the rooftop terrace
    const spans: [number, number, number, number][] = [
      [0, 2, 12, 2],
      [0, 2, 12, 10],
      [12, 2, 0, 10]
    ];
    for (const [ax, ay, bx, by] of spans) {
      const pA = gridToWorld(ax, ay);
      const pB = gridToWorld(bx, by);
      const mx = (pA.x + pB.x) / 2;
      const my = (pA.y + pB.y) / 2 - 72;
      ctx.strokeStyle = "rgba(46,28,20,0.72)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y - 96);
      ctx.quadraticCurveTo(mx, my, pB.x, pB.y - 96);
      ctx.stroke();
      for (let i = 1; i <= 9; i++) {
        const u = i / 10;
        const lx = (1 - u) * (1 - u) * pA.x + 2 * (1 - u) * u * mx + u * u * pB.x;
        const ly = (1 - u) * (1 - u) * (pA.y - 96) + 2 * (1 - u) * u * my + u * u * (pB.y - 96);
        glow(ctx, lx, ly + 2, 16, "#fde68a", 0.46);
        ctx.fillStyle = "#fef9c3";
        ctx.beginPath();
        ctx.arc(lx, ly + 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (theme.style === "berlin") drawUndergroundHaze(ctx, width, height, theme, opts.time);
  ctx.restore();
}

// ---------- isometric orientation helpers ----------
// Face index: 0 = SE (+gx), 1 = SW (+gy), 2 = NW (-gx), 3 = NE (-gy). All true isometric axes.
export type IsoFace = 0 | 1 | 2 | 3;
const FACE_GRID: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
];
export function faceFromDirection(d?: Direction8): IsoFace {
  switch (d) {
    case "SW":
    case "W":
    case "S":
      return 1;
    case "NW":
      return 2;
    case "NE":
    case "N":
      return 3;
    default:
      return 0;
  }
}
export function faceFromRotation(r: number): IsoFace {
  return (((Math.round(r) % 4) + 4) % 4) as IsoFace;
}
/** Screen-space offset for moving `dist` tiles along a grid direction. */
function axisOffset(gx: number, gy: number, dist: number) {
  return { x: (gx - gy) * (TILE_W / 2) * dist, y: (gx + gy) * (TILE_H / 2) * dist };
}
function faceVec(face: IsoFace, dist: number) {
  const [gx, gy] = FACE_GRID[face];
  return axisOffset(gx, gy, dist);
}
/** True when the face points toward the viewer (SE or SW): its front side is visible. */
function facesViewer(face: IsoFace) {
  return face === 0 || face === 1;
}

function poly(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/**
 * Draw a detail (speaker cone, fridge door panel, screen...) on the vertical face of an iso box
 * that points along `face`. Only the SE (right) and SW (left) faces are visible to the camera.
 */
function facePoint(cx: number, cy: number, fw: number, fh: number, face: IsoFace, u: number, h: number) {
  // u in -1..1 across the face, h = height above the bottom of the box
  if (face === 0) {
    // SE face: from front-bottom corner (cx, cy + fh/2) to right corner (cx + fw/2, cy)
    const t = (u + 1) / 2;
    return { x: cx + (fw / 2) * t, y: cy + fh / 2 - (fh / 2) * t - h };
  }
  // SW face: from left corner (cx - fw/2, cy) to front-bottom corner
  const t = (u + 1) / 2;
  return { x: cx - fw / 2 + (fw / 2) * t, y: cy + (fh / 2) * t - h };
}

function drawFaceQuad(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fw: number,
  fh: number,
  face: IsoFace,
  u0: number,
  u1: number,
  h0: number,
  h1: number,
  fill: string,
  stroke?: string
) {
  poly(
    ctx,
    [
      facePoint(cx, cy, fw, fh, face, u0, h0),
      facePoint(cx, cy, fw, fh, face, u1, h0),
      facePoint(cx, cy, fw, fh, face, u1, h1),
      facePoint(cx, cy, fw, fh, face, u0, h1)
    ],
    fill,
    stroke
  );
}

function drawCone(ctx: CanvasRenderingContext2D, cx: number, cy: number, fw: number, fh: number, face: IsoFace, u: number, h: number, r: number, ring: string, core: string) {
  const p = facePoint(cx, cy, fw, fh, face, u, h);
  // Subtle metallic trim ring
  ellipse(ctx, p.x, p.y, r + 1.0, (r + 1.0) * 1.12);
  ctx.fillStyle = shade(ring, -0.35);
  ctx.fill();
  // Recessed radial-shaded acoustic woofer cone
  const cg = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r * 1.1);
  cg.addColorStop(0, shade(core, 0.22));
  cg.addColorStop(0.55, "#151a24");
  cg.addColorStop(1, "#080b12");
  ellipse(ctx, p.x, p.y, r, r * 1.12);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = alpha(ring, 0.55);
  ctx.lineWidth = 0.85;
  ctx.stroke();
  // Realistic domed dust cap
  const dg = ctx.createRadialGradient(p.x - r * 0.12, p.y - r * 0.12, 0.5, p.x, p.y, r * 0.42);
  dg.addColorStop(0, shade(core, 0.4));
  dg.addColorStop(1, "#10141e");
  ellipse(ctx, p.x, p.y, r * 0.38, r * 0.42);
  ctx.fillStyle = dg;
  ctx.fill();
}

interface SeatPalette {
  base: string;
  cushion: string;
  back: string;
  accent: string;
}

/**
 * Sculpted, rounded, 100% opaque designer isometric seat.
 * Backrest always sits on the side opposite `face` along a true isometric axis
 * so seated characters align cleanly in all 4 orientations.
 */
function drawOrientedSeat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  face: IsoFace,
  style: "chair" | "couch" | "booth" | "lounger",
  pal: SeatPalette,
  part: "all" | "base" | "backrest" = "all",
  multiSlot: "single" | "left" | "mid" | "right" = "single"
) {
  const back = faceVec(((face + 2) % 4) as IsoFace, 1);
  const side = faceVec(((face + 1) % 4) as IsoFace, 1);
  const wide = style === "couch" || style === "booth";
  const lounger = style === "lounger";

  contactShadow(ctx, cx, cy + 4, wide ? 34 : 24, wide ? 17 : 12.5, 0.44);

  // Helper: draws a rounded-corner, softly pillowed, 100% opaque upholstered cushion or shell
  const drawRoundedCushion = (
    ox: number,
    oy: number,
    halfSide: number,
    halfDepth: number,
    zBot: number,
    zTop: number,
    col: string,
    opts?: { tufts?: number; dome?: number; corner?: number; piping?: boolean }
  ) => {
    const tufts = opts?.tufts ?? 0;
    const dome = opts?.dome ?? 2.4;
    const corner = opts?.corner ?? 0.24;
    const piping = opts?.piping ?? true;

    const pt = (s: number, d: number, z: number) => ({
      x: ox + side.x * s + back.x * d,
      y: oy + side.y * s + back.y * d - z
    });

    // Rounded isometric footprint helper (12-point smooth closed path with curved corners)
    const traceRoundedLoop = (z: number, domeLift = 0) => {
      const cs = halfSide * corner;
      const cd = halfDepth * corner;
      const c0 = pt(-halfSide, -halfDepth, z);
      const c1 = pt(halfSide, -halfDepth, z);
      const c2 = pt(halfSide, halfDepth, z);
      const c3 = pt(-halfSide, halfDepth, z);

      const e0a = pt(-halfSide + cs, -halfDepth, z);
      const e0b = pt(halfSide - cs, -halfDepth, z);
      const e1a = pt(halfSide, -halfDepth + cd, z);
      const e1b = pt(halfSide, halfDepth - cd, z);
      const e2a = pt(halfSide - cs, halfDepth, z);
      const e2b = pt(-halfSide + cs, halfDepth, z);
      const e3a = pt(-halfSide, halfDepth - cd, z);
      const e3b = pt(-halfSide, -halfDepth + cd, z);

      const m0 = pt(0, -halfDepth, z + domeLift);
      const m1 = pt(halfSide, 0, z + domeLift * 0.7);
      const m2 = pt(0, halfDepth, z + domeLift);
      const m3 = pt(-halfSide, 0, z + domeLift * 0.7);

      ctx.beginPath();
      ctx.moveTo(e0a.x, e0a.y);
      ctx.quadraticCurveTo(m0.x, m0.y, e0b.x, e0b.y);
      ctx.quadraticCurveTo(c1.x, c1.y, e1a.x, e1a.y);
      ctx.quadraticCurveTo(m1.x, m1.y, e1b.x, e1b.y);
      ctx.quadraticCurveTo(c2.x, c2.y, e2a.x, e2a.y);
      ctx.quadraticCurveTo(m2.x, m2.y, e2b.x, e2b.y);
      ctx.quadraticCurveTo(c3.x, c3.y, e3a.x, e3a.y);
      ctx.quadraticCurveTo(m3.x, m3.y, e3b.x, e3b.y);
      ctx.quadraticCurveTo(c0.x, c0.y, e0a.x, e0a.y);
      ctx.closePath();
    };

    const b0 = pt(-halfSide, -halfDepth, zBot);
    const b1 = pt(halfSide, -halfDepth, zBot);
    const b2 = pt(halfSide, halfDepth, zBot);
    const b3 = pt(-halfSide, halfDepth, zBot);
    const t0 = pt(-halfSide, -halfDepth, zTop);
    const t1 = pt(halfSide, -halfDepth, zTop);
    const t2 = pt(halfSide, halfDepth, zTop);
    const t3 = pt(-halfSide, halfDepth, zTop);

    // Paint the two front-facing curved side walls
    const edges: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }, number][] = [
      [b0, b1, t1, t0, (b0.y + b1.y) / 2],
      [b1, b2, t2, t1, (b1.y + b2.y) / 2],
      [b2, b3, t3, t2, (b2.y + b3.y) / 2],
      [b3, b0, t0, t3, (b3.y + b0.y) / 2]
    ];
    edges.sort((a, b) => a[4] - b[4]);
    const frontEdges = edges.slice(2);
    frontEdges.forEach(([p0, p1, p2, p3], idx) => {
      const topY = Math.min(p2.y, p3.y);
      const botY = Math.max(p0.y, p1.y);
      const sg = ctx.createLinearGradient(p0.x, topY, p0.x, botY);
      const sideBase = idx === 0 ? shade(col, -0.05) : shade(col, -0.18);
      sg.addColorStop(0, shade(sideBase, 0.14));
      sg.addColorStop(0.55, sideBase);
      sg.addColorStop(1, shade(sideBase, -0.12));
      const mxTop = (p2.x + p3.x) / 2;
      const myTop = (p2.y + p3.y) / 2 - dome * 0.65;
      const mxBot = (p0.x + p1.x) / 2;
      const myBot = (p0.y + p1.y) / 2 + 1.1;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(mxBot, myBot, p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.quadraticCurveTo(mxTop, myTop, p3.x, p3.y);
      ctx.closePath();
      ctx.fillStyle = sg;
      ctx.fill();
    });

    // Soft pillowed rounded top surface with warm directional sheen
    const topCenter = pt(0, 0, zTop + dome);
    const tg = ctx.createLinearGradient(t0.x, t0.y, t2.x, t2.y);
    tg.addColorStop(0, shade(col, 0.24));
    tg.addColorStop(0.45, shade(col, 0.1));
    tg.addColorStop(1, shade(col, -0.08));
    traceRoundedLoop(zTop, dome);
    ctx.fillStyle = tg;
    ctx.fill();

    // Soft specular pillow highlight in center of cushion
    ellipse(ctx, topCenter.x - 1, topCenter.y + 1, Math.max(2, halfSide * 22), Math.max(1.5, halfDepth * 10));
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();

    if (piping) {
      traceRoundedLoop(zTop, dome);
      ctx.strokeStyle = shade(col, 0.26);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // Subtle button-tufting & tailored seam lines
    if (tufts > 0) {
      for (let i = 1; i <= tufts; i++) {
        const u = -halfSide + (i / (tufts + 1)) * (halfSide * 2);
        const aTop = pt(u, -halfDepth * 0.2, zTop + dome * 0.5);
        const aBot = pt(u, -halfDepth * 0.85, zBot + 3);
        ctx.strokeStyle = "rgba(0,0,0,0.18)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(aTop.x, aTop.y);
        ctx.lineTo(aBot.x, aBot.y);
        ctx.stroke();
        // Tiny recessed tuft dimple
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath();
        ctx.arc(aTop.x, aTop.y + 1.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const isMulti = multiSlot !== "single";
  const halfSide = lounger ? 0.25 : isMulti ? 0.54 : wide ? 0.45 : 0.29;
  const halfDepth = lounger ? 0.47 : 0.29;

  const drawFrameAndSeat = () => {
    // Solid tapered walnut/brass legs with grounded contact dots & brass ferrules
    const legCol = shade(pal.base, -0.18);
    for (const s of [-halfSide * 0.78, halfSide * 0.78]) {
      for (const d of [-halfDepth * 0.78, halfDepth * 0.78]) {
        const lx = cx + side.x * s + back.x * d;
        const ly = cy + side.y * s + back.y * d;
        const splayX = (lx - cx) * 0.08;
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ellipse(ctx, lx + splayX, ly + 1.5, 2.8, 1.4);
        ctx.fill();
        ctx.strokeStyle = legCol;
        ctx.lineWidth = 3.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(lx + splayX, ly + 1);
        ctx.lineTo(lx, ly - 7);
        ctx.stroke();
        // Brushed-brass foot ferrule
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(lx + splayX, ly + 1);
        ctx.lineTo(lx + splayX * 0.7, ly - 1.2);
        ctx.stroke();
      }
    }
    // Rounded solid wood plinth frame
    drawRoundedCushion(cx, cy, halfSide * 0.94, halfDepth * 0.94, 4.5, 8.5, pal.base, { dome: 0.6, corner: 0.26, piping: false });
    // Plush pillowed seat cushion
    drawRoundedCushion(cx, cy, halfSide, halfDepth, 8.2, lounger ? 13.5 : 15.5, pal.cushion, {
      tufts: wide ? 2 : 0,
      dome: 2.8,
      corner: 0.3,
      piping: true
    });
  };

  const drawBackrest = () => {
    if (lounger) {
      // Sculpted reclined headrest pillow + backrest bolster
      drawRoundedCushion(
        cx + back.x * (halfDepth * 0.62),
        cy + back.y * (halfDepth * 0.62),
        halfSide * 0.9,
        0.15,
        12,
        21.5,
        shade(pal.back, 0.08),
        { dome: 2.6, corner: 0.34 }
      );
      drawRoundedCushion(
        cx + back.x * (halfDepth * 0.56),
        cy + back.y * (halfDepth * 0.56),
        halfSide * 0.62,
        0.09,
        18.5,
        23.5,
        pal.accent,
        { dome: 2.2, corner: 0.4 }
      );
      return;
    }
    const backCol = shade(pal.back, 0.06);
    // Curved plush winged backrest
    drawRoundedCushion(
      cx + back.x * (halfDepth * 0.68),
      cy + back.y * (halfDepth * 0.68),
      halfSide * 0.96,
      0.13,
      12.5,
      wide ? 31.5 : 30.5,
      backCol,
      { tufts: wide ? 3 : 1, dome: 3.2, corner: 0.36, piping: true }
    );
    // Rolled sculpted armrests (suppressed on joined inner edges of multi-seat sofas/booths)
    const armH = style === "booth" ? 26 : wide ? 23.5 : 21.5;
    const armSides: number[] =
      multiSlot === "mid" ? [] : multiSlot === "left" ? [-1] : multiSlot === "right" ? [1] : [-1, 1];
    for (const s of armSides) {
      drawRoundedCushion(
        cx + side.x * (halfSide * 0.88 * s) + back.x * 0.04,
        cy + side.y * (halfSide * 0.88 * s) + back.y * 0.04,
        0.095,
        halfDepth * 0.82,
        12.5,
        armH,
        shade(pal.cushion, -0.04),
        { dome: 2.4, corner: 0.42, piping: true }
      );
    }
  };

  if (part === "base") {
    drawFrameAndSeat();
    return;
  }
  if (part === "backrest") {
    drawBackrest();
    return;
  }
  if (facesViewer(face)) {
    drawBackrest();
    drawFrameAndSeat();
  } else {
    drawFrameAndSeat();
    drawBackrest();
  }
}

function drawLoungeTable(ctx: CanvasRenderingContext2D, p: VenueProp) {
  const c = gridToWorld(p.x, p.y);
  const mat = p.table ?? "wood";
  // 100% solid opaque designer materials (zero translucent glass!)
  const topCol =
    mat === "marble" ? "#ebe5da" :
    mat === "teak" ? "#9e6e42" :
    mat === "glass" ? "#3b4658" : // honed smoked-slate stone instead of translucent glass
    "#7c5230";
  const edgeCol =
    mat === "marble" ? "#c2bab0" :
    mat === "teak" ? "#724c2a" :
    mat === "glass" ? "#252d3b" :
    "#57381e";
  const pedCol =
    mat === "marble" ? "#6d665e" :
    mat === "glass" ? "#8b7348" : // brushed bronze pedestal
    "#47301d";

  contactShadow(ctx, c.x, c.y + 4, 23, 11.5, 0.44);

  // Weighted round sculpted footplate + tapered cylindrical pedestal
  isoCylinder(ctx, c.x, c.y + 1, 11.5, 5.8, 3.0, shade(pedCol, 0.14), pedCol);
  isoCylinder(ctx, c.x, c.y - 2, 3.8, 2.0, 15.5, shade(pedCol, 0.18), pedCol);

  // Solid rounded oval/circular beveled marble, travertine, smoked-slate, or walnut tabletop
  isoCylinder(ctx, c.x, c.y - 16, 20.5, 11.2, 3.8, topCol, edgeCol, "rgba(255,255,255,0.28)");

  // Subtle surface character (marble veining or wood grain)
  if (mat === "marble") {
    ctx.strokeStyle = "rgba(130,122,112,0.22)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(c.x - 11, c.y - 21);
    ctx.quadraticCurveTo(c.x - 2, c.y - 18, c.x + 10, c.y - 22);
    ctx.stroke();
  } else if (mat === "teak" || mat === "wood") {
    ctx.strokeStyle = "rgba(45,24,10,0.2)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(c.x - 12, c.y - 20);
    ctx.lineTo(c.x + 12, c.y - 19);
    ctx.stroke();
  }

  // Opaque brushed-brass tabletop lantern with warm candle glow
  isoCylinder(ctx, c.x, c.y - 19.5, 3.4, 1.8, 2.2, "#c9a45c", "#8c6e38");
  isoCylinder(ctx, c.x, c.y - 21.5, 2.8, 1.5, 4.5, "#fff4d4", "#f5cf82");
  isoCylinder(ctx, c.x, c.y - 26, 3.6, 1.9, 1.4, "#c9a45c", "#8c6e38");
  glow(ctx, c.x, c.y - 24, 22, "#f5c978", 0.34);
}

export interface DoorGeometry {
  tile: { x: number; y: number };
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
}

export function getDoorGeometry(layout: SceneLayout): DoorGeometry {
  const tile = layout.doorTile ?? { x: 0, y: 3 };
  const c = gridToWorld(tile.x, tile.y);
  return {
    tile,
    x0: c.x - TILE_W / 2 - 12,
    y0: c.y - 112,
    x1: c.x + 30,
    y1: c.y + 22,
    cx: c.x - TILE_W / 4,
    cy: c.y - TILE_H / 4
  };
}

function wispyCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, opacity: number) {
  ctx.save();
  const layers: [number, number, number, number, number][] = [
    [0, 0, w, h, opacity],
    [-w * 0.28, h * 0.15, w * 0.65, h * 0.72, opacity * 0.75],
    [w * 0.32, h * 0.1, w * 0.6, h * 0.68, opacity * 0.7]
  ];
  for (const [dx, dy, rw, rh, op] of layers) {
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.scale(1, rh / Math.max(1, rw));
    const g = ctx.createRadialGradient(0, 0, rw * 0.08, 0, 0, rw);
    g.addColorStop(0, alpha(color, op));
    g.addColorStop(0.5, alpha(color, op * 0.45));
    g.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCelCity(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, kind: "ny" | "la") {
  const la = kind === "la";
  const sky: [number, string][] = la
    ? [[0, "#151933"], [0.24, "#2d2a4d"], [0.48, "#6e3f58"], [0.7, "#b86b56"], [0.88, "#df9c6d"], [1, "#e8bc8e"]]
    : [[0, "#040712"], [0.26, "#091124"], [0.52, "#111f3b"], [0.76, "#1b2e4c"], [0.92, "#263652"], [1, "#2f3d56"]];
  ctx.fillStyle = vGrad(ctx, 0, h, sky);
  ctx.fillRect(0, 0, w, h);

  if (la) {
    const sx = w * 0.72, sy = h * 0.44;
    const sunHalo = ctx.createRadialGradient(sx, sy, 8, sx, sy, w * 0.28);
    sunHalo.addColorStop(0, "rgba(255,232,186,0.55)");
    sunHalo.addColorStop(0.25, "rgba(246,166,108,0.28)");
    sunHalo.addColorStop(0.6, "rgba(210,115,92,0.08)");
    sunHalo.addColorStop(1, "rgba(210,115,92,0)");
    ctx.fillStyle = sunHalo;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,246,220,0.92)";
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197 + 41) % 1000) / 1000 * w;
      const sy = ((i * 113 + 17) % 420) / 1000 * h;
      const mag = i % 4 === 0 ? 1.4 : 0.9;
      ctx.fillStyle = i % 5 === 0 ? "#fde6c8" : "#dbeafe";
      ctx.globalAlpha = 0.16 + 0.34 * Math.abs(Math.sin(time * 0.8 + i * 1.7));
      ctx.fillRect(sx, sy, mag, mag);
    }
    ctx.globalAlpha = 1;

    const mx = w * 0.19, my = h * 0.16;
    const moonHalo = ctx.createRadialGradient(mx, my, 12, mx, my, 190);
    moonHalo.addColorStop(0, "rgba(225,236,255,0.28)");
    moonHalo.addColorStop(0.25, "rgba(175,200,245,0.12)");
    moonHalo.addColorStop(0.6, "rgba(120,150,210,0.04)");
    moonHalo.addColorStop(1, "rgba(120,150,210,0)");
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(mx, my, 190, 0, Math.PI * 2);
    ctx.fill();

    const mg = ctx.createRadialGradient(mx - 6, my - 5, 2, mx, my, 21);
    mg.addColorStop(0, "#f5f4ee");
    mg.addColorStop(0.75, "#e0e3ec");
    mg.addColorStop(1, "#c2cadc");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(125,138,162,0.18)";
    ctx.beginPath();
    ctx.arc(mx + 5, my - 2, 6, 0, Math.PI * 2);
    ctx.arc(mx - 4, my + 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const drift = (time * 2.2) % (w + 360);
  const cloudCol = la ? "#f5c7a9" : "#9db4d8";
  const cloudOp = la ? 0.16 : 0.09;
  wispyCloud(ctx, ((w * 0.16 + drift) % (w + 360)) - 180, h * 0.18, 130, 22, cloudCol, cloudOp);
  wispyCloud(ctx, ((w * 0.54 + drift * 0.65) % (w + 360)) - 180, h * 0.13, 160, 20, cloudCol, cloudOp * 0.85);
  wispyCloud(ctx, ((w * 0.84 + drift * 0.45) % (w + 360)) - 180, h * 0.25, 145, 24, cloudCol, cloudOp * 0.9);

  if (la) {
    ctx.fillStyle = "#3e3152";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.63);
    for (let x = 0; x <= w; x += 32) ctx.lineTo(x, h * 0.57 + Math.sin(x * 0.0055) * 24 + Math.sin(x * 0.015) * 9);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2f2440";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.67);
    for (let x = 0; x <= w; x += 28) ctx.lineTo(x, h * 0.64 + Math.sin(x * 0.0085 + 2) * 16);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f7d59c";
    for (let i = 0; i < 48; i++) {
      const hx = ((i * 131) % 1000) / 1000 * w;
      const hy = h * 0.66 + ((i * 47) % 52);
      ctx.globalAlpha = 0.32 + 0.25 * Math.sin(time * 1.4 + i);
      ctx.fillRect(hx, hy, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  const horizon = h * 0.74;
  const hg = ctx.createLinearGradient(0, horizon - h * 0.24, 0, horizon + h * 0.14);
  hg.addColorStop(0, "rgba(255,255,255,0)");
  hg.addColorStop(0.65, la ? "rgba(235,152,98,0.22)" : "rgba(78,108,158,0.18)");
  hg.addColorStop(1, la ? "rgba(235,165,108,0.34)" : "rgba(180,145,108,0.16)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, horizon - h * 0.24, w, h * 0.38);

  const layers = la
    ? [
        { base: horizon - 6, col: "#4a3f61", side: "#3d3352", n: 28, minH: 55, maxH: 155, lit: 0.18, winA: 0.38 },
        { base: horizon + 48, col: "#322b45", side: "#262036", n: 20, minH: 95, maxH: 235, lit: 0.26, winA: 0.48 },
        { base: h + 30, col: "#1d1a2c", side: "#151221", n: 14, minH: 145, maxH: 300, lit: 0.32, winA: 0.56 }
      ]
    : [
        { base: horizon - 6, col: "#25324a", side: "#1d273b", n: 30, minH: 65, maxH: 180, lit: 0.22, winA: 0.34 },
        { base: horizon + 56, col: "#192336", side: "#131b2b", n: 20, minH: 115, maxH: 265, lit: 0.30, winA: 0.46 },
        { base: h + 30, col: "#0f1624", side: "#0a101b", n: 14, minH: 155, maxH: 335, lit: 0.36, winA: 0.55 }
      ];

  layers.forEach((L, li) => {
    const step = w / L.n;
    for (let i = 0; i < L.n + 1; i++) {
      const seed = i * 37 + li * 101 + (la ? 7 : 3);
      const bw = step * (0.58 + ((seed * 13) % 7) * 0.065);
      const bh = L.minH + ((seed * 17) % 100) / 100 * (L.maxH - L.minH);
      const bx = i * step - step * 0.18 + ((seed * 7) % 8);
      const by = L.base - bh;
      const roof = (seed * 11) % 5;

      const bg = ctx.createLinearGradient(bx, by, bx, L.base);
      bg.addColorStop(0, shade(L.col, 0.06));
      bg.addColorStop(1, L.col);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, by, bw, L.base - by + 10);
      ctx.fillStyle = L.side;
      ctx.fillRect(bx + bw * 0.7, by, bw * 0.3, L.base - by + 10);

      if (roof === 0) {
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.18, by - 12, bw * 0.64, 12);
        ctx.fillRect(bx + bw * 0.48, by - 42, 2, 30);
        ctx.fillStyle = "#e05252";
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 2.4 + i);
        ctx.beginPath();
        ctx.arc(bx + bw * 0.48 + 1, by - 43, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (roof === 1) {
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.14, by - 14, bw * 0.72, 14);
        ctx.fillStyle = L.side;
        ctx.fillRect(bx + bw * 0.62, by - 14, bw * 0.24, 14);
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.32, by - 24, bw * 0.36, 10);
      } else if (roof === 2) {
        ctx.fillStyle = L.col;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bw * 0.7, by - 18);
        ctx.lineTo(bx + bw, by);
        ctx.closePath();
        ctx.fill();
      }

      const cols = Math.max(2, Math.floor((bw * 0.64) / 6));
      const rows = Math.max(3, Math.floor(bh / 11));
      for (let r = 1; r < rows - 1; r++) {
        const floorCluster = tileHash(seed, r * 3.1);
        if (floorCluster < 0.32) continue;
        for (let c2 = 0; c2 < cols; c2++) {
          const wh = tileHash(seed + c2 * 13.7, r * 7.3);
          if (wh > 1 - L.lit) {
            const wx = bx + 3 + c2 * ((bw * 0.64) / cols);
            const wy = by + 6 + r * 10;
            const warm = wh > 0.82;
            ctx.fillStyle = warm ? "rgba(255,216,148," + L.winA + ")" : "rgba(186,214,242," + (L.winA * 0.75) + ")";
            ctx.fillRect(wx, wy, 2.8, 3.6);
          }
        }
      }
    }

    if (li < 2) {
      const mg = ctx.createLinearGradient(0, L.base - 80, 0, L.base + 20);
      mg.addColorStop(0, "rgba(0,0,0,0)");
      mg.addColorStop(1, la ? "rgba(180,115,95,0.14)" : "rgba(22,34,56,0.28)");
      ctx.fillStyle = mg;
      ctx.fillRect(0, L.base - 80, w, 100);
    }
  });
}

function drawCelBeachBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, monaco: boolean) {
  const sky: [number, string][] = monaco
    ? [[0, "#1c4d7a"], [0.32, "#3c7cb0"], [0.62, "#7fb2d4"], [0.85, "#c5dce8"], [1, "#eadcc8"]]
    : [[0, "#040814"], [0.28, "#09142c"], [0.55, "#112445"], [0.8, "#1b3659"], [1, "#264869"]];
  ctx.fillStyle = vGrad(ctx, 0, h * 0.54, sky);
  ctx.fillRect(0, 0, w, h * 0.54);

  const sx = monaco ? w * 0.78 : w * 0.23;
  const sy = monaco ? h * 0.17 : h * 0.16;

  if (!monaco) {
    for (let i = 0; i < 65; i++) {
      const stx = ((i * 197 + 29) % 1000) / 1000 * w;
      const sty = ((i * 113 + 11) % 380) / 1000 * h;
      ctx.fillStyle = i % 6 === 0 ? "#fde6c8" : "#dbeafe";
      ctx.globalAlpha = 0.18 + 0.34 * Math.abs(Math.sin(time * 0.9 + i));
      ctx.fillRect(stx, sty, i % 5 === 0 ? 1.4 : 0.9, i % 5 === 0 ? 1.4 : 0.9);
    }
    ctx.globalAlpha = 1;

    const mh = ctx.createRadialGradient(sx, sy, 10, sx, sy, 195);
    mh.addColorStop(0, "rgba(225,238,255,0.32)");
    mh.addColorStop(0.28, "rgba(170,202,240,0.13)");
    mh.addColorStop(0.62, "rgba(115,155,205,0.04)");
    mh.addColorStop(1, "rgba(115,155,205,0)");
    ctx.fillStyle = mh;
    ctx.beginPath();
    ctx.arc(sx, sy, 195, 0, Math.PI * 2);
    ctx.fill();

    const mg = ctx.createRadialGradient(sx - 5, sy - 5, 2, sx, sy, 22);
    mg.addColorStop(0, "#f7f6f0");
    mg.addColorStop(0.75, "#e0e5ef");
    mg.addColorStop(1, "#c0cadc");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(sx, sy, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(120,136,162,0.18)";
    ctx.beginPath();
    ctx.arc(sx + 5, sy - 2, 6, 0, Math.PI * 2);
    ctx.arc(sx - 4, sy + 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sh = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
    sh.addColorStop(0, "rgba(255,250,232,0.72)");
    sh.addColorStop(0.3, "rgba(255,232,188,0.28)");
    sh.addColorStop(0.65, "rgba(255,220,175,0.06)");
    sh.addColorStop(1, "rgba(255,220,175,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(sx, sy, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fffdf2";
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  const drift = (time * 2.5) % (w + 360);
  const cCol = monaco ? "#ffffff" : "#8fb0d6";
  const cOp = monaco ? 0.24 : 0.1;
  wispyCloud(ctx, ((w * 0.22 + drift) % (w + 360)) - 180, h * 0.15, 145, 22, cCol, cOp);
  wispyCloud(ctx, ((w * 0.64 + drift * 0.55) % (w + 360)) - 180, h * 0.22, 175, 24, cCol, cOp * 0.85);

  const hz = h * 0.48;
  const oceanGrad = ctx.createLinearGradient(0, hz, 0, h);
  if (monaco) {
    oceanGrad.addColorStop(0, "#164d75");
    oceanGrad.addColorStop(0.35, "#1f6894");
    oceanGrad.addColorStop(0.72, "#2a82ab");
    oceanGrad.addColorStop(1, "#3795ba");
  } else {
    oceanGrad.addColorStop(0, "#07182c");
    oceanGrad.addColorStop(0.35, "#0c253f");
    oceanGrad.addColorStop(0.72, "#123452");
    oceanGrad.addColorStop(1, "#184263");
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, hz, w, h - hz);

  const hBlend = ctx.createLinearGradient(0, hz - 18, 0, hz + 22);
  hBlend.addColorStop(0, "rgba(0,0,0,0)");
  hBlend.addColorStop(0.5, monaco ? "rgba(220,235,244,0.38)" : "rgba(38,72,105,0.42)");
  hBlend.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hBlend;
  ctx.fillRect(0, hz - 18, w, 40);

  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    const ry = hz + 6 + t * t * (h - hz) * 0.72;
    const rw = (18 + t * 88) * (0.75 + 0.25 * Math.sin(time * 1.8 + i * 1.3));
    const rx = sx + Math.sin(time * 0.9 + i * 0.8) * (4 + t * 14);
    ctx.fillStyle = monaco
      ? "rgba(255,250,230," + (0.26 * (1 - t * 0.55)) + ")"
      : "rgba(205,228,255," + (0.22 * (1 - t * 0.5)) + ")";
    ctx.fillRect(rx - rw / 2, ry, rw, 1.4 + t * 1.2);
  }

  for (let i = 0; i < 36; i++) {
    const gx = ((i * 173 + Math.sin(time * 0.5 + i) * 18) % w + w) % w;
    const gy = hz + 14 + ((i * 97) % Math.max(10, Math.floor(h - hz - 24)));
    const a = 0.06 + 0.08 * Math.abs(Math.sin(time * 1.3 + i * 1.9));
    ctx.fillStyle = monaco ? "rgba(235,248,255," + a + ")" : "rgba(170,210,240," + a + ")";
    ctx.fillRect(gx, gy, 16 + (i % 4) * 8, 1.2);
  }

  if (monaco) {
    ctx.fillStyle = "#486b68";
    ctx.beginPath();
    ctx.moveTo(0, hz);
    ctx.quadraticCurveTo(w * 0.08, hz - 46, w * 0.22, hz);
    ctx.closePath();
    ctx.fill();
    for (const [bx, bs] of [[w * 0.16, 0.85], [w * 0.62, 0.6]] as [number, number][]) {
      ctx.fillStyle = "rgba(248,250,252,0.88)";
      ctx.beginPath();
      ctx.moveTo(bx, hz - 26 * bs);
      ctx.lineTo(bx, hz - 3 * bs);
      ctx.lineTo(bx + 15 * bs, hz - 3 * bs);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(bx - 12 * bs, hz - 3 * bs, 30 * bs, 3 * bs);
    }
  }
}

function drawCelIndoorBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const accent = venue ? venue.accentColor : "#64748b";
  const secondary = venue ? venue.secondaryColor : "#38bdf8";
  ctx.fillStyle = vGrad(ctx, 0, h, [
    [0, "#090c14"],
    [0.5, "#111724"],
    [1, "#0b0f19"]
  ]);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.25, h * 0.28, Math.max(w, h) * 0.42, accent, 0.12 + opts.audioPulse * 0.04);
  glow(ctx, w * 0.78, h * 0.72, Math.max(w, h) * 0.38, secondary, 0.10 + opts.audioPulse * 0.04);
}

function drawRooftopBackParapet(ctx: CanvasRenderingContext2D, layout: SceneLayout, tileSet: Set<string>, theme: DioramaTheme) {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const paraH = 9;
  const railH = 16;
  const steelCol = theme.style === "amsterdam" ? "#5c4a3a" : "#3a4556";
  const steelHi = theme.style === "amsterdam" ? "#a68a6e" : "#7c8ba1";
  const door = layout.doorTile ?? { x: 0, y: 3 };

  for (const t of layout.tiles) {
    const c = gridToWorld(t.x, t.y);
    const edges: { side: "NW" | "NE"; x0: number; y0: number; x1: number; y1: number }[] = [];
    if (!tileSet.has(t.x - 1 + "," + t.y)) edges.push({ side: "NW", x0: c.x - hw, y0: c.y, x1: c.x, y1: c.y - hh });
    if (!tileSet.has(t.x + "," + (t.y - 1))) edges.push({ side: "NE", x0: c.x, y0: c.y - hh, x1: c.x + hw, y1: c.y });

    for (const e of edges) {
      const penthouse = e.side === "NW" && t.x === door.x && Math.abs(t.y - door.y) <= 1;
      if (!penthouse) {
        // Substantial solid opaque architectural stone/concrete parapet wall
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0);
        ctx.lineTo(e.x1, e.y1);
        ctx.lineTo(e.x1, e.y1 - paraH);
        ctx.lineTo(e.x0, e.y0 - paraH);
        ctx.closePath();
        const baseWall = e.side === "NW" ? shade(theme.wallCap, 0.04) : shade(theme.wallCap, -0.14);
        ctx.fillStyle = vGrad(ctx, e.y1 - paraH, e.y0, [
          [0, shade(baseWall, 0.12)],
          [0.7, baseWall],
          [1, shade(baseWall, -0.18)]
        ]);
        ctx.fill();

        // Subtle stone panel joint & base ambient occlusion shadow
        ctx.strokeStyle = "rgba(0,0,0,0.24)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0);
        ctx.lineTo(e.x0, e.y0 - paraH);
        ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.34)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0);
        ctx.lineTo(e.x1, e.y1);
        ctx.stroke();

        // Beveled overhanging limestone/slate coping cap
        const ext = e.side === "NW" ? -5.5 : 5.5;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH);
        ctx.lineTo(e.x1, e.y1 - paraH);
        ctx.lineTo(e.x1 + ext, e.y1 - paraH - 2.8);
        ctx.lineTo(e.x0 + ext, e.y0 - paraH - 2.8);
        ctx.closePath();
        ctx.fillStyle = shade(theme.wallCap, 0.24);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Subtle tempered-glass infill + mid-bar + 2 slim vertical stanchions + solid brushed-metal top handrail
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH);
        ctx.lineTo(e.x1, e.y1 - paraH);
        ctx.lineTo(e.x1, e.y1 - paraH - railH + 1.5);
        ctx.lineTo(e.x0, e.y0 - paraH - railH + 1.5);
        ctx.closePath();
        ctx.fillStyle = theme.style === "cdmx" ? "rgba(253,230,138,0.16)" : "rgba(186,230,253,0.18)";
        ctx.fill();
        // Glowing perimeter LED edge strip along glass base
        ctx.strokeStyle = alpha(theme.style === "cdmx" ? "#f59e0b" : theme.style === "vegas" ? "#a855f7" : "#22d3ee", 0.82);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH - 1);
        ctx.lineTo(e.x1, e.y1 - paraH - 1);
        ctx.stroke();

        ctx.strokeStyle = alpha(steelCol, 0.85);
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH - railH * 0.48);
        ctx.lineTo(e.x1, e.y1 - paraH - railH * 0.48);
        ctx.stroke();

        ctx.strokeStyle = steelCol;
        ctx.lineWidth = 1.8;
        for (const u of [0, 0.5]) {
          const sx = e.x0 + (e.x1 - e.x0) * u;
          const sy = e.y0 + (e.y1 - e.y0) * u;
          ctx.beginPath();
          ctx.moveTo(sx, sy - paraH);
          ctx.lineTo(sx, sy - paraH - railH);
          ctx.stroke();
        }

        ctx.strokeStyle = steelCol;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH - railH);
        ctx.lineTo(e.x1, e.y1 - paraH - railH);
        ctx.stroke();
        ctx.strokeStyle = steelHi;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH - railH - 0.9);
        ctx.lineTo(e.x1, e.y1 - paraH - railH - 0.9);
        ctx.stroke();
      }
    }
  }
}

function drawRooftopPenthouse(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, hover: boolean) {
  const door = layout.doorTile ?? { x: 0, y: 3 };
  const c = gridToWorld(door.x - 0.05, door.y - 0.1);
  const fw = 84;
  const fh = 44;
  const H = 82;
  const bx = c.x - 10;
  const by = c.y - 12;

  // Grounded cast shadow spilling onto rooftop pavers
  ctx.beginPath();
  ctx.moveTo(bx - fw / 2, by);
  ctx.lineTo(bx, by + fh / 2);
  ctx.lineTo(bx + fw / 2 + 16, by + 8);
  ctx.lineTo(bx + 18, by + fh / 2 + 12);
  ctx.lineTo(bx - fw / 2 + 8, by + 10);
  ctx.closePath();
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.fill();

  // Solid stone plinth base skirting
  isoBeveledBox(ctx, bx, by + 1, fw + 4, fh + 2, 8, shade(theme.wallCap, -0.05), shade(theme.wallLeft, -0.22), shade(theme.wallRight, -0.28), 1.4);

  // Main architectural concrete/stucco bulkhead volume
  isoBeveledBox(ctx, bx, by - 6, fw, fh, H - 6, shade(theme.wallCap, 0.14), shade(theme.wallLeft, 0.1), shade(theme.wallRight, -0.04), 2.2);

  // Horizontal architectural reveal grooves on both visible faces
  for (const rh of [24, 48, 66]) {
    for (const f of [0, 1] as IsoFace[]) {
      const p0 = facePoint(bx, by - 6, fw, fh, f, -0.96, rh);
      const p1 = facePoint(bx, by - 6, fw, fh, f, 0.96, rh);
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  // Heavy beveled overhanging cornice & roof coping cap with bronze drip edge
  isoBeveledBox(ctx, bx, by - H, fw + 12, fh + 6, 6.5, shade(theme.wallCap, 0.3), shade(theme.wallCap, 0.04), shade(theme.wallCap, -0.14), 2.0);
  // Compact architectural rooftop louver / mechanical housing on top
  isoBeveledBox(ctx, bx - 6, by - H - 6.5, 28, 15, 9, shade(theme.wallCap, 0.05), "#262e3d", "#1b212d", 1.2);

  // Deep-recessed solid steel/walnut architectural exit doorway
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.58, 0.42, 0, 62, hover ? "#e5c06e" : "#151a24", "rgba(255,255,255,0.12)");
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.5, 0.34, 1, 58, "#0c1018");
  // Solid paneled door leaf
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.46, 0.3, 2, 56, theme.style === "amsterdam" ? "#6e4427" : "#3a4558");
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.36, 0.2, 6, 26, theme.style === "amsterdam" ? "#57351e" : "#2c3545", "rgba(255,255,255,0.12)");
  // Frosted architectural vision lite in upper door
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.32, 0.16, 33, 50, "#9ab6cf", "#1e2636");
  // Brushed brass lever handle
  const hp = facePoint(bx, by, fw, fh, 0, 0.2, 28);
  ctx.fillStyle = "#d4a85a";
  ctx.beginPath();
  ctx.arc(hp.x, hp.y, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Warm architectural wall sconce beside the door
  const sp = facePoint(bx, by, fw, fh, 0, 0.62, 46);
  ctx.fillStyle = "#222936";
  ctx.fillRect(sp.x - 2.2, sp.y - 4, 4.4, 8);
  ctx.fillStyle = "#fde6b4";
  ctx.fillRect(sp.x - 1.4, sp.y - 2.5, 2.8, 5);
  glow(ctx, sp.x, sp.y, 24, "#f5c978", 0.36);

  // Recessed dark louver grille on SW side wall
  drawFaceQuad(ctx, bx, by - 6, fw, fh, 1, -0.45, 0.45, 36, 54, "#1a202c", "rgba(255,255,255,0.1)");

  // Mounted metallic architectural signage plaque on bulkhead fascia
  const signP = facePoint(bx, by - H + 3, fw + 12, fh + 6, 0, -0.05, 0);
  ctx.save();
  ctx.font = "700 8.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const lbl = "ROOFTOP EXIT";
  const tw = ctx.measureText(lbl).width;
  rr(ctx, signP.x - tw / 2 - 6, signP.y - 16, tw + 12, 14, 4);
  ctx.fillStyle = "rgba(15,20,30,0.92)";
  ctx.fill();
  ctx.strokeStyle = hover ? "#fde68a" : "rgba(203,213,225,0.45)";
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.fillStyle = hover ? "#fef3c7" : "#e2e8f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(lbl, signP.x, signP.y - 9);
  ctx.restore();

  if (hover) glow(ctx, bx + fw * 0.22, by - 30, 48, "#fde68a", 0.45);
}

function drawBeachGate(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, hover: boolean, time: number) {
  const door = layout.doorTile ?? { x: 0, y: 3 };
  const c = gridToWorld(door.x, door.y);
  const monaco = theme.style === "ibiza" || theme.style === "cdmx";
  const post = monaco ? "#ebe5d8" : "#9c6a3b";
  const postSide = monaco ? "#c9c0ae" : "#734b26";
  const plinth = monaco ? "#d4ccb8" : "#6b5d4e";
  const a = { x: c.x - TILE_W / 2 + 4, y: c.y - 2 };
  const b = { x: c.x - 4, y: c.y - TILE_H / 2 + 2 };

  // Grounded sand shadows + solid stone plinths + chamfered teak/limestone columns
  for (const p of [a, b]) {
    contactShadow(ctx, p.x, p.y + 2, 11, 5.5, 0.36);
    isoBeveledBox(ctx, p.x, p.y, 14, 8, 9, shade(plinth, 0.14), plinth, shade(plinth, -0.2), 1.0);
    isoBeveledBox(ctx, p.x, p.y - 8, 10, 6, 68, shade(post, 0.16), post, postSide, 1.2);
  }

  // Laminated curved architectural arch beam with shadow underside
  ctx.strokeStyle = postSide;
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 74);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 104, b.x, b.y - 74);
  ctx.stroke();

  ctx.strokeStyle = shade(post, 0.14);
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 76);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 106, b.x, b.y - 76);
  ctx.stroke();

  // Hanging warm brass lanterns under the arch
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - 100;
    const lx = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
    const ly = (1 - u) * (1 - u) * (a.y - 74) + 2 * (1 - u) * u * my + u * u * (b.y - 74);
    glow(ctx, lx, ly + 8, 13, "#f5cf82", 0.42 + 0.08 * Math.sin(time * 2.5 + i));
    ctx.fillStyle = "#5c4724";
    ctx.fillRect(lx - 2.2, ly + 3.5, 4.4, 2);
    ctx.fillStyle = "#fff5d6";
    ctx.beginPath();
    ctx.arc(lx, ly + 7.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solid teak boardwalk threshold mat
  ctx.beginPath();
  ctx.moveTo(c.x - 22, c.y - 2);
  ctx.lineTo(c.x - 2, c.y - 12);
  ctx.lineTo(c.x + 16, c.y - 2);
  ctx.lineTo(c.x - 4, c.y + 8);
  ctx.closePath();
  ctx.fillStyle = hover ? "#e5c06e" : "#785332";
  ctx.fill();
  ctx.strokeStyle = "#52371e";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  if (hover) glow(ctx, c.x - 12, c.y - 40, 56, "#fde68a", 0.42);
}

function drawBeachStageCanopy(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, time: number) {
  const stage = layout.props.find((p) => p.kind === "stage");
  if (!stage) return;
  const monaco = theme.style === "ibiza" || theme.style === "cdmx";
  const wood = monaco ? "#c8a26a" : "#9a6434";
  const posts = [gridToWorld(4, 0), gridToWorld(9, 0), gridToWorld(4, 2), gridToWorld(9, 2)];
  const postH = 96;
  for (const p of [posts[0], posts[1]]) isoBox(ctx, p.x, p.y - 4, 9, 6, postH, shade(wood, 0.15), wood, shade(wood, -0.2));
  const A = posts[0], B = posts[1], C = posts[3], D = posts[2];
  ctx.beginPath();
  ctx.moveTo(A.x, A.y - postH);
  ctx.lineTo(B.x, B.y - postH);
  ctx.lineTo(C.x, C.y - postH + 6);
  ctx.lineTo(D.x, D.y - postH + 6);
  ctx.closePath();
  ctx.fillStyle = monaco ? "rgba(255,251,235,0.92)" : "rgba(254,243,199,0.9)";
  ctx.fill();
  ctx.strokeStyle = wood;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    ctx.strokeStyle = alpha(wood, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A.x + (B.x - A.x) * u, A.y - postH + (B.y - A.y) * u);
    ctx.lineTo(D.x + (C.x - D.x) * u, D.y - postH + 6 + (C.y - D.y) * u);
    ctx.stroke();
  }
  for (const p of [posts[2], posts[3]]) isoBox(ctx, p.x, p.y - 4, 9, 6, postH - 6, shade(wood, 0.15), wood, shade(wood, -0.2));
  for (let i = 1; i < 9; i++) {
    const u = i / 9;
    const lx = D.x + (C.x - D.x) * u;
    const ly = D.y - postH + 6 + (C.y - D.y) * u + Math.sin(u * Math.PI) * 8;
    glow(ctx, lx, ly + 4, 14, "#fde68a", 0.5 + 0.12 * Math.sin(time * 3 + i));
    ctx.fillStyle = i % 2 ? "#fef9c3" : alpha(theme.neonA, 0.95);
    ctx.beginPath();
    ctx.arc(lx, ly + 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBeachSurround(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, time: number) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const t of layout.tiles) {
    minX = Math.min(minX, t.x);
    minY = Math.min(minY, t.y);
    maxX = Math.max(maxX, t.x);
    maxY = Math.max(maxY, t.y);
  }
  const pad = 3;
  const isIbiza = theme.style === "ibiza";
  const isMiami = theme.style === "miami";
  const sandBase = isMiami ? "#f0d39c" : isIbiza ? "#e6cfa0" : "#cbb38a";
  const waterBase = isMiami ? "#0ea5e9" : isIbiza ? "#0f2952" : "#103550";

  for (let s = minX + minY - pad * 2; s <= maxX + maxY + pad * 2; s++) {
    for (let x = minX - pad; x <= maxX + pad; x++) {
      const y = s - x;
      if (y < minY - pad || y > maxY + pad) continue;
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) continue;
      const c = gridToWorld(x, y);
      const ocean = y < minY || x < minX;
      const shoreEdge = !ocean && (x === minX || y === minY);
      const hVal = tileHash(x, y);
      diamond(ctx, c.x, c.y, TILE_W + 1.2, TILE_H + 1.2);
      if (ocean) {
        const wave = 0.5 + 0.5 * Math.sin(time * 1.4 + x * 0.65 + y * 0.45);
        const nearShore = y === minY - 1 || x === minX - 1;
        ctx.fillStyle = shade(waterBase, (nearShore ? 0.08 : -0.04) + (wave - 0.5) * 0.07);
        ctx.fill();
        if (nearShore) {
          ctx.fillStyle = "rgba(230,245,255," + (0.14 + wave * 0.14) + ")";
          ctx.beginPath();
          ctx.ellipse(c.x, c.y + 4, 24, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (wave > 0.65) {
          ctx.strokeStyle = "rgba(205,232,255," + ((wave - 0.6) * 0.3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(c.x - 10, c.y);
          ctx.lineTo(c.x + 10, c.y);
          ctx.stroke();
        }
      } else {
        const delta = (hVal - 0.5) * 0.065 + (shoreEdge ? -0.04 : 0);
        ctx.fillStyle = shade(sandBase, delta);
        ctx.fill();
      }
    }
  }

  // Illustrated ocean horizon sunset glow + floating luxury yacht/boat between venue & horizon (2D fallback)
  if (isIbiza || isMiami) {
    const hz = gridToWorld(minX + 24, minY - 4.2);
    const bob = Math.sin(time * 1.2) * 2.2;
    const bx = hz.x + 120;
    const by = hz.y - 34 + bob;
    ctx.save();
    // Horizon glow band
    const hg = ctx.createLinearGradient(0, by - 46, 0, by + 18);
    hg.addColorStop(0, "rgba(0,0,0,0)");
    hg.addColorStop(0.55, isMiami ? "rgba(251,113,133,0.34)" : "rgba(251,146,60,0.28)");
    hg.addColorStop(1, "rgba(14,165,233,0.22)");
    ctx.fillStyle = hg;
    ctx.fillRect(hz.x - 420, by - 46, 840, 64);
    // Wake ripple
    ctx.fillStyle = isIbiza ? "rgba(103,232,249,0.42)" : "rgba(240,253,255,0.58)";
    ctx.beginPath();
    ctx.ellipse(bx, by + 6, 42, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp dark-ink illustrated yacht hull & cabin
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#2e1c14";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 34, by + 2);
    ctx.lineTo(bx + 30, by + 2);
    ctx.lineTo(bx + 40, by - 7);
    ctx.lineTo(bx - 30, by - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(bx - 20, by - 16, 36, 9);
    ctx.strokeRect(bx - 20, by - 16, 36, 9);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(bx - 16, by - 13, 28, 3.5);
    ctx.restore();
  }

  // Place realistic palms STRICTLY on the sandy shoreline / beach terrace edges (ZERO floating in water!)
  const palms: [number, number][] = [
    [maxX + 1.6, minY + 1.8],
    [maxX + 2.0, minY + 6.2],
    [minX + 1.5, maxY + 1.4],
    [maxX - 1.2, maxY + 1.6]
  ];
  for (const [px, py] of palms) {
    drawPalm(ctx, { id: "bg-palm", kind: "palm", x: px, y: py }, { time } as RenderOptions, true);
  }
}

function trussBeam(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, w: number, col: string) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * w, ny = (dx / len) * w;
  ctx.strokeStyle = shade(col, -0.32);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(a.x + nx, a.y + ny);
  ctx.lineTo(b.x + nx, b.y + ny);
  ctx.stroke();

  ctx.strokeStyle = shade(col, 0.16);
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(a.x - nx, a.y - ny);
  ctx.lineTo(b.x - nx, b.y - ny);
  ctx.stroke();

  const n = Math.max(2, Math.round(len / 15));
  ctx.strokeStyle = shade(col, -0.1);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const p0 = { x: a.x + dx * t0, y: a.y + dy * t0 };
    const p1 = { x: a.x + dx * t1, y: a.y + dy * t1 };
    if (i % 2 === 0) {
      ctx.moveTo(p0.x + nx, p0.y + ny);
      ctx.lineTo(p1.x - nx, p1.y - ny);
    } else {
      ctx.moveTo(p0.x - nx, p0.y - ny);
      ctx.lineTo(p1.x + nx, p1.y + ny);
    }
  }
  ctx.stroke();
}

function lineArray(ctx: CanvasRenderingContext2D, x: number, y: number, accent: string) {
  ctx.strokeStyle = "#8a96a8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const yy = y + i * 10.5;
    isoBox(ctx, x, yy + 10, 21, 11.5, 8.5, "#2b3342", "#111622", "#1a2230");
    const fp = facePoint(x, yy + 10, 21, 11.5, 0, 0, 4.2);
    ellipse(ctx, fp.x, fp.y, 2.4, 2.6);
    ctx.fillStyle = alpha(accent, 0.72);
    ctx.fill();
  }
}

function drawBeachFestivalRig(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, time: number, pulse: number) {
  const miami = theme.style === "miami" || theme.style === "rio";
  const metal = miami ? "#aeb9c9" : "#bcc6d4";
  const beam = miami ? "#38bdf8" : "#eab665";
  const H = 118;
  const back = [gridToWorld(5.6, -0.2), gridToWorld(11.4, -0.2)];
  const front = [gridToWorld(5.6, 2.4), gridToWorld(11.4, 2.4)];
  const top = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - H });

  // Extremely subtle, tasteful light beams so they never wash out the solid stage below
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const spots = [gridToWorld(6.5, 0.4), gridToWorld(8.5, 0.2), gridToWorld(10.5, 0.4)];
  spots.forEach((sp, i) => {
    const sway = Math.sin(time * 0.75 + i * 1.7) * 28;
    const beamCol = i === 1 ? theme.neonB : beam;
    const baseA = 0.065 + pulse * 0.035;
    for (const [spread, op] of [[48, baseA * 0.45], [22, baseA]] as const) {
      const g = ctx.createLinearGradient(sp.x, sp.y - H + 8, sp.x + sway, sp.y + 84);
      g.addColorStop(0, alpha(beamCol, op));
      g.addColorStop(0.55, alpha(beamCol, op * 0.3));
      g.addColorStop(1, alpha(beamCol, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sp.x - 3, sp.y - H + 8);
      ctx.lineTo(sp.x + 3, sp.y - H + 8);
      ctx.lineTo(sp.x + sway + spread, sp.y + 88);
      ctx.lineTo(sp.x + sway - spread, sp.y + 88);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();

  for (const p of back) trussBeam(ctx, p, top(p), 3.8, metal);
  trussBeam(ctx, top(back[0]), top(back[1]), 4.5, metal);
  trussBeam(ctx, top(back[0]), top(front[0]), 3.8, metal);
  trussBeam(ctx, top(back[1]), top(front[1]), 3.8, metal);
  lineArray(ctx, top(back[0]).x + 26, top(back[0]).y + 12, beam);
  lineArray(ctx, top(back[1]).x - 26, top(back[1]).y + 12, beam);
  for (const sp of spots) {
    isoBeveledBox(ctx, sp.x, sp.y - H + 11, 10, 7, 7, "#2a3342", "#141923", "#1b212e", 0.8);
    glow(ctx, sp.x, sp.y - H + 11, 12, beam, 0.34);
  }
  for (const p of front) trussBeam(ctx, p, top(p), 3.8, metal);
  trussBeam(ctx, top(front[0]), top(front[1]), 4.5, metal);

  // Solid beveled wedge floor monitors along stage lip
  for (const mx of [7.2, 9.8]) {
    const m = gridToWorld(mx, 2.7);
    contactShadow(ctx, m.x, m.y + 2, 12, 6, 0.36);
    isoBeveledBox(ctx, m.x, m.y, 18, 12, 8.5, "#2b3444", "#141923", "#1b2230", 1.2);
  }
}

function drawBeachLampsAndCabanas(ctx: CanvasRenderingContext2D, theme: DioramaTheme, time: number) {
  const miami = theme.style === "miami" || theme.style === "rio";
  const lamps: [number, number][] = [[0.6, 5], [16.5, 5], [0.8, 10.5], [16.5, 10.5], [5, 12.8], [11, 12.8]];
  for (const [gx, gy] of lamps) {
    const c = gridToWorld(gx, gy);
    contactShadow(ctx, c.x, c.y + 2, 10, 5, 0.32);
    isoCylinder(ctx, c.x, c.y, 5.2, 2.8, 4, "#5a4a38", "#3b3024");
    ctx.strokeStyle = miami ? "#475264" : "#785d40";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 4);
    ctx.lineTo(c.x, c.y - 45);
    ctx.stroke();
    glow(ctx, c.x, c.y - 50, 26, "#f5d38c", 0.38 + 0.04 * Math.sin(time * 1.8 + gx));
    isoCylinder(ctx, c.x, c.y - 45, 5.2, 2.8, 7.5, "#fff7df", "#f2d699");
    isoCylinder(ctx, c.x, c.y - 52.5, 6.2, 3.2, 2.0, "#4a5364", "#28303e");
  }

  // Architectural teak cabanas with draped curved linen canopies & plush rounded daybeds
  const cabanas: [number, number, string][] = miami
    ? [[0.3, 10.2, "#ebe4d6"]]
    : [[0.3, 10.2, "#f2ede3"], [16.6, 10.2, "#eae2d0"]];
  for (const [gx, gy, col] of cabanas) {
    const c = gridToWorld(gx, gy);
    contactShadow(ctx, c.x, c.y + 5, 34, 17, 0.34);

    // Back two solid teak posts
    for (const [dx, dy] of [[0, -13], [-24, 0]] as const) {
      isoBeveledBox(ctx, c.x + dx, c.y + dy, 5.5, 3.2, 52, "#8c6542", "#6b4a2f", "#543822", 0.6);
    }

    // Plush rounded daybed with throw pillows inside cabana
    isoBeveledBox(ctx, c.x, c.y + 1, 32, 17, 6, "#785332", "#593c23", "#452e1a", 1.2);
    isoCylinder(ctx, c.x, c.y - 4, 16, 8.6, 5.5, "#f0e8da", "#d4c8b4", "rgba(255,255,255,0.35)");
    // Accent throw pillows
    ellipse(ctx, c.x - 5, c.y - 11, 5.2, 2.8);
    ctx.fillStyle = miami ? "#3b7688" : "#c9a861";
    ctx.fill();
    ellipse(ctx, c.x + 4, c.y - 10, 4.6, 2.5);
    ctx.fillStyle = "#d9c8ae";
    ctx.fill();

    // Front two solid teak posts
    for (const [dx, dy] of [[24, 0], [0, 13]] as const) {
      isoBeveledBox(ctx, c.x + dx, c.y + dy, 5.5, 3.2, 52, "#8c6542", "#6b4a2f", "#543822", 0.6);
    }

    // Solid teak perimeter roof beams
    ctx.strokeStyle = "#6b4a2f";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(c.x - 24, c.y - 50);
    ctx.lineTo(c.x, c.y - 63);
    ctx.lineTo(c.x + 24, c.y - 50);
    ctx.lineTo(c.x, c.y - 37);
    ctx.closePath();
    ctx.stroke();

    // Draped linen/canvas canopy with soft curved pitched peak & fabric folds
    const cg = ctx.createLinearGradient(c.x - 30, c.y - 70, c.x + 30, c.y - 34);
    cg.addColorStop(0, shade(col, 0.1));
    cg.addColorStop(0.5, col);
    cg.addColorStop(1, shade(col, -0.16));
    ctx.beginPath();
    ctx.moveTo(c.x - 29, c.y - 49);
    ctx.quadraticCurveTo(c.x - 14, c.y - 60, c.x, c.y - 68);
    ctx.quadraticCurveTo(c.x + 14, c.y - 60, c.x + 29, c.y - 49);
    ctx.quadraticCurveTo(c.x + 14, c.y - 41, c.x, c.y - 34);
    ctx.quadraticCurveTo(c.x - 14, c.y - 41, c.x - 29, c.y - 49);
    ctx.closePath();
    ctx.fillStyle = cg;
    ctx.fill();

    // Soft draped fabric fold ribs from apex
    ctx.strokeStyle = "rgba(120,100,75,0.22)";
    ctx.lineWidth = 1.0;
    for (const [ex, ey] of [[-18, -42], [-6, -37], [6, -37], [18, -42]] as const) {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 68);
      ctx.quadraticCurveTo(c.x + ex * 0.55, c.y - 54, c.x + ex, c.y + ey);
      ctx.stroke();
    }

    // Scalloped draped valence overhang along front two edges
    ctx.beginPath();
    ctx.moveTo(c.x - 29, c.y - 49);
    ctx.quadraticCurveTo(c.x - 14, c.y - 41, c.x, c.y - 34);
    ctx.quadraticCurveTo(c.x + 14, c.y - 41, c.x + 29, c.y - 49);
    ctx.lineTo(c.x + 29, c.y - 42);
    ctx.quadraticCurveTo(c.x + 15, c.y - 33, c.x, c.y - 27);
    ctx.quadraticCurveTo(c.x - 15, c.y - 33, c.x - 29, c.y - 42);
    ctx.closePath();
    ctx.fillStyle = shade(col, -0.2);
    ctx.fill();
  }

  const runs: [[number, number], [number, number]][] = [[[1, 7.5], [1.5, 5]], [[12.6, 8], [12.5, 5]], [[2, 9.5], [4, 10.8]]];
  for (const [a, b] of runs) {
    const pa = gridToWorld(a[0], a[1]);
    const pb = gridToWorld(b[0], b[1]);
    ctx.strokeStyle = "rgba(30,41,59,0.5)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y - 49);
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 36, pb.x, pb.y - 44);
    ctx.stroke();
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 - 36;
      const lx = (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * mx + u * u * pb.x;
      const ly = (1 - u) * (1 - u) * (pa.y - 49) + 2 * (1 - u) * u * my + u * u * (pb.y - 44);
      glow(ctx, lx, ly + 2.5, 9, "#f5d38c", 0.42);
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(lx, ly + 2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!miami) {
    for (const [gx, gy] of [[3.5, 9.6], [9.5, 9.6]] as const) {
      const c = gridToWorld(gx, gy);
      contactShadow(ctx, c.x, c.y + 2, 16, 8, 0.28);
      ctx.strokeStyle = "#785738";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - 56);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 32, c.y - 50);
      ctx.quadraticCurveTo(c.x, c.y - 76, c.x + 32, c.y - 50);
      ctx.quadraticCurveTo(c.x, c.y - 43, c.x - 32, c.y - 50);
      ctx.closePath();
      ctx.fillStyle = "#f2ece1";
      ctx.fill();
      ctx.fillStyle = "#356d8c";
      ctx.beginPath();
      ctx.moveTo(c.x - 11, c.y - 49);
      ctx.quadraticCurveTo(c.x - 5, c.y - 67, c.x, c.y - 64);
      ctx.lineTo(c.x + 9, c.y - 48);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawUndergroundDressing(ctx: CanvasRenderingContext2D, layout: SceneLayout, tileSet: Set<string>, theme: DioramaTheme, time: number, pulse: number) {
  const germany = theme.style === "berlin";
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const door = layout.doorTile ?? { x: 0, y: 3 };
  const palette = germany ? ["#5f5aa2", "#2d7d8f", "#8a4f6b", "#4e6285", "#9c8549"] : ["#8a4e5e", "#9e6b3f", "#4a786d", "#8c7a4e", "#635a7d"];

  for (const t of layout.tiles) {
    const c = gridToWorld(t.x, t.y);
    const edges: { side: "NW" | "NE"; idx: number; x0: number; y0: number; x1: number; y1: number }[] = [];
    if (!tileSet.has(t.x - 1 + "," + t.y)) edges.push({ side: "NW", idx: t.y, x0: c.x - hw, y0: c.y, x1: c.x, y1: c.y - hh });
    if (!tileSet.has(t.x + "," + (t.y - 1))) edges.push({ side: "NE", idx: t.x, x0: c.x, y0: c.y - hh, x1: c.x + hw, y1: c.y });
    for (const e of edges) {
      const lerp = (u: number) => ({ x: e.x0 + (e.x1 - e.x0) * u, y: e.y0 + (e.y1 - e.y0) * u });
      const quad = (u0: number, u1: number, h0: number, h1: number) => {
        const p0 = lerp(u0), p1 = lerp(u1);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - h0);
        ctx.lineTo(p1.x, p1.y - h0);
        ctx.lineTo(p1.x, p1.y - h1);
        ctx.lineTo(p0.x, p0.y - h1);
        ctx.closePath();
      };

      for (const fh of [34, 68]) {
        const p0 = lerp(0), p1 = lerp(1);
        ctx.strokeStyle = "rgba(0,0,0,0.18)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - fh);
        ctx.lineTo(p1.x, p1.y - fh);
        ctx.stroke();
      }
      const pm = lerp(0.5);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.arc(pm.x, pm.y - 52, 1.3, 0, Math.PI * 2);
      ctx.fill();

      for (const [h, col, hi] of [[WALL_H - 8, "#525b6b", "#8a96a8"], [WALL_H - 14, "#3e4654", "#6b778a"]] as [number, string, string][]) {
        const p0 = lerp(0), p1 = lerp(1);
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - h);
        ctx.lineTo(p1.x, p1.y - h);
        ctx.stroke();
        ctx.strokeStyle = hi;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - h - 1);
        ctx.lineTo(p1.x, p1.y - h - 1);
        ctx.stroke();
      }

      if (e.side === "NW" && e.idx === door.y) {
        quad(0.12, 0.88, 0, 76);
        ctx.fillStyle = "#262d38";
        ctx.fill();
        quad(0.19, 0.81, 1, 71);
        ctx.fillStyle = "#475263";
        ctx.fill();
        quad(0.22, 0.78, 65, 69);
        ctx.fillStyle = "#6c798c";
        ctx.fill();
        for (const [u, h] of [[0.26, 8], [0.74, 8], [0.26, 61], [0.74, 61]] as const) {
          const p = lerp(u);
          ctx.fillStyle = "#9aa6b8";
          ctx.beginPath();
          ctx.arc(p.x, p.y - h, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        const hb = lerp(0.66);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hb.x, hb.y - 26);
        ctx.lineTo(hb.x, hb.y - 38);
        ctx.stroke();
        continue;
      }

      if (e.idx % 3 === 1) {
        const p0 = lerp(0.12), p1 = lerp(0.88), pm2 = lerp(0.5);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - 4);
        ctx.lineTo(p0.x, p0.y - 52);
        ctx.quadraticCurveTo(pm2.x, pm2.y - 90, p1.x, p1.y - 52);
        ctx.lineTo(p1.x, p1.y - 4);
        ctx.closePath();
        const ag = ctx.createLinearGradient(pm2.x, pm2.y - 90, pm2.x, pm2.y - 4);
        ag.addColorStop(0, "rgba(10,12,20,0.68)");
        ag.addColorStop(1, "rgba(18,20,30,0.38)");
        ctx.fillStyle = ag;
        ctx.fill();
        ctx.strokeStyle = "rgba(203,213,225,0.14)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (e.idx % 2 === 0 && e.idx !== 0) {
        const col = palette[(e.idx + (e.side === "NE" ? 2 : 0)) % palette.length];
        const col2 = palette[(e.idx + 3) % palette.length];
        ctx.save();
        ctx.globalAlpha = 0.42;
        quad(0.18, 0.56, 22, 54);
        ctx.fillStyle = col;
        ctx.fill();
        quad(0.46, 0.82, 16, 40);
        ctx.fillStyle = col2;
        ctx.fill();
        ctx.globalAlpha = 0.34;
        const s0 = lerp(0.16), s1 = lerp(0.84);
        ctx.strokeStyle = "#d8dee9";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y - 26);
        ctx.lineTo(s1.x, s1.y - 44);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const pillars: [number, number][] = germany ? [[1, 1], [12, 1]] : [[1, 1], [12, 1], [12, 6]];
  for (const [px, py] of pillars) {
    if (!tileSet.has(px + "," + py)) continue;
    const c = gridToWorld(px, py);
    softShadow(ctx, c.x, c.y + 3, 18, 9, 0.36);
    isoBox(ctx, c.x, c.y, 19, 11.5, germany ? 98 : 84, "#6b6e78", "#474a54", "#555863");
  }

  for (const sx of [3, 10]) {
    const c = gridToWorld(sx, 1);
    softShadow(ctx, c.x, c.y + 4, 25, 13, 0.45);
    const thump = 1 + pulse * 0.18;
    isoBox(ctx, c.x, c.y, 38, 22, 34, "#242834", "#12151e", "#191d29", "rgba(255,255,255,0.06)");
    isoBox(ctx, c.x, c.y - 34, 34, 20, 28, "#2a2f3d", "#151822", "#1d2230", "rgba(255,255,255,0.06)");
    isoBox(ctx, c.x, c.y - 62, 30, 18, 20, "#313747", "#191d29", "#222736", "rgba(255,255,255,0.08)");
    for (const h of [17, 48, 72]) {
      const r = h === 17 ? 7.5 : h === 48 ? 6.0 : 4.2;
      drawCone(ctx, c.x, c.y, 34, 20, 0, 0, h, r * thump, alpha(theme.neonA, 0.45), "#3b4252");
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const rigs = [gridToWorld(4.5, 1.5), gridToWorld(6.5, 1.2), gridToWorld(8.5, 1.5)];
  rigs.forEach((p, i) => {
    const sway = Math.sin(time * 0.8 + i * 2.1) * 38;
    const col = i === 1 ? theme.neonB : theme.neonA;
    for (const [spread, op] of [[56, 0.08 + pulse * 0.05], [26, 0.14 + pulse * 0.07]] as const) {
      const g = ctx.createLinearGradient(p.x, p.y - 108, p.x + sway, p.y + 84);
      g.addColorStop(0, alpha(col, op));
      g.addColorStop(0.6, alpha(col, op * 0.35));
      g.addColorStop(1, alpha(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x - 3, p.y - 108);
      ctx.lineTo(p.x + 3, p.y - 108);
      ctx.lineTo(p.x + sway + spread, p.y + 84);
      ctx.lineTo(p.x + sway - spread, p.y + 84);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawUndergroundHaze(ctx: CanvasRenderingContext2D, w: number, h: number, theme: DioramaTheme, time: number) {
  ctx.save();
  const g = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.1, w * 0.5, h * 0.5, w * 0.65);
  g.addColorStop(0, alpha(theme.neonA, 0.035 + 0.015 * Math.sin(time * 1.1)));
  g.addColorStop(0.55, alpha(theme.neonB, 0.025));
  g.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}


// ---------- Visible Stage Queue Line ----------
function drawStageQueue(ctx: CanvasRenderingContext2D, layout: SceneLayout, opts: RenderOptions) {
  const spots = layout.queueSpots ?? [];
  if (spots.length === 0) return;
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const accent = venue?.accentColor ?? "#38bdf8";
  const secondary = venue?.secondaryColor ?? "#f59e0b";
  const queuedCount = opts.stageQueueIds?.length ?? 0;

  ctx.save();
  ctx.strokeStyle = alpha(accent, 0.55);
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  for (let i = spots.length - 1; i >= 0; i--) {
    const pt = gridToWorld(spots[i].x, spots[i].y);
    if (i === spots.length - 1) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  if (layout.stageSpot) {
    const st = gridToWorld(layout.stageSpot.x - 1.2, layout.stageSpot.y + 0.35);
    ctx.lineTo(st.x, st.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  const postCoords = spots.map((sp) => gridToWorld(sp.x, sp.y + 0.48));
  ctx.strokeStyle = "#b91c1c";
  ctx.lineWidth = 2.6;
  for (let i = 0; i < postCoords.length - 1; i++) {
    const a = postCoords[i];
    const b = postCoords[i + 1];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 14);
    ctx.quadraticCurveTo(mx, my - 11, b.x, b.y - 14);
    ctx.stroke();
  }
  for (const pt of postCoords) {
    contactShadow(ctx, pt.x, pt.y + 1, 5, 2.6, 0.4);
    ctx.fillStyle = "#1f2937";
    ellipse(ctx, pt.x, pt.y, 4.2, 2.2);
    ctx.fill();
    ctx.strokeStyle = "#e5b869";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x, pt.y - 15);
    ctx.stroke();
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 16, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  spots.forEach((sp, idx) => {
    const pt = gridToWorld(sp.x, sp.y);
    const occupied = idx < queuedCount;
    ellipse(ctx, pt.x, pt.y, 17, 9);
    ctx.fillStyle = occupied ? alpha(secondary, 0.28) : alpha(accent, 0.16);
    ctx.fill();
    ctx.strokeStyle = occupied ? alpha(secondary, 0.85) : alpha(accent, 0.65);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = "800 10px -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1), pt.x, pt.y);
  });

  const lblPt = gridToWorld(spots[spots.length - 1].x - 0.1, spots[spots.length - 1].y + 0.95);
  rr(ctx, lblPt.x - 46, lblPt.y - 9, 92, 17, 8);
  ctx.fillStyle = "rgba(10, 15, 28, 0.82)";
  ctx.fill();
  ctx.strokeStyle = alpha(accent, 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = "700 8.5px -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("STAGE QUEUE →", lblPt.x, lblPt.y - 0.5);
  ctx.restore();
}

// ---------- Original City Signage, Billboards & Architectural Dressing ----------
function drawVenueSignageAndDressing(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  venue: VenueInfo,
  theme: DioramaTheme,
  time: number,
  pulse: number
) {
  ctx.save();

  const signCenter = gridToWorld(8.5, -0.55);
  const sx = signCenter.x;
  const sy = signCenter.y - 106;
  const mainText = venue.signage[0];
  const subText = venue.signage[1];

  ctx.font = "800 12px -apple-system, Segoe UI, Roboto, sans-serif";
  const mainW = ctx.measureText(mainText).width;
  ctx.font = "700 9px -apple-system, Segoe UI, Roboto, sans-serif";
  const subW = ctx.measureText(subText).width;
  const boxW = Math.max(mainW, subW) + 38;
  const boxH = 40;

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 3.2;
  for (const dx of [-boxW * 0.34, boxW * 0.34]) {
    ctx.beginPath();
    ctx.moveTo(sx + dx, sy + boxH / 2);
    ctx.lineTo(sx + dx, sy + boxH / 2 + 44);
    ctx.stroke();
  }

  glow(ctx, sx, sy, boxW * 0.55, venue.accentColor, 0.22 + pulse * 0.1);

  rr(ctx, sx - boxW / 2, sy - boxH / 2, boxW, boxH, 9);
  ctx.fillStyle = "rgba(11, 16, 28, 0.94)";
  ctx.fill();
  ctx.strokeStyle = venue.accentColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  rr(ctx, sx - boxW / 2 + 3, sy - boxH / 2 + 3, boxW - 6, boxH - 6, 6);
  ctx.strokeStyle = alpha(venue.secondaryColor, 0.55);
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = "800 11.5px -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mainText, sx, sy - 6.5);

  ctx.font = "700 8.5px -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillStyle = venue.accentColor;
  ctx.fillText(subText, sx, sy + 9.5);

  if (venue.id === "bangkok-nightlife") {
    const pts = [1, 2.5, 4, 13, 14.5, 16].map((gx) => gridToWorld(gx, 0.1));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const bob = Math.sin(time * 2.1 + i) * 1.5;
      const col = i % 2 === 0 ? "#f59e0b" : "#ec4899";
      glow(ctx, p.x, p.y - 54 + bob, 22, col, 0.34);
      ellipse(ctx, p.x, p.y - 54 + bob, 6.5, 8.5);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const pool = gridToWorld(15, 8.5);
    glow(ctx, pool.x, pool.y - 8, 56, "#38bdf8", 0.18 + 0.06 * Math.sin(time * 2.2));
  } else if (venue.id === "berlin-underground") {
    const a = gridToWorld(2, 0.2);
    const b = gridToWorld(15, 0.2);
    trussBeam(ctx, { x: a.x, y: a.y - 108 }, { x: b.x, y: b.y - 108 }, 5, "#475569");
    for (const gx of [4, 8.5, 13]) {
      const sp = gridToWorld(gx, 0.4);
      const col = gx === 8.5 ? "#f59e0b" : "#22d3ee";
      const g = ctx.createLinearGradient(sp.x, sp.y - 106, sp.x, sp.y + 42);
      g.addColorStop(0, alpha(col, 0.2 + pulse * 0.12));
      g.addColorStop(1, alpha(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sp.x - 5, sp.y - 106);
      ctx.lineTo(sp.x + 5, sp.y - 106);
      ctx.lineTo(sp.x + 32, sp.y + 42);
      ctx.lineTo(sp.x - 32, sp.y + 42);
      ctx.closePath();
      ctx.fill();
    }
  } else if (venue.id === "ibiza-superclub" || venue.id === "mexico-city-roma-plaza") {
    const archCol = venue.id === "ibiza-superclub" ? "#f1ece3" : "#c7aa82";
    const archStroke = venue.id === "ibiza-superclub" ? "#d6cbb8" : "#9c7e57";
    for (const gx of [2.5, 14.5]) {
      const p = gridToWorld(gx, 0.6);
      ctx.fillStyle = archCol;
      ctx.strokeStyle = archStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - 20, p.y);
      ctx.lineTo(p.x - 20, p.y - 54);
      ctx.arc(p.x, p.y - 54, 20, Math.PI, 0);
      ctx.lineTo(p.x + 20, p.y);
      ctx.lineTo(p.x + 12, p.y);
      ctx.lineTo(p.x + 12, p.y - 48);
      ctx.arc(p.x, p.y - 48, 12, 0, Math.PI, true);
      ctx.lineTo(p.x - 12, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (venue.id === "rio-carnival") {
    const colors = ["#10b981", "#facc15", "#06b6d4", "#f97316"];
    for (const span of [[1, 5.2], [11.8, 16]] as const) {
      const p0 = gridToWorld(span[0], 0.3);
      const p1 = gridToWorld(span[1], 0.3);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - 68);
      ctx.quadraticCurveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - 48, p1.x, p1.y - 68);
      ctx.stroke();
      for (let i = 1; i <= 7; i++) {
        const u = i / 8;
        const bx = p0.x + (p1.x - p0.x) * u;
        const by = p0.y + (p1.y - p0.y) * u - 68 + Math.sin(u * Math.PI) * 10;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(bx - 5, by);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx, by + 11);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (venue.id === "nyc-boroughs") {
    for (const gx of [2, 3.6, 13.4, 15]) {
      const p = gridToWorld(gx, 0.25);
      rr(ctx, p.x - 16, p.y - 72, 32, 42, 3);
      ctx.fillStyle = "#2b1c15";
      ctx.fill();
      ctx.strokeStyle = "#c49a62";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      for (let r = 0; r < 3; r++) {
        const ry = p.y - 64 + r * 13;
        ctx.fillStyle = "#111827";
        ctx.fillRect(p.x - 13, ry, 26, 8);
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = k % 2 === 0 ? "#f59e0b" : "#38bdf8";
          ctx.fillRect(p.x - 11 + k * 5, ry + 1, 2.5, 6);
        }
      }
    }
  } else if (venue.id === "las-vegas-strip") {
    const pillars: [number, number, string][] = [
      [4.5, 5.5, "#06b6d4"],
      [12.5, 5.5, "#d946ef"],
      [5.5, 10.2, "#d946ef"],
      [11.5, 10.2, "#06b6d4"]
    ];
    for (const [gx, gy, col] of pillars) {
      const p = gridToWorld(gx, gy);
      isoBeveledBox(ctx, p.x, p.y, 12, 7, 68, "#262c42", "#141826", "#101420", 1);
      ctx.fillStyle = alpha(col, 0.85 + 0.15 * Math.sin(time * 3 + gx));
      ctx.fillRect(p.x - 2, p.y - 62, 4, 54);
      glow(ctx, p.x, p.y - 36, 26, col, 0.24 + pulse * 0.1);
    }
  } else if (venue.id === "tokyo-shibuya-sky") {
    for (const [gx, col] of [[13.5, "#7c3f2c"], [15.5, "#475569"]] as const) {
      const p = gridToWorld(gx, -0.3);
      ctx.fillStyle = col;
      ctx.fillRect(p.x - 18, p.y - 92, 36, 62);
      ctx.fillRect(p.x - 12, p.y - 102, 24, 10);
      ctx.fillRect(p.x - 6, p.y - 110, 12, 8);
      ctx.fillStyle = "#fde68a";
      for (const dx of [-10, 3]) {
        ctx.fillRect(p.x + dx, p.y - 82, 7, 11);
        ctx.fillRect(p.x + dx, p.y - 64, 7, 11);
      }
    }
    const p0 = gridToWorld(1, 0.2);
    const p1 = gridToWorld(5.2, 0.2);
    for (let i = 1; i <= 6; i++) {
      const u = i / 7;
      const bx = p0.x + (p1.x - p0.x) * u;
      const by = p0.y + (p1.y - p0.y) * u - 58;
      ctx.fillStyle = i % 2 === 0 ? "#f97316" : "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.lineTo(bx + 5, by);
      ctx.lineTo(bx, by + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (venue.id === "miami-wynwood") {
    for (const [gx, gy] of [[2.2, 0.5], [14.5, 0.5]] as const) {
      const p = gridToWorld(gx, gy);
      rr(ctx, p.x - 28, p.y - 64, 56, 42, 4);
      ctx.fillStyle = "#111827";
      ctx.fill();
      ctx.strokeStyle = "#ec4899";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#06b6d4";
      ctx.beginPath();
      ctx.moveTo(p.x - 24, p.y - 26);
      ctx.lineTo(p.x - 4, p.y - 58);
      ctx.lineTo(p.x + 12, p.y - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(p.x + 12, p.y - 46, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ec4899";
      ctx.fillRect(p.x - 22, p.y - 36, 44, 5);
    }
  } else if (venue.id === "seoul-hongdae-night") {
    const spans: [[number, number], [number, number]][] = [
      [[1, 1], [15, 2]],
      [[1, 4], [15, 5]],
      [[2, 8], [14, 9]]
    ];
    for (const [aG, bG] of spans) {
      const a = gridToWorld(aG[0], aG[1]);
      const b = gridToWorld(bG[0], bG[1]);
      ctx.strokeStyle = "rgba(253, 224, 71, 0.25)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 84);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 66, b.x, b.y - 84);
      ctx.stroke();
      for (let i = 1; i <= 7; i++) {
        const u = i / 8;
        const lx = a.x + (b.x - a.x) * u;
        const ly = a.y + (b.y - a.y) * u - 84 + Math.sin(u * Math.PI) * 9;
        glow(ctx, lx, ly, 12, "#fbbf24", 0.36 + 0.08 * Math.sin(time * 2.2 + i));
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 6; i++) {
      const gx = 7.4 + (i % 3) * 1.1;
      const gy = 6.6 + Math.floor(i / 3) * 1.5;
      const p = gridToWorld(gx, gy);
      const lift = ((time * 14 + i * 11) % 34);
      const alphaSteam = Math.sin((lift / 34) * Math.PI) * 0.24;
      ellipse(ctx, p.x + Math.sin(time * 1.5 + i) * 6, p.y - 6 - lift, 14 + lift * 0.25, 7 + lift * 0.12);
      ctx.fillStyle = "rgba(153, 246, 228, " + alphaSteam.toFixed(3) + ")";
      ctx.fill();
    }
  }

  void layout;
  void theme;
  ctx.restore();
}

function drawCityBackdropAccents(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, venueId: string) {
  ctx.save();
  if (venueId === "bangkok-nightlife") {
    ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
    for (const rx of [0.16, 0.84]) {
      const bx = w * rx;
      const by = h * 0.56;
      ctx.beginPath();
      ctx.moveTo(bx - 16, by);
      ctx.lineTo(bx - 6, by - 46);
      ctx.lineTo(bx, by - 72);
      ctx.lineTo(bx + 6, by - 46);
      ctx.lineTo(bx + 16, by);
      ctx.closePath();
      ctx.fill();
    }
  } else if (venueId === "rio-carnival") {
    ctx.fillStyle = "rgba(15, 42, 62, 0.72)";
    ctx.beginPath();
    ctx.moveTo(w * 0.72, h * 0.52);
    ctx.quadraticCurveTo(w * 0.81, h * 0.28, w * 0.88, h * 0.52);
    ctx.closePath();
    ctx.fill();
  } else if (venueId === "las-vegas-strip") {
    for (const rx of [0.22, 0.78]) {
      const sx = w * rx;
      const sway = Math.sin(time * 0.6 + rx * 10) * 50;
      const g = ctx.createLinearGradient(sx, h * 0.65, sx + sway, 0);
      g.addColorStop(0, "rgba(217, 70, 239, 0.16)");
      g.addColorStop(1, "rgba(6, 182, 212, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - 6, h * 0.65);
      ctx.lineTo(sx + 6, h * 0.65);
      ctx.lineTo(sx + sway + 36, 0);
      ctx.lineTo(sx + sway - 36, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
