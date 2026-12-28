import * as THREE from "three";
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

function buildRooftop(g: THREE.Group, st: RooftopStyle, city: "tokyo" | "nyc" | "cdmx") {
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
    const bottom = -11;
    const h = top - bottom;
    box(g, w, h, d, M(n.wall, { roughness: 0.86 }), cx, bottom + h / 2, cz);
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
    for (let fy = top - 1.5; fy > bottom + 1; fy -= 1.9) {
      for (let k = -1; k <= 1; k++) {
        const lit = (Math.round(fy * 3) + k + Math.round(cx + cz)) % 3 === 0;
        const along = face === "x+" ? d : w;
        const off = k * along * 0.28;
        const win = box(g, face === "x+" ? 0.05 : 0.7, 0.95, face === "x+" ? 0.7 : 0.05, lit ? winLit : winDark, 0, fy, 0);
        if (face === "x+") win.position.set(cx + w / 2 + 0.03, fy, cz + off);
        else win.position.set(cx + off, fy, cz + d / 2 + 0.03);
      }
    }
  };
  neighbor(5, 54.5, 9, 8, -2.2, 0, "z+");
  neighbor(16.5, 55.5, 10, 9, -3.3, 1, "z+");
  neighbor(28.5, 54.2, 9, 8, -1.9, 2, "z+");
  neighbor(40, 55.8, 10, 9, -3.0, 3, "z+");
  neighbor(49.5, 54.0, 7, 8, -2.4, 4, "z+");
  neighbor(54.5, 7, 8, 9, -2.6, 1, "x+");
  neighbor(55.5, 18.5, 9, 10, -1.9, 3, "x+");
  neighbor(54.2, 30.5, 8, 9, -3.1, 0, "x+");
  neighbor(55.6, 42, 9, 9, -2.3, 2, "x+");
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

  // Back-left & back-right parapet neon signs (clearly visible in default camera view!)
  addNeonBoard(st.neonText, st.neonSub, st.neon, st.neonGlow, 12.6, 0.55, -0.55, 0, 5.1, 1.55);

  if (city === "tokyo") {
    // Vibrant multi-panel Japanese-inspired neon bar signage along the back-right & east bar edge (Ref 02 & 04)
    addNeonBoard("東京サウンド", "SHIBUYA ROOFTOP BAR", "#22d3ee", "#22d3ee", 36.8, 0.55, -0.55, 0, 5.2, 1.55);
    addNeonBoard("屋上バー • LIVE", "TOKYO NIGHTS", "#f43f5e", "#f43f5e", 42.6, 0.4, 15.8, -Math.PI / 2, 4.4, 1.35);
    addNeonBoard("渋谷ラウンジ", "IZAKAYA DECK", "#fbbf24", "#f59e0b", 6.4, 0.4, 14.0, Math.PI / 2, 4.4, 1.35);
  } else if (city === "nyc") {
    // Sleek Midtown rooftop bar signage + warm cove-lit bar canopies (Ref 01 & 07)
    addNeonBoard("SKYLINE LOUNGE", "MIDTOWN • ROOFTOP", "#a855f7", "#c084fc", 36.8, 0.55, -0.55, 0, 5.2, 1.55);
    // Warm recessed cove-lit architectural bar canopies over the west & east bars (Ref 01)
    for (const [bx, bz] of [[7.0, 13.0], [41.0, 13.0]] as [number, number][]) {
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
    // CDMX: glowing festive rooftop bar sign + warm terracotta lantern pergola accents
    addNeonBoard("AZOTEA ROMA", "MEZCAL & MÚSICA", "#f59e0b", "#fb7185", 36.8, 0.55, -0.55, 0, 5.2, 1.55);
    // Glowing festive paper lanterns strung near the terrace bars
    const lanternCols = ["#f59e0b", "#fb7185", "#14b8a6", "#fde047"];
    for (let i = 0; i < 6; i++) {
      const lan = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        GLOW(lanternCols[i % lanternCols.length], 1.35)
      );
      lan.scale.set(1, 1.2, 1);
      lan.position.set(8.2, 3.85, 8.5 + i * 2.2);
      g.add(lan);
      const lanR = lan.clone();
      lanR.position.set(40.8, 3.85, 8.5 + i * 2.2);
      g.add(lanR);
    }
  }

  // ── 6. Lush Potted Greenery Planters Around the Lounge Deck ──
  const treeVariant = city === "tokyo" ? "maple" : city === "cdmx" ? "palm" : "olive";
  const planterSpots: [number, number][] =
    city === "tokyo"
      ? [[16.2, 6.2], [33.2, 6.2], [9.2, 18.0], [39.5, 20.0], [15.5, 29.5], [33.5, 29.5]]
      : city === "nyc"
        ? [[16.2, 6.2], [33.2, 6.2], [9.5, 16.8], [39.2, 16.8], [15.2, 24.5], [33.8, 24.5]]
        : [[16.2, 6.2], [33.2, 6.2], [9.2, 18.5], [39.5, 18.5], [15.5, 31.0], [33.5, 31.0]];
  for (const [tx, tz] of planterSpots) {
    buildPottedRooftopTree(g, tx, tz, treeVariant, inkMat);
  }

  // ── 7. Rich Layered Illustrated Night Skyline Backdrop (3 depth layers!) ──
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
  perg.position.set(41.2, 0, 2.2);
  g.add(perg);
}

// ---------------------------------------------------------------------------
// BEACH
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

function buildBeach(g: THREE.Group, st: BeachStyle, city: "ibiza" | "miami") {
  // Foaming shoreline along the front-left edge (+z) and left edge lower part
  const foam = new THREE.MeshBasicMaterial({ color: "#f0fdff", transparent: true, opacity: 0.85 });
  const wet = M("#d9bd86", { roughness: 0.5 });
  box(g, 36, 0.03, 0.7, wet, 17.5, 0.005, 45.1);
  for (let i = 0; i < 60; i++) {
    const fx = -0.5 + (i * 0.62) % 35.5;
    const fz = 45.35 + Math.sin(i * 1.7) * 0.25;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.28 + (i % 3) * 0.08, 8, 6), foam);
    f.scale.set(1.6, 0.12, 0.7);
    f.position.set(fx, 0.02, fz);
    g.add(f);
  }
  for (let i = 0; i < 26; i++) {
    const fz = 27 + i * 0.7;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i % 3) * 0.08, 8, 6), foam);
    f.scale.set(0.7, 0.12, 1.6);
    f.position.set(2.6 + Math.sin(i * 1.3) * 0.25, 0.02, fz);
    g.add(f);
  }
  box(g, 0.7, 0.03, 20, wet, 2.9, 0.005, 36);

  // Sculpted coastal boulders along the front-right edge
  const rockA = M("#8b8175", { roughness: 0.95 });
  const rockB = M("#6f675d", { roughness: 0.95 });
  const rockC = M(city === "ibiza" ? "#a39a8a" : "#9c8b78", { roughness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const bx = 35.5 + t * 15.5;
    const bz = 47.2 + Math.sin(i * 2.1) * 1.2 - t * 2;
    const r = 0.9 + ((i * 7) % 5) * 0.28;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), [rockA, rockB, rockC][i % 3]);
    rock.position.set(bx, r * 0.45 - 0.2, bz);
    rock.rotation.set(i * 0.7, i * 1.1, i * 0.3);
    rock.castShadow = true;
    g.add(rock);
  }
  for (let i = 0; i < 7; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 + (i % 3) * 0.3, 0), [rockB, rockC][i % 2]);
    rock.position.set(50.6 + (i % 2) * 0.6, 0.4, 40 - i * 2.2);
    rock.castShadow = true;
    g.add(rock);
  }

  // Wooden slat beach fence along the back and right edges
  const slat = M("#a9845a", { roughness: 0.85 });
  const post = M("#7a5a38", { roughness: 0.85 });
  const fenceRun = (horiz: boolean, fixed: number, a0: number, a1: number) => {
    for (let a = a0; a <= a1; a += 0.32) {
      if (horiz) box(g, 0.12, 1.15, 0.06, slat, a, 0.58, fixed);
      else box(g, 0.06, 1.15, 0.12, slat, fixed, 0.58, a);
    }
    for (let a = a0; a <= a1; a += 2.4) {
      if (horiz) box(g, 0.16, 1.35, 0.16, post, a, 0.67, fixed);
      else box(g, 0.16, 1.35, 0.16, post, fixed, 0.67, a);
    }
    if (horiz) {
      box(g, a1 - a0, 0.07, 0.05, post, (a0 + a1) / 2, 0.95, fixed + 0.05);
      box(g, a1 - a0, 0.07, 0.05, post, (a0 + a1) / 2, 0.35, fixed + 0.05);
    } else {
      box(g, 0.05, 0.07, a1 - a0, post, fixed - 0.05, 0.95, (a0 + a1) / 2);
      box(g, 0.05, 0.07, a1 - a0, post, fixed - 0.05, 0.35, (a0 + a1) / 2);
    }
  };
  fenceRun(true, -0.6, 12.5, 44.5); // back edge to the right of the stage area
  fenceRun(false, 45.2, -0.5, 38.5); // right edge

  // Patterned stone coastal promenade beyond the fence (right side & behind back-right)
  const pA = M(st.promenade[0], { roughness: 0.8 });
  const pB = M(st.promenade[1], { roughness: 0.8 });
  for (let x = 46; x <= 54; x += 1) {
    for (let z = -4; z <= 40; z += 1) {
      box(g, 0.96, 0.08, 0.96, (x + z) % 2 === 0 ? pA : pB, x, -0.02, z);
    }
  }
  for (let x = 13; x <= 54; x += 1) {
    for (let z = -5; z <= -1; z += 1) {
      box(g, 0.96, 0.08, 0.96, (x + z) % 2 === 0 ? pA : pB, x, -0.02, z);
    }
  }
  // leafy shade trees on the promenade
  for (const [tx, tz, s] of [[48.5, 4, 1.1], [51.5, 12, 1.0], [48.5, 20, 1.2], [51.5, 28, 1.0], [48.8, 35, 1.1], [20, -3.2, 1.1], [30, -3.4, 1.0], [40, -3.2, 1.2]] as [number, number, number][]) {
    const t = city === "miami" && (tx + tz) % 3 < 1 ? palmTree(s * 0.95, st.palmLeaf) : leafyTree(st.treeLeaf, s);
    t.position.set(tx, 0, tz);
    g.add(t);
  }
  // promenade lamps
  for (const [lx, lz] of [[46.8, 8], [46.8, 24], [25, -1.6], [36, -1.6]] as [number, number][]) {
    cyl(g, 0.06, 0.08, 3.0, M("#334155", { metalness: 0.5 }), lx, 1.5, lz, 8);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), GLOW(city === "miami" ? "#f9a8d4" : "#fef3c7", 1.0));
    lamp.position.set(lx, 3.1, lz);
    g.add(lamp);
  }

  // Weathered boardwalk behind / beside the stage
  const plank = M("#9b7650", { roughness: 0.85 });
  const plank2 = M("#8a6844", { roughness: 0.85 });
  for (let x = 12; x <= 38; x += 0.5) {
    box(g, 0.44, 0.06, 3.2, Math.round(x * 2) % 2 ? plank : plank2, x, 0.02, -1.9);
  }

  // Thatched / coastal canopy over the beach stage
  const canopy = new THREE.Group();
  const pole = M(st.accentPosts, { roughness: 0.7 });
  // posts stand on the weathered boardwalk BEHIND the stage so the canopy never covers the DJ booth or LED screens
  for (const [px, pz] of [[17.6, -3.6], [31.9, -3.6], [17.6, -0.7], [31.9, -0.7]]) {
    cyl(canopy, 0.16, 0.2, 5.2, pole, px, 2.6, pz, 10);
  }
  const beam = M(st.accentPosts, { roughness: 0.7 });
  box(canopy, 14.8, 0.22, 0.22, beam, 24.75, 5.1, -3.6);
  box(canopy, 14.8, 0.22, 0.22, beam, 24.75, 5.1, -0.7);
  canopy.position.z = 0;
  if (city === "ibiza") {
    // Mediterranean thatched pitched roof (ridge along x), kept behind the LED screens so the stage stays visible
    const th = M(st.thatch, { roughness: 0.95 });
    const th2 = M("#b08a4a", { roughness: 0.95 });
    for (const side of [-1, 1]) {
      const slab = box(canopy, 15.2, 0.22, 3.6, side < 0 ? th : th2, 24.75, 5.95, -2.15 + side * 1.55, true);
      slab.rotation.x = side * 0.42;
      for (let i = 0; i < 22; i++) {
        const rib = box(canopy, 0.08, 0.06, 3.5, M("#8a6a34"), 17.6 + i * 0.68, 6.08, -2.15 + side * 1.55);
        rib.rotation.x = side * 0.42;
      }
    }
    box(canopy, 15.4, 0.26, 0.4, M("#8a6a34"), 24.75, 6.72, -2.15);
    // thatch fringe strips along the eaves
    for (let i = 0; i < 30; i++) {
      const fr = box(canopy, 0.18, 0.42, 0.1, M(i % 2 ? "#b08a4a" : "#c9a35c"), 17.6 + i * 0.49, 5.05, -0.45);
      fr.rotation.x = 0.2;
    }
  } else {
    // Miami Beach: pastel Art Deco stepped canopy with neon trim
    const pastelPink = M("#f9a8d4", { roughness: 0.5 });
    const pastelMint = M("#99f6e4", { roughness: 0.5 });
    box(canopy, 15.4, 0.3, 6.4, pastelMint, 24.75, 5.35, -2.15, true);
    box(canopy, 12.4, 0.5, 5.0, pastelPink, 24.75, 5.75, -2.15, true);
    box(canopy, 8.4, 0.6, 3.4, M("#fef9c3", { roughness: 0.5 }), 24.75, 6.3, -2.15, true);
    box(canopy, 1.0, 1.2, 1.0, pastelMint, 24.75, 7.2, -2.15);
    box(canopy, 15.5, 0.08, 0.08, GLOW("#f472b6", 1.4), 24.75, 5.16, 1.07);
    box(canopy, 0.08, 0.08, 6.5, GLOW("#22d3ee", 1.4), 17.05, 5.16, -2.15);
    box(canopy, 0.08, 0.08, 6.5, GLOW("#22d3ee", 1.4), 32.45, 5.16, -2.15);
  }
  g.add(canopy);

  // Woven grass/bamboo mat dancefloor directly in front of the stage
  const mc = document.createElement("canvas");
  mc.width = 256;
  mc.height = 256;
  const mctx = mc.getContext("2d")!;
  mctx.fillStyle = city === "ibiza" ? "#6b8f3a" : "#8aa34a";
  mctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 16) {
      const off = ((y / 8) % 2) * 8;
      mctx.fillStyle = ((x + y) / 8) % 2 === 0 ? "rgba(255,255,220,0.18)" : "rgba(30,50,10,0.18)";
      mctx.fillRect(x + off, y, 14, 6);
    }
  }
  mctx.strokeStyle = city === "ibiza" ? "#d6c08a" : "#f9a8d4";
  mctx.lineWidth = 8;
  mctx.strokeRect(4, 4, 248, 248);
  const matTex = new THREE.CanvasTexture(mc);
  matTex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 8.6), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9 }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(24.5, 0.012, 10);
  mat.receiveShadow = true;
  g.add(mat);

  // Striped beach umbrellas over wooden folding beach chairs facing the stage
  const umbrellaSpots: [number, number][] = [[14, 20], [20, 23], [29, 23], [35, 20], [12, 29], [37, 29], [18, 33], [31, 33]];
  umbrellaSpots.forEach(([x, z], i) => {
    const u = beachUmbrella(i % 2 ? st.umbrellaB : st.umbrellaA, i % 2 ? st.umbrellaA : st.umbrellaB);
    u.position.set(x, 0, z);
    g.add(u);
    for (const s of [-1, 1]) {
      const ch = beachChair(st.chairCols[(i + s + 2) % st.chairCols.length]);
      ch.position.set(x + s * 0.75, 0, z + 0.35);
      ch.rotation.y = Math.PI + s * 0.15; // face toward the stage (-z)
      g.add(ch);
    }
  });

  // Beach cabanas
  for (const [x, z, r] of [[8, 24, 0.5], [41.5, 25, -0.5], [9, 36, 0.3], [40, 36, -0.3]] as [number, number, number][]) {
    const cb = cabana(st.cabanaFrame, st.cabanaFabric, st.cabanaStripe);
    cb.position.set(x, 0, z);
    cb.rotation.y = r;
    g.add(cb);
  }

  // White outdoor patio bistro sets facing the stage
  for (const [x, z] of [[16, 38], [24.5, 40], [33, 38], [43, 17]] as [number, number][]) {
    const b = bistroSet("#ffffff", "#f8fafc");
    b.position.set(x, 0, z);
    g.add(b);
  }

  // Original beach refreshment kiosk
  const k = refreshmentKiosk(st.kioskBody, st.kioskRoof, st.kioskTitle, st.kioskSub, st.kioskFg);
  k.position.set(41.5, 0, 9.5);
  k.rotation.y = -0.6;
  g.add(k);
  if (city === "ibiza") {
    // whitewashed kiosk roof trim
    box(g, 3.5, 0.08, 2.5, M("#ffffff"), 41.5, 2.72, 9.5).rotation.y = -0.6;
  } else {
    // pastel striped awning accent
    for (let i = 0; i < 6; i++) {
      const s = box(g, 0.5, 0.13, 1.0, M(i % 2 ? "#f9a8d4" : "#ffffff"), 40.3 + i * 0.45, 2.02, 10.9);
      s.rotation.x = 0.25;
    }
  }

  // Palm trees & tropical coastal accents
  for (const [px, pz, s] of [[6, 8, 1.1], [44, 40, 1.2], [5, 42, 1.0], [36, 43, 0.95], [12, 44, 0.9], [43, 31, 1.0], [6, 16, 1.0]] as [number, number, number][]) {
    const p = palmTree(s, st.palmLeaf);
    p.position.set(px, 0, pz);
    g.add(p);
  }
  if (city === "miami") {
    // pastel Art Deco lifeguard tower
    const lg = new THREE.Group();
    for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) box(lg, 0.14, 2.2, 0.14, M("#fef9c3"), lx, 1.1, lz);
    box(lg, 2.2, 1.5, 2.2, M("#a5f3fc", { roughness: 0.5 }), 0, 2.9, 0, true);
    box(lg, 2.6, 0.18, 2.6, M("#f9a8d4"), 0, 3.75, 0);
    box(lg, 2.24, 0.14, 0.04, GLOW("#f472b6", 1.1), 0, 2.4, 1.12);
    for (let i = 0; i < 6; i++) box(lg, 0.7, 0.08, 0.3, M("#fef9c3"), 0, 0.3 + i * 0.32, 1.1 + (5 - i) * 0.22);
    lg.position.set(33, 0, 42.5);
    lg.rotation.y = -0.4;
    g.add(lg);
  } else {
    // Mediterranean whitewashed arched beach wall segment with azure trim near left-back
    const ww = new THREE.Group();
    box(ww, 0.4, 1.6, 6, M("#fbfaf7", { roughness: 0.8 }), 0, 0.8, 0, true);
    box(ww, 0.46, 0.12, 6.1, M("#38bdf8"), 0, 1.62, 0);
    ww.position.set(1.2, 0, 12);
    g.add(ww);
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
      s.rotation.y = rot;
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
      ch.rotation.y = Math.PI + r;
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
      s.rotation.y = rot;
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
      ch.rotation.y = Math.PI + r;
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
  // back (-z) tiled wall overlay
  const backOverlay = new THREE.Mesh(new THREE.PlaneGeometry(50.2, 3.7), wallMat);
  backOverlay.position.set(24.5, 1.85, -0.63);
  g.add(backOverlay);
  const leftTex = wallTex.clone();
  leftTex.repeat.set(18, 2);
  const leftOverlay = new THREE.Mesh(new THREE.PlaneGeometry(50.2, 3.7), new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.45 }));
  leftOverlay.rotation.y = Math.PI / 2;
  leftOverlay.position.set(-0.63, 1.85, 24.5);
  g.add(leftOverlay);
  // horizontal coloured station band (Berlin yellow line / London deep-red band)
  const bandMat = M(berlin ? "#eab308" : "#b91c1c", { roughness: 0.4 });
  box(g, 50.2, 0.28, 0.04, bandMat, 24.5, 2.9, -0.6);
  box(g, 0.04, 0.28, 50.2, bandMat, -0.6, 2.9, 24.5);
  // lower front & right subterranean cutaway walls (low, so the platform stays visible)
  box(g, 51.4, 1.0, 0.5, wallMat, 24.5, -0.2, 49.8);
  box(g, 0.5, 1.0, 51.4, wallMat, 49.8, -0.2, 24.5);
  box(g, 51.4, 0.1, 0.56, trim, 24.5, 0.34, 49.8);
  box(g, 0.56, 0.1, 51.4, trim, 49.8, 0.34, 24.5);

  // graffiti murals on the tiled walls
  const gm1 = graffitiTexture(berlin ? "#3a3a40" : "#2a1a1a", berlin ? ["#22d3ee", "#f59e0b", "#ef4444", "#a3e635"] : ["#f97316", "#38bdf8", "#facc15", "#e879f9"], berlin ? 7 : 19, berlin ? "UNTERGRUND" : "SOHO SOUND");
  const m1 = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.2), new THREE.MeshBasicMaterial({ map: gm1 }));
  m1.position.set(41.5, 1.6, -0.6);
  g.add(m1);
  const gm2 = graffitiTexture(berlin ? "#2f3138" : "#241616", berlin ? ["#f43f5e", "#38bdf8", "#fde047", "#c084fc"] : ["#22c55e", "#fb7185", "#fbbf24", "#60a5fa"], berlin ? 31 : 43, berlin ? "BERLIN BASS" : "EAST END");
  const m2 = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.2), new THREE.MeshBasicMaterial({ map: gm2 }));
  m2.rotation.y = Math.PI / 2;
  m2.position.set(-0.6, 1.6, 33);
  g.add(m2);

  if (!berlin) {
    // London: vaulted Victorian brick railway arches springing from the back wall
    const brick = M("#8b3a2c", { roughness: 0.88 });
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 8.2;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.32, 8, 24, Math.PI), brick);
      arch.position.set(x + 3.6, 2.6, -0.45);
      g.add(arch);
      if (i < 6) box(g, 0.7, 2.6, 0.7, brick, x, 1.3, -0.4, true);
    }
    box(g, 0.7, 2.6, 0.7, brick, 49.4, 1.3, -0.4, true);
  } else {
    // Berlin: raw brutalist concrete bunker columns along the back
    const conc = M("#6b7280", { roughness: 0.95 });
    for (const x of [4, 11, 38, 45]) {
      box(g, 0.9, 4.2, 0.9, conc, x, 2.1, 0.2, true);
      box(g, 1.2, 0.3, 1.2, M("#4b5563"), x, 4.25, 0.2);
    }
  }

  // Industrial pipes running along the upper walls
  const pipeMats = berlin ? [M("#52525b", { metalness: 0.7, roughness: 0.35 }), M("#78716c", { metalness: 0.6 })] : [M("#374151", { metalness: 0.7, roughness: 0.35 }), M("#7f1d1d", { metalness: 0.4 })];
  pipeMats.forEach((pm, i) => {
    const p1 = cyl(g, 0.12, 0.12, 50.2, pm, 24.5, 3.45 - i * 0.3, -0.42, 10);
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
    b.rotation.y = r;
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

/** Build archetype architecture for the 9 re-typed venues. */
export function buildVenueArchetype(venueId: VenueId): THREE.Group {
  const g = new THREE.Group();
  g.name = "venue-archetype-" + venueId;
  switch (venueId) {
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
