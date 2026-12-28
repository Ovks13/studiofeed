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

export const AURA_LOGICAL_W = 220;
export const AURA_LOGICAL_H = 240;
export const AURA_ANCHOR_X = 110;
export const AURA_ANCHOR_Y = 224;

const SW = 4.6; // bold crisp warm dark-brown chibi outline stroke width in logical units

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
  const baseRx = isFemale ? 46.5 : 47.5;
  const baseRy = isFemale ? 44.5 : 45.0;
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
  const soleColor = isBoot || isLoafer ? shade(shoeColor, -0.35) : "#f6f4ef";
  const trimColor = luminance(shoeColor) < 0.22 ? mix(shoeColor, "#ffffff", 0.35) : accentColor;

  if (isSide) {
    const h = isBoot ? 16 : 13;
    const buildUpper = () => {
      ctx.beginPath();
      ctx.roundRect(-12, -h, 28, h, [6, 8, 5, 5]);
    };
    celFillAndStroke(ctx, buildUpper, isSlide ? skinColor : shoeColor, -h, 0, SW * 0.88, "bottom");

    // Crisp rounded sole band
    ctx.beginPath();
    ctx.roundRect(-13, -4.8, 30, 4.8, [2, 3, 3, 2]);
    ctx.fillStyle = soleColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = SW * 0.72;
    ctx.stroke();

    if (!isSlide && !isLoafer && !isBoot) {
      ctx.strokeStyle = rgba(trimColor, 0.88);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-7, -5.5);
      ctx.lineTo(12, -5.5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Front, 3/4, or Back rounded chibi bun-shoe
  const s = isLeft ? -1 : 1;
  const h = isBoot ? 16 : 13;
  const buildShoe = () => {
    ctx.beginPath();
    ctx.roundRect(-12.5, -h, 25, h, [7, 7, 5, 5]);
  };
  celFillAndStroke(ctx, buildShoe, isSlide ? skinColor : shoeColor, -h, 0, SW * 0.88, "bottom");

  // Crisp bottom sole stripe
  ctx.beginPath();
  ctx.roundRect(-12.5, -4.6, 25, 4.6, [2, 2, 4, 4]);
  ctx.fillStyle = soleColor;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = SW * 0.7;
  ctx.stroke();

  if (isSlide && !isBack) {
    ctx.beginPath();
    ctx.roundRect(-11.5, -10.5, 23, 5.5, 3);
    ctx.fillStyle = shoeColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = SW * 0.6;
    ctx.stroke();
  } else if (!isBack && !isBoot && !isLoafer) {
    ctx.strokeStyle = rgba(trimColor, 0.88);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8 + s * 0.5, -6.2);
    ctx.lineTo(8 + s * 0.5, -6.2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Adorable plush-chibi sitting lower body (modeled on sit-plush-feet.jpg):
 * compact tucked seat/pants with two chunky rounded forward-facing shoe soles resting neatly
 * right in front of the torso on top of the seat cushion — zero long-leg clipping at any rotation!
 */
function drawPlushSittingLowerBody(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarConfig,
  view: TurnaroundView,
  wScale: number
) {
  const o = resolveAvatarOutfit(avatar);
  const bottomStyle = o.bottomStyle;
  const bottomColor = o.bottomColor;
  const shoeStyle = o.shoeStyle;
  const shoeColor = o.shoeColor;
  const skin = avatar.skinTone;
  const isSide = view === "side";
  const is3Q = view === "threeQuarter";
  const isBack = view === "back" || view === "backThreeQuarter";
  const isBoot = shoeStyle === "chelsea" || shoeStyle === "platform";
  const isSlide = shoeStyle === "slides";
  const soleColor = isBoot ? shade(shoeColor, -0.32) : "#f6f4ef";
  const trimColor = luminance(shoeColor) < 0.22 ? mix(shoeColor, "#ffffff", 0.35) : o.accentColor;

  const hipY = -34;

  const drawPlushFoot = (fx: number, fy: number, rx: number, ry: number, rot = 0, shadeAmt = 0) => {
    ctx.save();
    ctx.translate(fx, fy);
    if (rot !== 0) ctx.rotate(rot);

    const col = shadeAmt === 0 ? (isSlide ? skin : shoeColor) : shade(isSlide ? skin : shoeColor, shadeAmt);
    const buildFoot = () => {
      ctx.beginPath();
      ctx.roundRect(-rx, -ry, rx * 2, ry * 2, [ry * 0.82, ry * 0.82, ry * 0.72, ry * 0.72]);
    };
    celFillAndStroke(ctx, buildFoot, col, -ry, ry, SW * 0.94, "bottom");

    if (!isBack) {
      ctx.beginPath();
      ctx.ellipse(0, ry * 0.08, rx * 0.62, ry * 0.56, 0, 0, Math.PI * 2);
      ctx.fillStyle = shadeAmt < 0 ? shade(soleColor, shadeAmt * 0.5) : soleColor;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = SW * 0.52;
      ctx.stroke();

      if (!isSlide && !isBoot) {
        ctx.strokeStyle = rgba(trimColor, 0.8);
        ctx.lineWidth = 2.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-rx * 0.28, -ry * 0.14);
        ctx.lineTo(rx * 0.28, -ry * 0.14);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  if (isSide) {
    const buildSeatPant = () => {
      ctx.beginPath();
      ctx.roundRect(-15 * wScale, hipY, 32 * wScale, 24, [7, 10, 8, 8]);
    };
    celFillAndStroke(ctx, buildSeatPant, bottomColor, hipY, hipY + 24, SW * 0.94);

    if (bottomStyle === "shorts" || bottomStyle === "skirt") {
      const buildKnee = () => {
        ctx.beginPath();
        ctx.ellipse(14 * wScale, -16, 7.5, 6.5, 0, 0, Math.PI * 2);
      };
      celFillAndStroke(ctx, buildKnee, skin, -22, -10, SW * 0.84);
    }

    drawPlushFoot(14 * wScale, -11, 10.5, 9.5, -0.1, -0.12);
    drawPlushFoot(19 * wScale, -9.5, 11.5, 10.2, -0.06, 0);
    return;
  }

  if (isBack) {
    drawPlushFoot(-15 * wScale, -9.5, 9.5, 8.5, 0.1, -0.1);
    drawPlushFoot(15 * wScale, -9.5, 9.5, 8.5, -0.1, -0.1);
    const hw = 22.5 * wScale;
    const buildBackSeat = () => {
      ctx.beginPath();
      ctx.roundRect(-hw, hipY, hw * 2, 24, [6, 6, 10, 10]);
    };
    celFillAndStroke(ctx, buildBackSeat, bottomColor, hipY, hipY + 24, SW * 0.95);
    return;
  }

  // Front & 3/4-Front plush sit (exact sit-plush-feet.jpg silhouette!)
  const hw = (is3Q ? 20.5 : 22.5) * wScale;
  const buildLap = () => {
    ctx.beginPath();
    ctx.moveTo(-hw * 0.92, hipY);
    ctx.lineTo(hw * 0.92, hipY);
    ctx.quadraticCurveTo(hw * 1.15, hipY + 12, hw * 1.06, -12);
    ctx.quadraticCurveTo(0, -6, -hw * 1.06, -12);
    ctx.quadraticCurveTo(-hw * 1.15, hipY + 12, -hw * 0.92, hipY);
    ctx.closePath();
  };
  celFillAndStroke(ctx, buildLap, bottomColor, hipY, -8, SW * 0.95);

  if (is3Q) {
    drawPlushFoot(13.5 * wScale, -12.5, 11.8, 10.6, 0.08, -0.08);
    drawPlushFoot(-9.5 * wScale, -10.5, 13.0, 11.4, -0.06, 0);
  } else {
    drawPlushFoot(-13.8 * wScale, -11.0, 13.2, 11.6, -0.05, 0);
    drawPlushFoot(13.8 * wScale, -11.0, 13.2, 11.6, 0.05, 0);
  }
}

/** Draw compact stubby chibi lower body: shorts, pants, cargo, skirt + rounded shoes. */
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

  if (pose.action === "sit") {
    drawPlushSittingLowerBody(ctx, avatar, view, wScale);
    return;
  }

  // Walk stride offsets (4 smooth discrete frames)
  const stride = pose.moving ? (pose.frame === 1 ? 1 : pose.frame === 3 ? -1 : 0) : 0;
  const hipY = -38;
  const ankleY = -12;
  const footY = 0;

  const isSkirt = bottomStyle === "skirt";
  const isShorts = bottomStyle === "shorts";
  const isCargo = bottomStyle === "cargo";
  const isWide = bottomStyle === "wideleg" || bottomStyle === "baggy" || isCargo;
  const isJoggers = bottomStyle === "joggers";

  if (isSide) {
    const drawSideLeg = (isFrontLeg: boolean) => {
      const swing = (isFrontLeg ? stride : -stride) * 7;
      const lift = pose.moving && ((isFrontLeg && stride > 0) || (!isFrontLeg && stride < 0)) ? -3 : 0;
      const col = isFrontLeg ? bottomColor : shade(bottomColor, -0.14);
      const shoeCol = isFrontLeg ? shoeColor : shade(shoeColor, -0.12);
      const legW = (isWide ? 13.5 : 11.5) * wScale;

      drawShoe(ctx, swing + (isFrontLeg ? 1.5 : -3), footY + lift, shoeStyle, shoeCol, o.accentColor, skin, view, !isFrontLeg);

      if (isShorts || isSkirt) {
        const buildShin = () => {
          ctx.beginPath();
          ctx.roundRect(-6 + swing * 0.65, hipY + 12, 12, ankleY - (hipY + 12) + lift + 4, 5);
        };
        celFillAndStroke(ctx, buildShin, isFrontLeg ? skin : shade(skin, -0.12), hipY + 12, ankleY + 3, SW * 0.85);
      }

      if (!isSkirt) {
        const legBot = isShorts ? hipY + 18 : ankleY + 3 + lift;
        const cuffW = isJoggers ? legW * 0.78 : legW * 0.94;
        const buildPant = () => {
          ctx.beginPath();
          ctx.moveTo(-legW * 0.88, hipY);
          ctx.lineTo(legW * 0.88, hipY);
          ctx.quadraticCurveTo(legW + swing * 0.5, (hipY + legBot) * 0.5, cuffW + swing * 0.7, legBot);
          ctx.lineTo(-cuffW + swing * 0.7, legBot);
          ctx.quadraticCurveTo(-legW + swing * 0.4, (hipY + legBot) * 0.5, -legW * 0.88, hipY);
          ctx.closePath();
        };
        celFillAndStroke(ctx, buildPant, col, hipY, legBot, SW * 0.9);
      }
    };

    drawSideLeg(false);
    drawSideLeg(true);

    if (isSkirt) {
      const skBot = hipY + 21;
      const buildSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(-14 * wScale, hipY);
        ctx.lineTo(14 * wScale, hipY);
        ctx.quadraticCurveTo(21 * wScale, (hipY + skBot) * 0.55, 22 * wScale, skBot);
        ctx.quadraticCurveTo(0, skBot + 3, -22 * wScale, skBot);
        ctx.quadraticCurveTo(-21 * wScale, (hipY + skBot) * 0.55, -14 * wScale, hipY);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildSkirt, bottomColor, hipY, skBot, SW * 0.92);
    }
    return;
  }

  // Front / 3/4 / Back stubby chibi legs
  const stanceX = (view === "threeQuarter" || view === "backThreeQuarter" ? 10.5 : 11.8) * wScale;
  const leftSwingY = stride > 0 ? -3 : 0;
  const rightSwingY = stride < 0 ? -3 : 0;
  const leftSwingX = stride * -2;
  const rightSwingX = stride * 2;

  drawShoe(ctx, -stanceX + leftSwingX, footY + leftSwingY, shoeStyle, shoeColor, o.accentColor, skin, view, true);
  drawShoe(ctx, stanceX + rightSwingX, footY + rightSwingY, shoeStyle, shoeColor, o.accentColor, skin, view, false);

  if (isSkirt || isShorts) {
    for (const side of [-1, 1] as const) {
      const sx = side * stanceX + (side < 0 ? leftSwingX : rightSwingX);
      const sy = side < 0 ? leftSwingY : rightSwingY;
      const buildLeg = () => {
        ctx.beginPath();
        ctx.roundRect(sx - 6.5, hipY + 11, 13, ankleY - (hipY + 11) + 4 + sy, 5);
      };
      celFillAndStroke(ctx, buildLeg, skin, hipY + 11, ankleY + 4, SW * 0.85);
    }
  }

  if (isSkirt) {
    const skBot = hipY + 21;
    const hw = 21.5 * wScale;
    const buildSkirt = () => {
      ctx.beginPath();
      ctx.moveTo(-hw * 0.92, hipY);
      ctx.lineTo(hw * 0.92, hipY);
      ctx.quadraticCurveTo(hw * 1.18, (hipY + skBot) * 0.55, hw * 1.24, skBot);
      ctx.quadraticCurveTo(0, skBot + 3.5, -hw * 1.24, skBot);
      ctx.quadraticCurveTo(-hw * 1.18, (hipY + skBot) * 0.55, -hw * 0.92, hipY);
      ctx.closePath();
    };
    celFillAndStroke(ctx, buildSkirt, bottomColor, hipY, skBot, SW * 0.95);
    return;
  }

  const hw = 22.0 * wScale;
  const legBot = isShorts ? hipY + 18 : ankleY + 3;
  const outerBot = (isWide ? 24.5 : isJoggers ? 20.5 : 22.8) * wScale;
  const innerGap = 2.6 * wScale;
  const crotchY = hipY + 10.5;

  const buildPants = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, hipY);
    ctx.lineTo(hw, hipY);
    ctx.quadraticCurveTo(outerBot * 1.03, (hipY + legBot) * 0.52, outerBot + rightSwingX, legBot + rightSwingY);
    ctx.quadraticCurveTo(stanceX + rightSwingX, legBot + 2.5 + rightSwingY, innerGap + rightSwingX * 0.4, legBot + rightSwingY);
    ctx.quadraticCurveTo(innerGap * 0.6, (crotchY + legBot) * 0.5, 0, crotchY);
    ctx.quadraticCurveTo(-innerGap * 0.6, (crotchY + legBot) * 0.5, -innerGap + leftSwingX * 0.4, legBot + leftSwingY);
    ctx.quadraticCurveTo(-stanceX + leftSwingX, legBot + 2.5 + leftSwingY, -outerBot + leftSwingX, legBot + leftSwingY);
    ctx.quadraticCurveTo(-outerBot * 1.03, (hipY + legBot) * 0.52, -hw, hipY);
    ctx.closePath();
  };

  celFillAndStroke(ctx, buildPants, bottomColor, hipY, legBot + 3, SW * 0.95);

  ctx.save();
  ctx.strokeStyle = rgba(shade(bottomColor, -0.52), 0.68);
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, hipY + (isBack ? 2 : 3));
  ctx.lineTo(0, crotchY - (isBack ? 0 : 2));
  ctx.stroke();
  ctx.restore();
}

/** Draw a stubby rounded chibi arm tucked neatly beside the compact torso. */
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

  const sx = isSide
    ? 0
    : is3Q
      ? (side === -1 ? -14.5 : 15.0) * wScale
      : isBack3Q
        ? side * 16.5 * wScale
        : side * 24.0 * wScale;
  const sy = shoulderY + 5;

  let angle = -side * 0.22;
  if (pose.action === "hop") {
    angle = -side * 2.55;
  } else if (pose.action === "wave" && side === 1) {
    angle = -2.38 + (pose.frame % 2 === 0 ? 0.24 : -0.22);
  } else if (pose.action === "dance") {
    const groove = pose.frame % 2 === 0 ? 1 : -1;
    angle = -side * (0.62 + groove * side * 0.28);
  } else if (pose.action === "sit") {
    angle = isSide ? 0.18 : -side * 0.42;
  } else if (pose.isAtStudioPc) {
    angle = isSide ? -0.72 : -side * 0.24;
  } else if (pose.moving) {
    const swing = pose.frame === 1 ? 1 : pose.frame === 3 ? -1 : 0;
    angle = isSide ? swing * 0.36 * side : -side * 0.22 + swing * 0.18;
  } else if (isSide) {
    angle = 0.05;
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);

  const armLen = 23;
  if (isTank || isShortSleeve) {
    const buildSkinArm = () => {
      ctx.beginPath();
      ctx.roundRect(-6.0, 3, 12.0, armLen - 1, 6);
    };
    celFillAndStroke(ctx, buildSkinArm, skin, 3, armLen + 2, SW * 0.88);
  }

  if (!isTank) {
    const sleeveLen = isShortSleeve ? 14 : 21;
    const sleeveW = isShortSleeve ? 9.8 : 8.8;
    const buildSleeve = () => {
      ctx.beginPath();
      ctx.roundRect(-sleeveW, -4, sleeveW * 2, sleeveLen + 4, [7, 7, 5, 5]);
    };
    celFillAndStroke(ctx, buildSleeve, topColor, -4, sleeveLen + 1, SW * 0.9);
  }

  const buildHand = () => {
    ctx.beginPath();
    ctx.ellipse(0, armLen + 2, 6.2, 6.2, 0, 0, Math.PI * 2);
  };
  celFillAndStroke(ctx, buildHand, skin, armLen - 4, armLen + 8, SW * 0.86);

  if ((avatar.jewelry === "watch" || avatar.jewelry === "chain-watch") && (side === 1 || isSide)) {
    ctx.beginPath();
    ctx.roundRect(-6.2, armLen - 6, 12.4, 4.2, 2);
    ctx.fillStyle = "#d4a64a";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.restore();
}

/** Draw compact chibi torso & top (tee, hoodie, jacket, sweater, cropped top, etc.). */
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
  const shoulderY = isSeated ? -69 : -75;
  const hemY = topStyle === "cropped" ? (isSeated ? -40 : -44) : isSeated ? -30 : -34;
  const isOpenLayer =
    topStyle === "overshirt" || topStyle === "bomber" || topStyle === "moto" || topStyle === "blazer" || topStyle === "linen";

  if (isSide) {
    ctx.save();
    ctx.translate(3, 0);
    drawArm(ctx, -1, avatar, view, pose, wScale, shoulderY);
    ctx.restore();
  } else if (is3Q) {
    drawArm(ctx, 1, avatar, view, pose, wScale, shoulderY);
  } else {
    drawArm(ctx, -1, avatar, view, pose, wScale, shoulderY);
    drawArm(ctx, 1, avatar, view, pose, wScale, shoulderY);
  }

  if (topStyle === "cropped") {
    const mw = (isSide ? 12 : is3Q || isBack3Q ? 15 : 18) * wScale;
    const buildMid = () => {
      ctx.beginPath();
      ctx.roundRect(-mw, hemY - 3, mw * 2, 10, 3);
    };
    celFillAndStroke(ctx, buildMid, skin, hemY - 3, hemY + 7, SW * 0.85);
  }

  const tw = (isSide ? 16.0 : is3Q || isBack3Q ? 19.5 : 23.5) * wScale;
  const bw = (isSide ? 17.0 : is3Q || isBack3Q ? 20.5 : 25.0) * wScale;

  const buildTorso = () => {
    ctx.beginPath();
    ctx.moveTo(-tw * 0.84, shoulderY);
    ctx.quadraticCurveTo(0, shoulderY - 4, tw * 0.84, shoulderY);
    ctx.quadraticCurveTo(tw * 1.12, shoulderY + 6, bw, hemY - 3);
    ctx.quadraticCurveTo(0, hemY + 3.5, -bw, hemY - 3);
    ctx.quadraticCurveTo(-tw * 1.12, shoulderY + 6, -tw * 0.84, shoulderY);
    ctx.closePath();
  };

  celFillAndStroke(ctx, buildTorso, topColor, shoulderY - 4, hemY + 4, SW * 0.96);

  if (isOpenLayer && !isBack && !isSide) {
    const innerColor = luminance(topColor) < 0.35 ? "#1f2229" : "#f4f1ea";
    const shift = is3Q ? 4 : 0;
    const innerW = 8.2 * wScale;
    ctx.save();
    buildTorso();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(-innerW + shift, shoulderY - 3, innerW * 2, hemY - shoulderY + 8);
    ctx.fillStyle = innerColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  if (topStyle === "hoodie") {
    if (isBack) {
      const buildHood = () => {
        ctx.beginPath();
        ctx.moveTo(-15 * wScale, shoulderY + 1);
        ctx.quadraticCurveTo(0, shoulderY + 19, 15 * wScale, shoulderY + 1);
        ctx.quadraticCurveTo(0, shoulderY - 3, -15 * wScale, shoulderY + 1);
        ctx.closePath();
      };
      celFillAndStroke(ctx, buildHood, shade(topColor, -0.05), shoulderY - 3, shoulderY + 19, SW * 0.82);
    } else if (!isSide) {
      const shift = is3Q ? 3.5 : 0;
      ctx.beginPath();
      ctx.roundRect(-12 * wScale + shift, hemY - 15, 24 * wScale, 11, 3.5);
      ctx.fillStyle = shade(topColor, -0.07);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-3.8 + shift, shoulderY + 5); ctx.lineTo(-4.5 + shift, shoulderY + 16);
      ctx.moveTo(3.8 + shift, shoulderY + 5); ctx.lineTo(4.5 + shift, shoulderY + 16);
      ctx.stroke();
    }
  } else if (topStyle === "buttondown" && !isBack && !isSide) {
    const shift = is3Q ? 3.5 : 0;
    ctx.strokeStyle = rgba(shade(topColor, -0.5), 0.75);
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(shift, shoulderY + 4);
    ctx.lineTo(shift, hemY);
    ctx.stroke();
  } else if (topStyle === "tech" && !isBack) {
    ctx.strokeStyle = rgba(accent, 0.88);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.68, shoulderY + 15);
    ctx.lineTo(bw * 0.68, shoulderY + 15);
    ctx.stroke();
  }

  const neckY = shoulderY - 6;
  const buildNeck = () => {
    ctx.beginPath();
    ctx.roundRect(-8, neckY - 3, 16, 12, 4);
  };
  celFillAndStroke(ctx, buildNeck, skin, neckY - 3, shoulderY + 8, SW * 0.8);

  if (!isOpenLayer) {
    ctx.beginPath();
    ctx.arc(0, shoulderY + 1, 9.5, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  if (!isBack && avatar.jewelry && avatar.jewelry !== "none" && avatar.jewelry !== "watch" && avatar.jewelry !== "hoop-earrings" && avatar.jewelry !== "gold-studs") {
    const j = avatar.jewelry;
    const shift = isSide ? 4 : is3Q ? 3 : 0;
    const chainCol = j === "silver-chain" ? "#dbe3ec" : j === "pearl-necklace" ? "#f8fafc" : "#eab84a";
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8 + shift, shoulderY + 2);
    ctx.quadraticCurveTo(shift, shoulderY + 18, 8 + shift, shoulderY + 2);
    ctx.stroke();
    ctx.strokeStyle = chainCol;
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();
  }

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
      const chinX = hx + rx * 0.14;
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
type ChibiEyeMode =
  | "normal"
  | "sleepy"
  | "fierce"
  | "surprised"
  | "starry"
  | "happy"
  | "wink"
  | "chevron"
  | "heart"
  | "crying"
  | "angry"
  | "shocked"
  | "swirl"
  | "dizzy"
  | "smug";

function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  w: number,
  h: number,
  eyeColor: string,
  isFemale: boolean,
  mode: ChibiEyeMode,
  side: -1 | 1,
  isSideProfile = false
) {
  ctx.save();
  ctx.translate(ex, ey);

  if (mode === "happy" || mode === "wink") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 3, w * 0.78, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (mode === "chevron") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const dir = isSideProfile ? 1 : side;
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.65, -h * 0.52);
    ctx.lineTo(-dir * w * 0.45, 0);
    ctx.lineTo(dir * w * 0.65, h * 0.52);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (mode === "dizzy") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.3;
    ctx.lineCap = "round";
    const r = Math.min(w, h) * 0.62;
    ctx.beginPath();
    ctx.moveTo(-r, -r); ctx.lineTo(r, r);
    ctx.moveTo(r, -r); ctx.lineTo(-r, r);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (mode === "swirl") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    const maxR = Math.min(w, h) * 0.84;
    for (let t = 0; t <= Math.PI * 4.2; t += 0.22) {
      const r = (t / (Math.PI * 4.2)) * maxR;
      const px = Math.cos(t * side) * r;
      const py = Math.sin(t) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const eyeH =
    mode === "sleepy" || mode === "smug" ? h * 0.68 :
    mode === "fierce" || mode === "angry" ? h * 0.82 :
    mode === "surprised" || mode === "shocked" ? h * 1.08 :
    h;
  const eyeW = isSideProfile ? w * 0.72 : w;

  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.save();
  ctx.clip();

  if (mode === "shocked") {
    ctx.fillStyle = "#1b1210";
    ctx.beginPath();
    ctx.arc(isSideProfile ? eyeW * 0.2 : 0, 0, Math.max(2.3, eyeW * 0.25), 0, Math.PI * 2);
    ctx.fill();
  } else if (mode === "starry") {
    const irisR = Math.min(eyeW, eyeH) * 0.86;
    ctx.fillStyle = shade(eyeColor, -0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0.6, irisR * 0.94, irisR * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const sr = irisR * 0.74;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? sr : sr * 0.34;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mode === "heart") {
    const irisR = Math.min(eyeW, eyeH) * 0.88;
    ctx.fillStyle = "#2b1614";
    ctx.beginPath();
    ctx.ellipse(0, 0.5, irisR * 0.94, irisR * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    const hr = irisR * 0.58;
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(0, hr * 0.75);
    ctx.bezierCurveTo(-hr * 1.25, hr * 0.05, -hr * 1.1, -hr * 0.95, 0, -hr * 0.35);
    ctx.bezierCurveTo(hr * 1.1, -hr * 0.95, hr * 1.25, hr * 0.05, 0, hr * 0.75);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-hr * 0.42, -hr * 0.32, Math.max(1.8, hr * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else {
    const irisR = mode === "surprised" ? Math.min(eyeW, eyeH) * 0.60 : Math.min(eyeW, eyeH) * 0.86;
    const irisX = isSideProfile ? eyeW * 0.24 : mode === "smug" ? eyeW * 0.22 : 0;
    const irisY = 0.8;

    const ig = ctx.createLinearGradient(0, irisY - irisR, 0, irisY + irisR);
    ig.addColorStop(0, shade(eyeColor, -0.35));
    ig.addColorStop(0.5, eyeColor);
    ig.addColorStop(1, shade(eyeColor, 0.32));

    ctx.beginPath();
    ctx.ellipse(irisX, irisY, irisR * (isSideProfile ? 0.82 : 0.94), irisR * 1.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(irisX, irisY - 0.4, irisR * 0.48, irisR * 0.56, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1b1210";
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(irisX - irisR * 0.32, irisY - irisR * 0.36, Math.max(2.3, irisR * 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + irisR * 0.28, irisY + irisR * 0.32, Math.max(1.3, irisR * 0.17), 0, Math.PI * 2);
    ctx.fill();

    if (mode === "crying") {
      ctx.fillStyle = "rgba(125, 211, 252, 0.72)";
      ctx.beginPath();
      ctx.ellipse(0, eyeH * 0.72, eyeW * 0.85, eyeH * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (mode === "sleepy" || mode === "smug") {
    ctx.fillStyle = "rgba(56, 32, 22, 0.16)";
    ctx.fillRect(-eyeW - 2, -eyeH - 2, eyeW * 2 + 4, eyeH * 0.72);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-eyeW - 1, -eyeH * 0.28);
    ctx.lineTo(eyeW + 1, -eyeH * 0.28);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = isFemale ? 3.5 : 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW, eyeH, 0, Math.PI * 1.04, Math.PI * 1.96);
  ctx.stroke();

  if (isFemale && !isSideProfile) {
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(side * eyeW * 0.92, -eyeH * 0.24);
    ctx.lineTo(side * (eyeW + 3.2), -eyeH * 0.56);
    ctx.stroke();
  }

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba(INK, 0.65);
  ctx.beginPath();
  ctx.ellipse(0, 0, eyeW * 0.92, eyeH, 0, Math.PI * 0.14, Math.PI * 0.86);
  ctx.stroke();

  if (mode === "crying") {
    const tx = side * eyeW * 0.72;
    const ty = eyeH * 0.75;
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 2);
    ctx.quadraticCurveTo(tx + side * 5.5, ty + 6, tx + side * 2, ty + 11);
    ctx.quadraticCurveTo(tx - side * 3.5, ty + 9, tx, ty - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** Draw all 18 Expressive Chibi Faces (+ legacy IDs) and Facial Hair! */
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

  const expr =
    f === "cool" ? "smirk" :
    f === "expressive" || f === "energetic" ? "happy" :
    f === "dreamy" || f === "chill" ? "sleepy" :
    f === "classic" ? "friendly" :
    f === "mysterious" ? "fierce" :
    f;

  const is3Q = view === "threeQuarter";
  const shift = is3Q ? rx * 0.28 : 0;
  const eyeY = hy + ry * 0.22;
  const eyeW = isFemale ? 10.6 : 10.0;
  const eyeH = isFemale ? 12.6 : 11.8;
  const eyeSpacing = rx * (is3Q ? 0.33 : 0.42);

  const eyeMode: ChibiEyeMode =
    expr === "sleepy" ? "sleepy" :
    expr === "smirk" ? "smug" :
    expr === "fierce" ? "fierce" :
    expr === "angry" ? "angry" :
    expr === "surprised" ? "surprised" :
    expr === "shocked" ? "shocked" :
    expr === "starry" ? "starry" :
    expr === "heart-eyes" ? "heart" :
    expr === "crying" ? "crying" :
    expr === "confused" ? "swirl" :
    expr === "dizzy" ? "dizzy" :
    expr === "tongue-out" ? "chevron" :
    expr === "happy" ? "happy" :
    "normal";

  if (isSide) {
    const ex = hx + rx * 0.62;
    drawAnimeEye(ctx, ex, eyeY, eyeW, eyeH, eyeColor, isFemale, expr === "wink" ? "wink" : eyeMode, 1, true);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ex - 7, eyeY - eyeH - 5);
    ctx.quadraticCurveTo(ex, eyeY - eyeH - (expr === "fierce" || expr === "angry" ? 2 : 8), ex + 8, eyeY - eyeH - (expr === "pout" || expr === "fierce" || expr === "angry" ? 1 : 5));
    ctx.stroke();

    const mx = hx + rx * 0.84;
    const my = hy + ry * 0.62;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (expr === "pout" || expr === "angry" || expr === "crying") {
      ctx.moveTo(mx - 4, my + 2);
      ctx.quadraticCurveTo(mx, my - 2, mx + 4, my + 2);
    } else if (expr === "surprised" || expr === "shocked") {
      ctx.arc(mx, my, 3.4, 0, Math.PI * 2);
    } else {
      ctx.moveTo(mx - 5, my - 1);
      ctx.quadraticCurveTo(mx, my + 3.5, mx + 4, my - 1);
    }
    ctx.stroke();
    return;
  }

  if (expr === "shocked") {
    ctx.save();
    ctx.strokeStyle = "rgba(96, 165, 250, 0.72)";
    ctx.lineWidth = 2.0;
    for (const ox of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(hx + shift + ox, eyeY - 6);
      ctx.lineTo(hx + shift + ox - 1.5, eyeY + 8);
      ctx.stroke();
    }
    ctx.restore();
  } else if (expr === "angry") {
    ctx.save();
    ctx.strokeStyle = "rgba(239, 68, 68, 0.72)";
    ctx.lineWidth = 2.0;
    for (const ox of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(hx + shift + ox, eyeY + 2);
      ctx.lineTo(hx + shift + ox - 2, eyeY + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAnimeEye(ctx, hx - eyeSpacing + shift, eyeY, eyeW, eyeH, eyeColor, isFemale, eyeMode, -1);
  drawAnimeEye(ctx, hx + eyeSpacing + shift, eyeY, is3Q ? eyeW * 0.82 : eyeW, eyeH, eyeColor, isFemale, expr === "wink" ? "wink" : eyeMode, 1);

  ctx.strokeStyle = INK;
  ctx.lineWidth = isFemale ? 2.3 : 2.7;
  ctx.lineCap = "round";
  for (const side of [-1, 1] as const) {
    const bx = hx + side * eyeSpacing + shift;
    const by = eyeY - eyeH - 5.5;
    ctx.beginPath();
    if (expr === "angry" || expr === "fierce" || expr === "pout") {
      const dip = expr === "angry" ? 5.5 : 2.5;
      ctx.moveTo(bx - side * 8.5, by + dip);
      ctx.quadraticCurveTo(bx, by - 1, bx + side * 8.5, by - 3.5);
    } else if (expr === "crying" || expr === "confused") {
      ctx.moveTo(bx - side * 8, by - 3.5);
      ctx.quadraticCurveTo(bx, by - 1, bx + side * 8, by + 3.5);
    } else if (expr === "surprised" || expr === "shocked") {
      ctx.moveTo(bx - 7, by - 2);
      ctx.quadraticCurveTo(bx, by - 8, bx + 7, by - 2);
    } else if (expr === "sleepy" || expr === "smirk") {
      ctx.moveTo(bx - 7, by + (expr === "smirk" && side === 1 ? -2 : 0));
      ctx.lineTo(bx + 7, by + 1);
    } else {
      ctx.moveTo(bx - 7.5, by);
      ctx.quadraticCurveTo(bx, by - 3.5, bx + 7.5, by);
    }
    ctx.stroke();
  }

  ctx.fillStyle = rgba(shade(avatar.skinTone, -0.35), 0.72);
  ctx.beginPath();
  ctx.arc(hx + shift * 1.15, hy + ry * 0.45, 1.5, 0, Math.PI * 2);
  ctx.fill();

  const mx = hx + shift * 1.05;
  const my = hy + ry * 0.64;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (expr === "pout" || expr === "angry") {
    ctx.beginPath();
    ctx.moveTo(mx - 6.5, my + 2.5);
    ctx.quadraticCurveTo(mx, my - 3.5, mx + 6.5, my + 2.5);
    ctx.stroke();
  } else if (expr === "smirk") {
    ctx.beginPath();
    ctx.moveTo(mx - 7, my + 1.5);
    ctx.quadraticCurveTo(mx + 1, my + 3.5, mx + 8, my - 2.5);
    ctx.stroke();
  } else if (expr === "cat-smile") {
    ctx.beginPath();
    ctx.moveTo(mx - 8.5, my - 1);
    ctx.quadraticCurveTo(mx - 4.2, my + 5, mx, my);
    ctx.quadraticCurveTo(mx + 4.2, my + 5, mx + 8.5, my - 1);
    ctx.stroke();
  } else if (expr === "tongue-out" || expr === "dizzy") {
    ctx.beginPath();
    ctx.moveTo(mx - 8.5, my - 1.5);
    ctx.quadraticCurveTo(mx, my + 3.5, mx + 8.5, my - 1.5);
    ctx.stroke();

    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(mx - 4.5, my + 1);
    ctx.quadraticCurveTo(mx, my + 12.5, mx + 5.5, my + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expr === "sleepy") {
    ctx.beginPath();
    ctx.moveTo(mx - 4.5, my + 1);
    ctx.quadraticCurveTo(mx, my + 2.5, mx + 4.5, my + 1);
    ctx.stroke();
  } else if (expr === "surprised" || expr === "shocked") {
    ctx.beginPath();
    ctx.ellipse(mx, my + 1.5, expr === "shocked" ? 5.6 : 4.5, expr === "shocked" ? 6.8 : 5.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#e06d70";
    ctx.fill();
    ctx.stroke();
  } else if (expr === "crying") {
    ctx.beginPath();
    ctx.moveTo(mx - 6.5, my + 3);
    ctx.quadraticCurveTo(mx - 2.5, my - 2, mx, my + 1.5);
    ctx.quadraticCurveTo(mx + 2.5, my - 2, mx + 6.5, my + 3);
    ctx.stroke();
  } else if (expr === "confused") {
    ctx.beginPath();
    ctx.moveTo(mx - 7, my + 1);
    ctx.quadraticCurveTo(mx - 3.5, my - 3, mx, my + 1);
    ctx.quadraticCurveTo(mx + 3.5, my + 5, mx + 7, my + 1);
    ctx.stroke();
  } else if (expr === "happy" || expr === "cheerful" || expr === "starry") {
    ctx.beginPath();
    ctx.moveTo(mx - 8.5, my - 2);
    ctx.quadraticCurveTo(mx, my + 10.5, mx + 8.5, my - 2);
    ctx.closePath();
    ctx.fillStyle = "#ef6c75";
    ctx.fill();
    ctx.stroke();
  } else if (expr === "fierce") {
    ctx.beginPath();
    ctx.moveTo(mx - 6.5, my + 1);
    ctx.lineTo(mx + 6.5, my - 1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mx - 7, my - 1);
    ctx.quadraticCurveTo(mx, my + 6.5, mx + 7, my - 1);
    ctx.stroke();
    if (isFemale || expr === "heart-eyes") {
      ctx.fillStyle = "#ef6c75";
      ctx.fill();
    }
  }

  const fh = avatar.facialHair;
  if (fh && fh !== "none") {
    const hairCol = shade(avatar.hairColor, -0.05);
    ctx.save();
    ctx.fillStyle = hairCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    if (fh === "stubble") {
      ctx.fillStyle = rgba(hairCol, 0.25);
      ctx.beginPath();
      ctx.ellipse(hx + shift * 0.8, hy + ry * 0.72, rx * 0.56, ry * 0.26, 0, 0, Math.PI);
      ctx.fill();
    } else if (fh === "mustache" || fh === "van-dyke") {
      ctx.beginPath();
      ctx.moveTo(mx, my - 5.5);
      ctx.quadraticCurveTo(mx - 8, my - 7.5, mx - 12, my - 1.5);
      ctx.quadraticCurveTo(mx - 5, my - 2.5, mx, my - 3.5);
      ctx.quadraticCurveTo(mx + 5, my - 2.5, mx + 12, my - 1.5);
      ctx.quadraticCurveTo(mx + 8, my - 7.5, mx, my - 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (fh === "van-dyke") {
        ctx.beginPath();
        ctx.moveTo(mx - 6, my + 5);
        ctx.lineTo(mx + 6, my + 5);
        ctx.quadraticCurveTo(mx, my + 16, mx - 6, my + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (fh === "goatee") {
      ctx.beginPath();
      ctx.roundRect(mx - 7.5, my + 4, 15, 11, 5);
      ctx.fill();
      ctx.stroke();
    } else if (fh === "full-beard") {
      ctx.beginPath();
      ctx.moveTo(hx - rx * 0.76 + shift * 0.4, hy + ry * 0.35);
      ctx.quadraticCurveTo(hx + shift * 0.6, hy + ry * 1.18, hx + rx * 0.76 + shift * 0.4, hy + ry * 0.35);
      ctx.quadraticCurveTo(hx + shift * 0.6, hy + ry * 0.68, hx - rx * 0.76 + shift * 0.4, hy + ry * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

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

  const hx = 0;
  const hy = (pose.action === "sit" ? -115 : -121) + bobY * 0.18;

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

  // LAYER 3: Upper body (stubby arms, compact torso, open-shirt layering, neck, jewelry)
  drawUpperBody(ctx, avatar, view, pose, wScale);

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
