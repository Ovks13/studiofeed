import * as THREE from "three";
import {
  DEFAULT_ROOM_STYLE,
  FURNITURE_CATALOG,
  FloorPatternId,
  FurnitureItem,
  PlaqueMilestone,
  RoomStyle,
  WallPatternId,
  getFurnitureCenterOffset,
  getTableSurfaceHeight,
  isTableSurfaceItem,
  isTabletopPropItem,
  getFurnitureFootprintTiles
} from "@studiofeed/shared";
import { RenderOptions } from "./IsoRenderer";
import {
  AuraRig,
  avatarConfigKey,
  buildAuraRig,
  direction8ToWorldYaw,
  disposeObject3D,
  updateAuraRigAnimation
} from "./ThreeAuraBuilder";
import { drawFloatingEmote } from "./ChibiCharacter";
import { buildFurnitureMesh, buildVenuePropMesh } from "./ThreeFurnitureBuilder";
import {
  buildSpriteFurniture,
  isSpriteFurniture,
  preloadFurnitureSprites,
  setSpriteFurnitureDepthBias,
  spriteAssetVersion,
  furnitureSpriteWidthTiles
} from "./SpriteAssetLoader";
import { VENUE_CULTURE, buildVenueCultureLandmarks, makeVenueFloorTexture } from "./VenueCultureBuilder";
import { buildVenueArchetype } from "./VenueArchetypeBuilder";
import { buildVenueWorldDecor } from "./VenueWorldDecorBuilder";
import {
  getBrushedMetalTexture,
  getGlassReflectionTexture,
  getSharedBumpMap,
  getVenueFloorBump
} from "./ProceduralTextures";
import {
  applyVenueShaderMood,
  createLedDancefloorMaterial,
  createStageBeamShaderMaterial,
  createStylizedWaterMaterial,
  getVenueWaterOptions,
  updateStylizedShaderTime
} from "./StylizedShaders";
import type { VenueId } from "@studiofeed/shared";

const skyGradientCache = new Map<string, THREE.CanvasTexture>();

function getVenueSkyGradientTexture(venueId: VenueId | null): THREE.CanvasTexture {
  const key = venueId ?? "__private_room__";
  const cached = skyGradientCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  const palettes: Record<string, { stops: [number, string][]; stars?: number; aurora?: boolean; glow?: { x: number; y: number; r: number; col: string }[] }> = {
    "the-hub": {
      stops: [[0, "#1d63c6"], [0.30, "#38a3f1"], [0.62, "#8cd5fb"], [0.85, "#dbeffe"], [1, "#fef7e0"]],
      glow: [
        { x: 360, y: 120, r: 190, col: "rgba(254,249,195,0.42)" },
        { x: 160, y: 240, r: 220, col: "rgba(255,255,255,0.22)" }
      ]
    },
    "tokyo-shibuya-sky": {
      stops: [[0, "#06051a"], [0.32, "#190f45"], [0.64, "#421a6d"], [0.86, "#832569"], [1, "#1c2b59"]],
      stars: 120,
      glow: [
        { x: 140, y: 390, r: 210, col: "rgba(34,211,238,0.22)" },
        { x: 380, y: 370, r: 220, col: "rgba(244,63,94,0.24)" }
      ]
    },
    "nyc-boroughs": {
      stops: [[0, "#070a1f"], [0.32, "#1a1b4b"], [0.62, "#3d2668"], [0.84, "#8a3f5e"], [1, "#c87158"]],
      stars: 110,
      glow: [
        { x: 256, y: 410, r: 240, col: "rgba(251,191,36,0.20)" },
        { x: 120, y: 360, r: 190, col: "rgba(168,85,247,0.22)" }
      ]
    },
    "seoul-hongdae-night": {
      stops: [[0, "#08051a"], [0.32, "#22104d"], [0.65, "#5b1c75"], [0.88, "#942b72"], [1, "#3b1d66"]],
      stars: 110,
      glow: [
        { x: 160, y: 380, r: 210, col: "rgba(232,121,249,0.24)" },
        { x: 370, y: 390, r: 200, col: "rgba(56,189,248,0.22)" }
      ]
    },
    "bangkok-nightlife": {
      stops: [[0, "#09081c"], [0.34, "#29124a"], [0.66, "#752658"], [0.88, "#bd5c3e"], [1, "#e89b48"]],
      stars: 95,
      glow: [
        { x: 260, y: 400, r: 240, col: "rgba(251,191,36,0.22)" },
        { x: 390, y: 350, r: 180, col: "rgba(236,72,153,0.22)" }
      ]
    },
    "las-vegas-strip": {
      stops: [[0, "#08061a"], [0.32, "#291052"], [0.64, "#751b62"], [0.86, "#bf4d42"], [1, "#e88b48"]],
      stars: 100,
      glow: [
        { x: 200, y: 385, r: 220, col: "rgba(250,204,21,0.22)" },
        { x: 360, y: 365, r: 210, col: "rgba(236,72,153,0.25)" }
      ]
    },
    "mexico-city-roma-plaza": {
      stops: [[0, "#171645"], [0.32, "#4f2766"], [0.60, "#b84c65"], [0.82, "#ec8452"], [1, "#f7c56b"]],
      stars: 45,
      glow: [{ x: 256, y: 420, r: 240, col: "rgba(251,191,36,0.22)" }]
    },
    "ibiza-superclub": {
      stops: [[0, "#3b4785"], [0.28, "#8c5c9c"], [0.56, "#f07878"], [0.78, "#f8ae6b"], [1, "#22b8cf"]],
      glow: [{ x: 256, y: 370, r: 220, col: "rgba(253,224,71,0.24)" }]
    },
    "miami-wynwood": {
      stops: [[0, "#241545"], [0.32, "#7d367c"], [0.60, "#e8648f"], [0.82, "#f79c77"], [1, "#38bdf8"]],
      glow: [
        { x: 160, y: 360, r: 210, col: "rgba(244,114,182,0.26)" },
        { x: 380, y: 410, r: 200, col: "rgba(34,211,238,0.24)" }
      ]
    },
    "rio-carnival": {
      stops: [[0, "#123461"], [0.34, "#4b5a96"], [0.64, "#e68553"], [0.85, "#fad289"], [1, "#2dd4bf"]],
      glow: [{ x: 256, y: 380, r: 220, col: "rgba(251,191,36,0.24)" }]
    },
    "sydney-harbour-deck": {
      stops: [[0, "#0c3561"], [0.36, "#2c6ea1"], [0.68, "#f0a65c"], [0.88, "#fde68a"], [1, "#38bdf8"]],
      glow: [{ x: 256, y: 380, r: 230, col: "rgba(253,230,138,0.22)" }]
    },
    "iceland-aurora-lagoon": {
      stops: [[0, "#040917"], [0.35, "#0a1c38"], [0.70, "#122b4d"], [1, "#1a2342"]],
      stars: 135,
      aurora: true,
      glow: [
        { x: 180, y: 200, r: 200, col: "rgba(52,211,153,0.24)" },
        { x: 360, y: 230, r: 190, col: "rgba(168,85,247,0.22)" }
      ]
    },
    "london-soho-arches": {
      stops: [[0, "#0c0812"], [0.42, "#241319"], [0.76, "#421b20"], [1, "#1c1216"]],
      glow: [
        { x: 256, y: 360, r: 240, col: "rgba(245,158,11,0.18)" },
        { x: 150, y: 330, r: 180, col: "rgba(239,68,68,0.16)" }
      ]
    },
    "berlin-underground": {
      stops: [[0, "#070b14"], [0.42, "#121c33"], [0.76, "#1b2e4d"], [1, "#0d1321"]],
      glow: [
        { x: 190, y: 350, r: 220, col: "rgba(34,211,238,0.18)" },
        { x: 360, y: 340, r: 190, col: "rgba(168,85,247,0.16)" }
      ]
    },
    "__private_room__": {
      stops: [[0, "#000000"], [1, "#000000"]]
    }
  };

  const spec = palettes[key] ?? palettes["__private_room__"];
  const grd = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [stop, col] of spec.stops) grd.addColorStop(stop, col);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 512);

  if (spec.glow) {
    for (const g of spec.glow) {
      const rg = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.r);
      rg.addColorStop(0, g.col);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 512, 512);
    }
  }

  if (spec.aurora) {
    const drawRibbon = (yBase: number, amp: number, colA: string, colB: string) => {
      const rg = ctx.createLinearGradient(0, yBase - 60, 512, yBase + 60);
      rg.addColorStop(0, "rgba(0,0,0,0)");
      rg.addColorStop(0.25, colA);
      rg.addColorStop(0.65, colB);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.strokeStyle = rg;
      ctx.lineWidth = 42;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const y = yBase + Math.sin((x / 512) * Math.PI * 2.2) * amp;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.filter = "blur(14px)";
    drawRibbon(145, 34, "rgba(52,211,153,0.42)", "rgba(34,211,238,0.34)");
    drawRibbon(205, -28, "rgba(168,85,247,0.32)", "rgba(52,211,153,0.36)");
    ctx.restore();
  }

  if (spec.stars) {
    for (let i = 0; i < spec.stars; i++) {
      const sx = (i * 97 + 19) % 512;
      const sy = (i * 53 + 11) % 310;
      const r = i % 7 === 0 ? 2.1 : i % 3 === 0 ? 1.4 : 0.9;
      ctx.fillStyle = i % 5 === 0 ? "rgba(253,230,138,0.88)" : i % 6 === 0 ? "rgba(103,232,249,0.82)" : "rgba(248,250,252,0.78)";
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  skyGradientCache.set(key, tex);
  return tex;
}

const VENUE_RIM_COLORS: Partial<Record<VenueId, number>> = {
  "the-hub": 0x38bdf8,
  "tokyo-shibuya-sky": 0x67e8f9,
  "nyc-boroughs": 0xfde68a,
  "seoul-hongdae-night": 0xe879f9,
  "bangkok-nightlife": 0xfbbf24,
  "las-vegas-strip": 0xf472b6,
  "mexico-city-roma-plaza": 0xfdba74,
  "ibiza-superclub": 0xfde68a,
  "miami-wynwood": 0xf9a8d4,
  "rio-carnival": 0xfef08a,
  "sydney-harbour-deck": 0xbae6fd,
  "iceland-aurora-lagoon": 0x6ee7b7,
  "london-soho-arches": 0xfcd34d,
  "berlin-underground": 0x38bdf8,
};

import { stylizeGroupToIllustratedCel } from "./IllustratedCelStyle";

const FURN_BY_ID = new Map<string, FurnitureItem>(FURNITURE_CATALOG.map((f) => [f.id, f]));
const STAGE_Y = 0.48;
const ISO_UNIT_PX = 32 * Math.SQRT2;
const CAM_DIST = 46;
const COS30 = Math.sqrt(3) / 2;
const SIN30 = 0.5;

export interface ThreePickResult {
  characterId?: string;
  furnitureId?: string;
  venuePropId?: string;
  door?: boolean;
  /** A private-room back wall (back-left / back-right), window, or wall plaque. */
  wall?: boolean;
  grid?: { x: number; y: number };
}

function isRoomWallObject(obj: THREE.Object3D | null): boolean {
  let o: THREE.Object3D | null = obj;
  while (o) {
    if (o.userData && o.userData.isRoomWall) return true;
    o = o.parent;
  }
  return false;
}

function makePatternTexture(kind: "floor" | "wall", pattern: string, baseHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const baseCol = new THREE.Color(baseHex);
  const darkCol = "#" + baseCol.clone().multiplyScalar(0.80).getHexString();
  const lightCol = "#" + baseCol.clone().lerp(new THREE.Color("#ffffff"), 0.16).getHexString();

  if (kind === "floor") {
    const p = pattern as FloorPatternId;
    if (p === "hardwood") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? baseHex : lightCol;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(0, y, 256, 32);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        const off = ((y / 32) % 2) * 64;
        ctx.beginPath();
        ctx.moveTo(off + 96, y);
        ctx.lineTo(off + 96, y + 32);
        ctx.stroke();
      }
    } else if (p === "herringbone") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let i = -256; i < 512; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.lineTo(i, 256);
        ctx.stroke();
      }
    } else if (p === "checkerboard") {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? lightCol : darkCol;
          ctx.fillRect(x * 64, y * 64, 64, 64);
        }
      }
    } else if (p === "terrazzo") {
      const specks = [darkCol, lightCol, "#f59e0b", "#38bdf8", "#ec4899"];
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = specks[i % specks.length];
        ctx.globalAlpha = 0.35;
        const sx = (i * 73) % 256;
        const sy = (i * 137) % 256;
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + (i % 5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (p === "marble") {
      ctx.strokeStyle = lightCol;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.45;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 44);
        ctx.bezierCurveTo(85, i * 44 + 28, 170, i * 44 - 26, 256, i * 44 + 14);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = darkCol;
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(2, 2, 252, 252);
      ctx.globalAlpha = 1;
    }
  } else {
    const p = pattern as WallPatternId;
    if (p === "wood-slats") {
      for (let x = 0; x < 256; x += 24) {
        ctx.fillStyle = darkCol;
        ctx.fillRect(x, 0, 5, 256);
      }
    } else if (p === "stripes") {
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = lightCol;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, 0, 16, 256);
      }
      ctx.globalAlpha = 1;
    } else if (p === "brick") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        const off = ((y / 32) % 2) * 32;
        for (let x = off; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    } else if (p === "wainscot") {
      ctx.fillStyle = darkCol;
      ctx.fillRect(0, 150, 256, 106);
      ctx.fillStyle = lightCol;
      ctx.fillRect(0, 146, 256, 8);
      ctx.strokeStyle = lightCol;
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 168, 96, 72);
      ctx.strokeRect(142, 168, 96, 72);
    } else if (p === "geometric") {
      ctx.strokeStyle = lightCol;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x + 32, y);
          ctx.lineTo(x + 64, y + 32);
          ctx.lineTo(x + 32, y + 64);
          ctx.lineTo(x, y + 32);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural animated club LED video screen canvas updater! */
function drawVideoScreenFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: string,
  accentHex: string,
  time: number,
  pulse: number
) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#090b1d");
  grad.addColorStop(0.5, "#151133");
  grad.addColorStop(1, "#090b1d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Pulsing radial club glow
  const rGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, w * 0.52);
  rGrad.addColorStop(0, accentHex);
  rGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.35 + pulse * 0.35;
  ctx.fillStyle = rGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Animated equalizer visualizer bars across the bottom half
  const bars = 28;
  const bw = (w - 40) / bars;
  for (let i = 0; i < bars; i++) {
    const wave =
      0.3 +
      0.45 * Math.abs(Math.sin(time * 3.8 + i * 0.52)) +
      0.25 * Math.abs(Math.cos(time * 2.1 - i * 0.35));
    const bh = Math.max(12, wave * (h * 0.55) * (0.75 + pulse * 0.5));
    ctx.fillStyle = i % 3 === 0 ? "#38bdf8" : i % 3 === 1 ? accentHex : "#f472b6";
    ctx.globalAlpha = 0.85;
    ctx.fillRect(20 + i * bw + 2, h - 18 - bh, bw - 5, bh);
  }
  ctx.globalAlpha = 1;

  // Sweeping synth sine wave
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 16; x < w - 16; x += 8) {
    const y = h * 0.36 + Math.sin(x * 0.025 + time * 4.5) * (16 + pulse * 18);
    if (x === 16) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Crisp glowing venue title
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 32px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 16;
  ctx.fillText(title.toUpperCase(), w / 2, h * 0.28);
  ctx.shadowBlur = 0;

  // LED border frame
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);
}


function setGroupOpacity(root: THREE.Object3D, opacity: number) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map((m) => {
      const c = m.clone();
      c.transparent = true;
      c.opacity = (m.opacity ?? 1) * opacity;
      c.depthWrite = false;
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
}

function makeGhostTile(): THREE.Group {
  const g = new THREE.Group();
  const hw = 0.46;
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(hw * 2, hw * 2),
    new THREE.MeshBasicMaterial({ color: 0x7da678, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })
  );
  fill.rotation.x = -Math.PI / 2;
  fill.name = "ghost-tile-fill";
  fill.renderOrder = 4;
  g.add(fill);
  const pts = [
    new THREE.Vector3(-hw, 0, -hw),
    new THREE.Vector3(hw, 0, -hw),
    new THREE.Vector3(hw, 0, hw),
    new THREE.Vector3(-hw, 0, hw)
  ];
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.98, depthWrite: false })
  );
  line.name = "ghost-tile-line";
  line.renderOrder = 5;
  g.add(line);
  return g;
}

export class ThreeSceneRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.OrthographicCamera;
  public readonly domElement: HTMLCanvasElement;

  private roomGroup = new THREE.Group();
  private furnitureGroup = new THREE.Group();
  private venuePropsGroup = new THREE.Group();
  private charactersGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private doorGroup = new THREE.Group();

  private roomSig = "";
  private furnMap = new Map<string, { sig: string; mesh: THREE.Group }>();
  private vpropMap = new Map<string, { sig: string; mesh: THREE.Group }>();
  private charMap = new Map<string, AuraRig>();
  private texCache = new Map<string, THREE.CanvasTexture>();

  private keyLight: THREE.DirectionalLight;
  private auraRimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private accentLight1: THREE.PointLight;
  private accentLight2: THREE.PointLight;

  private proximityRing: THREE.Mesh;
  private targetRing: THREE.Mesh;
  private hoverTileMesh: THREE.Mesh;
  private selectRing: THREE.Mesh;
  private deskRing: THREE.Mesh;
  private ghostMesh: THREE.Group | null = null;
  private ghostSig = "";
  private ghostTile: THREE.Group | null = null;
  private ghostTile2: THREE.Group | null = null;

  private doorPanelMat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial | null = null;
  private danceFloorMat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial | THREE.ShaderMaterial | null = null;
  private stageBeams: THREE.Mesh[] = [];
  private videoCanvas: HTMLCanvasElement | null = null;
  private videoCtx: CanvasRenderingContext2D | null = null;
  private videoTexture: THREE.CanvasTexture | null = null;
  private videoTitle = "";
  private videoAccent = "#a855f7";
  private lastVideoUpdate = 0;

  private raycaster = new THREE.Raycaster();
  private lastTime = performance.now();
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    preloadFurnitureSprites();
    this.domElement = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#000000");

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.5, 220);

    this.hemiLight = new THREE.HemisphereLight(0xfff8eb, 0x42365e, 1.46);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3dc, 1.72);
    this.keyLight.position.set(14, 24, 16);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -22;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Cool rim light so the 64-bit sculpted Aura planes catch a crisp edge highlight in-world
    this.auraRimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    this.auraRimLight.position.set(-16, 18, -20);
    this.scene.add(this.auraRimLight);

    this.accentLight1 = new THREE.PointLight(0xa855f7, 3.0, 22, 1.3);
    this.accentLight2 = new THREE.PointLight(0x38bdf8, 2.4, 22, 1.3);
    this.scene.add(this.accentLight1, this.accentLight2);

    this.scene.add(
      this.roomGroup,
      this.doorGroup,
      this.furnitureGroup,
      this.venuePropsGroup,
      this.charactersGroup,
      this.fxGroup
    );

    const makeRing = (inner: number, outer: number, color: number, opacity = 0.7) => {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.03;
      mesh.visible = false;
      this.fxGroup.add(mesh);
      return mesh;
    };

    this.proximityRing = makeRing(1.9, 2.02, 0x38bdf8, 0.42);
    this.targetRing = makeRing(0.22, 0.34, 0x38bdf8, 0.85);
    this.selectRing = makeRing(0.42, 0.54, 0xf59e0b, 0.9);
    this.deskRing = makeRing(0.48, 0.60, 0xa855f7, 0.75);
    this.proximityRing.renderOrder = 2;
    this.targetRing.renderOrder = 2;
    this.selectRing.renderOrder = 2;
    this.deskRing.renderOrder = 2;

    // Subtle crisp isometric tile-hover highlight square
    const hoverGeo = new THREE.PlaneGeometry(0.92, 0.92);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.hoverTileMesh = new THREE.Mesh(hoverGeo, hoverMat);
    this.hoverTileMesh.rotation.x = -Math.PI / 2;
    this.hoverTileMesh.visible = false;
    this.hoverTileMesh.renderOrder = 1;
    const hoverOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(hoverGeo),
      new THREE.LineBasicMaterial({ color: 0x2a1b12, transparent: true, opacity: 0.55 })
    );
    hoverOutline.position.z = 0.002;
    this.hoverTileMesh.add(hoverOutline);
    this.fxGroup.add(this.hoverTileMesh);
  }

  private getCachedTexture(kind: "floor" | "wall", pattern: string, color: string): THREE.CanvasTexture {
    const key = kind + ":" + pattern + ":" + color;
    let tex = this.texCache.get(key);
    if (!tex) {
      tex = makePatternTexture(kind, pattern, color);
      this.texCache.set(key, tex);
    }
    return tex;
  }

  private buildDjStageRig(
    stageMinX: number,
    stageMaxX: number,
    stageMinY: number,
    stageMaxY: number,
    venueName: string,
    accent: string,
    stageFacing: "S" | "E" | "N" | "W" = "S",
    hasExit: boolean = true,
    queueCount: number = 5
  ) {
    const scx = (stageMinX + stageMaxX) / 2;
    const scz = (stageMinY + stageMaxY) / 2;
    // Always 12 tiles wide (local X: -5.5..+5.5) x 5 tiles deep (local Z: -2.0..+2.0)
    const sw = 12;
    const locMinX = -5.5;
    const locMaxX = 5.5;
    const locMinZ = -2.0;
    const locMaxZ = 2.0;
    const rotY =
      stageFacing === "E" ? Math.PI / 2 :
      stageFacing === "N" ? Math.PI :
      stageFacing === "W" ? -Math.PI / 2 : 0;
    const isCameraSideRear = stageFacing === "W" || stageFacing === "N";

    const stageGroup = new THREE.Group();
    stageGroup.name = "stage-dj-rig";
    stageGroup.position.set(scx, 0, scz);
    stageGroup.rotation.y = rotY;

    const metalMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: getBrushedMetalTexture("#94a3b8"),
      bumpMap: getSharedBumpMap("metal"),
      bumpScale: 0.018,
      roughness: 0.32,
      metalness: 0.82
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: getBrushedMetalTexture("#1e293b"),
      bumpMap: getSharedBumpMap("metal"),
      bumpScale: 0.016,
      roughness: 0.45,
      metalness: 0.55
    });
    const accentGlow = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 1.2,
      roughness: 0.2
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: new THREE.Color("#38bdf8"),
      emissiveIntensity: 1.15,
      roughness: 0.2
    });
    const warmGlow = new THREE.MeshStandardMaterial({
      color: "#fde047",
      emissive: new THREE.Color("#facc15"),
      emissiveIntensity: 1.1,
      roughness: 0.2
    });
    const stageEdgeMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.9,
      roughness: 0.25
    });
    const stageStepMat = new THREE.MeshStandardMaterial({ color: "#282e44", roughness: 0.42, metalness: 0.22 });

    // ==================== 0. FRONT EDGE, ENTRY STAIRS, EXIT STAIRS & QUEUE STANCHIONS ====================
    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.06, 0.07), stageEdgeMat);
    neonStrip.position.set(0, STAGE_Y - 0.03, locMaxZ + 0.51);
    stageGroup.add(neonStrip);

    // Back-right entry stairs (local x = +6.15..+6.75, local z = -1.0)
    for (let i = 0; i < 3; i++) {
      const sh = STAGE_Y * ((3 - i) / 3);
      const sx = locMaxX + 0.65 + i * 0.30;
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.30, sh, 1.45), stageStepMat);
      step.position.set(sx, sh / 2, locMinZ + 1.0);
      step.receiveShadow = true;
      step.castShadow = true;
      stageGroup.add(step);

      const stepGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 1.45), stageEdgeMat);
      stepGlow.position.set(sx + 0.14, sh - 0.02, locMinZ + 1.0);
      stageGroup.add(stepGlow);
    }

    // Back-left exit stairs + green backstage corridor trim + EXIT floor marker
    if (hasExit) {
      const exitGlowMat = new THREE.MeshStandardMaterial({
        color: "#34d399",
        emissive: new THREE.Color("#10b981"),
        emissiveIntensity: 1.0,
        roughness: 0.25
      });
      for (let i = 0; i < 3; i++) {
        const sh = STAGE_Y * ((3 - i) / 3);
        const sx = locMinX - 0.65 - i * 0.30;
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.30, sh, 1.45), stageStepMat);
        step.position.set(sx, sh / 2, locMinZ + 1.0);
        step.receiveShadow = true;
        step.castShadow = true;
        stageGroup.add(step);

        const stepGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 1.45), exitGlowMat);
        stepGlow.position.set(sx - 0.14, sh - 0.02, locMinZ + 1.0);
        stageGroup.add(stepGlow);
      }
      const corridorTrim = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.012, 0.06), exitGlowMat);
      corridorTrim.position.set(-3.25, STAGE_Y + 0.006, locMinZ + 0.42);
      stageGroup.add(corridorTrim);

      const exitCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (exitCanvas) {
        exitCanvas.width = 128;
        exitCanvas.height = 64;
        const ectx = exitCanvas.getContext("2d");
        if (ectx) {
          ectx.fillStyle = "rgba(6, 40, 28, 0.92)";
          ectx.fillRect(0, 0, 128, 64);
          ectx.strokeStyle = "#34d399";
          ectx.lineWidth = 6;
          ectx.strokeRect(4, 4, 120, 56);
          ectx.fillStyle = "#a7f3d0";
          ectx.font = "900 34px -apple-system, Segoe UI, Roboto, sans-serif";
          ectx.textAlign = "center";
          ectx.textBaseline = "middle";
          ectx.fillText("EXIT", 64, 34);
        }
        const exitTex = new THREE.CanvasTexture(exitCanvas);
        exitTex.colorSpace = THREE.SRGBColorSpace;
        const exitMarker = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.39),
          new THREE.MeshStandardMaterial({ map: exitTex, emissive: new THREE.Color("#ffffff"), emissiveMap: exitTex, emissiveIntensity: 0.55, roughness: 0.5 })
        );
        exitMarker.rotation.x = -Math.PI / 2;
        exitMarker.position.set(locMinX - 1.0, 0.012, locMinZ + 2.0);
        stageGroup.add(exitMarker);
      }
    }

    // Right-side stage queue velvet-rope stanchions (local x = +8.05, local z = -1..+3)
    if (queueCount > 0) {
      const goldMat = new THREE.MeshStandardMaterial({ color: "#f5c542", roughness: 0.25, metalness: 0.85 });
      const ropeMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.6 });
      const postX = locMaxX + 2.55;
      for (let i = 0; i < queueCount; i++) {
        const qz = locMinZ + 1.0 + i;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.74, 10), goldMat);
        post.position.set(postX, 0.37, qz);
        post.castShadow = true;
        stageGroup.add(post);
        if (i < queueCount - 1) {
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8), ropeMat);
          rope.position.set(postX, 0.58, qz + 0.5);
          rope.rotation.x = Math.PI / 2;
          stageGroup.add(rope);
        }
      }
    }

    // ==================== 1. SCULPTED 3D DJ BOOTH ====================
    const boothZ = locMaxZ - 1.35; // +0.65 (performer stands behind at -1.0!)
    const boothGroup = new THREE.Group();
    boothGroup.position.set(0, STAGE_Y, boothZ);

    const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.05, 0.92), darkMetal);
    consoleBody.position.y = 0.525;
    consoleBody.castShadow = true;
    consoleBody.receiveShadow = true;
    boothGroup.add(consoleBody);

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.02, 0.86), darkMetal);
      wing.position.set(s * 1.72, 0.51, -0.14);
      wing.rotation.y = s * -0.35;
      wing.castShadow = true;
      boothGroup.add(wing);
    }

    const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.08, 0.05), accentGlow);
    frontStrip.position.set(0, 0.94, 0.47);
    boothGroup.add(frontStrip);

    const lowerStrip = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.06, 0.05), cyanGlow);
    lowerStrip.position.set(0, 0.14, 0.47);
    boothGroup.add(lowerStrip);

    for (let i = -5; i <= 5; i++) {
      const h = 0.24 + ((Math.abs(i) * 7) % 5) * 0.1;
      const eq = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.04), i % 2 === 0 ? accentGlow : cyanGlow);
      eq.position.set(i * 0.25, 0.24 + h / 2, 0.47);
      boothGroup.add(eq);
    }

    const champagneMat = new THREE.MeshStandardMaterial({ color: "#d6c39c", roughness: 0.24, metalness: 0.84 });
    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.98), champagneMat);
    deckTop.position.y = 1.06;
    boothGroup.add(deckTop);

    const mixerSlope = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.62), champagneMat);
    mixerSlope.position.set(0, 1.14, 0.02);
    mixerSlope.rotation.x = 0.16;
    boothGroup.add(mixerSlope);
    for (let f = -4; f <= 4; f++) {
      const fader = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), darkMetal);
      fader.position.set(f * 0.11, 1.21, 0.14);
      boothGroup.add(fader);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10), darkMetal);
      knob.position.set(f * 0.11, 1.23, -0.10);
      boothGroup.add(knob);
    }
    const vuBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 0.05), accentGlow);
    vuBar.position.set(0, 1.23, -0.22);
    boothGroup.add(vuBar);

    const micGroup = new THREE.Group();
    const micPoleMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.3, metalness: 0.85 });
    const micStand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.38, 10), micPoleMat);
    micStand.position.y = 0.69;
    micGroup.add(micStand);
    for (let legIdx = 0; legIdx < 3; legIdx++) {
      const a = (legIdx / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), micPoleMat);
      leg.position.set(Math.sin(a) * 0.16, 0.12, Math.cos(a) * 0.16);
      leg.rotation.z = -Math.sin(a) * 0.72;
      leg.rotation.x = Math.cos(a) * 0.72;
      micGroup.add(leg);
    }
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 8), micPoleMat);
    boom.position.set(-0.22, 1.44, 0.04);
    boom.rotation.z = 1.15;
    micGroup.add(boom);
    const capsule = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), metalMat);
    capsule.position.set(-0.54, 1.58, 0.04);
    micGroup.add(capsule);
    micGroup.position.set(2.15, 0, -0.25);
    boothGroup.add(micGroup);

    for (const s of [-1, 1]) {
      const cdj = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.62), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4 }));
      cdj.position.set(s * 0.88, 1.12, 0);
      boothGroup.add(cdj);
      const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 20), metalMat);
      platter.position.set(s * 0.88, 1.16, 0.05);
      boothGroup.add(platter);
      const jogRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 20), cyanGlow);
      jogRing.rotation.x = Math.PI / 2;
      jogRing.position.set(s * 0.88, 1.18, 0.05);
      boothGroup.add(jogRing);
    }

    const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.62), darkMetal);
    mixer.position.set(0, 1.12, 0);
    boothGroup.add(mixer);
    const laptop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.03), cyanGlow);
    laptop.position.set(-1.35, 1.24, -0.18);
    laptop.rotation.x = -0.28;
    laptop.rotation.y = 0.28;
    boothGroup.add(laptop);

    stageGroup.add(boothGroup);

    // ==================== 2. LIGHTS IN FRONT OF THE BOOTH ====================
    for (let i = -3; i <= 3; i++) {
      const fx = i * 1.15;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.22), darkMetal);
      housing.position.set(fx, STAGE_Y + 0.07, locMaxZ + 0.18);
      housing.rotation.x = -0.45;
      stageGroup.add(housing);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.12), i % 2 === 0 ? accentGlow : cyanGlow);
      lens.position.set(fx, STAGE_Y + 0.12, locMaxZ + 0.14);
      lens.rotation.x = -0.45;
      stageGroup.add(lens);
    }

    // ==================== 3. LIGHTS BESIDE THE BOOTH (Left & Right Vertical Towers) ====================
    for (const s of [-1, 1]) {
      const tx = s * 3.8;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.25, 0.24), metalMat);
      tower.position.set(tx, STAGE_Y + 1.625, boothZ - 0.15);
      tower.castShadow = true;
      stageGroup.add(tower);

      for (const ly of [0.95, 1.85, 2.75]) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.28, 12), darkMetal);
        can.rotation.x = Math.PI / 2.2;
        can.position.set(tx, STAGE_Y + ly, boothZ + 0.05);
        stageGroup.add(can);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), ly === 1.85 ? warmGlow : accentGlow);
        bulb.position.set(tx, STAGE_Y + ly - 0.02, boothZ + 0.19);
        stageGroup.add(bulb);
      }
    }

    // ==================== 4. LIGHTS ABOVE THE BOOTH (Overhead Truss + Sweeping Volumetric Beams) ====================
    const trussY = STAGE_Y + 3.55;
    const overheadBar = new THREE.Mesh(new THREE.BoxGeometry(sw - 1.2, 0.24, 0.28), metalMat);
    overheadBar.position.set(0, trussY, boothZ - 0.15);
    stageGroup.add(overheadBar);

    const tieLen = Math.max(1.2, boothZ - locMinZ + 0.2);
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), metalMat);
      col.position.set(s * (sw / 2 - 0.8), STAGE_Y + 1.8, locMinZ - 0.15);
      stageGroup.add(col);
      const topTie = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, tieLen), metalMat);
      topTie.position.set(s * (sw / 2 - 0.8), trussY, (locMinZ + boothZ) / 2 - 0.1);
      stageGroup.add(topTie);
    }

    this.stageBeams = [];
    for (let i = -2; i <= 2; i++) {
      const lx = i * 1.75;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.30, 12), darkMetal);
      head.position.set(lx, trussY - 0.22, boothZ - 0.15);
      stageGroup.add(head);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), i % 2 === 0 ? cyanGlow : accentGlow);
      lamp.position.set(lx, trussY - 0.36, boothZ - 0.15);
      stageGroup.add(lamp);

      const beamMat = createStageBeamShaderMaterial(i % 2 === 0 ? "#38bdf8" : accent);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 16, 1, true), beamMat);
      beam.position.set(lx, trussY - 2.2, boothZ + 0.45);
      beam.rotation.x = 0.25;
      beam.userData.baseX = i;
      stageGroup.add(beam);
      this.stageBeams.push(beam);
    }

    // ==================== 5. LIGHTS BEHIND THE BOOTH (Rear LED Uplight Bars) ====================
    for (let i = -2; i <= 2; i++) {
      const bx = i * 1.45;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.18), i % 2 === 0 ? accentGlow : cyanGlow);
      bar.position.set(bx, STAGE_Y + 0.12, locMinZ + 0.18);
      stageGroup.add(bar);
    }

    // ==================== 6. ANIMATED VIDEO SCREENS BEHIND THE BOOTH ====================
    if (!this.videoCanvas) {
      this.videoCanvas = document.createElement("canvas");
      this.videoCanvas.width = 512;
      this.videoCanvas.height = 256;
      this.videoCtx = this.videoCanvas.getContext("2d");
      this.videoTexture = new THREE.CanvasTexture(this.videoCanvas);
      this.videoTexture.colorSpace = THREE.SRGBColorSpace;
    }
    this.videoTitle = venueName;
    this.videoAccent = accent;
    if (this.videoCtx && this.videoTexture) {
      drawVideoScreenFrame(this.videoCtx, 512, 256, venueName, accent, 0, 0.5);
      this.videoTexture.needsUpdate = true;
    }

    const screenMat = new THREE.MeshBasicMaterial({ map: this.videoTexture! });
    const screenFrameMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4, metalness: 0.6 });

    if (isCameraSideRear) {
      // Elevated overhead truss marquee screen so camera-side stages ("W"/"N") stay 100% open & readable!
      const mainFrame = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.35, 0.18), screenFrameMat);
      mainFrame.position.set(0, STAGE_Y + 3.25, locMinZ - 0.25);
      stageGroup.add(mainFrame);
      const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.12), screenMat);
      frontScreen.position.set(0, STAGE_Y + 3.25, locMinZ - 0.15);
      stageGroup.add(frontScreen);
      const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.12), screenMat);
      backScreen.position.set(0, STAGE_Y + 3.25, locMinZ - 0.35);
      backScreen.rotation.y = Math.PI;
      stageGroup.add(backScreen);
    } else {
      // Classic full-height rear LED video wall + angled side screens ("S"/"E")
      const mainFrame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.75, 0.18), screenFrameMat);
      mainFrame.position.set(0, STAGE_Y + 1.82, locMinZ - 0.35);
      stageGroup.add(mainFrame);
      const mainScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 2.45), screenMat);
      mainScreen.position.set(0, STAGE_Y + 1.82, locMinZ - 0.25);
      stageGroup.add(mainScreen);

      for (const s of [-1, 1]) {
        const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.25, 0.16), screenFrameMat);
        sideFrame.position.set(s * 4.45, STAGE_Y + 1.68, locMinZ - 0.05);
        sideFrame.rotation.y = s * -0.24;
        stageGroup.add(sideFrame);

        const sideScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 1.98), screenMat);
        sideScreen.position.set(s * 4.42, STAGE_Y + 1.68, locMinZ + 0.04);
        sideScreen.rotation.y = s * -0.24;
        stageGroup.add(sideScreen);
      }
    }

    this.roomGroup.add(stageGroup);
  }

  private rebuildRoom(opts: RenderOptions) {
    disposeObject3D(this.roomGroup);
    this.roomGroup.clear();
    disposeObject3D(this.doorGroup);
    this.doorGroup.clear();
    this.danceFloorMat = null;
    this.doorPanelMat = null;
    this.stageBeams = [];

    const { layout, scene: sceneKind } = opts;
    const isVenue = sceneKind.type === "venue";
    const venue = isVenue ? sceneKind.venue : null;
    const accent = isVenue ? venue!.accentColor : sceneKind.accent;
    const style: RoomStyle = opts.roomStyle ?? DEFAULT_ROOM_STYLE;

    const culture = isVenue && venue ? VENUE_CULTURE[venue.id] : null;
    const shaderMood = applyVenueShaderMood(isVenue && venue ? venue.id : null);
    this.renderer.toneMappingExposure = shaderMood.exposure;
    this.scene.background = isVenue && venue ? getVenueSkyGradientTexture(venue.id) : new THREE.Color("#000000");
    if (culture && venue) {
      this.hemiLight.color.setHex(culture.hemiSky);
      this.hemiLight.groundColor.setHex(culture.hemiGround);
      this.hemiLight.intensity = Math.min(2.05, culture.hemiIntensity * 1.12);
      this.accentLight1.color.set(culture.stageAccent);
      this.accentLight2.color.set(culture.secondaryAccent);
      this.auraRimLight.color.setHex(VENUE_RIM_COLORS[venue.id] ?? 0x7dd3fc);
      this.auraRimLight.intensity = 0.96;
    } else {
      this.hemiLight.color.setHex(0xf8fafc);
      this.hemiLight.groundColor.setHex(0x3b3360);
      this.hemiLight.intensity = 1.38;
      this.accentLight1.color.set(accent);
      this.accentLight2.color.set("#f59e0b");
      this.auraRimLight.color.setHex(0x7dd3fc);
      this.auraRimLight.intensity = 0.85;
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const t of layout.tiles) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }
    const cx = (minX + maxX) / 2;
    const cz = (minY + maxY) / 2;

    // Group tiles by kind for high-performance InstancedMesh rendering (50x50 = ~5 draw calls!)
    const buckets: Record<string, { x: number; y: number }[]> = {
      normal: [],
      stage: [],
      dancefloor: [],
      sand: [],
      deck: [],
      water: [],
      accent: []
    };
    let stageMinX = Infinity, stageMaxX = -Infinity, stageMinY = Infinity, stageMaxY = -Infinity;

    for (const t of layout.tiles) {
      const k = t.kind ?? "normal";
      if (k === "stage") {
        if (t.x < stageMinX) stageMinX = t.x;
        if (t.x > stageMaxX) stageMaxX = t.x;
        if (t.y < stageMinY) stageMinY = t.y;
          if (t.y > stageMaxY) stageMaxY = t.y;
        buckets.stage.push(t);
      } else if (k === "ocean" || k === "water") {
        buckets.water.push(t);
      } else if (buckets[k]) {
        buckets[k].push(t);
      } else {
        buckets.normal.push(t);
      }
    }

    const floorTex =
      isVenue && venue
        ? makeVenueFloorTexture(venue.id)
        : this.getCachedTexture("floor", style.floorPattern, style.floorColor);
    const tileGeo = new THREE.BoxGeometry(0.988, 0.24, 0.988);
    const stageTileGeo = new THREE.BoxGeometry(0.992, 0.24 + STAGE_Y, 0.992);
    const dummy = new THREE.Object3D();

    const addInstanced = (
      list: { x: number; y: number }[],
      geo: THREE.BufferGeometry,
      material: THREE.Material,
      yPos: number,
      castShadow = false
    ) => {
      if (list.length === 0) return;
      const im = new THREE.InstancedMesh(geo, material, list.length);
      im.receiveShadow = true;
      im.castShadow = castShadow;
      for (let i = 0; i < list.length; i++) {
        dummy.position.set(list[i].x, yPos, list[i].y);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      this.roomGroup.add(im);
    };

    const floorBump = getVenueFloorBump(isVenue && venue ? venue.id : null, style.floorPattern);
    addInstanced(
      buckets.normal,
      tileGeo,
      new THREE.MeshStandardMaterial({
        map: floorTex,
        bumpMap: floorBump.bumpMap,
        bumpScale: floorBump.bumpScale,
        roughness: venue?.id === "the-hub" ? 0.42 : 0.72,
        metalness: venue?.id === "the-hub" ? 0.12 : 0.05
      }),
      -0.12
    );
    addInstanced(
      buckets.stage,
      stageTileGeo,
      new THREE.MeshStandardMaterial({
        color: "#282e44",
        bumpMap: getSharedBumpMap("metal"),
        bumpScale: 0.022,
        roughness: 0.42,
        metalness: 0.22
      }),
      STAGE_Y / 2 - 0.12,
      true
    );
    addInstanced(
      buckets.sand,
      tileGeo,
      new THREE.MeshStandardMaterial({
        color: "#e6c78c",
        bumpMap: getSharedBumpMap("sand"),
        bumpScale: 0.036,
        roughness: 0.92,
        metalness: 0.0
      }),
      -0.12
    );
    addInstanced(
      buckets.deck,
      tileGeo,
      new THREE.MeshStandardMaterial({
        color: "#8c5a32",
        bumpMap: getSharedBumpMap("wood"),
        bumpScale: 0.034,
        roughness: 0.72,
        metalness: 0.04
      }),
      -0.12
    );
    addInstanced(
      buckets.water,
      tileGeo,
      createStylizedWaterMaterial(getVenueWaterOptions(isVenue && venue ? venue.id : null)),
      -0.18
    );
    addInstanced(
      buckets.accent,
      tileGeo,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(accent).multiplyScalar(0.55),
        bumpMap: getSharedBumpMap("tile"),
        bumpScale: 0.024,
        roughness: 0.52,
        metalness: 0.15
      }),
      -0.12
    );

    if (buckets.dancefloor.length > 0) {
      this.danceFloorMat = createLedDancefloorMaterial(
        culture ? culture.danceHex : "#2b2566",
        culture ? culture.stageAccent : accent
      );
      addInstanced(buckets.dancefloor, tileGeo, this.danceFloorMat, -0.12);
    }

    // Solid architectural plinth / skirt under room
    const skirtMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.8, metalness: 0.1 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX + 1.2, 0.38, maxY - minY + 1.2), skirtMat);
    plinth.position.set(cx, -0.43, cz);
    plinth.receiveShadow = true;
    this.roomGroup.add(plinth);

    // ==================== STAGE RIG (ROTATED BY stageFacing) & BESPOKE VENUE ARCHITECTURE ====================
    if (isVenue && stageMinX < Infinity) {
      const scx = (stageMinX + stageMaxX) / 2;
      const scz = (stageMinY + stageMaxY) / 2;
      const screenLabel = culture ? culture.screenSubtitle : (venue?.name ?? "StudioFeed");
      this.buildDjStageRig(
        stageMinX,
        stageMaxX,
        stageMinY,
        stageMaxY,
        screenLabel,
        culture ? culture.stageAccent : accent,
        layout.stageFacing ?? "S",
        Boolean(layout.stageExitSpot),
        layout.queueSpots?.length ?? 0
      );
      this.accentLight1.position.set(scx, STAGE_Y + 3.4, scz);
      this.accentLight2.position.set(scx + 5, STAGE_Y + 3.0, scz + 4.5);
    } else {
      this.accentLight1.position.set(cx, 3.8, cz - 4);
      this.accentLight2.position.set(cx + 5, 3.4, cz + 4);
    }

    if (isVenue && venue) {
      this.roomGroup.add(buildVenueCultureLandmarks(venue.id));
      this.roomGroup.add(buildVenueArchetype(venue.id));
      this.roomGroup.add(buildVenueWorldDecor(venue.id));
    }

    // ==================== CUTAWAY BACK-LEFT & BACK-RIGHT WALLS ====================
    if (!layout.outdoor) {
      const wallH = isVenue ? 3.8 : 2.85;
      const wallT = 0.24;
      const wallTex = this.getCachedTexture(
        "wall",
        isVenue ? "matte" : style.wallPattern,
        culture ? culture.wallHex : style.wallColor
      );
      wallTex.repeat.set(isVenue ? 8 : 3, 1);
      const wallBumpKind =
        venue?.id === "nyc-boroughs" || venue?.id === "london-soho-arches"
          ? "brick"
          : venue?.id === "berlin-underground" || venue?.id === "seoul-hongdae-night"
            ? "concrete"
            : venue?.id === "the-hub"
              ? "terrazzo"
              : "stucco";
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex,
        bumpMap: getSharedBumpMap(wallBumpKind),
        bumpScale: 0.028,
        roughness: 0.78,
        metalness: 0.04
      });
      const trimMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5, metalness: 0.2 });

      const isSubwayStation = isVenue && (venue?.id === "london-soho-arches" || venue?.id === "berlin-underground");
      const backZ = isSubwayStation ? -3.75 : minY - 0.5 - wallT / 2;
      const backW = maxX - minX + 1 + wallT;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(backW, wallH, wallT), wallMat);
      backWall.position.set(cx - wallT / 2, wallH / 2, backZ);
      backWall.receiveShadow = true;
      backWall.userData.isRoomWall = true;
      this.roomGroup.add(backWall);

      const backCap = new THREE.Mesh(new THREE.BoxGeometry(backW + 0.04, 0.09, wallT + 0.05), trimMat);
      backCap.position.set(cx - wallT / 2, wallH + 0.04, backZ);
      backCap.userData.isRoomWall = true;
      this.roomGroup.add(backCap);

      const leftD = maxY - minY + 1;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, leftD), wallMat);
      leftWall.position.set(minX - 0.5 - wallT / 2, wallH / 2, cz);
      leftWall.receiveShadow = true;
      leftWall.userData.isRoomWall = true;
      this.roomGroup.add(leftWall);

      const leftCap = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.05, 0.09, leftD + 0.04), trimMat);
      leftCap.position.set(minX - 0.5 - wallT / 2, wallH + 0.04, cz);
      leftCap.userData.isRoomWall = true;
      this.roomGroup.add(leftCap);

      if (!isVenue) {
        // Private Room: STRICTLY 1 WINDOW PER WALL + Earned Plaques!
        const frameMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.4, metalness: 0.2 });
        const skyMat = new THREE.MeshStandardMaterial({
          color: "#ffffff",
          map: getGlassReflectionTexture("#38bdf8"),
          emissive: new THREE.Color("#1d4ed8"),
          emissiveIntensity: 0.45,
          roughness: 0.18
        });
        const buildWindow = (w: number, h: number) => {
          const wg = new THREE.Group();
          wg.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.08), frameMat));
          wg.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), skyMat));
          wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.105), frameMat));
          wg.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.105), frameMat));
          for (let i = -2; i <= 2; i++) {
            const bh = 0.24 + ((i + 3) % 3) * 0.14;
            const bld = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, bh, 0.095),
              new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 0.25 })
            );
            bld.position.set(i * 0.28, -h / 2 + bh / 2 + 0.04, 0.004);
            wg.add(bld);
          }
          return wg;
        };

        const isPenthouse = opts.scene.type === "private" && opts.scene.shape === "penthouse";
        if (isPenthouse) {
          // Luxury Penthouse Suite: wide panoramic skyline windows on both walls!
          const winBack = buildWindow(Math.max(4.4, (maxX - minX) * 0.52), 1.68);
          winBack.position.set(cx + 0.6, 1.56, minY - 0.5 + 0.02);
          winBack.userData.isRoomWall = true;
          winBack.userData.isWallDecor = true;
          this.roomGroup.add(winBack);

          const winLeft = buildWindow(Math.max(4.0, (maxY - minY) * 0.48), 1.68);
          winLeft.rotation.y = Math.PI / 2;
          winLeft.position.set(minX - 0.5 + 0.02, 1.56, cz + 1.6);
          winLeft.userData.isRoomWall = true;
          winLeft.userData.isWallDecor = true;
          this.roomGroup.add(winLeft);
        } else {
          // Standard Private Room: STRICTLY 1 WINDOW PER WALL
          const winBack = buildWindow(1.8, 1.15);
          winBack.position.set(cx + 0.4, 1.65, minY - 0.5 + 0.02);
          winBack.userData.isRoomWall = true;
          winBack.userData.isWallDecor = true;
          this.roomGroup.add(winBack);

          const winLeft = buildWindow(1.7, 1.15);
          winLeft.rotation.y = Math.PI / 2;
          winLeft.position.set(minX - 0.5 + 0.02, 1.65, cz + 1.4);
          winLeft.userData.isRoomWall = true;
          winLeft.userData.isWallDecor = true;
          this.roomGroup.add(winLeft);
        }

        const plaques: PlaqueMilestone[] = opts.unlockedPlaques ?? [];
        const plaqueList = plaques.slice(0, 6);
        if (plaqueList.length > 0) {
          // Keep every plaque on solid wall: never over the back-wall window (or past the corners).
          // Prefer one neat row inside the widest solid span beside the window; otherwise stack
          // rows (e.g. two rows of 3) inside that span. Works for 10x10, 10x15 and V-shape bounds.
          const plaqueW = 0.52;
          const plaqueH = 0.62;
          const gap = 0.14;
          const winC = cx + 0.4;
          const winHalf = (1.8 + 0.14) / 2 + 0.18;
          const wallA = minX - 0.5 + 0.3;
          const wallB = maxX + 0.5 - 0.3;
          const spans = [
            { a: wallA, b: Math.min(wallB, winC - winHalf) },
            { a: Math.max(wallA, winC + winHalf), b: wallB }
          ].filter((sp) => sp.b - sp.a >= plaqueW);
          spans.sort((p1, p2) => p2.b - p2.a - (p1.b - p1.a));
          const span = spans[0] ?? { a: wallA, b: wallB };
          const spanW = Math.max(plaqueW, span.b - span.a);
          const fitCols = Math.max(1, Math.floor((spanW + gap) / (plaqueW + gap)));
          let cols = Math.min(plaqueList.length, fitCols);
          if (cols < plaqueList.length && fitCols >= 3) cols = 3;
          if (cols < plaqueList.length && fitCols >= 2) cols = Math.min(fitCols, Math.ceil(plaqueList.length / 2));
          const rows = Math.ceil(plaqueList.length / cols);
          const rowGap = 0.16;
          const totalH = rows * plaqueH + (rows - 1) * rowGap;
          const topY = Math.min(wallH - 0.18, 1.58 + totalH / 2);
          plaqueList.forEach((pl, i) => {
            const pg = new THREE.Group();
            pg.add(
              new THREE.Mesh(
                new THREE.BoxGeometry(plaqueW, plaqueH, 0.05),
                new THREE.MeshStandardMaterial({ color: pl.frameColor, roughness: 0.35, metalness: 0.45 })
              )
            );
            const disc = new THREE.Mesh(
              new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20),
              new THREE.MeshStandardMaterial({
                color: pl.primaryColor,
                emissive: new THREE.Color(pl.primaryColor),
                emissiveIntensity: 0.35,
                roughness: 0.2,
                metalness: 0.85
              })
            );
            disc.rotation.x = Math.PI / 2;
            disc.position.y = 0.06;
            pg.add(disc);
            const col = i % cols;
            const row = Math.floor(i / cols);
            const inRow = Math.min(cols, plaqueList.length - row * cols);
            const rowW = inRow * plaqueW + (inRow - 1) * gap;
            const x = (span.a + span.b) / 2 - rowW / 2 + plaqueW / 2 + col * (plaqueW + gap);
            const y = topY - plaqueH / 2 - row * (plaqueH + rowGap);
            pg.position.set(x, y, minY - 0.5 + 0.045);
            pg.userData.isRoomWall = true;
            pg.userData.isWallDecor = true;
            this.roomGroup.add(pg);
          });
        }
      } else {
        // Neon accent horizontal strips along 50x50 indoor walls
        const neonMat = new THREE.MeshStandardMaterial({
          color: accent,
          emissive: new THREE.Color(accent),
          emissiveIntensity: 0.9
        });
        const neonBack = new THREE.Mesh(new THREE.BoxGeometry(backW - 0.4, 0.07, 0.07), neonMat);
        neonBack.position.set(cx, 3.35, minY - 0.48);
        this.roomGroup.add(neonBack);
        const neonLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, leftD - 0.4), neonMat);
        neonLeft.position.set(minX - 0.48, 3.35, cz);
        this.roomGroup.add(neonLeft);
      }
    } else {
      const hasBespokePerimeter =
        venue?.id === "tokyo-shibuya-sky" ||
        venue?.id === "nyc-boroughs" ||
        venue?.id === "mexico-city-roma-plaza" ||
        venue?.id === "ibiza-superclub" ||
        venue?.id === "miami-wynwood";
      if (!hasBespokePerimeter) {
        // Outdoor beach/poolside waist-height railings along back edges
        const railMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.35, metalness: 0.65 });
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX + 1, 0.06, 0.06), railMat);
        topRail.position.set(cx, 0.85, minY - 0.46);
        this.roomGroup.add(topRail);
      }
    }

    // ==================== CLICKABLE 3D EXIT DOOR ====================
    const door = layout.doorTile ?? { x: minX, y: minY + 3 };
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.4, metalness: 0.3 });
    this.doorPanelMat = new THREE.MeshStandardMaterial({
      color: "#334155",
      emissive: new THREE.Color("#22c55e"),
      emissiveIntensity: 0.12,
      roughness: 0.48,
      metalness: 0.25
    });
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.98, 1.12), doorFrameMat);
    doorFrame.position.set(door.x - 0.46, 0.99, door.y);
    doorFrame.userData = { isDoor: true };
    this.doorGroup.add(doorFrame);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.84, 0.94), this.doorPanelMat);
    doorPanel.position.set(door.x - 0.45, 0.92, door.y);
    doorPanel.userData = { isDoor: true };
    this.doorGroup.add(doorPanel);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 10),
      new THREE.MeshStandardMaterial({ color: "#f5c542", roughness: 0.2, metalness: 0.88 })
    );
    knob.position.set(door.x - 0.35, 0.90, door.y + 0.30);
    knob.userData = { isDoor: true };
    this.doorGroup.add(knob);

    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.22, 0.56),
      new THREE.MeshStandardMaterial({
        color: "#22c55e",
        emissive: new THREE.Color("#22c55e"),
        emissiveIntensity: 0.95
      })
    );
    exitSign.position.set(door.x - 0.42, 2.15, door.y);
    exitSign.userData = { isDoor: true };
    this.doorGroup.add(exitSign);

    // Unify venue architecture, stage, walls, landmarks & exit door to Route 2 illustrated cel-shaded style
    const roomMatMap = stylizeGroupToIllustratedCel(this.roomGroup, { mode: "venue" });
    const doorMatMap = stylizeGroupToIllustratedCel(this.doorGroup, { mode: "door" });
    if (this.danceFloorMat && roomMatMap.has(this.danceFloorMat)) {
      this.danceFloorMat = roomMatMap.get(this.danceFloorMat) as THREE.MeshToonMaterial;
    }
    if (this.doorPanelMat && doorMatMap.has(this.doorPanelMat)) {
      this.doorPanelMat = doorMatMap.get(this.doorPanelMat) as THREE.MeshToonMaterial;
    }

    // Back walls (and their trim, windows, plaques and cel outlines) sit behind every
    // piece of room furniture. Wide camera-facing furniture billboards extend past their
    // tile and cross the wall planes, so a depth-writing wall sliced them along a straight
    // vertical line. Walls never write depth; they are still drawn first (opaque) and the
    // floor / furniture in front of them is unaffected.
    for (const group of [this.roomGroup, this.doorGroup]) {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        let wall = false;
        let cur: THREE.Object3D | null = o;
        while (cur) {
          if (cur.userData?.isRoomWall || cur.userData?.isDoor) wall = true;
          cur = cur.parent;
        }
        if (!wall && group === this.roomGroup && o.userData?.isOutline) {
          // outline hulls of walls are children flagged isOutline; handled below by parent walk
        }
        if (!wall) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mm of mats) if (mm) mm.depthWrite = false;
      });
    }
  }


  /**
   * Global billboard ordering (all rooms, all venues, all users).
   *
   * Illustrated furniture and Aura sprites are camera-facing quads. Their quads are
   * parallel, but they are vertical while the camera is pitched, and they extend past
   * their tile, so they intersect the back walls and overlap neighbouring quads in 3D.
   * With depth writes on, that intersection sliced sprites along straight lines (the PC
   * desk lost its left/right edges beside the speakers and back wall), and an occupied
   * back-facing seat was pulled toward the camera so its backrest painted over the
   * seated Aura.
   *
   * Fix: billboards and room walls never write depth, and every furniture sprite and
   * Aura is drawn back-to-front by an explicit renderOrder derived from its isometric
   * footprint depth (front edge of gridX + gridY). A seated Aura always gets its seat's
   * order + a small step, so it renders ON TOP of its seat for every seat type and all
   * 4 rotations, while anything genuinely in front of the seat still draws after it.
   * Opaque 3D geometry in front (venue props, stage) still depth-tests sprites normally.
   */
  private updateSpriteSeatDepth(opts: RenderOptions) {
    // Occupied seats never get pulled in front of their sitter.
    for (const entry of this.furnMap.values()) {
      if (entry.mesh.userData?.illustratedSprite) setSpriteFurnitureDepthBias(entry.mesh, 0);
    }

    type Item = { order: number; set: (o: number) => void; seat?: { x: number; y: number; radius: number } };
    const items: Item[] = [];
    const ORDER_BASE = 100;
    const ORDER_STEP = 10;

    for (const f of opts.furniture) {
      const entry = this.furnMap.get(f.instanceId);
      if (!entry) continue;
      const item = FURN_BY_ID.get(f.itemId);
      const isRug = Boolean(item?.isFloorDecal);
      const tiles = furnitureSpriteWidthTiles(f.itemId);
      const centerOff = getFurnitureCenterOffset(f.itemId, f.rotation);
      const cx = f.x + centerOff.dx;
      const cy = f.y + centerOff.dy;
      const halfLong = Math.max(0, (tiles - 1) / 2);
      const front = cx + cy + halfLong;
      const depth = isRug ? -1000 + cx + cy : front;
      const mesh = entry.mesh;
      const sittable = Boolean(item?.isSittable);
      const cap = item?.seatCapacity ?? (item?.category === "couch" ? 2 : 1);
      items.push({
        order: depth,
        seat: sittable ? { x: cx, y: cy, radius: cap > 1 ? 1.25 : 0.8 } : undefined,
        set: (o) => {
          mesh.traverse((obj) => {
            if (obj.userData?.isFurnitureSprite) obj.renderOrder = o;
            else if ((obj as THREE.Mesh).isMesh && !obj.userData?.isContactShadow && !mesh.userData?.illustratedSprite) {
              // 3D fallback furniture keeps depth testing but joins the same ordering band.
              obj.renderOrder = 0;
            }
          });
        }
      });
    }

    // Venue lounge seats are sculpted 3D meshes: record them so seated Auras can be
    // lifted in front of their own seat without disturbing furniture ordering.
    const venueSeats: { x: number; y: number; mesh: THREE.Group }[] = [];
    for (const prop of opts.layout.props) {
      if (!prop.sittable) continue;
      const entry = this.vpropMap.get(prop.id);
      if (entry) venueSeats.push({ x: prop.x, y: prop.y, mesh: entry.mesh });
    }

    type CharItem = { order: number; rig: AuraRig; seated: boolean; seatRef?: Item; venueSeat?: THREE.Group };
    const chars: CharItem[] = [];
    for (const ch of opts.characters) {
      const rig = this.charMap.get(ch.id);
      if (!rig) continue;
      const sitting = !ch.moving && ch.action === "sit";
      let seatRef: Item | undefined;
      let venueSeat: THREE.Group | undefined;
      if (sitting) {
        let best = Infinity;
        for (const it of items) {
          if (!it.seat) continue;
          const d = Math.hypot(ch.x - it.seat.x, ch.y - it.seat.y);
          if (d < it.seat.radius && d < best) {
            best = d;
            seatRef = it;
          }
        }
        if (!seatRef) {
          let bestV = 0.9;
          for (const vs of venueSeats) {
            const d = Math.hypot(ch.x - vs.x, ch.y - vs.y);
            if (d < bestV) {
              bestV = d;
              venueSeat = vs.mesh;
            }
          }
        }
      }
      chars.push({ order: ch.x + ch.y + 0.05, rig, seated: Boolean(seatRef || venueSeat), seatRef, venueSeat });
    }

    // Rank furniture by depth, then place seated Auras directly after their seat.
    const sorted = [...items].sort((a, b) => a.order - b.order);
    const rank = new Map<Item, number>();
    sorted.forEach((it, i) => rank.set(it, i));

    // Merge characters into the same ranking by depth.
    type Entry = { depth: number; kind: "f" | "c"; f?: Item; c?: CharItem };
    const all: Entry[] = [];
    for (const it of items) all.push({ depth: it.order, kind: "f", f: it });
    for (const c of chars) {
      if (c.seatRef) continue; // placed relative to seat
      all.push({ depth: c.order, kind: "c", c });
    }
    all.sort((a, b) => a.depth - b.depth || (a.kind === "f" ? -1 : 1));
    const orderOf = new Map<Item, number>();
    const charOrder = new Map<CharItem, number>();
    all.forEach((e, i) => {
      const o = ORDER_BASE + i * ORDER_STEP;
      if (e.f) orderOf.set(e.f, o);
      if (e.c) charOrder.set(e.c, o);
    });
    for (const c of chars) {
      if (!c.seatRef) continue;
      const so = orderOf.get(c.seatRef) ?? ORDER_BASE;
      const prev = charOrder.get(c) ;
      void prev;
      // stack multiple sitters on one couch just above the seat
      const bump = (c.seatRef as Item & { bumps?: number });
      bump.bumps = (bump.bumps ?? 0) + 1;
      charOrder.set(c, so + bump.bumps);
    }

    for (const it of items) it.set(orderOf.get(it) ?? ORDER_BASE);

    // Venue seats: restore depth writes, then disable them on occupied seats so the
    // seated Aura billboard (drawn in the transparent pass afterwards) is never
    // depth-rejected by the seat's near-side backrest.
    for (const vs of venueSeats) {
      vs.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mm of mats) if (mm) mm.depthWrite = true;
        }
      });
    }
    for (const c of chars) {
      if (!c.venueSeat) continue;
      c.venueSeat.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mm of mats) if (mm) mm.depthWrite = false;
        }
      });
      // Draw seated venue Auras after other billboards that share their depth band.
      charOrder.set(c, (charOrder.get(c) ?? ORDER_BASE) + 2);
    }

    for (const c of chars) {
      const o = charOrder.get(c) ?? ORDER_BASE;
      c.rig.spriteMesh.renderOrder = o;
      c.rig.root.renderOrder = 0;
      c.rig.spriteMat.depthTest = !c.seated;
      // Seated Auras must also beat any 3D seat geometry that still writes depth.
      c.rig.spriteMesh.userData.seatedOnTop = c.seated;
    }
    void rank;
  }

  private syncFurniture(opts: RenderOptions) {
    // Build a lookup of table surface heights & centers per (x,y) tile so small tabletop props sit dead-center on tables!
    const tableSurfaceAt = new Map<string, { y: number; cx: number; cz: number }>();
    for (const tf of opts.furniture) {
      if (!isTableSurfaceItem(tf.itemId)) continue;
      const h = getTableSurfaceHeight(tf.itemId);
      const tOff = getFurnitureCenterOffset(tf.itemId, tf.rotation);
      const cx = tf.x + tOff.dx;
      const cz = tf.y + tOff.dy;
      for (const tile of getFurnitureFootprintTiles(tf.itemId, tf.x, tf.y, tf.rotation)) {
        tableSurfaceAt.set(tile.x + "," + tile.y, { y: h, cx, cz });
      }
    }

    const activeIds = new Set<string>();
    for (const f of opts.furniture) {
      activeIds.add(f.instanceId);
      const spriteReady = isSpriteFurniture(f.itemId) ? "s" + spriteAssetVersion() : "";
      const dimmed = opts.movingFurnitureId === f.instanceId;
      const stackSurf = isTabletopPropItem(f.itemId) ? tableSurfaceAt.get(f.x + "," + f.y) : undefined;
      const stackY = stackSurf ? stackSurf.y : 0;
      const sig = f.itemId + "|" + f.x + "|" + f.y + "|" + f.rotation + "|" + (f.customColor ?? "") + "|" + spriteReady + (dimmed ? "|dim" : "") + "|sy" + stackY.toFixed(2) + (stackSurf ? "|sc" + stackSurf.cx.toFixed(1) + "," + stackSurf.cz.toFixed(1) : "");
      const existing = this.furnMap.get(f.instanceId);
      if (!existing || existing.sig !== sig) {
        if (existing) {
          this.furnitureGroup.remove(existing.mesh);
          disposeObject3D(existing.mesh);
        }
        const item = FURN_BY_ID.get(f.itemId);
        if (!item) continue;
        const mesh =
          (isSpriteFurniture(f.itemId) ? buildSpriteFurniture(f.itemId, f.rotation, f.customColor) : null) ??
          buildFurnitureMesh(item, { customColor: f.customColor, rotation: f.rotation });
        const cOff = getFurnitureCenterOffset(f.itemId, f.rotation);
        if (stackY > 0.01) {
          mesh.traverse((o) => {
            if (o.userData?.isContactShadow) o.visible = false;
          });
        }
        const px = stackSurf ? stackSurf.cx : f.x + cOff.dx;
        const pz = stackSurf ? stackSurf.cz : f.y + cOff.dy;
        mesh.position.set(px, stackY + (dimmed ? 0.18 : 0), pz);
        mesh.traverse((o) => {
          o.userData.furnitureId = f.instanceId;
        });
        if (dimmed) setGroupOpacity(mesh, 0.42);
        this.furnitureGroup.add(mesh);
        this.furnMap.set(f.instanceId, { sig, mesh });
      }
    }
    for (const [id, entry] of this.furnMap) {
      if (!activeIds.has(id)) {
        this.furnitureGroup.remove(entry.mesh);
        disposeObject3D(entry.mesh);
        this.furnMap.delete(id);
      }
    }
  }

  private syncVenueProps(opts: RenderOptions) {
    const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : opts.scene.accent;
    const activeIds = new Set<string>();
    for (const prop of opts.layout.props) {
      if (prop.kind === "stage" || prop.kind === "desk-pc") continue;
      activeIds.add(prop.id);
      const sig =
        prop.kind + "|" + prop.x + "|" + prop.y + "|" + (prop.facing ?? "") + "|" +
        (prop.level ?? 0) + "|" + (prop.seat ?? "") + "|" + (prop.multiSlot ?? "") + "|" + accent + "|" + (opts.scene.type === "venue" ? opts.scene.venue.id : "");
      const existing = this.vpropMap.get(prop.id);
      if (!existing || existing.sig !== sig) {
        if (existing) {
          this.venuePropsGroup.remove(existing.mesh);
          disposeObject3D(existing.mesh);
        }
        const mesh = buildVenuePropMesh(prop, accent, opts.scene.type === "venue" ? opts.scene.venue.id : null);
        const yElev = prop.level === 1 ? STAGE_Y : 0;
        mesh.position.set(prop.x, yElev, prop.y);
        mesh.traverse((o) => {
          o.userData.venuePropId = prop.id;
        });
        this.venuePropsGroup.add(mesh);
        this.vpropMap.set(prop.id, { sig, mesh });
      }
    }
    for (const [id, entry] of this.vpropMap) {
      if (!activeIds.has(id)) {
        this.venuePropsGroup.remove(entry.mesh);
        disposeObject3D(entry.mesh);
        this.vpropMap.delete(id);
      }
    }
  }

  private syncCharacters(opts: RenderOptions, dt: number) {
    const stageTileSet = new Set(
      opts.layout.tiles.filter((t) => t.kind === "stage").map((t) => t.x + "," + t.y)
    );
    const activeIds = new Set<string>();
    for (const ch of opts.characters) {
      activeIds.add(ch.id);
      const key = avatarConfigKey(ch.avatar, Boolean(ch.isAtStudioPc));
      let rig = this.charMap.get(ch.id);
      if (!rig || rig.configKey !== key) {
        const prevYaw = rig?.currentYaw ?? direction8ToWorldYaw(ch.facing);
        if (rig) {
          this.charactersGroup.remove(rig.root);
          disposeObject3D(rig.root);
        }
        rig = buildAuraRig(ch.avatar, Boolean(ch.isAtStudioPc));
        rig.currentYaw = prevYaw;
        rig.root.traverse((o) => {
          o.userData.characterId = ch.id;
        });
        this.charactersGroup.add(rig.root);
        this.charMap.set(ch.id, rig);
      }
      const onStage = stageTileSet.has(Math.round(ch.x) + "," + Math.round(ch.y));
      rig.root.position.set(ch.x, onStage ? STAGE_Y : 0, ch.y);
      updateAuraRigAnimation(rig, {
        targetYaw: direction8ToWorldYaw(ch.facing),
        moving: ch.moving,
        walkPhase: ch.walkPhase,
        action: ch.action,
        time: opts.time,
        beatPulse: ch.beatPulse ?? opts.audioPulse,
        isAtStudioPc: ch.isAtStudioPc,
        dt
      });
    }
    for (const [id, rig] of this.charMap) {
      if (!activeIds.has(id)) {
        this.charactersGroup.remove(rig.root);
        disposeObject3D(rig.root);
        this.charMap.delete(id);
      }
    }
  }

  private syncFx(opts: RenderOptions) {
    if (this.doorPanelMat) {
      this.doorPanelMat.emissiveIntensity = opts.doorHover ? 0.85 : 0.12;
    }

    if (this.danceFloorMat && "emissiveIntensity" in this.danceFloorMat) {
      this.danceFloorMat.emissiveIntensity = 0.16 + opts.audioPulse * 0.45;
    }

    // Gently bob offshore yachts & coastal sailboats on the ocean!
    this.roomGroup.traverse((obj) => {
      if (obj.userData && obj.userData.bobBoat) {
        const baseY = (obj.userData.baseY as number) ?? -0.22;
        const ph = (obj.userData.phase as number) ?? 0;
        obj.position.y = baseY + Math.sin(opts.time * 1.15 + ph) * 0.08;
        obj.rotation.z = Math.sin(opts.time * 0.85 + ph) * 0.024;
      }
      if (obj.userData && obj.userData.cruise) {
        const c = obj.userData.cruise as { axis: "x" | "z"; min: number; max: number; speed: number; phase: number };
        const span = c.max - c.min;
        if (span > 0.1) {
          const raw = ((opts.time * Math.abs(c.speed) + c.phase * span) % span + span) % span;
          const pos = c.speed >= 0 ? c.min + raw : c.max - raw;
          if (c.axis === "x") obj.position.x = pos;
          else obj.position.z = pos;
        }
      }
      if (obj.userData && obj.userData.takeoffPlane) {
        const tp = obj.userData.takeoffPlane as {
          minX: number; maxX: number; liftX: number; baseY: number; speed: number; phase: number; climbH: number;
        };
        const span = tp.maxX - tp.minX;
        const raw = ((opts.time * tp.speed + tp.phase * span) % span + span) % span;
        const x = tp.minX + raw;
        obj.position.x = x;
        if (x > tp.liftX) {
          const prog = Math.min(1, (x - tp.liftX) / Math.max(1, tp.maxX - tp.liftX));
          const ease = prog * prog;
          obj.position.y = tp.baseY + ease * tp.climbH;
          obj.rotation.z = Math.min(0.24, prog * 0.34);
        } else {
          obj.position.y = tp.baseY;
          obj.rotation.z = 0;
        }
      }
    });

    // Gently sweep overhead volumetric stage light beams!
    for (const beam of this.stageBeams) {
      const idx = (beam.userData.baseX as number) || 0;
      beam.rotation.z = Math.sin(opts.time * 1.6 + idx * 0.9) * 0.28;
      beam.rotation.x = 0.22 + Math.cos(opts.time * 1.2 + idx * 0.7) * 0.12;
    }

    // Animate rear LED video screen visualizer (~15 fps throttle)
    if (this.videoCtx && this.videoTexture && opts.scene.type === "venue") {
      if (opts.time - this.lastVideoUpdate > 0.065) {
        this.lastVideoUpdate = opts.time;
        drawVideoScreenFrame(
          this.videoCtx,
          512,
          256,
          this.videoTitle,
          this.videoAccent,
          opts.time,
          opts.audioPulse
        );
        this.videoTexture.needsUpdate = true;
      }
    }

    const player = opts.characters.find((c) => c.isPlayer);
    if (opts.showProximityCircle && player) {
      this.proximityRing.visible = true;
      this.proximityRing.position.set(player.x, 0.03, player.y);
      const r = opts.proximityRadius ?? 2;
      this.proximityRing.scale.set(r / 2, r / 2, 1);
    } else {
      this.proximityRing.visible = false;
    }

    if (opts.hoverTile && !opts.placementGhost && !opts.venueMoveGhost) {
      this.hoverTileMesh.visible = true;
      this.hoverTileMesh.position.set(opts.hoverTile.x, 0.025, opts.hoverTile.y);
      const pulse = 0.20 + 0.07 * Math.sin(opts.time * 4.2);
      (this.hoverTileMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
    } else {
      this.hoverTileMesh.visible = false;
    }

    if (opts.targetMarker) {
      const age = Math.max(0, opts.time - opts.targetMarker.t);
      const s = 0.65 + Math.min(1, age * 1.4) * 0.55;
      this.targetRing.visible = true;
      this.targetRing.position.set(opts.targetMarker.x, 0.04, opts.targetMarker.y);
      this.targetRing.scale.set(s, s, 1);
      (this.targetRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - age * 0.7);
    } else {
      this.targetRing.visible = false;
    }

    let selPos: { x: number; y: number } | null = null;
    if (opts.selectedFurnitureId) {
      const f = opts.furniture.find((ff) => ff.instanceId === opts.selectedFurnitureId);
      if (f) {
        const cOff = getFurnitureCenterOffset(f.itemId, f.rotation);
        selPos = { x: f.x + cOff.dx, y: f.y + cOff.dy };
      }
    } else if (opts.selectedVenuePropId) {
      const vp = opts.layout.props.find((pp) => pp.id === opts.selectedVenuePropId);
      if (vp) selPos = { x: vp.x, y: vp.y };
    }
    if (selPos) {
      this.selectRing.visible = true;
      this.selectRing.position.set(selPos.x, 0.045, selPos.y);
      const pulse = 1 + Math.sin(opts.time * 5) * 0.07;
      this.selectRing.scale.set(pulse, pulse, 1);
    } else {
      this.selectRing.visible = false;
    }

    if (opts.highlightDesk && opts.layout.deskPcTile) {
      this.deskRing.visible = true;
      this.deskRing.position.set(opts.layout.deskPcTile.x, 0.04, opts.layout.deskPcTile.y);
      const pulse = 1 + Math.sin(opts.time * 4) * 0.08;
      this.deskRing.scale.set(pulse, pulse, 1);
    } else {
      this.deskRing.visible = false;
    }

    if (opts.placementGhost) {
      const g = opts.placementGhost;
      const spriteReady = isSpriteFurniture(g.itemId) ? "s" + spriteAssetVersion() : "";
      const sig = g.itemId + "|" + g.rotation + "|" + (g.customColor ?? "") + "|" + spriteReady;
      if (sig !== this.ghostSig) {
        if (this.ghostMesh) {
          this.fxGroup.remove(this.ghostMesh);
          disposeObject3D(this.ghostMesh);
          this.ghostMesh = null;
        }
        const item = FURN_BY_ID.get(g.itemId);
        if (item) {
          this.ghostMesh =
            (isSpriteFurniture(g.itemId) ? buildSpriteFurniture(g.itemId, g.rotation, g.customColor) : null) ??
            buildFurnitureMesh(item, { customColor: g.customColor, rotation: g.rotation });
          setGroupOpacity(this.ghostMesh, 0.65);
          this.ghostMesh.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = false;
              m.renderOrder = 5000;
            }
          });
          this.fxGroup.add(this.ghostMesh);
        }
        this.ghostSig = sig;
      }
      const gOff = getFurnitureCenterOffset(g.itemId, g.rotation);
      const gTiles = getFurnitureFootprintTiles(g.itemId, g.x, g.y, g.rotation);
      if (this.ghostMesh) {
        let ghostY = 0.02;
        if (isTabletopPropItem(g.itemId)) {
          for (const tf of opts.furniture) {
            if (!isTableSurfaceItem(tf.itemId)) continue;
            const hit = getFurnitureFootprintTiles(tf.itemId, tf.x, tf.y, tf.rotation).some((t) => t.x === g.x && t.y === g.y);
            if (hit) {
              ghostY = getTableSurfaceHeight(tf.itemId) + 0.02;
              break;
            }
          }
        }
        this.ghostMesh.visible = true;
        this.ghostMesh.position.set(g.x + gOff.dx, ghostY, g.y + gOff.dy);
      }
      if (!this.ghostTile) {
        this.ghostTile = makeGhostTile();
        this.fxGroup.add(this.ghostTile);
      }
      if (!this.ghostTile2) {
        this.ghostTile2 = makeGhostTile();
        this.fxGroup.add(this.ghostTile2);
      }
      const paintGhostSq = (sq: THREE.Group, tile: { x: number; y: number } | undefined) => {
        if (!tile) {
          sq.visible = false;
          return;
        }
        sq.visible = true;
        sq.position.set(tile.x, 0.035, tile.y);
        const fill = sq.getObjectByName("ghost-tile-fill") as THREE.Mesh | undefined;
        const line = sq.getObjectByName("ghost-tile-line") as THREE.Line | undefined;
        if (fill) (fill.material as THREE.MeshBasicMaterial).color.set(g.valid ? 0x7da678 : 0xe07a5f);
        if (line) (line.material as THREE.LineBasicMaterial).color.set(g.valid ? 0x4ade80 : 0xef4444);
      };
      paintGhostSq(this.ghostTile, gTiles[0]);
      paintGhostSq(this.ghostTile2, gTiles[1]);
    } else {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      if (this.ghostTile) this.ghostTile.visible = false;
      if (this.ghostTile2) this.ghostTile2.visible = false;
    }
  }

  public render(width: number, height: number, opts: RenderOptions, overlayCtx?: CanvasRenderingContext2D | null) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (Math.abs(width - this.width) > 0.5 || Math.abs(height - this.height) > 0.5) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.renderer.setSize(this.width, this.height, false);
    }

    const pxPerUnit = ISO_UNIT_PX * opts.zoom;
    const halfW = this.width / (2 * pxPerUnit);
    const halfH = this.height / (2 * pxPerUnit);
    const yShift = 12 / pxPerUnit;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH + yShift;
    this.camera.bottom = -halfH + yShift;
    this.camera.updateProjectionMatrix();

    const tx = opts.camera.x;
    const tz = opts.camera.y;
    const horiz = CAM_DIST * COS30 * Math.SQRT1_2;
    this.camera.position.set(tx + horiz, CAM_DIST * SIN30, tz + horiz);
    this.camera.lookAt(tx, 0, tz);

    // Keep shadow frustum smoothly centered around camera so 50x50 venues have sharp shadows everywhere!
    this.keyLight.target.position.set(tx, 0, tz);
    this.keyLight.position.set(tx + 16, 26, tz + 18);

    const style = opts.roomStyle ?? DEFAULT_ROOM_STYLE;
    const sceneId = opts.scene.type === "venue" ? opts.scene.venue.id : "priv:" + (opts.scene.shape ?? "room");
    const plaqueIds = (opts.unlockedPlaques ?? []).map((p) => p.id).join(",");
    const nextSig =
      sceneId + "|" + opts.layout.tiles.length + "|" + style.floorColor + "|" +
      style.floorPattern + "|" + style.wallColor + "|" + style.wallPattern + "|" + plaqueIds;
    if (nextSig !== this.roomSig) {
      this.rebuildRoom(opts);
      this.roomGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) o.renderOrder = -10;
      });
      // Wall seam / edge ink lines are transparent, so they used to render in the
      // transparent pass AFTER the opaque door, windows and plaques and showed through
      // them. Make those wall ink lines opaque (drawn in the opaque pass, before the
      // door / windows / plaques) and draw the door, windows and plaques after the wall
      // faces, so they are solid illustrated objects sitting on the wall.
      const markDecor = (root: THREE.Object3D, decor: boolean) => {
        root.traverse((o) => {
          let isDecor = decor;
          let isWall = false;
          let cur: THREE.Object3D | null = o;
          while (cur && cur !== root.parent) {
            if (cur.userData?.isWallDecor) isDecor = true;
            if (cur.userData?.isRoomWall || cur.userData?.isDoor) isWall = true;
            cur = cur.parent;
          }
          if (!isWall && root !== this.doorGroup) return;
          const line = o as THREE.Line;
          if (!isDecor && (line.isLine || o.userData?.isOutline)) {
            const src = (o as THREE.Mesh).material;
            const mats = (Array.isArray(src) ? src : [src]).map((mm) => (mm ? mm.clone() : mm));
            (o as THREE.Mesh).material = Array.isArray(src) ? (mats as THREE.Material[]) : (mats[0] as THREE.Material);
            for (const mm of mats) {
              if (!mm) continue;
              mm.transparent = false;
              mm.opacity = 1;
              mm.depthWrite = false;
              mm.needsUpdate = true;
            }
            o.renderOrder = -12;
          }
          if (isDecor) o.renderOrder = 2;
        });
      };
      markDecor(this.roomGroup, false);
      markDecor(this.doorGroup, true);
      this.roomSig = nextSig;
    }

    this.syncFurniture(opts);
    this.updateSpriteSeatDepth(opts);
    this.syncVenueProps(opts);
    this.animateLoungeProps(opts.time, opts.audioPulse);
    updateStylizedShaderTime(opts.time, opts.audioPulse);
    this.syncCharacters(opts, dt);
    this.syncFx(opts);

    this.renderer.render(this.scene, this.camera);

    if (overlayCtx) {
      this.renderOverlay(overlayCtx, this.width, this.height, opts);
    }
  }

  private animateLoungeProps(time: number, audioPulse: number) {
    const beat = Math.min(1, Math.max(0, audioPulse));
    const animateTree = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const ud = obj.userData;
        if (ud.lavaBlob) {
          const idx = ud.lavaBlob as number;
          const baseY = (ud.lavaBaseY as number) ?? 0.32;
          obj.position.y = baseY + Math.sin(time * (1.1 + idx * 0.35) + idx * 2.1) * 0.055;
        } else if (ud.animatedArcadeScreen) {
          const mat = mesh.material as THREE.MeshToonMaterial;
          if (mat && mat.emissive) {
            const hue = (time * 0.14) % 1;
            mat.emissive.setHSL(hue, 0.85, 0.56);
            mat.emissiveIntensity = 0.85 + beat * 0.45 + 0.12 * Math.sin(time * 5.0);
          }
        } else if (ud.neonEqBar) {
          const idx = ud.neonEqBar as number;
          const baseY = (ud.neonBaseY as number) ?? 1.2;
          const baseH = (ud.neonBaseH as number) ?? 0.18;
          const sc = 0.55 + 0.65 * Math.abs(Math.sin(time * (3.2 + idx * 0.9) + idx)) + beat * 0.55;
          obj.scale.y = sc;
          obj.position.y = baseY + (baseH * sc) / 2;
        } else if (ud.danceTile) {
          const mat = mesh.material as THREE.MeshToonMaterial;
          if (mat && mat.emissive) {
            const px = obj.parent?.position.x ?? 0;
            const pz = obj.parent?.position.z ?? 0;
            const wave = 0.5 + 0.5 * Math.sin(time * 4.5 + px * 0.7 + pz * 0.7);
            mat.emissiveIntensity = 0.55 + wave * 0.45 + beat * 0.75;
          }
        } else if (ud.danceTileCore) {
          const mat = mesh.material as THREE.MeshToonMaterial;
          if (mat && mat.emissive) {
            mat.emissiveIntensity = 0.75 + beat * 0.95 + 0.25 * Math.sin(time * 6.5);
          }
        }
      });
    };
    animateTree(this.furnitureGroup);
    animateTree(this.venuePropsGroup);
  }

  private projectToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height
    };
  }

  private renderOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
    ctx.clearRect(0, 0, w, h);
    const stageTileSet = new Set(
      opts.layout.tiles.filter((t) => t.kind === "stage").map((t) => t.x + "," + t.y)
    );

    if (opts.scene.type === "venue" && opts.liveTrackTitle && opts.layout.stageSpot) {
      const p = this.projectToScreen(opts.layout.stageSpot.x, STAGE_Y + 2.25, opts.layout.stageSpot.y);
      ctx.save();
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      const label = "LIVE: " + opts.liveTrackTitle;
      const tw = ctx.measureText(label).width + 28;
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = opts.scene.venue.accentColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(p.x - tw / 2, p.y - 13, tw, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, p.x, p.y);
      ctx.restore();
    }

    for (const ch of opts.characters) {
      const onStage = stageTileSet.has(Math.round(ch.x) + "," + Math.round(ch.y));
      const baseY = (onStage ? STAGE_Y : 0) + (ch.action === "sit" ? 1.82 : 1.42);
      const top0 = this.projectToScreen(ch.x, baseY, ch.y);
      // Float the username pill above the tallest hair/hat with breathing room
      const top = { x: top0.x, y: top0.y - 14 };

      ctx.save();
      const name = ch.avatar.displayName || "Aura";
      ctx.font = ch.isPlayer ? "700 11.5px system-ui, -apple-system, sans-serif" : "600 11px system-ui, -apple-system, sans-serif";
      const nw = ctx.measureText(name).width + 14;
      ctx.fillStyle = ch.isPlayer ? "rgba(88, 28, 135, 0.86)" : "rgba(15, 23, 42, 0.80)";
      ctx.strokeStyle = ch.isPlayer ? "rgba(192, 132, 252, 0.88)" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(top.x - nw / 2, top.y - 10, nw, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name, top.x, top.y);

      const qIdx = opts.stageQueueIds?.indexOf(ch.id) ?? -1;
      if (qIdx >= 0) {
        const qLabel = qIdx === 0 ? "#1 NEXT" : "#" + (qIdx + 1);
        ctx.font = "700 10px system-ui, sans-serif";
        const qw = ctx.measureText(qLabel).width + 10;
        ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
        ctx.beginPath();
        ctx.roundRect(top.x - qw / 2, top.y - 28, qw, 16, 8);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.fillText(qLabel, top.x, top.y - 20);
      }

      // Upward-floating stacking rounded white speech bubbles with thick #2A1B12 dark outlines
      const bubbleList =
        ch.bubbles && ch.bubbles.length > 0
          ? ch.bubbles
          : ch.bubble
            ? [{ id: "single", text: ch.bubble, age: 0.4 }]
            : [];
      if (bubbleList.length > 0) {
        ctx.font = "700 12px system-ui, -apple-system, sans-serif";
        const maxW = 228;
        const visible = bubbleList.slice(-3);
        for (let bi = 0; bi < visible.length; bi++) {
          const item = visible[visible.length - 1 - bi];
          const age = Math.max(0, item.age);
          const fade = age > 4.2 ? Math.max(0, 1 - (age - 4.2) / 1.0) : 1;
          if (fade <= 0.02) continue;
          const drift = Math.min(24, age * 4.5);
          const stackOffset = bi * 34;
          const text = item.text.length > 84 ? item.text.slice(0, 81) + "…" : item.text;
          const bw = Math.min(maxW, ctx.measureText(text).width + 24);
          const bh = 28;
          const bx = top.x - bw / 2;
          const by = top.y - 42 - stackOffset - drift;

          ctx.save();
          ctx.globalAlpha = fade;
          // Crisp offset cel drop shadow
          ctx.fillStyle = "rgba(42, 27, 18, 0.28)";
          ctx.beginPath();
          ctx.roundRect(bx + 2, by - bh / 2 + 3, bw, bh, 13);
          ctx.fill();

          // Classic rounded white speech bubble with thick #2A1B12 outline
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#2A1B12";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(bx, by - bh / 2, bw, bh, 13);
          ctx.fill();
          ctx.stroke();

          // Subtle glossy top highlight strip inside bubble
          ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
          ctx.beginPath();
          ctx.roundRect(bx + 6, by - bh / 2 + 2.5, bw - 12, 4, 2);
          ctx.fill();

          // Speech pointer tail on the newest (bottom-most) bubble
          if (bi === 0) {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.moveTo(top.x - 5, by + bh / 2 - 1);
            ctx.lineTo(top.x, by + bh / 2 + 6);
            ctx.lineTo(top.x + 5, by + bh / 2 - 1);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "#2A1B12";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(top.x - 5.5, by + bh / 2);
            ctx.lineTo(top.x, by + bh / 2 + 6.5);
            ctx.lineTo(top.x + 5.5, by + bh / 2);
            ctx.stroke();
          }

          ctx.fillStyle = "#2A1B12";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text, top.x, by, maxW - 18);
          ctx.restore();
        }
      }

      // Cheerful floating music notes when a track plays live on stage!
      if (opts.scene.type === "venue" && opts.liveTrackTitle && (ch.action === "dance" || onStage)) {
        const phase = (opts.time * 0.9 + ch.x * 0.37) % 1;
        const noteY = top.y - 24 - phase * 34;
        const noteX = top.x + Math.sin(opts.time * 3.5 + ch.y) * 14 + 18;
        ctx.save();
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.92;
        ctx.font = "800 15px system-ui, sans-serif";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#2A1B12";
        const glyph = Math.floor(ch.x + ch.y) % 2 === 0 ? "♪" : "♫";
        ctx.strokeText(glyph, noteX, noteY);
        ctx.fillStyle = opts.scene.venue.accentColor;
        ctx.fillText(glyph, noteX, noteY);
        ctx.restore();
      }

      if (ch.emote && ch.emote.age < 2.8) {
        drawFloatingEmote(ctx, top.x, top.y - 16, ch.emote.id, ch.emote.age);
      }

      if (ch.voteBadge && ch.voteBadge.age < 2.0) {
        const rise = ch.voteBadge.age * 18;
        ctx.globalAlpha = Math.max(0, 1 - ch.voteBadge.age / 2.0);
        ctx.font = "800 13px system-ui, sans-serif";
        ctx.fillStyle = ch.voteBadge.kind === "up" ? "#4ade80" : "#f87171";
        ctx.fillText(ch.voteBadge.kind === "up" ? "+1 LIKE" : "-1", top.x, top.y - 30 - rise);
      }

      ctx.restore();
    }
  }

  private alphaCache = new WeakMap<object, { w: number; h: number; data: Uint8ClampedArray }>();

  /** Alpha (0..1) of a texture at uv. Returns 1 when the pixels can't be read. */
  private textureAlphaAt(tex: THREE.Texture | null | undefined, uv: THREE.Vector2 | undefined): number {
    if (!tex || !uv) return 1;
    const img = tex.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!img || !img.width || !img.height) return 1;
    let cached = this.alphaCache.get(img as object);
    if (!cached) {
      try {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const cx = c.getContext("2d", { willReadFrequently: true });
        if (!cx) return 1;
        cx.drawImage(img, 0, 0);
        const d = cx.getImageData(0, 0, c.width, c.height);
        cached = { w: c.width, h: c.height, data: d.data };
        this.alphaCache.set(img as object, cached);
      } catch {
        return 1;
      }
    }
    const u = uv.x - Math.floor(uv.x);
    const v = uv.y - Math.floor(uv.y);
    const px = Math.min(cached.w - 1, Math.max(0, Math.floor(u * cached.w)));
    const py = Math.min(cached.h - 1, Math.max(0, Math.floor((tex.flipY ? 1 - v : v) * cached.h)));
    return cached.data[(py * cached.w + px) * 4 + 3] / 255;
  }

  /**
   * Furniture actually visible under the pointer. Illustrated sprites are camera-facing
   * quads, so the ray only counts a hit where the sprite pixel is opaque; transparent
   * margins and floor contact shadows never swallow a click on open floor.
   */
  public pickFurnitureOpaque(clientX: number, clientY: number): string | null {
    const rect = this.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.furnitureGroup.children, true);
    for (const hit of hits) {
      const mesh = hit.object as THREE.Mesh;
      if (!mesh.isMesh) continue;
      if (mesh.userData.isContactShadow) continue;
      const fid = mesh.userData.furnitureId as string | undefined;
      if (!fid) continue;
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshBasicMaterial | undefined;
      if (!mat || mat.visible === false) continue;
      if (mat.map && mat.transparent) {
        const a = this.textureAlphaAt(mat.map, hit.uv);
        const threshold = mat.alphaTest && mat.alphaTest > 0 ? mat.alphaTest : 0.2;
        if (a < threshold) continue;
      } else if (mat.transparent && mat.opacity < 0.2) {
        continue;
      }
      return fid;
    }
    return null;
  }

  public pickAt(clientX: number, clientY: number): ThreePickResult {
    const rect = this.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    const charHits = this.raycaster.intersectObjects(this.charactersGroup.children, true);
    if (charHits.length > 0) {
      const cid = charHits[0].object.userData.characterId as string | undefined;
      if (cid) return { characterId: cid };
    }

    const doorHits = this.raycaster.intersectObjects(this.doorGroup.children, true);
    if (doorHits.length > 0) {
      return { door: true };
    }

    const furnHits = this.raycaster.intersectObjects(this.furnitureGroup.children, true);
    if (furnHits.length > 0) {
      const fid = furnHits[0].object.userData.furnitureId as string | undefined;
      if (fid) return { furnitureId: fid };
    }

    const vpHits = this.raycaster.intersectObjects(this.venuePropsGroup.children, true);
    if (vpHits.length > 0) {
      const vpid = vpHits[0].object.userData.venuePropId as string | undefined;
      if (vpid) return { venuePropId: vpid };
    }

    const roomHits = this.raycaster.intersectObjects(this.roomGroup.children, true);
    if (roomHits.length > 0 && isRoomWallObject(roomHits[0].object)) {
      return { wall: true };
    }

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(groundPlane, pt)) {
      return { grid: { x: pt.x, y: pt.z } };
    }
    return {};
  }

  public dispose() {
    disposeObject3D(this.scene);
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    if (this.videoTexture) {
      this.videoTexture.dispose();
      this.videoTexture = null;
    }
    this.furnMap.clear();
    this.vpropMap.clear();
    this.charMap.clear();
    this.renderer.dispose();
  }
}
