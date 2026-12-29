import * as THREE from "three";
import { VenueId } from "@studiofeed/shared";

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

interface WinRec {
  on: boolean;
  changedAt: number;
  nextAt: number;
}

interface WindowLightsState {
  mesh: THREE.InstancedMesh;
  wins: WinRec[];
  nextCheck: number;
  onCol: THREE.Color;
  offCol: THREE.Color;
}

const WIN_ON = new THREE.Color("#ffe39a");
const WIN_OFF = new THREE.Color("#171a2e");

let winPlane: THREE.PlaneGeometry | null = null;
let winFrameGeo: THREE.PlaneGeometry | null = null;
let winFrameMat: THREE.MeshBasicMaterial | null = null;

function hash01(a: number, b: number, c: number) {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Window grid of one textured facade face, matching getSkyscraperFacadeTexture
 * (4 bays x 8 stories per tile, repeated repH x repY).
 */
function faceWindows(
  out: { x: number; y: number; z: number; face: "+z" | "+x" }[],
  t: { x: number; z: number; w: number; d: number; top: number; bottom: number },
  face: "+z" | "+x",
  minY: number,
  maxY: number
) {
  const h = t.top - t.bottom;
  const span = face === "+z" ? t.w : t.d;
  const repH = Math.max(1, Math.round(span / 4.2));
  const repY = Math.max(1, Math.round(h / 10.0));
  const cols = 4 * repH;
  const rows = 8 * repY;
  for (let c = 0; c < cols; c++) {
    const fu = (c + 0.5) / cols; // fraction across the face
    for (let r = 0; r < rows; r++) {
      // +z faces sample the texture upside down (BoxGeometry vdir), +x faces upright.
      const fv = face === "+z" ? (r + 31 / 64) / rows : (r + 33 / 64) / rows;
      const y = t.top - fv * h;
      if (y < minY || y > maxY) continue;
      if (face === "+z") {
        out.push({ x: t.x - t.w / 2 + fu * t.w, y, z: t.z + t.d / 2 + 0.05, face });
      } else {
        // +x face: u = 0 at the +z end of the face
        out.push({ x: t.x + t.w / 2 + 0.05, y, z: t.z + t.d / 2 - fu * t.d, face });
      }
    }
  }
  return { winW: (40 / 256) * (span / repH), winH: (40 / 512) * (h / repY) };
}

export function buildRooftopWindowLights(city: "tokyo" | "nyc" | "cdmx"): THREE.Group {
  const g = new THREE.Group();
  g.name = "fx-rooftop-window-lights";
  const list: { x: number; y: number; z: number; face: "+z" | "+x" }[] = [];
  let size = { winW: 0.6, winH: 0.6 };
  const MIN_Y = -15.5;
  const MAX_Y = 30;

  // Back (-z) row across the street chasm
  const backTops = city === "nyc" ? [9, 4, 14, 6, 11, 3, 16, 7, 12, 5, 13, 8]
    : city === "tokyo" ? [8, 3, 12, 5, 10, 2, 14, 6, 11, 4, 9, 7]
      : [5, 2, 8, 3, 6, 1.5, 9, 4, 7, 2.5, 6, 3.5];
  backTops.forEach((top, i) => {
    const x = -16 + i * 6.4;
    const z = -22.2 - (i % 2) * 1.4;
    const w = 4.6 + (i % 3) * 0.5;
    size = faceWindows(list, { x, z, w, d: 4.6, top, bottom: -58 }, "+z", MIN_Y, top - 0.6);
    if (city === "nyc" && top >= 11) {
      faceWindows(list, { x, z, w: w * 0.72, d: 3.4, top: top + 2.5, bottom: top }, "+z", MIN_Y, top + 2.0);
    }
  });
  // Far back row
  for (let i = 0; i < 11; i++) {
    const x = -18 + i * 7.6;
    const top = (city === "nyc" ? 15 : city === "tokyo" ? 13 : 9) + ((i * 5) % 7);
    faceWindows(list, { x, z: -31.5 - (i % 2) * 2.5, w: 5.6, d: 5, top, bottom: -58 }, "+z", MIN_Y, top - 0.6);
  }
  // Left (-x) flank
  for (let i = 0; i < 9; i++) {
    const z = -12 + i * 7.4;
    const top = (city === "cdmx" ? 3 : 5) + ((i * 7) % 9);
    faceWindows(list, { x: -20.5 - (i % 2) * 1.5, z, w: 4.6, d: 5.2, top, bottom: -58 }, "+x", MIN_Y, top - 0.6);
  }
  // Right (+x) side: lower neighbouring rooftops beyond the host facade
  for (let i = 0; i < 6; i++) {
    const z = -4 + i * 10;
    const top = -3.2 - (i % 3) * 1.1;
    const x = 68 + (i % 2) * 2;
    faceWindows(list, { x, z, w: 7, d: 7.5, top, bottom: -58 }, "+x", MIN_Y, top - 0.6);
    faceWindows(list, { x, z, w: 7, d: 7.5, top, bottom: -58 }, "+z", MIN_Y, top - 0.6);
  }
  // Host skyscraper facade dropping below the deck (+x right face, +z front face)
  {
    const host = { x: 24.5, z: 24.5, w: 51.4, d: 51.4, top: -0.35, bottom: -58 };
    faceWindows(list, host, "+x", MIN_Y, -1.0);
    faceWindows(list, host, "+z", MIN_Y, -1.0);
  }
  // Front (+z) neighbouring lower rooftops
  const front: [number, number, number, number, number][] = [
    [5, 54.5, 9, 8, -2.2], [16.5, 55.5, 10, 9, -3.3], [28.5, 54.2, 9, 8, -1.9],
    [40, 55.8, 10, 9, -3.0], [49.5, 54.0, 7, 8, -2.4], [55.0, 54.5, 9, 9, -2.8]
  ];
  for (const [x, z, w, d, top] of front) faceWindows(list, { x, z, w, d, top, bottom: -58 }, "+z", MIN_Y, top - 0.6);

  if (!list.length) return g;
  if (!winPlane) winPlane = new THREE.PlaneGeometry(1, 1);
  if (!winFrameGeo) winFrameGeo = new THREE.PlaneGeometry(1, 1);
  if (!winFrameMat) winFrameMat = new THREE.MeshBasicMaterial({ color: INK });

  const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const mesh = new THREE.InstancedMesh(winPlane, mat, list.length);
  const frames = new THREE.InstancedMesh(winFrameGeo, winFrameMat, list.length);
  const dummy = new THREE.Object3D();
  const wins: WinRec[] = [];
  list.forEach((p, i) => {
    dummy.position.set(p.x + (p.face === "+z" ? 0.07 : 0), p.y - 0.30, p.z - (p.face === "+x" ? 0.07 : 0));
    dummy.rotation.set(0, p.face === "+x" ? Math.PI / 2 : 0, 0);
    dummy.scale.set(size.winW * 1.12, size.winH * 1.12, 1);
    dummy.updateMatrix();
    frames.setMatrixAt(i, dummy.matrix);
    const n = p.face === "+x" ? 0.012 : 0.012;
    dummy.position.set(p.x + (p.face === "+x" ? n : 0.07), p.y - 0.30, p.z + (p.face === "+z" ? n : -0.07));
    dummy.scale.set(size.winW * 0.98, size.winH * 0.98, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const on = hash01(i, 3, 7) > 0.38;
    // Staggered first switch: 4..40 s after load
    const nextAt = 4 + hash01(i, 11, 5) * 36;
    wins.push({ on, changedAt: -100, nextAt });
    mesh.setColorAt(i, on ? WIN_ON : WIN_OFF);
  });
  mesh.instanceMatrix.needsUpdate = true;
  frames.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  frames.frustumCulled = false;
  const state: WindowLightsState = { mesh, wins, nextCheck: 0, onCol: WIN_ON, offCol: WIN_OFF };
  mesh.userData.windowLights = state;
  g.add(frames);
  g.add(mesh);
  return g;
}

function updateWindowLights(s: WindowLightsState, time: number) {
  if (time < s.nextCheck) return;
  s.nextCheck = time + 0.25;
  let changed = 0;
  let toggles = 0;
  for (let i = 0; i < s.wins.length; i++) {
    const w = s.wins[i];
    if (time < w.nextAt) continue;
    // At most 2 windows switch per check so only a few change at any moment.
    if (toggles >= 2) { w.nextAt = time + 0.3 + hash01(i, time | 0, 1) * 2.5; continue; }
    w.on = !w.on;
    w.changedAt = time;
    // Hold the new state for 14..48 s (never a flicker)
    w.nextAt = time + 14 + hash01(i, Math.floor(time * 10), 9) * 34;
    s.mesh.setColorAt(i, w.on ? s.onCol : s.offCol);
    changed++;
    toggles++;
  }
  if (changed && s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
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
  });
}
