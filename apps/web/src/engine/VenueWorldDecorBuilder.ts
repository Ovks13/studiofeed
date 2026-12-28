import * as THREE from "three";
import { createNeonPulseMaterial, createStylizedWaterMaterial, getVenueWaterOptions } from "./StylizedShaders";
import { getFoliageTexture, getSharedBumpMap } from "./ProceduralTextures";
import { VenueId } from "@studiofeed/shared";

// ============================================================================
// Chibi World Landmarks, Cozy Storefront & Neon Signage, and Chibi Transit /
// Vehicles across ALL 13 StudioFeed Public Venues.
// - Bold dark-brown comic ink outlines (#2a1b14), warm cel shading, chunky
//   rounded chibi proportions matching the rest of StudioFeed.
// - 100% original signage & branding (ZERO real-world trademarks).
// - All text planes face strictly +Z or +X toward the isometric camera (ZERO
//   mirrored text!).
// - All elements sit outside walkable venue tiles so 100% of floor tiles stay
//   open and clear.
// ============================================================================

const INK = "#2a1b14";

const matCache = new Map<string, THREE.Material>();

function M(color: string, roughness = 0.72, metalness = 0.04): THREE.MeshStandardMaterial {
  const key = `s:${color}:${roughness}:${metalness}`;
  let m = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    matCache.set(key, m);
  }
  return m;
}

function GLOW(color: string, intensity = 1.25): THREE.MeshStandardMaterial {
  const key = `g:${color}:${intensity}`;
  let m = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
    matCache.set(key, m);
  }
  return m;
}

function INK_MAT(): THREE.MeshBasicMaterial {
  const key = "ink:basic";
  let m = matCache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: INK });
    matCache.set(key, m);
  }
  return m;
}

function INK_OUTLINE(): THREE.MeshBasicMaterial {
  const key = "ink:outline";
  let m = matCache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    matCache.set(key, m);
  }
  return m;
}

function addOutline(mesh: THREE.Mesh, pad = 0.06): THREE.Mesh {
  const out = new THREE.Mesh(mesh.geometry, INK_OUTLINE());
  out.scale.set(1 + pad, 1 + pad, 1 + pad);
  mesh.add(out);
  return mesh;
}

function cBox(
  g: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: string | THREE.Material,
  x: number,
  y: number,
  z: number,
  outline = true
): THREE.Mesh {
  const mat = typeof color === "string" ? M(color) : color;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (outline) {
    const pad = Math.min(0.11, Math.max(0.035, 0.09 / Math.max(0.5, Math.min(w, h, d))));
    const out = new THREE.Mesh(mesh.geometry, INK_OUTLINE());
    out.scale.set(1 + pad * (Math.min(w, h, d) / w), 1 + pad * (Math.min(w, h, d) / h), 1 + pad * (Math.min(w, h, d) / d));
    mesh.add(out);
  }
  g.add(mesh);
  return mesh;
}

function cCyl(
  g: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  color: string | THREE.Material,
  x: number,
  y: number,
  z: number,
  seg = 12,
  outline = true
): THREE.Mesh {
  const mat = typeof color === "string" ? M(color) : color;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (outline) addOutline(mesh, 0.07);
  g.add(mesh);
  return mesh;
}

function cSphere(
  g: THREE.Object3D,
  r: number,
  color: string | THREE.Material,
  x: number,
  y: number,
  z: number,
  outline = true
): THREE.Mesh {
  const mat = typeof color === "string" ? M(color) : color;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  if (outline) addOutline(mesh, 0.08);
  g.add(mesh);
  return mesh;
}

function cCone(
  g: THREE.Object3D,
  r: number,
  h: number,
  seg: number,
  color: string | THREE.Material,
  x: number,
  y: number,
  z: number,
  outline = true
): THREE.Mesh {
  const mat = typeof color === "string" ? M(color) : color;
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  if (outline) addOutline(mesh, 0.07);
  g.add(mesh);
  return mesh;
}

function fluffyCloud(g: THREE.Object3D, x: number, y: number, z: number, scale = 1): THREE.Group {
  const cg = new THREE.Group();
  for (const [ox, oy, oz, r] of [
    [-0.6, 0, 0, 0.5],
    [0, 0.22, 0.08, 0.65],
    [0.62, 0.02, 0, 0.48],
    [0.2, -0.05, -0.15, 0.45]
  ] as [number, number, number, number][]) {
    cSphere(cg, r, M("#ffffff", 0.9), ox, oy, oz, true);
  }
  cg.position.set(x, y, z);
  cg.scale.setScalar(scale);
  g.add(cg);
  return cg;
}

function chibiBush(g: THREE.Object3D, x: number, y: number, z: number, r = 0.65, color = "#6ca85e") {
  const b = cSphere(g, r, color, x, y + r * 0.65, z, true);
  b.scale.set(1.25, 0.85, 1.1);
}

// ============================================================================
// COZY CHIBI STOREFRONT, BLADE & NEON SIGNAGE (100% readable left-to-right!)
// ============================================================================

type SignStyle = "cozy" | "neon" | "blade" | "retro";

interface CozySignOpts {
  title: string;
  sub?: string;
  bg?: string;
  fg?: string;
  border?: string;
  glow?: string;
  icon?: "coffee" | "bread" | "vinyl" | "book" | "ramen" | "taco" | "star" | "flower" | "note" | "none";
  style?: SignStyle;
}

function drawSignIcon(ctx: CanvasRenderingContext2D, icon: CozySignOpts["icon"], cx: number, cy: number, r: number, color: string) {
  if (!icon || icon === "none") return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(3, r * 0.16);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (icon === "coffee") {
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.55, cy - r * 0.25, r * 0.95, r * 0.85, r * 0.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.45, cy + r * 0.15, r * 0.25, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (icon === "bread") {
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.1, r * 0.72, r * 0.42, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (icon === "vinyl") {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = "#1f2937";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  } else if (icon === "book") {
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1, r * 0.15);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.5);
    ctx.lineTo(cx, cy + r * 0.5);
    ctx.stroke();
  } else if (icon === "ramen") {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.05, r * 0.65, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === "taco") {
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.35, r * 0.68, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === "flower") {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.stroke();
  } else if (icon === "star" || icon === "note") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 0.68 : r * 0.3;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function makeCozySignTexture(opts: CozySignOpts, aspect = 2.8): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = Math.max(128, Math.round(640 / aspect));
  const ctx = c.getContext("2d")!;
  const isNeon = opts.style === "neon";
  const bg = opts.bg ?? (isNeon ? "#140c24" : "#fff7e6");
  const fg = opts.fg ?? (isNeon ? "#ffffff" : "#3a2318");
  const border = opts.border ?? (isNeon ? "#22d3ee" : "#3a2318");

  ctx.clearRect(0, 0, c.width, c.height);
  // Rounded pill / storefront board
  const pad = 12;
  const rad = Math.min(36, c.height * 0.24);
  ctx.beginPath();
  ctx.roundRect(pad, pad, c.width - pad * 2, c.height - pad * 2, rad);
  ctx.fillStyle = bg;
  ctx.fill();

  if (isNeon) {
    ctx.save();
    ctx.shadowColor = opts.glow ?? border;
    ctx.shadowBlur = 32;
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.shadowBlur = 12;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  } else {
    // Cozy warm inner highlight + espresso comic outline
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(pad + 12, pad + 12, c.width - (pad + 12) * 2, c.height - (pad + 12) * 2, Math.max(12, rad - 8));
    ctx.strokeStyle = "rgba(180, 130, 82, 0.35)";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const hasIcon = opts.icon && opts.icon !== "none";
  if (hasIcon) {
    drawSignIcon(ctx, opts.icon, 74, c.height * 0.5, Math.min(44, c.height * 0.28), isNeon ? border : "#f59e0b");
    drawSignIcon(ctx, opts.icon, c.width - 74, c.height * 0.5, Math.min(44, c.height * 0.28), isNeon ? border : "#f59e0b");
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxTextW = hasIcon ? c.width * 0.66 : c.width * 0.84;
  const mainY = opts.sub ? c.height * 0.4 : c.height * 0.52;
  let fontSize = Math.round(c.height * (opts.sub ? 0.38 : 0.48));
  ctx.font = `900 ${fontSize}px 'Fredoka', 'Nunito', 'Segoe UI', sans-serif`;
  while (ctx.measureText(opts.title).width > maxTextW && fontSize > 18) {
    fontSize -= 4;
    ctx.font = `900 ${fontSize}px 'Fredoka', 'Nunito', 'Segoe UI', sans-serif`;
  }
  if (isNeon) {
    ctx.shadowColor = opts.glow ?? border;
    ctx.shadowBlur = 22;
  }
  ctx.fillStyle = fg;
  ctx.fillText(opts.title, c.width / 2, mainY);
  if (opts.sub) {
    ctx.shadowBlur = isNeon ? 10 : 0;
    ctx.font = `800 ${Math.round(c.height * 0.21)}px 'Nunito', 'Segoe UI', sans-serif`;
    ctx.fillStyle = isNeon ? border : "#8a5a38";
    ctx.fillText(opts.sub, c.width / 2, c.height * 0.74);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeVerticalBladeTexture(text: string, bg: string, fg: string, border: string, isNeon = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.beginPath();
  ctx.roundRect(8, 8, c.width - 16, c.height - 16, 22);
  ctx.fillStyle = bg;
  ctx.fill();
  if (isNeon) {
    ctx.shadowColor = border;
    ctx.shadowBlur = 18;
  }
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.stroke();

  const chars = [...text];
  const step = (c.height - 70) / Math.max(1, chars.length);
  const size = Math.min(58, Math.floor(step * 0.76));
  ctx.font = `900 ${size}px 'Fredoka', 'Segoe UI', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, c.width / 2, 40 + step * (i + 0.5));
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Mounted flat sign board facing strictly +Z or +X (NEVER mirrored!). */
function addMountedSign(
  g: THREE.Object3D,
  opts: CozySignOpts,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  facing: "+z" | "+x" = "+z"
) {
  const sg = new THREE.Group();
  cBox(sg, w + 0.16, h + 0.16, 0.14, INK_MAT(), 0, 0, -0.06, false);
  const tex = makeCozySignTexture(opts, w / h);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  plane.position.set(0, 0, 0.03);
  sg.add(plane);
  if (opts.style === "neon") {
    const haloCol = opts.glow ?? opts.border ?? "#22d3ee";
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.18, h * 1.42),
      new THREE.MeshBasicMaterial({ color: haloCol, transparent: true, opacity: 0.24, depthWrite: false })
    );
    halo.position.set(0, 0, -0.03);
    sg.add(halo);
  }
  sg.position.set(x, y, z);
  if (facing === "+x") sg.rotation.y = Math.PI / 2;
  g.add(sg);
}

/** Projecting vertical blade sign facing strictly +Z or +X. */
function addBladeSign(
  g: THREE.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  facing: "+z" | "+x" = "+z",
  bg = "#fff7e6",
  fg = "#3a2318",
  border = "#3a2318",
  isNeon = false,
  w = 0.85,
  h = 2.4
) {
  const bgGroup = new THREE.Group();
  cBox(bgGroup, w + 0.12, h + 0.12, 0.14, INK_MAT(), 0, 0, 0, false);
  const tex = makeVerticalBladeTexture(text, bg, fg, border, isNeon);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  front.position.set(0, 0, 0.08);
  bgGroup.add(front);
  // Brackets
  cBox(bgGroup, 0.35, 0.08, 0.08, INK_MAT(), -w / 2 - 0.16, h * 0.32, 0, false);
  cBox(bgGroup, 0.35, 0.08, 0.08, INK_MAT(), -w / 2 - 0.16, -h * 0.32, 0, false);
  if (isNeon) {
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.65, h * 1.18),
      new THREE.MeshBasicMaterial({ color: border, transparent: true, opacity: 0.24, depthWrite: false })
    );
    halo.position.set(0, 0, -0.02);
    bgGroup.add(halo);
  }
  bgGroup.position.set(x, y, z);
  if (facing === "+x") bgGroup.rotation.y = Math.PI / 2;
  g.add(bgGroup);
}

/** Vibrant glowing neon light tube with soft translucent outer glow halo. */
function addNeonTube(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  len: number,
  color: string,
  axis: "x" | "y" | "z" = "x",
  radius = 0.08
) {
  const coreGeo = new THREE.CylinderGeometry(radius, radius, len, 8);
  const core = new THREE.Mesh(coreGeo, GLOW(color, 2.25));
  const haloGeo = new THREE.CylinderGeometry(radius * 3.1, radius * 3.1, len + 0.15, 8);
  const halo = new THREE.Mesh(
    haloGeo,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false })
  );
  const grp = new THREE.Group();
  grp.add(core, halo);
  if (axis === "x") grp.rotation.z = Math.PI / 2;
  else if (axis === "z") grp.rotation.x = Math.PI / 2;
  grp.position.set(x, y, z);
  g.add(grp);
}

/** Soft translucent neon bounce-light pool on rooftop ledges, walls, or sidewalks. */
function addNeonBouncePool(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color: string,
  opacity = 0.2
) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    createNeonPulseMaterial(color, opacity * 1.15)
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  g.add(mesh);
}

/** Glowing chibi neon icon sign (music note, vinyl, ramen, coffee, star, cocktail) with neon halo. */
function addNeonIconSign(
  g: THREE.Object3D,
  icon: "vinyl" | "ramen" | "coffee" | "star" | "music" | "cocktail",
  color: string,
  x: number,
  y: number,
  z: number,
  size = 1.65,
  facing: "+z" | "+x" = "+z"
) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  // Dark pill backing with glowing neon border
  ctx.beginPath();
  ctx.roundRect(14, 14, 228, 228, 44);
  ctx.fillStyle = "#120a24";
  ctx.fill();
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (icon === "music") {
    // Double eighth note
    ctx.beginPath();
    ctx.moveTo(96, 168); ctx.lineTo(96, 76); ctx.lineTo(176, 62); ctx.lineTo(176, 152);
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(80, 172, 22, 16, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(160, 156, 22, 16, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(96, 168); ctx.lineTo(96, 76); ctx.lineTo(176, 62); ctx.lineTo(176, 152); ctx.stroke();
  } else if (icon === "cocktail") {
    ctx.beginPath();
    ctx.moveTo(74, 72); ctx.lineTo(182, 72); ctx.lineTo(128, 134); ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, 134); ctx.lineTo(128, 186);
    ctx.moveTo(96, 186); ctx.lineTo(160, 186);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(74, 72); ctx.lineTo(182, 72); ctx.lineTo(128, 134); ctx.closePath(); ctx.stroke();
  } else {
    drawSignIcon(ctx, icon, 128, 128, 72, color);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sg = new THREE.Group();
  cBox(sg, size + 0.12, size + 0.12, 0.12, INK_MAT(), 0, 0, -0.05, false);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.48, size * 1.48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false })
  );
  halo.position.set(0, 0, -0.02);
  sg.add(halo);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  front.position.set(0, 0, 0.03);
  sg.add(front);
  sg.position.set(x, y, z);
  if (facing === "+x") sg.rotation.y = Math.PI / 2;
  g.add(sg);
}

/** Place a landmark at (x, y, z) with optional uniform scale so ground-level landmarks rise grandly. */
function placeScaled(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  fn: (parent: THREE.Object3D, lx: number, ly: number, lz: number) => void
) {
  const wrap = new THREE.Group();
  fn(wrap, 0, 0, 0);
  wrap.scale.setScalar(scale);
  wrap.position.set(x, y, z);
  g.add(wrap);
}

/** Adorable chibi cozy storefront building (inspired by bakery/books/café/chibi mart refs). */
function buildCozyShopfront(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    title: string;
    sub?: string;
    wall: string;
    roof: string;
    awningA: string;
    awningB?: string;
    signBg?: string;
    signFg?: string;
    signStyle?: SignStyle;
    icon?: CozySignOpts["icon"];
    w?: number;
    h?: number;
    d?: number;
    facing?: "+z" | "+x";
  }
) {
  const sg = new THREE.Group();
  const w = opts.w ?? 3.8;
  const h = opts.h ?? 3.1;
  const d = opts.d ?? 2.6;

  // Main chunky chibi building body + roof cornice
  cBox(sg, w, h, d, opts.wall, 0, h / 2, 0, true);
  cBox(sg, w + 0.24, 0.32, d + 0.24, opts.roof, 0, h + 0.16, 0, true);

  // Warm glowing shopfront window + door
  cBox(sg, w * 0.52, 1.25, 0.12, GLOW("#fef08a", 0.95), -w * 0.14, 1.0, d / 2 + 0.04, true);
  cBox(sg, 0.85, 1.65, 0.14, "#7c4a2d", w * 0.28, 0.84, d / 2 + 0.05, true);
  cBox(sg, 0.55, 0.72, 0.08, GLOW("#fde68a", 0.85), w * 0.28, 1.15, d / 2 + 0.12, false);

  // Striped scalloped awning
  const stripes = 6;
  const sw = (w * 0.9) / stripes;
  for (let i = 0; i < stripes; i++) {
    const col = i % 2 === 0 ? opts.awningA : (opts.awningB ?? "#fff9f0");
    const slat = cBox(sg, sw, 0.14, 0.85, col, -w * 0.45 + sw * (i + 0.5), 2.02, d / 2 + 0.38, false);
    slat.rotation.x = 0.28;
    // Scallop front drop
    cBox(sg, sw, 0.2, 0.08, col, -w * 0.45 + sw * (i + 0.5), 1.82, d / 2 + 0.78, false);
  }
  // Ink trim along awning edge
  cBox(sg, w * 0.92, 0.05, 0.06, INK_MAT(), 0, 1.71, d / 2 + 0.79, false);

  // Flower planter box under window
  cBox(sg, w * 0.48, 0.34, 0.38, "#a1623b", -w * 0.14, 0.2, d / 2 + 0.24, true);
  for (let f = -1; f <= 1; f++) {
    cSphere(sg, 0.14, f === 0 ? "#fb7185" : "#4ade80", -w * 0.14 + f * 0.38, 0.46, d / 2 + 0.24, false);
  }

  // Rounded cream-and-espresso (or neon) header signboard above awning!
  addMountedSign(
    sg,
    {
      title: opts.title,
      sub: opts.sub,
      bg: opts.signBg,
      fg: opts.signFg,
      border: opts.signStyle === "neon" ? opts.awningA : INK,
      glow: opts.signStyle === "neon" ? opts.awningA : undefined,
      icon: opts.icon,
      style: opts.signStyle ?? "cozy"
    },
    0,
    h - 0.12,
    d / 2 + 0.16,
    w * 0.86,
    0.92,
    "+z"
  );

  sg.position.set(x, y, z);
  if (opts.facing === "+x") sg.rotation.y = Math.PI / 2;
  g.add(sg);
}

// ============================================================================
// CHIBI VEHICLES, BUSES, TRAMS & TRAINS (with smooth optional cruising!)
// ============================================================================

interface CruiseSpec {
  axis: "x" | "z";
  min: number;
  max: number;
  speed: number; // world units / sec (sign = direction)
  phase?: number; // 0..1 initial progress along [min, max]
}

function attachCruise(obj: THREE.Object3D, cruise?: CruiseSpec) {
  if (!cruise) return;
  obj.userData.chibiCruise = {
    axis: cruise.axis,
    min: cruise.min,
    max: cruise.max,
    speed: cruise.speed,
    phase: cruise.phase ?? 0
  };
}

// ===========================================================================
// 3B. CHIBI ILLUSTRATED TREES, FLOWERING BUSHES & POTTED PLANTS (Ref Sheet Style)
// ===========================================================================
function cFoliageSphere(
  g: THREE.Object3D,
  r: number,
  color: string,
  x: number,
  y: number,
  z: number
) {
  const mat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: getFoliageTexture(color),
    bumpMap: getSharedBumpMap("foliage"),
    bumpScale: 0.032,
    roughness: 0.82,
    metalness: 0.02
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function buildChibiFloweringBush(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  r = 0.65,
  leafCol = "#6ca85e",
  bloomCol?: string
) {
  const b = new THREE.Group();
  const darkCol = "#4c8442";
  cFoliageSphere(b, r, leafCol, 0, r * 0.68, 0);
  cFoliageSphere(b, r * 0.78, darkCol, -r * 0.56, r * 0.52, r * 0.16);
  cFoliageSphere(b, r * 0.72, "#7fc06a", r * 0.54, r * 0.52, -r * 0.12);
  cFoliageSphere(b, r * 0.56, "#88c973", 0.06, r * 1.02, 0.06);
  if (bloomCol) {
    const offsets: [number, number, number][] = [
      [-r * 0.45, r * 0.92, r * 0.48],
      [r * 0.42, r * 0.86, r * 0.44],
      [0.02, r * 1.32, r * 0.25],
      [-r * 0.12, r * 0.74, r * 0.68],
      [r * 0.62, r * 0.64, r * 0.22]
    ];
    for (const [bx, by, bz] of offsets) {
      cSphere(b, r * 0.16, bloomCol, bx, by, bz, true);
    }
  }
  b.position.set(x, y, z);
  g.add(b);
  return b;
}

function buildChibiTree(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  style: "deciduous" | "palm" | "maple" | "sakura" | "olive" = "deciduous",
  scale = 1
) {
  const t = new THREE.Group();
  // Grounded ceramic/stone planter box so rooftop & plaza trees look intentional and anchored
  cCyl(t, 0.54, 0.44, 0.52, style === "palm" ? "#d99b72" : "#e5d5c3", 0, 0.26, 0, 12, true);
  cCyl(t, 0.58, 0.55, 0.10, style === "palm" ? "#c9855a" : "#d8c3ae", 0, 0.52, 0, 12, true);
  cCyl(t, 0.48, 0.48, 0.05, "#5a3b26", 0, 0.55, 0, 10, false);

  if (style === "palm") {
    // Curved ringed tropical chibi palm
    for (let i = 0; i < 6; i++) {
      const seg = cCyl(t, 0.15 - i * 0.012, 0.18 - i * 0.012, 0.52, i % 2 === 0 ? "#a97146" : "#915d37", Math.sin(i * 0.22) * 0.16, 0.78 + i * 0.46, 0, 8, true);
      seg.rotation.z = -0.08 * i * 0.35;
    }
    const topX = Math.sin(5 * 0.22) * 0.16;
    const topY = 3.35;
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const frond = cSphere(t, 0.42, f % 2 === 0 ? "#56a34a" : "#78c05f", topX + Math.cos(a) * 0.78, topY - 0.05, Math.sin(a) * 0.78, true);
      frond.scale.set(1.85, 0.26, 0.72);
      frond.rotation.set(Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42);
    }
    cSphere(t, 0.14, "#6b4423", topX + 0.12, topY - 0.18, 0.08, true);
    cSphere(t, 0.14, "#6b4423", topX - 0.12, topY - 0.20, -0.06, true);
  } else {
    // Warm brown trunk + layered chibi rounded cloud-foliage canopy
    cCyl(t, 0.16, 0.24, 1.55, "#784d30", 0, 1.25, 0, 10, true);
    const pal =
      style === "maple"
        ? ["#e05246", "#f07454", "#c43e38", "#f79c65"]
        : style === "sakura"
          ? ["#f9a8d4", "#fbcfe8", "#f472b6", "#fce7f3"]
          : style === "olive"
            ? ["#7da36b", "#92b87e", "#638754", "#a8c996"]
            : ["#5c9e4e", "#76b863", "#447e3c", "#8bc976"];
    cFoliageSphere(t, 0.92, pal[0], 0, 2.35, 0);
    cFoliageSphere(t, 0.72, pal[1], -0.64, 2.12, 0.24);
    cFoliageSphere(t, 0.70, pal[2], 0.62, 2.14, -0.18);
    cFoliageSphere(t, 0.62, pal[3], 0.08, 2.86, 0.12);
    cFoliageSphere(t, 0.54, pal[1], 0.34, 2.52, 0.46);
  }

  t.position.set(x, y, z);
  t.scale.setScalar(scale);
  g.add(t);
  return t;
}

function buildChibiPottedPlant(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  variant: "monstera" | "fig" | "tulips" | "daisies" | "coral" | "aloe" = "monstera",
  potCol = "#f5e6d3",
  scale = 1
) {
  const p = new THREE.Group();
  // Cute chibi ceramic/terracotta pot with bold dark-brown ink outline
  cCyl(p, 0.32, 0.23, 0.46, potCol, 0, 0.23, 0, 12, true);
  cCyl(p, 0.35, 0.33, 0.09, potCol, 0, 0.46, 0, 12, true);
  cCyl(p, 0.28, 0.28, 0.04, "#5a3b26", 0, 0.49, 0, 10, false);

  if (variant === "monstera" || variant === "fig") {
    const cA = variant === "fig" ? "#377341" : "#569b48";
    const cB = variant === "fig" ? "#569b48" : "#82c263";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lf = cSphere(p, 0.24, i % 2 === 0 ? cA : cB, Math.cos(a) * 0.26, 0.78 + (i % 2) * 0.14, Math.sin(a) * 0.26, true);
      lf.scale.set(1.1, 0.25, 0.9);
      lf.rotation.set(Math.sin(a) * 0.4, -a, -Math.cos(a) * 0.4);
    }
  } else if (variant === "aloe") {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = cCone(p, 0.08, 0.56, 6, i % 2 === 0 ? "#74b86a" : "#569b48", Math.cos(a) * 0.12, 0.76, Math.sin(a) * 0.12, true);
      blade.rotation.z = -Math.cos(a) * 0.42;
      blade.rotation.x = Math.sin(a) * 0.42;
    }
  } else {
    // Blooming flowers: tulips, daisies, or coral blossoms
    const bloomCols =
      variant === "tulips"
        ? ["#fb7185", "#fda4af", "#fde68a"]
        : variant === "daisies"
          ? ["#fffdf5", "#fef9c3", "#fffdf5"]
          : ["#fb7185", "#fb923c", "#fda4af"];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lf = cSphere(p, 0.16, "#5c9c4a", Math.cos(a) * 0.20, 0.62, Math.sin(a) * 0.20, true);
      lf.scale.set(1.0, 0.38, 0.8);
    }
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + 0.3;
      cCyl(p, 0.02, 0.024, 0.42, "#4e7c3e", Math.cos(a) * 0.12, 0.70, Math.sin(a) * 0.12, 6, false);
      cSphere(p, 0.11, bloomCols[b % bloomCols.length], Math.cos(a) * 0.14, 0.94 + (b % 2) * 0.08, Math.sin(a) * 0.14, true);
    }
  }

  p.position.set(x, y, z);
  p.scale.setScalar(scale);
  g.add(p);
  return p;
}

function addChibiWheel(g: THREE.Object3D, x: number, y: number, z: number, r = 0.28, w = 0.18) {
  const wheel = cCyl(g, r, r, w, "#27272a", x, y, z, 12, true);
  wheel.rotation.x = Math.PI / 2;
  const hub = cCyl(g, r * 0.45, r * 0.45, w + 0.03, "#e2e8f0", x, y, z, 10, false);
  hub.rotation.x = Math.PI / 2;
}

function buildChibiTrain(
  g: THREE.Object3D,
  opts: {
    cars: { body: string; stripe: string }[];
    pantograph?: boolean;
    x: number;
    y: number;
    z: number;
    rotY?: number;
    cruise?: CruiseSpec;
  }
) {
  const train = new THREE.Group();
  const carLen = 3.9;
  const gap = 0.28;
  const totalLen = opts.cars.length * carLen + (opts.cars.length - 1) * gap;
  const winGlow = GLOW("#fef9c3", 0.9);

  opts.cars.forEach((carSpec, idx) => {
    const cx = -totalLen / 2 + carLen / 2 + idx * (carLen + gap);
    const cg = new THREE.Group();
    cBox(cg, carLen, 1.5, 1.44, carSpec.body, 0, 1.05, 0, true);
    cBox(cg, carLen + 0.04, 0.24, 1.48, carSpec.stripe, 0, 0.72, 0, false);
    // Warm lit passenger windows
    for (let w = -1; w <= 1; w++) {
      cBox(cg, 0.85, 0.54, 1.48, winGlow, w * 1.15, 1.2, 0, false);
    }
    // Roof trim & AC unit
    cBox(cg, carLen - 0.2, 0.16, 1.22, "#e2e8f0", 0, 1.86, 0, true);
    cBox(cg, 0.9, 0.2, 0.72, "#cbd5e1", 0, 2.02, 0, true);

    if (opts.pantograph && idx === 0) {
      // Cute tram / commuter rail pantograph
      const p1 = cBox(cg, 0.06, 0.65, 0.06, INK_MAT(), 0.55, 2.25, 0, false);
      p1.rotation.z = 0.45;
      const p2 = cBox(cg, 0.06, 0.65, 0.06, INK_MAT(), 0.85, 2.25, 0, false);
      p2.rotation.z = -0.45;
      cBox(cg, 0.7, 0.06, 0.65, INK_MAT(), 0.7, 2.55, 0, false);
    }

    // Front/rear cab headlights on end cars
    if (idx === opts.cars.length - 1) {
      cBox(cg, 0.1, 0.58, 1.12, M("#bae6fd", 0.2), carLen / 2 + 0.03, 1.22, 0, false);
      for (const hz of [-0.42, 0.42]) cSphere(cg, 0.13, GLOW("#fef08a", 1.7), carLen / 2 + 0.05, 0.68, hz, false);
    }
    if (idx === 0) {
      cBox(cg, 0.1, 0.58, 1.12, M("#bae6fd", 0.2), -carLen / 2 - 0.03, 1.22, 0, false);
      for (const hz of [-0.42, 0.42]) cSphere(cg, 0.12, GLOW("#ef4444", 1.3), -carLen / 2 - 0.05, 0.68, hz, false);
    }

    // Bogie wheels
    for (const wx of [-1.25, 1.25]) {
      addChibiWheel(cg, wx, 0.24, 0.66, 0.24, 0.16);
      addChibiWheel(cg, wx, 0.24, -0.66, 0.24, 0.16);
    }

    // Connector bellows between cars
    if (idx < opts.cars.length - 1) {
      cBox(train, gap + 0.12, 1.18, 1.14, "#334155", cx + carLen / 2 + gap / 2, 1.02, 0, false);
    }

    cg.position.set(cx, 0, 0);
    train.add(cg);
  });

  train.position.set(opts.x, opts.y, opts.z);
  train.rotation.y = opts.rotY ?? 0;
  attachCruise(train, opts.cruise);
  g.add(train);
}

/** Elevated concrete or brick viaduct with steel rails & sleepers. */
function buildViaduct(
  g: THREE.Object3D,
  x0: number,
  x1: number,
  y: number,
  z: number,
  pillarColor = "#cbd5e1",
  brickArches = false,
  groundY = 0,
  neonFascia?: string
) {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  // Deck slab & safety parapet
  cBox(g, len, 0.55, 2.5, pillarColor, cx, y - 0.28, z, true);
  cBox(g, len, 0.36, 0.18, "#e2e8f0", cx, y + 0.18, z + 1.18, true);
  cBox(g, len, 0.36, 0.18, "#e2e8f0", cx, y + 0.18, z - 1.18, true);
  if (neonFascia) {
    addNeonTube(g, cx, y - 0.28, z + 1.32, len - 1, neonFascia, "x", 0.07);
  }
  // Rails
  cBox(g, len, 0.08, 0.1, "#475569", cx, y + 0.04, z - 0.55, false);
  cBox(g, len, 0.08, 0.1, "#475569", cx, y + 0.04, z + 0.55, false);
  for (let x = x0 + 0.5; x < x1; x += 0.9) {
    cBox(g, 0.18, 0.05, 1.6, "#785a3c", x, y + 0.01, z, false);
  }
  // Ground-reaching support pillars with sturdy base footings
  const spanH = y - 0.45 - groundY;
  if (spanH > 0.4) {
    for (let x = x0 + 2.5; x <= x1 - 2; x += 6.5) {
      const pw = brickArches ? 1.4 : 1.0;
      cBox(g, pw, spanH, 1.8, pillarColor, x, groundY + spanH / 2, z, true);
      cBox(g, pw + 0.45, 0.35, 2.2, "#94a3b8", x, groundY + 0.18, z, true);
    }
  }
}

/** Cozy asphalt city street strip with dashed lane line & sidewalk curb. */
/** Clean dedicated chibi rail / tram track bed (gravel ballast + wooden sleepers + steel rails — ZERO car street!). */
function buildTramTrack(g: THREE.Object3D, x0: number, x1: number, y: number, z: number, width = 1.9) {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  // Soft stone/gravel rail ballast bed with subtle stone border
  cBox(g, len, 0.08, width, "#7c7a74", cx, y - 0.03, z, false);
  cBox(g, len, 0.10, 0.14, "#a8a29e", cx, y - 0.01, z - width / 2, false);
  cBox(g, len, 0.10, 0.14, "#a8a29e", cx, y - 0.01, z + width / 2, false);
  // Wooden rail sleepers
  for (let x = x0 + 0.6; x < x1 - 0.6; x += 0.95) {
    cBox(g, 0.24, 0.05, 1.38, "#6b4c35", x, y + 0.02, z, false);
  }
  // Twin steel rails
  cBox(g, len, 0.055, 0.085, "#cbd5e1", cx, y + 0.05, z - 0.44, false);
  cBox(g, len, 0.055, 0.085, "#cbd5e1", cx, y + 0.05, z + 0.44, false);
}

function buildSydneyOperaHouse(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Shimmering animated harbour water pad
  const harbourWater = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 6.2),
    createStylizedWaterMaterial(getVenueWaterOptions("sydney-harbour-deck"))
  );
  harbourWater.rotation.x = -Math.PI / 2;
  harbourWater.position.set(0, 0.14, 0.3);
  lg.add(harbourWater);
  // Sandstone podium
  cBox(lg, 9.2, 0.9, 4.2, "#e5cfa8", 0, 0.5, 0, true);
  cBox(lg, 8.6, 0.35, 3.6, "#d4b88c", 0, 1.1, 0, true);
  // Iconic curved overlapping white sails (3 main clusters)
  const sails: [number, number, number, number, number][] = [
    [-2.4, 3.6, 1.5, 0.22, 0.0],
    [-1.1, 4.8, 1.85, 0.16, 0.12],
    [0.5, 4.1, 1.65, 0.18, 0.05],
    [2.1, 3.2, 1.4, 0.22, -0.05],
    [3.3, 2.3, 1.1, 0.25, -0.1]
  ];
  for (const [sx, sh, sr, tilt, sz] of sails) {
    const shell = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 6, 1, false), M("#fffaf0", 0.55));
    shell.scale.set(0.85, 1, 0.65);
    shell.position.set(sx, 1.2 + sh * 0.46, sz);
    shell.rotation.z = -tilt;
    addOutline(shell, 0.06);
    lg.add(shell);
    // Warm glass rib infill
    cBox(lg, sr * 0.6, sh * 0.42, 0.25, GLOW("#fde68a", 0.65), sx + 0.35, 1.2 + sh * 0.22, sz + 0.32, false);
  }
  fluffyCloud(lg, -4.4, 5.4, -1.0, 0.85);
  fluffyCloud(lg, 4.2, 4.8, -0.8, 0.72);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** Sydney Harbour Bridge silhouette. */
function buildSydneyHarbourBridge(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Twin sandstone pylons
  for (const px of [-5.2, 5.2]) {
    cBox(lg, 1.35, 5.2, 1.35, "#d6bfa0", px, 2.6, 0, true);
    cBox(lg, 1.55, 0.35, 1.55, "#bfa584", px, 5.25, 0, true);
  }
  // Road deck
  cBox(lg, 12.2, 0.42, 1.1, "#94a3b8", 0, 2.1, 0, true);
  // Iconic steel arch
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.26, 8, 28, Math.PI), M("#64748b", 0.55));
  arch.position.set(0, 2.1, 0);
  addOutline(arch, 0.08);
  lg.add(arch);
  const upperArch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.16, 8, 28, Math.PI), M("#94a3b8", 0.55));
  upperArch.position.set(0, 2.1, 0);
  lg.add(upperArch);
  for (let i = -3; i <= 3; i++) {
    const sx = i * 1.35;
    const sh = Math.sqrt(Math.max(0.2, 5.1 * 5.1 - sx * sx));
    cCyl(lg, 0.06, 0.06, sh, "#64748b", sx, 2.1 + sh / 2, 0, 6, false);
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 2. Chibi Statue of Liberty (NYC). */
function buildStatueOfLiberty(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  const patina = "#7fd3b6";
  // Star-fort pedestal
  cBox(lg, 3.2, 1.6, 3.2, "#d6b896", 0, 0.8, 0, true);
  cBox(lg, 2.4, 1.4, 2.4, "#e6cda9", 0, 2.25, 0, true);
  chibiBush(lg, -1.9, 0, 0.7, 0.7, "#76b865");
  chibiBush(lg, 1.9, 0, 0.7, 0.7, "#76b865");
  // Draped chibi robe body
  cCyl(lg, 0.72, 1.15, 3.3, patina, 0, 4.55, 0, 12, true);
  // Chibi rounded head + 7-point crown!
  cSphere(lg, 0.65, patina, 0, 6.65, 0, true);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.44 + (i / 6) * Math.PI * 0.88;
    const sp = cCone(lg, 0.1, 0.65, 5, patina, Math.sin(a) * 0.82, 7.15 + Math.cos(a) * 0.35, 0.08, true);
    sp.rotation.z = -a;
  }
  // Raised right arm + glowing golden torch!
  const arm = cCyl(lg, 0.18, 0.22, 2.0, patina, -0.95, 6.8, 0.1, 10, true);
  arm.rotation.z = 0.26;
  cCyl(lg, 0.28, 0.18, 0.48, "#eab308", -1.25, 7.95, 0.1, 10, true);
  cCone(lg, 0.28, 0.68, 8, GLOW("#fb923c", 1.8), -1.25, 8.48, 0.1, false);
  // Left arm holding tablet
  cBox(lg, 0.62, 0.88, 0.24, "#9be0c8", 0.92, 5.15, 0.35, true);
  fluffyCloud(lg, -2.5, 5.2, -0.6, 0.75);
  fluffyCloud(lg, 2.4, 4.4, -0.6, 0.65);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** NYC Art-Deco Empire-style Spire Skyscraper. */
function buildArtDecoSpire(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cBox(lg, 4.2, 4.2, 3.6, "#dfd5c3", 0, 2.1, 0, true);
  cBox(lg, 3.1, 3.8, 2.8, "#eae2d3", 0, 6.0, 0, true);
  cBox(lg, 2.0, 2.4, 1.9, "#f5efe4", 0, 9.0, 0, true);
  cCyl(lg, 0.12, 0.35, 3.0, "#cbd5e1", 0, 11.6, 0, 8, true);
  cSphere(lg, 0.22, GLOW("#fde047", 1.8), 0, 13.15, 0, false);
  // Glowing Deco window rows
  for (let row = 0; row < 5; row++) {
    for (let col = -1; col <= 1; col++) {
      cBox(lg, 0.45, 0.42, 0.08, GLOW("#fde68a", 0.95), col * 0.85, 1.2 + row * 1.45, row < 3 ? 1.84 : 1.44, false);
    }
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 3. Chibi Big Ben / Elizabeth Tower (London). */
function buildBigBen(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Warm limestone tower shaft
  cBox(lg, 2.5, 6.4, 2.5, "#e6c78f", 0, 3.2, 0, true);
  // Clock belfry cube
  cBox(lg, 2.8, 2.5, 2.8, "#f0d6a3", 0, 7.6, 0, true);
  // Glowing clock faces (+Z and +X)
  for (const face of ["+z", "+x"] as const) {
    const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 20), GLOW("#fffdf5", 0.85));
    if (face === "+z") {
      cf.rotation.x = Math.PI / 2;
      cf.position.set(0, 7.6, 1.44);
    } else {
      cf.rotation.z = Math.PI / 2;
      cf.position.set(1.44, 7.6, 0);
    }
    addOutline(cf, 0.08);
    lg.add(cf);
    // Clock hands
    const h1 = cBox(lg, 0.08, 0.55, 0.08, INK_MAT(), face === "+z" ? 0 : 1.52, 7.82, face === "+z" ? 1.52 : 0, false);
    const h2 = cBox(lg, face === "+z" ? 0.42 : 0.08, 0.08, face === "+z" ? 0.08 : 0.42, INK_MAT(), face === "+z" ? 0.18 : 1.52, 7.6, face === "+z" ? 1.52 : -0.18, false);
    void h1; void h2;
  }
  // Steep slate Gothic spire + gold finial
  cCone(lg, 1.85, 3.2, 4, "#475569", 0, 10.45, 0, true).rotation.y = Math.PI / 4;
  cCyl(lg, 0.05, 0.08, 1.1, "#facc15", 0, 12.5, 0, 8, false);
  fluffyCloud(lg, 2.5, 8.8, -0.5, 0.72);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 4. Chibi Tower Bridge (London). */
function buildTowerBridge(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  for (const tx of [-3.4, 3.4]) {
    cBox(lg, 2.1, 6.2, 2.1, "#e8d2ae", tx, 3.1, 0, true);
    cCone(lg, 1.45, 2.2, 4, "#5b8db8", tx, 7.3, 0, true).rotation.y = Math.PI / 4;
    for (const [cx, cz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) {
      cCone(lg, 0.34, 1.1, 6, "#5b8db8", tx + cx, 6.75, cz, true);
    }
    // Warm tower windows
    cBox(lg, 0.55, 0.8, 0.1, GLOW("#fde68a", 0.9), tx, 4.4, 1.08, false);
  }
  // Twin upper pedestrian walkways
  cBox(lg, 5.2, 0.62, 0.9, "#7dd3fc", 0, 5.4, 0, true);
  // Bascule road deck
  cBox(lg, 11.4, 0.45, 1.2, "#94a3b8", 0, 2.0, 0, true);
  // Suspension cables
  for (const side of [-1, 1]) {
    const cab = cBox(lg, 3.2, 0.16, 0.16, "#38bdf8", side * 5.2, 3.8, 0.4, false);
    cab.rotation.z = side * -0.78;
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 5. Chibi Tokyo Pagoda & Torii Gate + Chibi Tokyo Tower. */
function buildTokyoPagoda(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cBox(lg, 3.8, 0.6, 3.8, "#d6cfc7", 0, 0.3, 0, true);
  for (let tier = 0; tier < 4; tier++) {
    const s = 1 - tier * 0.16;
    const ty = 0.6 + tier * 1.45;
    cBox(lg, 2.5 * s, 1.15, 2.5 * s, "#e15b64", 0, ty + 0.55, 0, true);
    cBox(lg, 1.1 * s, 0.55, 0.1, GLOW("#fef08a", 0.95), 0, ty + 0.58, 1.26 * s, false);
    const roof = cCone(lg, 2.35 * s, 0.85, 4, "#334155", 0, ty + 1.32, 0, true);
    roof.rotation.y = Math.PI / 4;
  }
  cCyl(lg, 0.06, 0.14, 1.8, "#facc15", 0, 7.45, 0, 8, true);
  // Sakura blossom puff trees flanking pagoda
  for (const sx of [-2.6, 2.6]) {
    cCyl(lg, 0.18, 0.24, 1.5, "#6b442a", sx, 0.75, 0.5, 8, true);
    cSphere(lg, 1.05, "#f9a8d4", sx, 1.9, 0.5, true);
    cSphere(lg, 0.72, "#fbcfe8", sx + 0.45, 2.3, 0.6, true);
  }
  // Vermilion Torii gate beside pagoda
  const tg = new THREE.Group();
  for (const px of [-1.25, 1.25]) {
    cCyl(tg, 0.2, 0.24, 3.2, "#ef4444", px, 1.6, 0, 10, true);
    cCyl(tg, 0.28, 0.3, 0.45, "#334155", px, 0.22, 0, 10, true);
  }
  cBox(tg, 3.5, 0.28, 0.34, "#ef4444", 0, 2.65, 0, true);
  cBox(tg, 4.1, 0.36, 0.44, "#dc2626", 0, 3.25, 0, true);
  cBox(tg, 4.25, 0.16, 0.48, "#1e293b", 0, 3.5, 0, true);
  tg.position.set(4.5, 0, 1.0);
  lg.add(tg);

  lg.position.set(x, y, z);
  g.add(lg);
}

function buildTokyoTower(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Iconic red-and-white chibi lattice tower
  cCone(lg, 2.5, 3.2, 4, "#ef4444", 0, 1.6, 0, true).rotation.y = Math.PI / 4;
  cBox(lg, 2.4, 0.85, 2.4, "#ffffff", 0, 3.5, 0, true);
  cBox(lg, 2.55, 0.38, 2.55, GLOW("#fef08a", 1.1), 0, 3.55, 0, false);
  cCone(lg, 1.45, 3.2, 4, "#ef4444", 0, 5.5, 0, true).rotation.y = Math.PI / 4;
  cBox(lg, 1.35, 0.65, 1.35, "#ffffff", 0, 7.3, 0, true);
  cCone(lg, 0.62, 2.6, 4, "#ef4444", 0, 8.9, 0, true).rotation.y = Math.PI / 4;
  cCyl(lg, 0.06, 0.1, 1.8, "#ffffff", 0, 10.9, 0, 8, false);
  cSphere(lg, 0.18, GLOW("#fb7185", 1.9), 0, 11.85, 0, false);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 6. Chibi Christ the Redeemer on Corcovado Hill (Rio). */
function buildChristRedeemer(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Lush green rounded Corcovado hill
  const hill = cSphere(lg, 3.8, "#5fa352", 0, 0.6, 0, true);
  hill.scale.set(1.3, 0.65, 1.0);
  // Pedestal
  cBox(lg, 2.2, 1.4, 2.0, "#cbd5e1", 0, 3.1, 0, true);
  // Chibi statue body & outstretched arms
  cBox(lg, 1.35, 3.4, 1.05, "#e2ddd5", 0, 5.5, 0, true);
  cBox(lg, 5.2, 0.72, 0.78, "#e8e3db", 0, 6.65, 0, true);
  cSphere(lg, 0.6, "#ede8e0", 0, 7.55, 0, true);
  fluffyCloud(lg, -3.5, 6.2, -0.4, 0.8);
  fluffyCloud(lg, 3.5, 5.6, -0.4, 0.75);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 7. Chibi Gyeongbokgung Palace Gate & N Seoul Tower (Seoul). */
function buildGyeongbokgungGate(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // White stone wall base with 3 dark arches
  cBox(lg, 7.6, 2.8, 2.4, "#f1ebe0", 0, 1.4, 0, true);
  for (const ax of [-2.2, 0, 2.2]) {
    cBox(lg, 1.15, 1.7, 2.5, "#5c4033", ax, 0.88, 0, false);
  }
  // Double-tiered curved hanok pavilion roof
  cBox(lg, 6.4, 1.35, 2.0, "#d97757", 0, 3.45, 0, true);
  cBox(lg, 7.8, 0.35, 2.8, "#14b8a6", 0, 4.18, 0, true);
  cBox(lg, 8.2, 0.62, 3.1, "#475569", 0, 4.65, 0, true);
  cBox(lg, 5.2, 1.05, 1.65, "#d97757", 0, 5.42, 0, true);
  cBox(lg, 6.6, 0.65, 2.6, "#334155", 0, 6.22, 0, true);
  cBox(lg, 6.9, 0.24, 0.45, "#1e293b", 0, 6.65, 0, true);
  fluffyCloud(lg, 4.4, 6.4, -0.5, 0.72);
  lg.position.set(x, y, z);
  g.add(lg);
}

function buildNSeoulTower(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  const hill = cSphere(lg, 3.0, "#4d7c4f", 0, 0.4, 0, true);
  hill.scale.set(1.2, 0.6, 1.0);
  cCyl(lg, 0.55, 0.72, 6.8, "#e2e8f0", 0, 5.2, 0, 12, true);
  cCyl(lg, 1.55, 1.25, 1.35, "#f8fafc", 0, 8.85, 0, 14, true);
  cCyl(lg, 1.6, 1.6, 0.42, GLOW("#e879f9", 1.5), 0, 8.85, 0, 14, false);
  cCyl(lg, 0.14, 0.32, 2.8, "#e2e8f0", 0, 10.9, 0, 8, true);
  cSphere(lg, 0.2, GLOW("#22d3ee", 1.8), 0, 12.35, 0, false);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 8. Chibi Step Pyramid & Angel of Independence (Mexico City). */
function buildAztecPyramid(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const w = 6.8 - i * 1.1;
    cBox(lg, w, 0.9, w * 0.85, i % 2 === 0 ? "#e6c79c" : "#d9b482", 0, 0.45 + i * 0.88, 0, true);
  }
  // Top temple shrine
  cBox(lg, 2.0, 1.15, 1.8, "#d4a973", 0, 0.45 + steps * 0.88 + 0.1, 0, true);
  cBox(lg, 0.72, 0.75, 0.12, "#4a3222", 0, 0.45 + steps * 0.88, 0.92, false);
  // Front stepped staircase
  for (let i = 0; i < steps * 2; i++) {
    cBox(lg, 1.45, 0.44, 0.55, "#f0d9b5", 0, 0.22 + i * 0.44, 3.05 - i * 0.22, false);
  }
  chibiBush(lg, -3.5, 0, 1.2, 0.75, "#74a857");
  chibiBush(lg, 3.5, 0, 1.2, 0.75, "#74a857");
  lg.position.set(x, y, z);
  g.add(lg);
}

function buildAngelOfIndependence(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cBox(lg, 3.2, 1.2, 3.2, "#e5dcc8", 0, 0.6, 0, true);
  cBox(lg, 2.2, 1.4, 2.2, "#f0e8d8", 0, 1.85, 0, true);
  cCyl(lg, 0.58, 0.68, 5.2, "#f5efe2", 0, 5.1, 0, 14, true);
  cCyl(lg, 0.9, 0.65, 0.48, "#e5dcc8", 0, 7.85, 0, 12, true);
  // Golden winged angel statue
  cCyl(lg, 0.26, 0.34, 1.45, "#facc15", 0, 8.8, 0, 10, true);
  cSphere(lg, 0.26, "#fde047", 0, 9.72, 0, true);
  for (const s of [-1, 1]) {
    const wing = cBox(lg, 1.1, 0.45, 0.14, GLOW("#facc15", 0.9), s * 0.68, 9.15, -0.15, true);
    wing.rotation.z = s * 0.42;
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 9. Chibi Wat Arun / Golden Temple Spires (Bangkok). */
function buildGoldenTempleSpire(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cBox(lg, 4.4, 1.0, 4.4, "#f5e6cc", 0, 0.5, 0, true);
  cBox(lg, 3.4, 1.1, 3.4, "#fde68a", 0, 1.5, 0, true);
  for (let tier = 0; tier < 5; tier++) {
    const r = 1.45 - tier * 0.24;
    const h = 1.05;
    cCyl(lg, r * 0.78, r, h, tier % 2 === 0 ? "#fbbf24" : "#fff7e6", 0, 2.5 + tier * 0.92, 0, 8, true);
  }
  cCone(lg, 0.36, 1.8, 8, GLOW("#facc15", 1.1), 0, 7.75, 0, true);
  // Corner mini-prang spires
  for (const [cx, cz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) {
    cCone(lg, 0.48, 2.2, 6, "#fbbf24", cx, 2.1, cz, true);
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 10. Chibi Brandenburg Gate & Fernsehturm TV Tower (Berlin). */
function buildBrandenburgGate(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cBox(lg, 8.6, 0.65, 2.4, "#d6ccb8", 0, 0.32, 0, true);
  for (let i = 0; i < 6; i++) {
    const px = -3.5 + i * 1.4;
    cCyl(lg, 0.32, 0.38, 4.4, "#ebe3d2", px, 2.85, 0, 10, true);
  }
  cBox(lg, 8.4, 1.05, 2.2, "#e5dcc8", 0, 5.55, 0, true);
  cBox(lg, 3.6, 0.85, 1.6, "#dfd5c0", 0, 6.45, 0, true);
  // Chibi golden Quadriga chariot silhouette on top
  cBox(lg, 1.9, 0.72, 0.85, "#eab308", 0, 7.2, 0, true);
  cSphere(lg, 0.34, GLOW("#fde047", 1.1), 0, 7.82, 0, true);
  lg.position.set(x, y, z);
  g.add(lg);
}

function buildFernsehturm(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  cCyl(lg, 0.42, 0.85, 7.2, "#e2e8f0", 0, 3.6, 0, 12, true);
  cSphere(lg, 1.45, "#cbd5e1", 0, 7.8, 0, true);
  // Faceted glowing ring around the iconic TV sphere
  cCyl(lg, 1.5, 1.5, 0.32, GLOW("#38bdf8", 1.4), 0, 7.8, 0, 16, false);
  cCyl(lg, 0.08, 0.25, 3.6, "#f43f5e", 0, 10.9, 0, 8, true);
  cSphere(lg, 0.18, GLOW("#ffffff", 1.8), 0, 12.75, 0, false);
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 11. Chibi Retro Vegas Welcome Marquee (100% original — ZERO trademarks!). */
function buildVegasWelcomeMarquee(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Twin tilted retro posts
  for (const px of [-2.4, 2.4]) {
    cCyl(lg, 0.16, 0.2, 5.2, "#f8fafc", px, 2.6, 0, 10, true);
  }
  // Iconic diamond-angled retro sign frame
  cBox(lg, 6.4, 2.55, 0.32, "#fde047", 0, 4.15, 0, true);
  addMountedSign(
    lg,
    {
      title: "WELCOME TO",
      sub: "STUDIOFEED STRIP",
      bg: "#fff7e6",
      fg: "#be123c",
      border: "#f59e0b",
      icon: "star",
      style: "cozy"
    },
    0,
    4.15,
    0.22,
    5.9,
    2.1,
    "+z"
  );
  // Chasing warm marquee bulbs around the border
  for (let i = 0; i < 12; i++) {
    const bx = -2.85 + (i / 11) * 5.7;
    cSphere(lg, 0.12, GLOW(i % 2 === 0 ? "#fef08a" : "#fb7185", 1.6), bx, 5.52, 0.16, false);
    cSphere(lg, 0.12, GLOW(i % 2 === 1 ? "#fef08a" : "#38bdf8", 1.6), bx, 2.78, 0.16, false);
  }
  // Retro starburst finial on top
  cSphere(lg, 0.45, GLOW("#facc15", 1.6), 0, 6.2, 0, true);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ray = cBox(lg, 0.1, 1.35, 0.1, GLOW("#fef08a", 1.5), Math.cos(a) * 0.72, 6.2 + Math.sin(a) * 0.72, 0, false);
    ray.rotation.z = a + Math.PI / 2;
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 12. Chibi Ibiza Dalt Vila Hilltop Fortress & Miami Art Deco Pastel Hotels. */
function buildIbizaDaltVila(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  const hill = cSphere(lg, 4.4, "#c8a97e", 0, 0.8, 0, true);
  hill.scale.set(1.4, 0.65, 1.0);
  // Whitewashed terraced fortress walls & bell tower
  cBox(lg, 5.8, 1.8, 2.6, "#fffaf0", 0, 3.2, 0, true);
  cBox(lg, 3.4, 2.0, 2.2, "#fdf6e8", -0.8, 4.6, -0.2, true);
  cBox(lg, 1.6, 3.0, 1.6, "#fffaf0", 1.4, 5.2, -0.2, true);
  cCone(lg, 1.1, 1.2, 4, "#d97757", 1.4, 7.25, -0.2, true).rotation.y = Math.PI / 4;
  // Mediterranean cypresses
  for (const cx of [-3.4, -2.5, 3.2]) {
    cCone(lg, 0.42, 2.2, 8, "#3f7d44", cx, 2.8, 1.1, true);
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

function buildMiamiArtDecoHotel(
  g: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  wall: string,
  accent: string,
  title: string
) {
  const lg = new THREE.Group();
  cBox(lg, 4.8, 5.4, 2.8, wall, 0, 2.7, 0, true);
  cBox(lg, 2.6, 1.6, 2.2, "#fff9f0", 0, 6.2, 0, true);
  // Neon vertical Deco fins
  for (const fx of [-1.8, 0, 1.8]) {
    cBox(lg, 0.24, 5.0, 0.24, GLOW(accent, 1.35), fx, 2.9, 1.48, false);
  }
  // Eyebrow window ledges
  for (const wy of [2.1, 3.6, 4.9]) {
    cBox(lg, 4.2, 0.16, 0.45, "#ffffff", 0, wy, 1.56, true);
  }
  addMountedSign(
    lg,
    { title, sub: "OCEAN DRIVE", bg: "#1c1230", fg: "#ffffff", border: accent, glow: accent, style: "neon" },
    0,
    6.2,
    1.18,
    3.6,
    1.05,
    "+z"
  );
  lg.position.set(x, y, z);
  g.add(lg);
}

/** 13. Chibi Hallgrímskirkja Stepped Spire & Cozy Nordic Houses (Reykjavík). */
function buildHallgrimskirkja(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  // Symmetrical basalt-column stepped wings
  const heights = [2.2, 3.1, 4.2, 5.4, 6.8, 5.4, 4.2, 3.1, 2.2];
  heights.forEach((h, idx) => {
    const bx = (idx - 4) * 0.72;
    cBox(lg, 0.68, h, 1.8, idx === 4 ? "#f8fafc" : "#e2e8f0", bx, h / 2, 0, true);
  });
  // Central tall spire & clock
  cBox(lg, 1.25, 2.2, 1.9, "#f8fafc", 0, 7.6, 0, true);
  cCone(lg, 0.78, 2.4, 4, "#cbd5e1", 0, 9.8, 0, true).rotation.y = Math.PI / 4;
  cBox(lg, 0.55, 1.35, 0.12, GLOW("#fde68a", 1.0), 0, 1.0, 0.94, false);
  lg.position.set(x, y, z);
  g.add(lg);
}

function buildNordicHouseRow(g: THREE.Object3D, x: number, y: number, z: number) {
  const lg = new THREE.Group();
  const houses: [number, string, string, string][] = [
    [-3.6, "#ef4444", "#334155", "BAKERY"],
    [0, "#f59e0b", "#1e3a8a", "COFFEE"],
    [3.6, "#0ea5e9", "#991b1b", "BOOKS"]
  ];
  for (const [hx, wall, roof, label] of houses) {
    cBox(lg, 3.1, 2.8, 2.5, wall, hx, 1.4, 0, true);
    const r = cCone(lg, 2.35, 1.65, 4, roof, hx, 3.6, 0, true);
    r.rotation.y = Math.PI / 4;
    // Warm glowing Nordic windows
    for (const wx of [-0.7, 0.7]) {
      cBox(lg, 0.62, 0.72, 0.1, GLOW("#fef08a", 1.05), hx + wx, 1.45, 1.28, true);
    }
    addMountedSign(lg, { title: label, bg: "#fff7e6", fg: "#3a2318", border: INK, style: "cozy" }, hx, 2.55, 1.34, 2.3, 0.65, "+z");
  }
  lg.position.set(x, y, z);
  g.add(lg);
}

// ============================================================================
// PER-VENUE MASTER BUILDER (ALL 13 PUBLIC VENUES!)
// ============================================================================


/**
 * Build a chunky, rounded pill-shaped chibi commercial airliner matching the illustrated reference sheets
 * (plump rounded capsule fuselage, twin dark-navy angled cockpit windshields, 6 oval passenger windows,
 * thick rounded tapered swept wings with twin round under-wing turbofans, colorful rounded tail fin,
 * cute stubby dark wheels, and bold dark comic outlines; 100% original non-trademarked liveries).
 */
function buildChibiAirliner(opts: {
  primary: string;
  secondary: string;
  bodyColor?: string;
  scale?: number;
}): THREE.Group {
  const s = opts.scale ?? 1.0;
  const plane = new THREE.Group();
  const bodyHex = opts.bodyColor ?? "#fffdf8";
  const bodyMat = M(bodyHex, 0.34, 0.06);
  const bellyMat = M(opts.primary, 0.36, 0.08);
  const primMat = M(opts.primary, 0.34, 0.1);
  const secMat = M(opts.secondary, 0.38, 0.08);
  const navy = M("#172554", 0.18, 0.32);
  const silver = M("#e2e8f0", 0.35, 0.35);
  const wheelMat = M("#1e293b", 0.82, 0.05);
  const hubMat = M("#fef3c7", 0.45, 0.1);

  // Soft ground contact shadow beneath aircraft
  const shad = new THREE.Mesh(
    new THREE.CircleGeometry(3.5, 24),
    new THREE.MeshBasicMaterial({ color: "#0f172a", transparent: true, opacity: 0.2, depthWrite: false })
  );
  shad.rotation.x = -Math.PI / 2;
  shad.scale.set(1.32, 0.88, 1);
  shad.position.set(0, 0.03, 0);
  plane.add(shad);

  // Chunky plump pill-shaped rounded fuselage aligned along +X (nose at +X, tail at -X)
  const fuselage = addOutline(new THREE.Mesh(new THREE.CapsuleGeometry(1.12, 3.25, 12, 20), bodyMat), 0.065);
  fuselage.rotation.z = Math.PI / 2;
  fuselage.scale.set(1.0, 1.04, 0.94);
  fuselage.position.set(0, 1.48, 0);
  plane.add(fuselage);

  // Colored lower belly sweep along bottom of pill fuselage
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.96, 2.8, 10, 16), bellyMat);
  belly.rotation.z = Math.PI / 2;
  belly.scale.set(0.62, 1.02, 0.88);
  belly.position.set(-0.12, 0.94, 0);
  plane.add(belly);

  // Twin dark-navy angled cockpit windshield panes near the cute rounded nose (+X)
  for (const dir of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), navy);
    pane.scale.set(0.92, 0.62, 0.82);
    pane.position.set(2.38, 1.72, dir * 0.34);
    pane.rotation.y = dir * 0.34;
    plane.add(pane);
  }
  // Cute subtle cheek blush accent under cockpit (matches chibi reference sheet!)
  for (const dir of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), M("#fda4af", 0.5, 0.02));
    blush.scale.set(1.2, 0.55, 0.35);
    blush.position.set(2.12, 1.34, dir * 0.88);
    plane.add(blush);
  }

  // Neat row of 6 cute dark oval passenger windows along both sides
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const win = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), navy);
      win.scale.set(0.85, 1.15, 0.32);
      win.position.set(-1.35 + i * 0.54, 1.62, dir * 1.02);
      plane.add(win);
    }
  }

  // Thick rounded tapered swept wings (left & right along +/-Z) + twin round under-wing turbofan nacelles
  for (const dir of [-1, 1]) {
    const wing = addOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 3.05, 10, 14), bodyMat), 0.065);
    wing.rotation.x = Math.PI / 2;
    wing.rotation.z = dir * 0.28;
    wing.scale.set(1.18, 0.34, 1.0);
    wing.position.set(-0.08, 1.16, dir * 2.25);
    plane.add(wing);

    // Rounded colored wingtip accent
    const tip = addOutline(new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), primMat), 0.07);
    tip.scale.set(1.15, 0.42, 0.95);
    tip.position.set(-0.62, 1.24, dir * 3.85);
    plane.add(tip);

    // Round chunky under-wing turbofan engine nacelle (with silver intake lip + dark fan)
    const eng = addOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.62, 10, 14), primMat), 0.07);
    eng.rotation.z = Math.PI / 2;
    eng.position.set(0.45, 0.80, dir * 1.88);
    plane.add(eng);
    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 16), silver);
    intake.rotation.y = Math.PI / 2;
    intake.position.set(0.95, 0.80, dir * 1.88);
    plane.add(intake);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), navy);
    fan.rotation.z = Math.PI / 2;
    fan.position.set(0.92, 0.80, dir * 1.88);
    plane.add(fan);
  }

  // Tall rounded colorful tail fin (vertical stabilizer) matching chibi sheet silhouette
  const tailFin = addOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.25, 10, 14), primMat), 0.065);
  tailFin.scale.set(1.12, 1.08, 0.34);
  tailFin.position.set(-2.52, 2.52, 0);
  tailFin.rotation.z = 0.32;
  plane.add(tailFin);

  // Subtle decorative secondary band on tail fin
  const tailBand = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 0.44), secMat);
  tailBand.position.set(-2.42, 2.48, 0);
  tailBand.rotation.z = 0.32;
  plane.add(tailBand);

  // Rounded horizontal tail stabilizers
  for (const dir of [-1, 1]) {
    const hStab = addOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.05, 8, 12), bodyMat), 0.07);
    hStab.rotation.x = Math.PI / 2;
    hStab.rotation.z = dir * 0.26;
    hStab.scale.set(1.05, 0.32, 1.0);
    hStab.position.set(-2.68, 1.78, dir * 0.96);
    plane.add(hStab);
  }

  // Cute stubby landing gear wheels (nose + twin main wheels with cream hubs!)
  for (const [gx, gz] of [[1.95, 0], [-0.25, -1.02], [-0.25, 1.02]] as [number, number][]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.46, 8), navy);
    strut.position.set(gx, 0.44, gz);
    plane.add(strut);
    const wheel = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 14), wheelMat), 0.07);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(gx, 0.28, gz);
    plane.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.27, 10), hubMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(gx, 0.28, gz);
    plane.add(hub);
  }

  plane.scale.setScalar(s);
  return plane;
}

/** Build a cute chibi boarding-stairs truck (tarmac ground-support only, matching reference sheet). */
function buildBoardingStairsTruck(g: THREE.Object3D, x: number, z: number, rotY: number) {
  const truck = new THREE.Group();
  truck.position.set(x, 0, z);
  truck.rotation.y = rotY;
  const cream = M("#fef9ef", 0.45);
  const sky = M("#7dd3fc", 0.4);
  const navy = M("#1e3a5f", 0.4);
  const tire = M("#1e293b", 0.85);
  const amber = GLOW("#f59e0b", 1.1);

  // Truck chassis & cab
  cBox(truck, 2.55, 0.55, 1.15, cream, 0, 0.55, 0, true);
  cBox(truck, 1.05, 1.05, 1.08, cream, 0.85, 1.25, 0, true);
  cBox(truck, 0.42, 0.56, 0.96, M("#bae6fd", 0.2), 1.22, 1.38, 0, false);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), amber);
  beacon.position.set(0.85, 1.88, 0);
  truck.add(beacon);

  // Angled sky-blue boarding staircase ascending toward -X (aircraft door!)
  for (let i = 0; i < 7; i++) {
    cBox(truck, 0.36, 0.22, 0.98, sky, 0.55 - i * 0.30, 0.55 + i * 0.26, 0, true);
  }
  // Top boarding platform + navy handrails
  cBox(truck, 0.72, 0.20, 1.08, cream, -1.62, 2.38, 0, true);
  for (const sz of [-0.52, 0.52]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 0.07), navy);
    rail.position.set(-0.35, 1.92, sz);
    rail.rotation.z = -0.68;
    truck.add(rail);
  }
  // Chunky chibi tires
  for (const wx of [-0.78, 0.78]) {
    for (const wz of [-0.58, 0.58]) {
      const w = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tire), 0.07);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      truck.add(w);
    }
  }
  g.add(truck);
}

/** Build a cute chibi airport baggage tug (tarmac ground-support only, matching reference sheet). */
function buildBaggageTug(g: THREE.Object3D, x: number, z: number, rotY: number) {
  const tug = new THREE.Group();
  tug.position.set(x, 0, z);
  tug.rotation.y = rotY;
  const white = M("#f8fafc", 0.42);
  const sky = M("#38bdf8", 0.38);
  const navy = M("#1e293b", 0.6);
  const hub = M("#fef3c7", 0.45);

  cBox(tug, 1.85, 0.55, 1.15, white, 0, 0.58, 0, true);
  cBox(tug, 1.92, 0.24, 1.18, sky, 0, 0.36, 0, false);
  cBox(tug, 0.55, 0.58, 0.62, navy, -0.15, 0.98, 0, true); // driver seat
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), GLOW("#38bdf8", 1.2));
  beacon.position.set(-0.22, 1.38, 0);
  tug.add(beacon);
  for (const wx of [-0.58, 0.58]) {
    for (const wz of [-0.60, 0.60]) {
      const w = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.22, 14), navy), 0.07);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.30, wz);
      tug.add(w);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 10), hub);
      h.rotation.x = Math.PI / 2;
      h.position.set(wx, 0.30, wz);
      tug.add(h);
    }
  }
  g.add(tug);
}

/** Build an enclosed illustrated chibi airport jet bridge extending from the terminal window to a parked plane. */
function buildJetBridge(g: THREE.Object3D, x: number, z: number, rotY: number, length = 5.4) {
  const jb = new THREE.Group();
  jb.position.set(x, 0, z);
  jb.rotation.y = rotY;
  const cream = M("#f1ece1", 0.45);
  const accent = M("#0ea5e9", 0.4);
  const steel = M("#475569", 0.4, 0.55);
  const glass = new THREE.MeshStandardMaterial({ color: "#bae6fd", roughness: 0.18, transparent: true, opacity: 0.55 });

  cBox(jb, 1.45, 1.55, length, cream, 0, 2.05, -length / 2, true);
  cBox(jb, 1.50, 0.22, length, accent, 0, 2.75, -length / 2, false);
  cBox(jb, 1.50, 0.58, length - 0.6, glass, 0, 2.15, -length / 2, false);
  cBox(jb, 1.55, 1.62, 0.55, M("#334155"), 0, 2.05, -length - 0.2, true);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.35, 10), steel);
  pillar.position.set(0, 0.68, -length + 0.9);
  jb.add(pillar);
  cBox(jb, 0.9, 0.28, 0.55, M("#1e293b"), 0, 0.18, -length + 0.9, false);
  g.add(jb);
}

/**
 * Build a large, gorgeous chibi-illustrated centerpiece fountain & planted atrium at the center of The Hub
 * (wide octagonal cream-terrazzo basin, animated stylized water shader, 2-tiered bubbling water jets,
 * warm golden rim lighting, and lush indoor terminal palms/planters around its corners).
 */
function buildHubAtriumFountain(g: THREE.Group, cx: number, cz: number) {
  const f = new THREE.Group();
  f.name = "hub-center-fountain";
  f.position.set(cx, 0, cz);

  const stone = M("#f5f0e6", 0.55, 0.04);
  const rim = M("#e5dccb", 0.45, 0.08);
  const trimNavy = M("#334155", 0.45, 0.18);
  const warmGlow = GLOW("#fde68a", 0.85);
  const foamMat = new THREE.MeshStandardMaterial({
    color: "#e0f2fe",
    emissive: new THREE.Color("#7dd3fc"),
    emissiveIntensity: 0.45,
    roughness: 0.2,
    transparent: true,
    opacity: 0.82
  });

  // Wide octagonal stepped terrazzo plinth & basin wall (fits cleanly inside 4x4 blocked tiles 18..21, 13..16!)
  const plinth = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.48, 0.18, 8), rim), 0.035);
  plinth.position.y = 0.09;
  plinth.rotation.y = Math.PI / 8;
  f.add(plinth);

  const outerWall = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.24, 0.62, 8), stone), 0.04);
  outerWall.position.y = 0.44;
  outerWall.rotation.y = Math.PI / 8;
  f.add(outerWall);

  // Sculpted coping rim + warm glowing under-lip LED strip
  const coping = addOutline(new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.16, 10, 8), rim), 0.05);
  coping.rotation.x = Math.PI / 2;
  coping.rotation.z = Math.PI / 8;
  coping.position.y = 0.76;
  f.add(coping);

  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.035, 8, 8), warmGlow);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.rotation.z = Math.PI / 8;
  ledRing.position.y = 0.64;
  f.add(ledRing);

  // Animated stylized water surface inside the octagonal basin!
  const waterMat = createStylizedWaterMaterial({
    deepColor: "#0284c7",
    shallowColor: "#7dd3fc",
    foamColor: "#f0f9ff",
    opacity: 0.9,
    waveScale: 2.2
  });
  const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.96, 1.96, 0.08, 8), waterMat);
  waterDisc.position.y = 0.66;
  waterDisc.rotation.y = Math.PI / 8;
  f.add(waterDisc);

  // 2-tiered sculpted central stone pedestal & bowls
  const baseCol = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.05, 12), stone), 0.05);
  baseCol.position.y = 0.98;
  f.add(baseCol);

  const lowerBowl = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.52, 0.34, 12), rim), 0.045);
  lowerBowl.position.y = 1.48;
  f.add(lowerBowl);
  const lowerWater = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.05, 12), waterMat);
  lowerWater.position.y = 1.64;
  f.add(lowerWater);

  const upperCol = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.78, 12), stone), 0.055);
  upperCol.position.y = 1.95;
  f.add(upperCol);

  const upperBowl = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.28, 0.26, 12), rim), 0.05);
  upperBowl.position.y = 2.34;
  f.add(upperBowl);

  // Finial nozzle + shimmering bubbling water jet plumes & cascading streams!
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.28, 10), trimNavy);
  nozzle.position.y = 2.54;
  f.add(nozzle);

  const centerPlume = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.88, 12), foamMat);
  centerPlume.position.y = 3.05;
  centerPlume.rotation.x = Math.PI;
  f.add(centerPlume);

  const topSplash = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), foamMat);
  topSplash.scale.set(1.25, 0.7, 1.25);
  topSplash.position.y = 3.45;
  f.add(topSplash);

  // 8 delicate arching water jets shooting from the basin rim toward the central tiers
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * 1.72, 0.72, Math.sin(a) * 1.72),
      new THREE.Vector3(Math.cos(a) * 1.25, 1.78, Math.sin(a) * 1.25),
      new THREE.Vector3(Math.cos(a) * 0.72, 1.58, Math.sin(a) * 0.72)
    );
    const jet = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.036, 6, false), foamMat);
    f.add(jet);
    // Frothy splash puff where each stream lands
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), foamMat);
    puff.scale.set(1.2, 0.65, 1.2);
    puff.position.set(Math.cos(a) * 1.72, 0.72, Math.sin(a) * 1.72);
    f.add(puff);
  }

  // 4 lush chibi indoor terminal planters & flowering accents tucked neatly on the 4 diagonal corners
  const corners: [number, number][] = [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]];
  const potColors = ["#f5e6d3", "#b7dfd1", "#e8a87c", "#bae6fd"];
  corners.forEach(([px, pz], idx) => {
    buildChibiPottedPlant(f, px, 0, pz, idx % 2 === 0 ? "monstera" : "coral", potColors[idx], 0.98);
  });

  g.add(f);
}

/** Build The Hub exterior airport tarmac, jet bridges, chunky chibi airliners, chibi control tower, ground support & central fountain atrium. */
function buildAirportTarmacAndAirplanes(g: THREE.Group) {
  const tarmac = M("#5b6778", 0.88);
  const apron = M("#768394", 0.84);
  const runwayMat = M("#333d4b", 0.9);
  const yellow = M("#facc15", 0.5);
  const whitePaint = M("#f8fafc", 0.55);
  const redPaint = M("#ef4444", 0.5);

  // ── 0. Large Gorgeous Chibi Centerpiece Fountain & Planted Atrium right at the center of The Hub! ──
  buildHubAtriumFountain(g, 19.5, 14.5);

  // ── 1. North & West Airport Apron, Taxiway & Distant Lit Runway (ZERO city streets, ZERO cars!) ──
  cBox(g, 118, 0.12, 46, tarmac, 14, -0.08, -23.5, false);
  cBox(g, 46, 0.12, 62, tarmac, -23.5, -0.08, 22, false);

  // Lighter concrete aircraft gate parking pads
  for (const [ax, az] of [[10.5, -8.5], [26.5, -8.5], [-8.5, 11.5]] as [number, number][]) {
    cBox(g, 11.5, 0.04, 10.5, apron, ax, -0.01, az, false);
    cBox(g, 0.18, 0.04, 8.8, yellow, ax, 0.01, az, false);
    cBox(g, 2.2, 0.04, 0.22, redPaint, ax, 0.015, az + 3.2, false);
  }

  // Main North Taxiway yellow centerline (z = -16.8)
  cBox(g, 110, 0.04, 0.26, yellow, 16, 0.015, -16.8, false);
  for (let x = -28; x <= 60; x += 4.5) {
    cBox(g, 2.1, 0.04, 0.16, whitePaint, x, 0.015, -13.6, false);
    cBox(g, 2.1, 0.04, 0.16, whitePaint, x, 0.015, -20.0, false);
  }

  // Distant parallel runway (z = -26.5) with crisp white centerline, threshold stripes & glowing BLUE/AMBER edge lights!
  cBox(g, 120, 0.06, 7.6, runwayMat, 16, 0.0, -26.5, false);
  for (let x = -30; x <= 64; x += 5.5) {
    cBox(g, 2.8, 0.04, 0.24, whitePaint, x, 0.04, -26.5, false);
  }
  for (const rz of [-28.8, -27.8, -25.2, -24.2]) {
    cBox(g, 3.6, 0.04, 0.42, whitePaint, -22, 0.04, rz, false);
  }
  const blueLight = GLOW("#38bdf8", 1.55);
  const amberLight = GLOW("#fbbf24", 1.55);
  const lightBase = M("#1e293b", 0.5);
  let li = 0;
  for (let x = -26; x <= 58; x += 6.0) {
    for (const rz of [-22.6, -30.4]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), lightBase);
      base.position.set(x, 0.08, rz);
      g.add(base);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), li % 2 === 0 ? blueLight : amberLight);
      dome.position.set(x, 0.20, rz);
      g.add(dome);
    }
    li++;
  }

  // Cute Tapered Chibi Airport Control Tower (NW background, x=-16, z=-19) matching reference sheet!
  const tower = new THREE.Group();
  tower.position.set(-16, 0, -19);
  const towerCream = M("#fef9ef", 0.48);
  const towerNavy = M("#1e3a5f", 0.4);
  const cabGlass = GLOW("#7dd3fc", 0.72);
  // Base plinth
  cBox(tower, 3.4, 1.45, 3.4, towerCream, 0, 0.72, 0, true);
  cBox(tower, 3.7, 0.26, 3.7, towerNavy, 0, 1.52, 0, true);
  // Tapered cream shaft with 3 stacked blue windows
  const shaft = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.38, 6.4, 8), towerCream), 0.045);
  shaft.position.set(0, 4.8, 0);
  tower.add(shaft);
  for (const wy of [3.2, 4.8, 6.4]) {
    cBox(tower, 0.56, 0.56, 2.55, cabGlass, 0, wy, 0, false);
    cBox(tower, 2.55, 0.56, 0.56, cabGlass, 0, wy, 0, false);
  }
  // Flared navy balcony collar + hexagonal blue-tinted glass observation cab + navy roof cap + gold-ball mast
  const collar = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.45, 0.72, 6), towerNavy), 0.045);
  collar.position.set(0, 8.35, 0);
  tower.add(collar);
  const cab = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.05, 1.85, 6), cabGlass), 0.045);
  cab.position.set(0, 9.58, 0);
  tower.add(cab);
  const roof = addOutline(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.72, 0.65, 6), towerNavy), 0.045);
  roof.position.set(0, 10.82, 0);
  tower.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.65, 8), towerNavy);
  mast.position.set(0, 11.95, 0);
  tower.add(mast);
  const goldBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), GLOW("#facc15", 1.1));
  goldBall.position.set(0, 12.88, 0);
  tower.add(goldBall);
  g.add(tower);

  // ── 2. Chibi Jet Bridges, Tarmac Ground-Support & 3 Parked Chunky Chibi Airliners Outside the Windows ──
  buildJetBridge(g, 9.6, -0.5, 0, 3.6);
  const jetA1 = buildChibiAirliner({ primary: "#38bdf8", secondary: "#0284c7", bodyColor: "#f0f9ff", scale: 1.05 });
  jetA1.position.set(11.6, 0, -6.8);
  jetA1.rotation.y = -Math.PI * 0.25;
  g.add(jetA1);
  // Cute chibi boarding-stairs truck parked neatly beside Gate A1 airliner
  buildBoardingStairsTruck(g, 15.8, -8.2, Math.PI * 0.15);

  buildJetBridge(g, 26.2, -0.5, 0, 3.6);
  const jetA2 = buildChibiAirliner({ primary: "#f97360", secondary: "#fef3c7", bodyColor: "#fffdf8", scale: 1.05 });
  jetA2.position.set(27.8, 0, -6.8);
  jetA2.rotation.y = -Math.PI * 0.25;
  g.add(jetA2);
  // Cute chibi baggage tug parked neatly beside Gate A2 apron
  buildBaggageTug(g, 22.4, -7.8, Math.PI * 0.32);

  buildJetBridge(g, -0.5, 11.2, Math.PI / 2, 3.6);
  const jetB1 = buildChibiAirliner({ primary: "#fb923c", secondary: "#fef3c7", bodyColor: "#fffdf8", scale: 1.05 });
  jetB1.position.set(-6.8, 0, 11.8);
  jetB1.rotation.y = -Math.PI * 0.16;
  g.add(jetB1);

  // ── 3. Animated Taxiing & Taking-Off Chunky Chibi Commercial Airliners on the Background Tarmac! ──
  const taxiJet = buildChibiAirliner({ primary: "#2563eb", secondary: "#7dd3fc", bodyColor: "#f8fafc", scale: 0.98 });
  taxiJet.position.set(-20, 0, -16.8);
  taxiJet.rotation.y = 0;
  taxiJet.userData.taxiPlane = {
    minX: -26,
    maxX: 60,
    speed: 1.6,
    phase: 0.35
  };
  g.add(taxiJet);

  const takeoffJet = buildChibiAirliner({ primary: "#38bdf8", secondary: "#fb923c", bodyColor: "#fffdf8", scale: 0.98 });
  takeoffJet.position.set(-14, 0, -26.5);
  takeoffJet.rotation.y = 0;
  takeoffJet.userData.takeoffPlane = {
    minX: -28,
    maxX: 64,
    liftX: 16,
    baseY: 0,
    speed: 4.8,
    phase: 0.22,
    climbH: 10.5
  };
  g.add(takeoffJet);

  // ── 4. Lush Chibi Indoor Terminal Trees, Potted Monsteras & Flowering Planters ──
  buildChibiTree(g, 4.2, 0, 2.2, "deciduous", 0.92);
  buildChibiTree(g, 33.8, 0, 2.2, "deciduous", 0.92);
  buildChibiTree(g, 3.8, 0, 26.8, "palm", 0.95);
  buildChibiTree(g, 42.2, 0, 10.5, "palm", 0.92);
  buildChibiFloweringBush(g, 11.8, 0, 2.2, 0.56, "#6ca85e", "#fde047");
  buildChibiFloweringBush(g, 27.6, 0, 2.2, 0.56, "#6ca85e", "#fb7185");
  buildChibiPottedPlant(g, 12.6, 0, 9.2, "monstera", "#f5e6d3", 1.05);
  buildChibiPottedPlant(g, 27.8, 0, 9.2, "monstera", "#e8a87c", 1.05);
  buildChibiPottedPlant(g, 12.6, 0, 22.8, "coral", "#b7dfd1", 1.0);
  buildChibiPottedPlant(g, 26.8, 0, 22.8, "aloe", "#f5e6d3", 1.0);
}

export function buildVenueWorldDecor(venueId: VenueId): THREE.Group {
  const g = new THREE.Group();
  g.name = "venue-world-decor-" + venueId;

  switch (venueId) {
    case "the-hub": {
      buildAirportTarmacAndAirplanes(g);
      break;
    }
    case "nyc-boroughs": {
      // Iconic Statue of Liberty & Art-Deco Empire Spire rising from the skyline below (ZERO streets, cars, taxis, buses, or random street shops!)
      const GY = -11.45;
      placeScaled(g, 6.5, GY, -21.8, 1.5, buildStatueOfLiberty);
      placeScaled(g, 33.5, GY, -22.2, 1.45, buildArtDecoSpire);

      // Cohesive Midtown Rooftop neon tubes, skyline lounge signage & bounce pools (clear of NW stage x:7..18!)
      addNeonTube(g, 28.0, 0.92, -0.78, 15.0, "#a855f7", "x", 0.085);
      addNeonTube(g, 42.5, 0.92, -0.78, 9.5, "#22d3ee", "x", 0.085);
      addNeonTube(g, -0.78, 0.92, 22.0, 18.0, "#fbbf24", "z", 0.085);
      addNeonBouncePool(g, 28.0, 0.03, 0.45, 14.0, 2.0, "#a855f7", 0.2);
      addNeonBouncePool(g, 41.0, 0.03, 0.45, 10.0, 2.0, "#22d3ee", 0.2);

      addMountedSign(g, { title: "HUDSON JAZZ", sub: "MIDTOWN ROOFTOP", border: "#a855f7", glow: "#a855f7", icon: "vinyl", style: "neon" }, 25.5, 2.85, -0.68, 4.2, 1.15, "+z");
      addMountedSign(g, { title: "SKYLINE BAR", sub: "COCKTAILS • LOUNGE", border: "#fbbf24", glow: "#fbbf24", icon: "coffee", style: "neon" }, 37.0, 2.85, -0.68, 4.2, 1.15, "+z");
      addNeonIconSign(g, "music", "#22d3ee", 21.5, 2.45, -0.68, 1.5, "+z");
      addNeonIconSign(g, "cocktail", "#f43f5e", 42.0, 2.45, -0.68, 1.5, "+z");
      addBladeSign(g, "JAZZ", 31.5, 3.05, -0.9, "+z", "#140c24", "#fde047", "#a855f7", true);
      addBladeSign(g, "LOUNGE", -0.8, 3.05, 19.5, "+x", "#140c24", "#fb7185", "#f43f5e", true);

      // Cohesive rooftop greenery: chibi olive/deciduous trees, flowering bushes & potted plants along terrace borders
      buildChibiTree(g, 22.0, 0, 2.2, "deciduous", 0.92);
      buildChibiTree(g, 45.5, 0, 3.2, "olive", 0.95);
      buildChibiTree(g, 45.5, 0, 23.5, "deciduous", 0.9);
      buildChibiFloweringBush(g, 23.8, 0, 2.2, 0.58, "#6ca85e", "#fda4af");
      buildChibiFloweringBush(g, 44.2, 0, 4.5, 0.55, "#6ca85e", "#fde047");
      buildChibiFloweringBush(g, 4.5, 0, 17.5, 0.58, "#6ca85e", "#fb7185");
      buildChibiPottedPlant(g, 38.2, 0, 8.2, "monstera", "#f5e6d3", 1.0);
      buildChibiPottedPlant(g, 38.2, 0, 22.5, "tulips", "#e8a87c", 1.0);
      buildChibiPottedPlant(g, 21.5, 0, 17.5, "fig", "#d9b99b", 0.95);
      break;
    }

    case "london-soho-arches": {
      // Sunken platform-level London Tube train ONLY gliding cleanly on tracks behind the vaulted brick arches!
      // ZERO upper car street, ZERO double-decker bus, ZERO taxis or cars!
      buildChibiTrain(g, {
        cars: [
          { body: "#f8fafc", stripe: "#dc2626" },
          { body: "#f8fafc", stripe: "#1d4ed8" },
          { body: "#f8fafc", stripe: "#dc2626" }
        ],
        x: 15.5,
        y: -0.34,
        z: -2.1,
        cruise: { axis: "x", min: 8, max: 40, speed: 2.8, phase: 0.28 }
      });

      // Iconic London skyline landmarks rising cleanly behind the vaulted brick station roof (no car street!)
      const SY = 4.14;
      buildBigBen(g, 15.2, SY, -5.8);
      buildTowerBridge(g, 36.2, SY, -6.0);
      buildChibiTree(g, 24.0, SY, -4.8, "deciduous", 0.95);
      buildChibiTree(g, 29.5, SY, -4.8, "deciduous", 0.9);
      buildChibiFloweringBush(g, 26.8, SY, -4.5, 0.7, "#5c9e4e", "#fb7185");

      // Vibrant London station neon lights & cozy/neon signage
      addNeonTube(g, 10.5, 3.82, -0.4, 15.0, "#f43f5e", "x", 0.07);
      addNeonTube(g, 39.5, 3.82, -0.4, 15.0, "#fbbf24", "x", 0.07);
      addNeonTube(g, -0.4, 3.65, 16.0, 22.0, "#38bdf8", "z", 0.07);
      addMountedSign(g, { title: "SOHO VINYL", sub: "RECORDS & BEATS", border: "#f43f5e", glow: "#f43f5e", icon: "vinyl", style: "neon" }, 13.6, 3.22, -0.18, 3.6, 0.86, "+z");
      addMountedSign(g, { title: "COZY CAFÉ", sub: "FRESH ESPRESSO", icon: "coffee", style: "cozy" }, 36.2, 3.22, -0.18, 3.4, 0.84, "+z");
      addMountedSign(g, { title: "ARCADE LIVE", sub: "SOHO ARCHES", border: "#38bdf8", glow: "#38bdf8", icon: "star", style: "neon" }, -0.32, 2.55, 19.5, 3.8, 1.08, "+x");
      addNeonIconSign(g, "music", "#fbbf24", 24.5, 2.65, -0.18, 1.45, "+z");
      addBladeSign(g, "SOHO", 29.0, 2.4, -0.12, "+z", "#140c24", "#fde047", "#ef4444", true);

      // Cozy potted plants & indoor planters framing the east pub-booth gallery (clear of west stage x:5..16, y:4..8!)
      buildChibiPottedPlant(g, 22.5, 0, 4.5, "monstera", "#f5e6d3", 1.05);
      buildChibiPottedPlant(g, 41.5, 0, 6.5, "fig", "#d9b99b", 1.05);
      buildChibiPottedPlant(g, 41.5, 0, 21.5, "daisies", "#b7dfd1", 1.0);
      buildChibiPottedPlant(g, 20.5, 0, 23.5, "coral", "#f4d9c6", 1.0);
      buildChibiFloweringBush(g, 43.0, 0, 12.5, 0.58, "#5c9e4e", "#fda4af");
      break;
    }

    case "sydney-harbour-deck": {
      buildSydneyOperaHouse(g, 16.2, 0.0, -4.4);
      buildSydneyHarbourBridge(g, 35.6, 0.0, -4.8);

      // Clean Sydney light-rail tram on dedicated rail tracks (ZERO cars, ZERO asphalt road!)
      buildTramTrack(g, 4, 46, 0.0, -1.9, 1.9);
      buildChibiTrain(g, {
        cars: [
          { body: "#60a5fa", stripe: "#facc15" },
          { body: "#93c5fd", stripe: "#facc15" }
        ],
        pantograph: true,
        x: 25,
        y: 0.06,
        z: -1.9,
        cruise: { axis: "x", min: 10, max: 39, speed: 2.3, phase: 0.45 }
      });

      buildCozyShopfront(g, 23.0, 0.0, -5.2, { title: "HARBOUR CAFÉ", wall: "#fff1e6", roof: "#0284c7", awningA: "#38bdf8", icon: "coffee" });
      buildCozyShopfront(g, 28.4, 0.0, -5.2, { title: "GELATO", wall: "#fce7f3", roof: "#db2777", awningA: "#f472b6", icon: "star" });
      addMountedSign(g, { title: "HARBOUR MARKET", sub: "FLOWERS • VINYL • CAFÉ", icon: "flower", style: "cozy" }, 15.2, 1.55, -0.75, 4.0, 1.05, "+z");
      addMountedSign(g, { title: "BOOKS & CAFÉ", sub: "WATERFRONT PLAZA", icon: "book", style: "cozy" }, 34.2, 1.55, -0.75, 3.8, 1.05, "+z");

      // Coastal chibi olive/deciduous trees, flowering bushes & planters
      buildChibiTree(g, 6.5, 0, 5.2, "olive", 0.95);
      buildChibiTree(g, 19.5, 0, 4.5, "deciduous", 0.9);
      buildChibiTree(g, 6.5, 0, 24.5, "olive", 0.95);
      buildChibiFloweringBush(g, 10.5, 0, 4.2, 0.62, "#6ca85e", "#fde047");
      buildChibiFloweringBush(g, 21.5, 0, 24.5, 0.6, "#6ca85e", "#fda4af");
      buildChibiPottedPlant(g, 14.2, 0, 8.2, "daisies", "#b7dfd1", 1.0);
      buildChibiPottedPlant(g, 37.2, 0, 16.5, "coral", "#f4d9c6", 1.0);
      break;
    }

    case "tokyo-shibuya-sky": {
      // Real ground level far below the Shibuya rooftop skyscraper (y = -11.45)
      const GY = -11.45;
      placeScaled(g, 7.5, GY, -22.0, 1.48, buildTokyoPagoda);
      placeScaled(g, 33.0, GY, -22.4, 1.48, buildTokyoTower);

      // Realistic ground-supported elevated Shibuya Skytrain viaduct ONLY (ZERO streets, ZERO cars/buses, ZERO ground street stalls!)
      const VY = -7.3;
      buildViaduct(g, -26, 58, VY, -14.8, "#cbd5e1", false, GY, "#22d3ee");
      buildChibiTrain(g, {
        cars: [
          { body: "#60a5fa", stripe: "#ffffff" },
          { body: "#f472b6", stripe: "#ffffff" },
          { body: "#60a5fa", stripe: "#ffffff" }
        ],
        pantograph: true,
        x: 16,
        y: VY + 0.06,
        z: -14.8,
        cruise: { axis: "x", min: -16, max: 46, speed: 3.1, phase: 0.56 }
      });

      // Cohesive Tokyo Sky Terrace neon tubes & rooftop-appropriate lounge/vinyl signage (NO ground-level ramen stalls!)
      addNeonTube(g, 10.5, 0.92, -0.78, 14.5, "#f43f5e", "x", 0.085);
      addNeonTube(g, 39.5, 0.92, -0.78, 14.5, "#22d3ee", "x", 0.085);
      addNeonTube(g, -0.78, 0.92, 16.0, 24.0, "#a855f7", "z", 0.085);
      addNeonBouncePool(g, 10.5, 0.03, 0.45, 14.0, 2.2, "#f43f5e", 0.22);
      addNeonBouncePool(g, 39.5, 0.03, 0.45, 14.0, 2.2, "#22d3ee", 0.22);

      addMountedSign(g, { title: "渋谷スカイ", sub: "SHIBUYA SKY LOUNGE", border: "#f43f5e", glow: "#f43f5e", icon: "star", style: "neon" }, 11.4, 2.85, -0.68, 4.1, 1.15, "+z");
      addMountedSign(g, { title: "東京レコード", sub: "TOKYO VINYL BAR", border: "#22d3ee", glow: "#22d3ee", icon: "vinyl", style: "neon" }, 34.8, 2.85, -0.68, 4.1, 1.15, "+z");
      addNeonIconSign(g, "cocktail", "#fbbf24", 8.8, 2.35, -0.82, 1.55, "+z");
      addNeonIconSign(g, "music", "#f472b6", 40.6, 2.35, -0.82, 1.55, "+z");
      addBladeSign(g, "渋谷空", 17.6, 3.25, -0.92, "+z", "#140c24", "#fde047", "#f43f5e", true);
      addBladeSign(g, "VINYL", 31.8, 3.25, -0.92, "+z", "#140c24", "#67e8f9", "#22d3ee", true);

      // Japanese maple & sakura chibi trees, bonsai planters & potted greenery
      buildChibiTree(g, 8.2, 0, 4.2, "sakura", 0.95);
      buildChibiTree(g, 44.5, 0, 5.2, "maple", 0.95);
      buildChibiTree(g, 8.5, 0, 24.5, "maple", 0.9);
      buildChibiTree(g, 44.0, 0, 24.5, "sakura", 0.9);
      buildChibiFloweringBush(g, 11.2, 0, 4.2, 0.56, "#6ca85e", "#f9a8d4");
      buildChibiFloweringBush(g, 42.5, 0, 4.5, 0.56, "#6ca85e", "#fda4af");
      buildChibiPottedPlant(g, 14.5, 0, 12.0, "monstera", "#f5e6d3", 1.0);
      buildChibiPottedPlant(g, 33.5, 0, 12.0, "fig", "#d9b99b", 1.0);
      break;
    }

    case "rio-carnival": {
      buildChristRedeemer(g, 16.5, 0.0, -5.2);
      const sugar = cCone(g, 3.6, 6.2, 10, "#4d8b55", 35.8, 3.0, -5.6, true);
      sugar.scale.set(1.1, 1, 0.85);
      fluffyCloud(g, 32.5, 6.4, -5.0, 0.8);

      // Clean Santa Teresa yellow chibi tram on dedicated rail tracks (ZERO cars, ZERO buses, ZERO asphalt street!)
      buildTramTrack(g, 4, 46, 0.0, -2.0, 1.9);
      buildChibiTrain(g, {
        cars: [{ body: "#facc15", stripe: "#ffffff" }, { body: "#facc15", stripe: "#10b981" }],
        pantograph: true,
        x: 25,
        y: 0.06,
        z: -2.0,
        cruise: { axis: "x", min: 10, max: 39, speed: 2.3, phase: 0.48 }
      });

      buildCozyShopfront(g, 22.8, 0.0, -5.2, { title: "CAFÉ RIO", wall: "#fef08a", roof: "#047857", awningA: "#10b981", icon: "coffee" });
      addMountedSign(g, { title: "SAMBA VINYL", sub: "CARNAVAL PLAZA", icon: "vinyl", style: "cozy" }, 15.0, 1.55, -0.75, 3.6, 1.0, "+z");
      addMountedSign(g, { title: "AÇAÍ & MARKET", sub: "BOTAFOGO", icon: "flower", style: "cozy" }, 34.4, 1.55, -0.75, 3.8, 1.0, "+z");

      // Tropical Rio chibi palms, vibrant flowering bushes & blooming planters
      buildChibiTree(g, 6.5, 0, 5.2, "palm", 1.0);
      buildChibiTree(g, 22.5, 0, 4.5, "palm", 0.95);
      buildChibiTree(g, 44.0, 0, 14.5, "palm", 1.0);
      buildChibiFloweringBush(g, 9.2, 0, 5.0, 0.65, "#5c9e4e", "#fde047");
      buildChibiFloweringBush(g, 20.5, 0, 26.5, 0.65, "#5c9e4e", "#fb7185");
      buildChibiPottedPlant(g, 15.0, 0, 14.5, "coral", "#e8a87c", 1.0);
      buildChibiPottedPlant(g, 24.5, 0, 19.5, "tulips", "#f5e6d3", 1.0);
      break;
    }

    case "seoul-hongdae-night": {
      buildGyeongbokgungGate(g, 15.8, 0.0, -5.4);
      buildNSeoulTower(g, 36.2, 0.0, -5.8);

      // Clean Seoul Hongdae light-rail tram on dedicated rail tracks (ZERO cars, ZERO buses, ZERO asphalt street!)
      buildTramTrack(g, 3, 47, 0.0, -2.1, 1.9);
      buildChibiTrain(g, {
        cars: [{ body: "#c084fc", stripe: "#22d3ee" }, { body: "#e879f9", stripe: "#ffffff" }],
        pantograph: true,
        x: 25,
        y: 0.06,
        z: -2.1,
        cruise: { axis: "x", min: 9, max: 40, speed: 2.7, phase: 0.44 }
      });

      buildCozyShopfront(g, 22.8, 0.0, -5.4, { title: "홍대 사운드", sub: "NIGHT LOUNGE", wall: "#2e1065", roof: "#e879f9", awningA: "#22d3ee", signStyle: "neon", icon: "vinyl" });
      buildCozyShopfront(g, 28.6, 0.0, -5.4, { title: "SEOUL VINYL", sub: "K-BEATS & CAFÉ", wall: "#1e1b4b", roof: "#38bdf8", awningA: "#f43f5e", signStyle: "neon", icon: "coffee" });

      addNeonTube(g, 10.5, 0.85, -0.7, 14.0, "#e879f9", "x", 0.08);
      addNeonTube(g, 39.5, 0.85, -0.7, 14.0, "#22d3ee", "x", 0.08);
      addNeonTube(g, -0.7, 0.85, 16.0, 22.0, "#f43f5e", "z", 0.08);
      addNeonBouncePool(g, 10.5, 0.03, 0.35, 13.5, 1.9, "#e879f9", 0.2);
      addNeonBouncePool(g, 39.5, 0.03, 0.35, 13.5, 1.9, "#22d3ee", 0.2);

      addMountedSign(g, { title: "홍대 사운드", sub: "HONGDAE K-CAFÉ", border: "#e879f9", glow: "#e879f9", icon: "coffee", style: "neon" }, 13.8, 2.25, -0.75, 4.0, 1.15, "+z");
      addMountedSign(g, { title: "SEOUL BEATS", sub: "HONGDAE NIGHTS", border: "#22d3ee", glow: "#22d3ee", icon: "vinyl", style: "neon" }, 35.6, 2.25, -0.75, 4.0, 1.15, "+z");
      addMountedSign(g, { title: "VINYL & LOUNGE", sub: "SEOUL SOUND", border: "#f472b6", glow: "#f472b6", icon: "vinyl", style: "neon" }, -0.75, 2.25, 22.0, 4.0, 1.15, "+x");
      addNeonIconSign(g, "music", "#22d3ee", 9.0, 2.25, -0.75, 1.55, "+z");
      addBladeSign(g, "홍대음", 22.8, 3.1, -0.82, "+z", "#140c24", "#fde047", "#e879f9", true);
      addBladeSign(g, "VINYL", 31.8, 3.1, -0.82, "+z", "#140c24", "#67e8f9", "#22d3ee", true);

      // Chibi sakura & deciduous trees, flowering bushes & potted plants (clear of west stage x:7..18, y:7..11!)
      buildChibiTree(g, 24.5, 0, 3.5, "sakura", 0.95);
      buildChibiTree(g, 43.5, 0, 6.5, "deciduous", 0.92);
      buildChibiTree(g, 43.5, 0, 23.5, "sakura", 0.92);
      buildChibiFloweringBush(g, 26.8, 0, 3.5, 0.58, "#6ca85e", "#f9a8d4");
      buildChibiFloweringBush(g, 42.5, 0, 14.5, 0.56, "#6ca85e", "#fda4af");
      buildChibiPottedPlant(g, 23.5, 0, 15.0, "monstera", "#f5e6d3", 1.0);
      buildChibiPottedPlant(g, 33.5, 0, 22.5, "tulips", "#e8a87c", 1.0);
      break;
    }

    case "mexico-city-roma-plaza": {
      // Real ground level far below the CDMX Roma rooftop (y = -11.45)
      const GY = -11.45;
      placeScaled(g, 8.5, GY, -22.0, 1.42, buildAztecPyramid);
      placeScaled(g, 33.5, GY, -22.0, 1.42, buildAngelOfIndependence);

      // Clean CDMX light-rail tram on dedicated rail tracks far below (ZERO cars, ZERO asphalt street, ZERO street taquería!)
      buildTramTrack(g, -26, 58, GY, -16.4, 2.2);
      buildChibiTrain(g, {
        cars: [{ body: "#38bdf8", stripe: "#f59e0b" }, { body: "#fb923c", stripe: "#fff7e6" }],
        pantograph: true,
        x: 16,
        y: GY + 0.08,
        z: -16.4,
        cruise: { axis: "x", min: -18, max: 48, speed: 2.4, phase: 0.45 }
      });

      // Cohesive Roma Norte Rooftop neon & blade signage (clear of NE stage x:29..40!)
      addNeonTube(g, 13.5, 0.9, -0.78, 16.0, "#f59e0b", "x", 0.07);
      addNeonTube(g, -0.78, 0.9, 16.0, 18.0, "#14b8a6", "z", 0.07);
      addBladeSign(g, "CAFÉ", 17.8, 3.05, -0.9, "+z", "#fff7e6", "#3a2318", INK, false);
      addBladeSign(g, "MEZCAL", 25.2, 3.05, -0.9, "+z", "#140c24", "#fde047", "#f59e0b", true);

      // Lush terracotta rooftop planters: palms, aloe/succulents, monstera, flowering bushes & coral blossoms
      buildChibiTree(g, 7.5, 0, 5.2, "palm", 0.95);
      buildChibiTree(g, 24.5, 0, 3.2, "olive", 0.9);
      buildChibiTree(g, 44.5, 0, 22.5, "palm", 0.95);
      buildChibiFloweringBush(g, 12.5, 0, 5.2, 0.62, "#6ca85e", "#fb923c");
      buildChibiFloweringBush(g, 21.5, 0, 21.5, 0.6, "#6ca85e", "#fb7185");
      buildChibiPottedPlant(g, 11.2, 0, 14.5, "aloe", "#d69f7e", 1.05);
      buildChibiPottedPlant(g, 22.5, 0, 14.5, "coral", "#e8a87c", 1.05);
      buildChibiPottedPlant(g, 16.5, 0, 25.5, "monstera", "#f5e6d3", 1.0);
      break;
    }

    case "bangkok-nightlife": {
      buildGoldenTempleSpire(g, 16.5, 0.0, -5.4);
      buildGoldenTempleSpire(g, 35.5, 0.0, -5.4);

      // Elevated BTS Skytrain on concrete viaduct ONLY (ZERO street, ZERO tuk-tuks!)
      buildViaduct(g, 3, 47, 2.55, -3.4, "#e2e8f0", false, 0, "#ec4899");
      buildChibiTrain(g, {
        cars: [
          { body: "#f8fafc", stripe: "#0284c7" },
          { body: "#f8fafc", stripe: "#f59e0b" },
          { body: "#f8fafc", stripe: "#0284c7" }
        ],
        x: 25,
        y: 2.6,
        z: -3.4,
        cruise: { axis: "x", min: 10, max: 39, speed: 3.1, phase: 0.42 }
      });

      buildCozyShopfront(g, 22.8, 0.0, -5.6, { title: "NIGHT MARKET", sub: "BANGKOK SKY", wall: "#311b47", roof: "#f59e0b", awningA: "#ec4899", signStyle: "neon", icon: "star" });
      buildCozyShopfront(g, 28.4, 0.0, -5.6, { title: "MANGO BAR", wall: "#fef3c7", roof: "#d97706", awningA: "#f59e0b", signStyle: "neon", icon: "coffee" });

      addNeonTube(g, 10.5, 0.85, -0.7, 13.5, "#fbbf24", "x", 0.075);
      addNeonTube(g, 39.5, 0.85, -0.7, 13.5, "#ec4899", "x", 0.075);
      addNeonBouncePool(g, 10.5, 0.03, 0.35, 13.0, 1.8, "#fbbf24", 0.18);
      addNeonBouncePool(g, 39.5, 0.03, 0.35, 13.0, 1.8, "#ec4899", 0.18);
      addNeonIconSign(g, "music", "#fbbf24", 13.0, 2.25, -0.82, 1.5, "+z");
      addNeonIconSign(g, "cocktail", "#22d3ee", 36.6, 2.25, -0.82, 1.5, "+z");
      addBladeSign(g, "MARKET", 15.8, 3.0, -0.9, "+z", "#140c24", "#fde047", "#f59e0b", true);
      addBladeSign(g, "SKYBAR", 33.8, 3.0, -0.9, "+z", "#140c24", "#f472b6", "#ec4899", true);

      // Tropical Bangkok palms, flowering bushes & potted plants
      buildChibiTree(g, 6.5, 0, 5.5, "palm", 0.98);
      buildChibiTree(g, 43.5, 0, 5.5, "palm", 0.98);
      buildChibiFloweringBush(g, 12.5, 0, 4.5, 0.62, "#5c9e4e", "#fb7185");
      buildChibiFloweringBush(g, 38.5, 0, 4.5, 0.62, "#5c9e4e", "#fde047");
      buildChibiPottedPlant(g, 14.5, 0, 14.5, "monstera", "#e8a87c", 1.0);
      buildChibiPottedPlant(g, 34.5, 0, 21.5, "coral", "#f5e6d3", 1.0);
      break;
    }

    case "berlin-underground": {
      // Sunken platform-level yellow Berlin U-Bahn train ONLY gliding behind the concrete bunker columns!
      // ZERO upper car street, ZERO city bus, ZERO cars!
      buildChibiTrain(g, {
        cars: [
          { body: "#facc15", stripe: "#1f2937" },
          { body: "#facc15", stripe: "#1f2937" },
          { body: "#facc15", stripe: "#1f2937" }
        ],
        x: 16.0,
        y: -0.34,
        z: -2.1,
        cruise: { axis: "x", min: 8, max: 40, speed: 3.1, phase: 0.42 }
      });

      // Upper Berlin skyline landmarks cleanly behind the station roof (no car street!)
      const SY = 4.14;
      buildBrandenburgGate(g, 15.5, SY, -5.8);
      buildFernsehturm(g, 35.8, SY, -6.0);
      buildChibiTree(g, 25.0, SY, -4.8, "deciduous", 0.92);
      buildChibiFloweringBush(g, 27.8, SY, -4.6, 0.64, "#5c9e4e", "#fde047");

      // Vibrant Berlin techno neon lights & station signage
      addNeonTube(g, 10.5, 3.82, -0.4, 15.0, "#22d3ee", "x", 0.075);
      addNeonTube(g, 39.5, 3.82, -0.4, 15.0, "#a855f7", "x", 0.075);
      addNeonTube(g, -0.4, 3.65, 16.0, 22.0, "#f43f5e", "z", 0.075);
      addMountedSign(g, { title: "BERLIN KAFFEE", sub: "UNDERGROUND BAR", icon: "coffee", style: "cozy" }, 14.2, 2.7, -0.18, 3.6, 1.05, "+z");
      addMountedSign(g, { title: "VINYL CLUB", sub: "BERLIN SOUNDS", border: "#22d3ee", glow: "#22d3ee", icon: "vinyl", style: "neon" }, 35.2, 2.7, -0.18, 3.8, 1.08, "+z");
      addMountedSign(g, { title: "SYNTH LAB", sub: "U-BAHN PASSAGE", border: "#a855f7", glow: "#a855f7", icon: "star", style: "neon" }, -0.32, 2.55, 11.5, 3.8, 1.08, "+x");
      addNeonIconSign(g, "vinyl", "#22d3ee", 9.0, 2.65, -0.18, 1.45, "+z");
      addBladeSign(g, "CLUB", 23.0, 2.4, -0.12, "+z", "#140c24", "#38bdf8", "#f43f5e", true);

      // Potted indoor greenery softening the concrete techno lounge (clear of east stage x:31..42, y:5..9!)
      buildChibiPottedPlant(g, 7.5, 0, 5.5, "monstera", "#d9b99b", 1.05);
      buildChibiPottedPlant(g, 27.5, 0, 5.5, "fig", "#f5e6d3", 1.05);
      buildChibiPottedPlant(g, 7.5, 0, 22.5, "aloe", "#b7dfd1", 1.0);
      buildChibiPottedPlant(g, 26.5, 0, 23.5, "daisies", "#f4d9c6", 1.0);
      break;
    }

    case "las-vegas-strip": {
      buildVegasWelcomeMarquee(g, 16.5, 0.0, -4.0);
      buildArtDecoSpire(g, 35.8, 0.0, -5.2);

      // Elevated Las Vegas Strip Monorail ONLY (ZERO street, ZERO convertible, ZERO city bus!)
      buildViaduct(g, 3, 47, 2.9, -3.2, "#e2e8f0", false, 0, "#facc15");
      buildChibiTrain(g, {
        cars: [
          { body: "#f8fafc", stripe: "#ec4899" },
          { body: "#f8fafc", stripe: "#facc15" },
          { body: "#f8fafc", stripe: "#38bdf8" }
        ],
        x: 25,
        y: 2.95,
        z: -3.2,
        cruise: { axis: "x", min: 10, max: 39, speed: 3.4, phase: 0.45 }
      });

      buildCozyShopfront(g, 25.5, 0.0, -5.6, { title: "ARCADE", sub: "STRIP LOUNGE", wall: "#2e1065", roof: "#ec4899", awningA: "#22d3ee", signStyle: "neon", icon: "star" });
      addNeonTube(g, 10.5, 0.85, -0.7, 14.0, "#facc15", "x", 0.08);
      addNeonTube(g, 39.5, 0.85, -0.7, 14.0, "#ec4899", "x", 0.08);
      addNeonBouncePool(g, 10.5, 0.03, 0.35, 13.5, 1.8, "#facc15", 0.2);
      addNeonBouncePool(g, 39.5, 0.03, 0.35, 13.5, 1.8, "#ec4899", 0.2);
      addNeonIconSign(g, "star", "#facc15", 13.2, 2.25, -0.82, 1.55, "+z");
      addNeonIconSign(g, "cocktail", "#ec4899", 36.4, 2.25, -0.82, 1.55, "+z");
      addBladeSign(g, "LOUNGE", 17.8, 3.1, -0.9, "+z", "#140c24", "#fde047", "#ec4899", true);
      addBladeSign(g, "SHOWS", 31.8, 3.1, -0.9, "+z", "#140c24", "#67e8f9", "#facc15", true);

      // Desert-oasis palms, flowering bushes & potted plants framing the VIP horseshoe
      buildChibiTree(g, 8.5, 0, 4.5, "palm", 1.0);
      buildChibiTree(g, 41.5, 0, 4.5, "palm", 1.0);
      buildChibiFloweringBush(g, 13.5, 0, 4.2, 0.62, "#6ca85e", "#f472b6");
      buildChibiFloweringBush(g, 36.5, 0, 4.2, 0.62, "#6ca85e", "#fde047");
      buildChibiPottedPlant(g, 18.5, 0, 26.5, "aloe", "#e8a87c", 1.05);
      buildChibiPottedPlant(g, 30.5, 0, 26.5, "coral", "#f5e6d3", 1.05);
      break;
    }

    case "ibiza-superclub": {
      buildIbizaDaltVila(g, 15.8, 0.0, -5.8);
      buildCozyShopfront(g, 22.8, 0.0, -4.6, { title: "PLAYA CAFÉ", wall: "#fffaf0", roof: "#0ea5e9", awningA: "#38bdf8", icon: "coffee" });
      buildCozyShopfront(g, 28.4, 0.0, -4.6, { title: "GELATO", wall: "#fff7ed", roof: "#f59e0b", awningA: "#fb923c", icon: "star" });
      // ZERO street, ZERO van, ZERO shuttle!
      addMountedSign(g, { title: "SURF & VINYL", sub: "IBIZA BOARDWALK", icon: "vinyl", style: "cozy" }, 34.5, 1.5, -0.75, 3.6, 1.0, "+z");

      // Mediterranean chibi palms, flowering bushes & terracotta planters
      buildChibiTree(g, 36.5, 0, 4.5, "palm", 1.0);
      buildChibiTree(g, 43.5, 0, 18.5, "olive", 0.95);
      buildChibiFloweringBush(g, 32.5, 0, 3.5, 0.64, "#6ca85e", "#fb7185");
      buildChibiFloweringBush(g, 42.5, 0, 9.5, 0.6, "#6ca85e", "#fde047");
      buildChibiPottedPlant(g, 30.5, 0, 11.5, "coral", "#e8a87c", 1.05);
      buildChibiPottedPlant(g, 36.5, 0, 23.5, "aloe", "#f5e6d3", 1.0);
      break;
    }

    case "miami-wynwood": {
      buildMiamiArtDecoHotel(g, 16.0, 0.0, -4.8, "#fbcfe8", "#22d3ee", "CORAL HOTEL");
      buildMiamiArtDecoHotel(g, 35.4, 0.0, -4.8, "#a5f3fc", "#f472b6", "PALM DECO");
      buildCozyShopfront(g, 25.5, 0.0, -4.8, { title: "OCEAN CAFÉ", wall: "#fef3c7", roof: "#f472b6", awningA: "#22d3ee", signStyle: "neon", icon: "coffee" });
      // ZERO street, ZERO convertible, ZERO van!
      addNeonTube(g, 10.5, 0.85, -0.72, 12.0, "#f472b6", "x", 0.07);
      addNeonTube(g, 39.5, 0.85, -0.72, 12.0, "#22d3ee", "x", 0.07);
      addMountedSign(g, { title: "GELATO & VINYL", sub: "OCEAN COURTYARD", border: "#f472b6", glow: "#f472b6", icon: "vinyl", style: "neon" }, 15.2, 1.55, -0.75, 3.8, 1.0, "+z");

      // Pastel Miami courtyard chibi palms, blooming bushes & potted flowers
      buildChibiTree(g, 23.5, 0, 4.5, "palm", 1.0);
      buildChibiTree(g, 42.5, 0, 6.5, "palm", 1.0);
      buildChibiFloweringBush(g, 19.5, 0, 4.5, 0.64, "#6ca85e", "#f472b6");
      buildChibiFloweringBush(g, 42.0, 0, 17.5, 0.62, "#6ca85e", "#fde047");
      buildChibiPottedPlant(g, 25.5, 0, 12.5, "tulips", "#b7dfd1", 1.05);
      buildChibiPottedPlant(g, 36.5, 0, 23.5, "coral", "#f4d9c6", 1.05);
      break;
    }

    case "iceland-aurora-lagoon": {
      buildHallgrimskirkja(g, 16.5, 0.0, -4.8);
      buildNordicHouseRow(g, 34.5, 0.0, -4.8);
      // ZERO street, ZERO bus, ZERO cars!

      addNeonTube(g, 10.5, 0.85, -0.72, 13.0, "#34d399", "x", 0.07);
      addNeonTube(g, 39.5, 0.85, -0.72, 13.0, "#a855f7", "x", 0.07);
      addNeonBouncePool(g, 10.5, 0.03, 0.35, 12.5, 1.6, "#34d399", 0.18);
      addMountedSign(g, { title: "AURORA LOUNGE", sub: "REYKJAVÍK HARBOR", border: "#34d399", glow: "#34d399", icon: "coffee", style: "neon" }, 26.5, 1.65, -0.75, 4.0, 1.05, "+z");
      addMountedSign(g, { title: "NORDIC VINYL", sub: "BOOKS • LOUNGE", border: "#a855f7", glow: "#a855f7", icon: "vinyl", style: "neon" }, 37.5, 1.65, -0.75, 4.0, 1.05, "+z");

      // Nordic olive/evergreen chibi trees, mossy bushes & cozy potted plants around the basalt lagoon
      buildChibiTree(g, 7.5, 0, 5.5, "olive", 0.92);
      buildChibiTree(g, 42.5, 0, 6.5, "olive", 0.95);
      buildChibiFloweringBush(g, 25.5, 0, 5.2, 0.62, "#638754", "#fffdf5");
      buildChibiFloweringBush(g, 41.5, 0, 13.5, 0.58, "#638754", "#c084fc");
      buildChibiPottedPlant(g, 22.5, 0, 16.5, "daisies", "#f5e6d3", 1.0);
      buildChibiPottedPlant(g, 37.5, 0, 22.5, "monstera", "#b7dfd1", 1.0);
      break;
    }
  }

  return g;
}
