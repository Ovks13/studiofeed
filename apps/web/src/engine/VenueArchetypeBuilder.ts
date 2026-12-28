import * as THREE from "three";
import { getGlassReflectionTexture, getSharedBumpMap, getSkyscraperFacadeTexture } from "./ProceduralTextures";
import { createStylizedWaterMaterial, getVenueWaterOptions } from "./StylizedShaders";
import { VenueId } from "@studiofeed/shared";

// ============================================================================
// LUM-28 venue archetypes: ROOFTOP (Mexico City, Tokyo, New York),
// BEACH (Ibiza, Miami Beach), OUTDOOR (Bangkok, Sydney), UNDERGROUND (Berlin, London).
// All signage is original StudioFeed / local-city branding (no third-party trademarks).
// ============================================================================

const M = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const GLOW = (color: string, intensity = 1.0) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35 });

function box(g: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, shadow = false) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = shadow;
  b.receiveShadow = true;
  g.add(b);
  return b;
}
function cyl(g: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 12) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z);
  c.receiveShadow = true;
  g.add(c);
  return c;
}

/** Canvas text plane (for neon signs, transit signs, kiosk boards). */
function textPlane(text: string, opts: { w: number; h: number; fg: string; bg?: string; glow?: string; font?: string; border?: string; sub?: string; subFg?: string }): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = Math.max(64, Math.round((640 * opts.h) / opts.w));
  const ctx = c.getContext("2d")!;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, c.width, c.height);
  } else {
    ctx.clearRect(0, 0, c.width, c.height);
  }
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 14;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mainY = opts.sub ? c.height * 0.38 : c.height * 0.52;
  let size = Math.round(c.height * (opts.sub ? 0.42 : 0.56));
  ctx.font = "900 " + size + "px " + (opts.font ?? "'Segoe UI', Roboto, sans-serif");
  while (ctx.measureText(text).width > c.width * 0.88 && size > 12) {
    size -= 4;
    ctx.font = "900 " + size + "px " + (opts.font ?? "'Segoe UI', Roboto, sans-serif");
  }
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 30;
  }
  ctx.fillStyle = opts.fg;
  ctx.fillText(text, c.width / 2, mainY);
  ctx.fillText(text, c.width / 2, mainY);
  if (opts.sub) {
    ctx.shadowBlur = opts.glow ? 14 : 0;
    ctx.font = "800 " + Math.round(c.height * 0.24) + "px 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = opts.subFg ?? opts.fg;
    ctx.fillText(opts.sub, c.width / 2, c.height * 0.76);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(opts.w, opts.h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: !opts.bg, side: THREE.DoubleSide })
  );
}

function graffitiTexture(base: string, palette: string[], seed: number, text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.55 + rnd() * 0.4;
    ctx.beginPath();
    const x = rnd() * 512, y = rnd() * 256;
    if (i % 3 === 0) ctx.ellipse(x, y, 20 + rnd() * 60, 12 + rnd() * 40, rnd() * 3, 0, Math.PI * 2);
    else ctx.rect(x, y, 30 + rnd() * 90, 8 + rnd() * 30);
    ctx.fill();
  }
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = palette[1];
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 0; x <= 512; x += 16) {
    const y = 200 + Math.sin(x * 0.05 + seed) * 22;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = "900 92px 'Segoe UI', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#0b0b10";
  ctx.strokeText(text, 256, 118);
  ctx.fillStyle = palette[0];
  ctx.fillText(text, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared props
// ---------------------------------------------------------------------------
/**
 * Decorative venue furniture (beanbags, low tables, cabanas, benches, sala pavilions) must sit on
 * the isometric grid like every other piece: yaw snapped to the nearest multiple of 90 degrees,
 * which projects as one of the four 45-degree wall-aligned isometric angles. Never 45-degree
 * world yaws, which render furniture straight-on (horizontal / vertical screen edges).
 */
function snapFurnitureYawToIsoGrid(yaw: number): number {
  return Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
}

function foldingChair(color: string, frame = "#3b3f4a"): THREE.Group {
  const grp = new THREE.Group();
  const f = M(frame, { metalness: 0.6, roughness: 0.4 });
  const c = M(color, { roughness: 0.6 });
  box(grp, 0.5, 0.05, 0.48, c, 0, 0.42, 0);
  const back = box(grp, 0.5, 0.46, 0.05, c, 0, 0.68, -0.22);
  back.rotation.x = -0.12;
  for (const [lx, lz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) {
    box(grp, 0.035, 0.42, 0.035, f, lx, 0.21, lz);
  }
  return grp;
}

function crate(color = "#9a6a3c"): THREE.Group {
  const grp = new THREE.Group();
  const w = M(color, { roughness: 0.85 });
  box(grp, 0.62, 0.42, 0.5, w, 0, 0.21, 0, true);
  const slat = M("#6b4526", { roughness: 0.85 });
  box(grp, 0.64, 0.04, 0.52, slat, 0, 0.3, 0);
  box(grp, 0.64, 0.04, 0.52, slat, 0, 0.12, 0);
  return grp;
}

function beachUmbrella(stripeA: string, stripeB: string): THREE.Group {
  const grp = new THREE.Group();
  cyl(grp, 0.035, 0.045, 2.3, M("#e7dcc4"), 0, 1.15, 0, 8);
  const panels = 10;
  for (let i = 0; i < panels; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 0.62, 1, 1, false, (i / panels) * Math.PI * 2, (Math.PI * 2) / panels),
      M(i % 2 === 0 ? stripeA : stripeB, { roughness: 0.6, side: THREE.DoubleSide })
    );
    cone.position.y = 2.25;
    cone.castShadow = true;
    grp.add(cone);
  }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M(stripeA));
  tip.position.y = 2.6;
  grp.add(tip);
  return grp;
}

function beachChair(color: string): THREE.Group {
  const grp = new THREE.Group();
  const wood = M("#b98a55", { roughness: 0.7 });
  const fab = M(color, { roughness: 0.6 });
  const seat = box(grp, 0.62, 0.06, 0.7, fab, 0, 0.34, 0.15);
  seat.rotation.x = 0.12;
  const back = box(grp, 0.62, 0.72, 0.06, fab, 0, 0.66, -0.26);
  back.rotation.x = -0.42;
  for (const lx of [-0.28, 0.28]) {
    box(grp, 0.04, 0.34, 0.04, wood, lx, 0.17, 0.42);
    box(grp, 0.04, 0.5, 0.04, wood, lx, 0.25, -0.3);
  }
  return grp;
}

function bistroSet(top: string, chair: string): THREE.Group {
  const grp = new THREE.Group();
  cyl(grp, 0.42, 0.42, 0.05, M(top, { roughness: 0.35 }), 0, 0.72, 0, 20);
  cyl(grp, 0.04, 0.06, 0.7, M("#e5e7eb", { metalness: 0.4 }), 0, 0.35, 0, 8);
  cyl(grp, 0.24, 0.26, 0.04, M("#d1d5db", { metalness: 0.4 }), 0, 0.02, 0, 16);
  for (const s of [-1, 1]) {
    const ch = foldingChair(chair, "#e5e7eb");
    ch.position.set(s * 0.78, 0, 0);
    ch.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    grp.add(ch);
  }
  return grp;
}

function cabana(frame: string, fabric: string, stripe: string): THREE.Group {
  const grp = new THREE.Group();
  const f = M(frame, { roughness: 0.6 });
  for (const [px, pz] of [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]]) {
    box(grp, 0.12, 2.5, 0.12, f, px, 1.25, pz, true);
  }
  box(grp, 3.0, 0.14, 2.6, M(fabric, { roughness: 0.7 }), 0, 2.55, 0, true);
  for (let i = 0; i < 5; i++) box(grp, 0.26, 0.16, 2.62, M(stripe), -1.2 + i * 0.6, 2.56, 0);
  // curtains at back
  box(grp, 2.6, 2.2, 0.05, M(fabric, { roughness: 0.8, transparent: true, opacity: 0.85 }), 0, 1.3, -1.08);
  // daybed
  box(grp, 2.2, 0.32, 1.5, M("#f8fafc", { roughness: 0.8 }), 0, 0.2, -0.1, true);
  box(grp, 2.1, 0.12, 1.4, M(stripe, { roughness: 0.7 }), 0, 0.42, -0.1);
  box(grp, 0.5, 0.22, 0.4, M(fabric), -0.7, 0.58, -0.6);
  box(grp, 0.5, 0.22, 0.4, M(fabric), 0.7, 0.58, -0.6);
  return grp;
}

function palmTree(scale = 1, leaf = "#2f9e57"): THREE.Group {
  const grp = new THREE.Group();
  const trunk = M("#8a5a34", { roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const seg = cyl(grp, 0.13 - i * 0.008, 0.15 - i * 0.008, 0.5, trunk, Math.sin(i * 0.5) * 0.12, 0.25 + i * 0.48, 0, 8);
    seg.rotation.z = -0.06;
  }
  const topY = 3.05;
  const lm = M(leaf, { roughness: 0.6 });
  const lm2 = M(leaf, { roughness: 0.6 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.2;
    const frond = new THREE.Group();
    // drooping frond: a tapered blade angled outward & downward from the crown
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), i % 2 ? lm : lm2);
    blade.scale.set(1.9, 0.12, 0.42);
    blade.position.set(0.9, -0.12, 0);
    blade.castShadow = true;
    frond.add(blade);
    const tipB = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lm);
    tipB.scale.set(1.4, 0.1, 0.3);
    tipB.position.set(1.95, -0.55, 0);
    tipB.rotation.z = -0.5;
    frond.add(tipB);
    frond.position.set(Math.sin(0.12) * 0.3, topY, 0);
    frond.rotation.y = -a;
    frond.rotation.z = i % 3 === 0 ? 0.25 : 0.05;
    grp.add(frond);
  }
  for (const [cx, cz] of [[0.15, 0.1], [-0.15, -0.05], [0, -0.18]]) {
    const co = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M("#5b3a1e"));
    co.position.set(cx, topY - 0.1, cz);
    grp.add(co);
  }
  grp.scale.setScalar(scale);
  return grp;
}

function leafyTree(leaf = "#3f8f3a", scale = 1): THREE.Group {
  const grp = new THREE.Group();
  cyl(grp, 0.12, 0.18, 1.8, M("#6b4a2b", { roughness: 0.9 }), 0, 0.9, 0, 8);
  const lm = M(leaf, { roughness: 0.7 });
  for (const [x, y, z, r] of [[0, 2.5, 0, 1.05], [0.6, 2.2, 0.2, 0.7], [-0.55, 2.25, -0.2, 0.72], [0.1, 3.0, 0.1, 0.65]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), lm);
    s.position.set(x, y, z);
    s.castShadow = true;
    grp.add(s);
  }
  grp.scale.setScalar(scale);
  return grp;
}

function refreshmentKiosk(body: string, roof: string, title: string, sub: string, titleFg: string): THREE.Group {
  const grp = new THREE.Group();
  box(grp, 3.0, 2.2, 2.0, M(body, { roughness: 0.55 }), 0, 1.1, 0, true);
  box(grp, 2.4, 0.9, 0.06, M("#1f2937"), 0, 1.45, 1.02);
  box(grp, 2.7, 0.1, 0.5, M("#f8fafc"), 0, 0.98, 1.2);
  const awn = box(grp, 3.3, 0.12, 1.0, M(roof), 0, 2.0, 1.35);
  awn.rotation.x = 0.25;
  box(grp, 3.4, 0.5, 2.4, M(roof, { roughness: 0.5 }), 0, 2.45, 0, true);
  const sign = textPlane(title, { w: 2.8, h: 0.46, fg: titleFg, bg: roof, sub, subFg: "#ffffff", border: titleFg });
  sign.position.set(0, 2.98, 1.0);
  grp.add(sign);
  box(grp, 2.9, 0.5, 0.08, M(roof), 0, 2.98, 0.98);
  sign.position.z = 1.03;
  return grp;
}

function vendingMachine(accent: string): THREE.Group {
  const grp = new THREE.Group();
  box(grp, 1.1, 2.0, 0.8, M("#0f2a4a", { roughness: 0.35, metalness: 0.3 }), 0, 1.0, 0, true);
  box(grp, 0.8, 1.1, 0.04, M("#0b1220", { roughness: 0.2 }), -0.1, 1.25, 0.41);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) box(grp, 0.18, 0.24, 0.03, GLOW([accent, "#818cf8", "#f8fafc"][(r + c) % 3], 0.6), -0.36 + c * 0.26, 0.9 + r * 0.32, 0.43);
  const logo = textPlane("STUDIOFEED", { w: 1.0, h: 0.26, fg: "#67e8f9", bg: "#111a3a", sub: "BEATS & BITES" });
  logo.position.set(0, 1.82, 0.42);
  grp.add(logo);
  box(grp, 0.18, 0.8, 0.04, M(accent, { metalness: 0.3 }), 0.44, 1.2, 0.41);
  return grp;
}

function bench(wood: string, len = 2.4): THREE.Group {
  const grp = new THREE.Group();
  const w = M(wood, { roughness: 0.65 });
  const iron = M("#1f2937", { metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 3; i++) box(grp, len, 0.06, 0.14, w, 0, 0.45, -0.18 + i * 0.18);
  for (let i = 0; i < 3; i++) {
    const b = box(grp, len, 0.12, 0.05, w, 0, 0.66 + i * 0.17, -0.3);
    b.rotation.x = -0.12;
  }
  for (const lx of [-len / 2 + 0.15, len / 2 - 0.15]) {
    box(grp, 0.07, 0.45, 0.5, iron, lx, 0.22, 0);
    box(grp, 0.06, 0.62, 0.06, iron, lx, 0.75, -0.32);
  }
  return grp;
}

// ---------------------------------------------------------------------------
// ROOFTOP (Tokyo Shibuya Sky, NYC Boroughs, Mexico City Roma Terrace)
// Redesigned in StudioFeed's cozy illustrated cel-shaded aesthetic with
// glass skyline railings, LED perimeter edge strips, crisscrossed Edison
// string lights, layered illustrated city skylines, and city-specific lounges.
// ---------------------------------------------------------------------------
interface RooftopStyle {
  curb: string;
  coping: string;
  inkFrame: string;
  glassTint: string;
  ledPrimary: string;
  ledSecondary: string;
  band: string;
  bandAlt: string;
  neon: string;
  neonGlow: string;
  neonText: string;
  neonSub?: string;
  penthouse: string;
  neighbors: { wall: string; roof: string; pitched: boolean }[];
  skylineNear: string;
  skylineFar: string;
  skylineLightA: string;
  skylineLightB: string;
  bulbColor: string;
}

function buildEdisonStringLight(
  g: THREE.Group,
  x0: number, z0: number,
  x1: number, z1: number,
  h: number, sag: number,
  bulbColor: string,
  wireMat: THREE.Material
) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const segs = Math.max(8, Math.round(len / 1.55));
  const ang = Math.atan2(z1 - z0, x1 - x0);
  // Use MeshBasicMaterial for delicate cafe wire & warm bulbs so cel-outline pass doesn't thicken the cord
  const daintyWireMat = new THREE.MeshBasicMaterial({
    color: "#3b261c",
    transparent: true,
    opacity: 0.42
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: "#fffbeb" });
  const haloMat = new THREE.MeshBasicMaterial({
    color: bulbColor,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  const bulbGeo = new THREE.SphereGeometry(0.072, 8, 6);
  const haloGeo = new THREE.SphereGeometry(0.21, 8, 6);
  void wireMat;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const ax = x0 + (x1 - x0) * t0;
    const az = z0 + (z1 - z0) * t0;
    const ay = h - Math.sin(t0 * Math.PI) * sag;
    const bx = x0 + (x1 - x0) * t1;
    const bz = z0 + (z1 - z0) * t1;
    const by = h - Math.sin(t1 * Math.PI) * sag;
    const segLen = Math.hypot(bx - ax, by - ay, bz - az);
    const wire = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.01, 0.016, 0.016), daintyWireMat);
    wire.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    wire.rotation.y = -ang;
    wire.rotation.z = Math.atan2(by - ay, Math.hypot(bx - ax, bz - az));
    g.add(wire);

    if (i > 0) {
      const b = new THREE.Mesh(bulbGeo, bulbMat);
      b.position.set(ax, ay - 0.09, az);
      g.add(b);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(ax, ay - 0.09, az);
      g.add(halo);
    }
  }
}

function buildPottedRooftopTree(
  g: THREE.Group,
  x: number,
  z: number,
  variant: "maple" | "palm" | "olive",
  inkMat: THREE.Material
) {
  const tree = new THREE.Group();
  const potCol = variant === "palm" ? "#b5562f" : variant === "maple" ? "#2e2a38" : "#3a3532";
  const pot = M(potCol, { roughness: 0.72 });
  box(tree, 0.92, 0.62, 0.92, pot, 0, 0.31, 0, true);
  box(tree, 1.0, 0.09, 1.0, inkMat, 0, 0.64, 0);
  // warm uplight ring inside planter
  box(tree, 0.78, 0.05, 0.78, GLOW("#fde68a", 0.85), 0, 0.63, 0);

  const bark = M("#4a2e1d", { roughness: 0.85 });
  if (variant === "palm") {
    cyl(tree, 0.1, 0.16, 2.2, bark, 0, 1.65, 0, 8);
    const frondMat = M("#2f855a", { roughness: 0.6 });
    const frondHi = M("#48bb78", { roughness: 0.55 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.34), i % 2 === 0 ? frondMat : frondHi);
      frond.position.set(Math.cos(a) * 0.52, 2.75, Math.sin(a) * 0.52);
      frond.rotation.y = -a;
      frond.rotation.z = -0.32;
      frond.castShadow = true;
      tree.add(frond);
    }
  } else {
    cyl(tree, 0.11, 0.17, 1.85, bark, 0, 1.5, 0, 8);
    const leafA = M(variant === "maple" ? "#e11d48" : "#3f7d4c", { roughness: 0.58 });
    const leafB = M(variant === "maple" ? "#fb7185" : "#5ca365", { roughness: 0.55 });
    const puffs: [number, number, number, number, number][] = [
      [0, 2.55, 0, 0.82, 0],
      [-0.48, 2.25, 0.28, 0.58, 1],
      [0.5, 2.3, -0.22, 0.6, 0],
      [0.12, 2.85, 0.22, 0.54, 1]
    ];
    for (const [px, py, pz, r, k] of puffs) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), k === 0 ? leafA : leafB);
      p.scale.set(1.15, 0.76, 1.15);
      p.position.set(px, py, pz);
      p.castShadow = true;
      tree.add(p);
    }
  }
  tree.position.set(x, 0, z);
  g.add(tree);
}


// ── v44: Elevated skyscraper body + dense illustrated surrounding cityscape ──
const INK = "#2e1c14";
const basic = (color: string) => new THREE.MeshBasicMaterial({ color });
const inkLineMat = new THREE.LineBasicMaterial({ color: INK });

function inkBox(
  g: THREE.Object3D,
  w: number, h: number, d: number,
  mat: THREE.Material,
  x: number, y: number, z: number,
  outline = true
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  if (outline) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), inkLineMat);
    e.position.copy(m.position);
    g.add(e);
  }
  return m;
}

function skyTexture(city: "tokyo" | "nyc" | "cdmx") {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createLinearGradient(0, 0, 0, 512);
  if (city === "tokyo") {
    grd.addColorStop(0, "#06051a");
    grd.addColorStop(0.32, "#190f45");
    grd.addColorStop(0.62, "#421a6d");
    grd.addColorStop(0.85, "#832569");
    grd.addColorStop(1, "#2a3570");
  } else if (city === "nyc") {
    grd.addColorStop(0, "#070a1f");
    grd.addColorStop(0.32, "#1a1b4b");
    grd.addColorStop(0.62, "#3d2668");
    grd.addColorStop(0.85, "#8e4362");
    grd.addColorStop(1, "#d47d5a");
  } else {
    grd.addColorStop(0, "#171645");
    grd.addColorStop(0.32, "#4f2766");
    grd.addColorStop(0.60, "#b84c65");
    grd.addColorStop(0.82, "#ec8452");
    grd.addColorStop(1, "#f7c56b");
  }
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 512);
  // stars (fewer for CDMX twilight)
  const stars = city === "cdmx" ? 40 : 110;
  for (let i = 0; i < stars; i++) {
    ctx.fillStyle = i % 4 === 0 ? "rgba(253,230,138,0.9)" : "rgba(248,250,252,0.8)";
    ctx.fillRect((i * 37) % 64, (i * 53) % (city === "cdmx" ? 260 : 380), i % 5 === 0 ? 2 : 1.2, i % 5 === 0 ? 2 : 1.2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface CityTowerOpts {
  x: number; z: number; w: number; d: number;
  top: number; bottom: number;
  wall: string; side: string;
  winA: string; winB: string;
  seed: number;
  city?: "tokyo" | "nyc" | "cdmx";
  faces: ("+z" | "+x" | "-z" | "-x")[];
}

function cityTower(g: THREE.Group, o: CityTowerOpts) {
  const h = o.top - o.bottom;
  const city = o.city ?? "nyc";
  const repX = Math.max(1, Math.round(o.w / 4.2));
  const repZ = Math.max(1, Math.round(o.d / 4.2));
  const repY = Math.max(1, Math.round(h / 10.0));
  const brickBump = getSharedBumpMap("brick");

  const makeFaceMat = (isLitFace: boolean, repHoriz: number, baseCol: string) => {
    if (!isLitFace) {
      return new THREE.MeshStandardMaterial({
        color: baseCol,
        bumpMap: brickBump,
        bumpScale: 0.028,
        roughness: 0.85,
        metalness: 0.06
      });
    }
    const tex = getSkyscraperFacadeTexture(city, baseCol, o.side, o.winA, o.winB, o.seed, repHoriz, repY);
    return new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: tex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: tex,
      emissiveIntensity: 0.36,
      bumpMap: brickBump,
      bumpScale: 0.024,
      roughness: 0.72,
      metalness: 0.08
    });
  };

  const matPosX = makeFaceMat(o.faces.includes("+x"), repZ, o.wall);
  const matNegX = makeFaceMat(o.faces.includes("-x"), repZ, o.side);
  const matPosZ = makeFaceMat(o.faces.includes("+z"), repX, o.wall);
  const matNegZ = makeFaceMat(o.faces.includes("-z"), repX, o.side);
  const matTop = basic(o.side);

  const geo = new THREE.BoxGeometry(o.w, h, o.d);
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  const mesh = new THREE.Mesh(geo, [matPosX, matNegX, matTop, matTop, matPosZ, matNegZ]);
  mesh.position.set(o.x, o.bottom + h / 2, o.z);
  g.add(mesh);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), inkLineMat);
  e.position.copy(mesh.position);
  g.add(e);
  // roof slab lip + modern glowing LED cornice accent strip
  inkBox(g, o.w + 0.25, 0.22, o.d + 0.25, basic(o.side), o.x, o.top + 0.1, o.z);
  const ledPalette = ["#22d3ee", "#f43f5e", "#a855f7", "#fbbf24", "#34d399"];
  const ledCol = ledPalette[Math.abs(o.seed) % ledPalette.length];
  if (o.w < 20) {
    const ledMat = GLOW(ledCol, 1.75);
    if (o.faces.includes("+z")) box(g, o.w + 0.16, 0.14, 0.12, ledMat, o.x, o.top + 0.24, o.z + o.d / 2 + 0.08);
    if (o.faces.includes("+x")) box(g, 0.12, 0.14, o.d + 0.16, ledMat, o.x + o.w / 2 + 0.08, o.top + 0.24, o.z);
  }
}

function verticalSign(g: THREE.Group, text: string, color: string, x: number, y: number, z: number, face: "+z" | "+x", w = 1.1, h = 3.6) {
  const p = textPlane(text, { w, h, fg: "#ffffff", bg: "#140c26", border: color, glow: color });
  p.position.set(x, y, z);
  if (face === "+x") p.rotation.y = Math.PI / 2;
  g.add(p);
}

function waterTower(g: THREE.Group, x: number, y: number, z: number) {
  const wood = basic("#8a5a36");
  for (const [lx, lz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) inkBox(g, 0.1, 1.1, 0.1, basic(INK), x + lx, y + 0.55, z + lz, false);
  cyl(g, 0.85, 0.85, 1.5, wood, x, y + 1.85, z, 12);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.7, 12), basic("#5a3a26"));
  cone.position.set(x, y + 2.95, z);
  g.add(cone);
}

function antenna(g: THREE.Group, x: number, y: number, z: number, h = 3) {
  cyl(g, 0.05, 0.1, h, basic(INK), x, y + h / 2, z, 6);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), GLOW("#ef4444", 1.8));
  b.position.set(x, y + h + 0.1, z);
  g.add(b);
}


// ── v47: Diverse city facades (balconies, AC units, awnings, fire escapes…) + original local shop signs ──
type CityId = "tokyo" | "nyc" | "cdmx";
type Face = "+z" | "-z" | "+x" | "-x";

interface ShopDef { name: string; sub: string; icon: string; bg: string; fg: string; accent: string }

const CITY_SHOPS: Record<CityId, ShopDef[]> = {
  tokyo: [
    { name: "YORU RAMEN", sub: "NOODLE BAR", icon: "ramen", bg: "#b91c1c", fg: "#fff7d6", accent: "#fbbf24" },
    { name: "KITSUNE VINYL", sub: "RECORD SHOP", icon: "record", bg: "#1e1b4b", fg: "#f5d0fe", accent: "#e879f9" },
    { name: "MOCHI CAFÉ", sub: "SWEETS & TEA", icon: "mochi", bg: "#fbcfe8", fg: "#831843", accent: "#f472b6" },
    { name: "HOSHI ARCADE", sub: "GAME CENTER", icon: "arcade", bg: "#0f172a", fg: "#67e8f9", accent: "#22d3ee" },
    { name: "SHIBUYA SYNTH", sub: "MUSIC GEAR", icon: "synth", bg: "#4c1d95", fg: "#fde68a", accent: "#a78bfa" },
    { name: "NEON BENTO", sub: "LATE NIGHT EATS", icon: "bento", bg: "#065f46", fg: "#ecfdf5", accent: "#fbbf24" }
  ],
  nyc: [
    { name: "BOROUGH SLICE PIZZA", sub: "HOT SLICES • 24 HRS", icon: "pizza", bg: "#b91c1c", fg: "#fff7d6", accent: "#22c55e" },
    { name: "BLEECKER RECORDS", sub: "VINYL & TAPES", icon: "record", bg: "#1e293b", fg: "#fde68a", accent: "#f97316" },
    { name: "MIDTOWN ESPRESSO", sub: "COFFEE ROASTERS", icon: "coffee", bg: "#3f2a1d", fg: "#fef3c7", accent: "#d6a15c" },
    { name: "24H BODEGA & DELI", sub: "SANDWICHES • GROCERIES", icon: "bodega", bg: "#facc15", fg: "#1c1917", accent: "#16a34a" },
    { name: "SOHO THREADS", sub: "VINTAGE CLOTHING", icon: "shirt", bg: "#6d28d9", fg: "#fdf4ff", accent: "#f0abfc" },
    { name: "HUDSON JAZZ", sub: "LIVE CLUB • NIGHTLY", icon: "sax", bg: "#172554", fg: "#fde68a", accent: "#60a5fa" }
  ],
  cdmx: [
    { name: "TAQUERÍA EL SOL", sub: "TACOS AL PASTOR", icon: "taco", bg: "#ea580c", fg: "#fffbeb", accent: "#fde047" },
    { name: "CAFÉ CONDESA", sub: "CAFÉ DE OLLA", icon: "coffee", bg: "#78350f", fg: "#fef3c7", accent: "#fbbf24" },
    { name: "MEZCALERÍA LUNA", sub: "MEZCAL & MÚSICA", icon: "moon", bg: "#312e81", fg: "#fde68a", accent: "#c4b5fd" },
    { name: "DISCOS ROMA", sub: "DISCOS Y VINILOS", icon: "record", bg: "#0f766e", fg: "#fef9c3", accent: "#f472b6" },
    { name: "PANADERÍA DULCE", sub: "PAN DULCE • CAFÉ", icon: "bread", bg: "#fef3c7", fg: "#9a3412", accent: "#f59e0b" },
    { name: "GALERÍA AZTECA", sub: "ARTE Y CULTURA", icon: "art", bg: "#be185d", fg: "#fff1f2", accent: "#5eead4" }
  ]
};

function drawShopIcon(ctx: CanvasRenderingContext2D, icon: string, cx: number, cy: number, s: number, col: string, ink: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = s * 0.07;
  ctx.strokeStyle = ink;
  ctx.fillStyle = col;
  ctx.lineJoin = "round";
  const fillStroke = () => { ctx.fill(); ctx.stroke(); };
  switch (icon) {
    case "ramen": {
      // bowl + noodles + chopsticks + steam
      ctx.beginPath(); ctx.arc(0, s * 0.05, s * 0.42, 0, Math.PI); ctx.closePath(); fillStroke();
      ctx.fillStyle = "#fff7d6";
      ctx.beginPath(); ctx.ellipse(0, s * 0.05, s * 0.42, s * 0.12, 0, 0, Math.PI * 2); fillStroke();
      ctx.strokeStyle = col; ctx.lineWidth = s * 0.05;
      for (const dx of [-0.18, 0, 0.18]) { ctx.beginPath(); ctx.moveTo(dx * s, -s * 0.02); ctx.quadraticCurveTo(dx * s + s * 0.08, -s * 0.25, dx * s, -s * 0.42); ctx.stroke(); }
      ctx.strokeStyle = ink; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.02); ctx.lineTo(s * 0.48, -s * 0.46); ctx.moveTo(s * 0.02, -s * 0.02); ctx.lineTo(s * 0.52, -s * 0.36); ctx.stroke();
      break;
    }
    case "record": {
      ctx.fillStyle = "#111827";
      ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); fillStroke();
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = s * 0.03;
      for (const r of [0.36, 0.28]) { ctx.beginPath(); ctx.arc(0, 0, s * r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = col; ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.17, 0, Math.PI * 2); fillStroke();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, 0, s * 0.04, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "mochi": {
      for (const [dx, dy, c] of [[-0.2, 0.08, "#f9a8d4"], [0.2, 0.08, "#bbf7d0"], [0, -0.16, "#fef08a"]] as [number, number, string][]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.ellipse(dx * s, dy * s, s * 0.24, s * 0.19, 0, 0, Math.PI * 2); fillStroke();
      }
      break;
    }
    case "arcade": {
      ctx.beginPath(); ctx.roundRect(-s * 0.3, -s * 0.46, s * 0.6, s * 0.92, s * 0.08); fillStroke();
      ctx.fillStyle = "#0b1020"; ctx.fillRect(-s * 0.22, -s * 0.38, s * 0.44, s * 0.34);
      ctx.fillStyle = "#f472b6"; ctx.fillRect(-s * 0.14, -s * 0.3, s * 0.1, s * 0.1);
      ctx.fillStyle = "#fde047"; ctx.fillRect(s * 0.04, -s * 0.22, s * 0.1, s * 0.1);
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(-s * 0.1, s * 0.16, s * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(s * 0.1, s * 0.2, s * 0.06, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "synth": {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.roundRect(-s * 0.48, -s * 0.26, s * 0.96, s * 0.52, s * 0.05); fillStroke();
      ctx.fillStyle = ink;
      for (let i = 0; i < 6; i++) ctx.fillRect(-s * 0.46 + i * s * 0.16 + s * 0.1, -s * 0.26, s * 0.06, s * 0.28);
      ctx.fillStyle = col; ctx.fillRect(-s * 0.3, -s * 0.42, s * 0.6, s * 0.12);
      break;
    }
    case "bento": {
      ctx.fillStyle = "#111827";
      ctx.beginPath(); ctx.roundRect(-s * 0.46, -s * 0.34, s * 0.92, s * 0.68, s * 0.08); fillStroke();
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(-s * 0.4, -s * 0.28, s * 0.44, s * 0.56);
      ctx.fillStyle = "#fb7185"; ctx.beginPath(); ctx.arc(-s * 0.18, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fbbf24"; ctx.fillRect(s * 0.1, -s * 0.28, s * 0.3, s * 0.25);
      ctx.fillStyle = "#4ade80"; ctx.fillRect(s * 0.1, s * 0.03, s * 0.3, s * 0.25);
      break;
    }
    case "pizza": {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.moveTo(0, s * 0.48); ctx.lineTo(-s * 0.4, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.52, s * 0.4, -s * 0.36); ctx.closePath(); fillStroke();
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.52, s * 0.4, -s * 0.36); ctx.lineTo(s * 0.36, -s * 0.26); ctx.quadraticCurveTo(0, -s * 0.4, -s * 0.36, -s * 0.26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#dc2626";
      for (const [dx, dy] of [[0, 0.1], [-0.14, -0.14], [0.15, -0.12]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.07, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case "coffee": {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.roundRect(-s * 0.36, -s * 0.12, s * 0.6, s * 0.5, s * 0.08); fillStroke();
      ctx.beginPath(); ctx.arc(s * 0.28, s * 0.1, s * 0.14, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = "#6b3e1e"; ctx.beginPath(); ctx.ellipse(-s * 0.06, -s * 0.1, s * 0.28, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = s * 0.05;
      for (const dx of [-0.18, 0.04]) { ctx.beginPath(); ctx.moveTo(dx * s, -s * 0.2); ctx.quadraticCurveTo(dx * s + s * 0.08, -s * 0.32, dx * s, -s * 0.46); ctx.stroke(); }
      break;
    }
    case "bodega": {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.roundRect(-s * 0.34, -s * 0.2, s * 0.68, s * 0.64, s * 0.06); fillStroke();
      ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.18, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(-s * 0.34, s * 0.02, s * 0.68, s * 0.14);
      break;
    }
    case "shirt": {
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.4); ctx.lineTo(-s * 0.46, -s * 0.22); ctx.lineTo(-s * 0.34, -s * 0.02); ctx.lineTo(-s * 0.26, -s * 0.08);
      ctx.lineTo(-s * 0.26, s * 0.42); ctx.lineTo(s * 0.26, s * 0.42); ctx.lineTo(s * 0.26, -s * 0.08); ctx.lineTo(s * 0.34, -s * 0.02);
      ctx.lineTo(s * 0.46, -s * 0.22); ctx.lineTo(s * 0.16, -s * 0.4); ctx.quadraticCurveTo(0, -s * 0.26, -s * 0.16, -s * 0.4);
      ctx.closePath(); fillStroke();
      break;
    }
    case "sax": {
      ctx.strokeStyle = col; ctx.lineWidth = s * 0.16; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.44); ctx.lineTo(-s * 0.06, s * 0.05); ctx.quadraticCurveTo(0, s * 0.42, s * 0.26, s * 0.2); ctx.stroke();
      ctx.strokeStyle = ink; ctx.lineWidth = s * 0.04;
      ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.46); ctx.lineTo(s * 0.02, -s * 0.4); ctx.stroke();
      ctx.fillStyle = ink;
      for (const dy of [-0.2, -0.06, 0.08]) { ctx.beginPath(); ctx.arc(-s * 0.07, dy * s, s * 0.035, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case "taco": {
      ctx.fillStyle = "#fcd34d";
      ctx.beginPath(); ctx.arc(0, s * 0.18, s * 0.44, Math.PI, 0); ctx.closePath(); fillStroke();
      ctx.fillStyle = "#65a30d";
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-s * 0.32 + i * s * 0.16, s * 0.16 - (i % 2) * s * 0.05, s * 0.08, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#b45309"; ctx.fillRect(-s * 0.36, s * 0.1, s * 0.72, s * 0.08);
      break;
    }
    case "moon": {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2); fillStroke();
      ctx.fillStyle = "#312e81"; ctx.beginPath(); ctx.arc(s * 0.16, -s * 0.1, s * 0.36, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "bread": {
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.46, s * 0.3, 0, 0, Math.PI * 2); fillStroke();
      ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = s * 0.05;
      for (const dx of [-0.2, 0, 0.2]) { ctx.beginPath(); ctx.moveTo(dx * s - s * 0.06, -s * 0.1); ctx.lineTo(dx * s + s * 0.06, s * 0.16); ctx.stroke(); }
      break;
    }
    case "art": {
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.46, s * 0.36, -0.3, 0, Math.PI * 2); fillStroke();
      for (const [dx, dy, c] of [[-0.2, -0.08, "#ef4444"], [0.02, -0.16, "#3b82f6"], [0.2, -0.02, "#22c55e"], [-0.08, 0.12, "#f59e0b"]] as [number, number, string][]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.08, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

function shopTexture(def: ShopDef, aspect: number, vertical = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  if (vertical) { c.width = 256; c.height = Math.round(256 * aspect); }
  else { c.width = 1024; c.height = Math.round(1024 / aspect); }
  const ctx = c.getContext("2d")!;
  const W = c.width, H = c.height;
  // dark ink outer frame
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  const pad = Math.round(Math.min(W, H) * 0.06);
  ctx.fillStyle = def.bg;
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
  // inner accent border
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = Math.max(4, pad * 0.45);
  ctx.strokeRect(pad * 1.9, pad * 1.9, W - pad * 3.8, H - pad * 3.8);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const font = "'Segoe UI', 'Arial Black', Roboto, sans-serif";
  if (vertical) {
    // stacked characters / words running top to bottom
    const chars = def.name.replace(/ /g, "·").split("");
    const iconS = W * 0.62;
    drawShopIcon(ctx, def.icon, W / 2, pad * 2 + iconS * 0.55, iconS, def.accent, INK);
    const top = pad * 2 + iconS * 1.25;
    const avail = H - top - pad * 2;
    const step = avail / chars.length;
    let size = Math.min(step * 0.86, W * 0.6);
    ctx.font = "900 " + Math.round(size) + "px " + font;
    ctx.shadowColor = def.accent; ctx.shadowBlur = 18;
    ctx.fillStyle = def.fg;
    chars.forEach((ch, i) => ctx.fillText(ch, W / 2, top + step * (i + 0.5)));
  } else {
    const iconS = H * 0.62;
    const iconX = pad * 2 + iconS * 0.55;
    drawShopIcon(ctx, def.icon, iconX, H / 2, iconS, def.accent, INK);
    const textL = iconX + iconS * 0.62;
    const textR = W - pad * 2.4;
    const cx = (textL + textR) / 2;
    const maxW = textR - textL;
    let size = Math.round(H * 0.36);
    ctx.font = "900 " + size + "px " + font;
    while (ctx.measureText(def.name).width > maxW && size > 14) { size -= 3; ctx.font = "900 " + size + "px " + font; }
    ctx.shadowColor = def.accent; ctx.shadowBlur = 22;
    ctx.fillStyle = def.fg;
    ctx.fillText(def.name, cx, H * 0.42);
    ctx.shadowBlur = 8;
    let s2 = Math.round(H * 0.17);
    ctx.font = "800 " + s2 + "px " + font;
    while (ctx.measureText(def.sub).width > maxW && s2 > 10) { s2 -= 2; ctx.font = "800 " + s2 + "px " + font; }
    ctx.fillStyle = def.accent;
    ctx.fillText(def.sub, cx, H * 0.74);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Place a plane so it faces outward from the given face. */
function facePlane(tex: THREE.Texture, w: number, h: number, face: Face): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  if (face === "-z") m.rotation.y = Math.PI;
  else if (face === "+x") m.rotation.y = Math.PI / 2;
  else if (face === "-x") m.rotation.y = -Math.PI / 2;
  return m;
}

/** Offset helper: returns [x, z] moved outward from a face by d, and along the face by a. */
function faceOffset(face: Face, a: number, d: number): [number, number] {
  if (face === "+z") return [a, d];
  if (face === "-z") return [-a, -d];
  if (face === "+x") return [d, -a];
  return [-d, a];
}

/** Illuminated horizontal shop sign / billboard mounted on a facade. (x,z) = point on the wall surface. */
function facadeShopSign(g: THREE.Group, def: ShopDef, x: number, y: number, z: number, face: Face, w: number, h: number) {
  const horiz = face === "+z" || face === "-z";
  // warm glow halo behind the sign
  const [hx, hz] = faceOffset(face, 0, 0.04);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, h + 0.5), new THREE.MeshBasicMaterial({ color: def.accent, transparent: true, opacity: 0.22, depthWrite: false }));
  halo.position.set(x + hx, y, z + hz);
  if (face === "-z") halo.rotation.y = Math.PI; else if (face === "+x") halo.rotation.y = Math.PI / 2; else if (face === "-x") halo.rotation.y = -Math.PI / 2;
  g.add(halo);
  inkBox(g, horiz ? w + 0.22 : 0.16, h + 0.22, horiz ? 0.16 : w + 0.22, basic(INK), x + faceOffset(face, 0, 0.08)[0], y, z + faceOffset(face, 0, 0.08)[1]);
  const p = facePlane(shopTexture(def, w / h), w, h, face);
  const [px, pz] = faceOffset(face, 0, 0.18);
  p.position.set(x + px, y, z + pz);
  g.add(p);
  // little lamp hoods above the sign
  for (const a of [-w * 0.3, w * 0.3]) {
    const [lx, lz] = faceOffset(face, a, 0.3);
    box(g, horiz ? 0.34 : 0.3, 0.1, horiz ? 0.3 : 0.34, basic("#3b261c"), x + lx, y + h / 2 + 0.2, z + lz);
    const [bx, bz] = faceOffset(face, a, 0.36);
    box(g, 0.12, 0.08, 0.12, GLOW("#fde68a", 1.6), x + bx, y + h / 2 + 0.12, z + bz);
  }
}

/** Rooftop billboard on posts, facing the given direction. (x,z) = center on the roof. */
function rooftopBillboard(g: THREE.Group, def: ShopDef, x: number, y: number, z: number, face: Face, w: number, h: number, postH = 1.3) {
  const horiz = face === "+z" || face === "-z";
  for (const a of [-w * 0.34, w * 0.34]) {
    const [px, pz] = faceOffset(face, a, -0.12);
    inkBox(g, 0.16, postH + h * 0.5, 0.16, basic("#3b261c"), x + px, y + (postH + h * 0.5) / 2, z + pz, false);
  }
  const cy = y + postH + h / 2;
  inkBox(g, horiz ? w + 0.3 : 0.2, h + 0.3, horiz ? 0.2 : w + 0.3, basic(INK), x, cy, z);
  const tex = shopTexture(def, w / h);
  const p = facePlane(tex, w, h, face);
  const [ox, oz] = faceOffset(face, 0, 0.12);
  p.position.set(x + ox, cy, z + oz);
  g.add(p);
  // Non-flipped copy on the reverse face: PlaneGeometry rotated 180 deg already reads left-to-right!
  const backFace: Face = face === "+z" ? "-z" : face === "-z" ? "+z" : face === "+x" ? "-x" : "+x";
  const pb = facePlane(tex, w, h, backFace);
  const [bx, bz] = faceOffset(face, 0, -0.12);
  pb.position.set(x + bx, cy, z + bz);
  g.add(pb);
  // gooseneck billboard lights on top
  for (const a of [-w * 0.28, 0, w * 0.28]) {
    const [lx, lz] = faceOffset(face, a, 0.0);
    box(g, 0.08, 0.5, 0.08, basic(INK), x + lx, cy + h / 2 + 0.35, z + lz);
    const [fx, fz] = faceOffset(face, a, 0.3);
    box(g, 0.08, 0.08, 0.08, basic(INK), x + lx + (fx - lx) * 0.5, cy + h / 2 + 0.58, z + lz + (fz - lz) * 0.5);
    box(g, 0.3, 0.12, 0.22, GLOW("#fff7d6", 1.5), x + fx, cy + h / 2 + 0.5, z + fz);
  }
}

/** Tokyo-style vertical neon blade sign projecting sideways off a facade. */
function bladeSign(g: THREE.Group, def: ShopDef, x: number, y: number, z: number, face: Face, w = 1.25, h = 4.2) {
  const horiz = face === "+z" || face === "-z";
  const [bx, bz] = faceOffset(face, 0, w / 2 + 0.1);
  // bracket arms
  for (const dy of [h * 0.38, -h * 0.38]) {
    const [ax, az] = faceOffset(face, 0, w / 2 + 0.1);
    box(g, horiz ? 0.08 : w + 0.2, 0.08, horiz ? w + 0.2 : 0.08, basic(INK), x + ax, y + dy, z + az);
  }
  inkBox(g, horiz ? 0.2 : w + 0.16, h + 0.16, horiz ? w + 0.16 : 0.2, basic(INK), x + bx, y, z + bz);
  const tex = shopTexture(def, h / w, true);
  // blade faces are perpendicular to the wall: readable faces are ±x for z-walls, ±z for x-walls
  for (const side of [-1, 1]) {
    const bladeFace: Face = horiz ? (side > 0 ? "+x" : "-x") : (side > 0 ? "+z" : "-z");
    const p = facePlane(tex, w, h, bladeFace);
    const [sx, sz] = horiz ? [side * 0.12, 0] : [0, side * 0.12];
    p.position.set(x + bx + sx, y, z + bz + sz);
    g.add(p);
  }
}

/** Protruding balcony with railing, glowing sliding door and optional plant / string lights. */
function balcony(
  g: THREE.Group, x: number, y: number, z: number, face: Face, width: number,
  style: CityId, railCol: string, doorCol: string, accent = 0
) {
  const horiz = face === "+z" || face === "-z";
  const depth = 0.95;
  const put = (a: number, d: number): [number, number] => { const [ox, oz] = faceOffset(face, a, d); return [x + ox, z + oz]; };
  const dims = (along: number, thick: number): [number, number] => (horiz ? [along, thick] : [thick, along]);
  // glowing sliding glass door behind the balcony
  {
    const [dx, dz] = put(0, 0.04);
    const [dw, dd] = dims(width * 0.62, 0.05);
    box(g, dw + (horiz ? 0.12 : 0), 1.55, dd + (horiz ? 0 : 0.12), basic(INK), dx, y + 0.78, dz);
    box(g, dw, 1.45, dd, GLOW(doorCol, 1.1), dx, y + 0.76, dz + (horiz ? (face === "+z" ? 0.02 : -0.02) : 0), );
    const [mx, mz] = put(0, 0.08);
    box(g, horiz ? 0.05 : 0.06, 1.45, horiz ? 0.06 : 0.05, basic(INK), mx, y + 0.76, mz);
  }
  // balcony slab
  {
    const [sx, sz] = put(0, depth / 2);
    const [sw, sd] = dims(width, depth);
    inkBox(g, sw, 0.14, sd, basic(style === "cdmx" ? "#c98a5a" : "#6b7280"), sx, y - 0.02, sz);
  }
  const railH = style === "cdmx" ? 0.78 : 0.72;
  const front = depth - 0.05;
  if (style === "tokyo") {
    // frosted glass balcony panel with slim metal frame
    const [fx, fz] = put(0, front);
    const [fw, fd] = dims(width - 0.06, 0.05);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(fw, railH, fd), new THREE.MeshBasicMaterial({ color: railCol, transparent: true, opacity: 0.62 }));
    glass.position.set(fx, y + railH / 2, fz);
    g.add(glass);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), inkLineMat); e.position.copy(glass.position); g.add(e);
    box(g, horiz ? width : 0.08, 0.07, horiz ? 0.08 : width, basic(INK), fx, y + railH + 0.02, fz);
    for (const s of [-1, 1]) {
      const [cx, cz] = put(s * (width / 2 - 0.03), depth / 2);
      const [cw, cd] = dims(0.05, depth);
      const sg = new THREE.Mesh(new THREE.BoxGeometry(cw, railH, cd), new THREE.MeshBasicMaterial({ color: railCol, transparent: true, opacity: 0.62 }));
      sg.position.set(cx, y + railH / 2, cz); g.add(sg);
    }
  } else {
    // metal (NYC) or wrought-iron (CDMX) balusters
    const n = Math.max(4, Math.round(width / 0.28));
    for (let i = 0; i <= n; i++) {
      const a = -width / 2 + (i * width) / n;
      const [bx, bz] = put(a, front);
      box(g, 0.045, railH, 0.045, basic(railCol), bx, y + railH / 2, bz);
      if (style === "cdmx" && i % 2 === 1) {
        const curl = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 4, 8), basic(railCol));
        curl.position.set(bx, y + railH * 0.55, bz);
        if (!horiz) curl.rotation.y = Math.PI / 2;
        g.add(curl);
      }
    }
    for (const s of [-1, 1]) {
      const n2 = 3;
      for (let i = 1; i <= n2; i++) {
        const [bx, bz] = put(s * (width / 2), (i * depth) / n2);
        box(g, 0.045, railH, 0.045, basic(railCol), bx, y + railH / 2, bz);
      }
      const [rx, rz] = put(s * (width / 2), depth / 2);
      const [rw, rd] = dims(0.07, depth);
      box(g, rw, 0.07, rd, basic(railCol), rx, y + railH + 0.02, rz);
    }
    const [fx, fz] = put(0, front);
    const [fw, fd] = dims(width + 0.06, 0.07);
    box(g, fw, 0.07, fd, basic(railCol), fx, y + railH + 0.02, fz);
    if (style === "nyc") {
      const [mx, mz] = put(0, front);
      box(g, horiz ? width : 0.04, 0.04, horiz ? 0.04 : width, basic(railCol), mx, y + railH * 0.5, mz);
    }
  }
  // accents: potted plant / flower box / string lights
  if (accent === 1 || style === "cdmx") {
    const [px, pz] = put(width * 0.28, front + 0.08);
    const [pw, pd] = dims(style === "cdmx" ? width * 0.42 : 0.5, 0.26);
    box(g, pw, 0.22, pd, basic(style === "cdmx" ? "#b45309" : "#7c5234"), px, y + railH * 0.62, pz);
    const flowers = style === "cdmx" ? ["#f472b6", "#fb7185", "#fde047", "#f472b6"] : ["#4ade80"];
    const cnt = style === "cdmx" ? 4 : 1;
    for (let k = 0; k < cnt; k++) {
      const [fx, fz] = put(width * 0.28 + (k - (cnt - 1) / 2) * 0.2, front + 0.08);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(style === "cdmx" ? 0.13 : 0.26, 7, 6), basic(k % 2 ? flowers[k % flowers.length] : (style === "cdmx" ? flowers[k % flowers.length] : "#4ade80")));
      leaf.position.set(fx, y + railH * 0.62 + 0.24, fz);
      if (style !== "cdmx") leaf.scale.set(1, 1.2, 1);
      g.add(leaf);
    }
    if (style !== "cdmx") {
      const [lx, lz] = put(-width * 0.3, depth * 0.55);
      cyl(g, 0.16, 0.12, 0.22, basic("#b45309"), lx, y + 0.16, lz, 8);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 6), basic("#4d9a4a"));
      bush.position.set(lx, y + 0.5, lz); g.add(bush);
    }
  } else if (accent === 2) {
    // tiny warm string lights draped along the railing
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = -width / 2 + ((k + 0.5) * width) / n;
      const [bx, bz] = put(a, front + 0.04);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), GLOW(k % 2 ? "#fde68a" : "#fdba74", 1.6));
      b.position.set(bx, y + railH - 0.1 - Math.sin((k / (n - 1)) * Math.PI) * 0.12, bz);
      g.add(b);
    }
  }
}

/** Exterior AC compressor unit with fan grille, tucked beside a window. */
function acUnit(g: THREE.Group, x: number, y: number, z: number, face: Face) {
  const horiz = face === "+z" || face === "-z";
  const [ox, oz] = faceOffset(face, 0, 0.26);
  inkBox(g, horiz ? 0.78 : 0.5, 0.56, horiz ? 0.5 : 0.78, basic("#d6d3d1"), x + ox, y, z + oz);
  const [fx, fz] = faceOffset(face, 0, 0.52);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), basic("#57534e"));
  fan.position.set(x + fx, y, z + fz);
  if (face === "-z") fan.rotation.y = Math.PI; else if (face === "+x") fan.rotation.y = Math.PI / 2; else if (face === "-x") fan.rotation.y = -Math.PI / 2;
  g.add(fan);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 12), basic(INK));
  ring.position.copy(fan.position); ring.rotation.copy(fan.rotation); g.add(ring);
  for (const a of [-0.26, 0.26]) {
    const [bx, bz] = faceOffset(face, a, 0.12);
    box(g, 0.05, 0.05, 0.24, basic(INK), x + bx, y - 0.32, z + bz);
  }
}

/** Striped canvas awning over a window / shopfront. */
function awning(g: THREE.Group, x: number, y: number, z: number, face: Face, width: number, colA: string, colB: string) {
  const horiz = face === "+z" || face === "-z";
  const stripes = Math.max(4, Math.round(width / 0.42));
  const sw = width / stripes;
  for (let i = 0; i < stripes; i++) {
    const a = -width / 2 + (i + 0.5) * sw;
    const [ox, oz] = faceOffset(face, a, 0.42);
    const m = basic(i % 2 ? colA : colB);
    const top = box(g, horiz ? sw + 0.01 : 0.84, 0.06, horiz ? 0.84 : sw + 0.01, m, x + ox, y - 0.2, z + oz);
    top.rotation[horiz ? "x" : "z"] = horiz ? (face === "+z" ? 0.42 : -0.42) : (face === "+x" ? -0.42 : 0.42);
    const [fx, fz] = faceOffset(face, a, 0.8);
    box(g, horiz ? sw + 0.01 : 0.05, 0.26, horiz ? 0.05 : sw + 0.01, m, x + fx, y - 0.5, z + fz);
  }
  const [ex, ez] = faceOffset(face, 0, 0.82);
  box(g, horiz ? width + 0.04 : 0.03, 0.03, horiz ? 0.03 : width + 0.04, basic(INK), x + ex, y - 0.63, z + ez);
}

/** NYC iron fire escape: zig-zag stairs between balcony landings on a brick facade. */
function fireEscape(g: THREE.Group, x: number, z: number, face: Face, yTop: number, floors: number, floorH = 1.25) {
  const horiz = face === "+z" || face === "-z";
  const iron = basic("#1f1a1a");
  const put = (a: number, d: number): [number, number] => { const [ox, oz] = faceOffset(face, a, d); return [x + ox, z + oz]; };
  const dims = (along: number, thick: number): [number, number] => (horiz ? [along, thick] : [thick, along]);
  const lw = 2.3, ld = 0.8;
  for (let f = 0; f < floors; f++) {
    const y = yTop - f * floorH;
    const [sx, sz] = put(0, ld / 2);
    const [sw, sd] = dims(lw, ld);
    box(g, sw, 0.07, sd, iron, sx, y, sz);
    // landing railings
    const [fx, fz] = put(0, ld - 0.03);
    box(g, horiz ? lw : 0.04, 0.05, horiz ? 0.04 : lw, iron, fx, y + 0.62, fz);
    for (let k = 0; k <= 6; k++) {
      const [bx, bz] = put(-lw / 2 + (k * lw) / 6, ld - 0.03);
      box(g, 0.035, 0.62, 0.035, iron, bx, y + 0.31, bz);
    }
    for (const s of [-1, 1]) {
      const [rx, rz] = put(s * lw / 2, ld / 2);
      const [rw, rd] = dims(0.04, ld);
      box(g, rw, 0.05, rd, iron, rx, y + 0.62, rz);
      for (let k = 1; k <= 2; k++) {
        const [bx, bz] = put(s * lw / 2, (k * ld) / 2);
        box(g, 0.035, 0.62, 0.035, iron, bx, y + 0.31, bz);
      }
    }
    if (f < floors - 1) {
      // diagonal stair run alternating direction each floor
      const dir = f % 2 === 0 ? 1 : -1;
      const steps = 5;
      for (let k = 0; k < steps; k++) {
        const a = dir * (-lw * 0.32 + (k * lw * 0.64) / (steps - 1));
        const [tx, tz] = put(a, ld * 0.55);
        box(g, horiz ? 0.34 : 0.5, 0.05, horiz ? 0.5 : 0.34, iron, tx, y - ((k + 1) * floorH) / (steps + 1), tz);
      }
      const [r1x, r1z] = put(-dir * lw * 0.36, ld * 0.82);
      const [r2x, r2z] = put(dir * lw * 0.36, ld * 0.82);
      const len = Math.hypot(lw * 0.72, floorH);
      const rail = box(g, len, 0.04, 0.04, iron, (r1x + r2x) / 2, y - floorH / 2 + 0.55, (r1z + r2z) / 2);
      const ang = Math.atan2(floorH, lw * 0.72);
      if (horiz) rail.rotation.z = dir * ang; else rail.rotation.x = -dir * ang;
    }
  }
}

function hvacBox(g: THREE.Group, x: number, y: number, z: number, s = 1) {
  inkBox(g, 1.3 * s, 0.8 * s, 1.0 * s, basic("#9ca3af"), x, y + 0.4 * s, z);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.3 * s, 12), basic("#4b5563"));
  fan.rotation.x = -Math.PI / 2;
  fan.position.set(x, y + 0.81 * s, z);
  g.add(fan);
}

function satelliteDish(g: THREE.Group, x: number, y: number, z: number) {
  cyl(g, 0.04, 0.05, 0.6, basic(INK), x, y + 0.3, z, 6);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshBasicMaterial({ color: "#e5e7eb", side: THREE.DoubleSide }));
  dish.position.set(x, y + 0.62, z);
  dish.rotation.x = -0.9;
  g.add(dish);
}

function cornice(g: THREE.Group, x: number, y: number, z: number, face: Face, span: number, col: string) {
  const horiz = face === "+z" || face === "-z";
  const [ox, oz] = faceOffset(face, 0, 0.14);
  inkBox(g, horiz ? span + 0.3 : 0.28, 0.26, horiz ? 0.28 : span + 0.3, basic(col), x + ox, y, z + oz);
}

function pilasters(g: THREE.Group, x: number, z: number, face: Face, span: number, y0: number, y1: number, col: string) {
  const horiz = face === "+z" || face === "-z";
  const n = Math.max(2, Math.round(span / 1.6));
  for (let i = 0; i <= n; i++) {
    const a = -span / 2 + (i * span) / n;
    const [ox, oz] = faceOffset(face, a, 0.06);
    box(g, horiz ? 0.14 : 0.1, y1 - y0, horiz ? 0.1 : 0.14, basic(col), x + ox, (y0 + y1) / 2, z + oz);
  }
}



function enrichRooftopCityscape(root: THREE.Group, city: CityId) {
  const shops = CITY_SHOPS[city];
  const S = (i: number) => shops[((i % shops.length) + shops.length) % shops.length];
  const trim = city === "tokyo" ? "#8b93b8" : city === "nyc" ? "#d6c3a5" : "#f5e6c8";
  const rail = city === "tokyo" ? "#bfe3ee" : city === "nyc" ? "#1f1a1a" : "#1c1917";
  const door = city === "cdmx" ? "#fde68a" : "#fcd9a0";
  const corniceCol = city === "tokyo" ? "#a5b4d4" : city === "nyc" ? "#e7d7bd" : "#f8e3b0";
  const tileCols = ["#14b8a6", "#f59e0b", "#2563eb", "#f8fafc"];

  interface T { x: number; z: number; w: number; d: number; top: number }
  const back: T[] = [];
  const backTops = city === "nyc" ? [9, 4, 14, 6, 11, 3, 16, 7, 12, 5, 13, 8]
    : city === "tokyo" ? [8, 3, 12, 5, 10, 2, 14, 6, 11, 4, 9, 7]
      : [5, 2, 8, 3, 6, 1.5, 9, 4, 7, 2.5, 6, 3.5];
  backTops.forEach((top, i) => back.push({ x: -16 + i * 6.4, z: -22.2 - (i % 2) * 1.4, w: 4.6 + (i % 3) * 0.5, d: 4.6, top }));
  const left: T[] = [];
  for (let i = 0; i < 9; i++) left.push({ x: -20.5 - (i % 2) * 1.5, z: -12 + i * 7.4, w: 4.6, d: 5.2, top: (city === "cdmx" ? 3 : 5) + ((i * 7) % 9) });

  const decorate = (t: T, face: Face, i: number, signIdx: number, opts: { billboard?: boolean; blade?: boolean; fire?: boolean }) => {
    const horiz = face === "+z" || face === "-z";
    const span = horiz ? t.w : t.d;
    const wallD = horiz ? t.d : t.w;
    const [ox, oz] = faceOffset(face, 0, wallD / 2);
    const fx = t.x + ox, fz = t.z + oz;
    const along = (a: number): [number, number] => { const [ax, az] = faceOffset(face, a, 0); return [fx + ax, fz + az]; };
    const bottom = -11.5;
    const rows: number[] = [];
    for (let y = t.top - 1.0; y > bottom + 0.6; y -= 1.25) rows.push(y);

    // cornice band just under the roof lip + pilasters on alternating towers
    cornice(root, fx, t.top - 0.32, fz, face, span, corniceCol);
    if (i % 2 === 0) pilasters(root, fx, fz, face, span - 0.3, Math.max(bottom + 0.5, t.top - 12), t.top - 0.5, trim);
    if (city === "cdmx") {
      // colorful tile trim band under the cornice
      const [tx, tz] = faceOffset(face, 0, 0.05);
      box(root, horiz ? span : 0.06, 0.22, horiz ? 0.06 : span, basic(tileCols[i % tileCols.length]), fx + tx, t.top - 0.72, fz + tz);
    }

    // facade shop sign on an upper floor (below the cornice)
    const signY = t.top - 2.35;
    if (opts.blade) {
      const [bx, bz] = along(span / 2 - 0.35);
      bladeSign(root, S(signIdx), bx, signY - 0.6, bz, face, 1.2, 4.0);
    } else {
      facadeShopSign(root, S(signIdx), fx, signY, fz, face, Math.min(span - 0.5, 4.3), 1.25);
    }

    // balconies on several floors below the sign
    const balcRows = rows.filter((y) => y < signY - 1.3 && y > -12);
    balcRows.forEach((y, k) => {
      if ((k + i) % 2 === 1 && city !== "cdmx") return;
      if (city === "cdmx" && (k + i) % 3 === 2) return;
      const a = ((k + i) % 2 === 0 ? -1 : 1) * span * 0.2;
      const [bx, bz] = along(a);
      balcony(root, bx, y - 0.36, bz, face, Math.min(2.3, span * 0.46), city, rail, door, (k + i) % 3);
    });

    // AC units tucked beside windows
    rows.filter((y) => y < signY - 1.0 && y > -13).forEach((y, k) => {
      if ((k + i) % 2 === 0) return;
      const [ax, az] = along(-span * 0.36);
      acUnit(root, ax, y - 0.42, az, face);
    });

    // striped awnings over a mid-level window row
    const awRow = rows.find((y) => y < -1.2 && y > -6);
    if (awRow !== undefined && i % 2 === (city === "nyc" ? 1 : 0)) {
      const [ax, az] = along(span * 0.18);
      const cols: [string, string] = city === "tokyo" ? ["#f43f5e", "#fff1f2"] : city === "nyc" ? ["#166534", "#fef9c3"] : ["#ea580c", "#fef3c7"];
      awning(root, ax, awRow + 0.42, az, face, Math.min(2.4, span * 0.5), cols[0], cols[1]);
    }

    if (opts.fire) fireEscape(root, fx + faceOffset(face, span * 0.02, 0)[0], fz + faceOffset(face, span * 0.02, 0)[1], face, t.top - 4.3, 6);

    // rooftop details
    if (opts.billboard) {
      rooftopBillboard(root, S(signIdx + 3), t.x, t.top + 0.2, t.z + (horiz ? 0.4 : 0), face, Math.min(span + 0.6, 5.2), 1.9, 1.1);
    } else {
      if (i % 3 === 0) hvacBox(root, t.x - t.w * 0.22, t.top + 0.2, t.z - t.d * 0.15, 0.9);
      if (i % 3 === 1) satelliteDish(root, t.x + t.w * 0.25, t.top + 0.2, t.z - t.d * 0.2);
      if (city === "tokyo" && i % 3 === 2) antenna(root, t.x, t.top + 0.2, t.z, 2.6);
      if (city === "cdmx") {
        // rooftop terracotta planters + small pergola overhang
        for (let k = 0; k < 3; k++) {
          const px = t.x - 1.4 + k * 1.4;
          cyl(root, 0.26, 0.2, 0.4, basic("#b45309"), px, t.top + 0.42, t.z + t.d * 0.3, 8);
          const bush = new THREE.Mesh(new THREE.SphereGeometry(0.34, 7, 6), basic(k % 2 ? "#4d9a4a" : "#65a30d"));
          bush.position.set(px, t.top + 0.86, t.z + t.d * 0.3);
          root.add(bush);
        }
        if (i % 2 === 1) {
          for (const [px, pz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.0], [1.6, 1.0]]) box(root, 0.12, 1.6, 0.12, basic("#6b3e1e"), t.x + px, t.top + 1.0, t.z + pz);
          for (let k = 0; k <= 5; k++) box(root, 0.1, 0.1, 2.8, basic("#8a5a36"), t.x - 1.8 + k * 0.72, t.top + 1.85, t.z - 0.1);
        }
      }
    }
    if (city === "cdmx" && i % 3 === 2 && !opts.billboard) {
      // sloped terracotta tiled roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(t.w, t.d) * 0.72, 1.5, 4), basic("#b4532a"));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(t.w / Math.max(t.w, t.d), 1, t.d / Math.max(t.w, t.d));
      roof.position.set(t.x, t.top + 0.95, t.z);
      root.add(roof);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(roof.geometry), inkLineMat);
      e.rotation.copy(roof.rotation); e.scale.copy(roof.scale); e.position.copy(roof.position);
      root.add(e);
    }
  };

  back.forEach((t, i) => {
    decorate(t, "+z", i, i, {
      billboard: i % 3 === 1,
      blade: city === "tokyo" && i % 2 === 0,
      fire: city === "nyc" && i % 2 === 0
    });
  });
  left.forEach((t, i) => {
    if (i === 0) return;
    decorate(t, "+x", i + 2, i + 2, {
      billboard: i % 3 === 2,
      blade: city === "tokyo" && i % 2 === 1,
      fire: city === "nyc" && i % 2 === 1
    });
  });

  // ── Host skyscraper facade dropping below the deck (+x right face, +z front face) ──
  const HX = 50.2, HZ = 50.2;
  for (const face of ["+x", "+z"] as Face[]) {
    const horiz = face === "+z";
    const base = face === "+x" ? { x: HX, z: 24.5 } : { x: 24.5, z: HZ };
    const at = (a: number, d = 0): [number, number] => { const [ox, oz] = faceOffset(face, a, d); return [base.x + ox, base.z + oz]; };
    for (const y of [-1.3, -8.2, -13.6]) {
      const [cx, cz] = at(0, 0.0);
      cornice(root, cx, y, cz, face, 49, corniceCol);
    }
    if (city === "cdmx") {
      const [tx, tz] = at(0, 0.05);
      box(root, horiz ? 49 : 0.06, 0.26, horiz ? 0.06 : 49, basic("#14b8a6"), tx, -1.68, tz);
    }
    // venue shop billboards high on the host facade, in the band visible just below the deck edge
    const signs: [number, number, number][] = face === "+x" ? [[-21.5, -4.3, 0], [-11.5, -4.3, 1]] : [[19, -4.3, 3], [9.5, -4.3, 4]];
    for (const [a, y, si] of signs) {
      const [sx, sz] = at(a);
      facadeShopSign(root, S(si), sx, y, sz, face, 6.4, 2.3);
    }
    if (city === "tokyo") {
      const [bx, bz] = at(face === "+x" ? -16.5 : 14.2);
      bladeSign(root, S(face === "+x" ? 5 : 2), bx, -4.4, bz, face, 1.3, 4.2);
    }
    const rowsHost: number[] = [];
    for (let y = -0.35 - 1.0; y > -19; y -= 1.25) rowsHost.push(y);
    const visA: number[] = face === "+x" ? [-25, -16.5, -8, -2, 6] : [22, 14, 6, -2];
    rowsHost.forEach((y, k) => {
      if (y > -6.4 && y < -1.6) return;
      visA.forEach((a, j) => {
        if ((k + j) % 2 !== 0) return;
        const [bx, bz] = at(a);
        balcony(root, bx, y - 0.36, bz, face, 2.6, city, rail, door, (k + j) % 3);
      });
    });
    rowsHost.forEach((y, k) => {
      if (k % 2 === 0 || (y > -6.4 && y < -1.6)) return;
      for (const a of (face === "+x" ? [-20.5, -12.5, -4.5] : [18, 10, 2])) {
        const [ax, az] = at(a);
        acUnit(root, ax, y - 0.42, az, face);
      }
    });
    if (city === "nyc") {
      for (const a of (face === "+x" ? [-16.5, -5] : [15, 4])) {
        const [ex, ez] = at(a);
        fireEscape(root, ex, ez, face, -8.6, 5);
      }
    }
    if (city !== "tokyo") {
      const cols: [string, string] = city === "nyc" ? ["#166534", "#fef9c3"] : ["#ea580c", "#fef3c7"];
      for (const a of (face === "+x" ? [-24, -7] : [21, 5])) {
        const [ax, az] = at(a);
        awning(root, ax, -7.6, az, face, 3.0, cols[0], cols[1]);
      }
    }
  }

  // ── Venue perimeter shop signs: mounted on the venue's own outer parapet walls, facing out over the city ──
  {
    const parapets: [Face, number, number, number][] = [
      ["+x", 50.25, 38.5, 2],
      ["+x", 50.25, 46.5, 5],
      ["+z", 40.5, 50.25, 3],
      ["+z", 30.5, 50.25, 4]
    ];
    for (const [face, x, z, si] of parapets) {
      const horiz = face === "+z";
      facadeShopSign(root, S(si), x, -0.55, z, face, 5.6, 1.7);
      for (const a of [-2.2, 2.2]) {
        const [ox, oz] = faceOffset(face, a, -0.1);
        box(root, horiz ? 0.1 : 0.3, 0.1, horiz ? 0.3 : 0.1, basic(INK), x + ox, 0.25, z + oz);
      }
    }
  }

  // Cohesive rooftop skyline details only — zero random street-shop billboards on the rooftop deck!
  // NYC classic wooden rooftop water towers belong on neighboring Manhattan penthouse roofs, never blocking the deck.
  if (city === "nyc") {
    waterTower(root, -2.5, 0.5, -6.2);
    waterTower(root, 48.5, 0.5, -6.8);
  }
}


function buildRooftopCityscape(g: THREE.Group, city: "tokyo" | "nyc" | "cdmx") {
  const root = new THREE.Group();
  root.name = "rooftop-cityscape-" + city;
  g.add(root);

  // Sky backdrop planes far behind the back (-z) and left (-x) city (extended deep past camera LOS!)
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture(city), side: THREE.DoubleSide, fog: false });
  const skyBack = new THREE.Mesh(new THREE.PlaneGeometry(280, 150), skyMat);
  skyBack.position.set(25, 2, -42);
  root.add(skyBack);
  const skyLeft = new THREE.Mesh(new THREE.PlaneGeometry(280, 150), skyMat);
  skyLeft.rotation.y = Math.PI / 2;
  skyLeft.position.set(-42, 2, 25);
  root.add(skyLeft);

  // Deep twilight shadow basin far below the camera's line of sight (y = -58.5)
  const groundCol = city === "cdmx" ? "#2c1d33" : "#121329";
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), basic(groundCol));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(25, -58.5, 25);
  root.add(ground);

  // ── The skyscraper the venue sits on: facade plunging smoothly down past the camera's line of sight (y = -58) ──
  const facade = city === "tokyo"
    ? { wall: "#2b3358", side: "#1d2340", winA: "#fde68a", winB: "#67e8f9", accent: "#22d3ee", accent2: "#f43f5e" }
    : city === "nyc"
      ? { wall: "#8e4f3a", side: "#6b3a2b", winA: "#fde68a", winB: "#fbbf24", accent: "#fbbf24", accent2: "#a855f7" }
      : { wall: "#b5623f", side: "#8a472c", winA: "#fde68a", winB: "#fdba74", accent: "#f59e0b", accent2: "#14b8a6" };
  const TOP = -0.35;
  const BOT = -58;
  cityTower(root, {
    x: 24.5, z: 24.5, w: 51.4, d: 51.4, top: TOP, bottom: BOT,
    wall: facade.wall, side: facade.side, winA: facade.winA, winB: facade.winB, seed: 2, city,
    faces: ["+x", "+z", "-x", "-z"]
  });
  // Thick parapet slab + overhanging roof ledge around the deck edge
  const slabMat = basic(city === "cdmx" ? "#c98a5a" : "#4b5166");
  for (const [w, d, x, z] of [[52.6, 1.0, 24.5, -0.75], [52.6, 1.0, 24.5, 49.75], [1.0, 50.6, -0.75, 24.5], [1.0, 50.6, 49.75, 24.5]] as number[][]) {
    inkBox(root, w, 0.55, d, slabMat, x, -0.2, z);
  }
  // Corner pilasters + glowing vertical accent strips + perimeter uplights
  for (const [cx, cz] of [[-0.9, -0.9], [49.9, -0.9], [-0.9, 49.9], [49.9, 49.9]]) {
    inkBox(root, 1.1, TOP - BOT, 1.1, basic(facade.side), cx, (TOP + BOT) / 2, cz);
  }
  for (let i = 0; i <= 8; i++) {
    const t = 2 + i * 5.6;
    box(root, 0.16, TOP - BOT - 1, 0.08, basic(i % 2 ? facade.accent : facade.accent2), 50.25, (TOP + BOT) / 2 - 0.3, t);
    box(root, 0.08, TOP - BOT - 1, 0.16, basic(i % 2 ? facade.accent2 : facade.accent), t, (TOP + BOT) / 2 - 0.3, 50.25);
  }
  const upMat = GLOW(facade.accent, 1.6);
  for (let i = 0; i < 12; i++) {
    const t = 1 + i * 4.3;
    box(root, 0.5, 0.18, 0.12, upMat, 50.3, -0.75, t);
    box(root, 0.12, 0.18, 0.5, upMat, t, -0.75, 50.3);
    box(root, 0.5, 0.18, 0.12, upMat, -0.8, -0.75, t);
    box(root, 0.12, 0.18, 0.5, upMat, t, -0.75, -0.8);
  }

  // ── Surrounding city ──
  const pal = city === "tokyo"
    ? { walls: ["#3b3f7a", "#4a3d80", "#2f4a7a", "#533a78", "#374a86"], side: "#23264f", winA: "#fde68a", winB: "#67e8f9" }
    : city === "nyc"
      ? { walls: ["#9a5640", "#7d4636", "#56627a", "#a3654a", "#4b5568"], side: "#3a2a2a", winA: "#fde68a", winB: "#fcd34d" }
      : { walls: ["#c46a45", "#d08a5a", "#4f8aa8", "#b5566a", "#c9a06a"], side: "#6e3b2a", winA: "#fef3c7", winB: "#fde68a" };

  const tower = (x: number, z: number, w: number, d: number, top: number, seed: number, faces: CityTowerOpts["faces"], bottom = -58) => {
    cityTower(root, {
      x, z, w, d, top, bottom,
      wall: pal.walls[seed % pal.walls.length],
      side: pal.side, winA: pal.winA, winB: pal.winB, seed, city, faces
    });
  };

  // Back (-z) row across the street chasm: varied heights, several rising above the deck
  const backTops = city === "nyc" ? [9, 4, 14, 6, 11, 3, 16, 7, 12, 5, 13, 8]
    : city === "tokyo" ? [8, 3, 12, 5, 10, 2, 14, 6, 11, 4, 9, 7]
      : [5, 2, 8, 3, 6, 1.5, 9, 4, 7, 2.5, 6, 3.5];
  backTops.forEach((top, i) => {
    const x = -16 + i * 6.4;
    const z = -22.2 - (i % 2) * 1.4;
    const w = 4.6 + (i % 3) * 0.5;
    tower(x, z, w, 4.6, top, i, ["+z", "+x"]);
    if (city === "nyc") {
      if (top >= 11) {
        inkBox(root, w * 0.7, 2.4, 3.2, basic(pal.walls[i % pal.walls.length]), x, top + 1.3, z);
        inkBox(root, w * 0.42, 2.0, 2.0, basic(pal.walls[i % pal.walls.length]), x, top + 3.4, z);
        cyl(root, 0.06, 0.14, 3.2, basic(INK), x, top + 6.0, z, 6);
      }
      if (i % 2 === 1) waterTower(root, x + 0.6, top + 0.2, z);
    } else if (city === "tokyo") {
      if (top >= 9) antenna(root, x, top + 0.2, z, 3.2);
      if (i % 2 === 0) {
        const cols = ["#f43f5e", "#22d3ee", "#a855f7", "#fbbf24"];
        const labels = ["渋谷", "東京", "音楽", "屋上", "夜音", "空"];
        verticalSign(root, labels[i % labels.length], cols[i % cols.length], x + w / 2 - 0.9, top - 3.2, z + 2.36, "+z", 1.1, 3.8);
      }
      // vibrant glowing neon accent strip on tower edge
      box(root, 0.18, Math.max(2, top + 11.0), 0.10, GLOW(i % 2 ? "#f43f5e" : "#22d3ee", 2.0), x - w / 2 + 0.2, (top - 11.5) / 2, z + 2.36);
    } else {
      if (i % 3 === 1) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), basic("#b5562f"));
        dome.position.set(x, top + 0.2, z);
        root.add(dome);
      }
      if (i % 2 === 0) {
        // papel picado garland strung across the neighboring rooftop
        const cols = ["#f472b6", "#facc15", "#34d399", "#60a5fa", "#fb923c"];
        for (let k = 0; k < 6; k++) box(root, 0.5, 0.6, 0.04, basic(cols[(k + i) % cols.length]), x - 1.8 + k * 0.72, top + 1.2 - Math.sin((k / 5) * Math.PI) * 0.3, z + 1.6);
        box(root, 4.2, 0.04, 0.04, basic(INK), x, top + 1.55, z + 1.6);
      }
    }
  });

  // Far back row (hazy, taller) for layered depth behind the wide street canyon
  for (let i = 0; i < 11; i++) {
    const x = -18 + i * 7.6;
    const top = (city === "nyc" ? 15 : city === "tokyo" ? 13 : 9) + ((i * 5) % 7);
    tower(x, -31.5 - (i % 2) * 2.5, 5.6, 5, top, i + 3, ["+z"], -58);
    if (city === "nyc" && i % 3 === 0) cyl(root, 0.06, 0.14, 4, basic(INK), x, top + 2.2, -31.5 - (i % 2) * 2.5, 6);
  }

  // Left (-x) flank across the wide ground-level cross-avenue
  for (let i = 0; i < 9; i++) {
    const z = -12 + i * 7.4;
    const top = (city === "cdmx" ? 3 : 5) + ((i * 7) % 9);
    tower(-20.5 - (i % 2) * 1.5, z, 4.6, 5.2, top, i + 7, ["+x", "+z"]);
    if (city === "nyc" && i % 2 === 0) waterTower(root, -20.5 - (i % 2) * 1.5, top + 0.2, z);
    if (city === "tokyo" && i % 3 === 0) verticalSign(root, ["東京", "音楽", "夜音"][i % 3], "#22d3ee", -18.15 - (i % 2) * 1.5, top - 3, z, "+x");
  }

  // Right (+x) side: lower neighboring rooftops beyond our facade, set further out so the
  // plunging facade of our own skyscraper stays visible beside them
  for (let i = 0; i < 6; i++) {
    const z = -4 + i * 10;
    const top = -3.2 - (i % 3) * 1.1;
    tower(68 + (i % 2) * 2, z, 7, 7.5, top, i + 11, ["-x", "+z"]);
    if (city === "nyc") waterTower(root, 68 + (i % 2) * 2, top + 0.2, z);
    if (city === "tokyo") box(root, 1.2, 0.7, 0.9, basic("#cbd5e1"), 68.5 + (i % 2) * 2, top + 0.55, z + 1);
  }

  // Tokyo helipad on a neighboring back rooftop
  if (city === "tokyo") {
    const hx = 16.0, hz = -23.6, hy = 5.25;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.08, 24), basic("#1f2937"));
    pad.position.set(hx, hy, hz);
    root.add(pad);
    box(root, 0.25, 0.04, 1.6, basic("#f8fafc"), hx - 0.5, hy + 0.06, hz);
    box(root, 0.25, 0.04, 1.6, basic("#f8fafc"), hx + 0.5, hy + 0.06, hz);
    box(root, 1.2, 0.04, 0.25, basic("#f8fafc"), hx, hy + 0.06, hz);
  }

  // NYC distant bridge lights along the horizon behind the far skyline
  if (city === "nyc") {
    for (let i = 0; i < 40; i++) {
      const x = -20 + i * 2.4;
      const y = 9 + Math.sin((i / 39) * Math.PI * 2) * 1.6;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), GLOW("#fde68a", 1.6));
      b.position.set(x, y, -30);
      root.add(b);
    }
    for (const bx of [-8, 28, 64]) inkBox(root, 1.2, 16, 1.2, basic("#2a2438"), bx, 8, -30);
  }

  enrichRooftopCityscape(root, city);

  // CDMX twinkling hillside city lights on the horizon
  if (city === "cdmx") {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), basic("#3b2450"));
    hill.scale.set(1.6, 0.22, 0.2);
    hill.position.set(25, -2, -34);
    root.add(hill);
    for (let i = 0; i < 90; i++) {
      const x = -30 + ((i * 17) % 120);
      const y = 1 + ((i * 7) % 9) * 0.7;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), GLOW(i % 3 ? "#fde68a" : "#fb923c", 1.5));
      b.position.set(x, y, -31);
      root.add(b);
    }
  }
}

function buildRooftop(g: THREE.Group, st: RooftopStyle, city: "tokyo" | "nyc" | "cdmx") {
  buildRooftopCityscape(g, city);
  const curbMat = M(st.curb, { roughness: 0.82 });
  const capMat = M(st.coping, { roughness: 0.72 });
  const inkMat = M(st.inkFrame, { roughness: 0.45, metalness: 0.35 });
  const bandA = M(st.band, { roughness: 0.38 });
  const bandB = M(st.bandAlt, { roughness: 0.38 });
  const ledA = GLOW(st.ledPrimary, 1.55);
  const ledB = GLOW(st.ledSecondary, 1.35);
  const glassMat = new THREE.MeshStandardMaterial({
    color: st.glassTint,
    transparent: true,
    opacity: 0.27,
    roughness: 0.12,
    metalness: 0.18,
    side: THREE.DoubleSide
  });

  // ── 1. Illustrated Glass Skyline Railings + LED Edge Uplighting on all 4 sides ──
  const glassPerimeter = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const grp = new THREE.Group();

    // Elevated building slab & low architectural curb (extends below y=0 so rooftop feels high-rise)
    box(grp, horiz ? len : 0.72, 2.2, horiz ? 0.72 : len, curbMat, 0, -0.72, 0, true);
    box(grp, horiz ? len + 0.08 : 0.84, 0.12, horiz ? 0.84 : len + 0.08, capMat, 0, 0.42, 0);

    // City decorative curb band (talavera tiles for CDMX, neon/accent tiles for Tokyo & NYC)
    const nTiles = Math.floor(len / 1.2);
    for (let i = 0; i < nTiles; i++) {
      const t = -len / 2 + (i + 0.5) * (len / nTiles);
      const tile = box(
        grp,
        horiz ? 0.56 : 0.03,
        0.18,
        horiz ? 0.03 : 0.56,
        i % 2 === 0 ? bandA : bandB,
        horiz ? t : 0,
        0.22,
        horiz ? 0 : t
      );
      if (horiz) tile.position.z = z0 < 0 ? 0.37 : -0.37;
      else tile.position.x = x0 < 0 ? 0.37 : -0.37;
    }

    // Continuous glowing perimeter LED edge strip tucked under the glass rail!
    const ledStrip = box(
      grp,
      horiz ? len - 0.1 : 0.09,
      0.085,
      horiz ? 0.09 : len - 0.1,
      ledA,
      0,
      0.5,
      0
    );
    if (horiz) ledStrip.position.z = z0 < 0 ? 0.24 : -0.24;
    else ledStrip.position.x = x0 < 0 ? 0.24 : -0.24;

    // Secondary accent LED strip on outer/upper lip for NYC purple high-rise & Tokyo dual-neon glow
    const outerLed = box(
      grp,
      horiz ? len - 0.1 : 0.07,
      0.06,
      horiz ? 0.07 : len - 0.1,
      city === "nyc" ? ledA : ledB,
      0,
      0.47,
      0
    );
    if (horiz) outerLed.position.z = z0 < 0 ? -0.28 : 0.28;
    else outerLed.position.x = x0 < 0 ? -0.28 : 0.28;

    // Tall transparent tinted glass skyline panel
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(horiz ? len : 0.05, 1.12, horiz ? 0.05 : len),
      glassMat
    );
    pane.position.set(0, 1.04, 0);
    grp.add(pane);

    // Crisp espresso-ink top handrail + mid-bar + vertical mullions
    box(grp, horiz ? len + 0.06 : 0.1, 0.075, horiz ? 0.1 : len + 0.06, inkMat, 0, 1.62, 0);
    box(grp, horiz ? len : 0.06, 0.04, horiz ? 0.06 : len, capMat, 0, 1.66, 0);
    const posts = Math.floor(len / 2.0);
    for (let i = 0; i <= posts; i++) {
      const t = -len / 2 + i * (len / posts);
      box(grp, 0.07, 1.18, 0.07, inkMat, horiz ? t : 0, 1.04, horiz ? 0 : t);
    }

    grp.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    g.add(grp);
  };
  glassPerimeter(-0.5, -0.55, 49.5, -0.55);
  glassPerimeter(-0.55, -0.5, -0.55, 49.5);
  glassPerimeter(49.55, -0.5, 49.55, 49.5);
  glassPerimeter(-0.5, 49.55, 49.5, 49.55);

  // ── 2. Crisscrossed Overhead Warm Edison String Lights ──
  const poleSpots: [number, number][] = [
    [8.0, -0.35], [16.8, -0.35], [32.2, -0.35], [41.0, -0.35],
    [8.5, 10.5], [40.5, 10.5],
    [8.5, 21.5], [40.5, 21.5],
    [10.5, 32.5], [38.5, 32.5]
  ];
  for (const [px, pz] of poleSpots) {
    cyl(g, 0.065, 0.085, 5.15, inkMat, px, 2.575, pz, 8);
    box(g, 0.24, 0.14, 0.24, inkMat, px, 0.07, pz);
    // warm finial bulb at top of each post
    const topB = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), GLOW(st.bulbColor, 1.4));
    topB.position.set(px, 5.2, pz);
    g.add(topB);
  }

  // Crisscrossed catenary spans framing the rooftop deck & lounges overhead (Ref 01 & 02)
  const stringSpans: [number, number, number, number, number, number][] = [
    [8.0, -0.35, 16.8, -0.35, 5.25, 0.34],
    [32.2, -0.35, 41.0, -0.35, 5.25, 0.34],
    [8.0, -0.35, 8.5, 10.5, 5.25, 0.42],
    [41.0, -0.35, 40.5, 10.5, 5.25, 0.42],
    [16.8, -0.35, 40.5, 10.5, 5.35, 0.55],
    [32.2, -0.35, 8.5, 10.5, 5.35, 0.55],
    [8.5, 10.5, 40.5, 21.5, 5.35, 0.58],
    [40.5, 10.5, 8.5, 21.5, 5.35, 0.58],
    [8.5, 21.5, 38.5, 32.5, 5.3, 0.55],
    [40.5, 21.5, 10.5, 32.5, 5.3, 0.55]
  ];
  for (const [x0, z0, x1, z1, h, sag] of stringSpans) {
    buildEdisonStringLight(g, x0, z0, x1, z1, h, sag, st.bulbColor, inkMat);
  }

  // Warm ambient overhead glow pools from the Edison string lights
  const warmPool1 = new THREE.PointLight(new THREE.Color(st.bulbColor), 2.4, 24, 1.4);
  warmPool1.position.set(17, 4.6, 12);
  g.add(warmPool1);
  const warmPool2 = new THREE.PointLight(new THREE.Color(st.bulbColor), 2.4, 24, 1.4);
  warmPool2.position.set(32, 4.6, 12);
  g.add(warmPool2);
  if (city === "nyc") {
    // Purple/violet perimeter LED uplight bounce (Ref 07)
    const purpleUp1 = new THREE.PointLight(0xa855f7, 3.2, 22, 1.5);
    purpleUp1.position.set(14, 1.8, 1.2);
    g.add(purpleUp1);
    const purpleUp2 = new THREE.PointLight(0xa855f7, 3.2, 22, 1.5);
    purpleUp2.position.set(35, 1.8, 1.2);
    g.add(purpleUp2);
  }

  // ── 3. Neighboring Lower Rooftops Below the Ledge (+z front, +x right) ──
  const winDark = M("#141b30", { roughness: 0.35 });
  const winLit = GLOW(st.skylineLightA, 0.95);
  const neighbor = (cx: number, cz: number, w: number, d: number, top: number, idx: number, face: "x+" | "z+") => {
    const n = st.neighbors[idx % st.neighbors.length];
    const bottom = -58;
    const h = top - bottom;
    const repHoriz = Math.max(1, Math.round((face === "x+" ? d : w) / 4.2));
    const repVert = Math.max(1, Math.round(h / 10.0));
    const nTex = getSkyscraperFacadeTexture(city, n.wall, n.roof, st.skylineLightA, st.skylineLightB, idx + 19, repHoriz, repVert);
    const nMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: nTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: nTex,
      emissiveIntensity: 0.32,
      bumpMap: getSharedBumpMap("brick"),
      bumpScale: 0.024,
      roughness: 0.78,
      metalness: 0.05
    });
    box(g, w, h, d, nMat, cx, bottom + h / 2, cz);
    if (n.pitched) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 1.7, 4), M(n.roof, { roughness: 0.8 }));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      roof.position.set(cx, top + 0.85, cz);
      g.add(roof);
    } else {
      box(g, w + 0.3, 0.25, d + 0.3, M(n.roof, { roughness: 0.88 }), cx, top + 0.12, cz);
      if (city === "nyc") {
        const wood = M("#7c5234", { roughness: 0.8 });
        for (const [lx, lz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
          box(g, 0.08, 0.9, 0.08, inkMat, cx + w * 0.2 + lx, top + 0.7, cz + lz);
        }
        cyl(g, 0.75, 0.75, 1.4, wood, cx + w * 0.2, top + 1.85, cz, 12);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.6, 12), M("#4b3626"));
        cone.position.set(cx + w * 0.2, top + 2.85, cz);
        g.add(cone);
      } else if (city === "tokyo") {
        box(g, 1.0, 0.65, 0.75, M("#cbd5e1", { metalness: 0.25 }), cx + w * 0.2, top + 0.55, cz);
        box(g, 0.06, 1.8, 0.06, inkMat, cx - w * 0.25, top + 1.1, cz - d * 0.2);
      } else {
        // CDMX: rooftop water tank + warm clay parapet trim
        cyl(g, 0.55, 0.55, 0.9, M("#2c3340", { roughness: 0.5 }), cx + w * 0.22, top + 0.7, cz - d * 0.2, 12);
      }
    }
    void winDark; void winLit;
  };
  neighbor(5, 54.5, 9, 8, -2.2, 0, "z+");
  neighbor(16.5, 55.5, 10, 9, -3.3, 1, "z+");
  neighbor(28.5, 54.2, 9, 8, -1.9, 2, "z+");
  neighbor(40, 55.8, 10, 9, -3.0, 3, "z+");
  neighbor(49.5, 54.0, 7, 8, -2.4, 4, "z+");
  // Right-side neighbors moved outward by buildRooftopCityscape so the skyscraper facade stays visible.
  neighbor(55.0, 54.5, 9, 9, -2.8, 4, "x+");

  // ── 4. Rooftop Stairwell Penthouse (back-left corner) ──
  const pent = new THREE.Group();
  const pw = M(st.penthouse, { roughness: 0.84 });
  box(pent, 4.2, 3.4, 3.6, pw, 0, 1.7, 0, true);
  box(pent, 4.6, 0.28, 4.0, capMat, 0, 3.54, 0);
  box(pent, 1.3, 2.3, 0.08, inkMat, 0.4, 1.15, 1.83);
  box(pent, 1.1, 2.1, 0.04, GLOW(city === "tokyo" ? "#fbcfe8" : "#fcd9a0", 0.65), 0.4, 1.1, 1.88);
  box(pent, 0.9, 0.6, 0.06, winLit, -1.25, 2.5, 1.83);
  box(pent, 4.24, 0.22, 3.64, bandA, 0, 0.5, 0);
  if (city === "tokyo") {
    box(pent, 1.6, 1.0, 1.2, M("#cbd5e1", { metalness: 0.25 }), -1.0, 4.18, -0.6);
  }
  pent.position.set(3.2, 0, 2.4);
  g.add(pent);

  // ── 5. Signature Parapet Neon Signage + City-Specific Bar Edge Signage ──
  const addNeonBoard = (
    text: string,
    sub: string | undefined,
    fg: string,
    glowCol: string,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    w = 4.9,
    h = 1.55
  ) => {
    const nf = new THREE.Group();
    for (const sx of [-w * 0.48, w * 0.48]) {
      box(nf, 0.1, h + 1.4, 0.1, inkMat, sx, (h + 1.4) / 2, 0);
    }
    box(nf, w + 0.22, 0.1, 0.1, inkMat, 0, 1.1, 0);
    box(nf, w + 0.22, 0.1, 0.1, inkMat, 0, 1.1 + h + 0.1, 0);
    const backing = box(nf, w + 0.06, h + 0.06, 0.08, M("#161124", { roughness: 0.5 }), 0, 1.15 + h / 2, -0.02);
    void backing;
    const sign = textPlane(text, {
      w,
      h,
      fg: "#ffffff",
      glow: glowCol,
      border: fg,
      sub,
      subFg: fg,
      font: city === "nyc" ? "'Segoe UI', Impact, sans-serif" : "'Segoe UI', 'Hiragino Sans', sans-serif"
    });
    sign.position.set(0, 1.15 + h / 2, 0.06);
    nf.add(sign);
    nf.position.set(x, y, z);
    nf.rotation.y = rotY;
    g.add(nf);
  };

  // Cohesive rooftop-appropriate parapet signage & bar architecture aligned to each rooftop's unique stage
  if (city === "tokyo") {
    addNeonBoard(st.neonText, st.neonSub, st.neon, st.neonGlow, 12.6, 0.55, -0.55, 0, 5.1, 1.55);
    addNeonBoard("東京サウンド", "SHIBUYA SKY LOUNGE", "#22d3ee", "#22d3ee", 36.8, 0.55, -0.55, 0, 5.2, 1.55);
    addNeonBoard("屋上バー • VINYL", "TOKYO SKY DECK", "#f43f5e", "#f43f5e", 42.6, 0.4, 15.8, 0, 4.4, 1.35);
    addNeonBoard("渋谷ラウンジ", "OBSERVATION DECK", "#fbbf24", "#f59e0b", 6.4, 0.4, 14.0, Math.PI / 2, 4.4, 1.35);
  } else if (city === "nyc") {
    // NYC NW terrace stage (x: 7..18, y: 1..5): keep parapet signage & bar canopies on the central/east terrace
    addNeonBoard("HUDSON TERRACE", "MIDTOWN • ROOFTOP", st.neon, st.neonGlow, 25.5, 0.55, -0.55, 0, 5.2, 1.55);
    addNeonBoard("SKYLINE LOUNGE", "COCKTAILS • VINYL", "#a855f7", "#c084fc", 36.8, 0.55, -0.55, 0, 5.2, 1.55);
    // Warm recessed cove-lit architectural bar canopies over the east rooftop cocktail bar
    for (const [bx, bz] of [[40.0, 11.0], [40.0, 19.0]] as [number, number][]) {
      const can = new THREE.Group();
      for (const [px, pz] of [[-1.6, -1.8], [1.6, -1.8], [-1.6, 1.8], [1.6, 1.8]]) {
        box(can, 0.14, 3.2, 0.14, inkMat, px, 1.6, pz, true);
      }
      box(can, 3.6, 0.24, 4.0, M("#2b2438", { roughness: 0.55 }), 0, 3.3, 0);
      box(can, 3.3, 0.06, 3.7, GLOW("#fde68a", 1.25), 0, 3.16, 0);
      can.position.set(bx, 0, bz);
      g.add(can);
    }
  } else {
    // CDMX NE pergola stage (x: 29..40, y: 1..5): terracotta mezcal/cafe signage on the west/north terrace
    addNeonBoard("AZOTEA ROMA", "MEZCAL & MÚSICA", "#f59e0b", "#fb7185", 14.5, 0.55, -0.55, 0, 5.2, 1.55);
    addNeonBoard("TERRAZA CAFÉ", "ROMA NORTE", "#14b8a6", "#2dd4bf", 23.0, 0.55, -0.55, 0, 4.8, 1.45);
    // Warm festive paper lanterns strung cleanly over the west mezcal & cafe bar
    const lanternCols = ["#f59e0b", "#fb7185", "#14b8a6", "#fde047"];
    for (let i = 0; i < 6; i++) {
      const lan = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        GLOW(lanternCols[i % lanternCols.length], 1.35)
      );
      lan.scale.set(1, 1.2, 1);
      lan.position.set(8.2, 3.85, 8.5 + i * 2.2);
      g.add(lan);
    }
  }

  // ── 6. Lush Potted Greenery Planters Around the Lounge Deck (clear of every rooftop's unique stage!) ──
  const treeVariant = city === "tokyo" ? "maple" : city === "cdmx" ? "palm" : "olive";
  const planterSpots: [number, number][] =
    city === "tokyo"
      ? [[16.2, 6.2], [33.2, 6.2], [9.2, 18.0], [39.5, 20.0], [15.5, 29.5], [33.5, 29.5]]
      : city === "nyc"
        ? [[22.5, 3.5], [36.5, 3.5], [22.0, 14.5], [36.5, 14.5], [14.5, 23.5], [34.5, 25.5]]
        : [[15.0, 4.5], [24.5, 4.5], [14.0, 18.5], [25.5, 20.5], [15.5, 29.5], [37.5, 25.5]];
  for (const [tx, tz] of planterSpots) {
    buildPottedRooftopTree(g, tx, tz, treeVariant, inkMat);
  }

  // ── 7. Rich Layered Illustrated Night Skyline Backdrop (3 depth layers!) ──
  if (false) {
  const skyNearMat = M(st.skylineNear, { roughness: 0.85 });
  const skyFarMat = M(st.skylineFar, { roughness: 0.92 });
  const litA = GLOW(st.skylineLightA, 1.15);
  const litB = GLOW(st.skylineLightB, 1.1);
  const beaconMat = GLOW("#ef4444", 1.85);

  const buildSkyTower = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    faceZ: boolean,
    far: boolean,
    idx: number
  ) => {
    const mat = far ? skyFarMat : skyNearMat;
    box(g, w, h, d, mat, x, h / 2 - 2.2, z);
    // crisp illustrated roof trim
    box(g, w + 0.14, 0.16, d + 0.14, inkMat, x, h - 2.15, z);

    // Glowing illustrated window bands
    const rows = Math.floor(h / 1.15);
    for (let r = 2; r < rows; r++) {
      if ((r * 5 + idx * 3) % 4 === 0) continue;
      const wMat = (r + idx) % 3 === 0 ? litB : litA;
      const cols = Math.max(2, Math.floor((faceZ ? w : d) / 1.1));
      for (let c = 0; c < cols; c++) {
        if ((r * 7 + c * 11 + idx) % 5 === 0) continue;
        const off = -((cols - 1) * 0.45) + c * 0.9;
        if (faceZ) {
          box(g, 0.55, 0.24, 0.05, wMat, x + off * 0.85, r * 1.15 - 2.2, z + d / 2 + 0.03);
        } else {
          box(g, 0.05, 0.24, 0.55, wMat, x + w / 2 + 0.03, r * 1.15 - 2.2, z + off * 0.85);
        }
      }
    }

    if (city === "tokyo") {
      // Sleek antenna spire + glowing red aircraft beacon on taller Tokyo towers
      if (h >= 12) {
        cyl(g, 0.05, 0.1, 2.8, inkMat, x, h - 0.8, z, 6);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), beaconMat);
        beacon.position.set(x, h + 0.65, z);
        g.add(beacon);
      }
      // Vertical glowing Japanese-inspired neon signs on near towers (original stylized chars)
      if (!far && faceZ && idx % 2 === 0) {
        const neonCols = ["#f43f5e", "#22d3ee", "#fbbf24", "#a855f7"];
        const nc = neonCols[idx % neonCols.length];
        const labels = ["渋谷", "東京", "音楽", "屋上", "夜音", "空"];
        const bb = textPlane(labels[idx % labels.length], {
          w: 1.5,
          h: 2.6,
          fg: "#ffffff",
          bg: "#120c24",
          border: nc,
          glow: nc
        });
        bb.position.set(x, h - 4.2, z + d / 2 + 0.14);
        g.add(bb);
      }
    } else if (city === "nyc") {
      // Stepped Art Deco Manhattan setbacks + illuminated golden/violet crown spires (Ref 01 & 07)
      if (h >= 13) {
        box(g, w * 0.7, 2.6, d * 0.7, mat, x, h - 0.9, z);
        box(g, w * 0.72, 0.14, d * 0.72, idx % 2 === 0 ? litB : litA, x, h + 0.42, z);
      }
      if (h >= 17) {
        box(g, w * 0.44, 2.2, d * 0.44, mat, x, h + 1.4, z);
        cyl(g, 0.06, 0.14, 3.6, inkMat, x, h + 4.2, z, 6);
        const spireGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), idx % 2 === 0 ? litB : beaconMat);
        spireGlow.position.set(x, h + 6.05, z);
        g.add(spireGlow);
      }
    } else {
      // CDMX: Warm twilight colonial domes & spires mixed with Reforma-style towers (Ref 06!)
      if (!far && idx % 3 === 1) {
        // Illustrated baroque/colonial dome with golden lantern finial
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(w * 0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          M("#b5562f", { roughness: 0.72 })
        );
        dome.position.set(x, h - 2.1, z);
        g.add(dome);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), litA);
        finial.position.set(x, h - 2.1 + w * 0.44, z);
        g.add(finial);
      } else if (h >= 13) {
        cyl(g, 0.06, 0.14, 2.6, inkMat, x, h - 0.8, z, 6);
        const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), beaconMat);
        bcn.position.set(x, h + 0.55, z);
        g.add(bcn);
      }
    }
  };

  // Near skyline row directly behind the back glass railing (z = -5.5..-8.5)
  const nearHeights =
    city === "nyc"
      ? [11, 16, 13, 20, 15, 23, 14, 18, 15, 21, 13, 17, 12, 19, 14]
      : city === "tokyo"
        ? [9, 13, 10, 15, 12, 17, 11, 16, 12, 14, 11, 15, 10, 13, 11]
        : [7, 10, 8, 13, 9, 15, 8, 12, 10, 14, 9, 11, 8, 12, 9];
  nearHeights.forEach((h, i) => {
    const x = -5 + i * 4.1;
    const z = -5.8 - (i % 3) * 1.4;
    buildSkyTower(x, z, 3.3, h, 3.0, true, false, i);
  });

  // Far hazy skyline row behind the near row for lush layered city depth (z = -12.5..-16)
  for (let i = 0; i < 12; i++) {
    const x = -6 + i * 5.2;
    const h = (city === "nyc" ? 16 : city === "tokyo" ? 13 : 11) + ((i * 7) % 9);
    buildSkyTower(x, -13.2 - (i % 2) * 2.2, 4.2, h, 3.4, true, true, i + 20);
  }

  // Left (-x) and Right (+x) flanking skyline towers
  const sideSpecs: [number, number, number][] = [
    [2, 3.4, 9], [8, 4.2, 13], [15, 3.4, 10], [22, 4.2, 14], [30, 3.6, 11], [38, 4.0, 13], [46, 3.4, 9]
  ];
  sideSpecs.forEach(([z, w, h], i) => {
    buildSkyTower(-6.8 - (i % 2) * 1.4, z, 3.1, h + (city === "nyc" ? 4 : 0), w, false, false, i + 40);
    buildSkyTower(56.5 + (i % 2) * 1.4, z + 2, 3.1, h * 0.9, w, false, true, i + 60);
  });

  // Twinkling stars high in the night/twilight sky
  const starMat = new THREE.MeshBasicMaterial({ color: "#f8fafc" });
  const starWarm = new THREE.MeshBasicMaterial({ color: "#fde68a" });
  for (let i = 0; i < 120; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.07 + ((i * 7) % 5) * 0.025, 6, 6),
      i % 3 === 0 ? starWarm : starMat
    );
    s.position.set(-14 + ((i * 37.7) % 78), 11 + ((i * 13.3) % 20), -24 + ((i * 19.1) % 24));
    g.add(s);
  }

  }

  // ── 8. Back-Right Cozy Lounge Pergola (illuminated with warm string bulbs) ──
  const perg = new THREE.Group();
  const pm = M(city === "cdmx" ? "#8a4b2a" : "#3a2820", { roughness: 0.7 });
  for (const [px, pz] of [[0, 0], [5.5, 0], [0, 3.8], [5.5, 3.8]]) box(perg, 0.16, 3.1, 0.16, pm, px, 1.55, pz, true);
  for (let i = 0; i <= 5; i++) box(perg, 0.11, 0.14, 4.2, pm, i * 1.1, 3.15, 1.9);
  box(perg, 5.9, 0.16, 0.14, pm, 2.75, 3.0, 0);
  box(perg, 5.9, 0.16, 0.14, pm, 2.75, 3.0, 3.8);
  const bulb = GLOW(st.bulbColor, 1.4);
  for (let i = 0; i <= 7; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bulb);
    b.position.set(i * 0.78, 2.86 - Math.sin((i / 7) * Math.PI) * 0.24, 1.9);
    perg.add(b);
  }
  perg.position.set(city === "cdmx" ? 10.5 : 41.2, 0, 2.2);
  g.add(perg);
}

// ---------------------------------------------------------------------------
// BEACH (Ibiza Night Yacht-Deck + Bonfire Club & Miami Beach Coral-Sunset Stage)
// ---------------------------------------------------------------------------
interface BeachStyle {
  sand: string;
  umbrellaA: string;
  umbrellaB: string;
  cabanaFrame: string;
  cabanaFabric: string;
  cabanaStripe: string;
  kioskBody: string;
  kioskRoof: string;
  kioskTitle: string;
  kioskSub: string;
  kioskFg: string;
  thatch: string;
  promenade: [string, string];
  chairCols: string[];
  palmLeaf: string;
  treeLeaf: string;
  accentPosts: string;
}

/** Cozy glowing beach bonfire pit in the sand with cel-shaded flames, logs & warm glow. */
function buildBonfirePit(g: THREE.Group, x: number, z: number, inkMat: THREE.Material) {
  const pit = new THREE.Group();
  const stoneA = M("#5c534a", { roughness: 0.92 });
  const stoneB = M("#786d62", { roughness: 0.92 });
  const ash = M("#2a1d17", { roughness: 0.98 });

  // Outer stone fire ring & dark ash bed
  cyl(pit, 1.38, 1.46, 0.14, inkMat, 0, 0.07, 0, 18);
  cyl(pit, 1.18, 1.24, 0.16, ash, 0, 0.09, 0, 16);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.04, 0),
      i % 2 === 0 ? stoneA : stoneB
    );
    rock.scale.set(1.2, 0.65, 1.0);
    rock.position.set(Math.cos(a) * 1.26, 0.18, Math.sin(a) * 1.26);
    rock.rotation.y = a;
    pit.add(rock);
  }

  // Glowing ember bed & stacked charred logs
  cyl(pit, 0.85, 0.95, 0.08, GLOW("#ea580c", 1.3), 0, 0.18, 0, 14);
  const logMat = M("#3d2518", { roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 7), logMat);
    log.position.set(Math.cos(a) * 0.34, 0.42, Math.sin(a) * 0.34);
    log.rotation.z = Math.cos(a) * 0.58;
    log.rotation.x = Math.sin(a) * 0.58;
    pit.add(log);
  }

  // Layered stylized cel-shaded flames + floating ember sparks
  const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.55, 8), GLOW("#f97316", 1.65));
  flameOuter.position.set(0, 0.96, 0);
  pit.add(flameOuter);
  const flameMid = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.25, 8), GLOW("#fbbf24", 1.9));
  flameMid.position.set(0.06, 0.88, -0.04);
  pit.add(flameMid);
  const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.82, 7), GLOW("#fef08a", 2.2));
  flameCore.position.set(-0.04, 0.72, 0.05);
  pit.add(flameCore);
  for (const [ex, ey, ez] of [
    [-0.35, 1.55, 0.2], [0.28, 1.85, -0.18], [0.1, 2.15, 0.26], [-0.18, 1.95, -0.3]
  ]) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), GLOW("#fde047", 2.0));
    spark.position.set(ex, ey, ez);
    pit.add(spark);
  }

  // Warm campfire point light casting cozy glow over surrounding sand & beanbags
  const fireLight = new THREE.PointLight(0xff8c24, 4.2, 20, 1.35);
  fireLight.position.set(0, 1.45, 0);
  pit.add(fireLight);

  pit.position.set(x, 0, z);
  g.add(pit);
}

/** Cozy plump sand beanbag chair (Ref 04 twilight beach lounge). */
function buildSandBeanbag(color: string, inkMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const fab = M(color, { roughness: 0.78 });
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), fab);
  base.scale.set(1.12, 0.52, 1.16);
  base.position.set(0, 0.28, 0.08);
  base.castShadow = true;
  grp.add(base);

  const back = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), fab);
  back.scale.set(1.05, 1.05, 0.78);
  back.position.set(0, 0.56, -0.26);
  back.castShadow = true;
  grp.add(back);

  // Crisp espresso-ink welt seam ring
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.028, 6, 18), inkMat);
  seam.rotation.x = Math.PI / 2;
  seam.position.set(0, 0.08, 0.06);
  grp.add(seam);
  return grp;
}

/** Low wooden beach table with optional glowing lantern candle (Ref 03 & 04). */
function buildLowBeachTable(woodCol: string, inkMat: THREE.Material, withCandle = true): THREE.Group {
  const grp = new THREE.Group();
  const wood = M(woodCol, { roughness: 0.78 });
  box(grp, 1.48, 0.09, 0.96, wood, 0, 0.44, 0, true);
  box(grp, 1.54, 0.05, 1.02, inkMat, 0, 0.4, 0);
  for (const [lx, lz] of [[-0.6, -0.36], [0.6, -0.36], [-0.6, 0.36], [0.6, 0.36]]) {
    box(grp, 0.1, 0.42, 0.1, inkMat, lx, 0.21, lz);
  }
  if (withCandle) {
    cyl(grp, 0.09, 0.1, 0.16, M("#fef3c7", { roughness: 0.5 }), 0, 0.56, 0, 8);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), GLOW("#fde047", 2.0));
    flame.position.set(0, 0.7, 0);
    grp.add(flame);
  }
  return grp;
}

/** Colorful illustrated striped beach ball on the sand (Ref 05). */
function buildBeachBall(colA: string, colB: string, radius = 0.42): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const stripes = [colA, "#ffffff", colB, "#ffffff", "#fde047", "#ffffff"];
  const sw = 256 / stripes.length;
  stripes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * sw, 0, sw + 1, 128);
    ctx.fillStyle = "#2e1c14";
    ctx.fillRect(i * sw, 0, 3, 128);
  });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 112, 256, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 12),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
  );
  ball.castShadow = true;
  return ball;
}

/** Illustrated luxury superyacht anchored offshore between the beach venue and horizon (Ref 01). */
function buildLuxuryYacht(
  g: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  scale: number,
  inkMat: THREE.Material,
  nightGlow: boolean
) {
  const yacht = new THREE.Group();
  const hullMat = M("#f8fafc", { roughness: 0.38 });
  const teakMat = M("#b07b4f", { roughness: 0.65 });
  const darkGlass = M("#1e293b", { roughness: 0.2, metalness: 0.35 });
  const cabinLight = GLOW(nightGlow ? "#fde68a" : "#fffbeb", nightGlow ? 1.85 : 0.95);
  const accentGlow = GLOW(nightGlow ? "#22d3ee" : "#f472b6", nightGlow ? 1.45 : 0.85);

  // Sleek white hull + pointed bow + crisp espresso-ink waterline trim
  box(yacht, 10.2, 1.35, 3.1, hullMat, 0, 0.58, 0, true);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.6, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.scale.set(0.65, 1.0, 0.98);
  bow.position.set(6.8, 0.62, 0);
  yacht.add(bow);

  // Espresso-ink hull rub-rail & waterline stripe
  box(yacht, 10.5, 0.14, 3.22, inkMat, 0.1, 1.24, 0);
  box(yacht, 10.3, 0.18, 3.16, M("#1e3a5f", { roughness: 0.4 }), 0.1, 0.06, 0);

  // Warm teak stern sun-deck
  box(yacht, 2.2, 0.12, 2.8, teakMat, -4.1, 1.28, 0);

  // Main deck cabin & glowing warm window band
  box(yacht, 7.6, 1.15, 2.65, hullMat, -0.3, 1.85, 0, true);
  box(yacht, 6.8, 0.42, 2.72, darkGlass, -0.1, 1.92, 0);
  box(yacht, 6.4, 0.24, 2.76, cabinLight, -0.1, 1.92, 0);

  // Upper flybridge deck + illuminated cockpit + radar mast
  box(yacht, 5.2, 0.92, 2.1, hullMat, -0.6, 2.88, 0, true);
  box(yacht, 4.4, 0.34, 2.16, cabinLight, -0.5, 2.9, 0);
  box(yacht, 5.5, 0.1, 2.26, inkMat, -0.6, 3.36, 0);
  box(yacht, 2.6, 0.6, 1.4, hullMat, -0.4, 3.68, 0);
  cyl(yacht, 0.07, 0.12, 2.1, inkMat, -0.4, 4.85, 0, 8);
  box(yacht, 1.3, 0.1, 0.14, hullMat, -0.4, 5.35, 0);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cabinLight);
  mastLight.position.set(-0.4, 5.95, 0);
  yacht.add(mastLight);

  // Glowing underwater hull light & illustrated bow/stern wake foam ripples
  const wakeMat = new THREE.MeshBasicMaterial({
    color: nightGlow ? "#67e8f9" : "#f0fdff",
    transparent: true,
    opacity: nightGlow ? 0.55 : 0.72
  });
  const hullGlow = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 4.8), wakeMat);
  hullGlow.rotation.x = -Math.PI / 2;
  hullGlow.position.set(0.6, -0.02, 0);
  yacht.add(hullGlow);
  box(yacht, 9.6, 0.09, 3.24, accentGlow, 0.1, 0.32, 0);

  if (nightGlow) {
    const yachtPt = new THREE.PointLight(0x38bdf8, 3.2, 22, 1.4);
    yachtPt.position.set(0, 2.2, 2.4);
    yacht.add(yachtPt);
  }

  yacht.scale.setScalar(scale);
  yacht.position.set(x, -0.22, z);
  yacht.rotation.y = rotY;
  yacht.userData = { bobBoat: true, baseY: -0.22, phase: x * 0.17 + z * 0.11 };
  g.add(yacht);
}

/** Illustrated coastal sailboat floating between the beach and sunset horizon. */
function buildCoastalSailboat(
  g: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  scale: number,
  sailColA: string,
  sailColB: string,
  inkMat: THREE.Material
) {
  const boat = new THREE.Group();
  const hullMat = M("#fffbeb", { roughness: 0.4 });
  box(boat, 4.8, 0.78, 1.75, hullMat, 0, 0.35, 0, true);
  box(boat, 5.0, 0.12, 1.84, inkMat, 0, 0.76, 0);
  box(boat, 4.6, 0.16, 1.8, M(sailColA, { roughness: 0.45 }), 0, 0.22, 0);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.9, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.scale.set(0.65, 1.0, 0.95);
  bow.position.set(3.2, 0.38, 0);
  boat.add(bow);

  // Crisp espresso-ink mast & dual vibrant cel-shaded sails
  cyl(boat, 0.06, 0.09, 5.6, inkMat, 0.2, 3.4, 0, 8);
  box(boat, 3.2, 0.08, 0.08, inkMat, -1.2, 1.35, 0);

  const mainSailShape = new THREE.Shape();
  mainSailShape.moveTo(0, 0);
  mainSailShape.lineTo(-2.9, 0);
  mainSailShape.lineTo(0, 4.5);
  mainSailShape.closePath();
  const mainSail = new THREE.Mesh(
    new THREE.ShapeGeometry(mainSailShape),
    M(sailColA, { roughness: 0.55, side: THREE.DoubleSide })
  );
  mainSail.position.set(0.15, 1.42, 0);
  boat.add(mainSail);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(2.4, 0);
  jibShape.lineTo(0, 3.9);
  jibShape.closePath();
  const jib = new THREE.Mesh(
    new THREE.ShapeGeometry(jibShape),
    M(sailColB, { roughness: 0.55, side: THREE.DoubleSide })
  );
  jib.position.set(0.32, 1.42, 0.06);
  boat.add(jib);

  // Soft white wake ripple on the ocean surface
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 2.7),
    new THREE.MeshBasicMaterial({ color: "#f0fdff", transparent: true, opacity: 0.62 })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0.2, -0.02, 0);
  boat.add(wake);

  boat.scale.setScalar(scale);
  boat.position.set(x, -0.22, z);
  boat.rotation.y = rotY;
  boat.userData = { bobBoat: true, baseY: -0.22, phase: x * 0.23 + z * 0.13 };
  g.add(boat);
}

/**
 * Illustrated sandy shoreline, open ocean expanse & unmistakable sky/horizon backdrop
 * placed directly behind (-z) and left (-x) of the venue so it frames the default camera view!
 */
function buildBeachOceanAndHorizon(g: THREE.Group, city: "ibiza" | "miami", inkMat: THREE.Material) {
  const isIbiza = city === "ibiza";

  // 1. Vast open illustrated ocean expanse extending out from the back-left cove (x <= 14.5, z <= 5.5) to the horizon!
  const ocCanvas = document.createElement("canvas");
  ocCanvas.width = 512;
  ocCanvas.height = 512;
  const octx = ocCanvas.getContext("2d")!;
  const og = octx.createLinearGradient(0, 0, 512, 512);
  if (isIbiza) {
    // Deep twilight-cobalt Mediterranean ocean transitioning to glowing turquoise nearshore
    og.addColorStop(0.0, "#0b1a42");
    og.addColorStop(0.45, "#0e3a73");
    og.addColorStop(0.8, "#0284c7");
    og.addColorStop(1.0, "#22d3ee");
  } else {
    // Vibrant tropical Miami turquoise ocean catching warm coral-sunset reflections
    og.addColorStop(0.0, "#0c4a6e");
    og.addColorStop(0.42, "#0284c7");
    og.addColorStop(0.78, "#06b6d4");
    og.addColorStop(1.0, "#2dd4bf");
  }
  octx.fillStyle = og;
  octx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 75; i++) {
    const wy = (i * 7.3) % 500;
    const wx = (i * 89) % 440;
    const ww = 28 + (i % 5) * 16;
    octx.fillStyle = isIbiza
      ? (i % 4 === 0 ? "rgba(253,230,138,0.28)" : "rgba(103,232,249,0.34)")
      : (i % 3 === 0 ? "rgba(253,186,116,0.38)" : "rgba(240,253,255,0.36)");
    octx.fillRect(wx, wy, ww, 3);
  }
  void ocCanvas;
  const oceanMat = createStylizedWaterMaterial(
    getVenueWaterOptions(city === "ibiza" ? "ibiza-superclub" : "miami-wynwood")
  );

  // Outer ocean planes seamless with the back-left ocean cove
  const backOcean = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), oceanMat);
  backOcean.rotation.x = -Math.PI / 2;
  backOcean.position.set(14, -0.18, -35.5);
  g.add(backOcean);
  const leftOcean = new THREE.Mesh(new THREE.PlaneGeometry(70, 140), oceanMat);
  leftOcean.rotation.x = -Math.PI / 2;
  leftOcean.position.set(-35.5, -0.18, 20);
  g.add(leftOcean);

  // 2. Curved golden sandy beach & foaming whitecap surf right along the visible cove shoreline (x = 14.7, z = 0..6 & z = 5.7, x = 1..15)!
  const wetSand = M(isIbiza ? "#c8ab74" : "#d8b477", { roughness: 0.58 });
  const foamMat = new THREE.MeshBasicMaterial({ color: "#f0fdff", transparent: true, opacity: 0.9 });
  box(g, 0.95, 0.04, 9.6, wetSand, 15.0, 0.006, 4.2);
  box(g, 15.2, 0.04, 0.95, wetSand, 7.6, 0.006, 9.0);
  for (let i = 0; i < 22; i++) {
    const fz = -0.2 + i * 0.43;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i % 3) * 0.06, 8, 6), foamMat);
    f.scale.set(0.65, 0.1, 1.8);
    f.position.set(14.55 + Math.sin(i * 1.4) * 0.18, -0.02, fz);
    g.add(f);
  }
  for (let i = 0; i < 24; i++) {
    const fx = 1.0 + i * 0.58;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i % 3) * 0.06, 8, 6), foamMat);
    f.scale.set(1.8, 0.1, 0.65);
    f.position.set(fx, -0.02, 8.55 + Math.sin(i * 1.3) * 0.18);
    g.add(f);
  }
  // Gentle rolling offshore wave crest lines across the visible bay
  for (const [wx, wz, len] of [[12.6, 6.2, 7.5], [10.8, 4.2, 9.5], [9.2, 2.2, 11.5]] as [number, number, number][]) {
    const wave = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 0.22),
      new THREE.MeshBasicMaterial({ color: isIbiza ? "#bae6fd" : "#f0fdff", transparent: true, opacity: 0.62 })
    );
    wave.rotation.x = -Math.PI / 2;
    wave.rotation.z = -Math.PI / 4;
    wave.position.set(wx, -0.03, wz);
    g.add(wave);
  }

  // 3. Crisp, unmistakable Illustrated Ocean Horizon & Sunset/Sky Backdrop angled perpendicular to the isometric camera!
  // Because camera looks along (-1, -0.7, -1), a plane rotated by +PI/4 spans HORIZONTALLY across the top-left of the screen!
  const hc = document.createElement("canvas");
  hc.width = 1024;
  hc.height = 512;
  const ctx = hc.getContext("2d")!;
  const skyG = ctx.createLinearGradient(0, 0, 0, 340);
  if (isIbiza) {
    // Tropical Ibiza sunset-into-twilight sky meeting the deep Mediterranean horizon
    skyG.addColorStop(0.0, "#171c4d");
    skyG.addColorStop(0.32, "#4a1d6b");
    skyG.addColorStop(0.62, "#c2415c");
    skyG.addColorStop(0.84, "#fb923c");
    skyG.addColorStop(1.0, "#fde68a");
  } else {
    // Bright Miami Beach coral-sunset / coastal tropical sky
    skyG.addColorStop(0.0, "#0284c7");
    skyG.addColorStop(0.34, "#38bdf8");
    skyG.addColorStop(0.64, "#f472b6");
    skyG.addColorStop(0.86, "#fb923c");
    skyG.addColorStop(1.0, "#fef08a");
  }
  ctx.fillStyle = skyG;
  ctx.fillRect(0, 0, 1024, 340);

  // Soft stylized illustrated clouds & stars
  if (isIbiza) {
    ctx.fillStyle = "#fffbeb";
    for (let i = 0; i < 65; i++) {
      ctx.globalAlpha = 0.45 + (i % 4) * 0.14;
      ctx.beginPath();
      ctx.arc((i * 113) % 1024, (i * 41) % 140, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const cloudCols = isIbiza ? ["#f472b6", "#fb923c", "#fde68a"] : ["#ffffff", "#fbcfe8", "#fef08a"];
  for (let i = 0; i < 9; i++) {
    const cx = 80 + i * 108;
    const cy = 170 + (i % 3) * 34;
    ctx.fillStyle = cloudCols[i % cloudCols.length];
    ctx.globalAlpha = isIbiza ? 0.36 : 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 + (i % 2) * 30, 18 + (i % 3) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Glowing golden setting sun sitting RIGHT on the crisp ocean horizon line!
  const sunX = 512;
  const sunY = 338;
  const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 165);
  halo.addColorStop(0, "rgba(254,249,195,0.98)");
  halo.addColorStop(0.38, isIbiza ? "rgba(251,146,60,0.6)" : "rgba(251,113,133,0.58)");
  halo.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fef9c3";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, Math.PI, 0);
  ctx.fill();

  // Crisp horizon line + lower ocean band blending smoothly into the water plane
  const seaG = ctx.createLinearGradient(0, 340, 0, 512);
  seaG.addColorStop(0, isIbiza ? "#0e3a73" : "#0284c7");
  seaG.addColorStop(1, isIbiza ? "#0e4f82" : "#06b6d4");
  ctx.fillStyle = seaG;
  ctx.fillRect(0, 340, 1024, 172);
  // Sun shimmer reflection on the sea right below the sun
  ctx.fillStyle = "rgba(254,240,138,0.58)";
  for (let i = 0; i < 8; i++) {
    const rw = 88 - i * 7;
    ctx.fillRect(sunX - rw / 2, 346 + i * 16, rw, 5);
  }
  // Crisp sunlit horizon seam
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(0, 338, 1024, 4);

  const horizonTex = new THREE.CanvasTexture(hc);
  horizonTex.colorSpace = THREE.SRGBColorSpace;
  const horizonWall = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 6.2),
    new THREE.MeshBasicMaterial({ map: horizonTex, side: THREE.DoubleSide })
  );
  // Positioned across the back of the visible upper-left bay at (11.4, 1.35, 3.8) so the sunset sky, sun & horizon line frame cleanly below the top HUD!
  horizonWall.position.set(11.4, 1.35, 3.8);
  horizonWall.rotation.y = Math.PI / 4;
  g.add(horizonWall);

  // Secondary matching horizon extension further right behind the stage
  const backHorizon = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 18),
    new THREE.MeshBasicMaterial({ map: horizonTex, side: THREE.DoubleSide })
  );
  backHorizon.position.set(28, 5.6, -16);
  g.add(backHorizon);

  // 4. Illustrated Luxury Yacht & Coastal Sailboat floating RIGHT BETWEEN the sandy beach shoreline & the ocean horizon!
  // Positioned at (x = 11.2, z = 1.6) so it sits dead-center on the visible turquoise/indigo bay in the default 1280x800 frame!
  if (isIbiza) {
    // Primary glowing illustrated luxury superyacht right in the visible bay between shoreline & horizon!
    buildLuxuryYacht(g, 13.1, 6.2, Math.PI / 4 + 0.08, 0.34, inkMat, true);
    // Second distant yacht out near the right horizon
    buildLuxuryYacht(g, 34.5, -10.5, -0.22, 0.85, inkMat, true);
  } else {
    // Miami Beach: Sleek illustrated cruiser yacht + colorful coral/turquoise sailboat right in the visible bay!
    buildLuxuryYacht(g, 13.2, 5.9, Math.PI / 4 + 0.08, 0.32, inkMat, false);
    buildCoastalSailboat(g, 11.6, 7.8, Math.PI / 4 - 0.06, 0.38, "#f472b6", "#22d3ee", inkMat);
  }

  // Shoreline palms framing the sandy edges WITHOUT blocking the yacht or sunset horizon!
  const shorePalms: [number, number, number][] = [
    [17.4, 5.2, 0.92],
    [9.2, 10.6, 1.02],
    [35.2, -1.5, 1.1]
  ];
  for (const [px, pz, s] of shorePalms) {
    const p = palmTree(s, isIbiza ? "#2f9e57" : "#34a853");
    p.position.set(px, 0, pz);
    g.add(p);
  }
}

function buildBeach(g: THREE.Group, st: BeachStyle, city: "ibiza" | "miami") {
  const isIbiza = city === "ibiza";
  const inkMat = M("#2e1c14", { roughness: 0.48, metalness: 0.25 });

  // ── 1. Illustrated Sandy Shoreline, Open Ocean Horizon & Offshore Yachts/Boats ──
  buildBeachOceanAndHorizon(g, city, inkMat);

  // ── 2. Venue Perimeter: Sleek Glass Ocean-Rail (Ibiza) or Coastal Timber Boardwalk Rail (Miami) ──
  if (isIbiza) {
    const teakCurb = M("#6b4426", { roughness: 0.72 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#bae6fd",
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      metalness: 0.18,
      side: THREE.DoubleSide
    });
    const ledCyan = GLOW("#22d3ee", 1.65);
    const ledMag = GLOW("#e879f9", 1.55);

    const glassOceanRail = (x0: number, z0: number, x1: number, z1: number, useCyan: boolean) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const grp = new THREE.Group();
      box(grp, horiz ? len : 0.46, 0.34, horiz ? 0.46 : len, teakCurb, 0, 0.17, 0);
      box(grp, horiz ? len - 0.1 : 0.09, 0.08, horiz ? 0.09 : len - 0.1, useCyan ? ledCyan : ledMag, 0, 0.38, 0);
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? len : 0.05, 0.92, horiz ? 0.05 : len),
        glassMat
      );
      pane.position.set(0, 0.84, 0);
      grp.add(pane);
      box(grp, horiz ? len + 0.06 : 0.09, 0.07, horiz ? 0.09 : len + 0.06, inkMat, 0, 1.32, 0);
      const posts = Math.floor(len / 2.4);
      for (let i = 0; i <= posts; i++) {
        const t = -len / 2 + i * (len / posts);
        box(grp, 0.065, 0.98, 0.065, inkMat, horiz ? t : 0, 0.84, horiz ? 0 : t);
      }
      grp.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      g.add(grp);
    };
    // Sleek glass ocean-rail right along the cove deck edge overlooking the yacht & ocean horizon!
    glassOceanRail(15.6, 0.2, 15.6, 9.4, true);
    glassOceanRail(8.0, 9.4, 15.6, 9.4, false);
    glassOceanRail(31.8, -0.55, 49.5, -0.55, false);
    glassOceanRail(49.55, -0.5, 49.55, 49.5, false);
  } else {
    // Miami Beach: Low sunlit driftwood/timber coastal boardwalk posts & rope railing framing the sandy beach
    const postMat = M("#8c5a32", { roughness: 0.82 });
    const ropeMat = M("#e7d3b0", { roughness: 0.85 });
    const coralGlow = GLOW("#f472b6", 1.25);
    const ropeRun = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const steps = Math.max(2, Math.floor(len / 3.0));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        cyl(g, 0.09, 0.11, 1.05, postMat, px, 0.52, pz, 8);
        cyl(g, 0.1, 0.1, 0.07, i % 2 === 0 ? coralGlow : inkMat, px, 1.08, pz, 8);
      }
      box(g, horiz ? len : 0.055, 0.055, horiz ? 0.055 : len, ropeMat, (x0 + x1) / 2, 0.82, (z0 + z1) / 2);
      box(g, horiz ? len : 0.055, 0.055, horiz ? 0.055 : len, ropeMat, (x0 + x1) / 2, 0.48, (z0 + z1) / 2);
    };
    ropeRun(-0.4, -0.55, 17.4, -0.55);
    ropeRun(31.8, -0.55, 49.4, -0.55);
    ropeRun(49.4, -0.5, 49.4, 42.0);
  }

  // Front-left foaming ocean shoreline inside the 50x50 venue corner (+z & -x lower edge)
  const foam = new THREE.MeshBasicMaterial({ color: "#f0fdff", transparent: true, opacity: 0.85 });
  const wet = M("#d9bd86", { roughness: 0.5 });
  box(g, 36, 0.03, 0.7, wet, 17.5, 0.005, 45.1);
  for (let i = 0; i < 48; i++) {
    const fx = -0.5 + (i * 0.75) % 35.5;
    const fz = 45.35 + Math.sin(i * 1.7) * 0.25;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.28 + (i % 3) * 0.08, 8, 6), foam);
    f.scale.set(1.6, 0.12, 0.7);
    f.position.set(fx, 0.02, fz);
    g.add(f);
  }
  for (let i = 0; i < 24; i++) {
    const fz = 27 + i * 0.76;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i % 3) * 0.08, 8, 6), foam);
    f.scale.set(0.7, 0.12, 1.6);
    f.position.set(2.6 + Math.sin(i * 1.3) * 0.25, 0.02, fz);
    g.add(f);
  }
  box(g, 0.7, 0.03, 20, wet, 2.9, 0.005, 36);

  // ── 3. Illuminated Beach Dancefloor Directly in Front of the Stage ──
  const dc = document.createElement("canvas");
  dc.width = 512;
  dc.height = 384;
  const dctx = dc.getContext("2d")!;
  if (isIbiza) {
    // Glowing magenta & cyan illuminated LED dancefloor grid (Ref 01!)
    const dg = dctx.createLinearGradient(0, 0, 512, 384);
    dg.addColorStop(0, "#701a75");
    dg.addColorStop(0.5, "#c026d3");
    dg.addColorStop(1, "#0891b2");
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 512, 384);
    const cols = 8, rows = 6;
    const tw = 512 / cols, th = 384 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hot = (r + c) % 2 === 0;
        dctx.fillStyle = hot ? "rgba(240,171,252,0.58)" : "rgba(103,232,249,0.52)";
        dctx.fillRect(c * tw + 4, r * th + 4, tw - 8, th - 8);
        // Spotlight glow pools
        const rg = dctx.createRadialGradient(c * tw + tw / 2, r * th + th / 2, 2, c * tw + tw / 2, r * th + th / 2, tw * 0.55);
        rg.addColorStop(0, hot ? "rgba(255,255,255,0.55)" : "rgba(224,242,254,0.48)");
        rg.addColorStop(1, "rgba(255,255,255,0)");
        dctx.fillStyle = rg;
        dctx.fillRect(c * tw + 4, r * th + 4, tw - 8, th - 8);
      }
    }
    dctx.strokeStyle = "#2e1c14";
    dctx.lineWidth = 6;
    dctx.strokeRect(3, 3, 506, 378);
  } else {
    // Miami Beach: Vibrant illustrated turquoise & coral-pink boardwalk dancefloor (Ref 05!)
    const dg = dctx.createLinearGradient(0, 0, 512, 384);
    dg.addColorStop(0, "#06b6d4");
    dg.addColorStop(0.5, "#38bdf8");
    dg.addColorStop(1, "#f472b6");
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 512, 384);
    dctx.fillStyle = "rgba(255,255,255,0.22)";
    for (let y = 0; y < 384; y += 32) {
      dctx.fillRect(0, y, 512, 3);
    }
    // Stylized illustrated pink & cream coastal wave graphic across the pad
    dctx.strokeStyle = "#fdf2f8";
    dctx.lineWidth = 10;
    for (const wy of [120, 260]) {
      dctx.beginPath();
      for (let x = 24; x <= 488; x += 16) {
        const y = wy + Math.sin(x * 0.035) * 18;
        if (x === 24) dctx.moveTo(x, y);
        else dctx.lineTo(x, y);
      }
      dctx.stroke();
    }
    dctx.strokeStyle = "#2e1c14";
    dctx.lineWidth = 8;
    dctx.strokeRect(4, 4, 504, 376);
  }
  const danceTex = new THREE.CanvasTexture(dc);
  danceTex.colorSpace = THREE.SRGBColorSpace;
  const dancePad = new THREE.Mesh(
    new THREE.PlaneGeometry(isIbiza ? 13.0 : 12.2, isIbiza ? 8.0 : 8.6),
    new THREE.MeshStandardMaterial({
      map: danceTex,
      emissive: new THREE.Color(isIbiza ? "#d946ef" : "#22d3ee"),
      emissiveIntensity: isIbiza ? 0.55 : 0.25,
      roughness: 0.35
    })
  );
  dancePad.rotation.x = -Math.PI / 2;
  dancePad.position.set(isIbiza ? 25.0 : 24.5, 0.015, isIbiza ? 9.5 : 10.0);
  dancePad.receiveShadow = true;
  g.add(dancePad);

  // ── 4. Beach Stage Coastal Truss Frame (kept strictly BEHIND the stage so booth/screens/speakers stay 100% clear!) ──
  const stageFrame = new THREE.Group();
  const frameMat = isIbiza ? M("#334155", { metalness: 0.55, roughness: 0.35 }) : M("#b97a45", { roughness: 0.7 });
  for (const [px, pz] of [[17.6, -1.2], [31.9, -1.2]]) {
    box(stageFrame, 0.34, 5.4, 0.34, frameMat, px, 2.7, pz, true);
    box(stageFrame, 0.42, 0.14, 0.42, inkMat, px, 0.08, pz);
  }
  box(stageFrame, 14.8, 0.28, 0.28, frameMat, 24.75, 5.3, -1.2);
  box(stageFrame, 14.9, 0.09, 0.09, GLOW(isIbiza ? "#e879f9" : "#22d3ee", 1.55), 24.75, 5.14, -1.04);
  box(stageFrame, 14.9, 0.09, 0.09, GLOW(isIbiza ? "#22d3ee" : "#f472b6", 1.45), 24.75, 5.46, -1.04);
  // Overhead stage festival spotlights along the top truss bar (Ref 01 & 05)
  for (let i = 0; i < 6; i++) {
    const lx = 19.2 + i * 2.2;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.26, 8), inkMat);
    can.position.set(lx, 5.05, -1.02);
    stageFrame.add(can);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6),
      GLOW(i % 2 === 0 ? (isIbiza ? "#e879f9" : "#22d3ee") : (isIbiza ? "#22d3ee" : "#f472b6"), 1.8)
    );
    bulb.position.set(lx, 4.92, -0.96);
    stageFrame.add(bulb);
  }
  g.add(stageFrame);

  // Ibiza signature white coastal VIP terrace pavilion to the left of the stage (Ref 01!)
  if (isIbiza) {
    const pav = new THREE.Group();
    const whiteMat = M("#f8fafc", { roughness: 0.55 });
    for (const [px, pz] of [[-2.6, -1.8], [2.6, -1.8], [-2.6, 1.8], [2.6, 1.8]]) {
      box(pav, 0.22, 3.2, 0.22, whiteMat, px, 1.6, pz, true);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.3, 4), whiteMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 3.85, 0);
    pav.add(roof);
    box(pav, 5.4, 0.16, 3.8, whiteMat, 0, 3.18, 0);
    box(pav, 5.45, 0.08, 0.08, GLOW("#e879f9", 1.5), 0, 3.06, 1.92);
    box(pav, 5.45, 0.08, 0.08, GLOW("#22d3ee", 1.4), 0, 3.06, -1.92);
    pav.position.set(36.8, 0, 3.8);
    g.add(pav);
  }

  // ── 5. Crisscrossed Overhead Warm Edison String Lights (Ref 03!) ──
  const poleSpots: [number, number][] = [
    [9.5, 5.5], [39.5, 5.5],
    [9.5, 16.5], [39.5, 16.5],
    [10.5, 27.5], [38.5, 27.5]
  ];
  for (const [px, pz] of poleSpots) {
    cyl(g, 0.07, 0.09, 5.1, inkMat, px, 2.55, pz, 8);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), GLOW("#fde68a", 1.5));
    finial.position.set(px, 5.16, pz);
    g.add(finial);
  }
  const spans: [number, number, number, number, number, number][] = [
    [9.5, 5.5, 39.5, 16.5, 5.3, 0.62],
    [39.5, 5.5, 9.5, 16.5, 5.3, 0.62],
    [9.5, 16.5, 38.5, 27.5, 5.25, 0.58],
    [39.5, 16.5, 10.5, 27.5, 5.25, 0.58],
    [9.5, 5.5, 9.5, 16.5, 5.2, 0.36],
    [39.5, 5.5, 39.5, 16.5, 5.2, 0.36]
  ];
  for (const [x0, z0, x1, z1, h, sag] of spans) {
    buildEdisonStringLight(g, x0, z0, x1, z1, h, sag, "#fde68a", inkMat);
  }

  // ── 6. Glowing Beach Bonfire Pit + Cozy Sand Beanbags & Low Wood Tables (Ref 03 & 04!) ──
  const bfX = 13.8;
  const bfZ = 15.8;
  buildBonfirePit(g, bfX, bfZ, inkMat);

  const beanbagColors = isIbiza
    ? ["#f8fafc", "#bae6fd", "#f5d0fe", "#fef3c7"]
    : ["#fffbeb", "#fbcfe8", "#a5f3fc", "#fed7aa"];
  const beanbagSpots: [number, number, number][] = [
    [bfX - 2.3, bfZ - 0.6, 1.3],
    [bfX - 1.5, bfZ + 2.1, 0.6],
    [bfX + 1.4, bfZ + 2.3, -0.5],
    [bfX + 2.4, bfZ + 0.5, -1.3],
    [bfX - 0.2, bfZ - 2.4, 0.05]
  ];
  beanbagSpots.forEach(([bx, bz, rot], i) => {
    const bb = buildSandBeanbag(beanbagColors[i % beanbagColors.length], inkMat);
    bb.position.set(bx, 0, bz);
    bb.rotation.y = snapFurnitureYawToIsoGrid(rot);
    g.add(bb);
  });

  for (const [tx, tz, rot] of [
    [bfX - 0.4, bfZ + 3.4, 0.15],
    [bfX + 3.4, bfZ + 2.4, -0.35],
    [35.5, 22.5, 0.25]
  ] as [number, number, number][]) {
    const tbl = buildLowBeachTable(isIbiza ? "#8c5a32" : "#b07b4f", inkMat, true);
    tbl.position.set(tx, 0, tz);
    tbl.rotation.y = snapFurnitureYawToIsoGrid(rot);
    g.add(tbl);
  }

  // ── 7. Striped Beach Umbrellas, Folding Chairs & White Coastal VIP Cabanas ──
  const umbrellaSpots: [number, number][] = isIbiza
    ? [[31.5, 14.5], [36.5, 22.5], [29.5, 26.5], [35.5, 29.5], [14.5, 33.5], [35.5, 33.5]]
    : [[10.5, 26.5], [32.5, 24.5], [36.5, 27.5], [14.5, 33.5], [35.5, 33.5]];
  umbrellaSpots.forEach(([x, z], i) => {
    const u = beachUmbrella(i % 2 ? st.umbrellaB : st.umbrellaA, i % 2 ? st.umbrellaA : st.umbrellaB);
    u.position.set(x, 0, z);
    g.add(u);
    for (const s of [-1, 1]) {
      const ch = beachChair(st.chairCols[(i + s + 2) % st.chairCols.length]);
      ch.position.set(x + s * 0.78, 0, z + 0.35);
      ch.rotation.y = Math.PI;
      g.add(ch);
    }
  });

  for (const [x, z, r] of [
    [7.5, 28, 0.45],
    [41.5, 26, -0.45],
    [8.8, 37, 0.3],
    [40.5, 37, -0.3]
  ] as [number, number, number][]) {
    const cb = cabana(st.cabanaFrame, st.cabanaFabric, st.cabanaStripe);
    cb.position.set(x, 0, z);
    cb.rotation.y = snapFurnitureYawToIsoGrid(r);
    g.add(cb);
  }

  // Colorful illustrated beach balls on the sand (Ref 05 — prominent in Miami, playful accent in Ibiza)
  const ballSpecs: [number, number, string, string, number][] = isIbiza
    ? [[18.2, 15.2, "#e879f9", "#22d3ee", 0.42], [32.6, 13.8, "#38bdf8", "#fbbf24", 0.42]]
    : [
        [18.2, 15.2, "#f97316", "#22d3ee", 0.48],
        [32.0, 14.2, "#f472b6", "#38bdf8", 0.46],
        [15.8, 9.2, "#a855f7", "#f97316", 0.42],
        [28.8, 16.2, "#22d3ee", "#f472b6", 0.46]
      ];
  for (const [bx, bz, cA, cB, r] of ballSpecs) {
    const ball = buildBeachBall(cA, cB, r);
    ball.position.set(bx, r * 0.9, bz);
    ball.rotation.set(bx * 0.4, bz * 0.7, 0.3);
    g.add(ball);
  }

  // ── 8. Original Beach Refreshment Kiosk, Palms with Uplights & Signature Coastal Accent ──
  const k = refreshmentKiosk(st.kioskBody, st.kioskRoof, st.kioskTitle, st.kioskSub, st.kioskFg);
  k.position.set(42.0, 0, 9.5);
  k.rotation.y = -0.6;
  g.add(k);

  for (const [px, pz, s] of [
    [5.8, 9.5, 1.15],
    [43.8, 18.5, 1.12],
    [44.2, 39.5, 1.18],
    [5.2, 41.5, 1.05],
    [35.5, 42.5, 0.98],
    [13.5, 43.0, 0.95]
  ] as [number, number, number][]) {
    const p = palmTree(s, st.palmLeaf);
    p.position.set(px, 0, pz);
    g.add(p);
    // Warm trunk uplight ring at palm base (Ref 01!)
    cyl(g, 0.32, 0.38, 0.1, GLOW(isIbiza ? "#e879f9" : "#fde68a", 1.3), px, 0.05, pz, 10);
  }

  // Original glowing beach venue sign on the right boardwalk/rail
  const sign = textPlane(isIbiza ? "IBIZA • YACHT CLUB" : "MIAMI • SUNSET STAGE", {
    w: 5.4,
    h: 1.5,
    fg: "#ffffff",
    bg: isIbiza ? "#140b29" : "#3b1236",
    border: isIbiza ? "#22d3ee" : "#f472b6",
    glow: isIbiza ? "#e879f9" : "#fb7185",
    sub: isIbiza ? "COASTAL DECK & BONFIRE" : "CORAL BEACH LOUNGE",
    subFg: isIbiza ? "#67e8f9" : "#fde68a"
  });
  sign.position.set(36.2, 2.55, -0.35);
  g.add(sign);
  for (const sx of [34.1, 38.3]) cyl(g, 0.07, 0.08, 2.1, inkMat, sx, 1.05, -0.38, 8);

  if (!isIbiza) {
    // Miami Beach pastel Art Deco lifeguard tower on the right sandy shore
    const lg = new THREE.Group();
    for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      box(lg, 0.14, 2.2, 0.14, M("#fef9c3"), lx, 1.1, lz);
    }
    box(lg, 2.2, 1.5, 2.2, M("#a5f3fc", { roughness: 0.5 }), 0, 2.9, 0, true);
    box(lg, 2.6, 0.18, 2.6, M("#f9a8d4"), 0, 3.75, 0);
    box(lg, 2.24, 0.14, 0.04, GLOW("#f472b6", 1.25), 0, 2.4, 1.12);
    for (let i = 0; i < 6; i++) {
      box(lg, 0.7, 0.08, 0.3, M("#fef9c3"), 0, 0.3 + i * 0.32, 1.1 + (5 - i) * 0.22);
    }
    lg.position.set(35.5, 0, 39.5);
    lg.rotation.y = -0.45;
    g.add(lg);
  }
}

// ---------------------------------------------------------------------------
// OUTDOOR
// ---------------------------------------------------------------------------
function buildOutdoor(g: THREE.Group, city: "bangkok" | "sydney") {
  if (city === "bangkok") {
    // Open-air Chao Phraya riverside night terrace
    const water = new THREE.MeshStandardMaterial({ color: "#0f3b4c", emissive: "#0e4f63", emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.92 });
    box(g, 60, 0.2, 9, water, 24.5, -0.25, 54.5);
    box(g, 9, 0.2, 60, water, 54.5, -0.25, 24.5);
    const shimmer = GLOW("#fbbf24", 0.6);
    for (let i = 0; i < 40; i++) box(g, 0.8 + (i % 3) * 0.4, 0.02, 0.08, shimmer, -2 + ((i * 7.3) % 56), -0.13, 51 + ((i * 3.1) % 7));

    // timber riverside railing
    const wood = M("#6b4423", { roughness: 0.75 });
    const railRun = (horiz: boolean, fixed: number, a0: number, a1: number) => {
      for (let a = a0; a <= a1; a += 2.0) {
        if (horiz) box(g, 0.16, 1.1, 0.16, wood, a, 0.55, fixed);
        else box(g, 0.16, 1.1, 0.16, wood, fixed, 0.55, a);
      }
      if (horiz) {
        box(g, a1 - a0, 0.1, 0.18, wood, (a0 + a1) / 2, 1.08, fixed);
        box(g, a1 - a0, 0.06, 0.1, wood, (a0 + a1) / 2, 0.6, fixed);
      } else {
        box(g, 0.18, 0.1, a1 - a0, wood, fixed, 1.08, (a0 + a1) / 2);
        box(g, 0.1, 0.06, a1 - a0, wood, fixed, 0.6, (a0 + a1) / 2);
      }
    };
    railRun(true, 49.6, -0.5, 49.6);
    railRun(false, 49.6, -0.5, 49.6);
    railRun(true, -0.6, 0, 49.6);

    // long-tail boats on the river
    for (const [bx, bz, r] of [[12, 54, 0.2], [34, 55.5, -0.15], [55, 30, 1.4]] as [number, number, number][]) {
      const boat = new THREE.Group();
      const hull = box(boat, 4.2, 0.45, 0.9, M("#7c2d12", { roughness: 0.6 }), 0, 0, 0);
      void hull;
      box(boat, 2.0, 0.08, 1.0, M("#b45309"), 0, 0.25, 0);
      const canopy = box(boat, 1.8, 0.06, 1.1, M("#f59e0b"), 0, 1.0, 0);
      void canopy;
      for (const s of [-0.8, 0.8]) cyl(boat, 0.03, 0.03, 0.75, wood, s, 0.62, 0, 6);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), GLOW("#fde68a", 1.2));
      lamp.position.set(1.8, 0.5, 0);
      boat.add(lamp);
      boat.position.set(bx, -0.05, bz);
      boat.rotation.y = r;
      g.add(boat);
    }

    // Thai sala pavilions (tiered gilded roofs) as cabanas facing the stage
    const salaRoof = M("#b91c1c", { roughness: 0.5 });
    const gold = M("#f2c14e", { roughness: 0.3, metalness: 0.6 });
    const sala = (x: number, z: number, rot: number) => {
      const s = new THREE.Group();
      for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
        cyl(s, 0.11, 0.13, 2.8, M("#7f1d1d", { roughness: 0.5 }), px, 1.4, pz, 10);
        box(s, 0.3, 0.12, 0.3, gold, px, 2.8, pz);
      }
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(2.7, 0.9, 4), salaRoof);
      r1.rotation.y = Math.PI / 4;
      r1.scale.set(1, 1, 0.85);
      r1.position.y = 3.2;
      r1.castShadow = true;
      s.add(r1);
      const r2 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.8, 4), salaRoof);
      r2.rotation.y = Math.PI / 4;
      r2.position.y = 3.95;
      s.add(r2);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 8), gold);
      spire.position.y = 4.75;
      s.add(spire);
      box(s, 3.3, 0.1, 2.9, gold, 0, 2.78, 0);
      box(s, 2.6, 0.35, 1.2, M("#fde68a", { roughness: 0.7 }), 0, 0.25, -0.6);
      s.position.set(x, 0, z);
      s.rotation.y = snapFurnitureYawToIsoGrid(rot);
      g.add(s);
    };
    sala(8, 30, 0.6);
    sala(41, 31, -0.6);
    sala(8, 40, 0.4);
    sala(41, 40, -0.4);
    sala(24.5, 43, 0);

    // golden hanging lanterns on poles & strings
    const lantern = (x: number, y: number, z: number, col = "#fbbf24") => {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), GLOW(col, 1.2));
      l.scale.set(1, 1.3, 1);
      l.position.set(x, y, z);
      g.add(l);
      cyl(g, 0.05, 0.07, 0.12, gold, x, y - 0.36, z, 8);
    };
    for (const [px, pz] of [[5, 22], [44.5, 22], [5, 46], [44.5, 46], [16, 47.5], [33, 47.5]] as [number, number][]) {
      cyl(g, 0.07, 0.09, 3.6, M("#3f2a1d"), px, 1.8, pz, 8);
      box(g, 1.2, 0.07, 0.07, M("#3f2a1d"), px + 0.5, 3.55, pz);
      lantern(px + 1.0, 3.1, pz);
    }
    for (let row = 0; row < 3; row++) {
      const z = 26 + row * 7;
      for (let i = 0; i <= 24; i++) {
        const x = 6 + i * 1.55;
        lantern(x, 4.6 - Math.sin((i / 24) * Math.PI) * 0.6, z, ["#fbbf24", "#ef4444", "#f59e0b"][(i + row) % 3]);
      }
    }

    // tropical plants: banana & frangipani in planters
    for (const [px, pz] of [[3, 8], [46, 8], [3, 34], [46.5, 35], [20, 48], [30, 48]] as [number, number][]) {
      const p = leafyTree("#2f8f46", 1.0);
      p.position.set(px, 0, pz);
      g.add(p);
    }

    // outdoor lounge chairs facing the stage
    for (const [x, z, r] of [[14, 33, 0.1], [17, 33.5, 0], [32, 33.5, 0], [35, 33, -0.1], [15, 37, 0.1], [34, 37, -0.1]] as [number, number, number][]) {
      const ch = beachChair(["#b45309", "#fde68a"][Math.round(x) % 2]);
      ch.position.set(x, 0, z);
      ch.rotation.y = Math.PI;
      g.add(ch);
    }
    // riverside night sky stars
    const sm = new THREE.MeshBasicMaterial({ color: "#fef3c7" });
    for (let i = 0; i < 90; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), sm);
      s.position.set(-12 + ((i * 37.7) % 76), 8 + ((i * 13.3) % 20), -24 + ((i * 19.1) % 28));
      g.add(s);
    }
  } else {
    // Sydney open-air Harbour Deck: coastal timber boardwalk, sails & sandstone planters
    const water = new THREE.MeshStandardMaterial({ color: "#0c4a6e", emissive: "#0369a1", emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.45, transparent: true, opacity: 0.92 });
    box(g, 60, 0.2, 8, water, 24.5, -0.25, 54.5);
    const shimmer = GLOW("#e0f2fe", 0.5);
    for (let i = 0; i < 40; i++) box(g, 0.8 + (i % 3) * 0.4, 0.02, 0.08, shimmer, -2 + ((i * 7.3) % 56), -0.13, 51.5 + ((i * 3.1) % 6));

    // sailboat silhouettes
    for (const [bx, bz, s] of [[10, 54, 1], [30, 55, 0.8], [42, 53.5, 1.1]] as [number, number, number][]) {
      const b = new THREE.Group();
      box(b, 2.4 * s, 0.4 * s, 0.8 * s, M("#f8fafc"), 0, 0, 0);
      cyl(b, 0.04, 0.04, 3.2 * s, M("#475569"), 0, 1.6 * s, 0, 6);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.0 * s, 2.6 * s, 3), M("#ffffff", { side: THREE.DoubleSide }));
      sail.scale.set(1, 1, 0.08);
      sail.position.set(0.5 * s, 1.7 * s, 0);
      b.add(sail);
      b.position.set(bx, -0.05, bz);
      g.add(b);
    }

    // sandstone balustrade around the deck edges
    const sand = M("#e3cfae", { roughness: 0.85 });
    const sandDark = M("#cdb48c", { roughness: 0.85 });
    const bal = (horiz: boolean, fixed: number, a0: number, a1: number) => {
      if (horiz) box(g, a1 - a0, 0.7, 0.5, sand, (a0 + a1) / 2, 0.35, fixed);
      else box(g, 0.5, 0.7, a1 - a0, sand, fixed, 0.35, (a0 + a1) / 2);
      for (let a = a0; a <= a1; a += 3.0) {
        if (horiz) box(g, 0.7, 1.0, 0.7, sandDark, a, 0.5, fixed);
        else box(g, 0.7, 1.0, 0.7, sandDark, fixed, 0.5, a);
      }
      if (horiz) box(g, a1 - a0, 0.14, 0.66, sandDark, (a0 + a1) / 2, 0.77, fixed);
      else box(g, 0.66, 0.14, a1 - a0, sandDark, fixed, 0.77, (a0 + a1) / 2);
    };
    bal(true, 49.6, -0.5, 49.6);
    bal(false, 49.6, -0.5, 49.6);
    bal(true, -0.6, 0, 49.6);
    bal(false, -0.6, 0, 49.6);

    // white shade sail canopies stretched over lounge zones
    const sailMat = M("#f8fafc", { roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const poleMat = M("#94a3b8", { metalness: 0.6, roughness: 0.35 });
    const shadeSail = (x: number, z: number, rot: number) => {
      const s = new THREE.Group();
      const corners: [number, number, number][] = [[-3, 3.8, -2.6], [3, 3.0, -2.6], [3, 3.8, 2.6], [-3, 3.0, 2.6]];
      for (const [px, py, pz] of corners) cyl(s, 0.07, 0.09, py, poleMat, px, py / 2, pz, 8);
      const geo = new THREE.BufferGeometry();
      const v = new Float32Array([
        -3, 3.8, -2.6, 3, 3.0, -2.6, 3, 3.8, 2.6,
        -3, 3.8, -2.6, 3, 3.8, 2.6, -3, 3.0, 2.6
      ]);
      geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
      geo.computeVertexNormals();
      const sail = new THREE.Mesh(geo, sailMat);
      sail.castShadow = true;
      s.add(sail);
      s.position.set(x, 0, z);
      s.rotation.y = snapFurnitureYawToIsoGrid(rot);
      g.add(s);
    };
    shadeSail(10, 34, 0.2);
    shadeSail(39, 34, -0.2);
    shadeSail(24.5, 41, 0);

    // sandstone planters with coastal plants (banksia / coastal rosemary)
    for (const [px, pz] of [[4, 12], [45.5, 12], [4, 26], [45.5, 26], [4, 42], [45.5, 42], [17, 47.5], [32, 47.5]] as [number, number][]) {
      box(g, 1.6, 0.8, 1.6, sand, px, 0.4, pz, true);
      box(g, 1.75, 0.12, 1.75, sandDark, px, 0.82, pz);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), M("#5f8f6b", { roughness: 0.8 }));
      bush.scale.set(1, 0.8, 1);
      bush.position.set(px, 1.3, pz);
      bush.castShadow = true;
      g.add(bush);
      for (let k = 0; k < 3; k++) {
        const spike = cyl(g, 0.06, 0.08, 0.4, M("#d4a72c"), px + Math.cos(k * 2.1) * 0.35, 1.85, pz + Math.sin(k * 2.1) * 0.35, 6);
        void spike;
      }
    }

    // coastal timber boardwalk strip along the front edge
    const plank = M("#c89b62", { roughness: 0.8 });
    const plank2 = M("#b98a52", { roughness: 0.8 });
    for (let x = 0; x < 50; x += 0.5) box(g, 0.44, 0.04, 2.4, Math.round(x * 2) % 2 ? plank : plank2, x, 0.015, 48.2);

    // outdoor beach chairs / loungers facing the stage
    for (const [x, z, r] of [[9, 37, 0.3], [11.5, 37.5, 0.3], [38, 37.5, -0.3], [40.5, 37, -0.3], [22, 44, 0], [27, 44, 0]] as [number, number, number][]) {
      const ch = beachChair(["#38bdf8", "#f8fafc", "#fbbf24"][Math.round(x) % 3]);
      ch.position.set(x, 0, z);
      ch.rotation.y = Math.PI;
      g.add(ch);
    }
    // festoon lights
    const bulb = GLOW("#fef3c7", 1.2);
    for (let row = 0; row < 2; row++) {
      const z = 24 + row * 12;
      for (let i = 0; i <= 30; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), bulb);
        b.position.set(4 + i * 1.4, 4.4 - Math.sin((i / 30) * Math.PI) * 0.6, z);
        g.add(b);
      }
    }
    const sm = new THREE.MeshBasicMaterial({ color: "#f8fafc" });
    for (let i = 0; i < 80; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), sm);
      s.position.set(-12 + ((i * 37.7) % 76), 8 + ((i * 13.3) % 20), -24 + ((i * 19.1) % 28));
      g.add(s);
    }
  }
}

// ---------------------------------------------------------------------------
// UNDERGROUND
// ---------------------------------------------------------------------------
function tileWallTexture(base: string, grout: string, tint: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const off = ((y / 16) % 2) * 16;
    for (let x = -32; x < 256; x += 32) {
      ctx.fillStyle = ((x + y) / 16) % 3 === 0 ? tint : base;
      ctx.fillRect(x + off + 1.5, y + 1.5, 29, 13);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function buildUnderground(g: THREE.Group, city: "berlin" | "london") {
  const berlin = city === "berlin";
  // Enclosed subterranean ceiling slab high above (dark), plus perimeter cutaway walls on front/right edges
  const wallTex = berlin ? tileWallTexture("#d6d3c9", "#6b6a66", "#b8bcc2") : tileWallTexture("#f3ead6", "#8a2f25", "#e6dcc4");
  wallTex.repeat.set(18, 2);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.45 });
  const trim = M(berlin ? "#3f3f46" : "#7f1d1d", { roughness: 0.5 });
  // Recessed rear tunnel retaining wall (z = -3.6) behind the sunken platform-level subway tracks
  const backOverlay = new THREE.Mesh(new THREE.PlaneGeometry(50.2, 3.85), wallMat);
  backOverlay.position.set(24.5, 1.9, -3.58);
  g.add(backOverlay);
  const leftTex = wallTex.clone();
  leftTex.repeat.set(18, 2);
  const leftOverlay = new THREE.Mesh(new THREE.PlaneGeometry(50.2, 3.7), new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.45 }));
  leftOverlay.rotation.y = Math.PI / 2;
  leftOverlay.position.set(-0.63, 1.85, 24.5);
  g.add(leftOverlay);
  // horizontal coloured station band (Berlin yellow line / London deep-red band)
  const bandMat = M(berlin ? "#eab308" : "#b91c1c", { roughness: 0.4 });
  box(g, 50.2, 0.28, 0.04, bandMat, 24.5, 2.9, -3.54);
  box(g, 0.04, 0.28, 50.2, bandMat, -0.6, 2.9, 24.5);
  // lower front & right subterranean cutaway walls (low, so the platform stays visible)
  box(g, 51.4, 1.0, 0.5, wallMat, 24.5, -0.2, 49.8);
  box(g, 0.5, 1.0, 51.4, wallMat, 49.8, -0.2, 24.5);
  box(g, 51.4, 0.1, 0.56, trim, 24.5, 0.34, 49.8);
  box(g, 0.56, 0.1, 51.4, trim, 49.8, 0.34, 24.5);

  // Sunken platform-level Tube / U-Bahn track pit directly behind the back arches (z = -0.6 to -3.6)
  const trackPit = M("#0b0d14", { roughness: 0.95 });
  box(g, 50.6, 0.7, 3.1, trackPit, 24.5, -0.78, -2.1);
  const backRail = M("#cbd5e1", { metalness: 0.85, roughness: 0.25 });
  box(g, 50.4, 0.1, 0.1, backRail, 24.5, -0.38, -1.55);
  box(g, 50.4, 0.1, 0.1, backRail, 24.5, -0.38, -2.65);
  const backSleeper = M("#4a3728", { roughness: 0.9 });
  for (let x = 0.5; x <= 49; x += 0.95) {
    box(g, 0.24, 0.08, 1.8, backSleeper, x, -0.44, -2.1);
  }
  // Yellow platform-edge tactile warning strip along back platform edge
  box(g, 50.0, 0.04, 0.32, M("#facc15", { roughness: 0.55 }), 24.5, 0.02, -0.32);

  // graffiti murals on the tiled walls
  const gm1 = graffitiTexture(berlin ? "#3a3a40" : "#2a1a1a", berlin ? ["#22d3ee", "#f59e0b", "#ef4444", "#a3e635"] : ["#f97316", "#38bdf8", "#facc15", "#e879f9"], berlin ? 7 : 19, berlin ? "UNTERGRUND" : "SOHO SOUND");
  const m1 = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.2), new THREE.MeshBasicMaterial({ map: gm1 }));
  m1.position.set(41.5, 1.6, -3.52);
  g.add(m1);
  const gm2 = graffitiTexture(berlin ? "#2f3138" : "#241616", berlin ? ["#f43f5e", "#38bdf8", "#fde047", "#c084fc"] : ["#22c55e", "#fb7185", "#fbbf24", "#60a5fa"], berlin ? 31 : 43, berlin ? "BERLIN BASS" : "EAST END");
  const m2 = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.2), new THREE.MeshBasicMaterial({ map: gm2 }));
  m2.rotation.y = Math.PI / 2;
  m2.position.set(-0.6, 1.6, 33);
  g.add(m2);

  // Solid brick / concrete upper surface street deck slab supported cleanly by the arches & columns (y = 3.8..4.12)
  const deckSlabMat = M(berlin ? "#4b5563" : "#7c3226", { roughness: 0.82 });
  box(g, 51.2, 0.34, 6.6, deckSlabMat, 24.5, 3.95, -3.75, true);
  box(g, 51.2, 0.14, 0.24, M(berlin ? "#22d3ee" : "#fbbf24", { roughness: 0.3 }), 24.5, 3.82, -0.42);

  if (!berlin) {
    // London: vaulted Victorian brick railway arches cleanly supporting the upper street deck (zero clipping!)
    const brick = M("#8b3a2c", { roughness: 0.88 });
    const coveGlow = GLOW("#fbbf24", 1.75);
    const archSpan = 6.2;
    for (let i = 0; i < 8; i++) {
      const px = 1.2 + i * archSpan;
      box(g, 0.85, 3.8, 0.85, brick, px, 1.9, -0.58, true);
      if (i < 7) {
        const cx = px + archSpan / 2;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.28, 8, 22, Math.PI), brick);
        arch.position.set(cx, 1.2, -0.55);
        g.add(arch);
        // Warm architectural cove uplight nestled cleanly inside each arch
        box(g, 3.2, 0.1, 0.14, coveGlow, cx, 3.68, -0.78);
      }
    }
    box(g, 0.85, 3.8, 0.85, brick, 49.4, 1.9, -0.58, true);
  } else {
    // Berlin: brutalist concrete bunker columns supporting the upper surface deck + electric techno neon strips
    const conc = M("#6b7280", { roughness: 0.92 });
    const neonA = GLOW("#22d3ee", 2.0);
    const neonB = GLOW("#a855f7", 1.95);
    const colXs = [2, 9.5, 17, 32, 39.5, 47];
    colXs.forEach((x, idx) => {
      box(g, 0.95, 3.8, 0.95, conc, x, 1.9, -0.55, true);
      box(g, 1.25, 0.28, 1.25, M("#374151"), x, 3.72, -0.55);
      // Sleek vertical neon LED strip on each bunker column
      box(g, 0.12, 3.1, 0.08, idx % 2 === 0 ? neonA : neonB, x, 1.9, -0.04);
    });
  }

  // Industrial pipes running along the upper walls
  const pipeMats = berlin ? [M("#52525b", { metalness: 0.7, roughness: 0.35 }), M("#78716c", { metalness: 0.6 })] : [M("#374151", { metalness: 0.7, roughness: 0.35 }), M("#7f1d1d", { metalness: 0.4 })];
  pipeMats.forEach((pm, i) => {
    const p1 = cyl(g, 0.12, 0.12, 50.2, pm, 24.5, 3.45 - i * 0.3, -3.42, 10);
    p1.rotation.z = Math.PI / 2;
    const p2 = cyl(g, 0.12, 0.12, 50.2, pm, -0.42, 3.45 - i * 0.3, 24.5, 10);
    p2.rotation.x = Math.PI / 2;
  });

  // Sunken train tracks along the front-left edge
  const pit = M("#0b0d12", { roughness: 0.95 });
  box(g, 34, 1.4, 3.6, pit, 16.5, -1.0, 51.6);
  const rail = M("#9ca3af", { metalness: 0.85, roughness: 0.25 });
  for (const rz of [51.0, 52.3]) {
    const r = box(g, 34, 0.12, 0.1, rail, 16.5, -0.62, rz);
    void r;
  }
  const sleeper = M("#3f2f23", { roughness: 0.9 });
  for (let x = 0; x <= 33; x += 0.9) box(g, 0.28, 0.1, 1.9, sleeper, x, -0.72, 51.65);
  // platform edge with yellow tactile safety strip
  const tactile = M("#facc15", { roughness: 0.6 });
  box(g, 34.5, 0.04, 0.55, tactile, 16.5, 0.012, 49.15);
  for (let x = 0; x <= 34; x += 0.6) cyl(g, 0.05, 0.05, 0.03, M("#eab308"), x, 0.04, 49.15, 6);
  // dark iron station railings separating platform from the track pit (with a gap)
  const iron = M("#1c1f26", { metalness: 0.7, roughness: 0.4 });
  for (let x = 0; x <= 34; x += 1.6) {
    if (x > 24 && x < 28) continue;
    box(g, 0.07, 1.05, 0.07, iron, x, 0.52, 49.6);
  }
  for (const y of [0.55, 1.02]) {
    box(g, 24.2, 0.06, 0.06, iron, 12, y, 49.6);
    box(g, 6.2, 0.06, 0.06, iron, 31, y, 49.6);
  }

  // Wide descending concrete subway stairs leading into the platform (front-right)
  const conc = M("#9ca3af", { roughness: 0.85 });
  const stairs = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    box(stairs, 5.0, 0.22, 0.55, conc, 0, 0.11 + i * 0.22, -i * 0.55);
  }
  box(stairs, 5.4, 1.7, 0.3, M("#4b5563"), 0, 0.85, -3.9);
  // roped / railed balustrade on both sides
  const brass = M(berlin ? "#a1a1aa" : "#b45309", { metalness: 0.7, roughness: 0.3 });
  for (const sx of [-2.65, 2.65]) {
    for (let i = 0; i < 4; i++) box(stairs, 0.07, 0.95, 0.07, iron, sx, 0.6 + i * 0.4, -i * 1.1);
    const hr = box(stairs, 0.06, 0.06, 4.2, brass, sx, 1.35, -1.7);
    hr.rotation.x = -0.36;
  }
  stairs.position.set(42.5, 0, 49.2);
  g.add(stairs);
  // stair canopy sign
  const stSign = textPlane(berlin ? "AUSGANG" : "WAY OUT", { w: 2.4, h: 0.5, fg: "#ffffff", bg: berlin ? "#1d4ed8" : "#1e3a8a" });
  stSign.position.set(42.5, 2.6, 49.0);
  g.add(stSign);

  // Overhead hanging transit directional signs
  const hanging = (x: number, z: number, text: string, sub: string, bg: string, fg: string) => {
    const grp = new THREE.Group();
    for (const sx of [-1.3, 1.3]) cyl(grp, 0.025, 0.025, 1.2, iron, sx, 4.3, 0, 6);
    const s = textPlane(text, { w: 3.6, h: 0.9, fg, bg, sub, subFg: fg, border: fg });
    s.position.set(0, 3.25, 0.03);
    grp.add(s);
    const s2 = s.clone();
    s2.rotation.y = Math.PI;
    s2.position.z = -0.03;
    grp.add(s2);
    box(grp, 3.7, 1.0, 0.05, M(bg), 0, 3.25, 0);
    grp.position.set(x, 0, z);
    g.add(grp);
  };
  if (berlin) {
    hanging(12, 20, "← ALEXANDERPLATZ", "U-BAHN LINIE 8 · BAHNSTEIG", "#facc15", "#111827");
    hanging(37, 24, "KREUZBERG →", "AUSGANG · CITY WEST", "#facc15", "#111827");
    hanging(24.5, 33, "GLEIS 1 · ZUM AUSGANG", "BITTE ZURÜCKBLEIBEN", "#111827", "#facc15");
  } else {
    hanging(12, 20, "← SOHO & WEST END", "PLATFORM 2 · MIND THE GAP", "#1e3a8a", "#ffffff");
    hanging(37, 24, "EAST END →", "WAY OUT · CAMDEN LINE", "#1e3a8a", "#ffffff");
    hanging(24.5, 33, "OVERGROUND · NIGHT SERVICE", "STAND BEHIND THE YELLOW LINE", "#b91c1c", "#ffffff");
  }

  // EXIT gate & metal turnstiles on the back-left wall
  const gate = new THREE.Group();
  box(gate, 3.4, 2.6, 0.2, M("#111827"), 0, 1.3, 0);
  const exit = textPlane("EXIT", { w: 1.6, h: 0.5, fg: "#ffffff", bg: "#15803d" });
  exit.position.set(0, 2.95, 0.12);
  gate.add(exit);
  box(gate, 1.8, 0.6, 0.06, M("#15803d"), 0, 2.95, 0.08);
  exit.position.z = 0.12;
  gate.position.set(7.5, 0, -0.45);
  g.add(gate);
  for (let i = 0; i < 3; i++) {
    const ts = new THREE.Group();
    box(ts, 0.35, 1.0, 1.4, M("#6b7280", { metalness: 0.7, roughness: 0.3 }), 0, 0.5, 0, true);
    const hub = cyl(ts, 0.08, 0.08, 0.2, M("#d1d5db", { metalness: 0.8 }), 0.2, 0.95, 0, 8);
    hub.rotation.z = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const arm = cyl(ts, 0.03, 0.03, 0.7, M("#e5e7eb", { metalness: 0.8 }), 0.3, 0.95, 0, 6);
      arm.rotation.x = (k / 3) * Math.PI * 2 + 0.5;
      arm.position.y = 0.95 + Math.cos((k / 3) * Math.PI * 2) * 0.25;
    }
    ts.position.set(5.2 + i * 1.15, 0, 1.6);
    g.add(ts);
  }

  // Warm wooden station benches arranged facing the stage
  const benchWood = berlin ? "#8a5a34" : "#a16207";
  for (const [x, z, r] of [[12, 30, 0.2], [37, 30, -0.2], [14, 38, 0.1], [35, 38, -0.1], [24.5, 43, 0], [8, 24, 1.2], [42, 36, -1.2]] as [number, number, number][]) {
    const b = bench(benchWood, 2.8);
    b.position.set(x, 0, z);
    b.rotation.y = snapFurnitureYawToIsoGrid(r);
    g.add(b);
  }

  // Original StudioFeed refreshment vending machine
  const vm = vendingMachine(berlin ? "#22d3ee" : "#818cf8");
  vm.position.set(46.5, 0, 6.5);
  vm.rotation.y = -Math.PI / 2;
  g.add(vm);
  const vm2 = vendingMachine(berlin ? "#22d3ee" : "#818cf8");
  vm2.position.set(46.5, 0, 8.0);
  vm2.rotation.y = -Math.PI / 2;
  g.add(vm2);

  // Moody underground lighting: hanging caged lamps + Berlin red/amber strobes
  for (const [x, z] of [[10, 12], [39, 12], [10, 28], [39, 28], [24.5, 22]] as [number, number][]) {
    cyl(g, 0.02, 0.02, 0.8, iron, x, 4.4, z, 6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), GLOW(berlin ? "#fbbf24" : "#fde68a", 1.0));
    lamp.position.set(x, 3.9, z);
    g.add(lamp);
    const l = new THREE.PointLight(berlin ? 0xf59e0b : 0xfde68a, 3, 10, 1.6);
    l.position.set(x, 3.6, z);
    g.add(l);
  }
  if (berlin) {
    for (const [x, z, c] of [[18, 17, "#ef4444"], [31, 17, "#f59e0b"], [18, 26, "#f59e0b"], [31, 26, "#ef4444"]] as [number, number, string][]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), GLOW(c, 1.6));
      st.position.set(x, 3.7, z);
      g.add(st);
    }
  } else {
    // London: steel girder cross-beams overhead
    const girder = M("#1f2937", { metalness: 0.75, roughness: 0.35 });
    for (const z of [-0.2, 49.8]) box(g, 50, 0.3, 0.35, girder, 24.5, 4.6, z);
    box(g, 0.35, 0.3, 50, girder, -0.2, 4.6, 24.5);
  }
}


/** Build the custom glowing DEPARTURES split-flap / LED flight board texture. */
function makeDeparturesBoardMesh(w: number, h: number): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext("2d")!;

  // Sleek dark navy-slate terminal display housing
  ctx.fillStyle = "#0b1324";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  // Header bar
  ctx.fillStyle = "#0f2747";
  ctx.fillRect(14, 14, c.width - 28, 62);
  ctx.fillStyle = "#fbbf24";
  ctx.font = "900 30px 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("DEPARTURES", 34, 46);
  ctx.fillStyle = "#bae6fd";
  ctx.font = "700 20px 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("STUDIOFEED INTERNATIONAL", c.width - 34, 46);

  // Column labels
  ctx.fillStyle = "#94a3b8";
  ctx.font = "800 16px 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("FLIGHT", 34, 96);
  ctx.fillText("DESTINATION", 150, 96);
  ctx.fillText("GATE", 448, 96);
  ctx.fillText("STATUS", 564, 96);

  const rows: [string, string, string, string, string][] = [
    ["SF 101", "TOKYO", "A1", "BOARDING", "#4ade80"],
    ["SF 204", "NEW YORK", "A2", "ON TIME", "#38bdf8"],
    ["SF 318", "LONDON", "B1", "BOARDING", "#4ade80"],
    ["SF 405", "SEOUL", "B2", "ON TIME", "#38bdf8"],
    ["SF 512", "IBIZA", "C1", "FINAL CALL", "#fbbf24"],
    ["SF 609", "BANGKOK", "C2", "ON TIME", "#38bdf8"],
    ["SF 720", "RIO DE JANEIRO", "D1", "ON TIME", "#38bdf8"],
  ];

  rows.forEach(([flt, dest, gate, status, stCol], idx) => {
    const y = 128 + idx * 35;
    ctx.fillStyle = idx % 2 === 0 ? "rgba(30, 58, 95, 0.36)" : "rgba(15, 23, 42, 0.36)";
    ctx.fillRect(22, y - 15, c.width - 44, 30);

    ctx.fillStyle = "#fde68a";
    ctx.font = "800 20px monospace";
    ctx.textAlign = "left";
    ctx.fillText(flt, 34, y);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 20px 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(dest, 150, y);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "900 20px monospace";
    ctx.fillText(gate, 454, y);

    ctx.fillStyle = stCol;
    ctx.font = "900 18px 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(status, 564, y);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
}

/** Build a clean airport gate podium & illuminated overhead gate sign. */
function buildGatePodium(g: THREE.Object3D, x: number, z: number, rotY: number, gateCode: string, dest: string) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;

  const oak = M("#c89664", { roughness: 0.55 });
  const white = M("#f8fafc", { roughness: 0.42 });
  const navy = M("#0f2747", { roughness: 0.48 });
  const steel = M("#475569", { roughness: 0.35, metalness: 0.55 });

  // Gate counter desk
  box(grp, 2.2, 0.92, 0.68, white, 0, 0.46, 0, true);
  box(grp, 2.26, 0.08, 0.76, oak, 0, 0.94, 0);
  box(grp, 2.1, 0.14, 0.05, GLOW("#0ea5e9", 0.85), 0, 0.16, 0.35);
  // Boarding pass scanner & monitor on desk
  box(grp, 0.38, 0.28, 0.06, navy, -0.52, 1.14, -0.06);
  box(grp, 0.32, 0.22, 0.02, GLOW("#38bdf8", 0.9), -0.52, 1.14, -0.02);

  // Twin slim steel stanchion poles holding overhead illuminated gate sign
  for (const px of [-0.95, 0.95]) {
    cyl(grp, 0.045, 0.055, 2.95, steel, px, 1.48, -0.22, 10);
  }
  box(grp, 2.55, 0.76, 0.16, navy, 0, 2.85, -0.22, true);
  const sign = textPlane(gateCode, {
    w: 2.42, h: 0.66, fg: "#fbbf24", bg: "#0f2747", glow: "#f59e0b", sub: dest, subFg: "#e0f2fe"
  });
  sign.position.set(0, 2.85, -0.13);
  grp.add(sign);

  g.add(grp);
}

/** Build The Hub international airport terminal interior architecture. */
function buildAirportTerminal(g: THREE.Group) {
  const stone = M("#e7e0d3", { roughness: 0.65 });
  const mullion = M("#3b2a22", { roughness: 0.55, metalness: 0.22 }); // warm espresso-brown chibi steel mullions
  const truss = M("#475569", { roughness: 0.45, metalness: 0.45 });
  const chrome = M("#cbd5e1", { roughness: 0.22, metalness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: getGlassReflectionTexture("#bae6fd"),
    roughness: 0.10,
    metalness: 0.14,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ledBlue = GLOW("#38bdf8", 0.95);
  const ledWarm = GLOW("#fde68a", 0.85);

  const WALL_H = 5.4;

  // ── 1. Soaring North Glass Curtain-Wall Terminal Windows (z = -0.38, x = -0.4..50.4) ──
  // Low warm terrazzo knee-wall & brushed sill
  box(g, 51.0, 0.64, 0.34, stone, 25.0, 0.32, -0.38, true);
  box(g, 51.0, 0.08, 0.42, chrome, 25.0, 0.66, -0.38);
  box(g, 50.6, 0.05, 0.05, ledBlue, 25.0, 0.58, -0.18);

  // Crystal-clear tall terminal glass curtain wall (planes stay 100% crisp through glass!)
  const northGlass = new THREE.Mesh(new THREE.PlaneGeometry(50.8, WALL_H - 0.65), glass);
  northGlass.position.set(25.0, 0.65 + (WALL_H - 0.65) / 2, -0.42);
  g.add(northGlass);

  // Vertical chibi structural steel mullions + horizontal transoms + angled roof-truss ribs
  box(g, 51.0, 0.14, 0.24, mullion, 25.0, 3.15, -0.40);
  box(g, 51.0, 0.26, 0.36, mullion, 25.0, WALL_H + 0.05, -0.42);
  for (let x = 0; x <= 50; x += 4) {
    const col = box(g, 0.18, WALL_H, 0.22, mullion, x, WALL_H / 2, -0.40);
    col.rotation.x = 0.04; // subtle modern outward airport-glass tilt!
    // Overhead sweeping terminal roof-truss rib (tucked high along the back wall so view is never obstructed)
    if (x % 8 === 0) {
      const rib = box(g, 0.20, 0.22, 3.2, truss, x, WALL_H + 0.32, 0.95);
      rib.rotation.x = -0.16;
      const sconce = box(g, 0.36, 0.06, 0.36, ledWarm, x, WALL_H - 0.05, 0.25);
      void sconce;
    }
  }

  // ── 2. Soaring West Glass Curtain-Wall Terminal Windows (x = -0.38, z = -0.4..50.4) ──
  box(g, 0.34, 0.64, 51.0, stone, -0.38, 0.32, 25.0, true);
  box(g, 0.42, 0.08, 51.0, chrome, -0.38, 0.66, 25.0);
  box(g, 0.05, 0.05, 50.6, ledBlue, -0.18, 0.58, 25.0);

  const westGlass = new THREE.Mesh(new THREE.PlaneGeometry(50.8, WALL_H - 0.65), glass);
  westGlass.rotation.y = Math.PI / 2;
  westGlass.position.set(-0.42, 0.65 + (WALL_H - 0.65) / 2, 25.0);
  g.add(westGlass);

  box(g, 0.24, 0.14, 51.0, mullion, -0.40, 3.15, 25.0);
  box(g, 0.36, 0.26, 51.0, mullion, -0.42, WALL_H + 0.05, 25.0);
  for (let z = 0; z <= 50; z += 4) {
    const col = box(g, 0.22, WALL_H, 0.18, mullion, -0.40, WALL_H / 2, z);
    col.rotation.z = -0.04;
    if (z % 8 === 0) {
      const rib = box(g, 3.2, 0.22, 0.20, truss, 0.95, WALL_H + 0.32, z);
      rib.rotation.z = 0.16;
      box(g, 0.36, 0.06, 0.36, ledWarm, 0.25, WALL_H - 0.05, z);
    }
  }

  // Subtle low architectural baseboard along outer south & east edges (never blocks view)
  box(g, 50.6, 0.18, 0.22, stone, 25.0, 0.09, 50.25);
  box(g, 0.22, 0.18, 50.6, stone, 50.25, 0.09, 25.0);

  // ── 3. Prominent Glowing DEPARTURES Split-Flap / LED Flight Boards ──
  // Primary North Concourse Departures Board (facing south into the atrium)
  const depGroupN = new THREE.Group();
  depGroupN.position.set(18.8, 0, 0.62);
  for (const px of [-2.4, 2.4]) {
    cyl(depGroupN, 0.07, 0.08, 3.7, truss, px, 1.85, 0, 10);
  }
  box(depGroupN, 5.4, 2.65, 0.22, M("#0f172a"), 0, 2.85, 0, true);
  const depFaceN = makeDeparturesBoardMesh(5.2, 2.5);
  depFaceN.position.set(0, 2.85, 0.12);
  depGroupN.add(depFaceN);
  g.add(depGroupN);

  // Secondary West Concourse Departures Board (facing east)
  const depGroupW = new THREE.Group();
  depGroupW.position.set(0.62, 0, 13.0);
  depGroupW.rotation.y = Math.PI / 2;
  for (const px of [-1.7, 1.7]) {
    cyl(depGroupW, 0.06, 0.07, 3.4, truss, px, 1.7, 0, 10);
  }
  box(depGroupW, 3.9, 1.95, 0.2, M("#0f172a"), 0, 2.6, 0, true);
  const depFaceW = makeDeparturesBoardMesh(3.75, 1.82);
  depFaceW.position.set(0, 2.6, 0.11);
  depGroupW.add(depFaceW);
  g.add(depGroupW);

  // ── 4. Airport Gate Podiums & Illuminated Gate Signs ──
  buildGatePodium(g, 9.6, 0.9, 0, "GATE A1", "TOKYO · BOARDING");
  buildGatePodium(g, 26.8, 0.9, 0, "GATE A2", "NEW YORK · ON TIME");
  buildGatePodium(g, 37.5, 0.9, 0, "GATE A3", "SEOUL · ON TIME");
  buildGatePodium(g, 0.9, 5.5, Math.PI / 2, "GATE B1", "LONDON · BOARDING");
  buildGatePodium(g, 0.9, 19.5, Math.PI / 2, "GATE B2", "IBIZA · FINAL CALL");

  // ── 5. Cozy Terminal Espresso & Café Kiosk (East Concourse, x=39.5, z=4.8) ──
  const cafe = new THREE.Group();
  cafe.position.set(39.5, 0, 4.8);
  const oak = M("#b8804a", { roughness: 0.58 });
  const cream = M("#faf5eb", { roughness: 0.5 });
  const darkRoof = M("#1e293b", { roughness: 0.5 });
  box(cafe, 4.6, 1.05, 1.2, oak, 0, 0.525, 0, true);
  box(cafe, 4.8, 0.1, 1.35, cream, 0, 1.08, 0);
  // Slatted canopy posts + roof fascia
  for (const px of [-2.1, 2.1]) {
    box(cafe, 0.14, 2.75, 0.14, darkRoof, px, 1.38, -0.45);
  }
  box(cafe, 5.0, 0.55, 1.8, darkRoof, 0, 2.85, 0, true);
  const cafeSign = textPlane("THE HUB ESPRESSO", {
    w: 4.5, h: 0.44, fg: "#fef3c7", bg: "#1e293b", glow: "#f59e0b", sub: "COFFEE · PASTRIES · JUICE", subFg: "#7dd3fc"
  });
  cafeSign.position.set(0, 2.85, 0.92);
  cafe.add(cafeSign);
  // Espresso machine & pastry dome on counter
  box(cafe, 0.72, 0.52, 0.48, chrome, -1.1, 1.38, -0.1);
  box(cafe, 0.95, 0.42, 0.52, glass, 0.9, 1.33, 0.05);
  // Hanging warm pendant lamps under canopy
  for (const lx of [-1.2, 0, 1.2]) {
    cyl(cafe, 0.02, 0.02, 0.45, darkRoof, lx, 2.4, 0.45, 6);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), ledWarm);
    bulb.position.set(lx, 2.15, 0.45);
    cafe.add(bulb);
  }
  g.add(cafe);
}

/** Build archetype architecture for the venues (including The Hub airport terminal). */
export function buildVenueArchetype(venueId: VenueId): THREE.Group {
  const g = new THREE.Group();
  g.name = "venue-archetype-" + venueId;
  switch (venueId) {
    case "the-hub":
      buildAirportTerminal(g);
      break;
    case "tokyo-shibuya-sky":
      buildRooftop(g, {
        curb: "#2a2d3d", coping: "#475569", inkFrame: "#2e1c14", glassTint: "#67e8f9",
        ledPrimary: "#22d3ee", ledSecondary: "#f43f5e",
        band: "#f43f5e", bandAlt: "#22d3ee",
        neon: "#f43f5e", neonGlow: "#f43f5e", neonText: "SHIBUYA SKY", neonSub: "TOKYO • 渋谷屋上",
        penthouse: "#3f4454",
        neighbors: [
          { wall: "#33394a", roof: "#232836", pitched: false },
          { wall: "#46424f", roof: "#2d2a36", pitched: false },
          { wall: "#2f3a4a", roof: "#1e2633", pitched: false },
          { wall: "#4b3e52", roof: "#2e2536", pitched: true },
          { wall: "#3d4657", roof: "#28303d", pitched: false }
        ],
        skylineNear: "#151932", skylineFar: "#0d1024",
        skylineLightA: "#67e8f9", skylineLightB: "#fb7185",
        bulbColor: "#fde68a"
      }, "tokyo");
      break;
    case "nyc-boroughs":
      buildRooftop(g, {
        curb: "#2d2638", coping: "#4c435c", inkFrame: "#2e1c14", glassTint: "#c4b5fd",
        ledPrimary: "#a855f7", ledSecondary: "#fbbf24",
        band: "#a855f7", bandAlt: "#fbbf24",
        neon: "#fbbf24", neonGlow: "#a855f7", neonText: "NYC ROOFTOP", neonSub: "MIDTOWN • SKYLINE",
        penthouse: "#3d3647",
        neighbors: [
          { wall: "#4a322d", roof: "#2b2220", pitched: false },
          { wall: "#523832", roof: "#2f2624", pitched: false },
          { wall: "#3e2c2e", roof: "#241d21", pitched: false },
          { wall: "#5c4338", roof: "#332924", pitched: false },
          { wall: "#3b2c36", roof: "#231c24", pitched: false }
        ],
        skylineNear: "#16122e", skylineFar: "#0e0b20",
        skylineLightA: "#fde68a", skylineLightB: "#c084fc",
        bulbColor: "#fde68a"
      }, "nyc");
      break;
    case "mexico-city-roma-plaza":
      buildRooftop(g, {
        curb: "#9e5434", coping: "#d9a066", inkFrame: "#2e1c14", glassTint: "#fde68a",
        ledPrimary: "#f59e0b", ledSecondary: "#fb7185",
        band: "#1d4ed8", bandAlt: "#f8fafc",
        neon: "#fb923c", neonGlow: "#fb7185", neonText: "CDMX • ROMA", neonSub: "AZOTEA • ROOFTOP",
        penthouse: "#b56c45",
        neighbors: [
          { wall: "#8f4529", roof: "#6e321c", pitched: true },
          { wall: "#b57a43", roof: "#594e45", pitched: false },
          { wall: "#9c4b60", roof: "#5c303c", pitched: true },
          { wall: "#a85b35", roof: "#6b361e", pitched: true },
          { wall: "#82644b", roof: "#4f3e31", pitched: false }
        ],
        skylineNear: "#221b3d", skylineFar: "#15112b",
        skylineLightA: "#fde68a", skylineLightB: "#fb923c",
        bulbColor: "#fcd34d"
      }, "cdmx");
      break;
    case "ibiza-superclub":
      buildBeach(g, {
        sand: "#ecd9ad", umbrellaA: "#ffffff", umbrellaB: "#38bdf8",
        cabanaFrame: "#f8fafc", cabanaFabric: "#ffffff", cabanaStripe: "#7dd3fc",
        kioskBody: "#fbfaf7", kioskRoof: "#0ea5e9", kioskTitle: "IBIZA • PLAYA BAR", kioskSub: "ZUMOS & BEATS", kioskFg: "#ffffff",
        thatch: "#c9a35c", promenade: ["#e7e2d6", "#cfc7b6"], chairCols: ["#ffffff", "#bae6fd"],
        palmLeaf: "#3f9d52", treeLeaf: "#4d8b3a", accentPosts: "#f5f0e6"
      }, "ibiza");
      break;
    case "miami-wynwood":
      buildBeach(g, {
        sand: "#f1dfb8", umbrellaA: "#f472b6", umbrellaB: "#ffffff",
        cabanaFrame: "#fef3c7", cabanaFabric: "#fbcfe8", cabanaStripe: "#67e8f9",
        kioskBody: "#a5f3fc", kioskRoof: "#f472b6", kioskTitle: "MIAMI BEACH • CAFÉ", kioskSub: "BATIDOS & BEATS", kioskFg: "#ffffff",
        thatch: "#f9a8d4", promenade: ["#fbcfe8", "#a5f3fc"], chairCols: ["#f9a8d4", "#67e8f9", "#fef9c3"],
        palmLeaf: "#34a853", treeLeaf: "#3f8f3a", accentPosts: "#fef9c3"
      }, "miami");
      break;
    case "bangkok-nightlife":
      buildOutdoor(g, "bangkok");
      break;
    case "sydney-harbour-deck":
      buildOutdoor(g, "sydney");
      break;
    case "berlin-underground":
      buildUnderground(g, "berlin");
      break;
    case "london-soho-arches":
      buildUnderground(g, "london");
      break;
    default:
      break;
  }
  return g;
}
