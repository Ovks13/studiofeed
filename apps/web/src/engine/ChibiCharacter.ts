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
  const dur = 2.8;
  if (age >= dur) return;
  const alpha = age < 2.2 ? 1 : Math.max(0, 1 - (age - 2.2) / (dur - 2.2));
  const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.58 : age < 0.28 ? 1.13 - ((age - 0.16) / 0.12) * 0.13 : 1;
  const floatY = Math.sin(age * 4.5) * 2.2 - Math.min(20, age * 9);

  const r = 19.5;
  const cy = bottomY - r - 6 + floatY;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, cy);
  ctx.scale(pop, pop);

  ctx.fillStyle = "rgba(18, 12, 10, 0.26)";
  ctx.beginPath();
  ctx.arc(0, 3, r + 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fffdf7";
  ctx.strokeStyle = "#241610";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const drawHatchBlush = (bx: number, by: number, color = "#fb7185") => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    for (const dx of [-3, 0, 3]) {
      ctx.beginPath();
      ctx.moveTo(bx + dx + 1, by - 2.5);
      ctx.lineTo(bx + dx - 1.5, by + 2.5);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawMiniHeart = (hx: number, hy: number, hr: number, fill = "#f43f5e") => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#241610";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, hr * 0.85);
    ctx.bezierCurveTo(-hr * 1.3, hr * 0.1, -hr * 1.15, -hr * 0.95, 0, -hr * 0.35);
    ctx.bezierCurveTo(hr * 1.15, -hr * 0.95, hr * 1.3, hr * 0.1, 0, hr * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  ctx.strokeStyle = "#241610";
  ctx.fillStyle = "#241610";
  ctx.lineWidth = 2.5;

  if (emote === "heart") {
    drawMiniHeart(-7.2, -2.5, 6.2);
    drawMiniHeart(7.2, -2.5, 6.2);
    drawHatchBlush(0, 6.8);
  } else if (emote === "heartbreak") {
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(-10.5, -2.5, 5.2, 16.5);
    ctx.fillRect(5.3, -2.5, 5.2, 16.5);
    ctx.strokeStyle = "#241610";
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-13, -3); ctx.lineTo(-3.5, -3);
    ctx.moveTo(3.5, -3); ctx.lineTo(13, -3);
    ctx.moveTo(-10.5, -2.5); ctx.lineTo(-10.5, 13);
    ctx.moveTo(-5.3, -2.5); ctx.lineTo(-5.3, 14.5);
    ctx.moveTo(5.3, -2.5); ctx.lineTo(5.3, 14.5);
    ctx.moveTo(10.5, -2.5); ctx.lineTo(10.5, 13);
    ctx.stroke();
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.roundRect(-3.6, 1.5, 7.2, 10, 2);
    ctx.fill();
    ctx.stroke();
  } else if (emote === "laugh") {
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(-11.5, -6.5); ctx.lineTo(-4.8, -2.2); ctx.lineTo(-11.5, 2);
    ctx.moveTo(11.5, -6.5); ctx.lineTo(4.8, -2.2); ctx.lineTo(11.5, 2);
    ctx.stroke();
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.roundRect(-4.6, 1.2, 9.2, 10.5, [2, 2, 4, 4]);
    ctx.fill();
    ctx.stroke();
    drawHatchBlush(-11, 5.5);
    drawHatchBlush(11, 5.5);
  } else if (emote === "wave") {
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(-7.2, -0.5, 4.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7.2, -0.5, 4.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    drawHatchBlush(-9.5, 5.2);
    drawHatchBlush(9.5, 5.2);
    ctx.beginPath();
    ctx.arc(0, 4.5, 3.6, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (emote === "dance" || emote === "smirk") {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -3.5); ctx.lineTo(-3.5, -2.5);
    ctx.moveTo(3.5, -2.5); ctx.lineTo(12, -3.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-7.8, -2.5, 3.4, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7.8, -2.5, 3.4, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4.5, 6.2);
    ctx.quadraticCurveTo(0.5, 9.5, 5.5, 4.8);
    ctx.stroke();
    if (emote === "dance") {
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(14.5, -13.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (emote === "hop") {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10.5, -5.5); ctx.lineTo(-4.5, -1.5); ctx.lineTo(-10.5, 2.2);
    ctx.moveTo(10.5, -5.5); ctx.lineTo(4.5, -1.5); ctx.lineTo(10.5, 2.2);
    ctx.stroke();
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.roundRect(-4.2, 2.5, 8.4, 8.5, 2.5);
    ctx.fill();
    ctx.stroke();
    drawHatchBlush(0, -5.5);
    drawMiniHeart(13, -13, 4.8);
    drawMiniHeart(-13.5, 11.5, 4.4);
  } else if (emote === "shocked") {
    ctx.strokeStyle = "rgba(36, 22, 16, 0.45)";
    ctx.lineWidth = 1.4;
    for (const ox of [-5, -2, 1, 4]) {
      ctx.beginPath();
      ctx.moveTo(ox, -15); ctx.lineTo(ox, -4);
      ctx.stroke();
    }
    ctx.strokeStyle = "#241610";
    ctx.lineWidth = 2.4;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(-7.5, -2, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7.5, -2, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.roundRect(-4.2, 4, 8.4, 9.5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (emote === "angry") {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12.5, -5); ctx.lineTo(-3.5, -1);
    ctx.moveTo(12.5, -5); ctx.lineTo(3.5, -1);
    ctx.moveTo(-12, 0.5); ctx.lineTo(-4, 0.5);
    ctx.moveTo(4, 0.5); ctx.lineTo(12, 0.5);
    ctx.stroke();
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.roundRect(-4.5, 4.2, 9, 8.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(10, -16); ctx.quadraticCurveTo(13, -12, 16, -15);
    ctx.moveTo(15, -11); ctx.quadraticCurveTo(12, -8, 17, -7);
    ctx.stroke();
  } else {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -2); ctx.lineTo(-3.5, -2);
    ctx.moveTo(3.5, -2); ctx.lineTo(12, -2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(-7.8, -2, 3.2, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(7.8, -2, 3.2, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.moveTo(11.5, -16);
    ctx.quadraticCurveTo(16.5, -8, 11.5, -5.5);
    ctx.quadraticCurveTo(6.5, -8, 11.5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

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
