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
  PlacedFurniture,
  RoomShapeId,
  VenueInfo,
  VoteBadge
} from "@studiofeed/shared";
import { SceneLayout, VenueProp } from "../data/WorldLayouts";
import { drawChibiCharacter } from "./ChibiCharacter";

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
  action?: CharacterAction;
  actionTime?: number;
  beatPulse?: number;
  emote?: { id: EmoteId; age: number };
  voteBadge?: { kind: VoteBadge; age: number };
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
  placementGhost?: { itemId: string; x: number; y: number; rotation: number; valid: boolean } | null;
  targetMarker?: { x: number; y: number; t: number } | null;
  highlightDesk?: boolean;
  /** Pointer is hovering the exit door / gate. */
  doorHover?: boolean;
  liveTrackTitle?: string | null;
}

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
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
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
  if (v0 && v0.vibe === "rooftop") {
    drawCelCity(ctx, w, h, opts.time, v0.id === "la-rooftop" ? "la" : "ny");
    return;
  }
  if (v0 && v0.vibe === "beach") {
    drawCelBeachBackdrop(ctx, w, h, opts.time, v0.id === "monaco-beach");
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
  if (venue && venue.vibe === "rooftop") {
    const isLA = venue.id === "la-rooftop";
    const baseY = h * 0.88;
    // Distant haze horizon
    const haze = ctx.createLinearGradient(0, h * 0.42, 0, h);
    haze.addColorStop(0, "rgba(0,0,0,0)");
    haze.addColorStop(0.55, isLA ? "rgba(251,146,60,0.16)" : "rgba(56,189,248,0.14)");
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
  style: "ny" | "la" | "miami" | "monaco" | "berlin" | "seattle" | "tokyo" | "korea" | "private";
}

function getTheme(opts: RenderOptions): DioramaTheme {
  if (opts.scene.type === "private") {
    return {
      wallLeft: "#333d52",
      wallRight: "#262e40",
      wallCap: "#4d5973",
      baseboard: "#64748b",
      slabLeft: "#1e2433",
      slabRight: "#141925",
      floorA: "#3c4559",
      floorB: "#333b4d",
      accentFloor: "#475569",
      windowSkyTop: "#0f172a",
      windowSkyBot: "#1e3a5f",
      neonA: "#38bdf8",
      neonB: "#fbbf24",
      style: "private"
    };
  }
  const v = opts.scene.venue;
  switch (v.id) {
    case "tokyo-lounge":
      return {
        wallLeft: "#231b3d",
        wallRight: "#18132c",
        wallCap: "#3c2d63",
        baseboard: "#22d3ee",
        slabLeft: "#171c2b",
        slabRight: "#0f131f",
        floorA: "#223045",
        floorB: "#1a2538",
        accentFloor: "#27374f",
        windowSkyTop: "#090d24",
        windowSkyBot: "#311a5c",
        neonA: "#22d3ee",
        neonB: "#d946ef",
        style: "tokyo"
      };
    case "korea-loft":
      return {
        wallLeft: "#4d566b",
        wallRight: "#3b4354",
        wallCap: "#737c91",
        baseboard: "#d4a359",
        slabLeft: "#2b303d",
        slabRight: "#1d212b",
        floorA: "#3d4a5e",
        floorB: "#333f52",
        accentFloor: "#856845",
        windowSkyTop: "#f59e0b",
        windowSkyBot: "#fde68a",
        neonA: "#fbbf24",
        neonB: "#14b8a6",
        style: "korea"
      };
    case "ny-rooftop":
      return {
        wallLeft: "#323b4f",
        wallRight: "#262d3d",
        wallCap: "#525f7a",
        baseboard: "#94a3b8",
        slabLeft: "#222736",
        slabRight: "#171b26",
        floorA: "#343b4f",
        floorB: "#2b3142",
        accentFloor: "#475569",
        windowSkyTop: "#0b132b",
        windowSkyBot: "#312e81",
        neonA: "#38bdf8",
        neonB: "#f59e0b",
        style: "ny"
      };
    case "la-rooftop":
      return {
        wallLeft: "#8a5a3b",
        wallRight: "#6e462d",
        wallCap: "#b5825e",
        baseboard: "#d4a373",
        slabLeft: "#4a3328",
        slabRight: "#36241b",
        floorA: "#9c7248",
        floorB: "#8f673f",
        accentFloor: "#b88c5c",
        windowSkyTop: "#312e81",
        windowSkyBot: "#f97316",
        neonA: "#fb923c",
        neonB: "#38bdf8",
        style: "la"
      };
    case "miami-beach":
      return {
        wallLeft: "#2a7b8c",
        wallRight: "#1f5f6e",
        wallCap: "#5ec2d1",
        baseboard: "#f3d5a5",
        slabLeft: "#9e7b4f",
        slabRight: "#7d5f3b",
        floorA: "#e6c796",
        floorB: "#dbb984",
        accentFloor: "#c49a62",
        windowSkyTop: "#0284c7",
        windowSkyBot: "#67e8f9",
        neonA: "#22d3ee",
        neonB: "#fbbf24",
        style: "miami"
      };
    case "monaco-beach":
      return {
        wallLeft: "#8c897d",
        wallRight: "#706d63",
        wallCap: "#c7c3b5",
        baseboard: "#d4af37",
        slabLeft: "#59564e",
        slabRight: "#42403a",
        floorA: "#dcd6c8",
        floorB: "#cfc9b8",
        accentFloor: "#b5a689",
        windowSkyTop: "#0369a1",
        windowSkyBot: "#7dd3fc",
        neonA: "#eab308",
        neonB: "#38bdf8",
        style: "monaco"
      };
    case "germany-underground":
      return {
        wallLeft: "#6d6f7a",
        wallRight: "#565864",
        wallCap: "#8b8d99",
        baseboard: "#22d3ee",
        floorA: "#5d5f6b",
        floorB: "#555762",
        accentFloor: "#66616f",
        slabLeft: "#3b3c46",
        slabRight: "#2c2d35",
        windowSkyTop: "#05070b",
        windowSkyBot: "#1e1b4b",
        neonA: "#22d3ee",
        neonB: "#a855f7",
        style: "berlin"
      };
    case "seattle-underground":
    default:
      return {
        wallLeft: "#8a8178",
        wallRight: "#6f675f",
        wallCap: "#a39a90",
        baseboard: "#5b544d",
        slabLeft: "#4a453f",
        slabRight: "#383430",
        floorA: "#7d766d",
        floorB: "#736c64",
        accentFloor: "#8c7a68",
        windowSkyTop: "#0b1412",
        windowSkyBot: "#1e3a34",
        neonA: "#10b981",
        neonB: "#f59e0b",
        style: "seattle"
      };
  }
}

// ---------- cutaway diorama back walls ----------
const WALL_H = 104;
const WALL_THICK = 9;
const SLAB_H = 18;

function drawDioramaWalls(ctx: CanvasRenderingContext2D, opts: RenderOptions, tileSet: Set<string>, theme: DioramaTheme) {
  const { layout, time, audioPulse: beatPulse } = opts;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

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

      // Main wall face
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, y1 - WALL_H, y0, [
        [0, shade(theme.wallLeft, 0.14)],
        [0.75, theme.wallLeft],
        [1, shade(theme.wallLeft, -0.22)]
      ]);
      ctx.fill();

      // Subtle architectural vertical seam
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.stroke();

      // Baseboard trim
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - 8);
      ctx.lineTo(x0, y0 - 8);
      ctx.closePath();
      ctx.fillStyle = alpha(theme.baseboard, 0.45);
      ctx.fill();

      // Top parapet / coping cap (extruded outward by WALL_THICK)
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x1 - WALL_THICK, y1 - WALL_H - WALL_THICK * 0.5);
      ctx.lineTo(x0 - WALL_THICK, y0 - WALL_H - WALL_THICK * 0.5);
      ctx.closePath();
      ctx.fillStyle = theme.wallCap;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Venue/room interior details along NW wall
      drawWallDetail(ctx, x0, y0, x1, y1, t.y, "NW", theme, time, beatPulse);
    }

    // NE wall face (runs along top-right edge of tile: from (cx, cy - hh) to (cx + hw, cy))
    if (!hasNE) {
      const x0 = c.x;
      const y0 = c.y - hh;
      const x1 = c.x + hw;
      const y1 = c.y;

      // Main wall face
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x0, y0 - WALL_H);
      ctx.closePath();
      ctx.fillStyle = vGrad(ctx, y0 - WALL_H, y1, [
        [0, shade(theme.wallRight, 0.12)],
        [0.75, theme.wallRight],
        [1, shade(theme.wallRight, -0.25)]
      ]);
      ctx.fill();

      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.stroke();

      // Baseboard trim
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - 8);
      ctx.lineTo(x0, y0 - 8);
      ctx.closePath();
      ctx.fillStyle = alpha(theme.baseboard, 0.38);
      ctx.fill();

      // Top coping cap
      ctx.beginPath();
      ctx.moveTo(x0, y0 - WALL_H);
      ctx.lineTo(x1, y1 - WALL_H);
      ctx.lineTo(x1 + WALL_THICK, y1 - WALL_H - WALL_THICK * 0.5);
      ctx.lineTo(x0 + WALL_THICK, y0 - WALL_H - WALL_THICK * 0.5);
      ctx.closePath();
      ctx.fillStyle = shade(theme.wallCap, -0.08);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Venue/room interior details along NE wall
      drawWallDetail(ctx, x0, y0, x1, y1, t.x, "NE", theme, time, beatPulse);
    }
  }
}


/** Draw a distinct framed architectural entrance doorway + transom glow + welcome threshold mat. */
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

  // Outer architectural door frame
  wallQuad(0.14, 0.86, 0, 72);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.strokeStyle = alpha(theme.wallCap, 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Solid hardwood / modern studio door leaf with subtle gradient
  const pm = lerp(0.5);
  wallQuad(0.22, 0.78, 1, 65);
  ctx.fillStyle = vGrad(ctx, pm.y - 65, pm.y - 1, [
    [0, theme.style === "tokyo" || theme.style === "berlin" ? "#334155" : "#92400e"],
    [1, theme.style === "tokyo" || theme.style === "berlin" ? "#1e293b" : "#5c260a"]
  ]);
  ctx.fill();

  // Inset door molding panels
  wallQuad(0.3, 0.7, 36, 58);
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  wallQuad(0.3, 0.7, 8, 30);
  ctx.stroke();

  // Brass / chrome door handle
  const handle = lerp(0.68);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(handle.x, handle.y - 29, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Illuminated entry transom light above door
  wallQuad(0.22, 0.78, 74, 82);
  ctx.fillStyle = alpha(theme.neonA, 0.88);
  ctx.fill();
  glow(ctx, pm.x, pm.y - 78, 26, theme.neonA, 0.42);

  // Welcome threshold mat on the floor directly in front of the doorway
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
  ctx.fillStyle = alpha(theme.neonB, 0.42);
  ctx.fill();
  ctx.strokeStyle = alpha(theme.neonA, 0.6);
  ctx.lineWidth = 1.2;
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

  if (theme.style === "tokyo" || theme.style === "berlin") {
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
      if (theme.style === "tokyo") {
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

  if (theme.style === "korea") {
    // Tall arched warm gallery windows casting golden hour sunset glow!
    if (idx % 2 === 1 && idx >= 1 && idx <= 11) {
      const p0 = lerp(0.14);
      const p1 = lerp(0.86);
      const pm = lerp(0.5);
      const h0 = 16;
      const h1 = WALL_H - 16;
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
    if (theme.style === "seattle") {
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

    // Recessed vista window
    if (idx % 3 === 1) {
      wallQuad(0.1, 0.9, 24, WALL_H - 18);
      const pm = lerp(0.5);
      ctx.fillStyle = vGrad(ctx, pm.y - (WALL_H - 18), pm.y - 24, [
        [0, theme.windowSkyTop],
        [1, theme.windowSkyBot]
      ]);
      ctx.fill();
      ctx.strokeStyle = alpha(theme.wallCap, 0.9);
      ctx.lineWidth = 2;
      ctx.stroke();

      if (theme.style === "ny") {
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
      } else if (theme.style === "miami" || theme.style === "monaco") {
        // Turquoise ocean horizon line inside window
        wallQuad(0.12, 0.88, 24, 42);
        ctx.fillStyle = theme.style === "miami" ? "#06b6d4" : "#0284c7";
        ctx.fill();
      } else if (theme.style === "la") {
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
function drawTiles(ctx: CanvasRenderingContext2D, opts: RenderOptions, tileSet: Set<string>, theme: DioramaTheme) {
  const { layout, time, audioPulse: beatPulse } = opts;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  const sorted = [...layout.tiles].sort((a, b) => a.x + a.y - (b.x + b.y));

  for (const t of sorted) {
    const c = gridToWorld(t.x, t.y);
    const alt = (t.x + t.y) % 2 === 0;
    const isStage = t.kind === "stage";
    const isWater = t.kind === "water";
    const isDance = t.kind === "dancefloor";
    const isAccent = t.kind === "accent";

    const hasSW = tileSet.has(t.x + "," + (t.y + 1)); // front-left neighbor
    const hasSE = tileSet.has((t.x + 1) + "," + t.y); // front-right neighbor

    const isRooftop = theme.style === "ny" || theme.style === "la";
    const dropH = isRooftop ? 168 : SLAB_H;

    // Extruded thick 3D diorama floor slab (or full multi-story building exterior facade on rooftops!)
    if (!hasSW) {
      ctx.beginPath();
      ctx.moveTo(c.x - hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + dropH);
      ctx.lineTo(c.x - hw, c.y + dropH);
      ctx.closePath();
      ctx.fillStyle = isRooftop
        ? vGrad(ctx, c.y, c.y + dropH, [
            [0, shade(theme.slabLeft, 0.22)],
            [0.14, theme.slabLeft],
            [1, shade(theme.slabLeft, -0.58)]
          ])
        : theme.slabLeft;
      ctx.fill();

      // Architectural cornice ledge
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = isRooftop ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(c.x - hw, c.y + 3);
      ctx.lineTo(c.x, c.y + hh + 3);
      ctx.stroke();

      // Multi-story exterior building windows & structural columns beneath rooftop terrace
      if (isRooftop) {
        ctx.strokeStyle = "rgba(0,0,0,0.3)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y);
        ctx.lineTo(c.x - hw, c.y + dropH);
        ctx.stroke();
        for (let floor = 0; floor < 4; floor++) {
          const fy = 26 + floor * 34;
          const lit = (t.x * 7 + floor * 3) % 4 !== 0;
          ctx.beginPath();
          ctx.moveTo(c.x - hw + 6, c.y + fy);
          ctx.lineTo(c.x - 6, c.y + hh + fy - 3);
          ctx.lineTo(c.x - 6, c.y + hh + fy + 16);
          ctx.lineTo(c.x - hw + 6, c.y + fy + 19);
          ctx.closePath();
          ctx.fillStyle = lit
            ? floor % 2 === 0
              ? "rgba(253, 224, 71, 0.45)"
              : "rgba(125, 211, 252, 0.35)"
            : "rgba(15, 23, 42, 0.65)";
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.12)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }
    if (!hasSE) {
      ctx.beginPath();
      ctx.moveTo(c.x + hw, c.y);
      ctx.lineTo(c.x, c.y + hh);
      ctx.lineTo(c.x, c.y + hh + dropH);
      ctx.lineTo(c.x + hw, c.y + dropH);
      ctx.closePath();
      ctx.fillStyle = isRooftop
        ? vGrad(ctx, c.y, c.y + dropH, [
            [0, shade(theme.slabRight, 0.18)],
            [0.14, theme.slabRight],
            [1, shade(theme.slabRight, -0.62)]
          ])
        : theme.slabRight;
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = isRooftop ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(c.x + hw, c.y + 3);
      ctx.lineTo(c.x, c.y + hh + 3);
      ctx.stroke();

      if (isRooftop) {
        ctx.strokeStyle = "rgba(0,0,0,0.34)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y);
        ctx.lineTo(c.x + hw, c.y + dropH);
        ctx.stroke();
        for (let floor = 0; floor < 4; floor++) {
          const fy = 26 + floor * 34;
          const lit = (t.y * 5 + floor * 2) % 3 !== 0;
          ctx.beginPath();
          ctx.moveTo(c.x + hw - 6, c.y + fy);
          ctx.lineTo(c.x + 6, c.y + hh + fy - 3);
          ctx.lineTo(c.x + 6, c.y + hh + fy + 16);
          ctx.lineTo(c.x + hw - 6, c.y + fy + 19);
          ctx.closePath();
          ctx.fillStyle = lit
            ? floor % 2 === 1
              ? "rgba(253, 224, 71, 0.35)"
              : "rgba(56, 189, 248, 0.28)"
            : "rgba(10, 15, 30, 0.72)";
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.1)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    if (t.kind === "ocean") {
      const wave = 0.5 + 0.5 * Math.sin(time * 1.8 + t.x * 0.7 + t.y * 0.5);
      const foam = t.y === 10;
      diamond(ctx, c.x, c.y, TILE_W, TILE_H);
      ctx.fillStyle = theme.style === "monaco" ? shade("#2f9fd0", wave * 0.12) : shade("#22a6c3", wave * 0.12);
      ctx.fill();
      ctx.strokeStyle = foam ? "rgba(255,255,255," + (0.55 + wave * 0.3) + ")" : "rgba(255,255,255," + (0.18 + wave * 0.25) + ")";
      ctx.lineWidth = foam ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x - 16, c.y + 1);
      ctx.quadraticCurveTo(c.x, c.y - 4 + wave * 3, c.x + 16, c.y + 1);
      ctx.stroke();
      continue;
    }
    if (t.kind === "sand" || t.kind === "deck") {
      diamond(ctx, c.x, c.y, TILE_W, TILE_H);
      if (t.kind === "sand") {
        ctx.fillStyle = alt ? "#f6dda8" : "#f1d49a";
        ctx.fill();
        ctx.fillStyle = "rgba(180,130,70,0.28)";
        ctx.fillRect(c.x - 8 + ((t.x * 7) % 9), c.y - 2 + ((t.y * 5) % 5), 1.8, 1.8);
        ctx.fillRect(c.x + 6 - ((t.y * 3) % 7), c.y + 3, 1.6, 1.6);
      } else if (theme.style === "monaco") {
        // sleek teak & limestone coastal terrace
        ctx.fillStyle = alt ? "#e9e2d2" : "#c9a06e";
        ctx.fill();
        ctx.strokeStyle = "rgba(120,90,50,0.18)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(c.x - 20, c.y);
        ctx.lineTo(c.x + 20, c.y);
        ctx.stroke();
      } else {
        // warm weathered boardwalk timber deck
        ctx.fillStyle = alt ? "#c8955a" : "#bd8a50";
        ctx.fill();
        ctx.strokeStyle = "rgba(90,55,25,0.28)";
        ctx.lineWidth = 1;
        for (const o of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 24, c.y + o - 6);
          ctx.lineTo(c.x + 8, c.y + o + 10);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 0.8;
      diamond(ctx, c.x, c.y, TILE_W, TILE_H);
      ctx.stroke();
      continue;
    }

    if (isWater) {
      // Sunken shimmering water / poolside pit
      diamond(ctx, c.x, c.y + 3, TILE_W, TILE_H);
      const wave = 0.5 + 0.5 * Math.sin(time * 2.3 + t.x * 0.9 + t.y * 0.7);
      const g = ctx.createLinearGradient(c.x - hw, c.y - hh, c.x + hw, c.y + hh);
      g.addColorStop(0, shade("#06b6d4", wave * 0.14));
      g.addColorStop(1, shade("#0369a1", -0.08 + wave * 0.1));
      ctx.fillStyle = g;
      ctx.fill();
      // Water caustic shimmer line
      ctx.strokeStyle = "rgba(224,242,254," + (0.28 + wave * 0.28) + ")";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(c.x - 10, c.y + 2);
      ctx.quadraticCurveTo(c.x, c.y - 1 + wave * 2, c.x + 12, c.y + 3);
      ctx.stroke();
      continue;
    }

    if (isStage) {
      isoBox(
        ctx,
        c.x,
        c.y,
        TILE_W,
        TILE_H,
        10,
        alt ? shade(theme.neonA, -0.58) : shade(theme.neonA, -0.66),
        shade(theme.neonA, -0.76),
        shade(theme.neonA, -0.82),
        alpha(theme.neonA, 0.35)
      );
      continue;
    }

    if (isDance) {
      // Glowing illuminated multi-color dancefloor tile!
      const palette = [theme.neonA, theme.neonB, "#fbbf24", "#34d399"];
      const idx = (t.x * 3 + t.y * 5 + Math.floor(time * 1.4)) % palette.length;
      const pulse = 0.28 + 0.22 * Math.sin(time * 3.2 + t.x + t.y) + beatPulse * 0.35;
      diamond(ctx, c.x, c.y, TILE_W - 2, TILE_H - 1);
      ctx.fillStyle = alt ? "#151c2e" : "#1c253b";
      ctx.fill();
      diamond(ctx, c.x, c.y, TILE_W - 8, TILE_H - 4);
      ctx.fillStyle = alpha(palette[idx], Math.min(0.82, pulse));
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
      continue;
    }

    // Normal or accent floor tile
    diamond(ctx, c.x, c.y, TILE_W, TILE_H);
    ctx.fillStyle = isAccent
      ? alt
        ? theme.accentFloor
        : shade(theme.accentFloor, -0.07)
      : alt
      ? theme.floorA
      : theme.floorB;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.065)";
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle parquet/wood grain on wooden/loft floors
    if ((theme.style === "la" || theme.style === "seattle" || theme.style === "private") && alt) {
      ctx.strokeStyle = "rgba(0,0,0,0.07)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(c.x - 14, c.y - 3);
      ctx.lineTo(c.x + 14, c.y + 4);
      ctx.stroke();
    }
  }
}

// ---------- venue props ----------
function drawStage(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.stageAccent : "#38bdf8";
  const secondary = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#f59e0b";
  const pulse = opts.audioPulse;

  // Overhead spotlight cones
  ctx.save();
  for (const dx of [-58, 0, 58]) {
    const g = ctx.createLinearGradient(c.x + dx, c.y - 125, c.x + dx * 0.4, c.y + 16);
    g.addColorStop(0, alpha(dx === 0 ? accent : secondary, 0.28 + pulse * 0.22));
    g.addColorStop(1, alpha(accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c.x + dx - 8, c.y - 125);
    ctx.lineTo(c.x + dx + 8, c.y - 125);
    ctx.lineTo(c.x + dx * 0.4 + 44, c.y + 16);
    ctx.lineTo(c.x + dx * 0.4 - 44, c.y + 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Illuminated stage steps in front
  isoBox(ctx, c.x, c.y + 20, 90, 26, 5, shade(accent, -0.35), "#0f172a", "#090d16", alpha(accent, 0.55));

  // DJ Booth desk
  softShadow(ctx, c.x, c.y - 6, 48, 22, 0.45);
  isoBox(ctx, c.x, c.y - 8, 86, 36, 30, "#1e293b", "#0f172a", "#172033", alpha(accent, 0.55));

  // Animated EQ LED bar across front of booth
  for (let i = 0; i < 8; i++) {
    const bx = c.x - 28 + i * 8;
    const by = c.y - 6 + i * 1.4;
    const barH = 5 + Math.abs(Math.sin(opts.time * 5 + i * 0.9)) * (9 + pulse * 10);
    ctx.fillStyle = i % 2 === 0 ? accent : secondary;
    ctx.fillRect(bx, by - barH, 4.5, barH);
  }

  // Dual turntables on top
  for (const dx of [-18, 18]) {
    ellipse(ctx, c.x + dx, c.y - 38, 10, 5.2);
    ctx.fillStyle = "#090d16";
    ctx.fill();
    ctx.strokeStyle = alpha(accent, 0.85);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ellipse(ctx, c.x + dx, c.y - 38, 3, 1.6);
    ctx.fillStyle = secondary;
    ctx.fill();
  }

  // Live banner pill above stage
  const label = opts.liveTrackTitle ? "♪ " + opts.liveTrackTitle : "STUDIOFEED LIVE STAGE";
  ctx.save();
  ctx.font = "700 10.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const tw = ctx.measureText(label).width;
  rr(ctx, c.x - tw / 2 - 12, c.y - 88, tw + 24, 21, 10);
  ctx.fillStyle = "rgba(15,23,42,0.88)";
  ctx.fill();
  ctx.strokeStyle = alpha(accent, 0.85);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, c.x, c.y - 77.5);
  ctx.restore();
}

function drawVenueSpeaker(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : "#22d3ee";
  softShadow(ctx, c.x, c.y + 4, 24, 12, 0.4);
  isoBox(ctx, c.x, c.y, 34, 20, 48, "#263042", "#141a26", "#1c2436", "rgba(255,255,255,0.12)");
  const thump = 1 + opts.audioPulse * 0.24;
  const face = faceFromDirection(p.facing ?? "SE");
  for (const h of [16, 34]) {
    if (facesViewer(face)) drawCone(ctx, c.x, c.y, 34, 20, face, 0, h, 6.5 * thump, alpha(accent, 0.85), accent);
  }
  if (!facesViewer(face)) drawFaceQuad(ctx, c.x, c.y, 34, 20, 0, -0.3, 0.3, 8, 16, "#0b1120");
}

function drawLounge(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const accent = venue ? venue.accentColor : "#38bdf8";
  const style = p.seat ?? "booth";
  const beach = venue?.id === "miami-beach" || venue?.id === "monaco-beach";
  const pal: SeatPalette = style === "lounger"
    ? { base: "#a16207", cushion: "#38bdf8", back: "#f8fafc", accent: "#fef3c7" }
    : beach
    ? { base: "#92400e", cushion: shade(accent, 0.05), back: accent, accent: "#fef3c7" }
    : {
        base: "#5b4636",
        cushion: venue?.id === "germany-underground" ? "#6d5bd0" : venue?.id === "seattle-underground" ? "#c2703f" : venue?.id === "korea-loft" ? "#3f9c8f" : venue?.id === "tokyo-lounge" ? "#d9568a" : shade(accent, 0.02),
        back: venue?.id === "germany-underground" ? "#7c6ae0" : venue?.id === "seattle-underground" ? "#d08050" : venue?.id === "korea-loft" ? "#4fb3a4" : venue?.id === "tokyo-lounge" ? "#e86a9c" : shade(accent, 0.18),
        accent: "#fde68a"
      };
  drawOrientedSeat(ctx, c.x, c.y, faceFromDirection(p.facing), style, pal);
}

function drawBar(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#fbbf24";
  softShadow(ctx, c.x, c.y + 4, 30, 15, 0.38);
  isoBox(ctx, c.x, c.y, 48, 26, 26, "#e2e8f0", "#334155", "#1e293b", alpha(accent, 0.45));
  // Illuminated under-counter strip
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(c.x - 22, c.y - 18);
  ctx.lineTo(c.x, c.y - 6);
  ctx.lineTo(c.x + 22, c.y - 18);
  ctx.stroke();
  // Studio drinks / espresso machine on bar
  isoBox(ctx, c.x - 6, c.y - 26, 12, 8, 10, "#cbd5e1", "#64748b", "#475569");
  glow(ctx, c.x + 8, c.y - 30, 16, accent, 0.35);
}

function drawPalm(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  softShadow(ctx, c.x, c.y + 4, 24, 12, 0.32);
  // Planter pot
  isoBox(ctx, c.x, c.y, 24, 14, 14, "#b45309", "#7c2d12", "#9a3412");
  const sway = Math.sin(opts.time * 1.4 + p.x) * 3;
  // Curved trunk
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 12);
  ctx.quadraticCurveTo(c.x + 4 + sway * 0.4, c.y - 42, c.x + sway, c.y - 70);
  ctx.stroke();
  // Lush palm fronds
  const topX = c.x + sway;
  const topY = c.y - 70;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const fx = topX + Math.cos(ang) * 28;
    const fy = topY + Math.sin(ang) * 14 + 6;
    ctx.strokeStyle = i % 2 === 0 ? "#16a34a" : "#22c55e";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo((topX + fx) / 2, topY - 10, fx, fy);
    ctx.stroke();
  }
}

function drawVenueLamp(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#fde68a";
  softShadow(ctx, c.x, c.y + 4, 18, 9, 0.3);
  isoBox(ctx, c.x, c.y, 16, 10, 6, "#475569", "#1e293b", "#334155");
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 6);
  ctx.lineTo(c.x, c.y - 52);
  ctx.stroke();
  glow(ctx, c.x, c.y - 56, 38, accent, 0.45 + opts.audioPulse * 0.15);
  isoBox(ctx, c.x, c.y - 48, 16, 10, 12, "#fef9c3", accent, shade(accent, -0.15));
}

function drawVenuePlant(ctx: CanvasRenderingContext2D, p: VenueProp) {
  const c = gridToWorld(p.x, p.y);
  softShadow(ctx, c.x, c.y + 4, 18, 9, 0.3);
  isoBox(ctx, c.x, c.y, 20, 12, 14, "#92400e", "#78350f", "#5c2d0e");
  const leaves: [number, number, number, number, string][] = [
    [-9, -22, 10, 6, "#15803d"],
    [9, -22, 10, 6, "#16a34a"],
    [0, -30, 11, 7, "#22c55e"],
    [-6, -34, 8, 5, "#4ade80"],
    [7, -33, 8, 5, "#16a34a"]
  ];
  for (const [dx, dy, rx, ry, col] of leaves) {
    ellipse(ctx, c.x + dx, c.y + dy, rx, ry);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "#052e16";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawDeskPc(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  softShadow(ctx, c.x, c.y + 5, 32, 16, 0.42);
  // Warm walnut studio desk
  isoBox(ctx, c.x - 14, c.y + 1, 8, 6, 20, "#334155", "#1e293b", "#0f172a");
  isoBox(ctx, c.x + 14, c.y + 1, 8, 6, 20, "#334155", "#1e293b", "#0f172a");
  isoBox(ctx, c.x, c.y - 18, 52, 28, 6, "#b45309", "#78350f", "#92400e", "rgba(255,255,255,0.18)");
  // Studio monitor display + MIDI keyboard
  isoBox(ctx, c.x - 4, c.y - 24, 24, 6, 18, "#334155", "#0f172a", "#1e293b");
  drawFaceQuad(ctx, c.x - 4, c.y - 24, 24, 6, 0, -0.8, 0.8, 3, 15, "#0ea5e9");
  // Mini DAW waveform bars
  for (let i = 0; i < 5; i++) {
    const bh = 2 + Math.abs(Math.sin(opts.time * 4 + i)) * 6;
    ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#34d399";
    const wp = facePoint(c.x - 4, c.y - 24, 24, 6, 0, -0.6 + i * 0.28, 4);
    ctx.fillRect(wp.x, wp.y - bh, 2, bh);
  }
  glow(ctx, c.x - 4, c.y - 34, 28, "#38bdf8", 0.35);
  // Compact MIDI keyboard on desk
  isoBox(ctx, c.x + 8, c.y - 23, 18, 10, 3, "#f8fafc", "#475569", "#334155");

  // Floating "Studio PC" tag
  ctx.save();
  ctx.font = "700 10px -apple-system, Segoe UI, Roboto, sans-serif";
  const txt = "Studio PC";
  const tw = ctx.measureText(txt).width;
  rr(ctx, c.x - tw / 2 - 7, c.y - 64, tw + 14, 17, 8);
  ctx.fillStyle = "rgba(14,165,233,0.92)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, c.x, c.y - 55.5);
  ctx.restore();
}

// ---------- tactile 3D isometric furniture ----------
function drawFurnitureCore(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  cx: number,
  cy: number,
  rotation: number,
  time: number,
  beatPulse: number
) {
  const P = item.primaryColor;
  const A = item.accentColor;
  const face = faceFromRotation(rotation);
  const frontVisible = facesViewer(face);

  switch (item.category) {
    case "rug": {
      diamond(ctx, cx, cy + 1, TILE_W * 1.15, TILE_H * 1.15);
      ctx.fillStyle = P;
      ctx.fill();
      ctx.strokeStyle = A;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      diamond(ctx, cx, cy + 1, TILE_W * 0.72, TILE_H * 0.72);
      ctx.fillStyle = alpha(A, 0.38);
      ctx.fill();
      diamond(ctx, cx, cy + 1, TILE_W * 0.34, TILE_H * 0.34);
      ctx.fillStyle = shade(P, 0.2);
      ctx.fill();
      break;
    }

    case "chair":
    case "couch": {
      const style = item.category === "chair" ? "chair" : item.id === "couch-booth" ? "booth" : "couch";
      drawOrientedSeat(ctx, cx, cy, faceFromRotation(rotation), style, {
        base: shade(P, -0.3),
        cushion: P,
        back: shade(P, 0.08),
        accent: A
      });
      break;
    }

    case "speaker": {
      softShadow(ctx, cx, cy + 4, 22, 11, 0.38);
      const thump = 1 + beatPulse * 0.26;
      if (item.id === "speaker-mid") {
        // Sculptural Globe Pod Speaker on tapered pedestal stand!
        isoBox(ctx, cx, cy, 20, 12, 5, "#475569", "#1e293b", "#334155");
        ctx.strokeStyle = shade(P, -0.25);
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy - 28);
        ctx.stroke();
        // Spherical acoustic pod
        const g = ctx.createRadialGradient(cx - 5, cy - 42, 2, cx, cy - 36, 18);
        g.addColorStop(0, shade(P, 0.35));
        g.addColorStop(0.65, P);
        g.addColorStop(1, shade(P, -0.4));
        ctx.beginPath();
        ctx.arc(cx, cy - 36, 16, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Recessed driver cone
        const gd = faceVec(face, 0.16);
        if (frontVisible) {
          ellipse(ctx, cx + gd.x, cy - 36 + gd.y * 0.6, 6.2 * thump, 7.5 * thump);
          ctx.fillStyle = A;
          ctx.fill();
          ellipse(ctx, cx + gd.x * 1.2, cy - 36 + gd.y * 0.7, 2.4 * thump, 3 * thump);
          ctx.fillStyle = "#38bdf8";
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(15,23,42,0.55)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx - gd.x * 0.6, cy - 36 - gd.y * 0.4, 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (item.id === "speaker-rack") {
        // Stacked Studio Turntable & Amp Rack!
        isoBox(ctx, cx, cy, 36, 22, 46, "#334155", P, shade(P, -0.25), alpha(A, 0.45));
        if (frontVisible) {
          for (let r = 0; r < 3; r++) {
            const hgt = 10 + r * 11;
            drawFaceQuad(ctx, cx, cy, 36, 22, face, 0.05, 0.5, hgt, hgt + 2.5, r === 2 ? A : "#fbbf24");
            drawFaceQuad(ctx, cx, cy, 36, 22, face, -0.75, -0.35, hgt, hgt + 2, "#34d399");
          }
        } else {
          drawFaceQuad(ctx, cx, cy, 36, 22, 0, -0.6, 0.6, 8, 38, "rgba(15,23,42,0.25)");
          drawFaceQuad(ctx, cx, cy, 36, 22, 1, -0.6, 0.6, 8, 38, "rgba(15,23,42,0.25)");
        }
        // Vinyl turntable platter on top!
        ellipse(ctx, cx, cy - 46, 11, 5.8);
        ctx.fillStyle = "#090d16";
        ctx.fill();
        ctx.strokeStyle = A;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ellipse(ctx, cx, cy - 46, 3.2, 1.8);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
        glow(ctx, cx, cy - 38, 26, A, 0.22 + beatPulse * 0.22);
      } else {
        // Studio Monitor on Stand (retro) or Active Sub Tower (modern)
        const h = item.style === "retro" ? 38 : 46;
        if (item.style === "retro") {
          // Pedestal stand under wooden monitor
          isoBox(ctx, cx, cy, 20, 12, 5, "#334155", "#1e293b", "#0f172a");
          isoBox(ctx, cx, cy - 5, 8, 6, 12, "#475569", "#1e293b", "#334155");
          isoBox(ctx, cx, cy - 16, 30, 18, 26, shade(P, 0.15), P, shade(P, -0.25), alpha(A, 0.35));
        } else {
          isoBox(ctx, cx, cy, 32, 20, h, shade(P, 0.12), P, shade(P, -0.25), alpha(A, 0.45));
        }
        const wy1 = item.style === "retro" ? -28 : -16;
        const wy2 = item.style === "retro" ? -38 : -34;
        const bw = item.style === "retro" ? 30 : 32;
        const bh = item.style === "retro" ? 18 : 20;
        const baseLift = item.style === "retro" ? 16 : 0;
        for (const wy of [wy1, wy2]) {
          if (frontVisible) drawCone(ctx, cx, cy - baseLift, bw, bh, face, 0, -wy - baseLift, 5.8 * thump, A, shade(A, 0.3));
        }
        if (!frontVisible) {
          drawFaceQuad(ctx, cx, cy - baseLift, bw, bh, 0, -0.3, 0.3, 6, 12, "#0f172a");
        }
        if (item.style === "modern") glow(ctx, cx, cy - 24, 28, A, 0.25 + beatPulse * 0.25);
      }
      break;
    }

    case "full-fridge": {
      softShadow(ctx, cx, cy + 4, 24, 12, 0.38);
      isoBox(ctx, cx, cy, 32, 20, 52, shade(P, 0.18), P, shade(P, -0.22), "rgba(255,255,255,0.22)");
      if (frontVisible) {
        const l = facePoint(cx, cy, 32, 20, face, -1, 36);
        const rgt = facePoint(cx, cy, 32, 20, face, 1, 36);
        ctx.strokeStyle = "rgba(15,23,42,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(rgt.x, rgt.y);
        ctx.stroke();
        drawFaceQuad(ctx, cx, cy, 32, 20, face, 0.45, 0.58, 38, 47, A);
        drawFaceQuad(ctx, cx, cy, 32, 20, face, 0.45, 0.58, 12, 32, A);
        if (item.style === "modern") {
          drawFaceQuad(ctx, cx, cy, 32, 20, face, -0.6, -0.3, 18, 30, A);
          const g = facePoint(cx, cy, 32, 20, face, -0.45, 24);
          glow(ctx, g.x, g.y, 16, A, 0.3);
        }
      } else {
        drawFaceQuad(ctx, cx, cy, 32, 20, 0, -0.7, 0.7, 6, 46, "rgba(15,23,42,0.18)");
        drawFaceQuad(ctx, cx, cy, 32, 20, 1, -0.5, 0.5, 6, 16, "rgba(15,23,42,0.3)");
      }
      break;
    }

    case "mini-fridge": {
      softShadow(ctx, cx, cy + 4, 20, 10, 0.34);
      isoBox(ctx, cx, cy, 26, 16, 26, shade(P, 0.18), P, shade(P, -0.22), "rgba(255,255,255,0.2)");
      if (frontVisible) {
        if (item.style === "modern") {
          drawFaceQuad(ctx, cx, cy, 26, 16, face, -0.55, 0.35, 6, 20, alpha(A, 0.45), "rgba(255,255,255,0.35)");
          const g = facePoint(cx, cy, 26, 16, face, -0.1, 13);
          glow(ctx, g.x, g.y, 16, A, 0.32);
        } else {
          drawFaceQuad(ctx, cx, cy, 26, 16, face, 0.45, 0.58, 7, 20, A);
        }
      } else {
        drawFaceQuad(ctx, cx, cy, 26, 16, 1, -0.5, 0.5, 5, 12, "rgba(15,23,42,0.28)");
      }
      break;
    }

    case "poster": {
      softShadow(ctx, cx, cy + 4, 18, 9, 0.3);
      // Display easel / studio wall stand
      isoBox(ctx, cx, cy, 24, 10, 4, "#334155", "#1e293b", "#0f172a");
      isoBox(ctx, cx, cy - 4, 28, 6, 36, shade(A, 0.1), P, shade(P, -0.2), A);
      if (item.id === "poster-retro") {
        // Gold & Platinum Record Award Plaque!
        ctx.beginPath();
        ctx.arc(cx, cy - 25, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = A;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy - 25, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(cx - 6, cy - 13, 12, 3);
      } else {
        ctx.fillStyle = A;
        ctx.fillRect(cx - 8, cy - 33, 16, 18);
        ctx.fillStyle = P;
        ctx.beginPath();
        ctx.arc(cx, cy - 24, 5, 0, Math.PI * 2);
        ctx.fill();
        if (item.style === "modern") glow(ctx, cx, cy - 24, 24, A, 0.32);
      }
      break;
    }

    case "lamp": {
      softShadow(ctx, cx, cy + 4, 20, 10, 0.32);
      if (item.id === "lamp-cube") {
        // Glowing frosted cube lamp!
        isoBox(ctx, cx, cy, 20, 12, 6, "#64748b", "#334155", "#1e293b");
        glow(ctx, cx, cy - 18, 42, P, 0.55 + 0.08 * Math.sin(time * 2.5));
        isoBox(ctx, cx, cy - 6, 22, 14, 20, "#ffffff", P, shade(P, -0.14), "rgba(255,255,255,0.75)");
      } else if (item.id === "lamp-mid") {
        // Curved brass arch lamp
        isoBox(ctx, cx, cy, 18, 10, 5, P, shade(P, -0.3), shade(P, -0.4));
        ctx.strokeStyle = P;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 5);
        ctx.quadraticCurveTo(cx - 8, cy - 48, cx + 10, cy - 46);
        ctx.stroke();
        glow(ctx, cx + 10, cy - 40, 34, A, 0.48);
        ctx.fillStyle = A;
        ctx.beginPath();
        ctx.arc(cx + 10, cy - 44, 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tall chrome studio uplight torchere
        isoBox(ctx, cx, cy, 18, 10, 5, P, "#475569", "#334155");
        ctx.strokeStyle = P;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy - 52);
        ctx.stroke();
        glow(ctx, cx, cy - 58, 42, A, 0.52 + beatPulse * 0.15);
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 58);
        ctx.lineTo(cx + 10, cy - 58);
        ctx.lineTo(cx + 4, cy - 48);
        ctx.lineTo(cx - 4, cy - 48);
        ctx.closePath();
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = A;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    case "plant": {
      softShadow(ctx, cx, cy + 4, 20, 10, 0.34);
      isoBox(ctx, cx, cy, 22, 14, 15, shade(A, 0.15), A, shade(A, -0.25));
      const sway = Math.sin(time * 1.6 + cx * 0.05) * 1.5;
      const fronds: [number, number, number, number, string][] =
        item.id === "plant-modern"
          ? [
              [-8 + sway, -28, 9, 6, P],
              [8 + sway, -26, 9, 6, shade(P, -0.15)],
              [0 + sway, -42, 10, 8, shade(P, 0.15)],
              [-6 + sway, -36, 8, 6, shade(P, -0.1)],
              [7 + sway, -38, 8, 6, P]
            ]
          : [
              [-11 + sway, -22, 10, 5.5, shade(P, -0.12)],
              [11 + sway, -22, 10, 5.5, P],
              [0 + sway, -31, 11, 7, shade(P, 0.18)],
              [-7 + sway, -33, 8, 5, P],
              [7 + sway, -32, 8, 5, shade(P, 0.1)]
            ];
      if (item.id === "plant-modern") {
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 14);
        ctx.lineTo(cx + sway * 0.6, cy - 38);
        ctx.stroke();
      }
      for (const [dx, dy, rx, ry, col] of fronds) {
        ellipse(ctx, cx + dx, cy + dy, rx, ry);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = "#052e16";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      break;
    }
  }
}

function drawFurniture(
  ctx: CanvasRenderingContext2D,
  f: { itemId: string; x: number; y: number; rotation: number },
  opts: RenderOptions,
  ghost?: { valid: boolean }
) {
  const item = FURNITURE_BY_ID.get(f.itemId);
  if (!item) return;
  const c = gridToWorld(f.x, f.y);

  ctx.save();
  if (ghost) {
    ctx.globalAlpha = 0.72;
    diamond(ctx, c.x, c.y, TILE_W - 4, TILE_H - 2);
    ctx.fillStyle = ghost.valid ? "rgba(34,197,94,0.32)" : "rgba(239,68,68,0.36)";
    ctx.fill();
    ctx.strokeStyle = ghost.valid ? "#4ade80" : "#f87171";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawFurnitureCore(ctx, item, c.x, c.y, f.rotation, opts.time, opts.audioPulse);

  if (opts.selectedFurnitureId && "instanceId" in f && (f as PlacedFurniture).instanceId === opts.selectedFurnitureId) {
    diamond(ctx, c.x, c.y, TILE_W - 2, TILE_H - 1);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

/** Render a crisp live isometric thumbnail of a FurnitureItem for the Online Catalog UI. */
export function drawFurnitureThumbnail(canvas: HTMLCanvasElement, item: FurnitureItem) {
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
  bg.addColorStop(0, "rgba(56,189,248,0.14)");
  bg.addColorStop(1, "rgba(15,23,42,0.02)");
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
  drawFurnitureCore(ctx, item, 0, 0, 0, 1.2, 0.2);
  ctx.restore();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, ch: RenderCharacter, scale = 1) {
  drawChibiCharacter(ctx, ch, scale);
}

export function drawAvatarPreview(canvas: HTMLCanvasElement, avatar: AvatarConfig, facing: Direction8 = "S") {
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

  ctx.save();
  ctx.translate(w / 2, h * 0.8);
  drawCharacter(
    ctx,
    { id: "preview", x: 0, y: 0, facing, avatar: { ...avatar, displayName: "" }, isPlayer: false, moving: false, walkPhase: 0 },
    1.55
  );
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

  const isRooftopScene = theme.style === "ny" || theme.style === "la";
  const isBeachScene = theme.style === "miami" || theme.style === "monaco";

  if (isBeachScene) drawBeachSurround(ctx, layout, theme, opts.time);

  // 1. Back walls — open-air rooftops get low parapets + glass railings and a compact penthouse
  //    exit; beaches are fully open with a boardwalk gate.
  if (isRooftopScene) {
    drawRooftopBackParapet(ctx, layout, tileSet, theme);
    drawRooftopPenthouse(ctx, layout, theme, !!opts.doorHover);
  } else if (isBeachScene) {
    drawBeachGate(ctx, layout, theme, !!opts.doorHover, opts.time);
  } else if (theme.style === "berlin" || theme.style === "seattle") {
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
    drawables.push({
      depth: p.x + p.y + (p.kind === "stage" ? 0.4 : 0.1),
      draw: () => {
        if (p.kind === "stage") drawStage(ctx, p, opts);
        else if (p.kind === "speaker") {
          const st = opts.scene.type === "venue" ? opts.scene.venue.id : "";
          if (st !== "germany-underground" && st !== "seattle-underground") drawVenueSpeaker(ctx, p, opts);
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
    drawables.push({
      depth: f.x + f.y + 0.12,
      draw: () => drawFurniture(ctx, f, opts)
    });
  }

  if (opts.placementGhost) {
    const g = opts.placementGhost;
    drawables.push({
      depth: g.x + g.y + 0.18,
      draw: () => drawFurniture(ctx, g, opts, { valid: g.valid })
    });
  }

  for (const ch of opts.characters) {
    drawables.push({
      depth: ch.x + ch.y + 0.25,
      draw: () => drawCharacter(ctx, ch, 1)
    });
  }

  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();

  if (isBeachScene) {
    drawBeachFestivalRig(ctx, layout, theme, opts.time, opts.audioPulse);
    drawBeachLampsAndCabanas(ctx, theme, opts.time);
  }

  // Rooftop glass/metal safety railings along front edges + warm draping overhead string lights
  if (theme.style === "ny" || theme.style === "la") {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const railH = 18;
    for (const t of layout.tiles) {
      const c = gridToWorld(t.x, t.y);
      if (!tileSet.has(t.x + "," + (t.y + 1))) {
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x, c.y + hh - railH);
        ctx.lineTo(c.x - hw, c.y - railH);
        ctx.closePath();
        ctx.fillStyle = "rgba(186, 230, 253, 0.14)";
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.65)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y - railH);
        ctx.lineTo(c.x, c.y + hh - railH);
        ctx.stroke();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y);
        ctx.lineTo(c.x - hw, c.y - railH);
        ctx.stroke();
      }
      if (!tileSet.has((t.x + 1) + "," + t.y)) {
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y);
        ctx.lineTo(c.x, c.y + hh);
        ctx.lineTo(c.x, c.y + hh - railH);
        ctx.lineTo(c.x + hw, c.y - railH);
        ctx.closePath();
        ctx.fillStyle = "rgba(186, 230, 253, 0.11)";
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.58)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y - railH);
        ctx.lineTo(c.x, c.y + hh - railH);
        ctx.stroke();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(c.x + hw, c.y);
        ctx.lineTo(c.x + hw, c.y - railH);
        ctx.stroke();
      }
    }

    // Draping warm string lights across the rooftop terrace
    const pA = gridToWorld(0, 2);
    const pB = gridToWorld(12, 2);
    ctx.strokeStyle = "rgba(30,41,59,0.65)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y - 96);
    ctx.quadraticCurveTo((pA.x + pB.x) / 2, (pA.y + pB.y) / 2 - 70, pB.x, pB.y - 96);
    ctx.stroke();
    for (let i = 1; i <= 9; i++) {
      const u = i / 10;
      const lx = (1 - u) * (1 - u) * pA.x + 2 * (1 - u) * u * ((pA.x + pB.x) / 2) + u * u * pB.x;
      const ly = (1 - u) * (1 - u) * (pA.y - 96) + 2 * (1 - u) * u * ((pA.y + pB.y) / 2 - 70) + u * u * (pB.y - 96);
      glow(ctx, lx, ly + 2, 16, "#fde68a", 0.42);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(lx, ly + 2, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (theme.style === "berlin" || theme.style === "seattle") drawUndergroundHaze(ctx, width, height, theme, opts.time);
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
  ellipse(ctx, p.x, p.y, r, r * 1.12);
  ctx.fillStyle = "#090d16";
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ellipse(ctx, p.x, p.y, r * 0.38, r * 0.42);
  ctx.fillStyle = core;
  ctx.fill();
}

interface SeatPalette {
  base: string;
  cushion: string;
  back: string;
  accent: string;
}

/**
 * Oriented isometric seat. The backrest always sits on the side opposite `face`,
 * along a true isometric axis, so the seated character faces `face`.
 */
function drawOrientedSeat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  face: IsoFace,
  style: "chair" | "couch" | "booth" | "lounger",
  pal: SeatPalette
) {
  const back = faceVec(((face + 2) % 4) as IsoFace, 1);
  const side = faceVec(((face + 1) % 4) as IsoFace, 1);
  const wide = style === "couch" || style === "booth";
  const lounger = style === "lounger";
  softShadow(ctx, cx, cy + 4, wide ? 34 : 24, wide ? 17 : 12, 0.34);

  const drawBack = () => {
    const d = wide ? 0.3 : 0.26;
    const bx = cx + back.x * d;
    const by = cy + back.y * d;
    if (lounger) {
      // Reclined head rest at the back of the lounger
      isoBox(ctx, bx, by - 6, 26, 14, 9, shade(pal.back, 0.1), shade(pal.back, -0.2), shade(pal.back, -0.32));
      return;
    }
    // backrest: a row of slabs across the axis perpendicular to the facing direction,
    // so it reads as a wide cushioned back behind the seat along a true isometric axis
    const n = wide ? 5 : 3;
    const spacing = wide ? 0.17 : 0.15;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * spacing;
      isoBox(ctx, bx + side.x * o, by + side.y * o - 9, 15, 8.5, wide ? 24 : 27, shade(pal.back, 0.16), shade(pal.back, -0.12), shade(pal.back, -0.26), alpha(pal.accent, 0.3));
    }
    if (style === "booth") {
      // wraparound side bolsters
      for (const s of [-1, 1]) {
        isoBox(ctx, cx + side.x * 0.36 * s - back.x * 0.02, cy + side.y * 0.36 * s - 8, 16, 10, 16, shade(pal.cushion, 0.05), shade(pal.cushion, -0.25), shade(pal.cushion, -0.35));
      }
    }
  };
  const drawSeat = () => {
    const perpIsX = face === 1 || face === 3;
    let fw = wide ? 52 : 40;
    let fh = wide ? 28 : 22;
    if (lounger) {
      // lounger is long along its facing axis
      fw = face === 0 || face === 2 ? 58 : 30;
      fh = face === 0 || face === 2 ? 16 : 30;
    } else if (wide) {
      fw = perpIsX ? 34 : 58;
      fh = perpIsX ? 30 : 18;
    }
    isoBox(ctx, cx, cy, fw * 0.86, fh * 0.86, lounger ? 7 : 8, shade(pal.base, -0.25), shade(pal.base, -0.45), shade(pal.base, -0.55));
    isoBox(ctx, cx, cy - (lounger ? 6 : 7), fw, fh, lounger ? 5 : 8, pal.cushion, shade(pal.cushion, -0.24), shade(pal.cushion, -0.34), alpha(pal.accent, 0.35));
    if (wide && style !== "booth") {
      // armrests on both ends
      for (const s of [-1, 1]) {
        isoBox(ctx, cx + side.x * 0.44 * s, cy + side.y * 0.44 * s - 8, 12, 8, 12, shade(pal.cushion, 0.06), shade(pal.cushion, -0.24), shade(pal.cushion, -0.34));
      }
    }
  };
  if (facesViewer(face)) {
    // backrest is behind the seat -> draw it first
    drawBack();
    drawSeat();
  } else {
    drawSeat();
    drawBack();
  }
}

function drawLoungeTable(ctx: CanvasRenderingContext2D, p: VenueProp) {
  const c = gridToWorld(p.x, p.y);
  const mat = p.table ?? "wood";
  const top = mat === "glass" ? "rgba(186,230,253,0.55)" : mat === "marble" ? "#f1efe9" : mat === "teak" ? "#b07a45" : "#8b5a2b";
  const leg = mat === "glass" ? "#cbd5e1" : mat === "marble" ? "#a8a29e" : "#5b3a1e";
  softShadow(ctx, c.x, c.y + 4, 24, 12, 0.32);
  // pedestal + legs
  isoBox(ctx, c.x, c.y, 10, 6, 16, leg, shade(leg, -0.25), shade(leg, -0.4));
  isoBox(ctx, c.x, c.y, 26, 14, 2, shade(leg, -0.1), shade(leg, -0.3), shade(leg, -0.45));
  // table top
  if (mat === "glass") {
    isoBox(ctx, c.x, c.y - 16, 44, 24, 3, top, "rgba(125,211,252,0.55)", "rgba(56,189,248,0.5)", "rgba(255,255,255,0.7)");
  } else {
    isoBox(ctx, c.x, c.y - 16, 44, 24, 4, top, shade(top, -0.25), shade(top, -0.38), "rgba(255,255,255,0.25)");
  }
  if (mat === "marble") {
    ctx.strokeStyle = "rgba(120,113,108,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.x - 14, c.y - 18);
    ctx.lineTo(c.x + 2, c.y - 14);
    ctx.lineTo(c.x + 12, c.y - 19);
    ctx.stroke();
  }
  // small centerpiece candle / drink
  isoBox(ctx, c.x, c.y - 20, 7, 4, 6, "#fef3c7", "#f59e0b", "#d97706");
  glow(ctx, c.x, c.y - 26, 12, "#fde68a", 0.45);
}

// ============================================================================
// Open-air environments: outdoor beaches, open rooftops, exit doors/gates
// Cel-shaded, outline-free, vibrant illustrated style matching the characters.
// ============================================================================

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

function celCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, base: string, shadeCol: string) {
  const blobs: [number, number, number][] = [[-22, 4, 14], [0, 0, 20], [22, 5, 13], [6, 8, 18]];
  ctx.fillStyle = shadeCol;
  for (const [dx, dy, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s + 3 * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = base;
  for (const [dx, dy, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + (dy - 2) * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCelCity(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, kind: "ny" | "la") {
  const la = kind === "la";
  const sky: [number, string][] = la
    ? [[0, "#4c3a8f"], [0.28, "#9b5fb5"], [0.5, "#f08aa0"], [0.68, "#ffc27a"], [1, "#ffe0b0"]]
    : [[0, "#141a45"], [0.3, "#232a6b"], [0.55, "#2f4a8a"], [0.78, "#2f8fa8"], [1, "#7fd3d0"]];
  ctx.fillStyle = vGrad(ctx, 0, h, sky);
  ctx.fillRect(0, 0, w, h);

  if (la) {
    glow(ctx, w * 0.7, h * 0.5, w * 0.22, "#ffd28a", 0.7);
    ctx.fillStyle = "#ffe7b0";
    ctx.beginPath();
    ctx.arc(w * 0.7, h * 0.5, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffcf7d";
    ctx.beginPath();
    ctx.arc(w * 0.7 + 8, h * 0.5 + 6, 40, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const [r, a] of [[150, 0.08], [110, 0.12], [76, 0.18]] as const) {
      ctx.fillStyle = `rgba(224,231,255,${a})`;
      ctx.beginPath();
      ctx.arc(w * 0.2, h * 0.16, r, 0, Math.PI * 2);
      ctx.fill();
    }
    glow(ctx, w * 0.2, h * 0.16, 120, "#c7d2fe", 0.45);
    ctx.fillStyle = "#fef9e7";
    ctx.beginPath();
    ctx.arc(w * 0.2, h * 0.16, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e6e3f7";
    ctx.beginPath();
    ctx.arc(w * 0.2 + 10, h * 0.16 - 4, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 50; i++) {
      const sx = ((i * 197) % 1000) / 1000 * w;
      const sy = ((i * 113) % 450) / 1000 * h;
      ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(time * 1.3 + i));
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  const drift = (time * 4) % (w + 200);
  const cloudBase = la ? "#ffd9d0" : "#d9d4f5";
  const cloudShade = la ? "#f2b3b8" : "#a9a3dc";
  celCloud(ctx, ((w * 0.15 + drift) % (w + 200)) - 100, h * 0.2, 1.1, cloudBase, cloudShade);
  celCloud(ctx, ((w * 0.55 + drift * 0.7) % (w + 200)) - 100, h * 0.12, 0.8, cloudBase, cloudShade);
  celCloud(ctx, ((w * 0.85 + drift * 0.5) % (w + 200)) - 100, h * 0.27, 1.3, cloudBase, cloudShade);

  if (la) {
    ctx.fillStyle = "#8d6aa8";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.56 + Math.sin(x * 0.006) * 26 + Math.sin(x * 0.017) * 10);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#7a5896";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    for (let x = 0; x <= w; x += 30) ctx.lineTo(x, h * 0.63 + Math.sin(x * 0.009 + 2) * 18);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffe6a3";
    for (let i = 0; i < 60; i++) {
      const hx = ((i * 131) % 1000) / 1000 * w;
      const hy = h * 0.66 + ((i * 47) % 60);
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 2 + i);
      ctx.fillRect(hx, hy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  const horizon = h * 0.74;
  const hg = ctx.createLinearGradient(0, horizon - h * 0.2, 0, horizon + h * 0.1);
  hg.addColorStop(0, "rgba(255,255,255,0)");
  hg.addColorStop(1, la ? "rgba(255,196,130,0.55)" : "rgba(255,176,130,0.38)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, horizon - h * 0.2, w, h * 0.3);

  const layers = la
    ? [
        { base: horizon - 10, col: "#b79ad0", side: "#9a7cba", n: 26, minH: 60, maxH: 170, win: "#fff1cc", lit: 0.25 },
        { base: horizon + 50, col: "#8d72b8", side: "#735a9e", n: 18, minH: 110, maxH: 260, win: "#ffe6a1", lit: 0.4 },
        { base: h + 40, col: "#64508f", side: "#4f3e76", n: 12, minH: 160, maxH: 330, win: "#ffd98a", lit: 0.5 }
      ]
    : [
        { base: horizon - 10, col: "#7d84c4", side: "#656caa", n: 28, minH: 70, maxH: 190, win: "#fff0c2", lit: 0.35 },
        { base: horizon + 60, col: "#565d9e", side: "#434a84", n: 18, minH: 120, maxH: 290, win: "#ffe29a", lit: 0.5 },
        { base: h + 40, col: "#3a4078", side: "#2c3160", n: 12, minH: 170, maxH: 360, win: "#ffd27a", lit: 0.55 }
      ];

  layers.forEach((L, li) => {
    const step = w / L.n;
    for (let i = 0; i < L.n + 1; i++) {
      const seed = i * 37 + li * 101 + (la ? 7 : 3);
      const bw = step * (0.62 + ((seed * 13) % 7) * 0.07);
      const bh = L.minH + ((seed * 17) % 100) / 100 * (L.maxH - L.minH);
      const bx = i * step - step * 0.2 + ((seed * 7) % 9);
      const by = L.base - bh;
      const roof = (seed * 11) % 5;
      ctx.fillStyle = L.col;
      ctx.fillRect(bx, by, bw, L.base - by + 10);
      ctx.fillStyle = L.side;
      ctx.fillRect(bx + bw * 0.68, by, bw * 0.32, L.base - by + 10);
      if (roof === 0) {
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.42, by - 34, 3, 34);
        ctx.fillStyle = "#ff6b81";
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 3 + i);
        ctx.beginPath();
        ctx.arc(bx + bw * 0.42 + 1.5, by - 36, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (roof === 1) {
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.15, by - 16, bw * 0.7, 16);
        ctx.fillStyle = L.side;
        ctx.fillRect(bx + bw * 0.62, by - 16, bw * 0.23, 16);
        ctx.fillStyle = L.col;
        ctx.fillRect(bx + bw * 0.32, by - 28, bw * 0.36, 12);
      } else if (roof === 2) {
        ctx.fillStyle = L.side;
        ctx.fillRect(bx + bw * 0.3, by - 10, bw * 0.4, 10);
        ctx.fillStyle = "#ff8a65";
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 2.2 + i * 1.3);
        ctx.beginPath();
        ctx.arc(bx + bw * 0.5, by - 13, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (roof === 3) {
        ctx.fillStyle = L.col;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bw, by - 14);
        ctx.lineTo(bx + bw, by);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = shade(L.side, -0.1);
        ctx.fillRect(bx + bw * 0.2, by - 12, bw * 0.22, 12);
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.18, by - 12);
        ctx.lineTo(bx + bw * 0.31, by - 19);
        ctx.lineTo(bx + bw * 0.44, by - 12);
        ctx.closePath();
        ctx.fill();
      }
      const cols = Math.max(2, Math.floor(bw / 11));
      for (let wy = by + 10; wy < L.base - 4; wy += 13) {
        for (let cxi = 0; cxi < cols; cxi++) {
          const wx = bx + 5 + cxi * ((bw - 8) / cols);
          const k = (seed + cxi * 7 + Math.floor(wy) * 3) % 10;
          if (k / 10 < L.lit) {
            ctx.fillStyle = k % 3 === 0 && !la ? "#bfe6ff" : L.win;
            ctx.globalAlpha = 0.85;
            ctx.fillRect(wx, wy, Math.max(3, bw / cols - 5), 6);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  });

  if (!la) {
    const by = horizon + 34;
    ctx.strokeStyle = "#4a5088";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, by);
    ctx.lineTo(w * 0.36, by);
    ctx.stroke();
    for (const tx of [w * 0.1, w * 0.27]) {
      ctx.fillStyle = "#555b96";
      ctx.fillRect(tx - 5, by - 54, 10, 56);
      ctx.fillStyle = "#6a70ad";
      ctx.fillRect(tx - 5, by - 54, 4, 56);
    }
    ctx.strokeStyle = "#6a70ad";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, by - 8);
    ctx.quadraticCurveTo(w * 0.1, by - 50, w * 0.185, by - 22);
    ctx.quadraticCurveTo(w * 0.27, by - 50, w * 0.36, by - 8);
    ctx.stroke();
    for (let i = 0; i < 18; i++) {
      const u = i / 17;
      ctx.fillStyle = "#fff2c2";
      ctx.beginPath();
      ctx.arc(w * 0.02 + u * w * 0.34, by - 3, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const street = ctx.createLinearGradient(0, h * 0.86, 0, h);
  street.addColorStop(0, "rgba(255,190,120,0)");
  street.addColorStop(1, la ? "rgba(255,170,110,0.45)" : "rgba(255,184,110,0.38)");
  ctx.fillStyle = street;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 173) % 1000) / 1000 * w;
    glow(ctx, sx, h * 0.95 + ((i * 29) % 30), 18, i % 4 === 0 ? "#ff8a80" : "#ffd58a", 0.35);
  }

  if (la) {
    for (const px of [w * 0.06, w * 0.93, w * 0.84]) {
      const base = h * 0.98;
      ctx.strokeStyle = "#4a3768";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px, base);
      ctx.quadraticCurveTo(px + 8, base - 70, px + 16, base - 130);
      ctx.stroke();
      for (let f = 0; f < 7; f++) {
        const a = -Math.PI + (f / 6) * Math.PI;
        ctx.strokeStyle = f % 2 ? "#3f6b4f" : "#34593f";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(px + 16, base - 130);
        ctx.quadraticCurveTo(px + 16 + Math.cos(a) * 30, base - 140 + Math.sin(a) * 20, px + 16 + Math.cos(a) * 56, base - 122 + Math.sin(a) * 30);
        ctx.stroke();
      }
    }
  }
}

function drawCelBeachBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, monaco: boolean) {
  const sky: [number, string][] = monaco
    ? [[0, "#3f8fe0"], [0.45, "#86c8f2"], [0.72, "#d8f1fb"], [1, "#fdf3dc"]]
    : [[0, "#0b1238"], [0.35, "#1c2a66"], [0.62, "#2d4a8f"], [0.85, "#3d7fb0"], [1, "#6fc3d6"]];
  ctx.fillStyle = vGrad(ctx, 0, h, sky);
  ctx.fillRect(0, 0, w, h);
  const sx = monaco ? w * 0.78 : w * 0.24;
  const sy = monaco ? h * 0.16 : h * 0.15;
  if (!monaco) {
    for (const [r, a] of [[130, 0.07], [95, 0.1], [66, 0.16]] as const) {
      ctx.fillStyle = `rgba(226,232,255,${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 60; i++) {
      const stx = ((i * 197) % 1000) / 1000 * w;
      const sty = ((i * 113) % 420) / 1000 * h;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 1.2 + i));
      ctx.fillRect(stx, sty, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
  glow(ctx, sx, sy, 180, monaco ? "#fff7d6" : "#dbeafe", 0.6);
  ctx.fillStyle = monaco ? "#fffbe8" : "#f8fafc";
  ctx.beginPath();
  ctx.arc(sx, sy, monaco ? 34 : 38, 0, Math.PI * 2);
  ctx.fill();
  if (!monaco) {
    ctx.fillStyle = "#dbe3f5";
    ctx.beginPath();
    ctx.arc(sx + 12, sy - 6, 32, 0, Math.PI * 2);
    ctx.fill();
  }
  const drift = (time * 5) % (w + 200);
  celCloud(ctx, ((w * 0.2 + drift) % (w + 200)) - 100, h * 0.14, 1, "#ffffff", "#dbeafe");
  celCloud(ctx, ((w * 0.62 + drift * 0.6) % (w + 200)) - 100, h * 0.22, 1.2, "#ffffff", "#dbeafe");

  const hz = h * 0.5;
  ctx.fillStyle = monaco ? "#2f86c9" : "#2a7fb8";
  ctx.fillRect(0, hz, w, h - hz);
  ctx.fillStyle = monaco ? "#3fa3d8" : "#34a3c4";
  ctx.fillRect(0, hz + (h - hz) * 0.3, w, (h - hz) * 0.7);
  ctx.fillStyle = "#5cc6d8";
  ctx.fillRect(0, hz + (h - hz) * 0.62, w, (h - hz) * 0.38);
  for (let i = 0; i < 14; i++) {
    const ry = hz + 8 + i * 12;
    const rw = 60 - i * 2 + Math.sin(time * 2 + i) * 8;
    ctx.fillStyle = monaco ? "rgba(255,255,240,0.35)" : "rgba(255,214,160,0.4)";
    ctx.fillRect(sx - rw / 2, ry, rw, 3);
  }
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const wy = hz + 18 + i * ((h - hz) / 10);
    ctx.strokeStyle = "rgba(255,255,255," + (0.22 + 0.1 * Math.sin(time * 1.5 + i)) + ")";
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const yy = wy + Math.sin(x * 0.02 + time * 1.4 + i) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  if (monaco) {
    for (const [bx, bs] of [[w * 0.18, 1], [w * 0.62, 0.7]] as [number, number][]) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(bx, hz - 34 * bs);
      ctx.lineTo(bx, hz - 4 * bs);
      ctx.lineTo(bx + 20 * bs, hz - 4 * bs);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#dbeafe";
      ctx.beginPath();
      ctx.moveTo(bx - 2 * bs, hz - 28 * bs);
      ctx.lineTo(bx - 2 * bs, hz - 4 * bs);
      ctx.lineTo(bx - 14 * bs, hz - 4 * bs);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(bx - 16 * bs, hz - 4 * bs, 38 * bs, 4 * bs);
    }
    ctx.fillStyle = "#7fb58a";
    ctx.beginPath();
    ctx.moveTo(0, hz);
    ctx.quadraticCurveTo(w * 0.08, hz - 70, w * 0.2, hz);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCelIndoorBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
  const venue = opts.scene.type === "venue" ? opts.scene.venue : null;
  const accent = venue ? venue.accentColor : "#a78bfa";
  const secondary = venue ? venue.secondaryColor : "#38bdf8";
  ctx.fillStyle = vGrad(ctx, 0, h, [
    [0, shade(accent, -0.5)],
    [0.55, "#262d55"],
    [1, "#1c2142"]
  ]);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.25, h * 0.3, Math.max(w, h) * 0.45, accent, 0.28 + opts.audioPulse * 0.08);
  glow(ctx, w * 0.78, h * 0.7, Math.max(w, h) * 0.4, secondary, 0.22 + opts.audioPulse * 0.08);
  for (let i = 0; i < 16; i++) {
    const bx = ((i * 211) % 1000) / 1000 * w;
    const by = ((i * 127) % 1000) / 1000 * h;
    ctx.fillStyle = alpha(i % 2 ? accent : secondary, 0.08 + 0.04 * Math.sin(opts.time + i));
    ctx.beginPath();
    ctx.arc(bx, by, 18 + (i % 4) * 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRooftopBackParapet(ctx: CanvasRenderingContext2D, layout: SceneLayout, tileSet: Set<string>, theme: DioramaTheme) {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const paraH = 16;
  const railH = 22;
  const door = layout.doorTile ?? { x: 0, y: 3 };
  for (const t of layout.tiles) {
    const c = gridToWorld(t.x, t.y);
    const edges: { side: "NW" | "NE"; x0: number; y0: number; x1: number; y1: number }[] = [];
    if (!tileSet.has(t.x - 1 + "," + t.y)) edges.push({ side: "NW", x0: c.x - hw, y0: c.y, x1: c.x, y1: c.y - hh });
    if (!tileSet.has(t.x + "," + (t.y - 1))) edges.push({ side: "NE", x0: c.x, y0: c.y - hh, x1: c.x + hw, y1: c.y });
    for (const e of edges) {
      const penthouse = e.side === "NW" && t.x === door.x && Math.abs(t.y - door.y) <= 1;
      if (!penthouse) {
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0);
        ctx.lineTo(e.x1, e.y1);
        ctx.lineTo(e.x1, e.y1 - paraH);
        ctx.lineTo(e.x0, e.y0 - paraH);
        ctx.closePath();
        ctx.fillStyle = e.side === "NW" ? shade(theme.wallCap, 0.05) : shade(theme.wallCap, -0.1);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(e.x0, e.y0 - paraH);
        ctx.lineTo(e.x1, e.y1 - paraH);
        ctx.lineTo(e.x1 + (e.side === "NW" ? -4 : 4), e.y1 - paraH - 2);
        ctx.lineTo(e.x0 + (e.side === "NW" ? -4 : 4), e.y0 - paraH - 2);
        ctx.closePath();
        ctx.fillStyle = shade(theme.wallCap, 0.25);
        ctx.fill();
      }
      const base = penthouse ? 0 : paraH;
      ctx.beginPath();
      ctx.moveTo(e.x0, e.y0 - base);
      ctx.lineTo(e.x1, e.y1 - base);
      ctx.lineTo(e.x1, e.y1 - base - railH);
      ctx.lineTo(e.x0, e.y0 - base - railH);
      ctx.closePath();
      ctx.fillStyle = "rgba(186,230,253,0.16)";
      ctx.fill();
      ctx.strokeStyle = "rgba(241,245,249,0.8)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(e.x0, e.y0 - base - railH);
      ctx.lineTo(e.x1, e.y1 - base - railH);
      ctx.stroke();
      ctx.strokeStyle = "rgba(203,213,225,0.8)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(e.x0, e.y0 - base);
      ctx.lineTo(e.x0, e.y0 - base - railH);
      ctx.stroke();
    }
  }
}

function drawRooftopPenthouse(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, hover: boolean) {
  const door = layout.doorTile ?? { x: 0, y: 3 };
  const c = gridToWorld(door.x - 0.05, door.y - 0.1);
  const fw = 78;
  const fh = 40;
  const H = 78;
  const bx = c.x - 10;
  const by = c.y - 14;
  isoBox(ctx, bx, by, fw, fh, H, shade(theme.wallCap, 0.18), shade(theme.wallLeft, 0.08), shade(theme.wallRight, -0.02));
  isoBox(ctx, bx, by - H, fw + 8, fh + 4, 5, shade(theme.wallCap, 0.3), theme.wallCap, shade(theme.wallCap, -0.12));
  ctx.fillStyle = alpha(theme.neonA, 0.95);
  ctx.font = "700 9px -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ROOFTOP EXIT", bx + 18, by - H - 8);
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.55, 0.45, 0, 58, hover ? "#fde68a" : "#1e293b");
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.45, 0.35, 2, 54, "#64748b");
  drawFaceQuad(ctx, bx, by, fw, fh, 0, -0.3, 0.2, 30, 48, "rgba(186,230,253,0.75)");
  const hp = facePoint(bx, by, fw, fh, 0, 0.22, 27);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(hp.x, hp.y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  drawFaceQuad(ctx, bx, by, fw, fh, 1, -0.4, 0.4, 40, 56, "rgba(15,23,42,0.3)");
  if (hover) glow(ctx, bx + fw * 0.25, by - 30, 50, "#fde68a", 0.5);
}

function drawBeachGate(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, hover: boolean, time: number) {
  const door = layout.doorTile ?? { x: 0, y: 3 };
  const c = gridToWorld(door.x, door.y);
  const monaco = theme.style === "monaco";
  const post = monaco ? "#f5f1e6" : "#b07a45";
  const postSide = monaco ? "#d6d0c0" : "#8a5a2b";
  const a = { x: c.x - TILE_W / 2 + 4, y: c.y - 2 };
  const b = { x: c.x - 4, y: c.y - TILE_H / 2 + 2 };
  for (const p of [a, b]) isoBox(ctx, p.x, p.y, 10, 6, 74, shade(post, 0.15), post, postSide);
  ctx.strokeStyle = post;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 74);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 104, b.x, b.y - 74);
  ctx.stroke();
  ctx.strokeStyle = shade(post, 0.25);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 77);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 107, b.x, b.y - 77);
  ctx.stroke();
  for (let i = 1; i < 7; i++) {
    const u = i / 7;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - 100;
    const lx = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
    const ly = (1 - u) * (1 - u) * (a.y - 74) + 2 * (1 - u) * u * my + u * u * (b.y - 74);
    glow(ctx, lx, ly + 6, 12, "#fde68a", 0.5 + 0.1 * Math.sin(time * 3 + i));
    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(lx, ly + 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(c.x - 22, c.y - 2);
  ctx.lineTo(c.x - 2, c.y - 12);
  ctx.lineTo(c.x + 16, c.y - 2);
  ctx.lineTo(c.x - 4, c.y + 8);
  ctx.closePath();
  ctx.fillStyle = hover ? "rgba(253,224,71,0.75)" : alpha(theme.neonB, 0.55);
  ctx.fill();
  if (hover) glow(ctx, c.x - 12, c.y - 40, 60, "#fde68a", 0.45);
}

function drawBeachStageCanopy(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, time: number) {
  const stage = layout.props.find((p) => p.kind === "stage");
  if (!stage) return;
  const monaco = theme.style === "monaco";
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
  const monaco = theme.style === "monaco";
  for (let s = minX + minY - pad * 2; s <= maxX + maxY + pad * 2; s++) {
    for (let x = minX - pad; x <= maxX + pad; x++) {
      const y = s - x;
      if (y < minY - pad || y > maxY + pad) continue;
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) continue;
      const c = gridToWorld(x, y);
      // Ocean directly behind the stage (back sides), sandy beach around the front & sides
      const ocean = y < minY || x < minX || (y < minY + 2 && x > maxX);
      diamond(ctx, c.x, c.y, TILE_W + 1, TILE_H + 1);
      if (ocean) {
        const wave = 0.5 + 0.5 * Math.sin(time * 1.8 + x * 0.7 + y * 0.5);
        ctx.fillStyle = monaco ? shade("#2f9fd0", wave * 0.12) : shade("#22a6c3", wave * 0.12);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255," + (0.18 + wave * 0.25) + ")";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(c.x - 14, c.y + 1);
        ctx.quadraticCurveTo(c.x, c.y - 3 + wave * 3, c.x + 14, c.y + 1);
        ctx.stroke();
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#f6dda8" : "#f1d49a";
        ctx.fill();
      }
    }
  }
  const palms: [number, number][] = [
    [minX - 2, minY + 1],
    [maxX + 2, minY - 1],
    [minX - 2, maxY - 2],
    [maxX + 2, minY + 5],
    [minX + 3, minY - 2]
  ];
  for (const [px, py] of palms) {
    drawPalm(ctx, { id: "bg-palm", kind: "palm", x: px, y: py }, { time } as RenderOptions);
  }
}

// ============================================================================
// Beach festival truss stage + underground club dressing (cel-shaded, original)
// ============================================================================

function trussBeam(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, w: number, col: string) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * w, ny = (dx / len) * w;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(a.x + nx, a.y + ny);
  ctx.lineTo(b.x + nx, b.y + ny);
  ctx.moveTo(a.x - nx, a.y - ny);
  ctx.lineTo(b.x - nx, b.y - ny);
  ctx.stroke();
  const n = Math.max(2, Math.round(len / 16));
  ctx.lineWidth = 1.3;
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
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const yy = y + i * 11;
    isoBox(ctx, x, yy + 10, 22, 12, 9, "#334155", "#0f172a", "#1e293b");
    const fp = facePoint(x, yy + 10, 22, 12, 0, 0, 4.5);
    ellipse(ctx, fp.x, fp.y, 3, 3.2);
    ctx.fillStyle = accent;
    ctx.fill();
  }
}

function drawBeachFestivalRig(ctx: CanvasRenderingContext2D, layout: SceneLayout, theme: DioramaTheme, time: number, pulse: number) {
  const miami = theme.style === "miami";
  const metal = miami ? "#b8c4d6" : "#cbd5e1";
  const beam = miami ? "#22d3ee" : "#fbbf24";
  const H = 118;
  const back = [gridToWorld(3.6, -0.2), gridToWorld(9.4, -0.2)];
  const front = [gridToWorld(3.6, 2.4), gridToWorld(9.4, 2.4)];
  const top = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - H });
  // light beams from overhead rig onto the sand
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const spots = [gridToWorld(4.5, 0.4), gridToWorld(6.5, 0.2), gridToWorld(8.5, 0.4)];
  spots.forEach((sp, i) => {
    const sway = Math.sin(time * 0.9 + i * 1.7) * 40;
    const g = ctx.createLinearGradient(sp.x, sp.y - H + 6, sp.x + sway, sp.y + 90);
    g.addColorStop(0, alpha(i === 1 ? theme.neonB : beam, 0.42 + pulse * 0.2));
    g.addColorStop(1, alpha(beam, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sp.x - 4, sp.y - H + 6);
    ctx.lineTo(sp.x + 4, sp.y - H + 6);
    ctx.lineTo(sp.x + sway + 46, sp.y + 100);
    ctx.lineTo(sp.x + sway - 46, sp.y + 100);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
  // back truss towers
  for (const p of back) trussBeam(ctx, p, top(p), 4, metal);
  trussBeam(ctx, top(back[0]), top(back[1]), 5, metal);
  // side truss spans
  trussBeam(ctx, top(back[0]), top(front[0]), 4, metal);
  trussBeam(ctx, top(back[1]), top(front[1]), 4, metal);
  // hanging line arrays
  lineArray(ctx, top(back[0]).x + 26, top(back[0]).y + 12, beam);
  lineArray(ctx, top(back[1]).x - 26, top(back[1]).y + 12, beam);
  // spotlights on the rig
  for (const sp of spots) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(sp.x - 5, sp.y - H + 4, 10, 8);
    glow(ctx, sp.x, sp.y - H + 12, 14, beam, 0.7);
  }
  // front truss towers + front span
  for (const p of front) trussBeam(ctx, p, top(p), 4, metal);
  trussBeam(ctx, top(front[0]), top(front[1]), 5, metal);
  // stage steps down onto the sand (front of stage)
  const st = gridToWorld(6.5, 3.1);
  isoBox(ctx, st.x, st.y + 6, 70, 16, 4, "#8a5a32", "#5e3b1f", "#6f4726");
  isoBox(ctx, st.x, st.y - 2, 70, 14, 8, "#9c6a3c", "#6b4426", "#7d5030");
  // front floor monitors
  for (const mx of [5.2, 7.8]) {
    const m = gridToWorld(mx, 2.7);
    isoBox(ctx, m.x, m.y, 18, 12, 9, "#334155", "#0f172a", "#1e293b");
  }
}

function drawBeachLampsAndCabanas(ctx: CanvasRenderingContext2D, theme: DioramaTheme, time: number) {
  const miami = theme.style === "miami";
  // globe beach lamps on posts
  const lamps: [number, number][] = [[1.5, 5], [12.5, 5], [2, 9.5], [11, 9.5], [4, 10.8], [9, 10.8]];
  for (const [gx, gy] of lamps) {
    const c = gridToWorld(gx, gy);
    softShadow(ctx, c.x, c.y + 2, 10, 5, 0.25);
    ctx.strokeStyle = miami ? "#475569" : "#8a6a45";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - 46);
    ctx.stroke();
    const col = miami ? "#fde68a" : "#fff7d6";
    glow(ctx, c.x, c.y - 52, 26, miami ? "#fcd34d" : "#fef3c7", 0.55 + 0.05 * Math.sin(time * 2 + gx));
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 52, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.arc(c.x - 2.2, c.y - 54, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // side cabanas / beach bar with draped string lights
  const cabanas: [number, number, string][] = miami ? [[1, 7.5, "#22d3ee"], [12.6, 8, "#f472b6"]] : [[1, 7.5, "#f8fafc"], [12.6, 8, "#fde68a"]];
  for (const [gx, gy, col] of cabanas) {
    const c = gridToWorld(gx, gy);
    for (const [dx, dy] of [[-22, 0], [22, 0], [0, 12], [0, -12]] as const) {
      ctx.strokeStyle = "#a16207";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x + dx, c.y + dy);
      ctx.lineTo(c.x + dx, c.y + dy - 52);
      ctx.stroke();
    }
    // canopy
    ctx.beginPath();
    ctx.moveTo(c.x - 28, c.y - 52);
    ctx.lineTo(c.x, c.y - 66);
    ctx.lineTo(c.x + 28, c.y - 52);
    ctx.lineTo(c.x, c.y - 38);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x - 28, c.y - 52);
    ctx.lineTo(c.x, c.y - 38);
    ctx.lineTo(c.x + 28, c.y - 52);
    ctx.lineTo(c.x + 28, c.y - 47);
    ctx.lineTo(c.x, c.y - 33);
    ctx.lineTo(c.x - 28, c.y - 47);
    ctx.closePath();
    ctx.fillStyle = shade(col, -0.18);
    ctx.fill();
    isoBox(ctx, c.x, c.y, 30, 16, 12, "#f5e6c8", "#d6b98a", "#c2a273");
  }
  // string lights between cabanas and lamps along sides
  const runs: [[number, number], [number, number]][] = [[[1, 7.5], [1.5, 5]], [[12.6, 8], [12.5, 5]], [[2, 9.5], [4, 10.8]]];
  for (const [a, b] of runs) {
    const pa = gridToWorld(a[0], a[1]);
    const pb = gridToWorld(b[0], b[1]);
    ctx.strokeStyle = "rgba(30,41,59,0.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y - 50);
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 36, pb.x, pb.y - 44);
    ctx.stroke();
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 - 36;
      const lx = (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * mx + u * u * pb.x;
      const ly = (1 - u) * (1 - u) * (pa.y - 50) + 2 * (1 - u) * u * my + u * u * (pb.y - 44);
      glow(ctx, lx, ly + 3, 9, "#fde68a", 0.6);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(lx, ly + 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!miami) {
    // Monaco patio umbrellas
    for (const [gx, gy] of [[3.5, 9.6], [9.5, 9.6]] as const) {
      const c = gridToWorld(gx, gy);
      ctx.strokeStyle = "#a16207";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - 58);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 34, c.y - 52);
      ctx.quadraticCurveTo(c.x, c.y - 80, c.x + 34, c.y - 52);
      ctx.quadraticCurveTo(c.x, c.y - 44, c.x - 34, c.y - 52);
      ctx.closePath();
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(c.x - 12, c.y - 50);
      ctx.quadraticCurveTo(c.x - 6, c.y - 70, c.x, c.y - 66);
      ctx.lineTo(c.x + 10, c.y - 49);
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
  // graffiti murals + vaulted arches + pipes on back walls
  const palette = germany ? ["#a855f7", "#22d3ee", "#f472b6", "#818cf8", "#facc15"] : ["#ec4899", "#f59e0b", "#fb7185", "#fbbf24", "#a78bfa"];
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
      // exposed overhead pipes / conduits
      for (const [h, col] of [[WALL_H - 8, "#94a3b8"], [WALL_H - 14, "#64748b"]] as [number, string][]) {
        const p0 = lerp(0), p1 = lerp(1);
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - h);
        ctx.lineTo(p1.x, p1.y - h);
        ctx.stroke();
      }
      if (e.side === "NW" && e.idx === door.y) {
        // heavy industrial steel exit door
        quad(0.12, 0.88, 0, 76);
        ctx.fillStyle = "#334155";
        ctx.fill();
        quad(0.2, 0.8, 1, 70);
        ctx.fillStyle = "#64748b";
        ctx.fill();
        quad(0.22, 0.78, 66, 70);
        ctx.fillStyle = "#94a3b8";
        ctx.fill();
        for (const [u, h] of [[0.26, 8], [0.74, 8], [0.26, 62], [0.74, 62]] as const) {
          const p = lerp(u);
          ctx.fillStyle = "#cbd5e1";
          ctx.beginPath();
          ctx.arc(p.x, p.y - h, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        const hb = lerp(0.66);
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(hb.x, hb.y - 26);
        ctx.lineTo(hb.x, hb.y - 38);
        ctx.stroke();
        continue;
      }
      // vaulted concrete arch recess on alternating tiles
      if (e.idx % 3 === 1) {
        const p0 = lerp(0.12), p1 = lerp(0.88), pm = lerp(0.5);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - 6);
        ctx.lineTo(p0.x, p0.y - 52);
        ctx.quadraticCurveTo(pm.x, pm.y - 92, p1.x, p1.y - 52);
        ctx.lineTo(p1.x, p1.y - 6);
        ctx.closePath();
        ctx.fillStyle = e.side === "NW" ? "rgba(30,27,46,0.55)" : "rgba(24,22,38,0.6)";
        if (!germany) ctx.fillStyle = "rgba(60,36,30,0.5)";
        ctx.fill();
        // arch rim highlight
        ctx.strokeStyle = "rgba(226,232,240,0.22)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // original abstract street-art shapes
      if (e.idx % 2 === 0 && e.idx !== 0) {
        const col = palette[(e.idx + (e.side === "NE" ? 2 : 0)) % palette.length];
        const col2 = palette[(e.idx + 3) % palette.length];
        const m = lerp(0.5);
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(m.x - 6, m.y - 40, 13, 9, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col2;
        ctx.beginPath();
        ctx.ellipse(m.x + 8, m.y - 32, 9, 12, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = shade(col, 0.35);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(m.x - 18, m.y - 22);
        ctx.quadraticCurveTo(m.x - 4, m.y - 30, m.x + 4, m.y - 20);
        ctx.quadraticCurveTo(m.x + 12, m.y - 12, m.x + 20, m.y - 22);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(m.x - 14 + i * 9, m.y - 56 - (i % 2) * 4, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  // concrete pillars
  const pillars: [number, number][] = germany ? [[1, 1], [12, 1]] : [[1, 1], [12, 1], [12, 6]];
  for (const [px, py] of pillars) {
    if (!tileSet.has(px + "," + py)) continue;
    const c = gridToWorld(px, py);
    isoBox(ctx, c.x, c.y, 20, 12, germany ? 100 : 84, "#9a958c", "#6b665f", "#7d7870");
  }

  // towering stacked bass speaker stacks flanking the DJ booth
  for (const sx of [3, 10]) {
    const c = gridToWorld(sx, 1);
    softShadow(ctx, c.x, c.y + 4, 26, 13, 0.45);
    const face: IsoFace = sx < 6 ? 0 : 1;
    for (let i = 0; i < 4; i++) {
      const base = i * 24;
      isoBox(ctx, c.x, c.y - base, 40, 24, 22, "#2b2f3a", "#0b0d12", "#151821", "rgba(255,255,255,0.08)");
      const thump = 1 + pulse * 0.18;
      drawCone(ctx, c.x, c.y - base, 40, 24, face, -0.35, 11, 6.5 * thump, "#475569", "#1f2937");
      drawCone(ctx, c.x, c.y - base, 40, 24, face, 0.4, 11, 5.5 * thump, "#475569", "#1f2937");
    }
  }

  // vaulted arch framing the DJ stage (Germany) / low arch (Seattle)
  const L = gridToWorld(3.6, 0);
  const R = gridToWorld(9.4, 0);
  const archH = germany ? 120 : 96;
  ctx.strokeStyle = germany ? "#8b8d99" : "#a39a90";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(L.x, L.y - 10);
  ctx.lineTo(L.x, L.y - archH + 30);
  ctx.quadraticCurveTo((L.x + R.x) / 2, (L.y + R.y) / 2 - archH - 50, R.x, R.y - archH + 30);
  ctx.lineTo(R.x, R.y - 10);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // ceiling rig spots through the mist
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [gx, col] of [[4.5, germany ? "#e0f2fe" : "#fbcfe8"], [6.5, germany ? "#67e8f9" : "#fcd34d"], [8.5, germany ? "#e0f2fe" : "#f9a8d4"]] as [number, string][]) {
    const sp = gridToWorld(gx, 0.5);
    const sway = Math.sin(time * 0.8 + gx) * 24;
    const g = ctx.createLinearGradient(sp.x, sp.y - 130, sp.x + sway, sp.y + 80);
    g.addColorStop(0, alpha(col, 0.38 + pulse * 0.2));
    g.addColorStop(1, alpha(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sp.x - 3, sp.y - 130);
    ctx.lineTo(sp.x + 3, sp.y - 130);
    ctx.lineTo(sp.x + sway + 40, sp.y + 90);
    ctx.lineTo(sp.x + sway - 40, sp.y + 90);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawUndergroundHaze(ctx: CanvasRenderingContext2D, w: number, h: number, theme: DioramaTheme, time: number) {
  const germany = theme.style === "berlin";
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const cols = germany ? ["#7c3aed", "#4338ca", "#6366f1"] : ["#db2777", "#d97706", "#be185d"];
  for (let i = 0; i < 7; i++) {
    const x = w * (0.1 + i * 0.13) + Math.sin(time * 0.3 + i) * 30;
    const y = h * (0.35 + ((i * 37) % 40) / 100);
    glow(ctx, x, y, 180, cols[i % cols.length], 0.22);
  }
  ctx.restore();
}
