import * as THREE from "three";

export type PlantKind = "tree" | "palm" | "sakura" | "bush" | "pot" | "flowerpot";
type Part = "canopy" | "leaf" | "trunk" | "palmTrunk" | "pot" | "soil" | "flower" | "stem" | "blade" | "blossom" | "rim" | "coconut";

const PARTS: Part[] = ["canopy", "leaf", "trunk", "palmTrunk", "pot", "soil", "flower", "stem", "blade", "blossom", "rim", "coconut"];

export function markPlant<T extends THREE.Object3D>(obj: T, kind: PlantKind): T {
  obj.userData.plantKind = kind;
  return obj;
}

/** Tag the pot, rim and soil pieces created so far. */
export function markPlantBase(obj: THREE.Object3D): void {
  for (const child of obj.children) {
    if ((child as THREE.Mesh).isMesh && !child.userData.plantBase) child.userData.plantBase = true;
  }
}

/** Gather inline decorative pieces without changing their position or orientation. */
export function collectPlant(parent: THREE.Object3D, start: number, kind: PlantKind, baseCount = 0): THREE.Group {
  const pieces = parent.children.slice(start);
  const group = new THREE.Group();
  if (pieces.length) group.position.copy(pieces[0].position);
  pieces.forEach((piece, i) => {
    if (i < baseCount) piece.userData.plantBase = true;
    piece.position.sub(group.position);
    group.add(piece);
  });
  parent.add(group);
  return markPlant(group, kind);
}

const noRaycast = () => {};
let surfaceMat: PlantMaterial | null = null;
const outlineMat = new THREE.MeshBasicMaterial({
  color: "#2A1B12",
  side: THREE.BackSide,
  toneMapped: false,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 2
});
// Push hulls slightly away from the camera to hide dark slivers where overlapping plant parts meet.
outlineMat.onBeforeCompile = (shader) => {
  const nl = String.fromCharCode(10);
  shader.vertexShader = shader.vertexShader.replace(
    "#include <project_vertex>",
    [
      "#include <project_vertex>",
      "vec4 outlineViewPos = mvPosition;",
      "outlineViewPos.z -= 0.10;",
      "vec4 outlineClip = projectionMatrix * outlineViewPos;",
      "gl_Position.z = (outlineClip.z / outlineClip.w) * gl_Position.w;"
    ].join(nl)
  );
};
outlineMat.customProgramCacheKey = () => "studiofeed-detailed-plant-outline-v1";
outlineMat.userData = { isOutline: true, sharedPlantMaterial: true, skipCelStyle: true };

const vertexDecl = `
attribute vec3 aPlantCoord;
attribute vec3 aPlantInfo;
varying vec3 vPlantCoord;
varying vec3 vPlantInfo;
varying float vPlantUp;
`;
const fragmentDecl = `
varying vec3 vPlantCoord;
varying vec3 vPlantInfo;
varying float vPlantUp;

float pLineW(float d, float w, float aa) {
  aa = max(aa, 0.001);
  return 1.0 - smoothstep(w, w + aa, abs(d));
}

float pLine(float d, float w) {
  return pLineW(d, w, fwidth(d));
}

vec2 pProject(vec3 n, vec3 c) {
  vec3 t = normalize(cross(abs(c.y) > 0.95 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0), c));
  vec3 b = cross(c, t);
  return vec2(dot(n,t), dot(n,b));
}

vec3 plantColor(vec3 base) {
  vec3 p = vPlantCoord;
  int kind = int(vPlantInfo.x + 0.5);
  float variant = vPlantInfo.y;
  float line = 0.0;
  vec3 col = base;
  vec3 n = normalize(p + vec3(0.0001));

  if (kind == 0 || kind == 9) {
    // Layered, scalloped leaf clusters on the canopy.
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float y = i < 3 ? 0.68 : (i < 7 ? 0.16 : -0.30);
      float a = fi * 2.39996 + variant * 0.73;
      float rr = sqrt(1.0 - y*y);
      vec3 c = normalize(vec3(cos(a)*rr, y, sin(a)*rr));
      if (i == 9) c = normalize(vec3(0.08, 0.98, 0.12));
      float facing = dot(n,c);
      vec2 q = pProject(n,c);
      float mask = step(0.15, facing);
      if (kind == 9) {
        float ang = atan(q.y, q.x + 0.00001);
        float rad = length(q);
        float petal = 0.25 + 0.09 * cos(5.0 * ang + fi);
        float showFlower = step(mod(fi + variant, 3.0), 1.0);
        line = max(line, pLine(rad - petal, 0.012) * mask * showFlower);
        line = max(line, pLine(rad - 0.065, 0.012) * mask * showFlower);
      } else {
        // Three overlapping rounded lobes form one illustrated leaf cluster.
        float d1 = length((q - vec2(-0.27, -0.02)) / vec2(0.31, 0.30));
        float d2 = length((q - vec2( 0.02, -0.12)) / vec2(0.33, 0.33));
        float d3 = length((q - vec2( 0.31,  0.01)) / vec2(0.29, 0.28));
        float d = min(d1, min(d2,d3));
        float lower = 1.0 - smoothstep(0.02, 0.16, q.y);
        line = max(line, pLine(d - 1.0, 0.035) * lower * mask);
        // Small pointed leaf and its midrib inside alternating clusters.
        if (mod(fi + variant, 2.0) < 0.5) {
          vec2 l = vec2(q.x * 0.8 + q.y * 0.6, -q.x * 0.6 + q.y * 0.8);
          l.y -= 0.17;
          float len = 0.25;
          float halfW = 0.115 * max(0.0, 1.0 - (l.y*l.y)/(len*len));
          float inLeaf = step(abs(l.y), len);
          line = max(line, pLine(abs(l.x) - halfW, 0.010) * inLeaf * mask);
          line = max(line, pLine(l.x, 0.008) * step(abs(l.y), len*0.78) * mask);
        }
        col *= 1.0 - 0.045 * mask * (1.0 - step(1.0,d)) * lower;
      }
    }
    float edge = -0.25 + 0.10*sin(n.x*5.0 + n.z*4.0 + variant);
    float shade = 1.0 - smoothstep(edge-0.035, edge+0.035, vPlantUp);
    col *= mix(vec3(1.0), vec3(0.76,0.79,0.80), shade);
    if (kind == 0) {
      // Slight, flat variation between upper leaf masses; no specular highlight.
      float upper = step(0.48, vPlantUp + 0.12*sin(n.x*4.0 - n.z*3.0 + variant));
      col *= 1.0 + upper * 0.045;
    }
  } else if (kind == 1 || kind == 8) {
    // x runs along the leaf, z across it.
    float u = p.x;
    float v = p.z;
    if (kind == 8) { u = p.y; v = p.x; }
    float along = 1.0 - smoothstep(0.84, 0.96, abs(u));
    line = pLine(v - 0.04*sin(u*2.0 + variant), 0.027) * along;
    float count = vPlantInfo.z > 0.5 ? 4.0 : 3.0;
    float phase = (u - abs(v) * 0.62) * count * 0.5;
    float dist = (fract(phase + 0.5) - 0.5) / (count * 0.5);
    float veinMask = step(0.015, abs(v)) * (1.0-smoothstep(0.70,0.83,abs(v))) * (1.0-smoothstep(0.76,0.9,abs(u)));
    // Use the continuous coordinate derivatives so periodic seams leave no dotted artifacts.
    float veinAA = fwidth(u) + 0.62 * fwidth(v);
    line = max(line, pLineW(dist,0.023,veinAA)*veinMask*(vPlantInfo.z < -0.5 ? 0.0 : 1.0));
    if (vPlantUp < -0.25) col *= 0.82;
    if (v > 0.0) col *= 0.94;
  } else if (kind == 2 || kind == 3) {
    vec2 c = normalize(p.xz + vec2(0.0001));
    vec3 coords3 = vec3(c.x, p.y, c.y);
    vec2 p2 = vec2(c.x*c.x-c.y*c.y, 2.0*c.x*c.y);
    vec2 p3 = vec2(p2.x*c.x-p2.y*c.y, p2.x*c.y+p2.y*c.x);
    vec2 p6 = vec2(p3.x*p3.x-p3.y*p3.y, 2.0*p3.x*p3.y);
    float groove = p6.y + 0.20*sin(p.y*4.0 + variant*1.7 + c.x*2.0);
    float segments = step(-0.35, sin(p.y*3.4 + c.x*3.0 + c.y*2.0 + variant));
    line = pLine(groove, 0.045) * segments * step(abs(p.y),0.96) * 0.8;
    // Bark knots on four sides.
    for (int i=0;i<4;i++) {
      float a = 0.7854 + float(i)*1.5708;
      vec3 dir = vec3(cos(a),0.0,sin(a));
      vec2 q = vec2(dot(coords3,vec3(-sin(a),0.0,cos(a))), p.y - (float(i - (i/2)*2)*0.45 - 0.25));
      float mask=step(0.25,dot(coords3,dir));
      float knot=length(vec2(q.x/0.30,q.y/0.18));
      if (kind != 3 || mod(float(i),2.0) < 0.5) {
        line=max(line,pLine(knot-1.0,0.09)*mask);
        if(kind != 3) line=max(line,pLine(knot-0.35,0.10)*mask);
      }
    }
    if (kind == 3) {
      // Each palm segment gets one ring and a few broken bark lines.
      float ring = p.y + 0.12*c.x;
      line=max(line,pLine(ring+0.65,0.035));
    }
    col *= 0.90 + 0.10*step(-0.1,c.y+c.x*0.5);
  } else if (kind == 4 || kind == 10) {
    // Rim, decorative band and lower edge of the pot.
    line=max(line,pLine(p.y-0.65,0.035));
    line=max(line,pLine(p.y-0.40,0.025));
    line=max(line,pLine(p.y+0.68,0.030));
    if(kind==4) {
      line=max(line,pLine(p.y+0.12,0.025));
      line=max(line,pLine(p.y+0.40,0.025));
      float band=step(p.y,-0.12)*step(-0.40,p.y);
      if(band>0.5) col*=0.94;
      float marks=sin((p.x+p.z)*10.0 + p.x*p.z*2.0);
      line=max(line,pLine(marks,0.07)*step(abs(p.y+0.26),0.075)*0.8);
    } else {
      line = pLine(p.y+0.35,0.07);
    }
    if(p.y>0.96) {
      float r=length(p.xz);
      line=max(line,pLine(r-0.78,0.025));
    }
  } else if(kind==5) {
    float r=length(p.xz);
    line=pLine(r-0.86,0.035);
    for(int i=0;i<5;i++){
      float a=float(i)*2.4+variant;
      vec2 c=vec2(cos(a),sin(a))*(0.30+0.09*float(i));
      vec2 q=(p.xz-c)/vec2(0.20,0.10);
      line=max(line,pLine(length(q)-1.0,0.16)*step(q.y,0.2)*0.8);
    }
  } else if(kind==6) {
    // Petal separations radiating around the flower.
    for(int i=0;i<3;i++){
      vec3 axis=vec3(0.56,0.78,0.28);
      if(i==1) axis=vec3(-0.56,0.78,-0.28);
      if(i==2) axis=vec3(0.56,-0.78,-0.28);
      axis=normalize(axis);
      vec2 q=pProject(n,axis);
      float rad=length(q);
      float mask=smoothstep(0.25,0.40,dot(n,axis));
      float ang=atan(q.y,q.x+0.00001);
      float petal=abs(sin(ang*2.5 + variant*0.4))*rad;
      float petalAA=min(fwidth(petal),(fwidth(q.x)+fwidth(q.y))*4.0);
      line=max(line,pLineW(petal,0.018,petalAA)*step(0.18,rad)*step(rad,0.78)*mask);
      line=max(line,pLine(rad-0.18,0.022)*mask);
    }
    if(vPlantUp < -0.35) col*=0.84;
  } else if(kind==7) {
    line=pLine(p.z,0.06)*step(abs(p.y),0.85);
  } else if(kind==11) {
    float r=length(vec2(p.x,p.z));
    line=pLine(p.y-0.25*sin(p.x*3.0+variant),0.045)*0.7;
    line=max(line,pLine(r-0.45,0.05)*step(0.6,p.y));
  }

  float lum=dot(base,vec3(0.299,0.587,0.114));
  vec3 darkInk=vec3(0.0232,0.0110,0.0056);
  vec3 detail=lum<0.055 ? base*1.7+vec3(0.035,0.020,0.010) : mix(base*0.42,darkInk,0.48);
  return mix(col,detail,clamp(line,0.0,1.0)*0.88);
}
`;

function installShader(mat: THREE.Material) {
  mat.onBeforeCompile = (shader) => {
    const nl = String.fromCharCode(10);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>" + nl + vertexDecl)
      .replace("#include <begin_vertex>", ["#include <begin_vertex>", "vPlantCoord = aPlantCoord;", "vPlantInfo = aPlantInfo;", "vPlantUp = normalize(mat3(modelMatrix) * normal).y;"].join(nl));
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>" + nl + fragmentDecl)
      .replace("#include <color_fragment>", "#include <color_fragment>" + nl + "diffuseColor.rgb = plantColor(diffuseColor.rgb);");
  };
  mat.customProgramCacheKey = () => "studiofeed-detailed-plants-v1";
}

class PlantMaterial extends THREE.MeshToonMaterial {
  override clone(): this {
    const c = super.clone();
    installShader(c);
    return c;
  }
}

function getSurfaceMaterial(gradient: THREE.DataTexture): PlantMaterial {
  if (!surfaceMat) {
    surfaceMat = new PlantMaterial({ color: "#ffffff", vertexColors: true, gradientMap: gradient });
    surfaceMat.userData = { sharedPlantMaterial: true, skipCelStyle: true };
    installShader(surfaceMat);
  }
  return surfaceMat;
}

const sampleCache = new WeakMap<THREE.Texture, THREE.Color>();
function materialColor(mat: THREE.Material): THREE.Color {
  const m = mat as THREE.MeshStandardMaterial;
  const color = m.color ? m.color.clone() : new THREE.Color("#ffffff");
  const tex = m.map;
  if (tex) {
    let sampled = sampleCache.get(tex);
    if (!sampled) {
      const saved = tex.userData?.plantColor as string | undefined;
      sampled = new THREE.Color("#ffffff");
      if (saved) sampled.set(saved);
      else {
        const image = tex.image as HTMLCanvasElement | undefined;
        if (image && typeof image.getContext === "function") {
          try {
            const ctx = image.getContext("2d");
            if (ctx) {
              const d = ctx.getImageData(Math.floor(image.width / 2), Math.floor(image.height / 2), 1, 1).data;
              sampled.setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace);
            }
          } catch {
            // Keep the material colour if the texture cannot be sampled.
          }
        }
      }
      sampleCache.set(tex, sampled);
    }
    color.multiply(sampled);
  }
  return color;
}

function isGreen(c: THREE.Color): boolean {
  const s = c.clone().convertLinearToSRGB();
  return s.g > s.r * 0.98 && s.g > s.b * 1.02;
}

function isOldOutline(o: THREE.Object3D): boolean {
  if (o.userData?.isOutline) return true;
  const m = o as THREE.Mesh;
  if ((o as THREE.Line).isLine) return true;
  if (!m.isMesh || Array.isArray(m.material) || !m.material) return false;
  const mat = m.material as THREE.MeshBasicMaterial;
  return mat instanceof THREE.MeshBasicMaterial && mat.side === THREE.BackSide;
}

interface Piece {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: THREE.Color;
  part: Part;
  outline: boolean;
  variant: number;
}

const geometryCache = new Map<string, { surface: THREE.BufferGeometry; outline: THREE.BufferGeometry }>();
let addedClumpGeo: THREE.SphereGeometry | null = null;

function classify(mesh: THREE.Mesh, kind: PlantKind, color: THREE.Color, dims: THREE.Vector3): Part {
  const type = mesh.geometry.type;
  const green = isGreen(color);
  const sorted = [dims.x, dims.y, dims.z].sort((a, b) => a - b);
  if (mesh.userData.plantBase) {
    return color.getHexString(THREE.SRGBColorSpace) === "5a3b26" ? "soil" : "pot";
  }
  if (type === "CylinderGeometry") {
    if (green) return "stem";
    if (kind === "palm") return "palmTrunk";
    if (kind === "bush") return "flower";
    return "trunk";
  }
  if (type === "ConeGeometry") {
    if (kind === "tree" && green) return "canopy";
    return green ? "blade" : "flower";
  }
  if (kind === "palm") return green ? "leaf" : "coconut";
  if (kind === "sakura") return "blossom";
  if (kind === "tree") {
    if (type === "BoxGeometry" && green) return "leaf";
    return "canopy";
  }
  if (kind === "bush") {
    if (!green) return "flower";
    return sorted[0] / Math.max(sorted[2], 0.0001) < 0.55 ? "leaf" : "canopy";
  }
  if (green) {
    if (sorted[0] / Math.max(sorted[2], 0.0001) < 0.65) return "leaf";
    return sorted[2] > 0.65 ? "canopy" : "leaf";
  }
  return "flower";
}
function buildPlant(root: THREE.Object3D, gradient: THREE.DataTexture): void {
  const kind = root.userData.plantKind as PlantKind;
  root.userData.plantDetailed = true;
  const rootIsMesh = (root as THREE.Mesh).isMesh;
  const pieces: Piece[] = [];
  const preserved: THREE.Object3D[] = [];
  let castShadow = false;

  const walk = (o: THREE.Object3D, parentMatrix: THREE.Matrix4, isRoot: boolean) => {
    if (isOldOutline(o)) return;
    const local = new THREE.Matrix4();
    if (!isRoot) {
      o.updateMatrix();
      local.copy(o.matrix);
    }
    const matrix = new THREE.Matrix4().multiplyMatrices(parentMatrix, local);
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry && m.material && !Array.isArray(m.material)) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if ((mat.emissive && mat.emissiveIntensity >= 0.75 && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.35) || mat.transparent) {
        preserved.push(m);
      } else {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const size = m.geometry.boundingBox!.getSize(new THREE.Vector3());
        const scale = new THREE.Vector3().setFromMatrixScale(matrix);
        const dims = size.multiply(scale);
        const color = materialColor(mat);
        const part = classify(m, kind, color, dims);
        castShadow ||= m.castShadow;
        pieces.push({ geo: m.geometry, matrix, color, part, outline: part !== "soil" && part !== "stem", variant: pieces.length % 3 });
      }
    }
    for (const child of o.children) walk(child, matrix, false);
  };
  walk(root, new THREE.Matrix4(), true);
  if (!pieces.length) return;

  // Pot lips and small ceramic feet get a simpler rim line.
  const bases = pieces.filter(p => p.part === "pot" || p.part === "soil");
  if (bases.length > 1) {
    const body = bases[0];
    for (const p of bases) {
      if (p !== body && p.part === "pot") {
        const s = p.geo.boundingBox!.getSize(new THREE.Vector3());
        const sc = new THREE.Vector3().setFromMatrixScale(p.matrix);
        if (s.y * sc.y < 0.13 || p.geo.type === "TorusGeometry") p.part = "rim";
      }
    }
  }

  // Add small layered clumps to the main canopy of larger trees and bushes.
  if ((kind === "tree" || kind === "sakura" || kind === "bush") && !rootIsMesh) {
    const canopies = pieces
      .filter(p => p.part === "canopy" || p.part === "blossom")
      .map(p => ({ p, size: p.geo.boundingBox!.getSize(new THREE.Vector3()).multiply(new THREE.Vector3().setFromMatrixScale(p.matrix)).length() }))
      .filter(x => x.size > 1.0)
      .sort((a, b) => b.size - a.size);
    if (canopies.length) {
      if (!addedClumpGeo) {
        addedClumpGeo = new THREE.SphereGeometry(1, 10, 8);
        addedClumpGeo.computeBoundingBox();
        addedClumpGeo.userData.shared = true;
      }
      const main = canopies[0].p;
      const bb = main.geo.boundingBox!;
      const center = bb.getCenter(new THREE.Vector3());
      const half = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const dirs = [
        new THREE.Vector3(0.72, -0.12, 0.62),
        new THREE.Vector3(-0.70, 0.08, -0.45),
        new THREE.Vector3(0.05, 0.60, -0.75)
      ];
      const count = kind === "bush" ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const d = dirs[i].clone().normalize();
        const localCenter = center.clone().add(new THREE.Vector3(d.x * half.x, d.y * half.y, d.z * half.z).multiplyScalar(0.78));
        const scale = new THREE.Vector3(half.x * (i === 1 ? 0.40 : 0.46), half.y * 0.36, half.z * 0.43);
        const matrix = main.matrix.clone().multiply(new THREE.Matrix4().compose(localCenter, new THREE.Quaternion(), scale));
        const color = main.color.clone().multiplyScalar(i === 0 ? 0.88 : i === 1 ? 0.94 : 1.04);
        pieces.push({ geo: addedClumpGeo, matrix, color, part: main.part, outline: true, variant: (i + 1) % 3 });
      }
    }
  }

  const round = (n: number) => Math.round(n * 10000) / 10000;
  const signature = pieces.map(p => {
    const params = (p.geo as THREE.BufferGeometry & { parameters?: unknown }).parameters;
    return [p.geo.type, JSON.stringify(params) ?? p.geo.uuid, p.matrix.elements.map(round).join(","), p.color.getHexString(), p.part, p.variant, p.outline ? 1 : 0].join("|");
  }).join(";");

  let cached = geometryCache.get(signature);
  if (!cached) {
    const pos: number[] = [], nor: number[] = [], cols: number[] = [], coord: number[] = [], info: number[] = [];
    const outPos: number[] = [];
    const idx: number[] = [], outIdx: number[] = [];

    for (const p of pieces) {
      const g = p.geo;
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox!;
      const center = bb.getCenter(new THREE.Vector3());
      const size = bb.getSize(new THREE.Vector3());
      const sc = new THREE.Vector3().setFromMatrixScale(p.matrix);
      const dims = [size.x * sc.x, size.y * sc.y, size.z * sc.z];
      const axes = [0, 1, 2];
      // Leaf coordinates: [longest, flattest, remaining].
      const flat = axes.reduce((a, b) => dims[b] < dims[a] ? b : a, 0);
      const long = axes.reduce((a, b) => dims[b] > dims[a] ? b : a, 0);
      const width = axes.find(a => a !== flat && a !== long) ?? 2;

      const position = g.getAttribute("position");
      const normal = g.getAttribute("normal");
      const nm = new THREE.Matrix3().getNormalMatrix(p.matrix);
      const v = new THREE.Vector3(), n = new THREE.Vector3();
      const base = pos.length / 3;
      const outBase = outPos.length / 3;
      const maxDim = Math.max(...dims);
      // Medium outline, scaled down for small petals and beads.
      const inkWidth = Math.min(0.052, Math.max(0.010, maxDim * 0.030));
      const color = p.color.clone();
      if (p.part === "leaf" || p.part === "flower" || p.part === "blade") {
        color.multiplyScalar([1, 0.93, 1.045][p.variant]);
      }
      const flipped = p.matrix.determinant() < 0;

      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        const q = [
          size.x > 0 ? (v.x - center.x) / (size.x / 2) : 0,
          size.y > 0 ? (v.y - center.y) / (size.y / 2) : 0,
          size.z > 0 ? (v.z - center.z) / (size.z / 2) : 0
        ];
        if (p.outline) {
          const expanded = new THREE.Vector3(
            v.x + q[0] * inkWidth / Math.max(sc.x, 0.0001),
            v.y + q[1] * inkWidth / Math.max(sc.y, 0.0001),
            v.z + q[2] * inkWidth / Math.max(sc.z, 0.0001)
          );
          expanded.applyMatrix4(p.matrix);
          outPos.push(expanded.x, expanded.y, expanded.z);
        }
        v.applyMatrix4(p.matrix);
        pos.push(v.x, v.y, v.z);
        if (normal) n.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize();
        else n.set(0, 1, 0);
        nor.push(n.x, n.y, n.z);
        cols.push(color.r, color.g, color.b);
        if (p.part === "leaf") coord.push(q[long], q[flat], q[width]);
        else coord.push(q[0], q[1], q[2]);
        info.push(PARTS.indexOf(p.part), p.variant, maxDim > 0.65 ? 1 : maxDim < 0.16 ? -1 : 0);
      }
      const count = g.index ? g.index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        const a = g.index ? g.index.getX(i) : i;
        let b = g.index ? g.index.getX(i + 1) : i + 1;
        let c = g.index ? g.index.getX(i + 2) : i + 2;
        if (flipped) [b, c] = [c, b];
        idx.push(base + a, base + b, base + c);
        if (p.outline) outIdx.push(outBase + a, outBase + b, outBase + c);
      }
    }
    const surface = new THREE.BufferGeometry();
    surface.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    surface.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    surface.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    surface.setAttribute("aPlantCoord", new THREE.Float32BufferAttribute(coord, 3));
    surface.setAttribute("aPlantInfo", new THREE.Float32BufferAttribute(info, 3));
    surface.setIndex(idx);
    surface.computeBoundingBox();
    surface.computeBoundingSphere();
    surface.userData.shared = true;

    const outline = new THREE.BufferGeometry();
    outline.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
    outline.setIndex(outIdx);
    outline.computeBoundingBox();
    outline.computeBoundingSphere();
    outline.userData.shared = true;
    cached = { surface, outline };
    geometryCache.set(signature, cached);
  }

  const outline = new THREE.Mesh(cached.outline, outlineMat);
  outline.userData.isOutline = true;
  outline.raycast = noRaycast;

  if (rootIsMesh) {
    const rootMesh = root as THREE.Mesh;
    rootMesh.geometry = cached.surface;
    rootMesh.material = getSurfaceMaterial(gradient);
    rootMesh.castShadow = castShadow;
    rootMesh.receiveShadow = true;
    for (const child of [...root.children]) root.remove(child);
    root.add(outline);
  } else {
    // Preserve existing light accents.
    const keep: { o: THREE.Object3D; m: THREE.Matrix4 }[] = [];
    for (const o of preserved) {
      const m = new THREE.Matrix4();
      let cur: THREE.Object3D | null = o;
      while (cur && cur !== root) {
        cur.updateMatrix();
        m.premultiply(cur.matrix);
        cur = cur.parent;
      }
      keep.push({ o, m });
    }
    for (const child of [...root.children]) root.remove(child);
    const surface = new THREE.Mesh(cached.surface, getSurfaceMaterial(gradient));
    surface.userData.plantSurface = true;
    surface.castShadow = castShadow;
    surface.receiveShadow = true;
    root.add(surface, outline);
    for (const { o, m } of keep) {
      m.decompose(o.position, o.quaternion, o.scale);
      root.add(o);
    }
  }
  for (const p of pieces) {
    if (!p.geo.userData.shared) p.geo.dispose();
  }
}

/** Apply shared matte plant materials, surface details and medium silhouette outlines. */
export function preparePlantDetails(root: THREE.Object3D, gradient: THREE.DataTexture): void {
  const roots: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    if (o.userData?.plantKind) {
      if (!o.userData.plantDetailed) roots.push(o);
      return;
    }
    for (const child of o.children) visit(child);
  };
  visit(root);
  for (const plant of roots) buildPlant(plant, gradient);
}
