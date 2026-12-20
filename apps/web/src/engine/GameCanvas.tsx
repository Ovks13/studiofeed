import { useEffect, useRef } from "react";
import {
  AvatarConfig,
  Direction8,
  FURNITURE_CATALOG,
  PlacedFurniture,
  VenueInfo,
  isWithinProximity,
  vectorToDirection8
} from "@studiofeed/shared";
import { SceneLayout } from "../data/WorldLayouts";
import { findPath8, tileKey } from "./Pathfinding";
import { RenderCharacter, gridToWorld, renderScene, worldToGrid, screenDirToGrid } from "./IsoRenderer";
import { PROXIMITY_MAX_UNITS } from "@studiofeed/shared";

export interface Bubble {
  text: string;
  expiresAt: number;
  tone?: "player" | "npc" | "system";
}

export interface NpcRuntime {
  id: string;
  x: number;
  y: number;
  facing: Direction8;
  avatar: AvatarConfig;
  bubble?: Bubble;
}

export interface GameController {
  npcs: NpcRuntime[];
  playerBubble?: Bubble;
  beatPulse: number;
  musicPlaying: boolean;
  keys: Set<string>;
  joystick: { x: number; y: number };
  path: { x: number; y: number }[];
  pendingInteract: { x: number; y: number; kind: string; id: string } | null;
  targetMarker: { x: number; y: number; at: number } | null;
}

export function createController(): GameController {
  return {
    npcs: [],
    beatPulse: 0,
    musicPlaying: false,
    keys: new Set(),
    joystick: { x: 0, y: 0 },
    path: [],
    pendingInteract: null,
    targetMarker: null
  };
}

export interface GameCanvasProps {
  controller: React.MutableRefObject<GameController>;
  layout: SceneLayout;
  venue: VenueInfo | null;
  avatar: AvatarConfig;
  furniture: PlacedFurniture[];
  moveMode: "tap" | "joystick";
  showProximityCircle: boolean;
  inputLocked: boolean;
  placement: { active: boolean; itemId: string | null; rotation: number };
  selectedFurniture: string | null;
  resetToken: number;
  onPlayerMove: (x: number, y: number, facing: Direction8) => void;
  onTileTapPlacement: (x: number, y: number) => void;
  onFurnitureTap: (instanceId: string) => void;
  onEmptyTapInSelect: () => void;
  onInteract: (kind: string, id: string) => void;
  onHover?: (t: { x: number; y: number } | null) => void;
}

const SPEED = 3.4; // tiles / sec

export default function GameCanvas(props: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const pos = useRef({ x: props.layout.spawn.x, y: props.layout.spawn.y });
  const facing = useRef<Direction8>("S");
  const walking = useRef(false);
  const hover = useRef<{ x: number; y: number } | null>(null);
  const lastReset = useRef(props.resetToken);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let last = performance.now();
    const t0 = last;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const zoomFor = () => {
      const w = canvas.clientWidth;
      if (w < 480) return 0.82;
      if (w < 900) return 0.95;
      return 1.08;
    };

    const toIso = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const zoom = zoomFor();
      const w = rect.width;
      const h = rect.height;
      const cam = gridToWorld(pos.current.x, pos.current.y);
      const wx = (clientX - rect.left - w / 2) / zoom + cam.x;
      const wy = (clientY - rect.top - (h / 2 - 20)) / zoom + cam.y;
      return worldToGrid(wx, wy);
    };

    const tileExists = (x: number, y: number) =>
      propsRef.current.layout.tiles.some((t) => t.x === x && t.y === y);

    const nearestWalkable = (tx: number, ty: number): { x: number; y: number } | null => {
      const walk = propsRef.current.layout.walkableTiles;
      if (walk.has(tileKey(tx, ty))) return { x: tx, y: ty };
      let best: { x: number; y: number } | null = null;
      let bd = Infinity;
      for (const k of walk) {
        const [x, y] = k.split(",").map(Number);
        const d = Math.hypot(x - tx, y - ty);
        if (d < bd && d <= 2.2) {
          bd = d;
          best = { x, y };
        }
      }
      return best;
    };

    const handleTap = (clientX: number, clientY: number) => {
      const p = propsRef.current;
      if (p.inputLocked) return;
      const iso = toIso(clientX, clientY);
      const tx = Math.round(iso.x);
      const ty = Math.round(iso.y);
      const ctrl = p.controller.current;

      if (p.placement.active) {
        p.onTileTapPlacement(tx, ty);
        return;
      }

      // furniture selection in private rooms
      const furn = p.furniture.find((f) => f.x === tx && f.y === ty);
      if (furn && !p.venue) {
        p.onFurnitureTap(furn.instanceId);
        return;
      }
      if (p.selectedFurniture) p.onEmptyTapInSelect();

      if (p.moveMode !== "tap") {
        // still allow interacting with stage / desk even in joystick mode
      }

      // Interactions: stage or desk
      const desk = p.layout.deskPcTile;
      if (desk && desk.x === tx && desk.y === ty) {
        const near = Math.hypot(pos.current.x - tx, pos.current.y - ty) <= 1.8;
        if (near) {
          p.onInteract("desk-pc", "desk");
        } else {
          const goal = nearestWalkable(tx, ty);
          if (goal) {
            ctrl.path = findPath8(pos.current, goal, p.layout.walkableTiles);
            ctrl.pendingInteract = { x: tx, y: ty, kind: "desk-pc", id: "desk" };
          }
        }
        return;
      }
      const stage = p.layout.props.find((pr) => pr.kind === "stage");
      if (stage && Math.abs(tx - Math.round(stage.x)) <= 2 && ty <= 2 && p.venue) {
        const near = pos.current.y <= 4.2 && Math.abs(pos.current.x - stage.x) <= 3.2;
        if (near) {
          p.onInteract("stage", "stage");
        } else {
          const goal = nearestWalkable(6, 3);
          if (goal) {
            ctrl.path = findPath8(pos.current, goal, p.layout.walkableTiles);
            ctrl.pendingInteract = { x: 6, y: 3, kind: "stage", id: "stage" };
          }
        }
        return;
      }

      if (p.moveMode !== "tap") return;
      if (!tileExists(tx, ty)) return;
      const goal = nearestWalkable(tx, ty);
      if (!goal) return;
      ctrl.path = findPath8(pos.current, goal, p.layout.walkableTiles);
      ctrl.pendingInteract = null;
      ctrl.targetMarker = { x: goal.x, y: goal.y, at: (performance.now() - t0) / 1000 };
    };

    let downAt: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      downAt = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!downAt) return;
      const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
      downAt = null;
      if (moved < 12) handleTap(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const iso = toIso(e.clientX, e.clientY);
      const t = { x: Math.round(iso.x), y: Math.round(iso.y) };
      hover.current = tileExists(t.x, t.y) ? t : null;
    };
    const onLeave = () => {
      hover.current = null;
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      propsRef.current.controller.current.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      propsRef.current.controller.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const time = (now - t0) / 1000;
      const p = propsRef.current;
      const ctrl = p.controller.current;

      if (lastReset.current !== p.resetToken) {
        lastReset.current = p.resetToken;
        pos.current = { ...p.layout.spawn };
        ctrl.path = [];
        ctrl.pendingInteract = null;
      }

      const walk = p.layout.walkableTiles;
      let vx = 0;
      let vy = 0; // in screen space
      if (!p.inputLocked && !p.placement.active) {
        const k = ctrl.keys;
        if (k.has("arrowup") || k.has("w")) vy -= 1;
        if (k.has("arrowdown") || k.has("s")) vy += 1;
        if (k.has("arrowleft") || k.has("a")) vx -= 1;
        if (k.has("arrowright") || k.has("d")) vx += 1;
        if (Math.abs(ctrl.joystick.x) > 0.08 || Math.abs(ctrl.joystick.y) > 0.08) {
          vx += ctrl.joystick.x;
          vy += ctrl.joystick.y;
        }
      }

      let moving = false;
      const tryMove = (nx: number, ny: number) => {
        const ok = (x: number, y: number) => walk.has(tileKey(Math.round(x), Math.round(y)));
        if (ok(nx, ny)) {
          pos.current = { x: nx, y: ny };
          return true;
        }
        if (ok(nx, pos.current.y)) {
          pos.current = { x: nx, y: pos.current.y };
          return true;
        }
        if (ok(pos.current.x, ny)) {
          pos.current = { x: pos.current.x, y: ny };
          return true;
        }
        return false;
      };

      if (vx !== 0 || vy !== 0) {
        ctrl.path = [];
        ctrl.pendingInteract = null;
        // screen -> iso direction
        const len = Math.hypot(vx, vy) || 1;
        const sx = vx / len;
        const sy = vy / len;
        const mag = Math.min(1, len);
        // convert screen direction to iso deltas
        const d = screenDirToGrid(sx, sy);
        const dl = Math.hypot(d.x, d.y) || 1;
        const step = SPEED * dt * mag;
        const nx = pos.current.x + (d.x / dl) * step;
        const ny = pos.current.y + (d.y / dl) * step;
        const before = { ...pos.current };
        tryMove(nx, ny);
        moving = Math.hypot(pos.current.x - before.x, pos.current.y - before.y) > 0.0001;
        facing.current = vectorToDirection8(d.x, d.y);
      } else if (ctrl.path.length > 0 && !p.inputLocked) {
        const next = ctrl.path[0];
        const dx = next.x - pos.current.x;
        const dy = next.y - pos.current.y;
        const dist = Math.hypot(dx, dy);
        const step = SPEED * dt;
        if (dist <= step) {
          pos.current = { x: next.x, y: next.y };
          ctrl.path.shift();
          if (ctrl.path.length === 0 && ctrl.pendingInteract) {
            const pi = ctrl.pendingInteract;
            ctrl.pendingInteract = null;
            p.onInteract(pi.kind, pi.id);
          }
        } else {
          pos.current = { x: pos.current.x + (dx / dist) * step, y: pos.current.y + (dy / dist) * step };
        }
        if (dist > 0.001) facing.current = vectorToDirection8(dx, dy);
        moving = true;
      }
      walking.current = moving;

      // Keep player out of newly blocked tiles (e.g., furniture placed under)
      p.onPlayerMove(pos.current.x, pos.current.y, facing.current);

      const tNow = performance.now() / 1000;
      const chars: RenderCharacter[] = [];
      for (const n of ctrl.npcs) {
        chars.push({
          id: n.id,
          x: n.x,
          y: n.y,
          facing: n.facing,
          avatar: n.avatar,
          moving: false,
          walkPhase: 0,
          isPlayer: false,
          bubble: n.bubble && n.bubble.expiresAt > tNow ? n.bubble.text : undefined
        });
      }
      chars.push({
        id: "player",
        x: pos.current.x,
        y: pos.current.y,
        facing: facing.current,
        avatar: p.avatar,
        moving: walking.current,
        walkPhase: time * 11,
        isPlayer: true,
        bubble: ctrl.playerBubble && ctrl.playerBubble.expiresAt > tNow ? ctrl.playerBubble.text : undefined
      });

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const placementHover = p.placement.active ? hover.current : null;
      let placementValid = false;
      if (placementHover && p.placement.itemId) {
        const item = FURNITURE_CATALOG.find((f) => f.id === p.placement.itemId);
        const exists = tileExists(placementHover.x, placementHover.y);
        const occupied = p.furniture.some((f) => {
          const fi = FURNITURE_CATALOG.find((c) => c.id === f.itemId);
          return f.x === placementHover.x && f.y === placementHover.y && !fi?.isFloorDecal;
        });
        const desk = p.layout.deskPcTile;
        const onDesk = !!desk && desk.x === placementHover.x && desk.y === placementHover.y;
        placementValid = exists && !onDesk && (item?.isFloorDecal ? true : !occupied);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderScene(ctx, canvas.clientWidth, canvas.clientHeight, {
        layout: p.layout,
        scene: p.venue ? { type: "venue", venue: p.venue } : { type: "private", accent: "#a855f7" },
        furniture: p.furniture,
        characters: chars,
        camera: { x: pos.current.x, y: pos.current.y },
        zoom: zoomFor(),
        time,
        audioPulse: ctrl.musicPlaying ? ctrl.beatPulse : 0.12 + 0.08 * Math.sin(time * 2),
        currentStep: 0,
        showProximityCircle: p.showProximityCircle,
        proximityRadius: PROXIMITY_MAX_UNITS,
        targetMarker: ctrl.targetMarker ? { x: ctrl.targetMarker.x, y: ctrl.targetMarker.y, t: ctrl.targetMarker.at } : null,
        placementGhost:
          p.placement.active && placementHover && p.placement.itemId
            ? { itemId: p.placement.itemId, x: placementHover.x, y: placementHover.y, rotation: p.placement.rotation, valid: placementValid }
            : null,
        selectedFurnitureId: p.selectedFurniture,
        highlightDesk: !!p.layout.deskPcTile
      });

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} className="game-canvas" />;
}
