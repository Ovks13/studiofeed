import * as THREE from "three";
import { Direction8, FurnitureItem, FurnitureStyle, VenueId } from "@studiofeed/shared";
import { makeLocalFabricTexture } from "./VenueCultureBuilder";
import { VenueProp } from "../data/WorldLayouts";
import { direction8ToWorldYaw } from "./ThreeAuraBuilder";
import { addFurnitureContactShadow, stylizeGroupToIllustratedCel } from "./IllustratedCelStyle";
import { markPlant, markPlantBase } from "./PlantDetail";
import {
  getBrushedMetalTexture,
  getFabricWeaveTexture,
  getGlassReflectionTexture,
  getSharedBumpMap,
  getWoodGrainTexture
} from "./ProceduralTextures";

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
  const fabricBump = getSharedBumpMap("fabric");
  const woodBump = getSharedBumpMap("wood");
  const metalBump = getSharedBumpMap("metal");
  return {
    primary: stdMat("#ffffff", style === "modern" ? 0.55 : 0.76, style === "modern" ? 0.12 : 0.03, {
      map: getFabricWeaveTexture(primaryHex),
      bumpMap: fabricBump,
      bumpScale: 0.024
    }),
    primaryDark: stdMat("#ffffff", 0.78, 0.04, {
      map: getFabricWeaveTexture(darken(primaryHex, 0.74)),
      bumpMap: fabricBump,
      bumpScale: 0.024
    }),
    primaryLight: stdMat("#ffffff", 0.72, 0.03, {
      map: getFabricWeaveTexture(lighten(primaryHex, 0.22)),
      bumpMap: fabricBump,
      bumpScale: 0.020
    }),
    accent: stdMat(accentHex, 0.5, 0.18),
    wood: stdMat("#ffffff", 0.62, 0.05, {
      map: getWoodGrainTexture(woodColor),
      bumpMap: woodBump,
      bumpScale: 0.028
    }),
    metal: stdMat("#ffffff", 0.25, 0.85, {
      map: getBrushedMetalTexture(metalColor),
      bumpMap: metalBump,
      bumpScale: 0.018
    }),
    dark: stdMat("#111827", 0.55, 0.2, { bumpMap: metalBump, bumpScale: 0.012 }),
    glass: stdMat("#ffffff", 0.12, 0.35, {
      map: getGlassReflectionTexture("#bae6fd"),
      transparent: true,
      opacity: 0.54
    }),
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

const STUDIO_ESSENTIAL_IDS = new Set([
  "gear-rack-tech",
  "sampler-vinyl-rack",
  "monitor-speakers",
  "mic-stand-studio",
  "cables-wires",
  "oscilloscope-monitor",
  "lamp-studio-desk",
  "cd-stack-blank"
]);

/** Original StudioFeed Studio Essentials pieces for the Online Catalogue. */
function buildStudioEssential(g: THREE.Group, item: FurnitureItem, primaryHex: string, accentHex: string) {
  const m = styleMaterials(item.style, primaryHex, accentHex);
  const glow = (hex: string, intensity = 1.0) =>
    stdMat(hex, 0.25, 0.1, { emissive: new THREE.Color(hex), emissiveIntensity: intensity });
  switch (item.id) {
    case "gear-rack-tech": {
      // Tall rack cabinet with stacked rack units, knobs and glowing LED meters
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.2, 0.5), m.primary);
      cab.position.y = 0.6;
      g.add(cab);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.1, 0.02), m.dark);
      face.position.set(0, 0.62, 0.255);
      g.add(face);
      for (let i = 0; i < 6; i++) {
        const y = 0.16 + i * 0.18;
        const unit = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.025), i % 2 ? m.primaryDark : stdMat("#1e293b", 0.5, 0.4));
        unit.position.set(0, y, 0.27);
        g.add(unit);
        for (let k = 0; k < 3; k++) {
          const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), m.metal);
          knob.rotation.x = Math.PI / 2;
          knob.position.set(-0.16 + k * 0.06, y, 0.29);
          g.add(knob);
        }
        const meter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.01), glow(i % 3 === 0 ? "#f43f5e" : i % 3 === 1 ? "#22c55e" : accentHex, 0.9));
        meter.position.set(0.11, y, 0.29);
        g.add(meter);
      }
      break;
    }
    case "sampler-vinyl-rack": {
      // Wooden crate rack with rows of vinyl records and a sampler on top
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.62, 0.42), m.primary);
      body.position.y = 0.31;
      g.add(body);
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.035, 0.46), m.primaryDark);
      shelf.position.y = 0.3;
      g.add(shelf);
      const vinylCols = ["#111827", "#1f2937", "#0b1120"];
      for (const row of [0, 1]) {
        for (let i = 0; i < 9; i++) {
          const rec = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.25, 0.34), stdMat(vinylCols[i % 3], 0.4, 0.1));
          rec.position.set(-0.33 + i * 0.08, row === 0 ? 0.15 : 0.45, 0.02);
          rec.rotation.z = i === 4 ? 0.12 : 0;
          g.add(rec);
          const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.02), stdMat(i % 2 ? accentHex : "#f8fafc", 0.6));
          sleeve.position.set(-0.33 + i * 0.08, row === 0 ? 0.15 : 0.45, 0.18);
          g.add(sleeve);
        }
      }
      const sampler = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.34), m.dark);
      sampler.position.set(0, 0.66, 0);
      g.add(sampler);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.08), glow(accentHex, 0.55));
        pad.position.set(-0.16 + c * 0.1, 0.7, -0.06 + r * 0.11);
        g.add(pad);
      }
      break;
    }
    case "monitor-speakers": {
      // Pair of near-field studio monitors on slim stands
      for (const s of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.025, 14), m.dark);
        base.position.set(s * 0.27, 0.012, 0);
        g.add(base);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.62, 10), m.metal);
        pole.position.set(s * 0.27, 0.32, 0);
        g.add(pole);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), m.primary);
        cab.position.set(s * 0.27, 0.82, 0);
        g.add(cab);
        const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.35, 0.015), m.dark);
        baffle.position.set(s * 0.27, 0.82, 0.132);
        g.add(baffle);
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.02, 18), stdMat(accentHex, 0.45, 0.2));
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(s * 0.27, 0.76, 0.145);
        g.add(woofer);
        const tweeter = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), m.metal);
        tweeter.position.set(s * 0.27, 0.93, 0.14);
        g.add(tweeter);
      }
      break;
    }
    case "mic-stand-studio": {
      // Tripod boom mic stand with studio microphone and shock mount
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), m.dark);
        leg.position.set(Math.cos(a) * 0.14, 0.07, Math.sin(a) * 0.14);
        leg.rotation.z = Math.cos(a) * 1.15;
        leg.rotation.x = -Math.sin(a) * 1.15;
        g.add(leg);
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.25, 10), m.metal);
      pole.position.y = 0.64;
      g.add(pole);
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), m.metal);
      boom.position.set(0.16, 1.25, 0);
      boom.rotation.z = Math.PI / 2 - 0.35;
      g.add(boom);
      const shock = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 18), m.dark);
      shock.position.set(0.38, 1.2, 0);
      g.add(shock);
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.16, 14), m.dark);
      mic.position.set(0.38, 1.2, 0);
      g.add(mic);
      const grille = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), stdMat(accentHex, 0.35, 0.7));
      grille.position.set(0.38, 1.29, 0);
      g.add(grille);
      break;
    }
    case "cables-wires": {
      // Coiled cables and loose wires lying on the studio floor
      const cols = [primaryHex, accentHex, "#111827", "#e2e8f0"];
      for (let i = 0; i < 4; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.035, 0.018, 8, 28), stdMat(cols[i % cols.length], 0.55, 0.05));
        coil.rotation.x = Math.PI / 2;
        coil.position.set(-0.08, 0.02 + i * 0.03, -0.04);
        g.add(coil);
      }
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 0.02, 0.05),
        new THREE.Vector3(0.3, 0.02, 0.2),
        new THREE.Vector3(0.42, 0.02, -0.05),
        new THREE.Vector3(0.25, 0.02, -0.3),
        new THREE.Vector3(0.05, 0.02, -0.36)
      ]);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.014, 8, false), stdMat(accentHex, 0.5));
      g.add(wire);
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), m.metal);
      plug.rotation.x = Math.PI / 2;
      plug.position.set(0.05, 0.02, -0.4);
      g.add(plug);
      break;
    }
    case "oscilloscope-monitor": {
      // Retro TV-style monitor on a low stand with glowing waveform
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.4), m.wood);
      stand.position.y = 0.18;
      g.add(stand);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.44), m.primary);
      body.position.y = 0.61;
      g.add(body);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.02), m.dark);
      bezel.position.set(-0.05, 0.62, 0.225);
      g.add(bezel);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.32), stdMat("#052e16", 0.2, 0.1, { emissive: new THREE.Color("#064e3b"), emissiveIntensity: 0.8 }));
      screen.position.set(-0.05, 0.62, 0.237);
      g.add(screen);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        pts.push(new THREE.Vector3(-0.26 + t * 0.42, 0.62 + Math.sin(t * Math.PI * 4) * 0.09, 0.241));
      }
      const wave = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.006, 6, false), glow(accentHex, 1.4));
      g.add(wave);
      for (let i = 0; i < 3; i++) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), m.metal);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(0.27, 0.72 - i * 0.1, 0.23);
        g.add(knob);
      }
      break;
    }
    case "lamp-studio-desk": {
      // Premium adjustable studio floor lamp with angled shade
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 18), m.metal);
      base.position.y = 0.02;
      g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.15, 10), m.primary);
      pole.position.y = 0.6;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), m.primary);
      arm.position.set(0.12, 1.2, 0);
      arm.rotation.z = -1.0;
      g.add(arm);
      const shadeMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.22, 18, 1, true),
        stdMat(primaryHex, 0.35, 0.3, { side: THREE.DoubleSide })
      );
      shadeMesh.position.set(0.28, 1.1, 0);
      shadeMesh.rotation.z = 0.5;
      g.add(shadeMesh);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), glow(accentHex, 1.3));
      bulb.position.set(0.31, 1.04, 0);
      g.add(bulb);
      break;
    }
    case "cd-stack-blank": {
      // Stack of blank CDs with iridescent edges
      for (let i = 0; i < 10; i++) {
        const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.014, 28), stdMat(i % 2 ? primaryHex : lighten(primaryHex, 0.15), 0.2, 0.6));
        cd.position.set((i % 3) * 0.006 - 0.006, 0.008 + i * 0.015, ((i * 7) % 3) * 0.005 - 0.005);
        g.add(cd);
        const edge = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.004, 6, 28), stdMat(i % 3 === 0 ? accentHex : i % 3 === 1 ? "#67e8f9" : "#f9a8d4", 0.2, 0.5));
        edge.rotation.x = Math.PI / 2;
        edge.position.copy(cd.position);
        g.add(edge);
      }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 18), stdMat("#f8fafc", 0.4));
      top.position.y = 0.008 + 10 * 0.015;
      g.add(top);
      break;
    }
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

  if (STUDIO_ESSENTIAL_IDS.has(item.id)) {
    buildStudioEssential(g, item, primaryHex, accentHex);
  } else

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
      if (item.id === "couch-plush-modular") {
        // Chunky marshmallow modular lounge sofa with rounded puffy cushions & glossy highlights
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.88), m.dark);
        plinth.position.set(0, 0.07, 0);
        g.add(plinth);
        for (const cx of [-0.56, 0, 0.56]) {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.74), m.primary);
          seat.position.set(cx, 0.28, 0.06);
          g.add(seat);
          const gloss = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.03, 0.14),
            stdMat("#ffffff", 0.2, 0, { transparent: true, opacity: 0.42 })
          );
          gloss.position.set(cx, 0.43, 0.22);
          g.add(gloss);
          const backCush = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.26), m.primaryLight);
          backCush.position.set(cx, 0.58, -0.26);
          g.add(backCush);
          const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 10), m.accent);
          topPipe.rotation.z = Math.PI / 2;
          topPipe.position.set(cx, 0.83, -0.26);
          g.add(topPipe);
        }
        // Puffy rounded armrests
        for (const ax of [-0.90, 0.90]) {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.82, 12), m.primaryDark);
          arm.rotation.x = Math.PI / 2;
          arm.position.set(ax, 0.44, 0);
          g.add(arm);
        }
        break;
      }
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
      if (item.id === "lamp-lava") {
        // Chunky glowing lava lamp with animated floating blobs (stackable on tables!)
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.15, 0.14, 14), m.metal);
        base.position.y = 0.07;
        g.add(base);
        const liquidMat = stdMat(primaryHex, 0.15, 0.05, {
          emissive: new THREE.Color(primaryHex),
          emissiveIntensity: 0.72,
          transparent: true,
          opacity: 0.76
        });
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.115, 0.36, 16), liquidMat);
        bottle.position.y = 0.32;
        g.add(bottle);
        const blobMat = stdMat(accentHex, 0.2, 0.05, {
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.95
        });
        const blobSpecs: [number, number, number, number][] = [
          [0.048, 0, 0.24, 0],
          [0.038, 0.025, 0.34, -0.015],
          [0.032, -0.02, 0.42, 0.018]
        ];
        blobSpecs.forEach(([r, bx, by, bz], idx) => {
          const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), blobMat);
          blob.position.set(bx, by, bz);
          blob.userData.lavaBlob = idx + 1;
          blob.userData.lavaBaseY = by;
          g.add(blob);
        });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.09, 14), m.metal);
        cap.position.y = 0.54;
        g.add(cap);
        const gloss = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.24, 0.022),
          stdMat("#ffffff", 0.1, 0, { transparent: true, opacity: 0.65 })
        );
        gloss.position.set(-0.045, 0.33, 0.075);
        g.add(gloss);
        break;
      }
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
      // Chibi illustrated potted plants & blooming flowers (custom pot color via m.primary)
      const soilMat = stdMat("#5a3b26", 0.92);
      const stemMat = stdMat("#4e7c3e", 0.72);
      const leafLight = stdMat("#82c263", 0.58);
      const leafMid = stdMat("#569b48", 0.62);
      const leafDark = stdMat("#356d38", 0.66);
      const potRimMat = m.primary;
      const isBulbPot =
        item.id === "plant-monstera-pot" ||
        item.id === "plant-trailing-ivy" ||
        item.id === "plant-string-pearls" ||
        item.id === "plant-daisy-planter";

      const potH = isBulbPot ? 0.30 : 0.34;
      if (isBulbPot) {
        // Cozy rounded footed ceramic pot
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), m.primary);
        bulb.scale.set(1.0, 0.76, 1.0);
        bulb.position.y = 0.17;
        g.add(bulb);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.06, 16), potRimMat);
        rim.position.y = 0.30;
        g.add(rim);
        // Cute little ceramic feet
        for (let fi = 0; fi < 4; fi++) {
          const fa = (fi / 4) * Math.PI * 2 + Math.PI / 4;
          const foot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), m.primary);
          foot.position.set(Math.cos(fa) * 0.12, 0.032, Math.sin(fa) * 0.12);
          g.add(foot);
        }
      } else {
        // Classic tapered terracotta / glazed pot with lip
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.145, potH, 16), m.primary);
        pot.position.y = potH / 2;
        g.add(pot);
        const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.215, 0.065, 16), potRimMat);
        lip.position.y = potH - 0.01;
        g.add(lip);
      }
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.035, 14), soilMat);
      soil.position.y = potH + 0.01;
      g.add(soil);
      markPlantBase(g);
      markPlant(g, "pot");

      const baseY = potH + 0.02;
      if (item.id === "plant-monstera-pot") {
        // Split-leaf Monstera: arched stems + broad heart/oval leaves with central rib
        const specs: [number, number, number, number][] = [
          [-0.17, 0.26, -0.05, 0.22],
          [0.16, 0.30, 0.04, 0.24],
          [0.02, 0.36, -0.14, 0.23],
          [-0.08, 0.20, 0.15, 0.18],
          [0.12, 0.19, 0.14, 0.17]
        ];
        specs.forEach(([lx, ly, lz, r], idx) => {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, ly + 0.04, 8), stemMat);
          stem.position.set(lx * 0.45, baseY + ly * 0.45, lz * 0.45);
          stem.rotation.z = -lx * 1.4;
          stem.rotation.x = lz * 1.4;
          g.add(stem);
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), idx % 2 === 0 ? leafMid : leafLight);
          leaf.scale.set(1.05, 0.16, 0.88);
          leaf.position.set(lx, baseY + ly, lz);
          leaf.rotation.set(lz * 1.5, idx * 1.2, -lx * 1.6);
          g.add(leaf);
        });
      } else if (item.id === "plant-fiddle-fig") {
        // Fiddle-Leaf Fig: woody trunk + broad upright violin-shaped leaves
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.42, 10), stdMat("#6b4428", 0.82));
        trunk.position.y = baseY + 0.19;
        g.add(trunk);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + 0.3;
          const tier = i < 4 ? 0.24 : 0.40;
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), i % 2 === 0 ? leafDark : leafMid);
          leaf.scale.set(0.88, 0.14, 1.28);
          leaf.position.set(Math.cos(a) * 0.16, baseY + tier, Math.sin(a) * 0.16);
          leaf.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
          g.add(leaf);
        }
        const topLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), leafLight);
        topLeaf.scale.set(0.85, 0.16, 1.15);
        topLeaf.position.set(0, baseY + 0.46, 0);
        g.add(topLeaf);
      } else if (item.id === "plant-trailing-ivy") {
        // Trailing Ivy: bushy crown + 4 cascading ivy vines spilling over the pot rim
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const r = i % 2 === 0 ? 0.13 : 0.08;
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), i % 2 === 0 ? leafMid : leafLight);
          puff.scale.set(1.1, 0.65, 1.1);
          puff.position.set(Math.cos(a) * r, baseY + 0.09 + (i % 3) * 0.04, Math.sin(a) * r);
          g.add(puff);
        }
        for (let v = 0; v < 4; v++) {
          const va = (v / 4) * Math.PI * 2 + 0.45;
          for (let s = 0; s < 4; s++) {
            const dist = 0.21 + s * 0.045;
            const drop = baseY + 0.04 - s * 0.068;
            const lf = new THREE.Mesh(new THREE.SphereGeometry(0.055 - s * 0.006, 8, 8), s % 2 === 0 ? leafLight : leafDark);
            lf.scale.set(1.15, 0.35, 1.0);
            lf.position.set(Math.cos(va) * dist, Math.max(0.06, drop), Math.sin(va) * dist);
            g.add(lf);
          }
        }
      } else if (item.id === "plant-aloe-succulent") {
        // Aloe Vera spiky blades + rosy pastel echeveria succulent rosette
        const aloeMat = stdMat("#74b86a", 0.56);
        const roseTip = stdMat("#e89a9e", 0.6);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const blade = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.36 + (i % 2) * 0.08, 6), i % 2 === 0 ? aloeMat : leafMid);
          blade.position.set(-0.04 + Math.cos(a) * 0.07, baseY + 0.16, -0.02 + Math.sin(a) * 0.07);
          blade.rotation.z = -Math.cos(a) * 0.42;
          blade.rotation.x = Math.sin(a) * 0.42;
          g.add(blade);
        }
        // Small rosy echeveria tucked in front-right
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * Math.PI * 2;
          const pet = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), r % 2 === 0 ? leafLight : roseTip);
          pet.scale.set(1.2, 0.55, 0.85);
          pet.position.set(0.09 + Math.cos(a) * 0.045, baseY + 0.045, 0.07 + Math.sin(a) * 0.045);
          g.add(pet);
        }
      } else if (item.id === "plant-string-pearls") {
        // String of Pearls: mound of glossy green beads + 6 cascading pearl strands
        const pearlMat = stdMat("#83c95b", 0.42);
        const pearlDark = stdMat("#5a9c3e", 0.48);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const rad = (i % 3) * 0.052 + 0.03;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), i % 2 === 0 ? pearlMat : pearlDark);
          b.position.set(Math.cos(a) * rad, baseY + 0.05 + (2 - (i % 3)) * 0.022, Math.sin(a) * rad);
          g.add(b);
        }
        for (let s = 0; s < 6; s++) {
          const sa = (s / 6) * Math.PI * 2 + 0.25;
          for (let k = 0; k < 5; k++) {
            const dist = 0.205 + k * 0.022;
            const py = Math.max(0.05, baseY + 0.02 - k * 0.056);
            const bead = new THREE.Mesh(new THREE.SphereGeometry(0.034 - k * 0.002, 8, 8), k % 2 === 0 ? pearlMat : pearlDark);
            bead.position.set(Math.cos(sa) * dist, py, Math.sin(sa) * dist);
            g.add(bead);
          }
        }
      } else if (item.id === "plant-tulips-pot") {
        // Blooming Tulips: upright lance leaves + 4 cup-shaped coral/blush/cream tulips
        const tulipCols = ["#fb7185", "#fda4af", "#fde68a", "#fb923c"];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.30, 6), i % 2 === 0 ? leafMid : leafLight);
          blade.position.set(Math.cos(a) * 0.09, baseY + 0.13, Math.sin(a) * 0.09);
          blade.rotation.z = -Math.cos(a) * 0.28;
          blade.rotation.x = Math.sin(a) * 0.28;
          g.add(blade);
        }
        const blooms: [number, number, number][] = [
          [-0.08, 0.34, 0.03],
          [0.08, 0.32, -0.04],
          [0.0, 0.40, -0.02],
          [0.02, 0.29, 0.09]
        ];
        blooms.forEach(([bx, by, bz], idx) => {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, by, 8), stemMat);
          st.position.set(bx * 0.6, baseY + by * 0.5, bz * 0.6);
          g.add(st);
          const cup = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), stdMat(tulipCols[idx % tulipCols.length], 0.48));
          cup.scale.set(0.88, 1.25, 0.88);
          cup.position.set(bx, baseY + by + 0.03, bz);
          g.add(cup);
        });
      } else if (item.id === "plant-daisy-planter") {
        // Sunny Daisies: crisp white 6-petal daisies with golden centers
        const whitePet = stdMat("#fffdf5", 0.5);
        const goldCtr = stdMat("#facc15", 0.45);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const lf = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), leafMid);
          lf.position.set(Math.cos(a) * 0.1, baseY + 0.09, Math.sin(a) * 0.1);
          lf.rotation.z = -Math.cos(a) * 0.5;
          lf.rotation.x = Math.sin(a) * 0.5;
          g.add(lf);
        }
        const daisySpots: [number, number, number][] = [
          [-0.09, 0.30, 0.05],
          [0.09, 0.32, -0.05],
          [0.0, 0.39, 0.0],
          [0.06, 0.25, 0.09]
        ];
        daisySpots.forEach(([dx, dy, dz]) => {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, dy, 8), stemMat);
          st.position.set(dx * 0.65, baseY + dy * 0.5, dz * 0.65);
          g.add(st);
          const head = new THREE.Group();
          head.position.set(dx, baseY + dy + 0.02, dz);
          const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), goldCtr);
          ctr.scale.set(1, 0.6, 1);
          head.add(ctr);
          for (let p = 0; p < 6; p++) {
            const pa = (p / 6) * Math.PI * 2;
            const pet = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), whitePet);
            pet.scale.set(1.25, 0.35, 0.72);
            pet.position.set(Math.cos(pa) * 0.055, 0, Math.sin(pa) * 0.055);
            pet.rotation.y = -pa;
            head.add(pet);
          }
          g.add(head);
        });
      } else if (item.id === "plant-coral-blossom") {
        // Coral Blossoms: lush rounded leaf cushion + 5 clusters of coral/peach blossoms
        const coralA = stdMat("#fb7185", 0.5);
        const coralB = stdMat("#fb923c", 0.5);
        const goldCtr = stdMat("#fde047", 0.45);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const lf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), i % 2 === 0 ? leafMid : leafDark);
          lf.scale.set(1.15, 0.42, 1.0);
          lf.position.set(Math.cos(a) * 0.12, baseY + 0.10, Math.sin(a) * 0.12);
          g.add(lf);
        }
        const blossoms: [number, number, number][] = [
          [-0.10, 0.25, 0.06],
          [0.10, 0.27, -0.05],
          [0.0, 0.35, -0.02],
          [-0.04, 0.28, -0.10],
          [0.07, 0.22, 0.10]
        ];
        blossoms.forEach(([bx, by, bz], idx) => {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, by, 8), stemMat);
          st.position.set(bx * 0.65, baseY + by * 0.5, bz * 0.65);
          g.add(st);
          const head = new THREE.Group();
          head.position.set(bx, baseY + by + 0.02, bz);
          const mat = idx % 2 === 0 ? coralA : coralB;
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2;
            const pet = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mat);
            pet.scale.set(1.1, 0.45, 0.9);
            pet.position.set(Math.cos(pa) * 0.044, 0, Math.sin(pa) * 0.044);
            head.add(pet);
          }
          const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), goldCtr);
          ctr.position.y = 0.012;
          head.add(ctr);
          g.add(head);
        });
      } else {
        // Existing studio plants (plant-retro, plant-mid, plant-modern)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 7), i % 2 === 0 ? leafMid : leafDark);
          leaf.position.set(Math.cos(ang) * 0.11, baseY + 0.19 + (i % 2) * 0.08, Math.sin(ang) * 0.11);
          leaf.rotation.z = -Math.cos(ang) * 0.45;
          leaf.rotation.x = Math.sin(ang) * 0.45;
          g.add(leaf);
        }
      }
      break;
    }

    case "arcade": {
      // Chunky Glowing Retro Arcade Cabinet
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.66), m.primary);
      cab.position.set(0, 0.69, -0.04);
      g.add(cab);
      // Side trim stripes
      for (const sx of [-0.39, 0.39]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.32, 0.68), m.accent);
        stripe.position.set(sx, 0.69, -0.04);
        g.add(stripe);
      }
      // Glowing marquee top
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.22, 0.16),
        stdMat(accentHex, 0.2, 0.1, { emissive: new THREE.Color(accentHex), emissiveIntensity: 0.95 })
      );
      marquee.position.set(0, 1.28, 0.28);
      g.add(marquee);
      // Angled animated glowing CRT screen
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.46, 0.08), m.dark);
      bezel.position.set(0, 0.94, 0.24);
      bezel.rotation.x = -0.22;
      g.add(bezel);
      const crtMat = stdMat("#22d3ee", 0.15, 0.1, {
        emissive: new THREE.Color("#22d3ee"),
        emissiveIntensity: 0.95
      });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.06), crtMat);
      screen.position.set(0, 0.94, 0.27);
      screen.rotation.x = -0.22;
      screen.userData.animatedArcadeScreen = true;
      g.add(screen);
      // Control deck + joystick + bright buttons
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.32), m.primaryDark);
      deck.position.set(0, 0.64, 0.32);
      g.add(deck);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.10, 8), m.metal);
      stick.position.set(-0.18, 0.74, 0.36);
      g.add(stick);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), stdMat("#ef4444", 0.25));
      knob.position.set(-0.18, 0.80, 0.36);
      g.add(knob);
      const btnCols = ["#fbbf24", "#ec4899", "#22c55e", "#38bdf8"];
      btnCols.forEach((bc, bi) => {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 10), stdMat(bc, 0.25));
        btn.position.set(0.04 + bi * 0.08, 0.71, 0.35 + (bi % 2) * 0.04);
        g.add(btn);
      });
      // Coin door glow
      const coinDoor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.05), m.dark);
      coinDoor.position.set(0, 0.32, 0.30);
      g.add(coinDoor);
      const coinSlot = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.05, 0.06),
        stdMat("#f97316", 0.2, 0, { emissive: new THREE.Color("#f97316"), emissiveIntensity: 0.9 })
      );
      coinSlot.position.set(0, 0.34, 0.31);
      g.add(coinSlot);
      break;
    }

    case "cooler": {
      // Chunky Customizable Drink Cooler with colorful cans inside
      const feet = [[-0.28, -0.20], [0.28, -0.20], [-0.28, 0.20], [0.28, 0.20]] as [number, number][];
      addLegs(g, feet, 0.14, m.dark, false, 0.04, 0.035);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.56, 0.56), m.primary);
      body.position.set(0, 0.42, 0);
      g.add(body);
      // Glossy top rim & open-display glass lid
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.60), stdMat("#f8fafc", 0.25));
      rim.position.set(0, 0.72, 0);
      g.add(rim);
      const iceBed = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.06, 0.46), stdMat("#bae6fd", 0.18));
      iceBed.position.set(0, 0.74, 0);
      g.add(iceBed);
      const canCols = ["#ef4444", "#fbbf24", "#22c55e", "#38bdf8", "#ec4899", "#a855f7"];
      canCols.forEach((cc, ci) => {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.16, 10), stdMat(cc, 0.22, 0.25));
        can.position.set(-0.22 + (ci % 3) * 0.22, 0.80, ci < 3 ? -0.09 : 0.09);
        g.add(can);
      });
      // Front badge & LED accent bar
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.14, 0.04),
        stdMat(accentHex, 0.25, 0.1, { emissive: new THREE.Color(accentHex), emissiveIntensity: 0.55 })
      );
      badge.position.set(0, 0.44, 0.29);
      g.add(badge);
      break;
    }

    case "vinyl-shelf": {
      // Chunky Walnut Vinyl Record Shelf packed with colorful record sleeves + top deck
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.48), m.primary);
      frame.position.set(0, 0.44, 0);
      g.add(frame);
      const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.44), m.dark);
      cavity.position.set(0, 0.26, 0.04);
      g.add(cavity);
      const cavityTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.30, 0.44), m.dark);
      cavityTop.position.set(0, 0.64, 0.04);
      g.add(cavityTop);
      const sleeveCols = ["#ef4444", "#fbbf24", "#22c55e", "#38bdf8", "#ec4899", "#a855f7", "#f97316", "#14b8a6"];
      for (let i = 0; i < 8; i++) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.36), stdMat(sleeveCols[i], 0.45));
        sl.position.set(-0.30 + i * 0.085, 0.26, 0.06);
        sl.rotation.z = (i % 3 === 0) ? 0.08 : -0.04;
        g.add(sl);
      }
      for (let i = 0; i < 6; i++) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.36), stdMat(sleeveCols[(i + 3) % 8], 0.45));
        sl.position.set(-0.26 + i * 0.10, 0.63, 0.06);
        sl.rotation.z = (i % 2 === 0) ? -0.06 : 0.05;
        g.add(sl);
      }
      // Top vinyl player platter
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.38), m.dark);
      deck.position.set(-0.08, 0.91, 0);
      g.add(deck);
      const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 18), stdMat("#111827", 0.2, 0.4));
      vinyl.position.set(-0.12, 0.95, 0);
      g.add(vinyl);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), m.accent);
      label.position.set(-0.12, 0.955, 0);
      g.add(label);
      break;
    }

    case "neon-art": {
      // Chunky Neon Music-Note & Equalizer Wall Art
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.08), m.dark);
      plaque.position.set(0, 1.38, -0.34);
      g.add(plaque);
      const neonPrimary = stdMat(primaryHex, 0.15, 0.1, {
        emissive: new THREE.Color(primaryHex),
        emissiveIntensity: 1.05
      });
      const neonAccent = stdMat(accentHex, 0.15, 0.1, {
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 1.05
      });
      // Glowing music note (stem + head + flag)
      const noteHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), neonPrimary);
      noteHead.scale.set(1.2, 0.85, 0.6);
      noteHead.position.set(-0.24, 1.24, -0.28);
      g.add(noteHead);
      const noteStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.30, 0.04), neonPrimary);
      noteStem.position.set(-0.18, 1.39, -0.28);
      g.add(noteStem);
      const noteBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.04), neonPrimary);
      noteBeam.position.set(-0.12, 1.53, -0.28);
      noteBeam.rotation.z = -0.18;
      g.add(noteBeam);
      // 4 animated glowing equalizer bars
      for (let i = 0; i < 4; i++) {
        const barH = 0.14 + (i % 3) * 0.08;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, barH, 0.04), i % 2 === 0 ? neonAccent : neonPrimary);
        bar.position.set(0.02 + i * 0.10, 1.20 + barH / 2, -0.28);
        bar.userData.neonEqBar = i + 1;
        bar.userData.neonBaseY = 1.20;
        bar.userData.neonBaseH = barH;
        g.add(bar);
      }
      break;
    }

    case "dance-tile": {
      // Walkable Light-Up Pulsing LED Dance Tile (beat-synced!)
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.96), m.dark);
      frame.position.y = 0.025;
      g.add(frame);
      const glowMat = stdMat(primaryHex, 0.18, 0.1, {
        emissive: new THREE.Color(primaryHex),
        emissiveIntensity: 0.82
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.055, 0.84), glowMat);
      pad.position.y = 0.032;
      pad.userData.danceTile = true;
      pad.userData.dancePrimary = primaryHex;
      pad.userData.danceAccent = accentHex;
      g.add(pad);
      const center = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.06, 0.42),
        stdMat(accentHex, 0.15, 0.1, { emissive: new THREE.Color(accentHex), emissiveIntensity: 0.95 })
      );
      center.position.y = 0.036;
      center.userData.danceTileCore = true;
      g.add(center);
      break;
    }
  }

  if (item.category !== "rug" && item.category !== "dance-tile") {
    applyShadows(g, true, true);
  }

  if (opts?.rotation) {
    g.rotation.y = -(opts.rotation % 4) * (Math.PI / 2);
  }

  if (!opts?.ghost) {
    stylizeGroupToIllustratedCel(g, { mode: "furniture" });
    addFurnitureContactShadow(g);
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

      if (prop.seat === "bench") {
        // Illustrated chibi airport terminal gate bench (beam-mounted ergonomic seats + chrome armrests!)
        const isMulti = prop.multiSlot && prop.multiSlot !== "single";
        const w = isMulti ? 1.02 : 0.92;
        const beamMat = stdMat("#334155", 0.42, 0.55);
        const cushionPalette = ["#1e3a5f", "#0f766e", "#334155", "#1d4ed8", "#3b5998"];
        const seatMat = stdMat(cushionPalette[variantIdx % cushionPalette.length], 0.62, 0.08);

        // Continuous horizontal steel under-beam
        const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.14), beamMat);
        beam.position.set(0, 0.30, -0.02);
        g.add(beam);

        // Angled brushed-metal terminal legs on outer ends (or single)
        if (!isMulti || prop.multiSlot === "left" || prop.multiSlot === "right") {
          const lx = !isMulti ? 0 : prop.multiSlot === "left" ? -0.28 : 0.28;
          const legCol = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), chromeMat);
          legCol.position.set(lx, 0.14, -0.02);
          g.add(legCol);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.56), beamMat);
          foot.position.set(lx, 0.02, 0.0);
          g.add(foot);
        }

        // Ergonomic sculpted seat pan & padded cushion
        const seatPan = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.54), seatMat);
        seatPan.position.set(0, 0.38, 0.04);
        g.add(seatPan);
        const frontLip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 10), seatMat);
        frontLip.rotation.z = Math.PI / 2;
        frontLip.position.set(0, 0.38, 0.30);
        g.add(frontLip);

        // Slightly reclined backrest shell
        const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.40, 0.08), seatMat);
        backShell.position.set(0, 0.62, -0.22);
        backShell.rotation.x = -0.15;
        g.add(backShell);
        const backBracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.05), chromeMat);
        backBracket.position.set(0, 0.46, -0.20);
        backBracket.rotation.x = -0.18;
        g.add(backBracket);

        // Chrome loop armrest dividers between terminal seats
        for (const ax of [-w / 2 + 0.04, w / 2 - 0.04]) {
          if (isMulti && prop.multiSlot !== "left" && ax < 0) continue;
          const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.44), chromeMat);
          armTop.position.set(ax, 0.56, 0.02);
          g.add(armTop);
          const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.20, 0.04), chromeMat);
          armPost.position.set(ax, 0.46, -0.14);
          g.add(armPost);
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
      if (prop.table === "cafe") {
        // Cozy airport terminal café / lounge table (alternates round bistro & square oak tabletop with coffee cup!)
        const isRound = variantIdx % 2 === 0;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 16), darkMat);
        base.position.y = 0.025;
        g.add(base);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.54, 12), chromeMat);
        stem.position.y = 0.30;
        g.add(stem);
        const topMat = stdMat(isRound ? "#f5ead6" : "#d9a973", 0.48, 0.06);
        const rimMat = stdMat("#5c3a21", 0.55, 0.08);
        if (isRound) {
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 20), topMat);
          top.position.y = 0.59;
          g.add(top);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 22), rimMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 0.59;
          g.add(rim);
        } else {
          const top = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.84), topMat);
          top.position.y = 0.59;
          g.add(top);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.88), rimMat);
          trim.position.y = 0.57;
          g.add(trim);
        }
        // Cute chibi takeaway coffee cup & pastry saucer on the table
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.11, 10), stdMat("#ffffff", 0.35));
        cup.position.set(0.14, 0.675, 0.08);
        g.add(cup);
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.044, 0.04, 10), stdMat("#0ea5e9", 0.5));
        sleeve.position.set(0.14, 0.675, 0.08);
        g.add(sleeve);
        break;
      }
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
      markPlantBase(g);
      markPlant(g, "palm");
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
      // Varied chibi potted plants & blooming flowers for public venues
      const hash = prop.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
      const potCols = ["#e8a87c", "#f5e6d3", "#b7dfd1", "#d9b99b", "#f4d9c6"];
      const potMat = stdMat(potCols[hash % potCols.length], 0.72);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.36, 16), potMat);
      pot.position.y = 0.18;
      g.add(pot);
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.245, 0.065, 16), potMat);
      lip.position.y = 0.35;
      g.add(lip);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 14), stdMat("#5a3b26", 0.92));
      soil.position.y = 0.37;
      g.add(soil);
      markPlantBase(g);
      markPlant(g, "pot");
      const leafA = stdMat("#569b48", 0.6);
      const leafB = stdMat("#82c263", 0.56);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), i % 2 === 0 ? leafA : leafB);
        leaf.scale.set(1.05, 0.32, 0.85);
        leaf.position.set(Math.cos(ang) * 0.16, 0.52 + (i % 2) * 0.08, Math.sin(ang) * 0.16);
        leaf.rotation.set(Math.sin(ang) * 0.45, -ang, -Math.cos(ang) * 0.45);
        g.add(leaf);
      }
      if (hash % 2 === 0) {
        const bloomCols = ["#fb7185", "#fde047", "#fb923c", "#fffbeb"];
        const bloomMat = stdMat(bloomCols[hash % bloomCols.length], 0.48);
        for (let b = 0; b < 4; b++) {
          const ba = (b / 4) * Math.PI * 2 + 0.4;
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bloomMat);
          fl.position.set(Math.cos(ba) * 0.11, 0.68 + (b % 2) * 0.06, Math.sin(ba) * 0.11);
          g.add(fl);
        }
      }
      break;
    }

    case "arcade": {
      const item: FurnitureItem = {
        id: "arcade-retro",
        name: "Retro Arcade",
        style: "retro",
        category: "arcade",
        priceLikes: 0,
        primaryColor: variantIdx % 2 === 0 ? "#6366f1" : "#ec4899",
        accentColor: accentHex,
        description: ""
      };
      const built = buildFurnitureMesh(item, { rotation: 0 });
      if (prop.facing) built.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
      return built;
    }
    case "cooler": {
      const item: FurnitureItem = {
        id: "cooler-custom",
        name: "Drink Cooler",
        style: "retro",
        category: "cooler",
        priceLikes: 0,
        primaryColor: variantIdx % 2 === 0 ? "#14b8a6" : "#f59e0b",
        accentColor: accentHex,
        description: ""
      };
      const built = buildFurnitureMesh(item, { rotation: 0 });
      if (prop.facing) built.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
      return built;
    }
    case "vinyl-shelf": {
      const item: FurnitureItem = {
        id: "vinyl-shelf",
        name: "Vinyl Shelf",
        style: "mid-century",
        category: "vinyl-shelf",
        priceLikes: 0,
        primaryColor: "#92400e",
        accentColor: accentHex,
        description: ""
      };
      const built = buildFurnitureMesh(item, { rotation: 0 });
      if (prop.facing) built.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
      return built;
    }
    case "lava-lamp": {
      const item: FurnitureItem = {
        id: "lamp-lava",
        name: "Lava Lamp",
        style: "retro",
        category: "lamp",
        priceLikes: 0,
        primaryColor: accentHex,
        accentColor: "#fde047",
        description: ""
      };
      const built = buildFurnitureMesh(item, { rotation: 0 });
      if (prop.facing) built.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
      return built;
    }
    case "neon-art": {
      const item: FurnitureItem = {
        id: "neon-music-art",
        name: "Neon Art",
        style: "modern",
        category: "neon-art",
        priceLikes: 0,
        primaryColor: accentHex,
        accentColor: "#22d3ee",
        description: ""
      };
      const built = buildFurnitureMesh(item, { rotation: 0 });
      if (prop.facing) built.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
      return built;
    }
  }

  if (prop.facing) {
    g.rotation.y = direction8ToWorldYaw(prop.facing as Direction8);
  }
  applyShadows(g, true, true);
  stylizeGroupToIllustratedCel(g, { mode: "furniture" });
  addFurnitureContactShadow(g);
  return g;
}
