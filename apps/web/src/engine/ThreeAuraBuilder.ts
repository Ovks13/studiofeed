import * as THREE from "three";
import {
  AvatarConfig,
  CharacterAction,
  Direction8,
  resolveAvatarOutfit
} from "@studiofeed/shared";

export interface AuraRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  headphones: THREE.Group;
  currentYaw: number;
  configKey: string;
}

/** Map Direction8 to world-space Y rotation (radians) where local +Z is forward. */
export function direction8ToWorldYaw(d: Direction8): number {
  switch (d) {
    case "S":  return 0;
    case "SE": return Math.PI * 0.25;
    case "E":  return Math.PI * 0.5;
    case "NE": return Math.PI * 0.75;
    case "N":  return Math.PI;
    case "NW": return -Math.PI * 0.75;
    case "W":  return -Math.PI * 0.5;
    case "SW": return -Math.PI * 0.25;
    default:   return 0;
  }
}

/** Map Direction8 for the front-facing Avatar Customizer preview camera (camera on +Z). */
export function direction8ToPreviewYaw(d: Direction8): number {
  switch (d) {
    case "S":  return 0;
    case "SW": return -Math.PI * 0.25;
    case "W":  return -Math.PI * 0.5;
    case "NW": return -Math.PI * 0.75;
    case "N":  return Math.PI;
    case "NE": return Math.PI * 0.75;
    case "E":  return Math.PI * 0.5;
    case "SE": return Math.PI * 0.25;
    default:   return 0;
  }
}

export function avatarConfigKey(a: AvatarConfig, isAtStudioPc = false): string {
  const o = resolveAvatarOutfit(a);
  return [
    a.skinTone,
    a.bodySize,
    a.faceStyle,
    a.hairStyle,
    a.hairColor,
    a.facialHair ?? "none",
    a.jewelry ?? "none",
    a.glasses ?? "none",
    a.hat ?? "none",
    o.topStyle,
    o.topColor,
    o.bottomStyle,
    o.bottomColor,
    o.shoeStyle,
    o.shoeColor,
    o.accentColor,
    isAtStudioPc ? "pc" : ""
  ].join("|");
}

function mat(
  color: string | number,
  roughness = 0.72,
  metalness = 0.04,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    ...extra
  });
}

function darken(hex: string, factor = 0.76): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(factor);
}

function lighten(hex: string, mix = 0.22): THREE.Color {
  return new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), mix);
}

function setShadow(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function disposeObject3D(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) geometries.add(m.geometry);
    if (m.material) {
      if (Array.isArray(m.material)) {
        m.material.forEach((mm) => materials.add(mm));
      } else {
        materials.add(m.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

/** Build a complete articulated 3D Aura rig matching every AvatarConfig option. */
export function buildAuraRig(avatar: AvatarConfig, isAtStudioPc = false): AuraRig {
  const outfit = resolveAvatarOutfit(avatar);
  const root = new THREE.Group();
  root.name = "aura-root";

  // Body size proportions
  const sizeMul =
    avatar.bodySize === "slim"
      ? { w: 0.9, d: 0.9, hip: 0.9, shoulder: 0.92 }
      : avatar.bodySize === "broad"
      ? { w: 1.15, d: 1.08, hip: 1.06, shoulder: 1.18 }
      : avatar.bodySize === "curvy"
      ? { w: 0.96, d: 1.02, hip: 1.14, shoulder: 0.95 }
      : { w: 1.0, d: 1.0, hip: 1.0, shoulder: 1.0 };

  const skinMat = mat(avatar.skinTone || "#d9a077", 0.56, 0.02);
  const skinShadowMat = mat(darken(avatar.skinTone || "#d9a077", 0.86).getStyle(), 0.6, 0.02);
  const hairColor = avatar.hairColor || "#1f1a17";
  const hairMat = mat(hairColor, 0.62, 0.05);
  const topMat = mat(outfit.topColor, 0.78, 0.03);
  const topDarkMat = mat(darken(outfit.topColor, 0.78).getStyle(), 0.8, 0.03);
  const topAccentMat = mat(outfit.accentColor || lighten(outfit.topColor, 0.3).getStyle(), 0.65, 0.08);
  const bottomMat = mat(outfit.bottomColor, 0.82, 0.03);
  const bottomDarkMat = mat(darken(outfit.bottomColor, 0.8).getStyle(), 0.84, 0.03);
  const shoeMat = mat(outfit.shoeColor, 0.45, 0.08);
  const soleMat = mat("#f1f5f9", 0.62, 0.03);
  const darkSoleMat = mat("#1e293b", 0.68, 0.04);

  const hips = new THREE.Group();
  hips.position.y = 0.62;
  root.add(hips);

  // Pelvis / waistband
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155 * sizeMul.hip, 0.16 * sizeMul.hip, 0.13, 14),
    bottomMat
  );
  pelvis.scale.set(1.06, 1, 0.78);
  pelvis.position.y = 0.02;
  hips.add(pelvis);

  // Belt / waistband trim
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158 * sizeMul.hip, 0.158 * sizeMul.hip, 0.032, 14),
    mat("#1e293b", 0.45, 0.25)
  );
  belt.scale.set(1.06, 1, 0.79);
  belt.position.y = 0.072;
  hips.add(belt);

  // ==================== TORSO ====================
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const isCropped = outfit.topStyle === "cropped";
  const isTank = outfit.topStyle === "tank";
  const isOvershirt = outfit.topStyle === "overshirt";
  const isButtondown = outfit.topStyle === "buttondown";
  const isHoodie = outfit.topStyle === "hoodie";
  const isJacket = outfit.topStyle === "bomber" || outfit.topStyle === "moto" || outfit.topStyle === "blazer" || outfit.topStyle === "tech";
  const isSweater = outfit.topStyle === "sweater";

  const torsoH = isCropped ? 0.30 : 0.40;
  const torsoY = isCropped ? 0.24 : 0.19;

  // Exposed midriff for cropped top
  if (isCropped) {
    const midriff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 * sizeMul.w, 0.145 * sizeMul.hip, 0.12, 14),
      skinMat
    );
    midriff.scale.set(1.04, 1, 0.75);
    midriff.position.y = 0.05;
    torso.add(midriff);
  }

  // Main upper torso
  const torsoTopR = 0.175 * sizeMul.shoulder;
  const torsoBotR = (isOvershirt || isHoodie ? 0.172 : 0.152) * sizeMul.w;
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoTopR, torsoBotR, torsoH, 16),
    isOvershirt ? mat("#f3f4f6", 0.78, 0.02) : topMat
  );
  chest.scale.set(1.05, 1, 0.74);
  chest.position.y = torsoY;
  torso.add(chest);

  // Smooth sloped shoulders cap
  const shoulderCap = new THREE.Mesh(
    new THREE.SphereGeometry(torsoTopR * 0.99, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    isTank ? skinMat : topMat
  );
  shoulderCap.scale.set(1.06, 0.45, 0.74);
  shoulderCap.position.y = torsoY + torsoH * 0.49;
  torso.add(shoulderCap);

  // Tank straps over skin shoulder cap
  if (isTank) {
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.16), topMat);
      strap.position.set(s * 0.115 * sizeMul.shoulder, torsoY + torsoH * 0.52, 0);
      torso.add(strap);
    }
  }

  // Open layered overshirt panels over inner white tee
  if (isOvershirt || isJacket) {
    const panelMat = isOvershirt ? topMat : topDarkMat;
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.115 * sizeMul.w, torsoH * 1.03, 0.15), panelMat);
      panel.position.set(s * 0.105 * sizeMul.w, torsoY, 0.055);
      torso.add(panel);
    }
    // Back of overshirt/jacket
    const backPanel = new THREE.Mesh(
      new THREE.CylinderGeometry(torsoTopR * 1.02, torsoBotR * 1.02, torsoH * 1.03, 14, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      topMat
    );
    backPanel.scale.set(1.05, 1, 0.76);
    backPanel.position.y = torsoY;
    torso.add(backPanel);

    if (isJacket) {
      // Zipper strip
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.016, torsoH * 0.96, 0.02), mat("#cbd5e1", 0.25, 0.8));
      zip.position.set(0, torsoY, 0.132 * sizeMul.d);
      torso.add(zip);
    }
  }

  // Button-down collar & placket
  if (isButtondown || outfit.topStyle === "linen") {
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.024, torsoH * 0.95, 0.018), topDarkMat);
    placket.position.set(0, torsoY, 0.128 * sizeMul.d);
    torso.add(placket);
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, 0.03), topMat);
      lapel.position.set(s * 0.055, torsoY + torsoH * 0.48, 0.085);
      lapel.rotation.z = s * -0.35;
      torso.add(lapel);
    }
  }

  // Hoodie: 3D hood resting behind neck + front kangaroo pocket + drawstrings
  if (isHoodie) {
    const hoodBack = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.048, 10, 16, Math.PI * 1.25), topDarkMat);
    hoodBack.position.set(0, torsoY + torsoH * 0.56, -0.04);
    hoodBack.rotation.x = Math.PI * 0.42;
    hoodBack.rotation.z = -Math.PI * 0.12;
    torso.add(hoodBack);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.20 * sizeMul.w, 0.11, 0.035), topDarkMat);
    pocket.position.set(0, torsoY - 0.09, 0.122 * sizeMul.d);
    torso.add(pocket);

    for (const s of [-1, 1]) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), mat("#f8fafc", 0.7));
      str.position.set(s * 0.036, torsoY + 0.12, 0.132 * sizeMul.d);
      torso.add(str);
    }
  }

  // Sweater ribbed hem
  if (isSweater) {
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(torsoBotR * 1.02, torsoBotR * 0.98, 0.045, 14),
      topDarkMat
    );
    hem.scale.set(1.05, 1, 0.75);
    hem.position.y = torsoY - torsoH * 0.47;
    torso.add(hem);
  }

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.11, 12), skinMat);
  neck.position.y = 0.44;
  torso.add(neck);

  // Necklaces / Chains
  const jewelry = avatar.jewelry ?? "none";
  if (jewelry === "gold-chain" || jewelry === "silver-chain" || jewelry === "chain-watch" || jewelry === "layered-chain") {
    const chainColor = jewelry === "silver-chain" ? "#e2e8f0" : "#f5c542";
    const chainMat = mat(chainColor, 0.22, 0.88);
    const chain1 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 20), chainMat);
    chain1.position.set(0, 0.395, 0.038);
    chain1.rotation.x = Math.PI * 0.42;
    torso.add(chain1);
    if (jewelry === "layered-chain") {
      const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.01, 8, 22), chainMat);
      chain2.position.set(0, 0.355, 0.056);
      chain2.rotation.x = Math.PI * 0.38;
      torso.add(chain2);
      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), chainMat);
      pendant.position.set(0, 0.275, 0.145);
      torso.add(pendant);
    }
  } else if (jewelry === "pearl-necklace") {
    const pearlMat = mat("#f8fafc", 0.22, 0.15);
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * 0.65 + (i / 11) * Math.PI * 1.3;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pearlMat);
      p.position.set(Math.sin(ang) * 0.088, 0.39 - Math.cos(ang) * 0.02, Math.cos(ang) * 0.088 + 0.01);
      torso.add(p);
    }
  }

  // ==================== ARMS ====================
  const shortSleeve = outfit.topStyle === "tee" || outfit.topStyle === "cropped" || outfit.topStyle === "linen";
  const sleeveless = isTank;

  function buildArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * (0.215 * sizeMul.shoulder), 0.37, 0);

    // Shoulder joint sphere
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 10, 10),
      sleeveless ? skinMat : topMat
    );
    arm.add(shoulder);

    // Upper arm
    const upperMat = sleeveless ? skinMat : topMat;
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.048, 0.20, 10),
      upperMat
    );
    upper.position.y = -0.10;
    arm.add(upper);

    // Forearm
    const lowerMat = sleeveless || shortSleeve ? skinMat : topMat;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.04, 0.19, 10),
      lowerMat
    );
    lower.position.y = -0.285;
    arm.add(lower);

    // Hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
    hand.scale.set(0.95, 1.1, 0.85);
    hand.position.y = -0.40;
    arm.add(hand);

    // Wrist Watch on left wrist (side === -1)
    if (side === -1 && (jewelry === "watch" || jewelry === "chain-watch")) {
      const bandColor = jewelry === "chain-watch" ? "#f5c542" : "#cbd5e1";
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.047, 0.026, 12),
        mat(bandColor, 0.24, 0.85)
      );
      band.position.y = -0.345;
      arm.add(band);
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12),
        mat("#0f172a", 0.15, 0.5)
      );
      face.rotation.z = Math.PI / 2;
      face.position.set(-0.042, -0.345, 0.012);
      arm.add(face);
    }

    return arm;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm, rightArm);

  // ==================== HEAD & FACE ====================
  const head = new THREE.Group();
  head.position.y = 0.68;
  torso.add(head);

  const headR = 0.235;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 22, 18), skinMat);
  skull.scale.set(0.96, 1.04, 0.96);
  head.add(skull);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), skinMat);
    ear.scale.set(0.55, 1.0, 0.85);
    ear.position.set(s * headR * 0.95, -0.01, -0.01);
    head.add(ear);

    if (jewelry === "hoop-earrings") {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 14), mat("#f5c542", 0.2, 0.88));
      hoop.position.set(s * (headR * 0.98), -0.056, 0.005);
      hoop.rotation.y = Math.PI / 2;
      head.add(hoop);
    } else if (jewelry === "gold-studs") {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), mat("#f5c542", 0.2, 0.9));
      stud.position.set(s * (headR * 0.99), -0.038, 0.012);
      head.add(stud);
    }
  }

  // Sculpted 3D Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.068, 10), skinShadowMat);
  nose.rotation.x = Math.PI * 0.36;
  nose.position.set(0, -0.022, headR * 0.98);
  head.add(nose);

  // Expressive Eyes (sclera + dark iris + white catchlight) + Eyebrows
  const eyeY = 0.032;
  const eyeZ = headR * 0.88;
  const eyeX = 0.076;
  const whiteMat = mat("#ffffff", 0.2, 0.0);
  const pupilMat = mat("#111827", 0.12, 0.08);
  const browMat = mat(darken(hairColor, 0.85).getStyle(), 0.7);

  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), whiteMat);
    sclera.scale.set(1.05, avatar.faceStyle === "cool" || avatar.faceStyle === "dreamy" ? 0.72 : 1.0, 0.55);
    sclera.position.set(s * eyeX, eyeY, eyeZ);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), pupilMat);
    iris.scale.set(1, 1, 0.55);
    iris.position.set(s * eyeX, eyeY, eyeZ + 0.014);
    head.add(iris);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), whiteMat);
    shine.position.set(s * eyeX + 0.008, eyeY + 0.008, eyeZ + 0.023);
    head.add(shine);

    // Eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.015, 0.016), browMat);
    brow.position.set(s * eyeX, eyeY + 0.052, eyeZ + 0.012);
    brow.rotation.z =
      avatar.faceStyle === "fierce" ? s * -0.22 : avatar.faceStyle === "dreamy" ? s * 0.14 : s * 0.05;
    head.add(brow);
  }

  // Mouth
  const mouthMat = mat("#7c3f3f", 0.55);
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.009, 8, 12, Math.PI * 0.75),
    mouthMat
  );
  mouth.position.set(0, -0.072, headR * 0.87);
  mouth.rotation.z = Math.PI * 1.125;
  if (avatar.faceStyle === "cool") {
    mouth.scale.set(0.85, 0.45, 1);
  }
  head.add(mouth);

  // Facial Hair
  const fh = avatar.facialHair ?? "none";
  if (fh !== "none") {
    const fhMat = mat(hairColor, 0.75, 0.02);
    if (fh === "mustache" || fh === "van-dyke" || fh === "full-beard") {
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.024), fhMat);
      stache.position.set(0, -0.052, headR * 0.91);
      head.add(stache);
    }
    if (fh === "goatee" || fh === "van-dyke") {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), fhMat);
      chin.scale.set(0.95, 0.9, 0.75);
      chin.position.set(0, -0.135, headR * 0.78);
      head.add(chin);
    }
    if (fh === "full-beard" || fh === "stubble") {
      const jaw = new THREE.Mesh(
        new THREE.SphereGeometry(headR * (fh === "full-beard" ? 1.01 : 0.985), 16, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
        fh === "stubble" ? mat(hairColor, 0.9, 0, { transparent: true, opacity: 0.42 }) : fhMat
      );
      jaw.scale.set(0.97, 1.02, 0.98);
      jaw.position.y = -0.015;
      head.add(jaw);
    }
  }

  // ==================== HAIR (360° sculpted, tucked cleanly when wearing a hat!) ====================
  const hasHat = Boolean(avatar.hat && avatar.hat !== "none" && avatar.hat !== "headphones");
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  // Base skull cap (hugs back & top of head; shrunk slightly under hats so NOTHING ever pokes through!)
  const capScale = hasHat ? 0.93 : 1.04;
  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR * capScale, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  baseCap.scale.set(1.0, hasHat ? 0.92 : 1.05, 1.0);
  baseCap.position.set(0, hasHat ? 0.01 : 0.025, -0.012);
  hairGroup.add(baseCap);

  // Back of head hair shell (keeps rear 100% covered when turned around)
  const backShell = new THREE.Mesh(
    new THREE.SphereGeometry(headR * (hasHat ? 0.95 : 1.03), 18, 14, Math.PI * 0.68, Math.PI * 1.64, Math.PI * 0.12, Math.PI * 0.64),
    hairMat
  );
  backShell.position.set(0, 0.005, -0.018);
  hairGroup.add(backShell);

  const hs = avatar.hairStyle || "fade";
  if (hs === "fade") {
    if (!hasHat) {
      const topFade = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.09, 16), hairMat);
      topFade.scale.set(0.95, 1, 1.02);
      topFade.position.set(0, headR * 0.88, 0.01);
      hairGroup.add(topFade);
    }
  } else if (hs === "afro") {
    if (!hasHat) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.34, 20, 16), hairMat);
      puff.position.set(0, 0.08, -0.03);
      hairGroup.add(puff);
    } else {
      // Lower afro curls peeking cleanly below hat brim
      const lowPuff = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.92, 0.055, 10, 18), hairMat);
      lowPuff.rotation.x = Math.PI / 2;
      lowPuff.position.set(0, 0.01, -0.02);
      hairGroup.add(lowPuff);
    }
  } else if (hs === "long") {
    // Flowing back & side hair locks descending past shoulders
    const backCurtain = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.44, 14, 1, false, Math.PI * 0.65, Math.PI * 0.7), hairMat);
    backCurtain.position.set(0, -0.16, -0.03);
    hairGroup.add(backCurtain);
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.30, 6, 10), hairMat);
      sideLock.position.set(s * 0.21, -0.14, 0.01);
      hairGroup.add(sideLock);
    }
  } else if (hs === "bob") {
    const bobBack = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.235, 0.24, 16, 1, false, Math.PI * 0.58, Math.PI * 0.84), hairMat);
    bobBack.position.set(0, -0.06, -0.02);
    hairGroup.add(bobBack);
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 10), hairMat);
      cheek.position.set(s * 0.21, -0.05, 0.03);
      hairGroup.add(cheek);
    }
  } else if (hs === "ponytail") {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 12), topAccentMat);
    tie.position.set(0, hasHat ? -0.02 : 0.07, -headR * 1.02);
    hairGroup.add(tie);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.25, 8, 12), hairMat);
    tail.position.set(0, hasHat ? -0.16 : -0.07, -headR * 1.18);
    tail.rotation.x = 0.28;
    hairGroup.add(tail);
  } else if (hs === "buns") {
    if (!hasHat) {
      for (const s of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hairMat);
        bun.position.set(s * 0.19, 0.18, -0.05);
        hairGroup.add(bun);
      }
    } else {
      // Low twin buns cleanly below the hat brim
      for (const s of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), hairMat);
        bun.position.set(s * 0.19, -0.06, -0.14);
        hairGroup.add(bun);
      }
    }
  } else if (hs === "wavy") {
    if (!hasHat) {
      for (let i = -2; i <= 2; i++) {
        const wave = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
        wave.position.set(i * 0.068, headR * 0.86 - Math.abs(i) * 0.025, 0.05 - Math.abs(i) * 0.02);
        hairGroup.add(wave);
      }
    }
    for (const s of [-1, 1]) {
      const sideWave = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 10), hairMat);
      sideWave.position.set(s * 0.21, -0.04, -0.02);
      hairGroup.add(sideWave);
    }
  } else if (hs === "slick") {
    if (!hasHat) {
      const sweep = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.02, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hairMat);
      sweep.scale.set(0.95, 0.82, 1.12);
      sweep.position.set(0, 0.075, -0.03);
      hairGroup.add(sweep);
    }
  }

  // ==================== GLASSES ====================
  const glasses = avatar.glasses ?? "none";
  if (glasses !== "none") {
    const gGroup = new THREE.Group();
    const isDarkLens = glasses === "aviators" || glasses === "wayfarers" || glasses === "cat-eye";
    const frameMat = mat(
      glasses === "round-wire" || glasses === "aviators" ? "#d4af37" : glasses === "rimless" ? "#cbd5e1" : "#111827",
      0.28,
      0.7
    );
    const lensMat = mat(
      isDarkLens ? "#0f172a" : "#e0f2fe",
      0.1,
      0.55,
      { transparent: true, opacity: isDarkLens ? 0.88 : 0.32 }
    );
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(
        glasses === "round-wire" ? new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16) : new THREE.BoxGeometry(0.095, 0.062, 0.012),
        lensMat
      );
      if (glasses === "round-wire") lens.rotation.x = Math.PI / 2;
      lens.position.set(s * 0.076, eyeY, eyeZ + 0.045);
      gGroup.add(lens);

      if (glasses !== "rimless") {
        const rim = new THREE.Mesh(
          glasses === "round-wire" ? new THREE.TorusGeometry(0.05, 0.008, 6, 16) : new THREE.BoxGeometry(0.104, 0.07, 0.01),
          frameMat
        );
        rim.position.set(s * 0.076, eyeY, eyeZ + 0.04);
        gGroup.add(rim);
      }
      // Temple arms reaching back to ears
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.22), frameMat);
      arm.position.set(s * 0.132, eyeY + 0.005, eyeZ - 0.065);
      gGroup.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), frameMat);
    bridge.position.set(0, eyeY + 0.012, eyeZ + 0.045);
    gGroup.add(bridge);
    head.add(gGroup);
  }

  // ==================== HATS (Generous solid crown = ZERO hair/skull clipping!) ====================
  if (hasHat) {
    const hatGroup = new THREE.Group();
    const hatPrimary = mat(darken(outfit.topColor, 0.65).getStyle(), 0.72, 0.05);
    const hatTrim = mat(outfit.accentColor || "#f59e0b", 0.55, 0.15);
    const hatType = avatar.hat!;

    if (hatType === "snapback" || hatType === "backwards-snapback" || hatType === "cap") {
      const isBackwards = hatType === "backwards-snapback";
      const isCurved = hatType === "cap";

      // Solid generous dome crown enclosing top of skull completely
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.12, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hatPrimary
      );
      crown.scale.set(1.0, 1.05, 1.02);
      crown.position.set(0, 0.035, 0);
      hatGroup.add(crown);

      // Crown bottom sweatband ring
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.11, headR * 1.12, 0.045, 22),
        hatPrimary
      );
      band.position.set(0, 0.048, 0);
      hatGroup.add(band);

      // Top button
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), hatTrim);
      btn.position.set(0, headR * 1.18 + 0.03, 0);
      hatGroup.add(btn);

      // Bill / Visor: forward for snapback & cap, BOLD unmistakable rear-projecting flat bill for backwards-snapback!
      const billDir = isBackwards ? -1 : 1;
      const billLen = isBackwards ? 0.24 : 0.21;
      const bill = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 0.96, headR * 0.98, 0.022, 20),
        isBackwards ? hatTrim : hatPrimary
      );
      bill.scale.set(0.95, 1, 1.12);
      bill.position.set(0, 0.048, billDir * (headR * 0.68 + billLen * 0.28));
      if (isCurved) {
        bill.rotation.x = 0.14;
      } else {
        bill.rotation.x = isBackwards ? -0.04 : 0.03;
      }
      hatGroup.add(bill);

      // Front emblem (on snapback/cap) OR unmistakable front snapback arch cutout & adjustable strap (on backwards-snapback)!
      if (isBackwards) {
        const archCutout = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.068, 0.024),
          skinMat
        );
        archCutout.position.set(0, 0.062, headR * 1.09);
        hatGroup.add(archCutout);

        const snapStrap = new THREE.Mesh(
          new THREE.BoxGeometry(0.125, 0.022, 0.03),
          mat("#0f172a", 0.5)
        );
        snapStrap.position.set(0, 0.045, headR * 1.105);
        hatGroup.add(snapStrap);
      } else {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.018), hatTrim);
        patch.position.set(0, 0.115, headR * 1.08);
        hatGroup.add(patch);
      }
    } else if (hatType === "beanie") {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.13, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.60),
        hatPrimary
      );
      dome.scale.set(1.0, 1.16, 1.02);
      dome.position.set(0, 0.045, -0.01);
      hatGroup.add(dome);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 1.06, 0.044, 10, 24),
        mat(darken(outfit.topColor, 0.52).getStyle(), 0.85)
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.062, 0);
      hatGroup.add(cuff);
    } else if (hatType === "bucket-hat") {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.02, headR * 1.13, 0.17, 22),
        hatPrimary
      );
      top.position.set(0, 0.14, 0);
      hatGroup.add(top);

      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.13, headR * 1.48, 0.075, 24, 1, true),
        hatPrimary
      );
      brim.material.side = THREE.DoubleSide;
      brim.position.set(0, 0.045, 0);
      hatGroup.add(brim);
    } else if (hatType === "fedora") {
      const feltMat = mat("#5c4033", 0.78, 0.04);
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 0.88, headR * 1.10, 0.21, 20),
        feltMat
      );
      crown.position.set(0, 0.155, 0);
      hatGroup.add(crown);

      const ribbon = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.08, headR * 1.11, 0.04, 20),
        mat("#1e293b", 0.5)
      );
      ribbon.position.set(0, 0.072, 0);
      hatGroup.add(ribbon);

      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.68, headR * 1.68, 0.022, 26),
        feltMat
      );
      brim.scale.set(1.0, 1, 1.08);
      brim.position.set(0, 0.055, 0);
      hatGroup.add(brim);
    }

    head.add(hatGroup);
  }

  // ==================== PC-ONLY 3D STUDIO HEADPHONES ====================
  const headphones = new THREE.Group();
  headphones.visible = isAtStudioPc;
  {
    const hpFrameMat = mat("#1e293b", 0.35, 0.5);
    const hpPadMat = mat("#0f172a", 0.82, 0.05);
    const hpAccentMat = mat("#38bdf8", 0.25, 0.6, { emissive: new THREE.Color("#0ea5e9"), emissiveIntensity: 0.45 });

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(headR * 1.18, 0.024, 10, 24, Math.PI),
      hpFrameMat
    );
    arch.position.set(0, 0.02, 0);
    headphones.add(arch);

    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.056, 16), hpFrameMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * (headR * 1.14), -0.005, 0);
      headphones.add(cup);

      const pad = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 16), hpPadMat);
      pad.rotation.y = Math.PI / 2;
      pad.position.set(s * (headR * 1.06), -0.005, 0);
      headphones.add(pad);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 16), hpAccentMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * (headR * 1.24), -0.005, 0);
      headphones.add(ring);
    }
  }
  head.add(headphones);

  // ==================== LEGS & SHOES (Articulated Hip + Knee!) ====================
  const isSkirt = outfit.bottomStyle === "skirt";
  const isShorts = outfit.bottomStyle === "shorts";
  const isBaggy = outfit.bottomStyle === "baggy" || outfit.bottomStyle === "wideleg" || outfit.bottomStyle === "cargo";
  const legRTop = isBaggy ? 0.084 : 0.070;
  const legRMid = isBaggy ? 0.080 : 0.058;
  const legRBot = isBaggy ? 0.078 : 0.052;

  if (isSkirt) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155 * sizeMul.hip, 0.24 * sizeMul.hip, 0.30, 18),
      bottomMat
    );
    skirt.scale.set(1.06, 1, 0.82);
    skirt.position.y = -0.14;
    hips.add(skirt);
  }

  function buildLeg(side: -1 | 1): { leg: THREE.Group; knee: THREE.Group } {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095 * sizeMul.hip, -0.04, 0);

    // Thigh
    const thighMat = isSkirt ? skinMat : bottomMat;
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(legRTop, legRMid, 0.28, 12),
      thighMat
    );
    thigh.position.y = -0.14;
    leg.add(thigh);

    // Cargo pocket accent
    if (outfit.bottomStyle === "cargo") {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.085), bottomDarkMat);
      pocket.position.set(side * (legRMid + 0.008), -0.18, 0.01);
      leg.add(pocket);
    }

    // Knee joint
    const knee = new THREE.Group();
    knee.position.y = -0.28;
    leg.add(knee);

    // Shin
    const shinMat = isSkirt || isShorts ? skinMat : bottomMat;
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(legRMid * 0.96, legRBot, 0.24, 12),
      shinMat
    );
    shin.position.y = -0.12;
    knee.add(shin);

    // Chunky Stylized 3D Shoe
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.26, 0.035);
    const isPlatform = outfit.shoeStyle === "platform";
    const isHightop = outfit.shoeStyle === "hightops" || outfit.shoeStyle === "chelsea";
    const soleH = isPlatform ? 0.055 : 0.034;

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, soleH, 0.21),
      outfit.shoeStyle === "chelsea" || outfit.shoeStyle === "loafers" ? darkSoleMat : soleMat
    );
    sole.position.y = -0.018;
    shoeGroup.add(sole);

    const upperH = isHightop ? 0.115 : 0.072;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.108, upperH, 0.185), shoeMat);
    upper.position.set(0, soleH * 0.5 + upperH * 0.35 - 0.015, -0.005);
    shoeGroup.add(upper);

    // Rounded toe box
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), shoeMat);
    toe.scale.set(1.0, 0.65, 0.95);
    toe.position.set(0, soleH * 0.45 + 0.008, 0.075);
    shoeGroup.add(toe);

    knee.add(shoeGroup);
    return { leg, knee };
  }

  const leftL = buildLeg(-1);
  const rightL = buildLeg(1);
  hips.add(leftL.leg, rightL.leg);

  setShadow(root, true, true);

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftL.leg,
    rightLeg: rightL.leg,
    leftKnee: leftL.knee,
    rightKnee: rightL.knee,
    headphones,
    currentYaw: 0,
    configKey: avatarConfigKey(avatar, isAtStudioPc)
  };
}

/** Smoothly animate an AuraRig each frame (walk, bent-knee sit, dance, wave, hop, idle). */
export function updateAuraRigAnimation(
  rig: AuraRig,
  opts: {
    targetYaw: number;
    moving: boolean;
    walkPhase: number;
    action?: CharacterAction;
    time: number;
    beatPulse?: number;
    isAtStudioPc?: boolean;
    dt: number;
    snapYaw?: boolean;
  }
) {
  // Shortest-angle smooth yaw interpolation
  if (opts.snapYaw) {
    rig.currentYaw = opts.targetYaw;
  } else {
    let diff = opts.targetYaw - rig.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.currentYaw += diff * Math.min(1, opts.dt * 13);
  }
  rig.root.rotation.y = rig.currentYaw;
  rig.headphones.visible = Boolean(opts.isAtStudioPc);

  // Reset base pose
  rig.hips.position.set(0, 0.62, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0.08);
  rig.rightArm.rotation.set(0, 0, -0.08);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);

  const act = opts.action ?? "idle";
  const t = opts.time;

  if (act === "sit" && !opts.moving) {
    // Realistic bent-knee seated pose!
    rig.hips.position.set(0, 0.41, 0.02);
    rig.torso.rotation.x = 0.06;
    rig.leftLeg.rotation.x = -Math.PI * 0.47;
    rig.rightLeg.rotation.x = -Math.PI * 0.47;
    rig.leftLeg.rotation.z = -0.06;
    rig.rightLeg.rotation.z = 0.06;
    rig.leftKnee.rotation.x = Math.PI * 0.48;
    rig.rightKnee.rotation.x = Math.PI * 0.48;
    // Relaxed arms resting on thighs/lap
    rig.leftArm.rotation.x = -0.42;
    rig.rightArm.rotation.x = -0.42;
    rig.leftArm.rotation.z = 0.12;
    rig.rightArm.rotation.z = -0.12;
    rig.head.rotation.y = Math.sin(t * 1.1) * 0.06;
    return;
  }

  if (opts.moving) {
    const p = opts.walkPhase;
    const stride = Math.sin(p);
    rig.hips.position.y = 0.62 + Math.abs(Math.cos(p)) * 0.045;
    rig.leftLeg.rotation.x = stride * 0.58;
    rig.rightLeg.rotation.x = -stride * 0.58;
    rig.leftKnee.rotation.x = Math.max(0, -stride) * 0.55;
    rig.rightKnee.rotation.x = Math.max(0, stride) * 0.55;
    rig.leftArm.rotation.x = -stride * 0.48;
    rig.rightArm.rotation.x = stride * 0.48;
    rig.torso.rotation.y = stride * 0.06;
    return;
  }

  if (act === "dance") {
    const pulse = opts.beatPulse ?? 0.3;
    const groove = Math.sin(t * 7.5);
    const bounce = Math.abs(Math.cos(t * 7.5));
    rig.hips.position.y = 0.60 + bounce * (0.065 + pulse * 0.04);
    rig.hips.rotation.z = groove * 0.08;
    rig.torso.rotation.y = groove * 0.16;
    rig.head.rotation.z = -groove * 0.10;
    rig.leftArm.rotation.x = -0.85 + groove * 0.4;
    rig.rightArm.rotation.x = -0.85 - groove * 0.4;
    rig.leftArm.rotation.z = 0.35 + bounce * 0.25;
    rig.rightArm.rotation.z = -0.35 - bounce * 0.25;
    rig.leftKnee.rotation.x = bounce * 0.22;
    rig.rightKnee.rotation.x = (1 - bounce) * 0.22;
    return;
  }

  if (act === "wave") {
    rig.rightArm.rotation.z = -2.55 + Math.sin(t * 10) * 0.32;
    rig.rightArm.rotation.x = -0.25;
    rig.head.rotation.z = -0.08;
    rig.hips.position.y = 0.62 + Math.sin(t * 3) * 0.012;
    return;
  }

  if (act === "hop") {
    const hopCycle = Math.abs(Math.sin(t * 6.5));
    rig.hips.position.y = 0.62 + hopCycle * 0.26;
    rig.leftArm.rotation.z = 2.65;
    rig.rightArm.rotation.z = -2.65;
    rig.leftKnee.rotation.x = (1 - hopCycle) * 0.25;
    rig.rightKnee.rotation.x = (1 - hopCycle) * 0.25;
    return;
  }

  // Subtle idle breathing + headphones head-nod when creating music at Studio PC
  const breath = Math.sin(t * 2.4);
  rig.hips.position.y = 0.62 + breath * 0.01;
  if (opts.isAtStudioPc) {
    rig.head.rotation.x = Math.sin(t * 6.0) * 0.09;
    rig.leftArm.rotation.x = -0.55;
    rig.rightArm.rotation.x = -0.55;
  }
}
