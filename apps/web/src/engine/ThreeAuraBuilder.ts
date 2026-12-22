import * as THREE from "three";
import {
  AvatarConfig,
  CharacterAction,
  HeadShape,
  Direction8,
  resolveAvatarOutfit
} from "@studiofeed/shared";
import { NEW_SCULPTED_HAIR_STYLES, buildSculptedHairStyle } from "./SculptedHairStyles";
import { createChibiFaceTexture } from "./ChibiFaceTexture";

export interface AuraRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  headphones: THREE.Group;
  currentYaw: number;
  configKey: string;
}

/** Map Direction8 to world-space Y rotation (radians) where local +Z is forward. */
export function direction8ToWorldYaw(d: Direction8): number {
  switch (d) {
    case "S":  return 0;
    case "SE": return Math.PI * 0.25;
    case "E":  return Math.PI * 0.5;
    case "NE": return Math.PI * 0.75;
    case "N":  return Math.PI;
    case "NW": return -Math.PI * 0.75;
    case "W":  return -Math.PI * 0.5;
    case "SW": return -Math.PI * 0.25;
    default:   return 0;
  }
}

/** Map Direction8 for the front-facing Avatar Customizer preview camera (camera on +Z). */
export function direction8ToPreviewYaw(d: Direction8): number {
  switch (d) {
    case "S":  return 0;
    case "SW": return -Math.PI * 0.25;
    case "W":  return -Math.PI * 0.5;
    case "NW": return -Math.PI * 0.75;
    case "N":  return Math.PI;
    case "NE": return Math.PI * 0.75;
    case "E":  return Math.PI * 0.5;
    case "SE": return Math.PI * 0.25;
    default:   return 0;
  }
}

export function avatarConfigKey(a: AvatarConfig, isAtStudioPc = false): string {
  const o = resolveAvatarOutfit(a);
  return [
    a.gender,
    a.skinTone,
    a.bodySize,
    a.faceStyle,
    a.hairStyle,
    a.hairColor,
    a.facialHair ?? "none",
    a.jewelry ?? "none",
    a.glasses ?? "none",
    a.hat ?? "none",
    a.headShape ?? "oval",
    a.eyeColor ?? "#4a2a18",
    o.topStyle,
    o.topColor,
    o.bottomStyle,
    o.bottomColor,
    o.shoeStyle,
    o.shoeColor,
    o.accentColor,
    isAtStudioPc ? "pc" : ""
  ].join("|");
}

let toonGradientTex: THREE.DataTexture | null = null;
/** Smooth multi-tone blended cel-shading ramp (LinearFilter) for lush, dimensional chibi shading. */
function getToonGradientMap(): THREE.DataTexture {
  if (toonGradientTex) return toonGradientTex;
  const steps = 64;
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    // Smooth S-curve from rich warm shadow (148) -> soft mid-tone blend -> luminous lit top (255)
    let v: number;
    if (t < 0.28) {
      const k = t / 0.28;
      v = 148 + k * k * 28; // 148..176 deep soft shadow
    } else if (t < 0.62) {
      const k = (t - 0.28) / 0.34;
      const s = k * k * (3 - 2 * k);
      v = 176 + s * 64; // 176..240 smooth painterly cel transition
    } else {
      const k = (t - 0.62) / 0.38;
      v = 240 + k * 15; // 240..255 soft bright lit highlight
    }
    const b = Math.min(255, Math.max(0, Math.round(v)));
    data[i * 4 + 0] = b;
    data[i * 4 + 1] = b;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  toonGradientTex = tex;
  return tex;
}

let hairShadeTex: THREE.CanvasTexture | null = null;
/** Smooth vertical hair-shading texture: glossy crown halo highlight + soft mid-tone + deeper nape/tip shadow. */
function getHairShadeTexture(): THREE.CanvasTexture | null {
  if (hairShadeTex) return hairShadeTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "#dcd6e6");   // soft top crown
  g.addColorStop(0.18, "#f0ecf5");  // pre-halo lift
  g.addColorStop(0.28, "#ffffff");  // luminous silky crown halo highlight
  g.addColorStop(0.38, "#ece8f2");  // soft roll-off
  g.addColorStop(0.68, "#d4cedc");  // rich mid-tone
  g.addColorStop(1.0, "#a69eb6");   // deeper under-lock & nape shadow
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  // Subtle silky vertical strand sheen variation (very gentle, never noisy!)
  for (let x = 0; x < 64; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? "rgba(255,255,255,0.06)" : "rgba(40,30,50,0.04)";
    ctx.fillRect(x, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  hairShadeTex = tex;
  return tex;
}

let skinShadeTex: THREE.CanvasTexture | null = null;
/** Soft warm skin gradient texture: gentle chin/under-jaw AO + luminous cheeks + warm forehead. */
function getSkinShadeTexture(): THREE.CanvasTexture | null {
  if (skinShadeTex) return skinShadeTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, "#f5ece8");
  g.addColorStop(0.35, "#ffffff");
  g.addColorStop(0.75, "#f7ebe6");
  g.addColorStop(1.0, "#d8bfb8"); // subtle warm chin/under-surface AO
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  skinShadeTex = tex;
  return tex;
}

let fabricShadeTex: THREE.CanvasTexture | null = null;
/** Soft fabric shading texture: gentle upper-shoulder lift + soft bottom-hem / cuff contact AO. */
function getFabricShadeTexture(): THREE.CanvasTexture | null {
  if (fabricShadeTex) return fabricShadeTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, "#ffffff");
  g.addColorStop(0.55, "#ebe8f0");
  g.addColorStop(0.85, "#d2cedb");
  g.addColorStop(1.0, "#b8b3c4"); // soft hem / cuff / sole contact shading
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  fabricShadeTex = tex;
  return tex;
}

function mat(
  color: string | number,
  _roughness = 0.64,
  _metalness = 0.04,
  extra?: Partial<THREE.MeshToonMaterialParameters>
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: getToonGradientMap(),
    ...extra
  });
}

function darken(hex: string, factor = 0.76): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(factor);
}

function lighten(hex: string, mix = 0.22): THREE.Color {
  return new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), mix);
}

function blendColor(hexA: string, hexB: string, t: number): THREE.Color {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
}

function setShadow(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function disposeObject3D(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) geometries.add(m.geometry);
    if (m.material) {
      if (Array.isArray(m.material)) {
        m.material.forEach((mm) => materials.add(mm));
      } else {
        materials.add(m.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

/** Smooth high-segment organic torso profile via LatheGeometry (zero boxy planes). */
function makeSculptedTorsoGeo(
  botR: number,
  waistR: number,
  chestR: number,
  shoulderR: number,
  neckR: number,
  height: number
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(botR * 0.96, 0.012),
    new THREE.Vector2(botR, height * 0.12),
    new THREE.Vector2(waistR, height * 0.34),
    new THREE.Vector2(chestR * 0.97, height * 0.58),
    new THREE.Vector2(chestR, height * 0.76),
    new THREE.Vector2(shoulderR, height * 0.90),
    new THREE.Vector2(shoulderR * 0.76, height * 0.97),
    new THREE.Vector2(neckR, height),
    new THREE.Vector2(0.001, height)
  ];
  return new THREE.LatheGeometry(pts, 20);
}

/** Smooth stylized oval head profile with rounded crown, soft cheeks, and gentle chin contour. */
const HEAD_PROFILE_Y = [-1.04, -0.98, -0.80, -0.50, -0.16, 0.16, 0.48, 0.76, 0.96, 1.05, 1.08];
/** Radius multipliers per profile ring (chin -> crown) for each selectable head shape. */
const HEAD_SHAPE_PROFILES: Record<HeadShape, number[]> = {
  oval:    [0.001, 0.34, 0.62, 0.83, 0.94, 0.98, 0.96, 0.83, 0.56, 0.24, 0.001],
  round:   [0.001, 0.44, 0.74, 0.92, 0.99, 1.00, 0.98, 0.88, 0.62, 0.28, 0.001],
  square:  [0.001, 0.60, 0.82, 0.91, 0.96, 0.98, 0.97, 0.90, 0.66, 0.30, 0.001],
  heart:   [0.001, 0.22, 0.46, 0.72, 0.92, 1.00, 1.00, 0.90, 0.62, 0.27, 0.001],
  diamond: [0.001, 0.24, 0.48, 0.78, 0.99, 1.02, 0.93, 0.76, 0.50, 0.22, 0.001],
  long:    [0.001, 0.34, 0.62, 0.83, 0.94, 0.98, 0.96, 0.83, 0.56, 0.24, 0.001],
  broad:   [0.001, 0.34, 0.62, 0.83, 0.94, 0.98, 0.96, 0.83, 0.56, 0.24, 0.001]
};
const HEAD_SHAPE_SCALE: Record<HeadShape, { x: number; y: number; z: number }> = {
  oval:    { x: 0.95, y: 1.00, z: 0.96 },
  round:   { x: 1.00, y: 0.95, z: 0.98 },
  square:  { x: 0.99, y: 0.98, z: 0.96 },
  heart:   { x: 0.97, y: 1.00, z: 0.96 },
  diamond: { x: 0.96, y: 1.03, z: 0.96 },
  long:    { x: 0.95, y: 1.00, z: 0.96 },
  broad:   { x: 0.95, y: 1.00, z: 0.96 }
};

function makeSculptedHeadGeo(r: number, shape: HeadShape = "oval"): THREE.LatheGeometry {
  const prof = HEAD_SHAPE_PROFILES[shape] ?? HEAD_SHAPE_PROFILES.oval;
  const pts: THREE.Vector2[] = prof.map((rf, i) => new THREE.Vector2(r * rf, r * HEAD_PROFILE_Y[i]));
  return new THREE.LatheGeometry(pts, 24);
}


// ==================== SCULPTED FACE SHAPES (vertex-level 3D deformation) ====================
/**
 * Each face shape is a real vertex deformation of a dense head mesh: per-height width / depth
 * profiles shape the forehead, cheekbones, jaw width and chin taper, a superellipse
 * cross-section exponent squares off jaw corners, and a front-only chin flattening sculpts
 * flat squared chins vs. crisp pointed V-chins. `oval` reproduces the classic head exactly.
 */
interface FaceShapeSpec {
  ys: number[];
  w: number[];
  d: number[];
  n: number[];
  yScale: number;
}
const FACE_YS = [-1.08, -1.02, -0.94, -0.84, -0.72, -0.58, -0.44, -0.30, -0.16, -0.02, 0.12, 0.26, 0.40, 0.54, 0.67, 0.79, 0.89, 0.97, 1.04, 1.09];
const FACE_SHAPE_SPECS: Record<HeadShape, FaceShapeSpec> = {
  // Classic balanced proportions with gently tapered chin (matches the original lathe head).
  oval: {
    ys: [-1.04, -0.98, -0.80, -0.50, -0.16, 0.16, 0.48, 0.76, 0.96, 1.05, 1.08],
    w: [0.001, 0.323, 0.589, 0.7885, 0.893, 0.931, 0.912, 0.7885, 0.532, 0.228, 0.001],
    d: [0.001, 0.3264, 0.5952, 0.7968, 0.9024, 0.9408, 0.9216, 0.7968, 0.5376, 0.2304, 0.001],
    n: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    yScale: 1.0
  },
  // Fuller, softer cheeks, shorter vertical profile, smoothly rounded chin.
  round: {
    ys: FACE_YS,
    w: [0.001, 0.36, 0.60, 0.78, 0.90, 0.985, 1.035, 1.06, 1.065, 1.055, 1.035, 1.005, 0.965, 0.91, 0.835, 0.73, 0.60, 0.45, 0.27, 0.001],
    d: [0.001, 0.36, 0.60, 0.775, 0.895, 0.98, 1.03, 1.055, 1.06, 1.05, 1.03, 1.0, 0.96, 0.905, 0.83, 0.725, 0.60, 0.45, 0.27, 0.001],
    n: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    yScale: 0.93
  },
  // Strong wide angular lower jaw, defined jaw corners, flatter squared-off chin.
  square: {
    ys: [-1.05, -1.035, -0.99, -0.9, -0.78, -0.64, -0.48, -0.32, -0.16, -0.02, 0.12, 0.26, 0.4, 0.54, 0.67, 0.79, 0.89, 0.97, 1.04, 1.09],
    w: [0.001, 0.66, 0.86, 0.95, 0.985, 0.99, 0.975, 0.96, 0.945, 0.935, 0.93, 0.925, 0.915, 0.895, 0.855, 0.78, 0.66, 0.5, 0.29, 0.001],
    d: [0.001, 0.6, 0.8, 0.9, 0.94, 0.955, 0.955, 0.95, 0.945, 0.94, 0.935, 0.93, 0.92, 0.9, 0.86, 0.785, 0.665, 0.5, 0.29, 0.001],
    n: [4.2, 4.6, 4.6, 4.4, 4.0, 3.5, 3.0, 2.6, 2.3, 2.15, 2.05, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    yScale: 1.0
  },
  // Wider forehead / upper cheeks tapering sharply down to a crisp pointed V-chin.
  heart: {
    ys: FACE_YS,
    w: [0.001, 0.05, 0.13, 0.24, 0.37, 0.51, 0.65, 0.78, 0.89, 0.97, 1.02, 1.035, 1.02, 0.985, 0.925, 0.83, 0.69, 0.52, 0.30, 0.001],
    d: [0.001, 0.05, 0.14, 0.26, 0.40, 0.54, 0.67, 0.79, 0.895, 0.965, 1.005, 1.015, 1.0, 0.965, 0.905, 0.815, 0.68, 0.515, 0.30, 0.001],
    n: [1.7, 1.7, 1.75, 1.8, 1.9, 1.95, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    yScale: 1.02
  },
  // Prominent cheekbones widest across the mid-face, narrower forehead, tapered chin.
  diamond: {
    ys: FACE_YS,
    w: [0.001, 0.07, 0.18, 0.32, 0.48, 0.66, 0.84, 1.0, 1.1, 1.13, 1.08, 0.97, 0.85, 0.74, 0.64, 0.55, 0.45, 0.34, 0.2, 0.001],
    d: [0.001, 0.07, 0.19, 0.34, 0.5, 0.67, 0.84, 0.98, 1.06, 1.08, 1.04, 0.95, 0.85, 0.745, 0.65, 0.56, 0.46, 0.345, 0.2, 0.001],
    n: [1.85, 1.85, 1.9, 1.95, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    yScale: 1.05
  },
  // Taller, leaner face with elongated cheeks and a defined angular chin.
  long: {
    ys: FACE_YS,
    w: [0.001, 0.27, 0.45, 0.56, 0.63, 0.68, 0.715, 0.74, 0.755, 0.765, 0.77, 0.77, 0.765, 0.75, 0.72, 0.665, 0.575, 0.44, 0.25, 0.001],
    d: [0.001, 0.28, 0.46, 0.58, 0.66, 0.715, 0.75, 0.775, 0.79, 0.80, 0.805, 0.805, 0.80, 0.785, 0.75, 0.695, 0.60, 0.455, 0.26, 0.001],
    n: [3.0, 3.4, 3.4, 3.2, 2.9, 2.6, 2.4, 2.25, 2.15, 2.1, 2.05, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    yScale: 1.17
  },
  // Fuller brow, broader mid/lower jaw, strong chiseled chin.
  broad: {
    ys: [-1.05, -1.035, -0.99, -0.9, -0.78, -0.64, -0.48, -0.32, -0.16, -0.02, 0.12, 0.26, 0.4, 0.54, 0.67, 0.79, 0.89, 0.97, 1.04, 1.09],
    w: [0.001, 0.7, 0.92, 1.03, 1.09, 1.12, 1.125, 1.115, 1.1, 1.085, 1.075, 1.07, 1.07, 1.06, 1.025, 0.945, 0.8, 0.6, 0.35, 0.001],
    d: [0.001, 0.62, 0.84, 0.95, 1.01, 1.05, 1.06, 1.065, 1.06, 1.05, 1.045, 1.04, 1.04, 1.03, 0.995, 0.915, 0.78, 0.585, 0.34, 0.001],
    n: [4.0, 4.4, 4.4, 4.2, 3.8, 3.3, 2.9, 2.6, 2.35, 2.2, 2.1, 2.05, 2.05, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    yScale: 1.0
  }
};

function faceShapeSpec(shape: HeadShape): FaceShapeSpec {
  return FACE_SHAPE_SPECS[shape] ?? FACE_SHAPE_SPECS.oval;
}

/** Monotone cubic (Fritsch-Carlson) interpolation through the profile knots. */
function interpProfile(ys: number[], vs: number[], y: number): number {
  const n = ys.length;
  if (y <= ys[0]) return vs[0];
  if (y >= ys[n - 1]) return vs[n - 1];
  const h: number[] = [], d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(ys[i + 1] - ys[i]);
    d.push((vs[i + 1] - vs[i]) / (ys[i + 1] - ys[i]));
  }
  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  let i = 0;
  while (i < n - 2 && y > ys[i + 1]) i++;
  const t = (y - ys[i]) / h[i];
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * vs[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * vs[i + 1] + (t3 - t2) * h[i] * m[i + 1];
}

const faceEvalCache = new Map<HeadShape, (x: number, y: number, z: number) => number>();
/**
 * Implicit field of a face shape in head-local units of headR (skull-local, before head scale).
 * Returns < 1 inside, 1 on the surface, > 1 outside.
 */
function faceField(shape: HeadShape): (x: number, y: number, z: number) => number {
  const cached = faceEvalCache.get(shape);
  if (cached) return cached;
  const sp = faceShapeSpec(shape);
  const f = (x: number, y: number, z: number) => {
    const yy = y / sp.yScale;
    if (yy <= sp.ys[0] || yy >= sp.ys[sp.ys.length - 1]) return 1e3;
    const a = Math.max(1e-4, interpProfile(sp.ys, sp.w, yy));
    const b = Math.max(1e-4, interpProfile(sp.ys, sp.d, yy));
    const nn = Math.max(1.2, interpProfile(sp.ys, sp.n, yy));
    return Math.pow(Math.abs(x) / a, nn) + Math.pow(Math.abs(z) / b, nn);
  };
  faceEvalCache.set(shape, f);
  return f;
}

function makeFaceShapedHeadGeo(r: number, shape: HeadShape): THREE.BufferGeometry {
  const sp = faceShapeSpec(shape);
  const rings = 40;
  const segs = 32;
  const y0 = sp.ys[0], y1 = sp.ys[sp.ys.length - 1];
  const positions: number[] = [];
  const idx: number[] = [];
  const ringPts: { x: number; y: number; z: number }[][] = [];
  for (let j = 0; j <= rings; j++) {
    // cosine spacing concentrates rings near the chin and crown for clean contours
    const t = j / rings;
    const yy = (y0 + y1) / 2 - ((y1 - y0) / 2) * Math.cos(Math.PI * t);
    const a = Math.max(0, interpProfile(sp.ys, sp.w, yy));
    const b = Math.max(0, interpProfile(sp.ys, sp.d, yy));
    const nn = Math.max(1.2, interpProfile(sp.ys, sp.n, yy));
    const pts: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2; // th = 0 -> front (+z)
      const c = Math.cos(th), sn = Math.sin(th);
      const e = Math.pow(Math.pow(Math.abs(sn), nn) + Math.pow(Math.abs(c), nn), -1 / nn);
      pts.push({ x: r * a * e * sn, y: r * yy * sp.yScale, z: r * b * e * c });
    }
    ringPts.push(pts);
  }
  for (const pts of ringPts) for (const p of pts) positions.push(p.x, p.y, p.z);
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const i2 = (i + 1) % segs;
      const a0 = j * segs + i, a1 = j * segs + i2, b0 = (j + 1) * segs + i, b1 = (j + 1) * segs + i2;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const _fitDir = new THREE.Vector3();
/** Radial distance from the head centre to a face shape's surface along `dir`. */
function faceSurfaceRadius(shape: HeadShape, dir: THREE.Vector3): number {
  const f = faceField(shape);
  let lo = 0, hi = 2.2;
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    if (f(dir.x * mid, dir.y * mid, dir.z * mid) < 1) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Fits every attachment on the head (eyes, brows, nose, mouth, ears, earrings, glasses,
 * facial hair, all hairstyles and hats) to the chosen face shape: each vertex keeps its
 * signed clearance from the classic oval skull and is moved onto the new sculpted surface.
 */
function fitHeadAttachmentsToFaceShape(head: THREE.Group, skull: THREE.Mesh, shape: HeadShape, headR: number) {
  if (shape === "oval" || !FACE_SHAPE_SPECS[shape]) return;
  head.updateMatrixWorld(true);
  const headInv = new THREE.Matrix4().copy(head.matrixWorld).invert();
  const toHead = new THREE.Matrix4();
  const toMesh = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  head.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh === skull) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    toHead.multiplyMatrices(headInv, mesh.matrixWorld);
    toMesh.copy(toHead).invert();
    nm.getNormalMatrix(toHead);
    const nor = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toHead);
      const len = v.length();
      if (len < 1e-6) continue;
      _fitDir.copy(v).divideScalar(len);
      const rOval = faceSurfaceRadius("oval", _fitDir) * headR;
      const rRaw = faceSurfaceRadius(shape, _fitDir) * headR;
      const rNew = rOval + (rRaw - rOval) * 0.45;
      const clearance = len - rOval;
      const newLen = Math.max(0.0005, rNew + clearance);
      v.copy(_fitDir).multiplyScalar(newLen).applyMatrix4(toMesh);
      pos.setXYZ(i, v.x, v.y, v.z);
      if (nor) {
        // approximate normal transport by inverse radial scaling
        n.fromBufferAttribute(nor, i).applyNormalMatrix(nm);
        const s = rOval / Math.max(1e-4, rNew);
        const radial = n.dot(_fitDir);
        n.addScaledVector(_fitDir, radial * (s - 1));
        n.normalize();
        // back to mesh space
        n.transformDirection(toMesh);
        nor.setXYZ(i, n.x, n.y, n.z);
      }
    }
    pos.needsUpdate = true;
    if (nor) nor.needsUpdate = true;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  });
}

let hairStrandTexture: THREE.CanvasTexture | null = null;
/** Procedural fine directional hair-strand texture (grayscale streaks multiplied by the hair color). */
function getHairStrandTexture(): THREE.CanvasTexture | null {
  if (hairStrandTexture) return hairStrandTexture;
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#d9d9d9";
  ctx.fillRect(0, 0, size, size);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 30 + rnd() * 90;
    const light = rnd() > 0.5;
    const v = light ? 235 + Math.floor(rnd() * 20) : 120 + Math.floor(rnd() * 60);
    ctx.strokeStyle = "rgba(" + v + "," + v + "," + v + "," + (0.35 + rnd() * 0.45) + ")";
    ctx.lineWidth = 0.6 + rnd() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 10, y + len * 0.5, x + (rnd() - 0.5) * 16, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  hairStrandTexture = tex;
  return tex;
}

/**
 * 64-bit N64/Dreamcast-era sculpted finish: clothing, hair, hats, shoes, hands and accessories
 * get crisp flat-shaded polygon planes so light catches clean chiseled facets, while the
 * expressive facial features (eyes, lips, blush) stay smooth and legible. No outlines.
 */
const CHIBI_OUTLINE_COLOR = 0x3a2822;
/**
 * Adds crisp anime-chibi dark-brown (#2b1e1a) inverted-hull outlines (THREE.BackSide)
 * extruded smoothly along averaged vertex normals so every body part, hair lock, and
 * clothing piece has uniform clean comic linework with zero seam cracking.
 */
function applyChibiOutlines(root: THREE.Object3D, skipMeshes: Set<THREE.Object3D>, worldThickness = 0.0145) {
  root.updateMatrixWorld(true);
  const outlineMat = new THREE.MeshBasicMaterial({
    color: CHIBI_OUTLINE_COLOR,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2
  });

  const targets: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || skipMeshes.has(mesh)) return;
    if (mesh.userData?.noOutline) return;
    if (mesh.geometry instanceof THREE.TorusGeometry) return;
    const m = mesh.material as THREE.Material | THREE.Material[];
    if (!Array.isArray(m) && (m as THREE.MeshBasicMaterial).transparent) return;
    targets.push(mesh);
  });

  const wScale = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (const mesh of targets) {
    const srcGeo = mesh.geometry as THREE.BufferGeometry;
    const srcPos = srcGeo.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!srcPos || srcPos.count < 3) continue;

    mesh.getWorldScale(wScale);
    const avgScale = Math.max(0.25, (Math.abs(wScale.x) + Math.abs(wScale.y) + Math.abs(wScale.z)) / 3);
    const thick = mesh.userData?.thinOutline ? worldThickness * 0.55 : worldThickness;
    const localThick = thick / avgScale;

    const geo = srcGeo.clone();
    geo.computeVertexNormals();
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const nor = geo.getAttribute("normal") as THREE.BufferAttribute;

    // Average normals across shared positions (prevents UV seam splits on spheres/lathes!)
    const sums = new Map<string, [number, number, number]>();
    for (let i = 0; i < pos.count; i++) {
      const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
      const cur = sums.get(k);
      if (cur) {
        cur[0] += nor.getX(i);
        cur[1] += nor.getY(i);
        cur[2] += nor.getZ(i);
      } else {
        sums.set(k, [nor.getX(i), nor.getY(i), nor.getZ(i)]);
      }
    }

    for (let i = 0; i < pos.count; i++) {
      const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
      const s = sums.get(k)!;
      n.set(s[0], s[1], s[2]);
      if (n.lengthSq() > 1e-8) n.normalize();
      else n.set(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize();
      v.fromBufferAttribute(pos, i).addScaledVector(n, localThick);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;

    const outline = new THREE.Mesh(geo, outlineMat);
    outline.name = "chibi-outline";
    outline.castShadow = false;
    outline.receiveShadow = false;
    mesh.add(outline);
  }
}

/** Smooth contoured trouser / leg tube with natural thigh-to-hem taper. */
function makeLegTubeGeo(topR: number, midR: number, botR: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -height),
    new THREE.Vector2(botR, -height + 0.01),
    new THREE.Vector2(botR * 1.03, -height * 0.82),
    new THREE.Vector2(midR, -height * 0.48),
    new THREE.Vector2(topR, -height * 0.14),
    new THREE.Vector2(topR * 0.92, 0),
    new THREE.Vector2(0.001, 0)
  ];
  return new THREE.LatheGeometry(pts, 16);
}

/** Build a smooth, expressive, 64-bit PBR 3D Aura rig with charming natural isometric proportions. */
export function buildAuraRig(avatar: AvatarConfig, isAtStudioPc = false): AuraRig {
  const outfit = resolveAvatarOutfit(avatar);
  const root = new THREE.Group();
  root.name = "aura-root";

  const isFemale = avatar.gender === "female";

  const baseSize =
    avatar.bodySize === "slim"
      ? { w: 0.89, d: 0.89, hip: 0.90, shoulder: 0.90, waist: 0.82 }
      : avatar.bodySize === "broad"
      ? { w: 1.15, d: 1.08, hip: 1.06, shoulder: 1.18, waist: 1.08 }
      : avatar.bodySize === "curvy"
      ? { w: 0.98, d: 1.04, hip: 1.16, shoulder: 0.93, waist: 0.82 }
      : { w: 1.0, d: 1.0, hip: 1.0, shoulder: 1.0, waist: 0.93 };

  const sizeMul = {
    w: baseSize.w * (isFemale ? 0.94 : 1.03),
    d: baseSize.d * (isFemale ? 0.98 : 1.02),
    hip: baseSize.hip * (isFemale ? 1.05 : 0.98),
    shoulder: baseSize.shoulder * (isFemale ? 0.92 : 1.04),
    waist: baseSize.waist * (isFemale ? 0.86 : 1.0)
  };

  const skinHex = avatar.skinTone || "#d89b6a";
  const sTex = getSkinShadeTexture();
  const hTex = getHairShadeTexture();
  const fTex = getFabricShadeTexture();
  const skinMat = mat(skinHex, 0.50, 0.0, sTex ? { map: sTex } : undefined);
  const skinShadowMat = mat(darken(skinHex, 0.86).getStyle(), 0.50, 0.02);
  const cheekMat = mat(blendColor(skinHex, "#e06d6d", 0.24).getStyle(), 0.55, 0.01, {
    transparent: true,
    opacity: 0.36
  });
  const lipColor = blendColor(skinHex, isFemale ? "#b54858" : "#8f4a48", isFemale ? 0.48 : 0.36);
  const lipMat = mat(lipColor.getStyle(), 0.36, 0.04);

  const hairColor = avatar.hairColor || "#1f1a17";
  const hairMat = mat(hairColor, 0.30, 0.0, hTex ? { map: hTex } : undefined);
  const hairHighlightMat = mat(lighten(hairColor, 0.08).getStyle(), 0.24, 0.0, hTex ? { map: hTex } : undefined);
  const hairLowlightMat = mat(darken(hairColor, 0.84).getStyle(), 0.36, 0.0, hTex ? { map: hTex } : undefined);
  const topMat = mat(outfit.topColor, 0.80, 0.02, fTex ? { map: fTex } : undefined);
  const topDarkMat = mat(darken(outfit.topColor, 0.76).getStyle(), 0.72, 0.04);
  const topLightMat = mat(lighten(outfit.topColor, 0.16).getStyle(), 0.64, 0.04);
  const topAccentMat = mat(outfit.accentColor || lighten(outfit.topColor, 0.28).getStyle(), 0.54, 0.10);
  const bottomMat = mat(outfit.bottomColor, 0.84, 0.02, fTex ? { map: fTex } : undefined);
  const bottomDarkMat = mat(darken(outfit.bottomColor, 0.78).getStyle(), 0.78, 0.03);
  const shoeMat = mat(outfit.shoeColor, 0.36, 0.10, fTex ? { map: fTex } : undefined);
  const shoeDarkMat = mat(darken(outfit.shoeColor, 0.72).getStyle(), 0.46, 0.08);
  const soleMat = mat("#f4f6f8", 0.42, 0.03);
  const darkSoleMat = mat("#1f2937", 0.58, 0.05);

  const hips = new THREE.Group();
  hips.position.y = 0.36;
  root.add(hips);

  // Smooth rounded pelvis / hips
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(0.148 * sizeMul.hip, 16, 12),
    bottomMat
  );
  pelvis.scale.set(1.06, 0.68, 0.80);
  pelvis.position.y = 0.02;
  hips.add(pelvis);

  // Clean curved waistband / belt
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.152 * sizeMul.hip, 0.018, 8, 24),
    bottomDarkMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.80, 1);
  belt.position.y = 0.056;
  hips.add(belt);

  // ==================== SCULPTED ORGANIC TORSO ====================
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  hips.add(torso);

  const isCropped = outfit.topStyle === "cropped";
  const isTank = outfit.topStyle === "tank";
  const isOvershirt = outfit.topStyle === "overshirt";
  const isButtondown = outfit.topStyle === "buttondown";
  const isLinen = outfit.topStyle === "linen";
  const isHoodie = outfit.topStyle === "hoodie";
  const isJacket =
    outfit.topStyle === "bomber" ||
    outfit.topStyle === "moto" ||
    outfit.topStyle === "blazer" ||
    outfit.topStyle === "tech";
  const isSweater = outfit.topStyle === "sweater";
  const isTee = outfit.topStyle === "tee";

  const torsoH = isCropped ? 0.23 : 0.32;
  const torsoBaseY = isCropped ? 0.08 : 0.0;

  if (isCropped) {
    const midriff = new THREE.Mesh(
      makeSculptedTorsoGeo(
        0.146 * sizeMul.hip,
        0.130 * sizeMul.waist,
        0.138 * sizeMul.w,
        0.136 * sizeMul.w,
        0.130 * sizeMul.w,
        0.135
      ),
      skinMat
    );
    midriff.scale.set(1.04, 1, 0.78);
    // Sink the faceted lathe bottom inside the pelvis so no triangular hem pokes through the waistband
    midriff.position.y = -0.07;
    midriff.scale.y = 1.5;
    torso.add(midriff);
  }

  // Fuller, naturally contoured torso
  const fullerTop = isHoodie || isOvershirt || isJacket || isSweater;
  const chestGeo = makeSculptedTorsoGeo(
    (fullerTop ? 0.174 : 0.164) * sizeMul.w,
    (fullerTop ? 0.160 : 0.148) * sizeMul.waist,
    (fullerTop ? 0.162 : 0.152) * sizeMul.w,
    0.148 * sizeMul.shoulder,
    0.068,
    torsoH
  );
  // Open Layered Shirt: the outer colored overshirt IS the torso shell (back, sides, shoulders),
  // so the white undershirt can never poke through from the back or sides.
  const chest = new THREE.Mesh(chestGeo, topMat);
  chest.scale.set(isOvershirt ? 1.10 : 1.06, 1, isOvershirt ? 0.82 : 0.78);
  chest.position.y = torsoBaseY;
  torso.add(chest);

  if (isOvershirt) {
    // White undershirt strictly limited to the open front center strip, sitting just proud of the outer shell.
    const underMat = mat("#f3f4f6", 0.70, 0.02);
    const strip = new THREE.Mesh(new THREE.CapsuleGeometry(0.050 * sizeMul.w, torsoH * 0.66, 4, 8), underMat);
    strip.scale.set(1.0, 1.0, 0.30);
    strip.position.set(0, torsoBaseY + torsoH * 0.50, 0.140 * sizeMul.d + 0.012);
    torso.add(strip);
    // Small white V at the collar where the undershirt shows
    const underV = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.10, 8), underMat);
    underV.rotation.x = Math.PI;
    underV.scale.set(1.0, 1.0, 0.32);
    underV.position.set(0, torsoBaseY + torsoH * 0.86, 0.128 * sizeMul.d + 0.012);
    torso.add(underV);
  }

  // Seamless contoured chest is sculpted directly into the LatheGeometry torso

  // Crewneck ribbed collar & hem on tee / sweater
  if (isTee || isSweater) {
    const crewCollar = new THREE.Mesh(new THREE.TorusGeometry(0.080, 0.015, 6, 10), topDarkMat);
    crewCollar.rotation.x = Math.PI * 0.48;
    crewCollar.position.set(0, torsoBaseY + torsoH * 0.965, 0.008);
    torso.add(crewCollar);

    const bottomHem = new THREE.Mesh(
      new THREE.TorusGeometry((fullerTop ? 0.168 : 0.154) * sizeMul.w, 0.019, 6, 10),
      topDarkMat
    );
    bottomHem.rotation.x = Math.PI / 2;
    bottomHem.scale.set(1.06, 0.78, 1);
    bottomHem.position.y = torsoBaseY + 0.016;
    torso.add(bottomHem);
  }

  // Tank exposed shoulders + smooth curved straps
  if (isTank) {
    const skinCollar = new THREE.Mesh(
      new THREE.SphereGeometry(0.172 * sizeMul.shoulder, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
      skinMat
    );
    skinCollar.scale.set(1.06, 0.48, 0.76);
    skinCollar.position.y = torsoBaseY + torsoH * 0.74;
    torso.add(skinCollar);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.CapsuleGeometry(0.023, 0.095, 8, 12), topMat);
      strap.position.set(s * 0.112 * sizeMul.shoulder, torsoBaseY + torsoH * 0.88, 0.01);
      strap.rotation.x = 0.24;
      torso.add(strap);
    }
  }

  // Open layered overshirt / jacket contoured side wraps + lapels + zipper
  if (isOvershirt || isJacket) {
    const panelMat = isOvershirt ? topMat : topDarkMat;
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.CapsuleGeometry((isOvershirt ? 0.066 : 0.072) * sizeMul.w, torsoH * 0.72, 4, 8),
        panelMat
      );
      panel.scale.set(0.86, 1, 0.96);
      // Overshirt front lapel panels sit clearly outside the shell leaving the center strip open
      panel.position.set(
        s * (isOvershirt ? 0.088 : 0.108) * sizeMul.w,
        torsoBaseY + torsoH * 0.48,
        isOvershirt ? 0.150 * sizeMul.d : 0.058
      );
      torso.add(panel);

      // Sculpted lapel fold
      const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.11, 3, 6), isOvershirt ? topDarkMat : topLightMat);
      lapel.position.set(s * 0.068 * sizeMul.w, torsoBaseY + torsoH * 0.82, 0.125 * sizeMul.d);
      lapel.rotation.z = s * -0.28;
      torso.add(lapel);
    }
    if (isJacket) {
      const zip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.009, torsoH * 0.78, 6, 10),
        mat("#cbd5e1", 0.22, 0.82)
      );
      zip.position.set(0, torsoBaseY + torsoH * 0.47, 0.142 * sizeMul.d);
      torso.add(zip);
    }
  }

  // Collared blouse / button-down / linen shirt with sculpted lapels & button placket (like Ref #1!)
  if (isButtondown || isLinen) {
    // Subtle V-neck skin triangle
    const vNeck = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.095, 16), skinMat);
    vNeck.rotation.x = Math.PI;
    vNeck.position.set(0, torsoBaseY + torsoH * 0.88, 0.112 * sizeMul.d);
    vNeck.scale.set(1.0, 1.0, 0.45);
    torso.add(vNeck);

    // Rolled shirt collar + folded lapels
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.019, 6, 10), topLightMat);
    collar.rotation.x = Math.PI * 0.44;
    collar.position.set(0, torsoBaseY + torsoH * 0.96, 0.005);
    torso.add(collar);

    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.075, 6, 10), topLightMat);
      lapel.position.set(s * 0.054, torsoBaseY + torsoH * 0.88, 0.118 * sizeMul.d);
      lapel.rotation.z = s * -0.45;
      lapel.rotation.x = -0.18;
      torso.add(lapel);
    }

    // Center placket seam + buttons
    const placket = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, torsoH * 0.68, 6, 10), topDarkMat);
    placket.scale.set(1.0, 1.0, 0.45);
    placket.position.set(0, torsoBaseY + torsoH * 0.42, 0.136 * sizeMul.d);
    torso.add(placket);

    const btnMat = mat("#f8fafc", 0.35, 0.15);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), btnMat);
      b.position.set(0, torsoBaseY + 0.09 + i * 0.072, 0.142 * sizeMul.d);
      torso.add(b);
    }
  }

  // Hoodie: plush 3D rolled hood behind neck + rounded front kangaroo pouch + drawstrings
  if (isHoodie) {
    const hoodBack = new THREE.Mesh(
      new THREE.TorusGeometry(0.124, 0.052, 6, 10, Math.PI * 1.28),
      topDarkMat
    );
    hoodBack.position.set(0, torsoBaseY + torsoH * 0.95, -0.048);
    hoodBack.rotation.x = Math.PI * 0.42;
    hoodBack.rotation.z = -Math.PI * 0.14;
    torso.add(hoodBack);

    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.125 * sizeMul.w, 4, 8), topDarkMat);
    pocket.rotation.z = Math.PI / 2;
    pocket.scale.set(1, 1, 0.45);
    pocket.position.set(0, torsoBaseY + 0.13, 0.130 * sizeMul.d);
    torso.add(pocket);

    const stringMat = mat("#f8fafc", 0.62);
    for (const s of [-1, 1]) {
      const str = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.115, 6, 8), stringMat);
      str.position.set(s * 0.038, torsoBaseY + 0.30, 0.142 * sizeMul.d);
      torso.add(str);
    }
  }

  // Smooth tapered neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.08, 14), skinShadowMat);
  neck.position.y = 0.335;
  torso.add(neck);

  // Necklaces / Chains — natural 3D catenary drape from the back/sides of the neck down onto the chest
  const jewelry = avatar.jewelry ?? "none";
  {
    const chestFrontZ = (y: number) => {
      const h = Math.max(0, Math.min(1, y / 0.42));
      const rr = h < 0.58 ? 0.15 + (h / 0.58) * 0.034 : 0.184 - ((h - 0.58) / 0.42) * 0.03;
      return rr * sizeMul.w * 0.80 * sizeMul.d + 0.03;
    };
    const drapePoints = (neckY: number, dropY: number, halfW: number, backZ: number) => {
      const pts: THREE.Vector3[] = [];
      const N = 40;
      const surf = (x: number, y: number, zDirX: number, zDirZ: number) => {
        // ellipsoid torso surface radius in direction (zDirX, zDirZ)
        const h = Math.max(0, Math.min(1, y / 0.42));
        const rr = h < 0.58 ? 0.15 + (h / 0.58) * 0.034 : 0.184 - ((h - 0.58) / 0.42) * 0.03;
        const rx = rr * sizeMul.w * 1.10 + 0.012;
        const rz = rr * sizeMul.w * 0.80 * sizeMul.d + 0.014;
        const k = 1 / Math.sqrt((zDirX * zDirX) / (rx * rx) + (zDirZ * zDirZ) / (rz * rz));
        return k;
      };
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2; // 0 = back of neck
        const frontness = (1 - Math.cos(a)) / 2;
        const y = neckY - (neckY - dropY) * Math.pow(frontness, 0.85);
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        const neckR = 0.074;
        const onNeck = Math.max(0, 1 - frontness * 2.2);
        const kSurf = surf(0, y, dx, dz);
        const k = Math.max(kSurf, neckR * 1.05) * (1 - onNeck) + neckR * 1.08 * onNeck;
        const x = dx * Math.max(halfW, k * 0.98);
        const z = dz * k;
        pts.push(new THREE.Vector3(x, y, z));
      }
      return pts;
    };
    const addTube = (pts: THREE.Vector3[], radius: number, material: THREE.Material) => {
      const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 72, radius, 8, true), material);
    };
    const addPendant = (x: number, y: number, z: number, material: THREE.Material, r = 0.02) => {
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.003, 6, 12), material);
      bail.position.set(x, y + r * 0.9, z);
      torso.add(bail);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.007, 20), material);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(x, y, z + 0.002);
      torso.add(disc);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(r * 0.42, 10, 8), mat("#fef3c7", 0.2, 0.4));
      gem.scale.z = 0.5;
      gem.position.set(x, y, z + 0.007);
      torso.add(gem);
    };

    if (jewelry === "gold-chain" || jewelry === "silver-chain" || jewelry === "chain-watch") {
      const chainColor = jewelry === "silver-chain" ? "#e2e8f0" : "#f5c542";
      const chainMat = mat(chainColor, 0.18, 0.88);
      torso.add(addTube(drapePoints(0.455, 0.30, 0.078, 0.072), 0.0105, chainMat));
      addPendant(0, 0.276, chestFrontZ(0.292) + 0.004, chainMat, 0.021);
    } else if (jewelry === "layered-chain") {
      const goldMat = mat("#f5c542", 0.18, 0.88);
      const silverMat = mat("#e2e8f0", 0.18, 0.9);
      torso.add(addTube(drapePoints(0.462, 0.40, 0.070, 0.066), 0.0085, goldMat));
      torso.add(addTube(drapePoints(0.452, 0.315, 0.082, 0.074), 0.010, silverMat));
      torso.add(addTube(drapePoints(0.444, 0.225, 0.094, 0.080), 0.0105, goldMat));
      addPendant(0, 0.20, chestFrontZ(0.226) + 0.004, goldMat, 0.023);
    } else if (jewelry === "pearl-necklace") {
      const pearlMat = mat("#f8fafc", 0.16, 0.12);
      const pts = drapePoints(0.452, 0.325, 0.080, 0.072);
      const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
      const count = 26;
      for (let i = 0; i < count; i++) {
        const p = curve.getPointAt(i / count);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 10), pearlMat);
        pearl.position.copy(p);
        torso.add(pearl);
      }
    }
  }

  // ==================== NATURAL RELAXED ARMS WITH BENT ELBOWS & SCULPTED HANDS ====================
  const shortSleeve = outfit.topStyle === "tee" || outfit.topStyle === "cropped" || outfit.topStyle === "linen";
  const sleeveless = isTank;

  function buildArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * (0.174 * sizeMul.shoulder), 0.278, 0.008);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 14, 10),
      sleeveless ? skinMat : topMat
    );
    shoulder.scale.set(0.95, 0.98, 0.92);
    arm.add(shoulder);

    // Tiny stubby rounded arms hanging slightly out at the sides
    const upperPivot = new THREE.Group();
    upperPivot.rotation.z = side * 0.36;
    upperPivot.rotation.x = 0.04;
    arm.add(upperPivot);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.072, 6, 12),
      sleeveless ? skinMat : topMat
    );
    upper.position.y = -0.052;
    upperPivot.add(upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.102, 0);
    elbowPivot.rotation.x = -0.12;
    elbowPivot.rotation.z = side * -0.04;
    upperPivot.add(elbowPivot);

    const forearmMat = sleeveless || shortSleeve ? skinMat : topMat;
    const lower = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.038, 0.062, 6, 12),
      forearmMat
    );
    lower.position.y = -0.046;
    elbowPivot.add(lower);

    if (!sleeveless && !shortSleeve) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 8, 14), topDarkMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.082;
      elbowPivot.add(cuff);
    }

    // Cute rounded chibi mitten hand
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.098, 0.004);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.040, 14, 10), skinMat);
    palm.scale.set(0.92, 1.0, 0.86);
    handGroup.add(palm);
    elbowPivot.add(handGroup);

    if (side === -1 && (jewelry === "watch" || jewelry === "chain-watch")) {
      const bandColor = jewelry === "chain-watch" ? "#f5c542" : "#cbd5e1";
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.009, 8, 16), mat(bandColor));
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.072;
      elbowPivot.add(band);
    }

    return arm;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm, rightArm);

  // ==================== EXACT CHIBI CEL-SHADED HEAD & EXPRESSIVE FACE ====================
  const head = new THREE.Group();
  head.position.y = 0.655;
  // Nearly 1:1 head-to-body chibi proportions with soft wide rounded cheeks!
  head.scale.set(1.44, 1.32, 1.36);
  torso.add(head);

  const headR = 0.244;
  const headShape: HeadShape = avatar.headShape ?? "oval";
  const headScale = HEAD_SHAPE_SCALE[headShape] ?? HEAD_SHAPE_SCALE.oval;
  const skull = new THREE.Mesh(
    headShape === "oval" || !FACE_SHAPE_SPECS[headShape]
      ? makeSculptedHeadGeo(headR, "oval")
      : makeFaceShapedHeadGeo(headR, headShape),
    skinMat
  );
  if (headShape === "oval" || !FACE_SHAPE_SPECS[headShape]) skull.scale.set(headScale.x, headScale.y, headScale.z);
  head.add(skull);

  // Subtle cute chibi side ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
    ear.scale.set(0.45, 0.92, 0.72);
    ear.position.set(s * headR * 0.93, -0.025, -0.012);
    head.add(ear);

    if (jewelry === "hoop-earrings") {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 16), mat("#f5c542"));
      hoop.position.set(s * (headR * 0.96), -0.062, 0.004);
      hoop.rotation.y = Math.PI / 2;
      head.add(hoop);
    } else if (jewelry === "gold-studs") {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mat("#f5c542"));
      stud.position.set(s * (headR * 0.96), -0.044, 0.012);
      head.add(stud);
    }
  }

  // Crisp high-res 2D anime-chibi face texture mapped onto smooth front-face dome patch (NO clunky 3D nose!)
  const faceTex = createChibiFaceTexture(
    avatar.faceStyle || "friendly",
    avatar.eyeColor || "#4a2a18",
    hairColor,
    skinHex,
    isFemale
  );
  const facePatchMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const facePatchGeo = new THREE.SphereGeometry(
    headR * 0.975,
    28,
    20,
    Math.PI * 0.18,
    Math.PI * 0.64,
    Math.PI * 0.30,
    Math.PI * 0.56
  );
  const facePatch = new THREE.Mesh(facePatchGeo, facePatchMat);
  facePatch.scale.set(headScale.x * 1.015, headScale.y * 1.015, headScale.z * 1.022);
  facePatch.renderOrder = 2;
  head.add(facePatch);

  // Reference eye coordinates for glasses placement over the low-mid chibi eyes
  const eyeY = -0.020;
  const eyeZ = headR * 0.85;
  const eyeX = 0.082;

  // Facial Hair
  const fh = avatar.facialHair ?? "none";
  if (fh !== "none") {
    const fhMat = mat(hairColor, 0.68, 0.02);
    if (fh === "mustache" || fh === "van-dyke" || fh === "full-beard") {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.072, 8, 12), fhMat);
      stache.rotation.z = Math.PI / 2;
      stache.position.set(0, -0.066, headR * 0.89);
      head.add(stache);
    }
    if (fh === "goatee" || fh === "van-dyke") {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), fhMat);
      chin.scale.set(0.92, 0.88, 0.72);
      chin.position.set(0, -0.155, headR * 0.74);
      head.add(chin);
    }
    if (fh === "full-beard" || fh === "stubble") {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(
          headR * (fh === "full-beard" ? 0.96 : 0.93),
          22,
          16,
          0,
          Math.PI * 2,
          Math.PI * 0.58,
          Math.PI * 0.42
        ),
        fh === "stubble" ? mat(hairColor, 0.88, 0, { transparent: true, opacity: 0.38 }) : fhMat
      );
      beard.scale.set(0.94, 1.02, 0.96);
      beard.position.y = -0.025;
      head.add(beard);
    }
  }

  // ==================== HAIR (Fuller 360° Sculpted Locks, Strictly Tucked Under Hats!) ====================
  const hasHat = Boolean(avatar.hat && avatar.hat !== "none" && avatar.hat !== "headphones");
  const hairGroup = new THREE.Group();
  head.add(hairGroup);
  const legacyHairMap: Record<string, string> = {
    fade: "side-swept",
    wavy: "wavy-curtains",
    long: "wavy-layers",
    buns: "space-buns",
    bob: "blunt-bob",
    ponytail: "high-ponytail",
    slick: "slick-undercut"
  };
  const rawHairStyle = avatar.hairStyle || "side-swept";
  const newHairStyle = legacyHairMap[rawHairStyle] ?? rawHairStyle;
  const isNewSculptedHair = NEW_SCULPTED_HAIR_STYLES.has(newHairStyle);
  const buzzColor = blendColor(skinHex, hairColor, 0.52).getStyle();

  if (isNewSculptedHair) {
    buildSculptedHairStyle(hairGroup, newHairStyle, headR, hasHat, {
      hair: hairMat,
      hi: hairHighlightMat,
      lo: hairLowlightMat,
      tie: topAccentMat,
      skin: skinMat,
      buzz: mat(buzzColor, 0.62, 0.0)
    });
  } else {
  const capScale = hasHat ? 0.88 : 1.03;
  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR * capScale, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.45),
    hairMat
  );
  baseCap.scale.set(0.98, hasHat ? 0.82 : 1.02, 1.02);
  baseCap.position.set(0, hasHat ? 0.038 : 0.052, -0.022);
  baseCap.rotation.x = -0.06;
  hairGroup.add(baseCap);

  const backShell = new THREE.Mesh(
    new THREE.SphereGeometry(
      headR * (hasHat ? 0.90 : 1.02),
      10,
      7,
      Math.PI * 0.72,
      Math.PI * 1.56,
      Math.PI * 0.16,
      Math.PI * 0.60
    ),
    hairMat
  );
  backShell.position.set(0, 0.010, -0.022);
  hairGroup.add(backShell);

  // Subtle sideburns for natural framing
  for (const s of [-1, 1]) {
    const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.068, 3, 6), hairMat);
    sideburn.position.set(s * headR * 0.88, -0.01, 0.045);
    hairGroup.add(sideburn);
  }

  const hs = avatar.hairStyle || "fade";
  if (hs === "fade") {
    if (!hasHat) {
      // Sculpted swept-up textured crown (like Ref #2!)
      const topFade = new THREE.Mesh(new THREE.SphereGeometry(0.198, 8, 6), hairMat);
      topFade.scale.set(0.94, 0.48, 1.06);
      topFade.position.set(0, headR * 0.86, 0.018);
      hairGroup.add(topFade);

      for (let i = -2; i <= 2; i++) {
        const tuft = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.032, 0.065, 3, 6),
          i === 0 ? hairHighlightMat : hairMat
        );
        tuft.position.set(i * 0.048, headR * 0.94 - Math.abs(i) * 0.016, 0.105 - Math.abs(i) * 0.018);
        tuft.rotation.x = -0.58;
        tuft.rotation.z = -i * 0.12;
        hairGroup.add(tuft);
      }
    }
  } else if (hs === "afro") {
    if (!hasHat) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.32, 10, 7), hairMat);
      puff.position.set(0, 0.085, -0.028);
      hairGroup.add(puff);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.105, 7, 5), hairMat);
        cloud.position.set(Math.cos(a) * 0.19, 0.12 + (i % 2) * 0.05, Math.sin(a) * 0.18 - 0.02);
        hairGroup.add(cloud);
      }
    } else {
      const lowPuff = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.90, 0.052, 12, 22), hairMat);
      lowPuff.rotation.x = Math.PI / 2;
      lowPuff.position.set(0, 0.004, -0.02);
      hairGroup.add(lowPuff);
    }
  } else if (hs === "long") {
    const backCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.228, 0.258, 0.46, 10, 1, false, Math.PI * 0.62, Math.PI * 0.76),
      hairMat
    );
    backCurtain.position.set(0, -0.17, -0.032);
    hairGroup.add(backCurtain);
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.32, 3, 6), hairMat);
      sideLock.position.set(s * 0.212, -0.145, 0.016);
      sideLock.rotation.z = s * -0.05;
      hairGroup.add(sideLock);
    }
    if (!hasHat) {
      for (const s of [-1, 1]) {
        const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.088, 6, 10), hairHighlightMat);
        bang.position.set(s * 0.095, headR * 0.68, headR * 0.78);
        bang.rotation.z = s * -0.58;
        bang.rotation.x = 0.22;
        hairGroup.add(bang);
      }
    }
  } else if (hs === "bob") {
    const bobBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.232, 0.244, 0.26, 10, 1, false, Math.PI * 0.56, Math.PI * 0.88),
      hairMat
    );
    bobBack.position.set(0, -0.065, -0.02);
    hairGroup.add(bobBack);
    for (const s of [-1, 1]) {
      const cheekLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.15, 3, 6), hairMat);
      cheekLock.position.set(s * 0.212, -0.052, 0.034);
      cheekLock.rotation.z = s * 0.08;
      hairGroup.add(cheekLock);
    }
    if (!hasHat) {
      const sweepBang = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.13, 6, 10), hairHighlightMat);
      sweepBang.position.set(-0.04, headR * 0.72, headR * 0.78);
      sweepBang.rotation.z = Math.PI * 0.42;
      hairGroup.add(sweepBang);
    }
  } else if (hs === "ponytail") {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 10, 16), topAccentMat);
    tie.position.set(0, hasHat ? -0.025 : 0.075, -headR * 1.02);
    hairGroup.add(tie);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.26, 3, 6), hairMat);
    tail.position.set(0, hasHat ? -0.165 : -0.075, -headR * 1.18);
    tail.rotation.x = 0.28;
    hairGroup.add(tail);
  } else if (hs === "buns") {
    // Charming sculpted twin pigtails / space buns inspired by Ref #1!
    for (const s of [-1, 1]) {
      const yPos = hasHat ? -0.055 : 0.135;
      const zPos = hasHat ? -0.12 : -0.045;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.010, 8, 14), topAccentMat);
      tie.position.set(s * 0.22, yPos, zPos);
      tie.rotation.y = Math.PI / 2;
      hairGroup.add(tie);

      const pigtail = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.12, 3, 6), hairMat);
      pigtail.position.set(s * 0.295, yPos - 0.035, zPos - 0.02);
      pigtail.rotation.z = s * 0.62;
      pigtail.rotation.x = 0.22;
      hairGroup.add(pigtail);
    }
  } else if (hs === "wavy") {
    if (!hasHat) {
      for (let i = -2; i <= 2; i++) {
        const wave = new THREE.Mesh(
          new THREE.SphereGeometry(0.088, 7, 5),
          i % 2 === 0 ? hairHighlightMat : hairMat
        );
        wave.scale.set(1.0, 0.85, 1.05);
        wave.position.set(i * 0.068, headR * 0.86 - Math.abs(i) * 0.026, 0.052 - Math.abs(i) * 0.02);
        hairGroup.add(wave);
      }
    }
    for (const s of [-1, 1]) {
      const sideWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.15, 3, 6), hairMat);
      sideWave.position.set(s * 0.212, -0.045, -0.016);
      hairGroup.add(sideWave);
    }
  } else if (hs === "slick") {
    if (!hasHat) {
      const sweep = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.02, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45),
        hairMat
      );
      sweep.scale.set(0.95, 0.84, 1.14);
      sweep.position.set(0, 0.078, -0.028);
      hairGroup.add(sweep);
    }
  }

  // ==================== LAYERED HAIR DETAIL (strands, locks, part lines, back-of-head layers) ====================
  {
    const lock = (
      r: number,
      len: number,
      x: number,
      y: number,
      z: number,
      rx: number,
      rz: number,
      m: THREE.Material = hairMat,
      ry = 0
    ) => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 2, 5), m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      hairGroup.add(mesh);
      return mesh;
    };
    const R = headR;

    // Natural part line on top (hidden under hats)
    if (!hasHat && hs !== "afro") {
      const part = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.17, 4, 6), hairLowlightMat);
      part.rotation.x = Math.PI / 2;
      part.position.set(hs === "slick" || hs === "bob" ? -0.055 : 0.05, R * (hs === "fade" ? 1.02 : 1.07), -0.01);
      hairGroup.add(part);
    }

    // Back-of-head layered strands for every style (kept close to the skull so hats never clip)
    const backCount = 9;
    for (let i = 0; i < backCount; i++) {
      const a = Math.PI * (0.62 + (0.76 * i) / (backCount - 1)); // around the back
      const sx = Math.sin(a) * R * (hasHat ? 0.90 : 1.0);
      const sz = Math.cos(a) * R * (hasHat ? 0.90 : 1.0) - 0.012;
      const m = i % 3 === 1 ? hairHighlightMat : i % 3 === 2 ? hairLowlightMat : hairMat;
      const strandLen = hasHat ? 0.05 : hs === "fade" || hs === "slick" ? 0.07 : 0.11;
      lock(0.016, strandLen, sx, hasHat ? -0.035 : -0.015, sz, 0.18, -Math.sin(a) * 0.25, m);
    }

    // Temple framing wisps (all styles, tucked beside sideburns)
    for (const sd of [-1, 1]) {
      lock(0.014, 0.06, sd * R * 0.84, 0.055, R * 0.42, 0.35, sd * -0.35, hairHighlightMat);
    }

    if (hs === "fade") {
      // Tapered fade: short layered side texture + extra crown tufts
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          lock(0.011, 0.045, sd * R * 0.93, 0.06 - i * 0.012, 0.02 - i * 0.06, 0.1, sd * 0.1, i === 1 ? hairLowlightMat : hairMat);
        }
      }
      if (!hasHat) {
        for (let i = -3; i <= 3; i++) {
          lock(0.018, 0.05, i * 0.036, R * 0.9 - Math.abs(i) * 0.012, 0.0 - Math.abs(i) * 0.01, -1.05, -i * 0.08, i % 2 ? hairMat : hairHighlightMat);
        }
      }
    } else if (hs === "slick") {
      if (!hasHat) {
        for (let i = -3; i <= 3; i++) {
          lock(0.014, 0.16, i * 0.046, R * 0.86 - Math.abs(i) * 0.01, -0.02, -1.25, -i * 0.05, i % 2 ? hairHighlightMat : hairMat);
        }
      }
    } else if (hs === "wavy") {
      // Sculpted wave ridges across crown and sides
      if (!hasHat) {
        for (let i = -2; i <= 2; i++) {
          lock(0.02, 0.09, i * 0.066 + 0.02, R * 0.93 - Math.abs(i) * 0.02, 0.06, -0.9, 0.5, i % 2 ? hairMat : hairHighlightMat);
        }
        for (const sd of [-1, 1]) {
          lock(0.022, 0.07, sd * 0.07, R * 0.72, R * 0.72, 0.5, sd * -0.6, hairHighlightMat);
        }
      }
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          lock(0.02, 0.06, sd * R * 0.98, -0.0 - i * 0.045, -0.01 + (i % 2) * 0.03, 0.2, sd * (i % 2 ? 0.35 : -0.35), i === 1 ? hairHighlightMat : hairMat);
        }
      }
    } else if (hs === "afro") {
      if (!hasHat) {
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2;
          const ring = i % 2 === 0 ? 0.2 : 0.12;
          const yy = 0.1 + (i % 3) * 0.055 + (i % 2) * 0.02;
          const curl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), i % 3 === 0 ? hairHighlightMat : i % 3 === 1 ? hairMat : hairLowlightMat);
          curl.position.set(Math.cos(a) * (R * 1.05 + ring * 0.4), yy + Math.sin(a * 2) * 0.02, Math.sin(a) * (R * 1.0 + ring * 0.4) - 0.03);
          hairGroup.add(curl);
        }
        for (let i = 0; i < 5; i++) {
          const curl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), i % 2 ? hairHighlightMat : hairMat);
          curl.position.set((i - 2) * 0.07, R * 1.28 - Math.abs(i - 2) * 0.012, -0.02);
          hairGroup.add(curl);
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const a = Math.PI * (0.15 + (1.7 * i) / 9);
          const curl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), i % 2 ? hairHighlightMat : hairMat);
          curl.position.set(Math.sin(a) * R * 0.95, 0.004, -Math.cos(a) * R * 0.95 - 0.02);
          hairGroup.add(curl);
        }
      }
    } else if (hs === "long") {
      // Layered curtain strands down the back + face-framing front layers
      for (let i = -3; i <= 3; i++) {
        const a = Math.PI + i * 0.15;
        lock(0.024, 0.36 - Math.abs(i) * 0.02, Math.sin(a) * 0.235, -0.17, Math.cos(a) * 0.22 - 0.03, 0.04, -i * 0.04, i % 2 ? hairHighlightMat : hairMat);
      }
      for (const sd of [-1, 1]) {
        lock(0.018, 0.26, sd * 0.232, -0.13, 0.055, 0, sd * -0.06, hairLowlightMat);
        if (!hasHat) lock(0.02, 0.14, sd * 0.17, 0.0, R * 0.62, 0.15, sd * -0.2, hairHighlightMat);
      }
    } else if (hs === "bob") {
      for (let i = -3; i <= 3; i++) {
        const a = Math.PI + i * 0.17;
        lock(0.022, 0.19, Math.sin(a) * 0.236, -0.065, Math.cos(a) * 0.225 - 0.02, 0.03, -i * 0.05, i % 2 ? hairHighlightMat : hairMat);
      }
      for (const sd of [-1, 1]) {
        lock(0.016, 0.12, sd * 0.222, -0.05, 0.075, 0, sd * 0.1, hairLowlightMat);
      }
      if (!hasHat) {
        for (let i = 0; i < 3; i++) {
          lock(0.016, 0.08, -0.09 + i * 0.055, R * 0.7 - i * 0.004, R * 0.74, 0.35, Math.PI * 0.42, i === 1 ? hairMat : hairHighlightMat);
        }
      }
    } else if (hs === "ponytail") {
      // Banded flowing multi-strand ponytail + loose framing wisps
      const baseY = hasHat ? -0.075 : -0.0;
      for (let i = 0; i < 5; i++) {
        const off = (i - 2) * 0.026;
        lock(0.022, 0.24, off, baseY - 0.07, -R * 1.2 - Math.abs(off) * 0.3, 0.3, off * 1.2, i % 2 ? hairHighlightMat : hairMat);
      }
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 16), topAccentMat);
      band.position.set(0, hasHat ? -0.2 : -0.13, -R * 1.24);
      band.rotation.x = 1.25;
      hairGroup.add(band);
      for (const sd of [-1, 1]) {
        lock(0.012, 0.11, sd * R * 0.8, -0.005, R * 0.5, 0.2, sd * -0.12, hairHighlightMat);
      }
      if (!hasHat) {
        for (let i = -2; i <= 2; i++) {
          lock(0.015, 0.12, i * 0.045, R * 0.92, -0.08, -1.2, -i * 0.04, i % 2 ? hairMat : hairHighlightMat);
        }
      }
    } else if (hs === "buns") {
      for (const sd of [-1, 1]) {
        const yPos = hasHat ? -0.055 : 0.135;
        const zPos = hasHat ? -0.12 : -0.045;
        for (let i = 0; i < 3; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 5), i === 1 ? hairHighlightMat : hairMat);
          puff.position.set(sd * (0.30 + (i - 1) * 0.02), yPos - 0.035 + (i - 1) * 0.045, zPos - 0.02 + (i === 1 ? -0.03 : 0.02));
          hairGroup.add(puff);
        }
        lock(0.012, 0.1, sd * R * 0.82, -0.0, R * 0.48, 0.2, sd * -0.12, hairHighlightMat);
      }
      if (!hasHat) {
        for (const sd of [-1, 1]) {
          lock(0.02, 0.08, sd * 0.085, R * 0.72, R * 0.72, 0.4, sd * -0.55, hairHighlightMat);
        }
      }
    }
  }

  }

  // ==================== GLASSES ====================
  const glasses = avatar.glasses ?? "none";
  if (glasses !== "none") {
    const gGroup = new THREE.Group();
    const isDarkLens = glasses === "aviators" || glasses === "wayfarers" || glasses === "cat-eye";
    const frameMat = mat(
      glasses === "round-wire" || glasses === "aviators"
        ? "#d4af37"
        : glasses === "rimless"
        ? "#cbd5e1"
        : "#111827",
      0.24,
      0.72
    );
    const lensMat = mat(isDarkLens ? "#0f172a" : "#e0f2fe", 0.08, 0.55, {
      transparent: true,
      opacity: isDarkLens ? 0.88 : 0.30
    });
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 18), lensMat);
      lens.rotation.x = Math.PI / 2;
      if (glasses !== "round-wire") lens.scale.set(1.14, 1, 0.78);
      lens.position.set(s * eyeX, eyeY, eyeZ + 0.052);
      gGroup.add(lens);

      if (glasses !== "rimless") {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.008, 8, 20), frameMat);
        if (glasses !== "round-wire") rim.scale.set(1.14, 0.78, 1);
        rim.position.set(s * eyeX, eyeY, eyeZ + 0.048);
        gGroup.add(rim);
      }
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.22, 6, 8), frameMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(s * 0.136, eyeY + 0.004, eyeZ - 0.064);
      gGroup.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.048, 6, 8), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, eyeY + 0.012, eyeZ + 0.052);
    gGroup.add(bridge);
    head.add(gGroup);
  }

  // ==================== HATS (Zero Hair or Skull Clipping From Any 360° Angle!) ====================
  if (hasHat) {
    const hatGroup = new THREE.Group();
    const hatPrimary = mat(darken(outfit.topColor, 0.68).getStyle(), 0.68, 0.05);
    const hatTrim = mat(outfit.accentColor || "#38bdf8", 0.50, 0.14);
    const hatType = avatar.hat!;

    if (hatType === "snapback" || hatType === "backwards-snapback" || hatType === "cap") {
      const isBackwards = hatType === "backwards-snapback";
      const isCurved = hatType === "cap";

      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.13, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.57),
        hatPrimary
      );
      crown.scale.set(1.0, 1.02, 1.02);
      crown.position.set(0, 0.078, -0.006);
      hatGroup.add(crown);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.11, headR * 1.125, 0.042, 10),
        hatPrimary
      );
      band.position.set(0, 0.090, -0.006);
      hatGroup.add(band);

      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), hatTrim);
      btn.position.set(0, headR * 1.15 + 0.078, -0.006);
      hatGroup.add(btn);

      const billDir = isBackwards ? -1 : 1;
      const billLen = isBackwards ? 0.25 : 0.22;
      const bill = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 0.96, headR * 0.98, 0.022, 10),
        isBackwards ? hatTrim : hatPrimary
      );
      bill.scale.set(0.95, 1, 1.14);
      bill.position.set(0, 0.090, billDir * (headR * 0.68 + billLen * 0.28));
      bill.rotation.x = isCurved ? 0.14 : isBackwards ? -0.04 : 0.03;
      hatGroup.add(bill);

      if (isBackwards) {
        const archCutout = new THREE.Mesh(
          new THREE.CylinderGeometry(0.054, 0.054, 0.024, 16, 1, false, 0, Math.PI),
          skinMat
        );
        archCutout.rotation.x = Math.PI / 2;
        archCutout.position.set(0, 0.094, headR * 1.09);
        hatGroup.add(archCutout);

        const snapStrap = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.105, 6, 10), mat("#0f172a", 0.48));
        snapStrap.rotation.z = Math.PI / 2;
        snapStrap.position.set(0, 0.088, headR * 1.105);
        hatGroup.add(snapStrap);
      } else {
        const patch = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.036, 6, 10), hatTrim);
        patch.rotation.z = Math.PI / 2;
        patch.position.set(0, 0.155, headR * 1.07);
        hatGroup.add(patch);
      }
    } else if (hatType === "beanie") {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.14, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.60),
        hatPrimary
      );
      dome.scale.set(1.0, 1.18, 1.02);
      dome.position.set(0, 0.045, -0.01);
      hatGroup.add(dome);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 1.07, 0.045, 6, 10),
        mat(darken(outfit.topColor, 0.52).getStyle(), 0.84)
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.062, 0);
      hatGroup.add(cuff);
    } else if (hatType === "bucket-hat") {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.02, headR * 1.15, 0.175, 10), hatPrimary);
      top.position.set(0, 0.142, 0);
      hatGroup.add(top);

      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.15, headR * 1.50, 0.078, 10, 1, true),
        hatPrimary
      );
      brim.material.side = THREE.DoubleSide;
      brim.position.set(0, 0.046, 0);
      hatGroup.add(brim);
    } else if (hatType === "fedora") {
      const feltMat = mat("#5c4033", 0.76, 0.04);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.88, headR * 1.12, 0.215, 10), feltMat);
      crown.position.set(0, 0.158, 0);
      hatGroup.add(crown);

      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.09, headR * 1.13, 0.042, 10), mat("#1e293b", 0.48));
      ribbon.position.set(0, 0.074, 0);
      hatGroup.add(ribbon);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.68, headR * 1.68, 0.022, 12), feltMat);
      brim.scale.set(1.0, 1, 1.08);
      brim.position.set(0, 0.056, 0);
      hatGroup.add(brim);
    }

    head.add(hatGroup);
  }

  // ==================== PC-ONLY 3D STUDIO HEADPHONES ====================
  const headphones = new THREE.Group();
  headphones.visible = isAtStudioPc;
  {
    const hpFrameMat = mat("#1e293b", 0.34, 0.52);
    const hpPadMat = mat("#0f172a", 0.82, 0.05);
    const hpAccentMat = mat("#38bdf8", 0.25, 0.6, {
      emissive: new THREE.Color("#0ea5e9"),
      emissiveIntensity: 0.45
    });

    const arch = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.18, 0.024, 12, 28, Math.PI), hpFrameMat);
    arch.position.set(0, 0.02, 0);
    headphones.add(arch);

    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.056, 18), hpFrameMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * (headR * 1.14), -0.005, 0);
      headphones.add(cup);

      const pad = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.022, 10, 18), hpPadMat);
      pad.rotation.y = Math.PI / 2;
      pad.position.set(s * (headR * 1.06), -0.005, 0);
      headphones.add(pad);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 18), hpAccentMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * (headR * 1.24), -0.005, 0);
      headphones.add(ring);
    }
  }
  head.add(headphones);

  // ==================== SCULPTED LEGS, RELAXED PANTS/SKIRTS & CHUNKY ROUNDED SHOES ====================
  const isSkirt = outfit.bottomStyle === "skirt";
  const isShorts = outfit.bottomStyle === "shorts";
  const isBaggy =
    outfit.bottomStyle === "baggy" ||
    outfit.bottomStyle === "wideleg" ||
    outfit.bottomStyle === "cargo";
  const isJeans = outfit.bottomStyle === "jeans";
  // 64-bit streetwear: relaxed wide-leg trousers/jeans that hang full from the hips over the shoes
  const legR = isBaggy ? 0.106 : isJeans ? 0.096 : isShorts ? 0.088 : 0.092;

  if (isSkirt) {
    // Smooth tailored A-line skirt (like Ref #1!)
    const skirtGeo = makeLegTubeGeo(0.145 * sizeMul.hip, 0.175 * sizeMul.hip, 0.205 * sizeMul.hip, 0.18);
    const skirt = new THREE.Mesh(skirtGeo, bottomMat);
    skirt.scale.set(1.06, 1, 0.84);
    skirt.position.y = 0.02;
    hips.add(skirt);

    const skirtHem = new THREE.Mesh(
      new THREE.TorusGeometry(0.226 * sizeMul.hip, 0.009, 6, 10),
      bottomDarkMat
    );
    skirtHem.rotation.x = Math.PI / 2;
    skirtHem.scale.set(1.06, 0.84, 1);
    skirtHem.position.y = -0.158;
    hips.add(skirtHem);
  }

  function buildLeg(side: -1 | 1): { leg: THREE.Group; knee: THREE.Group } {
    const leg = new THREE.Group();
    leg.position.set(side * 0.082 * sizeMul.hip, -0.022, 0);

    const chibiLegR = legR * 0.78;
    const thigh = new THREE.Mesh(
      isSkirt
        ? new THREE.CapsuleGeometry(0.045, 0.085, 6, 12)
        : makeLegTubeGeo(chibiLegR * 1.05, chibiLegR * 1.0, chibiLegR * 0.96, 0.155),
      isSkirt ? skinMat : bottomMat
    );
    thigh.position.y = isSkirt ? -0.075 : 0.005;
    leg.add(thigh);

    if (outfit.bottomStyle === "cargo") {
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.045, 4, 8), bottomDarkMat);
      pocket.position.set(side * (chibiLegR + 0.004), -0.095, 0.010);
      leg.add(pocket);
    }

    const knee = new THREE.Group();
    knee.position.y = -0.145;
    leg.add(knee);

    const isBareShin = isSkirt || isShorts;
    const shin = new THREE.Mesh(
      isBareShin
        ? new THREE.CapsuleGeometry(0.040, 0.072, 6, 12)
        : makeLegTubeGeo(chibiLegR * 0.96, chibiLegR * 0.94, chibiLegR * 0.98, 0.105),
      isBareShin ? skinMat : bottomMat
    );
    shin.position.y = isBareShin ? -0.062 : 0.008;
    knee.add(shin);

    if (!isBareShin) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(chibiLegR * 0.98, 0.011, 8, 14), bottomDarkMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.092;
      knee.add(cuff);
    }

    // Compact rounded chibi shoes sitting cleanly on y = 0
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(side * 0.004, -0.148, 0.018);
    shoeGroup.rotation.y = side * 0.16;
    const isPlatform = outfit.shoeStyle === "platform";
    const isHightop = outfit.shoeStyle === "hightops" || outfit.shoeStyle === "chelsea";
    const isSneaker = outfit.shoeStyle === "sneakers" || outfit.shoeStyle === "runners" || outfit.shoeStyle === "skate" || outfit.shoeStyle === "hightops" || outfit.shoeStyle === "platform";
    const soleIsDark = outfit.shoeStyle === "chelsea" || outfit.shoeStyle === "loafers";

    const midsole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.068, isPlatform ? 0.042 : 0.032, 14),
      soleIsDark ? darkSoleMat : soleMat
    );
    midsole.scale.set(1.0, 1.0, 1.38);
    midsole.position.set(0, -0.022, 0.016);
    shoeGroup.add(midsole);

    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), shoeMat);
    upper.scale.set(1.12, 0.88, 1.42);
    upper.position.set(0, 0.008, 0.018);
    shoeGroup.add(upper);

    if (isSneaker) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 6, 12), shoeDarkMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.040, -0.012);
      shoeGroup.add(collar);
    }

    if (isHightop) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.065, 12), shoeMat);
      collar.position.set(0, 0.042, -0.016);
      shoeGroup.add(collar);
    }

    knee.add(shoeGroup);
    return { leg, knee };
  }

  const leftL = buildLeg(-1);
  const rightL = buildLeg(1);
  hips.add(leftL.leg, rightL.leg);

  fitHeadAttachmentsToFaceShape(head, skull, avatar.headShape ?? "oval", 0.244);

  applyChibiOutlines(root, new Set<THREE.Object3D>([facePatch, headphones]), 0.0115);

  setShadow(root, true, true);

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftL.leg,
    rightLeg: rightL.leg,
    leftKnee: leftL.knee,
    rightKnee: rightL.knee,
    headphones,
    currentYaw: 0,
    configKey: avatarConfigKey(avatar, isAtStudioPc)
  };
}

/** Smoothly animate an AuraRig each frame (walk, bent-knee sit, dance, wave, hop, idle). */
export function updateAuraRigAnimation(
  rig: AuraRig,
  opts: {
    targetYaw: number;
    moving: boolean;
    walkPhase: number;
    action?: CharacterAction;
    time: number;
    beatPulse?: number;
    isAtStudioPc?: boolean;
    dt: number;
    snapYaw?: boolean;
  }
) {
  if (opts.snapYaw) {
    rig.currentYaw = opts.targetYaw;
  } else {
    let diff = opts.targetYaw - rig.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.currentYaw += diff * Math.min(1, opts.dt * 13);
  }
  rig.root.rotation.y = rig.currentYaw;
  rig.headphones.visible = Boolean(opts.isAtStudioPc);

  rig.hips.position.set(0, 0.36, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0.04);
  rig.rightArm.rotation.set(0, 0, -0.04);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);

  const act = opts.action ?? "idle";
  const t = opts.time;

  if (act === "sit" && !opts.moving) {
    rig.hips.position.set(0, 0.25, 0.02);
    rig.torso.rotation.x = 0.06;
    rig.leftLeg.rotation.x = -Math.PI * 0.47;
    rig.rightLeg.rotation.x = -Math.PI * 0.47;
    rig.leftLeg.rotation.z = -0.06;
    rig.rightLeg.rotation.z = 0.06;
    rig.leftKnee.rotation.x = Math.PI * 0.48;
    rig.rightKnee.rotation.x = Math.PI * 0.48;
    rig.leftArm.rotation.x = -0.42;
    rig.rightArm.rotation.x = -0.42;
    rig.leftArm.rotation.z = 0.12;
    rig.rightArm.rotation.z = -0.12;
    rig.head.rotation.y = Math.sin(t * 1.1) * 0.06;
    return;
  }

  if (opts.moving) {
    const p = opts.walkPhase;
    const stride = Math.sin(p);
    rig.hips.position.y = 0.36 + Math.abs(Math.cos(p)) * 0.035;
    rig.leftLeg.rotation.x = stride * 0.58;
    rig.rightLeg.rotation.x = -stride * 0.58;
    rig.leftKnee.rotation.x = Math.max(0, -stride) * 0.55;
    rig.rightKnee.rotation.x = Math.max(0, stride) * 0.55;
    rig.leftArm.rotation.x = -stride * 0.46;
    rig.rightArm.rotation.x = stride * 0.46;
    rig.torso.rotation.y = stride * 0.06;
    return;
  }

  if (act === "dance") {
    const pulse = opts.beatPulse ?? 0.3;
    const groove = Math.sin(t * 7.5);
    const bounce = Math.abs(Math.cos(t * 7.5));
    rig.hips.position.y = 0.35 + bounce * (0.05 + pulse * 0.035);
    rig.hips.rotation.z = groove * 0.08;
    rig.torso.rotation.y = groove * 0.16;
    rig.head.rotation.z = -groove * 0.10;
    rig.leftArm.rotation.x = -0.85 + groove * 0.4;
    rig.rightArm.rotation.x = -0.85 - groove * 0.4;
    rig.leftArm.rotation.z = 0.35 + bounce * 0.25;
    rig.rightArm.rotation.z = -0.35 - bounce * 0.25;
    rig.leftKnee.rotation.x = bounce * 0.22;
    rig.rightKnee.rotation.x = (1 - bounce) * 0.22;
    return;
  }

  if (act === "wave") {
    rig.rightArm.rotation.z = -2.55 + Math.sin(t * 10) * 0.32;
    rig.rightArm.rotation.x = -0.25;
    rig.head.rotation.z = -0.08;
    rig.hips.position.y = 0.36 + Math.sin(t * 3) * 0.010;
    return;
  }

  if (act === "hop") {
    const hopCycle = Math.abs(Math.sin(t * 6.5));
    rig.hips.position.y = 0.36 + hopCycle * 0.22;
    rig.leftArm.rotation.z = 2.65;
    rig.rightArm.rotation.z = -2.65;
    rig.leftKnee.rotation.x = (1 - hopCycle) * 0.25;
    rig.rightKnee.rotation.x = (1 - hopCycle) * 0.25;
    return;
  }

  const breath = Math.sin(t * 2.2);
  rig.hips.position.y = 0.36 + breath * 0.008;
  rig.head.rotation.y = Math.sin(t * 0.9) * 0.03;
  if (opts.isAtStudioPc) {
    rig.head.rotation.x = Math.sin(t * 6.0) * 0.09;
    rig.leftArm.rotation.x = -0.55;
    rig.rightArm.rotation.x = -0.55;
  }
}
