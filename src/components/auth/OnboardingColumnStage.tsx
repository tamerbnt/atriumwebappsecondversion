import React, { useEffect, useRef } from 'react';

export interface OnboardingColumnStageHandle {
  /** Imperatively sets normalized hovered-card offset (-1..1), or null to return to center (zero React re-renders). */
  setHoverPosition: (normalizedPos: number | null) => void;
}

export interface OnboardingColumnStageProps {
  /** Logical step index (0 = Auth/Language/Password, 1..11 = flow steps) */
  stepIndex: number;
  /** Highest logical step index for launch climax framing */
  maxStep?: number;
  /** Subtle counter label (e.g. "01 / 12") */
  stepLabel?: string;
  /** Triggers a subtle zero-bounce anticipatory forward lean when user picks an option */
  pulseKey?: number;
  /** True during final workspace launch */
  isLaunching?: boolean;
  /** Fired once the real Step 11 ball settles and morphs cleanly into the centered Atrium diamond */
  onLaunchLockupReady?: () => void;
  /** Compact horizontal banner mode for mobile (< lg) */
  compact?: boolean;
  /** Full-viewport unclipped stage anchored over the left column zone (desktop >= lg) */
  fullscreen?: boolean;
  /** True on Step 0 Auth before account creation: shows fiery orange gradient instead of column */
  isAuthStage?: boolean;
  /** True on the final launch step for subtle wide climax framing */
  isFinalStep?: boolean;
  /** Keep canvas background transparent (e.g. when layered directly over ThermalGradientCanvas) */
  transparentBackdrop?: boolean;
  /** Optional imperative handle for zero-rerender hover choreography */
  controlRef?: React.MutableRefObject<OnboardingColumnStageHandle | null>;
  className?: string;
}

const STAGE_BG = '#FAF9F7';

// World geometry (1 unit = 1px at baseScale = 1)
const BALL_R = 112;
const CAP_RX = 198;
const CAP_RY = 72;
const BODY_H = 1480;
const COL_SPACING_X = 560;
// Positive Y points downward in screen space: each next column is hidden LOWER & RIGHT
const COL_STEP_DROP_Y = 265;

// Real physical constants (heavy matte ceramic sphere + fluid-head cinema dolly)
const GRAVITY = 1750; // world u/s² — weighty, readable studio hang time
const ROLL_STOP_DIST = 124; // lands cleanly on left half of cap, coasts smoothly to center
const AIR_DRAG = 0.06; // subtle aerodynamic drag during freefall
const FIXED_DT = 1 / 120; // deterministic fixed step for 60Hz/120Hz with half the CPU cost
const MAX_HOVER_OFFSET_X = 56; // world units: stays firmly grounded inside the flat vermilion cap (CAP_RX = 198)

// Continuous Step 11 -> Option B ("Thermal Cushion Arrest") desktop cinema finale constants
const OUTRO_CUSHION_START_DY = 540;  // Long pure-gravity freefall (>2 column drops) so the ball genuinely accelerates
const OUTRO_CUSHION_FULL_DY = 1860;  // Deep silky buoyancy envelope matching the 2.35s liquid silk gradient return
const OUTRO_FALL_MAX_SEC = 2.75;     // Generous cap so viscous tail finishes luxuriously into suspended stillness
const OUTRO_SETTLE_SEC = 0.56;       // Calm poised breath of stillness bathed in settled diagonal silk drapes
const OUTRO_FLATTEN_SEC = 1.38;      // Slow, sculptural directional light-exposure flattening: ceramic -> #CF5A2E diamond
const OUTRO_HERO_HOLD_SEC = 0.24;    // Serene lock beat on exact flat diamond before aperture blossom handoff
const OUTRO_HANDOFF_FADE_SEC = 0.28; // Imperceptible overlap under crisp vector SVG diamond

// Hero radii & target official rounded diamond sizes (EXACTLY matched by AtriumLaunchLoader handoffMode="aperture_blossom")
const HERO_SPHERE_R_DESKTOP = 58;
const HERO_SPHERE_R_MOBILE = 32;
const HERO_DIAMOND_HALF_DESKTOP = 50; // optical area match: sqrt(pi * 58^2 / 3.89) ≈ 52.1px
const HERO_DIAMOND_HALF_MOBILE = 28;  // optical area match with 32px radius circle

// Exact official Atrium diamond geometry (in 45°-rotated space: cornerR / half = 28 / 80 = 0.35)
const BRAND_ORANGE_RGB: readonly [number, number, number] = [207, 90, 46]; // #CF5A2E
const LOCKUP_DESKTOP_OPTICAL_Y = 0.465;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Traces a rounded square centered at (0,0) with half-extent h and corner radius cr */
function traceRoundedSquare(ctx: CanvasRenderingContext2D, h: number, cr: number) {
  const r = Math.max(0, Math.min(h, cr));
  ctx.beginPath();
  ctx.moveTo(-h + r, -h);
  ctx.lineTo(h - r, -h);
  ctx.arcTo(h, -h, h, -h + r, r);
  ctx.lineTo(h, h - r);
  ctx.arcTo(h, h, h - r, h, r);
  ctx.lineTo(-h + r, h);
  ctx.arcTo(-h, h, -h, h - r, r);
  ctx.lineTo(-h, -h + r);
  ctx.arcTo(-h, -h, -h + r, -h, r);
  ctx.closePath();
}

interface BakedSprites {
  /** Fixed studio lighting sphere (peach highlight -> vermilion -> deep crimson) */
  ballLit: HTMLCanvasElement;
  /** Pre-tinted alpha stipple disc rotated by rigid-body angle theta (single hardware source-over pass) */
  ballGrain: HTMLCanvasElement;
  ballSize: number;
  /** Pre-baked warm ambient bounce glow behind sphere (replaces fullscreen per-frame radial gradient) */
  ballGlow: HTMLCanvasElement;
  glowSize: number;
  /** Pre-baked directional softbox cast shadow along light ray (replaces 8 per-frame radial gradients) */
  castShadow: HTMLCanvasElement;
  castShadowW: number;
  castShadowH: number;
  /** Pre-baked contact AO + dark pinpoint kiss beneath bottom pole (replaces 2 per-frame radial gradients) */
  contactShadow: HTMLCanvasElement;
  contactShadowW: number;
  contactShadowH: number;
  /** Monolithic cylinder body + vermilion cap + stipple grain */
  column: HTMLCanvasElement;
  colW: number;
  colH: number;
  colPadX: number;
  colPadTop: number;
  /** Monolithic vermilion-crimson rolling ground ledge matching column visuals & grain */
  launchGround: HTMLCanvasElement;
  groundW: number;
  groundH: number;
  groundDeckBack: number;
  groundDeckFront: number;
  /** Pre-baked fiery orange thermal plume matching LoginScreen LIGHT_STOPS (zero per-frame gradient churn) */
  authPlume: HTMLCanvasElement;
  plumeSize: number;
  /** Pre-baked directional ember wake stretched along real velocity vector during left-edge launch */
  emberWake: HTMLCanvasElement;
  wakeW: number;
  wakeH: number;
  /** Pre-baked column cylinder shaft & cap sprites */
  colShaft: HTMLCanvasElement;
  colCap: HTMLCanvasElement;
  colCapH: number;
  dpr: number;
}

let cachedSprites: BakedSprites | null = null;
let cachedGrainPatternCanvas: HTMLCanvasElement | null = null;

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

function getGrainTile(): HTMLCanvasElement {
  if (cachedGrainPatternCanvas) return cachedGrainPatternCanvas;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rng = mulberry32(19283746);
    for (let i = 0; i < d.length; i += 4) {
      const u = (rng() + rng() - 1) * 0.5 + 0.5;
      const v = Math.round(u * 255);
      d[i] = v;
      d[i + 1] = Math.max(0, v - 4);
      d[i + 2] = Math.max(0, v - 8);
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  cachedGrainPatternCanvas = c;
  return c;
}

function buildBakedSprites(dpr: number): BakedSprites {
  const safeDpr = Math.min(2, Math.max(1, dpr));
  if (cachedSprites && cachedSprites.dpr === safeDpr) {
    return cachedSprites;
  }

  const grainTile = getGrainTile();
  const ballPad = 14;
  const ballSize = (BALL_R + ballPad) * 2;

  // 1a. Fixed Studio Lighting Layer (never rotates with ball — light stays anchored in room)
  const ballLit = document.createElement('canvas');
  ballLit.width = Math.ceil(ballSize * safeDpr);
  ballLit.height = Math.ceil(ballSize * safeDpr);
  const bCtx = ballLit.getContext('2d');
  if (bCtx) {
    bCtx.scale(safeDpr, safeDpr);
    const cx = ballSize / 2;
    const cy = ballSize / 2;

    bCtx.save();
    bCtx.beginPath();
    bCtx.arc(cx, cy, BALL_R, 0, Math.PI * 2);
    bCtx.clip();

    bCtx.fillStyle = '#E81F00';
    bCtx.fillRect(0, 0, ballSize, ballSize);

    // Hard directional studio lamp from lower front-right
    const litGrad = bCtx.createRadialGradient(
      cx + BALL_R * 0.62,
      cy + BALL_R * 0.34,
      BALL_R * 0.04,
      cx + BALL_R * 0.16,
      cy + BALL_R * 0.08,
      BALL_R * 1.48
    );
    litGrad.addColorStop(0.0, '#FFF1E8');
    litGrad.addColorStop(0.16, '#FFD2BE');
    litGrad.addColorStop(0.32, '#FF906B');
    litGrad.addColorStop(0.49, '#FF3E08');
    litGrad.addColorStop(0.68, '#E61300');
    litGrad.addColorStop(0.86, '#9C0200');
    litGrad.addColorStop(1.0, '#5E0000');
    bCtx.fillStyle = litGrad;
    bCtx.fillRect(0, 0, ballSize, ballSize);

    // Subtle upper-left crimson crescent rim
    const rimGrad = bCtx.createRadialGradient(
      cx - BALL_R * 0.58,
      cy - BALL_R * 0.55,
      BALL_R * 0.1,
      cx,
      cy,
      BALL_R * 1.04
    );
    rimGrad.addColorStop(0.0, 'rgba(255, 80, 20, 0.28)');
    rimGrad.addColorStop(0.55, 'rgba(255, 50, 0, 0)');
    rimGrad.addColorStop(0.92, 'rgba(90, 0, 0, 0.12)');
    rimGrad.addColorStop(1.0, 'rgba(255, 130, 80, 0.24)');
    bCtx.fillStyle = rimGrad;
    bCtx.fillRect(0, 0, ballSize, ballSize);

    // Warm bounce reflection off the red cap
    const bounceGrad = bCtx.createLinearGradient(cx, cy + BALL_R * 0.4, cx, cy + BALL_R);
    bounceGrad.addColorStop(0, 'rgba(255, 55, 0, 0)');
    bounceGrad.addColorStop(1, 'rgba(255, 42, 0, 0.22)');
    bCtx.fillStyle = bounceGrad;
    bCtx.fillRect(0, 0, ballSize, ballSize);

    bCtx.restore();
  }

  // 1b. Pre-tinted Rotating Analog Stipple Grain Disc
  // Drawn once per frame with fast hardware 'source-over' (eliminates overlay/soft-light CPU readbacks)
  const ballGrain = document.createElement('canvas');
  ballGrain.width = Math.ceil(ballSize * safeDpr);
  ballGrain.height = Math.ceil(ballSize * safeDpr);
  const gCtx = ballGrain.getContext('2d');
  if (gCtx) {
    gCtx.scale(safeDpr, safeDpr);
    const cx = ballSize / 2;
    const cy = ballSize / 2;
    gCtx.save();
    gCtx.beginPath();
    gCtx.arc(cx, cy, BALL_R, 0, Math.PI * 2);
    gCtx.clip();

    const rng = mulberry32(420771);
    // Fine matte ceramic micro-specks pre-baked with direct alpha (zero blend-mode readback cost)
    for (let i = 0; i < 620; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * (BALL_R * 0.99);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      const isDark = rng() > 0.45;
      const alpha = isDark ? 0.045 + rng() * 0.065 : 0.04 + rng() * 0.055;
      gCtx.fillStyle = isDark
        ? `rgba(52, 0, 0, ${alpha.toFixed(3)})`
        : `rgba(255, 224, 206, ${alpha.toFixed(3)})`;
      const s = 0.75 + rng() * 1.15;
      gCtx.fillRect(px, py, s, s);
    }

    // Subtle mineral flecks & soft matte ceramic pore arcs so rolling angular momentum reads unmistakably
    for (let i = 0; i < 64; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * (BALL_R * 0.92);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      const isDark = rng() > 0.46;
      gCtx.fillStyle = isDark
        ? `rgba(58, 0, 0, ${(0.14 + rng() * 0.08).toFixed(3)})`
        : `rgba(255, 224, 204, ${(0.14 + rng() * 0.08).toFixed(3)})`;
      gCtx.beginPath();
      gCtx.arc(px, py, 0.9 + rng() * 1.75, 0, Math.PI * 2);
      gCtx.fill();
    }

    // Barely-perceptible matte glaze striations curved inside the ceramic skin (authentic wheel-thrown feel)
    gCtx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const arcR = BALL_R * (0.28 + i * 0.095);
      const startA = rng() * Math.PI * 2;
      const sweep = 0.55 + rng() * 0.75;
      gCtx.strokeStyle = i % 2 === 0 ? 'rgba(64, 0, 0, 0.075)' : 'rgba(255, 226, 208, 0.07)';
      gCtx.lineWidth = 1.1 + rng() * 1.1;
      gCtx.beginPath();
      gCtx.arc(cx, cy, arcR, startA, startA + sweep);
      gCtx.stroke();
    }
    gCtx.restore();
  }

  // 2. Bake Column Sprite (monolithic cylinder body + flat vivid vermilion cap + stipple grain)
  const colPadX = 12;
  const colPadTop = 12;
  const colW = CAP_RX * 2 + colPadX * 2;
  const colH = CAP_RY * 2 + BODY_H + colPadTop;
  const column = document.createElement('canvas');
  column.width = Math.ceil(colW * safeDpr);
  column.height = Math.ceil(colH * safeDpr);
  const cCtx = column.getContext('2d');
  if (cCtx) {
    cCtx.scale(safeDpr, safeDpr);
    const cx = colW / 2;
    const capCy = colPadTop + CAP_RY;
    const pat = cCtx.createPattern(grainTile, 'repeat');

    // Cylinder side body
    cCtx.save();
    cCtx.beginPath();
    cCtx.moveTo(cx - CAP_RX, capCy);
    cCtx.lineTo(cx - CAP_RX, colH);
    cCtx.lineTo(cx + CAP_RX, colH);
    cCtx.lineTo(cx + CAP_RX, capCy);
    cCtx.ellipse(cx, capCy, CAP_RX, CAP_RY, 0, 0, Math.PI, false);
    cCtx.closePath();
    cCtx.clip();

    const bodyGrad = cCtx.createLinearGradient(cx - CAP_RX, 0, cx + CAP_RX, 0);
    bodyGrad.addColorStop(0.0, '#1D0000');
    bodyGrad.addColorStop(0.24, '#360000');
    bodyGrad.addColorStop(0.46, '#5A0000');
    bodyGrad.addColorStop(0.66, '#8E0600');
    bodyGrad.addColorStop(0.82, '#C81E04');
    bodyGrad.addColorStop(0.94, '#DF3E1C');
    bodyGrad.addColorStop(1.0, '#EA6442');
    cCtx.fillStyle = bodyGrad;
    cCtx.fillRect(cx - CAP_RX, capCy, CAP_RX * 2, colH - capCy);

    const creaseGrad = cCtx.createLinearGradient(0, capCy, 0, capCy + 220);
    creaseGrad.addColorStop(0, 'rgba(18, 0, 0, 0.24)');
    creaseGrad.addColorStop(0.25, 'rgba(18, 0, 0, 0.05)');
    creaseGrad.addColorStop(1, 'rgba(18, 0, 0, 0)');
    cCtx.fillStyle = creaseGrad;
    cCtx.fillRect(cx - CAP_RX, capCy, CAP_RX * 2, 220);

    if (pat) {
      cCtx.globalCompositeOperation = 'overlay';
      cCtx.globalAlpha = 0.26;
      cCtx.fillStyle = pat;
      cCtx.fillRect(cx - CAP_RX, capCy, CAP_RX * 2, colH - capCy);

      cCtx.globalCompositeOperation = 'soft-light';
      cCtx.globalAlpha = 0.32;
      cCtx.fillStyle = pat;
      cCtx.fillRect(cx - CAP_RX * 0.1, capCy, CAP_RX * 1.1, colH - capCy);
    }
    cCtx.restore();

    // Cylinder flat top cap
    cCtx.save();
    cCtx.beginPath();
    cCtx.ellipse(cx, capCy, CAP_RX, CAP_RY, 0, 0, Math.PI * 2);
    cCtx.clip();

    const capGrad = cCtx.createRadialGradient(
      cx + CAP_RX * 0.42,
      capCy + CAP_RY * 0.35,
      10,
      cx,
      capCy,
      CAP_RX * 1.25
    );
    capGrad.addColorStop(0.0, '#FF1E00');
    capGrad.addColorStop(0.5, '#E90000');
    capGrad.addColorStop(1.0, '#C60000');
    cCtx.fillStyle = capGrad;
    cCtx.fillRect(cx - CAP_RX, capCy - CAP_RY, CAP_RX * 2, CAP_RY * 2);

    if (pat) {
      cCtx.globalCompositeOperation = 'soft-light';
      cCtx.globalAlpha = 0.14;
      cCtx.fillStyle = pat;
      cCtx.fillRect(cx - CAP_RX, capCy - CAP_RY, CAP_RX * 2, CAP_RY * 2);
    }
    cCtx.restore();
  }

  // 2b. Bake Launch Ground Monolith (EXACT same vermilion cap + obsidian-crimson body + stipple grain as columns)
  const groundW = 1480;
  const groundH = 920;
  const groundDeckBack = 32; // depth behind ball contact line (matches 2.5D column perspective)
  const groundDeckFront = 30; // depth in front of ball contact line
  const groundCornerR = 26;
  const groundLipY = groundDeckBack + groundDeckFront;
  const launchGround = document.createElement('canvas');
  launchGround.width = Math.ceil(groundW * safeDpr);
  launchGround.height = Math.ceil(groundH * safeDpr);
  const lgCtx = launchGround.getContext('2d');
  if (lgCtx) {
    lgCtx.scale(safeDpr, safeDpr);
    const pat = lgCtx.createPattern(grainTile, 'repeat');

    // Monolithic vertical cliff wall (exact column body palette wrapping dark-crimson -> sunlit coral right edge)
    lgCtx.save();
    lgCtx.beginPath();
    lgCtx.moveTo(0, groundLipY - 6);
    lgCtx.lineTo(groundW - groundCornerR, groundLipY - 6);
    lgCtx.quadraticCurveTo(groundW, groundLipY - 6, groundW, groundLipY + groundCornerR);
    lgCtx.lineTo(groundW, groundH);
    lgCtx.lineTo(0, groundH);
    lgCtx.closePath();
    lgCtx.clip();

    const gBodyGrad = lgCtx.createLinearGradient(0, 0, groundW, 0);
    gBodyGrad.addColorStop(0.0, '#1D0000');
    gBodyGrad.addColorStop(0.32, '#2B0000');
    gBodyGrad.addColorStop(0.56, '#480000');
    gBodyGrad.addColorStop(0.74, '#7A0400');
    gBodyGrad.addColorStop(0.87, '#BC1803');
    gBodyGrad.addColorStop(0.95, '#DF3E1C');
    gBodyGrad.addColorStop(1.0, '#EA6442');
    lgCtx.fillStyle = gBodyGrad;
    lgCtx.fillRect(0, groundLipY - 6, groundW, groundH - (groundLipY - 6));

    // Shadow crease right under the overhanging deck lip (matches column creaseGrad)
    const gCrease = lgCtx.createLinearGradient(0, groundLipY - 2, 0, groundLipY + 185);
    gCrease.addColorStop(0, 'rgba(18, 0, 0, 0.30)');
    gCrease.addColorStop(0.28, 'rgba(18, 0, 0, 0.08)');
    gCrease.addColorStop(1, 'rgba(18, 0, 0, 0)');
    lgCtx.fillStyle = gCrease;
    lgCtx.fillRect(0, groundLipY - 2, groundW, 185);

    if (pat) {
      lgCtx.globalCompositeOperation = 'overlay';
      lgCtx.globalAlpha = 0.26;
      lgCtx.fillStyle = pat;
      lgCtx.fillRect(0, groundLipY - 6, groundW, groundH - (groundLipY - 6));

      lgCtx.globalCompositeOperation = 'soft-light';
      lgCtx.globalAlpha = 0.30;
      lgCtx.fillStyle = pat;
      lgCtx.fillRect(groundW * 0.52, groundLipY - 6, groundW * 0.48, groundH - (groundLipY - 6));
    }
    lgCtx.restore();

    // Flat vivid vermilion top deck (exact column capGrad palette + right studio highlight + stipple grain)
    lgCtx.save();
    lgCtx.beginPath();
    lgCtx.moveTo(0, 0);
    lgCtx.lineTo(groundW - groundCornerR, 0);
    lgCtx.quadraticCurveTo(groundW, 0, groundW, groundCornerR);
    lgCtx.lineTo(groundW, groundLipY - 2);
    lgCtx.quadraticCurveTo(groundW, groundLipY + 8, groundW - groundCornerR, groundLipY + 8);
    lgCtx.lineTo(0, groundLipY + 8);
    lgCtx.closePath();
    lgCtx.clip();

    const gCapGrad = lgCtx.createLinearGradient(groundW * 0.35, 0, groundW, groundLipY);
    gCapGrad.addColorStop(0.0, '#C60000');
    gCapGrad.addColorStop(0.48, '#E90000');
    gCapGrad.addColorStop(0.86, '#FF1E00');
    gCapGrad.addColorStop(1.0, '#FF4724');
    lgCtx.fillStyle = gCapGrad;
    lgCtx.fillRect(0, 0, groundW, groundLipY + 12);

    // Subtle crisp bright specular kiss along the front-right lip catching the key lamp
    const lipHighlight = lgCtx.createLinearGradient(groundW * 0.65, 0, groundW, 0);
    lipHighlight.addColorStop(0, 'rgba(255, 196, 170, 0)');
    lipHighlight.addColorStop(1, 'rgba(255, 196, 170, 0.30)');
    lgCtx.fillStyle = lipHighlight;
    lgCtx.fillRect(groundW * 0.65, 0, groundW * 0.35, 5);

    if (pat) {
      lgCtx.globalCompositeOperation = 'soft-light';
      lgCtx.globalAlpha = 0.14;
      lgCtx.fillStyle = pat;
      lgCtx.fillRect(0, 0, groundW, groundLipY + 12);
    }
    lgCtx.restore();
  }

  // 3. Bake Fiery Orange Thermal Plume Sprite (matches LoginScreen / ThermalGradientCanvas LIGHT_STOPS)
  const plumeSize = 512;
  const authPlume = document.createElement('canvas');
  authPlume.width = plumeSize;
  authPlume.height = plumeSize;
  const pCtx = authPlume.getContext('2d');
  if (pCtx) {
    const pc = plumeSize / 2;
    const pr = plumeSize / 2;
    const plumeGrad = pCtx.createRadialGradient(pc, pc, pr * 0.02, pc, pc, pr);
    plumeGrad.addColorStop(0.0, 'rgba(230, 74, 25, 0.86)');    // #E64A19 Atrium Flame Orange Crest
    plumeGrad.addColorStop(0.18, 'rgba(245, 102, 52, 0.64)');  // #F56634 Vivid Vermilion-Coral
    plumeGrad.addColorStop(0.38, 'rgba(255, 150, 102, 0.38)'); // #FF9666 Warm Tangerine Glow
    plumeGrad.addColorStop(0.60, 'rgba(255, 195, 160, 0.20)'); // #FFC3A0 Soft Sunlit Apricot
    plumeGrad.addColorStop(0.80, 'rgba(255, 228, 212, 0.08)'); // #FFE4D4 Airy Peach Silk
    plumeGrad.addColorStop(1.0, 'rgba(250, 249, 247, 0)');
    pCtx.fillStyle = plumeGrad;
    pCtx.fillRect(0, 0, plumeSize, plumeSize);
  }

  // 4. Bake Directional Ember Wake Sprite (pure feathered alpha, zero runtime blur filters)
  const wakeW = 320;
  const wakeH = 160;
  const emberWake = document.createElement('canvas');
  emberWake.width = wakeW;
  emberWake.height = wakeH;
  const wCtx = emberWake.getContext('2d');
  if (wCtx) {
    wCtx.save();
    wCtx.translate(wakeW * 0.78, wakeH * 0.5);
    wCtx.scale(1, (wakeH * 0.48) / (wakeW * 0.76));
    const wr = wakeW * 0.76;
    const wakeGrad = wCtx.createRadialGradient(0, 0, wr * 0.04, 0, 0, wr);
    wakeGrad.addColorStop(0.0, 'rgba(235, 72, 22, 0.44)');
    wakeGrad.addColorStop(0.30, 'rgba(248, 112, 58, 0.24)');
    wakeGrad.addColorStop(0.62, 'rgba(255, 172, 130, 0.09)');
    wakeGrad.addColorStop(1.0, 'rgba(250, 249, 247, 0)');
    wCtx.fillStyle = wakeGrad;
    wCtx.beginPath();
    wCtx.arc(0, 0, wr, 0, Math.PI * 2);
    wCtx.fill();
    wCtx.restore();
  }

  // 5. Bake Warm Bounce Glow Sprite (tight 256×256 blit replaces fullscreen per-frame radial gradient)
  const glowSize = 256;
  const ballGlow = document.createElement('canvas');
  ballGlow.width = glowSize;
  ballGlow.height = glowSize;
  const glCtx = ballGlow.getContext('2d');
  if (glCtx) {
    const gc = glowSize / 2;
    const glGrad = glCtx.createRadialGradient(gc, gc, gc * 0.04, gc, gc, gc);
    glGrad.addColorStop(0, 'rgba(255, 122, 74, 0.11)');
    glGrad.addColorStop(0.5, 'rgba(255, 168, 128, 0.035)');
    glGrad.addColorStop(1, 'rgba(250, 249, 247, 0)');
    glCtx.fillStyle = glGrad;
    glCtx.fillRect(0, 0, glowSize, glowSize);
  }

  // 6. Bake Directional Softbox Cast Shadow Sprite (replaces 8 per-frame radial gradients inside clipped ellipse)
  // Local origin at (castShadowAnchorX = 56, castShadowH / 2 = 80), extending rightward along +X ray axis
  const castShadowW = 300;
  const castShadowH = 160;
  const castShadow = document.createElement('canvas');
  castShadow.width = castShadowW;
  castShadow.height = castShadowH;
  const csCtx = castShadow.getContext('2d');
  if (csCtx) {
    const ox = 56;
    const oy = castShadowH / 2;
    const shadowLen = 196;

    // Diffuse ambient bounce skirt
    const skirtRx = shadowLen * 0.62;
    const skirtRy = 56;
    csCtx.save();
    csCtx.translate(ox + shadowLen * 0.42, oy);
    csCtx.scale(1, skirtRy / skirtRx);
    const skirtGrad = csCtx.createRadialGradient(0, 0, skirtRx * 0.08, 0, 0, skirtRx);
    skirtGrad.addColorStop(0, 'rgba(68, 0, 0, 0.34)');
    skirtGrad.addColorStop(0.55, 'rgba(115, 0, 0, 0.16)');
    skirtGrad.addColorStop(1, 'rgba(180, 0, 0, 0)');
    csCtx.fillStyle = skirtGrad;
    csCtx.beginPath();
    csCtx.arc(0, 0, skirtRx, 0, Math.PI * 2);
    csCtx.fill();
    csCtx.restore();

    // 6 stepped softbox penumbra slices baked once
    const SLICES = 6;
    for (let i = 0; i < SLICES; i++) {
      const t = i / (SLICES - 1);
      const sliceX = ox + (4 + t * (shadowLen * 0.78)) - (i === 0 ? 4 : 0);
      const alongR = 30 + t * 38;
      const perpR = 34 + t * 24;
      const sliceAlpha = 0.48 * Math.pow(1 - t * 0.8, 1.35) * (i === 0 ? 1.15 : 1);
      const rDark = Math.round(28 + t * 44);
      csCtx.save();
      csCtx.translate(sliceX, oy);
      csCtx.scale(1, perpR / alongR);
      const sGrad = csCtx.createRadialGradient(0, 0, alongR * 0.06, 0, 0, alongR);
      sGrad.addColorStop(0, `rgba(${rDark}, 0, 0, ${Math.min(0.86, sliceAlpha).toFixed(3)})`);
      sGrad.addColorStop(0.46, `rgba(${Math.min(115, rDark + 22)}, 0, 0, ${(sliceAlpha * 0.62).toFixed(3)})`);
      sGrad.addColorStop(1, 'rgba(155, 0, 0, 0)');
      csCtx.fillStyle = sGrad;
      csCtx.beginPath();
      csCtx.arc(0, 0, alongR, 0, Math.PI * 2);
      csCtx.fill();
      csCtx.restore();
    }

    // Elongated directional core crease tucked behind sphere base
    const coreLen = 96;
    const coreRx = coreLen * 0.56;
    const coreRy = 28;
    csCtx.save();
    csCtx.translate(ox + coreLen * 0.4, oy);
    csCtx.scale(1, coreRy / coreRx);
    const coreGrad = csCtx.createRadialGradient(0, 0, coreLen * 0.05, 0, 0, coreRx);
    coreGrad.addColorStop(0, 'rgba(26, 0, 0, 0.56)');
    coreGrad.addColorStop(0.5, 'rgba(54, 0, 0, 0.30)');
    coreGrad.addColorStop(1, 'rgba(120, 0, 0, 0)');
    csCtx.fillStyle = coreGrad;
    csCtx.beginPath();
    csCtx.arc(0, 0, coreRx, 0, Math.PI * 2);
    csCtx.fill();
    csCtx.restore();
  }

  // 7. Bake Contact Ambient Occlusion + Pinpoint Kiss Sprite (replaces 2 per-frame radial gradients)
  const contactShadowW = 112;
  const contactShadowH = 44;
  const contactShadow = document.createElement('canvas');
  contactShadow.width = contactShadowW;
  contactShadow.height = contactShadowH;
  const ctCtx = contactShadow.getContext('2d');
  if (ctCtx) {
    const cx = contactShadowW / 2;
    const cy = contactShadowH / 2;
    // Outer contact AO
    const cRx = 44;
    const cRy = 13.5;
    ctCtx.save();
    ctCtx.translate(cx - 5, cy);
    ctCtx.scale(1, cRy / cRx);
    const ocGrad = ctCtx.createRadialGradient(0, 0, cRx * 0.04, 0, 0, cRx);
    ocGrad.addColorStop(0, 'rgba(20, 0, 0, 0.88)');
    ocGrad.addColorStop(0.42, 'rgba(46, 0, 0, 0.60)');
    ocGrad.addColorStop(1, 'rgba(110, 0, 0, 0)');
    ctCtx.fillStyle = ocGrad;
    ctCtx.beginPath();
    ctCtx.arc(0, 0, cRx, 0, Math.PI * 2);
    ctCtx.fill();
    ctCtx.restore();

    // Tight dark pinpoint kiss beneath exact bottom pole
    const kRx = 18;
    const kRy = 5.5;
    ctCtx.save();
    ctCtx.translate(cx - 2, cy);
    ctCtx.scale(1, kRy / kRx);
    const kGrad = ctCtx.createRadialGradient(0, 0, 1, 0, 0, kRx);
    kGrad.addColorStop(0, 'rgba(14, 0, 0, 0.68)');
    kGrad.addColorStop(1, 'rgba(38, 0, 0, 0)');
    ctCtx.fillStyle = kGrad;
    ctCtx.beginPath();
    ctCtx.arc(0, 0, kRx, 0, Math.PI * 2);
    ctCtx.fill();
    ctCtx.restore();
  }

  // 8. Bake separated Column Shaft + Cap sprites for true cos(θ) / sin(θ) pitch collapse during crane boom
  const colCapH = CAP_RY * 2 + colPadTop * 2;
  const colCap = document.createElement('canvas');
  colCap.width = Math.ceil(colW * safeDpr);
  colCap.height = Math.ceil(colCapH * safeDpr);
  const ccCtx = colCap.getContext('2d');
  if (ccCtx) {
    ccCtx.scale(safeDpr, safeDpr);
    const cx = colW / 2;
    const capCy = colCapH / 2;
    const pat = ccCtx.createPattern(grainTile, 'repeat');
    ccCtx.save();
    ccCtx.beginPath();
    ccCtx.ellipse(cx, capCy, CAP_RX, CAP_RY, 0, 0, Math.PI * 2);
    ccCtx.clip();
    const capGrad = ccCtx.createRadialGradient(
      cx + CAP_RX * 0.42,
      capCy + CAP_RY * 0.35,
      10,
      cx,
      capCy,
      CAP_RX * 1.25
    );
    capGrad.addColorStop(0.0, '#FF1E00');
    capGrad.addColorStop(0.5, '#E90000');
    capGrad.addColorStop(1.0, '#C60000');
    ccCtx.fillStyle = capGrad;
    ccCtx.fillRect(cx - CAP_RX, capCy - CAP_RY, CAP_RX * 2, CAP_RY * 2);
    if (pat) {
      ccCtx.globalCompositeOperation = 'soft-light';
      ccCtx.globalAlpha = 0.14;
      ccCtx.fillStyle = pat;
      ccCtx.fillRect(cx - CAP_RX, capCy - CAP_RY, CAP_RX * 2, CAP_RY * 2);
    }
    ccCtx.restore();
  }

  const colShaft = document.createElement('canvas');
  colShaft.width = Math.ceil(colW * safeDpr);
  colShaft.height = Math.ceil(BODY_H * safeDpr);
  const shCtx = colShaft.getContext('2d');
  if (shCtx) {
    shCtx.scale(safeDpr, safeDpr);
    const cx = colW / 2;
    const pat = shCtx.createPattern(grainTile, 'repeat');
    const bodyGrad = shCtx.createLinearGradient(cx - CAP_RX, 0, cx + CAP_RX, 0);
    bodyGrad.addColorStop(0.0, '#1D0000');
    bodyGrad.addColorStop(0.24, '#360000');
    bodyGrad.addColorStop(0.46, '#5A0000');
    bodyGrad.addColorStop(0.66, '#8E0600');
    bodyGrad.addColorStop(0.82, '#C81E04');
    bodyGrad.addColorStop(0.94, '#DF3E1C');
    bodyGrad.addColorStop(1.0, '#EA6442');
    shCtx.fillStyle = bodyGrad;
    shCtx.fillRect(cx - CAP_RX, 0, CAP_RX * 2, BODY_H);
    const creaseGrad = shCtx.createLinearGradient(0, 0, 0, 220);
    creaseGrad.addColorStop(0, 'rgba(18, 0, 0, 0.24)');
    creaseGrad.addColorStop(0.25, 'rgba(18, 0, 0, 0.05)');
    creaseGrad.addColorStop(1, 'rgba(18, 0, 0, 0)');
    shCtx.fillStyle = creaseGrad;
    shCtx.fillRect(cx - CAP_RX, 0, CAP_RX * 2, 220);
    if (pat) {
      shCtx.globalCompositeOperation = 'overlay';
      shCtx.globalAlpha = 0.26;
      shCtx.fillStyle = pat;
      shCtx.fillRect(cx - CAP_RX, 0, CAP_RX * 2, BODY_H);
      shCtx.globalCompositeOperation = 'soft-light';
      shCtx.globalAlpha = 0.32;
      shCtx.fillStyle = pat;
      shCtx.fillRect(cx - CAP_RX * 0.1, 0, CAP_RX * 1.1, BODY_H);
    }
  }

  cachedSprites = {
    ballLit,
    ballGrain,
    ballSize,
    ballGlow,
    glowSize,
    castShadow,
    castShadowW,
    castShadowH,
    contactShadow,
    contactShadowW,
    contactShadowH,
    column,
    colW,
    colH,
    colPadX,
    colPadTop,
    launchGround,
    groundW,
    groundH,
    groundDeckBack,
    groundDeckFront,
    authPlume,
    plumeSize,
    emberWake,
    wakeW,
    wakeH,
    colShaft,
    colCap,
    colCapH,
    dpr: safeDpr,
  };
  return cachedSprites;
}

function columnWorldCenter(step: number): { x: number; y: number } {
  return {
    x: step * COL_SPACING_X,
    y: step * COL_STEP_DROP_Y,
  };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  if (document.documentElement.getAttribute('data-atr-motion') === 'off') return true;
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

type MotionPhase =
  | 'auth_idle'
  | 'launch_roll'
  | 'launch_tip'
  | 'launch_fall'
  | 'settled'
  | 'roll_off'
  | 'tipping'
  | 'freefall'
  | 'roll_arrest'
  | 'glide'
  | 'outro_roll'
  | 'outro_tip'
  | 'outro_fall'
  | 'outro_settle'
  | 'outro_flatten'
  | 'outro_hero_hold'
  | 'outro_done';

interface ViewportMetrics {
  w: number;
  h: number;
  stageW: number;
  baseScale: number;
  anchorScreenX: number;
  anchorScreenY: number;
}

interface PhysicsState {
  phase: MotionPhase;
  fromStep: number;
  toStep: number;
  // Rigid-body sphere state
  bx: number;
  by: number;
  vx: number;
  vy: number;
  theta: number; // rotation angle (radians)
  omega: number; // angular velocity (rad/s)
  // Left-edge roll-in -> edge tip -> gravity fall launch state
  launchStartX: number;
  launchStartY: number;
  launchLipX: number;
  launchTipX: number;
  launchTipY: number;
  launchRollDecel: number;
  launchLipSpeed: number;
  launchStartCamX: number;
  launchStartCamY: number;
  launchSec: number;
  floorAlpha: number;
  floorRiseOffset: number;
  authGlowAlpha: number;
  plumeEnergy: number;   // 1.0 = full left-edge thermal crest, 0.0 = drained cleanly away
  plumeEnergyV: number;
  plumeOffsetX: number;  // physical spring stretch rightward as sphere tears free of left edge
  plumeOffsetY: number;
  plumeVx: number;
  plumeVy: number;
  wakeAlpha: number;     // velocity-coupled trail opacity
  ballAlpha: number;
  ballScale: number;
  // Rolling target parameters solved from exact kinematics
  lipX: number;
  freefallVx: number;
  touchdownX: number;
  arrestDecel: number;
  rollDir: number;
  // Fluid-head damped spring cinema camera state
  camX: number;
  camY: number;
  camVx: number;
  camVy: number;
  zoom: number;
  zoomV: number;
  // Subtle anticipatory lean when user picks an option or hovers a ranked card (zero bounce)
  leanX: number;
  leanVx: number;
  leanTarget: number;
  leanHoldSec: number;
  hoverTargetX: number;
  // Track last rendered time for fixed-step accumulation
  lastMs: number;
  accumSec: number;
  // Continuous launch outro state (Option B — "Thermal Cushion Arrest": real gravity + crane chase camera)
  outroElapsed: number;
  outroFallSec: number;
  outroColX: number;
  outroColY: number;
  outroTipX: number;
  outroLipX: number;
  outroFreefallVx: number;
  outroCushionMix: number;     // 0..1 immersion depth in the warm returning thermal cushion
  outroBrakeNorm: number;      // 0..1 peak viscous braking intensity (drives micro-compression & updraft halo)
  outroCenterBlend: number;    // 0..1 smooth crane anchor sweep (left column stage -> exact 50vw, 46.5vh)
  outroColExitT: number;       // 0..1 graceful receding exit of Column 11 as sphere breaks into fall
  outroSettleT: number;        // 0..1 quiet suspended hold before flattening
  outroFlattenT: number;       // 0..1 directional gallery-exposure flattening into flat #CF5A2E diamond
  outroSquashY: number;        // subtle vertical velocity stretch / cushion arrest compression (1.0 = sphere)
  outroHeroHoldSec: number;
  outroDoneSec: number;
  outroNotified: boolean;
  // Snapshot for fixed-timestep render interpolation (buttery 60/90/120/144Hz motion)
  prevBx: number;
  prevBy: number;
  prevTheta: number;
  prevCamX: number;
  prevCamY: number;
  prevZoom: number;
  prevCushionMix: number;
  prevBrakeNorm: number;
  prevCenterBlend: number;
  prevColExitT: number;
  prevFlattenT: number;
  prevSquashY: number;
  // Direct columns visible during transition
  visibleSteps: Set<number>;
}

export const OnboardingColumnStage: React.FC<OnboardingColumnStageProps> = ({
  stepIndex,
  maxStep = 11,
  pulseKey = 0,
  isLaunching = false,
  onLaunchLockupReady,
  compact = false,
  fullscreen = false,
  isAuthStage = false,
  isFinalStep = false,
  transparentBackdrop = false,
  controlRef,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const isActiveRef = useRef(false);
  const isLaunchingRef = useRef(isLaunching);
  const onLaunchLockupReadyRef = useRef(onLaunchLockupReady);
  isLaunchingRef.current = isLaunching;
  onLaunchLockupReadyRef.current = onLaunchLockupReady;
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const prevPulseKeyRef = useRef(pulseKey);
  const prevAuthStageRef = useRef(isAuthStage);
  const lastBallTopYRef = useRef<number>(-1);

  const viewportRef = useRef<ViewportMetrics>({
    w: 1280,
    h: 720,
    stageW: 460,
    baseScale: 0.72,
    anchorScreenX: 230,
    anchorScreenY: 432,
  });

  const initialPos = columnWorldCenter(stepIndex);
  const initCamOffsetX = compact ? 110 : 140;
  const initCamOffsetY = compact ? 72 : 108;
  const physRef = useRef<PhysicsState>({
    phase: isAuthStage ? 'auth_idle' : 'settled',
    fromStep: stepIndex,
    toStep: stepIndex,
    bx: initialPos.x - (isAuthStage ? 480 : 0),
    by: isAuthStage ? initialPos.y - (compact ? 128 : 188) : initialPos.y,
    vx: 0,
    vy: 0,
    theta: 0,
    omega: 0,
    launchStartX: initialPos.x - 560,
    launchStartY: initialPos.y - (compact ? 146 : 225),
    launchLipX: initialPos.x - (compact ? 258 : 319),
    launchTipX: initialPos.x - (compact ? 210 : 255),
    launchTipY: initialPos.y - (compact ? 146 : 225),
    launchRollDecel: 280,
    launchLipSpeed: 340,
    launchStartCamX: initialPos.x - (compact ? 190 : 250),
    launchStartCamY: initialPos.y - (compact ? 290 : 710),
    launchSec: 0,
    floorAlpha: 0,
    floorRiseOffset: 0,
    authGlowAlpha: isAuthStage ? 1 : 0,
    plumeEnergy: isAuthStage ? 1 : 0,
    plumeEnergyV: 0,
    plumeOffsetX: 0,
    plumeOffsetY: 0,
    plumeVx: 0,
    plumeVy: 0,
    wakeAlpha: 0,
    ballAlpha: isAuthStage ? 0 : 1,
    ballScale: isAuthStage ? 1 : 1,
    lipX: initialPos.x,
    freefallVx: 0,
    touchdownX: initialPos.x,
    arrestDecel: 0,
    rollDir: 1,
    camX: isAuthStage ? initialPos.x - initCamOffsetX : initialPos.x,
    camY: isAuthStage ? initialPos.y - initCamOffsetY : initialPos.y,
    camVx: 0,
    camVy: 0,
    zoom: isAuthStage ? 0.86 : isFinalStep || stepIndex >= maxStep ? 0.88 : 1.0,
    zoomV: 0,
    leanX: 0,
    leanVx: 0,
    leanTarget: 0,
    leanHoldSec: 0,
    hoverTargetX: 0,
    lastMs: 0,
    accumSec: 0,
    outroElapsed: 0,
    outroFallSec: 0,
    outroColX: initialPos.x,
    outroColY: initialPos.y,
    outroTipX: initialPos.x + CAP_RX * 0.96,
    outroLipX: initialPos.x + CAP_RX * 0.72,
    outroFreefallVx: 445,
    outroCushionMix: 0,
    outroBrakeNorm: 0,
    outroCenterBlend: 0,
    outroColExitT: 0,
    outroSettleT: 0,
    outroFlattenT: 0,
    outroSquashY: 1,
    outroHeroHoldSec: 0,
    outroDoneSec: 0,
    outroNotified: false,
    prevBx: isAuthStage ? initialPos.x - 480 : initialPos.x,
    prevBy: isAuthStage ? initialPos.y - (compact ? 128 : 188) : initialPos.y,
    prevTheta: 0,
    prevCamX: isAuthStage ? initialPos.x - initCamOffsetX : initialPos.x,
    prevCamY: isAuthStage ? initialPos.y - initCamOffsetY : initialPos.y,
    prevZoom: isAuthStage ? 0.86 : isFinalStep || stepIndex >= maxStep ? 0.88 : 1.0,
    prevCushionMix: 0,
    prevBrakeNorm: 0,
    prevCenterBlend: 0,
    prevColExitT: 0,
    prevFlattenT: 0,
    prevSquashY: 1,
    visibleSteps: isAuthStage ? new Set() : new Set([stepIndex]),
  });

  const drawFrameRef = useRef<() => void>(() => {});

  useEffect(() => {
    mountedRef.current = true;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    // Cache 2D context once (opaque when standalone, transparent when layered over ThermalGradientCanvas)
    ctxRef.current = canvas.getContext('2d', { alpha: transparentBackdrop });

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const visible = rect.width > 1 && rect.height > 1;
      isActiveRef.current = visible;
      if (!visible) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        return;
      }
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(fullscreen ? 1.5 : 2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      drawFrameRef.current();
    };

    const draw = () => {
      if (!isActiveRef.current) return;
      const ctx = ctxRef.current;
      if (!ctx) return;
      const dpr = Math.min(fullscreen ? 1.5 : 2, window.devicePixelRatio || 1);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const sprites = buildBakedSprites(dpr);
      const p = physRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Compute fixed-timestep render interpolation alpha for silky-smooth 60/90/120/144Hz motion
      const alpha = clamp01(p.accumSec / FIXED_DT);
      const rBx = lerp(p.prevBx, p.bx, alpha);
      const rBy = lerp(p.prevBy, p.by, alpha);
      const rTheta = lerp(p.prevTheta, p.theta, alpha);
      const rCamX = lerp(p.prevCamX, p.camX, alpha);
      const rCamY = lerp(p.prevCamY, p.camY, alpha);
      const rZoom = lerp(p.prevZoom, p.zoom, alpha);
      const rCushionMix = lerp(p.prevCushionMix, p.outroCushionMix, alpha);
      const rBrakeNorm = lerp(p.prevBrakeNorm, p.outroBrakeNorm, alpha);
      const rCenterBlend = lerp(p.prevCenterBlend, p.outroCenterBlend, alpha);
      const rColExitT = lerp(p.prevColExitT, p.outroColExitT, alpha);
      const rFlattenT = lerp(p.prevFlattenT, p.outroFlattenT, alpha);
      const rSquashY = lerp(p.prevSquashY, p.outroSquashY, alpha);

      const isOutroPhase =
        p.phase === 'outro_roll' ||
        p.phase === 'outro_tip' ||
        p.phase === 'outro_fall' ||
        p.phase === 'outro_settle' ||
        p.phase === 'outro_flatten' ||
        p.phase === 'outro_hero_hold' ||
        p.phase === 'outro_done';

      // 1. Keep canvas strictly transparent when layered over ThermalGradientCanvas so the returning
      //    Login gradient stays completely uninterrupted beneath the falling sphere and diamond!
      if (transparentBackdrop) {
        ctx.clearRect(0, 0, w, h);
      } else {
        ctx.fillStyle = STAGE_BG;
        ctx.fillRect(0, 0, w, h);
      }

      // Unified camera frame: anchored inside left 36vw during Steps 0..11,
      // sweeping smoothly via crane anchor blend to dead desktop optical center (50vw, 46.5vh) during outro_fall!
      const stageW = fullscreen ? Math.min(500, Math.max(340, w * 0.36)) : w;
      const baseScale = compact
        ? Math.min((w * 0.42) / (CAP_RX * 2), (h * 0.62) / 360)
        : Math.min((stageW * 0.69) / (CAP_RX * 2), (h * 0.50) / 380);
      const finalScale = baseScale * rZoom;

      const baseAnchorX = fullscreen ? stageW * 0.50 : w * 0.50;
      const baseAnchorY = compact ? h * 0.72 : h * 0.60;
      const targetOpticalY = compact ? h * 0.50 : h * LOCKUP_DESKTOP_OPTICAL_Y;
      const anchorScreenX = isOutroPhase ? lerp(baseAnchorX, w * 0.50, rCenterBlend) : baseAnchorX;
      const anchorScreenY = isOutroPhase ? lerp(baseAnchorY, targetOpticalY, rCenterBlend) : baseAnchorY;
      const heroRTargetPx = compact ? HERO_SPHERE_R_MOBILE : HERO_SPHERE_R_DESKTOP;

      viewportRef.current.w = w;
      viewportRef.current.h = h;
      viewportRef.current.stageW = stageW;
      viewportRef.current.baseScale = baseScale;
      viewportRef.current.anchorScreenX = anchorScreenX;
      viewportRef.current.anchorScreenY = anchorScreenY;

      if (fullscreen && container.parentElement && !isOutroPhase) {
        const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;
        const ballTopY = Math.round(anchorScreenY + (10 - 2 * BALL_R) * baseScale * restZoom);
        if (lastBallTopYRef.current !== ballTopY) {
          lastBallTopYRef.current = ballTopY;
          container.parentElement.style.setProperty('--onb-ball-top-y', `${ballTopY}px`);
        }
      }

      // 1b. Single tight pre-baked fiery orange thermal crest anchored to the physical left edge
      if (!transparentBackdrop && p.authGlowAlpha > 0.008) {
        const energy = Math.max(0, Math.min(1, p.plumeEnergy));
        const glowAlpha = Math.max(0, Math.min(1, p.authGlowAlpha));
        const basePlumeX = compact ? w * 0.12 : stageW * 0.10;
        const basePlumeY = compact ? h * 0.64 : h * 0.66;
        const driftX = p.plumeOffsetX * finalScale * 0.32;
        const plumeDrawSize = Math.min(stageW * 1.65, h * 1.35) * (0.64 + 0.36 * energy);

        ctx.save();
        ctx.globalAlpha = glowAlpha * Math.min(1, 0.25 + energy * 0.75);
        ctx.drawImage(
          sprites.authPlume,
          basePlumeX + driftX - plumeDrawSize * 0.5,
          basePlumeY - plumeDrawSize * 0.5,
          plumeDrawSize,
          plumeDrawSize
        );
        ctx.restore();
      }

      // Subtle warm bounce glow behind sphere (relaxes gently away as the returning gradient embraces center)
      const outroGlowFade = isOutroPhase ? 1 - smoothstep(clamp01(rCushionMix * 0.92 + rFlattenT * 0.5)) : 1;
      if (p.ballAlpha > 0.02 && outroGlowFade > 0.02) {
        const sphereScreenX = anchorScreenX + (rBx - rCamX) * finalScale;
        const sphereScreenY = anchorScreenY + (rBy - rCamY) * finalScale - BALL_R * 0.85 * finalScale;
        const glowDraw = Math.min(stageW * 0.92, h * (isLaunchingRef.current ? 0.88 : 0.74));
        const boost = isFinalStep || p.toStep >= maxStep ? 0.85 : 0.58;
        ctx.save();
        ctx.globalAlpha = p.ballAlpha * boost * outroGlowFade;
        ctx.drawImage(
          sprites.ballGlow,
          sphereScreenX + BALL_R * 0.18 * finalScale - glowDraw * 0.5,
          sphereScreenY - glowDraw * 0.5,
          glowDraw,
          glowDraw
        );
        ctx.restore();
      }

      // 1c. Monolithic vermilion-crimson rolling ground ledge rising smoothly from beneath the bottom bezel
      const activeFloorRise =
        p.phase === 'launch_roll' || p.phase === 'launch_tip' ? p.floorRiseOffset : 0;
      const floorRisePx = activeFloorRise * finalScale;
      if (p.floorAlpha > 0.01) {
        const contactLineY =
          anchorScreenY + (p.launchStartY - p.camY) * finalScale + 10 * finalScale + floorRisePx;
        const floorEdgeX = anchorScreenX + (p.launchTipX - p.camX) * finalScale;
        const deckBackPx = sprites.groundDeckBack * finalScale;
        const deckFrontPx = sprites.groundDeckFront * finalScale;
        const floorTopY = contactLineY - deckBackPx;
        const floorDrawW = sprites.groundW * finalScale;
        const floorDrawH = sprites.groundH * finalScale;

        if (floorEdgeX > -12 && floorTopY < h + 20) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.floorAlpha));

          // 1 blit of pre-baked monolithic terrace (exact column cap, crimson side shading & stipple grain!)
          ctx.drawImage(
            sprites.launchGround,
            floorEdgeX - floorDrawW,
            floorTopY,
            floorDrawW,
            floorDrawH
          );

          // Real grounded cast shadow & pinpoint contact AO kiss clipped strictly to the vermilion top deck
          const heightAboveFloor = p.launchStartY - p.by;
          if (p.ballAlpha > 0.01 && heightAboveFloor >= -36) {
            const hf = Math.max(0, heightAboveFloor);
            const altNorm = hf / 240;
            const rayCos = -0.87;
            const raySin = 0.49;
            const rayAngle = Math.atan2(raySin, rayCos);
            const ballScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;
            const projX = ballScreenX + hf * rayCos * 0.44 * finalScale;
            const projY = contactLineY + Math.max(0, hf * raySin * 0.24 * finalScale);
            const castAlpha = (0.88 / (1 + altNorm * 1.75)) * p.ballAlpha;

            ctx.save();
            ctx.beginPath();
            ctx.rect(-24, floorTopY, Math.max(0, floorEdgeX + 24), deckBackPx + deckFrontPx + 6 * finalScale);
            ctx.clip();

            if (castAlpha > 0.015) {
              const csScaleX = finalScale * (1 + altNorm * 0.28);
              const csScaleY = finalScale * (1 + altNorm * 0.40);
              ctx.save();
              ctx.translate(projX, projY);
              ctx.rotate(rayAngle);
              ctx.globalAlpha = Math.min(1, p.floorAlpha * castAlpha);
              ctx.drawImage(
                sprites.castShadow,
                -56 * csScaleX,
                -(sprites.castShadowH * 0.5) * csScaleY,
                sprites.castShadowW * csScaleX,
                sprites.castShadowH * csScaleY
              );
              ctx.restore();
            }

            // Tight contact AO + dark pinpoint kiss beneath bottom pole while touching the vermilion deck
            const edgeFade = Math.max(0, Math.min(1, (p.launchTipX + 24 - p.bx) / 52));
            const contactAlpha = Math.exp(-hf / 20) * edgeFade * p.ballAlpha;
            if (contactAlpha > 0.02) {
              const ctDrawW = sprites.contactShadowW * finalScale;
              const ctDrawH = sprites.contactShadowH * finalScale;
              ctx.save();
              ctx.globalAlpha = Math.min(1, p.floorAlpha * contactAlpha);
              ctx.drawImage(
                sprites.contactShadow,
                ballScreenX - ctDrawW * 0.5,
                contactLineY - ctDrawH * 0.5,
                ctDrawW,
                ctDrawH
              );
              ctx.restore();
            }

            ctx.restore();
          }

          ctx.restore();
        }
      }

      // ------------------------------------------------------------------
      // 1d. OPTION B — THERMAL CUSHION ARREST:
      // Graceful departure exit — keep Column 11 anchored to its departure plane (so the crane sweep to
      // center never drags it back into frame), gently receding up-and-left and dissolving well before settle!
      // ------------------------------------------------------------------
      const handoffFade =
        p.phase === 'outro_done'
          ? 1 - clamp01(p.outroDoneSec / OUTRO_HANDOFF_FADE_SEC)
          : 1;
      const isPostFallOutro =
        p.phase === 'outro_settle' ||
        p.phase === 'outro_flatten' ||
        p.phase === 'outro_hero_hold' ||
        p.phase === 'outro_done';
      const colOutroFade = isOutroPhase
        ? isPostFallOutro
          ? 0
          : 1 - smoothstep(clamp01((rColExitT - 0.14) / 0.86))
        : 1;
      const colRecedeEase = rColExitT * rColExitT;
      const colRecedeX = isOutroPhase ? -colRecedeEase * (compact ? 110 : 210) : 0;
      const colRecedeY = isOutroPhase ? -colRecedeEase * (compact ? 65 : 135) : 0;
      const colScale = isOutroPhase ? finalScale * (1 - rColExitT * 0.085) : finalScale;
      const colAnchorX = isOutroPhase ? baseAnchorX : anchorScreenX;
      const colAnchorY = isOutroPhase ? baseAnchorY : anchorScreenY;

      // 2. Render active physical columns (world-space camera motion + graceful recede carries Step 11 cleanly off top-left)
      const sortedVisible = Array.from(p.visibleSteps).sort((a, b) => a - b);
      for (const sIdx of sortedVisible) {
        if (isOutroPhase && colOutroFade <= 0.01) continue;
        const colPos = columnWorldCenter(sIdx);
        const sx = colAnchorX + (colPos.x - rCamX) * finalScale + colRecedeX;
        const sy = colAnchorY + (colPos.y - rCamY) * finalScale + colRecedeY;
        if (isOutroPhase && sx + sprites.colW * 0.5 * colScale < -40) continue;

        const distNorm = Math.hypot(
          (colPos.x - rCamX) / COL_SPACING_X,
          (colPos.y - rCamY) / Math.max(200, COL_STEP_DROP_Y * 1.35)
        );
        const colAlpha = isOutroPhase
          ? colOutroFade
          : Math.max(0, Math.min(1, 1 - Math.max(0, distNorm - 0.20) * 0.88));
        if (colAlpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = colAlpha;
        ctx.drawImage(
          sprites.column,
          sx - sprites.colW * 0.5 * colScale,
          sy - (sprites.colPadTop + CAP_RY) * colScale,
          sprites.colW * colScale,
          sprites.colH * colScale
        );

        // Directional cast shadow clipped to the column cap
        const dxToBall = rBx - colPos.x;
        const heightAboveCap = colPos.y - rBy;
        if (Math.abs(dxToBall) < CAP_RX * 1.48 && heightAboveCap >= -42) {
          const rayCos = -0.87;
          const raySin = 0.49;
          const rayAngle = Math.atan2(raySin, rayCos);
          const hAbove = Math.max(0, heightAboveCap);
          const altNorm = hAbove / 260;
          const projX = dxToBall + hAbove * rayCos * 0.44;
          const projY = hAbove * raySin * 0.38;
          const lateralDist = Math.abs(projX) / (CAP_RX * 1.32);
          const proximity = Math.max(0, 1 - Math.max(0, lateralDist - 0.18) * 1.12);
          const baseAlpha = (0.90 / (1 + altNorm * 1.75)) * proximity * colAlpha * p.ballAlpha;

          if (baseAlpha > 0.015) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(sx, sy, CAP_RX * colScale, CAP_RY * colScale, 0, 0, Math.PI * 2);
            ctx.clip();

            const anchorX = sx + projX * colScale;
            const anchorY = sy + (8 + projY) * colScale;
            const spread = 1 + altNorm * 0.42;
            const csScaleX = colScale * (1 + altNorm * 0.28);
            const csScaleY = colScale * spread;
            ctx.save();
            ctx.translate(anchorX, anchorY);
            ctx.rotate(rayAngle);
            ctx.globalAlpha = Math.min(1, baseAlpha);
            ctx.drawImage(
              sprites.castShadow,
              -56 * csScaleX,
              -(sprites.castShadowH * 0.5) * csScaleY,
              sprites.castShadowW * csScaleX,
              sprites.castShadowH * csScaleY
            );
            ctx.restore();

            const contactFade = Math.exp(-hAbove / 20);
            const contactAlpha = contactFade * proximity * colAlpha;
            if (contactAlpha > 0.02) {
              const ctDrawW = sprites.contactShadowW * colScale;
              const ctDrawH = sprites.contactShadowH * colScale;
              ctx.save();
              ctx.globalAlpha = Math.min(1, contactAlpha);
              ctx.drawImage(
                sprites.contactShadow,
                sx + dxToBall * colScale - ctDrawW * 0.5,
                sy + 9.5 * colScale - ctDrawH * 0.5,
                ctDrawW,
                ctDrawH
              );
              ctx.restore();
            }
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // 3. Draw Sphere with rich dynamic ceramic lighting + returning-gradient cross-lit bounce (outro_fall/settle)
      //    + directional gallery-exposure flattening into exact flat #CF5A2E diamond (outro_flatten!)
      if (p.ballAlpha > 0.01 && handoffFade > 0.004) {
        const drawSphereDynamicLighting = (
          lx: number,
          ly: number,
          rDraw: number,
          hAboveSurf: number,
          weight: number,
          screenX: number = lx
        ) => {
          if (weight <= 0.01 || rDraw <= 2) return;
          const surfProximity = Math.exp(-hAboveSurf / 135) * weight;
          const contactProximity = Math.exp(-hAboveSurf / 28) * weight;
          const lampBiasX = Math.max(
            -0.6,
            Math.min(0.8, (screenX - w * 0.35) / Math.max(260, w * 0.55))
          );

          const specX = lx + rDraw * (0.48 + lampBiasX * 0.14);
          const specY = ly + rDraw * (0.20 - Math.min(0.14, hAboveSurf / 1400));
          ctx.save();
          ctx.translate(specX, specY);
          ctx.scale(1, 0.78);
          const specR = rDraw * 0.60;
          const specGrad = ctx.createRadialGradient(0, 0, rDraw * 0.02, 0, 0, specR);
          const specAlpha = (0.14 + Math.max(0, lampBiasX) * 0.08) * weight;
          specGrad.addColorStop(0, `rgba(255, 240, 228, ${specAlpha.toFixed(3)})`);
          specGrad.addColorStop(0.45, `rgba(255, 198, 172, ${(specAlpha * 0.38).toFixed(3)})`);
          specGrad.addColorStop(1, 'rgba(255, 198, 172, 0)');
          ctx.fillStyle = specGrad;
          ctx.fillRect(-specR, -specR, specR * 2, specR * 2);
          ctx.restore();

          if (surfProximity > 0.03) {
            const bGrad = ctx.createRadialGradient(
              lx + rDraw * 0.08,
              ly + rDraw * 0.96,
              rDraw * 0.06,
              lx,
              ly + rDraw * 0.58,
              rDraw * 0.98
            );
            bGrad.addColorStop(0, `rgba(255, 68, 22, ${(0.28 * surfProximity).toFixed(3)})`);
            bGrad.addColorStop(0.45, `rgba(255, 42, 8, ${(0.12 * surfProximity).toFixed(3)})`);
            bGrad.addColorStop(1, 'rgba(255, 42, 8, 0)');
            ctx.fillStyle = bGrad;
            ctx.fillRect(lx - rDraw, ly - rDraw, rDraw * 2, rDraw * 2);
          }

          if (contactProximity > 0.04) {
            const aoGrad = ctx.createRadialGradient(
              lx - rDraw * 0.06,
              ly + rDraw * 1.03,
              rDraw * 0.02,
              lx - rDraw * 0.04,
              ly + rDraw * 0.96,
              rDraw * 0.56
            );
            aoGrad.addColorStop(0, `rgba(38, 0, 0, ${(0.46 * contactProximity).toFixed(3)})`);
            aoGrad.addColorStop(0.5, `rgba(54, 0, 0, ${(0.18 * contactProximity).toFixed(3)})`);
            aoGrad.addColorStop(1, 'rgba(54, 0, 0, 0)');
            ctx.fillStyle = aoGrad;
            ctx.fillRect(lx - rDraw, ly - rDraw, rDraw * 2, rDraw * 2);
          }

          const rimAlpha = 0.16 * weight;
          if (rimAlpha > 0.01) {
            ctx.strokeStyle = `rgba(255, 194, 166, ${rimAlpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(1, 2.2 * (rDraw / BALL_R));
            ctx.beginPath();
            ctx.arc(lx, ly, Math.max(1, rDraw - 0.8), Math.PI * 0.96, Math.PI * 1.48);
            ctx.stroke();
          }
        };

        // Helper: cross-lit ambient bounce synced with the returning Login ThermalGradientCanvas
        const drawAmbientReturnBounce = (cx: number, cy: number, rad: number, mix: number) => {
          if (mix <= 0.01 || rad <= 2) return;
          // Bottom-left warm vermilion kiss reflecting the returning bottom-left drape
          const blGrad = ctx.createRadialGradient(
            cx - rad * 0.62,
            cy + rad * 0.58,
            rad * 0.04,
            cx - rad * 0.42,
            cy + rad * 0.42,
            rad * 0.96
          );
          blGrad.addColorStop(0, `rgba(255, 86, 42, ${(0.28 * mix).toFixed(3)})`);
          blGrad.addColorStop(0.5, `rgba(255, 62, 16, ${(0.10 * mix).toFixed(3)})`);
          blGrad.addColorStop(1, 'rgba(255, 62, 16, 0)');
          ctx.fillStyle = blGrad;
          ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

          // Top-right delicate peach light wrap reflecting the returning top-right counterbalance
          const trGrad = ctx.createRadialGradient(
            cx + rad * 0.64,
            cy - rad * 0.58,
            rad * 0.02,
            cx + rad * 0.46,
            cy - rad * 0.40,
            rad * 0.88
          );
          trGrad.addColorStop(0, `rgba(255, 224, 200, ${(0.30 * mix).toFixed(3)})`);
          trGrad.addColorStop(0.48, `rgba(255, 198, 168, ${(0.12 * mix).toFixed(3)})`);
          trGrad.addColorStop(1, 'rgba(255, 198, 168, 0)');
          ctx.fillStyle = trGrad;
          ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        };

        const isCushionActive =
          p.phase === 'outro_fall' ||
          p.phase === 'outro_settle' ||
          p.phase === 'outro_flatten' ||
          p.phase === 'outro_hero_hold' ||
          p.phase === 'outro_done';

        const isFlattenOrDone =
          p.phase === 'outro_flatten' ||
          p.phase === 'outro_hero_hold' ||
          p.phase === 'outro_done';

        const ballVisualScale = finalScale * Math.min(1, p.ballScale);
        // Pure real-world coordinates projected through the continuous crane camera (ZERO fake Bézier override!)
        let sphereCenterX = anchorScreenX + (rBx - rCamX) * finalScale;
        let sphereCenterY = anchorScreenY + (rBy - rCamY) * finalScale + 10 * finalScale - BALL_R * ballVisualScale;
        let rDraw = BALL_R * ballVisualScale;

        // Whisper-soft displaced thermal updraft cushion directly beneath the falling sphere while braking
        if (p.phase === 'outro_fall' && rCushionMix > 0.04 && rBrakeNorm > 0.02) {
          const haloAlpha = clamp01(rCushionMix * rBrakeNorm * 0.44);
          if (haloAlpha > 0.012) {
            const cushionW = rDraw * (2.35 + rBrakeNorm * 0.95);
            const cushionH = rDraw * (0.90 + rBrakeNorm * 0.28);
            const cushionY = sphereCenterY + rDraw * 0.92;
            ctx.save();
            ctx.translate(sphereCenterX, cushionY);
            ctx.scale(1, cushionH / cushionW);
            const cGrad = ctx.createRadialGradient(0, 0, cushionW * 0.06, 0, 0, cushionW);
            cGrad.addColorStop(0.0, `rgba(255, 118, 66, ${(haloAlpha * 0.72).toFixed(3)})`);
            cGrad.addColorStop(0.45, `rgba(255, 198, 168, ${(haloAlpha * 0.36).toFixed(3)})`);
            cGrad.addColorStop(1.0, 'rgba(255, 224, 200, 0)');
            ctx.fillStyle = cGrad;
            ctx.fillRect(-cushionW, -cushionW, cushionW * 2, cushionW * 2);
            ctx.restore();
          }
        }

        if (isFlattenOrDone) {
          // Subtle final lock onto exact optical center (typically < 1px spring residual)
          const lockEase = smootherstep(clamp01(rFlattenT / 0.16));
          sphereCenterX = lerp(sphereCenterX, w * 0.50, lockEase);
          sphereCenterY = lerp(sphereCenterY, targetOpticalY, lockEase);
          const startR = lerp(rDraw, heroRTargetPx, lockEase);

          // Slow Photorealistic Studio-Exposure Transformation:
          // 1) Warm fill light opens the lower shadow pole first
          // 2) Outer silhouette continuously relaxes from circle -> official 45° rounded #CF5A2E diamond
          // 3) Specular ceramic dome widens like a diffusing softbox into print-matte terracotta
          // 4) Fine bevel rim highlight & tactile analog ceramic grain exhale smoothly away
          const targetDiamondHalf = compact ? HERO_DIAMOND_HALF_MOBILE : HERO_DIAMOND_HALF_DESKTOP;
          const shapeEase = smootherstep(clamp01((rFlattenT - 0.05) / 0.90));
          const fillShadowEase = smootherstep(clamp01(rFlattenT / 0.72));
          const domeLiftEase = smootherstep(clamp01((rFlattenT - 0.08) / 0.86));
          const grainRemain = 1 - smoothstep(clamp01((rFlattenT - 0.22) / 0.64));
          const halfSide = lerp(startR, targetDiamondHalf, shapeEase);
          const cornerR = lerp(startR, targetDiamondHalf * 0.35, shapeEase);
          const localAngle = Math.PI / 4;
          const baseAlpha = clamp01(p.ballAlpha * handoffFade);

          // Grounded warm atmospheric gallery shadow behind the transforming mark
          // (smoothly matches AtriumLaunchLoader's dissolving contact shadow for zero seam!)
          const shadowAlpha = lerp(0.16, 0.10, shapeEase) * baseAlpha;
          if (shadowAlpha > 0.008) {
            ctx.save();
            ctx.translate(sphereCenterX, sphereCenterY + lerp(14, 10, shapeEase) * (halfSide / 50));
            ctx.scale(1, 0.82);
            const shR = halfSide * lerp(1.52, 1.38, shapeEase);
            const shGrad = ctx.createRadialGradient(0, 0, halfSide * 0.12, 0, 0, shR);
            shGrad.addColorStop(0.0, `rgba(68, 24, 10, ${shadowAlpha.toFixed(3)})`);
            shGrad.addColorStop(0.48, `rgba(128, 52, 24, ${(shadowAlpha * 0.42).toFixed(3)})`);
            shGrad.addColorStop(1.0, 'rgba(128, 52, 24, 0)');
            ctx.fillStyle = shGrad;
            ctx.fillRect(-shR, -shR, shR * 2, shR * 2);
            ctx.restore();
          }

          ctx.save();
          ctx.globalAlpha = baseAlpha;
          ctx.translate(sphereCenterX, sphereCenterY);
          ctx.rotate(localAngle);
          traceRoundedSquare(ctx, halfSide, cornerR);
          ctx.clip();

          // Layer A: Exact flat official Atrium Orange (#CF5A2E) matte keystone
          ctx.fillStyle = `rgb(${BRAND_ORANGE_RGB[0]}, ${BRAND_ORANGE_RGB[1]}, ${BRAND_ORANGE_RGB[2]})`;
          ctx.fillRect(-halfSide - 2, -halfSide - 2, (halfSide + 2) * 2, (halfSide + 2) * 2);

          // Layer B: Residual 3D ceramic dome & lighting smoothly relaxing under dual studio softboxes
          if (domeLiftEase < 0.996 || grainRemain > 0.01) {
            const spriteDraw = halfSide * (sprites.ballSize / BALL_R);
            ctx.save();
            ctx.rotate(-localAngle);

            if (domeLiftEase < 0.996) {
              const domeAlpha = 1 - domeLiftEase;
              ctx.save();
              ctx.globalAlpha = clamp01(baseAlpha * domeAlpha);
              ctx.drawImage(
                sprites.ballLit,
                -spriteDraw * 0.5,
                -spriteDraw * 0.5,
                spriteDraw,
                spriteDraw
              );
              drawSphereDynamicLighting(0, 0, halfSide, 220, domeAlpha, sphereCenterX);
              drawAmbientReturnBounce(0, 0, halfSide, domeAlpha);
              ctx.restore();

              // Progressive shadow-pole fill: warm terracotta-coral glaze rises from lower-left first,
              // softening deep ceramic shadow before the whole surface cools evenly into flat #CF5A2E
              if (fillShadowEase > 0.01) {
                const fillGrad = ctx.createRadialGradient(
                  -halfSide * 0.36,
                  halfSide * 0.42,
                  halfSide * 0.08,
                  -halfSide * 0.08,
                  halfSide * 0.14,
                  halfSide * lerp(1.05, 1.95, fillShadowEase)
                );
                const fillA = clamp01(fillShadowEase * (1 - domeLiftEase * 0.55) * 0.58);
                fillGrad.addColorStop(0.0, `rgba(218, 102, 56, ${fillA.toFixed(3)})`);
                fillGrad.addColorStop(0.58, `rgba(207, 90, 46, ${(fillA * 0.58).toFixed(3)})`);
                fillGrad.addColorStop(1.0, 'rgba(207, 90, 46, 0)');
                ctx.fillStyle = fillGrad;
                ctx.fillRect(-halfSide * 1.6, -halfSide * 1.6, halfSide * 3.2, halfSide * 3.2);
              }
            }

            // Unified fine analog ceramic stipple grain stays tactile past the shadow lift, then exhales away
            if (grainRemain > 0.01) {
              ctx.save();
              ctx.globalAlpha = clamp01(baseAlpha * grainRemain * 0.80);
              ctx.rotate(rTheta);
              ctx.drawImage(
                sprites.ballGrain,
                -spriteDraw * 0.5,
                -spriteDraw * 0.5,
                spriteDraw,
                spriteDraw
              );
              ctx.restore();
            }

            // Broad directional softbox exposure wash gliding gracefully from upper-right across the face
            const washPeak = Math.sin(clamp01(rFlattenT) * Math.PI);
            if (washPeak > 0.015) {
              const sweepR = halfSide * lerp(0.95, 2.15, domeLiftEase);
              const sweepX = lerp(halfSide * 0.58, -halfSide * 0.08, domeLiftEase);
              const sweepY = lerp(-halfSide * 0.56, halfSide * 0.06, domeLiftEase);
              const keyWash = ctx.createRadialGradient(
                sweepX,
                sweepY,
                halfSide * 0.03,
                sweepX,
                sweepY,
                sweepR
              );
              keyWash.addColorStop(0.0, `rgba(255, 238, 224, ${(0.26 * washPeak).toFixed(3)})`);
              keyWash.addColorStop(0.45, `rgba(255, 204, 174, ${(0.14 * washPeak).toFixed(3)})`);
              keyWash.addColorStop(1.0, 'rgba(255, 204, 174, 0)');
              ctx.fillStyle = keyWash;
              ctx.fillRect(-halfSide * 1.6, -halfSide * 1.6, halfSide * 3.2, halfSide * 3.2);
            }

            ctx.restore();

            // Layer C: Subtle upper-bevel Fresnel edge highlight tracing the freshly formed diamond rim
            // and melting completely flat so the final handoff stays razor-sharp print matte
            const rimLife = Math.sin(clamp01((rFlattenT - 0.08) / 0.84) * Math.PI);
            if (rimLife > 0.02) {
              ctx.save();
              const inset = Math.max(0.75, halfSide * 0.022);
              traceRoundedSquare(ctx, halfSide - inset, Math.max(1, cornerR - inset));
              const rimGrad = ctx.createLinearGradient(0, -halfSide, 0, halfSide);
              rimGrad.addColorStop(0.0, `rgba(255, 236, 222, ${(0.34 * rimLife).toFixed(3)})`);
              rimGrad.addColorStop(0.45, `rgba(255, 210, 184, ${(0.12 * rimLife).toFixed(3)})`);
              rimGrad.addColorStop(1.0, `rgba(116, 36, 12, ${(0.14 * rimLife).toFixed(3)})`);
              ctx.strokeStyle = rimGrad;
              ctx.lineWidth = Math.max(1, 1.9 * (halfSide / 50));
              ctx.stroke();
              ctx.restore();
            }
          }

          ctx.restore();
        } else {
          const drawBallSize = sprites.ballSize * (rDraw / BALL_R);
          const scaleY = isOutroPhase ? rSquashY : 1;
          const scaleX = scaleY !== 1 ? 1 / Math.sqrt(Math.max(0.85, scaleY)) : 1;

          // Velocity-coupled ember wake strictly for opening left-edge launch
          if (!isOutroPhase && p.wakeAlpha > 0.015) {
            const speed = Math.hypot(p.vx, p.vy);
            if (speed > 40) {
              const moveAngle = Math.atan2(p.vy, p.vx);
              const stretch = Math.min(2.15, 0.55 + speed / 680);
              const wakeDrawW = BALL_R * 2.9 * stretch * ballVisualScale;
              const wakeDrawH = BALL_R * 2.1 * (1 - Math.min(0.28, speed / 3600)) * ballVisualScale;
              ctx.save();
              ctx.translate(sphereCenterX, sphereCenterY);
              ctx.rotate(moveAngle);
              ctx.globalAlpha = Math.max(0, Math.min(0.88, p.wakeAlpha));
              ctx.drawImage(
                sprites.emberWake,
                -wakeDrawW * 0.82,
                -wakeDrawH * 0.5,
                wakeDrawW,
                wakeDrawH
              );
              ctx.restore();
            }
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.ballAlpha));
          ctx.translate(sphereCenterX, sphereCenterY);
          if (scaleY !== 1) ctx.scale(scaleX, scaleY);
          ctx.beginPath();
          ctx.arc(0, 0, rDraw, 0, Math.PI * 2);
          ctx.clip();

          ctx.drawImage(
            sprites.ballLit,
            -drawBallSize * 0.5,
            -drawBallSize * 0.5,
            drawBallSize,
            drawBallSize
          );

          ctx.save();
          ctx.rotate(rTheta);
          ctx.drawImage(sprites.ballGrain, -drawBallSize * 0.5, -drawBallSize * 0.5, drawBallSize, drawBallSize);
          ctx.restore();

          const surfaceY = columnWorldCenter(p.toStep).y;
          const hAboveSurf = isCushionActive ? Math.max(0, Math.max(surfaceY - rBy, rCushionMix * 220)) : Math.max(0, surfaceY - rBy);
          drawSphereDynamicLighting(0, 0, rDraw, hAboveSurf, 1, sphereCenterX);

          // Cross-lit ambient bounce arrives smoothly inside the sphere as the returning ThermalGradientCanvas cushions it
          if (isCushionActive) {
            const bounceMix = p.phase === 'outro_settle' ? 1 : smoothstep(clamp01(rCushionMix * 1.15));
            drawAmbientReturnBounce(0, 0, rDraw, bounceMix);
          }

          ctx.restore();
        }
      }

      ctx.restore();
    };

    drawFrameRef.current = draw;
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    return () => {
      mountedRef.current = false;
      ro?.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [compact, fullscreen, isFinalStep, maxStep, transparentBackdrop]);

  const stepPhysics = (dt: number) => {
    const p = physRef.current;
    // Snapshot state prior to stepping for smooth fixed-timestep render interpolation
    p.prevBx = p.bx;
    p.prevBy = p.by;
    p.prevTheta = p.theta;
    p.prevCamX = p.camX;
    p.prevCamY = p.camY;
    p.prevZoom = p.zoom;
    p.prevCushionMix = p.outroCushionMix;
    p.prevBrakeNorm = p.outroBrakeNorm;
    p.prevCenterBlend = p.outroCenterBlend;
    p.prevColExitT = p.outroColExitT;
    p.prevFlattenT = p.outroFlattenT;
    p.prevSquashY = p.outroSquashY;

    const fromPos = columnWorldCenter(p.fromStep);
    const targetPos = columnWorldCenter(p.toStep);
    const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;

    // --- 1. Rigid-Body Sphere Simulation ---
    if (p.phase === 'auth_idle') {
      // Quiet fiery orange thermal crest hugging the physical left edge (zero idle CPU drain)
      p.authGlowAlpha = 1;
      p.plumeEnergy = 1;
      p.plumeEnergyV = 0;
      p.plumeOffsetX = 0;
      p.plumeOffsetY = 0;
      p.plumeVx = 0;
      p.plumeVy = 0;
      p.wakeAlpha = 0;
      p.ballAlpha = 0;
      p.floorAlpha = 0;
      p.floorRiseOffset = 0;
      return;
    } else if (p.phase === 'launch_roll') {
      // Beat 1: Sculpted vermilion terrace rises smoothly from below the bottom bezel while sphere rolls onto it
      p.launchSec += dt;
      p.ballAlpha = 1;
      p.ballScale = 1;
      const riseT = Math.max(0, Math.min(1, p.launchSec / 0.38));
      const riseEase = riseT * riseT * riseT * (riseT * (riseT * 6 - 15) + 10);
      const startRise = compact ? 115 : 165;
      p.floorRiseOffset = startRise * (1 - riseEase);
      const floorFadeT = Math.max(0, Math.min(1, p.launchSec / 0.18));
      p.floorAlpha = floorFadeT * floorFadeT * (3 - 2 * floorFadeT);

      // Natural stone rolling resistance + subtle aerodynamic drag slowing gracefully into the cliff edge
      const dragVx = p.vx * Math.max(0, 1 - AIR_DRAG * 0.65 * dt);
      const nextVx = Math.max(p.launchLipSpeed, dragVx - p.launchRollDecel * dt);
      p.vx = nextVx;
      p.vy = 0;
      p.bx += p.vx * dt;
      p.by = p.launchStartY;
      p.omega = p.vx / BALL_R;
      p.theta += p.omega * dt;

      // Smooth monotonic plume drain & delicate wake as sphere separates from bottom-left orange glow
      const distFromEdge = Math.max(0, p.bx - p.launchStartX);
      const tether = Math.exp(-distFromEdge / 310);
      const pTargetX = distFromEdge * 0.22 * tether;
      const pOmega = 5.8;
      p.plumeVx += (pOmega * pOmega * (pTargetX - p.plumeOffsetX) - 2 * 1.02 * pOmega * p.plumeVx) * dt;
      p.plumeOffsetX += p.plumeVx * dt;
      p.plumeOffsetY = 0;
      const energyTarget = Math.min(p.plumeEnergy, tether * 0.92);
      const eOmega = 4.6;
      const ea = eOmega * eOmega * (energyTarget - p.plumeEnergy) - 2 * 1.02 * eOmega * p.plumeEnergyV;
      p.plumeEnergyV += ea * dt;
      p.plumeEnergy = Math.max(0, Math.min(p.plumeEnergy, p.plumeEnergy + p.plumeEnergyV * dt));
      p.authGlowAlpha = Math.max(0, Math.min(1, p.plumeEnergy));

      const wakeTarget = Math.min(0.28, (p.vx / 700) * tether * 0.56);
      p.wakeAlpha += (wakeTarget - p.wakeAlpha) * Math.min(1, dt * 8);

      if (p.bx >= p.launchLipX) {
        p.bx = p.launchLipX;
        p.phase = 'launch_tip';
      }
    } else if (p.phase === 'launch_tip') {
      // Beat 2: Edge-fulcrum tip-over governed by solid-sphere parallel-axis inertia (I_rim = 7/5 m R²)
      p.launchSec += dt;
      const span = Math.max(12, p.launchTipX - p.launchLipX);
      const tipProgress = Math.max(0, Math.min(1, (p.bx - p.launchLipX) / span));
      const phi = tipProgress * (Math.PI * 0.36);
      const tangentialG = (5 / 7) * GRAVITY * Math.max(0.18, Math.sin(phi));
      p.vy += tangentialG * dt;
      // Subtle gravitational horizontal deceleration during roll-over crest before separation
      p.vx = Math.max(compact ? 235 : 285, p.vx * Math.max(0, 1 - 0.58 * dt));
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega = (Math.hypot(p.vx, p.vy * 0.42) / BALL_R) * 0.96;
      p.theta += p.omega * dt;

      p.floorRiseOffset = 0;
      const tipFade = tipProgress * tipProgress * (3 - 2 * tipProgress);
      p.floorAlpha = Math.max(0, 1 - tipFade * 0.25);
      p.plumeEnergy = Math.max(0, p.plumeEnergy - dt * 1.6);
      p.authGlowAlpha = Math.max(0, Math.min(1, p.plumeEnergy));
      p.wakeAlpha = Math.max(0, p.wakeAlpha - dt * 1.3);

      if (p.bx >= p.launchTipX) {
        // Solve exact drag-compensated ballistic vx so gravity fall hits Column 0's left cap dead-on
        p.launchTipY = p.by;
        const remDropY = Math.max(12, targetPos.y - p.by);
        const disc = p.vy * p.vy + 2 * GRAVITY * remDropY;
        const tFall = Math.max(0.10, (-p.vy + Math.sqrt(disc)) / GRAVITY);
        const dragComp = Math.max(0.85, 1 - 0.5 * AIR_DRAG * tFall);
        p.vx = (p.touchdownX - p.bx) / (tFall * dragComp);
        p.phase = 'launch_fall';
      }
    } else if (p.phase === 'launch_fall') {
      // Beat 3: Pure Newtonian gravity freefall onto Column 0's flat cap (restitution e = 0 -> ZERO bounce!)
      p.launchSec += dt;
      p.vy += GRAVITY * dt;
      p.vx *= Math.max(0, 1 - AIR_DRAG * dt);
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega *= Math.max(0, 1 - 0.08 * dt);
      p.theta += p.omega * dt;

      const fallSpan = Math.max(20, targetPos.y - p.launchTipY);
      const dropFrac = Math.max(0, Math.min(1, (p.by - p.launchTipY) / fallSpan));
      const fT = Math.max(0, Math.min(1, dropFrac / 0.72));
      p.floorAlpha = 0.75 * (1 - fT * fT * (3 - 2 * fT));
      p.plumeEnergy = Math.max(0, p.plumeEnergy - dt * 2.2);
      p.authGlowAlpha = Math.max(0, Math.min(1, p.plumeEnergy));
      p.wakeAlpha = Math.max(0, p.wakeAlpha - dt * 2.4);

      if (p.vy > 0 && p.by >= targetPos.y) {
        const impactVy = p.vy;
        p.by = targetPos.y;
        p.vy = 0;
        p.ballAlpha = 1;
        p.ballScale = 1;
        p.floorAlpha = 0;

        // Velvety ceramic weight absorption into column & fluid-head camera — zero harsh bounce
        const thudImpulse = Math.min(86, impactVy * 0.078);
        p.camVy += thudImpulse;

        // Classical rough-surface rolling-slip impulse for a solid sphere: (5/7)v + (2/7)(omega * R)
        const remRoll = targetPos.x - p.bx;
        const rollDir = Math.sign(remRoll) || 1;
        const dist = Math.max(12, Math.abs(remRoll));
        const postImpactVx = ((5 / 7) * p.vx + (2 / 7) * p.omega * BALL_R) * 0.80;
        const entrySpeed = Math.max(compact ? 265 : 285, Math.min(420, Math.abs(postImpactVx)));
        p.rollDir = rollDir;
        p.vx = rollDir * entrySpeed;
        p.arrestDecel = (entrySpeed * entrySpeed) / (2 * dist);
        p.phase = 'roll_arrest';
      }
    } else if (p.phase === 'roll_off') {
      // Smooth initial push impulse coasting heavy ceramic sphere toward the right lip
      const distRemaining = Math.max(0, p.lipX - p.bx);
      const cruiseVx = p.freefallVx * 0.90;
      const ax = (cruiseVx - p.vx) * 6.4;
      p.vx += ax * dt;
      p.bx += p.vx * dt;
      p.by = fromPos.y;
      // True no-slip rolling kinematics: omega = v / R
      p.omega = p.vx / BALL_R;
      p.theta += p.omega * dt;

      if (distRemaining <= 3 || p.bx >= p.lipX) {
        p.phase = 'tipping';
        p.vy = 0;
      }
    } else if (p.phase === 'tipping') {
      // Edge-fulcrum tip-over governed by solid-sphere parallel-axis inertia (I_rim = 7/5 m R²)
      const tipX = fromPos.x + CAP_RX * 0.96;
      const span = Math.max(12, tipX - p.lipX);
      const tipProgress = Math.max(0, Math.min(1, (p.bx - p.lipX) / span));
      const phi = tipProgress * (Math.PI * 0.31); // sweeps smoothly past ~54° separation angle
      const tangentialG = (5 / 7) * GRAVITY * Math.max(0.18, Math.sin(phi));
      p.vy += tangentialG * dt;
      p.vx += (p.freefallVx - p.vx) * 5.2 * dt;
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      // Carry forward angular momentum as sphere pivots over the rounded edge
      p.omega = (Math.hypot(p.vx, p.vy * 0.4) / BALL_R) * 0.96;
      p.theta += p.omega * dt;

      if (p.bx >= tipX) {
        // Solve exact launch vx (with first-order air-drag compensation) to touch down on left half of lower cap
        const remDropY = Math.max(10, targetPos.y - p.by);
        const disc = p.vy * p.vy + 2 * GRAVITY * remDropY;
        const tFall = Math.max(0.08, (-p.vy + Math.sqrt(disc)) / GRAVITY);
        const dragComp = Math.max(0.85, 1 - 0.5 * AIR_DRAG * tFall);
        p.vx = (p.touchdownX - p.bx) / (tFall * dragComp);
        p.phase = 'freefall';
      }
    } else if (p.phase === 'freefall') {
      // Pure Newtonian ballistic fall under constant gravity + subtle air drag (ZERO bounce!)
      p.vy += GRAVITY * dt;
      p.vx *= Math.max(0, 1 - AIR_DRAG * dt);
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      // Preserve angular momentum mid-air with tiny air drag
      p.omega *= Math.max(0, 1 - 0.10 * dt);
      p.theta += p.omega * dt;

      // Inelastic touchdown on the flat lower cap (restitution e = 0 -> ZERO bounce!)
      if (p.by >= targetPos.y) {
        const impactVy = p.vy;
        p.by = targetPos.y;
        p.vy = 0;

        // Velvety ceramic weight absorption into the column & camera — zero harsh jolt
        const thudImpulse = Math.min(96, impactVy * 0.092);
        p.camVy += thudImpulse;

        // Classical rough-surface rolling-slip impulse for a solid sphere: (5/7)v + (2/7)(omega * R)
        // plus subtle energy dissipation from the oblique downward impact into flat rolling
        const remRoll = targetPos.x - p.bx;
        const rollDir = Math.sign(remRoll) || 1;
        const dist = Math.max(12, Math.abs(remRoll));
        const postImpactVx = ((5 / 7) * p.vx + (2 / 7) * p.omega * BALL_R) * 0.80;
        const entrySpeed = Math.max(120, Math.min(540, Math.abs(postImpactVx)));
        p.rollDir = rollDir;
        p.vx = rollDir * entrySpeed;
        // Exact constant Coulomb deceleration a = v² / (2d) -> monotonic calm stop right at targetPos.x
        p.arrestDecel = (entrySpeed * entrySpeed) / (2 * dist);
        p.phase = 'roll_arrest';
      }
    } else if (p.phase === 'roll_arrest') {
      // Textbook constant Coulomb rolling resistance (v² = v₀² - 2ad): zero overshoot, zero backward pull
      const rem = (targetPos.x - p.bx) * p.rollDir;
      const speed = p.vx * p.rollDir;
      if (rem <= 0.6 || speed <= 6) {
        p.bx = targetPos.x;
        p.by = targetPos.y;
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.phase = 'settled';
      } else {
        const nextSpeed = Math.max(0, speed - p.arrestDecel * dt);
        p.vx = p.rollDir * nextSpeed;
        p.bx += p.vx * dt;
        // Clamp softly if sub-step crosses exact center
        if ((targetPos.x - p.bx) * p.rollDir <= 0) {
          p.bx = targetPos.x;
          p.vx = 0;
          p.omega = 0;
          p.phase = 'settled';
        } else {
          p.omega = p.vx / BALL_R;
          p.theta += p.omega * dt;
        }
        p.by = targetPos.y;
      }
    } else if (p.phase === 'glide') {
      // Reverse or multi-step jump: smooth velocity-damped physical glide (no hopping, no bounce)
      const dx = targetPos.x - p.bx;
      const dy = targetPos.y - p.by;
      const omegaG = 7.2;
      const ax = omegaG * omegaG * dx - 2 * 0.96 * omegaG * p.vx;
      const ay = omegaG * omegaG * dy - 2 * 0.96 * omegaG * p.vy;
      p.vx += ax * dt;
      p.vy += ay * dt;
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega = p.vx / BALL_R;
      p.theta += p.omega * dt;

      if (Math.hypot(dx, dy) < 0.8 && Math.hypot(p.vx, p.vy) < 6) {
        p.bx = targetPos.x;
        p.by = targetPos.y;
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.phase = 'settled';
      }
    } else if (p.phase === 'settled') {
      // Subtle zero-bounce ceramic roll responding to hovered card rank or click anticipation
      if (p.leanHoldSec > 0) {
        p.leanHoldSec = Math.max(0, p.leanHoldSec - dt);
        if (p.leanHoldSec === 0) {
          p.leanTarget = p.hoverTargetX;
        }
      }
      const targetLean = p.leanHoldSec > 0 ? p.leanTarget : p.hoverTargetX;
      if (Math.abs(p.leanX - targetLean) > 0.04 || Math.abs(p.leanVx) > 0.08) {
        const prevLeanX = p.leanX;
        const leanOmega = p.leanHoldSec > 0 ? 8.6 : 6.4;
        const leanZeta = 1.0; // critically damped: weighted ceramic roll, zero wobble/bounce
        const leanA = leanOmega * leanOmega * (targetLean - p.leanX) - 2 * leanZeta * leanOmega * p.leanVx;
        p.leanVx += leanA * dt;
        p.leanX += p.leanVx * dt;
        p.bx = targetPos.x + p.leanX;
        p.by = targetPos.y;
        p.theta += (p.leanX - prevLeanX) / BALL_R;
      } else if (p.leanX !== targetLean || p.leanVx !== 0) {
        p.leanX = targetLean;
        p.leanVx = 0;
        p.bx = targetPos.x + targetLean;
        p.by = targetPos.y;
      }
    } else if (p.phase === 'outro_roll') {
      p.outroElapsed += dt;
      p.outroFallSec = 0;
      p.outroCushionMix = 0;
      p.outroBrakeNorm = 0;
      p.outroCenterBlend = 0;
      p.outroSettleT = 0;
      p.outroFlattenT = 0;
      p.outroSquashY = 1;
      p.wakeAlpha = 0;
      p.authGlowAlpha = 0;

      // Exact same heavy-ceramic push-off physics as Steps 0..11
      const distRemaining = Math.max(0, p.outroLipX - p.bx);
      const cruiseVx = p.outroFreefallVx * 0.92;
      const ax = (cruiseVx - p.vx) * 6.8;
      p.vx += ax * dt;
      p.bx += p.vx * dt;
      p.by = p.outroColY;
      p.omega = p.vx / BALL_R;
      p.theta += p.omega * dt;

      if (distRemaining <= 3 || p.bx >= p.outroLipX) {
        p.vy = 0;
        p.phase = 'outro_tip';
      }
    } else if (p.phase === 'outro_tip') {
      p.outroElapsed += dt;

      const span = Math.max(12, p.outroTipX - p.outroLipX);
      const tipProgress = clamp01((p.bx - p.outroLipX) / span);
      const phi = tipProgress * (Math.PI * 0.31);
      const tangentialG = (5 / 7) * GRAVITY * Math.max(0.18, Math.sin(phi));
      p.vy += tangentialG * dt;
      p.vx += (p.outroFreefallVx - p.vx) * 5.2 * dt;
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega = (Math.hypot(p.vx, p.vy * 0.4) / BALL_R) * 0.96;
      p.theta += p.omega * dt;

      if (p.bx >= p.outroTipX) {
        p.outroFallSec = 0;
        p.outroCushionMix = 0;
        p.outroBrakeNorm = 0;
        p.outroCenterBlend = 0;
        p.outroColExitT = 0;
        p.outroSquashY = 1;
        p.phase = 'outro_fall';
      }
    } else if (p.phase === 'outro_fall') {
      // Option B — Real Gravity Freefall into Viscous Thermal Cushion Arrest (ZERO fake Bézier override!)
      p.outroElapsed += dt;
      p.outroFallSec += dt;

      const fallDepth = Math.max(0, p.by - p.outroColY);
      const cushionTarget = smootherstep(
        clamp01((fallDepth - OUTRO_CUSHION_START_DY) / (OUTRO_CUSHION_FULL_DY - OUTRO_CUSHION_START_DY))
      );
      p.outroCushionMix = Math.max(p.outroCushionMix, cushionTarget);

      // Graceful monotonic departure exit for Column 11: stays rock-solid during breakaway (~0.08s),
      // lets the ball visibly outrun and drop past it, then glides up-and-left and dissolves by ~0.88s
      const colExitByTime = clamp01((p.outroFallSec - 0.08) / 0.80);
      const colExitByDepth = clamp01((fallDepth - 180) / 560);
      p.outroColExitT = Math.max(p.outroColExitT, smootherstep(Math.max(colExitByTime, colExitByDepth)));

      // Pure isotropic viscous fluid drag so the ball NEVER hooks or changes direction mid-catch —
      // it accelerates genuinely along its natural ballistic arc and slows dead straight down that vector!
      const velSpeed = Math.hypot(p.vx, p.vy);
      const drag = AIR_DRAG + (2.55 + 0.00028 * velSpeed) * p.outroCushionMix;
      const ax = -drag * p.vx;
      const ay = GRAVITY * (1 - p.outroCushionMix) - drag * p.vy;

      p.vx += ax * dt;
      p.vy += ay * dt;
      if (p.vy < 0 && p.outroCushionMix > 0.5) p.vy = 0; // never rebound upward — pure heavy viscous arrest
      p.bx += p.vx * dt;
      p.by += p.vy * dt;

      // Viscous rotational decay preserves heavy ceramic angular momentum into stillness
      p.omega *= Math.max(0, 1 - (0.08 + 2.0 * p.outroCushionMix) * dt);
      p.theta += p.omega * dt;

      // Tactile acceleration stretch -> delicate underside cushion compression -> perfect sphere at rest
      const brakeIntensity = clamp01((-ay) / 2850) * p.outroCushionMix;
      p.outroBrakeNorm += (brakeIntensity - p.outroBrakeNorm) * Math.min(1, dt * 8);
      const stretchSpeed = clamp01(p.vy / 1750) * (1 - p.outroCushionMix * 0.82);
      const targetSquash = 1 + 0.044 * stretchSpeed - 0.026 * p.outroBrakeNorm;
      p.outroSquashY += (targetSquash - p.outroSquashY) * Math.min(1, dt * 11);

      // Single unified crane anchor sweep matched 1:1 with the camera jib move (zero competing S-wiggle!)
      p.outroCenterBlend = smootherstep(clamp01((p.outroFallSec - 0.35) / 1.95));

      const speedNow = Math.hypot(p.vx, p.vy);
      if (
        (p.outroCushionMix >= 0.96 && speedNow < 24 && p.outroCenterBlend >= 0.98) ||
        p.outroFallSec >= OUTRO_FALL_MAX_SEC
      ) {
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.outroCushionMix = 1;
        p.outroCenterBlend = 1;
        p.outroColExitT = 1;
        p.outroSettleT = 0;
        p.phase = 'outro_settle';
      }
    } else if (p.phase === 'outro_settle') {
      // Quiet suspended embrace at dead desktop center while Steadicam follow-through lands softly
      p.outroElapsed += dt;
      p.outroCushionMix = 1;
      p.outroCenterBlend = 1;
      p.outroColExitT = 1;
      p.outroBrakeNorm += (0 - p.outroBrakeNorm) * Math.min(1, dt * 8);
      p.outroSquashY += (1 - p.outroSquashY) * Math.min(1, dt * 14);
      p.outroSettleT = clamp01(p.outroSettleT + dt / OUTRO_SETTLE_SEC);

      if (p.outroSettleT >= 1) {
        p.outroSettleT = 1;
        p.outroBrakeNorm = 0;
        p.outroSquashY = 1;
        p.outroFlattenT = 0;
        p.phase = 'outro_flatten';
      }
    } else if (p.phase === 'outro_flatten') {
      // Directional gallery-exposure flattening from matte ceramic sphere into exact flat #CF5A2E diamond
      p.outroElapsed += dt;
      p.outroCushionMix = 1;
      p.outroCenterBlend = 1;
      p.outroColExitT = 1;
      p.outroBrakeNorm = 0;
      p.outroSquashY = 1;
      p.outroFlattenT = clamp01(p.outroFlattenT + dt / OUTRO_FLATTEN_SEC);

      if (p.outroFlattenT >= 1) {
        p.outroFlattenT = 1;
        p.outroHeroHoldSec = 0;
        p.phase = 'outro_hero_hold';
      }
    } else if (p.phase === 'outro_hero_hold') {
      p.outroElapsed += dt;
      p.outroCushionMix = 1;
      p.outroCenterBlend = 1;
      p.outroColExitT = 1;
      p.outroFlattenT = 1;
      p.outroHeroHoldSec += dt;

      if (p.outroHeroHoldSec >= OUTRO_HERO_HOLD_SEC) {
        p.outroDoneSec = 0;
        p.phase = 'outro_done';
        if (!p.outroNotified) {
          p.outroNotified = true;
          onLaunchLockupReadyRef.current?.();
        }
      }
    } else if (p.phase === 'outro_done') {
      p.outroDoneSec += dt;
      p.outroCushionMix = 1;
      p.outroCenterBlend = 1;
      p.outroColExitT = 1;
      p.outroFlattenT = 1;
    }

    // --- 2. Weighted Fluid-Head Cinema Camera Rig ---
    // Continuous progress-coupled targets so the camera never jerks between physics phases
    const speed = Math.hypot(p.vx, p.vy);
    const totalX = Math.max(1, Math.abs(targetPos.x - fromPos.x));
    const travelProgress = Math.max(0, Math.min(1, Math.abs(p.bx - fromPos.x) / totalX));
    const dropSpan = Math.max(1, Math.abs(targetPos.y - fromPos.y));
    const dropProgress = Math.max(0, Math.min(1, Math.abs(p.by - fromPos.y) / dropSpan));

    let camTargetX = targetPos.x;
    let camTargetY = targetPos.y;
    let zoomTarget = restZoom;
    let camOmega = 5.4;
    let camZeta = 1.02; // slightly overdamped so landing thud settles with zero rebound bounce
    let zOmega = 3.8;
    let zZeta = 1.0;

    // Smoothly recoil & drain any lingering left-edge plume/wake once past opening launch phases
    const isLaunchPhase =
      p.phase === 'launch_roll' || p.phase === 'launch_tip' || p.phase === 'launch_fall';
    if (!isLaunchPhase) {
      p.floorAlpha = 0;
      if (p.plumeEnergy > 0.002 || Math.abs(p.plumeOffsetX) > 0.4) {
        const pOmega = 6.2;
        p.plumeVx += (-pOmega * pOmega * p.plumeOffsetX - 2 * pOmega * p.plumeVx) * dt;
        p.plumeVy += (-pOmega * pOmega * p.plumeOffsetY - 2 * pOmega * p.plumeVy) * dt;
        p.plumeOffsetX += p.plumeVx * dt;
        p.plumeOffsetY += p.plumeVy * dt;
        p.plumeEnergy = Math.max(0, p.plumeEnergy - dt * 2.4);
        p.authGlowAlpha = Math.max(0, Math.min(1, p.plumeEnergy * 1.1));
      } else {
        p.plumeEnergy = 0;
        p.plumeOffsetX = 0;
        p.plumeOffsetY = 0;
        p.authGlowAlpha = 0;
      }
      p.wakeAlpha = Math.max(0, p.wakeAlpha - dt * 4.5);
    }

    if (isLaunchPhase) {
      // Unified C¹-continuous master camera rig across roll → tip → fall → roll_arrest
      // Zero slope resets at the lip, zero velocity kicks at separation, exact endpoint match into roll_arrest
      const totalLaunchX = Math.max(1, p.touchdownX - p.launchStartX);
      const uX = Math.max(0, Math.min(1, (p.bx - p.launchStartX) / totalLaunchX));
      const totalLaunchY = Math.max(1, targetPos.y - p.launchStartY);
      const uY = Math.max(0, Math.min(1, (p.by - p.launchStartY) / totalLaunchY));
      const sU = uX * uX * (3 - 2 * uX);

      const touchdownCamX = targetPos.x - ROLL_STOP_DIST * 0.45;
      camTargetX = p.launchStartCamX + (touchdownCamX - p.launchStartCamX) * sU;

      // Subtle downward anticipation lean during the final stretch of the roll, handing off smoothly to vertical drop tracking
      const anticip = Math.max(0, Math.min(1, (uX - 0.30) / 0.36));
      const anticipS = anticip * anticip * anticip * (anticip * (anticip * 6 - 15) + 10);
      const craneBaseY =
        p.launchStartCamY + (targetPos.y - p.launchStartCamY) * (uY * 0.68 + anticipS * 0.32);
      const leadFade = Math.sin(uY * Math.PI);
      camTargetY = Math.min(targetPos.y, craneBaseY + p.vy * 0.08 * leadFade);

      // Single breath-out → gather-in lens curve landing precisely on roll_arrest's starting zoom (restZoom - 0.055)
      const endZoom = restZoom - 0.055;
      const baseZoom = 0.85 + (endZoom - 0.85) * (sU * sU);
      const breath = Math.sin(Math.pow(uX, 0.82) * Math.PI);
      zoomTarget = Math.max(0.76, baseZoom - breath * 0.095);

      const midArc = Math.sin(uX * Math.PI);
      camOmega = 5.2 + midArc * 3.0 + uX * 0.2;
      camZeta = 1.02 + uX * 0.03;
      zOmega = 3.0 + midArc * 0.75;
      zZeta = 1.02 + uX * 0.02;
    } else if (p.phase === 'roll_off') {
      // Beat 1: Quiet anticipation — hold height near upper cap, gently pan with the rolling mass
      const lipSpan = Math.max(1, p.lipX - fromPos.x);
      const rollFrac = Math.max(0, Math.min(1, (p.bx - fromPos.x) / lipSpan));
      const smoothRoll = rollFrac * rollFrac * (3 - 2 * rollFrac);
      camTargetX = p.bx + p.vx * (0.06 + 0.12 * smoothRoll);
      // Tiny downward peek only once the sphere approaches the edge
      camTargetY = fromPos.y + smoothRoll * smoothRoll * 30;
      zoomTarget = restZoom - smoothRoll * 0.055;
      camOmega = 5.2;
      camZeta = 0.98;
      zOmega = 3.2;
    } else if (p.phase === 'tipping') {
      // Beat 2: The crest — begin tilting down & widening so the hidden lower column rises into view
      const tipSpan = Math.max(1, fromPos.x + CAP_RX * 0.96 - p.lipX);
      const tipFrac = Math.max(0, Math.min(1, (p.bx - p.lipX) / tipSpan));
      camTargetX = p.bx + p.vx * 0.18;
      camTargetY = p.by + 34 + tipFrac * 72 + p.vy * 0.10;
      zoomTarget = Math.max(0.79, restZoom - 0.055 - tipFrac * 0.115);
      camOmega = 6.6;
      camZeta = 0.96;
      zOmega = 4.1;
    } else if (p.phase === 'freefall') {
      // Beat 3: Decisive reveal tracking — look down ahead of fall so landing cap frames cleanly before impact
      const preFrame = Math.sin(dropProgress * Math.PI); // peaks mid-fall
      const xBlend = Math.min(0.42, dropProgress * 0.52);
      camTargetX = p.bx * (1 - xBlend) + targetPos.x * xBlend + p.vx * (0.18 - 0.09 * xBlend);
      camTargetY = p.by + p.vy * 0.14 + preFrame * 24;
      zoomTarget = Math.max(0.78, restZoom - 0.17 - Math.min(0.05, speed / 9500));
      camOmega = 8.2;
      camZeta = 0.98;
      zOmega = 4.8;
    } else if (p.phase === 'roll_arrest') {
      // Beat 4: Unified resolve — glide camera into center alongside the decelerating sphere while lens slowly pushes back in
      const remFrac = Math.max(0, Math.min(1, Math.abs(targetPos.x - p.bx) / Math.max(1, ROLL_STOP_DIST)));
      camTargetX = targetPos.x - (targetPos.x - p.bx) * (0.45 * remFrac);
      camTargetY = targetPos.y;
      zoomTarget = restZoom - remFrac * 0.055;
      camOmega = 5.4;
      camZeta = 1.05; // velvety dead stop absorbing the downward thud without springiness
      zOmega = 3.0; // slow luxurious cinema dolly push-in as the sphere settles
      zZeta = 1.04;
    } else if (p.phase === 'glide') {
      // Multi-step or reverse glide: smooth bell-curve pull-back peaking mid-flight
      const arc = Math.sin(travelProgress * Math.PI);
      camTargetX = p.bx + p.vx * 0.08;
      camTargetY = p.by + p.vy * 0.08;
      zoomTarget = Math.max(0.76, restZoom - arc * 0.18);
      camOmega = 6.2;
      camZeta = 0.98;
      zOmega = 4.0;
    } else if (p.phase === 'outro_roll') {
      const lipSpan = Math.max(1, p.outroLipX - p.outroColX);
      const rollFrac = clamp01((p.bx - p.outroColX) / lipSpan);
      const sm = smoothstep(rollFrac);
      camTargetX = p.bx + p.vx * (0.08 + 0.14 * sm);
      camTargetY = p.outroColY + sm * sm * 34;
      zoomTarget = 0.88 - sm * 0.04;
      camOmega = 5.4;
      camZeta = 0.98;
      zOmega = 3.2;
      zZeta = 1.0;
    } else if (p.phase === 'outro_tip') {
      const tipSpan = Math.max(1, p.outroTipX - p.outroLipX);
      const tf = clamp01((p.bx - p.outroLipX) / tipSpan);
      camTargetX = p.bx + p.vx * 0.20 + tf * 42;
      camTargetY = p.by + 40 + tf * 78 + p.vy * 0.10;
      zoomTarget = Math.max(0.74, 0.84 - tf * 0.09);
      camOmega = 6.2;
      camZeta = 0.96;
      zOmega = 3.8;
      zZeta = 1.0;
    } else if (p.phase === 'outro_fall') {
      // Three-act desktop crane camera chase:
      // 1) Slight breakaway lag & gentle pull-back so the fall feels weighty and Column 11 shoots up-left
      // 2) Sweeping crane catch pushing smoothly into exact desktop hero radius (58px)
      // 3) Slightly underdamped vertical settle (zeta 0.84) for authentic Steadicam follow-through!
      const vp = viewportRef.current;
      const heroRTargetPx = compact ? HERO_SPHERE_R_MOBILE : HERO_SPHERE_R_DESKTOP;
      const exactHeroZoom = Math.max(0.42, heroRTargetPx / (BALL_R * Math.max(0.1, vp.baseScale)));
      const centerOffsetWorldY = 10 - BALL_R; // exact world offset placing sphere CENTER on targetOpticalY

      // Single unified critically-damped TechnoCrane match-move synced 1:1 with outroCenterBlend:
      // 1) Initial breakaway lag lets the ball drop cleanly forward & down without changing screen direction
      // 2) Wide dolly pull-back around peak freefall velocity sells real altitude & acceleration
      // 3) Smooth zero-overshoot push-in straight to exact 58px hero radius at dead center!
      const chaseT = smootherstep(clamp01((p.outroFallSec - 0.35) / 1.95));
      const pullNorm = clamp01(p.outroFallSec / 2.15);
      const craneBreath = Math.sin(Math.pow(pullNorm, 0.78) * Math.PI);
      camTargetX = p.bx + p.vx * 0.08 * (1 - chaseT);
      camTargetY = p.by + centerOffsetWorldY * chaseT - (1 - chaseT) * 62;
      zoomTarget = lerp(0.84, exactHeroZoom, chaseT) - craneBreath * 0.165;
      camOmega = lerp(4.2, 6.2, chaseT);
      camZeta = 0.98; // critically damped rail glide — zero overshoot wobble or lateral wiggle
      zOmega = 3.2;
      zZeta = 1.02;
    } else if (
      p.phase === 'outro_settle' ||
      p.phase === 'outro_flatten' ||
      p.phase === 'outro_hero_hold' ||
      p.phase === 'outro_done'
    ) {
      // Lock spring arm smoothly onto sphere center at exact hero radius while any tiny Steadicam residual settles
      const vp = viewportRef.current;
      const heroRTargetPx = compact ? HERO_SPHERE_R_MOBILE : HERO_SPHERE_R_DESKTOP;
      const exactHeroZoom = Math.max(0.42, heroRTargetPx / (BALL_R * Math.max(0.1, vp.baseScale)));
      camTargetX = p.bx;
      camTargetY = p.by + (10 - BALL_R);
      zoomTarget = exactHeroZoom;
      camOmega = 6.8;
      camZeta = 0.94;
      zOmega = 5.4;
      zZeta = 1.02;
    }

    // Continuous semi-implicit Euler damped spring-arm across ALL phases (zero velocity resets!)
    const cax = camOmega * camOmega * (camTargetX - p.camX) - 2 * camZeta * camOmega * p.camVx;
    const cay = camOmega * camOmega * (camTargetY - p.camY) - 2 * camZeta * camOmega * p.camVy;
    p.camVx += cax * dt;
    p.camVy += cay * dt;
    p.camX += p.camVx * dt;
    p.camY += p.camVy * dt;

    const za = zOmega * zOmega * (zoomTarget - p.zoom) - 2 * zZeta * zOmega * p.zoomV;
    p.zoomV += za * dt;
    p.zoom += p.zoomV * dt;
  };

  const isSystemAtRest = (): boolean => {
    const p = physRef.current;
    if (p.phase === 'auth_idle') return true;
    if (p.phase === 'outro_done') return p.outroDoneSec >= OUTRO_HANDOFF_FADE_SEC;
    if (p.phase !== 'settled') return false;
    const targetPos = columnWorldCenter(p.toStep);
    const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;
    const restLeanTarget = p.leanHoldSec > 0 ? p.leanTarget : p.hoverTargetX;
    return (
      p.authGlowAlpha <= 0.005 &&
      p.plumeEnergy <= 0.005 &&
      p.wakeAlpha <= 0.005 &&
      p.leanHoldSec <= 0 &&
      Math.abs(p.leanX - restLeanTarget) < 0.25 &&
      Math.abs(p.leanVx) < 0.8 &&
      Math.hypot(p.camX - targetPos.x, p.camY - targetPos.y) < 0.45 &&
      Math.hypot(p.camVx, p.camVy) < 1.5 &&
      Math.abs(p.zoom - restZoom) < 0.0015 &&
      Math.abs(p.zoomV) < 0.004
    );
  };

  const startLoop = () => {
    if (rafRef.current !== null || !isActiveRef.current) return;
    physRef.current.lastMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    physRef.current.accumSec = 0;

    const tick = (now: number) => {
      if (!mountedRef.current || !isActiveRef.current) {
        rafRef.current = null;
        return;
      }
      const p = physRef.current;
      const rawDt = Math.max(0, Math.min(0.05, (now - p.lastMs) / 1000));
      p.lastMs = now;
      p.accumSec += rawDt;

      // Deterministic fixed-timestep sub-stepping (identical physics on 60Hz & 120Hz, capped for battery/CPU)
      let steps = 0;
      while (p.accumSec >= FIXED_DT && steps < 8) {
        stepPhysics(FIXED_DT);
        p.accumSec -= FIXED_DT;
        steps++;
      }

      if (isSystemAtRest()) {
        const targetPos = columnWorldCenter(p.toStep);
        const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;
        if (p.phase !== 'auth_idle') {
          p.leanX = p.hoverTargetX;
          p.leanVx = 0;
          p.bx = targetPos.x + p.hoverTargetX;
          p.by = targetPos.y;
          p.camX = targetPos.x;
          p.camY = targetPos.y;
          p.camVx = 0;
          p.camVy = 0;
          p.zoom = restZoom;
          p.zoomV = 0;
          p.authGlowAlpha = 0;
          p.plumeEnergy = 0;
          p.plumeOffsetX = 0;
          p.plumeOffsetY = 0;
          p.wakeAlpha = 0;
          p.ballAlpha = 1;
          p.ballScale = 1;
          p.visibleSteps = new Set([p.toStep]);
        }
        drawFrameRef.current();
        rafRef.current = null;
        return;
      }

      drawFrameRef.current();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  // Trigger real Newtonian transition whenever stepIndex changes
  useEffect(() => {
    const p = physRef.current;
    if (p.toStep === stepIndex) return;

    const targetPos = columnWorldCenter(stepIndex);
    const delta = stepIndex - p.toStep;

    if (prefersReducedMotion()) {
      p.fromStep = stepIndex;
      p.toStep = stepIndex;
      p.bx = targetPos.x;
      p.by = targetPos.y;
      p.vx = 0;
      p.vy = 0;
      p.omega = 0;
      p.camX = targetPos.x;
      p.camY = targetPos.y;
      p.camVx = 0;
      p.camVy = 0;
      p.zoom = stepIndex >= maxStep ? 0.88 : 1.0;
      p.zoomV = 0;
      p.leanX = 0;
      p.leanVx = 0;
      p.leanTarget = 0;
      p.leanHoldSec = 0;
      p.hoverTargetX = 0;
      p.phase = 'settled';
      p.visibleSteps = new Set([stepIndex]);
      drawFrameRef.current();
      return;
    }

    p.fromStep = p.toStep;
    p.toStep = stepIndex;
    p.visibleSteps = new Set([p.fromStep, p.toStep]);
    // Hand off any anticipatory or hover lean smoothly into the roll or glide
    p.leanTarget = 0;
    p.leanHoldSec = 0;
    p.hoverTargetX = 0;
    p.leanX = 0;
    p.leanVx = 0;

    // Forward single step while on/near the previous cap: real roll off edge -> tip over -> ballistic gravity fall -> dead stop!
    if (delta === 1 && (p.phase === 'settled' || p.phase === 'roll_arrest')) {
      const fromPos = columnWorldCenter(p.fromStep);
      const lipX = fromPos.x + CAP_RX * 0.72;
      const tipX = fromPos.x + CAP_RX * 0.96;
      const touchdownX = targetPos.x - ROLL_STOP_DIST;
      const tFallEst = Math.sqrt((2 * Math.max(40, targetPos.y - fromPos.y)) / GRAVITY);
      const freefallVx = Math.max(420, (touchdownX - tipX) / tFallEst);

      p.lipX = lipX;
      p.touchdownX = touchdownX;
      p.freefallVx = freefallVx;
      p.vy = 0;
      p.phase = 'roll_off';
    } else {
      // Multi-step jump or reverse step: smooth damped physical glide (no hopping/bounce)
      if (Math.abs(delta) > 1) {
        p.visibleSteps.add(Math.round((p.fromStep + p.toStep) / 2));
      }
      p.phase = 'glide';
    }

    startLoop();
  }, [stepIndex, maxStep]);

  // Auth -> First Column opening drop: condense sphere from fiery orange gradient and fall into Column 0
  useEffect(() => {
    const wasAuth = prevAuthStageRef.current;
    prevAuthStageRef.current = isAuthStage;
    if (wasAuth === isAuthStage) return;

    const p = physRef.current;
    const targetPos = columnWorldCenter(stepIndex);

    const camOffX = compact ? 110 : 140;
    const camOffY = compact ? 72 : 108;

    if (isAuthStage) {
      // Returned to Auth screen: restore quiet glowing orange gradient along the physical left edge
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      p.phase = 'auth_idle';
      p.fromStep = stepIndex;
      p.toStep = stepIndex;
      p.bx = targetPos.x - 480;
      p.by = targetPos.y - (compact ? 128 : 188);
      p.vx = 0;
      p.vy = 0;
      p.omega = 0;
      p.authGlowAlpha = 1;
      p.plumeEnergy = 1;
      p.plumeEnergyV = 0;
      p.plumeOffsetX = 0;
      p.plumeOffsetY = 0;
      p.plumeVx = 0;
      p.plumeVy = 0;
      p.wakeAlpha = 0;
      p.ballAlpha = 0;
      p.ballScale = 1;
      p.launchSec = 0;
      p.camX = targetPos.x - camOffX;
      p.camY = targetPos.y - camOffY;
      p.camVx = 0;
      p.camVy = 0;
      p.zoom = 0.86;
      p.zoomV = 0;
      p.visibleSteps = new Set();
      drawFrameRef.current();
      return;
    }

    // Leaving Auth into Onboarding: trigger Newtonian left-edge ballistic launch out of the orange gradient!
    if (prefersReducedMotion()) {
      p.phase = 'settled';
      p.fromStep = stepIndex;
      p.toStep = stepIndex;
      p.bx = targetPos.x;
      p.by = targetPos.y;
      p.vx = 0;
      p.vy = 0;
      p.omega = 0;
      p.authGlowAlpha = 0;
      p.plumeEnergy = 0;
      p.wakeAlpha = 0;
      p.ballAlpha = 1;
      p.ballScale = 1;
      p.floorAlpha = 0;
      p.camX = targetPos.x;
      p.camY = targetPos.y;
      p.camVx = 0;
      p.camVy = 0;
      p.zoom = isFinalStep ? 0.88 : 1.0;
      p.zoomV = 0;
      p.visibleSteps = new Set([stepIndex]);
      drawFrameRef.current();
      return;
    }

    // Lock the opening vermilion terrace roll cleanly along the physical bottom edge of ANY viewport
    const vp = viewportRef.current;
    const initZoom = 0.85;
    const initScale = Math.max(0.25, vp.baseScale * initZoom);
    const launchHeight = compact ? 175 : 290;
    const spawnY = targetPos.y - launchHeight;
    const touchdownX = targetPos.x - ROLL_STOP_DIST;
    const launchTipX = targetPos.x - (compact ? 226 : 272);
    const launchLipX = launchTipX - (compact ? 50 : 66);
    const rollSpan = compact ? 235 : 330;
    const spawnX = launchLipX - rollSpan;

    // Frame the opening shot so the grounded sphere rolls right along the bottom edge from the left bezel
    const leftOffset = Math.min(compact ? 310 : 410, vp.anchorScreenX / initScale);
    const startCamX = Math.min(
      targetPos.x - (compact ? 190 : 250),
      spawnX + leftOffset + BALL_R * (compact ? 0.25 : 0.45)
    );
    const floorScreenY = compact
      ? vp.h - 24
      : vp.h - Math.min(72, Math.max(46, vp.h * 0.072));
    const camOffsetFromFloor = (floorScreenY - vp.anchorScreenY - 10 * initScale) / initScale;
    const startCamY = spawnY - camOffsetFromFloor;

    // Stately heavy-stone rolling deceleration tuned for seamless ~1.00× handoff off the cliff edge
    const vEntry = compact ? 445 : 565;
    const vLip = compact ? 305 : 345;
    const rollDecel = (vEntry * vEntry - vLip * vLip) / (2 * rollSpan);

    p.phase = 'launch_roll';
    p.fromStep = stepIndex;
    p.toStep = stepIndex;
    p.launchStartX = spawnX;
    p.launchStartY = spawnY;
    p.launchLipX = launchLipX;
    p.launchTipX = launchTipX;
    p.launchTipY = spawnY;
    p.launchRollDecel = rollDecel;
    p.launchLipSpeed = vLip;
    p.launchStartCamX = startCamX;
    p.launchStartCamY = startCamY;
    p.launchSec = 0;
    p.touchdownX = touchdownX;
    p.bx = spawnX;
    p.by = spawnY;
    p.vx = vEntry;
    p.vy = 0;
    p.omega = vEntry / BALL_R;
    p.floorAlpha = 0;
    p.floorRiseOffset = compact ? 115 : 165;
    p.authGlowAlpha = 1;
    p.plumeEnergy = 1;
    p.plumeEnergyV = 0;
    p.plumeOffsetX = 0;
    p.plumeOffsetY = 0;
    p.plumeVx = vEntry * 0.12;
    p.plumeVy = 0;
    p.wakeAlpha = 0.24;
    p.ballAlpha = 1;
    p.ballScale = 1;
    p.camX = startCamX;
    p.camY = startCamY;
    p.camVx = 0;
    p.camVy = 0;
    p.zoom = initZoom;
    p.zoomV = 0;
    p.leanX = 0;
    p.leanVx = 0;
    p.leanTarget = 0;
    p.leanHoldSec = 0;
    p.hoverTargetX = 0;
    p.visibleSteps = new Set([stepIndex]);
    startLoop();
  }, [compact, isAuthStage, isFinalStep, stepIndex]);

  // Register imperative zero-rerender hover controller
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      setHoverPosition: (normalizedPos: number | null) => {
        const p = physRef.current;
        const clamped =
          normalizedPos === null || !Number.isFinite(normalizedPos)
            ? 0
            : Math.max(-1, Math.min(1, normalizedPos)) * MAX_HOVER_OFFSET_X;
        if (Math.abs(p.hoverTargetX - clamped) < 0.5) return;
        p.hoverTargetX = clamped;
        if (prefersReducedMotion()) {
          if (p.phase === 'settled') {
            const targetPos = columnWorldCenter(p.toStep);
            p.leanX = 0;
            p.leanVx = 0;
            p.bx = targetPos.x;
            p.by = targetPos.y;
            drawFrameRef.current();
          }
          return;
        }
        if (p.phase === 'settled') {
          startLoop();
        }
      },
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef]);

  // Subtle zero-bounce anticipatory forward lean when user picks an option card
  useEffect(() => {
    if (pulseKey === prevPulseKeyRef.current) return;
    prevPulseKeyRef.current = pulseKey;
    const p = physRef.current;
    if (p.phase !== 'settled' || isFinalStep || p.toStep >= maxStep || prefersReducedMotion()) return;
    p.leanTarget = Math.max(-68, Math.min(68, p.hoverTargetX + 14));
    p.leanHoldSec = 0.24;
    startLoop();
  }, [pulseKey, maxStep, isFinalStep]);

  // Continuous Step 11 -> Option B ("Thermal Cushion Arrest") desktop launch choreography
  useEffect(() => {
    const p = physRef.current;
    const inOutro =
      p.phase === 'outro_roll' ||
      p.phase === 'outro_tip' ||
      p.phase === 'outro_fall' ||
      p.phase === 'outro_settle' ||
      p.phase === 'outro_flatten' ||
      p.phase === 'outro_hero_hold' ||
      p.phase === 'outro_done';

    if (!isLaunching) {
      if (inOutro) {
        const colPos = columnWorldCenter(stepIndex);
        p.phase = 'settled';
        p.bx = colPos.x;
        p.by = colPos.y;
        p.prevBx = colPos.x;
        p.prevBy = colPos.y;
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.camX = colPos.x;
        p.camY = colPos.y;
        p.prevCamX = colPos.x;
        p.prevCamY = colPos.y;
        p.camVx = 0;
        p.camVy = 0;
        p.zoom = isFinalStep || stepIndex >= maxStep ? 0.88 : 1.0;
        p.prevZoom = p.zoom;
        p.zoomV = 0;
        p.outroFallSec = 0;
        p.outroCushionMix = 0;
        p.prevCushionMix = 0;
        p.outroBrakeNorm = 0;
        p.prevBrakeNorm = 0;
        p.outroCenterBlend = 0;
        p.prevCenterBlend = 0;
        p.outroColExitT = 0;
        p.prevColExitT = 0;
        p.outroSettleT = 0;
        p.outroFlattenT = 0;
        p.prevFlattenT = 0;
        p.outroSquashY = 1;
        p.prevSquashY = 1;
        p.outroHeroHoldSec = 0;
        p.outroNotified = false;
        p.visibleSteps = new Set([stepIndex]);
        drawFrameRef.current();
      }
      return;
    }

    if (isAuthStage || inOutro) return;

    if (prefersReducedMotion()) {
      p.phase = 'outro_done';
      p.outroDoneSec = OUTRO_HANDOFF_FADE_SEC;
      p.outroCushionMix = 1;
      p.prevCushionMix = 1;
      p.outroCenterBlend = 1;
      p.prevCenterBlend = 1;
      p.outroColExitT = 1;
      p.prevColExitT = 1;
      p.outroFlattenT = 1;
      p.prevFlattenT = 1;
      p.outroSquashY = 1;
      p.prevSquashY = 1;
      if (!p.outroNotified) {
        p.outroNotified = true;
        onLaunchLockupReadyRef.current?.();
      }
      drawFrameRef.current();
      return;
    }

    const colPos = columnWorldCenter(p.toStep);
    const lipX = colPos.x + CAP_RX * 0.72;
    const tipX = colPos.x + CAP_RX * 0.96;

    p.outroColX = colPos.x;
    p.outroColY = colPos.y;
    p.outroLipX = lipX;
    p.outroTipX = tipX;
    p.outroFreefallVx = 445;
    p.outroElapsed = 0;
    p.outroFallSec = 0;
    p.outroCushionMix = 0;
    p.prevCushionMix = 0;
    p.outroBrakeNorm = 0;
    p.prevBrakeNorm = 0;
    p.outroCenterBlend = 0;
    p.prevCenterBlend = 0;
    p.outroColExitT = 0;
    p.prevColExitT = 0;
    p.outroSettleT = 0;
    p.outroFlattenT = 0;
    p.prevFlattenT = 0;
    p.outroSquashY = 1;
    p.prevSquashY = 1;
    p.outroHeroHoldSec = 0;
    p.outroDoneSec = 0;
    p.outroNotified = false;
    p.leanHoldSec = 0;
    p.leanTarget = 0;
    p.hoverTargetX = 0;
    p.vx = Math.max(24, p.vx);
    p.vy = 0;
    p.visibleSteps = new Set([p.toStep]);
    p.phase = 'outro_roll';
    startLoop();
  }, [compact, isLaunching, isAuthStage, isFinalStep, maxStep, stepIndex]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      aria-hidden="true"
      className={`${
        fullscreen
          ? 'absolute inset-0 w-full h-full pointer-events-none z-[1]'
          : 'relative z-[1]'
      } overflow-hidden select-none ${transparentBackdrop ? 'bg-transparent' : 'bg-[#FAF9F7]'} ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
