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
  roughness = 0.68,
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

/** Build a smooth, organic, contoured 3D torso via LatheGeometry (no boxy cylinders/boxes!). */
function makeSculptedTorsoGeo(
  botR: number,
  waistR: number,
  chestR: number,
  neckR: number,
  height: number
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(botR, 0.015),
    new THREE.Vector2(waistR, height * 0.28),
    new THREE.Vector2(chestR * 0.96, height * 0.62),
    new THREE.Vector2(chestR, height * 0.84),
    new THREE.Vector2(chestR * 0.84, height * 0.96),
    new THREE.Vector2(neckR, height),
    new THREE.Vector2(0.001, height)
  ];
  return new THREE.LatheGeometry(pts, 22);
}

/** Build a smooth, organic, less-boxy articulated 3D Aura rig matching every AvatarConfig option. */
export function buildAuraRig(avatar: AvatarConfig, isAtStudioPc = false): AuraRig {
  const outfit = resolveAvatarOutfit(avatar);
  const root = new THREE.Group();
  root.name = "aura-root";

  const sizeMul =
    avatar.bodySize === "slim"
      ? { w: 0.88, d: 0.88, hip: 0.88, shoulder: 0.90, waist: 0.80 }
      : avatar.bodySize === "broad"
      ? { w: 1.16, d: 1.08, hip: 1.06, shoulder: 1.20, waist: 1.08 }
      : avatar.bodySize === "curvy"
      ? { w: 0.96, d: 1.02, hip: 1.18, shoulder: 0.94, waist: 0.82 }
      : { w: 1.0, d: 1.0, hip: 1.0, shoulder: 1.0, waist: 0.92 };

  const skinMat = mat(avatar.skinTone || "#d9a077", 0.54, 0.02);
  const skinShadowMat = mat(darken(avatar.skinTone || "#d9a077", 0.86).getStyle(), 0.58, 0.02);
  const hairColor = avatar.hairColor || "#1f1a17";
  const hairMat = mat(hairColor, 0.58, 0.05);
  const topMat = mat(outfit.topColor, 0.74, 0.04);
  const topDarkMat = mat(darken(outfit.topColor, 0.78).getStyle(), 0.78, 0.04);
  const topAccentMat = mat(outfit.accentColor || lighten(outfit.topColor, 0.3).getStyle(), 0.60, 0.1);
  const bottomMat = mat(outfit.bottomColor, 0.78, 0.03);
  const bottomDarkMat = mat(darken(outfit.bottomColor, 0.8).getStyle(), 0.82, 0.03);
  const shoeMat = mat(outfit.shoeColor, 0.42, 0.08);
  const soleMat = mat("#f1f5f9", 0.58, 0.03);
  const darkSoleMat = mat("#1e293b", 0.64, 0.04);

  const hips = new THREE.Group();
  hips.position.y = 0.62;
  root.add(hips);

  // Smooth rounded pelvis / hips
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(0.165 * sizeMul.hip, 20, 14),
    bottomMat
  );
  pelvis.scale.set(1.06, 0.66, 0.78);
  pelvis.position.y = 0.02;
  hips.add(pelvis);

  // Soft curved waistband / belt
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.145 * sizeMul.hip, 0.018, 10, 24),
    mat("#1e293b", 0.42, 0.25)
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.79, 1);
  belt.position.y = 0.075;
  hips.add(belt);

  // ==================== SCULPTED ORGANIC TORSO ====================
  const torso = new THREE.Group();
  torso.position.y = 0.07;
  hips.add(torso);

  const isCropped = outfit.topStyle === "cropped";
  const isTank = outfit.topStyle === "tank";
  const isOvershirt = outfit.topStyle === "overshirt";
  const isButtondown = outfit.topStyle === "buttondown";
  const isHoodie = outfit.topStyle === "hoodie";
  const isJacket = outfit.topStyle === "bomber" || outfit.topStyle === "moto" || outfit.topStyle === "blazer" || outfit.topStyle === "tech";
  const isSweater = outfit.topStyle === "sweater";

  const torsoH = isCropped ? 0.31 : 0.42;
  const torsoBaseY = isCropped ? 0.10 : 0.0;

  if (isCropped) {
    const midriff = new THREE.Mesh(
      makeSculptedTorsoGeo(0.142 * sizeMul.hip, 0.128 * sizeMul.waist, 0.136 * sizeMul.w, 0.132 * sizeMul.w, 0.13),
      skinMat
    );
    midriff.scale.set(1.04, 1, 0.75);
    torso.add(midriff);
  }

  // Smooth contoured torso via LatheGeometry
  const chestGeo = makeSculptedTorsoGeo(
    (isHoodie || isOvershirt ? 0.168 : 0.148) * sizeMul.w,
    (isHoodie || isOvershirt ? 0.162 : 0.138) * sizeMul.waist,
    0.175 * sizeMul.shoulder,
    0.078,
    torsoH
  );
  const chest = new THREE.Mesh(
    chestGeo,
    isOvershirt ? mat("#f3f4f6", 0.74, 0.02) : topMat
  );
  chest.scale.set(1.05, 1, 0.76);
  chest.position.y = torsoBaseY;
  torso.add(chest);

  // Tank exposed shoulders + smooth curved straps
  if (isTank) {
    const skinCollar = new THREE.Mesh(
      new THREE.SphereGeometry(0.165 * sizeMul.shoulder, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      skinMat
    );
    skinCollar.scale.set(1.06, 0.48, 0.75);
    skinCollar.position.y = torsoBaseY + torsoH * 0.74;
    torso.add(skinCollar);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.09, 6, 10), topMat);
      strap.position.set(s * 0.11 * sizeMul.shoulder, torsoBaseY + torsoH * 0.88, 0.01);
      strap.rotation.x = 0.25;
      torso.add(strap);
    }
  }

  // Open layered overshirt / jacket contoured side wraps
  if (isOvershirt || isJacket) {
    const panelMat = isOvershirt ? topMat : topDarkMat;
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.068 * sizeMul.w, torsoH * 0.72, 8, 12),
        panelMat
      );
      panel.scale.set(0.85, 1, 0.95);
      panel.position.set(s * 0.105 * sizeMul.w, torsoBaseY + torsoH * 0.48, 0.055);
      torso.add(panel);
    }
    if (isJacket) {
      const zip = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, torsoH * 0.78, 4, 8), mat("#cbd5e1", 0.25, 0.8));
      zip.position.set(0, torsoBaseY + torsoH * 0.48, 0.132 * sizeMul.d);
      torso.add(zip);
    }
  }

  // Button-down collar & smooth placket
  if (isButtondown || outfit.topStyle === "linen") {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 18), topDarkMat);
    collar.rotation.x = Math.PI * 0.45;
    collar.position.set(0, torsoBaseY + torsoH * 0.95, 0.01);
    torso.add(collar);
  }

  // Hoodie: soft 3D rolled hood behind neck + rounded front kangaroo pouch + drawstrings
  if (isHoodie) {
    const hoodBack = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.048, 12, 20, Math.PI * 1.25), topDarkMat);
    hoodBack.position.set(0, torsoBaseY + torsoH * 0.95, -0.045);
    hoodBack.rotation.x = Math.PI * 0.42;
    hoodBack.rotation.z = -Math.PI * 0.12;
    torso.add(hoodBack);

    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12 * sizeMul.w, 8, 12), topDarkMat);
    pocket.rotation.z = Math.PI / 2;
    pocket.scale.set(1, 1, 0.45);
    pocket.position.set(0, torsoBaseY + 0.13, 0.122 * sizeMul.d);
    torso.add(pocket);

    for (const s of [-1, 1]) {
      const str = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.11, 4, 8), mat("#f8fafc", 0.7));
      str.position.set(s * 0.036, torsoBaseY + 0.30, 0.134 * sizeMul.d);
      torso.add(str);
    }
  }

  if (isSweater) {
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.148 * sizeMul.w, 0.022, 8, 22), topDarkMat);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.05, 0.76, 1);
    hem.position.y = torsoBaseY + 0.02;
    torso.add(hem);
  }

  // Smooth tapered neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.12, 16), skinMat);
  neck.position.y = 0.45;
  torso.add(neck);

  // Necklaces / Chains
  const jewelry = avatar.jewelry ?? "none";
  if (jewelry === "gold-chain" || jewelry === "silver-chain" || jewelry === "chain-watch" || jewelry === "layered-chain") {
    const chainColor = jewelry === "silver-chain" ? "#e2e8f0" : "#f5c542";
    const chainMat = mat(chainColor, 0.2, 0.88);
    const chain1 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 22), chainMat);
    chain1.position.set(0, 0.40, 0.038);
    chain1.rotation.x = Math.PI * 0.42;
    torso.add(chain1);
    if (jewelry === "layered-chain") {
      const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.01, 8, 24), chainMat);
      chain2.position.set(0, 0.36, 0.056);
      chain2.rotation.x = Math.PI * 0.38;
      torso.add(chain2);
      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), chainMat);
      pendant.position.set(0, 0.28, 0.145);
      torso.add(pendant);
    }
  } else if (jewelry === "pearl-necklace") {
    const pearlMat = mat("#f8fafc", 0.22, 0.15);
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * 0.65 + (i / 11) * Math.PI * 1.3;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pearlMat);
      p.position.set(Math.sin(ang) * 0.088, 0.395 - Math.cos(ang) * 0.02, Math.cos(ang) * 0.088 + 0.01);
      torso.add(p);
    }
  }

  // ==================== SMOOTH ORGANIC CAPSULE ARMS ====================
  const shortSleeve = outfit.topStyle === "tee" || outfit.topStyle === "cropped" || outfit.topStyle === "linen";
  const sleeveless = isTank;

  function buildArm(side: -1 | 1): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * (0.205 * sizeMul.shoulder), 0.37, 0);

    // Smooth rounded shoulder deltoid
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 14, 12),
      sleeveless ? skinMat : topMat
    );
    shoulder.scale.set(1.0, 1.05, 0.92);
    arm.add(shoulder);

    // Smooth capsule upper arm
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.14, 8, 12),
      sleeveless ? skinMat : topMat
    );
    upper.position.y = -0.105;
    arm.add(upper);

    // Smooth capsule forearm
    const lower = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.040, 0.135, 8, 12),
      sleeveless || shortSleeve ? skinMat : topMat
    );
    lower.position.y = -0.275;
    arm.add(lower);

    // Sculpted rounded hand + thumb
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), skinMat);
    hand.scale.set(0.88, 1.15, 0.78);
    hand.position.y = -0.395;
    arm.add(hand);

    if (side === -1 && (jewelry === "watch" || jewelry === "chain-watch")) {
      const bandColor = jewelry === "chain-watch" ? "#f5c542" : "#cbd5e1";
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.043, 0.011, 8, 16),
        mat(bandColor, 0.22, 0.85)
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.34;
      arm.add(band);
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.012, 14),
        mat("#0f172a", 0.15, 0.5)
      );
      face.rotation.z = Math.PI / 2;
      face.position.set(-0.042, -0.34, 0.012);
      arm.add(face);
    }

    return arm;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm, rightArm);

  // ==================== SMOOTH SCULPTED HEAD & FACE ====================
  const head = new THREE.Group();
  head.position.y = 0.69;
  torso.add(head);

  const headR = 0.232;
  // Upper cranium + subtly tapered rounded jaw/chin so head feels organic rather than a ball
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 26, 22), skinMat);
  skull.scale.set(0.95, 1.05, 0.96);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.74, 20, 14), skinMat);
  jaw.scale.set(0.94, 0.88, 0.94);
  jaw.position.set(0, -0.088, 0.025);
  head.add(jaw);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), skinMat);
    ear.scale.set(0.52, 1.02, 0.84);
    ear.position.set(s * headR * 0.94, -0.01, -0.01);
    head.add(ear);

    if (jewelry === "hoop-earrings") {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 14), mat("#f5c542", 0.2, 0.88));
      hoop.position.set(s * (headR * 0.97), -0.056, 0.005);
      hoop.rotation.y = Math.PI / 2;
      head.add(hoop);
    } else if (jewelry === "gold-studs") {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), mat("#f5c542", 0.2, 0.9));
      stud.position.set(s * (headR * 0.98), -0.038, 0.012);
      head.add(stud);
    }
  }

  // Smooth sculpted 3D Nose
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.036, 6, 10), skinShadowMat);
  nose.rotation.x = 0.28;
  nose.position.set(0, -0.018, headR * 0.95);
  head.add(nose);

  // Expressive Eyes + Catchlights + Rounded Eyebrows
  const eyeY = 0.032;
  const eyeZ = headR * 0.88;
  const eyeX = 0.074;
  const whiteMat = mat("#ffffff", 0.18, 0.0);
  const pupilMat = mat("#111827", 0.1, 0.08);
  const browMat = mat(darken(hairColor, 0.85).getStyle(), 0.68);

  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.033, 14, 12), whiteMat);
    sclera.scale.set(1.05, avatar.faceStyle === "cool" || avatar.faceStyle === "dreamy" ? 0.72 : 1.0, 0.55);
    sclera.position.set(s * eyeX, eyeY, eyeZ);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), pupilMat);
    iris.scale.set(1, 1, 0.55);
    iris.position.set(s * eyeX, eyeY, eyeZ + 0.014);
    head.add(iris);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), whiteMat);
    shine.position.set(s * eyeX + 0.008, eyeY + 0.008, eyeZ + 0.023);
    head.add(shine);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.048, 4, 8), browMat);
    brow.rotation.z =
      Math.PI / 2 + (avatar.faceStyle === "fierce" ? s * -0.22 : avatar.faceStyle === "dreamy" ? s * 0.14 : s * 0.05);
    brow.position.set(s * eyeX, eyeY + 0.052, eyeZ + 0.012);
    head.add(brow);
  }

  // Smooth Smile / Mouth
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.035, 0.009, 8, 14, Math.PI * 0.75),
    mat("#854444", 0.5)
  );
  mouth.position.set(0, -0.074, headR * 0.87);
  mouth.rotation.z = Math.PI * 1.125;
  if (avatar.faceStyle === "cool") mouth.scale.set(0.85, 0.45, 1);
  head.add(mouth);

  // Facial Hair
  const fh = avatar.facialHair ?? "none";
  if (fh !== "none") {
    const fhMat = mat(hairColor, 0.72, 0.02);
    if (fh === "mustache" || fh === "van-dyke" || fh === "full-beard") {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.072, 6, 10), fhMat);
      stache.rotation.z = Math.PI / 2;
      stache.position.set(0, -0.052, headR * 0.90);
      head.add(stache);
    }
    if (fh === "goatee" || fh === "van-dyke") {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), fhMat);
      chin.scale.set(0.95, 0.9, 0.75);
      chin.position.set(0, -0.14, headR * 0.78);
      head.add(chin);
    }
    if (fh === "full-beard" || fh === "stubble") {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(headR * (fh === "full-beard" ? 0.99 : 0.96), 18, 14, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42),
        fh === "stubble" ? mat(hairColor, 0.9, 0, { transparent: true, opacity: 0.42 }) : fhMat
      );
      beard.scale.set(0.96, 1.04, 0.98);
      beard.position.y = -0.02;
      head.add(beard);
    }
  }

  // ==================== HAIR (360° sculpted, tucked cleanly under hats!) ====================
  const hasHat = Boolean(avatar.hat && avatar.hat !== "none" && avatar.hat !== "headphones");
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  const capScale = hasHat ? 0.92 : 1.04;
  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR * capScale, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  baseCap.scale.set(1.0, hasHat ? 0.90 : 1.05, 1.0);
  baseCap.position.set(0, hasHat ? 0.01 : 0.025, -0.012);
  hairGroup.add(baseCap);

  const backShell = new THREE.Mesh(
    new THREE.SphereGeometry(headR * (hasHat ? 0.94 : 1.03), 20, 14, Math.PI * 0.68, Math.PI * 1.64, Math.PI * 0.12, Math.PI * 0.64),
    hairMat
  );
  backShell.position.set(0, 0.005, -0.018);
  hairGroup.add(backShell);

  const hs = avatar.hairStyle || "fade";
  if (hs === "fade") {
    if (!hasHat) {
      const topFade = new THREE.Mesh(new THREE.SphereGeometry(0.195, 18, 12), hairMat);
      topFade.scale.set(0.95, 0.46, 1.02);
      topFade.position.set(0, headR * 0.88, 0.005);
      hairGroup.add(topFade);
    }
  } else if (hs === "afro") {
    if (!hasHat) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.34, 22, 18), hairMat);
      puff.position.set(0, 0.08, -0.03);
      hairGroup.add(puff);
    } else {
      const lowPuff = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.92, 0.055, 10, 18), hairMat);
      lowPuff.rotation.x = Math.PI / 2;
      lowPuff.position.set(0, 0.01, -0.02);
      hairGroup.add(lowPuff);
    }
  } else if (hs === "long") {
    const backCurtain = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.245, 0.44, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7), hairMat);
    backCurtain.position.set(0, -0.16, -0.03);
    hairGroup.add(backCurtain);
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.30, 6, 10), hairMat);
      sideLock.position.set(s * 0.205, -0.14, 0.01);
      hairGroup.add(sideLock);
    }
  } else if (hs === "bob") {
    const bobBack = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.235, 0.24, 16, 1, false, Math.PI * 0.58, Math.PI * 0.84), hairMat);
    bobBack.position.set(0, -0.06, -0.02);
    hairGroup.add(bobBack);
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 10), hairMat);
      cheek.position.set(s * 0.205, -0.05, 0.03);
      hairGroup.add(cheek);
    }
  } else if (hs === "ponytail") {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 12), topAccentMat);
    tie.position.set(0, hasHat ? -0.02 : 0.07, -headR * 1.02);
    hairGroup.add(tie);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.25, 8, 12), hairMat);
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
      sideWave.position.set(s * 0.205, -0.04, -0.02);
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
      0.26,
      0.7
    );
    const lensMat = mat(
      isDarkLens ? "#0f172a" : "#e0f2fe",
      0.1,
      0.55,
      { transparent: true, opacity: isDarkLens ? 0.88 : 0.32 }
    );
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 16), lensMat);
      lens.rotation.x = Math.PI / 2;
      if (glasses !== "round-wire") lens.scale.set(1.12, 1, 0.78);
      lens.position.set(s * 0.074, eyeY, eyeZ + 0.045);
      gGroup.add(lens);

      if (glasses !== "rimless") {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 8, 18), frameMat);
        if (glasses !== "round-wire") rim.scale.set(1.12, 0.78, 1);
        rim.position.set(s * 0.074, eyeY, eyeZ + 0.042);
        gGroup.add(rim);
      }
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.21, 4, 8), frameMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(s * 0.130, eyeY + 0.005, eyeZ - 0.065);
      gGroup.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.046, 4, 8), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, eyeY + 0.012, eyeZ + 0.045);
    gGroup.add(bridge);
    head.add(gGroup);
  }

  // ==================== HATS (Zero Hair/Skull Clipping!) ====================
  if (hasHat) {
    const hatGroup = new THREE.Group();
    const hatPrimary = mat(darken(outfit.topColor, 0.65).getStyle(), 0.72, 0.05);
    const hatTrim = mat(outfit.accentColor || "#f59e0b", 0.55, 0.15);
    const hatType = avatar.hat!;

    if (hatType === "snapback" || hatType === "backwards-snapback" || hatType === "cap") {
      const isBackwards = hatType === "backwards-snapback";
      const isCurved = hatType === "cap";

      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.13, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hatPrimary
      );
      crown.scale.set(1.0, 1.05, 1.02);
      crown.position.set(0, 0.035, 0);
      hatGroup.add(crown);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.12, headR * 1.13, 0.045, 24),
        hatPrimary
      );
      band.position.set(0, 0.048, 0);
      hatGroup.add(band);

      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), hatTrim);
      btn.position.set(0, headR * 1.19 + 0.03, 0);
      hatGroup.add(btn);

      const billDir = isBackwards ? -1 : 1;
      const billLen = isBackwards ? 0.24 : 0.21;
      const bill = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 0.96, headR * 0.98, 0.022, 22),
        isBackwards ? hatTrim : hatPrimary
      );
      bill.scale.set(0.95, 1, 1.12);
      bill.position.set(0, 0.048, billDir * (headR * 0.68 + billLen * 0.28));
      bill.rotation.x = isCurved ? 0.14 : isBackwards ? -0.04 : 0.03;
      hatGroup.add(bill);

      if (isBackwards) {
        const archCutout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.022, 14, 1, false, 0, Math.PI), skinMat);
        archCutout.rotation.x = Math.PI / 2;
        archCutout.position.set(0, 0.052, headR * 1.10);
        hatGroup.add(archCutout);

        const snapStrap = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.11, 4, 8), mat("#0f172a", 0.5));
        snapStrap.rotation.z = Math.PI / 2;
        snapStrap.position.set(0, 0.045, headR * 1.115);
        hatGroup.add(snapStrap);
      } else {
        const patch = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.036, 4, 8), hatTrim);
        patch.rotation.z = Math.PI / 2;
        patch.position.set(0, 0.115, headR * 1.09);
        hatGroup.add(patch);
      }
    } else if (hatType === "beanie") {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.14, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.60),
        hatPrimary
      );
      dome.scale.set(1.0, 1.16, 1.02);
      dome.position.set(0, 0.045, -0.01);
      hatGroup.add(dome);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 1.07, 0.044, 12, 24),
        mat(darken(outfit.topColor, 0.52).getStyle(), 0.85)
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.062, 0);
      hatGroup.add(cuff);
    } else if (hatType === "bucket-hat") {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.02, headR * 1.14, 0.17, 24), hatPrimary);
      top.position.set(0, 0.14, 0);
      hatGroup.add(top);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.14, headR * 1.48, 0.075, 24, 1, true), hatPrimary);
      brim.material.side = THREE.DoubleSide;
      brim.position.set(0, 0.045, 0);
      hatGroup.add(brim);
    } else if (hatType === "fedora") {
      const feltMat = mat("#5c4033", 0.78, 0.04);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.88, headR * 1.11, 0.21, 22), feltMat);
      crown.position.set(0, 0.155, 0);
      hatGroup.add(crown);

      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.09, headR * 1.12, 0.04, 22), mat("#1e293b", 0.5));
      ribbon.position.set(0, 0.072, 0);
      hatGroup.add(ribbon);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.68, headR * 1.68, 0.022, 26), feltMat);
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

    const arch = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.18, 0.024, 10, 24, Math.PI), hpFrameMat);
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

  // ==================== SMOOTH ORGANIC CAPSULE LEGS & SCULPTED SNEAKERS ====================
  const isSkirt = outfit.bottomStyle === "skirt";
  const isShorts = outfit.bottomStyle === "shorts";
  const isBaggy = outfit.bottomStyle === "baggy" || outfit.bottomStyle === "wideleg" || outfit.bottomStyle === "cargo";
  const legR = isBaggy ? 0.076 : 0.058;

  if (isSkirt) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155 * sizeMul.hip, 0.245 * sizeMul.hip, 0.30, 22),
      bottomMat
    );
    skirt.scale.set(1.06, 1, 0.82);
    skirt.position.y = -0.14;
    hips.add(skirt);
  }

  function buildLeg(side: -1 | 1): { leg: THREE.Group; knee: THREE.Group } {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095 * sizeMul.hip, -0.04, 0);

    // Smooth capsule thigh
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(legR, 0.16, 8, 14),
      isSkirt ? skinMat : bottomMat
    );
    thigh.position.y = -0.14;
    leg.add(thigh);

    if (outfit.bottomStyle === "cargo") {
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 6, 10), bottomDarkMat);
      pocket.position.set(side * (legR + 0.005), -0.17, 0.01);
      leg.add(pocket);
    }

    const knee = new THREE.Group();
    knee.position.y = -0.28;
    leg.add(knee);

    // Smooth capsule shin
    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(legR * 0.86, 0.14, 8, 14),
      isSkirt || isShorts ? skinMat : bottomMat
    );
    shin.position.y = -0.115;
    knee.add(shin);

    // Smooth Rounded Sculpted 3D Sneaker / Shoe (NO brick boxes!)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.255, 0.032);
    const isPlatform = outfit.shoeStyle === "platform";
    const isHightop = outfit.shoeStyle === "hightops" || outfit.shoeStyle === "chelsea";

    // Rounded capsule midsole
    const sole = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.105, 6, 12),
      outfit.shoeStyle === "chelsea" || outfit.shoeStyle === "loafers" ? darkSoleMat : soleMat
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.06, 1.0, isPlatform ? 0.56 : 0.36);
    sole.position.y = -0.016;
    shoeGroup.add(sole);

    // Rounded sculpted shoe upper
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.09, 8, 12), shoeMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.02, 1.0, 0.72);
    upper.position.set(0, 0.018, 0.004);
    shoeGroup.add(upper);

    // Ankle collar for high-tops / boots
    if (isHightop) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.058, 0.085, 14), shoeMat);
      collar.position.set(0, 0.06, -0.025);
      shoeGroup.add(collar);
    }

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
    rig.hips.position.set(0, 0.41, 0.02);
    rig.torso.rotation.x = 0.06;
    rig.leftLeg.rotation.x = -Math.PI * 0.47;
    rig.rightLeg.rotation.x = -Math.PI * 0.47;
    rig.leftLeg.rotation.z = -0.06;
    rig.rightLeg.rotation.z = 0.06;
    rig.leftKnee.rotation.x = Math.PI * 0.48;
    rig.rightKnee.rotation.x = Math.PI * 0.48;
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

  const breath = Math.sin(t * 2.4);
  rig.hips.position.y = 0.62 + breath * 0.01;
  if (opts.isAtStudioPc) {
    rig.head.rotation.x = Math.sin(t * 6.0) * 0.09;
    rig.leftArm.rotation.x = -0.55;
    rig.rightArm.rotation.x = -0.55;
  }
}
