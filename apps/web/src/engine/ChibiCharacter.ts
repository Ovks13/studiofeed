import type { EmoteId, VoteBadge } from "@studiofeed/shared";
import type { RenderCharacter } from "./IsoRenderer";
import { gridToWorld } from "./IsoRenderer";
import {
  AURA_ANCHOR_X,
  AURA_ANCHOR_Y,
  AURA_LOGICAL_H,
  AURA_LOGICAL_W,
  computeAuraPoseState,
  getCachedAuraSprite
} from "./IllustratedAura2D";
import { INK, relativeYawToDirection8 } from "./IllustratedAuraColor";
import { direction8ToWorldYaw } from "./ThreeAuraBuilder";

type Ctx = CanvasRenderingContext2D;

/**
 * 2D fallback Aura renderer — routes directly to the Route 2 Layered Illustrated Chibi Sprite
 * engine so 3D and 2D modes are 100% visually unified.
 */
export function drawChibiCharacter(ctx: Ctx, ch: RenderCharacter, scale = 1) {
  const a = ch.avatar;
  const c = gridToWorld(ch.x, ch.y);
  const action = ch.moving ? "idle" : (ch.action ?? "idle");
  const actT = ch.actionTime ?? ch.walkPhase;
  const isSitting = action === "sit";

  const pose = computeAuraPoseState({
    action,
    moving: ch.moving,
    walkPhase: ch.walkPhase,
    time: actT,
    isAtStudioPc: ch.isAtStudioPc
  });

  const viewDir = relativeYawToDirection8(direction8ToWorldYaw(ch.facing) - Math.PI * 0.25);
  const sprite = getCachedAuraSprite(a, viewDir, pose, 2.25);

  ctx.save();
  if (!isSitting) {
    // Soft ground contact shadow
    ctx.fillStyle = "rgba(10, 12, 22, 0.34)";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 1 * scale, 18 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw cached Route 2 illustrated sprite matching 3D ThreeAuraBuilder scale 1:1
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const unitScale = 0.298 * scale;
  const drawW = AURA_LOGICAL_W * unitScale;
  const drawH = AURA_LOGICAL_H * unitScale;
  const sitOffset = isSitting ? -14 * scale : 0;
  ctx.drawImage(
    sprite,
    c.x - AURA_ANCHOR_X * unitScale,
    c.y - AURA_ANCHOR_Y * unitScale + sitOffset,
    drawW,
    drawH
  );
  ctx.restore();

  // Sleek glassmorphic name tag
  ctx.save();
  ctx.font = (ch.isPlayer ? "700 " : "600 ") + "10.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const name = a.displayName;
  let ny = c.y - (isSitting ? 88 : 74) * scale;
  if (name) {
    const tw = ctx.measureText(name).width;
    ctx.beginPath();
    ctx.roundRect(c.x - tw / 2 - 7, ny - 8, tw + 14, 15.5, 7.5);
    ctx.fillStyle = ch.isPlayer ? "rgba(14,116,184,0.88)" : "rgba(15,23,42,0.78)";
    ctx.fill();
    ctx.strokeStyle = ch.isPlayer ? "rgba(125,211,252,0.55)" : "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, c.x, ny);
  } else {
    ny = c.y - 78 * scale;
  }
  ctx.restore();

  const topAnchor = c.y - (isSitting ? 72 : 58) * scale;
  if (ch.bubble) {
    drawChibiBubble(ctx, c.x, Math.min(ny, topAnchor) - 14, ch.bubble, ch.isPlayer);
  }
  if (ch.emote) {
    const emoteY = ch.bubble ? Math.min(ny, topAnchor) - 56 : Math.min(ny, topAnchor) - 18;
    drawFloatingEmote(ctx, c.x, emoteY, ch.emote.id, ch.emote.age);
  }
  if (ch.voteBadge) {
    const vx = c.x + (ch.emote ? 28 : 22);
    const vy = Math.min(ny, topAnchor) - 16;
    drawVoteBadge(ctx, vx, vy, ch.voteBadge.kind, ch.voteBadge.age);
  }
}

/** Cozy rounded white speech bubble with dark-brown outline. */
export function drawChibiBubble(ctx: Ctx, x: number, bottomY: number, text: string, mine: boolean) {
  ctx.save();
  ctx.font = "700 12.5px -apple-system, Segoe UI, Roboto, sans-serif";
  const maxW = 180;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const tt = cur ? cur + " " + w : w;
    if (ctx.measureText(tt).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tt;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 4);
  const iconW = 18;
  const w = Math.min(maxW, Math.max(...shown.map((l) => ctx.measureText(l).width))) + 22 + iconW;
  const h = shown.length * 16 + 14;
  const top = bottomY - h - 8;
  const r = Math.min(14, h / 2);
  const left = x - w / 2;
  const right = x + w / 2;
  const bot = top + h;

  ctx.beginPath();
  ctx.moveTo(left + r, top);
  ctx.lineTo(right - r, top);
  ctx.quadraticCurveTo(right, top, right, top + r);
  ctx.lineTo(right, bot - r);
  ctx.quadraticCurveTo(right, bot, right - r, bot);
  ctx.lineTo(x + 6, bot);
  ctx.lineTo(x - 1, bot + 8);
  ctx.lineTo(x - 6, bot);
  ctx.lineTo(left + r, bot);
  ctx.quadraticCurveTo(left, bot, left, bot - r);
  ctx.lineTo(left, top + r);
  ctx.quadraticCurveTo(left, top, left + r, top);
  ctx.closePath();
  ctx.save();
  ctx.shadowColor = "rgba(38,23,20,0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = mine ? "#fff8ec" : "#fffdf8";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.stroke();

  const ix = left + 8 + iconW / 2 - 3;
  const iy = top + h / 2;
  ctx.fillStyle = mine ? "#f59e0b" : "#ef4444";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ix, iy + 4.5);
  ctx.bezierCurveTo(ix - 7, iy - 0.5, ix - 4, iy - 6, ix, iy - 2.2);
  ctx.bezierCurveTo(ix + 4, iy - 6, ix + 7, iy - 0.5, ix, iy + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3a241c";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tx = (left + iconW + right) / 2;
  shown.forEach((l, i) => ctx.fillText(l, tx, top + 15 + i * 16));
  ctx.restore();
}

/** Crisp bold-outlined floating emote bubble (heart, heartbreak, laugh). */
export function drawFloatingEmote(ctx: Ctx, x: number, bottomY: number, emote: EmoteId, age: number) {
  const pop = age < 0.22 ? 0.5 + (age / 0.22) * 0.62 : age < 0.34 ? 1.12 - ((age - 0.22) / 0.12) * 0.12 : 1;
  const fade = age > 3.2 ? Math.max(0, 1 - (age - 3.2) / 0.8) : 1;
  const floatY = Math.sin(age * 4.2) * 3 - Math.min(age, 1.5) * 4;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, bottomY - 16 + floatY);
  ctx.scale(pop, pop);

  const r = 18;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.save();
  ctx.shadowColor = "rgba(15,23,42,0.3)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = "#fffdf8";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (emote === "heart") {
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.bezierCurveTo(-13, 0.5, -10.5, -10.5, 0, -4.5);
    ctx.bezierCurveTo(10.5, -10.5, 13, 0.5, 0, 8.5);
    ctx.closePath();
    ctx.fillStyle = "#f43f5e";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(-4.2, -3.5, 2.3, 1.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (emote === "heartbreak") {
    ctx.beginPath();
    ctx.moveTo(-1, 8.5);
    ctx.bezierCurveTo(-13, 0.5, -11, -10, -1.2, -4.6);
    ctx.lineTo(-3.2, -0.5);
    ctx.lineTo(0.2, 2.8);
    ctx.closePath();
    ctx.fillStyle = "#9f1239";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.save();
    ctx.translate(1.8, -0.5);
    ctx.rotate(0.14);
    ctx.beginPath();
    ctx.moveTo(0.2, 8.5);
    ctx.lineTo(1.2, 2.8);
    ctx.lineTo(-2.2, -0.5);
    ctx.lineTo(0.4, -4.6);
    ctx.bezierCurveTo(10.5, -10, 12.5, 0.5, 0.2, 8.5);
    ctx.closePath();
    ctx.fillStyle = "#e11d48";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6.8, -3.8); ctx.lineTo(-3.2, -2.2); ctx.lineTo(-6.8, -0.6);
    ctx.moveTo(6.8, -3.8); ctx.lineTo(3.2, -2.2); ctx.lineTo(6.8, -0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1.5, 6.2, 0.05, Math.PI - 0.05);
    ctx.closePath();
    ctx.fillStyle = "#7c2d12";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-4.5, 1.8, 9, 2.2);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8.2, -0.5);
      ctx.quadraticCurveTo(s * 12.5, 2.5, s * 10.5, 5.2);
      ctx.quadraticCurveTo(s * 7.8, 4.5, s * 8.2, -0.5);
      ctx.closePath();
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Floating live-track vote indicator above crowd characters. */
export function drawVoteBadge(ctx: Ctx, x: number, bottomY: number, kind: VoteBadge, age: number) {
  const pop = age < 0.18 ? 0.4 + (age / 0.18) * 0.75 : age < 0.3 ? 1.15 - ((age - 0.18) / 0.12) * 0.15 : 1;
  const fade = age > 1.9 ? Math.max(0, 1 - (age - 1.9) / 0.6) : 1;
  const lift = Math.min(age, 1.6) * 10;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, bottomY - 12 - lift);
  ctx.scale(pop, pop);

  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = kind === "up" ? "#22c55e" : "#475569";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  ctx.save();
  if (kind === "down") ctx.scale(1, -1);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-5.5, -1, 3.2, 6.5, 1.2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.lineTo(0.5, -6.2);
  ctx.quadraticCurveTo(2.8, -6.2, 2.5, -2.5);
  ctx.lineTo(5.6, -2.5);
  ctx.quadraticCurveTo(6.8, -2.5, 6.5, -0.5);
  ctx.lineTo(5.7, 4.2);
  ctx.quadraticCurveTo(5.5, 5.5, 4, 5.5);
  ctx.lineTo(-2, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
