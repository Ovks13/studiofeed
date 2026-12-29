import * as THREE from "three";
import { VenueId } from "@studiofeed/shared";
import type { FacadeWindowInfo } from "./ProceduralTextures";
import { updateVenueWildlife } from "./VenueWildlifeFx";

// ============================================================================
// LUM-74 animated venue background effects
//  1. Rooftop venues: background building windows that SWITCH fully on / off
//     (never flicker), each holding its state for many seconds, a couple of
//     windows changing at staggered random moments.
//  2. Beach / seaside venues: sandy shoreline with chibi foam waves rolling
//     in and out.
//  3. The Hub: chunky chibi airport trucks driving loops on the background apron.
//  4. Underground venues: station trains that dwell, pull out and leave, then a
//     new train arrives.
// Everything is background-only (outside walkable tiles) and uses shared
// geometry / materials with cheap per-frame updates.
// ============================================================================

const INK = "#2a1b14";

// ───────────────────────────── 1. Rooftop windows ─────────────────────────────
// The existing painted facade windows change colour in the building material itself.
// No extra geometry is placed in front of the buildings.

interface WinRec {
  x: number;
  y: number;
  z: number;
  on: boolean;
  originalOn: boolean;
  index: number;
  changedAt: number;
  nextAt: number;
}

interface WindowLightsState {
  atlas: THREE.DataTexture;
  data: Uint8Array;
  wins: WinRec[];
  nextCheck: number | null;
  lastTime: number;
  root: THREE.Object3D;
}

function hash01(a: number, b: number, c: number) {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function tintWindow(hex: string, delta: number): THREE.Color {
  const c = new THREE.Color(hex);
  return delta >= 0 ? c.lerp(new THREE.Color("#fff8ee"), Math.min(1, delta)) : c.multiplyScalar(Math.max(0.2, 1 + delta));
}

const WIN_ATLAS_W = 256;

const windowShaderTransfer = new WeakMap<THREE.Material, (target: THREE.Material) => void>();

/** Preserve the window lights when the venue material is converted to cel shading. */
export function transferRooftopWindowLights(source: THREE.Material, target: THREE.Material) {
  const transfer = windowShaderTransfer.get(source);
  if (transfer) transfer(target);
}

/** Switch the lights of the windows already painted onto the rooftop buildings. */
export function buildRooftopWindowLights(root: THREE.Group, city: "tokyo" | "nyc" | "cdmx"): THREE.Group {
  const g = new THREE.Group();
  g.name = "fx-rooftop-window-lights";

  interface Facade {
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    meta: FacadeWindowInfo;
    cols: number;
    rows: number;
    faces: number[]; // material face ids: 0 +x, 1 -x, 2 +z, 3 -z
    multi: boolean;
    offset: number;
  }
  const facades: Facade[] = [];
  const seen = new Set<THREE.Material>();
  let total = 0;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m, slot) => {
      const mat = m as THREE.MeshStandardMaterial;
      const tex = mat.map;
      const meta = tex?.userData?.facadeWindows as FacadeWindowInfo | undefined;
      if (!tex || !meta || seen.has(mat)) return;
      seen.add(mat);
      const multi = !Array.isArray(mesh.material);
      const slotFace = slot === 0 ? 0 : slot === 1 ? 1 : slot === 4 ? 2 : slot === 5 ? 3 : -1;
      if (!multi && slotFace < 0) return;
      const cols = 4 * Math.round(tex.repeat.x);
      const rows = 8 * Math.round(tex.repeat.y);
      const faces = multi ? [0, 1, 2, 3] : [slotFace];
      facades.push({ mesh, mat, meta, cols, rows, faces, multi, offset: total });
      total += cols * rows * faces.length;
    });
  });
  if (!total) return g;

  const atlasH = Math.ceil(total / WIN_ATLAS_W);
  const data = new Uint8Array(WIN_ATLAS_W * atlasH * 4);
  const atlas = new THREE.DataTexture(data, WIN_ATLAS_W, atlasH, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestFilter;
  atlas.generateMipmaps = false;
  atlas.needsUpdate = true;

  const wins: WinRec[] = [];
  const darkTop = new THREE.Color("#24223d");
  const darkBottom = new THREE.Color(city === "cdmx" ? "#261b30" : "#151226");
  const mullion = new THREE.Color("#2d1f1a");
  const reflection = new THREE.Color("#bae6fd");

  for (const f of facades) {
    const geo = f.mesh.geometry as THREE.BoxGeometry;
    const h = geo.parameters?.height ?? 0;
    const bw = geo.parameters?.width ?? 0;
    const bd = geo.parameters?.depth ?? 0;
    const top = f.mesh.position.y + h / 2;
    f.faces.forEach((face, fi) => {
      // Only schedule the sides seen by the camera, within the visible height of the city.
      if (face !== 0 && face !== 2) return;
      for (let r = 0; r < f.rows; r++) {
        const y = top - ((r + 0.5) / f.rows) * h;
        if (h > 20 && y < -20) continue;
        for (let c = 0; c < f.cols; c++) {
          const seed = f.meta.seed;
          const k = Math.floor(hash01((c % 4) + seed * 3, (r % 8) + seed * 7, seed + 11) * 8);
          const on = !(k === 0 || k === 3);
          const index = f.offset + fi * f.cols * f.rows + r * f.cols + c;
          const u = (c + 0.5) / f.cols;
          const x = face === 0 ? f.mesh.position.x + bw / 2 : f.mesh.position.x - bw / 2 + u * bw;
          const z = face === 0 ? f.mesh.position.z + bd / 2 - u * bd : f.mesh.position.z + bd / 2;
          wins.push({
            x, y, z,
            on, originalOn: on, index, changedAt: -100,
            nextAt: 2 + hash01(index, 11, 5) * 36
          });
        }
      }
    });

    const warm = f.meta.warmLight;
    const litColors = [tintWindow(warm, 0.25), new THREE.Color(warm), tintWindow(warm, -0.18)];
    f.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWinState = { value: atlas };
      shader.uniforms.uWinFacade = { value: new THREE.Vector4(f.offset, f.cols, f.rows, f.multi ? 1 : 0) };
      shader.uniforms.uWinLitTop = { value: litColors[0] };
      shader.uniforms.uWinLitMid = { value: litColors[1] };
      shader.uniforms.uWinLitBottom = { value: litColors[2] };
      shader.uniforms.uWinDarkTop = { value: darkTop };
      shader.uniforms.uWinDarkBottom = { value: darkBottom };
      shader.uniforms.uWinMullion = { value: mullion };
      shader.uniforms.uWinReflection = { value: reflection };

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vWinFace;")
        .replace("#include <begin_vertex>", `
#include <begin_vertex>
vWinFace = normal.y > 0.5 || normal.y < -0.5 ? 4.0
  : normal.x > 0.5 ? 0.0 : normal.x < -0.5 ? 1.0 : normal.z > 0.5 ? 2.0 : 3.0;`);

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
uniform sampler2D uWinState;
uniform vec4 uWinFacade;
uniform vec3 uWinLitTop;
uniform vec3 uWinLitMid;
uniform vec3 uWinLitBottom;
uniform vec3 uWinDarkTop;
uniform vec3 uWinDarkBottom;
uniform vec3 uWinMullion;
uniform vec3 uWinReflection;
varying float vWinFace;`)
        .replace("#include <map_fragment>", `#include <map_fragment>
vec3 winLight = vec3(0.0);
float winMask = 0.0;
{
  vec2 wg = vec2(vMapUv.x * 4.0, uWinFacade.z - vMapUv.y * 8.0);
  vec2 wc = clamp(floor(wg), vec2(0.0), uWinFacade.yz - 1.0);
  vec2 wp = (wg - wc) * 64.0;
  vec2 wd = max(fwidth(wg * 64.0), vec2(0.001));
  int wf = int(vWinFace + 0.5);
  if (uWinFacade.w < 0.5 || wf < 4) {
    int wi = int(uWinFacade.x + 0.5) + int(wc.y) * int(uWinFacade.y) + int(wc.x);
    if (uWinFacade.w > 0.5) wi += wf * int(uWinFacade.y) * int(uWinFacade.z);
    vec4 ws = texelFetch(uWinState, ivec2(wi - (wi / 256) * 256, wi / 256), 0);
    if (ws.r > 0.5) {
      // Exactly the glass area inside the existing painted frame (64 x 64 px cell).
      vec2 lo = clamp((wp - vec2(12.0, 11.0)) / wd + 0.5, 0.0, 1.0);
      vec2 hi = clamp((vec2(52.0, 51.0) - wp) / wd + 0.5, 0.0, 1.0);
      vec2 cov = lo * hi;
      winMask = cov.x * cov.y;
      vec2 q = (wp - vec2(12.0, 11.0)) / 40.0;
      if (ws.g > 0.5) {
        winLight = q.y < 0.65
          ? mix(uWinLitTop, uWinLitMid, clamp(q.y / 0.65, 0.0, 1.0))
          : mix(uWinLitMid, uWinLitBottom, clamp((q.y - 0.65) / 0.35, 0.0, 1.0));
        if (wp.x >= 31.0 && wp.x < 33.0) winLight = mix(winLight, uWinMullion, 0.42);
        if (wp.y >= 31.8 && wp.y < 33.8) winLight = mix(winLight, uWinMullion, 0.42);
      } else {
        winLight = mix(uWinDarkTop, uWinDarkBottom, clamp(q.y, 0.0, 1.0));
        if (wp.x >= 15.0 && wp.x < 20.0 && wp.y >= 14.0 && wp.y < 48.0)
          winLight = mix(winLight, uWinReflection, 0.16);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, winLight, winMask);
    }
  }
}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * winLight, winMask);`);
    };
    f.mat.customProgramCacheKey = () => "rooftop-existing-window-lights-v1";
    f.mat.needsUpdate = true;
    const windowCompile = f.mat.onBeforeCompile;
    windowShaderTransfer.set(f.mat, (target) => {
      const previousCompile = target.onBeforeCompile;
      const previousKey = target.customProgramCacheKey();
      target.onBeforeCompile = (shader, renderer) => {
        previousCompile.call(target, shader, renderer);
        windowCompile.call(target, shader, renderer);
      };
      target.customProgramCacheKey = () => previousKey + "-rooftop-existing-window-lights-v1";
      target.addEventListener("dispose", () => atlas.dispose());
      target.needsUpdate = true;
    });
  }

  const cameraMeshes = new Set<THREE.Mesh>();
  for (const f of facades) {
    if (cameraMeshes.has(f.mesh)) continue;
    cameraMeshes.add(f.mesh);
    if (f.mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender) {
      f.mesh.onBeforeRender = captureWindowCamera;
    }
  }

  facades[0].mat.addEventListener("dispose", () => atlas.dispose());
  const state: WindowLightsState = { atlas, data, wins, nextCheck: null, lastTime: 0, root };
  g.userData.windowLights = state;
  return g;
}

let activeWindowCamera: THREE.Camera | null = null;
const windowProjected = new THREE.Vector3();

function captureWindowCamera(
  _renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera
) {
  activeWindowCamera = camera;
}

function updateWindowLights(s: WindowLightsState, time: number) {
  if (s.nextCheck === null || time < s.lastTime) {
    // Schedule relative to entering the venue.
    for (const w of s.wins) w.nextAt = time + 2 + hash01(w.index, 11, 5) * 36;
    s.nextCheck = time;
  }
  s.lastTime = time;
  if (time < s.nextCheck) return;
  s.nextCheck = time + 0.25;

  // Choose at most two due windows at random. Prefer windows inside the camera view
  // so the switches remain noticeable without changing many windows at once.
  const firstDue: number[] = [];
  const visibleDue: number[] = [];
  let dueCount = 0;
  let visibleCount = 0;
  const camera = activeWindowCamera;
  s.root.updateWorldMatrix(true, false);
  for (let i = 0; i < s.wins.length; i++) {
    const w = s.wins[i];
    if (time < w.nextAt) continue;
    dueCount++;
    if (firstDue.length < 2) firstDue.push(i);
    else {
      const j = Math.floor(hash01(i, Math.floor(time * 4), 17) * dueCount);
      if (j < 2) firstDue[j] = i;
    }
    if (camera) {
      windowProjected.set(w.x, w.y, w.z).applyMatrix4(s.root.matrixWorld).project(camera);
      if (Math.abs(windowProjected.x) < 0.95 && Math.abs(windowProjected.y) < 0.88) {
        visibleCount++;
        if (visibleDue.length < 2) visibleDue.push(i);
        else {
          const j = Math.floor(hash01(i, Math.floor(time * 4), 23) * visibleCount);
          if (j < 2) visibleDue[j] = i;
        }
      }
    }
  }
  for (let n = 0; n < visibleDue.length; n++) {
    const existing = firstDue.indexOf(visibleDue[n]);
    if (existing >= 0) {
      const tmp = firstDue[n];
      firstDue[n] = firstDue[existing];
      firstDue[existing] = tmp;
    } else {
      firstDue[n] = visibleDue[n];
    }
  }

  for (const i of firstDue) {
    const w = s.wins[i];
    w.on = !w.on;
    w.changedAt = time;
    // Hold the new state for 14..48 s (never a flicker)
    w.nextAt = time + 14 + hash01(w.index, Math.floor(time * 10), 9) * 34;
    const p = w.index * 4;
    s.data[p] = w.on === w.originalOn ? 0 : 255;
    s.data[p + 1] = w.on ? 255 : 0;
    s.data[p + 3] = 255;
  }
  if (firstDue.length) s.atlas.needsUpdate = true;
}

// ───────────────────────────── 2. Beach shoreline waves ─────────────────────────────

interface ShoreWaveState {
  bands: { mesh: THREE.Mesh; base: number; phase: number; amp: number }[];
  axis: "x" | "z"; // axis perpendicular to the shore, pointing toward the ocean
  period: number;
}

let foamTex: THREE.CanvasTexture | null = null;
function getFoamTexture() {
  if (foamTex) return foamTex;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 64);
  // Chibi scalloped foam band: puffy white lobes with a soft pale-blue underside
  for (let i = 0; i < 16; i++) {
    const cx = i * 32 + 16;
    const cy = 34 + Math.sin(i * 1.7) * 3;
    ctx.fillStyle = "rgba(186,230,253,0.85)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // small foam bubbles
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.arc((i * 53) % 512, 8 + ((i * 17) % 10), 2.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  foamTex = new THREE.CanvasTexture(c);
  foamTex.colorSpace = THREE.SRGBColorSpace;
  foamTex.wrapS = THREE.RepeatWrapping;
  return foamTex;
}

let sandTex: THREE.CanvasTexture | null = null;
function getWetSandTexture() {
  if (sandTex) return sandTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, "#d9b87c");
  grd.addColorStop(0.55, "#c9a468");
  grd.addColorStop(1, "#b8925a");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "rgba(120,84,48,0.18)";
  for (let i = 0; i < 40; i++) ctx.fillRect((i * 29) % 64, (i * 41) % 64, 2, 1.5);
  sandTex = new THREE.CanvasTexture(c);
  sandTex.colorSpace = THREE.SRGBColorSpace;
  return sandTex;
}

/**
 * axis: shore runs perpendicular to this axis. shore = coordinate of the waterline.
 * from..to: extent along the shore. oceanSign: +1 if ocean lies at larger coordinate.
 */
function addShore(
  g: THREE.Group,
  axis: "x" | "z",
  shore: number,
  from: number,
  to: number,
  oceanSign: 1 | -1,
  sandColor: string
) {
  const len = to - from;
  const mid = (from + to) / 2;
  const place = (m: THREE.Object3D, along: number, across: number, y: number) => {
    if (axis === "z") m.position.set(along, y, across);
    else m.position.set(across, y, along);
  };
  // Sandy beach strip on the land side + wet sand at the waterline
  const sandMat = new THREE.MeshStandardMaterial({ color: sandColor, map: getWetSandTexture(), roughness: 0.95 });
  const wetMat = new THREE.MeshStandardMaterial({ color: "#b08a55", roughness: 0.55 });
  const sandGeo = axis === "z" ? new THREE.PlaneGeometry(len, 2.4) : new THREE.PlaneGeometry(2.4, len);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.rotation.x = -Math.PI / 2;
  place(sand, mid, shore - oceanSign * 1.2, 0.012);
  sand.receiveShadow = true;
  g.add(sand);
  const wetGeo = axis === "z" ? new THREE.PlaneGeometry(len, 0.9) : new THREE.PlaneGeometry(0.9, len);
  const wet = new THREE.Mesh(wetGeo, wetMat);
  wet.rotation.x = -Math.PI / 2;
  place(wet, mid, shore - oceanSign * 0.25, 0.02);
  g.add(wet);

  // Foam wave bands that roll in toward the sand and wash back out
  const bands: ShoreWaveState["bands"] = [];
  const tex = getFoamTexture();
  for (let b = 0; b < 3; b++) {
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(len / 3.2, 1);
    t.offset.x = b * 0.37;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.95 });
    const geo = axis === "z" ? new THREE.PlaneGeometry(len, 0.95 - b * 0.12) : new THREE.PlaneGeometry(0.95 - b * 0.12, len);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 3;
    const base = shore + oceanSign * (0.15 + b * 1.25);
    place(mesh, mid, base, 0.03 + b * 0.004);
    g.add(mesh);
    bands.push({ mesh, base, phase: b * 0.33, amp: 1.05 - b * 0.18 });
  }
  const st: ShoreWaveState = { bands, axis, period: 7.5 };
  g.userData.shoreWaves = st;
  // store on each band mesh too so a single traverse finds them
  for (const b of bands) b.mesh.userData.shoreBandOwner = g;
}

function updateShore(owner: THREE.Object3D, time: number) {
  const st = owner.userData.shoreWaves as ShoreWaveState;
  const sign = 1; // base already encodes ocean side
  void sign;
  for (const b of st.bands) {
    const ph = ((time / st.period + b.phase) % 1 + 1) % 1;
    // Smooth in-and-out: cosine swell. ph 0 = washed up on the sand, ph 0.5 = pulled back out.
    const k = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2); // 1 at shore, 0 out at sea
    const oceanDir = Math.sign(b.base - 0) === 0 ? 1 : 1;
    void oceanDir;
    const shoreSide = (b as unknown as { dir?: number }).dir ?? 0;
    void shoreSide;
    const dir = owner.userData.oceanSign as number;
    const across = b.base - dir * k * b.amp;
    if (st.axis === "z") b.mesh.position.z = across;
    else b.mesh.position.x = across;
    const m = b.mesh.material as THREE.MeshBasicMaterial;
    m.opacity = 0.55 + 0.42 * k;
    if (m.map) m.map.offset.x += 0.0006;
  }
}

export function buildBeachShoreline(venueId: VenueId): THREE.Group | null {
  const g = new THREE.Group();
  g.name = "fx-beach-shoreline-" + venueId;
  const sand = venueId === "miami-wynwood" ? "#f1dfb8" : venueId === "sydney-harbour-deck" ? "#ecd9a8" : "#ecd9ad";
  let north: number, east: number;
  if (venueId === "ibiza-superclub" || venueId === "miami-wynwood" || venueId === "rio-carnival") {
    north = 3.5; east = 42.5;
  } else if (venueId === "sydney-harbour-deck") {
    north = 2.5; east = 40.5;
  } else return null;
  // Top (-z) shore: ocean at smaller z
  const a = new THREE.Group();
  addShore(a, "z", north, -0.5, east, -1, sand);
  a.userData.oceanSign = -1;
  g.add(a);
  // Right (+x) shore: ocean at larger x
  const b = new THREE.Group();
  addShore(b, "x", east, north, 50.5, 1, sand);
  b.userData.oceanSign = 1;
  g.add(b);
  return g;
}

// ───────────────────────────── 3. Hub apron trucks ─────────────────────────────

interface LoopState {
  pts: THREE.Vector2[];
  cum: number[];
  total: number;
  speed: number;
  offset: number;
}

const truckMats = new Map<string, THREE.Material>();
function tm(color: string, rough = 0.5) {
  const k = color + rough;
  let m = truckMats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough });
    truckMats.set(k, m);
  }
  return m;
}
let inkOutlineMat: THREE.MeshBasicMaterial | null = null;
function inkOutline() {
  if (!inkOutlineMat) inkOutlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  return inkOutlineMat;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

function tBox(p: THREE.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number, outline = true) {
  const bg = geo("b", () => new THREE.BoxGeometry(1, 1, 1));
  const m = new THREE.Mesh(bg, tm(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  if (outline) {
    const o = new THREE.Mesh(bg, inkOutline());
    const pad = 0.07;
    o.scale.set(1 + pad / w, 1 + pad / h, 1 + pad / d);
    m.add(o);
  }
  p.add(m);
  return m;
}

function tWheel(p: THREE.Object3D, x: number, z: number, r = 0.3) {
  const wg = geo("w", () => new THREE.CylinderGeometry(1, 1, 0.22, 12));
  const w = new THREE.Mesh(wg, tm("#1e293b", 0.85));
  w.scale.set(r, 1, r);
  w.rotation.x = Math.PI / 2;
  w.position.set(x, r, z);
  const o = new THREE.Mesh(wg, inkOutline());
  o.scale.set(1.2, 1.25, 1.2);
  w.add(o);
  p.add(w);
}

function beacon(p: THREE.Object3D, x: number, y: number, color: string) {
  const s = new THREE.Mesh(geo("s", () => new THREE.SphereGeometry(0.12, 8, 6)), new THREE.MeshBasicMaterial({ color }));
  s.position.set(x, y, 0);
  p.add(s);
}

/** Chibi baggage tug pulling two baggage carts. Faces +x. */
function makeBaggageTrain() {
  const g = new THREE.Group();
  tBox(g, 1.9, 0.55, 1.15, "#f8fafc", 0, 0.58, 0);
  tBox(g, 1.96, 0.22, 1.18, "#38bdf8", 0, 0.36, 0, false);
  tBox(g, 0.7, 0.8, 1.0, "#e0f2fe", 0.45, 1.2, 0);
  tBox(g, 0.08, 0.5, 0.86, "#7dd3fc", 0.82, 1.25, 0, false);
  tBox(g, 0.9, 0.1, 1.15, "#1e3a5f", 0.45, 1.66, 0);
  beacon(g, 0.45, 1.8, "#f59e0b");
  for (const wx of [-0.58, 0.58]) for (const wz of [-0.6, 0.6]) tWheel(g, wx, wz);
  for (let c = 0; c < 2; c++) {
    const cx = -2.5 - c * 2.1;
    tBox(g, 0.7, 0.08, 0.1, "#475569", cx + 1.35, 0.4, 0, false);
    tBox(g, 1.7, 0.18, 1.1, "#64748b", cx, 0.42, 0);
    tBox(g, 1.6, 0.7, 1.0, c === 0 ? "#fbbf24" : "#fb7185", cx, 0.86, 0);
    tBox(g, 1.66, 0.1, 1.06, "#f8fafc", cx, 1.25, 0, false);
    for (const wz of [-0.55, 0.55]) tWheel(g, cx, wz, 0.22);
  }
  return g;
}

/** Chibi catering truck with a raised scissor-lift box. Faces +x. */
function makeCateringTruck() {
  const g = new THREE.Group();
  tBox(g, 3.4, 0.3, 1.3, "#334155", -0.1, 0.42, 0);
  tBox(g, 1.0, 1.15, 1.25, "#f8fafc", 1.25, 1.1, 0);
  tBox(g, 0.08, 0.55, 1.05, "#7dd3fc", 1.76, 1.28, 0, false);
  tBox(g, 2.2, 1.55, 1.35, "#fef3c7", -0.55, 1.75, 0);
  tBox(g, 2.26, 0.22, 1.4, "#f97316", -0.55, 1.35, 0, false);
  beacon(g, 1.2, 1.78, "#f59e0b");
  for (const wx of [-1.15, 1.2]) for (const wz of [-0.66, 0.66]) tWheel(g, wx, wz, 0.32);
  return g;
}

/** Chibi fuel / service tanker truck. Faces +x. */
function makeFuelTruck() {
  const g = new THREE.Group();
  tBox(g, 3.6, 0.3, 1.3, "#334155", -0.1, 0.42, 0);
  tBox(g, 1.0, 1.1, 1.25, "#fde047", 1.3, 1.08, 0);
  tBox(g, 0.08, 0.52, 1.05, "#7dd3fc", 1.81, 1.25, 0, false);
  const tankG = geo("tank", () => new THREE.CylinderGeometry(0.62, 0.62, 2.3, 14));
  const tank = new THREE.Mesh(tankG, tm("#f8fafc", 0.4));
  tank.rotation.z = Math.PI / 2;
  tank.position.set(-0.6, 1.2, 0);
  tank.castShadow = true;
  const o = new THREE.Mesh(tankG, inkOutline());
  o.scale.set(1.1, 1.05, 1.1);
  tank.add(o);
  g.add(tank);
  const band = new THREE.Mesh(geo("band", () => new THREE.CylinderGeometry(0.64, 0.64, 0.3, 14)), tm("#22c55e"));
  band.rotation.z = Math.PI / 2;
  band.position.set(-0.6, 1.2, 0);
  g.add(band);
  beacon(g, 1.3, 1.72, "#ef4444");
  for (const wx of [-1.2, 1.25]) for (const wz of [-0.66, 0.66]) tWheel(g, wx, wz, 0.32);
  return g;
}

function loopFromRect(x0: number, z0: number, x1: number, z1: number, r: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    }
  };
  // counter-clockwise starting on bottom edge
  pts.push(new THREE.Vector2(x0 + r, z0));
  pts.push(new THREE.Vector2(x1 - r, z0));
  corner(x1 - r, z0 + r, -Math.PI / 2);
  pts.push(new THREE.Vector2(x1, z1 - r));
  corner(x1 - r, z1 - r, 0);
  pts.push(new THREE.Vector2(x0 + r, z1));
  corner(x0 + r, z1 - r, Math.PI / 2);
  pts.push(new THREE.Vector2(x0, z0 + r));
  corner(x0 + r, z0 + r, Math.PI);
  return pts;
}

function addLoopTruck(g: THREE.Group, truck: THREE.Group, pts: THREE.Vector2[], speed: number, offset: number) {
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + a.distanceTo(b));
  }
  const st: LoopState = { pts, cum, total: cum[cum.length - 1], speed, offset };
  truck.userData.apronLoop = st;
  g.add(truck);
}

export function buildHubApronTrucks(): THREE.Group {
  const g = new THREE.Group();
  g.name = "fx-hub-apron-trucks";
  // North apron loop behind the parked gate airliners, along the taxiway side (z < -10)
  const north = loopFromRect(-6, -9.6, 47, -3.6, 1.6);
  // West apron loop beside the Gate B1 airliner (x < -12)
  const west = loopFromRect(-9.6, -4, -3.6, 44, 1.6);
  addLoopTruck(g, makeBaggageTrain(), north, 3.2, 0.05);
  addLoopTruck(g, makeCateringTruck(), north, 3.2, 0.42);
  addLoopTruck(g, makeFuelTruck(), north, 3.2, 0.74);
  addLoopTruck(g, makeBaggageTrain(), west, 2.8, 0.2);
  addLoopTruck(g, makeCateringTruck(), west, 2.8, 0.68);
  return g;
}

function updateLoop(obj: THREE.Object3D, time: number) {
  const s = obj.userData.apronLoop as LoopState;
  let d = ((time * s.speed + s.offset * s.total) % s.total + s.total) % s.total;
  let i = 1;
  while (i < s.cum.length - 1 && s.cum[i] < d) i++;
  const a = s.pts[i - 1];
  const b = s.pts[i % s.pts.length];
  const segLen = Math.max(1e-4, s.cum[i] - s.cum[i - 1]);
  const t = (d - s.cum[i - 1]) / segLen;
  obj.position.set(a.x + (b.x - a.x) * t, 0, a.y + (b.y - a.y) * t);
  obj.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
}

// ───────────────────────────── 4. Underground station trains ─────────────────────────────

interface StationTrainState {
  stopX: number;
  dir: 1 | -1;
  exitX: number;
  enterX: number;
  period: number;
  dwell: number;
  depart: number;
  gap: number;
  arrive: number;
  phase: number;
}

export function makeStationTrainLoop(train: THREE.Object3D, stopX: number, phase = 0) {
  delete train.userData.chibiCruise;
  const st: StationTrainState = {
    stopX, dir: 1, exitX: stopX + 62, enterX: stopX - 62,
    period: 40, dwell: 11, depart: 8, gap: 9, arrive: 9, phase
  };
  train.userData.stationTrain = st;
  train.position.x = stopX;
}

function updateStationTrain(obj: THREE.Object3D, time: number) {
  const s = obj.userData.stationTrain as StationTrainState;
  const t = ((time + s.phase * s.period) % s.period + s.period) % s.period;
  let x = s.stopX;
  let visible = true;
  if (t < s.dwell) {
    x = s.stopX;
  } else if (t < s.dwell + s.depart) {
    const u = (t - s.dwell) / s.depart;
    const e = u * u; // eases out of the station, gathering speed
    x = s.stopX + (s.exitX - s.stopX) * e;
  } else if (t < s.dwell + s.depart + s.gap) {
    visible = false;
  } else {
    const u = (t - s.dwell - s.depart - s.gap) / s.arrive;
    const e = 1 - (1 - u) * (1 - u); // arrives fast, brakes smoothly to a stop
    x = s.enterX + (s.stopX - s.enterX) * e;
  }
  obj.visible = visible;
  obj.position.x = x;
}

// ───────────────────────────── per-frame update ─────────────────────────────

export function updateVenueBackgroundFx(root: THREE.Object3D, time: number) {
  root.traverse((obj) => {
    const ud = obj.userData;
    if (!ud) return;
    if (ud.windowLights) updateWindowLights(ud.windowLights as WindowLightsState, time);
    else if (ud.shoreBandOwner) {
      const owner = ud.shoreBandOwner as THREE.Object3D;
      if (owner.userData.shoreUpdatedAt !== time) {
        owner.userData.shoreUpdatedAt = time;
        updateShore(owner, time);
      }
    } else if (ud.apronLoop) updateLoop(obj, time);
    else if (ud.stationTrain) updateStationTrain(obj, time);
    else if (ud.venueBird || ud.venueRat) updateVenueWildlife(obj, time);
  });
}
