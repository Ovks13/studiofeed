import * as THREE from "three";
import { enhanceCelMaterialWithShader } from "./StylizedShaders";
import { transferRooftopWindowLights } from "./VenueBackgroundFx";
import { preparePlantDetails } from "./PlantDetail";

/** Warm dark-brown hand-drawn ink outline matching the Route 2 illustrated Auras. */
export const CEL_INK_HEX = "#2A1B12";
export const CEL_INK_COLOR = 0x2a1b12;

let sharedGradientMap: THREE.DataTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;

/**
 * Smooth 64-texel LinearFilter cel-shading gradient ramp.
 * Produces warm, blended painterly toon shading (shadow floor -> midtone -> highlight)
 * that matches the Route 2 illustrated chibi Auras without harsh 2-step banding.
 */
export function getCelGradientMap(): THREE.DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  const width = 64;
  const data = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const t = i / (width - 1);
    let lum: number;
    if (t < 0.30) {
      // Soft rich shadow band
      lum = 0.56 + (t / 0.30) * 0.08;
    } else if (t < 0.68) {
      // Smooth midtone ramp
      const u = (t - 0.30) / 0.38;
      lum = 0.64 + u * u * (3 - 2 * u) * 0.24;
    } else {
      // Warm sunlit highlight band
      const u = (t - 0.68) / 0.32;
      lum = 0.88 + u * 0.12;
    }
    const v = Math.max(0, Math.min(255, Math.round(lum * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = Math.max(0, Math.min(255, Math.round(v * 0.99)));
    data[idx + 2] = Math.max(0, Math.min(255, Math.round(v * 0.97)));
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradientMap = tex;
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, "rgba(42, 27, 18, 0.52)");
  grad.addColorStop(0.55, "rgba(42, 27, 18, 0.25)");
  grad.addColorStop(1, "rgba(42, 27, 18, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  sharedContactShadowTex = tex;
  return tex;
}

function noopRaycast() {
  // Outlines and contact shadows must never intercept clicks on furniture, doors, walls, or Auras.
}

/**
 * Convert a MeshStandardMaterial / MeshPhongMaterial / MeshLambertMaterial into
 * a warm cel-shaded MeshToonMaterial with our smooth 64-texel gradient map.
 * Preserves textures, transparency, emissive glow, and vertex colors.
 */
export function convertToCelMaterial(mat: THREE.Material, brighten = 0.06): THREE.Material {
  if (
    mat instanceof THREE.MeshToonMaterial ||
    mat instanceof THREE.MeshBasicMaterial ||
    mat instanceof THREE.SpriteMaterial ||
    mat instanceof THREE.LineBasicMaterial ||
    mat instanceof THREE.ShaderMaterial ||
    mat.userData?.skipCelStyle
  ) {
    return mat;
  }

  const src = mat as THREE.MeshStandardMaterial;
  const col = src.color ? src.color.clone() : new THREE.Color("#ffffff");
  if (brighten > 0 && (!src.emissive || (src.emissiveIntensity ?? 0) < 0.5)) {
    // Gently warm and lift very dark surfaces so they harmonize with illustrated Auras
    col.lerp(new THREE.Color("#fff5e6"), brighten * 0.55);
  }

  const toon = new THREE.MeshToonMaterial({
    color: col,
    gradientMap: getCelGradientMap(),
    map: src.map ?? null,
    alphaMap: src.alphaMap ?? null,
    bumpMap: src.bumpMap ?? null,
    bumpScale: src.bumpScale ?? 0.025,
    transparent: src.transparent,
    opacity: src.opacity,
    side: src.side,
    depthWrite: src.depthWrite,
    depthTest: src.depthTest,
    vertexColors: src.vertexColors,
    emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: src.emissiveIntensity ?? 1.0,
    emissiveMap: src.emissiveMap ?? null,
  });
  toon.name = src.name;
  toon.userData = { ...src.userData };
  const enhanced = enhanceCelMaterialWithShader(toon);
  transferRooftopWindowLights(src, enhanced);
  return enhanced;
}

function isBoxyGeometry(geo: THREE.BufferGeometry): boolean {
  const t = geo.type;
  return (
    t === "BoxGeometry" ||
    t === "ExtrudeGeometry" ||
    t === "ShapeGeometry" ||
    t === "BufferGeometry"
  );
}

function isRoundedGeometry(geo: THREE.BufferGeometry): boolean {
  const t = geo.type;
  return (
    t === "SphereGeometry" ||
    t === "CylinderGeometry" ||
    t === "CapsuleGeometry" ||
    t === "TorusGeometry" ||
    t === "ConeGeometry" ||
    t === "DodecahedronGeometry" ||
    t === "IcosahedronGeometry" ||
    t === "LatheGeometry"
  );
}

export interface CelStylizeOptions {
  mode?: "furniture" | "venue" | "door";
  edgeThreshold?: number;
  edgeOpacity?: number;
  hullScale?: number;
  brighten?: number;
}

/**
 * Upgrades an entire Three.js Object3D tree (furniture, venue props, stages, walls, doors, landmarks)
 * to the cohesive Route 2 illustrated cel-shaded aesthetic with crisp #2d1f1a dark-brown outlines.
 */
export function stylizeGroupToIllustratedCel(
  root: THREE.Object3D,
  opts: CelStylizeOptions = {}
): Map<THREE.Material, THREE.Material> {
  preparePlantDetails(root, getCelGradientMap());
  const mode = opts.mode ?? "furniture";
  const edgeThreshold = opts.edgeThreshold ?? (mode === "venue" ? 30 : 25);
  const edgeOpacity = opts.edgeOpacity ?? (mode === "venue" ? 0.78 : 0.92);
  const hullScale = opts.hullScale ?? (mode === "venue" ? 1.026 : 1.038);
  const brighten = opts.brighten ?? (mode === "venue" ? 0.06 : 0.09);

  const matMap = new Map<THREE.Material, THREE.Material>();
  const meshesToOutline: THREE.Mesh[] = [];

  const edgeMat = new THREE.LineBasicMaterial({
    color: CEL_INK_COLOR,
    transparent: edgeOpacity < 0.99,
    opacity: edgeOpacity,
  });

  const hullMat = new THREE.MeshBasicMaterial({
    color: CEL_INK_COLOR,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  root.traverse((obj) => {
    if (obj.userData?.isOutline || obj.userData?.isContactShadow || obj.userData?.skipCelStyle) {
      return;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    // 1. Convert materials to smooth cel-shaded MeshToonMaterial
    const convertOne = (m: THREE.Material): THREE.Material => {
      const cached = matMap.get(m);
      if (cached) return cached;
      const next = convertToCelMaterial(m, brighten);
      matMap.set(m, next);
      return next;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertOne);
    } else if (mesh.material) {
      mesh.material = convertOne(mesh.material);
    }

    // 2. Skip outlining instanced floor tiles, transparent glass/water, or tiny emissive LEDs
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) return;
    const primaryMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!primaryMat) return;
    if (primaryMat instanceof THREE.MeshBasicMaterial || primaryMat instanceof THREE.ShaderMaterial || primaryMat.userData?.skipCelStyle) return;
    if (primaryMat.transparent && (primaryMat.opacity ?? 1) < 0.72) return;

    // Skip bright emissive neon strips/bulbs so glowing accents stay crisp & vibrant
    const em = (primaryMat as THREE.MeshToonMaterial).emissive;
    const emI = (primaryMat as THREE.MeshToonMaterial).emissiveIntensity ?? 0;
    if (em && emI >= 0.75 && (em.r + em.g + em.b) > 0.35) return;

    if (mesh.geometry) {
      meshesToOutline.push(mesh);
    }
  });

  // 3. Add crisp dark-brown (#2d1f1a) outlines without mutating traversal mid-loop
  for (const mesh of meshesToOutline) {
    const geo = mesh.geometry;
    if (!geo) continue;

    // Skip ultra-tiny micro details (e.g. tiny buttons/rivets < 0.04m)
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) continue;
    const size = new THREE.Vector3();
    bb.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim < 0.045) continue;

    if (isBoxyGeometry(geo)) {
      // Clean hand-inked architectural/prop edges
      try {
        const edgesGeo = new THREE.EdgesGeometry(geo, edgeThreshold);
        const lines = new THREE.LineSegments(edgesGeo, edgeMat);
        lines.userData.isOutline = true;
        lines.castShadow = false;
        lines.receiveShadow = false;
        lines.raycast = noopRaycast;
        mesh.add(lines);
      } catch {
        // Ignore non-indexed or degenerate custom buffers
      }
    } else if (isRoundedGeometry(geo)) {
      // Only add inverted-hull silhouette on substantial curved pieces (avoid clutter on thin wires/poles)
      const minDim = Math.min(size.x, size.y, size.z);
      if (minDim < 0.035 && maxDim > 0.8) continue;
      // Avoid huge sky/backdrop spheres
      if (maxDim > 20) continue;

      const hull = new THREE.Mesh(geo, hullMat);
      hull.scale.setScalar(hullScale);
      hull.userData.isOutline = true;
      hull.castShadow = false;
      hull.receiveShadow = false;
      hull.raycast = noopRaycast;
      mesh.add(hull);
    }
  }

  return matMap;
}

/**
 * Adds a soft, grounded dark-brown contact shadow ellipse under a furniture piece or venue prop.
 */
export function addFurnitureContactShadow(
  root: THREE.Group,
  customW?: number,
  customD?: number
): void {
  root.updateMatrixWorld(true);
  let w = customW ?? 0;
  let d = customD ?? 0;
  let cx = 0;
  let cz = 0;

  if (w <= 0 || d <= 0) {
    const box = new THREE.Box3();
    root.traverse((o) => {
      if (o.userData?.isOutline || o.userData?.isContactShadow) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        box.expandByObject(m);
      }
    });
    if (box.isEmpty()) return;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    // Only ground-level objects get a floor contact shadow (skip wall-mounted items floating high up)
    if (box.min.y > 0.45) return;
    w = Math.max(0.45, Math.min(3.4, size.x * 1.18));
    d = Math.max(0.45, Math.min(3.4, size.z * 1.18));
    cx = center.x;
    cz = center.z;
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(cx, 0.012, cz);
  plane.userData.isContactShadow = true;
  plane.castShadow = false;
  plane.receiveShadow = false;
  plane.raycast = noopRaycast;
  root.add(plane);
}
