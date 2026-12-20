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
        wallLeft: "#292f3b",
        wallRight: "#1e232d",
        wallCap: "#434c5e",
        baseboard: "#22d3ee",
        slabLeft: "#161a22",
        slabRight: "#0e1117",
        floorA: "#252b36",
        floorB: "#1e232c",
        accentFloor: "#2f3847",
        windowSkyTop: "#05070b",
        windowSkyBot: "#1e1b4b",
        neonA: "#22d3ee",
        neonB: "#a855f7",
        style: "berlin"
      };
    case "seattle-underground":
    default:
      return {
        wallLeft: "#5c3b2e",
        wallRight: "#472d23",
        wallCap: "#7d5544",
        baseboard: "#92400e",
        slabLeft: "#2e211b",
        slabRight: "#201612",
        floorA: "#4a3b30",
        floorB: "#3f3127",
        accentFloor: "#5c493a",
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
  for (const wy of [-16, -34]) {
    ellipse(ctx, c.x + 8, c.y + wy, 6.5 * thump, 7.2 * thump);
    ctx.fillStyle = "#090d16";
    ctx.fill();
    ctx.strokeStyle = alpha(accent, 0.85);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ellipse(ctx, c.x + 8, c.y + wy, 2.4 * thump, 2.6 * thump);
    ctx.fillStyle = accent;
    ctx.fill();
  }
}

function drawLounge(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : "#38bdf8";
  softShadow(ctx, c.x, c.y + 4, 28, 14, 0.34);
  // Warm wood base + plush velvet wraparound cushion
  isoBox(ctx, c.x, c.y, 44, 24, 10, "#475569", "#1e293b", "#334155");
  isoBox(ctx, c.x, c.y - 8, 42, 22, 6, shade(accent, -0.35), shade(accent, -0.52), shade(accent, -0.42), "rgba(255,255,255,0.15)");
  // Backrest bolster
  isoBox(ctx, c.x - 9, c.y - 14, 20, 12, 14, shade(accent, -0.25), shade(accent, -0.48), shade(accent, -0.38));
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
  // Glowing DAW screen
  ctx.fillStyle = "#0ea5e9";
  ctx.fillRect(c.x - 13, c.y - 40, 18, 11);
  // Mini DAW waveform bars
  for (let i = 0; i < 5; i++) {
    const bh = 2 + Math.abs(Math.sin(opts.time * 4 + i)) * 6;
    ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#34d399";
    ctx.fillRect(c.x - 11 + i * 3.2, c.y - 31 - bh, 2, bh);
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
  const flip = rotation % 2 === 1 ? -1 : 1;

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

    case "chair": {
      softShadow(ctx, cx, cy + 4, 22, 11, 0.34);
      // Base / tapered legs
      isoBox(ctx, cx, cy, 24, 14, 6, shade(P, -0.3), "#1e293b", "#0f172a");
      // Seat cushion
      isoBox(ctx, cx, cy - 6, 30, 18, 9, P, shade(P, -0.25), shade(P, -0.35), alpha(A, 0.35));
      // Backrest
      isoBox(ctx, cx - 7 * flip, cy - 14, 16, 12, 16, shade(P, 0.12), shade(P, -0.2), shade(P, -0.32));
      // Accent pillow / trim
      isoBox(ctx, cx - 2 * flip, cy - 14, 10, 7, 5, A, shade(A, -0.2), shade(A, -0.3));
      break;
    }

    case "couch": {
      softShadow(ctx, cx, cy + 5, 32, 16, 0.38);
      if (item.id === "couch-booth") {
        // Wraparound studio velvet lounge booth!
        isoBox(ctx, cx, cy, 52, 28, 10, shade(P, -0.15), shade(P, -0.38), shade(P, -0.45), alpha(A, 0.55));
        isoBox(ctx, cx - 10 * flip, cy - 10, 26, 14, 16, P, shade(P, -0.25), shade(P, -0.35), alpha(A, 0.4));
        isoBox(ctx, cx + 10 * flip, cy - 10, 18, 20, 16, shade(P, 0.06), shade(P, -0.28), shade(P, -0.38), alpha(A, 0.4));
        // Brass trim highlight
        ctx.strokeStyle = A;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy - 4);
        ctx.lineTo(cx, cy + 8);
        ctx.lineTo(cx + 24, cy - 4);
        ctx.stroke();
      } else {
        // Classic sofa / sectional
        isoBox(ctx, cx, cy, 50, 26, 11, P, shade(P, -0.25), shade(P, -0.36), alpha(A, 0.28));
        // Backrest + armrests
        isoBox(ctx, cx - 9 * flip, cy - 11, 34, 12, 15, shade(P, 0.1), shade(P, -0.22), shade(P, -0.34));
        isoBox(ctx, cx + 17 * flip, cy - 8, 10, 16, 10, shade(P, 0.05), shade(P, -0.25), shade(P, -0.35));
        // Accent throw pillows
        isoBox(ctx, cx - 11 * flip, cy - 12, 9, 6, 6, A, shade(A, -0.18), shade(A, -0.28));
        isoBox(ctx, cx + 4 * flip, cy - 12, 9, 6, 6, A, shade(A, -0.18), shade(A, -0.28));
        if (item.style === "modern") glow(ctx, cx, cy + 4, 30, A, 0.24);
      }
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
        ellipse(ctx, cx + 5 * flip, cy - 36, 6.2 * thump, 7.5 * thump);
        ctx.fillStyle = A;
        ctx.fill();
        ellipse(ctx, cx + 6 * flip, cy - 36, 2.4 * thump, 3 * thump);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
      } else if (item.id === "speaker-rack") {
        // Stacked Studio Turntable & Amp Rack!
        isoBox(ctx, cx, cy, 36, 22, 46, "#334155", P, shade(P, -0.25), alpha(A, 0.45));
        // Amp faceplate LEDs
        for (let r = 0; r < 3; r++) {
          const ry = cy - 10 - r * 11;
          ctx.fillStyle = r === 2 ? A : "#fbbf24";
          ctx.fillRect(cx + 3, ry, 10, 2.5);
          ctx.fillStyle = "#34d399";
          ctx.fillRect(cx - 12, ry + 1, 7, 2);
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
        for (const wy of [wy1, wy2]) {
          ellipse(ctx, cx + 6 * flip, cy + wy, 5.8 * thump, 6.4 * thump);
          ctx.fillStyle = "#090d16";
          ctx.fill();
          ctx.strokeStyle = A;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (item.style === "modern") glow(ctx, cx, cy - 24, 28, A, 0.25 + beatPulse * 0.25);
      }
      break;
    }

    case "full-fridge": {
      softShadow(ctx, cx, cy + 4, 24, 12, 0.38);
      isoBox(ctx, cx, cy, 32, 20, 52, shade(P, 0.18), P, shade(P, -0.22), "rgba(255,255,255,0.22)");
      // Freezer seam & chrome handle
      ctx.strokeStyle = "rgba(15,23,42,0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 34);
      ctx.lineTo(cx + 16, cy - 42);
      ctx.stroke();
      ctx.strokeStyle = A;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy - 44);
      ctx.lineTo(cx + 5, cy - 36);
      ctx.moveTo(cx + 5, cy - 30);
      ctx.lineTo(cx + 5, cy - 14);
      ctx.stroke();
      if (item.style === "modern") {
        ctx.fillStyle = A;
        ctx.fillRect(cx + 8, cy - 34, 5, 11);
        glow(ctx, cx + 10, cy - 28, 18, A, 0.3);
      }
      break;
    }

    case "mini-fridge": {
      softShadow(ctx, cx, cy + 4, 20, 10, 0.34);
      isoBox(ctx, cx, cy, 26, 16, 26, shade(P, 0.18), P, shade(P, -0.22), "rgba(255,255,255,0.2)");
      if (item.style === "modern") {
        // Glowing glass cooler front
        ctx.fillStyle = alpha(A, 0.45);
        ctx.fillRect(cx + 2, cy - 20, 10, 14);
        glow(ctx, cx + 7, cy - 13, 18, A, 0.32);
      } else {
        ctx.strokeStyle = A;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + 5, cy - 20);
        ctx.lineTo(cx + 5, cy - 8);
        ctx.stroke();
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

  // 1. Cutaway architectural back walls (NW & NE edges)
  drawDioramaWalls(ctx, opts, tileSet, theme);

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
        else if (p.kind === "speaker") drawVenueSpeaker(ctx, p, opts);
        else if (p.kind === "lounge") drawLounge(ctx, p, opts);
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

  ctx.restore();
}
