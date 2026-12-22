import { AvatarConfig, CharacterAction, Direction8, resolveAvatarOutfit } from "@studiofeed/shared";

/** Warm dark-brown hand-drawn ink outline matching the Route 2 illustrated style. */
export const INK = "#2d1f1a";
export const INK_SOFT = "rgba(45, 31, 26, 0.55)";

export type TurnaroundView = "front" | "threeQuarter" | "side" | "backThreeQuarter" | "back";

export interface ViewSpec {
  view: TurnaroundView;
  mirror: boolean;
}

export interface AuraPoseState {
  action: CharacterAction;
  moving: boolean;
  /** Discretized walk/dance/wave/hop frame index so sprite caching stays fast. */
  frame: number;
  isAtStudioPc: boolean;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = (hex || "#888888").replace("#", "").trim();
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
  const n = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) return [140, 140, 140];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}

/** Shift color brightness (-1..1). Negative shifts slightly cooler/warmer for painterly cel shadows. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (amount >= 0) {
    return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
  }
  const f = 1 + amount;
  // Slightly warmer/richer shadow tint (less muddy grey)
  return rgbToHex(r * f * 0.98, g * f * 0.94, b * f * 0.99);
}

export function mix(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Map a screen-relative Direction8 (where S = facing camera, N = facing away, E = right, W = left) to ViewSpec. */
export function direction8ToViewSpec(d: Direction8): ViewSpec {
  switch (d) {
    case "S":  return { view: "front", mirror: false };
    case "SE": return { view: "threeQuarter", mirror: false };
    case "SW": return { view: "threeQuarter", mirror: true };
    case "E":  return { view: "side", mirror: false };
    case "W":  return { view: "side", mirror: true };
    case "NE": return { view: "backThreeQuarter", mirror: false };
    case "NW": return { view: "backThreeQuarter", mirror: true };
    case "N":  return { view: "back", mirror: false };
    default:   return { view: "front", mirror: false };
  }
}

/**
 * Convert a continuous relative yaw (radians, where 0 = facing viewer, +PI/2 = facing right,
 * -PI/2 = facing left, PI/-PI = facing away) into one of the 8 crisp turnaround Direction8 angles.
 */
export function relativeYawToDirection8(yaw: number): Direction8 {
  let a = yaw % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  // Quantize to 8 octants (each 45 deg = PI/4)
  const oct = Math.round(a / (Math.PI / 4));
  switch (oct) {
    case 0:  return "S";
    case 1:  return "SE";
    case 2:  return "E";
    case 3:  return "NE";
    case 4:
    case -4: return "N";
    case -3: return "NW";
    case -2: return "W";
    case -1: return "SW";
    default: return "S";
  }
}

/** Compute a stable cache key for an AvatarConfig + isAtStudioPc. */
export function illustratedAvatarKey(a: AvatarConfig, isAtStudioPc = false): string {
  const o = resolveAvatarOutfit(a);
  return [
    a.gender,
    a.skinTone,
    a.bodySize,
    a.faceStyle,
    a.hairStyle,
    a.hairColor,
    a.facialHair ?? "none",
    a.jewelry ?? "none",
    a.glasses ?? "none",
    a.hat ?? "none",
    a.headShape ?? "oval",
    a.eyeColor ?? "#4a2a18",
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
