import * as THREE from "three";
import {
  AvatarConfig,
  CharacterAction,
  Direction8
} from "@studiofeed/shared";
import {
  AURA_ANCHOR_Y,
  AURA_LOGICAL_H,
  AURA_LOGICAL_W,
  computeAuraPoseState,
  getCachedAuraSprite
} from "./IllustratedAura2D";
import { illustratedAvatarKey, relativeYawToDirection8 } from "./IllustratedAuraColor";

export interface AuraRig {
  root: THREE.Group;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  avatar: AvatarConfig;
  currentYaw: number;
  configKey: string;
  lastSpriteCanvas: HTMLCanvasElement | null;
  baseSpriteY: number;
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
  return illustratedAvatarKey(a, isAtStudioPc);
}

// Shared soft contact shadow disc texture (created once, never disposed)
let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(48, 48, 6, 48, 48, 44);
    g.addColorStop(0, "rgba(10, 12, 20, 0.48)");
    g.addColorStop(0.58, "rgba(10, 12, 20, 0.24)");
    g.addColorStop(1, "rgba(10, 12, 20, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  sharedShadowTex = tex;
  return tex;
}

// WeakMap from cached HTMLCanvasElement -> shared THREE.CanvasTexture (zero redundant GPU uploads!)
const canvasToTexture = new WeakMap<HTMLCanvasElement, THREE.CanvasTexture>();
function getSharedSpriteTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  let tex = canvasToTexture.get(canvas);
  if (!tex) {
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.premultiplyAlpha = true;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    tex.userData.shared = true;
    canvasToTexture.set(canvas, tex);
  }
  return tex;
}

// Shared plane & shadow geometries (created once, reused by all Auras)
// The orthographic isometric camera in ThreeSceneRenderer is pitched down 30° (cos 30° = √3/2).
// Compensating the vertical plane height by 1 / cos(30°) cancels vertical foreshortening so every
// in-game Aura projects at an exact 1:1 aspect ratio matching the straight-on Customizer!
const ISO_CAM_COS_PITCH = Math.cos(Math.PI / 6);
export const SPRITE_SCREEN_H = 1.58;
const SPRITE_WORLD_H = SPRITE_SCREEN_H / ISO_CAM_COS_PITCH;
const SPRITE_WORLD_W = SPRITE_SCREEN_H * (AURA_LOGICAL_W / AURA_LOGICAL_H);
const ANCHOR_BOTTOM_FRAC = (AURA_LOGICAL_H - AURA_ANCHOR_Y) / AURA_LOGICAL_H;
const BASE_SPRITE_Y = SPRITE_WORLD_H * (0.5 - ANCHOR_BOTTOM_FRAC);
const INGAME_SPRITE_DPR = 2.25;

let sharedPlaneGeo: THREE.PlaneGeometry | null = null;
let sharedShadowGeo: THREE.CircleGeometry | null = null;

function getSharedPlaneGeo(): THREE.PlaneGeometry {
  if (!sharedPlaneGeo) {
    sharedPlaneGeo = new THREE.PlaneGeometry(SPRITE_WORLD_W, SPRITE_WORLD_H);
    sharedPlaneGeo.userData.shared = true;
  }
  return sharedPlaneGeo;
}

function getSharedShadowGeo(): THREE.CircleGeometry {
  if (!sharedShadowGeo) {
    sharedShadowGeo = new THREE.CircleGeometry(0.35, 24);
    sharedShadowGeo.userData.shared = true;
  }
  return sharedShadowGeo;
}

/**
 * Build a crisp 2.5D Illustrated Chibi Sprite Rig for the Three.js 3D isometric venues.
 */
export function buildAuraRig(avatar: AvatarConfig, isAtStudioPc = false): AuraRig {
  const root = new THREE.Group();

  // Soft ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false
  });
  const shadowMesh = new THREE.Mesh(getSharedShadowGeo(), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.018;
  shadowMesh.renderOrder = 1;
  root.add(shadowMesh);

  // Initial sprite canvas (Front idle)
  const initPose = computeAuraPoseState({ action: "idle", moving: false, isAtStudioPc });
  const initCanvas = getCachedAuraSprite(avatar, "S", initPose, INGAME_SPRITE_DPR);
  const initTex = getSharedSpriteTexture(initCanvas);

  const spriteMat = new THREE.MeshBasicMaterial({
    map: initTex,
    transparent: true,
    premultipliedAlpha: true,
    alphaTest: 0.02,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
    // Aura billboards are ordered by renderOrder (isometric depth sort) together with
    // furniture sprites, so they must not write depth that could slice neighbours.
    depthWrite: false
  });

  const spriteMesh = new THREE.Mesh(getSharedPlaneGeo(), spriteMat);
  // Upright billboard facing the isometric orthographic camera at (+X, +Y, +Z)
  spriteMesh.rotation.y = Math.PI * 0.25;
  spriteMesh.position.y = BASE_SPRITE_Y;
  spriteMesh.userData.isAuraSprite = true;
  root.add(spriteMesh);

  return {
    root,
    spriteMesh,
    spriteMat,
    shadowMesh,
    avatar,
    currentYaw: 0,
    configKey: avatarConfigKey(avatar, isAtStudioPc),
    lastSpriteCanvas: initCanvas,
    baseSpriteY: BASE_SPRITE_Y
  };
}

export interface AuraAnimOpts {
  targetYaw: number;
  moving: boolean;
  walkPhase: number;
  action?: CharacterAction;
  time: number;
  beatPulse?: number;
  isAtStudioPc?: boolean;
  dt: number;
}

/**
 * Update the 2.5D illustrated Aura sprite facing angle, walk/dance/sit/wave/hop pose frame,
 * and subtle smooth motion bob inside the 3D venue.
 */
export function updateAuraRigAnimation(rig: AuraRig, opts: AuraAnimOpts) {
  rig.currentYaw = opts.targetYaw;

  // Isometric camera sits at azimuth +PI/4 (+X, +Z), so subtract PI/4 to get camera-relative facing!
  const relYaw = opts.targetYaw - Math.PI * 0.25;
  const viewDir = relativeYawToDirection8(relYaw);

  const pose = computeAuraPoseState({
    action: opts.action,
    moving: opts.moving,
    walkPhase: opts.walkPhase,
    time: opts.time,
    isAtStudioPc: opts.isAtStudioPc
  });

  const canvas = getCachedAuraSprite(rig.avatar, viewDir, pose, INGAME_SPRITE_DPR);
  if (canvas !== rig.lastSpriteCanvas) {
    rig.spriteMat.map = getSharedSpriteTexture(canvas);
    rig.spriteMat.needsUpdate = true;
    rig.lastSpriteCanvas = canvas;
  }

  // Subtle vertical alignment for seated, hopping, dancing, walking, and gentle idle breathing
  const act = opts.action ?? "idle";
  let yOffset = 0;
  let shadowScale = 1.0;

  let sitOffX = 0;
  let sitOffY = 0;
  let sitOffZ = 0;
  if (act === "sit") {
    // Simple upright cushion perch: settle the compact chibi cleanly on top of the seat cushion
    // facing the seat's direction, with zero bent-leg deformation or clipping!
    const fwdX = Math.sin(opts.targetYaw);
    const fwdZ = Math.cos(opts.targetYaw);
    const isBackFacingSeat = viewDir === "NE" || viewDir === "NW" || viewDir === "N";
    const backTuck = isBackFacingSeat ? -0.02 : -0.05;
    // Shift along the orthographic camera view ray (+0.6124, +0.5, +0.6124) for zero screen drift
    // while keeping the perched chibi cleanly in front of the cushion in the Z-buffer.
    const camDepth = isBackFacingSeat ? 0.28 : 0.52;
    const camXZ = 0.6123724 * camDepth;
    const camY = 0.5 * camDepth;
    sitOffX = fwdX * backTuck + camXZ;
    sitOffY = camY;
    sitOffZ = fwdZ * backTuck + camXZ;
    // Lift shoes neatly onto the top of the seat cushion
    yOffset = 0.40;
    shadowScale = 0.01;
  } else if (act === "hop") {
    const hop = Math.abs(Math.sin(opts.time * 6.5));
    yOffset = hop * 0.16;
    shadowScale = 1.0 - hop * 0.22;
  } else if (act === "dance") {
    const pulse = opts.beatPulse ?? 0.3;
    const bounce = Math.abs(Math.cos(opts.time * 7.5));
    yOffset = bounce * (0.04 + pulse * 0.03);
    shadowScale = 1.0 - bounce * 0.08;
  } else if (opts.moving) {
    yOffset = Math.abs(Math.cos(opts.walkPhase)) * 0.03;
  } else {
    yOffset = Math.sin(opts.time * 2.2) * 0.008;
  }

  rig.spriteMesh.position.set(sitOffX, rig.baseSpriteY + yOffset + sitOffY, sitOffZ);
  rig.shadowMesh.visible = act !== "sit";
  rig.shadowMesh.scale.set(shadowScale, shadowScale, 1);
}

/** Dispose geometries & materials safely without disposing shared cached textures or geometries. */
export function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.geometry && !m.geometry.userData?.shared) {
      m.geometry.dispose();
    }
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      const bm = mat as THREE.MeshBasicMaterial;
      if (bm.map && !bm.map.userData?.shared) {
        bm.map.dispose();
      }
      if (!mat.userData?.sharedPlantMaterial) mat.dispose();
    }
  });
}
