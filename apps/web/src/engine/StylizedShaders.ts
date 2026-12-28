import * as THREE from "three";
import type { VenueId } from "@studiofeed/shared";

/**
 * Shared live shader uniforms updated once per frame in ThreeSceneRenderer.render().
 * Keeps all custom GLSL shaders (cel rim/AO, animated water, stage beams, neon glow,
 * LED dancefloor, animated sky) synchronized with zero per-mesh traversal overhead.
 */
export const SHARED_SHADER_UNIFORMS = {
  uTime: { value: 0 },
  uAudioPulse: { value: 0 },
  uRimColor: { value: new THREE.Color("#fff4d6") },
  uRimStrength: { value: 0.28 },
  uShadowTint: { value: new THREE.Color("#2b2442") },
  uAoStrength: { value: 0.16 },
};

export interface VenueShaderMood {
  rimColor: string;
  rimStrength: number;
  shadowTint: string;
  aoStrength: number;
  exposure: number;
}

const VENUE_SHADER_MOODS: Record<string, VenueShaderMood> = {
  "the-hub": { rimColor: "#fff8dc", rimStrength: 0.26, shadowTint: "#334155", aoStrength: 0.15, exposure: 1.12 },
  "nyc-boroughs": { rimColor: "#fbbf24", rimStrength: 0.34, shadowTint: "#22183a", aoStrength: 0.18, exposure: 1.18 },
  "tokyo-shibuya-sky": { rimColor: "#67e8f9", rimStrength: 0.36, shadowTint: "#1e1642", aoStrength: 0.18, exposure: 1.18 },
  "mexico-city-roma-plaza": { rimColor: "#fdba74", rimStrength: 0.32, shadowTint: "#361e38", aoStrength: 0.16, exposure: 1.16 },
  "ibiza-superclub": { rimColor: "#fde68a", rimStrength: 0.32, shadowTint: "#2e2a54", aoStrength: 0.14, exposure: 1.15 },
  "miami-wynwood": { rimColor: "#f9a8d4", rimStrength: 0.34, shadowTint: "#2c1d45", aoStrength: 0.15, exposure: 1.16 },
  "sydney-harbour-deck": { rimColor: "#fef08a", rimStrength: 0.30, shadowTint: "#1e3a5f", aoStrength: 0.14, exposure: 1.14 },
  "rio-carnival": { rimColor: "#fde047", rimStrength: 0.30, shadowTint: "#233252", aoStrength: 0.14, exposure: 1.14 },
  "iceland-aurora-lagoon": { rimColor: "#6ee7b7", rimStrength: 0.34, shadowTint: "#172542", aoStrength: 0.17, exposure: 1.18 },
  "berlin-underground": { rimColor: "#7dd3fc", rimStrength: 0.34, shadowTint: "#151a2e", aoStrength: 0.20, exposure: 1.20 },
  "london-soho-arches": { rimColor: "#fcd34d", rimStrength: 0.30, shadowTint: "#241e30", aoStrength: 0.18, exposure: 1.18 },
  "seoul-hongdae-night": { rimColor: "#f0abfc", rimStrength: 0.36, shadowTint: "#231440", aoStrength: 0.18, exposure: 1.18 },
  "bangkok-nightlife": { rimColor: "#fbbf24", rimStrength: 0.34, shadowTint: "#2d183b", aoStrength: 0.17, exposure: 1.17 },
  "las-vegas-strip": { rimColor: "#fde047", rimStrength: 0.36, shadowTint: "#28143e", aoStrength: 0.18, exposure: 1.18 },
  "__private_room__": { rimColor: "#fff1d6", rimStrength: 0.24, shadowTint: "#312848", aoStrength: 0.16, exposure: 1.14 },
};

export function applyVenueShaderMood(venueId: VenueId | null): VenueShaderMood {
  const mood = VENUE_SHADER_MOODS[venueId ?? "__private_room__"] ?? VENUE_SHADER_MOODS["__private_room__"];
  SHARED_SHADER_UNIFORMS.uRimColor.value.set(mood.rimColor);
  SHARED_SHADER_UNIFORMS.uRimStrength.value = mood.rimStrength;
  SHARED_SHADER_UNIFORMS.uShadowTint.value.set(mood.shadowTint);
  SHARED_SHADER_UNIFORMS.uAoStrength.value = mood.aoStrength;
  return mood;
}

export function updateStylizedShaderTime(timeSec: number, audioPulse: number): void {
  SHARED_SHADER_UNIFORMS.uTime.value = timeSec;
  SHARED_SHADER_UNIFORMS.uAudioPulse.value = audioPulse;
}

/**
 * Injects stylized Fresnel rim highlight, cool shadow tinting, and soft floor-contact AO
 * into a MeshToonMaterial via onBeforeCompile. Safe for both regular Mesh and InstancedMesh.
 */
export function enhanceCelMaterialWithShader(mat: THREE.MeshToonMaterial): THREE.MeshToonMaterial {
  if (mat.userData?.celShaderEnhanced) return mat;
  mat.userData.celShaderEnhanced = true;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = SHARED_SHADER_UNIFORMS.uRimColor;
    shader.uniforms.uRimStrength = SHARED_SHADER_UNIFORMS.uRimStrength;
    shader.uniforms.uShadowTint = SHARED_SHADER_UNIFORMS.uShadowTint;
    shader.uniforms.uAoStrength = SHARED_SHADER_UNIFORMS.uAoStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vCelWorldPos;
varying vec3 vCelViewDir;
varying vec3 vCelWorldNormal;`
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 celWp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  celWp = instanceMatrix * celWp;
#endif
celWp = modelMatrix * celWp;
vCelWorldPos = celWp.xyz;
vCelViewDir = normalize( -mvPosition.xyz );
vec3 celWn = objectNormal;
#ifdef USE_INSTANCING
  celWn = mat3( instanceMatrix ) * celWn;
#endif
vCelWorldNormal = normalize( mat3( modelMatrix ) * celWn );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform vec3 uShadowTint;
uniform float uAoStrength;
varying vec3 vCelWorldPos;
varying vec3 vCelViewDir;
varying vec3 vCelWorldNormal;`
      )
      .replace(
        "#include <dithering_fragment>",
        `// Stylized chibi rim highlight + subtle cool shadow lift + soft floor-contact AO
vec3 celN = normalize( vNormal );
vec3 celV = normalize( vCelViewDir );
float celNdotV = clamp( abs( dot( celN, celV ) ), 0.0, 1.0 );
float celFresnel = smoothstep( 0.42, 0.94, 1.0 - celNdotV );
float celUpMask = smoothstep( -0.15, 0.75, vCelWorldNormal.y );
vec3 celRim = uRimColor * ( celFresnel * uRimStrength * ( 0.45 + 0.55 * celUpMask ) );

// Soft floor contact ambient occlusion near y = 0..0.44 (only for above-floor objects, never darkening deep underground/skyscrapers)
float celInContactBand = step( -0.04, vCelWorldPos.y );
float celAo = mix( 1.0 - uAoStrength, 1.0, smoothstep( -0.02, 0.44, vCelWorldPos.y ) );
float celFinalAo = mix( 1.0, celAo, celInContactBand );

// Subtle cool shadow harmonization on darker pixels
float celLum = dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
vec3 celTinted = mix( gl_FragColor.rgb, mix( gl_FragColor.rgb, uShadowTint * 1.15, 0.16 ), smoothstep( 0.42, 0.08, celLum ) );

gl_FragColor.rgb = celTinted * celFinalAo + celRim;
#include <dithering_fragment>`
      );
  };

  mat.customProgramCacheKey = () => "studiofeed-cel-rim-ao-v1";
  return mat;
}

export interface StylizedWaterOptions {
  deepColor?: string;
  shallowColor?: string;
  foamColor?: string;
  sparkleColor?: string;
  opacity?: number;
  waveScale?: number;
  speed?: number;
}

/**
 * Animated stylized chibi water / ocean / pool / lagoon ShaderMaterial.
 * Features gentle layered wave ripples, illustrated caustic/foam bands, and sparkling sun/moon/neon glints.
 * Supports both InstancedMesh (floor water tiles) and regular Mesh (ocean/harbour/fountain planes).
 */
export function createStylizedWaterMaterial(opts: StylizedWaterOptions = {}): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: SHARED_SHADER_UNIFORMS.uTime,
      uDeepColor: { value: new THREE.Color(opts.deepColor ?? "#0369a1") },
      uShallowColor: { value: new THREE.Color(opts.shallowColor ?? "#22d3ee") },
      uFoamColor: { value: new THREE.Color(opts.foamColor ?? "#e0f7ff") },
      uSparkleColor: { value: new THREE.Color(opts.sparkleColor ?? "#fef9c3") },
      uOpacity: { value: opts.opacity ?? 0.94 },
      uWaveScale: { value: opts.waveScale ?? 0.42 },
      uSpeed: { value: opts.speed ?? 1.0 },
    },
    vertexShader: `
varying vec3 vWorldPos;
varying vec2 vUv;
uniform float uTime;
uniform float uSpeed;

void main() {
  vUv = uv;
  vec4 wp = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  // Subtle gentle surface bob
  float bob = sin( wp.x * 0.55 + uTime * 1.4 * uSpeed ) * cos( wp.z * 0.48 - uTime * 1.1 * uSpeed ) * 0.025;
  wp.y += bob;
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`,
    fragmentShader: `
varying vec3 vWorldPos;
varying vec2 vUv;
uniform float uTime;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uFoamColor;
uniform vec3 uSparkleColor;
uniform float uOpacity;
uniform float uWaveScale;
uniform float uSpeed;

void main() {
  vec2 p = vWorldPos.xz * uWaveScale;
  float t = uTime * uSpeed;

  // Layered stylized chibi wave interference
  float w1 = sin( p.x * 2.1 + t * 1.35 + sin( p.y * 1.4 - t * 0.7 ) * 0.8 );
  float w2 = cos( p.y * 2.5 - t * 1.15 + sin( p.x * 1.7 + t * 0.8 ) * 0.7 );
  float w3 = sin( ( p.x + p.y ) * 3.1 + t * 1.7 );
  float wave = ( w1 * 0.45 + w2 * 0.35 + w3 * 0.20 ) * 0.5 + 0.5;

  // Distance gradient from center/shoreline for rich deep -> turquoise transition
  float depthMix = clamp( smoothstep( -38.0, 28.0, vWorldPos.z ) * 0.55 + wave * 0.45, 0.0, 1.0 );
  // Quantized-soft cel water bands
  float celBand = smoothstep( 0.25, 0.78, depthMix );
  vec3 col = mix( uDeepColor, uShallowColor, celBand );

  // Illustrated caustic highlight ribbons
  float ribbon = smoothstep( 0.72, 0.88, wave );
  col = mix( col, uFoamColor, ribbon * 0.36 );

  // Crisp stylized horizontal wave crest foam dashes
  float crest = sin( p.x * 1.3 + sin( p.y * 2.8 + t * 1.2 ) * 1.1 + t * 0.9 );
  float crestMask = smoothstep( 0.86, 0.96, crest ) * smoothstep( 0.52, 0.72, wave );
  col = mix( col, uFoamColor, crestMask * 0.72 );

  // Sparkling sun / moon / neon specular glints
  float sp1 = sin( p.x * 7.3 + t * 2.4 ) * cos( p.y * 6.9 - t * 2.1 );
  float sp2 = cos( ( p.x - p.y ) * 9.2 + t * 3.1 );
  float sparkle = smoothstep( 0.88, 0.98, sp1 * 0.6 + sp2 * 0.4 );
  col += uSparkleColor * sparkle * 0.65;

  gl_FragColor = vec4( col, uOpacity );
}
`,
  });
  mat.userData.skipCelStyle = true;
  return mat;
}

/** Pick venue-matched water palette (Mediterranean turquoise, Miami coral-aqua, Iceland aurora lagoon, etc.). */
export function getVenueWaterOptions(venueId: VenueId | null): StylizedWaterOptions {
  switch (venueId) {
    case "ibiza-superclub":
      return { deepColor: "#0c4a8a", shallowColor: "#22d3ee", foamColor: "#e0f7ff", sparkleColor: "#fef08a", waveScale: 0.40, speed: 1.05 };
    case "miami-wynwood":
      return { deepColor: "#0e7490", shallowColor: "#2dd4bf", foamColor: "#fff1f2", sparkleColor: "#fda4af", waveScale: 0.44, speed: 1.10 };
    case "sydney-harbour-deck":
      return { deepColor: "#0369a1", shallowColor: "#38bdf8", foamColor: "#f0f9ff", sparkleColor: "#fde68a", waveScale: 0.38, speed: 0.95 };
    case "rio-carnival":
      return { deepColor: "#0f766e", shallowColor: "#2dd4bf", foamColor: "#fefce8", sparkleColor: "#fde047", waveScale: 0.42, speed: 1.05 };
    case "iceland-aurora-lagoon":
      return { deepColor: "#155e75", shallowColor: "#67e8f9", foamColor: "#d1fae5", sparkleColor: "#6ee7b7", waveScale: 0.48, speed: 0.72, opacity: 0.92 };
    case "las-vegas-strip":
      return { deepColor: "#1d4ed8", shallowColor: "#38bdf8", foamColor: "#fae8ff", sparkleColor: "#facc15", waveScale: 0.55, speed: 1.25 };
    case "tokyo-shibuya-sky":
      return { deepColor: "#1e3a5f", shallowColor: "#22d3ee", foamColor: "#e0f2fe", sparkleColor: "#f472b6", waveScale: 0.60, speed: 0.85 };
    case "bangkok-nightlife":
      return { deepColor: "#0e7490", shallowColor: "#38bdf8", foamColor: "#fef3c7", sparkleColor: "#fbbf24", waveScale: 0.52, speed: 1.0 };
    default:
      return { deepColor: "#0369a1", shallowColor: "#38bdf8", foamColor: "#e0f2fe", sparkleColor: "#fef9c3" };
  }
}

/**
 * Animated volumetric stage spotlight cone ShaderMaterial (soft edge falloff + haze shimmer + audio pulse).
 */
export function createStageBeamShaderMaterial(colorHex: string): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: SHARED_SHADER_UNIFORMS.uTime,
      uAudioPulse: SHARED_SHADER_UNIFORMS.uAudioPulse,
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vNormalV = normalize( normalMatrix * normal );
  vViewDir = normalize( -mv.xyz );
  gl_Position = projectionMatrix * mv;
}
`,
    fragmentShader: `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
uniform float uTime;
uniform float uAudioPulse;
uniform vec3 uColor;

void main() {
  // Cone UV: vUv.y = 1 at tip (lamp), 0 at wide bottom
  float verticalFade = smoothstep( 0.0, 0.85, vUv.y ) * ( 1.0 - smoothstep( 0.92, 1.0, vUv.y ) * 0.25 );
  // Soft cylindrical silhouette fade so beam edges never look hard-edged
  float edgeFade = pow( abs( dot( normalize( vNormalV ), normalize( vViewDir ) ) ), 1.35 );
  // Subtle drifting dust/haze shimmer inside the cone
  float shimmer = 0.86 + 0.14 * sin( vUv.y * 12.0 - uTime * 2.4 + vUv.x * 6.283 );
  float alpha = verticalFade * edgeFade * shimmer * ( 0.14 + uAudioPulse * 0.12 );
  gl_FragColor = vec4( uColor * ( 1.15 + uAudioPulse * 0.45 ), alpha );
}
`,
  });
  mat.userData.skipCelStyle = true;
  return mat;
}

/**
 * Animated LED dancefloor ShaderMaterial with beat-reactive tile border glow & subtle scanline shimmer.
 * Supports InstancedMesh!
 */
export function createLedDancefloorMaterial(baseHex: string, accentHex: string): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: SHARED_SHADER_UNIFORMS.uTime,
      uAudioPulse: SHARED_SHADER_UNIFORMS.uAudioPulse,
      uBaseColor: { value: new THREE.Color(baseHex) },
      uAccentColor: { value: new THREE.Color(accentHex) },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalW;

void main() {
  vUv = uv;
  vec4 wp = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vWorldPos = wp.xyz;
  vec3 nw = normal;
  #ifdef USE_INSTANCING
    nw = mat3( instanceMatrix ) * nw;
  #endif
  vNormalW = normalize( mat3( modelMatrix ) * nw );
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`,
    fragmentShader: `
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalW;
uniform float uTime;
uniform float uAudioPulse;
uniform vec3 uBaseColor;
uniform vec3 uAccentColor;

void main() {
  vec2 tileUv = fract( vWorldPos.xz + 0.5 );
  float border = max(
    smoothstep( 0.40, 0.49, abs( tileUv.x - 0.5 ) ),
    smoothstep( 0.40, 0.49, abs( tileUv.y - 0.5 ) )
  );
  float checker = mod( floor( vWorldPos.x + 0.5 ) + floor( vWorldPos.z + 0.5 ), 2.0 );
  float wave = 0.5 + 0.5 * sin( ( vWorldPos.x * 0.65 + vWorldPos.z * 0.55 ) - uTime * 2.6 );
  float pulse = 0.28 + uAudioPulse * 0.52 + wave * 0.16;

  vec3 col = uBaseColor * ( 0.88 + checker * 0.14 );
  // Only glow strongly on the top face of the dancefloor tile
  float topMask = smoothstep( 0.5, 0.9, vNormalW.y );
  col += uAccentColor * ( border * 0.58 + ( 1.0 - border ) * 0.14 ) * pulse * topMask;
  // Subtle crisp scanline sheen
  float scan = 0.96 + 0.04 * sin( vWorldPos.z * 18.0 + uTime * 4.0 );
  gl_FragColor = vec4( col * scan, 1.0 );
}
`,
  });
  mat.userData.skipCelStyle = true;
  return mat;
}

/**
 * Animated soft neon bounce-light / halo ShaderMaterial for night rooftops & neon venues.
 */
export function createNeonPulseMaterial(colorHex: string, baseOpacity = 0.22): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: SHARED_SHADER_UNIFORMS.uTime,
      uAudioPulse: SHARED_SHADER_UNIFORMS.uAudioPulse,
      uColor: { value: new THREE.Color(colorHex) },
      uBaseOpacity: { value: baseOpacity },
    },
    vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`,
    fragmentShader: `
varying vec2 vUv;
uniform float uTime;
uniform float uAudioPulse;
uniform vec3 uColor;
uniform float uBaseOpacity;

void main() {
  vec2 centered = ( vUv - 0.5 ) * 2.0;
  float dist = length( centered );
  float radial = smoothstep( 1.0, 0.08, dist );
  float pulse = 0.86 + 0.14 * sin( uTime * 2.2 ) + uAudioPulse * 0.22;
  gl_FragColor = vec4( uColor * 1.15, radial * radial * uBaseOpacity * pulse );
}
`,
  });
  mat.userData.skipCelStyle = true;
  return mat;
}
