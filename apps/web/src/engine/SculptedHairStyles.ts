import * as THREE from "three";

/**
 * Sculpted 64-bit hair styles (low-segment, flat-shaded locks) for the new men's and women's rosters,
 * plus the shared half-shaven / mohawk / buzz / bald styles.
 * Head space: origin at head centre, +z = face front, head radius ~0.244.
 */
export interface SculptedHairMats {
  hair: THREE.Material;
  hi: THREE.Material;
  lo: THREE.Material;
  tie: THREE.Material;
  skin: THREE.Material;
  buzz: THREE.Material;
}

export const NEW_SCULPTED_HAIR_STYLES = new Set<string>([
  // Men
  "side-swept", "wavy-curtains", "messy-fringe", "textured-crop", "layered-mop", "medium-flow",
  "slick-undercut", "french-crop", "braids", "dreads",
  // Women
  "space-buns", "twin-pigtails", "top-bun", "twin-braids", "big-curls", "blunt-bob", "high-ponytail",
  "wavy-layers", "choppy-pixie",
  // Shared
  "afro", "half-shaven", "mohawk", "buzz", "bald"
]);

export function buildSculptedHairStyle(
  group: THREE.Group,
  style: string,
  headR: number,
  hasHat: boolean,
  m: SculptedHairMats
) {
  const R = headR;
  const add = (mesh: THREE.Mesh) => { group.add(mesh); return mesh; };

  /** Sculpted lock: tapered cone with a rounded root, flattened slightly for a chiseled look. */
  const lock = (
    r: number, len: number, x: number, y: number, z: number,
    rx: number, rz: number, mat: THREE.Material = m.hair, ry = 0, flat = 0.72
  ) => {
    const g = new THREE.Group();
    // Capsule lock: long axis is Y. rx = 0 -> vertical (hanging); rx = -PI/2 -> lying forward (+z) over the forehead;
    // rx = +PI/2 -> lying backward. rz tilts sideways.
    const cap = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 0.6), 4, 10), mat);
    cap.userData.noOutline = true;
    g.add(cap);
    g.scale.z = flat;
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    return add(g as unknown as THREE.Mesh);
  };

  /** Rounded chunk (cluster / bun / curl). */
  const blob = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: THREE.Material = m.hair, seg = 6) => {
    const smoothSeg = Math.max(10, seg + 4);
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, smoothSeg, Math.max(8, smoothSeg - 2)), mat);
    s.scale.set(sx, sy, sz);
    s.position.set(x, y, z);
    return add(s);
  };

  /** Scalp cap covering crown + back of head down to the nape. */
  const scalp = (mat: THREE.Material = m.hair, inflate = 1.0, nape = 1.0) => {
    const f = hasHat ? 0.9 : 1.0;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.125 * inflate * f, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      mat
    );
    cap.scale.set(1.05, hasHat ? 0.86 : 1.0, 1.03);
    cap.position.set(0, hasHat ? 0.032 : 0.036, -0.004);
    // Tilt the cap back so the front hairline sits above the brows (never covering the eyes)
    cap.rotation.x = 0.06;
    add(cap);
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.085 * inflate * f, 20, 14, Math.PI * 0.85, Math.PI * 1.30, Math.PI * 0.28, Math.PI * (0.30 + 0.36 * nape)),
      mat
    );
    back.scale.set(1.05, 1.0, 1.03);
    back.position.set(0, 0.012, -0.014);
    add(back);
    return cap;
  };

  /** Back-of-head layered strands (full back coverage detail). */
  const backStrands = (len = 0.1, mat1: THREE.Material = m.hair, drop = 0) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.66 + (0.68 * i) / (n - 1));
      const f = hasHat ? 0.9 : 1.02;
      const sx = Math.sin(a) * R * f;
      const sz = Math.cos(a) * R * f - 0.012;
      const mm = i % 3 === 1 ? m.hi : i % 3 === 2 ? m.lo : mat1;
      lock(0.017, len, sx, -0.02 - drop - Math.abs(Math.cos(a)) * 0.0, sz, -0.12, -Math.sin(a) * 0.18, mm);
    }
  };

  /** Side hair hugging the temples/ears. */
  const sides = (len = 0.07, r = 0.016, y = 0.02) => {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        lock(r, len, s * R * (hasHat ? 0.9 : 1.0), y - i * 0.006, 0.07 - i * 0.065, 0.05, s * 0.08, i === 1 ? m.lo : m.hair);
      }
    }
  };

  /** Segmented braid along a list of points; alternating offset beads read as plaited segments. */
  const braid = (pts: THREE.Vector3[], r0: number, r1: number, tie = true) => {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1);
      const r = r0 + (r1 - r0) * t;
      const p = pts[i];
      const side = i % 2 === 0 ? 1 : -1;
      const seg = blob(r, p.x + side * r * 0.22, p.y, p.z, 1.15, 0.72, 0.95, i % 3 === 1 ? m.hi : i % 3 === 2 ? m.lo : m.hair, 5);
      seg.rotation.z = side * 0.55;
      const seg2 = blob(r * 0.92, p.x - side * r * 0.22, p.y - r * 0.25, p.z + r * 0.05, 1.1, 0.7, 0.95, i % 2 ? m.hi : m.hair, 5);
      seg2.rotation.z = -side * 0.55;
    }
    if (tie) {
      const e = pts[n - 1];
      const band = new THREE.Mesh(new THREE.TorusGeometry(r1 * 0.95, r1 * 0.28, 4, 8), m.tie);
      band.rotation.x = Math.PI / 2;
      band.position.set(e.x, e.y - r1 * 1.1, e.z);
      add(band);
      lock(r1 * 0.8, r1 * 1.6, e.x, e.y - r1 * 2.4, e.z, Math.PI, 0, m.hair);
    }
  };

  const line = (a: [number, number, number], b: [number, number, number], n: number, bend: [number, number, number] = [0, 0, 0]) => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const k = Math.sin(t * Math.PI);
      out.push(new THREE.Vector3(
        a[0] + (b[0] - a[0]) * t + bend[0] * k,
        a[1] + (b[1] - a[1]) * t + bend[1] * k,
        a[2] + (b[2] - a[2]) * t + bend[2] * k
      ));
    }
    return out;
  };

  const crownY = hasHat ? R * 0.76 : R * 0.96;
  const front = R * 1.04;

  /** Tapered anime-chibi bang lock: wide at forehead root, crisp tapered point at tip (cohesive cel-shaded look). */
  const bangTuft = (rTop: number, len: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, matMain: THREE.Material = m.hair) => {
    const geo = new THREE.CylinderGeometry(rTop, rTop * 0.14, len, 10);
    const mesh = new THREE.Mesh(geo, matMain);
    mesh.scale.set(1.0, 1.0, 0.45);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.userData.noOutline = true;
    return add(mesh);
  };

  /** Cohesive anime-chibi front bangs sitting cleanly over the upper forehead (zero zebra stripes, crisp pointed tips!). */
  const chibiBangs = (kind: "straight" | "swept" | "parted" | "spiky", matMain: THREE.Material = m.hair) => {
    if (hasHat) return;
    // Smooth continuous upper-forehead brow band bridging scalp cap seamlessly into the tapered bangs
    const browBand = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.132, 24, 12, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.22, Math.PI * 0.26),
      matMain
    );
    browBand.scale.set(1.05, 1.0, 1.02);
    browBand.position.set(0, 0.025, 0.004);
    browBand.userData.noOutline = true;
    add(browBand);

    if (kind === "straight") {
      // Smooth anime-chibi blunt bangs with soft tapered separation notches (like the blonde pedestal girl!)
      for (let i = -3; i <= 3; i++) {
        const ang = (i / 3.3) * 0.86;
        const x = Math.sin(ang) * R * 1.07;
        const z = Math.cos(ang) * R * 1.07;
        bangTuft(0.052, 0.155, x, R * 0.24, z, -0.14, ang * 0.8, -i * 0.03, matMain);
      }
    } else if (kind === "swept") {
      for (let i = -3; i <= 3; i++) {
        const ang = (i / 3.3) * 0.88;
        const x = Math.sin(ang) * R * 1.07;
        const z = Math.cos(ang) * R * 1.07;
        bangTuft(0.054, 0.165, x, R * 0.26 - i * 0.008, z, -0.12, ang * 0.8, -0.28 - i * 0.03, matMain);
      }
    } else if (kind === "parted") {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const ang = s * (0.24 + i * 0.28);
          const x = Math.sin(ang) * R * 1.07;
          const z = Math.cos(ang) * R * 1.07;
          bangTuft(0.054, 0.165, x, R * 0.25 - i * 0.018, z, -0.12, ang * 0.8, s * (0.26 + i * 0.10), matMain);
        }
      }
    } else {
      // Crisp spiky layered chibi bangs (like the indigo pedestal boy!)
      const angs = [-0.82, -0.52, -0.20, 0.14, 0.48, 0.80];
      const tilts = [0.30, 0.16, 0.04, -0.08, -0.18, -0.32];
      angs.forEach((ang, i) => {
        const x = Math.sin(ang) * R * 1.08;
        const z = Math.cos(ang) * R * 1.08;
        bangTuft(0.052, 0.165 + (i % 2) * 0.025, x, R * 0.24 - Math.abs(ang) * 0.015, z, -0.16, ang * 0.8, tilts[i], matMain);
      });
    }
    // Smooth tapered cheek-framing side locks hugging the temples
    for (const s of [-1, 1]) {
      bangTuft(0.048, 0.22, s * R * 1.06, -0.01, R * 0.34, 0.04, s * 1.15, s * 0.12, matMain);
    }
  };

  switch (style) {
    // ======================= MEN =======================
    case "side-swept": {
      scalp();
      chibiBangs("swept");
      backStrands(0.075);
      sides(0.06, 0.014, 0.03);
      if (!hasHat) {
        // Short tapered top with crisp diagonal side-swept parted bangs across forehead
        blob(R * 0.98, 0.012, R * 0.42, -0.01, 0.98, 0.62, 1.02, m.hair, 10);
        for (let i = 0; i < 6; i++) {
          const x = -0.15 + i * 0.058;
          lock(0.03, 0.2 - i * 0.008, x, crownY * 0.78 - i * 0.004, front * 0.62 - Math.abs(x) * 0.25, 1.05, -0.95, i % 2 ? m.hi : m.hair, 0.2);
        }
        // Crisp part line
        lock(0.005, 0.2, -0.1, crownY * 0.98, 0.02, Math.PI / 2 + 0.3, 0, m.lo, 0.5, 1);
        // Swept tips reaching the far temple
        lock(0.024, 0.12, 0.15, R * 0.55, front * 0.66, 0.6, -1.25, m.hi);
      }
      break;
    }
    case "wavy-curtains": {
      scalp(m.hair, 1.02);
      chibiBangs("parted");
      backStrands(0.11);
      sides(0.1, 0.02, 0.0);
      if (!hasHat) {
        blob(R * 1.02, 0, R * 0.5, -0.02, 1.02, 0.66, 1.04, m.hair, 10);
        // Voluminous wavy curtains sweeping out on both sides from a center part
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            lock(0.034, 0.19 - i * 0.015, s * (0.045 + i * 0.055), crownY * 0.82 - i * 0.03, front * 0.6 - i * 0.035,
              0.75, s * (0.55 + i * 0.25), i === 1 ? m.hi : m.hair, s * 0.3);
          }
          // Outer curtain falling beside the temple and flicking out
          lock(0.03, 0.16, s * 0.2, R * 0.42, front * 0.36, 0.25, s * 0.55, s < 0 ? m.lo : m.hair);
          lock(0.022, 0.09, s * 0.215, R * 0.2, front * 0.3, -0.2, s * -0.45, m.hi);
        }
        // Soft curved front lock at the part
        lock(0.024, 0.13, 0.0, R * 0.66, front * 0.82, 0.95, 0.25, m.hi);
        lock(0.005, 0.2, 0, crownY * 1.0, -0.01, Math.PI / 2, 0, m.lo, 0, 1);
      }
      break;
    }
    case "messy-fringe": {
      scalp();
      chibiBangs("spiky");
      backStrands(0.09);
      if (!hasHat) {
        blob(R * 0.99, 0, R * 0.46, -0.015, 1.0, 0.62, 1.02, m.hair, 10);
        // Tousled parted bangs
        const bangs: [number, number, number][] = [
          [-0.15, 0.14, 0.9], [-0.09, 0.17, 0.55], [-0.03, 0.18, 0.3], [0.035, 0.17, -0.25], [0.095, 0.16, -0.55], [0.15, 0.13, -0.9]
        ];
        bangs.forEach(([x, len, tilt], i) => {
          lock(0.027, len, x, R * 0.66 - Math.abs(x) * 0.2, front * 0.76 - Math.abs(x) * 0.3, 0.55, tilt, i % 2 ? m.hi : m.hair, 0, 0.6);
        });
        // Tousled crown tufts
        for (let i = -2; i <= 2; i++) {
          lock(0.022, 0.09, i * 0.05, crownY * 1.02 - Math.abs(i) * 0.008, -0.02 - Math.abs(i) * 0.01, -0.5 + (i % 2) * 0.3, -i * 0.3, i % 2 ? m.hair : m.hi);
        }
      }
      // Sharp layered strands framing temples and ears
      for (const s of [-1, 1]) {
        lock(0.018, 0.12, s * R * 0.98, -0.01, 0.08, 0.1, s * 0.12, m.hair);
        lock(0.015, 0.1, s * R * 0.99, -0.02, 0.0, 0.05, s * -0.1, m.lo);
        lock(0.016, 0.11, s * R * 0.9, 0.0, 0.13, 0.25, s * 0.2, m.hi);
      }
      break;
    }
    case "textured-crop": {
      scalp();
      chibiBangs("spiky");
      backStrands(0.07);
      sides(0.055, 0.013, 0.03);
      if (!hasHat) {
        blob(R * 0.98, 0, R * 0.45, -0.01, 1.0, 0.6, 1.02, m.hair, 10);
        // Full layered straight-down fringe with feathered brow-skimming tips
        for (let i = -4; i <= 4; i++) {
          const x = i * 0.04;
          lock(0.022, 0.15 - Math.abs(i) * 0.006 + (i % 2) * 0.012, x, R * 0.62, front * 0.8 - Math.abs(i) * 0.012, 0.32 + (i % 2) * 0.08, -i * 0.06, i % 2 ? m.hi : m.hair, 0, 0.55);
        }
        // Feathered crown texture + slight cowlick
        for (let i = -3; i <= 3; i++) {
          lock(0.018, 0.08, i * 0.046, crownY * 1.0 - Math.abs(i) * 0.008, 0.04, -0.35, -i * 0.12, i % 2 ? m.hair : m.hi);
        }
        lock(0.016, 0.09, 0.03, crownY * 1.08, -0.06, -0.9, 0.5, m.hi);
      }
      break;
    }
    case "layered-mop": {
      scalp(m.hair, 1.05, 1.25);
      backStrands(0.13, m.hair, 0.02);
      if (!hasHat) {
        blob(R * 1.06, 0, R * 0.46, -0.02, 1.04, 0.7, 1.06, m.hair, 10);
        // Rounded voluminous side-swept mop with curved bangs
        for (let i = 0; i < 7; i++) {
          const x = -0.17 + i * 0.056;
          lock(0.032, 0.18 - Math.abs(i - 2) * 0.008, x, R * 0.66 - Math.abs(x) * 0.25, front * 0.66 - Math.abs(x) * 0.3, 0.7, -0.55 - (i - 3) * 0.08, i % 2 ? m.hi : m.hair, 0.15);
        }
        for (let i = -2; i <= 2; i++) {
          lock(0.028, 0.12, i * 0.06, crownY * 0.98 - Math.abs(i) * 0.01, -0.03, -0.6, 0.45, i % 2 ? m.hair : m.hi);
        }
      }
      // Full ear / nape coverage
      for (const s of [-1, 1]) {
        lock(0.03, 0.16, s * R * 1.02, -0.05, 0.03, 0.02, s * 0.06, m.hair);
        lock(0.024, 0.14, s * R * 0.98, -0.06, 0.1, 0.1, s * 0.1, m.lo);
        lock(0.024, 0.15, s * R * 0.92, -0.07, -0.1, 0.0, s * -0.05, m.hi);
      }
      break;
    }
    case "medium-flow": {
      scalp(m.hair, 1.03, 1.3);
      if (!hasHat) {
        blob(R * 1.02, 0, R * 0.48, -0.02, 1.02, 0.66, 1.04, m.hair, 10);
        // Center-parted layered flow with swept cheek locks
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            lock(0.03, 0.2, s * (0.04 + i * 0.06), R * 0.62 - i * 0.05, front * 0.62 - i * 0.05, 0.45, s * (0.45 + i * 0.15), i === 1 ? m.hi : m.hair, s * 0.2);
          }
        }
        lock(0.005, 0.22, 0, crownY * 0.98, -0.02, Math.PI / 2, 0, m.lo, 0, 1);
      }
      // Collar-length cheek/side locks
      for (const s of [-1, 1]) {
        lock(0.034, 0.3, s * R * 1.0, -0.12, 0.06, 0.0, s * 0.08, m.hair);
        lock(0.026, 0.26, s * R * 0.92, -0.11, 0.13, 0.05, s * 0.16, m.hi);
        lock(0.028, 0.28, s * R * 0.94, -0.12, -0.08, 0.0, s * -0.06, m.lo);
      }
      // Feathered nape ends down the back
      for (let i = -3; i <= 3; i++) {
        const a = Math.PI + i * 0.2;
        lock(0.026, 0.3 - Math.abs(i) * 0.015, Math.sin(a) * R * 1.0, -0.13, Math.cos(a) * R * 1.0 - 0.012, -0.06, -i * 0.06, i % 2 ? m.hi : m.hair);
      }
      break;
    }
    case "slick-undercut": {
      // Shaved sides & back: skin-hugging buzz tint, crisp hairline
      scalp(m.buzz, 0.985, 1.0);
      if (!hasHat) {
        // Cleanly combed-back ridged top volume
        const top = blob(R * 0.96, 0, R * 0.62, -0.03, 0.86, 0.5, 1.08, m.hair, 8);
        top.rotation.x = -0.18;
        for (let i = -3; i <= 3; i++) {
          lock(0.02, 0.24 - Math.abs(i) * 0.012, i * 0.036, R * 0.84 - Math.abs(i) * 0.012, 0.0, -1.2, -i * 0.03, i % 2 ? m.hi : m.hair, 0, 0.6);
        }
        // Front lift of the pompadour
        for (let i = -2; i <= 2; i++) {
          lock(0.022, 0.1, i * 0.04, R * 0.86, front * 0.62, -0.55, -i * 0.05, i === 0 ? m.hi : m.hair);
        }
      }
      break;
    }
    case "french-crop": {
      scalp();
      backStrands(0.06);
      sides(0.05, 0.012, 0.035);
      if (!hasHat) {
        // Chunky sculpted forward-textured crown
        blob(R * 0.98, 0, R * 0.48, 0.0, 0.98, 0.6, 1.04, m.hair, 8);
        for (let r = 0; r < 3; r++) {
          for (let i = -2; i <= 2; i++) {
            lock(0.026, 0.12, i * 0.05 + (r % 2) * 0.02, crownY * (0.98 - r * 0.02) - Math.abs(i) * 0.006, 0.08 - r * 0.07, 0.95, -i * 0.05, (i + r) % 2 ? m.hi : m.hair, 0, 0.6);
          }
        }
        // Sharp straight jagged horizontal fringe across the brow
        for (let i = -4; i <= 4; i++) {
          lock(0.02, 0.075 + (Math.abs(i) % 2) * 0.018, i * 0.041, R * 0.56, front * 0.84 - Math.abs(i) * 0.012, 0.18, 0, i % 2 ? m.hair : m.lo, 0, 0.5);
        }
      }
      break;
    }
    case "braids": {
      scalp(m.hair, 1.0, 1.1);
      // Cornrow ridges running front-to-back along the scalp
      const rows = 7;
      for (let i = 0; i < rows; i++) {
        const x = (i - (rows - 1) / 2) * 0.052;
        const segs = 8;
        for (let j = 0; j < segs; j++) {
          const t = j / (segs - 1);
          const ang = -0.55 + t * 2.75; // from forehead over crown to nape (angle from +z toward -z)
          const rr = R * (hasHat ? 0.93 : 1.07);
          const y = Math.cos(ang) * rr * 0.98 + 0.012;
          const z = Math.sin(ang) * rr * 1.02 * -1 + -0.012;
          const xx = x * Math.sin(Math.min(Math.PI, ang + 0.6));
          if (hasHat && y > R * 0.25) continue;
          const bead = blob(0.024 - Math.abs(x) * 0.03, xx, y, z, 0.95, 0.62, 1.25, (i + j) % 2 ? m.hair : m.hi, 5);
          bead.rotation.x = ang - Math.PI / 2;
          bead.rotation.z = j % 2 ? 0.35 : -0.35;
        }
      }
      // Hanging braided tails at the nape and sides
      for (const x of [-0.15, -0.075, 0, 0.075, 0.15]) {
        const z0 = -Math.sqrt(Math.max(0.01, (R * 1.0) ** 2 - x * x)) - 0.012;
        braid(line([x, -0.08, z0], [x * 1.15, -0.34 + Math.abs(x) * 0.2, z0 - 0.02], 6), 0.026, 0.018, true);
      }
      for (const s of [-1, 1]) {
        braid(line([s * R * 1.0, -0.02, -0.02], [s * R * 1.05, -0.28, -0.04], 6), 0.024, 0.017, true);
      }
      break;
    }
    case "dreads": {
      scalp(m.hair, 1.06, 1.2);
      if (!hasHat) {
        // Crown volume of layered locs
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const rr = i % 2 ? 0.1 : 0.17;
          lock(0.03, 0.13, Math.cos(a) * rr, R * 0.92 + (i % 3) * 0.012, Math.sin(a) * rr - 0.02, Math.sin(a) * 0.9, -Math.cos(a) * 0.9, i % 3 === 0 ? m.hi : i % 3 === 1 ? m.hair : m.lo, 0, 0.9);
        }
        for (let i = 0; i < 4; i++) {
          lock(0.032, 0.12, (i - 1.5) * 0.05, R * 1.08, -0.02, -0.2, (i - 1.5) * 0.2, i % 2 ? m.hair : m.hi, 0, 0.9);
        }
      }
      // Hanging locs around sides and back
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.42 + (1.16 * i) / (n - 1));
        const sx = Math.sin(a) * R * 1.06;
        const sz = Math.cos(a) * R * 1.06 - 0.012;
        const len = 0.3 + ((i * 7) % 3) * 0.035 - (Math.abs(Math.sin(a)) > 0.9 ? 0.04 : 0);
        const mm = i % 3 === 0 ? m.hi : i % 3 === 1 ? m.hair : m.lo;
        // segmented loc: 3 stacked capsules with slight kinks
        for (let k = 0; k < 3; k++) {
          const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.025 - k * 0.003, len / 3 - 0.02, 2, 5), k === 1 ? m.lo : mm);
          seg.position.set(sx * (1 + k * 0.03) + (k % 2 ? 0.006 : -0.006), 0.0 - (k + 0.5) * (len / 3) + 0.02, sz * (1 + k * 0.03));
          seg.rotation.z = (k % 2 ? 0.08 : -0.08) + Math.sin(a) * 0.05;
          add(seg);
        }
      }
      break;
    }

    // ======================= WOMEN =======================
    case "space-buns": {
      scalp();
      chibiBangs("straight");
      backStrands(0.1);
      sides(0.07, 0.015, 0.02);
      if (!hasHat) {
        for (const s of [-1, 1]) {
          blob(0.098, s * 0.172, R * 1.14, 0.045, 1.04, 0.98, 0.98, m.hair, 10);
          const sbHi = blob(0.056, s * 0.172, R * 1.25, 0.055, 0.95, 0.56, 0.9, m.hi, 8); sbHi.userData.noOutline = true;
          const tie = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.013, 8, 16), m.tie);
          tie.rotation.x = Math.PI / 2;
          tie.rotation.y = s * 0.25;
          tie.position.set(s * 0.165, R * 0.96, 0.038);
          add(tie);
        }
        // Straight bangs across the forehead
        for (let i = -3; i <= 3; i++) {
          lock(0.022, 0.1, i * 0.043, R * 0.6, front * 0.82 - Math.abs(i) * 0.012, 0.2, 0, i % 2 ? m.hair : m.hi, 0, 0.55);
        }
      }
      // Wispy face-framing tendrils
      for (const s of [-1, 1]) {
        lock(0.013, 0.17, s * R * 0.92, -0.04, 0.12, 0.1, s * 0.1, m.hi);
      }
      break;
    }
    case "twin-pigtails": {
      scalp();
      chibiBangs("swept");
      backStrands(0.1);
      if (!hasHat) {
        // Layered curved side-swept bangs
        for (let i = 0; i < 5; i++) {
          lock(0.024, 0.14, -0.12 + i * 0.055, R * 0.66 - i * 0.006, front * 0.76 - Math.abs(-0.12 + i * 0.055) * 0.25, 0.55, -0.7, i % 2 ? m.hi : m.hair);
        }
      }
      for (const s of [-1, 1]) {
        const y = hasHat ? -0.02 : R * 0.62;
        const x = s * R * (hasHat ? 1.0 : 1.08);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 4, 8), m.tie);
        tie.rotation.y = Math.PI / 2;
        tie.position.set(x, y, -0.01);
        add(tie);
        // Bouncy flowing pigtail
        lock(0.05, 0.2, x + s * 0.035, y - 0.12, -0.02, 0.05, s * -0.22, m.hair, 0, 0.85);
        lock(0.034, 0.16, x + s * 0.06, y - 0.26, -0.01, 0.0, s * 0.18, m.hi, 0, 0.85);
        lock(0.03, 0.18, x + s * 0.02, y - 0.14, -0.06, 0.0, s * -0.1, m.lo, 0, 0.85);
      }
      break;
    }
    case "top-bun": {
      scalp();
      chibiBangs("straight");
      backStrands(0.09);
      sides(0.06, 0.014, 0.03);
      if (!hasHat) {
        blob(0.108, 0, R * 1.28, 0.035, 1.08, 0.92, 1.02, m.hair, 10);
        const tbHi = blob(0.060, 0.0, R * 1.41, 0.045, 0.95, 0.55, 0.92, m.hi, 8); tbHi.userData.noOutline = true;
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16), m.tie);
        tie.rotation.x = Math.PI / 2;
        tie.position.set(0, R * 1.08, 0.032);
        add(tie);
        // Sleek pulled-back crown lines
        for (let i = -3; i <= 3; i++) {
          lock(0.012, 0.16, i * 0.045, R * 0.86, 0.04, -0.9, -i * 0.12, i % 2 ? m.hair : m.hi);
        }
        // Full straight bangs
        for (let i = -3; i <= 3; i++) {
          lock(0.022, 0.1, i * 0.043, R * 0.6, front * 0.82 - Math.abs(i) * 0.012, 0.2, 0, i % 2 ? m.hair : m.hi, 0, 0.55);
        }
      }
      // Curved cheek-framing side locks
      for (const s of [-1, 1]) {
        lock(0.018, 0.2, s * R * 0.94, -0.05, 0.11, 0.08, s * 0.12, m.hair);
      }
      break;
    }
    case "twin-braids": {
      scalp();
      backStrands(0.1);
      if (!hasHat) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            lock(0.024, 0.17, s * (0.04 + i * 0.06), R * 0.72 - i * 0.05, front * 0.62 - i * 0.06, 0.5, s * (0.6 + i * 0.2), i === 1 ? m.hi : m.hair);
          }
        }
        lock(0.005, 0.2, 0, crownY * 0.99, -0.01, Math.PI / 2, 0, m.lo, 0, 1);
      }
      // Two segmented braids resting down the front/sides of the shoulders
      for (const s of [-1, 1]) {
        braid(line([s * R * 0.98, 0.0, 0.02], [s * (R * 1.02), -0.46, 0.1], 9, [s * 0.02, 0, 0.02]), 0.034, 0.022, true);
      }
      break;
    }
    case "big-curls": {
      scalp(m.hair, 1.05, 1.3);
      if (!hasHat) {
        blob(R * 1.08, 0, R * 0.52, -0.02, 1.06, 0.68, 1.06, m.hair, 8);
        for (let i = 0; i < 5; i++) {
          blob(0.05, (i - 2) * 0.065, crownY * 0.98 - Math.abs(i - 2) * 0.012, 0.02, 1.0, 0.8, 1.0, i % 2 ? m.hi : m.hair, 6);
        }
      }
      // Voluminous cascading curly clusters framing head and shoulders
      const rings: [number, number, number][] = [[0.0, 1.12, 10], [-0.14, 1.18, 11], [-0.28, 1.16, 11], [-0.4, 1.05, 9]];
      rings.forEach(([y, rad, n], ri) => {
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (0.36 + (1.28 * i) / (n - 1)) + (ri % 2) * 0.12;
          const rr = R * rad;
          const x = Math.sin(a) * rr;
          const z = Math.cos(a) * rr - 0.01;
          if (z > R * 0.72 && y > -0.05) continue; // keep face open
          blob(0.052 - ri * 0.003, x, y - (i % 2) * 0.02, z, 1.0, 0.95, 1.0, (i + ri) % 3 === 0 ? m.hi : (i + ri) % 3 === 1 ? m.hair : m.lo, 6);
        }
      });
      break;
    }
    case "blunt-bob": {
      scalp(m.hair, 1.03, 1.3);
      chibiBangs("straight");
      // Rounded chin-length bob curving inward at jaw
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.08, R * 1.0, 0.27, 12, 1, true, Math.PI * 0.5, Math.PI), m.hair);
      bob.position.set(0, -0.07, -0.012);
      bob.material.side = THREE.DoubleSide;
      add(bob);
      for (const s of [-1, 1]) {
        lock(0.034, 0.2, s * R * 1.02, -0.07, 0.07, 0.0, s * -0.12, m.hair);
        lock(0.02, 0.1, s * R * 0.94, -0.17, 0.1, 0.0, s * -0.3, m.lo);
      }
      for (let i = -3; i <= 3; i++) {
        const a = Math.PI + i * 0.2;
        lock(0.022, 0.2, Math.sin(a) * R * 1.05, -0.07, Math.cos(a) * R * 1.05 - 0.012, 0.02, -i * 0.04, i % 2 ? m.hi : m.hair);
      }
      if (!hasHat) {
        // Crisp straight forehead bangs
        for (let i = -4; i <= 4; i++) {
          lock(0.02, 0.1, i * 0.04, R * 0.58, front * 0.84 - Math.abs(i) * 0.012, 0.16, 0, i % 2 ? m.hair : m.hi, 0, 0.5);
        }
      }
      break;
    }
    case "high-ponytail": {
      scalp();
      chibiBangs("swept");
      backStrands(0.09);
      sides(0.06, 0.013, 0.03);
      if (!hasHat) {
        for (let i = -3; i <= 3; i++) {
          lock(0.013, 0.18, i * 0.044, R * 0.84, -0.0, -0.95, -i * 0.1, i % 2 ? m.hair : m.hi);
        }
        for (let i = 0; i < 4; i++) {
          lock(0.022, 0.14, -0.1 + i * 0.055, R * 0.66 - i * 0.004, front * 0.76 - Math.abs(-0.1 + i * 0.055) * 0.25, 0.55, -0.75, i % 2 ? m.hi : m.hair);
        }
      }
      const ty = hasHat ? 0.0 : R * 0.78;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 4, 8), m.tie);
      tie.position.set(0.02, ty, -R * 1.08);
      add(tie);
      // High side-draping flowing ponytail
      lock(0.05, 0.18, 0.05, ty - 0.02, -R * 1.3, -1.25, -0.2, m.hair, 0, 0.85);
      lock(0.046, 0.24, 0.08, ty - 0.2, -R * 1.36, -0.1, -0.12, m.hair, 0, 0.85);
      lock(0.032, 0.2, 0.11, ty - 0.24, -R * 1.3, -0.05, -0.2, m.hi, 0, 0.85);
      lock(0.03, 0.12, 0.1, ty - 0.38, -R * 1.28, 0.1, 0.25, m.lo, 0, 0.85);
      break;
    }
    case "wavy-layers": {
      scalp(m.hair, 1.03, 1.3);
      chibiBangs("straight");
      if (!hasHat) {
        blob(R * 1.0, 0, R * 0.5, -0.02, 1.0, 0.64, 1.02, m.hair, 10);
        // Side-parted layered top
        for (let i = 0; i < 5; i++) {
          lock(0.026, 0.17, -0.1 + i * 0.055, R * 0.74 - i * 0.012, front * 0.66 - Math.abs(-0.1 + i * 0.055) * 0.25, 0.6, -0.8, i % 2 ? m.hi : m.hair);
        }
        lock(0.005, 0.18, -0.07, crownY * 1.0, 0.0, Math.PI / 2, 0, m.lo, 0.3, 1);
      }
      // Shoulder-length wavy layers with outward-flipped ends
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const z = 0.1 - i * 0.09;
          lock(0.03, 0.26, s * R * 1.06, -0.1, z, 0.0, s * 0.04, i === 1 ? m.lo : m.hair);
          lock(0.026, 0.09, s * (R * 1.06 + 0.025), -0.27, z, 0.0, s * -0.6, m.hi);
        }
      }
      for (let i = -3; i <= 3; i++) {
        const a = Math.PI + i * 0.2;
        lock(0.028, 0.28, Math.sin(a) * R * 1.06, -0.11, Math.cos(a) * R * 1.06 - 0.012, -0.02, -i * 0.05, i % 2 ? m.hi : m.hair);
        lock(0.022, 0.08, Math.sin(a) * R * 1.14, -0.28, Math.cos(a) * R * 1.14 - 0.012, 0.35, -i * 0.05, m.lo);
      }
      break;
    }
    case "choppy-pixie": {
      scalp();
      chibiBangs("spiky");
      backStrands(0.06);
      if (!hasHat) {
        blob(R * 0.97, 0, R * 0.44, -0.01, 0.98, 0.58, 1.0, m.hair, 8);
        // Feathered / spiky layered crown
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          lock(0.02, 0.1, Math.cos(a) * 0.1, crownY * 0.98, Math.sin(a) * 0.1 - 0.02, Math.sin(a) * 0.8, -Math.cos(a) * 0.8 + (i % 2) * 0.3, i % 3 === 0 ? m.hi : m.hair, 0, 0.6);
        }
        // Jagged side-swept fringe
        for (let i = 0; i < 5; i++) {
          lock(0.022, 0.15 - (i % 2) * 0.03, -0.13 + i * 0.06, R * 0.64 - i * 0.006, front * 0.74 - Math.abs(-0.13 + i * 0.06) * 0.3, 0.5, -0.85, i % 2 ? m.hair : m.hi, 0, 0.55);
        }
      }
      // Tapered sides and nape
      for (const s of [-1, 1]) {
        lock(0.014, 0.07, s * R * 0.97, 0.0, 0.07, 0.1, s * 0.15, m.hair);
        lock(0.012, 0.06, s * R * 0.98, -0.02, -0.02, 0.0, s * -0.1, m.lo);
      }
      break;
    }

    // ======================= SHARED =======================
    case "half-shaven": {
      // Left side shaved close (buzz tint), right side sweeps over in layered locks
      scalp(m.buzz, 0.985, 1.0);
      const cover = new THREE.Mesh(
        new THREE.SphereGeometry(R * (hasHat ? 0.95 : 1.06), 12, 8, Math.PI * 0.5, Math.PI * 1.5, 0, Math.PI * 0.78),
        m.hair
      );
      cover.scale.set(1.0, hasHat ? 0.86 : 1.0, 1.02);
      cover.position.set(0.004, hasHat ? 0.03 : 0.016, -0.012);
      add(cover);
      // Layered locks sweeping from the right over toward the left
      if (!hasHat) {
        for (let i = 0; i < 6; i++) {
          lock(0.03, 0.22 - i * 0.01, 0.14 - i * 0.052, crownY * 0.9 - i * 0.012, front * 0.5 - i * 0.035, 0.7, 1.05, i % 2 ? m.hi : m.hair, 0.1);
        }
        for (let i = 0; i < 4; i++) {
          lock(0.026, 0.16, 0.12 - i * 0.06, crownY * 0.98, -0.08, -0.6, 0.9, i % 2 ? m.hair : m.hi);
        }
      }
      for (let i = 0; i < 4; i++) {
        lock(0.024, 0.14, R * 1.02, -0.02 - i * 0.0, 0.08 - i * 0.06, 0.0, -0.05, i % 2 ? m.lo : m.hair);
      }
      // Crisp shaved hairline edge
      lock(0.006, 0.3, -0.005, R * 0.5, -0.02, 0, 0, m.lo, 0, 1);
      break;
    }
    case "afro": {
      // Lush cloud-halo afro positioned cleanly around crown, sides & back — 100% clear face!
      scalp(m.hair, 1.02, 1.15);
      if (!hasHat) {
        // Main upper-back cloud core shifted back (-z) and up (+y) so front face stays completely open
        blob(R * 1.24, 0, R * 0.42, -R * 0.34, 1.18, 0.96, 1.02, m.hair, 12);
        // Sculpted afro cloud puffs ringing the crown, temples, sides, and back (never forward of forehead!)
        const crownRing = 12;
        for (let i = 0; i < crownRing; i++) {
          const a = (i / crownRing) * Math.PI * 2;
          const px = Math.sin(a) * R * 0.96;
          const pz = Math.cos(a) * R * 0.72 - R * 0.30;
          // Lift front-most puffs above the hairline so eyes/brows are 100% clear
          const frontLift = Math.max(0, Math.cos(a)) * R * 0.38;
          const py = R * 0.62 + frontLift + (i % 2) * 0.028;
          const p1 = blob(0.115, px, py, pz, 1.05, 0.95, 1.0, i % 3 === 0 ? m.hi : m.hair, 8); p1.userData.noOutline = true;
        }
        // Lower side & back halo puffs (strictly behind z <= 0.04 so cheeks & eyes stay 100% open)
        const sideRing = 10;
        for (let i = 0; i < sideRing; i++) {
          const a = Math.PI * (0.48 + (1.04 * i) / (sideRing - 1));
          const px = Math.sin(a) * R * 1.26;
          const pz = Math.cos(a) * R * 1.12 - R * 0.14;
          const py = R * 0.12 - (i % 2) * 0.035;
          const p2 = blob(0.105, px, py, pz, 1.0, 0.98, 1.0, i % 3 === 1 ? m.lo : m.hair, 8); p2.userData.noOutline = true;
        }
        // Top dome accent puffs
        for (let i = -1; i <= 1; i++) {
          const p3 = blob(0.11, i * 0.11, R * 1.18 - Math.abs(i) * 0.03, -R * 0.14, 1.1, 0.88, 1.05, i === 0 ? m.hi : m.hair, 8); p3.userData.noOutline = true;
        }
      } else {
        // Under a hat: lush low puffs peeking cleanly around sides & back
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (0.45 + (1.10 * i) / 8);
          blob(0.068, Math.sin(a) * R * 1.08, -0.02, Math.cos(a) * R * 1.06 - 0.04, 1.0, 0.9, 1.0, m.hair, 8);
        }
      }
      break;
    }
    case "mohawk": {
      scalp(m.buzz, 0.985, 1.0);
      if (!hasHat) {
        const n = 10;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          const ang = -0.68 + t * 2.85; // forehead -> tall crown -> nape
          const rr = R * 1.04;
          const y = Math.cos(ang) * rr + 0.014;
          const z = -Math.sin(ang) * rr - 0.010;
          // Tall bold central fin peeking high above the crown from front, side & back!
          const h = 0.25 - Math.abs(t - 0.36) * 0.14;
          const spike = lock(0.038, h, 0, y + Math.cos(ang) * h * 0.44, z - Math.sin(ang) * h * 0.44, -ang, 0, i % 2 ? m.hi : m.hair, 0, 0.72);
          spike.scale.x = 0.82;
        }
        // Thick central ridge base
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          const ang = -0.68 + t * 2.85;
          blob(0.044, 0, Math.cos(ang) * R * 1.06 + 0.014, -Math.sin(ang) * R * 1.06 - 0.010, 0.88, 0.95, 1.1, m.hair, 8);
        }
      }
      break;
    }
    case "buzz": {
      scalp(m.buzz, 0.99, 1.05);
      break;
    }
    case "bald":
    default:
      break;
  }
}
