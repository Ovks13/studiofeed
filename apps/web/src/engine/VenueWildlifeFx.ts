import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { VenueId } from "@studiofeed/shared";

// ============================================================================
// Venue wildlife and underground station signs
//  - City / rooftop venues: small flocks of chibi grey pigeons; a few land on
//    neighbouring rooftops or ledges and take off again.
//  - Beach venues: white-and-grey chibi seagulls gliding and circling over the
//    water and shore.
//  - Underground venues: small cute chibi rats scurrying along the track beds,
//    plus platform station signs and line plates on the trains.
// Background only: nothing is placed on walkable tiles.
// Every creature has a medium dark-brown outline and shares geometry/materials.
// ============================================================================

const INK = "#2A1B12";

type Part = { geo: THREE.BufferGeometry; color: string; m?: THREE.Matrix4 };

const mat4 = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );

function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    const c = new THREE.Color(p.color);
    const n = g.getAttribute("position").count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "color") g.deleteAttribute(name);
    }
    return g;
  });
  const merged = mergeGeometries(geos, false)!;
  merged.userData.shared = true;
  return merged;
}

function hullGeometry(src: THREE.BufferGeometry, amount: number): THREE.BufferGeometry {
  const g = src.clone();
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * amount, pos.getY(i) + nor.getY(i) * amount, pos.getZ(i) + nor.getZ(i) * amount);
  }
  g.deleteAttribute("color");
  g.userData.shared = true;
  return g;
}

let creatureMat: THREE.MeshStandardMaterial | null = null;
let outlineMat: THREE.MeshBasicMaterial | null = null;
function getCreatureMat() {
  if (!creatureMat) {
    creatureMat = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.9, metalness: 0 });
    creatureMat.userData.sharedPlantMaterial = true;
  }
  return creatureMat;
}
function getOutlineMat() {
  if (!outlineMat) {
    outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    outlineMat.userData = { isOutline: true, sharedPlantMaterial: true };
  }
  return outlineMat;
}

function outlined(geo: THREE.BufferGeometry, hull: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, getCreatureMat());
  const out = new THREE.Mesh(hull, getOutlineMat());
  out.userData.isOutline = true;
  out.raycast = () => {};
  mesh.add(out);
  return mesh;
}

const sphere = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);

interface BirdGeo {
  body: THREE.BufferGeometry;
  bodyHull: THREE.BufferGeometry;
  wing: THREE.BufferGeometry;
  wingHull: THREE.BufferGeometry;
}
const birdCache = new Map<string, BirdGeo>();

function birdGeometry(kind: "pigeon" | "gull"): BirdGeo {
  const cached = birdCache.get(kind);
  if (cached) return cached;
  const gull = kind === "gull";
  const body = gull ? "#fbfaf6" : "#9aa1ad";
  const belly = gull ? "#ffffff" : "#b9bec8";
  const head = gull ? "#ffffff" : "#7d8694";
  const neck = gull ? "#ffffff" : "#8f86a6";
  const beak = gull ? "#f2b632" : "#4b4650";
  const tail = gull ? "#e5e7eb" : "#5f6773";
  const parts: Part[] = [
    { geo: sphere(0.2, 12, 9), color: body, m: mat4(0, 0, 0, 0, 0, 0, gull ? 1.55 : 1.35, 0.92, 0.86) },
    { geo: sphere(0.15, 10, 8), color: belly, m: mat4(0.02, -0.07, 0, 0, 0, 0, 1.3, 0.62, 0.78) },
    { geo: sphere(0.1, 10, 8), color: neck, m: mat4(0.2, 0.07, 0, 0, 0, 0, 1, 1.1, 0.95) },
    { geo: sphere(gull ? 0.115 : 0.105, 10, 8), color: head, m: mat4(gull ? 0.31 : 0.28, gull ? 0.15 : 0.14, 0) },
    { geo: new THREE.ConeGeometry(0.035, gull ? 0.15 : 0.09, 6), color: beak, m: mat4(gull ? 0.48 : 0.41, gull ? 0.14 : 0.13, 0, 0, 0, -Math.PI / 2) },
    { geo: sphere(0.018, 6, 5), color: "#1c1410", m: mat4(gull ? 0.37 : 0.34, gull ? 0.18 : 0.17, 0.075) },
    { geo: sphere(0.018, 6, 5), color: "#1c1410", m: mat4(gull ? 0.37 : 0.34, gull ? 0.18 : 0.17, -0.075) },
    { geo: sphere(0.12, 8, 6), color: tail, m: mat4(gull ? -0.36 : -0.31, 0.02, 0, 0, 0, 0.18, gull ? 1.5 : 1.25, 0.22, gull ? 0.75 : 0.62) }
  ];
  if (!gull) {
    parts.push({ geo: sphere(0.06, 8, 6), color: "#3f4652", m: mat4(-0.43, 0.045, 0, 0, 0, 0.18, 0.7, 0.24, 0.6) });
  }
  const bodyGeo = mergeParts(parts);

  const wingCol = gull ? "#c9d0d8" : "#7b8492";
  const tipCol = gull ? "#3b4250" : "#565e6b";
  const wingParts: Part[] = [
    { geo: sphere(0.1, 10, 6), color: wingCol, m: mat4(-0.02, 0, gull ? 0.26 : 0.2, 0, 0, 0, gull ? 1.5 : 1.35, 0.2, gull ? 2.9 : 2.2) },
    { geo: sphere(0.07, 8, 6), color: tipCol, m: mat4(gull ? -0.1 : -0.07, 0, gull ? 0.5 : 0.38, 0, 0, 0, gull ? 1.1 : 0.9, 0.18, gull ? 1.1 : 0.9) }
  ];
  if (!gull) {
    wingParts.push({ geo: sphere(0.05, 8, 6), color: "#4b5360", m: mat4(-0.02, 0.012, 0.2, 0, 0, 0, 1.6, 0.12, 0.35) });
  }
  const wingGeo = mergeParts(wingParts);
  const res: BirdGeo = {
    body: bodyGeo,
    bodyHull: hullGeometry(bodyGeo, 0.028),
    wing: wingGeo,
    wingHull: hullGeometry(wingGeo, 0.022)
  };
  birdCache.set(kind, res);
  return res;
}

interface BirdState {
  kind: "pigeon" | "gull";
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  speed: number;
  phase: number;
  flap: number;
  perch?: { x: number; y: number; z: number; yaw: number };
  cycle: number;
  offset: number;
  left: THREE.Object3D;
  right: THREE.Object3D;
}

function makeBird(kind: "pigeon" | "gull", scale: number): { group: THREE.Group; left: THREE.Object3D; right: THREE.Object3D } {
  const geo = birdGeometry(kind);
  const group = new THREE.Group();
  group.add(outlined(geo.body, geo.bodyHull));
  const left = new THREE.Group();
  left.add(outlined(geo.wing, geo.wingHull));
  left.position.set(0.0, 0.07, 0.1);
  const right = new THREE.Group();
  const rw = outlined(geo.wing, geo.wingHull);
  rw.scale.z = -1;
  right.add(rw);
  right.position.set(0.0, 0.07, -0.1);
  group.add(left, right);
  group.scale.setScalar(scale);
  return { group, left, right };
}

function smooth(u: number) {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
}

function flightPoint(s: BirdState, t: number, out: THREE.Vector3) {
  const a = t * s.speed + s.phase;
  out.set(s.cx + Math.cos(a) * s.rx, s.y + Math.sin(a * 2.0 + s.phase) * 0.35, s.cz + Math.sin(a) * s.rz);
  return out;
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

function updateBird(obj: THREE.Object3D, time: number) {
  const s = obj.userData.venueBird as BirdState;
  let flapAmp = 0.62;
  let flapSpeed = s.flap;
  let fold = 0;
  const p = flightPoint(s, time, tmpA);
  flightPoint(s, time + 0.08, tmpB);
  let yaw = Math.atan2(-(tmpB.z - tmpA.z), tmpB.x - tmpA.x);
  let pitch = 0;
  let roll = 0;

  if (s.perch) {
    const T = ((time + s.offset) % s.cycle + s.cycle) % s.cycle;
    const flyEnd = s.cycle * 0.5;
    const landEnd = flyEnd + 2.6;
    const sitEnd = landEnd + 6.5;
    const takeEnd = sitEnd + 2.6;
    const perchPos = new THREE.Vector3(s.perch.x, s.perch.y, s.perch.z);
    if (T < flyEnd) {
      // flying
    } else if (T < landEnd) {
      const u = smooth((T - flyEnd) / 2.6);
      const from = flightPoint(s, time - (T - flyEnd), new THREE.Vector3()).clone();
      p.copy(from).lerp(perchPos, u);
      p.y += Math.sin(u * Math.PI) * 0.6;
      flapAmp = 0.8;
      flapSpeed = s.flap * 1.25;
      pitch = -0.25 * Math.sin(u * Math.PI);
    } else if (T < sitEnd) {
      p.copy(perchPos);
      yaw = s.perch.yaw;
      fold = 1;
      p.y += Math.sin(time * 3.1 + s.phase) * 0.012;
    } else if (T < takeEnd) {
      const u = smooth((T - sitEnd) / 2.6);
      const to = flightPoint(s, time + (takeEnd - T), new THREE.Vector3()).clone();
      p.copy(perchPos).lerp(to, u);
      p.y += Math.sin(u * Math.PI) * 0.5;
      flapAmp = 0.95;
      flapSpeed = s.flap * 1.6;
      fold = 1 - u;
    }
  }

  if (s.kind === "gull") {
    const burst = Math.sin(time * 0.55 + s.phase * 1.7);
    flapAmp = burst > 0.35 ? 0.5 : 0.1;
    roll = Math.sin(time * s.speed + s.phase) * 0.28;
  }

  obj.position.copy(p);
  obj.rotation.set(0, yaw, 0);
  obj.rotateZ(pitch);
  obj.rotateX(roll);
  const flap = Math.sin(time * flapSpeed + s.phase * 3.0) * flapAmp;
  const folded = -1.35;
  s.left.rotation.x = fold > 0 ? THREE.MathUtils.lerp(flap, folded, fold) : flap;
  s.right.rotation.x = fold > 0 ? THREE.MathUtils.lerp(-flap, -folded, fold) : -flap;
  s.left.rotation.y = -0.25 * fold;
  s.right.rotation.y = 0.25 * fold;
}

interface FlockSpec {
  kind: "pigeon" | "gull";
  count: number;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  speed: number;
  scale: number;
  perches?: { x: number; y: number; z: number; yaw: number }[];
}

function addFlock(g: THREE.Group, spec: FlockSpec, seed: number) {
  for (let i = 0; i < spec.count; i++) {
    const h = (n: number) => {
      const v = Math.sin(seed * 91.7 + i * 47.3 + n * 13.1) * 43758.5453;
      return v - Math.floor(v);
    };
    const scale = spec.scale * (0.9 + h(1) * 0.2);
    const { group, left, right } = makeBird(spec.kind, scale);
    const perch = spec.perches && i < spec.perches.length ? spec.perches[i] : undefined;
    const st: BirdState = {
      kind: spec.kind,
      cx: spec.cx + (h(2) - 0.5) * 3,
      cz: spec.cz + (h(3) - 0.5) * 2,
      rx: spec.rx * (0.82 + h(4) * 0.3),
      rz: spec.rz * (0.82 + h(5) * 0.3),
      y: spec.y + (h(6) - 0.5) * 1.6,
      speed: spec.speed * (0.9 + h(7) * 0.25) * (i % 2 ? 1 : -1),
      phase: h(8) * Math.PI * 2,
      flap: spec.kind === "gull" ? 7.5 : 11 + h(9) * 3,
      perch,
      cycle: 26 + h(10) * 8,
      offset: h(11) * 20,
      left,
      right
    };
    group.userData.venueBird = st;
    group.name = "fx-" + spec.kind;
    updateBird(group, 0);
    g.add(group);
  }
}

interface RatGeo {
  body: THREE.BufferGeometry;
  bodyHull: THREE.BufferGeometry;
  legs: THREE.BufferGeometry;
  legsHull: THREE.BufferGeometry;
}
let ratGeo: RatGeo | null = null;
function ratGeometry(): RatGeo {
  if (ratGeo) return ratGeo;
  const fur = "#c4b09a";
  const furDark = "#a8907c";
  const belly = "#eadccb";
  const ear = "#e8b4b0";
  const body = mergeParts([
    { geo: sphere(0.16, 12, 9), color: fur, m: mat4(0, 0.13, 0, 0, 0, 0, 1.55, 0.95, 0.95) },
    { geo: sphere(0.11, 10, 8), color: belly, m: mat4(0.02, 0.06, 0, 0, 0, 0, 1.5, 0.5, 0.8) },
    { geo: sphere(0.115, 10, 8), color: fur, m: mat4(0.25, 0.16, 0, 0, 0, 0, 1.05, 0.95, 0.95) },
    { geo: sphere(0.055, 8, 6), color: belly, m: mat4(0.37, 0.12, 0, 0, 0, 0, 1.2, 0.8, 0.8) },
    { geo: sphere(0.022, 6, 5), color: "#e79aa0", m: mat4(0.435, 0.125, 0) },
    { geo: sphere(0.02, 6, 5), color: "#1c1410", m: mat4(0.31, 0.2, 0.075) },
    { geo: sphere(0.02, 6, 5), color: "#1c1410", m: mat4(0.31, 0.2, -0.075) },
    { geo: sphere(0.062, 8, 6), color: furDark, m: mat4(0.2, 0.27, 0.075, 0, 0, 0, 0.55, 1, 0.35) },
    { geo: sphere(0.062, 8, 6), color: furDark, m: mat4(0.2, 0.27, -0.075, 0, 0, 0, 0.55, 1, 0.35) },
    { geo: sphere(0.042, 8, 6), color: ear, m: mat4(0.205, 0.27, 0.08, 0, 0, 0, 0.45, 0.8, 0.25) },
    { geo: sphere(0.042, 8, 6), color: ear, m: mat4(0.205, 0.27, -0.08, 0, 0, 0, 0.45, 0.8, 0.25) },
    { geo: new THREE.CylinderGeometry(0.012, 0.026, 0.42, 6), color: "#c9a39c", m: mat4(-0.42, 0.1, 0, 0, 0, Math.PI / 2 + 0.25) }
  ]);
  const legs = mergeParts([
    { geo: sphere(0.035, 6, 5), color: furDark, m: mat4(0.13, 0.03, 0.09, 0, 0, 0, 1.3, 0.8, 0.8) },
    { geo: sphere(0.035, 6, 5), color: furDark, m: mat4(0.13, 0.03, -0.09, 0, 0, 0, 1.3, 0.8, 0.8) },
    { geo: sphere(0.04, 6, 5), color: furDark, m: mat4(-0.13, 0.035, 0.1, 0, 0, 0, 1.4, 0.8, 0.8) },
    { geo: sphere(0.04, 6, 5), color: furDark, m: mat4(-0.13, 0.035, -0.1, 0, 0, 0, 1.4, 0.8, 0.8) }
  ]);
  ratGeo = { body, bodyHull: hullGeometry(body, 0.02), legs, legsHull: hullGeometry(legs, 0.014) };
  return ratGeo;
}

interface RatState {
  axis: "x" | "z";
  fixed: number;
  y: number;
  a0: number;
  a1: number;
  speed: number;
  phase: number;
  pause: number;
  legs: THREE.Object3D;
}

function makeRat(scale: number): { group: THREE.Group; legs: THREE.Object3D } {
  const geo = ratGeometry();
  const group = new THREE.Group();
  group.add(outlined(geo.body, geo.bodyHull));
  const legs = outlined(geo.legs, geo.legsHull);
  group.add(legs);
  group.scale.setScalar(scale);
  return { group, legs };
}

function updateRat(obj: THREE.Object3D, time: number) {
  const s = obj.userData.venueRat as RatState;
  const span = s.a1 - s.a0;
  const travel = span / s.speed;
  const half = travel + s.pause;
  const period = half * 2;
  const t = ((time + s.phase * period) % period + period) % period;
  let u: number;
  let dir: number;
  let moving: boolean;
  if (t < travel) {
    u = t / travel;
    dir = 1;
    moving = true;
  } else if (t < half) {
    u = 1;
    dir = 1;
    moving = false;
  } else if (t < half + travel) {
    u = 1 - (t - half) / travel;
    dir = -1;
    moving = true;
  } else {
    u = 0;
    dir = -1;
    moving = false;
  }
  const e = u * u * (3 - 2 * u);
  const along = s.a0 + span * e;
  const bob = moving ? Math.abs(Math.sin(time * 16 + s.phase * 5)) * 0.018 : 0;
  if (s.axis === "x") {
    obj.position.set(along, s.y + bob, s.fixed);
    obj.rotation.y = dir > 0 ? 0 : Math.PI;
  } else {
    obj.position.set(s.fixed, s.y + bob, along);
    obj.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  s.legs.position.x = moving ? Math.sin(time * 22 + s.phase * 5) * 0.025 : 0;
}

function addRat(g: THREE.Group, st: Omit<RatState, "legs">, scale: number) {
  const { group, legs } = makeRat(scale);
  group.userData.venueRat = { ...st, legs } as RatState;
  group.name = "fx-rat";
  updateRat(group, 0);
  g.add(group);
}

interface StationSpec {
  line: string;
  lineColor: string;
  lineText: string;
  station: string;
  prev: string;
  next: string;
}

const STATIONS: Partial<Record<VenueId, StationSpec>> = {
  "berlin-underground": {
    line: "AMBER LINE",
    lineColor: "#f59e0b",
    lineText: "#1f1408",
    station: "LANTERN QUAY",
    prev: "COPPER GATE",
    next: "MOON MARKET"
  },
  "london-soho-arches": {
    line: "VIOLET LINE",
    lineColor: "#7c3aed",
    lineText: "#ffffff",
    station: "LANTERN ARCHES",
    prev: "WILLOW CROSS",
    next: "HARBOUR STEPS"
  }
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number) {
  let s = size;
  ctx.font = weight + " " + s + "px 'Trebuchet MS', 'Segoe UI', sans-serif";
  while (ctx.measureText(text).width > maxW && s > 10) {
    s -= 2;
    ctx.font = weight + " " + s + "px 'Trebuchet MS', 'Segoe UI', sans-serif";
  }
}

function stationSignTexture(spec: StationSpec): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = INK;
  roundRect(ctx, 0, 0, 1024, 384, 40);
  ctx.fill();
  ctx.fillStyle = "#fbf3e2";
  roundRect(ctx, 12, 12, 1000, 360, 32);
  ctx.fill();

  ctx.fillStyle = spec.lineColor;
  roundRect(ctx, 34, 32, 956, 92, 22);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  roundRect(ctx, 34, 32, 956, 92, 22);
  ctx.stroke();
  ctx.save();
  ctx.translate(110, 78);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = spec.lineText;
  ctx.fillRect(-22, -22, 44, 44);
  ctx.restore();
  ctx.fillStyle = spec.lineText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitFont(ctx, spec.line, 900, 62, 760);
  ctx.fillText(spec.line, 540, 80);

  ctx.fillStyle = "#2a1b12";
  fitFont(ctx, spec.station, 900, 92, 900);
  ctx.fillText(spec.station, 512, 196);

  const arrow = (x: number, y: number, dir: 1 | -1, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + dir * 26, y);
    ctx.lineTo(x - dir * 14, y - 24);
    ctx.lineTo(x - dir * 14, y + 24);
    ctx.closePath();
    ctx.fill();
  };
  ctx.textBaseline = "middle";
  ctx.fillStyle = spec.lineColor;
  roundRect(ctx, 34, 262, 466, 90, 18);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  roundRect(ctx, 34, 262, 466, 90, 18);
  ctx.stroke();
  arrow(78, 307, -1, spec.lineText);
  ctx.fillStyle = spec.lineText;
  ctx.textAlign = "left";
  ctx.font = "800 24px 'Trebuchet MS', 'Segoe UI', sans-serif";
  ctx.fillText("PREVIOUS", 112, 288);
  fitFont(ctx, spec.prev, 900, 40, 360);
  ctx.fillText(spec.prev, 112, 324);

  ctx.fillStyle = spec.lineColor;
  roundRect(ctx, 524, 262, 466, 90, 18);
  ctx.fill();
  ctx.strokeStyle = INK;
  roundRect(ctx, 524, 262, 466, 90, 18);
  ctx.stroke();
  arrow(946, 307, 1, spec.lineText);
  ctx.fillStyle = spec.lineText;
  ctx.textAlign = "right";
  ctx.font = "800 24px 'Trebuchet MS', 'Segoe UI', sans-serif";
  ctx.fillText("NEXT", 912, 288);
  fitFont(ctx, spec.next, 900, 40, 360);
  ctx.fillText(spec.next, 912, 324);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function trainPlateTexture(spec: StationSpec): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = INK;
  roundRect(ctx, 0, 0, 512, 128, 26);
  ctx.fill();
  ctx.fillStyle = spec.lineColor;
  roundRect(ctx, 10, 10, 492, 108, 20);
  ctx.fill();
  ctx.fillStyle = spec.lineText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitFont(ctx, spec.line, 900, 70, 440);
  ctx.fillText(spec.line, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function addStationSigns(root: THREE.Object3D, venueId: VenueId) {
  const spec = STATIONS[venueId];
  if (!spec) return;
  const g = new THREE.Group();
  g.name = "fx-station-signs-" + venueId;
  const tex = stationSignTexture(spec);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true });
  const w = 4.6;
  const h = (w * 384) / 1024;
  // Hang in front of the upper-deck lip (z > -0.42) so the slab does not hide the signs from the isometric camera.
  const xs = venueId === "london-soho-arches" ? [26.0, 44.6] : [24.2, 35.6];
  const hangerMat = new THREE.MeshStandardMaterial({ color: "#2a1b12", roughness: 0.85 });
  hangerMat.userData.sharedPlantMaterial = true;
  for (const x of xs) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    sign.position.set(x, 2.55, 0.18);
    sign.name = "station-sign";
    g.add(sign);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, h + 0.08), new THREE.MeshBasicMaterial({ color: INK }));
    back.position.set(x, 2.55, 0.15);
    back.rotation.y = Math.PI;
    g.add(back);
    for (const sx of [-1.55, 1.55]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6), hangerMat);
      rod.position.set(x + sx, 3.55, 0.16);
      g.add(rod);
    }
  }

  const plateTex = trainPlateTexture(spec);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex, toneMapped: false, transparent: true });
  root.traverse((obj) => {
    if (!obj.userData?.stationTrain) return;
    for (const car of obj.children) {
      if (!(car instanceof THREE.Group)) continue; // skip connector bellow meshes
      for (const side of [1, -1]) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), plateMat);
        plate.position.set(0, 1.48, side * 0.76);
        if (side < 0) plate.rotation.y = Math.PI;
        plate.name = "train-line-plate";
        car.add(plate);
      }
    }
  });
  root.add(g);
}

const CITY_PERCHES: Record<string, { x: number; y: number; z: number; yaw: number }[]> = {
  "tokyo-shibuya-sky": [
    { x: 36.5, y: 1.15, z: -0.95, yaw: 0.4 },
    { x: 42.0, y: 1.15, z: -0.95, yaw: -0.3 }
  ],
  "nyc-boroughs": [
    { x: -3.2, y: 14.12, z: -22.2, yaw: 0.5 },
    { x: 22.4, y: 16.12, z: -22.2, yaw: -0.6 }
  ],
  "mexico-city-roma-plaza": [
    { x: -3.2, y: 8.12, z: -22.2, yaw: 0.4 },
    { x: 22.4, y: 9.12, z: -22.2, yaw: -0.3 }
  ]
};

export function buildVenueWildlife(venueId: VenueId): THREE.Group | null {
  const g = new THREE.Group();
  g.name = "fx-wildlife-" + venueId;
  const city = venueId === "tokyo-shibuya-sky" || venueId === "nyc-boroughs" || venueId === "mexico-city-roma-plaza";
  if (city) {
    addFlock(g, { kind: "pigeon", count: 7, cx: 28, cz: 2, rx: 10, rz: 6, y: 6.4, speed: 0.32, scale: 1.9, perches: CITY_PERCHES[venueId] }, 3);
    addFlock(g, { kind: "pigeon", count: 4, cx: 16, cz: 16, rx: 6, rz: 5, y: 5.8, speed: 0.28, scale: 1.75 }, 7);
  } else if (venueId === "seoul-hongdae-night" || venueId === "bangkok-nightlife" || venueId === "las-vegas-strip") {
    addFlock(g, {
      kind: "pigeon", count: 7, cx: 24, cz: 6, rx: 10, rz: 6, y: 6.2, speed: 0.34, scale: 1.85,
      perches: [
        { x: 8.5, y: 1.2, z: -0.9, yaw: 0.3 },
        { x: 38.0, y: 1.2, z: -0.9, yaw: -0.5 }
      ]
    }, venueId.length);
  } else if (venueId === "ibiza-superclub" || venueId === "miami-wynwood" || venueId === "rio-carnival" || venueId === "sydney-harbour-deck") {
    addFlock(g, { kind: "gull", count: 5, cx: 36, cz: 8, rx: 8, rz: 6, y: 6.0, speed: 0.26, scale: 2.05 }, 5);
    addFlock(g, { kind: "gull", count: 4, cx: 40, cz: 22, rx: 6, rz: 6, y: 5.4, speed: 0.24, scale: 1.9 }, 9);
  } else if (venueId === "berlin-underground" || venueId === "london-soho-arches") {
    // Track beds only (sunken pits behind the back platform edge and along the front cutaway), never walkable tiles.
    addRat(g, { axis: "x", fixed: -1.35, y: -0.36, a0: 4, a1: 16, speed: 1.5, phase: 0.1, pause: 1.6 }, 2.15);
    addRat(g, { axis: "x", fixed: -1.25, y: -0.36, a0: 27, a1: 38, speed: 1.8, phase: 0.55, pause: 1.2 }, 2.05);
    addRat(g, { axis: "x", fixed: -2.85, y: -0.36, a0: 33, a1: 46, speed: 1.3, phase: 0.8, pause: 2.0 }, 2.1);
    addRat(g, { axis: "x", fixed: 52.4, y: -0.58, a0: 6, a1: 26, speed: 1.6, phase: 0.3, pause: 1.4 }, 2.0);
  } else {
    return null;
  }
  return g;
}

export function updateVenueWildlife(root: THREE.Object3D, time: number) {
  root.traverse((obj) => {
    const ud = obj.userData;
    if (!ud) return;
    if (ud.venueBird) updateBird(obj, time);
    else if (ud.venueRat) updateRat(obj, time);
  });
}

export function addVenueStationSigns(root: THREE.Object3D, venueId: VenueId) {
  addStationSigns(root, venueId);
}
