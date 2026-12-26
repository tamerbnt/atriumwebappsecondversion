import React, { useEffect, useRef } from 'react';
import { useThermalShape, type ThermalShapeId } from './thermalShapePreference';

export interface ThermalGradientCanvasProps {
  stageMode: 'auth' | 'flow';
  variant?: 'dark' | 'light';
  dir?: 'ltr' | 'rtl';
  paused?: boolean;
  /** Smoothly dissolves the studio corner washes into gallery #FAF9F7 when leaving Auth into Onboarding */
  exiting?: boolean;
  /** Fires once the shader exit reaches pure #FAF9F7 so host can safely pause WebGL */
  onExitComplete?: () => void;
  /** Smoothly brings the studio corner washes back in reverse for the finale full-circle reveal */
  returning?: boolean;
  /** Settled exit level while returning (0 = full lush silk drapes, higher = lighter wash) */
  returnTargetExit?: number;
  /** 0..1 perceptual OKLab chroma softening so the #CF5A2E diamond holds crisp figure-ground contrast */
  calmChroma?: number;
  /** Optional explicit shape override; otherwise synced to the shared dev-preview selection */
  shape?: ThermalShapeId;
  className?: string;
}

const GARNET_BASE = '#050203';
const GARNET_FALLBACK_CSS =
  'radial-gradient(ellipse 74% 68% at -6% 106%, rgba(255, 210, 190, 0.28) 0%, rgba(230, 19, 0, 0.66) 28%, rgba(156, 2, 0, 0.58) 52%, rgba(54, 0, 0, 0.80) 74%, rgba(5, 2, 3, 0) 92%), radial-gradient(ellipse 64% 58% at 106% -6%, rgba(255, 144, 107, 0.24) 0%, rgba(230, 19, 0, 0.48) 30%, rgba(94, 0, 0, 0.50) 58%, rgba(5, 2, 3, 0) 88%), #050203';

const LIGHT_BASE = '#FFFFFF';
const LIGHT_FALLBACK_CSS =
  'radial-gradient(ellipse 72% 70% at -8% 108%, #3A0000 0%, #8E0600 18%, #E61300 35%, #FF3E08 50%, #FF906B 64%, #FFD2BE 76%, #FFF1E8 86%, rgba(255, 255, 255, 0) 96%), radial-gradient(ellipse 62% 60% at 106% -8%, #5E0000 0%, #C60000 22%, #FF3E08 42%, #FF906B 60%, #FFD2BE 74%, #FFF1E8 84%, rgba(255, 255, 255, 0) 96%), #FFFFFF';

// Exact deterministic PRNG & 256×256 warm-biased analog film grain tile shared with OnboardingColumnStage
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGrainTextureCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rng = mulberry32(19283746);
    const speckRng = mulberry32(420771);
    for (let i = 0; i < d.length; i += 4) {
      // Triangular distribution warm analog film grain (matches OnboardingColumnStage.getGrainTile)
      const u = (rng() + rng() - 1) * 0.5 + 0.5;
      const v = Math.round(u * 255);
      d[i] = v;
      d[i + 1] = Math.max(0, v - 4);
      d[i + 2] = Math.max(0, v - 8);

      // Alpha channel stores subtle matte ceramic micro-flecks (128 = neutral, <128 dark speck, >128 cream speck)
      const roll = speckRng();
      if (roll < 0.018) {
        d[i + 3] = Math.round(55 + speckRng() * 40); // tiny dark mineral fleck
      } else if (roll > 0.985) {
        d[i + 3] = Math.round(165 + speckRng() * 55); // tiny warm cream mineral fleck
      } else {
        d[i + 3] = 128;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return c;
}

// Precompute sRGB -> OKLab once on CPU for perceptually smooth silk color ramps with zero banding.
type RGB = readonly [number, number, number];
function srgbToLinearScalar(c: number): number {
  return Math.pow(Math.max(c, 0), 2.2);
}
function rgbToOklab(rgb: RGB): [number, number, number] {
  const r = srgbToLinearScalar(rgb[0]);
  const g = srgbToLinearScalar(rgb[1]);
  const b = srgbToLinearScalar(rgb[2]);
  const l = Math.cbrt(Math.max(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0));
  const m = Math.cbrt(Math.max(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0));
  const s = Math.cbrt(Math.max(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b, 0));
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

// Exact studio ball & column palette — zero yellow, pure oxblood -> vermilion -> coral-peach -> cream
const GARNET_STOPS: ReadonlyArray<RGB> = [
  [5 / 255, 2 / 255, 3 / 255],       // 0.00 #050203 Velvet Obsidian
  [29 / 255, 0 / 255, 0 / 255],      // 0.18 #1D0000 Column Deep Shadow
  [54 / 255, 0 / 255, 0 / 255],      // 0.34 #360000 Column Shaft Mid
  [94 / 255, 0 / 255, 0 / 255],      // 0.50 #5E0000 Ball Shadow Pole
  [156 / 255, 2 / 255, 0 / 255],     // 0.66 #9C0200 Ball Deep Crimson
  [230 / 255, 19 / 255, 0 / 255],    // 0.80 #E61300 Ball/Cap Vivid Vermilion
  [255 / 255, 62 / 255, 8 / 255],    // 0.91 #FF3E08 Ball Lit Core
  [255 / 255, 210 / 255, 190 / 255], // 1.00 #FFD2BE Ball Key Highlight
];

// Light Gallery Palette — pure #FFFFFF -> warm ball cream -> peach-coral -> studio vermilion -> oxblood corner anchor
const LIGHT_STOPS: ReadonlyArray<RGB> = [
  [255 / 255, 255 / 255, 255 / 255], // 0.00 #FFFFFF Pure Spotless White
  [255 / 255, 255 / 255, 255 / 255], // 0.18 #FFFFFF Center Sanctuary Hold
  [255 / 255, 241 / 255, 232 / 255], // 0.34 #FFF1E8 Ball Cream Highlight
  [255 / 255, 210 / 255, 190 / 255], // 0.50 #FFD2BE Ball Lit Peach
  [255 / 255, 144 / 255, 107 / 255], // 0.65 #FF906B Ball Coral Shoulder
  [255 / 255, 62 / 255, 8 / 255],    // 0.79 #FF3E08 Ball Bright Vermilion
  [226 / 255, 14 / 255, 0 / 255],    // 0.90 #E20E00 Column Cap Vermilion
  [68 / 255, 0 / 255, 0 / 255],      // 1.00 #440000 Column Shaft Oxblood Anchor
];

// Studio key-lamp specular wash (exact ball studio lamp cream-peach — zero yellow)
const LIGHT_KEY_LAB = rgbToOklab([255 / 255, 241 / 255, 232 / 255]); // #FFF1E8
const DARK_KEY_LAB = rgbToOklab([255 / 255, 210 / 255, 190 / 255]);  // #FFD2BE
// Subtle warm bounce glow off the cap/surface
const LIGHT_BOUNCE_LAB = rgbToOklab([255 / 255, 118 / 255, 76 / 255]); // #FF764C
const DARK_BOUNCE_LAB = rgbToOklab([234 / 255, 100 / 255, 66 / 255]);  // #EA6442

const GARNET_LAB_STOPS = GARNET_STOPS.map(rgbToOklab);
const LIGHT_LAB_STOPS = LIGHT_STOPS.map(rgbToOklab);

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_flow;      // 0.0 = auth studio framing, 1.0 = quieter onboarding framing
uniform float u_light;     // 0.0 = dark garnet, 1.0 = pure white minimalist sanctuary
uniform float u_rtl;       // 0.0 = ltr, 1.0 = rtl
uniform float u_exit;      // 0.0 = settled studio backdrop, 1.0 = dissolved into #FAF9F7
uniform float u_calm;      // 0.0 = login saturation, 1.0 = softened finale chroma & wider center
uniform float u_returnLag; // subtle lead-lag offset so BL leads and TR breathes in gracefully behind
uniform vec4 u_shapeWeights; // (ribbon, horizon, veils, original)
uniform float u_fluidWeight; // 5th option: organic poured-silk evolution of Original
uniform float u_time;        // gentle ambient drift clock (runs strictly while Fluid is active)
uniform sampler2D u_grain; // Native 1:1 256×256 warm analog grain + ceramic micro-flecks

// Precomputed OKLab palette stops (exact ball & column DNA)
uniform vec3 u_l0;
uniform vec3 u_l1;
uniform vec3 u_l2;
uniform vec3 u_l3;
uniform vec3 u_l4;
uniform vec3 u_l5;
uniform vec3 u_l6;
uniform vec3 u_l7;
uniform vec3 u_keyLamp;
uniform vec3 u_bounce;
uniform vec4 u_t0; // (0.00, 0.18, 0.34, 0.50)
uniform vec4 u_t1; // (0.65, 0.79, 0.90, 1.00)

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Quintic C2 smooth value noise — crease-free architectural contours
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Single-stage laminar domain warp — long tensioned poured-silk sweeps with zero wiggly ripples
vec2 silkWarp(vec2 p) {
  vec2 q = vec2(
    vnoise(p * 0.68 + vec2(1.7, 3.9)) - 0.5,
    vnoise(p * 0.68 + vec2(5.4, 1.3)) - 0.5
  );
  vec2 shear = vec2(
    sin(p.y * 1.15 + q.y * 0.9) * 0.068,
    -sin(p.x * 0.92 + q.x * 0.8) * 0.052
  );
  return shear + q * 0.145;
}

vec3 oklabToSrgb(vec3 lab) {
  float l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  float l = l_ * l_ * l_;
  float m = m_ * m_ * m_;
  float s = s_ * s_ * s_;
  vec3 lin = vec3(
     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
  return clamp(pow(max(lin, vec3(0.000001)), vec3(1.0 / 2.2)), 0.0, 1.0);
}

vec3 sampleRampLab(float t) {
  float x = clamp(t, 0.0, 1.0);
  vec3 lab = u_l0;
  lab = mix(lab, u_l1, smoothstep(u_t0.x, u_t0.y, x));
  lab = mix(lab, u_l2, smoothstep(u_t0.y, u_t0.z, x));
  lab = mix(lab, u_l3, smoothstep(u_t0.z, u_t0.w, x));
  lab = mix(lab, u_l4, smoothstep(u_t0.w, u_t1.x, x));
  lab = mix(lab, u_l5, smoothstep(u_t1.x, u_t1.y, x));
  lab = mix(lab, u_l6, smoothstep(u_t1.y, u_t1.z, x));
  lab = mix(lab, u_l7, smoothstep(u_t1.z, u_t1.w, x));
  return lab;
}

// Smooth rotated elliptical field
float softLobe(vec2 p, vec2 center, vec2 radii, float angle, float softness) {
  vec2 d = p - center;
  float ca = cos(angle);
  float sa = sin(angle);
  vec2 r = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(radii, vec2(0.001));
  return exp(-dot(r, r) * softness);
}

// NaN-proof Gaussian falloff for WebGL ES 1.00 (avoids pow(negative, 2.0))
float gauss(float x, float width) {
  float z = x / max(width, 0.001);
  return exp(-z * z);
}

// ---------------------------------------------------------------------------
// SHAPE 1: SILK RIBBON — sweeping asymmetric diagonal drapes (zero circle!)
// Returns vec3(density, rimHeat, keySheen)
// ---------------------------------------------------------------------------
vec3 shapeRibbon(vec2 n, vec2 warp, float aspect, float exBl, float exTr, float flowCalm, float calm) {
  vec2 wn = n + warp * vec2(0.18 / max(aspect * 0.65, 0.55), 0.24);
  // Subtle aspect pull so ultrawide keeps elegant diagonal sweep without pinching
  float widePull = mix(1.0, 0.88, smoothstep(1.4, 2.3, aspect));
  // Bottom-left silk ribbon sweeping far along the floor & up the left edge
  float alongBL = wn.x * 0.86 - wn.y * 0.66;
  float waveBL = sin(alongBL * 1.45 + 0.35) * 0.12 - alongBL * alongBL * 0.055;
  float edgeBL = (wn.x * 0.60 * widePull + wn.y * 0.96) + waveBL + exBl * 1.18 + calm * 0.14;
  float tBL = (1.0 - smoothstep(-1.58, -0.58, edgeBL)) * flowCalm;
  // Soft inner fold & oxblood depth anchored cleanly to the corner edge
  float foldBL = gauss(edgeBL + 1.02, 0.36) * 0.14 * flowCalm;
  float bodyBL = clamp((tBL > 0.0001 ? pow(tBL, 0.92) : 0.0) + foldBL * smoothstep(0.05, 0.45, tBL), 0.0, 1.0);
  float rimBL = gauss(edgeBL + 0.78, 0.18) * smoothstep(0.06, 0.68, bodyBL);
  float keyBL = gauss(edgeBL + 0.96, 0.26) * smoothstep(-0.9, 0.5, alongBL) * flowCalm;

  // Top-right poised silk counterbalance trailing slightly lighter
  vec2 rn = -wn;
  float alongTR = rn.x * 0.84 - rn.y * 0.68;
  float waveTR = sin(alongTR * 1.50 - 0.28) * 0.11 - alongTR * alongTR * 0.05;
  float edgeTR = (rn.x * 0.58 * widePull + rn.y * 0.98) + waveTR + exTr * 1.18 + calm * 0.14;
  float tTR = (1.0 - smoothstep(-1.62, -0.68, edgeTR)) * flowCalm * 0.92;
  float foldTR = gauss(edgeTR + 1.08, 0.34) * 0.12 * flowCalm;
  float bodyTR = clamp((tTR > 0.0001 ? pow(tTR, 0.95) : 0.0) + foldTR * smoothstep(0.05, 0.45, tTR), 0.0, 1.0);
  float rimTR = gauss(edgeTR + 0.86, 0.18) * smoothstep(0.06, 0.68, bodyTR);
  float keyTR = gauss(edgeTR + 1.04, 0.26) * smoothstep(-0.8, 0.55, alongTR) * flowCalm * 0.78;

  // Smooth C1 union preserves both distinct ribbons across the spotless diagonal channel
  float density = clamp(max(bodyBL, bodyTR), 0.0, 1.0);
  // Subtle oxblood deepening in the far physical corners (no round bulbs)
  float cornerBL = smoothstep(-0.15, -1.0, wn.x) * smoothstep(-0.15, -1.0, wn.y) * 0.22;
  float cornerTR = smoothstep(0.15, 1.0, wn.x) * smoothstep(0.15, 1.0, wn.y) * 0.16;
  density = clamp(density + (cornerBL + cornerTR) * (1.0 - exBl * 0.95) * flowCalm, 0.0, 1.0);
  return vec3(density, max(rimBL, rimTR), clamp(max(keyBL, keyTR), 0.0, 1.0));
}

// ---------------------------------------------------------------------------
// SHAPE 2: HORIZON MIST — sculptural rising floor wave + delicate ceiling echo
// ---------------------------------------------------------------------------
vec3 shapeHorizon(vec2 n, vec2 warp, float aspect, float exBl, float exTr, float flowCalm, float calm) {
  vec2 wn = n + warp * vec2(0.14 / max(aspect * 0.65, 0.55), 0.22);
  // Broad asymmetric wave rising smoothly along the left floor & receding softly right
  float floorWave =
    -0.66
    - wn.x * 0.11
    + sin(wn.x * 1.48 - 0.55) * 0.11
    + cos(wn.x * 2.35 + 0.35) * 0.032;
  float dFloor = (wn.y - floorWave) + exBl * 1.05 + calm * 0.12;
  float floorBase = (1.0 - smoothstep(-0.46, 0.30, dFloor)) * flowCalm;
  // Gentle grounding along bottom-left & bottom-right floor anchors
  float edgeAnchor = (0.09 + 0.14 * smoothstep(0.05, 1.0, abs(wn.x))) * smoothstep(-0.20, -1.0, wn.y) * (1.0 - exBl * 0.95);
  float floorBody = clamp((floorBase > 0.0001 ? pow(floorBase, 0.90) : 0.0) + edgeAnchor * flowCalm, 0.0, 1.0);
  float rimFloor = gauss(dFloor + 0.02, 0.18) * smoothstep(0.08, 0.72, floorBody);
  float keyFloor = gauss(dFloor + 0.16, 0.24) * (0.65 + 0.35 * sin(wn.x * 1.15 - 0.3)) * flowCalm;

  // Whisper-thin top-right ceiling echo framing the gallery header without touching the logo
  float topWave =
    0.92
    - wn.x * 0.14
    + sin(wn.x * 1.35 + 0.85) * 0.065;
  float dTop = (topWave - wn.y) + exTr * 0.95 + calm * 0.10;
  float topBase = (1.0 - smoothstep(-0.34, 0.26, dTop)) * flowCalm * 0.74;
  float topBody = clamp(topBase > 0.0001 ? pow(topBase, 0.96) : 0.0, 0.0, 1.0);
  float rimTop = gauss(dTop + 0.02, 0.16) * smoothstep(0.06, 0.62, topBody);
  float keyTop = gauss(dTop + 0.10, 0.20) * smoothstep(-0.2, 0.95, wn.x) * flowCalm * 0.68;

  return vec3(clamp(max(floorBody, topBody), 0.0, 1.0), max(rimFloor, rimTop), clamp(max(keyFloor, keyTop), 0.0, 1.0));
}

// ---------------------------------------------------------------------------
// SHAPE 3: SIDE VEILS — sweeping dual-layer silk curtains with lit velvet folds
// ---------------------------------------------------------------------------
vec3 shapeVeils(vec2 n, vec2 warp, float aspect, float exBl, float exTr, float flowCalm, float calm) {
  vec2 wn = n + warp * vec2(0.15 / max(aspect * 0.65, 0.55), 0.16);
  // Keep vertical center corridor generously clear on narrow mobile screens too
  float narrowFactor = mix(1.20, 1.0, smoothstep(0.55, 1.18, aspect));
  // Smooth organic vertical sway shared by both curtains for continuous elegance
  float swayL = sin(wn.y * 1.38 + 0.52) * 0.105 + cos(wn.y * 2.25 - 0.35) * 0.032;
  float swayR = sin(wn.y * 1.32 - 0.62) * 0.095 - cos(wn.y * 2.15 + 0.40) * 0.028;
  // Gentle hourglass / catenary pull: wider & fuller at diagonal anchors, gracefully parted at center
  float bowL = (wn.y * wn.y * 0.09) - 0.05;
  float bowR = (wn.y * wn.y * 0.08) - 0.04;

  // --- LEFT DRAPED CURTAIN (anchored lower-left, sweeping effortlessly upward) ---
  float leftPrimaryEdge = (-0.61 - wn.y * 0.17 + swayL + bowL) * narrowFactor;
  float dLeft = (wn.x - leftPrimaryEdge) + exBl * 0.94 + calm * 0.11;
  float leftOuterBase = (1.0 - smoothstep(-0.62, 0.28, dLeft)) * flowCalm;
  float leftOuter = leftOuterBase > 0.0001 ? pow(leftOuterBase, 0.88) : 0.0;

  // Secondary translucent inner silk fold — offset gently for realistic layered couture depth
  float leftFoldEdge = (leftPrimaryEdge - 0.11 + sin(wn.y * 1.92 - 0.55) * 0.065) * 1.0;
  float dLeftFold = (wn.x - leftFoldEdge) + exBl * 0.98 + calm * 0.11;
  float leftInnerBase = (1.0 - smoothstep(-0.56, 0.22, dLeftFold)) * flowCalm;
  float leftInner = leftInnerBase > 0.0001 ? pow(leftInnerBase, 0.96) : 0.0;

  // Combine both layers seamlessly (never creates harsh seams or flat black slabs)
  float leftCurtain = clamp(max(leftOuter * 0.88, leftInner * 0.96), 0.0, 1.0);
  // Curved velvet depth concentrated near lower-left diagonal without crushing whole wall to flat 1.0
  float leftDepthCurve = gauss(dLeft + 0.46, 0.42) * smoothstep(0.65, -0.95, wn.y) * (1.0 - exBl * 0.95);
  // Flowing oblique velvet folds that stay visible right inside the deepest oxblood zone
  float leftPleatWave = sin((wn.x - wn.y * 0.18) * 11.5 + warp.x * 2.4 + 0.4) * 0.5
                      + sin((wn.x - wn.y * 0.08) * 20.0 + warp.x * 3.1 - 0.8) * 0.22;
  float leftPleatMask = smoothstep(0.26, 0.72, leftCurtain);
  float leftBody = clamp(leftCurtain + leftDepthCurve * 0.13 * flowCalm - leftPleatWave * 0.055 * leftPleatMask, 0.0, 1.0);

  // Soft luminous shoulder hugging the sweeping inner edge & inner fold ridge
  float rimLeft = max(
    gauss(dLeft + 0.04, 0.17) * smoothstep(0.08, 0.65, leftOuter),
    gauss(dLeftFold + 0.05, 0.14) * smoothstep(0.14, 0.68, leftInner) * 0.72
  );
  // Key-lamp sheen kissing BOTH the mid-tone curve AND softly lifting the dark fold ridges
  float keyLeftMid = gauss(dLeft + 0.16, 0.24) * 0.90;
  float keyLeftFold = max(0.0, leftPleatWave) * smoothstep(0.55, 0.95, leftBody) * 0.52;
  float keyLeft = clamp((keyLeftMid + keyLeftFold) * flowCalm, 0.0, 1.0);

  // --- RIGHT DRAPED CURTAIN (asymmetric counterbalance anchored upper-right) ---
  float rightPrimaryEdge = (0.64 - wn.y * 0.16 + swayR - bowR) * narrowFactor;
  float dRight = (rightPrimaryEdge - wn.x) + exTr * 0.94 + calm * 0.11;
  float rightOuterBase = (1.0 - smoothstep(-0.62, 0.28, dRight)) * flowCalm * 0.94;
  float rightOuter = rightOuterBase > 0.0001 ? pow(rightOuterBase, 0.90) : 0.0;

  float rightFoldEdge = rightPrimaryEdge + 0.10 - sin(wn.y * 1.85 + 0.60) * 0.06;
  float dRightFold = (rightFoldEdge - wn.x) + exTr * 0.98 + calm * 0.11;
  float rightInnerBase = (1.0 - smoothstep(-0.56, 0.22, dRightFold)) * flowCalm * 0.92;
  float rightInner = rightInnerBase > 0.0001 ? pow(rightInnerBase, 0.98) : 0.0;

  float rightCurtain = clamp(max(rightOuter * 0.86, rightInner * 0.95), 0.0, 1.0);
  float rightDepthCurve = gauss(dRight + 0.46, 0.42) * smoothstep(-0.65, 0.95, wn.y) * (1.0 - exTr * 0.95);
  float rightPleatWave = sin((wn.x - wn.y * 0.16) * 11.0 - warp.x * 2.2 - 0.6) * 0.5
                       + sin((wn.x - wn.y * 0.06) * 19.0 + warp.x * 2.9 + 0.5) * 0.22;
  float rightPleatMask = smoothstep(0.26, 0.72, rightCurtain);
  float rightBody = clamp(rightCurtain + rightDepthCurve * 0.11 * flowCalm - rightPleatWave * 0.052 * rightPleatMask, 0.0, 1.0);

  float rimRight = max(
    gauss(dRight + 0.04, 0.17) * smoothstep(0.08, 0.65, rightOuter),
    gauss(dRightFold + 0.05, 0.14) * smoothstep(0.14, 0.66, rightInner) * 0.68
  );
  float keyRightMid = gauss(dRight + 0.16, 0.24) * 0.78;
  float keyRightFold = max(0.0, rightPleatWave) * smoothstep(0.55, 0.95, rightBody) * 0.46;
  float keyRight = clamp((keyRightMid + keyRightFold) * flowCalm, 0.0, 1.0);

  float density = clamp(max(leftBody, rightBody), 0.0, 1.0);
  return vec3(density, max(rimLeft, rimRight), clamp(max(keyLeft, keyRight), 0.0, 1.0));
}

// ---------------------------------------------------------------------------
// SHAPE 4: ORIGINAL — exact previous dual corner-crescent studio silk
// ---------------------------------------------------------------------------
vec2 cornerSilkOriginal(vec2 p, vec2 cornerSign, float aspect, float tideEx, float weight, float calmZoom) {
  vec2 q = vec2(p.x * cornerSign.x, p.y * cornerSign.y);
  float pull = tideEx * 0.56 + calmZoom * 0.095;
  vec2 c = q - vec2(-0.52 * aspect - pull * aspect, -0.54 - pull * 0.58);
  float normX = mix(1.0, aspect / 1.55, 0.52);
  vec2 s = vec2(c.x / max(0.62, normX), c.y);
  float angle = 0.56;
  float ca = cos(angle);
  float sa = sin(angle);
  vec2 rot = vec2(s.x * ca - s.y * sa, s.x * sa + s.y * ca);
  rot.y -= rot.x * rot.x * 0.28;
  vec2 radii = vec2(1.04, 0.68);
  float d = length(rot / radii);
  float body = exp(-d * d * 2.05) * weight;
  float foldDist = (d - 0.58) / 0.34;
  float fold = exp(-foldDist * foldDist) * 0.24 * weight * smoothstep(-0.35, 0.55, rot.x + 0.15);
  float core = softLobe(s, vec2(0.02, 0.0), vec2(0.76, 0.66), 0.48, 2.45) * weight;
  float u1 = 1.0 - clamp(body * 0.96, 0.0, 1.0);
  float u2 = 1.0 - clamp(fold, 0.0, 1.0);
  float u3 = 1.0 - clamp(core * 0.72, 0.0, 1.0);
  float density = 1.0 - u1 * u2 * u3;
  float wb = (d - 0.76) / 0.22;
  float waveBand = exp(-(wb * wb)) * smoothstep(0.08, 0.72, density);
  return vec2(clamp(density, 0.0, 1.0), waveBand);
}

vec3 shapeOriginal(vec2 p, vec2 warp, float aspect, float exBl, float exTr, float flowCalm, float calm) {
  vec2 wp = p + warp;
  vec2 bl = cornerSilkOriginal(wp, vec2(1.0, 1.0), aspect, exBl, 1.08 * flowCalm, calm);
  vec2 tr = cornerSilkOriginal(wp, vec2(-1.0, -1.0), aspect, exTr, 0.90 * flowCalm, calm);
  float combined = clamp(max(bl.x, tr.x), 0.0, 1.0);
  float rim = max(bl.y, tr.y);
  float blKey = softLobe(wp, vec2(-0.22 * aspect - exBl * 0.34 * aspect, -0.18 - exBl * 0.24), vec2(0.54, 0.42), 0.54, 2.15);
  float trKey = softLobe(wp, vec2(0.24 * aspect + exTr * 0.34 * aspect, 0.22 + exTr * 0.24), vec2(0.46, 0.36), 0.48, 2.30);
  float keyField = clamp(max(blKey * 0.92, trKey * 0.72) * flowCalm, 0.0, 1.0);
  return vec3(combined, rim, keyField);
}

// ---------------------------------------------------------------------------
// SHAPE 5: ORIGINAL FLUID — exact Original silhouette + flowing multi-directional edges
// ---------------------------------------------------------------------------
vec2 organicEdgeWarp(vec2 p, vec2 baseWarp, vec2 phaseSeed, float t) {
  // Slow ambient drift moving softly both horizontally (left/right) and vertically (up/down)
  vec2 driftA = vec2(sin(t * 0.34 + phaseSeed.x) * 0.14, cos(t * 0.28 + phaseSeed.y) * 0.12);
  vec2 driftB = vec2(cos(t * 0.23 + phaseSeed.y) * 0.10, sin(t * 0.31 + phaseSeed.x) * 0.11);

  float n1 = vnoise(p * 1.10 + phaseSeed + driftA + vec2(1.4, 3.2)) - 0.5;
  float n2 = vnoise(p * 1.10 + phaseSeed + driftB + vec2(4.7, 1.9)) - 0.5;
  vec2 q = p + vec2(n1, n2) * 0.34;
  float n3 = vnoise(q * 2.05 - phaseSeed * 0.7 - driftB + vec2(2.6, 5.1)) - 0.5;
  float n4 = vnoise(q * 2.05 + phaseSeed * 0.6 + driftA + vec2(6.3, 1.2)) - 0.5;
  vec2 billow = vec2(n1, n2) * 0.20 + vec2(n3, n4) * 0.085;

  // Distinct left/right (x) and up/down (y) smooth flowing silk waves
  float flowX = sin(p.y * 2.55 + t * 0.52 + phaseSeed.x + n1 * 2.1) * 0.068
              + cos((p.x + p.y) * 1.65 - t * 0.38 + phaseSeed.y) * 0.032;
  float flowY = cos(p.x * 2.25 - t * 0.44 + phaseSeed.y + n2 * 2.0) * 0.064
              + sin((p.x - p.y) * 1.55 + t * 0.35 + phaseSeed.x) * 0.030;

  return baseWarp * 1.24 + billow + vec2(flowX, flowY);
}

vec3 shapeOriginalFluid(vec2 p, vec2 baseWarp, float aspect, float exBl, float exTr, float flowCalm, float calm, float t) {
  // Start directly from Original's exact geometry, angles, radii & weights —
  // layer distinct horizontal & vertical fluid waves on top so both corners breathe organically.
  vec2 warpBL = organicEdgeWarp(p, baseWarp, vec2(0.0, 0.0), t);
  vec2 warpTR = organicEdgeWarp(p, baseWarp, vec2(3.8, 2.4), t * 0.92 + 1.7);

  vec2 wpBL = p + warpBL;
  vec2 wpTR = p + warpTR;

  vec2 bl = cornerSilkOriginal(wpBL, vec2(1.0, 1.0), aspect, exBl, 1.08 * flowCalm, calm);
  vec2 tr = cornerSilkOriginal(wpTR, vec2(-1.0, -1.0), aspect, exTr, 0.90 * flowCalm, calm);

  // Subtle organic feather modulation drifting softly along the peach/cream boundary
  vec2 featherDrift = vec2(sin(t * 0.29) * 0.25, cos(t * 0.24) * 0.22);
  float featherVarBL = (vnoise(wpBL * 1.75 + featherDrift + vec2(1.2, 4.4)) - 0.5) * 0.14;
  float featherVarTR = (vnoise(wpTR * 1.75 - featherDrift + vec2(5.7, 2.1)) - 0.5) * 0.14;
  float blDens = clamp(bl.x + featherVarBL * smoothstep(0.08, 0.52, bl.x) * (1.0 - smoothstep(0.64, 0.92, bl.x)), 0.0, 1.0);
  float trDens = clamp(tr.x + featherVarTR * smoothstep(0.08, 0.52, tr.x) * (1.0 - smoothstep(0.64, 0.92, tr.x)), 0.0, 1.0);

  float combined = clamp(max(blDens, trDens), 0.0, 1.0);
  float rim = max(bl.y, tr.y);

  // Keep Original's exact key-lamp placement, softly swaying with the fluid silk warp
  float blKey = softLobe(wpBL, vec2(-0.22 * aspect - exBl * 0.34 * aspect, -0.18 - exBl * 0.24), vec2(0.54, 0.42), 0.54, 2.15);
  float trKey = softLobe(wpTR, vec2(0.24 * aspect + exTr * 0.34 * aspect, 0.22 + exTr * 0.24), vec2(0.46, 0.36), 0.48, 2.30);
  float keyField = clamp(max(blKey * 0.92, trKey * 0.72) * flowCalm, 0.0, 1.0);
  return vec3(combined, rim, keyField);
}

// Exact Canvas/Photoshop Overlay & Soft-Light formulas matching OnboardingColumnStage
vec3 blendOverlay(vec3 base, vec3 blend) {
  vec3 low = 2.0 * base * blend;
  vec3 high = 1.0 - 2.0 * (1.0 - base) * (1.0 - blend);
  return mix(low, high, step(vec3(0.5), base));
}

vec3 blendSoftLight(vec3 base, vec3 blend) {
  return (1.0 - 2.0 * blend) * base * base + 2.0 * blend * base;
}

void main() {
  vec2 uv = v_uv;
  if (u_rtl > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  float aspect = max(u_res.x / max(u_res.y, 1.0), 0.5);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 n = (uv - 0.5) * 2.0;
  float ex = clamp(u_exit, 0.0, 1.0);
  float lag = clamp(u_returnLag, 0.0, 1.0);
  float exBl = ex;
  float exTr = clamp(ex + lag * 0.22, 0.0, 1.0);
  float calm = clamp(u_calm, 0.0, 1.0);

  // Calm laminar poured-silk distortion — single continuous graceful flow (zero wiggly noise)
  vec2 warp = silkWarp(p * 1.05 + vec2(ex * -0.18, ex * 0.12));
  float flowCalm = mix(1.0, 0.62, u_flow);

  // Evaluate only active shape weights for smooth fluid morphing & crisp GPU efficiency
  vec3 field = vec3(0.0);
  if (u_shapeWeights.x > 0.001) {
    field += shapeRibbon(n, warp, aspect, exBl, exTr, flowCalm, calm) * u_shapeWeights.x;
  }
  if (u_shapeWeights.y > 0.001) {
    field += shapeHorizon(n, warp, aspect, exBl, exTr, flowCalm, calm) * u_shapeWeights.y;
  }
  if (u_shapeWeights.z > 0.001) {
    field += shapeVeils(n, warp, aspect, exBl, exTr, flowCalm, calm) * u_shapeWeights.z;
  }
  if (u_shapeWeights.w > 0.001) {
    field += shapeOriginal(p, warp, aspect, exBl, exTr, flowCalm, calm) * u_shapeWeights.w;
  }
  if (u_fluidWeight > 0.001) {
    field += shapeOriginalFluid(p, warp, aspect, exBl, exTr, flowCalm, calm, u_time) * u_fluidWeight;
  }

  float origAmt = u_shapeWeights.w;
  float fluidAmt = u_fluidWeight;
  float combined = clamp(field.x, 0.0, 1.0);
  float arrivalRim = field.y * lag * (1.0 - ex * 0.85);
  float keyField = clamp(field.z, 0.0, 1.0);

  // Preserve Original's exact tonal shaping for both Original & Fluid
  float shapeExp = mix(mix(1.04, 1.12, u_light), mix(1.06, 1.18, u_light), clamp(origAmt + fluidAmt, 0.0, 1.0));
  float shaped = combined > 0.0001 ? pow(combined, shapeExp) : 0.0;

  // Smooth dissolve erosion only on exit/return edge (vanishes completely to full rich silk at ex == 0!)
  float erode = smoothstep(ex * 0.54, 1.0, shaped);
  shaped = mix(shaped, erode * (1.0 - ex * 0.98), smoothstep(0.0, 0.92, ex));

  // Perceptually smooth OKLab ramp using exact ball & column studio vermilion DNA
  // Gently expand the rich crimson -> oxblood Velvet transition when Side Veils is active
  float veilAmt = u_shapeWeights.z;
  float toneShift = mix(shaped, shaped > 0.0001 ? pow(shaped, 0.94) : 0.0, veilAmt * u_light);
  vec3 lab = sampleRampLab(toneShift);

  // Warm coral bounce reflection inside the mid-tone sweep (exact ball underside bounce physics)
  float bounceBand = smoothstep(0.36, 0.68, shaped) * (1.0 - smoothstep(0.84, 1.0, shaped)) * (1.0 - ex * 0.85);
  lab = mix(lab, u_bounce, bounceBand * mix(0.24, 0.19, u_light));

  // Velvet deep-edge sculptural bounce so dark crimson zones feel plush & lit (never flat black/brown)
  float deepVelvetMask = smoothstep(0.72, 0.98, shaped) * (1.0 - ex * 0.9) * veilAmt * u_light;
  float outerEdgeBacklight = smoothstep(0.68, 1.0, abs(n.x)) * (0.45 + 0.55 * smoothstep(-0.85, 0.85, -n.y * sign(n.x)));
  float foldGlow = clamp(keyField * 0.65 + outerEdgeBacklight * 0.35, 0.0, 1.0);
  vec3 deepRubyLab = vec3(0.42, 0.155, 0.072);
  lab = mix(lab, deepRubyLab, deepVelvetMask * foldGlow * 0.38);

  // Directional studio key-lamp sheen kissing the inward curved face of the active silk shape
  float keyFadeHigh = mix(1.0 - smoothstep(0.82, 1.0, shaped), 1.0 - smoothstep(0.90, 1.0, shaped) * 0.65, veilAmt);
  float keyMask = keyField * smoothstep(0.20, 0.62, shaped) * keyFadeHigh * (1.0 - ex * 0.85);
  lab = mix(lab, u_keyLamp, clamp(keyMask * mix(0.30, 0.40, u_light), 0.0, 0.46));

  // Delicate luminous cream-peach wave crest leading the advancing drapes during the liquid return
  lab = mix(lab, u_keyLamp, clamp(arrivalRim * 0.42, 0.0, 0.38));

  // Refined OKLab chroma relaxation only when caller explicitly requests calm > 0
  lab.yz *= mix(1.0, 0.84, calm * u_light);

  vec3 col = oklabToSrgb(lab);

  // Original keeps its exact sanctuary mask; Fluid builds on top of that exact opening
  // with organic multi-octave warped edges so it loses the rigid circular feel without turning into blobs.
  vec2 sanctuaryScale = mix(vec2(1.18, 1.02), vec2(1.04, 1.04), u_flow);
  vec2 sanctuaryP = (p + warp * 0.18) * sanctuaryScale;
  float calmExpand = calm * 0.085;
  float origSanctuary = smoothstep(
    mix(0.30, 0.34, u_light) + calmExpand,
    mix(0.78, 0.84, u_light) + calmExpand,
    length(sanctuaryP)
  );
  vec2 fluidEdgeWarp = organicEdgeWarp(p, warp, vec2(1.9, 3.7), u_time * 0.88);
  float fluidEdgeWave =
    (vnoise((p + fluidEdgeWarp) * 1.85 + vec2(3.1 + sin(u_time * 0.26) * 0.22, 0.8 + cos(u_time * 0.22) * 0.20)) - 0.5) * 0.22;
  vec2 fluidSanctuaryP = (p + fluidEdgeWarp * 1.08) * sanctuaryScale;
  float fluidSanctuary = smoothstep(
    mix(0.30, 0.34, u_light) + calmExpand + fluidEdgeWave,
    mix(0.80, 0.88, u_light) + calmExpand + fluidEdgeWave,
    length(fluidSanctuaryP)
  );
  vec3 galleryBase = vec3(250.0 / 255.0, 249.0 / 255.0, 247.0 / 255.0);
  vec3 lightPure = vec3(1.0, 1.0, 1.0);
  vec3 darkBase = vec3(5.0 / 255.0, 2.0 / 255.0, 3.0 / 255.0);
  vec3 targetBase = mix(darkBase, mix(lightPure, galleryBase, ex), u_light);
  float baseInkPresence = smoothstep(0.08, 0.24, shaped);
  float origOrFluidMask = mix(origSanctuary, fluidSanctuary, fluidAmt / max(origAmt + fluidAmt, 0.0001));
  float inkPresence = mix(baseInkPresence, origOrFluidMask, clamp(origAmt + fluidAmt, 0.0, 1.0));
  col = mix(targetBase, col, inkPresence);

  // -------------------------------------------------------------------------
  // NATIVE-RESOLUTION WARM FILM GRAIN + CERAMIC STIPPLE (exact column/ball recipe)
  // Masked strictly to colored surfaces — ZERO grain on spotless pure #FFFFFF center
  // -------------------------------------------------------------------------
  vec4 grainSample = texture2D(u_grain, gl_FragCoord.xy / 256.0);
  vec3 grainRgb = grainSample.rgb;

  float inkStrength = shaped * inkPresence * (1.0 - ex);
  float shadowZone = smoothstep(0.16, 0.72, inkStrength);
  float litZone = smoothstep(0.12, 0.48, inkStrength) * (1.0 - smoothstep(0.82, 1.0, inkStrength) * 0.42);
  float fineZone = smoothstep(0.02, 0.20, inkStrength);

  vec3 overCol = blendOverlay(col, grainRgb);
  col = mix(col, overCol, clamp(shadowZone * 0.24 + fineZone * 0.05, 0.0, 0.28));

  vec3 softCol = blendSoftLight(col, grainRgb);
  col = mix(col, softCol, clamp(litZone * 0.30, 0.0, 0.32));

  float fleckDelta = (grainSample.a - 0.502) * 2.0;
  float fleckMask = smoothstep(0.32, 0.76, inkStrength) * step(0.18, abs(fleckDelta));
  vec3 darkSpeck = vec3(52.0 / 255.0, 0.0, 0.0);
  vec3 lightSpeck = vec3(255.0 / 255.0, 224.0 / 255.0, 206.0 / 255.0);
  col = mix(col, fleckDelta > 0.0 ? lightSpeck : darkSpeck, fleckMask * abs(fleckDelta) * 0.12);

  // Crisp convergence to #FAF9F7 at u_exit == 1.0
  col = mix(col, galleryBase, smoothstep(0.55, 1.0, ex) * u_light);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function shapeToWeights(shape: ThermalShapeId): [number, number, number, number, number] {
  if (shape === 'horizon') return [0, 1, 0, 0, 0];
  if (shape === 'veils') return [0, 0, 1, 0, 0];
  if (shape === 'original') return [0, 0, 0, 1, 0];
  if (shape === 'fluid') return [0, 0, 0, 0, 1];
  return [1, 0, 0, 0, 0];
}

export const ThermalGradientCanvas: React.FC<ThermalGradientCanvasProps> = ({
  stageMode,
  variant = 'light',
  dir,
  paused = false,
  exiting = false,
  returning = false,
  returnTargetExit = 0.0,
  calmChroma = 0,
  shape,
  onExitComplete,
  className = '',
}) => {
  const sharedShape = useThermalShape();
  const activeShape = shape ?? sharedShape;
  const initialWeights = shapeToWeights(activeShape);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startOrSyncRef = useRef<(() => void) | null>(null);
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;
  const initialLight = variant === 'light' ? 1 : 0;
  const clampedReturnTarget = Math.max(0, Math.min(1, returnTargetExit));
  const clampedCalmTarget = Math.max(0, Math.min(1, calmChroma));
  const stateRef = useRef({
    stageMode,
    variant,
    dir,
    paused,
    exiting,
    returning,
    returnTargetExit: clampedReturnTarget,
    returnStartExit: exiting ? 1 : 0,
    returnElapsedSec: 0,
    returnLag: 0,
    exitElapsedSec: exiting && !returning ? 2.0 : 0,
    exitMix: returning ? clampedReturnTarget : exiting ? 1 : 0,
    exitNotified: exiting && !returning,
    currentCalm: clampedCalmTarget,
    targetCalm: clampedCalmTarget,
    currentFlow: stageMode === 'flow' ? 1 : 0,
    targetFlow: stageMode === 'flow' ? 1 : 0,
    currentLight: initialLight,
    targetLight: initialLight,
    currentShape: [initialWeights[0], initialWeights[1], initialWeights[2], initialWeights[3], initialWeights[4]] as [number, number, number, number, number],
    targetShape: [initialWeights[0], initialWeights[1], initialWeights[2], initialWeights[3], initialWeights[4]] as [number, number, number, number, number],
    timeSec: 0,
  });

  useEffect(() => {
    const s = stateRef.current;
    const wasExiting = s.exiting;
    const wasReturning = s.returning;
    s.stageMode = stageMode;
    s.variant = variant;
    s.dir = dir;
    s.paused = paused;
    s.exiting = exiting;
    s.returning = returning;
    s.returnTargetExit = Math.max(0, Math.min(1, returnTargetExit));
    s.targetCalm = Math.max(0, Math.min(1, calmChroma));
    s.targetShape = shapeToWeights(activeShape);

    if (returning && !wasReturning) {
      // Preserve current exitMix (1.0 when re-awakening from Onboarding) so drapes sweep straight back in!
      s.returnStartExit = Math.max(s.returnTargetExit, s.exitMix);
      s.returnElapsedSec = 0;
      s.returnLag = 0;
      s.exitNotified = false;
    } else if (!returning && wasReturning) {
      s.returnLag = 0;
      if (exiting) {
        s.exitElapsedSec = 0;
        s.exitMix = 0;
        s.exitNotified = false;
      }
    } else if (!returning && exiting !== wasExiting) {
      s.exitElapsedSec = 0;
      s.exitMix = 0;
      s.exitNotified = false;
    }
    s.targetFlow = stageMode === 'flow' ? 1 : 0;
    s.targetLight = variant === 'light' ? 1 : 0;
    startOrSyncRef.current?.();
  }, [stageMode, variant, dir, paused, exiting, returning, returnTargetExit, calmChroma, activeShape]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    if (!vs) return;

    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!fs) {
      gl.deleteShader(vs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    // Upload crisp 1:1 native-pixel 256×256 warm analog grain + ceramic fleck texture
    const grainCanvas = buildGrainTextureCanvas();
    const grainTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, grainTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, grainCanvas);
    gl.uniform1i(gl.getUniformLocation(program, 'u_grain'), 0);

    const uRes = gl.getUniformLocation(program, 'u_res');
    const uFlow = gl.getUniformLocation(program, 'u_flow');
    const uLight = gl.getUniformLocation(program, 'u_light');
    const uRtl = gl.getUniformLocation(program, 'u_rtl');
    const uExit = gl.getUniformLocation(program, 'u_exit');
    const uCalm = gl.getUniformLocation(program, 'u_calm');
    const uReturnLag = gl.getUniformLocation(program, 'u_returnLag');
    const uShapeWeights = gl.getUniformLocation(program, 'u_shapeWeights');
    const uFluidWeight = gl.getUniformLocation(program, 'u_fluidWeight');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uKeyLamp = gl.getUniformLocation(program, 'u_keyLamp');
    const uBounce = gl.getUniformLocation(program, 'u_bounce');

    const uLabs = [
      gl.getUniformLocation(program, 'u_l0'),
      gl.getUniformLocation(program, 'u_l1'),
      gl.getUniformLocation(program, 'u_l2'),
      gl.getUniformLocation(program, 'u_l3'),
      gl.getUniformLocation(program, 'u_l4'),
      gl.getUniformLocation(program, 'u_l5'),
      gl.getUniformLocation(program, 'u_l6'),
      gl.getUniformLocation(program, 'u_l7'),
    ];
    let lastAppliedLight = -1;
    const applyPaletteMix = (lightMix: number) => {
      if (lightMix === lastAppliedLight) return;
      lastAppliedLight = lightMix;
      for (let i = 0; i < 8; i++) {
        const d = GARNET_LAB_STOPS[i];
        const l = LIGHT_LAB_STOPS[i];
        gl.uniform3f(
          uLabs[i],
          d[0] + (l[0] - d[0]) * lightMix,
          d[1] + (l[1] - d[1]) * lightMix,
          d[2] + (l[2] - d[2]) * lightMix
        );
      }
      gl.uniform3f(
        uKeyLamp,
        DARK_KEY_LAB[0] + (LIGHT_KEY_LAB[0] - DARK_KEY_LAB[0]) * lightMix,
        DARK_KEY_LAB[1] + (LIGHT_KEY_LAB[1] - DARK_KEY_LAB[1]) * lightMix,
        DARK_KEY_LAB[2] + (LIGHT_KEY_LAB[2] - DARK_KEY_LAB[2]) * lightMix
      );
      gl.uniform3f(
        uBounce,
        DARK_BOUNCE_LAB[0] + (LIGHT_BOUNCE_LAB[0] - DARK_BOUNCE_LAB[0]) * lightMix,
        DARK_BOUNCE_LAB[1] + (LIGHT_BOUNCE_LAB[1] - DARK_BOUNCE_LAB[1]) * lightMix,
        DARK_BOUNCE_LAB[2] + (LIGHT_BOUNCE_LAB[2] - DARK_BOUNCE_LAB[2]) * lightMix
      );
    };
    applyPaletteMix(stateRef.current.currentLight);

    gl.uniform4f(gl.getUniformLocation(program, 'u_t0'), 0.0, 0.18, 0.34, 0.50);
    gl.uniform4f(gl.getUniformLocation(program, 'u_t1'), 0.65, 0.79, 0.90, 1.0);

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const isStaticMode = (): boolean => {
      const attrOff =
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-atr-motion') === 'off';
      return attrOff || Boolean(mq && mq.matches);
    };

    const isCurtainActive = (): boolean =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-atr-curtain') === 'active';

    const isRtlActive = (): boolean => {
      const s = stateRef.current;
      const docRtl =
        typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
      return s.dir === 'rtl' || (!s.dir && docRtl);
    };

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      // Native DPR resolution (capped cleanly) so film grain & ceramic stipple match the crispness of the ball & columns
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.max(320, Math.min(2200, Math.round(rect.width * dpr)));
      const h = Math.max(200, Math.min(1400, Math.round(rect.height * dpr)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    let disposed = false;
    let rafId = 0;
    let lastTickMs = performance.now();

    const drawFrame = () => {
      if (disposed) return;
      const s = stateRef.current;
      const rtl = isRtlActive();

      applyPaletteMix(s.currentLight);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uFlow, s.currentFlow);
      gl.uniform1f(uLight, s.currentLight);
      gl.uniform1f(uRtl, rtl ? 1.0 : 0.0);
      gl.uniform1f(uExit, s.exitMix);
      gl.uniform1f(uCalm, s.currentCalm);
      gl.uniform1f(uReturnLag, s.returnLag);
      gl.uniform4f(uShapeWeights, s.currentShape[0], s.currentShape[1], s.currentShape[2], s.currentShape[3]);
      gl.uniform1f(uFluidWeight, s.currentShape[4]);
      gl.uniform1f(uTime, s.timeSec);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    // Only animates during transitions (stageMode, variant, or exiting) — stops completely at rest (0% idle CPU/GPU)
    const tick = (now: number) => {
      if (disposed || document.hidden || isCurtainActive() || stateRef.current.paused) {
        rafId = 0;
        return;
      }

      const s = stateRef.current;
      const dtSec = Math.max(0, Math.min(0.06, (now - lastTickMs) * 0.001));
      lastTickMs = now;
      let needsMoreFrames = false;

      if (s.returning) {
        if (s.exitMix > s.returnTargetExit + 0.0005 || s.returnElapsedSec < 2.75) {
          s.returnElapsedSec += dtSec;
          // 0.38s poise delay so the ball breaks free & accelerates before warm silk begins flowing inward
          const raw = Math.max(0, Math.min(1, (s.returnElapsedSec - 0.38) / 2.35));
          const eased = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
          s.exitMix =
            raw >= 1
              ? s.returnTargetExit
              : s.returnStartExit + (s.returnTargetExit - s.returnStartExit) * eased;
          // Silky leading-BL / trailing-TR arc + luminous leading crest that dissolves cleanly at rest
          s.returnLag = raw <= 0 || raw >= 1 ? 0 : Math.pow(Math.sin(raw * Math.PI), 0.85);
          needsMoreFrames = raw < 1 || s.exitMix > s.returnTargetExit + 0.0005;
        } else {
          s.exitMix = s.returnTargetExit;
          s.returnLag = 0;
        }
      } else if (s.exiting && s.exitMix < 1) {
        s.returnLag = 0;
        s.exitElapsedSec += dtSec;
        const raw = Math.max(0, Math.min(1, (s.exitElapsedSec - 0.36) / 1.38));
        const eased = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
        s.exitMix = raw >= 1 ? 1 : eased;
        if (s.exitMix >= 1 && !s.exitNotified) {
          s.exitNotified = true;
          drawFrame();
          rafId = 0;
          onExitCompleteRef.current?.();
          return;
        }
        needsMoreFrames = true;
      }

      const calmDiff = s.targetCalm - s.currentCalm;
      if (Math.abs(calmDiff) < 0.002) {
        s.currentCalm = s.targetCalm;
      } else {
        s.currentCalm += calmDiff * 0.08;
        needsMoreFrames = true;
      }

      const flowDiff = s.targetFlow - s.currentFlow;
      if (Math.abs(flowDiff) < 0.002) {
        s.currentFlow = s.targetFlow;
      } else {
        s.currentFlow += flowDiff * 0.1;
        needsMoreFrames = true;
      }

      const lightDiff = s.targetLight - s.currentLight;
      if (Math.abs(lightDiff) < 0.002) {
        s.currentLight = s.targetLight;
      } else {
        s.currentLight += lightDiff * 0.12;
        needsMoreFrames = true;
      }

      const shapeBlend = 1 - Math.exp(-dtSec * 7.5);
      let shapeSum = 0;
      for (let i = 0; i < 5; i++) {
        const diff = s.targetShape[i] - s.currentShape[i];
        if (Math.abs(diff) < 0.002) {
          s.currentShape[i] = s.targetShape[i];
        } else {
          s.currentShape[i] += diff * shapeBlend;
          needsMoreFrames = true;
        }
        shapeSum += s.currentShape[i];
      }
      if (shapeSum > 0.0001) {
        s.currentShape[0] /= shapeSum;
        s.currentShape[1] /= shapeSum;
        s.currentShape[2] /= shapeSum;
        s.currentShape[3] /= shapeSum;
        s.currentShape[4] /= shapeSum;
      }

      // Advance calm ambient liquid drift ONLY while Fluid shape is active (0% idle cost otherwise)
      if (!isStaticMode() && s.currentShape[4] > 0.002 && s.exitMix < 0.99) {
        s.timeSec += dtSec;
        needsMoreFrames = true;
      }

      drawFrame();

      if (needsMoreFrames) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startOrSync = () => {
      if (disposed) return;
      const s = stateRef.current;
      if (s.paused) {
        stopLoop();
        return;
      }

      if (isStaticMode()) {
        stopLoop();
        s.currentFlow = s.targetFlow;
        s.currentLight = s.targetLight;
        s.currentCalm = s.targetCalm;
        s.currentShape = [s.targetShape[0], s.targetShape[1], s.targetShape[2], s.targetShape[3], s.targetShape[4]];
        s.returnLag = 0;
        if (s.returning) {
          s.exitMix = s.returnTargetExit;
        } else if (s.exiting && s.exitMix < 1) {
          s.exitMix = 1;
          if (!s.exitNotified) {
            s.exitNotified = true;
            drawFrame();
            onExitCompleteRef.current?.();
            return;
          }
        }
        drawFrame();
        return;
      }

      const shapeNeedsTransition =
        Math.abs(s.targetShape[0] - s.currentShape[0]) >= 0.002 ||
        Math.abs(s.targetShape[1] - s.currentShape[1]) >= 0.002 ||
        Math.abs(s.targetShape[2] - s.currentShape[2]) >= 0.002 ||
        Math.abs(s.targetShape[3] - s.currentShape[3]) >= 0.002 ||
        Math.abs(s.targetShape[4] - s.currentShape[4]) >= 0.002;

      const fluidActive = s.currentShape[4] > 0.002 && s.exitMix < 0.99;

      const needsTransition =
        Math.abs(s.targetFlow - s.currentFlow) >= 0.002 ||
        Math.abs(s.targetLight - s.currentLight) >= 0.002 ||
        Math.abs(s.targetCalm - s.currentCalm) >= 0.002 ||
        shapeNeedsTransition ||
        fluidActive ||
        (s.returning && s.exitMix > s.returnTargetExit + 0.0005) ||
        (!s.returning && s.exiting && s.exitMix < 1);

      if (!needsTransition || document.hidden || isCurtainActive()) {
        stopLoop();
        drawFrame();
        return;
      }

      if (!rafId) {
        lastTickMs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    startOrSyncRef.current = startOrSync;

    const onResize = () => {
      if (disposed || stateRef.current.paused) return;
      resizeCanvas();
      drawFrame();
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startOrSync();
      }
    };

    const onMotionChange = () => {
      startOrSync();
    };

    resizeCanvas();
    stateRef.current.currentFlow = stateRef.current.targetFlow;
    stateRef.current.currentLight = stateRef.current.targetLight;
    drawFrame();

    startOrSync();

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onMotionChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onMotionChange);
      }
    }

    const observer = new MutationObserver(() => {
      startOrSync();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-atr-motion', 'dir', 'data-atr-curtain'],
    });

    return () => {
      disposed = true;
      startOrSyncRef.current = null;
      stopLoop();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', onMotionChange);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(onMotionChange);
        }
      }
      observer.disconnect();
      gl.deleteTexture(grainTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  const isLight = variant === 'light';
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`onboarding-layer-thermal ${className}`}
      style={{
        backgroundColor: isLight ? LIGHT_BASE : GARNET_BASE,
        backgroundImage: isLight ? LIGHT_FALLBACK_CSS : GARNET_FALLBACK_CSS,
      }}
    />
  );
};
