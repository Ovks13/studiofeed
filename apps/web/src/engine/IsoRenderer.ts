import {
  AvatarConfig,
  ClothingOption,
  CLOTHING_CATALOG,
  Direction8,
  FurnitureItem,
  FURNITURE_CATALOG,
  PlacedFurniture,
  VenueInfo
} from "@studiofeed/shared";
import { SceneLayout, VenueProp } from "../data/WorldLayouts";
import { tileKey } from "./Pathfinding";

export const TILE_W = 64;
export const TILE_H = 32;

export type SceneKind = { type: "venue"; venue: VenueInfo } | { type: "private"; accent: string };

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
}

export interface RenderOptions {
  layout: SceneLayout;
  scene: SceneKind;
  furniture: PlacedFurniture[];
  characters: RenderCharacter[];
  camera: { x: number; y: number };
  zoom: number;
  time: number;
  audioPulse: number;
  currentStep: number;
  showProximityCircle: boolean;
  proximityRadius: number;
  targetMarker?: { x: number; y: number; t: number } | null;
  placementGhost?: { itemId: string; x: number; y: number; rotation: number; valid: boolean } | null;
  selectedFurnitureId?: string | null;
  highlightDesk?: boolean;
}

const FURNITURE_BY_ID = new Map<string, FurnitureItem>(FURNITURE_CATALOG.map((f) => [f.id, f]));
const CLOTHING_BY_ID = new Map<string, ClothingOption>(CLOTHING_CATALOG.map((c) => [c.id, c]));

// Screen-space direction vectors (y down) for each of the 8 facings.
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

export function gridToWorld(gx: number, gy: number): { x: number; y: number } {
  return { x: (gx - gy) * (TILE_W / 2), y: (gx + gy) * (TILE_H / 2) };
}

export function worldToGrid(wx: number, wy: number): { x: number; y: number } {
  const a = wx / (TILE_W / 2);
  const b = wy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Convert a screen-space direction (e.g. joystick / WASD) into a grid-space direction. */
export function screenDirToGrid(sx: number, sy: number): { x: number; y: number } {
  const u = sx / (TILE_W / 2);
  const v = sy / (TILE_H / 2);
  return { x: (u + v) / 2, y: (v - u) / 2 };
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

/** Draw an isometric box centered on tile center (cx, cy) = top-center of footprint. */
function isoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fw: number,
  fh: number,
  height: number,
  top: string,
  left: string,
  right: string
) {
  const hw = (fw * TILE_W) / 2;
  const hh = (fh * TILE_H) / 2;
  // footprint corners: top (cx, cy - hh), right (cx+hw, cy), bottom (cx, cy+hh), left (cx-hw, cy)
  const tY = cy - hh;
  const bY = cy + hh;
  // left face
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, bY);
  ctx.lineTo(cx, bY - height);
  ctx.lineTo(cx - hw, cy - height);
  ctx.closePath();
  ctx.fillStyle = left;
  ctx.fill();
  // right face
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy);
  ctx.lineTo(cx, bY);
  ctx.lineTo(cx, bY - height);
  ctx.lineTo(cx + hw, cy - height);
  ctx.closePath();
  ctx.fillStyle = right;
  ctx.fill();
  // top face
  ctx.beginPath();
  ctx.moveTo(cx, tY - height);
  ctx.lineTo(cx + hw, cy - height);
  ctx.lineTo(cx, bY - height);
  ctx.lineTo(cx - hw, cy - height);
  ctx.closePath();
  ctx.fillStyle = top;
  ctx.fill();
}

function softShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.32) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, "rgba(0,0,0," + a + ")");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, Math.min(1, strength)));
  g.addColorStop(0.5, alpha(color, Math.min(1, strength) * 0.35));
  g.addColorStop(1, alpha(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ellipse(ctx, x, y, r, r * 0.8);
  ctx.fill();
  ctx.restore();
}

// ---------- backdrop ----------
function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions, horizon: number) {
  const { scene, time } = opts;
  if (scene.type === "private") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#141a2b");
    g.addColorStop(1, "#070a12");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    glow(ctx, w * 0.5, h * 0.35, Math.max(w, h) * 0.55, scene.accent, 0.12);
    return;
  }
  const v = scene.venue;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, v.skyTop);
  g.addColorStop(0.6, v.skyBottom);
  g.addColorStop(1, shade(v.skyBottom, -0.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (v.vibe === "rooftop") {
    // stars
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 97.3) % 1 === 0 ? 0 : (i * 137.5) % w);
      const sy = (i * 53.7) % Math.max(40, horizon * 0.8);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + i));
      ctx.globalAlpha = tw * 0.7;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    // sun glow for LA
    if (v.id === "la-rooftop") {
      glow(ctx, w * 0.72, horizon - 10, 220, "#fb923c", 0.55);
      ctx.fillStyle = "#fdba74";
      ellipse(ctx, w * 0.72, horizon - 6, 46, 46);
      ctx.fill();
    } else {
      // moon
      glow(ctx, w * 0.2, horizon * 0.35, 120, "#c7d2fe", 0.25);
      ctx.fillStyle = "#e0e7ff";
      ellipse(ctx, w * 0.2, horizon * 0.35, 22, 22);
      ctx.fill();
    }
    // skyline
    const base = horizon + 40;
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? alpha(shade(v.skyBottom, -0.35), 0.85) : alpha("#05070d", 0.92);
      let x = -20;
      let i = layer * 31;
      while (x < w + 40) {
        const bw = 34 + ((i * 37) % 46);
        const bh = (layer === 0 ? 70 : 40) + ((i * 53) % (layer === 0 ? 130 : 90));
        ctx.fillRect(x, base - bh + layer * 30, bw, bh + 200);
        if (layer === 1) {
          ctx.fillStyle = alpha(v.secondaryColor, 0.55);
          for (let wy = base - bh + layer * 30 + 8; wy < base + 10; wy += 14) {
            for (let wx = x + 6; wx < x + bw - 6; wx += 12) {
              if (((wx * 7 + wy * 3) | 0) % 5 < 2) ctx.fillRect(wx, wy, 4, 6);
            }
          }
          ctx.fillStyle = alpha("#05070d", 0.92);
        }
        x += bw + 6;
        i++;
      }
    }
  } else if (v.vibe === "beach") {
    // sun / moon
    const monaco = v.id === "monaco-beach";
    glow(ctx, w * 0.75, horizon - 40, 200, monaco ? "#fde68a" : "#fbcfe8", 0.45);
    ctx.fillStyle = monaco ? "#fef3c7" : "#fdf2f8";
    ellipse(ctx, w * 0.75, horizon - 40, 34, 34);
    ctx.fill();
    // ocean band
    const og = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 90);
    og.addColorStop(0, alpha(monaco ? "#38bdf8" : "#22d3ee", 0.85));
    og.addColorStop(1, alpha(monaco ? "#0c4a6e" : "#0e7490", 0.9));
    ctx.fillStyle = og;
    ctx.fillRect(0, horizon - 30, w, 130);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 6; r++) {
      ctx.beginPath();
      const yy = horizon - 20 + r * 16;
      for (let x = 0; x <= w; x += 12) {
        const y = yy + Math.sin(x * 0.02 + time * 1.2 + r) * 3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (monaco) {
      // distant yachts
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.moveTo(w * 0.25, horizon - 2);
      ctx.lineTo(w * 0.25 + 50, horizon - 2);
      ctx.lineTo(w * 0.25 + 42, horizon + 6);
      ctx.lineTo(w * 0.25 + 8, horizon + 6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.25 + 24, horizon - 4);
      ctx.lineTo(w * 0.25 + 24, horizon - 34);
      ctx.lineTo(w * 0.25 + 42, horizon - 6);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // underground: ceiling beams & hanging lights
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    for (let x = 0; x < w; x += 140) ctx.fillRect(x, 0, 18, horizon + 60);
    for (let i = 0; i < 6; i++) {
      const lx = (w / 6) * i + w / 12;
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, 40);
      ctx.stroke();
      const col = i % 2 === 0 ? v.accentColor : v.secondaryColor;
      glow(ctx, lx, 46, 70, col, 0.5 + 0.2 * Math.sin(time * 2 + i));
      ctx.fillStyle = shade(col, 0.4);
      ellipse(ctx, lx, 44, 8, 6);
      ctx.fill();
    }
    if (v.id === "seattle-underground") {
      // brick pattern hint
      ctx.strokeStyle = "rgba(180,90,60,0.12)";
      ctx.lineWidth = 1;
      for (let y = 0; y < horizon + 80; y += 12) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
  }
}

// ---------- tiles ----------
function drawTiles(ctx: CanvasRenderingContext2D, opts: RenderOptions) {
  const { layout, scene, time } = opts;
  const sorted = [...layout.tiles].sort((a, b) => a.x + a.y - (b.x + b.y));
  let primary = "#2a2e3d";
  let secondary = "#232635";
  let accent = "#38bdf8";
  let stage = "#fb7185";
  if (scene.type === "venue") {
    primary = scene.venue.floorPrimary;
    secondary = scene.venue.floorSecondary;
    accent = scene.venue.accentColor;
    stage = scene.venue.stageAccent;
  } else {
    primary = "#3a3346";
    secondary = "#332d3e";
    accent = scene.accent;
    stage = scene.accent;
  }

  // platform edge (thickness) for a floating-diorama look
  const keys = new Set(layout.tiles.map((t) => tileKey(t.x, t.y)));
  for (const t of sorted) {
    const c = gridToWorld(t.x, t.y);
    const depth = 14;
    const edgeL = !keys.has(tileKey(t.x, t.y + 1));
    const edgeR = !keys.has(tileKey(t.x + 1, t.y));
    if (edgeL) {
      ctx.beginPath();
      ctx.moveTo(c.x - TILE_W / 2, c.y);
      ctx.lineTo(c.x, c.y + TILE_H / 2);
      ctx.lineTo(c.x, c.y + TILE_H / 2 + depth);
      ctx.lineTo(c.x - TILE_W / 2, c.y + depth);
      ctx.closePath();
      ctx.fillStyle = shade(secondary, -0.55);
      ctx.fill();
    }
    if (edgeR) {
      ctx.beginPath();
      ctx.moveTo(c.x + TILE_W / 2, c.y);
      ctx.lineTo(c.x, c.y + TILE_H / 2);
      ctx.lineTo(c.x, c.y + TILE_H / 2 + depth);
      ctx.lineTo(c.x + TILE_W / 2, c.y + depth);
      ctx.closePath();
      ctx.fillStyle = shade(secondary, -0.4);
      ctx.fill();
    }
  }

  for (const t of sorted) {
    const c = gridToWorld(t.x, t.y);
    const checker = (t.x + t.y) % 2 === 0;
    let base = checker ? primary : secondary;
    if (t.kind === "stage") base = shade(stage, checker ? -0.45 : -0.55);
    if (t.kind === "accent") base = shade(accent, checker ? -0.62 : -0.68);
    diamond(ctx, c.x, c.y, TILE_W, TILE_H);
    if (t.kind === "water") {
      const wg = ctx.createLinearGradient(c.x, c.y - TILE_H / 2, c.x, c.y + TILE_H / 2);
      const wave = 0.5 + 0.5 * Math.sin(time * 1.6 + t.x * 0.7 + t.y * 0.5);
      wg.addColorStop(0, shade("#0ea5e9", -0.1 + wave * 0.2));
      wg.addColorStop(1, shade("#0369a1", -0.1));
      ctx.fillStyle = wg;
    } else {
      const fg = ctx.createLinearGradient(c.x - TILE_W / 2, c.y - TILE_H / 2, c.x + TILE_W / 2, c.y + TILE_H / 2);
      fg.addColorStop(0, shade(base, 0.08));
      fg.addColorStop(1, shade(base, -0.08));
      ctx.fillStyle = fg;
    }
    ctx.fill();
    ctx.strokeStyle = t.kind === "water" ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (t.kind === "stage") {
      // LED edge strips on stage border
      ctx.strokeStyle = alpha(stage, 0.55 + 0.35 * opts.audioPulse);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// ---------- stage ----------
function drawStage(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.stageAccent : opts.scene.accent;
  const pulse = opts.audioPulse;

  // backdrop wall / LED screen behind the booth
  const backY = c.y - 6;
  ctx.save();
  glow(ctx, c.x, backY - 60, 150, accent, 0.35 + pulse * 0.4);
  rr(ctx, c.x - 92, backY - 118, 184, 92, 10);
  const sg = ctx.createLinearGradient(c.x - 92, backY - 118, c.x + 92, backY - 26);
  sg.addColorStop(0, "#0b0f1a");
  sg.addColorStop(0.5, shade(accent, -0.7));
  sg.addColorStop(1, "#0b0f1a");
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = alpha(accent, 0.8);
  ctx.lineWidth = 2;
  ctx.stroke();
  // equalizer bars on screen
  for (let i = 0; i < 16; i++) {
    const bh = 10 + 60 * Math.abs(Math.sin(opts.time * 3 + i * 0.7)) * (0.25 + pulse * 0.9 + 0.15);
    const bx = c.x - 84 + i * 10.6;
    ctx.fillStyle = alpha(i % 2 ? accent : "#ffffff", 0.75);
    rr(ctx, bx, backY - 32 - bh, 7, bh, 3);
    ctx.fill();
  }
  ctx.restore();

  // moving light beams
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const ang = Math.sin(opts.time * 0.9 + i * 2.1) * 0.6;
    const col = i === 1 ? "#ffffff" : accent;
    const g = ctx.createLinearGradient(c.x, backY - 110, c.x + Math.sin(ang) * 160, backY + 60);
    g.addColorStop(0, alpha(col, 0.28 + pulse * 0.2));
    g.addColorStop(1, alpha(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c.x - 60 + i * 60, backY - 112);
    ctx.lineTo(c.x - 60 + i * 60 + Math.sin(ang) * 150 - 40, backY + 70);
    ctx.lineTo(c.x - 60 + i * 60 + Math.sin(ang) * 150 + 40, backY + 70);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // raised platform
  isoBox(ctx, c.x, c.y + 8, 3.6, 2.2, 12, shade("#1f2433", 0.05), "#11141d", "#171b26");
  // DJ booth
  isoBox(ctx, c.x, c.y + 10, 1.8, 0.9, 26, shade(accent, -0.35), "#0f1320", "#161b2b");
  // glowing booth front panel stripe
  ctx.fillStyle = alpha(accent, 0.6 + pulse * 0.4);
  ctx.beginPath();
  ctx.moveTo(c.x - 1.8 * 32 + 6, c.y + 10 - 18);
  ctx.lineTo(c.x, c.y + 10 + 0.9 * 16 - 20);
  ctx.lineTo(c.x, c.y + 10 + 0.9 * 16 - 15);
  ctx.lineTo(c.x - 1.8 * 32 + 6, c.y + 10 - 13);
  ctx.closePath();
  ctx.fill();
  // turntables
  ctx.fillStyle = "#0b0e16";
  ellipse(ctx, c.x - 16, c.y - 18, 9, 4.5);
  ctx.fill();
  ellipse(ctx, c.x + 16, c.y - 18, 9, 4.5);
  ctx.fill();
  ctx.strokeStyle = alpha(accent, 0.9);
  ctx.lineWidth = 1.5;
  ellipse(ctx, c.x - 16, c.y - 18, 6, 3);
  ctx.stroke();
  ellipse(ctx, c.x + 16, c.y - 18, 6, 3);
  ctx.stroke();

  // label
  if (p.label) {
    ctx.font = "700 12px -apple-system, Segoe UI, Roboto, sans-serif";
    const tw = ctx.measureText(p.label).width;
    rr(ctx, c.x - tw / 2 - 8, backY - 142, tw + 16, 20, 10);
    ctx.fillStyle = "rgba(8,11,20,0.8)";
    ctx.fill();
    ctx.strokeStyle = alpha(accent, 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.label, c.x, backY - 132);
  }
}

function drawSpeaker(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions, item?: FurnitureItem, rot = 0) {
  const c = gridToWorld(p.x, p.y);
  const accent = item ? item.accentColor : opts.scene.type === "venue" ? opts.scene.venue.accentColor : "#38bdf8";
  const body = item ? item.primaryColor : "#151923";
  const pulse = opts.audioPulse;
  const tall = item && item.style === "mid-century" ? 40 : 52;
  softShadow(ctx, c.x, c.y + 6, 26, 12);
  isoBox(ctx, c.x, c.y + 6, 0.72, 0.72, tall, shade(body, 0.18), shade(body, -0.25), shade(body, -0.1));
  // front face cones on the left face
  const fx = c.x - 12;
  const fy = c.y + 6 - tall / 2 + 4;
  const bump = 1 + pulse * 0.25;
  ctx.fillStyle = "#05070c";
  ellipse(ctx, fx, fy + 8, 8 * bump, 9 * bump);
  ctx.fill();
  ellipse(ctx, fx + 1, fy - 12, 4.5, 5);
  ctx.fill();
  ctx.strokeStyle = alpha(accent, 0.7 + pulse * 0.3);
  ctx.lineWidth = 2;
  ellipse(ctx, fx, fy + 8, 8 * bump, 9 * bump);
  ctx.stroke();
  ctx.fillStyle = alpha(accent, 0.9);
  ellipse(ctx, fx, fy + 8, 2.5, 3);
  ctx.fill();
  if (pulse > 0.05) glow(ctx, fx, fy + 8, 30 + pulse * 20, accent, 0.35 * pulse);
  void rot;
}

function drawLounge(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.secondaryColor : "#a855f7";
  softShadow(ctx, c.x, c.y + 8, 40, 16);
  // sofa base
  isoBox(ctx, c.x, c.y + 6, 1.8, 0.9, 12, shade(accent, -0.35), shade(accent, -0.6), shade(accent, -0.5));
  // backrest
  isoBox(ctx, c.x - 8, c.y - 2, 1.8, 0.3, 30, shade(accent, -0.2), shade(accent, -0.55), shade(accent, -0.45));
  // cushions
  ctx.fillStyle = shade(accent, -0.1);
  ellipse(ctx, c.x - 10, c.y - 2, 12, 5);
  ctx.fill();
  ellipse(ctx, c.x + 12, c.y + 2, 12, 5);
  ctx.fill();
}

function drawBar(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : "#f59e0b";
  softShadow(ctx, c.x, c.y + 10, 60, 20);
  isoBox(ctx, c.x, c.y + 4, 2.6, 1.0, 30, "#2b2f3d", "#171a24", "#1e2230");
  // counter top highlight
  isoBox(ctx, c.x, c.y + 4, 2.8, 1.15, 34, shade("#3b4154", 0.1), "#171a24", "#1e2230");
  // under-glow
  ctx.strokeStyle = alpha(accent, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c.x - 2.6 * 32 + 4, c.y + 4 - 2);
  ctx.lineTo(c.x, c.y + 4 + 1.0 * 16 + 2);
  ctx.stroke();
  glow(ctx, c.x - 20, c.y + 10, 50, accent, 0.25);
  // bottles on back shelf
  for (let i = 0; i < 5; i++) {
    const bx = c.x - 30 + i * 14;
    const by = c.y - 38;
    ctx.fillStyle = ["#f59e0b", "#22d3ee", "#f43f5e", "#a3e635", "#e2e8f0"][i];
    rr(ctx, bx, by, 5, 16, 2);
    ctx.fill();
  }
}

function drawPalm(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  softShadow(ctx, c.x + 6, c.y + 4, 30, 10, 0.35);
  // trunk
  const tg = ctx.createLinearGradient(c.x - 5, 0, c.x + 5, 0);
  tg.addColorStop(0, "#6b4423");
  tg.addColorStop(0.5, "#9a6a3a");
  tg.addColorStop(1, "#5a371b");
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(c.x - 4, c.y + 4);
  ctx.quadraticCurveTo(c.x - 8, c.y - 40, c.x - 2, c.y - 78);
  ctx.lineTo(c.x + 5, c.y - 78);
  ctx.quadraticCurveTo(c.x + 1, c.y - 40, c.x + 4, c.y + 4);
  ctx.closePath();
  ctx.fill();
  const sway = Math.sin(opts.time * 1.3 + p.x) * 3;
  const topX = c.x + 1;
  const topY = c.y - 80;
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * 2 * i) / 7 + 0.3;
    const ex = topX + Math.cos(a) * 46 + sway;
    const ey = topY + Math.sin(a) * 18 + 14;
    const g = ctx.createLinearGradient(topX, topY, ex, ey);
    g.addColorStop(0, "#34d399");
    g.addColorStop(1, "#065f46");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * 26 + Math.sin(a) * 10, topY + Math.sin(a) * 10 - 12, ex, ey);
    ctx.quadraticCurveTo(topX + Math.cos(a) * 26 - Math.sin(a) * 8, topY + Math.sin(a) * 10 + 2, topX, topY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#78350f";
  ellipse(ctx, topX - 3, topY + 4, 3, 3);
  ctx.fill();
  ellipse(ctx, topX + 4, topY + 5, 3, 3);
  ctx.fill();
}

function drawDeskPc(ctx: CanvasRenderingContext2D, p: VenueProp, opts: RenderOptions) {
  const c = gridToWorld(p.x, p.y);
  if (opts.highlightDesk) {
    const k = 0.5 + 0.5 * Math.sin(opts.time * 3);
    glow(ctx, c.x, c.y - 10, 60, "#38bdf8", 0.3 + k * 0.3);
  }
  softShadow(ctx, c.x, c.y + 8, 42, 16);
  // desk top + legs
  isoBox(ctx, c.x, c.y + 6, 1.6, 0.9, 24, "#a16207", "#5b3a12", "#6f4716");
  // monitor
  const mx = c.x - 4;
  const my = c.y - 22;
  rr(ctx, mx - 20, my - 30, 40, 27, 3);
  ctx.fillStyle = "#0b0f19";
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // screen content: DAW tracks
  const scr = ctx.createLinearGradient(mx - 18, my - 28, mx + 18, my - 5);
  scr.addColorStop(0, "#0ea5e9");
  scr.addColorStop(1, "#7c3aed");
  ctx.fillStyle = scr;
  ctx.fillRect(mx - 18, my - 28, 36, 23);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 4; i++) {
    const wdt = 8 + ((i * 7 + Math.floor(opts.time * 4)) % 20);
    ctx.fillRect(mx - 15, my - 25 + i * 5.2, Math.min(30, wdt), 2.6);
  }
  glow(ctx, mx, my - 16, 34, "#38bdf8", 0.35);
  // stand
  ctx.fillStyle = "#334155";
  ctx.fillRect(mx - 2, my - 3, 4, 6);
  // keyboard
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(c.x - 14, c.y - 12);
  ctx.lineTo(c.x + 2, c.y - 6);
  ctx.lineTo(c.x - 4, c.y - 2);
  ctx.lineTo(c.x - 20, c.y - 8);
  ctx.closePath();
  ctx.fill();
  // label
  ctx.font = "700 11px -apple-system, Segoe UI, Roboto, sans-serif";
  const label = "Studio PC";
  const tw = ctx.measureText(label).width;
  rr(ctx, c.x - tw / 2 - 7, c.y - 80, tw + 14, 18, 9);
  ctx.fillStyle = "rgba(8,11,20,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56,189,248,0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#e0f2fe";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, c.x, c.y - 71);
}

// ---------- furniture ----------
function drawFurniture(ctx: CanvasRenderingContext2D, f: { itemId: string; x: number; y: number; rotation: number }, opts: RenderOptions, ghost?: { valid: boolean }) {
  const item = FURNITURE_BY_ID.get(f.itemId);
  if (!item) return;
  const c = gridToWorld(f.x, f.y);
  const P = item.primaryColor;
  const A = item.accentColor;
  const rot = f.rotation % 4;
  const flip = rot === 1 || rot === 2 ? -1 : 1;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.6;

  switch (item.category) {
    case "rug": {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(rot % 2 === 1 ? 0 : 0);
      const w = rot % 2 === 1 ? 1.6 : 2.2;
      const h = rot % 2 === 1 ? 2.2 : 1.6;
      diamond(ctx, 0, 0, w * TILE_W * 0.9, h * TILE_H * 0.9);
      const g = ctx.createLinearGradient(-40, -20, 40, 20);
      g.addColorStop(0, P);
      g.addColorStop(1, shade(P, -0.3));
      ctx.fillStyle = g;
      ctx.fill();
      diamond(ctx, 0, 0, w * TILE_W * 0.62, h * TILE_H * 0.62);
      ctx.strokeStyle = A;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (item.style === "retro") {
        ctx.fillStyle = alpha(A, 0.8);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ellipse(ctx, Math.cos(a) * 22, Math.sin(a) * 11, 3, 2);
          ctx.fill();
        }
      } else if (item.style === "mid-century") {
        ctx.fillStyle = alpha(A, 0.7);
        ctx.fillRect(-10, -5, 9, 9);
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillRect(2, -4, 8, 8);
      } else {
        ctx.strokeStyle = alpha(A, 0.55);
        ctx.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 10 - 8, -10 + Math.abs(i) * 2);
          ctx.lineTo(i * 10 + 8, 10 - Math.abs(i) * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case "chair": {
      softShadow(ctx, c.x, c.y + 6, 24, 10);
      if (item.style === "retro") {
        // round swivel base
        ctx.fillStyle = "#a1a1aa";
        ellipse(ctx, c.x, c.y + 4, 14, 6);
        ctx.fill();
        ctx.fillStyle = shade(P, -0.1);
        ellipse(ctx, c.x, c.y - 6, 18, 9);
        ctx.fill();
        // rounded shell back
        const g = ctx.createRadialGradient(c.x - 6, c.y - 26, 2, c.x, c.y - 18, 24);
        g.addColorStop(0, shade(P, 0.3));
        g.addColorStop(1, shade(P, -0.25));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(c.x - 2 * flip, c.y - 20, 17, 16, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(c.x + 15, c.y - 8);
        ctx.quadraticCurveTo(c.x, c.y + 2, c.x - 17, c.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = alpha(A, 0.5);
        ctx.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(c.x + i * 6, c.y - 32 + Math.abs(i) * 2);
          ctx.lineTo(c.x + i * 6, c.y - 10);
          ctx.stroke();
        }
      } else if (item.style === "mid-century") {
        // tapered wooden legs
        ctx.strokeStyle = P;
        ctx.lineWidth = 3;
        [[-10, 4], [10, 4], [-6, -2], [8, -2]].forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.moveTo(c.x + dx, c.y + dy - 8);
          ctx.lineTo(c.x + dx * 1.3, c.y + dy + 6);
          ctx.stroke();
        });
        ctx.fillStyle = A;
        ellipse(ctx, c.x, c.y - 8, 17, 8);
        ctx.fill();
        ctx.fillStyle = shade(A, 0.15);
        rr(ctx, c.x - 15, c.y - 34, 30, 24, 8);
        ctx.fill();
        ctx.fillStyle = shade(P, 0.1);
        rr(ctx, c.x - 17, c.y - 36, 34, 8, 4);
        ctx.fill();
      } else {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(c.x - 2, c.y - 8, 4, 12);
        ellipse(ctx, c.x, c.y + 4, 12, 5);
        ctx.fill();
        const g = ctx.createLinearGradient(c.x - 16, c.y - 30, c.x + 16, c.y);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(1, shade(P, -0.15));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(c.x - 16, c.y - 30);
        ctx.quadraticCurveTo(c.x - 18, c.y - 4, c.x, c.y - 4);
        ctx.quadraticCurveTo(c.x + 18, c.y - 4, c.x + 16, c.y - 30);
        ctx.quadraticCurveTo(c.x, c.y - 38, c.x - 16, c.y - 30);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = alpha(A, 0.9);
        ctx.lineWidth = 2;
        ctx.stroke();
        glow(ctx, c.x, c.y - 16, 26, A, 0.25);
      }
      break;
    }
    case "couch": {
      softShadow(ctx, c.x, c.y + 8, 46, 16);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(flip, 1);
      // legs
      ctx.fillStyle = item.style === "modern" ? "#0f172a" : "#78350f";
      ctx.fillRect(-34, -2, 4, 8);
      ctx.fillRect(30, -2, 4, 8);
      // base
      const bg = vGrad(ctx, -14, 6, [
        [0, shade(P, 0.15)],
        [1, shade(P, -0.25)]
      ]);
      rr(ctx, -38, -14, 76, 20, item.style === "modern" ? 4 : 8);
      ctx.fillStyle = bg;
      ctx.fill();
      // back
      rr(ctx, -38, -36, 76, 26, item.style === "retro" ? 6 : 10);
      ctx.fillStyle = shade(P, -0.05);
      ctx.fill();
      // arms
      rr(ctx, -42, -28, 12, 30, 6);
      ctx.fillStyle = shade(P, 0.08);
      ctx.fill();
      rr(ctx, 30, -28, 12, 30, 6);
      ctx.fill();
      // cushions
      for (let i = 0; i < 3; i++) {
        rr(ctx, -30 + i * 20, -16, 19, 9, 4);
        ctx.fillStyle = shade(P, 0.22);
        ctx.fill();
      }
      if (item.style === "mid-century") {
        ctx.fillStyle = alpha(shade(P, -0.5), 0.7);
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++) {
            ellipse(ctx, -22 + i * 22, -30 + j * 8, 1.6, 1.6);
            ctx.fill();
          }
      }
      if (item.style === "retro") {
        ctx.strokeStyle = alpha(A, 0.45);
        ctx.lineWidth = 1;
        for (let i = -34; i < 36; i += 4) {
          ctx.beginPath();
          ctx.moveTo(i, -34);
          ctx.lineTo(i, -14);
          ctx.stroke();
        }
      }
      if (item.style === "modern") {
        glow(ctx, 0, 4, 40, A, 0.4);
        ctx.strokeStyle = alpha(A, 0.9);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-36, 4);
        ctx.lineTo(36, 4);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case "speaker": {
      drawSpeaker(ctx, { id: "f", kind: "speaker", x: f.x, y: f.y }, opts, item, rot);
      break;
    }
    case "full-fridge":
    case "mini-fridge": {
      const mini = item.category === "mini-fridge";
      const hgt = mini ? 30 : 58;
      const fw = mini ? 0.62 : 0.8;
      softShadow(ctx, c.x, c.y + 6, mini ? 20 : 28, 10);
      const radius = item.style === "retro" ? 8 : 3;
      void radius;
      isoBox(ctx, c.x, c.y + 6, fw, fw, hgt, shade(P, 0.25), shade(P, -0.2), shade(P, -0.05));
      // door seam and handle on left face
      const lx = c.x - fw * 16;
      const ly = c.y + 6;
      if (!mini) {
        ctx.strokeStyle = alpha("#000000", 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx + 2, ly - hgt + 20);
        ctx.lineTo(c.x - 2, ly + fw * 16 - hgt + 18);
        ctx.stroke();
      }
      ctx.strokeStyle = item.style === "mid-century" ? A : "#e5e7eb";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx + 6, ly - hgt + (mini ? 8 : 10));
      ctx.lineTo(lx + 6, ly - hgt + (mini ? 20 : 26));
      ctx.stroke();
      if (item.style === "modern") {
        ctx.fillStyle = alpha(A, 0.75);
        ctx.fillRect(c.x - fw * 14, ly - hgt + 6, 4, 6);
        glow(ctx, c.x - 8, ly - hgt / 2, 26, A, 0.3);
      }
      if (item.style === "retro") {
        ctx.fillStyle = alpha(A, 0.7);
        ellipse(ctx, c.x + 6, ly - hgt + 6, 5, 2.5);
        ctx.fill();
      }
      break;
    }
    case "poster": {
      softShadow(ctx, c.x, c.y + 4, 20, 8, 0.25);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(flip, 1);
      // easel legs
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.lineTo(-4, -30);
      ctx.moveTo(14, 4);
      ctx.lineTo(4, -30);
      ctx.stroke();
      // frame
      const frame = item.style === "mid-century" ? "#92400e" : item.style === "retro" ? "#fef3c7" : "#0f172a";
      rr(ctx, -20, -66, 40, 44, 3);
      ctx.fillStyle = frame;
      ctx.fill();
      const art = ctx.createLinearGradient(-16, -62, 16, -26);
      art.addColorStop(0, P);
      art.addColorStop(1, shade(P, -0.4));
      ctx.fillStyle = art;
      ctx.fillRect(-16, -62, 32, 36);
      if (item.style === "retro") {
        ctx.fillStyle = "#111827";
        ellipse(ctx, 0, -44, 11, 11);
        ctx.fill();
        ctx.strokeStyle = A;
        ctx.lineWidth = 1;
        ellipse(ctx, 0, -44, 7, 7);
        ctx.stroke();
        ctx.fillStyle = A;
        ellipse(ctx, 0, -44, 2.5, 2.5);
        ctx.fill();
      } else if (item.style === "mid-century") {
        ctx.fillStyle = A;
        ctx.fillRect(-12, -58, 24, 4);
        ctx.fillStyle = "#fde68a";
        ctx.beginPath();
        ctx.arc(-4, -42, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(4, -50, 2, 16);
      } else {
        glow(ctx, 0, -44, 30, A, 0.55);
        ctx.strokeStyle = A;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -34);
        ctx.lineTo(-4, -50);
        ctx.lineTo(3, -40);
        ctx.lineTo(12, -56);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }

  if (opts.selectedFurnitureId && !ghost && (f as PlacedFurniture).instanceId === opts.selectedFurnitureId) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    diamond(ctx, c.x, c.y, TILE_W * 1.05, TILE_H * 1.05);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (ghost) {
    ctx.strokeStyle = ghost.valid ? "#34d399" : "#fb7185";
    ctx.lineWidth = 2.5;
    diamond(ctx, c.x, c.y, TILE_W, TILE_H);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- characters ----------
const BODY: Record<string, { w: number; hip: number; h: number }> = {
  slim: { w: 0.86, hip: 0.9, h: 1.0 },
  athletic: { w: 1.0, hip: 0.98, h: 1.02 },
  curvy: { w: 0.98, hip: 1.2, h: 0.98 },
  broad: { w: 1.22, hip: 1.08, h: 1.04 }
};

function drawHairBack(ctx: CanvasRenderingContext2D, hx: number, hy: number, r: number, style: string, color: string, back: boolean) {
  ctx.fillStyle = shade(color, -0.15);
  switch (style) {
    case "long":
      rr(ctx, hx - r * 1.15, hy - r * 0.6, r * 2.3, r * 2.8, r * 0.8);
      ctx.fill();
      break;
    case "ponytail":
      ctx.beginPath();
      ctx.moveTo(hx + r * 0.6, hy - r * 0.4);
      ctx.quadraticCurveTo(hx + r * 2.0, hy + r * 0.2, hx + r * 1.5, hy + r * 2.2);
      ctx.quadraticCurveTo(hx + r * 1.1, hy + r * 1.0, hx + r * 0.4, hy + r * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    case "afro":
      ellipse(ctx, hx, hy - r * 0.25, r * 1.55, r * 1.45);
      ctx.fill();
      break;
    case "buns":
      ellipse(ctx, hx - r * 0.95, hy - r * 0.85, r * 0.5, r * 0.5);
      ctx.fill();
      ellipse(ctx, hx + r * 0.95, hy - r * 0.85, r * 0.5, r * 0.5);
      ctx.fill();
      break;
    case "bob":
      rr(ctx, hx - r * 1.12, hy - r * 0.8, r * 2.24, r * 2.0, r * 0.6);
      ctx.fill();
      break;
    default:
      if (back) {
        ellipse(ctx, hx, hy, r * 1.08, r * 1.08);
        ctx.fill();
      }
  }
}

function drawHairTop(ctx: CanvasRenderingContext2D, hx: number, hy: number, r: number, style: string, color: string, back: boolean, fx: number) {
  const g = ctx.createLinearGradient(hx - r, hy - r, hx + r, hy + r * 0.2);
  g.addColorStop(0, shade(color, 0.28));
  g.addColorStop(1, shade(color, -0.12));
  ctx.fillStyle = g;
  if (back) {
    ellipse(ctx, hx, hy - r * 0.05, r * 1.06, r * 1.05);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  switch (style) {
    case "fade":
      ctx.ellipse(hx, hy - r * 0.15, r * 1.05, r * 0.95, 0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(hx + fx * r * 0.2, hy - r * 0.35, hx - r * 1.05, hy - r * 0.2);
      break;
    case "slick":
      ctx.ellipse(hx - fx * r * 0.1, hy - r * 0.2, r * 1.1, r * 0.95, 0, Math.PI * 0.9, Math.PI * 2.1);
      ctx.quadraticCurveTo(hx, hy - r * 0.55, hx - r * 1.1, hy - r * 0.1);
      break;
    case "wavy":
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        const wob = 1 + 0.08 * Math.sin(i * 2.2);
        const x = hx + Math.cos(a) * r * 1.15 * wob;
        const y = hy - r * 0.1 + Math.sin(a) * r * 1.05 * wob;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.quadraticCurveTo(hx + fx * r * 0.3, hy - r * 0.2, hx - r * 1.1, hy + r * 0.1);
      break;
    case "afro":
      ctx.ellipse(hx, hy - r * 0.45, r * 1.5, r * 1.25, 0, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(hx - r * 1.3, hy - r * 0.1);
      break;
    case "buns":
      ctx.ellipse(hx, hy - r * 0.15, r * 1.08, r * 1.0, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(hx - r * 1.08, hy - r * 0.1);
      break;
    default:
      // long, bob, ponytail: parted fringe
      ctx.ellipse(hx, hy - r * 0.12, r * 1.1, r * 1.02, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(hx + fx * r * 0.6, hy - r * 0.1, hx + fx * r * 0.2, hy - r * 0.45);
      ctx.quadraticCurveTo(hx - fx * r * 0.5, hy - r * 0.05, hx - r * 1.1, hy + r * 0.05);
      break;
  }
  ctx.closePath();
  ctx.fill();
  // shine
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx - r * 0.25, hy - r * 0.35, r * 0.55, Math.PI * 1.1, Math.PI * 1.6);
  ctx.stroke();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, ch: RenderCharacter, scale = 1) {
  const a = ch.avatar;
  const c = gridToWorld(ch.x, ch.y);
  const [fx, fy] = FACING_VEC[ch.facing] ?? FACING_VEC.S;
  const back = fy < -0.3;
  const profile = Math.abs(fx) > 0.9;
  const body = BODY[a.bodySize] ?? BODY.athletic;
  const cloth = CLOTHING_BY_ID.get(a.clothingId) ?? CLOTHING_CATALOG[0];
  const female = a.gender === "female";
  const swing = ch.moving ? Math.sin(ch.walkPhase) : 0;
  const bob = ch.moving ? Math.abs(Math.sin(ch.walkPhase)) * 1.6 : Math.sin(ch.walkPhase * 0.25) * 0.4;

  ctx.save();
  ctx.translate(c.x, c.y + 4);
  ctx.scale(scale, scale);

  // shadow
  softShadow(ctx, 0, 0, 17 * body.w, 7, 0.42);
  if (ch.isPlayer) {
    ctx.strokeStyle = "rgba(56,189,248,0.85)";
    ctx.lineWidth = 2;
    ellipse(ctx, 0, 0, 17, 7.5);
    ctx.stroke();
  }

  ctx.translate(0, -bob);
  const legColor = cloth.bottomColor;
  const skin = a.skinTone;

  // legs
  const legSpread = 4.2 * body.hip;
  const dress = female && (a.clothingId === "f-sunset-dress" || a.clothingId === "f-riviera-chic");
  ctx.fillStyle = shade(legColor, -0.1);
  rr(ctx, -legSpread - 2.6 + swing * 3 * fx, -17 - Math.max(0, swing) * 2, 5.2, 17, 2.5);
  ctx.fill();
  ctx.fillStyle = legColor;
  rr(ctx, legSpread - 2.6 - swing * 3 * fx, -17 - Math.max(0, -swing) * 2, 5.2, 17, 2.5);
  ctx.fill();
  // shoes
  ctx.fillStyle = "#f8fafc";
  rr(ctx, -legSpread - 3.4 + swing * 3 * fx + fx * 1.2, -3 - Math.max(0, swing) * 2, 6.6, 3.4, 1.6);
  ctx.fill();
  rr(ctx, legSpread - 3.2 - swing * 3 * fx + fx * 1.2, -3 - Math.max(0, -swing) * 2, 6.6, 3.4, 1.6);
  ctx.fill();

  // torso
  const torsoW = 17 * body.w;
  const torsoTop = -40 * body.h;
  const torsoBottom = -15;
  const tg = ctx.createLinearGradient(-torsoW / 2, torsoTop, torsoW / 2, torsoBottom);
  tg.addColorStop(0, shade(cloth.topColor, 0.22));
  tg.addColorStop(0.55, cloth.topColor);
  tg.addColorStop(1, shade(cloth.topColor, -0.25));
  if (dress) {
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.42, torsoTop + 2);
    ctx.lineTo(torsoW * 0.42, torsoTop + 2);
    ctx.lineTo(torsoW * 0.5 * body.hip + 4, -6);
    ctx.quadraticCurveTo(0, -2, -torsoW * 0.5 * body.hip - 4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = alpha(cloth.accentColor, 0.7);
    ctx.fillRect(-torsoW * 0.45, -22, torsoW * 0.9, 2);
  } else {
    rr(ctx, -torsoW / 2, torsoTop, torsoW, torsoBottom - torsoTop + 2, 6);
    ctx.fillStyle = tg;
    ctx.fill();
    if (body.hip > 1.1) {
      // curvy silhouette: hips
      ctx.fillStyle = shade(cloth.bottomColor, 0.05);
      rr(ctx, (-torsoW / 2) * body.hip, -22, torsoW * body.hip, 8, 4);
      ctx.fill();
    }
    // outfit accents
    if (a.clothingId.includes("hoodie")) {
      ctx.strokeStyle = alpha(cloth.accentColor, 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-2 + fx, torsoTop + 3);
      ctx.lineTo(-2 + fx, torsoTop + 10);
      ctx.moveTo(2 + fx, torsoTop + 3);
      ctx.lineTo(2 + fx, torsoTop + 10);
      ctx.stroke();
      rr(ctx, -torsoW * 0.28, -26, torsoW * 0.56, 6, 3);
      ctx.fillStyle = alpha("#000000", 0.18);
      ctx.fill();
    } else if (a.clothingId.includes("bomber") || a.clothingId.includes("leather")) {
      ctx.strokeStyle = cloth.accentColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx * 1.5, torsoTop + 1);
      ctx.lineTo(fx * 1.5, torsoBottom);
      ctx.stroke();
      ctx.fillStyle = cloth.accentColor;
      ctx.fillRect(-torsoW / 2, torsoBottom - 3, torsoW, 2.5);
    } else if (a.clothingId.includes("blazer")) {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(-4 + fx * 2, torsoTop);
      ctx.lineTo(4 + fx * 2, torsoTop);
      ctx.lineTo(fx * 2, torsoTop + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = cloth.accentColor;
      ctx.fillRect(3 + fx * 2, torsoTop + 2, 3, 2);
    } else {
      ctx.fillStyle = alpha(cloth.accentColor, 0.85);
      ctx.fillRect(-torsoW / 2 + 2, torsoTop + 6, torsoW - 4, 2);
    }
  }

  // arms
  const armSwing = swing * 4;
  ctx.fillStyle = shade(cloth.topColor, -0.12);
  rr(ctx, -torsoW / 2 - 3.6, torsoTop + 3 + armSwing * 0.6, 4.2, 17, 2);
  ctx.fill();
  rr(ctx, torsoW / 2 - 0.6, torsoTop + 3 - armSwing * 0.6, 4.2, 17, 2);
  ctx.fill();
  const shortSleeve = a.clothingId.includes("linen") || a.clothingId.includes("cropped") || dress;
  ctx.fillStyle = skin;
  ellipse(ctx, -torsoW / 2 - 1.5, torsoTop + 21 + armSwing * 0.6, 2.4, 2.6);
  ctx.fill();
  ellipse(ctx, torsoW / 2 + 1.5, torsoTop + 21 - armSwing * 0.6, 2.4, 2.6);
  ctx.fill();
  void shortSleeve;

  // neck
  ctx.fillStyle = shade(skin, -0.08);
  ctx.fillRect(-2.5, torsoTop - 4, 5, 6);

  // head
  const headR = 10.5;
  const hx = fx * (profile ? 1.6 : 0.8);
  const hy = torsoTop - headR - 1;

  drawHairBack(ctx, hx, hy, headR, a.hairStyle, a.hairColor, back);

  const hg = ctx.createRadialGradient(hx - 3, hy - 4, 1, hx, hy, headR * 1.2);
  hg.addColorStop(0, shade(skin, 0.18));
  hg.addColorStop(1, shade(skin, -0.12));
  ctx.fillStyle = hg;
  ellipse(ctx, hx, hy, headR * (profile ? 0.95 : 1), headR * 1.04);
  ctx.fill();
  // ears
  if (!profile) {
    ctx.fillStyle = shade(skin, -0.05);
    ellipse(ctx, hx - headR, hy + 1, 2.2, 3);
    ctx.fill();
    ellipse(ctx, hx + headR, hy + 1, 2.2, 3);
    ctx.fill();
  }

  if (!back) {
    const eyeY = hy + 0.5;
    const look = fx * 2.2;
    const eyeDX = profile ? 4.2 : 3.8;
    const eyes: number[] = profile ? [hx + fx * 4.5] : [hx - eyeDX + look, hx + eyeDX + look];
    if (a.faceStyle === "cool") {
      // sunglasses
      ctx.fillStyle = "#0b0f19";
      if (profile) {
        rr(ctx, hx + (fx > 0 ? 1 : -8), eyeY - 2.5, 7, 4.6, 2);
        ctx.fill();
      } else {
        rr(ctx, hx - 8.5 + look, eyeY - 2.6, 7.4, 4.8, 2);
        ctx.fill();
        rr(ctx, hx + 1.1 + look, eyeY - 2.6, 7.4, 4.8, 2);
        ctx.fill();
        ctx.fillRect(hx - 1.5 + look, eyeY - 1.4, 3, 1.2);
      }
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(hx - 7 + look, eyeY - 1.8, 2, 1);
    } else {
      for (const ex of eyes) {
        ctx.fillStyle = "#ffffff";
        const big = a.faceStyle === "expressive" || a.faceStyle === "dreamy" ? 2.6 : 2.1;
        ellipse(ctx, ex, eyeY, big, big * (a.faceStyle === "fierce" ? 0.7 : 1.1));
        ctx.fill();
        ctx.fillStyle = "#1f2937";
        ellipse(ctx, ex + fx * 0.6, eyeY, big * 0.55, big * 0.7);
        ctx.fill();
      }
      // brows
      ctx.strokeStyle = shade(a.hairColor, -0.1);
      ctx.lineWidth = 1.3;
      for (const ex of eyes) {
        ctx.beginPath();
        if (a.faceStyle === "fierce") {
          ctx.moveTo(ex - 2.6, eyeY - 4.2 + (ex < hx ? -0.8 : 0.8) * (fx >= 0 ? 1 : -1));
          ctx.lineTo(ex + 2.6, eyeY - 4.2 - (ex < hx ? -0.8 : 0.8) * (fx >= 0 ? 1 : -1));
        } else {
          ctx.moveTo(ex - 2.4, eyeY - 4.4);
          ctx.quadraticCurveTo(ex, eyeY - 5.4, ex + 2.4, eyeY - 4.4);
        }
        ctx.stroke();
      }
      if (a.faceStyle === "dreamy") {
        ctx.fillStyle = "rgba(244,114,182,0.35)";
        ellipse(ctx, hx - 6, hy + 4, 2.4, 1.4);
        ctx.fill();
        ellipse(ctx, hx + 6, hy + 4, 2.4, 1.4);
        ctx.fill();
      }
    }
    // mouth
    ctx.strokeStyle = shade(skin, -0.55);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const mx = hx + look * 0.8;
    const my = hy + 5.2;
    if (a.faceStyle === "friendly" || a.faceStyle === "expressive") {
      ctx.arc(mx, my - 1, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (a.faceStyle === "dreamy") {
      ctx.arc(mx, my - 0.5, 2, 0.2 * Math.PI, 0.8 * Math.PI);
    } else {
      ctx.moveTo(mx - 2.4, my);
      ctx.lineTo(mx + 2.4, my);
    }
    ctx.stroke();
    if (female && a.faceStyle !== "cool") {
      ctx.fillStyle = "rgba(225,29,72,0.55)";
      ellipse(ctx, mx, my + 0.4, 2.2, 0.9);
      ctx.fill();
    }
  }

  drawHairTop(ctx, hx, hy, headR, a.hairStyle, a.hairColor, back, fx);
  if (back && a.hairStyle === "ponytail") {
    // tie
  }
  ctx.restore();

  // name tag
  ctx.save();
  ctx.font = (ch.isPlayer ? "800 " : "600 ") + "11px -apple-system, Segoe UI, Roboto, sans-serif";
  const name = a.displayName;
  const tw = ctx.measureText(name).width;
  const ny = c.y - 70 * scale;
  rr(ctx, c.x - tw / 2 - 6, ny - 8, tw + 12, 15, 7);
  ctx.fillStyle = ch.isPlayer ? "rgba(2,132,199,0.85)" : "rgba(8,11,20,0.62)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, c.x, ny);
  ctx.restore();

  if (ch.bubble) drawBubble(ctx, c.x, ny - 14, ch.bubble, ch.isPlayer);
}

function drawBubble(ctx: CanvasRenderingContext2D, x: number, bottomY: number, text: string, mine: boolean) {
  ctx.save();
  ctx.font = "600 12.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const maxW = 190;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 4);
  const w = Math.min(maxW, Math.max(...shown.map((l) => ctx.measureText(l).width))) + 20;
  const h = shown.length * 16 + 12;
  const top = bottomY - h;
  rr(ctx, x - w / 2, top, w, h, 11);
  ctx.fillStyle = mine ? "rgba(224,242,254,0.97)" : "rgba(255,255,255,0.96)";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(x - 6, bottomY - 1);
  ctx.lineTo(x + 6, bottomY - 1);
  ctx.lineTo(x, bottomY + 7);
  ctx.closePath();
  ctx.fillStyle = mine ? "rgba(224,242,254,0.97)" : "rgba(255,255,255,0.96)";
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  shown.forEach((l, i) => ctx.fillText(l, x, top + 14 + i * 16));
  ctx.restore();
}

/** Avatar portrait for UI previews (canvas element sized by caller). */
export function drawAvatarPreview(canvas: HTMLCanvasElement, avatar: AvatarConfig, facing: Direction8 = "S") {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = canvas.clientWidth || 120;
  const h = canvas.clientHeight || 150;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h * 0.6, 4, w / 2, h * 0.6, w * 0.7);
  g.addColorStop(0, "rgba(56,189,248,0.28)");
  g.addColorStop(1, "rgba(15,23,42,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / 60, h / 92) * 1.05;
  ctx.save();
  ctx.translate(w / 2, h * 0.9);
  ctx.scale(scale, scale);
  drawCharacter(
    ctx,
    { id: "preview", x: 0, y: 0, facing, avatar: { ...avatar, displayName: "" }, isPlayer: false, moving: false, walkPhase: 0 },
    1
  );
  ctx.restore();
}

// ---------- main render ----------
export function renderScene(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const { layout, camera, zoom } = opts;

  // horizon estimate for backdrop art
  const camScreen = gridToWorld(camera.x, camera.y);
  const horizon = height * 0.42 - camScreen.y * zoom * 0.15;
  drawBackdrop(ctx, width, height, opts, Math.max(60, Math.min(height * 0.6, horizon)));

  ctx.save();
  ctx.translate(width / 2, height / 2 - 20);
  ctx.scale(zoom, zoom);
  ctx.translate(-camScreen.x, -camScreen.y);

  drawTiles(ctx, opts);

  // placement / move ghost tile highlight handled in furniture draw

  // target marker
  if (opts.targetMarker) {
    const m = gridToWorld(opts.targetMarker.x, opts.targetMarker.y);
    const k = (opts.time - opts.targetMarker.t) % 1;
    ctx.strokeStyle = "rgba(56,189,248," + (0.9 - k * 0.6) + ")";
    ctx.lineWidth = 2.5;
    diamond(ctx, m.x, m.y, TILE_W * (0.5 + k * 0.5), TILE_H * (0.5 + k * 0.5));
    ctx.stroke();
  }

  // rugs first (floor decals)
  const rugs = opts.furniture.filter((f) => FURNITURE_BY_ID.get(f.itemId)?.isFloorDecal);
  for (const r of rugs) drawFurniture(ctx, r, opts);

  // proximity circle
  const player = opts.characters.find((c) => c.isPlayer);
  if (opts.showProximityCircle && player) {
    ctx.save();
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const p = gridToWorld(player.x + Math.cos(a) * opts.proximityRadius, player.y + Math.sin(a) * opts.proximityRadius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    const pc = gridToWorld(player.x, player.y);
    const g = ctx.createRadialGradient(pc.x, pc.y, 4, pc.x, pc.y, opts.proximityRadius * TILE_W * 0.72);
    g.addColorStop(0, "rgba(56,189,248,0.05)");
    g.addColorStop(1, "rgba(56,189,248,0.22)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252," + (0.65 + 0.2 * Math.sin(opts.time * 2.5)) + ")";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.restore();
  }

  // depth-sorted objects
  type Drawable = { depth: number; draw: () => void };
  const drawables: Drawable[] = [];
  for (const p of layout.props) {
    const depth = p.kind === "stage" ? p.x + p.y + 1.2 : p.x + p.y;
    drawables.push({
      depth,
      draw: () => {
        switch (p.kind) {
          case "stage":
            drawStage(ctx, p, opts);
            break;
          case "speaker":
            drawSpeaker(ctx, p, opts);
            break;
          case "lounge":
            drawLounge(ctx, p, opts);
            break;
          case "bar":
            drawBar(ctx, p, opts);
            break;
          case "palm":
            drawPalm(ctx, p, opts);
            break;
          case "desk-pc":
            drawDeskPc(ctx, p, opts);
            break;
        }
      }
    });
  }
  for (const f of opts.furniture) {
    if (FURNITURE_BY_ID.get(f.itemId)?.isFloorDecal) continue;
    drawables.push({ depth: f.x + f.y + 0.1, draw: () => drawFurniture(ctx, f, opts) });
  }
  for (const ch of opts.characters) {
    drawables.push({ depth: ch.x + ch.y + 0.3, draw: () => drawCharacter(ctx, ch) });
  }
  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();

  if (opts.placementGhost) {
    const g = opts.placementGhost;
    drawFurniture(ctx, { itemId: g.itemId, x: g.x, y: g.y, rotation: g.rotation }, opts, { valid: g.valid });
  }

  ctx.restore();

  // vignette
  const vg = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.45, width / 2, height / 2, Math.max(width, height) * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);
}
