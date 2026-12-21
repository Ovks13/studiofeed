import { FloorPatternId, RoomStyle, WallPatternId } from "@studiofeed/shared";
import { shade } from "./IsoRenderer";

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

function poly(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Draws a flat pattern in texture space, mapped onto a parallelogram via an affine transform. */
function mapped(ctx: Ctx, o: Pt, u: Pt, v: Pt, draw: (c: Ctx) => void) {
  ctx.save();
  poly(ctx, [o, [o[0] + u[0], o[1] + u[1]], [o[0] + u[0] + v[0], o[1] + u[1] + v[1]], [o[0] + v[0], o[1] + v[1]]]);
  ctx.clip();
  ctx.transform(u[0], u[1], v[0], v[1], o[0], o[1]);
  draw(ctx);
  ctx.restore();
}

function wallPattern(ctx: Ctx, p: WallPatternId, base: string) {
  const dark = shade(base, -0.22);
  const light = shade(base, 0.18);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1, 1);
  ctx.lineWidth = 0.008;
  if (p === "wood-slats") {
    ctx.fillStyle = dark;
    for (let x = 0; x < 1; x += 0.1) ctx.fillRect(x, 0, 0.022, 1);
  } else if (p === "stripes") {
    ctx.fillStyle = light;
    ctx.globalAlpha = 0.45;
    for (let x = 0; x < 1; x += 0.125) ctx.fillRect(x, 0, 0.062, 1);
    ctx.globalAlpha = 1;
  } else if (p === "brick") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.01;
    for (let r = 0, y = 0; y <= 1.001; y += 0.125, r++) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1, y); ctx.stroke();
      const off = (r % 2) * 0.125;
      for (let x = off; x < 1; x += 0.25) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 0.125); ctx.stroke(); }
    }
  } else if (p === "wainscot") {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0.6, 1, 0.4);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0.575, 1, 0.03);
    ctx.strokeStyle = light;
    ctx.lineWidth = 0.012;
    ctx.strokeRect(0.07, 0.68, 0.36, 0.26);
    ctx.strokeRect(0.57, 0.68, 0.36, 0.26);
  } else if (p === "geometric") {
    ctx.strokeStyle = light;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.012;
    for (let i = -1; i < 2; i += 0.25) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 1, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 1, 0); ctx.lineTo(i, 1); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    // Acoustic foam: soft pyramidal wedges
    for (let y = 0; y < 1; y += 0.125) {
      for (let x = 0; x < 1; x += 0.125) {
        ctx.fillStyle = ((Math.round(x / 0.125) + Math.round(y / 0.125)) % 2) ? shade(base, -0.08) : shade(base, 0.06);
        ctx.fillRect(x + 0.01, y + 0.01, 0.105, 0.105);
      }
    }
  }
}

function floorPattern(ctx: Ctx, p: FloorPatternId, base: string) {
  const dark = shade(base, -0.22);
  const light = shade(base, 0.18);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1, 1);
  if (p === "hardwood") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.008;
    for (let r = 0, y = 0; y < 1; y += 0.125, r++) {
      ctx.fillStyle = r % 2 ? light : base;
      ctx.globalAlpha = r % 2 ? 0.35 : 1;
      ctx.fillRect(0, y, 1, 0.125);
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1, y); ctx.stroke();
      const off = (r % 2) * 0.18;
      for (let x = off; x < 1; x += 0.36) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 0.125); ctx.stroke(); }
    }
  } else if (p === "herringbone") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.01;
    for (let i = -1; i < 2; i += 0.125) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 0.5, 0.5); ctx.lineTo(i, 1); ctx.stroke();
    }
  } else if (p === "checkerboard") {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? light : dark;
      ctx.fillRect(x / 6, y / 6, 1 / 6, 1 / 6);
    }
  } else if (p === "terrazzo") {
    const specks = [dark, light, "#f59e0b", "#38bdf8", "#ec4899"];
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = specks[i % specks.length];
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(((i * 73) % 100) / 100, ((i * 137) % 100) / 100, 0.012 + (i % 5) * 0.005, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (p === "marble") {
    ctx.strokeStyle = light;
    ctx.lineWidth = 0.014;
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 6; i++) {
      const y = i * 0.17;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(0.33, y + 0.11, 0.66, y - 0.1, 1, y + 0.05); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 0.01;
    ctx.strokeRect(0.01, 0.01, 0.98, 0.98);
    ctx.globalAlpha = 1;
  }
}

/** Live isometric room-corner preview: two walls meeting the floor, using the selected textures + colors. */
export function drawRoomCornerPreview(canvas: HTMLCanvasElement, style: RoomStyle) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 150;
  const h = canvas.clientHeight || 130;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#111c31");
  bg.addColorStop(1, "#070c17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Geometry: back corner at top, walls going down-left and down-right.
  const pad = 6;
  const halfW = Math.min((w - pad * 2) / 2, (h - pad * 2) * 0.62);
  const halfH = halfW * 0.5;
  const wallH = Math.min(h * 0.5, halfW * 1.05);
  const cx = w / 2;
  const topY = pad + 2; // top of back corner edge
  const back: Pt = [cx, topY + wallH]; // back floor corner
  const left: Pt = [cx - halfW, back[1] + halfH];
  const right: Pt = [cx + halfW, back[1] + halfH];
  const wallTopBack: Pt = [cx, topY];

  // Left wall (runs from back corner to left corner)
  mapped(ctx, wallTopBack, [left[0] - back[0], left[1] - back[1]], [0, wallH], (c) => wallPattern(c, style.wallPattern, shade(style.wallColor, -0.06)));
  // Right wall
  mapped(ctx, wallTopBack, [right[0] - back[0], right[1] - back[1]], [0, wallH], (c) => wallPattern(c, style.wallPattern, shade(style.wallColor, 0.08)));
  // Floor
  mapped(ctx, back, [left[0] - back[0], left[1] - back[1]], [right[0] - back[0], right[1] - back[1]], (c) => floorPattern(c, style.floorPattern, style.floorColor));

  // Baseboards
  ctx.strokeStyle = "rgba(15,23,42,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left[0], left[1] - 1); ctx.lineTo(back[0], back[1] - 1); ctx.lineTo(right[0], right[1] - 1); ctx.stroke();
  // Corner seam + outlines
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(back[0], back[1]); ctx.lineTo(wallTopBack[0], wallTopBack[1]); ctx.stroke();
  poly(ctx, [[left[0], left[1] - wallH], wallTopBack, [right[0], right[1] - wallH], right, [cx, right[1] + halfH], left]);
  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.stroke();
}

/** Small isometric swatch icon for the Wall Design / Floor Design sections. */
export function drawDesignSwatch(canvas: HTMLCanvasElement, kind: "wall" | "floor", style: RoomStyle) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 34;
  const h = canvas.clientHeight || 34;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  if (kind === "wall") {
    const hw = w * 0.42, hh = hw * 0.5, wh = h * 0.62;
    const back: Pt = [cx, h * 0.2 + wh];
    mapped(ctx, [cx, h * 0.2], [-hw, hh], [0, wh], (c) => wallPattern(c, style.wallPattern, shade(style.wallColor, -0.05)));
    mapped(ctx, [cx, h * 0.2], [hw, hh], [0, wh], (c) => wallPattern(c, style.wallPattern, shade(style.wallColor, 0.1)));
    void back;
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    poly(ctx, [[cx - hw, h * 0.2 + hh], [cx, h * 0.2], [cx + hw, h * 0.2 + hh], [cx + hw, h * 0.2 + hh + wh], [cx, h * 0.2 + wh + hh], [cx - hw, h * 0.2 + hh + wh]]);
    ctx.stroke();
  } else {
    const hw = w * 0.44, hh = hw * 0.5, t = h * 0.14;
    const top = h * 0.3;
    mapped(ctx, [cx, top], [-hw, hh], [hw, hh], (c) => floorPattern(c, style.floorPattern, style.floorColor));
    ctx.fillStyle = shade(style.floorColor, -0.35);
    poly(ctx, [[cx - hw, top + hh], [cx, top + 2 * hh], [cx, top + 2 * hh + t], [cx - hw, top + hh + t]]); ctx.fill();
    ctx.fillStyle = shade(style.floorColor, -0.2);
    poly(ctx, [[cx + hw, top + hh], [cx, top + 2 * hh], [cx, top + 2 * hh + t], [cx + hw, top + hh + t]]); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    poly(ctx, [[cx, top], [cx + hw, top + hh], [cx, top + 2 * hh], [cx - hw, top + hh]]); ctx.stroke();
  }
}
