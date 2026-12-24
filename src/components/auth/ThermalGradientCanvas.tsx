import React, { useEffect, useRef } from 'react';

export interface ThermalGradientCanvasProps {
  stageMode: 'auth' | 'flow';
  variant?: 'dark' | 'light';
  dir?: 'ltr' | 'rtl';
  paused?: boolean;
  /** Smoothly dissolves the orange silk organically into gallery #FAF9F7 (used when leaving Auth into Onboarding) */
  exiting?: boolean;
  /** Fires once the shader exit reaches pure #FAF9F7 so host can safely pause WebGL */
  onExitComplete?: () => void;
  className?: string;
}

const GARNET_BASE = '#050203';
const GARNET_FALLBACK_CSS =
  'radial-gradient(ellipse 64% 58% at 2% 96%, rgba(244, 81, 30, 0.48) 0%, rgba(168, 26, 18, 0.42) 26%, rgba(77, 8, 18, 0.54) 50%, rgba(18, 3, 6, 0.82) 74%, rgba(5, 2, 3, 0) 94%), radial-gradient(ellipse 58% 52% at 98% 4%, rgba(214, 47, 16, 0.36) 0%, rgba(124, 14, 22, 0.36) 28%, rgba(43, 6, 12, 0.46) 54%, rgba(5, 2, 3, 0) 86%), #050203';

const LIGHT_BASE = '#FFFFFF';
const LIGHT_FALLBACK_CSS =
  'radial-gradient(ellipse 60% 54% at 2% 98%, rgba(230, 74, 25, 0.44) 0%, rgba(255, 150, 102, 0.32) 28%, rgba(255, 228, 212, 0.38) 54%, rgba(255, 255, 255, 0) 82%), radial-gradient(ellipse 54% 48% at 98% 2%, rgba(245, 102, 52, 0.36) 0%, rgba(255, 195, 160, 0.28) 32%, rgba(255, 246, 240, 0.34) 56%, rgba(255, 255, 255, 0) 82%), #FFFFFF';

// Finalized Garnet Palette (8 stops, normalized sRGB)
const GARNET_STOPS: ReadonlyArray<readonly [number, number, number]> = [
  [5 / 255, 2 / 255, 3 / 255],       // 0.00 #050203 Velvet Obsidian
  [18 / 255, 3 / 255, 6 / 255],      // 0.16 #120306 Deep Black Cherry
  [43 / 255, 6 / 255, 12 / 255],     // 0.30 #2B060C Smoked Garnet
  [77 / 255, 8 / 255, 18 / 255],     // 0.44 #4D0812 Oxblood Velvet
  [124 / 255, 14 / 255, 22 / 255],   // 0.58 #7C0E16 Deep Ruby
  [168 / 255, 26 / 255, 18 / 255],   // 0.72 #A81A12 Rich Carmine
  [214 / 255, 47 / 255, 16 / 255],   // 0.86 #D62F10 Crimson-Vermilion
  [244 / 255, 81 / 255, 30 / 255],   // 1.00 #F4511E Atrium Flame Orange
];

// Luminous Pure-White Light Palette (8 stops, normalized sRGB — zero muddy dark reds)
const LIGHT_STOPS: ReadonlyArray<readonly [number, number, number]> = [
  [255 / 255, 255 / 255, 255 / 255], // 0.00 #FFFFFF Pure White Sanctuary
  [255 / 255, 255 / 255, 255 / 255], // 0.16 #FFFFFF Crisp White Interior Hold
  [255 / 255, 246 / 255, 240 / 255], // 0.30 #FFF6F0 Warm Porcelain Blush
  [255 / 255, 228 / 255, 212 / 255], // 0.44 #FFE4D4 Airy Peach Silk
  [255 / 255, 195 / 255, 160 / 255], // 0.58 #FFC3A0 Soft Sunlit Apricot
  [255 / 255, 150 / 255, 102 / 255], // 0.72 #FF9666 Warm Tangerine Glow
  [245 / 255, 102 / 255, 52 / 255],  // 0.86 #F56634 Vivid Vermilion-Coral
  [230 / 255, 74 / 255, 25 / 255],   // 1.00 #E64A19 Atrium Flame Orange Crest
];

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
uniform float u_time;
uniform float u_flow;      // 0.0 = auth split, 1.0 = centered onboarding flow
uniform float u_light;     // 0.0 = obsidian dark garnet, 1.0 = pure white luminous silk
uniform float u_rtl;       // 0.0 = ltr, 1.0 = rtl
uniform float u_exit;      // 0.0 = full live auth silk, 1.0 = heat haze parted & dissolved into #FAF9F7
uniform vec2 u_pointer;    // normalized [0..1] damped pointer position (y flipped so 0=bottom, 1=top)
uniform float u_ptrActive; // 0.0..1.0 subtle pointer influence strength

uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;
uniform vec3 u_c5;
uniform vec3 u_c6;
uniform vec3 u_c7;
uniform vec4 u_t0; // (0.00, 0.16, 0.30, 0.44)
uniform vec4 u_t1; // (0.58, 0.72, 0.86, 1.00)

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.56;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  v += a * vnoise(p);
  p = rot * p * 1.92 + vec2(1.7, 9.2);
  v += (a * 0.48) * vnoise(p);
  return v;
}

// Fast analytic silk warp (2 vnoise samples instead of 8 fbm calls — ~16x faster)
vec2 fastWarp(vec2 p, float t) {
  float wx = vnoise(p + vec2(t * 0.24, -t * 0.18));
  float wy = vnoise(p + vec2(3.7 - t * 0.20, 5.2 + t * 0.26));
  return vec2(wx - 0.5, wy - 0.5);
}

// Perceptual sRGB <-> OKLab transforms (Björn Ottosson)
vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

vec3 linearSrgbToOklab(vec3 c) {
  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  float l_ = pow(max(l, 0.0), 1.0 / 3.0);
  float m_ = pow(max(m, 0.0), 1.0 / 3.0);
  float s_ = pow(max(s, 0.0), 1.0 / 3.0);
  return vec3(
    0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
  );
}

vec3 oklabToLinearSrgb(vec3 lab) {
  float l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  float l = l_ * l_ * l_;
  float m = m_ * m_ * m_;
  float s = s_ * s_ * s_;
  return vec3(
     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
}

vec3 sampleRampOklab(float t) {
  float x = clamp(t, 0.0, 1.0);
  vec3 lab = linearSrgbToOklab(srgbToLinear(u_c0));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c1)), smoothstep(u_t0.x, u_t0.y, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c2)), smoothstep(u_t0.y, u_t0.z, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c3)), smoothstep(u_t0.z, u_t0.w, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c4)), smoothstep(u_t0.w, u_t1.x, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c5)), smoothstep(u_t1.x, u_t1.y, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c6)), smoothstep(u_t1.y, u_t1.z, x));
  lab = mix(lab, linearSrgbToOklab(srgbToLinear(u_c7)), smoothstep(u_t1.z, u_t1.w, x));
  return clamp(linearToSrgb(oklabToLinearSrgb(lab)), 0.0, 1.0);
}

// Dual volumetric border-hugging heat planes: x = velvet back wash, y = curling silk front ribbons
vec2 evalHeatPlanes(vec2 p, vec2 uv, float aspect, float t) {
  // Subtle damped pointer pull along nearest border (calm ferrofluid feel)
  vec2 ptrUv = u_pointer;
  if (u_rtl > 0.5) {
    ptrUv.x = 1.0 - ptrUv.x;
  }
  vec2 ptrP = vec2((ptrUv.x - 0.5) * aspect, ptrUv.y - 0.5);
  vec2 toPtr = ptrP - p;
  float ptrPull = exp(-dot(toPtr, toPtr) * 3.1) * 0.045 * u_ptrActive;
  vec2 pp = p - toPtr * ptrPull;

  // Back plane: broader, slower domain-warped atmosphere
  vec2 backWarp = fastWarp(pp * 1.02, t);
  vec2 bp = pp + backWarp * 0.52;

  // Front plane: smooth two-stage silk warp (fraction of curl2D cost, identical silky look)
  vec2 warpA = fastWarp(pp * 0.92, t * 0.92);
  vec2 warpB = fastWarp(pp * 1.38 + warpA * 0.65 + vec2(2.3, 6.1), -t * 0.78);
  vec2 fp = pp + clamp(warpA * 0.30 + warpB * 0.16, vec2(-0.55), vec2(0.55));

  // Border-anchored coordinates (keeps center workspace deeply obsidian & crisp)
  vec2 mainCenterAuth = vec2(-0.56 * aspect, -0.34);
  vec2 rimSideAuth    = vec2(-0.58 * aspect,  0.22);
  vec2 lobeOppAuth    = vec2( 0.56 * aspect,  0.46);
  vec2 bottomKissAuth = vec2( 0.14 * aspect, -0.62);
  vec2 calmCenterAuth = vec2( 0.18 * aspect, -0.02);

  vec2 mainCenterFlow = vec2( 0.54 * aspect, -0.40);
  vec2 rimSideFlow    = vec2( 0.58 * aspect,  0.34);
  vec2 lobeOppFlow    = vec2(-0.54 * aspect,  0.40);
  vec2 bottomKissFlow = vec2(-0.32 * aspect, -0.60);
  vec2 calmCenterFlow = vec2( 0.00 * aspect,  0.04);

  vec2 mainC = mix(mainCenterAuth, mainCenterFlow, u_flow);
  vec2 sideC = mix(rimSideAuth,    rimSideFlow,    u_flow);
  vec2 oppC  = mix(lobeOppAuth,    lobeOppFlow,    u_flow);
  vec2 botC  = mix(bottomKissAuth, bottomKissFlow, u_flow);
  vec2 calmC = mix(calmCenterAuth, calmCenterFlow, u_flow);

  // Cinematic exit: part the silk gently outward & upward away from the dropping camera
  float ex = clamp(u_exit, 0.0, 1.0);
  mainC += vec2(-0.16 * aspect,  0.14) * ex;
  sideC += vec2(-0.22 * aspect,  0.22) * ex;
  oppC  += vec2( 0.28 * aspect,  0.24) * ex;
  botC  += vec2(-0.18 * aspect, -0.22) * ex;

  // Slow perimeter drift
  mainC += vec2(sin(t * 0.85) * 0.055, cos(t * 0.68) * 0.045);
  oppC  += vec2(cos(t * 0.58) * 0.060, sin(t * 0.76) * 0.040);
  sideC += vec2(sin(t * 0.52) * 0.030, cos(t * 0.64) * 0.055);

  // Back plane velvet wash (softer & wider, deeper shadows)
  float bMain = length((bp - mainC) * vec2(0.70, 0.88));
  float bSide = length((bp - sideC) * vec2(0.88, 0.74));
  float bOpp  = length((bp - oppC)  * vec2(0.78, 0.94));
  float bBot  = length((bp - botC)  * vec2(0.58, 1.15));
  float bCalm = length((p  - calmC) * vec2(0.80, 0.96));

  float edgeMask = smoothstep(0.16, 0.92, length((uv - 0.5) * vec2(1.42, 1.38)));

  float backHeat = 0.0;
  backHeat += exp(-bMain * bMain * 1.72) * 0.62;
  backHeat += exp(-bSide * bSide * 2.15) * 0.36;
  backHeat += exp(-bOpp  * bOpp  * 1.98) * 0.48;
  backHeat += exp(-bBot  * bBot  * 2.45) * 0.28;
  backHeat += (fbm(pp * 0.85 + backWarp * 0.7 + vec2(-t * 0.14, t * 0.10)) - 0.32) * mix(0.08, 0.22, edgeMask);
  backHeat -= exp(-bCalm * bCalm * 2.40) * 0.34;

  // Front plane curling silk ribbons (tighter to borders, higher chroma definition)
  float fMain = length((fp - mainC) * vec2(0.84, 1.02));
  float fSide = length((fp - sideC) * vec2(1.04, 0.84));
  float fOpp  = length((fp - oppC)  * vec2(0.92, 1.10));
  float fBot  = length((fp - botC)  * vec2(0.68, 1.34));
  float fCalm = length((p  - calmC) * vec2(0.86, 1.04));

  float frontHeat = 0.0;
  frontHeat += exp(-fMain * fMain * 2.18) * 0.92;
  frontHeat += exp(-fSide * fSide * 2.85) * 0.52;
  frontHeat += exp(-fOpp  * fOpp  * 2.48) * 0.68;
  frontHeat += exp(-fBot  * fBot  * 3.05) * 0.38;
  frontHeat += (fbm(fp * 1.18 + vec2(t * 0.18, -t * 0.14)) - 0.38) * mix(0.06, 0.24, edgeMask);
  frontHeat -= exp(-fCalm * fCalm * 2.85) * 0.38;

  return vec2(clamp(backHeat, 0.0, 0.72), clamp(frontHeat, 0.0, 1.0));
}

void main() {
  vec2 uv = v_uv;
  if (u_rtl > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  float aspect = max(u_res.x / max(u_res.y, 1.0), 0.5);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float t = u_time * 0.095;

  // Dual volumetric planes (slightly steeper falloff in light mode keeps white interior ultra-clean)
  vec2 planes = evalHeatPlanes(p, uv, aspect, t);
  float tBack = pow(max(planes.x, 0.0), mix(1.12, 1.42, u_light));
  float tFront = pow(max(planes.y, 0.0), mix(1.06, 1.28, u_light));

  // Heat-haze curl erosion during exit: soft outer curls evaporate first, hot vermilion curls linger last
  float ex = clamp(u_exit, 0.0, 1.0);
  float erodeMask = smoothstep(ex * 0.62, 1.0, tFront);
  tFront = mix(tFront, erodeMask * (1.0 - ex * 0.96), ex);
  tBack *= (1.0 - ex * 0.94);

  // Single-pass satin crest sheen derived directly from front/back plane delta (3x faster than finite-diff)
  float crestDelta = clamp((tFront - tBack * 0.72) * 1.45, 0.0, 1.0);
  float sheenBand = smoothstep(0.18, 0.58, tFront) * (1.0 - smoothstep(0.76, 0.98, tFront));
  float satinSheen = crestDelta * sheenBand * 0.14 * (1.0 - ex * 0.9);

  // Composite velvet back wash + curling foreground ribbons
  float tCombined = clamp(max(tBack * 0.92, tFront) + satinSheen * 0.45, 0.0, 1.0);
  vec3 colBack = sampleRampOklab(tBack * 0.85);
  vec3 colFront = sampleRampOklab(tCombined);
  float frontAlpha = smoothstep(0.02, 0.62, tFront);
  vec3 col = mix(colBack, colFront, mix(0.32, 1.0, frontAlpha));

  // Subtle satin glint capped strictly at Atrium orange crest
  col = mix(col, u_c7, satinSheen * mix(0.42, 0.24, u_light));

  // Calm core protection (matte OLED in dark mode; vast crisp pure-white space in light mode)
  vec2 coreCenter = mix(vec2(0.18 * aspect, -0.02), vec2(0.0, 0.04), u_flow);
  float coreCalm = smoothstep(
    mix(0.0, 0.22, u_light),
    mix(0.72, 0.90, u_light),
    length((p - coreCenter) * vec2(0.78, 0.96))
  );
  // Seamless base transition from pure #FFFFFF auth canvas -> gallery #FAF9F7 on exit
  vec3 galleryBase = vec3(250.0 / 255.0, 249.0 / 255.0, 247.0 / 255.0);
  vec3 targetBase = mix(u_c0, galleryBase, ex * u_light);
  col = mix(targetBase, col, mix(mix(0.74, 0.08, u_light), 1.0, coreCalm));
  // Soft tail wash ensuring pixel-perfect convergence to galleryBase at u_exit == 1.0
  col = mix(col, galleryBase, smoothstep(0.50, 1.0, ex) * u_light);

  // Adaptive fine cinema micro-dither (stronger in dark shadows; feather-soft on pure white)
  float n1 = hash21(gl_FragCoord.xy + fract(u_time) * 13.7);
  float n2 = hash21(gl_FragCoord.xy * 1.37 + 91.7);
  float darkDither = mix(2.15, 1.25, smoothstep(0.0, 0.34, tCombined));
  float lightDither = mix(0.0, 0.95, smoothstep(0.04, 0.42, tCombined));
  float shadowBoost = mix(darkDither, lightDither, u_light) * (1.0 - ex * 0.85);
  float dither = (n1 + n2 - 1.0) * (shadowBoost / 255.0);
  col = clamp(col + dither, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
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

export const ThermalGradientCanvas: React.FC<ThermalGradientCanvasProps> = ({
  stageMode,
  variant = 'light',
  dir,
  paused = false,
  exiting = false,
  onExitComplete,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startOrSyncRef = useRef<(() => void) | null>(null);
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;
  const initialLight = variant === 'light' ? 1 : 0;
  const stateRef = useRef({
    stageMode,
    variant,
    dir,
    paused,
    exiting,
    exitElapsedSec: exiting ? 2.0 : 0,
    exitMix: exiting ? 1 : 0,
    exitNotified: exiting,
    currentFlow: stageMode === 'flow' ? 1 : 0,
    targetFlow: stageMode === 'flow' ? 1 : 0,
    currentLight: initialLight,
    targetLight: initialLight,
    ptrTargetX: 0.5,
    ptrTargetY: 0.5,
    ptrX: 0.5,
    ptrY: 0.5,
    ptrTargetActive: 0,
    ptrActive: 0,
  });

  useEffect(() => {
    const s = stateRef.current;
    const wasExiting = s.exiting;
    s.stageMode = stageMode;
    s.variant = variant;
    s.dir = dir;
    s.paused = paused;
    s.exiting = exiting;
    if (!exiting && wasExiting) {
      // Returning to Auth: snap immediately back to blazing full silk behind the curtain
      s.exitElapsedSec = 0;
      s.exitMix = 0;
      s.exitNotified = false;
    } else if (exiting && !wasExiting) {
      s.exitElapsedSec = 0;
      s.exitMix = 0;
      s.exitNotified = false;
    }
    s.targetFlow = stageMode === 'flow' ? 1 : 0;
    s.targetLight = variant === 'light' ? 1 : 0;
    startOrSyncRef.current?.();
  }, [stageMode, variant, dir, paused, exiting]);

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

    const uRes = gl.getUniformLocation(program, 'u_res');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uFlow = gl.getUniformLocation(program, 'u_flow');
    const uLight = gl.getUniformLocation(program, 'u_light');
    const uRtl = gl.getUniformLocation(program, 'u_rtl');
    const uExit = gl.getUniformLocation(program, 'u_exit');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');
    const uPtrActive = gl.getUniformLocation(program, 'u_ptrActive');

    const uColors = [
      gl.getUniformLocation(program, 'u_c0'),
      gl.getUniformLocation(program, 'u_c1'),
      gl.getUniformLocation(program, 'u_c2'),
      gl.getUniformLocation(program, 'u_c3'),
      gl.getUniformLocation(program, 'u_c4'),
      gl.getUniformLocation(program, 'u_c5'),
      gl.getUniformLocation(program, 'u_c6'),
      gl.getUniformLocation(program, 'u_c7'),
    ];
    const applyPaletteMix = (lightMix: number) => {
      for (let i = 0; i < 8; i++) {
        const d = GARNET_STOPS[i];
        const l = LIGHT_STOPS[i];
        gl.uniform3f(
          uColors[i],
          d[0] + (l[0] - d[0]) * lightMix,
          d[1] + (l[1] - d[1]) * lightMix,
          d[2] + (l[2] - d[2]) * lightMix
        );
      }
    };
    applyPaletteMix(stateRef.current.currentLight);

    gl.uniform4f(gl.getUniformLocation(program, 'u_t0'), 0.0, 0.16, 0.3, 0.44);
    gl.uniform4f(gl.getUniformLocation(program, 'u_t1'), 0.58, 0.72, 0.86, 1.0);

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
      // Bilinear-optimal low-res atmospheric buffer (~3x fewer pixels, even smoother silk falloff)
      const w = Math.max(160, Math.min(260, Math.round(rect.width * 0.18)));
      const h = Math.max(100, Math.min(170, Math.round(rect.height * 0.18)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    let disposed = false;
    let rafId = 0;
    let pollInterval = 0;
    let startTime = performance.now() - 2400;
    let lastDraw = 0;
    let hasStartedLoop = false;
    let lastStaticFlow = stateRef.current.targetFlow;
    let lastStaticLight = stateRef.current.targetLight;
    let lastStaticRtl = isRtlActive();

    const drawFrame = (elapsedSec: number) => {
      if (disposed) return;
      const s = stateRef.current;
      const staticMode = isStaticMode();
      const rtl = isRtlActive();

      applyPaletteMix(s.currentLight);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform1f(uFlow, s.currentFlow);
      gl.uniform1f(uLight, s.currentLight);
      gl.uniform1f(uRtl, rtl ? 1.0 : 0.0);
      gl.uniform1f(uExit, s.exitMix);
      gl.uniform2f(uPointer, s.ptrX, s.ptrY);
      gl.uniform1f(uPtrActive, staticMode ? 0.0 : s.ptrActive * (1.0 - s.exitMix));
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      lastStaticFlow = s.currentFlow;
      lastStaticLight = s.currentLight;
      lastStaticRtl = rtl;
    };

    let lastTickMs = performance.now();

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const stopPoll = () => {
      if (pollInterval) {
        window.clearInterval(pollInterval);
        pollInterval = 0;
      }
    };

    const tick = (now: number) => {
      if (disposed || document.hidden || isStaticMode() || isCurtainActive() || stateRef.current.paused) {
        rafId = 0;
        return;
      }

      const s = stateRef.current;
      const dtSec = Math.max(0, Math.min(0.06, (now - lastTickMs) * 0.001));
      lastTickMs = now;
      let dirty = false;

      // Drive organic shader heat-haze exit curve at a calm ~35fps cadence so 2D ball stage keeps full 60-120fps
      if (s.exiting && s.exitMix < 1) {
        s.exitElapsedSec += dtSec;
        const raw = Math.max(0, Math.min(1, (s.exitElapsedSec - 0.36) / 1.38));
        const eased = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
        if (Math.abs(eased - s.exitMix) > 0.0005 || raw >= 1) {
          s.exitMix = raw >= 1 ? 1 : eased;
        }
        if (s.exitMix >= 1 && !s.exitNotified) {
          s.exitNotified = true;
          drawFrame((now - startTime) * 0.001);
          rafId = 0;
          onExitCompleteRef.current?.();
          return;
        }
      }

      const flowDiff = s.targetFlow - s.currentFlow;
      if (Math.abs(flowDiff) < 0.002) {
        if (s.currentFlow !== s.targetFlow) {
          s.currentFlow = s.targetFlow;
          dirty = true;
        }
      } else {
        s.currentFlow += flowDiff * 0.08;
        dirty = true;
      }

      const lightDiff = s.targetLight - s.currentLight;
      if (Math.abs(lightDiff) < 0.002) {
        if (s.currentLight !== s.targetLight) {
          s.currentLight = s.targetLight;
          dirty = true;
        }
      } else {
        s.currentLight += lightDiff * 0.1;
        dirty = true;
      }

      s.ptrX += (s.ptrTargetX - s.ptrX) * 0.045;
      s.ptrY += (s.ptrTargetY - s.ptrY) * 0.045;
      const activeDiff = s.ptrTargetActive - s.ptrActive;
      if (Math.abs(activeDiff) < 0.001) {
        s.ptrActive = s.ptrTargetActive;
      } else {
        s.ptrActive += activeDiff * 0.05;
      }

      const minIntervalMs = s.exiting && s.exitMix < 1 ? 28 : 34;
      if (now - lastDraw >= minIntervalMs || (dirty && now - lastDraw >= 16)) {
        lastDraw = now;
        drawFrame((now - startTime) * 0.001);
      }

      rafId = requestAnimationFrame(tick);
    };

    const startOrSync = () => {
      if (disposed) return;
      const s = stateRef.current;
      if (s.paused) {
        stopLoop();
        stopPoll();
        return;
      }
      const staticMode = isStaticMode();

      if (staticMode) {
        stopLoop();
        s.currentFlow = s.targetFlow;
        s.currentLight = s.targetLight;
        s.ptrTargetActive = 0;
        s.ptrActive = 0;
        drawFrame(2.4);

        if (!pollInterval) {
          pollInterval = window.setInterval(() => {
            if (disposed) return;
            const rtlNow = isRtlActive();
            if (
              s.targetFlow !== lastStaticFlow ||
              s.targetLight !== lastStaticLight ||
              rtlNow !== lastStaticRtl
            ) {
              s.currentFlow = s.targetFlow;
              s.currentLight = s.targetLight;
              s.ptrActive = 0;
              drawFrame(2.4);
            }
          }, 120);
        }
        return;
      }

      stopPoll();
      if (document.hidden || isCurtainActive()) {
        stopLoop();
        return;
      }

      if (!rafId) {
        if (!hasStartedLoop) {
          hasStartedLoop = true;
          startTime = performance.now() - 2400;
        }
        lastTickMs = performance.now();
        lastDraw = 0;
        rafId = requestAnimationFrame(tick);
      }
    };
    startOrSyncRef.current = startOrSync;

    const onPointerMove = (e: PointerEvent) => {
      if (isStaticMode() || isCurtainActive() || stateRef.current.paused || e.pointerType === 'touch') return;
      const s = stateRef.current;
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      s.ptrTargetX = Math.max(0, Math.min(1, e.clientX / vw));
      s.ptrTargetY = Math.max(0, Math.min(1, 1 - e.clientY / vh));
      s.ptrTargetActive = 1;
    };

    const onPointerLeave = () => {
      stateRef.current.ptrTargetActive = 0;
    };

    const onResize = () => {
      if (disposed || stateRef.current.paused) return;
      resizeCanvas();
      if (isStaticMode() || isCurtainActive()) {
        drawFrame(2.4);
      }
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

    // Paint the mature frame at t = 2.4s immediately (behind opaque curtain when transitioning)
    // so there is zero blank delay or late pop once the columns lift.
    stateRef.current.currentFlow = stateRef.current.targetFlow;
    stateRef.current.currentLight = stateRef.current.targetLight;
    drawFrame(2.4);

    startOrSync();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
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
      stopPoll();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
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
