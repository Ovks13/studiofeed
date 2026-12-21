/**
 * 2D fallback (canvas isometric Aura) drawings for the new sculpted men's / women's hairstyles
 * and the shared half-shaven, mohawk, buzz and bald styles. Outline-free soft-shaded look
 * matching the existing 2D hair. Coordinates are authored in HR (=19) units around the head centre.
 */
export interface Hair2DCtx {
  hx: number;
  hy: number;
  R: number;
  color: string;
  back: boolean;
  profile: boolean;
  fx: number;
  sway: number;
}

export interface Hair2DHelpers {
  shade: (hex: string, amt: number) => string;
  skin: string;
}

export const NEW_2D_HAIR_STYLES = new Set<string>([
  "side-swept", "wavy-curtains", "messy-fringe", "textured-crop", "layered-mop", "medium-flow",
  "slick-undercut", "french-crop", "braids", "dreads",
  "space-buns", "twin-pigtails", "top-bun", "twin-braids", "big-curls", "blunt-bob", "high-ponytail",
  "wavy-layers", "choppy-pixie",
  "half-shaven", "mohawk", "buzz", "bald"
]);

type Pt = [number, number];

export function drawNewHair2D(ctx: CanvasRenderingContext2D, h: Hair2DCtx, style: string, layer: "back" | "top", hp: Hair2DHelpers) {
  if (style === "bald") return;
  const k = h.R / 19;
  const col = h.color;
  const dark = hp.shade(col, -0.26);
  const light = hp.shade(col, 0.22);
  const buzz = mix(hp.skin, col, 0.55);
  const sw = h.sway * k;
  // Horizontal shift so the style turns with the head
  const turn = h.back ? h.fx * 1.2 : h.profile ? -h.fx * 1.0 : h.fx * 3.0;
  const cx = h.hx + turn * k;
  const cy = h.hy;
  const X = (x: number) => cx + x * k;
  const Y = (y: number) => cy + y * k;

  const smooth = (pts: Pt[]) => {
    const n = pts.length;
    const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    const m0 = mid(pts[n - 1], pts[0]);
    ctx.moveTo(X(m0[0]), Y(m0[1]));
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const m = mid(p, pts[(i + 1) % n]);
      ctx.quadraticCurveTo(X(p[0]), Y(p[1]), X(m[0]), Y(m[1]));
    }
    ctx.closePath();
  };
  const poly = (pts: Pt[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(X(p[0]), Y(p[1])) : ctx.lineTo(X(p[0]), Y(p[1]))));
    ctx.closePath();
  };
  const fill = (path: () => void, color: string, shadeSide = true) => {
    path();
    ctx.fillStyle = color;
    ctx.fill();
    if (shadeSide) {
      ctx.save();
      path();
      ctx.clip();
      const g = ctx.createLinearGradient(X(-20), Y(-24), X(20), Y(10));
      g.addColorStop(0, "rgba(255,255,255,0.14)");
      g.addColorStop(0.5, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(8,10,18,0.22)");
      ctx.fillStyle = g;
      ctx.fillRect(X(-50), Y(-60), 100 * k, 120 * k);
      ctx.restore();
    }
  };
  const ell = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(X(x), Y(y), rx * k, ry * k, rot, 0, Math.PI * 2);
  };
  /** Sculpted tapered lock from root (x0,y0) to tip (x1,y1). */
  const lock = (x0: number, y0: number, x1: number, y1: number, w: number, color: string) => {
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy) || 1;
    const nx = (-dy / L) * w, ny = (dx / L) * w;
    ctx.beginPath();
    ctx.moveTo(X(x0 + nx), Y(y0 + ny));
    ctx.quadraticCurveTo(X((x0 + x1) / 2 + nx * 0.8), Y((y0 + y1) / 2 + ny * 0.8), X(x1), Y(y1));
    ctx.quadraticCurveTo(X((x0 + x1) / 2 - nx * 0.8), Y((y0 + y1) / 2 - ny * 0.8), X(x0 - nx), Y(y0 - ny));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const strands = (pts: [number, number, number, number][], color: string, alpha = 0.35, lw = 1.1) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw * k;
    ctx.lineCap = "round";
    for (const [x0, y0, x1, y1] of pts) {
      ctx.beginPath();
      ctx.moveTo(X(x0), Y(y0));
      ctx.quadraticCurveTo(X((x0 + x1) / 2 + 1.2), Y((y0 + y1) / 2), X(x1), Y(y1));
      ctx.stroke();
    }
    ctx.restore();
  };
  /** Segmented braid drawn as alternating beads along a vertical-ish line. */
  const braid = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = x0 + (x1 - x0) * t + sw * t * 0.3;
      const y = y0 + (y1 - y0) * t;
      const w = w0 + (w1 - w0) * t;
      fill(() => ell(x + (i % 2 ? 0.8 : -0.8), y, w, w * 0.68, i % 2 ? 0.5 : -0.5), i % 3 === 1 ? light : i % 3 === 2 ? dark : col, false);
    }
    fill(() => ell(x1 + sw * 0.3, y1 + w1 * 1.1, w1 * 0.9, w1 * 0.5), "#334155", false);
  };

  // Base scalp silhouettes (full back-of-head coverage)
  const shortCap: Pt[] = [[-19.5, 4], [-20.3, -6], [-17, -16.5], [-9, -21.8], [0, -23.2], [9, -21.8], [17, -16.5], [20.3, -6], [19.5, 4],
    [16, 12], [9, 14.5], [0, 15], [-9, 14.5], [-16, 12]];
  const fullBack: Pt[] = [[-19.8, 5], [-20.6, -6], [-17, -16.8], [-9, -22], [0, -23.4], [9, -22], [17, -16.8], [20.6, -6], [19.8, 5],
    [16, 17], [9, 20.6], [0, 21.4], [-9, 20.6], [-16, 17]];
  const frontCap = (bangs: Pt[]): Pt[] => [[-19.6, 8], [-20.4, -5], [-17, -16], [-9, -21.6], [0, -23.2], [9, -21.6], [17, -16], [20.4, -5], [19.6, 8],
    [17.5, 12], [15.5, 4], ...bangs, [-15.5, 4], [-17.5, 12]];

  const shaved = style === "buzz" || style === "mohawk" || style === "half-shaven";

  if (layer === "back") {
    // Behind-the-body layers visible from front/side views
    if (h.back) return;
    switch (style) {
      case "dreads": {
        for (let i = 0; i < 7; i++) {
          const x = -18 + i * 6;
          fill(() => ell(x + sw * 0.2, 8 + (i % 2) * 3, 3.4, 17 + (i % 3) * 2), i % 2 ? dark : hp.shade(col, -0.14), false);
        }
        fill(() => ell(0, -4, 26, 22), hp.shade(col, -0.14));
        break;
      }
      case "braids": {
        for (const x of [-15, -7.5, 0, 7.5, 15]) braid(x, 4, x * 1.1, 20, 3.2, 2.2, 5);
        break;
      }
      case "big-curls": {
        fill(() => ell(0, 0, 28, 27), hp.shade(col, -0.14));
        for (let i = 0; i < 9; i++) fill(() => ell(-26 + i * 6.5, 14 + (i % 2) * 5, 6, 6.5), hp.shade(col, -0.18), false);
        break;
      }
      case "twin-braids": {
        for (const s of [-1, 1]) braid(s * 19, 2, s * 20, 30, 3.8, 2.6, 7);
        break;
      }
      case "twin-pigtails": {
        for (const s of [-1, 1]) {
          fill(() => ell(s * 23, 2, 6.5, 19, s * 0.12), hp.shade(col, -0.12));
        }
        break;
      }
      case "high-ponytail": {
        const side = h.profile ? -h.fx : 1;
        fill(() => {
          ctx.beginPath();
          ctx.moveTo(X(side * 4), Y(-20));
          ctx.bezierCurveTo(X(side * 26), Y(-24), X(side * 28) + sw, Y(0), X(side * 18) + sw, Y(22));
          ctx.quadraticCurveTo(X(side * 12) + sw, Y(8), X(side * 6), Y(-4));
          ctx.closePath();
        }, hp.shade(col, -0.12));
        break;
      }
      case "medium-flow":
      case "wavy-layers": {
        const len = style === "medium-flow" ? 26 : 30;
        fill(() => smooth([[-21, -10], [-23, 4], [-23 + sw * 0.4, len - 8], [-16 + sw, len], [-8 + sw, len - 3], [0 + sw, len + 1], [8 + sw, len - 3], [16 + sw, len], [23 + sw * 0.4, len - 8], [23, 4], [21, -10], [0, -22]]), hp.shade(col, -0.14));
        break;
      }
      case "blunt-bob": {
        fill(() => smooth([[-20, -12], [-22.5, 0], [-22, 14], [-16, 19], [0, 20], [16, 19], [22, 14], [22.5, 0], [20, -12], [0, -22]]), hp.shade(col, -0.14));
        break;
      }
      case "layered-mop": {
        fill(() => smooth([[-21, -10], [-22.5, 2], [-21, 16], [-12, 19], [0, 19.5], [12, 19], [21, 16], [22.5, 2], [21, -10], [0, -23]]), hp.shade(col, -0.14));
        break;
      }
      default:
        break;
    }
    return;
  }

  // ---------- top layer ----------
  if (h.back) {
    // Back-of-head view: full coverage for every style
    if (style === "buzz") {
      fill(() => smooth(fullBack), buzz);
      return;
    }
    if (style === "mohawk") {
      fill(() => smooth(fullBack), buzz);
      fill(() => poly([[-3.6, -25], [-4.2, -8], [-3.8, 10], [-2.5, 21], [2.5, 21], [3.8, 10], [4.2, -8], [3.6, -25], [0, -29]]), col);
      return;
    }
    if (style === "half-shaven") {
      fill(() => smooth(fullBack), buzz);
      fill(() => smooth([[1, -23.4], [9, -22], [17, -16.8], [20.6, -6], [19.8, 5], [16, 17], [9, 20.6], [0.5, 21.4], [0.5, -23.4]]), col);
      for (let i = 0; i < 4; i++) lock(6 + i * 3.5, -16 + i, 5 + i * 4, 12, 1.8, i % 2 ? light : dark);
      return;
    }
    const longish = ["medium-flow", "wavy-layers", "big-curls", "dreads"].includes(style);
    fill(() => smooth(longish ? [[-21, 5], [-22, -6], [-18, -17], [-9, -23], [0, -24.5], [9, -23], [18, -17], [22, -6], [21, 5],
      [22 + sw * 0.4, 20], [16 + sw, 30], [8 + sw, 32], [0 + sw, 33], [-8 + sw, 32], [-16 + sw, 30], [-22 + sw * 0.4, 20]] : fullBack), col);
    if (style === "braids") {
      for (let i = 0; i < 7; i++) {
        const x = -15 + i * 5;
        for (let j = 0; j < 6; j++) fill(() => ell(x + (j % 2 ? 0.6 : -0.6), -18 + j * 6, 2.3, 1.8, j % 2 ? 0.5 : -0.5), j % 2 ? light : dark, false);
      }
      for (const x of [-15, -7.5, 0, 7.5, 15]) braid(x, 14, x * 1.05, 30, 3.2, 2.2, 5);
    } else if (style === "dreads") {
      for (let i = 0; i < 7; i++) {
        const x = -18 + i * 6;
        fill(() => ell(x + sw * 0.2, 10 + (i % 2) * 3, 3.3, 20 + (i % 3) * 2), i % 3 === 0 ? light : i % 3 === 1 ? col : dark, false);
      }
    } else if (style === "big-curls") {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        fill(() => ell(Math.cos(a) * 20, Math.sin(a) * 19 - 2, 6.2, 6), i % 2 ? light : col, false);
      }
      for (let i = 0; i < 7; i++) fill(() => ell(-21 + i * 7, 22 + (i % 2) * 4, 6, 6.5), i % 2 ? col : dark, false);
    } else if (style === "twin-braids") {
      strands([[0, -22, 0, 4]], dark, 0.5, 1.2);
      for (const s of [-1, 1]) braid(s * 17, 6, s * 18, 32, 3.8, 2.6, 7);
    } else if (style === "twin-pigtails") {
      for (const s of [-1, 1]) {
        fill(() => ell(s * 22, 4, 6.5, 18, s * 0.1), col);
        fill(() => ell(s * 17.5, -12, 3.2, 1.8), "#334155", false);
      }
    } else if (style === "space-buns") {
      for (const s of [-1, 1]) fill(() => ell(s * 12, -19, 7.5, 7), col);
    } else if (style === "top-bun") {
      fill(() => ell(0, -22, 8, 7), col);
      fill(() => ell(0, -25, 4.5, 3), light, false);
    } else if (style === "high-ponytail") {
      fill(() => ell(1, -16, 4, 2.4), "#334155", false);
      fill(() => {
        ctx.beginPath();
        ctx.moveTo(X(-3), Y(-16));
        ctx.bezierCurveTo(X(12), Y(-12), X(12) + sw, Y(10), X(6) + sw, Y(28));
        ctx.quadraticCurveTo(X(1) + sw, Y(14), X(-4), Y(-6));
        ctx.closePath();
      }, col);
    } else if (style === "blunt-bob") {
      fill(() => smooth([[-20.5, 4], [-21.5, 15], [-15, 21], [0, 22], [15, 21], [21.5, 15], [20.5, 4]]), col);
    } else {
      const lines: [number, number, number, number][] = [];
      for (const sx of [-12, -6, 0, 6, 12]) lines.push([sx * 0.8, -17, sx, 14]);
      strands(lines, dark, 0.34);
    }
    return;
  }

  // Front / three-quarter / profile views
  const bangsFor = (): Pt[] => {
    switch (style) {
      case "side-swept": return [[14, -2], [8, -5], [0, -6.5], [-8, -6], [-14, -3]];
      case "wavy-curtains": return [[14, 4], [10, -3], [5, -8], [0, -10], [-5, -8], [-10, -3], [-14, 4]];
      case "messy-fringe": return [[14, 0], [10, -6], [6, -2], [2, -7], [-3, -3], [-8, -7], [-14, -1]];
      case "textured-crop": return [[15, -3], [11, -6.5], [7, -4.5], [3, -7], [-1, -4.5], [-5, -7], [-9, -5], [-14, -3.5]];
      case "layered-mop": return [[15, 2], [10, -3], [4, -6], [-3, -5], [-9, -2], [-14, 3]];
      case "medium-flow": return [[14, 3], [9, -4], [4, -8], [0, -10.5], [-4, -8], [-9, -4], [-14, 3]];
      case "french-crop": return [[15, -4], [10, -5.5], [5, -4.5], [0, -5.8], [-5, -4.5], [-10, -5.6], [-15, -4]];
      case "space-buns": case "top-bun": case "blunt-bob": return [[14, -4], [8, -5], [0, -5.2], [-8, -5], [-14, -4]];
      case "twin-pigtails": case "high-ponytail": case "wavy-layers": case "choppy-pixie": return [[14, -1], [8, -6], [1, -7.5], [-6, -5], [-14, -1]];
      case "twin-braids": return [[14, 3], [8, -5], [0, -9], [-8, -5], [-14, 3]];
      default: return [[14, -3], [0, -6], [-14, -3]];
    }
  };

  if (shaved) {
    fill(() => smooth(fullBack.map(([x, y]) => [x * 1.0, y]) as Pt[]), buzz);
  }

  switch (style) {
    case "buzz":
      return;
    case "mohawk": {
      const pts: Pt[] = [];
      const n = 7;
      for (let i = 0; i < n; i++) {
        const x = -15 + i * 5;
        pts.push([x, -22 - (i % 2 ? 0 : 2) - (i === 3 ? 3 : 0)]);
        pts.push([x + 2.5, -20]);
      }
      fill(() => poly([[-17, -14], ...pts, [17, -14], [4, -19], [-4, -19]]), col);
      fill(() => poly([[-3.5, -20], [-3, -34], [0, -37], [3, -34], [3.5, -20]]), light, false);
      return;
    }
    case "half-shaven": {
      // Viewer's left side shaved, right side swept over
      fill(() => smooth([[0, -23.6], [9, -23], [17.5, -17], [21, -7], [21, 6], [18, 15], [16, 4], [13, -3], [6, -6], [-2, -7], [-1, -16]]), col);
      for (let i = 0; i < 5; i++) lock(16 - i * 2, -14 + i * 1.5, -4 + i * 1.5, -5 + i * 0.8, 2.2, i % 2 ? light : col);
      strands([[0.2, -22, -0.5, 12]], dark, 0.5, 1.1);
      return;
    }
    case "braids": {
      fill(() => smooth(frontCap([[14, -6], [0, -8.5], [-14, -6]])), col);
      for (let i = -3; i <= 3; i++) {
        for (let j = 0; j < 3; j++) fill(() => ell(i * 4.6 + (j % 2 ? 0.6 : -0.6), -19 + j * 4.2 + Math.abs(i) * 0.9, 2.2, 1.6, j % 2 ? 0.5 : -0.5), j % 2 ? light : dark, false);
      }
      return;
    }
    case "dreads": {
      fill(() => smooth([[-22, 6], [-24, -6], [-21, -17], [-12, -24], [0, -27], [12, -24], [21, -17], [24, -6], [22, 6], [18, -2], [10, -7], [0, -8], [-10, -7], [-18, -2]]), col);
      for (let i = 0; i < 7; i++) {
        const x = -15 + i * 5;
        lock(x, -24 + Math.abs(i - 3) * 1.2, x * 1.25, -12 + Math.abs(i - 3), 2.6, i % 2 ? light : dark);
      }
      for (const s of [-1, 1]) {
        for (let j = 0; j < 2; j++) fill(() => ell(s * (21 + j * 1.5), 8 + j * 2, 3.2, 15, s * 0.05), j ? dark : col, false);
      }
      return;
    }
    case "space-buns": {
      fill(() => smooth(frontCap(bangsFor())), col);
      for (const s of [-1, 1]) {
        fill(() => ell(s * 12.5, -22, 7.6, 7.2), col);
        fill(() => ell(s * 12.5 - 1.5, -24, 3.4, 2.2, -0.4), light, false);
      }
      for (const s of [-1, 1]) lock(s * 17, -2, s * 17.5, 14, 1.4, dark);
      return;
    }
    case "top-bun": {
      fill(() => smooth(frontCap(bangsFor())), col);
      fill(() => ell(0, -25, 8, 6.8), col);
      fill(() => ell(-1.5, -27, 3.6, 2.2, -0.3), light, false);
      for (const s of [-1, 1]) lock(s * 17, -2, s * 16, 12, 1.8, col);
      return;
    }
    case "twin-pigtails": {
      fill(() => smooth(frontCap(bangsFor())), col);
      for (const s of [-1, 1]) {
        fill(() => ell(s * 17, -13, 3.2, 1.8, s * 0.4), "#334155", false);
        fill(() => ell(s * 22.5, 2, 6.2, 17, s * 0.14), col);
        lock(s * 23, -4, s * 25, 14, 2.2, light);
      }
      return;
    }
    case "twin-braids": {
      fill(() => smooth(frontCap(bangsFor())), col);
      return; // braids drawn in the back layer beside the shoulders
    }
    case "big-curls": {
      fill(() => smooth([[-24, 4], [-28, -8], [-25, -19], [-15, -26], [0, -29], [15, -26], [25, -19], [28, -8], [24, 4], [18, -4], [9, -8], [0, -9], [-9, -8], [-18, -4]]), col);
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (1.05 + (0.9 * i) / 10);
        fill(() => ell(Math.cos(a) * 23, Math.sin(a) * 22 - 3, 6, 5.8), i % 2 ? light : col, false);
      }
      for (const s of [-1, 1]) for (let j = 0; j < 3; j++) fill(() => ell(s * (23 + (j % 2) * 2), 4 + j * 8, 6, 6.2), j === 1 ? dark : col, false);
      return;
    }
    case "blunt-bob": {
      fill(() => smooth([[-20, 16], [-22.5, 2], [-21, -10], [-15, -19], [-7, -22.5], [2, -23], [11, -20], [18, -15], [21, -6], [22.5, 4], [21, 16], [17, 18], [16.5, 4],
        ...bangsFor(), [-16.5, 4], [-17, 18]]), col);
      return;
    }
    case "high-ponytail": {
      fill(() => smooth(frontCap(bangsFor())), col);
      return;
    }
    case "medium-flow": {
      fill(() => smooth(frontCap(bangsFor())), col);
      for (const s of [-1, 1]) lock(s * 18, -4, s * 19, 20, 3, s < 0 ? dark : col);
      return;
    }
    case "wavy-layers": {
      fill(() => smooth(frontCap(bangsFor())), col);
      for (const s of [-1, 1]) {
        lock(s * 18, -4, s * 19.5, 20, 3.2, s < 0 ? dark : col);
        lock(s * 19.5, 18, s * 24, 24, 2.4, light);
      }
      return;
    }
    case "slick-undercut": {
      fill(() => smooth(fullBack), buzz);
      fill(() => smooth([[-15, -8], [-16, -17], [-12, -24], [-4, -28], [6, -28.5], [14, -25], [17, -18], [15, -10], [8, -9], [0, -8.5], [-8, -8.5]]), col);
      for (let i = -2; i <= 2; i++) lock(i * 5 - 4, -12, i * 5 + 3, -26 + Math.abs(i), 1.4, i % 2 ? light : dark);
      return;
    }
    default: {
      // Short sculpted cuts: side-swept, wavy-curtains, messy-fringe, textured-crop, layered-mop, french-crop, choppy-pixie
      const vol = style === "layered-mop" || style === "wavy-curtains" ? 1.06 : 1;
      fill(() => smooth(frontCap(bangsFor()).map(([x, y]) => [x * vol, y < -10 ? y * vol : y]) as Pt[]), col);
      if (style === "side-swept") {
        for (let i = 0; i < 5; i++) lock(-12 + i * 2, -17, 12 - i * 1.5, -5 - i * 0.8, 2.4, i % 2 ? light : col);
        strands([[-11, -19, -9, -6]], dark, 0.55, 1.2);
      } else if (style === "wavy-curtains") {
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lock(s * 2, -19, s * (8 + i * 5), -6 + i * 3, 2.6, i === 1 ? light : col);
      } else if (style === "messy-fringe") {
        for (let i = 0; i < 5; i++) lock(-12 + i * 6, -16, -14 + i * 6.5 + (i % 2) * 2, -2 - (i % 2) * 3, 2.3, i % 2 ? light : col);
        lock(2, -22, 6, -29, 2, light);
      } else if (style === "textured-crop") {
        for (let i = -3; i <= 3; i++) lock(i * 4.5, -15, i * 4.8, -5 - (Math.abs(i) % 2) * 1.5, 1.9, i % 2 ? light : col);
        lock(2, -22, 4, -28, 1.8, light);
      } else if (style === "layered-mop") {
        for (let i = 0; i < 5; i++) lock(-10 + i * 3, -18, 12 - i * 4, -3 - i, 2.6, i % 2 ? light : col);
      } else if (style === "french-crop") {
        for (let i = -2; i <= 2; i++) lock(i * 6, -22 + Math.abs(i), i * 5, -10, 2.6, i % 2 ? light : col);
        for (let i = -3; i <= 3; i++) lock(i * 4.2, -8, i * 4.2, -4.2 - (Math.abs(i) % 2), 1.6, dark);
      } else if (style === "choppy-pixie") {
        for (let i = 0; i < 6; i++) lock(-12 + i * 5, -20 - (i % 2) * 3, -16 + i * 6, -27 - (i % 3) * 2, 2, i % 2 ? light : col);
        for (let i = 0; i < 4; i++) lock(-10 + i * 5, -16, 2 + i * 4.5, -3 - (i % 2) * 2, 2.2, i % 2 ? light : col);
      }
      return;
    }
  }
}

function mix(a: string, b: string, t: number): string {
  const pa = parse(a), pb = parse(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
function parse(hex: string): number[] {
  let s = hex.replace("#", "");
  if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [120, 90, 70];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
