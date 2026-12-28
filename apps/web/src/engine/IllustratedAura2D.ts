import {
  AvatarConfig,
  CharacterAction,
  Direction8,
  HeadShape,
  resolveAvatarOutfit,
  sanitizeWearableHat
} from "@studiofeed/shared";
import {
  AuraPoseState,
  INK,
  TurnaroundView,
  direction8ToViewSpec,
  illustratedAvatarKey,
  luminance,
  mix,
  rgba,
  shade
} from "./IllustratedAuraColor";
import { drawIllustratedHairBack, drawIllustratedHairFront } from "./IllustratedAuraHair";

export const AURA_LOGICAL_W = 240;
export const AURA_LOGICAL_H = 310;
export const AURA_ANCHOR_X = 120;
export const AURA_ANCHOR_Y = 286;

const SW = 2.75; // crisp warm dark-brown outline stroke width in logical units

function celFillAndStroke(
  ctx: CanvasRenderingContext2D,
  buildPath: () => void,
  baseColor: string,
  topY: number,
  botY: number,
  strokeWidth = SW,
  shadowSide: "right" | "bottom" = "right"
) {
  ctx.save();
  buildPath();
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, shade(baseColor, 0.08));
  g.addColorStop(0.55, baseColor);
  g.addColorStop(1, shade(baseColor, -0.14));
  ctx.fillStyle = g;
  ctx.fill();

  // Soft directional cel-shadow band clipped inside shape
  ctx.save();
  ctx.clip();
  const sg =
    shadowSide === "right"
      ? ctx.createLinearGradient(-46, topY, 44, botY)
      : ctx.createLinearGradient(0, topY, 0, botY);
  sg.addColorStop(0, "rgba(0,0,0,0)");
  sg.addColorStop(0.62, "rgba(0,0,0,0)");
  sg.addColorStop(1, rgba(shade(baseColor, -0.45), 0.34));
  ctx.fillStyle = sg;
  ctx.fillRect(-120, topY - 20, 240, botY - topY + 50);
  ctx.restore();

  buildPath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function drawCrease(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  color: string,
  width = 1.65
) {
  ctx.save();
  ctx.strokeStyle = rgba(shade(color, -0.52), 0.65);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.restore();
}

function getHeadRadii(headShape: HeadShape | undefined, isFemale: boolean): { rx: number; ry: number; jawWidth: number; chinDrop: number } {
  const baseRx = isFemale ? 42.5 : 43.5;
  const baseRy = isFemale ? 40.5 : 41.0;
  switch (headShape) {
    case "round":   return { rx: baseRx * 1.07, ry: baseRy * 1.02, jawWidth: 0.92, chinDrop: 0.96 };
    case "square":  return { rx: baseRx * 1.04, ry: baseRy * 0.99, jawWidth: 1.04, chinDrop: 0.98 };
    case "heart":   return { rx: baseRx * 1.02, ry: baseRy * 1.01, jawWidth: 0.72, chinDrop: 1.06 };
    case "diamond": return { rx: baseRx * 1.05, ry: baseRy * 1.02, jawWidth: 0.76, chinDrop: 1.05 };
    case "long":    return { rx: baseRx * 0.94, ry: baseRy * 1.10, jawWidth: 0.84, chinDrop: 1.06 };
    case "broad":   return { rx: baseRx * 1.12, ry: baseRy * 1.00, jawWidth: 1.02, chinDrop: 0.97 };
    case "oval":
    default:        return { rx: baseRx, ry: baseRy, jawWidth: 0.84, chinDrop: 1.0 };
  }
}

/** Draw a chunky illustrated streetwear sneaker / boot / loafer / slide. */
function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shoeStyle: string,
  shoeColor: string,
  accentColor: string,
  skinColor: string,
  view: TurnaroundView,
  isLeft: boolean
) {
  ctx.save();
  ctx.translate(x, y);

  const isSide = view === "side";
  const isBack = view === "back" || view === "backThreeQuarter";
  const isBoot = shoeStyle === "chelsea" || shoeStyle === "platform";
  const isSlide = shoeStyle === "slides";
  const isLoafer = shoeStyle === "loafers";
  const soleColor = isBoot || isLoafer ? shade(shoeColor, -0.35) : "#f4f2ee";
  const trimColor = luminance(shoeColor) < 0.22 ? mix(shoeColor, "#ffffff", 0.35) : accentColor;

  if (isSide) {
    // Sleek side-profile chunky sneaker (matching Image 1!)
    const h = isBoot ? 24 : 19;
    const buildUpper = () => {
      ctx.beginPath();
      ctx.moveTo(-15, -h);
      ctx.lineTo(4, -h);
      ctx.quadraticCurveTo(10, -h + 5, 19, -8);
      ctx.quadraticCurveTo(25, -6, 24, -1);
      ctx.lineTo(-16, -1);
      ctx.quadraticCurveTo(-18, -8, -15, -h);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildUpper, isSlide ? skinColor : shoeColor, -h, 0, SW * 0.92, "bottom");

    // Thick white midsole
    ctx.beginPath();
    ctx.roundRect(-17, -6.5, 42, 6.5, [2, 3, 3, 2]);
    ctx.fillStyle = soleColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = SW * 0.85;
    ctx.stroke();

    if (!isSlide && !isLoafer && !isBoot) {
      // Side panel accent & laces
      ctx.fillStyle = rgba(trimColor, 0.78);
      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.quadraticCurveTo(0, -10, 12, -11);
      ctx.lineTo(9, -7.5);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Lace ticks
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -15); ctx.lineTo(8, -13);
      ctx.moveTo(7, -12); ctx.lineTo(11, -10);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (isBack) {
    // Clean heel-counter back view of sneakers (matching Image 1's blonde back view!)
    const w = 13.5;
    const h = isBoot ? 21 : 16;
    const build = () => {
      ctx.beginPath();
      ctx.roundRect(-w, -h, w * 2, h, [5, 5, 4, 4]);
    };
    celFillAndStroke(ctx, build, shoeColor, -h, 0, SW * 0.92, "bottom");
    // Midsole heel band
    ctx.beginPath();
    ctx.roundRect(-w - 0.5, -6, (w + 0.5) * 2, 6, [1, 1, 4, 4]);
    ctx.fillStyle = soleColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = SW * 0.85;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Front & 3/4 view chunky sneaker
  const dir = view === "threeQuarter" ? 1 : isLeft ? -1 : 1;
  const h = isBoot ? 23 : 20;
  const buildUpper = () => {
    ctx.beginPath();
    ctx.moveTo(-12, -h);
    ctx.lineTo(12, -h);
    ctx.quadraticCurveTo(15 + dir * 4, -h * 0.45, 14 + dir * 5, -2);
    ctx.quadraticCurveTo(dir * 3, 2, -14 + dir * 1, -2);
    ctx.quadraticCurveTo(-15, -h * 0.45, -12, -h);
    ctx.closePath();
  };
  celFillAndStroke(ctx, buildUpper, isSlide ? skinColor : shoeColor, -h, 1, SW * 0.92, "bottom");

  // Chunky midsole
  ctx.beginPath();
  ctx.moveTo(-14.5 + dir * 1, -5.5);
  ctx.quadraticCurveTo(dir * 3, -3.5, 14.5 + dir * 5, -5.5);
  ctx.lineTo(14.5 + dir * 5, -1);
  ctx.quadraticCurveTo(dir * 3, 2.5, -14.5 + dir * 1, -1);
  ctx.closePath();
  ctx.fillStyle = soleColor;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = SW * 0.85;
  ctx.stroke();

  if (isSlide) {
    // Slide strap across foot
    ctx.beginPath();
    ctx.roundRect(-12, -13, 24 + dir * 2, 7, 3);
    ctx.fillStyle = shoeColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (!isLoafer && !isBoot) {
    // Toe cap curve & laces
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dir * 3.5, -6, 9, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4 + dir * 1.5, -14.5); ctx.lineTo(4 + dir * 2, -14.5);
    ctx.moveTo(-4.5 + dir * 2, -11.5); ctx.lineTo(4.5 + dir * 2.5, -11.5);
    ctx.stroke();
  }

  ctx.restore();
}


/**
 * Draw an unmistakable, anatomically natural L-shape seated lower body across all 5 turnaround views
 * (which mirror to all 8 facing directions):
 * - Upright hips planted solidly on the seat cushion
 * - Thighs extending horizontally forward along the seat toward bent knees
 * - Shins dropping vertically downward at ~90 deg from the knees to shoes in front of the seat
 */
/**
 * Draw a chunky upright shoe at the end of a straight outstretched seated leg (matching reference 1:1):
 * - Shoe upper rises upward from the ankle cuff with toes pointing up/forward
 * - Bold thick rubber SOLE runs cleanly along the bottom/front edge, clearly visible and hovering off the floor!
 */
function drawSeatedOutstretchedShoe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  shoeColor: string,
  accentColor: string,
  tilt: number,
  scale = 1,
  isFar = false
) {
  const upperCol = isFar ? shade(shoeColor, -0.15) : shoeColor;
  const soleCol = isFar ? "#d6cec1" : "#eee7db";
  const treadCol = rgba(INK, 0.42);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // 1) Chunky shoe upper rising upward (toe pointing up/forward from the ankle cuff!)
  const buildUpper = () => {
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.quadraticCurveTo(2, -16, 9, -11);
    ctx.quadraticCurveTo(13, -4, 11, 7);
    ctx.lineTo(-8, 10);
    ctx.quadraticCurveTo(-11, 0, -7, -11);
    ctx.closePath();
  };
  celFillAndStroke(ctx, buildUpper, upperCol, -16, 10, SW * 0.9, "bottom");

  // Subtle shoe lace / toe-cap seam on upper
  ctx.strokeStyle = rgba(INK, 0.45);
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, -11);
  ctx.quadraticCurveTo(3, -8, 6, -9);
  ctx.stroke();

  // 2) Prominent thick flat SOLE along the front/bottom edge (clearly visible bottom of the foot!)
  const buildSole = () => {
    ctx.beginPath();
    ctx.moveTo(7, -12);
    ctx.quadraticCurveTo(14.5, -10, 15, -1);
    ctx.quadraticCurveTo(15.5, 9, 9.5, 12.5);
    ctx.lineTo(3.5, 11);
    ctx.quadraticCurveTo(8, 5, 7.5, -2);
    ctx.quadraticCurveTo(7.5, -8, 4.5, -11);
    ctx.closePath();
  };
  celFillAndStroke(ctx, buildSole, soleCol, -12, 13, SW * 0.9, "bottom");

  // Crisp rubber tread grooves on the visible sole face
  ctx.strokeStyle = treadCol;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(9.5, -6);
  ctx.lineTo(13.2, -5.2);
  ctx.moveTo(9.8, 0.5);
  ctx.lineTo(13.6, 1.2);
  ctx.moveTo(8.8, 6.5);
  ctx.lineTo(12.2, 7.2);
  ctx.stroke();

  // Tiny accent collar dot
  ctx.fillStyle = rgba(accentColor, 0.55);
  ctx.beginPath();
  ctx.arc(-2.5, -3, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draw the exact 1:1 reference chibi letter-L seated lower body across all 5 turnaround views (8 directions):
 * - Butt nestled cleanly DOWN IN the seat cushion (hipY = -44)
 * - Sharp 90° bend at the waist
 * - Both legs extended straight forward parallel side-by-side along the seat cushion
 * - Upright chunky shoes at the ends (toes pointing up, bold soles clearly showing along front/bottom, completely off the floor!)
 */
function drawSeatedLowerBody(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  wScale: number
) {
  const o = resolveAvatarOutfit(avatar);
  const bottomStyle = o.bottomStyle;
  const bottomColor = o.bottomColor;
  const shoeColor = o.shoeColor;
  const skin = avatar.skinTone;

  const isSkirt = bottomStyle === "skirt";
  const isShorts = bottomStyle === "shorts";
  const isCargo = bottomStyle === "cargo";
  const isWide = bottomStyle === "wideleg" || bottomStyle === "baggy" || isCargo;
  const isJoggers = bottomStyle === "joggers";

  const hipY = -48;
  const legThick = (isWide ? 15.5 : isJoggers ? 13.0 : 14.5) * wScale;

  // 1) SIDE PROFILE (E / mirrored W): textbook letter "L" — horizontal parallel legs + upright shoes with visible soles!
  if (view === "side") {
    const drawSideLeg = (isFrontLeg: boolean) => {
      const dx = isFrontLeg ? 0 : -4;
      const dy = isFrontLeg ? 0 : -5;
      const col = isFrontLeg ? bottomColor : shade(bottomColor, -0.15);
      const skinCol = isFrontLeg ? skin : shade(skin, -0.12);

      const hipX = -14 + dx;
      const tipX = 34 + dx;
      const legY = hipY + 3 + dy;

      if (isShorts || isSkirt) {
        const buildBare = () => {
          ctx.beginPath();
          ctx.roundRect(hipX + 4, legY - 6, tipX - hipX - 4, 12.5, 5.5);
        };
        celFillAndStroke(ctx, buildBare, skinCol, legY - 7, legY + 7, SW * 0.9, "bottom");
      }

      if (!isSkirt) {
        const endX = isShorts ? hipX + 23 : tipX;
        const buildPant = () => {
          ctx.beginPath();
          ctx.moveTo(hipX - 10 * wScale, legY - legThick * 0.54);
          ctx.lineTo(endX, legY - legThick * 0.46);
          ctx.quadraticCurveTo(endX + 3, legY, endX, legY + legThick * 0.50);
          ctx.lineTo(hipX - 8 * wScale, legY + legThick * 0.60);
          ctx.quadraticCurveTo(hipX - 15 * wScale, legY + legThick * 0.08, hipX - 10 * wScale, legY - legThick * 0.54);
          ctx.closePath();
        };
        celFillAndStroke(ctx, buildPant, col, legY - legThick * 0.58, legY + legThick * 0.62, SW * 0.95, "bottom");
        if (isFrontLeg) {
          drawCrease(ctx, hipX + 2, legY - legThick * 0.35, hipX - 1, legY + 2, hipX - 4, legY + legThick * 0.38, col, 1.8);
        }
      }

      drawSeatedOutstretchedShoe(ctx, tipX + 5, legY - 1, shoeColor, o.accentColor, 0.06, 0.95, !isFrontLeg);
    };

    drawSideLeg(false);
    drawSideLeg(true);

    if (isSkirt) {
      const buildSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(-24 * wScale, hipY - 5);
        ctx.lineTo(0, hipY - 5);
        ctx.quadraticCurveTo(16 * wScale, hipY - 2, 18 * wScale, hipY + 12);
        ctx.quadraticCurveTo(-4, hipY + 16, -22 * wScale, hipY + 12);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildSkirt, bottomColor, hipY - 6, hipY + 16, SW, "bottom");
    }
    return;
  }

  // 2) THREE-QUARTER FRONT (SE / mirrored SW — PRIMARY ISOMETRIC SEAT VIEW, 1:1 with reference!):
  // Parallel outstretched legs resting along the exact 26.5° (dy = 0.5*dx) isometric seat cushion,
  // with upright chunky shoes resting side-by-side right at the front lip (soles clearly visible off the floor!).
  if (view === "threeQuarter") {
    const drawParallel3QLeg = (isNearLeg: boolean) => {
      const col = isNearLeg ? bottomColor : shade(bottomColor, -0.14);
      const skinCol = isNearLeg ? skin : shade(skin, -0.12);

      // Clean parallel side-by-side isometric legs tucked into seat cushion (matching the 3 seated reference avatars!)
      const hipX = (isNearLeg ? -9 : 3) * wScale;
      const hipPosY = isNearLeg ? hipY + 4 : hipY - 2;
      const dx = 28 * wScale;
      const dy = dx * 0.5; // exact 26.565° orthographic isometric seat cushion slope!
      const tipX = hipX + dx;
      const tipY = hipPosY + dy;

      if (isShorts || isSkirt) {
        const buildBare = () => {
          ctx.beginPath();
          ctx.moveTo(hipX, hipPosY - 5.2);
          ctx.lineTo(tipX, tipY - 5.2);
          ctx.lineTo(tipX - 2, tipY + 6.2);
          ctx.lineTo(hipX - 2, hipPosY + 6.2);
          ctx.closePath();
        };
        celFillAndStroke(ctx, buildBare, skinCol, hipPosY - 6, tipY + 7, SW * 0.9, "bottom");
      }

      if (!isSkirt) {
        const frac = isShorts ? 0.56 : 1.0;
        const endX = hipX + dx * frac;
        const endY = hipPosY + dy * frac;
        const buildPant = () => {
          ctx.beginPath();
          ctx.moveTo(hipX - 8 * wScale, hipPosY - legThick * 0.50);
          ctx.lineTo(endX + 2, endY - legThick * 0.44);
          ctx.quadraticCurveTo(endX + 4.5, endY + 1, endX - 1, endY + legThick * 0.48);
          ctx.lineTo(hipX - 8 * wScale, hipPosY + legThick * 0.56);
          ctx.quadraticCurveTo(hipX - 13 * wScale, hipPosY + legThick * 0.06, hipX - 8 * wScale, hipPosY - legThick * 0.50);
          ctx.closePath();
        };
        celFillAndStroke(ctx, buildPant, col, hipPosY - legThick * 0.52, endY + legThick * 0.56, SW * 0.95, "bottom");
        // Crisp 90° waist bend crease & subtle knee/cuff drape
        drawCrease(ctx, hipX + 1.5, hipPosY - legThick * 0.34, hipX - 1, hipPosY + 1.5, hipX - 4, hipPosY + legThick * 0.36, col, 1.75);
        if (!isShorts) {
          drawCrease(ctx, endX - 5.5, endY - legThick * 0.34, endX - 3.5, endY, endX - 6.5, endY + legThick * 0.36, col, 1.4);
        }
      }

      // Upright chunky shoe right at the front lip of the seat cushion (toe pointing up, thick sole clearly off the floor!)
      drawSeatedOutstretchedShoe(ctx, tipX + 3, tipY + 1, shoeColor, o.accentColor, 0.32, 0.90, !isNearLeg);
    };

    // Draw far (upper-right) leg first, then near (lower-left) leg cleanly in front!
    drawParallel3QLeg(false);
    drawParallel3QLeg(true);

    if (isSkirt) {
      const buildSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(-22 * wScale, hipY - 5);
        ctx.lineTo(14 * wScale, hipY - 5);
        ctx.quadraticCurveTo(24 * wScale, hipY + 3, 21 * wScale, hipY + 16);
        ctx.quadraticCurveTo(-2, hipY + 20, -22 * wScale, hipY + 13);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildSkirt, bottomColor, hipY - 6, hipY + 20, SW, "bottom");
    }
    return;
  }

  // 3) BACK THREE-QUARTER (NE / mirrored NW): butt nestled down in cushion, legs sloping up-right (-26.5°) along cushion!
  if (view === "backThreeQuarter") {
    const drawBack3QLeg = (isNearLeg: boolean) => {
      const col = isNearLeg ? bottomColor : shade(bottomColor, -0.15);
      // Legs run away from the camera along the seat: mostly upward on screen, modestly outward,
      // so the shoes peek past the torso toward the far lip instead of sticking sideways over the armrests.
      const hipX = (isNearLeg ? -4 : 5) * wScale;
      const hipPosY = isNearLeg ? hipY + 3 : hipY - 3;
      const dx = 14 * wScale;
      const dy = -dx * 1.9;
      const tipX = hipX + dx;
      const tipY = hipPosY + dy;

      drawSeatedOutstretchedShoe(ctx, tipX + 2, tipY - 1, shoeColor, o.accentColor, -0.22, 0.86, !isNearLeg);

      const buildPant = () => {
        ctx.beginPath();
        ctx.moveTo(hipX - 9 * wScale, hipPosY - legThick * 0.48);
        ctx.lineTo(tipX, tipY - legThick * 0.42);
        ctx.lineTo(tipX, tipY + legThick * 0.46);
        ctx.lineTo(hipX - 9 * wScale, hipPosY + legThick * 0.54);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildPant, col, tipY - legThick * 0.5, hipPosY + legThick * 0.56, SW * 0.92, "bottom");
    };

    drawBack3QLeg(false);
    drawBack3QLeg(true);
    return;
  }

  // 4) FRONT VIEW (S) & BACK VIEW (N):
  const isBack = view === "back";
  const legSpread = (isWide ? 17.5 : 15.5) * wScale;
  const tipY = hipY + 15;

  if (!isBack) {
    for (const side of [-1, 1] as const) {
      const sx = side * legSpread;
      const buildLeg = () => {
        ctx.beginPath();
        ctx.moveTo(side * 2, hipY - 4);
        ctx.lineTo(side * 23 * wScale, hipY - 3);
        ctx.quadraticCurveTo(sx + side * 11, tipY - 4, sx + side * 9, tipY + 6);
        ctx.lineTo(sx - side * 9, tipY + 6);
        ctx.quadraticCurveTo(side * 2, tipY - 2, side * 2, hipY - 4);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildLeg, isSkirt ? skin : bottomColor, hipY - 4, tipY + 8, SW * 0.95, "bottom");
      drawSeatedOutstretchedShoe(ctx, sx, tipY + 3, shoeColor, o.accentColor, side * 0.14, 0.92, false);
    }
    if (isSkirt) {
      const hw = 24 * wScale;
      const buildSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(-hw, hipY - 4);
        ctx.lineTo(hw, hipY - 4);
        ctx.quadraticCurveTo(hw * 1.28, hipY + 6, hw * 1.24, hipY + 16);
        ctx.quadraticCurveTo(0, hipY + 21, -hw * 1.24, hipY + 16);
        ctx.quadraticCurveTo(-hw * 1.28, hipY + 6, -hw, hipY - 4);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildSkirt, bottomColor, hipY - 5, hipY + 21, SW, "bottom");
    }
  } else {
    const hw = 24 * wScale;
    const buildBackSeat = () => {
      ctx.beginPath();
      ctx.roundRect(-hw, hipY - 4, hw * 2, 22, 8);
    };
    celFillAndStroke(ctx, buildBackSeat, bottomColor, hipY - 4, hipY + 18, SW, "bottom");
  }
}

/** Draw bottoms (wide-leg cargo pants, baggy jeans, joggers, chinos, shorts, pleated skirt) + legs & shoes. */
function drawLowerBody(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  pose: AuraPoseState,
  wScale: number
) {
  const o = resolveAvatarOutfit(avatar);
  const bottomStyle = o.bottomStyle;
  const bottomColor = o.bottomColor;
  const shoeStyle = o.shoeStyle;
  const shoeColor = o.shoeColor;
  const skin = avatar.skinTone;
  const isSide = view === "side";
  const isBack = view === "back" || view === "backThreeQuarter";
  const isSeated = pose.action === "sit";
  if (isSeated) {
    drawSeatedLowerBody(ctx, avatar, view, wScale);
    return;
  }

  // Walk stride offsets (4 smooth discrete frames: 0 neutral, 1 left fwd, 2 neutral, 3 right fwd)
  const stride = pose.moving ? (pose.frame === 1 ? 1 : pose.frame === 3 ? -1 : 0) : 0;
  const hipY = isSeated ? -58 : -76;
  const ankleY = isSeated ? -14 : -13;
  const footY = isSeated ? -2 : 0;

  const isSkirt = bottomStyle === "skirt";
  const isShorts = bottomStyle === "shorts";
  const isCargo = bottomStyle === "cargo";
  const isWide = bottomStyle === "wideleg" || bottomStyle === "baggy" || isCargo;
  const isJoggers = bottomStyle === "joggers";

  if (isSide) {
    // SIDE PROFILE LEGS (far leg slightly behind & shaded, near leg in front!)
    const drawSideLeg = (isFrontLeg: boolean) => {
      const swing = (isFrontLeg ? stride : -stride) * 11;
      const lift = pose.moving && ((isFrontLeg && stride > 0) || (!isFrontLeg && stride < 0)) ? -4 : 0;
      const col = isFrontLeg ? bottomColor : shade(bottomColor, -0.14);
      const shoeCol = isFrontLeg ? shoeColor : shade(shoeColor, -0.12);
      const legW = (isWide ? 16 : 13) * wScale;
      const seatFwd = isSeated ? 14 : 0;

      // Shoe
      drawShoe(ctx, swing + seatFwd + (isFrontLeg ? 2 : -4), footY + lift, shoeStyle, shoeCol, o.accentColor, skin, view, !isFrontLeg);

      if (isShorts || isSkirt) {
        // Bare lower leg
        const buildShin = () => {
          ctx.beginPath();
          ctx.roundRect(-6.5 + swing * 0.7 + seatFwd * 0.8, hipY + 22, 13, ankleY - (hipY + 22) + lift + 4, 5);
        };
        celFillAndStroke(ctx, buildShin, isFrontLeg ? skin : shade(skin, -0.12), hipY + 20, ankleY, SW * 0.9);
      }

      if (!isSkirt) {
        const legBot = isShorts ? hipY + 34 : ankleY + 3 + lift;
        const cuffW = isJoggers ? legW * 0.72 : legW * 0.94;
        const buildPant = () => {
          ctx.beginPath();
          ctx.moveTo(-legW * 0.88, hipY);
          ctx.lineTo(legW * 0.88, hipY);
          ctx.quadraticCurveTo(legW * 1.05 + swing * 0.6 + seatFwd, (hipY + legBot) * 0.5, cuffW + swing + seatFwd, legBot);
          ctx.lineTo(-cuffW + swing + seatFwd, legBot);
          ctx.quadraticCurveTo(-legW * 0.95 + swing * 0.5 + seatFwd * 0.4, (hipY + legBot) * 0.5, -legW * 0.88, hipY);
          ctx.closePath();
        };
        celFillAndStroke(ctx, buildPant, col, hipY, legBot, SW * 0.95);

        if (isCargo && isFrontLeg) {
          // Signature side cargo pocket (matching Image 1!)
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-6.5 + swing * 0.4 + seatFwd * 0.5, hipY + 18, 15, 18, 3);
          ctx.fillStyle = shade(col, -0.06);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.stroke();
          // Pocket flap
          ctx.beginPath();
          ctx.moveTo(-6.5 + swing * 0.4 + seatFwd * 0.5, hipY + 23.5);
          ctx.lineTo(8.5 + swing * 0.4 + seatFwd * 0.5, hipY + 23.5);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    drawSideLeg(false);
    drawSideLeg(true);

    if (isSkirt) {
      const skBot = hipY + 34;
      const buildSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(-15 * wScale, hipY);
        ctx.lineTo(15 * wScale, hipY);
        ctx.quadraticCurveTo(22 * wScale, (hipY + skBot) * 0.55, 23 * wScale, skBot);
        ctx.quadraticCurveTo(0, skBot + 4, -22 * wScale, skBot);
        ctx.quadraticCurveTo(-20 * wScale, (hipY + skBot) * 0.55, -15 * wScale, hipY);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildSkirt, bottomColor, hipY, skBot, SW);
    }
    return;
  }

  // FRONT, 3/4, BACK-3/4, BACK VIEWS
  const stanceX = (isWide ? 16.0 : 14.2) * wScale;
  const leftSwingY = stride > 0 ? -4 : 0;
  const rightSwingY = stride < 0 ? -4 : 0;
  const leftSwingX = stride * -2.5;
  const rightSwingX = stride * 2.5;

  // Draw shoes first so pant hems drape naturally over the sneaker tongues!
  drawShoe(ctx, -stanceX + leftSwingX, footY + leftSwingY, shoeStyle, shoeColor, o.accentColor, skin, view, true);
  drawShoe(ctx, stanceX + rightSwingX, footY + rightSwingY, shoeStyle, shoeColor, o.accentColor, skin, view, false);

  if (isSkirt || isShorts) {
    // Bare legs under skirt/shorts
    for (const side of [-1, 1] as const) {
      const sx = side * stanceX + (side < 0 ? leftSwingX : rightSwingX);
      const sy = side < 0 ? leftSwingY : rightSwingY;
      const buildLeg = () => {
        ctx.beginPath();
        ctx.roundRect(sx - 6.8, hipY + 20, 13.6, ankleY - (hipY + 20) + 4 + sy, 5);
      };
      celFillAndStroke(ctx, buildLeg, skin, hipY + 20, ankleY + 4, SW * 0.9);
    }
  }

  if (isSkirt) {
    const skBot = hipY + 35;
    const hw = 24 * wScale;
    const buildSkirt = () => {
      ctx.beginPath();
      ctx.moveTo(-hw * 0.92, hipY);
      ctx.lineTo(hw * 0.92, hipY);
      ctx.quadraticCurveTo(hw * 1.24, (hipY + skBot) * 0.55, hw * 1.32, skBot);
      ctx.quadraticCurveTo(0, skBot + 5, -hw * 1.32, skBot);
      ctx.quadraticCurveTo(-hw * 1.24, (hipY + skBot) * 0.55, -hw * 0.92, hipY);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildSkirt, bottomColor, hipY, skBot, SW);
    // Crisp pleats
    for (const px of [-0.55, -0.18, 0.18, 0.55]) {
      drawCrease(ctx, hw * px * 0.85, hipY + 6, hw * px * 1.05, (hipY + skBot) * 0.55, hw * px * 1.18, skBot - 1, bottomColor, 1.7);
    }
    return;
  }

  // Pants / Shorts unified silhouette (clean crotch seam + natural wide/cargo/jogger drape like Image 1!)
  const hw = 24.5 * wScale;
  const legBot = isShorts ? hipY + 36 : ankleY + 3;
  const outerBot = (isWide ? 30.5 : isJoggers ? 23.0 : 26.0) * wScale;
  const innerGap = (isWide ? 3.2 : 4.6) * wScale;
  const crotchY = hipY + (isSeated ? 18 : 23);

  const buildPants = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, hipY);
    ctx.lineTo(hw, hipY);
    // Right outer leg
    ctx.quadraticCurveTo(outerBot * 1.04, (hipY + legBot) * 0.52, outerBot + rightSwingX, legBot + rightSwingY);
    // Right hem
    ctx.quadraticCurveTo(stanceX + rightSwingX, legBot + 3.5 + rightSwingY, innerGap + rightSwingX * 0.4, legBot + rightSwingY);
    // Right inner leg up to crotch
    ctx.quadraticCurveTo(innerGap * 0.7, (crotchY + legBot) * 0.5, 0, crotchY);
    // Left inner leg down to left hem
    ctx.quadraticCurveTo(-innerGap * 0.7, (crotchY + legBot) * 0.5, -innerGap + leftSwingX * 0.4, legBot + leftSwingY);
    // Left hem
    ctx.quadraticCurveTo(-stanceX + leftSwingX, legBot + 3.5 + leftSwingY, -outerBot + leftSwingX, legBot + leftSwingY);
    // Left outer leg back up
    ctx.quadraticCurveTo(-outerBot * 1.04, (hipY + legBot) * 0.52, -hw, hipY);
    ctx.closePath();
  };

  celFillAndStroke(ctx, buildPants, bottomColor, hipY, legBot + 4, SW);

  // Waistband / fly / pockets / knee creases
  ctx.save();
  ctx.strokeStyle = rgba(shade(bottomColor, -0.55), 0.7);
  ctx.lineWidth = 1.75;
  ctx.lineCap = "round";
  if (isBack) {
    // Two clean back pockets (Image 1 blonde back view!)
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.roundRect(side * 12.5 * wScale - 6.5, hipY + 7, 13, 12, 2.5);
      ctx.stroke();
    }
    // Center back seam
    ctx.beginPath();
    ctx.moveTo(0, hipY + 2);
    ctx.lineTo(0, crotchY);
    ctx.stroke();
  } else {
    // Fly & subtle pocket arcs
    ctx.beginPath();
    ctx.moveTo(0, hipY + 4);
    ctx.lineTo(0, crotchY - 3);
    ctx.stroke();
  }

  // Cargo side pockets on wide-leg cargo pants (Image 1!)
  if (isCargo) {
    for (const side of [-1, 1] as const) {
      const px = side > 0 ? outerBot * 0.72 : -outerBot * 0.72 - 7.5;
      ctx.beginPath();
      ctx.roundRect(px, hipY + 22, 7.5, 16, 2);
      ctx.fillStyle = shade(bottomColor, -0.07);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.85;
      ctx.stroke();
    }
  }

  // Hand-drawn knee & hem drape creases
  if (!isShorts) {
    drawCrease(ctx, -stanceX - 5, legBot - 22, -stanceX, legBot - 19, -stanceX + 5, legBot - 21, bottomColor, 1.55);
    drawCrease(ctx, stanceX - 5, legBot - 22, stanceX, legBot - 19, stanceX + 5, legBot - 21, bottomColor, 1.55);
    drawCrease(ctx, -stanceX - 6, legBot - 6, -stanceX, legBot - 4, -stanceX + 5, legBot - 6.5, bottomColor, 1.45);
    drawCrease(ctx, stanceX - 5, legBot - 6, stanceX, legBot - 4, stanceX + 6, legBot - 6.5, bottomColor, 1.45);
  }
  ctx.restore();
}

/** Draw an arm (sleeve + forearm + hand + optional wrist watch). */
function drawArm(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  avatar: AvatarConfig,
  view: TurnaroundView,
  pose: AuraPoseState,
  wScale: number,
  shoulderY: number
) {
  const o = resolveAvatarOutfit(avatar);
  const topStyle = o.topStyle;
  const topColor = o.topColor;
  const skin = avatar.skinTone;
  const isTank = topStyle === "tank";
  const isShortSleeve = topStyle === "tee" || topStyle === "linen" || topStyle === "cropped";
  const isSide = view === "side";
  const is3Q = view === "threeQuarter";
  const isBack3Q = view === "backThreeQuarter";

  // In 3/4 isometric views, anchor arms neatly along the turned shoulders so they stay cleanly inside seat armrests!
  const sx = isSide
    ? 0
    : is3Q
      ? (side === -1 ? -15.5 : 16.0) * wScale
      : isBack3Q
        ? side * 18.5 * wScale
        : side * 27.5 * wScale;
  const sy = shoulderY + (is3Q && side === -1 ? 7 : 6);

  // Determine arm rotation angle (Canvas 2D: -angle swings downward +Y arm outward to +X right, +angle swings to -X left)
  let angle = -side * 0.14;
  if (pose.action === "hop") {
    angle = -side * 2.62; // both hands raised high in the air!
  } else if (pose.action === "wave" && side === 1) {
    angle = -2.42 + (pose.frame % 2 === 0 ? 0.24 : -0.22);
  } else if (pose.action === "dance") {
    const groove = pose.frame % 2 === 0 ? 1 : -1;
    angle = -side * (0.58 + groove * side * 0.26);
  } else if (pose.action === "sit") {
    if (isSide) {
      angle = -0.08; // arm hanging naturally down by side with hand resting on cushion beside hip!
    } else if (is3Q) {
      // Near arm (-1) hangs straight down near torso with hand resting gently forward on hip/lap; far arm (+1) tucks along far hip
      angle = side === -1 ? -0.10 : -0.14;
    } else if (isBack3Q) {
      angle = side === 1 ? -0.08 : 0.08;
    } else {
      angle = -side * 0.06;
    }
  } else if (pose.isAtStudioPc) {
    angle = isSide ? -0.78 : -side * 0.22;
  } else if (pose.moving) {
    const swing = pose.frame === 1 ? 1 : pose.frame === 3 ? -1 : 0;
    angle = isSide ? swing * 0.42 * side : -side * 0.16 + swing * 0.22;
  } else if (isSide) {
    angle = 0.06; // relaxed hand resting near pocket like Image 1!
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);

  // Forearm & cute chibi hand
  const armLen = 40;
  if (isTank || isShortSleeve) {
    const buildSkinArm = () => {
      ctx.beginPath();
      ctx.roundRect(-6.2, 4, 12.4, armLen - 3, 6);
    };
    celFillAndStroke(ctx, buildSkinArm, skin, 4, armLen + 2, SW * 0.9);
  }

  // Sleeve
  if (!isTank) {
    const sleeveLen = isShortSleeve ? 24 : 36;
    const sleeveW = isShortSleeve ? 10.6 : 9.4;
    const buildSleeve = () => {
      ctx.beginPath();
      ctx.moveTo(-sleeveW * 0.85, -3);
      ctx.quadraticCurveTo(0, -6.5, sleeveW * 0.85, -3);
      ctx.quadraticCurveTo(sleeveW * 1.15, sleeveLen * 0.55, sleeveW * 0.98, sleeveLen);
      ctx.quadraticCurveTo(0, sleeveLen + 2.8, -sleeveW * 0.98, sleeveLen);
      ctx.quadraticCurveTo(-sleeveW * 1.15, sleeveLen * 0.55, -sleeveW * 0.85, -3);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildSleeve, topColor, -5, sleeveLen + 3, SW * 0.92);
  }

  // Hand
  const buildHand = () => {
    ctx.beginPath();
    ctx.ellipse(0, armLen + 2, 6.2, 6.6, 0, 0, Math.PI * 2);
  };
  celFillAndStroke(ctx, buildHand, skin, armLen - 4, armLen + 9, SW * 0.88);

  // Optional wrist watch on right/near wrist
  if ((avatar.jewelry === "watch" || avatar.jewelry === "chain-watch") && (side === 1 || isSide)) {
    ctx.beginPath();
    ctx.roundRect(-6.5, armLen - 7.5, 13, 4.5, 2);
    ctx.fillStyle = "#d4a64a";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

/** Draw torso & stylish streetwear top (oversized tee, open layered jacket/shirt, hoodie, cropped top, etc.). */
function drawUpperBody(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  pose: AuraPoseState,
  wScale: number
) {
  const o = resolveAvatarOutfit(avatar);
  const topStyle = o.topStyle;
  const topColor = o.topColor;
  const accent = o.accentColor;
  const skin = avatar.skinTone;
  const isSide = view === "side";
  const is3Q = view === "threeQuarter";
  const isBack3Q = view === "backThreeQuarter";
  const isBack = view === "back" || isBack3Q;
  const isSeated = pose.action === "sit";

  const shoulderY = isSeated ? -103 : -132;
  const hemY = topStyle === "cropped" ? (isSeated ? -56 : -84) : isSeated ? -45 : -70;
  const isOpenLayer =
    topStyle === "overshirt" || topStyle === "bomber" || topStyle === "moto" || topStyle === "blazer" || topStyle === "linen";

  // Far arm layering:
  // - Side profile: far arm behind torso
  // - 3/4 Front: far arm (+1) tucked neatly behind front chest edge; near arm (-1) drawn OVER torso below (1:1 with reference!)
  // - Front / Back / Back-3/4: both arms drawn behind/beside torso
  if (isSide) {
    ctx.save();
    ctx.translate(4, 0);
    drawArm(ctx, -1, avatar, view, pose, wScale, shoulderY);
    ctx.restore();
  } else if (is3Q) {
    drawArm(ctx, 1, avatar, view, pose, wScale, shoulderY);
  } else {
    drawArm(ctx, -1, avatar, view, pose, wScale, shoulderY);
    drawArm(ctx, 1, avatar, view, pose, wScale, shoulderY);
  }

  // Optional subtle midriff skin under cropped top (only if cropped)
  if (topStyle === "cropped") {
    const mw = (isSide ? 13 : is3Q || isBack3Q ? 16.5 : 20) * wScale;
    const buildMid = () => {
      ctx.beginPath();
      ctx.roundRect(-mw, hemY - 4, mw * 2, 13, 3);
    };
    celFillAndStroke(ctx, buildMid, skin, hemY - 4, hemY + 9, SW * 0.85);
  }

  // Main torso shape — properly foreshortened in 3/4 views so torso clearly turns in the facing direction!
  const tw = (isSide ? 17.5 : is3Q || isBack3Q ? 20.5 : 25.5) * wScale;
  const bw = (isSide ? 18.5 : is3Q || isBack3Q ? (topStyle === "tee" || topStyle === "hoodie" ? 22.0 : 20.5) : topStyle === "tee" || topStyle === "hoodie" ? 27.5 : 25.0) * wScale;

  const buildTorso = () => {
    ctx.beginPath();
    if (seatedTurn3Q) {
      // Seated 3/4: chest front (+X) pushed toward the seat's forward axis, back (-X) flattened against the backrest,
      // shoulders sloping down toward the facing direction so the torso reads as turned, not straight front.
      ctx.moveTo(-tw * 0.70, shoulderY + 3);
      ctx.quadraticCurveTo(tw * 0.15, shoulderY - 6, tw * 0.98, shoulderY + 1);
      ctx.quadraticCurveTo(tw * 1.30, shoulderY + 9, bw * 1.08, hemY - 4);
      ctx.quadraticCurveTo(bw * 0.25, hemY + 5, -bw * 0.78, hemY - 3);
      ctx.quadraticCurveTo(-tw * 1.02, shoulderY + 9, -tw * 0.70, shoulderY + 3);
      ctx.closePath();
      return;
    }
    ctx.moveTo(-tw * 0.82, shoulderY);
    ctx.quadraticCurveTo(0, shoulderY - 5, tw * 0.82, shoulderY);
    ctx.quadraticCurveTo(tw * 1.15, shoulderY + 6, bw, hemY - 4);
    ctx.quadraticCurveTo(0, hemY + 4, -bw, hemY - 4);
    ctx.quadraticCurveTo(-tw * 1.15, shoulderY + 6, -tw * 0.82, shoulderY);
    ctx.closePath();
  };

  celFillAndStroke(ctx, buildTorso, topColor, shoulderY - 4, hemY + 4, SW);

  // Open layered jacket / shirt inner undershirt (cleanly clipped inside torso — ZERO overlap!)
  if (isOpenLayer && !isBack && !isSide) {
    const innerColor = luminance(topColor) < 0.35 ? "#1f2229" : "#f4f1ea";
    const shift = view === "threeQuarter" ? 5 : 0;
    const innerW = 9.2 * wScale;
    ctx.save();
    buildTorso();
    ctx.clip();

    // Inner crew/crop tee
    ctx.beginPath();
    ctx.rect(-innerW + shift, shoulderY - 4, innerW * 2, hemY - shoulderY + 10);
    ctx.fillStyle = innerColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Jacket front lapels / zip edges
    if (topStyle === "blazer" || topStyle === "moto") {
      ctx.fillStyle = shade(topColor, 0.08);
      ctx.beginPath();
      ctx.moveTo(-innerW + shift, shoulderY);
      ctx.lineTo(-innerW - 7 + shift, shoulderY + 18);
      ctx.lineTo(-innerW + shift, shoulderY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(innerW + shift, shoulderY);
      ctx.lineTo(innerW + 7 + shift, shoulderY + 18);
      ctx.lineTo(innerW + shift, shoulderY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Chest pockets on overshirt/bomber (like Image 1's girl cropped jacket!)
    ctx.strokeStyle = rgba(shade(topColor, -0.55), 0.72);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-bw + 6, shoulderY + 16, 10, 9);
    ctx.strokeRect(bw - 16, shoulderY + 16, 10, 9);
    ctx.restore();
  }

  // Hoodie details (hood collar, kangaroo pocket, drawstrings)
  if (topStyle === "hoodie") {
    if (isBack) {
      // Draped hood resting on upper back
      const buildHood = () => {
        ctx.beginPath();
        ctx.moveTo(-17 * wScale, shoulderY + 2);
        ctx.quadraticCurveTo(0, shoulderY + 26, 17 * wScale, shoulderY + 2);
        ctx.quadraticCurveTo(0, shoulderY - 4, -17 * wScale, shoulderY + 2);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildHood, shade(topColor, -0.05), shoulderY - 4, shoulderY + 26, SW * 0.85);
    } else if (!isSide) {
      const shift = view === "threeQuarter" ? 4 : 0;
      // Kangaroo pocket
      ctx.beginPath();
      ctx.roundRect(-14 * wScale + shift, hemY - 22, 28 * wScale, 15, 4);
      ctx.fillStyle = shade(topColor, -0.07);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Drawstrings
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4 + shift, shoulderY + 6); ctx.lineTo(-5 + shift, shoulderY + 22);
      ctx.moveTo(4 + shift, shoulderY + 6); ctx.lineTo(5 + shift, shoulderY + 22);
      ctx.stroke();
    }
  }

  // Button-down placket / sweater rib / tech seam
  if (topStyle === "buttondown" && !isBack && !isSide) {
    const shift = view === "threeQuarter" ? 4 : 0;
    ctx.strokeStyle = rgba(shade(topColor, -0.5), 0.75);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(shift, shoulderY + 6);
    ctx.lineTo(shift, hemY);
    ctx.stroke();
  } else if (topStyle === "tech" && !isBack) {
    ctx.strokeStyle = rgba(accent, 0.85);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.7, shoulderY + 18);
    ctx.lineTo(bw * 0.7, shoulderY + 18);
    ctx.stroke();
  }

  // Subtle hand-drawn shirt drape folds (makes clothing feel illustrated, not flat!)
  if (!isSide) {
    drawCrease(ctx, -bw * 0.48, hemY - 12, -bw * 0.2, hemY - 7, bw * 0.15, hemY - 11, topColor, 1.5);
    drawCrease(ctx, bw * 0.22, shoulderY + 24, bw * 0.45, shoulderY + 32, bw * 0.56, hemY - 16, topColor, 1.45);
  } else {
    drawCrease(ctx, -6, hemY - 16, 2, hemY - 10, 10, hemY - 14, topColor, 1.5);
  }

  // Collar + Neck
  const neckY = shoulderY - 10;
  const buildNeck = () => {
    ctx.beginPath();
    ctx.roundRect(-8.5, neckY - 4, 17, 17, 5);
  };
  celFillAndStroke(ctx, buildNeck, skin, neckY - 4, shoulderY + 12, SW * 0.85);

  // Soft curved under-chin shadow on neck
  ctx.save();
  buildNeck();
  ctx.clip();
  ctx.fillStyle = rgba(shade(skin, -0.35), 0.42);
  ctx.beginPath();
  ctx.ellipse(0, neckY + 1, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crew collar rim
  if (!isOpenLayer) {
    ctx.beginPath();
    ctx.arc(0, shoulderY + 1, 10.5, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Draped Neck Jewelry (Gold Chain, Silver Chain, Pearl Necklace, Layered Chains — like Image 1!)
  if (!isBack && avatar.jewelry && avatar.jewelry !== "none" && avatar.jewelry !== "watch" && avatar.jewelry !== "hoop-earrings" && avatar.jewelry !== "gold-studs") {
    const j = avatar.jewelry;
    const shift = isSide ? 5 : view === "threeQuarter" ? 3 : 0;
    const chainCol = j === "silver-chain" ? "#dbe3ec" : j === "pearl-necklace" ? "#f8fafc" : "#eab84a";
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-9 + shift, shoulderY + 2);
    ctx.quadraticCurveTo(shift, shoulderY + 24, 9 + shift, shoulderY + 2);
    ctx.stroke();

    ctx.strokeStyle = chainCol;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    if (j === "gold-chain" || j === "chain-watch" || j === "layered-chain") {
      // Cute gold pendant medallion (matching Image 1's indigo boy!)
      ctx.beginPath();
      ctx.arc(shift, shoulderY + 15.5, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = chainCol;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (j === "layered-chain") {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-11 + shift, shoulderY + 3);
      ctx.quadraticCurveTo(shift, shoulderY + 32, 11 + shift, shoulderY + 3);
      ctx.stroke();
      ctx.strokeStyle = chainCol;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Near arm in Side Profile & 3/4 Front (drawn OVER torso so near shoulder, sleeve & hand rest naturally at hip/lap!)
  if (isSide) {
    drawArm(ctx, 1, avatar, view, pose, wScale, shoulderY);
  } else if (is3Q) {
    drawArm(ctx, -1, avatar, view, pose, wScale, shoulderY);
  }
}

/** Draw the sculpted chibi head with 7 Face Shapes, ears, soft cheek blush, and bangs shadow. */
function drawHeadBase(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  hx: number,
  hy: number,
  rx: number,
  ry: number,
  jawWidth: number,
  chinDrop: number
) {
  const skin = avatar.skinTone;
  const isSide = view === "side";
  const isBack = view === "back";
  const isBack34 = view === "backThreeQuarter";

  // Ears
  const drawEar = (ex: number, ey: number, erx: number, ery: number) => {
    const build = () => {
      ctx.beginPath();
      ctx.ellipse(ex, ey, erx, ery, 0, 0, Math.PI * 2);
    };
    celFillAndStroke(ctx, build, skin, ey - ery, ey + ery, SW * 0.9);
    // Soft inner ear curve
    ctx.strokeStyle = rgba(shade(skin, -0.35), 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey, erx * 0.48, 0.3, Math.PI * 1.1);
    ctx.stroke();

    // Earrings
    if (avatar.jewelry === "hoop-earrings") {
      ctx.strokeStyle = "#eab84a";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ex, ey + ery + 2.5, 4.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (avatar.jewelry === "gold-studs") {
      ctx.fillStyle = "#f5c856";
      ctx.beginPath();
      ctx.arc(ex, ey + ery * 0.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };

  if (!isSide) {
    // In 3/4 front view (facing +X), only the near ear (-X) is visible — far ear is tucked behind the turned cheek!
    if (!isBack34) drawEar(hx - rx * 0.94, hy + ry * 0.14, 7.2, 9.5);
    if (view !== "threeQuarter") drawEar(hx + rx * 0.94, hy + ry * 0.14, 7.2, 9.5);
  }

  // Head contour
  const buildHead = () => {
    ctx.beginPath();
    if (isSide) {
      // Adorable side-profile anime-chibi head with subtle cute nose bump & soft chin (Image 1!)
      ctx.moveTo(hx - rx * 0.1, hy - ry);
      ctx.bezierCurveTo(hx + rx * 0.68, hy - ry, hx + rx * 0.98, hy - ry * 0.45, hx + rx * 0.94, hy + ry * 0.08);
      // Cute small chibi nose bump
      ctx.quadraticCurveTo(hx + rx * 1.08, hy + ry * 0.22, hx + rx * 0.94, hy + ry * 0.34);
      // Soft lips & rounded chin
      ctx.quadraticCurveTo(hx + rx * 0.96, hy + ry * 0.62, hx + rx * 0.72, hy + ry * 0.88 * chinDrop);
      ctx.quadraticCurveTo(hx + rx * 0.22, hy + ry * 1.04 * chinDrop, hx - rx * 0.38, hy + ry * 0.92);
      ctx.bezierCurveTo(hx - rx * 0.98, hy + ry * 0.72, hx - rx * 1.02, hy - ry, hx - rx * 0.1, hy - ry);
    } else if (view === "threeQuarter") {
      // True 3/4 turned anime-chibi head (facing +X): far cheek gently tapered & chin turned toward facing direction!
      const jw = rx * jawWidth;
      const chinY = hy + ry * chinDrop;
      const chinX = hx + rx * (seatedTurn3Q ? 0.30 : 0.14);
      ctx.moveTo(hx, hy - ry);
      ctx.bezierCurveTo(hx + rx * 0.76, hy - ry, hx + rx * 0.99, hy - ry * 0.38, hx + rx * 0.94, hy + ry * 0.16);
      ctx.bezierCurveTo(hx + rx * 0.92, hy + ry * 0.68, chinX + jw * 0.56, chinY, chinX, chinY);
      ctx.bezierCurveTo(chinX - jw * 0.80, chinY, hx - rx * 0.98, hy + ry * 0.68, hx - rx * 1.00, hy + ry * 0.16);
      ctx.bezierCurveTo(hx - rx * 1.05, hy - ry * 0.38, hx - rx * 0.78, hy - ry, hx, hy - ry);
    } else {
      // Rounded anime-chibi head honoring all 7 Face Shapes (Oval, Round, Square, Heart, Diamond, Long, Broad)
      const jw = rx * jawWidth;
      const chinY = hy + ry * chinDrop;
      ctx.moveTo(hx, hy - ry);
      ctx.bezierCurveTo(hx + rx * 0.78, hy - ry, hx + rx * 1.04, hy - ry * 0.38, hx + rx * 0.98, hy + ry * 0.16);
      ctx.bezierCurveTo(hx + rx * 0.96, hy + ry * 0.68, hx + jw * 0.72, chinY, hx, chinY);
      ctx.bezierCurveTo(hx - jw * 0.72, chinY, hx - rx * 0.96, hy + ry * 0.68, hx - rx * 0.98, hy + ry * 0.16);
      ctx.bezierCurveTo(hx - rx * 1.04, hy - ry * 0.38, hx - rx * 0.78, hy - ry, hx, hy - ry);
    }
    ctx.closePath();
  };

  celFillAndStroke(ctx, buildHead, skin, hy - ry, hy + ry * chinDrop, SW);

  if (!isBack && !isBack34) {
    // Soft cheek blush & curved forehead shadow right under the bangs
    ctx.save();
    buildHead();
    ctx.clip();

    // Forehead shadow right under front bangs
    const bangSh = ctx.createLinearGradient(0, hy - ry * 0.38, 0, hy + ry * 0.08);
    bangSh.addColorStop(0, rgba(shade(skin, -0.26), 0.36));
    bangSh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bangSh;
    ctx.fillRect(hx - rx * 1.2, hy - ry * 0.42, rx * 2.4, ry * 0.55);

    // Warm rosy cheek blush
    const drawBlush = (bx: number, by: number, br: number) => {
      const bg = ctx.createRadialGradient(bx, by, 1, bx, by, br);
      bg.addColorStop(0, "rgba(244, 114, 128, 0.34)");
      bg.addColorStop(1, "rgba(244, 114, 128, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 1.2, br * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    if (isSide) {
      drawBlush(hx + rx * 0.62, hy + ry * 0.42, 11);
    } else {
      const shift = view === "threeQuarter" ? rx * 0.28 : 0;
      const bSpan = view === "threeQuarter" ? rx * 0.40 : rx * 0.48;
      drawBlush(hx - bSpan + shift, hy + ry * 0.44, 10.5);
      drawBlush(hx + bSpan + shift, hy + ry * 0.44, view === "threeQuarter" ? 8.5 : 10.5);
    }
    ctx.restore();
  }

  // Side profile ear drawn on top of head contour
  if (isSide) {
    drawEar(hx - rx * 0.08, hy + ry * 0.22, 7.6, 10.2);
  }
}

/** Draw one crisp illustrated anime-chibi eye with iris gradient, dark pupil, upper lash, and specular catchlights. */
function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  w: number,
  h: number,
  eyeColor: string,
  isFemale: boolean,
  mode: "normal" | "sleepy" | "fierce" | "surprised" | "starry" | "happy" | "wink",
  side: -1 | 1,
  isSideProfile = false
) {
  ctx.save();
  ctx.translate(ex, ey);

  if (mode === "happy" || mode === "wink") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.1;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 2, w * 0.75, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const eyeH = mode === "sleepy" ? h * 0.68 : mode === "fierce" ? h * 0.78 : mode === "surprised" ? h * 1.1 : h;
  const eyeW = isSideProfile ? w * 0.72 : w;

  // Crisp white sclera
  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Clip iris inside sclera
  ctx.save();
  ctx.clip();

  const irisR = mode === "surprised" ? Math.min(eyeW, eyeH) * 0.56 : Math.min(eyeW, eyeH) * 0.84;
  const irisX = isSideProfile ? eyeW * 0.24 : 0;
  const irisY = 0.8;

  const ig = ctx.createLinearGradient(0, irisY - irisR, 0, irisY + irisR);
  ig.addColorStop(0, shade(eyeColor, -0.32));
  ig.addColorStop(0.5, eyeColor);
  ig.addColorStop(1, shade(eyeColor, 0.35));

  ctx.beginPath();
  ctx.ellipse(irisX, irisY, irisR * (isSideProfile ? 0.82 : 0.94), irisR * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = ig;
  ctx.fill();

  // Deep pupil
  ctx.beginPath();
  ctx.ellipse(irisX, irisY - 0.5, irisR * 0.44, irisR * 0.52, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#1b1210";
  ctx.fill();

  // Bright specular catchlight dots
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(irisX - irisR * 0.32, irisY - irisR * 0.36, Math.max(2.1, irisR * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(irisX + irisR * 0.28, irisY + irisR * 0.32, Math.max(1.2, irisR * 0.16), 0, Math.PI * 2);
  ctx.fill();

  // 4-point star sparkle for Starry Glow!
  if (mode === "starry") {
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    const sr = irisR * 0.55;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? sr : sr * 0.28;
      const px = irisX + Math.cos(a) * r;
      const py = irisY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Sleepy/fierce upper lid cover
  if (mode === "sleepy") {
    ctx.fillStyle = "rgba(45, 31, 26, 0.12)";
    ctx.fillRect(-eyeW - 2, -eyeH - 2, eyeW * 2 + 4, eyeH * 0.72);
  }
  ctx.restore();

  // Bold expressive upper eyelash curve
  ctx.strokeStyle = INK;
  ctx.lineWidth = isFemale ? 3.2 : 2.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW, eyeH, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  // Cute outer lash flick for female style
  if (isFemale && !isSideProfile) {
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(side * eyeW * 0.92, -eyeH * 0.25);
    ctx.lineTo(side * (eyeW + 2.8), -eyeH * 0.55);
    ctx.stroke();
  }

  // Subtle lower rim
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW * 0.92, eyeH, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.restore();
}

/** Draw all 10 Expressive Chibi Faces (+ legacy IDs) and Facial Hair! */
function drawIllustratedFace(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  hx: number,
  hy: number,
  rx: number,
  ry: number
) {
  if (view === "back" || view === "backThreeQuarter") return;

  const isSide = view === "side";
  const isFemale = avatar.gender === "female";
  const eyeColor = avatar.eyeColor || "#4a2a18";
  const f: string = avatar.faceStyle;

  // Normalize legacy face IDs
  const expr =
    f === "cool" ? "smirk" :
    f === "expressive" || f === "energetic" ? "happy" :
    f === "dreamy" || f === "chill" ? "sleepy" :
    f === "classic" ? "friendly" :
    f === "mysterious" ? "fierce" :
    f;

  const is3Q = view === "threeQuarter";
  const shift = is3Q ? rx * (seatedTurn3Q ? 0.46 : 0.28) : 0;
  const eyeY = hy + ry * 0.22;
  const eyeW = isFemale ? 9.6 : 9.0;
  const eyeH = isFemale ? 11.0 : 9.8;
  const eyeSpacing = rx * (is3Q ? 0.33 : 0.42);

  const eyeMode: "normal" | "sleepy" | "fierce" | "surprised" | "starry" | "happy" | "wink" =
    expr === "sleepy" ? "sleepy" :
    expr === "fierce" ? "fierce" :
    expr === "surprised" ? "surprised" :
    expr === "starry" ? "starry" :
    expr === "happy" ? "happy" :
    "normal";

  if (isSide) {
    // Side profile anime eye (Image 1!)
    const ex = hx + rx * 0.62;
    drawAnimeEye(ctx, ex, eyeY, eyeW, eyeH, eyeColor, isFemale, expr === "wink" ? "wink" : eyeMode, 1, true);

    // Side profile brow
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ex - 7, eyeY - eyeH - 5);
    ctx.quadraticCurveTo(ex, eyeY - eyeH - (expr === "fierce" ? 3 : 8), ex + 8, eyeY - eyeH - (expr === "pout" || expr === "fierce" ? 2 : 5));
    ctx.stroke();

    // Side profile mouth
    const mx = hx + rx * 0.84;
    const my = hy + ry * 0.62;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    if (expr === "pout") {
      ctx.moveTo(mx - 4, my + 1);
      ctx.quadraticCurveTo(mx, my - 2, mx + 4, my + 2);
    } else if (expr === "surprised") {
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
    } else {
      ctx.moveTo(mx - 5, my - 1);
      ctx.quadraticCurveTo(mx, my + 3, mx + 4, my - 1);
    }
    ctx.stroke();
    return;
  }

  // Front & 3/4 Eyes (far eye slightly foreshortened in 3/4 view so gaze clearly follows the turned head!)
  drawAnimeEye(ctx, hx - eyeSpacing + shift, eyeY, seatedTurn3Q ? eyeW * 0.9 : eyeW, eyeH, eyeColor, isFemale, eyeMode, -1);
  drawAnimeEye(ctx, hx + eyeSpacing + shift, eyeY, is3Q ? eyeW * (seatedTurn3Q ? 0.66 : 0.82) : eyeW, eyeH, eyeColor, isFemale, expr === "wink" ? "wink" : eyeMode, 1);

  // Expressive Eyebrows
  ctx.strokeStyle = INK;
  ctx.lineWidth = isFemale ? 2.1 : 2.5;
  ctx.lineCap = "round";
  for (const side of [-1, 1] as const) {
    const bx = hx + side * eyeSpacing + shift;
    const by = eyeY - eyeH - 5.5;
    ctx.beginPath();
    if (expr === "fierce" || expr === "pout") {
      ctx.moveTo(bx - side * 8, by + 2.5);
      ctx.quadraticCurveTo(bx, by - 1.5, bx + side * 8, by - 2.5);
    } else if (expr === "surprised") {
      ctx.moveTo(bx - 7, by - 2);
      ctx.quadraticCurveTo(bx, by - 7.5, bx + 7, by - 2);
    } else if (expr === "sleepy") {
      ctx.moveTo(bx - 7, by);
      ctx.lineTo(bx + 7, by + 1);
    } else {
      ctx.moveTo(bx - 7.5, by);
      ctx.quadraticCurveTo(bx, by - 3.5, bx + 7.5, by);
    }
    ctx.stroke();
  }

  // Cute tiny anime nose dot/tick
  ctx.fillStyle = rgba(shade(avatar.skinTone, -0.35), 0.72);
  ctx.beginPath();
  ctx.arc(hx + shift * 1.15, hy + ry * 0.45, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Mouth
  const mx = hx + shift * 1.05;
  const my = hy + ry * 0.64;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (expr === "pout") {
    // Classic cute Pout Face (Image 1's indigo boy!)
    ctx.beginPath();
    ctx.moveTo(mx - 6, my + 2);
    ctx.quadraticCurveTo(mx, my - 3.5, mx + 6, my + 2);
    ctx.stroke();
  } else if (expr === "smirk") {
    ctx.beginPath();
    ctx.moveTo(mx - 7, my + 1.5);
    ctx.quadraticCurveTo(mx + 1, my + 3.5, mx + 8, my - 2.5);
    ctx.stroke();
  } else if (expr === "cat-smile") {
    ctx.beginPath();
    ctx.moveTo(mx - 8, my - 1);
    ctx.quadraticCurveTo(mx - 4, my + 4.5, mx, my);
    ctx.quadraticCurveTo(mx + 4, my + 4.5, mx + 8, my - 1);
    ctx.stroke();
  } else if (expr === "sleepy") {
    ctx.beginPath();
    ctx.moveTo(mx - 4.5, my + 1);
    ctx.quadraticCurveTo(mx, my + 2.5, mx + 4.5, my + 1);
    ctx.stroke();
  } else if (expr === "surprised") {
    ctx.beginPath();
    ctx.ellipse(mx, my + 1, 4.4, 5.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#d96b75";
    ctx.fill();
    ctx.stroke();
  } else if (expr === "fierce") {
    ctx.beginPath();
    ctx.moveTo(mx - 7, my + 1);
    ctx.quadraticCurveTo(mx, my - 1.5, mx + 7, my + 1);
    ctx.stroke();
  } else if (expr === "happy" || expr === "starry" || (expr === "friendly" && isFemale)) {
    // Cheerful cute open anime smile (Image 1's blonde girl!)
    ctx.beginPath();
    ctx.moveTo(mx - 7.5, my - 1.5);
    ctx.quadraticCurveTo(mx, my + 9.5, mx + 7.5, my - 1.5);
    ctx.closePath();
    ctx.fillStyle = "#e06d78";
    ctx.fill();
    ctx.stroke();
  } else {
    // Default friendly smile / wink grin
    ctx.beginPath();
    ctx.moveTo(mx - 6.5, my - 0.5);
    ctx.quadraticCurveTo(mx, my + 5.2, mx + 6.5, my - 0.5);
    ctx.stroke();
  }

  // Facial Hair
  const fh = avatar.facialHair;
  if (fh && fh !== "none") {
    const hairCol = avatar.hairColor;
    ctx.save();
    if (fh === "stubble") {
      ctx.fillStyle = rgba(shade(hairCol, -0.1), 0.25);
      ctx.beginPath();
      ctx.ellipse(mx, my + 4, rx * 0.58, ry * 0.26, 0, 0, Math.PI);
      ctx.fill();
    } else {
      ctx.fillStyle = hairCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      if (fh === "mustache" || fh === "van-dyke" || fh === "full-beard") {
        ctx.beginPath();
        ctx.moveTo(mx - 11, my - 2);
        ctx.quadraticCurveTo(mx, my - 7, mx + 11, my - 2);
        ctx.quadraticCurveTo(mx, my - 2.5, mx - 11, my - 2);
        ctx.fill();
        ctx.stroke();
      }
      if (fh === "goatee" || fh === "van-dyke") {
        ctx.beginPath();
        ctx.ellipse(mx, my + 9.5, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (fh === "full-beard") {
        ctx.beginPath();
        ctx.moveTo(hx - rx * 0.78 + shift * 0.4, hy + ry * 0.45);
        ctx.quadraticCurveTo(mx, hy + ry * 1.16, hx + rx * 0.78 + shift * 0.4, hy + ry * 0.45);
        ctx.quadraticCurveTo(mx, hy + ry * 0.88, hx - rx * 0.78 + shift * 0.4, hy + ry * 0.45);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/** Draw Eyewear / Glasses cleanly aligned with eyes across Front, 3/4, and Side views. */
function drawGlasses(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  hx: number,
  hy: number,
  rx: number,
  ry: number
) {
  const g = avatar.glasses;
  if (!g || g === "none" || view === "back" || view === "backThreeQuarter") return;

  const isSide = view === "side";
  const shift = view === "threeQuarter" ? rx * 0.28 : 0;
  const ey = hy + ry * 0.22;
  const isShades = g === "aviators" || g === "wayfarers";
  const lensFill = isShades ? "rgba(22, 26, 36, 0.82)" : "rgba(226, 242, 255, 0.24)";
  const frameCol = g === "round-wire" || g === "aviators" ? "#c99b43" : g === "rimless" ? "#94a3b8" : "#1f1d24";

  ctx.save();
  ctx.strokeStyle = frameCol;
  ctx.lineWidth = g === "round-wire" || g === "rimless" ? 1.8 : 2.6;

  if (isSide) {
    const ex = hx + rx * 0.64;
    ctx.beginPath();
    ctx.roundRect(ex - 7, ey - 10, 14, 18, 5);
    ctx.fillStyle = lensFill;
    ctx.fill();
    ctx.stroke();
    // Temple arm to ear
    ctx.beginPath();
    ctx.moveTo(ex - 7, ey - 4);
    ctx.lineTo(hx - rx * 0.1, ey - 3);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const sp = rx * (view === "threeQuarter" ? 0.33 : 0.42);
  for (const side of [-1, 1] as const) {
    const ex = hx + side * sp + shift;
    ctx.beginPath();
    if (g === "round-wire") {
      ctx.arc(ex, ey, 12.5, 0, Math.PI * 2);
    } else if (g === "cat-eye") {
      ctx.moveTo(ex - 13, ey - 8);
      ctx.lineTo(ex + 13, ey - 11);
      ctx.quadraticCurveTo(ex + 12, ey + 11, ex, ey + 10);
      ctx.quadraticCurveTo(ex - 12, ey + 10, ex - 13, ey - 8);
      ctx.closePath();
    } else {
      ctx.roundRect(ex - 13.5, ey - 10.5, 27, 20.5, g === "aviators" ? [5, 5, 11, 11] : 5);
    }
    ctx.fillStyle = lensFill;
    ctx.fill();
    ctx.stroke();
  }
  // Bridge
  ctx.beginPath();
  ctx.moveTo(hx - sp + 13 + shift, ey - 2);
  ctx.lineTo(hx + sp - 13 + shift, ey - 2);
  ctx.stroke();
  ctx.restore();
}

/** Draw Hats (Snapback, Backwards Snapback with rear-projecting brim, Classic Cap, Beanie, Bucket Hat, Fedora). */
function drawHat(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  hx: number,
  hy: number,
  rx: number,
  ry: number
) {
  const hat = sanitizeWearableHat(avatar.hat);
  if (!hat || hat === "none") return;

  const o = resolveAvatarOutfit(avatar);
  const hatColor = hat === "fedora" ? "#5a3d2b" : shade(o.topColor, -0.15);
  const brimColor = shade(hatColor, -0.18);
  const isSide = view === "side";
  const isBack = view === "back" || view === "backThreeQuarter";

  ctx.save();
  const topY = hy - ry * 1.28;
  const bandY = hy - ry * 0.42;

  if (hat === "beanie") {
    const buildDome = () => {
      ctx.beginPath();
      ctx.moveTo(hx - rx * 1.04, bandY + 4);
      ctx.bezierCurveTo(hx - rx * 1.06, topY - 12, hx + rx * 1.06, topY - 12, hx + rx * 1.04, bandY + 4);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildDome, hatColor, topY - 10, bandY + 5, SW);
    // Ribbed cuff
    const buildCuff = () => {
      ctx.beginPath();
      ctx.roundRect(hx - rx * 1.07, bandY - 9, rx * 2.14, 15, 6);
    };
    celFillAndStroke(ctx, buildCuff, shade(hatColor, 0.08), bandY - 9, bandY + 6, SW * 0.92);
    ctx.restore();
    return;
  }

  if (hat === "bucket-hat") {
    const buildCrown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - rx * 0.94, bandY);
      ctx.lineTo(hx - rx * 0.78, topY + 2);
      ctx.quadraticCurveTo(hx, topY - 8, hx + rx * 0.78, topY + 2);
      ctx.lineTo(hx + rx * 0.94, bandY);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildCrown, hatColor, topY - 6, bandY + 2, SW);
    const buildBrim = () => {
      ctx.beginPath();
      ctx.ellipse(hx, bandY + 3, rx * 1.38, 12, 0, 0, Math.PI * 2);
    };
    celFillAndStroke(ctx, buildBrim, brimColor, bandY - 9, bandY + 15, SW);
    ctx.restore();
    return;
  }

  if (hat === "fedora") {
    const buildCrown = () => {
      ctx.beginPath();
      ctx.moveTo(hx - rx * 0.88, bandY);
      ctx.lineTo(hx - rx * 0.72, topY - 6);
      ctx.quadraticCurveTo(hx, topY + 2, hx + rx * 0.72, topY - 6);
      ctx.lineTo(hx + rx * 0.88, bandY);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildCrown, hatColor, topY - 8, bandY + 2, SW);
    // Ribbon band
    ctx.fillStyle = "#1f1d24";
    ctx.fillRect(hx - rx * 0.86, bandY - 8, rx * 1.72, 8);
    // Wide brim
    const buildBrim = () => {
      ctx.beginPath();
      ctx.ellipse(hx, bandY + 2, rx * 1.52, 11, 0, 0, Math.PI * 2);
    };
    celFillAndStroke(ctx, buildBrim, brimColor, bandY - 9, bandY + 13, SW);
    ctx.restore();
    return;
  }

  // Snapback / Classic Cap / Backwards Snapback!
  const isBackwards = hat === "backwards-snapback";

  // Rear-projecting brim BEHIND crown when viewed from front/3/4 (for backwards snapback)
  if (isBackwards && (view === "threeQuarter" || isSide)) {
    const buildRearBrim = () => {
      ctx.beginPath();
      if (isSide) {
        ctx.roundRect(hx - rx * 1.62, bandY - 6, rx * 0.85, 11, [8, 3, 3, 8]);
      } else {
        ctx.roundRect(hx - rx * 1.44, bandY - 5, rx * 0.65, 10, [7, 2, 2, 7]);
      }
    };
    celFillAndStroke(ctx, buildRearBrim, brimColor, bandY - 6, bandY + 6, SW * 0.92);
  }

  // Main cap dome
  const buildCap = () => {
    ctx.beginPath();
    ctx.moveTo(hx - rx * 1.03, bandY + 2);
    ctx.bezierCurveTo(hx - rx * 1.04, topY - 8, hx + rx * 1.04, topY - 8, hx + rx * 1.03, bandY + 2);
    ctx.closePath();
  };
  celFillAndStroke(ctx, buildCap, hatColor, topY - 6, bandY + 3, SW);

  // Brim in front (normal cap in front/3/4/side, OR backwards snapback in back/back-3/4!)
  const brimInFront = (!isBackwards && !isBack) || (isBackwards && isBack);
  if (brimInFront) {
    const buildBrim = () => {
      ctx.beginPath();
      if (isSide) {
        ctx.roundRect(hx + rx * 0.68, bandY - 5, rx * 0.88, 11, [3, 8, 8, 3]);
      } else {
        const shift = view === "threeQuarter" ? rx * 0.22 : view === "backThreeQuarter" ? -rx * 0.22 : 0;
        ctx.ellipse(hx + shift, bandY + 3, rx * 1.12, 10.5, 0, 0, Math.PI * 2);
      }
    };
    celFillAndStroke(ctx, buildBrim, brimColor, bandY - 8, bandY + 14, SW * 0.94);
  } else if (isBackwards && view === "front") {
    // Classic snapback plastic strap keyhole at front of forehead when worn backwards!
    ctx.fillStyle = shade(hatColor, -0.35);
    ctx.beginPath();
    ctx.arc(hx, bandY - 3, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.restore();
}

/** Studio headphones — ONLY rendered when isAtStudioPc === true! */
function drawStudioPcHeadphones(
  ctx: CanvasRenderingContext2D,
  view: TurnaroundView,
  hx: number,
  hy: number,
  rx: number,
  ry: number
) {
  const isSide = view === "side";
  ctx.save();
  // Headband arc
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(hx, hy - ry * 0.05, rx * 1.08, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = "#262b36";
  ctx.lineWidth = 5.5;
  ctx.stroke();

  const drawCup = (cx: number, cy: number, cw: number, ch: number) => {
    const build = () => {
      ctx.beginPath();
      ctx.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 6);
    };
    celFillAndStroke(ctx, build, "#1e2430", cy - ch / 2, cy + ch / 2, SW * 0.85);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(cx - cw * 0.2, cy - ch * 0.3, cw * 0.4, ch * 0.6, 2);
    ctx.fill();
  };

  if (isSide) {
    drawCup(hx - rx * 0.08, hy + ry * 0.22, 16, 23);
  } else {
    drawCup(hx - rx * 1.06, hy + ry * 0.16, 12, 22);
    drawCup(hx + rx * 1.06, hy + ry * 0.16, 12, 22);
  }
  ctx.restore();
}

/**
 * Draw a complete Route 2 Layered Illustrated Chibi Aura onto any 2D Canvas context.
 * Expects origin (0, 0) to be at the character's ground contact point (between sneakers).
 * Total standing character height is ~236 logical units (y from 0 up to -236).
 */
/** Set while drawing a seated Aura so 3/4 views turn the head, face, torso and arms toward the seat's forward axis. */
let seatedTurn3Q = false;

export function drawIllustratedAura(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  facing: Direction8,
  pose: AuraPoseState
) {
  const { view, mirror } = direction8ToViewSpec(facing);
  const isFemale = avatar.gender === "female";
  const wScale =
    avatar.bodySize === "slim" ? 0.92 :
    avatar.bodySize === "broad" ? 1.12 :
    avatar.bodySize === "curvy" ? 1.04 : 1.0;

  const coveringHat = Boolean(sanitizeWearableHat(avatar.hat) && sanitizeWearableHat(avatar.hat) !== "none");
  const { rx, ry, jawWidth, chinDrop } = getHeadRadii(avatar.headShape, isFemale);

  // Dynamic bounce / hop / sit offsets
  let bobY = 0;
  let tilt = 0;
  if (pose.action === "hop") {
    bobY = pose.frame % 2 === 0 ? -18 : -4;
  } else if (pose.action === "dance") {
    bobY = pose.frame % 2 === 0 ? -6 : 0;
    tilt = pose.frame % 2 === 0 ? 0.045 : -0.045;
  } else if (pose.moving) {
    bobY = pose.frame % 2 === 1 ? -4.5 : 0;
  }

  const isSeated = pose.action === "sit";
  seatedTurn3Q = isSeated && view === "threeQuarter";
  const seatTorsoShiftX = isSeated
    ? view === "side" ? -10 : view === "threeQuarter" ? -7 : view === "backThreeQuarter" ? -6 : 0
    : 0;
  const hx = seatTorsoShiftX;
  const hy = (isSeated ? -149 : -178) + bobY * 0.2;

  ctx.save();
  if (mirror) ctx.scale(-1, 1);
  ctx.translate(0, bobY);
  if (tilt !== 0) ctx.rotate(tilt);

  const hairSpec = {
    style: avatar.hairStyle,
    color: avatar.hairColor,
    hx,
    hy,
    rx,
    ry,
    view,
    coveringHat,
    strokeWidth: SW
  };

  // LAYER 1: Back hair (drapes behind shoulders & body!)
  drawIllustratedHairBack(ctx, hairSpec);

  // LAYER 2: Lower body (shoes, legs, cargo/wide-leg/baggy pants, skirt)
  drawLowerBody(ctx, avatar, view, pose, wScale);

  // LAYER 3: Upper body (arms, torso, open-shirt layering, neck, jewelry)
  ctx.save();
  if (seatTorsoShiftX !== 0) ctx.translate(seatTorsoShiftX, 0);
  drawUpperBody(ctx, avatar, view, pose, wScale);
  ctx.restore();

  // LAYER 4: Head, 7 face shapes, ears, skin blush & bangs shadow
  drawHeadBase(ctx, avatar, view, hx, hy, rx, ry, jawWidth, chinDrop);

  // LAYER 5: Expressive chibi face (10 presets + eye color + facial hair)
  drawIllustratedFace(ctx, avatar, view, hx, hy, rx, ry);

  // LAYER 6: Crown hair, bangs, side locks & buns (cohesive single outer outline!)
  drawIllustratedHairFront(ctx, hairSpec);

  // LAYER 7: Glasses, Hats & Studio PC Headphones
  drawGlasses(ctx, avatar, view, hx, hy, rx, ry);
  drawHat(ctx, avatar, view, hx, hy, rx, ry);
  if (pose.isAtStudioPc) {
    drawStudioPcHeadphones(ctx, view, hx, hy, rx, ry);
  }

  ctx.restore();
}

// ---------- High-Performance LRU Sprite Canvas Cache ----------
interface CachedSprite {
  canvas: HTMLCanvasElement;
  lastUsed: number;
}

const spriteCache = new Map<string, CachedSprite>();
let cacheClock = 0;
const MAX_CACHE_ENTRIES = 260;

/** Quantize continuous animation state into compact pose state for high cache hit rates (60fps!). */
export function computeAuraPoseState(opts: {
  action?: CharacterAction;
  moving?: boolean;
  walkPhase?: number;
  time?: number;
  isAtStudioPc?: boolean;
}): AuraPoseState {
  const action: CharacterAction = opts.action ?? "idle";
  const moving = Boolean(opts.moving) && action !== "sit";
  const isAtStudioPc = Boolean(opts.isAtStudioPc);
  const t = opts.time ?? 0;

  let frame = 0;
  if (moving) {
    // 4 clean walk stride frames
    const p = ((opts.walkPhase ?? 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    frame = Math.floor((p / (Math.PI * 2)) * 4) % 4;
  } else if (action === "dance") {
    frame = Math.floor(t * 4.5) % 2;
  } else if (action === "wave") {
    frame = Math.floor(t * 5.0) % 2;
  } else if (action === "hop") {
    frame = Math.floor(t * 4.2) % 2;
  }
  return { action, moving, frame, isAtStudioPc };
}

/**
 * Retrieve (or render and cache) a crisp high-DPI offscreen canvas of the illustrated Aura.
 * Used by both ThreeAuraBuilder (2.5D venue billboards) and ChibiCharacter (2D fallback).
 */
export function getCachedAuraSprite(
  avatar: AvatarConfig,
  facing: Direction8,
  pose: AuraPoseState,
  pixelScale = 1.5
): HTMLCanvasElement {
  const key =
    illustratedAvatarKey(avatar, pose.isAtStudioPc) +
    "#" + facing +
    "#" + pose.action +
    "#" + (pose.moving ? "m" : "s") +
    "#" + pose.frame +
    "#" + pixelScale;

  const existing = spriteCache.get(key);
  if (existing) {
    existing.lastUsed = ++cacheClock;
    return existing.canvas;
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(AURA_LOGICAL_W * pixelScale);
  canvas.height = Math.round(AURA_LOGICAL_H * pixelScale);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.scale(pixelScale, pixelScale);
    ctx.translate(AURA_ANCHOR_X, AURA_ANCHOR_Y);
    drawIllustratedAura(ctx, avatar, facing, pose);
    ctx.restore();
  }

  if (spriteCache.size >= MAX_CACHE_ENTRIES) {
    // Evict oldest 40 entries
    const entries = Array.from(spriteCache.entries()).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    for (let i = 0; i < 40 && i < entries.length; i++) {
      spriteCache.delete(entries[i][0]);
    }
  }
  spriteCache.set(key, { canvas, lastUsed: ++cacheClock });
  return canvas;
}
