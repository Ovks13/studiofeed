import * as THREE from "three";
import {
  DEFAULT_ROOM_STYLE,
  FURNITURE_CATALOG,
  FloorPatternId,
  FurnitureItem,
  PlaqueMilestone,
  RoomStyle,
  WallPatternId
} from "@studiofeed/shared";
import { RenderOptions } from "./IsoRenderer";
import {
  AuraRig,
  avatarConfigKey,
  buildAuraRig,
  direction8ToWorldYaw,
  disposeObject3D,
  updateAuraRigAnimation
} from "./ThreeAuraBuilder";
import { buildFurnitureMesh, buildVenuePropMesh } from "./ThreeFurnitureBuilder";

const FURN_BY_ID = new Map<string, FurnitureItem>(FURNITURE_CATALOG.map((f) => [f.id, f]));
const STAGE_Y = 0.42;
const ISO_UNIT_PX = 32 * Math.SQRT2; // 1 camera unit = 32 * sqrt(2) * zoom CSS pixels (exact 2:1 iso match!)
const CAM_DIST = 42;
const COS30 = Math.sqrt(3) / 2;
const SIN30 = 0.5;

export interface ThreePickResult {
  characterId?: string;
  furnitureId?: string;
  venuePropId?: string;
  door?: boolean;
  grid?: { x: number; y: number };
}

function makePatternTexture(kind: "floor" | "wall", pattern: string, baseHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const baseCol = new THREE.Color(baseHex);
  const darkCol = "#" + baseCol.clone().multiplyScalar(0.80).getHexString();
  const lightCol = "#" + baseCol.clone().lerp(new THREE.Color("#ffffff"), 0.16).getHexString();

  if (kind === "floor") {
    const p = pattern as FloorPatternId;
    if (p === "hardwood") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? baseHex : lightCol;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(0, y, 256, 32);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        const off = ((y / 32) % 2) * 64;
        ctx.beginPath();
        ctx.moveTo(off + 96, y);
        ctx.lineTo(off + 96, y + 32);
        ctx.stroke();
      }
    } else if (p === "herringbone") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let i = -256; i < 512; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.lineTo(i, 256);
        ctx.stroke();
      }
    } else if (p === "checkerboard") {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? lightCol : darkCol;
          ctx.fillRect(x * 64, y * 64, 64, 64);
        }
      }
    } else if (p === "terrazzo") {
      const specks = [darkCol, lightCol, "#f59e0b", "#38bdf8", "#ec4899"];
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = specks[i % specks.length];
        ctx.globalAlpha = 0.35;
        const sx = (i * 73) % 256;
        const sy = (i * 137) % 256;
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + (i % 5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (p === "marble") {
      ctx.strokeStyle = lightCol;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.45;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 44);
        ctx.bezierCurveTo(85, i * 44 + 28, 170, i * 44 - 26, 256, i * 44 + 14);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = darkCol;
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(2, 2, 252, 252);
      ctx.globalAlpha = 1;
    }
  } else {
    const p = pattern as WallPatternId;
    if (p === "wood-slats") {
      for (let x = 0; x < 256; x += 24) {
        ctx.fillStyle = darkCol;
        ctx.fillRect(x, 0, 5, 256);
      }
    } else if (p === "stripes") {
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = lightCol;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, 0, 16, 256);
      }
      ctx.globalAlpha = 1;
    } else if (p === "brick") {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        const off = ((y / 32) % 2) * 32;
        for (let x = off; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    } else if (p === "wainscot") {
      ctx.fillStyle = darkCol;
      ctx.fillRect(0, 150, 256, 106);
      ctx.fillStyle = lightCol;
      ctx.fillRect(0, 146, 256, 8);
      ctx.strokeStyle = lightCol;
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 168, 96, 72);
      ctx.strokeRect(142, 168, 96, 72);
    } else if (p === "geometric") {
      ctx.strokeStyle = lightCol;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x + 32, y);
          ctx.lineTo(x + 64, y + 32);
          ctx.lineTo(x + 32, y + 64);
          ctx.lineTo(x, y + 32);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVenueSignTexture(title: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0b0f1e";
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.fillText(title.toUpperCase(), 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ThreeSceneRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.OrthographicCamera;
  public readonly domElement: HTMLCanvasElement;

  private roomGroup = new THREE.Group();
  private furnitureGroup = new THREE.Group();
  private venuePropsGroup = new THREE.Group();
  private charactersGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private doorGroup = new THREE.Group();

  private roomSig = "";
  private furnMap = new Map<string, { sig: string; mesh: THREE.Group }>();
  private vpropMap = new Map<string, { sig: string; mesh: THREE.Group }>();
  private charMap = new Map<string, AuraRig>();
  private texCache = new Map<string, THREE.CanvasTexture>();

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private accentLight1: THREE.PointLight;
  private accentLight2: THREE.PointLight;

  private proximityRing: THREE.Mesh;
  private targetRing: THREE.Mesh;
  private selectRing: THREE.Mesh;
  private deskRing: THREE.Mesh;
  private ghostMesh: THREE.Group | null = null;
  private ghostSig = "";

  private doorPanelMat: THREE.MeshStandardMaterial | null = null;
  private danceFloorMeshes: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private lastTime = performance.now();
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.domElement = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0b1020");

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.5, 160);

    // Warm balanced lighting + real soft shadows
    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3b3360, 1.38);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6e5, 1.65);
    this.keyLight.position.set(14, 24, 16);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.accentLight1 = new THREE.PointLight(0xa855f7, 2.4, 18, 1.4);
    this.accentLight2 = new THREE.PointLight(0x38bdf8, 1.9, 18, 1.4);
    this.scene.add(this.accentLight1, this.accentLight2);

    this.scene.add(
      this.roomGroup,
      this.doorGroup,
      this.furnitureGroup,
      this.venuePropsGroup,
      this.charactersGroup,
      this.fxGroup
    );

    const makeRing = (inner: number, outer: number, color: number, opacity = 0.7) => {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.03;
      mesh.visible = false;
      this.fxGroup.add(mesh);
      return mesh;
    };

    this.proximityRing = makeRing(1.9, 2.02, 0x38bdf8, 0.42);
    this.targetRing = makeRing(0.22, 0.34, 0x38bdf8, 0.85);
    this.selectRing = makeRing(0.42, 0.54, 0xf59e0b, 0.9);
    this.deskRing = makeRing(0.48, 0.60, 0xa855f7, 0.75);
  }

  private getCachedTexture(kind: "floor" | "wall", pattern: string, color: string): THREE.CanvasTexture {
    const key = kind + ":" + pattern + ":" + color;
    let tex = this.texCache.get(key);
    if (!tex) {
      tex = makePatternTexture(kind, pattern, color);
      this.texCache.set(key, tex);
    }
    return tex;
  }

  private rebuildRoom(opts: RenderOptions) {
    disposeObject3D(this.roomGroup);
    this.roomGroup.clear();
    disposeObject3D(this.doorGroup);
    this.doorGroup.clear();
    this.danceFloorMeshes = [];
    this.doorPanelMat = null;

    const { layout, scene: sceneKind } = opts;
    const isVenue = sceneKind.type === "venue";
    const venue = isVenue ? sceneKind.venue : null;
    const accent = isVenue ? venue!.accentColor : sceneKind.accent;
    const style: RoomStyle = opts.roomStyle ?? DEFAULT_ROOM_STYLE;

    const bgHex = isVenue ? (layout.outdoor ? "#0c1b33" : "#090b16") : "#0c1021";
    this.scene.background = new THREE.Color(bgHex);
    this.accentLight1.color.set(accent);
    this.accentLight2.color.set(isVenue ? "#38bdf8" : "#f59e0b");

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const t of layout.tiles) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }
    const cx = (minX + maxX) / 2;
    const cz = (minY + maxY) / 2;
    this.keyLight.target.position.set(cx, 0, cz);
    this.keyLight.position.set(cx + 14, 24, cz + 16);
    this.accentLight1.position.set(cx, 3.6, minY + 1.5);
    this.accentLight2.position.set(maxX - 2, 3.2, cz);

    const floorTex = this.getCachedTexture(
      "floor",
      isVenue ? "concrete" : style.floorPattern,
      isVenue ? "#2a334e" : style.floorColor
    );
    const normalTileMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.05
    });
    const stageMat = new THREE.MeshStandardMaterial({ color: "#282e44", roughness: 0.42, metalness: 0.22 });
    const stageEdgeMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.85,
      roughness: 0.25
    });
    const sandMat = new THREE.MeshStandardMaterial({ color: "#e6c78c", roughness: 0.92, metalness: 0.0 });
    const deckMat = new THREE.MeshStandardMaterial({ color: "#8c5a32", roughness: 0.72, metalness: 0.04 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: "#0284c7",
      emissive: new THREE.Color("#0369a1"),
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.86
    });
    const accentTileMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accent).multiplyScalar(0.55),
      roughness: 0.52,
      metalness: 0.15
    });
    const skirtMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.8, metalness: 0.1 });

    const tileGeo = new THREE.BoxGeometry(0.985, 0.24, 0.985);
    const stageTileGeo = new THREE.BoxGeometry(0.99, 0.24 + STAGE_Y, 0.99);

    let stageMinX = Infinity, stageMaxX = -Infinity, stageMaxY = -Infinity;

    for (const t of layout.tiles) {
      const k = t.kind ?? "normal";
      if (k === "stage") {
        if (t.x < stageMinX) stageMinX = t.x;
        if (t.x > stageMaxX) stageMaxX = t.x;
        if (t.y > stageMaxY) stageMaxY = t.y;
        const m = new THREE.Mesh(stageTileGeo, stageMat);
        m.position.set(t.x, STAGE_Y / 2 - 0.12, t.y);
        m.receiveShadow = true;
        m.castShadow = true;
        this.roomGroup.add(m);
      } else if (k === "water" || k === "ocean") {
        const m = new THREE.Mesh(tileGeo, waterMat);
        m.position.set(t.x, -0.18, t.y);
        m.receiveShadow = true;
        this.roomGroup.add(m);
      } else if (k === "dancefloor") {
        const dfMat = new THREE.MeshStandardMaterial({
          color: (t.x + t.y) % 2 === 0 ? "#1e1b4b" : "#312e81",
          emissive: new THREE.Color(accent),
          emissiveIntensity: 0.2,
          roughness: 0.25,
          metalness: 0.3
        });
        const m = new THREE.Mesh(tileGeo, dfMat);
        m.position.set(t.x, -0.12, t.y);
        m.receiveShadow = true;
        this.roomGroup.add(m);
        this.danceFloorMeshes.push(m);
      } else {
        const mat =
          k === "sand"
            ? sandMat
            : k === "deck"
            ? deckMat
            : k === "accent"
            ? accentTileMat
            : normalTileMat;
        const m = new THREE.Mesh(tileGeo, mat);
        m.position.set(t.x, -0.12, t.y);
        m.receiveShadow = true;
        this.roomGroup.add(m);
      }
    }

    // Solid architectural plinth / skirt under room
    const plinthW = maxX - minX + 1.2;
    const plinthD = maxY - minY + 1.2;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(plinthW, 0.38, plinthD), skirtMat);
    plinth.position.set(cx, -0.43, cz);
    plinth.receiveShadow = true;
    this.roomGroup.add(plinth);

    // Stage glowing trim + 3-step flush stairs + velvet-rope queue stanchions
    if (isVenue && stageMinX < Infinity) {
      const sw = stageMaxX - stageMinX + 1;
      const scx = (stageMinX + stageMaxX) / 2;
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.055, 0.06), stageEdgeMat);
      neonStrip.position.set(scx, STAGE_Y - 0.03, stageMaxY + 0.51);
      this.roomGroup.add(neonStrip);

      for (let i = 0; i < 3; i++) {
        const sh = STAGE_Y * ((3 - i) / 3);
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, sh, 0.28), stageMat);
        step.position.set(scx, sh / 2, stageMaxY + 0.64 + i * 0.28);
        step.receiveShadow = true;
        step.castShadow = true;
        this.roomGroup.add(step);
      }

      if (layout.queueSpots && layout.queueSpots.length > 0) {
        const goldMat = new THREE.MeshStandardMaterial({ color: "#f5c542", roughness: 0.25, metalness: 0.85 });
        const ropeMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.6 });
        for (let i = 0; i < Math.min(3, layout.queueSpots.length); i++) {
          const qs = layout.queueSpots[i];
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.72, 10), goldMat);
          post.position.set(qs.x - 0.45, 0.36, qs.y);
          post.castShadow = true;
          this.roomGroup.add(post);
          if (i < Math.min(3, layout.queueSpots.length) - 1) {
            const nxt = layout.queueSpots[i + 1];
            const dist = Math.hypot(nxt.x - qs.x, nxt.y - qs.y);
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dist, 8), ropeMat);
            rope.position.set((qs.x + nxt.x) / 2 - 0.45, 0.58, (qs.y + nxt.y) / 2);
            rope.rotation.z = Math.PI / 2;
            rope.rotation.y = -Math.atan2(nxt.y - qs.y, nxt.x - qs.x);
            this.roomGroup.add(rope);
          }
        }
      }
    }

    // ==================== CUTAWAY BACK-LEFT & BACK-RIGHT WALLS ====================
    if (!layout.outdoor) {
      const wallH = 2.85;
      const wallT = 0.22;
      const wallTex = this.getCachedTexture(
        "wall",
        isVenue ? "matte" : style.wallPattern,
        isVenue ? "#232b45" : style.wallColor
      );
      wallTex.repeat.set(3, 1);
      const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.78, metalness: 0.04 });
      const trimMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5, metalness: 0.2 });

      const backW = maxX - minX + 1 + wallT;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(backW, wallH, wallT), wallMat);
      backWall.position.set(cx - wallT / 2, wallH / 2, minY - 0.5 - wallT / 2);
      backWall.receiveShadow = true;
      backWall.castShadow = true;
      this.roomGroup.add(backWall);

      const backCap = new THREE.Mesh(new THREE.BoxGeometry(backW + 0.04, 0.09, wallT + 0.05), trimMat);
      backCap.position.set(cx - wallT / 2, wallH + 0.04, minY - 0.5 - wallT / 2);
      this.roomGroup.add(backCap);

      const leftD = maxY - minY + 1;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, leftD), wallMat);
      leftWall.position.set(minX - 0.5 - wallT / 2, wallH / 2, cz);
      leftWall.receiveShadow = true;
      leftWall.castShadow = true;
      this.roomGroup.add(leftWall);

      const leftCap = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.05, 0.09, leftD + 0.04), trimMat);
      leftCap.position.set(minX - 0.5 - wallT / 2, wallH + 0.04, cz);
      this.roomGroup.add(leftCap);

      // Private Room: STRICTLY 1 WINDOW PER WALL + Earned Plaques!
      if (!isVenue) {
        const frameMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.4, metalness: 0.2 });
        const skyMat = new THREE.MeshStandardMaterial({
          color: "#1e3a8a",
          emissive: new THREE.Color("#1d4ed8"),
          emissiveIntensity: 0.55,
          roughness: 0.2
        });
        const buildWindow = (w: number, h: number) => {
          const wg = new THREE.Group();
          const outer = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.08), frameMat);
          wg.add(outer);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), skyMat);
          wg.add(glass);
          const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.105), frameMat);
          const hBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.105), frameMat);
          wg.add(vBar, hBar);
          for (let i = -2; i <= 2; i++) {
            const bh = 0.24 + ((i + 3) % 3) * 0.14;
            const bld = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, bh, 0.095),
              new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 0.25 })
            );
            bld.position.set(i * 0.28, -h / 2 + bh / 2 + 0.04, 0.004);
            wg.add(bld);
          }
          return wg;
        };

        const winBack = buildWindow(1.8, 1.15);
        winBack.position.set(cx + 0.4, 1.65, minY - 0.5 + 0.02);
        this.roomGroup.add(winBack);

        const winLeft = buildWindow(1.7, 1.15);
        winLeft.rotation.y = Math.PI / 2;
        winLeft.position.set(minX - 0.5 + 0.02, 1.65, cz + 1.4);
        this.roomGroup.add(winLeft);

        const plaques: PlaqueMilestone[] = opts.unlockedPlaques ?? [];
        plaques.slice(0, 6).forEach((pl, i) => {
          const pg = new THREE.Group();
          const backing = new THREE.Mesh(
            new THREE.BoxGeometry(0.52, 0.62, 0.05),
            new THREE.MeshStandardMaterial({ color: pl.frameColor, roughness: 0.35, metalness: 0.45 })
          );
          pg.add(backing);
          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20),
            new THREE.MeshStandardMaterial({
              color: pl.primaryColor,
              emissive: new THREE.Color(pl.primaryColor),
              emissiveIntensity: 0.35,
              roughness: 0.2,
              metalness: 0.85
            })
          );
          disc.rotation.x = Math.PI / 2;
          disc.position.y = 0.06;
          pg.add(disc);
          pg.position.set(minX + 0.9 + i * 0.68, 1.58, minY - 0.5 + 0.03);
          this.roomGroup.add(pg);
        });
      } else if (venue) {
        const signTex = makeVenueSignTexture(venue.name, accent);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(4.4, 1.1),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        sign.position.set(cx, 1.85, minY - 0.48);
        this.roomGroup.add(sign);

        const neonMat = new THREE.MeshStandardMaterial({
          color: accent,
          emissive: new THREE.Color(accent),
          emissiveIntensity: 0.9
        });
        const neonBack = new THREE.Mesh(new THREE.BoxGeometry(backW - 0.4, 0.06, 0.06), neonMat);
        neonBack.position.set(cx, 2.55, minY - 0.48);
        this.roomGroup.add(neonBack);
        const neonLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, leftD - 0.4), neonMat);
        neonLeft.position.set(minX - 0.48, 2.55, cz);
        this.roomGroup.add(neonLeft);
      }
    } else {
      const railMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.35, metalness: 0.65 });
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX + 1, 0.06, 0.06), railMat);
      topRail.position.set(cx, 0.85, minY - 0.46);
      this.roomGroup.add(topRail);
      for (let x = minX; x <= maxX; x += 2) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), railMat);
        post.position.set(x, 0.425, minY - 0.46);
        this.roomGroup.add(post);
      }
    }

    // ==================== CLICKABLE 3D EXIT DOOR ====================
    const door = layout.doorTile ?? { x: minX, y: minY + 3 };
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.4, metalness: 0.3 });
    this.doorPanelMat = new THREE.MeshStandardMaterial({
      color: "#334155",
      emissive: new THREE.Color("#22c55e"),
      emissiveIntensity: 0.12,
      roughness: 0.48,
      metalness: 0.25
    });
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.98, 1.12), doorFrameMat);
    doorFrame.position.set(door.x - 0.46, 0.99, door.y);
    doorFrame.userData = { isDoor: true };
    this.doorGroup.add(doorFrame);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.84, 0.94), this.doorPanelMat);
    doorPanel.position.set(door.x - 0.45, 0.92, door.y);
    doorPanel.userData = { isDoor: true };
    this.doorGroup.add(doorPanel);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 10),
      new THREE.MeshStandardMaterial({ color: "#f5c542", roughness: 0.2, metalness: 0.88 })
    );
    knob.position.set(door.x - 0.35, 0.90, door.y + 0.30);
    knob.userData = { isDoor: true };
    this.doorGroup.add(knob);

    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.22, 0.56),
      new THREE.MeshStandardMaterial({
        color: "#22c55e",
        emissive: new THREE.Color("#22c55e"),
        emissiveIntensity: 0.95
      })
    );
    exitSign.position.set(door.x - 0.42, 2.15, door.y);
    exitSign.userData = { isDoor: true };
    this.doorGroup.add(exitSign);
  }

  private syncFurniture(opts: RenderOptions) {
    const activeIds = new Set<string>();
    for (const f of opts.furniture) {
      activeIds.add(f.instanceId);
      const sig = f.itemId + "|" + f.x + "|" + f.y + "|" + f.rotation + "|" + (f.customColor ?? "");
      const existing = this.furnMap.get(f.instanceId);
      if (!existing || existing.sig !== sig) {
        if (existing) {
          this.furnitureGroup.remove(existing.mesh);
          disposeObject3D(existing.mesh);
        }
        const item = FURN_BY_ID.get(f.itemId);
        if (!item) continue;
        const mesh = buildFurnitureMesh(item, { customColor: f.customColor, rotation: f.rotation });
        mesh.position.set(f.x, 0, f.y);
        mesh.traverse((o) => {
          o.userData.furnitureId = f.instanceId;
        });
        this.furnitureGroup.add(mesh);
        this.furnMap.set(f.instanceId, { sig, mesh });
      }
    }
    for (const [id, entry] of this.furnMap) {
      if (!activeIds.has(id)) {
        this.furnitureGroup.remove(entry.mesh);
        disposeObject3D(entry.mesh);
        this.furnMap.delete(id);
      }
    }
  }

  private syncVenueProps(opts: RenderOptions) {
    const accent = opts.scene.type === "venue" ? opts.scene.venue.accentColor : opts.scene.accent;
    const activeIds = new Set<string>();
    for (const prop of opts.layout.props) {
      if (prop.kind === "stage" || prop.kind === "desk-pc") continue;
      activeIds.add(prop.id);
      const sig =
        prop.kind + "|" + prop.x + "|" + prop.y + "|" + (prop.facing ?? "") + "|" +
        (prop.level ?? 0) + "|" + (prop.seat ?? "") + "|" + (prop.multiSlot ?? "") + "|" + accent;
      const existing = this.vpropMap.get(prop.id);
      if (!existing || existing.sig !== sig) {
        if (existing) {
          this.venuePropsGroup.remove(existing.mesh);
          disposeObject3D(existing.mesh);
        }
        const mesh = buildVenuePropMesh(prop, accent);
        const yElev = prop.level === 1 ? STAGE_Y : 0;
        mesh.position.set(prop.x, yElev, prop.y);
        mesh.traverse((o) => {
          o.userData.venuePropId = prop.id;
        });
        this.venuePropsGroup.add(mesh);
        this.vpropMap.set(prop.id, { sig, mesh });
      }
    }
    for (const [id, entry] of this.vpropMap) {
      if (!activeIds.has(id)) {
        this.venuePropsGroup.remove(entry.mesh);
        disposeObject3D(entry.mesh);
        this.vpropMap.delete(id);
      }
    }
  }

  private syncCharacters(opts: RenderOptions, dt: number) {
    const stageTileSet = new Set(
      opts.layout.tiles.filter((t) => t.kind === "stage").map((t) => t.x + "," + t.y)
    );
    const activeIds = new Set<string>();
    for (const ch of opts.characters) {
      activeIds.add(ch.id);
      const key = avatarConfigKey(ch.avatar, Boolean(ch.isAtStudioPc));
      let rig = this.charMap.get(ch.id);
      if (!rig || rig.configKey !== key) {
        const prevYaw = rig?.currentYaw ?? direction8ToWorldYaw(ch.facing);
        if (rig) {
          this.charactersGroup.remove(rig.root);
          disposeObject3D(rig.root);
        }
        rig = buildAuraRig(ch.avatar, Boolean(ch.isAtStudioPc));
        rig.currentYaw = prevYaw;
        rig.root.traverse((o) => {
          o.userData.characterId = ch.id;
        });
        this.charactersGroup.add(rig.root);
        this.charMap.set(ch.id, rig);
      }
      const onStage = stageTileSet.has(Math.round(ch.x) + "," + Math.round(ch.y));
      rig.root.position.set(ch.x, onStage ? STAGE_Y : 0, ch.y);
      updateAuraRigAnimation(rig, {
        targetYaw: direction8ToWorldYaw(ch.facing),
        moving: ch.moving,
        walkPhase: ch.walkPhase,
        action: ch.action,
        time: opts.time,
        beatPulse: ch.beatPulse ?? opts.audioPulse,
        isAtStudioPc: ch.isAtStudioPc,
        dt
      });
    }
    for (const [id, rig] of this.charMap) {
      if (!activeIds.has(id)) {
        this.charactersGroup.remove(rig.root);
        disposeObject3D(rig.root);
        this.charMap.delete(id);
      }
    }
  }

  private syncFx(opts: RenderOptions) {
    if (this.doorPanelMat) {
      this.doorPanelMat.emissiveIntensity = opts.doorHover ? 0.85 : 0.12;
    }

    if (this.danceFloorMeshes.length > 0) {
      const intensity = 0.14 + opts.audioPulse * 0.48;
      for (const m of this.danceFloorMeshes) {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = intensity;
      }
    }

    const player = opts.characters.find((c) => c.isPlayer);
    if (opts.showProximityCircle && player) {
      this.proximityRing.visible = true;
      this.proximityRing.position.set(player.x, 0.03, player.y);
      const r = opts.proximityRadius ?? 2;
      this.proximityRing.scale.set(r / 2, r / 2, 1);
    } else {
      this.proximityRing.visible = false;
    }

    if (opts.targetMarker) {
      const age = Math.max(0, opts.time - opts.targetMarker.t);
      const s = 0.65 + Math.min(1, age * 1.4) * 0.55;
      this.targetRing.visible = true;
      this.targetRing.position.set(opts.targetMarker.x, 0.04, opts.targetMarker.y);
      this.targetRing.scale.set(s, s, 1);
      (this.targetRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - age * 0.7);
    } else {
      this.targetRing.visible = false;
    }

    let selPos: { x: number; y: number } | null = null;
    if (opts.selectedFurnitureId) {
      const f = opts.furniture.find((ff) => ff.instanceId === opts.selectedFurnitureId);
      if (f) selPos = { x: f.x, y: f.y };
    } else if (opts.selectedVenuePropId) {
      const vp = opts.layout.props.find((pp) => pp.id === opts.selectedVenuePropId);
      if (vp) selPos = { x: vp.x, y: vp.y };
    }
    if (selPos) {
      this.selectRing.visible = true;
      this.selectRing.position.set(selPos.x, 0.045, selPos.y);
      const pulse = 1 + Math.sin(opts.time * 5) * 0.07;
      this.selectRing.scale.set(pulse, pulse, 1);
    } else {
      this.selectRing.visible = false;
    }

    if (opts.highlightDesk && opts.layout.deskPcTile) {
      this.deskRing.visible = true;
      this.deskRing.position.set(opts.layout.deskPcTile.x, 0.04, opts.layout.deskPcTile.y);
      const pulse = 1 + Math.sin(opts.time * 4) * 0.08;
      this.deskRing.scale.set(pulse, pulse, 1);
    } else {
      this.deskRing.visible = false;
    }

    if (opts.placementGhost) {
      const g = opts.placementGhost;
      const sig = g.itemId + "|" + g.rotation + "|" + (g.valid ? "1" : "0");
      if (sig !== this.ghostSig) {
        if (this.ghostMesh) {
          this.fxGroup.remove(this.ghostMesh);
          disposeObject3D(this.ghostMesh);
          this.ghostMesh = null;
        }
        const item = FURN_BY_ID.get(g.itemId);
        if (item) {
          this.ghostMesh = buildFurnitureMesh(item, {
            rotation: g.rotation,
            ghost: g.valid ? "valid" : "invalid"
          });
          this.fxGroup.add(this.ghostMesh);
        }
        this.ghostSig = sig;
      }
      if (this.ghostMesh) {
        this.ghostMesh.visible = true;
        this.ghostMesh.position.set(g.x, 0.02, g.y);
      }
    } else if (this.ghostMesh) {
      this.ghostMesh.visible = false;
    }
  }

  public render(width: number, height: number, opts: RenderOptions, overlayCtx?: CanvasRenderingContext2D | null) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (Math.abs(width - this.width) > 0.5 || Math.abs(height - this.height) > 0.5) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.renderer.setSize(this.width, this.height, false);
    }

    const pxPerUnit = ISO_UNIT_PX * opts.zoom;
    const halfW = this.width / (2 * pxPerUnit);
    const halfH = this.height / (2 * pxPerUnit);
    const yShift = 12 / pxPerUnit;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH + yShift;
    this.camera.bottom = -halfH + yShift;
    this.camera.updateProjectionMatrix();

    const tx = opts.camera.x;
    const tz = opts.camera.y;
    const horiz = CAM_DIST * COS30 * Math.SQRT1_2;
    this.camera.position.set(tx + horiz, CAM_DIST * SIN30, tz + horiz);
    this.camera.lookAt(tx, 0, tz);

    const style = opts.roomStyle ?? DEFAULT_ROOM_STYLE;
    const sceneId = opts.scene.type === "venue" ? opts.scene.venue.id : "priv:" + (opts.scene.shape ?? "room");
    const plaqueIds = (opts.unlockedPlaques ?? []).map((p) => p.id).join(",");
    const nextSig =
      sceneId + "|" + opts.layout.tiles.length + "|" + style.floorColor + "|" +
      style.floorPattern + "|" + style.wallColor + "|" + style.wallPattern + "|" + plaqueIds;
    if (nextSig !== this.roomSig) {
      this.rebuildRoom(opts);
      this.roomSig = nextSig;
    }

    this.syncFurniture(opts);
    this.syncVenueProps(opts);
    this.syncCharacters(opts, dt);
    this.syncFx(opts);

    this.renderer.render(this.scene, this.camera);

    if (overlayCtx) {
      this.renderOverlay(overlayCtx, this.width, this.height, opts);
    }
  }

  private projectToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height
    };
  }

  private renderOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, opts: RenderOptions) {
    ctx.clearRect(0, 0, w, h);
    const stageTileSet = new Set(
      opts.layout.tiles.filter((t) => t.kind === "stage").map((t) => t.x + "," + t.y)
    );

    if (opts.scene.type === "venue" && opts.liveTrackTitle && opts.layout.stageSpot) {
      const p = this.projectToScreen(opts.layout.stageSpot.x, STAGE_Y + 2.15, opts.layout.stageSpot.y);
      ctx.save();
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      const label = "LIVE: " + opts.liveTrackTitle;
      const tw = ctx.measureText(label).width + 28;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeStyle = opts.scene.venue.accentColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(p.x - tw / 2, p.y - 13, tw, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, p.x, p.y);
      ctx.restore();
    }

    for (const ch of opts.characters) {
      const onStage = stageTileSet.has(Math.round(ch.x) + "," + Math.round(ch.y));
      const baseY = (onStage ? STAGE_Y : 0) + (ch.action === "sit" ? 1.55 : 1.78);
      const top = this.projectToScreen(ch.x, baseY, ch.y);

      ctx.save();
      const name = ch.avatar.displayName || "Aura";
      ctx.font = ch.isPlayer ? "700 11.5px system-ui, -apple-system, sans-serif" : "600 11px system-ui, -apple-system, sans-serif";
      const nw = ctx.measureText(name).width + 14;
      ctx.fillStyle = ch.isPlayer ? "rgba(88, 28, 135, 0.86)" : "rgba(15, 23, 42, 0.80)";
      ctx.strokeStyle = ch.isPlayer ? "rgba(192, 132, 252, 0.88)" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(top.x - nw / 2, top.y - 10, nw, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name, top.x, top.y);

      const qIdx = opts.stageQueueIds?.indexOf(ch.id) ?? -1;
      if (qIdx >= 0) {
        const qLabel = qIdx === 0 ? "#1 NEXT" : "#" + (qIdx + 1);
        ctx.font = "700 10px system-ui, sans-serif";
        const qw = ctx.measureText(qLabel).width + 10;
        ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
        ctx.beginPath();
        ctx.roundRect(top.x - qw / 2, top.y - 28, qw, 16, 8);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.fillText(qLabel, top.x, top.y - 20);
      }

      if (ch.bubble) {
        ctx.font = "600 12px system-ui, -apple-system, sans-serif";
        const maxW = 210;
        const text = ch.bubble.length > 84 ? ch.bubble.slice(0, 81) + "…" : ch.bubble;
        const bw = Math.min(maxW, ctx.measureText(text).width + 20);
        const by = top.y - 38;
        ctx.fillStyle = ch.isPlayer ? "rgba(255, 255, 255, 0.96)" : "rgba(15, 23, 42, 0.92)";
        ctx.strokeStyle = ch.isPlayer ? "rgba(168, 85, 247, 0.55)" : "rgba(148, 163, 184, 0.4)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(top.x - bw / 2, by - 14, bw, 26, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ch.isPlayer ? "#0f172a" : "#f8fafc";
        ctx.fillText(text, top.x, by - 1, maxW - 14);
      }

      if (ch.emote && ch.emote.age < 2.4) {
        const rise = ch.emote.age * 22;
        ctx.globalAlpha = Math.max(0, 1 - ch.emote.age / 2.4);
        ctx.font = "22px system-ui, sans-serif";
        const sym = ch.emote.id === "heart" ? "❤️" : ch.emote.id === "heartbreak" ? "💔" : "😂";
        ctx.fillText(sym, top.x, top.y - 26 - rise);
      }

      if (ch.voteBadge && ch.voteBadge.age < 2.0) {
        const rise = ch.voteBadge.age * 18;
        ctx.globalAlpha = Math.max(0, 1 - ch.voteBadge.age / 2.0);
        ctx.font = "800 13px system-ui, sans-serif";
        ctx.fillStyle = ch.voteBadge.kind === "up" ? "#4ade80" : "#f87171";
        ctx.fillText(ch.voteBadge.kind === "up" ? "+1 LIKE" : "-1", top.x, top.y - 30 - rise);
      }

      ctx.restore();
    }
  }

  public pickAt(clientX: number, clientY: number): ThreePickResult {
    const rect = this.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    const charHits = this.raycaster.intersectObjects(this.charactersGroup.children, true);
    if (charHits.length > 0) {
      const cid = charHits[0].object.userData.characterId as string | undefined;
      if (cid) return { characterId: cid };
    }

    const doorHits = this.raycaster.intersectObjects(this.doorGroup.children, true);
    if (doorHits.length > 0) {
      return { door: true };
    }

    const furnHits = this.raycaster.intersectObjects(this.furnitureGroup.children, true);
    if (furnHits.length > 0) {
      const fid = furnHits[0].object.userData.furnitureId as string | undefined;
      if (fid) return { furnitureId: fid };
    }

    const vpHits = this.raycaster.intersectObjects(this.venuePropsGroup.children, true);
    if (vpHits.length > 0) {
      const vpid = vpHits[0].object.userData.venuePropId as string | undefined;
      if (vpid) return { venuePropId: vpid };
    }

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(groundPlane, pt)) {
      return { grid: { x: pt.x, y: pt.z } };
    }
    return {};
  }

  public dispose() {
    disposeObject3D(this.scene);
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    this.furnMap.clear();
    this.vpropMap.clear();
    this.charMap.clear();
    this.renderer.dispose();
  }
}
