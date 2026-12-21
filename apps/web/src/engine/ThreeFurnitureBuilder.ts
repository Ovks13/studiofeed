import * as THREE from "three";
import { Direction8, FurnitureItem, FurnitureStyle, VenueId } from "@studiofeed/shared";
import { makeLocalFabricTexture } from "./VenueCultureBuilder";
import { VenueProp } from "../data/WorldLayouts";
import { direction8ToWorldYaw } from "./ThreeAuraBuilder";

function stdMat(
  color: string | number,
  roughness = 0.65,
  metalness = 0.08,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    ...extra
  });
}

function darken(hex: string, factor = 0.72): string {
  return "#" + new THREE.Color(hex).multiplyScalar(factor).getHexString();
}

function lighten(hex: string, mix = 0.25): string {
  return "#" + new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), mix).getHexString();
}

function applyShadows(root: THREE.Object3D, cast = true, receive = true) {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}

function styleMaterials(style: FurnitureStyle, primaryHex: string, accentHex: string) {
  const woodColor = style === "retro" ? "#7c4a26" : style === "mid-century" ? "#8b5a2b" : "#334155";
  const metalColor = style === "retro" ? "#d1d5db" : style === "mid-century" ? "#d4af37" : "#94a3b8";
  return {
    primary: stdMat(primaryHex, style === "modern" ? 0.55 : 0.76, style === "modern" ? 0.12 : 0.03),
    primaryDark: stdMat(darken(primaryHex, 0.74), 0.78, 0.04),
    primaryLight: stdMat(lighten(primaryHex, 0.22), 0.72, 0.03),
    accent: stdMat(accentHex, 0.5, 0.18),
    wood: stdMat(woodColor, 0.62, 0.05),
    metal: stdMat(metalColor, 0.25, 0.85),
    dark: stdMat("#111827", 0.55, 0.2),
    glass: stdMat("#cbd5e1", 0.12, 0.35, { transparent: true, opacity: 0.48 }),
    screen: stdMat("#0f172a", 0.18, 0.4, { emissive: new THREE.Color("#38bdf8"), emissiveIntensity: 0.65 })
  };
}

function addLegs(
  g: THREE.Group,
  positions: [number, number][],
  h: number,
  mat: THREE.Material,
  splayed: boolean,
  rTop = 0.028,
  rBot = 0.018
) {
  for (const [lx, lz] of positions) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 10), mat);
    leg.position.set(lx, h / 2, lz);
    if (splayed) {
      leg.rotation.z = lx > 0 ? 0.14 : -0.14;
      leg.rotation.x = lz > 0 ? -0.14 : 0.14;
    }
    g.add(leg);
  }
}

/** Build a sculpted solid 3D mesh for any of the 43 items in FURNITURE_CATALOG. */
export function buildFurnitureMesh(
  item: FurnitureItem,
  opts?: { customColor?: string; rotation?: number; ghost?: "valid" | "invalid" }
): THREE.Group {
  const g = new THREE.Group();
  g.name = "furn-" + item.id;

  const primaryHex = opts?.customColor || item.primaryColor;
  const accentHex = item.accentColor;
  const m = styleMaterials(item.style, primaryHex, accentHex);
  const splayed = item.style === "mid-century";
  const legMat = item.style === "modern" ? m.metal : m.wood;

  switch (item.category) {
    case "desk-pc": {
      // Studio PC Desk with dual monitors, glowing DAW waveform, MIDI keyboard, studio monitors & chair
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.62), m.primary);
      deskTop.position.set(0, 0.52, 0);
      g.add(deskTop);
      addLegs(g, [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]], 0.50, m.metal, false, 0.026, 0.026);

      // Drawer unit on right
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.54), m.primaryDark);
      drawer.position.set(0.30, 0.28, 0);
      g.add(drawer);

      // Dual angled monitors with glowing DAW screen
      for (const s of [-1, 1]) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), m.dark);
        stand.position.set(s * 0.18, 0.62, -0.18);
        g.add(stand);

        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.22, 0.025), m.dark);
        bezel.position.set(s * 0.18, 0.76, -0.17);
        bezel.rotation.y = s * -0.18;
        g.add(bezel);

        const scr = new THREE.Mesh(
          new THREE.PlaneGeometry(0.29, 0.18),
          stdMat("#0ea5e9", 0.15, 0.2, {
            emissive: new THREE.Color(s < 0 ? "#8b5cf6" : "#06b6d4"),
            emissiveIntensity: 0.9
          })
        );
        scr.position.set(s * 0.18, 0.76, -0.155);
        scr.rotation.y = s * -0.18;
        g.add(scr);
      }

      // MIDI keyboard & audio interface on desk
      const midi = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.15), m.dark);
      midi.position.set(-0.04, 0.565, 0.10);
      g.add(midi);
      const keys = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.015, 0.07), stdMat("#f8fafc", 0.35));
      keys.position.set(-0.04, 0.585, 0.13);
      g.add(keys);

      // Pair of desktop studio monitors
      for (const s of [-1, 1]) {
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.12), m.dark);
        mon.position.set(s * 0.40, 0.635, -0.14);
        g.add(mon);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 14), m.accent);
        cone.rotation.x = Math.PI / 2;
        cone.position.set(s * 0.40, 0.62, -0.078);
        g.add(cone);
      }
      break;
    }

    case "chair": {
      const legH = 0.24;
      addLegs(g, [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]], legH, legMat, splayed, 0.025, 0.016);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.58), m.primary);
      seat.position.set(0, legH + 0.06, 0.02);
      g.add(seat);

      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.50), m.primaryLight);
      cushion.position.set(0, legH + 0.14, 0.04);
      g.add(cushion);

      const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.11), m.primary);
      back.position.set(0, legH + 0.30, -0.23);
      back.rotation.x = -0.12;
      g.add(back);

      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, 0.54), m.primaryDark);
        arm.position.set(s * 0.28, legH + 0.20, 0);
        g.add(arm);
      }
      break;
    }

    case "couch": {
      const isBooth = item.id.includes("booth") || item.id.includes("sofa") || item.id.includes("velvet");
      const legH = item.style === "modern" ? 0.14 : 0.20;
      const w = 0.92;
      addLegs(g, [[-0.38, -0.26], [0.38, -0.26], [-0.38, 0.26], [0.38, 0.26]], legH, legMat, splayed, 0.028, 0.018);

      const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.66), m.primaryDark);
      base.position.set(0, legH + 0.07, 0);
      g.add(base);

      // Plush twin cushions
      for (const s of [-1, 1]) {
        const cush = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.11, 0.54), m.primary);
        cush.position.set(s * 0.21, legH + 0.18, 0.05);
        g.add(cush);

        const backCush = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.28, 0.12), m.primaryLight);
        backCush.position.set(s * 0.21, legH + 0.34, -0.20);
        backCush.rotation.x = -0.14;
        g.add(backCush);
      }

      // Solid backrest frame
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(w, isBooth ? 0.44 : 0.36, 0.11), m.primaryDark);
      backFrame.position.set(0, legH + (isBooth ? 0.34 : 0.30), -0.28);
      g.add(backFrame);

      // Rounded/bolstered armrests
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.25, 0.64), m.primary);
        arm.position.set(s * 0.42, legH + 0.24, 0);
        g.add(arm);
      }

      // Throw pillow accent
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.08), m.accent);
      pillow.position.set(-0.26, legH + 0.28, -0.08);
      pillow.rotation.set(-0.2, 0.3, 0.15);
      g.add(pillow);
      break;
    }

    case "stool": {
      const seatY = 0.46;
      if (item.style === "modern") {
        // Chrome pedestal barstool
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.03, 18), m.metal);
        base.position.y = 0.015;
        g.add(base);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, seatY - 0.04, 12), m.metal);
        pole.position.y = seatY / 2;
        g.add(pole);
        const foot = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 18), m.metal);
        foot.rotation.x = Math.PI / 2;
        foot.position.y = 0.18;
        g.add(foot);
      } else {
        addLegs(g, [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]], seatY - 0.04, legMat, true, 0.022, 0.015);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 18), m.metal);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.18;
        g.add(ring);
      }
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.20, 0.095, 20), m.primary);
      cushion.position.y = seatY;
      g.add(cushion);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 8, 20), m.accent);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = seatY - 0.035;
      g.add(trim);
      break;
    }

    case "side-table": {
      const h = 0.48;
      if (item.style === "retro") {
        addLegs(g, [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]], h - 0.04, legMat, false, 0.022, 0.016);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.045, 22), m.primary);
        top.position.y = h;
        g.add(top);
        const shelf = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.028, 20), m.primaryDark);
        shelf.position.y = h * 0.42;
        g.add(shelf);
      } else {
        addLegs(g, [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]], h - 0.04, legMat, splayed, 0.022, 0.015);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.48), m.primary);
        top.position.y = h;
        g.add(top);
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.42), m.primaryDark);
        drawer.position.y = h - 0.07;
        g.add(drawer);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), m.metal);
        knob.position.set(0, h - 0.07, 0.225);
        g.add(knob);
      }
      break;
    }

    case "coffee-table": {
      const h = 0.34;
      addLegs(g, [[-0.36, -0.20], [0.36, -0.20], [-0.36, 0.20], [0.36, 0.20]], h - 0.03, legMat, splayed, 0.024, 0.016);
      const topMat = item.style === "modern" ? m.glass : m.primary;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.54), topMat);
      top.position.y = h;
      g.add(top);
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.44), m.primaryDark);
      apron.position.y = h - 0.045;
      g.add(apron);
      // Decorative art book & coaster on table
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.028, 0.14), m.accent);
      book.position.set(-0.14, h + 0.035, 0.03);
      book.rotation.y = 0.18;
      g.add(book);
      break;
    }

    case "full-fridge": {
      const h = 1.38;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, h, 0.62), m.primary);
      body.position.y = h / 2;
      g.add(body);
      // Rounded retro crown or modern beveled top
      if (item.style === "retro") {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.60), m.primaryLight);
        cap.position.y = h + 0.03;
        g.add(cap);
      }
      // Door split groove
      const split = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.018, 0.02), m.dark);
      split.position.set(0, h * 0.64, 0.308);
      g.add(split);
      // Chrome handles
      for (const hy of [h * 0.78, h * 0.48]) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.20, 10), m.metal);
        handle.position.set(0.24, hy, 0.335);
        g.add(handle);
      }
      // Badge / dispenser
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.02), m.accent);
      badge.position.set(-0.10, h * 0.86, 0.312);
      g.add(badge);
      break;
    }

    case "mini-fridge": {
      const h = 0.66;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, h, 0.52), m.primary);
      body.position.y = h / 2;
      g.add(body);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.50, h * 0.86, 0.03), m.primaryLight);
      door.position.set(0, h / 2, 0.26);
      g.add(door);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.16, 10), m.metal);
      handle.position.set(0.19, h * 0.62, 0.295);
      g.add(handle);
      break;
    }

    case "speaker": {
      const h = item.id === "speaker-rack" ? 1.18 : 0.92;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.52, h, 0.46), m.primary);
      cab.position.y = h / 2;
      g.add(cab);
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.44, h - 0.08, 0.03), m.dark);
      baffle.position.set(0, h / 2, 0.225);
      g.add(baffle);
      // Woofer & tweeter cones
      const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.12, 0.035, 20), m.primaryDark);
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(0, h * 0.34, 0.24);
      g.add(woofer);
      const wooferRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 8, 22), m.accent);
      wooferRing.position.set(0, h * 0.34, 0.25);
      g.add(wooferRing);

      const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.03, 18), m.metal);
      tweeter.rotation.x = Math.PI / 2;
      tweeter.position.set(0, h * 0.72, 0.24);
      g.add(tweeter);
      break;
    }

    case "divider": {
      const isFull = item.id === "divider-full";
      const h = isFull ? 1.72 : 0.96;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.96, h, 0.11), m.primary);
      panel.position.y = h / 2;
      g.add(panel);
      // Vertical architectural slats
      for (let i = -3; i <= 3; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - 0.08, 0.13), m.primaryDark);
        slat.position.set(i * 0.125, h / 2, 0);
        g.add(slat);
      }
      // Base rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.16), m.metal);
      rail.position.y = 0.03;
      g.add(rail);
      break;
    }

    case "rug": {
      const rug = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.018, 0.96), m.primary);
      rug.position.y = 0.01;
      g.add(rug);
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.76), m.accent);
      border.position.y = 0.012;
      g.add(border);
      const center = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.56), m.primaryLight);
      center.position.y = 0.014;
      g.add(center);
      applyShadows(g, false, true);
      break;
    }

    case "poster": {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.05), m.dark);
      frame.position.set(0, 0.96, -0.38);
      g.add(frame);
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.055), m.primary);
      art.position.set(0, 0.96, -0.375);
      g.add(art);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20), m.accent);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0, 0.98, -0.37);
      g.add(disc);
      break;
    }

    case "lamp": {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 16), m.metal);
      base.position.y = 0.02;
      g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.05, 10), m.metal);
      pole.position.y = 0.55;
      g.add(pole);
      const shadeMat = stdMat(primaryHex, 0.25, 0.05, {
        emissive: new THREE.Color(primaryHex),
        emissiveIntensity: 0.75
      });
      const shade =
        item.id === "lamp-cube"
          ? new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), shadeMat)
          : new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 18), shadeMat);
      shade.position.y = 1.12;
      g.add(shade);
      break;
    }

    case "plant": {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.34, 16), m.primary);
      pot.position.y = 0.17;
      g.add(pot);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), stdMat("#3f2e21", 0.9));
      soil.position.y = 0.33;
      g.add(soil);
      const leafMat = stdMat("#22c55e", 0.62, 0.02);
      const leafDark = stdMat("#15803d", 0.68, 0.02);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 7), i % 2 === 0 ? leafMat : leafDark);
        leaf.position.set(Math.cos(ang) * 0.11, 0.52 + (i % 2) * 0.08, Math.sin(ang) * 0.11);
        leaf.rotation.z = -Math.cos(ang) * 0.45;
        leaf.rotation.x = Math.sin(ang) * 0.45;
        g.add(leaf);
      }
      break;
    }
  }

  if (item.category !== "rug") {
    applyShadows(g, true, true);
  }

  if (opts?.rotation) {
    g.rotation.y = -(opts.rotation % 4) * (Math.PI / 2);
  }

  if (opts?.ghost) {
    const ghostColor = opts.ghost === "valid" ? 0x22c55e : 0xef4444;
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.material = new THREE.MeshStandardMaterial({
          color: ghostColor,
          emissive: ghostColor,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.55,
          roughness: 0.4
        });
      }
    });
  }

  return g;
}

/** Build a sculpted 3D mesh for a public venue VenueProp (speaker, lounge, bar, table, palm, lamp, plant). */
export function buildVenuePropMesh(
  prop: VenueProp,
  accentHex: string,
  venueId?: VenueId | null
): THREE.Group {
  const g = new THREE.Group();
  g.name = "vprop-" + prop.id;

  // Deterministic color/pattern variant index per furniture group so colors mix & match naturally!
  const hashKey = prop.seatGroupId ?? prop.id;
  let hash = 0;
  for (let i = 0; i < hashKey.length; i++) hash = (hash * 31 + hashKey.charCodeAt(i)) | 0;
  const variantIdx = Math.abs(hash) % 5;

  const accentMat = stdMat(accentHex, 0.35, 0.25, { emissive: new THREE.Color(accentHex), emissiveIntensity: 0.65 });
  const darkMat = stdMat("#22232b", 0.55, 0.22);
  const woodMat = stdMat("#7c4a24", 0.62, 0.06);
  const warmWoodMat = stdMat("#9b6232", 0.58, 0.06);
  const chromeMat = stdMat("#e2e8f0", 0.14, 0.92);
  const fabricTex = makeLocalFabricTexture(venueId ?? null, variantIdx);
  const patternedMat = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.78, metalness: 0.04 });

  switch (prop.kind) {
    case "speaker": {
      // Tall matte charcoal dual-driver PA speaker + angled wood-grain studio side cheeks & metallic-ring cones!
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.38, 0.60), darkMat);
      cab.position.y = 0.69;
      g.add(cab);
      // Angled wood-grain studio cheeks flanking the matte PA cabinet
      for (const sx of [-0.39, 0.39]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.56), warmWoodMat);
        cheek.position.set(sx, 0.67, -0.02);
        cheek.rotation.z = sx < 0 ? 0.03 : -0.03;
        g.add(cheek);
      }
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.66), chromeMat);
      trim.position.y = 1.40;
      g.add(trim);
      // Dual woofer/midrange cones with metallic outer rings & glowing accent rims
      for (const [wy, r] of [[0.38, 0.22], [0.92, 0.18], [1.22, 0.08]] as [number, number][]) {
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.68, 0.04, 22), stdMat("#18181b", 0.45, 0.25));
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, wy, 0.30);
        g.add(cone);
        const metalRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 24), chromeMat);
        metalRing.position.set(0, wy, 0.315);
        g.add(metalRing);
        const glowRing = new THREE.Mesh(new THREE.TorusGeometry(r + 0.022, 0.01, 8, 24), accentMat);
        glowRing.position.set(0, wy, 0.312);
        g.add(glowRing);
      }
      break;
    }

    case "lounge": {
      if (prop.seat === "lounger") {
        // Sculpted 3D Beach Chair / Sun Lounger with local patterned towel & pillow facing the stage!
        const teakMat = stdMat("#925c2e", 0.65, 0.05);
        const cushionMat = stdMat("#f8fafc", 0.78, 0.02);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 1.15), teakMat);
        frame.position.set(0, 0.24, 0.04);
        g.add(frame);
        for (const [lx, lz] of [[-0.28, -0.42], [0.28, -0.42], [-0.28, 0.48], [0.28, 0.48]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.24, 8), teakMat);
          leg.position.set(lx, 0.12, lz);
          g.add(leg);
        }
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.72), cushionMat);
        pad.position.set(0, 0.31, 0.22);
        g.add(pad);
        const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.56), teakMat);
        backFrame.position.set(0, 0.46, -0.34);
        backFrame.rotation.x = 0.68;
        g.add(backFrame);
        const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.52), cushionMat);
        backPad.position.set(0, 0.50, -0.31);
        backPad.rotation.x = 0.68;
        g.add(backPad);
        const pillow = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.46, 12), patternedMat);
        pillow.rotation.z = Math.PI / 2;
        pillow.position.set(0, 0.66, -0.46);
        g.add(pillow);
        const towel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.30), patternedMat);
        towel.position.set(0, 0.36, 0.34);
        g.add(towel);
        break;
      }

      if (prop.seat === "cabana") {
        // Shaded 3D Resort Cabana with draped canopy roof, teak posts & local-design patterned pillows!
        const teakMat = stdMat("#784824", 0.65, 0.05);
        const canopyMat = stdMat("#f8fafc", 0.85, 0.02, { side: THREE.DoubleSide });
        const mattressMat = stdMat("#f1f5f9", 0.78, 0.02);
        const isMulti = prop.multiSlot && prop.multiSlot !== "single";
        const w = isMulti ? 1.02 : 0.94;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, 0.92), teakMat);
        deck.position.y = 0.09;
        g.add(deck);
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.16, 0.82), mattressMat);
        mattress.position.set(0, 0.26, 0.02);
        g.add(mattress);
        const bolster = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.28, 0.16), patternedMat);
        bolster.position.set(0, 0.44, -0.32);
        g.add(bolster);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.10), patternedMat);
        pillow.position.set(0, 0.46, -0.18);
        pillow.rotation.x = -0.22;
        g.add(pillow);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, 1.06), canopyMat);
        roof.position.set(0, 1.98, 0);
        g.add(roof);
        const valance = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.16, 0.04), patternedMat);
        valance.position.set(0, 1.88, 0.52);
        g.add(valance);

        if (!isMulti || prop.multiSlot === "left") {
          for (const pz of [-0.46, 0.46]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.98, 10), teakMat);
            post.position.set(-w / 2 + 0.04, 0.99, pz);
            g.add(post);
          }
          const drape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.24), canopyMat);
          drape.position.set(-w / 2 + 0.06, 1.05, -0.36);
          g.add(drape);
        }
        if (!isMulti || prop.multiSlot === "right") {
          for (const pz of [-0.46, 0.46]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.98, 10), teakMat);
            post.position.set(w / 2 - 0.04, 0.99, pz);
            g.add(post);
          }
          const drape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.24), canopyMat);
          drape.position.set(w / 2 - 0.06, 1.05, -0.36);
          g.add(drape);
        }
        break;
      }

      if (prop.seat === "chrome") {
        // Sleek Chrome-Legged Lounge & Café Chair with curved upholstered local-design cushions!
        for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), chromeMat);
          leg.position.set(lx, 0.21, lz);
          g.add(leg);
        }
        // Tubular chrome frame under seat & up the backrest
        for (const sx of [-0.22, 0.22]) {
          const backTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.46, 10), chromeMat);
          backTube.position.set(sx, 0.62, -0.23);
          backTube.rotation.x = -0.14;
          g.add(backTube);
        }
        const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.09, 0.48), patternedMat);
        seatPad.position.set(0, 0.44, 0.02);
        g.add(seatPad);
        const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.30, 0.08), patternedMat);
        backPad.position.set(0, 0.72, -0.22);
        backPad.rotation.x = -0.14;
        g.add(backPad);
        break;
      }

      if (prop.seat === "bistro") {
        // Classic Slatted-Back Painted/Stained Wooden Bistro Chair in mixed colors!
        const bistroColors = ["#7c4a24", "#1e3a5f", "#991b1b", "#0f766e", "#b45309"];
        const frameMat = stdMat(bistroColors[variantIdx], 0.62, 0.05);
        for (const [lx, lz] of [[-0.20, -0.20], [0.20, -0.20], [-0.20, 0.20], [0.20, 0.20]]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.045), frameMat);
          leg.position.set(lx, 0.21, lz);
          g.add(leg);
        }
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.46), frameMat);
        seat.position.set(0, 0.43, 0);
        g.add(seat);
        const cush = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.40), patternedMat);
        cush.position.set(0, 0.47, 0.01);
        g.add(cush);
        // Vertical slatted backrest with curved top rail
        for (const sx of [-0.20, 0.20]) {
          const stile = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.50, 0.045), frameMat);
          stile.position.set(sx, 0.69, -0.21);
          g.add(stile);
        }
        for (const sx of [-0.11, 0, 0.11]) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.022), frameMat);
          slat.position.set(sx, 0.68, -0.21);
          g.add(slat);
        }
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.05), frameMat);
        topRail.position.set(0, 0.93, -0.21);
        g.add(topRail);
        break;
      }

      if (prop.seat === "ottoman") {
        // Square Padded Ottoman on dark wood plinth with local patterned upholstery!
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.56), darkMat);
        plinth.position.y = 0.05;
        g.add(plinth);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.62), patternedMat);
        pad.position.y = 0.23;
        g.add(pad);
        const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), accentMat);
        tuft.position.y = 0.365;
        g.add(tuft);
        break;
      }

      if (prop.seat === "pouf") {
        // Textured Woven Round Pouf with local cultural fabric!
        const pouf = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.30, 20), patternedMat);
        pouf.position.y = 0.16;
        g.add(pouf);
        const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), patternedMat);
        topCap.scale.y = 0.32;
        topCap.position.y = 0.27;
        g.add(topCap);
        const seam = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.015, 8, 22), warmWoodMat);
        seam.rotation.x = Math.PI / 2;
        seam.position.y = 0.18;
        g.add(seam);
        break;
      }

      // Wood-Frame Patterned Sofas & Booths (warm timber base/back frame + lush local-design cushions!)
      const isMulti = prop.multiSlot && prop.multiSlot !== "single";
      const w = isMulti ? 1.0 : 0.86;

      // Solid warm timber frame base & legs
      const woodBase = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, 0.76), warmWoodMat);
      woodBase.position.y = 0.14;
      g.add(woodBase);
      const woodBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.56, 0.08), warmWoodMat);
      woodBack.position.set(0, 0.46, -0.34);
      g.add(woodBack);

      // Lush patterned seat & backrest cushions using local cultural textile!
      const seatCush = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.15, 0.64), patternedMat);
      seatCush.position.set(0, 0.30, 0.04);
      g.add(seatCush);

      const backCush = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, 0.38, 0.14), patternedMat);
      backCush.position.set(0, 0.52, -0.24);
      backCush.rotation.x = -0.10;
      g.add(backCush);

      // Warm sculpted timber armrests on outer edges
      if (!isMulti || prop.multiSlot === "left") {
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.74), woodMat);
        armL.position.set(-w / 2 + 0.05, 0.36, 0);
        g.add(armL);
      }
      if (!isMulti || prop.multiSlot === "right") {
        const armR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.74), woodMat);
        armR.position.set(w / 2 - 0.05, 0.36, 0);
        g.add(armR);
      }

      const led = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.025, 0.04), accentMat);
      led.position.set(0, 0.04, 0.38);
      g.add(led);
      break;
    }

    case "bar": {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.88, 0.68), darkMat);
      counter.position.y = 0.44;
      g.add(counter);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.76), warmWoodMat);
      top.position.y = 0.90;
      g.add(top);
      const neon = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.04, 0.04), accentMat);
      neon.position.set(0, 0.76, 0.35);
      g.add(neon);
      break;
    }

    case "table": {
      // Long Wood-Framed Inlaid Table with rectangular timber legs & colorful patterned/tiled inlaid top!
      for (const [lx, lz] of [[-0.42, -0.22], [0.42, -0.22], [-0.42, 0.22], [0.42, 0.22]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.50, 0.06), warmWoodMat);
        leg.position.set(lx, 0.25, lz);
        g.add(leg);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.56), warmWoodMat);
      frame.position.y = 0.52;
      g.add(frame);
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.02, 0.42), patternedMat);
      inlay.position.y = 0.56;
      g.add(inlay);
      break;
    }

    case "palm": {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.20, 0.36, 14), stdMat("#78350f", 0.75));
      pot.position.y = 0.18;
      g.add(pot);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.85, 10), stdMat("#854d0e", 0.85));
      trunk.position.set(0.04, 1.15, 0);
      trunk.rotation.z = -0.08;
      g.add(trunk);
      const frondMat = stdMat("#16a34a", 0.65, 0.03);
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.92), frondMat);
        frond.position.set(0.10 + Math.sin(ang) * 0.42, 2.02, Math.cos(ang) * 0.42);
        frond.rotation.y = ang;
        frond.rotation.x = 0.35;
        g.add(frond);
      }
      break;
    }

    case "lamp": {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.06, 16), darkMat);
      base.position.y = 0.03;
      g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 10), chromeMat);
      pole.position.y = 0.80;
      g.add(pole);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), accentMat);
      orb.position.y = 1.62;
      g.add(orb);
      break;
    }

    case "plant": {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 16), darkMat);
      pot.position.y = 0.19;
      g.add(pot);
      const leafMat = stdMat("#16a34a", 0.62);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 7), leafMat);
        leaf.position.set(Math.cos(ang) * 0.12, 0.58, Math.sin(ang) * 0.12);
        leaf.rotation.z = -Math.cos(ang) * 0.42;
        leaf.rotation.x = Math.sin(ang) * 0.42;
        g.add(leaf);
      }
      break;
    }
  }

  if (prop.facing) {
    g.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
  }
  applyShadows(g, true, true);
  return g;
}
