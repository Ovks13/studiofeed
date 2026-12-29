import { useEffect, useRef } from "react";
import { AvatarConfig, Direction8 } from "@studiofeed/shared";
import { drawIllustratedAura } from "../engine/IllustratedAura2D";
import { relativeYawToDirection8 } from "../engine/IllustratedAuraColor";
import { direction8ToPreviewYaw } from "../engine/ThreeAuraBuilder";

export interface AvatarPreview3DProps {
  avatar: AvatarConfig;
  facing?: Direction8;
  studioPc?: boolean;
  className?: string;
}

/**
 * Crisp high-DPI Route 2 Layered 2D/2.5D Illustrated Chibi Aura preview on a sleek circular
 * studio pedestal with smooth pointer-drag turnaround across all 8 angles + synced Back/Turn controls.
 */
export function AvatarPreview3D({ avatar, facing = "S", studioPc = false, className }: AvatarPreview3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const studioPcRef = useRef(studioPc);
  studioPcRef.current = studioPc;

  const baseYawRef = useRef(direction8ToPreviewYaw(facing));
  const dragYawRef = useRef(0);

  // Sync facing prop changes (Back / Turn buttons reset drag offset and snap cleanly)
  useEffect(() => {
    dragYawRef.current = 0;
    baseYawRef.current = direction8ToPreviewYaw(facing);
  }, [facing]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragYawRef.current += dx * 0.015;
    };
    const onUp = () => {
      dragging = false;
      canvas.style.cursor = "grab";
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    let raf = 0;
    const t0 = performance.now();

    const drawFrame = (now: number) => {
      const w = Math.max(140, wrap.clientWidth || 220);
      const h = Math.max(180, wrap.clientHeight || 290);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const cx = w / 2;
        const pedY = h * 0.84;
        const baseScale = Math.min(w / 185, h / 225) * 0.94;
        // Keep the full top bun and tall hats inside the preview canvas.
        const hat = avatarRef.current.hat;
        const wearingHat = Boolean(hat && hat !== "none" && hat !== "headphones");
        const scale = avatarRef.current.hairStyle === "top-bun" || avatarRef.current.hairStyle === "afro" || avatarRef.current.hairStyle === "big-curls" || wearingHat
          ? Math.min(baseScale, Math.max(0.1, (pedY - 10) / 218))
          : baseScale;

        // Subtle studio backlight halo behind the Aura
        const halo = ctx.createRadialGradient(cx, h * 0.48, 8, cx, h * 0.48, w * 0.56);
        halo.addColorStop(0, "rgba(56, 189, 248, 0.17)");
        halo.addColorStop(0.55, "rgba(99, 102, 241, 0.07)");
        halo.addColorStop(1, "rgba(15, 23, 42, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // Sleek glowing circular studio pedestal (matching Image 1's round stand in StudioFeed slate/cyan!)
        const pedRx = 64 * scale;
        const pedRy = 16.5 * scale;
        const pedThick = 15 * scale;

        // Pedestal drop shadow
        ctx.fillStyle = "rgba(5, 8, 18, 0.48)";
        ctx.beginPath();
        ctx.ellipse(cx, pedY + pedThick + 4 * scale, pedRx * 1.08, pedRy * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pedestal cylindrical side wall
        const sideGrad = ctx.createLinearGradient(cx - pedRx, pedY, cx + pedRx, pedY);
        sideGrad.addColorStop(0, "#151d2e");
        sideGrad.addColorStop(0.45, "#26334a");
        sideGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = sideGrad;
        ctx.beginPath();
        ctx.ellipse(cx, pedY, pedRx, pedRy, 0, 0, Math.PI);
        ctx.lineTo(cx - pedRx, pedY + pedThick);
        ctx.ellipse(cx, pedY + pedThick, pedRx, pedRy, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#0b1120";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Pedestal top disc
        const topGrad = ctx.createRadialGradient(cx, pedY - pedRy * 0.25, 4, cx, pedY, pedRx);
        topGrad.addColorStop(0, "#3b4a64");
        topGrad.addColorStop(0.78, "#243045");
        topGrad.addColorStop(1, "#182234");
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.ellipse(cx, pedY, pedRx, pedRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle glowing cyan studio rim ring
        ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(cx, pedY, pedRx * 0.96, pedRy * 0.94, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Contact shadow under sneakers
        const contact = ctx.createRadialGradient(cx, pedY + 1, 2, cx, pedY + 1, 38 * scale);
        contact.addColorStop(0, "rgba(8, 11, 20, 0.52)");
        contact.addColorStop(1, "rgba(8, 11, 20, 0)");
        ctx.fillStyle = contact;
        ctx.beginPath();
        ctx.ellipse(cx, pedY + 1, 38 * scale, 10 * scale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw crisp Route 2 illustrated Aura with gentle idle breathing bob
        const t = (now - t0) / 1000;
        const breath = Math.sin(t * 2.2) * 1.1;
        const activeDir = relativeYawToDirection8(baseYawRef.current + dragYawRef.current);

        ctx.save();
        ctx.translate(cx, pedY + 1 + breath * scale);
        ctx.scale(scale, scale);
        drawIllustratedAura(ctx, avatarRef.current, activeDir, {
          action: "idle",
          moving: false,
          frame: 0,
          isAtStudioPc: studioPcRef.current
        });
        ctx.restore();

        ctx.restore();
      }
      raf = requestAnimationFrame(drawFrame);
    };

    raf = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className={className ?? "avatar-preview avatar-preview-3d"}
      title="Drag to turn 360°"
      style={{ position: "relative", overflow: "hidden", touchAction: "none" }}
    >
      <canvas
        ref={canvasRef}
        className="avatar-preview-canvas"
        style={{ width: "100%", height: "100%", display: "block", cursor: "grab" }}
      />
    </div>
  );
}
